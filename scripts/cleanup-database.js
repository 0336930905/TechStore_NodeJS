const { promisePool } = require('../config/database');

/**
 * Script để xóa bảng hoa_don và các bảng liên quan
 * Chạy script này để dọn dẹp database
 */
async function removeInvoiceTables() {
    try {
        console.log('🗑️  Bắt đầu xóa các bảng hóa đơn...');

        // Kiểm tra và xóa bảng hoa_don_chi_tiet nếu tồn tại
        const [hoaDonChiTietExists] = await promisePool.execute(`
            SELECT COUNT(*) as count 
            FROM INFORMATION_SCHEMA.TABLES 
            WHERE TABLE_SCHEMA = DATABASE() 
            AND TABLE_NAME = 'hoa_don_chi_tiet'
        `);

        if (hoaDonChiTietExists[0].count > 0) {
            await promisePool.execute('DROP TABLE IF EXISTS hoa_don_chi_tiet');
            console.log('✅ Đã xóa bảng hoa_don_chi_tiet');
        } else {
            console.log('ℹ️  Bảng hoa_don_chi_tiet không tồn tại');
        }

        // Kiểm tra và xóa bảng hoa_don nếu tồn tại
        const [hoaDonExists] = await promisePool.execute(`
            SELECT COUNT(*) as count 
            FROM INFORMATION_SCHEMA.TABLES 
            WHERE TABLE_SCHEMA = DATABASE() 
            AND TABLE_NAME = 'hoa_don'
        `);

        if (hoaDonExists[0].count > 0) {
            await promisePool.execute('DROP TABLE IF EXISTS hoa_don');
            console.log('✅ Đã xóa bảng hoa_don');
        } else {
            console.log('ℹ️  Bảng hoa_don không tồn tại');
        }

        // Kiểm tra và xóa các bảng khác liên quan đến hóa đơn nếu có
        const relatedTables = ['invoice_items', 'invoices', 'bills'];
        
        for (const tableName of relatedTables) {
            const [tableExists] = await promisePool.execute(`
                SELECT COUNT(*) as count 
                FROM INFORMATION_SCHEMA.TABLES 
                WHERE TABLE_SCHEMA = DATABASE() 
                AND TABLE_NAME = ?
            `, [tableName]);

            if (tableExists[0].count > 0) {
                await promisePool.execute(`DROP TABLE IF EXISTS ${tableName}`);
                console.log(`✅ Đã xóa bảng ${tableName}`);
            }
        }

        console.log('🎉 Hoàn thành việc dọn dẹp database!');
        console.log('📊 Từ giờ hệ thống sẽ sử dụng báo cáo đơn hàng thay vì hóa đơn');

        // Hiển thị các bảng còn lại
        const [remainingTables] = await promisePool.execute(`
            SELECT TABLE_NAME 
            FROM INFORMATION_SCHEMA.TABLES 
            WHERE TABLE_SCHEMA = DATABASE() 
            ORDER BY TABLE_NAME
        `);

        console.log('\n📋 Các bảng còn lại trong database:');
        remainingTables.forEach(table => {
            console.log(`   - ${table.TABLE_NAME}`);
        });

    } catch (error) {
        console.error('❌ Lỗi khi xóa bảng hóa đơn:', error);
    }
}

/**
 * Script để cập nhật cấu trúc bảng don_hang (nếu cần)
 */
async function updateOrderTable() {
    try {
        console.log('\n🔧 Kiểm tra và cập nhật bảng don_hang...');

        // Kiểm tra các cột cần thiết trong bảng don_hang
        const [columns] = await promisePool.execute(`
            SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE, COLUMN_DEFAULT
            FROM INFORMATION_SCHEMA.COLUMNS 
            WHERE TABLE_SCHEMA = DATABASE() 
            AND TABLE_NAME = 'don_hang'
            ORDER BY ORDINAL_POSITION
        `);

        console.log('📋 Cấu trúc bảng don_hang hiện tại:');
        columns.forEach(col => {
            console.log(`   - ${col.COLUMN_NAME}: ${col.DATA_TYPE}${col.IS_NULLABLE === 'NO' ? ' NOT NULL' : ''}`);
        });

        // Thêm cột ghi_chu_nhan_vien nếu chưa có (để lưu ghi chú của nhân viên khi xử lý đơn hàng)
        const ghiChuNhanVienExists = columns.find(col => col.COLUMN_NAME === 'ghi_chu_nhan_vien');
        
        if (!ghiChuNhanVienExists) {
            await promisePool.execute(`
                ALTER TABLE don_hang 
                ADD COLUMN ghi_chu_nhan_vien TEXT NULL 
                COMMENT 'Ghi chú của nhân viên khi xử lý đơn hàng'
            `);
            console.log('✅ Đã thêm cột ghi_chu_nhan_vien');
        } else {
            console.log('ℹ️  Cột ghi_chu_nhan_vien đã tồn tại');
        }

        // Thêm cột ngay_cap_nhat nếu chưa có
        const ngayCapNhatExists = columns.find(col => col.COLUMN_NAME === 'ngay_cap_nhat');
        
        if (!ngayCapNhatExists) {
            await promisePool.execute(`
                ALTER TABLE don_hang 
                ADD COLUMN ngay_cap_nhat TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
                COMMENT 'Thời gian cập nhật đơn hàng lần cuối'
            `);
            console.log('✅ Đã thêm cột ngay_cap_nhat');
        } else {
            console.log('ℹ️  Cột ngay_cap_nhat đã tồn tại');
        }

        console.log('✅ Cập nhật bảng don_hang hoàn tất');

    } catch (error) {
        console.error('❌ Lỗi khi cập nhật bảng don_hang:', error);
    }
}

/**
 * Chạy toàn bộ script
 */
async function runDatabaseCleanup() {
    console.log('🚀 BẮT ĐẦU DỌN DẸP DATABASE');
    console.log('=====================================\n');

    await removeInvoiceTables();
    await updateOrderTable();

    console.log('\n=====================================');
    console.log('🎉 HOÀN THÀNH DỌN DẸP DATABASE');
    console.log('📝 Ghi chú: Hệ thống đã được cấu hình để sử dụng báo cáo đơn hàng thay vì hóa đơn');
    
    process.exit(0);
}

// Chạy script nếu file được gọi trực tiếp
if (require.main === module) {
    runDatabaseCleanup();
}

module.exports = {
    removeInvoiceTables,
    updateOrderTable,
    runDatabaseCleanup
};
