/* F1 Drive s30h: the TROPHY ROOM, a complete makeover (Nov 7: "Remodel the whole trophy room I don't like it divided by season make it beautiful completely makeover").
   One premium trophy hall instead of the s28x season aisles. The room is a long, dark museum gallery that scrolls sideways with the phone's own
   native momentum scrolling (no 3D walk, so it never lags), and it opens on the centre bay:
     CHAMPIONSHIP PODIUMS (season P2 / P3) | CONSTRUCTORS' CHAMPIONS | ★ WORLD CHAMPIONS (centre, biggest, most lit) | GRAND PRIX WINS | GRAND PRIX PODIUMS | SPRINT TROPHIES
   Grouped by trophy TYPE, never by season; the newest trophies stand nearest the centre. Each trophy is the real 3D model (trophies.js),
   photographed once in a little studio (one WebGL renderer, transparent PNG, cached for the session) and shown on a glass-cased plinth or an
   illuminated wall cabinet with a warm spotlight, a light pool and a reflection in the polished floor, with a small plaque (name, year, place,
   team colour). Tap one = it comes out big: the live 3D model turns under a spotlight (drag to turn it), with its details; ‹ › step through.
   Header: TITLES (drivers' titles in the room) + WINS / PODIUMS / POLES (the Stats screen's own numbers, F1Archive.stats()) + the trophy count.
   What goes in the room is unchanged (titles(), entries(), sprints() are the s28f / s28r / s29a rules, copied verbatim): championship and
   career titles P1-P3 + constructors' titles, championship / career race podiums (quick races don't), sprint podiums (the belt buckle).
   Nothing is written to any save. A slot not won yet shows the trophy's silhouette: "WIN IT TO FILL THIS SPOT". */
import * as THREE from './three.module.min.js?v=s31d7';
import { makeTrophy, trophyInfo, makeSprintTrophy, trophySig, sprintNo, SPRINT_DESIGNS } from './trophies.js?v=s31d7'; /* s31d: + sprintNo / SPRINT_DESIGNS (six sprint designs) */ /* s29d: + trophySig (his own track's trophy design) */
const F = window.F1D, $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LSG = (k, d) => { try { return F.LS.get(k, d); } catch (e) { return d; } };
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const MEDAL = ['#ffd24a', '#dfe4ee', '#e0a065'];

/* ---------- what counts (s28f / s28r / s29a rules, unchanged) ---------- */
function teamOf(id) { try { return F.teamById(id) || null; } catch (e) { return null; } }
function numOfCode(code) { try { const d = window.F1DB && window.F1DB.BY && window.F1DB.BY[code]; return d && d.num ? d.num : null; } catch (e) { return null; } }
export function titles() {
  const out = [], CH = window.Champ, A = window.F1Archive, H = A && A.hist ? A.hist() : [];
  /* championship mode: filed seasons + the one in f1d_champ (finished, or with the title already clinched) */
  if (CH && CH.rankD) {
    const S = (A && A.seasons ? A.seasons() : []).slice(), cur = LSG('champ', null);
    if (cur && cur.results && cur.results.length && !S.some(s => s.cid && s.cid === cur.cid)) S.push(cur);
    S.forEach((c, n) => { try {
      if (!c || !c.names || !c.results || !c.results.length) return;
      const nr = c.results.length, D = CH.rankD(c, c.pts || {}, nr), my = D.findIndex(r => CH.isMine(c, r.k)); if (my < 0) return;
      const live = !c.over, clinched = live && my === 0 && c.cel && c.cel.w; if (live && !clinched) return;
      const tm = teamOf(c.team) || {}, key = D[my].k, mine = H.filter(h => h && h.champ && h.champ.cid && h.champ.cid === c.cid);
      const end = c.ended || (mine.length ? Math.max(...mine.map(h => h.ts || 0)) : 0) || (c.cel && c.cel.w) || null;
      const base = { mode: 'champ', year: end ? new Date(end).getFullYear() : null, ts: end || 0, n: n + 1, team: c.team, teamName: tm.name || c.team, c1: tm.c1 || '#ffd400',
        name: c.me ? c.me.name : (tm.drivers || [])[c.driver] || key, num: c.me ? c.me.num || null : numOfCode(key), pts: D[my].p, wins: D[my].w,
        podiums: c.results.filter(r => { const x = (r.res || []).find(q => q.key === key); return x && x.pos && x.pos <= 3; }).length,
        poles: mine.length ? mine.filter(h => h.poleMe).length : null, polesPart: !!(c.pre21c || mine.length < nr), races: nr, of: (c.races || []).length, live: !!clinched,
        champion: my ? D[0].n.name : '', cid: c.cid };
      if (my <= 2 && (c.over || clinched)) out.push(Object.assign({ kind: 'driver', k: my }, base));
      const T = CH.rankT(c, c.tpts || {}); if (c.over && T[0] && T[0].t === c.team) out.push(Object.assign({ kind: 'constructor', k: 0, tpts: T[0].p }, base));
    } catch (e) { console.warn('trophy season', e); } });
  }
  /* career: every finished season (f1d_career.hist), plus a season in progress whose title is already clinched */
  const K = LSG('career', null), cs = LSG('career_season', null);
  if (K && Array.isArray(K.hist)) K.hist.forEach((h, n) => { try {
    const tm = teamOf(h.team) || (K.extra && h.team === K.extra.id ? K.extra : {}) || {};
    const same = cs && cs.over && cs.year === h.year && CH ? cs : null, key = same ? CH.myKey(same) : null;
    const pod = h.pod != null ? h.pod : same ? same.results.filter(r => { const x = (r.res || []).find(q => q.key === key); return x && x.pos && x.pos <= 3; }).length : null;
    const base = { mode: 'career', career: K.mode, year: h.year, ts: h.year, n: n + 1, team: h.team, teamName: h.teamName || tm.name || h.team, c1: tm.c1 || '#ffd400', name: (K.me && K.me.name) || '', num: h.num || (K.me && K.me.num) || null,
      pts: h.pts, wins: h.wins, podiums: pod, poles: h.poles != null ? h.poles : null, races: h.races || null, of: h.races || null, champion: h.pos === 1 ? '' : h.champ, tpts: h.tpts };
    if (h.pos >= 1 && h.pos <= 3) out.push(Object.assign({ kind: 'driver', k: h.pos - 1 }, base));
    if (h.tpos === 1) out.push(Object.assign({ kind: 'constructor', k: 0 }, base));
  } catch (e) { console.warn('trophy career', e); } });
  if (K && cs && !cs.over && cs.cel && cs.cel.w && CH && cs.names) { try { const D = CH.rankD(cs, cs.pts || {}, cs.results.length), my = D.findIndex(r => CH.isMine(cs, r.k)), key = D[my] && D[my].k;
    if (my === 0) { const tm = teamOf(cs.team) || (K.extra && cs.team === K.extra.id ? K.extra : {}) || {};
      out.push({ kind: 'driver', k: 0, mode: 'career', career: K.mode, year: cs.year, ts: cs.year, n: (K.hist || []).length + 1, team: cs.team, teamName: tm.name || cs.team, c1: tm.c1 || '#ffd400', name: cs.me ? cs.me.name : (K.me && K.me.name) || '', num: cs.me ? cs.me.num : null,
        pts: D[0].p, wins: D[0].w, podiums: cs.results.filter(r => { const x = (r.res || []).find(q => q.key === key); return x && x.pos && x.pos <= 3; }).length, poles: null, races: cs.results.length, of: (cs.races || []).length, live: true, champion: '' }); } } catch (e) {} }
  /* oldest first: championship seasons by date, career seasons by year after them within the same year */
  return out.sort((a, b) => (a.year || 0) - (b.year || 0) || (a.mode === b.mode ? (a.mode === 'career' ? a.n - b.n : (a.ts - b.ts)) : a.mode === 'champ' ? -1 : 1) || (a.kind === 'driver' ? -1 : 1));
}
export function entries() { /* race podiums: only rounds of a championship or career season */
  const A = window.F1Archive; if (!A || !A.allRaces) return [];
  return A.allRaces().filter(r => r && r.champ && !r.dnf && r.pos >= 1 && r.pos <= 3 && (!A.srOf || A.srOf(r).w)).slice().reverse(); /* s28r: only a podium that counts under the s28r stats rules (his own track under 3 km / 10 turns doesn't) */
}


