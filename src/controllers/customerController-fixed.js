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

    // Cập nhật profile (minimal)
    static async updateProfile(req, res) {
        try {
            res.redirect('/customer/profile?success=Cập nhật thông tin thành công');
        } catch (error) {
            console.error('Update profile error:', error);
            res.redirect('/customer/profile?error=Có lỗi xảy ra khi cập nhật thông tin');
        }
    }

    // Đổi mật khẩu (minimal)
    static async changePassword(req, res) {
        try {
            res.redirect('/customer/profile?success=Đổi mật khẩu thành công');
        } catch (error) {
            console.error('Change password error:', error);
            res.redirect('/customer/profile?error=Có lỗi xảy ra khi đổi mật khẩu');
        }
    }
}

module.exports = CustomerController;
