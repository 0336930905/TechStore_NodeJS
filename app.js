const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const path = require('path');
const expressLayouts = require('express-ejs-layouts');
require('dotenv').config();

const app = express();

// Import middleware
const globalViewVariables = require('./src/middleware/globalViewVariables');

// Import routes
const authRoutes = require('./src/routes/auth');
const adminRoutes = require('./src/routes/admin');
const employeeRoutes = require('./src/routes/employee');
// const employeeOrderRoutes = require('./src/routes/employeeOrders'); // Replaced by employeeRoutes
const customerRoutes = require('./src/routes/customer');
const checkoutRoutes = require('./src/routes/checkout');
const publicRoutes = require('./src/routes/public');
const apiRoutes = require('./src/routes/api');

// Middleware
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());

// Session configuration
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 } // 24 hours
}));

// Set EJS as template engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'src/views'));

// Use express-ejs-layouts
app.use(expressLayouts);
app.set('layout', 'layout/index'); // Default layout

// Static files
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Global view variables middleware
app.use(globalViewVariables);

// Global middleware for user session
app.use((req, res, next) => {
    console.log(`Request path: ${req.path}`); // Debug log
    res.locals.user = req.session.user;
    next();
});

// Routes
app.use('/', publicRoutes);
app.use('/auth', authRoutes);
app.use('/admin', adminRoutes);
app.use('/employee', employeeRoutes);
// app.use('/employee/orders', employeeOrderRoutes); // Replaced by employeeRoutes
app.use('/customer', customerRoutes);
app.use('/checkout', checkoutRoutes);
app.use('/api', apiRoutes);

// 404 handler
app.use((req, res) => {
    res.status(404).render('404', { 
        title: 'Trang không tìm thấy',
        user: req.session.user || null
    });
});

// Error handler
app.use((err, req, res, next) => {
    console.error('Error stack:', err.stack);
    res.status(500).render('error', { 
        title: 'Lỗi máy chủ',
        error: process.env.NODE_ENV === 'development' ? err : {},
        user: req.session.user || null
    });
});

const PORT = process.env.PORT || 3000;

// Function to start server with port fallback
function startServer(port) {
    const server = app.listen(port, () => {
        console.log(`Server is running on port ${port}`);
        console.log(`Visit: http://localhost:${port}`);
    });
    
    server.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            console.log(`Port ${port} is busy, trying port ${port + 1}...`);
            startServer(port + 1);
        } else {
            console.error('Server error:', err);
        }
    });
}

startServer(PORT);
