const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const AdminReportsController = require('../controllers/adminReportsController');

// Middleware kiểm tra quyền admin
router.use(auth.requireAdmin);

// Route chính - Dashboard báo cáo
router.get('/', AdminReportsController.index);

// API routes cho charts
router.get('/api/revenue-chart', AdminReportsController.getRevenueChart);
router.get('/api/product-stats', AdminReportsController.getProductStats);
router.get('/api/customer-stats', AdminReportsController.getCustomerStats);
router.get('/api/order-trends', AdminReportsController.getOrderTrends);
router.get('/api/category-performance', AdminReportsController.getCategoryPerformance);
router.get('/api/monthly-comparison', AdminReportsController.getMonthlyComparison);

// Báo cáo chi tiết
router.get('/revenue', AdminReportsController.revenueReport);
router.get('/products', AdminReportsController.productReport);
router.get('/customers', AdminReportsController.customerReport);
router.get('/inventory', AdminReportsController.inventoryReport);

// Export báo cáo
router.get('/export/revenue', AdminReportsController.exportRevenue);
router.get('/export/products', AdminReportsController.exportProducts);
router.get('/export/customers', AdminReportsController.exportCustomers);

module.exports = router;