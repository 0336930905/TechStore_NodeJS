const { promisePool } = require('../config/database');

// Tự động tạo bảng dia_chi nếu chưa tồn tại
(async function createTableIfNotExists() {
    try {
        await promisePool.execute(`
            CREATE TABLE IF NOT EXISTS dia_chi (
                id INT AUTO_INCREMENT PRIMARY KEY,
                id_tai_khoan INT NOT NULL,
                ho_ten VARCHAR(255) NOT NULL COMMENT 'Tên người nhận',
                so_dien_thoai VARCHAR(15) NOT NULL COMMENT 'Số điện thoại người nhận',
                dia_chi_chi_tiet TEXT NOT NULL COMMENT 'Địa chỉ chi tiết (số nhà, đường, phường/xã)',
                tinh_thanh_pho VARCHAR(100) NOT NULL COMMENT 'Tỉnh/Thành phố',
                quan_huyen VARCHAR(100) NOT NULL COMMENT 'Quận/Huyện',
                phuong_xa VARCHAR(100) NOT NULL COMMENT 'Phường/Xã',
                ma_buu_dien VARCHAR(10) DEFAULT NULL COMMENT 'Mã bưu điện',
                loai_dia_chi ENUM('nha_rieng', 'cong_ty', 'khac') DEFAULT 'nha_rieng' COMMENT 'Loại địa chỉ',
                la_dia_chi_mac_dinh TINYINT DEFAULT 0 COMMENT '1: là địa chỉ mặc định, 0: không phải',
                ghi_chu TEXT DEFAULT NULL COMMENT 'Ghi chú thêm về địa chỉ',
                ngay_tao TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                ngay_cap_nhat TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                
                FOREIGN KEY (id_tai_khoan) REFERENCES tai_khoan(id) ON DELETE CASCADE,
                INDEX idx_tai_khoan (id_tai_khoan),
                INDEX idx_mac_dinh (id_tai_khoan, la_dia_chi_mac_dinh)
            ) COMMENT = 'Bảng quản lý địa chỉ giao hàng của khách hàng'
        `);
        console.log('Bảng dia_chi đã được tạo hoặc đã tồn tại');
    } catch (error) {
        console.error('Lỗi khi tạo bảng dia_chi:', error);
    }
})();

class DiaChi {
    // Lấy tất cả địa chỉ của một tài khoản
    static async getByAccountId(id_tai_khoan) {
        const [rows] = await promisePool.execute(`
            SELECT * FROM dia_chi 
            WHERE id_tai_khoan = ? 
            ORDER BY la_dia_chi_mac_dinh DESC, ngay_cap_nhat DESC
        `, [id_tai_khoan]);
        return rows;
    }

    // Lấy địa chỉ mặc định của một tài khoản
    static async getDefaultByAccountId(id_tai_khoan) {
        const [rows] = await promisePool.execute(`
            SELECT * FROM dia_chi 
            WHERE id_tai_khoan = ? AND la_dia_chi_mac_dinh = 1 
            LIMIT 1
        `, [id_tai_khoan]);
        return rows[0];
    }

    // Lấy địa chỉ theo ID
    static async findById(id) {
        const [rows] = await promisePool.execute(
            'SELECT * FROM dia_chi WHERE id = ?',
            [id]
        );
        return rows[0];
    }

