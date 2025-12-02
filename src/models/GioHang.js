const { promisePool } = require('../config/database');

class GioHang {
    // Lấy giỏ hàng theo tài khoản
    static async getByAccount(id_tai_khoan) {
        const [rows] = await promisePool.execute(
            'SELECT * FROM gio_hang WHERE id_tai_khoan = ?',
            [id_tai_khoan]
        );
        return rows[0];
    }

    // Tạo giỏ hàng mới
    static async create(id_tai_khoan) {
        const [result] = await promisePool.execute(
            'INSERT INTO gio_hang (id_tai_khoan) VALUES (?)',
            [id_tai_khoan]
        );
        return result;
    }

    // Lấy chi tiết giỏ hàng
    static async getItems(id_gio_hang) {
        const [rows] = await promisePool.execute(`
            SELECT ghct.*, sp.ten_san_pham, sp.gia, kt.ten_kich_thuoc
            FROM gio_hang_chi_tiet ghct
            LEFT JOIN san_pham sp ON ghct.id_san_pham = sp.id
            LEFT JOIN kich_thuoc kt ON ghct.id_kich_thuoc = kt.id
            WHERE ghct.id_gio_hang = ?
        `, [id_gio_hang]);
        return rows;
    }

    // Thêm sản phẩm vào giỏ hàng
    static async addItem(data) {
        const { id_gio_hang, id_san_pham, id_kich_thuoc, so_luong } = data;
        
        // Kiểm tra sản phẩm đã có trong giỏ hàng chưa
        const [existing] = await promisePool.execute(
            'SELECT * FROM gio_hang_chi_tiet WHERE id_gio_hang = ? AND id_san_pham = ? AND id_kich_thuoc = ?',
            [id_gio_hang, id_san_pham, id_kich_thuoc]
        );

        if (existing.length > 0) {
            // Cập nhật số lượng
            const [result] = await promisePool.execute(
                'UPDATE gio_hang_chi_tiet SET so_luong = so_luong + ? WHERE id = ?',
                [so_luong, existing[0].id]
            );
            return result;
        } else {
            // Thêm mới
            const [result] = await promisePool.execute(
                'INSERT INTO gio_hang_chi_tiet (id_gio_hang, id_san_pham, id_kich_thuoc, so_luong) VALUES (?, ?, ?, ?)',
                [id_gio_hang, id_san_pham, id_kich_thuoc, so_luong]
            );
            return result;
        }
    }

    // Cập nhật số lượng sản phẩm
    static async updateQuantity(id, so_luong) {
        const [result] = await promisePool.execute(
            'UPDATE gio_hang_chi_tiet SET so_luong = ? WHERE id = ?',
            [so_luong, id]
        );
        return result;
    }

    // Xóa sản phẩm khỏi giỏ hàng
    static async removeItem(id) {
        const [result] = await promisePool.execute(
            'DELETE FROM gio_hang_chi_tiet WHERE id = ?',
            [id]
        );
        return result;
    }

    // Xóa toàn bộ giỏ hàng
    static async clear(id_gio_hang) {
        const [result] = await promisePool.execute(
            'DELETE FROM gio_hang_chi_tiet WHERE id_gio_hang = ?',
            [id_gio_hang]
        );
        return result;
    }

    // Đếm số lượng sản phẩm trong giỏ hàng
    static async getItemCount(id_gio_hang) {
        const [rows] = await promisePool.execute(
            'SELECT SUM(so_luong) as total FROM gio_hang_chi_tiet WHERE id_gio_hang = ?',
            [id_gio_hang]
        );
        return rows[0].total || 0;
    }

    // Tính tổng tiền giỏ hàng
    static async getTotal(id_gio_hang) {
        const [rows] = await promisePool.execute(`
            SELECT SUM(ghct.so_luong * sp.gia) as total
            FROM gio_hang_chi_tiet ghct
            LEFT JOIN san_pham sp ON ghct.id_san_pham = sp.id
            WHERE ghct.id_gio_hang = ?
        `, [id_gio_hang]);
        return rows[0].total || 0;
    }
}

module.exports = GioHang;
