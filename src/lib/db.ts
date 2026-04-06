// Database layer — uses @libsql/client
// Local dev:  LIBSQL_URL=file:./data/ecg.db  (no auth token needed)
// Production: LIBSQL_URL=https://xxx.turso.io  LIBSQL_AUTH_TOKEN=xxx
// @libsql/client/web uses Fetch API (works in all serverless envs, no native deps)
// Falls back to the full client for local file:// URLs
import type { Client, InValue } from '@libsql/client';
import { randomUUID } from 'node:crypto';
import path from 'path';
import fs from 'fs';

export { randomUUID };

// ── Types ──────────────────────────────────────────────────────────────────

export interface User {
  id: string;
  name: string;
  email: string;
  pin_hash: string;
  role: string;
  created_at: string;
}

export interface ECGScan {
  id: string;
  user_id: string;
  image_path: string | null;
  patient_age: number | null;
  patient_sex: string | null;
  complaint: string | null;
  pain_onset: string | null;
  ai_result: string | null;
  confidence: number | null;
  escalated: number;
  doctor_confirmed: number | null;
  doctor_overrode: number | null;
  override_reason: string | null;
  model_used: string | null;
  created_at: string;
  user_name?: string;
}

export interface AlertSent {
  id: string;
  scan_id: string;
  recipient_number: string | null;
  message_body: string | null;
  twilio_status: string | null;
  sent_at: string;
}

// ── Client ─────────────────────────────────────────────────────────────────

let _client: Client | null = null;

async function getClient(): Promise<Client> {
  if (_client) return _client;

  let url = process.env.LIBSQL_URL;
  const isFile = !url || url.startsWith('file:');

  if (isFile) {
    // Local dev — use full client that supports file:// URLs
    const dbPath = process.env.DATABASE_PATH || path.join(process.cwd(), 'data', 'ecg.db');
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    url = `file:${dbPath}`;
    const { createClient: createLocalClient } = await import('@libsql/client');
    _client = createLocalClient({ url });
  } else {
    // Production — use web client (Fetch API, no native deps)
    const { createClient: createWebClient } = await import('@libsql/client/web');
    _client = createWebClient({ url: url!, authToken: process.env.LIBSQL_AUTH_TOKEN ?? '' });
  }

  return _client;
}

// ── Schema ─────────────────────────────────────────────────────────────────

export async function initDb(): Promise<void> {
  const db = await getClient();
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
}

// ── Helpers ────────────────────────────────────────────────────────────────

function row<T>(rows: Record<string, InValue>[]): T | undefined {
  return rows[0] as unknown as T | undefined;
}

function rows<T>(r: Record<string, InValue>[]): T[] {
  return r as unknown as T[];
}

// ── Queries ────────────────────────────────────────────────────────────────

export async function getUserByEmail(email: string): Promise<User | undefined> {
  const db = await getClient();
  const res = await db.execute({ sql: 'SELECT * FROM users WHERE email = ?', args: [email] });
  return row<User>(res.rows as unknown as Record<string, InValue>[]);
}

export async function getUserById(id: string): Promise<User | undefined> {
  const db = await getClient();
  const res = await db.execute({ sql: 'SELECT * FROM users WHERE id = ?', args: [id] });
  return row<User>(res.rows as unknown as Record<string, InValue>[]);
}

