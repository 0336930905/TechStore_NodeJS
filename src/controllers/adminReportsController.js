const DonHang = require('../models/DonHang');
const DonHangChiTiet = require('../models/DonHangChiTiet');
const SanPham = require('../models/SanPham');
const TaiKhoan = require('../models/TaiKhoan');
const QuanLyKho = require('../models/QuanLyKho');
const LichSuKho = require('../models/LichSuKho');
const DanhMuc = require('../models/DanhMuc');

class AdminReportsController {
    // Dashboard báo cáo chính
    static async index(req, res) {
        try {
            const { period = '30', start_date, end_date } = req.query;
            
            // Xác định khoảng thời gian
            const dates = AdminReportsController.calculateDateRange(period, start_date, end_date);
            
            // Khởi tạo các giá trị mặc định để tránh lỗi undefined
            const defaultRevenueStats = {
                totalRevenue: 0,
                periodRevenue: 0,
                periodOrders: 0,
                monthlyRevenue: [],
                growth: { rate: 0, direction: 'neutral' },
                paymentStats: [],
                totalShipping: 0,
                averageOrderValue: 0
            };
            
            const defaultProductStats = {
                totalProducts: 0,
                bestSellingProducts: [],
                categoryStats: [],
                sizeStats: [],
                productsWithoutImages: 0,
                unsoldProducts: 0,
                totalCategories: 0
            };
            
            const defaultCustomerStats = {
                totalCustomers: 0,
                totalAdmins: 0,
                totalEmployees: 0,
                customersWithOrders: 0,
                vipCustomers: [],
                recentRegistrations: [],
                blockedAccounts: 0,
                totalAccounts: 0
            };
            
            const defaultOrderStats = {
                orderStats: [],
                monthlyStats: [],
                employeeStats: [],
                unprocessedOrders: 0,
                periodStats: null
            };
            
            const defaultInventoryStats = {
                totalStock: 0,
                lowStockCount: 0,
                lowStockItems: [],
                stockByCategory: [],
                inventoryHistory: {},
                outOfStockCount: 0
            };
            
            const defaultRevenueChart = {
                labels: [],
                datasets: []
            };

            // Lấy tất cả thống kê tổng quan với error handling
            let revenueStats, productStats, customerStats, orderStats, inventoryStats;
            let recentOrders = [], topProducts = [], lowStockProducts = [], revenueChart = defaultRevenueChart, categoryStats = [];
            
            try {
                [
                    revenueStats,
                    productStats,
                    customerStats,
                    orderStats,
                    inventoryStats,
                    recentOrders,
                    topProducts,
                    lowStockProducts,
                    revenueChart,
                    categoryStats
                ] = await Promise.allSettled([
                    AdminReportsController.getRevenueStatistics(dates.startDate, dates.endDate),
                    AdminReportsController.getProductStatistics(),
                    AdminReportsController.getCustomerStatistics(),
                    AdminReportsController.getOrderStatistics(dates.startDate, dates.endDate),
                    AdminReportsController.getInventoryStatistics(),
                    AdminReportsController.getRecentOrders(),
                    AdminReportsController.getTopProducts(5, dates.startDate, dates.endDate),
                    AdminReportsController.getLowStockProducts(10),
                    AdminReportsController.getRevenueChartData(dates.startDate, dates.endDate),
                    AdminReportsController.getCategoryStatistics()
                ]).then(results => results.map((result, index) => {
                    if (result.status === 'fulfilled') {
                        return result.value;
                    } else {
                        console.error(`Error in promise ${index}:`, result.reason);
                        // Trả về giá trị mặc định tương ứng
                        const defaults = [
                            defaultRevenueStats,
                            defaultProductStats,
                            defaultCustomerStats,
                            defaultOrderStats,
                            defaultInventoryStats,
                            [],
                            [],
                            [],
                            defaultRevenueChart,
                            []
                        ];
                        return defaults[index];
                    }
                }));
            } catch (error) {
                console.error('Error in Promise.allSettled:', error);
                revenueStats = defaultRevenueStats;
                productStats = defaultProductStats;
                customerStats = defaultCustomerStats;
                orderStats = defaultOrderStats;
                inventoryStats = defaultInventoryStats;
            }

            // Đảm bảo tất cả dữ liệu đều có giá trị hợp lệ
            revenueStats = { ...defaultRevenueStats, ...revenueStats };
            productStats = { ...defaultProductStats, ...productStats };
            customerStats = { ...defaultCustomerStats, ...customerStats };
            orderStats = { ...defaultOrderStats, ...orderStats };
            inventoryStats = { ...defaultInventoryStats, ...inventoryStats };

            res.render('admin/reports/index', {
                title: 'Báo cáo thống kê',
                revenueStats,
                productStats,
                customerStats,
                orderStats,
                inventoryStats,
                recentOrders: recentOrders || [],
                topProducts: topProducts || [],
                lowStockProducts: lowStockProducts || [],
                revenueChart: revenueChart || defaultRevenueChart,
                categoryStats: categoryStats || [],
                period,
                startDate: dates.startDate,
                endDate: dates.endDate,
                formatters: AdminReportsController.getFormatters(),
                currentPath: '/admin/reports',
                layout: 'layout/admin'
            });

        } catch (error) {
            console.error('Lỗi khi tải dashboard báo cáo:', error);
            
            // Render với dữ liệu mặc định an toàn
            res.status(500).render('admin/reports/index', {
                title: 'Báo cáo thống kê',
                error: 'Không thể tải dữ liệu báo cáo',
                revenueStats: {
                    totalRevenue: 0,
                    periodRevenue: 0,
                    periodOrders: 0,
                    monthlyRevenue: [],
                    growth: { rate: 0, direction: 'neutral' },
                    paymentStats: [],
                    totalShipping: 0,
                    averageOrderValue: 0
                },
                productStats: {
                    totalProducts: 0,
                    bestSellingProducts: [],
                    categoryStats: [],
                    sizeStats: [],
                    productsWithoutImages: 0,
                    unsoldProducts: 0,
                    totalCategories: 0
                },
                customerStats: {
                    totalCustomers: 0,
                    totalAdmins: 0,
                    totalEmployees: 0,
                    customersWithOrders: 0,
                    vipCustomers: [],
                    recentRegistrations: [],
                    blockedAccounts: 0,
                    totalAccounts: 0
                },
                orderStats: {
                    orderStats: [],
                    monthlyStats: [],
                    employeeStats: [],
                    unprocessedOrders: 0,
                    periodStats: null
                },
                inventoryStats: {
                    totalStock: 0,
                    lowStockCount: 0,
                    lowStockItems: [],
                    stockByCategory: [],
                    inventoryHistory: {},
                    outOfStockCount: 0
                },
                recentOrders: [],
                topProducts: [],
                lowStockProducts: [],
                revenueChart: { labels: [], datasets: [] },
                categoryStats: [],
                period: '30',
                startDate: null,
                endDate: null,
                formatters: AdminReportsController.getFormatters(),
                currentPath: '/admin/reports',
                layout: 'layout/admin'
            });
        }
    }

