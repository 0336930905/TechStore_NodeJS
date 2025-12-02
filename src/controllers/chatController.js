const Chat = require('../models/Chat');
const { promisePool } = require('../config/database');

class ChatController {
    // Customer: Hiển thị danh sách chat
    static async customerIndex(req, res) {
        try {
            const userId = req.session.user.id;
            const page = parseInt(req.query.page) || 1;
            const limit = 10;
            const offset = (page - 1) * limit;

            const conversations = await Chat.layCuocTroChuyenKhachHang(userId, limit, offset);

            res.render('customer/chat/index', {
                title: 'Tin nhắn hỗ trợ',
                user: req.session.user,
                conversations,
                currentPage: page,
                currentPath: '/customer/chat',
                layout: 'layout/customer'
            });
        } catch (error) {
            console.error('Customer chat index error:', error);
            res.render('customer/chat/index', {
                title: 'Tin nhắn hỗ trợ',
                user: req.session.user,
                conversations: [],
                currentPage: 1,
                currentPath: '/customer/chat',
                error: 'Không thể tải danh sách tin nhắn',
                layout: 'layout/customer'
            });
        }
    }

    // Customer: Tạo chat mới
    static async customerCreateChat(req, res) {
        try {
            const userId = req.session.user.id;
            const { tieu_de, noi_dung_dau } = req.body;

            if (!tieu_de || !noi_dung_dau) {
                return res.status(400).json({
                    success: false,
                    message: 'Tiêu đề và nội dung là bắt buộc'
                });
            }

            // Tạo cuộc trò chuyện mới
            const chatId = await Chat.taoMoi(userId, tieu_de);

            // Gửi tin nhắn đầu tiên
            await Chat.guiTinNhan(chatId, userId, noi_dung_dau);

            res.json({
                success: true,
                message: 'Đã tạo cuộc trò chuyện thành công',
                chatId
            });
        } catch (error) {
            console.error('Create chat error:', error);
            res.status(500).json({
                success: false,
                message: 'Có lỗi xảy ra khi tạo cuộc trò chuyện'
            });
        }
    }

    // Customer: Xem chi tiết chat
    static async customerChatDetail(req, res) {
        try {
            const userId = req.session.user.id;
            const chatId = req.params.chatId;

            const chatData = await Chat.layChiTietCuocTroChuyenVaTinNhan(chatId, userId);

            // Kiểm tra quyền truy cập
            if (chatData.cuocTroChuyeu.id_khach_hang !== userId) {
                return res.redirect('/customer/chat?error=Không có quyền truy cập');
            }

            res.render('customer/chat/detail', {
                title: 'Chi tiết tin nhắn',
                user: req.session.user,
                chat: chatData.cuocTroChuyeu,
                messages: chatData.tinNhan,
                currentPath: '/customer/chat',
                layout: 'layout/customer'
            });
        } catch (error) {
            console.error('Customer chat detail error:', error);
            res.redirect('/customer/chat?error=Không thể tải tin nhắn');
        }
    }

    // Customer: Gửi tin nhắn
    static async customerSendMessage(req, res) {
        try {
            const userId = req.session.user.id;
            const chatId = req.params.chatId;
            const { noi_dung } = req.body;

            if (!noi_dung || noi_dung.trim().length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Nội dung tin nhắn không được để trống'
                });
            }

            // Kiểm tra quyền gửi tin nhắn
            const chatData = await Chat.layChiTietCuocTroChuyenVaTinNhan(chatId, userId);
            if (chatData.cuocTroChuyeu.id_khach_hang !== userId) {
                return res.status(403).json({
                    success: false,
                    message: 'Không có quyền gửi tin nhắn'
                });
            }

            const messageId = await Chat.guiTinNhan(chatId, userId, noi_dung.trim());