export async function createScan(scan: Omit<ECGScan, 'created_at'>): Promise<void> {
  const db = await getClient();
  await db.execute({
    sql: `INSERT INTO ecg_scans
      (id, user_id, image_path, patient_age, patient_sex, complaint, pain_onset,
       ai_result, confidence, escalated, model_used)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    args: [
      scan.id, scan.user_id, scan.image_path, scan.patient_age, scan.patient_sex,
      scan.complaint, scan.pain_onset, scan.ai_result, scan.confidence,
      scan.escalated, scan.model_used,
    ],
  });
}

export async function getScanById(id: string): Promise<ECGScan | undefined> {
  const db = await getClient();
  const res = await db.execute({
    sql: `SELECT s.*, u.name AS user_name
          FROM ecg_scans s JOIN users u ON u.id = s.user_id
          WHERE s.id = ?`,
    args: [id],
  });
  return row<ECGScan>(res.rows as unknown as Record<string, InValue>[]);
}

export async function getScansByUser(userId: string, limit = 50): Promise<ECGScan[]> {
  const db = await getClient();
  const res = await db.execute({
    sql: `SELECT s.*, u.name AS user_name
          FROM ecg_scans s JOIN users u ON u.id = s.user_id
          WHERE s.user_id = ?
          ORDER BY s.created_at DESC LIMIT ?`,
    args: [userId, limit],
  });
  return rows<ECGScan>(res.rows as unknown as Record<string, InValue>[]);
}

export async function getAllScans(limit = 100): Promise<ECGScan[]> {
  const db = await getClient();
  const res = await db.execute({
    sql: `SELECT s.*, u.name AS user_name
          FROM ecg_scans s JOIN users u ON u.id = s.user_id
          ORDER BY s.created_at DESC LIMIT ?`,
    args: [limit],
  });
  return rows<ECGScan>(res.rows as unknown as Record<string, InValue>[]);
}

export async function confirmScan(scanId: string, confirmed: boolean, reason?: string): Promise<void> {
  const db = await getClient();
  await db.execute({
    sql: `UPDATE ecg_scans SET doctor_confirmed=?, doctor_overrode=?, override_reason=? WHERE id=?`,
    args: [confirmed ? 1 : 0, confirmed ? 0 : 1, reason || null, scanId],
  });
}

export async function createAlert(alert: Omit<AlertSent, 'sent_at'>): Promise<void> {
  const db = await getClient();
  await db.execute({
    sql: `INSERT INTO alerts_sent (id, scan_id, recipient_number, message_body, twilio_status)
          VALUES (?,?,?,?,?)`,
    args: [alert.id, alert.scan_id, alert.recipient_number, alert.message_body, alert.twilio_status],
  });
}

export async function createUser(id: string, name: string, email: string, pinHash: string, role = 'doctor'): Promise<void> {
  const db = await getClient();
  await db.execute({
    sql: `INSERT INTO users (id, name, email, pin_hash, role) VALUES (?,?,?,?,?)`,
    args: [id, name, email, pinHash, role],
  });
}

export async function getAllUsers(): Promise<(User & { scan_count: number })[]> {
  const db = await getClient();
  const res = await db.execute(`
    SELECT u.*, COUNT(s.id) AS scan_count
    FROM users u
    LEFT JOIN ecg_scans s ON s.user_id = u.id
    GROUP BY u.id
    ORDER BY u.created_at DESC
  `);
  return rows<User & { scan_count: number }>(res.rows as unknown as Record<string, InValue>[]);
}

export async function deleteUser(id: string): Promise<void> {
  const db = await getClient();
  await db.execute({ sql: 'DELETE FROM ecg_scans WHERE user_id = ?', args: [id] });
  await db.execute({ sql: 'DELETE FROM users WHERE id = ?', args: [id] });
}

export async function updateUserRole(id: string, role: string): Promise<void> {
  const db = await getClient();
  await db.execute({ sql: 'UPDATE users SET role = ? WHERE id = ?', args: [role, id] });
}

export async function getTodayStats(userId: string): Promise<{ total: number; escalated: number }> {
  const db = await getClient();
  const res = await db.execute({
    sql: `SELECT COUNT(*) AS total,
          SUM(CASE WHEN escalated=1 THEN 1 ELSE 0 END) AS escalated
          FROM ecg_scans
          WHERE user_id=? AND date(created_at)=date('now')`,
    args: [userId],
  });
  const r = res.rows[0] as unknown as { total: number; escalated: number } | undefined;
  return { total: Number(r?.total ?? 0), escalated: Number(r?.escalated ?? 0) };
}
