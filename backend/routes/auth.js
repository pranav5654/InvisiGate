import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { get, run } from '../database/db.js';
import { sendPasswordResetEmail } from '../services/passwordReset.js';

const router = express.Router();

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: 'Please input Correct User Details!' });
    }

    const user = await get('SELECT * FROM users WHERE email = ?', [email]);

    if (!user) {
      return res.status(401).json({ error: 'Please input Correct User Details!' });
    }

    const validPassword = await bcrypt.compare(password, user.password);

    if (!validPassword) {
      return res.status(401).json({ error: 'Please input Correct User Details!' });
    }

    // Check if keepLoggedIn is requested (extend token expiration)
    const expiresIn = req.body.keepLoggedIn ? '30d' : '24h';
    
    const token = jwt.sign(
      { id: user.id, email: user.email },
      process.env.JWT_SECRET || 'your-secret-key-change-this-in-production',
      { expiresIn }
    );

    res.json({
      token,
      user: {
        name: user.name,
        email: user.email
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/register', async (req, res) => {
  try {
    const { email, password, name } = req.body;

    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Email, password, and name are required' });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    const existingUser = await get('SELECT * FROM users WHERE email = ?', [email]);

    if (existingUser) {
      return res.status(400).json({ error: 'User already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await run(
      'INSERT INTO users (email, password, name) VALUES (?, ?, ?)',
      [email, hashedPassword, name]
    );

    const token = jwt.sign(
      { id: result.lastID, email },
      process.env.JWT_SECRET || 'your-secret-key-change-this-in-production',
      { expiresIn: '24h' }
    );

    res.status(201).json({
      token,
      user: {
        name,
        email
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    // Send password reset email
    try {
      const result = await sendPasswordResetEmail(email);
      res.json({ 
        message: result.message 
      });
    } catch (emailError) {
      console.error('Failed to send password reset email:', emailError);
      // Check if user exists (for better error message)
      const user = await get('SELECT id FROM users WHERE email = ?', [email]);
      if (!user) {
        // Still return success for security (don't reveal if email exists)
        return res.json({ 
          message: 'If an account with that email exists, password reset instructions have been sent.'
        });
      }
      // User exists but email failed to send
      return res.status(500).json({ 
        error: emailError.message || 'Failed to send password reset email. Please try again later.' 
      });
    }
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/verify-reset-token', async (req, res) => {
  try {
    const { token } = req.query;

    if (!token) {
      return res.status(400).json({ error: 'Token is required' });
    }

    // Check if token exists and is valid
    const resetRecord = await get(
      `SELECT * FROM password_resets 
       WHERE token = ? AND used = 0 AND expires_at > datetime('now')`,
      [token]
    );

    if (!resetRecord) {
      return res.status(400).json({ error: 'Invalid or expired reset token' });
    }

    res.json({ 
      valid: true,
      message: 'Token is valid' 
    });
  } catch (error) {
    console.error('Verify reset token error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/reset-password', async (req, res) => {
  try {
    const { token, password } = req.body;
    console.log('[Password Reset] Request received:', { token: token ? `${token.substring(0, 10)}...` : 'missing', hasPassword: !!password });

    if (!token || !password) {
      return res.status(400).json({ error: 'Token and password are required' });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    // Find valid reset token
    const resetRecord = await get(
      `SELECT * FROM password_resets 
       WHERE token = ? AND used = 0 AND expires_at > datetime('now')`,
      [token]
    );

    if (!resetRecord) {
      console.log('[Password Reset] Invalid or expired token');
      return res.status(400).json({ error: 'Invalid or expired reset token' });
    }

    console.log(`[Password Reset] Found valid token for user_id: ${resetRecord.user_id}`);

    // Verify user exists
    const user = await get('SELECT id, email FROM users WHERE id = ?', [resetRecord.user_id]);
    if (!user) {
      console.error(`[Password Reset] User not found for user_id: ${resetRecord.user_id}`);
      return res.status(400).json({ error: 'User not found' });
    }

    console.log(`[Password Reset] User found: ${user.email}`);

    // Hash new password
    const hashedPassword = await bcrypt.hash(password, 10);
    console.log(`[Password Reset] Password hashed successfully for user_id: ${resetRecord.user_id}`);

    // Update user password
    console.log(`[Password Reset] Attempting to update password for user_id: ${resetRecord.user_id}`);
    const updateResult = await run(
      'UPDATE users SET password = ? WHERE id = ?',
      [hashedPassword, resetRecord.user_id]
    );
    
    console.log(`[Password Reset] Update result:`, updateResult);
    
    if (updateResult.changes === 0) {
      console.error(`[Password Reset] Failed to update password for user_id: ${resetRecord.user_id}`);
      // Double-check if user exists
      const checkUser = await get('SELECT id FROM users WHERE id = ?', [resetRecord.user_id]);
      console.log(`[Password Reset] User check result:`, checkUser);
      return res.status(500).json({ error: 'Failed to update password. User not found.' });
    }
    
    console.log(`[Password Reset] Password updated successfully for user_id: ${resetRecord.user_id}, changes: ${updateResult.changes}`);
    
    // Immediately verify the update by reading back the user
    const verifyUpdate = await get('SELECT id, email, password FROM users WHERE id = ?', [resetRecord.user_id]);
    if (verifyUpdate) {
      console.log(`[Password Reset] Verified user exists after update: ${verifyUpdate.email}`);
      console.log(`[Password Reset] Password hash length: ${verifyUpdate.password ? verifyUpdate.password.length : 'NULL'}`);
    } else {
      console.error(`[Password Reset] CRITICAL: User not found after update!`);
    }

    // Verify the password was updated by checking it can be verified
    const verifyUser = await get('SELECT id, email, password FROM users WHERE id = ?', [resetRecord.user_id]);
    if (verifyUser) {
      const passwordMatches = await bcrypt.compare(password, verifyUser.password);
      if (passwordMatches) {
        console.log(`[Password Reset] Password verification: SUCCESS - New password can be verified`);
      } else {
        console.error(`[Password Reset] Password verification: FAILED - New password cannot be verified`);
      }
    } else {
      console.error(`[Password Reset] Password verification: FAILED - User not found after update`);
    }

    // Mark token as used
    await run(
      'UPDATE password_resets SET used = 1 WHERE id = ?',
      [resetRecord.id]
    );

    console.log(`[Password Reset] Token marked as used`);

    res.json({ 
      success: true,
      message: 'Password has been reset successfully' 
    });
  } catch (error) {
    console.error('[Password Reset] Error:', error);
    console.error('[Password Reset] Error stack:', error.stack);
    res.status(500).json({ error: 'Internal server error', details: error.message });
  }
});

export default router;