/* s29a (the player 12:58 AM Nov 1: "make a separate wall be the trophy room with all sprint wins"): the SPRINT WALL. Every sprint trophy he earned
   (P1 = the big row, P2 / P3 = a smaller row below), recounted read-only from the saved sprint results of his championships (f1d_seasons, the
   running f1d_champ) and the running career season (f1d_career_season; finished career seasons keep only a summary, no sprint results).
   Counts under the s28q/s28r stats rules like a race podium: a championship sprint, his own driven result (simulated sprints don't count),
   and on his own tracks only a ≥3.0 km / ≥10-turn track with a sprint of ≥5 laps. Nothing is written; sprint trophies stay out of the GP aisles
   and out of the LED wall's titles / wins / podiums (they have their own line). */
export function sprints() {
  const A = window.F1Archive, out = [], seen = new Set(), now = Date.now();
  const myKey = c => { try { return c.me ? 'ME' : F.teamById(c.team).codes[c.driver]; } catch (e) { return 'ME'; } };
  /* s31c: his seat's code as the season saved it. A season with its own grid (c.gridCfg: the grid editor's seats, a career team) stores his sprint row under
     that grid's code for his seat, while this room is drawn on the real grid, so the code the real grid gives the seat can be another driver's: his trophy was
     in the save but not on the wall. His keys = the season grid's code first, then the code the seat has now (same as before when there is no own grid). */
  const myKeys = c => { if (c.me) return ['ME']; const L = []; try { const g = c.gridCfg, e = g && g.extra; let k = null;
      if (e && (e.id || 'own') === c.team) k = (e.codes || [])[c.driver]; else if (g && g.seats && g.seats[c.team]) { const s = g.seats[c.team][c.driver]; if (s && (!window.F1DB || window.F1DB.get(s))) k = s; }
      if (k) L.push(k); } catch (e) { } const k2 = myKey(c); if (k2 && !L.includes(k2)) L.push(k2); return L; };
  const one = (c, kind) => { if (!c || !Array.isArray(c.sprintRes) || !c.sprintRes.length) return; const mks = myKeys(c);
    c.sprintRes.forEach(s => { if (!s || s.sim || !Array.isArray(s.res)) return; let me = null; for (const mk of mks) { me = s.res.find(r => r && r.key === mk); if (me) break; } if (!me || me.dnf || !(me.pos >= 1 && me.pos <= 3)) return;
      const id = (c.cid || kind + (c.t0 || c.year || '')) + '|' + s.round + '|' + s.track; if (seen.has(id)) return; seen.add(id);
      const def = (c.defs && c.defs[s.track]) || F.trackById(s.track) || null;
      if (def && def.cat === 'mine') { let L = null; try { L = F.sprintLaps ? F.sprintLaps(F.lapsFor(c.laps, def)) : null; } catch (e) { L = null; }
        let q = null; try { q = A && A.srOf ? A.srOf({ champ: { cid: c.cid || null, round: s.round }, track: s.track, cat: 'mine', laps: L }) : null; } catch (e) { q = null; } if (!q || !q.w) return; }
      let nat = ''; try { nat = def && window.F1Flags && window.F1Flags.trackNat ? window.F1Flags.trackNat(def) : ''; } catch (e) { nat = ''; }
      let gp = ''; try { gp = nat && window.F1Flags && window.F1Flags.name ? window.F1Flags.name(nat) + ' Grand Prix' : ''; } catch (e) { gp = ''; } if (!gp) gp = def ? (F.trackTitle ? F.trackTitle(def) : def.name || s.track) : s.track;
      const year = new Date(c.ended || c.t0 || now).getFullYear();
      let n = 1; try { n = sprintNo(c, s.round, s.track); } catch (e) { n = 1; } /* s31d: the Nth sprint of that season = trophy design N (derived, nothing stored) */
      out.push({ pos: me.pos, gp, nat, n, track: s.track, round: s.round, of: (c.races || []).length, year: c.year || year, kind, pts: me.pts || 0, team: me.team || c.team, live: !c.over && !c.ended }); }); };
  try { (A && A.seasons ? A.seasons() : []).forEach(c => one(c, 'champ')); } catch (e) { }
  try { one(LSG('champ', null), 'champ'); } catch (e) { }
  try { one(LSG('career_season', null), 'career'); } catch (e) { }
  /* s30j: a finished career season keeps its sprint podiums in f1d_career hist[].spr (career.js seasonEnd), so its buckles stay on the wall */
  try { const K = LSG('career', null); ((K && K.hist) || []).forEach(h => (Array.isArray(h.spr) ? h.spr : []).forEach(x => { if (!x || !(x.p >= 1 && x.p <= 3)) return;
    const id = 'career' + (h.t0 || h.year || '') + '|' + x.r + '|' + x.t; if (seen.has(id)) return; seen.add(id); const def = F.trackById(x.t) || null;
    let nat = ''; try { nat = def && window.F1Flags && window.F1Flags.trackNat ? window.F1Flags.trackNat(def) : ''; } catch (e) { nat = ''; }
    let gp = ''; try { gp = nat && window.F1Flags && window.F1Flags.name ? window.F1Flags.name(nat) + ' Grand Prix' : ''; } catch (e) { gp = ''; } if (!gp) gp = def ? (F.trackTitle ? F.trackTitle(def) : def.name || x.t) : x.t;
    let n = 1; try { n = sprintNo(null, x.r, x.t); } catch (e) { n = 1; } /* s31d: the summary keeps no calendar: the real sprint weekend of that track / round */
    out.push({ pos: x.p, gp, nat, n, track: x.t, round: x.r, of: h.races || 24, year: h.year, kind: 'career', pts: x.pts || 0, team: x.tm || h.team, live: false }); })); } catch (e) { }
  return out;
}


