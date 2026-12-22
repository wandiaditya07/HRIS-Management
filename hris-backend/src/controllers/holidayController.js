const pool = require('../config/database');

exports.getHolidays = async (req, res) => {
  const year = req.query.year ? parseInt(req.query.year, 10) : null;
  let connection;
  try {
    connection = await pool.getConnection();
    const sql = year
      ? 'SELECT id, DATE_FORMAT(holiday_date, "%Y-%m-%d") AS holiday_date, name FROM national_holidays WHERE YEAR(holiday_date) = ? ORDER BY holiday_date ASC'
      : 'SELECT id, DATE_FORMAT(holiday_date, "%Y-%m-%d") AS holiday_date, name FROM national_holidays ORDER BY holiday_date ASC';
    const [rows] = await connection.execute(sql, year ? [year] : []);
    res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error('Error getHolidays:', error);
    res.status(500).json({ success: false, message: 'Gagal memuat daftar hari libur.' });
  } finally {
    if (connection) connection.release();
  }
};

exports.createHoliday = async (req, res) => {
  const holidayDate = String(req.body?.holiday_date || '').trim();
  const name = String(req.body?.name || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(holidayDate) || !name) {
    return res.status(400).json({ success: false, message: 'Tanggal (YYYY-MM-DD) dan nama hari libur wajib diisi.' });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    const [dup] = await connection.execute('SELECT id FROM national_holidays WHERE holiday_date = ?', [holidayDate]);
    if (dup.length > 0) {
      return res.status(409).json({ success: false, message: 'Tanggal tersebut sudah terdaftar sebagai hari libur.' });
    }
    const [result] = await connection.execute(
      'INSERT INTO national_holidays (holiday_date, name) VALUES (?, ?)',
      [holidayDate, name]
    );
    res.status(201).json({
      success: true,
      message: 'Hari libur nasional ditambahkan.',
      data: { id: result.insertId, holiday_date: holidayDate, name }
    });
  } catch (error) {
    console.error('Error createHoliday:', error);
    res.status(500).json({ success: false, message: 'Gagal menambahkan hari libur.' });
  } finally {
    if (connection) connection.release();
  }
};

exports.deleteHoliday = async (req, res) => {
  const { id } = req.params;
  let connection;
  try {
    connection = await pool.getConnection();
    const [result] = await connection.execute('DELETE FROM national_holidays WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Hari libur tidak ditemukan.' });
    }
    res.status(200).json({ success: true, message: 'Hari libur dihapus.' });
  } catch (error) {
    console.error('Error deleteHoliday:', error);
    res.status(500).json({ success: false, message: 'Gagal menghapus hari libur.' });
  } finally {
    if (connection) connection.release();
  }
};
