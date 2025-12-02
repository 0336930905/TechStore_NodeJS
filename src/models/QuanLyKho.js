const { promisePool } = require('../config/database');
const LichSuKho = require('./LichSuKho');

class QuanLyKho {
    // Lấy tất cả thông tin kho
    static async getAll() {
        const [rows] = await promisePool.execute(`
            SELECT qlk.*, sp.ten_san_pham, kt.ten_kich_thuoc, dm.ten_danh_muc
            FROM quan_ly_kho qlk
            LEFT JOIN san_pham sp ON qlk.id_san_pham = sp.id
            LEFT JOIN kich_thuoc kt ON qlk.id_kich_thuoc = kt.id
            LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
            ORDER BY sp.ten_san_pham, kt.ten_kich_thuoc
        `);
        return rows;
    }

    // Lấy thông tin kho theo ID
    static async findById(id) {
        const [rows] = await promisePool.execute(`
            SELECT qlk.*, sp.ten_san_pham, kt.ten_kich_thuoc, dm.ten_danh_muc
            FROM quan_ly_kho qlk
            LEFT JOIN san_pham sp ON qlk.id_san_pham = sp.id
            LEFT JOIN kich_thuoc kt ON qlk.id_kich_thuoc = kt.id
            LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
            WHERE qlk.id = ?
        `, [id]);
        return rows[0];
    }

    // Lấy thông tin kho theo sản phẩm và kích thước
    static async findByProductAndSize(id_san_pham, id_kich_thuoc) {
        const [rows] = await promisePool.execute(`
            SELECT qlk.*, sp.ten_san_pham, kt.ten_kich_thuoc
            FROM quan_ly_kho qlk
            LEFT JOIN san_pham sp ON qlk.id_san_pham = sp.id
            LEFT JOIN kich_thuoc kt ON qlk.id_kich_thuoc = kt.id
            WHERE qlk.id_san_pham = ? AND qlk.id_kich_thuoc = ?
        `, [id_san_pham, id_kich_thuoc]);
        return rows[0];
    }

    // Lấy thông tin kho theo sản phẩm
    static async getByProduct(id_san_pham) {
        const [rows] = await promisePool.execute(`
            SELECT qlk.*, sp.ten_san_pham, kt.ten_kich_thuoc
            FROM quan_ly_kho qlk
            LEFT JOIN san_pham sp ON qlk.id_san_pham = sp.id
            LEFT JOIN kich_thuoc kt ON qlk.id_kich_thuoc = kt.id
            WHERE qlk.id_san_pham = ?
            ORDER BY kt.ten_kich_thuoc
        `, [id_san_pham]);
        return rows;
    }

    // Lấy sản phẩm sắp hết hàng
    static async getLowStock(limit = 10) {
        // Đảm bảo limit là số nguyên hợp lệ
        let limitValue = parseInt(limit);
        if (isNaN(limitValue) || limitValue <= 0) {
            limitValue = 10;
        }
        if (limitValue > 1000) {
            limitValue = 1000;
        }
        
        try {
            // Sử dụng template string để tránh lỗi parameter binding với LIMIT
            const sql = `
                SELECT qlk.*, sp.ten_san_pham, kt.ten_kich_thuoc, dm.ten_danh_muc
                FROM quan_ly_kho qlk
                LEFT JOIN san_pham sp ON qlk.id_san_pham = sp.id
                LEFT JOIN kich_thuoc kt ON qlk.id_kich_thuoc = kt.id
                LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
                WHERE qlk.so_luong <= 10
                ORDER BY qlk.so_luong ASC
                LIMIT ${limitValue}
            `;
            
            const [rows] = await promisePool.execute(sql);
            return rows;
        } catch (error) {
            console.error('SQL Error in getLowStock:', error.message);
            throw error;
        }
    }

