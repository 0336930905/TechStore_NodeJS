const GioHang = require('../models/GioHang');
const GioHangChiTiet = require('../models/GioHangChiTiet');
const DonHang = require('../models/DonHang');
const DonHangChiTiet = require('../models/DonHangChiTiet');
const SanPham = require('../models/SanPham');
const KichThuoc = require('../models/KichThuoc');
const HinhSanPham = require('../models/HinhSanPham');
const TaiKhoan = require('../models/TaiKhoan');
const DiaChi = require('../models/DiaChi');
const KhuyenMai = require('../models/KhuyenMai'); // THÊM
const KhuyenMaiSanPham = require('../models/KhuyenMaiSanPham'); // THÊM

class CheckoutController {
    // Hiển thị trang checkout - CẬP NHẬT
    static async showCheckout(req, res) {
        try {
            const userId = req.session.user.id;
            
            // Lấy giỏ hàng
            const cart = await GioHang.getByAccount(userId);
            if (!cart) {
                return res.redirect('/customer/cart');
            }
            
            // Lấy thông tin sản phẩm được chọn từ session hoặc tất cả
            let selectedItemIds = [];
            if (req.query.items) {
                selectedItemIds = req.query.items.split(',').map(id => parseInt(id));
            }
            
            // Lấy chi tiết giỏ hàng với khuyến mãi - CẬP NHẬT
            let cartItems = await GioHangChiTiet.getByCart(cart.id);
            
            // Lọc chỉ lấy các item được chọn nếu có
            if (selectedItemIds.length > 0) {
                cartItems = cartItems.filter(item => selectedItemIds.includes(item.id));
            }
            
            if (cartItems.length === 0) {
                req.session.error = 'Không có sản phẩm nào được chọn để thanh toán';
                return res.redirect('/customer/cart');
            }

            // Áp dụng khuyến mãi cho từng sản phẩm - MỚI
            for (let item of cartItems) {
                const promotionInfo = await KhuyenMai.tinhGiaSauKhuyenMai(item.id_san_pham, item.gia);
                Object.assign(item, promotionInfo);
                
                // Tính lại thành tiền với giá khuyến mãi
                item.thanh_tien_goc = item.gia * item.so_luong;
                item.thanh_tien_khuyen_mai = item.gia_khuyen_mai * item.so_luong;
                item.tiet_kiem_tong = (item.gia - item.gia_khuyen_mai) * item.so_luong;
                
                // Lấy hình ảnh
                const images = await HinhSanPham.layHinhTheoSanPham(item.id_san_pham);
                item.hinh_anh = images.find(img => img.la_hinh_chinh === 1) || images[0];
            }
            
            // Tính tổng tiền với khuyến mãi và phí vận chuyển - CẬP NHẬT
            const subtotalOriginal = cartItems.reduce((sum, item) => sum + item.thanh_tien_goc, 0);
            const subtotalAfterPromotion = cartItems.reduce((sum, item) => sum + item.thanh_tien_khuyen_mai, 0);
            const totalDiscount = subtotalOriginal - subtotalAfterPromotion;

            // Thông số phí vận chuyển - CẬP NHẬT
            const FREE_SHIPPING_THRESHOLD = 200000; // 200,000 VND
            const SHIPPING_FEE = 30000; // 30,000 VND
            
            const shippingFee = subtotalAfterPromotion >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
            const isFreeShipping = subtotalAfterPromotion >= FREE_SHIPPING_THRESHOLD;
            const amountToFreeShipping = isFreeShipping ? 0 : FREE_SHIPPING_THRESHOLD - subtotalAfterPromotion;
            
            // Tổng cuối cùng
            const finalTotal = subtotalAfterPromotion + shippingFee;
            
            // Lấy thông tin user và địa chỉ
            const userInfo = await TaiKhoan.findById(userId);
            const addresses = await DiaChi.getByAccountId(userId);
            const defaultAddress = await DiaChi.getDefaultByAccountId(userId);
            
            res.render('customer/checkout', {
                title: 'Thanh toán đơn hàng',
                user: req.session.user,
                userInfo,
                addresses,
                defaultAddress,
                cartItems,
                // Thông tin tính tiền chi tiết - MỚI
                subtotalOriginal,
                subtotalAfterPromotion,
                totalDiscount,
                shippingFee,
                isFreeShipping,
                amountToFreeShipping,
                finalTotal,
                itemCount: cartItems.reduce((sum, item) => sum + item.so_luong, 0),
                // Thông tin phí vận chuyển
                shipping: {
                    fee: shippingFee,
                    isFree: isFreeShipping,
                    threshold: FREE_SHIPPING_THRESHOLD,
                    amountToFree: amountToFreeShipping
                },
                hasDiscount: totalDiscount > 0,
                layout: 'layout/customer'
            });
        } catch (error) {
            console.error('Checkout page error:', error);
            req.session.error = 'Không thể tải trang thanh toán';
            res.redirect('/customer/cart');
        }
    }
    
