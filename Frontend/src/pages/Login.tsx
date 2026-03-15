import { useState, useMemo } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { API_BASE_URL, API_ENDPOINTS } from '../config'
import './Login.css'

// Shield Icon Component
const ShieldIcon = ({ size = 48 }: { size?: number }) => {
  const gradientId = useMemo(() => `shieldGradient-${Math.random().toString(36).substr(2, 9)}`, [])
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#667eea" />
          <stop offset="100%" stopColor="#764ba2" />
        </linearGradient>
      </defs>
      <path 
        d="M12 2L4 5v6c0 5.55 3.84 10.74 8 12 4.16-1.26 8-6.45 8-12V5l-8-3z" 
        fill={`url(#${gradientId})`}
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
}

export default function Login() {
  const [email, setEmail] = useState('mail@example.com')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [keepLoggedIn, setKeepLoggedIn] = useState(false)
  const [error, setError] = useState('')
  const [showForgotPassword, setShowForgotPassword] = useState(false)
  const [forgotPasswordMessage, setForgotPasswordMessage] = useState('')
  const [forgotPasswordLoading, setForgotPasswordLoading] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    
    try {
      await login(email, password, keepLoggedIn)
      navigate('/')
    } catch (err: any) {
      setError(err.message || 'Please input Correct User Details!')
    }
  }

  const handleForgotPassword = async () => {
    if (!email || !email.trim()) {
      setForgotPasswordMessage('Please enter your email address first.')
      return
    }

    setForgotPasswordMessage('')
    setForgotPasswordLoading(true)
    
    try {
      const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.FORGOT_PASSWORD}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email: email.trim() })
      })
      
      const data = await response.json()
      
      if (response.ok) {
        setForgotPasswordMessage('Password reset instructions have been sent to your email.')
        setTimeout(() => {
          setShowForgotPassword(false)
        }, 3000)
      } else {
        setForgotPasswordMessage(data.error || 'Failed to send password reset email. Please try again.')
      }
    } catch (err: any) {
      console.error('Forgot password error:', err)
      setForgotPasswordMessage('Failed to send email. Please check your internet connection and try again.')
    } finally {
      setForgotPasswordLoading(false)
    }
  }

  const handleOpenForgotPassword = () => {
    if (!email || !email.trim()) {
      setError('Please enter your email address first.')
      return
    }
    setShowForgotPassword(true)
    setForgotPasswordMessage('')
    // Automatically send the email when modal opens
    handleForgotPassword()
  }

  return (
    <div className="login-container">
      <div className="login-form-wrapper">
        <div className="login-header">
          <div className="login-logo">
            <span className="logo-icon"><ShieldIcon /></span>
            <h1>InvisiGate</h1>
          </div>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="email">Email*</label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="mail@example.com"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password*</label>
            <div className="password-input-wrapper">
              <input
                type={showPassword ? 'text' : 'password'}
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 8 characters"
                required
                minLength={8}
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? '👁️' : '👁️‍🗨️'}
              </button>
            </div>
          </div>

          {error && (
            <div className="error-message">
              <span className="error-icon">✕</span>
              <span>{error}</span>
            </div>
          )}

          <div className="form-options">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={keepLoggedIn}
                onChange={(e) => setKeepLoggedIn(e.target.checked)}
              />
              <span>Keep me logged in</span>
            </label>
            <button type="button" className="forgot-password" onClick={handleOpenForgotPassword}>Forgot password?</button>
          </div>

          <button type="submit" className="login-button">
            Sign In
          </button>
        </form>

        <div className="login-footer">
          <p>Not registered yet? <Link to="/register">Create an Account</Link></p>
        </div>
      </div>

      <div className="login-footer-bottom">
        <p>© 2025 InvisiGate. All Rights Reserved.</p>
      </div>

      {showForgotPassword && (
        <div className="modal-overlay" onClick={() => !forgotPasswordLoading && setShowForgotPassword(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>Forgot Password</h2>
            <p style={{ color: '#888', marginBottom: '20px' }}>
              Sending password reset instructions to <strong>{email}</strong>
            </p>
            
            {forgotPasswordLoading && (
              <div style={{ textAlign: 'center', padding: '20px' }}>
                <div style={{ color: '#667eea', fontSize: '18px', marginBottom: '10px' }}>Sending email...</div>
                <div style={{ color: '#888', fontSize: '14px' }}>Please wait</div>
              </div>
            )}

            {forgotPasswordMessage && (
              <div className={`error-message ${forgotPasswordMessage.includes('sent') || forgotPasswordMessage.includes('instructions') ? 'success-message' : ''}`} style={{ marginTop: '20px', marginBottom: '20px' }}>
                <span>{forgotPasswordMessage}</span>
              </div>
            )}

            {!forgotPasswordLoading && !forgotPasswordMessage && (
              <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                <button type="button" className="login-button" onClick={handleForgotPassword}>
                  Retry
                </button>
                <button type="button" className="login-button" style={{ background: '#444' }} onClick={() => setShowForgotPassword(false)}>
                  Close
                </button>
              </div>
            )}

            {!forgotPasswordLoading && forgotPasswordMessage && (
              <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                <button type="button" className="login-button" onClick={() => setShowForgotPassword(false)}>
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

