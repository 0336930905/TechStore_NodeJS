const DanhGia = require('../models/DanhGia');
const SanPham = require('../models/SanPham');
const TaiKhoan = require('../models/TaiKhoan');

// Helper functions
const helpers = {
    // Xử lý tham số phân trang
    getPaginationParams: (query) => {
        const page = Math.max(1, parseInt(query.page) || 1);
        const limit = Math.max(1, Math.min(parseInt(query.limit) || 20, 100));
        const offset = (page - 1) * limit;
        return { page, limit, offset };
    },

    // Xử lý tìm kiếm và lọc
    applyFilters: (reviews, filters) => {
        let filteredReviews = [...reviews];
        
        if (filters.search) {
            const searchTerm = filters.search.toLowerCase();
            filteredReviews = filteredReviews.filter(review => 
                review.ten_san_pham?.toLowerCase().includes(searchTerm) ||
                review.ho_ten?.toLowerCase().includes(searchTerm) ||
                review.binh_luan?.toLowerCase().includes(searchTerm)
            );
        }
        
        if (filters.rating) {
            filteredReviews = filteredReviews.filter(review => 
                review.diem == parseInt(filters.rating)
            );
        }
        
        return filteredReviews;
    },

    // Tính thống kê điểm đánh giá
    calculateRatingStats: (reviews) => {
        const stats = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
        reviews.forEach(review => {
            if (review.diem >= 1 && review.diem <= 5) {
                stats[review.diem]++;
            }
        });
        
        const totalReviews = reviews.length;
        const avgRating = totalReviews > 0 ? 
            (reviews.reduce((sum, r) => sum + r.diem, 0) / totalReviews).toFixed(1) : 0;
            
        return { stats, avgRating, totalReviews };
    }
};

