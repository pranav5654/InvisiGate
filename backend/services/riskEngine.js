/**
 * Risk Engine - Calculates risk scores based on signals and rules
 * 
 * CURRENT IMPLEMENTATION: Rule-based (if-else logic)
 * - Uses weighted scoring from multiple signal analyses
 * - Each signal type (UA, viewport, JS checks, mouse, clicks, IP, session) contributes to final score
 * - No ML model is currently used - all detection is based on predefined rules and thresholds
 * 
 * FUTURE: Can be extended with ML model integration for improved accuracy
 */

import { get } from '../database/db.js';
import { getSession, setSession } from './cache.js';

class RiskEngine {
  constructor() {
    // Increased weights for stricter detection
    this.ruleWeights = {
      userAgent: 0.20,      // Increased from 0.15
      viewport: 0.15,       // Increased from 0.10
      jsChecks: 0.25,       // Increased from 0.20
      mouseSpeed: 0.15,     // Same
      clickFrequency: 0.15, // Increased from 0.10
      ipReputation: 0.25,   // Increased from 0.20
      sessionBehavior: 0.15 // Increased from 0.10
    };
  }

  /**
   * Calculate risk score from signals
   * @param {Object} signals - Collected browser signals
   * @param {Object} context - Additional context (IP, session, etc.)
   * @param {Object} policy - Site policy settings
   * @returns {Object} { score: number, explanation: string, factors: Object }
   */
  async calculateRisk(signals, context = {}, policy = {}) {
    const factors = {};
    let totalScore = 0;

    // 1. User Agent Analysis
    const uaScore = this.analyzeUserAgent(signals.userAgent);
    factors.userAgent = uaScore;
    totalScore += uaScore * this.ruleWeights.userAgent;

    // 2. Viewport Analysis
    const viewportScore = this.analyzeViewport(signals.viewport);
    factors.viewport = viewportScore;
    totalScore += viewportScore * this.ruleWeights.viewport;

    // 3. JavaScript Checks
    const jsScore = this.analyzeJavaScript(signals.jsChecks);
    factors.jsChecks = jsScore;
    totalScore += jsScore * this.ruleWeights.jsChecks;

    // 4. Mouse Speed Analysis
    const mouseScore = this.analyzeMouseSpeed(signals.mouseSpeed, signals.mouseMovements);
    factors.mouseSpeed = mouseScore;
    totalScore += mouseScore * this.ruleWeights.mouseSpeed;

    // 5. Click Frequency Analysis
    const clickScore = this.analyzeClickFrequency(signals.clickFrequency, signals.clicks);
    factors.clickFrequency = clickScore;
    totalScore += clickScore * this.ruleWeights.clickFrequency;

    // 6. IP Reputation
    const ipScore = await this.analyzeIPReputation(context.ipAddress, context.siteKey);
    factors.ipReputation = ipScore;
    totalScore += ipScore * this.ruleWeights.ipReputation;

    // 7. Session Behavior
    const sessionScore = await this.analyzeSessionBehavior(context.sessionId, context.siteKey);
    factors.sessionBehavior = sessionScore;
    totalScore += sessionScore * this.ruleWeights.sessionBehavior;

    // Apply policy sensitivity multiplier (adjusted default)
    const sensitivity = policy.sensitivity || 0.6; // Adjusted default from 0.7 to 0.6
    const adjustedScore = totalScore * (0.7 + sensitivity * 0.3); // Range: 0.7x to 1.0x

    // Add base suspicion score for unknown/new sessions
    let baseSuspicion = 0.1;
    if (!signals.mouseMovements || signals.mouseMovements.length < 3) {
      baseSuspicion += 0.15; // No mouse movement is suspicious
    }
    if (!signals.clicks || signals.clicks.length === 0) {
      baseSuspicion += 0.1; // No clicks is suspicious
    }
    if (signals.sessionDuration < 2000) {
      baseSuspicion += 0.1; // Very short session
    }

    // Clamp to 0-1 range
    const finalScore = Math.min(1, Math.max(0, adjustedScore + baseSuspicion));

    const explanation = this.generateExplanation(factors, finalScore);

    return {
      score: finalScore,
      explanation,
      factors
    };
  }

