const pool = require('../config/database');
const fs = require('fs');
const path = require('path');
const { formatLocalDate } = require('../utils/workdayCalc');
const { logAudit, notifyUser } = require('../utils/auditLogger');

// Pakai tanggal lokal server (WIB) agar sinkron dengan CURDATE() di dashboardController
const getTodayDate = () => formatLocalDate(new Date());

const saveBase64Image = (base64String, userId, prefix) => {
  if (!base64String) return null;

  try {
    let pureBase64 = base64String;
    if (base64String.includes(',')) {
      const parts = base64String.split(',');
      pureBase64 = parts[parts.length - 1];
    }
    pureBase64 = pureBase64.replace(/\s/g, '');
    const buffer = Buffer.from(pureBase64, 'base64');

    if (buffer.length < 500) {
      console.error('[ERROR] Buffer too small, likely invalid data.');
      return null;
    }

    const filename = `${prefix}-${userId}-${Date.now()}.jpg`;
    const uploadDir = path.resolve(__dirname, '../../uploads/attendance');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    fs.writeFileSync(path.join(uploadDir, filename), buffer);
    return `/uploads/attendance/${filename}`;
  } catch (err) {
    console.error('[CRITICAL ERROR] saveBase64Image:', err.message);
    return null;
  }
};

exports.clockIn = async (req, res) => {
  const userId = req.user.id;
  const { latitude, longitude, tipe_absensi, selfie_url } = req.body;
  if (latitude === undefined || longitude === undefined || !tipe_absensi) {
    return res.status(400).json({ success: false, message: 'Data tidak lengkap' });
  }

  const statusApproval = tipe_absensi === 'On-Site' ? 'Approved' : 'Pending';
  const clockInLocation = `${latitude},${longitude}`;
  const clockInTime = new Date();
  const today = getTodayDate();

  let connection;
  try {
    connection = await pool.getConnection();
    const [existing] = await connection.execute(
      `SELECT id FROM attendances WHERE user_id = ? AND DATE(clock_in) = ?`,
      [userId, today]
    );
    if (existing.length > 0) {
      return res.status(400).json({ success: false, message: 'Sudah absen hari ini' });
    }

    const savedPhotoPath = saveBase64Image(selfie_url, userId, 'in');
    const insertSql = `INSERT INTO attendances (user_id, clock_in, clock_in_location, selfie_clock_in_url, tipe_absensi, status_approval) VALUES (?, ?, ?, ?, ?, ?)`;
    await connection.execute(insertSql, [userId, clockInTime, clockInLocation, savedPhotoPath, tipe_absensi, statusApproval]);
    res.status(201).json({ success: true, message: 'Clock-in berhasil' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  } finally {
    if (connection) connection.release();
  }
};

exports.clockOut = async (req, res) => {
  const userId = req.user.id;
  const { latitude, longitude, selfie_url } = req.body;
  const clockOutLocation = `${latitude ?? 0},${longitude ?? 0}`;
  const clockOutTime = new Date();
  const today = getTodayDate();
  let connection;
  try {
    connection = await pool.getConnection();
    const [rows] = await connection.execute(
      `SELECT id FROM attendances WHERE user_id = ? AND DATE(clock_in) = ? AND clock_out IS NULL`,
      [userId, today]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Belum clock-in hari ini' });
    }

    const savedPhotoPath = saveBase64Image(selfie_url, userId, 'out');
    await connection.execute(
      `UPDATE attendances SET clock_out = ?, clock_out_location = ?, selfie_clock_out_url = ? WHERE id = ?`,
      [clockOutTime, clockOutLocation, savedPhotoPath, rows[0].id]
    );
    res.status(200).json({ success: true, message: 'Clock-out berhasil' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Gagal clock-out' });
  } finally {
    if (connection) connection.release();
  }
};

exports.getMyHistory = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT id, clock_in, clock_out, tipe_absensi, status_approval, alasan_rejection
       FROM attendances WHERE user_id = ? ORDER BY clock_in DESC LIMIT 50`,
      [req.user.id]
    );
    res.status(200).json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false });
  }
};

exports.getTodayStatus = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT clock_in, clock_out, tipe_absensi, status_approval, alasan_rejection
       FROM attendances WHERE user_id = ? AND DATE(clock_in) = ?`,
      [req.user.id, getTodayDate()]
    );
    if (rows.length === 0) {
      return res.status(200).json({ success: true, data: { status: 'Belum Absen' } });
    }
    const att = rows[0];
    // Sinkron dengan EmployeeDashboardScreen & AttendanceScreen: 'Sudah Absen Masuk' / 'Sudah Pulang'
    res.status(200).json({
      success: true,
      data: {
        status: att.clock_out ? 'Sudah Pulang' : 'Sudah Absen Masuk',
        clockIn: att.clock_in,
        clockOut: att.clock_out,
        tipe: att.tipe_absensi,
        status_approval: att.status_approval,
        alasan_rejection: att.alasan_rejection || null,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false });
  }
};

exports.getAttendanceForApproval = async (req, res) => {
  if (req.user.role === 'Officer') {
    return res.status(403).json({ success: false, message: 'Akses ditolak. Fitur approval hanya untuk atasan/Admin.' });
  }
  try {
    let sql = `SELECT a.*, u.nama_lengkap AS karyawan_name, u.nik AS karyawan_nik, r.name AS karyawan_role
               FROM attendances a
               JOIN users u ON a.user_id = u.id
               JOIN roles r ON u.role_id = r.id
               WHERE a.status_approval = 'Pending'`;
    const params = [];
    if (req.user.role !== 'Admin') {
      sql += ` AND u.atasan_id = ?`;
      params.push(req.user.id);
    }
    sql += ` ORDER BY a.clock_in DESC`;
    const [rows] = await pool.execute(sql, params);
    res.status(200).json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false });
  }
};

