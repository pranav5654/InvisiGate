import express from 'express';
import { query, get } from '../database/db.js';
import { authenticateToken } from '../middleware/auth.js';
import { unblockIP, getBlockedIPs } from '../services/cache.js';

const router = express.Router();

/**
 * GET /api/events/top-threat-sources
 * Get top threat sources (IPs) for a site based on decision_events
 */
router.get('/top-threat-sources', authenticateToken, async (req, res) => {
  try {
    const { site_key } = req.query;
    
    if (!site_key) {
      return res.status(400).json({ error: 'site_key is required' });
    }

    // Verify site belongs to user
    const site = await get('SELECT id FROM sites WHERE site_key = ? AND user_id = ?', [site_key, req.user.id]);
    if (!site) {
      return res.status(404).json({ error: 'Site not found' });
    }

    // Get top threat sources (IPs) by risk score and event count
    const sources = await query(
      `SELECT 
        ip_address as source,
        COUNT(*) as events,
        AVG(risk_score) * 100 as riskScore
       FROM decision_events 
       WHERE site_key = ? AND risk_score > 0.5
       GROUP BY ip_address
       ORDER BY riskScore DESC, events DESC
       LIMIT 10`,
      [site_key]
    );
    
    res.json(sources.map(s => ({
      source: s.source || 'Unknown',
      events: s.events || 0,
      riskScore: Math.round(s.riskScore || 0)
    })));
  } catch (error) {
    console.error('Error fetching threat sources:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/events/live-feed
 * Get live event feed from decision_events table
 */
router.get('/live-feed', authenticateToken, async (req, res) => {
  try {
    const { site_key } = req.query;
    
    if (!site_key) {
      return res.status(400).json({ error: 'site_key is required' });
    }

    // Verify site belongs to user
    const site = await get('SELECT id FROM sites WHERE site_key = ? AND user_id = ?', [site_key, req.user.id]);
    if (!site) {
      return res.status(404).json({ error: 'Site not found' });
    }

    // Get recent decision events (limit to 10)
    const events = await query(
      `SELECT 
        action as event,
        ip_address,
        risk_score,
        created_at as timestamp,
        reason
       FROM decision_events 
       WHERE site_key = ?
       ORDER BY created_at DESC 
       LIMIT 10`,
      [site_key]
    );
    
    // Format events for frontend
    const formattedEvents = events.map(e => {
      // Determine platform from user agent (simplified)
      const platforms = [];
      // In a real implementation, parse user agent from signals JSON
      // For now, we'll use a simple approach
      platforms.push('Web'); // Default
      
      // Format event description with decision API response details
      const riskScorePercent = Math.round((e.risk_score || 0) * 100);
      let riskLevel = '';
      if (riskScorePercent < 30) {
        riskLevel = 'Low Risk';
      } else if (riskScorePercent < 60) {
        riskLevel = 'Medium Risk';
      } else if (riskScorePercent < 80) {
        riskLevel = 'High Risk';
      } else {
        riskLevel = 'Critical Risk';
      }
      
      let eventDesc = '';
      const ipInfo = e.ip_address || 'Unknown IP';
      const riskInfo = `${riskLevel} (${riskScorePercent}%)`;
      
      if (e.event === 'allow') {
        eventDesc = `Allowed - ${riskInfo} - ${ipInfo}`;
        if (e.reason) {
          eventDesc += ` - ${e.reason}`;
        }
      } else if (e.event === 'block') {
        eventDesc = `Blocked - ${riskInfo} - ${ipInfo}`;
        if (e.reason) {
          eventDesc += ` - ${e.reason}`;
        }
        if (e.reason) {
          eventDesc += ` - ${e.reason}`;
        }
      } else if (e.event === 'challenge') {
        eventDesc = `Challenge Required - ${riskInfo} - ${ipInfo}`;
        if (e.reason) {
          eventDesc += ` - ${e.reason}`;
        }
      } else if (e.event === 'delay') {
        eventDesc = `Delayed - ${riskInfo} - ${ipInfo}`;
        if (e.reason) {
          eventDesc += ` - ${e.reason}`;
        }
      } else {
        eventDesc = `${e.event.charAt(0).toUpperCase() + e.event.slice(1)} - ${riskInfo} - ${ipInfo}`;
        if (e.reason) {
          eventDesc += ` - ${e.reason}`;
        }
      }
      
      // Convert UTC timestamp to IST (UTC+5:30)
      const utcDate = new Date(e.timestamp);
      const istDate = new Date(utcDate.getTime() + (5.5 * 60 * 60 * 1000));
      const formattedTime = istDate.toLocaleString('en-IN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      });
      
      return {
        event: eventDesc,
        platform: platforms,
        timestamp: formattedTime,
        confidence: Math.round((e.risk_score || 0) * 100),
        action: e.event,
        ip: e.ip_address,
        reason: e.reason
      };
    });
    
    res.json(formattedEvents);
  } catch (error) {
    console.error('Error fetching live events:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/events/recent-alerts
 * Get recent alerts from decision_events (blocked, high risk)
 */
router.get('/recent-alerts', authenticateToken, async (req, res) => {
  try {
    const { site_key } = req.query;
    
    if (!site_key) {
      return res.status(400).json({ error: 'site_key is required' });
    }

    // Verify site belongs to user
    const site = await get('SELECT id FROM sites WHERE site_key = ? AND user_id = ?', [site_key, req.user.id]);
    if (!site) {
      return res.status(404).json({ error: 'Site not found' });
    }

    // Get recent alerts (blocked or high risk) - limit to 10
    const alerts = await query(
      `SELECT 
        action,
        ip_address,
        risk_score,
        reason,
        created_at
       FROM decision_events 
       WHERE site_key = ? 
         AND (action = 'block' OR risk_score > 0.7)
       ORDER BY created_at DESC 
       LIMIT 10`,
      [site_key]
    );
    
    // Format alerts
    const formattedAlerts = alerts.map(a => {
      let type = 'info';
      let title = '';
      
      if (a.action === 'block') {
        type = 'critical';
        title = `IP ${a.ip_address || 'Unknown'} was blocked`;
      } else if (a.risk_score > 0.8) {
        type = 'warning';
        title = `High risk activity detected from ${a.ip_address || 'Unknown IP'}`;
      } else {
        type = 'warning';
        title = `Suspicious activity from ${a.ip_address || 'Unknown IP'}`;
      }
      
      // Format time
      const date = new Date(a.created_at);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMs / 3600000);
      const diffDays = Math.floor(diffMs / 86400000);
      
      let timeStr = '';
      if (diffMins < 1) {
        timeStr = 'Just now';
      } else if (diffMins < 60) {
        timeStr = `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;
      } else if (diffHours < 24) {
        timeStr = `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
      } else {
        timeStr = `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
      }
      
      return {
        title,
        time: timeStr,
        type,
        reason: a.reason,
        ip: a.ip_address // Include IP for unblock functionality
      };
    });
    
    res.json(formattedAlerts);
  } catch (error) {
    console.error('Error fetching recent alerts:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/events/blocked-ips
 * Get list of currently blocked IPs for a site
 */
router.get('/blocked-ips', authenticateToken, async (req, res) => {
  try {
    const { site_key } = req.query;
    
    if (!site_key) {
      return res.status(400).json({ error: 'site_key is required' });
    }

    // Verify site belongs to user
    const site = await get('SELECT id FROM sites WHERE site_key = ? AND user_id = ?', [site_key, req.user.id]);
    if (!site) {
      return res.status(404).json({ error: 'Site not found' });
    }

    // Get blocked IPs from cache
    const blockedIPs = getBlockedIPs(site_key);
    
    // Also get blocked IPs from database (sessions table)
    const dbBlocked = await query(
      `SELECT DISTINCT ip_address, MAX(last_seen) as last_seen
       FROM sessions 
       WHERE site_key = ? AND is_blocked = 1
       GROUP BY ip_address
       ORDER BY last_seen DESC`,
      [site_key]
    );

    // Merge cache and database blocked IPs
    const allBlocked = new Map();
    
    // Add from cache
    blockedIPs.forEach(b => {
      allBlocked.set(b.ip, {
        ip: b.ip,
        blockedAt: b.expiresAt,
        source: 'cache'
      });
    });

    // Add from database
    dbBlocked.forEach(b => {
      if (!allBlocked.has(b.ip_address)) {
        allBlocked.set(b.ip_address, {
          ip: b.ip_address,
          blockedAt: b.last_seen,
          source: 'database'
        });
      }
    });

    res.json(Array.from(allBlocked.values()));
  } catch (error) {
    console.error('Error fetching blocked IPs:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/events/unblock-ip
 * Unblock an IP address for a site
 */
router.post('/unblock-ip', authenticateToken, async (req, res) => {
  try {
    const { site_key, ip_address } = req.body;
    
    if (!site_key || !ip_address) {
      return res.status(400).json({ error: 'site_key and ip_address are required' });
    }

    // Verify site belongs to user
    const site = await get('SELECT id FROM sites WHERE site_key = ? AND user_id = ?', [site_key, req.user.id]);
    if (!site) {
      return res.status(404).json({ error: 'Site not found' });
    }

    // Unblock IP in cache
    const blockedKey = `blocked:${site_key}:${ip_address}`;
    unblockIP(blockedKey);

    // Also unblock in database (sessions table)
    await query(
      `UPDATE sessions 
       SET is_blocked = 0 
       WHERE site_key = ? AND ip_address = ?`,
      [site_key, ip_address]
    );

    res.json({ 
      success: true, 
      message: `IP ${ip_address} has been unblocked`,
      ip: ip_address
    });
  } catch (error) {
    console.error('Error unblocking IP:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

