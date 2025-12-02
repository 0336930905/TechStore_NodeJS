const { promisePool } = require('../config/database');

class DonHangChiTiet {
    // Lấy tất cả chi tiết đơn hàng
    static async getAll() {
        const [rows] = await promisePool.execute(`
            SELECT dhct.*, sp.ten_san_pham, kt.ten_kich_thuoc, dh.ngay_dat,
                   tk.ho_ten as ten_khach_hang
            FROM don_hang_chi_tiet dhct
            LEFT JOIN san_pham sp ON dhct.id_san_pham = sp.id
            LEFT JOIN kich_thuoc kt ON dhct.id_kich_thuoc = kt.id
            LEFT JOIN don_hang dh ON dhct.id_don_hang = dh.id
            LEFT JOIN tai_khoan tk ON dh.id_tai_khoan = tk.id
            ORDER BY dhct.id DESC
        `);
        return rows;
    }

    // Lấy chi tiết theo ID
    static async findById(id) {
        const [rows] = await promisePool.execute(`
            SELECT dhct.*, sp.ten_san_pham, kt.ten_kich_thuoc
            FROM don_hang_chi_tiet dhct
            LEFT JOIN san_pham sp ON dhct.id_san_pham = sp.id
            LEFT JOIN kich_thuoc kt ON dhct.id_kich_thuoc = kt.id
            WHERE dhct.id = ?
        `, [id]);
        return rows[0];
    }

