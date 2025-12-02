const { promisePool } = require('../config/database');
const bcrypt = require('bcryptjs');

// Thực hiện ALTER TABLE để thêm trường mới nếu chưa tồn tại
(async function addColumnIfNotExists() {
    try {
        // Kiểm tra xem cột trang_thai_tai_khoan đã tồn tại chưa
        const [columns] = await promisePool.execute(
            "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'tai_khoan' AND COLUMN_NAME = 'trang_thai_tai_khoan'"
        );
        
        if (columns.length === 0) {
            // Thêm cột trang_thai_tai_khoan nếu chưa tồn tại
            await promisePool.execute(
                "ALTER TABLE tai_khoan ADD COLUMN trang_thai_tai_khoan TINYINT DEFAULT 1 COMMENT '1: hoạt động, 0: bị khóa'"
            );
            console.log('Đã thêm cột trang_thai_tai_khoan vào bảng tai_khoan');
        }
        
        // Kiểm tra xem cột ly_do_khoa đã tồn tại chưa
        const [lyDoKhoaColumns] = await promisePool.execute(
            "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'tai_khoan' AND COLUMN_NAME = 'ly_do_khoa'"
        );
        
        if (lyDoKhoaColumns.length === 0) {
            // Thêm cột ly_do_khoa nếu chưa tồn tại
            await promisePool.execute(
                "ALTER TABLE tai_khoan ADD COLUMN ly_do_khoa TEXT DEFAULT NULL COMMENT 'Lý do tài khoản bị khóa'"
            );
            console.log('Đã thêm cột ly_do_khoa vào bảng tai_khoan');
        }
    } catch (error) {
        console.error('Lỗi khi thêm cột mới vào bảng tai_khoan:', error);
    }
})();

class TaiKhoan {
    // Lấy tất cả tài khoản
    static async getAll() {
        const [rows] = await promisePool.execute(
            'SELECT id, ho_ten, email, vai_tro, trang_thai_tai_khoan, ly_do_khoa, ngay_tao FROM tai_khoan ORDER BY ngay_tao DESC'
        );
        return rows;
    }

    // Tìm tài khoản theo ID
    static async findById(id) {
        const [rows] = await promisePool.execute(
            'SELECT id, ho_ten, email, vai_tro, trang_thai_tai_khoan, ly_do_khoa, ngay_tao FROM tai_khoan WHERE id = ?',
            [id]
        );
        return rows[0];
    }

    // Tìm tài khoản theo email
    static async findByEmail(email) {
        const [rows] = await promisePool.execute(
            'SELECT * FROM tai_khoan WHERE email = ?',
            [email]
        );
        return rows[0];
    }

    // Tìm tài khoản theo email để đăng nhập (alias cho findByEmail)
    static async findByEmailOrUsername(emailOrUsername) {
        // Vì không có ten_dang_nhap, chỉ tìm theo email
        return await this.findByEmail(emailOrUsername);
    }

    // Tạo tài khoản mới
    static async create(data) {
        const { mat_khau, ho_ten, email, so_dien_thoai, vai_tro, trang_thai_tai_khoan = 1 } = data;
        const hashedPassword = await bcrypt.hash(mat_khau, 10);
        
        const [result] = await promisePool.execute(
            'INSERT INTO tai_khoan (ho_ten, email, so_dien_thoai, mat_khau, vai_tro, trang_thai_tai_khoan) VALUES (?, ?, ?, ?, ?, ?)',
            [ho_ten, email, so_dien_thoai, hashedPassword, vai_tro, trang_thai_tai_khoan]
        );
        return result;
    }

    // Cập nhật tài khoản
    static async update(id, data) {
        const { ho_ten, email, vai_tro, trang_thai_tai_khoan } = data;
        const [result] = await promisePool.execute(
            'UPDATE tai_khoan SET ho_ten = ?, email = ?, vai_tro = ?, trang_thai_tai_khoan = ? WHERE id = ?',
            [ho_ten, email, vai_tro, trang_thai_tai_khoan, id]
        );
        return result;
    }

    // Cập nhật mật khẩu
    static async updatePassword(id, mat_khau_moi) {
        const hashedPassword = await bcrypt.hash(mat_khau_moi, 10);
        const [result] = await promisePool.execute(
            'UPDATE tai_khoan SET mat_khau = ? WHERE id = ?',
            [hashedPassword, id]
        );
        return result;
    }

    // Khóa tài khoản
    static async lockAccount(id, ly_do_khoa) {
        const [result] = await promisePool.execute(
            'UPDATE tai_khoan SET trang_thai_tai_khoan = 0, ly_do_khoa = ? WHERE id = ?',
            [ly_do_khoa, id]
        );
        return result;
    }

    // Mở khóa tài khoản
    static async unlockAccount(id) {
        const [result] = await promisePool.execute(
            'UPDATE tai_khoan SET trang_thai_tai_khoan = 1, ly_do_khoa = NULL WHERE id = ?',
            [id]
        );
        return result;
    }

    // Xóa tài khoản
    static async delete(id) {
        const [result] = await promisePool.execute(
            'DELETE FROM tai_khoan WHERE id = ?',
            [id]
        );
        return result;
    }

    // Kiểm tra mật khẩu
    static async verifyPassword(plainPassword, hashedPassword) {
        return await bcrypt.compare(plainPassword, hashedPassword);
    }

    // Đếm tài khoản theo vai trò
    static async countByRole(vai_tro) {
        const [rows] = await promisePool.execute(
            'SELECT COUNT(*) as count FROM tai_khoan WHERE vai_tro = ?',
            [vai_tro]
        );
        return rows[0].count;
    }
    
    // Kiểm tra trạng thái tài khoản
    static async checkAccountStatus(id) {
        const [rows] = await promisePool.execute(
            'SELECT trang_thai_tai_khoan, ly_do_khoa FROM tai_khoan WHERE id = ?',
            [id]
        );
        return rows[0];
    }
}

module.exports = TaiKhoan;
