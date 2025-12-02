const GioHang = require('../models/GioHang');
const GioHangChiTiet = require('../models/GioHangChiTiet');
const SanPham = require('../models/SanPham');
const KichThuoc = require('../models/KichThuoc');
const HinhSanPham = require('../models/HinhSanPham');
const QuanLyKho = require('../models/QuanLyKho');
const KhuyenMai = require('../models/KhuyenMai'); // THÊM
const KhuyenMaiSanPham = require('../models/KhuyenMaiSanPham'); // THÊM

class CartController {
    // Lấy hoặc tạo giỏ hàng cho user
    static async getOrCreateCart(userId) {
        let cart = await GioHang.getByAccount(userId);
        if (!cart) {
            await GioHang.create(userId);
            cart = await GioHang.getByAccount(userId);
        }
        return cart;
    }

    // Hiển thị giỏ hàng
    static async viewCart(req, res) {
        try {
            const userId = req.session.user.id;
            
            // Lấy hoặc tạo giỏ hàng
            const cart = await CartController.getOrCreateCart(userId);
            
            // Lấy chi tiết giỏ hàng với khuyến mãi
            let cartItems = await CartController.getCartItemsWithPromotion(cart.id);
            
            // Lấy hình ảnh cho từng sản phẩm
            for (let item of cartItems) {
                try {
                    const images = await HinhSanPham.layHinhTheoSanPham(item.id_san_pham);
                    item.hinh_anh = images.find(img => img.la_hinh_chinh === 1) || images[0];
                } catch (error) {
                    console.error(`Error loading image for product ${item.id_san_pham}:`, error);
                    item.hinh_anh = null;
                }
            }
            
            // Tính tổng tiền với phí vận chuyển
            const summary = await CartController.getCartSummaryWithPromotion(cart.id);
            
            // Lấy khuyến mãi có thể áp dụng
            const availablePromotions = await CartController.getAvailablePromotions(cartItems);
            
            res.render('customer/cart', {
                title: 'Giỏ hàng của tôi',
                user: req.session.user,
                cartItems: summary.items,
                // Thông tin tổng tiền - CẬP NHẬT
                subtotalOriginal: summary.subtotalOriginal,
                subtotalAfterPromotion: summary.subtotalAfterPromotion,
                totalDiscount: summary.totalDiscount,
                shippingFee: summary.shippingFee,
                isFreeShipping: summary.isFreeShipping,
                amountToFreeShipping: summary.amountToFreeShipping,
                finalTotal: summary.finalTotal,
                itemCount: summary.itemCount,
                appliedPromotion: summary.appliedPromotion,
                availablePromotions,
                shipping: summary.shipping,
                layout: 'layout/customer'
            });
        } catch (error) {
            console.error('Cart view error:', error);
            res.render('error', {
                title: 'Lỗi',
                error: { message: 'Không thể tải giỏ hàng' },
                layout: 'layout/index'
            });
        }
    }

    // Lấy chi tiết giỏ hàng với thông tin khuyến mãi - MỚI
    static async getCartItemsWithPromotion(cartId) {
        try {
            const cartItems = await GioHangChiTiet.getByCart(cartId);
            
            // Kiểm tra xem có khuyến mãi nào đang áp dụng không
            const appliedPromotion = await CartController.getAppliedPromotion(cartId);
            
            if (appliedPromotion) {
                const promotionResult = await KhuyenMai.tinhKhuyenMaiChoGioHang(cartItems, appliedPromotion.id);
                return promotionResult.updatedItems;
            }
            
            // Nếu không có khuyến mãi, tính khuyến mãi tự động cho từng sản phẩm
            for (let item of cartItems) {
                const promotionInfo = await KhuyenMai.tinhGiaSauKhuyenMai(item.id_san_pham, item.gia);
                Object.assign(item, promotionInfo);
                item.thanh_tien_goc = item.gia * item.so_luong;
                item.thanh_tien_khuyen_mai = item.gia_khuyen_mai * item.so_luong;
                item.tiet_kiem_tong = (item.gia - item.gia_khuyen_mai) * item.so_luong;
            }
            
            return cartItems;
        } catch (error) {
            console.error('Error getting cart items with promotion:', error);
            throw error;
        }
    }

