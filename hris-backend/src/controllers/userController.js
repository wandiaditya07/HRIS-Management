const pool = require('../config/database');
const bcrypt = require('bcryptjs');
const { logAudit } = require('../utils/auditLogger');

exports.createUser = async (req, res) => {
  console.log('[USER] Received createUser payload:', req.body);
  const data = req.body;
  const { email, password, role_id, nik, nama_lengkap, jabatan, tanggal_lahir } = data;

  if (!email || !password || !role_id || !nik || !nama_lengkap || !jabatan || !tanggal_lahir) {
    return res.status(400).json({ success: false, message: 'Data wajib (*) tidak boleh kosong.' });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    const [existing] = await connection.execute('SELECT email FROM users WHERE email = ? OR nik = ?', [email, nik]);
    if (existing.length > 0) return res.status(400).json({ success: false, message: 'Email atau NIK sudah terdaftar' });

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const fields = [
        'email', 'password', 'role_id', 'department_id', 'atasan_id', 'nik', 'nama_lengkap', 
        'tanggal_masuk_kerja', 'status_karyawan', 'jenis_kelamin', 'jabatan', 'tanggal_lahir', 'tempat_lahir',
        'status_pernikahan', 'jumlah_tanggungan', 'agama', 'pendidikan', 'asal_sekolah',
        'no_ktp', 'alamat_ktp', 'alamat_domisi', 'no_telp', 'no_telp_darurat',
        'sisa_cuti', 'status_jp', 'nama_bank', 'no_rekening'
    ];

    let insertFields = [];
    let placeholders = [];
    let queryParams = [];

    fields.forEach(f => {
        insertFields.push(`\`${f}\``);
        placeholders.push('?');
        if (f === 'password') {
            queryParams.push(hashedPassword);
        } else if (data[f] !== undefined && data[f] !== '') {
            queryParams.push(data[f]);
        } else {
            // Fallback defaults
            if (f === 'status_karyawan') queryParams.push('Kontrak');
            else if (f === 'jenis_kelamin') queryParams.push('Laki-laki');
            else if (f === 'status_pernikahan') queryParams.push('TK');
            else if (f === 'jumlah_tanggungan') queryParams.push(0);
            else if (f === 'sisa_cuti') queryParams.push(12);
            else if (f === 'status_jp') queryParams.push('Tidak');
            else if (f === 'tanggal_masuk_kerja') queryParams.push(new Date());
            else queryParams.push(null);
        }
    });

    const insertSql = `INSERT INTO users (${insertFields.join(', ')}) VALUES (${placeholders.join(', ')})`;
    console.log('[USER] Executing dynamic insert:', insertSql);
    
    const [result] = await connection.execute(insertSql, queryParams);
    await logAudit(req, 'USER_CREATE', 'user', result.insertId, `Tambah karyawan ${nama_lengkap} (${nik})`);

    res.status(201).json({ success: true, message: 'Karyawan baru berhasil ditambahkan' });
  } catch (error) { 
      console.error('CRITICAL ERROR createUser:', error);
      res.status(500).json({ success: false, message: 'Server Error: ' + error.message }); 
  } 
  finally { if (connection) connection.release(); }
};

exports.getAllUsers = async (req, res) => {
  try {
    const sql = `SELECT u.*, r.gaji_pokok, r.name AS role_name, d.name AS department_name, a.nama_lengkap AS atasan_name FROM users u JOIN roles r ON u.role_id = r.id LEFT JOIN departments d ON u.department_id = d.id LEFT JOIN users a ON u.atasan_id = a.id ORDER BY u.nama_lengkap ASC`;
    const [rows] = await pool.execute(sql);
    res.status(200).json({ success: true, count: rows.length, data: rows });
  } catch (error) { res.status(500).json({ success: false }); }
};

exports.updateUser = async (req, res) => {
  const userIdToUpdate = req.params.id;
  const data = req.body;
  console.log(`[USER] Updating user ID ${userIdToUpdate} with:`, data);
  
  let connection;
  try {
    connection = await pool.getConnection();
    let updateFields = [];
    let queryParams = [];

    const fields = [
        'email', 'role_id', 'department_id', 'atasan_id', 'nik', 'nama_lengkap', 'status_karyawan',
        'jabatan', 'status_pernikahan', 'jumlah_tanggungan', 'alamat_domisi', 'no_telp',
        'sisa_cuti', 'tanggal_masuk_kerja', 'akhir_kontrak', 'jenis_kelamin',
        'tanggal_lahir', 'tempat_lahir', 'agama', 'pendidikan', 'asal_sekolah', 'no_ktp',
        'alamat_ktp', 'no_telp_darurat', 'nama_bank', 'no_rekening', 'status_jp'
    ];

    fields.forEach(f => {
        if (data[f] !== undefined) {
            updateFields.push(`\`${f}\` = ?`);
            queryParams.push(data[f]);
        }
    });

    if (data.password) {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(data.password, salt);
      updateFields.push('`password` = ?');
      queryParams.push(hashedPassword);
    }

    if (updateFields.length === 0) return res.status(400).json({ success: false, message: 'No data changed' });

    const updateSql = `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`;
    queryParams.push(userIdToUpdate);
    
    console.log('[USER] Executing update SQL:', updateSql);
    const [result] = await connection.execute(updateSql, queryParams);
    await logAudit(req, 'USER_UPDATE', 'user', userIdToUpdate, `Perbarui data karyawan ID #${userIdToUpdate}`);

    res.status(200).json({ success: true, message: 'Data updated' });
  } catch (error) { 
      console.error('CRITICAL ERROR updateUser:', error);
      res.status(500).json({ success: false, message: 'Gagal update: ' + error.message }); 
  } 
  finally { if (connection) connection.release(); }
};

