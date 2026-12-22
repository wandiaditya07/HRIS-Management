const pool = require('../config/database');

const getClientIp = (req) => {
  if (!req) return null;
  const fwd = req.headers?.['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length) return fwd.split(',')[0].trim();
  return req.ip || req.socket?.remoteAddress || null;
};

/** Immutable audit trail logger (never throws so business ops keep working). */
async function logAudit(req, action, entityType, entityId, summary, details = null) {
  try {
    const actor = req?.user || {};
    await pool.execute(
      `INSERT INTO audit_logs (actor_id, actor_name, actor_role, action, entity_type, entity_id, summary, details_json, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        actor.id || null,
        actor.nama_lengkap || details?.actor_name || 'System',
        actor.role || details?.actor_role || null,
        action,
        entityType,
        entityId !== undefined && entityId !== null ? String(entityId) : null,
        String(summary || action).slice(0, 255),
        details ? JSON.stringify(details) : null,
        getClientIp(req),
      ]
    );
  } catch (err) {
    console.error('[AUDIT] Warning:', err.message);
  }
}

/** Lightweight in-app notification helper. */
async function notifyUser(userId, title, message, type = 'info', targetTab = null) {
  if (!userId) return;
  try {
    await pool.execute(
      `INSERT INTO notifications (user_id, title, message, type, target_tab) VALUES (?, ?, ?, ?, ?)`,
      [userId, String(title).slice(0, 150), String(message).slice(0, 255), type, targetTab]
    );
  } catch (err) {
    console.error('[NOTIF] Warning:', err.message);
  }
}

module.exports = { logAudit, notifyUser };
