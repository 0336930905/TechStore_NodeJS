const { promisePool } = require('../config/database');

class DanhGia {
    constructor(id_san_pham, id_tai_khoan, diem, binh_luan) {
        this.id_san_pham = id_san_pham;
        this.id_tai_khoan = id_tai_khoan;
        this.diem = diem;
        this.binh_luan = binh_luan;
    }

    // Tạo đánh giá mới
    static async taoDanhGia(id_san_pham, id_tai_khoan, diem, binh_luan) {
        try {
            // Kiểm tra xem người dùng đã đánh giá sản phẩm này chưa
            const danhGiaCu = await this.layDanhGiaTheoTaiKhoan(id_san_pham, id_tai_khoan);
            
            if (danhGiaCu) {
                // Cập nhật đánh giá cũ
                return await this.capNhatDanhGia(danhGiaCu.id, diem, binh_luan);
            } else {
                // Tạo đánh giá mới
                const [result] = await promisePool.execute(
                    'INSERT INTO danh_gia (id_san_pham, id_tai_khoan, diem, binh_luan) VALUES (?, ?, ?, ?)',
                    [id_san_pham, id_tai_khoan, diem, binh_luan]
                );
                return result.insertId;
            }
        } catch (error) {
            throw error;
        }
    }

    // Lấy tất cả đánh giá
    static async layTatCaDanhGia(limit = null, offset = 0) {
        try {
            let query = `
                SELECT 
                    dg.*,
                    tk.ho_ten,
                    sp.ten_san_pham
                FROM danh_gia dg
                JOIN tai_khoan tk ON dg.id_tai_khoan = tk.id
                JOIN san_pham sp ON dg.id_san_pham = sp.id
                ORDER BY dg.ngay_tao DESC
            `;
            
            if (limit) {
                const limitValue = Math.max(1, Math.min(parseInt(limit) || 10, 1000));
                const offsetValue = Math.max(0, parseInt(offset) || 0);
                query += ` LIMIT ${limitValue} OFFSET ${offsetValue}`;
            }

            const [rows] = await promisePool.execute(query);
            return rows;
        } catch (error) {
            throw error;
        }
    }

