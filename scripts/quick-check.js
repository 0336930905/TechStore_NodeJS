#!/usr/bin/env node

/**
 * SCRIPT KIỂM TRA NHANH SAU KHI SỬA LỖI
 * Chạy: node scripts/quick-check.js
 */

const fs = require('fs');
const path = require('path');

console.log('🔍 KIỂM TRA NHANH HỆ THỐNG SAU KHI SỬA LỖI');
console.log('='.repeat(60));

let allChecks = true;

// 1. Kiểm tra file controller có tồn tại và không có lỗi syntax
console.log('\n1️⃣ KIỂM TRA CONTROLLER');
console.log('-'.repeat(40));

const controllerPath = path.join(__dirname, '..', 'src', 'controllers', 'employeeOrderController.js');
if (fs.existsSync(controllerPath)) {
    console.log('✅ File employeeOrderController.js tồn tại');
    
    try {
        require(controllerPath);
        console.log('✅ Controller import thành công, không có lỗi syntax');
    } catch (error) {
        console.log('❌ Lỗi syntax trong controller:', error.message);
        allChecks = false;
    }
} else {
    console.log('❌ File employeeOrderController.js không tồn tại');
    allChecks = false;
}

// 2. Kiểm tra routes
console.log('\n2️⃣ KIỂM TRA ROUTES');
console.log('-'.repeat(40));

const routesPath = path.join(__dirname, '..', 'src', 'routes', 'employee.js');
if (fs.existsSync(routesPath)) {
    console.log('✅ File employee.js routes tồn tại');
    
    try {
        const routesContent = fs.readFileSync(routesPath, 'utf8');
        if (routesContent.includes('EmployeeOrderController.updateStatus')) {
            console.log('✅ Route updateStatus được định nghĩa');
        } else {
            console.log('❌ Route updateStatus không được tìm thấy');
            allChecks = false;
        }
        
        if (routesContent.includes('EmployeeOrderController.generateReport')) {
            console.log('✅ Route generateReport được định nghĩa (thay thế hóa đơn)');
        } else {
            console.log('❌ Route generateReport không được tìm thấy');
            allChecks = false;
        }
    } catch (error) {
        console.log('❌ Lỗi đọc file routes:', error.message);
        allChecks = false;
    }
} else {
    console.log('❌ File employee.js routes không tồn tại');
    allChecks = false;
}

// 3. Kiểm tra view orders.ejs
console.log('\n3️⃣ KIỂM TRA VIEW');
console.log('-'.repeat(40));

const viewPath = path.join(__dirname, '..', 'src', 'views', 'employee', 'orders.ejs');
if (fs.existsSync(viewPath)) {
    console.log('✅ File orders.ejs tồn tại');
    
    try {
        const viewContent = fs.readFileSync(viewPath, 'utf8');
        if (viewContent.includes('OrderManager') || viewContent.includes('class OrderManager')) {
            console.log('✅ OrderManager class được tìm thấy trong view');
        } else {
            console.log('⚠️  OrderManager class không được tìm thấy (có thể đã được refactor)');
        }
        
        if (viewContent.includes('data-order-id') && viewContent.includes('addEventListener')) {
            console.log('✅ Code JavaScript hiện đại được sử dụng');
        } else {
            console.log('❌ Code JavaScript chưa được cập nhật');
            allChecks = false;
        }
    } catch (error) {
        console.log('❌ Lỗi đọc file view:', error.message);
        allChecks = false;
    }
} else {
    console.log('❌ File orders.ejs không tồn tại');
    allChecks = false;
}

// 4. Kiểm tra template báo cáo
console.log('\n4️⃣ KIỂM TRA TEMPLATE BÁO CÁO');
console.log('-'.repeat(40));

const reportPath = path.join(__dirname, '..', 'src', 'views', 'employee', 'order-report.ejs');
if (fs.existsSync(reportPath)) {
    console.log('✅ Template order-report.ejs tồn tại (thay thế hóa đơn)');
} else {
    console.log('❌ Template order-report.ejs không tồn tại');
    allChecks = false;
}

// 5. Kiểm tra model DonHang
console.log('\n5️⃣ KIỂM TRA MODEL');
console.log('-'.repeat(40));

const modelPath = path.join(__dirname, '..', 'src', 'models', 'DonHang.js');
if (fs.existsSync(modelPath)) {
    console.log('✅ Model DonHang.js tồn tại');
    
    try {
        const modelContent = fs.readFileSync(modelPath, 'utf8');
        if (modelContent.includes('updateStatus')) {
            console.log('✅ Method updateStatus được tìm thấy trong model');
        } else {
            console.log('❌ Method updateStatus không được tìm thấy');
            allChecks = false;
        }
    } catch (error) {
        console.log('❌ Lỗi đọc file model:', error.message);
        allChecks = false;
    }
} else {
    console.log('❌ Model DonHang.js không tồn tại');
    allChecks = false;
}

// 6. Kiểm tra scripts
console.log('\n6️⃣ KIỂM TRA SCRIPTS');
console.log('-'.repeat(40));

const testScriptPath = path.join(__dirname, 'test-order-system.js');
const cleanupScriptPath = path.join(__dirname, 'cleanup-database.js');

if (fs.existsSync(testScriptPath)) {
    console.log('✅ Script test-order-system.js tồn tại');
} else {
    console.log('❌ Script test-order-system.js không tồn tại');
    allChecks = false;
}

if (fs.existsSync(cleanupScriptPath)) {
    console.log('✅ Script cleanup-database.js tồn tại');
} else {
    console.log('❌ Script cleanup-database.js không tồn tại');
    allChecks = false;
}

// Tổng kết
console.log('\n' + '='.repeat(60));
if (allChecks) {
    console.log('🎉 TẤT CẢ KIỂM TRA PASS!');
    console.log('✅ HỆ THỐNG ĐÃ SẴN SÀNG SỬ DỤNG');
    console.log('');
    console.log('📋 BƯỚC TIẾP THEO:');
    console.log('   1. Khởi động server: node app.js');
    console.log('   2. Truy cập: http://localhost:3000/employee/orders');
    console.log('   3. Test cập nhật trạng thái đơn hàng');
    console.log('   4. Kiểm tra chức năng báo cáo');
    console.log('');
    console.log('📄 Xem hướng dẫn chi tiết: POST_FIX_TESTING.md');
} else {
    console.log('❌ CÓ LỖI CẦN KHẮC PHỤC!');
    console.log('⚠️  Vui lòng kiểm tra lại các file được đánh dấu ❌ ở trên');
}

console.log('='.repeat(60));