  analyzeUserAgent(userAgent) {
    if (!userAgent) return 0.9; // Missing UA is suspicious

    const ua = userAgent.toLowerCase();
    
    // Known bot patterns
    const botPatterns = [
      'bot', 'crawler', 'spider', 'scraper', 'headless', 'phantom', 'selenium',
      'webdriver', 'puppeteer', 'playwright', 'curl', 'wget', 'python-requests'
    ];
    
    if (botPatterns.some(pattern => ua.includes(pattern))) {
      return 0.9;
    }

    // Suspicious patterns
    if (ua.includes('mozilla') && !ua.includes('firefox') && !ua.includes('chrome') && !ua.includes('safari')) {
      return 0.7;
    }

    // Normal browsers (stricter - must have version numbers)
    if (ua.includes('chrome') || ua.includes('firefox') || ua.includes('safari') || ua.includes('edge')) {
      // Check if it has version numbers (more legitimate)
      if (/\d+\.\d+/.test(ua)) {
        return 0.1;
      }
      return 0.3; // Browser name but no version is suspicious
    }

    return 0.6; // Unknown (increased from 0.5)
  }

  analyzeViewport(viewport) {
    if (!viewport) return 0.5;

    const { width, height } = viewport;
    
    // Common bot viewports (stricter - common sizes are slightly suspicious)
    if (width === 1920 && height === 1080) return 0.4; // Increased from 0.3
    if (width === 1366 && height === 768) return 0.35; // Increased from 0.2
    
    // Suspiciously small or large
    if (width < 320 || height < 240) return 0.9; // Increased from 0.8
    if (width > 5000 || height > 5000) return 0.8; // Increased from 0.7
    
    // Missing or zero viewport
    if (!width || !height || width === 0 || height === 0) return 0.95; // Increased from 0.9

    // Unusual aspect ratios
    const aspectRatio = width / height;
    if (aspectRatio < 0.5 || aspectRatio > 3) return 0.6; // Very wide or tall

    return 0.25; // Normal (slightly increased from 0.2)
  }

  analyzeJavaScript(jsChecks) {
    if (!jsChecks) return 0.8; // No JS checks is suspicious

    let score = 0;

    // Check for common bot detection evasion
    if (jsChecks.hasNavigator === false) score += 0.3;
    if (jsChecks.hasWindow === false) score += 0.3;
    if (jsChecks.hasDocument === false) score += 0.2;
    if (jsChecks.canvasFingerprint === false) score += 0.1;
    if (jsChecks.webglFingerprint === false) score += 0.1;

    // Missing critical JS objects
    if (jsChecks.missingCritical === true) score += 0.4;

    return Math.min(1, score);
  }

  analyzeMouseSpeed(mouseSpeed, movements = []) {
    if (!mouseSpeed && (!movements || movements.length === 0)) {
      return 0.7; // No mouse data is suspicious
    }

    // Human mouse movements are typically 0.1-2.0 pixels/ms
    // Bots often have very consistent or very fast speeds
    if (mouseSpeed !== undefined) {
      if (mouseSpeed === 0) return 0.8; // No movement
      if (mouseSpeed > 10) return 0.6; // Unusually fast
      if (mouseSpeed < 0.01) return 0.5; // Very slow
      if (mouseSpeed > 0.1 && mouseSpeed < 2.0) return 0.2; // Normal range
    }

    // Analyze movement patterns
    if (movements && movements.length > 0) {
      const speeds = movements.map(m => m.speed || 0);
      const avgSpeed = speeds.reduce((a, b) => a + b, 0) / speeds.length;
      const variance = speeds.reduce((sum, s) => sum + Math.pow(s - avgSpeed, 2), 0) / speeds.length;
      
      // Very low variance suggests automation
      if (variance < 0.01 && movements.length > 5) return 0.7;
      
      // Very high variance might also be suspicious
      if (variance > 100) return 0.5;
    }

    return 0.3; // Default moderate risk
  }

  analyzeClickFrequency(clickFrequency, clicks = []) {
    if (!clickFrequency && (!clicks || clicks.length === 0)) {
      return 0.5; // No click data
    }

    // Normal human click frequency: 0.5-3 clicks/second during active interaction
    // Bots often click too fast or too consistently
    if (clickFrequency !== undefined) {
      if (clickFrequency > 10) return 0.8; // Unusually fast
      if (clickFrequency === 0) return 0.3; // No clicks (might be reading)
      if (clickFrequency > 0.5 && clickFrequency < 3) return 0.2; // Normal
    }

    // Analyze click patterns
    if (clicks && clicks.length > 1) {
      const intervals = [];
      for (let i = 1; i < clicks.length; i++) {
        intervals.push(clicks[i].timestamp - clicks[i-1].timestamp);
      }
      
      if (intervals.length > 0) {
        const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
        const variance = intervals.reduce((sum, i) => sum + Math.pow(i - avgInterval, 2), 0) / intervals.length;
        
        // Very consistent intervals suggest automation
        if (variance < 100 && intervals.length > 3) return 0.7;
        
        // Too fast
        if (avgInterval < 50) return 0.8;
      }
    }

    return 0.3;
  }

