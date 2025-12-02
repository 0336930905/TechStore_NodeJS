const { promisePool } = require('../config/database');
const fs = require('fs').promises;
const path = require('path');

class HinhSanPham {
    constructor(id_san_pham, duong_dan_hinh, ten_file, la_hinh_chinh = 0, thu_tu = 0, mo_ta = null) {
        this.id_san_pham = id_san_pham;
        this.duong_dan_hinh = duong_dan_hinh;
        this.ten_file = ten_file;
        this.la_hinh_chinh = la_hinh_chinh;
        this.thu_tu = thu_tu;
        this.mo_ta = mo_ta;
    }

    // Tạo bảng nếu chưa tồn tại
    static async createTableIfNotExists() {
        try {
            await promisePool.execute(`
                CREATE TABLE IF NOT EXISTS hinh_san_pham (
                    id INT PRIMARY KEY AUTO_INCREMENT,
                    id_san_pham INT NOT NULL,
                    duong_dan_hinh VARCHAR(500) NOT NULL,
                    ten_file VARCHAR(255) NOT NULL,
                    la_hinh_chinh TINYINT DEFAULT 0 COMMENT '1: hình chính, 0: hình phụ',
                    thu_tu INT DEFAULT 0 COMMENT 'Thứ tự hiển thị',
                    mo_ta VARCHAR(255) DEFAULT NULL,
                    kich_thuoc_file INT DEFAULT NULL COMMENT 'Kích thước file tính bằng byte',
                    dinh_dang VARCHAR(10) DEFAULT NULL COMMENT 'jpg, png, webp, etc.',
                    ngay_tao TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    ngay_cap_nhat TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    INDEX idx_san_pham (id_san_pham),
                    INDEX idx_hinh_chinh (la_hinh_chinh),
                    INDEX idx_thu_tu (thu_tu)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            `);
            console.log('Bảng hinh_san_pham đã được tạo hoặc đã tồn tại');
        } catch (error) {
            console.error('Lỗi khi tạo bảng hinh_san_pham:', error);
        }
    }

    // Thêm hình ảnh mới
    static async themHinhAnh(data) {
        try {
            const { id_san_pham, duong_dan_hinh, ten_file, la_hinh_chinh = 0, thu_tu = 0, mo_ta = null, kich_thuoc_file = null, dinh_dang = null } = data;
            
            // Nếu đây là hình chính, set tất cả hình khác thành không phải hình chính
            if (la_hinh_chinh) {
                await this.boHinhChinh(id_san_pham);
            }

            const [result] = await promisePool.execute(
                `INSERT INTO hinh_san_pham (id_san_pham, duong_dan_hinh, ten_file, la_hinh_chinh, thu_tu, mo_ta, kich_thuoc_file, dinh_dang) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [id_san_pham, duong_dan_hinh, ten_file, la_hinh_chinh, thu_tu, mo_ta, kich_thuoc_file, dinh_dang]
            );
            
            return result.insertId;
        } catch (error) {
            throw error;
        }
    }

    // Lấy tất cả hình ảnh của sản phẩm
    static async layHinhTheoSanPham(id_san_pham) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT * FROM hinh_san_pham 
                WHERE id_san_pham = ? 
                ORDER BY la_hinh_chinh DESC, thu_tu ASC, ngay_tao ASC
            `, [id_san_pham]);
            return rows;
        } catch (error) {
            throw error;
        }
    }

