const QuanLyKho = require('../models/QuanLyKho');
const SanPham = require('../models/SanPham');
const KichThuoc = require('../models/KichThuoc');
const DanhMuc = require('../models/DanhMuc');
const LichSuKho = require('../models/LichSuKho');

class AdminInventoryController {
    // Hiển thị danh sách kho hàng
    static async index(req, res) {
        try {
            const { search, category, lowStock, page = 1 } = req.query;
            const limit = 20;
            const offset = (page - 1) * limit;

            // Lấy danh sách sản phẩm với thông tin kho và danh mục
            let inventoryData = [];
            
            if (search) {
                inventoryData = await AdminInventoryController.getInventoryWithSearch(search);
            } else if (category) {
                inventoryData = await AdminInventoryController.getInventoryByCategory(category);
            } else if (lowStock === 'true') {
                inventoryData = await AdminInventoryController.getLowStockInventory();
            } else {
                inventoryData = await AdminInventoryController.getAllInventory();
            }

            // Lấy danh mục để hiển thị filter
            const categories = await DanhMuc.getAll();
            
            // Thống kê tổng quan
            const stats = await AdminInventoryController.getInventoryStats();

            res.render('admin/inventory/index', {
                title: 'Quản lý kho hàng',
                inventoryData,
                categories,
                stats,
                filters: {
                    search: search || '',
                    category: category || '',
                    lowStock: lowStock === 'true'
                },
                pagination: {
                    currentPage: parseInt(page),
                    totalPages: Math.ceil(inventoryData.length / limit)
                },
                currentPath: '/admin/inventory',
                success: req.query.success || '',
                error: req.query.error || '',
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi khi lấy danh sách kho hàng:', error);
            res.status(500).render('admin/inventory/index', {
                title: 'Quản lý kho hàng',
                inventoryData: [],
                categories: [],
                stats: AdminInventoryController.getEmptyStats(),
                filters: { search: '', category: '', lowStock: false },
                pagination: { currentPage: 1, totalPages: 1 },
                currentPath: '/admin/inventory',
                error: 'Không thể tải dữ liệu kho hàng',
                success: '',
                layout: 'layout/admin'
            });
        }
    }

    // Lấy tất cả dữ liệu kho hàng
    static async getAllInventory() {
        try {
            // Lấy tất cả sản phẩm với thông tin cơ bản
            const products = await SanPham.getAllWithImages();
            
            // Lấy thông tin kho cho từng sản phẩm
            const inventoryData = [];
            
            for (const product of products) {
                // Lấy các kích thước của sản phẩm
                const sizes = await SanPham.getSizes(product.id);
                
                // Lấy thông tin tồn kho cho từng kích thước
                const stockInfo = [];
                let totalStock = 0;
                
                for (const size of sizes) {
                    const stockData = await QuanLyKho.findByProductAndSize(product.id, size.id);
                    const quantity = stockData ? stockData.so_luong : 0;
                    
                    stockInfo.push({
                        size: size,
                        quantity: quantity,
                        status: AdminInventoryController.getStockStatus(quantity)
                    });
                    
                    totalStock += quantity;
                }
                
                inventoryData.push({
                    product: product,
                    stockInfo: stockInfo,
                    totalStock: totalStock,
                    stockStatus: AdminInventoryController.getStockStatus(totalStock),
                    hasStock: stockInfo.length > 0
                });
            }
            
            return inventoryData;
        } catch (error) {
            console.error('Lỗi khi lấy dữ liệu kho hàng:', error);
            throw error;
        }
    }

    // Lấy dữ liệu kho theo tìm kiếm
    static async getInventoryWithSearch(keyword) {
        try {
            const products = await SanPham.searchWithImages(keyword);
            return await AdminInventoryController.processInventoryData(products);
        } catch (error) {
            console.error('Lỗi khi tìm kiếm kho hàng:', error);
            throw error;
        }
    }

    // Lấy dữ liệu kho theo danh mục
    static async getInventoryByCategory(categoryId) {
        try {
            const products = await SanPham.getByCategoryWithImages(categoryId);
            return await AdminInventoryController.processInventoryData(products);
        } catch (error) {
            console.error('Lỗi khi lấy kho hàng theo danh mục:', error);
            throw error;
        }
    }

    // Lấy sản phẩm sắp hết hàng
    static async getLowStockInventory() {
        try {
            const lowStockItems = await QuanLyKho.getLowStock(50);
            const productIds = [...new Set(lowStockItems.map(item => item.id_san_pham))];
            
            const inventoryData = [];
            
            for (const productId of productIds) {
                const product = await SanPham.findByIdWithImages(productId);
                if (product) {
                    const sizes = await SanPham.getSizes(product.id);
                    const stockInfo = [];
                    let totalStock = 0;
                    
                    for (const size of sizes) {
                        const stockData = await QuanLyKho.findByProductAndSize(product.id, size.id);
                        const quantity = stockData ? stockData.so_luong : 0;
                        
                        if (quantity <= 10) {
                            stockInfo.push({
                                size: size,
                                quantity: quantity,
                                status: AdminInventoryController.getStockStatus(quantity)
                            });
                        }
                        
                        totalStock += quantity;
                    }
                    
                    if (stockInfo.length > 0) {
                        inventoryData.push({
                            product: product,
                            stockInfo: stockInfo,
                            totalStock: totalStock,
                            stockStatus: AdminInventoryController.getStockStatus(totalStock),
                            hasStock: true,
                            isLowStock: true
                        });
                    }
                }
            }
            
            return inventoryData;
        } catch (error) {
            console.error('Lỗi khi lấy sản phẩm sắp hết hàng:', error);
            throw error;
        }
    }

    // Xử lý dữ liệu kho hàng chung
    static async processInventoryData(products) {
        const inventoryData = [];
        
        for (const product of products) {
            const sizes = await SanPham.getSizes(product.id);
            const stockInfo = [];
            let totalStock = 0;
            
            for (const size of sizes) {
                const stockData = await QuanLyKho.findByProductAndSize(product.id, size.id);
                const quantity = stockData ? stockData.so_luong : 0;
                
                stockInfo.push({
                    size: size,
                    quantity: quantity,
                    status: AdminInventoryController.getStockStatus(quantity)
                });
                
                totalStock += quantity;
            }
            
            inventoryData.push({
                product: product,
                stockInfo: stockInfo,
                totalStock: totalStock,
                stockStatus: AdminInventoryController.getStockStatus(totalStock),
                hasStock: stockInfo.length > 0
            });
        }
        
        return inventoryData;
    }

    // Lấy thống kê kho hàng
    static async getInventoryStats() {
        try {
            const totalProducts = await SanPham.count();
            const totalStock = await QuanLyKho.getTotalStock();
            const lowStockItems = await QuanLyKho.getLowStock(100);
            const stockByCategory = await QuanLyKho.getStockByCategory();
            
            return {
                totalProducts,
                totalStock,
                lowStockCount: lowStockItems.length,
                stockByCategory,
                outOfStockCount: lowStockItems.filter(item => item.so_luong === 0).length
            };
        } catch (error) {
            console.error('Lỗi khi lấy thống kê kho hàng:', error);
            return AdminInventoryController.getEmptyStats();
        }
    }

    // Trả về thống kê rỗng khi có lỗi
    static getEmptyStats() {
        return {
            totalProducts: 0,
            totalStock: 0,
            lowStockCount: 0,
            stockByCategory: [],
            outOfStockCount: 0
        };
    }

    // Xác định trạng thái tồn kho
    static getStockStatus(quantity) {
        if (quantity === 0) {
            return { status: 'out', label: 'Hết hàng', class: 'danger' };
        } else if (quantity <= 5) {
            return { status: 'critical', label: 'Rất ít', class: 'danger' };
        } else if (quantity <= 10) {
            return { status: 'low', label: 'Sắp hết', class: 'warning' };
        } else if (quantity <= 50) {
            return { status: 'medium', label: 'Bình thường', class: 'info' };
        } else {
            return { status: 'good', label: 'Còn nhiều', class: 'success' };
        }
    }

    // API - Lấy thông tin tồn kho
    static async getStockInfo(req, res) {
        try {
            const { id_san_pham, id_kich_thuoc } = req.query;
            
            if (!id_san_pham || !id_kich_thuoc) {
                return res.json({ success: false, message: 'Thiếu thông tin sản phẩm hoặc kích thước' });
            }

            const stockData = await QuanLyKho.findByProductAndSize(id_san_pham, id_kich_thuoc);
            
            if (stockData) {
                res.json({ 
                    success: true, 
                    stock: stockData.so_luong,
                    status: AdminInventoryController.getStockStatus(stockData.so_luong)
                });
            } else {
                res.json({ success: false, stock: 0, message: 'Không có thông tin tồn kho' });
            }
        } catch (error) {
            console.error('Lỗi khi lấy thông tin tồn kho:', error);
            res.json({ success: false, message: 'Không thể lấy thông tin tồn kho' });
        }
    }

    // API - Lấy kích thước sản phẩm
    static async getProductSizes(req, res) {
        try {
            const { id } = req.params;
            const sizes = await SanPham.getSizes(id);
            res.json({ success: true, data: sizes });
        } catch (error) {
            console.error('Lỗi khi lấy kích thước sản phẩm:', error);
            res.json({ success: false, message: 'Không thể lấy thông tin kích thước' });
        }
    }

    // API - Lấy kích thước sản phẩm với thông tin tồn kho
    static async getProductSizesWithStock(req, res) {
        try {
            const { id } = req.params;
            
            // Lấy tất cả kích thước của sản phẩm
            const sizes = await SanPham.getSizes(id);
            
            // Lấy thông tin tồn kho cho từng kích thước
            const sizesWithStock = [];
            
            for (const size of sizes) {
                const stockData = await QuanLyKho.findByProductAndSize(id, size.id);
                const currentStock = stockData ? stockData.so_luong : 0;
                
                sizesWithStock.push({
                    size: {
                        id: size.id,
                        ten_kich_thuoc: size.ten_kich_thuoc
                    },
                    stock: currentStock,
                    stockStatus: AdminInventoryController.getStockStatus(currentStock)
                });
            }
            
            res.json({ 
                success: true, 
                data: sizesWithStock 
            });
        } catch (error) {
            console.error('Lỗi khi lấy kích thước với tồn kho:', error);
            res.json({ 
                success: false, 
                message: 'Không thể lấy thông tin kích thước và tồn kho' 
            });
        }
    }

    // Nhập kho nhanh
    static async quickImport(req, res) {
        try {
            const { id_san_pham, id_kich_thuoc, so_luong, ly_do } = req.body;
            
            // Validate input
            if (!id_san_pham || !id_kich_thuoc || !so_luong || so_luong <= 0) {
                return res.json({ 
                    success: false, 
                    message: 'Dữ liệu nhập kho không hợp lệ' 
                });
            }

            const productId = parseInt(id_san_pham);
            const sizeId = parseInt(id_kich_thuoc);
            const quantity = parseInt(so_luong);

            // Kiểm tra sản phẩm tồn tại
            const product = await SanPham.findById(productId);
            if (!product) {
                return res.json({ success: false, message: 'Sản phẩm không tồn tại' });
            }

            // Kiểm tra kích thước tồn tại
            const size = await KichThuoc.findById(sizeId);
            if (!size) {
                return res.json({ success: false, message: 'Kích thước không tồn tại' });
            }

            // Tìm hoặc tạo record trong quan_ly_kho
            let stockRecord = await QuanLyKho.findByProductAndSize(productId, sizeId);
            let warehouseId;

            if (stockRecord) {
                // Cập nhật số lượng tồn kho
                await QuanLyKho.updateStockByProductAndSize(productId, sizeId, stockRecord.so_luong + quantity);
                warehouseId = stockRecord.id;
            } else {
                // Tạo mới record trong quan_ly_kho
                const result = await QuanLyKho.create({
                    id_san_pham: productId,
                    id_kich_thuoc: sizeId,
                    so_luong: quantity
                });
                warehouseId = result.insertId;
            }

            // Ghi lịch sử vào bảng lich_su_kho
            await LichSuKho.create({
                san_pham_id: productId,
                kich_thuoc_id: sizeId,
                quan_ly_kho_id: warehouseId,
                loai: 'nhap',
                so_luong: quantity,
                ly_do: ly_do || 'Nhập kho nhanh'
            });
            
            res.json({ 
                success: true, 
                message: `Đã nhập ${quantity} sản phẩm "${product.ten_san_pham}" (${size.ten_kich_thuoc}) vào kho thành công` 
            });

        } catch (error) {
            console.error('Lỗi khi nhập kho nhanh:', error);
            res.json({ 
                success: false, 
                message: error.message || 'Không thể nhập kho. Vui lòng thử lại.' 
            });
        }
    }

    // Xuất kho nhanh
    static async quickExport(req, res) {
        try {
            const { id_san_pham, id_kich_thuoc, so_luong, ly_do } = req.body;
            
            // Validate input
            if (!id_san_pham || !id_kich_thuoc || !so_luong || so_luong <= 0) {
                return res.json({ 
                    success: false, 
                    message: 'Dữ liệu xuất kho không hợp lệ' 
                });
            }

            const productId = parseInt(id_san_pham);
            const sizeId = parseInt(id_kich_thuoc);
            const quantity = parseInt(so_luong);

            // Kiểm tra sản phẩm tồn tại
            const product = await SanPham.findById(productId);
            if (!product) {
                return res.json({ success: false, message: 'Sản phẩm không tồn tại' });
            }

            // Kiểm tra kích thước tồn tại
            const size = await KichThuoc.findById(sizeId);
            if (!size) {
                return res.json({ success: false, message: 'Kích thước không tồn tại' });
            }

            // Kiểm tra tồn kho hiện tại
            const stockRecord = await QuanLyKho.findByProductAndSize(productId, sizeId);
            if (!stockRecord) {
                return res.json({ success: false, message: 'Không có thông tin tồn kho cho sản phẩm này' });
            }

            if (stockRecord.so_luong < quantity) {
                return res.json({ 
                    success: false, 
                    message: `Số lượng tồn kho không đủ. Hiện có: ${stockRecord.so_luong}, yêu cầu: ${quantity}` 
                });
            }

            // Cập nhật số lượng tồn kho
            const newQuantity = stockRecord.so_luong - quantity;
            await QuanLyKho.updateStockByProductAndSize(productId, sizeId, newQuantity);

            // Ghi lịch sử vào bảng lich_su_kho
            await LichSuKho.create({
                san_pham_id: productId,
                kich_thuoc_id: sizeId,
                quan_ly_kho_id: stockRecord.id,
                loai: 'xuat',
                so_luong: quantity,
                ly_do: ly_do || 'Xuất kho nhanh'
            });
            
            res.json({ 
                success: true, 
                message: `Đã xuất ${quantity} sản phẩm "${product.ten_san_pham}" (${size.ten_kich_thuoc}) khỏi kho thành công. Còn lại: ${newQuantity}` 
            });

        } catch (error) {
            console.error('Lỗi khi xuất kho nhanh:', error);
            res.json({ 
                success: false, 
                message: error.message || 'Không thể xuất kho. Vui lòng thử lại.' 
            });
        }
    }

    // Hiển thị lịch sử xuất nhập kho
    static async history(req, res) {
        try {
            const { 
                search, 
                type, 
                date_from, 
                date_to, 
                product_id,
                page = 1 
            } = req.query;
            
            const limit = 20;
            const offset = (page - 1) * limit;

            // Lấy lịch sử xuất nhập
            let historyData = [];
            
            if (search) {
                historyData = await LichSuKho.search(search, 100);
            } else if (type) {
                historyData = await LichSuKho.getByType(type, 100);
            } else if (product_id) {
                historyData = await LichSuKho.getByProduct(product_id, 100);
            } else if (date_from && date_to) {
                historyData = await LichSuKho.getByDateRange(date_from, date_to, 100);
            } else {
                historyData = await LichSuKho.getAll(100, offset);
            }

            // Phân trang
            const totalRecords = await LichSuKho.count();
            const totalPages = Math.ceil(totalRecords / limit);

            // Lấy thống kê lịch sử
            const historyStats = await LichSuKho.getStats();

            // Lấy danh sách sản phẩm để filter
            const products = await SanPham.getAll();

            // Lấy giao dịch gần đây
            const recentTransactions = await LichSuKho.getRecent(5);

            res.render('admin/inventory/history', {
                title: 'Lịch sử xuất nhập kho',
                historyData,
                historyStats,
                products,
                recentTransactions,
                filters: {
                    search: search || '',
                    type: type || '',
                    date_from: date_from || '',
                    date_to: date_to || '',
                    product_id: product_id || ''
                },
                pagination: {
                    currentPage: parseInt(page),
                    totalPages: totalPages,
                    totalRecords: totalRecords,
                    hasNext: page < totalPages,
                    hasPrev: page > 1
                },
                currentPath: '/admin/inventory/history',
                success: req.query.success || '',
                error: req.query.error || '',
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi khi lấy lịch sử kho hàng:', error);
            res.status(500).render('admin/inventory/history', {
                title: 'Lịch sử xuất nhập kho',
                historyData: [],
                historyStats: {
                    tong_giao_dich: 0,
                    tong_nhap: 0,
                    tong_xuat: 0,
                    so_lan_nhap: 0,
                    so_lan_xuat: 0,
                    ngay_giao_dich_cuoi: null
                },
                products: [],
                recentTransactions: [],
                filters: { search: '', type: '', date_from: '', date_to: '', product_id: '' },
                pagination: { currentPage: 1, totalPages: 1, totalRecords: 0, hasNext: false, hasPrev: false },
                currentPath: '/admin/inventory/history',
                error: 'Không thể tải dữ liệu lịch sử kho hàng',
                success: '',
                layout: 'layout/admin'
            });
        }
    }
}

module.exports = AdminInventoryController;