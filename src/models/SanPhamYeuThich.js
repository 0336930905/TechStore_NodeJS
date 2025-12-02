const { promisePool } = require('../config/database');

class SanPhamYeuThich {
    constructor(id_tai_khoan, id_san_pham) {
        this.id_tai_khoan = id_tai_khoan;
        this.id_san_pham = id_san_pham;
    }

    // Thêm sản phẩm vào danh sách yêu thích
    static async themVaoYeuThich(id_tai_khoan, id_san_pham) {
        try {
            const [result] = await promisePool.execute(
                'INSERT IGNORE INTO san_pham_yeu_thich (id_tai_khoan, id_san_pham) VALUES (?, ?)',
                [id_tai_khoan, id_san_pham]
            );
            return result.affectedRows > 0;
        } catch (error) {
            throw error;
        }
    }

    // Xóa sản phẩm khỏi danh sách yêu thích
    static async xoaKhoiYeuThich(id_tai_khoan, id_san_pham) {
        try {
            const [result] = await promisePool.execute(
                'DELETE FROM san_pham_yeu_thich WHERE id_tai_khoan = ? AND id_san_pham = ?',
                [id_tai_khoan, id_san_pham]
            );
            return result.affectedRows > 0;
        } catch (error) {
            throw error;
        }
    }

    // Kiểm tra sản phẩm có trong danh sách yêu thích không
    static async kiemTraYeuThich(id_tai_khoan, id_san_pham) {
        try {
            const [rows] = await promisePool.execute(
                'SELECT * FROM san_pham_yeu_thich WHERE id_tai_khoan = ? AND id_san_pham = ?',
                [id_tai_khoan, id_san_pham]
            );
            return rows.length > 0;
        } catch (error) {
            throw error;
        }
    }

    // Lấy danh sách sản phẩm yêu thích của một tài khoản
    static async layDanhSachYeuThich(id_tai_khoan, limit = null, offset = 0) {
        try {
            if (limit && limit > 0) {
                // Validate và convert parameters
                const limitValue = Math.max(1, parseInt(limit) || 12);
                const offsetValue = Math.max(0, parseInt(offset) || 0);
                
                // Query với phân trang - dùng string concatenation an toàn
                const query = `
                    SELECT 
                        sp.id,
                        sp.ten_san_pham,
                        sp.gia,
                        sp.mo_ta,
                        dm.ten_danh_muc,
                        COUNT(dg.id) as so_luong_danh_gia,
                        AVG(dg.diem) as diem_trung_binh
                    FROM san_pham_yeu_thich spyt
                    JOIN san_pham sp ON spyt.id_san_pham = sp.id
                    LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
                    LEFT JOIN danh_gia dg ON sp.id = dg.id_san_pham
                    WHERE spyt.id_tai_khoan = ?
                    GROUP BY sp.id, sp.ten_san_pham, sp.gia, sp.mo_ta, dm.ten_danh_muc
                    ORDER BY sp.ten_san_pham ASC
                    LIMIT ${limitValue} OFFSET ${offsetValue}
                `;
                
                const [rows] = await promisePool.execute(query, [id_tai_khoan]);
                return rows;
            } else {
                // Query không phân trang
                const query = `
                    SELECT 
                        sp.id,
                        sp.ten_san_pham,
                        sp.gia,
                        sp.mo_ta,
                        dm.ten_danh_muc,
                        COUNT(dg.id) as so_luong_danh_gia,
                        AVG(dg.diem) as diem_trung_binh
                    FROM san_pham_yeu_thich spyt
                    JOIN san_pham sp ON spyt.id_san_pham = sp.id
                    LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
                    LEFT JOIN danh_gia dg ON sp.id = dg.id_san_pham
                    WHERE spyt.id_tai_khoan = ?
                    GROUP BY sp.id, sp.ten_san_pham, sp.gia, sp.mo_ta, dm.ten_danh_muc
                    ORDER BY sp.ten_san_pham ASC
                `;
                
                const [rows] = await promisePool.execute(query, [id_tai_khoan]);
                return rows;
            }
        } catch (error) {
            throw error;
        }
    }

