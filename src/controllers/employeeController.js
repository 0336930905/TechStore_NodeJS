const DonHang = require('../models/DonHang');
const SanPham = require('../models/SanPham');
const OrderHelpers = require('../helpers/OrderHelpers');

class EmployeeController {
    // Dashboard nhân viên
    static async dashboard(req, res) {
        try {
            const user = req.session.user;
            
            // Lấy thống kê cơ bản
            const [totalOrders] = await require('../config/database').promisePool.execute(
                'SELECT COUNT(*) as count FROM don_hang'
            );
            
            const [pendingOrders] = await require('../config/database').promisePool.execute(
                'SELECT COUNT(*) as count FROM don_hang WHERE trang_thai = "cho_xac_nhan"'
            );
            
            const [totalProducts] = await require('../config/database').promisePool.execute(
                'SELECT COUNT(*) as count FROM san_pham'
            );
            
            res.render('employee/dashboard', {
                title: 'Dashboard Nhân viên',
                layout: 'layout/employee',
                user: user,
                stats: {
                    totalOrders: totalOrders[0].count,
                    pendingOrders: pendingOrders[0].count,
                    totalProducts: totalProducts[0].count
                }
            });
        } catch (error) {
            console.error('Employee dashboard error:', error);
            res.render('employee/dashboard', {
                title: 'Dashboard Nhân viên',
                layout: 'layout/employee',
                user: req.session.user,
                stats: {
                    totalOrders: 0,
                    pendingOrders: 0,
                    totalProducts: 0
                },
                error: 'Có lỗi xảy ra khi tải dashboard'
            });
        }
    }

    // Quản lý đơn hàng
    static async orders(req, res) {
        try {
            const user = req.session.user;
            const page = parseInt(req.query.page) || 1;
            const limit = 20;
            const offset = (page - 1) * limit;
            const status = req.query.status || '';
            
            // Build query conditions
            let whereClause = '';
            let queryParams = [];
            
            if (status && status !== 'all' && status !== '') {
                whereClause = 'WHERE dh.trang_thai = ?';
                queryParams.push(status);
            }
            
            // Lấy danh sách đơn hàng với thông tin khách hàng
            const ordersQuery = `
                SELECT 
                    dh.*,
                    tk.ho_ten as ten_khach_hang,
                    tk.email as email_khach_hang,
                    nv.ho_ten as ten_nhan_vien_xu_ly,
                    DATE_FORMAT(dh.ngay_dat, '%d/%m/%Y %H:%i') as ngay_dat_formatted,
                    DATE_FORMAT(dh.ngay_xu_ly, '%d/%m/%Y %H:%i') as ngay_xu_ly_formatted
                FROM don_hang dh
                LEFT JOIN tai_khoan tk ON dh.id_tai_khoan = tk.id
                LEFT JOIN tai_khoan nv ON dh.nguoi_xu_ly = nv.id
                ${whereClause}
                ORDER BY dh.ngay_dat DESC
                LIMIT ${limit} OFFSET ${offset}
            `;
            
            const [orders] = await require('../config/database').promisePool.execute(ordersQuery, queryParams);
            
            // Lấy tổng số đơn hàng để tính pagination
            let countQuery = `SELECT COUNT(*) as total FROM don_hang dh`;
            let countParams = [];
            
            if (status && status !== 'all' && status !== '') {
                countQuery += ` WHERE dh.trang_thai = ?`;
                countParams.push(status);
            }
            
            const [countResult] = await require('../config/database').promisePool.execute(countQuery, countParams);
            const totalOrders = countResult[0].total;
            const totalPages = Math.ceil(totalOrders / limit);
            
            // Lấy thống kê
            const [totalStats] = await require('../config/database').promisePool.execute(
                'SELECT COUNT(*) as totalOrders FROM don_hang'
            );
            
            const [pendingStats] = await require('../config/database').promisePool.execute(
                'SELECT COUNT(*) as pendingOrders FROM don_hang WHERE trang_thai = "cho_xac_nhan"'
            );
            
            const [confirmedStats] = await require('../config/database').promisePool.execute(
                'SELECT COUNT(*) as confirmedOrders FROM don_hang WHERE trang_thai = "da_xac_nhan"'
            );
            
            const [shippingStats] = await require('../config/database').promisePool.execute(
                'SELECT COUNT(*) as shippingOrders FROM don_hang WHERE trang_thai = "dang_giao"'
            );
            
            const [deliveredStats] = await require('../config/database').promisePool.execute(
                'SELECT COUNT(*) as deliveredOrders FROM don_hang WHERE trang_thai = "da_giao"'
            );
            
            res.render('employee/orders', {
                title: 'Quản lý đơn hàng',
                layout: 'layout/employee',
                user: user,
                orders: orders,
                stats: {
                    totalOrders: totalStats[0].totalOrders,
                    pendingOrders: pendingStats[0].pendingOrders,
                    confirmedOrders: confirmedStats[0].confirmedOrders,
                    shippingOrders: shippingStats[0].shippingOrders,
                    deliveredOrders: deliveredStats[0].deliveredOrders
                },
                currentPage: page,
                totalPages: totalPages,
                pagination: {
                    currentPage: page,
                    totalPages: totalPages,
                    hasMore: page < totalPages,
                    hasPrev: page > 1
                },
                currentFilters: {
                    status: status || 'all',
                    search: req.query.search || '',
                    limit: limit
                },
                OrderHelpers: OrderHelpers
            });
        } catch (error) {
            console.error('Employee orders error:', error);
            res.render('employee/orders', {
                title: 'Quản lý đơn hàng',
                layout: 'layout/employee',
                user: req.session.user,
                orders: [],
                stats: {
                    totalOrders: 0,
                    pendingOrders: 0,
                    confirmedOrders: 0,
                    shippingOrders: 0,
                    deliveredOrders: 0
                },
                currentPage: 1,
                totalPages: 1,
                pagination: {
                    currentPage: 1,
                    totalPages: 1,
                    hasMore: false,
                    hasPrev: false
                },
                currentFilters: {
                    status: 'all',
                    search: '',
                    limit: 20
                },
                error: 'Có lỗi xảy ra khi tải danh sách đơn hàng',
                OrderHelpers: OrderHelpers
            });
        }
    }

