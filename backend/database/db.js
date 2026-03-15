import sqlite3 from 'sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const dbPath = join(__dirname, 'invisigate.db');

export function getDb() {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(dbPath, (err) => {
      if (err) {
        reject(err);
      } else {
        resolve(db);
      }
    });
  });
}

export function query(sql, params = []) {
  return new Promise((resolve, reject) => {
    getDb().then(db => {
      db.all(sql, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
        db.close();
      });
    }).catch(reject);
  });
}

export function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    getDb().then(db => {
      db.run(sql, params, function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({ lastID: this.lastID, changes: this.changes });
        }
        db.close();
      });
    }).catch(reject);
  });
}

export function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    getDb().then(db => {
      db.get(sql, params, (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
        db.close();
      });
    }).catch(reject);
  });
}
