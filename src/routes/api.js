const express = require('express');
const router = express.Router();
const SanPhamYeuThich = require('../models/SanPhamYeuThich');
const CartController = require('../controllers/cartController');
const QuanLyKho = require('../models/QuanLyKho');
const KhuyenMai = require('../models/KhuyenMai'); // THÊM
const KhuyenMaiSanPham = require('../models/KhuyenMaiSanPham'); // THÊM

// Middleware kiểm tra đăng nhập cho API
function requireLogin(req, res, next) {
    if (!req.session.user) {
        return res.status(401).json({ success: false, message: 'Vui lòng đăng nhập' });
    }
    next();
}

// Toggle favorites
router.post('/favorites/toggle', requireLogin, async (req, res) => {
    try {
        const { productId } = req.body;
        const userId = req.session.user.id;

        if (!productId) {
            return res.status(400).json({ success: false, message: 'Thiếu thông tin sản phẩm' });
        }

        // Kiểm tra sản phẩm đã có trong favorites chưa
        const isInFavorites = await SanPhamYeuThich.kiemTraYeuThich(userId, productId);

        if (isInFavorites) {
            // Xóa khỏi favorites
            await SanPhamYeuThich.xoaKhoiYeuThich(userId, productId);
            res.json({ success: true, action: 'removed', message: 'Đã xóa khỏi danh sách yêu thích' });
        } else {
            // Thêm vào favorites
            await SanPhamYeuThich.themVaoYeuThich(userId, productId);
            res.json({ success: true, action: 'added', message: 'Đã thêm vào danh sách yêu thích' });
        }
    } catch (error) {
        console.error('Favorites toggle error:', error);
        res.status(500).json({ success: false, message: 'Lỗi máy chủ' });
    }
});

// Toggle wishlist (backward compatibility)
router.post('/wishlist/toggle', requireLogin, async (req, res) => {
    try {
        const { productId } = req.body;
        const userId = req.session.user.id;

        if (!productId) {
            return res.status(400).json({ success: false, message: 'Thiếu thông tin sản phẩm' });
        }

        // Kiểm tra sản phẩm đã có trong wishlist/favorites chưa
        const isInWishlist = await SanPhamYeuThich.kiemTraYeuThich(userId, productId);

        if (isInWishlist) {
            // Xóa khỏi wishlist/favorites
            await SanPhamYeuThich.xoaKhoiYeuThich(userId, productId);
            res.json({ success: true, action: 'removed', message: 'Đã xóa khỏi wishlist' });
        } else {
            // Thêm vào wishlist/favorites
            await SanPhamYeuThich.themVaoYeuThich(userId, productId);
            res.json({ success: true, action: 'added', message: 'Đã thêm vào wishlist' });
        }
    } catch (error) {
        console.error('Wishlist toggle error:', error);
        res.status(500).json({ success: false, message: 'Lỗi máy chủ' });
    }
});

// Get favorites count
router.get('/favorites/count', requireLogin, async (req, res) => {
    try {
        const userId = req.session.user.id;
        const count = await SanPhamYeuThich.demSoLuongYeuThich(userId);
        res.json({ success: true, count });
    } catch (error) {
        console.error('Favorites count error:', error);
        res.status(500).json({ success: false, message: 'Lỗi máy chủ' });
    }
});

// Get wishlist count (backward compatibility)
router.get('/wishlist/count', requireLogin, async (req, res) => {
    try {
        const userId = req.session.user.id;
        const count = await SanPhamYeuThich.demSoLuongYeuThich(userId);
        res.json({ success: true, count });
    } catch (error) {
        console.error('Wishlist count error:', error);
        res.status(500).json({ success: false, message: 'Lỗi máy chủ' });
    }
});

// Add to cart (real implementation)
router.post('/cart/add', requireLogin, CartController.addToCart);

// Update cart item quantity
router.put('/cart/update', requireLogin, async (req, res) => {
    try {
        const { itemId, quantity } = req.body;
        const userId = req.session.user.id;

        const result = await CartController.updateQuantity(itemId, quantity, userId);
        
        if (result.success) {
            // Lấy thông tin cart summary mới với phí vận chuyển
            const cart = await CartController.getOrCreateCart(userId);
            const summary = await CartController.getCartSummaryWithPromotion(cart.id);
            
            res.json({
                ...result,
                cartSummary: {
                    subtotalOriginal: summary.subtotalOriginal,
                    subtotalAfterPromotion: summary.subtotalAfterPromotion,
                    totalDiscount: summary.totalDiscount,
                    shippingFee: summary.shippingFee,
                    isFreeShipping: summary.isFreeShipping,
                    amountToFreeShipping: summary.amountToFreeShipping,
                    finalTotal: summary.finalTotal,
                    itemCount: summary.itemCount
                }
            });
        } else {
            res.status(400).json(result);
        }
    } catch (error) {
        console.error('Update cart error:', error);
        res.status(500).json({ success: false, message: 'Lỗi máy chủ' });
    }
});

// Remove item from cart
router.delete('/cart/remove/:itemId', requireLogin, CartController.removeFromCart);

// Clear cart
router.delete('/cart/clear', requireLogin, CartController.clearCart);

// Get cart count
router.get('/cart/count', requireLogin, CartController.getCartCount);

