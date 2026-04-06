const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

// Serve static files (HTML, CSS, JS)
app.use(express.static('.'));

// 1. Koneksi ke Database SQLite
const db = new sqlite3.Database('./alat_serbaguna.db', (err) => {
    if (err) console.error("Error membuka database:", err.message);
    else console.log("✅ Berhasil terhubung ke database SQLite.");
});

// 2. Setup Tabel (Users & Products)
db.serialize(() => {
    // Tabel Pengguna
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL
    )`);

    // Tabel Produk (Ditambah seller_id)
    db.run(`CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        seller_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        price INTEGER NOT NULL,
        image_url TEXT,
        FOREIGN KEY (seller_id) REFERENCES users(id)
    )`);

    // Cek dan isi data awal (Seeding)
    db.get("SELECT COUNT(*) as count FROM users", (err, row) => {
        if (row.count === 0) {
            console.log("🛠️ Membuat akun admin default & mengisi 16 produk...");
            
            // Buat 1 User Default (Penjual Pertama)
            db.run("INSERT INTO users (name, email, password) VALUES ('Toko MultiTools', 'admin@multitools.com', 'admin123')", function(err) {
                if (err) return console.log(err);
                const sellerId = this.lastID;

                // Masukkan 16 Produk dan kaitkan ke penjual pertama
                const stmt = db.prepare("INSERT INTO products (seller_id, name, description, price, image_url) VALUES (?, ?, ?, ?, ?)");
                
                const productsSeed = [
                    { name: "Palu Survival 12-in-1", description: "Palu baja karbon kokoh yang terintegrasi dengan tang, pisau, obeng, dan gergaji mini.", price: 125000, image_url: "https://images.unsplash.com/photo-1572981779307-38b8cabb2407?auto=format&fit=crop&w=400&q=80" },
                    { name: "Pisau Lipat Swiss Army Premium", description: "Pisau lipat multifungsi anti karat dengan belasan fungsi ringkas.", price: 250000, image_url: "https://images.unsplash.com/photo-1586878438183-b7337da50ea2?auto=format&fit=crop&w=400&q=80" },
                    { name: "Senter Taktis LED + Powerbank", description: "Senter super terang anti air yang bisa charge HP dan dilengkapi pemecah kaca.", price: 85000, image_url: "https://images.unsplash.com/photo-1527447473722-c3132bf52ce1?auto=format&fit=crop&w=400&q=80" },
                    { name: "Obeng Presisi Set 45 Pcs", description: "Set obeng magnetik super lengkap untuk membongkar HP, laptop, kacamata.", price: 95000, image_url: "https://images.unsplash.com/photo-1530124566582-a618bc2615dc?auto=format&fit=crop&w=400&q=80" },
                    { name: "Sekop Lipat Military Grade", description: "Sekop kemah ringan berbahan carbon steel. Bisa dilipat.", price: 110000, image_url: "https://images.unsplash.com/photo-1580211142510-44ec7827e852?auto=format&fit=crop&w=400&q=80" },
                    { name: "Tang Crimping Multifungsi", description: "Tang baja murni untuk mengupas kabel, memotong kawat, dan menjepit plat.", price: 65000, image_url: "https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=400&q=80" },
                    { name: "Kartu Survival 18-in-1", description: "Alat serbaguna sebesar kartu kredit yang muat di dompet.", price: 35000, image_url: "https://images.unsplash.com/photo-1622322384725-789bfbc3cb35?auto=format&fit=crop&w=400&q=80" },
                    { name: "Gelang Paracord 5-in-1", description: "Gelang survival berbahan tali parasut kuat, dilengkapi peluit darurat.", price: 45000, image_url: "https://images.unsplash.com/photo-1534281313361-b54131de5d09?auto=format&fit=crop&w=400&q=80" },
                    { name: "Kapak Taktis Tomahawk", description: "Kapak multifungsi berbahan stainless steel tebal, gagang anti slip.", price: 185000, image_url: "https://images.unsplash.com/photo-1589578663803-0edbf2fae9ed?auto=format&fit=crop&w=400&q=80" },
                    { name: "Gantungan Kunci Carabiner", description: "Carabiner tangguh yang memiliki mata pisau kecil bersembunyi.", price: 55000, image_url: "https://images.unsplash.com/photo-1521405924368-64c5b828f0f7?auto=format&fit=crop&w=400&q=80" },
                    { name: "Gergaji Kawat Baja", description: "Gergaji darurat berbentuk kawat tipis yang fleksibel.", price: 25000, image_url: "https://images.unsplash.com/photo-1586878361730-1c3905cfd2d7?auto=format&fit=crop&w=400&q=80" },
                    { name: "Pena Taktis Pemecah Kaca", description: "Pulpen solid berbahan tungsten steel yang ujungnya berfungsi ganda.", price: 75000, image_url: "https://images.unsplash.com/photo-1590740925298-500e5db7d298?auto=format&fit=crop&w=400&q=80" },
                    { name: "Senter Kepala Sensor", description: "Headlamp LED super terang dengan sensor gerak, tahan air.", price: 120000, image_url: "https://images.unsplash.com/photo-1533618170940-023a31c51010?auto=format&fit=crop&w=400&q=80" },
                    { name: "Penggaris Siku Lipat", description: "Penggaris ukur sudut yang bisa dilipat jadi berbagai bentuk.", price: 55000, image_url: "https://images.unsplash.com/photo-1540104539488-92a51bbc0410?auto=format&fit=crop&w=400&q=80" },
                    { name: "Tang Kombinasi Cr-V", description: "Alat bengkel esensial berbahan Cr-V yang tahan karat.", price: 80000, image_url: "https://images.unsplash.com/photo-1581244277943-fe4a9c777189?auto=format&fit=crop&w=400&q=80" },
                    { name: "Kunci Pas Universal", description: "Satu kunci pas yang mencengkeram semua jenis mur dan baut (9-32mm).", price: 105000, image_url: "https://images.unsplash.com/photo-1530124566582-a618bc2615dc?auto=format&fit=crop&w=400&q=80" }
                ];

                productsSeed.forEach(p => stmt.run(sellerId, p.name, p.description, p.price, p.image_url));
                stmt.finalize();
                console.log("✅ Database siap dengan fitur Multi-User & Produk!");
            });
        }
    });
});

// --- API ENDPOINTS ---

// API Registrasi User Baru
app.post('/api/register', (req, res) => {
    const { name, email, password } = req.body;
    db.run("INSERT INTO users (name, email, password) VALUES (?, ?, ?)", [name, email, password], function(err) {
        if (err) return res.status(400).json({ error: "Email sudah terdaftar!" });
        res.json({ message: "Registrasi berhasil", user: { id: this.lastID, name, email } });
    });
});

// API Login
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    db.get("SELECT id, name, email FROM users WHERE email = ? AND password = ?", [email, password], (err, user) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!user) return res.status(401).json({ error: "Email atau password salah!" });
        res.json({ message: "Login sukses", token: user.id, user }); // Token sederhana pakai ID
    });
});

// API Ambil Semua Produk (Join dengan nama penjual)
app.get('/api/products', (req, res) => {
    const query = `
        SELECT p.*, u.name as seller_name 
        FROM products p 
        JOIN users u ON p.seller_id = u.id 
        ORDER BY p.id DESC
    `;
    db.all(query, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: "success", data: rows });
    });
});

// API Tambah Produk Baru (Jual Barang)
app.post('/api/products', (req, res) => {
    const { seller_id, name, description, price, image_url } = req.body;
    db.run("INSERT INTO products (seller_id, name, description, price, image_url) VALUES (?, ?, ?, ?, ?)", 
    [seller_id, name, description, price, image_url], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: "Barang berhasil dijual!", product_id: this.lastID });
    });
});

app.listen(PORT, () => console.log(`🚀 Server Backend berjalan di http://localhost:${PORT}`));