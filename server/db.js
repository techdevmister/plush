import sqlite3 from 'node-sqlite3-wasm';

const db = new sqlite3.Database('plush.db');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    tg_id INTEGER PRIMARY KEY,
    username TEXT,
    first_name TEXT,
    tz TEXT,
    invite_code TEXT UNIQUE,
    target_code TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS pairs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user1_id INTEGER NOT NULL,
    user2_id INTEGER NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user1_id, user2_id)
  );

  CREATE TABLE IF NOT EXISTS plushies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    pair_id INTEGER NOT NULL,
    name TEXT DEFAULT 'Плюш',
    status TEXT DEFAULT 'alive',
    born_at TEXT DEFAULT CURRENT_TIMESTAMP,
    gone_at TEXT,
    last_seen_user1 TEXT,
    last_seen_user2 TEXT
  );
`);

try { db.exec(`ALTER TABLE users ADD COLUMN invite_code TEXT`); } catch (e) {}
try { db.exec(`ALTER TABLE users ADD COLUMN target_code TEXT`); } catch (e) {}

// --- users ---
export function upsertUser(tgId, username, firstName) {
  db.run(
    `INSERT INTO users (tg_id, username, first_name)
     VALUES (?, ?, ?)
     ON CONFLICT(tg_id) DO UPDATE SET
       username = excluded.username,
       first_name = excluded.first_name`,
    [tgId, username || null, firstName || null]
  );
}

export function getUser(tgId) {
  return db.get('SELECT * FROM users WHERE tg_id = ?', [tgId]);
}

export function setUserTz(tgId, tz) {
  db.run('UPDATE users SET tz = ? WHERE tg_id = ?', [tz, tgId]);
}

export function setUserCode(tgId, code) {
  db.run('UPDATE users SET invite_code = ? WHERE tg_id = ?', [code, tgId]);
}

export function setTargetCode(tgId, code) {
  db.run('UPDATE users SET target_code = ? WHERE tg_id = ?', [code, tgId]);
}

export function getUserByCode(code) {
  return db.get('SELECT * FROM users WHERE invite_code = ?', [code]);
}

// --- pairs ---
export function createPair(user1Id, user2Id) {
  const [a, b] = user1Id < user2Id ? [user1Id, user2Id] : [user2Id, user1Id];
  db.run('INSERT OR IGNORE INTO pairs (user1_id, user2_id) VALUES (?, ?)', [a, b]);
  return db.get('SELECT * FROM pairs WHERE user1_id = ? AND user2_id = ?', [a, b]);
}

export function getUserPairs(tgId) {
  return db.all(
    `SELECT p.*, 
            u1.first_name AS user1_name, u1.username AS user1_username,
            u2.first_name AS user2_name, u2.username AS user2_username
     FROM pairs p
     JOIN users u1 ON u1.tg_id = p.user1_id
     JOIN users u2 ON u2.tg_id = p.user2_id
     WHERE p.user1_id = ? OR p.user2_id = ?`,
    [tgId, tgId]
  );
}

export function getPairById(pairId) {
  return db.get('SELECT * FROM pairs WHERE id = ?', [pairId]);
}

// --- plushies ---
export function createPlushie(pairId, name = 'Плюш') {
  const res = db.run(
    'INSERT INTO plushies (pair_id, name) VALUES (?, ?)',
    [pairId, name]
  );
  return db.get('SELECT * FROM plushies WHERE id = ?', [res.lastInsertRowid]);
}

export function getAlivePlushie(pairId) {
  return db.get("SELECT * FROM plushies WHERE pair_id = ? AND status = 'alive'", [pairId]);
}

export function getPlushieById(id) {
  return db.get('SELECT * FROM plushies WHERE id = ?', [id]);
}

export function markSeen(plushieId, tgId) {
  const plushie = getPlushieById(plushieId);
  if (!plushie) return null;
  const pair = db.get('SELECT * FROM pairs WHERE id = ?', [plushie.pair_id]);
  const field = pair.user1_id === tgId ? 'last_seen_user1' : 'last_seen_user2';
  db.run(`UPDATE plushies SET ${field} = CURRENT_TIMESTAMP WHERE id = ?`, [plushieId]);
  return getPlushieById(plushieId);
}

export function getAllAlivePlushies() {
  return db.all("SELECT * FROM plushies WHERE status = 'alive'");
}

export function killPlushie(plushieId) {
  db.run("UPDATE plushies SET status = 'gone', gone_at = CURRENT_TIMESTAMP WHERE id = ?", [plushieId]);
}

export default db;