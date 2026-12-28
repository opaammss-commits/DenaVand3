-- Persistent shared storage for rate-limiter-flexible.
-- Keys are HMAC-SHA256 digests; raw client identifiers are never stored.
CREATE TABLE IF NOT EXISTS rate_limiter_flexible (
  `key` VARCHAR(255) CHARACTER SET utf8 NOT NULL,
  `points` INT(9) NOT NULL DEFAULT 0,
  `expire` BIGINT UNSIGNED NULL,
  PRIMARY KEY (`key`),
  KEY idx_rate_limiter_flexible_expire (`expire`)
) ENGINE=InnoDB;
