#!/usr/bin/env node

/**
 * SCRIPT THÊM CỘT NGƯỜI XÁC NHẬN VÀO BẢNG ĐƠN HÀNG
 * Chạy: node scripts/add-employee-column.js
 */

const { promisePool } = require('../src/config/database');

async function addEmployeeColumns() {
    console.log('🔧 THÊM CỘT NGƯỜI XÁC NHẬN VÀO BẢNG ĐƠN HÀNG');
    console.log('='.repeat(60));
    
    try {
        // Kết nối database
        console.log('📡 Đang kết nối database...');
        
        // Kiểm tra cột nguoi_xu_ly đã tồn tại chưa
        const [existingColumns] = await promisePool.execute(`
            SELECT COLUMN_NAME 
            FROM INFORMATION_SCHEMA.COLUMNS 
            WHERE TABLE_SCHEMA = DATABASE() 
            AND TABLE_NAME = 'don_hang' 
            AND COLUMN_NAME IN ('nguoi_xu_ly', 'ngay_xu_ly', 'ghi_chu_nhan_vien')
        `);
        
        const existingColumnNames = existingColumns.map(col => col.COLUMN_NAME);
        
        console.log('📋 Các cột hiện tại:', existingColumnNames);
        
        // Thêm cột nguoi_xu_ly nếu chưa có
        if (!existingColumnNames.includes('nguoi_xu_ly')) {
            console.log('➕ Thêm cột nguoi_xu_ly...');
            await promisePool.execute(`
                ALTER TABLE don_hang 
                ADD COLUMN nguoi_xu_ly INT DEFAULT NULL 
                COMMENT 'ID nhân viên xử lý đơn hàng'
            `);
            
            // Thêm foreign key
            await promisePool.execute(`
                ALTER TABLE don_hang 
                ADD CONSTRAINT fk_don_hang_nguoi_xu_ly 
                FOREIGN KEY (nguoi_xu_ly) REFERENCES tai_khoan(id) 
                ON DELETE SET NULL ON UPDATE CASCADE
            `);
            
            console.log('✅ Đã thêm cột nguoi_xu_ly và foreign key');
        } else {
            console.log('⏭️ Cột nguoi_xu_ly đã tồn tại');
        }
        
        // Thêm cột ngay_xu_ly nếu chưa có
        if (!existingColumnNames.includes('ngay_xu_ly')) {
            console.log('➕ Thêm cột ngay_xu_ly...');
            await promisePool.execute(`
                ALTER TABLE don_hang 
                ADD COLUMN ngay_xu_ly DATETIME DEFAULT NULL 
                COMMENT 'Thời gian nhân viên xử lý đơn hàng'
            `);
            console.log('✅ Đã thêm cột ngay_xu_ly');
        } else {
            console.log('⏭️ Cột ngay_xu_ly đã tồn tại');
        }
        
        // Thêm cột ghi_chu_nhan_vien nếu chưa có
        if (!existingColumnNames.includes('ghi_chu_nhan_vien')) {
            console.log('➕ Thêm cột ghi_chu_nhan_vien...');
            await promisePool.execute(`
                ALTER TABLE don_hang 
                ADD COLUMN ghi_chu_nhan_vien TEXT DEFAULT NULL 
                COMMENT 'Ghi chú của nhân viên khi xử lý đơn hàng'
            `);
            console.log('✅ Đã thêm cột ghi_chu_nhan_vien');
        } else {
            console.log('⏭️ Cột ghi_chu_nhan_vien đã tồn tại');
        }
        
        // Kiểm tra cấu trúc bảng sau khi thêm
        console.log('\n📊 KIỂM TRA CẤU TRÚC BẢNG SAU KHI CẬP NHẬT');
        console.log('-'.repeat(50));
        
        const [columns] = await promisePool.execute(`
            SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE, COLUMN_DEFAULT, COLUMN_COMMENT
            FROM INFORMATION_SCHEMA.COLUMNS 
            WHERE TABLE_SCHEMA = DATABASE() 
            AND TABLE_NAME = 'don_hang' 
            AND COLUMN_NAME IN ('id', 'trang_thai', 'nguoi_xu_ly', 'ngay_xu_ly', 'ghi_chu_nhan_vien')
            ORDER BY ORDINAL_POSITION
        `);
        
        columns.forEach(col => {
            console.log(`📋 ${col.COLUMN_NAME}: ${col.DATA_TYPE} (${col.IS_NULLABLE === 'YES' ? 'NULL' : 'NOT NULL'}) - ${col.COLUMN_COMMENT || 'No comment'}`);
        });
        
        // Test query để kiểm tra
        console.log('\n🧪 TEST QUERY');
        console.log('-'.repeat(30));
        
        const [testResult] = await promisePool.execute(`
            SELECT COUNT(*) as total_orders 
            FROM don_hang
        `);
        
        console.log(`📊 Tổng số đơn hàng trong hệ thống: ${testResult[0].total_orders}`);
        
        // Tạo test data
        console.log('\n🔧 CẬP NHẬT DỮ LIỆU TEST');
        console.log('-'.repeat(40));
        
        // Lấy ID của nhân viên đầu tiên
        const [employees] = await promisePool.execute(`
            SELECT id, ho_ten 
            FROM tai_khoan 
            WHERE vai_tro = 'employee' 
            LIMIT 1
        `);
        
        if (employees.length > 0) {
            const employeeId = employees[0].id;
            const employeeName = employees[0].ho_ten;
            
            console.log(`👤 Sử dụng nhân viên test: ${employeeName} (ID: ${employeeId})`);
            
            // Cập nhật một vài đơn hàng đã xử lý
            const [updated] = await promisePool.execute(`
                UPDATE don_hang 
                SET nguoi_xu_ly = ?, 
                    ngay_xu_ly = NOW(),
                    ghi_chu_nhan_vien = 'Cập nhật từ script migration'
                WHERE trang_thai IN ('da_xac_nhan', 'dang_giao', 'da_giao') 
                AND nguoi_xu_ly IS NULL
                LIMIT 3
            `, [employeeId]);
            
            console.log(`✅ Đã cập nhật ${updated.affectedRows} đơn hàng với thông tin nhân viên`);
        } else {
            console.log('⚠️ Không tìm thấy nhân viên nào để test');
        }
        
        console.log('\n🎉 HOÀN TẤT THÊM CỘT NGƯỜI XÁC NHẬN!');
        console.log('✅ Database đã sẵn sàng track thông tin nhân viên xử lý');
        
    } catch (error) {
        console.error('❌ Lỗi khi thêm cột:', error);
        process.exit(1);
    }
}

// Chạy script
addEmployeeColumns()
    .then(() => {
        console.log('\n🚀 SCRIPT HOÀN TẤT - HỆ THỐNG SẴN SÀNG!');
        process.exit(0);
    })
    .catch(error => {
        console.error('💥 Script thất bại:', error);
        process.exit(1);
    });
