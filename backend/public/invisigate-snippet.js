/**
 * InvisiGate Client Integration Snippet
 * 
 * This script collects browser signals and sends them to the Decision API
 * 
 * Usage:
 * <script src="https://your-api-domain.com/invisigate-snippet.js" data-site-key="YOUR_SITE_KEY"></script>
 */

(function() {
  'use strict';

  // Configuration
  const SCRIPT_TAG = document.currentScript || document.querySelector('script[data-site-key]');
  const SITE_KEY = SCRIPT_TAG?.getAttribute('data-site-key') || '';
  const API_BASE_URL = SCRIPT_TAG?.getAttribute('data-api-url') || 'https://api.invisigate.com/v1';
  
  if (!SITE_KEY) {
    console.warn('InvisiGate: site-key is required');
    return;
  }

  // Signal collection
  const signals = {
    userAgent: navigator.userAgent,
    viewport: {
      width: window.innerWidth || screen.width,
      height: window.innerHeight || screen.height
    },
    jsChecks: {},
    mouseSpeed: null,
    mouseMovements: [],
    clickFrequency: null,
    clicks: [],
    sessionStart: Date.now()
  };

  // JavaScript environment checks
  function collectJSChecks() {
    signals.jsChecks = {
      hasNavigator: typeof navigator !== 'undefined',
      hasWindow: typeof window !== 'undefined',
      hasDocument: typeof document !== 'undefined',
      hasLocalStorage: typeof localStorage !== 'undefined',
      hasSessionStorage: typeof sessionStorage !== 'undefined',
      canvasFingerprint: checkCanvasFingerprint(),
      webglFingerprint: checkWebGLFingerprint(),
      missingCritical: false
    };

    // Check for missing critical objects (bot detection evasion)
    if (!signals.jsChecks.hasNavigator || !signals.jsChecks.hasWindow || !signals.jsChecks.hasDocument) {
      signals.jsChecks.missingCritical = true;
    }
  }

  function checkCanvasFingerprint() {
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      ctx.textBaseline = 'top';
      ctx.font = '14px Arial';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#f60';
      ctx.fillRect(125, 1, 62, 20);
      ctx.fillStyle = '#069';
      ctx.fillText('InvisiGate', 2, 15);
      return canvas.toDataURL().length > 100;
    } catch (e) {
      return false;
    }
  }

  function checkWebGLFingerprint() {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (!gl) return false;
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      return debugInfo !== null;
    } catch (e) {
      return false;
    }
  }

  // Mouse movement tracking
  let lastMouseEvent = null;
  let mouseMovementCount = 0;

  function trackMouseMovement(e) {
    const now = Date.now();
    
    if (lastMouseEvent) {
      const timeDelta = now - lastMouseEvent.timestamp;
      const distance = Math.sqrt(
        Math.pow(e.clientX - lastMouseEvent.x, 2) + 
        Math.pow(e.clientY - lastMouseEvent.y, 2)
      );
      
      if (timeDelta > 0) {
        const speed = distance / timeDelta; // pixels per millisecond
        
        signals.mouseMovements.push({
          x: e.clientX,
          y: e.clientY,
          speed: speed,
          timestamp: now
        });

        // Calculate average speed
        if (signals.mouseMovements.length > 0) {
          const totalSpeed = signals.mouseMovements.reduce((sum, m) => sum + m.speed, 0);
          signals.mouseSpeed = totalSpeed / signals.mouseMovements.length;
        }

        // Keep only last 50 movements
        if (signals.mouseMovements.length > 50) {
          signals.mouseMovements.shift();
        }
      }
    }

    lastMouseEvent = {
      x: e.clientX,
      y: e.clientY,
      timestamp: now
    };
    mouseMovementCount++;
  }

  // Click tracking
  function trackClick(e) {
    const now = Date.now();
    signals.clicks.push({
      x: e.clientX,
      y: e.clientY,
      timestamp: now
    });

    // Calculate click frequency (clicks per second)
    if (signals.clicks.length > 1) {
      const timeSpan = (now - signals.clicks[0].timestamp) / 1000; // seconds
      signals.clickFrequency = signals.clicks.length / timeSpan;
    }

    // Keep only last 20 clicks
    if (signals.clicks.length > 20) {
      signals.clicks.shift();
    }
  }

  // Keyboard tracking (for pattern detection)
  let keyboardEvents = [];
  
  function trackKeyboard(e) {
    keyboardEvents.push({
      key: e.key,
      code: e.code,
      timestamp: Date.now()
    });

    // Keep only last 50 events
    if (keyboardEvents.length > 50) {
      keyboardEvents.shift();
    }
  }

  // Get or create session ID
  function getSessionId() {
    let sessionId = sessionStorage.getItem('invisigate_session_id');
    if (!sessionId) {
      sessionId = 'sess_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
      sessionStorage.setItem('invisigate_session_id', sessionId);
    }
    return sessionId;
  }

  // Send signals to Decision API
  async function sendSignals() {
    try {
      const sessionId = getSessionId();
      
      // Prepare signals payload (limit size)
      const payload = {
        site_key: SITE_KEY,
        session_id: sessionId,
        signals: {
          userAgent: signals.userAgent,
          viewport: signals.viewport,
          jsChecks: signals.jsChecks,
          mouseSpeed: signals.mouseSpeed,
          mouseMovements: signals.mouseMovements.slice(-10), // Last 10 movements
          clickFrequency: signals.clickFrequency,
          clicks: signals.clicks.slice(-5), // Last 5 clicks
          sessionDuration: Date.now() - signals.sessionStart
        }
      };

      const response = await fetch(`${API_BASE_URL}/decide`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const decision = await response.json();

      // Apply action
      applyDecision(decision);

    } catch (error) {
      console.error('InvisiGate: Error sending signals', error);
      // Fail silently - don't break the site
    }
  }

  // Apply decision from API
  function applyDecision(decision) {
    switch (decision.action) {
      case 'allow':
        // No action needed
        break;

      case 'delay':
        // Apply delay before rendering
        if (decision.meta?.delay_ms) {
          const delay = decision.meta.delay_ms;
          // This is a simple delay - in production, you might want to delay specific actions
          setTimeout(() => {
            // Continue normal flow
          }, delay);
        }
        break;

      case 'challenge':
        // Show CAPTCHA or challenge
        if (decision.meta?.challenge_type === 'captcha') {
          showChallenge();
        }
        break;

      case 'honeytoken':
        // Redirect to honeytoken URL
        if (decision.meta?.honey_url) {
          window.location.href = decision.meta.honey_url;
        }
        break;

      case 'block':
        // Block the request
        document.body.innerHTML = `
          <div style="display: flex; justify-content: center; align-items: center; height: 100vh; font-family: Arial, sans-serif;">
            <div style="text-align: center;">
              <h1>Access Denied</h1>
              <p>Your request has been blocked due to suspicious activity.</p>
            </div>
          </div>
        `;
        break;
    }
  }

  // Show challenge (math-based CAPTCHA)
  function showChallenge() {
    // Check if challenge was already passed in this session
    if (sessionStorage.getItem('invisigate_challenge_passed') === 'true') {
      return; // Already passed, don't show again
    }

    // Prevent interaction with page content
    const overlay = document.createElement('div');
    overlay.id = 'invisigate-challenge-overlay';
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0,0,0,0.85);
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 999999;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
    `;

    // Generate a simple math CAPTCHA
    const num1 = Math.floor(Math.random() * 10) + 1;
    const num2 = Math.floor(Math.random() * 10) + 1;
    const correctAnswer = num1 + num2;
    let attempts = 0;
    const maxAttempts = 3;

    const challengeDiv = document.createElement('div');
    challengeDiv.id = 'invisigate-challenge';
    challengeDiv.style.cssText = `
      background: white;
      padding: 40px;
      border-radius: 12px;
      text-align: center;
      box-shadow: 0 10px 40px rgba(0,0,0,0.3);
      max-width: 400px;
      width: 90%;
    `;

    const updateChallenge = () => {
      challengeDiv.innerHTML = `
        <div style="margin-bottom: 20px;">
          <h2 style="margin: 0 0 10px 0; color: #333; font-size: 24px;">Security Verification</h2>
          <p style="margin: 0; color: #666; font-size: 14px;">Please solve the following to verify you're human</p>
        </div>
        <div style="margin: 30px 0; padding: 20px; background: #f5f5f5; border-radius: 8px;">
          <div style="font-size: 32px; font-weight: bold; color: #333; margin-bottom: 20px;">
            ${num1} + ${num2} = ?
          </div>
          <input type="number" id="invisigate-captcha-answer" 
                 placeholder="Enter answer" 
                 style="width: 100px; padding: 10px; font-size: 18px; text-align: center; border: 2px solid #ddd; border-radius: 6px; outline: none;"
                 autocomplete="off">
        </div>
        <div id="invisigate-captcha-error" style="color: #e74c3c; font-size: 14px; margin-bottom: 15px; min-height: 20px;"></div>
        <button id="invisigate-captcha-submit" 
                style="padding: 12px 30px; background: #667eea; color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 16px; font-weight: 600; width: 100%;">
          Verify
        </button>
        <p style="margin-top: 20px; color: #999; font-size: 12px;">
          ${attempts > 0 ? `Attempts remaining: ${maxAttempts - attempts}` : ''}
        </p>
      `;

      const answerInput = challengeDiv.querySelector('#invisigate-captcha-answer');
      const submitBtn = challengeDiv.querySelector('#invisigate-captcha-submit');
      const errorDiv = challengeDiv.querySelector('#invisigate-captcha-error');

      // Focus on input
      setTimeout(() => answerInput.focus(), 100);

      // Handle Enter key
      answerInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          submitBtn.click();
        }
      });

      // Handle submission
      submitBtn.addEventListener('click', () => {
        const userAnswer = parseInt(answerInput.value);
        
        if (isNaN(userAnswer)) {
          errorDiv.textContent = 'Please enter a valid number';
          return;
        }

        if (userAnswer === correctAnswer) {
          // Correct answer - mark as passed
          errorDiv.textContent = '';
          errorDiv.style.color = '#27ae60';
          errorDiv.textContent = '✓ Verification successful!';
          
          submitBtn.textContent = 'Verifying...';
          submitBtn.disabled = true;
          submitBtn.style.background = '#95a5a6';
          
          // Mark challenge as passed
          sessionStorage.setItem('invisigate_challenge_passed', 'true');
          
          setTimeout(() => {
            overlay.remove();
            // Resend signals after successful verification
            sendSignals();
          }, 500);
        } else {
          // Wrong answer
          attempts++;
          errorDiv.textContent = `Incorrect answer. ${maxAttempts - attempts > 0 ? 'Please try again.' : ''}`;
          answerInput.value = '';
          answerInput.focus();
          
          if (attempts >= maxAttempts) {
            // Too many failed attempts - block
            errorDiv.textContent = 'Too many failed attempts.';
            errorDiv.style.color = '#e74c3c';
            submitBtn.disabled = true;
            submitBtn.style.background = '#e74c3c';
            submitBtn.textContent = 'Access Denied';
            
            // Block the page
            setTimeout(() => {
              document.body.innerHTML = `
                <div style="display: flex; justify-content: center; align-items: center; height: 100vh; font-family: Arial, sans-serif; background: #f5f5f5;">
                  <div style="text-align: center; padding: 40px; background: white; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                    <h1 style="color: #e74c3c; margin-bottom: 20px;">Access Denied</h1>
                    <p style="color: #666; font-size: 16px;">Too many failed verification attempts.</p>
                    <p style="color: #999; font-size: 14px; margin-top: 10px;">Your IP address may be blocked temporarily.</p>
                  </div>
                </div>
              `;
            }, 1000);
          } else {
            // Update challenge display
            updateChallenge();
          }
        }
      });
    };

    updateChallenge();
    overlay.appendChild(challengeDiv);
    document.body.appendChild(overlay);

    // Prevent closing by clicking outside
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        // Prevent closing
        e.stopPropagation();
      }
    });
  }

  // Initialize
  function init() {
    // Collect initial JS checks
    collectJSChecks();

    // Set up event listeners
    document.addEventListener('mousemove', trackMouseMovement, { passive: true });
    document.addEventListener('click', trackClick, { passive: true });
    document.addEventListener('keydown', trackKeyboard, { passive: true });

    // Send initial signals after page load
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        setTimeout(sendSignals, 1000); // Wait 1 second for initial interactions
      });
    } else {
      setTimeout(sendSignals, 1000);
    }

    // Send periodic updates (every 30 seconds)
    setInterval(() => {
      if (mouseMovementCount > 0 || signals.clicks.length > 0) {
        sendSignals();
      }
    }, 30000);
  }

  // Start initialization
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Expose API for manual triggering (optional)
  window.InvisiGate = {
    sendSignals: sendSignals,
    getSignals: () => signals
  };

})();

