// API Configuration
// Default to VM backend URL for production builds, can be overridden via .env
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://192.168.2.247:3000/api';

// Helper function to get auth token
export function getAuthToken(): string | null {
  const auth = localStorage.getItem('auth');
  if (auth) {
    try {
      const userData = JSON.parse(auth);
      return userData.token || null;
    } catch {
      return null;
    }
  }
  return null;
}

// Helper function for API calls
export async function apiCall(endpoint: string, options: RequestInit = {}) {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: headers as HeadersInit,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || 'Request failed');
  }

  return response.json();
}

// API Endpoints
export const API_ENDPOINTS = {
  // Authentication
  LOGIN: '/auth/login',
  LOGOUT: '/auth/logout',
  REGISTER: '/auth/register',
  FORGOT_PASSWORD: '/auth/forgot-password',
  VERIFY_RESET_TOKEN: '/auth/verify-reset-token',
  RESET_PASSWORD: '/auth/reset-password',
  
  // Dashboard
  DASHBOARD_STATS: '/dashboard/stats',
  BOT_ACTIVITY: '/dashboard/bot-activity',
  DAILY_REQUESTS: '/dashboard/daily-requests',
  RECENT_HONEYTOKEN_ACTIVITY: '/dashboard/recent-honeytoken-activity',
  
  // Events Log
  TOP_THREAT_SOURCES: '/events/top-threat-sources',
  LIVE_EVENT_FEED: '/events/live-feed',
  RECENT_ALERTS: '/events/recent-alerts',
  BLOCKED_IPS: '/events/blocked-ips',
  UNBLOCK_IP: '/events/unblock-ip',
  
  // Honey Trap Monitor
  DEPLOYED_TRAPS: '/honeytraps/deployed',
  TRAP_STATUS: '/honeytraps/status',
  
  // Settings
  USER_PROFILE: '/settings/profile',
  UPDATE_PROFILE: '/settings/profile',
  DETECTION_SETTINGS: '/settings/detection',
  UPDATE_DETECTION_SETTINGS: '/settings/detection',
};

