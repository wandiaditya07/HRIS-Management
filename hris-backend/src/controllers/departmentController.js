const pool = require('../config/database');

/**
 * @route   GET /api/departments
 * @desc    Mengambil semua data departemen beserta jumlah karyawan
 * @access  Private (Login)
 */
exports.getAllDepartments = async (req, res) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const [rows] = await connection.execute(`
      SELECT d.id, d.name, COUNT(u.id) AS user_count
      FROM departments d
      LEFT JOIN users u ON u.department_id = d.id AND u.role_id != 1
      GROUP BY d.id, d.name
      ORDER BY d.name ASC
    `);

    res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error('Error saat getAllDepartments:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan pada server' });
  } finally {
    if (connection) connection.release();
  }
};

exports.createDepartment = async (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) {
    return res.status(400).json({ success: false, message: 'Nama departemen wajib diisi.' });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    const [dup] = await connection.execute('SELECT id FROM departments WHERE LOWER(name) = LOWER(?)', [name]);
    if (dup.length > 0) {
      return res.status(409).json({ success: false, message: 'Nama departemen sudah terdaftar.' });
    }
    const [result] = await connection.execute('INSERT INTO departments (name) VALUES (?)', [name]);
    res.status(201).json({ success: true, message: 'Departemen ditambahkan.', data: { id: result.insertId, name, user_count: 0 } });
  } catch (error) {
    console.error('Error saat createDepartment:', error);
    res.status(500).json({ success: false, message: 'Gagal menambahkan departemen.' });
  } finally {
    if (connection) connection.release();
  }
};

exports.updateDepartment = async (req, res) => {
  const { id } = req.params;
  const name = String(req.body?.name || '').trim();
  if (!name) {
    return res.status(400).json({ success: false, message: 'Nama departemen wajib diisi.' });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    const [dup] = await connection.execute(
      'SELECT id FROM departments WHERE LOWER(name) = LOWER(?) AND id != ?',
      [name, id]
    );
    if (dup.length > 0) {
      return res.status(409).json({ success: false, message: 'Nama departemen sudah digunakan.' });
    }
    const [result] = await connection.execute('UPDATE departments SET name = ? WHERE id = ?', [name, id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Departemen tidak ditemukan.' });
    }
    res.status(200).json({ success: true, message: 'Departemen diperbarui.' });
  } catch (error) {
    console.error('Error saat updateDepartment:', error);
    res.status(500).json({ success: false, message: 'Gagal memperbarui departemen.' });
  } finally {
    if (connection) connection.release();
  }
};

exports.deleteDepartment = async (req, res) => {
  const { id } = req.params;
  let connection;
  try {
    connection = await pool.getConnection();
    const [used] = await connection.execute('SELECT COUNT(*) AS cnt FROM users WHERE department_id = ?', [id]);
    if (Number(used[0]?.cnt || 0) > 0) {
      return res.status(400).json({
        success: false,
        message: `Departemen masih digunakan oleh ${used[0].cnt} karyawan. Pindahkan karyawan terlebih dahulu.`
      });
    }
    const [result] = await connection.execute('DELETE FROM departments WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Departemen tidak ditemukan.' });
    }
    res.status(200).json({ success: true, message: 'Departemen dihapus.' });
  } catch (error) {
    console.error('Error saat deleteDepartment:', error);
    res.status(500).json({ success: false, message: 'Gagal menghapus departemen.' });
  } finally {
    if (connection) connection.release();
  }
};
