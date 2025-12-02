const DanhMuc = require('../models/DanhMuc');

class AdminCategoryController {
    // Hiển thị trang danh sách danh mục
    static async index(req, res) {
        try {
            const categories = await DanhMuc.getAll();
            
            // Lấy số lượng sản phẩm cho mỗi danh mục
            for (let category of categories) {
                category.product_count = await DanhMuc.countProducts(category.id);
            }
            
            res.render('admin/categories/index', { 
                title: 'Quản lý danh mục',
                categories,
                currentPath: '/admin/categories',
                success: req.query.success,
                error: req.query.error,
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi khi lấy danh sách danh mục:', error);
            res.redirect('/admin/dashboard?error=Không thể lấy danh sách danh mục');
        }
    }
    // Hiển thị form tạo danh mục mới
    static async showCreateForm(req, res) {
        res.render('admin/categories/create', { 
            title: 'Thêm danh mục mới',
            currentPath: '/admin/categories',
            error: req.query.error,
            layout: 'layout/admin'
        });
    }

    // Xử lý tạo danh mục mới
    // Xử lý tạo danh mục mới
    static async create(req, res) {
        try {
            const { ten_danh_muc } = req.body;
            
            // Kiểm tra dữ liệu đầu vào
            if (!ten_danh_muc) {
                return res.redirect('/admin/categories/create?error=Vui lòng nhập tên danh mục');
            }
            
            // Tạo danh mục mới
            await DanhMuc.create({ ten_danh_muc });
            
            res.redirect('/admin/categories?success=Tạo danh mục mới thành công');
        } catch (error) {
            console.error('Lỗi khi tạo danh mục mới:', error);
            res.redirect('/admin/categories/create?error=Không thể tạo danh mục. Vui lòng thử lại.');
        }
    }

    // Hiển thị form cập nhật danh mục
    static async showEditForm(req, res) {
        try {
            const { id } = req.params;
            const category = await DanhMuc.findById(id);
            
            if (!category) {
                return res.redirect('/admin/categories?error=Không tìm thấy danh mục');
            }
            
            res.render('admin/categories/edit', { 
                title: 'Cập nhật danh mục',
                category,
                currentPath: '/admin/categories',
                error: req.query.error,
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi khi lấy thông tin danh mục:', error);
            res.redirect('/admin/categories?error=Không thể lấy thông tin danh mục');
        }
    }

    // Xử lý cập nhật danh mục
    static async update(req, res) {
        try {
            const { id } = req.params;
            const { ten_danh_muc } = req.body;
            
            // Kiểm tra dữ liệu đầu vào
            if (!ten_danh_muc) {
                return res.redirect(`/admin/categories/edit/${id}?error=Vui lòng nhập tên danh mục`);
            }
            
            // Kiểm tra xem danh mục có tồn tại không
            const category = await DanhMuc.findById(id);
            if (!category) {
                return res.redirect('/admin/categories?error=Không tìm thấy danh mục');
            }
            
            // Cập nhật danh mục
            await DanhMuc.update(id, { ten_danh_muc });
            
            res.redirect('/admin/categories?success=Cập nhật danh mục thành công');
        } catch (error) {
            console.error('Lỗi khi cập nhật danh mục:', error);
            res.redirect(`/admin/categories/edit/${req.params.id}?error=Không thể cập nhật danh mục. Vui lòng thử lại.`);
        }
    }

    // Xử lý xóa danh mục
    static async delete(req, res) {
        try {
            const { id } = req.params;
            
            // Kiểm tra xem danh mục có tồn tại không
            const category = await DanhMuc.findById(id);
            if (!category) {
                return res.redirect('/admin/categories?error=Không tìm thấy danh mục');
            }
            
            // Kiểm tra xem danh mục có sản phẩm không
            const hasProducts = await DanhMuc.hasProducts(id);
            if (hasProducts) {
                return res.redirect('/admin/categories?error=Không thể xóa danh mục đã có sản phẩm');
            }
            
            // Xóa danh mục
            await DanhMuc.delete(id);
            
            res.redirect('/admin/categories?success=Xóa danh mục thành công');
        } catch (error) {
            console.error('Lỗi khi xóa danh mục:', error);
            res.redirect('/admin/categories?error=Không thể xóa danh mục. Vui lòng thử lại.');
        }
    }
}

module.exports = AdminCategoryController;
