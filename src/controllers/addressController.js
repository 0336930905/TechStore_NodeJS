const DiaChi = require('../models/DiaChi');

class AddressController {
    // Hien thi danh sach dia chi
    static async index(req, res) {
        try {
            const userId = req.session.user.id;
            const addresses = await DiaChi.getByAccountId(userId);
            
            res.render('customer/addresses', {
                title: 'Quan ly dia chi',
                layout: 'layout/customer',
                user: req.session.user,
                addresses,
                success: req.query.success || null,
                error: req.query.error || null
            });
        } catch (error) {
            console.error('Address index error:', error);
            res.redirect('/customer/dashboard?error=Khong the tai danh sach dia chi');
        }
    }

    // Hiển thị form thêm địa chỉ
    static async showAdd(req, res) {
        try {
            res.render('customer/address-form', {
                title: 'Thêm địa chỉ mới',
                layout: 'layout/customer',
                user: req.session.user,
                address: null,
                isEdit: false,
                error: req.query.error || null
            });
        } catch (error) {
            console.error('Show add address error:', error);
            res.redirect('/customer/addresses?error=Không thể tải form thêm địa chỉ');
        }
    }

    // Xử lý thêm địa chỉ
    static async create(req, res) {
        try {
            const userId = req.session.user.id;
            const {
                ho_ten,
                so_dien_thoai,
                dia_chi_chi_tiet,
                tinh_thanh_pho,
                quan_huyen,
                phuong_xa,
                ma_buu_dien,
                loai_dia_chi,
                la_dia_chi_mac_dinh,
                ghi_chu
            } = req.body;

            // Validation
            if (!ho_ten || !so_dien_thoai || !dia_chi_chi_tiet || !tinh_thanh_pho || !quan_huyen || !phuong_xa) {
                return res.redirect('/customer/addresses/add?error=Vui lòng nhập đầy đủ thông tin bắt buộc');
            }

            // Kiểm tra số điện thoại
            if (!/^[0-9]{10,11}$/.test(so_dien_thoai)) {
                return res.redirect('/customer/addresses/add?error=Số điện thoại phải có 10-11 chữ số');
            }

            await DiaChi.create({
                id_tai_khoan: userId,
                ho_ten,
                so_dien_thoai,
                dia_chi_chi_tiet,
                tinh_thanh_pho,
                quan_huyen,
                phuong_xa,
                ma_buu_dien,
                loai_dia_chi,
                la_dia_chi_mac_dinh: la_dia_chi_mac_dinh ? 1 : 0,
                ghi_chu
            });

            res.redirect('/customer/addresses?success=Thêm địa chỉ thành công');

        } catch (error) {
            console.error('Create address error:', error);
            res.redirect('/customer/addresses/add?error=Có lỗi xảy ra, vui lòng thử lại');
        }
    }

    // Hiển thị form sửa địa chỉ
    static async showEdit(req, res) {
        try {
            const userId = req.session.user.id;
            const addressId = req.params.id;

            // Kiểm tra địa chỉ có thuộc về user không
            if (!await DiaChi.belongsToAccount(addressId, userId)) {
                return res.redirect('/customer/addresses?error=Không có quyền truy cập địa chỉ này');
            }

            const address = await DiaChi.findById(addressId);
            if (!address) {
                return res.redirect('/customer/addresses?error=Không tìm thấy địa chỉ');
            }

            res.render('customer/address-form', {
                title: 'Chỉnh sửa địa chỉ',
                layout: 'layout/customer',
                user: req.session.user,
                address,
                isEdit: true,
                error: req.query.error || null
            });
        } catch (error) {
            console.error('Show edit address error:', error);
            res.redirect('/customer/addresses?error=Không thể tải form chỉnh sửa');
        }
    }

