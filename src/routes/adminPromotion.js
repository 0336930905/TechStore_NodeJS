const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const AdminPromotionController = require('../controllers/adminPromotionController');

// Middleware để kiểm tra quyền admin
router.use(auth.requireAdmin);

// API endpoint để lấy danh sách sản phẩm
router.get('/api/products', AdminPromotionController.getProductsApi);

// Danh sách khuyến mãi
router.get('/', AdminPromotionController.index);

// Form tạo khuyến mãi mới
router.get('/create', AdminPromotionController.showCreateForm);
router.post('/create', AdminPromotionController.create);

// Chi tiết khuyến mãi
router.get('/detail/:id', AdminPromotionController.detail);

// Chỉnh sửa khuyến mãi
router.get('/edit/:id', AdminPromotionController.showEditForm);
router.post('/edit/:id', AdminPromotionController.update);

// Quản lý sản phẩm trong khuyến mãi
router.get('/manage-products/:id', AdminPromotionController.manageProducts);
router.post('/add-products/:id', AdminPromotionController.addProducts);
router.get('/remove-product/:id/:productId', AdminPromotionController.removeProduct);

// Xóa khuyến mãi
router.get('/delete/:id', AdminPromotionController.delete);

module.exports = router;
