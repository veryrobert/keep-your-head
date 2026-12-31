/* Keep your head: the high scores. Answers kyh.robertfarrelly.com/api. The game itself is on GitHub Pages. Its tables make themselves. */
import './engine.js';
const E = globalThis.KYH.E;
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const hash = async (k) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('kyh:' + k)))].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const today = () => E.dayIndex(Date.now()) + 1;
const goodRow = (r) => r && int(r.y, -60000, 2101) && int(r.l, 0, 3) && int(r.ms, 0, 9999999) && /^[a-z0-9-]{2,40}$/.test(r.p) && Array.isArray(r.b) && r.b.length > 0 && r.b.length <= 200 && r.b.every((x) => int(x, 0, 5)) && (r.y < 2026) === r.b.some((x) => x > 0);

const TABLES = [
  "CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS scores (day INTEGER NOT NULL, id TEXT NOT NULL, sort INTEGER NOT NULL, y INTEGER NOT NULL, p TEXT NOT NULL, l INTEGER NOT NULL, ms INTEGER NOT NULL, PRIMARY KEY (day, id))",
  "CREATE INDEX IF NOT EXISTS by_sort ON scores (day, sort, id)",
  "CREATE TABLE IF NOT EXISTS flags (q TEXT PRIMARY KEY, n INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS reports (id TEXT NOT NULL, slug TEXT NOT NULL, PRIMARY KEY (id, slug))"
];
let made = null;
const tables = (db) => made || (made = db.batch(TABLES.map((x) => db.prepare(x))).catch((e) => { made = null; throw e; }));

const api = async (what, req, env) => {
  if (req.method !== 'POST') return J({ ok: false }, 405);
  const text = await req.text(); if (text.length > 3000) return J({ ok: false }, 413);
  let a; try { a = JSON.parse(text); } catch (e) { return J({ ok: false }, 400); }
  if (!a || typeof a.key !== 'string' || !/^[0-9a-f]{32}$/.test(a.key)) return J({ ok: false }, 400);
  const id = await hash(a.key), db = env.DB, day = (n) => int(n, Math.max(1, today() - 1), today());
  if (env.LIMIT) { const { success } = await env.LIMIT.limit({ key: id }); if (!success) return J({ ok: false, why: 'Slow down a little.' }, 429); }
  await tables(db);
  if (what === 'hello') { await db.prepare('SELECT 1').first(); return J({ ok: true, id }); }
  if (what === 'name') {
    const c = E.checkName(a.name); if (!c.ok) return J(c);
    const had = await db.prepare('SELECT id FROM players WHERE slug = ?').bind(c.key).first(); if (had && had.id !== id) return J({ ok: false, why: 'That name is taken.', taken: true });
    try { await db.prepare('INSERT INTO players (id, slug, name) VALUES (?1, ?2, ?3) ON CONFLICT (id) DO UPDATE SET slug = ?2, name = ?3').bind(id, c.key, c.name).run(); } catch (e) { return J({ ok: false, why: 'That name is taken.', taken: true }); }
    return J({ ok: true, name: c.name, key: c.key });
  }
  if (what === 'score') {
    if (!day(a.n) || !goodRow(a.row)) return J({ ok: false }, 400); if (!await db.prepare('SELECT 1 FROM players WHERE id = ?').bind(id).first()) return J({ ok: false }); const r = a.row;
    const x = await db.prepare('INSERT OR IGNORE INTO scores (day, id, sort, y, p, l, ms) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(a.n, id, E.sortKey(r.y, r.l, r.ms), r.y, r.p, r.l, r.ms).run();     // the first result of the day stands
    return J({ ok: true, already: !x.meta.changes });
  }
  if (what === 'mine') { if (!day(a.n)) return J({ ok: true, row: null }); const r = await db.prepare('SELECT y, p, l, ms FROM scores WHERE day = ? AND id = ?').bind(a.n, id).first(); return J({ ok: true, row: r ? { ...r, b: [] } : null }); }
  if (what === 'board') {
    if (!day(a.n)) return J({ ok: true, id, rows: [], total: 0, rank: 1 });
    const base = 'SELECT s.id, p.name, s.y, s.p, s.l, s.ms, s.sort FROM scores s JOIN players p ON p.id = s.id WHERE s.day = ?1 AND p.hidden = 0', own = await db.prepare('SELECT sort FROM scores WHERE day = ? AND id = ?').bind(a.n, id).first(), sort = own ? own.sort : int(a.y, -60000, 2026) && int(a.l, 0, 3) && int(a.ms, 0, 9999999) ? E.sortKey(a.y, a.l, a.ms) : null;
    const jobs = [db.prepare(base + ' ORDER BY s.sort, s.id LIMIT 10').bind(a.n), db.prepare('SELECT COUNT(*) AS n FROM scores s JOIN players p ON p.id = s.id WHERE s.day = ? AND p.hidden = 0').bind(a.n)];
    if (sort != null) jobs.push(db.prepare(base + ' AND s.sort < ?2 ORDER BY s.sort DESC, s.id DESC LIMIT 2').bind(a.n, sort), db.prepare(base + ' AND s.sort >= ?2 ORDER BY s.sort, s.id LIMIT 3').bind(a.n, sort), db.prepare('SELECT COUNT(*) AS n FROM scores s JOIN players p ON p.id = s.id WHERE s.day = ? AND p.hidden = 0 AND s.sort < ?').bind(a.n, sort));
    const r = await db.batch(jobs), rank = sort != null ? r[4].results[0].n + 1 : 1, out = new Map(); r[0].results.forEach((x, i) => out.set(x.id, { ...x, rank: i + 1 })); if (sort != null) { r[2].results.forEach((x, i) => { if (!out.has(x.id)) out.set(x.id, { ...x, rank: rank - 1 - i }); }); r[3].results.forEach((x, i) => { if (!out.has(x.id)) out.set(x.id, { ...x, rank: rank + i }); }); }
    return J({ ok: true, id, total: r[1].results[0].n, rank, rows: [...out.values()].map(({ sort, ...x }) => x) });
  }
  if (what === 'flag') { if (typeof a.q !== 'string' || !/^[a-z0-9-]{2,40}\/[a-z0-9]{1,6}$/.test(a.q)) return J({ ok: false }, 400); await db.prepare('INSERT INTO flags (q, n) VALUES (?, 1) ON CONFLICT (q) DO UPDATE SET n = n + 1').bind(a.q).run(); return J({ ok: true }); }
  if (what === 'report') { const c = E.checkName(a.name); if (!c.ok) return J({ ok: false }); await db.prepare('INSERT OR IGNORE INTO reports (id, slug) VALUES (?, ?)').bind(id, c.key).run(); const k = await db.prepare('SELECT COUNT(*) AS n FROM reports WHERE slug = ?').bind(c.key).first(); if (k.n >= 5) await db.prepare('UPDATE players SET hidden = 1 WHERE slug = ?').bind(c.key).run(); return J({ ok: true }); }
  if (what === 'forget') { await db.batch([db.prepare('DELETE FROM scores WHERE id = ?').bind(id), db.prepare('DELETE FROM reports WHERE id = ?').bind(id), db.prepare('DELETE FROM players WHERE id = ?').bind(id)]); return J({ ok: true }); }
  return J({ ok: false }, 404);
};
export default {
  async fetch(req, env) {
    const u = new URL(req.url); if (!u.pathname.startsWith('/api/')) return J({ ok: false }, 404);
    try { return await api(u.pathname.slice(5), req, env); } catch (e) { console.error(e); return J({ ok: false }, 500); }
  }
};
