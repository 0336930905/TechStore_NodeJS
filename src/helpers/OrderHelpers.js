// Helper functions cho đơn hàng
const OrderHelpers = {
    formatCurrency: (amount) => {
        if (!amount || amount === 0) return '0₫';
        return new Intl.NumberFormat('vi-VN', {
            style: 'currency',
            currency: 'VND'
        }).format(amount);
    },

    getStatusClass: (status) => {
        const statusMap = {
            'cho_xac_nhan': 'pending',
            'da_xac_nhan': 'confirmed', 
            'dang_giao': 'shipping',
            'da_giao': 'completed',
            'huy': 'cancelled'
        };
        return statusMap[status] || 'pending';
    },

    getStatusLabel: (status) => {
        const statusMap = {
            'cho_xac_nhan': 'Chờ xác nhận',
            'da_xac_nhan': 'Đã xác nhận',
            'dang_giao': 'Đang giao',
            'da_giao': 'Đã giao',
            'huy': 'Đã hủy'
        };
        return statusMap[status] || 'Không xác định';
    },

    getStatusText: (status) => {
        return OrderHelpers.getStatusLabel(status);
    },

    formatDate: (date) => {
        if (!date) return '';
        const d = new Date(date);
        return d.toLocaleDateString('vi-VN', {
            year: 'numeric',
            month: '2-digit', 
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
    },

    getOrderTypeText: (type) => {
        const typeMap = {
            'online': 'Đặt hàng online',
            'offline': 'Đặt hàng tại cửa hàng'
        };
        return typeMap[type] || 'Không xác định';
    }
};

module.exports = OrderHelpers;
