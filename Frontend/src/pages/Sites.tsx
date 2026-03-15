import { useState, useEffect } from 'react'
import { useSidebar } from '../contexts/SidebarContext'
import Sidebar from '../components/Sidebar'
import { API_BASE_URL } from '../config'
import './Sites.css'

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

interface Site {
  id: number
  site_key: string
  site_name: string
  domain: string | null
  created_at: string
  api_key_count: number
}

interface ApiKey {
  id: number
  api_key: string
  name: string
  is_active: number
  created_at: string
  last_used_at: string | null
}

export default function Sites() {
  const { isCollapsed } = useSidebar()
  const [sites, setSites] = useState<Site[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [newSiteName, setNewSiteName] = useState('')
  const [newSiteDomain, setNewSiteDomain] = useState('')
  const [selectedSite, setSelectedSite] = useState<Site | null>(null)
  const [showDetailsModal, setShowDetailsModal] = useState(false)
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([])
  const [loadingKeys, setLoadingKeys] = useState(false)

  useEffect(() => {
    fetchSites()
  }, [])

  const fetchSites = async () => {
    try {
      const token = localStorage.getItem('auth') ? JSON.parse(localStorage.getItem('auth')!).token : null
      const response = await fetch(`${API_BASE_URL}/sites`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.ok) {
        const data = await response.json()
        setSites(data)
      }
    } catch (error) {
      console.error('Error fetching sites:', error)
    } finally {
      setLoading(false)
    }
  }

  const createSite = async () => {
    if (!newSiteName.trim()) {
      alert('Site name is required')
      return
    }

    try {
      const token = localStorage.getItem('auth') ? JSON.parse(localStorage.getItem('auth')!).token : null
      const response = await fetch(`${API_BASE_URL}/sites`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          site_name: newSiteName,
          domain: newSiteDomain || null
        })
      })

      if (response.ok) {
        const data = await response.json()
        alert(`Site created!\n\nSite Key: ${data.site_key}\nAPI Key: ${data.api_key}\nAPI Secret: ${data.api_secret}\n\nSave these credentials securely!`)
        setShowCreateModal(false)
        setNewSiteName('')
        setNewSiteDomain('')
        fetchSites()
      } else {
        const error = await response.json()
        alert(error.error || 'Failed to create site')
      }
    } catch (error) {
      console.error('Error creating site:', error)
      alert('Failed to create site')
    }
  }

  const handleViewDetails = async (site: Site) => {
    setSelectedSite(site)
    setShowDetailsModal(true)
    setLoadingKeys(true)

    try {
      const token = localStorage.getItem('auth') ? JSON.parse(localStorage.getItem('auth')!).token : null
      const response = await fetch(`${API_BASE_URL}/sites/${site.site_key}/api-keys`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.ok) {
        const data = await response.json()
        setApiKeys(data)
      }
    } catch (error) {
      console.error('Error fetching API keys:', error)
    } finally {
      setLoadingKeys(false)
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    alert('Copied to clipboard!')
  }

  const handleDeleteSite = async (site: Site) => {
    if (!confirm(`Are you sure you want to delete "${site.site_name}"? This will permanently delete the site, all API keys, and associated data. This action cannot be undone.`)) {
      return
    }

    try {
      const token = localStorage.getItem('auth') ? JSON.parse(localStorage.getItem('auth')!).token : null
      if (!token) {
        alert('Authentication required. Please log in again.')
        return
      }

      const response = await fetch(`${API_BASE_URL}/sites/${site.site_key}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      })

      const contentType = response.headers.get('content-type')
      
      if (response.ok) {
        // Try to parse JSON response
        if (contentType && contentType.includes('application/json')) {
          const data = await response.json()
          if (data.message) {
            alert(data.message)
          } else {
            alert('Site deleted successfully')
          }
        } else {
          alert('Site deleted successfully')
        }
        fetchSites()
        if (selectedSite?.site_key === site.site_key) {
          setShowDetailsModal(false)
          setSelectedSite(null)
        }
      } else {
        // Handle error response
        let errorMessage = 'Failed to delete site'
        if (contentType && contentType.includes('application/json')) {
          try {
            const error = await response.json()
            errorMessage = error.error || error.message || errorMessage
          } catch (e) {
            // If JSON parsing fails, use status text
            errorMessage = response.statusText || errorMessage
          }
        } else {
          errorMessage = `Error ${response.status}: ${response.statusText}`
        }
        alert(errorMessage)
      }
    } catch (error) {
      console.error('Error deleting site:', error)
      alert('Failed to delete site. Please check your connection and try again.')
    }
  }

  return (
    <div className="sites-layout">
      <Sidebar />
      <div className={`sites-content ${isCollapsed ? 'sidebar-collapsed' : ''}`}>
        <div className="sites-header">
          <h1>Sites</h1>
          <div className="header-actions">
            <button className="create-site-btn" onClick={() => setShowCreateModal(true)}>
              + Create Site
            </button>
            <div className="header-icon"><ShieldIcon /></div>
          </div>
        </div>

        {loading ? (
          <div className="loading">Loading sites...</div>
        ) : sites.length === 0 ? (
          <div className="empty-state">
            <h2>No sites yet</h2>
            <p>Create your first site to start protecting your websites</p>
            <button className="create-site-btn" onClick={() => setShowCreateModal(true)}>
              + Create Site
            </button>
          </div>
        ) : (
          <div className="sites-grid">
            {sites.map((site) => (
              <div key={site.id} className="site-card">
                <div className="site-card-header">
                  <h3>{site.site_name}</h3>
                  <span className="site-status">Active</span>
                </div>
                <div className="site-card-body">
                  <div className="site-info-item">
                    <span className="info-label">Site Key:</span>
                    <span className="info-value">{site.site_key}</span>
                  </div>
                  {site.domain && (
                    <div className="site-info-item">
                      <span className="info-label">Domain:</span>
                      <span className="info-value">{site.domain}</span>
                    </div>
                  )}
                  <div className="site-info-item">
                    <span className="info-label">API Keys:</span>
                    <span className="info-value">{site.api_key_count}</span>
                  </div>
                  <div className="site-info-item">
                  </div>
                  <div className="site-info-item">
                    <span className="info-label">Created:</span>
                    <span className="info-value">
                      {new Date(site.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                <div className="site-card-actions">
                  <button 
                    className="site-action-btn" 
                    onClick={() => handleViewDetails(site)}
                  >
                    View Details
                  </button>
                  <button 
                    className="site-action-btn site-delete-btn" 
                    onClick={() => handleDeleteSite(site)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {showCreateModal && (
          <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2>Create New Site</h2>
                <button className="modal-close" onClick={() => setShowCreateModal(false)}>×</button>
              </div>
              <div className="modal-body">
                <div className="form-group">
                  <label>Site Name *</label>
                  <input
                    type="text"
                    value={newSiteName}
                    onChange={(e) => setNewSiteName(e.target.value)}
                    placeholder="e.g., My Website"
                  />
                </div>
                <div className="form-group">
                  <label>Domain (Optional)</label>
                  <input
                    type="text"
                    value={newSiteDomain}
                    onChange={(e) => setNewSiteDomain(e.target.value)}
                    placeholder="e.g., example.com"
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button className="btn-secondary" onClick={() => setShowCreateModal(false)}>
                  Cancel
                </button>
                <button className="btn-primary" onClick={createSite}>
                  Create Site
                </button>
              </div>
            </div>
          </div>
        )}

        {showDetailsModal && selectedSite && (
          <div className="modal-overlay" onClick={() => setShowDetailsModal(false)}>
            <div className="modal-content modal-large" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2>Site Details: {selectedSite.site_name}</h2>
                <button className="modal-close" onClick={() => setShowDetailsModal(false)}>×</button>
              </div>
              <div className="modal-body">
                <div className="details-section">
                  <h3>Site Information</h3>
                  <div className="detail-item">
                    <span className="detail-label">Site Key:</span>
                    <div className="detail-value-with-copy">
                      <code className="detail-code">{selectedSite.site_key}</code>
                      <button 
                        className="copy-btn" 
                        onClick={() => copyToClipboard(selectedSite.site_key)}
                        title="Copy to clipboard"
                      >
                        📋
                      </button>
                    </div>
                  </div>
                  {selectedSite.domain && (
                    <div className="detail-item">
                      <span className="detail-label">Domain:</span>
                      <span className="detail-value">{selectedSite.domain}</span>
                    </div>
                  )}
                  <div className="detail-item">
                    <span className="detail-label">Created:</span>
                    <span className="detail-value">
                      {new Date(selectedSite.created_at).toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="details-section">
                  <h3>API Keys ({apiKeys.length})</h3>
                  {loadingKeys ? (
                    <div className="loading">Loading API keys...</div>
                  ) : apiKeys.length === 0 ? (
                    <p className="no-data">No API keys found</p>
                  ) : (
                    <div className="api-keys-list">
                      {apiKeys.map((key) => (
                        <div key={key.id} className="api-key-item">
                          <div className="api-key-info">
                            <div className="api-key-name">{key.name || 'Unnamed Key'}</div>
                            <code className="api-key-value">{key.api_key}</code>
                            <div className="api-key-meta">
                              <span className={`api-key-status ${key.is_active === 1 ? 'active' : 'inactive'}`}>
                                {key.is_active === 1 ? 'Active' : 'Inactive'}
                              </span>
                              {key.last_used_at && (
                                <span className="api-key-date">
                                  Last used: {new Date(key.last_used_at).toLocaleDateString()}
                                </span>
                              )}
                            </div>
                          </div>
                          <button 
                            className="copy-btn" 
                            onClick={() => copyToClipboard(key.api_key)}
                            title="Copy API key"
                          >
                            📋
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="details-section">
                  <h3>Integration Instructions</h3>
                  <div className="integration-instructions">
                    <p>Add this snippet to your website HTML:</p>
                    <div className="code-block">
                      <code>
                        {`<script 
  src="https://your-api-domain.com/invisigate-snippet.js" 
  data-site-key="${selectedSite.site_key}"
  async>
</script>`}
                      </code>
                      <button 
                        className="copy-btn" 
                        onClick={() => copyToClipboard(`<script 
  src="https://your-api-domain.com/invisigate-snippet.js" 
  data-site-key="${selectedSite.site_key}"
  async>
</script>`)}
                        title="Copy snippet"
                      >
                        📋
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button className="btn-primary" onClick={() => setShowDetailsModal(false)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

