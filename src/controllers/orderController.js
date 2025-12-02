const DonHang = require('../models/DonHang');
const DonHangChiTiet = require('../models/DonHangChiTiet');

class OrderController {
    // Hiển thị danh sách đơn hàng của khách hàng
    static async index(req, res) {
        try {
            // Lấy ID tài khoản từ session với fallback
            const id_tai_khoan = req.session?.user?.id || req.session?.user?.id_tai_khoan;
            
            // Kiểm tra xem có id_tai_khoan không
            if (!id_tai_khoan) {
                return res.redirect('/auth/login');
            }
            
            const page = parseInt(req.query.page) || 1;
            const limit = 10; // 10 đơn hàng trên mỗi trang
            const offset = (page - 1) * limit;

            // Lấy danh sách đơn hàng với phân trang
            const orders = await DonHang.findByCustomerIdWithPagination(id_tai_khoan, limit, offset);
            
            // Lấy thông tin sản phẩm cho từng đơn hàng
            for (let order of orders) {
                try {
                    // Lấy chi tiết đơn hàng (với hình ảnh)
                    const orderDetails = await DonHangChiTiet.findByOrderId(order.id);
                    
                    // Lấy 3 sản phẩm đầu tiên để hiển thị preview
                    order.products_preview = orderDetails.slice(0, 3);
                    order.total_products = orderDetails.length;
                    order.has_more_products = orderDetails.length > 3;
                } catch (detailError) {
                    console.error(`Lỗi khi lấy chi tiết đơn hàng ${order.id}:`, detailError);
                    order.products_preview = [];
                    order.total_products = 0;
                    order.has_more_products = false;
                }
            }
            
            // Đếm tổng số đơn hàng
            const totalOrders = await DonHang.countByCustomerId(id_tai_khoan);
            const totalPages = Math.ceil(totalOrders / limit);

            res.render('customer/orders', {
                title: 'Đơn hàng của tôi',
                layout: 'layout/customer',
                user: req.session.user,
                orders: orders,
                currentPage: page,
                totalPages: totalPages,
                hasOrders: orders && orders.length > 0
            });
        } catch (error) {
            console.error('Lỗi khi lấy danh sách đơn hàng:', error);
            res.render('customer/orders', {
                title: 'Đơn hàng của tôi',
                layout: 'layout/customer',
                user: req.session.user,
                orders: [],
                currentPage: 1,
                totalPages: 0,
                hasOrders: false,
                error: 'Có lỗi xảy ra khi tải danh sách đơn hàng.'
            });
        }
    }

    // Xem chi tiết đơn hàng
    static async detail(req, res) {
        try {
            const id_don_hang = req.params.id;
            const id_tai_khoan = req.session?.user?.id || req.session?.user?.id_tai_khoan;
            
            // Kiểm tra xem có id_tai_khoan không
            if (!id_tai_khoan) {
                return res.redirect('/auth/login');
            }

            // Lấy thông tin đơn hàng
            const order = await DonHang.findById(id_don_hang);
            
            if (!order || order.id_tai_khoan !== id_tai_khoan) {
                return res.status(404).render('error/404', {
                    title: 'Không tìm thấy đơn hàng',
                    layout: 'layout/customer',
                    user: req.session.user,
                    message: 'Không tìm thấy đơn hàng hoặc bạn không có quyền xem đơn hàng này.'
                });
            }

            // Lấy chi tiết đơn hàng
            const orderDetails = await DonHangChiTiet.findByOrderId(id_don_hang);

            res.render('customer/order-detail', {
                title: `Chi tiết đơn hàng #${id_don_hang}`,
                layout: 'layout/customer',
                user: req.session.user,
                order: order,
                orderDetails: orderDetails
            });
        } catch (error) {
            console.error('Lỗi khi lấy chi tiết đơn hàng:', error);
            res.status(500).render('error/500', {
                title: 'Lỗi hệ thống',
                layout: 'layout/customer',
                user: req.session.user,
                message: 'Có lỗi xảy ra khi tải chi tiết đơn hàng.'
            });
        }
    }

    // Hủy đơn hàng (chỉ cho phép hủy khi trạng thái = 'pending')
    static async cancel(req, res) {
        try {
            const id_don_hang = req.params.id;
            const id_tai_khoan = req.session?.user?.id || req.session?.user?.id_tai_khoan;
            
            // Kiểm tra xem có id_tai_khoan không
            if (!id_tai_khoan) {
                return res.status(401).json({
                    success: false,
                    message: 'Bạn cần đăng nhập để thực hiện thao tác này.'
                });
            }

            // Kiểm tra đơn hàng có thuộc về khách hàng không
            const order = await DonHang.findById(id_don_hang);
            
            if (!order || order.id_tai_khoan !== id_tai_khoan) {
                return res.status(404).json({
                    success: false,
                    message: 'Không tìm thấy đơn hàng hoặc bạn không có quyền thao tác với đơn hàng này.'
                });
            }

            // Chỉ cho phép hủy đơn hàng có trạng thái 'pending'
            if (order.trang_thai !== 'pending') {
                return res.status(400).json({
                    success: false,
                    message: 'Không thể hủy đơn hàng này. Đơn hàng đã được xử lý.'
                });
            }

            // Cập nhật trạng thái đơn hàng thành 'cancelled'
            await DonHang.updateStatus(id_don_hang, 'cancelled');

            res.json({
                success: true,
                message: 'Đã hủy đơn hàng thành công.'
            });
        } catch (error) {
            console.error('Lỗi khi hủy đơn hàng:', error);
            res.status(500).json({
                success: false,
                message: 'Có lỗi xảy ra khi hủy đơn hàng.'
            });
        }
    }
}

module.exports = OrderController;
