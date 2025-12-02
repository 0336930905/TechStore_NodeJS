const { promisePool } = require('../config/database');

class DanhMuc {
    // Lấy tất cả danh mục
    static async getAll() {
        const [rows] = await promisePool.execute(
            'SELECT * FROM danh_muc ORDER BY ten_danh_muc'
        );
        return rows;
    }

    // Lấy danh mục theo ID
    static async findById(id) {
        const [rows] = await promisePool.execute(
            'SELECT * FROM danh_muc WHERE id = ?',
            [id]
        );
        return rows[0];
    }

    // Tạo danh mục mới
    static async create(data) {
        const { ten_danh_muc } = data;
        const [result] = await promisePool.execute(
            'INSERT INTO danh_muc (ten_danh_muc) VALUES (?)',
            [ten_danh_muc]
        );
        return result;
    }

    // Cập nhật danh mục
    static async update(id, data) {
        const { ten_danh_muc } = data;
        const [result] = await promisePool.execute(
            'UPDATE danh_muc SET ten_danh_muc = ? WHERE id = ?',
            [ten_danh_muc, id]
        );
        return result;
    }

    // Xóa danh mục
    static async delete(id) {
        const [result] = await promisePool.execute(
            'DELETE FROM danh_muc WHERE id = ?',
            [id]
        );
        return result;
    }

    // Kiểm tra danh mục có sản phẩm không
    static async hasProducts(id) {
        const [rows] = await promisePool.execute(
            'SELECT COUNT(*) as count FROM san_pham WHERE id_danh_muc = ?',
            [id]
        );
        return rows[0].count > 0;
    }

    // Đếm số sản phẩm trong danh mục
    static async countProducts(id) {
        const [rows] = await promisePool.execute(
            'SELECT COUNT(*) as count FROM san_pham WHERE id_danh_muc = ?',
            [id]
        );
        return rows[0].count;
    }
}

module.exports = DanhMuc;