    // Đếm số lượng sản phẩm yêu thích của một tài khoản
    static async demSoLuongYeuThich(id_tai_khoan) {
        try {
            const [rows] = await promisePool.execute(
                'SELECT COUNT(*) as so_luong FROM san_pham_yeu_thich WHERE id_tai_khoan = ?',
                [id_tai_khoan]
            );
            return rows[0].so_luong;
        } catch (error) {
            throw error;
        }
    }

    // Lấy danh sách tài khoản yêu thích một sản phẩm
    static async layDanhSachTaiKhoanYeuThich(id_san_pham) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT 
                    tk.id,
                    tk.ho_ten,
                    tk.email,
                    tk.so_dien_thoai
                FROM san_pham_yeu_thich spyt
                JOIN tai_khoan tk ON spyt.id_tai_khoan = tk.id
                WHERE spyt.id_san_pham = ?
                ORDER BY tk.ho_ten ASC
            `, [id_san_pham]);
            return rows;
        } catch (error) {
            throw error;
        }
    }

    // Xóa tất cả sản phẩm yêu thích của một tài khoản
    static async xoaTatCaYeuThich(id_tai_khoan) {
        try {
            const [result] = await promisePool.execute(
                'DELETE FROM san_pham_yeu_thich WHERE id_tai_khoan = ?',
                [id_tai_khoan]
            );
            return result.affectedRows;
        } catch (error) {
            throw error;
        }
    }

    // Lấy thống kê sản phẩm yêu thích nhiều nhất
    static async thongKeSanPhamYeuThichNhieu(limit = 10) {
        try {
            const limitValue = Math.max(1, parseInt(limit) || 10);
            
            const query = `
                SELECT 
                    sp.id,
                    sp.ten_san_pham,
                    sp.gia,
                    dm.ten_danh_muc,
                    COUNT(spyt.id_san_pham) as so_luong_yeu_thich
                FROM san_pham sp
                LEFT JOIN san_pham_yeu_thich spyt ON sp.id = spyt.id_san_pham
                LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
                GROUP BY sp.id, sp.ten_san_pham, sp.gia, dm.ten_danh_muc
                ORDER BY so_luong_yeu_thich DESC
                LIMIT ${limitValue}
            `;
            
            const [rows] = await promisePool.execute(query);
            return rows;
        } catch (error) {
            throw error;
        }
    }

    // Lấy gợi ý sản phẩm dựa trên danh sách yêu thích
    static async layGoiYSanPham(id_tai_khoan, limit = 10) {
        try {
            const limitValue = Math.max(1, parseInt(limit) || 10);
            
            const query = `
                SELECT DISTINCT
                    sp.id,
                    sp.ten_san_pham,
                    sp.gia,
                    sp.mo_ta,
                    dm.ten_danh_muc,
                    COUNT(spyt2.id_san_pham) as do_pho_bien
                FROM san_pham sp
                JOIN danh_muc dm ON sp.id_danh_muc = dm.id
                LEFT JOIN san_pham_yeu_thich spyt2 ON sp.id = spyt2.id_san_pham
                WHERE sp.id_danh_muc IN (
                    SELECT DISTINCT sp2.id_danh_muc
                    FROM san_pham_yeu_thich spyt
                    JOIN san_pham sp2 ON spyt.id_san_pham = sp2.id
                    WHERE spyt.id_tai_khoan = ?
                )
                AND sp.id NOT IN (
                    SELECT id_san_pham 
                    FROM san_pham_yeu_thich 
                    WHERE id_tai_khoan = ?
                )
                GROUP BY sp.id, sp.ten_san_pham, sp.gia, sp.mo_ta, dm.ten_danh_muc
                ORDER BY do_pho_bien DESC, sp.gia ASC
                LIMIT ${limitValue}
            `;
            
            const [rows] = await promisePool.execute(query, [id_tai_khoan, id_tai_khoan]);
            return rows;
        } catch (error) {
            throw error;
        }
    }
}

module.exports = SanPhamYeuThich;
