-- Users table
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT DEFAULT 'Security Analyst',
    education TEXT,
    organization TEXT,
    specialization TEXT,
    work_history TEXT,
    languages TEXT,
    joined_on TEXT,
    avatar TEXT,
    avatar_type TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Dashboard stats (can be updated periodically)
CREATE TABLE IF NOT EXISTS dashboard_stats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    total_bots_detected INTEGER DEFAULT 0,
    suspicious_requests INTEGER DEFAULT 0,
    active_honey_tokens INTEGER DEFAULT 0,
    bots_blocked INTEGER DEFAULT 0,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Bot activity data
CREATE TABLE IF NOT EXISTS bot_activity (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    month TEXT NOT NULL,
    value INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Daily requests data
CREATE TABLE IF NOT EXISTS daily_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    hour TEXT NOT NULL,
    requests INTEGER NOT NULL,
    date DATE DEFAULT CURRENT_DATE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Honey tokens
CREATE TABLE IF NOT EXISTS honey_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    token_name TEXT NOT NULL,
    source TEXT NOT NULL,
    tags TEXT,
    status TEXT DEFAULT 'Active',
    trigger_count INTEGER DEFAULT 0,
    last_triggered TEXT,
    created_on TEXT NOT NULL,
    triggered_on TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    UNIQUE(user_id, token_name)
);

-- Threat sources
CREATE TABLE IF NOT EXISTS threat_sources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    source TEXT NOT NULL,
    events INTEGER DEFAULT 0,
    risk_score INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Live events
CREATE TABLE IF NOT EXISTS live_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    event TEXT NOT NULL,
    platform TEXT,
    timestamp TEXT NOT NULL,
    confidence REAL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Recent alerts
CREATE TABLE IF NOT EXISTS recent_alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    title TEXT NOT NULL,
    time TEXT NOT NULL,
    type TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Detection settings
CREATE TABLE IF NOT EXISTS detection_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    high_detection_sensitivity INTEGER DEFAULT 1,
    limit_threshold_for_request_rate INTEGER DEFAULT 0,
    enable_adaptive_learning INTEGER DEFAULT 1,
    auto_block_ip_after_token_trigger INTEGER DEFAULT 0,
    detect_repeated_mouse_keyboard_patterns INTEGER DEFAULT 1,
    session_duration_lower_limit INTEGER DEFAULT 0,
    enable_ip_reputation_scoring INTEGER DEFAULT 1,
    security INTEGER DEFAULT 75,
    latency INTEGER DEFAULT 60,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Tasks
CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    text TEXT NOT NULL,
    completed INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Sites table (for site owners)
CREATE TABLE IF NOT EXISTS sites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    site_key TEXT UNIQUE NOT NULL,
    site_name TEXT NOT NULL,
    domain TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- API Keys table
CREATE TABLE IF NOT EXISTS api_keys (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    site_id INTEGER NOT NULL,
    api_key TEXT UNIQUE NOT NULL,
    api_secret TEXT NOT NULL,
    name TEXT,
    is_active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_used_at DATETIME,
    FOREIGN KEY (site_id) REFERENCES sites(id)
);

-- Policies table (per-site configuration)
CREATE TABLE IF NOT EXISTS policies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    site_key TEXT UNIQUE NOT NULL,
    sensitivity REAL DEFAULT 0.5,
    friction_level TEXT DEFAULT 'medium',
    whitelist_ips TEXT,
    blacklist_ips TEXT,
    allow_action_score REAL DEFAULT 0.3,
    delay_action_score REAL DEFAULT 0.5,
    challenge_action_score REAL DEFAULT 0.7,
    otp_action_score REAL DEFAULT 0.60,
    block_action_score REAL DEFAULT 0.9,
    honeytoken_action_score REAL DEFAULT 0.8,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (site_key) REFERENCES sites(site_key)
);

-- Sessions table (tracking browser sessions)
CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    site_key TEXT NOT NULL,
    session_id TEXT UNIQUE NOT NULL,
    ip_address TEXT,
    user_agent TEXT,
    first_seen DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_seen DATETIME DEFAULT CURRENT_TIMESTAMP,
    request_count INTEGER DEFAULT 1,
    risk_score REAL DEFAULT 0,
    is_blocked INTEGER DEFAULT 0,
    FOREIGN KEY (site_key) REFERENCES sites(site_key)
);

-- Decision events table (all decisions made by the API)
CREATE TABLE IF NOT EXISTS decision_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    site_key TEXT NOT NULL,
    session_id TEXT NOT NULL,
    ip_address TEXT,
    action TEXT NOT NULL,
    risk_score REAL,
    signals TEXT,
    reason TEXT,
    meta TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (site_key) REFERENCES sites(site_key)
);

-- Honeytoken configs table
CREATE TABLE IF NOT EXISTS honeytoken_configs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    site_key TEXT NOT NULL,
    token TEXT UNIQUE NOT NULL,
    token_name TEXT NOT NULL,
    url_path TEXT NOT NULL,
    is_active INTEGER DEFAULT 1,
    hit_count INTEGER DEFAULT 0,
    last_hit_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (site_key) REFERENCES sites(site_key)
);

-- IP reputation table (for caching IP risk scores)
CREATE TABLE IF NOT EXISTS ip_reputation (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ip_address TEXT UNIQUE NOT NULL,
    risk_score REAL DEFAULT 0,
    asn TEXT,
    country TEXT,
    is_datacenter INTEGER DEFAULT 0,
    is_vpn INTEGER DEFAULT 0,
    is_proxy INTEGER DEFAULT 0,
    first_seen DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_seen DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- OTP verification table
CREATE TABLE IF NOT EXISTS otp_verifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    site_key TEXT NOT NULL,
    session_id TEXT NOT NULL,
    ip_address TEXT,
    email TEXT NOT NULL,
    otp_code TEXT NOT NULL,
    expires_at DATETIME NOT NULL,
    verified INTEGER DEFAULT 0,
    attempts INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (site_key) REFERENCES sites(site_key)
);