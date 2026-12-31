/* Keep your head: the rules. Pure logic, no DOM. Runs in node and in the browser as KYH.E.
   Internal years: AD y = y, n BC = 1 - n. A game starts in 2026 and counts years back. */
(function (root) {
  const KYH = root.KYH = root.KYH || {};
  const E = KYH.E = {};
  E.START = Math.max(2026, Math.min(2100, new Date().getFullYear()));       // games start in the year it is now
  E.EPOCH = '2026-12-31';                                 // game no. 1
  E.CAPS = [150, 250, 300, 400, 550, 750, 1100];          // how far the rarest answer aims, by question
  E.SHARE = { 1: .4, 2: .5, 3: .6, 4: .8, 5: 1 };         // 1 = most people say it, 5 = hardly anyone
  E.BANDS = { 1: 'Most people say it', 2: 'Well known', 3: 'Good', 4: 'Rare', 5: 'Hardly anyone' };
  E.LIVES = 3;
  E.ASK_MAX = 4;                                          // more names than this and we ask for a fuller answer

  /* ---------- years ---------- */
  E.yearLabel = (y) => y <= -9999 ? (1 - y).toLocaleString('en-IE') + ' BC' : y <= 0 ? (1 - y) + ' BC' : y < 1000 ? 'AD ' + y : String(y);
  /* What a fall aims at. Where it really ends is a scene: see landing(). */
  E.LAST = { 1: 440, 2: 600, 3: 900, 4: 2000, 5: 4500 };    // question seven has its own aims
  E.fall = (qIndex, band) => qIndex === 6 ? E.LAST[band] : Math.round(E.CAPS[qIndex] * E.SHARE[band]);

  /* ---------- the day, by Dublin's calendar ---------- */
  const dublin = (typeof Intl !== 'undefined') ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Dublin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }) : null;
  const parts = (ms) => { const o = {}; dublin.formatToParts(new Date(ms)).forEach((p) => { o[p.type] = p.value; }); return o; };
  E.dublinDate = (ms) => { const p = parts(ms); return p.year + '-' + p.month + '-' + p.day; };
  E.dayIndex = (ms) => Math.max(0, Math.round((Date.parse(E.dublinDate(ms) + 'T00:00:00Z') - Date.parse(E.EPOCH + 'T00:00:00Z')) / 86400000));
  E.msToNextDay = (ms) => { const today = E.dayIndex(ms); let lo = ms, hi = ms + 26 * 3600000; while (hi - lo > 500) { const mid = (lo + hi) / 2; if (E.dayIndex(mid) > today) hi = mid; else lo = mid; } return Math.round(hi - ms); };

  /* ---------- reading what was typed ---------- */
  const WORDS = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12, twelth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15, sixteenth: 16, seventeenth: 17, eighteenth: 18, nineteenth: 19, twentieth: 20, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20 };
  const ROMAN = /^(?=[ivxl])(xl|l?x{0,3})(ix|iv|v?i{0,3})$/;
  const roman = (s) => { const v = { i: 1, v: 5, x: 10, l: 50 }; let n = 0; for (let i = 0; i < s.length; i++) { const a = v[s[i]], b = v[s[i + 1]] || 0; n += a < b ? -a : a; } return n; };
  const LETTERS = { 'æ': 'ae', 'œ': 'oe', 'ø': 'o', 'ß': 'ss', 'ł': 'l', 'đ': 'd', 'ð': 'd', 'þ': 'th', 'ı': 'i', 'ħ': 'h' };
  const TITLES = new Set(['king', 'queen', 'sir', 'dame', 'lord', 'lady', 'emperor', 'empress', 'pope', 'saint', 'president', 'prime', 'minister', 'tsar', 'czar', 'tzar', 'tsarina', 'captain', 'capt', 'general', 'gen', 'dr', 'doctor', 'mr', 'mrs', 'ms', 'miss', 'prince', 'princess', 'pharaoh', 'chancellor']);
  /* Steps 1: capitals, accents, punctuation, "the", numerals. Titles are handled separately, by bare(). */
  E.norm = (s) => {
    let x = String(s == null ? '' : s).toLowerCase().replace(/[æœøßłđðþıħ]/g, (c) => LETTERS[c]).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    x = x.replace(/&/g, ' and ').replace(/['\u2018\u2019\u02bc`\u00b4]/g, '').replace(/\b([a-z])\.(?=[a-z]\b)/g, '$1').replace(/[^a-z0-9]+/g, ' ').trim();
    x = x.replace(/\b(\d+)(st|nd|rd|th)\b/g, '$1').replace(/([a-z])(\d)/g, '$1 $2').replace(/(\d)([a-z])/g, '$1 $2');
    const t = x.split(' ').filter((w) => w && w !== 'the');
    if (!t.length) return x;
    return t.map((w, i) => w in WORDS ? WORDS[w] : i && ROMAN.test(w) ? roman(w) : w === 'st' ? 'saint' : w === 'mt' ? 'mount' : w).join(' ');
  };
  /* The same with leading titles and "battle of" taken off, as long as a name is left. */
  const bare = (n) => {
    let t = n.split(' ');
    while (t.length > 1 && TITLES.has(t[0]) && !/^\d+$/.test(t[1])) t = t.slice(1);
    if (t.length > 2 && t[1] === 'of' && /^(battle|siege)$/.test(t[0])) t = t.slice(2);
    return t.join(' ');
  };
  const key = (n) => n.replace(/ /g, '');
  const GENERIC = new Set('war wars canal ocean sea river island islands mountain mountains city republic kingdom empire revolution treaty act battle bridge palace castle tower church temple cathedral abbey great elder younger conqueror junior senior jr sr minor major union states north south east west pact league party company century dynasty house hall museum crisis uprising rebellion rising plot affair scandal games day pyramid pyramids square gate wall lake bay cape gulf desert forest park street road station airport museum school college university army navy fleet ship machine engine show novel book play opera symphony bible code project mission programme program'.split(' '));
  /* Ways to say a name that nobody wrote down: the surname, "Henry" for Henry VIII, "Alfred" for Alfred the Great. */
  const derived = (name) => {
    const n = E.norm(name), b = bare(n), out = new Set(), t = b.split(' ');
    const numbered = /^\d+$/.test(t[t.length - 1]);
    if (t.length > 1 && numbered) out.add(t.slice(0, -1).join(' '));
    if (/^\S+ the \S/i.test(String(name).trim()) && t.length > 1) out.add(t[0]);
    if (t.length > 2) { const mid = t.filter((w, i) => i === 0 || i === t.length - 1 || w.length > 1); if (mid.length < t.length) out.add(mid.join(' ')); }
    if (t.length > 1 && !numbered && !t.includes('of') && !t.includes('and') && !/ the /i.test(name)) { const l = t[t.length - 1]; if (l.length >= 4 && !GENERIC.has(l)) out.add(l); }
    if (t.length === 2 && /^(river|mount|lake|loch|lough)$/.test(t[0])) { out.add(t[1]); out.add(t[1] + ' ' + t[0]); }
    out.delete(''); return [...out];
  };
  const cache = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  const index = (q) => {
    if (cache && cache.has(q)) return cache.get(q);
    const mk = (list) => (list || []).map((a) => {
      const n = E.norm(a.n), alts = (a.alt || []).map(E.norm).filter(Boolean);
      return { a, name: key(n), raw: new Set([n, ...alts].map(key)), bare: new Set([n, ...alts].map((x) => key(bare(x)))), extra: new Set(derived(a.n).map(key)) };
    });
    const ix = { right: mk(q.answers), wrong: mk(q.wrong) };
    ix.right.concat(ix.wrong).forEach((e) => { e.all = new Set([...e.raw, ...e.bare, ...e.extra]); });
    if (cache) cache.set(q, ix);
    return ix;
  };
  /* Edits between two words; swapping two neighbours counts as one. Gives up above max. */
  E.distance = (a, b, max = 2) => {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let p2 = null, p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const c = [i]; let low = i;
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        c.push(v); low = Math.min(low, v);
      }
      if (low > max && i > 1) return max + 1;
      p2 = p; p = c;
    }
    return p[b.length];
  };
  E.typosAllowed = (name) => { const n = name.replace(/\d/g, '').length; return n <= 4 ? 0 : n <= 7 ? 1 : 2; };
  const digits = (s) => (s.match(/\d+/g) || []).join(',');
  const nearest = (list, forms) => {
    let best = 9, hits = [], keys = [];
    for (const e of list) {
      let d = 9, on = '';
      for (const f of forms) for (const k of e.all) { const max = E.typosAllowed(k); if (!max || digits(k) !== digits(f)) continue; const v = E.distance(f, k, max); if (v <= max && v < d) { d = v; on = k; } }
      if (d < best) { best = d; hits = [e]; keys = [on]; } else if (d === best && d < 9) { hits.push(e); keys.push(on); }
    }
    return { best, hits, one: new Set(keys).size === 1 };
  };
  /* A famous name wins over an obscure namesake, and a slip of the finger never earns the rarer of two. */
  const plain = (hits, typo) => { if (hits.length < 2) return hits; const low = Math.min(...hits.map((e) => e.a.b)), l = hits.filter((e) => e.a.b === low); return l.length === 1 && (typo || (low <= 2 && hits.every((e) => e === l[0] || e.a.b >= 4))) ? l : hits; };
  const settle = (found, typo) => settled(plain(found, typo), typo), settled = (hits, typo) => hits.length === 1 ? { kind: 'right', answer: hits[0].a, typo: !!typo } : { kind: 'ask', options: hits.map((e) => e.a), many: hits.length > E.ASK_MAX };
  /* Real words that are one letter away from somebody. */
  const EVERYDAY = new Set('horse horses house river water mary john bread beer wine ship ships sword swords table stone north south east west green brown black white money paper music school church castle train plane sheep mouse night light death birth peace world people women woman child green mother father brother sister nothing something anything pizza computer internet football'.split(' '));
  /* Last of all, words people put round a name: "County Cork", "River Thames", "RMS Oceanic", "Han dynasty", "a lion", "lions". Exact names only. */
  const FRONT = /^(a|an|some|county|co|operation|rms|ss|hms|uss|river|lake|mount|isle of|island of|city of|town of|kingdom of|planet|clan|god|goddess|earl of|duke of|count of|lord of|field marshal|marshal|admiral|colonel|major|lieutenant|cardinal|archbishop|bishop|abbot|father|sister|brother|general|saint) /, BACK = / (river|sea|ocean|county|city|town|island|islands|dynasty|clan|tribe|people|peoples|empire|kingdom|abbey|castle|mountains|desert|campaign|landings)$/;
  const extraWords = (ix, n) => {
    const tries = new Set(); let x = n; for (let i = 0; i < 2 && FRONT.test(x); i++) tries.add(x = x.replace(FRONT, '')); [n, ...tries].forEach((t) => { if (BACK.test(t)) tries.add(t.replace(BACK, '')); }); [n, ...tries].forEach((t) => { if (/[a-z]{3}s$/.test(t)) { tries.add(t.slice(0, -1)); if (/es$/.test(t)) tries.add(t.slice(0, -2)); if (/ies$/.test(t)) tries.add(t.slice(0, -3) + 'y'); } else if (/[a-z]{3}$/.test(t)) tries.add(t + 's'); });
    for (const t of tries) { const k = key(t); if (k.length < 3 && !/\d/.test(k)) continue; let h = ix.right.filter((e) => e.raw.has(k)); if (!h.length) h = ix.right.filter((e) => e.bare.has(k) || e.extra.has(k)); if (h.length) return settle(h); h = ix.wrong.filter((e) => e.raw.has(k) || e.bare.has(k)); if (h.length) return { kind: 'wrong', known: h[0].a }; }
    const k = key(n); if (k.length < 4) return null; const cut = ix.right.filter((e) => { const m = E.norm(e.a.n); return BACK.test(m) && key(m.replace(BACK, '')) === k; }); return cut.length ? settle(cut) : null;
  };
  E.match = (q, text) => {
    const n = E.norm(text), ix = index(q), raw = key(n), b = key(bare(n));
    if (!raw) return { kind: 'wrong', empty: true };
    let h = ix.right.filter((e) => e.name === raw); if (h.length === 1) return settle(h);
    h = ix.right.filter((e) => e.raw.has(raw)); if (h.length) return settle(h);
    h = ix.wrong.filter((e) => e.raw.has(raw)); if (h.length) return { kind: 'wrong', known: h[0].a };
    h = ix.right.filter((e) => e.bare.has(raw) || e.raw.has(b) || e.bare.has(b)); if (h.length) return settle(h);
    h = ix.wrong.filter((e) => e.bare.has(raw) || e.raw.has(b) || e.bare.has(b)); if (h.length) return { kind: 'wrong', known: h[0].a };
    h = ix.right.filter((e) => e.extra.has(raw) || e.extra.has(b)); if (h.length) return settle(h);
    h = ix.wrong.filter((e) => e.extra.has(raw) || e.extra.has(b)); if (h.length) return { kind: 'wrong', known: h[0].a };
    const forms = EVERYDAY.has(raw) ? [] : raw === b ? [raw] : [raw, b], r = nearest(ix.right, forms), w = nearest(ix.wrong, forms);
    if (w.hits.length && w.best < r.best) return { kind: 'wrong', known: w.hits[0].a };
    if (r.hits.length) return r.one ? settle(r.hits, true) : settled(r.hits, true);
    const loose = extraWords(ix, n); if (loose) return loose;
    return { kind: 'wrong' };
  };

  /* ---------- the road ---------- */
  const mix = (a, b, c, d) => { let h = 2166136261; for (const v of [a, b, c, d]) { h = Math.imul(h ^ (v | 0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); h ^= h >>> 15; } return (h >>> 0) / 4294967296; };
  /* Some days run deeper: the date stretches the last three falls by .8 to 1.5. */
  E.stretch = (day) => .8 + .7 * mix(day, 5, 77, 1);
  E.aim = (day, qIndex, band) => E.fall(qIndex, band) * (qIndex >= 4 ? E.stretch(day) : 1);
  E.DEEP = { past: -3999, from: -2999 };                  // an aim beyond 4000 BC draws from everything older than 3000 BC
  /* Who somebody is, however old they are this time: "Napoleon, aged nine" is still Napoleon. */
  E.people = (s) => { const w = E.norm(String(s.who || '').split(',')[0]) || s.id; return s.person ? [E.norm(s.person), w] : [w]; };
  /* Where the five kinds of answer lead from one place, on one day, at one question. Falls end at events, never between them.
     - Only older places count, so nobody sees the same one twice and nobody gets back to Chatham.
     - Nobody already met is met again (met = the scenes this player has been to).
     - Each band draws from the years between .6 and 1.5 times its aim, and .85 to 1.2 from the fourth question on, so that luck does not outweigh the answer. The day moves the draw.
     - The five draws are put in order, so a rarer answer always goes further than a commoner one.
     - The oldest years are held back for the questions still to come (five for each), so there is always somewhere left to fall.
     Each year's chance is its own, so taking one person out changes nothing for anybody who was not going to meet them. */
  E.landings = (day, qIndex, scene, scenes, met) => {
    const seen = new Set((met || []).concat([scene]).filter(Boolean).flatMap(E.people)), all = (scenes || KYH.scenes || []).filter((s) => s.year < scene.year && !E.people(s).some((p) => seen.has(p)));
    const years = [...new Set(all.map((s) => s.year))].sort((a, b) => b - a); if (!years.length) return null;
    const open = years.slice(0, Math.max(Math.min(5, years.length), years.length - 5 * (E.CAPS.length - 1 - qIndex))), n = open.length, spot = E.hash(scene.id), taken = [], fixed = {};
    for (let b = 1; b <= 5; b++) {
      const aim = E.aim(day, qIndex, b), deep = scene.year - aim < E.DEEP.past; let l = [];
      if (deep) open.forEach((y, i) => { if (y < E.DEEP.from && !taken.includes(i)) l.push(i); });
      for (let lo = qIndex >= 3 ? .85 : .6, hi = qIndex >= 3 ? 1.2 : 1.5, k = 0; k < 16 && !l.length; k++, lo *= .8, hi *= 1.25) open.forEach((y, i) => { const d = scene.year - y; if (d >= aim * lo && d <= aim * hi && !taken.includes(i)) l.push(i); });
      /* The first fall is the only way to some of the newest scenes, so there they take strict turns: each comes up once a round. */
      if (qIndex === 0 && l.length) {
        const turn = all.filter((s) => l.includes(open.indexOf(s.year))), round = Math.floor(day / turn.length), v = (s) => mix(round, b, E.hash(s.id), spot), s = turn.sort((x, y) => v(x) - v(y) || (x.id < y.id ? -1 : 1))[((day % turn.length) + turn.length) % turn.length];
        taken.push(open.indexOf(s.year)); fixed[s.year] = s; continue;
      }
      let best = -1, top = -1; l.forEach((i) => { const v = mix(day, qIndex * 8 + b, open[i], spot); if (v > top) { top = v; best = i; } }); if (best >= 0) taken.push(best);
    }
    for (let i = n - 1; i >= 0 && taken.length < Math.min(5, n); i--) if (!taken.includes(i)) taken.push(i);
    const at = taken.sort((x, y) => x - y); while (at.length < 5) at.push(at[at.length - 1]);
    return at.map((i) => { if (fixed[open[i]]) return fixed[open[i]]; let top = -1, best = null; all.forEach((s) => { if (s.year !== open[i]) return; const v = mix(day, 97, E.hash(s.id), 3); if (v > top || (v === top && s.id < best.id)) { top = v; best = s; } }); return best; });
  };
  E.landing = (day, qIndex, scene, band, scenes, met) => { const l = E.landings(day, qIndex, scene, scenes, met); return l ? l[band - 1] : null; };
  E.startScene = (scenes) => (scenes || KYH.scenes || []).find((s) => s.id === 'chatham') || (scenes || KYH.scenes || []).slice().sort((a, b) => b.year - a.year)[0] || null;

  /* ---------- which question ---------- */
  const sorted = { of: null, by: {} };
  const span = (q) => Math.max(0, q.to - q.from);
  E.eligible = (scene, q) => q.scenes && q.scenes.length ? q.scenes.includes(scene.id) : q.from <= scene.year && scene.year <= q.to;
  /* A place's questions in the order they are asked there on a given day. Questions written for the scene come first,
     then the narrowest periods. The better half (at least four) take turns by day; the rest follow if those run out. */
  E.questionOrder = (scene, seed, questions) => {
    const own = (q) => q.scenes && q.scenes.length && q.scenes.length <= 6 ? 0 : 1, by = (a, b) => own(a) - own(b) || span(a) - span(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    const all = questions || KYH.questions || [], k = scene.id + '/' + scene.year + '/' + all.length; if (sorted.of !== all) { sorted.of = all; sorted.by = {}; }
    const l = sorted.by[k] || (sorted.by[k] = all.filter((q) => E.eligible(scene, q)).sort(by)), n = scene.id === 'chatham' ? l.length : Math.min(l.length, Math.max(4, Math.ceil(l.length / 2)));
    if (!n) return [];
    const at = (((seed | 0) + E.hash(scene.id)) % n + n) % n;
    return [...l.slice(at, n), ...l.slice(0, at), ...l.slice(n)];
  };
  E.hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 1000003; return h; };
  /* The first of those not asked yet, so two players who meet the same place on the same day are asked the same thing.
     Out of period is a last resort, and the tests check that it never happens with the real packs. */
  /* The game is about people and events. A question that only wants a name off a map comes up once a game at most, while anything else is left. */
  const MAP = /^Name (a|an|one of|something|the) ?(the |old |ancient |capital |independent |large |old British |African |Caribbean |Scottish |Irish |English |South American |town or |European )*(town|city|cities|county|country|island|kingdom|state|states|province|port|river|lake|sea|desert|mountain|castle|land|place|hill|part of France|cathedral city|Roman road|Roman town|region|abbey|royal palace|kingdom or people|thirteen|31 states|48 states|45 states|name on the map)/i;
  E.isMap = (q) => !!q && (typeof q.map === 'boolean' ? q.map : MAP.test(q.text) && !/battle|war |legend|Arthur|Maya god|occupied|treasure/i.test(q.text));
  /* Two lists that share a third of the shorter one are the same question twice. */
  const names = new WeakMap(), keys = (q) => names.get(q) || names.set(q, new Set(q.answers.map((a) => key(E.norm(a.n))))).get(q);
  const pairs = new WeakMap(), alike = (p, x) => { let m = pairs.get(p); if (!m) pairs.set(p, m = new Map()); if (!m.has(x)) m.set(x, overlap(p, x)); return m.get(x); }, overlap = (p, x) => { const a = keys(p), b = keys(x), [s, l] = a.size < b.size ? [a, b] : [b, a]; let n = 0; s.forEach((k) => { if (l.has(k)) n++; }); return n >= 5 && n >= s.size / 3; };
  E.questionFor = (scene, usedIds, seed, questions) => {
    const all = questions || KYH.questions || [], used = usedIds || [], free = E.questionOrder(scene, seed, all).filter((x) => !used.includes(x.id)), had = used.some((id) => E.isMap(E.questionById(id, all))), past = used.map((id) => E.questionById(id, all)).filter(Boolean), fresh = (x) => !past.some((p) => alike(p, x)), q = (had && (free.find((x) => !E.isMap(x) && fresh(x)) || free.find((x) => !E.isMap(x)))) || free.find(fresh) || free[0];
    if (q) return q;
    const far = (x) => Math.max(0, x.from - scene.year, scene.year - x.to);
    return all.filter((x) => !used.includes(x.id)).sort((a, b) => far(a) - far(b) || span(a) - span(b) || (a.id < b.id ? -1 : 1))[0] || null;
  };
  E.sceneById = (id, scenes) => (scenes || KYH.scenes || []).find((s) => s.id === id) || null;
  E.questionById = (id, questions) => (questions || KYH.questions || []).find((q) => q.id === id) || null;

  /* ---------- a game ---------- */
  E.newGame = (o = {}) => {
    const s = E.startScene(o.scenes), seed = o.seed == null ? o.day | 0 : o.seed | 0, q = s && E.questionFor(s, [], seed, o.questions);
    return { v: 3, day: o.day | 0, mode: o.mode || 'daily', seed, q: 0, lives: E.LIVES, year: s ? s.year : E.START, scene: s ? s.id : null, qid: q ? q.id : null, asked: q ? [q.id] : [], turns: [], ms: 0, over: false, end: null };
  };
  E.year = (g) => g.year;
  /* result = { ok, band, name, text, ms, timeout, q }. A repeat for a question already settled changes nothing.
     Right: fall, land, and a new question there. Wrong: stay put, and the same person asks another one. */
  E.apply = (game, r, scenes, questions) => {
    if (game.over || (r.q != null && r.q !== game.q)) return game;
    const g = JSON.parse(JSON.stringify(game)), from = E.sceneById(g.scene, scenes), lands = E.landings(g.seed, g.q, from, scenes, g.turns.map((t) => E.sceneById(t.scene, scenes))), to = (r.ok && lands && lands[r.band - 1]) || from, years = g.year - to.year;
    g.turns.push({ q: g.q, ok: !!r.ok, band: r.ok ? r.band : 0, name: r.ok ? r.name : '', text: r.text || '', years, ms: Math.max(0, Math.round(r.ms || 0)), timeout: !!r.timeout, scene: g.scene, to: to.id, qid: g.qid, lands: lands ? lands.map((s) => s.id) : null });
    g.ms += Math.max(0, Math.round(r.ms || 0)); g.scene = to.id; g.year = to.year; if (!r.ok) g.lives--;
    g.q++;
    if (g.lives <= 0) { g.over = true; g.end = 'lost'; } else if (g.q >= E.CAPS.length) { g.over = true; g.end = 'safe'; }
    if (g.over) g.qid = null;
    else { const q = E.questionFor(E.sceneById(g.scene, scenes), g.asked, g.seed, questions); g.qid = q ? q.id : null; if (q) g.asked.push(q.id); }
    return g;
  };

  /* ---------- telling people ---------- */
  E.square = (turn) => !turn ? '\u2B1B' : !turn.ok ? '\uD83D\uDFE5' : ['', '\uD83D\uDFE8', '\uD83D\uDFE9', '\uD83D\uDFE6', '\uD83D\uDFEA', '\uD83D\uDFE7'][turn.band];
  /* A scene may word its own year, as in "about 37,000 BC". */
  E.sceneYear = (s) => (s && s.yearLabel) || (s ? E.yearLabel(s.year) : '');
  E.when = (game, scenes) => { const s = E.sceneById(game.scene, scenes); return s && s.year === game.year ? E.sceneYear(s) : E.yearLabel(game.year); };
  E.whereWhen = (game, scenes) => { const s = E.sceneById(game.scene, scenes); return E.when(game, scenes) + (s ? ', ' + s.place : ''); };
  E.shareText = (game, dayNo) => 'Keep your head, no. ' + dayNo + '\nI got Tom and Dom back to ' + E.whereWhen(game) + '\n' + E.CAPS.map((_, i) => E.square(game.turns[i])).join('');
  /* One number to sort a day's board by: earliest year, then most lives, then least time. Smaller is better. */
  E.sortKey = (year, lives, ms) => ((year + 60000) * 4 + (3 - lives)) * 1e7 + Math.min(9999999, Math.max(0, Math.round(ms)));
  /* Does a stored row make sense: a place that exists, its own year, and lives that match the answers? */
  E.addsUp = (b, year, lives, sceneId, scenes) => {
    if (!Array.isArray(b) || !b.length || b.length > 200 || !b.every((x) => Number.isInteger(x) && x >= 0 && x <= 5) || !(lives >= 0 && lives <= E.LIVES)) return false;
    const s = E.sceneById(sceneId, scenes); return !!s && s.year === year && (year < E.START) === b.some((x) => x > 0);
  };
  E.rank = (rows) => { const s = rows.slice().sort((a, b) => a.key - b.key || (a.id < b.id ? -1 : 1)); s.forEach((r, i) => { r.rank = i && s[i - 1].key === r.key ? s[i - 1].rank : i + 1; }); return s; };
  /* Top ten, then the player with two above and two below. gap marks where rows were left out. */
  E.board = (ranked, id) => {
    const at = ranked.findIndex((r) => r.id === id), keep = new Set();
    for (let i = 0; i < Math.min(10, ranked.length); i++) keep.add(i);
    if (at >= 0) for (let i = Math.max(0, at - 2); i <= Math.min(ranked.length - 1, at + 2); i++) keep.add(i);
    const ix = [...keep].sort((a, b) => a - b);
    return ix.map((i, k) => ({ ...ranked[i], me: i === at, gap: k > 0 && i !== ix[k - 1] + 1 }));
  };

  /* ---------- usernames ---------- */
  const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b' };
  const flat = (s) => String(s).toLowerCase().replace(/[æœøßłđðþıħ]/g, (c) => LETTERS[c]).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const BLOCK_ANY = ['fuck', 'shit', 'cunt', 'nigger', 'nigga', 'faggot', 'wank', 'bollock', 'bitch', 'whore', 'rapist', 'paedo', 'pedo', 'hitler', 'nazi', 'retard', 'tranny', 'kike'];
  const BLOCK_WORD = ['arse', 'ass', 'cock', 'dick', 'fag', 'paki', 'piss', 'prick', 'rape', 'slut', 'spic', 'tits', 'twat', 'coon', 'kkk'];
  const HARMLESS = /scunthorpe|torpedo|expedo/g;
  const RESERVED_ANY = ['tomholland', 'dominicsandbrook', 'domsandbrook', 'sandbrook', 'goalhanger', 'restishistory', 'tomanddom', 'domandtom', 'tomanddominic'];
  const RESERVED_EXACT = ['tom', 'dom', 'dominic', 'tomh', 'doms', 'dominics', 'realtom', 'realdom', 'therealtom', 'therealdom', 'trih', 'tomdom', 'admin', 'keepyourhead'];
  E.nameKey = (s) => [...flat(s).trim().replace(/[\s-]+/g, '-')].map((c) => /[a-z0-9-]/.test(c) ? c : '~' + c.codePointAt(0).toString(16)).join('');
  E.checkName = (s) => {
    const name = String(s == null ? '' : s).normalize('NFC').replace(/\s+/g, ' ').trim(), len = [...name].length;
    if (len < 3) return { ok: false, why: 'Use at least 3 characters.' };
    if (len > 16) return { ok: false, why: 'Use 16 characters or fewer.' };
    if (!/^[\p{Script=Latin}0-9 -]+$/u.test(name)) return { ok: false, why: 'Use letters, numbers, spaces and hyphens only.' };
    if (!/[\p{L}0-9]/u.test(name)) return { ok: false, why: 'Use at least one letter or number.' };
    const f = flat(name), forms = [f, f.replace(/[0134578]/g, (c) => LEET[c]), f.replace(/1/g, 'l').replace(/[034578]/g, (c) => LEET[c])];
    for (const x of forms) {
      const j = x.replace(/[\s-]/g, '').replace(HARMLESS, '');
      if (RESERVED_ANY.some((w) => j.includes(w)) || RESERVED_EXACT.includes(j)) return { ok: false, why: 'That name is reserved.' };
      if (BLOCK_ANY.some((w) => j.includes(w)) || BLOCK_WORD.includes(j) || x.split(/[\s-]+/).some((w) => BLOCK_WORD.includes(w))) return { ok: false, why: 'That name is not allowed.' };
    }
    return { ok: true, name, key: E.nameKey(name) };
  };

  /* ---------- live rooms: everyone works the state out from the same documents ---------- */
  const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ';                 // no I or O
  E.roomCode = (rand) => { let s = ''; for (let i = 0; i < 5; i++) s += CODE[Math.floor(rand() * CODE.length)]; return s; };
  E.cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
  /* A live game must not give away the first question of today's daily game. */
  E.liveSeed = (day, n, scenes, questions) => { const s = E.startScene(scenes), id = (x) => (E.questionFor(s, [], x, questions) || {}).id; let v = 1000 + Math.abs(n | 0) % 100000; for (let i = 0; i < 12 && id(v) === id(day); i++) v++; return v; };
  /* turns = { "0": {ok, name, text, ms}, ... } as a player's document holds them. Nothing in them is trusted: the name has to
     be on the list for the question that player was asked, and the band comes from the list. A missing turn was missed. */
  E.replay = (turns, upto, seed, scenes, questions) => {
    let g = E.newGame({ mode: 'live', seed, scenes, questions });
    for (let i = 0; i < upto && !g.over; i++) {
      const t = turns && typeof turns[i] === 'object' ? turns[i] : null, q = E.questionById(g.qid, questions), a = t && t.ok === true && q ? q.answers.find((x) => x.n === t.name) : null;
      const ms = t && typeof t.ms === 'number' && isFinite(t.ms) ? Math.min(60000, Math.max(0, t.ms)) : 0, text = t && typeof t.text === 'string' ? t.text.slice(0, 80) : '';
      g = E.apply(g, a ? { ok: true, band: a.b, name: a.n, text, ms } : { ok: false, text, timeout: !t || !!t.timeout, ms }, scenes, questions);
    }
    return g;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = KYH;
})(typeof window !== 'undefined' ? window : globalThis);