    // Tạo địa chỉ mới
    static async create(data) {
        const {
            id_tai_khoan,
            ho_ten,
            so_dien_thoai,
            dia_chi_chi_tiet,
            tinh_thanh_pho,
            quan_huyen,
            phuong_xa,
            ma_buu_dien,
            loai_dia_chi,
            la_dia_chi_mac_dinh,
            ghi_chu
        } = data;

        // Nếu đây là địa chỉ mặc định, bỏ mặc định của các địa chỉ khác
        if (la_dia_chi_mac_dinh) {
            await this.removeDefaultAddress(id_tai_khoan);
        }

        const [result] = await promisePool.execute(`
            INSERT INTO dia_chi 
            (id_tai_khoan, ho_ten, so_dien_thoai, dia_chi_chi_tiet, tinh_thanh_pho, 
             quan_huyen, phuong_xa, ma_buu_dien, loai_dia_chi, la_dia_chi_mac_dinh, ghi_chu)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            id_tai_khoan, ho_ten, so_dien_thoai, dia_chi_chi_tiet, tinh_thanh_pho,
            quan_huyen, phuong_xa, ma_buu_dien, loai_dia_chi || 'nha_rieng',
            la_dia_chi_mac_dinh || 0, ghi_chu
        ]);

        return result;
    }

    // Cập nhật địa chỉ
    static async update(id, data) {
        const {
            ho_ten,
            so_dien_thoai,
            dia_chi_chi_tiet,
            tinh_thanh_pho,
            quan_huyen,
            phuong_xa,
            ma_buu_dien,
            loai_dia_chi,
            la_dia_chi_mac_dinh,
            ghi_chu
        } = data;

        // Lấy thông tin địa chỉ hiện tại
        const currentAddress = await this.findById(id);
        if (!currentAddress) {
            throw new Error('Không tìm thấy địa chỉ');
        }

        // Nếu đây là địa chỉ mặc định, bỏ mặc định của các địa chỉ khác
        if (la_dia_chi_mac_dinh) {
            await this.removeDefaultAddress(currentAddress.id_tai_khoan);
        }

        const [result] = await promisePool.execute(`
            UPDATE dia_chi SET 
                ho_ten = ?, so_dien_thoai = ?, dia_chi_chi_tiet = ?, 
                tinh_thanh_pho = ?, quan_huyen = ?, phuong_xa = ?, 
                ma_buu_dien = ?, loai_dia_chi = ?, la_dia_chi_mac_dinh = ?, ghi_chu = ?
            WHERE id = ?
        `, [
            ho_ten, so_dien_thoai, dia_chi_chi_tiet, tinh_thanh_pho,
            quan_huyen, phuong_xa, ma_buu_dien, loai_dia_chi,
            la_dia_chi_mac_dinh, ghi_chu, id
        ]);

        return result;
    }

    // Xóa địa chỉ
    static async delete(id) {
        const [result] = await promisePool.execute(
            'DELETE FROM dia_chi WHERE id = ?',
            [id]
        );
        return result;
    }

    // Đặt địa chỉ làm mặc định
    static async setAsDefault(id) {
        // Lấy thông tin địa chỉ
        const address = await this.findById(id);
        if (!address) {
            throw new Error('Không tìm thấy địa chỉ');
        }

        // Bỏ mặc định của các địa chỉ khác
        await this.removeDefaultAddress(address.id_tai_khoan);

        // Đặt địa chỉ này làm mặc định
        const [result] = await promisePool.execute(
            'UPDATE dia_chi SET la_dia_chi_mac_dinh = 1 WHERE id = ?',
            [id]
        );

        return result;
    }

    // Bỏ mặc định của tất cả địa chỉ của một tài khoản
    static async removeDefaultAddress(id_tai_khoan) {
        await promisePool.execute(
            'UPDATE dia_chi SET la_dia_chi_mac_dinh = 0 WHERE id_tai_khoan = ?',
            [id_tai_khoan]
        );
    }

    // Kiểm tra địa chỉ thuộc về tài khoản
    static async belongsToAccount(id, id_tai_khoan) {
        const [rows] = await promisePool.execute(
            'SELECT id FROM dia_chi WHERE id = ? AND id_tai_khoan = ?',
            [id, id_tai_khoan]
        );
        return rows.length > 0;
    }

    // Đếm số địa chỉ của một tài khoản
    static async countByAccountId(id_tai_khoan) {
        const [rows] = await promisePool.execute(
            'SELECT COUNT(*) as count FROM dia_chi WHERE id_tai_khoan = ?',
            [id_tai_khoan]
        );
        return rows[0].count;
    }

    // Lấy địa chỉ đầy đủ (format string)
    static formatFullAddress(address) {
        if (!address) return '';
        
        const parts = [
            address.dia_chi_chi_tiet,
            address.phuong_xa,
            address.quan_huyen,
            address.tinh_thanh_pho
        ].filter(part => part && part.trim());
        
        return parts.join(', ');
    }

    // Tạo địa chỉ mặc định cho tài khoản mới
    static async createDefaultAddress(id_tai_khoan, ho_ten) {
        return await this.create({
            id_tai_khoan,
            ho_ten,
            so_dien_thoai: '',
            dia_chi_chi_tiet: '',
            tinh_thanh_pho: '',
            quan_huyen: '',
            phuong_xa: '',
            loai_dia_chi: 'nha_rieng',
            la_dia_chi_mac_dinh: 1,
            ghi_chu: 'Địa chỉ mặc định'
        });
    }

    // Lấy thống kê địa chỉ theo tỉnh/thành phố
    static async getStatsByProvince() {
        const [rows] = await promisePool.execute(`
            SELECT tinh_thanh_pho, COUNT(*) as so_luong 
            FROM dia_chi 
            GROUP BY tinh_thanh_pho 
            ORDER BY so_luong DESC
        `);
        return rows;
    }

    // Tìm kiếm địa chỉ
    static async search(id_tai_khoan, keyword) {
        const [rows] = await promisePool.execute(`
            SELECT * FROM dia_chi 
            WHERE id_tai_khoan = ? AND (
                ho_ten LIKE ? OR 
                so_dien_thoai LIKE ? OR 
                dia_chi_chi_tiet LIKE ? OR 
                tinh_thanh_pho LIKE ? OR
                quan_huyen LIKE ? OR
                phuong_xa LIKE ?
            )
            ORDER BY la_dia_chi_mac_dinh DESC, ngay_cap_nhat DESC
        `, [id_tai_khoan, `%${keyword}%`, `%${keyword}%`, `%${keyword}%`, 
            `%${keyword}%`, `%${keyword}%`, `%${keyword}%`]);
        return rows;
    }
}

module.exports = DiaChi;