function seasonsOf(P, T) {
  const A = window.F1Archive, S = (A && A.seasons ? A.seasons() : []).slice(), cur = LSG('champ', null), K = LSG('career', null), cs = LSG('career_season', null), now = new Date().getFullYear();
  if (cur && cur.cid && !S.some(s => s && s.cid === cur.cid)) S.push(cur);
  const cIdx = new Map(); S.forEach((c, n) => { if (c && c.cid) cIdx.set(c.cid, { c, n: n + 1 }); });
  const map = new Map(), sec = (key, mk) => { let s = map.get(key); if (!s) { s = Object.assign({ key, items: [], t: Infinity, tMax: 0 }, mk()); map.set(key, s); } return s; };
  const careerRows = [];
  P.forEach(e => { const cid = e.champ && e.champ.cid;
    if (cid) { const ci = cIdx.get(cid); const s = sec('c:' + cid, () => ({ kind: 'champ', c: ci ? ci.c : null, n: ci ? ci.n : null, cid })); s.items.push(e); }
    else careerRows.push(e); });
  /* career rows carry no season id: the running season = rows since its start (t0); older ones split where the round number starts again */
  careerRows.sort((a, b) => (a.ts || 0) - (b.ts || 0)); let seg = 0, last = 1e9; const segs = [];
  careerRows.forEach(e => { if (cs && !cs.over && cs.t0 && e.ts && e.ts >= cs.t0) { sec('k:cur', () => ({ kind: 'career', year: cs.year, cur: true })).items.push(e); return; }
    const r = e.champ.round || 0; if (r <= last && segs.length) seg++; last = r; const key = 'k:' + seg; if (!segs.includes(key)) segs.push(key); sec(key, () => ({ kind: 'career' })).items.push(e); });
  const hy = K && Array.isArray(K.hist) ? K.hist.map(h => h.year) : [];
  segs.forEach((key, i) => { const s = map.get(key), j = hy.length - segs.length + i; s.year = segs.length <= hy.length && j >= 0 ? hy[j] : null; });
  /* the seasons still running get their section even before a podium */
  if (cur && cur.cid && !cur.over && (cur.races || []).length) { const ci = cIdx.get(cur.cid); const s = sec('c:' + cur.cid, () => ({ kind: 'champ', c: cur, n: ci ? ci.n : null, cid: cur.cid })); s.cur = true; s.c = cur; }
  if (cs && !cs.over && (cs.races || []).length) { const s = sec('k:cur', () => ({ kind: 'career', year: cs.year, cur: true })); s.c = cs; }
  const out = [...map.values()];
  out.forEach(s => {
    s.items.sort((a, b) => ((a.champ && a.champ.round) || 0) - ((b.champ && b.champ.round) || 0) || (a.ts || 0) - (b.ts || 0));
    s.items.forEach(e => { if (e.ts) { s.t = Math.min(s.t, e.ts); s.tMax = Math.max(s.tMax, e.ts); } });
    if (s.kind === 'champ') { const c = s.c; if (!s.cur && c && !c.over && cur && c.cid === cur.cid) s.cur = true;
      const end = (c && c.ended) || s.tMax || null; s.year = end ? new Date(end).getFullYear() : now; s.label = 'CHAMPIONSHIP' + (s.n ? ' ' + s.n : ''); s.team = c && c.team;
      if (s.t === Infinity) s.t = s.cur ? Date.now() : (c && c.ended) || 0; }
    else { if (s.year == null) s.year = s.tMax ? new Date(s.tMax).getFullYear() : now; s.label = 'CAREER'; s.team = s.c ? s.c.team : null;
      if (s.t === Infinity) s.t = s.cur ? Date.now() : 0; }
    /* empty cases at the end of the season still running: one per round left, two at most */
    const c = s.c, left = s.cur && c ? Math.max(0, (c.races || []).length - (c.results || []).length) : 0; s.empty = Math.min(2, left);
    s.title = (T || []).filter(t => (t.mode === 'champ' && s.kind === 'champ' && t.cid && t.cid === s.cid) || (t.mode === 'career' && s.kind === 'career' && t.year === s.year && !s.cur === !t.live));
  });
  out.sort((a, b) => (a.cur ? 1 : 0) - (b.cur ? 1 : 0) || a.t - b.t);
  if (!out.length) out.push({ key: 'none', kind: 'none', items: [], year: now, label: 'YOUR FIRST SEASON', empty: 3, title: [], cur: false });
  return out.filter(s => s.items.length || s.empty);
}
function hallStats() { try { const A = window.F1Archive; return A && A.stats ? A.stats() : null; } catch (e) { console.warn('trophy stats', e); return null; } }
function myTeam() { try { const id = (F.state && F.state.team) || null, t = id && F.teamById(id); return t && t.c1 ? t : null; } catch (e) { return null; } }
function natOf(e) { if (e.nat) return e.nat; try { const d = F.trackById(e.track); return d && window.F1Flags ? window.F1Flags.trackNat(d) : ''; } catch (_) { return ''; } }
const gpName = e => String(e.tn || e.track || '').replace(/\s*\(.*\)\s*/g, ' ').trim();

/* ---------- the room ---------- */
const ADJ = { Italy: 'Italian', Spain: 'Spanish', 'Great Britain': 'British', 'United Kingdom': 'British', Britain: 'British', Japan: 'Japanese', Australia: 'Australian', China: 'Chinese', 'Saudi Arabia': 'Saudi Arabian', Canada: 'Canadian',
  Austria: 'Austrian', Belgium: 'Belgian', Hungary: 'Hungarian', Netherlands: 'Dutch', Mexico: 'Mexico City', Brazil: 'São Paulo', Germany: 'German', France: 'French', Portugal: 'Portuguese', Turkey: 'Turkish', Malaysia: 'Malaysian',
  'South Africa': 'South African', Argentina: 'Argentine', Russia: 'Russian', Israel: 'Tel Aviv', Korea: 'Korean', India: 'Indian', Sweden: 'Swedish', Switzerland: 'Swiss', Morocco: 'Moroccan', Europe: 'European' };
