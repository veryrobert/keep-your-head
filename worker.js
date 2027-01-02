/* Keep your head: serves the game at keepyourhead.club, and the high scores at /api there and at kyh.robertfarrelly.com, where GitHub Pages serves the game. Its tables make themselves. */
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
  /* day 0 is each player's best of any game, for the all time list. This fills it once, from the days before there was one. */
  "INSERT OR IGNORE INTO scores (day, id, sort, y, p, l, ms) SELECT 0, id, sort, y, p, l, ms FROM (SELECT id, MIN(sort) AS sort, y, p, l, ms FROM scores WHERE day > 0 GROUP BY id) WHERE NOT EXISTS (SELECT 1 FROM scores WHERE day = 0)",
  "CREATE TABLE IF NOT EXISTS flags (q TEXT PRIMARY KEY, n INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS votes (q TEXT NOT NULL, id TEXT NOT NULL, v INTEGER NOT NULL, c INTEGER NOT NULL, PRIMARY KEY (q, id))",
  "CREATE INDEX IF NOT EXISTS votes_by ON votes (id)",
  "CREATE TABLE IF NOT EXISTS tally (q TEXT PRIMARY KEY, u INTEGER NOT NULL, d INTEGER NOT NULL, c INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS ideas (n INTEGER PRIMARY KEY, day INTEGER NOT NULL, id TEXT NOT NULL, kind TEXT NOT NULL, what TEXT NOT NULL, answer TEXT NOT NULL, year TEXT NOT NULL, more TEXT NOT NULL)",
  "CREATE INDEX IF NOT EXISTS ideas_by ON ideas (id, day)",
  "CREATE TABLE IF NOT EXISTS counts (day INTEGER NOT NULL, k TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, k))",
  "CREATE TABLE IF NOT EXISTS ends (day INTEGER NOT NULL, y INTEGER NOT NULL, lv INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, y, lv))",
  /* how each question does: times asked, got wrong, ran out of time, took a last life */
  "CREATE TABLE IF NOT EXISTS asks (q TEXT PRIMARY KEY, n INTEGER NOT NULL, w INTEGER NOT NULL, o INTEGER NOT NULL, k INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS reports (id TEXT NOT NULL, slug TEXT NOT NULL, PRIMARY KEY (id, slug))"
];
let made = null;
const tables = (db) => made || (made = db.batch(TABLES.map((x) => db.prepare(x))).catch((e) => { made = null; throw e; }));

/* Counts are kept added up, one row a question, so opening the list does not read every vote. They are held for a minute. */
const count = (db, q) => db.prepare('INSERT OR REPLACE INTO tally (q, u, d, c) SELECT ?1, COALESCE(SUM(v = 1), 0), COALESCE(SUM(v = -1), 0), COALESCE(SUM(c), 0) FROM votes WHERE q = ?1').bind(q);
let counts = null, countsAt = 0;