// Check stock for a product and size
router.post('/stock/check', async (req, res) => {
    try {
        const { productId, sizeId, quantity = 1 } = req.body;

        if (!productId || !sizeId) {
            return res.status(400).json({ 
                success: false, 
                message: 'Thiếu thông tin sản phẩm hoặc kích thước' 
            });
        }

        const stockCheck = await QuanLyKho.checkStock(productId, sizeId, parseInt(quantity));
        
        res.json({ 
            success: true, 
            available: stockCheck.available,
            currentStock: stockCheck.currentStock,
            message: stockCheck.message
        });
    } catch (error) {
        console.error('Stock check error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Lỗi máy chủ' 
        });
    }
});

// Get stock information for all sizes of a product
router.get('/stock/:productId', async (req, res) => {
    try {
        const { productId } = req.params;

        if (!productId) {
            return res.status(400).json({ 
                success: false, 
                message: 'Thiếu ID sản phẩm' 
            });
        }

        const stockInfo = await QuanLyKho.getByProduct(productId);
        
        res.json({ 
            success: true, 
            stockInfo
        });
    } catch (error) {
        console.error('Get stock info error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Lỗi máy chủ' 
        });
    }
});

// Áp dụng khuyến mãi cho giỏ hàng - MỚI
router.post('/cart/apply-promotion', requireLogin, async (req, res) => {
    try {
        const { promotionCode } = req.body;
        const userId = req.session.user.id;

        if (!promotionCode) {
            return res.status(400).json({
                success: false,
                message: 'Vui lòng nhập mã khuyến mãi'
            });
        }

        // Kiểm tra mã khuyến mãi tồn tại và đang hoạt động
        const promotion = await KhuyenMai.kiemTraMaKhuyenMai(promotionCode);
        if (!promotion) {
            return res.status(400).json({
                success: false,
                message: 'Mã khuyến mãi không tồn tại hoặc đã hết hạn'
            });
        }

        // Lấy giỏ hàng
        const cart = await CartController.getOrCreateCart(userId);
        const cartItems = await CartController.getCartItemsWithPromotion(cart.id);

        // Áp dụng khuyến mãi
        const promotionResult = await CartController.applyPromotionToCart(cart.id, promotion.id, cartItems);

        res.json({
            success: true,
            message: 'Áp dụng khuyến mãi thành công',
            promotion: promotionResult,
            cartItems: promotionResult.updatedItems,
            totalSavings: promotionResult.totalSavings,
            newTotal: promotionResult.newTotal
        });

    } catch (error) {
        console.error('Apply promotion error:', error);
        res.status(500).json({
            success: false,
            message: 'Lỗi máy chủ: ' + error.message
        });
    }
});

// Loại bỏ khuyến mãi khỏi giỏ hàng - MỚI
router.delete('/cart/remove-promotion', requireLogin, async (req, res) => {
    try {
        const userId = req.session.user.id;
        const cart = await CartController.getOrCreateCart(userId);
        
        await CartController.removePromotionFromCart(cart.id);
        
        const cartItems = await CartController.getCartItemsWithPromotion(cart.id);
        const total = await GioHangChiTiet.getCartTotal(cart.id);

        res.json({
            success: true,
            message: 'Đã loại bỏ khuyến mãi',
            cartItems,
            total
        });

    } catch (error) {
        console.error('Remove promotion error:', error);
        res.status(500).json({
            success: false,
            message: 'Lỗi máy chủ'
        });
    }
});

// Kiểm tra khuyến mãi có thể áp dụng - MỚI
router.post('/cart/check-promotion', requireLogin, async (req, res) => {
    try {
        const { promotionCode } = req.body;
        const userId = req.session.user.id;

        const promotion = await KhuyenMai.kiemTraMaKhuyenMai(promotionCode);
        if (!promotion) {
            return res.status(400).json({
                success: false,
                message: 'Mã khuyến mãi không hợp lệ'
            });
        }

        const cart = await CartController.getOrCreateCart(userId);
        const cartItems = await GioHangChiTiet.getByCart(cart.id);
        
        const applicableItems = await CartController.checkPromotionApplicability(promotion.id, cartItems);

        res.json({
            success: true,
            promotion: {
                id: promotion.id,
                ten_khuyen_mai: promotion.ten_khuyen_mai,
                phan_tram_giam: promotion.phan_tram_giam,
                ngay_ket_thuc: promotion.ngay_ket_thuc
            },
            applicableItems: applicableItems.length,
            totalItems: cartItems.length,
            estimatedSavings: applicableItems.reduce((sum, item) => 
                sum + (item.gia * item.so_luong * promotion.phan_tram_giam / 100), 0
            )
        });

    } catch (error) {
        console.error('Check promotion error:', error);
        res.status(500).json({
            success: false,
            message: 'Lỗi máy chủ'
        });
    }
});

// Lấy khuyến mãi có thể áp dụng - MỚI
router.get('/cart/available-promotions', requireLogin, async (req, res) => {
    try {
        const userId = req.session.user.id;
        const cart = await CartController.getOrCreateCart(userId);
        const cartItems = await GioHangChiTiet.getByCart(cart.id);

        const availablePromotions = await CartController.getAvailablePromotions(cartItems);

        res.json({
            success: true,
            promotions: availablePromotions
        });

    } catch (error) {
        console.error('Get available promotions error:', error);
        res.status(500).json({
            success: false,
            message: 'Lỗi máy chủ'
        });
    }
});

module.exports = router;
