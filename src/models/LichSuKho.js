const { promisePool } = require('../config/database');

class LichSuKho {
    // Tạo bảng theo cấu trúc CSDL mới
    static async createTableIfNotExists() {
        try {
            await promisePool.execute(`
                CREATE TABLE IF NOT EXISTS lich_su_kho (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    san_pham_id INT NOT NULL,
                    kich_thuoc_id INT NOT NULL,
                    quan_ly_kho_id INT NOT NULL,
                    loai ENUM('nhap', 'xuat') NOT NULL,
                    so_luong INT NOT NULL,
                    ly_do TEXT DEFAULT NULL,
                    ngay_thuc_hien DATETIME DEFAULT CURRENT_TIMESTAMP,
                    INDEX idx_san_pham (san_pham_id),
                    INDEX idx_kich_thuoc (kich_thuoc_id),
                    INDEX idx_quan_ly_kho (quan_ly_kho_id),
                    INDEX idx_loai (loai),
                    INDEX idx_ngay (ngay_thuc_hien),
                    FOREIGN KEY (kich_thuoc_id) REFERENCES kich_thuoc(id),
                    FOREIGN KEY (san_pham_id) REFERENCES san_pham(id),
                    FOREIGN KEY (quan_ly_kho_id) REFERENCES quan_ly_kho(id)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            `);
            console.log('Bảng lich_su_kho đã được tạo hoặc đã tồn tại');
        } catch (error) {
            console.error('Lỗi khi tạo bảng lich_su_kho:', error);
        }
    }

    // Tạo bản ghi lịch sử mới
    static async create(data) {
        try {
            const { 
                san_pham_id, 
                kich_thuoc_id, 
                quan_ly_kho_id, 
                loai, 
                so_luong, 
                ly_do = null 
            } = data;

            const [result] = await promisePool.execute(`
                INSERT INTO lich_su_kho 
                (san_pham_id, kich_thuoc_id, quan_ly_kho_id, loai, so_luong, ly_do) 
                VALUES (?, ?, ?, ?, ?, ?)
            `, [san_pham_id, kich_thuoc_id, quan_ly_kho_id, loai, so_luong, ly_do]);
            
            return result.insertId;
        } catch (error) {
            console.error('Lỗi khi tạo lịch sử kho:', error);
            throw error;
        }
    }

    // Lấy tất cả lịch sử với thông tin chi tiết - SỬA LỖI LIMIT/OFFSET
    static async getAll(limit = 50, offset = 0) {
        try {
            // Đảm bảo limit và offset là số nguyên
            const limitValue = parseInt(limit) || 50;
            const offsetValue = parseInt(offset) || 0;
            
            // Sử dụng template string để tránh lỗi parameter binding
            const sql = `
                SELECT 
                    lsk.*,
                    sp.ten_san_pham,
                    kt.ten_kich_thuoc,
                    dm.ten_danh_muc,
                    qlk.so_luong as ton_kho_hien_tai
                FROM lich_su_kho lsk
                LEFT JOIN san_pham sp ON lsk.san_pham_id = sp.id
                LEFT JOIN kich_thuoc kt ON lsk.kich_thuoc_id = kt.id
                LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
                LEFT JOIN quan_ly_kho qlk ON lsk.quan_ly_kho_id = qlk.id
                ORDER BY lsk.ngay_thuc_hien DESC
                LIMIT ${limitValue} OFFSET ${offsetValue}
            `;
            
            const [rows] = await promisePool.execute(sql);
            return rows;
        } catch (error) {
            console.error('Lỗi khi lấy tất cả lịch sử:', error);
            throw error;
        }
    }

