const pool = require('../config/database');
const {
  calculatePPh21TER,
  calculatePPh21Annual,
  computeBpjs,
  calculateProgressiveOvertime,
  BPJS_CAPS,
  getJpCap,
} = require('../utils/taxCalculator');
const pdfGenerator = require('../utils/pdfGenerator');
const { getPayrollSettings } = require('./kpiController');
const { getMonthWorkdayMeta } = require('../utils/workdayCalc');
const { logAudit, notifyUser } = require('../utils/auditLogger');

const parseHoursDiff = (jamMulai, jamSelesai) => {
  if (!jamMulai || !jamSelesai) return 2.0; // Fallback default jika jam tidak diisi
  const [h1, m1] = String(jamMulai).split(':').map(Number);
  const [h2, m2] = String(jamSelesai).split(':').map(Number);
  if ([h1, m1, h2, m2].some((v) => Number.isNaN(v))) return 2.0;
  let mins = h2 * 60 + m2 - (h1 * 60 + m1);
  if (mins <= 0) mins += 24 * 60;
  return Number((mins / 60).toFixed(2));
};

const getAttendanceDetails = async (connection, userId, month, year) => {
  const [attRows] = await connection.execute(
    `SELECT COUNT(id) AS total_hadir
     FROM attendances
     WHERE user_id = ? AND status_approval = 'Approved' AND MONTH(clock_in) = ? AND YEAR(clock_in) = ?`,
    [userId, month, year]
  );

  const [penRows] = await connection.execute(
    `SELECT tipe_pengajuan, COUNT(*) AS jumlah
     FROM pengajuan
     WHERE user_id = ? AND status_approval = 'Approved' AND MONTH(tanggal_mulai) = ? AND YEAR(tanggal_mulai) = ?
     GROUP BY tipe_pengajuan`,
    [userId, month, year]
  );

  const [lemburRows] = await connection.execute(
    `SELECT jam_mulai, jam_selesai
     FROM pengajuan
     WHERE user_id = ? AND tipe_pengajuan = 'Lembur' AND status_approval = 'Approved'
       AND MONTH(tanggal_mulai) = ? AND YEAR(tanggal_mulai) = ?`,
    [userId, month, year]
  );

  let lemburHours = 0;
  for (const l of lemburRows) {
    lemburHours += parseHoursDiff(l.jam_mulai, l.jam_selesai);
  }
  lemburHours = Number(lemburHours.toFixed(2));

  const penMap = {};
  penRows.forEach((r) => {
    penMap[r.tipe_pengajuan] = r.jumlah;
  });

  return {
    total_hadir_raw: attRows[0]?.total_hadir || 0,
    cuti: penMap['Cuti'] || 0,
    sakit: penMap['Izin Sakit'] || 0,
    izin: penMap['Izin Biasa'] || 0,
    wfh: penMap['WFH'] || 0,
    lembur: penMap['Lembur'] || 0,
    lembur_hours: lemburHours
  };
};

