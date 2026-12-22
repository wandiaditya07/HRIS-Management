const pool = require('../config/database');
const { getMonthWorkdayMeta, getGlobalSettings } = require('../utils/workdayCalc');
const { logAudit, notifyUser } = require('../utils/auditLogger');

const getPeriod = (req) => {
  const today = new Date();
  const month = parseInt(req.query?.month || req.body?.month || (today.getMonth() + 1), 10);
  const year = parseInt(req.query?.year || req.body?.year || today.getFullYear(), 10);
  return { month, year };
};

const getPayrollSettings = getGlobalSettings;

async function computeAutoAttendanceScore(connection, userId, month, year, workStartTime, cachedMeta = null) {
  const meta = cachedMeta || (await getMonthWorkdayMeta(connection, month, year));
  const [att] = await connection.execute(
    `SELECT
       COUNT(id) AS approved_hadir,
       SUM(CASE WHEN TIME(clock_in) > ? THEN 1 ELSE 0 END) AS late_count
     FROM attendances
     WHERE user_id = ? AND status_approval = 'Approved' AND MONTH(clock_in) = ? AND YEAR(clock_in) = ?`,
    [workStartTime || '08:15:00', userId, month, year]
  );

  const [approvedLeaves] = await connection.execute(
    `SELECT COUNT(id) AS excuse_count
     FROM pengajuan
     WHERE user_id = ? AND status_approval = 'Approved'
       AND tipe_pengajuan IN ('Cuti','Cuti Khusus','Izin Sakit','WFH')
       AND MONTH(tanggal_mulai) = ? AND YEAR(tanggal_mulai) = ?`,
    [userId, month, year]
  );

  const approvedHadir = Number(att[0]?.approved_hadir || 0);
  const lateCount = Number(att[0]?.late_count || 0);
  const excuseCount = Number(approvedLeaves[0]?.excuse_count || 0);

  const expectedWorkdays = meta.workdays_elapsed;
  const effectivePresent = Math.min(expectedWorkdays, approvedHadir + excuseCount);
  const presenceRatioScore = (effectivePresent / expectedWorkdays) * 100;
  const latePenalty = lateCount * 5;
  const score = Math.max(0, Math.min(100, Math.round(presenceRatioScore - latePenalty)));

  return {
    attendance_score: score,
    approved_hadir: approvedHadir,
    late_count: lateCount,
    expected_workdays: expectedWorkdays,
    holidays_in_month: meta.holidays_in_month
  };
}

function computeKpiSummary(attendanceScore, productivityScore, qualityScore, teamworkScore, gajiPokok, settings) {
  const a = Number(attendanceScore || 0);
  const p = Number(productivityScore || 0);
  const q = Number(qualityScore || 0);
  const t = Number(teamworkScore || 0);

  const totalScore = Number((a * 0.25 + p * 0.35 + q * 0.25 + t * 0.15).toFixed(2));
  let grade = 'D';
  let pct = Number(settings.kpi_grade_d_pct || 0);
  if (totalScore >= 90) {
    grade = 'A';
    pct = Number(settings.kpi_grade_a_pct || 15);
  } else if (totalScore >= 80) {
    grade = 'B';
    pct = Number(settings.kpi_grade_b_pct || 10);
  } else if (totalScore >= 70) {
    grade = 'C';
    pct = Number(settings.kpi_grade_c_pct || 5);
  }

  const incentiveAmount = Math.round(Number(gajiPokok || 0) * (pct / 100));
  return { total_score: totalScore, grade, incentive_percent: pct, incentive_amount: incentiveAmount };
}

exports.getPayrollSettings = getPayrollSettings;