    // Xử lý đặt hàng - CẬP NHẬT
    static async placeOrder(req, res) {
        try {
            const userId = req.session.user.id;
            const {
                cartItemIds,
                addressId,
                newAddress,
                ghi_chu,
                phuong_thuc_thanh_toan
            } = req.body;
            
            if (!cartItemIds || cartItemIds.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Không có sản phẩm nào được chọn'
                });
            }
            
            // Lấy thông tin địa chỉ giao hàng
            let deliveryAddress;
            if (addressId && addressId !== 'new') {
                deliveryAddress = await DiaChi.findById(addressId);
                if (!deliveryAddress || deliveryAddress.id_tai_khoan !== userId) {
                    return res.status(400).json({
                        success: false,
                        message: 'Địa chỉ giao hàng không hợp lệ'
                    });
                }
            } else if (newAddress) {
                const { ho_ten, so_dien_thoai, dia_chi_chi_tiet, tinh_thanh_pho, quan_huyen, phuong_xa, saveAddress } = newAddress;
                
                deliveryAddress = {
                    ho_ten,
                    so_dien_thoai,
                    dia_chi_chi_tiet,
                    tinh_thanh_pho,
                    quan_huyen,
                    phuong_xa
                };
                
                if (saveAddress) {
                    try {
                        await DiaChi.create({
                            id_tai_khoan: userId,
                            ...deliveryAddress,
                            loai_dia_chi: 'nha_rieng',
                            la_dia_chi_mac_dinh: 0
                        });
                    } catch (error) {
                        console.error('Error saving new address:', error);
                    }
                }
            } else {
                return res.status(400).json({
                    success: false,
                    message: 'Vui lòng chọn địa chỉ giao hàng'
                });
            }
            
            // Lấy giỏ hàng
            const cart = await GioHang.getByAccount(userId);
            if (!cart) {
                return res.status(400).json({
                    success: false,
                    message: 'Không tìm thấy giỏ hàng'
                });
            }
            
            // Lấy thông tin các sản phẩm được chọn và áp dụng khuyến mãi - CẬP NHẬT
            const selectedItems = [];
            for (let itemId of cartItemIds) {
                const item = await GioHangChiTiet.findById(itemId);
                if (item && item.id_gio_hang === cart.id) {
                    // Kiểm tra tồn kho
                    const product = await SanPham.findById(item.id_san_pham);
                    if (!product) {
                        return res.status(400).json({
                            success: false,
                            message: `Sản phẩm ${item.ten_san_pham} không tồn tại`
                        });
                    }

                    // Áp dụng khuyến mãi cho sản phẩm - MỚI
                    const promotionInfo = await KhuyenMai.tinhGiaSauKhuyenMai(item.id_san_pham, item.gia);
                    Object.assign(item, promotionInfo);
                    
                    // Tính lại thành tiền với giá khuyến mãi
                    item.thanh_tien_goc = item.gia * item.so_luong;
                    item.thanh_tien_khuyen_mai = item.gia_khuyen_mai * item.so_luong;
                    item.tiet_kiem_tong = (item.gia - item.gia_khuyen_mai) * item.so_luong;
                    
                    selectedItems.push(item);
                }
            }
            
