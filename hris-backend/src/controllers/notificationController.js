const pool = require('../config/database');

exports.getMyNotifications = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT id, title, message, type, target_tab, is_read, created_at
       FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 40`,
      [req.user.id]
    );
    const unreadCount = rows.filter((r) => r.is_read === 0).length;
    res.status(200).json({ success: true, unreadCount, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Gagal memuat notifikasi.' });
  }
};

exports.markRead = async (req, res) => {
  try {
    await pool.execute('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id,
    ]);
    res.status(200).json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false });
  }
};

exports.markAllRead = async (req, res) => {
  try {
    await pool.execute('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [req.user.id]);
    res.status(200).json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false });
  }
};