// Fungsi hitung utama (Otomatis dari Absensi Approved + Lembur Approved + KPI + BPJS + PPh21 TER)
const calculateLogic = async (connection, user, currentMonth, currentYear, cachedSettings = null) => {
  const settings = cachedSettings || (await getPayrollSettings(connection));
  const gajiPokok = parseFloat(user.gaji_pokok || 0);
  const tunjTetap = parseFloat(user.tunjangan_tetap || 0);
  const attDetails = await getAttendanceDetails(connection, user.id, currentMonth, currentYear);

  const [adjRows] = await connection.execute(
    `SELECT * FROM payroll_adjustments WHERE user_id = ? AND month = ? AND year = ?`,
    [user.id, currentMonth, currentYear]
  );
  const adj = adjRows.length > 0 ? adjRows[0] : {};

  const isHadirManual = adj.hadir_manual !== null && adj.hadir_manual >= 0 && adj.hadir_manual !== undefined;
  const totalHadir = isHadirManual ? Number(adj.hadir_manual) : attDetails.total_hadir_raw;

  const tunjKom =
    adj.tunj_kom_override !== null && adj.tunj_kom_override !== undefined
      ? parseFloat(adj.tunj_kom_override)
      : Number(settings.comm_allowance || 1000000);
  const tunjTrans = totalHadir * Number(settings.transport_per_day || 20000);

  // 1. Otomatis Hitung Uang Lembur Progresif (PP 35/2021) per pengajuan lembur approved
  const divisor = Math.max(1, Number(settings.overtime_divisor || 173));
  const hourlyRate = (gajiPokok + tunjTetap) / divisor;
  const otCalc = calculateProgressiveOvertime(hourlyRate, attDetails.lembur_hours, false);
  const uangLembur = otCalc.amount;

  // 2. Otomatis Hitung Insentif KPI dari tabel kpi_evaluations
  const [kpiRows] = await connection.execute(
    `SELECT total_score, grade, incentive_percent, incentive_amount, status
     FROM kpi_evaluations
     WHERE user_id = ? AND month = ? AND year = ?`,
    [user.id, currentMonth, currentYear]
  );
  let kpiScore = 0;
  let kpiGrade = '-';
  let kpiIncentive = 0;
  let kpiStatus = 'Belum Dinilai';
  if (kpiRows.length > 0) {
    kpiScore = Number(kpiRows[0].total_score || 0);
    kpiGrade = kpiRows[0].grade || '-';
    kpiIncentive = Number(kpiRows[0].incentive_amount || 0);
    kpiStatus = kpiRows[0].status || 'Final';
  }

  let totalBruto = gajiPokok + tunjTetap + tunjKom + tunjTrans + uangLembur + kpiIncentive;
  const basisBPJS = gajiPokok + tunjTetap;
  let brutoPajak = totalBruto;

  const pendapatan = [
    { name: 'Gaji Pokok', amount: gajiPokok },
    { name: 'Tunjangan Tetap', amount: tunjTetap },
    { name: 'Tunjangan Komunikasi', amount: tunjKom },
    { name: 'Tunjangan Transportasi', amount: tunjTrans }
  ];
  if (uangLembur > 0) {
    pendapatan.push({ name: `Uang Lembur (${attDetails.lembur_hours} jam)`, amount: uangLembur });
  }
  if (kpiIncentive > 0) {
    pendapatan.push({ name: `Insentif KPI (Grade ${kpiGrade})`, amount: kpiIncentive });
  }

  const bonus = parseFloat(adj.bonus || 0);
  const thr = parseFloat(adj.thr || 0);
  if (bonus > 0) {
    totalBruto += bonus;
    brutoPajak += bonus;
    pendapatan.push({ name: 'Bonus Tambahan', amount: bonus });
  }
  if (thr > 0) {
    totalBruto += thr;
    brutoPajak += thr;
    pendapatan.push({ name: 'THR', amount: thr });
  }

  const potongan = [];
  const bpjs = computeBpjs(basisBPJS, user.status_jp, currentMonth, currentYear);
  potongan.push({ name: 'BPJS Ketenagakerjaan (JHT)', amount: bpjs.jht_kar });
  potongan.push({ name: 'BPJS Jaminan Pensiun (JP)', amount: bpjs.jp_kar });
  potongan.push({ name: 'BPJS Kesehatan', amount: bpjs.kes_kar });

  brutoPajak += bpjs.jkk + bpjs.jkm + bpjs.kes_pt;

  const fullStatus = `${user.status_pernikahan || 'TK'}/${user.jumlah_tanggungan || 0}`;
  const pphObj = calculatePPh21TER(brutoPajak, fullStatus);
  const isPphManual = adj.pph21_manual !== null && adj.pph21_manual >= 0 && adj.pph21_manual !== undefined;
  let finalPph21 = pphObj.pph;
  let pphMethod = 'TER Bulanan';
  let pphLabel = 'PPh 21 (TER)';

  // Rekonsiliasi PPh 21 Masa Pajak Terakhir (Desember) — PMK 168/2023
  if (!isPphManual && Number(currentMonth) === 12) {
    const [ytdRows] = await connection.execute(
      `SELECT COUNT(*) AS months_count,
              COALESCE(SUM(total_bruto), 0) AS sum_bruto,
              COALESCE(SUM(potongan_bpjs_tk), 0) AS sum_jht_kar,
              COALESCE(SUM(potongan_bpjs_jp), 0) AS sum_jp_kar,
              COALESCE(SUM(potongan_pph21), 0) AS sum_pph_paid
       FROM payroll_final
       WHERE user_id = ? AND year = ? AND month < 12 AND is_final = 1`,
      [user.id, currentYear]
    );

    const ytd = ytdRows[0] || {};
    const prevMonths = Number(ytd.months_count || 0);
    if (prevMonths > 0) {
      const annual = calculatePPh21Annual({
        annualBruto: Number(ytd.sum_bruto || 0) + brutoPajak,
        annualJhtKar: Number(ytd.sum_jht_kar || 0) + bpjs.jht_kar,
        annualJpKar: Number(ytd.sum_jp_kar || 0) + bpjs.jp_kar,
        statusString: fullStatus,
        monthsWorked: prevMonths + 1,
      });
      finalPph21 = Math.max(0, annual.pph_annual - Number(ytd.sum_pph_paid || 0));
      pphMethod = 'PMK 168/2023 (Rekon Des)';
      pphLabel = 'PPh 21 (Rekon Des)';
    }
  } else if (isPphManual) {
    finalPph21 = parseFloat(adj.pph21_manual);
    pphMethod = 'Override Manual';
  }
  if (finalPph21 > 0) potongan.push({ name: pphLabel, amount: finalPph21 });

  const potonganPinjaman = parseFloat(adj.pinjaman || 0);
  const potonganLain = parseFloat(adj.potongan_lain || 0);
  if (potonganPinjaman > 0) potongan.push({ name: 'Pinjaman', amount: potonganPinjaman });
  if (potonganLain > 0) potongan.push({ name: 'Potongan Lain', amount: potonganLain });

  let totalPengurang = potongan.reduce((sum, item) => sum + item.amount, 0);
  if (adj.total_pengurang_manual !== null && adj.total_pengurang_manual >= 0 && adj.total_pengurang_manual !== undefined) {
    totalPengurang = parseFloat(adj.total_pengurang_manual);
  }

  let gajiBersih = totalBruto - totalPengurang;
  if (adj.gaji_bersih_manual !== null && adj.gaji_bersih_manual >= 0 && adj.gaji_bersih_manual !== undefined) {
    gajiBersih = parseFloat(adj.gaji_bersih_manual);
  }

  return {
    user_id: user.id,
    nama: user.nama_lengkap,
    nik: user.nik,
    role_name: user.role_name || '',
    unit_bisnis: user.unit_bisnis || '-',
    nama_bank: user.nama_bank,
    no_rekening: user.no_rekening,
    gaji_pokok: gajiPokok,
    tunjangan_tetap: tunjTetap,
    tunjangan_komunikasi: tunjKom,
    tunjangan_transport: tunjTrans,
    total_hadir: totalHadir,
    is_hadir_manual: isHadirManual,
    lembur_count: attDetails.lembur,
    lembur_hours: attDetails.lembur_hours,
    lembur_amount: uangLembur,
    kpi_score: kpiScore,
    kpi_grade: kpiGrade,
    kpi_status: kpiStatus,
    kpi_incentive: kpiIncentive,
    bruto: totalBruto,
    bonus,
    thr,
    pph21: finalPph21,
    pph21_manual: isPphManual ? parseFloat(adj.pph21_manual) : -1,
    pph_method: pphMethod,
    ptkp_status: fullStatus,
    ter_code: pphObj.ter_code,
    ter_tarif: pphObj.tarif,
    ter_tarif_pct: pphObj.tarif_pct,
    bruto_pajak: Math.round(brutoPajak),
    bpjs_total: bpjs.total_kar,
    bpjs_detail: bpjs,
    pendapatan,
    potongan,
    total_pengurang: totalPengurang,
    gaji_bersih: gajiBersih
  };
};

