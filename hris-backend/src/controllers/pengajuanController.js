const pool = require('../config/database');
const fs = require('fs');
const path = require('path');
const { getHolidayMap, countWorkdaysBetween } = require('../utils/workdayCalc');
const { logAudit, notifyUser } = require('../utils/auditLogger');
const { parsePermissions } = require('../config/permissions');

const isEligibleApproverRow = (row) => {
  if (!row) return false;
  // Admin tidak bisa ditargetkan sebagai approver (Admin murni Full Override di belakang layar)
  if (row.role_name === 'Admin') return false;
  if (row.role_name === 'Manager' || row.role_name === 'Direktur') return true;
  return parsePermissions(row.permissions_json, row.role_name).includes('approvals.view');
};

exports.getApprovers = async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT u.id, u.nama_lengkap, u.jabatan, r.name AS role_name, r.permissions_json, d.name AS department_name
      FROM users u
      JOIN roles r ON u.role_id = r.id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE u.is_active = 1 AND u.id != ? AND r.name != 'Admin'
      ORDER BY FIELD(r.name, 'Manager', 'Direktur'), u.nama_lengkap ASC
    `, [req.user.id]);

    const approvers = rows
      .filter(isEligibleApproverRow)
      .map((r) => ({
        id: r.id,
        nama_lengkap: r.nama_lengkap,
        jabatan: r.jabatan,
        role_name: r.role_name,
        department_name: r.department_name || '',
      }));

    res.status(200).json({ success: true, data: approvers });
  } catch (err) {
    console.error('[PENGAJUAN] getApprovers error:', err);
    res.status(500).json({ success: false, message: 'Gagal memuat kandidat approver.' });
  }
};

const saveBase64File = (base64String, userId) => {
  if (!base64String) return null;
  try {
    const matches = base64String.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) return null;
    const buffer = Buffer.from(matches[2], 'base64');
    let ext = 'jpg';
    if (matches[1] === 'application/pdf') ext = 'pdf';
    const filename = `doc-${userId}-${Date.now()}.${ext}`;
    const uploadDir = path.join(__dirname, '../../uploads/pengajuan');
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    fs.writeFileSync(path.join(uploadDir, filename), buffer);
    return `/uploads/pengajuan/${filename}`;
  } catch (err) {
    return null;
  }
};

exports.createPengajuan = async (req, res) => {
  const userId = req.user.id;
  const { tipe_pengajuan, tanggal_mulai, tanggal_selesai, keterangan, jam_mulai, jam_selesai, file_lampiran, atasan_id: requestedApproverId } = req.body;
  if (!tipe_pengajuan || !tanggal_mulai || !tanggal_selesai || !keterangan) {
    return res.status(400).json({ success: false, message: 'Data wajib diisi' });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [userRows] = await connection.execute('SELECT atasan_id, sisa_cuti FROM users WHERE id = ?', [userId]);
    if (userRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'User tidak ditemukan' });
    }

    let atasanId = null;
    if (requestedApproverId) {
      if (Number(requestedApproverId) === userId) {
        await connection.rollback();
        return res.status(400).json({ success: false, message: 'Tidak dapat memilih diri sendiri sebagai approver.' });
      }
      const [cand] = await connection.execute(
        `SELECT u.id, r.name AS role_name, r.permissions_json
         FROM users u JOIN roles r ON u.role_id = r.id
         WHERE u.id = ? AND u.is_active = 1`,
        [Number(requestedApproverId)]
      );
      if (cand.length > 0 && isEligibleApproverRow(cand[0])) {
        atasanId = cand[0].id;
      } else {
        await connection.rollback();
        return res.status(400).json({ success: false, message: 'Approver harus berupa Manager / Direktur (bukan Admin, Officer, atau diri sendiri).' });
      }
    } else if (userRows[0].atasan_id) {
      // Gunakan atasan default jika masih valid, atau fallback null (antrean Admin Override)
      const [defRow] = await connection.execute(
        `SELECT u.id, r.name AS role_name, r.permissions_json
         FROM users u JOIN roles r ON u.role_id = r.id
         WHERE u.id = ? AND u.is_active = 1`,
        [userRows[0].atasan_id]
      );
      atasanId = defRow.length > 0 && isEligibleApproverRow(defRow[0]) ? defRow[0].id : null;
    }

    const currentSisaCuti = Number(userRows[0].sisa_cuti || 0);
    // Untuk Direktur tanpa kandidat lain, atasanId boleh null -> otomatis ditangani oleh Admin Override
    if (!atasanId && req.user.role !== 'Direktur') {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'Pilih kandidat approver (Manager / Direktur) terlebih dahulu.' });
    }

    const savedFilePath = saveBase64File(file_lampiran, userId);

    // Hitung hari kerja otomatis — HANYA 'Cuti' (Tahunan) yang memotong kuota sisa_cuti.
    // 'Cuti Khusus' (menikah, duka, melahirkan, dll.) sesuai UU Ketenagakerjaan TIDAK memotong cuti tahunan.
    if (tipe_pengajuan === 'Cuti') {
      const holidayMap = await getHolidayMap(connection);
      const totalWorkdays = countWorkdaysBetween(tanggal_mulai, tanggal_selesai, holidayMap);

      if (totalWorkdays > 0) {
        if (currentSisaCuti < totalWorkdays) {
          await connection.rollback();
          return res.status(400).json({
            success: false,
            message: `Sisa cuti tahunan tidak cukup. Butuh ${totalWorkdays} hari kerja, sisa ${currentSisaCuti} hari.`,
          });
        }
        await connection.execute('UPDATE users SET sisa_cuti = sisa_cuti - ? WHERE id = ?', [totalWorkdays, userId]);
      }
    }

    // Validasi ringan khusus Lembur
    if (tipe_pengajuan === 'Lembur' && (!jam_mulai || !jam_selesai)) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'Jam mulai dan jam selesai wajib diisi untuk pengajuan Lembur.' });
    }

    const insertSql = `INSERT INTO pengajuan (user_id, atasan_id, tipe_pengajuan, tanggal_mulai, tanggal_selesai, jam_mulai, jam_selesai, keterangan, file_lampiran, status_approval) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`;
    await connection.execute(insertSql, [
      userId,
      atasanId,
      tipe_pengajuan,
      tanggal_mulai,
      tanggal_selesai,
      jam_mulai || null,
      jam_selesai || null,
      keterangan,
      savedFilePath || null,
    ]);

    await connection.commit();
    await notifyUser(
      atasanId,
      `Pengajuan Baru: ${tipe_pengajuan}`,
      `${req.user.nama_lengkap} mengajukan ${tipe_pengajuan} (${tanggal_mulai}).`,
      'warning',
      'approval'
    );
    await logAudit(req, 'PENGAJUAN_CREATE', 'pengajuan', null, `${req.user.nama_lengkap} mengajukan ${tipe_pengajuan}`);
    res.status(201).json({ success: true, message: 'Pengajuan terkirim.' });
  } catch (error) {
    if (connection) await connection.rollback();
    res.status(500).json({ success: false, message: error.message });
  } finally {
    if (connection) connection.release();
  }
};

exports.getMyPengajuan = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT p.*, COALESCE(u.nama_lengkap, 'Admin') AS atasan_name
       FROM pengajuan p
       LEFT JOIN users u ON p.atasan_id = u.id
       WHERE p.user_id = ?
       ORDER BY p.created_at DESC`,
      [req.user.id]
    );
    res.status(200).json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false });
  }
};