exports.getUserById = async (req, res) => {
  try {
    const [rows] = await pool.execute(`SELECT u.*, r.gaji_pokok, r.name AS role_name, d.name AS department_name, a.nama_lengkap AS atasan_name FROM users u LEFT JOIN roles r ON u.role_id = r.id LEFT JOIN departments d ON u.department_id = d.id LEFT JOIN users a ON u.atasan_id = a.id WHERE u.id = ?`, [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false });
    const user = rows[0];
    delete user.password;
    res.status(200).json({ success: true, data: user });
  } catch (error) { res.status(500).json({ success: false }); }
};

exports.deleteUser = async (req, res) => {
  const { id } = req.params;
  console.log(`[USER] Request to delete user ID: ${id}`);
  let connection;
  try { 
      connection = await pool.getConnection();
      const [result] = await connection.execute('DELETE FROM users WHERE id = ?', [id]); 
      console.log(`[USER] Delete result for ID ${id}:`, result);
      
      if (result.affectedRows === 0) {
          return res.status(404).json({ success: false, message: 'Karyawan tidak ditemukan.' });
      }
      await logAudit(req, 'USER_DELETE', 'user', id, `Hapus permanen karyawan ID #${id}`);

      res.status(200).json({ success: true, message: 'Karyawan berhasil dihapus.' }); 
  } catch (error) { 
      console.error(`[USER] CRITICAL ERROR deleting ID ${id}:`, error);
      res.status(500).json({ 
          success: false, 
          message: 'Gagal menghapus karyawan. Pastikan database sudah menggunakan skema terbaru (REBUILD_DATABASE_HRIS.sql) agar data terkait bisa dihapus otomatis.',
          error: error.message 
      }); 
  } finally {
      if (connection) connection.release();
  }
};

exports.toggleUserStatus = async (req, res) => {
  const { id } = req.params;
  const isActive = req.body?.is_active ? 1 : 0;
  const resignDate = isActive ? null : (req.body?.resign_date || new Date().toISOString().split('T')[0]);
  const resignReason = isActive ? null : String(req.body?.resign_reason || 'Nonaktif / Resign').trim();
  try {
    const [target] = await pool.execute('SELECT nama_lengkap, role_id FROM users WHERE id = ?', [id]);
    if (target.length === 0) return res.status(404).json({ success: false, message: 'Karyawan tidak ditemukan.' });
    if (target[0].role_id === 1 && !isActive) {
      return res.status(400).json({ success: false, message: 'Akun Admin utama tidak dapat dinonaktifkan.' });
    }
    await pool.execute(
      `UPDATE users SET is_active = ?, resign_date = ?, resign_reason = ? WHERE id = ?`,
      [isActive, resignDate, resignReason, id]
    );
    await logAudit(
      req,
      isActive ? 'USER_REACTIVATE' : 'USER_DEACTIVATE',
      'user',
      id,
      `${isActive ? 'Aktifkan kembali' : 'Nonaktifkan / Resign'} karyawan ${target[0].nama_lengkap}`,
      { resign_date: resignDate, resign_reason: resignReason }
    );
    res.status(200).json({
      success: true,
      message: isActive ? 'Karyawan diaktifkan kembali.' : 'Karyawan ditandai nonaktif / resign.'
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Gagal mengubah status karyawan.' });
  }
};

exports.bulkSetApprover = async (req, res) => {
  const approverId = Number(req.body?.atasan_id);
  if (!approverId) {
    return res.status(400).json({ success: false, message: 'Pilih atasan / parent approver terlebih dahulu.' });
  }
  try {
    const [approver] = await pool.execute(
      `SELECT u.id, u.nama_lengkap, r.name AS role_name, r.permissions_json
       FROM users u JOIN roles r ON u.role_id = r.id
       WHERE u.id = ? AND u.is_active = 1`,
      [approverId]
    );
    if (approver.length === 0) {
      return res.status(404).json({ success: false, message: 'User approver tidak ditemukan atau nonaktif.' });
    }
    const { parsePermissions } = require('../config/permissions');
    const aRole = approver[0].role_name;
    const canApprove =
      aRole !== 'Admin' &&
      (aRole === 'Manager' ||
        aRole === 'Direktur' ||
        parsePermissions(approver[0].permissions_json, aRole).includes('approvals.view'));
    if (!canApprove) {
      return res.status(400).json({
        success: false,
        message: 'Parent approver harus berupa Manager / Direktur (bukan Admin atau Officer).'
      });
    }
    // Set 1 parent approver for all non-Admin employees except the approver themselves
    const [result] = await pool.execute(
      'UPDATE users SET atasan_id = ? WHERE role_id != 1 AND id != ?',
      [approverId, approverId]
    );
    await logAudit(
      req,
      'USER_BULK_APPROVER',
      'user',
      approverId,
      `Atur 1 parent approver (${approver[0].nama_lengkap}) untuk ${result.affectedRows} karyawan`
    );
    res.status(200).json({
      success: true,
      message: `${result.affectedRows} karyawan kini diarahkan ke ${approver[0].nama_lengkap}.`,
      affectedRows: result.affectedRows,
    });
  } catch (err) {
    console.error('[USER] bulkSetApprover error:', err);
    res.status(500).json({ success: false, message: 'Gagal mengatur parent approver.' });
  }
};