exports.getKpiList = async (req, res) => {
  const { id: requesterId, role } = req.user;
  const { month, year } = getPeriod(req);
  let connection;
  try {
    connection = await pool.getConnection();
    const settings = await getPayrollSettings(connection);

    let sql = `
      SELECT u.id AS user_id, u.nik, u.nama_lengkap, u.jabatan, u.atasan_id,
             r.name AS role_name, r.gaji_pokok, d.name AS department_name,
             k.id AS kpi_id, k.evaluator_id, k.attendance_score AS saved_att_score,
             k.productivity_score, k.quality_score, k.teamwork_score,
             k.total_score, k.grade, k.incentive_percent, k.incentive_amount,
             k.notes, k.status AS kpi_status, k.updated_at
      FROM users u
      JOIN roles r ON u.role_id = r.id
      LEFT JOIN departments d ON u.department_id = d.id
      LEFT JOIN kpi_evaluations k ON k.user_id = u.id AND k.month = ? AND k.year = ?
      WHERE u.role_id != 1
    `;
    const params = [month, year];

    if (role !== 'Admin') {
      if (role === 'Officer') {
        sql += ' AND u.id = ?';
        params.push(requesterId);
      } else {
        // Manager / Direktur: bawahan langsung atau diri sendiri
        sql += ' AND (u.atasan_id = ? OR u.id = ?)';
        params.push(requesterId, requesterId);
      }
    }
    sql += ' ORDER BY u.nama_lengkap ASC';

    const [rows] = await connection.execute(sql, params);
    const workdayMeta = await getMonthWorkdayMeta(connection, month, year);
    const enriched = [];

    for (const row of rows) {
      const liveAtt = await computeAutoAttendanceScore(connection, row.user_id, month, year, settings.work_start_time, workdayMeta);
      const isEvaluated = row.kpi_id !== null;
      const prod = isEvaluated ? Number(row.productivity_score) : 80;
      const qual = isEvaluated ? Number(row.quality_score) : 80;
      const team = isEvaluated ? Number(row.teamwork_score) : 80;
      const attScore = isEvaluated ? Number(row.saved_att_score) : liveAtt.attendance_score;
      const preview = computeKpiSummary(attScore, prod, qual, team, row.gaji_pokok, settings);

      enriched.push({
        user_id: row.user_id,
        nik: row.nik,
        nama_lengkap: row.nama_lengkap,
        jabatan: row.jabatan,
        role_name: row.role_name,
        department_name: row.department_name,
        gaji_pokok: Number(row.gaji_pokok || 0),
        is_self: row.user_id === requesterId,
        evaluated: isEvaluated,
        kpi_status: row.kpi_status || 'Belum Dinilai',
        attendance_score: attScore,
        live_attendance_score: liveAtt.attendance_score,
        approved_hadir: liveAtt.approved_hadir,
        late_count: liveAtt.late_count,
        productivity_score: prod,
        quality_score: qual,
        teamwork_score: team,
        total_score: isEvaluated ? Number(row.total_score) : 0,
        grade: isEvaluated ? row.grade : '-',
        incentive_percent: isEvaluated ? Number(row.incentive_percent) : 0,
        incentive_amount: isEvaluated ? Number(row.incentive_amount) : 0,
        notes: row.notes || ''
      });
    }

    res.status(200).json({
      success: true,
      month,
      year,
      settings,
      workday_meta: {
        workdays_in_month: workdayMeta.workdays_in_month,
        workdays_elapsed: workdayMeta.workdays_elapsed,
        holidays_in_month: workdayMeta.holidays_in_month
      },
      data: enriched
    });
  } catch (error) {
    console.error('[KPI] Error getKpiList:', error);
    res.status(500).json({ success: false, message: 'Gagal memuat data KPI.' });
  } finally {
    if (connection) connection.release();
  }
};

