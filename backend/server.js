import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createServer } from 'http';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/dashboard.js';
import eventsRoutes from './routes/events.js';
import settingsRoutes from './routes/settings.js';
import sitesRoutes from './routes/sites.js';
import decideRoutes from './routes/v1/decide.js';
import otpRoutes from './routes/v1/otp.js';
import { setupWebSocket } from './services/websocket.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const server = createServer(app);
const PORT = process.env.PORT || 3000;

app.use(cors({
  origin: '*',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Site-Key']
}));
app.use(express.json());

// Trust proxy for accurate IP addresses
app.set('trust proxy', true);

// Serve static files (client snippet)
app.use(express.static(join(__dirname, 'public')));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/events', eventsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/sites', sitesRoutes);

// V1 API routes (public Decision API)
app.use('/v1', decideRoutes);
app.use('/v1/otp', otpRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'InvisiGate API is running' });
});

// Setup WebSocket
const wss = setupWebSocket(server);
app.set('wss', wss); // Make WebSocket server available to routes

// Error handling
app.use((err, req, res, next) => {
  console.error('Error:', err);
  if (req.originalUrl.startsWith('/api')) {
    res.status(500).json({ error: 'Internal server error' });
  } else {
    res.status(500).send('Internal server error');
  }
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
  console.log(`API endpoints available at http://0.0.0.0:${PORT}/api`);
  console.log(`Decision API available at http://0.0.0.0:${PORT}/v1`);
  console.log(`WebSocket server available at ws://0.0.0.0:${PORT}/ws`);
  console.log(`Client snippet available at http://0.0.0.0:${PORT}/invisigate-snippet.js`);
});