    // Xử lý cập nhật địa chỉ
    static async update(req, res) {
        try {
            const userId = req.session.user.id;
            const addressId = req.params.id;

            // Kiểm tra địa chỉ có thuộc về user không
            if (!await DiaChi.belongsToAccount(addressId, userId)) {
                return res.redirect('/customer/addresses?error=Không có quyền truy cập địa chỉ này');
            }

            const {
                ho_ten,
                so_dien_thoai,
                dia_chi_chi_tiet,
                tinh_thanh_pho,
                quan_huyen,
                phuong_xa,
                ma_buu_dien,
                loai_dia_chi,
                la_dia_chi_mac_dinh,
                ghi_chu
            } = req.body;

            // Validation
            if (!ho_ten || !so_dien_thoai || !dia_chi_chi_tiet || !tinh_thanh_pho || !quan_huyen || !phuong_xa) {
                return res.redirect(`/customer/addresses/${addressId}/edit?error=Vui lòng nhập đầy đủ thông tin bắt buộc`);
            }

            // Kiểm tra số điện thoại
            if (!/^[0-9]{10,11}$/.test(so_dien_thoai)) {
                return res.redirect(`/customer/addresses/${addressId}/edit?error=Số điện thoại phải có 10-11 chữ số`);
            }

            await DiaChi.update(addressId, {
                ho_ten,
                so_dien_thoai,
                dia_chi_chi_tiet,
                tinh_thanh_pho,
                quan_huyen,
                phuong_xa,
                ma_buu_dien,
                loai_dia_chi,
                la_dia_chi_mac_dinh: la_dia_chi_mac_dinh ? 1 : 0,
                ghi_chu
            });

            res.redirect('/customer/addresses?success=Cập nhật địa chỉ thành công');

        } catch (error) {
            console.error('Update address error:', error);
            res.redirect(`/customer/addresses/${req.params.id}/edit?error=Có lỗi xảy ra, vui lòng thử lại`);
        }
    }

    // Xóa địa chỉ
    static async delete(req, res) {
        try {
            const userId = req.session.user.id;
            const addressId = req.params.id;

            // Kiểm tra địa chỉ có thuộc về user không
            if (!await DiaChi.belongsToAccount(addressId, userId)) {
                return res.status(403).json({
                    success: false,
                    message: 'Không có quyền truy cập địa chỉ này'
                });
            }

            // Kiểm tra có phải địa chỉ mặc định không
            const address = await DiaChi.findById(addressId);
            if (address && address.la_dia_chi_mac_dinh) {
                // Kiểm tra có địa chỉ khác không
                const addressCount = await DiaChi.countByAccountId(userId);
                if (addressCount <= 1) {
                    return res.status(400).json({
                        success: false,
                        message: 'Không thể xóa địa chỉ mặc định duy nhất'
                    });
                }
            }

            await DiaChi.delete(addressId);

            res.json({
                success: true,
                message: 'Xóa địa chỉ thành công'
            });

        } catch (error) {
            console.error('Delete address error:', error);
            res.status(500).json({
                success: false,
                message: 'Có lỗi xảy ra, vui lòng thử lại'
            });
        }
    }

    // Đặt làm địa chỉ mặc định
    static async setDefault(req, res) {
        try {
            const userId = req.session.user.id;
            const addressId = req.params.id;

            // Kiểm tra địa chỉ có thuộc về user không
            if (!await DiaChi.belongsToAccount(addressId, userId)) {
                return res.status(403).json({
                    success: false,
                    message: 'Không có quyền truy cập địa chỉ này'
                });
            }

            await DiaChi.setAsDefault(addressId);

            res.json({
                success: true,
                message: 'Đã đặt làm địa chỉ mặc định'
            });

        } catch (error) {
            console.error('Set default address error:', error);
            res.status(500).json({
                success: false,
                message: 'Có lỗi xảy ra, vui lòng thử lại'
            });
        }
    }

    // API lấy địa chỉ cho checkout
    static async getAddressesApi(req, res) {
        try {
            const userId = req.session.user.id;
            const addresses = await DiaChi.getByAccountId(userId);

            res.json({
                success: true,
                addresses: addresses.map(addr => ({
                    ...addr,
                    full_address: DiaChi.formatFullAddress(addr)
                }))
            });

        } catch (error) {
            console.error('Get addresses API error:', error);
            res.status(500).json({
                success: false,
                message: 'Không thể tải danh sách địa chỉ'
            });
        }
    }

    // API lấy địa chỉ mặc định
    static async getDefaultAddressApi(req, res) {
        try {
            const userId = req.session.user.id;
            const defaultAddress = await DiaChi.getDefaultByAccountId(userId);

            if (!defaultAddress) {
                return res.json({
                    success: false,
                    message: 'Chưa có địa chỉ mặc định'
                });
            }

            res.json({
                success: true,
                address: {
                    ...defaultAddress,
                    full_address: DiaChi.formatFullAddress(defaultAddress)
                }
            });

        } catch (error) {
            console.error('Get default address API error:', error);
            res.status(500).json({
                success: false,
                message: 'Không thể tải địa chỉ mặc định'
            });
        }
    }
}

module.exports = AddressController;
