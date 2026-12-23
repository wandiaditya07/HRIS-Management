/* eslint-disable @typescript-eslint/no-explicit-any */
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import {
  PERMISSION_CATALOG,
  addNotif,
  buildUserObject,
  calcBpjs,
  calcLembur,
  countWorkdays,
  ensureDemoDb,
  getSettingsMap,
  hashPassword,
  haversineMeters,
  logAudit,
  qAll,
  qLastId,
  qOne,
  qRun,
} from './demoDb';

const pad = (n: number) => String(n).padStart(2, '0');
const nowParts = () => {
  const d = new Date();
  return {
    d,
    month: d.getMonth() + 1,
    year: d.getFullYear(),
    dateStr: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    ts: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
  };
};

function parseBody(data: any): any {
  if (!data) return {};
  if (typeof data === 'string') {
    try { return JSON.parse(data); } catch { return {}; }
  }
  return data;
}

function makeRes(config: InternalAxiosRequestConfig, status: number, data: any, headers: Record<string, string> = {}): AxiosResponse {
  return {
    data,
    status,
    statusText: status >= 200 && status < 300 ? 'OK' : 'Error',
    headers,
    config,
  };
}

function makeErr(config: InternalAxiosRequestConfig, status: number, message: string) {
  const err: any = new Error(message);
  err.isAxiosError = true;
  err.config = config;
  err.response = makeRes(config, status, { success: false, message });
  return err;
}

function decodeTokenUser(config: InternalAxiosRequestConfig) {
  const auth = String(config.headers?.Authorization || config.headers?.authorization || '');
  const m = auth.match(/^Bearer\s+demo\.(\d+)\./i);
  if (!m) return null;
  const row = qOne('SELECT * FROM users WHERE id = ? AND is_active = 1', [Number(m[1])]);
  return buildUserObject(row);
}

function getAttendanceSummary(userId: number, month: number, year: number) {
  const ov = qOne<any>('SELECT * FROM attendance_overrides WHERE user_id = ? AND month = ? AND year = ?', [userId, month, year]);
  const ym = `${year}-${pad(month)}`;
  const atts = qAll<any>("SELECT * FROM attendances WHERE user_id = ? AND clock_in LIKE ? AND status_approval = 'Approved'", [userId, `${ym}%`]);
  const st = getSettingsMap();
  const startTime = String(st.work_start_time || '08:15:00').slice(0, 5);
  const autoHadir = atts.length;
  const autoTerlambat = atts.filter((a) => String(a.clock_in).slice(11, 16) > startTime).length;
  const reqs = qAll<any>("SELECT * FROM pengajuan WHERE user_id = ? AND tanggal_mulai LIKE ? AND status_approval = 'Approved'", [userId, `${ym}%`]);
  const autoSakit = reqs.filter((q) => q.tipe_pengajuan === 'Izin Sakit').length;
  const autoIzin = reqs.filter((q) => q.tipe_pengajuan === 'Izin Biasa').length;
  const autoCuti = reqs.filter((q) => q.tipe_pengajuan === 'Cuti' || q.tipe_pengajuan === 'Cuti Khusus').length;
  const wm = countWorkdays(month, year);
  const dNow = new Date();
  const elapsed = (year < dNow.getFullYear() || (year === dNow.getFullYear() && month < dNow.getMonth() + 1))
    ? wm.workdays_in_month
    : Math.max(autoHadir + autoSakit + autoIzin + autoCuti, Math.round(wm.workdays_in_month * Math.min(1, dNow.getDate() / wm.days_in_month)));
  if (ov) {
    return {
      total_hadir: Number(ov.hadir),
      total_terlambat: Number(ov.terlambat),
      total_sakit: Number(ov.sakit),
      total_izin: Number(ov.izin),
      total_cuti: Number(ov.cuti),
      alpha_days: Number(ov.alpha),
    };
  }
  const alpha = Math.max(0, elapsed - (autoHadir + autoSakit + autoIzin + autoCuti));
  return {
    total_hadir: autoHadir,
    total_terlambat: autoTerlambat,
    total_sakit: autoSakit,
    total_izin: autoIzin,
    total_cuti: autoCuti,
    alpha_days: alpha,
  };
}

function computeKpiRow(userRow: any, month: number, year: number, viewerId: number) {
  const u = buildUserObject(userRow)!;
  const att = getAttendanceSummary(u.id, month, year);
  const st = getSettingsMap();
  const wm = countWorkdays(month, year);
  const denom = Math.max(1, att.total_hadir + att.alpha_days + att.total_sakit + att.total_izin);
  const liveAttScore = Math.max(0, Math.min(100, Math.round(((att.total_hadir / denom) * 100) - att.total_terlambat * 2)));
  const saved = qOne<any>('SELECT * FROM kpi_evaluations WHERE user_id = ? AND month = ? AND year = ?', [u.id, month, year]);
  const attendance_score = saved ? Number(saved.attendance_score) : liveAttScore;
  const productivity_score = saved ? Number(saved.productivity_score) : 0;
  const quality_score = saved ? Number(saved.quality_score) : 0;
  const teamwork_score = saved ? Number(saved.teamwork_score) : 0;
  const total_score = saved ? Number(saved.total_score) : 0;
  const grade = saved ? saved.grade : '-';
  const incentive_percent = grade === 'A' ? st.kpi_grade_a_pct : grade === 'B' ? st.kpi_grade_b_pct : grade === 'C' ? st.kpi_grade_c_pct : grade === 'D' ? st.kpi_grade_d_pct : 0;
  const incentive_amount = saved ? Math.round(u.gaji_pokok * (incentive_percent / 100)) : 0;
  return {
    user_id: u.id,
    nik: u.nik,
    nama_lengkap: u.nama_lengkap,
    jabatan: u.jabatan,
    role_name: u.role_name,
    department_name: u.department_name,
    gaji_pokok: u.gaji_pokok,
    is_self: u.id === viewerId,
    evaluated: Boolean(saved),
    kpi_status: saved ? saved.kpi_status : 'Belum Dinilai',
    attendance_score,
    live_attendance_score: liveAttScore,
    approved_hadir: att.total_hadir,
    late_count: att.total_terlambat,
    workdays_in_month: wm.workdays_in_month,
    productivity_score,
    quality_score,
    teamwork_score,
    total_score,
    grade,
    incentive_percent,
    incentive_amount,
    notes: saved?.notes || '',
  };
}