exports.getMyKpi = async (req, res) => {
  const { month, year } = getPeriod(req);
  let connection;
  try {
    connection = await pool.getConnection();
    const settings = await getPayrollSettings(connection);
    const [uRows] = await connection.execute(
      `SELECT u.id, u.nama_lengkap, u.nik, r.gaji_pokok FROM users u JOIN roles r ON u.role_id = r.id WHERE u.id = ?`,
      [req.user.id]
    );
    if (uRows.length === 0) return res.status(404).json({ success: false, message: 'User tidak ditemukan' });
    const user = uRows[0];

    const liveAtt = await computeAutoAttendanceScore(connection, req.user.id, month, year, settings.work_start_time);
    const [kRows] = await connection.execute(
      `SELECT k.*, ev.nama_lengkap AS evaluator_name
       FROM kpi_evaluations k
       LEFT JOIN users ev ON k.evaluator_id = ev.id
       WHERE k.user_id = ? AND k.month = ? AND k.year = ?`,
      [req.user.id, month, year]
    );

    if (kRows.length > 0) {
      const k = kRows[0];
      return res.status(200).json({
        success: true,
        data: {
          evaluated: true,
          month,
          year,
          status: k.status,
          evaluator_name: k.evaluator_name || 'Sistem / Admin',
          attendance_score: Number(k.attendance_score),
          productivity_score: Number(k.productivity_score),
          quality_score: Number(k.quality_score),
          teamwork_score: Number(k.teamwork_score),
          total_score: Number(k.total_score),
          grade: k.grade,
          incentive_percent: Number(k.incentive_percent),
          incentive_amount: Number(k.incentive_amount),
          notes: k.notes || '',
          live_attendance: liveAtt
        }
      });
    }

    const preview = computeKpiSummary(liveAtt.attendance_score, 80, 80, 80, user.gaji_pokok, settings);
    res.status(200).json({
      success: true,
      data: {
        evaluated: false,
        month,
        year,
        status: 'Menunggu Penilaian',
        attendance_score: liveAtt.attendance_score,
        productivity_score: 0,
        quality_score: 0,
        teamwork_score: 0,
        total_score: 0,
        grade: '-',
        incentive_percent: 0,
        incentive_amount: 0,
        notes: 'Belum ada evaluasi KPI bulan ini.',
        live_attendance: liveAtt
      }
    });
  } catch (error) {
    console.error('[KPI] Error getMyKpi:', error);
    res.status(500).json({ success: false, message: 'Gagal memuat KPI pribadi.' });
  } finally {
    if (connection) connection.release();
  }
};

