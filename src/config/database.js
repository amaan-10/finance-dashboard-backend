const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const fs = require("fs");

const DB_PATH =
  process.env.DB_PATH || path.join(__dirname, "../../data/finance.db");

// Ensure data directory exists BEFORE opening the database
const dataDir = path.dirname(DB_PATH);
fs.mkdirSync(dataDir, { recursive: true });

const sqlite = new sqlite3.Database(DB_PATH);

/**
 * Promise-based wrapper around sqlite3's callback API.
 * Exposes run / get / all / exec — matching the query patterns used in models.
 */
const db = {
  _db: sqlite,

  /** INSERT / UPDATE / DELETE — resolves with { lastID, changes } */
  run(sql, params = []) {
    return new Promise((resolve, reject) => {
      sqlite.run(sql, params, function (err) {
        if (err) return reject(err);
        resolve({ lastID: this.lastID, changes: this.changes });
      });
    });
  },

  /** SELECT single row — resolves with row object or undefined */
  get(sql, params = []) {
    return new Promise((resolve, reject) => {
      sqlite.get(sql, params, (err, row) => {
        if (err) return reject(err);
        resolve(row);
      });
    });
  },

  /** SELECT multiple rows — resolves with array of row objects */
  all(sql, params = []) {
    return new Promise((resolve, reject) => {
      sqlite.all(sql, params, (err, rows) => {
        if (err) return reject(err);
        resolve(rows);
      });
    });
  },

  /** Execute one or more DDL statements (no params) */
  exec(sql) {
    return new Promise((resolve, reject) => {
      sqlite.exec(sql, (err) => {
        if (err) return reject(err);
        resolve();
      });
    });
  },

  /** Close the database connection */
  close() {
    return new Promise((resolve, reject) => {
      sqlite.close((err) => {
        if (err) return reject(err);
        resolve();
      });
    });
  },
};

const SCHEMA = `
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id           TEXT PRIMARY KEY,
    name         TEXT NOT NULL,
    email        TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role         TEXT NOT NULL CHECK(role IN ('admin', 'analyst', 'viewer')),
    status       TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
    created_at   TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS financial_records (
    id         TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL,
    amount     REAL NOT NULL CHECK(amount > 0),
    type       TEXT NOT NULL CHECK(type IN ('income', 'expense')),
    category   TEXT NOT NULL,
    date       TEXT NOT NULL,
    notes      TEXT,
    deleted_at TEXT DEFAULT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS refresh_tokens (
    id         TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL,
    token_hash TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_records_user_id ON financial_records(user_id);
  CREATE INDEX IF NOT EXISTS idx_records_date     ON financial_records(date);
  CREATE INDEX IF NOT EXISTS idx_records_type     ON financial_records(type);
  CREATE INDEX IF NOT EXISTS idx_records_category ON financial_records(category);
  CREATE INDEX IF NOT EXISTS idx_records_deleted  ON financial_records(deleted_at);
  CREATE INDEX IF NOT EXISTS idx_users_email      ON users(email);
`;

// Initialize schema immediately — callers await db.ready before use
db.ready = db.exec(SCHEMA);

module.exports = db;