  async analyzeIPReputation(ipAddress, siteKey) {
    if (!ipAddress) return 0.4; // Deterministic default

    try {
      const cacheKey = `ip:rep:${ipAddress}`;
      
      // Check in-memory cache first
      const cached = getSession(cacheKey);
      if (cached !== null) {
        return cached;
      }

      // Check database
      const ipRep = await get(
        'SELECT risk_score, is_datacenter, is_vpn, is_proxy FROM ip_reputation WHERE ip_address = ?',
        [ipAddress]
      );

      if (ipRep) {
        let score = ipRep.risk_score || 0.4; // Changed default from 0.5 to 0.4 for consistency
        
        // Boost score for datacenter/VPN/proxy
        if (ipRep.is_datacenter === 1) score = Math.min(1, score + 0.2);
        if (ipRep.is_vpn === 1) score = Math.min(1, score + 0.15);
        if (ipRep.is_proxy === 1) score = Math.min(1, score + 0.25);

        // Cache for 1 hour
        setSession(cacheKey, score, 3600);
        return score;
      }

      // Default: deterministic - always return 0.4 for unknown IPs
      // This makes testing predictable
      const defaultScore = 0.4;

      // Cache default score
      setSession(cacheKey, defaultScore, 3600);
      return defaultScore;
    } catch (error) {
      console.error('Error analyzing IP reputation:', error);
      return 0.4; // Deterministic default (changed from 0.5)
    }
  }

  async checkDatacenterIP(ipAddress) {
    // Simplified check - in production, use a proper IP database
    // Common datacenter IP ranges (very basic check)
    const parts = ipAddress.split('.').map(Number);
    if (parts.length !== 4) return false;

    // AWS, GCP, Azure common ranges (simplified)
    // This is a placeholder - use proper IP geolocation service
    return false;
  }

  async analyzeSessionBehavior(sessionId, siteKey) {
    if (!sessionId || !siteKey) return 0.1; // Deterministic default for new sessions

    try {
      const sessionKey = `session:${siteKey}:${sessionId}`;
      
      // Get session data from cache
      const sessionData = getSession(sessionKey);
      if (sessionData) {
        const requestCount = sessionData.requestCount || 1;
        const firstSeenTime = sessionData.firstSeen ? new Date(sessionData.firstSeen).getTime() : Date.now();
        const timeSinceFirst = Date.now() - firstSeenTime;
        const minutes = timeSinceFirst / 60000;

        // Too many requests in short time
        if (requestCount > 100 && minutes < 5) return 0.9;
        if (requestCount > 50 && minutes < 2) return 0.8;
        if (requestCount > 20 && minutes < 1) return 0.7;

        // Check if session was flagged before
        if (sessionData.riskScore > 0.7) return 0.8;
      }

      // Check database for session history
      const session = await get(
        'SELECT request_count, risk_score, is_blocked FROM sessions WHERE session_id = ? AND site_key = ?',
        [sessionId, siteKey]
      );

      if (session) {
        if (session.is_blocked === 1) return 1.0;
        if (session.risk_score > 0.7) return 0.8;
        if (session.request_count > 50) return 0.6;
      }

      // New session - deterministic low suspicion
      return 0.1;
    } catch (error) {
      console.error('Error analyzing session behavior:', error);
      return 0.1; // Deterministic default (changed from 0.5)
    }
  }

  generateExplanation(factors, score) {
    const issues = [];
    
    if (factors.userAgent > 0.7) issues.push('Suspicious user agent');
    if (factors.viewport > 0.7) issues.push('Unusual viewport');
    if (factors.jsChecks > 0.7) issues.push('JavaScript environment anomalies');
    if (factors.mouseSpeed > 0.7) issues.push('Unnatural mouse movement patterns');
    if (factors.clickFrequency > 0.7) issues.push('Abnormal click patterns');
    if (factors.ipReputation > 0.7) issues.push('High-risk IP address');
    if (factors.sessionBehavior > 0.7) issues.push('Suspicious session behavior');

    if (issues.length === 0) {
      return 'Low risk - normal browsing patterns detected';
    }

    return `Risk factors: ${issues.join(', ')}`;
  }
}

export default new RiskEngine();

