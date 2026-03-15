/**
 * Honeytoken Handler - Serves honeytoken pages and logs hits
 * GET /ht/:site_key/:token
 */

import express from 'express';
import { get, run } from '../database/db.js';
import { blockIP } from '../services/cache.js';
import { WebSocketServer } from 'ws';

const router = express.Router();

/**
 * GET /ht/:site_key/:token
 * Honeytoken endpoint - logs hits and serves a decoy page
 */
router.get('/ht/:site_key/:token', async (req, res) => {
  try {
    const { site_key, token } = req.params;
    const ipAddress = req.ip || 
                     req.headers['x-forwarded-for']?.split(',')[0]?.trim() || 
                     req.connection.remoteAddress ||
                     'unknown';

    // Find honeytoken config
    const honeytoken = await get(
      'SELECT * FROM honeytoken_configs WHERE site_key = ? AND token = ? AND is_active = 1',
      [site_key, token]
    );

    if (!honeytoken) {
      return res.status(404).send('Not Found');
    }

    // Update hit count
    await run(
      `UPDATE honeytoken_configs 
       SET hit_count = hit_count + 1, 
           last_hit_at = CURRENT_TIMESTAMP 
       WHERE id = ?`,
      [honeytoken.id]
    );

    // Log as high-confidence bot event
    await run(
      `INSERT INTO decision_events (site_key, session_id, ip_address, action, risk_score, signals, reason, meta)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        site_key,
        'honeytoken',
        ipAddress,
        'honeytoken_hit',
        1.0, // Maximum risk
        JSON.stringify({ token, user_agent: req.headers['user-agent'] }),
        'Honeytoken accessed - high confidence bot',
        JSON.stringify({ 
          token_name: honeytoken.token_name,
          url_path: honeytoken.url_path,
          hit_count: honeytoken.hit_count + 1
        })
      ]
    );

    // Get site info for dashboard updates
    const site = await get('SELECT user_id FROM sites WHERE site_key = ?', [site_key]);
    if (site) {
      // Update dashboard stats
      await run(
        `UPDATE dashboard_stats 
         SET total_bots_detected = total_bots_detected + 1,
             suspicious_requests = suspicious_requests + 1,
             updated_at = CURRENT_TIMESTAMP
         WHERE user_id = ?`,
        [site.user_id]
      );

      // Create alert
      await run(
        `INSERT INTO recent_alerts (user_id, title, time, type)
         VALUES (?, ?, ?, ?)`,
        [
          site.user_id,
          `Honeytoken "${honeytoken.token_name}" Triggered`,
          'Just now',
          'critical'
        ]
      );
    }

    // Block IP address
    const blockedKey = `blocked:${site_key}:${ipAddress}`;
    blockIP(blockedKey, 86400); // Block for 24 hours

    // Broadcast to WebSocket clients (if WebSocket server is available)
    if (req.app.get('wss')) {
      const wss = req.app.get('wss');
      const message = JSON.stringify({
        type: 'honeytoken_hit',
        site_key,
        token_name: honeytoken.token_name,
        ip_address: ipAddress,
        timestamp: new Date().toISOString()
      });

      wss.clients.forEach((client) => {
        if (client.readyState === 1) { // WebSocket.OPEN
          client.send(message);
        }
      });
    }

    // Serve decoy page (looks like a real page but is a trap)
    res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Access Denied</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            display: flex;
            justify-content: center;
            align-items: center;
            height: 100vh;
            margin: 0;
            background: #f5f5f5;
        }
        .container {
            text-align: center;
            padding: 40px;
            background: white;
            border-radius: 8px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        h1 { color: #333; }
        p { color: #666; }
    </style>
</head>
<body>
    <div class="container">
        <h1>Access Denied</h1>
        <p>You do not have permission to access this resource.</p>
        <p style="font-size: 12px; color: #999; margin-top: 20px;">
            Error Code: 403 Forbidden
        </p>
    </div>
</body>
</html>
    `);
  } catch (error) {
    console.error('Error handling honeytoken:', error);
    res.status(500).send('Internal Server Error');
  }
});

export default router;

