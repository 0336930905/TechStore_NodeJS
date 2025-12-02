const { promisePool } = require('../config/database');

class Chat {
    // Tạo cuộc trò chuyện mới - ĐƠN GIẢN HÓA
    static async taoMoi(idKhachHang, tieuDe) {
        try {
            const [result] = await promisePool.execute(`
                INSERT INTO cuoc_tro_chuyen (id_khach_hang, tieu_de, trang_thai)
                VALUES (?, ?, 'mo')
            `, [idKhachHang, tieuDe]);

            return result.insertId;
        } catch (error) {
            console.error('Lỗi tạo cuộc trò chuyện:', error);
            throw error;
        }
    }

    // Lấy danh sách cuộc trò chuyện của khách hàng - SỬA LỖI PARAMETER
    static async layCuocTroChuyenKhachHang(idKhachHang, limit = 10, offset = 0) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT 
                    ctc.*,
                    nv.ho_ten as ten_nhan_vien,
                    (SELECT COUNT(*) FROM tin_nhan tn WHERE tn.id_cuoc_tro_chuyen = ctc.id AND tn.da_doc = 0 AND tn.id_nguoi_gui != ?) as tin_nhan_chua_doc,
                    (SELECT tn2.noi_dung FROM tin_nhan tn2 WHERE tn2.id_cuoc_tro_chuyen = ctc.id ORDER BY tn2.ngay_gui DESC LIMIT 1) as tin_nhan_cuoi,
                    (SELECT tn3.ngay_gui FROM tin_nhan tn3 WHERE tn3.id_cuoc_tro_chuyen = ctc.id ORDER BY tn3.ngay_gui DESC LIMIT 1) as thoi_gian_cuoi
                FROM cuoc_tro_chuyen ctc
                LEFT JOIN tai_khoan nv ON ctc.id_nhan_vien = nv.id
                WHERE ctc.id_khach_hang = ?
                ORDER BY ctc.ngay_cap_nhat DESC
                LIMIT ? OFFSET ?
            `, [idKhachHang, idKhachHang, limit, offset]); // SỬA: thêm idKhachHang lần 2

            return rows;
        } catch (error) {
            console.error('Lỗi lấy cuộc trò chuyện khách hàng:', error);
            throw error;
        }
    }

    // Lấy danh sách cuộc trò chuyện cho nhân viên
    static async layCuocTroChuyenNhanVien(idNhanVien = null, trangThai = null, limit = 20, offset = 0) {
        try {
            let whereClause = '1=1';
            let params = [];

            if (idNhanVien) {
                whereClause += ' AND (ctc.id_nhan_vien = ? OR ctc.id_nhan_vien IS NULL)';
                params.push(idNhanVien);
            }

            if (trangThai) {
                whereClause += ' AND ctc.trang_thai = ?';
                params.push(trangThai);
            }

            params.push(limit, offset);

            const [rows] = await promisePool.execute(`
                SELECT 
                    ctc.*,
                    kh.ho_ten as ten_khach_hang,
                    kh.email as email_khach_hang,
                    nv.ho_ten as ten_nhan_vien,
                    (SELECT COUNT(*) FROM tin_nhan tn WHERE tn.id_cuoc_tro_chuyen = ctc.id AND tn.da_doc = 0 AND tn.id_nguoi_gui = ctc.id_khach_hang) as tin_nhan_chua_doc,
                    (SELECT tn2.noi_dung FROM tin_nhan tn2 WHERE tn2.id_cuoc_tro_chuyen = ctc.id ORDER BY tn2.ngay_gui DESC LIMIT 1) as tin_nhan_cuoi,
                    (SELECT tn3.ngay_gui FROM tin_nhan tn3 WHERE tn3.id_cuoc_tro_chuyen = ctc.id ORDER BY tn3.ngay_gui DESC LIMIT 1) as thoi_gian_cuoi
                FROM cuoc_tro_chuyen ctc
                JOIN tai_khoan kh ON ctc.id_khach_hang = kh.id
                LEFT JOIN tai_khoan nv ON ctc.id_nhan_vien = nv.id
                WHERE ${whereClause}
                ORDER BY ctc.ngay_cap_nhat DESC
                LIMIT ? OFFSET ?
            `, params);

            return rows;
        } catch (error) {
            console.error('Lỗi lấy cuộc trò chuyện nhân viên:', error);
            throw error;
        }
    }

    // Lấy chi tiết cuộc trò chuyện và tin nhắn - ĐƠN GIẢN HÓA
    static async layChiTietCuocTroChuyenVaTinNhan(idCuocTroChuyeu, idNguoiXem) {
        try {
            // Lấy thông tin cuộc trò chuyện
            const [cuocTroChuyenRows] = await promisePool.execute(`
                SELECT 
                    ctc.*,
                    kh.ho_ten as ten_khach_hang,
                    kh.email as email_khach_hang,
                    nv.ho_ten as ten_nhan_vien,
                    nv.email as email_nhan_vien
                FROM cuoc_tro_chuyen ctc
                JOIN tai_khoan kh ON ctc.id_khach_hang = kh.id
                LEFT JOIN tai_khoan nv ON ctc.id_nhan_vien = nv.id
                WHERE ctc.id = ?
            `, [idCuocTroChuyeu]);

            if (cuocTroChuyenRows.length === 0) {
                throw new Error('Không tìm thấy cuộc trò chuyện');
            }

            const cuocTroChuyeu = cuocTroChuyenRows[0];

            // Lấy danh sách tin nhắn
            const [tinNhanRows] = await promisePool.execute(`
                SELECT 
                    tn.*,
                    tk.ho_ten as ten_nguoi_gui,
                    tk.vai_tro as vai_tro_nguoi_gui
                FROM tin_nhan tn
                JOIN tai_khoan tk ON tn.id_nguoi_gui = tk.id
                WHERE tn.id_cuoc_tro_chuyen = ?
                ORDER BY tn.ngay_gui ASC
            `, [idCuocTroChuyeu]);

            // Đánh dấu tin nhắn đã đọc
            await promisePool.execute(`
                UPDATE tin_nhan 
                SET da_doc = 1 
                WHERE id_cuoc_tro_chuyen = ? AND id_nguoi_gui != ?
            `, [idCuocTroChuyeu, idNguoiXem]);

            return {
                cuocTroChuyeu,
                tinNhan: tinNhanRows
            };
        } catch (error) {
            console.error('Lỗi lấy chi tiết cuộc trò chuyện:', error);
            throw error;
        }
    }

    // Gửi tin nhắn
    static async guiTinNhan(idCuocTroChuyeu, idNguoiGui, noiDung, loaiTinNhan = 'text', duongDanFile = null) {
        try {
            const [result] = await promisePool.execute(`
                INSERT INTO tin_nhan (id_cuoc_tro_chuyen, id_nguoi_gui, noi_dung, loai_tin_nhan, duong_dan_file)
                VALUES (?, ?, ?, ?, ?)
            `, [idCuocTroChuyeu, idNguoiGui, noiDung, loaiTinNhan, duongDanFile]);

            // Cập nhật thời gian cuộc trò chuyện
            await promisePool.execute(`
                UPDATE cuoc_tro_chuyen 
                SET ngay_cap_nhat = CURRENT_TIMESTAMP 
                WHERE id = ?
            `, [idCuocTroChuyeu]);

            return result.insertId;
        } catch (error) {
            console.error('Lỗi gửi tin nhắn:', error);
            throw error;
        }
    }

    // Gán nhân viên cho cuộc trò chuyện
    static async ganNhanVien(idCuocTroChuyeu, idNhanVien) {
        try {
            const [result] = await promisePool.execute(`
                UPDATE cuoc_tro_chuyen 
                SET id_nhan_vien = ?, trang_thai = 'dang_xu_ly'
                WHERE id = ?
            `, [idNhanVien, idCuocTroChuyeu]);

            return result.affectedRows > 0;
        } catch (error) {
            console.error('Lỗi gán nhân viên:', error);
            throw error;
        }
    }

    // Cập nhật trạng thái cuộc trò chuyện
    static async capNhatTrangThai(idCuocTroChuyeu, trangThai) {
        try {
            const [result] = await promisePool.execute(`
                UPDATE cuoc_tro_chuyen 
                SET trang_thai = ?
                WHERE id = ?
            `, [trangThai, idCuocTroChuyeu]);

            return result.affectedRows > 0;
        } catch (error) {
            console.error('Lỗi cập nhật trạng thái:', error);
            throw error;
        }
    }

    // Thống kê chat
    static async thongKe() {
        try {
            const [stats] = await promisePool.execute(`
                SELECT 
                    COUNT(*) as tong_cuoc_tro_chuyen,
                    SUM(CASE WHEN trang_thai = 'mo' THEN 1 ELSE 0 END) as dang_cho,
                    SUM(CASE WHEN trang_thai = 'dang_xu_ly' THEN 1 ELSE 0 END) as dang_xu_ly,
                    SUM(CASE WHEN trang_thai = 'da_dong' THEN 1 ELSE 0 END) as da_dong,
                    COUNT(DISTINCT id_khach_hang) as khach_hang_da_chat
                FROM cuoc_tro_chuyen
            `);

            const [todayStats] = await promisePool.execute(`
                SELECT 
                    COUNT(*) as cuoc_tro_chuyen_hom_nay,
                    COUNT(DISTINCT id_khach_hang) as khach_hang_moi_hom_nay
                FROM cuoc_tro_chuyen
                WHERE DATE(ngay_tao) = CURDATE()
            `);

            return {
                ...stats[0],
                ...todayStats[0]
            };
        } catch (error) {
            console.error('Lỗi thống kê chat:', error);
            throw error;
        }
    }

    // Đếm tin nhắn chưa đọc cho admin
    static async demTinNhanChuaDocAdmin() {
        try {
            const [result] = await promisePool.execute(`
                SELECT COUNT(*) as count
                FROM tin_nhan tn
                JOIN cuoc_tro_chuyen ctc ON tn.id_cuoc_tro_chuyen = ctc.id
                JOIN tai_khoan tk ON tn.id_nguoi_gui = tk.id
                WHERE tn.da_doc = 0 
                AND tk.vai_tro = 'khach_hang'
                AND ctc.trang_thai != 'da_dong'
            `);

            return result[0].count;
        } catch (error) {
            console.error('Lỗi đếm tin nhắn chưa đọc admin:', error);
            return 0;
        }
    }

    // Đếm tin nhắn chưa đọc cho customer
    static async demTinNhanChuaDocKhachHang(idKhachHang) {
        try {
            const [result] = await promisePool.execute(`
                SELECT COUNT(*) as count
                FROM tin_nhan tn
                JOIN cuoc_tro_chuyen ctc ON tn.id_cuoc_tro_chuyen = ctc.id
                JOIN tai_khoan tk ON tn.id_nguoi_gui = tk.id
                WHERE tn.da_doc = 0 
                AND tk.vai_tro IN ('admin', 'nhan_vien')
                AND ctc.id_khach_hang = ?
            `, [idKhachHang]);

            return result[0].count;
        } catch (error) {
            console.error('Lỗi đếm tin nhắn chưa đọc khách hàng:', error);
            return 0;
        }
    }
}

module.exports = Chat;