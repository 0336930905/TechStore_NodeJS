const SanPham = require('../models/SanPham');
const DanhMuc = require('../models/DanhMuc');
const KichThuoc = require('../models/KichThuoc');
const QuanLyKho = require('../models/QuanLyKho');
const SanPhamKichThuoc = require('../models/SanPhamKichThuoc');

class AdminProductController {
    // Hiển thị trang danh sách sản phẩm
    static async index(req, res) {
        try {
            console.log('AdminProductController.index executed');
            let products;
            const searchKeyword = req.query.search || '';
            
            if (searchKeyword) {
                console.log('Searching for products with keyword:', searchKeyword);
                products = await SanPham.search(searchKeyword);
            } else {
                console.log('Getting all products');
                products = await SanPham.getAll();
            }
            
            // Lấy thông tin kích thước và số lượng tồn kho
            for (let product of products) {
                product.sizes = await SanPhamKichThuoc.getByProduct(product.id);
                product.inventory = await QuanLyKho.getByProduct(product.id);
            }
            
            console.log('Rendering admin/products/index view');
            res.render('admin/products/index', { 
                title: 'Quản lý sản phẩm',
                products,
                searchKeyword,
                currentPath: '/admin/products',
                success: req.query.success || '',
                error: req.query.error || '',
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi khi lấy danh sách sản phẩm:', error);
            return res.render('admin/dashboard', {
                title: 'Dashboard Admin',
                currentPath: '/admin/dashboard',
                error: 'Không thể lấy danh sách sản phẩm',
                layout: 'layout/admin'
            });
        }
    }

    // Hiển thị form tạo sản phẩm mới
    static async showCreateForm(req, res) {
        try {
            const categories = await DanhMuc.getAll();
            const sizes = await KichThuoc.getAll();
            
            res.render('admin/products/create', { 
                title: 'Thêm sản phẩm mới',
                categories,
                sizes,
                currentPath: '/admin/products',
                error: req.query.error || '',
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi khi lấy dữ liệu form tạo sản phẩm:', error);
            res.redirect('/admin/products?error=Không thể tạo sản phẩm mới');
        }
    }

    // Xử lý tạo sản phẩm mới
    static async create(req, res) {
        try {
            const { ten_san_pham, id_danh_muc, mo_ta, gia, sizes, stock } = req.body;
            
            // Kiểm tra dữ liệu đầu vào
            if (!ten_san_pham || !id_danh_muc || !gia) {
                return res.redirect('/admin/products/create?error=Vui lòng nhập đầy đủ thông tin sản phẩm');
            }
            
            // Tạo sản phẩm mới
            const result = await SanPham.create({ 
                ten_san_pham, 
                id_danh_muc, 
                mo_ta, 
                gia 
            });
            
            const id_san_pham = result.insertId;
            
            // Thêm kích thước cho sản phẩm
            if (sizes && Array.isArray(sizes)) {
                // Sử dụng SanPhamKichThuoc để thêm nhiều kích thước cùng lúc
                await SanPhamKichThuoc.updateProductSizes(id_san_pham, sizes);
                
                // Thêm thông tin kho cho từng kích thước
                for (let id_kich_thuoc of sizes) {
                    const stockKey = `stock_${id_kich_thuoc}`;
                    const so_luong = req.body[stockKey] || 0;
                    
                    await QuanLyKho.create({
                        id_san_pham,
                        id_kich_thuoc,
                        so_luong
                    });
                }
            }
            
            res.redirect('/admin/products?success=Tạo sản phẩm mới thành công');
        } catch (error) {
            console.error('Lỗi khi tạo sản phẩm mới:', error);
            res.redirect('/admin/products/create?error=Không thể tạo sản phẩm. Vui lòng thử lại.');
        }
    }

    // Hiển thị form cập nhật sản phẩm
    static async showEditForm(req, res) {
        try {
            const { id } = req.params;
            const product = await SanPham.findById(id);
            
            if (!product) {
                return res.redirect('/admin/products?error=Không tìm thấy sản phẩm');
            }
            
            const categories = await DanhMuc.getAll();
            const allSizes = await KichThuoc.getAll();
            const productSizes = await SanPhamKichThuoc.getByProduct(id);
            const inventory = await QuanLyKho.getByProduct(id);
            
            // Tạo map số lượng theo kích thước
            const stockMap = {};
            inventory.forEach(item => {
                stockMap[item.id_kich_thuoc] = item.so_luong;
            });
            
            res.render('admin/products/edit', { 
                title: 'Cập nhật sản phẩm',
                product,
                categories,
                allSizes,
                productSizes,
                stockMap,
                currentPath: '/admin/products',
                error: req.query.error || '',
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi khi lấy thông tin sản phẩm:', error);
            res.redirect('/admin/products?error=Không thể lấy thông tin sản phẩm');
        }
    }

    // Xử lý cập nhật sản phẩm
    static async update(req, res) {
        try {
            const { id } = req.params;
            const { ten_san_pham, id_danh_muc, mo_ta, gia, sizes } = req.body;
            
            // Kiểm tra dữ liệu đầu vào
            if (!ten_san_pham || !id_danh_muc || !gia) {
                return res.redirect(`/admin/products/edit/${id}?error=Vui lòng nhập đầy đủ thông tin sản phẩm`);
            }
            
            // Kiểm tra xem sản phẩm có tồn tại không
            const product = await SanPham.findById(id);
            if (!product) {
                return res.redirect('/admin/products?error=Không tìm thấy sản phẩm');
            }
            
            // Cập nhật sản phẩm
            await SanPham.update(id, { 
                ten_san_pham, 
                id_danh_muc, 
                mo_ta, 
                gia 
            });
            
            // Lấy kích thước hiện tại của sản phẩm
            const currentSizes = await SanPhamKichThuoc.getByProduct(id);
            const currentSizeIds = currentSizes.map(size => size.id.toString());
            
            // Xử lý kích thước - sử dụng updateProductSizes để cập nhật một lần
            const newSizes = sizes || [];
            await SanPhamKichThuoc.updateProductSizes(id, newSizes);
            
            // Xác định kích thước mới được thêm vào để tạo thông tin kho
            const sizesToAdd = newSizes.filter(sizeId => !currentSizeIds.includes(sizeId.toString()));
            
            // Thêm kích thước mới
            for (let id_kich_thuoc of sizesToAdd) {
                // Thêm thông tin kho cho kích thước mới
                const stockKey = `stock_${id_kich_thuoc}`;
                const so_luong = req.body[stockKey] || 0;
                
                await QuanLyKho.create({
                    id_san_pham: id,
                    id_kich_thuoc,
                    so_luong
                });
            }
            
            // Cập nhật số lượng tồn kho cho tất cả kích thước
            for (let id_kich_thuoc of newSizes) {
                const stockKey = `stock_${id_kich_thuoc}`;
                const so_luong = req.body[stockKey] || 0;
                
                // Kiểm tra xem đã có thông tin kho chưa
                const stockInfo = await QuanLyKho.findByProductAndSize(id, id_kich_thuoc);
                
                if (stockInfo) {
                    await QuanLyKho.updateStockByProductAndSize(id, id_kich_thuoc, so_luong);
                } else {
                    await QuanLyKho.create({
                        id_san_pham: id,
                        id_kich_thuoc,
                        so_luong
                    });
                }
            }
            
            res.redirect('/admin/products?success=Cập nhật sản phẩm thành công');
        } catch (error) {
            console.error('Lỗi khi cập nhật sản phẩm:', error);
            res.redirect(`/admin/products/edit/${req.params.id}?error=Không thể cập nhật sản phẩm. Vui lòng thử lại.`);
        }
    }

    // Xử lý xóa sản phẩm
    static async delete(req, res) {
        try {
            const { id } = req.params;
            
            // Kiểm tra xem sản phẩm có tồn tại không
            const product = await SanPham.findById(id);
            if (!product) {
                return res.redirect('/admin/products?error=Không tìm thấy sản phẩm');
            }
            
            // Xóa tất cả kích thước của sản phẩm bằng SanPhamKichThuoc
            await SanPhamKichThuoc.deleteByProduct(id);
            
            // Xóa thông tin kho của sản phẩm
            await QuanLyKho.deleteByProduct(id);
            
            // Xóa sản phẩm
            await SanPham.delete(id);
            
            res.redirect('/admin/products?success=Xóa sản phẩm thành công');
        } catch (error) {
            console.error('Lỗi khi xóa sản phẩm:', error);
            res.redirect('/admin/products?error=Không thể xóa sản phẩm. Vui lòng thử lại.');
        }
    }

    // API - Lấy kích thước của sản phẩm
    static async getProductSizes(req, res) {
        try {
            const { id } = req.params;
            const sizes = await SanPham.getSizes(id);
            res.json(sizes);
        } catch (error) {
            console.error('Lỗi khi lấy kích thước sản phẩm:', error);
            res.status(500).json({ error: 'Không thể lấy thông tin kích thước' });
        }
    }
}

module.exports = AdminProductController;
