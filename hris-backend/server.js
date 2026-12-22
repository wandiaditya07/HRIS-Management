// Memuat environment variables dari .env
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const mainRouter = require('./src/routes'); // Impor router utama
const path = require('path'); // Impor path
const { ensureReworkSchema } = require('./src/config/schemaBootstrap');

const app = express();
const PORT = process.env.PORT || 5000;

ensureReworkSchema();

// Middleware
app.use(cors()); // Mengizinkan Cross-Origin Resource Sharing
app.use(express.json({ limit: '50mb' })); // Mem-parsing body request sebagai JSON (Limit ditingkatkan untuk upload foto)
app.use(express.urlencoded({ limit: '50mb', extended: true })); // Support urlencoded body juga

// Folder statis untuk gambar/file yang diupload (Gunakan path absolute)
app.use('/uploads', (req, res, next) => {
  console.log('Serving static file request:', req.originalUrl);
  next();
}, express.static(path.join(__dirname, 'uploads')));

// Root Route
app.get('/', (req, res) => {
  res.send('Selamat Datang di HRIS API v1.0');
});

// Test Image Route
app.get('/test-image', (req, res) => {
    console.log('__dirname:', __dirname);
    const imageFileName = 'in-4-1766125553175.jpg'; // Nama file yang spesifik
    const imagePath = path.resolve(__dirname, 'uploads', 'attendance', imageFileName);
    console.log('Trying to send file:', imagePath);
    res.sendFile(imagePath, (err) => {
        if (err) {
            console.error("Test Image Error:", err);
            res.status(404).send(`File tidak ditemukan atau error: ${err.message}`);
        } else {
            console.log('Test Image Sent!');
        }
    });
});

// Menggunakan Router Utama
// Semua route akan diawali dengan /api
app.use('/api', mainRouter);

// Menjalankan Server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server berjalan di http://0.0.0.0:${PORT}`);
});