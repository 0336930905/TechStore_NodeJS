const express = require('express');
const router = express.Router();
const AdminCategoryController = require('../controllers/adminCategoryController');
const auth = require('../middleware/auth');

// Middleware để kiểm tra quyền admin
router.use(auth.requireAdmin);

// Hiển thị danh sách danh mục
router.get('/', AdminCategoryController.index);

// Form tạo danh mục mới
router.get('/create', AdminCategoryController.showCreateForm);
router.post('/create', AdminCategoryController.create);

// Form cập nhật danh mục
router.get('/edit/:id', AdminCategoryController.showEditForm);
router.post('/edit/:id', AdminCategoryController.update);

// Xóa danh mục
router.get('/delete/:id', AdminCategoryController.delete);

module.exports = router;
