import { DatabaseSync } from 'node:sqlite';
import { MISSIONS } from '../src/missions.js';
import { missionPoints } from '../src/scoring.js';

export class BadScore extends Error {}
const BLOCKED = /fuck|shit|cunt|nigg|fagg|bitch|wank/;
const KEEP = 5000;

export function cleanName(raw) {
  if (typeof raw !== 'string') throw new BadScore('Please enter a nickname.');
  const name = raw.normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (!/^[\p{L}\p{M}\p{N} ._'’!-]{1,16}$/u.test(name) || !/[\p{L}\p{N}]/u.test(name)) throw new BadScore('Use 1 to 16 letters, numbers or spaces.');
  const plain = name.toLowerCase().replace(/[013457]/g, (d) => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' })[d]).replace(/[^\p{L}]/gu, '');
  if (BLOCKED.test(plain)) throw new BadScore('Please pick a different nickname.');
  return name;
}

/** Replays every submitted bot, so the score never comes from the browser. */
export function judge(missions) {
  let points = 0;
  let stars = 0;
  for (const m of MISSIONS) {
    const p = missions && Object.hasOwn(missions, m.id) ? missions[m.id] : null;
    const ok = p && Array.isArray(p.parts) && p.parts.every((x) => m.parts.includes(x)) && new Set(p.parts).size === p.parts.length
      && Number.isInteger(p.limit) && p.limit >= 1 && p.limit <= 20 && (!m.fixedLimit || p.limit === m.limit)
      && Number.isInteger(p.tries) && p.tries >= 1 && typeof p.revealed === 'boolean';
    if (!ok) throw new BadScore('Finish all seven missions first.');
    const got = missionPoints(m, p);
    if (!got.stars) throw new BadScore('Finish all seven missions first.');
    points += got.points;
    stars += got.stars;
  }
  return { points, stars };
}

export function openScores(file) {
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS scores (
    id INTEGER PRIMARY KEY, run_id TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
    points INTEGER NOT NULL, stars INTEGER NOT NULL, created_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS by_points ON scores (points DESC, id)`);
  // One row per playthrough. Sending it again can rename it or raise it, never lower it.
  const upsert = db.prepare(`INSERT INTO scores (run_id, name, points, stars, created_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (run_id) DO UPDATE SET name = excluded.name, stars = max(stars, excluded.stars), points = max(points, excluded.points)`);
  const find = db.prepare('SELECT id, name, points, stars FROM scores WHERE run_id = ?');
  const ahead = db.prepare('SELECT count(*) AS n FROM scores WHERE points > ? OR (points = ? AND id < ?)');
  const best = db.prepare('SELECT id, name, points, stars, created_at AS date FROM scores ORDER BY points DESC, id LIMIT 10');
  const trim = db.prepare('DELETE FROM scores WHERE id IN (SELECT id FROM scores ORDER BY points DESC, id LIMIT -1 OFFSET ?)');

  return {
    top: () => best.all(),
    submit({ runId, name, missions } = {}) {
      if (typeof runId !== 'string' || !/^[0-9a-f-]{36}$/.test(runId)) throw new BadScore('That score could not be read.');
      const nickname = cleanName(name);
      const { points, stars } = judge(missions);
      upsert.run(runId, nickname, points, stars, new Date().toISOString());
      const row = find.get(runId);
      const rank = ahead.get(row.points, row.points, row.id).n + 1;
      trim.run(KEEP);
      return { ...row, rank, top: best.all() };
    },
    remove: (id) => db.prepare('DELETE FROM scores WHERE id = ?').run(id).changes,
    close: () => db.close(),
  };
}
