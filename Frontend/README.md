# InvisiGate Frontend

A modern security dashboard frontend built with React, TypeScript, and Vite.

## Features

- **Login Page** - Email/password authentication (Google login removed as requested)
- **Dashboard** - Overview with metrics, charts, and recent activity
- **Events Log** - Security event monitoring and threat analysis
- **Honey Trap Monitor** - Monitor deployed honeytokens
- **Settings** - Combined profile and detection tuning settings

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure API base URL:
   - Create a `.env` file in the root directory
   - Add: `VITE_API_BASE_URL=http://localhost:3000/api`
   - Or modify `src/config.ts` directly

3. Run development server:
```bash
npm run dev
```

4. Build for production:
```bash
npm run build
```

## API Endpoints

All endpoints are prefixed with the base URL configured in `src/config.ts` (default: `http://localhost:3000/api`).

### Authentication Endpoints

- **POST** `/auth/login`
  - Login with email and password
  - Body: `{ email: string, password: string }`
  - Returns: `{ token: string, user: { name: string, email: string } }`

- **POST** `/auth/logout`
  - Logout current user
  - Headers: `Authorization: Bearer <token>`

- **POST** `/auth/register`
  - Register new user
  - Body: `{ email: string, password: string, name: string }`
  - Returns: `{ token: string, user: { name: string, email: string } }`

- **POST** `/auth/forgot-password`
  - Request password reset
  - Body: `{ email: string }`

### Dashboard Endpoints

- **GET** `/dashboard/stats`
  - Get dashboard statistics
  - Returns: `{ totalBotsDetected: number, suspiciousRequests: number, activeHoneyTokens: number, botsBlocked: number }`

- **GET** `/dashboard/bot-activity`
  - Get bot activity chart data
  - Returns: `Array<{ month: string, value: number }>`

- **GET** `/dashboard/daily-requests`
  - Get daily suspicious requests data
  - Returns: `Array<{ hour: string, requests: number }>`

- **GET** `/dashboard/recent-honeytoken-activity`
  - Get recent honeytoken activity
  - Returns: `Array<{ tokenName: string, status: string, triggerCount: number, lastTriggered: string }>`

### Events Log Endpoints

- **GET** `/events/top-threat-sources`
  - Get top threat sources
  - Returns: `Array<{ source: string, events: number, riskScore: number }>`

- **GET** `/events/live-feed`
  - Get live event feed
  - Returns: `Array<{ event: string, platform: string[], timestamp: string, confidence: number }>`

- **GET** `/events/recent-alerts`
  - Get recent alerts
  - Returns: `Array<{ title: string, time: string, type: string }>`

### Honey Trap Monitor Endpoints

- **GET** `/honeytraps/deployed`
  - Get all deployed traps
  - Returns: `Array<{ tokenName: string, source: string, tags: string, createdOn: string, triggeredOn: string | null, status: string }>`

- **GET** `/honeytraps/status`
  - Get trap status information
  - Returns: `Array<{ tokenName: string, status: string, triggeredOn: string | null }>`

### Settings Endpoints

- **GET** `/settings/profile`
  - Get user profile information
  - Returns: `{ name: string, email: string, role: string, education: string, organization: string, specialization: string, languages: string, joinedOn: string, stats: { investigations: number, alertsReviewed: number, falsePositives: number } }`

- **PUT** `/settings/profile`
  - Update user profile
  - Body: `{ name?: string, email?: string, education?: string, organization?: string, specialization?: string, languages?: string }`

- **GET** `/settings/detection`
  - Get detection tuning settings
  - Returns: `{ highDetectionSensitivity: boolean, limitThresholdForRequestRate: boolean, enableAdaptiveLearning: boolean, autoBlockIPAfterTokenTrigger: boolean, detectRepeatedMouseKeyboardPatterns: boolean, sessionDurationLowerLimit: boolean, enableIPReputationScoring: boolean, security: number, latency: number }`

- **PUT** `/settings/detection`
  - Update detection tuning settings
  - Body: Same structure as GET response

## Configuration

The API base URL can be configured in `src/config.ts`:

```typescript
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';
```

You can also set it via environment variable by creating a `.env` file:
```
VITE_API_BASE_URL=http://your-api-url/api
```

## Project Structure

```
src/
├── components/       # Reusable components (Sidebar, etc.)
├── contexts/         # React contexts (AuthContext)
├── pages/            # Page components
│   ├── Login.tsx
│   ├── Dashboard.tsx
│   ├── EventsLog.tsx
│   ├── HoneyTrapMonitor.tsx
│   └── Settings.tsx
├── config.ts         # API configuration
├── App.tsx           # Main app component with routing
└── main.tsx          # Entry point
```

## Notes

- Google login has been removed from the login page as requested
- Sidebar navigation combines "Profile" and "Detection Tuning" into a single "Settings" page
- All API calls are currently mocked with local state - replace with actual API calls when backend is ready
- The app uses a dark theme with purple accents (#667eea, #764ba2)