exports.evaluateKpi = async (req, res) => {
  const { id: evaluatorId, role } = req.user;
  const { user_id, month, year, productivity_score, quality_score, teamwork_score, notes, status } = req.body;

  if (!user_id || !month || !year) {
    return res.status(400).json({ success: false, message: 'user_id, month, dan year wajib diisi.' });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    const [targetRows] = await connection.execute(
      `SELECT u.id, u.atasan_id, r.gaji_pokok FROM users u JOIN roles r ON u.role_id = r.id WHERE u.id = ?`,
      [user_id]
    );
    if (targetRows.length === 0) return res.status(404).json({ success: false, message: 'Karyawan tidak ditemukan.' });

    const target = targetRows[0];
    if (role !== 'Admin' && target.atasan_id !== evaluatorId) {
      return res.status(403).json({ success: false, message: 'Anda hanya dapat menilai bawahan langsung Anda.' });
    }

    const settings = await getPayrollSettings(connection);
    const liveAtt = await computeAutoAttendanceScore(connection, user_id, Number(month), Number(year), settings.work_start_time);

    const clamp = (v) => Math.max(0, Math.min(100, Number(v ?? 80)));
    const prod = clamp(productivity_score);
    const qual = clamp(quality_score);
    const team = clamp(teamwork_score);

    const summary = computeKpiSummary(liveAtt.attendance_score, prod, qual, team, target.gaji_pokok, settings);
    const finalStatus = status === 'Draft' ? 'Draft' : 'Final';

    await connection.execute(
      `INSERT INTO kpi_evaluations
        (user_id, evaluator_id, month, year, attendance_score, productivity_score, quality_score, teamwork_score, total_score, grade, incentive_percent, incentive_amount, notes, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
        evaluator_id = VALUES(evaluator_id),
        attendance_score = VALUES(attendance_score),
        productivity_score = VALUES(productivity_score),
        quality_score = VALUES(quality_score),
        teamwork_score = VALUES(teamwork_score),
        total_score = VALUES(total_score),
        grade = VALUES(grade),
        incentive_percent = VALUES(incentive_percent),
        incentive_amount = VALUES(incentive_amount),
        notes = VALUES(notes),
        status = VALUES(status)`,
      [
        user_id, evaluatorId, Number(month), Number(year),
        liveAtt.attendance_score, prod, qual, team,
        summary.total_score, summary.grade, summary.incentive_percent, summary.incentive_amount,
        notes || '', finalStatus
      ]
    );

    await logAudit(req, 'KPI_EVALUATE', 'kpi', user_id, `Evaluasi KPI periode ${month}/${year}: skor ${summary.total_score} (Grade ${summary.grade})`);
    await notifyUser(user_id, 'Evaluasi KPI Selesai', `Skor KPI ${month}/${year}: ${summary.total_score} (Grade ${summary.grade}).`, 'success', 'kpi_slip');

    res.status(200).json({
      success: true,
      message: 'Evaluasi KPI berhasil disimpan.',
      data: { attendance_score: liveAtt.attendance_score, ...summary, status: finalStatus }
    });
  } catch (error) {
    console.error('[KPI] Error evaluateKpi:', error);
    res.status(500).json({ success: false, message: 'Gagal menyimpan KPI.' });
  } finally {
    if (connection) connection.release();
  }
};

exports.autoGenerateKpi = async (req, res) => {
  const { month, year } = getPeriod(req);
  let connection;
  try {
    connection = await pool.getConnection();
    const settings = await getPayrollSettings(connection);
    const [users] = await connection.execute(
      `SELECT u.id, r.gaji_pokok FROM users u JOIN roles r ON u.role_id = r.id WHERE u.role_id != 1`
    );

    let generatedCount = 0;
    for (const user of users) {
      const [existing] = await connection.execute(
        `SELECT id FROM kpi_evaluations WHERE user_id = ? AND month = ? AND year = ?`,
        [user.id, month, year]
      );
      if (existing.length > 0) continue;

      const liveAtt = await computeAutoAttendanceScore(connection, user.id, month, year, settings.work_start_time);
      const summary = computeKpiSummary(liveAtt.attendance_score, 80, 80, 80, user.gaji_pokok, settings);

      await connection.execute(
        `INSERT INTO kpi_evaluations
          (user_id, evaluator_id, month, year, attendance_score, productivity_score, quality_score, teamwork_score, total_score, grade, incentive_percent, incentive_amount, notes, status)
         VALUES (?, ?, ?, ?, ?, 80, 80, 80, ?, ?, ?, ?, 'Auto-generated baseline KPI dari data kehadiran', 'Final')`,
        [
          user.id, req.user.id, month, year,
          liveAtt.attendance_score, summary.total_score, summary.grade,
          summary.incentive_percent, summary.incentive_amount
        ]
      );
      generatedCount++;
    }

    await logAudit(req, 'KPI_AUTO_GENERATE', 'kpi', `${month}/${year}`, `Auto-generate ${generatedCount} evaluasi KPI periode ${month}/${year}`);

    res.status(200).json({
      success: true,
      message: `${generatedCount} evaluasi KPI otomatis dibuat untuk periode ${month}/${year}.`,
      generatedCount
    });
  } catch (error) {
    console.error('[KPI] Error autoGenerateKpi:', error);
    res.status(500).json({ success: false, message: 'Gagal generate KPI otomatis.' });
  } finally {
    if (connection) connection.release();
  }
};