    // Lấy lịch sử theo loại giao dịch - SỬA LỖI LIMIT
    static async getByType(loai, limit = 50) {
        try {
            const limitValue = parseInt(limit) || 50;
            
            const sql = `
                SELECT 
                    lsk.*,
                    sp.ten_san_pham,
                    kt.ten_kich_thuoc,
                    dm.ten_danh_muc,
                    qlk.so_luong as ton_kho_hien_tai
                FROM lich_su_kho lsk
                LEFT JOIN san_pham sp ON lsk.san_pham_id = sp.id
                LEFT JOIN kich_thuoc kt ON lsk.kich_thuoc_id = kt.id
                LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
                LEFT JOIN quan_ly_kho qlk ON lsk.quan_ly_kho_id = qlk.id
                WHERE lsk.loai = ?
                ORDER BY lsk.ngay_thuc_hien DESC
                LIMIT ${limitValue}
            `;
            
            const [rows] = await promisePool.execute(sql, [loai]);
            return rows;
        } catch (error) {
            console.error('Lỗi khi lấy lịch sử theo loại:', error);
            throw error;
        }
    }

    // Lấy lịch sử theo sản phẩm - SỬA LỖI LIMIT
    static async getByProduct(san_pham_id, limit = 50) {
        try {
            const limitValue = parseInt(limit) || 50;
            
            const sql = `
                SELECT 
                    lsk.*,
                    sp.ten_san_pham,
                    kt.ten_kich_thuoc,
                    qlk.so_luong as ton_kho_hien_tai
                FROM lich_su_kho lsk
                LEFT JOIN san_pham sp ON lsk.san_pham_id = sp.id
                LEFT JOIN kich_thuoc kt ON lsk.kich_thuoc_id = kt.id
                LEFT JOIN quan_ly_kho qlk ON lsk.quan_ly_kho_id = qlk.id
                WHERE lsk.san_pham_id = ?
                ORDER BY lsk.ngay_thuc_hien DESC
                LIMIT ${limitValue}
            `;
            
            const [rows] = await promisePool.execute(sql, [san_pham_id]);
            return rows;
        } catch (error) {
            console.error('Lỗi khi lấy lịch sử theo sản phẩm:', error);
            throw error;
        }
    }

    // Lấy lịch sử theo quan_ly_kho ID - SỬA LỖI LIMIT
    static async getByWarehouseId(quan_ly_kho_id, limit = 20) {
        try {
            const limitValue = parseInt(limit) || 20;
            
            const sql = `
                SELECT 
                    lsk.*,
                    sp.ten_san_pham,
                    kt.ten_kich_thuoc,
                    qlk.so_luong as ton_kho_hien_tai
                FROM lich_su_kho lsk
                LEFT JOIN san_pham sp ON lsk.san_pham_id = sp.id
                LEFT JOIN kich_thuoc kt ON lsk.kich_thuoc_id = kt.id
                LEFT JOIN quan_ly_kho qlk ON lsk.quan_ly_kho_id = qlk.id
                WHERE lsk.quan_ly_kho_id = ?
                ORDER BY lsk.ngay_thuc_hien DESC
                LIMIT ${limitValue}
            `;
            
            const [rows] = await promisePool.execute(sql, [quan_ly_kho_id]);
            return rows;
        } catch (error) {
            console.error('Lỗi khi lấy lịch sử theo warehouse ID:', error);
            throw error;
        }
    }

    // Lấy lịch sử theo sản phẩm và kích thước - SỬA LỖI LIMIT
    static async getByProductAndSize(san_pham_id, kich_thuoc_id, limit = 20) {
        try {
            const limitValue = parseInt(limit) || 20;
            
            const sql = `
                SELECT 
                    lsk.*,
                    sp.ten_san_pham,
                    kt.ten_kich_thuoc,
                    qlk.so_luong as ton_kho_hien_tai
                FROM lich_su_kho lsk
                LEFT JOIN san_pham sp ON lsk.san_pham_id = sp.id
                LEFT JOIN kich_thuoc kt ON lsk.kich_thuoc_id = kt.id
                LEFT JOIN quan_ly_kho qlk ON lsk.quan_ly_kho_id = qlk.id
                WHERE lsk.san_pham_id = ? AND lsk.kich_thuoc_id = ?
                ORDER BY lsk.ngay_thuc_hien DESC
                LIMIT ${limitValue}
            `;
            
            const [rows] = await promisePool.execute(sql, [san_pham_id, kich_thuoc_id]);
            return rows;
        } catch (error) {
            console.error('Lỗi khi lấy lịch sử theo sản phẩm và kích thước:', error);
            throw error;
        }
    }

