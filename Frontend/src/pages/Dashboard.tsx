import { useEffect, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import { API_BASE_URL, API_ENDPOINTS } from '../config'
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import './Dashboard.css'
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

// Search/Magnifying Glass Icon
const SearchIcon = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.35-4.35" />
  </svg>
)

// Cloud Icon
const CloudIcon = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
  </svg>
)

// Calendar Icon
const CalendarIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
)

interface DashboardStats {
  totalBotsDetected: number
  suspiciousRequests: number
  botsBlocked: number
}

interface BotActivity {
  day: string
  value: number
}

interface DailyRequest {
  day: string
  requests: number
}


interface Site {
  id: number
  site_key: string
  site_name: string
  domain: string | null
}

export default function Dashboard() {
  const { isCollapsed } = useSidebar()
  const [sites, setSites] = useState<Site[]>([])
  const [selectedSiteKey, setSelectedSiteKey] = useState<string | null>(null)
  const [loadingSites, setLoadingSites] = useState(true)
  const [stats, setStats] = useState<DashboardStats>({
    totalBotsDetected: 0,
    suspiciousRequests: 0,
    botsBlocked: 0
  })

  const [botActivity, setBotActivity] = useState<BotActivity[]>([])
  const [dailyRequests, setDailyRequests] = useState<DailyRequest[]>([])
  const [tasks, setTasks] = useState<{ id: number; text: string; completed: boolean }[]>([])
  const [dataError, setDataError] = useState<string | null>(null)
  

  const [newTaskText, setNewTaskText] = useState('')
  const [showAddTask, setShowAddTask] = useState(false)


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

  // Fetch dashboard data when site is selected
  useEffect(() => {
    if (!selectedSiteKey) {
      setStats({ totalBotsDetected: 0, suspiciousRequests: 0, botsBlocked: 0 });
      setBotActivity([]);
      setDailyRequests([]);
      setDataError(null);
      return;
    }

    const fetchData = async () => {
      try {
        setDataError(null);
        const token = localStorage.getItem('auth') ? JSON.parse(localStorage.getItem('auth')!).token : null;
        const headers: HeadersInit = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        // Fetch stats for selected site
        const statsRes = await fetch(`${API_BASE_URL}${API_ENDPOINTS.DASHBOARD_STATS}?site_key=${selectedSiteKey}`, { headers });
        if (statsRes.ok) {
          const statsData = await statsRes.json();
          setStats({
            totalBotsDetected: statsData.totalBotsDetected || 0,
            suspiciousRequests: statsData.suspiciousRequests || 0,
            botsBlocked: statsData.botsBlocked || 0
          });
        } else if (statsRes.status === 404) {
          setDataError('Site not found or you do not have access');
        }

        // Fetch bot activity (monthly) for selected site
        const botActivityRes = await fetch(`${API_BASE_URL}/dashboard/bot-activity?site_key=${selectedSiteKey}`, { headers });
        if (botActivityRes.ok) {
          const botActivityData = await botActivityRes.json();
          setBotActivity(botActivityData);
        }

        // Fetch daily requests (weekly) for selected site
        const dailyRequestsRes = await fetch(`${API_BASE_URL}/dashboard/daily-requests?site_key=${selectedSiteKey}`, { headers });
        if (dailyRequestsRes.ok) {
          const dailyRequestsData = await dailyRequestsRes.json();
          setDailyRequests(dailyRequestsData);
        }

        // Fetch tasks (user-level, not site-specific)
        const tasksRes = await fetch(`${API_BASE_URL}/dashboard/tasks`, { headers });
        if (tasksRes.ok) {
          const tasksData = await tasksRes.json();
          setTasks(tasksData);
        }
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
        setDataError('Failed to load dashboard data');
      }
    };

    fetchData();
  }, [selectedSiteKey])

  const toggleTask = async (id: number) => {
    const task = tasks.find(t => t.id === id);
    if (!task) return;

    const newCompleted = !task.completed;
    setTasks(tasks.map(t => t.id === id ? { ...t, completed: newCompleted } : t));

    try {
      const token = localStorage.getItem('auth') ? JSON.parse(localStorage.getItem('auth')!).token : null;
      await fetch(`${API_BASE_URL}/dashboard/tasks/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ completed: newCompleted })
      });
    } catch (error) {
      console.error('Error updating task:', error);
      // Revert on error
      setTasks(tasks.map(t => t.id === id ? { ...t, completed: !newCompleted } : t));
    }
  }

  const deleteTask = async (id: number) => {
    try {
      const token = localStorage.getItem('auth') ? JSON.parse(localStorage.getItem('auth')!).token : null;
      const res = await fetch(`${API_BASE_URL}/dashboard/tasks/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (res.ok) {
        setTasks(tasks.filter(t => t.id !== id));
      }
    } catch (error) {
      console.error('Error deleting task:', error);
    }
  }

  const addTask = async () => {
    if (!newTaskText.trim()) return;

    try {
      const token = localStorage.getItem('auth') ? JSON.parse(localStorage.getItem('auth')!).token : null;
      const res = await fetch(`${API_BASE_URL}/dashboard/tasks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ text: newTaskText })
      });

      if (res.ok) {
        const newTask = await res.json();
        setTasks([...tasks, newTask]);
        setNewTaskText('');
        setShowAddTask(false);
      }
    } catch (error) {
      console.error('Error adding task:', error);
    }
  }

  const handleSiteChange = (siteKey: string) => {
    setSelectedSiteKey(siteKey);
    localStorage.setItem('selectedSiteKey', siteKey);
  }

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <div className={`dashboard-content ${isCollapsed ? 'sidebar-collapsed' : ''}`}>
        <div className="dashboard-header">
          <h1>Dashboard</h1>
          <div className="header-right">
            {loadingSites ? (
              <div className="site-selector-loading">Loading sites...</div>
            ) : sites.length === 0 ? (
              <div className="site-selector-empty">
                <span>No sites</span>
                <Link to="/sites" className="create-site-link">Create Site</Link>
              </div>
            ) : (
              <select 
                className="site-selector"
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
          <div className="dashboard-message">
            <p>Please select a site to view dashboard data</p>
          </div>
        )}

        {!selectedSiteKey && sites.length === 0 && !loadingSites && (
          <div className="dashboard-message">
            <p>No sites available. <Link to="/sites">Create a site</Link> to start monitoring.</p>
          </div>
        )}

        {dataError && (
          <div className="dashboard-error">
            <p>{dataError}</p>
          </div>
        )}

        {selectedSiteKey && !dataError && (
          <>
        <div className="dashboard-stats">
          <div className="stat-card">
            <div className="stat-icon"><SearchIcon /></div>
            <div className="stat-info">
              <div className="stat-label">Total Bots Detected</div>
              <div className="stat-value">{stats.totalBotsDetected}</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon"><CloudIcon /></div>
            <div className="stat-info">
              <div className="stat-label">Suspicious Requests</div>
              <div className="stat-value">{stats.suspiciousRequests.toLocaleString()}</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon"><ShieldIcon size={28} /></div>
            <div className="stat-info">
              <div className="stat-label">Bots Blocked</div>
              <div className="stat-value">{stats.botsBlocked}</div>
            </div>
          </div>
        </div>

        <div className="dashboard-charts">
          <div className="chart-card">
            <div className="chart-header">
              <div className="chart-title-section">
                <span className="chart-icon"><CalendarIcon /></span>
                <h3>Bot Activity (Current Month)</h3>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={botActivity}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
                <XAxis dataKey="day" stroke="#888" />
                <YAxis stroke="#888" />
                <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #2a2a2a' }} />
                <Line type="monotone" dataKey="value" stroke="#667eea" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="chart-card">
            <div className="chart-header">
              <h3>Daily Suspicious Requests (Last 7 Days)</h3>
            </div>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={dailyRequests}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
                <XAxis dataKey="day" stroke="#888" />
                <YAxis stroke="#888" />
                <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #2a2a2a' }} />
                <Bar dataKey="requests" fill="#667eea" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="dashboard-tables">
          <div className="tasks-card">
            <div className="tasks-header">
              <button 
                className="add-task-button"
                onClick={() => setShowAddTask(!showAddTask)}
                title="Add Task"
              >
                +
              </button>
              <h3>Tasks</h3>
            </div>
            {showAddTask && (
              <div className="add-task-form">
                <input
                  type="text"
                  className="add-task-input"
                  placeholder="Enter new task..."
                  value={newTaskText}
                  onChange={(e) => setNewTaskText(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && addTask()}
                  autoFocus
                />
                <div className="add-task-buttons">
                  <button className="add-task-submit" onClick={addTask}>Add</button>
                  <button className="add-task-cancel" onClick={() => { setShowAddTask(false); setNewTaskText(''); }}>Cancel</button>
                </div>
              </div>
            )}
            {tasks.length > 0 ? (
              <div className="tasks-list">
                {tasks.map(task => (
                  <div key={task.id} className="task-item">
                    <input
                      type="checkbox"
                      checked={task.completed}
                      onChange={() => toggleTask(task.id)}
                    />
                    <span className={task.completed ? 'completed' : ''}>{task.text}</span>
                    <button 
                      className="delete-task-button"
                      onClick={() => deleteTask(task.id)}
                      title="Delete task"
                    >
                      🗑️
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <div className="empty-state-icon">✓</div>
                <h3>No Tasks Yet</h3>
                <p>Add your first task to get started. Click the + button above to create a task.</p>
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

