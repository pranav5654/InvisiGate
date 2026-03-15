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

      const apiUrl = `${API_BASE_URL}/decide`;
      console.log('InvisiGate: Sending signals to', apiUrl);
      console.log('InvisiGate: Payload', payload);

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      console.log('InvisiGate: Response status', response.status, response.statusText);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('InvisiGate: Error response', errorText);
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }

      const decision = await response.json();
      console.log('InvisiGate: Decision received', decision);

      // Apply action
      applyDecision(decision);

    } catch (error) {
      console.error('InvisiGate: Error sending signals', error);
      // Fail silently - don't break the site
    }
  }

  // Track if challenge is currently active
  let challengeActive = false;

  // Apply decision from API
  function applyDecision(decision) {
    // Skip if challenge is already active (prevent multiple challenges)
    if (challengeActive && decision.action === 'challenge') {
      return;
    }

    // Check if challenge was already passed
    if (decision.action === 'challenge' && sessionStorage.getItem('invisigate_challenge_passed') === 'true') {
      // Challenge already passed, allow to continue
      return;
    }

    switch (decision.action) {
      case 'allow':
        // Clear challenge flag if set
        sessionStorage.removeItem('invisigate_challenge_passed');
        challengeActive = false;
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

      case 'otp':
        // Show OTP verification
        challengeActive = true;
        showOTPChallenge(decision);
        break;

      case 'challenge':
        // Show CAPTCHA or challenge
        challengeActive = true;
        if (decision.meta?.challenge_type === 'captcha') {
          showChallenge();
        } else {
          // Default to captcha if no type specified
          showChallenge();
        }
        break;


      case 'block':
        // Block the request
        challengeActive = false;
        document.body.innerHTML = `
          <div style="display: flex; justify-content: center; align-items: center; height: 100vh; font-family: Arial, sans-serif; background: #f5f5f5;">
            <div style="text-align: center; padding: 40px; background: white; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
              <h1 style="color: #e74c3c; margin-bottom: 20px;">Access Denied</h1>
              <p style="color: #666; font-size: 16px;">Your request has been blocked due to suspicious activity.</p>
              <p style="color: #999; font-size: 14px; margin-top: 10px;">If you believe this is an error, please contact support.</p>
            </div>
          </div>
        `;
        break;
    }
  }

  // Show challenge (CAPTCHA implementation)
  function showChallenge() {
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
          <input type="number" id="captcha-answer" 
                 placeholder="Enter answer" 
                 style="width: 100px; padding: 10px; font-size: 18px; text-align: center; border: 2px solid #ddd; border-radius: 6px; outline: none;"
                 autocomplete="off"
                 onkeypress="if(event.key === 'Enter') { document.getElementById('captcha-submit').click(); }">
        </div>
        <div id="captcha-error" style="color: #e74c3c; font-size: 14px; margin-bottom: 15px; min-height: 20px;"></div>
        <button id="captcha-submit" 
                style="padding: 12px 30px; background: #667eea; color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 16px; font-weight: 600; width: 100%;">
          Verify
        </button>
        <p style="margin-top: 20px; color: #999; font-size: 12px;">
          ${attempts > 0 ? `Attempts remaining: ${maxAttempts - attempts}` : ''}
        </p>
      `;

      const answerInput = challengeDiv.querySelector('#captcha-answer');
      const submitBtn = challengeDiv.querySelector('#captcha-submit');
      const errorDiv = challengeDiv.querySelector('#captcha-error');

      // Focus on input
      setTimeout(() => answerInput.focus(), 100);

      // Handle submission
      submitBtn.addEventListener('click', () => {
        const userAnswer = parseInt(answerInput.value);
        
        if (isNaN(userAnswer)) {
          errorDiv.textContent = 'Please enter a valid number';
          return;
        }

        if (userAnswer === correctAnswer) {
          // Correct answer - remove challenge and continue
          errorDiv.textContent = '';
          errorDiv.style.color = '#27ae60';
          errorDiv.textContent = '✓ Verification successful!';
          
          submitBtn.textContent = 'Verifying...';
          submitBtn.disabled = true;
          submitBtn.style.background = '#95a5a6';
          
          setTimeout(() => {
            overlay.remove();
            challengeActive = false;
            // Mark challenge as completed in session storage
            sessionStorage.setItem('invisigate_challenge_passed', 'true');
            // Resend signals to get updated decision (should now return 'allow')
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
            errorDiv.textContent = 'Too many failed attempts. Access denied.';
            errorDiv.style.color = '#e74c3c';
            submitBtn.disabled = true;
            submitBtn.style.background = '#e74c3c';
            submitBtn.textContent = 'Access Denied';
            
            setTimeout(() => {
              document.body.innerHTML = `
                <div style="display: flex; justify-content: center; align-items: center; height: 100vh; font-family: Arial, sans-serif; background: #f5f5f5;">
                  <div style="text-align: center; padding: 40px; background: white; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                    <h1 style="color: #e74c3c; margin-bottom: 20px;">Access Denied</h1>
                    <p style="color: #666; font-size: 16px;">Too many failed verification attempts.</p>
                    <p style="color: #999; font-size: 14px; margin-top: 10px;">Please refresh the page to try again.</p>
                  </div>
                </div>
              `;
            }, 2000);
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
        // Optionally prevent closing
        // e.stopPropagation();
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

  // Show OTP challenge
  function showOTPChallenge(decision) {
    // Prevent interaction with page content
    const overlay = document.createElement('div');
    overlay.id = 'invisigate-otp-overlay';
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

    let email = '';
    let otpSent = false;
    let otpCode = '';
    let attempts = 0;
    const maxAttempts = 3;

    const otpDiv = document.createElement('div');
    otpDiv.id = 'invisigate-otp';
    otpDiv.style.cssText = `
      background: white;
      padding: 40px;
      border-radius: 12px;
      text-align: center;
      box-shadow: 0 10px 40px rgba(0,0,0,0.3);
      max-width: 450px;
      width: 90%;
    `;

    const updateOTPUI = () => {
      if (!otpSent) {
        // Email input screen
        otpDiv.innerHTML = `
          <div style="margin-bottom: 20px;">
            <h2 style="margin: 0 0 10px 0; color: #333; font-size: 24px;">Email Verification Required</h2>
            <p style="margin: 0; color: #666; font-size: 14px;">Please enter your email address to receive a verification code</p>
          </div>
          <div style="margin: 30px 0;">
            <input type="email" id="otp-email-input" 
                   placeholder="your.email@example.com" 
                   style="width: 100%; padding: 12px; font-size: 16px; border: 2px solid #ddd; border-radius: 6px; outline: none; box-sizing: border-box;"
                   autocomplete="email"
                   onkeypress="if(event.key === 'Enter') { document.getElementById('otp-send-btn').click(); }">
          </div>
          <div id="otp-error" style="color: #e74c3c; font-size: 14px; margin-bottom: 15px; min-height: 20px;"></div>
          <button id="otp-send-btn" 
                  style="padding: 12px 30px; background: #667eea; color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 16px; font-weight: 600; width: 100%;">
            Send Verification Code
          </button>
        `;

        const emailInput = otpDiv.querySelector('#otp-email-input');
        const sendBtn = otpDiv.querySelector('#otp-send-btn');
        const errorDiv = otpDiv.querySelector('#otp-error');

        setTimeout(() => emailInput.focus(), 100);

        sendBtn.addEventListener('click', async () => {
          const inputEmail = emailInput.value.trim();
          
          if (!inputEmail) {
            errorDiv.textContent = 'Please enter your email address';
            return;
          }

          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
          if (!emailRegex.test(inputEmail)) {
            errorDiv.textContent = 'Please enter a valid email address';
            return;
          }

          sendBtn.textContent = 'Sending...';
          sendBtn.disabled = true;
          errorDiv.textContent = '';

          try {
            const sessionId = getSessionId();
            const response = await fetch(`${API_BASE_URL}/otp/send`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                site_key: SITE_KEY,
                session_id: sessionId,
                email: inputEmail
              })
            });

            const result = await response.json();

            if (result.success) {
              email = inputEmail;
              otpSent = true;
              updateOTPUI();
            } else {
              errorDiv.textContent = result.error || 'Failed to send OTP';
              sendBtn.textContent = 'Send Verification Code';
              sendBtn.disabled = false;
            }
          } catch (error) {
            console.error('Error sending OTP:', error);
            errorDiv.textContent = 'Failed to send OTP. Please try again.';
            sendBtn.textContent = 'Send Verification Code';
            sendBtn.disabled = false;
          }
        });
      } else {
        // OTP input screen
        otpDiv.innerHTML = `
          <div style="margin-bottom: 20px;">
            <h2 style="margin: 0 0 10px 0; color: #333; font-size: 24px;">Enter Verification Code</h2>
            <p style="margin: 0; color: #666; font-size: 14px;">We sent a 6-digit code to <strong>${email}</strong></p>
            <button onclick="document.getElementById('invisigate-otp-overlay').remove(); showOTPChallenge();" 
                    style="background: none; border: none; color: #667eea; cursor: pointer; font-size: 12px; margin-top: 5px; text-decoration: underline;">
              Change email
            </button>
          </div>
          <div style="margin: 30px 0; padding: 20px; background: #f5f5f5; border-radius: 8px;">
            <input type="text" id="otp-code-input" 
                   placeholder="000000" 
                   maxlength="6"
                   style="width: 200px; padding: 15px; font-size: 24px; text-align: center; border: 2px solid #ddd; border-radius: 6px; outline: none; letter-spacing: 5px;"
                   autocomplete="one-time-code"
                   onkeypress="if(event.key === 'Enter') { document.getElementById('otp-verify-btn').click(); }"
                   oninput="this.value = this.value.replace(/[^0-9]/g, '');">
          </div>
          <div id="otp-error" style="color: #e74c3c; font-size: 14px; margin-bottom: 15px; min-height: 20px;"></div>
          <button id="otp-verify-btn" 
                  style="padding: 12px 30px; background: #667eea; color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 16px; font-weight: 600; width: 100%;">
            Verify Code
          </button>
          <p style="margin-top: 20px; color: #999; font-size: 12px;">
            ${attempts > 0 ? `Attempts remaining: ${maxAttempts - attempts}` : 'Code expires in 10 minutes'}
          </p>
        `;

        const codeInput = otpDiv.querySelector('#otp-code-input');
        const verifyBtn = otpDiv.querySelector('#otp-verify-btn');
        const errorDiv = otpDiv.querySelector('#otp-error');

        setTimeout(() => codeInput.focus(), 100);

        verifyBtn.addEventListener('click', async () => {
          const inputCode = codeInput.value.trim();
          
          if (inputCode.length !== 6) {
            errorDiv.textContent = 'Please enter the 6-digit code';
            return;
          }

          verifyBtn.textContent = 'Verifying...';
          verifyBtn.disabled = true;
          errorDiv.textContent = '';

          try {
            const sessionId = getSessionId();
            const response = await fetch(`${API_BASE_URL}/otp/verify`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                site_key: SITE_KEY,
                session_id: sessionId,
                email: email,
                otp_code: inputCode
              })
            });

            const result = await response.json();

            if (result.success) {
              errorDiv.textContent = '';
              errorDiv.style.color = '#27ae60';
              errorDiv.textContent = '✓ Verification successful!';
              
              verifyBtn.textContent = 'Verified';
              verifyBtn.disabled = true;
              verifyBtn.style.background = '#27ae60';
              
              setTimeout(() => {
                overlay.remove();
                challengeActive = false;
                sessionStorage.setItem('invisigate_otp_verified', 'true');
                // Resend signals to get updated decision (should now return 'allow' or lower risk)
                sendSignals();
              }, 500);
            } else {
              attempts++;
              errorDiv.textContent = result.error || 'Invalid code. Please try again.';
              codeInput.value = '';
              codeInput.focus();
              verifyBtn.textContent = 'Verify Code';
              verifyBtn.disabled = false;

              if (result.blocked || attempts >= maxAttempts) {
                errorDiv.textContent = 'Too many failed attempts. Access denied.';
                errorDiv.style.color = '#e74c3c';
                verifyBtn.disabled = true;
                verifyBtn.style.background = '#e74c3c';
                verifyBtn.textContent = 'Access Denied';
                
                setTimeout(() => {
                  document.body.innerHTML = `
                    <div style="display: flex; justify-content: center; align-items: center; height: 100vh; font-family: Arial, sans-serif; background: #f5f5f5;">
                      <div style="text-align: center; padding: 40px; background: white; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                        <h1 style="color: #e74c3c; margin-bottom: 20px;">Access Denied</h1>
                        <p style="color: #666; font-size: 16px;">Too many failed verification attempts.</p>
                        <p style="color: #999; font-size: 14px; margin-top: 10px;">Please refresh the page to try again.</p>
                      </div>
                    </div>
                  `;
                }, 2000);
              }
            }
          } catch (error) {
            console.error('Error verifying OTP:', error);
            errorDiv.textContent = 'Failed to verify code. Please try again.';
            verifyBtn.textContent = 'Verify Code';
            verifyBtn.disabled = false;
          }
        });
      }
    };

    updateOTPUI();
    overlay.appendChild(otpDiv);
    document.body.appendChild(overlay);

    // Prevent closing by clicking outside
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        e.stopPropagation();
      }
    });
  }

  // Expose API for manual triggering (optional)
  window.InvisiGate = {
    sendSignals: sendSignals,
    getSignals: () => signals
  };

})();