    // Lấy chi tiết theo đơn hàng
    static async getByOrder(id_don_hang) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT dhct.*, 
                       sp.ten_san_pham, sp.mo_ta,
                       kt.ten_kich_thuoc,
                       km.ten_khuyen_mai as khuyen_mai_ten,
                       km.phan_tram_giam as khuyen_mai_phan_tram
                FROM don_hang_chi_tiet dhct
                LEFT JOIN san_pham sp ON dhct.id_san_pham = sp.id
                LEFT JOIN kich_thuoc kt ON dhct.id_kich_thuoc = kt.id
                LEFT JOIN khuyen_mai km ON dhct.khuyen_mai_id = km.id
                WHERE dhct.id_don_hang = ?
                ORDER BY dhct.id ASC
            `, [id_don_hang]);
            
            // Thêm thông tin tính toán
            return rows.map(row => ({
                ...row,
                thanh_tien_goc: (row.gia_goc || row.gia) * row.so_luong,
                thanh_tien_khuyen_mai: (row.gia_ban || row.gia) * row.so_luong,
                tiet_kiem_tong: (row.giam_gia || 0) * row.so_luong,
                co_khuyen_mai: row.giam_gia > 0 || row.khuyen_mai_id !== null
            }));
        } catch (error) {
            throw error;
        }
    }

    // Lấy chi tiết đơn hàng kèm hình ảnh sản phẩm
    static async findByOrderId(id_don_hang) {
        const [rows] = await promisePool.execute(`
            SELECT dhct.*, 
                   sp.ten_san_pham,
                   kt.ten_kich_thuoc,
                   (dhct.so_luong * dhct.gia) as thanh_tien
            FROM don_hang_chi_tiet dhct
            LEFT JOIN san_pham sp ON dhct.id_san_pham = sp.id
            LEFT JOIN kich_thuoc kt ON dhct.id_kich_thuoc = kt.id
            WHERE dhct.id_don_hang = ?
            ORDER BY dhct.id
        `, [id_don_hang]);
        
        // Thêm hình ảnh từ model HinhSanPham
        const HinhSanPham = require('./HinhSanPham');
        
        for (let item of rows) {
            try {
                // Lấy hình chính của sản phẩm
                const hinhChinh = await HinhSanPham.layHinhChinh(item.id_san_pham);
                item.hinh_anh = hinhChinh ? hinhChinh.duong_dan_hinh : null;
            } catch (error) {
                console.error(`Lỗi khi lấy hình ảnh cho sản phẩm ${item.id_san_pham}:`, error);
                item.hinh_anh = null;
            }
        }
        
        return rows;
    }

    // Thêm chi tiết đơn hàng
    static async create(data) {
        const { id_don_hang, id_san_pham, id_kich_thuoc, so_luong, gia } = data;
        
        const [result] = await promisePool.execute(
            'INSERT INTO don_hang_chi_tiet (id_don_hang, id_san_pham, id_kich_thuoc, so_luong, gia) VALUES (?, ?, ?, ?, ?)',
            [id_don_hang, id_san_pham, id_kich_thuoc, so_luong, gia]
        );
        return result;
    }

    // Thêm chi tiết đơn hàng với thông tin khuyến mãi
    static async create(detailData) {
        try {
            const {
                id_don_hang,
                id_san_pham,
                id_kich_thuoc,
                so_luong,
                gia_goc,
                gia_ban,
                gia, // backward compatibility
                giam_gia,
                khuyen_mai_id,
                ten_khuyen_mai
            } = detailData;
            
            const [result] = await promisePool.execute(
                `INSERT INTO don_hang_chi_tiet (
                    id_don_hang, id_san_pham, id_kich_thuoc, so_luong,
                    gia_goc, gia_ban, gia, giam_gia,
                    khuyen_mai_id, ten_khuyen_mai
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    id_don_hang, id_san_pham, id_kich_thuoc, so_luong,
                    gia_goc || gia, gia_ban || gia, gia,
                    giam_gia || 0, khuyen_mai_id || null, ten_khuyen_mai || null
                ]
            );
            return result;
        } catch (error) {
            throw error;
        }
    }

    // Cập nhật chi tiết đơn hàng
    static async update(id, data) {
        const { so_luong, gia } = data;
        const [result] = await promisePool.execute(
            'UPDATE don_hang_chi_tiet SET so_luong = ?, gia = ? WHERE id = ?',
            [so_luong, gia, id]
        );
        return result;
    }

    // Xóa chi tiết đơn hàng
    static async delete(id) {
        const [result] = await promisePool.execute(
            'DELETE FROM don_hang_chi_tiet WHERE id = ?',
            [id]
        );
        return result;
    }

    // Xóa tất cả chi tiết của đơn hàng
    static async deleteByOrder(id_don_hang) {
        const [result] = await promisePool.execute(
            'DELETE FROM don_hang_chi_tiet WHERE id_don_hang = ?',
            [id_don_hang]
        );
        return result;
    }

    // Tính tổng tiền đơn hàng
    static async getOrderTotal(id_don_hang) {
        const [rows] = await promisePool.execute(
            'SELECT SUM(so_luong * gia) as total FROM don_hang_chi_tiet WHERE id_don_hang = ?',
            [id_don_hang]
        );
        return rows[0].total || 0;
    }

    // Đếm số lượng sản phẩm trong đơn hàng
    static async getOrderItemCount(id_don_hang) {
        const [rows] = await promisePool.execute(
            'SELECT SUM(so_luong) as total FROM don_hang_chi_tiet WHERE id_don_hang = ?',
            [id_don_hang]
        );
        return rows[0].total || 0;
    }

    // Lấy thống kê sản phẩm bán chạy
    static async getBestSellingProducts(limit = 10, startDate = null, endDate = null) {
        let query = `
            SELECT sp.id, sp.ten_san_pham, dm.ten_danh_muc,
                   SUM(dhct.so_luong) as so_luong_ban,
                   SUM(dhct.so_luong * dhct.gia) as doanh_thu,
                   COUNT(DISTINCT dhct.id_don_hang) as so_don_hang,
                   AVG(dhct.gia) as gia_trung_binh
            FROM don_hang_chi_tiet dhct
            LEFT JOIN san_pham sp ON dhct.id_san_pham = sp.id
            LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
            LEFT JOIN don_hang dh ON dhct.id_don_hang = dh.id
            WHERE dh.trang_thai != 'huy'
        `;
        
        const params = [];
        
        if (startDate) {
            query += ' AND dh.ngay_dat >= ?';
            params.push(startDate);
        }
        
        if (endDate) {
            query += ' AND dh.ngay_dat <= ?';
            params.push(endDate);
        }
        
        query += `
            GROUP BY sp.id
            ORDER BY so_luong_ban DESC
            LIMIT ?
        `;
        params.push(limit);
        
        const [rows] = await promisePool.execute(query, params);
        return rows;
    }

    // Lấy thống kê theo kích thước
    static async getSizeStatistics() {
        const [rows] = await promisePool.execute(`
            SELECT kt.ten_kich_thuoc,
                   SUM(dhct.so_luong) as so_luong_ban,
                   SUM(dhct.so_luong * dhct.gia) as doanh_thu,
                   COUNT(DISTINCT dhct.id_don_hang) as so_don_hang
            FROM don_hang_chi_tiet dhct
            LEFT JOIN kich_thuoc kt ON dhct.id_kich_thuoc = kt.id
            LEFT JOIN don_hang dh ON dhct.id_don_hang = dh.id
            WHERE dh.trang_thai != 'huy'
            GROUP BY kt.id
            ORDER BY so_luong_ban DESC
        `);
        return rows;
    }

    // Lấy doanh thu theo tháng
    static async getMonthlyRevenue(year = null) {
        let query = `
            SELECT 
                MONTH(dh.ngay_dat) as thang,
                YEAR(dh.ngay_dat) as nam,
                SUM(dhct.so_luong * dhct.gia) as doanh_thu,
                SUM(dhct.so_luong) as so_luong_ban,
                COUNT(DISTINCT dhct.id_don_hang) as so_don_hang
            FROM don_hang_chi_tiet dhct
            LEFT JOIN don_hang dh ON dhct.id_don_hang = dh.id
            WHERE dh.trang_thai = 'da_giao'
        `;
        
        const params = [];
        
        if (year) {
            query += ' AND YEAR(dh.ngay_dat) = ?';
            params.push(year);
        }
        
        query += `
            GROUP BY YEAR(dh.ngay_dat), MONTH(dh.ngay_dat)
            ORDER BY nam DESC, thang DESC
        `;
        
        const [rows] = await promisePool.execute(query, params);
        return rows;
    }

    // Lấy sản phẩm theo danh mục bán chạy
    static async getCategoryStatistics() {
        const [rows] = await promisePool.execute(`
            SELECT dm.ten_danh_muc,
                   SUM(dhct.so_luong) as so_luong_ban,
                   SUM(dhct.so_luong * dhct.gia) as doanh_thu,
                   COUNT(DISTINCT dhct.id_don_hang) as so_don_hang,
                   COUNT(DISTINCT dhct.id_san_pham) as so_san_pham
            FROM don_hang_chi_tiet dhct
            LEFT JOIN san_pham sp ON dhct.id_san_pham = sp.id
            LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
            LEFT JOIN don_hang dh ON dhct.id_don_hang = dh.id
            WHERE dh.trang_thai != 'huy'
            GROUP BY dm.id
            ORDER BY doanh_thu DESC
        `);
        return rows;
    }

    // Thêm nhiều chi tiết đơn hàng
    static async createMultiple(id_don_hang, items) {
        const connection = await promisePool.getConnection();
        
        try {
            await connection.beginTransaction();
            
            for (const item of items) {
                await this.create({
                    id_don_hang,
                    id_san_pham: item.id_san_pham,
                    id_kich_thuoc: item.id_kich_thuoc,
                    so_luong: item.so_luong,
                    gia: item.gia
                });
            }
            
            await connection.commit();
            return { success: true, message: 'Thêm chi tiết đơn hàng thành công' };
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    // Lấy lịch sử mua hàng của khách hàng
    static async getCustomerPurchaseHistory(id_tai_khoan, limit = 20) {
        const [rows] = await promisePool.execute(`
            SELECT dhct.*, sp.ten_san_pham, kt.ten_kich_thuoc, dh.ngay_dat, dh.trang_thai,
                   (dhct.so_luong * dhct.gia) as thanh_tien
            FROM don_hang_chi_tiet dhct
            LEFT JOIN san_pham sp ON dhct.id_san_pham = sp.id
            LEFT JOIN kich_thuoc kt ON dhct.id_kich_thuoc = kt.id
            LEFT JOIN don_hang dh ON dhct.id_don_hang = dh.id
            WHERE dh.id_tai_khoan = ?
            ORDER BY dh.ngay_dat DESC
            LIMIT ?
        `, [id_tai_khoan, limit]);
        return rows;
    }

    // Kiểm tra khách hàng đã mua sản phẩm chưa
    static async hasCustomerPurchased(id_tai_khoan, id_san_pham) {
        const [rows] = await promisePool.execute(`
            SELECT COUNT(*) as count
            FROM don_hang_chi_tiet dhct
            LEFT JOIN don_hang dh ON dhct.id_don_hang = dh.id
            WHERE dh.id_tai_khoan = ? AND dhct.id_san_pham = ? AND dh.trang_thai = 'da_giao'
        `, [id_tai_khoan, id_san_pham]);
        return rows[0].count > 0;
    }

    // Lấy sản phẩm thường mua cùng
    static async getFrequentlyBoughtTogether(id_san_pham, limit = 5) {
        const [rows] = await promisePool.execute(`
            SELECT sp2.id, sp2.ten_san_pham, COUNT(*) as frequency
            FROM don_hang_chi_tiet dhct1
            INNER JOIN don_hang_chi_tiet dhct2 ON dhct1.id_don_hang = dhct2.id_don_hang
            INNER JOIN san_pham sp2 ON dhct2.id_san_pham = sp2.id
            WHERE dhct1.id_san_pham = ? AND dhct2.id_san_pham != ?
            GROUP BY sp2.id
            ORDER BY frequency DESC
            LIMIT ?
        `, [id_san_pham, id_san_pham, limit]);
        return rows;
    }
}

module.exports = DonHangChiTiet;
