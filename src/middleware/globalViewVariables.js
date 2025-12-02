/**
 * Middleware để tự động inject các biến global vào views
 */

const globalViewVariables = (req, res, next) => {
    // Inject currentPath để sử dụng trong navigation
    res.locals.currentPath = req.path;
    
    // Inject URL hiện tại
    res.locals.currentUrl = req.originalUrl;
    
    // Inject base URL
    res.locals.baseUrl = `${req.protocol}://${req.get('Host')}`;
    
    // Inject query parameters
    res.locals.query = req.query;
    
    // Inject success/error messages từ session (nếu có)
    if (req.session) {
        res.locals.successMessage = req.session.success;
        res.locals.errorMessage = req.session.error;
        
        // Clear messages sau khi đã inject
        delete req.session.success;
        delete req.session.error;
    }
    
    next();
};

module.exports = globalViewVariables;
