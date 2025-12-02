const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const AdminReviewController = require('../controllers/adminReviewController');

// Middleware kiểm tra quyền admin
router.use(auth.requireAdmin);

// Routes quản lý đánh giá
router.get('/', AdminReviewController.index);
router.get('/statistics', AdminReviewController.statistics);
router.get('/export', AdminReviewController.exportReport);
router.get('/:id', AdminReviewController.show);
router.get('/delete/:id', AdminReviewController.delete);

// API routes
router.get('/api/product/:id_san_pham', AdminReviewController.getReviewsByProduct);
router.post('/api/status/:id', AdminReviewController.updateStatus);

module.exports = router;