function gpTitle(e) { let d = null; try { d = F.trackById(e.track); } catch (_) {}
  if (d && d.cat === 'mine') { try { return (F.trackTitle ? F.trackTitle(d) : d.name) || gpName(e); } catch (_) { return gpName(e); } }
  if (d && d.country) return (ADJ[d.country] || d.country) + ' GP';
  const nat = natOf(e); let n = ''; try { n = nat && window.F1Flags && window.F1Flags.name ? window.F1Flags.name(nat) : ''; } catch (_) {}
  return n ? n + ' GP' : gpName(e); }
const shortGP = s => String(s || '').replace(/\s*Grand Prix$/i, ' GP');
const plaqueOf = e => { try { const f = trophyInfo(e.track); return f && f.plaque ? f.plaque : ''; } catch (_) { return ''; } }; /* s30l: TROPHY_INFO[id].plaque, e.g. "Grosser Preis von Deutschland · AVUS" */
const teamName = id => { const t = teamOf(id); return t ? t.name : ''; };
const teamC = id => { const t = teamOf(id); return t && t.c1 ? t.c1 : '#d9a640'; };
const yearOfTs = ts => ts ? new Date(ts).getFullYear() : '';
const SECS = [
  { id: 'spod', ico: '🥈', name: 'CHAMPIONSHIP PODIUMS', chip: 'SEASON P2-P3', ghost: { id: 'wdc', k: 1 }, gtx: 'Finish P2 or P3 in a season' },
  { id: 'cons', ico: '🏛️', name: "CONSTRUCTORS' CHAMPIONS", chip: 'CONSTRUCTORS', ghost: { id: 'wcc', k: 'c' }, gtx: "Win the constructors' title" },
  { id: 'champ', ico: '🏆', name: 'WORLD CHAMPIONS', chip: 'TITLES', ghost: { id: 'wdc', k: 0 }, gtx: 'Win a championship', hero: true },
  { id: 'win', ico: '🥇', name: 'GRAND PRIX WINS', chip: 'GP WINS', ghost: { id: 'it-1922', k: 0 }, gtx: 'Win a championship or career race' },
  { id: 'gpp', ico: '🍾', name: 'GRAND PRIX PODIUMS', chip: 'GP PODIUMS', ghost: { id: 'it-1922', k: 1 }, gtx: 'Finish P2 or P3 in a championship or career race' },
  { id: 'spr', ico: '⚡', name: 'SPRINT TROPHIES', chip: 'SPRINTS', ghost: { spr: 1 }, gtx: 'Finish top 3 in a championship sprint' }];
const LEFT = { spod: 1, cons: 1 }; /* the left wing: newest last (nearest the centre); the right wing: newest first */

function buildItems() {
  const T = titles(), P = entries(), S = sprints(), secMap = new Map();
  try { seasonsOf(P, T).forEach(s => s.items.forEach(e => secMap.set(e, s))); } catch (e) { console.warn('trophy seasons', e); }
  const by = {}; SECS.forEach(s => by[s.id] = []);
  T.forEach((it, j) => { const con = it.kind === 'constructor', k = con ? 0 : it.k, sec = con ? 'cons' : k === 0 ? 'champ' : 'spod';
    by[sec].push({ type: 'title', sec, it, k, ord: j, mid: con ? 'wcc' : 'wdc', mk: con ? 'c' : k, c1: it.c1,
      name: con ? "CONSTRUCTORS' TITLE" : ['WORLD CHAMPION', 'CHAMPIONSHIP P2', 'CHAMPIONSHIP P3'][k],
      sub: [it.year, it.teamName].filter(Boolean).join(' · '), tag: it.live ? 'CLINCHED' : it.mode === 'career' ? 'CAREER' : '' }); });
    P.forEach((e, j) => { const k = e.pos - 1, sec = k === 0 ? 'win' : 'gpp', s = secMap.get(e) || null;
    by[sec].push({ type: 'pod', sec, e, s, k, ord: (e.ts || 0) + j * 1e-3, mid: e.track, mk: k, c1: teamC(e.team), name: plaqueOf(e) || shortGP(gpTitle(e)), real: !!plaqueOf(e), /* s30l: the real Grand Prix name off the trophy */
      sub: [s && s.year ? s.year : yearOfTs(e.ts), ['WINNER', '2ND', '3RD'][k]].filter(Boolean).join(' · ') }); });
  S.forEach((it, j) => { const k = it.pos - 1;
    by.spr.push({ type: 'spr', sec: 'spr', it, k, ord: (it.year || 0) * 1000 + (it.round || 0) + j * 1e-3, gp: it.gp, c1: teamC(it.team), name: (it.track ? gpTitle({ track: it.track }) : shortGP(it.gp)).replace(/ GP$/, '') + ' Sprint',
      sub: [it.year, ['WINNER', '2ND', '3RD'][k]].filter(Boolean).join(' · ') }); });
  SECS.forEach(s => { const a = by[s.id]; if (s.id === 'champ' || LEFT[s.id]) a.sort((x, y) => x.ord - y.ord); /* titles + the left wing: oldest -> newest */
    else a.sort((x, y) => y.ord - x.ord); /* the right wing: newest first, nearest the centre */ });
  return { by, T, P, S };
}

/* ---------- the studio: ONE WebGL renderer photographs every trophy (transparent PNG) and shows the close-up ---------- */
let RS = null;
const models = new Map(), shots = new Map(), Q = [];
function studio() {
  if (RS === false) return null;
  if (RS) return RS;
  const cv = $('#trCanvas');
  let r;
  try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { console.warn('trophy room: WebGL unavailable; showing the hall without 3D previews', e); RS = false; return null; }
  r.outputColorSpace = THREE.SRGBColorSpace; r.setClearColor(0x000000, 0);
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(22, 1, 0.01, 50);
  sc.add(new THREE.HemisphereLight('#efe8dc', '#140e08', 0.5));
  const key = new THREE.DirectionalLight('#fff0d8', 1.75); key.position.set(1.4, 3.2, 2.4); sc.add(key);
  const rim = new THREE.DirectionalLight('#ffd49a', 1.5); rim.position.set(-2.2, 2.0, -2.6); sc.add(rim);
  const fill = new THREE.DirectionalLight('#cfd8ff', 0.35); fill.position.set(-2.4, 0.8, 2.0); sc.add(fill);
  const top = new THREE.PointLight('#ffe6c0', 6, 6, 1.6); top.position.set(0.2, 1.6, 0.6); sc.add(top);
  RS = { r, sc, cam, cv, top }; return RS;
}
function modelOf(d) { /* d = { id, k } | { spr: pos, gp } ; one built group per key, re-used (shots + close-up) */
  const key = d.spr ? 'spr|' + d.spr + '|' + (d.gp || '') + '|' + (d.n || 1) + '|' + (d.nat || '') : d.id + '|' + d.k + '|' + trophySig(d.id);
  let g = models.get(key); if (g) return g;
  g = d.spr ? makeSprintTrophy(d.spr, d.gp || '', { matte: true, n: d.n || 1, nat: d.nat || '' }) : makeTrophy(d.id, d.k);
  g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g); g.userData.box = b; models.set(key, g); return g; }
