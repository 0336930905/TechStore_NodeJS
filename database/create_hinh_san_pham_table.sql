-- Tạo bảng hinh_san_pham để quản lý hình ảnh sản phẩm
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
    FOREIGN KEY (id_san_pham) REFERENCES san_pham(id) ON DELETE CASCADE,
    INDEX idx_san_pham (id_san_pham),
    INDEX idx_hinh_chinh (la_hinh_chinh),
    INDEX idx_thu_tu (thu_tu)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bảng quản lý hình ảnh sản phẩm';

-- Thêm dữ liệu mẫu (tùy chọn)
-- INSERT INTO hinh_san_pham (id_san_pham, duong_dan_hinh, ten_file, la_hinh_chinh, thu_tu, dinh_dang) 
-- VALUES 
-- (1, '/uploads/products/product1_main.jpg', 'product1_main.jpg', 1, 1, 'jpg'),
-- (1, '/uploads/products/product1_detail1.jpg', 'product1_detail1.jpg', 0, 2, 'jpg'),
-- (1, '/uploads/products/product1_detail2.jpg', 'product1_detail2.jpg', 0, 3, 'jpg');
