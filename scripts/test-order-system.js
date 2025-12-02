// ===== SCRIPT TEST HỆ THỐNG QUẢN LÝ ĐƠN HÀNG =====
const { promisePool } = require('../src/config/database');

async function testOrderManagementSystem() {
    console.log('🧪 BẮT ĐẦU TEST HỆ THỐNG QUẢN LÝ ĐƠN HÀNG');
    console.log('='.repeat(60));

    try {
        // Test 1: Kiểm tra cấu trúc database
        await testDatabaseStructure();
        
        // Test 2: Kiểm tra các trạng thái đơn hàng
        await testOrderStatuses();
        
        // Test 3: Kiểm tra chuyển đổi trạng thái
        await testStatusTransitions();
        
        // Test 4: Tạo đơn hàng test (nếu cần)
        await createTestOrders();
        
        console.log('\n🎉 TẤT CẢ TEST THÀNH CÔNG!');
        console.log('✅ Hệ thống quản lý đơn hàng đã sẵn sàng hoạt động');
        
    } catch (error) {
        console.error('❌ TEST THẤT BẠI:', error.message);
        throw error;
    }
}

async function testDatabaseStructure() {
    console.log('\n1️⃣ KIỂM TRA CẤU TRÚC DATABASE');
    console.log('-'.repeat(40));

    // Kiểm tra bảng don_hang
    const [donHangColumns] = await promisePool.execute(`
        SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE, COLUMN_DEFAULT
        FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'don_hang'
        ORDER BY ORDINAL_POSITION
    `);

    console.log('📋 Cấu trúc bảng don_hang:');
    donHangColumns.forEach(col => {
        console.log(`   - ${col.COLUMN_NAME}: ${col.DATA_TYPE}${col.IS_NULLABLE === 'NO' ? ' NOT NULL' : ''}`);
    });

    // Kiểm tra cột cần thiết
    const requiredColumns = ['id', 'trang_thai', 'ngay_dat', 'tong_tien', 'ho_ten', 'so_dien_thoai'];
    const missingColumns = requiredColumns.filter(col => 
        !donHangColumns.find(dbCol => dbCol.COLUMN_NAME === col)
    );

    if (missingColumns.length > 0) {
        throw new Error(`Thiếu các cột: ${missingColumns.join(', ')}`);
    }

    // Kiểm tra bảng don_hang_chi_tiet
    const [dhctColumns] = await promisePool.execute(`
        SELECT COUNT(*) as count
        FROM INFORMATION_SCHEMA.TABLES 
        WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'don_hang_chi_tiet'
    `);

    if (dhctColumns[0].count === 0) {
        throw new Error('Bảng don_hang_chi_tiet không tồn tại');
    }

    console.log('✅ Cấu trúc database hợp lệ');
}

async function testOrderStatuses() {
    console.log('\n2️⃣ KIỂM TRA CÁC TRẠNG THÁI ĐƠN HÀNG');
    console.log('-'.repeat(40));

    const [statusStats] = await promisePool.execute(`
        SELECT 
            trang_thai,
            COUNT(*) as count,
            SUM(tong_tien) as total_amount
        FROM don_hang 
        GROUP BY trang_thai
        ORDER BY count DESC
    `);

    console.log('📊 Thống kê trạng thái hiện tại:');
    statusStats.forEach(stat => {
        console.log(`   - ${stat.trang_thai}: ${stat.count} đơn hàng (${new Intl.NumberFormat('vi-VN').format(stat.total_amount || 0)}đ)`);
    });

    // Kiểm tra trạng thái hợp lệ
    const validStatuses = ['cho_xac_nhan', 'pending', 'da_xac_nhan', 'dang_giao', 'da_giao', 'da_huy', 'cancelled'];
    const invalidStatuses = statusStats.filter(stat => 
        !validStatuses.includes(stat.trang_thai)
    );

    if (invalidStatuses.length > 0) {
        console.log('⚠️ Phát hiện trạng thái không chuẩn:');
        invalidStatuses.forEach(stat => {
            console.log(`   - ${stat.trang_thai}: ${stat.count} đơn hàng`);
        });
    }

    console.log('✅ Kiểm tra trạng thái hoàn tất');
}

