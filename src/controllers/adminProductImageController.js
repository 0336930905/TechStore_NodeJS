const HinhSanPham = require('../models/HinhSanPham');
const SanPham = require('../models/SanPham');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;

// Cấu hình multer cho upload hình ảnh
const storage = multer.diskStorage({
    destination: async function (req, file, cb) {
        const uploadPath = path.join(process.cwd(), 'public', 'uploads', 'products');
        try {
            await fs.mkdir(uploadPath, { recursive: true });
            cb(null, uploadPath);
        } catch (error) {
            cb(error);
        }
    },
    filename: function (req, file, cb) {
        // Tạo tên file unique: sanpham_{id}_{timestamp}_{random}.{ext}
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const productId = req.params.id || 'new';
        const ext = path.extname(file.originalname);
        cb(null, `sanpham_${productId}_${uniqueSuffix}${ext}`);
    }
});

// Filter file types
const fileFilter = (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Chỉ chấp nhận file hình ảnh (JPG, PNG, WebP, GIF)'), false);
    }
};

const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5MB
        files: 10 // Tối đa 10 file cùng lúc
    }
});

class AdminProductImageController {
    // Middleware upload
    static uploadMiddleware = upload.array('images', 10);

    // Hiển thị danh sách hình ảnh của tất cả sản phẩm
    static async index(req, res) {
        try {
            const { search, page = 1 } = req.query; // SỬA: Đảm bảo search được định nghĩa
            const limit = 20;
            const offset = (page - 1) * limit;

            let products;
            if (search && search.trim()) { // SỬA: Kiểm tra search có tồn tại và không rỗng
                products = await SanPham.searchWithImages(search.trim(), limit, offset);
            } else {
                products = await SanPham.getAllWithImages(limit, offset);
            }

            // Thống kê
            const stats = await HinhSanPham.layThongKeHinhAnh();
            const productsWithoutImages = await SanPham.getProductsWithoutImages();

            res.render('admin/product-images/index', {
                title: 'Quản lý hình ảnh sản phẩm',
                products,
                stats,
                productsWithoutImages: productsWithoutImages.slice(0, 5),
                searchKeyword: search || '', // SỬA: search đã được định nghĩa ở trên
                currentPage: parseInt(page),
                currentPath: '/admin/product-images',
                success: req.query.success || '',
                error: req.query.error || '',
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi khi lấy danh sách hình ảnh:', error);
            res.render('admin/product-images/index', {
                title: 'Quản lý hình ảnh sản phẩm',
                products: [],
                stats: null,
                productsWithoutImages: [],
                searchKeyword: req.query.search || '', // SỬA: Sử dụng req.query.search trực tiếp
                currentPage: 1,
                currentPath: '/admin/product-images',
                error: 'Không thể lấy danh sách hình ảnh',
                layout: 'layout/admin'
            });
        }
    }

    // Hiển thị hình ảnh của một sản phẩm cụ thể
    static async show(req, res) {
        try {
            const { id } = req.params;
            
            const product = await SanPham.findByIdWithImages(id);
            if (!product) {
                return res.redirect('/admin/product-images?error=Không tìm thấy sản phẩm');
            }

            res.render('admin/product-images/show', {
                title: `Hình ảnh - ${product.ten_san_pham}`,
                product,
                currentPath: '/admin/product-images',
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi khi xem hình ảnh sản phẩm:', error);
            res.redirect('/admin/product-images?error=Không thể xem hình ảnh sản phẩm');
        }
    }

    // Upload hình ảnh mới
    static async upload(req, res) {
        try {
            const { id } = req.params; // ID sản phẩm
            const { mo_ta } = req.body;

            if (!req.files || req.files.length === 0) {
            return res.redirect(`/admin/product-images/product/${id}/upload?error=Vui lòng chọn ít nhất một hình ảnh`);
            }

            // Kiểm tra sản phẩm tồn tại
            const product = await SanPham.findById(id);
            if (!product) {
            return res.redirect('/admin/product-images?error=Không tìm thấy sản phẩm');
            }

            // Kiểm tra xem sản phẩm đã có hình chính chưa
            const hinhChinh = await HinhSanPham.layHinhChinh(id);
            let soLuongHinhHienTai = await HinhSanPham.demSoLuongHinh(id);

            let successCount = 0;
            const errors = [];

            for (let i = 0; i < req.files.length; i++) {
            const file = req.files[i];
            try {
                const duongDanHinh = `/uploads/products/${file.filename}`;
                const dinhDang = path.extname(file.originalname).substring(1).toLowerCase();
                
                // Hình đầu tiên sẽ là hình chính nếu chưa có hình chính
                const laHinhChinh = !hinhChinh && i === 0 ? 1 : 0;
                const thuTu = soLuongHinhHienTai + i + 1;

                await HinhSanPham.themHinhAnh({
                id_san_pham: id,
                duong_dan_hinh: duongDanHinh,
                ten_file: file.filename,
                la_hinh_chinh: laHinhChinh,
                thu_tu: thuTu,
                mo_ta: mo_ta || null,
                kich_thuoc_file: file.size,
                dinh_dang: dinhDang
                });

                successCount++;
            } catch (error) {
                console.error(`Lỗi khi lưu hình ${file.filename}:`, error);
                errors.push(`Không thể lưu ${file.originalname}`);
                
                // Xóa file nếu lưu database thất bại
                try {
                await fs.unlink(file.path);
                } catch (unlinkError) {
                console.error('Lỗi khi xóa file:', unlinkError);
                }
            }
            }

            let message = `Đã upload thành công ${successCount} hình ảnh`;
            if (errors.length > 0) {
            message += `. Lỗi: ${errors.join(', ')}`;
            }

            res.redirect(`/admin/product-images/product/${id}/upload?success=${encodeURIComponent(message)}`);
        } catch (error) {
            console.error('Lỗi khi upload hình ảnh:', error);
            res.redirect(`/admin/product-images/product/${req.params.id}/upload?error=Không thể upload hình ảnh`);
        }
    }

    // Cập nhật thông tin hình ảnh
    static async update(req, res) {
        try {
            const { imageId } = req.params;
            const { la_hinh_chinh, thu_tu, mo_ta } = req.body;

            const hinhAnh = await HinhSanPham.layHinhTheoId(imageId);
            if (!hinhAnh) {
                return res.json({ success: false, error: 'Không tìm thấy hình ảnh' });
            }

            const result = await HinhSanPham.capNhatHinhAnh(imageId, {
                la_hinh_chinh: parseInt(la_hinh_chinh) || 0,
                thu_tu: parseInt(thu_tu) || 0,
                mo_ta: mo_ta || null
            });

            if (result) {
                res.json({ success: true, message: 'Cập nhật thành công' });
            } else {
                res.json({ success: false, error: 'Không thể cập nhật' });
            }
        } catch (error) {
            console.error('Lỗi khi cập nhật hình ảnh:', error);
            res.json({ success: false, error: 'Lỗi server' });
        }
    }

    // Đặt hình làm hình chính
    static async setPrimary(req, res) {
        try {
            const { imageId } = req.params;

            const result = await HinhSanPham.datHinhChinh(imageId);
            if (result) {
                res.json({ success: true, message: 'Đã đặt làm hình chính' });
            } else {
                res.json({ success: false, error: 'Không thể đặt hình chính' });
            }
        } catch (error) {
            console.error('Lỗi khi đặt hình chính:', error);
            res.json({ success: false, error: 'Lỗi server' });
        }
    }

    // Xóa hình ảnh
    static async delete(req, res) {
        try {
            const { imageId } = req.params;

            const hinhAnh = await HinhSanPham.layHinhTheoId(imageId);
            if (!hinhAnh) {
                return res.json({ success: false, error: 'Không tìm thấy hình ảnh' });
            }

            const result = await HinhSanPham.xoaHinhAnh(imageId, true);
            if (result) {
                res.json({ success: true, message: 'Xóa hình ảnh thành công' });
            } else {
                res.json({ success: false, error: 'Không thể xóa hình ảnh' });
            }
        } catch (error) {
            console.error('Lỗi khi xóa hình ảnh:', error);
            res.json({ success: false, error: 'Lỗi server' });
        }
    }

    // Sắp xếp lại thứ tự hình ảnh
    static async reorder(req, res) {
        try {
            const { id } = req.params; // ID sản phẩm
            const { imageOrders } = req.body; // Array of {id, thu_tu}

            if (!Array.isArray(imageOrders)) {
                return res.json({ success: false, error: 'Dữ liệu không hợp lệ' });
            }

            let successCount = 0;
            for (const item of imageOrders) {
                try {
                    await HinhSanPham.capNhatThuTu(item.id, item.thu_tu);
                    successCount++;
                } catch (error) {
                    console.error(`Lỗi khi cập nhật thứ tự hình ${item.id}:`, error);
                }
            }

            res.json({ 
                success: true, 
                message: `Đã cập nhật thứ tự cho ${successCount} hình ảnh` 
            });
        } catch (error) {
            console.error('Lỗi khi sắp xếp hình ảnh:', error);
            res.json({ success: false, error: 'Lỗi server' });
        }
    }

    // Trang upload cho sản phẩm cụ thể
    static async uploadForm(req, res) {
        try {
            const { id } = req.params;
            
            const product = await SanPham.findById(id);
            if (!product) {
                return res.redirect('/admin/product-images?error=Không tìm thấy sản phẩm');
            }

            res.render('admin/product-images/upload', {
                title: `Upload hình ảnh - ${product.ten_san_pham}`,
                product,
                currentPath: '/admin/product-images',
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi khi hiển thị form upload:', error);
            res.redirect('/admin/product-images?error=Không thể hiển thị form upload');
        }
    }

    // API lấy hình ảnh của sản phẩm
    static async getProductImages(req, res) {
        try {
            const { id } = req.params;
            const images = await HinhSanPham.layHinhTheoSanPham(id);
            
            res.json({
                success: true,
                images
            });
        } catch (error) {
            console.error('Lỗi khi lấy hình ảnh sản phẩm:', error);
            res.json({ success: false, error: 'Không thể lấy hình ảnh' });
        }
    }

    // Thống kê hình ảnh
    static async statistics(req, res) {
        try {
            const stats = await HinhSanPham.layThongKeHinhAnh();
            const productsWithoutImages = await SanPham.getProductsWithoutImages();
            const recentImages = await HinhSanPham.timKiemHinhAnh('', 10);

            res.render('admin/product-images/statistics', {
                title: 'Thống kê hình ảnh sản phẩm',
                stats,
                productsWithoutImages,
                recentImages,
                currentPath: '/admin/product-images',
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi khi lấy thống kê hình ảnh:', error);
            res.redirect('/admin/product-images?error=Không thể lấy thống kê');
        }
    }
}

module.exports = AdminProductImageController;
