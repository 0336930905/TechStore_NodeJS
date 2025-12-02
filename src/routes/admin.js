const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');

// Import controllers
const AdminProductController = require('../controllers/adminProductController');

// Import models for direct route handling
const SanPham = require('../models/SanPham');
const QuanLyKho = require('../models/QuanLyKho');

// Middleware kiểm tra quyền admin
router.use(auth.requireAdmin);

// Import router quản lý tài khoản
const accountRoutes = require('../routes/adminAccount');
// Import router quản lý danh mục
const categoryRoutes = require('../routes/adminCategory');
// Import router quản lý sản phẩm
const productRoutes = require('../routes/adminProduct');
// Import router quản lý khuyến mãi
const promotionRoutes = require('../routes/adminPromotion');
// Import router quản lý kho hàng
const inventoryRoutes = require('./adminInventory');
// Import router quản lý đánh giá
const reviewRoutes = require('./adminReviews');
// Import router quản lý hình ảnh sản phẩm
const adminProductImageRoutes = require('./adminProductImages');

// Dashboard admin
router.get('/dashboard', (req, res) => {
    res.render('admin/dashboard', {
        title: 'Dashboard Admin',
        layout: 'layout/admin',
        user: req.session.user,
        currentPath: '/admin/dashboard'
    });
});

// Quản lý đơn hàng
router.get('/orders', (req, res) => {
    res.render('admin/orders', {
        title: 'Quản lý đơn hàng',
        layout: 'layout/admin',
        user: req.session.user,
        currentPath: '/admin/orders'
    });
});

// Sử dụng router quản lý tài khoản
router.use('/accounts', accountRoutes);

// Sử dụng router quản lý danh mục
router.use('/categories', categoryRoutes);

// Sử dụng router quản lý sản phẩm
router.use('/products', productRoutes);

// Sử dụng router quản lý khuyến mãi
router.use('/promotions', promotionRoutes);

// Sử dụng router quản lý kho hàng
router.use('/inventory', inventoryRoutes);

// Sử dụng router quản lý đánh giá
router.use('/reviews', reviewRoutes);

// Sử dụng router quản lý hình ảnh sản phẩm
router.use('/product-images', adminProductImageRoutes);

// Chuyển hướng từ /users sang /accounts
router.get('/users', (req, res) => {
    res.redirect('/admin/accounts');
});

module.exports = router;
