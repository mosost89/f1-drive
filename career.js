// F1 Drive s25 — CAREER: part 1 ROOKIE (your own driver, the second Cadillac seat, offers from better teams as your reputation grows) and part 2 TEAM OWNER
// (a 12th team with your name, colours, livery and engine; a small budget, cheap drivers first, prize money + sponsors fund R&D and better drivers).
// Each season runs on the real 2026 calendar through the championship engine (weekends with FP / sprint / quali / GP) under its own saves: f1d_career + f1d_career_season.
(() => {
'use strict';
const F = window.F1D, S = F.state, LS = F.LS, esc = F.esc, $ = s => document.querySelector(s), DB = window.F1DB, MN = window.F1Menu;
const KEY = 'career_season', CH = () => window.Champ;
const CAL = () => F.TRACKS.filter(t => t.cat === 'current').map(t => t.id); /* the real 2026 calendar, in order */
/* s36o (the player, Dec 28: "Completely random" and "I mean random tracks also classic"): 2026 runs the real calendar. From 2027 the rounds are drawn from every track in the game
   (current, classic, future; his own drawn tracks are not included), never Pescara, in a fully random order. No fixed opener or finale. The same career and year always give the
   same calendar; each career draws its own. A season already saved keeps its own c.races. */
const CAL_NEVER = new Set(['it-1924']);
function calFor(year, k) {
  const base = CAL(); if (!(year > 2026)) return base;
  let s = (year * 2654435761 + (k && k.calSalt || 0)) >>> 0; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const out = F.TRACKS.filter(t => (t.cat === 'current' || t.cat === 'classic' || t.cat === 'future') && !CAL_NEVER.has(t.id)).map(t => t.id);
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), t = out[i]; out[i] = out[j]; out[j] = t; }
  return out.slice(0, base.length);
}
const PTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const ENGINES = [
  { id: 'mercedes', name: 'Mercedes', gap: -0.003, fee: 4.5, trait: { power: -0.0008 }, note: 'strongest 2026 power unit' },
  { id: 'ferrari', name: 'Ferrari', gap: -0.0022, fee: 4.0, trait: {}, note: 'strong all-rounder' },
  { id: 'rbf', name: 'Red Bull Ford', gap: -0.002, fee: 3.8, trait: { power: -0.0004 }, note: 'new, good top speed' },
  { id: 'honda', name: 'Honda', gap: -0.0012, fee: 3.2, trait: { street: -0.0006 }, note: 'Aston Martin works unit' },
  { id: 'audi', name: 'Audi', gap: 0, fee: 2.5, trait: {}, note: 'new works unit, cheapest' }];
const LIVS = ['classic', 'split', 'stripes', 'arrow', 'fade'];
const SPONSORS = ['Apex Energy', 'Nordlicht Bank', 'Vertex Cloud', 'Kairo Watches', 'BlueLine Fuel', 'Orbit Mobile', 'Sakura Tyres Co.', 'Helix Tools'];
const OWN_ID = 'own', BASE_GAP = 0.063, START_BUDGET = 12; /* s25d (the player, 11:10 PM): "worse than Cadillac at the start but still realistic, not a tractor": ~0.4 s a lap behind Cadillac (0.058). His own car now really has this pace (game.js careerParams). */
/* s25d progression: each R&D step ~0.15-0.2 s; the factory also develops the car race by race (dev, fastest while the car is far back); S1 back of the grid -> Haas/Audi/Williams pace, S2 -> Racing Bulls/Alpine or better, S3 front-running */
const RD_AERO = 0.0024, RD_POW = 0.002, DEV_RATE = 0.0004;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rnd = (a, b) => a + Math.random() * (b - a);
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
const money = MN.money, ovrHTML = MN.ovrHTML, flag = MN.flag;
function oldRivalChatter(line) {
  return typeof line === 'string' && /^(?:🔥 RIVALRY: |🔥 .*The rivalry runs on\.$|⚠️ .*One more and they will call it a feud\.$|🧊 Your rivalry with .* has cooled off\.$|🎙\uFE0F? .+ after .+: "|🎙️ .+, (?:after \d+ straight over you|\d+ points (?:behind|ahead of) you): "|🎙️ .+: "\d+ in a row for him now\.|⚔️ .* (?:teammate duel at |takes the teammate battle from )|🌡️ .* (?:garage is yours right now|has the .* garage behind him)|📣 .* publicly backs )/.test(line);
}
const load = () => { const k = LS.get('career', null); if (k && Array.isArray(k.news)) k.news = k.news.filter(n => !oldRivalChatter(n)); return k; }, save = k => LS.set('career', k), season = () => LS.get(KEY, null), saveSeason = c => LS.set(KEY, c);

/* ---------- the database inside a career: ratings change with age, juniors move up, regens appear ---------- */
let BASE = null;
function snapBase() { if (BASE) return; BASE = {}; DB.LIST.forEach(d => BASE[d.code] = { pace: d.pace, racecraft: d.racecraft, wet: d.wet, consistency: d.consistency, cat: d.cat, team: d.team, ovr: d.ovr, salary: d.salary }); }
function useDB(k) { snapBase(); leaveDB(); (k.regens || []).forEach(r => { if (!DB.BY[r.code]) { const d = Object.assign({}, r); DB.LIST.push(d); DB.BY[d.code] = d; } });
  Object.keys(k.rat || {}).forEach(c => { const d = DB.BY[c]; if (!d) return; Object.assign(d, k.rat[c]); d.ovr = DB.ovrOf(d); d.salary = DB.salaryOf(d.ovr); });
  if (k.me) { const m = k.me; DB.extra[m.code] = { code: m.code, name: m.name, nat: m.nat || '', born: m.born || (k.year - 20), num: +m.num || null, cat: 'ME', team: '', pace: m.ovr, racecraft: m.ovr, wet: m.ovr, consistency: m.ovr, ovr: m.ovr, salary: 0, last: 'You', me: true }; }
  DB.inCareer = true; }
function leaveDB() { if (!BASE) return; for (let i = DB.LIST.length - 1; i >= 0; i--) if (!BASE[DB.LIST[i].code]) { delete DB.BY[DB.LIST[i].code]; DB.LIST.splice(i, 1); }
  DB.LIST.forEach(d => Object.assign(d, BASE[d.code])); DB.extra = {}; DB.inCareer = false; }
const drv = code => DB.get(code);
const ovr = code => { const d = drv(code); return d ? d.ovr : 70; };

/* ---------- teams, tiers, reputation ---------- */
const teamIds = k => F.REAL_TEAMS.map(t => t.id).concat(k && k.mode === 'owner' ? [OWN_ID] : []);
function carGap(k, id) { return id === OWN_ID ? ownGap(k) : id === 'aston' ? 0.025 : F.CAR_GAP[id] != null ? F.CAR_GAP[id] : 0.05; } /* Aston: car + driver in astonGap, ~0.025 */
function tierRank(k, id) { const L = teamIds(k).slice().sort((a, b) => carGap(k, a) - carGap(k, b)); return L.indexOf(id) + 1; }
function expPos(k, id) { return Math.min(teamIds(k).length * 2, 2 * tierRank(k, id) - 0.5); }
/* reputation each team wants before it calls (0-100) */
function repNeed(k, id) { const r = tierRank(k, id), n = teamIds(k).length; return Math.round(clamp(12 + 66 * Math.pow((n - r) / (n - 1), 0.9), 0, 80)); }
function teamName(k, id) { return id === OWN_ID ? (k.extra && k.extra.name) || 'My Team' : F.teamById(id).name; }
function teamCol(k, id) { const t = id === OWN_ID ? k.extra : F.REAL_TEAMS.find(x => x.id === id); if (!t) return '#888'; return t.c1 === '#151515' || t.c1 === '#1B2A6B' ? t.c2 : t.c1; }
function expectText(k, id, ease) { const e = expPos(k, id) + (ease || 0) * 2; /* s33c: a negotiated ease moves the band */
  return e <= 2 ? 'win the title' : e <= 4.5 ? 'win races' : e <= 7 ? 'podiums' : e <= 11 ? 'regular points' : e <= 15 ? 'fight for points' : e <= 19 ? 'beat the backmarkers' : 'beat your teammate, grab a point'; }
function expEaseOf(k, team) { return k.expEase && k.expEase.team === team ? (k.expEase.n || 0) * 2 : 0; } /* s33c: positions the team forgives him, from his negotiated contract */

/* ---------- own team car (owner) ---------- */
/* s36q (the player, Dec 31: "Make sure that buying reliability actually makes my car more reliable and less problems and DNFs"): each level cuts his team's
   mechanical risk by a fifth of what is left (level 0 as before; 5 = a third of it, 10 = a tenth) and slows his parts' wear by 4 %. */
const relF = k => Math.pow(0.8, clamp((k.owner && k.owner.rd && k.owner.rd.rel) || 0, 0, 10));
function eng(k) { return ENGINES.find(e => e.id === (k.owner && k.owner.engine)) || ENGINES[4]; }
function ownGap(k) { const o = k.owner || { rd: {} }, rd = o.rd || {}; return Math.max(0, BASE_GAP + eng(k).gap - RD_AERO * (rd.aero || 0) - RD_POW * (rd.power || 0) - (o.dev || 0)); }
function devStep(k) { return DEV_RATE * clamp(ownGap(k) / 0.045, 0.3, 1); } /* s25d: the factory's own race-by-race development */
function ownExtra(k) { const e = k.extra || {}, gap = ownGap(k), sv = clamp(96 - 133 * gap, 84, 97), rd = (k.owner && k.owner.rd) || {};
  const codes = (k.seats[OWN_ID] || [null, null]).map((c, i) => c || ('OW' + (i + 1)));
  return { id: OWN_ID, name: e.name, c1: e.c1, c2: e.c2, c3: e.c3, liv: e.liv, nat: e.nat, gap, s: [clamp(sv + 0.6 * (rd.power || 0) - 0.5, 84, 97), clamp(sv + 0.3 * (rd.power || 0), 84, 97), clamp(sv + 0.4 * (rd.aero || 0) - 0.4, 84, 97)],
    trait: Object.assign({}, eng(k).trait), rel: clamp(3.0 - 0.2 * (rd.rel || 0), 0.9, 3), relF: relF(k), codes, drivers: codes.map(c => (drv(c) || { name: c }).name) }; }

/* ---------- the grid this season (seats; the player's seat holds 'ME') ---------- */
function seatedCodes(k) { const L = []; Object.keys(k.seats).forEach(t => k.seats[t].forEach(c => { if (c && c !== 'ME') L.push(c); })); return L; }
function gridCfg(k) {
  const used = new Set(seatedCodes(k)), seats = {};
  Object.keys(k.seats).forEach(t => { seats[t] = k.seats[t].map((c, di) => { if (c && c !== 'ME') return c; if (c === 'ME' && k.me && k.me.code) return k.me.code; if (t === OWN_ID) return 'OW' + (di + 1); const r = F.REAL_TEAMS.find(x => x.id === t), rc = r && r.codes[di];
    if (rc && !used.has(rc)) { used.add(rc); return rc; } const f = DB.LIST.find(d => !used.has(d.code) && d.cat !== 'F1' && d.cat !== 'ME'); if (f) { used.add(f.code); return f.code; } return rc; }); });
  const cfg = { seats: {} }; Object.keys(seats).forEach(t => { if (t !== OWN_ID) cfg.seats[t] = seats[t]; });
  if (k.mode === 'owner') { const ex = ownExtra(k); ex.codes = seats[OWN_ID] || ex.codes; ex.drivers = ex.codes.map((c, i) => k.seats[OWN_ID][i] === 'ME' ? k.me.name : (drv(c) || { name: c }).name); cfg.extra = ex; }
  return cfg;
}
/* s25e: his car number, editable any time between sessions (rookie and team owner when he drives): no duplicates on this career's grid */
function numsTaken(k) { const s = {}; Object.keys(k.seats).forEach(t => (k.seats[t] || []).forEach(x => { if (!x || x === 'ME') return; const n = F.STW_NUM[x] != null ? F.STW_NUM[x] : (drv(x) || {}).num; if (n != null && n !== '') s[n] = x; })); return s; }
function freeNum(k, from) { const s = numsTaken(k); for (let n = from || 2; n < 100; n++) if (!s[n]) return n; for (let n = 1; n < 100; n++) if (!s[n]) return n; return ''; }
function setMyNum(n) { const k = load(); if (!k || !k.me) return 'no driver'; n = Math.round(+n); if (!(n >= 1 && n <= 99)) return 'Pick a number from 1 to 99.';
  const who = numsTaken(k)[n]; if (who) return `#${n} is ${(drv(who) || { name: who }).name}'s number — pick another (#${freeNum(k, n)} is free).`;
  k.me.num = n; k.news.unshift(`🔢 Your car number is now #${n}.`); save(k); const c = season(); if (c && c.me) { c.me.num = n; saveSeason(c); } C.enter(k); return null; }
function numRow(k) { return `<div class="row"><span>Car number</span><span><input id="caNum" type="number" min="1" max="99" inputmode="numeric" value="${esc(String(k.me.num || ''))}" style="width:52px;font:900 13px TW,sans-serif;background:#111;color:#fff;border:1px solid #444;border-radius:6px;padding:3px 4px;text-align:center"> <button class="btn small" id="caNumSet">SET</button></span></div><div id="caNumMsg" style="font-size:11px;color:#ff8a80"></div>`; }
function bindNum() { const b = $('#caNumSet'); if (!b) return; b.onclick = () => { const err = setMyNum($('#caNum').value); if (err) { $('#caNumMsg').textContent = err; return; } draw(); }; }
function mySeat(k) { for (const t of Object.keys(k.seats)) { const i = k.seats[t].indexOf('ME'); if (i >= 0) return { team: t, di: i }; } return null; }
function mateCode(k) { const s = mySeat(k); return s ? k.seats[s.team][1 - s.di] : null; }

/* ---------- create ---------- */
function realSeats() { const s = {}; F.REAL_TEAMS.forEach(t => s[t.id] = t.codes.slice()); return s; }
function initContracts(k) { const ct = {}; seatedCodes(k).forEach(c => { const o = ovr(c), age = DB.age(drv(c) || {}, k.year); ct[c] = { until: k.year + (o >= 88 ? 2 : o >= 84 ? 1 : 0) + (age < 24 ? 1 : 0) + (Math.random() < 0.4 ? 1 : 0), salary: (drv(c) || {}).salary || 1 }; }); return ct; }
const SETTINGS0 = { laps: 10, diff: 'medium', fp: true, quali: true, sprints: true, crashes: false };
function newCareer(mode, me, team, settings) {
  const k = { v: 1, mode: mode === 'reserve' ? 'rookie' : mode, year: 2026, season: 1, me, seats: realSeats(), rep: mode === 'owner' ? 0 : 10, offers: [], accepted: null, news: [], hist: [], proc: 0, h2h: { r: [0, 0], q: [0, 0] }, rat: {}, regens: [], retired: [], settings: Object.assign({}, SETTINGS0, settings || {}), midDone: false, endDone: false };
  snapBase(); leaveDB(); useDB(k);
  if (mode === 'reserve') { const t = 'cadillac', cc = k.seats[t], di = ovr(cc[0]) <= ovr(cc[1]) ? 0 : 1; k.reserve = { team: t, di, fp: 0, called: false }; k.team = t; k.seat = di;
    k.news.unshift(`Cadillac sign you as RESERVE DRIVER for ${k.year}. You get the car on Fridays: drive FP1s, impress the pit wall, and the race seat is yours.`); }
  else if (mode === 'rookie') { const t = 'cadillac', c = k.seats[t], di = ovr(c[0]) <= ovr(c[1]) ? 0 : 1, out = c[di]; c[di] = 'ME'; k.team = t; k.seat = di;
    k.news.unshift(`You sign for Cadillac for ${k.year}, replacing ${(drv(out) || {}).name || out}. Target: ${expectText(k, t)}.`); }
  else { k.extra = team.extra; k.owner = { budget: Math.round((START_BUDGET - (ENGINES.find(e => e.id === team.engine) || ENGINES[4]).fee) * 10) / 10, engine: team.engine, rd: { aero: 0, power: 0, rel: 0 }, spons: SPONSORS[Math.floor(Math.random() * SPONSORS.length)], income: [], drives: !!me, pv: PAY_V };
    k.seats[OWN_ID] = [me ? 'ME' : null, null]; k.team = OWN_ID; k.seat = 0;
    k.news.unshift(`${team.extra.name} is born: ${money(START_BUDGET)} start budget, ${eng(k).name} engines ${money(eng(k).fee)} for ${k.year}: ${money(k.owner.budget)} left. Hire ${me ? 'a teammate' : 'two drivers'} to make the grid.`); }
  k.ct = initContracts(k);
  save(k); return k;
}
function newSeasonObj(k) {
  const s = mySeat(k), drive = s ? s : { team: k.team, di: k.seat || 0 }, st = k.settings;
  const c = { races: calFor(k.year, k), sprintRounds: k.year > 2026 ? [2, 6, 7, 11, 14, 18] : undefined, i: 0, laps: Math.max(10, +st.laps || 10), diff: st.diff, quali: st.quali, sprints: st.sprints, fp: k.reserve && !k.reserve.called ? true : st.fp, crashes: st.crashes, defs: {}, team: drive.team, driver: drive.di,
    me: s ? { name: k.me.name, code: k.me.code, num: k.me.num, nat: k.me.nat || '', helmet: k.me.helmet || '#ffd400' } : null, pts: {}, tpts: {}, results: [], over: false, s16: 1, career: 1, year: k.year, gridCfg: gridCfg(k), pitOrder: (k.hist && k.hist.length && k.hist[k.hist.length - 1].tord) || null, t0: Date.now() /* s28f: when the season started (its poles for the trophy room) */ };
  saveSeason(c); k.proc = 0; k.h2h = { r: [0, 0], q: [0, 0] }; k.midDone = false; k.endDone = false; save(k); return c;
}

/* ---------- entering / leaving ---------- */
const C = window.Career = {
  enter(k) { k = k || load(); if (!k) return null; if (!k.calSalt) { k.calSalt = 1 + Math.floor(Math.random() * 2147483646); save(k); } if (k.mode === 'owner' && !k.qBookId) { k.qBookId = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10); save(k); } useDB(k); F.setCareerPace({ form: k.form || {}, tech: k.tech || {}, me: compLoss(k), mech: compRisk(k), book: k.qBookId }); /* s32z (s33a: + component wear; s33b: + the mid-race issue odds worn parts add) */ const c = season();
    if (c && !c.over) { c.gridCfg = gridCfg(k); if (k.mode === 'owner' && !mySeat(k)) { c.team = OWN_ID; c.driver = k.seat || 0; c.me = null; } else if (k.mode === 'owner' && k.me) { const s = mySeat(k); if (s && (!c.me || c.driver !== s.di)) { c.team = OWN_ID; c.driver = s.di; c.me = { name: k.me.name, code: k.me.code, num: k.me.num, nat: k.me.nat || '', helmet: k.me.helmet || '#ffd400' }; } } /* s25e: back in the car */ saveSeason(c); F.applyGrid(c.gridCfg); } else if (c) F.applyGrid(c.gridCfg);
    CH().KEY = KEY; if (k.me) F.DRV_GAP.__ME = DB.gapOf(k.me.ovr); return k; },
  leave() { if (DB.inCareer) leaveDB(); if (F.setCareerPace) F.setCareerPace(null); if (F.setFormCtx) F.setFormCtx(null); }, /* s32z */
  reserveOn() { const k = this.enter(); return k && k.reserve && !k.reserve.called ? k : null; }, /* s33i */
  reserveDone() { const k = this.enter(); if (!k || !k.reserve || k.reserve.called) return; /* s33i: FP1 over, the race drivers take the weekend */
    const WE = window.Weekend, w = WE.w, fr = w && w.fp ? (w.fp[1] || w.fp[Object.keys(w.fp)[0]] || null) : null;
    const c = season(); WE.w = null; if (c) { delete c.wk; saveSeason(c); }
    let pos = null; if (fr && fr.rows) { const pi = fr.rows.findIndex(r => r.f && r.f.player); if (pi >= 0 && fr.rows[pi].t != null) pos = pi + 1; }
    k.reserve.fp = (k.reserve.fp || 0) + 1;
    const def = c && c.races ? F.trackById(c.races[Math.max(0, c.i)]) : null, nm = def ? (def.country || def.name) : 'FP1';
    if (pos != null) { const e = expPos(k, k.reserve.team), d = clamp((e - pos) * 0.7, -4, 6); k.rep = clamp(k.rep + d, 0, 100);
      k.news.unshift(pos <= 8 ? `\u{1F7E3} FP1 at ${nm}: P${pos}. The pit wall is buzzing - "that's a statement," your engineer grins.` :
        pos <= 14 ? `\u{1F7E3} FP1 at ${nm}: P${pos}. "Clean session. That's what we needed to see."` :
        `\u{1F7E3} FP1 at ${nm}: P${pos}. "Tough one. Learn the car - your chance will come."`); }
    else k.news.unshift(`\u{1F7E3} FP1 at ${nm}: no time set. The team needed data, not excuses.`);
    save(k);
    if (c && !c.over) { simRound(k, c); process(k, c); }
    if ((k.reserve.fp || 0) >= 3 && !k.reserve.called) callUp(k, c, 'fp');
    this.hub(); },
  hub() { let k = this.enter(); if (!k) { this.create('rookie'); return; } if (!season()) { newSeasonObj(k); k = this.enter(); } catchUp(k); F.show('career'); draw(); }, /* s29u: rounds raced but never processed (he left by MENU / closed the app) are paid here */
  afterRound() { const k = this.enter(); if (!k) return; catchUp(k); process(k, season()); F.show('career'); draw(); },
  /* s29u: champ.js raceDone calls this the moment a career Grand Prix result is saved, so the team is paid however he leaves the race (before, only the NEXT button paid) */
  paid() { const k = load(); if (!k) return null; if (!DB.inCareer) useDB(k); catchUp(k); return load(); },
  /* s29u: the money line on the race result panel / standings after a career Grand Prix (owner mode) */
  moneyLine() { const k = load(), c = season(); if (!k || !c || k.mode !== 'owner' || !k.owner || !k.owner.last || k.owner.last.round !== c.results.length) return ''; const L = k.owner.last;
    return `<div class="camoney" style="margin:4px 0 6px;padding:6px 10px;border-radius:8px;background:rgba(59,209,111,.14);border:1px solid rgba(59,209,111,.5);font-size:13px;line-height:1.35">💰 <b style="color:#3bd16f">${esc(teamName(k, OWN_ID))} +${money1(L.tot)}</b> · sponsors ${money1(L.sp != null ? L.sp : L.tot)} · prize ${money1(L.prize || 0)}${L.pos ? ' (' + esc(L.pos.join(', ')) + ')' : ''} · budget <b>${money1(k.owner.budget)}</b></div>`; },
  create(mode) { this.leave(); F.applyGrid(null); F.show('career'); drawCreate(mode); },
  newMenu() { const k = load(); F.show('career'); body().innerHTML = `<div class="ca">${head(null, k ? 'NEW CAREER' : 'YOUR CAREER', '')}<p style="color:#ccc;font-size:13px">${k ? `A new career replaces the one you have (${esc(k.me ? k.me.name : k.extra ? k.extra.name : '')}, ${k.year}).` : 'Rookie takes the second Cadillac seat right away. Reserve starts one step back: Friday FP1s, then earn the call-up.' /* s33i */}</p>
    <div class="cabtns" style="margin-top:8px"><button class="btn big primary" id="caNR">ROOKIE (CADILLAC)</button><button class="btn big" id="caNE">RESERVE DRIVER (CADILLAC)</button><button class="btn big" id="caNO">TEAM OWNER (12TH TEAM)</button>${k ? '<button class="btn big" id="caKeep">KEEP MY CAREER</button>' : ''}</div></div>`;
    bindHome(); $('#caNR').onclick = () => this.create('rookie'); $('#caNE').onclick = () => this.create('reserve'); $('#caNO').onclick = () => this.create('owner'); const kp = $('#caKeep'); if (kp) kp.onclick = () => this.hub(); }, /* s33i: no career yet - nothing to keep */
  applyGridPenalties: applyCareerGridPenalties,
  expOf: team => { const k = load(); return k ? expPos(k, team) : null; }, /* s30j: the driver rating (archive.js) reads what a career car is expected to get */
  sprints: () => { const k = load(); return k ? (k.hist || []).filter(h => Array.isArray(h.spr)).map(h => ({ year: h.year, t0: h.t0 || null, team: h.team, spr: h.spr })) : []; }, /* s30j: finished seasons' sprints */
  /* used by the tests */ _sim: n => simAll(n), _state: () => ({ k: load(), c: season() }), ENGINES, repNeed: id => repNeed(load(), id), gridCfg: () => gridCfg(load()), _new: (mode, me, team, st) => { const k = newCareer(mode, me, team, st); newSeasonObj(k); return C.enter(k); }, _next: () => { nextSeason(load()); return load(); }, _cal: calFor,
  _save: k => save(k), _offers: when => { const k = load(); makeOffers(k, when || 'end'); save(k); return k.offers; }, _neg: (i, lever) => negPush(load(), i, lever), _accept: i => acceptOffer(load(), i), _expEase: () => load().expEase || null, _exp: team => { const k = load(); return expPos(k, team) + expEaseOf(k, team); }, _uiOffers: () => { drawOffers(load()); return body().innerHTML; }, _uiNeg: i => { drawNeg(load(), i); return body().innerHTML; }, /* s33c: the negotiation test hooks */
  _callUp: why => { const k = load(); callUp(k, season(), why || 'fp'); return load(); }, /* s33i */ _rivEv: (round, nm) => { const k = load(); rivalryEvents(k, season(), round); save(k); return k.rivEv || null; }, /* s33d: the rivalry event test hook */ _silly: round => { const k = load(); sillySeason(k, season(), round); save(k); return load().nx || null; }, /* s33e: the silly-season test hook */ _press: (res, round, nm) => { const k = load(); pressFeed(k, res, nm || 'Japan'); save(k); return k.news[0] || null; }, /* s33g: the post-race press test hook */ _hireRaw: (i, code) => { const k = load(); const d = drv(code); k.owner.budget = Math.round((k.owner.budget - d.salary) * 10) / 10; k.seats[OWN_ID][i] = code; k.ct[code] = { until: k.year + 1, salary: d.salary }; save(k); C.enter(k); return k; }
};