function frameCam(cam, g, asp, fit, el, lift) { const b = g.userData.box, sz = b.getSize(new THREE.Vector3()), ct = b.getCenter(new THREE.Vector3());
  const w = Math.max(sz.x, sz.z), fh = Math.max(sz.y, w / asp) * fit, t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), dist = fh / 2 / t + w / 2;
  const ty = lift == null ? ct.y : b.min.y + fh / 2 - fh * lift; cam.aspect = asp; cam.updateProjectionMatrix();
  cam.position.set(ct.x, ty + Math.sin(el) * dist, ct.z + Math.cos(el) * dist); cam.lookAt(ct.x, ty, ct.z); return sz; }
function shotKey(d, pw, ph) { return (d.spr ? 'spr|' + d.spr + '|' + (d.gp || '') + '|' + (d.n || 1) + '|' + (d.nat || '') : d.id + '|' + d.k + '|' + trophySig(d.id)) + '@' + pw + 'x' + ph; }
function shoot(job) { const S = studio(); if (!S) return Promise.resolve(''); const g = modelOf(job.d), { r, sc, cam } = S;
  r.setPixelRatio(1); r.setSize(job.pw, job.ph, false); cam.fov = 22;
  g.rotation.set(0, job.d.spr ? -0.18 : -0.42, 0); g.updateMatrixWorld(true); g.userData.box.setFromObject(g);
  frameCam(cam, g, job.pw / job.ph, job.d.spr ? 0.96 : 1.06, job.d.spr ? 0.06 : 0.13, 0.04); S.top.position.set(g.userData.box.max.x * 0.3, g.userData.box.max.y + 0.5, 0.8);
  sc.add(g); r.render(sc, cam); sc.remove(g);
  const c = document.createElement('canvas'); c.width = job.pw; c.height = job.ph; c.getContext('2d').drawImage(r.domElement, 0, 0);
  return new Promise(res => c.toBlob(b => res(b ? URL.createObjectURL(b) : c.toDataURL()), 'image/png')); }
let qRaf = 0, qBusy = false;
function pump() { qRaf = 0; if (!Q.length || (CU && CU.on) || qBusy) return; const t0 = performance.now();
  /* time-sliced: a few shots per frame (at least one), the visible ones first; the scroll itself never waits on this (native scrolling) */
  while (Q.length && performance.now() - t0 < 12) { const job = Q.shift(); if (shots.has(job.key)) { fill(job.key); continue; }
    let p; try { p = shoot(job); } catch (e) { console.warn('trophy shot', e); continue; }
    shots.set(job.key, p); p.then(u => { shots.set(job.key, u); fill(job.key); }); }
  if (Q.length) qRaf = requestAnimationFrame(pump); }
function fill(key) { const u = shots.get(key); if (typeof u !== 'string') return; document.querySelectorAll('#trRail img[data-k="' + CSS.escape(key) + '"]').forEach(im => { if (im.getAttribute('src') !== u) im.src = u; }); }
function want(d, w, h) { /* css size -> device pixels (capped at 3x) */ const pr = Math.min(window.devicePixelRatio || 1, 3), pw = Math.round(w * pr), ph = Math.round(h * pr), key = shotKey(d, pw, ph);
  if (!shots.has(key) && !Q.some(j => j.key === key)) Q.push({ d, pw, ph, key }); return key; }

/* ---------- the hall's markup ---------- */
let H = null; /* the built room: { items[], secs[], sig, u } */
const MD = it => it.type === 'spr' ? { spr: it.it.pos, gp: it.gp, n: it.it.n || 1, nat: it.it.nat || '' } : /* s31d: + the sprint design */ { id: it.mid, k: it.mk };
function disp(it, i, kind, u) { /* one trophy on its plinth (kind 'hero' | 'case') or in a cabinet slot ('cab') */
  const W = kind === 'hero' ? 128 : kind === 'case' ? 80 : 66, Hh = kind === 'hero' ? 170 : kind === 'case' ? 112 : 60, spr = it && it.type === 'spr';
  const w = W * u, h = Hh * u, ghost = !it || it.ghost;
  const key = want(it.md, Math.round(w), Math.round(h));
  const pl = ghost ? `<div class="thplq thg"><b>${esc(it.gtx ? 'YOUR TROPHY HERE' : '')}</b><small>${esc(it.gtx || '')}</small></div>`
    : `<div class="thplq" style="--tc:${esc(it.c1 || '#d9a640')}"><b${it.real && String(it.name || '').length > 20 ? ' class="thpl2"' : ''}>${esc(it.name)}</b><small>${esc(it.sub)}</small>${it.tag ? `<em>${esc(it.tag)}</em>` : ''}</div>`;
  return `<div class="thd th-${kind}${ghost ? ' thghost' : ' p' + (it.k + 1)}${spr ? ' thspr' : ''}" ${ghost ? '' : `data-i="${i}" role="button" tabindex="0"`} style="--d:${Math.max(0, i % 12) * 70}ms">
    <i class="thcone"></i><div class="thbox"><img class="thimg" data-k="${esc(key)}" alt="" draggable="false" style="width:${Math.round(w)}px;height:${Math.round(h)}px" onload="this.classList.add('ld')"></div>
    ${kind === 'cab' ? pl : `<div class="thped">${pl}</div>`}<i class="thpool"></i>${ghost ? '<span class="thwin">WIN IT TO FILL THIS SPOT</span>' : ''}</div>`;
}
let H0 = 0; /* trophies in the whole room (the welcome line shows when there are none) */
function bayHTML(sec, list, u, base) {
  const n = list.length, ghost = { ghost: true, md: sec.ghost.spr ? { spr: 1, gp: '' } : { id: sec.ghost.id, k: sec.ghost.k }, gtx: sec.gtx, type: sec.ghost.spr ? 'spr' : 'x' };
  const items = n ? list : [ghost], kind = sec.hero ? 'hero' : n > 5 ? 'cab' : 'case';
  let body = '';
  if (kind === 'cab') { const cols = Math.ceil(n / 2); let c = '';
    for (let j = 0; j < cols; j++) c += `<div class="thcol">${[items[j * 2], items[j * 2 + 1]].map((it, q) => it ? disp(it, base + j * 2 + q, 'cab', u) : '<div class="thd th-cab thnone"></div>').join('')}</div>`;
    body = `<div class="thcab">${c}</div>`; }
  else body = `<div class="throw">${items.map((it, j) => disp(it, it.ghost ? -1 : base + j, kind, u)).join('')}</div>`;
  return `<section class="thbay${sec.hero ? ' thhero' : ''}${n ? '' : ' thempty'}${kind === 'cab' ? ' thwide' : ''}" data-s="${sec.id}"><div class="thsign"><span>${sec.ico}</span><b>${esc(sec.name)}</b>${n ? `<small>${n}</small>` : ''}</div>${sec.hero ? '<i class="thhalo"></i><i class="tharch"></i>' + (H0 ? '' : '<div class="thwel">Your hall is waiting · finish P1–P3 in a Championship or Career race to fill it</div>') : ''}${body}<i class="thfloor"></i></section>`;
}
function build(u) {
  const { by } = buildItems(), items = [], secs = []; H0 = SECS.reduce((n, s) => n + by[s.id].length, 0);
  let html = '<div class="thend l"><b>F1 DRIVE</b><small>HALL OF FAME</small></div>';
  SECS.forEach((s, si) => { const list = by[s.id].slice();
    list.forEach(it => { it.md = MD(it); }); const base = items.length; list.forEach(it => items.push(it));
    if (si) html += '<i class="thpil"></i>'; html += bayHTML(s, list, u, base); secs.push({ id: s.id, n: list.length, chip: s.chip, ico: s.ico }); });
  html += '<div class="thend r"><b>F1 DRIVE</b><small>HALL OF FAME</small></div>';
  return { items, secs, html };
}

