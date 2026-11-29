// F1 Drive — s21c: Archive (every race, champions, his stats) + backup code (export / import of every f1d_ key).
// Reads the game's own saves: f1d_hist (races recorded from s21c on), f1d_seasons (finished or replaced championships),
// f1d_champ (the championship in progress, kept exactly as it was), f1d_best16 (personal-best laps). Nothing is invented:
// what an older save never stored (date, pole, fastest lap) shows as —.
(() => {
'use strict';
const F = window.F1D, LS = F.LS, fmt = F.fmt, esc = F.esc, $ = s => document.querySelector(s);
const PTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const HMAX = 600; // races kept in the archive (oldest dropped past this)
const DASH = '<span class="axd">—</span>';
const tm = id => F.teamById(id);
const champOf = () => (window.Champ ? window.Champ.get() : LS.get('champ', null));

// ---------- recording ----------
const A = window.F1Archive = {
  allRaces: () => allRaces().map(r => { const d = r && F.trackById(r.track); return d && d.cat === 'retired' ? { ...r, tn: d.name } : r; }), // s21f: for the trophy room /* s30i: a retired track reads its current name */
  stats: () => stats(),
  rating: o => rating(o), ratingSessions: () => { try { return rtE(rtSessions()); } catch (e) { return []; } }, /* s31b: the rated sessions (with tr = track, _e = the car's expected position), read-only: the career inbox works its old OVR lines out again */ /* s30j: the driver rating (OVR + sub-ratings), read-only */ /* s28x: the trophy hall's LED wall shows the Stats screen's own numbers */
  hist() { const h = LS.get('hist', []); return Array.isArray(h) ? h : []; },
  seasons() { const s = LS.get('seasons', []); return Array.isArray(s) ? s : []; },
  newCid() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); },
  // a championship is about to be saved: give a new one its id, and file the old one away when it is replaced or finished
  onChampSet(old, c) {
    try {
      const same = old && c && (old.races || []).join() === (c.races || []).join() && (c.results || []).length >= (old.results || []).length && old.team === c.team;
      if (c && !c.cid) c.cid = same && old.cid ? old.cid : this.newCid();
      if (old && old.results && old.results.length && (!c || c.cid !== old.cid)) this.fileSeason(old);
      if (c && c.over && c.results && c.results.length) this.fileSeason(c);
    } catch (e) { console.warn('archive season', e); }
  },
  fileSeason(c) {
    if (!c || !c.results || !c.results.length) return;
    const S = this.seasons(), cid = c.cid || this.newCid();
    const copy = JSON.parse(JSON.stringify(c)); copy.cid = cid; delete copy.wk; delete copy.prev;
    const k = S.findIndex(s => s.cid === cid);
    if (k >= 0) { if (copy.over && !S[k].over) { copy.ended = Date.now(); S[k] = copy; LS.set('seasons', S); } return; }
    copy.ended = c.legacy ? null : Date.now(); delete copy.legacy; S.push(copy); LS.set('seasons', S);
  },
  // called from finishRace (before the championship takes its points): one row per race he finishes or retires from
  record(G, rows, dnf) {
    if (!G || G.session !== 'race' || !rows || !rows.length) return;
    const P = G.player, def = G.def, pi = rows.findIndex(r => r.c === P); if (pi < 0) return;
    const who = c => c ? { code: c === P ? (P.realCode || P.code) : (c.realCode || c.code), name: c.driver || c.code || '', team: c.team && c.team.id, me: c === P || undefined } : null;
    const fin = rows.filter(r => !r.dnf);
    const myDnf = !!(dnf || rows[pi].dnf), pos = myDnf ? null : pi + 1;
    // pole: only a grid that came out of qualifying has a pole sitter
    let pole = null;
    if (G.lastOpts && G.lastOpts.grid && !G.mp) {
      const c1 = G.cars.find(c => c.gridPos === 1);
      if (c1) { pole = who(c1); const lp = window.Quali && window.Quali.lastPole; const ch = champOf();
        const src = lp && lp.track === def.id ? lp : (ch && ch.wk && ch.wk.pole && ch.wk.pole.track === def.id ? ch.wk.pole : null);
        if (src && src.t && ((src.me && c1 === P) || (!src.me && src.code === pole.code))) pole.ms = Math.round(src.t * 1000); }
    }
    const fl = G.fl && G.fl.c ? Object.assign(who(G.fl.c), { ms: Math.round(G.fl.ms), lap: G.fl.lap || null }) : null;
    const myFl = !!(G.fl && G.fl.c === P);
    const valid = (P.lapTimes || []).filter(l => l && !l.invalid && isFinite(l.ms)).map(l => l.ms);
    let champ = null; const ch = champOf();
    if (G.champ && ch && !ch.over && ch.i + 1 === G.champ.round && ch.doneRound !== ch.i) champ = { cid: ch.cid || null, round: G.champ.round, of: (ch.races || []).length };
    const e = { v: 1, ts: Date.now(), track: def.id, tn: def.cat === 'mine' ? F.trackFull(def) : (def.name || ''), tc: def.country || '', cat: def.cat || '', nat: F.trackNatOf ? F.trackNatOf(def) || '' : '',
      laps: G.raceLaps ? G.raceLaps() : null, cars: rows.length, wet: !!G.wetRace, champ,
      team: G.team && G.team.id, drv: P.driver, code: P.realCode || P.code, isMe: !!P.isMe, num: P.num || null,
      win: fin[0] ? who(fin[0].c) : null, p2: fin[1] ? who(fin[1].c) : null, p3: fin[2] ? who(fin[2].c) : null,
      pole, fl, pos, dnf: myDnf, why: myDnf ? String(P.dnf || (rows[pi] && rows[pi].dsq ? 'disqualified (tyre rule)' : '') || 'crash') + (P.dnfWhy ? ' (' + String(P.dnfWhy).slice(0, 40) + ')' : '') : null, inc: (P.incidents || []).filter(x => !/^DNF /.test(x)).slice(0, 5).map(x => String(x).slice(0, 48)), /* s23e: the cause */ mech: myDnf && MECH_WHY[P.dnf] && P.dnf !== 'barrier' && P.dnf !== 'collision' ? 1 : undefined, grid: P.gridPos || null, gridPL: P.plS ? 1 : undefined /* s29j */, poleMe: !!(pole && pole.me), flMe: myFl,
      pts: pos && pos <= 10 ? PTS[pos - 1] + (myFl ? 1 : 0) : 0, best: valid.length ? Math.round(Math.min(...valid)) : null,
      pen: rows[pi].pen || undefined, tlw: P.tlN || undefined, tlp: P.tlPen || undefined, tls: P.tlServed || undefined }; // s23: his penalties (time added, track-limits strikes, track-limits seconds, of which served in the pits)
    if (G.mp && G.mp.arch) Object.assign(e, G.mp.arch(G, rows)); // s23b: a multiplayer race is marked as one
    try { e.sr = srCalc(e, null, def); } catch (x) { /* counted live by srOf */ } /* s28r: what this race counts for, under the stats rules */
    const H = this.hist(); H.push(e); while (H.length > HMAX) H.shift(); LS.set('hist', H);
    return e;
  },
  // s21c migration: a championship that was already over before this version goes into the seasons list (the save itself is not touched)
  migrate() {
    try { const c = LS.get('champ', null);
      if (c && typeof c === 'object' && Array.isArray(c.races) && !c.cid) { c.cid = this.newCid(); c.pre21c = (c.results || []).length; LS.set('champ', c); } // an id only; nothing else in the save changes
      if (c && c.over && c.results && c.results.length && !this.seasons().some(s => s.cid === c.cid)) this.fileSeason(Object.assign({}, c, { legacy: true }));
    } catch (e) { console.warn('archive migrate', e); }
  }
};

