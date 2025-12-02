const { promisePool } = require('../config/database');

class KhuyenMaiSanPham {
    constructor(id_khuyen_mai, id_san_pham) {
        this.id_khuyen_mai = id_khuyen_mai;
        this.id_san_pham = id_san_pham;
    }

    // Áp dụng khuyến mãi cho sản phẩm
    static async apDungKhuyenMai(id_khuyen_mai, id_san_pham) {
        try {
            const [result] = await promisePool.execute(
                'INSERT IGNORE INTO khuyen_mai_san_pham (id_khuyen_mai, id_san_pham) VALUES (?, ?)',
                [id_khuyen_mai, id_san_pham]
            );
            return result.affectedRows > 0;
        } catch (error) {
            throw error;
        }
    }

    // Áp dụng khuyến mãi cho nhiều sản phẩm
    static async apDungKhuyenMaiNhieuSanPham(id_khuyen_mai, danhSachIdSanPham) {
        try {
            const values = danhSachIdSanPham.map(id_san_pham => [id_khuyen_mai, id_san_pham]);
            const placeholders = values.map(() => '(?, ?)').join(', ');
            const flatValues = values.flat();
            
            const [result] = await promisePool.execute(
                `INSERT IGNORE INTO khuyen_mai_san_pham (id_khuyen_mai, id_san_pham) VALUES ${placeholders}`,
                flatValues
            );
            return result.affectedRows;
        } catch (error) {
            throw error;
        }
    }

    // Loại bỏ khuyến mãi khỏi sản phẩm
    static async loaiBoKhuyenMai(id_khuyen_mai, id_san_pham) {
        try {
            const [result] = await promisePool.execute(
                'DELETE FROM khuyen_mai_san_pham WHERE id_khuyen_mai = ? AND id_san_pham = ?',
                [id_khuyen_mai, id_san_pham]
            );
            return result.affectedRows > 0;
        } catch (error) {
            throw error;
        }
    }

    // Loại bỏ tất cả sản phẩm khỏi khuyến mãi
    static async loaiBoTatCaSanPham(id_khuyen_mai) {
        try {
            const [result] = await promisePool.execute(
                'DELETE FROM khuyen_mai_san_pham WHERE id_khuyen_mai = ?',
                [id_khuyen_mai]
            );
            return result.affectedRows;
        } catch (error) {
            throw error;
        }
    }

