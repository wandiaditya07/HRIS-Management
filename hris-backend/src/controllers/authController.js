const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const pool = require('../config/database');
const { logAudit } = require('../utils/auditLogger');
const { parsePermissions } = require('../config/permissions');

// Lightweight in-memory brute-force protection: max 10 gagal / 15 menit per IP+email
const loginAttempts = new Map();
const MAX_ATTEMPTS = 10;
const WINDOW_MS = 15 * 60 * 1000;

const getAttemptKey = (req, email) => `${req.ip || 'unknown'}|${String(email || '').toLowerCase()}`;
const checkRateLimit = (key) => {
  const entry = loginAttempts.get(key);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    loginAttempts.delete(key);
    return false;
  }
  return entry.count >= MAX_ATTEMPTS;
};
const recordFailure = (key) => {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
};

const generateToken = (id, email, role) => {
  return jwt.sign(
    { id, email, role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN }
  );
};

exports.loginUser = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email dan password tidak boleh kosong' });
  }

  const rateKey = getAttemptKey(req, email);
  if (checkRateLimit(rateKey)) {
    return res.status(429).json({
      success: false,
      message: 'Terlalu banyak percobaan login gagal. Coba lagi dalam 15 menit.'
    });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    const sql = `SELECT users.*, roles.name AS role_name, roles.permissions_json FROM users JOIN roles ON users.role_id = roles.id WHERE users.email = ?`;
    const [rows] = await connection.execute(sql, [email]);

    if (rows.length === 0) {
      recordFailure(rateKey);
      return res.status(401).json({ success: false, message: 'Email atau password salah' });
    }

    const user = rows[0];
    if (user.is_active === 0) {
      return res.status(403).json({
        success: false,
        message: 'Akun Anda telah dinonaktifkan / resign. Hubungi Admin HR.'
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      recordFailure(rateKey);
      await logAudit(req, 'LOGIN_FAILED', 'auth', user.id, `Login gagal untuk ${user.email}`, { actor_name: user.nama_lengkap, actor_role: user.role_name });
      return res.status(401).json({ success: false, message: 'Email atau password salah' });
    }

    loginAttempts.delete(rateKey);
    const token = generateToken(user.id, user.email, user.role_name);
    delete user.password;
    await logAudit(
      { ...req, user: { id: user.id, nama_lengkap: user.nama_lengkap, role: user.role_name } },
      'LOGIN_SUCCESS',
      'auth',
      user.id,
      `${user.nama_lengkap} (${user.role_name}) masuk ke sistem`
    );

    res.status(200).json({
      success: true,
      message: `Login berhasil. Selamat datang, ${user.nama_lengkap}`,
      token: token,
      user: {
        id: user.id,
        nama_lengkap: user.nama_lengkap,
        email: user.email,
        role: user.role_name, // Mapping role
        jabatan: user.jabatan,
        atasan_id: user.atasan_id,
        permissions: parsePermissions(user.permissions_json, user.role_name)
      }
    });
  } catch (error) {
    console.error('Error saat login:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan pada server' });
  } finally {
    if (connection) connection.release();
  }
};

exports.getMe = async (req, res) => {
  const userId = req.user.id;
  let connection;
  try {
    connection = await pool.getConnection();
    const sql = `
      SELECT 
        u.id, u.email, u.nik, u.nama_lengkap, u.tanggal_masuk_kerja, 
        u.status_karyawan, u.akhir_kontrak, u.jenis_kelamin, 
        u.jabatan, u.pendidikan, u.asal_sekolah, u.agama, 
        u.tempat_lahir, u.tanggal_lahir, u.status_pernikahan, 
        u.no_ktp, u.alamat_ktp, u.alamat_domisi, u.no_telp, 
        u.no_telp_darurat, u.nama_bank, u.no_rekening, u.sisa_cuti,
        r.gaji_pokok,
        r.name AS role_name,
        r.permissions_json,
        d.name AS department_name,
        a.nama_lengkap AS atasan_name
      FROM users u
      LEFT JOIN roles r ON u.role_id = r.id
      LEFT JOIN departments d ON u.department_id = d.id
      LEFT JOIN users a ON u.atasan_id = a.id
      WHERE u.id = ?
    `;
    const [rows] = await connection.execute(sql, [userId]);

    if (rows.length === 0) return res.status(404).json({ success: false, message: 'User tidak ditemukan' });
    
    const user = rows[0];
    
    // MAPPING KONSISTEN DI SINI
    const userResponse = {
        ...user,
        role: user.role_name,
        permissions: parsePermissions(user.permissions_json, user.role_name)
    };
    delete userResponse.permissions_json;

    res.status(200).json({
      success: true,
      user: userResponse
    });

  } catch (error) {
    console.error('Error saat getMe:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan pada server' });
  } finally {
    if (connection) connection.release();
  }
};

