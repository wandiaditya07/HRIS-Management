/* eslint-disable @typescript-eslint/no-explicit-any */
// Real In-Browser SQLite Engine (sql.js WebAssembly) used ONLY when EXPO_PUBLIC_DEMO_MODE=true.

const DB_KEY = 'myhris_real_sqlite_v1';
const SQL_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3';

let sqlDb: any = null;
let initPromise: Promise<void> | null = null;

export const PERMISSION_CATALOG = [
  { key: 'dashboard.admin', label: 'Admin Dashboard', group: 'Manajemen & Admin', description: 'Melihat ringkasan operasional HRIS' },
  { key: 'employees.manage', label: 'Kelola Karyawan', group: 'Manajemen & Admin', description: 'Tambah, edit, nonaktifkan, dan atur atasan karyawan' },
  { key: 'approvals.view', label: 'Menu Approval', group: 'Manajemen & Admin', description: 'Menyetujui / menolak absensi dan pengajuan bawahan' },
  { key: 'kpi.team', label: 'Evaluasi KPI Tim', group: 'Manajemen & Admin', description: 'Menilai dan auto-generate KPI tim' },
  { key: 'payroll.manage', label: 'Kelola Payroll', group: 'Manajemen & Admin', description: 'Hitung, atur skema, dan finalisasi payroll' },
  { key: 'reports.view', label: 'Laporan & Export', group: 'Manajemen & Admin', description: 'Lihat laporan Absensi, BPJS, Pajak, Payroll' },
  { key: 'master.manage', label: 'Master & Audit', group: 'Manajemen & Admin', description: 'Kelola departemen, hari libur, dan lihat audit trail' },
  { key: 'rbac.manage', label: 'RBAC Role', group: 'Manajemen & Admin', description: 'Buat dan ubah role beserta hak aksesnya' },
  { key: 'ess.attendance', label: 'Absensi Mandiri', group: 'Self-Service', description: 'Clock in/out dengan GPS dan selfie' },
  { key: 'ess.requests', label: 'Pengajuan Mandiri', group: 'Self-Service', description: 'Ajukan cuti, sakit, izin, dan lembur' },
  { key: 'ess.slip', label: 'KPI & Slip Pribadi', group: 'Self-Service', description: 'Melihat KPI dan unduh slip gaji pribadi' },
];

