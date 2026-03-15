import express from 'express';
import { get, run, query } from '../database/db.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const user = await get('SELECT * FROM users WHERE id = ?', [req.user.id]);
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Get user stats (for now, return 0 for new users - can be calculated from actual data later)
    const stats = {
      investigations: 0,
      alertsReviewed: 0,
      falsePositives: 0
    };

    res.json({
      name: user.name,
      email: user.email,
      role: user.role,
      education: user.education,
      organization: user.organization,
      specialization: user.specialization,
      workHistory: user.work_history,
      languages: user.languages,
      joinedOn: user.joined_on,
      avatar: user.avatar || null,
      avatarType: user.avatar_type || null,
      stats
    });
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/profile', authenticateToken, async (req, res) => {
  try {
    const { name, email, role, education, organization, specialization, workHistory, languages, avatar, avatarType } = req.body;
    
    const updates = [];
    const values = [];

    if (name) {
      updates.push('name = ?');
      values.push(name);
    }
    if (email) {
      updates.push('email = ?');
      values.push(email);
    }
    if (role !== undefined) {
      updates.push('role = ?');
      values.push(role);
    }
    if (education !== undefined) {
      updates.push('education = ?');
      values.push(education);
    }
    if (organization !== undefined) {
      updates.push('organization = ?');
      values.push(organization);
    }
    if (specialization !== undefined) {
      updates.push('specialization = ?');
      values.push(specialization);
    }
    if (workHistory !== undefined) {
      updates.push('work_history = ?');
      values.push(workHistory);
    }
    if (languages !== undefined) {
      updates.push('languages = ?');
      values.push(languages);
    }
    if (avatar !== undefined) {
      updates.push('avatar = ?');
      values.push(avatar);
    }
    if (avatarType !== undefined) {
      updates.push('avatar_type = ?');
      values.push(avatarType);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    values.push(req.user.id);
    await run(
      `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
      values
    );

    res.json({ success: true });
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/detection', authenticateToken, async (req, res) => {
  try {
    let settings = await get(
      'SELECT * FROM detection_settings WHERE user_id = ?',
      [req.user.id]
    );

    if (!settings) {
      // Create default settings
      await run(
        `INSERT INTO detection_settings (user_id) VALUES (?)`,
        [req.user.id]
      );
      settings = await get(
        'SELECT * FROM detection_settings WHERE user_id = ?',
        [req.user.id]
      );
    }

    res.json({
      highDetectionSensitivity: settings.high_detection_sensitivity === 1,
      limitThresholdForRequestRate: settings.limit_threshold_for_request_rate === 1,
      enableAdaptiveLearning: settings.enable_adaptive_learning === 1,
      autoBlockIPAfterTokenTrigger: settings.auto_block_ip_after_token_trigger === 1,
      detectRepeatedMouseKeyboardPatterns: settings.detect_repeated_mouse_keyboard_patterns === 1,
      sessionDurationLowerLimit: settings.session_duration_lower_limit === 1,
      enableIPReputationScoring: settings.enable_ip_reputation_scoring === 1,
      security: settings.security,
      latency: settings.latency
    });
  } catch (error) {
    console.error('Error fetching detection settings:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/detection', authenticateToken, async (req, res) => {
  try {
    const {
      highDetectionSensitivity,
      limitThresholdForRequestRate,
      enableAdaptiveLearning,
      autoBlockIPAfterTokenTrigger,
      detectRepeatedMouseKeyboardPatterns,
      sessionDurationLowerLimit,
      enableIPReputationScoring,
      security,
      latency
    } = req.body;

    await run(
      `UPDATE detection_settings SET
       high_detection_sensitivity = ?,
       limit_threshold_for_request_rate = ?,
       enable_adaptive_learning = ?,
       auto_block_ip_after_token_trigger = ?,
       detect_repeated_mouse_keyboard_patterns = ?,
       session_duration_lower_limit = ?,
       enable_ip_reputation_scoring = ?,
       security = ?,
       latency = ?,
       updated_at = CURRENT_TIMESTAMP
       WHERE user_id = ?`,
      [
        highDetectionSensitivity ? 1 : 0,
        limitThresholdForRequestRate ? 1 : 0,
        enableAdaptiveLearning ? 1 : 0,
        autoBlockIPAfterTokenTrigger ? 1 : 0,
        detectRepeatedMouseKeyboardPatterns ? 1 : 0,
        sessionDurationLowerLimit ? 1 : 0,
        enableIPReputationScoring ? 1 : 0,
        security || 75,
        latency || 60,
        req.user.id
      ]
    );

    res.json({ success: true });
  } catch (error) {
    console.error('Error updating detection settings:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