/* ---------- the close-up: the live model under a spotlight + its details ---------- */
let CU = null;
function cuOpen(i) {
  if (!H || !H.items[i]) return; const it = H.items[i], S = studio(), box = $('#trCu'); if (!S || !box) return;
  if (!CU) CU = { on: false, i: -1, spin: 0, v: 0, drag: false, raf: 0, g: null, last: 0 };
  if (CU.g) S.sc.remove(CU.g);
  CU.on = true; CU.i = i; CU.g = modelOf(it.md); CU.spin = it.type === 'spr' ? -0.25 : -0.42; CU.v = 0; CU.idle = 0;
  box.hidden = false; box.className = 'thcu p' + (it.k + 1) + (it.type === 'spr' ? ' thspr' : ''); requestAnimationFrame(() => box.classList.add('in'));
  if (it.type === 'title') titleDetail(it.it); else if (it.type === 'pod') podDetail({ e: it.e, sec: it.s || { year: yearOfTs(it.e.ts), label: it.e.champ && it.e.champ.cid ? 'Championship' : 'Career' } }); else sprintDetail(it.it);
  const nv = H.items.length; $('#trCuP').hidden = $('#trCuN').hidden = nv < 2;
  S.sc.add(CU.g); cuSize(); sfxW(); if (!CU.raf) { CU.last = performance.now(); CU.raf = requestAnimationFrame(cuFrame); }
}
function cuSize() { if (!CU || !CU.on) return; const S = studio(), st = $('#trCuStage'), w = Math.max(50, st.clientWidth), h = Math.max(50, st.clientHeight);
  S.r.setPixelRatio(window.__trPR || Math.min(window.devicePixelRatio || 1, 2)); S.r.setSize(w, h, false); S.cam.fov = 26; CU.asp = w / h; }
function cuFrame(now) {
  CU.raf = 0; if (!CU.on) return; const scr = $('#troom'); if (!scr || !scr.classList.contains('active')) { closeCu(true); return; }
  const dt = Math.min(0.05, (now - CU.last) / 1000); CU.last = now; const S = studio(), g = CU.g;
  if (!CU.drag) { CU.idle += dt; CU.v *= Math.exp(-dt * 2.2); const auto = CU.idle > 1.2 ? 0.45 : 0; CU.spin += (CU.v + auto * clamp((CU.idle - 1.2) / 1.5, 0, 1)) * dt; }
  g.rotation.set(0, CU.spin, 0); g.updateMatrixWorld(true); g.userData.box.setFromObject(g);
  /* the frame is fixed per trophy (measured at its front) so it doesn't breathe while it turns */
  if (CU.fitFor !== CU.i) { const r0 = g.rotation.y; CU.fitFor = CU.i; CU.fit = frameCam(S.cam, g, CU.asp, CU.asp < 0.9 ? 1.25 : 1.18, 0.1, null); void r0; CU.cam = S.cam.position.clone(); CU.tgt = g.userData.box.getCenter(new THREE.Vector3()); }
  S.cam.aspect = CU.asp; S.cam.updateProjectionMatrix(); S.cam.position.copy(CU.cam); S.cam.lookAt(CU.tgt);
  S.top.position.set(0.3, CU.tgt.y + CU.fit.y * 0.9 + 0.3, 0.9);
  S.r.render(S.sc, S.cam); CU.frames = (CU.frames || 0) + 1; CU.raf = requestAnimationFrame(cuFrame);
}
function closeCu(quiet) { if (!CU || !CU.on) return; CU.on = false; if (CU.raf) cancelAnimationFrame(CU.raf); CU.raf = 0; const S = studio(); if (CU.g) S.sc.remove(CU.g); CU.g = null; CU.fitFor = -1;
  const box = $('#trCu'); if (box) { box.classList.remove('in'); box.hidden = true; } const d = $('#trDetail'); if (d) d.hidden = true;
  if (Q.length && !qRaf) qRaf = requestAnimationFrame(pump); void quiet; }
function cuStep(dir) { if (!CU || !H) return; const n = H.items.length; if (n < 2) return; cuOpen((CU.i + dir + n) % n); }
function sfxW() { try { const S = window.Sfx; if (S && !S.muted && S.beep) S.beep(880, 0.05, 'sine', 0.03); } catch (_) {} }