/* ---------- per-round processing: reputation, head-to-head, your skill, money, offers ---------- */
function myKey(c) { return c.me ? 'ME' : F.teamById(c.team) ? F.teamById(c.team).codes[c.driver] : null; }
/* s29u: an owner save from before s29u: the rounds it already paid got no race prize money; pay that once (k.owner.pv), then process any round not processed yet */
function catchUp(k) { const c = season(); if (!k || !c || !Array.isArray(c.results)) return false; let ch = false;
  if (k.mode === 'owner' && k.owner && k.owner.pv !== PAY_V) { const n = Math.min(k.proc || 0, c.results.length); let add = 0;
    let paid = 0; for (let r = 0; r < n; r++) try { const P = ownPay(k, c.results[r].res || []); add += P.prize; paid += P.sp; } catch (e) {}
    add = Math.round(add * 10) / 10; k.owner.pv = PAY_V; ch = true; if (k.owner.sy !== k.year) { k.owner.sy = k.year; k.owner.sEarn = Math.round(paid * 10) / 10; k.owner.sRaces = n; } /* "Earned in <year>" starts with what those rounds paid */
    if (add > 0) { k.owner.budget = Math.round((k.owner.budget + add) * 10) / 10; k.owner.earned = Math.round(((k.owner.earned || 0) + add) * 10) / 10; sEarn(k, add); k.owner.back = { n, add, year: k.year };
      k.news.unshift(`💰 Race prize money for the ${n} race${n > 1 ? 's' : ''} already run in ${k.year}: +${money1(add)} · budget ${money1(k.owner.budget)}`); } }
  if ((k.proc || 0) < c.results.length || sprOpen(k, c).length) { process(k, c); return true; } /* s30j: a sprint not counted in the career yet counts too */
  if (!k.spv) { k.spv = SPR_V; ch = true; }
  if (ch) save(k); return ch; }
function sEarn(k, v) { const o = k.owner; if (o.sy !== k.year) { o.sy = k.year; o.sEarn = 0; o.sRaces = 0; } o.sEarn = Math.round(((o.sEarn || 0) + v) * 10) / 10; }
/* s32a: season-long form and paddock rivalries. Results feed the next simulated weekend; form rises after beating the car's expected result and fades back toward neutral. */
/* s32b: each career round gets a saved paddock technical bulletin. Parts upgrades
   permanently improve a team's simulated pace; a replacement component carries a grid drop. */
function roundTech(k, c) {
  k.tech = k.tech || {}; k.techEvents = k.techEvents || {};
  const key = String(k.year) + ':' + String(c.i + 1);
  if (k.techEvents[key]) return k.techEvents[key];
  const ids = teamIds(k).filter(id => id !== OWN_ID);
  const shuffled = ids.slice().sort(() => Math.random() - 0.5);
  const count = 1 + (Math.random() < 0.42 ? 1 : 0) + (Math.random() < 0.12 ? 1 : 0);
  const events = [];
  shuffled.slice(0, count).forEach((team, n) => {
    const seats = k.seats[team] || [];
    const drivers = seats.filter(x => x && x !== 'ME'); /* the player's own car is never picked: with his car, nothing happens by itself - a penalty only ever comes from a component HE chose to take */
    if (!drivers.length) return;
    const code = drivers[Math.floor(Math.random() * drivers.length)];
    const part = ['new floor','front wing','rear wing','power-unit component','suspension package'][Math.floor(Math.random() * 5)];
    const pace = 0.0025 + Math.random() * 0.0045;
    const penalty = part === 'power-unit component' ? (Math.random() < 0.22 ? 10 : 5) : (Math.random() < 0.12 ? 5 : 0);
    k.tech[team] = Math.min(0.025, (k.tech[team] || 0) + pace);
    events.push({ team, code, part, pace, penalty });
  });
  /* a lower-ranked team occasionally nails a special upgrade and jumps forward */
  if (Math.random() < 0.16) {
    const weak = ids.slice().sort((a,b) => tierRank(k,b)-tierRank(k,a))[0];
    if (weak && !events.some(e => e.team === weak)) {
      const seats = (k.seats[weak] || []).filter(x => x && x !== 'ME'), code = seats[Math.floor(Math.random() * seats.length)];
      if (code) { const pace = 0.004 + Math.random() * 0.004; k.tech[weak] = Math.min(0.025, (k.tech[weak] || 0) + pace); events.push({ team: weak, code, part: 'breakthrough upgrade', pace, penalty: 0, surprise: true }); }
    }
  }
  k.techEvents[key] = events;
  return events;
}
function applyCareerGridPenalties(grid, ctx, onlyOwner = false) {
  const k = load(), c = season();
  if (!k || !c || !ctx || !ctx.career || c.over || ctx.round !== c.i + 1) return grid;
  const own = k.mode === 'owner';
  if (onlyOwner && !own) return grid;
  if (own && c.wk && c.wk.i === c.i && c.wk.ownerTech && c.wk.grid) return c.wk.grid;
  const events = roundTech(k, c), penalties = events.filter(e => e.penalty > 0), playerPenalty = k.compPen && k.compPen.n && grid.some(g => g.player);
  if (own) { // The next driven GP uses the new AI parts right away, as a simulated GP already does.
    F.setCareerPace({ form: k.form || {}, tech: k.tech || {}, me: compLoss(k), mech: compRisk(k), book: k.qBookId });
  }
  if (!own && !penalties.length && !playerPenalty) { save(k); return grid; } /* s33a: his own component penalty applies even when no AI one does */
  let out = grid.slice();
  penalties.forEach(e => {
    const at = out.findIndex(g => {
      if (g.player) return c.me && e.code === 'ME';
      const t = F.teamById(g.team); return t && t.codes[g.di] === e.code;
    });
    if (at < 0) return;
    const item = out.splice(at, 1)[0], to = Math.min(out.length, at + e.penalty);
    out.splice(to, 0, item);
    e.applied = true;
  });
  c.wk = Object.assign(c.wk || { i: c.i }, { penalties: penalties.filter(e => e.applied).map(e => ({ code:e.code, team:e.team, penalty:e.penalty, part:e.part })) });
  if (own) { c.wk.ownerTech = true; c.wk.grid = out; }
  if (playerPenalty) { const n = k.compPen.n, at = out.findIndex(g => g.player); /* s33a: his component penalty, one combined total taken at this Grand Prix */
    const back = at >= 0 && at + n >= out.length;
    if (at >= 0) { const item = out.splice(at, 1)[0]; out.splice(Math.min(out.length, at + n), 0, item); }
    (c.wk.penalties = c.wk.penalties || []).push({ code: 'ME', team: c.team, penalty: n, part: (k.compPen.parts || []).join(', ') });
    const defC = F.trackById(c.races[c.i]); k.news.unshift(`📉 ${n}-place grid penalty at ${defC ? (defC.country || defC.name) : 'this race'} (${(k.compPen.parts || []).join(', ')}): ${back ? 'you start from the back' : 'you drop ' + n + ' place' + (n > 1 ? 's' : '')}.`);
    k.compPen = null; }
  save(k); saveSeason(c);
  return out;
}
/* ---------- s33a (the player, Nov 29: "we can change components and get a grid penalty ... add a lot of real stuff"): the car's
   power unit, gearbox and ERS wear over the season. Worn parts cost pace (nothing early, the full loss at 100 %). A fresh part is free
   inside the season allocation (real F1 numbers: 4 power units, 4 ERS, 5 gearboxes); beyond it the part carries a grid penalty at the
   next Grand Prix - the penalty follows him into a driven race (applyCareerGridPenalties) and into a sim (simRound). ---------- */
const COMP = [
  { id: 'pu', name: 'Power unit', max: 4, pen: 10, wear: [0.085, 0.115], loss: 0.004 },
  { id: 'ers', name: 'ERS', max: 4, pen: 5, wear: [0.07, 0.095], loss: 0.0025 },
  { id: 'gb', name: 'Gearbox', max: 5, pen: 5, wear: [0.075, 0.1], loss: 0.0015 }];
function comps(k) { if (!k.comp || typeof k.comp !== 'object') k.comp = {}; COMP.forEach(p => { const x = k.comp[p.id]; if (!x || typeof x.w !== 'number' || typeof x.n !== 'number') k.comp[p.id] = { w: 0, n: 1 }; }); return k.comp; }
function compLoss(k) { const cm = comps(k); return COMP.reduce((a, p) => a + p.loss * Math.pow(clamp(cm[p.id].w, 0, 1), 2), 0); } /* the pace the worn parts cost, as a gap fraction */
/* s33b (the player, Nov 30: worn kept components raise the odds of a mid-race problem): k = the issue-chance multiplier (1 = a fresh car, up to
   ~2.6 with everything worn out), worst = the part most likely to cause it (a worn PU fails as an engine, a worn gearbox as a gearbox) */
function compRisk(k) { const cm = comps(k); let m = 1, worst = null, ww = 0.55;
  COMP.forEach(p => { const w = clamp(cm[p.id].w, 0, 1); if (w > 0.55) m += Math.min(0.65, (w - 0.55) * 1.5); if (w > ww) { ww = w; worst = p.id; } });
  return { k: Math.min(2.6, Math.round(m * 100) / 100), worst }; }
function compWearRound(k, c, nm) { const cm = comps(k), slow = k.mode === 'owner' ? 1 - 0.04 * clamp((k.owner.rd && k.owner.rd.rel) || 0, 0, 10) : 1;
  COMP.forEach(p => { const x = cm[p.id], was = x.w; x.w = clamp(x.w + rnd(p.wear[0], p.wear[1]) * slow, 0, 1);
    if (was < 0.9 && x.w >= 0.9) k.news.unshift(`⚠️ Your ${p.name.toLowerCase()} is at ${Math.round(x.w * 100)}% at ${nm} - badly worn and costing pace. Fit a new one${x.n >= p.max ? ' (+' + p.pen + ' grid places, over the allocation)' : ''}.`); }); }
function compHTML(k, c) {
  if (k.mode === 'owner' ? !!(c && !c.me && k.owner.boss) /* boss only: no car of his to look after */ : k.mode !== 'rookie' || !k.me) return ''; const cm = comps(k);
  const rows = COMP.map(p => { const x = cm[p.id], w = Math.round(clamp(x.w, 0, 1) * 100), colr = x.w >= 0.9 ? '#ff5a4f' : x.w >= 0.7 ? '#ffd200' : '#3bd16f';
    return `<div class="row"><span>${p.name} <small style="color:#999">#${x.n}${x.n > p.max ? ' · over allocation' : ''}</small></span><span style="display:flex;align-items:center;gap:6px"><span class="cabar" style="display:inline-block;width:64px"><i style="width:${w}%;background:${colr}"></i></span><b>${w}%</b><button class="btn small xs" data-comp="${p.id}" title="Fit a new ${p.name.toLowerCase()}">NEW${x.n >= p.max ? ' +' + p.pen : ''}</button></span></div>`; }).join('');
  const pend = k.compPen && k.compPen.n ? `<div class="row"><span>Pending grid penalty</span><b style="color:#ff5a4f">${k.compPen.n} places · ${esc((k.compPen.parts || []).join(', '))}</b></div>` : '';
  const loss = compLoss(k);
  return `<div class="capanel" style="--a:#ff8700"><h4>Car components</h4>${rows}${pend}<div class="row"><span>Pace lost to wear</span><b>${loss < 0.0002 ? 'none' : '≈ ' + (loss * 80).toFixed(1) + ' s/lap'}</b></div><small style="color:#999;font-size:10px">Free changes left this season: ${COMP.map(p => Math.max(0, p.max - cm[p.id].n) + ' ' + p.name.toLowerCase()).join(' · ')}. Over that, a new part is a grid penalty. Worn parts also make a mid-race problem more likely.</small></div>`;
}
function updateForm(k, res) {
  k.form = k.form || {};
  res.forEach(x => {
    if (!x || !x.key || (x.key === 'ME' && !k.me)) return;
    const expected = 2 * tierRank(k, x.team) - 0.5;
    const delta = x.pos ? clamp((expected - x.pos) * 0.00009, -0.00025, 0.00025) : -0.0002;
    k.form[x.key] = Math.round(clamp((k.form[x.key] || 0) * 0.72 + delta * 10, -0.009, 0.009) * 1e6) / 1e6;
  });
}
/* s34f (the player, Dec 3: "everything separate": the driver market resolves DURING the season, one signing at a time). The market state lives in k.nx (year, a copy of the next
   year's seats, a queue of dated events, who is announced). From round 4 it is planned once: every driver who will retire (the same age odds the rollover always used) and every
   expiring contract gets an event on a round of its own, each preceded by a rumor two rounds earlier; a vacated seat gets its own rumor, then the signing 2-3 rounds after (a top
   team can poach a better driver from a lower one, which vacates THAT seat in turn). Nothing touches k.seats until nextSeason applies k.nx, so the live grid and every driven race
   stay as they were; rollover finalizes the events still open. This replaces the s33e feed (rumor, done deal, whisper, retirement watch), whose lines now come from real decisions. */
function mkSay(k, nx, line, code, log) { k.news.unshift(line); if (code) nx.told.push(code); if (log) nx.log.unshift(line); }
function mkAdd(nx, e) { nx.ev.push(e); nx.ev.sort((a, b) => a.r - b.r); }
function mkTeamOf(nx, code) { for (const t of Object.keys(nx.seats)) { const i = nx.seats[t].indexOf(code); if (i >= 0) return { t, di: i }; } return null; }
/* s36n: news through the season. Some expiring contracts are not renewed (OUT), his own drivers can announce retirement, and rivals show their hand for his expiring
   drivers during the season instead of after it. Also tops up a market that was planned before this build. */
function mkExtra(k, c, round, nx) {
  if (nx.v2) return; nx.v2 = 1; nx.dropped = nx.dropped || {}; nx.held = nx.held || [];
  const L = c.races.length, y = k.year, lo = Math.max(round + 3, 7), hi = L - 6;
  /* s36o: a rival after his expiring driver is decided now, before any seat is shown as confirmed (announced later by mkOwnBids) */
  if (k.mode === 'owner' && !nx.ownDone) (k.seats[OWN_ID] || []).forEach(x => { const ct = x && x !== 'ME' && k.ct[x]; if (!ct || ct.until > y) return; const bid = mkBid(k, nx, x); ct.prebid = { y, t: bid ? bid.t : null, di: bid ? bid.di : null }; if (bid) { nx.held.push(bid.code); nx.ev = nx.ev.filter(e => e.code !== bid.code); } });
  if (lo > hi) return;
  let drops = 0;
  nx.ev.filter(e => e.t === 'resign').sort(() => Math.random() - 0.5).forEach(e => { const d = drv(e.code); if (!d || drops >= 4) return; const o = d.ovr, p = o < 78 ? 0.45 : o < 82 ? 0.3 : o < 86 ? 0.12 : 0;
    if (Math.random() < p) { drops++; e.t = 'drop'; nx.ev.forEach(x => { if (x.t === 'resignRumor' && x.code === e.code) x.t = 'dropRumor'; }); } });
  if (k.mode === 'owner') (k.seats[OWN_ID] || []).forEach(code => { if (!code || code === 'ME') return; const d = drv(code); if (!d) return; const age = DB.age(d, y + 1), p = age >= 40 ? 0.85 : age >= 38 ? 0.5 : age >= 36 ? 0.22 : age >= 33 && d.ovr < 77 ? 0.18 : 0;
    if (Math.random() < p) { const r = Math.round(rnd(lo, hi)); mkAdd(nx, { r: r - 2, t: 'ownRetireRumor', code }); mkAdd(nx, { r, t: 'ownRetire', code }); } });
}
function mkBid(k, nx, x) {
  if (!(ovr(x) >= 78 && Math.random() < 0.55)) return null; const open = []; F.REAL_TEAMS.forEach(t => { if (carGap(k, t.id) >= ownGap(k)) return; (nx.seats[t.id] || []).forEach((code, di) => { if (code && code !== 'ME' && !nx.told.includes(code) && !(nx.held || []).includes(code) && !nx.ev.some(e => e.code === code && /retire/i.test(e.t))) open.push({ t: t.id, di, code }); }); });
  open.sort((a, b) => ovr(a.code) - ovr(b.code)); return open[Math.floor(Math.random() * Math.min(3, open.length))] || null;
}
function mkOwnBids(k, c, round, nx) {
  const at = Math.ceil(c.races.length * 0.65);
  if (k.mode === 'owner' && !nx.ownDone && !nx.ownHint && round >= at - 3 && round < at) { nx.ownHint = 1; (k.seats[OWN_ID] || []).forEach(x => { const ct = x && x !== 'ME' && k.ct[x]; if (ct && ct.prebid && ct.prebid.y === k.year && ct.prebid.t) rum(k, round, `${teamName(k, ct.prebid.t)} are keeping an eye on your driver ${(drv(x) || {}).name}.`); }); }
  if (k.mode !== 'owner' || nx.ownDone || round < at || round > c.races.length) return; nx.ownDone = 1; nx.held = nx.held || [];
  (k.seats[OWN_ID] || []).forEach(x => { if (!x || x === 'ME' || nx.retired.includes(x)) return; const ct = k.ct[x]; if (!ct || ct.until > k.year) return;
    const pre = ct.prebid && ct.prebid.y === k.year ? ct.prebid : null, bid = pre ? (pre.t ? pre : null) : mkBid(k, nx, x);
    ct.ownSeen = k.year; ct.rival = bid ? bid.t : null; ct.hold = bid ? { t: bid.t, di: bid.di } : null;
    if (bid && !pre) { nx.held.push(bid.code); nx.ev = nx.ev.filter(e => e.code !== bid.code); }
    k.news.unshift(bid ? `\u{1F525} ${teamName(k, bid.t)} want ${(drv(x) || {}).name}, whose contract ends after ${k.year}. Re-sign him at season's end or lose him.` : `\u23F3 ${(drv(x) || {}).name}'s contract with you ends after ${k.year}. You can re-sign him at season's end.`);
    if (bid && nx.seats[bid.t] && nx.seats[bid.t][bid.di]) rum(k, round, `${(drv(nx.seats[bid.t][bid.di]) || {}).name}'s seat at ${teamName(k, bid.t)} could be at risk if they land ${(drv(x) || {}).name}.`); });
}
/* s36o: next season's calendar is confirmed a few rounds at a time: opener and finale first, then the rest in a seeded order; all of it by the last rounds */
function calOpen(k, c, y1, round) {
  const n = calFor(y1, k).length, L = c.races.length; if (c.over) round = L; if (round < 2) return new Set();
  let s = (y1 * 2246822519 + (k.calSalt || 0)) >>> 0; const r = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const mid = []; for (let i = 1; i < n - 1; i++) mid.push(i); for (let i = mid.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = mid[i]; mid[i] = mid[j]; mid[j] = t; }
  const cnt = 2 + Math.floor((n - 2) * clamp((round - L * 0.12) / (L * 0.9 - L * 0.12), 0, 1));
  return new Set([0, n - 1].concat(mid).slice(0, cnt));
}
/* s36p (the player, Dec 28 5:15 PM: "Everything should be talked about in the updates before driver changes and tracks"): a rumour layer. Nothing about next season's
   drivers or calendar is confirmed until it was talked about in an earlier round. Some talk is wrong and fades; it only ever names drivers who cannot move and venues that are
   not on next season's calendar, so a confirmation never contradicts what happens. */