exports.calculateLogic = calculateLogic;

const getPeriod = (req) => {
  const today = new Date();
  const month = parseInt(req.query?.month || req.body?.month || (today.getMonth() + 1), 10);
  const year = parseInt(req.query?.year || req.body?.year || today.getFullYear(), 10);
  return { currentMonth: month, currentYear: year };
};

exports.getSettings = async (req, res) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const settings = await getPayrollSettings(connection);
    res.status(200).json({ success: true, data: settings });
  } catch (error) {
    console.error('Error getSettings:', error);
    res.status(500).json({ success: false, message: 'Gagal memuat pengaturan payroll.' });
  } finally {
    if (connection) connection.release();
  }
};

exports.updateSettings = async (req, res) => {
  const {
    overtime_divisor,
    overtime_multiplier,
    kpi_grade_a_pct,
    kpi_grade_b_pct,
    kpi_grade_c_pct,
    kpi_grade_d_pct,
    transport_per_day,
    comm_allowance,
    work_start_time,
    office_lat,
    office_lng,
    office_radius_m
  } = req.body;

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.execute(
      `UPDATE payroll_settings SET
        overtime_divisor = COALESCE(?, overtime_divisor),
        overtime_multiplier = COALESCE(?, overtime_multiplier),
        kpi_grade_a_pct = COALESCE(?, kpi_grade_a_pct),
        kpi_grade_b_pct = COALESCE(?, kpi_grade_b_pct),
        kpi_grade_c_pct = COALESCE(?, kpi_grade_c_pct),
        kpi_grade_d_pct = COALESCE(?, kpi_grade_d_pct),
        transport_per_day = COALESCE(?, transport_per_day),
        comm_allowance = COALESCE(?, comm_allowance),
        work_start_time = COALESCE(?, work_start_time),
        office_lat = COALESCE(?, office_lat),
        office_lng = COALESCE(?, office_lng),
        office_radius_m = COALESCE(?, office_radius_m)
       WHERE id = 1`,
      [
        overtime_divisor ?? null,
        overtime_multiplier ?? null,
        kpi_grade_a_pct ?? null,
        kpi_grade_b_pct ?? null,
        kpi_grade_c_pct ?? null,
        kpi_grade_d_pct ?? null,
        transport_per_day ?? null,
        comm_allowance ?? null,
        work_start_time ?? null,
        office_lat ?? null,
        office_lng ?? null,
        office_radius_m ?? null
      ]
    );
    const updated = await getPayrollSettings(connection);
    await logAudit(req, 'PAYROLL_SETTINGS_UPDATE', 'payroll_settings', 1, 'Memperbarui rumus otomatis & lokasi kantor');
    res.status(200).json({ success: true, message: 'Pengaturan payroll & absensi disimpan.', data: updated });
  } catch (error) {
    console.error('Error updateSettings:', error);
    res.status(500).json({ success: false, message: 'Gagal menyimpan pengaturan.' });
  } finally {
    if (connection) connection.release();
  }
};