exports.getPengajuanForApproval = async (req, res) => {
  const { id, role } = req.user;
  if (role === 'Officer') {
    return res.status(403).json({ success: false, message: 'Akses ditolak. Fitur approval hanya untuk atasan/Admin.' });
  }
  try {
    let sql = `SELECT p.*, u.nama_lengkap AS karyawan_name, u.nik AS karyawan_nik, r.name AS karyawan_role
               FROM pengajuan p
               JOIN users u ON p.user_id = u.id
               JOIN roles r ON u.role_id = r.id
               WHERE p.status_approval = 'Pending'`;
    const params = [];
    if (role !== 'Admin') {
      sql += ` AND p.atasan_id = ?`;
      params.push(id);
    }
    sql += ` ORDER BY p.created_at DESC`;
    const [rows] = await pool.execute(sql, params);
    res.status(200).json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false });
  }
};

exports.approvePengajuan = async (req, res) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const [rows] = await connection.execute(
      `SELECT id, atasan_id, status_approval FROM pengajuan WHERE id = ?`,
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Pengajuan tidak ditemukan.' });
    }
    const p = rows[0];
    if (req.user.role !== 'Admin' && p.atasan_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Anda tidak berwenang menyetujui pengajuan ini.' });
    }
    if (p.status_approval !== 'Pending') {
      return res.status(409).json({ success: false, message: `Pengajuan sudah berstatus ${p.status_approval}.` });
    }

    await connection.execute(
      "UPDATE pengajuan SET status_approval = 'Approved', approved_at = NOW() WHERE id = ?",
      [req.params.id]
    );
    await logAudit(req, 'PENGAJUAN_APPROVE', 'pengajuan', req.params.id, `Setujui pengajuan #${req.params.id}`);
    const [ownerRow] = await connection.execute('SELECT user_id, tipe_pengajuan FROM pengajuan WHERE id = ?', [req.params.id]);
    if (ownerRow[0]) {
      await notifyUser(ownerRow[0].user_id, 'Pengajuan Disetujui', `${ownerRow[0].tipe_pengajuan} Anda telah disetujui.`, 'success', 'pengajuan');
    }
    res.status(200).json({ success: true, message: 'Pengajuan disetujui.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Gagal menyetujui pengajuan.' });
  } finally {
    if (connection) connection.release();
  }
};