const RUMOUR = '\u{1F5E3}\uFE0F RUMOUR: ';
function rum(k, round, text) { const t = RUMOUR + text; k.news.unshift(t); k.rum = (k.rum || []).filter(x => x.y === k.year).concat({ y: k.year, r: round, t }).slice(-60); }
const oneOf = a => a[Math.floor(Math.random() * a.length)];
function rumourList(k) { return (k.rum || []).filter(x => x.y === k.year).slice().reverse(); }
function mkMain(nx, code, types) { return nx.ev.find(x => x.code === code && types.includes(x.t)); }
/* the last word before a confirmation: every event due next round (or overdue) gets a "nearly there" line; this also counts as talked about */
function mkRumours(k, c, round, nx) {
  const y1 = k.year + 1, nm = code => (drv(code) || {}).name || code;
  nx.ev.filter(e => e.r <= round + 1 && !e.close).forEach(e => {
    const pos = e.code ? mkTeamOf(nx, e.code) : null, tn = pos ? teamName(k, pos.t) : '';
    if (e.t === 'resign' && pos) rum(k, round, oneOf([`${tn} and ${nm(e.code)} are close to a new deal.`, `${nm(e.code)} is expected to stay at ${tn}; the paperwork is said to be nearly done.`]));
    else if (e.t === 'drop' && pos) rum(k, round, oneOf([`${tn} have made up their minds on ${nm(e.code)}, and it does not look good for him.`, `${nm(e.code)}'s camp is talking to other teams. ${tn} are not expected to keep him.`]));
    else if (e.t === 'retire' && pos) rum(k, round, `${nm(e.code)} is expected to say something about his future very soon.`);
    else if (e.t === 'ownRetire' && (k.seats[OWN_ID] || []).includes(e.code)) rum(k, round, `Your driver ${nm(e.code)} has asked for a meeting about his future.`);
    else if (e.t === 'fill' && e.pick && nx.seats[e.team] && !nx.seats[e.team][e.di]) rum(k, round, oneOf([`${teamName(k, e.team)} are closing in on ${nm(e.pick.code)} for ${y1}.`, `${nm(e.pick.code)} has reportedly been to the ${teamName(k, e.team)} factory. An announcement could be close.`]));
    else return;
    e.close = round; if (e.heard == null) e.heard = round;
  });
}
/* talk that goes nowhere: a settled driver linked with another seat, then dropped */
function mkNoise(k, c, round, nx) {
  const L = c.races.length, y1 = k.year + 1, nm = code => (drv(code) || {}).name || code;
  if (!nx.noise) { nx.noise = []; const n = 3; for (let i = 0; i < n; i++) nx.noise.push({ at: Math.round(2 + (L - 10) * (i + Math.random()) / n) }); }
  nx.noise.forEach(x => {
    if (!x.code && !x.done && round >= x.at) {
      const own = k.seats[OWN_ID] || [], used = nx.noise.map(z => z.code), pool = [];
      Object.keys(nx.seats).forEach(t => nx.seats[t].forEach(code => { if (code && code !== 'ME' && !own.includes(code) && !used.includes(code) && !nx.told.includes(code) && !mkPending(nx, code) && mkSettled(k, nx, code) && ovr(code) >= 80) pool.push({ code, t }); }));
      const d = pool.length ? oneOf(pool) : null, to = d ? oneOf(Object.keys(nx.seats).filter(t => t !== d.t && carGap(k, t) <= carGap(k, d.t) + 0.002)) || oneOf(Object.keys(nx.seats).filter(t => t !== d.t)) : null;
      if (!d || !to) { x.done = 1; return; }
      x.code = d.code; x.to = to; x.end = round + 3 + Math.floor(Math.random() * 3);
      rum(k, round, oneOf([`${teamName(k, to)} are said to be sounding out ${nm(d.code)} for ${y1}.`, `Shock move? ${nm(d.code)} has been linked with ${teamName(k, to)}.`]));
    } else if (x.code && !x.done && round >= Math.min(x.end, L)) { x.done = 1; rum(k, round, `The ${nm(x.code)} to ${teamName(k, x.to)} talk has cooled. Nothing in it, say people close to both.`); }
  });
}
function calNoise(k, c, round, T, prev, next) {
  const L = c.races.length, y1 = k.year + 1, nm = id => { const d = F.trackById(id); return d ? d.name : String(id); };
  if (!T.noise) { const pool = F.TRACKS.filter(t => (t.cat === 'current' || t.cat === 'classic' || t.cat === 'future') && !CAL_NEVER.has(t.id) && !next.includes(t.id) && !prev.includes(t.id)).map(t => t.id);
    T.noise = []; for (let i = 0; i < 3 && pool.length; i++) T.noise.push({ id: pool.splice(Math.floor(Math.random() * pool.length), 1)[0], at: Math.round(2 + (L - 10) * (i + Math.random()) / 3) }); }
  T.noise.forEach(x => {
    if (!x.said && !x.done && round >= x.at) { x.said = round; x.end = round + 3 + Math.floor(Math.random() * 3); rum(k, round, oneOf([`${nm(x.id)} is pushing for a place on the ${y1} calendar.`, `Organisers at ${nm(x.id)} are said to be in talks about ${y1}.`])); }
    else if (x.said && !x.done && round >= Math.min(x.end, L)) { x.done = 1; rum(k, round, `${nm(x.id)}'s push for a ${y1} date has stalled.`); }
  });
}
function calTease(k, c, round) {
  const y1 = k.year + 1, prev = c.races, next = calFor(y1, k), L = prev.length, nm = id => { const d = F.trackById(id); return d ? d.name : String(id); }, seen = new Set(k.calSeen || CAL());
  if (!k.calTold || k.calTold.year !== y1 || k.calTold.v !== 2) k.calTold = { year: y1, v: 2, gone: 0, slots: [], lines: [] };
  const T = k.calTold, say = line => { T.lines.push(line); k.news.unshift(line); };
  const out = prev.filter(id => next.indexOf(id) < 0), groups = []; for (let i = 0; i < out.length; i += 4) groups.push(out.slice(i, i + 4));
  const lo = Math.ceil(L * 0.3), hi = Math.floor(L * 0.85), due = j => Math.round(lo + (hi - lo) * j / Math.max(1, groups.length - 1));
  const list = ids => ids.length > 1 ? ids.slice(0, -1).map(nm).join(', ') + ' and ' + nm(ids[ids.length - 1]) : nm(ids[0]);
  T.heard = T.heard || {}; T.goneHeard = T.goneHeard || {}; const last = c.over || round >= L;
  /* first the talk, two rounds ahead of each confirmation */
  const talk = () => {
    groups.forEach((g, j) => { if (j >= T.gone && T.goneHeard[j] == null && (last || round >= due(j) - 2)) { T.goneHeard[j] = round; rum(k, round, `${list(g)} ${g.length > 1 ? 'are' : 'is'} fighting to stay on the ${y1} calendar.`); } });
    const soon = Array.from(calOpen(k, c, y1, Math.min(L, round + 2))).filter(i => !T.slots.includes(i) && T.heard[i] == null).sort(() => Math.random() - 0.5);
    soon.forEach(i => { T.heard[i] = round; });
    const stay = soon.filter(i => prev.includes(next[i])).map(i => next[i]), come = soon.filter(i => !prev.includes(next[i])).map(i => next[i]);
    for (let i = 0; i < come.length; i += 3) { const g = come.slice(i, i + 3), many = g.length > 1; rum(k, round, oneOf([`${list(g)} ${many ? 'are' : 'is'} in talks to join the ${y1} calendar.`, `Word is ${list(g)} could be on the ${y1} calendar.`, `${list(g)} ${many ? 'have' : 'has'} been mentioned for a ${y1} date.`])); }
    if (stay.length) rum(k, round, `${list(stay)} ${stay.length > 1 ? 'look' : 'looks'} set to keep a place in ${y1}.`);
  };
  if (last) talk();
  groups.forEach((g, j) => { if (j === T.gone && T.goneHeard[j] != null && (last || (round >= due(j) && T.goneHeard[j] < round))) { T.gone++; say(`\u274C NEXT SEASON: off the ${y1} calendar: ${g.map(nm).join(', ')}.`); } });
  const fresh = Array.from(calOpen(k, c, y1, round)).filter(i => !T.slots.includes(i) && T.heard[i] != null && (last || T.heard[i] < round)).sort((a, b) => a - b);
  if (fresh.length) { T.slots.push(...fresh); say(`\u{1F5D3}\uFE0F ${y1} calendar confirmed: ${fresh.map(i => `R${i + 1} ${nm(next[i])}${prev.indexOf(next[i]) < 0 ? (seen.has(next[i]) ? ' (returns)' : ' (new)') : ''}`).join(', ')}.`); }
  if (!last) talk();
  calNoise(k, c, round, T, prev, next);
}
/* s36o: a driver is "settled" for next season once announced, or under contract past this one with nothing pending; a settled driver is shown as confirmed and is never moved again */
function mkPending(nx, code) { return nx.ev.some(e => e.code === code) || (nx.held || []).includes(code); }
function mkSettled(k, nx, code) { return nx.told.includes(code) || (!mkPending(nx, code) && !!k.ct[code] && k.ct[code].until > k.year); }
function mkPick(k, nx, t, freeOnly) {
  const own = new Set((k.seats[OWN_ID] || []).filter(Boolean)), inNx = new Set(Object.values(nx.seats).flat().filter(Boolean)), top = tierRank(k, t) <= 4, y = k.year + 1;
  let best = null;
  DB.LIST.forEach(d => { if (d.cat === 'ME' || k.retired.includes(d.code) || nx.retired.includes(d.code) || own.has(d.code) || (nx.held || []).includes(d.code) || (nx.dropped || {})[t] === d.code) return;
    let from = null; if (inNx.has(d.code)) { if (freeOnly) return; const p = mkTeamOf(nx, d.code); if (!(top && p && p.t !== t && tierRank(k, p.t) > tierRank(k, t) + 1 && (d.ovr || 0) >= 82)) return; from = p.t; if (mkSettled(k, nx, d.code) || (nx.held || []).includes(d.code) || nx.ev.some(e => e.code === d.code && /retire/i.test(e.t))) return; }
    const sc = (d.ovr || 0) + rnd(0, 3.5) + (DB.age(d, y) < 24 ? 1 : 0) - (from ? 2 : 0); if (!best || sc > best.sc) best = { sc, d, from }; });
  return best ? { code: best.d.code, from: best.from } : null;
}
function marketPlan(k, c, round) {
  const L = c.races.length, y = k.year, nx = k.nx = { year: y, seats: {}, ev: [], retired: [], told: [], log: [] };
  teamIds(k).filter(t => t !== OWN_ID).forEach(t => { nx.seats[t] = (k.seats[t] || []).slice(); });
  const lo = Math.max(round + 3, 7), hi = Math.max(lo, L - 7), at = () => Math.round(rnd(lo, hi));
  Object.keys(nx.seats).forEach(t => nx.seats[t].forEach(code => { if (!code || code === 'ME') return; const d = drv(code); if (!d) return; const age = DB.age(d, y + 1), o = d.ovr;
    const p = age >= 40 ? 0.85 : age >= 38 ? 0.5 : age >= 36 ? 0.22 : age >= 33 && o < 77 ? 0.18 : 0;
    if (Math.random() < p) { const r = at(); mkAdd(nx, { r: r - 2, t: 'retireRumor', code }); mkAdd(nx, { r, t: 'retire', code }); }
    else if (k.ct[code] && k.ct[code].until <= y) { const r = at(); mkAdd(nx, { r: r - 2, t: 'resignRumor', code }); mkAdd(nx, { r, t: 'resign', code }); } }));
}
function marketStep(k, c, round) {
  const nx = k.nx, y1 = k.year + 1, nm = code => (drv(code) || {}).name || code; let guard = 0;
  const force = round >= 999, heard = (code, types) => { const x = mkMain(nx, code, types); if (x && x.heard == null) x.heard = round; };
  while (nx.ev.length && nx.ev[0].r <= round && guard++ < 200) { const e = nx.ev.shift(), pos = e.code ? mkTeamOf(nx, e.code) : null;
    /* s36p: nothing is confirmed that was not talked about in an earlier round */
    if (!force && /^(resign|drop|retire|ownRetire)$/.test(e.t) && !(e.heard != null && e.heard < round)) { e.r = round + 1; mkAdd(nx, e); continue; }
    if (e.t === 'dropRumor') { if (pos) { rum(k, round, `${teamName(k, pos.t)} have not offered ${nm(e.code)} a new contract for ${y1}.`); heard(e.code, ['drop']); } }
    else if (e.t === 'drop') { if (!pos) continue; nx.seats[pos.t][pos.di] = null; nx.dropped[pos.t] = e.code;
      mkSay(k, nx, `\u{1F6AA} OUT: ${teamName(k, pos.t)} will not renew ${nm(e.code)} for ${y1}.`, e.code, true);
      mkAdd(nx, { r: e.r + 1, t: 'fillRumor', team: pos.t, di: pos.di }); mkAdd(nx, { r: e.r + 3, t: 'fill', team: pos.t, di: pos.di }); }
    else if (e.t === 'ownRetireRumor') { if ((k.seats[OWN_ID] || []).includes(e.code)) { rum(k, round, `Your driver ${nm(e.code)} is weighing up retirement.`); heard(e.code, ['ownRetire']); } }
    else if (e.t === 'ownRetire') { if (!(k.seats[OWN_ID] || []).includes(e.code)) continue; nx.retired.push(e.code);
      mkSay(k, nx, `\u{1F3C1} Your driver ${nm(e.code)} will retire at the end of ${k.year}. You need a replacement for ${y1}.`, e.code, true); }
    else if (e.t === 'retireRumor') { if (pos) { rum(k, round, `${nm(e.code)} is weighing up retirement at ${DB.age(drv(e.code), y1)}, say those close to him.`); heard(e.code, ['retire']); } }
    else if (e.t === 'retire') { if (!pos) continue; nx.seats[pos.t][pos.di] = null; nx.retired.push(e.code);
      mkSay(k, nx, `\u{1F3C1} ${nm(e.code)} will retire at the end of ${k.year}. ${teamName(k, pos.t)} need a driver for ${y1}.`, e.code, true);
      mkAdd(nx, { r: e.r + 1, t: 'fillRumor', team: pos.t, di: pos.di }); mkAdd(nx, { r: e.r + 3, t: 'fill', team: pos.t, di: pos.di }); }
    else if (e.t === 'resignRumor') { if (pos) { const better = teamIds(k).filter(id => id !== pos.t && id !== OWN_ID && carGap(k, id) < carGap(k, pos.t) - 0.001).sort((a, b) => carGap(k, a) - carGap(k, b))[1] || null;
        rum(k, round, `${nm(e.code)} is still unsigned at ${teamName(k, pos.t)} for ${y1}${better ? ' - ' + teamName(k, better) + ' are watching closely' : ''}.`); heard(e.code, ['resign']); } }
    else if (e.t === 'resign') { if (!pos) continue; const ct = k.ct[e.code] || (k.ct[e.code] = { until: k.year, salary: (drv(e.code) || {}).salary || 1 }); ct.until = k.year + 2 + (Math.random() < 0.4 ? 1 : 0);
      mkSay(k, nx, `\u270D\uFE0F RE-SIGNED: ${nm(e.code)} stays at ${teamName(k, pos.t)} for ${y1} (contract to ${ct.until}).`, e.code, true); }
    else if (e.t === 'fillRumor') { if (nx.seats[e.team] && nx.seats[e.team][e.di]) continue; const f = nx.ev.find(x => x.t === 'fill' && x.team === e.team && x.di === e.di); if (!f) continue; const pk = mkPick(k, nx, e.team, round >= c.races.length); if (!pk) continue; f.pick = pk; f.heard = round;
      rum(k, round, `${nm(pk.code)}${pk.from ? ' (' + teamName(k, pk.from) + ')' : ''} is linked with the vacant ${teamName(k, e.team)} seat for ${y1}.`);
      const other = mkPick(k, nx, e.team, true); if (other && other.code !== pk.code && !nx.ev.some(x => x.pick && x.pick.code === other.code)) { f.other = other.code; rum(k, round, `${nm(other.code)} is also in the frame for that ${teamName(k, e.team)} seat.`); } }
    else if (e.t === 'fill') { if (!nx.seats[e.team] || nx.seats[e.team][e.di]) continue; let pk = e.pick, taken = new Set(Object.values(nx.seats).flat().filter(Boolean));
      if (pk && ((!pk.from && taken.has(pk.code)) || (pk.from && ((mkTeamOf(nx, pk.code) || {}).t !== pk.from || mkSettled(k, nx, pk.code))) || (nx.held || []).includes(pk.code) || nx.retired.includes(pk.code))) { k.news.unshift(`\u274C Talks collapse: ${nm(pk.code)} will not join ${teamName(k, e.team)}.`); pk = null; e.pick = null; }
      if (!pk) { pk = mkPick(k, nx, e.team, round >= c.races.length); if (!pk) continue;
        if (!force) { e.pick = pk; e.heard = round; e.close = null; e.r = round + 1; mkAdd(nx, e); rum(k, round, `${teamName(k, e.team)} have turned to ${nm(pk.code)}${pk.from ? ' (' + teamName(k, pk.from) + ')' : ''} for their ${y1} seat.`); continue; } }
      else if (!force && !(e.heard != null && e.heard < round)) { e.r = round + 1; mkAdd(nx, e); continue; }
      const d = drv(pk.code) || {}, was = d.cat; nx.seats[e.team][e.di] = pk.code;
      if (pk.from) { nx.ev = nx.ev.filter(x => x.code !== pk.code); const ot = nx.seats[pk.from].indexOf(pk.code); if (ot >= 0) { nx.seats[pk.from][ot] = null; mkAdd(nx, { r: e.r + 1, t: 'fillRumor', team: pk.from, di: ot }); mkAdd(nx, { r: e.r + 3, t: 'fill', team: pk.from, di: ot }); } }
      mkSay(k, nx, pk.from ? `\u270D\uFE0F ${nm(pk.code)} leaves ${teamName(k, pk.from)} for ${teamName(k, e.team)} for ${y1}.` : `\u270D\uFE0F ${nm(pk.code)} signs for ${teamName(k, e.team)} for ${y1}${was === 'F2' || was === 'F3' ? ' (promoted from ' + was + ')' : ' (free agent)'}.`, pk.code, true);
      if (e.other && e.other !== pk.code && !nx.told.includes(e.other)) k.news.unshift(`${nm(e.other)} misses out on the ${teamName(k, e.team)} seat.`); } }
}
function marketTick(k, c, round) {
  if (!k.nx || k.nx.year !== k.year) marketPlan(k, c, round);
  const nx = k.nx, L = c.races.length; mkExtra(k, c, round, nx);
  if (round >= 999) { marketStep(k, c, round); return; }
  marketStep(k, c, round); mkRumours(k, c, round, nx); mkNoise(k, c, round, nx);
  /* the season is over: play out what is left, still talk first and confirmation after, so the rollover brings nothing new */
  if (round >= L) for (let v = round + 1; v < round + 40 && nx.ev.length; v++) { marketStep(k, c, v); mkRumours(k, c, v, nx); }
}
function sillySeason(k, c, round) { marketTick(k, c, round); if (k.nx && k.nx.year === k.year) mkOwnBids(k, c, round, k.nx); calTease(k, c, round); }
function pressFeed(k, res, nm) { /* Driver of the day and ordinary post-race engineer feedback. */
  const mk = 'ME', me = res.find(x => x.key === mk);
  let dotd = null;
  res.forEach(x => { if (!x.pos || !x.grid) return; const g = x.grid - x.pos; if (!dotd || g > dotd.g || (g === dotd.g && x.pos < dotd.x.pos)) dotd = { x, g }; });
  if (dotd) k.news.unshift(dotd.x.key === mk ? `🗳️ Driver of the Day at ${nm}: YOU${dotd.g >= 5 ? ` - P${dotd.x.grid} to P${dotd.x.pos}` : ''}. The paddock noticed.` :
    `🗳️ Driver of the Day at ${nm}: ${dotd.x.name}${dotd.g >= 5 ? `, P${dotd.x.grid} to P${dotd.x.pos}` : ''}.`);
  if (k.mode !== 'owner' && me && k.me) {
    k.news.unshift(me.pos === 1 ? `🎙️ Your race engineer: "Clinical. That's how you win ${nm}."` :
      me.pos && me.pos <= 3 ? `🎙️ Your race engineer: "Podium at ${nm}. We take that - and there was more on the table."` :
      me.pos && me.pos <= 10 ? `🎙️ Your race engineer: "Points at ${nm}. We keep building."` :
      !me.pos ? `🎙️ Your race engineer: "A DNF hurts. We go again next week."` :
      `🎙️ Your race engineer: "P${me.pos} at ${nm}. Not where this car belongs."`);
  }
}
function recordPaddockDuels(k, res, round) {
  if (k.mode !== 'rookie') return;
  k.rivalries = k.rivalries || {};
  const by = {};
  res.forEach(x => { if (x && x.team && x.pos) (by[x.team] = by[x.team] || []).push(x); });
  Object.keys(by).forEach(team => {
    const pair = by[team].sort((a, b) => (a.pos || 99) - (b.pos || 99));
    if (pair.length < 2) return;
    const a = pair[0], b = pair[1], gap = a.pos && b.pos ? b.pos - a.pos : 99, old = k.rivalries[team] || {};
    const close = gap <= 2;
    k.rivalries[team] = { leader: a.key, streak: old.leader === a.key ? (old.streak || 0) + 1 : 1, battles: (old.battles || 0) + (close ? 1 : 0), lastRound: round, lastGap: gap };
  });
}
/* s33d: teammate rivalry events. The counters above drive two rare events in his own garage:
   ONE upgraded part goes to the duel leader once a season (a real form bump that fades over ~4 rounds),
   the team backing a new lead driver (rep +2 when it is the player). The comparisons do not generate chatter. */
