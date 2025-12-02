const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const AdminProductImageController = require('../controllers/adminProductImageController');

// Middleware kiểm tra quyền admin
router.use(auth.requireAdmin);

// Routes quản lý hình ảnh sản phẩm
router.get('/', AdminProductImageController.index);
router.get('/statistics', AdminProductImageController.statistics);

// Routes cho sản phẩm cụ thể
router.get('/product/:id', AdminProductImageController.show);
router.get('/product/:id/upload', AdminProductImageController.uploadForm);

// Upload hình ảnh (sử dụng middleware upload)
router.post('/product/:id/upload', (req, res) => {
    AdminProductImageController.uploadMiddleware(req, res, (err) => {
        if (err) {
            console.error('Lỗi upload:', err);
            return res.redirect(`/admin/product-images/product/${req.params.id}?error=${encodeURIComponent(err.message)}`);
        }
        AdminProductImageController.upload(req, res);
    });
});

// API routes
router.get('/api/product/:id/images', AdminProductImageController.getProductImages);
router.put('/api/image/:imageId', AdminProductImageController.update);
router.put('/api/image/:imageId/primary', AdminProductImageController.setPrimary);
router.delete('/api/image/:imageId', AdminProductImageController.delete);
router.put('/api/product/:id/reorder', AdminProductImageController.reorder);

module.exports = router;
