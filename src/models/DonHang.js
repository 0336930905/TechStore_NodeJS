const { promisePool } = require('../config/database');

class DonHang {
    // Lấy tất cả đơn hàng
    static async getAll() {
        const [rows] = await promisePool.execute(`
            SELECT dh.*, tk.ho_ten, tk.email 
            FROM don_hang dh 
            LEFT JOIN tai_khoan tk ON dh.id_tai_khoan = tk.id 
            ORDER BY dh.ngay_dat DESC
        `);
        return rows;
    }

    // Lấy đơn hàng theo ID
    static async findById(id) {
        const [rows] = await promisePool.execute(`
            SELECT dh.*, 
                   tk.ho_ten as ten_tai_khoan, tk.email,
                   nv.ho_ten as ten_nhan_vien_xu_ly,
                   DATE_FORMAT(dh.ngay_xu_ly, '%d/%m/%Y %H:%i') as ngay_xu_ly_formatted
            FROM don_hang dh 
            LEFT JOIN tai_khoan tk ON dh.id_tai_khoan = tk.id 
            LEFT JOIN tai_khoan nv ON dh.nguoi_xu_ly = nv.id
            WHERE dh.id = ?
        `, [id]);
        return rows[0];
    }

    // Lấy đơn hàng theo tài khoản
    static async getByAccount(id_tai_khoan) {
        const [rows] = await promisePool.execute(`
            SELECT * FROM don_hang 
            WHERE id_tai_khoan = ? 
            ORDER BY ngay_dat DESC
        `, [id_tai_khoan]);
        return rows;
    }

    // Lấy đơn hàng theo tài khoản với phân trang
    static async findByCustomerIdWithPagination(id_tai_khoan, limit, offset) {
        if (!Number.isInteger(limit) || limit <= 0) limit = 10;
        if (!Number.isInteger(offset) || offset < 0) offset = 0;
        
        const [rows] = await promisePool.execute(`
            SELECT dh.*, 
                   DATE_FORMAT(dh.ngay_dat, '%d/%m/%Y %H:%i') as ngay_dat_formatted,
                   CASE 
                       WHEN dh.trang_thai = 'cho_xac_nhan' THEN 'Chờ xác nhận'
                       WHEN dh.trang_thai = 'da_xac_nhan' THEN 'Đã xác nhận'
                       WHEN dh.trang_thai = 'dang_giao' THEN 'Đang giao'
                       WHEN dh.trang_thai = 'da_giao' THEN 'Đã giao'
                       WHEN dh.trang_thai = 'huy' THEN 'Đã hủy'
                       ELSE dh.trang_thai
                   END as trang_thai_text,
                   CASE 
                       WHEN dh.trang_thai = 'cho_xac_nhan' THEN 'warning'
                       WHEN dh.trang_thai = 'da_xac_nhan' THEN 'info'
                       WHEN dh.trang_thai = 'dang_giao' THEN 'primary'
                       WHEN dh.trang_thai = 'da_giao' THEN 'success'
                       WHEN dh.trang_thai = 'huy' THEN 'danger'
                       ELSE 'secondary'
                   END as trang_thai_class
            FROM don_hang dh 
            WHERE dh.id_tai_khoan = ? 
            ORDER BY dh.ngay_dat DESC
            LIMIT ${limit} OFFSET ${offset}
        `, [id_tai_khoan]);
        return rows;
    }