function rivalryEvents(k, c, round) {
  if (k.mode !== 'rookie' || !k.me) return; const s = mySeat(k); if (!s) return;
  const riv = (k.rivalries || {})[s.team]; if (!riv) return;
  const mate = mateCode(k), mn = (drv(mate) || {}).name || mate, tn = teamName(k, s.team), mk = 'ME';
  const ev = k.rivEv && k.rivEv.year === k.year ? k.rivEv : (k.rivEv = { year: k.year });
  const bump = code => { k.form = k.form || {}; k.form[code] = Math.round(clamp((k.form[code] || 0) + 0.0045, -0.009, 0.009) * 1e6) / 1e6; };
  /* the one upgraded part: mid-season onwards, only when the duel is real (2+ close battles) */
  if (!ev.partRound && round >= 6 && (riv.battles || 0) >= 2) {
    const meLeads = (k.h2h.r[0] !== k.h2h.r[1]) ? k.h2h.r[0] > k.h2h.r[1] : ((c.pts[mk] || 0) > (c.pts[mate] || 0));
    const to = meLeads ? mk : mate; ev.partRound = round; ev.partTo = to; bump(to);
    k.news.unshift(meLeads ? `🔧 ${tn} brings ONE new front wing. It goes on your car - reward for leading the head-to-head.` :
      `🔧 ${tn} brings ONE new front wing. It goes to ${mn}. Beat him and the next one is yours.`); }
  // The rep bump stays; no recurring lead-change or streak messages.
  if (ev.lastLead && riv.leader !== ev.lastLead && riv.leader === mk) k.rep = clamp(k.rep + 2, 0, 100);
  ev.lastLead = riv.leader;
}
function callUp(k, c, why) { /* s33i: the reserve origin pays off mid-season */
  if (!k.reserve || k.reserve.called) return;
  const t = k.reserve.team, di = k.reserve.di, out = k.seats[t] && k.seats[t][di];
  k.seats[t][di] = 'ME'; k.team = t; k.seat = di; k.reserve.called = true; useDB(k);
  if (c && !c.over) { c.team = t; c.driver = di; c.me = { name: k.me.name, code: k.me.code, num: k.me.num, nat: k.me.nat || '', helmet: k.me.helmet || '#ffd400' }; saveSeason(c); }
  const nm = (drv(out) || {}).name || out || 'a race driver';
  k.rep = clamp(k.rep + 5, 0, 100);
  k.news.unshift(why === 'fp'
    ? `\u{1F4DE} THE CALL-UP: Cadillac put you in the RACE SEAT with immediate effect, replacing ${nm}. The FP1s did the talking.`
    : `\u{1F4DE} THE CALL-UP: Cadillac have seen enough - you replace ${nm} in the RACE SEAT from the next Grand Prix.`);
  save(k);
}
function process(k, c) {
  if (!c) return; const mk = myKey(c), mate = mateCode(k), SO = sprOpen(k, c), late = !k.spv;
  for (let r = k.proc || 0; r < c.results.length; r++) {
    SO.filter(s => s.round <= r + 1).forEach(s => procSprint(k, c, s, late && !s.ts)); /* s30j: the sprint of a weekend counts before its Grand Prix */
    const res = c.results[r].res, me = k.reserve && !k.reserve.called ? null : res.find(x => x.key === mk), /* s33i: reserve: he only drove FP1 */ def = F.trackById(c.results[r].track), nm = def ? (def.country || def.name) : ''; updateForm(k, res); recordPaddockDuels(k, res, r + 1); rivalryEvents(k, c, r + 1); sillySeason(k, c, r + 1); pressFeed(k, res, nm); compWearRound(k, c, nm); /* s33a (s33d: + rivalry events; s33e: + silly-season feed; s33g: + post-race press) */
    const te = k.techEvents && k.techEvents[String(k.year) + ':' + String(r + 1)] || [];
    te.forEach(x => { const tn = teamName(k, x.team); k.news.unshift(x.surprise ? `🚀 ${tn} breakthrough: ${x.part} delivers a surprise pace jump at ${nm}.` : `🔧 ${tn} brings a ${x.part} at ${nm}.`); if (x.penalty) k.news.unshift(`⚠️ ${tn}: ${x.code} takes a ${x.penalty}-place grid penalty for the new component.`); });
    (c.results[r].strategy || []).forEach(x => { const tn = teamName(k, x.team); k.news.unshift(x.swing > 0 ? `🧠 ${tn} nails the strategy at ${nm}; ${x.name} gains big time.` : `⏱️ ${tn} loses time in the pits at ${nm}; ${x.name}'s race is hurt.`); });
    if (k.mode === 'owner') { const P = ownPay(k, res); k.owner.budget = Math.round((k.owner.budget + P.tot) * 10) / 10; k.owner.last = Object.assign({ nm, round: r + 1 }, P); k.owner.earned = Math.round(((k.owner.earned || 0) + P.tot) * 10) / 10; sEarn(k, P.tot); k.owner.sRaces = (k.owner.sRaces || 0) + 1; k.owner.dev = Math.round(((k.owner.dev || 0) + devStep(k)) * 1e5) / 1e5; /* s25d: sponsors pay every race (the player: "I didn't score points in any race yet… I'll never make money") */
        k.owner.pv = PAY_V; k.news.unshift(`💰 ${nm}: +${money1(P.tot)} · sponsors ${money1(P.sp)}, prize ${money1(P.prize)} (${P.pos.join(', ')}) · budget ${money1(k.owner.budget)}`); /* s29u */
      const best = res.filter(x => x.team === OWN_ID && x.pos).sort((a, b) => a.pos - b.pos)[0], e = expPos(k, OWN_ID); if (best) k.rep = clamp(k.rep + (e - best.pos) * 0.35 + (best.pos <= 10 ? 1.5 : 0) + (best.pos <= 3 ? 3 : 0), 0, 100);
      if (best && best.pos <= 3) k.news.unshift(`${nm}: P${best.pos} for ${k.extra.name}!`); }
    if (!me || k.mode === 'owner' && !c.me) continue;
    const e = expPos(k, c.team) + expEaseOf(k, c.team), pos = me.pos || null, mr = mate ? res.find(x => x.key === mate) : null; /* s33c: eased contract target counts every round */
    let d = pos ? clamp((e - pos) * 0.35, -4, 6) + (pos <= 10 ? 1.5 : 0) + (pos <= 3 ? 3 : 0) + (pos === 1 ? 4 : 0) : -2;
    if (mr) { const beat = !!pos && (!mr.pos || pos < mr.pos); d += beat ? 1 : -1; if (pos || mr.pos) k.h2h.r[beat ? 0 : 1]++; if (me.grid && mr.grid) k.h2h.q[me.grid < mr.grid ? 0 : 1]++; }
    if (k.mode === 'rookie') k.rep = clamp(k.rep + d, 0, 100);
    if (!me.sim && pos && k.me) { const dv = clamp((e - pos) * 0.07 + (mr && (!mr.pos || pos < mr.pos) ? 0.25 : -0.15), -0.7, 0.9); k.me.ovr = clamp(Math.round((k.me.ovr + dv) * 10) / 10, 68, 96); F.DRV_GAP.__ME = DB.gapOf(k.me.ovr); }
    const hit = goalMark(k, c, r + 1, nm, me, mr, 'GP'), xt = (hit.length ? ' ✓ ' + hit.map(g => g.s).join(' + ') + '.' : '') + (!me.sim && !c.results[r].sim ? ovrMove(r + 1, 1) : ''); /* s30j: the weekend target + the driver rating move */
    if (k.mode === 'rookie') { if (pos && pos <= 3) k.news.unshift(`${nm}: P${pos}${pos === 1 ? ' — you win!' : ' — podium!'}${xt}`); else if (!pos) k.news.unshift(`${nm}: DNF.${xt}`); else if (pos <= 10) k.news.unshift(`${nm}: P${pos}, points.${xt}`); else k.news.unshift(`${nm}: P${pos}.${xt}`); }
    else if (xt && !me.sim) k.news.unshift(`${nm}: ${pos ? 'P' + pos : 'DNF'}.${xt}`); /* owner mode: only a race he drove */
  }
  SO.forEach(s => procSprint(k, c, s, late && !s.ts)); /* s30j: this weekend's sprint (its Grand Prix is still to come) */
  k.spv = SPR_V;
  k.proc = c.results.length; k.news = k.news.slice(0, 240); /* s34d: was 30 */
  if (k.reserve && !k.reserve.called && c.results.length >= 5) callUp(k, c, 'earn'); /* s33i */
  if (k.mode === 'rookie' && !k.midDone && c.results.length >= Math.floor(c.races.length / 2)) { k.midDone = true; makeOffers(k, 'mid'); }
  if (c.over && !k.endDone) seasonEnd(k, c);
  save(k);
}
/* ---------- s30j: career SPRINTS count in the career (the player: "fix that a sprint should count, I have a career mode and I got a sprint 2nd place and nothing says").
   Before s30j a career sprint only put its points in the standings (weekend.js storeSprint): no inbox line, no reputation, no team target, no driver rating.
   Now each sprint of the running season is counted once (k.sprP = { id: the season's t0, r: [sprint rounds counted] }, so never twice), by the same rules as a
   Grand Prix scaled to a sprint (real sprint points are about a third of a GP's: SPR_K) plus an overperformance bonus. Its points are NOT touched here
   (they are already in c.pts). k.spv = the one-time catch-up done: sprints stored before s30j get their inbox line, rep and target once ("counted now"). */
const SPR_V = 1, SPR_K = 0.35;
function sid(c) { return String((c && (c.t0 || c.year)) || ''); }
function sprBook(k, c) { const id = sid(c); if (!k.sprP || k.sprP.id !== id) k.sprP = { id, r: [] }; return k.sprP; }
function sprOpen(k, c) { if (!k || !c || !Array.isArray(c.sprintRes)) return []; const B = k.sprP && k.sprP.id === sid(c) ? k.sprP.r : []; return c.sprintRes.filter(s => s && Array.isArray(s.res) && s.round && !B.includes(s.round)); }
/* the weekend target as goals (both kept per weekend: met in the sprint OR the Grand Prix of that weekend; k.wg = the latest weekend's) */
function goals(k, team) { const e = expPos(k, team), n = Math.max(1, Math.round(e));
  return [{ id: 'mate', t: 'Beat your teammate', s: 'beat teammate' }, e <= 11 ? { id: 'pos', t: 'Finish P' + n + ' or better', s: 'P' + n + ' or better', n } : { id: 'pts', t: 'Score points', s: 'points' }]; }
function goalMark(k, c, round, nm, me, mr, tag) { const G = goals(k, c.team); let w = k.wg; if (!w || w.id !== sid(c) || w.round !== round) w = k.wg = { id: sid(c), round, nm, hit: {} };
  const pos = me && me.pos; const got = [];
  G.forEach(g => { const ok = g.id === 'mate' ? !!pos && !!mr && (!mr.pos || pos < mr.pos) : g.id === 'pos' ? !!pos && pos <= g.n : (me && me.pts || 0) > 0; if (ok) { if (!w.hit[g.id]) w.hit[g.id] = tag; got.push(g); } });
  return got; }
function rtg(skip) { try { return window.F1Archive && window.F1Archive.rating ? window.F1Archive.rating({ skip }) : null; } catch (e) { return null; } }
/* " · OVR 66 ▲2": the driver rating before / after this session of the running season (kind 0 = sprint, 1 = Grand Prix) */
function ovrMove(round, kind) { const a = rtg(s => s.cur && (s.round > round || (s.round === round && s.ko >= kind))), b = rtg(s => s.cur && (s.round > round || (s.round === round && s.ko > kind)));
  if (!a || !b) return ''; const d = b.ovr - a.ovr; return ` OVR ${b.ovr} ${d > 0 ? '▲' + d : d < 0 ? '▼' + (-d) : '='}`; }
/* s31b (the player, Nov 9 8:18 PM, on "Saudi Arabia: P1 — you win! ... OVR 78 ▼1": "Fix the old drop"): an inbox line keeps the " OVR nn ▲d/▼d/=" it was
   written with, so lines stored before s31a still show the old math. At DISPLAY time each such line is matched to its session (kind, track, finish) and the
   tail is worked out again: a session of the running season by ovrMove (the same s31a math new lines use), an older one at least loses a "▼n" when that
   session finished better than the car's expected position. Newest line first, each session matched once. The save (k.news) is never written. */
const OVR_RE = /OVR (\d+) (▲\d+|▼\d+|=)/;
let NEWS_M = null;
function newsView(k, N) {
  const L = (k.news || []).slice(0, N); if (!L.some(n => OVR_RE.test(n))) return L;
  let S = []; try { S = window.F1Archive && window.F1Archive.ratingSessions ? window.F1Archive.ratingSessions() : []; } catch (e) { S = []; }
  const key = L.join('\n') + '|' + S.map(s => s.id + ':' + s.pos).join(','); if (NEWS_M && NEWS_M.key === key) return NEWS_M.out;
  const used = new Set(), nmOf = t => { const d = F.trackById(t); return d ? (d.country || d.name) : String(t || ''); };
  const c = season(), eNow = c && c.team ? expPos(k, c.team) : null;
  const out = L.map(n => { const m = n.match(OVR_RE); if (!m) return n;
    const sp = n.match(/^🏁 (.+?) Sprint: (?:P(\d+)|DNF)/), gp = sp ? null : n.match(/^(.+?): (?:P(\d+)|DNF)/); const h = sp || gp; if (!h) return n;
    const ko = sp ? 0 : 1, nm = h[1], pos = h[2] ? +h[2] : null;
    let s = null; for (let i = S.length - 1; i >= 0; i--) { const x = S[i]; if (used.has(x.id) || !x.car || x.ko !== ko || (x.pos || null) !== pos || nmOf(x.tr) !== nm) continue; s = x; break; }
    if (s) used.add(s.id);
    const fresh = s && s.cur ? ovrMove(s.round, s.ko).trim() : ''; if (fresh) return n.replace(OVR_RE, fresh);
    const e = s ? s._e : eNow; if (m[2][0] === '▼' && pos && e != null && pos < e) return n.replace(OVR_RE, 'OVR ' + m[1]);
    return n; });
  NEWS_M = { key, out }; return out; }
function sprintRep(e, pos, beat, mate) { let d = pos ? clamp((e - pos) * 0.35, -4, 6) + (pos <= 8 ? 1.5 : 0) + (pos <= 3 ? 3 : 0) + (pos === 1 ? 4 : 0) : -2; if (mate) d += beat ? 1 : -1;
  return d * SPR_K + (pos ? clamp((e - pos - 5) * 0.12, 0, 2.5) : 0); } /* a GP's formula x 0.35, + up to 2.5 for beating the car by a lot (P2 in a ≈P22 car) */
function procSprint(k, c, s, late) {
  const B = sprBook(k, c); if (B.r.includes(s.round)) return; B.r.push(s.round);
  const res = s.res || [], mk = myKey(c), mate = mateCode(k), def = F.trackById(s.track), cn = def ? (def.country || def.name) : String(s.track || ''), tail = late ? ' (counted now)' : '';
  if (k.mode === 'owner') { const best = res.filter(x => x.team === OWN_ID && x.pos).sort((a, b) => a.pos - b.pos)[0], e = expPos(k, OWN_ID);
    if (best) k.rep = clamp(k.rep + SPR_K * ((e - best.pos) * 0.35 + (best.pos <= 8 ? 1.5 : 0) + (best.pos <= 3 ? 3 : 0)), 0, 100);
    if (best && best.pos <= 3 && !(c.me && best.key === mk)) k.news.unshift(`🏁 ${cn} Sprint: P${best.pos} for ${k.extra.name}!${tail}`); }
  const me = k.reserve && !k.reserve.called ? null : res.find(x => x.key === mk); if (!me || (k.mode === 'owner' && !c.me)) return; /* s33i */
  const e = expPos(k, c.team), pos = me.pos || null, mr = res.find(x => x.key === mate) || res.find(x => x.key !== mk && x.team === me.team) || null;
  const beat = !!pos && !!mr && (!mr.pos || pos < mr.pos), r0 = k.rep, sim = !!(s.sim || me.sim);
  if (k.mode === 'rookie') k.rep = clamp(k.rep + sprintRep(e, pos, beat, !!mr), 0, 100);
  if (!sim && pos && k.me) { const dv = clamp(((e - pos) * 0.07 + (mr ? (beat ? 0.25 : -0.15) : 0)) * SPR_K, -0.25, 0.32); k.me.ovr = clamp(Math.round((k.me.ovr + dv) * 10) / 10, 68, 96); F.DRV_GAP.__ME = DB.gapOf(k.me.ovr); }
  const hit = goalMark(k, c, s.round, cn, me, mr, 'SPR'), mn = mr ? DB.lastName((drv(mr.key) || {}).name || mr.name || mr.key) : '';
  const L = [`🏁 ${cn} Sprint: ${pos ? 'P' + pos : 'DNF'}${sim ? ' (simulated)' : ''}${pos && pos <= 3 ? ', sprint podium!' : '.'}`];
  if (me.pts) L.push(`+${me.pts} pts.`); if (mr) L.push(beat ? `Beat ${mn}.` : `${mn} ahead.`);
  if (k.mode === 'rookie') { const dr = Math.round(k.rep - r0); L.push(`Rep ${dr > 0 ? '+' + dr : dr < 0 ? '−' + (-dr) : '±0'}.`); }
  if (hit.length) L.push('✓ ' + hit.map(g => g.s).join(' + ') + '.');
  const om = sim ? '' : ovrMove(s.round, 0); if (om) L.push(om.trim());
  if (!(k.mode === 'owner' && sim)) k.news.unshift(L.join(' ') + tail);
}
/* s30j: the sprint sessions of a season, compact, kept in k.hist when the season ends (a finished career season keeps no sprint results:
   the trophy room's buckles and the driver rating read these). Only his own driven sprints (not simulated). */
function sprKeep(c) { const mk = myKey(c), out = [];
  (Array.isArray(c.sprintRes) ? c.sprintRes : []).forEach(s => { if (!s || s.sim || !Array.isArray(s.res)) return; const me = s.res.find(x => x.key === mk); if (!me || me.sim) return;
    out.push({ r: s.round, t: s.track, p: me.pos || null, g: me.grid || null, w: s.wet ? 1 : 0, n: s.res.length, pts: me.pts || 0, tm: me.team || c.team, ts: s.ts || null }); });
  return out; }
/* s30j: the teammate head-to-head, round by round: one row per session (sprint and Grand Prix apart), his and the teammate's start -> finish */
function h2hRows(k, c) { const mk = myKey(c), mate = mateCode(k), out = [];
  const add = (R, kind, round) => { const res = (R && R.res) || [], me = res.find(x => x.key === mk); if (!me) return; const mr = res.find(x => x.key !== mk && x.team === me.team) || res.find(x => x.key === mate) || null;
    out.push({ round, kind, track: R.track, me, mr, sim: !!(R.sim || me.sim) }); };
  (Array.isArray(c.sprintRes) ? c.sprintRes : []).forEach(s => s && add(s, 'SPR', s.round)); (c.results || []).forEach((R, i) => add(R, 'GP', i + 1));
  return out.sort((a, b) => a.round - b.round || (a.kind === 'SPR' ? -1 : 1)); }
const fin = x => x && x.pos ? x.pos : 99;
function h2hHTML(k, c, ownerRows, labels = ['YOU', 'MATE']) { const R = ownerRows || h2hRows(k, c), cell = x => !x ? '–' : `${x.pl ? 'PL' : x.grid ? 'P' + x.grid : '–'}<i>→</i>${x.dnf ? 'DNF' : x.pos ? 'P' + x.pos : '–'}`;
  if (!R.length) return `<div class="cah2h"><div class="none">${ownerRows ? 'No results together yet. Shared sprints and Grands Prix will show here.' : 'Every sprint and Grand Prix shows here: where you both started and finished.'}</div></div>`;
  return `<div class="cah2h"><div class="hh"><span>RD</span><span></span><span>${esc(labels[0])}</span><span>${esc(labels[1])}</span></div>${R.slice().reverse().map(x => { const d = F.trackById(x.track), a = fin(x.me), b = fin(x.mr), w = a < b ? 1 : b < a ? 2 : 0;
    return `<div class="hr${x.kind === 'SPR' ? ' spr' : ''}"><span>R${x.round}<em>${x.kind}</em></span><span>${d ? F.trackFlagHTML(d) : ''} ${esc(d ? (d.country || d.name || '').slice(0, 11) : '')}${x.sim ? '<small>sim</small>' : ''}</span><span class="${w === 1 ? 'w' : ''}">${cell(x.me)}</span><span class="${w === 2 ? 'w m' : ''}">${cell(x.mr)}</span></div>`; }).join('')}</div>`; }
function h2hSum(k, c) { const R = h2hRows(k, c), S = R.filter(x => x.kind === 'SPR'), sw = [0, 0]; S.forEach(x => { const a = fin(x.me), b = fin(x.mr); if (a === 99 && b === 99) return; sw[a < b ? 0 : 1]++; });
  const best = (L, f) => { const p = L.map(x => f(x)).filter(v => v < 99); return p.length ? Math.min(...p) : null; };
  const bm = best(R, x => fin(x.me)), bt = best(R, x => fin(x.mr)), tag = v => { const x = R.find(y => fin(y.me) === v); return x && x.kind === 'SPR' ? ' <small>SPR</small>' : ''; };
  return { sw, best: `${bm ? 'P' + bm + tag(bm) : '–'} · ${bt ? 'P' + bt : '–'}`, pod: [R.filter(x => x.kind === 'GP' && fin(x.me) <= 3).length, S.filter(x => fin(x.me) <= 3 && !x.sim).length] }; }
