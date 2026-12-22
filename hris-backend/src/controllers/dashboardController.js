const pool = require('../config/database');
const { getPayrollSettings } = require('./kpiController');

const formatTime = (dateStr) => {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
};

// --- Dashboard Admin Summary ---
exports.getAdminSummary = async (req, res) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const today = new Date();
    const month = today.getMonth() + 1;
    const year = today.getFullYear();

    const [karyawanResult] = await connection.execute('SELECT COUNT(id) AS total FROM users WHERE role_id != 1');
    const [hadirResult] = await connection.execute(
      "SELECT COUNT(id) AS total FROM attendances WHERE DATE(clock_in) = CURDATE() AND status_approval = 'Approved'"
    );
    const [pendingPenResult] = await connection.execute(
      "SELECT COUNT(id) AS total FROM pengajuan WHERE status_approval = 'Pending'"
    );
    const [pendingAttResult] = await connection.execute(
      "SELECT COUNT(id) AS total FROM attendances WHERE status_approval = 'Pending'"
    );
    const [kpiDoneResult] = await connection.execute(
      `SELECT COUNT(id) AS total FROM kpi_evaluations WHERE month = ? AND year = ?`,
      [month, year]
    );
    const [payrollFinalResult] = await connection.execute(
      `SELECT COUNT(id) AS total, COALESCE(SUM(gaji_bersih), 0) AS total_thp FROM payroll_final WHERE month = ? AND year = ? AND is_final = 1`,
      [month, year]
    );
    const [expiringContracts] = await connection.execute(
      `SELECT id, nama_lengkap, nik, status_karyawan, DATE_FORMAT(akhir_kontrak, '%Y-%m-%d') AS akhir_kontrak,
              DATEDIFF(akhir_kontrak, CURDATE()) AS days_left
       FROM users
       WHERE role_id != 1 AND is_active = 1 AND akhir_kontrak IS NOT NULL
         AND DATEDIFF(akhir_kontrak, CURDATE()) <= 30
       ORDER BY akhir_kontrak ASC
       LIMIT 10`
    );

    const [pendingDetailsResult] = await connection.execute(`
      SELECT
        p.id, p.tipe_pengajuan, p.tanggal_mulai, p.tanggal_selesai, p.keterangan, p.created_at,
        u.nama_lengkap AS karyawan_name,
        a.nama_lengkap AS atasan_name
      FROM pengajuan p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN users a ON p.atasan_id = a.id
      WHERE p.status_approval = 'Pending'
      ORDER BY p.created_at DESC
      LIMIT 20
    `);

    const totalKaryawan = Number(karyawanResult[0]?.total || 0);
    const kpiEvaluatedCount = Number(kpiDoneResult[0]?.total || 0);
    const pendingPengajuan = Number(pendingPenResult[0]?.total || 0);
    const pendingAttendance = Number(pendingAttResult[0]?.total || 0);

    res.status(200).json({
      success: true,
      data: {
        totalKaryawan,
        totalHadirHariIni: Number(hadirResult[0]?.total || 0),
        totalPengajuanPending: pendingPengajuan,
        totalAbsensiPending: pendingAttendance,
        totalPendingAll: pendingPengajuan + pendingAttendance,
        kpiEvaluatedCount,
        kpiPendingCount: Math.max(0, totalKaryawan - kpiEvaluatedCount),
        payrollFinalCount: Number(payrollFinalResult[0]?.total || 0),
        payrollTotalThp: Number(payrollFinalResult[0]?.total_thp || 0),
        expiringContracts: expiringContracts || [],
        pendingList: pendingDetailsResult.map((item) => ({
          id: item.id,
          karyawan: item.karyawan_name,
          atasan: item.atasan_name || 'Admin',
          tipe: item.tipe_pengajuan,
          tanggal: new Date(item.tanggal_mulai).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
          keterangan: item.keterangan,
          waktu_pengajuan: item.created_at
        }))
      }
    });
  } catch (error) {
    console.error('Error Admin Summary:', error);
    res.status(500).json({ success: false, message: 'Server Error' });
  } finally {
    if (connection) connection.release();
  }
};

