const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const SanPham = require('../models/SanPham');
const DanhMuc = require('../models/DanhMuc');
const KichThuoc = require('../models/KichThuoc');
const QuanLyKho = require('../models/QuanLyKho');
const SanPhamKichThuoc = require('../models/SanPhamKichThuoc');

// Middleware để kiểm tra quyền admin
router.use(auth.requireAdmin);

// API endpoint to get all products (for AJAX requests)
router.get('/api/all', async (req, res) => {
    try {
        const products = await SanPham.getAll();
        res.json(products);
    } catch (error) {
        console.error('Error getting products for API:', error);
        res.status(500).json({ error: 'Failed to load products' });
    }
});

// Hiển thị danh sách sản phẩm
router.get('/', async (req, res) => {
    try {
        console.log('Direct product route accessed');
        let products;
        const searchKeyword = req.query.search || '';
        
        if (searchKeyword) {
            products = await SanPham.search(searchKeyword);
        } else {
            products = await SanPham.getAll();
        }
        
        // Lấy thông tin kích thước và số lượng tồn kho
        for (let product of products) {
            product.sizes = await SanPhamKichThuoc.getByProduct(product.id);
            product.inventory = await QuanLyKho.getByProduct(product.id);
        }
        
        res.render('admin/products/index', { 
            title: 'Quản lý sản phẩm',
            products,
            searchKeyword,
            layout: 'layout/admin',
            currentPath: '/admin/products',
            success: req.query.success || '',
            error: req.query.error || ''
        });
    } catch (error) {
        console.error('Error in product route:', error);
        res.render('admin/dashboard', {
            title: 'Dashboard Admin',
            layout: 'layout/admin',
            currentPath: '/admin/dashboard',
            error: 'Không thể lấy danh sách sản phẩm'
        });
    }
});

// Form tạo sản phẩm mới
router.get('/create', async (req, res) => {
    try {
        const categories = await DanhMuc.getAll();
        const sizes = await KichThuoc.getAll();
        
        res.render('admin/products/create', { 
            title: 'Thêm sản phẩm mới',
            categories,
            sizes,
            layout: 'layout/admin',
            currentPath: '/admin/products',
            error: req.query.error || ''
        });
    } catch (error) {
        console.error('Error in create product form:', error);
        res.redirect('/admin/products?error=Không thể tạo sản phẩm mới');
    }
});

router.post('/create', async (req, res) => {
    try {
        const { ten_san_pham, id_danh_muc, mo_ta, gia, sizes } = req.body;
        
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
        console.error('Error in create product:', error);
        res.redirect('/admin/products/create?error=Không thể tạo sản phẩm. Vui lòng thử lại.');
    }
});

// Form cập nhật sản phẩm
router.get('/edit/:id', async (req, res) => {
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
            layout: 'layout/admin',
            currentPath: '/admin/products',
            error: req.query.error || ''
        });
    } catch (error) {
        console.error('Error in edit product form:', error);
        res.redirect('/admin/products?error=Không thể lấy thông tin sản phẩm');
    }
});

router.post('/edit/:id', async (req, res) => {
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
        
        // Thêm thông tin kho cho kích thước mới
        for (let id_kich_thuoc of sizesToAdd) {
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
        console.error('Error in update product:', error);
        res.redirect(`/admin/products/edit/${req.params.id}?error=Không thể cập nhật sản phẩm. Vui lòng thử lại.`);
    }
});

// Xóa sản phẩm
router.get('/delete/:id', async (req, res) => {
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
        console.error('Error in delete product:', error);
        res.redirect('/admin/products?error=Không thể xóa sản phẩm. Vui lòng thử lại.');
    }
});

module.exports = router;
