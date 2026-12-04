import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'nutrivision.db');
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    language TEXT NOT NULL DEFAULT 'en',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS profiles (
    user_id TEXT PRIMARY KEY,
    gender TEXT NOT NULL DEFAULT 'female',
    age INTEGER NOT NULL DEFAULT 28,
    weight_kg REAL NOT NULL DEFAULT 64,
    height_cm REAL NOT NULL DEFAULT 165,
    goal TEXT NOT NULL DEFAULT 'weight_loss',
    activity_level TEXT NOT NULL DEFAULT 'moderate',
    light_breakfast_pref TEXT NOT NULL DEFAULT 'Warm lemon water, soaked almonds & dates',
    morning_breakfast_pref TEXT NOT NULL DEFAULT 'Oats bowl or veggie omelette with green tea',
    lunch_pref TEXT NOT NULL DEFAULT 'Brown rice/roti, lentil dal, grilled protein & salad',
    evening_snack_pref TEXT NOT NULL DEFAULT 'Roasted chickpeas, herbal tea & seasonal fruit',
    is_diabetic INTEGER NOT NULL DEFAULT 0,
    is_post_pregnancy INTEGER NOT NULL DEFAULT 0,
    onboarding_complete INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS daily_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    log_date TEXT NOT NULL,
    steps INTEGER NOT NULL DEFAULT 0,
    workout_calories INTEGER NOT NULL DEFAULT 0,
    water_glasses INTEGER NOT NULL DEFAULT 0,
    weight_kg REAL,
    mood TEXT NOT NULL DEFAULT '',
    craving_preference TEXT NOT NULL DEFAULT '',
    glucose_fasting REAL,
    glucose_post_meal REAL,
    notes TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL,
    UNIQUE(user_id, log_date),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS meal_entries (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    log_date TEXT NOT NULL,
    meal_slot TEXT NOT NULL,
    food_name TEXT NOT NULL,
    weight_grams REAL NOT NULL DEFAULT 0,
    calories REAL NOT NULL DEFAULT 0,
    protein_g REAL NOT NULL DEFAULT 0,
    carbs_g REAL NOT NULL DEFAULT 0,
    fat_g REAL NOT NULL DEFAULT 0,
    fiber_g REAL NOT NULL DEFAULT 0,
    is_junk INTEGER NOT NULL DEFAULT 0,
    missing_nutrients TEXT NOT NULL DEFAULT '[]',
    source TEXT NOT NULL DEFAULT 'manual',
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS food_scans (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    log_date TEXT NOT NULL,
    food_name TEXT NOT NULL,
    estimated_weight_g REAL NOT NULL DEFAULT 0,
    calories REAL NOT NULL DEFAULT 0,
    protein_g REAL NOT NULL DEFAULT 0,
    carbs_g REAL NOT NULL DEFAULT 0,
    fat_g REAL NOT NULL DEFAULT 0,
    fiber_g REAL NOT NULL DEFAULT 0,
    is_junk INTEGER NOT NULL DEFAULT 0,
    junk_warning TEXT NOT NULL DEFAULT '',
    missing_nutrients TEXT NOT NULL DEFAULT '[]',
    homemade_alternative TEXT NOT NULL DEFAULT '{}',
    online_order_recs TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS cycle_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    start_date TEXT NOT NULL,
    cycle_length_days INTEGER NOT NULL DEFAULT 28,
    period_length_days INTEGER NOT NULL DEFAULT 5,
    symptoms TEXT NOT NULL DEFAULT '[]',
    mood TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS personal_plans (
    user_id TEXT PRIMARY KEY,
    plan_json TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash: derived, salt: actualSalt };
}

export function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createSession(userId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  db.prepare(
    `INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)`
  ).run(token, userId, expires.toISOString(), now.toISOString());
  return token;
}

export function getUserByToken(token: string): { id: string; name: string; email: string; language: string } | null {
  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.language, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token) as { id: string; name: string; email: string; language: string; expires_at: string } | undefined;

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare(`DELETE FROM sessions WHERE token = ?`).run(token);
    return null;
  }
  return { id: row.id, name: row.name, email: row.email, language: row.language };
}
