const { promisePool } = require('../config/database');

class SanPham {
    // Lấy tất cả sản phẩm với thông tin danh mục
    static async getAll() {
        const [rows] = await promisePool.execute(`
            SELECT sp.*, dm.ten_danh_muc 
            FROM san_pham sp 
            LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id 
            ORDER BY sp.ngay_tao DESC
        `);
        return rows;
    }

    // Lấy sản phẩm theo ID
    static async findById(id) {
        try {
            const [rows] = await promisePool.execute(
                'SELECT * FROM san_pham WHERE id = ?',
                [id]
            );
            return rows[0] || null;
        } catch (error) {
            console.error('Lỗi khi lấy sản phẩm:', error);
            throw error;
        }
    }

    // Lấy sản phẩm theo danh mục
    static async getByCategory(id_danh_muc) {
        const [rows] = await promisePool.execute(`
            SELECT sp.*, dm.ten_danh_muc 
            FROM san_pham sp 
            LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id 
            WHERE sp.id_danh_muc = ?
            ORDER BY sp.ngay_tao DESC
        `, [id_danh_muc]);
        return rows;
    }

    // Tạo sản phẩm mới
    static async create(data) {
        const { ten_san_pham, id_danh_muc, mo_ta, gia } = data;
        const [result] = await promisePool.execute(
            'INSERT INTO san_pham (ten_san_pham, id_danh_muc, mo_ta, gia) VALUES (?, ?, ?, ?)',
            [ten_san_pham, id_danh_muc, mo_ta, gia]
        );
        return result;
    }

    // Cập nhật sản phẩm
    static async update(id, data) {
        const { ten_san_pham, id_danh_muc, mo_ta, gia } = data;
        const [result] = await promisePool.execute(
            'UPDATE san_pham SET ten_san_pham = ?, id_danh_muc = ?, mo_ta = ?, gia = ? WHERE id = ?',
            [ten_san_pham, id_danh_muc, mo_ta, gia, id]
        );
        return result;
    }

    // Xóa sản phẩm
    static async delete(id) {
        const [result] = await promisePool.execute(
            'DELETE FROM san_pham WHERE id = ?',
            [id]
        );
        return result;
    }

    // Tìm kiếm sản phẩm
    static async search(keyword) {
        const [rows] = await promisePool.execute(`
            SELECT sp.*, dm.ten_danh_muc 
            FROM san_pham sp 
            LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id 
            WHERE sp.ten_san_pham LIKE ? OR sp.mo_ta LIKE ?
            ORDER BY sp.ngay_tao DESC
        `, [`%${keyword}%`, `%${keyword}%`]);
        return rows;
    }

    // Lấy kích thước của sản phẩm
    static async getSizes(id_san_pham) {
        const [rows] = await promisePool.execute(`
            SELECT kt.* FROM kich_thuoc kt
            INNER JOIN san_pham_kich_thuoc spkt ON kt.id = spkt.id_kich_thuoc
            WHERE spkt.id_san_pham = ?
        `, [id_san_pham]);
        return rows;
    }

    // Thêm kích thước cho sản phẩm
    static async addSize(id_san_pham, id_kich_thuoc) {
        const [result] = await promisePool.execute(
            'INSERT INTO san_pham_kich_thuoc (id_san_pham, id_kich_thuoc) VALUES (?, ?)',
            [id_san_pham, id_kich_thuoc]
        );
        return result;
    }

    // Xóa kích thước của sản phẩm
    static async removeSize(id_san_pham, id_kich_thuoc) {
        const [result] = await promisePool.execute(
            'DELETE FROM san_pham_kich_thuoc WHERE id_san_pham = ? AND id_kich_thuoc = ?',
            [id_san_pham, id_kich_thuoc]
        );
        return result;
    }

    // Đếm tổng số sản phẩm
    static async count() {
        const [rows] = await promisePool.execute('SELECT COUNT(*) as count FROM san_pham');
        return rows[0].count;
    }

    // Lấy sản phẩm có khuyến mãi
    static async getWithPromotions() {
        const [rows] = await promisePool.execute(`
            SELECT sp.*, dm.ten_danh_muc, km.ten_khuyen_mai, km.phan_tram_giam
            FROM san_pham sp 
            LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
            LEFT JOIN khuyen_mai_san_pham kmsp ON sp.id = kmsp.id_san_pham
            LEFT JOIN khuyen_mai km ON kmsp.id_khuyen_mai = km.id
            WHERE km.ngay_bat_dau <= CURDATE() AND km.ngay_ket_thuc >= CURDATE()
            ORDER BY sp.ngay_tao DESC
        `);
        return rows;
    }

