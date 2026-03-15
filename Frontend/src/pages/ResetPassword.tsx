import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { API_BASE_URL, API_ENDPOINTS } from '../config'
import './Login.css'

export default function ResetPassword() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const navigate = useNavigate()
  
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [loading, setLoading] = useState(false)
  const [tokenValid, setTokenValid] = useState<boolean | null>(null)

  // Check if token is valid on mount
  useEffect(() => {
    if (!token) {
      setTokenValid(false)
      setError('Invalid or missing reset token. Please check your email link.')
      return
    }

    // Verify token is valid
    const verifyToken = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.VERIFY_RESET_TOKEN}?token=${encodeURIComponent(token)}`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json'
          }
        })

        const data = await response.json().catch(() => ({ error: 'Failed to parse response' }))

        if (response.ok) {
          setTokenValid(true)
          setError('')
        } else {
          setTokenValid(false)
          setError(data.error || 'Invalid or expired reset token. Please request a new password reset link.')
        }
      } catch (err) {
        console.error('Token verification error:', err)
        setTokenValid(false)
        setError('Failed to verify reset token. Please check your internet connection and try again.')
      }
    }

    verifyToken()
  }, [token])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    
    if (!token) {
      setError('Invalid reset token')
      return
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters')
      return
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match')
      return
    }

    setLoading(true)

    try {
      const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.RESET_PASSWORD}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ token, password })
      })

      const data = await response.json().catch(() => ({ error: 'Failed to parse response' }))

      if (response.ok) {
        setSuccess(true)
        setError('')
        setTimeout(() => {
          navigate('/login')
        }, 3000)
      } else {
        setError(data.error || 'Failed to reset password. Please try again.')
      }
    } catch (err: any) {
      console.error('Password reset error:', err)
      setError('An error occurred. Please check your internet connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  if (tokenValid === null) {
    return (
      <div className="login-container">
        <div className="login-form-wrapper">
          <div style={{ textAlign: 'center', padding: '40px', background: '#1a1a1a', borderRadius: '8px', border: '1px solid #2a2a2a' }}>
            <div style={{ color: '#fff', fontSize: '18px' }}>Verifying reset token...</div>
          </div>
        </div>
      </div>
    )
  }

  if (tokenValid === false) {
    return (
      <div className="login-container">
        <div className="login-form-wrapper">
          <div style={{ textAlign: 'center', padding: '40px', background: '#1a1a1a', borderRadius: '8px', border: '1px solid #2a2a2a' }}>
            <h2 style={{ color: '#fff', marginBottom: '20px' }}>Invalid Reset Link</h2>
            <p style={{ color: '#888', marginBottom: '30px' }}>
              {error || 'This password reset link is invalid or has expired.'}
            </p>
            <Link to="/login" className="login-button" style={{ display: 'inline-block', textDecoration: 'none' }}>
              Back to Login
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (success) {
    return (
      <div className="login-container">
        <div className="login-form-wrapper">
          <div style={{ textAlign: 'center', padding: '40px', background: '#1a1a1a', borderRadius: '8px', border: '1px solid #2a2a2a' }}>
            <div style={{ color: '#4caf50', fontSize: '48px', marginBottom: '20px' }}>✓</div>
            <h2 style={{ color: '#fff', marginBottom: '20px' }}>Password Reset Successful</h2>
            <p style={{ color: '#888', marginBottom: '30px' }}>
              Your password has been successfully reset. Redirecting to login...
            </p>
            <Link to="/login" className="login-button" style={{ display: 'inline-block', textDecoration: 'none' }}>
              Go to Login
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="login-container">
      <div className="login-form-wrapper">
        <div className="login-header">
          <h2 style={{ color: '#fff', marginBottom: '10px' }}>Reset Your Password</h2>
          <p style={{ color: '#888', marginBottom: '30px' }}>
            Enter your new password below. Make sure it's at least 8 characters long.
          </p>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="password">New Password*</label>
            <div className="password-input-wrapper">
              <input
                type={showPassword ? 'text' : 'password'}
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter new password"
                required
                autoFocus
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

          <div className="form-group">
            <label htmlFor="confirmPassword">Confirm New Password*</label>
            <div className="password-input-wrapper">
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                id="confirmPassword"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                required
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              >
                {showConfirmPassword ? '👁️' : '👁️‍🗨️'}
              </button>
            </div>
          </div>

          {error && (
            <div className="error-message">
              <span>{error}</span>
            </div>
          )}

          <button type="submit" className="login-button" disabled={loading} style={{ width: '100%', marginTop: '20px' }}>
            {loading ? 'Resetting Password...' : 'Reset Password'}
          </button>

          <div style={{ textAlign: 'center', marginTop: '20px' }}>
            <Link to="/login" style={{ color: '#667eea', textDecoration: 'none' }}>
              Back to Login
            </Link>
          </div>
        </form>
      </div>
    </div>
  )
}

