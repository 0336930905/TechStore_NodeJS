const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const CartController = require('../controllers/cartController');
const AddressController = require('../controllers/addressController');
const CustomerController = require('../controllers/customerController-fixed');
const FavoriteController = require('../controllers/favoriteController');
const ReviewController = require('../controllers/reviewController');
const OrderController = require('../controllers/orderController');
const ChatController = require('../controllers/chatController');

// Middleware kiểm tra quyền khách hàng
router.use(auth.requireCustomer);

// Dashboard khách hàng  
router.get('/dashboard', CustomerController.dashboard);

// Thông tin cá nhân
router.get('/profile', CustomerController.showProfile);
router.post('/profile', CustomerController.updateProfile);

// Đổi mật khẩu
router.post('/change-password', CustomerController.changePassword);

// Đơn hàng của tôi
router.get('/orders', OrderController.index);
router.get('/orders/:id', OrderController.detail);
router.post('/orders/:id/cancel', OrderController.cancel);

// Sản phẩm yêu thích
router.get('/favorites', FavoriteController.index);
router.delete('/favorites/:id', FavoriteController.remove);
router.post('/favorites/clear', FavoriteController.clearAll);

// Wishlist (backward compatibility - same as favorites)
router.get('/wishlist', FavoriteController.index);
router.delete('/wishlist/:id', FavoriteController.remove);
router.post('/wishlist/clear', FavoriteController.clearAll);

// Đánh giá sản phẩm
router.get('/reviews', ReviewController.index);
router.get('/reviews/:productId', ReviewController.showReviewForm);
router.post('/reviews/:productId', ReviewController.submitReview);
router.delete('/reviews/:id', ReviewController.deleteReview);

// === GIỎ HÀNG ===
// Xem giỏ hàng
router.get('/cart', CartController.viewCart);
// Thêm sản phẩm vào giỏ hàng
router.post('/cart/add', CartController.addToCart);
// Cập nhật số lượng
router.put('/cart/update', CartController.updateQuantity);
// Xóa sản phẩm khỏi giỏ hàng
router.delete('/cart/remove/:itemId', CartController.removeFromCart);
// Xóa toàn bộ giỏ hàng
router.post('/cart/clear', CartController.clearCart);
// Lấy số lượng sản phẩm trong giỏ hàng
router.get('/cart/count', CartController.getCartCount);

// === QUẢN LÝ ĐỊA CHỈ ===
// Danh sách địa chỉ
router.get('/addresses', AddressController.index);

// Form thêm địa chỉ
router.get('/addresses/add', AddressController.showAdd);
router.post('/addresses', AddressController.create);

// Form sửa địa chỉ
router.get('/addresses/:id/edit', AddressController.showEdit);
router.post('/addresses/:id', AddressController.update);

// Xóa địa chỉ
router.delete('/addresses/:id', AddressController.delete);

// Đặt làm địa chỉ mặc định
router.post('/addresses/:id/set-default', AddressController.setDefault);

// API cho checkout
router.get('/api/addresses', AddressController.getAddressesApi);
router.get('/api/addresses/default', AddressController.getDefaultAddressApi);

// === CHAT SUPPORT ROUTES - TIN NHẮN HỖ TRỢ ===
// Bỏ requireLogin vì đã có auth.requireCustomer ở trên
router.get('/chat', ChatController.customerIndex);
router.post('/chat/create', ChatController.customerCreateChat);
router.get('/chat/unread-count', ChatController.getUnreadCount);
router.get('/chat/:chatId', ChatController.customerChatDetail);
router.post('/chat/:chatId/send', ChatController.customerSendMessage);
router.post('/chat/:chatId/reopen', ChatController.customerReopenChat);
router.get('/chat/:chatId/messages', ChatController.getNewMessages);

module.exports = router;
