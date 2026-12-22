Sistem Manajemen SDM & Payroll

Aplikasi HRIS terintegrasi yang mendukung absensi GPS/Foto Selfie, pengajuan cuti/izin, laporan pajak PPh 21 TER, dan payroll otomatis.

🚀 Fitur Utama
-   Absensi Multi-Lapis:   GPS Presisi, IP-Geolocation Fallback, dan Foto Selfie.
-   Manajemen Pengajuan:   Cuti, Sakit, Izin, Lembur, dan WFH dengan sistem persetujuan hierarki.
-   Laporan Otomatis:   Laporan Kehadiran (with Manual Override), BPJS, dan Pajak PPh 21 (Format TER 2024).
-   Payroll:   Perhitungan gaji otomatis, slip gaji PDF, dan ekspor data ke Excel.
-   Multi-Platform:   Berjalan optimal di Web (Browser) dan Mobile (Android/iOS via Expo).


🛠️ Persyaratan Sistem
Pastikan perangkat Anda sudah terinstal:
1.    Node.js   (Versi 20 LTS atau 22).
2.    MySQL   (XAMPP / Laragon / MariaDB).
3.    Expo Go   (Download di Play Store/App Store untuk testing di HP).


📦 Panduan Instalasi

    1. Database Setup
1.  Buka phpMyAdmin atau MySQL Client Anda.
2.  Buat database baru dengan nama `hris_db` (atau sesuai keinginan).
3.  Import file `hris.sql` yang ada di folder `Database` ini ke dalam database tersebut.

    
    
    2. Backend Setup (`hris-backend`)
1.  Buka terminal di folder `hris-backend`.
2.  Jalankan perintah: `npm install` dan tunggu hingga selesai install dependensi (paket).
3.  Buka file `.env` dan sesuaikan konfigurasinya:
    ```env
    PORT=5000
    DB_HOST=localhost
    DB_USER=root 
    DB_PASS= (sesuaikan dengan password user login database. jika default dikosongkan saja)
    DB_NAME=hris_db (sesuaikan dengan nama database)
    JWT_SECRET=your_secret_key_here (ini bisa disesuaikan dengan keinginan)
    ```
4.  Jalankan server: `npm run start` atau `npm run dev`.

    
    
    
    3. Frontend Setup (`hris-frontend-expo`)
1.  Buka terminal dan masuk ke folder `hris-frontend-expo`.
2.  Jalankan perintah: `npm install`.
3.  Buka file `.env` dan sesuaikan IP Laptop Anda (Penting untuk testing di HP): contoh lihat ip address di windows : ketik `ipconfig` di terminal dan sesuaikan dengan ip address yang didapat
    ```env
    API_URL=http://192.168.1.XX:5000/api
    ```
4.  Jalankan aplikasi: `npx expo start --tunnel -c`.


   🔑 Akun Default (Testing)

   Data ini bisa diubah di database, bisa disesuaikan
   
    Role : Admin
    Username : admin@hris.com (bisa diubah sewaktu waktu di database)
    Password : login123
    
    **untuk akun Direktur, Manager, dan Officer bisa dibuat di dalam menu Data karyawan Admin**


   💡 Catatan Penting

-   IP Address:   Selalu pastikan `API_URL` di frontend menggunakan IP Local laptop Anda (misal `192.168.1.9`) agar HP Anda bisa berkomunikasi dengan server backend saat menggunakan Expo Go.
-   Manual Override:   Admin memiliki wewenang untuk mengedit angka kehadiran di menu Laporan jika terjadi kesalahan sistem/lupa absen.
-   Pajak:   Perhitungan menggunakan skema TER (Tarif Efektif Rata-rata) terbaru sesuai regulasi pemerintah Indonesia.