exports.calculatePayroll = async (req, res) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const { currentMonth, currentYear } = getPeriod(req);
    const settings = await getPayrollSettings(connection);
    const workdayMeta = await getMonthWorkdayMeta(connection, currentMonth, currentYear);
    const [users] = await connection.execute(
      `SELECT u.*, r.name AS role_name, r.gaji_pokok, r.tunjangan_tetap, d.name AS unit_bisnis
       FROM users u
       LEFT JOIN roles r ON u.role_id = r.id
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE u.role_id != 1
       ORDER BY u.nama_lengkap ASC`
    );

    const payrollData = [];
    for (const user of users) {
      const data = await calculateLogic(connection, user, currentMonth, currentYear, settings);
      payrollData.push(data);
    }

    const [finalCheck] = await connection.execute(
      `SELECT 1 FROM payroll_final WHERE month = ? AND year = ? AND is_final = 1 LIMIT 1`,
      [currentMonth, currentYear]
    );

    res.status(200).json({
      success: true,
      data: payrollData,
      is_final: finalCheck.length > 0,
      periode: `${currentMonth}/${currentYear}`,
      settings,
      compliance: {
        bpjs_kes_cap: BPJS_CAPS.KESEHATAN_MAX,
        bpjs_jp_cap: getJpCap(currentMonth, currentYear),
        overtime_mode: 'PP 35/2021 Progresif (1.5x jam-1, 2x jam-2 dst)',
        pph_mode: Number(currentMonth) === 12 ? 'PMK 168/2023 (Rekon Tahunan Des)' : 'PP 58/2023 (TER Bulanan)',
      },
      workday_meta: {
        workdays_in_month: workdayMeta.workdays_in_month,
        workdays_elapsed: workdayMeta.workdays_elapsed,
        holidays_in_month: workdayMeta.holidays_in_month,
        holiday_list: workdayMeta.holiday_list
      }
    });
  } catch (error) {
    console.error('Error calculatePayroll:', error);
    res.status(500).json({ success: false, message: 'Server Error' });
  } finally {
    if (connection) connection.release();
  }
};

