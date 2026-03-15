import { useSidebar } from '../contexts/SidebarContext'
import Sidebar from '../components/Sidebar'
import './Help.css'

const ShieldIcon = () => (
  <svg width="38" height="38" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="shieldGradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#667eea" />
        <stop offset="100%" stopColor="#764ba2" />
      </linearGradient>
    </defs>
    <path 
      d="M12 2L4 5v6c0 5.55 3.84 10.74 8 12 4.16-1.26 8-6.45 8-12V5l-8-3z" 
      fill="url(#shieldGradient)"
      stroke="#ffffff"
      strokeWidth="1.5"
    />
    <path 
      d="M9 12l2 2 4-4" 
      stroke="#ffffff"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </svg>
)

export default function Help() {
  const { isCollapsed } = useSidebar()

  return (
    <div className="help-layout">
      <Sidebar />
      <div className={`help-content ${isCollapsed ? 'sidebar-collapsed' : ''}`}>
        <div className="help-header">
          <h1>Help & Documentation</h1>
          <div className="header-icon"><ShieldIcon /></div>
        </div>

        <div className="help-sections">
          <section className="help-section">
            <h2>What is InvisiGate?</h2>
            <p>
              InvisiGate is an advanced bot detection and security platform that protects your websites 
              from automated attacks, scrapers, and malicious bots. It uses behavioral analysis, machine 
              learning to identify and block suspicious activity in real-time.
            </p>
          </section>

          <section className="help-section">
            <h2>How It Works</h2>
            <div className="help-steps">
              <div className="help-step">
                <div className="step-number">1</div>
                <div className="step-content">
                  <h3>Signal Collection</h3>
                  <p>
                    A lightweight JavaScript snippet collects browser signals including user agent, 
                    viewport size, mouse movements, click patterns, and JavaScript environment checks.
                  </p>
                </div>
              </div>
              <div className="help-step">
                <div className="step-number">2</div>
                <div className="step-content">
                  <h3>Risk Scoring</h3>
                  <p>
                    The Risk Engine analyzes collected signals and calculates a risk score (0-1) 
                    based on behavioral patterns, IP reputation, and session history.
                  </p>
                </div>
              </div>
              <div className="help-step">
                <div className="step-number">3</div>
                <div className="step-content">
                  <h3>Decision Making</h3>
                  <p>
                    Based on the risk score and your site's policy settings, the system makes a 
                    decision: allow, delay, challenge, OTP verification, or block.
                  </p>
                </div>
              </div>
              <div className="help-step">
                <div className="step-number">4</div>
                <div className="step-content">
                  <h3>Action Enforcement</h3>
                  <p>
                    The client snippet applies the decision, protecting your site from bots while 
                    maintaining a smooth experience for legitimate users.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="help-section">
            <h2>Key Features</h2>
            <ul className="help-features">
              <li>
                <strong>Real-time Bot Detection:</strong> Advanced risk scoring based on browser signals, 
                mouse movements, click patterns, and IP reputation
              </li>
              <li>
                <strong>Policy Configuration:</strong> Customize detection sensitivity and action thresholds 
                per site
              </li>
              <li>
                <strong>Live Event Monitoring:</strong> Real-time WebSocket streaming of security events 
                and alerts
              </li>
              <li>
                <strong>Dashboard Analytics:</strong> Comprehensive metrics and charts for monitoring bot 
                activity
              </li>
            </ul>
          </section>

          <section className="help-section">
            <h2>Frequently Asked Questions</h2>
            
            <div className="faq-item">
              <h3>How do I integrate InvisiGate into my website?</h3>
              <p>
                Add the JavaScript snippet to your HTML. The snippet automatically collects signals and 
                sends them to the Decision API. See the Integration Guide in the documentation for 
                detailed instructions.
              </p>
            </div>

            <div className="faq-item">
              <h3>What signals does InvisiGate collect?</h3>
              <p>
                InvisiGate collects user agent, viewport dimensions, JavaScript environment checks 
                (navigator, window, document, canvas, WebGL), mouse movement speed and patterns, 
                click frequency and timing, and session duration.
              </p>
            </div>

            <div className="faq-item">
              <h3>How does the risk scoring work?</h3>
              <p>
                The Risk Engine uses rule-based scoring with configurable weights for different signals. 
                Each signal contributes to a final risk score (0-1). Scores above 0.75 result in blocking, 
                0.60-0.74 trigger OTP verification, 0.55-0.59 require challenges, 0.40-0.54 apply delays, 
                and below 0.40 allow normal access.
              </p>
            </div>

            <div className="faq-item">
              <h3>Can I customize detection sensitivity?</h3>
              <p>
                Yes! Each site has its own policy configuration where you can adjust sensitivity levels 
                and action thresholds. Higher sensitivity means stricter detection, while lower sensitivity 
                reduces false positives.
              </p>
            </div>

            <div className="faq-item">
              <h3>What happens if Redis is not available?</h3>
              <p>
                InvisiGate works without Redis, but with reduced performance. Rate limiting and caching 
                will be disabled, but core bot detection functionality remains available.
              </p>
            </div>

            <div className="faq-item">
              <h3>How do I create a site and get API keys?</h3>
              <p>
                Navigate to the Sites page in the dashboard, click "Create Site", and provide a site name. 
                You'll receive a site_key and api_key that you can use to integrate the client snippet.
              </p>
            </div>

            <div className="faq-item">
              <h3>Can I use InvisiGate on multiple websites?</h3>
              <p>
                Yes! Each website should have its own site configuration. Create a separate site for each 
                domain, and use the corresponding site_key in the client snippet.
              </p>
            </div>


            <div className="faq-item">
              <h3>What should I do if I see false positives?</h3>
              <p>
                Lower the detection sensitivity in your site's policy settings, adjust action score 
                thresholds, or whitelist known good IP addresses. Review the signal data in the dashboard 
                to understand why legitimate users are being flagged.
              </p>
            </div>
          </section>

          <section className="help-section">
            <h2>Getting Started</h2>
            <ol className="help-steps-list">
              <li>Create a site in the dashboard to get your site_key</li>
              <li>Add the client snippet to your website HTML</li>
              <li>Configure your site's policy settings</li>
              <li>Monitor events and adjust settings as needed</li>
            </ol>
          </section>

          <section className="help-section">
            <h2>Support</h2>
            <p>
              For additional help, check the Integration Guide in the documentation, review API 
              documentation, or contact support with your site_key and error details.
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}