    // Tạo mới thông tin kho
    static async create(data) {
        const { id_san_pham, id_kich_thuoc, so_luong } = data;
        
        // Kiểm tra đã tồn tại chưa
        const existing = await this.findByProductAndSize(id_san_pham, id_kich_thuoc);
        if (existing) {
            throw new Error('Thông tin kho cho sản phẩm và kích thước này đã tồn tại');
        }

        const [result] = await promisePool.execute(
            'INSERT INTO quan_ly_kho (id_san_pham, id_kich_thuoc, so_luong) VALUES (?, ?, ?)',
            [id_san_pham, id_kich_thuoc, so_luong || 0]
        );
        return result;
    }

    // Cập nhật số lượng tồn kho
    static async updateStock(id, so_luong) {
        const [result] = await promisePool.execute(
            'UPDATE quan_ly_kho SET so_luong = ? WHERE id = ?',
            [so_luong, id]
        );
        return result;
    }

    // Cập nhật số lượng theo sản phẩm và kích thước
    static async updateStockByProductAndSize(id_san_pham, id_kich_thuoc, so_luong) {
        const [result] = await promisePool.execute(
            'UPDATE quan_ly_kho SET so_luong = ? WHERE id_san_pham = ? AND id_kich_thuoc = ?',
            [so_luong, id_san_pham, id_kich_thuoc]
        );
        return result;
    }

    // Tăng số lượng tồn kho
    static async increaseStock(id_san_pham, id_kich_thuoc, so_luong) {
        const existing = await this.findByProductAndSize(id_san_pham, id_kich_thuoc);
        
        if (existing) {
            const [result] = await promisePool.execute(
                'UPDATE quan_ly_kho SET so_luong = so_luong + ? WHERE id_san_pham = ? AND id_kich_thuoc = ?',
                [so_luong, id_san_pham, id_kich_thuoc]
            );
            return result;
        } else {
            // Tạo mới nếu chưa tồn tại
            return await this.create({ id_san_pham, id_kich_thuoc, so_luong });
        }
    }

    // Giảm số lượng tồn kho
    static async decreaseStock(id_san_pham, id_kich_thuoc, so_luong) {
        // Kiểm tra tồn kho hiện tại
        const current = await this.findByProductAndSize(id_san_pham, id_kich_thuoc);
        
        if (!current) {
            throw new Error('Không tìm thấy thông tin kho');
        }

        if (current.so_luong < so_luong) {
            throw new Error('Số lượng tồn kho không đủ');
        }

        const [result] = await promisePool.execute(
            'UPDATE quan_ly_kho SET so_luong = so_luong - ? WHERE id_san_pham = ? AND id_kich_thuoc = ?',
            [so_luong, id_san_pham, id_kich_thuoc]
        );
        return result;
    }

    // Kiểm tra tồn kho
    static async checkStock(id_san_pham, id_kich_thuoc, so_luong_can) {
        const stock = await this.findByProductAndSize(id_san_pham, id_kich_thuoc);
        
        if (!stock) {
            return { available: false, currentStock: 0, message: 'Sản phẩm không tồn tại trong kho' };
        }

        const available = stock.so_luong >= so_luong_can;
        return {
            available,
            currentStock: stock.so_luong,
            message: available ? 'Đủ hàng' : `Chỉ còn ${stock.so_luong} sản phẩm`
        };
    }

    // Xóa thông tin kho
    static async delete(id) {
        const [result] = await promisePool.execute(
            'DELETE FROM quan_ly_kho WHERE id = ?',
            [id]
        );
        return result;
    }

    // Xóa tất cả thông tin kho của sản phẩm
    static async deleteByProduct(id_san_pham) {
        const [result] = await promisePool.execute(
            'DELETE FROM quan_ly_kho WHERE id_san_pham = ?',
            [id_san_pham]
        );
        return result;
    }

    // Thống kê tổng tồn kho
    static async getTotalStock() {
        const [rows] = await promisePool.execute(
            'SELECT SUM(so_luong) as total FROM quan_ly_kho'
        );
        return rows[0].total || 0;
    }

    // Thống kê tồn kho theo danh mục
    static async getStockByCategory() {
        const [rows] = await promisePool.execute(`
            SELECT dm.ten_danh_muc, SUM(qlk.so_luong) as tong_ton_kho
            FROM quan_ly_kho qlk
            LEFT JOIN san_pham sp ON qlk.id_san_pham = sp.id
            LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
            GROUP BY dm.id, dm.ten_danh_muc
            ORDER BY tong_ton_kho DESC
        `);
        return rows;
    }