    // Tìm kiếm lịch sử - SỬA LỖI LIMIT
    static async search(keyword, limit = 50) {
        try {
            const limitValue = parseInt(limit) || 50;
            
            const sql = `
                SELECT 
                    lsk.*,
                    sp.ten_san_pham,
                    kt.ten_kich_thuoc,
                    dm.ten_danh_muc,
                    qlk.so_luong as ton_kho_hien_tai
                FROM lich_su_kho lsk
                LEFT JOIN san_pham sp ON lsk.san_pham_id = sp.id
                LEFT JOIN kich_thuoc kt ON lsk.kich_thuoc_id = kt.id
                LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
                LEFT JOIN quan_ly_kho qlk ON lsk.quan_ly_kho_id = qlk.id
                WHERE sp.ten_san_pham LIKE ? 
                   OR lsk.ly_do LIKE ?
                   OR kt.ten_kich_thuoc LIKE ?
                   OR dm.ten_danh_muc LIKE ?
                ORDER BY lsk.ngay_thuc_hien DESC
                LIMIT ${limitValue}
            `;
            
            const [rows] = await promisePool.execute(sql, [`%${keyword}%`, `%${keyword}%`, `%${keyword}%`, `%${keyword}%`]);
            return rows;
        } catch (error) {
            console.error('Lỗi khi tìm kiếm lịch sử:', error);
            throw error;
        }
    }

    // Lấy thống kê giao dịch
    static async getStats() {
        try {
            const [stats] = await promisePool.execute(`
                SELECT 
                    COUNT(*) as tong_giao_dich,
                    SUM(CASE WHEN loai = 'nhap' THEN so_luong ELSE 0 END) as tong_nhap,
                    SUM(CASE WHEN loai = 'xuat' THEN so_luong ELSE 0 END) as tong_xuat,
                    COUNT(CASE WHEN loai = 'nhap' THEN 1 END) as so_lan_nhap,
                    COUNT(CASE WHEN loai = 'xuat' THEN 1 END) as so_lan_xuat,
                    MAX(ngay_thuc_hien) as ngay_giao_dich_cuoi
                FROM lich_su_kho
            `);

            return stats[0];
        } catch (error) {
            console.error('Lỗi khi lấy thống kê:', error);
            throw error;
        }
    }