            res.json({
                success: true,
                message: 'Đã gửi tin nhắn',
                messageId
            });
        } catch (error) {
            console.error('Send message error:', error);
            res.status(500).json({
                success: false,
                message: 'Có lỗi xảy ra khi gửi tin nhắn'
            });
        }
    }

    // Customer: Yêu cầu mở lại chat
    static async customerReopenChat(req, res) {
        try {
            const userId = req.session.user.id;
            const chatId = req.params.chatId;

            // Kiểm tra quyền truy cập
            const chatData = await Chat.layChiTietCuocTroChuyenVaTinNhan(chatId, userId);
            if (chatData.cuocTroChuyeu.id_khach_hang !== userId) {
                return res.status(403).json({
                    success: false,
                    message: 'Không có quyền thao tác'
                });
            }

            // Cập nhật trạng thái về 'mo'
            const updated = await Chat.capNhatTrangThai(chatId, 'mo');

            if (updated) {
                // Gửi tin nhắn thông báo
                await Chat.guiTinNhan(chatId, userId, 'Khách hàng đã yêu cầu mở lại cuộc trò chuyện này.');

                res.json({
                    success: true,
                    message: 'Đã gửi yêu cầu mở lại cuộc trò chuyện'
                });
            } else {
                res.status(404).json({
                    success: false,
                    message: 'Không tìm thấy cuộc trò chuyện'
                });
            }
        } catch (error) {
            console.error('Reopen chat error:', error);
            res.status(500).json({
                success: false,
                message: 'Có lỗi xảy ra'
            });
        }
    }

    // API: Lấy tin nhắn mới (polling)
    static async getNewMessages(req, res) {
        try {
            const chatId = req.params.chatId;
            const lastMessageId = req.query.lastMessageId || 0;
            const userId = req.session.user.id;

            const [messages] = await promisePool.execute(`
                SELECT 
                    tn.*,
                    tk.ho_ten as ten_nguoi_gui,
                    tk.vai_tro as vai_tro_nguoi_gui
                FROM tin_nhan tn
                JOIN tai_khoan tk ON tn.id_nguoi_gui = tk.id
                WHERE tn.id_cuoc_tro_chuyen = ? AND tn.id > ?
                ORDER BY tn.ngay_gui ASC
            `, [chatId, lastMessageId]);

            // Đánh dấu đã đọc
            if (messages.length > 0) {
                await promisePool.execute(`
                    UPDATE tin_nhan 
                    SET da_doc = 1 
                    WHERE id_cuoc_tro_chuyen = ? AND id_nguoi_gui != ? AND id > ?
                `, [chatId, userId, lastMessageId]);
            }

            res.json({
                success: true,
                messages
            });
        } catch (error) {
            console.error('Get new messages error:', error);
            res.status(500).json({
                success: false,
                message: 'Có lỗi xảy ra'
            });
        }
    }

    // API: Lấy số tin nhắn chưa đọc
    static async getUnreadCount(req, res) {
        try {
            const userId = req.session.user.id;
            const userRole = req.session.user.vai_tro;
            
            let unreadCount = 0;
            
            if (userRole === 'admin' || userRole === 'nhan_vien') {
                unreadCount = await Chat.demTinNhanChuaDocAdmin();
            } else {
                unreadCount = await Chat.demTinNhanChuaDocKhachHang(userId);
            }

            res.json({
                success: true,
                unreadCount
            });
        } catch (error) {
            console.error('Get unread count error:', error);
            res.status(500).json({
                success: false,
                unreadCount: 0
            });
        }
    }

    // Admin: Hiển thị danh sách chat
    static async adminIndex(req, res) {
        try {
            const page = parseInt(req.query.page) || 1;
            const status = req.query.status || null;
            const limit = 20;
            const offset = (page - 1) * limit;

            const conversations = await Chat.layCuocTroChuyenNhanVien(null, status, limit, offset);
            const stats = await Chat.thongKe();

            res.render('admin/chat/index', {
                title: 'Quản lý tin nhắn hỗ trợ',
                user: req.session.user,
                conversations,
                stats,
                currentPage: page,
                currentStatus: status,
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Admin chat index error:', error);
            res.render('admin/chat/index', {
                title: 'Quản lý tin nhắn hỗ trợ',
                user: req.session.user,
                conversations: [],
                stats: {},
                currentPage: 1,
                currentStatus: null,
                error: 'Không thể tải danh sách tin nhắn',
                layout: 'layout/admin'
            });
        }
    }

    // Admin: Xem chi tiết chat
    static async adminChatDetail(req, res) {
        try {
            const userId = req.session.user.id;
            const chatId = req.params.chatId;

            const chatData = await Chat.layChiTietCuocTroChuyenVaTinNhan(chatId, userId);

            // Gán nhân viên nếu chưa có
            if (!chatData.cuocTroChuyeu.id_nhan_vien) {
                await Chat.ganNhanVien(chatId, userId);
                chatData.cuocTroChuyeu.id_nhan_vien = userId;
                chatData.cuocTroChuyeu.ten_nhan_vien = req.session.user.ho_ten;
            }

            res.render('admin/chat/detail', {
                title: 'Chi tiết tin nhắn',
                user: req.session.user,
                chat: chatData.cuocTroChuyeu,
                messages: chatData.tinNhan,
                layout: 'layout/admin'
            });
        } catch (error) {
            console.error('Admin chat detail error:', error);
            res.redirect('/admin/chat?error=Không thể tải tin nhắn');
        }
    }

    // Admin: Gửi tin nhắn
    static async adminSendMessage(req, res) {
        try {
            const userId = req.session.user.id;
            const chatId = req.params.chatId;
            const { noi_dung } = req.body;

            if (!noi_dung || noi_dung.trim().length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Nội dung tin nhắn không được để trống'
                });
            }

            const messageId = await Chat.guiTinNhan(chatId, userId, noi_dung.trim());

            res.json({
                success: true,
                message: 'Đã gửi tin nhắn',
                messageId
            });
        } catch (error) {
            console.error('Admin send message error:', error);
            res.status(500).json({
                success: false,
                message: 'Có lỗi xảy ra khi gửi tin nhắn'
            });
        }
    }

    // Admin: Cập nhật trạng thái chat
    static async adminUpdateStatus(req, res) {
        try {
            const chatId = req.params.chatId;
            const { trang_thai } = req.body;

            if (!['mo', 'dang_xu_ly', 'da_dong'].includes(trang_thai)) {
                return res.status(400).json({
                    success: false,
                    message: 'Trạng thái không hợp lệ'
                });
            }

            const updated = await Chat.capNhatTrangThai(chatId, trang_thai);

            if (updated) {
                res.json({
                    success: true,
                    message: 'Đã cập nhật trạng thái'
                });
            } else {
                res.status(404).json({
                    success: false,
                    message: 'Không tìm thấy cuộc trò chuyện'
                });
            }
        } catch (error) {
            console.error('Update chat status error:', error);
            res.status(500).json({
                success: false,
                message: 'Có lỗi xảy ra khi cập nhật trạng thái'
            });
        }
    }

    // API: Lấy preview chat cho admin dropdown
    static async getChatPreview(req, res) {
        try {
            const conversations = await Chat.layCuocTroChuyenNhanVien(null, null, 5, 0);
            
            res.json({
                success: true,
                conversations
            });
        } catch (error) {
            console.error('Get chat preview error:', error);
            res.status(500).json({
                success: false,
                conversations: []
            });
        }
    }
}

module.exports = ChatController;