    // Lấy tóm tắt giỏ hàng với khuyến mãi và phí vận chuyển - CẬP NHẬT
    static async getCartSummaryWithPromotion(cartId) {
        try {
            const items = await CartController.getCartItemsWithPromotion(cartId);
            
            // Tính tổng tiền gốc và sau khuyến mãi
            const subtotalOriginal = items.reduce((sum, item) => sum + (item.thanh_tien_goc || item.thanh_tien), 0);
            const subtotalAfterPromotion = items.reduce((sum, item) => sum + (item.thanh_tien_khuyen_mai || item.thanh_tien), 0);
            const totalDiscount = subtotalOriginal - subtotalAfterPromotion;
            const itemCount = items.reduce((sum, item) => sum + item.so_luong, 0);
            
            // Tính phí vận chuyển - MỚI
            const FREE_SHIPPING_THRESHOLD = 200000; // 200,000 VND
            const SHIPPING_FEE = 30000; // 30,000 VND
            
            const shippingFee = subtotalAfterPromotion >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
            const isFreeShipping = subtotalAfterPromotion >= FREE_SHIPPING_THRESHOLD;
            const amountToFreeShipping = isFreeShipping ? 0 : FREE_SHIPPING_THRESHOLD - subtotalAfterPromotion;
            
            // Tổng cuối cùng
            const finalTotal = subtotalAfterPromotion + shippingFee;
            
            const appliedPromotion = await CartController.getAppliedPromotion(cartId);
            
            return {
                items,
                subtotalOriginal,
                subtotalAfterPromotion,
                totalDiscount,
                shippingFee,
                isFreeShipping,
                amountToFreeShipping,
                finalTotal,
                itemCount,
                appliedPromotion,
                hasDiscount: totalDiscount > 0,
                // Thông tin phí vận chuyển
                shipping: {
                    fee: shippingFee,
                    isFree: isFreeShipping,
                    threshold: FREE_SHIPPING_THRESHOLD,
                    amountToFree: amountToFreeShipping
                }
            };
        } catch (error) {
            console.error('Error getting cart summary:', error);
            throw error;
        }
    }

    // Áp dụng khuyến mãi cho giỏ hàng - MỚI
    static async applyPromotionToCart(cartId, promotionId, cartItems) {
        try {
            // Lưu thông tin khuyến mãi áp dụng vào session hoặc database
            await CartController.saveAppliedPromotion(cartId, promotionId);
            
            // Tính toán lại giá với khuyến mãi
            const promotionResult = await KhuyenMai.tinhKhuyenMaiChoGioHang(cartItems, promotionId);
            
            return {
                success: true,
                promotion: promotionResult.promotion,
                updatedItems: promotionResult.updatedItems,
                totalSavings: promotionResult.totalDiscount,
                newTotal: promotionResult.totalFinal,
                applicableItems: promotionResult.applicableItemsCount
            };
        } catch (error) {
            console.error('Error applying promotion to cart:', error);
            throw error;
        }
    }

    // Loại bỏ khuyến mãi khỏi giỏ hàng - MỚI
    static async removePromotionFromCart(cartId) {
        try {
            // Xóa thông tin khuyến mãi đã áp dụng
            await CartController.removeAppliedPromotion(cartId);
            return { success: true };
        } catch (error) {
            console.error('Error removing promotion from cart:', error);
            throw error;
        }
    }

    // Kiểm tra khả năng áp dụng khuyến mãi - MỚI
    static async checkPromotionApplicability(promotionId, cartItems) {
        try {
            const applicableItems = [];
            
            for (const item of cartItems) {
                const isApplicable = await KhuyenMaiSanPham.kiemTraSanPhamTrongKhuyenMai(promotionId, item.id_san_pham);
                if (isApplicable) {
                    applicableItems.push(item);
                }
            }
            
            return applicableItems;
        } catch (error) {
            console.error('Error checking promotion applicability:', error);
            return [];
        }
    }

    // Lấy khuyến mãi có thể áp dụng - MỚI
    static async getAvailablePromotions(cartItems) {
        try {
            return await KhuyenMai.layKhuyenMaiCoTheApDungChoGioHang(cartItems);
        } catch (error) {
            console.error('Error getting available promotions:', error);
            return [];
        }
    }

    // Lưu thông tin khuyến mãi áp dụng - MỚI
    static async saveAppliedPromotion(cartId, promotionId) {
        try {
            // Có thể lưu vào database hoặc cache
            // Ở đây tôi sử dụng database table gio_hang_khuyen_mai
            const [result] = await require('../config/database').promisePool.execute(`
                INSERT INTO gio_hang_khuyen_mai (id_gio_hang, id_khuyen_mai, ngay_ap_dung) 
                VALUES (?, ?, NOW())
                ON DUPLICATE KEY UPDATE 
                id_khuyen_mai = VALUES(id_khuyen_mai),
                ngay_ap_dung = NOW()
            `, [cartId, promotionId]);
            return result;
        } catch (error) {
            console.error('Error saving applied promotion:', error);
            throw error;
        }
    }

