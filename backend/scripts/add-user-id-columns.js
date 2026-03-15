import sqlite3 from 'sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const dbPath = join(__dirname, '..', 'database', 'invisigate.db');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err);
    process.exit(1);
  }
  console.log('Connected to SQLite database');
});

// Tables that need user_id column
const tables = [
  'dashboard_stats',
  'bot_activity',
  'daily_requests',
  'honey_tokens',
  'threat_sources',
  'live_events',
  'recent_alerts'
];

async function addUserIdColumn(tableName) {
  return new Promise((resolve, reject) => {
    // Check if column already exists
    db.all(`PRAGMA table_info(${tableName})`, (err, columns) => {
      if (err) {
        console.error(`Error checking table ${tableName}:`, err);
        reject(err);
        return;
      }

      const hasUserId = columns.some(col => col.name === 'user_id');
      
      if (hasUserId) {
        console.log(`Table ${tableName} already has user_id column`);
        resolve();
        return;
      }

      // Add user_id column
      db.run(
        `ALTER TABLE ${tableName} ADD COLUMN user_id INTEGER REFERENCES users(id)`,
        (err) => {
          if (err) {
            console.error(`Error adding user_id to ${tableName}:`, err);
            reject(err);
          } else {
            console.log(`Added user_id column to ${tableName}`);
            resolve();
          }
        }
      );
    });
  });
}

async function migrate() {
  try {
    console.log('Starting migration: Adding user_id columns...');
    
    for (const table of tables) {
      await addUserIdColumn(table);
    }

    console.log('Migration completed successfully!');
    
    db.close((err) => {
      if (err) {
        console.error('Error closing database:', err);
        process.exit(1);
      } else {
        console.log('Database connection closed');
        process.exit(0);
      }
    });
  } catch (error) {
    console.error('Migration failed:', error);
    db.close();
    process.exit(1);
  }
}

migrate();

