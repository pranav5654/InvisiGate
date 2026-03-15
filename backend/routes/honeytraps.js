import express from 'express';
import { query } from '../database/db.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

router.get('/deployed', authenticateToken, async (req, res) => {
  try {
    const traps = await query(
      `SELECT token_name as tokenName, source, tags, created_on as createdOn, 
       triggered_on as triggeredOn, status 
       FROM honey_tokens 
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [req.user.id]
    );
    res.json(traps);
  } catch (error) {
    console.error('Error fetching deployed traps:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/status', authenticateToken, async (req, res) => {
  try {
    const traps = await query(
      `SELECT token_name as tokenName, triggered_on as triggeredOn, status 
       FROM honey_tokens 
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [req.user.id]
    );
    res.json(traps);
  } catch (error) {
    console.error('Error fetching trap status:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