function ownerBattle(k, c) {
  const seats = k.seats[OWN_ID] || [];
  const empty = '<div class="canews">Fill both seats to compare your drivers.</div>';
  if (!seats[0] || !seats[1]) return `<div class="capanel cah2hp caownerbattle" style="--a:#3671C6"><h4>Teammate head-to-head</h4>${empty}</div>`;
  const details = key => key === 'ME' ? (k.me || {}) : (drv(key) || {}), label = key => key === 'ME' ? 'YOU' : key;
  const R = [];
  const add = (r, kind, round) => {
    const result = (r && r.res || []).filter(x => x.team === OWN_ID), me = result.find(x => x.key === seats[0]), mr = result.find(x => x.key === seats[1]);
    if (me && mr) R.push({ round, kind, track: r.track, me, mr, sim: !!(r.sim || me.sim || mr.sim) });
  };
  (c.sprintRes || []).forEach(r => { if (r) add(r, 'SPR', r.round); });
  (c.results || []).forEach((r, i) => add(r, 'GP', i + 1));
  R.sort((a, b) => a.round - b.round || Number(b.kind === 'SPR') - Number(a.kind === 'SPR'));
  const gp = [0, 0], sp = [0, 0], q = [0, 0], pts = [0, 0];
  R.forEach(({ kind, me, mr }) => {
    const a = fin(me), b = fin(mr);
    if (a !== b) (kind === 'GP' ? gp : sp)[a < b ? 0 : 1]++;
    if (kind === 'GP' && me.grid && mr.grid && me.grid !== mr.grid) q[me.grid < mr.grid ? 0 : 1]++;
    pts[0] += me.pts || 0; pts[1] += mr.pts || 0;
  });
  const names = seats.map(key => { const d = details(key); return `${flag(d.nat)} ${esc(key === 'ME' ? 'You' : d.name || key)}`; });
  return `<div class="capanel cah2hp caownerbattle" style="--a:#3671C6"><h4>Teammate head-to-head</h4><div class="caownerbattlecols"><div><div class="big" style="font-size:15px">${names.join(' vs ')}</div><div class="cah2s">${[['Grands Prix', gp], ['Sprints', sp], ['GP starting grid', q], ['Points together', pts]].map(([title, counts]) => `<div class="row"><span>${title}</span><b>${counts.join(' – ')}</b></div>`).join('')}</div><small style="color:#aaa">Current pairing · this season · only sessions both entered</small></div>${h2hHTML(k, c, R, seats.map(label))}</div></div>`;
}
/* the driver rating block (OVR + sub-ratings), shown on the HQ beside the reputation */
function ovrBlock() { const r = rtg(null); if (!r) return { big: '', subs: '' }; const d = r.d || 0;
  return { big: `<div class="caovr" style="--oc:${MN.ovrCol ? MN.ovrCol(r.ovr) : '#ffd200'}"><b>${r.ovr}</b><span>OVR</span>${d ? `<i class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲' + d : '▼' + (-d)}</i>` : ''}</div>`,
    subs: `<div class="casub">${[['PACE', r.pace], ['RACECRAFT', r.rc], ['CONSIST.', r.cons], ['WET', r.wet], ['EXP', r.exp]].map(([l, v]) => `<span><em>${l}</em><b>${v == null ? '–' : v}</b></span>`).join('')}</div>` }; }
function goalHTML(k, c) { const G = goals(k, c.team), w = k.wg && k.wg.id === sid(c) && (k.wg.round === c.i + 1 || k.wg.round === c.i) ? k.wg : null;
  const lbl = w ? (w.round === c.i + 1 ? 'This weekend' : 'Last · ' + esc(w.nm || '')) : 'This weekend';
  return `<div class="cagoal"><span>${lbl}</span>${G.map(g => { const t = w && w.hit[g.id]; return `<b class="${t ? 'ok' : ''}">${t ? '✓' : '○'} ${esc(g.s[0].toUpperCase() + g.s.slice(1))}${t ? ' <small>' + t + '</small>' : ''}</b>`; }).join('')}</div>`; }
function makeOffers(k, when) {
  if (k.mode !== 'rookie') return; const s = mySeat(k), curT = s ? s.team : k.team, cur = carGap(k, curT);
  const L = F.REAL_TEAMS.map(t => t.id).filter(id => id !== curT && carGap(k, id) < cur - 0.001 && k.rep >= repNeed(k, id) + (when === 'mid' ? 6 : 0) && !(k.accepted && k.accepted.team === id))
    .sort((a, b) => carGap(k, a) - carGap(k, b)).slice(0, when === 'mid' ? 2 : 3);
  L.forEach(id => { const seats = k.seats[id], di = ovr(seats[0]) <= ovr(seats[1]) ? 0 : 1, out = seats[di];
    const o = { team: id, di, out, years: when === 'mid' ? 2 : 1 + (Math.random() < 0.5 ? 1 : 0), salary: Math.round((1 + k.rep * 0.12 + (12 - tierRank(k, id)) * 0.5) * 10) / 10, when, year: k.year };
    if (!k.offers.some(x => x.team === id)) { k.offers.push(o); k.news.unshift(`📩 ${teamName(k, id)} offers you a seat for ${k.year + 1} (${when === 'mid' ? 'mid-season' : 'end of season'}).`); } });
  if (!L.length && when === 'end' && !k.accepted) k.news.unshift('No offers from bigger teams this time. Beat your teammate and outscore the car to get noticed.');
}

/* ---------- s33c: contract negotiation ---------- */
/* An offer can be pushed on length, salary and expectations. Every ask spends one patience; a failed ask spends it too.
   Ask again with none left and the team walks: the offer is withdrawn. Big teams have short patience; teams far below his reputation want him more. */
function negPatience(k, o) { return 2 + (tierRank(k, o.team) >= 8 ? 1 : 0) + (k.rep - repNeed(k, o.team) >= 15 ? 1 : 0); }
function negChance(k, o) { return clamp(0.42 + (k.rep - repNeed(k, o.team)) * 0.015 + (tierRank(k, o.team) >= 8 ? 0.1 : 0), 0.15, 0.9); }
function negPush(k, i, lever) {
  const o = k.offers[i]; if (!o) return null;
  if (o.neg && o.neg.left <= 0) { k.offers.splice(i, 1); k.news.unshift(`❌ ${teamName(k, o.team)} withdraws its offer - you pushed too hard.`); save(k); return { withdrawn: true }; }
  o.neg = o.neg || { left: negPatience(k, o), yp: 0, sp: 0, ep: 0 };
  const n = o.neg, ok = Math.random() < negChance(k, o);
  if (ok) {
    let what = '';
    if (lever === 'years' && o.years < 4 && n.yp < 2) { o.years++; n.yp++; what = `a seat for ${o.year + 1}${o.years > 1 ? '–' + (o.year + o.years) : ''}`; }
    else if (lever === 'salary' && n.sp < 3) { o.salary = Math.round(o.salary * 1.15 * 10) / 10; n.sp++; what = `${money(o.salary)}/season`; }
    else if (lever === 'expect' && n.ep < 2) { o.expEase = (o.expEase || 0) + 1; n.ep++; what = `target: ${expectText(k, o.team, o.expEase)}`; }
    else return { ok: false, capped: true }; /* that lever is maxed: no ask spent */
    n.left--; save(k); return { ok: true, what, left: n.left };
  }
  n.left--; save(k); return { ok: false, left: n.left };
}

/* ---------- simulated sessions ---------- */
/* s34c (R: "the standings around him should not feel fixed"): a per-weekend team swing for SIMMED rounds only (quali, sprint and race of one round share it). Driven races never read it. SIM_TS = the swing size; a team's draw is gauss() * SIM_TS, so about 0.3 x SIM_TS (a few tenths of a second) one way or the other. */
const SIM_TS = 0.025; let simTs = null;
function teamSwing(k, def, team) { const key = k.year + ':' + (def && def.id), A = window.__simTS != null ? +window.__simTS : SIM_TS; if (!simTs || simTs.key !== key) simTs = { key, v: {} }; if (simTs.v[team] == null) simTs.v[team] = gauss() * A; return simTs.v[team]; }
function simOrder(k, entries, def, quali, sprint) {
  return entries.map(e => { const d = drv(e.code) || {}, cons = (e.me ? (k.me || {}).ovr : d.consistency) || 75;
    const sig = (quali ? 0.0026 : 0.0036) * (1.3 - cons / 200), g = F.paceGap(e.me ? '__ME' : e.code, e.team, def, quali);
    const rel = F.RELIAB[e.team] || 1.6, mech = k.mode === 'owner' && e.team === OWN_ID ? 0.035 * 3 / 1.57 * relF(k) : 0.035 * rel / 1.57, pDnf = quali ? 0 : (mech + 0.018) * (sprint ? 0.4 : 1); /* 0.018 = crashes and the like, not bought off */
    const weekendSwing = (k.weekendSwing && k.weekendSwing[e.code] || 0) + (k.weekendTeamSwing && k.weekendTeamSwing[e.team] || 0) - teamSwing(k, def, e.team);
    const strategySwing = !quali && !sprint ? (k.weekendStrategy && k.weekendStrategy[e.code] || 0) : 0;
    return Object.assign({}, e, { sc: g - weekendSwing - strategySwing + gauss() * sig * 1.25 + (e.grid ? e.grid * 0.00022 : 0), dnf: Math.random() < pDnf }); }) /* s32z: form and tech moved into paceGap, so the sims and the driven weekends read the same table */
    .sort((a, b) => (a.dnf - b.dnf) || a.sc - b.sc);
}
function simRound(k, c) {
  const def = F.trackById(c.races[c.i]); if (!def) { c.i++; if (c.i >= c.races.length) c.over = true; saveSeason(c); return; }
  F.applyGrid(c.gridCfg); F.newWeekend(def, F.formCtxOf ? F.formCtxOf(c) : null); if (F.setFormCtx) F.setFormCtx(F.formCtxOf ? F.formCtxOf(c) : null); if (k.me) F.DRV_GAP.__ME = DB.gapOf(k.me.ovr); /* s31f: career form walk in the sims too (s32z: + the pace layer) */
  const L = F.allDrivers(), s = { team: c.team, di: c.driver };
  const entries = L.map(d => { const t = F.teamById(d.team), mine = d.team === s.team && d.di === s.di && !!c.me; return { code: mine ? 'ME' : d.code, me: mine, key: mine ? 'ME' : d.code, name: mine ? c.me.name : t.drivers[d.di], team: d.team }; });
  const wk = c.wk && c.wk.i === c.i ? c.wk : null;
  const techEvents = roundTech(k, c); k.weekendSwing = {}; k.weekendTeamSwing = {}; k.weekendStrategy = {}; entries.forEach(e => { k.weekendSwing[e.code] = (Math.random() - 0.5) * 0.012; const roll = Math.random(); k.weekendStrategy[e.code] = roll < 0.09 ? 0.006 + Math.random() * 0.006 : roll < 0.16 ? -(0.006 + Math.random() * 0.006) : (Math.random() - 0.5) * 0.006; });
  /* the player, Nov 29 10:49 PM: "a lower team podium is rare, a win much rarer" - the sim's own weekend/strategy swings are halved (was +-0.9 % / +-1.2-2.6 %):
     they alone handed a 1.7 % car several wins a season, which he never saw on track. The news lines stay; their pace effect is now realistic. */
  const weakTeams = teamIds(k).filter(id => id !== OWN_ID).sort((a,b) => tierRank(k,b)-tierRank(k,a));
  if (Math.random() < 0.2 && weakTeams[0]) k.weekendTeamSwing[weakTeams[0]] = 0.012 + Math.random() * 0.018;
  if (window.Weekend && window.Weekend.isSprint(def, c) && !(wk && wk.sprintDone)) { /* sprint weekend: sprint quali + sprint */
    const sg = simOrder(k, entries, def, true).map((e, i) => Object.assign({}, e, { grid: i + 1 })), sr = simOrder(k, sg, def, false, true), P = F.SPRINT_PTS || [8, 7, 6, 5, 4, 3, 2, 1];
    const out = sr.map((e, i) => ({ key: e.key, name: e.name, team: e.team, pos: e.dnf ? null : i + 1, pts: !e.dnf && i < 8 ? P[i] : 0, dnf: e.dnf, grid: e.grid || null, sim: 1 })); /* s30j: + the sprint grid */
    out.forEach(r => { c.pts[r.key] = (c.pts[r.key] || 0) + r.pts; c.tpts[r.team] = (c.tpts[r.team] || 0) + r.pts; }); c.names = c.names || {}; out.forEach(r => { c.names[r.key] = { name: r.name, team: r.team }; });
    c.sprintRes = c.sprintRes || []; c.sprintRes.push({ track: def.id, round: c.i + 1, res: out, sprint: true, sim: 1, ts: Date.now() }); }
  let grid; if (wk && wk.grid) { const order = wk.grid.map(g => g.player ? (c.me ? 'ME' : F.teamById(c.team).codes[c.driver]) : F.teamById(g.team).codes[g.di]); grid = entries.slice().sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key)); }
  else grid = simOrder(k, entries, def, true);
  const gridPenalties = k.mode === 'owner' && wk && wk.grid && wk.ownerTech ? [] : techEvents.filter(e => e.penalty > 0);
  gridPenalties.forEach(p => { const at = grid.findIndex(e => e.code === p.code); if (at >= 0) { const item = grid.splice(at,1)[0]; grid.splice(Math.min(grid.length,at+p.penalty),0,item); p.applied = true; } });
  const penKey = c.me ? 'ME' : k.mode === 'owner' && !k.owner.boss ? F.teamById(c.team).codes[c.driver] : null; /* owner driving a hired driver's car */
  if (k.compPen && k.compPen.n && penKey) { const n = k.compPen.n, at = grid.findIndex(e => e.key === penKey); /* s33a: his component penalty in a simmed weekend */
    const back = at >= 0 && at + n >= grid.length;
    if (at >= 0) { const item = grid.splice(at, 1)[0]; grid.splice(Math.min(grid.length, at + n), 0, item); }
    k.news.unshift(`📉 ${n}-place grid penalty at ${def.country || def.name} (${(k.compPen.parts || []).join(', ')}): ${back ? 'you start from the back' : 'you drop ' + n + ' place' + (n > 1 ? 's' : '')}.`);
    k.compPen = null; }
  grid = grid.map((e, i) => Object.assign({}, e, { grid: i + 1 }));
  const fin = simOrder(k, grid, def, false), fl = fin.filter(e => !e.dnf).slice(0, 10).map(e => [e, e.sc + gauss() * 0.002]).sort((a, b) => a[1] - b[1])[0];
  const res = fin.map((e, i) => ({ key: e.key, name: e.name, team: e.team, pos: e.dnf ? null : i + 1, pts: !e.dnf && i < 10 ? PTS[i] + (fl && fl[0].key === e.key ? 1 : 0) : 0, dnf: e.dnf, grid: e.grid, sim: 1 }));
  c.prev = { pts: Object.assign({}, c.pts), tpts: Object.assign({}, c.tpts), results: c.results.length };
  res.forEach(r => { c.pts[r.key] = (c.pts[r.key] || 0) + r.pts; c.tpts[r.team] = (c.tpts[r.team] || 0) + r.pts; });
  c.names = c.names || {}; res.forEach(r => { c.names[r.key] = { name: r.name, team: r.team }; });
  c.results.push({ track: c.races[c.i], res, sim: 1, tech: techEvents.map(e => ({ team:e.team, part:e.part, code:e.code, penalty:e.penalty, surprise:!!e.surprise })), strategy: entries.filter(e => Math.abs(k.weekendStrategy[e.code] || 0) > 0.012).map(e => ({ key:e.key, name:e.name, team:e.team, swing:k.weekendStrategy[e.code] })) }); c.doneRound = c.i; c.i++; if (c.i >= c.races.length) c.over = true; delete c.wk; saveSeason(c);
}
function simAll(n) { const k = C.enter(); let c = season(); if (!k || !c) return; let m = 0; while (!c.over && m < (n || 99)) { simRound(k, c); process(k, c); c = season(); m++; } save(k); return { rounds: m, over: c.over }; }

/* ---------- season end + the off-season ---------- */
function rankD(c) { return CH().rankD(c, c.pts, c.results.length); }
function rankT(k, c) { return teamIds(k).map(t => ({ t, p: c.tpts[t] || 0 })).sort((a, b) => b.p - a.p); }
function seasonEnd(k, c) {
  k.endDone = true; const mk = myKey(c), D = rankD(c), T = rankT(k, c);
  const myPos = D.findIndex(r => r.k === mk) + 1, tPos = T.findIndex(r => r.t === k.team) + 1;
  const h = { tord: T.map(r => r.t), year: k.year, team: k.team, teamName: teamName(k, k.team), pos: myPos || null, pts: c.pts[mk] || 0, tpos: tPos, tpts: c.tpts[k.team] || 0, wins: c.results.filter(r => r.res[0] && r.res[0].key === mk).length, champ: D[0] ? D[0].n.name : '', cteam: T[0] ? teamName(k, T[0].t) : '' };
  /* s28f: the trophy room shows podiums, poles and the car number per season */
  try { h.pod = c.results.filter(r => { const x = (r.res || []).find(q => q.key === mk); return x && x.pos && x.pos <= 3; }).length; h.num = (c.me && c.me.num) || (k.me && k.me.num) || null; h.mode = k.mode; h.races = c.results.length; h.t0 = c.t0 || null; h.spr = sprKeep(c); h.spod = h.spr.filter(x => x.p && x.p <= 3).length; /* s30j: his sprints stay after the season (trophy room buckles, driver rating) */
    if (c.t0 && window.F1Archive) h.poles = window.F1Archive.hist().filter(r => r && r.champ && !r.champ.cid && r.ts >= c.t0 && r.poleMe).length; } catch (e) {}
  k.hist.push(h);
  if (k.mode === 'rookie') { const e = expPos(k, k.team) + expEaseOf(k, k.team); k.rep = clamp(k.rep + (e - (myPos || 22)) * 0.8 + (myPos === 1 ? 15 : 0), 0, 100); makeOffers(k, 'end'); } /* s33c: eased target counts at the season review too */
  else { const n = teamIds(k).length, prize = Math.round((48 - (tPos - 1) * (38 / (n - 1))) * 10) / 10, sp = Math.round((3 + 0.05 * (c.tpts[OWN_ID] || 0) + k.rep * 0.04) * 10) / 10;
    k.owner.budget = Math.round((k.owner.budget + prize + sp) * 10) / 10; k.owner.income.push({ year: k.year, prize, sp, tpos: tPos }); k.news.unshift(`Season over: ${k.extra.name} P${tPos} in the constructors' · prize money ${money(prize)} + sponsors ${money(sp)}.`);
    k.rep = clamp(k.rep + (expPos(k, OWN_ID) / 2 - tPos) * 2 + 4, 0, 100);
    (k.seats[OWN_ID] || []).forEach(x => { if (!x || x === 'ME') return; const ct = k.ct[x]; if (k.nx && k.nx.year === k.year && k.nx.retired.includes(x)) return; if (ct && ct.until <= k.year) { const o = ovr(x), rival = ct.ownSeen === k.year ? ct.rival : o >= 78 && Math.random() < 0.55 ? F.REAL_TEAMS.map(t => t.id).filter(id => carGap(k, id) < ownGap(k)).sort(() => Math.random() - 0.5)[0] : null;
      ct.expiring = true; ct.rival = rival || null; k.news.unshift(`${(drv(x) || {}).name}'s contract ends after ${k.year}.${rival ? ' ' + teamName(k, rival) + ' want him: re-sign him or lose him.' : ''}`); } }); }
  if (h.champ) k.news.unshift(`🏆 ${k.year} champion: ${h.champ} · constructors: ${h.cteam}.`);
}
function evolve(k) { /* ratings move with age */
  DB.LIST.forEach(d => { if (k.retired.includes(d.code) || d.cat === 'ME') return; const age = DB.age(d, k.year); const dv = age <= 21 ? rnd(1, 3.2) : age <= 24 ? rnd(0.3, 2) : age <= 28 ? rnd(-0.4, 1) : age <= 32 ? rnd(-0.8, 0.5) : age <= 35 ? rnd(-1.8, 0) : rnd(-2.8, -0.6);
    const r = k.rat[d.code] || (k.rat[d.code] = { pace: d.pace, racecraft: d.racecraft, wet: d.wet, consistency: d.consistency });
    r.pace = clamp(Math.round(r.pace + dv + rnd(-0.4, 0.4)), 40, 98); r.racecraft = clamp(Math.round(r.racecraft + dv * 0.8 + (age > 30 ? 0.5 : 0)), 40, 98); r.wet = clamp(Math.round(r.wet + dv * 0.8), 40, 98); r.consistency = clamp(Math.round(r.consistency + dv * 0.7 + (age > 26 ? 0.4 : 0)), 40, 98); });
}
const FIRST = ['Luca', 'Mateo', 'Oskar', 'Theo', 'Rafael', 'Kenji', 'Noah', 'Felix', 'Marco', 'Elias', 'Joao', 'Arjun', 'Ilya', 'Tomas', 'Leo', 'Hugo'], LAST = ['Varga', 'Lindqvist', 'Moreau', 'Kowal', 'Sato', 'Brandt', 'Ferreira', 'Okafor', 'Rossi', 'Haddad', 'Novak', 'Castillo', 'Weber', 'Laurent', 'Dahl', 'Mendes'];
const NATS = ['IT', 'ES', 'GB', 'FR', 'DE', 'BR', 'JP', 'NL', 'US', 'AU', 'MX', 'SE', 'DK', 'BE', 'PL', 'CA'];
function regen(k) { /* a new (fictional) junior, so the ladder never runs dry */
  let code = 'XAA'; for (let n = 0; n < 60; n++) { code = 'X' + String.fromCharCode(65 + Math.floor(Math.random() * 26)) + String.fromCharCode(65 + Math.floor(Math.random() * 26)); if (!DB.BY[code] && !(k.me && k.me.code === code)) break; }
  const base = rnd(60, 70), d = { code, name: FIRST[Math.floor(Math.random() * FIRST.length)] + ' ' + LAST[Math.floor(Math.random() * LAST.length)], nat: NATS[Math.floor(Math.random() * NATS.length)], born: k.year - Math.floor(rnd(17, 20)), num: 2 + Math.floor(Math.random() * 97), cat: 'F3', team: '', pace: Math.round(base + rnd(0, 3)), racecraft: Math.round(base), wet: Math.round(base - rnd(0, 2)), consistency: Math.round(base - rnd(0, 2)), last: 'F3 ' + k.year };
  d.ovr = DB.ovrOf(d); d.salary = DB.salaryOf(d.ovr); k.regens.push(Object.assign({}, d)); DB.LIST.push(d); DB.BY[code] = d; return d;
}
/* s34d (the player, Dec 3: "one is cancelled... put there the news of the season"): a new season's calendar news. Venues that drop off are written up as real
   cancellations (a reason, the round, who takes the date), the new ones as new or returning, and an opener swap. k.snews keeps them (pinned at the top of the inbox page). */
/* s34e (the player, Dec 3: "every driver that announced for the next season"): at rollover every seat of the new year is announced in the inbox. Changes and re-signings get a line
   each (a new driver's own line is the "signs for" line written where the seat is filled); the full line-up of every team is pinned in the year's season news. */
