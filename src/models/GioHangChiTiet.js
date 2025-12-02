const { promisePool } = require('../config/database');

class GioHangChiTiet {
    // Lấy tất cả chi tiết giỏ hàng
    static async getAll() {
        const [rows] = await promisePool.execute(`
            SELECT ghct.*, sp.ten_san_pham, sp.gia, kt.ten_kich_thuoc,
                   gh.id_tai_khoan, tk.ho_ten
            FROM gio_hang_chi_tiet ghct
            LEFT JOIN san_pham sp ON ghct.id_san_pham = sp.id
            LEFT JOIN kich_thuoc kt ON ghct.id_kich_thuoc = kt.id
            LEFT JOIN gio_hang gh ON ghct.id_gio_hang = gh.id
            LEFT JOIN tai_khoan tk ON gh.id_tai_khoan = tk.id
            ORDER BY ghct.id DESC
        `);
        return rows;
    }

    // Lấy chi tiết theo ID
    static async findById(id) {
        const [rows] = await promisePool.execute(`
            SELECT ghct.*, sp.ten_san_pham, sp.gia, kt.ten_kich_thuoc
            FROM gio_hang_chi_tiet ghct
            LEFT JOIN san_pham sp ON ghct.id_san_pham = sp.id
            LEFT JOIN kich_thuoc kt ON ghct.id_kich_thuoc = kt.id
            WHERE ghct.id = ?
        `, [id]);
        return rows[0];
    }

    // Lấy chi tiết theo giỏ hàng
    static async getByCart(id_gio_hang) {
        const [rows] = await promisePool.execute(`
            SELECT ghct.*, sp.ten_san_pham, sp.gia, kt.ten_kich_thuoc,
                   (ghct.so_luong * sp.gia) as thanh_tien
            FROM gio_hang_chi_tiet ghct
            LEFT JOIN san_pham sp ON ghct.id_san_pham = sp.id
            LEFT JOIN kich_thuoc kt ON ghct.id_kich_thuoc = kt.id
            WHERE ghct.id_gio_hang = ?
            ORDER BY ghct.id DESC
        `, [id_gio_hang]);
        return rows;
    }

    // Tìm sản phẩm trong giỏ hàng
    static async findInCart(id_gio_hang, id_san_pham, id_kich_thuoc) {
        const [rows] = await promisePool.execute(
            'SELECT * FROM gio_hang_chi_tiet WHERE id_gio_hang = ? AND id_san_pham = ? AND id_kich_thuoc = ?',
            [id_gio_hang, id_san_pham, id_kich_thuoc]
        );
        return rows[0];
    }

    // Thêm sản phẩm vào giỏ hàng
    static async addToCart(data) {
        const { id_gio_hang, id_san_pham, id_kich_thuoc, so_luong } = data;
        
        // Kiểm tra sản phẩm đã có trong giỏ hàng chưa
        const existing = await this.findInCart(id_gio_hang, id_san_pham, id_kich_thuoc);
        
        if (existing) {
            // Cập nhật số lượng
            const [result] = await promisePool.execute(
                'UPDATE gio_hang_chi_tiet SET so_luong = so_luong + ? WHERE id = ?',
                [so_luong, existing.id]
            );
            return { ...result, isUpdate: true, newQuantity: existing.so_luong + so_luong };
        } else {
            // Thêm mới
            const [result] = await promisePool.execute(
                'INSERT INTO gio_hang_chi_tiet (id_gio_hang, id_san_pham, id_kich_thuoc, so_luong) VALUES (?, ?, ?, ?)',
                [id_gio_hang, id_san_pham, id_kich_thuoc, so_luong]
            );
            return { ...result, isUpdate: false, newQuantity: so_luong };
        }
    }

    // Cập nhật số lượng
    static async updateQuantity(id, so_luong) {
        if (so_luong <= 0) {
            return await this.delete(id);
        }
        
        const [result] = await promisePool.execute(
            'UPDATE gio_hang_chi_tiet SET so_luong = ? WHERE id = ?',
            [so_luong, id]
        );
        return result;
    }

    // Xóa sản phẩm khỏi giỏ hàng
    static async delete(id) {
        const [result] = await promisePool.execute(
            'DELETE FROM gio_hang_chi_tiet WHERE id = ?',
            [id]
        );
        return result;
    }

    // Xóa tất cả sản phẩm trong giỏ hàng
    static async clearCart(id_gio_hang) {
        const [result] = await promisePool.execute(
            'DELETE FROM gio_hang_chi_tiet WHERE id_gio_hang = ?',
            [id_gio_hang]
        );
        return result;
    }

    // Xóa sản phẩm cụ thể khỏi giỏ hàng
    static async removeFromCart(id_gio_hang, id_san_pham, id_kich_thuoc) {
        const [result] = await promisePool.execute(
            'DELETE FROM gio_hang_chi_tiet WHERE id_gio_hang = ? AND id_san_pham = ? AND id_kich_thuoc = ?',
            [id_gio_hang, id_san_pham, id_kich_thuoc]
        );
        return result;
    }

