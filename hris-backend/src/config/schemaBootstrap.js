const pool = require('./database');
const { DEFAULT_ROLE_PERMISSIONS, DEFAULT_ROLE_DESCRIPTIONS } = require('./permissions');

let initialized = false;

/**
 * Ensures reworked KPI, payroll settings, and automated payroll columns exist
 * without requiring manual SQL import first.
 */
async function ensureReworkSchema() {
  if (initialized) return;
  let connection;
  try {
    connection = await pool.getConnection();

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS kpi_evaluations (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL,
        evaluator_id INT UNSIGNED NULL,
        month INT NOT NULL,
        year INT NOT NULL,
        attendance_score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
        productivity_score DECIMAL(5,2) NOT NULL DEFAULT 80.00,
        quality_score DECIMAL(5,2) NOT NULL DEFAULT 80.00,
        teamwork_score DECIMAL(5,2) NOT NULL DEFAULT 80.00,
        total_score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
        grade ENUM('A','B','C','D') NOT NULL DEFAULT 'B',
        incentive_percent DECIMAL(5,2) NOT NULL DEFAULT 0.00,
        incentive_amount DECIMAL(15,2) NOT NULL DEFAULT 0.00,
        notes TEXT NULL,
        status ENUM('Draft','Final') NOT NULL DEFAULT 'Final',
        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_kpi_user_period (user_id, month, year),
        CONSTRAINT fk_kpi_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS payroll_settings (
        id INT PRIMARY KEY DEFAULT 1,
        overtime_divisor DECIMAL(8,2) NOT NULL DEFAULT 173.00,
        overtime_multiplier DECIMAL(5,2) NOT NULL DEFAULT 1.50,
        kpi_grade_a_pct DECIMAL(5,2) NOT NULL DEFAULT 15.00,
        kpi_grade_b_pct DECIMAL(5,2) NOT NULL DEFAULT 10.00,
        kpi_grade_c_pct DECIMAL(5,2) NOT NULL DEFAULT 5.00,
        kpi_grade_d_pct DECIMAL(5,2) NOT NULL DEFAULT 0.00,
        transport_per_day DECIMAL(15,2) NOT NULL DEFAULT 20000.00,
        comm_allowance DECIMAL(15,2) NOT NULL DEFAULT 1000000.00,
        work_start_time VARCHAR(8) NOT NULL DEFAULT '08:15:00',
        office_lat DECIMAL(11,8) NOT NULL DEFAULT -6.58297431,
        office_lng DECIMAL(11,8) NOT NULL DEFAULT 106.77954989,
        office_radius_m INT NOT NULL DEFAULT 100,
        updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await connection.execute(`INSERT INTO payroll_settings (id) VALUES (1) ON DUPLICATE KEY UPDATE id = id`);

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS national_holidays (
        id INT AUTO_INCREMENT PRIMARY KEY,
        holiday_date DATE NOT NULL,
        name VARCHAR(150) NOT NULL,
        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_holiday_date (holiday_date)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // Add optional summary columns to payroll_final if missing
    const extraCols = [
      { name: 'kpi_score', def: 'DECIMAL(5,2) DEFAULT 0.00' },
      { name: 'kpi_grade', def: "VARCHAR(4) DEFAULT '-'" },
      { name: 'kpi_incentive', def: 'DECIMAL(15,2) DEFAULT 0.00' },
      { name: 'lembur_hours', def: 'DECIMAL(6,2) DEFAULT 0.00' }
    ];

    for (const col of extraCols) {
      const [exists] = await connection.execute(
        `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'payroll_final' AND COLUMN_NAME = ?`,
        [col.name]
      );
      if (exists.length === 0) {
        await connection.execute(`ALTER TABLE payroll_final ADD COLUMN \`${col.name}\` ${col.def}`);
      }
    }

    // Ensure attendances has alasan_rejection column for rejected selfie/remote check-ins
    const [attReasonExists] = await connection.execute(
      `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'attendances' AND COLUMN_NAME = 'alasan_rejection'`
    );
    if (attReasonExists.length === 0) {
      await connection.execute(`ALTER TABLE attendances ADD COLUMN alasan_rejection TEXT NULL`);
    }

    // Employee Lifecycle (soft delete / resign status)
    const userLifecycleCols = [
      { name: 'is_active', def: 'TINYINT(1) NOT NULL DEFAULT 1' },
      { name: 'resign_date', def: 'DATE NULL' },
      { name: 'resign_reason', def: 'VARCHAR(255) NULL' }
    ];
    for (const col of userLifecycleCols) {
      const [exists] = await connection.execute(
        `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = ?`,
        [col.name]
      );
      if (exists.length === 0) {
        await connection.execute(`ALTER TABLE users ADD COLUMN \`${col.name}\` ${col.def}`);
      }
    }

    // Immutable Audit Trail (ISO 27001 / UU PDP accountability)
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        actor_id INT UNSIGNED NULL,
        actor_name VARCHAR(150) NULL,
        actor_role VARCHAR(50) NULL,
        action VARCHAR(80) NOT NULL,
        entity_type VARCHAR(60) NOT NULL,
        entity_id VARCHAR(60) NULL,
        summary VARCHAR(255) NOT NULL,
        details_json JSON NULL,
        ip_address VARCHAR(64) NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_audit_created (created_at),
        INDEX idx_audit_action (action)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // In-App Notifications
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS notifications (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL,
        title VARCHAR(150) NOT NULL,
        message VARCHAR(255) NOT NULL,
        type VARCHAR(30) NOT NULL DEFAULT 'info',
        target_tab VARCHAR(40) NULL,
        is_read TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_notif_user_read (user_id, is_read, created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // Reimbursements / Expense Claims
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS reimbursements (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL,
        atasan_id INT UNSIGNED NULL,
        kategori ENUM('Medis','Transport','Operasional','Lainnya') NOT NULL DEFAULT 'Operasional',
        tanggal DATE NOT NULL,
        nominal DECIMAL(15,2) NOT NULL DEFAULT 0.00,
        keterangan TEXT NOT NULL,
        file_bukti VARCHAR(255) NULL,
        status_approval ENUM('Pending','Approved','Rejected') NOT NULL DEFAULT 'Pending',
        alasan_rejection VARCHAR(255) NULL,
        approved_by_id INT UNSIGNED NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_reimb_user (user_id),
        INDEX idx_reimb_status (status_approval)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // RBAC dynamic metadata on roles table
    const roleCols = [
      { name: 'description', def: 'VARCHAR(180) NULL' },
      { name: 'is_system', def: 'TINYINT(1) NOT NULL DEFAULT 0' },
      { name: 'permissions_json', def: 'JSON NULL' }
    ];
    for (const col of roleCols) {
      const [exists] = await connection.execute(
        `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'roles' AND COLUMN_NAME = ?`,
        [col.name]
      );
      if (exists.length === 0) {
        await connection.execute(`ALTER TABLE roles ADD COLUMN \`${col.name}\` ${col.def}`);
      }
    }

    // Seed default RBAC permissions & system flags ONLY when missing
    for (const [roleName, perms] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
      await connection.execute(
        `UPDATE roles SET permissions_json = ?, description = COALESCE(description, ?), is_system = 1 WHERE name = ? AND permissions_json IS NULL`,
        [JSON.stringify(perms), DEFAULT_ROLE_DESCRIPTIONS[roleName] || '', roleName]
      );
    }

    initialized = true;
    console.log('[SCHEMA] Rework KPI & Payroll schema verified.');
  } catch (err) {
    console.error('[SCHEMA] Warning during ensureReworkSchema:', err.message);
  } finally {
    if (connection) connection.release();
  }
}

module.exports = { ensureReworkSchema };
