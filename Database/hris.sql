-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Host: localhost:3306
-- Generation Time: Jun 30, 2026 at 09:53 AM
-- Server version: 8.4.3
-- PHP Version: 8.3.30

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `hris`
--

-- --------------------------------------------------------

--
-- Table structure for table `attendances`
--

CREATE TABLE `attendances` (
  `id` bigint UNSIGNED NOT NULL,
  `user_id` int UNSIGNED NOT NULL,
  `clock_in` datetime NOT NULL,
  `clock_in_location` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `selfie_clock_in_url` longtext COLLATE utf8mb4_unicode_ci,
  `clock_out` datetime DEFAULT NULL,
  `clock_out_location` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `selfie_clock_out_url` longtext COLLATE utf8mb4_unicode_ci,
  `tipe_absensi` enum('On-Site','Work From Home','Luar Kantor','Alpha','Izin','Sakit','Cuti') COLLATE utf8mb4_unicode_ci NOT NULL,
  `status_approval` enum('Pending','Approved','Rejected') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Approved',
  `approval_by_id` int UNSIGNED DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `attendances`
--

INSERT INTO `attendances` (`id`, `user_id`, `clock_in`, `clock_in_location`, `selfie_clock_in_url`, `clock_out`, `clock_out_location`, `selfie_clock_out_url`, `tipe_absensi`, `status_approval`, `approval_by_id`, `created_at`) VALUES
(2, 7, '2026-05-27 17:04:30', '-6.3713972,106.8560555', '/uploads/attendance/in-7-1779876270400.jpg', NULL, NULL, NULL, 'Luar Kantor', 'Approved', 6, '2026-05-27 10:04:30'),
(3, 6, '2026-06-16 15:39:37', '-6.1792623,106.8426537', '/uploads/attendance/in-6-1781599177855.jpg', NULL, NULL, NULL, 'Luar Kantor', 'Pending', NULL, '2026-06-16 08:39:37');

-- --------------------------------------------------------

--
-- Table structure for table `departments`
--

CREATE TABLE `departments` (
  `id` int UNSIGNED NOT NULL,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `departments`
--

INSERT INTO `departments` (`id`, `name`) VALUES
(1, 'IT'),
(2, 'HRD'),
(3, 'Finance'),
(4, 'Management');

-- --------------------------------------------------------

--
-- Table structure for table `payroll_adjustments`
--

CREATE TABLE `payroll_adjustments` (
  `id` int NOT NULL,
  `user_id` int UNSIGNED NOT NULL,
  `month` int NOT NULL,
  `year` int NOT NULL,
  `bonus` decimal(15,2) DEFAULT '0.00',
  `thr` decimal(15,2) DEFAULT '0.00',
  `pinjaman` decimal(15,2) DEFAULT '0.00',
  `potongan_lain` decimal(15,2) DEFAULT '0.00',
  `hadir_manual` int DEFAULT '-1',
  `terlambat_manual` int DEFAULT '-1',
  `sakit_manual` int DEFAULT '-1',
  `izin_manual` int DEFAULT '-1',
  `cuti_manual` int DEFAULT '-1',
  `alpha_manual` int DEFAULT '-1',
  `pph21_manual` decimal(15,2) DEFAULT '-1.00',
  `tunj_kom_override` decimal(15,2) DEFAULT NULL,
  `total_pengurang_manual` decimal(15,2) DEFAULT '-1.00',
  `gaji_bersih_manual` decimal(15,2) DEFAULT '-1.00',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `payroll_final`
--

CREATE TABLE `payroll_final` (
  `id` int NOT NULL,
  `user_id` int UNSIGNED NOT NULL,
  `month` int NOT NULL,
  `year` int NOT NULL,
  `gaji_pokok` decimal(15,2) DEFAULT '0.00',
  `tunjangan_tetap` decimal(15,2) DEFAULT '0.00',
  `tunjangan_transport` decimal(15,2) DEFAULT '0.00',
  `tunjangan_komunikasi` decimal(15,2) DEFAULT '0.00',
  `lembur` decimal(15,2) DEFAULT '0.00',
  `bonus` decimal(15,2) DEFAULT '0.00',
  `thr` decimal(15,2) DEFAULT '0.00',
  `total_bruto` decimal(15,2) DEFAULT '0.00',
  `potongan_bpjs_tk` decimal(15,2) DEFAULT '0.00',
  `potongan_bpjs_jp` decimal(15,2) DEFAULT '0.00',
  `potongan_bpjs_kes` decimal(15,2) DEFAULT '0.00',
  `potongan_pph21` decimal(15,2) DEFAULT '0.00',
  `potongan_pinjaman` decimal(15,2) DEFAULT '0.00',
  `potongan_lain` decimal(15,2) DEFAULT '0.00',
  `total_pengurang` decimal(15,2) DEFAULT '0.00',
  `gaji_bersih` decimal(15,2) DEFAULT '0.00',
  `is_final` tinyint(1) DEFAULT '0',
  `total_hadir` int DEFAULT '0',
  `nama_bank` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `no_rekening` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `payroll_final`
--

INSERT INTO `payroll_final` (`id`, `user_id`, `month`, `year`, `gaji_pokok`, `tunjangan_tetap`, `tunjangan_transport`, `tunjangan_komunikasi`, `lembur`, `bonus`, `thr`, `total_bruto`, `potongan_bpjs_tk`, `potongan_bpjs_jp`, `potongan_bpjs_kes`, `potongan_pph21`, `potongan_pinjaman`, `potongan_lain`, `total_pengurang`, `gaji_bersih`, `is_final`, `total_hadir`, `nama_bank`, `no_rekening`, `created_at`, `updated_at`) VALUES
(13, 5, 6, 2026, 8500000.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 12500000.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 865884.00, 11634116.00, 1, 0, 'BSI', '6674200896', '2026-06-30 09:31:29', '2026-06-30 09:31:29'),
(14, 6, 6, 2026, 7800000.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 10820000.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 575623.00, 10244377.00, 1, 1, 'BCA', '1665775276', '2026-06-30 09:31:29', '2026-06-30 09:31:29'),
(15, 7, 6, 2026, 5400000.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 7400000.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 307358.00, 7092642.00, 1, 0, 'BRI', '227866542', '2026-06-30 09:31:29', '2026-06-30 09:31:29'),
(16, 8, 6, 2026, 5400000.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 7400000.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 307358.00, 7092642.00, 1, 0, 'BCA', '66767175627', '2026-06-30 09:31:29', '2026-06-30 09:31:29'),
(17, 9, 6, 2026, 5400000.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 7400000.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 307358.00, 7092642.00, 1, 0, 'BCA', '1663995677', '2026-06-30 09:31:29', '2026-06-30 09:31:29');

-- --------------------------------------------------------

--
-- Table structure for table `payroll_transaction_details`
--

CREATE TABLE `payroll_transaction_details` (
  `id` int NOT NULL,
  `payroll_final_id` int NOT NULL,
  `component_name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `type` enum('earning','deduction') COLLATE utf8mb4_unicode_ci NOT NULL,
  `amount` decimal(15,2) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `payroll_transaction_details`
--

INSERT INTO `payroll_transaction_details` (`id`, `payroll_final_id`, `component_name`, `type`, `amount`) VALUES
(1, 13, 'Gaji Pokok', 'earning', 8500000.00),
(2, 13, 'Tunjangan Tetap', 'earning', 3000000.00),
(3, 13, 'Tunjangan Komunikasi', 'earning', 1000000.00),
(4, 13, 'Tunjangan Transportasi', 'earning', 0.00),
(5, 13, 'BPJS Ketenagakerjaan', 'deduction', 230000.00),
(6, 13, 'BPJS Jaminan Pensiun', 'deduction', 0.00),
(7, 13, 'BPJS Kesehatan', 'deduction', 115000.00),
(8, 13, 'PPh 21', 'deduction', 520884.00),
(9, 14, 'Gaji Pokok', 'earning', 7800000.00),
(10, 14, 'Tunjangan Tetap', 'earning', 2000000.00),
(11, 14, 'Tunjangan Komunikasi', 'earning', 1000000.00),
(12, 14, 'Tunjangan Transportasi', 'earning', 20000.00),
(13, 14, 'BPJS Ketenagakerjaan', 'deduction', 196000.00),
(14, 14, 'BPJS Jaminan Pensiun', 'deduction', 0.00),
(15, 14, 'BPJS Kesehatan', 'deduction', 98000.00),
(16, 14, 'PPh 21', 'deduction', 281623.00),
(17, 15, 'Gaji Pokok', 'earning', 5400000.00),
(18, 15, 'Tunjangan Tetap', 'earning', 1000000.00),
(19, 15, 'Tunjangan Komunikasi', 'earning', 1000000.00),
(20, 15, 'Tunjangan Transportasi', 'earning', 0.00),
(21, 15, 'BPJS Ketenagakerjaan', 'deduction', 128000.00),
(22, 15, 'BPJS Jaminan Pensiun', 'deduction', 0.00),
(23, 15, 'BPJS Kesehatan', 'deduction', 64000.00),
(24, 15, 'PPh 21', 'deduction', 115358.00),
(25, 16, 'Gaji Pokok', 'earning', 5400000.00),
(26, 16, 'Tunjangan Tetap', 'earning', 1000000.00),
(27, 16, 'Tunjangan Komunikasi', 'earning', 1000000.00),
(28, 16, 'Tunjangan Transportasi', 'earning', 0.00),
(29, 16, 'BPJS Ketenagakerjaan', 'deduction', 128000.00),
(30, 16, 'BPJS Jaminan Pensiun', 'deduction', 0.00),
(31, 16, 'BPJS Kesehatan', 'deduction', 64000.00),
(32, 16, 'PPh 21', 'deduction', 115358.00),
(33, 17, 'Gaji Pokok', 'earning', 5400000.00),
(34, 17, 'Tunjangan Tetap', 'earning', 1000000.00),
(35, 17, 'Tunjangan Komunikasi', 'earning', 1000000.00),
(36, 17, 'Tunjangan Transportasi', 'earning', 0.00),
(37, 17, 'BPJS Ketenagakerjaan', 'deduction', 128000.00),
(38, 17, 'BPJS Jaminan Pensiun', 'deduction', 0.00),
(39, 17, 'BPJS Kesehatan', 'deduction', 64000.00),
(40, 17, 'PPh 21', 'deduction', 115358.00);

-- --------------------------------------------------------

--
-- Table structure for table `pengajuan`
--

CREATE TABLE `pengajuan` (
  `id` bigint UNSIGNED NOT NULL,
  `user_id` int UNSIGNED NOT NULL,
  `atasan_id` int UNSIGNED NOT NULL,
  `tipe_pengajuan` enum('Cuti','Cuti Khusus','Izin Sakit','Izin Biasa','WFH','Lembur') COLLATE utf8mb4_unicode_ci NOT NULL,
  `tanggal_mulai` date NOT NULL,
  `tanggal_selesai` date NOT NULL,
  `jam_mulai` time DEFAULT NULL,
  `jam_selesai` time DEFAULT NULL,
  `keterangan` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `file_lampiran` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status_approval` enum('Pending','Approved','Rejected') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pending',
  `approved_at` datetime DEFAULT NULL,
  `rejected_at` datetime DEFAULT NULL,
  `alasan_rejection` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `pengajuan`
--

INSERT INTO `pengajuan` (`id`, `user_id`, `atasan_id`, `tipe_pengajuan`, `tanggal_mulai`, `tanggal_selesai`, `jam_mulai`, `jam_selesai`, `keterangan`, `file_lampiran`, `status_approval`, `approved_at`, `rejected_at`, `alasan_rejection`, `created_at`, `updated_at`) VALUES
(1, 7, 6, 'Izin Sakit', '2026-05-29', '2026-05-31', NULL, NULL, 'Sakit Pak', '/uploads/pengajuan/doc-7-1779876536214.jpg', 'Approved', '2026-05-27 17:14:29', NULL, NULL, '2026-05-27 10:08:56', '2026-05-27 10:14:29');

-- --------------------------------------------------------

--
-- Table structure for table `roles`
--

CREATE TABLE `roles` (
  `id` tinyint UNSIGNED NOT NULL,
  `name` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `gaji_pokok` decimal(15,2) DEFAULT '0.00',
  `tunjangan_tetap` decimal(15,2) DEFAULT '0.00'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `roles`
--

INSERT INTO `roles` (`id`, `name`, `gaji_pokok`, `tunjangan_tetap`) VALUES
(1, 'Admin', 0.00, 0.00),
(2, 'Direktur', 8500000.00, 3000000.00),
(3, 'Manager', 7800000.00, 2000000.00),
(4, 'Officer', 5400000.00, 1000000.00);

-- --------------------------------------------------------

--
-- Table structure for table `salary_components`
--

CREATE TABLE `salary_components` (
  `id` int NOT NULL,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `type` enum('earning','deduction') COLLATE utf8mb4_unicode_ci NOT NULL,
  `amount_type` enum('fixed','percentage','per_attendance') COLLATE utf8mb4_unicode_ci NOT NULL,
  `is_taxable` tinyint(1) DEFAULT '1',
  `is_bpjs_base` tinyint(1) DEFAULT '0',
  `default_amount` decimal(15,2) DEFAULT '0.00',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `salary_components`
--

INSERT INTO `salary_components` (`id`, `name`, `type`, `amount_type`, `is_taxable`, `is_bpjs_base`, `default_amount`, `created_at`) VALUES
(1, 'Tunjangan Tetap', 'earning', 'fixed', 1, 1, 3000000.00, '2026-06-30 03:53:39'),
(2, 'Tunjangan Komunikasi', 'earning', 'fixed', 1, 0, 1000000.00, '2026-06-30 03:53:39'),
(3, 'Tunjangan Transport', 'earning', 'per_attendance', 1, 0, 20000.00, '2026-06-30 03:53:39'),
(4, 'Tunjangan Jabatan', 'earning', 'fixed', 1, 1, 0.00, '2026-06-30 04:23:50');

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id` int UNSIGNED NOT NULL,
  `role_id` tinyint UNSIGNED NOT NULL,
  `department_id` int UNSIGNED DEFAULT NULL,
  `atasan_id` int UNSIGNED DEFAULT NULL,
  `email` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `nik` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `nama_lengkap` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `tanggal_masuk_kerja` date NOT NULL,
  `status_karyawan` enum('Kontrak','Tetap','Probation') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Kontrak',
  `status_jp` enum('Ya','Tidak') COLLATE utf8mb4_unicode_ci DEFAULT 'Tidak',
  `akhir_kontrak` date DEFAULT NULL,
  `jenis_kelamin` enum('Laki-laki','Perempuan') COLLATE utf8mb4_unicode_ci NOT NULL,
  `jabatan` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `pendidikan` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `asal_sekolah` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `agama` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `tempat_lahir` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `tanggal_lahir` date NOT NULL,
  `status_pernikahan` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `jumlah_tanggungan` int DEFAULT '0',
  `no_ktp` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `alamat_ktp` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `alamat_domisi` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `no_telp` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `no_telp_darurat` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `nama_bank` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `no_rekening` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `sisa_cuti` int NOT NULL DEFAULT '12',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `role_id`, `department_id`, `atasan_id`, `email`, `password`, `nik`, `nama_lengkap`, `tanggal_masuk_kerja`, `status_karyawan`, `status_jp`, `akhir_kontrak`, `jenis_kelamin`, `jabatan`, `pendidikan`, `asal_sekolah`, `agama`, `tempat_lahir`, `tanggal_lahir`, `status_pernikahan`, `jumlah_tanggungan`, `no_ktp`, `alamat_ktp`, `alamat_domisi`, `no_telp`, `no_telp_darurat`, `nama_bank`, `no_rekening`, `sisa_cuti`, `created_at`, `updated_at`) VALUES
(1, 1, 2, NULL, 'admin@hris.com', '$2a$10$pcmocEvBYqvWrF26bwpliuAhuMX9PDiaC5T5KmelITTbI0PmdNWf2', 'ADM-001', 'Admin HRIS', '2024-01-01', 'Tetap', 'Tidak', NULL, 'Perempuan', 'HR Admin', NULL, NULL, NULL, NULL, '0000-00-00', 'K/0', 0, '3201010101900001', 'Alamat KTP Admin', 'Alamat Domisili Admin', '081200000001', NULL, NULL, NULL, 12, '2026-05-26 10:16:50', '2026-05-26 10:16:50'),
(5, 2, 4, 1, 'Direktur', '$2b$10$irGMOD5ncUc5mULP/5VyoeAYkKNwNXxYpm5JxydxxRa5K8fbGmQNu', 'DR-01', 'Fuad Irwan', '2026-05-27', 'Tetap', 'Tidak', NULL, 'Laki-laki', 'Direktur', 'D3', 'UNIGA', 'Islam', 'Ngawi', '1988-06-08', 'K', 2, '320878576273', 'Ngawi Barat', 'Ponorogo', '0865437673', '0865342562', 'BSI', '6674200896', 12, '2026-05-27 09:54:43', '2026-06-30 04:33:09'),
(6, 3, 2, 5, 'Manager', '$2b$10$6yWsU8HXfqyPFO5B60kVkeeYqA8gvMFtreDhozNHCJrIrPWmDGJ6.', 'MN-00', 'Ambalang', '2026-05-27', 'Tetap', 'Tidak', NULL, 'Laki-laki', 'Manager', 'S1', 'UNIGA', 'Islam', 'Purworejo', '1991-06-05', 'K', 1, '3267537877', 'Jogja', 'Sleman', '085562436753', '089677530098', 'BCA', '1665775276', 12, '2026-05-27 09:57:35', '2026-06-30 04:33:09'),
(7, 4, 1, 6, 'Officer', '$2b$10$rzWCyuFTdhoVlC1O8KAmJ.iaEbTFguDJjMMITctrtestivemdoh5y', 'OFF-01', 'Rusdi Setiawan', '2026-05-27', 'Tetap', 'Tidak', NULL, 'Laki-laki', 'Karyawan', 'D3', 'STAN', 'Islam', 'Ngawi Timur', '2000-11-28', 'TK', 0, '32675567527', 'Depok', 'Jakarta', '085611097762', '089644326654', 'BRI', '227866542', 12, '2026-05-27 10:00:35', '2026-06-30 04:33:09'),
(8, 4, 3, 6, 'rizky', '$2b$10$DZ7aUznKQorKusOvfmJvpO/GDKPS/Iy7YWz5RbWSZe6LtFTMzgWpi', 'OFF-02', 'Rizky', '2026-05-27', 'Kontrak', 'Tidak', NULL, 'Laki-laki', 'Karyawan', 'SMK', 'Taruna Bhakti', 'Kristen', 'Jakarta', '2000-06-20', 'TK', 0, '3278783633', 'Ciracas', 'Depok', '08926653677', '089977525441', 'BCA', '66767175627', 12, '2026-05-27 10:18:03', '2026-06-30 04:33:09'),
(9, 4, 1, 6, 'wandi', '$2b$10$Dvl/Er17LWQa18CQ/encoOXRtgRnP9o7Va55GrrX336DmXGH2.7Q.', 'OFF-03', 'Wandi Aditya', '2026-05-26', 'Tetap', 'Tidak', NULL, 'Laki-laki', 'Karyawan', 'SMK', 'Taruna Bhakti', 'Islam', 'Ciamis', '2004-08-06', 'TK', 0, '32071399875', 'Depok', 'Depok', '081513376642', '08564452752', 'BCA', '1663995677', 12, '2026-05-27 10:20:20', '2026-06-30 09:33:41');

-- --------------------------------------------------------

--
-- Table structure for table `user_salary_components`
--

CREATE TABLE `user_salary_components` (
  `id` int NOT NULL,
  `user_id` int UNSIGNED NOT NULL,
  `component_id` int NOT NULL,
  `amount` decimal(15,2) NOT NULL,
  `is_active` tinyint(1) DEFAULT '1',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `user_salary_components`
--

INSERT INTO `user_salary_components` (`id`, `user_id`, `component_id`, `amount`, `is_active`, `created_at`) VALUES
(1, 5, 3, 20000.00, 1, '2026-06-30 03:53:39'),
(2, 5, 2, 1000000.00, 1, '2026-06-30 03:53:39'),
(3, 5, 1, 3000000.00, 1, '2026-06-30 03:53:39'),
(4, 6, 3, 20000.00, 1, '2026-06-30 03:53:39'),
(5, 6, 2, 1000000.00, 1, '2026-06-30 03:53:39'),
(6, 6, 1, 3000000.00, 1, '2026-06-30 03:53:39'),
(7, 7, 3, 20000.00, 1, '2026-06-30 03:53:39'),
(8, 7, 2, 1000000.00, 1, '2026-06-30 03:53:39'),
(9, 7, 1, 3000000.00, 1, '2026-06-30 03:53:39'),
(10, 8, 3, 20000.00, 1, '2026-06-30 03:53:39'),
(11, 8, 2, 1000000.00, 1, '2026-06-30 03:53:39'),
(12, 8, 1, 3000000.00, 1, '2026-06-30 03:53:39'),
(13, 9, 3, 20000.00, 1, '2026-06-30 03:53:39'),
(14, 9, 2, 1000000.00, 1, '2026-06-30 03:53:39'),
(15, 9, 1, 3000000.00, 1, '2026-06-30 03:53:39'),
(16, 7, 4, 1000000.00, 1, '2026-06-30 04:23:50'),
(17, 8, 4, 1000000.00, 1, '2026-06-30 04:23:50'),
(18, 9, 4, 1000000.00, 1, '2026-06-30 04:23:50'),
(19, 6, 4, 2000000.00, 1, '2026-06-30 04:23:50'),
(20, 5, 4, 3000000.00, 1, '2026-06-30 04:23:50');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `attendances`
--
ALTER TABLE `attendances`
  ADD PRIMARY KEY (`id`),
  ADD KEY `attendances_user_id_foreign` (`user_id`);

--
-- Indexes for table `departments`
--
ALTER TABLE `departments`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `payroll_adjustments`
--
ALTER TABLE `payroll_adjustments`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `unique_adj` (`user_id`,`month`,`year`);

--
-- Indexes for table `payroll_final`
--
ALTER TABLE `payroll_final`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `unique_payroll_final` (`user_id`,`month`,`year`);

--
-- Indexes for table `payroll_transaction_details`
--
ALTER TABLE `payroll_transaction_details`
  ADD PRIMARY KEY (`id`),
  ADD KEY `payroll_final_id` (`payroll_final_id`);

--
-- Indexes for table `pengajuan`
--
ALTER TABLE `pengajuan`
  ADD PRIMARY KEY (`id`),
  ADD KEY `pengajuan_user_id_foreign` (`user_id`),
  ADD KEY `pengajuan_atasan_id_foreign` (`atasan_id`);

--
-- Indexes for table `roles`
--
ALTER TABLE `roles`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `name` (`name`);

--
-- Indexes for table `salary_components`
--
ALTER TABLE `salary_components`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`),
  ADD UNIQUE KEY `nik` (`nik`),
  ADD KEY `users_role_id_foreign` (`role_id`),
  ADD KEY `users_department_id_foreign` (`department_id`),
  ADD KEY `users_atasan_id_foreign` (`atasan_id`);

--
-- Indexes for table `user_salary_components`
--
ALTER TABLE `user_salary_components`
  ADD PRIMARY KEY (`id`),
  ADD KEY `user_id` (`user_id`),
  ADD KEY `component_id` (`component_id`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `attendances`
--
ALTER TABLE `attendances`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `departments`
--
ALTER TABLE `departments`
  MODIFY `id` int UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `payroll_adjustments`
--
ALTER TABLE `payroll_adjustments`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `payroll_final`
--
ALTER TABLE `payroll_final`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=18;

--
-- AUTO_INCREMENT for table `payroll_transaction_details`
--
ALTER TABLE `payroll_transaction_details`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=41;

--
-- AUTO_INCREMENT for table `pengajuan`
--
ALTER TABLE `pengajuan`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `roles`
--
ALTER TABLE `roles`
  MODIFY `id` tinyint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `salary_components`
--
ALTER TABLE `salary_components`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `id` int UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=10;

--
-- AUTO_INCREMENT for table `user_salary_components`
--
ALTER TABLE `user_salary_components`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=21;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `attendances`
--
ALTER TABLE `attendances`
  ADD CONSTRAINT `attendances_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `payroll_adjustments`
--
ALTER TABLE `payroll_adjustments`
  ADD CONSTRAINT `adj_user_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `payroll_final`
--
ALTER TABLE `payroll_final`
  ADD CONSTRAINT `payroll_final_user_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `payroll_transaction_details`
--
ALTER TABLE `payroll_transaction_details`
  ADD CONSTRAINT `payroll_transaction_details_ibfk_1` FOREIGN KEY (`payroll_final_id`) REFERENCES `payroll_final` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `pengajuan`
--
ALTER TABLE `pengajuan`
  ADD CONSTRAINT `pengajuan_atasan_id_foreign` FOREIGN KEY (`atasan_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `pengajuan_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `users`
--
ALTER TABLE `users`
  ADD CONSTRAINT `users_atasan_id_foreign` FOREIGN KEY (`atasan_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `users_department_id_foreign` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `users_role_id_foreign` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`);

--
-- Constraints for table `user_salary_components`
--
ALTER TABLE `user_salary_components`
  ADD CONSTRAINT `user_salary_components_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `user_salary_components_ibfk_2` FOREIGN KEY (`component_id`) REFERENCES `salary_components` (`id`) ON DELETE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
