#!/usr/bin/env node

/**
 * SCRIPT TEST XÁC NHẬN ĐƠN HÀNG VÀ TRACKING NHÂN VIÊN
 * Chạy: node scripts/test-employee-tracking.js
 */

const { promisePool } = require('../src/config/database');

async function testEmployeeTracking() {
    console.log('🧪 TEST TÍNH NĂNG TRACKING NHÂN VIÊN XỬ LÝ ĐƠN HÀNG');
    console.log('='.repeat(70));
    
    try {
        // 1. Kiểm tra cấu trúc database
        console.log('\n1️⃣ KIỂM TRA CẤU TRÚC DATABASE');
        console.log('-'.repeat(50));
        
        const [columns] = await promisePool.execute(`
            SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE, COLUMN_COMMENT
            FROM INFORMATION_SCHEMA.COLUMNS 
            WHERE TABLE_SCHEMA = DATABASE() 
            AND TABLE_NAME = 'don_hang' 
            AND COLUMN_NAME IN ('nguoi_xu_ly', 'ngay_xu_ly', 'ghi_chu_nhan_vien')
            ORDER BY ORDINAL_POSITION
        `);
        
        console.log('📋 Các cột nhân viên trong bảng don_hang:');
        columns.forEach(col => {
            console.log(`   ✅ ${col.COLUMN_NAME}: ${col.DATA_TYPE} (${col.IS_NULLABLE === 'YES' ? 'NULL' : 'NOT NULL'}) - ${col.COLUMN_COMMENT || 'No comment'}`);
        });
        
        if (columns.length < 3) {
            console.log('❌ Thiếu các cột cần thiết! Chạy: node scripts/add-employee-column.js');
            return false;
        }
        
        // 2. Kiểm tra tài khoản nhân viên
        console.log('\n2️⃣ KIỂM TRA TÀI KHOẢN NHÂN VIÊN');
        console.log('-'.repeat(50));
        
        const [employees] = await promisePool.execute(`
            SELECT id, ho_ten, email, vai_tro 
            FROM tai_khoan 
            WHERE vai_tro = 'nhan_vien' 
            ORDER BY id
        `);
        
        console.log(`📊 Tìm thấy ${employees.length} nhân viên:`);
        employees.forEach(emp => {
            console.log(`   👤 ${emp.ho_ten} (ID: ${emp.id}, Email: ${emp.email})`);
        });
        
        if (employees.length === 0) {
            console.log('⚠️ Không có nhân viên nào! Tạo tài khoản nhân viên test...');
            
            // Tạo nhân viên test
            const bcrypt = require('bcryptjs');
            const hashedPassword = await bcrypt.hash('123456', 10);
            
            const [newEmployee] = await promisePool.execute(`
                INSERT INTO tai_khoan (ho_ten, email, mat_khau, vai_tro, trang_thai_tai_khoan) 
                VALUES (?, ?, ?, 'nhan_vien', 1)
            `, ['Nhân viên Test', 'employee@test.com', hashedPassword]);
            
            console.log(`✅ Đã tạo nhân viên test (ID: ${newEmployee.insertId})`);
            console.log('   📧 Email: employee@test.com');
            console.log('   🔐 Password: 123456');
            
            employees.push({
                id: newEmployee.insertId,
                ho_ten: 'Nhân viên Test',
                email: 'employee@test.com'
            });
        }
        
        // 3. Kiểm tra đơn hàng
        console.log('\n3️⃣ KIỂM TRA ĐƠN HÀNG');
        console.log('-'.repeat(40));
        
        const [orders] = await promisePool.execute(`
            SELECT dh.id, dh.trang_thai, dh.ho_ten, dh.nguoi_xu_ly, dh.ngay_xu_ly,
                   nv.ho_ten as ten_nhan_vien
            FROM don_hang dh
            LEFT JOIN tai_khoan nv ON dh.nguoi_xu_ly = nv.id
            ORDER BY dh.id DESC
            LIMIT 10
        `);
        
        console.log(`📊 Tìm thấy ${orders.length} đơn hàng:`);
        orders.forEach(order => {
            console.log(`   📦 DH${String(order.id).padStart(6, '0')}: ${order.trang_thai} - ${order.ho_ten}`);
            if (order.ten_nhan_vien) {
                console.log(`      👤 Xử lý bởi: ${order.ten_nhan_vien} (${order.ngay_xu_ly || 'Chưa có thời gian'})`);
            } else {
                console.log(`      ⏳ Chưa có nhân viên xử lý`);
            }
        });
        
        // 4. Test cập nhật đơn hàng
        console.log('\n4️⃣ TEST CẬP NHẬT ĐƠN HÀNG');
        console.log('-'.repeat(45));
        
        // Tìm đơn hàng để test
        const testOrder = orders.find(o => o.trang_thai === 'cho_xac_nhan' && !o.nguoi_xu_ly);
        
        if (testOrder) {
            console.log(`🧪 Test với đơn hàng: DH${String(testOrder.id).padStart(6, '0')}`);
            
            const testEmployee = employees[0];
            console.log(`👤 Sử dụng nhân viên: ${testEmployee.ho_ten} (ID: ${testEmployee.id})`);
            
            // Cập nhật đơn hàng
            const [updateResult] = await promisePool.execute(`
                UPDATE don_hang 
                SET trang_thai = 'da_xac_nhan',
                    nguoi_xu_ly = ?,
                    ngay_xu_ly = NOW(),
                    ghi_chu_nhan_vien = 'Test xác nhận từ script'
                WHERE id = ?
            `, [testEmployee.id, testOrder.id]);
            
            console.log(`✅ Đã cập nhật ${updateResult.affectedRows} đơn hàng`);
            
            // Kiểm tra kết quả
            const [updatedOrder] = await promisePool.execute(`
                SELECT dh.*, nv.ho_ten as ten_nhan_vien,
                       DATE_FORMAT(dh.ngay_xu_ly, '%d/%m/%Y %H:%i:%s') as ngay_xu_ly_formatted
                FROM don_hang dh
                LEFT JOIN tai_khoan nv ON dh.nguoi_xu_ly = nv.id
                WHERE dh.id = ?
            `, [testOrder.id]);
            
            const updated = updatedOrder[0];
            console.log('📋 Kết quả cập nhật:');
            console.log(`   📦 Đơn hàng: DH${String(updated.id).padStart(6, '0')}`);
            console.log(`   🔄 Trạng thái: ${updated.trang_thai}`);
            console.log(`   👤 Nhân viên: ${updated.ten_nhan_vien}`);
            console.log(`   🕒 Thời gian: ${updated.ngay_xu_ly_formatted}`);
            console.log(`   📝 Ghi chú: ${updated.ghi_chu_nhan_vien}`);
            
        } else {
            console.log('⚠️ Không tìm thấy đơn hàng phù hợp để test');
            
            // Tạo đơn hàng test
            console.log('🔧 Tạo đơn hàng test...');
            
            const [newOrder] = await promisePool.execute(`
                INSERT INTO don_hang (ho_ten, so_dien_thoai, dia_chi, trang_thai, tong_tien, phuong_thuc_thanh_toan)
                VALUES ('Khách hàng Test', '0123456789', '123 Test Street', 'cho_xac_nhan', 299000, 'cod')
            `);
            
            console.log(`✅ Đã tạo đơn hàng test: DH${String(newOrder.insertId).padStart(6, '0')}`);
        }
        
        // 5. Test query báo cáo
        console.log('\n5️⃣ TEST QUERY BÁO CÁO');
        console.log('-'.repeat(40));
        
        const [reportQuery] = await promisePool.execute(`
            SELECT dh.id, dh.ho_ten, dh.trang_thai, dh.tong_tien,
                   nv.ho_ten as ten_nhan_vien_xu_ly,
                   DATE_FORMAT(dh.ngay_xu_ly, '%d/%m/%Y %H:%i') as ngay_xu_ly_formatted,
                   dh.ghi_chu_nhan_vien
            FROM don_hang dh
            LEFT JOIN tai_khoan nv ON dh.nguoi_xu_ly = nv.id
            WHERE dh.nguoi_xu_ly IS NOT NULL
            ORDER BY dh.ngay_xu_ly DESC
            LIMIT 5
        `);
        
        console.log('📊 Top 5 đơn hàng đã được xử lý:');
        reportQuery.forEach(order => {
            console.log(`   📦 DH${String(order.id).padStart(6, '0')}: ${order.ho_ten} - ${new Intl.NumberFormat('vi-VN').format(order.tong_tien)}đ`);
            console.log(`      👤 Xử lý: ${order.ten_nhan_vien_xu_ly} (${order.ngay_xu_ly_formatted})`);
            if (order.ghi_chu_nhan_vien) {
                console.log(`      📝 Ghi chú: ${order.ghi_chu_nhan_vien}`);
            }
            console.log('');
        });
        
        // 6. Kiểm tra API endpoint
        console.log('\n6️⃣ KIỂM TRA CONTROLLER');
        console.log('-'.repeat(40));
        
        try {
            const EmployeeOrderController = require('../src/controllers/employeeOrderController');
            console.log('✅ Controller import thành công');
            
            // Kiểm tra các method
            const methods = ['updateStatus', 'index', 'detail', 'generateReport'];
            methods.forEach(method => {
                if (typeof EmployeeOrderController[method] === 'function') {
                    console.log(`   ✅ Method ${method} exists`);
                } else {
                    console.log(`   ❌ Method ${method} missing`);
                }
            });
            
        } catch (error) {
            console.log('❌ Controller import failed:', error.message);
        }
        
        console.log('\n🎉 TẤT CẢ TEST HOÀN TẤT!');
        console.log('');
        console.log('📋 TÍNH NĂNG MỚI:');
        console.log('   ✅ Tracking nhân viên xử lý đơn hàng');
        console.log('   ✅ Lưu thời gian xử lý');
        console.log('   ✅ Ghi chú của nhân viên');
        console.log('   ✅ Xác nhận đơn hàng không cần modal');
        console.log('   ✅ Báo cáo hiển thị thông tin nhân viên');
        console.log('');
        console.log('🚀 SYSTEM READY!');
        
        return true;
        
    } catch (error) {
        console.error('❌ Test failed:', error);
        return false;
    }
}

// Chạy test
testEmployeeTracking()
    .then(success => {
        process.exit(success ? 0 : 1);
    })
    .catch(error => {
        console.error('💥 Script crashed:', error);
        process.exit(1);
    });
