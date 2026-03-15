/**
 * OTP Service
 * Handles OTP generation, email sending, and verification
 */

import nodemailer from 'nodemailer';
import { run, get, query } from '../database/db.js';

// Email transporter configuration
// For development, uses console logging. For production, configure SMTP
let transporter = null;

function getTransporter() {
  if (!transporter) {
    // Use environment variables for SMTP config, or use console transport for development
    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
      transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: process.env.SMTP_PORT || 587,
        secure: process.env.SMTP_SECURE === 'true', // true for 465, false for other ports
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS
        }
      });
    } else {
      // Development: Use console transport (logs email to console)
      transporter = nodemailer.createTransport({
        jsonTransport: true
      });
      console.log('OTP Service: Using console transport for email (development mode)');
      console.log('To enable real email sending, set SMTP_HOST, SMTP_USER, SMTP_PASS in .env');
    }
  }
  return transporter;
}

/**
 * Generate a 6-digit OTP code
 */
function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * Send OTP via email
 */
export async function sendOTP(siteKey, sessionId, ipAddress, email) {
  try {
    const otpCode = generateOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes expiry

    // Store OTP in database
    await run(
      `INSERT INTO otp_verifications (site_key, session_id, ip_address, email, otp_code, expires_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [siteKey, sessionId, ipAddress, email, otpCode, expiresAt.toISOString()]
    );

    // Send email
    const mailOptions = {
      from: process.env.SMTP_FROM || 'noreply@invisigate.com',
      to: email,
      subject: 'InvisiGate Security Verification Code',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Security Verification Required</h2>
          <p>You have been asked to verify your identity. Please use the following code:</p>
          <div style="background: #f5f5f5; padding: 20px; text-align: center; margin: 20px 0; border-radius: 8px;">
            <h1 style="color: #667eea; font-size: 32px; margin: 0; letter-spacing: 5px;">${otpCode}</h1>
          </div>
          <p style="color: #666; font-size: 14px;">This code will expire in 10 minutes.</p>
          <p style="color: #999; font-size: 12px;">If you did not request this code, please ignore this email.</p>
        </div>
      `,
      text: `Your InvisiGate verification code is: ${otpCode}. This code expires in 10 minutes.`
    };

    const transporter = getTransporter();
    const info = await transporter.sendMail(mailOptions);

    // Log email in development mode
    if (process.env.NODE_ENV === 'development' || !process.env.SMTP_HOST) {
      console.log('OTP Email (console mode):');
      console.log('To:', email);
      console.log('OTP Code:', otpCode);
      console.log('Expires at:', expiresAt.toISOString());
      if (info.message) {
        console.log('Email info:', JSON.stringify(info.message, null, 2));
      }
    }

    return {
      success: true,
      expiresAt: expiresAt.toISOString(),
      message: 'OTP sent successfully'
    };
  } catch (error) {
    console.error('Error sending OTP:', error);
    throw new Error('Failed to send OTP');
  }
}

/**
 * Verify OTP code
 */
export async function verifyOTP(siteKey, sessionId, email, otpCode, ipAddress) {
  try {
    // Find valid OTP - match by email and OTP code (session_id might vary between requests)
    const otpRecord = await get(
      `SELECT * FROM otp_verifications 
       WHERE site_key = ? AND email = ? AND otp_code = ? 
       AND verified = 0 AND expires_at > datetime('now')
       ORDER BY created_at DESC LIMIT 1`,
      [siteKey, email, otpCode]
    );

    if (!otpRecord) {
      // Increment attempts for failed verification
      await run(
        `UPDATE otp_verifications 
         SET attempts = attempts + 1 
         WHERE site_key = ? AND email = ? AND verified = 0 AND expires_at > datetime('now')`,
        [siteKey, email]
      );

      // Check if too many attempts for this IP
      const recentAttempts = await get(
        `SELECT COUNT(*) as total_attempts 
         FROM otp_verifications 
         WHERE site_key = ? AND ip_address = ? 
         AND verified = 0 AND attempts > 0
         AND created_at > datetime('now', '-1 hour')`,
        [siteKey, ipAddress]
      );

      if (recentAttempts?.total_attempts >= 5) {
        // Block IP address
        const { blockIP } = await import('./cache.js');
        const blockedKey = `blocked:${siteKey}:${ipAddress}`;
        blockIP(blockedKey, 3600); // Block for 1 hour
        
        return {
          success: false,
          error: 'Too many failed attempts. IP address has been blocked.',
          blocked: true
        };
      }

      return {
        success: false,
        error: 'Invalid or expired OTP code'
      };
    }

    // Mark OTP as verified
    await run(
      `UPDATE otp_verifications 
       SET verified = 1 
       WHERE id = ?`,
      [otpRecord.id]
    );

    // Update session_id if it changed
    if (otpRecord.session_id !== sessionId) {
      await run(
        `UPDATE otp_verifications 
         SET session_id = ? 
         WHERE id = ?`,
        [sessionId, otpRecord.id]
      );
    }

    // Mark session as verified
    await run(
      `UPDATE sessions 
       SET risk_score = risk_score * 0.5 
       WHERE site_key = ? AND session_id = ?`,
      [siteKey, sessionId]
    );

    return {
      success: true,
      message: 'OTP verified successfully'
    };
  } catch (error) {
    console.error('Error verifying OTP:', error);
    throw new Error('Failed to verify OTP');
  }
}

/**
 * Check if OTP was already verified for this session
 */
export async function isOTPVerified(siteKey, sessionId) {
  try {
    const verified = await get(
      `SELECT COUNT(*) as count 
       FROM otp_verifications 
       WHERE site_key = ? AND session_id = ? AND verified = 1`,
      [siteKey, sessionId]
    );
    return (verified?.count || 0) > 0;
  } catch (error) {
    console.error('Error checking OTP verification:', error);
    return false;
  }
}

