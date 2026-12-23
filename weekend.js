// F1 Drive s24c — race weekends like the real ones: FP1/FP2/FP3, sprint weekends (Sprint Qualifying SQ1-SQ3, the Sprint), Qualifying and the Grand Prix.
// Uses the game's quali engine for practice (one long session, no knockout) and the race engine for the sprint (opts.sprint: ~1/3 distance, no mandatory stop).
(() => {
'use strict';
const F = window.F1D, S = F.state, LS = F.LS, fmt = F.fmt, esc = F.esc, $ = s => document.querySelector(s);
const NAME = { fp1: 'FP1', fp2: 'FP2', fp3: 'FP3', sq: 'SPRINT QUALIFYING', sprint: 'SPRINT', q: 'QUALIFYING', race: 'GRAND PRIX' };
const SHORT = { fp1: 'FP1', fp2: 'FP2', fp3: 'FP3', sq: 'SQ', sprint: 'SPRINT', q: 'QUALI', race: 'RACE' };
const CHG = () => window.Champ, QG = () => window.Quali;

function playerName() { const t = F.teamById(S.team); return S.me && S.me.on && S.me.name ? S.me.name : t.drivers[S.driver]; }
function fieldOf() { const L = F.allDrivers(), me = F.teamById(S.team);
  const f = L.filter(d => !(d.team === me.id && d.di === S.driver)).map(d => ({ key: d.code, code: d.code, name: F.teamById(d.team).drivers[d.di], team: d.team, di: d.di }));
  f.push({ key: 'ME', code: 'ME', name: playerName(), team: me.id, di: S.driver, player: true }); return f; }

const WE = window.Weekend = {
  w: null,
  /* s29a (the player, Nov 1: "Round 2 4 5 9 12 and 17 are Sprint"): a championship started from s29a on carries c.sprintRounds (1-based round
     numbers) and its sprint weekends are those ROUNDS, whatever track is there; r = the 0-based round index (default c.i, the round being run).
     Older saves (no sprintRounds: championships from before s29a, career seasons) keep the old rule: the real 2026 sprint tracks. */
  isSprint(def, c, r) { if (!def || (c && c.sprints === false)) return false;
    if (c && Array.isArray(c.sprintRounds)) { const i = r != null ? r : (c.i || 0); if (i >= (c.sprintFrom || 0)) return c.sprintRounds.includes(i + 1); }
    /* s29a: c.sprintFrom = the first round index on the round rule (a championship that was already running when s29a came in: its earlier rounds keep the old rule) */
    if (c && c.sprintsOld === false) return false; /* s29a: a moved season that had sprints off keeps none before sprintFrom */
    return F.SPRINT_ROUNDS.includes(def.id); },
  plan(def, c, o) {
    if (o && o.quick === 'sprint') return ['sq', 'sprint'];
    const fp = !c || c.fp !== false, q = !c || c.quali !== false;
    return this.isSprint(def, c, o && o.r) ? [].concat(fp ? ['fp1'] : [], ['sq', 'sprint'], q ? ['q'] : [], ['race']) : [].concat(fp ? ['fp1', 'fp2', 'fp3'] : [], q ? ['q'] : [], ['race']);
  },
  begin(def, ctx, c, o) {
    o = o || {}; if (o.r == null && ctx && ctx.round && c) o = Object.assign({}, o, { r: ctx.round - 1 }); /* s29a: the round being run decides a sprint weekend */ const list = this.plan(def, c, o);
    const wk = c && c.wk && c.wk.i === c.i ? c.wk : null;
    this.w = { def, ctx, list, k: 0, quick: o.quick || null, sqGrid: wk && wk.sqGrid || null, grid: wk && wk.grid || null, fp: {}, skipFP: false, field: fieldOf(), sprintRes: null };
    if (wk) { let st = wk.stage; if (!st && wk.grid) st = 'race'; else if (!st && wk.sqGrid) st = 'sprint';
      /* s30m: qualifying already finished (its grid is saved) but he left on the pole screen: straight on to the next part, not qualifying again */
      if (st === 'q' && wk.grid) st = 'race'; else if (st === 'sq' && wk.sqGrid) st = 'sprint';
      if (wk.sprintDone && st === 'sprint') st = list.includes('q') ? 'q' : 'race'; const k = list.indexOf(st); if (k >= 0) this.w.k = k;
      /* s30m: the knockout state of the qualifying he left (Q2 / Q3 with the earlier parts kept), the practice reference lap */
      if (wk.qs && (st === 'q' || st === 'sq') && !!wk.qs.sq === (st === 'sq') && wk.qs.track === def.id) this.w.qs = wk.qs; if (wk.ref) this.w.ref = wk.ref; }
    /* s28c: the weekend's tyre sets (tyres.js), saved with the weekend; an old save, or a stage that isn't driven (practice off, quick sprint), gets the sets a team would have by then */
    if (window.TS) { const TS = window.TS, fmtW = o.quick === 'sprint' || this.isSprint(def, c, o.r) ? 'spr' : 'std', sprintL = F.sprintLaps(F.lapsFor(ctx ? ctx.laps : S.laps, def));
      let ty = wk && wk.ty ? TS.unpack(wk.ty, def) : null;
      if (!ty) { ty = TS.begin(def, fmtW, { keys: this.w.field.map(f => f.key) }); const full = fmtW === 'spr' ? ['fp1', 'sq', 'sprint', 'q'] : ['fp1', 'fp2', 'fp3', 'q'];
        const gk = (this.w.grid || []).map(g => g.player ? 'ME' : (F.teamById(g.team) || { codes: [] }).codes[g.di]).filter(Boolean);
        TS.autoTo(ty, full.filter(t => { const k = list.indexOf(t); return k < 0 || k < this.w.k; }), { grid: gk.length ? gk : null, sprintL }); }
      this.w.ty = ty; }
    F.newWeekend(def, F.formCtxOf ? F.formCtxOf(ctx) : null); /* s32z: a career weekend rolls with its seed here, so the driven sessions get the same form walk as the sims (before, this rolled without it) */
    /* s30m: a weekend he comes back to keeps its weather and its pace swings (saved with c.wk), so a reload doesn't re-roll the rain */
    if (wk && window.F1D_WKS) { if (wk.wkp && wk.wkp.id === def.id) window.F1D_WKS.wkPut(wk.wkp); if (wk.wx && wk.wx.id === def.id && wk.wx.forced === (S.weather || 'auto')) window.F1D_WKS.wxPut(wk.wx); }
    /* s31d4: a save from before the weather was stored (or one whose weather wasn't rolled yet): roll it once now and store it, so the next reload brings back the same weather */
    if (wk && window.F1D_WKS && window.F1D_WKS.wxFor && !(wk.wx && wk.wx.id === def.id && wk.wx.forced === (S.weather || 'auto'))) { try { const C = CHG(), c2 = C ? C.get() : null;
      if (c2 && !c2.over && c2.wk && c2.wk.i === c2.i && c2.races && c2.races[c2.i] === def.id) { c2.wk.wx = window.F1D_WKS.wxFor(def); C.set(c2); } } catch (e) { console.warn('weekend weather save', e); } }
    this.run();
  },
  /* s30m: what the CONTINUE line says for a season in the middle of a weekend: 'Q2', 'SQ1', 'FP2', 'SPRINT', 'RACE' (null = no weekend under way) */
  resumeLabel(c) { const wk = c && !c.over && c.wk && c.wk.i === c.i ? c.wk : null; if (!wk) return null; let st = wk.stage;
    if (!st && wk.grid) st = 'race'; else if (!st && wk.sqGrid) st = 'sprint'; if (st === 'q' && wk.grid) st = 'race'; else if (st === 'sq' && wk.sqGrid) st = 'sprint'; if (wk.sprintDone && st === 'sprint') st = 'q';
    if (st === 'q' || st === 'sq') { const r = wk.qs && !!wk.qs.sq === (st === 'sq') && wk.qs.round >= 2 && wk.qs.round <= 3 ? wk.qs.round : 1; return (st === 'sq' ? 'SQ' : 'Q') + r; }
    return { fp1: 'FP1', fp2: 'FP2', fp3: 'FP3', sprint: 'SPRINT', race: 'RACE' }[st] || null; },
  resumeTrack(c) { const def = c && c.races ? F.trackById(c.races[c.i]) : null; return def ? (def.cat === 'mine' ? def.name : def.country || def.name || '') : ''; },
  stage() { const w = this.w; return w ? w.list[w.k] : null; },
  save() { const w = this.w; if (!w || !w.ctx || !CHG()) return; const C = CHG(), c = C.get(); if (!c || c.over || c.i + 1 !== w.ctx.round) return;
    const K = window.F1D_WKS; /* s30m: + the weather / pace swings and the practice reference lap; a new stage has no knockout state yet */
    c.wk = Object.assign(c.wk && c.wk.i === c.i ? c.wk : { i: c.i }, { stage: this.stage(), sqGrid: w.sqGrid || null, grid: w.grid || null, ty: window.TS && w.ty ? window.TS.pack(w.ty) : null, qs: null }, K ? { wx: (K.wxFor ? K.wxFor(w.def) : K.wxSnap()) || (c.wk && c.wk.i === c.i ? c.wk.wx : null) || null /* s31d4: never lose the stored weather */, wkp: K.wkSnap() } : {}, w.ref ? { ref: w.ref } : {}); C.set(c); C.homeButton(); },
  next() { const w = this.w; if (!w) return; w.k++; if (w.k >= w.list.length) { this.w = null; return; } this.save(); this.run(); },
  run() { const w = this.w; if (!w) return; const st = this.stage(), def = w.def, ctx = w.ctx;
    /* s30m: the first session of a championship / career weekend is saved as it starts, so the CONTINUE line can name it (later stages are saved by next()) */
    try { const C = CHG(), c = ctx && C ? C.get() : null; if (c && !c.over && c.i + 1 === ctx.round && !(c.wk && c.wk.i === c.i)) this.save(); } catch (e) { console.warn('weekend save', e); }
    ['#pauseMenu'].forEach(s => { const e = $(s); if (e) e.classList.remove('on', 'res', 'champ'); }); const so = $('#standOv'); if (so) so.classList.remove('on'); this.hidePF();
    if (/^fp/.test(st)) { const n = +st[2]; if (w.skipFP) { this.simFP(n); this.next(); return; }
      F.Game.start(def, { session: 'quali', q: 1, fp: n, sessKey: st, champ: ctx, qField: w.field, qCarry: {}, ts: w.ty }); if (!w.ref) w.ref = F.Game.refLap; return; }
    const qs = (st === 'sq' || st === 'q') && w.qs ? w.qs : null; w.qs = null; /* s30m: the qualifying part he left, once */
    if (st === 'sq') { QG().weekend(def, ctx, { sprint: true, keepWx: true, ts: w.ty, qs }); return; }
    if (st === 'q') { QG().weekend(def, ctx, { keepWx: true, ts: w.ty, qs }); return; }
    if (st === 'sprint') { F.Game.start(def, { session: 'race', sprint: true, sessKey: 'spr', grid: w.sqGrid || undefined, champ: ctx, ts: w.ty }); return; }
    if (st === 'race') {
      // A save from the qualifying results screen can have a raw grid before AFTER QUALI ran.
      const C = window.Career;
      if (w.grid && ctx && ctx.career && C && C.applyGridPenalties) w.grid = C.applyGridPenalties(w.grid, ctx, true);
      F.Game.start(def, { session: 'race', sessKey: 'race', grid: w.grid || undefined, champ: ctx, ts: w.ty }); return;
    }
  },
  // ---------- free practice ----------
  refLap() { const w = this.w; return (w && w.ref) || F.Game.refLap || (w ? w.def.len / 56 : 90); },
  simTime(f, n) { const ref = this.refLap(); return ref * (1 + F.paceGap(f.code, f.team, this.w.def, true) * (F.gapK ? F.gapK(ref) : 1)) * (1.006 - 0.002 * (n - 1)) * (1 + (Math.random() - 0.35) * 0.009); },
  simFP(n) { const w = this.w; const rows = w.field.map(f => ({ f, t: f.player ? null : this.simTime(f, n), laps: f.player ? 0 : 8 + Math.floor(Math.random() * 14) })); rows.sort((a, b) => (a.t == null) - (b.t == null) || a.t - b.t); w.fp[n] = { rows, sim: true }; if (window.TS && w.ty) window.TS.fpDone(w.ty, n, null); /* s28c: the team runs its practice sets and hands two back */ return rows; },
  fpRows(G) { const w = this.w, keyOf = c => c === G.player ? 'ME' : c.code; return G.qOrder().map(c => ({ f: w.field.find(f => f.key === keyOf(c)), t: c.qBest != null ? c.qBest / 1000 : null, laps: c.qLaps || 0 })).filter(r => r.f); },
  fpEnd(G) { const w = this.w; if (!w || !G.q) return; const n = G.q.fp; w.fp[n] = { rows: this.fpRows(G) }; if (window.TS && w.ty) window.TS.fpDone(w.ty, n, G); if (!w.ref) w.ref = G.refLap; this.fpPanel(G, n); },
  fpSkip(G) { const w = this.w; if (!w || !G.q) return; const n = G.q.fp; if (G.q) { G.q.on = false; G.q.ended = true; } G.qPanel(false); G.paused = true; $('#qbox').classList.remove('on');
    const rows = this.fpRows(G).map(r => r.t != null || r.f.player ? r : { f: r.f, t: this.simTime(r.f, n), laps: r.laps + 6 + Math.floor(Math.random() * 8) }); rows.sort((a, b) => (a.t == null) - (b.t == null) || a.t - b.t); w.fp[n] = { rows }; if (window.TS && w.ty) window.TS.fpDone(w.ty, n, G); this.fpPanel(G, n); },
  fpTable(rows) { const lead = rows[0] && rows[0].t; return '<table class="res">' + rows.map((r, k) => `<tr class="${r.f.player ? 'me' : ''}"><td>${k + 1}</td><td><i style="background:${F.teamById(r.f.team).c1}"></i>${F.flagImg(r.f.player ? F.playerNat() : F.keyNat(r.f.key))} ${esc(r.f.name)}</td><td>${r.t ? (k === 0 ? fmt(r.t * 1000) : '+' + (r.t - lead).toFixed(3)) : 'NO TIME'}</td><td>${r.laps ? r.laps + ' laps' : ''}</td></tr>`).join('') + '</table>'; },
  fpPanel(G, n) { const w = this.w, rows = w.fp[n].rows, pi = rows.findIndex(r => r.f.player), me = rows[pi], nx = w.list[w.k + 1];
    if (G) G.paused = true; $('#qbox').classList.remove('on');
    $('#pTitle').textContent = `FP${n} · ${me && me.t ? 'P' + (pi + 1) + ' · ' + fmt(me.t * 1000) : 'NO TIME'}`;
    const isFP = nx && /^fp/.test(nx);
    const RES = w.ctx && w.ctx.career && window.Career && window.Career.reserveOn ? window.Career.reserveOn() : null; /* s33i: the reserve driver only has the car for FP1 */
    const btns = RES ? `<button class="btn primary" id="wkNext">HAND THE CAR BACK ›</button>` : isFP ? `<button class="btn primary" id="wkNext">START ${NAME[nx]} ›</button><button class="btn" id="wkSkip1">SKIP ${NAME[nx]} ⏭</button><button class="btn" id="wkSkipAll">SKIP ALL PRACTICE ⏭</button>` : `<button class="btn primary" id="wkNext">${nx ? NAME[nx] : 'MENU'} ›</button>`;
    $('#pBody').innerHTML = `<div class="pbtns" style="margin:0 0 6px">${btns}</div><div style="margin-bottom:4px">FREE PRACTICE ${n} · ${F.trackFlagHTML(w.def)} ${esc(w.def.name || '')} · classification by best lap${RES ? ' · RESERVE DRIVER: the race drivers take over from here' : ''}</div>` + (window.TS && w.ty ? window.TS.retHTML(w.ty, 'FP' + n) : '') + this.fpTable(rows);
    $('#pResume').style.display = 'none'; $('#pauseMenu').classList.add('on', 'res');
    const go = () => { $('#pauseMenu').classList.remove('on', 'res'); this.next(); };
    $('#wkNext').onclick = RES ? () => { $('#pauseMenu').classList.remove('on', 'res'); try { window.Career.reserveDone(); } catch (e) { console.warn('reserve', e); } } : go;
    const s1 = $('#wkSkip1'); if (s1) s1.onclick = () => { w.k++; this.simFP(+nx[2]); this.fpPanel(G, +nx[2]); };
    const sa = $('#wkSkipAll'); if (sa) sa.onclick = () => { w.skipFP = true; while (/^fp/.test(w.list[w.k + 1] || '')) { w.k++; this.simFP(+w.list[w.k][2]); } go(); };
  },
  // ---------- qualifying / sprint qualifying done ----------
  afterQuali(grid, isSq, qw) { const w = this.w; if (!w || (qw && qw.def !== w.def)) return false;
    const st = this.stage(); if (isSq && st !== 'sq' || !isSq && st !== 'q') return false;
    if (isSq) w.sqGrid = grid; else { const C = window.Career; w.grid = C && C.applyGridPenalties && w.ctx && w.ctx.career ? C.applyGridPenalties(grid, w.ctx) : grid; } this.next(); return true; },
  skipSprint() { const w = this.w; if (!w) return; $('#poleOv').classList.remove('on'); if (this.stage() === 'sq') { w.sqGrid = QG().grid(); w.k++; }
    // simulated sprint: the SQ order, shuffled a little by pace and luck, no DNFs
    const gr0 = QG().gridRows ? QG().gridRows() : [], order = gr0.map(r => r.f), plK = new Set(gr0.filter(r => r.pl).map(r => r.f)), ref = this.refLap(); /* s29j: a pit-lane starter starts behind the whole field */
    const est = order.map((f, k) => ({ f, t: k * 0.9 + (plK.has(f) ? 5 : 0) + (F.paceGap(f.player ? F.teamById(S.team).codes[S.driver] : f.code, f.team, w.def, false) || 0) * ref * F.sprintLaps(F.lapsFor(w.ctx ? w.ctx.laps : S.laps, w.def)) * 2 + (Math.random() - 0.5) * 2.2 }));
    est.sort((a, b) => a.t - b.t);
    const rows = est.map((e, k) => ({ key: e.f.player ? null : e.f.code, me: !!e.f.player, name: e.f.player ? playerName() : e.f.name, team: e.f.team, dnf: false, pos: k + 1, grid: order.indexOf(e.f) + 1 || null })); /* s30j: + the sprint grid */
    if (window.TS && w.ty) window.TS.sprintDone(w.ty, null, F.sprintLaps(F.lapsFor(w.ctx ? w.ctx.laps : S.laps, w.def))); this.storeSprint(rows, true); this.sprintSimPanel(rows); }, /* s29a: a simulated sprint is marked sim (no sprint trophy for the wall) */
  // ---------- the sprint ----------
  sprintDone(rows, G) { if (window.TS && this.w && this.w.ty && G && !G.mp) try { window.TS.sprintDone(this.w.ty, G); } catch (e) {} /* s28c: the most-used sprint set goes back */ const res = rows.map((r, k) => ({ key: r.c.isAI ? r.c.code : null, me: !r.c.isAI, code: r.c.code, name: r.c.driver, team: r.c.team.id, pos: r.dnf ? null : k + 1, dnf: !!r.dnf, grid: r.c.gridPos || null, pl: r.c.plS ? 1 : 0 })); this.storeSprint(res, false, G); }, /* s30j: + each car's sprint grid slot, and wet */
  storeSprint(res, sim, G) { const w = this.w; const P = F.SPRINT_PTS;
    const C = CHG(), c = w && w.ctx && C ? C.get() : null; const myKey = c ? (c.me ? 'ME' : F.teamById(c.team).codes[c.driver]) : 'ME';
    const out = res.map((r, k) => Object.assign({ key: r.me ? myKey : r.key || r.code, name: r.name, team: r.team, pos: r.dnf ? null : (r.pos || k + 1), pts: !r.dnf && (r.pos || k + 1) <= 8 ? P[(r.pos || k + 1) - 1] : 0, dnf: !!r.dnf }, r.grid ? { grid: r.grid } : {}, r.pl ? { pl: 1 } : {}));
    this.lastSprint = out; if (w) w.sprintRes = out;
    /* s31c: this round's sprint is counted once: the guard is the saved result itself (c.sprintRes has this round), not only the c.wk flag, so a weekend whose flag
       says done but holds no result for the round (a save written halfway) still stores the sprint he just drove */
    if (!w || !c || c.over || c.i + 1 !== w.ctx.round || (Array.isArray(c.sprintRes) && c.sprintRes.some(s => s && s.round === c.i + 1))) return;
    c.prevS = { pts: Object.assign({}, c.pts), tpts: Object.assign({}, c.tpts) };
    out.forEach(r => { c.pts[r.key] = (c.pts[r.key] || 0) + r.pts; c.tpts[r.team] = (c.tpts[r.team] || 0) + r.pts; });
    c.names = c.names || {}; out.forEach(r => { if (!c.names[r.key]) c.names[r.key] = { name: r.name, team: r.team }; });
    c.sprintRes = c.sprintRes || []; c.sprintRes.push(Object.assign({ track: w.def.id, round: c.i + 1, res: out, sprint: true, ts: Date.now() }, sim ? { sim: 1 } : {}, G && G.wetRace ? { wet: 1 } : {}));
    let tyP = null; try { tyP = window.TS && w.ty ? window.TS.pack(w.ty) : null; } catch (e) { console.warn('sprint tyres', e); } /* s31c: a tyre-set snapshot that can't be packed never costs him the sprint result */
    c.wk = Object.assign(c.wk && c.wk.i === c.i ? c.wk : { i: c.i }, { sprintDone: true, stage: w.list[w.k + 1] || 'race', sqGrid: w.sqGrid || null, ty: tyP }); C.set(c);
    if (c.career && C.KEY !== 'champ' && window.Career && window.Career.paid) try { window.Career.paid(); } catch (e) { console.warn('career sprint', e); } /* s30j: a career sprint counts in the career the moment it is saved (inbox, rep, target, rating) */
  },
  pointsHTML() { const w = this.w || {}, L = this.lastSprint; if (!L) return ''; return '<div style="margin:6px 0 2px;font-weight:700"><span class="sprtag">SPRINT</span> POINTS · 8-7-6-5-4-3-2-1</div><table class="res">' + L.filter(r => r.pts > 0).map(r => `<tr class="${r.key === 'ME' || (CHG() && w.ctx && CHG().get() && CHG().isMine(CHG().get(), r.key)) ? 'me' : ''}"><td>P${r.pos}</td><td><i style="background:${F.teamById(r.team).c1}"></i>${esc(r.name)}</td><td></td><td><b>+${r.pts}</b></td></tr>`).join('') + '</table>'; },
  afterSprintHTML(G, rows) { if (G && G.mp) return { top: '', bottom: this.pointsHTML() }; const w = this.w, nx = w && w.list[w.k + 1];
    const top = `<div class="pbtns"><button class="btn primary" id="wkNext">${nx ? 'NEXT: ' + NAME[nx] + ' ›' : 'MENU'}</button>${w && w.ctx ? '<button class="btn" id="wkStand">STANDINGS</button>' : ''}</div>`;
    return { top, bottom: this.pointsHTML() }; },
  bindAfterSprint(G) { if (G && G.mp) return; const w = this.w; const n = $('#wkNext'); if (n) n.onclick = () => { $('#pauseMenu').classList.remove('on', 'res', 'champ'); if (w && w.list[w.k + 1]) this.next(); else { this.w = null; F.Game.stop(); F.renderHome(); F.show('home'); } };
    const s = $('#wkStand'); if (s) s.onclick = () => CHG().showStandings({ after: true, sprint: true, onResult: () => { $('#pauseMenu').classList.add('on'); }, onNext: () => this.next() }); },
  sprintSimPanel(rows) { const w = this.w, nx = w.list[w.k + 1]; F.show('race');
    $('#pTitle').textContent = 'SPRINT · SIMULATED';
    $('#pBody').innerHTML = `<div class="pbtns" style="margin:0 0 6px"><button class="btn primary" id="wkNext">${nx ? 'NEXT: ' + NAME[nx] + ' ›' : 'MENU'}</button>${w.ctx ? '<button class="btn" id="wkStand">STANDINGS</button>' : ''}</div><div class="rtitle">${F.trackFlagHTML(w.def)} ${esc(w.def.name || '')} · <span class="sprtag">SPRINT</span> RESULT (simulated)</div><table class="res">` + rows.map((r, k) => `<tr class="${r.me ? 'me' : ''}"><td>${k + 1}</td><td><i style="background:${F.teamById(r.team).c1}"></i>${esc(r.name)}</td><td></td><td>${k < 8 ? '+' + F.SPRINT_PTS[k] : ''}</td></tr>`).join('') + '</table>';
    $('#pResume').style.display = 'none'; $('#pauseMenu').classList.add('on', 'res');
    this.bindAfterSprint(null); },
  // ---------- parc fermé: the sprint has no podium ceremony (no trophies, no anthem) — the top three park in parc fermé ----------
  hidePF() { const e = $('#wkPF'); if (e) e.classList.remove('on'); },
  parcFerme(G, info, done) { let el = $('#wkPF'); if (!el) { el = document.createElement('div'); el.id = 'wkPF'; document.body.appendChild(el); }
    const t = info.top || [], order = [1, 0, 2];
    el.innerHTML = `<div class="pfbox"><div class="pfh"><span class="sprtag">SPRINT</span> ${esc(info.title || '')}</div><div class="pfs">TOP 3 · PARC FERMÉ</div>
      <div class="pfrow">${order.map(k => t[k] ? `<div class="pfc p${k + 1}${t[k].isMe ? ' me' : ''}" style="border-color:${t[k].team.c1}"><span class="pftro">🏆</span><b>P${k + 1}</b><div class="pfn">${F.flagImg(t[k].nat || '')} ${esc(t[k].name || '')}</div><small>${esc(t[k].team.name || '')}</small><em>${esc(t[k].gap || '')}</em><i>+${F.SPRINT_PTS[k]} pts</i></div>` : '').join('')}</div>
      <div class="pfnote">No podium ceremony after a sprint: the top three are weighed and interviewed in parc fermé.${info.youPos ? ' You finished P' + info.youPos + (info.youPos <= 8 ? ' · +' + F.SPRINT_PTS[info.youPos - 1] + ' pts' : '') + '.' : ''}</div>
      <button class="btn primary" id="pfGo">CONTINUE ›</button></div>`;
    el.classList.add('on'); if (G) G.paused = true;
    const go = () => { clearTimeout(this.pfT); el.classList.remove('on'); done && done(); };
    $('#pfGo').onclick = go; clearTimeout(this.pfT); this.pfT = setTimeout(() => { if (el.classList.contains('on')) go(); }, 14000);
  },
};
})();
