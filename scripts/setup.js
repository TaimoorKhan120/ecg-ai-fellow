#!/usr/bin/env node
/**
 * Setup script — runs before dev/build
 * Creates database tables and seeds default admin account.
 * Uses @libsql/client — works with local SQLite files AND Turso cloud.
 */

const path = require('path');
const fs   = require('fs');
const { randomUUID } = require('crypto');

// Load .env.local if present
const envPath = path.join(__dirname, '..', '.env.local');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf-8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

// Create .env.local from example if missing
if (!fs.existsSync(envPath)) {
  const envExample = path.join(__dirname, '..', '.env.example');
  if (fs.existsSync(envExample)) {
    const { randomBytes } = require('crypto');
    let envContent = fs.readFileSync(envExample, 'utf-8');
    const jwtSecret = randomBytes(32).toString('base64');
    envContent = envContent.replace(
      'your-super-secret-jwt-key-min-32-chars-here',
      jwtSecret
    );
    fs.writeFileSync(envPath, envContent);
    console.log('[setup] Created .env.local with auto-generated JWT secret');
  }
}

let createClient;
try {
  ({ createClient } = require('@libsql/client'));
} catch {
  console.log('[setup] @libsql/client not yet installed — skipping DB seed');
  process.exit(0);
}

let bcrypt;
try {
  bcrypt = require('bcryptjs');
} catch {
  console.log('[setup] bcryptjs not yet installed — skipping user seed');
  process.exit(0);
}

// Resolve DB URL
let url = process.env.LIBSQL_URL;
if (!url) {
  const dbPath = process.env.DATABASE_PATH || path.join(__dirname, '..', 'data', 'ecg.db');
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  url = `file:${dbPath}`;
}

const db = createClient({ url, authToken: process.env.LIBSQL_AUTH_TOKEN });

async function main() {
  // Create schema
  await db.executeMultiple(`
    CREATE TABLE IF NOT EXISTS users (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL,
      email       TEXT UNIQUE NOT NULL,
      pin_hash    TEXT NOT NULL,
      role        TEXT NOT NULL DEFAULT 'doctor',
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ecg_scans (
      id                TEXT PRIMARY KEY,
      user_id           TEXT NOT NULL REFERENCES users(id),
      image_path        TEXT,
      patient_age       INTEGER,
      patient_sex       TEXT,
      complaint         TEXT,
      pain_onset        TEXT,
      ai_result         TEXT,
      confidence        INTEGER,
      escalated         INTEGER DEFAULT 0,
      doctor_confirmed  INTEGER,
      doctor_overrode   INTEGER,
      override_reason   TEXT,
      model_used        TEXT,
      created_at        TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS alerts_sent (
      id               TEXT PRIMARY KEY,
      scan_id          TEXT NOT NULL REFERENCES ecg_scans(id),
      recipient_number TEXT,
      message_body     TEXT,
      twilio_status    TEXT,
      sent_at          TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_scans_user    ON ecg_scans(user_id);
    CREATE INDEX IF NOT EXISTS idx_scans_created ON ecg_scans(created_at);
    CREATE INDEX IF NOT EXISTS idx_scans_esc     ON ecg_scans(escalated);
  `);

  // Seed / upgrade default admin account
  const existing = await db.execute({
    sql: 'SELECT id, role FROM users WHERE email = ?',
    args: ['doctor@ecgfellow.app'],
  });

  if (existing.rows.length === 0) {
    const pinHash = await bcrypt.hash('123456', 10);
    await db.execute({
      sql: 'INSERT INTO users (id, name, email, pin_hash, role) VALUES (?,?,?,?,?)',
      args: [randomUUID(), 'Dr. Taimoor Hameed', 'doctor@ecgfellow.app', pinHash, 'admin'],
    });
    console.log('[setup] Admin account created');
    console.log('[setup]   Email : doctor@ecgfellow.app');
    console.log('[setup]   PIN   : 123456');
    console.log('[setup]   Change the PIN after first login');
  } else if (existing.rows[0].role !== 'admin') {
    await db.execute({
      sql: 'UPDATE users SET role = ? WHERE email = ?',
      args: ['admin', 'doctor@ecgfellow.app'],
    });
    console.log('[setup] Upgraded doctor@ecgfellow.app to admin role');
  }

  console.log('[setup] Database ready:', url);
  await db.close();
}

main().catch(err => {
  console.error('[setup] Error:', err.message);
  process.exit(1);
});