const LEVELS = ['1. The Modern World', '2. Empires and Revolutions', '3. Knights and Tudors', '4. The Ancient World', '5. The Beginning', 'Got to the end'];
/* The totals, for whoever has the key. Only what the key scrambles to is here. */
const STATS = 'd130771e48826bd1c2f766495d695fe6fa1cf2f72e8e45f16cd56057c8c17bce';
const stats = async (u, db) => {
  const k = u.searchParams.get('k') || '', got = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k)))].map((x) => x.toString(16).padStart(2, '0')).join(''); if (got !== STATS) return J({ ok: false }, 404);
  await tables(db); const rows = (await db.prepare('SELECT day, k, n FROM counts ORDER BY day DESC').all()).results, days = new Map(), sum = {}; rows.forEach((r) => { if (!days.has(r.day)) days.set(r.day, {}); days.get(r.day)[r.k] = r.n; sum[r.k] = (sum[r.k] || 0) + r.n; });
  /* how far they got: how many games ended in each level, and the year half of them got past */
  const ends = (await db.prepare('SELECT day, y, lv, n FROM ends ORDER BY y DESC').all()).results, half = (l) => { const all = l.reduce((a, r) => a + r.n, 0); let c = 0; for (const r of l) { c += r.n; if (c * 2 >= all) return E.yearLabel(r.y); } return '-'; }, far = (h, l) => `<tr><th>${h}</th><td>${half(l)}</td><td>${l.length ? E.yearLabel(l[l.length - 1].y) : '-'}</td></tr>`, games = ends.reduce((a, r) => a + r.n, 0), per = [1, 2, 3, 4, 5, 6].map((v) => ends.reduce((a, r) => a + (r.lv === v ? r.n : 0), 0)), NAMES = LEVELS;
  /* the questions: which ended games, and which are got wrong most, once they have been asked a few times */
  const kills = (await db.prepare('SELECT q, n, w, o, k FROM asks WHERE k > 0 ORDER BY k DESC, w * 1.0 / n DESC LIMIT 20').all()).results, hard = (await db.prepare("SELECT q, n, w, o, k FROM asks WHERE n >= 5 AND w > 0 ORDER BY w * 1.0 / n DESC, w DESC LIMIT 20").all()).results, easy = (await db.prepare("SELECT COUNT(*) AS n FROM asks").first()).n, late = (r) => r.o ? `, ${r.o} ran out of time` : '', qs = (l, say) => l.length ? `<ol>${l.map((r) => `<li data-q="${r.q}"><b>${r.q}</b><i></i><span>${say(r)}</span></li>`).join('')}</ol>` : '<p>None yet.</p>';
  const f = (n) => (n || 0).toLocaleString('en-IE'), date = (d) => new Date(Date.parse(E.EPOCH) + (d - 1) * 864e5).toLocaleDateString('en-IE', { day: 'numeric', month: 'short', timeZone: 'UTC' }), each = (p, n) => n ? ((p || 0) / n).toFixed(1) : '-', tr = (h, o, n) => `<tr><th>${h}</th><td>${f(o.visit)}</td><td>${f(o.new)}</td><td>${f(o.play)}</td><td>${f(o.end)}</td><td>${f(o.random)}</td><td>${each(o.play, n)}</td></tr>`;
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>Keep your head: visits</title><style>body{margin:0 auto;max-width:560px;padding:24px 20px;background:#0c0a0f;color:#fffdf4;font:16px/24px ui-monospace,Menlo,monospace}h1,h2{font-size:20px;font-weight:400}h2{margin:36px 0 8px;font-size:16px}table{width:100%;border-collapse:collapse}th,td{padding:7px 0;text-align:right;font-weight:400}th:first-child{text-align:left}td{padding-left:12px}thead th{font-size:13px;padding-left:12px}tbody:not(.flat) tr:first-child>*{color:#ffc53d;padding-bottom:16px}p{font-size:14px}ol{margin:0;padding:0;list-style:none}li{padding:12px 0;border-top:1px solid #3a3640}li b{display:block;font-weight:400}li i{display:block;font-style:normal;color:#8fd0a5}li span{display:block;font-size:14px;color:#ffc53d}</style><h1>Keep your head</h1><table><thead><tr><th></th><th>People</th><th>New</th><th>Plays</th><th>Done</th><th>Random</th><th>Each</th></tr></thead><tbody>${tr('In all', sum, sum.new)}${[...days].slice(0, 60).map(([d, o]) => tr(date(d), o, o.visit)).join('')}</tbody></table><h2>Where games ended</h2><table><tbody class="flat">${NAMES.map((t, i) => `<tr><th>${t}</th><td>${f(per[i])}</td><td>${games ? Math.round(per[i] / games * 100) : 0}%</td></tr>`).join('')}</tbody></table><h2>Year they got to</h2><table><thead><tr><th></th><th>Typical</th><th>Oldest</th></tr></thead><tbody>${far('In all', ends)}${[...new Set(ends.map((r) => r.day))].sort((a, b) => b - a).slice(0, 60).map((d) => far(date(d), ends.filter((r) => r.day === d))).join('')}</tbody></table><h2>Questions that ended games</h2>${qs(kills, (r) => `Ended ${r.k} game${r.k > 1 ? 's' : ''}. ${r.w} of ${r.n} got it wrong${late(r)}`)}<h2>Got wrong the most</h2>${qs(hard, (r) => `${Math.round(r.w / r.n * 100)}% wrong, ${r.w} of ${r.n}${late(r)}`)}<p>A question needs to have been asked 5 times to be in the second list. ${f(easy)} different ones have been asked so far.</p><p>Typical is the middle one: about half of games got further back than that. People are counted once a day on each device. New is their first time. Done is games finished. Each is the average number of games a person started, and counts people who only looked. This device is not counted now that you have opened this page.</p><script>try{localStorage.setItem('kyh1.mine','1')}catch(e){}window.KYH={}</script><script src="/deck-1.js"></script><script src="/deck-2.js"></script><script>var B={order:'Bonus: put these in order',moment:'Bonus: moment in time',who:'Bonus: guess who',legend:'Bonus: fact or legend',fact:'Bonus: fact or legend',life:'Bonus: win a life back'};document.querySelectorAll('[data-q]').forEach(function(l){var p=l.dataset.q.split('/'),b=l.querySelector('b');if(p[0]==='bonus'){b.textContent=B[p[1]]||'Bonus: '+p[1];return}var d=KYH.deck&&KYH.deck[p[0]],q=d&&d.q.find(function(x){return String(x[8])===p[1]});if(q){b.textContent=q[1];l.querySelector('i').textContent=q[2]}})</script></html>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
};
const api = async (what, req, env) => {
  if (req.method !== 'POST') return J({ ok: false }, 405);
  const text = await req.text(); if (text.length > 3000) return J({ ok: false }, 413);
  let a; try { a = JSON.parse(text); } catch (e) { return J({ ok: false }, 400); }
  if (!a || typeof a.key !== 'string' || !/^[0-9a-f]{32}$/.test(a.key)) return J({ ok: false }, 400);
  const id = await hash(a.key), db = env.DB, day = (n) => int(n, Math.max(1, today() - 1), today());
  if (env.LIMIT) { const { success } = await env.LIMIT.limit({ key: id }); if (!success) return J({ ok: false, why: 'Slow down a little.' }, 429); }
  await tables(db);
  if (what === 'count') { if (!['visit', 'play', 'end', 'random'].includes(a.k)) return J({ ok: false }, 400); const up = (k) => db.prepare('INSERT INTO counts (day, k, n) VALUES (?, ?, 1) ON CONFLICT (day, k) DO UPDATE SET n = n + 1').bind(today(), k); const far = a.k === 'end' && int(a.y, -60000, 2101) && int(a.lv, 1, 6) ? [db.prepare('INSERT INTO ends (day, y, lv, n) VALUES (?, ?, ?, 1) ON CONFLICT (day, y, lv) DO UPDATE SET n = n + 1').bind(today(), a.y, a.lv)] : []; const l = a.k === 'end' && Array.isArray(a.a) ? a.a.slice(0, 40).filter((x) => Array.isArray(x) && typeof x[0] === 'string' && /^([a-z0-9-]{2,40}\/[0-9]{1,4}|bonus\/[a-z]{2,10})$/.test(x[0]) && int(x[1], 0, 2)) : [], asked = l.map(([q, r], i) => db.prepare('INSERT INTO asks (q, n, w, o, k) VALUES (?1, 1, ?2, ?3, ?4) ON CONFLICT (q) DO UPDATE SET n = n + 1, w = w + ?2, o = o + ?3, k = k + ?4').bind(q, r ? 1 : 0, r === 2 ? 1 : 0, a.lost === true && r && i === l.length - 1 ? 1 : 0)); await db.batch(a.k === 'visit' && a.first ? [up('visit'), up('new')] : [up(a.k), ...far, ...asked]); return J({ ok: true }); }
  if (what === 'hello') { await db.prepare('SELECT 1').first(); return J({ ok: true, id }); }
  if (what === 'name') {
    const c = E.checkName(a.name); if (!c.ok) return J(c);
    const had = await db.prepare('SELECT id FROM players WHERE slug = ?').bind(c.key).first(); if (had && had.id !== id) return J({ ok: false, why: 'That name is taken.', taken: true });
    try { await db.prepare('INSERT INTO players (id, slug, name) VALUES (?1, ?2, ?3) ON CONFLICT (id) DO UPDATE SET slug = ?2, name = ?3').bind(id, c.key, c.name).run(); } catch (e) { return J({ ok: false, why: 'That name is taken.', taken: true }); }
    return J({ ok: true, name: c.name, key: c.key });
  }
  if (what === 'score') {
    if (a.n !== 0 && !day(a.n) || !goodRow(a.row)) return J({ ok: false }, 400); if (!await db.prepare('SELECT 1 FROM players WHERE id = ?').bind(id).first()) return J({ ok: false }); const r = a.row;
    /* 0 is a game after the first of the day: it can be somebody's best of any day, and nothing else */
    const x = a.n === 0 ? { meta: { changes: 1 } } : await db.prepare('INSERT OR IGNORE INTO scores (day, id, sort, y, p, l, ms) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(a.n, id, E.sortKey(r.y, r.l, r.ms), r.y, r.p, r.l, r.ms).run();     // the first result of the day stands
    if (x.meta.changes) await db.prepare('INSERT INTO scores (day, id, sort, y, p, l, ms) VALUES (0, ?, ?, ?, ?, ?, ?) ON CONFLICT (day, id) DO UPDATE SET sort = excluded.sort, y = excluded.y, p = excluded.p, l = excluded.l, ms = excluded.ms WHERE excluded.sort < scores.sort').bind(id, E.sortKey(r.y, r.l, r.ms), r.y, r.p, r.l, r.ms).run();     // and their best of any day
    return J({ ok: true, already: !x.meta.changes });
  }
  if (what === 'mine') { if (!day(a.n)) return J({ ok: true, row: null }); const r = await db.prepare('SELECT y, p, l, ms FROM scores WHERE day = ? AND id = ?').bind(a.n, id).first(); return J({ ok: true, row: r ? { ...r, b: [] } : null }); }
  if (what === 'board') {
    if (a.n !== 0 && !day(a.n)) return J({ ok: true, id, rows: [], total: 0, rank: 1 });
    const base = 'SELECT s.id, p.name, s.y, s.p, s.l, s.ms, s.sort FROM scores s JOIN players p ON p.id = s.id WHERE s.day = ?1 AND p.hidden = 0', own = await db.prepare('SELECT sort FROM scores WHERE day = ? AND id = ?').bind(a.n, id).first(), sort = own ? own.sort : int(a.y, -60000, 2101) && int(a.l, 0, 3) && int(a.ms, 0, 9999999) ? E.sortKey(a.y, a.l, a.ms) : null;
    const jobs = [db.prepare(base + ' ORDER BY s.sort, s.id LIMIT ' + (a.full === true ? 100 : 10)).bind(a.n), db.prepare('SELECT COUNT(*) AS n FROM scores s JOIN players p ON p.id = s.id WHERE s.day = ? AND p.hidden = 0').bind(a.n)];
    if (sort != null) jobs.push(db.prepare(base + ' AND s.sort < ?2 ORDER BY s.sort DESC, s.id DESC LIMIT 2').bind(a.n, sort), db.prepare(base + ' AND s.sort >= ?2 ORDER BY s.sort, s.id LIMIT 3').bind(a.n, sort), db.prepare('SELECT COUNT(*) AS n FROM scores s JOIN players p ON p.id = s.id WHERE s.day = ? AND p.hidden = 0 AND s.sort < ?').bind(a.n, sort));
    const r = await db.batch(jobs), rank = sort != null ? r[4].results[0].n + 1 : 1, out = new Map(); r[0].results.forEach((x, i) => out.set(x.id, { ...x, rank: i + 1 })); if (sort != null) { r[2].results.forEach((x, i) => { if (!out.has(x.id)) out.set(x.id, { ...x, rank: rank - 1 - i }); }); r[3].results.forEach((x, i) => { if (!out.has(x.id)) out.set(x.id, { ...x, rank: rank + i }); }); }
    /* and among all the plays, name or no name: that day's, or every one there has been. By the year alone */
    const y = sort == null ? -99999 : Math.floor(Math.floor(sort / 1e7) / 4) - 60000, all = await db.prepare("SELECT (SELECT COALESCE(SUM(n), 0) FROM counts WHERE k = 'play' AND (?1 = 0 OR day = ?1)) AS f, (SELECT COALESCE(SUM(n), 0) FROM ends WHERE y < ?2 AND (?1 = 0 OR day = ?1)) AS b").bind(a.n, y).first();
    return J({ ok: true, id, all: { rank: all.b + 1, of: all.f }, total: r[1].results[0].n, rank, rows: [...out.values()].map(({ sort, ...x }) => x) });
  }
  if (what === 'flag') { if (typeof a.q !== 'string' || !/^[a-z0-9-]{2,40}\/[a-z0-9]{1,6}$/.test(a.q)) return J({ ok: false }, 400); await db.prepare('INSERT INTO flags (q, n) VALUES (?, 1) ON CONFLICT (q) DO UPDATE SET n = n + 1').bind(a.q).run(); return J({ ok: true }); }
  if (what === 'report') { const c = E.checkName(a.name); if (!c.ok) return J({ ok: false }); await db.prepare('INSERT OR IGNORE INTO reports (id, slug) VALUES (?, ?)').bind(id, c.key).run(); const k = await db.prepare('SELECT COUNT(*) AS n FROM reports WHERE slug = ?').bind(c.key).first(); if (k.n >= 5) await db.prepare('UPDATE players SET hidden = 1 WHERE slug = ?').bind(c.key).run(); return J({ ok: true }); }
  if (what === 'vote') {
    if (typeof a.q !== 'string' || !/^[a-z0-9-]{2,40}\/[0-9]{1,4}$/.test(a.q) || !int(a.v, -1, 1) || !int(a.c, 0, 1)) return J({ ok: false }, 400);
    await db.batch([a.v || a.c ? db.prepare('INSERT OR REPLACE INTO votes (q, id, v, c) VALUES (?, ?, ?, ?)').bind(a.q, id, a.v, a.c) : db.prepare('DELETE FROM votes WHERE q = ? AND id = ?').bind(a.q, id), count(db, a.q)]); countsAt = 0; return J({ ok: true });
  }
  if (what === 'votes') { if (!counts || Date.now() - countsAt > 60000) { counts = (await db.prepare('SELECT q, u, d, c FROM tally WHERE u + d + c > 0').all()).results.map((x) => [x.q, [x.u, x.d, x.c]]); countsAt = Date.now(); } return J({ ok: true, rows: counts }); }
  if (what === 'suggest') {
    const t = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n) : '', o = [t(a.what, 140), t(a.right, 60), t(a.when, 60), t(a.more, 280)]; if (!['scene', 'question'].includes(a.kind) || !o[0]) return J({ ok: false, drop: true });
    const n = await db.prepare('SELECT COUNT(*) AS n FROM ideas WHERE id = ? AND day = ?').bind(id, today()).first(); if (n.n >= 10) return J({ ok: false, drop: true });
    await db.prepare('INSERT INTO ideas (day, id, kind, what, answer, year, more) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(today(), id, a.kind, ...o).run(); return J({ ok: true });
  }
  if (what === 'forget') { const mine = (await db.prepare('SELECT q FROM votes WHERE id = ?').bind(id).all()).results; for (let i = 0; i < mine.length; i += 40) await db.batch(mine.slice(i, i + 40).flatMap((x) => [db.prepare('DELETE FROM votes WHERE q = ? AND id = ?').bind(x.q, id), count(db, x.q)])); countsAt = 0; await db.batch([db.prepare('DELETE FROM scores WHERE id = ?').bind(id), db.prepare('DELETE FROM reports WHERE id = ?').bind(id), db.prepare('DELETE FROM ideas WHERE id = ?').bind(id), db.prepare('DELETE FROM players WHERE id = ?').bind(id)]); return J({ ok: true }); }
  return J({ ok: false }, 404);
};
export default {
  async fetch(req, env) {
    const u = new URL(req.url); if (u.hostname.startsWith('www.') || u.hostname.endsWith('keepyourhead.club') && u.protocol === 'http:') { u.protocol = 'https:'; u.hostname = u.hostname.replace(/^www\./, ''); return Response.redirect(u.href, 302); } if (!u.pathname.startsWith('/api/')) return env.ASSETS.fetch(/^\/(scores(\/top-100)?(\/all-time)?|cards|random|q\/[a-z0-9-]+\/\d+)\/?$/.test(u.pathname) ? new Request(new URL('/', u), req) : req);     // the pages with an address of their own are the same page: the game reads which
    if (u.pathname === '/api/stats' && req.method === 'GET') try { return await stats(u, env.DB); } catch (e) { console.error(e); return J({ ok: false }, 500); }
    try { return await api(u.pathname.slice(5), req, env); } catch (e) { console.error(e); return J({ ok: false }, 500); }
  }
};
