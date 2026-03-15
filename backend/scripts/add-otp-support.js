/**
 * Migration script to add OTP support
 * Adds OTP table and updates policies table with otp_action_score
 */

import { run, get, query } from '../database/db.js';

async function migrate() {
  try {
    console.log('Starting OTP support migration...');

    // Add OTP table
    await run(`
      CREATE TABLE IF NOT EXISTS otp_verifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        site_key TEXT NOT NULL,
        session_id TEXT NOT NULL,
        ip_address TEXT,
        email TEXT NOT NULL,
        otp_code TEXT NOT NULL,
        expires_at DATETIME NOT NULL,
        verified INTEGER DEFAULT 0,
        attempts INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (site_key) REFERENCES sites(site_key)
      )
    `);
    console.log('✓ Created otp_verifications table');

    // Check if otp_action_score column exists in policies table
    const policiesInfo = await query(`PRAGMA table_info(policies)`);
    const hasOtpActionScore = policiesInfo.some(col => col.name === 'otp_action_score');

    if (!hasOtpActionScore) {
      // Add otp_action_score column to policies table
      await run(`ALTER TABLE policies ADD COLUMN otp_action_score REAL DEFAULT 0.60`);
      console.log('✓ Added otp_action_score column to policies table');

      // Update existing policies with default OTP action score
      await run(`UPDATE policies SET otp_action_score = 0.60 WHERE otp_action_score IS NULL`);
      console.log('✓ Updated existing policies with default OTP action score');
    } else {
      console.log('✓ otp_action_score column already exists');
    }

    console.log('Migration completed successfully!');
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

migrate();