    // Lấy đánh giá theo ID
    static async layDanhGiaTheoId(id) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT 
                    dg.*,
                    tk.ho_ten,
                    sp.ten_san_pham
                FROM danh_gia dg
                JOIN tai_khoan tk ON dg.id_tai_khoan = tk.id
                JOIN san_pham sp ON dg.id_san_pham = sp.id
                WHERE dg.id = ?
            `, [id]);
            return rows[0];
        } catch (error) {
            throw error;
        }
    }

    // Lấy đánh giá của một sản phẩm
    static async layDanhGiaTheoSanPham(id_san_pham, limit = null, offset = 0) {
        try {
            let query = `
                SELECT 
                    dg.*,
                    tk.ho_ten,
                    tk.email
                FROM danh_gia dg
                JOIN tai_khoan tk ON dg.id_tai_khoan = tk.id
                WHERE dg.id_san_pham = ?
                ORDER BY dg.ngay_tao DESC
            `;
            
            let params = [id_san_pham];
            
            if (limit) {
                const limitValue = Math.max(1, Math.min(parseInt(limit) || 10, 1000));
                const offsetValue = Math.max(0, parseInt(offset) || 0);
                query += ` LIMIT ${limitValue} OFFSET ${offsetValue}`;
            }

            const [rows] = await promisePool.execute(query, params);
            return rows;
        } catch (error) {
            throw error;
        }
    }

    // Lấy đánh giá của một tài khoản cho một sản phẩm
    static async layDanhGiaTheoTaiKhoan(id_san_pham, id_tai_khoan) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT dg.*
                FROM danh_gia dg
                WHERE dg.id_san_pham = ? AND dg.id_tai_khoan = ?
            `, [id_san_pham, id_tai_khoan]);
            return rows[0];
        } catch (error) {
            throw error;
        }
    }

    // Lấy tất cả đánh giá của một tài khoản
    static async layTatCaDanhGiaCuaTaiKhoan(id_tai_khoan, limit = null, offset = 0) {
        try {
            let query = `
                SELECT 
                    dg.*,
                    sp.ten_san_pham,
                    sp.gia,
                    dm.ten_danh_muc
                FROM danh_gia dg
                JOIN san_pham sp ON dg.id_san_pham = sp.id
                LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
                WHERE dg.id_tai_khoan = ?
                ORDER BY dg.ngay_tao DESC
            `;
            
            let params = [id_tai_khoan];
            
            if (limit) {
                const limitValue = Math.max(1, Math.min(parseInt(limit) || 10, 1000));
                const offsetValue = Math.max(0, parseInt(offset) || 0);
                query += ` LIMIT ${limitValue} OFFSET ${offsetValue}`;
            }

            const [rows] = await promisePool.execute(query, params);
            return rows;
        } catch (error) {
            throw error;
        }
    }

    // Cập nhật đánh giá
    static async capNhatDanhGia(id, diem, binh_luan) {
        try {
            const [result] = await promisePool.execute(
                'UPDATE danh_gia SET diem = ?, binh_luan = ? WHERE id = ?',
                [diem, binh_luan, id]
            );
            return result.affectedRows > 0;
        } catch (error) {
            throw error;
        }
    }

    // Xóa đánh giá
    static async xoaDanhGia(id) {
        try {
            const [result] = await promisePool.execute('DELETE FROM danh_gia WHERE id = ?', [id]);
            return result.affectedRows > 0;
        } catch (error) {
            throw error;
        }
    }

    // Tính điểm trung bình của sản phẩm
    static async tinhDiemTrungBinh(id_san_pham) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT 
                    COUNT(*) as tong_so_danh_gia,
                    AVG(diem) as diem_trung_binh,
                    SUM(CASE WHEN diem = 5 THEN 1 ELSE 0 END) as so_5_sao,
                    SUM(CASE WHEN diem = 4 THEN 1 ELSE 0 END) as so_4_sao,
                    SUM(CASE WHEN diem = 3 THEN 1 ELSE 0 END) as so_3_sao,
                    SUM(CASE WHEN diem = 2 THEN 1 ELSE 0 END) as so_2_sao,
                    SUM(CASE WHEN diem = 1 THEN 1 ELSE 0 END) as so_1_sao
                FROM danh_gia 
                WHERE id_san_pham = ?
            `, [id_san_pham]);
            
            const thongKe = rows[0];
            
            return {
                tong_so_danh_gia: thongKe.tong_so_danh_gia || 0,
                diem_trung_binh: parseFloat(thongKe.diem_trung_binh || 0).toFixed(1),
                phan_bo_sao: {
                    5: thongKe.so_5_sao || 0,
                    4: thongKe.so_4_sao || 0,
                    3: thongKe.so_3_sao || 0,
                    2: thongKe.so_2_sao || 0,
                    1: thongKe.so_1_sao || 0
                }
            };
        } catch (error) {
            throw error;
        }
    }

    // Lấy đánh giá theo mức điểm
    static async layDanhGiaTheoMucDiem(id_san_pham, diem, limit = null, offset = 0) {
        try {
            let query = `
                SELECT 
                    dg.*,
                    tk.ho_ten
                FROM danh_gia dg
                JOIN tai_khoan tk ON dg.id_tai_khoan = tk.id
                WHERE dg.id_san_pham = ? AND dg.diem = ?
                ORDER BY dg.ngay_tao DESC
            `;
            
            let params = [id_san_pham, diem];
            
            if (limit) {
                const limitValue = Math.max(1, Math.min(parseInt(limit) || 10, 1000));
                const offsetValue = Math.max(0, parseInt(offset) || 0);
                query += ` LIMIT ${limitValue} OFFSET ${offsetValue}`;
            }

            const [rows] = await promisePool.execute(query, params);
            return rows;
        } catch (error) {
            throw error;
        }
    }

    // Kiểm tra tài khoản đã đánh giá sản phẩm chưa
    static async kiemTraDaDanhGia(id_san_pham, id_tai_khoan) {
        try {
            const [rows] = await promisePool.execute(
                'SELECT id FROM danh_gia WHERE id_san_pham = ? AND id_tai_khoan = ?',
                [id_san_pham, id_tai_khoan]
            );
            return rows.length > 0;
        } catch (error) {
            throw error;
        }
    }

    // Lấy sản phẩm được đánh giá cao nhất
    static async laySanPhamDanhGiaCaoNhat(limit = 10) {
        try {
            const limitValue = Math.max(1, Math.min(parseInt(limit) || 10, 100));
            
            const [rows] = await promisePool.execute(`
                SELECT 
                    sp.*,
                    dm.ten_danh_muc,
                    AVG(dg.diem) as diem_trung_binh,
                    COUNT(dg.id) as so_luong_danh_gia
                FROM san_pham sp
                LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
                LEFT JOIN danh_gia dg ON sp.id = dg.id_san_pham
                GROUP BY sp.id
                HAVING so_luong_danh_gia > 0
                ORDER BY diem_trung_binh DESC, so_luong_danh_gia DESC
                LIMIT ${limitValue}
            `);
            return rows;
        } catch (error) {
            throw error;
        }
    }

    // Thống kê đánh giá theo thời gian
    static async thongKeDanhGiaTheoThoiGian(tu_ngay, den_ngay) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT 
                    DATE(ngay_tao) as ngay,
                    COUNT(*) as so_luong_danh_gia,
                    AVG(diem) as diem_trung_binh
                FROM danh_gia
                WHERE DATE(ngay_tao) BETWEEN ? AND ?
                GROUP BY DATE(ngay_tao)
                ORDER BY ngay ASC
            `, [tu_ngay, den_ngay]);
            return rows;
        } catch (error) {
            throw error;
        }
    }

    // Lấy đánh giá mới nhất
    static async layDanhGiaMoiNhat(limit = 10) {
        try {
            const limitValue = Math.max(1, Math.min(parseInt(limit) || 10, 100));
            
            const [rows] = await promisePool.execute(`
                SELECT 
                    dg.*,
                    tk.ho_ten,
                    sp.ten_san_pham
                FROM danh_gia dg
                JOIN tai_khoan tk ON dg.id_tai_khoan = tk.id
                JOIN san_pham sp ON dg.id_san_pham = sp.id
                ORDER BY dg.ngay_tao DESC
                LIMIT ${limitValue}
            `);
            return rows;
        } catch (error) {
            throw error;
        }
    }

    // Đếm số lượng đánh giá
    static async demSoLuongDanhGia() {
        try {
            const [rows] = await promisePool.execute('SELECT COUNT(*) as so_luong FROM danh_gia');
            return rows[0].so_luong;
        } catch (error) {
            throw error;
        }
    }

    // Đếm số lượng đánh giá của sản phẩm
    static async demSoLuongDanhGiaSanPham(id_san_pham) {
        try {
            const [rows] = await promisePool.execute(
                'SELECT COUNT(*) as so_luong FROM danh_gia WHERE id_san_pham = ?',
                [id_san_pham]
            );
            return rows[0].so_luong;
        } catch (error) {
            throw error;
        }
    }

    // Đếm số lượng đánh giá của một tài khoản
    static async demSoLuongDanhGiaTheoTaiKhoan(id_tai_khoan) {
        try {
            const [rows] = await promisePool.execute(
                'SELECT COUNT(*) as so_luong FROM danh_gia WHERE id_tai_khoan = ?',
                [id_tai_khoan]
            );
            return rows[0].so_luong;
        } catch (error) {
            throw error;
        }
    }

    // Lấy top người dùng đánh giá nhiều nhất
    static async layTopNguoiDungDanhGiaNhieu(limit = 10) {
        try {
            const limitValue = Math.max(1, Math.min(parseInt(limit) || 10, 100));
            
            const [rows] = await promisePool.execute(`
                SELECT 
                    tk.id,
                    tk.ho_ten,
                    tk.email,
                    COUNT(dg.id) as so_luong_danh_gia,
                    AVG(dg.diem) as diem_trung_binh_da_cho
                FROM tai_khoan tk
                JOIN danh_gia dg ON tk.id = dg.id_tai_khoan
                GROUP BY tk.id
                ORDER BY so_luong_danh_gia DESC
                LIMIT ${limitValue}
            `);
            return rows;
        } catch (error) {
            throw error;
        }
    }
}

module.exports = DanhGia;
