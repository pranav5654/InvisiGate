/**
 * Decision API - Core endpoint for bot detection decisions
 * POST /v1/decide
 */

import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { get, run, query } from '../../database/db.js';
import { incrementRateLimit, isIPBlocked, blockIP, setSession } from '../../services/cache.js';
import riskEngine from '../../services/riskEngine.js';
import geoip from 'geoip-lite';
import { isOTPVerified } from '../../services/otp.js';

const router = express.Router();

/**
 * POST /v1/decide
 * Input: { site_key, session_id?, signals }
 * Output: { action, ttl, reason, meta, session_id }
 */
router.post('/decide', async (req, res) => {
  try {
    const { site_key, session_id, signals } = req.body;

    if (!site_key || !signals) {
      return res.status(400).json({ 
        error: 'site_key and signals are required' 
      });
    }

    // Validate site_key exists
    const site = await get('SELECT * FROM sites WHERE site_key = ?', [site_key]);
    if (!site) {
      return res.status(401).json({ error: 'Invalid site_key' });
    }

    // Get or create session_id
    const currentSessionId = session_id || uuidv4();

    // Extract IP address from request
    const ipAddress = req.ip || 
                     req.headers['x-forwarded-for']?.split(',')[0]?.trim() || 
                     req.connection.remoteAddress ||
                     'unknown';

    // Get user agent
    const userAgent = req.headers['user-agent'] || signals.userAgent || 'unknown';

    // Get site policy
    let policy = await get('SELECT * FROM policies WHERE site_key = ?', [site_key]);
    if (!policy) {
        // Create default policy with adjusted thresholds (honeytoken removed)
          await run(
            `INSERT INTO policies (site_key, sensitivity, friction_level, 
             block_action_score, otp_action_score, challenge_action_score, delay_action_score) 
             VALUES (?, 0.6, 'medium', 0.80, 0.65, 0.55, 0.40)`,
            [site_key]
          );
      policy = await get('SELECT * FROM policies WHERE site_key = ?', [site_key]);
    }

    // Enrich context with geo/IP data
    const geo = geoip.lookup(ipAddress);
    const context = {
      ipAddress,
      sessionId: currentSessionId,
      siteKey: site_key,
      userAgent,
      geo: geo ? {
        country: geo.country,
        region: geo.region,
        city: geo.city
      } : null
    };

    // Check rate limiting
    const rateLimitKey = `ratelimit:${site_key}:${ipAddress}`;
    const requestCount = incrementRateLimit(rateLimitKey, 60); // 1 minute window
    
    // Block if too many requests
    if (requestCount > 100) {
      blockIP(`blocked:${site_key}:${ipAddress}`, 3600);
      return res.json({
        action: 'block',
        ttl: 3600,
        reason: 'Rate limit exceeded',
        meta: { ip: ipAddress, requestCount },
        session_id: currentSessionId
      });
    }

    // Check if IP is blocked (including from OTP failures)
    const blockedKey = `blocked:${site_key}:${ipAddress}`;
    if (isIPBlocked(blockedKey)) {
      return res.json({
        action: 'block',
        ttl: 3600,
        reason: 'IP address is blocked',
        meta: { ip: ipAddress },
        session_id: currentSessionId
      });
    }

    // Calculate risk score
    const riskResult = await riskEngine.calculateRisk(signals, context, policy);

    // Determine action based on risk score and policy thresholds
    let action = 'allow';
    let reason = riskResult.explanation;
    let meta = {
      risk_score: riskResult.score,
      factors: riskResult.factors
    };

    // Check if OTP was already verified (reduce risk score)
    const otpVerified = await isOTPVerified(site_key, currentSessionId);
    if (otpVerified) {
      riskResult.score = riskResult.score * 0.5; // Reduce risk by 50% if OTP verified
    }

    // Action thresholds (honeytoken removed)
    // Block: > 0.8, OTP: 0.65-0.8, Challenge: 0.55-0.65, Delay: 0.4-0.55, Allow: < 0.4
    const blockThreshold =  0.80;
    const otpThreshold =  0.65;
    const challengeThreshold =  0.55;
    const delayThreshold = 0.40;
    
    // Use explicit range checks to ensure correct action selection
    // Check from highest to lowest to ensure proper range boundaries
    if (riskResult.score > blockThreshold) {
      // Block: > 0.8
      action = 'block';
      reason = 'High risk score - blocking request';
      // Block IP for 1 hour
      blockIP(blockedKey, 3600);
    } else if (riskResult.score >= otpThreshold && riskResult.score <= blockThreshold) {
      // OTP verification required (0.65 - 0.8, inclusive)
      action = 'otp';
      reason = 'High risk detected - email verification required';
      meta.otp_required = true;
    } else if (riskResult.score >= challengeThreshold && riskResult.score < otpThreshold) {
      // Challenge required (0.55 - 0.65, exclusive of 0.65)
      action = 'challenge';
      reason = 'Moderate risk - challenge required';
      meta.challenge_type = 'captcha';
    } else if (riskResult.score >= delayThreshold && riskResult.score < challengeThreshold) {
      // Delay (0.4 - 0.55, exclusive of 0.55)
      action = 'delay';
      reason = 'Slight risk - applying delay';
      meta.delay_ms = 2000; // 2 second delay
    }
    // Allow: < 0.4 (default action, already set above)

    // Update session in database
    const session = await get(
      'SELECT * FROM sessions WHERE session_id = ? AND site_key = ?',
      [currentSessionId, site_key]
    );

    if (session) {
      await run(
        `UPDATE sessions SET 
         request_count = request_count + 1,
         risk_score = ?,
         last_seen = CURRENT_TIMESTAMP,
         is_blocked = ?
         WHERE session_id = ? AND site_key = ?`,
        [
          riskResult.score,
          action === 'block' ? 1 : 0,
          currentSessionId,
          site_key
        ]
      );
    } else {
      await run(
        `INSERT INTO sessions (site_key, session_id, ip_address, user_agent, risk_score, is_blocked)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          site_key,
          currentSessionId,
          ipAddress,
          userAgent,
          riskResult.score,
          action === 'block' ? 1 : 0
        ]
      );
    }

    // Cache session in memory
    const sessionKey = `session:${site_key}:${currentSessionId}`;
    setSession(sessionKey, {
      sessionId: currentSessionId,
      ipAddress,
      requestCount: (session?.request_count || 0) + 1,
      riskScore: riskResult.score,
      firstSeen: session?.first_seen || new Date().toISOString()
    }, 3600);

    // Log decision event
    await run(
      `INSERT INTO decision_events (site_key, session_id, ip_address, action, risk_score, signals, reason, meta)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        site_key,
        currentSessionId,
        ipAddress,
        action,
        riskResult.score,
        JSON.stringify(signals),
        reason,
        JSON.stringify(meta)
      ]
    );

    // Update dashboard stats (async, don't wait)
    updateDashboardStats(site.user_id, action, riskResult.score).catch(console.error);

    // Return decision
    const decision = {
      action,
      ttl: 300, // 5 minutes cache TTL
      reason,
      meta,
      session_id: currentSessionId
    };
    
    // Only log the response being sent
    console.log(`[${new Date().toISOString()}] Decision API Response:`, JSON.stringify(decision, null, 2));
    res.json(decision);

  } catch (error) {
    console.error('Error in /v1/decide:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ error: 'Internal server error', details: error.message });
  }
});

/**
 * POST /v1/report
 * For reporting honeytoken hits or manual reports
 */
router.post('/report', async (req, res) => {
  try {
    const { site_key, event_type, data } = req.body;

    if (!site_key || !event_type) {
      return res.status(400).json({ error: 'site_key and event_type are required' });
    }

    const site = await get('SELECT * FROM sites WHERE site_key = ?', [site_key]);
    if (!site) {
      return res.status(401).json({ error: 'Invalid site_key' });
    }

    const ipAddress = req.ip || 
                     req.headers['x-forwarded-for']?.split(',')[0]?.trim() || 
                     'unknown';

    // Log as high-confidence bot event
    await run(
      `INSERT INTO decision_events (site_key, session_id, ip_address, action, risk_score, signals, reason, meta)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        site_key,
        data?.session_id || 'manual',
        ipAddress,
        'report',
        1.0, // Maximum risk for reported events
        JSON.stringify(data || {}),
        `Manual report: ${event_type}`,
        JSON.stringify({ event_type, reported_at: new Date().toISOString() })
      ]
    );

    // Block IP if it's a honeytoken hit
    if (event_type === 'honeytoken_hit') {
      const blockedKey = `blocked:${site_key}:${ipAddress}`;
      blockIP(blockedKey, 86400); // Block for 24 hours
    }

    // Update dashboard stats
    updateDashboardStats(site.user_id, 'report', 1.0).catch(console.error);

    res.json({ success: true, message: 'Report logged' });
  } catch (error) {
    console.error('Error in /v1/report:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /v1/policy/:site_key
 * Get policy for a site
 */
router.get('/policy/:site_key', async (req, res) => {
  try {
    const { site_key } = req.params;
    const apiKey = req.headers['x-api-key'];

    // Validate API key
    if (!apiKey) {
      return res.status(401).json({ error: 'API key required' });
    }

    const keyRecord = await get(
      `SELECT ak.* FROM api_keys ak
       JOIN sites s ON ak.site_id = s.id
       WHERE ak.api_key = ? AND s.site_key = ? AND ak.is_active = 1`,
      [apiKey, site_key]
    );

    if (!keyRecord) {
      return res.status(401).json({ error: 'Invalid API key' });
    }

    let policy = await get('SELECT * FROM policies WHERE site_key = ?', [site_key]);
    if (!policy) {
      // Create default policy
      await run(
        `INSERT INTO policies (site_key) VALUES (?)`,
        [site_key]
      );
      policy = await get('SELECT * FROM policies WHERE site_key = ?', [site_key]);
    }

    res.json(policy);
  } catch (error) {
    console.error('Error getting policy:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * PUT /v1/policy/:site_key
 * Update policy for a site
 */
router.put('/policy/:site_key', async (req, res) => {
  try {
    const { site_key } = req.params;
    const apiKey = req.headers['x-api-key'];
    const updates = req.body;

    // Validate API key
    if (!apiKey) {
      return res.status(401).json({ error: 'API key required' });
    }

    const keyRecord = await get(
      `SELECT ak.* FROM api_keys ak
       JOIN sites s ON ak.site_id = s.id
       WHERE ak.api_key = ? AND s.site_key = ? AND ak.is_active = 1`,
      [apiKey, site_key]
    );

    if (!keyRecord) {
      return res.status(401).json({ error: 'Invalid API key' });
    }

    // Build update query
    const allowedFields = [
      'sensitivity', 'friction_level', 'whitelist_ips', 'blacklist_ips',
      'allow_action_score', 'delay_action_score', 'challenge_action_score',
      'otp_action_score', 'block_action_score'
    ];

    const updateFields = [];
    const values = [];

    for (const field of allowedFields) {
      if (updates[field] !== undefined) {
        updateFields.push(`${field} = ?`);
        values.push(updates[field]);
      }
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }

    values.push(site_key);

    await run(
      `UPDATE policies SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE site_key = ?`,
      values
    );

    // Policy cache is not used, so no need to invalidate

    res.json({ success: true });
  } catch (error) {
    console.error('Error updating policy:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Helper function to update dashboard stats
async function updateDashboardStats(userId, action, riskScore) {
  try {
    const stats = await get('SELECT * FROM dashboard_stats WHERE user_id = ?', [userId]);
    
    if (!stats) {
      await run(
        `INSERT INTO dashboard_stats (user_id, total_bots_detected, suspicious_requests, bots_blocked)
         VALUES (?, 0, 0, 0)`,
        [userId]
      );
    }

    const updates = [];
    const values = [];

    if (riskScore > 0.7) {
      updates.push('suspicious_requests = suspicious_requests + 1');
    }

    if (action === 'block') {
      updates.push('total_bots_detected = total_bots_detected + 1');
    }

    if (action === 'block') {
      updates.push('bots_blocked = bots_blocked + 1');
    }

    if (updates.length > 0) {
      values.push(userId);
      await run(
        `UPDATE dashboard_stats SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?`,
        values
      );
    }
  } catch (error) {
    console.error('Error updating dashboard stats:', error);
  }
}

export default router;

