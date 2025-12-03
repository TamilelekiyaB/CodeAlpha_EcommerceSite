// ecommerce.js - Complete E-commerce Application
const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3005;
const JWT_SECRET = 'ecommerce-secret-key-2024-change-this-in-production';

// Initialize database
const db = new sqlite3.Database('./ecommerce.db');

// Create public directory for static files
if (!fs.existsSync('./public')) {
    fs.mkdirSync('./public');
}

// Middleware
app.use(express.json());
app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));

// Initialize database tables
db.serialize(() => {
    // Products table
    db.run(`CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT,
        price REAL NOT NULL,
        image_url TEXT,
        category TEXT,
        stock INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Users table
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Orders table
    db.run(`CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        total_amount REAL NOT NULL,
        status TEXT DEFAULT 'pending',
        shipping_address TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id)
    )`);

    // Order items table
    db.run(`CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER,
        product_id INTEGER,
        quantity INTEGER NOT NULL,
        price REAL NOT NULL,
        FOREIGN KEY (order_id) REFERENCES orders (id),
        FOREIGN KEY (product_id) REFERENCES products (id)
    )`);

    // Check if products exist
    db.get('SELECT COUNT(*) as count FROM products', (err, row) => {
        if (row.count === 0) {
            const sampleProducts = [
                ['MacBook Pro 16"', 'Apple MacBook Pro 16-inch with M3 Pro chip', 2399.99, 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=800&h=600&fit=crop', 'Electronics', 25],
                ['Sony WH-1000XM5', 'Wireless noise-cancelling headphones', 399.99, 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&h=600&fit=crop', 'Electronics', 50],
                ['Nike Air Max', 'Premium running shoes for all terrains', 129.99, 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&h=600&fit=crop', 'Fashion', 100],
                ['iPhone 15 Pro', 'Latest iPhone with A17 Pro chip', 999.99, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=800&h=600&fit=crop', 'Electronics', 75],
                ['Samsung 4K TV', '55-inch 4K Ultra HD Smart TV', 699.99, 'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?w=800&h=600&fit=crop', 'Electronics', 30],
                ['Leather Jacket', 'Premium genuine leather jacket', 199.99, 'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800&h=600&fit=crop', 'Fashion', 40],
                ['Coffee Machine', 'Automatic espresso machine with grinder', 299.99, 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800&h=600&fit=crop', 'Home', 20],
                ['Smart Watch', 'Fitness tracker with heart rate monitor', 249.99, 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&h=600&fit=crop', 'Electronics', 60],
                ['Backpack', 'Water-resistant travel backpack 30L', 79.99, 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&h=600&fit=crop', 'Fashion', 120],
                ['Desk Lamp', 'LED desk lamp with touch control', 49.99, 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=800&h=600&fit=crop', 'Home', 80],
                ['Water Bottle', 'Insulated stainless steel 1L bottle', 34.99, 'https://images.unsplash.com/photo-1523362628745-0c100150b504?w=800&h=600&fit=crop', 'Sports', 200],
                ['Gaming Mouse', 'Wireless gaming mouse with RGB lighting', 89.99, 'https://images.unsplash.com/photo-1527814050087-3793815479db?w=800&h=600&fit=crop', 'Electronics', 150],
                ['Yoga Mat', 'Premium non-slip yoga mat', 29.99, 'https://images.unsplash.com/photo-1599901860904-17e6ed7083a0?w=800&h=600&fit=crop', 'Sports', 300],
                ['Bluetooth Speaker', 'Portable waterproof speaker', 119.99, 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=800&h=600&fit=crop', 'Electronics', 90],
                ['Cookware Set', '10-piece non-stick cookware set', 159.99, 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=800&h=600&fit=crop', 'Home', 45]
            ];

            const stmt = db.prepare('INSERT INTO products (name, description, price, image_url, category, stock) VALUES (?, ?, ?, ?, ?, ?)');
            sampleProducts.forEach(product => stmt.run(product));
            stmt.finalize();
            console.log('✓ Sample products inserted');
        }
    });
});

// ==================== API ROUTES ====================

// Get all products
app.get('/api/products', (req, res) => {
    db.all('SELECT * FROM products ORDER BY created_at DESC', (err, products) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json(products);
    });
});

// Get single product
app.get('/api/products/:id', (req, res) => {
    db.get('SELECT * FROM products WHERE id = ?', [req.params.id], (err, product) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        if (!product) {
            res.status(404).json({ error: 'Product not found' });
            return;
        }
        res.json(product);
    });
});

// User registration
app.post('/api/register', async (req, res) => {
    try {
        const { username, email, password } = req.body;
        
        if (!username || !email || !password) {
            res.status(400).json({ error: 'All fields are required' });
            return;
        }
        
        // Check if user exists
        db.get('SELECT * FROM users WHERE email = ?', [email], async (err, existingUser) => {
            if (err) {
                res.status(500).json({ error: err.message });
                return;
            }
            
            if (existingUser) {
                res.status(400).json({ error: 'User already exists' });
                return;
            }
            
            // Hash password
            const hashedPassword = await bcrypt.hash(password, 10);
            
            // Create user
            db.run('INSERT INTO users (username, email, password) VALUES (?, ?, ?)',
                [username, email, hashedPassword],
                function(err) {
                    if (err) {
                        res.status(500).json({ error: err.message });
                        return;
                    }
                    
                    const token = jwt.sign(
                        { id: this.lastID, email: email },
                        JWT_SECRET,
                        { expiresIn: '24h' }
                    );
                    
                    res.json({
                        success: true,
                        token,
                        user: {
                            id: this.lastID,
                            username,
                            email
                        }
                    });
                }
            );
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// User login
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    
    if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required' });
        return;
    }
    
    db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        
        if (!user) {
            res.status(401).json({ error: 'Invalid credentials' });
            return;
        }
        
        // Check password
        const isValid = await bcrypt.compare(password, user.password);
        if (!isValid) {
            res.status(401).json({ error: 'Invalid credentials' });
            return;
        }
        
        const token = jwt.sign(
            { id: user.id, email: user.email },
            JWT_SECRET,
            { expiresIn: '24h' }
        );
        
        res.json({
            success: true,
            token,
            user: {
                id: user.id,
                username: user.username,
                email: user.email
            }
        });
    });
});

// Middleware to verify JWT token
const verifyToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
        res.status(401).json({ error: 'No token provided' });
        return;
    }
    
    jwt.verify(token, JWT_SECRET, (err, decoded) => {
        if (err) {
            res.status(401).json({ error: 'Invalid token' });
            return;
        }
        req.userId = decoded.id;
        next();
    });
};

// Get user profile
app.get('/api/profile', verifyToken, (req, res) => {
    db.get('SELECT id, username, email FROM users WHERE id = ?', [req.userId], (err, user) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        if (!user) {
            res.status(404).json({ error: 'User not found' });
            return;
        }
        res.json(user);
    });
});

// Create order
app.post('/api/orders', verifyToken, (req, res) => {
    const { items, shipping_address } = req.body;
    const userId = req.userId;
    
    if (!items || !Array.isArray(items) || items.length === 0) {
        res.status(400).json({ error: 'Items are required' });
        return;
    }
    
    if (!shipping_address) {
        res.status(400).json({ error: 'Shipping address is required' });
        return;
    }
    
    // Calculate total
    let total = 0;
    const productPromises = items.map(item => {
        return new Promise((resolve, reject) => {
            db.get('SELECT * FROM products WHERE id = ?', [item.product_id], (err, product) => {
                if (err) {
                    reject(err);
                    return;
                }
                if (!product) {
                    reject(new Error(`Product ${item.product_id} not found`));
                    return;
                }
                if (product.stock < item.quantity) {
                    reject(new Error(`Insufficient stock for ${product.name}`));
                    return;
                }
                total += product.price * item.quantity;
                resolve(product);
            });
        });
    });
    
    Promise.all(productPromises).then((products) => {
        // Create order
        db.run(
            'INSERT INTO orders (user_id, total_amount, shipping_address) VALUES (?, ?, ?)',
            [userId, total, shipping_address],
            function(err) {
                if (err) {
                    res.status(500).json({ error: err.message });
                    return;
                }
                
                const orderId = this.lastID;
                
                // Insert order items
                const stmt = db.prepare('INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)');
                
                items.forEach((item, index) => {
                    stmt.run([orderId, item.product_id, item.quantity, products[index].price]);
                    
                    // Update stock
                    db.run('UPDATE products SET stock = stock - ? WHERE id = ?', 
                        [item.quantity, item.product_id]);
                });
                
                stmt.finalize();
                
                res.json({
                    success: true,
                    order: {
                        id: orderId,
                        user_id: userId,
                        total_amount: total,
                        shipping_address,
                        items: items.map((item, index) => ({
                            ...item,
                            name: products[index].name,
                            price: products[index].price
                        }))
                    }
                });
            }
        );
    }).catch(err => {
        res.status(400).json({ error: err.message });
    });
});

// Get user's orders
app.get('/api/orders/my-orders', verifyToken, (req, res) => {
    const userId = req.userId;
    
    db.all(
        `SELECT o.*, 
                GROUP_CONCAT(json_object(
                    'product_id', oi.product_id,
                    'quantity', oi.quantity,
                    'price', oi.price
                )) as items
         FROM orders o
         LEFT JOIN order_items oi ON o.id = oi.order_id
         WHERE o.user_id = ?
         GROUP BY o.id
         ORDER BY o.created_at DESC`,
        [userId],
        (err, orders) => {
            if (err) {
                res.status(500).json({ error: err.message });
                return;
            }
            
            // Parse items JSON
            orders.forEach(order => {
                if (order.items) {
                    order.items = JSON.parse(`[${order.items}]`);
                } else {
                    order.items = [];
                }
            });
            
            res.json(orders);
        }
    );
});

// Get order by ID
app.get('/api/orders/:id', verifyToken, (req, res) => {
    const userId = req.userId;
    const orderId = req.params.id;
    
    db.get(
        `SELECT o.*, 
                GROUP_CONCAT(json_object(
                    'product_id', oi.product_id,
                    'quantity', oi.quantity,
                    'price', oi.price,
                    'name', p.name
                )) as items
         FROM orders o
         LEFT JOIN order_items oi ON o.id = oi.order_id
         LEFT JOIN products p ON oi.product_id = p.id
         WHERE o.id = ? AND o.user_id = ?
         GROUP BY o.id`,
        [orderId, userId],
        (err, order) => {
            if (err) {
                res.status(500).json({ error: err.message });
                return;
            }
            
            if (!order) {
                res.status(404).json({ error: 'Order not found' });
                return;
            }
            
            // Parse items JSON
            if (order.items) {
                order.items = JSON.parse(`[${order.items}]`);
            } else {
                order.items = [];
            }
            
            res.json(order);
        }
    );
});

// Search products
app.get('/api/products/search/:query', (req, res) => {
    const query = `%${req.params.query}%`;
    
    db.all(
        'SELECT * FROM products WHERE name LIKE ? OR description LIKE ? OR category LIKE ?',
        [query, query, query],
        (err, products) => {
            if (err) {
                res.status(500).json({ error: err.message });
                return;
            }
            res.json(products);
        }
    );
});

// Get products by category
app.get('/api/products/category/:category', (req, res) => {
    db.all(
        'SELECT * FROM products WHERE category = ?',
        [req.params.category],
        (err, products) => {
            if (err) {
                res.status(500).json({ error: err.message });
                return;
            }
            res.json(products);
        }
    );
});

// Admin endpoints (for demo purposes)
app.post('/api/admin/products', verifyToken, (req, res) => {
    const { name, description, price, image_url, category, stock } = req.body;
    
    if (!name || !price) {
        res.status(400).json({ error: 'Name and price are required' });
        return;
    }
    
    db.run(
        'INSERT INTO products (name, description, price, image_url, category, stock) VALUES (?, ?, ?, ?, ?, ?)',
        [name, description, price, image_url || '', category || 'General', stock || 0],
        function(err) {
            if (err) {
                res.status(500).json({ error: err.message });
                return;
            }
            
            res.json({
                success: true,
                product: {
                    id: this.lastID,
                    name,
                    description,
                    price,
                    image_url: image_url || '',
                    category: category || 'General',
                    stock: stock || 0
                }
            });
        }
    );
});

// Serve frontend HTML
app.get('/', (req, res) => {
    const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>ShopEasy | E-Commerce Store</title>
        <style>
            * {
                margin: 0;
                padding: 0;
                box-sizing: border-box;
            }
            
            body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
                line-height: 1.6;
                color: #333;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                min-height: 100vh;
            }
            
            .app-container {
                max-width: 1400px;
                margin: 0 auto;
                padding: 20px;
                background: white;
                min-height: 100vh;
                box-shadow: 0 0 50px rgba(0,0,0,0.1);
            }
            
            /* Header Styles */
            header {
                background: white;
                padding: 1rem 0;
                box-shadow: 0 2px 15px rgba(0,0,0,0.1);
                position: sticky;
                top: 0;
                z-index: 1000;
                border-bottom: 3px solid #667eea;
            }
            
            .header-content {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 0 20px;
                flex-wrap: wrap;
            }
            
            .logo {
                font-size: 2rem;
                font-weight: 800;
                color: #667eea;
                text-decoration: none;
                display: flex;
                align-items: center;
                gap: 10px;
            }
            
            .logo i {
                font-size: 2.5rem;
            }
            
            .nav-links {
                display: flex;
                gap: 2rem;
                align-items: center;
            }
            
            .nav-link {
                text-decoration: none;
                color: #555;
                font-weight: 500;
                padding: 0.5rem 1rem;
                border-radius: 20px;
                transition: all 0.3s;
            }
            
            .nav-link:hover {
                background: #667eea;
                color: white;
            }
            
            .header-controls {
                display: flex;
                gap: 1rem;
                align-items: center;
            }
            
            /* Button Styles */
            .btn {
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                border: none;
                padding: 0.8rem 1.8rem;
                border-radius: 25px;
                cursor: pointer;
                font-size: 1rem;
                font-weight: 600;
                transition: all 0.3s;
                display: inline-flex;
                align-items: center;
                gap: 0.5rem;
                text-decoration: none;
            }
            
            .btn:hover {
                transform: translateY(-2px);
                box-shadow: 0 8px 25px rgba(102, 126, 234, 0.4);
            }
            
            .btn-outline {
                background: white;
                color: #667eea;
                border: 2px solid #667eea;
            }
            
            .btn-outline:hover {
                background: #667eea;
                color: white;
            }
            
            .btn-small {
                padding: 0.5rem 1rem;
                font-size: 0.9rem;
            }
            
            .btn-icon {
                padding: 0.5rem;
                width: 40px;
                height: 40px;
                justify-content: center;
            }
            
            /* Hero Section */
            .hero {
                text-align: center;
                padding: 4rem 2rem;
                background: linear-gradient(rgba(255,255,255,0.95), rgba(255,255,255,0.95)),
                            url('https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&auto=format&fit=crop');
                background-size: cover;
                border-radius: 20px;
                margin: 2rem 0;
            }
            
            .hero h1 {
                font-size: 3.5rem;
                margin-bottom: 1rem;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                -webkit-background-clip: text;
                -webkit-text-fill-color: transparent;
            }
            
            .hero p {
                font-size: 1.2rem;
                color: #666;
                max-width: 600px;
                margin: 0 auto 2rem;
            }
            
            /* Products Section */
            .products-section {
                padding: 3rem 0;
            }
            
            .section-title {
                text-align: center;
                margin-bottom: 3rem;
                font-size: 2.5rem;
                color: #333;
                position: relative;
                padding-bottom: 1rem;
            }
            
            .section-title:after {
                content: '';
                position: absolute;
                bottom: 0;
                left: 50%;
                transform: translateX(-50%);
                width: 100px;
                height: 4px;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                border-radius: 2px;
            }
            
            /* Products Grid */
            .products-grid {
                display: grid;
                grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
                gap: 2.5rem;
            }
            
            .product-card {
                background: white;
                border-radius: 15px;
                overflow: hidden;
                box-shadow: 0 5px 20px rgba(0,0,0,0.1);
                transition: all 0.3s;
                cursor: pointer;
                position: relative;
                border: 1px solid #e5e7eb;
            }
            
            .product-card:hover {
                transform: translateY(-10px);
                box-shadow: 0 20px 40px rgba(0,0,0,0.15);
                border-color: #667eea;
            }
            
            .product-badge {
                position: absolute;
                top: 15px;
                right: 15px;
                background: #ff6b6b;
                color: white;
                padding: 0.3rem 0.8rem;
                border-radius: 15px;
                font-size: 0.8rem;
                font-weight: bold;
                z-index: 2;
            }
            
            .product-image-container {
                width: 100%;
                height: 300px;
                overflow: hidden;
                position: relative;
            }
            
            .product-image {
                width: 100%;
                height: 100%;
                object-fit: cover;
                object-position: center;
                transition: transform 0.5s;
            }
            
            .product-card:hover .product-image {
                transform: scale(1.05);
            }
            
            .product-content {
                padding: 1.8rem;
            }
            
            .product-title {
                font-size: 1.4rem;
                font-weight: 700;
                margin-bottom: 0.8rem;
                color: #333;
                display: -webkit-box;
                -webkit-line-clamp: 1;
                -webkit-box-orient: vertical;
                overflow: hidden;
            }
            
            .product-description {
                color: #666;
                font-size: 1rem;
                margin-bottom: 1.2rem;
                display: -webkit-box;
                -webkit-line-clamp: 2;
                -webkit-box-orient: vertical;
                overflow: hidden;
                min-height: 3rem;
                line-height: 1.6;
            }
            
            .product-price {
                font-size: 1.6rem;
                font-weight: 800;
                color: #667eea;
                margin-bottom: 1.2rem;
                display: flex;
                align-items: center;
                gap: 0.5rem;
            }
            
            .product-price .currency {
                font-size: 1.3rem;
                font-weight: 600;
            }
            
            .product-stock {
                color: #666;
                font-size: 0.95rem;
                margin-bottom: 1.5rem;
                display: flex;
                align-items: center;
                gap: 0.5rem;
                padding: 0.5rem 0;
            }
            
            .product-stock.in-stock {
                color: #4CAF50;
            }
            
            .product-stock.low-stock {
                color: #ff9800;
            }
            
            .product-stock.out-of-stock {
                color: #f44336;
            }
            
            .product-actions {
                display: flex;
                gap: 0.8rem;
            }
            
            /* Modal Styles */
            .modal {
                display: none;
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0,0,0,0.8);
                z-index: 2000;
                justify-content: center;
                align-items: center;
                animation: fadeIn 0.3s;
            }
            
            @keyframes fadeIn {
                from { opacity: 0; }
                to { opacity: 1; }
            }
            
            .modal-content {
                background: white;
                padding: 2.5rem;
                border-radius: 20px;
                width: 90%;
                max-width: 600px;
                max-height: 90vh;
                overflow-y: auto;
                position: relative;
                animation: slideUp 0.3s;
            }
            
            @keyframes slideUp {
                from {
                    transform: translateY(50px);
                    opacity: 0;
                }
                to {
                    transform: translateY(0);
                    opacity: 1;
                }
            }
            
            .close {
                position: absolute;
                top: 1.5rem;
                right: 1.5rem;
                font-size: 1.8rem;
                cursor: pointer;
                color: #666;
                transition: color 0.3s;
                background: white;
                width: 40px;
                height: 40px;
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
                box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            }
            
            .close:hover {
                color: #667eea;
                background: #f0f4ff;
            }
            
            /* Auth Forms */
            .auth-tabs {
                display: flex;
                margin-bottom: 2rem;
                border-bottom: 2px solid #eee;
            }
            
            .tab-btn {
                flex: 1;
                padding: 1rem;
                background: none;
                border: none;
                cursor: pointer;
                font-size: 1rem;
                font-weight: 600;
                border-bottom: 3px solid transparent;
                transition: all 0.3s;
            }
            
            .tab-btn.active {
                color: #667eea;
                border-bottom-color: #667eea;
            }
            
            .auth-form {
                display: none;
            }
            
            .auth-form.active {
                display: block;
            }
            
            .form-group {
                margin-bottom: 1.5rem;
            }
            
            .form-group label {
                display: block;
                margin-bottom: 0.5rem;
                color: #555;
                font-weight: 500;
            }
            
            .form-group input,
            .form-group textarea,
            .form-group select {
                width: 100%;
                padding: 1rem;
                border: 2px solid #e0e0e0;
                border-radius: 10px;
                font-size: 1rem;
                transition: border-color 0.3s;
                font-family: inherit;
            }
            
            .form-group input:focus,
            .form-group textarea:focus,
            .form-group select:focus {
                outline: none;
                border-color: #667eea;
                box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
            }
            
            /* Cart Styles */
            .cart-item {
                display: flex;
                align-items: center;
                padding: 1.5rem;
                border-bottom: 1px solid #eee;
                gap: 1.5rem;
                transition: background 0.3s;
            }
            
            .cart-item:hover {
                background: #f8f9fa;
            }
            
            .cart-item-image {
                width: 120px;
                height: 120px;
                object-fit: cover;
                object-position: center;
                border-radius: 10px;
            }
            
            .cart-item-details {
                flex: 1;
            }
            
            .cart-item-title {
                font-weight: 700;
                margin-bottom: 0.5rem;
                color: #333;
                font-size: 1.1rem;
            }
            
            .cart-item-price {
                color: #667eea;
                font-weight: 600;
                font-size: 1.2rem;
            }
            
            .cart-item-quantity {
                display: flex;
                align-items: center;
                gap: 0.8rem;
                margin-top: 0.8rem;
            }
            
            .quantity-btn {
                background: #f0f0f0;
                border: none;
                width: 35px;
                height: 35px;
                border-radius: 50%;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 1.2rem;
                transition: background 0.3s;
            }
            
            .quantity-btn:hover {
                background: #667eea;
                color: white;
            }
            
            .cart-summary {
                margin-top: 2rem;
                padding-top: 2rem;
                border-top: 2px solid #eee;
                text-align: right;
            }
            
            .cart-total {
                font-size: 1.5rem;
                font-weight: 800;
                color: #333;
                margin-bottom: 1.5rem;
            }
            
            /* Footer */
            footer {
                text-align: center;
                padding: 3rem 0;
                margin-top: 4rem;
                color: #666;
                border-top: 1px solid #eee;
            }
            
            .footer-links {
                display: flex;
                justify-content: center;
                gap: 2rem;
                margin-top: 1rem;
            }
            
            .footer-link {
                color: #667eea;
                text-decoration: none;
            }
            
            .footer-link:hover {
                text-decoration: underline;
            }
            
            /* Notification */
            .notification {
                position: fixed;
                top: 20px;
                right: 20px;
                padding: 1rem 2rem;
                border-radius: 10px;
                box-shadow: 0 5px 20px rgba(0,0,0,0.2);
                z-index: 3000;
                animation: slideInRight 0.3s ease;
                display: flex;
                align-items: center;
                gap: 1rem;
            }
            
            .notification.success {
                background: #4CAF50;
                color: white;
            }
            
            .notification.error {
                background: #f44336;
                color: white;
            }
            
            .notification.info {
                background: #2196F3;
                color: white;
            }
            
            @keyframes slideInRight {
                from {
                    transform: translateX(100%);
                    opacity: 0;
                }
                to {
                    transform: translateX(0);
                    opacity: 1;
                }
            }
            
            @keyframes slideOutRight {
                from {
                    transform: translateX(0);
                    opacity: 1;
                }
                to {
                    transform: translateX(100%);
                    opacity: 0;
                }
            }
            
            /* Loading Spinner */
            .spinner {
                border: 3px solid #f3f3f3;
                border-top: 3px solid #667eea;
                border-radius: 50%;
                width: 40px;
                height: 40px;
                animation: spin 1s linear infinite;
                margin: 2rem auto;
            }
            
            @keyframes spin {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
            }
            
            /* Responsive Design */
            @media (max-width: 768px) {
                .header-content {
                    flex-direction: column;
                    gap: 1rem;
                    text-align: center;
                }
                
                .nav-links {
                    flex-wrap: wrap;
                    justify-content: center;
                }
                
                .header-controls {
                    width: 100%;
                    justify-content: center;
                }
                
                .hero h1 {
                    font-size: 2.5rem;
                }
                
                .products-grid {
                    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
                    gap: 2rem;
                }
                
                .product-image-container {
                    height: 250px;
                }
                
                .product-actions {
                    flex-direction: column;
                }
                
                .cart-item {
                    flex-direction: column;
                    text-align: center;
                }
                
                .cart-item-image {
                    width: 180px;
                    height: 180px;
                }
                
                .modal-content {
                    padding: 1.5rem;
                    width: 95%;
                }
            }
            
            @media (max-width: 480px) {
                .app-container {
                    padding: 10px;
                }
                
                .hero {
                    padding: 2rem 1rem;
                }
                
                .hero h1 {
                    font-size: 2rem;
                }
                
                .section-title {
                    font-size: 2rem;
                }
                
                .products-grid {
                    grid-template-columns: 1fr;
                    gap: 1.5rem;
                }
                
                .product-image-container {
                    height: 220px;
                }
                
                .modal-content {
                    padding: 1rem;
                    width: 98%;
                }
            }
            
            /* Utility Classes */
            .text-center { text-align: center; }
            .mt-1 { margin-top: 1rem; }
            .mt-2 { margin-top: 2rem; }
            .mt-3 { margin-top: 3rem; }
            .mb-1 { margin-bottom: 1rem; }
            .mb-2 { margin-bottom: 2rem; }
            .mb-3 { margin-bottom: 3rem; }
            .d-none { display: none !important; }
            .d-flex { display: flex; }
            .justify-center { justify-content: center; }
            .align-center { align-items: center; }
            .gap-1 { gap: 1rem; }
            .gap-2 { gap: 2rem; }
            .w-100 { width: 100%; }
        </style>
        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
        <link rel="icon" type="image/x-icon" href="https://img.icons8.com/color/48/shopping-cart--v1.png">
    </head>
    <body>
        <header>
            <div class="header-content">
                <a href="/" class="logo">
                    <i class="fas fa-shopping-cart"></i>
                    ShopEasy
                </a>
                <div class="nav-links">
                    <a href="/" class="nav-link">Home</a>
                    <a href="#products" class="nav-link">Products</a>
                    <a href="#categories" class="nav-link">Categories</a>
                    <a href="#about" class="nav-link">About</a>
                    <a href="#contact" class="nav-link">Contact</a>
                </div>
                <div class="header-controls">
                    <div class="search-box">
                        <input type="text" id="searchInput" placeholder="Search products..." 
                               style="padding: 0.8rem 1rem; border: 2px solid #e0e0e0; border-radius: 25px; width: 250px;">
                    </div>
                    <button id="authBtn" class="btn btn-outline">
                        <i class="fas fa-user"></i>
                        <span>Login</span>
                    </button>
                    <button id="cartBtn" class="btn">
                        <i class="fas fa-shopping-cart"></i>
                        <span id="cartCount">0</span>
                    </button>
                </div>
            </div>
        </header>
        
        <div class="app-container">
            <section class="hero">
                <h1>Welcome to ShopEasy</h1>
                <p>Your one-stop destination for premium products at unbeatable prices. Fast delivery, excellent service.</p>
                <div style="display: flex; gap: 1rem; justify-content: center; margin-top: 2rem; flex-wrap: wrap;">
                    <a href="#products" class="btn">
                        <i class="fas fa-shopping-bag"></i>
                        Shop Now
                    </a>
                    <a href="#categories" class="btn btn-outline">
                        <i class="fas fa-tags"></i>
                        Browse Categories
                    </a>
                </div>
            </section>
            
            <section id="products" class="products-section">
                <h2 class="section-title">Featured Products</h2>
                <div class="categories-filter" style="margin-bottom: 2rem; text-align: center;">
                    <button class="btn btn-small category-btn" data-category="all">All</button>
                    <button class="btn btn-outline btn-small category-btn" data-category="Electronics">Electronics</button>
                    <button class="btn btn-outline btn-small category-btn" data-category="Fashion">Fashion</button>
                    <button class="btn btn-outline btn-small category-btn" data-category="Home">Home</button>
                    <button class="btn btn-outline btn-small category-btn" data-category="Sports">Sports</button>
                </div>
                <div id="productsContainer">
                    <div class="spinner"></div>
                </div>
            </section>
            
            <section id="about" style="padding: 4rem 0; background: #f8f9fa; border-radius: 20px; margin: 4rem 0; text-align: center;">
                <h2 class="section-title">Why Choose ShopEasy?</h2>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 2rem; margin-top: 3rem;">
                    <div style="padding: 2rem;">
                        <i class="fas fa-shipping-fast" style="font-size: 3rem; color: #667eea; margin-bottom: 1rem;"></i>
                        <h3 style="margin-bottom: 1rem; color: #333;">Fast Delivery</h3>
                        <p>Free shipping on orders over ₹500. Delivery in 2-3 business days.</p>
                    </div>
                    <div style="padding: 2rem;">
                        <i class="fas fa-shield-alt" style="font-size: 3rem; color: #667eea; margin-bottom: 1rem;"></i>
                        <h3 style="margin-bottom: 1rem; color: #333;">Secure Payment</h3>
                        <p>100% secure payment with SSL encryption. Your data is safe.</p>
                    </div>
                    <div style="padding: 2rem;">
                        <i class="fas fa-headset" style="font-size: 3rem; color: #667eea; margin-bottom: 1rem;"></i>
                        <h3 style="margin-bottom: 1rem; color: #333;">24/7 Support</h3>
                        <p>Round-the-clock customer support for all your queries.</p>
                    </div>
                    <div style="padding: 2rem;">
                        <i class="fas fa-undo" style="font-size: 3rem; color: #667eea; margin-bottom: 1rem;"></i>
                        <h3 style="margin-bottom: 1rem; color: #333;">Easy Returns</h3>
                        <p>30-day return policy. No questions asked.</p>
                    </div>
                </div>
            </section>
            
            <footer id="contact">
                <h3 style="margin-bottom: 1rem; color: #333;">ShopEasy</h3>
                <p style="color: #666; max-width: 600px; margin: 0 auto 1.5rem;">
                    Transforming online shopping with quality products and exceptional service.
                </p>
                <div class="footer-links">
                    <a href="#" class="footer-link">Privacy Policy</a>
                    <a href="#" class="footer-link">Terms of Service</a>
                    <a href="#" class="footer-link">Contact Us</a>
                    <a href="#" class="footer-link">Careers</a>
                </div>
                <p style="margin-top: 2rem; color: #999; font-size: 0.9rem;">
                    &copy; 2024 ShopEasy. All rights reserved.
                </p>
            </footer>
        </div>
        
        <!-- Auth Modal -->
        <div id="authModal" class="modal">
            <div class="modal-content">
                <span class="close">&times;</span>
                <div class="auth-tabs">
                    <button class="tab-btn active" data-tab="login">Login</button>
                    <button class="tab-btn" data-tab="register">Register</button>
                </div>
                
                <form id="loginForm" class="auth-form active">
                    <h3 style="margin-bottom: 1.5rem; color: #333;">Welcome Back</h3>
                    <div class="form-group">
                        <label for="loginEmail"><i class="fas fa-envelope"></i> Email Address</label>
                        <input type="email" id="loginEmail" required placeholder="you@example.com">
                    </div>
                    <div class="form-group">
                        <label for="loginPassword"><i class="fas fa-lock"></i> Password</label>
                        <input type="password" id="loginPassword" required placeholder="••••••••">
                    </div>
                    <button type="submit" class="btn w-100">
                        <i class="fas fa-sign-in-alt"></i>
                        Sign In
                    </button>
                    <p style="text-align: center; margin-top: 1rem; color: #666; font-size: 0.9rem;">
                        Demo: try admin@example.com / password123
                    </p>
                </form>
                
                <form id="registerForm" class="auth-form">
                    <h3 style="margin-bottom: 1.5rem; color: #333;">Create Account</h3>
                    <div class="form-group">
                        <label for="registerUsername"><i class="fas fa-user"></i> Username</label>
                        <input type="text" id="registerUsername" required placeholder="Choose a username">
                    </div>
                    <div class="form-group">
                        <label for="registerEmail"><i class="fas fa-envelope"></i> Email Address</label>
                        <input type="email" id="registerEmail" required placeholder="you@example.com">
                    </div>
                    <div class="form-group">
                        <label for="registerPassword"><i class="fas fa-lock"></i> Password</label>
                        <input type="password" id="registerPassword" required placeholder="••••••••">
                    </div>
                    <button type="submit" class="btn w-100">
                        <i class="fas fa-user-plus"></i>
                        Create Account
                    </button>
                </form>
            </div>
        </div>
        
        <!-- Cart Modal -->
        <div id="cartModal" class="modal">
            <div class="modal-content">
                <span class="close">&times;</span>
                <h2 style="margin-bottom: 1.5rem; color: #333;">
                    <i class="fas fa-shopping-cart"></i> Shopping Cart
                </h2>
                <div id="cartItems" style="max-height: 400px; overflow-y: auto;">
                    <!-- Cart items will be loaded here -->
                </div>
                <div class="cart-summary">
                    <div class="cart-total">
                        Total: ₹<span id="cartTotal">0.00</span>
                    </div>
                    <div style="display: flex; gap: 1rem; justify-content: flex-end;">
                        <button id="clearCartBtn" class="btn btn-outline">
                            <i class="fas fa-trash"></i> Clear Cart
                        </button>
                        <button id="checkoutBtn" class="btn">
                            <i class="fas fa-credit-card"></i> Checkout
                        </button>
                    </div>
                </div>
            </div>
        </div>
        
        <!-- Checkout Modal -->
        <div id="checkoutModal" class="modal">
            <div class="modal-content">
                <span class="close">&times;</span>
                <h2 style="margin-bottom: 1.5rem; color: #333;">
                    <i class="fas fa-check-circle"></i> Checkout
                </h2>
                <form id="checkoutForm">
                    <div class="form-group">
                        <label for="fullName"><i class="fas fa-user"></i> Full Name</label>
                        <input type="text" id="fullName" required placeholder="John Doe">
                    </div>
                    <div class="form-group">
                        <label for="shippingAddress"><i class="fas fa-map-marker-alt"></i> Shipping Address</label>
                        <textarea id="shippingAddress" required rows="3" placeholder="123 Main St, City, State, PIN Code"></textarea>
                    </div>
                    <div class="form-group">
                        <label for="phoneNumber"><i class="fas fa-phone"></i> Phone Number</label>
                        <input type="tel" id="phoneNumber" required placeholder="+91 9876543210">
                    </div>
                    <div class="form-group">
                        <label for="paymentMethod"><i class="fas fa-credit-card"></i> Payment Method</label>
                        <select id="paymentMethod" required>
                            <option value="">Select payment method</option>
                            <option value="credit">Credit Card</option>
                            <option value="debit">Debit Card</option>
                            <option value="paypal">PayPal</option>
                            <option value="cod">Cash on Delivery</option>
                        </select>
                    </div>
                    
                    <div style="background: #f8f9fa; padding: 1.5rem; border-radius: 10px; margin: 1.5rem 0;">
                        <h3 style="margin-bottom: 1rem; color: #333;">Order Summary</h3>
                        <div id="orderSummary"></div>
                        <div style="border-top: 2px solid #ddd; padding-top: 1rem; margin-top: 1rem;">
                            <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
                                <span>Subtotal:</span>
                                <span>₹<span id="subtotal">0.00</span></span>
                            </div>
                            <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
                                <span>Shipping:</span>
                                <span>₹<span id="shipping">5.00</span></span>
                            </div>
                            <div style="display: flex; justify-content: space-between; font-size: 1.2rem; font-weight: bold; color: #667eea;">
                                <span>Total:</span>
                                <span>₹<span id="orderTotal">0.00</span></span>
                            </div>
                        </div>
                    </div>
                    
                    <div style="display: flex; gap: 1rem;">
                        <button type="button" class="btn btn-outline w-100" onclick="document.getElementById('checkoutModal').style.display='none'; document.getElementById('cartModal').style.display='flex';">
                            <i class="fas fa-arrow-left"></i> Back to Cart
                        </button>
                        <button type="submit" class="btn w-100">
                            <i class="fas fa-check-circle"></i> Place Order
                        </button>
                    </div>
                </form>
            </div>
        </div>
        
        <!-- Order Success Modal -->
        <div id="successModal" class="modal">
            <div class="modal-content" style="text-align: center;">
                <span class="close">&times;</span>
                <div style="font-size: 4rem; color: #4CAF50; margin-bottom: 1rem;">
                    <i class="fas fa-check-circle"></i>
                </div>
                <h2 style="margin-bottom: 1rem; color: #333;">Order Placed Successfully!</h2>
                <p style="color: #666; margin-bottom: 2rem;">
                    Thank you for your purchase. Your order has been confirmed and will be shipped soon.
                </p>
                <div style="background: #f8f9fa; padding: 1.5rem; border-radius: 10px; margin-bottom: 2rem;">
                    <p style="margin-bottom: 0.5rem;">Order ID: <strong id="orderIdDisplay"></strong></p>
                    <p style="margin-bottom: 0.5rem;">Total: <strong>₹<span id="orderTotalDisplay"></span></strong></p>
                    <p>Estimated Delivery: <strong>3-5 business days</strong></p>
                </div>
                <button class="btn" onclick="location.reload()">
                    <i class="fas fa-shopping-bag"></i> Continue Shopping
                </button>
            </div>
        </div>
        
        <script>
            // ==================== STATE ====================
            let currentUser = null;
            let cart = JSON.parse(localStorage.getItem('cart')) || [];
            let products = [];
            
            // ==================== DOM ELEMENTS ====================
            const authBtn = document.getElementById('authBtn');
            const cartBtn = document.getElementById('cartBtn');
            const cartCount = document.getElementById('cartCount');
            const productsContainer = document.getElementById('productsContainer');
            const authModal = document.getElementById('authModal');
            const cartModal = document.getElementById('cartModal');
            const checkoutModal = document.getElementById('checkoutModal');
            const successModal = document.getElementById('successModal');
            const loginForm = document.getElementById('loginForm');
            const registerForm = document.getElementById('registerForm');
            const checkoutForm = document.getElementById('checkoutForm');
            const searchInput = document.getElementById('searchInput');
            
            // ==================== INITIALIZATION ====================
            document.addEventListener('DOMContentLoaded', () => {
                loadProducts();
                updateCartCount();
                
                // Check for existing token
                const token = localStorage.getItem('token');
                const user = localStorage.getItem('user');
                
                if (token && user) {
                    currentUser = JSON.parse(user);
                    updateAuthButton();
                }
                
                // Setup event listeners
                setupEventListeners();
                
                // Setup search functionality
                searchInput.addEventListener('input', debounce(handleSearch, 500));
                
                // Setup category filters
                document.querySelectorAll('.category-btn').forEach(btn => {
                    btn.addEventListener('click', () => {
                        const category = btn.dataset.category;
                        filterProductsByCategory(category);
                        
                        // Update active button
                        document.querySelectorAll('.category-btn').forEach(b => {
                            b.classList.remove('btn');
                            b.classList.add('btn-outline');
                        });
                        if (category === 'all') {
                            btn.classList.remove('btn-outline');
                            btn.classList.add('btn');
                        }
                    });
                });
            });
            
            function setupEventListeners() {
                // Auth button
                authBtn.addEventListener('click', () => {
                    authModal.style.display = 'flex';
                });
                
                // Cart button
                cartBtn.addEventListener('click', () => {
                    updateCartModal();
                    cartModal.style.display = 'flex';
                });
                
                // Close buttons
                document.querySelectorAll('.close').forEach(closeBtn => {
                    closeBtn.addEventListener('click', function() {
                        this.closest('.modal').style.display = 'none';
                    });
                });
                
                // Close modals when clicking outside
                window.addEventListener('click', (e) => {
                    if (e.target.classList.contains('modal')) {
                        e.target.style.display = 'none';
                    }
                });
                
                // Tab switching
                document.querySelectorAll('.tab-btn').forEach(btn => {
                    btn.addEventListener('click', () => {
                        const tab = btn.dataset.tab;
                        
                        // Update active tab
                        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                        btn.classList.add('active');
                        
                        // Show active form
                        document.querySelectorAll('.auth-form').forEach(form => form.classList.remove('active'));
                        document.getElementById(\`\${tab}Form\`).classList.add('active');
                    });
                });
                
                // Login form
                loginForm.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    await handleLogin();
                });
                
                // Register form
                registerForm.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    await handleRegister();
                });
                
                // Clear cart button
                document.getElementById('clearCartBtn')?.addEventListener('click', () => {
                    if (confirm('Are you sure you want to clear your cart?')) {
                        cart = [];
                        saveCart();
                        updateCartCount();
                        updateCartModal();
                        showNotification('Cart cleared', 'info');
                    }
                });
                
                // Checkout button
                document.getElementById('checkoutBtn')?.addEventListener('click', () => {
                    if (!currentUser) {
                        showNotification('Please login to checkout', 'error');
                        authModal.style.display = 'flex';
                        cartModal.style.display = 'none';
                        return;
                    }
                    
                    if (cart.length === 0) {
                        showNotification('Your cart is empty', 'error');
                        return;
                    }
                    
                    updateOrderSummary();
                    cartModal.style.display = 'none';
                    checkoutModal.style.display = 'flex';
                });
                
                // Checkout form
                checkoutForm.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    await handleCheckout();
                });
            }
            
            // ==================== PRODUCT FUNCTIONS ====================
            async function loadProducts() {
                try {
                    showLoading();
                    const response = await fetch('/api/products');
                    products = await response.json();
                    displayProducts(products);
                } catch (error) {
                    console.error('Error loading products:', error);
                    showNotification('Failed to load products', 'error');
                }
            }
            
            function displayProducts(productsToDisplay) {
                if (productsToDisplay.length === 0) {
                    productsContainer.innerHTML = \`
                        <div class="text-center" style="padding: 3rem; color: #666;">
                            <i class="fas fa-box-open" style="font-size: 4rem; margin-bottom: 1rem;"></i>
                            <h3>No products found</h3>
                        </div>
                    \`;
                    return;
                }
                
                productsContainer.innerHTML = productsToDisplay.map(product => \`
                    <div class="product-card">
                        \${product.stock < 10 && product.stock > 0 ? \`
                            <div class="product-badge">Low Stock</div>
                        \` : ''}
                        \${product.stock === 0 ? \`
                            <div class="product-badge" style="background: #999;">Out of Stock</div>
                        \` : ''}
                        <div class="product-image-container">
                            <img src="\${product.image_url}" alt="\${product.name}" class="product-image" 
                                 onerror="this.onerror=null; this.src='https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&h=600&fit=crop'">
                        </div>
                        <div class="product-content">
                            <h3 class="product-title">\${product.name}</h3>
                            <p class="product-description">\${product.description}</p>
                            <div class="product-price">
                                <span class="currency">₹</span>
                                <span>\${(product.price * 83).toLocaleString('en-IN')}</span>
                            </div>
                            <div class="product-stock \${getStockClass(product.stock)}">
                                <i class="fas fa-cube"></i>
                                \${product.stock > 0 ? \`\${product.stock} in stock\` : 'Out of stock'}
                            </div>
                            <div class="product-actions">
                                <button class="btn btn-small w-100" onclick="viewProduct(\${product.id})">
                                    <i class="fas fa-eye"></i> View Details
                                </button>
                                <button class="btn btn-outline btn-small w-100" 
                                        onclick="addToCart(\${product.id})"
                                        \${product.stock === 0 ? 'disabled style="opacity: 0.5;"' : ''}>
                                    <i class="fas fa-cart-plus"></i> \${product.stock === 0 ? 'Out of Stock' : 'Add to Cart'}
                                </button>
                            </div>
                        </div>
                    </div>
                \`).join('');
            }
            
            function getStockClass(stock) {
                if (stock === 0) return 'out-of-stock';
                if (stock < 10) return 'low-stock';
                return 'in-stock';
            }
            
            function filterProductsByCategory(category) {
                if (category === 'all') {
                    displayProducts(products);
                } else {
                    const filtered = products.filter(p => p.category === category);
                    displayProducts(filtered);
                }
            }
            
            function handleSearch() {
                const query = searchInput.value.trim().toLowerCase();
                if (query.length === 0) {
                    displayProducts(products);
                    return;
                }
                
                const filtered = products.filter(p => 
                    p.name.toLowerCase().includes(query) ||
                    p.description.toLowerCase().includes(query) ||
                    p.category.toLowerCase().includes(query)
                );
                displayProducts(filtered);
            }
            
            function viewProduct(productId) {
                const product = products.find(p => p.id === productId);
                if (!product) return;
                
                const modal = document.createElement('div');
                modal.className = 'modal';
                modal.style.display = 'flex';
                modal.innerHTML = \`
                    <div class="modal-content">
                        <span class="close" onclick="this.parentElement.parentElement.remove()">&times;</span>
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 2rem; align-items: start;">
                            <div>
                                <img src="\${product.image_url}" alt="\${product.name}" 
                                     style="width: 100%; max-height: 500px; object-fit: cover; object-position: center; border-radius: 15px; box-shadow: 0 5px 20px rgba(0,0,0,0.1);"
                                     onerror="this.onerror=null; this.src='https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&h=600&fit=crop'">
                            </div>
                            <div>
                                <h2 style="margin-bottom: 1rem; color: #333; font-size: 1.8rem;">\${product.name}</h2>
                                <p style="color: #666; margin-bottom: 1.5rem; line-height: 1.8; font-size: 1.1rem;">\${product.description}</p>
                                <div style="background: #f8f9fa; padding: 1.5rem; border-radius: 10px; margin-bottom: 1.5rem;">
                                    <div style="display: flex; justify-content: space-between; margin-bottom: 0.8rem;">
                                        <span style="color: #666;">Category:</span>
                                        <span style="font-weight: 600; color: #333;">\${product.category}</span>
                                    </div>
                                    <div style="display: flex; justify-content: space-between; margin-bottom: 0.8rem;">
                                        <span style="color: #666;">Stock:</span>
                                        <span style="font-weight: 600; color: \${getStockClass(product.stock) === 'in-stock' ? '#4CAF50' : 
                                            getStockClass(product.stock) === 'low-stock' ? '#ff9800' : '#f44336'}">
                                            \${product.stock} available
                                        </span>
                                    </div>
                                    <div style="display: flex; justify-content: space-between; align-items: center;">
                                        <span style="color: #666;">Price:</span>
                                        <span style="font-size: 2rem; font-weight: 800; color: #667eea;">
                                            ₹\${(product.price * 83).toLocaleString('en-IN')}
                                        </span>
                                    </div>
                                </div>
                                <div style="display: flex; gap: 1rem;">
                                    <button class="btn" onclick="addToCart(\${product.id}); this.parentElement.parentElement.parentElement.parentElement.remove()"
                                            \${product.stock === 0 ? 'disabled style="opacity: 0.5;"' : ''}>
                                        <i class="fas fa-cart-plus"></i> \${product.stock === 0 ? 'Out of Stock' : 'Add to Cart'}
                                    </button>
                                    <button class="btn btn-outline" onclick="this.parentElement.parentElement.parentElement.parentElement.remove()">
                                        <i class="fas fa-times"></i> Close
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                \`;
                
                document.body.appendChild(modal);
                modal.addEventListener('click', (e) => {
                    if (e.target === modal) modal.remove();
                });
            }
            
            // ==================== CART FUNCTIONS ====================
            function addToCart(productId) {
                const product = products.find(p => p.id === productId);
                if (!product) return;
                
                if (product.stock === 0) {
                    showNotification('This product is out of stock', 'error');
                    return;
                }
                
                const existingItem = cart.find(item => item.product_id === productId);
                
                if (existingItem) {
                    if (existingItem.quantity >= product.stock) {
                        showNotification(\`Only \${product.stock} items available in stock\`, 'error');
                        return;
                    }
                    existingItem.quantity += 1;
                } else {
                    cart.push({
                        product_id: productId,
                        name: product.name,
                        price: product.price * 83, // Convert to INR
                        image_url: product.image_url,
                        quantity: 1
                    });
                }
                
                saveCart();
                updateCartCount();
                showNotification(\`\${product.name} added to cart!\`, 'success');
            }
            
            function removeFromCart(productId) {
                cart = cart.filter(item => item.product_id !== productId);
                saveCart();
                updateCartCount();
                updateCartModal();
                showNotification('Item removed from cart', 'info');
            }
            
            function updateQuantity(productId, change) {
                const item = cart.find(item => item.product_id === productId);
                if (!item) return;
                
                const product = products.find(p => p.id === productId);
                if (!product) return;
                
                const newQuantity = item.quantity + change;
                
                if (newQuantity < 1) {
                    removeFromCart(productId);
                    return;
                }
                
                if (newQuantity > product.stock) {
                    showNotification(\`Only \${product.stock} items available in stock\`, 'error');
                    return;
                }
                
                item.quantity = newQuantity;
                saveCart();
                updateCartModal();
            }
            
            function saveCart() {
                localStorage.setItem('cart', JSON.stringify(cart));
            }
            
            function updateCartCount() {
                const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
                cartCount.textContent = totalItems;
            }
            
            function updateCartModal() {
                const cartItems = document.getElementById('cartItems');
                const cartTotal = document.getElementById('cartTotal');
                
                if (cart.length === 0) {
                    cartItems.innerHTML = \`
                        <div class="text-center" style="padding: 3rem; color: #666;">
                            <i class="fas fa-shopping-cart" style="font-size: 4rem; margin-bottom: 1rem;"></i>
                            <h3>Your cart is empty</h3>
                            <p style="margin-top: 1rem;">Add some products to get started!</p>
                        </div>
                    \`;
                    cartTotal.textContent = '0.00';
                    return;
                }
                
                let total = 0;
                cartItems.innerHTML = cart.map(item => {
                    const product = products.find(p => p.id === item.product_id);
                    const itemTotal = item.price * item.quantity;
                    total += itemTotal;
                    
                    return \`
                        <div class="cart-item">
                            <img src="\${item.image_url}" alt="\${item.name}" class="cart-item-image"
                                 onerror="this.onerror=null; this.src='https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=300&h=300&fit=crop'">
                            <div class="cart-item-details">
                                <h4 class="cart-item-title">\${item.name}</h4>
                                <p class="cart-item-price">₹\${item.price.toLocaleString('en-IN')} each</p>
                                <div class="cart-item-quantity">
                                    <button class="quantity-btn" onclick="updateQuantity(\${item.product_id}, -1)">
                                        <i class="fas fa-minus"></i>
                                    </button>
                                    <span style="font-weight: 600; min-width: 30px; text-align: center;">\${item.quantity}</span>
                                    <button class="quantity-btn" onclick="updateQuantity(\${item.product_id}, 1)"
                                            \${product && item.quantity >= product.stock ? 'disabled style="opacity: 0.5;"' : ''}>
                                        <i class="fas fa-plus"></i>
                                    </button>
                                    <button class="btn btn-outline btn-small" onclick="removeFromCart(\${item.product_id})">
                                        <i class="fas fa-trash"></i> Remove
                                    </button>
                                </div>
                            </div>
                            <div style="font-weight: 800; color: #333; font-size: 1.2rem;">
                                ₹\${itemTotal.toLocaleString('en-IN')}
                            </div>
                        </div>
                    \`;
                }).join('');
                
                cartTotal.textContent = total.toLocaleString('en-IN');
            }
            
            // ==================== ORDER FUNCTIONS ====================
            function updateOrderSummary() {
                const orderSummary = document.getElementById('orderSummary');
                const subtotalEl = document.getElementById('subtotal');
                const orderTotalEl = document.getElementById('orderTotal');
                
                let subtotal = 0;
                orderSummary.innerHTML = cart.map(item => {
                    const itemTotal = item.price * item.quantity;
                    subtotal += itemTotal;
                    return \`
                        <div style="display: flex; justify-content: space-between; margin-bottom: 0.8rem; padding-bottom: 0.8rem; border-bottom: 1px solid #eee;">
                            <div>
                                <div style="font-weight: 600;">\${item.name}</div>
                                <div style="font-size: 0.9rem; color: #666;">Quantity: \${item.quantity}</div>
                            </div>
                            <div style="font-weight: 600; color: #333;">
                                ₹\${itemTotal.toLocaleString('en-IN')}
                            </div>
                        </div>
                    \`;
                }).join('');
                
                const shipping = 5.00;
                const total = subtotal + shipping;
                
                subtotalEl.textContent = subtotal.toLocaleString('en-IN');
                document.getElementById('shipping').textContent = shipping.toLocaleString('en-IN');
                orderTotalEl.textContent = total.toLocaleString('en-IN');
            }
            
            async function handleCheckout() {
                const fullName = document.getElementById('fullName').value;
                const shippingAddress = document.getElementById('shippingAddress').value;
                const phoneNumber = document.getElementById('phoneNumber').value;
                const paymentMethod = document.getElementById('paymentMethod').value;
                
                if (!fullName || !shippingAddress || !phoneNumber || !paymentMethod) {
                    showNotification('Please fill all fields', 'error');
                    return;
                }
                
                // Convert cart items back to original prices for API
                const orderItems = cart.map(item => ({
                    product_id: item.product_id,
                    quantity: item.quantity,
                    price: item.price / 83 // Convert back to USD for API
                }));
                
                try {
                    const token = localStorage.getItem('token');
                    const response = await fetch('/api/orders', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': \`Bearer \${token}\`
                        },
                        body: JSON.stringify({
                            items: orderItems,
                            shipping_address: \`\${shippingAddress}\\nPhone: \${phoneNumber}\\nName: \${fullName}\`
                        })
                    });
                    
                    const data = await response.json();
                    
                    if (response.ok) {
                        // Clear cart
                        cart = [];
                        localStorage.setItem('cart', JSON.stringify(cart));
                        updateCartCount();
                        
                        // Show success modal
                        document.getElementById('orderIdDisplay').textContent = data.order.id;
                        document.getElementById('orderTotalDisplay').textContent = (data.order.total_amount * 83).toLocaleString('en-IN');
                        
                        checkoutModal.style.display = 'none';
                        successModal.style.display = 'flex';
                        
                        checkoutForm.reset();
                    } else {
                        showNotification(data.error || 'Failed to place order', 'error');
                    }
                } catch (error) {
                    showNotification('Error connecting to server', 'error');
                }
            }
            
            // ==================== AUTH FUNCTIONS ====================
            async function handleLogin() {
                const email = document.getElementById('loginEmail').value;
                const password = document.getElementById('loginPassword').value;
                
                try {
                    const response = await fetch('/api/login', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ email, password })
                    });
                    
                    const data = await response.json();
                    
                    if (response.ok) {
                        localStorage.setItem('token', data.token);
                        localStorage.setItem('user', JSON.stringify(data.user));
                        currentUser = data.user;
                        
                        updateAuthButton();
                        authModal.style.display = 'none';
                        showNotification('Login successful!', 'success');
                        loginForm.reset();
                    } else {
                        showNotification(data.error || 'Login failed', 'error');
                    }
                } catch (error) {
                    showNotification('Error connecting to server', 'error');
                }
            }
            
            async function handleRegister() {
                const username = document.getElementById('registerUsername').value;
                const email = document.getElementById('registerEmail').value;
                const password = document.getElementById('registerPassword').value;
                
                try {
                    const response = await fetch('/api/register', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ username, email, password })
                    });
                    
                    const data = await response.json();
                    
                    if (response.ok) {
                        localStorage.setItem('token', data.token);
                        localStorage.setItem('user', JSON.stringify(data.user));
                        currentUser = data.user;
                        
                        updateAuthButton();
                        authModal.style.display = 'none';
                        showNotification('Registration successful!', 'success');
                        registerForm.reset();
                    } else {
                        showNotification(data.error || 'Registration failed', 'error');
                    }
                } catch (error) {
                    showNotification('Error connecting to server', 'error');
                }
            }
            
            function updateAuthButton() {
                if (currentUser) {
                    authBtn.innerHTML = \`
                        <i class="fas fa-user"></i>
                        <span>\${currentUser.username}</span>
                    \`;
                    authBtn.onclick = () => {
                        if (confirm('Do you want to logout?')) {
                            logout();
                        }
                    };
                } else {
                    authBtn.innerHTML = \`
                        <i class="fas fa-user"></i>
                        <span>Login</span>
                    \`;
                    authBtn.onclick = () => authModal.style.display = 'flex';
                }
            }
            
            function logout() {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                currentUser = null;
                updateAuthButton();
                showNotification('Logged out successfully', 'info');
            }
            
            // ==================== UTILITY FUNCTIONS ====================
            function showNotification(message, type = 'info') {
                // Remove existing notifications
                document.querySelectorAll('.notification').forEach(n => n.remove());
                
                const notification = document.createElement('div');
                notification.className = \`notification \${type}\`;
                notification.innerHTML = \`
                    <i class="fas fa-\${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
                    <span>\${message}</span>
                \`;
                
                document.body.appendChild(notification);
                
                setTimeout(() => {
                    notification.style.animation = 'slideOutRight 0.3s ease';
                    setTimeout(() => notification.remove(), 300);
                }, 3000);
            }
            
            function showLoading() {
                productsContainer.innerHTML = \`
                    <div style="display: flex; justify-content: center; align-items: center; min-height: 300px;">
                        <div class="spinner"></div>
                    </div>
                \`;
            }
            
            function debounce(func, wait) {
                let timeout;
                return function executedFunction(...args) {
                    const later = () => {
                        clearTimeout(timeout);
                        func(...args);
                    };
                    clearTimeout(timeout);
                    timeout = setTimeout(later, wait);
                };
            }
            
            // Expose functions to global scope for onclick handlers
            window.addToCart = addToCart;
            window.viewProduct = viewProduct;
            window.updateQuantity = updateQuantity;
            window.removeFromCart = removeFromCart;
        </script>
    </body>
    </html>
    `;
    res.send(html);
});

// ==================== START SERVER ====================
app.listen(PORT, () => {
    console.log(`
    ╔══════════════════════════════════════════════╗
    ║           E-Commerce Application            ║
    ╠══════════════════════════════════════════════╣
    ║                                              ║
    ║  🌐 Server running at: http://localhost:${PORT}  ║
    ║  📦 Database: ecommerce.db                  ║
    ║  🔐 JWT Secret: Set for authentication      ║
    ║  🛍️  Sample products loaded                 ║
    ║  💰 Currency: Indian Rupees (₹)             ║
    ║  🖼️  Large product images (800x600)         ║
    ║                                              ║
    ║  🔧 Available Endpoints:                    ║
    ║     GET  /api/products                      ║
    ║     GET  /api/products/:id                  ║
    ║     POST /api/register                      ║
    ║     POST /api/login                         ║
    ║     POST /api/orders (auth required)        ║
    ║     GET  /api/orders/my-orders (auth)       ║
    ║                                              ║
    ╚══════════════════════════════════════════════╝
    
    🚀 Open your browser and navigate to: http://localhost:${PORT}
    `);
});