/* ---------- s28r: STATS RULES (the player, Oct 29 2026) ----------
   1. Points count only from championship races (championship mode and career seasons).
   2. Wins count only from championship races or races of 5+ laps. Podiums, poles and fastest laps follow the same rule as wins.
   3. On his own tracks (track builder, cat 'mine') a win needs a track of at least 3.0 km (as the track screen shows it, one decimal) with at least 10 turns
      (trackTurns, the count the track screen shows) AND a race of at least 5 laps; that holds for championship rounds on his own tracks too.
   4. A multiplayer race is never a championship race here (no points); its win follows rules 2 + 3.
   Each archive row carries sr = { v, L: race laps (null = unknown), len/turns: his own track at race time, w: 1 = counts for wins/podiums/poles/fastest laps,
   p: the points that count }. Old rows get it once from the recount (statsRecount, flag f1d_statsRules); what cannot be worked out counts as NOT qualifying.
   The race history itself is never changed apart from adding sr. */
const SR_V = 1, SR_LAPS = 5, SR_KM = 3, SR_TURNS = 10;
function seasonByCid(cid) { if (!cid) return null; const S = A.seasons(); let s = S.find(x => x && x.cid === cid); if (!s) { const c = LS.get('champ', null); if (c && c.cid === cid) s = c; } return s || null; }
function careerSeason() { const c = LS.get('career_season', null); return c && typeof c === 'object' ? c : null; }
function srDef(r, c, def) { /* the track as it was for that race: the championship's own copy first, then the saved track */
  if (def && def.id === r.track) return def;
  const s = c || (r.champ ? (r.champ.cid ? seasonByCid(r.champ.cid) : careerSeason()) : null);
  if (s && s.defs && s.defs[r.track]) return s.defs[r.track];
  return F.trackById(r.track) || null;
}
function srCalc(r, c, def) {
  const mp = !!r.mp, champ = !!r.champ && !mp;
  let L = isFinite(+r.laps) && +r.laps > 0 ? +r.laps : null;
  if (L == null && r.champ) { const s = c || (r.champ.cid ? seasonByCid(r.champ.cid) : null); const sl = s && s.lapsWas != null && r.champ.round && r.champ.round <= (s.lapsFrom || 0) ? s.lapsWas : s && s.laps; if (+sl > 0) { try { L = F.lapsFor(sl, srDef(r, s, def)); } catch (e) { L = null; } } } /* older rows: the championship's own lap setting (as it was before rule 4 moved it to 10) */
  const q = { v: SR_V, L, w: champ || (L != null && L >= SR_LAPS) ? 1 : 0, p: champ ? (+r.pts || 0) : 0 };
  if (r.cat === 'mine') { const d = srDef(r, c, def); let len = null, turns = null;
    if (d && d.pts && d.pts.length > 4 && isFinite(d.len)) { len = Math.round(d.len); try { turns = F.trackTurns ? F.trackTurns(d) : null; } catch (e) { turns = null; } }
    q.len = len; q.turns = turns;
    if (!(L != null && L >= SR_LAPS && len != null && +(len / 1000).toFixed(1) >= SR_KM && turns != null && turns >= SR_TURNS)) q.w = 0; }
  return q;
}
function srOf(r) { return r && r.sr && r.sr.v === SR_V ? r.sr : srCalc(r || {}); }
A.srOf = srOf; A.SR_V = SR_V;
/* rule 4: a championship race is at least 10 laps. A championship or career season still running below 10 laps is moved to 10 for the races left (results already
   in stay exactly as they are), and so is the career's setting for its next seasons. Cheap and idempotent: runs on every load (also after a backup import). */
function champMinLaps() {
  try {
    [['champ'], ['career_season']].forEach(([K]) => { const c = LS.get(K, null); if (!c || typeof c !== 'object' || c.over || !Array.isArray(c.races)) return;
      if (!c.s16 && c.laps) { const m = { 1: 1, 3: 2, 5: 3, 10: 5, 15: 8, 20: 10 }; c.laps = m[c.laps] || Math.max(1, Math.round(c.laps / 2)); c.s16 = 1; } /* champ.js's own s16 step first, so it can't halve the 10 later */
      if (!(+c.laps >= 10)) { c.lapsWas = c.laps; c.lapsFrom = (c.results || []).length; c.laps = 10; LS.set(K, c); } });
    const k = LS.get('career', null); if (k && k.settings && !(+k.settings.laps >= 10)) { k.settings.laps = 10; LS.set('career', k); }
  } catch (e) { console.warn('champ laps', e); }
}
A.statsRecount = (force) => { /* the one-time recount of every archived race under the rules above (the player: "Yes also from my friend": every phone recounts its own) */
  try { const f = LS.get('statsRules', null); if (!force && f && f.v >= SR_V) return f;
    const H = A.hist(); let n = 0;
    H.forEach(r => { if (!r || typeof r !== 'object' || (r.sr && r.sr.v === SR_V)) return; r.sr = srCalc(r); n++; });
    if (n) LS.set('hist', H);
    const out = { v: SR_V, at: Date.now(), rows: H.length, set: n }; LS.set('statsRules', out); return out;
  } catch (e) { console.warn('stats recount', e); return null; }
};

