# MyHRIS — Integrated HR & Payroll Management

Sistem HRIS & Payroll terpadu (Web, Android & iOS) berbasis **Node.js + Express + MySQL** dan **Expo React Native (Material 3 Rounded — Warm Espresso Brown & Cream, Font Nunito)**.

## Fitur Utama
- **Absensi Geolocation & Selfie**: Deteksi radius kantor otomatis; di luar radius wajib selfie & approval atasan.
- **Pengajuan Core (4 Tipe)**: `Cuti` (*Tahunan* potong kuota skip weekend/libur nasional & *Khusus* bebas kuota), `Sakit`, `Izin`, dan `Lembur` (terhubung otomatis ke Payroll). WFH langsung lewat menu **Absensi**.
- **Approval Fleksibel (Manager / Direktur)**: Karyawan bebas memilih kandidat approver (`Manager` / `Direktur` / role berizin `approvals.view`); `Admin` tidak bisa ditargetkan dan berfungsi sebagai *Full Override*.
- **Full Auto-Calculate Payroll (Standar Indonesia 2026)**:
  - Plafon **BPJS Kesehatan (Rp 12.000.000)** & **BPJS JP (Rp 10.547.400 / Rp 11.086.300 mulai Mar 2026)**.
  - **Lembur Progresif PP 35/2021** (`1.5x` jam ke-1, `2x` jam ke-2 dst; hari libur `2x/3x/4x`).
  - **PPh 21 TER (PP 58/2023)** & **Rekonsiliasi Tahunan Desember (PMK 168/2023)**.
  - Slip Gaji PDF & Export Excel (`Absensi`, `BPJS`, `Pajak`, `Payroll`) via header `Authorization: Bearer`.
- **KPI Berbobot Otomatis**: Kehadiran GPS (25%) + Produktivitas (35%) + Kualitas (25%) + Teamwork (15%) → insentif otomatis masuk Payroll.
- **Dynamic RBAC & Master Data**: Buat/edit/hapus role kustom langsung dari web, matriks hak akses (11 permission), struktur gaji pokok per role, departemen, hari libur nasional, dan *lifecycle* nonaktif/resign karyawan.
- **Keamanan & Kepatuhan**: Audit trail permanen (`audit_logs`), notifikasi in-app, proteksi modal anti-interupsi (`ProtectedModal` / `ProcessingOverlay`), rate-limit login, ganti password, edit kontak mandiri, & export data pribadi (UU PDP).

## Struktur Folder
```text
.
├── package.json            # Monorepo runner (concurrently)
├── Database/               # Skema & seed SQL awal
├── hris-backend/           # Express REST API + MySQL + PDF/Excel generator
└── hris-frontend-expo/     # Expo React Native (Web / Android / iOS)
```

## Menjalankan Secara Lokal
1. Install dependensi (root, backend, frontend):
   ```bash
   npm install
   npm --prefix hris-backend install
   npm --prefix hris-frontend-expo install
   ```
2. Salin `.env.example` menjadi `.env` di `hris-backend/` dan `hris-frontend-expo/`, lalu sesuaikan konfigurasi MySQL & `JWT_SECRET`.
3. Pastikan MySQL menyala (database `hris`). Skema tabel tambahan akan otomatis dibuat oleh `schemaBootstrap.js` saat backend berjalan.
4. Jalankan backend + frontend bersamaan dari root:
   ```bash
   npm start
   ```
   - Backend API: `http://localhost:5000`
   - Frontend Web: `http://localhost:8081`