    // Xem chi tiết đơn hàng
    static async orderDetail(req, res) {
        try {
            const orderId = req.params.id;
            const user = req.session.user;
            
            // Lấy thông tin đơn hàng
            const [orderRows] = await require('../config/database').promisePool.execute(`
                SELECT 
                    dh.*,
                    tk.ho_ten as ten_khach_hang,
                    tk.email as email_khach_hang,
                    nv.ho_ten as ten_nhan_vien_xu_ly,
                    DATE_FORMAT(dh.ngay_dat, '%d/%m/%Y %H:%i') as ngay_dat_formatted,
                    DATE_FORMAT(dh.ngay_xu_ly, '%d/%m/%Y %H:%i') as ngay_xu_ly_formatted
                FROM don_hang dh
                LEFT JOIN tai_khoan tk ON dh.id_tai_khoan = tk.id
                LEFT JOIN tai_khoan nv ON dh.nguoi_xu_ly = nv.id
                WHERE dh.id = ?
            `, [orderId]);
            
            if (orderRows.length === 0) {
                return res.status(404).render('error', {
                    title: 'Không tìm thấy',
                    error: { message: 'Đơn hàng không tồn tại' },
                    layout: 'layout/employee'
                });
            }
            
            const order = orderRows[0];
            
            // Lấy chi tiết sản phẩm trong đơn hàng
            const [orderItems] = await require('../config/database').promisePool.execute(`
                SELECT 
                    dhct.*,
                    sp.ten_san_pham,
                    kt.ten_kich_thuoc,
                    hsp.duong_dan_hinh,
                    hsp.la_hinh_chinh
                FROM don_hang_chi_tiet dhct
                LEFT JOIN san_pham sp ON dhct.id_san_pham = sp.id
                LEFT JOIN kich_thuoc kt ON dhct.id_kich_thuoc = kt.id
                LEFT JOIN hinh_san_pham hsp ON dhct.id_san_pham = hsp.id_san_pham AND hsp.la_hinh_chinh = 1
                WHERE dhct.id_don_hang = ?
            `, [orderId]);
            
            res.render('employee/order-detail', {
                title: `Chi tiết đơn hàng #${orderId}`,
                layout: 'layout/employee',
                user: user,
                order: order,
                orderItems: orderItems,
                OrderHelpers: OrderHelpers
            });
        } catch (error) {
            console.error('Employee order detail error:', error);
            res.status(500).render('error', {
                title: 'Lỗi',
                error: { message: 'Có lỗi xảy ra khi tải chi tiết đơn hàng' },
                layout: 'layout/employee'
            });
        }
    }

