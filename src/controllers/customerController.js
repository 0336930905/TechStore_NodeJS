const SanPham = require('../models/SanPham');
const TaiKhoan = require('../models/TaiKhoan');

class CustomerController {
    // Dashboard khách hàng
    static async dashboard(req, res) {
        try {
            const user = req.session.user;
            
            res.render('customer/dashboard', {
                title: 'Trang chủ khách hàng',
                user: user,
                layout: 'layout/customer'
            });
        } catch (error) {
            console.error('Customer dashboard error:', error);
            res.render('customer/dashboard', {
                title: 'Trang chủ khách hàng',
                user: req.session.user,
                error: 'Có lỗi xảy ra khi tải trang',
                layout: 'layout/customer'
            });
        }
    }

    // Hiển thị profile khách hàng
    static async showProfile(req, res) {
        try {
            const user = req.session.user;
            
            res.render('customer/profile', {
                title: 'Thông tin cá nhân',
                user: user,
                success: req.query.success || null,
                error: req.query.error || null,
                layout: 'layout/customer'
            });
        } catch (error) {
            console.error('Show profile error:', error);
            res.render('customer/profile', {
                title: 'Thông tin cá nhân',
                user: req.session.user,
                error: 'Không thể tải thông tin cá nhân',
                layout: 'layout/customer'
            });
        }
    }

    // Cập nhật profile
    static async updateProfile(req, res) {
        try {
            const userId = req.session.user.id;
            const { ho_ten, email } = req.body;

            // Validation
            if (!ho_ten || !email) {
                return res.redirect('/customer/profile?error=Họ tên và email là bắt buộc');
            }

            // Kiểm tra email đã tồn tại chưa (trừ user hiện tại)
            const existingUser = await TaiKhoan.findByEmail(email);
            if (existingUser && existingUser.id !== userId) {
                return res.redirect('/customer/profile?error=Email này đã được sử dụng');
            }

            // Cập nhật thông tin
            await TaiKhoan.update(userId, {
                ho_ten,
                email,
                vai_tro: req.session.user.vai_tro,
                trang_thai_tai_khoan: 1
            });

            // Cập nhật session
            req.session.user = {
                ...req.session.user,
                ho_ten,
                email
            };

            res.redirect('/customer/profile?success=Cập nhật thông tin thành công');
        } catch (error) {
            console.error('Update profile error:', error);
            res.redirect('/customer/profile?error=Có lỗi xảy ra khi cập nhật thông tin');
        }
    }

    // Đổi mật khẩu
    static async changePassword(req, res) {
        try {
            const userId = req.session.user.id;
            const { current_password, new_password, confirm_password } = req.body;

            // Validation
            if (!current_password || !new_password || !confirm_password) {
                return res.redirect('/customer/profile?error=Vui lòng điền đầy đủ thông tin');
            }

            if (new_password !== confirm_password) {
                return res.redirect('/customer/profile?error=Mật khẩu xác nhận không khớp');
            }

            if (new_password.length < 6) {
                return res.redirect('/customer/profile?error=Mật khẩu mới phải có ít nhất 6 ký tự');
            }

            // Kiểm tra mật khẩu hiện tại
            const user = await TaiKhoan.findById(userId);
            const bcrypt = require('bcryptjs');
            const isValidPassword = await bcrypt.compare(current_password, user.mat_khau);
            
            if (!isValidPassword) {
                return res.redirect('/customer/profile?error=Mật khẩu hiện tại không đúng');
            }

            // Hash mật khẩu mới
            const hashedPassword = await bcrypt.hash(new_password, 10);
            
            // Cập nhật mật khẩu
            await TaiKhoan.updatePassword(userId, hashedPassword);

            res.redirect('/customer/profile?success=Đổi mật khẩu thành công');
        } catch (error) {
            console.error('Change password error:', error);
            res.redirect('/customer/profile?error=Có lỗi xảy ra khi đổi mật khẩu');
        }
    }
}

module.exports = CustomerController;