function rosterChanges(k, before, after, retired, confirmed, final = false) {
  const owners = seats => Object.fromEntries(Object.entries(seats).flatMap(([team, codes]) => codes.filter(Boolean).map(code => [code, team])));
  const old = owners(before), next = owners(after), gone = new Set(retired || []), news = [];
  const name = code => code === 'ME' ? (k.me && k.me.name) || 'You' : (drv(code) || {}).name || code;
  Object.keys(next).forEach(code => {
    if (old[code] === next[code]) return;
    const t = teamName(k, next[code]);
    news.push(old[code] ? `${name(code)} moves from ${teamName(k, old[code])} to ${t}.` : `${name(code)} joins ${t}.`);
  });
  Object.keys(old).forEach(code => {
    if (!next[code] && gone.has(code)) news.push(`${name(code)} retires from ${teamName(k, old[code])}.`);
    else if (!next[code] && final) news.push(`${name(code)} is off the grid after leaving ${teamName(k, old[code])}.`);
  });
  // Confirmed re-signings keep the driver on the same team in the provisional/final seat map.
  (confirmed || []).filter(n => n.includes('RE-SIGNED:')).forEach(n => {
    const code = Object.keys(next).find(x => old[x] === next[x] && n.includes(`RE-SIGNED: ${name(x)} stays at ${teamName(k, next[x])} for `));
    if (code) news.push(n);
  });
  return news;
}
function seatNews(k, prevSeats, prevUntil, told) {
  const nm = c => c === 'ME' ? (k.me && k.me.name) || 'You' : (drv(c) || {}).name || c, was = {}; Object.keys(prevSeats).forEach(t => prevSeats[t].forEach(c => { if (c) was[c] = t; }));
  const L = [], G = [], y = k.year;
  const ord = teamIds(k).slice().sort((a, b) => carGap(k, a) - carGap(k, b));
  ord.forEach(t => { const ss = (k.seats[t] || []).filter(Boolean); if (!ss.length) return;
    G.push(`\u{1F4CB} ${teamName(k, t)} ${y}: ${ss.map(nm).join(' / ')}`);
    ss.forEach(c => { if (c === 'ME' || told.has(c)) return; const ct = k.ct[c] || {};
      if (was[c] && was[c] !== t) L.push(`\u270D\uFE0F ${nm(c)} moves from ${teamName(k, was[c])} to ${teamName(k, t)} for ${y}.`);
      else if (was[c] && prevUntil[c] != null && prevUntil[c] < y) L.push(`\u270D\uFE0F RE-SIGNED: ${nm(c)} stays at ${teamName(k, t)} for ${y}${ct.until ? ' (contract to ' + ct.until + ')' : ''}.`); }); });
  const kept = G.length ? [`\u{1F4CB} All ${G.length} ${y} line-ups are announced (full list in the season news).`] : [];
  return { news: L.concat(kept), grid: G };
}
function calNews(k, prev, next) {
  const nm = id => { const d = F.trackById(id); return d ? d.name : String(id); }, seen = new Set(k.calSeen || CAL()), L = [];
  const gone = prev.filter(id => next.indexOf(id) < 0), come = next.filter(id => prev.indexOf(id) < 0);
  if (gone.length) L.push(`\u274C Off the ${k.year} calendar: ${gone.map(nm).join(', ')}.`);
  const back = come.filter(id => seen.has(id)), first = come.filter(id => !seen.has(id)), at = id => `${nm(id)} (R${next.indexOf(id) + 1})`;
  if (back.length) L.push(`\u21A9\uFE0F Back on the calendar: ${back.map(at).join(', ')}.`);
  if (first.length) L.push(`\u{1F195} On the calendar for the first time: ${first.map(at).join(', ')}.`);
  if (next[0] !== prev[0]) L.push(`\u{1F501} The ${k.year} season opens at ${nm(next[0])} instead of ${nm(prev[0])}${next.indexOf(prev[0]) >= 0 ? `, which moves to round ${next.indexOf(prev[0]) + 1}` : ''}.`);
  L.unshift(`\u{1F4F0} ${k.year} CALENDAR: ${next.length} rounds, opening at ${nm(next[0])} and ending at ${nm(next[next.length - 1])}. ${gone.length ? gone.length + ' venue' + (gone.length > 1 ? 's' : '') + ' out, ' + come.length + ' in.' : 'Same venues as last year.'}`);
  k.calSeen = Array.from(new Set(Array.from(seen).concat(prev, next)));
  k.snews = [{ year: k.year, lines: L }].concat((k.snews || []).filter(x => x.year !== k.year)).slice(0, 12);
  return L;
}
function nextSeason(k) {
  const prevCal = (() => { try { const sc = season(); return sc && sc.races ? sc.races.slice() : calFor(k.year, k); } catch (e) { return calFor(k.year, k); } })(); /* s34d */
  let nxOn = false, nxLog = [], nxTold = []; try { const c0 = season(); if (k.nx && k.nx.year === k.year && c0) { marketTick(k, c0, 999); nxOn = true; nxLog = (k.nx.log || []).slice().reverse(); nxTold = k.nx.told.slice(); } } catch (e) { console.warn('market finalize', e); } /* s34f: finalize what is still open */
  const prevSeats = JSON.parse(JSON.stringify(k.seats || {})), prevUntil = {}; Object.keys(k.ct || {}).forEach(c => { prevUntil[c] = k.ct[c] && k.ct[c].until; }); const told = new Set(nxTold); /* s34e */
  const news = []; k.comp = null; comps(k); k.compPen = null; /* s33a: every season starts on fresh components */ k.form = Object.fromEntries(Object.entries(k.form || {}).map(([code, v]) => [code, Math.round(v * 0.45 * 1e6) / 1e6])); k.year++; k.season++;
  if (nxOn) { const nx = k.nx, was0 = new Set(Object.values(prevSeats).flat().filter(Boolean)); /* s34f: the market decided mid-season becomes the grid */
    Object.keys(nx.seats).forEach(t => { k.seats[t] = nx.seats[t].slice(); });
    nx.retired.forEach(code => { if (!k.retired.includes(code)) k.retired.push(code); });
    Object.keys(nx.seats).forEach(t => nx.seats[t].forEach(code => { if (!code || code === 'ME' || was0.has(code)) return; const d = drv(code) || {};
      k.ct[code] = { until: k.year + 1 + (Math.random() < 0.5 ? 1 : 0), salary: d.salary }; const r = k.rat[code] || (k.rat[code] = { pace: d.pace, racecraft: d.racecraft, wet: d.wet, consistency: d.consistency }); r.cat = 'F1'; r.team = t; }));
    if (k.mode === 'owner') k.seats[OWN_ID] = (k.seats[OWN_ID] || []).map(x => x && x !== 'ME' && nx.retired.includes(x) ? (news.push(`${(drv(x) || {}).name} retires from ${k.extra.name}.`), null) : x);
    k.nx = null; }
  if (k.mode === 'rookie' && k.accepted) { const a = k.accepted, s = mySeat(k), out = k.seats[a.team][a.di];
    k.seats[a.team][a.di] = 'ME'; if (s) k.seats[s.team][s.di] = out; k.team = a.team; k.seat = a.di; if (out) k.ct[out] = { until: k.year + 1, salary: (drv(out) || {}).salary || 1 };
    k.expEase = a.expEase ? { team: a.team, n: a.expEase } : null; /* s33c: the negotiated target travels with the contract */
    news.push(`You join ${teamName(k, a.team)} for ${k.year}. ${(drv(out) || {}).name || out} takes your old seat at ${s ? teamName(k, s.team) : ''}.`); k.accepted = null; }
  k.offers = [];
  if (k.mode === 'owner') (k.seats[OWN_ID] || []).forEach((x, i) => { if (!x || x === 'ME') return; const ct = k.ct[x]; if (ct && ct.until < k.year) { k.seats[OWN_ID][i] = null; news.push(`${(drv(x) || {}).name} leaves ${k.extra.name}${ct.rival ? ' for ' + teamName(k, ct.rival) : ''}.`);
      if (ct.rival) { const ss = k.seats[ct.rival], di = ct.hold && ct.hold.t === ct.rival ? ct.hold.di : ovr(ss[0]) <= ovr(ss[1]) ? 0 : 1; news.push(`${(drv(ss[di]) || {}).name} is dropped by ${teamName(k, ct.rival)}.`); ss[di] = x; told.add(x); news.push(`\u270D\uFE0F ${(drv(x) || {}).name} signs for ${teamName(k, ct.rival)} for ${k.year}.`); k.ct[x] = { until: k.year + 2, salary: (drv(x) || {}).salary }; } } });
  evolve(k); useDB(k);
  const pool0 = seatedCodes(k).concat(DB.LIST.filter(d => DB.isFree(d)).map(d => d.code));
  pool0.forEach(code => { const d = drv(code); if (!d || k.retired.includes(code) || d.cat === 'ME') return; const age = DB.age(d, k.year), o = d.ovr;
    const p = age >= 40 ? 0.85 : age >= 38 ? 0.5 : age >= 36 ? 0.22 : age >= 33 && o < 77 ? 0.18 : 0;
    if (!nxOn && Math.random() < p) { const wasIn = seatedCodes(k).includes(code); k.retired.push(code); Object.keys(k.seats).forEach(t => k.seats[t] = k.seats[t].map(x => x === code ? null : x)); if (wasIn) news.push(`${d.name} retires at ${age}.`); } });
  const order = teamIds(k).filter(t => t !== OWN_ID).sort((a, b) => carGap(k, a) - carGap(k, b));
  order.forEach(t => k.seats[t].forEach((x, di) => { if (x) return; const taken = new Set(seatedCodes(k));
    const pool = DB.LIST.filter(d => !taken.has(d.code) && !k.retired.includes(d.code) && d.cat !== 'ME').map(d => ({ d, s: d.ovr + rnd(0, 3.5) + (DB.age(d, k.year) < 24 ? 1 : 0) })).sort((a, b) => b.s - a.s);
    const pick = pool[0] && pool[0].d; if (!pick) return; k.seats[t][di] = pick.code; k.ct[pick.code] = { until: k.year + 1 + (Math.random() < 0.5 ? 1 : 0), salary: pick.salary };
    const r = k.rat[pick.code] || (k.rat[pick.code] = { pace: pick.pace, racecraft: pick.racecraft, wet: pick.wet, consistency: pick.consistency }); const was = pick.cat; r.cat = 'F1'; r.team = t;
    told.add(pick.code); news.push(`\u270D\uFE0F ${pick.name} signs for ${teamName(k, t)} for ${k.year}${was === 'F2' || was === 'F3' ? ' (' + (was === 'F2' ? 'promoted from F2' : 'promoted from F3') + ')' : ' (free agent)'}.`); }));
  Object.keys(k.rat).forEach(code => { const r = k.rat[code]; if (r.cat === 'F1' && !seatedCodes(k).includes(code)) { r.cat = 'EX'; r.team = ''; } });
  DB.LIST.forEach(d => { if (d.cat === 'F3' && DB.age(d, k.year) >= 19 && Math.random() < 0.6) { const r = k.rat[d.code] || (k.rat[d.code] = { pace: d.pace, racecraft: d.racecraft, wet: d.wet, consistency: d.consistency }); r.cat = 'F2'; } });
  useDB(k); let guard = 0; while (DB.LIST.filter(d => (d.cat === 'F2' || d.cat === 'F3') && !k.retired.includes(d.code) && !seatedCodes(k).includes(d.code)).length < 22 && guard++ < 30) regen(k);
  seatedCodes(k).forEach(code => { const ct = k.ct[code] || (k.ct[code] = { until: k.year, salary: (drv(code) || {}).salary || 1 }); if (ct.until < k.year) { ct.until = k.year + 1 + (Math.random() < 0.4 ? 1 : 0); ct.salary = (drv(code) || {}).salary || ct.salary; } ct.expiring = false; ct.rival = null; ct.hold = null; });
  if (k.mode === 'owner') { const sal = (k.seats[OWN_ID] || []).filter(x => x && x !== 'ME').reduce((a, x) => a + ((k.ct[x] || {}).salary || 0), 0), fee = eng(k).fee; k.owner.budget = Math.round((k.owner.budget - sal - fee) * 10) / 10; news.push(`${k.year} costs: engine ${money(fee)} + salaries ${money(sal)}. Budget now ${money(k.owner.budget)}.`); }
  k.news = news.reverse().concat(k.news); let sn = { news: [], grid: [] }; try { sn = seatNews(k, prevSeats, prevUntil, told); } catch (e) { console.warn('seatNews', e); } try { const cl = calNews(k, prevCal, calFor(k.year, k)); k.news = cl.concat(sn.news).concat(k.news); if (k.snews && k.snews[0] && k.snews[0].year === k.year) { k.snews[0].lines = k.snews[0].lines.concat(nxLog, news.filter(x => /signs for|retires|is dropped|You join/.test(x)).reverse(), sn.news.slice(0, -1), sn.grid); if (k.mode === 'owner') k.snews[0].driverChanges = rosterChanges(k, prevSeats, k.seats, k.retired, nxLog, true); } } catch (e) { console.warn('calNews', e); k.news = sn.news.concat(k.news); } k.news = k.news.slice(0, 240); k.endDone = false; save(k); /* s34d: calendar news on top; the inbox keeps 120 */
  newSeasonObj(k); C.enter(load());
}

/* ---------- screens ---------- */
const body = () => $('#caBody');
function head(k, title, sub) { return `<div class="cahead"><button class="back" id="caHome" type="button">‹</button><h2>${title}</h2><span class="sub">${sub || ''}</span></div>`; }
function bindHome() { const b = $('#caHome'); if (b) b.onclick = () => F.show('home'); }
function draw() {
  const k = load(); if (!k) return; const c = season(); if (!c) return;
  if (c.over) return drawSeasonEnd(k, c);
  if (k.mode === 'owner') return drawOwner(k, c);
  const res = k.reserve && !k.reserve.called ? { team: k.reserve.team, di: k.reserve.di } : null; /* s33i */ const s = mySeat(k) || res, mk = 'ME', D = rankD(c), myPos = D.findIndex(r => r.k === mk) + 1, def = F.trackById(c.races[c.i]), mate = drv(mateCode(k) || (res ? k.seats[res.team][res.di] : null)) || {};
  const e = expPos(k, s.team), hs = h2hSum(k, c), ob = ovrBlock(), wk = c.wk && c.wk.i === c.i ? c.wk : null, STG = { fp1: 'FP1', fp2: 'FP2', fp3: 'FP3', sq: 'SPRINT QUALI', sprint: 'SPRINT', q: 'QUALIFYING', race: 'GRAND PRIX' }, offers = k.offers.length, need = F.REAL_TEAMS.map(t => t.id).filter(id => carGap(k, id) < carGap(k, s.team) - 0.001).sort((a, b) => repNeed(k, a) - repNeed(k, b))[0];
  body().innerHTML = `<div class="ca">${head(k, 'CAREER · ' + k.year, `ROUND ${c.i + 1}/${c.races.length} · ${def ? esc(def.country.toUpperCase()) : ''}`)}
  <div class="cagrid">
    <div class="capanel" style="--a:${teamCol(k, s.team)}"><h4>${esc(teamName(k, s.team))} · ${res ? 'RESERVE DRIVER' : 'seat ' + (s.di + 1)}</h4><div class="big">${flag(k.me.nat)} ${esc(k.me.name)} <small style="font-size:14px;color:#aaa">#${esc(String(k.me.num || ''))} ${esc(k.me.code)}</small><span class="capod" title="podiums this season">🏆 GP ${hs.pod[0]} · SPRINT ${hs.pod[1]}</span></div>
      <div class="row"><span>Championship</span><b>${myPos && c.results.length ? 'P' + myPos : '–'} · ${c.pts[mk] || 0} pts</b></div>
      <div class="row catgt"><span>Target ≈P${Math.round(e)}</span><b>${esc(expectText(k, s.team))}</b></div>${goalHTML(k, c)}
${numRow(k)}
      <div class="carep"><div class="carl"><div style="font:900 10px TW,sans-serif;letter-spacing:1.5px;color:#999">REPUTATION ${Math.round(k.rep)}/100</div><div class="cabar"><i style="width:${k.rep}%"></i></div>
      <small style="color:#aaa;font-size:11px">${need ? `${esc(teamName(k, need))} looks at drivers from ${repNeed(k, need)} rep` : 'You are in the best car on the grid'}</small></div>${ob.big}</div>${ob.subs}</div>
    <div class="capanel cah2hp" style="--a:#3671C6"><h4>${res ? 'The seat you are chasing' : 'Teammate head-to-head'}</h4><div class="big" style="font-size:17px">vs ${flag(mate.nat)} ${esc(mate.name || '')} ${mate.ovr ? ovrHTML(mate.ovr) : ''}</div>
      <div class="cah2s"><div class="row"><span>Races</span><b>${k.h2h.r[0]} – ${k.h2h.r[1]}</b></div><div class="row"><span>Sprints</span><b>${hs.sw[0]} – ${hs.sw[1]}</b></div><div class="row"><span>Qualifying</span><b>${k.h2h.q[0]} – ${k.h2h.q[1]}</b></div>
      <div class="row"><span>Points</span><b>${c.pts[mk] || 0} – ${c.pts[mateCode(k)] || 0}</b></div><div class="row"><span>Best</span><b>${hs.best}</b></div></div>${k.rivEv && k.rivEv.year === k.year && k.rivEv.partRound ? `<div class="canews" style="margin:4px 0">🔧 The new wing: ${k.rivEv.partTo === 'ME' ? 'on your car' : 'on his car'} (round ${k.rivEv.partRound})</div>` : ''}${h2hHTML(k, c)}
      <div class="row"><span>Car ${tierRank(k, s.team)}/11 on pace · AI</span><select id="caDiff" class="btn small">${['easy', 'medium', 'hard', 'pro'].map(v => `<option value="${v}"${(c.diff || 'medium') === v ? ' selected' : ''}>${v[0].toUpperCase() + v.slice(1)}</option>`).join('')}</select></div></div>
    ${compHTML(k, c)}
    <div class="capanel" style="--a:#ffd200"><h4>Inbox ${offers ? `· <span style="color:#ffd200">${offers} offer${offers > 1 ? 's' : ''}</span>` : ''}</h4>${offers ? '<button class="btn primary" id="caOffers" style="width:100%;margin-bottom:6px">📩 VIEW OFFERS</button>' : ''}${k.accepted ? `<div class="row"><span>Signed for ${k.year + 1}</span><b>${esc(teamName(k, k.accepted.team))}</b></div>` : ''}${inboxBtn(k)}<div class="canews">${newsView(k, 6).map(n => `<div>${esc(n)}</div>`).join('')}</div></div>
  </div>
  <div class="cabtns"><button class="btn big primary" id="caPlay">${window.Weekend && window.Weekend.resumeLabel && window.Weekend.resumeLabel(c) ? '▶ CONTINUE: ' + esc(String(window.Weekend.resumeTrack(c)).toUpperCase()) + ' · ' + window.Weekend.resumeLabel(c) /* s30m: the weekend he left, the same PLAY button */ : `▶ PLAY ${def ? esc(def.country.toUpperCase()) : ''}${wk && STG[wk.stage] ? ' · ' + STG[wk.stage] : window.Weekend && def && window.Weekend.isSprint(def, c) ? ' · SPRINT WEEKEND' : ''}`}</button><button class="btn big" id="caSim">⏩ SIM WEEKEND</button><button class="btn big" id="caSimAll">⏭ SIM SEASON</button><button class="btn big" id="caStand">STANDINGS</button><button class="btn big" id="caGrid">GRID</button><button class="btn big" id="caNextTab">NEXT SEASON</button></div></div>`;
  bindHome(); bindCommon(k, c); bindDiff(); /* s32x: the driver-career AI select had no handler (only the owner screen bound it), so Pro flipped back */
}
/* s25e: Seats (team owner): step out of the car and hire two drivers, run the team as the boss (no car of his on track: the weekends are simmed), or put himself back
   in a seat later, replacing a hired driver who goes back to the free agents. Only between race weekends. */
