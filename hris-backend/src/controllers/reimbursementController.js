const pool = require('../config/database');
const fs = require('fs');
const path = require('path');
const { logAudit, notifyUser } = require('../utils/auditLogger');

const saveProof = (base64String, userId) => {
  if (!base64String) return null;
  try {
    const matches = base64String.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) return null;
    const buffer = Buffer.from(matches[2], 'base64');
    const ext = matches[1] === 'application/pdf' ? 'pdf' : 'jpg';
    const filename = `reimb-${userId}-${Date.now()}.${ext}`;
    const dir = path.join(__dirname, '../../uploads/reimbursement');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, filename), buffer);
    return `/uploads/reimbursement/${filename}`;
  } catch {
    return null;
  }
};

exports.create = async (req, res) => {
  const { kategori, tanggal, nominal, keterangan, file_bukti } = req.body || {};
  const amount = Number(nominal || 0);
  if (!tanggal || !keterangan || amount <= 0) {
    return res.status(400).json({ success: false, message: 'Tanggal, nominal (> 0), dan keterangan wajib diisi.' });
  }
  const allowed = ['Medis', 'Transport', 'Operasional', 'Lainnya'];
  const cat = allowed.includes(kategori) ? kategori : 'Operasional';

  try {
    const [uRows] = await pool.execute('SELECT atasan_id, nama_lengkap FROM users WHERE id = ?', [req.user.id]);
    const atasanId = uRows[0]?.atasan_id || null;
    const filePath = saveProof(file_bukti, req.user.id);

    const [result] = await pool.execute(
      `INSERT INTO reimbursements (user_id, atasan_id, kategori, tanggal, nominal, keterangan, file_bukti)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, atasanId, cat, tanggal, amount, String(keterangan).trim(), filePath]
    );
    await notifyUser(
      atasanId,
      `Klaim Reimbursement Baru (${cat})`,
      `${uRows[0]?.nama_lengkap || 'Karyawan'} mengajukan Rp ${amount.toLocaleString('id-ID')}.`,
      'warning',
      'approval'
    );
    await logAudit(req, 'REIMBURSE_CREATE', 'reimbursement', result.insertId, `Klaim ${cat} Rp ${amount.toLocaleString('id-ID')}`);
    res.status(201).json({ success: true, message: 'Klaim reimbursement berhasil diajukan.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Gagal mengajukan reimbursement.' });
  }
};

exports.getMine = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT r.*, COALESCE(a.nama_lengkap, 'Admin') AS atasan_name
       FROM reimbursements r LEFT JOIN users a ON r.atasan_id = a.id
       WHERE r.user_id = ? ORDER BY r.id DESC`,
      [req.user.id]
    );
    res.status(200).json({ success: true, data: rows });
  } catch {
    res.status(500).json({ success: false });
  }
};

exports.getForApproval = async (req, res) => {
  if (req.user.role === 'Officer') {
    return res.status(403).json({ success: false, message: 'Akses ditolak.' });
  }
  try {
    let sql = `SELECT r.*, u.nama_lengkap AS karyawan_name, u.nik AS karyawan_nik, rl.name AS karyawan_role
               FROM reimbursements r
               JOIN users u ON r.user_id = u.id
               JOIN roles rl ON u.role_id = rl.id
               WHERE r.status_approval = 'Pending'`;
    const params = [];
    if (req.user.role !== 'Admin') {
      sql += ' AND r.atasan_id = ?';
      params.push(req.user.id);
    }
    sql += ' ORDER BY r.id DESC';
    const [rows] = await pool.execute(sql, params);
    res.status(200).json({ success: true, data: rows });
  } catch {
    res.status(500).json({ success: false });
  }
};

exports.approve = async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM reimbursements WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Klaim tidak ditemukan.' });
    const item = rows[0];
    if (req.user.role !== 'Admin' && item.atasan_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Tidak berwenang menyetujui klaim ini.' });
    }
    if (item.status_approval !== 'Pending') {
      return res.status(409).json({ success: false, message: `Klaim sudah berstatus ${item.status_approval}.` });
    }
    await pool.execute(
      `UPDATE reimbursements SET status_approval = 'Approved', approved_by_id = ?, alasan_rejection = NULL WHERE id = ?`,
      [req.user.id, req.params.id]
    );
    await notifyUser(
      item.user_id,
      'Reimbursement Disetujui',
      `Klaim ${item.kategori} sebesar Rp ${Number(item.nominal).toLocaleString('id-ID')} disetujui.`,
      'success',
      'pengajuan'
    );
    await logAudit(req, 'REIMBURSE_APPROVE', 'reimbursement', item.id, `Setujui klaim ${item.kategori} Rp ${Number(item.nominal).toLocaleString('id-ID')}`);
    res.status(200).json({ success: true, message: 'Klaim disetujui.' });
  } catch {
    res.status(500).json({ success: false });
  }
};

exports.reject = async (req, res) => {
  const reason = String(req.body?.alasan_rejection || 'Ditolak atasan').trim();
  try {
    const [rows] = await pool.execute('SELECT * FROM reimbursements WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Klaim tidak ditemukan.' });
    const item = rows[0];
    if (req.user.role !== 'Admin' && item.atasan_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Tidak berwenang menolak klaim ini.' });
    }
    if (item.status_approval !== 'Pending') {
      return res.status(409).json({ success: false, message: `Klaim sudah berstatus ${item.status_approval}.` });
    }
    await pool.execute(
      `UPDATE reimbursements SET status_approval = 'Rejected', approved_by_id = ?, alasan_rejection = ? WHERE id = ?`,
      [req.user.id, reason, req.params.id]
    );
    await notifyUser(
      item.user_id,
      'Reimbursement Ditolak',
      `Klaim ${item.kategori} ditolak: ${reason}`,
      'danger',
      'pengajuan'
    );
    await logAudit(req, 'REIMBURSE_REJECT', 'reimbursement', item.id, `Tolak klaim ${item.kategori}: ${reason}`);
    res.status(200).json({ success: true, message: 'Klaim ditolak.' });
  } catch {
    res.status(500).json({ success: false });
  }
};

exports.cancel = async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM reimbursements WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Klaim tidak ditemukan.' });
    const item = rows[0];
    if (item.user_id !== req.user.id && req.user.role !== 'Admin') {
      return res.status(403).json({ success: false, message: 'Tidak berwenang membatalkan klaim ini.' });
    }
    if (item.status_approval !== 'Pending') {
      return res.status(409).json({ success: false, message: 'Hanya klaim Pending yang dapat dibatalkan.' });
    }
    await pool.execute('DELETE FROM reimbursements WHERE id = ?', [req.params.id]);
    res.status(200).json({ success: true, message: 'Klaim dibatalkan.' });
  } catch {
    res.status(500).json({ success: false });
  }
};
