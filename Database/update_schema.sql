CREATE TABLE IF NOT EXISTS `salary_components` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL,
  `type` ENUM('earning', 'deduction') NOT NULL,
  `amount_type` ENUM('fixed', 'percentage', 'per_attendance') NOT NULL,
  `is_taxable` BOOLEAN DEFAULT TRUE,
  `is_bpjs_base` BOOLEAN DEFAULT FALSE,
  `default_amount` DECIMAL(15,2) DEFAULT 0.00,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_salary_components` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT UNSIGNED NOT NULL,
  `component_id` INT NOT NULL,
  `amount` DECIMAL(15,2) NOT NULL,
  `is_active` BOOLEAN DEFAULT TRUE,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`component_id`) REFERENCES `salary_components`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `payroll_transaction_details` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `payroll_final_id` INT NOT NULL,
  `component_name` VARCHAR(100) NOT NULL,
  `type` ENUM('earning', 'deduction') NOT NULL,
  `amount` DECIMAL(15,2) NOT NULL,
  FOREIGN KEY (`payroll_final_id`) REFERENCES `payroll_final`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Insert default hardcoded components to migrate
INSERT INTO `salary_components` (`name`, `type`, `amount_type`, `is_taxable`, `is_bpjs_base`, `default_amount`) 
SELECT 'Tunjangan Tetap', 'earning', 'fixed', 1, 1, 3000000.00 
WHERE NOT EXISTS (SELECT id FROM `salary_components` WHERE name = 'Tunjangan Tetap');

INSERT INTO `salary_components` (`name`, `type`, `amount_type`, `is_taxable`, `is_bpjs_base`, `default_amount`) 
SELECT 'Tunjangan Komunikasi', 'earning', 'fixed', 1, 0, 1000000.00
WHERE NOT EXISTS (SELECT id FROM `salary_components` WHERE name = 'Tunjangan Komunikasi');

INSERT INTO `salary_components` (`name`, `type`, `amount_type`, `is_taxable`, `is_bpjs_base`, `default_amount`) 
SELECT 'Tunjangan Transport', 'earning', 'per_attendance', 1, 0, 20000.00
WHERE NOT EXISTS (SELECT id FROM `salary_components` WHERE name = 'Tunjangan Transport');

-- Assign these components to existing users (Role != 1) to match their previous hardcoded state
INSERT INTO `user_salary_components` (`user_id`, `component_id`, `amount`)
SELECT u.id, c.id, c.default_amount
FROM users u
CROSS JOIN salary_components c
WHERE u.role_id != 1 
AND NOT EXISTS (
    SELECT 1 FROM user_salary_components usc 
    WHERE usc.user_id = u.id AND usc.component_id = c.id
);
