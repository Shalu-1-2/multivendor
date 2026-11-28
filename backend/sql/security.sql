/* Login par galat password ki ginti rakhne ke liye table */
USE multivendor_saas;

CREATE TABLE IF NOT EXISTS login_attempts (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  scope         ENUM('super_admin','admin','customer') NOT NULL,
  email         VARCHAR(150) NOT NULL,
  ip            VARCHAR(45)  NOT NULL,
  attempted_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_attempts_email (scope, email, attempted_at),
  KEY idx_attempts_ip (scope, ip, attempted_at)
) ENGINE=InnoDB;
