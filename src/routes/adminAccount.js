const express = require('express');
const router = express.Router();
const AdminAccountController = require('../controllers/adminAccountController');
const auth = require('../middleware/auth');

// Middleware để kiểm tra quyền admin
router.use(auth.requireAdmin);

// Hiển thị danh sách tài khoản
router.get('/', AdminAccountController.index);

// Form tạo tài khoản mới
router.get('/create', AdminAccountController.showCreateForm);
router.post('/create', AdminAccountController.create);

// Form cập nhật tài khoản
router.get('/edit/:id', AdminAccountController.showEditForm);
router.post('/edit/:id', AdminAccountController.update);

// Form đổi mật khẩu
router.get('/change-password/:id', AdminAccountController.showChangePasswordForm);
router.post('/change-password/:id', AdminAccountController.changePassword);

// Form khóa tài khoản
router.get('/lock/:id', AdminAccountController.showLockForm);
router.post('/lock/:id', AdminAccountController.lockAccount);

// Mở khóa tài khoản
router.get('/unlock/:id', AdminAccountController.unlockAccount);

// Xóa tài khoản (chỉ xóa những tài khoản chưa có liên kết)
router.get('/delete/:id', AdminAccountController.delete);

module.exports = router;