exports.rejectPengajuan = async (req, res) => {
  const alasanRejection = String(req.body?.alasan_rejection || '').trim();
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    // Lock row FOR UPDATE untuk mencegah double-refund sisa_cuti pada request paralel
    const [rows] = await connection.execute(
      `SELECT id, user_id, atasan_id, status_approval, tipe_pengajuan, tanggal_mulai, tanggal_selesai
       FROM pengajuan WHERE id = ? FOR UPDATE`,
      [req.params.id]
    );
    if (rows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Pengajuan tidak ditemukan.' });
    }

    const p = rows[0];
    if (req.user.role !== 'Admin' && p.atasan_id !== req.user.id) {
      await connection.rollback();
      return res.status(403).json({ success: false, message: 'Anda tidak berwenang menolak pengajuan ini.' });
    }
    if (p.status_approval !== 'Pending') {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: `Pengajuan sudah berstatus ${p.status_approval}, tidak dapat ditolak ulang.`,
      });
    }

    // Refund kuota hanya untuk 'Cuti' (Tahunan) agar konsisten dengan pemotongan
    if (p.tipe_pengajuan === 'Cuti') {
      const holidayMap = await getHolidayMap(connection);
      const totalWorkdays = countWorkdaysBetween(p.tanggal_mulai, p.tanggal_selesai, holidayMap);
      if (totalWorkdays > 0) {
        await connection.execute('UPDATE users SET sisa_cuti = sisa_cuti + ? WHERE id = ?', [totalWorkdays, p.user_id]);
      }
    }

    await connection.execute(
      `UPDATE pengajuan SET status_approval = 'Rejected', rejected_at = NOW(), alasan_rejection = ? WHERE id = ?`,
      [alasanRejection || 'Ditolak atasan', req.params.id]
    );
    await connection.commit();
    await logAudit(req, 'PENGAJUAN_REJECT', 'pengajuan', p.id, `Tolak pengajuan ${p.tipe_pengajuan} #${p.id}`);
    await notifyUser(p.user_id, 'Pengajuan Ditolak', `${p.tipe_pengajuan} ditolak: ${alasanRejection || 'Ditolak atasan'}`, 'danger', 'pengajuan');
    res.status(200).json({ success: true, message: 'Pengajuan ditolak & kuota cuti dikembalikan (jika relevan).' });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error(error);
    res.status(500).json({ success: false, message: 'Gagal menolak pengajuan.' });
  } finally {
    if (connection) connection.release();
  }
};

exports.cancelPengajuan = async (req, res) => {
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [rows] = await connection.execute(
      `SELECT id, user_id, tipe_pengajuan, tanggal_mulai, tanggal_selesai, status_approval FROM pengajuan WHERE id = ? FOR UPDATE`,
      [req.params.id]
    );
    if (rows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Pengajuan tidak ditemukan.' });
    }
    const p = rows[0];
    if (p.user_id !== req.user.id && req.user.role !== 'Admin') {
      await connection.rollback();
      return res.status(403).json({ success: false, message: 'Tidak berwenang membatalkan pengajuan ini.' });
    }
    if (p.status_approval !== 'Pending') {
      await connection.rollback();
      return res.status(409).json({ success: false, message: 'Hanya pengajuan Pending yang dapat dibatalkan.' });
    }
    if (p.tipe_pengajuan === 'Cuti') {
      const holidayMap = await getHolidayMap(connection);
      const totalWorkdays = countWorkdaysBetween(p.tanggal_mulai, p.tanggal_selesai, holidayMap);
      if (totalWorkdays > 0) {
        await connection.execute('UPDATE users SET sisa_cuti = sisa_cuti + ? WHERE id = ?', [totalWorkdays, p.user_id]);
      }
    }
    await connection.execute('DELETE FROM pengajuan WHERE id = ?', [p.id]);
    await connection.commit();
    await logAudit(req, 'PENGAJUAN_CANCEL', 'pengajuan', p.id, `${req.user.nama_lengkap} membatalkan ${p.tipe_pengajuan} #${p.id}`);
    res.status(200).json({ success: true, message: 'Pengajuan dibatalkan & kuota cuti dikembalikan (jika relevan).' });
  } catch {
    if (connection) await connection.rollback();
    res.status(500).json({ success: false, message: 'Gagal membatalkan pengajuan.' });
  } finally {
    if (connection) connection.release();
  }
};

exports.deletePengajuan = async (req, res) => {
  try {
    await pool.execute('DELETE FROM pengajuan WHERE id = ?', [req.params.id]);
    res.status(200).json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false });
  }
};