    // Tạo đơn hàng mới
    static async create(data) {
        const { 
            id_tai_khoan, 
            trang_thai, 
            tong_tien, 
            ho_ten, 
            so_dien_thoai, 
            dia_chi, 
            ghi_chu,
            phuong_thuc_thanh_toan,
            phi_van_chuyen 
        } = data;
        
        const [result] = await promisePool.execute(
            `INSERT INTO don_hang 
            (id_tai_khoan, trang_thai, tong_tien, ho_ten, so_dien_thoai, dia_chi, ghi_chu, phuong_thuc_thanh_toan, phi_van_chuyen) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [id_tai_khoan, trang_thai, tong_tien, ho_ten, so_dien_thoai, dia_chi, ghi_chu, phuong_thuc_thanh_toan, phi_van_chuyen]
        );
        return result;
    }

    // Thêm method để tạo đơn hàng với thông tin khuyến mãi
    static async create(orderData) {
        try {
            const {
                id_tai_khoan,
                trang_thai,
                tong_tien_goc,
                tong_tien_khuyen_mai,
                tong_giam_gia,
                phi_van_chuyen,
                tong_tien,
                ho_ten,
                so_dien_thoai,
                dia_chi,
                ghi_chu,
                phuong_thuc_thanh_toan
            } = orderData;
            
            const [result] = await promisePool.execute(
                `INSERT INTO don_hang (
                    id_tai_khoan, trang_thai, 
                    tong_tien_goc, tong_tien_khuyen_mai, tong_giam_gia,
                    phi_van_chuyen, tong_tien,
                    ho_ten, so_dien_thoai, dia_chi, ghi_chu, 
                    phuong_thuc_thanh_toan, ngay_dat
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
                [
                    id_tai_khoan, trang_thai,
                    tong_tien_goc || 0, tong_tien_khuyen_mai || 0, tong_giam_gia || 0,
                    phi_van_chuyen || 0, tong_tien,
                    ho_ten, so_dien_thoai, dia_chi, ghi_chu,
                    phuong_thuc_thanh_toan
                ]
            );
            return result;
        } catch (error) {
            throw error;
        }
    }

    // Cập nhật trạng thái đơn hàng
    static async updateStatus(id, trang_thai) {
        const [result] = await promisePool.execute(
            'UPDATE don_hang SET trang_thai = ?, ngay_cap_nhat = NOW() WHERE id = ?',
            [trang_thai, id]
        );
        return result;
    }

    // Cập nhật trạng thái đơn hàng với nhân viên xử lý
    static async updateStatusWithEmployee(id, trang_thai, nguoi_xu_ly) {
        const [result] = await promisePool.execute(
            'UPDATE don_hang SET trang_thai = ?, nguoi_xu_ly = ?, ngay_xu_ly = NOW() WHERE id = ?',
            [trang_thai, nguoi_xu_ly, id]
        );
        return result;
    }

    // Cập nhật trạng thái đơn hàng với ghi chú nhân viên
    static async updateStatusWithNote(id, trang_thai, ghi_chu_nhan_vien = null, nguoi_xu_ly = null) {
        const [result] = await promisePool.execute(
            'UPDATE don_hang SET trang_thai = ?, ghi_chu_nhan_vien = ?, nguoi_xu_ly = ?, ngay_xu_ly = NOW() WHERE id = ?',
            [trang_thai, ghi_chu_nhan_vien, nguoi_xu_ly, id]
        );
        return result;
    }

    // Lấy chi tiết đơn hàng
    static async getDetails(id_don_hang) {
        const [rows] = await promisePool.execute(`
            SELECT dhct.*, sp.ten_san_pham, kt.ten_kich_thuoc,
                   hsp.duong_dan_hinh, hsp.la_hinh_chinh
            FROM don_hang_chi_tiet dhct
            LEFT JOIN san_pham sp ON dhct.id_san_pham = sp.id
            LEFT JOIN kich_thuoc kt ON dhct.id_kich_thuoc = kt.id
            LEFT JOIN hinh_san_pham hsp ON dhct.id_san_pham = hsp.id_san_pham AND hsp.la_hinh_chinh = 1
            WHERE dhct.id_don_hang = ?
        `, [id_don_hang]);
        return rows;
    }

    // Thêm chi tiết đơn hàng
    static async addDetail(data) {
        const { id_don_hang, id_san_pham, id_kich_thuoc, so_luong, gia } = data;
        const [result] = await promisePool.execute(
            'INSERT INTO don_hang_chi_tiet (id_don_hang, id_san_pham, id_kich_thuoc, so_luong, gia) VALUES (?, ?, ?, ?, ?)',
            [id_don_hang, id_san_pham, id_kich_thuoc, so_luong, gia]
        );
        return result;
    }