// ---------- reading it all back ----------
function seasonList() { // every championship we know: filed ones + the one in progress
  const S = A.seasons().slice(), c = champOf();
  if (c && c.results && c.results.length && !S.some(s => s.cid === c.cid)) S.push(Object.assign({}, c, { live: !c.over }));
  return S;
}
function mineKey(c) { return c.me ? 'ME' : (tm(c.team).codes || [])[c.driver]; }
function seasonRaces(c) { // older championship rounds that have no archive row of their own (recorded before s21c)
  const H = A.hist(), out = [];
  (c.results || []).forEach((r, k) => {
    if (H.some(h => h.champ && h.champ.cid && h.champ.cid === c.cid && h.champ.round === k + 1)) return;
    const res = r.res || [], my = res.find(x => x.key === mineKey(c)), w = res.find(x => x.pos === 1) || null;
    const nm = x => x ? { code: x.key === 'ME' ? (tm(x.team).codes || [])[c.driver] : x.key, name: x.name, team: x.team, me: x.key === mineKey(c) || undefined } : null;
    const d = F.trackById(r.track) || (c.defs && c.defs[r.track]) || null;
    out.push({ legacy: true, ts: null, track: r.track, tn: d ? (d.cat === 'mine' ? F.trackFull(d) : d.name) : r.track, tc: d ? d.country || '' : '', cat: d ? d.cat : '', champ: { cid: c.cid, round: k + 1, of: (c.races || []).length },
      win: nm(w), p2: nm(res.find(x => x.pos === 2)), p3: nm(res.find(x => x.pos === 3)), pole: null, fl: null, pos: my && my.pos ? my.pos : null, dnf: !!(my && my.dnf), pts: my ? my.pts : 0, team: c.team, best: null, cars: res.length, grid: null });
  });
  return out;
}
function allRaces() { // newest first; races with no date (before s21c) after the dated ones, in championship order
  const H = A.hist().slice().reverse(), L = [];
  seasonList().forEach(c => L.push(...seasonRaces(c)));
  return H.concat(L.reverse());
}
function champions(c) {
  const CH = window.Champ; if (!CH || !c.names) return {};
  const d = CH.rankD(c, c.pts || {}, (c.results || []).length), t = CH.rankT(c, c.tpts || {});
  const me = d.findIndex(r => CH.isMine(c, r.k));
  return { d: d[0], t: t[0], myPos: me >= 0 ? me + 1 : null, myPts: me >= 0 ? d[me].p : 0, mine: me === 0 };
}
function stats() {
  const R = allRaces(), S = seasonList();
  const st = { races: R.length, wins: 0, poles: 0, podiums: 0, fl: 0, dnfs: 0, pts: 0, nc: 0, titles: 0, ctitles: 0, legacy: 0, tracks: {}, why: {} };
  R.forEach(r => { const q = srOf(r); /* s28r: the stats rules (see srCalc) */
    if (q.w && r.pos === 1) st.wins++; if (q.w && r.pos && r.pos <= 3) st.podiums++; if (r.dnf) { st.dnfs++; const w = r.why ? whyTxt(r.why) : 'unknown'; st.why[w] = (st.why[w] || 0) + 1; } st.pts += q.p || 0;
    if (!q.w && r.pos && r.pos <= 3) st.nc++;
    if (r.legacy) st.legacy++; else { if (q.w && r.poleMe) st.poles++; if (q.w && r.flMe) st.fl++; }
    const k = r.track; const T = st.tracks[k] || (st.tracks[k] = { id: k, tn: r.tn, tc: r.tc, cat: r.cat, races: 0, best: null, wins: 0, pb: null });
    T.races++; if (q.w && r.pos && (T.best == null || r.pos < T.best)) T.best = r.pos; if (q.w && r.pos === 1) T.wins++;
  });
  S.forEach(c => { if (!c.over) return; const x = champions(c); if (x.mine) st.titles++; if (x.t && x.t.t === c.team) st.ctitles++; });
  const B = LS.get('best16', {}) || {};
  Object.keys(B).forEach(key => { const [id, team] = key.split('|'), ms = B[key]; if (!isFinite(ms)) return;
    const d = F.trackById(id); const T = st.tracks[id] || (st.tracks[id] = { id, tn: d ? (d.cat === 'mine' ? F.trackFull(d) : d.name) : id, tc: d ? d.country || '' : '', cat: d ? d.cat : '', races: 0, best: null, wins: 0, pb: null });
    if (!T.pb || ms < T.pb.ms) T.pb = { ms, team }; });
  return st;
}

/* ---------- s30j: DRIVER RATING (the player: "add a rating overall for me too in general") ----------
   OVR 0-99 like the F1 games, worked out READ-ONLY from his recorded championship and career results only (f1d_hist rows of a championship / career
   round that count under the stats rules, plus his own driven sprints from the season saves; no quick races, MP, time trials, nothing simulated).
   Sub-ratings: PACE = finish and grid against what the car should get (its tier: 2 x tier - 0.5 of 22, a career car by the career's own expPos),
   so P2 in the slowest car rates high and P10 in the fastest low; RACECRAFT = places gained start -> finish; CONSISTENCY = how spread his finishes
   are around the car's level, and his own DNFs (a mechanical DNF is not his); WET = PACE in wet sessions; EXPERIENCE = sessions done (a sprint = half).
   Newer sessions weigh more (x0.95 per session back), a sprint half a GP, and every sub-rating starts at 65 and moves toward his results as they
   build up (n / (n + 3)), so one session nudges it, never a jump. A field an old row lacks (no grid, no wet flag, no DNF cause) leaves that part
   out instead of counting against him; no data = no sub-rating (–), and the OVR is made of the parts that have data. */
const rtClamp = (v, a, b) => v < a ? a : v > b ? b : v;
function rtExp(team, n, car) { n = n || 22; let e = null;
  if (car || team === 'own') { try { e = window.Career && window.Career.expOf ? window.Career.expOf(team) : null; } catch (x) { e = null; } }
  if (e == null) { const ids = (F.REAL_TEAMS || []).map(t => t.id), G = F.CAR_GAP || {}, gap = id => G[id] != null ? G[id] : 0.05, L = ids.slice().sort((a, b) => gap(a) - gap(b)), r = L.indexOf(team); e = r < 0 ? 21.5 : 2 * (r + 1) - 0.5; }
  return rtClamp(e * n / 22, 1.2, n - 0.8); }