    // Tăng số lượng tồn kho với ghi lịch sử (cập nhật theo cấu trúc mới)
    static async increaseStock(id_san_pham, id_kich_thuoc, so_luong, ly_do = 'Nhập kho') {
        try {
            const existing = await this.findByProductAndSize(id_san_pham, id_kich_thuoc);
            let quan_ly_kho_id;
            
            if (existing) {
                // Cập nhật số lượng
                await promisePool.execute(
                    'UPDATE quan_ly_kho SET so_luong = so_luong + ? WHERE id_san_pham = ? AND id_kich_thuoc = ?',
                    [so_luong, id_san_pham, id_kich_thuoc]
                );
                quan_ly_kho_id = existing.id;
            } else {
                // Tạo mới
                const [result] = await promisePool.execute(
                    'INSERT INTO quan_ly_kho (id_san_pham, id_kich_thuoc, so_luong) VALUES (?, ?, ?)',
                    [id_san_pham, id_kich_thuoc, so_luong]
                );
                quan_ly_kho_id = result.insertId;
            }

            // Ghi lịch sử với cấu trúc mới
            await LichSuKho.create({
                san_pham_id: id_san_pham,
                kich_thuoc_id: id_kich_thuoc,
                quan_ly_kho_id: quan_ly_kho_id,
                loai: 'nhap',
                so_luong,
                ly_do
            });

            return quan_ly_kho_id;
        } catch (error) {
            console.error('Lỗi khi nhập kho:', error);
            throw error;
        }
    }

    // Giảm số lượng tồn kho với ghi lịch sử (cập nhật theo cấu trúc mới)
    static async decreaseStock(id_san_pham, id_kich_thuoc, so_luong, ly_do = 'Xuất kho') {
        try {
            const current = await this.findByProductAndSize(id_san_pham, id_kich_thuoc);
            
            if (!current) {
                throw new Error('Không tìm thấy thông tin kho');
            }

            if (current.so_luong < so_luong) {
                throw new Error(`Số lượng tồn kho không đủ. Hiện có: ${current.so_luong}, cần: ${so_luong}`);
            }

            // Cập nhật số lượng
            await promisePool.execute(
                'UPDATE quan_ly_kho SET so_luong = so_luong - ? WHERE id_san_pham = ? AND id_kich_thuoc = ?',
                [so_luong, id_san_pham, id_kich_thuoc]
            );

            // Ghi lịch sử với cấu trúc mới
            await LichSuKho.create({
                san_pham_id: id_san_pham,
                kich_thuoc_id: id_kich_thuoc,
                quan_ly_kho_id: current.id,
                loai: 'xuat',
                so_luong,
                ly_do
            });

            return current.id;
        } catch (error) {
            console.error('Lỗi khi xuất kho:', error);
            throw error;
        }
    }

    // Nhập kho hàng loạt với ghi lịch sử
    static async importStock(data, id_tai_khoan = null) {
        const connection = await promisePool.getConnection();
        
        try {
            await connection.beginTransaction();
            
            for (const item of data) {
                const { id_san_pham, id_kich_thuoc, so_luong } = item;
                await this.increaseStock(id_san_pham, id_kich_thuoc, so_luong, id_tai_khoan, 'Nhập kho hàng loạt');
            }
            
            await connection.commit();
            return { success: true, message: 'Nhập kho thành công' };
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    // Xuất kho hàng loạt với ghi lịch sử
    static async exportStock(data, id_tai_khoan = null, id_don_hang = null) {
        const connection = await promisePool.getConnection();
        
        try {
            await connection.beginTransaction();
            
            for (const item of data) {
                const { id_san_pham, id_kich_thuoc, so_luong } = item;
                await this.decreaseStock(id_san_pham, id_kich_thuoc, so_luong, id_tai_khoan, 'Xuất kho hàng loạt', id_don_hang);
            }
            
            await connection.commit();
            return { success: true, message: 'Xuất kho thành công' };
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }
}

module.exports = QuanLyKho;
