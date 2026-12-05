/* F1 Drive s28c: tyre sets per weekend, like the real 2026 rules.
   Source: FIA 2026 F1 Sporting Regulations, Section B, Issue 05 (WMSC 27/02/2026), article B6 (tyre limitations).
   Standard weekend: 2 hard, 3 medium, 8 soft (13 dry), 5 inters, 2 wets (3 at Monaco). Sprint weekend: 2 hard, 4 medium, 6 soft (12 dry).
   Returns: standard 2 sets after FP1, FP2 and FP3; one soft is kept for Q3 (cannot be used before Q3), and the Q3 cars hand one soft back after qualifying;
   one hard and one medium (the mandatory race specifications) cannot be handed back before the race. Sprint weekend: 1 after FP1, 1 after the sprint
   (the set with the most sprint laps), 3 after qualifying; SQ1/SQ2 one new medium each, SQ3 one soft.
   A set is "used" once it leaves the pit lane (or its grid box) and keeps its wear. Store: G.ts / Weekend.w.ty; cars by key ('ME' = the player, else the AI code). */
(() => {
'use strict';
const F = window.F1D; if (!F) return;
const esc = F.esc, $ = s => document.querySelector(s), TYRE = F.TYRE;
const DRY = ['S', 'M', 'H'], ORD = { S: 0, M: 1, H: 2, I: 3, W: 4 };
const ALLOC = { std: { H: 2, M: 3, S: 8, I: 5, W: 2 }, spr: { H: 2, M: 4, S: 6, I: 5, W: 2 } };
const RET = { std: { fp1: 2, fp2: 2, fp3: 2 }, spr: { fp1: 1 } };
const NAME = { fp1: 'FP1', fp2: 'FP2', fp3: 'FP3', q: 'QUALI', sq: 'SPRINT QUALI', sprint: 'SPRINT', race: 'RACE' };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const isMon = id => /^mc/.test(id || '');
function keyOf(G, c) { return c === G.player ? 'ME' : (c.code || ''); }

function newCar(fmt, mon) { const A = Object.assign({}, ALLOC[fmt === 'spr' ? 'spr' : 'std']); if (mon) A.W = 3; const s = []; let i = 0;
  ['S', 'M', 'H', 'I', 'W'].forEach(c => { for (let k = 0; k < A[c]; k++) s.push({ i: i++, c, w: 0, u: 0, r: '', rt: '', l: 0 }); });
  if (fmt !== 'spr') { const S8 = s.filter(x => x.c === 'S'), n = (F.state && F.state.diff === 'pro') ? 2 : 1; /* s34w (the player, Dec 5: "ai getting slower laps in q3... q3 should be the fastest"): on Pro, Q3's two runs both get a fresh soft (a second reserved set) - the late run on a used Q1/Q2 set was 2-3 s off and scrambled the Q3 order */ S8.slice(-n).forEach(x => { x.r = 'q3'; }); }
  return { s, ql: {}, sq: {} }; }
const live = car => car.s.filter(x => !x.rt);
const avail = (car, stage) => live(car).filter(x => !(x.r === 'q3' && stage !== 'q3' && stage !== 'race'));

/* the real-life wear per lap: practice and qualifying laps wear a set like a real lap of the full-distance race (the race itself keeps the game's race-length scale) */
function realWK(def) { const L = (F.REAL_LAPS && def && F.REAL_LAPS[def.id]) || 57; return F.wearKFor ? F.wearKFor(L) : 0.25; }

const TS = window.TS = {
  ALLOC, RET,
  /* ---------- store ---------- */
  begin(def, fmt, o) { o = o || {}; const st = { v: 1, fmt: fmt === 'spr' ? 'spr' : 'std', mode: fmt, trk: def.id, mon: isMon(def.id), laps: o.laps || 0, wk: realWK(def), cars: {}, done: {}, hist: [], log: [], wet: {} };
    (o.keys || []).forEach(k => { st.cars[k] = newCar(st.fmt, st.mon); }); if (!st.cars.ME) st.cars.ME = newCar(st.fmt, st.mon);
    if (fmt === 'gpq') this.autoTo(st, ['fp1', 'fp2', 'fp3'], o);
    else if (fmt === 'gp') this.autoTo(st, ['fp1', 'fp2', 'fp3', 'q'], o);
    return st; },
  car(st, key) { if (!st.cars[key]) { const c = st.cars[key] = newCar(st.fmt, st.mon); const h = st.hist.slice(); st.hist = []; const d = st.done; st.done = {}; this.autoTo(st, h, { only: key }); st.done = d; st.hist = h; } return st.cars[key]; },
  pack(st) { if (!st) return null; const o = { v: 1, fmt: st.fmt, mode: st.mode, trk: st.trk, mon: st.mon, laps: st.laps, wk: st.wk, done: st.done, hist: st.hist, log: (st.log || []).slice(-12), wet: st.wet, cars: {} };
    for (const k in st.cars) { const c = st.cars[k]; o.cars[k] = c.s.map(x => x.c + Math.round(x.w * 1000) + (x.u ? 'u' : '') + (x.r ? 'q' : '') + (x.rt ? '~' + x.rt : '') + (x.l ? '^' + x.l : '')).join(','); }
    return o; },
  unpack(o, def) { try { if (!o || o.v !== 1 || !o.cars || (def && o.trk !== def.id)) return null; const st = Object.assign({}, o, { cars: {}, done: o.done || {}, hist: o.hist || [], log: o.log || [], wet: o.wet || {} });
    for (const k in o.cars) { const s = String(o.cars[k]).split(',').filter(Boolean).map((t, i) => { const m = /^([SMHIW])(\d+)(u?)(q?)(?:~([A-Za-z0-9]+))?(?:\^(\d+))?$/.exec(t) || []; return { i, c: m[1] || 'M', w: (+m[2] || 0) / 1000, u: m[3] ? 1 : 0, r: m[4] ? 'q3' : '', rt: m[5] || '', l: +m[6] || 0 }; }); st.cars[k] = { s, ql: {}, sq: {} }; }
    return st; } catch (e) { return null; } },
  /* a session starts (or is restarted: the sets go back to how they were when it first started) */
  enter(st, tag) { if (!st) return; if (st.lastTag === tag && st.snap) { const s = JSON.parse(st.snap); st.cars = s.cars; st.done = s.done; st.hist = s.hist; st.log = s.log; }
    else { st.lastTag = tag; st.snap = JSON.stringify({ cars: st.cars, done: st.done, hist: st.hist, log: st.log }); } },
  /* ---------- picking ---------- */
  value(st, set, stage) { if (set.u) return 0.3 * (1 - Math.min(1, set.w));
    if (st.fmt === 'spr' && /^(fp1|sq)/.test(stage || '')) return { H: 0.6, S: 0.8, M: 0.95, I: 1, W: 1 }[set.c];
    return { H: 0.6, M: 0.7, S: 0.9, I: 1, W: 1 }[set.c]; },
  keepOK(st, car, set, stage) { const L = live(car).filter(x => x !== set && x.c === set.c), n = L.length;
    if (st.fmt === 'spr' && /^(fp1|sq)/.test(stage || '')) { if (set.c === 'M') return L.filter(x => !x.u).length >= 2; return n >= 1; } /* two new mediums are needed for SQ1 / SQ2 */
    if (set.c === 'H' || set.c === 'M') return n >= 1; /* B6.3.8 a ii: one set of each mandatory race specification is kept for the race */
    if (set.c === 'S') return stage === 'q' || L.filter(x => x.r !== 'q3' && x.w < 0.6).length >= 2; return true; },
  /* the k sets a team hands back after a session: the most worn first, then the new set it needs least; never the Q3 set or the last hard / medium */
  returnPick(st, car, k, stage) { const out = [], pool = live(car).filter(x => DRY.includes(x.c) && x.r !== 'q3');
    for (let n = 0; n < k; n++) { const cand = pool.filter(x => !out.includes(x)).sort((a, b) => this.value(st, a, stage) - this.value(st, b, stage) || b.w - a.w || ORD[b.c] - ORD[a.c]);
      let pick = cand.find(x => this.keepOK(st, Object.assign({}, car, { s: car.s.filter(y => !out.includes(y)) }), x, stage)) || cand[0]; if (!pick) break; out.push(pick); }
    return out; },
  doReturn(st, car, sets, tag) { sets.forEach(x => { x.rt = tag; }); return sets; },
  best(car, c, stage, o) { o = o || {}; const L = avail(car, stage).filter(x => x.c === c && (!o.newOnly || !x.u)); L.sort((a, b) => (o.q3First ? (b.r === 'q3') - (a.r === 'q3') : 0) || a.w - b.w || a.u - b.u); return L[0] || null; },
  /* the race pick for a compound; when none is left, the nearest compound */
  racePick(car, c) { const alt = { S: ['S', 'M', 'H'], M: ['M', 'H', 'S'], H: ['H', 'M', 'S'], I: ['I', 'W', 'M'], W: ['W', 'I', 'M'] }[c] || ['M', 'H', 'S'];
    for (const t of alt) { const s = this.best(car, t, 'race'); if (s) return s; } return live(car)[0] || null; },
  mk(set, extra) { return Object.assign({ c: set.c, wear: Math.min(1.2, set.w || 0), s: set, sid: set.i }, extra || {}); },
  fitSet(G, c, set) { if (!set) return null; const t = this.mk(set, { l0: c.lap || 0 }); return t; },
  stintEnd(c) { const t = c.tyre; if (t && t.s) { t.s.w = Math.max(t.s.w, t.wear || 0); t.s.l += Math.max(0, (c.lap || 0) - (t.l0 || 0)); } },
  /* ---------- live sessions (hooks from game.js) ---------- */
  stageOf(G) { if (G.session === 'race') return 'race'; const q = G.q || {}; if (q.fp) return 'fp' + q.fp; return q.sq ? 'sq' + (q.round || 1) : (q.round === 3 ? 'q3' : 'q' + (q.round || 1)); },
  /* qualifying / practice: the set this car goes out on (wet: the compound the conditions want) */
  goOut(G, c, want) { const st = G.ts; if (!st || c.spectator) return null; const key = keyOf(G, c), car = this.car(st, key), stage = this.stageOf(G), q = G.q || {};
    car.ql[stage] = 1; car.run = (car.run || 0) + 1; let set = null;
    if (want && TYRE[want] && TYRE[want].wet) set = this.best(car, want, stage) || this.best(car, want === 'I' ? 'W' : 'I', stage);
    else if (c === G.player) { const sel = G.tsSel != null ? car.s.find(x => x.i === G.tsSel) : null; if (sel && this.legal(G, car, sel, stage).ok) set = sel; }
    if (!set) set = this.aiPick(st, car, stage, c, want);
    if (q.sq && set && !TYRE[set.c].wet) car.sq[stage] = set.i;
    if (c === G.player && set) G.tsSel = set.i;
    return set ? this.fitSet(G, c, set) : null; },
  legal(G, car, set, stage) { if (!set || set.rt) return { ok: false, why: 'returned' }; const q = G.q || {};
    if (set.r === 'q3' && stage !== 'q3' && stage !== 'race') return { ok: false, why: 'Q3 ONLY' };
    if (q.sq && !TYRE[set.c].wet) { const r = q.round || 1, had = car.sq[stage]; if (had != null && had !== set.i) return { ok: false, why: '1 SET / SQ' + r };
      if (r < 3 && (set.c !== 'M' || (set.u && had !== set.i))) return { ok: false, why: 'NEW M ONLY' }; if (r === 3 && set.c !== 'S') return { ok: false, why: 'SOFT ONLY' }; }
    return { ok: true }; },
  aiPick(st, car, stage, c, want) { const q = (F.Game && F.Game.q) || {};
    if (/^sq/.test(stage)) { const r = +stage[2] || 1, had = car.sq[stage]; if (had != null) { const h = car.s.find(x => x.i === had); if (h && !h.rt) return h; } return r < 3 ? (this.best(car, 'M', stage, { newOnly: true }) || this.best(car, 'M', stage)) : this.best(car, 'S', stage) || this.best(car, 'M', stage); }
    if (/^q/.test(stage)) { const r = stage === 'q3' ? 3 : +stage[1] || 1; if (r === 3) return this.best(car, 'S', stage, { q3First: true }) || this.best(car, 'M', stage);
      const cur = c && c.tyre && c.tyre.s; const nNew = avail(car, stage).filter(x => x.c === 'S' && !x.u && x.r !== 'q3').length;
      if (want === 'M' && c && c.isAI) return this.best(car, 'M', stage, { newOnly: true }) || this.best(car, 'M', stage);
      if (cur && cur.c === 'S' && !cur.rt && cur.w < 0.3 && nNew <= 3 - r) return cur;
      return this.best(car, 'S', stage, { newOnly: true }) || this.best(car, 'S', stage) || this.best(car, 'M', stage); }
    if (/^fp/.test(stage)) { const n = +stage[2] || 1, k = this.retN(st, 'fp' + n), plan = this.returnPick(st, car, Math.max(1, k), 'fp' + n); const cur = c && c.tyre && c.tyre.s;
      if (cur && plan.includes(cur) && cur.w < 0.75 && Math.random() < 0.5) return cur; const pp = plan.slice().sort((a, b) => b.u - a.u || a.w - b.w); return pp[(car.run || 0) % Math.max(1, pp.length)] || this.best(car, 'M', stage) || avail(car, stage)[0]; }
    return this.racePick(car, want || 'M'); },
  retN(st, tag) { let k = (RET[st.fmt] || {})[tag] || 0; if (st.fmt === 'std' && tag === 'fp2' && st.wet.fp1 && st.wet.fp2) k = 1; if (st.fmt === 'std' && tag === 'fp3' && st.wet.fp1 && st.wet.fp2) k = 3; return k; },
  /* ---------- automatic use (simulated / skipped sessions, and the AI's sessions it didn't drive) ---------- */
  wearLaps(st, c, laps, race) { const d = TYRE[c] || TYRE.M; return laps * d.w * (race ? (F.wearKFor ? F.wearKFor(Math.max(1, race)) : 1) : (st.wk || 0.25)); },
  use(st, set, laps, race) { if (!set) return; set.u = 1; set.w = Math.min(1.2, set.w + this.wearLaps(st, set.c, laps, race)); },
  autoFP(st, car, n) { const k = this.retN(st, 'fp' + n); if (k <= 0) { const s = this.best(car, 'M', 'fp' + n) || this.best(car, 'H', 'fp' + n); this.use(st, s, 3 + Math.random() * 4); return; }
    this.returnPick(st, car, k, 'fp' + n).forEach(s => this.use(st, s, 3 + Math.random() * 5)); },
  autoQ(st, car, r, sq) { const stage = sq ? 'sq' + r : (r === 3 ? 'q3' : 'q' + r); const s = this.aiPick(st, car, stage, null, null); if (!s) return; if (sq && !TYRE[s.c].wet) car.sq[stage] = s.i;
    this.use(st, s, 2.3); if (!sq && r < 3 && Math.random() < 0.5) { const s2 = this.aiPick(st, car, stage, { tyre: { s } }, null); if (s2) this.use(st, s2, 2.3); } },
  /* ---------- commits at the end of each session ---------- */
  logRet(st, key, tag, sets) { if (key === 'ME' && sets.length) st.log.push({ tag, sets: sets.map(x => ({ c: x.c, w: x.w, u: x.u })) }); },
  fpDone(st, n, G, o) { if (!st) return; const tag = 'fp' + n; if (st.done[tag]) return; o = o || {}; st.wet[tag] = !!(G && G.wx && G.wx.w >= 0.15);
    for (const key in st.cars) { if (o.only && key !== o.only) continue; const car = st.cars[key]; if (!car.ql[tag]) this.autoFP(st, car, n);
      const k = this.retN(st, tag); const sets = this.doReturn(st, car, this.returnPick(st, car, k, tag), 'FP' + n); this.logRet(st, key, 'FP' + n, sets);
      if (st.fmt === 'std' && n === 3 && (st.wet.fp1 || st.wet.fp2 || st.wet.fp3)) { const I = live(car).filter(x => x.c === 'I').sort((a, b) => b.w - a.w)[0]; if (I) { I.rt = 'FP3'; this.logRet(st, key, 'FP3', [I]); } } }
    if (!o.only) { st.done[tag] = 1; st.hist.push(tag); } },
  /* qualifying (or sprint qualifying) is over: the rounds a car didn't drive are filled in; the Q3 cars hand one soft back (sprint weekend: 3 sets after Q) */
  qDone(st, wk, o) { if (!st) return; o = o || {}; const sq = !!(wk && wk.sq), tag = sq ? 'sq' : 'q'; if (st.done[tag] && !o.only) return;
    const inR = (key, r) => { if (!wk || !wk.times) return r < 3 || !!o.q3; const rows = wk.times[r]; if (!rows || !rows.length) return r < 3; return rows.some(x => x.f && x.f.key === key && (x.t != null || r === 1)); };
    for (const key in st.cars) { if (o.only && key !== o.only) continue; const car = st.cars[key];
      for (let r = 1; r <= 3; r++) { const stage = sq ? 'sq' + r : (r === 3 ? 'q3' : 'q' + r); if (!car.ql[stage] && inR(key, r)) this.autoQ(st, car, r, sq); }
      if (!sq) { if (st.fmt === 'std' && inR(key, 3)) { const s = live(car).filter(x => x.c === 'S').sort((a, b) => b.u - a.u || b.w - a.w)[0]; if (s) { s.rt = 'Q3'; this.logRet(st, key, 'Q3', [s]); } }
        car.s.forEach(x => { if (x.r === 'q3') x.r = ''; });
        if (st.fmt === 'spr') { const sets = this.doReturn(st, car, this.returnPick(st, car, 3, 'q'), 'Q'); this.logRet(st, key, 'Q', sets); } } }
    if (!o.only) { st.done[tag] = 1; st.hist.push(tag); } },
  /* the sprint: each car hands back the set it did the most sprint laps on */
  sprintDone(st, G, laps, o) { if (!st) return; o = o || {}; if (st.done.sprint && !o.only) return;
    if (G) G.cars.forEach(c => { if (c.net || !c.tyre) return; this.stintEnd(c); c.tyre.l0 = c.lap; });
    for (const key in st.cars) { if (o.only && key !== o.only) continue; const car = st.cars[key];
      let used = live(car).filter(x => x.l > 0 && DRY.includes(x.c));
      if (!G && !used.length) { const s = this.best(car, Math.random() < 0.6 ? 'M' : 'S', 'race') || this.racePick(car, 'M'); if (s) { this.use(st, s, laps || 3, laps || 3); s.l = laps || 3; used = [s]; } }
      const top = used.sort((a, b) => b.l - a.l)[0]; if (top) { top.rt = 'SPR'; this.logRet(st, key, 'SPRINT', [top]); }
      live(car).forEach(x => { x.l = 0; }); }
    if (!o.only) { st.done.sprint = 1; st.hist.push('sprint'); } },
  autoTo(st, stages, o) { o = o || {}; stages.forEach(t => {
    if (/^fp/.test(t)) this.fpDone(st, +t[2], null, o);
    else if (t === 'sq') this.qDone(st, { sq: true, times: null }, Object.assign({ q3: true }, o));
    else if (t === 'q') this.qDone(st, o.grid ? { sq: false, times: { 1: [], 2: [], 3: o.grid.slice(0, 10).map(g => ({ f: { key: g }, t: 1 })) } } : null, Object.assign({ q3: !o.grid }, o));
    else if (t === 'sprint') this.sprintDone(st, null, o.sprintL || 3, o); }); },
  /* ---------- the race ---------- */
  raceFit(G) { const st = G.ts; if (!st) return; const P = G.player;
    for (const c of G.cars) { if (c.net || !c.tyre) continue; const car = this.car(st, keyOf(G, c)); let set = null;
      if (c === P && G.tsSel != null) { const s = car.s.find(x => x.i === G.tsSel && !x.rt); if (s && s.c === c.tyre.c) set = s; }
      if (!set) set = this.racePick(car, c.tyre.c); if (!set) continue;
      c.tyre = this.fitSet(G, c, set); c.used = [set.c]; c.setsN = 1; if (c === P) G.tsSel = set.i; } },
  /* a pit stop / red-flag change: the next set (his own pick, or the best set of the compound) */
  fit(G, c, comp, sid) { const st = G.ts; if (!st) return null; const car = this.car(st, keyOf(G, c)); this.stintEnd(c);
    const cur = c.tyre && c.tyre.s; let set = sid != null ? car.s.find(x => x.i === sid && !x.rt) : null; if (set && set.c !== comp) set = null;
    if (!set) { const L = avail(car, 'race').filter(x => x.c === comp && x !== cur).sort((a, b) => a.w - b.w); set = L[0] || this.racePick(car, comp); }
    if (set && cur && set === cur) return c.tyre; /* s33t: the pool has nothing better than the set it came in on - keep it, a stop must never "change" onto the same set */
    if (!set) return null; c.setsN = (c.setsN || 1) + (c.tyre && c.tyre.s === set ? 0 : 1); return this.fitSet(G, c, set); },
  needSets(G) { return G.ts && G.ts.mon && G.mandatoryPit ? 3 : 0; },
  ruleNote(G) { const st = G.ts; if (!st) return ''; const mon = this.needSets(G);
    return (mon ? 'Monaco: at least 3 sets in the race (2 stops)' + (G.needTwo() ? ' and 2 dry compounds' : '') + ', or disqualified' : G.needTwo() ? 'Dry race: use at least 2 different dry compounds (one pit stop), or you are disqualified (FIA B6.3.6)' : G.wetRace && G.mandatoryPit ? 'Wet tyres used: the 2-compound rule does not apply' : G.mandatoryPit ? '2 dry compounds unless wet tyres are used' : G.sprint ? 'Sprint: free choice of tyres, no compulsory stop' : 'Short race: no pit stop needed'); },
  /* ---------- UI: tyre-set cards ---------- */
  groups(G, car, stage, o) { o = o || {}; const L = live(car).filter(x => o.wet || DRY.includes(x.c)), g = [];
    L.sort((a, b) => ORD[a.c] - ORD[b.c] || a.u - b.u || (a.r === 'q3') - (b.r === 'q3') || a.w - b.w || a.i - b.i);
    for (const x of L) { const lg = this.legal(G, car, x, stage), last = g[g.length - 1];
      if (!x.u && last && last.c === x.c && !last.u && last.r === x.r && last.ok === lg.ok) { last.n++; last.ids.push(x.i); continue; }
      g.push({ c: x.c, u: x.u, w: x.w, r: x.r, n: 1, ids: [x.i], id: x.i, ok: lg.ok, why: lg.why || '' }); }
    const cnt = {}; L.forEach(x => { cnt[x.c] = (cnt[x.c] || 0) + 1; }); g.forEach(x => { x.race = st0(G) && st0(G).fmt === 'std' && stage !== 'race' && (x.c === 'H' || x.c === 'M') && cnt[x.c] === 1; });
    return g; },
  card(x, sel, o) { o = o || {}; const d = TYRE[x.c], pc = Math.round(x.w * 100), cls = 'tsc ' + (F.tyCls ? F.tyCls(x.c) : 't' + x.c.toLowerCase()) + (sel ? ' sel' : '') + (x.ok ? '' : ' lock') + (o.cls ? ' ' + o.cls : '');
    const tag = x.r === 'q3' ? '<u>Q3</u>' : x.race ? '<u class="rc">RACE</u>' : o.eng ? '<u>ENG</u>' : '';
    return `<button type="button" class="${cls}" data-ts="${x.id}"${x.ok ? '' : ' aria-disabled="true"'}>${tag}<i>${x.c}</i><b>${x.u ? (pc <= 8 ? 'SCRUB' : 'USED') + (o.pctB ? ' ' + pc + '%' : '') : 'NEW'}${x.n > 1 ? ' ×' + x.n : ''}</b><span class="tsw"><span style="width:${clamp(100 - pc, 0, 100)}%"></span></span><small>${x.ok ? (o.sub != null ? o.sub : (x.u ? pc + '% worn' : d.n)) : esc(x.why)}</small>${o.extra || ''}</button>`; },
  /* the full tyre-sets screen: every set of the weekend, returned ones greyed out */
  screen(G, st, key) { st = st || (G && G.ts); if (!st) return; const car = this.car(st, key || 'ME'); let el = $('#tsOv'); if (!el) { el = document.createElement('div'); el.id = 'tsOv'; el.className = 'tsov'; document.body.appendChild(el); ['pointerdown', 'touchstart', 'touchend', 'mousedown'].forEach(ev => el.addEventListener(ev, e => e.stopPropagation(), { passive: true })); }
    const A = ALLOC[st.fmt], ord = car.s.slice().sort((a, b) => !!a.rt - !!b.rt || ORD[a.c] - ORD[b.c] || a.u - b.u || a.w - b.w), cnt = {}; live(car).forEach(x => { cnt[x.c] = (cnt[x.c] || 0) + 1; });
    const cards = ord.map(x => { const pc = Math.round(x.w * 100); return `<div class="tsc mini ${F.tyCls ? F.tyCls(x.c) : ''}${x.rt ? ' gone' : ''}">${x.r === 'q3' ? '<u>Q3</u>' : ''}<i>${x.c}</i><b>${x.rt ? 'RETURNED' : x.u ? (pc <= 8 ? 'SCRUB' : 'USED') : 'NEW'}</b><span class="tsw"><span style="width:${clamp(100 - pc, 0, 100)}%"></span></span><small>${x.rt ? 'after ' + esc(x.rt) : x.u ? pc + '% worn' : TYRE[x.c].n}</small></div>`; }).join('');
    const rules = st.fmt === 'spr' ? `Sprint weekend: ${A.H} hard · ${A.M} medium · ${A.S} soft · ${A.I} inters · ${st.mon ? 3 : A.W} wets. Hand back 1 set after FP1, the most-used sprint set after the sprint and 3 after qualifying. SQ1/SQ2: one new medium each · SQ3: one soft.` : `Standard weekend: ${A.H} hard · ${A.M} medium · ${A.S} soft · ${A.I} inters · ${st.mon ? 3 : A.W} wets. Hand back 2 sets after FP1, FP2 and FP3. 1 soft is kept for Q3 (Q3 cars give one soft back). 1 hard + 1 medium must be kept for the race.`;
    const race = st.mon ? 'Race: at least 3 sets (2 stops) and 2 dry compounds, or disqualified.' : 'Race: 2 different dry compounds unless it\'s wet, or disqualified.';
    el.innerHTML = `<div class="tsbox"><div class="tsh"><b>🛞 TYRE SETS</b><span>${live(car).length} sets left · ${DRY.map(c => (cnt[c] || 0) + c).join(' ')} · ${(cnt.I || 0)}I ${(cnt.W || 0)}W</span><button type="button" class="btn small" id="tsClose">✕</button></div><div class="tsgrid">${cards}</div><div class="tsrule">${rules} ${race}</div></div>`;
    el.classList.add('on'); const cl = () => el.classList.remove('on'); $('#tsClose').onclick = e => { e.stopPropagation(); cl(); }; el.onclick = e => { if (e.target === el) cl(); }; },
  lastReturns(st) { const L = (st && st.log) || []; return L.length ? L[L.length - 1] : null; },
  retHTML(st, tag) { const L = ((st && st.log) || []).filter(x => !tag || x.tag === tag); if (!L.length) return ''; const r = L[L.length - 1];
    return `<div class="tsret">🛞 Handed back to Pirelli after ${esc(r.tag)}: ${r.sets.map(x => `<span class="${F.tyCls ? F.tyCls(x.c) : ''}"><i>${x.c}</i>${x.u ? Math.round(x.w * 100) + '%' : 'new'}</span>`).join(' ')} <button type="button" class="btn small" data-tsopen="1">SETS</button></div>`; },
  /* ---------- team radio ---------- */
  radio(G) { const R = window.Radio, st = G && G.ts; if (!R || R.s28r || !(st || (G && G.quick)) || G.session !== 'race' || G.phase !== 'go' || G.mp) return; const P = G.player; if (!P || P.dnf || P.finished || !P.tyre) return;
    const L = G.raceLaps(), mon = this.needSets(G), two = G.needTwo() && (P.used || []).length < 2, sets = P.setsN || 1, need = two || (mon && sets < mon), now = G.time || 0; G._tsr = G._tsr || {};
    if (!G._tsr.a && P.lap >= 1 && now - (G.raceStart || 0) > 9 && (G.needTwo() || mon)) { G._tsr.a = 1; const nx = P.tyre.c === 'H' ? 'medium' : P.tyre.c === 'M' ? 'hard' : (L - P.lap > 8 ? 'hard' : 'medium');
      R.say(mon ? 'Remember, Monaco rules: three sets today, so it\'s two stops.' : `Remember, two compounds today. We need to use the ${nx} at some point.`, { force: true }); return; }
    if (need && !P.pitS && !G.pitReq && P.lap >= L - 1 && P.lap < L && !G._tsr['z' + P.lap]) { G._tsr['z' + P.lap] = 1; R.say(two ? 'Box this lap! We haven\'t used a second compound, that\'s a disqualification.' : 'Box this lap! We need a third set, or we get disqualified.', { force: true, opts: ['BOX NOW', 'STAY OUT'], cb: k => { if (k === 0) G.boxReq(true); } }); return; }
    if (!need && G._tsr.n && !G._tsr.ok && (G.needTwo() || mon) && P.pitDone) { G._tsr.ok = 1; R.say(mon ? 'That\'s the sets done for Monaco. Push now.' : 'Good, that\'s both compounds used. Push now.', {}); }
    G._tsr.n = need ? 1 : G._tsr.n; }
};
function st0(G) { return (G && G.ts) || (window.Weekend && window.Weekend.w && window.Weekend.w.ty) || null; }
/* every SETS button opens the tyre-sets screen (game, practice panel, results) */
document.addEventListener('click', e => { const b = e.target && e.target.closest && e.target.closest('[data-tsopen]'); if (!b) return; e.stopPropagation(); const G = F.Game; TS.screen(G && G.running ? G : null, st0(G)); }, true);
if (window.Radio && window.Radio.tick) { const t0 = window.Radio.tick; window.Radio.tick = function (G, dt) { t0.call(this, G, dt); try { TS.radio(G); } catch (e) {} }; }
})();
