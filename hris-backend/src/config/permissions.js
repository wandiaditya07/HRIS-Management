/**
 * Canonical RBAC Permission Catalog for MyHRIS.
 * Kept as a single source of truth for schema seeding, middleware checks, and Web UI matrix.
 */
const PERMISSION_CATALOG = [
  { key: 'dashboard.admin', label: 'Admin Dashboard', group: 'Manajemen & Admin', desc: 'Akses ringkasan kontrol HRIS' },
  { key: 'employees.manage', label: 'Kelola Karyawan', group: 'Manajemen & Admin', desc: 'Tambah, edit, nonaktif/resign karyawan' },
  { key: 'approvals.view', label: 'Menu Approval', group: 'Manajemen & Admin', desc: 'Setujui / tolak pengajuan & absensi bawahan' },
  { key: 'kpi.team', label: 'Evaluasi KPI Tim', group: 'Manajemen & Admin', desc: 'Nilai KPI bawahan & lihat skor tim' },
  { key: 'payroll.manage', label: 'Kelola Payroll', group: 'Manajemen & Admin', desc: 'Hitung, ubah rumus & finalisasi gaji' },
  { key: 'reports.view', label: 'Laporan & Export', group: 'Manajemen & Admin', desc: 'Rekap Absensi, BPJS, Pajak & Excel' },
  { key: 'master.manage', label: 'Master Data & Audit', group: 'Manajemen & Admin', desc: 'Departemen, libur nasional & audit trail' },
  { key: 'rbac.manage', label: 'Manajemen Role (RBAC)', group: 'Manajemen & Admin', desc: 'Buat, ubah & hapus role serta hak akses' },
  { key: 'ess.attendance', label: 'Absensi Mandiri', group: 'Self-Service Karyawan', desc: 'Clock-in/out GPS & foto selfie' },
  { key: 'ess.requests', label: 'Pengajuan Mandiri', group: 'Self-Service Karyawan', desc: 'Ajukan cuti, izin, WFH & lembur' },
  { key: 'ess.slip', label: 'KPI & Slip Pribadi', group: 'Self-Service Karyawan', desc: 'Lihat KPI & unduh slip gaji PDF sendiri' },
];

const ALL_PERMISSION_KEYS = PERMISSION_CATALOG.map((p) => p.key);

const DEFAULT_ROLE_PERMISSIONS = {
  Admin: [
    'dashboard.admin',
    'employees.manage',
    'approvals.view',
    'kpi.team',
    'payroll.manage',
    'reports.view',
    'master.manage',
    'rbac.manage',
  ],
  Direktur: ['approvals.view', 'kpi.team', 'ess.attendance', 'ess.requests', 'ess.slip'],
  Manager: ['approvals.view', 'kpi.team', 'ess.attendance', 'ess.requests', 'ess.slip'],
  Officer: ['ess.attendance', 'ess.requests', 'ess.slip'],
};

const DEFAULT_ROLE_DESCRIPTIONS = {
  Admin: 'Kontrol penuh operasional HRIS, payroll, master data & hak akses',
  Direktur: 'Pimpinan puncak — approval manager & evaluasi KPI eksekutif',
  Manager: 'Kepala tim — approval & evaluasi KPI bawahan langsung',
  Officer: 'Karyawan operasional — absensi, pengajuan & slip gaji mandiri',
};

const parsePermissions = (raw, roleName) => {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // fall through
    }
  }
  return DEFAULT_ROLE_PERMISSIONS[roleName] || ['ess.attendance', 'ess.requests', 'ess.slip'];
};

module.exports = {
  PERMISSION_CATALOG,
  ALL_PERMISSION_KEYS,
  DEFAULT_ROLE_PERMISSIONS,
  DEFAULT_ROLE_DESCRIPTIONS,
  parsePermissions,
};
