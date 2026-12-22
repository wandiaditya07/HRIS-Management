const jwt = require('jsonwebtoken');
const pool = require('../config/database');
const { parsePermissions } = require('../config/permissions');

// Middleware untuk memverifikasi token JWT dan melindungi route
exports.protect = async (req, res, next) => {
    let token;
    
    // Debugging Token
    // console.log('Auth Middleware Check:', { header: req.headers.authorization, query: req.query.token }); 
  
    // 1. Cek token hanya dari header Authorization (Bearer Token)
    // Jangan menerima token dari URL query string agar tidak bocor ke log/history browser.
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer')
    ) {
      token = req.headers.authorization.split(' ')[1];
    }
  
    // 3. Jika tidak ada token sama sekali
    if (!token) {
      return res.status(401).json({ 
        success: false, 
        message: 'Akses ditolak. Tidak ada token.' 
      });
    }
  
    try {
      // 4. Verifikasi token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      let connection;
      try {
        connection = await pool.getConnection();
        // 5. Cari user berdasarkan ID dari token (JANGAN ambil password)
        const sql = `
          SELECT u.id, u.email, r.name AS role, r.permissions_json, u.nama_lengkap
          FROM users u
          JOIN roles r ON u.role_id = r.id
          WHERE u.id = ?
        `;
        const [rows] = await connection.execute(sql, [decoded.id]);
        
        if (rows.length === 0) {
          return res.status(401).json({ success: false, message: 'User tidak ditemukan' });
        }
        
        // 6. Simpan user + permissions array ke objek request
        const row = rows[0];
        req.user = {
          id: row.id,
          email: row.email,
          role: row.role,
          nama_lengkap: row.nama_lengkap,
          permissions: parsePermissions(row.permissions_json, row.role),
        };
        next(); // Lanjutkan ke middleware/handler berikutnya
      } finally {
        if (connection) connection.release();
      }
  
    } catch (error) {
      // 7. Jika verifikasi token gagal (expired, invalid, dll)
      console.error('Token verification error:', error);
      return res.status(401).json({ success: false, message: 'Token tidak valid atau kadaluarsa.' });
    }
  };
  
// Middleware 2: Cek apakah user adalah 'Admin'
exports.isAdmin = (req, res, next) => {
  if (req.user && req.user.role === 'Admin') {
    next();
  } else {
    return res.status(403).json({ 
      success: false, 
      message: 'Akses ditolak. Fitur ini hanya untuk Admin.' 
    });
  }
};

// Middleware 3: Cek apakah user adalah 'Officer'
exports.isOfficer = (req, res, next) => {
  if (req.user && req.user.role === 'Officer') {
    next();
  } else {
    return res.status(403).json({ 
      success: false, 
      message: 'Akses ditolak. Fitur ini hanya untuk Officer.' 
    });
  }
};

// Middleware 4: Cek apakah user adalah 'Manager'
exports.isManager = (req, res, next) => {
  if (req.user && req.user.role === 'Manager') {
    next();
  } else {
    return res.status(403).json({ 
      success: false, 
      message: 'Akses ditolak. Fitur ini hanya untuk Manager.' 
    });
  }
};

// Middleware 5: Cek apakah user adalah 'Direktur'
exports.isDirektur = (req, res, next) => {
  if (req.user && req.user.role === 'Direktur') {
    next();
  } else {
    return res.status(403).json({ 
      success: false, 
      message: 'Akses ditolak. Fitur ini hanya untuk Direktur.' 
    });
  }
};

// Dynamic RBAC middleware: mengizinkan Admin atau role mana pun yang memiliki permission tertentu
exports.requirePermission = (permKey) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Belum terautentikasi.' });
  }
  if (req.user.role === 'Admin' || (Array.isArray(req.user.permissions) && req.user.permissions.includes(permKey))) {
    return next();
  }
  return res.status(403).json({
    success: false,
    message: `Akses ditolak. Diperlukan hak akses: ${permKey}.`
  });
};