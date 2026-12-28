CREATE TABLE IF NOT EXISTS security_audit_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  request_id CHAR(36) NOT NULL,
  event_type VARCHAR(64) NOT NULL,
  outcome ENUM('success','failure') NOT NULL,
  actor_type VARCHAR(24) NOT NULL,
  actor_id VARCHAR(64) NULL,
  actor_role VARCHAR(32) NULL,
  http_method VARCHAR(10) NOT NULL,
  route_key VARCHAR(120) NOT NULL,
  status_code SMALLINT UNSIGNED NOT NULL,
  ip_hash CHAR(64) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_security_audit_request_event (request_id, event_type),
  INDEX idx_security_audit_created (created_at),
  INDEX idx_security_audit_type_created (event_type, created_at),
  INDEX idx_security_audit_actor_created (actor_type, actor_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
