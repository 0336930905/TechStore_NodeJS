const express = require('express');
const router = express.Router();
const AuthController = require('../controllers/authController');

// Middleware to set current path for navigation
router.use((req, res, next) => {
    res.locals.currentPath = req.path;
    next();
});

// Trang đăng nhập
router.get('/login', AuthController.showLogin);
router.post('/login', AuthController.login);

// Trang đăng ký
router.get('/register', AuthController.showRegister);
router.post('/register', AuthController.register);

// Đăng xuất
router.get('/logout', AuthController.logout);
router.post('/logout', AuthController.logout);

// Quên mật khẩu
router.get('/forgot-password', AuthController.showForgotPassword);
router.post('/forgot-password', AuthController.forgotPassword);

module.exports = router;