    // Thêm các helper methods để tránh trùng lặp code
    static async getRecentOrders() {
        try {
            // Placeholder - implement theo cấu trúc DonHang model của bạn
            return [];
        } catch (error) {
            console.error('Error getting recent orders:', error);
            return [];
        }
    }

    static async getTopProducts(limit = 5, startDate = null, endDate = null) {
        try {
            // Placeholder - implement theo cấu trúc DonHangChiTiet model của bạn
            return [];
        } catch (error) {
            console.error('Error getting top products:', error);
            return [];
        }
    }

    static async getLowStockProducts(limit = 10) {
        try {
            // Placeholder - implement theo cấu trúc QuanLyKho model của bạn
            return [];
        } catch (error) {
            console.error('Error getting low stock products:', error);
            return [];
        }
    }

    static async getCategoryStatistics() {
        try {
            // Placeholder - implement theo cấu trúc DonHangChiTiet model của bạn
            return [];
        } catch (error) {
            console.error('Error getting category statistics:', error);
            return [];
        }
    }

    // Thống kê doanh thu
    static async getRevenueStatistics(startDate = null, endDate = null) {
        try {
            // Khởi tạo giá trị mặc định
            let totalRevenue = 0;
            let periodRevenue = 0;
            let periodOrders = 0;
            let monthlyRevenue = [];
            let paymentStats = [];
            let totalShipping = 0;

            // Thử gọi các methods - nếu không tồn tại sẽ fallback
            try {
                if (DonHang.getTotalRevenue) {
                    totalRevenue = await DonHang.getTotalRevenue();
                }
            } catch (error) {
                console.log('getTotalRevenue method not found, using default value');
            }

            try {
                if (DonHang.getDetailedReport && startDate && endDate) {
                    const periodData = await DonHang.getDetailedReport({
                        start_date: startDate,
                        end_date: endDate,
                        trang_thai: 'da_giao'
                    });
                    periodRevenue = periodData.tong_doanh_thu || 0;
                    periodOrders = periodData.don_thanh_cong || 0;
                }
            } catch (error) {
                console.log('getDetailedReport method not found, using default values');
            }

            try {
                if (DonHangChiTiet.getMonthlyRevenue) {
                    monthlyRevenue = await DonHangChiTiet.getMonthlyRevenue();
                }
            } catch (error) {
                console.log('getMonthlyRevenue method not found, using default value');
            }

            try {
                if (DonHang.getPaymentMethodStats) {
                    paymentStats = await DonHang.getPaymentMethodStats();
                }
            } catch (error) {
                console.log('getPaymentMethodStats method not found, using default value');
            }

            // Tính tăng trưởng
            const growth = AdminReportsController.calculateGrowth(monthlyRevenue);

            return {
                totalRevenue,
                periodRevenue,
                periodOrders,
                monthlyRevenue,
                growth,
                paymentStats,
                totalShipping,
                averageOrderValue: periodOrders > 0 ? (periodRevenue / periodOrders) : 0
            };
            
        } catch (error) {
            console.error('Lỗi khi lấy thống kê doanh thu:', error);
            return {
                totalRevenue: 0,
                periodRevenue: 0,
                periodOrders: 0,
                monthlyRevenue: [],
                growth: { rate: 0, direction: 'neutral' },
                paymentStats: [],
                totalShipping: 0,
                averageOrderValue: 0
            };
        }
    }

