const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

// Serve static files (HTML, CSS, JS) jika berada di folder yang sama
app.use(express.static('.'));

// 1. Koneksi ke Database SQLite
const db = new sqlite3.Database('./alat_serbaguna.db', (err) => {
    if (err) console.error("Error membuka database:", err.message);
    else console.log("✅ Berhasil terhubung ke database SQLite.");
});

// 2. Setup Tabel (Users, Products, Cart, Transactions)
db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        seller_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        price INTEGER NOT NULL,
        image_url TEXT,
        FOREIGN KEY (seller_id) REFERENCES users(id)
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS cart (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        quantity INTEGER DEFAULT 1,
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (product_id) REFERENCES products(id)
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        buyer_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        quantity INTEGER NOT NULL,
        total_price INTEGER NOT NULL,
        status TEXT DEFAULT 'success', 
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (buyer_id) REFERENCES users(id),
        FOREIGN KEY (product_id) REFERENCES products(id)
    )`);

    // Seeding Data
    db.get("SELECT COUNT(*) as count FROM users", (err, row) => {
        if (row.count === 0) {
            console.log("🛠️ Membuat akun admin default & mengisi produk...");
            db.run("INSERT INTO users (name, email, password) VALUES ('Toko MultiTools', 'admin@multitools.com', 'admin123')", function(err) {
                if (err) return console.log(err);
                const sellerId = this.lastID;
                const stmt = db.prepare("INSERT INTO products (seller_id, name, description, price, image_url) VALUES (?, ?, ?, ?, ?)");
                
                const productsSeed = [
                    { name: "Palu Survival 12-in-1", description: "Palu baja karbon kokoh.", price: 125000, image_url: "https://images.unsplash.com/photo-1572981779307-38b8cabb2407?auto=format&fit=crop&w=400&q=80" },
                    { name: "Pisau Lipat Premium", description: "Pisau anti karat.", price: 250000, image_url: "https://images.unsplash.com/photo-1586878438183-b7337da50ea2?auto=format&fit=crop&w=400&q=80" },
                    { name: "Senter Taktis LED", description: "Senter super terang.", price: 85000, image_url: "https://images.unsplash.com/photo-1527447473722-c3132bf52ce1?auto=format&fit=crop&w=400&q=80" }
                ];

                productsSeed.forEach(p => stmt.run(sellerId, p.name, p.description, p.price, p.image_url));
                stmt.finalize();
                console.log("✅ Database siap dengan fitur Multi-User, Produk & Transaksi!");
            });
        }
    });
});

// --- API ENDPOINTS ---

app.post('/api/register', (req, res) => {
    const { name, email, password } = req.body;
    db.run("INSERT INTO users (name, email, password) VALUES (?, ?, ?)", [name, email, password], function(err) {
        if (err) return res.status(400).json({ error: "Email sudah terdaftar!" });
        res.json({ message: "Registrasi berhasil", user: { id: this.lastID, name, email } });
    });
});

app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    db.get("SELECT id, name, email FROM users WHERE email = ? AND password = ?", [email, password], (err, user) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!user) return res.status(401).json({ error: "Email atau password salah!" });
        res.json({ message: "Login sukses", token: user.id, user });
    });
});

app.get('/api/products', (req, res) => {
    const query = `SELECT p.*, u.name as seller_name FROM products p JOIN users u ON p.seller_id = u.id ORDER BY p.id DESC`;
    db.all(query, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: "success", data: rows });
    });
});

app.post('/api/products', (req, res) => {
    const { seller_id, name, description, price, image_url } = req.body;
    db.run("INSERT INTO products (seller_id, name, description, price, image_url) VALUES (?, ?, ?, ?, ?)", 
    [seller_id, name, description, price, image_url], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: "Barang berhasil dijual!", product_id: this.lastID });
    });
});

app.delete('/api/products/:id', (req, res) => {
    const { id } = req.params;
    const { seller_id } = req.body;
    db.run("DELETE FROM products WHERE id = ? AND seller_id = ?", [id, seller_id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        if (this.changes === 0) return res.status(403).json({ error: "Gagal menghapus!" });
        res.json({ message: "Produk berhasil dihapus!" });
    });
});

app.post('/api/cart', (req, res) => {
    const { user_id, product_id, quantity } = req.body;
    db.get("SELECT id, quantity FROM cart WHERE user_id = ? AND product_id = ?", [user_id, product_id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (row) {
            db.run("UPDATE cart SET quantity = ? WHERE id = ?", [row.quantity + (quantity || 1), row.id], function(err) {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ message: "Jumlah barang diperbarui!" });
            });
        } else {
            db.run("INSERT INTO cart (user_id, product_id, quantity) VALUES (?, ?, ?)", [user_id, product_id, quantity || 1], function(err) {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ message: "Barang ditambahkan ke keranjang!" });
            });
        }
    });
});

app.get('/api/cart/:userId', (req, res) => {
    const query = `SELECT c.id as cart_id, c.quantity, p.*, u.name as seller_name FROM cart c JOIN products p ON c.product_id = p.id JOIN users u ON p.seller_id = u.id WHERE c.user_id = ?`;
    db.all(query, [req.params.userId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: "success", data: rows });
    });
});

app.post('/api/checkout', (req, res) => {
    const { buyer_id, product_id, quantity, total_price } = req.body;
    db.run("INSERT INTO transactions (buyer_id, product_id, quantity, total_price, status) VALUES (?, ?, ?, ?, 'success')", 
    [buyer_id, product_id, quantity, total_price], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: "Pembelian berhasil dicatat!", transaction_id: this.lastID });
    });
});

app.get('/api/history/bought/:userId', (req, res) => {
    const query = `SELECT t.*, p.name, p.image_url, u.name as seller_name FROM transactions t JOIN products p ON t.product_id = p.id JOIN users u ON p.seller_id = u.id WHERE t.buyer_id = ? ORDER BY t.created_at DESC`;
    db.all(query, [req.params.userId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ data: rows });
    });
});

app.get('/api/history/sold/:userId', (req, res) => {
    const query = `SELECT * FROM products WHERE seller_id = ? ORDER BY id DESC`;
    db.all(query, [req.params.userId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ data: rows });
    });
});

app.listen(PORT, () => console.log(`🚀 Server Backend berjalan di http://localhost:${PORT}`));