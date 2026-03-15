# InvisiGate Backend

Backend API for InvisiGate security dashboard built with Node.js, Express, and SQLite.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Create `.env` file:
```bash
cp .env.example .env
```

3. Initialize the database:
```bash
npm run init-db
```

This will:
- Create the SQLite database
- Set up all tables
- Insert initial data including:
  - Default user: `mail@example.com` / `password123`
  - Dashboard stats
  - Sample honeytokens, events, and alerts

4. Start the server:
```bash
npm start
```

For development with auto-reload:
```bash
npm run dev
```

## Environment Variables

Create a `.env` file with:
```
PORT=3000
JWT_SECRET=your-secret-key-change-this-in-production
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
```

## API Endpoints

All endpoints are prefixed with `/api`.

### Authentication
- `POST /api/auth/login` - Login
- `POST /api/auth/register` - Register new user
- `POST /api/auth/forgot-password` - Password reset (placeholder)

### Dashboard
- `GET /api/dashboard/stats` - Get dashboard statistics
- `GET /api/dashboard/bot-activity` - Get bot activity data
- `GET /api/dashboard/daily-requests` - Get daily requests
- `GET /api/dashboard/recent-honeytoken-activity` - Get recent honeytoken activity
- `GET /api/dashboard/tasks` - Get user tasks
- `PUT /api/dashboard/tasks/:id` - Update task status

### Events
- `GET /api/events/top-threat-sources` - Get top threat sources
- `GET /api/events/live-feed` - Get live event feed
- `GET /api/events/recent-alerts` - Get recent alerts

### Honey Traps
- `GET /api/honeytraps/deployed` - Get all deployed traps
- `GET /api/honeytraps/status` - Get trap status

### Settings
- `GET /api/settings/profile` - Get user profile
- `PUT /api/settings/profile` - Update user profile
- `GET /api/settings/detection` - Get detection settings
- `PUT /api/settings/detection` - Update detection settings

## Database

The database is stored in `database/invisigate.db` (SQLite).

### Schema

- `users` - User accounts
- `dashboard_stats` - Dashboard statistics
- `bot_activity` - Bot activity chart data
- `daily_requests` - Daily request data
- `honey_tokens` - Deployed honeytokens
- `threat_sources` - Threat source data
- `live_events` - Live event feed
- `recent_alerts` - Recent alerts
- `detection_settings` - User detection settings
- `tasks` - User tasks

## Authentication

The API uses JWT tokens for authentication. Include the token in the Authorization header:
```
Authorization: Bearer <token>
```

## Deployment

For VM deployment:

1. Install Node.js (v18 or higher)
2. Clone the repository
3. Run `npm install`
4. Run `npm run init-db` to initialize the database
5. Set up environment variables
6. Use PM2 or similar to run the server:
```bash
pm2 start server.js --name invisigate-backend
```

The server will run on the port specified in the `PORT` environment variable (default: 3000).

