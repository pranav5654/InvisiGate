import { unlinkSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const dbPath = join(__dirname, '..', 'database', 'invisigate.db');

try {
  if (existsSync(dbPath)) {
    unlinkSync(dbPath);
    console.log('✅ Database file deleted successfully');
    console.log('📝 Now run: npm run init-db');
  } else {
    console.log('ℹ️  Database file does not exist');
    console.log('📝 Run: npm run init-db to create a new database');
  }
} catch (error) {
  console.error('❌ Error deleting database:', error);
  process.exit(1);
}

