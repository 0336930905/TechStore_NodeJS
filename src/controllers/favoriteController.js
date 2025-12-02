const SanPhamYeuThich = require('../models/SanPhamYeuThich');
const SanPham = require('../models/SanPham');
const HinhSanPham = require('../models/HinhSanPham');

class FavoriteController {
    // Hiển thị trang danh sách yêu thích
    static async index(req, res) {
        try {
            const userId = req.session.user.id;
            const page = Math.max(1, parseInt(req.query.page) || 1);
            const limit = 12;
            const offset = (page - 1) * limit;

            // Validation
            if (!userId) {
                throw new Error('User ID not found in session');
            }

            // Lấy danh sách sản phẩm yêu thích
            const favorites = await SanPhamYeuThich.layDanhSachYeuThich(userId, limit, offset);
            const totalCount = await SanPhamYeuThich.demSoLuongYeuThich(userId);
            const totalPages = Math.ceil(totalCount / limit);

            // Lấy thêm thông tin hình ảnh cho từng sản phẩm
            for (let favorite of favorites) {
                try {
                    const images = await HinhSanPham.layHinhTheoSanPham(favorite.id);
                    favorite.hinh_anh = images;
                    favorite.hinh_chinh = images.length > 0 ? images[0].duong_dan_hinh : '/images/placeholder.jpg';
                } catch (error) {
                    console.error(`Error loading images for product ${favorite.id}:`, error);
                    favorite.hinh_anh = [];
                    favorite.hinh_chinh = '/images/placeholder.jpg';
                }
            }

            // Lấy gợi ý sản phẩm
            const suggestions = await SanPhamYeuThich.layGoiYSanPham(userId, 8);

            // Phát hiện route để hiển thị title phù hợp
            const isWishlistRoute = req.originalUrl.includes('/wishlist');
            const pageTitle = isWishlistRoute ? 'Wishlist' : 'Sản phẩm yêu thích';

            res.render('customer/favorites', {
                title: pageTitle,user: req.session.user,
                favorites,
                suggestions,
                currentPage: page,
                totalPages,
                totalCount,
                hasPrev: page > 1,
                hasNext: page < totalPages,
                success: req.query.success || null,
                error: req.query.error || null,
                isWishlistRoute: isWishlistRoute,
                layout: 'layout/customer'
            });
        } catch (error) {
            console.error('Favorite index error:', error);
            const isWishlistRoute = req.originalUrl.includes('/wishlist');
            const pageTitle = isWishlistRoute ? 'Wishlist' : 'Sản phẩm yêu thích';
            
            res.render('customer/favorites', {
                title: pageTitle,
                user: req.session.user,
                favorites: [],
                suggestions: [],
                currentPage: 1,
                totalPages: 0,
                totalCount: 0,
                hasPrev: false,
                hasNext: false,
                success: null,
                error: 'Không thể tải danh sách yêu thích',
                isWishlistRoute: isWishlistRoute,
                layout: 'layout/customer'
            });
        }
    }

    // Toggle yêu thích (API)
    static async toggleFavorite(req, res) {
        try {
            const userId = req.session.user.id;
            const { productId } = req.body;

            if (!productId) {
                return res.status(400).json({
                    success: false,
                    message: 'Thiếu thông tin sản phẩm'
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

            // Kiểm tra trạng thái yêu thích hiện tại
            const isLiked = await SanPhamYeuThich.kiemTraYeuThich(userId, productId);

            let action, message;
            if (isLiked) {
                // Xóa khỏi yêu thích
                await SanPhamYeuThich.xoaKhoiYeuThich(userId, productId);
                action = 'removed';
                message = 'Đã xóa khỏi danh sách yêu thích';
            } else {
                // Thêm vào yêu thích
                await SanPhamYeuThich.themVaoYeuThich(userId, productId);
                action = 'added';
                message = 'Đã thêm vào danh sách yêu thích';
            }

            res.json({
                success: true,
                action,
                message
            });

        } catch (error) {
            console.error('Toggle favorite error:', error);
            res.status(500).json({
                success: false,
                message: 'Có lỗi xảy ra, vui lòng thử lại'
            });
        }
    }

    // Xóa khỏi yêu thích
    static async remove(req, res) {
        try {
            const userId = req.session.user.id;
            const productId = req.params.id;

            const removed = await SanPhamYeuThich.xoaKhoiYeuThich(userId, productId);

            if (removed) {
                res.json({
                    success: true,
                    message: 'Đã xóa khỏi danh sách yêu thích'
                });
            } else {
                res.status(404).json({
                    success: false,
                    message: 'Sản phẩm không có trong danh sách yêu thích'
                });
            }

        } catch (error) {
            console.error('Remove favorite error:', error);
            res.status(500).json({
                success: false,
                message: 'Có lỗi xảy ra, vui lòng thử lại'
            });
        }
    }

    // Xóa tất cả yêu thích
    static async clearAll(req, res) {
        try {
            const userId = req.session.user.id;
            const removedCount = await SanPhamYeuThich.xoaTatCaYeuThich(userId);

            res.json({
                success: true,
                message: `Đã xóa ${removedCount} sản phẩm khỏi danh sách yêu thích`
            });

        } catch (error) {
            console.error('Clear all favorites error:', error);
            res.status(500).json({
                success: false,
                message: 'Có lỗi xảy ra, vui lòng thử lại'
            });
        }
    }

    // API lấy số lượng yêu thích
    static async getCount(req, res) {
        try {
            const userId = req.session.user.id;
            const count = await SanPhamYeuThich.demSoLuongYeuThich(userId);

            res.json({
                success: true,
                count
            });

        } catch (error) {
            console.error('Get favorite count error:', error);
            res.status(500).json({
                success: false,
                message: 'Không thể lấy số lượng yêu thích'
            });
        }
    }
}

module.exports = FavoriteController;