exports.updatePayrollDeduction = async (req, res) => {
  const { user_id, field, value } = req.body;
  let connection;
  try {
    const allowedFields = [
      'potongan_lain',
      'potongan_pinjaman',
      'pinjaman',
      'lain',
      'hadir_manual',
      'tunj_kom_override',
      'total_pengurang_manual',
      'gaji_bersih_manual',
      'bonus',
      'thr'
    ];
    let dbColumn = field;
    if (field === 'pinjaman' || field === 'potongan_pinjaman') dbColumn = 'pinjaman';
    if (field === 'lain' || field === 'potongan_lain') dbColumn = 'potongan_lain';
    if (field === 'thp') dbColumn = 'gaji_bersih_manual';
    if (field === 'total_potongan') dbColumn = 'total_pengurang_manual';

    if (!allowedFields.includes(field)) {
      return res.status(400).json({ success: false, message: `Invalid field: ${field}` });
    }

    connection = await pool.getConnection();
    const { currentMonth, currentYear } = getPeriod(req);
    const sql = `INSERT INTO payroll_adjustments (user_id, month, year, ${dbColumn}) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE ${dbColumn} = VALUES(${dbColumn})`;
    await connection.execute(sql, [user_id, currentMonth, currentYear, value]);
    await logAudit(req, 'PAYROLL_ADJUSTMENT', 'payroll', user_id, `Ubah ${dbColumn} = ${value} periode ${currentMonth}/${currentYear}`);
    res.status(200).json({ success: true, message: 'Updated' });
  } catch (error) {
    console.error('Error updatePayrollDeduction:', error);
    res.status(500).json({ success: false });
  } finally {
    if (connection) connection.release();
  }
};

