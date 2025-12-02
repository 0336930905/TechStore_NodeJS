// Middleware cho authentication
const auth = {
    // Kiểm tra đăng nhập
    requireAuth: (req, res, next) => {
        if (req.session && req.session.user) {
            next();
        } else {
            res.redirect('/auth/login');
        }
    },

    // Kiểm tra quyền admin
    requireAdmin: (req, res, next) => {
        if (req.session && req.session.user && req.session.user.vai_tro === 'quan_tri') {
            next();
        } else {
            res.status(403).render('error', {
                title: 'Không có quyền truy cập',
                error: { message: 'Bạn không có quyền truy cập trang này' }
            });
        }
    },

    // Kiểm tra quyền nhân viên
    requireEmployee: (req, res, next) => {
        if (req.session && req.session.user && 
            (req.session.user.vai_tro === 'nhan_vien' || req.session.user.vai_tro === 'quan_tri')) {
            next();
        } else {
            res.status(403).render('error', {
                title: 'Không có quyền truy cập',
                error: { message: 'Bạn không có quyền truy cập trang này' }
            });
        }
    },

    // Kiểm tra quyền khách hàng
    requireCustomer: (req, res, next) => {
        if (req.session && req.session.user && req.session.user.vai_tro === 'khach_hang') {
            next();
        } else {
            res.redirect('/auth/login');
        }
    },

    // Debug middleware để kiểm tra session
    debugSession: (req, res, next) => {
        console.log('🔍 Session Debug:', {
            path: req.path,
            hasSession: !!req.session,
            hasUser: !!req.session?.user,
            userKeys: req.session?.user ? Object.keys(req.session.user) : [],
            userId: req.session?.user?.id,
            userIdTaiKhoan: req.session?.user?.id_tai_khoan,
            userVaiTro: req.session?.user?.vai_tro
        });
        next();
    }
};

// Kiểm tra đăng nhập (cho customer và employee)
exports.requireAuth = (req, res, next) => {
    if (!req.session.user) {
        return res.redirect('/login');
    }
    
    // Chỉ cho phép customer và employee
    if (!['customer', 'employee'].includes(req.session.user.role)) {
        return res.status(403).render('error', { 
            error: 'Bạn không có quyền truy cập chức năng này' 
        });
    }
    
    next();
};

module.exports = auth;
