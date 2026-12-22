const pool = require('../config/database');
const { logAudit } = require('../utils/auditLogger');
const { PERMISSION_CATALOG, ALL_PERMISSION_KEYS, parsePermissions } = require('../config/permissions');

const sanitizePermissions = (input, isAdminRole = false) => {
  const list = Array.isArray(input) ? input.filter((p) => ALL_PERMISSION_KEYS.includes(p)) : [];
  const unique = Array.from(new Set(list));
  if (isAdminRole && !unique.includes('rbac.manage')) {
    unique.push('rbac.manage');
  }
  return unique;
};

exports.getPermissionCatalog = (req, res) => {
  res.status(200).json({ success: true, data: PERMISSION_CATALOG });
};

exports.getRoles = async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT r.id, r.name, r.description, r.is_system, r.gaji_pokok, r.tunjangan_tetap, r.permissions_json,
             COUNT(u.id) AS user_count
      FROM roles r
      LEFT JOIN users u ON u.role_id = r.id
      GROUP BY r.id, r.name, r.description, r.is_system, r.gaji_pokok, r.tunjangan_tetap, r.permissions_json
      ORDER BY r.id ASC
    `);
    const data = rows.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description || '',
      is_system: r.is_system === 1,
      gaji_pokok: Number(r.gaji_pokok || 0),
      tunjangan_tetap: Number(r.tunjangan_tetap || 0),
      permissions: parsePermissions(r.permissions_json, r.name),
      user_count: Number(r.user_count || 0),
    }));
    res.status(200).json({ success: true, data });
  } catch (err) {
    console.error('[ROLES] getRoles error:', err);
    res.status(500).json({ success: false, message: 'Gagal memuat master role.' });
  }
};

exports.createRole = async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const description = String(req.body?.description || '').trim();
  const gajiPokok = Math.max(0, Number(req.body?.gaji_pokok ?? 0));
  const tunjanganTetap = Math.max(0, Number(req.body?.tunjangan_tetap ?? 0));
  const permissions = sanitizePermissions(req.body?.permissions, false);

  if (!name) return res.status(400).json({ success: false, message: 'Nama role wajib diisi.' });
  if (permissions.length === 0) {
    return res.status(400).json({ success: false, message: 'Pilih minimal 1 hak akses (permission) untuk role baru.' });
  }
  try {
    const [dup] = await pool.execute('SELECT id FROM roles WHERE LOWER(name) = LOWER(?)', [name]);
    if (dup.length > 0) return res.status(409).json({ success: false, message: 'Nama role sudah terdaftar.' });

    const [result] = await pool.execute(
      `INSERT INTO roles (name, description, is_system, gaji_pokok, tunjangan_tetap, permissions_json)
       VALUES (?, ?, 0, ?, ?, ?)`,
      [name, description || null, gajiPokok, tunjanganTetap, JSON.stringify(permissions)]
    );
    await logAudit(req, 'ROLE_CREATE', 'role', result.insertId, `Buat role baru "${name}" (${permissions.length} izin)`, { permissions, gaji_pokok: gajiPokok, tunjangan_tetap: tunjanganTetap });
    res.status(201).json({
      success: true,
      message: `Role "${name}" berhasil dibuat.`,
      data: { id: result.insertId, name, description, is_system: false, gaji_pokok: gajiPokok, tunjangan_tetap: tunjanganTetap, permissions, user_count: 0 },
    });
  } catch (err) {
    console.error('[ROLES] createRole error:', err);
    res.status(500).json({ success: false, message: 'Gagal membuat role baru.' });
  }
};

exports.updateRole = async (req, res) => {
  const { id } = req.params;
  try {
    const [prevRows] = await pool.execute('SELECT * FROM roles WHERE id = ?', [id]);
    if (prevRows.length === 0) return res.status(404).json({ success: false, message: 'Role tidak ditemukan.' });
    const prev = prevRows[0];
    const isAdminRole = prev.name === 'Admin';
    const isSystem = prev.is_system === 1;

    const nextName = isSystem ? prev.name : String(req.body?.name ?? prev.name).trim();
    const nextDesc = req.body?.description !== undefined ? String(req.body.description).trim() : prev.description;
    const gajiPokok = req.body?.gaji_pokok !== undefined ? Math.max(0, Number(req.body.gaji_pokok) || 0) : Number(prev.gaji_pokok || 0);
    const tunjanganTetap = req.body?.tunjangan_tetap !== undefined ? Math.max(0, Number(req.body.tunjangan_tetap) || 0) : Number(prev.tunjangan_tetap || 0);
    const nextPermissions =
      req.body?.permissions !== undefined
        ? sanitizePermissions(req.body.permissions, isAdminRole)
        : parsePermissions(prev.permissions_json, prev.name);

    if (!nextName) return res.status(400).json({ success: false, message: 'Nama role tidak boleh kosong.' });
    if (nextPermissions.length === 0) return res.status(400).json({ success: false, message: 'Minimal 1 hak akses harus aktif.' });

    if (!isSystem && nextName.toLowerCase() !== prev.name.toLowerCase()) {
      const [dup] = await pool.execute('SELECT id FROM roles WHERE LOWER(name) = LOWER(?) AND id != ?', [nextName, id]);
      if (dup.length > 0) return res.status(409).json({ success: false, message: 'Nama role sudah digunakan.' });
    }

    await pool.execute(
      `UPDATE roles SET name = ?, description = ?, gaji_pokok = ?, tunjangan_tetap = ?, permissions_json = ? WHERE id = ?`,
      [nextName, nextDesc || null, gajiPokok, tunjanganTetap, JSON.stringify(nextPermissions), id]
    );
    await logAudit(
      req,
      'ROLE_UPDATE',
      'role',
      id,
      `Perbarui role "${nextName}" (${nextPermissions.length} izin, gaji ${gajiPokok.toLocaleString('id-ID')})`,
      { permissions: nextPermissions, gaji_pokok: gajiPokok, tunjangan_tetap: tunjanganTetap }
    );
    res.status(200).json({ success: true, message: `Role "${nextName}" diperbarui.` });
  } catch (err) {
    console.error('[ROLES] updateRole error:', err);
    res.status(500).json({ success: false, message: 'Gagal memperbarui role.' });
  }
};

exports.deleteRole = async (req, res) => {
  const { id } = req.params;
  try {
    const [rows] = await pool.execute('SELECT name, is_system FROM roles WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Role tidak ditemukan.' });
    if (rows[0].is_system === 1) {
      return res.status(400).json({ success: false, message: `Role bawaan "${rows[0].name}" tidak dapat dihapus.` });
    }
    const [used] = await pool.execute('SELECT COUNT(*) AS cnt FROM users WHERE role_id = ?', [id]);
    if (Number(used[0]?.cnt || 0) > 0) {
      return res.status(400).json({
        success: false,
        message: `Role masih dipakai oleh ${used[0].cnt} karyawan. Pindahkan role mereka terlebih dahulu.`,
      });
    }
    await pool.execute('DELETE FROM roles WHERE id = ?', [id]);
    await logAudit(req, 'ROLE_DELETE', 'role', id, `Hapus role kustom "${rows[0].name}"`);
    res.status(200).json({ success: true, message: `Role "${rows[0].name}" dihapus.` });
  } catch (err) {
    console.error('[ROLES] deleteRole error:', err);
    res.status(500).json({ success: false, message: 'Gagal menghapus role.' });
  }
};