    // Thống kê sản phẩm
    static async getProductStatistics() {
        try {
            let totalProducts = 0;
            let bestSellingProducts = [];
            let categoryStats = [];
            
            try {
                if (SanPham.count) {
                    totalProducts = await SanPham.count();
                }
            } catch (error) {
                console.log('SanPham.count method not found');
            }

            try {
                if (DonHangChiTiet.getBestSellingProducts) {
                    bestSellingProducts = await DonHangChiTiet.getBestSellingProducts(10);
                }
            } catch (error) {
                console.log('getBestSellingProducts method not found');
            }

            try {
                if (DonHangChiTiet.getCategoryStatistics) {
                    categoryStats = await DonHangChiTiet.getCategoryStatistics();
                }
            } catch (error) {
                console.log('getCategoryStatistics method not found');
            }

            return {
                totalProducts,
                bestSellingProducts,
                categoryStats,
                sizeStats: [],
                productsWithoutImages: 0,
                unsoldProducts: 0,
                totalCategories: categoryStats.length
            };
            
        } catch (error) {
            console.error('Lỗi khi lấy thống kê sản phẩm:', error);
            return {
                totalProducts: 0,
                bestSellingProducts: [],
                categoryStats: [],
                sizeStats: [],
                productsWithoutImages: 0,
                unsoldProducts: 0,
                totalCategories: 0
            };
        }
    }

    // Thống kê tài khoản
    static async getCustomerStatistics() {
        try {
            const totalCustomers = await TaiKhoan.countByRole('khach_hang');
            const totalAdmins = await TaiKhoan.countByRole('admin');
            const totalEmployees = await TaiKhoan.countByRole('nhan_vien');
            
            // Khách hàng có đơn hàng
            const [customersWithOrders] = await require('../config/database').promisePool.execute(`
                SELECT COUNT(DISTINCT id_tai_khoan) as count 
                FROM don_hang 
                WHERE trang_thai != 'huy'
            `);
            
            // Khách hàng VIP (có nhiều đơn hàng)
            const [vipCustomers] = await require('../config/database').promisePool.execute(`
                SELECT tk.ho_ten, tk.email, COUNT(dh.id) as so_don_hang, 
                       SUM(dh.tong_tien) as tong_chi_tieu
                FROM tai_khoan tk
                INNER JOIN don_hang dh ON tk.id = dh.id_tai_khoan
                WHERE dh.trang_thai = 'da_giao' AND tk.vai_tro = 'khach_hang'
                GROUP BY tk.id
                HAVING so_don_hang >= 3
                ORDER BY tong_chi_tieu DESC
                LIMIT 10
            `);
            
            // Tài khoản đăng ký gần đây
            const [recentRegistrations] = await require('../config/database').promisePool.execute(`
                SELECT DATE(ngay_tao) as ngay, COUNT(*) as so_dang_ky
                FROM tai_khoan 
                WHERE ngay_tao >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
                GROUP BY DATE(ngay_tao)
                ORDER BY ngay DESC
            `);
            
            // Tài khoản bị khóa
            const [blockedAccounts] = await require('../config/database').promisePool.execute(`
                SELECT COUNT(*) as count 
                FROM tai_khoan 
                WHERE trang_thai_tai_khoan = 0
            `);
            
            return {
                totalCustomers,
                totalAdmins,
                totalEmployees,
                customersWithOrders: customersWithOrders[0].count,
                vipCustomers,
                recentRegistrations,
                blockedAccounts: blockedAccounts[0].count,
                totalAccounts: totalCustomers + totalAdmins + totalEmployees
            };
            
        } catch (error) {
            console.error('Lỗi khi lấy thống kê tài khoản:', error);
            return {
                totalCustomers: 0,
                totalAdmins: 0,
                totalEmployees: 0,
                customersWithOrders: 0,
                vipCustomers: [],
                recentRegistrations: [],
                blockedAccounts: 0,
                totalAccounts: 0
            };
        }
    }