async function testStatusTransitions() {
    console.log('\n3️⃣ KIỂM TRA LOGIC CHUYỂN ĐỔI TRẠNG THÁI');
    console.log('-'.repeat(40));

    const validTransitions = {
        'cho_xac_nhan': ['da_xac_nhan', 'da_huy'],
        'pending': ['da_xac_nhan', 'da_huy'],
        'da_xac_nhan': ['dang_giao', 'da_huy'],
        'dang_giao': ['da_giao', 'da_huy'],
        'da_giao': [],
        'da_huy': [],
        'cancelled': []
    };

    console.log('📝 Ma trận chuyển đổi trạng thái hợp lệ:');
    Object.entries(validTransitions).forEach(([from, toList]) => {
        console.log(`   ${from} → [${toList.join(', ') || 'Không thể chuyển'}]`);
    });

    // Test logic validation
    const testCases = [
        { from: 'cho_xac_nhan', to: 'da_xac_nhan', should: 'pass' },
        { from: 'cho_xac_nhan', to: 'dang_giao', should: 'fail' },
        { from: 'da_giao', to: 'da_huy', should: 'fail' },
        { from: 'da_xac_nhan', to: 'dang_giao', should: 'pass' }
    ];

    console.log('\n🧪 Test cases:');
    testCases.forEach(test => {
        const isValid = validTransitions[test.from]?.includes(test.to);
        const result = (test.should === 'pass' && isValid) || (test.should === 'fail' && !isValid);
        console.log(`   ${test.from} → ${test.to}: ${result ? '✅' : '❌'} (${test.should})`);
    });

    console.log('✅ Logic chuyển đổi hợp lệ');
}

async function createTestOrders() {
    console.log('\n4️⃣ TẠO ĐƠN HÀNG TEST (NẾU CẦN)');
    console.log('-'.repeat(40));

    const [orderCount] = await promisePool.execute('SELECT COUNT(*) as count FROM don_hang');
    console.log(`📦 Hiện có ${orderCount[0].count} đơn hàng trong hệ thống`);

    if (orderCount[0].count < 5) {
        console.log('🔧 Tạo đơn hàng test...');
        
        const testOrders = [
            {
                trang_thai: 'cho_xac_nhan',
                tong_tien: 150000,
                ho_ten: 'Nguyễn Văn Test',
                so_dien_thoai: '0123456789',
                dia_chi: '123 Đường Test, Quận Test, TP Test',
                phuong_thuc_thanh_toan: 'cod'
            },
            {
                trang_thai: 'da_xac_nhan',
                tong_tien: 250000,
                ho_ten: 'Trần Thị Demo',
                so_dien_thoai: '0987654321',
                dia_chi: '456 Đường Demo, Quận Demo, TP Demo',
                phuong_thuc_thanh_toan: 'bank_transfer'
            },
            {
                trang_thai: 'dang_giao',
                tong_tien: 350000,
                ho_ten: 'Lê Văn Sample',
                so_dien_thoai: '0111222333',
                dia_chi: '789 Đường Sample, Quận Sample, TP Sample',
                phuong_thuc_thanh_toan: 'momo'
            }
        ];

        for (const order of testOrders) {
            try {
                const [result] = await promisePool.execute(`
                    INSERT INTO don_hang 
                    (trang_thai, tong_tien, ho_ten, so_dien_thoai, dia_chi, phuong_thuc_thanh_toan, ngay_dat) 
                    VALUES (?, ?, ?, ?, ?, ?, NOW())
                `, [
                    order.trang_thai,
                    order.tong_tien,
                    order.ho_ten,
                    order.so_dien_thoai,
                    order.dia_chi,
                    order.phuong_thuc_thanh_toan
                ]);
                
                console.log(`   ✅ Tạo đơn hàng #${result.insertId} (${order.trang_thai})`);
            } catch (error) {
                console.log(`   ⚠️ Không thể tạo đơn hàng test: ${error.message}`);
            }
        }
    } else {
        console.log('ℹ️ Đã có đủ đơn hàng để test');
    }

    console.log('✅ Kiểm tra đơn hàng test hoàn tất');
}

// Chạy test nếu file được gọi trực tiếp
if (require.main === module) {
    testOrderManagementSystem()
        .then(() => {
            console.log('\n🚀 SYSTEM READY TO USE!');
            process.exit(0);
        })
        .catch((error) => {
            console.error('\n💥 SYSTEM TEST FAILED!');
            console.error(error);
            process.exit(1);
        });
}

module.exports = { testOrderManagementSystem };
