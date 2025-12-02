const { promisePool } = require('../config/database');

class KhuyenMai {
    constructor(ten_khuyen_mai, phan_tram_giam, ngay_bat_dau, ngay_ket_thuc) {
        this.ten_khuyen_mai = ten_khuyen_mai;
        this.phan_tram_giam = phan_tram_giam;
        this.ngay_bat_dau = ngay_bat_dau;
        this.ngay_ket_thuc = ngay_ket_thuc;
    }

    // Tạo khuyến mãi mới
    static async taoKhuyenMai(ten_khuyen_mai, phan_tram_giam, ngay_bat_dau, ngay_ket_thuc) {
        try {
            const [result] = await promisePool.execute(
                'INSERT INTO khuyen_mai (ten_khuyen_mai, phan_tram_giam, ngay_bat_dau, ngay_ket_thuc) VALUES (?, ?, ?, ?)',
                [ten_khuyen_mai, phan_tram_giam, ngay_bat_dau, ngay_ket_thuc]
            );
            return result.insertId;
        } catch (error) {
            throw error;
        }
    }

    // Lấy tất cả khuyến mãi
    static async layTatCaKhuyenMai(limit = null, offset = 0) {
        try {
            let query = `
                SELECT 
                    km.*,
                    COUNT(kmsp.id_san_pham) as so_luong_san_pham,
                    CASE 
                        WHEN CURDATE() < km.ngay_bat_dau THEN 'chua_bat_dau'
                        WHEN CURDATE() > km.ngay_ket_thuc THEN 'da_ket_thuc'
                        ELSE 'dang_hoat_dong'
                    END as trang_thai
                FROM khuyen_mai km
                LEFT JOIN khuyen_mai_san_pham kmsp ON km.id = kmsp.id_khuyen_mai
                GROUP BY km.id
                ORDER BY km.ngay_bat_dau DESC
            `;
            
            let params = [];
            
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

    // Lấy khuyến mãi theo ID
    static async layKhuyenMaiTheoId(id) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT 
                    km.*,
                    COUNT(kmsp.id_san_pham) as so_luong_san_pham,
                    CASE 
                        WHEN CURDATE() < km.ngay_bat_dau THEN 'chua_bat_dau'
                        WHEN CURDATE() > km.ngay_ket_thuc THEN 'da_ket_thuc'
                        ELSE 'dang_hoat_dong'
                    END as trang_thai
                FROM khuyen_mai km
                LEFT JOIN khuyen_mai_san_pham kmsp ON km.id = kmsp.id_khuyen_mai
                WHERE km.id = ?
                GROUP BY km.id
            `, [id]);
            return rows[0];
        } catch (error) {
            throw error;
        }
    }

    // Lấy khuyến mãi đang hoạt động
    static async layKhuyenMaiDangHoatDong() {
        try {
            const [rows] = await promisePool.execute(`
                SELECT 
                    km.*,
                    COUNT(kmsp.id_san_pham) as so_luong_san_pham
                FROM khuyen_mai km
                LEFT JOIN khuyen_mai_san_pham kmsp ON km.id = kmsp.id_khuyen_mai
                WHERE CURDATE() BETWEEN km.ngay_bat_dau AND km.ngay_ket_thuc
                GROUP BY km.id
                ORDER BY km.phan_tram_giam DESC
            `);
            return rows;
        } catch (error) {
            throw error;
        }
    }

    // Cập nhật khuyến mãi
    static async capNhatKhuyenMai(id, ten_khuyen_mai, phan_tram_giam, ngay_bat_dau, ngay_ket_thuc) {
        try {
            const [result] = await promisePool.execute(
                'UPDATE khuyen_mai SET ten_khuyen_mai = ?, phan_tram_giam = ?, ngay_bat_dau = ?, ngay_ket_thuc = ? WHERE id = ?',
                [ten_khuyen_mai, phan_tram_giam, ngay_bat_dau, ngay_ket_thuc, id]
            );
            return result.affectedRows > 0;
        } catch (error) {
            throw error;
        }
    }

    // Xóa khuyến mãi
    static async xoaKhuyenMai(id) {
        try {
            // Xóa các liên kết với sản phẩm trước
            await promisePool.execute('DELETE FROM khuyen_mai_san_pham WHERE id_khuyen_mai = ?', [id]);
            
            // Xóa khuyến mãi
            const [result] = await promisePool.execute('DELETE FROM khuyen_mai WHERE id = ?', [id]);
            return result.affectedRows > 0;
        } catch (error) {
            throw error;
        }
    }

    // Lấy khuyến mãi cho một sản phẩm
    static async layKhuyenMaiChoSanPham(id_san_pham) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT km.*
                FROM khuyen_mai km
                JOIN khuyen_mai_san_pham kmsp ON km.id = kmsp.id_khuyen_mai
                WHERE kmsp.id_san_pham = ?
                AND CURDATE() BETWEEN km.ngay_bat_dau AND km.ngay_ket_thuc
                ORDER BY km.phan_tram_giam DESC
                LIMIT 1
            `, [id_san_pham]);
            return rows[0];
        } catch (error) {
            throw error;
        }
    }

    // Tính giá sau khuyến mãi cho sản phẩm - CẬP NHẬT
    static async tinhGiaSauKhuyenMai(id_san_pham, gia_goc) {
        try {
            const khuyenMai = await this.layKhuyenMaiChoSanPham(id_san_pham);
            
            if (khuyenMai) {
                const giaKhuyenMai = Math.round(gia_goc * (1 - khuyenMai.phan_tram_giam / 100));
                return {
                    gia_goc: parseFloat(gia_goc),
                    gia_khuyen_mai: giaKhuyenMai,
                    phan_tram_giam: khuyenMai.phan_tram_giam,
                    ten_khuyen_mai: khuyenMai.ten_khuyen_mai,
                    tiet_kiem: gia_goc - giaKhuyenMai,
                    co_khuyen_mai: true,
                    khuyen_mai_id: khuyenMai.id,
                    ngay_bat_dau: khuyenMai.ngay_bat_dau,
                    ngay_ket_thuc: khuyenMai.ngay_ket_thuc
                };
            }
            
            return {
                gia_goc: parseFloat(gia_goc),
                gia_khuyen_mai: parseFloat(gia_goc),
                phan_tram_giam: 0,
                ten_khuyen_mai: null,
                tiet_kiem: 0,
                co_khuyen_mai: false,
                khuyen_mai_id: null,
                ngay_bat_dau: null,
                ngay_ket_thuc: null
            };
        } catch (error) {
            console.error('Lỗi khi tính giá khuyến mãi:', error);
            return {
                gia_goc: parseFloat(gia_goc),
                gia_khuyen_mai: parseFloat(gia_goc),
                phan_tram_giam: 0,
                ten_khuyen_mai: null,
                tiet_kiem: 0,
                co_khuyen_mai: false,
                khuyen_mai_id: null,
                ngay_bat_dau: null,
                ngay_ket_thuc: null
            };
        }
    }

    // Tính giá khuyến mãi cho nhiều sản phẩm - MỚI
    static async tinhGiaKhuyenMaiChoNhieuSanPham(danhSachSanPham) {
        try {
            const promises = danhSachSanPham.map(async (sanPham) => {
                const giaInfo = await this.tinhGiaSauKhuyenMai(sanPham.id, sanPham.gia);
                return {
                    ...sanPham,
                    ...giaInfo
                };
            });
            
            return await Promise.all(promises);
        } catch (error) {
            console.error('Lỗi khi tính giá khuyến mãi cho nhiều sản phẩm:', error);
            return danhSachSanPham.map(sp => ({
                ...sp,
                gia_goc: sp.gia,
                gia_khuyen_mai: sp.gia,
                phan_tram_giam: 0,
                ten_khuyen_mai: null,
                tiet_kiem: 0,
                co_khuyen_mai: false
            }));
        }
    }

    // Lấy khuyến mãi tốt nhất cho sản phẩm - MỚI
    static async layKhuyenMaiTotNhatChoSanPham(id_san_pham) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT km.*
                FROM khuyen_mai km
                JOIN khuyen_mai_san_pham kmsp ON km.id = kmsp.id_khuyen_mai
                WHERE kmsp.id_san_pham = ?
                AND CURDATE() BETWEEN km.ngay_bat_dau AND km.ngay_ket_thuc
                ORDER BY km.phan_tram_giam DESC, km.ngay_ket_thuc ASC
                LIMIT 1
            `, [id_san_pham]);
            return rows[0] || null;
        } catch (error) {
            console.error('Lỗi khi lấy khuyến mãi tốt nhất:', error);
            return null;
        }
    }

    // Kiểm tra sản phẩm có khuyến mãi đang hoạt động - MỚI
    static async kiemTraSanPhamCoKhuyenMai(id_san_pham) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT COUNT(*) as count
                FROM khuyen_mai km
                JOIN khuyen_mai_san_pham kmsp ON km.id = kmsp.id_khuyen_mai
                WHERE kmsp.id_san_pham = ?
                AND CURDATE() BETWEEN km.ngay_bat_dau AND km.ngay_ket_thuc
            `, [id_san_pham]);
            return rows[0].count > 0;
        } catch (error) {
            console.error('Lỗi khi kiểm tra khuyến mãi:', error);
            return false;
        }
    }

    // Lấy tất cả khuyến mãi đang hoạt động với sản phẩm - MỚI
    static async layKhuyenMaiDangHoatDongVoiSanPham() {
        try {
            const [rows] = await promisePool.execute(`
                SELECT 
                    sp.id as san_pham_id,
                    sp.ten_san_pham,
                    sp.gia as gia_goc,
                    km.id as khuyen_mai_id,
                    km.ten_khuyen_mai,
                    km.phan_tram_giam,
                    (sp.gia * (1 - km.phan_tram_giam / 100)) as gia_sau_khuyen_mai,
                    (sp.gia * km.phan_tram_giam / 100) as so_tien_giam
                FROM san_pham sp
                JOIN khuyen_mai_san_pham kmsp ON sp.id = kmsp.id_san_pham
                JOIN khuyen_mai km ON kmsp.id_khuyen_mai = km.id
                WHERE CURDATE() BETWEEN km.ngay_bat_dau AND km.ngay_ket_thuc
                ORDER BY sp.ten_san_pham ASC, km.phan_tram_giam DESC
            `);
            return rows;
        } catch (error) {
            console.error('Lỗi khi lấy khuyến mãi đang hoạt động:', error);
            return [];
        }
    }

    // Thống kê hiệu quả khuyến mãi
    static async thongKeHieuQuaKhuyenMai(id_khuyen_mai) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT 
                    km.ten_khuyen_mai,
                    km.phan_tram_giam,
                    km.ngay_bat_dau,
                    km.ngay_ket_thuc,
                    COUNT(DISTINCT kmsp.id_san_pham) as so_san_pham_ap_dung,
                    COUNT(DISTINCT dhct.id_don_hang) as so_don_hang_su_dung,
                    SUM(dhct.so_luong) as so_luong_ban_ra,
                    SUM(dhct.gia * dhct.so_luong) as doanh_thu_tong,
                    SUM((sp.gia - dhct.gia) * dhct.so_luong) as tong_giam_gia
                FROM khuyen_mai km
                LEFT JOIN khuyen_mai_san_pham kmsp ON km.id = kmsp.id_khuyen_mai
                LEFT JOIN don_hang_chi_tiet dhct ON kmsp.id_san_pham = dhct.id_san_pham
                LEFT JOIN don_hang dh ON dhct.id_don_hang = dh.id
                LEFT JOIN san_pham sp ON kmsp.id_san_pham = sp.id
                WHERE km.id = ?
                AND dh.ngay_dat BETWEEN km.ngay_bat_dau AND km.ngay_ket_thuc
                GROUP BY km.id
            `, [id_khuyen_mai]);
            return rows[0];
        } catch (error) {
            throw error;
        }
    }

    // Kiểm tra khuyến mãi có hiệu lực không
    static async kiemTraKhuyenMaiHieuLuc(id_khuyen_mai) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT 
                    CASE 
                        WHEN CURDATE() < ngay_bat_dau THEN 'chua_bat_dau'
                        WHEN CURDATE() > ngay_ket_thuc THEN 'da_ket_thuc'
                        ELSE 'dang_hoat_dong'
                    END as trang_thai
                FROM khuyen_mai 
                WHERE id = ?
            `, [id_khuyen_mai]);
            
            return rows[0]?.trang_thai === 'dang_hoat_dong';
        } catch (error) {
            throw error;
        }
    }

    // Đếm số lượng khuyến mãi
    static async demSoLuongKhuyenMai() {
        try {
            const [rows] = await promisePool.execute('SELECT COUNT(*) as so_luong FROM khuyen_mai');
            return rows[0].so_luong;
        } catch (error) {
            throw error;
        }
    }

    // Kiểm tra mã khuyến mãi - MỚI
    static async kiemTraMaKhuyenMai(maKhuyenMai) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT km.*
                FROM khuyen_mai km
                WHERE km.ma_khuyen_mai = ?
                AND CURDATE() BETWEEN km.ngay_bat_dau AND km.ngay_ket_thuc
                LIMIT 1
            `, [maKhuyenMai]);
            return rows[0] || null;
        } catch (error) {
            console.error('Lỗi khi kiểm tra mã khuyến mãi:', error);
            return null;
        }
    }

    // Tính khuyến mãi cho giỏ hàng - MỚI
    static async tinhKhuyenMaiChoGioHang(cartItems, khuyenMaiId) {
        try {
            const promotion = await this.layKhuyenMaiTheoId(khuyenMaiId);
            if (!promotion) {
                throw new Error('Khuyến mãi không tồn tại');
            }

            const updatedItems = [];
            let totalOriginal = 0;
            let totalDiscount = 0;
            let totalFinal = 0;

            for (const item of cartItems) {
                const isApplicable = await KhuyenMaiSanPham.kiemTraSanPhamTrongKhuyenMai(khuyenMaiId, item.id_san_pham);
                
                let itemData = {
                    ...item,
                    gia_goc: item.gia,
                    co_khuyen_mai: isApplicable,
                    khuyen_mai_id: isApplicable ? khuyenMaiId : null,
                    phan_tram_giam: isApplicable ? promotion.phan_tram_giam : 0
                };

                if (isApplicable) {
                    const giaKhuyenMai = Math.round(item.gia * (1 - promotion.phan_tram_giam / 100));
                    const tietKiem = item.gia - giaKhuyenMai;
                    
                    itemData.gia_khuyen_mai = giaKhuyenMai;
                    itemData.tiet_kiem_don_vi = tietKiem;
                    itemData.tiet_kiem_tong = tietKiem * item.so_luong;
                    itemData.thanh_tien_goc = item.gia * item.so_luong;
                    itemData.thanh_tien_khuyen_mai = giaKhuyenMai * item.so_luong;
                    
                    totalDiscount += itemData.tiet_kiem_tong;
                } else {
                    itemData.gia_khuyen_mai = item.gia;
                    itemData.tiet_kiem_don_vi = 0;
                    itemData.tiet_kiem_tong = 0;
                    itemData.thanh_tien_goc = item.gia * item.so_luong;
                    itemData.thanh_tien_khuyen_mai = item.gia * item.so_luong;
                }

                totalOriginal += itemData.thanh_tien_goc;
                totalFinal += itemData.thanh_tien_khuyen_mai;
                updatedItems.push(itemData);
            }

            return {
                updatedItems,
                promotion,
                totalOriginal,
                totalDiscount,
                totalFinal,
                applicableItemsCount: updatedItems.filter(item => item.co_khuyen_mai).length,
                totalItemsCount: updatedItems.length
            };

        } catch (error) {
            console.error('Lỗi khi tính khuyến mãi cho giỏ hàng:', error);
            throw error;
        }
    }

    // Lấy khuyến mãi có thể áp dụng cho giỏ hàng - MỚI
    static async layKhuyenMaiCoTheApDungChoGioHang(cartItems) {
        try {
            const productIds = cartItems.map(item => item.id_san_pham);
            
            if (productIds.length === 0) {
                return [];
            }

            const [rows] = await promisePool.execute(`
                SELECT DISTINCT km.*, 
                       COUNT(DISTINCT kmsp.id_san_pham) as so_san_pham_ap_dung,
                       GROUP_CONCAT(DISTINCT sp.ten_san_pham) as ten_san_pham_ap_dung
                FROM khuyen_mai km
                JOIN khuyen_mai_san_pham kmsp ON km.id = kmsp.id_khuyen_mai
                JOIN san_pham sp ON kmsp.id_san_pham = sp.id
                WHERE kmsp.id_san_pham IN (${productIds.map(() => '?').join(',')})
                AND CURDATE() BETWEEN km.ngay_bat_dau AND km.ngay_ket_thuc
                GROUP BY km.id
                ORDER BY km.phan_tram_giam DESC, km.ngay_ket_thuc ASC
            `, productIds);

            // Tính toán ước tính tiết kiệm cho mỗi khuyến mãi
            for (const promotion of rows) {
                let estimatedSavings = 0;
                let applicableItems = 0;

                for (const item of cartItems) {
                    const isApplicable = await KhuyenMaiSanPham.kiemTraSanPhamTrongKhuyenMai(promotion.id, item.id_san_pham);
                    if (isApplicable) {
                        const savings = (item.gia * item.so_luong * promotion.phan_tram_giam / 100);
                        estimatedSavings += savings;
                        applicableItems++;
                    }
                }

                promotion.uoc_tinh_tiet_kiem = estimatedSavings;
                promotion.so_san_pham_ap_dung_trong_gio = applicableItems;
                promotion.co_the_ap_dung = applicableItems > 0;
            }

            return rows.filter(p => p.co_the_ap_dung);

        } catch (error) {
            console.error('Lỗi khi lấy khuyến mãi có thể áp dụng:', error);
            return [];
        }
    }

    // Tạo khuyến mãi với mã code - MỚI  
    static async taoKhuyenMaiVoiMa(ten_khuyen_mai, ma_khuyen_mai, phan_tram_giam, ngay_bat_dau, ngay_ket_thuc, mo_ta = null) {
        try {
            // Kiểm tra mã khuyến mãi đã tồn tại chưa
            const [existing] = await promisePool.execute(
                'SELECT id FROM khuyen_mai WHERE ma_khuyen_mai = ?',
                [ma_khuyen_mai]
            );

            if (existing.length > 0) {
                throw new Error('Mã khuyến mãi đã tồn tại');
            }

            const [result] = await promisePool.execute(
                'INSERT INTO khuyen_mai (ten_khuyen_mai, ma_khuyen_mai, phan_tram_giam, ngay_bat_dau, ngay_ket_thuc, mo_ta) VALUES (?, ?, ?, ?, ?, ?)',
                [ten_khuyen_mai, ma_khuyen_mai, phan_tram_giam, ngay_bat_dau, ngay_ket_thuc, mo_ta]
            );
            return result.insertId;
        } catch (error) {
            throw error;
        }
    }

    // Kiểm tra khuyến mãi có áp dụng được cho đơn hàng không - MỚI
    static async kiemTraKhuyenMaiApDungDonHang(khuyenMaiId, donHangItems) {
        try {
            let applicableItems = 0;
            let totalDiscount = 0;
            const promotion = await this.layKhuyenMaiTheoId(khuyenMaiId);

            if (!promotion) {
                return { applicable: false, reason: 'Khuyến mãi không tồn tại' };
            }

            // Kiểm tra thời hạn
            const now = new Date();
            const startDate = new Date(promotion.ngay_bat_dau);
            const endDate = new Date(promotion.ngay_ket_thuc);

            if (now < startDate) {
                return { applicable: false, reason: 'Khuyến mãi chưa bắt đầu' };
            }

            if (now > endDate) {
                return { applicable: false, reason: 'Khuyến mãi đã kết thúc' };
            }

            // Kiểm tra sản phẩm áp dụng
            for (const item of donHangItems) {
                const isApplicable = await KhuyenMaiSanPham.kiemTraSanPhamTrongKhuyenMai(khuyenMaiId, item.id_san_pham);
                if (isApplicable) {
                    applicableItems++;
                    totalDiscount += (item.gia * item.so_luong * promotion.phan_tram_giam / 100);
                }
            }

            return {
                applicable: applicableItems > 0,
                applicableItems,
                totalItems: donHangItems.length,
                totalDiscount,
                promotion
            };

        } catch (error) {
            console.error('Lỗi khi kiểm tra khuyến mãi cho đơn hàng:', error);
            return { applicable: false, reason: 'Lỗi hệ thống' };
        }
    }
}

module.exports = KhuyenMai;
