/**
 * Password Reset Service
 * Handles password reset email sending
 */

import nodemailer from 'nodemailer';
import crypto from 'crypto';
import { get, run } from '../database/db.js';

// Email transporter configuration (reuse OTP transporter logic)
let transporter = null;

function getTransporter() {
  if (!transporter) {
    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
      transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || '587'),
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS
        }
      });
      console.log('Password Reset Service: SMTP configured for sending emails.');
    } else {
      // Development: Use console transport (logs email to console)
      transporter = nodemailer.createTransport({
        jsonTransport: true
      });
      console.log('Password Reset Service: Using console transport for email (development mode)');
      console.log('To enable real email sending, set SMTP_HOST, SMTP_USER, SMTP_PASS in .env');
    }
  }
  return transporter;
}

/**
 * Generate a secure reset token
 */
function generateResetToken() {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Send password reset email
 */
export async function sendPasswordResetEmail(email) {
  try {
    // Check if user exists
    const user = await get('SELECT * FROM users WHERE email = ?', [email]);
    
    // Always return success (security best practice - don't reveal if email exists)
    if (!user) {
      // Still return success, but don't send email
      return {
        success: true,
        message: 'If an account with that email exists, password reset instructions have been sent.'
      };
    }

    // Generate reset token
    const resetToken = generateResetToken();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour expiry

    // Store reset token in database (create table if needed)
    try {
      await run(
        `CREATE TABLE IF NOT EXISTS password_resets (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          token TEXT NOT NULL UNIQUE,
          expires_at TEXT NOT NULL,
          used INTEGER DEFAULT 0,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id)
        )`
      );
    } catch (err) {
      // Table might already exist, ignore
    }

    // Store token
    await run(
      `INSERT INTO password_resets (user_id, token, expires_at) VALUES (?, ?, ?)`,
      [user.id, resetToken, expiresAt.toISOString()]
    );

    // Create reset link (in production, this would be your frontend URL)
    const resetLink = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password?token=${resetToken}`;

    // Send email
    const mailOptions = {
      from: process.env.SMTP_FROM || 'noreply@invisigate.com',
      to: email,
      subject: 'InvisiGate Password Reset Request',
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #0056b3;">Password Reset Request</h2>
          <p>Hello,</p>
          <p>You have requested to reset your password for your InvisiGate account.</p>
          <p>Click the button below to reset your password:</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${resetLink}" 
               style="background-color: #667eea; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: 600;">
              Reset Password
            </a>
          </div>
          <p>Or copy and paste this link into your browser:</p>
          <p style="background-color: #f5f5f5; padding: 10px; border-radius: 4px; word-break: break-all;">
            ${resetLink}
          </p>
          <p style="color: #666; font-size: 14px;">This link will expire in 1 hour.</p>
          <p style="color: #999; font-size: 12px;">If you did not request this password reset, please ignore this email. Your password will remain unchanged.</p>
          <p>Thank you,<br>The InvisiGate Team</p>
        </div>
      `,
      text: `Password Reset Request\n\nClick this link to reset your password: ${resetLink}\n\nThis link expires in 1 hour.\n\nIf you did not request this, please ignore this email.`
    };

    const emailTransporter = getTransporter();
    
    try {
      const info = await emailTransporter.sendMail(mailOptions);

      // Log email in development mode
      if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
        console.log('Password Reset Email (console mode):');
        console.log('To:', email);
        console.log('Reset Link:', resetLink);
        console.log('Expires at:', expiresAt.toISOString());
        if (info.message) {
          console.log('Email info:', JSON.stringify(info.message, null, 2));
        }
      } else {
        console.log(`Password reset email sent to ${email}`);
        // Verify email was accepted by server
        if (!info.messageId && (!info.accepted || info.accepted.length === 0)) {
          throw new Error('Email was not accepted by the mail server');
        }
      }

      return {
        success: true,
        message: 'Password reset instructions have been sent to your email.'
      };
    } catch (emailError) {
      console.error('Error sending password reset email:', emailError);
      throw new Error(`Failed to send email: ${emailError.message || 'Email server error'}`);
    }
  } catch (error) {
    console.error('Error in password reset service:', error);
    throw error;
  }
}