    // Lấy danh sách sản phẩm trong khuyến mãi
    static async layDanhSachSanPhamTrongKhuyenMai(id_khuyen_mai, limit = null, offset = 0) {
        try {
            let query = `
                SELECT 
                    sp.id,
                    sp.ten_san_pham,
                    sp.gia,
                    sp.mo_ta,
                    dm.ten_danh_muc,
                    km.phan_tram_giam,
                    (sp.gia * (1 - km.phan_tram_giam / 100)) as gia_sau_khuyen_mai,
                    (sp.gia * km.phan_tram_giam / 100) as so_tien_giam
                FROM khuyen_mai_san_pham kmsp
                JOIN san_pham sp ON kmsp.id_san_pham = sp.id
                JOIN khuyen_mai km ON kmsp.id_khuyen_mai = km.id
                LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
                WHERE kmsp.id_khuyen_mai = ?
                ORDER BY sp.ten_san_pham ASC
            `;
            
            let params = [id_khuyen_mai];
            
            if (limit) {
                // Đảm bảo limit và offset là số nguyên hợp lệ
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

    // Lấy danh sách khuyến mãi của một sản phẩm
    static async layDanhSachKhuyenMaiCuaSanPham(id_san_pham) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT 
                    km.*,
                    CASE 
                        WHEN CURDATE() < km.ngay_bat_dau THEN 'chua_bat_dau'
                        WHEN CURDATE() > km.ngay_ket_thuc THEN 'da_ket_thuc'
                        ELSE 'dang_hoat_dong'
                    END as trang_thai
                FROM khuyen_mai_san_pham kmsp
                JOIN khuyen_mai km ON kmsp.id_khuyen_mai = km.id
                WHERE kmsp.id_san_pham = ?
                ORDER BY km.ngay_bat_dau DESC
            `, [id_san_pham]);
            return rows;
        } catch (error) {
            throw error;
        }
    }

    // Lấy sản phẩm chưa có trong khuyến mãi
    static async layDanhSachSanPhamChuaCoKhuyenMai(id_khuyen_mai, limit = null, offset = 0) {
        try {
            let query = `
                SELECT 
                    sp.id,
                    sp.ten_san_pham,
                    sp.gia,
                    sp.mo_ta,
                    dm.ten_danh_muc
                FROM san_pham sp
                LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
                WHERE sp.id NOT IN (
                    SELECT id_san_pham 
                    FROM khuyen_mai_san_pham 
                    WHERE id_khuyen_mai = ?
                )
                ORDER BY sp.ten_san_pham ASC
            `;
            
            let params = [id_khuyen_mai];
            
            if (limit) {
                // Đảm bảo limit và offset là số nguyên hợp lệ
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

    // Áp dụng khuyến mãi cho toàn bộ danh mục
    static async apDungKhuyenMaiTheoDanhMuc(id_khuyen_mai, id_danh_muc) {
        try {
            const [result] = await promisePool.execute(`
                INSERT IGNORE INTO khuyen_mai_san_pham (id_khuyen_mai, id_san_pham)
                SELECT ?, sp.id
                FROM san_pham sp
                WHERE sp.id_danh_muc = ?
            `, [id_khuyen_mai, id_danh_muc]);
            return result.affectedRows;
        } catch (error) {
            throw error;
        }
    }

    // Áp dụng khuyến mãi cho sản phẩm trong khoảng giá
    static async apDungKhuyenMaiTheoKhoangGia(id_khuyen_mai, gia_tu, gia_den) {
        try {
            const [result] = await promisePool.execute(`
                INSERT IGNORE INTO khuyen_mai_san_pham (id_khuyen_mai, id_san_pham)
                SELECT ?, sp.id
                FROM san_pham sp
                WHERE sp.gia BETWEEN ? AND ?
            `, [id_khuyen_mai, gia_tu, gia_den]);
            return result.affectedRows;
        } catch (error) {
            throw error;
        }
    }

    // Kiểm tra sản phẩm có trong khuyến mãi không
    static async kiemTraSanPhamTrongKhuyenMai(id_khuyen_mai, id_san_pham) {
        try {
            const [rows] = await promisePool.execute(
                'SELECT * FROM khuyen_mai_san_pham WHERE id_khuyen_mai = ? AND id_san_pham = ?',
                [id_khuyen_mai, id_san_pham]
            );
            return rows.length > 0;
        } catch (error) {
            throw error;
        }
    }

    // Đếm số lượng sản phẩm trong khuyến mãi
    static async demSoLuongSanPhamTrongKhuyenMai(id_khuyen_mai) {
        try {
            const [rows] = await promisePool.execute(
                'SELECT COUNT(*) as so_luong FROM khuyen_mai_san_pham WHERE id_khuyen_mai = ?',
                [id_khuyen_mai]
            );
            return rows[0].so_luong;
        } catch (error) {
            throw error;
        }
    }

    // Lấy thống kê khuyến mãi theo danh mục
    static async thongKeKhuyenMaiTheoDanhMuc(id_khuyen_mai) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT 
                    dm.id,
                    dm.ten_danh_muc,
                    COUNT(sp.id) as so_luong_san_pham,
                    AVG(sp.gia) as gia_trung_binh,
                    SUM(sp.gia * km.phan_tram_giam / 100) as tong_giam_gia
                FROM danh_muc dm
                JOIN san_pham sp ON dm.id = sp.id_danh_muc
                JOIN khuyen_mai_san_pham kmsp ON sp.id = kmsp.id_san_pham
                JOIN khuyen_mai km ON kmsp.id_khuyen_mai = km.id
                WHERE km.id = ?
                GROUP BY dm.id, dm.ten_danh_muc
                ORDER BY so_luong_san_pham DESC
            `, [id_khuyen_mai]);
            return rows;
        } catch (error) {
            throw error;
        }
    }