function calculatePayrollAll(month: number, year: number) {
  const st = getSettingsMap();
  const wm = countWorkdays(month, year);
  const ym = `${year}-${pad(month)}`;
  const isFinal = Boolean(qOne('SELECT 1 FROM payroll_finals WHERE month = ? AND year = ?', [month, year]));
  const users = qAll<any>('SELECT u.* FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name != ? AND u.is_active = 1 ORDER BY u.id', ['Admin']);
  const rows = users.map((uRow) => {
    const u = buildUserObject(uRow)!;
    const att = getAttendanceSummary(u.id, month, year);
    const otRow = qOne<{ h: number }>("SELECT COALESCE(SUM(hours), 0) AS h FROM pengajuan WHERE user_id = ? AND tipe_pengajuan = 'Lembur' AND tanggal_mulai LIKE ? AND status_approval = 'Approved'", [u.id, `${ym}%`]);
    const lembur_hours = Number(otRow?.h || 0);
    const hourly = (u.gaji_pokok + u.tunjangan_tetap) / 173;
    const lembur_amount = calcLembur(hourly, lembur_hours);
    const tunjangan_transport = att.total_hadir * st.transport_per_day;
    const tunjangan_komunikasi = st.comm_allowance;
    const kpi = computeKpiRow(uRow, month, year, 0);
    const kpi_incentive = kpi.incentive_amount;
    const adj = qOne<any>('SELECT * FROM payroll_adjustments WHERE user_id = ? AND month = ? AND year = ?', [u.id, month, year]);
    const bonus = Number(adj?.bonus || 0);
    const pot_kasbon = Number(adj?.pot_kasbon || 0);
    const pot_lain = Number(adj?.pot_lain || 0);
    const pot_terlambat = Number(adj?.pot_terlambat || 0);
    const bpjs = calcBpjs(u.gaji_pokok + u.tunjangan_tetap, u.status_jp || 'Tidak');
    const bruto = u.gaji_pokok + u.tunjangan_tetap + tunjangan_komunikasi + tunjangan_transport + lembur_amount + kpi_incentive + bonus;
    const bruto_pajak = bruto + bpjs.kes_pt + bpjs.jkk + bpjs.jkm;
    const terPct = bruto_pajak > 11000000 ? 2 : bruto_pajak > 8500000 ? 1.5 : bruto_pajak > 6300000 ? 1 : 0;
    const pph21 = Math.round(bruto_pajak * (terPct / 100));
    const total_pengurang = bpjs.total_kar + pph21 + pot_kasbon + pot_lain + pot_terlambat;
    const gaji_bersih = bruto - total_pengurang;
    return {
      user_id: u.id,
      nik: u.nik,
      nama: u.nama_lengkap,
      nama_lengkap: u.nama_lengkap,
      role_name: u.role_name,
      department_name: u.department_name,
      status_pernikahan: u.status_pernikahan,
      gaji_pokok: u.gaji_pokok,
      tunjangan_tetap: u.tunjangan_tetap,
      tunjangan_komunikasi,
      tunjangan_transport,
      total_hadir: att.total_hadir,
      total_terlambat: att.total_terlambat,
      alpha_days: att.alpha_days,
      lembur_hours,
      lembur_amount,
      kpi_score: kpi.total_score,
      kpi_grade: kpi.grade,
      kpi_incentive,
      bonus,
      pot_kasbon,
      pot_lain,
      pot_terlambat,
      bpjs_kes_kar: bpjs.kes_kar,
      bpjs_jht_kar: bpjs.jht_kar,
      bpjs_jp_kar: bpjs.jp_kar,
      bpjs_kes_pt: bpjs.kes_pt,
      bpjs_jht_pt: bpjs.jht_pt,
      bpjs_jp_pt: bpjs.jp_pt,
      bpjs_jkk: bpjs.jkk,
      bpjs_jkm: bpjs.jkm,
      bpjs_total_kar: bpjs.total_kar,
      bruto,
      bruto_pajak,
      kategori_tarif: terPct === 2 ? 'TER B7' : terPct === 1.5 ? 'TER A7' : 'TER A4',
      tarif_pajak: terPct,
      pph21,
      total_pengurang,
      gaji_bersih,
    };
  });
  return {
    rows,
    isFinal,
    settings: st,
    workday_meta: wm,
    compliance: {
      overtime_mode: 'PP 35/2021 Progresif (1.5x jam-1, 2x dst)',
      pph_mode: month === 12 ? 'PMK 168/2023 (Rekon Tahunan Des)' : 'TER Bulanan',
      bpjs_kes_cap: 12000000,
      bpjs_jp_cap: 11086300,
    },
  };
}

function getEligibleApprovers(excludeUserId?: number) {
  return qAll<any>('SELECT * FROM users WHERE is_active = 1')
    .map((r) => buildUserObject(r)!)
    .filter((u) => {
      if (excludeUserId && u.id === excludeUserId) return false;
      if (u.role_name === 'Admin') return false;
      return u.role_name === 'Manager' || u.role_name === 'Direktur' || (u.permissions || []).includes('approvals.view');
    });
}

function parseUrl(rawUrl: string) {
  const clean = rawUrl.replace(/^https?:\/\/[^/]+/i, '').replace(/^\/api/i, '');
  const [pathname, search = ''] = clean.split('?');
  const params = new URLSearchParams(search);
  return { path: pathname.startsWith('/') ? pathname : `/${pathname}`, params };
}

