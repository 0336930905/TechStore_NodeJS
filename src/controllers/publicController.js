const SanPham = require('../models/SanPham');
const DanhMuc = require('../models/DanhMuc');
const HinhSanPham = require('../models/HinhSanPham');
const DanhGia = require('../models/DanhGia');
const SanPhamKichThuoc = require('../models/SanPhamKichThuoc');
const QuanLyKho = require('../models/QuanLyKho');
const KhuyenMai = require('../models/KhuyenMai'); // THÊM
const KhuyenMaiSanPham = require('../models/KhuyenMaiSanPham'); // THÊM

class PublicController {
    // Trang chủ - CẬP NHẬT
    static async home(req, res) {
        try {
            // Lấy sản phẩm nổi bật
            let featuredProducts = await SanPham.getAllWithImages();
            const categories = await DanhMuc.getAll();
            
            // Lấy sản phẩm khuyến mãi hot
            const promotionProducts = await KhuyenMaiSanPham.layTieuSanPhamKhuyenMaiTotNhat(6);
            
            // Tính giá khuyến mãi cho sản phẩm nổi bật
            if (featuredProducts.length > 0) {
                featuredProducts = await KhuyenMai.tinhGiaKhuyenMaiChoNhieuSanPham(featuredProducts.slice(0, 6));
            }
            
            res.render('index', {
                title: 'Trang chủ',
                layout: 'layout/index',
                user: req.session.user || null,
                featuredProducts,
                promotionProducts,
                categories
            });
        } catch (error) {
            console.error('Home page error:', error);
            res.render('error', {
                title: 'Lỗi',
                error: { message: 'Không thể tải trang chủ' }
            });
        }
    }

    // Trang sản phẩm - CẬP NHẬT
    static async products(req, res) {
        try {
            const { category, search, page = 1, sort = 'newest', promotion } = req.query;
            const limit = 12;
            const offset = (page - 1) * limit;

            let products = [];
            let totalCount = 0;

            // Lấy danh mục
            const categories = await DanhMuc.getAll();

            // Nếu lọc theo khuyến mãi
            if (promotion === 'true') {
                products = await KhuyenMaiSanPham.layTieuSanPhamKhuyenMaiTotNhat(100);
                totalCount = products.length;
            } else if (search) {
                // Tìm kiếm sản phẩm
                products = await SanPham.searchWithImages(search);
                totalCount = products.length;
            } else if (category) {
                // Lọc theo danh mục
                const categoryData = categories.find(c => c.id == category);
                if (categoryData) {
                    products = await SanPham.getByCategoryWithImages(category);
                    totalCount = products.length;
                }
            } else {
                // Lấy tất cả sản phẩm
                products = await SanPham.getAllWithImages();
                totalCount = products.length;
            }

            // Tính giá khuyến mãi cho tất cả sản phẩm (nếu chưa có)
            if (promotion !== 'true' && products.length > 0) {
                products = await KhuyenMai.tinhGiaKhuyenMaiChoNhieuSanPham(products);
            }

            // Lấy thêm thông tin cho mỗi sản phẩm
            for (let product of products) {
                // Lấy kích thước với thông tin tồn kho
                product.sizes = await SanPhamKichThuoc.getByProduct(product.id);
                
                // Tính tổng tồn kho
                let totalStock = 0;
                for (let size of product.sizes) {
                    const stockInfo = await QuanLyKho.findByProductAndSize(product.id, size.id);
                    size.so_luong_ton = stockInfo ? stockInfo.so_luong : 0;
                    size.is_available = size.so_luong_ton > 0;
                    totalStock += size.so_luong_ton;
                }
                product.total_stock = totalStock;
                
                // Lấy đánh giá
                const reviews = await DanhGia.layDanhGiaTheoSanPham(product.id, 5);
                product.reviews = reviews;
                product.averageRating = reviews.length > 0 ? 
                    reviews.reduce((sum, r) => sum + r.diem, 0) / reviews.length : 0;
                product.reviewCount = reviews.length;
                
                // Đánh dấu sản phẩm mới (tạo trong 30 ngày)
                const createdDate = new Date(product.ngay_tao);
                const thirtyDaysAgo = new Date();
                thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
                product.is_new = createdDate > thirtyDaysAgo;
                
                // Đánh dấu sản phẩm hot (khuyến mãi >= 20% hoặc rating >= 4.5)
                product.is_hot = product.phan_tram_giam >= 20 || product.averageRating >= 4.5;
            }

            // Sắp xếp
            switch (sort) {
                case 'price_low':
                    products.sort((a, b) => (a.gia_khuyen_mai || a.gia) - (b.gia_khuyen_mai || b.gia));
                    break;
                case 'price_high':
                    products.sort((a, b) => (b.gia_khuyen_mai || b.gia) - (a.gia_khuyen_mai || a.gia));
                    break;
                case 'rating':
                    products.sort((a, b) => b.averageRating - a.averageRating);
                    break;
                case 'discount':
                    products.sort((a, b) => (b.phan_tram_giam || 0) - (a.phan_tram_giam || 0));
                    break;
                case 'newest':
                default:
                    products.sort((a, b) => new Date(b.ngay_tao) - new Date(a.ngay_tao));
                    break;
            }

            // Phân trang
            const paginatedProducts = products.slice(offset, offset + limit);
            const totalPages = Math.ceil(totalCount / limit);

            res.render('products', {
                title: 'Sản phẩm',
                layout: 'layout/index',
                user: req.session.user || null,
                products: paginatedProducts,
                categories,
                currentCategory: category,
                searchQuery: search,
                promotion,
                currentPage: parseInt(page),
                totalPages,
                totalCount,
                sort,
                hasNext: page < totalPages,
                hasPrev: page > 1
            });
        } catch (error) {
            console.error('Products page error:', error);
            res.render('error', {
                title: 'Lỗi',
                error: { message: 'Không thể tải danh sách sản phẩm' }
            });
        }
    }