export async function hashPassword(plain: string): Promise<string> {
  const salted = `myhris::demo::${plain}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(salted));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 2166136261;
  for (let i = 0; i < salted.length; i++) {
    h ^= salted.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function u8ToBase64(u8: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < u8.length; i += chunk) {
    bin += String.fromCharCode.apply(null, Array.from(u8.subarray(i, i + chunk)));
  }
  return btoa(bin);
}

function base64ToU8(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function loadSqlJsScript(): Promise<any> {
  const w = window as any;
  if (typeof w.initSqlJs === 'function') return Promise.resolve(w.initSqlJs);
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${SQL_CDN}/sql-wasm.js"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(w.initSqlJs));
      existing.addEventListener('error', () => reject(new Error('Gagal memuat sql-wasm.js')));
      return;
    }
    const script = document.createElement('script');
    script.src = `${SQL_CDN}/sql-wasm.js`;
    script.async = true;
    script.onload = () => resolve(w.initSqlJs);
    script.onerror = () => reject(new Error('Gagal memuat engine database lokal.'));
    document.head.appendChild(script);
  });
}

function makeSampleSelfie(name: string, role: string, timestamp: string, coords: string): string {
  const initials = name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 360" width="480" height="360">
    <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#D8C8B8"/><stop offset="100%" stop-color="#B39B85"/></linearGradient></defs>
    <rect width="480" height="360" fill="url(#bg)"/>
    <rect x="28" y="24" width="120" height="160" rx="8" fill="#E8DED2" fill-opacity="0.5"/>
    <rect x="348" y="42" width="102" height="120" rx="8" fill="#E8DED2" fill-opacity="0.35"/>
    <circle cx="240" cy="148" r="56" fill="#5B3B2A"/>
    <path d="M138 320 C138 242 342 242 342 320 Z" fill="#432B1F"/>
    <text x="240" y="164" text-anchor="middle" fill="#FAF3EB" font-family="Nunito,sans-serif" font-size="38" font-weight="900">${initials}</text>
    <rect x="0" y="286" width="480" height="74" fill="#2C1A12" fill-opacity="0.82"/>
    <text x="20" y="314" fill="#F3C794" font-family="Nunito,sans-serif" font-size="14" font-weight="800">${name} (${role})</text>
    <text x="20" y="336" fill="#FAF3EB" font-family="Nunito,sans-serif" font-size="12" font-weight="600">${timestamp} WIB • ${coords}</text>
    <rect x="364" y="302" width="96" height="24" rx="12" fill="#3D7A5A"/>
    <text x="412" y="318" text-anchor="middle" fill="#FFFFFF" font-family="Nunito,sans-serif" font-size="10.5" font-weight="800">GPS VERIFIED</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function makeSampleDoctorNote(name: string, date: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 360" width="480" height="360">
    <rect width="480" height="360" fill="#F7F4EE"/>
    <rect x="24" y="20" width="432" height="320" rx="12" fill="#FFFFFF" stroke="#D8C9B8" stroke-width="2"/>
    <rect x="24" y="20" width="432" height="58" rx="12" fill="#3D7A5A"/>
    <text x="46" y="48" fill="#FFFFFF" font-family="Nunito,sans-serif" font-size="16" font-weight="900">KLINIK PRATAMA SEHAT</text>
    <text x="46" y="66" fill="#D2F2DF" font-family="Nunito,sans-serif" font-size="11" font-weight="700">SURAT KETERANGAN DOKTER</text>
    <text x="46" y="114" fill="#2C1A12" font-family="Nunito,sans-serif" font-size="13" font-weight="700">Menerangkan bahwa:</text>
    <text x="46" y="140" fill="#2C1A12" font-family="Nunito,sans-serif" font-size="17" font-weight="900">${name}</text>
    <text x="46" y="174" fill="#5A4538" font-family="Nunito,sans-serif" font-size="12.5" font-weight="600">Perlu beristirahat selama 1 (satu) hari karena sakit</text>
    <text x="46" y="196" fill="#5A4538" font-family="Nunito,sans-serif" font-size="12.5" font-weight="600">terhitung tanggal ${date}.</text>
    <line x1="46" y1="226" x2="434" y2="226" stroke="#E5D5C3" stroke-width="1.5"/>
    <text x="310" y="264" fill="#6F5647" font-family="Nunito,sans-serif" font-size="11.5" font-weight="700">Dokter Pemeriksa,</text>
    <path d="M312 296 Q336 278 352 298 T396 290" fill="none" stroke="#2C1A12" stroke-width="2.5" stroke-linecap="round"/>
    <text x="310" y="318" fill="#2C1A12" font-family="Nunito,sans-serif" font-size="12" font-weight="800">dr. Hendra Wijaya</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function persistDb() {
  if (!sqlDb || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(DB_KEY, u8ToBase64(sqlDb.export()));
  } catch (e) {
    console.warn('[DEMO DB] Gagal menyimpan SQLite:', e);
  }
}

export function qAll<T = any>(sql: string, params: any[] = []): T[] {
  const stmt = sqlDb.prepare(sql);
  const rows: T[] = [];
  try {
    stmt.bind(params);
    while (stmt.step()) rows.push(stmt.getAsObject() as T);
  } finally {
    stmt.free();
  }
  return rows;
}

export function qOne<T = any>(sql: string, params: any[] = []): T | null {
  const rows = qAll<T>(sql, params);
  return rows.length ? rows[0] : null;
}

export function qRun(sql: string, params: any[] = []) {
  sqlDb.run(sql, params);
  persistDb();
}

export function qLastId(): number {
  const r = qOne<{ id: number }>('SELECT last_insert_rowid() AS id');
  return Number(r?.id || 0);
}

function createSchema() {
  sqlDb.run(`
    CREATE TABLE IF NOT EXISTS payroll_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE
    );
    CREATE TABLE IF NOT EXISTS national_holidays (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      holiday_date TEXT NOT NULL,
      name TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT DEFAULT '',
      is_system INTEGER NOT NULL DEFAULT 0,
      gaji_pokok INTEGER NOT NULL DEFAULT 0,
      tunjangan_tetap INTEGER NOT NULL DEFAULT 0,
      permissions_json TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nik TEXT NOT NULL UNIQUE,
      nama_lengkap TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role_id INTEGER NOT NULL,
      department_id INTEGER,
      atasan_id INTEGER,
      jabatan TEXT DEFAULT '',
      tanggal_masuk_kerja TEXT DEFAULT '2025-01-01',
      status_karyawan TEXT DEFAULT 'Tetap',
      akhir_kontrak TEXT,
      jenis_kelamin TEXT DEFAULT 'Laki-laki',
      pendidikan TEXT DEFAULT 'S1',
      asal_sekolah TEXT DEFAULT '',
      agama TEXT DEFAULT 'Islam',
      tempat_lahir TEXT DEFAULT 'Jakarta',
      tanggal_lahir TEXT DEFAULT '1998-01-01',
      status_pernikahan TEXT DEFAULT 'TK/0',
      jumlah_tanggungan INTEGER DEFAULT 0,
      no_ktp TEXT DEFAULT '',
      alamat_ktp TEXT DEFAULT '',
      alamat_domisi TEXT DEFAULT '',
      no_telp TEXT DEFAULT '',
      no_telp_darurat TEXT DEFAULT '',
      nama_bank TEXT DEFAULT '',
      no_rekening TEXT DEFAULT '',
      status_jp TEXT DEFAULT 'Tidak',
      sisa_cuti INTEGER DEFAULT 12,
      is_active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS attendances (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      clock_in TEXT NOT NULL,
      clock_out TEXT,
      clock_in_location TEXT DEFAULT '',
      clock_out_location TEXT DEFAULT '',
      tipe_absensi TEXT NOT NULL,
      status_approval TEXT NOT NULL,
      alasan_rejection TEXT,
      selfie_clock_in_url TEXT,
      selfie_clock_out_url TEXT
    );
    CREATE TABLE IF NOT EXISTS attendance_overrides (
      user_id INTEGER NOT NULL,
      month INTEGER NOT NULL,
      year INTEGER NOT NULL,
      hadir INTEGER NOT NULL,
      terlambat INTEGER NOT NULL,
      sakit INTEGER NOT NULL,
      izin INTEGER NOT NULL,
      cuti INTEGER NOT NULL,
      alpha INTEGER NOT NULL,
      PRIMARY KEY (user_id, month, year)
    );
    CREATE TABLE IF NOT EXISTS pengajuan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      atasan_id INTEGER,
      tipe_pengajuan TEXT NOT NULL,
      tanggal_mulai TEXT NOT NULL,
      tanggal_selesai TEXT NOT NULL,
      jam_mulai TEXT,
      jam_selesai TEXT,
      hours REAL DEFAULT 0,
      keterangan TEXT NOT NULL,
      file_lampiran TEXT,
      status_approval TEXT NOT NULL,
      alasan_rejection TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS kpi_evaluations (
      user_id INTEGER NOT NULL,
      month INTEGER NOT NULL,
      year INTEGER NOT NULL,
      attendance_score REAL DEFAULT 0,
      productivity_score REAL DEFAULT 0,
      quality_score REAL DEFAULT 0,
      teamwork_score REAL DEFAULT 0,
      total_score REAL DEFAULT 0,
      grade TEXT DEFAULT '-',
      incentive_percent REAL DEFAULT 0,
      incentive_amount REAL DEFAULT 0,
      notes TEXT DEFAULT '',
      kpi_status TEXT DEFAULT 'Draft',
      PRIMARY KEY (user_id, month, year)
    );
    CREATE TABLE IF NOT EXISTS payroll_adjustments (
      user_id INTEGER NOT NULL,
      month INTEGER NOT NULL,
      year INTEGER NOT NULL,
      bonus REAL DEFAULT 0,
      pot_kasbon REAL DEFAULT 0,
      pot_lain REAL DEFAULT 0,
      pot_terlambat REAL DEFAULT 0,
      PRIMARY KEY (user_id, month, year)
    );
    CREATE TABLE IF NOT EXISTS payroll_finals (
      month INTEGER NOT NULL,
      year INTEGER NOT NULL,
      saved_at TEXT NOT NULL,
      PRIMARY KEY (month, year)
    );
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT DEFAULT 'info',
      is_read INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity TEXT NOT NULL,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}