    // Cập nhật trạng thái đơn hàng
    static async updateOrderStatus(req, res) {
        try {
            const orderId = req.params.id;
            const { trang_thai, ghi_chu_nhan_vien } = req.body;
            
            // Validate status
            const validStatuses = ['cho_xac_nhan', 'da_xac_nhan', 'dang_giao', 'da_giao', 'huy'];
            if (!validStatuses.includes(trang_thai)) {
                return res.status(400).json({
                    success: false,
                    message: 'Trạng thái không hợp lệ'
                });
            }

            // Lấy trạng thái hiện tại của đơn hàng
            const [currentOrder] = await require('../config/database').promisePool.execute(
                'SELECT trang_thai FROM don_hang WHERE id = ?',
                [orderId]
            );

            if (currentOrder.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Không tìm thấy đơn hàng'
                });
            }

            const currentStatus = currentOrder[0].trang_thai;

            // Validate status transition (workflow rules) - inline to avoid context issues
            const validateStatusTransition = (currentStatus, newStatus) => {
                // Define valid transitions
                const validTransitions = {
                    'cho_xac_nhan': ['da_xac_nhan', 'huy'],
                    'da_xac_nhan': ['dang_giao', 'huy'],
                    'dang_giao': ['da_giao', 'huy'],
                    'da_giao': [], // Finished - no more transitions
                    'huy': [] // Cancelled - no more transitions
                };

                // Status descriptions for better error messages
                const statusLabels = {
                    'cho_xac_nhan': 'Chờ xác nhận',
                    'da_xac_nhan': 'Đã xác nhận',
                    'dang_giao': 'Đang giao',
                    'da_giao': 'Đã giao',
                    'huy': 'Đã hủy'
                };

                // Same status - no change needed
                if (currentStatus === newStatus) {
                    return {
                        valid: false,
                        message: `Đơn hàng đang ở trạng thái "${statusLabels[currentStatus]}". Không cần thay đổi.`
                    };
                }

                // Check if transition is allowed
                const allowedNextStatuses = validTransitions[currentStatus] || [];
                
                if (!allowedNextStatuses.includes(newStatus)) {
                    // Special error messages for common invalid transitions
                    if (currentStatus === 'da_giao') {
                        return {
                            valid: false,
                            message: 'Không thể thay đổi trạng thái đơn hàng đã giao thành công.'
                        };
                    }
                    
                    if (currentStatus === 'huy') {
                        return {
                            valid: false,
                            message: 'Không thể thay đổi trạng thái đơn hàng đã hủy.'
                        };
                    }

                    return {
                        valid: false,
                        message: `Không thể chuyển từ "${statusLabels[currentStatus]}" sang "${statusLabels[newStatus]}".`
                    };
                }

                // Success messages for valid transitions
                const successMessages = {
                    'cho_xac_nhan_to_da_xac_nhan': 'Đã xác nhận đơn hàng thành công.',
                    'cho_xac_nhan_to_huy': 'Đã hủy đơn hàng.',
                    'da_xac_nhan_to_dang_giao': 'Đơn hàng đang được giao.',
                    'da_xac_nhan_to_huy': 'Đã hủy đơn hàng.',
                    'dang_giao_to_da_giao': 'Đơn hàng đã được giao thành công.',
                    'dang_giao_to_huy': 'Đã hủy đơn hàng đang giao.'
                };

                const transitionKey = `${currentStatus}_to_${newStatus}`;
                
                return {
                    valid: true,
                    successMessage: successMessages[transitionKey] || 'Cập nhật trạng thái thành công.'
                };
            };
            
