const jwt = require('jsonwebtoken');

module.exports = function (req, res, next) {
    // 1. Get the auth header value
    const authHeader = req.header('Authorization');
    if (!authHeader) return res.status(401).json({ error: 'Access Denied. No Auth Header.' });

    // 2. Token format is "Bearer <token>"
    const token = authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Access Denied. No Token Found.' });

    // 3. Verify Token
    try {
        const verified = jwt.verify(token, process.env.JWT_SECRET);
        
        // 4. Attach user data to request object
        req.user = verified; 
        
        // 5. Proceed to the next middleware or route handler
        next();
    } catch (error) {
        res.status(400).json({ error: 'Invalid Token' });
    }
};
