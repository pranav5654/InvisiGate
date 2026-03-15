/**
 * Site and API Key Management
 */

import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';
import { get, run, query } from '../database/db.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

/**
 * POST /api/sites
 * Create a new site
 */
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { site_name, domain } = req.body;

    if (!site_name) {
      return res.status(400).json({ error: 'site_name is required' });
    }

    // Generate unique site_key
    const site_key = `site_${uuidv4().replace(/-/g, '')}`;

    // Create site
    const result = await run(
      'INSERT INTO sites (user_id, site_key, site_name, domain) VALUES (?, ?, ?, ?)',
      [req.user.id, site_key, site_name, domain || null]
    );

    // Create default policy
    await run(
      'INSERT INTO policies (site_key) VALUES (?)',
      [site_key]
    );

    // Create default API key
    const api_key = `ig_${crypto.randomBytes(16).toString('hex')}`;
    const api_secret = crypto.randomBytes(32).toString('hex');

    await run(
      'INSERT INTO api_keys (site_id, api_key, api_secret, name) VALUES (?, ?, ?, ?)',
      [result.lastID, api_key, api_secret, 'Default API Key']
    );

    res.status(201).json({
      site_key,
      api_key,
      api_secret, // Only shown once
      site_name,
      domain
    });
  } catch (error) {
    console.error('Error creating site:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/sites
 * List all sites for the user
 */
router.get('/', authenticateToken, async (req, res) => {
  try {
    const sites = await query(
      `SELECT s.id, s.site_key, s.site_name, s.domain, s.created_at,
              COUNT(DISTINCT ak.id) as api_key_count
       FROM sites s
       LEFT JOIN api_keys ak ON s.id = ak.site_id AND ak.is_active = 1
       WHERE s.user_id = ?
       GROUP BY s.id
       ORDER BY s.created_at DESC`,
      [req.user.id]
    );

    res.json(sites);
  } catch (error) {
    console.error('Error fetching sites:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * DELETE /api/sites/:site_key
 * Delete a site and all associated data
 * NOTE: This route must be defined before other /:site_key routes to ensure proper matching
 */
router.delete('/:site_key', authenticateToken, async (req, res) => {
  try {
    const { site_key } = req.params;

    // Verify site belongs to user
    const site = await get('SELECT id FROM sites WHERE site_key = ? AND user_id = ?', [site_key, req.user.id]);
    if (!site) {
      return res.status(404).json({ error: 'Site not found' });
    }

    // Delete all associated data (cascade delete)
    await run('DELETE FROM policies WHERE site_key = ?', [site_key]);
    await run('DELETE FROM sessions WHERE site_key = ?', [site_key]);
    await run('DELETE FROM decision_events WHERE site_key = ?', [site_key]);
    await run('DELETE FROM api_keys WHERE site_id = ?', [site.id]);
    await run('DELETE FROM sites WHERE id = ?', [site.id]);

    res.json({ success: true, message: 'Site deleted successfully' });
  } catch (error) {
    console.error('Error deleting site:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/sites/:site_key/api-keys
 * Create a new API key for a site
 */
router.post('/:site_key/api-keys', authenticateToken, async (req, res) => {
  try {
    const { site_key } = req.params;
    const { name } = req.body;

    // Verify site belongs to user
    const site = await get('SELECT id FROM sites WHERE site_key = ? AND user_id = ?', [site_key, req.user.id]);
    if (!site) {
      return res.status(404).json({ error: 'Site not found' });
    }

    // Generate API key
    const api_key = `ig_${crypto.randomBytes(16).toString('hex')}`;
    const api_secret = crypto.randomBytes(32).toString('hex');

    await run(
      'INSERT INTO api_keys (site_id, api_key, api_secret, name) VALUES (?, ?, ?, ?)',
      [site.id, api_key, api_secret, name || 'API Key']
    );

    res.status(201).json({
      api_key,
      api_secret, // Only shown once
      name: name || 'API Key'
    });
  } catch (error) {
    console.error('Error creating API key:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/sites/:site_key/api-keys
 * List API keys for a site
 */
router.get('/:site_key/api-keys', authenticateToken, async (req, res) => {
  try {
    const { site_key } = req.params;

    // Verify site belongs to user
    const site = await get('SELECT id FROM sites WHERE site_key = ? AND user_id = ?', [site_key, req.user.id]);
    if (!site) {
      return res.status(404).json({ error: 'Site not found' });
    }

    const keys = await query(
      'SELECT id, api_key, name, is_active, created_at, last_used_at FROM api_keys WHERE site_id = ? ORDER BY created_at DESC',
      [site.id]
    );

    // Return full API keys since user owns the site and is authenticated
    res.json(keys);
  } catch (error) {
    console.error('Error fetching API keys:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Honeytoken routes removed - honeytokens are no longer supported

export default router;

