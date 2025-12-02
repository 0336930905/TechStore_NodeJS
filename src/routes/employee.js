const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const EmployeeController = require('../controllers/employeeController');

// Middleware kiểm tra quyền nhân viên
router.use(auth.requireEmployee);

// Dashboard nhân viên
router.get('/dashboard', EmployeeController.dashboard);

// Quản lý đơn hàng
router.get('/orders', EmployeeController.orders);
router.get('/orders/:id', EmployeeController.orderDetail);
router.post('/orders/:id/status', EmployeeController.updateOrderStatus);
router.post('/orders/:id/assign', EmployeeController.assignOrder);

// Quản lý kho
router.get('/inventory', EmployeeController.inventory);
router.post('/inventory/update-stock', EmployeeController.updateStock);

module.exports = router;
