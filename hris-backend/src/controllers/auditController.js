const pool = require('../config/database');

exports.getAuditLogs = async (req, res) => {
  const limit = Math.min(200, Math.max(10, parseInt(req.query.limit || '60', 10)));
  const entity = String(req.query.entity_type || '').trim();
  try {
    let sql = `SELECT id, actor_id, actor_name, actor_role, action, entity_type, entity_id, summary, ip_address, created_at
               FROM audit_logs`;
    const params = [];
    if (entity) {
      sql += ` WHERE entity_type = ?`;
      params.push(entity);
    }
    sql += ` ORDER BY id DESC LIMIT ${limit}`;
    const [rows] = await pool.execute(sql, params);
    res.status(200).json({ success: true, data: rows });
  } catch (err) {
    console.error('[AUDIT] Error:', err.message);
    res.status(500).json({ success: false, message: 'Gagal memuat audit log.' });
  }
};
