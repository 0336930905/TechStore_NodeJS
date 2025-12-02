const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const AdminInventoryController = require('../controllers/adminInventoryController');

// Middleware kiểm tra quyền admin
router.use(auth.requireAdmin);

// Route chính - Hiển thị danh sách kho hàng
router.get('/', AdminInventoryController.index);

// Route lịch sử xuất nhập kho
router.get('/history', AdminInventoryController.history);

// API routes mới
router.get('/api/stock-info', AdminInventoryController.getStockInfo);
router.get('/api/product-sizes/:id', AdminInventoryController.getProductSizes);
router.get('/api/product-sizes-with-stock/:id', AdminInventoryController.getProductSizesWithStock);

// Chức năng xuất nhập kho nhanh
router.post('/quick-import', AdminInventoryController.quickImport);
router.post('/quick-export', AdminInventoryController.quickExport);

module.exports = router;