    // Sao chép khuyến mãi sang khuyến mãi khác
    static async saoChepKhuyenMai(id_khuyen_mai_nguon, id_khuyen_mai_dich) {
        try {
            const [result] = await promisePool.execute(`
                INSERT IGNORE INTO khuyen_mai_san_pham (id_khuyen_mai, id_san_pham)
                SELECT ?, id_san_pham
                FROM khuyen_mai_san_pham
                WHERE id_khuyen_mai = ?
            `, [id_khuyen_mai_dich, id_khuyen_mai_nguon]);
            return result.affectedRows;
        } catch (error) {
            throw error;
        }
    }

    // Lấy danh sách sản phẩm với giá khuyến mãi - CẬP NHẬT
    static async layDanhSachSanPhamTrongKhuyenMaiVoiGia(id_khuyen_mai, limit = null, offset = 0) {
        try {
            let query = `
                SELECT 
                    sp.id,
                    sp.ten_san_pham,
                    sp.gia as gia_goc,
                    sp.mo_ta,
                    sp.hinh_chinh,
                    dm.ten_danh_muc,
                    km.id as khuyen_mai_id,
                    km.ten_khuyen_mai,
                    km.phan_tram_giam,
                    km.ngay_bat_dau,
                    km.ngay_ket_thuc,
                    ROUND(sp.gia * (1 - km.phan_tram_giam / 100)) as gia_khuyen_mai,
                    ROUND(sp.gia * km.phan_tram_giam / 100) as so_tien_giam,
                    CASE 
                        WHEN CURDATE() < km.ngay_bat_dau THEN 'chua_bat_dau'
                        WHEN CURDATE() > km.ngay_ket_thuc THEN 'da_ket_thuc'
                        ELSE 'dang_hoat_dong'
                    END as trang_thai_khuyen_mai
                FROM khuyen_mai_san_pham kmsp
                JOIN san_pham sp ON kmsp.id_san_pham = sp.id
                JOIN khuyen_mai km ON kmsp.id_khuyen_mai = km.id
                LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
                WHERE kmsp.id_khuyen_mai = ?
                ORDER BY sp.ten_san_pham ASC
            `;
            
            let params = [id_khuyen_mai];
            
            if (limit) {
                const limitValue = Math.max(1, Math.min(parseInt(limit) || 10, 1000));
                const offsetValue = Math.max(0, parseInt(offset) || 0);
                query += ` LIMIT ${limitValue} OFFSET ${offsetValue}`;
            }

            const [rows] = await promisePool.execute(query, params);
            
            // Thêm thông tin bổ sung cho mỗi sản phẩm
            return rows.map(row => ({
                ...row,
                co_khuyen_mai: true,
                phan_tram_tiet_kiem: row.phan_tram_giam,
                gia_hien_thi: row.gia_khuyen_mai,
                la_khuyen_mai_hot: row.phan_tram_giam >= 30,
                thoi_gian_con_lai: this.tinhThoiGianConLai(row.ngay_ket_thuc)
            }));
        } catch (error) {
            console.error('Lỗi khi lấy sản phẩm khuyến mãi với giá:', error);
            throw error;
        }
    }

    // Lấy sản phẩm có khuyến mãi tốt nhất - MỚI
    static async layTieuSanPhamKhuyenMaiTotNhat(limit = 10) {
        try {
            const query = `
                SELECT DISTINCT
                    sp.id,
                    sp.ten_san_pham,
                    sp.gia as gia_goc,
                    sp.hinh_chinh,
                    dm.ten_danh_muc,
                    km.ten_khuyen_mai,
                    km.phan_tram_giam,
                    km.ngay_ket_thuc,
                    ROUND(sp.gia * (1 - km.phan_tram_giam / 100)) as gia_khuyen_mai,
                    ROUND(sp.gia * km.phan_tram_giam / 100) as so_tien_giam
                FROM san_pham sp
                JOIN khuyen_mai_san_pham kmsp ON sp.id = kmsp.id_san_pham
                JOIN khuyen_mai km ON kmsp.id_khuyen_mai = km.id
                LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
                WHERE CURDATE() BETWEEN km.ngay_bat_dau AND km.ngay_ket_thuc
                ORDER BY km.phan_tram_giam DESC, sp.gia DESC
                LIMIT ${parseInt(limit) || 10}
            `;

            const [rows] = await promisePool.execute(query);
            return rows.map(row => ({
                ...row,
                co_khuyen_mai: true,
                phan_tram_tiet_kiem: row.phan_tram_giam,
                gia_hien_thi: row.gia_khuyen_mai,
                la_khuyen_mai_hot: row.phan_tram_giam >= 30,
                thoi_gian_con_lai: this.tinhThoiGianConLai(row.ngay_ket_thuc)
            }));
        } catch (error) {
            console.error('Lỗi khi lấy sản phẩm khuyến mãi tốt nhất:', error);
            return [];
        }
    }