    // Đếm số lượng sản phẩm trong giỏ hàng
    static async getCartItemCount(id_gio_hang) {
        const [rows] = await promisePool.execute(
            'SELECT SUM(so_luong) as total FROM gio_hang_chi_tiet WHERE id_gio_hang = ?',
            [id_gio_hang]
        );
        return rows[0].total || 0;
    }

    // Tính tổng tiền giỏ hàng
    static async getCartTotal(id_gio_hang) {
        const [rows] = await promisePool.execute(`
            SELECT SUM(ghct.so_luong * sp.gia) as total
            FROM gio_hang_chi_tiet ghct
            LEFT JOIN san_pham sp ON ghct.id_san_pham = sp.id
            WHERE ghct.id_gio_hang = ?
        `, [id_gio_hang]);
        return rows[0].total || 0;
    }

    // Lấy thông tin giỏ hàng với tổng tiền
    static async getCartSummary(id_gio_hang) {
        const items = await this.getByCart(id_gio_hang);
        const total = await this.getCartTotal(id_gio_hang);
        const itemCount = await this.getCartItemCount(id_gio_hang);
        
        return {
            items,
            total,
            itemCount,
            isEmpty: items.length === 0
        };
    }

    // Kiểm tra tồn kho trước khi thêm vào giỏ hàng
    static async checkStockBeforeAdd(id_san_pham, id_kich_thuoc, so_luong) {
        const QuanLyKho = require('./QuanLyKho');
        return await QuanLyKho.checkStock(id_san_pham, id_kich_thuoc, so_luong);
    }

    // Cập nhật giỏ hàng hàng loạt
    static async updateCartItems(updates) {
        const connection = await promisePool.getConnection();
        
        try {
            await connection.beginTransaction();
            
            for (const update of updates) {
                const { id, so_luong } = update;
                await this.updateQuantity(id, so_luong);
            }
            
            await connection.commit();
            return { success: true, message: 'Cập nhật giỏ hàng thành công' };
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    // Chuyển giỏ hàng thành đơn hàng
    static async convertToOrder(id_gio_hang, id_tai_khoan) {
        const DonHang = require('./DonHang');
        const connection = await promisePool.getConnection();
        
        try {
            await connection.beginTransaction();
            
            // Lấy chi tiết giỏ hàng
            const cartItems = await this.getByCart(id_gio_hang);
            
            if (cartItems.length === 0) {
                throw new Error('Giỏ hàng trống');
            }
            
            // Tính tổng tiền
            const total = cartItems.reduce((sum, item) => sum + item.thanh_tien, 0);
            
            // Tạo đơn hàng
            const orderResult = await DonHang.create({
                id_tai_khoan,
                trang_thai: 'cho_xac_nhan',
                tong_tien: total
            });
            
            const orderId = orderResult.insertId;
            
            // Thêm chi tiết đơn hàng
            for (const item of cartItems) {
                await DonHang.addDetail({
                    id_don_hang: orderId,
                    id_san_pham: item.id_san_pham,
                    id_kich_thuoc: item.id_kich_thuoc,
                    so_luong: item.so_luong,
                    gia: item.gia
                });
                
                // Giảm tồn kho
                const QuanLyKho = require('./QuanLyKho');
                await QuanLyKho.decreaseStock(item.id_san_pham, item.id_kich_thuoc, item.so_luong);
            }
            
            // Xóa giỏ hàng
            await this.clearCart(id_gio_hang);
            
            await connection.commit();
            
            return {
                success: true,
                orderId,
                message: 'Đặt hàng thành công'
            };
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    // Lấy sản phẩm phổ biến nhất trong giỏ hàng
    static async getPopularCartItems(limit = 10) {
        const [rows] = await promisePool.execute(`
            SELECT sp.id, sp.ten_san_pham, kt.ten_kich_thuoc,
                   COUNT(*) as so_lan_them, SUM(ghct.so_luong) as tong_so_luong
            FROM gio_hang_chi_tiet ghct
            LEFT JOIN san_pham sp ON ghct.id_san_pham = sp.id
            LEFT JOIN kich_thuoc kt ON ghct.id_kich_thuoc = kt.id
            GROUP BY sp.id, kt.id
            ORDER BY so_lan_them DESC, tong_so_luong DESC
            LIMIT ?
        `, [limit]);
        return rows;
    }

    // Thống kê giỏ hàng bỏ dở
    static async getAbandonedCarts(days = 7) {
        const [rows] = await promisePool.execute(`
            SELECT gh.id, gh.id_tai_khoan, tk.ho_ten, tk.email,
                   COUNT(ghct.id) as so_san_pham,
                   SUM(ghct.so_luong * sp.gia) as gia_tri_gio_hang,
                   gh.ngay_tao
            FROM gio_hang gh
            LEFT JOIN gio_hang_chi_tiet ghct ON gh.id = ghct.id_gio_hang
            LEFT JOIN san_pham sp ON ghct.id_san_pham = sp.id
            LEFT JOIN tai_khoan tk ON gh.id_tai_khoan = tk.id
            WHERE gh.ngay_tao <= DATE_SUB(NOW(), INTERVAL ? DAY)
            AND ghct.id IS NOT NULL
            GROUP BY gh.id
            HAVING so_san_pham > 0
            ORDER BY gia_tri_gio_hang DESC
        `, [days]);
        return rows;
    }
}

module.exports = GioHangChiTiet;