function midWeekend(c) { return !!(c && c.wk && c.wk.i === c.i && !c.over); }
function bindDiff() { const dsel = $('#caDiff'); if (dsel) dsel.onchange = () => { if (midWeekend(season())) { alert('Finish or sim this race weekend first, then change the AI level.'); draw(); return; } const v = dsel.value, kk = load(), cc = season(); kk.settings = Object.assign({}, kk.settings || {}, { diff: v }); save(kk); if (cc && !cc.over) { cc.diff = v; saveSeason(cc); } draw(); }; }
function bindSeats() {
  const busy = () => { const c = season(); if (midWeekend(c)) { alert('Finish or sim this race weekend first, then change seats.'); return true; } return false; };
  body().querySelectorAll('[data-out]').forEach(b => b.onclick = () => { if (busy()) return; const kk = load(), i = +b.dataset.out; if (kk.seats[OWN_ID][i] !== 'ME') return;
    if (!confirm('Step out of the car? Hire a driver for this seat; you run the team as the boss (no car of yours on track, the weekends are simmed). You can put yourself back in later.')) return;
    kk.seats[OWN_ID][i] = null; kk.owner.drives = false; kk.owner.boss = true; kk.seat = 1 - i; kk.news.unshift(`👔 ${kk.me.name} steps out of the car to run ${kk.extra.name} from the pit wall.`); save(kk); C.enter(kk); draw(); });
  body().querySelectorAll('[data-in]').forEach(b => b.onclick = () => { if (busy()) return; const kk = load(), i = +b.dataset.in, x = kk.seats[OWN_ID][i]; if (!kk.me || !x || x === 'ME' || (kk.seats[OWN_ID] || []).includes('ME')) return;
    const d = drv(x) || { name: x }; if (!confirm(`Put yourself back in the car? ${d.name} is released and goes back to the free agents (his salary is not refunded).`)) return;
    kk.seats[OWN_ID][i] = 'ME'; delete kk.ct[x]; kk.seat = i; kk.owner.drives = true; kk.owner.boss = false; kk.news.unshift(`🏎️ ${kk.me.name} is back in the car; ${d.name} is released.`); save(kk);
    const c = season(); if (c && !c.over) { c.team = OWN_ID; c.driver = i; c.me = { name: kk.me.name, code: kk.me.code, num: kk.me.num, nat: kk.me.nat || '', helmet: kk.me.helmet || '#ffd400' }; saveSeason(c); } C.enter(kk); draw(); });
  const dsel = $('#caDiff'); if (dsel) dsel.onchange = () => { if (midWeekend(season())) { alert('Finish or sim this race weekend first, then change the AI level.'); draw(); return; } const v = dsel.value, kk = load(), cc = season(); kk.settings = Object.assign({}, kk.settings || {}, { diff: v }); save(kk); if (cc && !cc.over) { cc.diff = v; saveSeason(cc); } draw(); }; /* s30f: the season's AI level can be changed any time (it was fixed at the career start, Medium by default) */
  const bb = $('#caBoss'); if (bb) bb.onclick = () => { if (busy()) return; const kk = load(); kk.owner.boss = !kk.owner.boss; save(kk); draw(); };
}
const ready = kk => kk.mode !== 'owner' || (kk.seats[OWN_ID] || []).filter(Boolean).length >= 2;
function bindComp() {
  body().querySelectorAll('[data-comp]').forEach(b => b.onclick = () => { /* s33a: fit a new component between weekends */
    const kk = load(), cc = season(); if (!kk || !cc) return;
    if (midWeekend(cc)) { alert('Finish or sim this race weekend first, then change components.'); return; }
    const p = COMP.find(x => x.id === b.dataset.comp); if (!p) return; const cm = comps(kk)[p.id];
    if (cm.w < 0.15) { alert('That ' + p.name.toLowerCase() + ' is still fresh (' + Math.round(cm.w * 100) + '% worn) - no need to replace it.'); return; }
    const over = cm.n >= p.max, tot = (kk.compPen && kk.compPen.n || 0) + (over ? p.pen : 0); /* s33a: penalties stack into one total, taken all at once like real F1 */
    if (!confirm(over ? `New ${p.name.toLowerCase()} #${cm.n + 1}: over the season allocation of ${p.max}, that's a ${p.pen}-place grid penalty${tot > p.pen ? ` - ${tot} places in total` : ''} at the next Grand Prix${tot >= 21 ? ', so you start from the back' : ''}. Take it?` : `Fit new ${p.name.toLowerCase()} #${cm.n + 1}? The old one was ${Math.round(cm.w * 100)}% worn. ${p.max - cm.n} free change${p.max - cm.n > 1 ? 's' : ''} left this season.`)) return;
    cm.w = 0; cm.n++;
    if (over) kk.compPen = { n: tot, parts: (kk.compPen && kk.compPen.parts || []).concat(p.name) };
    kk.news.unshift(`🔧 New ${p.name.toLowerCase() === p.name ? p.name.toLowerCase() : p.name} fitted (#${cm.n})${over ? ` - ${p.pen}-place grid penalty at the next Grand Prix${tot > p.pen ? ` (${tot} in total)` : ''}` : ''}.`);
    save(kk); C.enter(kk); draw(); });
}
function bindCommon(k, c) {
  const on = (id, f) => { const e = $(id); if (e) e.onclick = f; }; on('#caInbox', () => drawInbox(load())); bindNum(); bindComp(); /* s33a */
  on('#caPlay', () => { const kk = C.enter(); if (!ready(kk)) { alert('Hire two drivers first.'); return; } if (kk.mode === 'owner' && kk.owner.boss && !mySeat(kk)) { alert('You are the team boss only: sim the weekend, or put yourself or pick a driver\'s car under Drivers.'); return; } CH()._go = true; CH().next(); });
  on('#caSim', () => { const kk = C.enter(); if (!ready(kk)) { alert('Hire two drivers first.'); return; } simRound(kk, season()); process(kk, season()); draw(); });
  on('#caSimAll', () => { const kk = load(); if (!ready(kk)) { alert('Hire two drivers first.'); return; } if (!confirm('Simulate every remaining round of this season?')) return; simAll(99); draw(); });
  on('#caStand', () => { C.enter(); const cc = season(); const sp = (cc.sprintRes || []).some(s => s && s.round === cc.i + 1) && !cc.over; /* s30j: this weekend's sprint is done: the table after the sprint */ if (!cc.results.length && !sp) { alert('No races yet this season.'); return; } CH().showStandings({ after: false, sprint: sp }); const n = $('#stNext'); if (n) { n.textContent = 'BACK ›'; n.onclick = () => { $('#standOv').classList.remove('on'); draw(); }; } });
  on('#caGrid', () => drawGrid(load())); on('#caNextTab', () => drawNext(load()));
  if (k && k.reserve && !k.reserve.called && !(c && c.wk && c.wk.i === c.i)) { const bp = document.getElementById('caPlay'), d0 = c && !c.over ? F.trackById(c.races[c.i]) : null; if (bp && d0) bp.textContent = '\u25B6 DRIVE FP1 · ' + String(d0.country || d0.name).toUpperCase(); } /* s33i */
  on('#caOffers', () => drawOffers(load()));
}
function rumourRows(k, n, c) { return rumourList(k).slice(0, n).map(x => `<div><span style="color:#888">R${x.r > (c ? c.races.length : 99) ? c.races.length : x.r}</span> ${esc(x.t.replace(RUMOUR, ''))}</div>`).join('') || '<div>Quiet so far.</div>'; }
function ownerGridUpdates(k, c) {
  const current = c && c.wk && c.wk.i === c.i && c.wk.ownerTech;
  const round = c ? current ? c.i + 1 : c.results.length : 0;
  const def = c && round > 0 ? F.trackById(c.races[round - 1]) : null;
  const pair = (k.snews || []).find(x => x.year === k.year);
  const line = n => `<div>${esc(n)}</div>`;
  const changes = pair && pair.driverChanges || [];
  const nx = k.nx && k.nx.year === k.year ? k.nx : null;
  const next = nx ? rosterChanges(k, k.seats, Object.assign({}, nx.seats, { [OWN_ID]: (k.seats[OWN_ID] || []).map(x => nx.retired.includes(x) ? null : x) }), nx.retired, nx.log || []) : [];
  const calSoon = k.calTold && k.calTold.year === k.year + 1 ? k.calTold.lines : [];
  const tech = round && k.techEvents ? k.techEvents[`${k.year}:${round}`] || [] : [];
  const parts = tech.map(e => `${teamName(k, e.team)}: ${e.part}${e.penalty && e.applied ? ` · ${e.code} ${e.penalty}-place grid penalty` : ''}`);
  const race = parts.length ? `<div class="canews cagridtech"><h5>${esc(def ? def.country || def.name : 'Grand Prix')} starting grid &amp; upgrades</h5>${parts.map(line).join('')}</div>` : '';
  return `<div class="capanel" style="--a:#3671C6" id="caGridUpdates"><h4>Grid updates</h4>${race}<div class="cagridnews"><div class="canews"><h5>${k.year} driver moves</h5>${changes.slice(0, 5).map(line).join('') || (pair && !pair.driverChanges ? '<div>Earlier season announcements are in the inbox.</div>' : '<div>No offseason moves to show.</div>')}</div><div class="canews"><h5>${k.year + 1} confirmed driver market</h5>${next.slice(0, 5).map(line).join('') || '<div>No moves confirmed yet.</div>'}</div><div class="canews"><h5>${k.year + 1} calendar so far</h5>${calSoon.slice(-5).reverse().map(line).join('') || '<div>Nothing announced yet.</div>'}</div><div class="canews"><h5>\u{1F5E3}\uFE0F Rumour mill</h5>${rumourRows(k, 6, c)}</div></div>${inboxBtn(k)}</div>`;
}
/* s36o (the player, Dec 28: a tab with all confirmed drivers and next season's tracks in order, "not confirmed" for the rest) */
function nextSeats(k) {
  const nx = k.nx && k.nx.year === k.year ? k.nx : null, seats = {};
  teamIds(k).forEach(t => { seats[t] = [0, 1].map(di => { const own = t === OWN_ID, code = (own || !nx ? k.seats[t] : nx.seats[t] || [])[di];
    if (!code) return null; if (code === 'ME') return 'ME';
    if (!nx || nx.retired.includes(code)) return null;
    if (own) return !mkPending(nx, code) && k.ct[code] && k.ct[code].until > k.year ? code : null;
    return mkSettled(k, nx, code) ? code : null; }); });
  if (k.mode === 'rookie' && k.accepted) { const a = k.accepted, m = mySeat(k), out = nx ? nx.seats[a.team][a.di] : k.seats[a.team][a.di];
    if (m) seats[m.team][m.di] = out && out !== 'ME' && seats[a.team][a.di] === out ? out : null; seats[a.team][a.di] = 'ME'; }
  return seats;
}
function drawNext(k) {
  k = k || load(); useDB(k); const c = season(), y1 = k.year + 1;
  if (c && !c.over && (!k.nx || k.nx.year !== k.year)) { marketPlan(k, c, c.results.length); mkExtra(k, c, c.results.length, k.nx); save(k); }
  const seats = nextSeats(k), cal = calFor(y1, k), open = c ? calOpen(k, c, y1, c.results.length) : new Set();
  const seat = code => { if (!code) return '<div class="geseat nc"><b style="color:#888">not confirmed</b></div>'; if (code === 'ME') return `<div class="geseat you"><b>${flag(k.me.nat)} ${esc(DB.lastName(k.me.name))}</b></div>`; const d = drv(code) || {}; return `<div class="geseat"><b>${flag(d.nat)} ${esc(DB.lastName(d.name || code))}</b></div>`; };
  const done = Object.values(seats).flat().filter(Boolean).length, total = teamIds(k).length * 2;
  body().innerHTML = `<div class="ca">${head(k, 'NEXT SEASON · ' + y1, 'what is confirmed so far')}<div class="canextcols">
    <div class="capanel" style="--a:#3671C6" id="caNextDrivers"><h4>Drivers · ${done}/${total} confirmed</h4>${teamIds(k).map(t => `<div class="geteam" style="--tc:${teamCol(k, t)}"><div class="tn">${esc(teamName(k, t))}</div>${seats[t].map(seat).join('')}</div>`).join('')}</div>
    <div class="capanel" style="--a:#27F4D2" id="caNextCal"><h4>Calendar · ${open.size}/${cal.length} rounds confirmed</h4>${cal.map((id, i) => { const t = F.trackById(id); return `<div class="row"><span><b>R${i + 1}</b> ${open.has(i) && t ? F.trackFlagHTML(t) + ' ' + esc(t.name) : '<span style="color:#888">not confirmed</span>'}</span></div>`; }).join('')}</div></div>
    <div class="cabtns"><button class="btn big" id="caBack">‹ BACK</button></div></div>`;
  body().scrollTop = 0; $('#career').scrollTop = 0; bindHome(); $('#caBack').onclick = () => draw();
}
function drawGrid(k) {
  useDB(k);
  body().innerHTML = `<div class="ca">${head(k, 'GRID · ' + k.year, 'who drives where this season')}${k.mode === 'owner' ? ownerGridUpdates(k, season()) : `<div class="capanel" style="--a:#b36bff" id="caRumours"><h4>\u{1F5E3}\uFE0F Rumour mill</h4><div class="canews">${rumourRows(k, 6, season())}</div>${inboxBtn(k)}</div>`}<div class="gegrid">${teamIds(k).map(t => `<div class="geteam" style="--tc:${teamCol(k, t)}"><div class="tn">${esc(teamName(k, t))}<small>CAR ${tierRank(k, t)}/${teamIds(k).length}</small></div>${(k.seats[t] || [null, null]).map(code => { if (code === 'ME') return `<div class="geseat you"><b>${flag(k.me.nat)} ${esc(k.me.name)}</b><small>${ovrHTML(k.me.ovr)}</small></div>`; const d = drv(code); if (!d) return '<div class="geseat"><b style="color:#888">— empty —</b><small>hire a driver</small></div>';
    const ct = k.ct[code]; return `<div class="geseat"><b>${flag(d.nat)} ${esc(DB.lastName(d.name))}</b><small>${ovrHTML(d.ovr)} ${DB.age(d, k.year)} yrs${ct ? ' · to ' + ct.until : ''}</small></div>`; }).join('')}</div>`).join('')}</div>
    <div class="cabtns"><button class="btn big" id="caBack">‹ BACK</button></div></div>`;
  body().scrollTop = 0; $('#career').scrollTop = 0;
  bindHome(); $('#caBack').onclick = () => draw(); const inbox = $('#caInbox'); if (inbox) inbox.onclick = () => drawInbox(load());
}
let negMsg = null; /* s33c: the last thing a team said in the talks, shown on the offers screens */
function acceptOffer(k, i) { const o = k.offers[i]; if (!o) return; k.accepted = { team: o.team, di: o.di, expEase: o.expEase || 0, years: o.years, salary: o.salary }; /* s33c: negotiated terms travel with the signature */
  k.news.unshift(`✍️ You sign for ${teamName(k, o.team)} from ${o.year + 1}.`); k.offers = []; negMsg = null; save(k); draw(); }
/* s34d: the full inbox: every message (newest first, the save keeps 120) on a page that scrolls, with the season news (calendar, cancellations) pinned on top. */
function inboxBtn(k) { return `<button class="btn" id="caInbox" type="button" style="width:100%;margin-top:6px">\u{1F4EC} OPEN INBOX (${(k.news || []).length})</button>`; }
function drawInbox(k) {
  const mk = k.nx && k.nx.year === k.year && k.nx.log.length ? `<div class="capanel" style="--a:#3bd16f"><h4>\u{1F4CB} ${k.year + 1} driver market so far</h4><div class="canews">${k.nx.log.map(n => `<div>${esc(n)}</div>`).join('')}</div></div>` : '';
  const cs = k.calTold && k.calTold.year === k.year + 1 && k.calTold.lines.length ? `<div class="capanel" style="--a:#27F4D2"><h4>\u{1F5D3}\uFE0F ${k.year + 1} calendar so far</h4><div class="canews">${k.calTold.lines.map(n => `<div>${esc(n)}</div>`).join('')}</div></div>` : '';
  const rm = rumourList(k).length ? `<div class="capanel" style="--a:#b36bff"><h4>\u{1F5E3}\uFE0F Rumour mill \u00B7 latest talk</h4><div class="canews">${rumourRows(k, 12, season())}</div></div>` : '';
  const sn = rm + mk + cs + (k.snews || []).map(x => `<div class="capanel" style="--a:#3671C6"><h4>\u{1F4F0} ${x.year} season news</h4><div class="canews">${x.lines.map(n => `<div>${esc(n)}</div>`).join('')}</div></div>`).join('');
  body().innerHTML = `<div class="ca cainb">${head(k, 'INBOX', (k.news || []).length + ' messages')}${sn}
    <div class="capanel" style="--a:#ffd200"><h4>All messages \u00B7 newest first</h4><div class="canews">${newsView(k, 240).map(n => `<div>${esc(n)}</div>`).join('') || '<div>Nothing yet.</div>'}</div></div>
    <div class="cabtns cainbk"><button class="btn big" id="caBack">\u2039 BACK</button></div></div>`;
  bindHome(); $('#caBack').onclick = () => draw(); body().scrollTop = 0;
}
function drawOffers(k) {
  body().innerHTML = `<div class="ca">${head(k, 'CONTRACT OFFERS', 'reputation ' + Math.round(k.rep) + '/100')}
    ${negMsg ? `<div class="capanel" style="--a:${negMsg.ok ? '#3bd16f' : '#e10600'}"><div class="canews">${esc(negMsg.t)}</div></div>` : ''}
    ${k.offers.map((o, i) => `<div class="caoffer" style="--tc:${teamCol(k, o.team)}"><div class="t"><b>${esc(teamName(k, o.team))}</b><small>Seat for ${o.year + 1}${o.years > 1 ? '–' + (o.year + o.years) : ''} · replaces ${esc((drv(o.out) || {}).name || o.out)} · car ${tierRank(k, o.team)}/11 · target: ${esc(expectText(k, o.team, o.expEase || 0))} · ${money(o.salary)}/season · ${o.when === 'mid' ? 'mid-season offer' : 'end-of-season offer'}</small></div>
      <button class="btn primary" data-a="${i}">ACCEPT</button><button class="btn" data-n="${i}">NEGOTIATE</button><button class="btn" data-d="${i}">DECLINE</button></div>`).join('') || '<p style="color:#aaa">No offers right now.</p>'}
    <p style="color:#999;font-size:11px">Accepting moves you to the new team next season. Your current team keeps you until then. Negotiate to improve the terms - push too hard and the team walks.</p>
    <div class="cabtns"><button class="btn big" id="caBack">‹ BACK</button></div></div>`;
  bindHome(); $('#caBack').onclick = () => { negMsg = null; draw(); };
  body().querySelectorAll('[data-a]').forEach(b => b.onclick = () => acceptOffer(load(), +b.dataset.a));
  body().querySelectorAll('[data-n]').forEach(b => b.onclick = () => drawNeg(load(), +b.dataset.n));
  body().querySelectorAll('[data-d]').forEach(b => b.onclick = () => { const kk = load(), o = kk.offers.splice(+b.dataset.d, 1)[0]; kk.news.unshift(`You turn down ${teamName(kk, o.team)}.`); negMsg = null; save(kk); drawOffers(kk); });
}
/* s33c: the talks screen: three asks, their mood, accept or walk away */
function drawNeg(k, i) {
  const o = k.offers[i]; if (!o) { negMsg = null; return drawOffers(k); }
  const n = o.neg, left = n ? n.left : negPatience(k, o), tn = teamName(k, o.team);
  const mood = left >= 3 ? 'They want you and are listening.' : left === 2 ? 'They are listening.' : left === 1 ? 'Their patience is wearing thin.' : 'One more ask and they walk.';
  body().innerHTML = `<div class="ca">${head(k, 'CONTRACT TALKS', esc(tn) + ' · reputation ' + Math.round(k.rep) + '/100')}
    <div class="caoffer" style="--tc:${teamCol(k, o.team)}"><div class="t"><b>${esc(tn)}</b><small>Seat for ${o.year + 1}${o.years > 1 ? '–' + (o.year + o.years) : ''} · ${money(o.salary)}/season · target: ${esc(expectText(k, o.team, o.expEase || 0))}</small></div></div>
    <div class="capanel"><h4>Their mood</h4><div class="canews">${mood}</div></div>
    ${negMsg ? `<div class="capanel" style="--a:${negMsg.ok ? '#3bd16f' : '#e10600'}"><div class="canews">${esc(negMsg.t)}</div></div>` : ''}
    <div class="cabtns">
      ${o.years < 4 && !(n && n.yp >= 2) ? '<button class="btn" id="ngY">📅 ASK +1 YEAR</button>' : ''}
      ${!(n && n.sp >= 3) ? '<button class="btn" id="ngS">💰 ASK MORE MONEY</button>' : ''}
      ${!(n && n.ep >= 2) ? '<button class="btn" id="ngE">🎯 ASK EASIER TARGET</button>' : ''}
      <button class="btn primary" id="ngA">✍️ ACCEPT TERMS</button>
      <button class="btn big" id="ngB">‹ BACK TO OFFERS</button></div></div>`;
  bindHome();
  const push = lever => { const r = negPush(load(), i, lever);
    if (!r) { negMsg = null; return drawOffers(load()); }
    if (r.withdrawn) { negMsg = { ok: false, t: `❌ ${tn} withdraws its offer - you pushed too hard.` }; return drawOffers(load()); }
    if (r.capped) { negMsg = { ok: false, t: `${tn} will not move further on that.` }; return drawNeg(load(), i); }
    negMsg = { ok: r.ok, t: r.ok ? `${tn} agrees: ${r.what}.` : `${tn} says no.${(r.left || 0) <= 0 ? ' That was their last answer - push again and they walk.' : ''}` };
    drawNeg(load(), i); };
  const on = (id, fn) => { const b = $(id); if (b) b.onclick = fn; };
  on('#ngY', () => push('years')); on('#ngS', () => push('salary')); on('#ngE', () => push('expect'));
  on('#ngA', () => acceptOffer(load(), i));
  on('#ngB', () => { negMsg = null; drawOffers(load()); });
}
function drawSeasonEnd(k, c) {
  const h = k.hist[k.hist.length - 1] || {}, D = rankD(c).slice(0, 5), own = k.mode === 'owner', inc = own ? k.owner.income[k.owner.income.length - 1] || { prize: 0, sp: 0, tpos: 0 } : null;
  const exp = own ? (k.seats[OWN_ID] || []).filter(x => x && x !== 'ME' && k.ct[x] && k.ct[x].expiring) : [];
  body().innerHTML = `<div class="ca">${head(k, k.year + ' SEASON REVIEW', own ? esc(k.extra.name) : esc(teamName(k, k.team)))}
   <div class="cagrid"><div class="capanel" style="--a:#ffd200"><h4>Final standings</h4>${D.map((r, i) => `<div class="row"><span>P${i + 1} ${esc(r.n.name)}</span><b>${r.p}</b></div>`).join('')}
     <div class="row" style="color:#ffd200"><span>${own ? 'Constructors: ' + esc(k.extra.name) : 'You'}</span><b>${own ? 'P' + h.tpos + ' · ' + h.tpts + ' pts' : (h.pos ? 'P' + h.pos : '–') + ' · ' + h.pts + ' pts'}</b></div></div>
   <div class="capanel" style="--a:#3bd16f">${own ? `<h4>Money</h4><div class="row"><span>Prize money (P${inc.tpos})</span><b>${money(inc.prize)}</b></div><div class="row"><span>Sponsors (${esc(k.owner.spons)})</span><b>${money(inc.sp)}</b></div><div class="row"><span>Budget</span><b>${money(k.owner.budget)}</b></div><div class="row"><span>Team reputation</span><b>${Math.round(k.rep)}/100</b></div>` :
     `<h4>Your season</h4><div class="row"><span>Wins</span><b>${h.wins}</b></div><div class="row"><span>Reputation</span><b>${Math.round(k.rep)}/100</b></div><div class="row"><span>Sprint podiums</span><b>${h.spod || 0}</b></div><div class="row"><span>Driver rating</span><b>${(rtg(null) || {}).ovr || '–'} OVR</b></div><div class="row"><span>Head-to-head (races)</span><b>${k.h2h.r[0]}–${k.h2h.r[1]}</b></div>`}</div>
   <div class="capanel" style="--a:#e10600">${own ? `<h4>Contracts</h4>${exp.map(x => { const d = drv(x), ct = k.ct[x], fee = Math.round(d.salary * (ct.rival ? 1.6 : 1) * 10) / 10; return `<div class="row"><span>${esc(d.name)}${ct.rival ? ' <small style="color:#ff5a4f">' + esc(teamName(k, ct.rival)) + ' bid</small>' : ''}</span><button class="btn small" data-rs="${x}" data-fee="${fee}">RE-SIGN ${money(fee)}</button></div>`; }).join('') || '<div class="canews">No contracts end this year.</div>'}` :
     `<h4>Offers for ${k.year + 1}</h4>${k.accepted ? `<div class="row"><span>Signed</span><b>${esc(teamName(k, k.accepted.team))}</b></div>` : k.offers.length ? `<button class="btn primary" id="caOffers" style="width:100%">📩 ${k.offers.length} OFFER${k.offers.length > 1 ? 'S' : ''}</button>` : '<div class="canews">No offers. Stay and fight.</div>'}`}<div class="canews" style="margin-top:6px">${newsView(k, 4).map(n => `<div>${esc(n)}</div>`).join('')}</div>${inboxBtn(k)}</div>${own ? ownerBattle(k, c) : ''}</div>
   <div class="cabtns"><button class="btn big primary" id="caNext">START ${k.year + 1} SEASON ›</button><button class="btn big" id="caStand">STANDINGS</button><button class="btn big" id="caNextTab">NEXT SEASON</button></div></div>`;
  bindHome(); bindCommon(k, c);
  $('#caNext').onclick = () => { nextSeason(load()); draw(); };
  body().querySelectorAll('[data-rs]').forEach(b => b.onclick = () => { const kk = load(), x = b.dataset.rs, fee = +b.dataset.fee; if (fee > kk.owner.budget) { alert('Not enough budget.'); return; } kk.owner.budget = Math.round((kk.owner.budget - fee) * 10) / 10; kk.ct[x] = { until: kk.year + 2, salary: fee }; kk.news.unshift(`✍️ ${(drv(x) || {}).name} re-signs until ${kk.year + 2}.`); save(kk); draw(); });
}

