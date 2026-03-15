import { useState, useEffect, useMemo } from 'react'
import Sidebar from '../components/Sidebar'
import { API_BASE_URL, API_ENDPOINTS } from '../config'
import './Settings.css'
import { useAuth } from '../contexts/AuthContext'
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

// Edit Icon Component
const EditIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
  </svg>
)

export default function Settings() {
  const { user } = useAuth()
  const [profile, setProfile] = useState<any>(null)
  const [showAvatarModal, setShowAvatarModal] = useState(false)
  const [selectedAvatar, setSelectedAvatar] = useState<string | null>(null)
  const [avatarType, setAvatarType] = useState<'default' | 'custom' | null>(null)
  
  // Edit states for each field
  const [editingField, setEditingField] = useState<string | null>(null)
  const [editValues, setEditValues] = useState<{ [key: string]: string }>({})

  useEffect(() => {
    const fetchData = async () => {
      try {
        const token = localStorage.getItem('auth') ? JSON.parse(localStorage.getItem('auth')!).token : null;
        const headers: HeadersInit = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const profileRes = await fetch(`${API_BASE_URL}${API_ENDPOINTS.USER_PROFILE}`, { headers });

        if (profileRes.ok) {
          const data = await profileRes.json();
          setProfile(data);
          if (data.avatar) {
            setSelectedAvatar(data.avatar);
            setAvatarType(data.avatarType || 'default');
          }
        }
      } catch (error) {
        console.error('Error fetching settings data:', error);
      }
    };

    fetchData();
  }, [])

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) { // 5MB limit
        alert('File size must be less than 5MB');
        return;
      }
      if (!file.type.startsWith('image/')) {
        alert('Please upload an image file');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        setSelectedAvatar(result);
        setAvatarType('custom');
        saveAvatar(result, 'custom');
        setShowAvatarModal(false);
      };
      reader.readAsDataURL(file);
    }
  }

  const saveAvatar = async (avatar: string, type: 'default' | 'custom') => {
    try {
      const token = localStorage.getItem('auth') ? JSON.parse(localStorage.getItem('auth')!).token : null;
      await fetch(`${API_BASE_URL}${API_ENDPOINTS.UPDATE_PROFILE}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ avatar, avatarType: type })
      });
    } catch (error) {
      console.error('Error saving avatar:', error);
    }
  }

  const startEditing = (field: string) => {
    setEditingField(field);
    setEditValues({ [field]: profile?.[field] || '' });
  }

  const cancelEditing = () => {
    setEditingField(null);
    setEditValues({});
  }

  const saveField = async (field: string) => {
    try {
      const token = localStorage.getItem('auth') ? JSON.parse(localStorage.getItem('auth')!).token : null;
      const value = editValues[field] || '';
      
      // Map frontend field names to backend field names
      const fieldMap: { [key: string]: string } = {
        'role': 'role',
        'education': 'education',
        'organization': 'organization',
        'specialization': 'specialization',
        'workHistory': 'work_history',
        'languages': 'languages'
      };
      
      const backendField = fieldMap[field] || field;
      
      await fetch(`${API_BASE_URL}${API_ENDPOINTS.UPDATE_PROFILE}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ [backendField]: value })
      });
      
      // Update local profile state
      setProfile({ ...profile, [field]: value });
      setEditingField(null);
      setEditValues({});
      
      // Refresh profile data
      const profileRes = await fetch(`${API_BASE_URL}${API_ENDPOINTS.USER_PROFILE}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (profileRes.ok) {
        const data = await profileRes.json();
        setProfile(data);
      }
    } catch (error) {
      console.error('Error saving field:', error);
    }
  }

  const { isCollapsed } = useSidebar()

  return (
    <div className="settings-layout">
      <Sidebar />
      <div className={`settings-content ${isCollapsed ? 'sidebar-collapsed' : ''}`}>
        <div className="settings-header">
          <h1>Profile</h1>
          <div className="header-icon"><ShieldIcon /></div>
        </div>

        <div className="settings-grid">
          <div className="profile-card">
            <div className="profile-background"></div>
            <div className="profile-avatar">
              <div 
                className="avatar-circle-large"
                style={selectedAvatar && avatarType === 'custom' ? {
                  background: `url(${selectedAvatar})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center'
                } : {}}
              >
                {(!selectedAvatar || avatarType !== 'custom') && (
                  <div className="avatar-initial">{user?.name?.charAt(0) || 'U'}</div>
                )}
              </div>
              <div className="avatar-edit-overlay" onClick={() => setShowAvatarModal(true)}>
                <svg className="edit-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
                <span className="edit-text">Edit</span>
              </div>
            </div>
            <div className="profile-info">
              <h2>{profile?.name || user?.name || 'User'}</h2>
              <div className="profile-role-edit">
                {editingField === 'role' ? (
                  <div className="edit-field-container">
                    <input
                      type="text"
                      value={editValues.role || ''}
                      onChange={(e) => setEditValues({ ...editValues, role: e.target.value })}
                      className="edit-input"
                      placeholder="Enter your role"
                      autoFocus
                    />
                    <button className="edit-save-btn" onClick={() => saveField('role')}>Save</button>
                    <button className="edit-cancel-btn" onClick={cancelEditing}>Cancel</button>
                  </div>
                ) : (
                  <div className="profile-role-display">
                    <p>{profile?.role || ''}</p>
                    <button className="field-edit-btn" onClick={() => startEditing('role')} title="Edit role">
                      <EditIcon />
                    </button>
                  </div>
                )}
              </div>
            </div>
            {profile?.stats && (profile.stats.investigations > 0 || profile.stats.alertsReviewed > 0 || profile.stats.falsePositives > 0) && (
              <div className="profile-stats">
                <div className="profile-stat">
                  <div className="stat-number">{profile.stats.investigations || 0}</div>
                  <div className="stat-label">Investigations</div>
                </div>
                <div className="profile-stat">
                  <div className="stat-number">{profile.stats.alertsReviewed ? (profile.stats.alertsReviewed >= 1000 ? `${(profile.stats.alertsReviewed / 1000).toFixed(1)}k` : profile.stats.alertsReviewed) : 0}</div>
                  <div className="stat-label">Alerts Reviewed</div>
                </div>
                <div className="profile-stat">
                  <div className="stat-number">{profile.stats.falsePositives || 0}</div>
                  <div className="stat-label">False Positives</div>
                </div>
              </div>
            )}
            <div className="profile-divider"></div>
            <div className="general-info-section">
              <h3>General Information</h3>
              <div className="info-grid">
                <div className="info-item">
                  <div className="info-label">Education</div>
                  {editingField === 'education' ? (
                    <div className="edit-field-container">
                      <input
                        type="text"
                        value={editValues.education || ''}
                        onChange={(e) => setEditValues({ ...editValues, education: e.target.value })}
                        className="edit-input"
                        placeholder="Enter your education"
                        autoFocus
                      />
                      <button className="edit-save-btn" onClick={() => saveField('education')}>Save</button>
                      <button className="edit-cancel-btn" onClick={cancelEditing}>Cancel</button>
                    </div>
                  ) : (
                    <div className="info-value-container">
                      <div className="info-value">{profile?.education || ''}</div>
                      <button className="field-edit-btn" onClick={() => startEditing('education')} title="Edit education">
                        <EditIcon />
                      </button>
                    </div>
                  )}
                </div>
                <div className="info-item">
                  <div className="info-label">Organization</div>
                  {editingField === 'organization' ? (
                    <div className="edit-field-container">
                      <input
                        type="text"
                        value={editValues.organization || ''}
                        onChange={(e) => setEditValues({ ...editValues, organization: e.target.value })}
                        className="edit-input"
                        placeholder="Enter your organization"
                        autoFocus
                      />
                      <button className="edit-save-btn" onClick={() => saveField('organization')}>Save</button>
                      <button className="edit-cancel-btn" onClick={cancelEditing}>Cancel</button>
                    </div>
                  ) : (
                    <div className="info-value-container">
                      <div className="info-value">{profile?.organization || ''}</div>
                      <button className="field-edit-btn" onClick={() => startEditing('organization')} title="Edit organization">
                        <EditIcon />
                      </button>
                    </div>
                  )}
                </div>
                <div className="info-item">
                  <div className="info-label">Specialization</div>
                  {editingField === 'specialization' ? (
                    <div className="edit-field-container">
                      <input
                        type="text"
                        value={editValues.specialization || ''}
                        onChange={(e) => setEditValues({ ...editValues, specialization: e.target.value })}
                        className="edit-input"
                        placeholder="Enter your specialization"
                        autoFocus
                      />
                      <button className="edit-save-btn" onClick={() => saveField('specialization')}>Save</button>
                      <button className="edit-cancel-btn" onClick={cancelEditing}>Cancel</button>
                    </div>
                  ) : (
                    <div className="info-value-container">
                      <div className="info-value">{profile?.specialization || ''}</div>
                      <button className="field-edit-btn" onClick={() => startEditing('specialization')} title="Edit specialization">
                        <EditIcon />
                      </button>
                    </div>
                  )}
                </div>
                <div className="info-item">
                  <div className="info-label">Work History</div>
                  {editingField === 'workHistory' ? (
                    <div className="edit-field-container">
                      <input
                        type="text"
                        value={editValues.workHistory || ''}
                        onChange={(e) => setEditValues({ ...editValues, workHistory: e.target.value })}
                        className="edit-input"
                        placeholder="Enter your work history"
                        autoFocus
                      />
                      <button className="edit-save-btn" onClick={() => saveField('workHistory')}>Save</button>
                      <button className="edit-cancel-btn" onClick={cancelEditing}>Cancel</button>
                    </div>
                  ) : (
                    <div className="info-value-container">
                      <div className="info-value">{profile?.workHistory || ''}</div>
                      <button className="field-edit-btn" onClick={() => startEditing('workHistory')} title="Edit work history">
                        <EditIcon />
                      </button>
                    </div>
                  )}
                </div>
                <div className="info-item">
                  <div className="info-label">Languages</div>
                  {editingField === 'languages' ? (
                    <div className="edit-field-container">
                      <input
                        type="text"
                        value={editValues.languages || ''}
                        onChange={(e) => setEditValues({ ...editValues, languages: e.target.value })}
                        className="edit-input"
                        placeholder="Enter languages (e.g., Python, Go, SQL)"
                        autoFocus
                      />
                      <button className="edit-save-btn" onClick={() => saveField('languages')}>Save</button>
                      <button className="edit-cancel-btn" onClick={cancelEditing}>Cancel</button>
                    </div>
                  ) : (
                    <div className="info-value-container">
                      <div className="info-value">{profile?.languages || ''}</div>
                      <button className="field-edit-btn" onClick={() => startEditing('languages')} title="Edit languages">
                        <EditIcon />
                      </button>
                    </div>
                  )}
                </div>
                <div className="info-item">
                  <div className="info-label">Joined On</div>
                  <div className="info-value">{profile?.joinedOn || new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showAvatarModal && (
        <div className="avatar-modal-overlay" onClick={() => setShowAvatarModal(false)}>
          <div className="avatar-modal" onClick={(e) => e.stopPropagation()}>
            <div className="avatar-modal-header">
              <h3>Change Profile Picture</h3>
              <button className="modal-close" onClick={() => setShowAvatarModal(false)}>×</button>
            </div>
            <div className="avatar-modal-content">
              <div className="avatar-upload-section">
                <h4>Upload Your Picture</h4>
                <label className="upload-button">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    style={{ display: 'none' }}
                  />
                  Choose File
                </label>
                <p className="upload-hint">JPG, PNG or GIF. Max size 5MB</p>
                <p className="upload-hint" style={{ marginTop: '8px', fontSize: '11px', color: '#666' }}>
                  If no picture is uploaded, your initial will be used as default
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

