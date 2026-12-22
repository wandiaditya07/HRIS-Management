-- Rework HRIS: KPI Evaluations, Automated Overtime & KPI Incentive Settings, and Payroll Extensions
-- Safe to run multiple times (idempotent)

CREATE TABLE IF NOT EXISTS `kpi_evaluations` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT UNSIGNED NOT NULL,
  `evaluator_id` INT UNSIGNED NULL,
  `month` INT NOT NULL,
  `year` INT NOT NULL,
  `attendance_score` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `productivity_score` DECIMAL(5,2) NOT NULL DEFAULT 80.00,
  `quality_score` DECIMAL(5,2) NOT NULL DEFAULT 80.00,
  `teamwork_score` DECIMAL(5,2) NOT NULL DEFAULT 80.00,
  `total_score` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `grade` ENUM('A','B','C','D') NOT NULL DEFAULT 'B',
  `incentive_percent` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `incentive_amount` DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  `notes` TEXT NULL,
  `status` ENUM('Draft','Final') NOT NULL DEFAULT 'Final',
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uniq_kpi_user_period` (`user_id`, `month`, `year`),
  CONSTRAINT `fk_kpi_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `payroll_settings` (
  `id` INT PRIMARY KEY DEFAULT 1,
  `overtime_divisor` DECIMAL(8,2) NOT NULL DEFAULT 173.00,
  `overtime_multiplier` DECIMAL(5,2) NOT NULL DEFAULT 1.50,
  `kpi_grade_a_pct` DECIMAL(5,2) NOT NULL DEFAULT 15.00,
  `kpi_grade_b_pct` DECIMAL(5,2) NOT NULL DEFAULT 10.00,
  `kpi_grade_c_pct` DECIMAL(5,2) NOT NULL DEFAULT 5.00,
  `kpi_grade_d_pct` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `transport_per_day` DECIMAL(15,2) NOT NULL DEFAULT 20000.00,
  `comm_allowance` DECIMAL(15,2) NOT NULL DEFAULT 1000000.00,
  `work_start_time` VARCHAR(8) NOT NULL DEFAULT '08:15:00',
  `office_lat` DECIMAL(11,8) NOT NULL DEFAULT -6.58297431,
  `office_lng` DECIMAL(11,8) NOT NULL DEFAULT 106.77954989,
  `office_radius_m` INT NOT NULL DEFAULT 100,
  `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `payroll_settings` (`id`) VALUES (1) ON DUPLICATE KEY UPDATE `id` = `id`;