async function seedDb() {
  const adminHash = await hashPassword('admin123');
  const userHash = await hashPassword('password123');
  const now = new Date();
  const curMonth = now.getMonth() + 1;
  const curYear = now.getFullYear();
  const pad = (n: number) => String(n).padStart(2, '0');
  const ym = `${curYear}-${pad(curMonth)}`;
  const todayStr = `${ym}-${pad(now.getDate())}`;

  const settingsPairs: [string, string][] = [
    ['office_lat', '-6.175392'],
    ['office_lng', '106.827153'],
    ['office_radius_m', '100'],
    ['transport_per_day', '20000'],
    ['comm_allowance', '1000000'],
    ['work_start_time', '08:15:00'],
    ['kpi_grade_a_pct', '15'],
    ['kpi_grade_b_pct', '10'],
    ['kpi_grade_c_pct', '5'],
    ['kpi_grade_d_pct', '0'],
  ];
  settingsPairs.forEach(([k, v]) => sqlDb.run('INSERT INTO payroll_settings (key, value) VALUES (?, ?)', [k, v]));

  ['IT', 'HRD', 'Finance', 'Management'].forEach((n) => sqlDb.run('INSERT INTO departments (name) VALUES (?)', [n]));

  sqlDb.run('INSERT INTO national_holidays (holiday_date, name) VALUES (?, ?)', [`${curYear}-01-01`, 'Tahun Baru Masehi']);
  sqlDb.run('INSERT INTO national_holidays (holiday_date, name) VALUES (?, ?)', [`${curYear}-08-17`, 'Hari Kemerdekaan RI']);
  sqlDb.run('INSERT INTO national_holidays (holiday_date, name) VALUES (?, ?)', [`${curYear}-12-25`, 'Hari Raya Natal']);

  const rolesSeed = [
    [1, 'Admin', 'Kontrol penuh HRIS, Payroll, Master Data & RBAC', 1, 0, 0, JSON.stringify(['dashboard.admin','employees.manage','approvals.view','kpi.team','payroll.manage','reports.view','master.manage','rbac.manage'])],
    [2, 'Direktur', 'Approval eksekutif & evaluasi KPI Manager', 1, 8500000, 3000000, JSON.stringify(['approvals.view','kpi.team','ess.attendance','ess.requests','ess.slip'])],
    [3, 'Manager', 'Approval tim & evaluasi KPI bawahan langsung', 1, 7800000, 2000000, JSON.stringify(['approvals.view','kpi.team','ess.attendance','ess.requests','ess.slip'])],
    [4, 'Officer', 'Absensi GPS, pengajuan & slip gaji pribadi', 1, 5400000, 1000000, JSON.stringify(['ess.attendance','ess.requests','ess.slip'])],
  ];
  rolesSeed.forEach((r) => sqlDb.run('INSERT INTO roles (id, name, description, is_system, gaji_pokok, tunjangan_tetap, permissions_json) VALUES (?, ?, ?, ?, ?, ?, ?)', r));

  const usersSeed = [
    [1, 'ADM-001', 'Admin HRIS', 'admin@myhris.id', adminHash, 1, 2, null, 'HR Admin', '2023-01-10', 'Tetap', null, 'Laki-laki', 'S1', 'UI', 'Islam', 'Jakarta', '1992-05-12', 'TK/0', 0, '', 'Jakarta Selatan', 'Jakarta Selatan', '081200000001', '', '', '', 'Tidak', 12, 1],
    [5, 'DR-01', 'Fuad Irwan', 'fuad@myhris.id', userHash, 2, 4, null, 'Direktur Operasional', '2022-03-01', 'Tetap', null, 'Laki-laki', 'S2', 'ITB', 'Islam', 'Bandung', '1986-08-19', 'K/2', 2, '', 'Jakarta Pusat', 'Jakarta Pusat', '081200000005', '081299990005', 'Mandiri', '12400988712', 'Ya', 12, 1],
    [6, 'MN-00', 'Ambalang', 'ambalang@myhris.id', userHash, 3, 2, 5, 'HR Manager', '2023-06-15', 'Tetap', null, 'Laki-laki', 'S1', 'UGM', 'Islam', 'Yogyakarta', '1990-11-04', 'K/1', 1, '', 'Jakarta Selatan', 'Jakarta Selatan', '081200000006', '081299990006', 'BCA', '1665775276', 'Ya', 11, 1],
    [7, 'OFF-01', 'Rusdi Setiawan', 'rusdi@myhris.id', userHash, 4, 1, 6, 'Software Engineer', '2025-01-12', 'Kontrak', '2027-01-12', 'Laki-laki', 'S1', 'ITS', 'Islam', 'Surabaya', '1999-02-20', 'TK/0', 0, '', 'Depok', 'Depok', '081200000007', '', 'BCA', '5271009911', 'Tidak', 10, 1],
    [8, 'OFF-02', 'Rizky Pratama', 'rizky@myhris.id', userHash, 4, 3, 6, 'Finance Staff', '2025-01-04', 'Kontrak', '2027-01-04', 'Laki-laki', 'S1', 'Unpad', 'Islam', 'Bandung', '1998-07-08', 'TK/1', 1, '', 'Bekasi', 'Bekasi', '081200000008', '', 'BNI', '0887212233', 'Tidak', 12, 1],
    [9, 'OFF-03', 'Wandi Aditya', 'wandi@myhris.id', userHash, 4, 1, 6, 'Full Stack Developer', '2024-04-01', 'Tetap', null, 'Laki-laki', 'S1', 'Binus', 'Islam', 'Jakarta', '2001-08-07', 'TK/0', 0, '', 'Jakarta Barat', 'Jakarta Barat', '081200000009', '', 'BCA', '7140883321', 'Tidak', 12, 1],
  ];
  usersSeed.forEach((u) => sqlDb.run(
    `INSERT INTO users (id, nik, nama_lengkap, email, password_hash, role_id, department_id, atasan_id, jabatan, tanggal_masuk_kerja, status_karyawan, akhir_kontrak, jenis_kelamin, pendidikan, asal_sekolah, agama, tempat_lahir, tanggal_lahir, status_pernikahan, jumlah_tanggungan, no_ktp, alamat_ktp, alamat_domisi, no_telp, no_telp_darurat, nama_bank, no_rekening, status_jp, sisa_cuti, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    u
  ));

  // Sample approved attendances for realistic KPI & payroll numbers
  const sampleDays = [2, 3, 4, 5, 8, 9, 10, 11, 12, 15, 16, 17, 18, 19, 22];
  for (const uid of [5, 6, 7, 8, 9]) {
    const count = uid === 9 ? 15 : uid === 5 ? 14 : uid === 6 ? 13 : uid === 7 ? 12 : 11;
    for (let i = 0; i < Math.min(count, sampleDays.length); i++) {
      const d = sampleDays[i];
      if (d > now.getDate()) break;
      const dateStr = `${ym}-${pad(d)}`;
      const isLate = uid === 8 && i === 2;
      sqlDb.run(
        `INSERT INTO attendances (user_id, clock_in, clock_out, clock_in_location, clock_out_location, tipe_absensi, status_approval, alasan_rejection, selfie_clock_in_url, selfie_clock_out_url)
         VALUES (?, ?, ?, ?, ?, 'On-Site', 'Approved', NULL, NULL, NULL)`,
        [uid, `${dateStr} ${isLate ? '08:28:00' : '08:06:00'}`, `${dateStr} 17:12:00`, '-6.175392,106.827153', '-6.175392,106.827153']
      );
    }
  }

  // Pending selfie attendances (immediately viewable in Approval!)
  sqlDb.run(
    `INSERT INTO attendances (user_id, clock_in, clock_out, clock_in_location, clock_out_location, tipe_absensi, status_approval, alasan_rejection, selfie_clock_in_url, selfie_clock_out_url)
     VALUES (?, ?, NULL, ?, NULL, 'Luar Kantor', 'Pending', NULL, ?, NULL)`,
    [6, `${todayStr} 08:12:00`, '-6.1792,106.8426', makeSampleSelfie('Ambalang', 'Manager', `${todayStr} 08:12`, '-6.1792, 106.8426')]
  );
  sqlDb.run(
    `INSERT INTO attendances (user_id, clock_in, clock_out, clock_in_location, clock_out_location, tipe_absensi, status_approval, alasan_rejection, selfie_clock_in_url, selfie_clock_out_url)
     VALUES (?, ?, NULL, ?, NULL, 'Work From Home', 'Pending', NULL, ?, NULL)`,
    [8, `${todayStr} 08:28:00`, '-6.2241,106.8091', makeSampleSelfie('Rizky Pratama', 'Officer', `${todayStr} 08:28`, 'WFH — VPN Aktif')]
  );

  // Pengajuan seed
  sqlDb.run(
    `INSERT INTO pengajuan (user_id, atasan_id, tipe_pengajuan, tanggal_mulai, tanggal_selesai, jam_mulai, jam_selesai, hours, keterangan, file_lampiran, status_approval, alasan_rejection, created_at)
     VALUES (9, 6, 'Lembur', ?, ?, '18:00:00', '21:00:00', 3, 'Deploy rilis modul RBAC & Audit Trail', NULL, 'Approved', NULL, ?)`,
    [`${ym}-21`, `${ym}-21`, `${todayStr} 10:00:00`]
  );
  sqlDb.run(
    `INSERT INTO pengajuan (user_id, atasan_id, tipe_pengajuan, tanggal_mulai, tanggal_selesai, jam_mulai, jam_selesai, hours, keterangan, file_lampiran, status_approval, alasan_rejection, created_at)
     VALUES (7, 6, 'Izin Sakit', ?, ?, NULL, NULL, 0, 'Demam & istirahat dokter (surat terlampir)', ?, 'Approved', NULL, ?)`,
    [`${ym}-18`, `${ym}-18`, makeSampleDoctorNote('Rusdi Setiawan', `${ym}-18`), `${todayStr} 07:30:00`]
  );
  sqlDb.run(
    `INSERT INTO pengajuan (user_id, atasan_id, tipe_pengajuan, tanggal_mulai, tanggal_selesai, jam_mulai, jam_selesai, hours, keterangan, file_lampiran, status_approval, alasan_rejection, created_at)
     VALUES (8, 5, 'Cuti', ?, ?, NULL, NULL, 0, 'Liburan akhir tahun bersama keluarga', NULL, 'Pending', NULL, ?)`,
    [`${ym}-29`, `${ym}-30`, `${todayStr} 09:15:00`]
  );

  // KPI seed
  const kpiSeed: [number, number, number, number, number, string][] = [
    [5, 96, 92, 94, 90, 'Target strategis tercapai'],
    [6, 92, 88, 86, 90, 'Koordinasi lintas tim solid'],
    [7, 88, 84, 85, 82, 'Perlu konsistensi dokumentasi'],
    [8, 82, 78, 80, 84, 'Laporan tepat waktu'],
    [9, 95, 94, 92, 91, 'Eksekusi pengembangan sangat baik'],
  ];
  kpiSeed.forEach(([uid, att, prod, qual, team, notes]) => {
    const total = Number((att * 0.25 + prod * 0.35 + qual * 0.25 + team * 0.15).toFixed(2));
    const grade = total >= 90 ? 'A' : total >= 80 ? 'B' : total >= 70 ? 'C' : 'D';
    const pct = grade === 'A' ? 15 : grade === 'B' ? 10 : grade === 'C' ? 5 : 0;
    const role = qOne<{ gaji_pokok: number }>('SELECT r.gaji_pokok FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?', [uid]);
    const inc = Math.round((role?.gaji_pokok || 0) * (pct / 100));
    sqlDb.run(
      `INSERT INTO kpi_evaluations (user_id, month, year, attendance_score, productivity_score, quality_score, teamwork_score, total_score, grade, incentive_percent, incentive_amount, notes, kpi_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Final')`,
      [uid, curMonth, curYear, att, prod, qual, team, total, grade, pct, inc, notes]
    );
  });

  // Notifications & audit logs
  sqlDb.run('INSERT INTO notifications (user_id, title, message, type, is_read, created_at) VALUES (NULL, ?, ?, ?, 0, ?)', ['Absensi Selfie Menunggu', 'Ambalang mengajukan absensi Luar Kantor.', 'warning', `${todayStr} 08:12:00`]);
  sqlDb.run('INSERT INTO notifications (user_id, title, message, type, is_read, created_at) VALUES (NULL, ?, ?, ?, 0, ?)', ['Pengajuan Cuti Baru', 'Rizky Pratama mengajukan Cuti (2 hari).', 'info', `${todayStr} 09:15:00`]);
  sqlDb.run('INSERT INTO audit_logs (actor_name, actor_role, action, entity, summary, created_at) VALUES (?, ?, ?, ?, ?, ?)', ['Admin HRIS', 'Admin', 'UPDATE', 'payroll', 'Aktifkan skema BPJS Cap 2026 & Lembur PP 35/2021', `${todayStr} 07:10:00`]);
  sqlDb.run('INSERT INTO audit_logs (actor_name, actor_role, action, entity, summary, created_at) VALUES (?, ?, ?, ?, ?, ?)', ['Ambalang', 'Manager', 'APPROVE', 'pengajuan', 'Setujui lembur 3 jam Wandi Aditya', `${todayStr} 08:05:00`]);

  persistDb();
}

