// F1 Drive — My Driver, qualifying (Q1/Q2/Q3) and championship mode. Uses the game's exported internals (window.F1D).
(() => {
'use strict';
const F = window.F1D, S = F.state, LS = F.LS, fmt = F.fmt, esc = F.esc, $ = s => document.querySelector(s);
const PTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const AI_LV = ['easy', 'medium', 'hard', 'pro'], AI_NM = { easy: 'Easy', medium: 'Medium', hard: 'Hard', pro: 'Pro' }; /* s31a: the Career HQ names (career.js #caDiff) */

// ---------- My Driver ----------
function setHD() { const m = S.me; window.F1D_HD = m && m.hd ? Object.assign({ nat: m.nat || '' }, m.hd, { base: m.helmet || '#ffd400' }) : null; } setHD(); /* s28k: his helmet design (helmet3d.js reads it) */
function meSave() { setHD(); LS.set('me', S.me); F.renderHome(); }
function meUI() {
  const me = S.me || (S.me = { on: false, name: '', num: '', code: '', helmet: '#ffd400' });
  $('#meBar').classList.toggle('on', !!me.on);
  document.querySelectorAll('#meSeg button').forEach(b => b.classList.toggle('on', (b.dataset.me === '1') === !!me.on));
  $('#meName').value = me.name || ''; $('#meNum').value = me.num || ''; $('#meCode').value = me.code || ''; $('#meHelmet').value = me.helmet || '#ffd400'; { const nb = $('#meNat'); if (nb) nb.innerHTML = me.nat && window.F1Flags ? window.F1Flags.img(me.nat) + ' ' + esc(me.nat) : '🏁 Flag'; }
  const t = F.teamById(S.team); $('#meHint').textContent = me.on ? `You race for ${t.name} in ${t.drivers[S.driver]}'s seat — tap a driver to swap seats` : '';
}
document.querySelectorAll('#meSeg button').forEach(b => b.addEventListener('click', () => { S.me.on = b.dataset.me === '1'; meSave(); meUI(); }));
$('#meName').addEventListener('input', e => { S.me.name = e.target.value.trim(); if (!S.me.codeEdited) { S.me.code = S.me.name.replace(/[^A-Za-zÀ-ÿ]/g, '').slice(0, 3).toUpperCase(); $('#meCode').value = S.me.code; } meSave(); });
$('#meNum').addEventListener('input', e => { const n = Math.round(+e.target.value); /* s24a: no two cars with the same number — a number another driver on the grid carries is refused (the seat he takes is free) */
  const t = F.teamById(S.team), mine = t.codes[S.driver], NUM = (window.F1Car && window.F1Car.NUMBERS) || {}, who = n >= 1 && n <= 99 ? Object.keys(NUM).find(k => NUM[k] === n && k !== mine) : null;
  if (who) { const tm = F.TEAMS.find(x => x.codes.includes(who)); $('#meHint').textContent = '#' + n + ' is ' + (tm ? tm.drivers[tm.codes.indexOf(who)] : who) + "'s number — pick another"; S.me.num = ''; meSave(); return; }
  S.me.num = n >= 1 && n <= 99 ? n : ''; meSave(); meUI(); });
$('#meCode').addEventListener('input', e => { S.me.code = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3); S.me.codeEdited = !!S.me.code; e.target.value = S.me.code; meSave(); });
$('#meHelmet').addEventListener('input', e => { S.me.helmet = e.target.value; meSave(); });
{ const hb = $('#meHelmBtn'); if (hb) hb.addEventListener('click', () => { const v = (document.querySelector('script[src*="champ.js"]') || {}).src || '', q = window.F1D_VQ ? window.F1D_VQ() : (v.match(/\?v=[^&]+/) || ['?v=s31d7'])[0]; /* s28k: HELMET DESIGNER */
  import('./helmetdesigner.js' + q).then(m => m.open({ me: S.me, team: F.teamById(S.team), base0: '#ffd400',
    onSave: () => { meSave(); $('#meHelmet').value = S.me.helmet; const ch = CH && CH.get && CH.get(); if (ch && ch.me && !ch.over) { ch.me.helmet = S.me.helmet; CH.set(ch); } },
    onClose: () => { meUI(); const mb = $('#meBar'); if (mb) mb.dispatchEvent(new Event('input', { bubbles: true })); } })).catch(e => console.warn('helmet designer', e)); }); }
{ const nb = $('#meNat'); if (nb) nb.addEventListener('click', () => F.pickCountry(S.me.nat || '', c => { S.me.nat = c; meSave(); meUI(); const ch = CH && CH.get && CH.get(); if (ch && ch.me && !ch.over) { ch.me.nat = c; CH.set(ch); } })); }
document.querySelector('#carGrid').addEventListener('click', () => setTimeout(meUI, 0));
document.querySelector('[data-go="cars"]') && document.querySelectorAll('[data-go="cars"]').forEach(b => b.addEventListener('click', () => setTimeout(meUI, 0)));
const meActive = () => S.me && S.me.on && S.me.name;
function playerKey() { const t = F.teamById(S.team); return meActive() ? 'ME' : t.codes[S.driver]; }
function playerName() { const t = F.teamById(S.team); return meActive() ? S.me.name : t.drivers[S.driver]; }

// ---------- qualifying: real-style Q1 / Q2 / Q3 with a session clock, every car on track (engine in game.js) ----------
const Q = window.Quali = {
  wk: null,
  weekend(def, champ, o) {
    o = o || {}; if (!o.keepWx) F.newWeekend(def, F.formCtxOf ? F.formCtxOf(champ) : null); /* s24c: a weekend's sessions share one weather roll (s31f: career form walk) */
    const L = F.allDrivers(), me = F.teamById(S.team);
    const field = L.filter(d => !(d.team === me.id && d.di === S.driver)).map(d => ({ key: d.code, code: d.code, name: F.teamById(d.team).drivers[d.di], team: d.team, di: d.di }));
    const cl = F.quickClassic({champ});
    if (cl && S.classicGrid) field.forEach(f => { f.constructorId = F.classicTeam(cl).id; });
    field.push({ key: 'ME', code: 'ME', name: cl && !meActive() ? cl.drv : playerName(), team: me.id, constructorId: cl ? F.classicTeam(cl).id : null, di: S.driver, player: true });
    this.wk = { def, champ, field, round: 1, alive: field.map(f => f.key), times: {}, ref: null, rep: 0, term: false, aiOut: [], outAt: null, sq: !!o.sprint };
    this.wk.ts = o.ts || (window.TS ? window.TS.begin(def, 'gpq', { keys: field.map(f => f.key) }) : null); /* s28c: tyre sets (a single Grand Prix with qualifying: the sets a team has after practice) */
    const back = o.qs && champ ? this.restore(o.qs) : false; /* s30m: back after a reload: the session he left, with the earlier sessions' results */
    this.startRound(); if (back) this.resumePanel();
  },
  /* s30m: coming back into Q2 / Q3 after closing the game: the result of the part before (who went OUT) is shown again, kept as it was; START goes on */
  resumePanel() { const w = this.wk, G = F.Game, r = w.round - 1, QL = w.sq ? 'SQ' : 'Q', rows = w.times[r] || []; if (!G || !rows.length) return;
    const nOut = 6, lead = rows[0] && rows[0].t, inNow = w.alive.includes('ME');
    const html = `<div style="margin-bottom:4px">${QL}${r} RESULT (kept) · ${F.trackFlagHTML(w.def)} ${esc(w.def.cat === 'mine' ? F.trackFull(w.def) : w.def.name)}</div><table class="res">` + rows.map((x, k) => { const ko = k >= rows.length - nOut;
      return `<tr class="${x.f.player ? 'me' : ''} ${k === rows.length - nOut - 1 ? 'cut' : ''}"><td>${k + 1}</td><td><i style="background:${F.teamById(x.f.constructorId || x.f.team).c1}"></i>${F.flagImg(x.f.player ? F.playerNat() : F.keyNat(x.f.key))} ${esc(x.f.name)}</td><td class="${ko ? 'out' : ''}">${x.t ? (k === 0 ? fmt(x.t * 1000) : '+' + (x.t - lead).toFixed(3)) : 'NO TIME'}</td><td>${ko ? 'OUT' : ''}</td></tr>`; }).join('') + '</table>';
    G.paused = true; const qb = $('#qbox'), qOn = !!(qb && qb.classList.contains('on')); if (qb) qb.classList.remove('on'); if (G.qPanel) G.qPanel(false); /* the garage panel waits under the result */
    $('#pTitle').textContent = `▶ CONTINUE · ${QL}${w.round}${inNow ? '' : ' · 📺 WATCHING'}`;
    $('#pBody').innerHTML = `<div class="pbtns" style="margin:0 0 6px"><button class="btn primary" id="qNext">${inNow ? 'START' : '📺 WATCH'} ${QL}${w.round} ›</button></div>` + (w.term && inNow ? '<div class="qst bad" style="margin:0 0 6px">❌ Your car can\'t be repaired in time: you go through but can\'t run in Q' + w.round + '</div>' : w.rep > 0 && inNow ? '<div class="qst" style="margin:0 0 6px">🔧 Repairs still running: ' + Math.ceil(w.rep) + ' s into Q' + w.round + '</div>' : '') + html;
    $('#pResume').style.display = 'none'; $('#pauseMenu').classList.add('on', 'res');
    $('#qNext').onclick = () => { $('#pauseMenu').classList.remove('on', 'res'); G.paused = false; G.last = performance.now(); if (qb && qOn) qb.classList.add('on'); if (G.qPanel && G.player && G.player.garage) G.qPanel(true); }; },
  /* s30m (the player, Nov 7: "if I leave the game it should stay q1 q2 q3 or before the race"): after each Q1 / Q2 (SQ1 / SQ2) the knockout state is saved
     in the season save (c.wk.qs: the next part to run, who is still in, every time so far by driver key, repairs, the AI crash plan). Closing the game in Q2 brings
     him back at the start of Q2 with Q1 kept; a half-done session part restarts. A championship / career weekend only (champ ctx); quick races keep nothing. */
  qsOf() { const w = this.wk; const tm = {}; [1, 2, 3].forEach(r => { if (w.times[r]) tm[r] = w.times[r].map(x => [x.f.key, x.t != null && isFinite(x.t) ? x.t : null]); });
    return { v: 1, sq: !!w.sq, track: w.def.id, round: w.round, alive: w.alive.slice(), times: tm, ref: w.ref || null, rep: w.rep || 0, repKind: w.repKind || '', term: !!w.term, aiOut: (w.aiOut || []).slice(), outAt: w.outAt, qcQ: w.qcQ || null, qcSq: w.qcSq || null }; },
  qSave() { const w = this.wk; if (!w || !w.champ || !w.champ.round) return; try { const ch = CH.get(); if (!ch || ch.over || ch.i + 1 !== w.champ.round || ch.races[ch.i] !== w.def.id) return;
      const K = window.F1D_WKS; ch.wk = Object.assign(ch.wk && ch.wk.i === ch.i ? ch.wk : { i: ch.i }, { stage: w.sq ? 'sq' : 'q', qs: this.qsOf(), ty: window.TS && w.ts ? window.TS.pack(w.ts) : (ch.wk && ch.wk.i === ch.i ? ch.wk.ty : null) || null },
        K ? { wx: (K.wxFor ? K.wxFor(w.def) : K.wxSnap()) || (ch.wk && ch.wk.i === ch.i ? ch.wk.wx : null) || null /* s31d4: never lose the stored weather */, wkp: K.wkSnap() } : {}); CH.set(ch); CH.homeButton(); } catch (e) { console.warn('quali save', e); } },
  restore(qs) { const w = this.wk; if (!qs || qs.v !== 1 || !!qs.sq !== !!w.sq || qs.track !== w.def.id || !(qs.round >= 2 && qs.round <= 3)) return false;
    const byK = {}; w.field.forEach(f => { byK[f.key] = f; }); if (!(qs.alive || []).every(k => byK[k])) return false; /* a different grid (seat change): start the qualifying again */
    const times = {}; Object.keys(qs.times || {}).forEach(r => { times[r] = (qs.times[r] || []).filter(x => byK[x[0]]).map(x => ({ f: byK[x[0]], t: x[1] })); });
    Object.assign(w, { round: qs.round, alive: qs.alive.slice(), times, ref: qs.ref || null, rep: qs.rep || 0, repKind: qs.repKind || '', term: !!qs.term, aiOut: (qs.aiOut || []).slice(), outAt: qs.outAt != null ? qs.outAt : null });
    if (qs.qcQ) w.qcQ = qs.qcQ; if (qs.qcSq) w.qcSq = qs.qcSq; w.resumed = qs.round; return true; },
  startRound() { const w = this.wk; F.Game.start(w.def, { session: 'quali', q: w.round, sq: !!w.sq, sessKey: w.sq ? 'sq' : 'q', champ: w.champ, qField: w.field.filter(f => w.alive.includes(f.key)), qCarry: { rep: w.rep || 0, repKind: w.repKind || '', term: !!w.term, aiOut: w.aiOut || [] }, ts: w.ts }); if (!w.ref) w.ref = F.Game.refLap; },
  // statistical times (for rounds simulated after he is knocked out)
  aiTime(f, round) { const ref = this.wk.ref || 60, W = F.WXW, ww = W && W.qW != null && this.wk.def && W.id === this.wk.def.id ? W.qW : 0, b = F.wxBest(ww), wet = ww > 0.02 ? 1 / Math.sqrt(F.wxGrip(b === 'D' ? 'M' : b, ww)) * (1 + (Math.random() - 0.5) * 0.03 * ww) : 1; return ref * (1 + F.paceGap(f.code, f.team, this.wk.def, true) * (F.gapK ? F.gapK(ref) : 1)) * (1 - 0.004 * (round - 1)) * (1 + (Math.random() - 0.45) * 0.006) * wet; }, // s11: wet rounds are slower and more of a lottery
  sim(round) { const w = this.wk, rows = w.field.filter(f => w.alive.includes(f.key) && !f.player).map(f => ({ f, t: this.aiTime(f, round) })); rows.sort((a, b) => a.t - b.t); w.times[round] = rows; return rows; },
  cutText() { return ''; },
  sessionEnd(G) {
    if (G.q && G.q.fp && window.Weekend) return window.Weekend.fpEnd(G); /* s24c: free practice */
    const w = this.wk; if (!w) return; const round = w.round, QL = w.sq ? 'SQ' : 'Q';
    const order = G.qOrder(), keyOf = c => c === G.player ? 'ME' : c.code;
    const rows = order.map(c => ({ f: w.field.find(f => f.key === keyOf(c)), t: c.qBest != null ? c.qBest / 1000 : null, c })).filter(r => r.f);
    w.times[round] = rows;
    // s23f2: damage carries into the next session (repair still running, or a car that can't be fixed); same rules for the AI
    { const P = G.player; if (!P.spectator) { w.rep = P.qRep && P.qRep.left > 0 ? P.qRep.left : 0; w.repKind = P.qRep ? P.qRep.kind : ''; w.term = !!P.qOut; } w.aiOut = G.cars.filter(c => c.isAI && c.qOut).map(c => c.code).concat(w.aiOut || []); }
    const nOut = round < 3 ? 6 : 0, nTimed = rows.filter(r => r.t != null && r.t > 0).length, out = nTimed >= 2 && round < 3 ? rows.filter((r, k) => k >= rows.length - nOut || !(r.t != null && r.t > 0)) : rows.slice(rows.length - nOut), pi = rows.findIndex(r => r.f.player), playerOut = out.some(r => r.f.player), watching = pi < 0;
    w.alive = rows.filter(r => !out.includes(r)).map(r => r.f.key);
    if (watching && w.outAt == null) w.outAt = round;
    const done = round >= 3;
    if (!done) { w.round = round + 1; this.qSave(); w.round = round; } /* s30m: Q1 / Q2 done is saved: a reload comes back at the start of the next part */
    const simRest = () => { let r2 = w.round; while (r2 < 3) { r2++; w.round = r2; const rr = this.sim(r2); if (r2 < 3) w.alive = rr.slice(0, rr.length - 6).map(r => r.f.key); } };
    const lead = rows[0] && rows[0].t;
    const bk = G.q && G.q.bookResult;
    const bookNote = bk ? `<div style="margin-bottom:6px;color:#d7c1ff">Q1 lap book · ${bk.best ? 'New best' : 'Best kept'} ${fmt(bk.ms)} (${bk.condition})</div>` : '';
    const html = bookNote + `<div style="margin-bottom:4px">${QL}${round} · ${F.trackFlagHTML(w.def)} ${esc(w.def.cat === 'mine' ? F.trackFull(w.def) : w.def.name)}</div><table class="res">` + rows.map((r, k) => { const ko = out.includes(r);
      return `<tr class="${r.f.player ? 'me' : ''} ${round < 3 && k === rows.length - nOut - 1 ? 'cut' : ''}"><td>${k + 1}</td><td><i style="background:${F.teamById(r.f.constructorId || r.f.team).c1}"></i>${F.flagImg(r.f.player ? F.playerNat() : F.keyNat(r.f.key))} ${esc(r.f.name)}</td><td class="${ko ? 'out' : ''}">${r.t ? (k === 0 ? fmt(r.t * 1000) : '+' + (r.t - lead).toFixed(3)) : 'NO TIME'}</td><td>${ko ? 'OUT' : ''}</td></tr>`; }).join('') + '</table>';
    G.paused = true; $('#qbox').classList.remove('on');
    if (done) { this.pole(G); return; }
    const myPos = (() => { const gr = this.gridRows().filter(r => !r.pl); const k = gr.findIndex(r => r.f.player); return k + 1; })(), myPL = !this.hasTime('ME') && this.gridRows().some(r => r.pl && r.f.player); /* s29j */
    $('#pTitle').textContent = playerOut ? `KNOCKED OUT IN ${QL}${round} · ${myPL ? 'NO TIME · PIT LANE START' : 'P' + (pi + 1)}` : watching ? `${QL}${round} DONE · ${myPL ? 'YOU START FROM THE PIT LANE' : 'YOU START P' + myPos}` : `${QL}${round} · P${pi + 1} · THROUGH TO ${QL}${round + 1}`;
    const outNow = playerOut || watching;
    $('#pBody').innerHTML = `<div class="pbtns" style="margin:0 0 6px">${outNow ? `<button class="btn primary" id="qNext">📺 WATCH ${QL}${round + 1} ›</button><button class="btn" id="qSkipG">SKIP TO THE GRID ⏭</button>` : `<button class="btn primary" id="qNext">START ${QL}${round + 1} ›</button>`}</div>` + (w.term && !outNow ? '<div class="qst bad" style="margin:0 0 6px">❌ Your car can\'t be repaired in time: you go through but can\'t run in Q' + (round + 1) + '</div>' : w.rep > 0 && !outNow ? '<div class="qst" style="margin:0 0 6px">🔧 Repairs still running: ' + Math.ceil(w.rep) + ' s into Q' + (round + 1) + '</div>' : '') + html;
    $('#pResume').style.display = 'none'; $('#pauseMenu').classList.add('on', 'res');
    $('#qNext').onclick = () => { $('#pauseMenu').classList.remove('on', 'res'); w.round = round + 1; this.startRound(); };
    const sk = $('#qSkipG'); if (sk) sk.onclick = () => { $('#pauseMenu').classList.remove('on', 'res'); simRest(); this.pole(G); };
  },
  skipAll(G) { // skip the rest of qualifying: simulate it, his best lap so far stands
    if (G && G.q && G.q.fp && window.Weekend) return window.Weekend.fpSkip(G); /* s24c */
    const w = this.wk; if (!w) return; if (G.q) { G.qBookFinish(); G.q.on = false; G.q.ended = true; } G.qPanel(false); G.paused = true; $('#qbox').classList.remove('on');
    const pt = G.player.qBest != null ? G.player.qBest / 1000 : null;
    const r0 = w.round, term = !!(G.player.qOut || w.term), aiOut = new Set(G.cars.filter(c => c.isAI && c.qOut).map(c => c.code).concat(w.aiOut || [])); const curOut = k => { const c = G.cars.find(o => o.isAI && o.qOut && o.code === k); return c ? { t: c.qBest != null ? c.qBest / 1000 : null } : null; }; /* s29j: an AI that crashed out of this round keeps the time it had (none = no time) */
    for (let r = w.round; r <= 3; r++) { w.round = r; const rows = w.field.filter(f => w.alive.includes(f.key)).map(f => ({ f, t: f.player ? (pt != null && (r === r0 || !term) ? pt : null) : (r > r0 && aiOut.has(f.key) ? null : r === r0 && curOut(f.key) ? curOut(f.key).t : this.aiTime(f, r)) })); // s23f2: a car that can't be repaired sets no time in the later sessions
      rows.sort((a, b) => (a.t == null) - (b.t == null) || a.t - b.t); w.times[r] = rows; if (r < 3) w.alive = rows.slice(0, rows.length - 6).map(x => x.f.key); }
    this.pole(G); },
  gridRows() { // final classification: Q3 order, then Q2 eliminated, then Q1 eliminated
    const w = this.wk, order = [], seen = new Set();
    for (const r of [3, 2, 1]) (w.times[r] || []).forEach(x => { if (!seen.has(x.f.key)) { seen.add(x.f.key); order.push(Object.assign({}, x)); } });
    w.field.forEach(f => { if (!seen.has(f.key)) order.push({ f, t: null }); });
    /* s29j (the player: "crashing on not putting in a time makes you start from the pits"): a driver with NO valid lap time in any qualifying round (crashed out before a lap,
       every lap deleted, never ran) starts from the PIT LANE: the car was repaired / changed under parc ferme. Same for the player and the AI, and for sprint qualifying.
       A driver who already has a time from an earlier round keeps the grid slot that time gives him (real rule). Never when nobody (or only one car) has a time. */
    const timed = order.filter(x => this.hasTime(x.f.key)).length;
    if (timed >= 2) order.forEach(x => { if (!this.hasTime(x.f.key)) x.pl = true; });
    return order;
  },
  hasTime(key) { const w = this.wk; return [1, 2, 3].some(r => (w.times[r] || []).some(x => x.f.key === key && x.t != null && x.t > 0)); }, /* s29j */
  grid() { return this.gridRows().map(x => Object.assign(x.f.player ? { player: true } : { team: x.f.team, di: x.f.di }, x.pl ? { pl: 1 } : {})); }, /* s29j: pl = pit-lane start */
  pole(G) { // pole celebration + top-10 grid
    if (window.TS && this.wk && this.wk.ts) try { window.TS.qDone(this.wk.ts, this.wk); } catch (e) { console.warn('tyre sets', e); } /* s28c: Q3 cars hand one soft back; rounds not driven are filled in */
    { const r0 = this.gridRows()[0]; this.lastPole = r0 ? { track: this.wk.def.id, code: r0.f.player ? 'ME' : r0.f.code, name: r0.f.name, team: r0.f.team, me: !!r0.f.player, t: r0.t } : null; } // s21c: the pole sitter + time, for the archive
    if (this.wk && this.wk.champ) { const ch = CH.get(); if (ch && !ch.over && ch.i + 1 === this.wk.champ.round) { if (this.wk.sq) { ch.wk = Object.assign(ch.wk && ch.wk.i === ch.i ? ch.wk : { i: ch.i }, { sqGrid: this.grid(), sqPole: this.lastPole, qs: null }); } else { ch.wk = Object.assign(ch.wk && ch.wk.i === ch.i ? ch.wk : { i: ch.i }, { grid: this.grid(), pole: this.lastPole, qs: null }); } /* s30m: qualifying is over, its knockout state is not needed any more */ CH.set(ch); CH.homeButton(); } } // s14: qualifying done is saved, so he can leave and come back to the race
    const rowsAll = this.gridRows(), rows = rowsAll.filter(r => !r.pl), plRows = rowsAll.filter(r => r.pl), p = rows[0] || rowsAll[0], me = p.f.player, tm = F.teamById(p.f.constructorId || p.f.team), el = $('#poleOv'); /* s29j: pit-lane starters leave the grid (it closes up) */
    const conf = me ? Array.from({ length: 40 }, (_, k) => `<i class="conf" style="left:${(k * 37) % 100}%;background:${['#ffd400', '#e10600', '#fff', tm.c1][k % 4]};animation-delay:${(k % 10) * 0.3}s"></i>`).join('') : '';
    const spr = !!this.wk.sq; el.innerHTML = conf + `<h2>${spr ? (me ? '🏁 SPRINT POLE IS YOURS! 🏁' : 'SPRINT POLE') : me ? '🏁 YOU\'RE ON POLE! 🏁' : 'POLE POSITION'}</h2><div class="pname" style="border-color:${tm.c1 === '#151515' ? '#888' : tm.c1}">${esc(p.f.name)}<small>${esc(tm.name)} · ${esc(this.wk.def.name)}</small></div><div class="ptime">${p.t ? fmt(p.t * 1000) : ''}</div>
      <div class="pgrid">${rows.slice(0, 10).map((r, k) => `<div class="${r.f.player ? 'me' : ''}"><b>P${k + 1}</b><i style="background:${F.teamById(r.f.constructorId || r.f.team).c1}"></i>${esc(r.f.name)}<em>${r.t ? (k === 0 ? fmt(r.t * 1000) : '+' + (r.t - p.t).toFixed(3)) : ''}</em></div>`).join('')}</div>
      ${plRows.length ? `<div class="ppl"><b>PIT LANE</b>${plRows.map(r => `<span class="${r.f.player ? 'me' : ''}"><i style="background:${F.teamById(r.f.constructorId || r.f.team).c1}"></i>${esc(r.f.player ? r.f.name : (r.f.code || r.f.name))}</span>`).join('')}<small>no time in qualifying · car changed under parc fermé</small></div>` : ''}
      ${plRows.some(r => r.f.player) ? `<div class="pplme">You start from the PIT LANE</div>` : rows.findIndex(r => r.f.player) >= 10 ? `<div style="font:700 11px system-ui;color:#ccc;margin-top:12px">You start P${rows.findIndex(r => r.f.player) + 1}</div>` : ''}<button class="btn primary" id="poleGo">${spr ? 'GO TO THE SPRINT ›' : 'GO TO THE RACE ›'}</button>${spr && window.Weekend && window.Weekend.w ? '<button class="btn" id="poleSkip" style="margin-left:8px">SKIP THE SPRINT ⏭</button>' : ''}`;
    el.classList.add('on'); if (G) G.paused = true;
    if (window.Sfx && window.Sfx.fanfare && me) { try { window.Sfx.fanfare(); } catch (e) {} }
    $('#poleGo').onclick = () => { el.classList.remove('on'); this.toRace(); };
    { const k = $('#poleSkip'); if (k) k.onclick = () => { el.classList.remove('on'); window.Weekend.skipSprint(); }; } /* s24c */
  },
  toRace() { const w = this.wk; $('#poleOv').classList.remove('on'); if (window.Weekend && window.Weekend.afterQuali(this.grid(), !!w.sq, w)) return; F.Game.start(w.def, { session: 'race', grid: this.grid(), champ: w.champ, ts: w.ts }); }
};

// ---------- championship ----------
const CH = window.Champ = {
  KEY: 'champ', /* s25: 'champ' = the regular championship; a career season runs through the same engine under its own save (f1d_career_season) */
  get() { const K = this.KEY || 'champ'; const c = LS.get(K, null); if (c && !c.s16 && c.laps) { const m = { 1: 1, 3: 2, 5: 3, 10: 5, 15: 8, 20: 10 }; c.laps = m[c.laps] || Math.max(1, Math.round(c.laps / 2)); c.s16 = 1; LS.set(K, c); } if (K === 'champ' && this.migrate29(c)) LS.set(K, c); return c; },
  /* s29a (the player 12:56 AM Nov 1: "Just add the sprint to my championship on that rounds"): a championship that is still running from before s29a
     moves to the round rule (sprints at rounds 2 4 5 9 12 17) from its next weekend on, once (idempotent). Rounds already run keep their
     results and their old (track) rule in the record; a weekend already under way (c.wk of the current round) keeps its format, so the
     round rule starts at the round after it (c.sprintFrom). Its calendar length is left as it is. Career seasons are not touched. */
  migrate29(c) { if (!c || c.over || Array.isArray(c.sprintRounds) || !Array.isArray(c.races) || c.career) return false;
    const i = c.i || 0, busy = !!(c.wk && c.wk.i === i); c.sprintRounds = [2, 4, 5, 9, 12, 17]; /* s30j: the s29a rule as it was then (SPR moved with the 24-round calendar) */ c.sprintFrom = busy ? i + 1 : i; if (c.sprints === false) c.sprintsOld = false; c.sprints = true; c.s29m = Date.now(); return true; }, set(c) { const K = this.KEY || 'champ'; if (K === 'champ' && window.F1Archive) window.F1Archive.onChampSet(LS.get('champ', null), c); LS.set(K, c); }, // s21c: finished / replaced seasons go to the archive // s16: a saved championship keeps its standings; its race length moves to the real-size lap count of the same race time
  homeButton() { const c = LS.get('champ', null) && this.KEY === 'champ' ? this.get() : LS.get('champ', null), b = $('#chCont'), s = $('#chStand'); if (s) s.style.display = c && c.results && c.results.length ? '' : 'none'; if (!b) return; if (c && !c.over) { b.style.display = ''; b.innerHTML = `CONTINUE CHAMPIONSHIP — Round ${c.i + 1}/${c.races.length}${window.Weekend && window.Weekend.resumeLabel(c) ? ' · ' + esc(window.Weekend.resumeTrack(c)) + ' ' + window.Weekend.resumeLabel(c) : c.wk && c.wk.i === c.i ? ' · RACE NEXT' : ''}<small class="chsub">${esc(String(c.diff || 'medium').toUpperCase())}${(c.results || []).length ? ' · YOU P' + this.myPos(c) + ' · ' + (c.pts[this.myKey(c)] || 0) + ' PTS' : ''}</small>`; } else b.style.display = 'none'; },
  /* s29a (the player, Nov 1: "a championship must be 24 races not more not less, I can pick which and the order" + "Round 2 4 5 9 12 and 17 are
     Sprint"): a new championship has EXACTLY N races (his picks, his order) and its sprint weekends are ROUNDS SPR, whatever track is there. */
  N: 24, SPR: [2, 6, 7, 11, 14, 18], /* s30j: the same six sprint weekends (China, Miami, Canada, Britain, Zandvoort, Singapore) on the 24-round calendar (Bahrain R4, Saudi R5 back); a saved season keeps its own sprintRounds */
  toast(msg) { let t = $('#chToast'); if (!t) { t = document.createElement('div'); t.id = 'chToast'; t.className = 'chtoast'; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on'); clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('on'), 2200); },
  open() {
    F.show('champ');
    const list = $('#chList'), ord = $('#chOrder'), N = this.N, SPR = this.SPR; let tab = this.tab || 'current';
    const pool = t => t === 'mine' ? F.myTracks() : t === 'classic' && F.classicGroups ? F.classicGroups(F.TRACKS.filter(x => x.cat === t)) : F.TRACKS.filter(x => x.cat === t); /* s30j: classics by continent */
    const exists = id => { const d = F.trackById(id); return !!d && d.cat !== 'retired'; }; /* s30i: a retired layout is not offered for a new championship (a running one still races it) */
    let sel = (LS.get('champSel', F.TRACKS.filter(t => t.cat === 'current').slice(0, N).map(t => t.id)) || []).filter((id, k, a) => exists(id) && a.indexOf(id) === k);
    const save = () => { LS.set('champSel', sel); };
    const name = d => `${F.trackFlagHTML(d)} ${esc(F.trackTitle(d))}`;
    const sprOn = () => !$('#chSprint') || $('#chSprint').value === '1';
    const startBtn = $('#chStart');
    const draw = (moved) => {
      document.querySelectorAll('#chTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
      const P = pool(tab), so = sprOn();
      let cH = null; list.innerHTML = P.length ? P.map(t => { const k = sel.indexOf(t.id), hd = tab === 'classic' && t._cont && t._cont !== cH ? `<div class="chContH">${cH = t._cont}</div>` : ''; /* s30j: continent header */ return hd + `<label class="${k >= 0 ? 'on' : ''}"><input type="checkbox" data-id="${t.id}" ${k >= 0 ? 'checked' : ''}>${name(t)}<em>${k >= 0 ? 'R' + (k + 1) : t.cat === 'mine' ? (t.len / 1000).toFixed(1) + ' km' : esc(t.city || '')}</em></label>`; }).join('')
        : `<div class="empty">${tab === 'mine' ? 'No tracks of your own yet. Build one on the track screen and it shows up here.' : 'No tracks'}</div>`;
      ord.innerHTML = sel.length ? sel.map((id, k) => { const d = F.trackById(id), sp = so && SPR.includes(k + 1); return `<li data-k="${k}" class="${sp ? 'spr' : ''}${k >= N ? ' over' : ''}"><b>R${k + 1}</b><span>${F.trackFlagHTML(d)} ${esc(d.cat === 'classic' || d.cat === 'future' ? F.trackFull(d) : F.trackTitle(d))}</span>${sp ? '<i class="sprtag">SPRINT</i>' : ''}<button data-a="up" ${k ? '' : 'disabled'}>▲</button><button data-a="dn" ${k < sel.length - 1 ? '' : 'disabled'}>▼</button><button data-a="x">✕</button></li>`; }).join('')
        : `<li class="empty">Tick ${N} tracks on the left to build your calendar</li>`;
      const n = sel.length, ok = n === N, cnt = $('#chCount');
      cnt.innerHTML = `· <b class="${ok ? 'ok' : n > N ? 'bad' : ''}">${n} / ${N}</b>${ok ? '' : n > N ? ` <small>remove ${n - N}</small>` : ` <small>pick ${N - n} more</small>`}`;
      startBtn.classList.toggle('dis', !ok); startBtn.setAttribute('aria-disabled', ok ? 'false' : 'true');
      startBtn.innerHTML = ok ? 'START ›' : n > N ? `REMOVE ${n - N} <small>${n}/${N}</small>` : `PICK ${N} <small>${n}/${N}</small>`;
      if (moved != null) { const li = ord.querySelector(`li[data-k="${moved}"]`); if (li && li.scrollIntoView) li.scrollIntoView({ block: 'nearest' }); }
    };
    draw();
    document.querySelectorAll('#chTabs button').forEach(b => b.onclick = () => { tab = this.tab = b.dataset.t; draw(); list.scrollTop = 0; });
    list.onchange = e => { const id = e.target.dataset.id; if (!id) return;
      if (e.target.checked) { if (!sel.includes(id)) { if (sel.length >= N) { e.target.checked = false; this.toast(`${N} races max – remove one first`); return; } sel.push(id); } } else sel = sel.filter(x => x !== id);
      save(); draw(); };
    ord.onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = +b.closest('li').dataset.k, a = b.dataset.a; let to = null;
      if (a === 'x') sel.splice(k, 1); else { const j = a === 'up' ? k - 1 : k + 1; if (j < 0 || j >= sel.length) return; [sel[k], sel[j]] = [sel[j], sel[k]]; to = j; }
      save(); draw(to); };
    $('#chAll').onclick = () => { let added = 0; pool(tab).forEach(t => { if (!sel.includes(t.id) && sel.length < N) { sel.push(t.id); added++; } });
      if (!added && sel.length >= N) this.toast(`${N} races max – remove one first`); save(); draw(); };
    $('#chNone').onclick = () => { sel = []; save(); draw(); };
    if ($('#chSprint')) $('#chSprint').onchange = () => draw();
    $('#chDiff').value = S.diff; $('#chCrash').value = S.crashes ? '1' : '0'; $('#chLaps').value = String(Math.max(10, +S.laps || 10)); /* s28r: a championship race is at least 10 laps (the quick-race laps setting itself is left alone) */
    startBtn.onclick = () => {
      const races = sel.filter(exists); if (races.length !== N) { this.toast(races.length > N ? `Remove ${races.length - N} race${races.length - N > 1 ? 's' : ''} (${races.length}/${N})` : `Pick ${N} races (${races.length}/${N})`); return; }
      if (this.get() && !this.get().over && !confirm('Start a new championship? Your current one will be replaced.')) return;
      const defs = {}; races.forEach(id => { const d = F.trackById(id); if (d && d.cat === 'mine') defs[id] = JSON.parse(JSON.stringify(d)); }); // his own tracks travel with the championship (deleting one later can't break it)
      const c = { s16: 1, /* s25d: a new championship is already on real-size laps (without this its race length was halved on the first load) */ races, i: 0, laps: Math.max(10, +$('#chLaps').value || 10), diff: $('#chDiff').value, quali: $('#chQuali').value === '1', sprints: sprOn(), fp: !$('#chFP') || $('#chFP').value === '1', crashes: $('#chCrash').value === '1', defs,
        sprintRounds: SPR.slice(), /* s29a: sprint weekends by round number (1-based); sprints:false = none at all */
        team: S.team, driver: S.driver, me: meActive() ? { name: S.me.name, code: S.me.code, num: S.me.num, nat: S.me.nat || '' } : null, pts: {}, tpts: {}, results: [], over: false,
        gridCfg: LS.get('grid', null) /* s25: the grid editor's seats travel with the championship */ };
      this.set(c); this.next();
    };
  },
  /* s31a (the player, Nov 9: "make a option that I can change the difficulty of my championship in middle"): the AI LEVEL of a running championship can be
     changed between weekends (the after-race standings, the race result panel, the home Standings). Only c.diff changes in f1d_champ; the next session
     he starts runs on it (next() puts it in S.diff, Game reads it at the session start). In the middle of a weekend (c.wk of this round) it is not offered,
     so one weekend never switches level halfway; a career season keeps its own control in Career HQ (s30f). */
  aiLive(c) { const L = LS.get('champ', null); return !!(c && L && !c.career && !L.career && !L.over && !c.over && (L.cid || null) === (c.cid || null) && L.i === c.i && (L.races || []).length === (c.races || []).length); },
  aiCtlHTML(c) { if (!this.aiLive(c)) return ''; const L = LS.get('champ', null), d = AI_LV.includes(L.diff) ? L.diff : 'medium';
    if (L.wk && L.wk.i === L.i) return `<span class="aictl aino">AI ${AI_NM[d]}<small>change it after this weekend</small></span>`;
    return `<label class="aictl">AI<select class="btn small aisel" aria-label="AI level">${AI_LV.map(v => `<option value="${v}"${v === d ? ' selected' : ''}>${AI_NM[v]}</option>`).join('')}</select></label>`; },
  aiBind(root) { (root || document).querySelectorAll('select.aisel').forEach(sel => { sel.onchange = () => { const L = LS.get('champ', null), v = sel.value;
    if (!L || L.over || L.career || (L.wk && L.wk.i === L.i) || !AI_LV.includes(v)) { sel.value = L && AI_LV.includes(L.diff) ? L.diff : 'medium'; this.toast('Change the AI level after this weekend'); return; }
    if (L.diff === v) return; L.diff = v; LS.set('champ', L); this.homeButton();
    document.querySelectorAll('select.aisel').forEach(o => { if (o !== sel) o.value = v; }); this.toast(`AI level: ${AI_NM[v]} · from the next weekend`); }; }); },
  restoreQuick() { const q = this.quick; if (!q) return; this.quick = null; S.team = q.team; S.driver = q.driver; S.diff = q.diff; S.crashes = q.crashes; S.me = q.me; },
  defOf(id) { const c = this.get(); return c && c.defs && c.defs[id] ? Object.assign({}, c.defs[id]) : null; },
  next() {
    if (this.KEY !== 'champ' && window.Career && !this._go) { $('#standOv').classList.remove('on'); if (window.Podium) window.Podium.hide(); window.Career.afterRound(); return; } /* s25: a career goes back to its HQ between rounds */
    this._go = false;
    const c = this.get(); if (!c) return; $('#standOv').classList.remove('on'); if (window.Podium) window.Podium.hide();
    if (F.applyGrid) F.applyGrid(c.gridCfg || null); /* s25: old saves have none = the real grid */
    // s14: the championship drives with its own car, driver, difficulty and My Driver; his quick-race picks are kept aside and come back at the menu
    if (!this.quick) this.quick = { team: S.team, driver: S.driver, diff: S.diff, crashes: S.crashes, me: JSON.parse(JSON.stringify(S.me || {})) };
    S.team = c.team; S.driver = c.driver; S.diff = c.diff; S.crashes = c.crashes;
    S.me = c.me ? Object.assign({}, this.quick.me, c.me, { on: true }) : Object.assign({}, this.quick.me, { on: false });
    window.F1D_PIT_ORDER = c.career && c.pitOrder ? c.pitOrder : null; /* s33z: pit boxes follow the previous season's constructors table */ const def = F.trackById(c.races[c.i]); const ctx = { laps: c.laps, diff: c.diff, round: c.i + 1, career: c.career ? 1 : 0, t0: c.t0, cid: c.cid, i: c.i }; /* s25d: career sessions drive a car at its real team pace (Game.careerParams) (s31f: t0 / cid / i so the career form walk can seed itself) */
    if (window.Weekend) { window.Weekend.begin(def, ctx, c); return; } /* s24c: FP1-3 / sprint weekends / quali / race, resumable (c.wk) */
    if (c.quali && c.wk && c.wk.i === c.i && c.wk.grid) { F.newWeekend(def); F.Game.start(def, { session: 'race', grid: c.wk.grid, champ: ctx }); return; } // qualifying already done this weekend: straight to the race, same grid
    if (c.quali) Q.weekend(def, ctx); else F.Game.start(def, { session: 'race', champ: ctx });
  },
  raceDone(rows, G) {
    const c = this.get(); if (!c || c.over) return; if (c.doneRound === c.i) return; c.doneRound = c.i;
    const key = r => r.c.isAI ? r.c.code : (c.me ? 'ME' : r.c.code);
    const res = rows.map((r, k) => Object.assign({ key: key(r), name: r.c.driver, team: r.c.team.id, pos: r.dnf ? null : k + 1, pts: !r.dnf && k < 10 ? PTS[k] + (G && G.fl && G.fl.c === r.c ? 1 : 0) : 0, dnf: !!r.dnf, grid: r.c.gridPos || null /* s25: teammate quali head-to-head */ }, r.c.plS ? { pl: 1 } : {}));
    /* s28w: what the RACES view shows for this round from now on: each car's race time (ms) / laps down / DNF cause, and the round's laps, weather, pole and fastest lap (older rounds don't have these) */
    try { res.forEach((x, k) => { const r = rows[k]; if (!r.dnf && r.t != null && isFinite(r.t)) x.t = Math.round(r.t * 1000); if (!r.dnf && r.down) x.dn = r.down; if (r.dsq) x.why = 'DSQ'; else if (r.dnf) { const w = r.dnf === 'collision' || r.dnf === 'barrier' ? 'crash' : String(r.dnf); x.why = (w + (r.c.dnfWhy ? ' (' + String(r.c.dnfWhy) + ')' : '')).slice(0, 60); } }); } catch (e) {}
    const rx = {}; try { if (G) { if (G.raceLaps) rx.laps = G.raceLaps(); if (G.wetRace) rx.wet = 1;
      if (G.feud && !(G.sprint)) { const fd = {}; Object.keys(G.feud).forEach(k => { const f = G.feud[k]; if (f.n > 0 || f.cl >= 12) fd[k] = [f.n, f.hard, Math.round(f.cl)]; }); if (Object.keys(fd).length) rx.feud = fd; } /* s34j: per driver [contacts, hard contacts, seconds side by side] */
      if (G.fl && G.fl.c) { const k = rows.findIndex(r => r.c === G.fl.c); if (k >= 0) rx.fl = { key: res[k].key, ms: Math.round(G.fl.ms), lap: G.fl.lap || null }; }
      if (G.lastOpts && G.lastOpts.grid) { const k = rows.findIndex(r => r.c.gridPos === 1); if (k >= 0) { rx.pole = { key: res[k].key }; const lp = c.wk && c.wk.i === c.i && c.wk.pole && c.wk.pole.track === c.races[c.i] ? c.wk.pole : window.Quali && window.Quali.lastPole && window.Quali.lastPole.track === c.races[c.i] ? window.Quali.lastPole : null;
        if (lp && lp.t && ((lp.me && !rows[k].c.isAI) || (!lp.me && lp.code === rows[k].c.code))) rx.pole.ms = Math.round(lp.t * 1000); } } } } catch (e) { console.warn('race stats', e); }
    c.prev = { pts: Object.assign({}, c.pts), tpts: Object.assign({}, c.tpts), results: c.results.length }; // standings before this race (for ▲▼)
    res.forEach(r => { c.pts[r.key] = (c.pts[r.key] || 0) + r.pts; c.tpts[r.team] = (c.tpts[r.team] || 0) + r.pts; });
    c.names = c.names || {}; res.forEach(r => { c.names[r.key] = { name: r.name, team: r.team }; });
    c.results.push(Object.assign({ track: c.races[c.i], res }, rx));
    c.i++; if (c.i >= c.races.length) c.over = true; delete c.wk;
    this.set(c);
    if (c.career && this.KEY !== 'champ' && window.Career && window.Career.paid) try { window.Career.paid(); } catch (e) { console.warn('career pay', e); } /* s29u: the team is paid the moment the result is saved (not only via NEXT) */
  },
  /* s28f: after a Grand Prix of a championship / career season: is there a title moment to celebrate? Once per season (c.cel in the save): the drivers' title the moment it is
     mathematically clinched (or at the final round), P2 / P3 in the final standings at the season end. me = the player's car for the stage. */
  titleCheck(me) {
    const c = this.get(); if (!c || !c.results || !c.results.length || !c.names) return null;
    const nr = c.results.length, D = this.rankD(c, c.pts || {}, nr), my = D.findIndex(r => this.isMine(c, r.k)); if (my < 0) return null;
    const left = Math.max(0, (c.races || []).length - nr), maxLeft = Array.isArray(c.sprintRounds) && window.Weekend /* s29a: the sprint weekends still to run, by the season's own rule */ ? c.races.slice(nr).reduce((a, id, k) => a + 26 + (window.Weekend.isSprint({ id }, c, nr + k) ? 8 : 0), 0) : left * (26 + (c.sprints ? 8 : 0)), cel = c.cel || {};
    let k = null, clinch = false;
    if (my === 0 && !cel.w) { const gap = D[0].p - (D[1] ? D[1].p : 0); if (c.over || gap > maxLeft) { k = 0; clinch = !c.over; } }
    else if (c.over && my > 0 && my <= 2 && !cel.p) k = my;
    if (k == null) return null;
    if (k === 0) cel.w = Date.now(); else cel.p = Date.now(); c.cel = cel; this.set(c);
    const T = this.rankT(c, c.tpts || {}), pod = c.results.filter(r => { const x = (r.res || []).find(q => q.key === D[my].k); return x && x.pos && x.pos <= 3; }).length;
    return Object.assign({}, me, { k, clinch, left, year: c.year || new Date().getFullYear(), pts: D[my].p, wins: D[my].w, podiums: pod, rounds: nr, of: (c.races || []).length,
      ctitle: !!(c.over && T[0] && T[0].t === c.team), career: !!c.career, rival: D[my === 0 ? 1 : 0] ? D[my === 0 ? 1 : 0].n.name : '' });
  },
  rankD(c, pts, nRes) { // drivers ranked by points, then wins, then best finishes
    const res = c.results.slice(0, nRes);
    return Object.keys(c.names || {}).map(k => ({ k, n: c.names[k], p: pts[k] || 0, w: res.filter(r => r.res[0] && r.res[0].key === k).length,
      b: Math.min(99, ...res.map(r => { const x = r.res.find(q => q.key === k); return x && x.pos ? x.pos : 99; })) }))
      .sort((a, b) => b.p - a.p || b.w - a.w || a.b - b.b || a.k.localeCompare(b.k));
  },
  rankT(c, tpts) { return F.TEAMS.map(t => t.id).filter(t => c.names && Object.values(c.names).some(n => n.team === t)).map(t => ({ t, p: tpts[t] || 0 })).sort((a, b) => b.p - a.p || a.t.localeCompare(b.t)); },
  myKey(c) { return c.me ? 'ME' : F.teamById(c.team).codes[c.driver]; },
  myPos(c) { return this.rankD(c, c.pts, c.results.length).findIndex(r => this.isMine(c, r.k)) + 1; },
  isMine(c, k) { return c.me ? k === 'ME' : k === F.teamById(c.team).codes[c.driver]; },
  // full-screen standings: Drivers' + Constructors', ▲▼ vs before the race, +points this race
  showStandings(opts = {}) {
    const c = opts.c || this.get(); /* s28v: opts.c = a season object handed in (home-screen standings, read-only) */ const spr = !!opts.sprint && c && c.sprintRes && c.sprintRes.length; if (!c || !(c.results.length || spr)) { alert('No races finished yet in this championship.'); return; }
    const after = !!opts.after, nr = c.results.length, lastRes = spr ? c.sprintRes[c.sprintRes.length - 1] : c.results[nr - 1]; /* s24c: standings after a sprint */
    const prev = spr ? (c.prevS || null) : c.prev && c.prev.results === nr - 1 ? c.prev : null;
    const now = this.rankD(c, c.pts, nr), before = spr ? (prev && (nr || c.sprintRes.length > 1) ? this.rankD(c, prev.pts, nr) : null) : prev && nr > 1 ? this.rankD(c, prev.pts, nr - 1) : null;
    const gain = {}; (lastRes.res || []).forEach(r => { gain[r.key] = r; });
    const arrow = (k, pos, list) => { if (!list) return '<td class="ch">–</td>'; const o = list.findIndex(x => (x.k || x.t) === k); if (o < 0) return '<td class="ch">–</td>'; const d = o - pos;
      return d > 0 ? `<td class="ch up">▲${d}</td>` : d < 0 ? `<td class="ch dn">▼${-d}</td>` : '<td class="ch">–</td>'; };
    const myTeam = c.team;
    let dh = now.map((r, i) => { const g = gain[r.k]; const mine = this.isMine(c, r.k), tm = F.teamById(r.n.team);
      return `<tr class="${mine ? 'me' : ''}${i < 3 ? ' top' : ''}"><td class="po">${i + 1}</td>${arrow(r.k, i, before)}<td class="nm"><i style="background:${tm.c1}"></i>${F.flagImg(F.keyNat(r.k, c))}<b>${esc(r.n.name)}</b><small>${esc(tm.name)}</small></td><td class="gn">${g ? (g.dnf ? '<span class="dnf">DNF</span>' : g.pts ? '+' + g.pts : '') : ''}</td><td class="pt">${r.p}</td></tr>`; }).join('');
    const tNow = this.rankT(c, c.tpts), tBefore = prev && (nr > 1 || spr && before) ? this.rankT(c, prev.tpts) : null;
    const tg = {}; (lastRes.res || []).forEach(r => { tg[r.team] = (tg[r.team] || 0) + r.pts; });
    let th = tNow.map((r, i) => { const tm = F.teamById(r.t); return `<tr class="${r.t === myTeam ? 'me' : ''}"><td class="po">${i + 1}</td>${arrow(r.t, i, tBefore)}<td class="nm"><i style="background:${tm.c1}"></i><b>${esc(tm.name)}</b></td><td class="gn">${tg[r.t] ? '+' + tg[r.t] : ''}</td><td class="pt">${r.p}</td></tr>`; }).join('');
    const tr = F.trackById(lastRes.track); const myPos = now.findIndex(r => this.isMine(c, r.k)) + 1, myRow = now[myPos - 1];
    const last = c.over;
    const nextBtn = opts.home ? '<button class="btn primary" id="stNext">BACK ›</button>' : after && spr ? `<button class="btn primary" id="stNext">NEXT: ${c.quali === false ? 'GRAND PRIX' : 'QUALIFYING'} ›</button>` /* s29a: qualifying off → the Grand Prix is next */ : after ? (last ? '<button class="btn primary" id="stNext">CHAMPION 🏆 ›</button>' : `<button class="btn primary" id="stNext">NEXT RACE: ${F.trackFlagHTML(F.trackById(c.races[c.i]))} ${esc(F.trackTitle(F.trackById(c.races[c.i])))} (${c.i + 1}/${c.races.length})${window.Weekend && F.trackById(c.races[c.i]) && window.Weekend.isSprint(F.trackById(c.races[c.i]), c) ? ' <span class="sprtag">SPRINT</span>' : ''} ›</button>`)
                          : (!last ? `<button class="btn primary" id="stNext">CONTINUE · RACE ${c.i + 1}/${c.races.length} ›</button>` : '');
    let racesH = '', rdH = {}; /* s28w: the RACES view + each finished round's detail, drawn now (while a home-screen season's own grid is switched in) */
    try { racesH = this.racesHTML(c); (c.results || []).forEach((x, i) => { try { rdH[i + 1] = this.raceDetailHTML(c, i + 1); } catch (e) { console.warn('race detail', e); } }); } catch (e) { console.warn('races view', e); racesH = '<div class="rhead"><span>Races list not available</span></div>'; }
    const ov = $('#standOv');
    ov.innerHTML = `<div class="sthead"><div><b>${opts.title || 'CHAMPIONSHIP STANDINGS'}</b><small>${spr ? '<span class="sprtag">SPRINT</span> · round ' + (c.i + 1) + '/' + c.races.length : 'After round ' + nr + '/' + c.races.length} · ${tr ? F.trackFlagHTML(tr) + ' ' + esc(F.trackTitle(tr)) : ''}${last ? ' · FINAL' : ''}</small></div>
      ${opts.tabs || ''}${this.aiCtlHTML(c) /* s31a */}<div class="stme">YOU: <b>P${myPos}</b> · ${myRow ? myRow.p : 0} pts${gain[myRow && myRow.k] ? (gain[myRow.k].dnf ? ' · DNF this ' + (spr ? 'sprint' : 'race') : ' · +' + gain[myRow.k].pts + ' this ' + (spr ? 'sprint' : 'race')) : ''}</div></div>
      ${after && !spr && c.career && window.Career && window.Career.moneyLine ? window.Career.moneyLine() : '' /* s29u */}<div class="stcols" id="stCols"><div class="stcol"><h4>DRIVERS</h4><div class="stscroll" id="stD"><table class="st">${dh}</table></div></div>
      <div class="stcol"><h4>CONSTRUCTORS</h4><div class="stscroll"><table class="st">${th}</table></div></div></div>
      <div class="straces stscroll" id="stRaces" style="display:none">${racesH}</div><div class="strd" id="stRD" style="display:none"></div>
      <div class="stbtns"><div class="sttabs stview" id="stView"><button type="button" class="sttab on" data-sv="st">Standings</button><button type="button" class="sttab" data-sv="races">Races</button></div><button class="btn primary" id="stRBack" style="display:none">‹ BACK</button>${nextBtn}${after ? '<button class="btn" id="stRes">' + (spr ? 'SPRINT RESULT' : 'RACE RESULT') + '</button>' : ''}${opts.home ? '' : `<button class="btn" id="stMenu">${after ? 'MENU' : 'CLOSE'}</button>`}</div>`;
    ov.classList.add('on'); this.aiBind(ov); /* s31a */
    const me = ov.querySelector('#stD tr.me'); if (me && !opts.home) { /* s28w: from the home screen the table starts at P1 (his row stays highlighted) */ const sc = ov.querySelector('#stD'); if (me.offsetTop + me.offsetHeight > sc.clientHeight - 4) sc.scrollTop = me.offsetTop - sc.clientHeight + me.offsetHeight * 2.5; }
    const close = () => ov.classList.remove('on');
    { /* s28w: STANDINGS | RACES switch; a finished round opens its detail, ‹ BACK returns to the list */
      const V = { cols: $('#stCols'), races: $('#stRaces'), rd: $('#stRD'), tabs: $('#stView'), rb: $('#stRBack') };
      const btns = () => Array.from(ov.querySelectorAll('.stbtns > .btn')).filter(b => b !== V.rb);
      const view = v => { V.cols.style.display = v === 'st' ? '' : 'none'; V.races.style.display = v === 'races' ? '' : 'none'; V.rd.style.display = v === 'rd' ? '' : 'none';
        V.tabs.style.display = v === 'rd' ? 'none' : ''; V.rb.style.display = v === 'rd' ? '' : 'none'; btns().forEach(b => { b.style.visibility = v === 'rd' ? 'hidden' : ''; b.style.display = v === 'rd' ? 'none' : ''; });
        V.tabs.querySelectorAll('.sttab').forEach(b => b.classList.toggle('on', b.dataset.sv === (v === 'rd' ? 'races' : v))); ov.dataset.sv = v; };
      V.tabs.querySelectorAll('.sttab').forEach(b => b.onclick = () => { view(b.dataset.sv); if (b.dataset.sv === 'races') { const nx = V.races.querySelector('.rrow.next'); V.races.scrollTop = 0; if (nx) { const d = nx.getBoundingClientRect().bottom + nx.offsetHeight * 0.6 - V.races.getBoundingClientRect().bottom; if (d > 0) V.races.scrollTop = d; } } });
      let rsTop = 0;
      V.races.onclick = e => { const r = e.target.closest('.rrow.done'); if (!r || !rdH[+r.dataset.rn]) return; rsTop = V.races.scrollTop; V.rd.innerHTML = rdH[+r.dataset.rn]; view('rd'); const sc = V.rd.querySelector('.rdcls'); if (sc) sc.scrollTop = 0;
        const tn = V.rd.querySelector('.rtroN'); if (tn) { import('./trophies.js' + window.F1D_VQ()).then(m => { if (tn.isConnected && m.trophyInfo) tn.textContent = m.trophyInfo(tn.dataset.tid).name || ''; }).catch(() => {}); } };
      V.rb.onclick = () => { view('races'); V.races.scrollTop = rsTop; };
    }
    const n = $('#stNext'); if (n) n.onclick = () => { close(); if (opts.home) { opts.onBack && opts.onBack(); return; } if (spr && after && opts.onNext) opts.onNext(); else if (after && last) opts.onResult && opts.onResult(); else this.next(); };
    const r = $('#stRes'); if (r) r.onclick = () => { close(); opts.onResult && opts.onResult(); };
    const sm = $('#stMenu'); if (sm) sm.onclick = () => { close(); if (after) { F.Game.stop(); F.renderHome(); F.show('home'); this.homeButton(); } };
  },
  /* s28w (the player: "in the standing a list of all races in the season with the stats of every race"): the RACES view of the standings
     overlay and a race's detail. READ-ONLY: built only from what the season save (c.races, c.results, c.sprintRes, c.names) and the
     race archive (f1d_hist rows of this season's rounds: pole, fastest lap, laps, his grid / best lap / DNF cause) already hold.
     Anything an older round did not record shows as "–" (nothing is worked out or made up). */
  racesData(c) {
    const A = window.F1Archive, H = A && A.hist ? A.hist() : (LS.get('hist', []) || []), my = this.myKey(c), N = (c.races || []).length, nr = (c.results || []).length;
    const sp = Array.isArray(c.sprintRes) ? c.sprintRes : [];
    const hOf = (round, tid) => { let best = null; for (const h of (Array.isArray(H) ? H : [])) { const ch = h && h.champ; if (!ch || ch.round !== round || h.track !== tid) continue;
      if (c.cid ? ch.cid !== c.cid : (ch.cid || (c.t0 && h.ts < c.t0) || (c.ended && h.ts > c.ended + 6e4))) continue; if (!best || (!c.cid && h.ts < best.ts)) best = h; } return best; };
    return (c.races || []).map((tid, i) => { const n = i + 1, R = i < nr ? c.results[i] : null, S = sp.filter(s => s && s.round === n).pop() || null;
      const tr = (R && R.track) || tid, h = R ? hOf(n, tr) : null;
      return { n, tid: tr, def: F.trackById(tr), R, S, h, st: R ? 'done' : (i === c.i && !c.over ? 'next' : 'up'), my }; });
  },
  rkName(c, key, row) { const nm = (row && row.name) || (c.names && c.names[key] && c.names[key].name) || key || '–', tm = (row && row.team) || (c.names && c.names[key] && c.names[key].team); return { nm, tm: tm ? F.teamById(tm) : null }; },
  /* who set the fastest lap of a round: the round's own record (s28w on), else the archive row, else the +1 in the recorded points */
  rFl(c, d) { const R = d.R; if (!R) return null; const res = R.res || [];
    if (R.fl && R.fl.key) return { key: R.fl.key, ms: R.fl.ms || null, lap: R.fl.lap || null };
    const h = d.h; if (h && h.fl) { const k = h.fl.me ? d.my : h.fl.code, row = res.find(r => r.key === k) || res.find(r => r.name && r.name === h.fl.name); return { key: row ? row.key : k, name: h.fl.name, team: h.fl.team, ms: h.fl.ms || null, lap: h.fl.lap || null }; }
    const row = res.find(r => r.pos && r.pos <= 10 && r.pts === PTS[r.pos - 1] + 1); return row ? { key: row.key, ms: null, lap: null, inf: 1 } : null; },
  rPole(c, d) { const R = d.R; if (!R) return null; if (R.pole && R.pole.key) return R.pole;
    const h = d.h; if (h && h.pole) { const k = h.pole.me ? d.my : h.pole.code, row = (R.res || []).find(r => r.key === k); return { key: row ? row.key : k, name: h.pole.name, team: h.pole.team, ms: h.pole.ms || null }; }
    const g1 = (R.res || []).find(r => r.grid === 1); return g1 && (R.sim || (d.h && d.h.grid)) ? { key: g1.key, ms: null, g: 1 } : null; },
  racesHTML(c) {
    const D = this.racesData(c), nx = D.find(d => d.st === 'next');
    const who = (key, row) => { const w = this.rkName(c, key, row); return `<i style="background:${w.tm ? w.tm.c1 : '#666'}"></i>${F.flagImg(F.keyNat(key, c))}<b>${esc(w.nm)}</b>`; };
    const mine = res => (res || []).find(r => this.isMine(c, r.key));
    const you = (r, spr) => !r ? '<em>–</em>' : r.dnf ? '<span class="dnf">DNF</span>' : `<b>P${r.pos}</b>${r.pts ? ' <span class="rpts">+' + r.pts + '</span>' : ''}`;
    const sprL = S => { if (!S) return ''; const w = (S.res || []).find(r => r.pos === 1); return `<div class="rsp"><span class="sprtag">SPRINT</span><span class="rlab">WIN</span>${w ? who(w.key, w) : '–'}<span class="rlab rl2">YOU</span>${you(mine(S.res), 1)}${S.sim ? ' <em>simulated</em>' : ''}</div>`; };
    const rows = D.map(d => { const tt = d.def ? F.trackFlagHTML(d.def) + ' ' + esc(F.trackTitle(d.def)) : esc(d.tid || '?');
      const spr = !d.S && d.st !== 'done' && window.Weekend && window.Weekend.isSprint && d.def && (() => { try { return window.Weekend.isSprint(d.def, c, d.n - 1); /* s29a: by round */ } catch (e) { return false; } })(); /* a finished round shows its sprint on its own line */
      const tag = spr ? ' <span class="sprtag">SPRINT</span>' : '';
      if (d.st !== 'done') { const sline = sprL(d.S);
        return `<div class="rrow ${d.st}" data-rn="${d.n}"><div class="rn">${d.n}</div><div class="rgp">${tt}${tag}</div><div class="rst">${d.st === 'next' ? '<span class="rnext">NEXT</span>' + (d.S ? ' · race next' : '') : 'upcoming'}</div>${sline}</div>`; }
      const res = d.R.res || [], w = res.find(r => r.pos === 1), me = mine(res), pole = this.rPole(c, d);
      const sline = sprL(d.S);
      return `<div class="rrow done" data-rn="${d.n}" role="button"><div class="rn">${d.n}</div><div class="rgp">${tt}${tag}</div>
        <div class="rwin"><span class="rlab">WIN</span>${w ? who(w.key, w) : '<em>–</em>'}</div><div class="rpol"><span class="rlab">POLE</span>${pole ? who(pole.key, (res.find(r => r.key === pole.key)) || pole) : '<em>–</em>'}</div>
        <div class="ryou"><span class="rlab">YOU</span>${you(me)}</div><div class="rgo">›</div>${sline}</div>`; }).join('');
    const done = D.filter(d => d.st === 'done').length;
    return `<div class="rhead"><span>${done}/${D.length} rounds done${nx ? ' · next: round ' + nx.n : c.over ? ' · season over' : ''}</span><span>tap a race for its result</span></div>${rows}`;
  },
  raceDetailHTML(c, n) {
    const d = this.racesData(c)[n - 1]; if (!d || !d.R) return '';
    const R = d.R, res = (R.res || []).slice(), h = d.h, fl = this.rFl(c, d), pole = this.rPole(c, d), sprint = d.S;
    const tm = row => { const w = this.rkName(c, row.key, row); return w; };
    const ms0 = (res.find(r => r.pos === 1 && r.t != null) || {}).t;
    const gap = (r) => { if (r.dsq || r.why === 'DSQ') return 'DSQ'; if (r.dnf) return `DNF${r.why ? ' <small class="pen">' + esc(r.why) + '</small>' : ''}`; if (r.dn) return '+' + r.dn + ' LAP' + (r.dn > 1 ? 'S' : ''); if (r.t == null) return '<em>–</em>'; return r.pos === 1 ? fmt(r.t) : ms0 != null ? '+' + ((r.t - ms0) / 1000).toFixed(3) : '<em>–</em>'; };
    const hasG = res.some(r => r.grid);
    const cls = res.sort((a, b) => (a.pos == null) - (b.pos == null) || (a.pos || 0) - (b.pos || 0)).map((r, k) => { const w = tm(r), mine = this.isMine(c, r.key), isFl = fl && fl.key === r.key;
      return `<tr class="${mine ? 'me' : ''}${r.pos && r.pos <= 3 ? ' top' : ''}"><td class="po">${r.pos || '–'}</td><td class="nm"><i style="background:${w.tm ? w.tm.c1 : '#666'}"></i>${F.flagImg(F.keyNat(r.key, c))}<b>${esc(w.nm)}</b><small>${esc(w.tm ? w.tm.name : '')}</small>${isFl ? ' <span class="flm">⏱</span>' : ''}</td>${hasG ? `<td class="gr">${r.pl ? 'PL' : r.grid ? 'P' + r.grid : '–'}</td>` : ''}<td class="tm">${gap(r)}</td><td class="pt">${r.pts || ''}</td></tr>`; }).join('');
    const win = res.find(r => r.pos === 1), me = res.find(r => this.isMine(c, r.key));
    const nmOf = (o) => { if (!o) return '<em>–</em>'; const row = res.find(r => r.key === o.key); const w = this.rkName(c, o.key, row || o); return `<i style="background:${w.tm ? w.tm.c1 : '#666'}"></i>${F.flagImg(F.keyNat(o.key, c))}<b>${esc(w.nm)}</b>`; };
    const card = (lab, body) => `<div class="rcard"><span class="rlab">${lab}</span><div>${body}</div></div>`;
    const myGrid = me && me.grid || (h && h.grid) || null, myPos = me ? (me.dnf ? null : me.pos) : null;
    let you = '<em>–</em>';
    if (me) { const ch = myGrid && myPos ? myGrid - myPos : null;
      you = `${myGrid ? 'P' + myGrid : '–'} → ${me.dnf ? '<span class="dnf">DNF</span>' : 'P' + me.pos}${ch ? ` <span class="${ch > 0 ? 'up' : 'dn'}">${ch > 0 ? '▲' + ch : '▼' + (-ch)}</span>` : ch === 0 && myPos ? ' <span class="eq">=</span>' : ''} · <b>${me.pts || 0} pts</b>${h && h.best ? `<small>best lap ${fmt(h.best)}</small>` : ''}${me.dnf && h && h.why ? `<small>${esc(h.why)}</small>` : ''}`; }
    const dnfs = res.filter(r => r.dnf);
    const dnfH = dnfs.length ? dnfs.map(r => { const w = tm(r), mine = this.isMine(c, r.key); const why = r.why || (mine && h && h.why) || ''; return `<span class="rdnf">${esc(w.nm)}${why ? ' <small>' + esc(why) + '</small>' : ''}</span>`; }).join('') : 'none';
    const laps = R.laps || (h && h.laps) || null;
    let tro = '';
    if (myPos && myPos <= 3) { const A = window.F1Archive, counts = h && (!A || !A.srOf || A.srOf(h).w);
      tro = card('TROPHY', `<span class="rtro">🏆 P${myPos}${counts ? ' trophy' : ' podium'}</span> <span class="rtroN" data-tid="${esc(d.tid)}"></span><small>${counts ? 'in your Trophy room' : R.sim || !h ? 'simulated race: no trophy' : "doesn't count under the stats rules"}</small>`); }
    let spH = '';
    if (sprint) { const sr = (sprint.res || []).slice().sort((a, b) => (a.pos == null) - (b.pos == null) || (a.pos || 0) - (b.pos || 0)), sme = sr.find(r => this.isMine(c, r.key));
      spH = card('<span class="sprtag">SPRINT</span>', `${sr.filter(r => r.pos && r.pos <= 3).map(r => `<span class="rsp3">P${r.pos} ${nmOf(r)}</span>`).join('')}<small>you: ${sme ? (sme.dnf ? 'DNF' : 'P' + sme.pos + (sme.pts ? ' · +' + sme.pts + ' pts' : '')) : '–'}${sprint.sim ? ' · simulated' : ''}</small>`); }
    const tt = d.def ? F.trackFlagHTML(d.def) + ' ' + esc(F.trackTitle(d.def)) : esc(d.tid);
    return `<div class="rdhead"><b>ROUND ${n} · ${tt}</b><small>${laps ? laps + ' lap' + (laps > 1 ? 's' : '') : R.sim ? '' : 'laps –'}${h && h.wet || R.wet ? ' · 🌧️ wet' : ''}${R.sim ? (laps ? ' · ' : '') + 'simulated race' : ''}</small></div>
      <div class="rdbody"><div class="rdcls stscroll"><table class="st rdt"><tr class="hd"><td class="po">P</td><td class="nm">DRIVER</td>${hasG ? '<td class="gr">GRID</td>' : ''}<td class="tm">TIME / GAP</td><td class="pt">PTS</td></tr>${cls}</table></div>
      <div class="rdside stscroll">${card('WINNER', nmOf(win))}${card('POLE', pole ? nmOf(pole) + (pole.ms ? ' <span class="rt">' + fmt(pole.ms) + '</span>' : ' <span class="rt">–</span>') : '<em>–</em>')}
      ${card('FASTEST LAP <span class="flm">⏱</span>', fl ? nmOf(fl) + ' <span class="rt">' + (fl.ms ? fmt(fl.ms) : '–') + '</span>' + (fl.lap ? '<small>lap ' + fl.lap + (fl.key && res.find(r => r.key === fl.key && r.pos && r.pos <= 10) ? ' · +1 point' : '') + '</small>' : fl.key && res.find(r => r.key === fl.key && r.pos && r.pos <= 10) ? '<small>+1 point</small>' : '') : '<em>–</em>')}
      ${card('YOU · GRID → FINISH', you)}${tro}${spH}${card('DNF' + (dnfs.length === 1 ? '' : 'S'), dnfH)}</div></div>`;
  },
  /* s28v (the player: "from the home screen make it there"): the home-screen STANDINGS chip. Read-only: it only reads the saves
     (LS 'champ', LS 'career_season', the archive's f1d_seasons) and never writes one; the season's own grid is switched in
     just while the table is drawn, then the menus' real grid comes back. */
  homeStandings(tab) {
    const has = c => !!(c && Array.isArray(c.results) && c.results.length && c.names && c.pts && c.tpts);
    const ch = LS.get('champ', null), ca = LS.get('career_season', null);
    const chOn = has(ch) && !ch.over, caOn = has(ca) && !ca.over && !!LS.get('career', null);
    const yr = c => c.year || new Date(c.ended || (c.t0 || Date.now())).getFullYear();
    const back = () => { $('#standOv').classList.remove('on'); };
    const draw = (c, o) => {
      try { if (F.applyGrid) F.applyGrid(c.gridCfg || null); this.showStandings(Object.assign({ after: false, home: true, c, onBack: back }, o)); }
      catch (e) { console.warn('home standings', e); }
      finally { if (F.applyGrid) F.applyGrid(null); }
    };
    if (chOn || caOn) {
      const which = chOn && caOn ? (tab === 'career' ? 'career' : 'champ') : chOn ? 'champ' : 'career';
      const c = which === 'champ' ? ch : ca;
      const tabs = chOn && caOn ? `<div class="sttabs"><button type="button" class="sttab${which === 'champ' ? ' on' : ''}" data-st="champ">Championship</button><button type="button" class="sttab${which === 'career' ? ' on' : ''}" data-st="career">Career</button></div>` : '';
      draw(c, { title: which === 'champ' ? 'CHAMPIONSHIP STANDINGS' : 'CAREER STANDINGS ' + yr(c), tabs });
      $('#standOv').querySelectorAll('.sttab[data-st]').forEach(b => b.onclick = () => { if (b.dataset.st !== which) this.homeStandings(b.dataset.st); });
      return which;
    }
    /* nothing in progress with races: the most recent finished season (championship archive, or a finished career season) */
    const cand = [];
    const S = window.F1Archive ? window.F1Archive.seasons() : LS.get('seasons', []);
    (Array.isArray(S) ? S : []).forEach(c => { if (has(c)) cand.push({ c, t: c.ended || c.t0 || 0, over: !!c.over }); });
    if (has(ch) && ch.over && !cand.some(x => x.c.cid && x.c.cid === ch.cid)) cand.push({ c: ch, t: ch.ended || Date.now(), over: true });
    if (has(ca) && ca.over && LS.get('career', null)) cand.push({ c: ca, t: ca.ended || ca.t0 || 1, over: true });
    const fin = cand.filter(x => x.over), pool = fin.length ? fin : cand;
    if (pool.length) {
      pool.sort((a, b) => b.t - a.t); const c = pool[0].c;
      draw(c, { title: (pool[0].over ? 'FINAL STANDINGS ' : 'STANDINGS ') + yr(c) + (c.career ? ' · CAREER' : '') });
      return 'final';
    }
    const ov = $('#standOv');
    ov.innerHTML = `<div class="sthead"><div><b>CHAMPIONSHIP STANDINGS</b><small>No races yet</small></div></div>
      <div class="stempty"><div class="stcup">🏆</div><b>No championship yet</b><span>Start one from Championship on the home screen. The standings show up here after your first race.</span></div>
      <div class="stbtns"><button class="btn primary" id="stNext">BACK ›</button></div>`;
    ov.classList.add('on'); $('#stNext').onclick = back;
    return 'none';
  },
  standingsHTML(c, full) {
    const rows = Object.keys(c.names || {}).map(k => ({ k, n: c.names[k], p: c.pts[k] || 0, w: c.results.filter(r => r.res[0] && r.res[0].key === k).length })).sort((a, b) => b.p - a.p || b.w - a.w);
    const me = c.me ? 'ME' : null;
    let h = '<div style="margin:6px 0 2px;font-weight:700">DRIVERS\' CHAMPIONSHIP</div><table class="res">' + rows.map((r, k) => `<tr class="${r.k === me || (!me && c.names[r.k] && r.k === F.teamById(c.team).codes[c.driver]) ? 'me' : ''}"><td>${k + 1}</td><td><i style="background:${F.teamById(r.n.team).c1}"></i>${F.flagImg(F.keyNat(r.k, c))} ${esc(r.n.name)}</td><td>${r.w ? r.w + 'W' : ''}</td><td><b>${r.p}</b></td></tr>`).join('') + '</table>';
    const tr = Object.keys(c.tpts).map(t => ({ t, p: c.tpts[t] })).sort((a, b) => b.p - a.p);
    h += '<div style="margin:6px 0 2px;font-weight:700">CONSTRUCTORS</div><table class="res">' + tr.map((r, k) => `<tr><td>${k + 1}</td><td><i style="background:${F.teamById(r.t).c1}"></i>${esc(F.teamById(r.t).name)}</td><td></td><td><b>${r.p}</b></td></tr>`).join('') + '</table>';
    return { h, leader: rows[0] };
  },
  afterRaceHTML() {
    const c = this.get(); if (!c) return '';
    const st = this.standingsHTML(c);
    if (c.over) {
      const L = st.leader, mine = L && (L.k === 'ME' || (!c.me && L.k === F.teamById(c.team).codes[c.driver]));
      this.confetti();
      return { top: `<div class="champion"><div class="cup">🏆</div><h3>${esc(L ? L.n.name : '')}</h3><div>${mine ? 'YOU ARE THE WORLD CHAMPION!' : 'is the World Champion'} · ${L ? L.p : 0} pts</div></div><div class="pbtns"><button class="btn primary" id="chNew">NEW CHAMPIONSHIP</button></div>`, bottom: st.h };
    }
    const ml = c.career && window.Career && window.Career.moneyLine ? window.Career.moneyLine() : ''; /* s29u: what the team earned this race */
    return { top: ml + `<div class="pbtns"><button class="btn primary" id="chNext">NEXT RACE: ${F.trackFlagHTML(F.trackById(c.races[c.i]))} ${esc(F.trackTitle(F.trackById(c.races[c.i])))} (${c.i + 1}/${c.races.length})${window.Weekend && F.trackById(c.races[c.i]) && window.Weekend.isSprint(F.trackById(c.races[c.i]), c) ? ' <span class="sprtag">SPRINT</span>' : ''} ›</button>${this.KEY === 'champ' ? this.aiCtlHTML(c) : '' /* s31a */}</div>`, bottom: st.h };
  },
  bindAfterRace() {
    const n = $('#chNext'); if (n) n.onclick = () => this.next(); this.aiBind($('#pBody')); /* s31a */
    const w = $('#chNew'); if (w) w.onclick = () => { this.set(null); F.Game.stop(); this.open(); };
  },
  confetti() {
    const d = document.createElement('div'); d.className = 'confetti'; const cols = ['#e10600', '#ffd400', '#fff', '#00d2be', '#ff8000', '#1e5bd8'];
    for (let i = 0; i < 90; i++) { const e = document.createElement('i'); e.style.left = Math.random() * 100 + '%'; e.style.background = cols[i % cols.length]; e.style.animationDelay = Math.random() * 1.5 + 's'; d.appendChild(e); }
    document.body.appendChild(d); setTimeout(() => d.remove(), 5200);
  }
};
$('#chCont').addEventListener('click', () => CH.next());
$('#chStand').addEventListener('click', () => CH.showStandings({ after: false }));
/* s28v: home-screen STANDINGS chip (index.html #hmStand); on a narrow screen where the 4 chips would reach the logo it shows only its icon */
{ const hs = $('#hmStand'); if (hs) hs.addEventListener('click', () => CH.homeStandings());
  const fit = () => { const b = $('#hmStand'), t = document.querySelector('#home .hm-top'), r = document.querySelector('#home .hm-chips'); if (!b || !t || !r || !$('#home.active')) return;
    const hm = $('#home'), over = () => r.getBoundingClientRect().left < t.getBoundingClientRect().right + 6;
    b.classList.remove('tight'); hm.classList.remove('hm-st2'); if (over()) b.classList.add('tight'); if (over()) hm.classList.add('hm-st2'); /* still no room (a small phone): the season label steps aside */ };
  window.addEventListener('resize', () => setTimeout(fit, 60)); window.addEventListener('orientationchange', () => setTimeout(fit, 300));
  setTimeout(fit, 0); setTimeout(fit, 800); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit).catch(() => {});
  const hm = $('#home'); if (hm && window.MutationObserver) { let wasOn = hm.classList.contains('active'); new MutationObserver(() => { const on = hm.classList.contains('active'); if (on && !wasOn) setTimeout(fit, 30); wasOn = on; }).observe(hm, { attributes: true, attributeFilter: ['class'] }); } CH._fitStand = fit; }
{ const fl = $('#chFPLen'); if (fl) { fl.value = S.fpLen || 'short'; fl.addEventListener('change', e => { S.fpLen = e.target.value; LS.set('fpLen', S.fpLen); }); } } /* s24c: practice length */
try { const c0 = LS.get('champ', null); if (CH.migrate29(c0)) LS.set('champ', c0); } catch (e) { } /* s29a: a running championship takes the sprint rounds the moment the game loads */
CH.homeButton(); meUI();
})();