exports.savePayroll = async (req, res) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const { currentMonth, currentYear } = getPeriod(req);
    const settings = await getPayrollSettings(connection);

    await connection.beginTransaction();
    const [users] = await connection.execute(
      `SELECT u.*, r.name AS role_name, r.gaji_pokok, r.tunjangan_tetap, d.name AS unit_bisnis
       FROM users u
       LEFT JOIN roles r ON u.role_id = r.id
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE u.role_id != 1`
    );

    for (const user of users) {
      const data = await calculateLogic(connection, user, currentMonth, currentYear, settings);
      const sql = `
        INSERT INTO payroll_final (
          user_id, month, year, gaji_pokok, tunjangan_tetap, tunjangan_transport,
          tunjangan_komunikasi, lembur, bonus, thr, total_hadir, total_bruto,
          total_pengurang, gaji_bersih, nama_bank, no_rekening,
          kpi_score, kpi_grade, kpi_incentive, lembur_hours, is_final
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
        ON DUPLICATE KEY UPDATE
          gaji_pokok = VALUES(gaji_pokok),
          tunjangan_tetap = VALUES(tunjangan_tetap),
          tunjangan_transport = VALUES(tunjangan_transport),
          tunjangan_komunikasi = VALUES(tunjangan_komunikasi),
          lembur = VALUES(lembur),
          bonus = VALUES(bonus),
          thr = VALUES(thr),
          total_hadir = VALUES(total_hadir),
          total_bruto = VALUES(total_bruto),
          total_pengurang = VALUES(total_pengurang),
          gaji_bersih = VALUES(gaji_bersih),
          nama_bank = VALUES(nama_bank),
          no_rekening = VALUES(no_rekening),
          kpi_score = VALUES(kpi_score),
          kpi_grade = VALUES(kpi_grade),
          kpi_incentive = VALUES(kpi_incentive),
          lembur_hours = VALUES(lembur_hours),
          is_final = 1
      `;
      const [result] = await connection.execute(sql, [
        data.user_id,
        currentMonth,
        currentYear,
        data.gaji_pokok,
        data.tunjangan_tetap,
        data.tunjangan_transport,
        data.tunjangan_komunikasi,
        data.lembur_amount,
        data.bonus,
        data.thr,
        data.total_hadir,
        data.bruto,
        data.total_pengurang,
        data.gaji_bersih,
        data.nama_bank,
        data.no_rekening,
        data.kpi_score,
        data.kpi_grade,
        data.kpi_incentive,
        data.lembur_hours
      ]);

      let payrollId = result.insertId;
      if (payrollId === 0) {
        const [rows] = await connection.execute(
          'SELECT id FROM payroll_final WHERE user_id = ? AND month = ? AND year = ?',
          [data.user_id, currentMonth, currentYear]
        );
        payrollId = rows[0].id;
      }

      await connection.execute('DELETE FROM payroll_transaction_details WHERE payroll_final_id = ?', [payrollId]);

      for (const p of data.pendapatan) {
        await connection.execute(
          'INSERT INTO payroll_transaction_details (payroll_final_id, component_name, type, amount) VALUES (?, ?, ?, ?)',
          [payrollId, p.name, 'earning', p.amount]
        );
      }
      for (const p of data.potongan) {
        await connection.execute(
          'INSERT INTO payroll_transaction_details (payroll_final_id, component_name, type, amount) VALUES (?, ?, ?, ?)',
          [payrollId, p.name, 'deduction', p.amount]
        );
      }
    }
    await connection.commit();
    await logAudit(req, 'PAYROLL_FINALIZE', 'payroll', `${currentMonth}/${currentYear}`, `Finalisasi payroll periode ${currentMonth}/${currentYear}`);
    const [activeEmps] = await connection.execute('SELECT id FROM users WHERE role_id != 1 AND is_active = 1');
    for (const emp of activeEmps) {
      await notifyUser(emp.id, 'Slip Gaji Tersedia', `Slip gaji periode ${currentMonth}/${currentYear} sudah final & siap diunduh.`, 'success', 'kpi_slip');
    }
    res.status(200).json({ success: true, message: 'Payroll berhasil difinalisasi secara otomatis.' });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error('Error savePayroll:', error);
    res.status(500).json({ success: false, message: 'Gagal menyimpan payroll.' });
  } finally {
    if (connection) connection.release();
  }
};

exports.resetPayroll = async (req, res) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const { currentMonth, currentYear } = getPeriod(req);
    await connection.execute(`UPDATE payroll_final SET is_final = 0 WHERE month = ? AND year = ?`, [
      currentMonth,
      currentYear
    ]);
    await logAudit(req, 'PAYROLL_RESET', 'payroll', `${currentMonth}/${currentYear}`, `Reset status final payroll periode ${currentMonth}/${currentYear}`);
    res.status(200).json({ success: true, message: 'Payroll di-reset.' });
  } catch (error) {
    res.status(500).json({ success: false });
  } finally {
    if (connection) connection.release();
  }
};

