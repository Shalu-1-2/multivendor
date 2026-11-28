-- Admin (aur baad me Customer) app login tokens
USE multivendor_saas;

CREATE TABLE IF NOT EXISTS auth_tokens (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_type     ENUM('admin','customer') NOT NULL,
  user_id       INT UNSIGNED NOT NULL,
  token_hash    CHAR(64) NOT NULL UNIQUE,        -- token ka SHA-256 (asli token DB me nahi rakhte)
  user_agent    VARCHAR(255) NULL,
  expires_at    DATETIME NOT NULL,
  last_used_at  DATETIME NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_tokens_user (user_type, user_id),
  KEY idx_tokens_expiry (expires_at)
) ENGINE=InnoDB;