    // Thống kê đơn hàng
    static async getOrderStatistics(startDate = null, endDate = null) {
        try {
            const orderStats = await DonHang.getDetailedStats();
            const monthlyStats = await DonHang.getMonthlyStats();
            const employeeStats = await DonHang.getEmployeeStats();
            const unprocessedOrders = await DonHang.getUnprocessedOrders();
            
            // Thống kê theo khoảng thời gian nếu có
            let periodStats = null;
            if (startDate && endDate) {
                periodStats = await DonHang.getDetailedReport({
                    start_date: startDate,
                    end_date: endDate
                });
            }
            
            return {
                orderStats,
                monthlyStats,
                employeeStats,
                unprocessedOrders: unprocessedOrders.length,
                periodStats
            };
            
        } catch (error) {
            console.error('Lỗi khi lấy thống kê đơn hàng:', error);
            return {
                orderStats: [],
                monthlyStats: [],
                employeeStats: [],
                unprocessedOrders: 0,
                periodStats: null
            };
        }
    }

    // Thống kê kho hàng
    static async getInventoryStatistics() {
        try {
            const totalStock = await QuanLyKho.getTotalStock();
            const lowStockItems = await QuanLyKho.getLowStock(10);
            const stockByCategory = await QuanLyKho.getStockByCategory();
            const inventoryHistory = await LichSuKho.getStats();
            
            return {
                totalStock,
                lowStockCount: lowStockItems.length,
                lowStockItems,
                stockByCategory,
                inventoryHistory,
                outOfStockCount: lowStockItems.filter(item => item.so_luong === 0).length
            };
            
        } catch (error) {
            console.error('Lỗi khi lấy thống kê kho hàng:', error);
            return {
                totalStock: 0,
                lowStockCount: 0,
                lowStockItems: [],
                stockByCategory: [],
                inventoryHistory: {},
                outOfStockCount: 0
            };
        }
    }

    // API - Lấy dữ liệu biểu đồ doanh thu
    static async getRevenueChart(req, res) {
        try {
            const { period = '30', start_date, end_date } = req.query;
            const dates = AdminReportsController.calculateDateRange(period, start_date, end_date);
            
            const chartData = await AdminReportsController.getRevenueChartData(dates.startDate, dates.endDate);
            
            res.json({
                success: true,
                data: chartData
            });
            
        } catch (error) {
            console.error('Lỗi khi lấy dữ liệu biểu đồ doanh thu:', error);
            res.json({
                success: false,
                message: 'Không thể lấy dữ liệu biểu đồ',
                data: { labels: [], datasets: [] }
            });
        }
    }

    // API - Thống kê sản phẩm
    static async getProductStats(req, res) {
        try {
            const stats = await AdminReportsController.getProductStatistics();
            res.json({ success: true, data: stats });
        } catch (error) {
            console.error('Lỗi API thống kê sản phẩm:', error);
            res.json({ success: false, message: 'Không thể lấy thống kê sản phẩm' });
        }
    }

    // API - Thống kê khách hàng
    static async getCustomerStats(req, res) {
        try {
            const stats = await AdminReportsController.getCustomerStatistics();
            res.json({ success: true, data: stats });
        } catch (error) {
            console.error('Lỗi API thống kê khách hàng:', error);
            res.json({ success: false, message: 'Không thể lấy thống kê khách hàng' });
        }
    }

