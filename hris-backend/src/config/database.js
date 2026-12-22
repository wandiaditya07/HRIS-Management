const mysql = require('mysql2/promise');
require('dotenv').config();

// Membuat connection pool
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Test koneksi
pool.getConnection()
  .then(connection => {
    console.log('Koneksi Database (MySQL) berhasil.');
    connection.release();
  })
  .catch(err => {
    console.error('Koneksi Database (MySQL) GAGAL:', err.message);
  });

// Ekspor pool agar bisa dipakai di controller
module.exports = pool;