    // Lấy khuyến mãi đang áp dụng - MỚI
    static async getAppliedPromotion(cartId) {
        try {
            const [rows] = await require('../config/database').promisePool.execute(`
                SELECT km.*
                FROM gio_hang_khuyen_mai ghkm
                JOIN khuyen_mai km ON ghkm.id_khuyen_mai = km.id
                WHERE ghkm.id_gio_hang = ?
                AND CURDATE() BETWEEN km.ngay_bat_dau AND km.ngay_ket_thuc
                LIMIT 1
            `, [cartId]);
            return rows[0] || null;
        } catch (error) {
            console.error('Error getting applied promotion:', error);
            return null;
        }
    }

    // Xóa khuyến mãi đã áp dụng - MỚI
    static async removeAppliedPromotion(cartId) {
        try {
            const [result] = await require('../config/database').promisePool.execute(
                'DELETE FROM gio_hang_khuyen_mai WHERE id_gio_hang = ?',
                [cartId]
            );
            return result;
        } catch (error) {
            console.error('Error removing applied promotion:', error);
            throw error;
        }
    }

    // Thêm sản phẩm vào giỏ hàng
    static async addToCart(req, res) {
        try {
            const { productId, sizeId, quantity = 1 } = req.body;
            const userId = req.session.user.id;

            console.log('=== ADD TO CART DEBUG ===');
            console.log('Request body:', req.body);
            console.log('User ID:', userId);
            console.log('Product ID:', productId);
            console.log('Size ID:', sizeId);
            console.log('Quantity:', quantity);

            // Validate input
            if (!productId || !sizeId) {
                console.log('Missing productId or sizeId');
                return res.status(400).json({ 
                    success: false, 
                    message: 'Thiếu thông tin sản phẩm hoặc kích thước' 
                });
            }

            // Kiểm tra sản phẩm tồn tại
            const product = await SanPham.findById(productId);
            if (!product) {
                console.log('Product not found:', productId);
                return res.status(404).json({ 
                    success: false, 
                    message: 'Sản phẩm không tồn tại' 
                });
            }

            // Kiểm tra kích thước tồn tại
            const size = await KichThuoc.findById(sizeId);
            if (!size) {
                console.log('Size not found:', sizeId);
                return res.status(404).json({ 
                    success: false, 
                    message: 'Kích thước không tồn tại' 
                });
            }

            // Kiểm tra tồn kho
            const stockCheck = await QuanLyKho.checkStock(productId, sizeId, parseInt(quantity));
            if (!stockCheck.available) {
                console.log('Stock check failed:', stockCheck);
                return res.status(400).json({ 
                    success: false, 
                    message: stockCheck.message 
                });
            }

            // Lấy hoặc tạo giỏ hàng
            const cart = await CartController.getOrCreateCart(userId);
            console.log('Cart:', cart);

            // Kiểm tra sản phẩm đã có trong giỏ hàng chưa
            const existingItem = await GioHangChiTiet.findInCart(cart.id, productId, sizeId);
            console.log('Existing item:', existingItem);
            
            if (existingItem) {
                // Nếu đã có, kiểm tra tổng số lượng sau khi cộng thêm
                const newTotalQuantity = existingItem.so_luong + parseInt(quantity);
                const totalStockCheck = await QuanLyKho.checkStock(productId, sizeId, newTotalQuantity);
                
                if (!totalStockCheck.available) {
                    return res.status(400).json({ 
                        success: false, 
                        message: `Chỉ còn ${totalStockCheck.currentStock} sản phẩm, bạn đã có ${existingItem.so_luong} trong giỏ hàng` 
                    });
                }
                
                // Cập nhật số lượng
                await GioHangChiTiet.updateQuantity(existingItem.id, newTotalQuantity);
                console.log('Updated existing item quantity to:', newTotalQuantity);
            } else {
                // Thêm mới vào giỏ hàng
                const addResult = await GioHangChiTiet.addToCart({
                    id_gio_hang: cart.id,
                    id_san_pham: productId,
                    id_kich_thuoc: sizeId,
                    so_luong: parseInt(quantity)
                });
                console.log('Added new item to cart:', addResult);
            }

            // Lấy số lượng sản phẩm trong giỏ hàng
            const cartCount = await GioHangChiTiet.getCartItemCount(cart.id);
            console.log('Cart count:', cartCount);

            res.json({ 
                success: true, 
                message: `Đã thêm ${quantity} sản phẩm vào giỏ hàng`,
                cartCount
            });
        } catch (error) {
            console.error('Add to cart error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Lỗi máy chủ: ' + error.message 
            });
        }
    }

    // Cập nhật số lượng sản phẩm trong giỏ hàng - CẬP NHẬT
    static async updateQuantity(itemId, quantity, userId) {
        try {
            if (!itemId || quantity < 1) {
                return { 
                    success: false, 
                    message: 'Thông tin không hợp lệ' 
                };
            }

            // Kiểm tra quyền sở hữu item
            const item = await GioHangChiTiet.findById(itemId);
            if (!item) {
                return { 
                    success: false, 
                    message: 'Sản phẩm không tồn tại trong giỏ hàng' 
                };
            }

            // Kiểm tra giỏ hàng thuộc về user
            const cart = await GioHang.getByAccount(userId);
            if (!cart || item.id_gio_hang !== cart.id) {
                return { 
                    success: false, 
                    message: 'Không có quyền thực hiện thao tác này' 
                };
            }

            // Kiểm tra tồn kho trước khi cập nhật
            const stockCheck = await QuanLyKho.checkStock(item.id_san_pham, item.id_kich_thuoc, parseInt(quantity));
            if (!stockCheck.available) {
                return { 
                    success: false, 
                    message: stockCheck.message 
                };
            }

            // Cập nhật số lượng
            await GioHangChiTiet.updateQuantity(itemId, parseInt(quantity));

            // Tính lại tổng tiền với khuyến mãi và phí vận chuyển
            const summary = await CartController.getCartSummaryWithPromotion(cart.id);

            return { 
                success: true, 
                message: 'Cập nhật số lượng thành công',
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
            };
        } catch (error) {
            console.error('Update quantity error:', error);
            return { 
                success: false, 
                message: 'Lỗi máy chủ' 
            };
        }
    }

    // Xóa sản phẩm khỏi giỏ hàng
    static async removeFromCart(req, res) {
        try {
            const { itemId } = req.params;
            const userId = req.session.user.id;

            // Kiểm tra quyền sở hữu item
            const item = await GioHangChiTiet.findById(itemId);
            if (!item) {
                return res.status(404).json({ 
                    success: false, 
                    message: 'Sản phẩm không tồn tại trong giỏ hàng' 
                });
            }

            // Kiểm tra giỏ hàng thuộc về user
            const cart = await GioHang.getByAccount(userId);
            if (!cart || item.id_gio_hang !== cart.id) {
                return res.status(403).json({ 
                    success: false, 
                    message: 'Không có quyền thực hiện thao tác này' 
                });
            }

            // Xóa sản phẩm
            await GioHangChiTiet.delete(itemId);

            // Tính lại tổng tiền
            const total = await GioHangChiTiet.getCartTotal(cart.id);
            const cartCount = await GioHangChiTiet.getCartItemCount(cart.id);

            res.json({ 
                success: true, 
                message: 'Đã xóa sản phẩm khỏi giỏ hàng',
                total,
                cartCount
            });
        } catch (error) {
            console.error('Remove from cart error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Lỗi máy chủ' 
            });
        }
    }

    // Xóa toàn bộ giỏ hàng
    static async clearCart(req, res) {
        try {
            const userId = req.session.user.id;
            const cart = await GioHang.getByAccount(userId);

            if (cart) {
                await GioHangChiTiet.clearCart(cart.id);
            }

            res.json({ 
                success: true, 
                message: 'Đã xóa toàn bộ giỏ hàng' 
            });
        } catch (error) {
            console.error('Clear cart error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Lỗi máy chủ' 
            });
        }
    }

    // Lấy số lượng sản phẩm trong giỏ hàng (cho header)
    static async getCartCount(req, res) {
        try {
            const userId = req.session.user.id;
            const cart = await GioHang.getByAccount(userId);
            
            let count = 0;
            if (cart) {
                count = await GioHangChiTiet.getCartItemCount(cart.id);
            }

            res.json({ 
                success: true, 
                count 
            });
        } catch (error) {
            console.error('Get cart count error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Lỗi máy chủ' 
            });
        }
    }
}

module.exports = CartController;