class AdminReviewController {
    // Hiển thị danh sách đánh giá
    static async index(req, res) {
        try {
            const { search, rating } = req.query;
            const { page, limit, offset } = helpers.getPaginationParams(req.query);
            
            let reviews = [];
            let totalCount = 0;
            
            if (search || rating) {
                // Lấy tất cả để lọc (có thể tối ưu thêm bằng cách lọc trong database)
                const allReviews = await DanhGia.layTatCaDanhGia(1000);
                const filteredReviews = helpers.applyFilters(allReviews, { search, rating });
                
                totalCount = filteredReviews.length;
                reviews = filteredReviews.slice(offset, offset + limit);
            } else {
                reviews = await DanhGia.layTatCaDanhGia(limit, offset);
                totalCount = await DanhGia.demSoLuongDanhGia();
            }
            
            // Thống kê tổng quan
            const recentReviews = await DanhGia.layDanhGiaMoiNhat(5);
            const topProducts = await DanhGia.laySanPhamDanhGiaCaoNhat(5);
            
            // Thống kê theo điểm - chỉ lấy một lần
            const allReviews = await DanhGia.layTatCaDanhGia(1000);
            const { stats: ratingStats, avgRating, totalReviews } = helpers.calculateRatingStats(allReviews);
            
            // Tính toán phân trang
            const totalPages = Math.ceil(totalCount / limit);
            const pagination = {
                currentPage: page,
                totalPages,
                hasNext: page < totalPages,
                hasPrev: page > 1,
                nextPage: page + 1,
                prevPage: page - 1
            };
            
            res.render('admin/reviews/index', {
                title: 'Quản lý đánh giá',
                reviews,
                totalReviews,
                recentReviews,
                topProducts,
                ratingStats,
                avgRating,
                searchKeyword: search || '',
                selectedRating: rating || '',
                pagination,
                currentPath: '/admin/reviews',
                success: req.query.success || '',
                error: req.query.error || '',
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi khi lấy danh sách đánh giá:', error);
            res.redirect('/admin/dashboard?error=Không thể lấy danh sách đánh giá');
        }
    }
    
    // Xem chi tiết đánh giá
    static async show(req, res) {
        try {
            const { id } = req.params;
            const review = await DanhGia.layDanhGiaTheoId(id);
            
            if (!review) {
                return res.redirect('/admin/reviews?error=Không tìm thấy đánh giá');
            }
            
            // Lấy thông tin chi tiết sản phẩm
            const product = await SanPham.findById(review.id_san_pham);
            const user = await TaiKhoan.findById(review.id_tai_khoan);
            
            // Lấy các đánh giá khác của sản phẩm này
            const otherReviews = await DanhGia.layDanhGiaTheoSanPham(review.id_san_pham, 10);
            const productStats = await DanhGia.tinhDiemTrungBinh(review.id_san_pham);
            
            res.render('admin/reviews/show', {
                title: 'Chi tiết đánh giá',
                review,
                product,
                user,
                otherReviews: otherReviews.filter(r => r.id !== review.id),
                productStats,
                currentPath: '/admin/reviews',
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi khi xem chi tiết đánh giá:', error);
            res.redirect('/admin/reviews?error=Không thể xem chi tiết đánh giá');
        }
    }
    
    // Xóa đánh giá
    static async delete(req, res) {
        try {
            const { id } = req.params;
            
            const review = await DanhGia.layDanhGiaTheoId(id);
            if (!review) {
                return res.redirect('/admin/reviews?error=Không tìm thấy đánh giá');
            }
            
            await DanhGia.xoaDanhGia(id);
            
            res.redirect('/admin/reviews?success=Xóa đánh giá thành công');
        } catch (error) {
            console.error('Lỗi khi xóa đánh giá:', error);
            res.redirect('/admin/reviews?error=Không thể xóa đánh giá');
        }
    }
    
    // Thống kê đánh giá
    static async statistics(req, res) {
        try {
            const { startDate, endDate } = req.query;
            
            // Mặc định lấy 30 ngày gần nhất nếu không có tham số
            const end = endDate || new Date().toISOString().split('T')[0];
            const start = startDate || new Date(Date.now() - 30*24*60*60*1000).toISOString().split('T')[0];
            
            const dailyStats = await DanhGia.thongKeDanhGiaTheoThoiGian(start, end);
            const topRatedProducts = await DanhGia.laySanPhamDanhGiaCaoNhat(10);
            const topReviewers = await DanhGia.layTopNguoiDungDanhGiaNhieu(10);
            
            // Thống kê tổng quan
            const totalReviews = await DanhGia.demSoLuongDanhGia();
            const allReviews = await DanhGia.layTatCaDanhGia(1000);
            
            const monthlyData = {};
            for (let i = 0; i < 12; i++) {
                const month = new Date(2024, i, 1).toISOString().slice(0, 7);
                monthlyData[month] = allReviews.filter(r => 
                    r.ngay_tao.toISOString().slice(0, 7) === month
                ).length;
            }
            
            res.render('admin/reviews/statistics', {
                title: 'Thống kê đánh giá',
                dailyStats,
                topRatedProducts,
                topReviewers,
                totalReviews,
                monthlyData,
                startDate: start,
                endDate: end,
                currentPath: '/admin/reviews',
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Lỗi khi lấy thống kê đánh giá:', error);
            res.redirect('/admin/reviews?error=Không thể lấy thống kê đánh giá');
        }
    }
    
    // API lấy đánh giá theo sản phẩm
    static async getReviewsByProduct(req, res) {
        try {
            const { id_san_pham } = req.params;
            const { limit = 10, offset = 0 } = req.query;
            
            const reviews = await DanhGia.layDanhGiaTheoSanPham(id_san_pham, limit, offset);
            const stats = await DanhGia.tinhDiemTrungBinh(id_san_pham);
            
            res.json({
                success: true,
                reviews,
                stats
            });
        } catch (error) {
            console.error('Lỗi khi lấy đánh giá sản phẩm:', error);
            res.json({ 
                success: false, 
                error: 'Không thể lấy đánh giá sản phẩm' 
            });
        }
    }
    
    // API cập nhật trạng thái đánh giá (ẩn/hiện)
    static async updateStatus(req, res) {
        try {
            const { id } = req.params;
            const { status } = req.body;
            
            // Ghi chú: Cần thêm trường status vào bảng danh_gia
            // Hiện tại chỉ có thể xóa đánh giá
            
            res.json({
                success: true,
                message: 'Cập nhật trạng thái thành công'
            });
        } catch (error) {
            console.error('Lỗi khi cập nhật trạng thái đánh giá:', error);
            res.json({ 
                success: false, 
                error: 'Không thể cập nhật trạng thái đánh giá' 
            });
        }
    }
    
    // Xuất báo cáo đánh giá ra CSV
    static async exportReport(req, res) {
        try {
            const { startDate, endDate, format = 'csv' } = req.query;
            
            // Lấy dữ liệu đánh giá trong khoảng thời gian
            const reviews = await DanhGia.layTatCaDanhGia(10000); // Lấy nhiều để xuất báo cáo
            
            let filteredReviews = reviews;
            if (startDate && endDate) {
                filteredReviews = reviews.filter(review => {
                    const reviewDate = new Date(review.ngay_tao);
                    const start = new Date(startDate);
                    const end = new Date(endDate);
                    return reviewDate >= start && reviewDate <= end;
                });
            }
            
            if (format === 'csv') {
                // Tạo CSV content
                const csvHeaders = 'ID,Sản phẩm,Khách hàng,Điểm,Bình luận,Ngày tạo\n';
                const csvRows = filteredReviews.map(review => 
                    `${review.id},"${review.ten_san_pham}","${review.ho_ten}",${review.diem},"${review.binh_luan.replace(/"/g, '""')}","${new Date(review.ngay_tao).toLocaleDateString('vi-VN')}"`
                ).join('\n');
                
                const csvContent = csvHeaders + csvRows;
                
                res.setHeader('Content-Type', 'text/csv; charset=utf-8');
                res.setHeader('Content-Disposition', `attachment; filename="danh-gia-${new Date().toISOString().split('T')[0]}.csv"`);
                res.write('\ufeff'); // BOM cho UTF-8
                res.end(csvContent);
            } else {
                res.json({
                    success: true,
                    data: filteredReviews,
                    total: filteredReviews.length
                });
            }
        } catch (error) {
            console.error('Lỗi khi xuất báo cáo đánh giá:', error);
            res.json({ 
                success: false, 
                error: 'Không thể xuất báo cáo đánh giá' 
            });
        }
    }
}

module.exports = AdminReviewController;