/* ---------- details (s28f / s28x / s29a panels, BACK now closes the close-up) ---------- */
function row(b, v) { return v == null || v === '' ? '' : `<div class="trrow"><b>${b}</b><span>${v}</span></div>`; }
const BACKB = '<button class="btn primary trback" type="button">‹ BACK</button>';
function titleDetail(it) {
  const p = $('#trDetail'); if (!it) { p.hidden = true; return; }
  const id = it.kind === 'constructor' ? 'wcc' : ['wdc', 'wdc2', 'wdc3'][it.k], inf = trophyInfo(id) || {};
  const head = it.kind === 'constructor' ? "🏆 CONSTRUCTORS' CHAMPIONS" : ['🏆 WORLD CHAMPION', '🥈 CHAMPIONSHIP RUNNER-UP', '🥉 3RD IN THE CHAMPIONSHIP'][it.k];
  p.innerHTML = `<button class="trx" type="button" aria-label="close">✕</button><div class="trpos p${it.kind === 'constructor' ? 1 : it.k + 1}">${head}</div>
    <h3>${esc(it.year || '')} ${it.mode === 'career' ? 'Career season ' + it.n : 'Championship'}</h3><div class="trsub">${it.live ? 'Title clinched · season still in progress' : it.mode === 'career' ? (it.career === 'owner' ? 'Team Owner career' : 'Rookie career') : 'Championship mode'}</div>
    ${row('Team', `<i class="trtc" style="background:${esc(it.c1)}"></i>${esc(it.teamName || '')}`)}${it.kind === 'driver' ? row('Driver', esc(it.name || '') + (it.num ? ' · #' + esc(it.num) : '')) : ''}
    ${it.kind === 'driver' ? row('Final position', 'P' + (it.k + 1)) : row("Team points", it.tpts != null ? it.tpts : null)}
    ${row('Points', it.pts)}${row('Wins', it.wins)}${row('Podiums', it.podiums != null ? it.podiums : '<i>not recorded</i>')}${row('Poles', it.poles != null ? it.poles + (it.polesPart ? ' <i>(from v s21c on)</i>' : '') : '<i>not recorded</i>')}
    ${row('Races', it.races ? it.races + (it.of && it.of !== it.races ? ' of ' + it.of : '') : null)}${it.champion && it.kind === 'driver' ? row('Champion', esc(it.champion)) : ''}
    <div class="trnote"><b>${esc(inf.name || 'Trophy')}</b>${inf.desc ? ' — ' + esc(inf.desc) : ''}${inf.conf && inf.conf !== 'high' ? ` <i>(${inf.conf === 'low' ? 'best guess' : 'approximate'})</i>` : ''}</div>${BACKB}`;
  p.hidden = false; p.scrollTop = 0; p.querySelector('.trx').onclick = p.querySelector('.trback').onclick = () => closeCu();
}
function podDetail(c) {
  const p = $('#trDetail'); if (!c) { p.hidden = true; return; }
  const e = c.e, k = e.pos - 1, inf = trophyInfo(e.track, k) || {}, nm = x => x ? esc(x.name || x.code || '') : '—', ms = v => v ? (Math.floor(v / 60000) + ':' + ((v % 60000) / 1000).toFixed(3).padStart(6, '0')) : null;
  const when = e.ts ? new Date(e.ts).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'No date recorded (raced before the archive started)';
  const nat = natOf(e), flag = nat && window.F1Flags && window.F1Flags.img ? window.F1Flags.img(nat) + ' ' : '';
  const res = 'P' + e.pos + (e.gridPL ? ' from the pit lane' : e.grid ? ' from P' + e.grid : '') /* s29j */ + (e.pts != null ? ' · +' + e.pts + ' pts' : '') + (e.poleMe ? ' · pole' : '') + (e.flMe ? ' · fastest lap' : '');
  p.innerHTML = `<button class="trx" type="button" aria-label="close">✕</button><div class="trpos p${k + 1}">${['🥇 WINNER', '🥈 2ND PLACE', '🥉 3RD PLACE'][k]}</div>
    <h3>${flag}${esc(gpName(e))}</h3><div class="trsub">${esc(e.tc || '')}${c.sec.year ? ' · ' + esc(c.sec.year) + ' ' + esc(c.sec.label.toLowerCase()) : ''}</div>
    <div class="trres">${esc(res)}</div>${row('When', esc(when))}
    ${row(e.champ && !e.champ.cid ? 'Career' : 'Championship', 'Round ' + e.champ.round + (e.champ.of ? ' of ' + e.champ.of : ''))}
    ${k ? row('Winner', nm(e.win)) : ''}${e.team ? row('Team', esc((F.TEAMS.find(t => t.id === e.team) || {}).name || e.team)) : ''}${e.best ? row('Best lap', ms(e.best)) : ''}${e.laps ? row('Laps', e.laps) : ''}${e.wet ? row('Weather', 'Wet') : ''}
    <div class="trnote"><b>${esc(inf.name || 'Trophy')}</b>${inf.desc ? ' — ' + esc(inf.desc) : ''}${inf.conf && inf.conf !== 'high' ? ` <i>(${inf.conf === 'low' ? 'best guess' : 'approximate'})</i>` : ''}</div>${BACKB}`;
  p.hidden = false; p.scrollTop = 0; p.querySelector('.trx').onclick = p.querySelector('.trback').onclick = () => closeCu();
}
function sprintDetail(it) { const p = $('#trDetail'); if (!it) { p.hidden = true; return; } const k = it.pos - 1, D = Math.max(1, Math.min(6, it.n | 0 || 1)), DS = SPRINT_DESIGNS[D - 1] || SPRINT_DESIGNS[0], /* s31d */ flag = it.nat && window.F1Flags && window.F1Flags.img ? window.F1Flags.img(it.nat) + ' ' : '';
  p.innerHTML = `<button class="trx" type="button" aria-label="close">✕</button><div class="trpos p${k + 1}">${['🥇 SPRINT WIN', '🥈 SPRINT 2ND PLACE', '🥉 SPRINT 3RD PLACE'][k]}</div>
    <h3>${flag}${esc(it.gp)}</h3><div class="trsub">${esc(String(it.year))} · ${it.kind === 'career' ? 'career' : 'championship'}${it.live ? ' · this season' : ''}</div>
    <div class="trres">P${it.pos} in the sprint${it.pts ? ' · +' + it.pts + ' pts' : ''}</div>${row(it.kind === 'career' ? 'Career' : 'Championship', 'Round ' + it.round + (it.of ? ' of ' + it.of : ''))}
    <div class="trnote"><b>F1 Sprint trophy #${D}</b> — ${esc(DS.desc)}, "${['1ST', '2ND', '3RD'][k]} PLACE". Sprint ${D} of the season gets design ${D} (six designs, the same every season). Sprint trophies have their own cabinet; they don't count as Grand Prix wins or podiums.</div>${BACKB}`;
  p.hidden = false; p.scrollTop = 0; p.querySelector('.trx').onclick = p.querySelector('.trback').onclick = () => closeCu(); }

/* ---------- open ---------- */
let bound = false, secRaf = 0;
function roomU() { const h = ($('#trHall') || {}).clientHeight || 320; return clamp((h - 38) / 300, 0.8, 1.9); } /* the section chips get the bottom 38 px (the floor runs on under them) */
function totals() { const st = hallStats() || {}, T = H ? H.items.filter(x => x.sec === 'champ').length : 0, n = H ? H.items.length : 0;
  const ch = (ico, v, l) => `<span class="thtc"><i>${ico}</i><b>${v}</b><small>${l}</small></span>`;
  return ch('🏆', T, T === 1 ? 'TITLE' : 'TITLES') + (st.wins != null ? ch('🥇', st.wins, st.wins === 1 ? 'WIN' : 'WINS') : '') + (st.podiums != null ? ch('🍾', st.podiums, 'PODIUMS') : '') + (st.poles != null ? ch('⏱', st.poles, st.poles === 1 ? 'POLE' : 'POLES') : '') + `<span class="thtn">${n} TROPH${n === 1 ? 'Y' : 'IES'}</span>`; }
