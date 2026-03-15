import { useEffect, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import { API_BASE_URL } from '../config'
import './HoneyTrapMonitor.css'
import { useSidebar } from '../contexts/SidebarContext'

// Shield Icon Component
const ShieldIcon = ({ size = 38 }: { size?: number }) => {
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

interface DeployedTrap {
  id: number
  token: string
  token_name: string
  url_path: string
  is_active: number
  hit_count: number
  last_hit_at: string | null
  created_at: string
  site_key: string
}

interface Site {
  id: number
  site_key: string
  site_name: string
  domain: string | null
}

export default function HoneyTrapMonitor() {
  const [sites, setSites] = useState<Site[]>([])
  const [selectedSiteKey, setSelectedSiteKey] = useState<string | null>(null)
  const [loadingSites, setLoadingSites] = useState(true)
  const [deployedTraps, setDeployedTraps] = useState<DeployedTrap[]>([])
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [newTrapName, setNewTrapName] = useState('')
  const [newTrapPath, setNewTrapPath] = useState('')
  const [creating, setCreating] = useState(false)
  const [dataError, setDataError] = useState<string | null>(null)

  // Fetch sites list
  useEffect(() => {
    const fetchSites = async () => {
      try {
        const token = localStorage.getItem('auth') ? JSON.parse(localStorage.getItem('auth')!).token : null;
        const response = await fetch(`${API_BASE_URL}/sites`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });

        if (response.ok) {
          const data = await response.json();
          setSites(data);
          if (data.length > 0 && !selectedSiteKey) {
            const savedSiteKey = localStorage.getItem('selectedSiteKey');
            if (savedSiteKey && data.find((s: Site) => s.site_key === savedSiteKey)) {
              setSelectedSiteKey(savedSiteKey);
            } else {
              setSelectedSiteKey(data[0].site_key);
            }
          }
        }
      } catch (error) {
        console.error('Error fetching sites:', error);
      } finally {
        setLoadingSites(false);
      }
    };

    fetchSites();
  }, []);

  // Fetch honeytraps when site is selected
  useEffect(() => {
    if (!selectedSiteKey) {
      setDeployedTraps([]);
      setDataError(null);
      return;
    }

    const fetchData = async () => {
      try {
        setDataError(null);
        const token = localStorage.getItem('auth') ? JSON.parse(localStorage.getItem('auth')!).token : null;
        const headers: HeadersInit = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`${API_BASE_URL}/sites/${selectedSiteKey}/honeytokens`, { headers });
        if (res.ok) {
          const data = await res.json();
          setDeployedTraps(data || []);
        } else if (res.status === 404) {
          setDataError('Site not found or you do not have access');
        }
      } catch (error) {
        console.error('Error fetching deployed traps:', error);
        setDataError('Failed to load honeytraps');
      }
    };

    fetchData();
  }, [selectedSiteKey])

  const handleSiteChange = (siteKey: string) => {
    setSelectedSiteKey(siteKey);
    localStorage.setItem('selectedSiteKey', siteKey);
  }

  const handleCreateTrap = async () => {
    if (!newTrapName || !newTrapPath) {
      alert('Please fill in both token name and URL path');
      return;
    }

    setCreating(true);
    try {
      const token = localStorage.getItem('auth') ? JSON.parse(localStorage.getItem('auth')!).token : null;
      const response = await fetch(`${API_BASE_URL}/sites/${selectedSiteKey}/honeytokens`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          token_name: newTrapName,
          url_path: newTrapPath
        })
      });

      if (response.ok) {
        const data = await response.json();
        alert(`Honeytrap created! URL: ${data.honeytoken_url}`);
        setShowCreateModal(false);
        setNewTrapName('');
        setNewTrapPath('');
        // Refresh traps list
        const trapsRes = await fetch(`${API_BASE_URL}/sites/${selectedSiteKey}/honeytokens`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (trapsRes.ok) {
          const trapsData = await trapsRes.json();
          setDeployedTraps(trapsData || []);
        }
      } else {
        const error = await response.json();
        alert(`Error: ${error.error || 'Failed to create honeytrap'}`);
      }
    } catch (error) {
      console.error('Error creating honeytrap:', error);
      alert('Failed to create honeytrap');
    } finally {
      setCreating(false);
    }
  }

  const getStatus = (trap: DeployedTrap) => {
    if (!trap.is_active) return 'Revoked';
    if (trap.hit_count > 0) return 'Triggered';
    return 'Active';
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'Active':
        return '✓'
      case 'Triggered':
        return '✕'
      case 'Revoked':
        return '⚠'
      default:
        return '○'
    }
  }

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return 'N/A';
    const date = new Date(dateStr);
    const istDate = new Date(date.getTime() + (5.5 * 60 * 60 * 1000));
    return istDate.toLocaleString('en-IN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  }

  const { isCollapsed } = useSidebar()

  return (
    <div className="honeytrap-layout">
      <Sidebar />
      <div className={`honeytrap-content ${isCollapsed ? 'sidebar-collapsed' : ''}`}>
        <div className="honeytrap-header">
          <h1>Honey Trap Monitor</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            {loadingSites ? (
              <div style={{ color: '#888', fontSize: '14px' }}>Loading sites...</div>
            ) : sites.length === 0 ? (
              <div style={{ color: '#888', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span>No sites</span>
                <Link to="/sites" style={{ color: '#667eea', textDecoration: 'none', fontWeight: 600 }}>Create Site</Link>
              </div>
            ) : (
              <>
                <select 
                  style={{
                    background: '#1a1a1a',
                    border: '1px solid #2a2a2a',
                    borderRadius: '8px',
                    padding: '10px 16px',
                    color: '#fff',
                    fontSize: '14px',
                    fontWeight: 500,
                    cursor: 'pointer',
                    minWidth: '200px'
                  }}
                  value={selectedSiteKey || ''}
                  onChange={(e) => handleSiteChange(e.target.value)}
                >
                  {sites.map((site) => (
                    <option key={site.id} value={site.site_key}>
                      {site.site_name}
                    </option>
                  ))}
                </select>
                {selectedSiteKey && (
                  <button
                    onClick={() => setShowCreateModal(true)}
                    style={{
                      background: '#667eea',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '8px',
                      padding: '10px 20px',
                      cursor: 'pointer',
                      fontSize: '14px',
                      fontWeight: 500
                    }}
                  >
                    + Create Honeytrap
                  </button>
                )}
              </>
            )}
            <div className="header-icon"><ShieldIcon /></div>
          </div>
        </div>

        {!selectedSiteKey && sites.length > 0 && (
          <div style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '8px', padding: '30px', textAlign: 'center', color: '#b0b0b0', marginBottom: '24px' }}>
            <p style={{ margin: 0, fontSize: '16px' }}>Please select a site to view honeytraps</p>
          </div>
        )}

        {!selectedSiteKey && sites.length === 0 && !loadingSites && (
          <div style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '8px', padding: '30px', textAlign: 'center', color: '#b0b0b0', marginBottom: '24px' }}>
            <p style={{ margin: 0, fontSize: '16px' }}>No sites available. <Link to="/sites" style={{ color: '#667eea', textDecoration: 'none', fontWeight: 600 }}>Create a site</Link> to start monitoring.</p>
          </div>
        )}

        {dataError && (
          <div style={{ background: '#1a1a1a', border: '1px solid #ef4444', borderRadius: '8px', padding: '30px', textAlign: 'center', color: '#ef4444', marginBottom: '24px' }}>
            <p style={{ margin: 0, fontSize: '16px' }}>{dataError}</p>
          </div>
        )}

        {selectedSiteKey && !dataError && (
          <>

        <div className="honeytrap-grid">
          <div className="traps-table-card">
            <div className="table-header">
              <h3>Deployed Traps</h3>
              <button className="more-button">⋯</button>
            </div>
            {deployedTraps.length > 0 ? (
              <table className="traps-table">
                <thead>
                  <tr>
                    <th>
                      <span>Token Name</span>
                      <span className="sort-icon">▼</span>
                    </th>
                    <th>
                      <span>URL Path</span>
                      <span className="sort-icon">▼</span>
                    </th>
                    <th>
                      <span>Status</span>
                      <span className="sort-icon">▼</span>
                    </th>
                    <th>
                      <span>Created On</span>
                      <span className="sort-icon">▼</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {deployedTraps.map((trap) => {
                    return (
                      <tr key={trap.id}>
                        <td>
                          <input type="checkbox" />
                          {trap.token_name}
                        </td>
                        <td>{trap.url_path}</td>
                        <td>{trap.hit_count > 0 ? 'Triggered' : 'Active'}</td>
                        <td>{formatDate(trap.created_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <div className="empty-state">
                <div className="empty-state-icon">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 17.5C12 19.433 10.209 21 8 21C5.79086 21 4 19.433 4 17.5C4 15.567 5.79086 14 8 14C10.209 14 12 15.567 12 17.5ZM12 17.5C12 19.433 13.7909 21 16 21C18.2091 21 20 19.433 20 17.5C20 15.567 18.2091 14 16 14C13.7909 14 12 15.567 12 17.5Z"/>
                    <path d="M8 14C8 12.067 9.79086 10.5 12 10.5C14.2091 10.5 16 12.067 16 14"/>
                    <path d="M12 10.5C12 8.56701 10.2091 7 8 7C5.79086 7 4 8.56701 4 10.5"/>
                    <path d="M16 10.5C16 8.56701 13.7909 7 12 7C10.2091 7 8 8.56701 8 10.5"/>
                    <path d="M12 7C12 5.06701 13.7909 3.5 16 3.5C18.2091 3.5 20 5.06701 20 7"/>
                    <path d="M16 3.5C16 1.56701 13.7909 0 12 0C10.2091 0 8 1.56701 8 3.5"/>
                  </svg>
                </div>
                <h3>No Honey Traps Deployed</h3>
                <p>Deploy your first honey trap to start monitoring. Your deployed traps will appear here once you begin using the service.</p>
              </div>
            )}
          </div>

          <div className="trap-status-card">
            <div className="table-header">
              <h3>Status</h3>
              <button className="more-button">⋯</button>
            </div>
            {deployedTraps.length > 0 ? (
              <table className="status-table">
                <thead>
                  <tr>
                    <th>Triggered On</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {deployedTraps.map((trap) => {
                    const status = getStatus(trap);
                    return (
                      <tr key={trap.id}>
                        <td>{formatDate(trap.last_hit_at)}</td>
                        <td>
                          <span className={`status-badge ${status.toLowerCase()}`}>
                            <span className="status-icon">{getStatusIcon(status)}</span>
                            {status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <div className="empty-state">
                <div className="empty-state-icon">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 17.5C12 19.433 10.209 21 8 21C5.79086 21 4 19.433 4 17.5C4 15.567 5.79086 14 8 14C10.209 14 12 15.567 12 17.5ZM12 17.5C12 19.433 13.7909 21 16 21C18.2091 21 20 19.433 20 17.5C20 15.567 18.2091 14 16 14C13.7909 14 12 15.567 12 17.5Z"/>
                    <path d="M8 14C8 12.067 9.79086 10.5 12 10.5C14.2091 10.5 16 12.067 16 14"/>
                    <path d="M12 10.5C12 8.56701 10.2091 7 8 7C5.79086 7 4 8.56701 4 10.5"/>
                    <path d="M16 10.5C16 8.56701 13.7909 7 12 7C10.2091 7 8 8.56701 8 10.5"/>
                    <path d="M12 7C12 5.06701 13.7909 3.5 16 3.5C18.2091 3.5 20 5.06701 20 7"/>
                    <path d="M16 3.5C16 1.56701 13.7909 0 12 0C10.2091 0 8 1.56701 8 3.5"/>
                  </svg>
                </div>
                <h3>No Status Data</h3>
                <p>Status information will appear here once you deploy honey traps.</p>
              </div>
            )}
          </div>
        </div>
        </>
        )}

        {/* Create Honeytrap Modal */}
        {showCreateModal && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.8)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 1000
          }}>
            <div style={{
              background: '#1a1a1a',
              border: '1px solid #2a2a2a',
              borderRadius: '12px',
              padding: '30px',
              width: '500px',
              maxWidth: '90%'
            }}>
              <h2 style={{ color: '#fff', marginTop: 0 }}>Create Honeytrap</h2>
              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', color: '#b0b0b0', marginBottom: '8px', fontSize: '14px' }}>
                  Token Name
                </label>
                <input
                  type="text"
                  value={newTrapName}
                  onChange={(e) => setNewTrapName(e.target.value)}
                  placeholder="e.g., Admin Login Page"
                  style={{
                    width: '100%',
                    padding: '10px',
                    background: '#0f0f0f',
                    border: '1px solid #2a2a2a',
                    borderRadius: '6px',
                    color: '#fff',
                    fontSize: '14px'
                  }}
                />
              </div>
              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', color: '#b0b0b0', marginBottom: '8px', fontSize: '14px' }}>
                  URL Path
                </label>
                <input
                  type="text"
                  value={newTrapPath}
                  onChange={(e) => setNewTrapPath(e.target.value)}
                  placeholder="e.g., /admin/login"
                  style={{
                    width: '100%',
                    padding: '10px',
                    background: '#0f0f0f',
                    border: '1px solid #2a2a2a',
                    borderRadius: '6px',
                    color: '#fff',
                    fontSize: '14px'
                  }}
                />
                <p style={{ color: '#888', fontSize: '12px', marginTop: '5px' }}>
                  This path will be accessible at: /ht/{selectedSiteKey}/[token]
                </p>
              </div>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button
                  onClick={() => {
                    setShowCreateModal(false);
                    setNewTrapName('');
                    setNewTrapPath('');
                  }}
                  style={{
                    padding: '10px 20px',
                    background: '#2a2a2a',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontSize: '14px'
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateTrap}
                  disabled={creating || !newTrapName || !newTrapPath}
                  style={{
                    padding: '10px 20px',
                    background: creating || !newTrapName || !newTrapPath ? '#2a2a2a' : '#667eea',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: creating || !newTrapName || !newTrapPath ? 'not-allowed' : 'pointer',
                    fontSize: '14px'
                  }}
                >
                  {creating ? 'Creating...' : 'Create'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