/* ---------- team owner HQ ---------- */
function upCost(l) { return Math.round((2 + 0.8 * l) * 10) / 10; } /* s25d: 2, 2.8, 3.6, 4.4 … (was 2, 3.5, 5, 6.5) so a backmarker can afford one about every 3-4 races */
/* s25d: race-by-race sponsor money for the 12th team, like a real backmarker: a start fee for every race (a little less when both cars retire), a bonus for each
   car that beats the team's target position or finishes ahead of both cars of the target rival (the team just above it on pace), plus the points bonus as before */
const OWN_PAY = { start: 0.4, startDnf: 0.3, exp: 0.3, riv: 0.2, cap: 0.5, pt: 0.12 };
/* s29u (the player, 9:43 PM Nov 4: "I don't make any money in career mode, I did 3 races and earned nothing"): race prize money by finishing position, paid for each of his
   team's cars every race (a DNF earns no prize; the sponsors still pay). P1 $3M ... P10 $0.8M, P11 $0.6M down to $0.2M at the back (P21-P24). The constructors' prize at the season end stays. */
const OWN_PRIZE = [3, 2.4, 2, 1.7, 1.5, 1.3, 1.1, 1, 0.9, 0.8];
const PAY_V = 2; /* k.owner.pv: 2 = rounds are paid with race prize money (s29u) */
function prizeOf(pos) { return !pos ? 0 : pos <= 10 ? OWN_PRIZE[pos - 1] : Math.max(0.2, Math.round((0.6 - (pos - 11) * 0.036) * 10) / 10); }
const money1 = m => '$' + (Math.round((m || 0) * 10) / 10).toFixed(1) + 'M'; /* s29u: budget and race pay to $0.1M (menu money() rounds $10M+ to whole millions, so a race's pay could look like nothing) */
function ownRival(k) { const L = teamIds(k).filter(id => id !== OWN_ID).sort((a, b) => carGap(k, a) - carGap(k, b)), g = ownGap(k); const above = L.filter(id => carGap(k, id) <= g); return above.length ? above[above.length - 1] : L[L.length - 1]; }
function ownTarget(k) { return Math.max(1, Math.floor(expPos(k, OWN_ID)) - 1); }
function ownPay(k, res) { const mine = res.filter(x => x.team === OWN_ID), fin = mine.filter(x => x.pos && !x.dnf), rv = ownRival(k), tgt = ownTarget(k), rvPos = res.filter(x => x.team === rv).map(x => x.pos && !x.dnf ? x.pos : 99);
  const start = fin.length ? OWN_PAY.start : OWN_PAY.startDnf; let exp = 0, riv = 0;
  fin.forEach(x => { const be = x.pos <= tgt ? OWN_PAY.exp : 0, br = rvPos.length && rvPos.every(p => x.pos < p) ? OWN_PAY.riv : 0, b = Math.min(OWN_PAY.cap, be + br); exp += Math.min(be, b); riv += b - Math.min(be, b); });
  const tp = mine.reduce((a, x) => a + (x.pts || 0), 0), pts = Math.round(tp * OWN_PAY.pt * 10) / 10, r1 = v => Math.round(v * 10) / 10;
  const prize = r1(fin.reduce((a, x) => a + prizeOf(x.pos), 0)), pos = mine.map(x => x.pos && !x.dnf ? 'P' + x.pos : 'DNF'); /* s29u */
  const sp = r1(start + exp + riv + pts); /* everything the sponsors pay: start fee + bonuses + $120k a point */
  const parts = ['+' + money1(start) + ' sponsors']; if (exp > 0) parts.push('+' + money1(r1(exp)) + ' beat target (P' + tgt + ')'); if (riv > 0) parts.push('+' + money1(r1(riv)) + ' beat ' + teamName(k, rv)); if (pts > 0) parts.push('+' + money1(pts) + ' for ' + tp + ' pts');
  parts.push('+' + money1(prize) + ' prize (' + pos.join(', ') + ')');
  return { start, exp: r1(exp), riv: r1(riv), pts, tp, prize, sp, pos, tot: r1(sp + prize), parts, rival: rv, tgt, pv: PAY_V }; }
function drawOwner(k, c) {
  const o = k.owner, def = F.trackById(c.races[c.i]), T = rankT(k, c), tPos = T.findIndex(r => r.t === OWN_ID) + 1, ex = k.extra, seats = k.seats[OWN_ID] || [null, null];
  const lv = (n, l) => `<div class="rdrow"><b>${n}</b><span class="lv">${Array.from({ length: 10 }, (_, i) => `<i class="${i < (o.rd[l] || 0) ? 'on' : ''}"></i>`).join('')}</span>${(o.rd[l] || 0) < 10 ? `<button class="btn small" data-up="${l}">+1 · ${money(upCost(o.rd[l] || 0))}</button>` : '<b>MAX</b>'}</div>`;
  body().innerHTML = `<div class="ca">${head(k, esc(ex.name.toUpperCase()) + ' · HQ', `${k.year} · ROUND ${c.i + 1}/${c.races.length} · ${def ? esc(def.country.toUpperCase()) : ''}`)}
  <div class="cagrid">
   <div class="capanel" style="--a:${ex.c1}"><h4>${flag(ex.nat)} Team · ${esc(eng(k).name)} power</h4><div class="big" style="color:#3bd16f">${money1(o.budget)} <small style="font-size:12px;color:#aaa">budget</small></div>
     <div class="row"><span>Car pace</span><b>${tierRank(k, OWN_ID)}/12</b></div><div class="row"><span>AI level</span><select id="caDiff" class="btn small">${['easy', 'medium', 'hard', 'pro'].map(v => `<option value="${v}"${(c.diff || 'medium') === v ? ' selected' : ''}>${v[0].toUpperCase() + v.slice(1)}</option>`).join('')}</select></div><div class="row"><span>Gap to the fastest car</span><b>≈ ${(ownGap(k) * 80).toFixed(1)} s/lap${o.dev ? ' · factory −' + (o.dev * 80).toFixed(1) + ' s' : ''}</b></div><div class="row"><span>Constructors</span><b>${c.results.length ? 'P' + tPos + ' · ' + (c.tpts[OWN_ID] || 0) + ' pts' : '–'}</b></div>
     <div class="row"><span>Title sponsor</span><b>${esc(o.spons)}</b></div><div class="row"><span>Sponsors pay</span><b>${money(OWN_PAY.start)}/race + bonuses</b></div><div class="row"><span>Race prize</span><b>per car: P1 ${money1(OWN_PRIZE[0])} · P10 ${money1(OWN_PRIZE[9])} · P20 ${money1(prizeOf(20))}</b></div>${o.sy === k.year && o.sEarn ? `<div class="row"><span>Earned in ${k.year}</span><b style="color:#3bd16f">+${money1(o.sEarn)}</b></div>` : ''}<div class="row"><span>Bonus</span><b>${money(OWN_PAY.exp)}/car in P${ownTarget(k)} or better · ${money(OWN_PAY.riv)}/car ahead of ${esc(teamName(k, ownRival(k)))} · $120k/pt</b></div>${o.last ? `<div class="row"><span>Last race (${esc(o.last.nm || '')})</span><b style="color:#3bd16f">+${money1(o.last.tot)}: ${esc(o.last.parts.join(', '))}</b></div>` : ''}<div class="row"><span>Prize money</span><b>by constructors' P</b></div></div>
   <div class="capanel" style="--a:#27F4D2"><h4>R&amp;D upgrades (from the next race)</h4>${lv('AERO', 'aero')}${lv('POWER', 'power')}${lv('RELIABILITY', 'rel')}<small style="color:#999;font-size:10px">Aero and power make the car faster (it starts at the back). Reliability cuts breakdowns: ${o.rd.rel ? `your level ${o.rd.rel} means ${Math.round((1 - relF(k)) * 100)}% less mechanical risk and ${4 * o.rd.rel}% slower part wear.` : 'each level removes a fifth of the remaining mechanical risk and slows part wear.'} Crashes are not covered.</small></div>
   ${compHTML(k, c)}
   <div class="capanel" style="--a:#ffd200"><h4>Drivers</h4>${[0, 1].map(i => { const x = seats[i]; if (!x) return `<div class="row"><span style="color:#888">Seat ${i + 1}: empty</span><button class="btn small primary" data-hire="${i}">HIRE</button></div>`;
     if (x === 'ME') return `<div class="row"><span>${flag(k.me.nat)} <b>${esc(k.me.name)}</b> (you) ${ovrHTML(k.me.ovr)} <small style="color:#aaa">#${esc(String(k.me.num || ''))}</small></span><span><b style="color:#ffd200">YOU DRIVE</b> <button class="btn small xs" data-out="${i}" title="Step out of the car: hire a driver for this seat and run the team as the boss">STEP OUT</button></span></div>${numRow(k)}`;
     const d = drv(x) || {}, ct = k.ct[x] || {}; return `<div class="row"><span>${flag(d.nat)} <b>${esc(DB.lastName(d.name))}</b> ${ovrHTML(d.ovr)} <small style="color:#999">${money(ct.salary || 0)} · to ${ct.until || k.year}</small></span><span>${!c.me ? `<button class="btn small xs${i === c.driver && !o.boss ? ' primary' : ''}" data-drive="${i}">${i === c.driver && !o.boss ? 'YOU DRIVE' : 'DRIVE'}</button>${k.me ? `<button class="btn small xs" data-in="${i}" title="Put yourself back in this seat; he goes back to the free agents">ME IN</button>` : ''}` : ''}<button class="btn small xs" data-rel="${i}">✕</button></span></div>`; }).join('')}
     ${!c.me ? `<div class="row"><span>${o.boss ? '👔 <b>Team boss only</b>: no car of yours on track, sim each weekend' : 'You drive a hired driver\'s car in races'}</span><button class="btn small xs${o.boss ? ' primary' : ''}" id="caBoss">${o.boss ? 'BOSS ONLY ✓' : 'BOSS ONLY'}</button></div>` : ''}
     <div class="canews" style="margin-top:4px">${newsView(k, 3).map(n => `<div>${esc(n)}</div>`).join('')}</div>${inboxBtn(k)}</div>
   ${ownerBattle(k, c)}
  </div>
  <div class="cabtns">${!c.me && o.boss ? '' : `<button class="btn big primary" id="caPlay">▶ PLAY ${def ? esc(def.country.toUpperCase()) : ''}</button>`}<button class="btn big${!c.me && o.boss ? ' primary' : ''}" id="caSim">⏩ SIM WEEKEND</button><button class="btn big" id="caSimAll">⏭ SIM SEASON</button><button class="btn big" id="caStand">STANDINGS</button><button class="btn big" id="caGrid">GRID &amp; UPDATES</button><button class="btn big" id="caNextTab">NEXT SEASON</button></div></div>`;
  bindHome(); bindCommon(k, c); bindSeats();
  body().querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const kk = load(), l = b.dataset.up, cost = upCost(kk.owner.rd[l] || 0); if (cost > kk.owner.budget) { alert('Not enough budget for that upgrade.'); return; }
    kk.owner.budget = Math.round((kk.owner.budget - cost) * 10) / 10; kk.owner.rd[l] = (kk.owner.rd[l] || 0) + 1; kk.news.unshift(`🔧 ${l === 'rel' ? 'Reliability' : l === 'aero' ? 'Aero' : 'Power'} upgrade ${kk.owner.rd[l]} done (${money(cost)}).`); save(kk); C.enter(kk); draw(); });
  body().querySelectorAll('[data-hire]').forEach(b => b.onclick = () => hire(+b.dataset.hire));
  body().querySelectorAll('[data-rel]').forEach(b => b.onclick = () => { const kk = load(), i = +b.dataset.rel, x = kk.seats[OWN_ID][i]; if (!confirm(`Release ${(drv(x) || {}).name}? His salary is not refunded.`)) return; kk.seats[OWN_ID][i] = null; kk.news.unshift(`${(drv(x) || {}).name} released.`); save(kk); C.enter(kk); draw(); });
  body().querySelectorAll('[data-drive]').forEach(b => b.onclick = () => { const cc = season(); cc.driver = +b.dataset.drive; cc.team = OWN_ID; saveSeason(cc); const kk = load(); kk.seat = cc.driver; kk.owner.boss = false; save(kk); draw(); }); /* s25e: driving a hired driver's car ends boss-only */
}
function hire(i) {
  const k = C.enter(), taken = new Set(seatedCodes(k));
  MN.pick({ title: `Hire for ${k.extra.name} · budget ${money(k.owner.budget)}`, list: DB.LIST.filter(d => !k.retired.includes(d.code)), filter: 'free', year: k.year, budget: k.owner.budget, price: d => d.salary,
    exclude: d => taken.has(d.code) ? ((k.seats[OWN_ID] || []).includes(d.code) ? 'in your team' : 'under contract') : d.salary > k.owner.budget ? 'too expensive' : null,
    onPick: d => { const kk = load(); kk.owner.budget = Math.round((kk.owner.budget - d.salary) * 10) / 10; kk.seats[OWN_ID][i] = d.code; kk.ct[d.code] = { until: kk.year + 1, salary: d.salary };
      kk.news.unshift(`✍️ ${d.name} signs for ${kk.extra.name} (${money(d.salary)}/season, to ${kk.year + 1}).`); save(kk); const cc = season(); if (cc && !cc.me && !kk.seats[OWN_ID][cc.driver]) { cc.driver = i; saveSeason(cc); } C.enter(kk); draw(); } });
}

/* ---------- create: rookie driver / team owner (everything typed or picked by the player) ---------- */
function drawCreate(mode) {
  const st = Object.assign({}, SETTINGS0), me = { name: '', code: '', num: '', nat: '', helmet: '#ffd400' }, tm = { name: '', c1: '#0b3d91', c2: '#ffd200', c3: '#111111', liv: 'classic', nat: '', engine: 'ferrari', drive: true };
  const isOwner = mode === 'owner';
  const takenNums = () => { const s = {}; F.REAL_TEAMS.forEach(t => t.codes.forEach(c => { if (F.STW_NUM[c] != null) s[F.STW_NUM[c]] = c; })); return s; };
  const cad = F.REAL_TEAMS.find(x => x.id === 'cadillac'), out = cad.codes[ovr(cad.codes[0]) <= ovr(cad.codes[1]) ? 0 : 1];
  body().innerHTML = `<div class="ca">${head(null, isOwner ? 'TEAM OWNER · NEW TEAM' : mode === 'reserve' ? 'RESERVE DRIVER · YOUR DRIVER' : 'ROOKIE · YOUR DRIVER', isOwner ? 'the 12th team on the grid is yours' : 'one offer: the second Cadillac seat')}
   ${isOwner ? `<div class="caform"><label>Team name<input id="cfTeam" maxlength="18" placeholder="Your team name" autocomplete="off"></label><label>Main colour<input id="cfC1" type="color" value="${tm.c1}"></label><label>Accent<input id="cfC2" type="color" value="${tm.c2}"></label><label>Dark parts<input id="cfC3" type="color" value="${tm.c3}"></label></div>
     <div class="caform" style="grid-template-columns:3fr 1fr"><label>Livery<div class="liv" id="cfLiv">${LIVS.map(l => `<button type="button" data-l="${l}" class="${l === tm.liv ? 'on' : ''}"><canvas width="128" height="44"></canvas>${l.toUpperCase()}</button>`).join('')}</div></label><label>Team flag<button class="btn natbtn" id="cfTNat" type="button">🏁 Pick</button></label></div>
     <label style="font:900 10px TW,sans-serif;letter-spacing:1.2px;color:#aaa">ENGINE SUPPLIER (2026)</label><div class="caeng" id="cfEng">${ENGINES.map(e => `<button type="button" data-e="${e.id}" class="${e.id === tm.engine ? 'on' : ''}">${e.name}<small>${e.note} · ${money(e.fee)}/season</small></button>`).join('')}</div>
     <label class="tog" style="font-size:13px"><input type="checkbox" id="cfDrive" checked> I race for my team too (my own driver, no salary)</label>` : ''}
   <div class="caform" id="cfMe"><label>Driver name<input id="cfName" maxlength="16" placeholder="Your name" autocomplete="off"></label><label>Code (3 letters)<input id="cfCode" maxlength="3" placeholder="ABC" autocomplete="off"></label><label>Number<input id="cfNum" type="number" min="1" max="99" inputmode="numeric" placeholder="1-99"></label><label>Flag<button class="btn natbtn" id="cfNat" type="button">🏁 Pick</button></label></div>
   <div class="caform"><label>Race laps<select id="cfLaps">${F.lapOptsHTML(Math.max(10, +st.laps || 10), null, 10)}</select></label><label>AI<select id="cfDiff"><option value="easy">Easy</option><option value="medium" selected>Medium</option><option value="hard">Hard</option><option value="pro">Pro</option></select></label><label>Practice<select id="cfFP"><option value="1">FP1-FP2-FP3</option><option value="0">Skip</option></select></label><label>Qualifying<select id="cfQ"><option value="1">Q1-Q2-Q3</option><option value="0">Skip</option></select></label></div>
   <p class="canews" id="cfMsg">${isOwner ? `Start: ${money(START_BUDGET)} budget and the slowest car. Only cheap drivers fit at first; prize money and sponsors pay for upgrades and stars later.` : `Your first contract: Cadillac, replacing ${esc((drv(out) || {}).name || '')}. Beat your teammate and outscore the car, and bigger teams will call.`}</p>
   <div class="cabtns"><button class="btn big primary" id="cfGo">${isOwner ? 'FOUND MY TEAM ›' : mode === 'reserve' ? 'SIGN AS RESERVE ›' : 'SIGN FOR CADILLAC ›'}</button></div></div>`;
  bindHome();
  const msg = t => { $('#cfMsg').innerHTML = '<span style="color:#ff8a80">' + esc(t) + '</span>'; };
  $('#cfName').oninput = e => { me.name = e.target.value.trim(); if (!me.codeEdited) { me.code = me.name.normalize('NFD').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase(); $('#cfCode').value = me.code; } };
  $('#cfCode').oninput = e => { me.code = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3); me.codeEdited = !!me.code; e.target.value = me.code; };
  $('#cfNum').oninput = e => { const n = Math.round(+e.target.value), who = takenNums()[n]; if (who) { msg(`#${n} is ${(drv(who) || {}).name || who}'s number — pick another`); me.num = ''; return; } me.num = n >= 1 && n <= 99 ? n : ''; if (me.num) $('#cfMsg').textContent = '#' + n + ' is free.'; };
  $('#cfNat').onclick = () => F.pickCountry(me.nat || '', cc => { me.nat = cc; $('#cfNat').innerHTML = flag(cc) + ' ' + esc(cc); });
  if (isOwner) {
    const prev = () => document.querySelectorAll('#cfLiv button').forEach(b => { const cv = b.querySelector('canvas'), x = cv.getContext('2d'), l = b.dataset.l; x.fillStyle = tm.c1; x.fillRect(0, 0, 128, 44); x.fillStyle = tm.c2;
      if (l === 'classic') x.fillRect(0, 18, 128, 7); else if (l === 'split') { x.beginPath(); x.moveTo(0, 0); x.lineTo(60, 0); x.lineTo(40, 44); x.lineTo(0, 44); x.fill(); } else if (l === 'stripes') { x.fillRect(0, 12, 128, 5); x.fillRect(0, 22, 128, 5); } else if (l === 'arrow') { x.beginPath(); x.moveTo(128, 22); x.lineTo(90, 2); x.lineTo(76, 2); x.lineTo(110, 22); x.lineTo(76, 42); x.lineTo(90, 42); x.fill(); } else { const gr = x.createLinearGradient(0, 0, 128, 0); gr.addColorStop(0, tm.c1); gr.addColorStop(1, tm.c2); x.fillStyle = gr; x.fillRect(0, 0, 128, 44); }
      x.fillStyle = tm.c3; x.fillRect(0, 36, 128, 8); });
    prev();
    $('#cfTeam').oninput = e => { tm.name = e.target.value.trim(); };
    ['C1', 'C2', 'C3'].forEach(n => $('#cf' + n).oninput = e => { tm[n.toLowerCase()] = e.target.value; prev(); });
    document.querySelectorAll('#cfLiv button').forEach(b => b.onclick = () => { tm.liv = b.dataset.l; document.querySelectorAll('#cfLiv button').forEach(x => x.classList.toggle('on', x === b)); });
    document.querySelectorAll('#cfEng button').forEach(b => b.onclick = () => { tm.engine = b.dataset.e; document.querySelectorAll('#cfEng button').forEach(x => x.classList.toggle('on', x === b)); });
    $('#cfTNat').onclick = () => F.pickCountry(tm.nat || '', cc => { tm.nat = cc; $('#cfTNat').innerHTML = flag(cc) + ' ' + esc(cc); });
    $('#cfDrive').onchange = e => { tm.drive = e.target.checked; $('#cfMe').style.opacity = tm.drive ? 1 : 0.35; };
  }
  $('#cfGo').onclick = () => {
    st.laps = Math.max(10, +$('#cfLaps').value || 10); /* s28r: a career season is a championship: at least 10 laps */ st.diff = $('#cfDiff').value; st.fp = $('#cfFP').value === '1'; st.quali = $('#cfQ').value === '1';
    const needMe = !isOwner || tm.drive;
    if (isOwner && !tm.name) return msg('Type your team name.');
    if (needMe) { if (!me.name) return msg('Type your driver name.'); if (!/^[A-Z]{3}$/.test(me.code)) return msg('The code needs 3 letters.');
      if (DB.BY[me.code] && F.REAL_TEAMS.some(t => t.codes.includes(me.code))) return msg(me.code + ' is already a driver code on the grid — pick another.');
      if (!me.num) return msg('Pick a free number from 1 to 99.'); }
    if (load() && !confirm('Start a new career? Your current career will be replaced.')) return;
    const meObj = needMe ? { name: me.name, code: me.code, num: me.num, nat: me.nat || '', helmet: me.helmet, ovr: isOwner ? 78 : 80, born: 2026 - 19 } : null;
    const team = isOwner ? { engine: tm.engine, extra: { id: OWN_ID, name: tm.name, c1: tm.c1, c2: tm.c2, c3: tm.c3, liv: tm.liv, nat: tm.nat || '' } } : null;
    const k = newCareer(mode, meObj, team, st); newSeasonObj(k); C.hub();
  };
}
})();
