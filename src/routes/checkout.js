const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const CheckoutController = require('../controllers/checkoutController');

// Middleware kiểm tra quyền khách hàng
router.use(auth.requireCustomer);

// Hiển thị trang checkout
router.get('/', CheckoutController.showCheckout);

// Xử lý đặt hàng
router.post('/place-order', CheckoutController.placeOrder);

// Trang thành công
router.get('/success/:orderId', CheckoutController.orderSuccess);

module.exports = router;