    // Lấy sản phẩm với hình ảnh
    static async getAllWithImages() {
        const [rows] = await promisePool.execute(`
            SELECT 
                sp.*, 
                dm.ten_danh_muc
            FROM san_pham sp 
            LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id 
            ORDER BY sp.ngay_tao DESC
        `);
        
        // Lấy hình ảnh cho từng sản phẩm qua model HinhSanPham
        const HinhSanPham = require('./HinhSanPham');
        for (let product of rows) {
            const images = await HinhSanPham.layHinhTheoSanPham(product.id);
            
            product.hinh_anh = images;
            product.hinh_chinh = images.find(img => img.la_hinh_chinh === 1)?.duong_dan_hinh || images[0]?.duong_dan_hinh;
        }
        
        return rows;
    }

    // Lấy sản phẩm theo ID với hình ảnh
    static async findByIdWithImages(id) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT 
                    sp.*,
                    dm.ten_danh_muc,
                    (SELECT hsp.duong_dan_hinh 
                     FROM hinh_san_pham hsp 
                     WHERE hsp.id_san_pham = sp.id 
                     AND hsp.la_hinh_chinh = 1 
                     LIMIT 1) as hinh_chinh,
                    (SELECT COUNT(*) 
                     FROM hinh_san_pham hsp2 
                     WHERE hsp2.id_san_pham = sp.id) as so_luong_hinh
                FROM san_pham sp
                LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
                WHERE sp.id = ?
            `, [id]);

            return rows[0] || null;
        } catch (error) {
            console.error('Lỗi khi lấy sản phẩm với hình ảnh:', error);
            throw error;
        }
    }

    // Lấy sản phẩm theo danh mục với hình ảnh
    static async getByCategoryWithImages(id_danh_muc) {
        const [rows] = await promisePool.execute(`
            SELECT 
                sp.*, 
                dm.ten_danh_muc
            FROM san_pham sp 
            LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id 
            WHERE sp.id_danh_muc = ?
            ORDER BY sp.ngay_tao DESC
        `, [id_danh_muc]);
        
        // Lấy hình ảnh cho từng sản phẩm qua model HinhSanPham
        const HinhSanPham = require('./HinhSanPham');
        for (let product of rows) {
            const images = await HinhSanPham.layHinhTheoSanPham(product.id);
            
            product.hinh_anh = images;
            product.hinh_chinh = images.find(img => img.la_hinh_chinh === 1)?.duong_dan_hinh || images[0]?.duong_dan_hinh;
        }
        
        return rows;
    }

    // Tìm kiếm sản phẩm với hình ảnh
    static async searchWithImages(keyword) {
        const [rows] = await promisePool.execute(`
            SELECT 
                sp.*, 
                dm.ten_danh_muc
            FROM san_pham sp 
            LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id 
            WHERE sp.ten_san_pham LIKE ? OR sp.mo_ta LIKE ?
            ORDER BY sp.ngay_tao DESC
        `, [`%${keyword}%`, `%${keyword}%`]);
        
        // Lấy hình ảnh cho từng sản phẩm qua model HinhSanPham
        const HinhSanPham = require('./HinhSanPham');
        for (let product of rows) {
            const images = await HinhSanPham.layHinhTheoSanPham(product.id);
            
            product.hinh_anh = images;
            product.hinh_chinh = images.find(img => img.la_hinh_chinh === 1)?.duong_dan_hinh || images[0]?.duong_dan_hinh;
        }
        
        return rows;
    }

    // Lấy sản phẩm có khuyến mãi với hình ảnh
    static async getWithPromotionsAndImages() {
        const [rows] = await promisePool.execute(`
            SELECT 
                sp.*, 
                dm.ten_danh_muc, 
                km.ten_khuyen_mai, 
                km.phan_tram_giam,
                COUNT(hsp.id) as so_luong_hinh,
                MAX(CASE WHEN hsp.la_hinh_chinh = 1 THEN hsp.duong_dan_hinh END) as hinh_chinh
            FROM san_pham sp 
            LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
            LEFT JOIN khuyen_mai_san_pham kmsp ON sp.id = kmsp.id_san_pham
            LEFT JOIN khuyen_mai km ON kmsp.id_khuyen_mai = km.id
            LEFT JOIN hinh_san_pham hsp ON sp.id = hsp.id_san_pham
            WHERE km.ngay_bat_dau <= CURDATE() AND km.ngay_ket_thuc >= CURDATE()
            GROUP BY sp.id
            ORDER BY sp.ngay_tao DESC
        `);
        return rows;
    }

    // Xóa sản phẩm (kèm xóa hình ảnh)
    static async deleteWithImages(id) {
        try {
            // Import HinhSanPham để xóa hình ảnh
            const HinhSanPham = require('./HinhSanPham');
            
            // Xóa tất cả hình ảnh của sản phẩm
            await HinhSanPham.xoaTatCaHinhCuaSanPham(id, true);
            
            // Xóa sản phẩm
            const [result] = await promisePool.execute(
                'DELETE FROM san_pham WHERE id = ?',
                [id]
            );
            
            return result;
        } catch (error) {
            throw error;
        }
    }

    // Lấy sản phẩm không có hình ảnh
    static async getProductsWithoutImages(limit = 50) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT 
                    sp.*,
                    dm.ten_danh_muc
                FROM san_pham sp
                LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
                LEFT JOIN hinh_san_pham hsp ON sp.id = hsp.id_san_pham
                WHERE hsp.id IS NULL
                ORDER BY sp.ngay_tao DESC
                LIMIT ?
            `, [limit]);

            return rows;
        } catch (error) {
            console.error('Lỗi khi lấy sản phẩm chưa có hình ảnh:', error);
            throw error;
        }
    }

    // Lấy danh sách sản phẩm kèm hình ảnh chính - SỬA CHO ADMIN
    static async getAllWithImages(limit = 20, offset = 0) {
        try {
            // ĐẢM BẢO CÓ ĐỦ THAM SỐ
            const [rows] = await promisePool.execute(`
                SELECT 
                    sp.*,
                    dm.ten_danh_muc,
                    (SELECT hsp.duong_dan_hinh 
                     FROM hinh_san_pham hsp 
                     WHERE hsp.id_san_pham = sp.id 
                     AND hsp.la_hinh_chinh = 1 
                     LIMIT 1) as hinh_chinh,
                    (SELECT COUNT(*) 
                     FROM hinh_san_pham hsp2 
                     WHERE hsp2.id_san_pham = sp.id) as so_luong_hinh
                FROM san_pham sp
                LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
                ORDER BY sp.ngay_tao DESC
                LIMIT ? OFFSET ?
            `, [parseInt(limit), parseInt(offset)]); // SỬA: Đảm bảo là số nguyên

            return rows;
        } catch (error) {
            console.error('Lỗi khi lấy danh sách sản phẩm với hình ảnh:', error);
            throw error;
        }
    }

    // Tìm kiếm sản phẩm kèm hình ảnh
    static async searchWithImages(keyword, limit = 20, offset = 0) {
        try {
            const searchTerm = `%${keyword}%`;
            const [rows] = await promisePool.execute(`
                SELECT 
                    sp.*,
                    dm.ten_danh_muc,
                    (SELECT hsp.duong_dan_hinh 
                     FROM hinh_san_pham hsp 
                     WHERE hsp.id_san_pham = sp.id 
                     AND hsp.la_hinh_chinh = 1 
                     LIMIT 1) as hinh_chinh,
                    (SELECT COUNT(*) 
                     FROM hinh_san_pham hsp2 
                     WHERE hsp2.id_san_pham = sp.id) as so_luong_hinh
                FROM san_pham sp
                LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
                WHERE sp.ten_san_pham LIKE ? 
                OR sp.mo_ta LIKE ?
                OR dm.ten_danh_muc LIKE ?
                ORDER BY sp.ngay_tao DESC
                LIMIT ? OFFSET ?
            `, [searchTerm, searchTerm, searchTerm, parseInt(limit), parseInt(offset)]); // SỬA: Đảm bảo đủ tham số

            return rows;
        } catch (error) {
            console.error('Lỗi khi tìm kiếm sản phẩm với hình ảnh:', error);
            throw error;
        }
    }

    // Các method khác...
}

module.exports = SanPham;