function navHTML() { return H.secs.map(s => `<button type="button" data-s="${s.id}" class="${s.n ? '' : 'thz'}">${s.ico}<b>${esc(s.chip)}</b>${s.n ? `<small>${s.n}</small>` : ''}</button>`).join(''); }
function curSec() { const hall = $('#trHall'); if (!hall) return null; const mid = hall.scrollLeft + hall.clientWidth / 2; let best = null, bd = 1e9;
  hall.querySelectorAll('.thbay').forEach(b => { const c = b.offsetLeft + b.offsetWidth / 2, d = mid >= b.offsetLeft && mid <= b.offsetLeft + b.offsetWidth ? 0 : Math.abs(c - mid); if (d < bd) { bd = d; best = b.dataset.s; } }); return best; }
function markNav() { secRaf = 0; const s = curSec(); document.querySelectorAll('#trNav button').forEach(b => b.classList.toggle('on', b.dataset.s === s)); }
function goSec(id, smooth) { const hall = $('#trHall'), b = hall && hall.querySelector('.thbay[data-s="' + id + '"]'); if (!b) return;
  const x = b.offsetLeft + b.offsetWidth / 2 - hall.clientWidth / 2, L = Math.max(0, Math.min(hall.scrollWidth - hall.clientWidth, b.offsetWidth > hall.clientWidth * 0.92 ? b.offsetLeft - 24 : x));
  try { hall.scrollTo({ left: L, behavior: smooth ? 'smooth' : 'auto' }); } catch (_) { hall.scrollLeft = L; } if (!smooth) markNav(); }
export function open(v) {
  F.show('troom'); studio(); bind(); closeCu(true);
  const hall = $('#trHall'), rail = $('#trRail'); if (!hall || !rail) return;
  const u = roomU(), sig = JSON.stringify(titles().map(t => [t.kind, t.k, t.year, t.pts, t.wins, t.podiums, t.poles, t.live, t.teamName])) + entries().map(e => (e.ts || 0) + e.track + e.pos).join() + '|' + sprints().map(x => x.pos + x.track + x.round + x.year + '#' + (x.n || 1)).join() + '|' + u.toFixed(3) + '|' + (window.devicePixelRatio || 1);
  if (!H || H.sig !== sig) { Q.length = 0; const b = build(u); H = { items: b.items, secs: b.secs, sig, u }; rail.style.setProperty('--u', u); rail.innerHTML = b.html;
    rail.querySelectorAll('img[data-k]').forEach(im => fill(im.dataset.k)); }
  $('#trTot').innerHTML = totals(); const nav = $('#trNav'); nav.innerHTML = navHTML(); nav.querySelectorAll('button').forEach(b => b.onclick = () => goSec(b.dataset.s, true));
  const cnt = $('#trCount'); if (cnt) cnt.textContent = '';
  const em = $('#trEmpty'); if (em) { em.hidden = true; em.classList.remove('trlow'); }
  /* the visible bay's photos first: queue order = distance from the centre bay */
  const hb = rail.querySelector('.thbay[data-s="champ"]'); hall.classList.add('thdark'); goSec(v === 'podiums' ? 'win' : v === 'sprints' ? 'spr' : 'champ', false);
  if (hb) { const mid = hall.scrollLeft + hall.clientWidth / 2, pos = new Map(); rail.querySelectorAll('img[data-k]').forEach(im => { const d = Math.abs(im.closest('.thd').offsetLeft + im.closest('.thbay').offsetLeft - mid), k = im.dataset.k; if (!pos.has(k) || pos.get(k) > d) pos.set(k, d); });
    Q.sort((a, b) => (pos.has(a.key) ? pos.get(a.key) : 1e9) - (pos.has(b.key) ? pos.get(b.key) : 1e9)); }
  if (!qRaf) qRaf = requestAnimationFrame(pump);
  /* lights on: the spotlights switch on one after another, the centre last and brightest */
  clearTimeout(open.t); open.t = setTimeout(() => hall.classList.remove('thdark'), window.__trNoIntro ? 0 : 60);
  markNav();
}
function bind() {
  if (bound) return; bound = true; const hall = $('#trHall'), rail = $('#trRail');
  hall.addEventListener('scroll', () => { if (!secRaf) secRaf = requestAnimationFrame(markNav); }, { passive: true });
  rail.addEventListener('click', e => { const d = e.target.closest('.thd[data-i]'); if (d) cuOpen(+d.dataset.i); });
  rail.addEventListener('keydown', e => { if (e.key === 'Enter') { const d = e.target.closest('.thd[data-i]'); if (d) cuOpen(+d.dataset.i); } });
  $('#trCuP').onclick = () => cuStep(-1); $('#trCuN').onclick = () => cuStep(1);
  const st = $('#trCuStage'); let lx = 0, lt = 0, id = null;
  st.addEventListener('pointerdown', e => { if (!CU || !CU.on) return; id = e.pointerId; CU.drag = true; CU.v = 0; CU.idle = 0; lx = e.clientX; lt = performance.now(); try { st.setPointerCapture(id); } catch (_) {} });
  st.addEventListener('pointermove', e => { if (!CU || !CU.drag || e.pointerId !== id) return; const now = performance.now(), dx = e.clientX - lx, dtm = Math.max(1, now - lt); lx = e.clientX; lt = now;
    CU.spin += dx * 0.011; CU.v = clamp(dx * 0.011 / (dtm / 1000), -9, 9); CU.idle = 0; });
  const up = e => { if (!CU || e.pointerId !== id) return; CU.drag = false; id = null; CU.idle = 0; if (performance.now() - lt > 90) CU.v = 0; };
  st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  window.addEventListener('resize', () => { if (!$('#troom').classList.contains('active')) return; if (CU && CU.on) { cuSize(); CU.fitFor = -1; } clearTimeout(bind.t); bind.t = setTimeout(() => { if (!(CU && CU.on) && H && Math.abs(roomU() - H.u) > 0.04) open(); }, 250); });
}
window.TrophyRoom = { open, entries, titles, sprints, closeCu, goSec,
  items: () => H ? H.items.map(x => ({ sec: x.sec, type: x.type, name: x.name, sub: x.sub, k: x.k })) : [],
  secs: () => H ? H.secs.slice() : [], tap: i => cuOpen(i), step: d => cuStep(d),
  rect: i => { const el = document.querySelector('#trRail .thd[data-i="' + i + '"]'); if (!el) return null; const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height * 0.45, w: b.width, h: b.height }; },
  info: () => ({ items: H ? H.items.length : 0, queue: Q.length, shots: [...shots.values()].filter(x => typeof x === 'string').length, imgs: document.querySelectorAll('#trRail img.ld').length, cu: !!(CU && CU.on), cuFrames: CU ? CU.frames || 0 : 0, sec: curSec(), scroll: ($('#trHall') || {}).scrollLeft, u: H ? H.u : null }) };