    // Tính thời gian còn lại của khuyến mãi - MỚI
    static tinhThoiGianConLai(ngayKetThuc) {
        try {
            const now = new Date();
            const endDate = new Date(ngayKetThuc);
            const diffTime = endDate.getTime() - now.getTime();
            
            if (diffTime <= 0) {
                return { expired: true, days: 0, hours: 0, minutes: 0 };
            }
            
            const days = Math.floor(diffTime / (1000 * 60 * 60 * 24));
            const hours = Math.floor((diffTime % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const minutes = Math.floor((diffTime % (1000 * 60 * 60)) / (1000 * 60));
            
            return {
                expired: false,
                days,
                hours,
                minutes,
                total_hours: Math.floor(diffTime / (1000 * 60 * 60)),
                urgency: days <= 1 ? 'high' : days <= 7 ? 'medium' : 'low'
            };
        } catch (error) {
            return { expired: true, days: 0, hours: 0, minutes: 0 };
        }
    }

    // Lấy thống kê hiệu quả khuyến mãi chi tiết - MỚI
    static async thongKeHieuQuaKhuyenMaiChiTiet(id_khuyen_mai) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT 
                    km.ten_khuyen_mai,
                    km.phan_tram_giam,
                    km.ngay_bat_dau,
                    km.ngay_ket_thuc,
                    COUNT(DISTINCT kmsp.id_san_pham) as so_san_pham_ap_dung,
                    AVG(sp.gia) as gia_trung_binh_truoc_km,
                    AVG(sp.gia * (1 - km.phan_tram_giam / 100)) as gia_trung_binh_sau_km,
                    SUM(sp.gia * km.phan_tram_giam / 100) as tong_gia_tri_giam,
                    -- Thống kê từ đơn hàng (nếu có)
                    COUNT(DISTINCT dh.id) as so_don_hang_su_dung,
                    COALESCE(SUM(dhct.so_luong), 0) as so_luong_ban_ra,
                    COALESCE(SUM(dhct.gia * dhct.so_luong), 0) as doanh_thu_tu_khuyen_mai,
                    COALESCE(SUM((sp.gia - dhct.gia) * dhct.so_luong), 0) as tong_giam_gia_thuc_te
                FROM khuyen_mai km
                JOIN khuyen_mai_san_pham kmsp ON km.id = kmsp.id_khuyen_mai
                JOIN san_pham sp ON kmsp.id_san_pham = sp.id
                LEFT JOIN don_hang_chi_tiet dhct ON sp.id = dhct.id_san_pham
                LEFT JOIN don_hang dh ON dhct.id_don_hang = dh.id 
                    AND dh.ngay_dat BETWEEN km.ngay_bat_dau AND km.ngay_ket_thuc
                    AND dh.trang_thai = 'da_giao'
                WHERE km.id = ?
                GROUP BY km.id
            `, [id_khuyen_mai]);
            
            const result = rows[0];
            if (result) {
                // Tính thêm các chỉ số
                result.ty_le_chuyen_doi = result.so_don_hang_su_dung > 0 ? 
                    ((result.so_don_hang_su_dung / result.so_san_pham_ap_dung) * 100).toFixed(2) : 0;
                result.gia_tri_don_hang_tb = result.so_don_hang_su_dung > 0 ? 
                    (result.doanh_thu_tu_khuyen_mai / result.so_don_hang_su_dung) : 0;
                result.hieu_qua = result.doanh_thu_tu_khuyen_mai > result.tong_giam_gia_thuc_te ? 'tich_cuc' : 'can_xem_xet';
            }
            
            return result;
        } catch (error) {
            console.error('Lỗi khi lấy thống kê hiệu quả khuyến mãi:', error);
            throw error;
        }
    }
}

module.exports = KhuyenMaiSanPham;