function rtSessions() {
  const out = [], seen = new Set(), cs = LS.get('career_season', null), K = LS.get('career', null), H = A.hist();
  let R = []; try { R = allRaces(); } catch (e) { R = []; }
  R.forEach(r => { if (!r || !r.champ || r.mp || (r.legacy && !r.champ.cid)) return; /* a career round the archive lists again as a legacy row (while the career season is the engine's) */ let q = null; try { q = srOf(r); } catch (e) { q = null; } if (!q || !q.w) return;
    const car = !r.champ.cid, cur = !!(car && cs && cs.t0 && r.ts && r.ts >= cs.t0);
    out.push({ id: 'h' + (r.ts || '') + '|' + r.track + '|' + r.champ.round, ko: 1, ts: r.ts || 0, round: r.champ.round, cur, car, pos: r.dnf ? null : r.pos || null, dnf: !!r.dnf, mech: !!r.mech, grid: r.gridPL ? null : r.grid || null, wet: !!r.wet, team: r.team, n: r.cars || 22, tr: r.track }); });
  const tsOf = (c, s, kind) => { if (s.ts) return s.ts; let t = 0; (Array.isArray(H) ? H : []).forEach(h => { const ch = h && h.champ; if (!ch || ch.round >= s.round || !h.ts) return;
      if (kind === 'career' ? (ch.cid || !c.t0 || h.ts < c.t0) : ch.cid !== c.cid) return; if (h.ts > t) t = h.ts; }); return t ? t + 1 : (c.t0 || 0) + s.round; };
  const sp = (c, kind, cur) => { if (!c || !Array.isArray(c.sprintRes)) return; const mk = mineKey(c);
    c.sprintRes.forEach(s => { if (!s || s.sim || !Array.isArray(s.res)) return; const me = s.res.find(x => x && x.key === mk); if (!me || me.sim) return;
      const id = (c.cid || kind + (c.t0 || c.year || '')) + '|' + s.round + '|' + s.track; if (seen.has(id)) return; seen.add(id);
      const def = (c.defs && c.defs[s.track]) || F.trackById(s.track) || null;
      if (def && def.cat === 'mine') { let L = null; try { L = F.sprintLaps ? F.sprintLaps(F.lapsFor(c.laps, def)) : null; } catch (e) { L = null; } let q = null; try { q = srOf({ champ: { cid: c.cid || null, round: s.round }, track: s.track, cat: 'mine', laps: L }); } catch (e) { q = null; } if (!q || !q.w) return; }
      out.push({ id, ko: 0, ts: tsOf(c, s, kind), round: s.round, cur, car: kind === 'career', pos: me.dnf ? null : me.pos || null, dnf: !!me.dnf, grid: me.pl ? null : me.grid || null, wet: !!s.wet, team: me.team || c.team, n: s.res.length || 22, tr: s.track }); }); };
  try { sp(cs, 'career', true); } catch (e) { }
  try { (A.seasons() || []).forEach(c => sp(c, 'champ', false)); } catch (e) { }
  try { const ch = LS.get('champ', null); if (ch && !ch.career) sp(ch, 'champ', false); } catch (e) { }
  try { ((K && K.hist) || []).forEach(h => (Array.isArray(h.spr) ? h.spr : []).forEach(x => { const id = 'career' + (h.t0 || h.year || '') + '|' + x.r + '|' + x.t; if (seen.has(id)) return; seen.add(id);
    out.push({ id, ko: 0, ts: x.ts || (h.t0 || 0) + x.r, round: x.r, cur: false, car: true, pos: x.p || null, dnf: !x.p, grid: x.g || null, wet: !!x.w, team: x.tm || h.team, n: x.n || 22, tr: x.t }); })); } catch (e) { }
  return out.sort((a, b) => (a.ts || 0) - (b.ts || 0) || (a.round || 0) - (b.round || 0) || a.ko - b.ko);
}
function rtCalc(S) {
  const N = S.length, acc = { pace: [0, 0], rc: [0, 0], wet: [0, 0] }, cons = []; let ex = 0, gp = 0, spr = 0;
  S.forEach((s, i) => { const w = (s.ko ? 1 : 0.5) * Math.pow(0.95, N - 1 - i); ex += s.ko ? 1 : 0.5; if (s.ko) gp++; else spr++;
    if (s.mech || (s.dnf && !s.ko)) return; /* a mechanical DNF is not his; a sprint DNF has no cause saved: left out */
    const n = s.n || 22, e = s._e != null ? s._e : rtExp(s.team, n, s.car); /* s31a: worked out once per rating() */
    const sc = p => { const f = p <= e ? (e - p) / Math.max(0.2, e - 1) : -(p - e) / Math.max(1, n - e); return 72 + (f >= 0 ? 24 * Math.min(1, f) : 30 * Math.max(-1, f)); };
    const rp = s.pos ? sc(s.pos) : s.dnf ? 48 : null, qp = s.grid ? sc(s.grid) : null, pc = rp != null && qp != null ? 0.65 * rp + 0.35 * qp : rp != null ? rp : qp;
    if (pc != null) { acc.pace[0] += w * pc; acc.pace[1] += w; if (s.wet) { acc.wet[0] += w * pc; acc.wet[1] += w; } }
    if (s.pos && s.grid) { const g = s.grid - s.pos; acc.rc[0] += w * rtClamp(66 + 2.4 * g + (g >= 0 ? 10 * (n - s.pos) / Math.max(1, n - 1) : 0), 35, 99); acc.rc[1] += w; }
    cons.push({ w, d: s.pos ? Math.max(0, s.pos - e) : null }); }); /* s31a: only a finish BELOW the car's level counts against consistency (beating the car is not a spread) */
  const shr = (v, W) => 65 + (v - 65) * W / (W + 3), sub = k => acc[k][1] > 0 ? Math.round(rtClamp(shr(acc[k][0] / acc[k][1], acc[k][1]), 30, 99)) : null;
  let co = null; const f = cons.filter(x => x.d != null);
  if (f.length >= 3) { const Wf = f.reduce((a, x) => a + x.w, 0), sd = Math.sqrt(f.reduce((a, x) => a + x.w * x.d * x.d, 0) / Wf) /* s31a: how far below the car's level, on average (0 = never below it) */, Wa = cons.reduce((a, x) => a + x.w, 0), dr = cons.filter(x => x.d == null).reduce((a, x) => a + x.w, 0) / Wa;
    co = Math.round(rtClamp(shr(rtClamp(94 - 2 * sd - 45 * dr, 35, 97), Wa), 30, 99)); }
  const pace = sub('pace') == null ? 65 : sub('pace'), rc = sub('rc'), wet = sub('wet'), xp = Math.round(40 + 59 * (1 - Math.exp(-ex / 40)));
  const P = [[pace, 0.42], [rc, 0.2], [co, 0.18], [wet, 0.12], [xp, 0.08]].filter(p => p[0] != null), ovr = Math.round(rtClamp(P.reduce((a, p) => a + p[0] * p[1], 0) / P.reduce((a, p) => a + p[1], 0), 0, 99));
  return { ovr, pace, rc, cons: co, wet, exp: xp, n: N, gp, spr };
}
/* s31a (the player's career: "Saudi Arabia: P1 — you win! ... OVR 78 ▼1" in the Cadillac): a session he finishes BETTER than the car's level never moves
   the OVR down. The OVR is walked session by session: a session that would lower it while beating the car's expected position moves it 0 instead, and
   that difference is carried on (so the next average race still reads =, not the held-back drop). Sub-ratings stay the raw numbers. Read-only, as before. */
