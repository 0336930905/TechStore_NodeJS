const { promisePool } = require('../config/database');

class SanPhamKichThuoc {
    // Lấy tất cả liên kết sản phẩm - kích thước
    static async getAll() {
        const [rows] = await promisePool.execute(`
            SELECT spkt.*, sp.ten_san_pham, kt.ten_kich_thuoc
            FROM san_pham_kich_thuoc spkt
            LEFT JOIN san_pham sp ON spkt.id_san_pham = sp.id
            LEFT JOIN kich_thuoc kt ON spkt.id_kich_thuoc = kt.id
            ORDER BY sp.ten_san_pham, kt.ten_kich_thuoc
        `);
        return rows;
    }

    // Lấy kích thước của một sản phẩm
    static async getByProduct(id_san_pham) {
        const [rows] = await promisePool.execute(`
            SELECT kt.*, spkt.id_san_pham
            FROM kich_thuoc kt
            INNER JOIN san_pham_kich_thuoc spkt ON kt.id = spkt.id_kich_thuoc
            WHERE spkt.id_san_pham = ?
            ORDER BY kt.ten_kich_thuoc
        `, [id_san_pham]);
        return rows;
    }

    // Lấy sản phẩm theo kích thước
    static async getBySize(id_kich_thuoc) {
        const [rows] = await promisePool.execute(`
            SELECT sp.*, spkt.id_kich_thuoc
            FROM san_pham sp
            INNER JOIN san_pham_kich_thuoc spkt ON sp.id = spkt.id_san_pham
            WHERE spkt.id_kich_thuoc = ?
            ORDER BY sp.ten_san_pham
        `, [id_kich_thuoc]);
        return rows;
    }

    // Kiểm tra sản phẩm có kích thước này không
    static async exists(id_san_pham, id_kich_thuoc) {
        const [rows] = await promisePool.execute(
            'SELECT * FROM san_pham_kich_thuoc WHERE id_san_pham = ? AND id_kich_thuoc = ?',
            [id_san_pham, id_kich_thuoc]
        );
        return rows.length > 0;
    }

    // Thêm kích thước cho sản phẩm
    static async create(id_san_pham, id_kich_thuoc) {
        // Kiểm tra đã tồn tại chưa
        const exists = await this.exists(id_san_pham, id_kich_thuoc);
        if (exists) {
            throw new Error('Sản phẩm đã có kích thước này');
        }

        const [result] = await promisePool.execute(
            'INSERT INTO san_pham_kich_thuoc (id_san_pham, id_kich_thuoc) VALUES (?, ?)',
            [id_san_pham, id_kich_thuoc]
        );
        return result;
    }

    // Xóa kích thước khỏi sản phẩm
    static async delete(id_san_pham, id_kich_thuoc) {
        const [result] = await promisePool.execute(
            'DELETE FROM san_pham_kich_thuoc WHERE id_san_pham = ? AND id_kich_thuoc = ?',
            [id_san_pham, id_kich_thuoc]
        );
        return result;
    }

    // Xóa tất cả kích thước của sản phẩm
    static async deleteByProduct(id_san_pham) {
        const [result] = await promisePool.execute(
            'DELETE FROM san_pham_kich_thuoc WHERE id_san_pham = ?',
            [id_san_pham]
        );
        return result;
    }

    // Xóa tất cả sản phẩm có kích thước này
    static async deleteBySize(id_kich_thuoc) {
        const [result] = await promisePool.execute(
            'DELETE FROM san_pham_kich_thuoc WHERE id_kich_thuoc = ?',
            [id_kich_thuoc]
        );
        return result;
    }

    // Cập nhật hàng loạt kích thước cho sản phẩm
    static async updateProductSizes(id_san_pham, kich_thuoc_ids) {
        // Xóa tất cả kích thước hiện tại
        await this.deleteByProduct(id_san_pham);
        
        // Thêm lại các kích thước mới
        if (kich_thuoc_ids && kich_thuoc_ids.length > 0) {
            for (const id_kich_thuoc of kich_thuoc_ids) {
                await this.create(id_san_pham, id_kich_thuoc);
            }
        }
        
        return true;
    }

    // Đếm số sản phẩm có kích thước này
    static async countBySize(id_kich_thuoc) {
        const [rows] = await promisePool.execute(
            'SELECT COUNT(*) as count FROM san_pham_kich_thuoc WHERE id_kich_thuoc = ?',
            [id_kich_thuoc]
        );
        return rows[0].count;
    }

    // Đếm số kích thước của sản phẩm
    static async countByProduct(id_san_pham) {
        const [rows] = await promisePool.execute(
            'SELECT COUNT(*) as count FROM san_pham_kich_thuoc WHERE id_san_pham = ?',
            [id_san_pham]
        );
        return rows[0].count;
    }
}

module.exports = SanPhamKichThuoc;