exports.getMyPayrollStatus = async (req, res) => {
  const userId = req.user.id;
  let connection;
  try {
    connection = await pool.getConnection();
    const { currentMonth, currentYear } = getPeriod(req);
    const [rows] = await connection.execute(
      `SELECT id, gaji_bersih, total_bruto, total_pengurang, lembur, lembur_hours, kpi_score, kpi_grade, kpi_incentive, total_hadir, is_final
       FROM payroll_final
       WHERE user_id = ? AND month = ? AND year = ?`,
      [userId, currentMonth, currentYear]
    );
    if (rows.length > 0) {
      const p = rows[0];
      const [details] = await connection.execute(
        'SELECT component_name, type, amount FROM payroll_transaction_details WHERE payroll_final_id = ?',
        [p.id]
      );
      return res.status(200).json({
        success: true,
        data: {
          thp: Number(p.gaji_bersih || 0),
          total_bruto: Number(p.total_bruto || 0),
          total_pengurang: Number(p.total_pengurang || 0),
          lembur: Number(p.lembur || 0),
          lembur_hours: Number(p.lembur_hours || 0),
          kpi_score: Number(p.kpi_score || 0),
          kpi_grade: p.kpi_grade || '-',
          kpi_incentive: Number(p.kpi_incentive || 0),
          total_hadir: Number(p.total_hadir || 0),
          is_final: p.is_final === 1,
          month: currentMonth,
          year: currentYear,
          pendapatan: details.filter((d) => d.type === 'earning'),
          potongan: details.filter((d) => d.type === 'deduction')
        }
      });
    }
    res.status(200).json({
      success: true,
      data: {
        thp: 0,
        is_final: false,
        month: currentMonth,
        year: currentYear,
        pendapatan: [],
        potongan: []
      }
    });
  } catch (error) {
    res.status(500).json({ success: false });
  } finally {
    if (connection) connection.release();
  }
};

exports.downloadSlip = async (req, res) => {
  const userId = req.user.id;
  let connection;
  try {
    connection = await pool.getConnection();
    const { currentMonth, currentYear } = getPeriod(req);
    const [users] = await connection.execute(
      `SELECT u.*, r.name AS role_name, d.name AS unit_bisnis, a.nama_lengkap AS atasan_name
       FROM users u
       LEFT JOIN roles r ON u.role_id = r.id
       LEFT JOIN departments d ON u.department_id = d.id
       LEFT JOIN users a ON u.atasan_id = a.id
       WHERE u.id = ?`,
      [userId]
    );
    if (users.length === 0) return res.status(404).send('User not found');
    const user = users[0];
    const [payrollRows] = await connection.execute(
      `SELECT * FROM payroll_final WHERE user_id = ? AND month = ? AND year = ? AND is_final = 1`,
      [userId, currentMonth, currentYear]
    );
    if (payrollRows.length === 0) return res.status(404).send('Slip belum final.');
    const payroll = payrollRows[0];

    const [details] = await connection.execute(
      'SELECT * FROM payroll_transaction_details WHERE payroll_final_id = ?',
      [payroll.id]
    );
    const pendapatan = details.filter((d) => d.type === 'earning');
    const potongan = details.filter((d) => d.type === 'deduction');

    const attSummary = await getAttendanceDetails(connection, userId, currentMonth, currentYear);
    const data = {
      ...payroll,
      user_id: user.id,
      nama: user.nama_lengkap,
      nik: user.nik,
      role: user.role_name,
      unit_bisnis: user.unit_bisnis,
      nama_bank: user.nama_bank,
      no_rekening: user.no_rekening,
      atasan_name: user.atasan_name || 'Admin',
      periode: `${currentMonth}/${currentYear}`,
      pendapatan,
      potongan,
      absensi: {
        hadir: payroll.total_hadir,
        izin: attSummary.izin,
        sakit: attSummary.sakit,
        cuti: attSummary.cuti,
        wfh: attSummary.wfh,
        lembur: attSummary.lembur,
        alpa: payroll.alpha || 0
      },
      total_pengurang: payroll.total_pengurang,
      gaji_bersih: payroll.gaji_bersih,
      total_bruto: payroll.total_bruto
    };
    const pdfBuffer = await pdfGenerator.createPDF(data);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=SlipGaji_${user.nik}.pdf`);
    res.send(pdfBuffer);
  } catch (error) {
    console.error(error);
    res.status(500).send('Error');
  } finally {
    if (connection) connection.release();
  }
};
