#!/usr/bin/env node

/**
 * SCRIPT DEBUG LỖI ORDER ID NULL
 * Chạy: node scripts/debug-order-id.js
 */

const { promisePool } = require('../src/config/database');

async function debugOrderId() {
    console.log('🔍 DEBUG LỖI ORDER ID NULL');
    console.log('='.repeat(50));
    
    try {
        // 1. Kiểm tra dữ liệu đơn hàng
        console.log('\n1️⃣ KIỂM TRA DỮ LIỆU ĐƠN HÀNG');
        console.log('-'.repeat(40));
        
        const [orders] = await promisePool.execute(`
            SELECT id, ho_ten, trang_thai, ngay_dat, tong_tien
            FROM don_hang 
            ORDER BY id DESC 
            LIMIT 10
        `);
        
        console.log(`📊 Tìm thấy ${orders.length} đơn hàng:`);
        orders.forEach(order => {
            console.log(`   📦 ID: ${order.id} - ${order.ho_ten} - ${order.trang_thai} - ${new Intl.NumberFormat('vi-VN').format(order.tong_tien)}đ`);
        });
        
        // 2. Kiểm tra query trong controller
        console.log('\n2️⃣ KIỂM TRA QUERY CONTROLLER');
        console.log('-'.repeat(40));
        
        const [controllerOrders] = await promisePool.execute(`
            SELECT dh.*, tk.ho_ten as ten_khach_hang, tk.email,
                   DATE_FORMAT(dh.ngay_dat, '%d/%m/%Y %H:%i') as ngay_dat_formatted,
                   CASE 
                       WHEN dh.trang_thai = 'cho_xac_nhan' THEN 'Chờ xác nhận'
                       WHEN dh.trang_thai = 'pending' THEN 'Chờ xác nhận'
                       WHEN dh.trang_thai = 'da_xac_nhan' THEN 'Đã xác nhận'
                       WHEN dh.trang_thai = 'dang_giao' THEN 'Đang giao'
                       WHEN dh.trang_thai = 'da_giao' THEN 'Đã giao'
                       WHEN dh.trang_thai = 'da_huy' THEN 'Đã hủy'
                       WHEN dh.trang_thai = 'cancelled' THEN 'Đã hủy'
                       ELSE dh.trang_thai
                   END as trang_thai_text,
                   CASE 
                       WHEN dh.trang_thai IN ('cho_xac_nhan', 'pending') THEN 'warning'
                       WHEN dh.trang_thai = 'da_xac_nhan' THEN 'info'
                       WHEN dh.trang_thai = 'dang_giao' THEN 'primary'
                       WHEN dh.trang_thai = 'da_giao' THEN 'success'
                       WHEN dh.trang_thai IN ('da_huy', 'cancelled') THEN 'danger'
                       ELSE 'secondary'
                   END as trang_thai_class
            FROM don_hang dh 
            LEFT JOIN tai_khoan tk ON dh.id_tai_khoan = tk.id 
            ORDER BY dh.ngay_dat DESC
            LIMIT 5
        `);
        
        console.log(`📊 Query controller trả về ${controllerOrders.length} đơn hàng:`);
        controllerOrders.forEach(order => {
            console.log(`   📦 ID: ${order.id} (${typeof order.id}) - ${order.ho_ten} - ${order.trang_thai}`);
            console.log(`      🏷️  trang_thai_text: ${order.trang_thai_text}`);
            console.log(`      🎨 trang_thai_class: ${order.trang_thai_class}`);
        });
        
        // 3. Kiểm tra các đơn hàng chờ xác nhận
        console.log('\n3️⃣ KIỂM TRA ĐƠN HÀNG CHỜ XÁC NHẬN');
        console.log('-'.repeat(40));
        
        const [pendingOrders] = await promisePool.execute(`
            SELECT id, ho_ten, trang_thai 
            FROM don_hang 
            WHERE trang_thai = 'cho_xac_nhan'
            ORDER BY id DESC
        `);
        
        console.log(`📊 Đơn hàng chờ xác nhận: ${pendingOrders.length}`);
        pendingOrders.forEach(order => {
            console.log(`   ⏳ ID: ${order.id} - ${order.ho_ten} - ${order.trang_thai}`);
            
            // Test EJS template logic
            const shouldShowButton = order.trang_thai === 'cho_xac_nhan';
            console.log(`      🔘 Hiển thị nút xác nhận: ${shouldShowButton}`);
            console.log(`      🏷️  data-order-id sẽ là: "${order.id || 'ERROR_NO_ID'}"`);
        });
        
        // 4. Tạo test data nếu cần
        if (pendingOrders.length === 0) {
            console.log('\n4️⃣ TẠO ĐƠN HÀNG TEST');
            console.log('-'.repeat(30));
            
            const [newOrder] = await promisePool.execute(`
                INSERT INTO don_hang (ho_ten, so_dien_thoai, dia_chi, trang_thai, tong_tien, phuong_thuc_thanh_toan)
                VALUES ('Test Debug Order', '0123456789', '123 Debug Street', 'cho_xac_nhan', 150000, 'cod')
            `);
            
            console.log(`✅ Đã tạo đơn hàng test ID: ${newOrder.insertId}`);
            
            // Kiểm tra lại
            const [checkOrder] = await promisePool.execute(`
                SELECT id, ho_ten, trang_thai FROM don_hang WHERE id = ?
            `, [newOrder.insertId]);
            
            console.log(`🔍 Kiểm tra đơn vừa tạo:`, checkOrder[0]);
        }
        
        // 5. Kiểm tra session và user
        console.log('\n5️⃣ KIỂM TRA NHÂN VIÊN');
        console.log('-'.repeat(30));
        
        const [employees] = await promisePool.execute(`
            SELECT id, ho_ten, email, vai_tro 
            FROM tai_khoan 
            WHERE vai_tro = 'nhan_vien'
        `);
        
        console.log(`👥 Nhân viên trong hệ thống: ${employees.length}`);
        employees.forEach(emp => {
            console.log(`   👤 ${emp.ho_ten} (ID: ${emp.id}) - ${emp.email}`);
        });
        
        console.log('\n6️⃣ KIỂM TRA POTENTIAL ISSUES');
        console.log('-'.repeat(40));
        
        // Check for NULL ids
        const [nullIds] = await promisePool.execute(`
            SELECT COUNT(*) as count FROM don_hang WHERE id IS NULL
        `);
        console.log(`🔍 Đơn hàng có ID null: ${nullIds[0].count}`);
        
        // Check for string IDs
        const [stringIds] = await promisePool.execute(`
            SELECT id FROM don_hang WHERE CAST(id AS CHAR) != CAST(id AS UNSIGNED)
        `);
        console.log(`🔍 ID không phải số: ${stringIds.length}`);
        
        // Check data types
        const [columnInfo] = await promisePool.execute(`
            SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE 
            FROM INFORMATION_SCHEMA.COLUMNS 
            WHERE TABLE_NAME = 'don_hang' AND COLUMN_NAME = 'id'
        `);
        console.log(`🔍 Cấu trúc cột ID:`, columnInfo[0]);
        
        console.log('\n🎯 TROUBLESHOOTING GUIDE');
        console.log('-'.repeat(40));
        console.log('1. Kiểm tra browser console có lỗi EJS không');
        console.log('2. Kiểm tra Network tab có request nào failed không');
        console.log('3. Kiểm tra session có hết hạn không');
        console.log('4. Clear browser cache và reload');
        console.log('5. Kiểm tra route /employee/orders có hoạt động không');
        
        console.log('\n✅ DEBUG HOÀN TẤT!');
        
    } catch (error) {
        console.error('❌ Debug failed:', error);
    }
}

// Chạy debug
debugOrderId()
    .then(() => process.exit(0))
    .catch(error => {
        console.error('💥 Script crashed:', error);
        process.exit(1);
    });
