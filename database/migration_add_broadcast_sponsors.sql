-- Migration: Create broadcast_sponsors table for OBS overlay sponsor rotation
CREATE TABLE IF NOT EXISTS broadcast_sponsors (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    tagline VARCHAR(255) DEFAULT NULL,
    logo_url VARCHAR(500) NOT NULL,
    placement ENUM('bug', 'ticker', 'bumper', 'all') DEFAULT 'all',
    tier ENUM('title', 'official', 'partner') DEFAULT 'partner',
    display_order INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