    // Lấy thống kê theo ngày
    static async getStatsByDate(startDate, endDate) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT 
                    DATE(ngay_thuc_hien) as ngay,
                    loai,
                    COUNT(*) as so_giao_dich,
                    SUM(so_luong) as tong_so_luong
                FROM lich_su_kho
                WHERE DATE(ngay_thuc_hien) BETWEEN ? AND ?
                GROUP BY DATE(ngay_thuc_hien), loai
                ORDER BY ngay DESC, loai
            `, [startDate, endDate]);
            return rows;
        } catch (error) {
            console.error('Lỗi khi lấy thống kê theo ngày:', error);
            throw error;
        }
    }

    // Lấy giao dịch gần đây - SỬA LỖI LIMIT
    static async getRecent(limit = 10) {
        try {
            const limitValue = parseInt(limit) || 10;
            
            const sql = `
                SELECT 
                    lsk.*,
                    sp.ten_san_pham,
                    kt.ten_kich_thuoc
                FROM lich_su_kho lsk
                LEFT JOIN san_pham sp ON lsk.san_pham_id = sp.id
                LEFT JOIN kich_thuoc kt ON lsk.kich_thuoc_id = kt.id
                ORDER BY lsk.ngay_thuc_hien DESC
                LIMIT ${limitValue}
            `;
            
            const [rows] = await promisePool.execute(sql);
            return rows;
        } catch (error) {
            console.error('Lỗi khi lấy giao dịch gần đây:', error);
            throw error;
        }
    }

    // Lấy lịch sử theo khoảng thời gian - SỬA LỖI LIMIT
    static async getByDateRange(startDate, endDate, limit = 100) {
        try {
            const limitValue = parseInt(limit) || 100;
            
            const sql = `
                SELECT 
                    lsk.*,
                    sp.ten_san_pham,
                    kt.ten_kich_thuoc,
                    dm.ten_danh_muc,
                    qlk.so_luong as ton_kho_hien_tai
                FROM lich_su_kho lsk
                LEFT JOIN san_pham sp ON lsk.san_pham_id = sp.id
                LEFT JOIN kich_thuoc kt ON lsk.kich_thuoc_id = kt.id
                LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
                LEFT JOIN quan_ly_kho qlk ON lsk.quan_ly_kho_id = qlk.id
                WHERE DATE(lsk.ngay_thuc_hien) BETWEEN ? AND ?
                ORDER BY lsk.ngay_thuc_hien DESC
                LIMIT ${limitValue}
            `;
            
            const [rows] = await promisePool.execute(sql, [startDate, endDate]);
            return rows;
        } catch (error) {
            console.error('Lỗi khi lấy lịch sử theo khoảng thời gian:', error);
            throw error;
        }
    }

    // Xóa lịch sử cũ (giữ lại N bản ghi gần nhất) - SỬA LỖI LIMIT
    static async cleanOldRecords(keepLatest = 1000) {
        try {
            const keepLatestValue = parseInt(keepLatest) || 1000;
            
            const sql = `
                DELETE FROM lich_su_kho 
                WHERE id NOT IN (
                    SELECT id FROM (
                        SELECT id FROM lich_su_kho 
                        ORDER BY ngay_thuc_hien DESC 
                        LIMIT ${keepLatestValue}
                    ) as latest_records
                )
            `;
            
            const [result] = await promisePool.execute(sql);
            return result.affectedRows;
        } catch (error) {
            console.error('Lỗi khi xóa lịch sử cũ:', error);
            throw error;
        }
    }

    // Đếm tổng số bản ghi
    static async count() {
        try {
            const [rows] = await promisePool.execute('SELECT COUNT(*) as total FROM lich_su_kho');
            return rows[0].total;
        } catch (error) {
            console.error('Lỗi khi đếm tổng số bản ghi:', error);
            throw error;
        }
    }

    // Tìm bản ghi theo ID
    static async findById(id) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT 
                    lsk.*,
                    sp.ten_san_pham,
                    kt.ten_kich_thuoc,
                    dm.ten_danh_muc,
                    qlk.so_luong as ton_kho_hien_tai
                FROM lich_su_kho lsk
                LEFT JOIN san_pham sp ON lsk.san_pham_id = sp.id
                LEFT JOIN kich_thuoc kt ON lsk.kich_thuoc_id = kt.id
                LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
                LEFT JOIN quan_ly_kho qlk ON lsk.quan_ly_kho_id = qlk.id
                WHERE lsk.id = ?
            `, [id]);
            
            return rows.length > 0 ? rows[0] : null;
        } catch (error) {
            console.error('Lỗi khi tìm bản ghi theo ID:', error);
            throw error;
        }
    }

    // Xóa bản ghi theo ID
    static async deleteById(id) {
        try {
            const [result] = await promisePool.execute('DELETE FROM lich_su_kho WHERE id = ?', [id]);
            return result.affectedRows > 0;
        } catch (error) {
            console.error('Lỗi khi xóa bản ghi:', error);
            throw error;
        }
    }
}

// Tự động tạo bảng khi import model
LichSuKho.createTableIfNotExists();

module.exports = LichSuKho;