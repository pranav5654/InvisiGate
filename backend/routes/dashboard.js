import express from 'express';
import { query, get, run } from '../database/db.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const { site_key } = req.query;
    
    if (site_key) {
      // Get stats for specific site from decision_events
      const site = await get('SELECT id FROM sites WHERE site_key = ? AND user_id = ?', [site_key, req.user.id]);
      if (!site) {
        return res.status(404).json({ error: 'Site not found' });
      }

      // Calculate stats from decision_events
      const totalBots = await get(
        `SELECT COUNT(*) as count FROM decision_events 
         WHERE site_key = ? AND action = 'block'`,
        [site_key]
      );

      const suspiciousReqs = await get(
        `SELECT COUNT(*) as count FROM decision_events 
         WHERE site_key = ? AND risk_score > 0.7`,
        [site_key]
      );

      const botsBlocked = await get(
        `SELECT COUNT(*) as count FROM decision_events 
         WHERE site_key = ? AND action = 'block'`,
        [site_key]
      );

      res.json({
        totalBotsDetected: totalBots?.count || 0,
        suspiciousRequests: suspiciousReqs?.count || 0,
        botsBlocked: botsBlocked?.count || 0
      });
    } else {
      // Legacy: user-level stats
      const stats = await get('SELECT * FROM dashboard_stats WHERE user_id = ?', [req.user.id]);
      res.json(stats || {
        totalBotsDetected: 0,
        suspiciousRequests: 0,
        botsBlocked: 0
      });
    }
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/bot-activity', authenticateToken, async (req, res) => {
  try {
    const { site_key } = req.query;
    
    if (site_key) {
      // Get monthly bot activity for current month from decision_events
      const site = await get('SELECT id FROM sites WHERE site_key = ? AND user_id = ?', [site_key, req.user.id]);
      if (!site) {
        return res.status(404).json({ error: 'Site not found' });
      }

      // Get current month's days and bot activity count per day - only return days with data or up to today
      const now = new Date();
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();
      const today = now.getDate();
      
      // Get all days that have activity in current month
      const activityDays = await query(
        `SELECT CAST(strftime('%d', created_at) AS INTEGER) as day, COUNT(*) as count 
         FROM decision_events 
         WHERE site_key = ? AND action IN ('block', 'otp', 'challenge', 'delay')
         AND strftime('%Y-%m', created_at) = ?
         GROUP BY day
         ORDER BY day`,
        [site_key, `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`]
      );
      
      // Create a map of day -> count
      const activityMap = {};
      activityDays.forEach(item => {
        activityMap[item.day] = item.count;
      });
      
      // Only return days up to today that have data
      const monthlyData = [];
      for (let day = 1; day <= today; day++) {
        if (activityMap[day] !== undefined) {
          monthlyData.push({
            day: day.toString(),
            value: activityMap[day]
          });
        }
      }
      
      res.json(monthlyData);
    } else {
      // Legacy: user-level stats
      const activities = await query('SELECT month, value FROM bot_activity WHERE user_id = ? ORDER BY id', [req.user.id]);
      res.json(activities);
    }
  } catch (error) {
    console.error('Error fetching bot activity:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/daily-requests', authenticateToken, async (req, res) => {
  try {
    const { site_key } = req.query;
    
    if (site_key) {
      // Get weekly suspicious requests (last 7 days) from decision_events
      const site = await get('SELECT id FROM sites WHERE site_key = ? AND user_id = ?', [site_key, req.user.id]);
      if (!site) {
        return res.status(404).json({ error: 'Site not found' });
      }

      // Get last 7 days - only return days with actual data
      const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      
      // Get all days that have suspicious requests in last 7 days
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
      const startDate = sevenDaysAgo.toISOString().split('T')[0];
      
      const requestDays = await query(
        `SELECT DATE(created_at) as date, COUNT(*) as count 
         FROM decision_events 
         WHERE site_key = ? AND risk_score > 0.4
         AND DATE(created_at) >= ?
         GROUP BY DATE(created_at)
         ORDER BY DATE(created_at)`,
        [site_key, startDate]
      );
      
      // Create a map of date -> count
      const requestMap = {};
      requestDays.forEach(item => {
        requestMap[item.date] = item.count;
      });
      
      // Only return days that have data
      const weeklyData = [];
      for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split('T')[0];
        
        if (requestMap[dateStr] !== undefined) {
          weeklyData.push({
            day: dayNames[date.getDay()],
            requests: requestMap[dateStr]
          });
        }
      }
      
      res.json(weeklyData);
    } else {
      // Legacy: user-level stats
      const requests = await query('SELECT hour, requests FROM daily_requests WHERE user_id = ? ORDER BY hour', [req.user.id]);
      res.json(requests);
    }
  } catch (error) {
    console.error('Error fetching daily requests:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/recent-honeytoken-activity', authenticateToken, async (req, res) => {
  try {
    const { site_key } = req.query;
    
    if (site_key) {
      // Get honeytokens for specific site
      const site = await get('SELECT id FROM sites WHERE site_key = ? AND user_id = ?', [site_key, req.user.id]);
      if (!site) {
        return res.status(404).json({ error: 'Site not found' });
      }

      const tokens = await query(
        `SELECT token_name as tokenName, 
         CASE WHEN hit_count > 0 THEN 'Triggered' ELSE 'Active' END as status,
         hit_count as triggerCount,
         datetime(last_hit_at) as lastTriggered
         FROM honeytoken_configs 
         WHERE site_key = ? AND is_active = 1
         ORDER BY last_hit_at DESC, created_at DESC 
         LIMIT 5`,
        [site_key]
      );
      
      res.json(tokens.map(t => ({
        ...t,
        lastTriggered: t.lastTriggered || 'N/A'
      })));
    } else {
      // Legacy: user-level honeytokens
      const tokens = await query(
        `SELECT token_name as tokenName, status, trigger_count as triggerCount, 
         last_triggered as lastTriggered 
         FROM honey_tokens 
         WHERE user_id = ? AND status IN ('Active', 'Triggered')
         ORDER BY last_triggered DESC, created_at DESC 
         LIMIT 5`,
        [req.user.id]
      );
      res.json(tokens);
    }
  } catch (error) {
    console.error('Error fetching honeytoken activity:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/tasks', authenticateToken, async (req, res) => {
  try {
    const tasks = await query(
      'SELECT id, text, completed FROM tasks WHERE user_id = ? ORDER BY id',
      [req.user.id]
    );
    res.json(tasks.map(t => ({
      id: t.id,
      text: t.text,
      completed: t.completed === 1
    })));
  } catch (error) {
    console.error('Error fetching tasks:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/tasks/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { completed } = req.body;
    
    await run(
      'UPDATE tasks SET completed = ? WHERE id = ? AND user_id = ?',
      [completed ? 1 : 0, id, req.user.id]
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating task:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/tasks', authenticateToken, async (req, res) => {
  try {
    const { text } = req.body;
    
    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'Task text is required' });
    }

    const result = await run(
      'INSERT INTO tasks (user_id, text, completed) VALUES (?, ?, 0)',
      [req.user.id, text.trim()]
    );

    const newTask = await get(
      'SELECT id, text, completed FROM tasks WHERE id = ?',
      [result.lastID]
    );

    res.status(201).json({
      id: newTask.id,
      text: newTask.text,
      completed: newTask.completed === 1
    });
  } catch (error) {
    console.error('Error creating task:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/tasks/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    
    await run(
      'DELETE FROM tasks WHERE id = ? AND user_id = ?',
      [id, req.user.id]
    );
    
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting task:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