    // API - Xu hướng đơn hàng
    static async getOrderTrends(req, res) {
        try {
            const { period = '12' } = req.query;
            const monthlyStats = await DonHang.getMonthlyStats();
            
            res.json({
                success: true,
                data: monthlyStats.slice(0, parseInt(period))
            });
        } catch (error) {
            console.error('Lỗi API xu hướng đơn hàng:', error);
            res.json({ success: false, message: 'Không thể lấy xu hướng đơn hàng' });
        }
    }

    // API - Hiệu suất danh mục
    static async getCategoryPerformance(req, res) {
        try {
            const categoryStats = await DonHangChiTiet.getCategoryStatistics();
            res.json({ success: true, data: categoryStats });
        } catch (error) {
            console.error('Lỗi API hiệu suất danh mục:', error);
            res.json({ success: false, message: 'Không thể lấy hiệu suất danh mục' });
        }
    }

    // API - So sánh tháng
    static async getMonthlyComparison(req, res) {
        try {
            const currentMonth = new Date().getMonth() + 1;
            const currentYear = new Date().getFullYear();
            const lastMonth = currentMonth === 1 ? 12 : currentMonth - 1;
            const lastMonthYear = currentMonth === 1 ? currentYear - 1 : currentYear;
            
            const [currentStats, lastStats] = await Promise.all([
                DonHang.getDetailedReport({
                    start_date: `${currentYear}-${currentMonth.toString().padStart(2, '0')}-01`,
                    end_date: `${currentYear}-${currentMonth.toString().padStart(2, '0')}-31`
                }),
                DonHang.getDetailedReport({
                    start_date: `${lastMonthYear}-${lastMonth.toString().padStart(2, '0')}-01`,
                    end_date: `${lastMonthYear}-${lastMonth.toString().padStart(2, '0')}-31`
                })
            ]);
            
            res.json({
                success: true,
                data: {
                    current: currentStats,
                    previous: lastStats,
                    growth: AdminReportsController.calculateGrowthRate(
                        currentStats.tong_doanh_thu,
                        lastStats.tong_doanh_thu
                    )
                }
            });
        } catch (error) {
            console.error('Lỗi API so sánh tháng:', error);
            res.json({ success: false, message: 'Không thể lấy dữ liệu so sánh' });
        }
    }

    // Utility functions
    static calculateDateRange(period, startDate = null, endDate = null) {
        if (startDate && endDate) {
            return { startDate, endDate };
        }
        
        const today = new Date();
        const days = parseInt(period) || 30;
        const start = new Date(today.getTime() - (days * 24 * 60 * 60 * 1000));
        
        return {
            startDate: start.toISOString().split('T')[0],
            endDate: today.toISOString().split('T')[0]
        };
    }

    static calculateGrowth(monthlyData) {
        if (!monthlyData || !Array.isArray(monthlyData) || monthlyData.length < 2) {
            return { rate: 0, direction: 'neutral' };
        }
        
        const current = monthlyData[0]?.doanh_thu || 0;
        const previous = monthlyData[1]?.doanh_thu || 0;
        
        if (previous === 0) {
            return { 
                rate: current > 0 ? 100 : 0, 
                direction: current > 0 ? 'up' : 'neutral' 
            };
        }
        
        const rate = ((current - previous) / previous) * 100;
        return {
            rate: Math.abs(rate).toFixed(1),
            direction: rate > 0 ? 'up' : rate < 0 ? 'down' : 'neutral'
        };
    }

    static calculateGrowthRate(current, previous) {
        if (previous === 0) {
            return current > 0 ? 100 : 0;
        }
        return ((current - previous) / previous) * 100;
    }