exports.approveAttendance = async (req, res) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const [rows] = await connection.execute(
      `SELECT a.id, a.user_id, a.status_approval, u.atasan_id
       FROM attendances a
       JOIN users u ON a.user_id = u.id
       WHERE a.id = ?`,
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Data absensi tidak ditemukan.' });
    }
    const target = rows[0];
    if (req.user.role !== 'Admin' && target.atasan_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Anda tidak berwenang menyetujui absensi ini.' });
    }
    if (target.status_approval !== 'Pending') {
      return res.status(409).json({ success: false, message: `Absensi sudah berstatus ${target.status_approval}.` });
    }

    await connection.execute(
      "UPDATE attendances SET status_approval = 'Approved', approval_by_id = ?, alasan_rejection = NULL WHERE id = ?",
      [req.user.id, req.params.id]
    );
    await logAudit(req, 'ATTENDANCE_APPROVE', 'attendance', target.id, `Setujui absensi #${target.id}`);
    await notifyUser(target.user_id, 'Absensi Disetujui', 'Absensi luar kantor Anda telah disetujui.', 'success', 'home');
    res.status(200).json({ success: true, message: 'Absensi disetujui.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Gagal menyetujui absensi.' });
  } finally {
    if (connection) connection.release();
  }
};

exports.rejectAttendance = async (req, res) => {
  const alasanRejection = String(req.body?.alasan_rejection || 'Ditolak atasan').trim();
  let connection;
  try {
    connection = await pool.getConnection();
    const [rows] = await connection.execute(
      `SELECT a.id, a.user_id, a.status_approval, u.atasan_id
       FROM attendances a
       JOIN users u ON a.user_id = u.id
       WHERE a.id = ?`,
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Data absensi tidak ditemukan.' });
    }
    const target = rows[0];
    if (req.user.role !== 'Admin' && target.atasan_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Anda tidak berwenang menolak absensi ini.' });
    }
    if (target.status_approval !== 'Pending') {
      return res.status(409).json({ success: false, message: `Absensi sudah berstatus ${target.status_approval}.` });
    }

    await connection.execute(
      "UPDATE attendances SET status_approval = 'Rejected', approval_by_id = ?, alasan_rejection = ? WHERE id = ?",
      [req.user.id, alasanRejection, req.params.id]
    );
    await logAudit(req, 'ATTENDANCE_REJECT', 'attendance', target.id, `Tolak absensi #${target.id}: ${alasanRejection}`);
    await notifyUser(target.user_id, 'Absensi Ditolak', `Absensi ditolak: ${alasanRejection}`, 'danger', 'home');
    res.status(200).json({ success: true, message: 'Absensi ditolak.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Gagal menolak absensi.' });
  } finally {
    if (connection) connection.release();
  }
};

exports.deleteAttendance = async (req, res) => {
  try {
    await pool.execute('DELETE FROM attendances WHERE id = ?', [req.params.id]);
    res.status(200).json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false });
  }
};

exports.manualInput = async (req, res) => {
  const { user_id, date, status } = req.body;
  try {
    await pool.execute(
      `INSERT INTO attendances (user_id, clock_in, tipe_absensi, status_approval, clock_in_location, approval_by_id) VALUES (?, ?, ?, 'Approved', 'Manual Input', ?)`,
      [user_id, `${date} 08:00:00`, status, req.user.id]
    );
    res.status(201).json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false });
  }
};