export function ensureDemoDb(): Promise<void> {
  if (sqlDb) return Promise.resolve();
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const initSqlJs = await loadSqlJsScript();
    const SQL = await initSqlJs({ locateFile: (file: string) => `${SQL_CDN}/${file}` });
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(DB_KEY) : null;
    if (saved) {
      try {
        sqlDb = new SQL.Database(base64ToU8(saved));
        qOne('SELECT COUNT(*) AS cnt FROM users');
        return;
      } catch {
        localStorage.removeItem(DB_KEY);
      }
    }
    sqlDb = new SQL.Database();
    createSchema();
    await seedDb();
  })();

  return initPromise;
}

export function getSettingsMap(): Record<string, any> {
  const map: Record<string, string> = {};
  qAll<{ key: string; value: string }>('SELECT key, value FROM payroll_settings').forEach((r) => {
    map[r.key] = r.value;
  });
  return {
    office_lat: Number(map.office_lat ?? -6.175392),
    office_lng: Number(map.office_lng ?? 106.827153),
    office_radius_m: Number(map.office_radius_m ?? 100),
    transport_per_day: Number(map.transport_per_day ?? 20000),
    comm_allowance: Number(map.comm_allowance ?? 1000000),
    work_start_time: map.work_start_time || '08:15:00',
    kpi_grade_a_pct: Number(map.kpi_grade_a_pct ?? 15),
    kpi_grade_b_pct: Number(map.kpi_grade_b_pct ?? 10),
    kpi_grade_c_pct: Number(map.kpi_grade_c_pct ?? 5),
    kpi_grade_d_pct: Number(map.kpi_grade_d_pct ?? 0),
  };
}

