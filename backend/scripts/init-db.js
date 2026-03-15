import sqlite3 from 'sqlite3';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const dbPath = join(__dirname, '..', 'database', 'invisigate.db');
const schemaPath = join(__dirname, '..', 'database', 'schema.sql');

// Create database directory if it doesn't exist
import { mkdirSync } from 'fs';
const dbDir = join(__dirname, '..', 'database');
try {
  mkdirSync(dbDir, { recursive: true });
} catch (err) {
  // Directory already exists
}

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err);
    process.exit(1);
  }
  console.log('Connected to SQLite database');
});

// Read and execute schema
const schema = readFileSync(schemaPath, 'utf8');
db.exec(schema, (err) => {
  if (err) {
    console.error('Error executing schema:', err);
    db.close();
    process.exit(1);
  }
  console.log('Database schema created successfully');

  // Insert initial data
  insertInitialData();
});

function insertInitialData() {
  // Insert default user (password: password123)
  const hashedPassword = bcrypt.hashSync('password123', 10);
  
  db.run(
    `INSERT OR IGNORE INTO users (email, password, name, role, education, organization, specialization, work_history, languages, joined_on)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      'mail@example.com',
      hashedPassword,
      'Sherya Goel',
      'Security Analyst',
      'Stanford University',
      'CyberSecure Labs',
      'Threat Detection & Response',
      'Cloudflare, Microsoft',
      'Python, Go, SQL, Splunk Query',
      '20 July 2022'
    ],
    function(err) {
      if (err) {
        console.error('Error inserting user:', err);
        db.close();
      } else {
        console.log('Default user created: mail@example.com / password123');
        // Get the user ID for populating example data
        // If user already exists, fetch their ID
        if (this.lastID) {
          insertDemoUserData(this.lastID);
        } else {
          // User already exists, fetch their ID
          db.get('SELECT id FROM users WHERE email = ?', ['mail@example.com'], (err, user) => {
            if (err) {
              console.error('Error fetching user ID:', err);
              db.close();
            } else if (user) {
              insertDemoUserData(user.id);
            } else {
              console.log('No demo user found, skipping data insertion');
              db.close();
            }
          });
        }
      }
    }
  );
}

function insertDemoUserData(userId) {
  // Only insert data for the demo user (user_id = 1 or the demo user's ID)
  // This ensures new users start with empty data

  // Insert dashboard stats for demo user only
  db.run(
    `INSERT OR IGNORE INTO dashboard_stats (user_id, total_bots_detected, suspicious_requests, active_honey_tokens, bots_blocked)
     VALUES (?, 324, 3310, 128, 58)`,
    [userId],
    (err) => {
      if (err) console.error('Error inserting dashboard stats:', err);
    }
  );

  // Insert bot activity
  const botActivity = [
    ['SEP', 45],
    ['OCT', 52],
    ['NOV', 48],
    ['DEC', 55],
    ['JAN', 58],
    ['FEB', 62]
  ];
  
  botActivity.forEach(([month, value]) => {
    db.run(
      `INSERT OR IGNORE INTO bot_activity (user_id, month, value) VALUES (?, ?, ?)`,
      [userId, month, value]
    );
  });

  // Insert daily requests
  const dailyRequests = [
    ['00', 1200],
    ['04', 1800],
    ['08', 2579],
    ['12', 2100],
    ['14', 1900],
    ['16', 2200],
    ['18', 2400]
  ];
  
  dailyRequests.forEach(([hour, requests]) => {
    db.run(
      `INSERT OR IGNORE INTO daily_requests (user_id, hour, requests) VALUES (?, ?, ?)`,
      [userId, hour, requests]
    );
  });

  // Insert honey tokens
  const honeyTokens = [
    ['AWS_KEY_BACKUP', 'Cloud IAM Policy', 'aws,critical,cloud', 'Triggered', 2, '5.Oct.2025', '24 Jan 2021', '5.Oct.2025'],
    ['slack_webhook_prod', 'Auth Service', 'auth,token,api', 'Active', 0, null, '17 Dec 2021', null],
    ['db_pass_staging_user', 'Database Config', 'database', 'Triggered', 1, '25.Sep.2025', '17 Dec 2021', '25.Sep.2025'],
    ['gcp_service_token_01', 'Cloud Storage', 'gcp,cloud', 'Triggered', 5, '7.Jun.2025', '17 Dec 2021', '7.Jun.2025'],
    ['redis_password_cache_test', 'Cache Service', 'cache,redis', 'Active', 0, null, '17 Dec 2021', null],
    ['aws_key_01', 'Cloud IAM Policy', 'aws,critical,cloud', 'Active', 0, null, '24 Jan 2021', null],
    ['aws_secret_01', 'Cloud IAM Policy', 'aws,secret', 'Active', 0, null, '17 Dec 2021', null],
    ['db_ro_user', 'Cloud IAM Policy', 'aws', 'Active', 0, null, '17 Dec 2021', null],
    ['jwt_secret', 'Auth Service', 'auth,token,api', 'Active', 0, null, '17 Dec 2021', null],
    ['slack_hook', 'Database Config', 'database', 'Triggered', 1, '20 Dec 2021', '17 Dec 2021', '20 Dec 2021'],
    ['gcp_svc_key', 'Auth Service', 'auth,token,api', 'Active', 0, null, '17 Dec 2021', null],
    ['ssh_key_dev', 'Cloud Storage Bucket', 'ssh,cloud,key', 'Active', 0, null, '17 Dec 2021', null],
    ['stripe_live_key', 'Cloud Storage Bucket', 'stripe,cloud,key', 'Active', 0, null, '17 Dec 2021', null],
    ['smtp_creds', 'Payment Gateway', 'payment', 'Active', 0, null, '24 Jan 2021', null],
    ['azure_blob_key', 'Cache Service Config', 'cache,redis,infra', 'Active', 0, null, '17 Dec 2021', null],
    ['pg_api_key', 'Payment Gateway', 'payment', 'Active', 0, null, '17 Dec 2021', null],
    ['redis_pass', 'Cache Service Config', 'cache,redis,infra', 'Triggered', 1, '22 Dec 2021', '17 Dec 2021', '22 Dec 2021'],
    ['gh_token', 'Logging Cluster', 'logging,gh', 'Active', 0, null, '17 Dec 2021', null],
    ['elastic_key', 'Logging Cluster', 'logging,elastic', 'Active', 0, null, '17 Dec 2021', null],
    ['kube_token', 'Kubernetes Cluster', 'kubernetes,cloud', 'Triggered', 1, '1 Jan 2022', '17 Dec 2021', '1 Jan 2022'],
    ['qa_api_key', 'QA Environment', 'api,qa', 'Active', 0, null, '17 Dec 2021', null]
  ];

  honeyTokens.forEach(([name, source, tags, status, count, lastTriggered, createdOn, triggeredOn]) => {
    db.run(
      `INSERT OR IGNORE INTO honey_tokens (user_id, token_name, source, tags, status, trigger_count, last_triggered, created_on, triggered_on)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, name, source, tags, status, count, lastTriggered, createdOn, triggeredOn]
    );
  });

  // Insert threat sources
  const threatSources = [
    ['203.113.1.42', 9821, 92],
    ['AS-034094', 7032, 85],
    ['user_test_772', 5204, 77],
    ['201.55.19.108', 2309, 71],
    ['ua-python-3.9', 2309, 64],
    ['user_bot_195', 2309, 57]
  ];

  threatSources.forEach(([source, events, riskScore]) => {
    db.run(
      `INSERT OR IGNORE INTO threat_sources (user_id, source, events, risk_score) VALUES (?, ?, ?, ?)`,
      [userId, source, events, riskScore]
    );
  });

  // Insert live events
  const liveEvents = [
    ['Honeypot Accessed', 'Apple,Android,Windows', '12 Jan 2021', 75.5],
    ['Impossible Travel', 'Apple', '21 Feb 2021', 35.4],
    ['Behavioral Anomaly', 'Apple,Android,Windows', '13 Mar 2021', 25],
    ['User Agent Anomaly', 'Windows,Apple', '24 Jan 2021', 100],
    ['Data Center IP Source', 'Android,Windows', '21 Sep 2021', 12.2],
    ['Suspicious Login Origin', 'Android,Windows', '21 Sep 2021', 15.6],
    ['Credential Stuffing', 'Android,Windows', '21 Sep 2021', 42.3]
  ];

  liveEvents.forEach(([event, platform, timestamp, confidence]) => {
    db.run(
      `INSERT OR IGNORE INTO live_events (user_id, event, platform, timestamp, confidence) VALUES (?, ?, ?, ?, ?)`,
      [userId, event, platform, timestamp, confidence]
    );
  });

  // Insert recent alerts
  const alerts = [
    ['Credential Stuffing Attack', '30s ago', 'critical'],
    ['Anomalous Login Pattern', '58s ago', 'warning'],
    ['CAPTCHA Farm Detected', '1m ago', 'info']
  ];

  alerts.forEach(([title, time, type]) => {
    db.run(
      `INSERT OR IGNORE INTO recent_alerts (user_id, title, time, type) VALUES (?, ?, ?, ?)`,
      [userId, title, time, type]
    );
  });

  // Insert default tasks for demo user only
  db.run(
    `INSERT OR IGNORE INTO tasks (user_id, text, completed) VALUES (?, 'Review Triggered Tokens', 0)`,
    [userId],
    () => {}
  );
  db.run(
    `INSERT OR IGNORE INTO tasks (user_id, text, completed) VALUES (?, 'Update Detection Rules', 1)`,
    [userId],
    () => {}
  );
  db.run(
    `INSERT OR IGNORE INTO tasks (user_id, text, completed) VALUES (?, 'Analyze Bot Patterns', 1)`,
    [userId],
    () => {}
  );
  db.run(
    `INSERT OR IGNORE INTO tasks (user_id, text, completed) VALUES (?, 'Block Malicious IPs', 0)`,
    [userId],
    () => {}
  );
  db.run(
    `INSERT OR IGNORE INTO tasks (user_id, text, completed) VALUES (?, 'Export Incident Report', 1)`,
    [userId],
    () => {}
  );

  console.log(`Initial data inserted successfully for demo user (ID: ${userId})`);
  
  setTimeout(() => {
    db.close((err) => {
      if (err) {
        console.error('Error closing database:', err);
      } else {
        console.log('Database initialization complete');
      }
    });
  }, 1000);
}