exports.changePassword = async (req, res) => {
  const userId = req.user.id;
  const { currentPassword, newPassword } = req.body || {};

  if (!currentPassword || !newPassword) {
    return res.status(400).json({
      success: false,
      message: 'Password lama dan password baru wajib diisi.'
    });
  }
  if (String(newPassword).length < 6) {
    return res.status(400).json({
      success: false,
      message: 'Password baru minimal 6 karakter.'
    });
  }
  if (currentPassword === newPassword) {
    return res.status(400).json({
      success: false,
      message: 'Password baru harus berbeda dari password lama.'
    });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    const [rows] = await connection.execute('SELECT id, password FROM users WHERE id = ?', [userId]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User tidak ditemukan.' });
    }

    const isMatch = await bcrypt.compare(currentPassword, rows[0].password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Password lama tidak sesuai.' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashed = await bcrypt.hash(newPassword, salt);
    await connection.execute('UPDATE users SET password = ? WHERE id = ?', [hashed, userId]);
    await logAudit(req, 'PASSWORD_CHANGE', 'auth', userId, `${req.user.nama_lengkap} mengganti password akun`);

    res.status(200).json({
      success: true,
      message: 'Password berhasil diperbarui.'
    });
  } catch (error) {
    console.error('Error saat changePassword:', error);
    res.status(500).json({ success: false, message: 'Gagal memperbarui password.' });
  } finally {
    if (connection) connection.release();
  }
};

exports.updateMyContact = async (req, res) => {
  const { no_telp, no_telp_darurat, alamat_domisi } = req.body || {};
  try {
    await pool.execute(
      `UPDATE users SET no_telp = ?, no_telp_darurat = ?, alamat_domisi = ? WHERE id = ?`,
      [no_telp || '', no_telp_darurat || '', alamat_domisi || '', req.user.id]
    );
    await logAudit(req, 'PROFILE_CONTACT_UPDATE', 'user', req.user.id, `${req.user.nama_lengkap} memperbarui kontak pribadi`);
    res.status(200).json({ success: true, message: 'Data kontak berhasil diperbarui.' });
  } catch {
    res.status(500).json({ success: false, message: 'Gagal memperbarui kontak.' });
  }
};

exports.exportMyData = async (req, res) => {
  try {
    const [uRows] = await pool.execute(
      `SELECT id, email, nik, nama_lengkap, jabatan, status_karyawan, tanggal_masuk_kerja, no_telp, alamat_domisi, nama_bank, no_rekening, sisa_cuti FROM users WHERE id = ?`,
      [req.user.id]
    );
    const [att] = await pool.execute(`SELECT clock_in, clock_out, tipe_absensi, status_approval FROM attendances WHERE user_id = ? ORDER BY clock_in DESC LIMIT 200`, [req.user.id]);
    const [pen] = await pool.execute(`SELECT tipe_pengajuan, tanggal_mulai, tanggal_selesai, status_approval, keterangan FROM pengajuan WHERE user_id = ? ORDER BY created_at DESC LIMIT 200`, [req.user.id]);
    const [kpi] = await pool.execute(`SELECT month, year, total_score, grade, incentive_amount, status FROM kpi_evaluations WHERE user_id = ? ORDER BY year DESC, month DESC`, [req.user.id]);
    await logAudit(req, 'DATA_EXPORT_SELF', 'user', req.user.id, `${req.user.nama_lengkap} mengunduh arsip data pribadi (UU PDP)`);
    res.status(200).json({
      success: true,
      exported_at: new Date().toISOString(),
      profile: uRows[0] || null,
      attendances: att,
      pengajuan: pen,
      kpi_evaluations: kpi,
    });
  } catch {
    res.status(500).json({ success: false, message: 'Gagal mengekspor data pribadi.' });
  }
};