    // Đếm đơn hàng theo trạng thái
    static async countByStatus(trang_thai) {
        if (trang_thai === 'all') {
            const [rows] = await promisePool.execute(
                'SELECT COUNT(*) as count FROM don_hang'
            );
            return rows[0].count;
        }
        
        const [rows] = await promisePool.execute(
            'SELECT COUNT(*) as count FROM don_hang WHERE trang_thai = ?',
            [trang_thai]
        );
        return rows[0].count;
    }

    // Tính tổng doanh thu
    static async getTotalRevenue() {
        const [rows] = await promisePool.execute(
            'SELECT SUM(tong_tien) as total FROM don_hang WHERE trang_thai = "da_giao"'
        );
        return rows[0].total || 0;
    }

    // Lấy thống kê đơn hàng theo tháng
    static async getMonthlyStats() {
        const [rows] = await promisePool.execute(`
            SELECT 
                MONTH(ngay_dat) as thang,
                YEAR(ngay_dat) as nam,
                COUNT(*) as so_don_hang,
                SUM(tong_tien) as doanh_thu
            FROM don_hang 
            WHERE trang_thai = 'da_giao'
            GROUP BY YEAR(ngay_dat), MONTH(ngay_dat)
            ORDER BY nam DESC, thang DESC
            LIMIT 12
        `);
        return rows;
    }

    // Đếm số đơn hàng theo tài khoản
    static async countByCustomerId(id_tai_khoan) {
        const [rows] = await promisePool.execute(
            'SELECT COUNT(*) as count FROM don_hang WHERE id_tai_khoan = ?',
            [id_tai_khoan]
        );
        return rows[0].count;
    }

    // Xóa đơn hàng
    static async delete(id) {
        // Xóa chi tiết đơn hàng trước
        await promisePool.execute('DELETE FROM don_hang_chi_tiet WHERE id_don_hang = ?', [id]);
        
        // Xóa đơn hàng
        const [result] = await promisePool.execute('DELETE FROM don_hang WHERE id = ?', [id]);
        return result;
    }

    // Lấy lịch sử trạng thái đơn hàng (có thể mở rộng sau này)
    static async getStatusHistory(id) {
        // Hiện tại chỉ trả về thông tin đơn hàng hiện tại
        // Có thể tạo bảng don_hang_lich_su để theo dõi chi tiết hơn
        const order = await this.findById(id);
        return order ? [{
            trang_thai: order.trang_thai,
            ngay_cap_nhat: order.ngay_cap_nhat || order.ngay_dat,
            ghi_chu: order.ghi_chu_nhan_vien
        }] : [];
    }

    // Thống kê đơn hàng theo trạng thái (cải thiện)
    static async getDetailedStats() {
        const [rows] = await promisePool.execute(`
            SELECT 
                trang_thai as trang_thai_group,
                COUNT(*) as so_luong,
                SUM(tong_tien) as tong_tien,
                AVG(tong_tien) as tien_trung_binh,
                MIN(ngay_dat) as don_hang_cu_nhat,
                MAX(ngay_dat) as don_hang_moi_nhat
            FROM don_hang 
            GROUP BY trang_thai
            ORDER BY 
                CASE trang_thai
                    WHEN 'cho_xac_nhan' THEN 1
                    WHEN 'da_xac_nhan' THEN 2
                    WHEN 'dang_giao' THEN 3
                    WHEN 'da_giao' THEN 4
                    WHEN 'huy' THEN 5
                    ELSE 6
                END
        `);
        return rows;
    }