function rtWalk(S) { let off = 0, prev = null, last = null, d = 0;
  for (let i = 0; i < S.length; i++) { const raw = rtCalc(S.slice(0, i + 1)), s = S[i], good = !!(s.pos && !s.dnf && s._e != null && s.pos < s._e);
    let v = raw.ovr + off; if (prev != null && good && v < prev) { off += prev - v; v = prev; } v = Math.round(rtClamp(v, 0, 99)); d = prev == null ? 0 : v - prev; prev = v; last = raw; }
  const r = last || rtCalc(S); if (last) r.ovr = prev; r.d = d; return r; }
function rtE(S) { const ec = {}; S.forEach(s => { const k = (s.team || '') + '|' + (s.n || 22) + '|' + (s.car ? 1 : 0); if (!(k in ec)) ec[k] = rtExp(s.team, s.n || 22, s.car); s._e = ec[k]; }); return S; }
function rating(o) { o = o || {}; let S = rtSessions(); if (o.skip) S = S.filter(s => !o.skip(s));
  rtE(S);
  return rtWalk(S); /* r.d = the move the newest session made */ }
function ovrHTMLx() { let r = null; try { r = rating(); } catch (e) { return ''; } const d = r.d || 0, col = window.F1Menu && window.F1Menu.ovrCol ? window.F1Menu.ovrCol(r.ovr) : '#ffd200';
  return `<div class="axovr"><div class="o" style="--oc:${col}"><b>${r.ovr}</b><span>OVR</span>${d ? `<i class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲' + d : '▼' + (-d)}</i>` : ''}</div>
    <div class="subs">${[['PACE', r.pace], ['RACECRAFT', r.rc], ['CONSISTENCY', r.cons], ['WET', r.wet], ['EXPERIENCE', r.exp]].map(([l, v]) => `<span><em>${l}</em><b>${v == null ? '–' : v}</b></span>`).join('')}</div>
    <small>DRIVER RATING · from ${r.gp} championship &amp; career race${r.gp === 1 ? '' : 's'}${r.spr ? ' + ' + r.spr + ' sprint' + (r.spr === 1 ? '' : 's') : ''} · moves a little after every race and sprint${r.wet == null ? ' · WET shows after a wet race' : ''}</small></div>`; }

// ---------- the screen ----------
const fdate = ts => { if (!ts) return DASH; const d = new Date(ts); return `${d.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]}${d.getFullYear() !== new Date().getFullYear() ? ' ' + String(d.getFullYear()).slice(2) : ''}`; };
const dot = id => `<i class="axt" style="background:${tm(id).c1}"></i>`;
const who = (p, withT) => p ? `<span class="${p.me ? 'axme' : ''}">${dot(p.team)}${esc(p.name || p.code || '')}</span>${withT && p.ms ? ' <small>' + fmt(p.ms) + '</small>' : ''}` : DASH;
const trk = r0 => { const d = F.trackById(r0.track); const r = d && d.cat === 'retired' ? { ...r0, tn: d.name } : r0; /* s30i: retired tracks show their current name */ return `${d ? F.trackFlagHTML(d) : ''} ${esc(r.tc && r.cat !== 'mine' ? r.tc : r.tn || r.track)}${r.tc && r.cat !== 'mine' && r.tn ? ' <small>' + esc(r.tn) + '</small>' : ''}`; };
const MECH_WHY = { engine: 'engine', gearbox: 'gearbox', hydraulics: 'hydraulics', brakes: 'brakes', puncture: 'puncture', suspension: 'suspension', 'power unit': 'power unit', barrier: 'crash', collision: 'crash', crash: 'crash' }; // s22b
const whyTxt = w => MECH_WHY[w] || (w ? String(w).replace(/^(barrier|collision) \(/, 'crash (') : '');
const posTxt = r => r.dnf ? '<b class="axdnf">DNF</b>' + (r.why ? ' <small class="axwhy">' + esc(whyTxt(r.why)) + '</small>' : '') : r.pos ? `<b class="axp${r.pos <= 3 ? r.pos : ''}">P${r.pos}</b>` : DASH;
const incTxt = r => r.inc && r.inc.length ? `<small class="axinc" title="car problems">🛠 ${r.inc.map(esc).join(' · ')}</small>` : ''; // s23e: what happened to his car, with the cause
const penTxt = r => incTxt(r) + (r.pen || r.tlw ? `<small class="axpen" title="penalties">${r.pen ? '+' + r.pen + 's pen' : ''}${r.tlw ? (r.pen ? ' · ' : '') + r.tlw + ' TL' : ''}${r.tls ? ' (' + r.tls + 's served)' : ''}</small>` : '') + (r.mp ? `<small class="axmp">👥 ${esc(r.mp.vs || 'friend')}${r.mp.vsPos ? ' P' + r.mp.vsPos : r.mp.vsDnf ? ' DNF' : ''}</small>` : ''); // s23
let tab = 'races', filt = 'all';
function racesHTML() {
  let R = allRaces(); if (filt === 'champ') R = R.filter(r => r.champ); else if (filt === 'gp') R = R.filter(r => !r.champ);
  const head = `<div class="axfilt">${[['all', 'ALL'], ['champ', 'CHAMPIONSHIP'], ['gp', 'GRAND PRIX']].map(([k, l]) => `<button data-f="${k}" class="${filt === k ? 'on' : ''}">${l}</button>`).join('')}<span>${R.length} race${R.length === 1 ? '' : 's'}</span></div>`;
  if (!R.length) return head + `<div class="axempty">No races yet. Finish a Grand Prix or a championship round and it shows up here: winner, pole, fastest lap and where you finished.</div>`;
  return head + `<table class="axt axraces"><thead><tr><th>DATE</th><th>TRACK</th><th>WINNER</th><th>POLE</th><th>FASTEST LAP</th><th>YOU</th></tr></thead><tbody>` +
    R.map(r => { const q = srOf(r); return `<tr class="${r.pos === 1 && q.w ? 'axwin' : ''}"><td class="axdate">${fdate(r.ts)}${r.champ ? `<small>R${r.champ.round}${r.champ.of ? '/' + r.champ.of : ''}</small>` : ''}</td><td class="axtrk">${trk(r)}</td><td>${who(r.win)}</td><td>${r.legacy ? DASH : r.pole ? who(r.pole, true) : '<span class="axd" title="no qualifying">— <small>no quali</small></span>'}</td><td>${who(r.fl, true)}</td><td>${posTxt(r)}${q.p ? `<small>+${q.p}</small>` : ''}${penTxt(r)}</td></tr>`; }).join('') /* s28r: only points and wins that count are shown */ + '</tbody></table>' +
    (R.some(r => r.legacy) ? '<div class="axnote">Races from before v s21c have no date, pole or fastest lap saved, so those show —. Every race from now on records them.</div>' : '');
}
function champsHTML() {
  const S = seasonList().slice().reverse();
  if (!S.length) return '<div class="axempty">No championships yet. Start one from PLAY → Championship; every finished season is kept here with its drivers\' and constructors\' champions.</div>';
  let n = S.length;
  return '<div class="axseasons">' + S.map(c => { const x = champions(c), nr = (c.results || []).length, N = (c.races || []).length, k = n--;
    const st = c.over ? `${N} races` : c.live ? `In progress · ${nr}/${N} races` : `Stopped after ${nr}/${N} races`;
    const tD = x.d ? tm(x.d.n.team) : null, tT = x.t ? tm(x.t.t) : null;
    return `<div class="axs ${c.over ? '' : 'axopen'}"><div class="axsh"><b>SEASON ${k}</b><small>${st} · AI ${esc(String(c.diff || 'medium').toUpperCase())}${c.ended ? ' · ' + fdate(c.ended) : ''}</small></div>
      <div class="axsc"><div><em>${c.over ? 'DRIVERS\' CHAMPION' : 'DRIVERS\' LEADER'}</em>${x.d ? `<b class="${x.mine ? 'axme' : ''}">${x.mine && c.over ? '🏆 ' : ''}${dot(x.d.n.team)}${esc(x.d.n.name)}</b><small>${esc(tD.name)} · ${x.d.p} pts</small>` : DASH}</div>
      <div><em>${c.over ? 'CONSTRUCTORS\' CHAMPION' : 'CONSTRUCTORS\' LEADER'}</em>${x.t ? `<b>${dot(x.t.t)}${esc(tT.name)}</b><small>${x.t.p} pts</small>` : DASH}</div>
      <div><em>YOU</em><b>${x.myPos ? 'P' + x.myPos : DASH}</b><small>${esc(tm(c.team).name)} · ${x.myPts} pts</small></div></div>
      <div class="axsr">${(c.races || []).map((id, i) => { const r = (c.results || [])[i], d = F.trackById(id) || (c.defs && c.defs[id]); const w = r && (r.res || []).find(q => q.pos === 1); const my = r && (r.res || []).find(q => q.key === mineKey(c));
        return `<span class="${r ? '' : 'axtodo'}" title="${esc(d ? d.name || '' : id)}">${d ? F.trackFlagHTML(d) : ''}${r ? (my && my.pos === 1 ? '<b>WIN</b>' : my && my.pos ? 'P' + my.pos : my && my.dnf ? 'DNF' : '') : ''}${w && !(my && my.pos === 1) ? '<i>🏆' + esc(w.key) + '</i>' : ''}</span>`; }).join('')}</div></div>`; }).join('') + '</div>';
}
function statsHTML() {
  const s = stats();
  const tile = (n, l, cls) => `<div class="axtile ${cls || ''}"><b>${n}</b><span>${l}</span></div>`;
  const T = Object.values(s.tracks).sort((a, b) => (b.races - a.races) || String(a.tc || a.tn).localeCompare(String(b.tc || b.tn)));
  return `${ovrHTMLx()}<div class="axtiles">${tile(s.races, 'RACES')}${tile(s.wins, 'WINS', 'g')}${tile(s.poles, 'POLES')}${tile(s.podiums, 'PODIUMS')}${tile(s.fl, 'FASTEST LAPS', 'p')}${tile(s.dnfs, 'DNFs')}${tile(s.pts, 'POINTS')}${tile(s.titles, 'TITLES', 'g')}</div>
    <div class="axnote axrules">Points: championships only · Wins &amp; podiums: championships or 5+ laps · Own tracks: 3 km+, 10+ turns, 5+ laps</div>
    ${s.dnfs ? `<div class="axnote axdnfs">DNFs by reason: ${Object.keys(s.why).sort((x, y) => s.why[y] - s.why[x]).map(k => `<b>${esc(k === 'unknown' ? 'not recorded (before v s22b)' : k)}</b> ${s.why[k]}`).join(' · ')}</div>` : ''}
    ${s.legacy ? `<div class="axnote">${s.legacy} older championship race${s.legacy > 1 ? 's' : ''} count for races, wins, podiums, DNFs and points; poles and fastest laps are counted from v s21c on.</div>` : ''}
    <table class="axt axtracks"><thead><tr><th>TRACK</th><th>RACES</th><th>WINS</th><th>BEST FINISH</th><th>PERSONAL BEST LAP</th></tr></thead><tbody>${T.length ? T.map(t => { const d = F.trackById(t.id);
      return `<tr><td class="axtrk">${d ? F.trackFlagHTML(d) : ''} ${esc(t.cat === 'mine' ? t.tn : (t.tc ? t.tc + ' · ' : '') + (d ? d.name : t.tn))}</td><td>${t.races || DASH}</td><td>${t.wins || (t.races ? 0 : DASH)}</td><td>${t.best ? `<b class="axp${t.best <= 3 ? t.best : ''}">P${t.best}</b>` : DASH}</td><td>${t.pb ? `<b>${fmt(t.pb.ms)}</b> <small>${dot(t.pb.team)}${esc(tm(t.pb.team).name)}</small>` : DASH}</td></tr>`; }).join('') : `<tr><td colspan="5" class="axempty">Drive a lap anywhere and your best lap per track shows up here.</td></tr>`}</tbody></table>`;
}
function backupHTML() {
  return `<div class="axbk"><div class="axbkc"><h4>EXPORT SAVE</h4><p>Turns your whole save (championship, archive, stats, best laps, your tracks, your driver, settings) into one text code. Keep it in Notes or send it to yourself.</p>
      <div class="axrow"><button class="btn primary" id="axExp">MAKE BACKUP CODE</button><label class="axchk"><input type="checkbox" id="axGhost" checked> with ghost laps</label></div><div id="axExpOut"></div></div>
    <div class="axbkc"><h4>IMPORT SAVE</h4><p>Paste a backup code. It is checked first; your save only changes after you confirm.</p>
      <textarea id="axImpTxt" placeholder="Paste your backup code (F1D1-…)" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></textarea>
      <div class="axrow"><button class="btn" id="axImpChk">CHECK CODE</button><label class="btn small axfile">FROM FILE<input type="file" id="axImpFile" accept=".txt,text/plain"></label></div><div id="axImpOut"></div></div></div>`;
}
function draw() {
  document.querySelectorAll('#axTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
  const body = $('#axBody');
  try { body.innerHTML = tab === 'races' ? racesHTML() : tab === 'champs' ? champsHTML() : tab === 'stats' ? statsHTML() : backupHTML(); }
  catch (e) { console.warn('archive draw', e); body.innerHTML = '<div class="axempty">Could not read this part of the save.</div>'; }
  body.scrollTop = 0;
  body.querySelectorAll('.axfilt button').forEach(b => b.onclick = () => { filt = b.dataset.f; draw(); });
  if (tab === 'backup') bindBackup();
  if (tab === 'stats') { const t = document.createElement('button'); t.className = 'btn gold2 axtrbtn'; t.type = 'button'; t.textContent = '🏆 OPEN TROPHY ROOM'; t.onclick = () => A.trophyRoom(); body.prepend(t); }
}
A.open = (t) => { if (t) tab = t; F.show('archive'); draw(); };
document.querySelectorAll('#axTabs button').forEach(b => b.addEventListener('click', () => { tab = b.dataset.t; draw(); }));
{ const b = $('#axBtn'); if (b) b.addEventListener('click', () => A.open()); }
// s21f: the trophy room (its own module, loaded on first open)
let trP = null, trE0 = null; /* s27a: the trophy room screen opens on the tap itself (the 3D shelves fill in when loaded), and a failed load says so instead of doing nothing */
A.trophyRoom = () => { const em = $('#trEmpty'); if (em && trE0 == null) trE0 = em.innerHTML; if (em) em.innerHTML = trE0;
  if (!trP) { try { F.show('troom'); } catch (e) {} }
  return (trP || (trP = import('./troom.js' + window.F1D_VQ()))).then(m => { m.open(); return m; }).catch(e => { console.warn('trophy room load/open failed', e); trP = null; if (em) { const msg = e && (e.message || e.name) ? String(e.message || e.name).slice(0, 180) : 'Unknown error'; em.hidden = false; em.innerHTML = 'Trophy Room error: ' + esc(msg); } }); };
{ const b = $('#trBtn'); if (b) b.addEventListener('click', () => A.trophyRoom()); const c = $('#trAx'); if (c) c.addEventListener('click', () => A.open('stats')); }

// ---------- backup code ----------
// F1D1-<crc32 of the JSON>-<base64url(gzip(JSON))>   (F1D0-… = the same without gzip, for a browser with no CompressionStream)
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = u8 => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return ((c ^ 0xFFFFFFFF) >>> 0).toString(16).padStart(8, '0'); };
const b64u = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const pipe = (u8, T) => new Response(new Blob([u8]).stream().pipeThrough(T)).arrayBuffer().then(b => new Uint8Array(b));
const canZip = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
function saveKeys() { const out = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('f1d_') === 0) out[k] = localStorage.getItem(k); } return out; }
A.exportCode = async (noGhost) => {
  const data = saveKeys(); if (noGhost) Object.keys(data).forEach(k => { if (k.indexOf('f1d_ghost16_') === 0) delete data[k]; }); const json = JSON.stringify({ app: 'f1d', v: 1, ver: window.F1D_VERSION || '', at: Date.now(), data });
  const raw = new TextEncoder().encode(json), crc = crc32(raw);
  if (canZip()) { try { return 'F1D1-' + crc + '-' + b64u(await pipe(raw, new CompressionStream('gzip'))) + '.end'; } catch (e) { /* fall through */ } }
  return 'F1D0-' + crc + '-' + b64u(raw) + '.end';
};
A.readCode = async (txt) => { // never touches the save: returns { ok, err, bundle, summary }
  const s = String(txt || '').replace(/\s+/g, ''); const m = s.match(/F1D([01])-([0-9a-f]{8})-([A-Za-z0-9_-]+)/); // the code ends with .end, so words pasted after it are not read as part of it
  if (!m) return { ok: false, err: 'That is not an F1 Drive backup code (it should start with F1D1-).' };
  let raw; try { raw = unb64u(m[3]); } catch (e) { return { ok: false, err: 'The code is damaged (bad characters). Copy the whole code again.' }; }
  if (m[1] === '1') { if (!canZip()) return { ok: false, err: 'This browser cannot unpack that code.' }; try { raw = await pipe(raw, new DecompressionStream('gzip')); } catch (e) { return { ok: false, err: 'The code is incomplete or damaged. Copy the whole code again.' }; } }
  if (crc32(raw) !== m[2]) return { ok: false, err: 'The code is incomplete or damaged (checksum does not match). Copy the whole code again.' };
  let b; try { b = JSON.parse(new TextDecoder().decode(raw)); } catch (e) { return { ok: false, err: 'The code is damaged (cannot read it).' }; }
  if (!b || b.app !== 'f1d' || b.v !== 1 || !b.data || typeof b.data !== 'object' || Array.isArray(b.data)) return { ok: false, err: 'That code is not an F1 Drive save.' };
  const keys = Object.keys(b.data); if (!keys.length) return { ok: false, err: 'That backup is empty, so nothing was changed.' };
  if (keys.length > 5000) return { ok: false, err: 'That code has too many entries to be an F1 Drive save.' };
  const val = {};
  for (const k of keys) { const v = b.data[k]; if (k.indexOf('f1d_') !== 0 || typeof v !== 'string') return { ok: false, err: 'That code has something in it that is not F1 Drive save data.' };
    try { val[k] = JSON.parse(v); } catch (e) { return { ok: false, err: 'Part of that save is damaged (' + esc(k.slice(4)) + ').' }; } }
  const c = val.f1d_champ; if (c != null && (typeof c !== 'object' || !Array.isArray(c.races) || !Array.isArray(c.results))) return { ok: false, err: 'The championship inside that code is damaged, so nothing was changed.' };
  const h = Array.isArray(val.f1d_hist) ? val.f1d_hist.length : 0, ss = Array.isArray(val.f1d_seasons) ? val.f1d_seasons.length : 0, mt = Array.isArray(val.f1d_mytracks) ? val.f1d_mytracks.length : 0, pb = val.f1d_best16 && typeof val.f1d_best16 === 'object' ? Object.keys(val.f1d_best16).length : 0;
  const me = val.f1d_me && val.f1d_me.name ? val.f1d_me.name + (val.f1d_me.num ? ' #' + val.f1d_me.num : '') : '';
  const champ = c ? (c.over ? `finished championship (${c.results.length} races)` : `championship at round ${c.i + 1}/${c.races.length}`) : 'no championship';
  return { ok: true, bundle: b, summary: { at: b.at, ver: b.ver, keys: keys.length, champ, races: h, seasons: ss, tracks: mt, pbs: pb, me } };
};
A.restore = (bundle) => { // all-or-nothing: on any failure the save that was there is put back exactly
  const before = saveKeys(), put = (o) => { Object.keys(o).forEach(k => localStorage.setItem(k, o[k])); };
  const wipe = () => { Object.keys(saveKeys()).forEach(k => localStorage.removeItem(k)); };
  try { wipe(); put(bundle.data); const now = saveKeys(); const bad = Object.keys(bundle.data).some(k => now[k] !== bundle.data[k]) || Object.keys(now).length !== Object.keys(bundle.data).length; if (bad) throw new Error('readback'); return { ok: true }; }
  catch (e) { try { wipe(); put(before); } catch (e2) { /* keep trying below */ } return { ok: false, err: 'The phone would not store that save (' + (e && e.name === 'QuotaExceededError' ? 'not enough space' : 'storage error') + '). Your old save was put back.' }; }
};
function bindBackup() {
  const out = $('#axExpOut');
  $('#axExp').onclick = async () => {
    out.innerHTML = '<p>Packing…</p>'; let code; try { code = await A.exportCode(!$('#axGhost').checked); } catch (e) { out.innerHTML = '<p class="axerr">Could not make the code.</p>'; return; }
    const kb = (code.length / 1024).toFixed(code.length > 10240 ? 0 : 1);
    out.innerHTML = `<textarea id="axCode" readonly>${esc(code)}</textarea><div class="axrow"><button class="btn primary" id="axCopy">COPY</button>${navigator.share ? '<button class="btn" id="axShare">SHARE</button>' : ''}<button class="btn small" id="axFile">SAVE FILE</button><small>${kb} KB · ${esc(window.F1D_VERSION || '')}</small></div>${code.length > 60000 ? '<p class="axnote">Long code: WhatsApp cuts messages this long, so use SAVE FILE or Notes, or untick ghost laps for a shorter one.</p>' : ''}`;
    const ta = $('#axCode');
    $('#axCopy').onclick = async () => { let ok = false; try { await navigator.clipboard.writeText(code); ok = true; } catch (e) { ta.focus(); ta.select(); try { ok = document.execCommand('copy'); } catch (e2) {} } $('#axCopy').textContent = ok ? 'COPIED ✓' : 'SELECT & COPY'; };
    const sh = $('#axShare'); if (sh) sh.onclick = () => { navigator.share({ title: 'F1 Drive backup', text: code }).catch(() => {}); };
    $('#axFile').onclick = () => { const name = 'f1-drive-backup-' + new Date().toISOString().slice(0, 10) + '.txt', blob = new Blob([code], { type: 'text/plain' });
      try { const f = new File([blob], name, { type: 'text/plain' }); if (navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f], title: 'F1 Drive backup' }).catch(() => {}); return; } } catch (e) {}
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };
  };
  const io = $('#axImpOut');
  const check = async (txt) => {
    io.innerHTML = '<p>Checking…</p>'; const r = await A.readCode(txt);
    if (!r.ok) { io.innerHTML = `<p class="axerr">✕ ${r.err}<br><small>Nothing was changed.</small></p>`; return; }
    const s = r.summary;
    io.innerHTML = `<div class="axsum"><b>✓ Valid backup</b><small>made ${s.at ? new Date(s.at).toLocaleString() : '?'}${s.ver ? ' · v ' + esc(s.ver) : ''}</small>
      <ul>${s.me ? `<li>Driver: ${esc(s.me)}</li>` : ''}<li>${esc(s.champ)}</li><li>${s.races} archived race${s.races === 1 ? '' : 's'} · ${s.seasons} past season${s.seasons === 1 ? '' : 's'}</li><li>${s.pbs} best lap${s.pbs === 1 ? '' : 's'} · ${s.tracks} track${s.tracks === 1 ? '' : 's'} of your own</li></ul>
      <button class="btn danger" id="axRestore">REPLACE MY SAVE WITH THIS</button><small>Everything on this phone is replaced by the backup.</small></div>`;
    $('#axRestore').onclick = () => {
      if (!confirm('Replace the save on this phone with this backup? Your current championship, archive and best laps here will be replaced.')) return;
      const res = A.restore(r.bundle);
      if (!res.ok) { io.innerHTML = `<p class="axerr">✕ ${res.err}</p>`; return; }
      io.innerHTML = '<p class="axok">✓ Save restored. Reloading…</p>'; setTimeout(() => location.reload(), 600);
    };
  };
  $('#axImpChk').onclick = () => check($('#axImpTxt').value);
  $('#axImpFile').onchange = e => { const f = e.target.files && e.target.files[0]; if (!f) return; f.text().then(t => { $('#axImpTxt').value = t.slice(0, 200) + (t.length > 200 ? '…' : ''); check(t); }); e.target.value = ''; };
}
A.migrate();
champMinLaps(); A.statsRecount(); /* s28r */
})();
