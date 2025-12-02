const DanhGia = require('../models/DanhGia');
const SanPham = require('../models/SanPham');
const promisePool = require('../config/database');

class ReviewController {
    // Hiển thị trang đánh giá của khách hàng - CẬP NHẬT
    static async index(req, res) {
        try {
            const userId = req.session.user.id;
            const page = parseInt(req.query.page) || 1;
            const limit = 10;
            const offset = (page - 1) * limit;

            // Lấy danh sách đánh giá của khách hàng với thông tin sản phẩm
            const reviews = await DanhGia.layTatCaDanhGiaCuaTaiKhoan(userId, limit, offset);
            const totalCount = await DanhGia.demSoLuongDanhGiaTheoTaiKhoan(userId);
            const totalPages = Math.ceil(totalCount / limit);

            // Lấy danh sách sản phẩm đã mua nhưng chưa đánh giá - OPTIONAL (cho gợi ý)
            const unratedProducts = await ReviewController.getUnratedProducts(userId);

            res.render('customer/reviews', {
                title: 'Đánh giá của tôi',
                user: req.session.user,
                reviews,
                unratedProducts,
                currentPage: page,
                totalPages,
                totalCount,
                hasPrev: page > 1,
                hasNext: page < totalPages,
                success: req.query.success || req.session.success || null,
                error: req.query.error || req.session.error || null,
                layout: 'layout/customer'
            });

            // Xóa session messages sau khi hiển thị
            delete req.session.success;
            delete req.session.error;
        } catch (error) {
            console.error('Review index error:', error);
            res.render('customer/reviews', {
                title: 'Đánh giá của tôi',
                user: req.session.user,
                reviews: [],
                unratedProducts: [],
                currentPage: 1,
                totalPages: 0,
                totalCount: 0,
                hasPrev: false,
                hasNext: false,
                error: 'Không thể tải danh sách đánh giá',
                success: null,
                layout: 'layout/customer'
            });
        }
    }

    // Hiển thị form đánh giá sản phẩm - CẬP NHẬT (Bỏ kiểm tra mua hàng)
    static async showReviewForm(req, res) {
        try {
            const userId = req.session.user.id;
            const productId = req.params.productId;

            console.log('Review form requested for product:', productId, 'by user:', userId);

            // Kiểm tra sản phẩm có tồn tại không
            const product = await SanPham.findById(productId);
            if (!product) {
                req.session.error = 'Sản phẩm không tồn tại';
                return res.redirect('/customer/reviews');
            }

            // Kiểm tra đã có đánh giá trước đó chưa (cho phép sửa)
            const existingReview = await DanhGia.layDanhGiaTheoTaiKhoan(productId, userId);

            // Lấy thông tin đơn hàng có chứa sản phẩm này (nếu có) - OPTIONAL
            const orderInfo = await ReviewController.getOrderInfo(userId, productId);

            // Lấy thống kê đánh giá hiện tại của sản phẩm - MỚI
            const reviewStats = await ReviewController.getProductReviewStats(productId);

            console.log('Review form data:', {
                product: product.ten_san_pham,
                existingReview: !!existingReview,
                orderInfo: !!orderInfo,
                reviewStats
            });

            res.render('customer/review-form', {
                title: existingReview ? 'Chỉnh sửa đánh giá' : 'Đánh giá sản phẩm',
                user: req.session.user,
                product,
                existingReview,
                orderInfo, // Có thể null nếu chưa mua
                reviewStats, // MỚI - thống kê đánh giá
                isEdit: !!existingReview,
                hasPurchased: !!orderInfo, // MỚI - để hiển thị thông tin
                layout: 'layout/customer'
            });
        } catch (error) {
            console.error('Show review form error:', error);
            req.session.error = 'Không thể tải form đánh giá';
            res.redirect('/customer/reviews');
        }
    }

    // Tạo/cập nhật đánh giá - CẬP NHẬT (Bỏ kiểm tra mua hàng)
    static async submitReview(req, res) {
        try {
            const userId = req.session.user.id;
            const productId = req.params.productId;
            const { diem, binh_luan } = req.body;

            console.log('Submit review:', { userId, productId, diem, binh_luan: binh_luan?.length });

            // Validation
            if (!diem || diem < 1 || diem > 5) {
                return res.status(400).json({
                    success: false,
                    message: 'Điểm đánh giá phải từ 1 đến 5 sao'
                });
            }

            if (!binh_luan || binh_luan.trim().length < 10) {
                return res.status(400).json({
                    success: false,
                    message: 'Nội dung đánh giá phải có ít nhất 10 ký tự'
                });
            }

            // Kiểm tra sản phẩm có tồn tại không
            const product = await SanPham.findById(productId);
            if (!product) {
                return res.status(404).json({
                    success: false,
                    message: 'Sản phẩm không tồn tại'
                });
            }

            // Tạo hoặc cập nhật đánh giá
            const reviewId = await DanhGia.taoDanhGia(productId, userId, parseInt(diem), binh_luan.trim());

            res.json({
                success: true,
                message: 'Đánh giá đã được lưu thành công',
                reviewId
            });

        } catch (error) {
            console.error('Submit review error:', error);
            res.status(500).json({
                success: false,
                message: 'Có lỗi xảy ra, vui lòng thử lại'
            });
        }
    }