            const isValidTransition = validateStatusTransition(currentStatus, trang_thai);
            
            if (!isValidTransition.valid) {
                return res.status(400).json({
                    success: false,
                    message: isValidTransition.message
                });
            }
            
            // Cập nhật trạng thái với nhân viên xử lý và ghi chú
            await require('../config/database').promisePool.execute(
                'UPDATE don_hang SET trang_thai = ?, nguoi_xu_ly = ?, ngay_xu_ly = NOW(), ghi_chu_nhan_vien = ? WHERE id = ?',
                [trang_thai, req.session.user.id, ghi_chu_nhan_vien || null, orderId]
            );
            
            res.json({
                success: true,
                message: isValidTransition.successMessage || 'Cập nhật trạng thái thành công'
            });
        } catch (error) {
            console.error('Update order status error:', error);
            res.status(500).json({
                success: false,
                message: 'Có lỗi xảy ra khi cập nhật trạng thái'
            });
        }
    }

    // Nhận xử lý đơn hàng
    static async assignOrder(req, res) {
        try {
            const orderId = req.params.id;
            const employeeId = req.session.user.id;
            
            // Kiểm tra đơn hàng tồn tại và chưa được nhận xử lý
            const [currentOrder] = await require('../config/database').promisePool.execute(
                'SELECT id, trang_thai, nguoi_xu_ly FROM don_hang WHERE id = ?',
                [orderId]
            );

            if (currentOrder.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Không tìm thấy đơn hàng'
                });
            }

            const order = currentOrder[0];

            // Kiểm tra trạng thái đơn hàng
            if (order.trang_thai !== 'cho_xac_nhan') {
                return res.status(400).json({
                    success: false,
                    message: 'Chỉ có thể nhận xử lý đơn hàng đang chờ xác nhận'
                });
            }

            // Kiểm tra đơn hàng đã được nhận xử lý chưa
            if (order.nguoi_xu_ly) {
                return res.status(400).json({
                    success: false,
                    message: 'Đơn hàng này đã được nhân viên khác nhận xử lý'
                });
            }
            
            // Cập nhật nhân viên xử lý
            await require('../config/database').promisePool.execute(
                'UPDATE don_hang SET nguoi_xu_ly = ?, ngay_xu_ly = NOW() WHERE id = ?',
                [employeeId, orderId]
            );
            
            res.json({
                success: true,
                message: 'Đã nhận xử lý đơn hàng thành công'
            });
        } catch (error) {
            console.error('Assign order error:', error);
            res.status(500).json({
                success: false,
                message: 'Có lỗi xảy ra khi nhận xử lý đơn hàng'
            });
        }
    }

    // Validate status transition workflow
    static validateStatusTransition(currentStatus, newStatus) {
        // Define valid transitions
        const validTransitions = {
            'cho_xac_nhan': ['da_xac_nhan', 'huy'],
            'da_xac_nhan': ['dang_giao', 'huy'],
            'dang_giao': ['da_giao', 'huy'],
            'da_giao': [], // Finished - no more transitions
            'huy': [] // Cancelled - no more transitions
        };

        // Status descriptions for better error messages
        const statusLabels = {
            'cho_xac_nhan': 'Chờ xác nhận',
            'da_xac_nhan': 'Đã xác nhận',
            'dang_giao': 'Đang giao',
            'da_giao': 'Đã giao',
            'huy': 'Đã hủy'
        };

        // Same status - no change needed
        if (currentStatus === newStatus) {
            return {
                valid: false,
                message: `Đơn hàng đang ở trạng thái "${statusLabels[currentStatus]}". Không cần thay đổi.`
            };
        }

        // Check if transition is allowed
        const allowedNextStatuses = validTransitions[currentStatus] || [];
        
        if (!allowedNextStatuses.includes(newStatus)) {
            // Special error messages for common invalid transitions
            if (currentStatus === 'da_giao') {
                return {
                    valid: false,
                    message: 'Không thể thay đổi trạng thái đơn hàng đã giao thành công.'
                };
            }
            
            if (currentStatus === 'huy') {
                return {
                    valid: false,
                    message: 'Không thể thay đổi trạng thái đơn hàng đã hủy.'
                };
            }

            // Check for backward transitions
            const statusOrder = ['cho_xac_nhan', 'da_xac_nhan', 'dang_giao', 'da_giao'];
            const currentIndex = statusOrder.indexOf(currentStatus);
            const newIndex = statusOrder.indexOf(newStatus);
            
            if (newIndex < currentIndex && newStatus !== 'huy') {
                return {
                    valid: false,
                    message: `Không thể chuyển từ "${statusLabels[currentStatus]}" về "${statusLabels[newStatus]}". Chỉ có thể tiến lên hoặc hủy đơn hàng.`
                };
            }

            return {
                valid: false,
                message: `Không thể chuyển từ "${statusLabels[currentStatus]}" sang "${statusLabels[newStatus]}".`
            };
        }

        // Success messages for valid transitions
        const successMessages = {
            'cho_xac_nhan_to_da_xac_nhan': 'Đã xác nhận đơn hàng thành công.',
            'cho_xac_nhan_to_huy': 'Đã hủy đơn hàng.',
            'da_xac_nhan_to_dang_giao': 'Đơn hàng đang được giao.',
            'da_xac_nhan_to_huy': 'Đã hủy đơn hàng.',
            'dang_giao_to_da_giao': 'Đơn hàng đã được giao thành công.',
            'dang_giao_to_huy': 'Đã hủy đơn hàng đang giao.'
        };

        const transitionKey = `${currentStatus}_to_${newStatus}`;
        
        return {
            valid: true,
            successMessage: successMessages[transitionKey] || 'Cập nhật trạng thái thành công.'
        };
    }

    // Quản lý kho
    static async inventory(req, res) {
        try {
            const user = req.session.user;
            
            // Lấy danh sách sản phẩm với thông tin kho
            const [products] = await require('../config/database').promisePool.execute(`
                SELECT 
                    sp.*,
                    dm.ten_danh_muc,
                    CASE 
                        WHEN sp.so_luong_ton_kho <= 5 THEN 'low'
                        WHEN sp.so_luong_ton_kho <= 20 THEN 'medium'
                        ELSE 'high'
                    END as stock_level
                FROM san_pham sp
                LEFT JOIN danh_muc dm ON sp.id_danh_muc = dm.id
                ORDER BY sp.so_luong_ton_kho ASC
            `);
            
            res.render('employee/inventory', {
                title: 'Quản lý kho',
                layout: 'layout/employee',
                user: user,
                products: products,
                OrderHelpers: OrderHelpers
            });
        } catch (error) {
            console.error('Employee inventory error:', error);
            res.render('employee/inventory', {
                title: 'Quản lý kho',
                layout: 'layout/employee',
                user: req.session.user,
                products: [],
                error: 'Có lỗi xảy ra khi tải thông tin kho',
                OrderHelpers: OrderHelpers
            });
        }
    }

    // Cập nhật tồn kho
    static async updateStock(req, res) {
        try {
            const { productId, newStock } = req.body;
            
            if (!productId || newStock === undefined || newStock < 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Thông tin không hợp lệ'
                });
            }
            
            // Cập nhật tồn kho
            await require('../config/database').promisePool.execute(
                'UPDATE san_pham SET so_luong_ton_kho = ? WHERE id = ?',
                [newStock, productId]
            );
            
            res.json({
                success: true,
                message: 'Cập nhật tồn kho thành công'
            });
        } catch (error) {
            console.error('Update stock error:', error);
            res.status(500).json({
                success: false,
                message: 'Có lỗi xảy ra khi cập nhật tồn kho'
            });
        }
    }
}

module.exports = EmployeeController;
