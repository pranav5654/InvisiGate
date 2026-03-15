import { Link, useLocation } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useSidebar } from '../contexts/SidebarContext'
import { API_BASE_URL, API_ENDPOINTS } from '../config'
import './Sidebar.css'

// SVG Icons
const HomeIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <polyline points="9 22 9 12 15 12 15 22" />
  </svg>
)

const ChartIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="18" y1="20" x2="18" y2="10" />
    <line x1="12" y1="20" x2="12" y2="4" />
    <line x1="6" y1="20" x2="6" y2="14" />
  </svg>
)

const SettingsIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="12" r="3" />
    <path d="M12 1v6m0 6v6M5.64 5.64l4.24 4.24m4.24 4.24l4.24 4.24M1 12h6m6 0h6M5.64 18.36l4.24-4.24m4.24-4.24l4.24-4.24" />
  </svg>
)

const HelpIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="12" r="10" />
    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
    <line x1="12" y1="17" x2="12.01" y2="17" />
  </svg>
)

const LogoutIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
)

export default function Sidebar() {
  const location = useLocation()
  const { user, logout } = useAuth()
  const { isCollapsed, toggleSidebar } = useSidebar()
  const [avatar, setAvatar] = useState<string | null>(null)
  const [avatarType, setAvatarType] = useState<'default' | 'custom' | null>(null)
  const [userRole, setUserRole] = useState<string | null>(null)

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = localStorage.getItem('auth') ? JSON.parse(localStorage.getItem('auth')!).token : null;
        if (!token) return;
        
        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.USER_PROFILE}`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        
        if (response.ok) {
          const data = await response.json();
          if (data.avatar) {
            setAvatar(data.avatar);
            setAvatarType(data.avatarType || 'default');
          }
          if (data.role) {
            setUserRole(data.role);
          }
        }
      } catch (error) {
        console.error('Error fetching profile:', error);
      }
    };

    fetchProfile();
  }, []);

  const isActive = (path: string) => location.pathname === path

  return (
    <>
      {isCollapsed && (
        <button 
          className="sidebar-toggle-collapsed"
          onClick={toggleSidebar} 
          title="Expand sidebar"
        >
          →
        </button>
      )}
      <div className={`sidebar ${isCollapsed ? 'collapsed' : ''}`}>
        {!isCollapsed && (
          <button 
            className="sidebar-toggle"
            onClick={toggleSidebar} 
            title="Collapse sidebar"
          >
            ←
          </button>
        )}
        <div className="sidebar-profile">
        <div className="sidebar-avatar">
          <div 
            className="avatar-circle"
            style={avatar && avatarType === 'custom' ? {
              background: `url(${avatar})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center'
            } : {}}
          >
            {(!avatar || avatarType !== 'custom') && (
              <span className="avatar-initial">{user?.name?.charAt(0) || 'U'}</span>
            )}
          </div>
        </div>
        <div className="sidebar-profile-info">
          <div className="sidebar-name">{user?.name || 'User'}</div>
          {userRole && <div className="sidebar-role">{userRole}</div>}
        </div>
      </div>

      <div className="sidebar-divider"></div>

      <div className="sidebar-section">
        <div className="sidebar-section-title">NAVIGATION</div>
        <Link to="/" className={`sidebar-link ${isActive('/') ? 'active' : ''}`}>
          <span className="sidebar-icon"><HomeIcon /></span>
          <span className="sidebar-link-text">Dashboard</span>
        </Link>
        <Link to="/sites" className={`sidebar-link ${isActive('/sites') ? 'active' : ''}`}>
          <span className="sidebar-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="9" y1="3" x2="9" y2="21"/></svg></span>
          <span className="sidebar-link-text">Sites</span>
        </Link>
        <Link to="/events" className={`sidebar-link ${isActive('/events') ? 'active' : ''}`}>
          <span className="sidebar-icon"><ChartIcon /></span>
          <span className="sidebar-link-text">Events Logs</span>
        </Link>
      </div>

      <div className="sidebar-divider"></div>

      <div className="sidebar-section">
        <div className="sidebar-section-title">SETTINGS</div>
        <Link to="/settings" className={`sidebar-link ${isActive('/settings') ? 'active' : ''}`}>
          <span className="sidebar-icon"><SettingsIcon /></span>
          <span className="sidebar-link-text">Profile</span>
        </Link>
      </div>

      <div className="sidebar-utilities">
        <Link to="/help" className={`sidebar-link ${isActive('/help') ? 'active' : ''}`}>
          <span className="sidebar-icon"><HelpIcon /></span>
          <span className="sidebar-link-text">Help</span>
        </Link>
        <div className="sidebar-link" onClick={logout}>
          <span className="sidebar-icon"><LogoutIcon /></span>
          <span className="sidebar-link-text">Logout Account</span>
        </div>
      </div>
    </div>
    </>
  )
}