    // Xóa đánh giá
    static async deleteReview(req, res) {
        try {
            const userId = req.session.user.id;
            const reviewId = req.params.id;

            // Lấy thông tin đánh giá để kiểm tra quyền
            const review = await DanhGia.layDanhGiaTheoId(reviewId);
            if (!review || review.id_tai_khoan !== userId) {
                return res.status(403).json({
                    success: false,
                    message: 'Bạn không có quyền xóa đánh giá này'
                });
            }

            // Xóa đánh giá
            const deleted = await DanhGia.xoaDanhGia(reviewId);

            if (deleted) {
                res.json({
                    success: true,
                    message: 'Đã xóa đánh giá'
                });
            } else {
                res.status(404).json({
                    success: false,
                    message: 'Không tìm thấy đánh giá'
                });
            }

        } catch (error) {
            console.error('Delete review error:', error);
            res.status(500).json({
                success: false,
                message: 'Có lỗi xảy ra, vui lòng thử lại'
            });
        }
    }

    // API lấy đánh giá của sản phẩm (cho product detail page)
    static async getProductReviews(req, res) {
        try {
            const productId = req.params.productId;
            const page = parseInt(req.query.page) || 1;
            const limit = 5;
            const offset = (page - 1) * limit;

            const reviews = await DanhGia.layDanhGiaTheoSanPham(productId, limit, offset);
            const totalCount = await DanhGia.demSoLuongDanhGiaTheoSanPham(productId);
            const stats = await DanhGia.thongKeDanhGia(productId);

            res.json({
                success: true,
                reviews,
                totalCount,
                totalPages: Math.ceil(totalCount / limit),
                currentPage: page,
                stats
            });

        } catch (error) {
            console.error('Get product reviews error:', error);
            res.status(500).json({
                success: false,
                message: 'Không thể tải đánh giá sản phẩm'
            });
        }
    }

    // Helper methods
    static async getUnratedProducts(userId) {
        try {
            const [result] = await promisePool.execute(`
                SELECT DISTINCT 
                    sp.id,
                    sp.ten_san_pham,
                    sp.hinh_chinh,
                    sp.gia,
                    dh.ngay_dat,
                    dh.id as don_hang_id
                FROM don_hang dh
                JOIN don_hang_chi_tiet dhct ON dh.id = dhct.id_don_hang
                JOIN san_pham sp ON dhct.id_san_pham = sp.id
                LEFT JOIN danh_gia dg ON sp.id = dg.id_san_pham AND dg.id_tai_khoan = ?
                WHERE dh.id_tai_khoan = ? 
                AND dh.trang_thai IN ('da_giao', 'hoan_thanh')
                AND dg.id IS NULL
                ORDER BY dh.ngay_dat DESC
                LIMIT 10
            `, [userId, userId]);
            
            return result;
        } catch (error) {
            console.error('Get unrated products error:', error);
            return [];
        }
    }

    static async getOrderInfo(userId, productId) {
        try {
            const [result] = await promisePool.execute(`
                SELECT 
                    dh.id as don_hang_id,
                    dh.ngay_dat,
                    dh.trang_thai,
                    dhct.so_luong,
                    dhct.gia,
                    kt.ten_kich_thuoc
                FROM don_hang dh
                JOIN don_hang_chi_tiet dhct ON dh.id = dhct.id_don_hang
                LEFT JOIN kich_thuoc kt ON dhct.id_kich_thuoc = kt.id
                WHERE dh.id_tai_khoan = ? 
                AND dhct.id_san_pham = ? 
                AND dh.trang_thai IN ('da_giao', 'hoan_thanh')
                ORDER BY dh.ngay_dat DESC
                LIMIT 1
            `, [userId, productId]);
            
            return result[0] || null;
        } catch (error) {
            console.error('Get order info error:', error);
            return null;
        }
    }

    static async getProductReviewStats(productId) {
        try {
            const [result] = await promisePool.execute(`
                SELECT 
                    AVG(dg.diem) as averageRating,
                    COUNT(dg.id) as totalReviews,
                    SUM(CASE WHEN dg.diem >= 4 THEN 1 ELSE 0 END) as positiveReviews,
                    SUM(CASE WHEN dg.diem <= 2 THEN 1 ELSE 0 END) as negativeReviews
                FROM danh_gia dg
                WHERE dg.id_san_pham = ?
            `, [productId]);

            return result[0] || null;
        } catch (error) {
            console.error('Get product review stats error:', error);
            return null;
        }
    }
}

module.exports = ReviewController;
