/**
 * OTP Verification Routes
 * Handles OTP sending and verification
 */

import express from 'express';
import { get } from '../../database/db.js';
import { sendOTP, verifyOTP } from '../../services/otp.js';
import { blockIP, isIPBlocked } from '../../services/cache.js';

const router = express.Router();

/**
 * POST /v1/otp/send
 * Send OTP to email address
 */
router.post('/send', async (req, res) => {
  try {
    const { site_key, session_id, email } = req.body;

    if (!site_key || !session_id || !email) {
      return res.status(400).json({ error: 'site_key, session_id, and email are required' });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    // Verify site exists
    const site = await get('SELECT * FROM sites WHERE site_key = ?', [site_key]);
    if (!site) {
      return res.status(401).json({ error: 'Invalid site_key' });
    }

    // Get IP address
    const ipAddress = req.ip || 
                     req.headers['x-forwarded-for']?.split(',')[0]?.trim() || 
                     req.connection.remoteAddress ||
                     'unknown';

    // Check if IP is blocked
    const blockedKey = `blocked:${site_key}:${ipAddress}`;
    if (isIPBlocked(blockedKey)) {
      return res.status(403).json({ error: 'IP address is blocked due to too many failed OTP attempts' });
    }

    // Send OTP
    const result = await sendOTP(site_key, session_id, ipAddress, email);

    res.json({
      success: true,
      message: 'OTP sent successfully',
      expiresAt: result.expiresAt
    });
  } catch (error) {
    console.error('Error sending OTP:', error);
    res.status(500).json({ error: 'Failed to send OTP' });
  }
});

/**
 * POST /v1/otp/verify
 * Verify OTP code
 */
router.post('/verify', async (req, res) => {
  try {
    const { site_key, session_id, email, otp_code } = req.body;

    if (!site_key || !session_id || !email || !otp_code) {
      return res.status(400).json({ error: 'site_key, session_id, email, and otp_code are required' });
    }

    // Verify site exists
    const site = await get('SELECT * FROM sites WHERE site_key = ?', [site_key]);
    if (!site) {
      return res.status(401).json({ error: 'Invalid site_key' });
    }

    // Get IP address
    const ipAddress = req.ip || 
                     req.headers['x-forwarded-for']?.split(',')[0]?.trim() || 
                     req.connection.remoteAddress ||
                     'unknown';

    // Check if IP is blocked
    const blockedKey = `blocked:${site_key}:${ipAddress}`;
    if (isIPBlocked(blockedKey)) {
      return res.status(403).json({ 
        success: false,
        error: 'IP address is blocked due to too many failed OTP attempts',
        blocked: true
      });
    }

    // Verify OTP
    const result = await verifyOTP(site_key, session_id, email, otp_code, ipAddress);

    if (result.success) {
      res.json({
        success: true,
        message: 'OTP verified successfully'
      });
    } else {
      res.status(400).json({
        success: false,
        error: result.error,
        blocked: result.blocked || false
      });
    }
  } catch (error) {
    console.error('Error verifying OTP:', error);
    res.status(500).json({ error: 'Failed to verify OTP' });
  }
});

export default router;