    // Lấy đơn hàng cần xử lý ưu tiên
    static async getPriorityOrders() {
        const [rows] = await promisePool.execute(`
            SELECT dh.*, tk.ho_ten as ten_khach_hang, tk.email,
                   DATE_FORMAT(dh.ngay_dat, '%d/%m/%Y %H:%i') as ngay_dat_formatted,
                   TIMESTAMPDIFF(HOUR, dh.ngay_dat, NOW()) as gio_cho_xu_ly
            FROM don_hang dh 
            LEFT JOIN tai_khoan tk ON dh.id_tai_khoan = tk.id 
            WHERE dh.trang_thai = 'cho_xac_nhan'
            ORDER BY dh.ngay_dat ASC
            LIMIT 10
        `);
        return rows;
    }

    // Tìm kiếm đơn hàng nâng cao
    static async advancedSearch(filters = {}) {
        const { 
            status, 
            customer_name, 
            phone, 
            email, 
            start_date, 
            end_date, 
            min_amount, 
            max_amount,
            payment_method,
            limit = 20, 
            offset = 0 
        } = filters;

        let whereConditions = [];
        let queryParams = [];

        if (status && status !== 'all') {
            whereConditions.push('dh.trang_thai = ?');
            queryParams.push(status);
        }

        if (customer_name) {
            whereConditions.push('(dh.ho_ten LIKE ? OR tk.ho_ten LIKE ?)');

            const namePattern = `%${customer_name}%`;
            queryParams.push(namePattern, namePattern);
        }

        if (phone) {
            whereConditions.push('dh.so_dien_thoai LIKE ?');
            queryParams.push(`%${phone}%`);
        }

        if (email) {
            whereConditions.push('tk.email LIKE ?');
            queryParams.push(`%${email}%`);
        }

        if (start_date) {
            whereConditions.push('DATE(dh.ngay_dat) >= ?');
            queryParams.push(start_date);
        }

        if (end_date) {
            whereConditions.push('DATE(dh.ngay_dat) <= ?');
            queryParams.push(end_date);
        }

        if (min_amount) {
            whereConditions.push('dh.tong_tien >= ?');
            queryParams.push(min_amount);
        }

        if (max_amount) {
            whereConditions.push('dh.tong_tien <= ?');
            queryParams.push(max_amount);
        }

        if (payment_method) {
            whereConditions.push('dh.phuong_thuc_thanh_toan = ?');
            queryParams.push(payment_method);
        }

        const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

        const [rows] = await promisePool.execute(`
            SELECT dh.*, tk.ho_ten as ten_khach_hang, tk.email,
                   DATE_FORMAT(dh.ngay_dat, '%d/%m/%Y %H:%i') as ngay_dat_formatted
            FROM don_hang dh 
            LEFT JOIN tai_khoan tk ON dh.id_tai_khoan = tk.id 
            ${whereClause}
            ORDER BY dh.ngay_dat DESC
            LIMIT ${limit} OFFSET ${offset}
        `, queryParams);

        return rows;
    }

    // Lấy đơn hàng theo nhân viên xử lý
    static async getByEmployee(nguoi_xu_ly) {
        const [rows] = await promisePool.execute(`
            SELECT dh.*, tk.ho_ten as ten_khach_hang, tk.email,
                   DATE_FORMAT(dh.ngay_dat, '%d/%m/%Y %H:%i') as ngay_dat_formatted,
                   DATE_FORMAT(dh.ngay_xu_ly, '%d/%m/%Y %H:%i') as ngay_xu_ly_formatted
            FROM don_hang dh 
            LEFT JOIN tai_khoan tk ON dh.id_tai_khoan = tk.id 
            WHERE dh.nguoi_xu_ly = ?
            ORDER BY dh.ngay_xu_ly DESC
        `, [nguoi_xu_ly]);
        return rows;
    }

