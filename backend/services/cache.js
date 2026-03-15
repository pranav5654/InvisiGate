/**
 * In-memory cache service (replaces Redis)
 * Provides rate limiting, IP blocking, and session caching
 */

// In-memory stores
const rateLimitStore = new Map(); // key -> { count, expiresAt }
const blockedIPs = new Map(); // key -> expiresAt
const sessionCache = new Map(); // key -> { data, expiresAt }

// Cleanup expired entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  
  // Clean rate limit entries
  for (const [key, value] of rateLimitStore.entries()) {
    if (value.expiresAt < now) {
      rateLimitStore.delete(key);
    }
  }
  
  // Clean blocked IPs
  for (const [key, expiresAt] of blockedIPs.entries()) {
    if (expiresAt < now) {
      blockedIPs.delete(key);
    }
  }
  
  // Clean session cache
  for (const [key, value] of sessionCache.entries()) {
    if (value.expiresAt < now) {
      sessionCache.delete(key);
    }
  }
}, 5 * 60 * 1000); // 5 minutes

/**
 * Rate limiting - increment counter for a key
 */
export function incrementRateLimit(key, windowSeconds = 60) {
  const now = Date.now();
  const expiresAt = now + (windowSeconds * 1000);
  
  const entry = rateLimitStore.get(key);
  if (entry && entry.expiresAt > now) {
    entry.count++;
    return entry.count;
  } else {
    rateLimitStore.set(key, { count: 1, expiresAt });
    return 1;
  }
}

/**
 * Check if IP is blocked
 */
export function isIPBlocked(key) {
  const expiresAt = blockedIPs.get(key);
  if (!expiresAt) return false;
  
  if (expiresAt < Date.now()) {
    blockedIPs.delete(key);
    return false;
  }
  
  return true;
}

/**
 * Block an IP address
 */
export function blockIP(key, ttlSeconds = 3600) {
  const expiresAt = Date.now() + (ttlSeconds * 1000);
  blockedIPs.set(key, expiresAt);
}

/**
 * Unblock an IP address
 */
export function unblockIP(key) {
  blockedIPs.delete(key);
}

/**
 * Get all blocked IPs for a site (for admin purposes)
 */
export function getBlockedIPs(siteKey) {
  const blocked = [];
  const prefix = `blocked:${siteKey}:`;
  
  for (const [key, expiresAt] of blockedIPs.entries()) {
    if (key.startsWith(prefix)) {
      const ip = key.replace(prefix, '');
      blocked.push({
        ip,
        blockedKey: key,
        expiresAt: new Date(expiresAt).toISOString(),
        isExpired: expiresAt < Date.now()
      });
    }
  }
  
  return blocked.filter(b => !b.isExpired); // Only return active blocks
}

/**
 * Get cached session data
 */
export function getSession(key) {
  const entry = sessionCache.get(key);
  if (!entry) return null;
  
  if (entry.expiresAt < Date.now()) {
    sessionCache.delete(key);
    return null;
  }
  
  return entry.data;
}

/**
 * Set session cache
 */
export function setSession(key, data, ttlSeconds = 3600) {
  const expiresAt = Date.now() + (ttlSeconds * 1000);
  sessionCache.set(key, { data, expiresAt });
}

/**
 * Delete a cache key
 */
export function deleteKey(key) {
  rateLimitStore.delete(key);
  blockedIPs.delete(key);
  sessionCache.delete(key);
}

/**
 * Clear all caches (useful for testing)
 */
export function clearAll() {
  rateLimitStore.clear();
  blockedIPs.clear();
  sessionCache.clear();
}

