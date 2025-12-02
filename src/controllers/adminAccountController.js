const TaiKhoan = require('../models/TaiKhoan');
const bcrypt = require('bcryptjs');

class AdminAccountController {
    // Hiển thị trang quản lý tài khoản
    static async index(req, res) {
        try {
            const accounts = await TaiKhoan.getAll();
            res.render('admin/accounts/index', { 
                title: 'Quản lý tài khoản',
                accounts,
                currentPath: '/admin/accounts',
                success: req.query.success,
                error: req.query.error,
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi khi lấy danh sách tài khoản:', error);
            res.redirect('/admin/dashboard?error=Không thể lấy danh sách tài khoản');
        }
    }

    // Hiển thị form tạo tài khoản mới
    static async showCreateForm(req, res) {
        res.render('admin/accounts/create', { 
            title: 'Thêm tài khoản mới',
            currentPath: '/admin/accounts',
            error: req.query.error,
            layout: 'layout/admin'
        });
    }

    // Xử lý tạo tài khoản mới
    static async create(req, res) {
        try {
            const { ho_ten, email, so_dien_thoai, mat_khau, xac_nhan_mat_khau, vai_tro } = req.body;
            
            // Kiểm tra dữ liệu đầu vào
            if (!ho_ten || !email || !mat_khau || !vai_tro) {
                return res.redirect('/admin/accounts/create?error=Vui lòng nhập đầy đủ thông tin bắt buộc');
            }
            
            // Kiểm tra mật khẩu xác nhận
            if (mat_khau !== xac_nhan_mat_khau) {
                return res.redirect('/admin/accounts/create?error=Mật khẩu xác nhận không khớp');
            }
            
            // Kiểm tra xem email đã tồn tại chưa
            const existingAccount = await TaiKhoan.findByEmail(email);
            if (existingAccount) {
                return res.redirect('/admin/accounts/create?error=Email đã tồn tại trong hệ thống');
            }
            
            // Tạo tài khoản mới
            await TaiKhoan.create({
                ho_ten,
                email,
                so_dien_thoai,
                mat_khau,
                vai_tro,
                trang_thai_tai_khoan: 1 // Mặc định là hoạt động
            });
            
            res.redirect('/admin/accounts?success=Tạo tài khoản mới thành công');
        } catch (error) {
            console.error('Lỗi khi tạo tài khoản mới:', error);
            res.redirect('/admin/accounts/create?error=Không thể tạo tài khoản. Vui lòng thử lại.');
        }
    }

    // Hiển thị form cập nhật tài khoản
    static async showEditForm(req, res) {
        try {
            const { id } = req.params;
            const account = await TaiKhoan.findById(id);
            
            if (!account) {
                return res.redirect('/admin/accounts?error=Không tìm thấy tài khoản');
            }
            
            res.render('admin/accounts/edit', { 
                title: 'Cập nhật tài khoản',
                account,
                currentPath: '/admin/accounts',
                error: req.query.error,
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi khi lấy thông tin tài khoản:', error);
            res.redirect('/admin/accounts?error=Không thể lấy thông tin tài khoản');
        }
    }

    // Xử lý cập nhật tài khoản
    static async update(req, res) {
        try {
            const { id } = req.params;
            const { ho_ten, email, so_dien_thoai, vai_tro, trang_thai_tai_khoan } = req.body;
            
            // Kiểm tra dữ liệu đầu vào
            if (!ho_ten || !email || !vai_tro) {
                return res.redirect(`/admin/accounts/edit/${id}?error=Vui lòng nhập đầy đủ thông tin bắt buộc`);
            }
            
            // Kiểm tra xem tài khoản có tồn tại không
            const account = await TaiKhoan.findById(id);
            if (!account) {
                return res.redirect('/admin/accounts?error=Không tìm thấy tài khoản');
            }
            
            // Kiểm tra xem email đã tồn tại chưa (nếu đổi email)
            if (email !== account.email) {
                const existingAccount = await TaiKhoan.findByEmail(email);
                if (existingAccount) {
                    return res.redirect(`/admin/accounts/edit/${id}?error=Email đã tồn tại trong hệ thống`);
                }
            }
            
            // Cập nhật tài khoản
            await TaiKhoan.update(id, {
                ho_ten,
                email,
                so_dien_thoai,
                vai_tro,
                trang_thai_tai_khoan: trang_thai_tai_khoan || 1
            });
            
            res.redirect('/admin/accounts?success=Cập nhật tài khoản thành công');
        } catch (error) {
            console.error('Lỗi khi cập nhật tài khoản:', error);
            res.redirect(`/admin/accounts/edit/${req.params.id}?error=Không thể cập nhật tài khoản. Vui lòng thử lại.`);
        }
    }

    // Hiển thị form đổi mật khẩu
    static async showChangePasswordForm(req, res) {
        try {
            const { id } = req.params;
            const account = await TaiKhoan.findById(id);
            
            if (!account) {
                return res.redirect('/admin/accounts?error=Không tìm thấy tài khoản');
            }
            
            res.render('admin/accounts/change-password', { 
                title: 'Đổi mật khẩu',
                account,
                currentPath: '/admin/accounts',
                error: req.query.error,
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi khi lấy thông tin tài khoản:', error);
            res.redirect('/admin/accounts?error=Không thể lấy thông tin tài khoản');
        }
    }

    // Xử lý đổi mật khẩu
    static async changePassword(req, res) {
        try {
            const { id } = req.params;
            const { mat_khau_moi, xac_nhan_mat_khau } = req.body;
            
            // Kiểm tra dữ liệu đầu vào
            if (!mat_khau_moi || !xac_nhan_mat_khau) {
                return res.redirect(`/admin/accounts/change-password/${id}?error=Vui lòng nhập đầy đủ thông tin`);
            }
            
            // Kiểm tra xem tài khoản có tồn tại không
            const account = await TaiKhoan.findById(id);
            if (!account) {
                return res.redirect('/admin/accounts?error=Không tìm thấy tài khoản');
            }
            
            // Kiểm tra mật khẩu xác nhận
            if (mat_khau_moi !== xac_nhan_mat_khau) {
                return res.redirect(`/admin/accounts/change-password/${id}?error=Mật khẩu xác nhận không khớp`);
            }
            
            // Cập nhật mật khẩu
            await TaiKhoan.updatePassword(id, mat_khau_moi);
            
            res.redirect('/admin/accounts?success=Đổi mật khẩu thành công');
        } catch (error) {
            console.error('Lỗi khi đổi mật khẩu:', error);
            res.redirect(`/admin/accounts/change-password/${req.params.id}?error=Không thể đổi mật khẩu. Vui lòng thử lại.`);
        }
    }

    // Hiển thị form khóa tài khoản
    static async showLockForm(req, res) {
        try {
            const { id } = req.params;
            const account = await TaiKhoan.findById(id);
            
            if (!account) {
                return res.redirect('/admin/accounts?error=Không tìm thấy tài khoản');
            }
            
            res.render('admin/accounts/lock', { 
                title: 'Khóa tài khoản',
                account,
                currentPath: '/admin/accounts',
                error: req.query.error,
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi khi lấy thông tin tài khoản:', error);
            res.redirect('/admin/accounts?error=Không thể lấy thông tin tài khoản');
        }
    }

    // Xử lý khóa tài khoản
    static async lockAccount(req, res) {
        try {
            const { id } = req.params;
            const { ly_do_khoa } = req.body;
            
            // Kiểm tra dữ liệu đầu vào
            if (!ly_do_khoa) {
                return res.redirect(`/admin/accounts/lock/${id}?error=Vui lòng nhập lý do khóa tài khoản`);
            }
            
            // Kiểm tra xem tài khoản có tồn tại không
            const account = await TaiKhoan.findById(id);
            if (!account) {
                return res.redirect('/admin/accounts?error=Không tìm thấy tài khoản');
            }
            
            // Khóa tài khoản
            await TaiKhoan.lockAccount(id, ly_do_khoa);
            
            res.redirect('/admin/accounts?success=Khóa tài khoản thành công');
        } catch (error) {
            console.error('Lỗi khi khóa tài khoản:', error);
            res.redirect(`/admin/accounts/lock/${req.params.id}?error=Không thể khóa tài khoản. Vui lòng thử lại.`);
        }
    }

    // Xử lý mở khóa tài khoản
    static async unlockAccount(req, res) {
        try {
            const { id } = req.params;
            
            // Kiểm tra xem tài khoản có tồn tại không
            const account = await TaiKhoan.findById(id);
            if (!account) {
                return res.redirect('/admin/accounts?error=Không tìm thấy tài khoản');
            }
            
            // Mở khóa tài khoản
            await TaiKhoan.unlockAccount(id);
            
            res.redirect('/admin/accounts?success=Mở khóa tài khoản thành công');
        } catch (error) {
            console.error('Lỗi khi mở khóa tài khoản:', error);
            res.redirect('/admin/accounts?error=Không thể mở khóa tài khoản. Vui lòng thử lại.');
        }
    }

    // Xử lý xóa tài khoản (chỉ cho phép xóa tài khoản chưa có giao dịch)
    static async delete(req, res) {
        try {
            const { id } = req.params;
            
            // Kiểm tra xem tài khoản có tồn tại không
            const account = await TaiKhoan.findById(id);
            if (!account) {
                return res.redirect('/admin/accounts?error=Không tìm thấy tài khoản');
            }
            
            // Xóa tài khoản
            await TaiKhoan.delete(id);
            
            res.redirect('/admin/accounts?success=Xóa tài khoản thành công');
        } catch (error) {
            console.error('Lỗi khi xóa tài khoản:', error);
            res.redirect('/admin/accounts?error=Không thể xóa tài khoản. Tài khoản có thể đã có dữ liệu liên quan.');
        }
    }
}

module.exports = AdminAccountController;