    static async getRevenueChartData(startDate, endDate) {
        try {
            const [dailyRevenue] = await require('../config/database').promisePool.execute(`
                SELECT 
                    DATE(dh.ngay_dat) as ngay,
                    SUM(dh.tong_tien) as doanh_thu,
                    COUNT(*) as so_don_hang
                FROM don_hang dh
                WHERE DATE(dh.ngay_dat) BETWEEN ? AND ? 
                  AND dh.trang_thai = 'da_giao'
                GROUP BY DATE(dh.ngay_dat)
                ORDER BY ngay ASC
            `, [startDate, endDate]);

            return {
                labels: dailyRevenue.map(item => 
                    new Date(item.ngay).toLocaleDateString('vi-VN', { 
                        month: 'short', 
                        day: 'numeric' 
                    })
                ),
                datasets: [{
                    label: 'Doanh thu',
                    data: dailyRevenue.map(item => item.doanh_thu),
                    borderColor: 'rgb(75, 192, 192)',
                    backgroundColor: 'rgba(75, 192, 192, 0.2)',
                    tension: 0.1
                }, {
                    label: 'Số đơn hàng',
                    data: dailyRevenue.map(item => item.so_don_hang),
                    borderColor: 'rgb(255, 99, 132)',
                    backgroundColor: 'rgba(255, 99, 132, 0.2)',
                    yAxisID: 'y1'
                }]
            };
        } catch (error) {
            console.error('Lỗi khi tạo dữ liệu biểu đồ:', error);
            return { labels: [], datasets: [] };
        }
    }

    static getFormatters() {
        return {
            currency: (amount) => {
                return new Intl.NumberFormat('vi-VN', {
                    style: 'currency',
                    currency: 'VND'
                }).format(amount || 0);
            },
            number: (num) => {
                return new Intl.NumberFormat('vi-VN').format(num || 0);
            },
            percentage: (rate) => {
                return `${(rate || 0).toFixed(1)}%`;
            },
            date: (date) => {
                return new Date(date).toLocaleDateString('vi-VN');
            }
        };
    }

    // Báo cáo chi tiết - Doanh thu
    static async revenueReport(req, res) {
        try {
            const { start_date, end_date, payment_method } = req.query;
            
            const revenueData = await AdminReportsController.getRevenueStatistics(start_date, end_date);
            const detailedReport = await DonHang.getDetailedReport({
                start_date,
                end_date,
                phuong_thuc_thanh_toan: payment_method
            });
            
            res.render('admin/reports/revenue', {
                title: 'Báo cáo doanh thu',
                revenueData,
                detailedReport,
                filters: { start_date, end_date, payment_method },
                formatters: AdminReportsController.getFormatters(),
                currentPath: '/admin/reports/revenue',
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi báo cáo doanh thu:', error);
            res.status(500).render('error', { 
                message: 'Không thể tải báo cáo doanh thu',
                layout: 'layout/admin' 
            });
        }
    }

    // Báo cáo chi tiết - Sản phẩm
    static async productReport(req, res) {
        try {
            const { category, period = '30' } = req.query;
            
            const productStats = await AdminReportsController.getProductStatistics();
            const bestSellers = await DonHangChiTiet.getBestSellingProducts(20);
            
            res.render('admin/reports/products', {
                title: 'Báo cáo sản phẩm',
                productStats,
                bestSellers,
                filters: { category, period },
                formatters: AdminReportsController.getFormatters(),
                currentPath: '/admin/reports/products',
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi báo cáo sản phẩm:', error);
            res.status(500).render('error', { 
                message: 'Không thể tải báo cáo sản phẩm',
                layout: 'layout/admin' 
            });
        }
    }

    // Báo cáo chi tiết - Khách hàng
    static async customerReport(req, res) {
        try {
            const customerStats = await AdminReportsController.getCustomerStatistics();
            
            res.render('admin/reports/customers', {
                title: 'Báo cáo khách hàng',
                customerStats,
                formatters: AdminReportsController.getFormatters(),
                currentPath: '/admin/reports/customers',
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi báo cáo khách hàng:', error);
            res.status(500).render('error', { 
                message: 'Không thể tải báo cáo khách hàng',
                layout: 'layout/admin' 
            });
        }
    }

    // Báo cáo kho hàng
    static async inventoryReport(req, res) {
        try {
            const inventoryStats = await AdminReportsController.getInventoryStatistics();
            
            res.render('admin/reports/inventory', {
                title: 'Báo cáo kho hàng',
                inventoryStats,
                formatters: AdminReportsController.getFormatters(),
                currentPath: '/admin/reports/inventory',
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi báo cáo kho hàng:', error);
            res.status(500).render('error', { 
                message: 'Không thể tải báo cáo kho hàng',
                layout: 'layout/admin' 
            });
        }
    }

    // Export functions (placeholder - có thể implement Excel export sau)
    static async exportRevenue(req, res) {
        res.json({ message: 'Export revenue feature coming soon' });
    }

    static async exportProducts(req, res) {
        res.json({ message: 'Export products feature coming soon' });
    }

    static async exportCustomers(req, res) {
        res.json({ message: 'Export customers feature coming soon' });
    }
}

module.exports = AdminReportsController;