    // Lấy hình chính của sản phẩm
    static async layHinhChinh(id_san_pham) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT * FROM hinh_san_pham 
                WHERE id_san_pham = ? AND la_hinh_chinh = 1 
                LIMIT 1
            `, [id_san_pham]);
            return rows[0];
        } catch (error) {
            throw error;
        }
    }

    // Lấy hình phụ của sản phẩm
    static async layHinhPhu(id_san_pham, limit = null) {
        try {
            let query = `
                SELECT * FROM hinh_san_pham 
                WHERE id_san_pham = ? AND la_hinh_chinh = 0 
                ORDER BY thu_tu ASC, ngay_tao ASC
            `;
            
            const params = [id_san_pham];
            
            if (limit) {
                const limitValue = Math.max(1, Math.min(parseInt(limit) || 10, 50));
                query += ` LIMIT ${limitValue}`;
            }

            const [rows] = await promisePool.execute(query, params);
            return rows;
        } catch (error) {
            throw error;
        }
    }

    // Lấy hình ảnh theo ID
    static async layHinhTheoId(id) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT hsp.*, sp.ten_san_pham 
                FROM hinh_san_pham hsp
                LEFT JOIN san_pham sp ON hsp.id_san_pham = sp.id
                WHERE hsp.id = ?
            `, [id]);
            return rows[0];
        } catch (error) {
            throw error;
        }
    }

    // Cập nhật thông tin hình ảnh
    static async capNhatHinhAnh(id, data) {
        try {
            const { la_hinh_chinh, thu_tu, mo_ta } = data;
            
            // Nếu set làm hình chính, bỏ hình chính cũ
            if (la_hinh_chinh) {
                const hinhHienTai = await this.layHinhTheoId(id);
                if (hinhHienTai) {
                    await this.boHinhChinh(hinhHienTai.id_san_pham);
                }
            }

            const [result] = await promisePool.execute(`
                UPDATE hinh_san_pham 
                SET la_hinh_chinh = ?, thu_tu = ?, mo_ta = ?, ngay_cap_nhat = CURRENT_TIMESTAMP
                WHERE id = ?
            `, [la_hinh_chinh, thu_tu, mo_ta, id]);
            
            return result.affectedRows > 0;
        } catch (error) {
            throw error;
        }
    }

    // Đặt hình làm hình chính
    static async datHinhChinh(id) {
        try {
            const hinhAnh = await this.layHinhTheoId(id);
            if (!hinhAnh) {
                throw new Error('Không tìm thấy hình ảnh');
            }

            // Bỏ hình chính cũ
            await this.boHinhChinh(hinhAnh.id_san_pham);

            // Đặt hình này làm hình chính
            const [result] = await promisePool.execute(`
                UPDATE hinh_san_pham 
                SET la_hinh_chinh = 1, ngay_cap_nhat = CURRENT_TIMESTAMP
                WHERE id = ?
            `, [id]);
            
            return result.affectedRows > 0;
        } catch (error) {
            throw error;
        }
    }

    // Bỏ hình chính của sản phẩm
    static async boHinhChinh(id_san_pham) {
        try {
            const [result] = await promisePool.execute(`
                UPDATE hinh_san_pham 
                SET la_hinh_chinh = 0, ngay_cap_nhat = CURRENT_TIMESTAMP
                WHERE id_san_pham = ? AND la_hinh_chinh = 1
            `, [id_san_pham]);
            
            return result.affectedRows;
        } catch (error) {
            throw error;
        }
    }

    // Cập nhật thứ tự hiển thị
    static async capNhatThuTu(id, thu_tu_moi) {
        try {
            const [result] = await promisePool.execute(`
                UPDATE hinh_san_pham 
                SET thu_tu = ?, ngay_cap_nhat = CURRENT_TIMESTAMP
                WHERE id = ?
            `, [thu_tu_moi, id]);
            
            return result.affectedRows > 0;
        } catch (error) {
            throw error;
        }
    }

    // Xóa hình ảnh
    static async xoaHinhAnh(id, xoa_file = true) {
        try {
            // Lấy thông tin file trước khi xóa
            const hinhAnh = await this.layHinhTheoId(id);
            if (!hinhAnh) {
                throw new Error('Không tìm thấy hình ảnh');
            }

            // Xóa khỏi database
            const [result] = await promisePool.execute('DELETE FROM hinh_san_pham WHERE id = ?', [id]);
            
            // Xóa file vật lý nếu được yêu cầu
            if (xoa_file && hinhAnh.duong_dan_hinh) {
                try {
                    const filePath = path.join(process.cwd(), 'public', hinhAnh.duong_dan_hinh);
                    await fs.unlink(filePath);
                    console.log(`Đã xóa file: ${filePath}`);
                } catch (fileError) {
                    console.error(`Không thể xóa file ${hinhAnh.duong_dan_hinh}:`, fileError.message);
                }
            }
            
            return result.affectedRows > 0;
        } catch (error) {
            throw error;
        }
    }

    // Xóa tất cả hình ảnh của sản phẩm
    static async xoaTatCaHinhCuaSanPham(id_san_pham, xoa_file = true) {
        try {
            // Lấy danh sách hình ảnh trước khi xóa
            const danhSachHinh = await this.layHinhTheoSanPham(id_san_pham);
            
            // Xóa khỏi database
            const [result] = await promisePool.execute('DELETE FROM hinh_san_pham WHERE id_san_pham = ?', [id_san_pham]);
            
            // Xóa file vật lý nếu được yêu cầu
            if (xoa_file) {
                for (const hinh of danhSachHinh) {
                    try {
                        const filePath = path.join(process.cwd(), 'public', hinh.duong_dan_hinh);
                        await fs.unlink(filePath);
                        console.log(`Đã xóa file: ${filePath}`);
                    } catch (fileError) {
                        console.error(`Không thể xóa file ${hinh.duong_dan_hinh}:`, fileError.message);
                    }
                }
            }
            
            return result.affectedRows;
        } catch (error) {
            throw error;
        }
    }

    // Đếm số lượng hình ảnh của sản phẩm
    static async demSoLuongHinh(id_san_pham) {
        try {
            const [rows] = await promisePool.execute(`
                SELECT COUNT(*) as so_luong FROM hinh_san_pham WHERE id_san_pham = ?
            `, [id_san_pham]);
            return rows[0].so_luong;
        } catch (error) {
            throw error;
        }
    }

    // Lấy danh sách sản phẩm có hình ảnh
    static async laySanPhamCoHinh(limit = null, offset = 0) {
        try {
            let query = `
                SELECT 
                    sp.*,
                    dm.ten_danh_muc,
                    COUNT(hsp.id) as so_luong_hinh,
                    MAX(CASE WHEN hsp.la_hinh_chinh = 1 THEN hsp.duong_dan_hinh END) as hinh_chinh
                FROM san_pham sp
                LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
                LEFT JOIN hinh_san_pham hsp ON sp.id = hsp.id_san_pham
                GROUP BY sp.id
                ORDER BY sp.ngay_tao DESC
            `;
            
            if (limit) {
                const limitValue = Math.max(1, Math.min(parseInt(limit) || 20, 100));
                const offsetValue = Math.max(0, parseInt(offset) || 0);
                query += ` LIMIT ${limitValue} OFFSET ${offsetValue}`;
            }

            const [rows] = await promisePool.execute(query);
            return rows;
        } catch (error) {
            throw error;
        }
    }

    // Lấy thống kê hình ảnh
    static async layThongKeHinhAnh() {
        try {
            const [stats] = await promisePool.execute(`
                SELECT 
                    COUNT(DISTINCT hsp.id) as tong_so_hinh,
                    COUNT(DISTINCT hsp.id_san_pham) as san_pham_co_hinh,
                    (SELECT COUNT(*) FROM san_pham) - COUNT(DISTINCT hsp.id_san_pham) as san_pham_khong_hinh,
                    SUM(CASE WHEN hsp.la_hinh_chinh = 1 THEN 1 ELSE 0 END) as so_hinh_chinh
                FROM hinh_san_pham hsp
            `);

            return stats[0] || {
                tong_so_hinh: 0,
                san_pham_co_hinh: 0,
                san_pham_khong_hinh: 0,
                so_hinh_chinh: 0
            };
        } catch (error) {
            console.error('Lỗi khi lấy thống kê hình ảnh:', error);
            return {
                tong_so_hinh: 0,
                san_pham_co_hinh: 0,
                san_pham_khong_hinh: 0,
                so_hinh_chinh: 0
            };
        }
    }

    // Tìm kiếm hình ảnh
    static async timKiemHinhAnh(keyword = '', limit = 10) {
        try {
            const searchTerm = `%${keyword}%`;
            const [rows] = await promisePool.execute(`
                SELECT 
                    hsp.*,
                    sp.ten_san_pham
                FROM hinh_san_pham hsp
                JOIN san_pham sp ON hsp.id_san_pham = sp.id
                WHERE sp.ten_san_pham LIKE ? OR hsp.mo_ta LIKE ?
                ORDER BY hsp.ngay_tao DESC
                LIMIT ?
            `, [searchTerm, searchTerm, limit]);

            return rows;
        } catch (error) {
            console.error('Lỗi khi tìm kiếm hình ảnh:', error);
            return [];
        }
    }
}

// Tự động tạo bảng khi import model
HinhSanPham.createTableIfNotExists();

module.exports = HinhSanPham;