    // Lấy thống kê đơn hàng theo nhân viên
    static async getEmployeeStats(nguoi_xu_ly = null) {
        let query = `
            SELECT 
                nv.ho_ten as ten_nhan_vien,
                dh.nguoi_xu_ly,
                COUNT(*) as so_don_xu_ly,
                SUM(CASE WHEN dh.trang_thai = 'da_giao' THEN dh.tong_tien ELSE 0 END) as doanh_thu,
                COUNT(CASE WHEN dh.trang_thai = 'da_giao' THEN 1 END) as don_thanh_cong,
                COUNT(CASE WHEN dh.trang_thai = 'huy' THEN 1 END) as don_huy,
                AVG(TIMESTAMPDIFF(HOUR, dh.ngay_dat, dh.ngay_xu_ly)) as thoi_gian_xu_ly_trung_binh
            FROM don_hang dh 
            LEFT JOIN tai_khoan nv ON dh.nguoi_xu_ly = nv.id
            WHERE dh.nguoi_xu_ly IS NOT NULL
        `;
        
        const params = [];
        
        if (nguoi_xu_ly) {
            query += ' AND dh.nguoi_xu_ly = ?';
            params.push(nguoi_xu_ly);
        }
        
        query += `
            GROUP BY dh.nguoi_xu_ly
            ORDER BY so_don_xu_ly DESC
        `;
        
        const [rows] = await promisePool.execute(query, params);
        return rows;
    }

    // Lấy đơn hàng chưa xử lý
    static async getUnprocessedOrders() {
        const [rows] = await promisePool.execute(`
            SELECT dh.*, tk.ho_ten as ten_khach_hang, tk.email,
                   DATE_FORMAT(dh.ngay_dat, '%d/%m/%Y %H:%i') as ngay_dat_formatted,
                   TIMESTAMPDIFF(HOUR, dh.ngay_dat, NOW()) as gio_cho_xu_ly
            FROM don_hang dh 
            LEFT JOIN tai_khoan tk ON dh.id_tai_khoan = tk.id 
            WHERE dh.trang_thai = 'cho_xac_nhan' AND dh.nguoi_xu_ly IS NULL
            ORDER BY dh.ngay_dat ASC
        `);
        return rows;
    }

    // Nhận xử lý đơn hàng
    static async assignToEmployee(id, nguoi_xu_ly) {
        const [result] = await promisePool.execute(
            'UPDATE don_hang SET nguoi_xu_ly = ?, ngay_xu_ly = NOW() WHERE id = ? AND nguoi_xu_ly IS NULL',
            [nguoi_xu_ly, id]
        );
        return result;
    }

    // Lấy đơn hàng theo phương thức thanh toán
    static async getByPaymentMethod(phuong_thuc_thanh_toan) {
        const [rows] = await promisePool.execute(`
            SELECT dh.*, tk.ho_ten as ten_khach_hang, tk.email,
                   DATE_FORMAT(dh.ngay_dat, '%d/%m/%Y %H:%i') as ngay_dat_formatted
            FROM don_hang dh 
            LEFT JOIN tai_khoan tk ON dh.id_tai_khoan = tk.id 
            WHERE dh.phuong_thuc_thanh_toan = ?
            ORDER BY dh.ngay_dat DESC
        `, [phuong_thuc_thanh_toan]);
        return rows;
    }

    // Thống kê theo phương thức thanh toán
    static async getPaymentMethodStats() {
        const [rows] = await promisePool.execute(`
            SELECT 
                phuong_thuc_thanh_toan,
                COUNT(*) as so_don_hang,
                SUM(tong_tien) as tong_tien,
                AVG(tong_tien) as tien_trung_binh,
                COUNT(CASE WHEN trang_thai = 'da_giao' THEN 1 END) as don_thanh_cong,
                COUNT(CASE WHEN trang_thai = 'huy' THEN 1 END) as don_huy
            FROM don_hang 
            GROUP BY phuong_thuc_thanh_toan
            ORDER BY so_don_hang DESC
        `);
        return rows;
    }

    // Lấy đơn hàng có phí vận chuyển
    static async getOrdersWithShippingFee() {
        const [rows] = await promisePool.execute(`
            SELECT dh.*, tk.ho_ten as ten_khach_hang,
                   DATE_FORMAT(dh.ngay_dat, '%d/%m/%Y %H:%i') as ngay_dat_formatted,
                   (dh.tong_tien - dh.phi_van_chuyen) as tien_hang
            FROM don_hang dh 
            LEFT JOIN tai_khoan tk ON dh.id_tai_khoan = tk.id 
            WHERE dh.phi_van_chuyen > 0
            ORDER BY dh.phi_van_chuyen DESC
        `);
        return rows;
    }

