import sqlite3 from 'sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const dbPath = join(__dirname, '..', 'database', 'invisigate.db');

async function addAvatarColumns() {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(dbPath, (err) => {
      if (err) {
        reject(err);
        return;
      }

      // Check if columns exist
      db.all("PRAGMA table_info(users)", (err, rows) => {
        if (err) {
          db.close();
          reject(err);
          return;
        }

        const hasAvatar = rows.some(col => col.name === 'avatar');
        const hasAvatarType = rows.some(col => col.name === 'avatar_type');

        const promises = [];

        if (!hasAvatar) {
          promises.push(new Promise((res, rej) => {
            db.run('ALTER TABLE users ADD COLUMN avatar TEXT', (err) => {
              if (err) rej(err);
              else {
                console.log('Added avatar column');
                res();
              }
            });
          }));
        } else {
          console.log('avatar column already exists');
        }

        if (!hasAvatarType) {
          promises.push(new Promise((res, rej) => {
            db.run('ALTER TABLE users ADD COLUMN avatar_type TEXT', (err) => {
              if (err) rej(err);
              else {
                console.log('Added avatar_type column');
                res();
              }
            });
          }));
        } else {
          console.log('avatar_type column already exists');
        }

        Promise.all(promises).then(() => {
          db.close();
          console.log('Migration completed successfully');
          resolve();
        }).catch((err) => {
          db.close();
          reject(err);
        });
      });
    });
  });
}

addAvatarColumns().catch((error) => {
  console.error('Error adding avatar columns:', error);
  process.exit(1);
});