export const demoAdapter: AxiosAdapter = async (config) => {
  await ensureDemoDb();
  const method = String(config.method || 'get').toUpperCase();
  const { path, params } = parseUrl(String(config.url || ''));
  const body = parseBody(config.data);
  const { month: curM, year: curY, dateStr, ts } = nowParts();

  // Merge axios config.params if provided
  if (config.params && typeof config.params === 'object') {
    Object.entries(config.params).forEach(([k, v]) => {
      if (v !== undefined && v !== null) params.set(k, String(v));
    });
  }

  // ---------------- AUTH ----------------
  if (method === 'POST' && path === '/auth/login') {
    const emailInput = String(body.email || '').trim().toLowerCase();
    const row = qOne<any>('SELECT * FROM users WHERE LOWER(email) = ? OR LOWER(nik) = ?', [emailInput, emailInput]);
    if (!row) throw makeErr(config, 401, 'Email atau NIK tidak terdaftar.');
    if (row.is_active !== 1) throw makeErr(config, 403, 'Akun Anda telah dinonaktifkan. Hubungi Admin HR.');
    const hashed = await hashPassword(String(body.password || ''));
    if (row.password_hash !== hashed) throw makeErr(config, 401, 'Email atau password salah.');
    const user = buildUserObject(row)!;
    const token = `demo.${user.id}.${Date.now()}`;
    logAudit(user, 'LOGIN', 'auth', `Login berhasil (${user.nik})`);
    return makeRes(config, 200, { success: true, token, user });
  }

  const me = decodeTokenUser(config);
  if (!me) throw makeErr(config, 401, 'Sesi berakhir. Silakan login kembali.');

  if (method === 'GET' && path === '/auth/me') {
    return makeRes(config, 200, { success: true, user: me });
  }

  if (method === 'PUT' && path === '/auth/me-contact') {
    qRun(
      'UPDATE users SET no_telp = ?, no_telp_darurat = ?, alamat_domisi = ?, nama_bank = ?, no_rekening = ? WHERE id = ?',
      [body.no_telp ?? me.no_telp, body.no_telp_darurat ?? me.no_telp_darurat, body.alamat_domisi ?? me.alamat_domisi, body.nama_bank ?? me.nama_bank, body.no_rekening ?? me.no_rekening, me.id]
    );
    logAudit(me, 'UPDATE', 'users', `Perbarui kontak pribadi (${me.nik})`);
    return makeRes(config, 200, { success: true, message: 'Kontak berhasil diperbarui.', user: buildUserObject(qOne('SELECT * FROM users WHERE id = ?', [me.id])) });
  }

  if (method === 'PUT' && path === '/auth/change-password') {
    const curRow = qOne<any>('SELECT password_hash FROM users WHERE id = ?', [me.id]);
    if ((await hashPassword(String(body.currentPassword || ''))) !== curRow.password_hash) {
      throw makeErr(config, 400, 'Password saat ini salah.');
    }
    if (String(body.newPassword || '').length < 6) {
      throw makeErr(config, 400, 'Password baru minimal 6 karakter.');
    }
    qRun('UPDATE users SET password_hash = ? WHERE id = ?', [await hashPassword(body.newPassword), me.id]);
    logAudit(me, 'UPDATE', 'auth', `Ubah password akun (${me.nik})`);
    return makeRes(config, 200, { success: true, message: 'Password berhasil diubah.' });
  }

  if (method === 'GET' && path === '/auth/export-my-data') {
    return makeRes(config, 200, {
      success: true,
      data: {
        exported_at: ts,
        profile: me,
        attendances: qAll('SELECT * FROM attendances WHERE user_id = ?', [me.id]),
        pengajuan: qAll('SELECT * FROM pengajuan WHERE user_id = ?', [me.id]),
        kpi: qAll('SELECT * FROM kpi_evaluations WHERE user_id = ?', [me.id]),
      },
    });
  }

  // ---------------- DASHBOARD ----------------
  if (method === 'GET' && path === '/dashboard/admin-summary') {
    const emps = qAll<any>('SELECT u.* FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name != ? AND u.is_active = 1', ['Admin']);
    const totalHadirHariIni = Number(qOne<{ c: number }>("SELECT COUNT(DISTINCT user_id) AS c FROM attendances WHERE clock_in LIKE ? AND status_approval = 'Approved'", [`${dateStr}%`])?.c || 0);
    const totalPengajuanPending = Number(qOne<{ c: number }>("SELECT COUNT(*) AS c FROM pengajuan WHERE status_approval = 'Pending'")?.c || 0);
    const totalAbsensiPending = Number(qOne<{ c: number }>("SELECT COUNT(*) AS c FROM attendances WHERE status_approval = 'Pending'")?.c || 0);
    const kpiEvaluatedCount = Number(qOne<{ c: number }>('SELECT COUNT(*) AS c FROM kpi_evaluations WHERE month = ? AND year = ?', [curM, curY])?.c || 0);
    const pr = calculatePayrollAll(curM, curY);
    const todayD = new Date();
    todayD.setHours(0, 0, 0, 0);
    const expiringContracts = emps
      .filter((e) => e.akhir_kontrak)
      .map((e) => {
        const diff = Math.ceil((new Date(`${e.akhir_kontrak}T00:00:00`).getTime() - todayD.getTime()) / 86400000);
        return { id: e.id, nik: e.nik, nama_lengkap: e.nama_lengkap, akhir_kontrak: e.akhir_kontrak, days_left: diff };
      })
      .filter((e) => e.days_left <= 30)
      .sort((a, b) => a.days_left - b.days_left);

    const pendingList = qAll<any>(
      `SELECT p.id, u.nama_lengkap AS karyawan, p.tanggal_mulai AS tanggal, COALESCE(a.nama_lengkap, 'Admin') AS atasan, p.keterangan, p.tipe_pengajuan AS tipe
       FROM pengajuan p
       JOIN users u ON u.id = p.user_id
       LEFT JOIN users a ON a.id = p.atasan_id
       WHERE p.status_approval = 'Pending'
       ORDER BY p.id DESC
       LIMIT 10`
    );

    return makeRes(config, 200, {
      success: true,
      data: {
        totalKaryawan: emps.length,
        totalHadirHariIni,
        totalPengajuanPending,
        totalAbsensiPending,
        totalPendingAll: totalPengajuanPending + totalAbsensiPending,
        kpiEvaluatedCount,
        kpiPendingCount: Math.max(0, emps.length - kpiEvaluatedCount),
        payrollFinalCount: pr.isFinal ? pr.rows.length : 0,
        payrollTotalThp: pr.isFinal ? pr.rows.reduce((s, r) => s + r.gaji_bersih, 0) : 0,
        expiringContracts,
        pendingList,
      },
    });
  }

  if (method === 'GET' && path === '/dashboard/summary') {
    const todayAtt = qOne<any>('SELECT * FROM attendances WHERE user_id = ? AND clock_in LIKE ? ORDER BY id DESC LIMIT 1', [me.id, `${dateStr}%`]);
    const recentLogs = qAll<any>('SELECT * FROM attendances WHERE user_id = ? ORDER BY id DESC LIMIT 8', [me.id]).map((a) => ({
      tanggal: String(a.clock_in).slice(0, 10),
      masuk: String(a.clock_in).slice(11, 16),
      pulang: a.clock_out ? String(a.clock_out).slice(11, 16) : '-',
      tipe: a.tipe_absensi,
      status: a.status_approval,
    }));
    const pendingApprovalsCount =
      Number(qOne<{ c: number }>("SELECT COUNT(*) AS c FROM pengajuan WHERE atasan_id = ? AND status_approval = 'Pending'", [me.id])?.c || 0) +
      Number(qOne<{ c: number }>("SELECT COUNT(*) AS c FROM attendances a JOIN users u ON u.id = a.user_id WHERE u.atasan_id = ? AND a.status_approval = 'Pending'", [me.id])?.c || 0);
    const pendingRequests = Number(qOne<{ c: number }>("SELECT COUNT(*) AS c FROM pengajuan WHERE user_id = ? AND status_approval = 'Pending'", [me.id])?.c || 0);
    const otRow = qOne<{ h: number }>("SELECT COALESCE(SUM(hours), 0) AS h FROM pengajuan WHERE user_id = ? AND tipe_pengajuan = 'Lembur' AND tanggal_mulai LIKE ? AND status_approval = 'Approved'", [me.id, `${curY}-${pad(curM)}%`]);
    const pr = calculatePayrollAll(curM, curY);
    const myPay = pr.rows.find((r) => r.user_id === me.id);
    const kpiRow = computeKpiRow(qOne('SELECT * FROM users WHERE id = ?', [me.id]), curM, curY, me.id);
    const attStatus = !todayAtt ? 'Belum Absen' : todayAtt.clock_out ? 'Sudah Pulang' : 'Sudah Absen Masuk';

    return makeRes(config, 200, {
      success: true,
      data: {
        attendanceStatus: attStatus,
        attendanceTipe: todayAtt?.tipe_absensi || null,
        attendanceApproval: todayAtt?.status_approval || null,
        lastLogText: todayAtt
          ? `Clock In: ${String(todayAtt.clock_in).slice(11, 16)}${todayAtt.clock_out ? ` • Clock Out: ${String(todayAtt.clock_out).slice(11, 16)}` : ''}`
          : 'Belum ada catatan absensi hari ini.',
        atasanName: me.atasan_name || 'Admin HRIS',
        sisaCuti: me.sisa_cuti,
        pendingRequests,
        pendingApprovalsCount,
        approvedOvertimeHours: Number(otRow?.h || 0),
        thp: myPay?.gaji_bersih || 0,
        slipStatus: pr.isFinal ? 'Siap Diunduh' : 'Draft Otomatis',
        latestKpi: kpiRow.evaluated ? { score: kpiRow.total_score, grade: kpiRow.grade, incentiveAmount: kpiRow.incentive_amount } : null,
        recentLogs,
      },
    });
  }

  // ---------------- NOTIFICATIONS ----------------
  if (method === 'GET' && path === '/notifications') {
    const rows = qAll<any>('SELECT * FROM notifications WHERE user_id IS NULL OR user_id = ? ORDER BY id DESC LIMIT 30', [me.id]);
    const unread = rows.filter((r) => r.is_read === 0).length;
    return makeRes(config, 200, { success: true, data: rows.map((r) => ({ ...r, is_read: r.is_read === 1 })), unreadCount: unread });
  }
  if (method === 'PATCH' && path === '/notifications/read-all') {
    qRun('UPDATE notifications SET is_read = 1 WHERE user_id IS NULL OR user_id = ?', [me.id]);
    return makeRes(config, 200, { success: true });
  }
  const notifMatch = path.match(/^\/notifications\/(\d+)\/read$/);
  if (method === 'PATCH' && notifMatch) {
    qRun('UPDATE notifications SET is_read = 1 WHERE id = ?', [Number(notifMatch[1])]);
    return makeRes(config, 200, { success: true });
  }

  // ---------------- USERS ----------------
  if (method === 'GET' && path === '/users') {
    const rows = qAll('SELECT * FROM users ORDER BY id').map((r) => buildUserObject(r));
    return makeRes(config, 200, { success: true, data: rows });
  }
  if (method === 'POST' && path === '/users/bulk-approver') {
    const aid = Number(body.atasan_id);
    const ap = buildUserObject(qOne('SELECT * FROM users WHERE id = ?', [aid]));
    if (!ap || ap.role_name === 'Admin' || ap.role_name === 'Officer') {
      throw makeErr(config, 400, 'Parent approver harus Manager, Direktur, atau role dengan izin Approval.');
    }
    qRun("UPDATE users SET atasan_id = ? WHERE role_id IN (SELECT id FROM roles WHERE name NOT IN ('Admin','Direktur')) AND id != ?", [aid, aid]);
    logAudit(me, 'UPDATE', 'users', `Atur 1 parent approver ke ${ap.nama_lengkap}`);
    return makeRes(config, 200, { success: true, message: `Seluruh karyawan diarahkan ke ${ap.nama_lengkap}.` });
  }
  const userDetailMatch = path.match(/^\/users\/(\d+)$/);
  if (method === 'GET' && userDetailMatch) {
    const u = buildUserObject(qOne('SELECT * FROM users WHERE id = ?', [Number(userDetailMatch[1])]));
    if (!u) throw makeErr(config, 404, 'Karyawan tidak ditemukan.');
    return makeRes(config, 200, { success: true, data: u });
  }
  if (method === 'POST' && path === '/users') {
    const pwHash = await hashPassword(String(body.password || 'password123'));
    try {
      qRun(
        `INSERT INTO users (nik, nama_lengkap, email, password_hash, role_id, department_id, atasan_id, jabatan, tanggal_masuk_kerja, status_karyawan, akhir_kontrak, jenis_kelamin, pendidikan, asal_sekolah, agama, tempat_lahir, tanggal_lahir, status_pernikahan, jumlah_tanggungan, no_ktp, alamat_ktp, alamat_domisi, no_telp, no_telp_darurat, nama_bank, no_rekening, status_jp, sisa_cuti, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          body.nik || `EMP-${Date.now().toString().slice(-4)}`,
          body.nama_lengkap,
          body.email,
          pwHash,
          Number(body.role_id || 4),
          body.department_id ? Number(body.department_id) : null,
          body.atasan_id ? Number(body.atasan_id) : null,
          body.jabatan || '',
          body.tanggal_masuk_kerja || dateStr,
          body.status_karyawan || 'Kontrak',
          body.akhir_kontrak || null,
          body.jenis_kelamin || 'Laki-laki',
          body.pendidikan || 'S1',
          body.asal_sekolah || '',
          body.agama || 'Islam',
          body.tempat_lahir || '',
          body.tanggal_lahir || '1998-01-01',
          body.status_pernikahan || 'TK/0',
          Number(body.jumlah_tanggungan || 0),
          body.no_ktp || '',
          body.alamat_ktp || '',
          body.alamat_domisi || '',
          body.no_telp || '',
          body.no_telp_darurat || '',
          body.nama_bank || '',
          body.no_rekening || '',
          body.status_jp || 'Tidak',
          Number(body.sisa_cuti ?? 12),
        ]
      );
    } catch (err: any) {
      throw makeErr(config, 400, err?.message || 'NIK atau email sudah digunakan.');
    }
    logAudit(me, 'CREATE', 'users', `Tambah karyawan ${body.nama_lengkap}`);
    return makeRes(config, 201, { success: true, message: 'Karyawan berhasil ditambahkan.', data: buildUserObject(qOne('SELECT * FROM users WHERE id = ?', [qLastId()])) });
  }
  if (method === 'PUT' && userDetailMatch) {
    const uid = Number(userDetailMatch[1]);
    const fields = ['nik', 'nama_lengkap', 'email', 'role_id', 'department_id', 'atasan_id', 'jabatan', 'tanggal_masuk_kerja', 'status_karyawan', 'akhir_kontrak', 'jenis_kelamin', 'pendidikan', 'asal_sekolah', 'agama', 'tempat_lahir', 'tanggal_lahir', 'status_pernikahan', 'jumlah_tanggungan', 'no_ktp', 'alamat_ktp', 'alamat_domisi', 'no_telp', 'no_telp_darurat', 'nama_bank', 'no_rekening', 'status_jp', 'sisa_cuti'];
    const sets: string[] = [];
    const vals: any[] = [];
    fields.forEach((f) => {
      if (body[f] !== undefined) {
        sets.push(`${f} = ?`);
        vals.push(body[f] === '' && (f === 'akhir_kontrak' || f === 'atasan_id' || f === 'department_id') ? null : body[f]);
      }
    });
    if (body.password) {
      sets.push('password_hash = ?');
      vals.push(await hashPassword(String(body.password)));
    }
    if (sets.length) qRun(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, [...vals, uid]);
    logAudit(me, 'UPDATE', 'users', `Perbarui data karyawan #${uid}`);
    return makeRes(config, 200, { success: true, message: 'Data karyawan diperbarui.' });
  }
  const userStatusMatch = path.match(/^\/users\/(\d+)\/status$/);
  if (method === 'PATCH' && userStatusMatch) {
    const uid = Number(userStatusMatch[1]);
    const active = body.is_active ? 1 : 0;
    qRun('UPDATE users SET is_active = ? WHERE id = ?', [active, uid]);
    logAudit(me, 'UPDATE', 'users', `${active ? 'Aktifkan' : 'Nonaktifkan'} karyawan #${uid}`);
    return makeRes(config, 200, { success: true, message: 'Status karyawan diperbarui.' });
  }
  if (method === 'DELETE' && userDetailMatch) {
    const uid = Number(userDetailMatch[1]);
    qRun('DELETE FROM users WHERE id = ?', [uid]);
    logAudit(me, 'DELETE', 'users', `Hapus karyawan #${uid}`);
    return makeRes(config, 200, { success: true, message: 'Karyawan dihapus.' });
  }

  // ---------------- DEPARTMENTS / HOLIDAYS / ROLES / AUDIT ----------------
  if (method === 'GET' && path === '/departments') {
    const rows = qAll<any>('SELECT * FROM departments ORDER BY name').map((d) => ({
      ...d,
      user_count: Number(qOne<{ c: number }>("SELECT COUNT(*) AS c FROM users u JOIN roles r ON r.id = u.role_id WHERE u.department_id = ? AND u.is_active = 1 AND r.name != 'Admin'", [d.id])?.c || 0),
    }));
    return makeRes(config, 200, { success: true, data: rows });
  }
  if (method === 'POST' && path === '/departments') {
    qRun('INSERT INTO departments (name) VALUES (?)', [body.name]);
    logAudit(me, 'CREATE', 'departments', `Tambah departemen ${body.name}`);
    return makeRes(config, 201, { success: true, message: 'Departemen ditambahkan.' });
  }
  const deptMatch = path.match(/^\/departments\/(\d+)$/);
  if (method === 'PUT' && deptMatch) {
    qRun('UPDATE departments SET name = ? WHERE id = ?', [body.name, Number(deptMatch[1])]);
    return makeRes(config, 200, { success: true });
  }
  if (method === 'DELETE' && deptMatch) {
    qRun('DELETE FROM departments WHERE id = ?', [Number(deptMatch[1])]);
    return makeRes(config, 200, { success: true });
  }

  if (method === 'GET' && path === '/holidays') {
    const yr = params.get('year');
    const rows = yr
      ? qAll('SELECT * FROM national_holidays WHERE holiday_date LIKE ? ORDER BY holiday_date', [`${yr}-%`])
      : qAll('SELECT * FROM national_holidays ORDER BY holiday_date');
    return makeRes(config, 200, { success: true, data: rows });
  }
  if (method === 'POST' && path === '/holidays') {
    qRun('INSERT INTO national_holidays (holiday_date, name) VALUES (?, ?)', [body.holiday_date, body.name]);
    logAudit(me, 'CREATE', 'holidays', `Tambah hari libur ${body.name}`);
    return makeRes(config, 201, { success: true });
  }
  const holMatch = path.match(/^\/holidays\/(\d+)$/);
  if (method === 'DELETE' && holMatch) {
    qRun('DELETE FROM national_holidays WHERE id = ?', [Number(holMatch[1])]);
    return makeRes(config, 200, { success: true });
  }

  if (method === 'GET' && path === '/roles/permissions') {
    return makeRes(config, 200, { success: true, data: PERMISSION_CATALOG });
  }
  if (method === 'GET' && path === '/roles') {
    const rows = qAll<any>('SELECT * FROM roles ORDER BY id').map((r) => ({
      ...r,
      is_system: r.is_system === 1,
      permissions: JSON.parse(r.permissions_json || '[]'),
      user_count: Number(qOne<{ c: number }>('SELECT COUNT(*) AS c FROM users WHERE role_id = ?', [r.id])?.c || 0),
    }));
    return makeRes(config, 200, { success: true, data: rows });
  }
  if (method === 'POST' && path === '/roles') {
    qRun(
      'INSERT INTO roles (name, description, is_system, gaji_pokok, tunjangan_tetap, permissions_json) VALUES (?, ?, 0, ?, ?, ?)',
      [body.name, body.description || '', Number(body.gaji_pokok || 0), Number(body.tunjangan_tetap || 0), JSON.stringify(body.permissions || [])]
    );
    logAudit(me, 'CREATE', 'roles', `Buat role baru "${body.name}"`);
    return makeRes(config, 201, { success: true });
  }
  const roleMatch = path.match(/^\/roles\/(\d+)$/);
  if (method === 'PUT' && roleMatch) {
    const rid = Number(roleMatch[1]);
    const cur = qOne<any>('SELECT * FROM roles WHERE id = ?', [rid]);
    const perms = Array.isArray(body.permissions) ? body.permissions : JSON.parse(cur.permissions_json || '[]');
    qRun(
      'UPDATE roles SET name = ?, description = ?, gaji_pokok = ?, tunjangan_tetap = ?, permissions_json = ? WHERE id = ?',
      [body.name || cur.name, body.description ?? cur.description, Number(body.gaji_pokok ?? cur.gaji_pokok), Number(body.tunjangan_tetap ?? cur.tunjangan_tetap), JSON.stringify(perms), rid]
    );
    logAudit(me, 'UPDATE', 'roles', `Perbarui role ${body.name || cur.name}`);
    return makeRes(config, 200, { success: true });
  }
  if (method === 'DELETE' && roleMatch) {
    qRun('DELETE FROM roles WHERE id = ? AND is_system = 0', [Number(roleMatch[1])]);
    return makeRes(config, 200, { success: true });
  }

  if (method === 'GET' && path === '/audit') {
    const lim = Number(params.get('limit') || 40);
    return makeRes(config, 200, { success: true, data: qAll('SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?', [lim]) });
  }

  // ---------------- ATTENDANCE ----------------
  if (method === 'GET' && path === '/attendance/today-status') {
    const att = qOne<any>('SELECT * FROM attendances WHERE user_id = ? AND clock_in LIKE ? ORDER BY id DESC LIMIT 1', [me.id, `${dateStr}%`]);
    if (!att) return makeRes(config, 200, { success: true, data: { status: 'Belum Absen' } });
    return makeRes(config, 200, {
      success: true,
      data: {
        status: att.clock_out ? 'Sudah Pulang' : 'Sudah Absen Masuk',
        tipe_absensi: att.tipe_absensi,
        status_approval: att.status_approval,
        clock_in: att.clock_in,
        clock_out: att.clock_out,
      },
    });
  }
  if (method === 'POST' && path === '/attendance/clockin') {
    const st = getSettingsMap();
    const lat = Number(body.latitude || 0);
    const lng = Number(body.longitude || 0);
    const dist = lat ? haversineMeters(lat, lng, st.office_lat, st.office_lng) : 9999;
    const isInside = dist <= st.office_radius_m;
    const tipe = body.tipe_absensi || (isInside ? 'On-Site' : 'Luar Kantor');
    const approval = isInside && tipe === 'On-Site' ? 'Approved' : 'Pending';
    qRun(
      `INSERT INTO attendances (user_id, clock_in, clock_out, clock_in_location, clock_out_location, tipe_absensi, status_approval, alasan_rejection, selfie_clock_in_url, selfie_clock_out_url)
       VALUES (?, ?, NULL, ?, NULL, ?, ?, NULL, ?, NULL)`,
      [me.id, ts, `${lat},${lng}`, tipe, approval, body.selfie_url || null]
    );
    if (approval === 'Pending') addNotif(me.atasan_id || null, 'Absensi Selfie Menunggu', `${me.nama_lengkap} melakukan Clock In (${tipe}).`, 'warning');
    logAudit(me, 'CLOCK_IN', 'attendance', `${me.nama_lengkap} Clock In (${tipe} — ${approval})`);
    return makeRes(config, 201, { success: true, message: `Clock In (${tipe}) tercatat.`, status_approval: approval });
  }
  if (method === 'PATCH' && path === '/attendance/clockout') {
    const att = qOne<any>('SELECT * FROM attendances WHERE user_id = ? AND clock_in LIKE ? ORDER BY id DESC LIMIT 1', [me.id, `${dateStr}%`]);
    if (!att) throw makeErr(config, 400, 'Anda belum melakukan Clock In hari ini.');
    qRun(
      'UPDATE attendances SET clock_out = ?, clock_out_location = ?, selfie_clock_out_url = ? WHERE id = ?',
      [ts, `${body.latitude || 0},${body.longitude || 0}`, body.selfie_url || null, att.id]
    );
    logAudit(me, 'CLOCK_OUT', 'attendance', `${me.nama_lengkap} Clock Out`);
    return makeRes(config, 200, { success: true, message: 'Clock Out berhasil dicatat.' });
  }
  if (method === 'GET' && path === '/attendance/approval-list') {
    const rows = qAll<any>(
      `SELECT a.*, u.nama_lengkap AS karyawan_name, u.nik AS karyawan_nik, r.name AS karyawan_role, u.atasan_id
       FROM attendances a
       JOIN users u ON u.id = a.user_id
       JOIN roles r ON r.id = u.role_id
       WHERE a.status_approval = 'Pending'
       ORDER BY a.id DESC`
    ).filter((a) => me.role_name === 'Admin' || a.atasan_id === me.id);
    return makeRes(config, 200, { success: true, data: rows });
  }
  const attAppMatch = path.match(/^\/attendance\/(\d+)\/(approve|reject)$/);
  if (method === 'PATCH' && attAppMatch) {
    const id = Number(attAppMatch[1]);
    const act = attAppMatch[2];
    qRun('UPDATE attendances SET status_approval = ?, alasan_rejection = ? WHERE id = ?', [act === 'approve' ? 'Approved' : 'Rejected', act === 'reject' ? (body.alasan_rejection || 'Ditolak atasan') : null, id]);
    logAudit(me, act.toUpperCase(), 'attendance', `${act === 'approve' ? 'Setujui' : 'Tolak'} absensi #${id}`);
    return makeRes(config, 200, { success: true });
  }

  // ---------------- PENGAJUAN ----------------
  if (method === 'GET' && path === '/pengajuan/approvers') {
    const list = getEligibleApprovers(me.id).map((u) => ({ id: u.id, nama_lengkap: u.nama_lengkap, role_name: u.role_name, jabatan: u.jabatan, department_name: u.department_name }));
    return makeRes(config, 200, { success: true, data: list });
  }
  if (method === 'GET' && path === '/pengajuan/my-history') {
    const rows = qAll<any>(
      `SELECT p.*, a.nama_lengkap AS atasan_name
       FROM pengajuan p
       LEFT JOIN users a ON a.id = p.atasan_id
       WHERE p.user_id = ?
       ORDER BY p.id DESC`,
      [me.id]
    );
    return makeRes(config, 200, { success: true, data: rows });
  }
  if (method === 'GET' && path === '/pengajuan/approval-list') {
    const rows = qAll<any>(
      `SELECT p.*, u.nama_lengkap AS karyawan_name, u.nik AS karyawan_nik, r.name AS karyawan_role
       FROM pengajuan p
       JOIN users u ON u.id = p.user_id
       JOIN roles r ON r.id = u.role_id
       WHERE p.status_approval = 'Pending'
       ORDER BY p.id DESC`
    ).filter((p) => me.role_name === 'Admin' || p.atasan_id === me.id);
    return makeRes(config, 200, { success: true, data: rows });
  }
  if (method === 'POST' && path === '/pengajuan') {
    const tipe = String(body.tipe_pengajuan || 'Cuti');
    let hours = 0;
    if (tipe === 'Lembur' && body.jam_mulai && body.jam_selesai) {
      const [h1, m1] = String(body.jam_mulai).split(':').map(Number);
      const [h2, m2] = String(body.jam_selesai).split(':').map(Number);
      let diff = (h2 * 60 + m2) - (h1 * 60 + m1);
      if (diff <= 0) diff += 24 * 60;
      hours = Number((diff / 60).toFixed(1));
    }
    if (tipe === 'Cuti') {
      const cur = new Date(`${body.tanggal_mulai}T00:00:00`);
      const end = new Date(`${body.tanggal_selesai || body.tanggal_mulai}T00:00:00`);
      let cutiDays = 0;
      while (cur <= end) {
        const dow = cur.getDay();
        if (dow !== 0 && dow !== 6) cutiDays++;
        cur.setDate(cur.getDate() + 1);
      }
      if ((me.sisa_cuti || 0) < cutiDays) throw makeErr(config, 400, 'Sisa cuti tahunan tidak mencukupi.');
      qRun('UPDATE users SET sisa_cuti = MAX(0, sisa_cuti - ?) WHERE id = ?', [cutiDays, me.id]);
    }
    const targetAtasan = body.atasan_id ? Number(body.atasan_id) : me.atasan_id;
    qRun(
      `INSERT INTO pengajuan (user_id, atasan_id, tipe_pengajuan, tanggal_mulai, tanggal_selesai, jam_mulai, jam_selesai, hours, keterangan, file_lampiran, status_approval, alasan_rejection, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', NULL, ?)`,
      [me.id, targetAtasan || null, tipe, body.tanggal_mulai, body.tanggal_selesai || body.tanggal_mulai, body.jam_mulai || null, body.jam_selesai || null, hours, body.keterangan || '', body.file_lampiran || null, ts]
    );
    addNotif(targetAtasan || null, `Pengajuan Baru: ${tipe}`, `${me.nama_lengkap} mengirim pengajuan ${tipe}.`, 'info');
    logAudit(me, 'CREATE', 'pengajuan', `${me.nama_lengkap} mengajukan ${tipe}`);
    return makeRes(config, 201, { success: true, message: 'Pengajuan berhasil dikirim.' });
  }
  const reqCancelMatch = path.match(/^\/pengajuan\/(\d+)\/cancel$/);
  if (method === 'DELETE' && reqCancelMatch) {
    const id = Number(reqCancelMatch[1]);
    const q = qOne<any>('SELECT * FROM pengajuan WHERE id = ?', [id]);
    if (q && q.status_approval === 'Pending') {
      if (q.tipe_pengajuan === 'Cuti') qRun('UPDATE users SET sisa_cuti = sisa_cuti + 1 WHERE id = ?', [q.user_id]);
      qRun('DELETE FROM pengajuan WHERE id = ?', [id]);
      logAudit(me, 'DELETE', 'pengajuan', `Batalkan pengajuan ${q.tipe_pengajuan} #${id}`);
    }
    return makeRes(config, 200, { success: true, message: 'Pengajuan dibatalkan.' });
  }
  const reqAppMatch = path.match(/^\/pengajuan\/(\d+)\/(approve|reject)$/);
  if (method === 'PATCH' && reqAppMatch) {
    const id = Number(reqAppMatch[1]);
    const act = reqAppMatch[2];
    const q = qOne<any>('SELECT * FROM pengajuan WHERE id = ?', [id]);
    qRun('UPDATE pengajuan SET status_approval = ?, alasan_rejection = ? WHERE id = ?', [act === 'approve' ? 'Approved' : 'Rejected', act === 'reject' ? (body.alasan_rejection || 'Ditolak atasan') : null, id]);
    if (q && act === 'reject' && q.tipe_pengajuan === 'Cuti') {
      qRun('UPDATE users SET sisa_cuti = sisa_cuti + 1 WHERE id = ?', [q.user_id]);
    }
    logAudit(me, act.toUpperCase(), 'pengajuan', `${act === 'approve' ? 'Setujui' : 'Tolak'} pengajuan #${id}`);
    return makeRes(config, 200, { success: true });
  }

  // ---------------- KPI ----------------
  if (method === 'GET' && path === '/kpi/my') {
    const m = Number(params.get('month') || curM);
    const y = Number(params.get('year') || curY);
    return makeRes(config, 200, { success: true, data: computeKpiRow(qOne('SELECT * FROM users WHERE id = ?', [me.id]), m, y, me.id) });
  }
  if (method === 'GET' && path === '/kpi') {
    const m = Number(params.get('month') || curM);
    const y = Number(params.get('year') || curY);
    const rows = qAll<any>('SELECT u.* FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name != ? AND u.is_active = 1 ORDER BY u.id', ['Admin'])
      .filter((u) => me.role_name === 'Admin' || u.atasan_id === me.id || u.id === me.id)
      .map((u) => computeKpiRow(u, m, y, me.id));
    return makeRes(config, 200, { success: true, data: rows, settings: getSettingsMap(), workday_meta: countWorkdays(m, y) });
  }
  if (method === 'POST' && path === '/kpi/auto-generate') {
    const m = Number(body.month || curM);
    const y = Number(body.year || curY);
    const st = getSettingsMap();
    const emps = qAll<any>('SELECT u.* FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name != ? AND u.is_active = 1', ['Admin']);
    emps.forEach((emp) => {
      const k = computeKpiRow(emp, m, y, me.id);
      if (k.evaluated) return;
      const att = k.live_attendance_score;
      const prod = Math.min(100, Math.max(70, Math.round(att - 2)));
      const qual = Math.min(100, Math.max(72, Math.round(att - 1)));
      const team = Math.min(100, Math.max(75, Math.round(att)));
      const total = Number((att * 0.25 + prod * 0.35 + qual * 0.25 + team * 0.15).toFixed(2));
      const grade = total >= 90 ? 'A' : total >= 80 ? 'B' : total >= 70 ? 'C' : 'D';
      const pct = grade === 'A' ? st.kpi_grade_a_pct : grade === 'B' ? st.kpi_grade_b_pct : grade === 'C' ? st.kpi_grade_c_pct : st.kpi_grade_d_pct;
      const uObj = buildUserObject(emp)!;
      qRun(
        `INSERT OR REPLACE INTO kpi_evaluations (user_id, month, year, attendance_score, productivity_score, quality_score, teamwork_score, total_score, grade, incentive_percent, incentive_amount, notes, kpi_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Auto-generated dari kehadiran', 'Draft')`,
        [emp.id, m, y, att, prod, qual, team, total, grade, pct, Math.round(uObj.gaji_pokok * (pct / 100))]
      );
    });
    logAudit(me, 'AUTO_KPI', 'kpi', `Auto-generate KPI periode ${pad(m)}/${y}`);
    return makeRes(config, 200, { success: true, message: 'KPI otomatis berhasil dibuat.' });
  }
  if (method === 'POST' && path === '/kpi/evaluate') {
    const uid = Number(body.user_id);
    const m = Number(body.month || curM);
    const y = Number(body.year || curY);
    const st = getSettingsMap();
    const uObj = buildUserObject(qOne('SELECT * FROM users WHERE id = ?', [uid]))!;
    const att = Number(body.attendance_score ?? computeKpiRow(qOne('SELECT * FROM users WHERE id = ?', [uid]), m, y, me.id).live_attendance_score);
    const prod = Number(body.productivity_score || 0);
    const qual = Number(body.quality_score || 0);
    const team = Number(body.teamwork_score || 0);
    const total = Number((att * 0.25 + prod * 0.35 + qual * 0.25 + team * 0.15).toFixed(2));
    const grade = total >= 90 ? 'A' : total >= 80 ? 'B' : total >= 70 ? 'C' : 'D';
    const pct = grade === 'A' ? st.kpi_grade_a_pct : grade === 'B' ? st.kpi_grade_b_pct : grade === 'C' ? st.kpi_grade_c_pct : st.kpi_grade_d_pct;
    qRun(
      `INSERT OR REPLACE INTO kpi_evaluations (user_id, month, year, attendance_score, productivity_score, quality_score, teamwork_score, total_score, grade, incentive_percent, incentive_amount, notes, kpi_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Final')`,
      [uid, m, y, att, prod, qual, team, total, grade, pct, Math.round(uObj.gaji_pokok * (pct / 100)), body.notes || '']
    );
    logAudit(me, 'UPDATE', 'kpi', `Evaluasi KPI ${uObj.nama_lengkap} (Grade ${grade})`);
    return makeRes(config, 200, { success: true, message: 'Evaluasi KPI disimpan.' });
  }

  // ---------------- PAYROLL ----------------
  if (method === 'GET' && path === '/payroll/settings') {
    return makeRes(config, 200, { success: true, data: getSettingsMap() });
  }
  if (method === 'PUT' && path === '/payroll/settings') {
    Object.entries(body).forEach(([k, v]) => {
      if (v !== undefined && v !== null) qRun('INSERT OR REPLACE INTO payroll_settings (key, value) VALUES (?, ?)', [k, String(v)]);
    });
    logAudit(me, 'UPDATE', 'payroll', 'Perbarui skema & parameter payroll');
    return makeRes(config, 200, { success: true, message: 'Pengaturan payroll disimpan.' });
  }
  if (method === 'POST' && path === '/payroll/calculate') {
    const m = Number(body.month || curM);
    const y = Number(body.year || curY);
    const calc = calculatePayrollAll(m, y);
    return makeRes(config, 200, {
      success: true,
      data: calc.rows,
      is_final: calc.isFinal,
      settings: calc.settings,
      workday_meta: calc.workday_meta,
      compliance: calc.compliance,
    });
  }
  if (method === 'POST' && path === '/payroll/save') {
    const m = Number(body.month || curM);
    const y = Number(body.year || curY);
    qRun('INSERT OR REPLACE INTO payroll_finals (month, year, saved_at) VALUES (?, ?, ?)', [m, y, ts]);
    logAudit(me, 'FINALIZE', 'payroll', `Finalisasi payroll periode ${pad(m)}/${y}`);
    return makeRes(config, 200, { success: true, message: 'Payroll difinalisasi.' });
  }
  if (method === 'DELETE' && path === '/payroll/reset') {
    const m = Number(params.get('month') || curM);
    const y = Number(params.get('year') || curY);
    qRun('DELETE FROM payroll_finals WHERE month = ? AND year = ?', [m, y]);
    logAudit(me, 'RESET', 'payroll', `Reset finalisasi payroll ${pad(m)}/${y}`);
    return makeRes(config, 200, { success: true });
  }
  if (method === 'POST' && path === '/payroll/update-deduction') {
    const uid = Number(body.user_id);
    const m = Number(body.month || curM);
    const y = Number(body.year || curY);
    const allowed = ['bonus', 'pot_kasbon', 'pot_lain', 'pot_terlambat'];
    const field = allowed.includes(body.field) ? body.field : 'bonus';
    const cur = qOne<any>('SELECT * FROM payroll_adjustments WHERE user_id = ? AND month = ? AND year = ?', [uid, m, y]) || { bonus: 0, pot_kasbon: 0, pot_lain: 0, pot_terlambat: 0 };
    cur[field] = Number(body.value || 0);
    qRun(
      'INSERT OR REPLACE INTO payroll_adjustments (user_id, month, year, bonus, pot_kasbon, pot_lain, pot_terlambat) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [uid, m, y, cur.bonus, cur.pot_kasbon, cur.pot_lain, cur.pot_terlambat]
    );
    return makeRes(config, 200, { success: true });
  }
  if (method === 'GET' && path === '/payroll/my-status') {
    const m = Number(params.get('month') || curM);
    const y = Number(params.get('year') || curY);
    const calc = calculatePayrollAll(m, y);
    const row = calc.rows.find((r) => r.user_id === me.id);
    if (!row) return makeRes(config, 200, { success: true, data: { is_final: false, pendapatan: [], potongan: [], thp: 0 } });
    return makeRes(config, 200, {
      success: true,
      data: {
        is_final: calc.isFinal,
        total_hadir: row.total_hadir,
        lembur_hours: row.lembur_hours,
        lembur: row.lembur_amount,
        thp: row.gaji_bersih,
        pendapatan: [
          { component_name: 'Gaji Pokok', amount: row.gaji_pokok },
          { component_name: 'Tunjangan Tetap', amount: row.tunjangan_tetap },
          { component_name: 'Tunjangan Komunikasi', amount: row.tunjangan_komunikasi },
          { component_name: 'Tunjangan Transport', amount: row.tunjangan_transport },
          { component_name: `Lembur (${row.lembur_hours} jam)`, amount: row.lembur_amount },
          { component_name: `Insentif KPI (${row.kpi_grade})`, amount: row.kpi_incentive },
        ].filter((p) => p.amount > 0),
        potongan: [
          { component_name: 'BPJS Kesehatan (1%)', amount: row.bpjs_kes_kar },
          { component_name: 'BPJS JHT (2%)', amount: row.bpjs_jht_kar },
          { component_name: 'BPJS JP (1%)', amount: row.bpjs_jp_kar },
          { component_name: `PPh 21 (${row.kategori_tarif})`, amount: row.pph21 },
          { component_name: 'Potongan Lain', amount: row.pot_kasbon + row.pot_lain + row.pot_terlambat },
        ].filter((p) => p.amount > 0),
      },
    });
  }
  if (method === 'GET' && path === '/payroll/my-slip/pdf') {
    const m = Number(params.get('month') || curM);
    const y = Number(params.get('year') || curY);
    const calc = calculatePayrollAll(m, y);
    const r = calc.rows.find((x) => x.user_id === me.id);
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Slip Gaji ${me.nama_lengkap}</title><style>body{font-family:sans-serif;padding:32px;color:#2C1A12}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{padding:8px;border-bottom:1px solid #ddd;text-align:left}.r{text-align:right}</style></head><body><h2>MyHRIS — Slip Gaji ${pad(m)}/${y}</h2><p><strong>${me.nama_lengkap}</strong> (${me.nik}) • ${me.role_name} • ${me.department_name}</p><table><tr><th>Komponen</th><th class="r">Nominal (Rp)</th></tr><tr><td>Gaji Pokok</td><td class="r">${(r?.gaji_pokok || 0).toLocaleString('id-ID')}</td></tr><tr><td>Tunjangan Tetap</td><td class="r">${(r?.tunjangan_tetap || 0).toLocaleString('id-ID')}</td></tr><tr><td>Transport (${r?.total_hadir || 0} hari)</td><td class="r">${(r?.tunjangan_transport || 0).toLocaleString('id-ID')}</td></tr><tr><td>Komunikasi</td><td class="r">${(r?.tunjangan_komunikasi || 0).toLocaleString('id-ID')}</td></tr><tr><td>Lembur</td><td class="r">${(r?.lembur_amount || 0).toLocaleString('id-ID')}</td></tr><tr><td>Insentif KPI</td><td class="r">${(r?.kpi_incentive || 0).toLocaleString('id-ID')}</td></tr><tr><td>Potongan BPJS + PPh 21</td><td class="r">-${(r?.total_pengurang || 0).toLocaleString('id-ID')}</td></tr><tr><th>THP Bersih</th><th class="r">${(r?.gaji_bersih || 0).toLocaleString('id-ID')}</th></tr></table><script>window.print()</script></body></html>`;
    return makeRes(config, 200, new Blob([html], { type: 'text/html' }), { 'content-disposition': `attachment; filename="Slip_Gaji_${me.nik}_${y}_${pad(m)}.html"` });
  }

  // ---------------- REPORTS ----------------
  if (method === 'GET' && path === '/reports/attendance') {
    const m = Number(params.get('month') || curM);
    const y = Number(params.get('year') || curY);
    const emps = qAll<any>('SELECT u.* FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name != ? AND u.is_active = 1 ORDER BY u.id', ['Admin']);
    const data = emps.map((u) => ({ id: u.id, nama_lengkap: u.nama_lengkap, nik: u.nik, ...getAttendanceSummary(u.id, m, y) }));
    return makeRes(config, 200, { success: true, data });
  }
  if (method === 'POST' && path === '/reports/attendance/update') {
    qRun(
      'INSERT OR REPLACE INTO attendance_overrides (user_id, month, year, hadir, terlambat, sakit, izin, cuti, alpha) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [Number(body.user_id), Number(body.month), Number(body.year), Number(body.hadir || 0), Number(body.terlambat || 0), Number(body.sakit || 0), Number(body.izin || 0), Number(body.cuti || 0), Number(body.alpha || 0)]
    );
    logAudit(me, 'UPDATE', 'reports', `Override rekap absensi user #${body.user_id}`);
    return makeRes(config, 200, { success: true });
  }
  if (method === 'GET' && path === '/reports/bpjs') {
    const m = Number(params.get('month') || curM);
    const y = Number(params.get('year') || curY);
    const calc = calculatePayrollAll(m, y);
    const data = calc.rows.map((r) => {
      const b = calcBpjs(r.gaji_pokok + r.tunjangan_tetap, buildUserObject(qOne('SELECT * FROM users WHERE id = ?', [r.user_id]))?.status_jp || 'Tidak');
      return { nama_lengkap: r.nama_lengkap, ...b };
    });
    return makeRes(config, 200, { success: true, data });
  }
  if (method === 'GET' && path === '/reports/tax') {
    const m = Number(params.get('month') || curM);
    const y = Number(params.get('year') || curY);
    const calc = calculatePayrollAll(m, y);
    const data = calc.rows.map((r) => ({
      nama_lengkap: r.nama_lengkap,
      status_pernikahan: r.status_pernikahan,
      bruto: r.bruto_pajak,
      kategori_tarif: r.kategori_tarif,
      tarif_pajak: r.tarif_pajak,
      metode_pajak: m === 12 ? 'Rekon Tahunan' : 'TER Bulanan',
      pph21: r.pph21,
    }));
    return makeRes(config, 200, { success: true, data });
  }
  const expMatch = path.match(/^\/reports\/export\/(.+)$/);
  if (method === 'GET' && expMatch) {
    const type = expMatch[1];
    const m = Number(params.get('month') || curM);
    const y = Number(params.get('year') || curY);
    const calc = calculatePayrollAll(m, y);
    const lines = [['Nama', 'Hadir', 'Lembur', 'KPI', 'Bruto', 'Potongan', 'THP Bersih'], ...calc.rows.map((r) => [r.nama_lengkap, r.total_hadir, r.lembur_amount, r.kpi_incentive, r.bruto, r.total_pengurang, r.gaji_bersih])];
    const csv = lines.map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    return makeRes(config, 200, new Blob([csv], { type: 'text/csv;charset=utf-8;' }), {
      'content-disposition': `attachment; filename="Laporan_${type}_${y}_${pad(m)}.csv"`,
    });
  }

  throw makeErr(config, 404, `Endpoint tidak ditemukan: ${method} ${path}`);
};
