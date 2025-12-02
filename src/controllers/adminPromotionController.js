const KhuyenMai = require('../models/KhuyenMai');
const KhuyenMaiSanPham = require('../models/KhuyenMaiSanPham');
const SanPham = require('../models/SanPham');
const DanhMuc = require('../models/DanhMuc');

class AdminPromotionController {
    // Hiển thị danh sách khuyến mãi
    static async index(req, res) {
        try {
            // Lấy danh sách khuyến mãi từ database
            const promotions = await KhuyenMai.layTatCaKhuyenMai();
            
            res.render('admin/promotions/index', {
                title: 'Quản lý khuyến mãi',
                promotions,
                currentPath: '/admin/promotions',
                success: req.query.success || '',
                error: req.query.error || '',
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi khi lấy danh sách khuyến mãi:', error);
            res.redirect('/admin/dashboard?error=Không thể lấy danh sách khuyến mãi');
        }
    }

    // Hiển thị form tạo khuyến mãi mới
    static async showCreateForm(req, res) {
        try {
            const products = await SanPham.getAll();
            
            res.render('admin/promotions/create', {
                title: 'Thêm khuyến mãi mới',
                products,
                currentPath: '/admin/promotions',
                error: req.query.error || '',
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi khi lấy dữ liệu form tạo khuyến mãi:', error);
            res.redirect('/admin/promotions?error=Không thể tạo khuyến mãi mới');
        }
    }

    // Xử lý tạo khuyến mãi mới
    static async create(req, res) {
        try {
            const { ten_khuyen_mai, phan_tram_giam, ngay_bat_dau, ngay_ket_thuc } = req.body;
            
            // Kiểm tra dữ liệu đầu vào
            if (!ten_khuyen_mai || !phan_tram_giam || !ngay_bat_dau || !ngay_ket_thuc) {
                return res.redirect('/admin/promotions/create?error=Vui lòng nhập đầy đủ thông tin khuyến mãi');
            }
            
            // Kiểm tra phần trăm giảm hợp lệ
            const discount = parseFloat(phan_tram_giam);
            if (isNaN(discount) || discount <= 0 || discount > 100) {
                return res.redirect('/admin/promotions/create?error=Phần trăm giảm phải từ 1 đến 100');
            }
            
            // Kiểm tra ngày bắt đầu và kết thúc
            const startDate = new Date(ngay_bat_dau);
            const endDate = new Date(ngay_ket_thuc);
            
            if (startDate > endDate) {
                return res.redirect('/admin/promotions/create?error=Ngày kết thúc phải sau ngày bắt đầu');
            }
            
            // Tạo khuyến mãi mới
            const id_khuyen_mai = await KhuyenMai.taoKhuyenMai(ten_khuyen_mai, discount, ngay_bat_dau, ngay_ket_thuc);
            
            // Xử lý áp dụng khuyến mãi cho các sản phẩm được chọn
            if (req.body.product_ids) {
                let productIds = req.body.product_ids;
                
                // Đảm bảo productIds là mảng
                if (!Array.isArray(productIds)) {
                    productIds = [productIds];
                }
                
                if (productIds.length > 0) {
                    await KhuyenMaiSanPham.apDungKhuyenMaiNhieuSanPham(id_khuyen_mai, productIds);
                }
            }
            
            res.redirect('/admin/promotions?success=Tạo khuyến mãi mới thành công');
        } catch (error) {
            console.error('Lỗi khi tạo khuyến mãi mới:', error);
            res.redirect('/admin/promotions/create?error=Không thể tạo khuyến mãi. Vui lòng thử lại.');
        }
    }

    // Hiển thị chi tiết khuyến mãi
    static async detail(req, res) {
        try {
            const { id } = req.params;
            
            // Lấy thông tin khuyến mãi
            const promotion = await KhuyenMai.layKhuyenMaiTheoId(id);
            
            if (!promotion) {
                return res.redirect('/admin/promotions?error=Không tìm thấy khuyến mãi');
            }
            
            // Lấy danh sách sản phẩm trong khuyến mãi
            const products = await KhuyenMaiSanPham.layDanhSachSanPhamTrongKhuyenMai(id);
            
            // Thống kê theo danh mục
            const categoryStats = await KhuyenMaiSanPham.thongKeKhuyenMaiTheoDanhMuc(id);
            
            res.render('admin/promotions/detail', {
                title: `Chi tiết khuyến mãi: ${promotion.ten_khuyen_mai}`,
                promotion,
                products,
                categoryStats,
                currentPath: '/admin/promotions',
                error: req.query.error || '',
                success: req.query.success || '',
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi khi lấy chi tiết khuyến mãi:', error);
            res.redirect('/admin/promotions?error=Không thể lấy chi tiết khuyến mãi');
        }
    }

    // Hiển thị form chỉnh sửa khuyến mãi
    static async showEditForm(req, res) {
        try {
            const { id } = req.params;
            
            // Lấy thông tin khuyến mãi
            const promotion = await KhuyenMai.layKhuyenMaiTheoId(id);
            
            if (!promotion) {
                return res.redirect('/admin/promotions?error=Không tìm thấy khuyến mãi');
            }
            
            // Lấy danh sách sản phẩm trong khuyến mãi
            const selectedProducts = await KhuyenMaiSanPham.layDanhSachSanPhamTrongKhuyenMai(id);
            
            // Lấy danh sách sản phẩm chưa có trong khuyến mãi
            const availableProducts = await KhuyenMaiSanPham.layDanhSachSanPhamChuaCoKhuyenMai(id);
            
            res.render('admin/promotions/edit', {
                title: `Chỉnh sửa khuyến mãi: ${promotion.ten_khuyen_mai}`,
                promotion,
                selectedProducts,
                availableProducts,
                currentPath: '/admin/promotions',
                error: req.query.error || '',
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi khi lấy thông tin khuyến mãi:', error);
            res.redirect('/admin/promotions?error=Không thể lấy thông tin khuyến mãi');
        }
    }

    // Xử lý cập nhật khuyến mãi
    static async update(req, res) {
        try {
            const { id } = req.params;
            const { ten_khuyen_mai, phan_tram_giam, ngay_bat_dau, ngay_ket_thuc } = req.body;
            
            // Kiểm tra dữ liệu đầu vào
            if (!ten_khuyen_mai || !phan_tram_giam || !ngay_bat_dau || !ngay_ket_thuc) {
                return res.redirect(`/admin/promotions/edit/${id}?error=Vui lòng nhập đầy đủ thông tin khuyến mãi`);
            }
            
            // Kiểm tra phần trăm giảm hợp lệ
            const discount = parseFloat(phan_tram_giam);
            if (isNaN(discount) || discount <= 0 || discount > 100) {
                return res.redirect(`/admin/promotions/edit/${id}?error=Phần trăm giảm phải từ 1 đến 100`);
            }
            
            // Kiểm tra ngày bắt đầu và kết thúc
            const startDate = new Date(ngay_bat_dau);
            const endDate = new Date(ngay_ket_thuc);
            
            if (startDate > endDate) {
                return res.redirect(`/admin/promotions/edit/${id}?error=Ngày kết thúc phải sau ngày bắt đầu`);
            }
            
            // Cập nhật khuyến mãi
            await KhuyenMai.capNhatKhuyenMai(id, ten_khuyen_mai, discount, ngay_bat_dau, ngay_ket_thuc);
            
            res.redirect(`/admin/promotions/detail/${id}?success=Cập nhật khuyến mãi thành công`);
        } catch (error) {
            console.error('Lỗi khi cập nhật khuyến mãi:', error);
            res.redirect(`/admin/promotions/edit/${req.params.id}?error=Không thể cập nhật khuyến mãi. Vui lòng thử lại.`);
        }
    }

    // Quản lý sản phẩm trong khuyến mãi
    static async manageProducts(req, res) {
        try {
            const { id } = req.params;
            
            // Lấy thông tin khuyến mãi
            const promotion = await KhuyenMai.layKhuyenMaiTheoId(id);
            
            if (!promotion) {
                return res.redirect('/admin/promotions?error=Không tìm thấy khuyến mãi');
            }
            
            // Lấy danh sách sản phẩm trong khuyến mãi
            const selectedProducts = await KhuyenMaiSanPham.layDanhSachSanPhamTrongKhuyenMai(id);
            
            // Lấy danh sách sản phẩm chưa có trong khuyến mãi
            const availableProducts = await KhuyenMaiSanPham.layDanhSachSanPhamChuaCoKhuyenMai(id);
            
            res.render('admin/promotions/manage-products', {
                title: `Quản lý sản phẩm - ${promotion.ten_khuyen_mai}`,
                promotion,
                selectedProducts,
                availableProducts,
                currentPath: '/admin/promotions',
                error: req.query.error || '',
                success: req.query.success || '',
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi khi lấy dữ liệu quản lý sản phẩm:', error);
            res.redirect('/admin/promotions?error=Không thể quản lý sản phẩm khuyến mãi');
        }
    }

    // Thêm sản phẩm vào khuyến mãi
    static async addProducts(req, res) {
        try {
            const { id } = req.params;
            const { product_ids } = req.body;
            
            if (!product_ids || !Array.isArray(product_ids) || product_ids.length === 0) {
                return res.redirect(`/admin/promotions/manage-products/${id}?error=Vui lòng chọn ít nhất một sản phẩm`);
            }
            
            // Thêm các sản phẩm vào khuyến mãi
            await KhuyenMaiSanPham.apDungKhuyenMaiNhieuSanPham(id, product_ids);
            
            res.redirect(`/admin/promotions/manage-products/${id}?success=Đã thêm ${product_ids.length} sản phẩm vào khuyến mãi`);
        } catch (error) {
            console.error('Lỗi khi thêm sản phẩm vào khuyến mãi:', error);
            res.redirect(`/admin/promotions/manage-products/${req.params.id}?error=Không thể thêm sản phẩm vào khuyến mãi`);
        }
    }

    // Xóa sản phẩm khỏi khuyến mãi
    static async removeProduct(req, res) {
        try {
            const { id, productId } = req.params;
            
            // Xóa sản phẩm khỏi khuyến mãi
            await KhuyenMaiSanPham.loaiBoKhuyenMai(id, productId);
            
            res.redirect(`/admin/promotions/manage-products/${id}?success=Đã xóa sản phẩm khỏi khuyến mãi`);
        } catch (error) {
            console.error('Lỗi khi xóa sản phẩm khỏi khuyến mãi:', error);
            res.redirect(`/admin/promotions/manage-products/${req.params.id}?error=Không thể xóa sản phẩm khỏi khuyến mãi`);
        }
    }

    // Xóa khuyến mãi
    static async delete(req, res) {
        try {
            const { id } = req.params;
            
            // Kiểm tra xem khuyến mãi có tồn tại không
            const promotion = await KhuyenMai.layKhuyenMaiTheoId(id);
            if (!promotion) {
                return res.redirect('/admin/promotions?error=Không tìm thấy khuyến mãi');
            }
            
            // Xóa khuyến mãi
            await KhuyenMai.xoaKhuyenMai(id);
            
            res.redirect('/admin/promotions?success=Xóa khuyến mãi thành công');
        } catch (error) {
            console.error('Lỗi khi xóa khuyến mãi:', error);
            res.redirect('/admin/promotions?error=Không thể xóa khuyến mãi. Vui lòng thử lại.');
        }
    }

    // API method to get all products (for AJAX calls)
    static async getProductsApi(req, res) {
        try {
            const products = await SanPham.getAll();
            res.json(products);
        } catch (error) {
            console.error('Error getting products API:', error);
            res.status(500).json({ error: 'Failed to load products' });
        }
    }
}

module.exports = AdminPromotionController;
