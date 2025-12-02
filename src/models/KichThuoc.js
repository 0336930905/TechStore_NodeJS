const { promisePool } = require('../config/database');

class KichThuoc {
    // Lấy tất cả kích thước
    static async getAll() {
        const [rows] = await promisePool.execute(
            'SELECT * FROM kich_thuoc ORDER BY ten_kich_thuoc'
        );
        return rows;
    }

    // Lấy kích thước theo ID
    static async findById(id) {
        const [rows] = await promisePool.execute(
            'SELECT * FROM kich_thuoc WHERE id = ?',
            [id]
        );
        return rows[0];
    }

    // Tạo kích thước mới
    static async create(data) {
        const { ten_kich_thuoc } = data;
        const [result] = await promisePool.execute(
            'INSERT INTO kich_thuoc (ten_kich_thuoc) VALUES (?)',
            [ten_kich_thuoc]
        );
        return result;
    }

    // Cập nhật kích thước
    static async update(id, data) {
        const { ten_kich_thuoc } = data;
        const [result] = await promisePool.execute(
            'UPDATE kich_thuoc SET ten_kich_thuoc = ? WHERE id = ?',
            [ten_kich_thuoc, id]
        );
        return result;
    }

    // Xóa kích thước
    static async delete(id) {
        const [result] = await promisePool.execute(
            'DELETE FROM kich_thuoc WHERE id = ?',
            [id]
        );
        return result;
    }
}

module.exports = KichThuoc;
