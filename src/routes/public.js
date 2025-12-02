const express = require('express');
const router = express.Router();
const PublicController = require('../controllers/publicController');

// Middleware to set current path for navigation
router.use((req, res, next) => {
    res.locals.currentPath = req.path;
    next();
});

// Trang chủ
router.get('/', PublicController.home);

// Trang sản phẩm
router.get('/products', PublicController.products);

// Chi tiết sản phẩm
router.get('/product/:id', PublicController.productDetail);

// Trang giới thiệu
router.get('/about', PublicController.about);

// Trang liên hệ
router.get('/contact', PublicController.contact);

module.exports = router;