export function countWorkdays(month: number, year: number) {
  const daysInMonth = new Date(year, month, 0).getDate();
  const holidays = qAll<{ holiday_date: string }>('SELECT holiday_date FROM national_holidays WHERE holiday_date LIKE ?', [`${year}-${String(month).padStart(2, '0')}-%`]).map((h) => h.holiday_date);
  const now = new Date();
  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth() + 1;
  const isPastMonth = year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1);
  let workdays = 0;
  let elapsed = 0;
  let holidayOnWorkday = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(year, month - 1, d);
    const dow = dt.getDay();
    const ds = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (dow !== 0 && dow !== 6) {
      if (holidays.includes(ds)) holidayOnWorkday++;
      else {
        workdays++;
        if (isPastMonth || (isCurrentMonth && d <= now.getDate())) elapsed++;
      }
    }
  }
  return { workdays_in_month: workdays, workdays_elapsed: elapsed, holidays_in_month: holidayOnWorkday, days_in_month: daysInMonth };
}

export function calcBpjs(basis: number, statusJp: string) {
  const kesB = Math.min(basis, 12000000);
  const jpB = statusJp === 'Ya' ? Math.min(basis, 11086300) : 0;
  const kes_pt = Math.round(kesB * 0.04);
  const kes_kar = Math.round(kesB * 0.01);
  const jht_pt = Math.round(basis * 0.037);
  const jht_kar = Math.round(basis * 0.02);
  const jkk = Math.round(basis * 0.0024);
  const jkm = Math.round(basis * 0.003);
  const jp_pt = Math.round(jpB * 0.02);
  const jp_kar = Math.round(jpB * 0.01);
  return {
    basis_bpjs: basis,
    kes_pt,
    kes_kar,
    jht_pt,
    jht_kar,
    jkk,
    jkm,
    jp_pt,
    jp_kar,
    total_kar: kes_kar + jht_kar + jp_kar,
    total_iuran: kes_pt + kes_kar + jht_pt + jht_kar + jkk + jkm + jp_pt + jp_kar,
  };
}

