import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { API_BASE_URL, API_ENDPOINTS } from '../config'
import './Onboarding.css'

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

export default function Onboarding() {
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [formData, setFormData] = useState({
    role: '',
    education: '',
    organization: '',
    specialization: '',
    workHistory: '',
    languages: ''
  })
  const [loading, setLoading] = useState(false)

  const handleChange = (field: string, value: string) => {
    setFormData({ ...formData, [field]: value })
  }

  const handleNext = () => {
    if (step < 3) {
      setStep(step + 1)
    }
  }

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1)
    }
  }

  const handleSubmit = async () => {
    setLoading(true)
    try {
      const token = localStorage.getItem('auth') ? JSON.parse(localStorage.getItem('auth')!).token : null;
      
      // Map frontend field names to backend field names
      const updateData: any = {}
      if (formData.role) updateData.role = formData.role
      if (formData.education) updateData.education = formData.education
      if (formData.organization) updateData.organization = formData.organization
      if (formData.specialization) updateData.specialization = formData.specialization
      if (formData.workHistory) updateData.work_history = formData.workHistory
      if (formData.languages) updateData.languages = formData.languages

      await fetch(`${API_BASE_URL}${API_ENDPOINTS.UPDATE_PROFILE}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(updateData)
      })

      // Navigate to dashboard
      navigate('/')
    } catch (error) {
      console.error('Error saving profile:', error)
      alert('Error saving profile. You can update it later in Settings.')
      navigate('/')
    } finally {
      setLoading(false)
    }
  }

  const handleSkip = () => {
    navigate('/')
  }

  return (
    <div className="onboarding-container">
      <div className="onboarding-wrapper">
        <div className="onboarding-header">
          <div className="onboarding-logo">
            <span className="logo-icon"><ShieldIcon /></span>
            <h1>InvisiGate</h1>
          </div>
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${(step / 3) * 100}%` }}></div>
          </div>
          <p className="step-indicator">Step {step} of 3</p>
        </div>

        <div className="onboarding-content">
          {step === 1 && (
            <div className="onboarding-step">
              <h2>Tell us about yourself</h2>
              <p className="step-description">Help us personalize your experience</p>
              
              <div className="form-group">
                <label htmlFor="role">Role / Job Title</label>
                <input
                  type="text"
                  id="role"
                  value={formData.role}
                  onChange={(e) => handleChange('role', e.target.value)}
                  placeholder="e.g., Security Analyst, DevOps Engineer"
                />
              </div>

              <div className="form-group">
                <label htmlFor="education">Education</label>
                <input
                  type="text"
                  id="education"
                  value={formData.education}
                  onChange={(e) => handleChange('education', e.target.value)}
                  placeholder="e.g., Stanford University"
                />
              </div>

              <div className="form-group">
                <label htmlFor="organization">Organization</label>
                <input
                  type="text"
                  id="organization"
                  value={formData.organization}
                  onChange={(e) => handleChange('organization', e.target.value)}
                  placeholder="e.g., CyberSecure Labs"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="onboarding-step">
              <h2>Professional Details</h2>
              <p className="step-description">Share your expertise and background</p>
              
              <div className="form-group">
                <label htmlFor="specialization">Specialization</label>
                <input
                  type="text"
                  id="specialization"
                  value={formData.specialization}
                  onChange={(e) => handleChange('specialization', e.target.value)}
                  placeholder="e.g., Threat Detection & Response"
                />
              </div>

              <div className="form-group">
                <label htmlFor="workHistory">Work History</label>
                <input
                  type="text"
                  id="workHistory"
                  value={formData.workHistory}
                  onChange={(e) => handleChange('workHistory', e.target.value)}
                  placeholder="e.g., Cloudflare, Microsoft"
                />
              </div>

              <div className="form-group">
                <label htmlFor="languages">Languages & Technologies</label>
                <input
                  type="text"
                  id="languages"
                  value={formData.languages}
                  onChange={(e) => handleChange('languages', e.target.value)}
                  placeholder="e.g., Python, Go, SQL, Splunk Query"
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="onboarding-step">
              <h2>You're all set!</h2>
              <p className="step-description">Review your information and complete your profile</p>
              
              <div className="review-section">
                <div className="review-item">
                  <span className="review-label">Role:</span>
                  <span className="review-value">{formData.role || 'Not provided'}</span>
                </div>
                <div className="review-item">
                  <span className="review-label">Education:</span>
                  <span className="review-value">{formData.education || 'Not provided'}</span>
                </div>
                <div className="review-item">
                  <span className="review-label">Organization:</span>
                  <span className="review-value">{formData.organization || 'Not provided'}</span>
                </div>
                <div className="review-item">
                  <span className="review-label">Specialization:</span>
                  <span className="review-value">{formData.specialization || 'Not provided'}</span>
                </div>
                <div className="review-item">
                  <span className="review-label">Work History:</span>
                  <span className="review-value">{formData.workHistory || 'Not provided'}</span>
                </div>
                <div className="review-item">
                  <span className="review-label">Languages:</span>
                  <span className="review-value">{formData.languages || 'Not provided'}</span>
                </div>
              </div>

              <p className="review-note">You can update this information anytime in Settings.</p>
            </div>
          )}
        </div>

        <div className="onboarding-footer">
          <div className="button-group">
            {step > 1 && (
              <button className="btn-secondary" onClick={handleBack}>
                Back
              </button>
            )}
            {step < 3 ? (
              <button className="btn-primary" onClick={handleNext}>
                Next
              </button>
            ) : (
              <button className="btn-primary" onClick={handleSubmit} disabled={loading}>
                {loading ? 'Saving...' : 'Complete Setup'}
              </button>
            )}
          </div>
          <button className="btn-skip" onClick={handleSkip}>
            Skip for now
          </button>
        </div>
      </div>
    </div>
  )
}