    // Tính tổng phí vận chuyển
    static async getTotalShippingFee(start_date = null, end_date = null) {
        let query = 'SELECT SUM(phi_van_chuyen) as total FROM don_hang WHERE trang_thai != "huy"';
        const params = [];

        if (start_date) {
            query += ' AND DATE(ngay_dat) >= ?';
            params.push(start_date);
        }

        if (end_date) {
            query += ' AND DATE(ngay_dat) <= ?';
            params.push(end_date);
        }

        const [rows] = await promisePool.execute(query, params);
        return rows[0].total || 0;
    }

    // Lấy đơn hàng theo khoảng thời gian
    static async getOrdersByDateRange(start_date, end_date, trang_thai = null) {
        let query = `
            SELECT dh.*, tk.ho_ten as ten_khach_hang, tk.email,
                   DATE_FORMAT(dh.ngay_dat, '%d/%m/%Y %H:%i') as ngay_dat_formatted,
                   nv.ho_ten as ten_nhan_vien_xu_ly
            FROM don_hang dh 
            LEFT JOIN tai_khoan tk ON dh.id_tai_khoan = tk.id 
            LEFT JOIN tai_khoan nv ON dh.nguoi_xu_ly = nv.id
            WHERE DATE(dh.ngay_dat) BETWEEN ? AND ?
        `;
        
        const params = [start_date, end_date];
        
        if (trang_thai) {
            query += ' AND dh.trang_thai = ?';
            params.push(trang_thai);
        }
        
        query += ' ORDER BY dh.ngay_dat DESC';
        
        const [rows] = await promisePool.execute(query, params);
        return rows;
    }

    // Lấy báo cáo đơn hàng chi tiết
    static async getDetailedReport(filters = {}) {
        const {
            start_date,
            end_date,
            trang_thai,
            nguoi_xu_ly,
            phuong_thuc_thanh_toan
        } = filters;

        let whereConditions = ['1=1'];
        let queryParams = [];

        if (start_date) {
            whereConditions.push('DATE(dh.ngay_dat) >= ?');
            queryParams.push(start_date);
        }

        if (end_date) {
            whereConditions.push('DATE(dh.ngay_dat) <= ?');
            queryParams.push(end_date);
        }

        if (trang_thai) {
            whereConditions.push('dh.trang_thai = ?');
            queryParams.push(trang_thai);
        }

        if (nguoi_xu_ly) {
            whereConditions.push('dh.nguoi_xu_ly = ?');
            queryParams.push(nguoi_xu_ly);
        }

        if (phuong_thuc_thanh_toan) {
            whereConditions.push('dh.phuong_thuc_thanh_toan = ?');
            queryParams.push(phuong_thuc_thanh_toan);
        }

        const whereClause = whereConditions.join(' AND ');

        const [rows] = await promisePool.execute(`
            SELECT 
                COUNT(*) as tong_don_hang,
                SUM(dh.tong_tien) as tong_doanh_thu,
                SUM(dh.phi_van_chuyen) as tong_phi_van_chuyen,
                AVG(dh.tong_tien) as gia_tri_don_hang_trung_binh,
                COUNT(CASE WHEN dh.trang_thai = 'da_giao' THEN 1 END) as don_thanh_cong,
                COUNT(CASE WHEN dh.trang_thai = 'huy' THEN 1 END) as don_huy,
                COUNT(CASE WHEN dh.trang_thai = 'cho_xac_nhan' THEN 1 END) as don_cho_xu_ly,
                COUNT(DISTINCT dh.id_tai_khoan) as so_khach_hang,
                COUNT(DISTINCT dh.nguoi_xu_ly) as so_nhan_vien_xu_ly
            FROM don_hang dh 
            WHERE ${whereClause}
        `, queryParams);

        return rows[0];
    }
}

module.exports = DonHang;