            if (selectedItems.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Không tìm thấy sản phẩm hợp lệ'
                });
            }
            
            // Tính tổng tiền với khuyến mãi và phí vận chuyển - CẬP NHẬT
            const subtotalOriginal = selectedItems.reduce((sum, item) => sum + item.thanh_tien_goc, 0);
            const subtotalAfterPromotion = selectedItems.reduce((sum, item) => sum + item.thanh_tien_khuyen_mai, 0);
            const totalDiscount = subtotalOriginal - subtotalAfterPromotion;

            // Tính phí vận chuyển - CẬP NHẬT 
            const FREE_SHIPPING_THRESHOLD = 200000; // 200,000 VND
            const SHIPPING_FEE = 30000; // 30,000 VND
            
            const shippingFee = subtotalAfterPromotion >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
            const finalTotal = subtotalAfterPromotion + shippingFee;
            
            // Tạo đơn hàng với thông tin đầy đủ - CẬP NHẬT
            const orderData = {
                id_tai_khoan: userId,
                trang_thai: 'cho_xac_nhan',
                // Lưu thông tin giá và khuyến mãi
                tong_tien_goc: subtotalOriginal,
                tong_tien_khuyen_mai: subtotalAfterPromotion,
                tong_giam_gia: totalDiscount,
                phi_van_chuyen: shippingFee,
                tong_tien: finalTotal, // Tổng cuối cùng
                // Thông tin giao hàng
                ho_ten: deliveryAddress.ho_ten,
                so_dien_thoai: deliveryAddress.so_dien_thoai,
                dia_chi: `${deliveryAddress.dia_chi_chi_tiet}, ${deliveryAddress.phuong_xa}, ${deliveryAddress.quan_huyen}, ${deliveryAddress.tinh_thanh_pho}`,
                ghi_chu: ghi_chu || null,
                phuong_thuc_thanh_toan: phuong_thuc_thanh_toan
            };
            
            const orderResult = await DonHang.create(orderData);
            const orderId = orderResult.insertId;
            
            // Thêm chi tiết đơn hàng với giá khuyến mãi - CẬP NHẬT
            for (let item of selectedItems) {
                await DonHangChiTiet.create({
                    id_don_hang: orderId,
                    id_san_pham: item.id_san_pham,
                    id_kich_thuoc: item.id_kich_thuoc,
                    so_luong: item.so_luong,
                    gia_goc: item.gia, // Giá gốc
                    gia_ban: item.gia_khuyen_mai, // Giá sau khuyến mãi
                    gia: item.gia_khuyen_mai, // Giá cuối cùng (backward compatibility)
                    giam_gia: item.gia - item.gia_khuyen_mai, // Số tiền giảm
                    khuyen_mai_id: item.khuyen_mai_id || null, // ID khuyến mãi (nếu có)
                    ten_khuyen_mai: item.ten_khuyen_mai || null // Tên khuyến mãi
                });
                
                // Xóa sản phẩm khỏi giỏ hàng
                await GioHangChiTiet.delete(item.id);
            }
            
            res.json({
                success: true,
                message: 'Đặt hàng thành công!',
                orderId: orderId,
                orderCode: `DH${String(orderId).padStart(6, '0')}`,
                orderSummary: {
                    subtotalOriginal,
                    subtotalAfterPromotion,
                    totalDiscount,
                    shippingFee,
                    finalTotal,
                    itemCount: selectedItems.length,
                    hasDiscount: totalDiscount > 0,
                    isFreeShipping: shippingFee === 0
                }
            });
            
        } catch (error) {
            console.error('Place order error:', error);
            res.status(500).json({
                success: false,
                message: 'Lỗi máy chủ khi đặt hàng'
            });
        }
    }
    
    // Hiển thị thông báo đặt hàng thành công - CẬP NHẬT
    static async orderSuccess(req, res) {
        try {
            const { orderId } = req.params;
            const userId = req.session.user.id;
            
            // Lấy thông tin đơn hàng
            const order = await DonHang.findById(orderId);
            if (!order || order.id_tai_khoan !== userId) {
                return res.render('404', {
                    title: 'Không tìm thấy đơn hàng',
                    layout: 'layout/index'
                });
            }
            
            // Lấy chi tiết đơn hàng
            const orderItems = await DonHangChiTiet.getByOrder(orderId);
            
            // Lấy hình ảnh cho từng sản phẩm
            for (let item of orderItems) {
                const images = await HinhSanPham.layHinhTheoSanPham(item.id_san_pham);
                item.hinh_anh = images.find(img => img.la_hinh_chinh === 1) || images[0];
            }
            
            // Tạo mã đơn hàng
            const orderCode = `DH${String(orderId).padStart(6, '0')}`;
            
            // Format dữ liệu để hiển thị - CẬP NHẬT
            const formatOrder = {
                ...order,
                ma_don_hang: orderCode,
                ngay_dat_formatted: new Date(order.ngay_dat).toLocaleDateString('vi-VN', {
                    year: 'numeric',
                    month: '2-digit', 
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit'
                }),
                trang_thai_text: getStatusText(order.trang_thai),
                trang_thai_class: getStatusClass(order.trang_thai),
                phuong_thuc_thanh_toan_text: getPaymentMethodText(order.phuong_thuc_thanh_toan),
                // Format giá tiền - CẬP NHẬT
                tong_tien_goc_formatted: order.tong_tien_goc ? formatVND(order.tong_tien_goc) : null,
                tong_tien_khuyen_mai_formatted: order.tong_tien_khuyen_mai ? formatVND(order.tong_tien_khuyen_mai) : null,
                tong_giam_gia_formatted: order.tong_giam_gia ? formatVND(order.tong_giam_gia) : '0',
                phi_van_chuyen_formatted: order.phi_van_chuyen ? formatVND(order.phi_van_chuyen) : '0',
                tong_tien_formatted: formatVND(order.tong_tien),
                // Thông tin khuyến mãi
                co_khuyen_mai: order.tong_giam_gia > 0,
                co_mien_phi_van_chuyen: order.phi_van_chuyen === 0
            };
            
            res.render('customer/order-success', {
                title: 'Đặt hàng thành công',
                user: req.session.user,
                order: formatOrder,
                orderItems,
                orderCode,
                layout: 'layout/customer'
            });
        } catch (error) {
            console.error('Order success page error:', error);
            res.render('error', {
                title: 'Lỗi',
                error: { message: 'Không thể tải thông tin đơn hàng' },
                layout: 'layout/index'
            });
        }
    }
}

// Helper functions - GIỮ NGUYÊN
function getStatusText(status) {
    const statusMap = {
        'cho_xac_nhan': 'Chờ xác nhận',
        'da_xac_nhan': 'Đã xác nhận',
        'dang_giao': 'Đang giao hàng',
        'da_giao': 'Đã giao hàng',
        'huy': 'Đã hủy'
    };
    return statusMap[status] || status;
}

function getStatusClass(status) {
    const classMap = {
        'cho_xac_nhan': 'warning',
        'da_xac_nhan': 'info',
        'dang_giao': 'primary',
        'da_giao': 'success',
        'huy': 'danger'
    };
    return classMap[status] || 'secondary';
}

function getPaymentMethodText(method) {
    const methodMap = {
        'cod': 'Thanh toán khi nhận hàng (COD)',
        'bank_transfer': 'Chuyển khoản ngân hàng',
        'e_wallet': 'Ví điện tử',
        'credit_card': 'Thẻ tín dụng'
    };
    return methodMap[method] || method;
}

// Helper function để format VND - MỚI
function formatVND(amount) {
    if (amount === null || amount === undefined) return '0';
    return Math.round(parseFloat(amount)).toLocaleString('vi-VN');
}

module.exports = CheckoutController;