// --- Dashboard User Summary (Unified untuk Officer, Manager, Direktur) ---
const getUserDashboardData = async (userId, role) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const today = new Date();
    const currentMonth = today.getMonth() + 1;
    const currentYear = today.getFullYear();

    const settings = await getPayrollSettings(connection);

    const [userRes] = await connection.execute(
      `SELECT u.sisa_cuti, a.nama_lengkap AS atasan_name
       FROM users u
       LEFT JOIN users a ON u.atasan_id = a.id
       WHERE u.id = ?`,
      [userId]
    );
    const sisaCuti = userRes[0]?.sisa_cuti || 0;
    const atasanName = userRes[0]?.atasan_name || 'Admin';

    const [payrollRes] = await connection.execute(
      `SELECT gaji_bersih, lembur, lembur_hours, kpi_score, kpi_grade, kpi_incentive, is_final
       FROM payroll_final
       WHERE user_id = ? AND month = ? AND year = ?`,
      [userId, currentMonth, currentYear]
    );

    let thp = 0;
    let slipStatus = 'Belum Difinalisasi';
    let isSlipReady = false;
    if (payrollRes.length > 0) {
      if (payrollRes[0].is_final === 1) {
        thp = parseFloat(payrollRes[0].gaji_bersih || 0);
        slipStatus = 'Slip Gaji Tersedia';
        isSlipReady = true;
      } else {
        slipStatus = 'Sedang Diproses';
      }
    }

    const [penRes] = await connection.execute(
      "SELECT COUNT(id) AS total FROM pengajuan WHERE user_id = ? AND status_approval = 'Pending'",
      [userId]
    );
    const pendingRequests = Number(penRes[0]?.total || 0);

    // Hitung jumlah bawahan & antrean approval untuk Manager / Direktur
    let subordinateCount = 0;
    let pendingApprovalsCount = 0;
    if (role !== 'Officer') {
      const [subRes] = await connection.execute('SELECT COUNT(id) AS total FROM users WHERE atasan_id = ?', [userId]);
      subordinateCount = Number(subRes[0]?.total || 0);

      const [appPen] = await connection.execute(
        "SELECT COUNT(id) AS total FROM pengajuan WHERE atasan_id = ? AND status_approval = 'Pending'",
        [userId]
      );
      const [appAtt] = await connection.execute(
        "SELECT COUNT(a.id) AS total FROM attendances a JOIN users u ON a.user_id = u.id WHERE u.atasan_id = ? AND a.status_approval = 'Pending'",
        [userId]
      );
      pendingApprovalsCount = Number(appPen[0]?.total || 0) + Number(appAtt[0]?.total || 0);
    }

    const [todayAtt] = await connection.execute(
      `SELECT clock_in, clock_out, tipe_absensi, status_approval FROM attendances WHERE user_id = ? AND DATE(clock_in) = CURDATE()`,
      [userId]
    );
    let attendanceStatus = 'Belum Absen';
    let lastLogText = 'Hari ini belum ada data';
    let attendanceTipe = '';
    let attendanceApproval = '';
    if (todayAtt.length > 0) {
      const att = todayAtt[0];
      attendanceTipe = att.tipe_absensi;
      attendanceApproval = att.status_approval;
      if (att.clock_out) {
        attendanceStatus = 'Sudah Pulang';
        lastLogText = `Masuk: ${formatTime(att.clock_in)} • Pulang: ${formatTime(att.clock_out)}`;
      } else {
        attendanceStatus = 'Sudah Absen Masuk';
        lastLogText = `Masuk: ${formatTime(att.clock_in)}`;
      }
    }

    const [historyRes] = await connection.execute(
      `SELECT clock_in, clock_out, tipe_absensi, status_approval FROM attendances WHERE user_id = ? ORDER BY clock_in DESC LIMIT 10`,
      [userId]
    );
    const recentLogs = historyRes.map((log) => {
      const clockIn = new Date(log.clock_in);
      const [sh, sm] = String(settings.work_start_time || '08:15:00').split(':').map(Number);
      const isLate = clockIn.getHours() > sh || (clockIn.getHours() === sh && clockIn.getMinutes() > sm);
      return {
        tanggal: clockIn.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' }),
        masuk: formatTime(log.clock_in),
        pulang: log.clock_out ? formatTime(log.clock_out) : '--:--',
        tipe: log.tipe_absensi,
        approval: log.status_approval,
        status: log.status_approval === 'Rejected' ? 'Ditolak' : isLate ? 'Terlambat' : 'Tepat Waktu'
      };
    });

    const [kpiRows] = await connection.execute(
      `SELECT total_score, grade, incentive_percent, incentive_amount, status
       FROM kpi_evaluations WHERE user_id = ? AND month = ? AND year = ?`,
      [userId, currentMonth, currentYear]
    );

    const [lemburRows] = await connection.execute(
      `SELECT jam_mulai, jam_selesai FROM pengajuan
       WHERE user_id = ? AND tipe_pengajuan = 'Lembur' AND status_approval = 'Approved'
         AND MONTH(tanggal_mulai) = ? AND YEAR(tanggal_mulai) = ?`,
      [userId, currentMonth, currentYear]
    );
    let approvedOvertimeHours = 0;
    for (const l of lemburRows) {
      if (!l.jam_mulai || !l.jam_selesai) {
        approvedOvertimeHours += 2;
      } else {
        const [h1, m1] = String(l.jam_mulai).split(':').map(Number);
        const [h2, m2] = String(l.jam_selesai).split(':').map(Number);
        let mins = h2 * 60 + m2 - (h1 * 60 + m1);
        if (mins <= 0) mins += 24 * 60;
        approvedOvertimeHours += mins / 60;
      }
    }

    return {
      sisaCuti,
      atasanName,
      thp,
      slipStatus,
      isSlipReady,
      pendingRequests,
      subordinateCount,
      pendingApprovalsCount,
      attendanceStatus,
      attendanceTipe,
      attendanceApproval,
      lastLogText,
      recentLogs,
      approvedOvertimeHours: Number(approvedOvertimeHours.toFixed(1)),
      latestKpi: kpiRows.length > 0 ? {
        evaluated: true,
        score: Number(kpiRows[0].total_score),
        grade: kpiRows[0].grade,
        incentivePercent: Number(kpiRows[0].incentive_percent),
        incentiveAmount: Number(kpiRows[0].incentive_amount),
        status: kpiRows[0].status
      } : null,
      officeConfig: {
        latitude: Number(settings.office_lat),
        longitude: Number(settings.office_lng),
        radiusMeters: Number(settings.office_radius_m || 100)
      }
    };
  } finally {
    if (connection) connection.release();
  }
};

exports.getUnifiedUserSummary = async (req, res) => {
  try {
    const data = await getUserDashboardData(req.user.id, req.user.role);
    res.status(200).json({ success: true, data });
  } catch (e) {
    console.error('Error getUnifiedUserSummary:', e);
    res.status(500).json({ success: false, message: 'Gagal memuat ringkasan dashboard' });
  }
};

exports.getOfficerSummary = async (req, res) => {
  try {
    const data = await getUserDashboardData(req.user.id, req.user.role);
    res.status(200).json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false });
  }
};
exports.getManagerSummary = async (req, res) => {
  try {
    const data = await getUserDashboardData(req.user.id, req.user.role);
    res.status(200).json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false });
  }
};
exports.getDirekturSummary = async (req, res) => {
  try {
    const data = await getUserDashboardData(req.user.id, req.user.role);
    res.status(200).json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false });
  }
};