export function calcLembur(hourly: number, hours: number): number {
  if (!hours || hours <= 0) return 0;
  const h1 = Math.min(hours, 1);
  const h2 = Math.max(0, hours - 1);
  return Math.round(hourly * (h1 * 1.5 + h2 * 2));
}

export function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function buildUserObject(row: any) {
  if (!row) return null;
  const role = qOne<any>('SELECT * FROM roles WHERE id = ?', [row.role_id]);
  const dept = row.department_id ? qOne<any>('SELECT name FROM departments WHERE id = ?', [row.department_id]) : null;
  const atasan = row.atasan_id ? qOne<any>('SELECT nama_lengkap FROM users WHERE id = ?', [row.atasan_id]) : null;
  return {
    ...row,
    password_hash: undefined,
    role: role?.name || 'Officer',
    role_name: role?.name || 'Officer',
    gaji_pokok: role?.gaji_pokok || 0,
    tunjangan_tetap: role?.tunjangan_tetap || 0,
    permissions: JSON.parse(role?.permissions_json || '[]'),
    department_name: dept?.name || '-',
    atasan_name: atasan?.nama_lengkap || null,
    is_active: row.is_active === 1,
  };
}

function localTimestamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export function logAudit(actor: any, action: string, entity: string, summary: string) {
  qRun(
    'INSERT INTO audit_logs (actor_name, actor_role, action, entity, summary, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [actor?.nama_lengkap || 'System', actor?.role_name || 'Admin', action, entity, summary, localTimestamp()]
  );
}

export function addNotif(userId: number | null, title: string, message: string, type = 'info') {
  qRun(
    'INSERT INTO notifications (user_id, title, message, type, is_read, created_at) VALUES (?, ?, ?, ?, 0, ?)',
    [userId, title, message, type, localTimestamp()]
  );
}
