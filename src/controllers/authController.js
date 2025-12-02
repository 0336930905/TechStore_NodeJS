const TaiKhoan = require('../models/TaiKhoan');
const bcrypt = require('bcryptjs');

class AuthController {
    // Hiển thị trang đăng nhập
    static async showLogin(req, res) {
        try {
            // Nếu đã đăng nhập, chuyển hướng về dashboard
            if (req.session.user) {
                return AuthController.redirectToDashboard(req, res);
            }

            res.render('auth/login', {
                title: 'Đăng nhập',
                error: req.query.error || null,
                success: req.query.success || null,
                layout: 'layout/index'
            });
        } catch (error) {
            console.error('Show login error:', error);
            res.render('error', {
                title: 'Lỗi',
                error: { message: 'Không thể tải trang đăng nhập' },
                layout: 'layout/index'
            });
        }
    }

    // Xử lý đăng nhập
    static async login(req, res) {
        try {
            const { email, mat_khau, remember_me } = req.body;

            // Validation
            if (!email || !mat_khau) {
                return res.redirect('/auth/login?error=' + encodeURIComponent('Vui lòng nhập đầy đủ thông tin'));
            }

            // Tìm tài khoản theo email
            const user = await TaiKhoan.findByEmail(email);
            if (!user) {
                return res.redirect('/auth/login?error=' + encodeURIComponent('Email hoặc mật khẩu không đúng'));
            }

            // Kiểm tra mật khẩu
            const isValidPassword = await bcrypt.compare(mat_khau, user.mat_khau);
            if (!isValidPassword) {
                return res.redirect('/auth/login?error=' + encodeURIComponent('Email hoặc mật khẩu không đúng'));
            }

            // Kiểm tra trạng thái tài khoản (sử dụng trang_thai_tai_khoan)
            if (user.trang_thai_tai_khoan === 0) {
                const reason = user.ly_do_khoa ? ` (${user.ly_do_khoa})` : '';
                return res.redirect('/auth/login?error=' + encodeURIComponent('Tài khoản đã bị khóa' + reason));
            }

            // Lưu thông tin user vào session
            req.session.user = {
                id: user.id,
                ho_ten: user.ho_ten,
                email: user.email,
                so_dien_thoai: user.so_dien_thoai,
                vai_tro: user.vai_tro
            };

            // Chuyển hướng về dashboard
            AuthController.redirectToDashboard(req, res);

        } catch (error) {
            console.error('Login error:', error);
            res.redirect('/auth/login?error=' + encodeURIComponent('Có lỗi xảy ra khi đăng nhập'));
        }
    }

    // Hiển thị trang đăng ký
    static async showRegister(req, res) {
        try {
            // Nếu đã đăng nhập, chuyển hướng về dashboard
            if (req.session.user) {
                return AuthController.redirectToDashboard(req, res);
            }

            res.render('auth/register', {
                title: 'Đăng ký',
                error: req.query.error || null,
                success: req.query.success || null,
                layout: 'layout/index'
            });
        } catch (error) {
            console.error('Show register error:', error);
            res.render('error', {
                title: 'Lỗi',
                error: { message: 'Không thể tải trang đăng ký' },
                layout: 'layout/index'
            });
        }
    }

    // Xử lý đăng ký
    static async register(req, res) {
        try {
            const { mat_khau, xac_nhan_mat_khau, ho_ten, email, so_dien_thoai } = req.body;

            // Validation
            if (!ho_ten || !email || !mat_khau || !xac_nhan_mat_khau) {
                return res.redirect('/auth/register?error=' + encodeURIComponent('Vui lòng điền đầy đủ thông tin bắt buộc'));
            }

            if (mat_khau !== xac_nhan_mat_khau) {
                return res.redirect('/auth/register?error=' + encodeURIComponent('Mật khẩu xác nhận không khớp'));
            }

            if (mat_khau.length < 6) {
                return res.redirect('/auth/register?error=' + encodeURIComponent('Mật khẩu phải có ít nhất 6 ký tự'));
            }

            // Kiểm tra email đã tồn tại
            const existingUser = await TaiKhoan.findByEmail(email);
            if (existingUser) {
                return res.redirect('/auth/register?error=' + encodeURIComponent('Email đã được sử dụng'));
            }

            // Tạo tài khoản mới
            const userData = {
                ho_ten: ho_ten.trim(),
                email: email.trim().toLowerCase(),
                so_dien_thoai: so_dien_thoai || null,
                mat_khau: mat_khau,
                vai_tro: 'khach_hang',
                trang_thai_tai_khoan: 1
            };

            const result = await TaiKhoan.create(userData);

            // Tự động đăng nhập sau khi đăng ký
            req.session.user = {
                id: result.insertId,
                ho_ten: userData.ho_ten,
                email: userData.email,
                so_dien_thoai: userData.so_dien_thoai,
                vai_tro: userData.vai_tro
            };

            res.redirect('/customer/profile?success=' + encodeURIComponent('Đăng ký thành công!'));

        } catch (error) {
            console.error('Register error:', error);
            res.redirect('/auth/register?error=' + encodeURIComponent('Có lỗi xảy ra khi đăng ký'));
        }
    }

    // Xử lý đăng xuất
    static async logout(req, res) {
        try {
            req.session.destroy((err) => {
                if (err) {
                    console.error('Logout error:', err);
                    return res.redirect('/?error=' + encodeURIComponent('Có lỗi xảy ra khi đăng xuất'));
                }
                res.redirect('/?success=' + encodeURIComponent('Đăng xuất thành công'));
            });
        } catch (error) {
            console.error('Logout error:', error);
            res.redirect('/?error=' + encodeURIComponent('Có lỗi xảy ra khi đăng xuất'));
        }
    }

    // Chuyển hướng về dashboard tương ứng với vai trò
    static redirectToDashboard(req, res) {
        const user = req.session.user;
        
        switch (user.vai_tro) {
            case 'quan_tri':
                return res.redirect('/admin/dashboard');
            case 'nhan_vien':
                return res.redirect('/employee/orders');
            case 'khach_hang':
                return res.redirect('/customer/profile');
            default:
                return res.redirect('/');
        }
    }

    // Hiển thị trang quên mật khẩu
    static async showForgotPassword(req, res) {
        try {
            res.render('auth/forgot-password', {
                title: 'Quên mật khẩu',
                error: req.query.error || null,
                success: req.query.success || null,
                layout: 'layout/index'
            });
        } catch (error) {
            console.error('Show forgot password error:', error);
            res.render('error', {
                title: 'Lỗi',
                error: { message: 'Không thể tải trang quên mật khẩu' },
                layout: 'layout/index'
            });
        }
    }

    // Xử lý quên mật khẩu
    static async forgotPassword(req, res) {
        try {
            const { email } = req.body;

            if (!email) {
                return res.redirect('/auth/forgot-password?error=' + encodeURIComponent('Vui lòng nhập email'));
            }

            // Kiểm tra email có tồn tại không
            const user = await TaiKhoan.findByEmail(email);
            if (!user) {
                // Không tiết lộ email có tồn tại hay không vì lý do bảo mật
                return res.redirect('/auth/forgot-password?success=' + encodeURIComponent('Nếu email tồn tại, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu'));
            }

            // TODO: Implement email sending logic here
            // For now, just show success message
            res.redirect('/auth/forgot-password?success=' + encodeURIComponent('Nếu email tồn tại, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu'));

        } catch (error) {
            console.error('Forgot password error:', error);
            res.redirect('/auth/forgot-password?error=' + encodeURIComponent('Có lỗi xảy ra'));
        }
    }
}

module.exports = AuthController;
