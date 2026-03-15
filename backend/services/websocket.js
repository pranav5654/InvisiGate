/**
 * WebSocket server for live event streaming
 */

import { WebSocketServer } from 'ws';
import { get, query } from '../database/db.js';

export function setupWebSocket(server) {
  const wss = new WebSocketServer({ 
    server,
    path: '/ws'
  });

  wss.on('connection', async (ws, req) => {
    console.log('WebSocket client connected');

    // Extract site_key from query or headers
    const url = new URL(req.url, `http://${req.headers.host}`);
    const siteKey = url.searchParams.get('site_key');
    const token = url.searchParams.get('token');

    if (!siteKey) {
      ws.close(1008, 'site_key required');
      return;
    }

    // Validate token if provided (for authenticated connections)
    if (token) {
      // In production, validate JWT token here
      // For now, we'll allow connections with site_key
    }

    // Store site_key in connection
    ws.siteKey = siteKey;

    // Send welcome message
    ws.send(JSON.stringify({
      type: 'connected',
      site_key: siteKey,
      timestamp: new Date().toISOString()
    }));

    // Send recent events on connection
    sendRecentEvents(ws, siteKey).catch(console.error);

    ws.on('message', (message) => {
      try {
        const data = JSON.parse(message);
        console.log('WebSocket message:', data);
        
        // Handle ping/pong
        if (data.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', timestamp: new Date().toISOString() }));
        }
      } catch (error) {
        console.error('Error parsing WebSocket message:', error);
      }
    });

    ws.on('close', () => {
      console.log('WebSocket client disconnected');
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  });

  // Broadcast function for sending events to all connected clients
  wss.broadcast = function(data, siteKey = null) {
    const message = JSON.stringify(data);
    this.clients.forEach((client) => {
      if (client.readyState === 1) { // WebSocket.OPEN
        if (!siteKey || client.siteKey === siteKey) {
          client.send(message);
        }
      }
    });
  };

  return wss;
}

async function sendRecentEvents(ws, siteKey) {
  try {
    // Get site to find user_id
    const site = await get('SELECT user_id FROM sites WHERE site_key = ?', [siteKey]);
    if (!site) return;

    // Get recent events (last 20)
    const events = await query(
      `SELECT action, risk_score, reason, created_at 
       FROM decision_events 
       WHERE site_key = ? 
       ORDER BY created_at DESC 
       LIMIT 20`,
      [siteKey]
    );

    ws.send(JSON.stringify({
      type: 'recent_events',
      events: events,
      timestamp: new Date().toISOString()
    }));
  } catch (error) {
    console.error('Error sending recent events:', error);
  }
}

