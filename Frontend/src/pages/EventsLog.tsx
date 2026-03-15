import { useEffect, useState, useRef, useMemo } from 'react'
import { Link } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import { API_BASE_URL, API_ENDPOINTS } from '../config'
import './EventsLog.css'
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

// Alert Icons
const CriticalAlertIcon = ({ size = 24 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="12" r="10" fill="#ff4444" stroke="#ffffff" strokeWidth="1.5" />
    <line x1="12" y1="8" x2="12" y2="12" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
    <line x1="12" y1="16" x2="12.01" y2="16" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
  </svg>
)

const WarningAlertIcon = ({ size = 24 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 2L2 22h20L12 2z" fill="#ffaa00" stroke="#ffffff" strokeWidth="1.5" />
    <line x1="12" y1="10" x2="12" y2="14" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
    <line x1="12" y1="18" x2="12.01" y2="18" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
  </svg>
)

const InfoAlertIcon = ({ size = 24 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="12" r="10" fill="#4facfe" stroke="#ffffff" strokeWidth="1.5" />
    <line x1="12" y1="8" x2="12.01" y2="8" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
    <path d="M12 12v4" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
  </svg>
)

interface ThreatSource {
  source: string
  events: number
  riskScore: number
}

interface LiveEvent {
  event: string
  platform: string[]
  timestamp: string
  confidence: number
  action?: string
  ip?: string
  reason?: string
}

interface RecentAlert {
  title: string
  time: string
  type: string
  reason?: string
  ip?: string
}

interface BlockedIP {
  ip: string
  blockedAt: string
  source: string
}

interface Site {
  id: number
  site_key: string
  site_name: string
  domain: string | null
}

export default function EventsLog() {
  const [sites, setSites] = useState<Site[]>([])
  const [selectedSiteKey, setSelectedSiteKey] = useState<string | null>(null)
  const [loadingSites, setLoadingSites] = useState(true)
  const [threatSources, setThreatSources] = useState<ThreatSource[]>([])
  const [liveEvents, setLiveEvents] = useState<LiveEvent[]>([])
  const [recentAlerts, setRecentAlerts] = useState<RecentAlert[]>([])
  const [blockedIPs, setBlockedIPs] = useState<BlockedIP[]>([])
  const [dataError, setDataError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [unblockingIP, setUnblockingIP] = useState<string | null>(null)

  // Filter states
  const [eventTypeFilter, setEventTypeFilter] = useState<string>('All')
  const [confidenceFilter, setConfidenceFilter] = useState<string>('All')
  const [eventSortBy, setEventSortBy] = useState<'timestamp' | 'confidence' | 'event'>('timestamp')
  
  const [threatSortBy, setThreatSortBy] = useState<'events' | 'riskScore' | 'source'>('riskScore')
  const [riskScoreFilter, setRiskScoreFilter] = useState<string>('All')
  
  const [alertTypeFilter, setAlertTypeFilter] = useState<string>('All')
  const { isCollapsed } = useSidebar()
  
  // Filter menu states
  const [threatFiltersExpanded, setThreatFiltersExpanded] = useState(false)
  const [eventFiltersExpanded, setEventFiltersExpanded] = useState(false)
  const [alertFiltersExpanded, setAlertFiltersExpanded] = useState(false)
  
  const threatFilterRef = useRef<HTMLDivElement>(null)
  const eventFilterRef = useRef<HTMLDivElement>(null)
  const alertFilterRef = useRef<HTMLDivElement>(null)

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (threatFilterRef.current && !threatFilterRef.current.contains(event.target as Node)) {
        setThreatFiltersExpanded(false)
      }
      if (eventFilterRef.current && !eventFilterRef.current.contains(event.target as Node)) {
        setEventFiltersExpanded(false)
      }
      if (alertFilterRef.current && !alertFilterRef.current.contains(event.target as Node)) {
        setAlertFiltersExpanded(false)
      }
    }

    if (threatFiltersExpanded || eventFiltersExpanded || alertFiltersExpanded) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [threatFiltersExpanded, eventFiltersExpanded, alertFiltersExpanded])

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
          // Auto-select first site if available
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

  // Fetch events data function
  const fetchData = async () => {
    if (!selectedSiteKey) {
      setThreatSources([]);
      setLiveEvents([]);
      setRecentAlerts([]);
      setBlockedIPs([]);
      setDataError(null);
      return;
    }

    try {
      setDataError(null);
      const token = localStorage.getItem('auth') ? JSON.parse(localStorage.getItem('auth')!).token : null;
      const headers: HeadersInit = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const [threatRes, eventsRes, alertsRes, blockedRes] = await Promise.all([
        fetch(`${API_BASE_URL}${API_ENDPOINTS.TOP_THREAT_SOURCES}?site_key=${selectedSiteKey}`, { headers }),
        fetch(`${API_BASE_URL}${API_ENDPOINTS.LIVE_EVENT_FEED}?site_key=${selectedSiteKey}`, { headers }),
        fetch(`${API_BASE_URL}${API_ENDPOINTS.RECENT_ALERTS}?site_key=${selectedSiteKey}`, { headers }),
        fetch(`${API_BASE_URL}${API_ENDPOINTS.BLOCKED_IPS}?site_key=${selectedSiteKey}`, { headers })
      ]);

      if (threatRes.ok) {
        const data = await threatRes.json();
        setThreatSources(data || []);
      } else if (threatRes.status === 404) {
        setDataError('Site not found or you do not have access');
      }

      if (eventsRes.ok) {
        const data = await eventsRes.json();
        setLiveEvents(data || []);
      }

      if (alertsRes.ok) {
        const data = await alertsRes.json();
        setRecentAlerts(data || []);
      }

      if (blockedRes.ok) {
        const data = await blockedRes.json();
        setBlockedIPs(data || []);
      }
    } catch (error) {
      console.error('Error fetching events data:', error);
      setDataError('Failed to load events data');
    } finally {
      setRefreshing(false);
    }
  };

  // Handle unblock IP
  const handleUnblockIP = async (ipAddress: string) => {
    if (!selectedSiteKey) return;
    
    if (!confirm(`Are you sure you want to unblock IP ${ipAddress}?`)) {
      return;
    }

    try {
      setUnblockingIP(ipAddress);
      const token = localStorage.getItem('auth') ? JSON.parse(localStorage.getItem('auth')!).token : null;
      const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.UNBLOCK_IP}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          site_key: selectedSiteKey,
          ip_address: ipAddress
        })
      });

      if (response.ok) {
        await response.json();
        // Immediately remove IP from blockedIPs state for instant UI update
        setBlockedIPs(prev => prev.filter(b => b.ip !== ipAddress));
        alert(`IP ${ipAddress} has been unblocked successfully.`);
        // Refresh data to ensure everything is in sync
        fetchData();
      } else {
        const errorData = await response.json();
        alert(`Failed to unblock IP: ${errorData.error || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Error unblocking IP:', error);
      alert('Failed to unblock IP. Please try again.');
    } finally {
      setUnblockingIP(null);
    }
  };

  // Fetch events data when site is selected
  useEffect(() => {
    fetchData();
    
    // Refresh every 30 seconds for live updates (reduced frequency)
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, [selectedSiteKey])

  const handleRefresh = () => {
    setRefreshing(true);
    fetchData();
  }

  const handleSiteChange = (siteKey: string) => {
    setSelectedSiteKey(siteKey);
    localStorage.setItem('selectedSiteKey', siteKey);
  }

  // Get unique event types for filters
  // Always include all possible event types, regardless of current data
  const allPossibleEventTypes = ['allow', 'block', 'challenge', 'delay', 'otp']
  const eventTypes = allPossibleEventTypes

  // Filter and sort live events
  const filteredAndSortedEvents = [...liveEvents]
    .filter(event => {
      const eventAction = event.action || event.event.split(' ')[0].toLowerCase();
      if (eventTypeFilter !== 'All' && eventAction !== eventTypeFilter.toLowerCase()) return false
      if (confidenceFilter !== 'All') {
        const conf = event.confidence
        if (confidenceFilter === 'High' && conf < 70) return false
        if (confidenceFilter === 'Medium' && (conf < 30 || conf >= 70)) return false
        if (confidenceFilter === 'Low' && conf >= 30) return false
      }
      return true
    })
    .sort((a, b) => {
      switch (eventSortBy) {
        case 'timestamp':
          return b.timestamp.localeCompare(a.timestamp)
        case 'confidence':
          return b.confidence - a.confidence
        case 'event':
          return a.event.localeCompare(b.event)
        default:
          return 0
      }
    })

  // Filter and sort threat sources
  const filteredAndSortedThreats = [...threatSources]
    .filter(source => {
      if (riskScoreFilter !== 'All') {
        const score = source.riskScore
        if (riskScoreFilter === 'High' && score < 80) return false
        if (riskScoreFilter === 'Medium' && (score < 60 || score >= 80)) return false
        if (riskScoreFilter === 'Low' && score >= 60) return false
      }
      return true
    })
    .sort((a, b) => {
      switch (threatSortBy) {
        case 'events':
          return b.events - a.events
        case 'riskScore':
          return b.riskScore - a.riskScore
        case 'source':
          return a.source.localeCompare(b.source)
        default:
          return 0
      }
    })

  // Filter alerts
  const filteredAlerts = recentAlerts.filter(alert => 
    alertTypeFilter === 'All' || alert.type === alertTypeFilter
  )

  return (
    <div className="events-layout">
      <Sidebar />
      <div className={`events-content ${isCollapsed ? 'sidebar-collapsed' : ''}`}>
        <div className="events-header">
          <h1>Events Log</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            {loadingSites ? (
              <div style={{ color: '#888', fontSize: '14px' }}>Loading sites...</div>
            ) : sites.length === 0 ? (
              <div style={{ color: '#888', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span>No sites</span>
                <Link to="/sites" style={{ color: '#667eea', textDecoration: 'none', fontWeight: 600 }}>Create Site</Link>
              </div>
            ) : (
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
            )}
            <div className="header-icon"><ShieldIcon /></div>
          </div>
        </div>

        {!selectedSiteKey && sites.length > 0 && (
          <div style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '8px', padding: '30px', textAlign: 'center', color: '#b0b0b0', marginBottom: '24px' }}>
            <p style={{ margin: 0, fontSize: '16px' }}>Please select a site to view events</p>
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
            <div className="events-grid">
              <div className="threat-sources-card">
                <div className="card-header">
                  <h3>Top Threat Sources</h3>
              <div className="filter-dropdown-container" ref={threatFilterRef}>
                <button 
                  className="filter-menu-button"
                  onClick={() => setThreatFiltersExpanded(!threatFiltersExpanded)}
                >
                  {threatFiltersExpanded ? '▼ Filters' : '▶ Filters'}
                </button>
                {threatFiltersExpanded && (
                  <div className="filter-dropdown-menu">
                    <div className="filter-category">
                      <div className="filter-category-title">Risk Score</div>
                      <div className="filter-options">
                        <div 
                          className={`filter-option ${riskScoreFilter === 'All' ? 'selected' : ''}`}
                          onClick={() => setRiskScoreFilter('All')}
                        >
                          {riskScoreFilter === 'All' && '✓ '}All Risk Levels
                        </div>
                        <div 
                          className={`filter-option ${riskScoreFilter === 'High' ? 'selected' : ''}`}
                          onClick={() => setRiskScoreFilter('High')}
                        >
                          {riskScoreFilter === 'High' && '✓ '}High (80+)
                        </div>
                        <div 
                          className={`filter-option ${riskScoreFilter === 'Medium' ? 'selected' : ''}`}
                          onClick={() => setRiskScoreFilter('Medium')}
                        >
                          {riskScoreFilter === 'Medium' && '✓ '}Medium (60-79)
                        </div>
                        <div 
                          className={`filter-option ${riskScoreFilter === 'Low' ? 'selected' : ''}`}
                          onClick={() => setRiskScoreFilter('Low')}
                        >
                          {riskScoreFilter === 'Low' && '✓ '}Low (&lt;60)
                        </div>
                      </div>
                    </div>
                    <div className="filter-category">
                      <div className="filter-category-title">Sort By</div>
                      <div className="filter-options">
                        <div 
                          className={`filter-option ${threatSortBy === 'riskScore' ? 'selected' : ''}`}
                          onClick={() => setThreatSortBy('riskScore')}
                        >
                          {threatSortBy === 'riskScore' && '✓ '}Sort by: Risk Score
                        </div>
                        <div 
                          className={`filter-option ${threatSortBy === 'events' ? 'selected' : ''}`}
                          onClick={() => setThreatSortBy('events')}
                        >
                          {threatSortBy === 'events' && '✓ '}Sort by: Events
                        </div>
                        <div 
                          className={`filter-option ${threatSortBy === 'source' ? 'selected' : ''}`}
                          onClick={() => setThreatSortBy('source')}
                        >
                          {threatSortBy === 'source' && '✓ '}Sort by: Source
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
            {filteredAndSortedThreats.length > 0 ? (
              <table className="threat-table">
                <thead>
                  <tr>
                    <th>Source</th>
                    <th>Events</th>
                    <th>Risk Score</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAndSortedThreats.map((source, idx) => (
                    <tr key={idx}>
                      <td>{source.source}</td>
                      <td>{source.events.toLocaleString()}</td>
                      <td>
                        <div className="risk-bar-container">
                          <div 
                            className="risk-bar" 
                            style={{ width: `${source.riskScore}%` }}
                          ></div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="empty-state">
                <div className="empty-state-icon">⚠️</div>
                <h3>No Threat Sources Detected</h3>
                <p>Threat source data will appear here once suspicious activity is detected. Configure your detection rules to start monitoring potential threats.</p>
              </div>
            )}
              </div>

              <div className="live-events-card">
                <div className="card-header">
                  <h3>Live Event Feed</h3>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <button 
                      onClick={handleRefresh}
                      disabled={refreshing}
                      style={{
                        background: refreshing ? '#2a2a2a' : '#667eea',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '6px',
                        padding: '6px 12px',
                        cursor: refreshing ? 'not-allowed' : 'pointer',
                        fontSize: '12px',
                        fontWeight: 500
                      }}
                    >
                      {refreshing ? 'Refreshing...' : '🔄 Refresh'}
                    </button>
                    <div className="filter-dropdown-container" ref={eventFilterRef} style={{ position: 'relative' }}>
                      <button 
                        className="filter-menu-button"
                        onClick={() => setEventFiltersExpanded(!eventFiltersExpanded)}
                      >
                        {eventFiltersExpanded ? '▼ Filters' : '▶ Filters'}
                      </button>
                      {eventFiltersExpanded && (
                        <div className="filter-dropdown-menu">
                          <div className="filter-category">
                            <div className="filter-category-title">Event Type</div>
                            <div className="filter-options">
                              <div 
                                className={`filter-option ${eventTypeFilter === 'All' ? 'selected' : ''}`}
                                onClick={() => setEventTypeFilter('All')}
                              >
                                {eventTypeFilter === 'All' && '✓ '}All Events
                              </div>
                              {eventTypes.map(type => {
                                const displayName = type.charAt(0).toUpperCase() + type.slice(1);
                                return (
                                  <div 
                                    key={type}
                                    className={`filter-option ${eventTypeFilter === type ? 'selected' : ''}`}
                                    onClick={() => setEventTypeFilter(type)}
                                  >
                                    {eventTypeFilter === type && '✓ '}{displayName}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                          <div className="filter-category">
                            <div className="filter-category-title">Confidence</div>
                            <div className="filter-options">
                              <div 
                                className={`filter-option ${confidenceFilter === 'All' ? 'selected' : ''}`}
                                onClick={() => setConfidenceFilter('All')}
                              >
                                {confidenceFilter === 'All' && '✓ '}All Confidence
                              </div>
                              <div 
                                className={`filter-option ${confidenceFilter === 'High' ? 'selected' : ''}`}
                                onClick={() => setConfidenceFilter('High')}
                              >
                                {confidenceFilter === 'High' && '✓ '}High (70%+)
                              </div>
                              <div 
                                className={`filter-option ${confidenceFilter === 'Medium' ? 'selected' : ''}`}
                                onClick={() => setConfidenceFilter('Medium')}
                              >
                                {confidenceFilter === 'Medium' && '✓ '}Medium (30-69%)
                              </div>
                              <div 
                                className={`filter-option ${confidenceFilter === 'Low' ? 'selected' : ''}`}
                                onClick={() => setConfidenceFilter('Low')}
                              >
                                {confidenceFilter === 'Low' && '✓ '}Low (&lt;30%)
                              </div>
                            </div>
                          </div>
                          <div className="filter-category">
                            <div className="filter-category-title">Sort By</div>
                            <div className="filter-options">
                              <div 
                                className={`filter-option ${eventSortBy === 'timestamp' ? 'selected' : ''}`}
                                onClick={() => setEventSortBy('timestamp')}
                              >
                                {eventSortBy === 'timestamp' && '✓ '}Sort by: Timestamp
                              </div>
                              <div 
                                className={`filter-option ${eventSortBy === 'confidence' ? 'selected' : ''}`}
                                onClick={() => setEventSortBy('confidence')}
                              >
                                {eventSortBy === 'confidence' && '✓ '}Sort by: Confidence
                              </div>
                              <div 
                                className={`filter-option ${eventSortBy === 'event' ? 'selected' : ''}`}
                                onClick={() => setEventSortBy('event')}
                              >
                                {eventSortBy === 'event' && '✓ '}Sort by: Event
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
            {filteredAndSortedEvents.length > 0 ? (
              <table className="events-table">
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>Reason</th>
                    <th>Timestamp</th>
                    <th>Confidence</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAndSortedEvents.map((event, idx) => (
                    <tr key={idx}>
                      <td>{event.event}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <span>{event.reason || 'N/A'}</span>
                          {event.action === 'block' && event.ip && blockedIPs.some(b => b.ip === event.ip) && (
                            <button
                              onClick={() => handleUnblockIP(event.ip!)}
                              disabled={unblockingIP === event.ip}
                              style={{
                                background: unblockingIP === event.ip ? '#2a2a2a' : '#28a745',
                                color: '#fff',
                                border: 'none',
                                borderRadius: '4px',
                                padding: '4px 8px',
                                cursor: unblockingIP === event.ip ? 'not-allowed' : 'pointer',
                                fontSize: '11px',
                                fontWeight: 500,
                                whiteSpace: 'nowrap'
                              }}
                              title="Unblock this IP address"
                            >
                              {unblockingIP === event.ip ? 'Unblocking...' : 'Unblock'}
                            </button>
                          )}
                        </div>
                      </td>
                      <td>{event.timestamp}</td>
                      <td>
                        <div className="confidence-container">
                          <span>{event.confidence}%</span>
                          <div className="confidence-bar-container">
                            <div 
                              className="confidence-bar" 
                              style={{ width: `${event.confidence}%` }}
                            ></div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="empty-state">
                <div className="empty-state-icon">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 20V10"></path>
                    <path d="M18 20V4"></path>
                    <path d="M6 20v-4"></path>
                  </svg>
                </div>
                <h3>No Events Yet</h3>
                <p>Event data will appear here once you start monitoring. Deploy honey tokens and configure detection rules to begin tracking security events.</p>
              </div>
            )}
              </div>

              <div className="recent-alerts-card">
                <div className="card-header">
                  <h3>Recent Alerts</h3>
                  <div className="filter-dropdown-container" ref={alertFilterRef}>
                    <button 
                      className="filter-menu-button"
                      onClick={() => setAlertFiltersExpanded(!alertFiltersExpanded)}
                    >
                      {alertFiltersExpanded ? '▼ Filters' : '▶ Filters'}
                    </button>
                    {alertFiltersExpanded && (
                      <div className="filter-dropdown-menu">
                        <div className="filter-category">
                          <div className="filter-category-title">Alert Type</div>
                          <div className="filter-options">
                            <div 
                              className={`filter-option ${alertTypeFilter === 'All' ? 'selected' : ''}`}
                              onClick={() => setAlertTypeFilter('All')}
                            >
                              {alertTypeFilter === 'All' && '✓ '}All Types
                            </div>
                            <div 
                              className={`filter-option ${alertTypeFilter === 'critical' ? 'selected' : ''}`}
                              onClick={() => setAlertTypeFilter('critical')}
                            >
                              {alertTypeFilter === 'critical' && '✓ '}Critical
                            </div>
                            <div 
                              className={`filter-option ${alertTypeFilter === 'warning' ? 'selected' : ''}`}
                              onClick={() => setAlertTypeFilter('warning')}
                            >
                              {alertTypeFilter === 'warning' && '✓ '}Warning
                            </div>
                            <div 
                              className={`filter-option ${alertTypeFilter === 'info' ? 'selected' : ''}`}
                              onClick={() => setAlertTypeFilter('info')}
                            >
                              {alertTypeFilter === 'info' && '✓ '}Info
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              <div className="alerts-list">
                {filteredAlerts.map((alert, idx) => (
                  <div key={idx} className="alert-item" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
                      <div className="alert-icon">
                        {alert.type === 'critical' ? <CriticalAlertIcon /> : alert.type === 'warning' ? <WarningAlertIcon /> : <InfoAlertIcon />}
                      </div>
                      <div className="alert-content">
                        <div className="alert-title">{alert.title}</div>
                        <div className="alert-time">{alert.time}</div>
                      </div>
                    </div>
                    {alert.type === 'critical' && alert.ip && alert.title.includes('blocked') && blockedIPs.some(b => b.ip === alert.ip) && (
                      <button
                        onClick={() => handleUnblockIP(alert.ip!)}
                        disabled={unblockingIP === alert.ip}
                        style={{
                          background: unblockingIP === alert.ip ? '#2a2a2a' : '#28a745',
                          color: '#fff',
                          border: 'none',
                          borderRadius: '4px',
                          padding: '6px 12px',
                          cursor: unblockingIP === alert.ip ? 'not-allowed' : 'pointer',
                          fontSize: '12px',
                          fontWeight: 500,
                          marginLeft: '10px',
                          whiteSpace: 'nowrap'
                        }}
                        title="Unblock this IP address"
                      >
                        {unblockingIP === alert.ip ? 'Unblocking...' : 'Unblock IP'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
              
              {/* Blocked IPs Section */}
              {blockedIPs.length > 0 && (
                <div style={{ marginTop: '20px', padding: '15px', background: '#1a1a1a', borderRadius: '8px', border: '1px solid #2a2a2a' }}>
                  <h4 style={{ margin: '0 0 15px 0', color: '#fff', fontSize: '16px' }}>Currently Blocked IPs</h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {blockedIPs.map((blocked, idx) => (
                      <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px', background: '#2a2a2a', borderRadius: '4px' }}>
                        <div>
                          <span style={{ color: '#fff', fontWeight: 500 }}>{blocked.ip}</span>
                          <span style={{ color: '#888', fontSize: '12px', marginLeft: '10px' }}>
                            Blocked at: {new Date(blocked.blockedAt).toLocaleString('en-GB', {
                              day: '2-digit', month: '2-digit', year: 'numeric',
                              hour: '2-digit', minute: '2-digit', second: '2-digit',
                              hour12: false
                            })}
                          </span>
                        </div>
                        <button
                          onClick={() => handleUnblockIP(blocked.ip)}
                          disabled={unblockingIP === blocked.ip}
                          style={{
                            background: unblockingIP === blocked.ip ? '#2a2a2a' : '#28a745',
                            color: '#fff',
                            border: 'none',
                            borderRadius: '4px',
                            padding: '6px 12px',
                            cursor: unblockingIP === blocked.ip ? 'not-allowed' : 'pointer',
                            fontSize: '12px',
                            fontWeight: 500
                          }}
                        >
                          {unblockingIP === blocked.ip ? 'Unblocking...' : 'Unblock'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
          </>
        )}
      </div>
    </div>
  )
}