    // Chi tiết sản phẩm - CẬP NHẬT
    static async productDetail(req, res) {
        try {
            const { id } = req.params;
            
            // Lấy sản phẩm với hình ảnh
            const product = await SanPham.findByIdWithImages(id);
            if (!product) {
                return res.render('404', {
                    title: 'Không tìm thấy sản phẩm',
                    layout: 'layout/index'
                });
            }

            // Tính giá khuyến mãi
            const promotionInfo = await KhuyenMai.tinhGiaSauKhuyenMai(id, product.gia);
            Object.assign(product, promotionInfo);

            // Lấy kích thước với thông tin tồn kho
            product.sizes = await SanPhamKichThuoc.getByProduct(id);
            
            let totalStock = 0;
            for (let size of product.sizes) {
                const stockInfo = await QuanLyKho.findByProductAndSize(id, size.id);
                size.so_luong_ton = stockInfo ? stockInfo.so_luong : 0;
                size.is_available = size.so_luong_ton > 0;
                totalStock += size.so_luong_ton;
            }
            product.total_stock = totalStock;

            // Lấy đánh giá
            const reviews = await DanhGia.layDanhGiaTheoSanPham(id);
            product.reviews = reviews;
            product.averageRating = reviews.length > 0 ? 
                reviews.reduce((sum, r) => sum + r.diem, 0) / reviews.length : 0;
            product.reviewCount = reviews.length;

            // Lấy sản phẩm liên quan với khuyến mãi
            let relatedProducts = await SanPham.getByCategoryWithImages(product.id_danh_muc);
            relatedProducts = relatedProducts.filter(p => p.id != id).slice(0, 4);
            relatedProducts = await KhuyenMai.tinhGiaKhuyenMaiChoNhieuSanPham(relatedProducts);

            // Lấy thời gian còn lại nếu có khuyến mãi
            if (product.co_khuyen_mai && product.ngay_ket_thuc) {
                product.thoi_gian_con_lai = KhuyenMaiSanPham.tinhThoiGianConLai(product.ngay_ket_thuc);
            }

            res.render('product-detail', {
                title: product.ten_san_pham,
                layout: 'layout/index',
                user: req.session.user || null,
                product,
                relatedProducts
            });
        } catch (error) {
            console.error('Product detail error:', error);
            res.render('error', {
                title: 'Lỗi',
                error: { message: 'Không thể tải chi tiết sản phẩm' }
            });
        }
    }

    // Trang khuyến mãi - MỚI
    static async promotions(req, res) {
        try {
            const promotionProducts = await KhuyenMaiSanPham.layTieuSanPhamKhuyenMaiTotNhat(20);
            const activePromotions = await KhuyenMai.layKhuyenMaiDangHoatDong();
            
            res.render('promotions', {
                title: 'Khuyến mãi hot',
                layout: 'layout/index',
                user: req.session.user || null,
                promotionProducts,
                activePromotions
            });
        } catch (error) {
            console.error('Promotions page error:', error);
            res.render('error', {
                title: 'Lỗi',
                error: { message: 'Không thể tải trang khuyến mãi' }
            });
        }
    }

    // Trang giới thiệu
    static async about(req, res) {
        res.render('about', {
            title: 'Giới thiệu',
            layout: 'layout/index',
            user: req.session.user || null
        });
    }

    // Trang liên hệ
    static async contact(req, res) {
        res.render('contact', {
            title: 'Liên hệ',
            layout: 'layout/index',
            user: req.session.user || null
        });
    }
}

module.exports = PublicController;
