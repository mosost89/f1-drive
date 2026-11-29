// F1 Drive — track dressing: run-off, kerbs, barriers, fences, stands, pit lane, boards, scenery, night lights.
import * as THREE from './three.module.min.js?v=s31d7';

export const THEMES = {
  'mc-1929': { street: 1, city: 1, harbour: 1, mc: 1 }, 'sg-2008': { street: 1, city: 1, night: 1 }, 'us-2023': { street: 1, city: 1, night: 1, desert: 1 },
  'az-2016': { street: 1, city: 1 }, 'sa-2021': { street: 1, night: 1, desert: 1 }, 'es-2026': { street: 1 }, 'us-2022': { semi: 1 },
  'au-1953': { semi: 1, park: 1 }, 'ca-1978': { semi: 1, park: 1 }, 'bh-2002': { night: 1, desert: 1, tarmac: 1 }, 'ae-2009': { night: 1, desert: 1, tarmac: 1 },
  'qa-2004': { night: 1, desert: 1, tarmac: 1 }, 'fr-1969': { tarmac: 1 }, 'it-1922': { forest: 1 }, 'be-1925': { forest: 1 }, 'de-1927': { forest: 1 },
  'us-1956': { forest: 1 }, 'at-1969': { forest: 1 }, 'it-1914': { forest: 1 }, 'it-1953': { forest: 1 }, 'br-1940': { city: 0, br: 1 } /* s29w: Interlagos dressing (Brazil kerbs, green paint, tarmac run-off, ad walls) */, 'mx-1962': {},
  'in-2011': { tarmac: 1 }, 'jp-1965': { forest: 1 }, 'ca-1961': { forest: 1 }, 'jp-1990': { forest: 1 }, 'se-1968': { forest: 1 }, 'de-1994': { forest: 1 }, 'il-2026': { street: 1, city: 1, harbour: 1, palms: 1 }, /* s30i batch 1 */ 'us-1975': {street: 1, city: 1, harbour: 1, palms: 1}, 'au-1985': {street: 1}, 'us-1982': {street: 1, city: 1}, 'fr-1926': {}, 'be-1963': {forest: 1}, 'es-1967': {tarmac: 1}, 'us-1981': {desert: 1, tarmac: 1}, 'us-1989': {street: 1, city: 1, desert: 1}, 'es-1933': {street: 1}, 'be-1971': {}, 'ca-1964': {forest: 1}, 'ma-1957': {street: 1}, 'pt-1950': {street: 1, city: 1}, 'fr-1950': {forest: 1}, 'it-1924': {}, 'us-1957': {desert: 1}, 'at-1957': {tarmac: 1}, 'us-1984': {street: 1}, 'es-1946': {street: 1, city: 1}, 'th-2028': {street: 1, city: 1, night: 1}, /* s30i batch 2 */ 'es-2008': {street: 1, city: 1, harbour: 1}, 'fr-1965': {}, 'us-1950': {tarmac: 1}, 'fr-1958': {forest: 1}, 'za-1959': {}, 'gb-1954': {}, 'de-1921': {}, 'gb-1926': {forest: 1}, 'ch-1931': {forest: 1}, 'pt-1954': {forest: 1}, 'sa-2028': { desert: 1 }, /* Qiddiya: arid Tuwaiq escarpment surroundings */ /* s30b: Tel Aviv concept: concrete walls + debris fencing, white-city blocks, palms */ /* s30a: the added classics (Buddh: tarmac run-off; Fuji, Mosport, Aida, Anderstorp, old Hockenheim: in the woods) */
};
const _custTh = new WeakMap(); /* s28g: one stable theme object per custom track (prepTrack / the night cache key on it) */
export function themeFor(def) { if (!def) return {}; const mine = def.cat === 'mine' || (!def.cat && /^my-/.test(def.id || '')); /* s29y: his own tracks get the wall tidy-up (my) and the WALLS option (po); s29z: by cat only (Sepang's built-in id is my-1999) */
  const base = def.map ? { map: 1 } : (THEMES[def.id] || {}); if (!def.cust && !mine) return def.map ? (_custTh.get(def) || (_custTh.set(def, base), base)) : base;
  let t = _custTh.get(def); if (t) return t; const c = def.cust || {}; t = Object.assign({}, base); if (mine) t.my = 1; const ro = Array.isArray(c.ro) ? c.ro : [];
  if ((ro[0] && ro[0] !== 'auto') || (ro[1] && ro[1] !== 'auto')) t.ro = [ro[0] || 'auto', ro[1] || 'auto'].join('|');
  if (c.kerb === 'off' || c.kerb === 'sausage') t.kb = c.kerb; if (c.gs === 0) t.gs = 0; if (c.wl === 'pit') t.po = 1; _custTh.set(def, t); return t; }
const roSide = (theme, s) => theme && theme.ro ? theme.ro.split('|')[s] : 'auto';

const SPONSORS = [['F1 DRIVE', '#e10600', '#fff'], ['TAB', '#111', '#fff'], ['TURBO', '#ffd200', '#111'], ['FORMULA', '#fff', '#e10600'], ['GRID GP', '#1b2a6b', '#ffd200'], ['SPEED', '#00a19c', '#fff'], ['GRAND PRIX', '#111', '#ffd200'], ['FAST LAP', '#ff8000', '#111']];

const KS0 = 0.42; // s16: the old track scale — curvature thresholds tuned on it are converted with it
export const PIT_G0 = -137, PIT_G1 = -3; // default garage block (signed samples from the start line); s12: per track in F1D.PIT.G0/G1
export function prepTrack(T, HW, theme) {
  const thK = theme ? Object.keys(theme).filter(k => k !== 'night' && k !== '_b').sort().map(k => k + theme[k]).join() : ''; /* s24c: the night flag doesn't change the layout */
  if (T._d3 && T._d3.HW === HW && (T._d3.th === theme || T._d3.thK === thK)) { T._d3.th = theme; return T._d3; }
  const N = T.N, K = T.K, Ks = new Float32Array(N), cn = new Float32Array(N);
  for (let i = 0; i < N; i++) { let s = 0; for (let j = -12; j <= 12; j++) s += K[(i + j + N) % N]; Ks[i] = s / 25; }
  for (let i = 0; i < N; i++) cn[i] = Math.min(1, Math.abs(Ks[i]) / (0.03 * KS0)); // s16: real-scale track (shape thresholds × KS0)
  // grid of centreline samples for clearance checks
  const CS = 24, grid = new Map(); const key = (gx, gy) => gx * 100003 + gy;
  for (let i = 0; i < N; i++) { const k = key(Math.floor(T.X[i] / CS), Math.floor(T.Y[i] / CS)); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(i); }
  const nearOther = (x, y, i, R) => { // distance to the closest centreline sample not near index i
    let bd = 1e9; const gx = Math.floor(x / CS), gy = Math.floor(y / CS), r = Math.ceil(R / CS);
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const L = grid.get(key(gx + a, gy + b)); if (!L) continue;
      for (const j of L) { if (i >= 0) { let dj = Math.abs(j - i); dj = Math.min(dj, N - dj); if (dj < 95) continue; } const d = Math.hypot(T.X[j] - x, T.Y[j] - y); if (d < bd) bd = d; } }
    return bd;
  };
  const street = theme.street, semi = theme.semi;
  const off = [new Float32Array(N), new Float32Array(N)]; // side 0 = +n, side 1 = -n : barrier offset
  const outC = [new Float32Array(N), new Float32Array(N)]; // run-off amount (0..1) per side (outside of corners, exit-weighted)
  for (let s = 0; s < 2; s++) {
    const sg = s === 0 ? 1 : -1;
    for (let i = 0; i < N; i++) {
      let m = 0; for (let j = -24; j <= 66; j += 3) { const k = (i - j + N) % N; if (Ks[k] * sg < 0) m = Math.max(m, cn[k] * (j < 0 ? 0.5 : 1)); }
      outC[s][i] = m;
    }
    for (let i = 0; i < N; i++) {
      const stS = street || roSide(theme, s) === 'walls'; /* s28g: WALLS on this side = a street circuit's barriers */
      const base = stS ? HW + 2.6 : semi ? HW + 5 : HW + 7;
      let want = base + (stS ? outC[s][i] * 4 : (semi ? 14 : 30) * outC[s][i]);
      // inside of a tight corner: stay within the radius
      const kin = Ks[i] * sg; if (kin > 0.002) want = Math.min(want, Math.max(HW + 2, 0.8 / kin));
      const nx = -T.TY[i] * sg, ny = T.TX[i] * sg;
      let o = want; for (; o > HW + 2; o -= 1.5) { const x = T.X[i] + nx * o, y = T.Y[i] + ny * o; if (nearOther(x, y, i, o + 30) > o + 1.5) break; }
      off[s][i] = o;
    }
    // smooth: rolling min then average so walls do not zig-zag
    const a = off[s], b = new Float32Array(N);
    for (let i = 0; i < N; i++) { let m = 1e9; for (let j = -10; j <= 10; j++) m = Math.min(m, a[(i + j + N) % N]); b[i] = m; }
    for (let i = 0; i < N; i++) { let t = 0; for (let j = -7; j <= 7; j++) t += b[(i + j + N) % N]; a[i] = t / 15; }
    if (theme && theme.mc) { /* s28l: Monaco: the barriers stand right at the road edge (no grey plains beside the road), except the real run-offs (Sainte Devote, Mirabeau, the chicane escape, Rascasse) and the pit straight */
      const PLs = window.F1D && window.F1D.PIT, pe0 = PLs && PLs.E0 != null ? PLs.E0 - 8 : -240, pe1 = PLs && PLs.X1 != null ? PLs.X1 + 8 : 90;
      for (let i = 0; i < N; i++) { const d = i > N / 2 ? i - N : i; if (d >= pe0 && d <= pe1) continue; const ro = MC_TYRE.some(r => r[2] === s && i >= r[0] - 4 && i <= r[1] + 4), wz = MC_WIDE.find(r => i >= r[0] && i <= r[1]); a[i] = Math.min(a[i], ro ? HW + 6.5 : wz ? HW + wz[2] : HW + 2.0); }
      if (s === 0) for (let i = MC_GBACK[0] - 6; i <= MC_GBACK[1] + 6; i++) { const e = Math.min(1, (i - MC_GBACK[0] + 6) / 6, (MC_GBACK[1] + 6 - i) / 6); a[i] = Math.min(a[i], a[i] + (Math.min(HW, MC_GBACK[3]) + MC_GBACK[2] - a[i]) * e); } /* s28p: on the Extra wide setting too, that wall stays where the real one is (behind the garages), not 4.5 m further in across their doors */ /* s28o: the road from the pool to Rascasse runs right behind the first pit garages: its wall on the garage side stands 1.6 m past its white line (like the real one) instead of 3.8, so the first garages have room and the pit-side barrier no longer has to cross their doors */ }
    // tight corners (radius < ~16 units): keep at least ~2 car widths of run-off before the wall on the outside, so a car on full lock fits
    for (let i = 0; i < N; i++) { let kout = 0; for (let j = -8; j <= 8; j++) kout = Math.max(kout, -Ks[(i + j + N) % N] * sg);
      if (kout > 1 / 16) { const need = HW + 2.2 + Math.min(3, (kout - 1 / 16) * 40); if (a[i] < need) { const nx = -T.TY[i] * sg, ny = T.TX[i] * sg; if (nearOther(T.X[i] + nx * need, T.Y[i] + ny * need, i, need + 30) > need + 1.5) a[i] = need; } } }
  }
  // s12b: footprints of different parts of the lap never overlap. A barrier point that falls inside another part's road + run-off (+1 unit) pulls back
  // toward its own road (never closer than HW + 2); both parts give way, so the walls meet near the middle with at least a unit between them.
  resolveFootprints(T, HW, off, grid, CS, key);
  // s12b: the inside barrier of a tight corner may never fold over the road: it stays within 85% of the real local radius,
  // and where even that would put it on the kerb (hairpin apex) there is no inside wall at all (fold = 1)
  const fold = [new Uint8Array(N), new Uint8Array(N)];
  { const hd = i => Math.atan2(T.TY[(i + N) % N], T.TX[(i + N) % N]), K2 = new Float32Array(N);
    for (let i = 0; i < N; i++) { let da = hd(i + 2) - hd(i - 2); while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; K2[i] = da / (4 * (T.step || 2)); }
    for (let s = 0; s < 2; s++) { const sg = s === 0 ? 1 : -1;
      for (let i = 0; i < N; i++) { let k = 0; for (let j = -5; j <= 5; j++) k = Math.max(k, K2[(i + j + N) % N] * sg); if (k < 1e-4) continue;
        const allow = 0.85 / k; if (off[s][i] <= allow) continue; if (allow >= HW + 1.4) off[s][i] = allow; else fold[s][i] = 1; } } }
  // corners list (for stands, boards): local maxima of |Ks|
  const corners = [];
  for (let i = 0; i < N; i++) { const a = Math.abs(Ks[i]); if (a < 0.02 * KS0) continue; let mx = true; for (let j = -48; j <= 48; j++) if (Math.abs(Ks[(i + j + N) % N]) > a) { mx = false; break; } if (mx) corners.push({ i, k: a, side: Ks[i] > 0 ? 1 : 0 }); }
  // braking zones: where the speed (from curvature) drops a lot — approach of a slow corner after a straight
  const vk = i => { let k = 0; for (let j = -3; j <= 3; j++) k = Math.max(k, Math.abs(K[(i + j + N) % N])); return k; };
  const brakes = [];
  corners.forEach(c => { if (c.k < 0.035 * KS0) return; let st = 0; for (let j = 24; j < 262; j++) { if (vk((c.i - j + N) % N) < 0.006 * KS0) st++; } if (st > 143) brakes.push(c); });
  // pit side: side of the start straight with more room
  let room = [0, 0]; for (let i = -143; i <= 119; i += 12) { const k = (i + N) % N; room[0] += off[0][k]; room[1] += off[1][k]; }
  const PL = window.F1D && window.F1D.PIT, plOK = PL && PL.latA && PL.N === N;
  const pitSide = plOK ? (PL.side === 1 ? 0 : 1) : room[0] >= room[1] ? 0 : 1; // s12: the game's per-track pit side
  // keep the outer barrier behind the pit lane (lane + garages live between the pit wall and it)
  if (plOK && N > 800) for (let d = PL.E0 - 6; d <= PL.X1 + 6; d++) { const i = (d + N) % N, j = (Math.min(PL.X1, Math.max(PL.E0, d)) + N) % N; if (PL.FRn && PL.FRn[j]) { const sgp = pitSide === 0 ? 1 : -1, nx = -T.TY[i] * sgp, ny = T.TX[i] * sgp; let r = HW + 1.4, hit = false; for (; r <= off[pitSide][i]; r += 0.5) { const x = T.X[i] + nx * r, y = T.Y[i] + ny * r; for (let e = d - 40; e <= d + 40 && !hit; e += 2) { const q = (e + N) % N; if (!isNaN(PL.LX[q]) && Math.hypot(PL.LX[q] - x, PL.LY[q] - y) < PL.halfA[q] + 2.8) hit = true; } if (hit) break; } if (hit) { if (r - 0.6 >= HW + 1.4) off[pitSide][i] = r - 0.6; else fold[pitSide][i] = 1; } continue; } /* s21: the lane cuts the inside of the corner: the track's own wall stops short of it (the lane has its own wall) */ if (PL.latA[j] < -HW) { off[1 - pitSide][i] = Math.max(off[1 - pitSide][i], -PL.latA[j] + PL.halfA[j] + 1.6); continue; } if (PL.tun && d > PL.tun.c0 - 3 && d < PL.tun.c1 + 3) continue; /* s19: the exit road on the far side / under the track */ off[pitSide][i] = Math.max(off[pitSide][i], d >= PL.G0 - 4 && d <= PL.G1 + 4 ? HW + PL.F + PL.GD + 1 : PL.latA[j] + PL.halfA[j] + 2.4); } // garages sit between the lane and the outer wall
  if (plOK && N > 800) { const s2 = 1 - pitSide; for (let d = PL.E0; d <= PL.XM; d++) { const i = (d + N) % N; if (PL.wallA[i]) off[pitSide][i] = Math.max(off[pitSide][i], HW + PL.W + 0.5); } }
  if (plOK && N > 800 && PL.FRn) for (let d = PL.E0 - 8; d <= PL.X1 + 8; d++) { const i = (d + N) % N, j = (d - 1 + N) % N; if (Math.abs(off[pitSide][i] - off[pitSide][j]) > 1.5) { fold[pitSide][i] = 1; fold[pitSide][j] = 1; } } // s21: where the wall steps round a free lane it opens a gap, it never cuts across the lane
  // s12b: last guard — no barrier point may stand on any road (hairpin legs, converging sections): pull it back to the kerb, else no wall there
  { const onRoad = (x, y, i) => { const gx = Math.floor(x / CS), gy = Math.floor(y / CS);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = grid.get(key(gx + a, gy + b)); if (!L) continue;
        for (const j of L) { let dj = Math.abs(j - i); dj = Math.min(dj, N - dj); if (dj < 6 || (T.Z && T.Z[j] > 0.3)) continue; const dx = x - T.X[j], dy = y - T.Y[j], al = dx * T.TX[j] + dy * T.TY[j]; if (al > 1.2 || al < -1.2) continue;
          if (Math.abs(-dx * T.TY[j] + dy * T.TX[j]) < HW + 1.3) return true; } }
      return false; };
    for (let s = 0; s < 2; s++) { const sg = s === 0 ? 1 : -1; for (let i = 0; i < N; i++) { if (fold[s][i] || (T.Z && T.Z[i] > 0.3)) continue; const nx = -T.TY[i] * sg, ny = T.TX[i] * sg;
      let o = off[s][i]; if (!onRoad(T.X[i] + nx * o, T.Y[i] + ny * o, i)) continue;
      while (o > HW + 1.4 && onRoad(T.X[i] + nx * o, T.Y[i] + ny * o, i)) o -= 0.5;
      if (onRoad(T.X[i] + nx * o, T.Y[i] + ny * o, i)) fold[s][i] = 1; else off[s][i] = o; } } }
  // s21: the pit lane's own footprint (world points), so nothing is ever placed on it
  const laneG = new Map(); if (plOK && PL.LX) for (let d = PL.E0; d <= PL.X1; d++) { const i = (d + N) % N; if (isNaN(PL.LX[i])) continue; const k = key(Math.floor(PL.LX[i] / CS), Math.floor(PL.LY[i] / CS)); let a = laneG.get(k); if (!a) laneG.set(k, a = []); a.push([PL.LX[i], PL.LY[i], PL.halfA[i]]); }
  const inLane = (x, y, m) => { if (!laneG.size) return false; const gx = Math.floor(x / CS), gy = Math.floor(y / CS); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = laneG.get(key(gx + a, gy + b)); if (!L) continue; for (const q of L) if (Math.hypot(x - q[0], y - q[1]) < q[2] + 1.6 + m) return true; } return false; };
  // any point inside the road + run-off of some part of the track (samples within ±40 of `own` ignored)
  const inFoot = (x, y, m, own = -1) => { if (own < 0 && inLane(x, y, m)) return true; const gx = Math.floor(x / CS), gy = Math.floor(y / CS);
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const L = grid.get(key(gx + a, gy + b)); if (!L) continue;
      for (const j of L) { if (own >= 0) { let dj = Math.abs(j - own); dj = Math.min(dj, N - dj); if (dj < 95) continue; }
        const dx = x - T.X[j], dy = y - T.Y[j], al = dx * T.TX[j] + dy * T.TY[j], lat = -dx * T.TY[j] + dy * T.TX[j], tl = 1.2 * (1 + Math.abs(lat * T.K[j])); if (al > tl || al < -tl) continue;
        if (Math.abs(lat) < (lat > 0 ? off[0][j] : off[1][j]) + m) return true; } }
    return false; };
  // s12b: the pit building and its outer wall never reach into another part's road / run-off: the outer barrier stops one unit short of it,
  // and the garages get shallower (never under 3 units deep) where the paddock is cramped
  let gdR = null;
  if (plOK && N > 800) { const sg = pitSide === 0 ? 1 : -1, s = pitSide, F0 = HW + (PL.F || 17); let minRoom = 1e9;
    for (let d = PL.E0 - 6; d <= PL.X1 + 6; d++) { const i = (d + N) % N, nx = -T.TY[i] * sg, ny = T.TX[i] * sg, j = (Math.min(PL.X1, Math.max(PL.E0, d)) + N) % N, r0 = PL.latA[j] + PL.halfA[j] + 0.6;
      for (let r = Math.max(HW + 2, r0); r <= off[s][i]; r += 1) if (inFoot(T.X[i] + nx * r, T.Y[i] + ny * r, 1.0, i)) { off[s][i] = Math.max(r0 + 0.4, r - 1); break; }
      if (d >= PL.G0 - 4 && d <= PL.G1 + 4) minRoom = Math.min(minRoom, off[s][i] - 1 - F0); }
    if (minRoom < (PL.GD || 10)) gdR = Math.max(3, minRoom); }
  /* s28o (the player: "the first 4 garages in the pit lane is blocked"): where another part of the track runs close behind the garages (Monaco: the pool-to-Rascasse road behind the first 4),
     the pull-back above left the track's outer barrier (armco + catch fence) standing across the garage doors. Now, inside the garage stretch, a barrier on the garage side of the lane always stands
     behind the garages: the garages get the depth that fits in front of the other road (at least 2.5 m), the barrier sits just behind their back wall, and nothing is between the lane and the doors */
  const gDep = new Float32Array(N).fill(NaN);
  if (plOK && N > 800) { const sg = pitSide === 0 ? 1 : -1, s = pitSide, F0 = HW + (PL.F || 17), GD = PL.GD || 10; let nG = 0;
    for (let d = PL.G0 - 4; d <= PL.G1 + 4; d++) { const i = (d + N) % N, j = (Math.min(PL.X1, Math.max(PL.E0, d)) + N) % N; if (fold[s][i]) continue; if (!(off[s][i] > PL.latA[j] + PL.halfA[j]) || off[s][i] >= F0 + Math.min(GD, 2.5) + 1) continue;
      const nx = -T.TY[i] * sg, ny = T.TX[i] * sg; let r = F0; for (; r <= F0 + GD + 1.5; r += 0.25) if (inFoot(T.X[i] + nx * r, T.Y[i] + ny * r, 0.3, i)) break;
      const dep = Math.max(2.5, Math.min(GD, r - 0.4 - F0)); off[s][i] = F0 + dep + 0.25; gDep[i] = dep; nG++; }
    if (nG) { const o = off[s], t = Float32Array.from(o); for (let d = PL.G0 - 4; d <= PL.G1 + 4; d++) { const i = (d + N) % N; if (isNaN(gDep[i])) continue; let m = 1e9; for (let e = -2; e <= 2; e++) { const q = (i + e + N) % N; if (!isNaN(gDep[q])) m = Math.min(m, t[q]); } o[i] = m; gDep[i] = Math.max(2.5, m - 0.25 - F0); } }
    T._gFix = nG; }
  const gRoom = d => { const i = ((Math.round(d) % N) + N) % N; return !isNaN(gDep[i]) ? gDep[i] : off[pitSide][i] - 1 - (HW + ((PL && PL.F) || 17)); };
  if (plOK && N > 800) for (let d = PL.E0; d <= PL.X1; d++) { const i = (d + N) % N, la = PL.latA[i], ha = PL.halfA[i]; if (!(la > HW + 1) || (PL.wallA && PL.wallA[i])) continue; const o = off[pitSide][i]; if (o > la - ha - 1.2 && o < la + ha + 1.8) { fold[pitSide][i] = 1; fold[pitSide][(i + 1) % N] = 1; fold[pitSide][(i - 1 + N) % N] = 1; } } // s21: last word — a track barrier that would end up across the lane (pulled back by another part of the track) opens instead
  const gap = [new Uint8Array(N), new Uint8Array(N)]; if (T.esc && T.esc.gap) for (const [a, b] of T.esc.gap) for (let i = a; i <= b; i++) gap[0][(i + N) % N] = 1; /* s28n: barrier openings onto the escape road (right side) */
  /* s29y (the player: "my own track the walls are not aligned"): on his own tracks the barrier line gets a last tidy-up (wallTidy: no swallowtail loops on the inside of
     a bend, no steps), and with WALLS = PIT ONLY every barrier except the pit stretch moves out to a far, low tyre line (poLayout); the run-off look keeps the full layout (offF) */
  let offF = null, po = null;
  if (theme && theme.my) { const PLz = plOK && N > 800 ? PL : null; wallTidy(T, HW, off, fold, PLz, pitSide, null);
    if (theme.po) { offF = [Float32Array.from(off[0]), Float32Array.from(off[1])]; po = poLayout(T, HW, off, fold, nearOther, PLz, pitSide); wallTidy(T, HW, off, fold, PLz, pitSide, po); } }
  /* s29s: how far a ground ribbon may reach on the inside of a bend before it folds over itself (0.7 x the tightest radius within +-24 m), and where each side's
     paved edge (verge) ends: at the barrier on a street layout, else 2.8 m past the white line. The run-off ribbon and the road bed (view3d buildGround) share these. */
  /* s30j: the AVUS Nordkurve (FEATURES brick): on the banking's high side the barrier stands right at the top edge, the real brick lip, blended in with the bank
     (physics walls, run-off and the drawn wall all read this off) */
  if (T.features && T.features.brick && T.BS) { let tbm = 0; for (let i = 0; i < N; i++) tbm = Math.max(tbm, Math.abs(T.BS[i]));
    if (tbm > 0) for (let i = 0; i < N; i++) { const w = Math.abs(T.BS[i]) / tbm; if (!(w > 0)) continue; const s = T.BS[i] > 0 ? 0 : 1, top = HW + BRICK_TOP, o = off[s][i]; if (o > top) off[s][i] = o + (top - o) * Math.min(1, w * 2.5); } }
  const lin = [new Float32Array(N), new Float32Array(N)], edg = [new Float32Array(N), new Float32Array(N)], roE = [new Float32Array(N), new Float32Array(N)];
  for (let s = 0; s < 2; s++) { const sg = s ? -1 : 1; for (let i = 0; i < N; i++) { let mk = 0; for (let k = -12; k <= 12; k++) mk = Math.max(mk, Ks[(i + k + N) % N] * sg); lin[s][i] = mk > 1e-4 ? 0.7 / mk : 1e9;
    const o = (offF || off)[s][i]; edg[s][i] = Math.max(HW + 0.45, Math.min(HW + 2.8, o)); /* s29y: pit-only keeps the full run-off look */ roE[s][i] = Math.max(edg[s][i], Math.min(o - 0.6, lin[s][i])); } }
  T._d3 = { HW, th: theme, thK, Ks, cn, off, outC, corners, brakes, pitSide, nearOther, fold, gap, inFoot, inLane, gdR, gRoom, lin, edg, roE, po, offF };
  return T._d3;
}

/* s29y: the barrier line of his own tracks, tidied. A hand-drawn line turns in short kinks, so a wall set on the inside of a bend further out than the bend's own
   radius (the old check averaged the turn over 8 m and ran BEFORE the pit-lane steps, which push the wall out behind the garages) folded back on itself: loops,
   crossings and walls cutting across the run-off and the track at the pit straight. Here: the real per-sample turn of the line, a wall never deeper than 80% of it
   (else no wall there, like a hairpin apex), then a min + average pass that only ever pulls the wall in, so it follows the track edge with no steps.
   The pit stretch on the pit side is left exactly as the pit code built it, except where it would loop (there it opens). only = a mask: just those samples. */
function wallTidy(T, HW, off, fold, PL, pitSide, only) {
  const N = T.N, st = T.step || 2, th = new Float32Array(N), kap = new Float32Array(N);
  for (let i = 0; i < N; i++) th[i] = Math.atan2(T.TY[i], T.TX[i]);
  for (let i = 0; i < N; i++) { let da = th[(i + 1) % N] - th[(i - 1 + N) % N]; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; kap[i] = da / (2 * st); }
  const inPit = i => { if (!PL) return false; const d = i > N / 2 ? i - N : i; return d >= PL.E0 - 8 && d <= PL.X1 + 8; };
  const guard = (s) => { const sg = s === 0 ? 1 : -1, o = off[s];
    for (let i = 0; i < N; i++) { if (fold[s][i] || (only && !only[s][i]) || (T.Z && T.Z[i] > 0.3)) continue; let k = 0; for (let j = -3; j <= 3; j++) k = Math.max(k, kap[(i + j + N) % N] * sg); if (k < 1e-4) continue;
      const allow = 0.72 / k; if (o[i] <= allow) continue; if (s === pitSide && inPit(i) && !only) { fold[s][i] = 1; continue; } if (only && allow < o[i] * 0.8) { fold[s][i] = 1; continue; } /* pit-only: the inside of a bend stays open grass (no tyre line poking at the apex) */ if (allow >= HW + 1.4) o[i] = allow; else fold[s][i] = 1; } };
  for (let s = 0; s < 2; s++) { guard(s); const o = off[s], fd = fold[s], b = new Float32Array(N), R = only ? 6 : 3, ok = i => !fd[i] && !(only && !only[s][i]) && !(s === pitSide && inPit(i) && !only) && !(T.Z && T.Z[i] > 0.3);
    for (let i = 0; i < N; i++) { if (!ok(i)) { b[i] = o[i]; continue; } let m = o[i]; for (let j = -R; j <= R; j++) { const q = (i + j + N) % N; if (ok(q)) m = Math.min(m, o[q]); } b[i] = m; }
    for (let i = 0; i < N; i++) { if (!ok(i)) continue; let t = 0, n = 0; for (let j = -R; j <= R; j++) { const q = (i + j + N) % N; if (ok(q)) { t += b[q]; n++; } } o[i] = Math.min(o[i], t / n); }
    { const sl = only ? 1.5 : 1.2; for (let pass = 0; pass < 2; pass++) { for (let i = 0; i < 2 * N; i++) { const q = i % N, p = (q - 1 + N) % N; if (ok(q) && ok(p) && o[q] > o[p] + sl) o[q] = o[p] + sl; }
        for (let i = 2 * N; i > 0; i--) { const q = i % N, p = (q + 1) % N; if (ok(q) && ok(p) && o[q] > o[p] + sl) o[q] = o[p] + sl; } } } /* no cliffs: where a wall had to come in (another part of the track close by), it comes in on a ramp, not as a finger poking at the road */
    guard(s);
    if (only) { let i0 = -1; for (let i = 0; i < N; i++) if (fd[i] || !only[s][i]) { i0 = i; break; } if (i0 >= 0) { let run = []; for (let k = 1; k <= N; k++) { const i = (i0 + k) % N; if (only[s][i] && !fd[i]) run.push(i); else { if (run.length && run.length < 10) run.forEach(q => { fd[q] = 1; }); run = []; } } } } /* no short tyre stubs */ }
}
/* s29y: WALLS = PIT ONLY. The barrier stays only along the pit stretch on the pit side (behind the lane and garages; the pit wall itself is the pit code's).
   Everywhere else the line moves out to a far, low tyre line (HW + 24, never nearer another part of the track than its own road: the same test the walls use),
   eased in over 30 m at both ends of the pit stretch. The renderer draws it as tyres, the physics makes it soft. Returns the open-sample mask. */
function poLayout(T, HW, off, fold, nearOther, PL, pitSide) {
  const N = T.N, FAR = HW + 24, po = [new Uint8Array(N), new Uint8Array(N)];
  const dOf = i => i > N / 2 ? i - N : i, inPit = i => { if (!PL) return false; const d = dOf(i); return d >= PL.E0 - 8 && d <= PL.X1 + 8; };
  for (let s = 0; s < 2; s++) { const sg = s === 0 ? 1 : -1, tg = new Float32Array(N);
    for (let i = 0; i < N; i++) { if (s === pitSide && inPit(i)) continue; po[s][i] = 1; const nx = -T.TY[i] * sg, ny = T.TX[i] * sg; let o = FAR;
      for (; o > HW + 3; o -= 1) if (nearOther(T.X[i] + nx * o, T.Y[i] + ny * o, i, o + 30) > o + 2) break;
      for (; o > HW + 3; o -= 1) { const x = T.X[i] + nx * o, y = T.Y[i] + ny * o; let bad = false; for (let j = 0; j < N; j += 2) { let dj = Math.abs(j - i); dj = Math.min(dj, N - dj); if (dj < 14) continue; const ex = T.X[j] - x, ey = T.Y[j] - y; if (ex * ex + ey * ey < (o - 1) * (o - 1)) { bad = true; break; } } if (!bad) break; } /* the same part of the track doubling back (a hairpin's two legs): the line stays on its own side */
      tg[i] = Math.max(o, Math.min(off[s][i], FAR + 6)); }
    for (let i = 0; i < N; i++) if (po[s][i]) { off[s][i] = tg[i]; fold[s][i] = 0; }
    if (s === pitSide && PL) { const ease = (dEdge, dir) => { const e = (dEdge + N) % N, oe = off[s][e]; for (let k = 1; k <= 15; k++) { const i = (dEdge + dir * k + N) % N; if (!po[s][i]) break; off[s][i] = Math.min(off[s][i], oe + (off[s][i] - oe) * k / 15); } };
      ease(PL.E0 - 8, -1); ease(PL.X1 + 8, 1); } }
  return po;
}
function resolveFootprints(T, HW, off, grid, CS, key) {
  const N = T.N, Z = T.Z, X = T.X, Y = T.Y, TX = T.TX, TY = T.TY, floor = HW + 2;
  const inside = (x, y, i, m) => { const gx = Math.floor(x / CS), gy = Math.floor(y / CS);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = grid.get(key(gx + a, gy + b)); if (!L) continue;
      for (const j of L) { let dj = Math.abs(j - i); dj = Math.min(dj, N - dj); if (dj < 40 || (Z && Z[j] > 0.3)) continue;
        const dx = x - X[j], dy = y - Y[j], al = dx * TX[j] + dy * TY[j], lat = -dx * TY[j] + dy * TX[j], tl = 1.15 * (1 + Math.abs(lat * T.K[j])); if (al > tl || al < -tl) continue; // samples fan out on the outside of a curve
        if (Math.abs(lat) < (lat > 0 ? off[0][j] : off[1][j]) + m) { hit = [j, lat]; return true; } } }
    return false; };
  let hit = null;
  const pass = () => { let ch = 0; for (let s = 0; s < 2; s++) { const sg = s === 0 ? 1 : -1;
    for (let i = 0; i < N; i++) { if (Z && Z[i] > 0.3) continue; let o = off[s][i]; const nx = -TY[i] * sg, ny = TX[i] * sg;
      for (let r = floor; r <= o; r += 1) if (inside(X[i] + nx * r, Y[i] + ny * r, i, 1.0)) { o = Math.max(floor, r - 1); break; } // the first footprint the ray meets (not just the end point)
      if (o < off[s][i]) { off[s][i] = o; ch++; }
      if (o <= floor && inside(X[i] + nx * o, Y[i] + ny * o, i, 1.0)) { const [j, lat] = hit, sj = lat > 0 ? 0 : 1, w = Math.max(floor, Math.abs(lat) - 1.0); if (w < off[sj][j]) { off[sj][j] = w; ch++; } } // pinned at the floor: the other part gives way
    } } return ch; };
  let n = 0; for (let it = 0; it < 6 && pass(); it++) n++;
  if (n) for (let s = 0; s < 2; s++) { const a = off[s], b = new Float32Array(N); // keep walls smooth: rolling min, light average, one more pass
    for (let i = 0; i < N; i++) { let m = 1e9; for (let j = -5; j <= 5; j++) m = Math.min(m, a[(i + j + N) % N]); b[i] = m; }
    for (let i = 0; i < N; i++) { let t = 0; for (let j = -2; j <= 2; j++) t += b[(i + j + N) % N]; a[i] = t / 5; } }
  if (n) pass();
}
// ribbon on the ground between per-sample offsets o0(i)..o1(i) (signed, along +n)
export const RUNOFF_SUB = 6; /* s29s: the run-off ribbon is cut into this many lanes across (it can be 35 m wide): it follows the one ground, and the road bed below has the same vertices */
export function stripVar(T, o0, o1, color, y = 0, i0 = 0, i1 = T.N, sub = 1) {
  const pos = [], col = [], ix = [], c = new THREE.Color(), N = T.N;
  for (let ii = i0; ii < i1; ii++) {
    const i = (ii + N) % N, j = (ii + 1 + N) % N;
    const cc = color(i); if (cc == null) continue; c.set(cc);
    const nxi = -T.TY[i], nyi = T.TX[i], nxj = -T.TY[j], nyj = T.TX[j], oi0 = o0(i), oi1 = o1(i), oj0 = o0(j), oj1 = o1(j);
    for (let q = 0; q < sub; q++) { const f0 = q / sub, f1 = (q + 1) / sub, a0 = oi0 + (oi1 - oi0) * f0, a1 = oi0 + (oi1 - oi0) * f1, b0 = oj0 + (oj1 - oj0) * f0, b1 = oj0 + (oj1 - oj0) * f1;
    const A0 = [T.X[i] + nxi * a0, T.Y[i] + nyi * a0], A1 = [T.X[i] + nxi * a1, T.Y[i] + nyi * a1], B0 = [T.X[j] + nxj * b0, T.Y[j] + nyj * b0], B1 = [T.X[j] + nxj * b1, T.Y[j] + nyj * b1];
    pos.push(A0[0], y, A0[1], A1[0], y, A1[1], B1[0], y, B1[1], A0[0], y, A0[1], B1[0], y, B1[1], B0[0], y, B0[1]);
    for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b); ix.push(i, i, j, i, j, j); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aIdx', new THREE.Float32BufferAttribute(ix, 1)); /* s29s: each vertex's lap sample: the renderer lifts it onto the road surface of exactly that stretch (surfZ) */ return g;
}
// vertical wall following signed offset o(i), from y0 to y1, colour per sample; uv.x runs along the track
function wallVar(T, o, y0, y1, color, filter, uvScale = 0.1) {
  const pos = [], col = [], uv = [], nor = [], c = new THREE.Color(), N = T.N; let u = 0;
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N; const ai = o(i), aj = o(j);
    const P0 = [T.X[i] - T.TY[i] * ai, T.Y[i] + T.TX[i] * ai], P1 = [T.X[j] - T.TY[j] * aj, T.Y[j] + T.TX[j] * aj];
    const seg = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]); const u0 = u; u += seg * uvScale;
    if (filter && !filter(i)) continue; const cc = color(i); if (cc == null) continue; c.set(cc);
    const s = Math.sign(ai) || 1, nx = T.TY[i] * s, nz = -T.TX[i] * s; // normal faces the track
    pos.push(P0[0], y0, P0[1], P1[0], y0, P1[1], P1[0], y1, P1[1], P0[0], y0, P0[1], P1[0], y1, P1[1], P0[0], y1, P0[1]);
    uv.push(u0, 0, u, 0, u, 1, u0, 0, u, 1, u0, 1);
    for (let k = 0; k < 6; k++) { col.push(c.r, c.g, c.b); nor.push(nx, 0, nz); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } return t;
}
// merge many transformed geometries (non-indexed) keeping uv + vertex colour
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
class Merge {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; }
  add(geo, color, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, uvRect = null) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); if (!g.attributes.normal) g.computeVertexNormals();
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(sx, sy, sz)); g.applyMatrix4(_m);
    const P = g.attributes.position.array, Nn = g.attributes.normal.array, U = g.attributes.uv ? g.attributes.uv.array : null, CA = color == null && g.attributes.color ? g.attributes.color.array : null; if (!CA) _c.set(color == null ? '#ffffff' : color); /* s29w: color null = keep the geometry's own vertex colours */
    for (let i = 0; i < P.length / 3; i++) {
      this.pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); this.nor.push(Nn[i * 3], Nn[i * 3 + 1], Nn[i * 3 + 2]); if (CA) this.col.push(CA[i * 3], CA[i * 3 + 1], CA[i * 3 + 2]); else this.col.push(_c.r, _c.g, _c.b);
      let u = U ? U[i * 2] : 0, v = U ? U[i * 2 + 1] : 0; if (uvRect) { u = uvRect[0] + u * uvRect[2]; v = uvRect[1] + v * uvRect[3]; } this.uv.push(u, v);
    }
    g.dispose();
  }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); return g; }
  get empty() { return this.pos.length === 0; }
}
const px = (T, i, o) => [T.X[i] - T.TY[i] * o, T.Y[i] + T.TX[i] * o];
const ang = (T, i) => Math.atan2(T.TY[i], T.TX[i]);

// ---------- ground layers (drawn in the no-depth ground pass, ordered by renderOrder) ----------
export const lowAt = (T, i) => !T.Z || T.Z[i] < 0.3;
export const WALL_SKIRT = 2.5; /* s29s: barriers, posts and pit walls reach this far below the ground they stand on */
export function groundLayers(T, HW, theme, sat, groundMat) {
  const D = prepTrack(T, HW, theme), out = [], N = T.N;
  const lo = i => lowAt(T, i);
  const add = (geo, order, opts) => out.push([geo, groundMat(Object.assign({ vertexColors: true }, opts || {})), order]);
  const night = theme.night;
  if (!sat) {
    const gravel = theme.desert ? '#c9b48a' : '#b9ab88', tarm = '#5d5e62', verge = '#6a6b6f';
    for (let s = 0; s < 2; s++) {
      const sg = s === 0 ? 1 : -1, o = D.off[s], oc = D.outC[s], rk = roSide(theme, s);
      // run-off: gravel trap or striped tarmac on the outside of corners, tarmac verge elsewhere (all tarmac on street tracks)
      add(stripVar(T, i => sg * D.edg[s][i], i => sg * D.roE[s][i], i => {
        if (!lo(i)) return null;
        if (rk === 'gravel') return gravel; if (rk === 'grass') return null; if (rk === 'asphalt') return (i >> 3) % 2 ? '#5b5c61' : '#606166'; /* s28g: his run-off */
        if (theme.br && rk === 'auto') return oc[i] > 0.25 ? ((i >> 3) % 2 ? '#56575c' : '#5a5b60') : null; /* s29w: Interlagos run-off is tarmac (grey), grass elsewhere, no gravel beds */
        if (theme.street || rk === 'walls') return (i >> 2) % 2 ? '#56575b' : '#5a5b5f';
        if (oc[i] > 0.25) { if (theme.tarmac) return ((i >> 2) % 2) ? '#4d5f8a' : '#8f3a3a'; return gravel; }
        if (theme.semi) return '#5c5d61';
        return null;
      }, 0, 0, N, RUNOFF_SUB), 1);
      add(stripVar(T, i => sg * (HW + 0.45), i => sg * (theme.br && rk === 'auto' ? Math.min(D.edg[s][i], HW + 3.2) : D.edg[s][i]), i => !lo(i) ? null : theme.street || rk === 'walls' || rk === 'asphalt' ? '#5a5b5f' : rk === 'gravel' ? gravel : theme.br && rk === 'auto' ? '#2f8b47' : verge), 2); /* s29w: Interlagos: the strip past the white line is painted green */
      if (!theme.street && rk === 'auto') add(stripVar(T, i => sg * (HW + 2.8), i => sg * (HW + 3.3), i => lo(i) && oc[i] > 0.25 && !theme.semi ? '#e8e8e8' : null), 2); // runoff edge paint
    }
  }
  return { layers: out, D };
}
export function kerbLayers(T, HW, D, groundMat, theme) {
  const out = [], N = T.N; theme = theme || (T.def ? themeFor(T.def) : {}); if (theme.kb === 'off') return out; /* s28g: KERBS OFF */
  if (theme.kb === 'sausage' && T.chic) for (let s = 0; s < 2; s++) { const sg = s === 0 ? 1 : -1; /* s28g: yellow sausage kerbs on the inside of chicanes */
    out.push([stripVar(T, i => sg * (HW + 1.7), i => sg * (HW + 2.5), i => lowAt(T, i) && T.chic[i] && D.Ks[i] * sg > 0.012 * KS0 ? ((i >> 1) % 2 ? '#ffd200' : '#e8b800') : null), groundMat({ vertexColors: true }), 6]); }
  if (theme.mc && T.esc) { const eg = mcEscGround(T, HW); if (eg) out.push([eg, groundMat({ vertexColors: true }), 2]); } /* s28n: the chicane escape road */
  if (theme.mc) { for (let s = 0; s < 2; s++) { const sg = s === 0 ? 1 : -1; /* s28k: Monaco's kerbs are narrow, at the apexes only; the barriers stand right behind them */
      out.push([stripVar(T, i => sg * (HW + 0.3), i => sg * Math.max(HW + 0.4, Math.min(D.off[s][i] - 0.02, HW + 7)), i => lowAt(T, i) ? ((i >> 2) % 2 ? '#47484d' : '#4a4b50') : null), groundMat({ vertexColors: true }), 2]); /* s28m: the strip between the white line and the armco is street asphalt like the real Monaco (it showed the light-grey map ground) */
      const PLk = window.F1D && window.F1D.PIT, pitS = D.pitSide != null ? D.pitSide : (PLk && PLk.side === -1 ? 1 : 0), xa = PLk && PLk.XM != null ? PLk.XM - 2 : 1e9, xb = PLk && PLk.X1 != null ? PLk.X1 + 6 : -1e9, ea = PLk && PLk.E0 != null ? PLk.E0 - 4 : 1e9, eb = PLk && PLk.E1 != null ? PLk.E1 + 2 : -1e9, inPit = i => { if (s !== pitS) return false; const d = i > N / 2 ? i - N : i; return (d >= xa && d <= xb) || (d >= ea && d <= eb); }; /* s28m: no red/white kerb where the pit exit (and entry) lane runs beside the track: there the real one has only the solid white pit-exit line */
      const chK = i => T.esc && i >= 984 && i <= 1016; /* s28n: the Nouvelle Chicane has big red/white kerbs at both apexes and on the exit of the right-hander */
      out.push([stripVar(T, i => sg * (HW - 0.1), i => sg * (HW + (chK(i) ? 1.5 : 0.75)), i => lowAt(T, i) && !inPit(i) && (D.Ks[i] * sg > (chK(i) ? 0.008 : 0.014) * KS0 || (chK(i) && s === 1 && i >= 1003 && i <= 1013)) ? ((i >> 1) % 2 ? '#e10600' : '#f4f4f4') : null), groundMat({ vertexColors: true }), 5]); } return out; }
  for (let s = 0; s < 2; s++) {
    const sg = s === 0 ? 1 : -1;
    const inside = i => D.Ks[i] * sg > 0.006 * KS0, exit = i => D.outC[s][i] > 0.45;
    const kc = theme.br ? (i => lowAt(T, i) && (inside(i) || exit(i)) ? ((i >> 1) % 2 ? '#1f4ea6' : '#f2f2f2') : null) /* s29w: Interlagos kerbs are blue and white with a yellow / green edge (Brazil's colours) */ : (i => lowAt(T, i) && (inside(i) || exit(i)) ? ((i >> 1) % 2 ? '#e10600' : '#f4f4f4') : null);
    out.push([stripVar(T, i => sg * (HW - 0.15), i => sg * (HW + (inside(i) ? 1.6 : 1.2)), kc), groundMat({ vertexColors: true }), 5]);
    if (theme.br) out.push([stripVar(T, i => sg * (HW + (inside(i) ? 1.6 : 1.2)), i => sg * (HW + (inside(i) ? 2.0 : 1.55)), i => lowAt(T, i) && (inside(i) || exit(i)) ? ((i >> 2) % 2 ? '#f3c300' : '#14913f') : null), groundMat({ vertexColors: true }), 5]);
    // green/flat "sausage" strip beyond apex kerb on tight corners
    out.push([stripVar(T, i => sg * (HW + (theme.br ? 2.0 : 1.6)), i => sg * (HW + 2.4), i => lowAt(T, i) && D.Ks[i] * sg > 0.02 * KS0 ? (theme.br ? '#1f4ea6' : '#2f8f46') : null), groundMat({ vertexColors: true }), 5]);
  }
  return out;
}

/* s28z: real braking-distance boards, 150 / 100 / 50 m before every corner you brake or lift for (the player 7:27 PM Oct 30: "Put the signs by every corner 150 100 50" / "Like irl").
   Corners come from the racing-line speed profile (the same speedProfile the AI and the s28y racing line use, for a reference car), not from curvature alone:
   every local minimum of the target speed that is at least 8 % and 5 m/s (18 km/h) below the speed it was braked/lifted from is a braking corner.
   The distance is measured along the track (T.step = 2 m per sample) to the corner ENTRY = where the braking ends (the target speed is within 4 % of the corner
   speed), i.e. the end of the red braking zone on the s28y line. Boards stand on the outside of the approach (both sides when the stop is heavy after a long
   straight), only between the previous corner's apex (+30 m) and the entry, never on the inside of a bend; boards that would not fit are dropped (e.g. only 50). */
const BRD_CAR = { vmax: 92, acc: 13, grip: 8 * 0.965 * 0.8 };
export function brakePlan(T, D) {
  const N = T.N, st = T.step || 2, F = window.F1D, Ks = D.Ks;
  let v = null;
  try { if (F && F.speedProfile && T.R && T.R.N === N) v = F.speedProfile(T.R, BRD_CAR, true, 35, 0.97); } catch (e) { v = null; }
  if (!v) { v = new Float32Array(N); for (let i = 0; i < N; i++) { let k = 1e-6; for (let j = -3; j <= 3; j++) k = Math.max(k, Math.abs(Ks[(i + j + N) % N])); v[i] = Math.min(92, Math.sqrt(30 / k)); }
    for (let p = 0; p < 2; p++) for (let i = N - 1; i >= 0; i--) { const nx = v[(i + 1) % N]; v[i] = Math.min(v[i], Math.sqrt(nx * nx + 2 * (20 + 0.0028 * nx * nx) * st)); } }
  const at = i => v[((i % N) + N) % N], cs = [];
  for (let m = 0; m < N; m++) { if (!(at(m) < at(m - 1) && at(m) <= at(m + 1))) continue;
    let b = m, n = 0; while (n < N / 2 && at(b - 1) >= at(b) - 1e-4) { b--; n++; }
    const vp = at(b), vm = at(m); if (vp - vm < Math.max(5, 0.08 * vp)) continue;
    let e = b; while (e < m && at(e) > vm + Math.max(1, 0.04 * vm)) e++;
    let ks = 0; for (let j = e; j <= m + 12; j++) ks += Ks[((j % N) + N) % N];
    const ee = ((e % N) + N) % N, dup = cs.find(q => q.e === ee); if (dup) { if (vm < dup.vm) { dup.m = ((m % N) + N) % N; dup.vm = vm; } continue; } /* two minima on one braking zone */
    cs.push({ m: ((m % N) + N) % N, b: ((b % N) + N) % N, e: ee, len: m - b, vp, vm, side: ks > 0 ? 1 : 0 }); }
  cs.sort((a, b) => a.e - b.e);
  for (let k = cs.length - 1; k > 0; k--) { const a = cs[k - 1], b = cs[k]; if (b.e - a.e < 15 || b.e <= a.m) { if (b.vm < a.vm) { a.vm = b.vm; } a.m = Math.max(a.m, b.m); a.vp = Math.max(a.vp, b.vp); cs.splice(k, 1); } } /* one braking zone, two speed minima (a chicane): one set of boards */
  if (cs.length > 1 && cs[0].e + N - cs[cs.length - 1].e < 15) cs.pop();
  const out = [];
  cs.forEach((c, k) => { const pv = cs.length > 1 ? cs[(k - 1 + cs.length) % cs.length] : null;
    const free = pv ? ((c.e - pv.m) % N + N) % N : N; /* samples from the previous apex to this entry */
    const heavy = c.vm < 0.62 * c.vp && c.vp > 70 && free * st > 420;
    c.free = free * st; c.heavy = heavy; c.boards = [];
    [[150, 0], [100, 1], [50, 2]].forEach(([dm, ki]) => { const ds = Math.round(dm / st); if (ds > free - Math.round(30 / st)) return;
      const i = ((c.e - ds) % N + N) % N; c.boards.push([i, ki]);
      for (const s of heavy ? [c.side, 1 - c.side] : [c.side]) { const sg = s === 0 ? 1 : -1; let bend = 0; for (let j = -3; j <= 3; j++) bend = Math.max(bend, Ks[((i + j) % N + N) % N] * sg);
        if (bend > 0.006 * KS0) continue; /* the inside of a bend */ out.push({ i, s, k: ki, c: k }); } }); });
  return { corners: cs, boards: out, v };
}
// ---------- 3D objects ----------
let shared = null;
function sharedTex() {
  if (shared) return shared;
  const fence = canvasTex(64, 64, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(200,205,210,0.85)'; c.lineWidth = 2; for (let k = -64; k < 128; k += 12) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + 64, 64); c.stroke(); c.beginPath(); c.moveTo(k + 64, 0); c.lineTo(k, 64); c.stroke(); } c.fillStyle = 'rgba(190,195,200,1)'; c.fillRect(0, 0, w, 3); }, true);
  const atlas = canvasTex(1024, 512, (c) => {
    SPONSORS.forEach(([t, bg, fg], k) => { const x = (k % 2) * 512, y = Math.floor(k / 2) * 64; c.fillStyle = bg; c.fillRect(x, y, 512, 64); c.fillStyle = fg; c.font = 'italic 900 44px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x + 256, y + 34); });
    /* s28z: braking-distance boards 150 / 100 / 50 (row 4): white board, black bold numbers, thin black outline + red inner stripe like the real ones.
       The cell is square, the board 2.0 x 1.5 m: the numbers are drawn 0.75 x narrower so they look right once stretched. */
    ['150', '100', '50'].forEach((t, k) => { const x = k * 128, y = 256; c.fillStyle = '#141414'; c.fillRect(x, y, 128, 128); c.fillStyle = '#fbfbf8'; c.fillRect(x + 4, y + 4, 120, 120);
      c.fillStyle = '#d4202a'; c.fillRect(x + 8, y + 8, 112, 4); c.fillRect(x + 8, y + 116, 112, 4); c.fillRect(x + 8, y + 8, 3, 112); c.fillRect(x + 117, y + 8, 3, 112);
      c.save(); c.translate(x + 64, y + 69); c.scale(t.length > 2 ? 0.6 : 0.78, 1); c.fillStyle = '#0d0d0d'; c.font = '900 100px Arial, Helvetica, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 0, 0); c.restore(); });
    // crowd (row 5-7, right half)
    const cols = ['#e10600', '#ffd400', '#fff', '#1e5bd8', '#ff8000', '#00a19c', '#111', '#6b6f78', '#c8ccce'];
    c.fillStyle = '#4b505a'; c.fillRect(384, 256, 640, 256); for (let i = 0; i < 9000; i++) { c.fillStyle = cols[i % cols.length]; c.fillRect(384 + Math.random() * 640, 256 + Math.random() * 256, 3, 3); }
    // garage doors (row 6 left)
    c.fillStyle = '#d8dade'; c.fillRect(0, 384, 384, 128); ['#e10600', '#ff8000', '#1b2a6b', '#00d2be', '#00594f', '#0a55a8'].forEach((cl, k) => { c.fillStyle = '#26282d'; c.fillRect(6 + k * 63, 410, 54, 96); c.fillStyle = cl; c.fillRect(6 + k * 63, 392, 54, 14); });
  });
  atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.anisotropy = 8; /* s28z: the distance-board numbers read from further away (three caps it at the GPU's max) */
  const win = canvasTex(64, 128, (c, w, h) => { c.fillStyle = '#d9d4c7'; c.fillRect(0, 0, w, h); for (let y = 6; y < h; y += 16) for (let x = 6; x < w; x += 16) { c.fillStyle = Math.random() < 0.25 ? '#ffe9a8' : '#5b6b7c'; c.fillRect(x, y, 8, 10); } }, true);
  shared = { fence, atlas, win };
  return shared;
}
const R = (k) => { const col = k % 2, row = Math.floor(k / 2); return [col * 0.5, 1 - (row + 1) * 0.125, 0.5, 0.125]; }; // sponsor uv rect
const DIST_UV = k => [k * 0.125 + 0.5 / 1024, 0.25 + 0.5 / 512, 0.125 - 1 / 1024, 0.25 - 1 / 512]; /* s28z: 150 / 100 / 50, inset half a texel */
const DIST_DARK = [1.5 / 1024, 0.34, 1 / 1024, 0.06]; /* s28z: a dark spot in the boards' outline for the backs and legs */
const CROWD_UV = [0.375, 0, 0.625, 0.5];
const GARAGE_UV = [0, 0, 0.375, 0.25];


// ---------- pit building: team garages with livery boards, pit-wall stands with screens, box paint, team names, speed-limit boards ----------
const lum = hex => { const c = new THREE.Color(hex); return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b; };
let pitTexC = null, pitTexK = '';
function pitTex() {
  const TM = (window.F1D && window.F1D.TEAMS) || [];
  { const k = TM.map(t => t.id + t.name + t.c1 + t.c2 + t.codes.join('')).join('|'); /* s25: a 12th team / edited grid repaints the boards */ if (pitTexC && k === pitTexK) return pitTexC; pitTexK = k; }
  // atlas: 16 rows x 64 px, 1024 wide. rows 0-10 team boards; row 12-13 left: PIT/80 sign (256x128), right: screens
  const atlas = canvasTex(1024, 1024, (c) => {
    TM.forEach((t, k) => { const y = k * 64; c.fillStyle = t.c1; c.fillRect(0, y, 1024, 64); c.fillStyle = t.c2; c.fillRect(0, y + 54, 1024, 10); c.fillRect(0, y, 1024, 4);
      const dark = lum(t.c1) > 0.6; c.fillStyle = dark ? '#111' : '#fff'; c.font = 'italic 900 42px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(t.name.toUpperCase(), 512, 31); c.font = 'italic 900 30px Arial'; c.textAlign = 'left'; c.fillText('F1', 20, 31); c.textAlign = 'right'; c.fillText(t.codes.join(' · '), 1004, 31); });
    // PIT / 80 sign (x 0..256, y 768..1024): blue PIT top, red-ring 80 bottom
    c.fillStyle = '#fff'; c.fillRect(0, 768, 128, 256); c.fillStyle = '#1446c8'; c.fillRect(6, 774, 116, 92); c.fillStyle = '#fff'; c.font = '900 56px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('PIT', 64, 822);
    c.fillStyle = '#e10600'; c.beginPath(); c.arc(64, 950, 58, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(64, 950, 44, 0, 7); c.fill(); c.fillStyle = '#111'; c.font = '900 50px Arial'; c.fillText('80', 64, 953);
    // END-of-limit sign (x 128..256)
    c.fillStyle = '#fff'; c.fillRect(128, 768, 128, 256); c.fillStyle = '#1446c8'; c.fillRect(134, 774, 116, 92); c.fillStyle = '#fff'; c.font = '900 56px Arial'; c.fillText('PIT', 192, 822);
    c.fillStyle = '#ddd'; c.beginPath(); c.arc(192, 950, 56, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(192, 950, 46, 0, 7); c.fill(); c.fillStyle = '#888'; c.font = '900 50px Arial'; c.fillText('80', 192, 953);
    c.strokeStyle = '#222'; c.lineWidth = 8; c.beginPath(); c.moveTo(150, 990); c.lineTo(234, 910); c.stroke();
    c.fillStyle = '#fff'; c.fillRect(256, 896, 256, 128); // plain white (untextured parts)
    // timing screens (x 256..512, y 768..896): dark blue with coloured rows
    for (let s = 0; s < 2; s++) { const x0 = 256 + s * 128; c.fillStyle = '#0b1530'; c.fillRect(x0, 768, 128, 128); for (let r = 0; r < 8; r++) { c.fillStyle = ['#ffd200', '#fff', '#3bd16f', '#b14fff', '#fff', '#fff', '#e10600', '#fff'][(r + s * 3) % 8]; c.fillRect(x0 + 8, 778 + r * 14, 30 + ((r * 37 + s * 11) % 70), 7); } }
    // garage interior back wall (x 512..1024, y 768..1024): racks, screens, tool trolleys
    c.fillStyle = '#2a2d33'; c.fillRect(512, 768, 512, 256); c.fillStyle = '#3a3e46'; c.fillRect(512, 960, 512, 64);
    for (let k = 0; k < 6; k++) { c.fillStyle = '#111'; c.fillRect(530 + k * 82, 800, 66, 40); c.fillStyle = k % 2 ? '#1f6fd1' : '#2fb36a'; c.fillRect(534 + k * 82, 804, 58, 32); }
    for (let k = 0; k < 4; k++) { c.fillStyle = '#c33'; c.fillRect(540 + k * 120, 900, 70, 56); c.fillStyle = '#888'; c.fillRect(540 + k * 120, 912, 70, 4); c.fillRect(540 + k * 120, 930, 70, 4); }
  });
  atlas.minFilter = THREE.LinearMipmapLinearFilter;
  // team names painted on the ground (white on transparent), 11 rows
  const GH0 = Math.max(11, TM.length) * 64; /* s25: 12 rows with a 12th team */
  const ground = canvasTex(512, GH0, (c) => { c.clearRect(0, 0, 512, GH0); TM.forEach((t, k) => { c.fillStyle = 'rgba(255,255,255,0.92)'; c.font = '900 46px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t.name.toUpperCase(), 256, k * 64 + 34); }); });
  pitTexC = { atlas, ground };
  return pitTexC;
}
const ROW = k => [0, 1 - (k + 1) / 16, 1, 1 / 16];
// s21: pit lane on its real path (world points PL.LX/LY by signed sample): asphalt ribbon, white edge lines, the painted pit-entry line and the exit blend line on the track
function laneRibbons(T, HW, PL, sg, inR) {
  const N = T.N, ix = d => ((d % N) + N) % N, out = [];
  const pts = []; for (let d = PL.E0; d <= PL.X1; d++) { const i = ix(d); if (isNaN(PL.LX[i])) continue; pts.push({ d, i, x: PL.LX[i], y: PL.LY[i], h: PL.halfA[i], fr: PL.FRn && PL.FRn[i] }); }
  if (pts.length < 3) return out;
  pts.forEach((p, k) => { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)]; let tx = b.x - a.x, ty = b.y - a.y; const L = Math.hypot(tx, ty) || 1; tx /= L; ty /= L; p.nx = -ty * sg; p.ny = tx * sg;
    const i = p.i, dx = p.x - T.X[i], dy = p.y - T.Y[i]; p.lat = (-dx * T.TY[i] + dy * T.TX[i]) * sg; p.alat = dx * T.TX[i] + dy * T.TY[i]; });
  const edge = (p, o) => [p.x + p.nx * o, p.y + p.ny * o];
  const trk = (p, l) => [T.X[p.i] - T.TY[p.i] * l * sg, T.Y[p.i] + T.TX[p.i] * l * sg];
  const nearJ = (x, y, i0) => { let bj = i0, bd = 1e18; for (let o = -60; o <= 60; o++) { const j = ix(i0 + o), dx = x - T.X[j], dy = y - T.Y[j], e = dx * dx + dy * dy; if (e < bd) { bd = e; bj = j; } } return bj; };
  const latJ = (x, y, j) => (-(x - T.X[j]) * T.TY[j] + (y - T.Y[j]) * T.TX[j]) * sg;
  // s21: the gore — between the track edge and the lane where it splits off (entry) and blends back (exit) is asphalt, hatched white like the real thing, so the car never crosses grass
  const gap = p => p.fr ? 1e9 : p.lat - p.h - (HW + 0.5);
  let kG0 = 0; while (kG0 < pts.length && !pts[kG0].fr && gap(pts[kG0]) < 9 && pts[kG0].d - PL.E0 < 170 && pts[kG0].d < PL.E1) kG0++;
  let kG1 = pts.length - 1; while (kG1 > 0 && !pts[kG1].fr && gap(pts[kG1]) < 9 && PL.X1 - pts[kG1].d < 170 && pts[kG1].d > PL.X0) kG1--;
  const inGore = k => k < kG0 || k > kG1;
  PL._gore = [kG0 > 0 ? pts[kG0 - 1].d : null, kG1 < pts.length - 1 ? pts[kG1 + 1].d : null];
  const inner = (p, k) => { if (!p.fr && (p.lat - p.h < HW + 0.5 || inGore(k))) return trk(p, HW + 0.5); const q = edge(p, -p.h), j = nearJ(q[0], q[1], p.i), l = latJ(q[0], q[1], j); if (l < HW + 0.5) return [T.X[j] - T.TY[j] * (HW + 0.5) * sg, T.Y[j] + T.TX[j] * (HW + 0.5) * sg]; return q; }; // the lane never paints over the track
  pts.forEach(p => { if (p.fr) { const q = edge(p, p.h), j = nearJ(q[0], q[1], p.i); p.olat = latJ(q[0], q[1], j); } });
  const F = window.F1D, hR = F && F.hAt && T.hf ? (x, z) => F.hAt(T, x, z) : null; // s21: the lane stands on the road surface (the car drives on it), wherever it runs
  const quads = (A, B, col, y) => { const pos = [], cl = [], c = new THREE.Color(), Y = (x, z) => y + (hR ? hR(x, z) : 0); for (let k = 0; k < A.length - 1; k++) { const cc = col(k); if (!cc) continue; c.set(cc); const a0 = A[k][0], a1 = A[k][1], b0 = B[k][0], b1 = B[k][1], a2 = A[k + 1][0], a3 = A[k + 1][1], b2 = B[k + 1][0], b3 = B[k + 1][1];
      pos.push(a0, Y(a0, a1), a1, b0, Y(b0, b1), b1, b2, Y(b2, b3), b3, a0, Y(a0, a1), a1, b2, Y(b2, b3), b3, a2, Y(a2, a3), a3); for (let q = 0; q < 6; q++) cl.push(c.r, c.g, c.b); }
    const g = new THREE.BufferGeometry(); if (hR) g.userData.road = 1; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); return g; };
  const on = k => inR(pts[k].i) && inR(pts[Math.min(pts.length - 1, k + 1)].i);
  const vis = p => p.fr ? p.olat > HW + 0.8 : p.lat + p.h > HW + 0.6;
  out.push(quads(pts.map(inner), pts.map(p => edge(p, p.h)), k => on(k) && vis(pts[k]) && vis(pts[k + 1]) ? '#3a3b40' : null, 0.03));
  { const pos = [], Y = (x, z) => 0.056 + (hR ? hR(x, z) : 0), seg = (a, b, w) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, nx = -dz / L * w, nz = dx / L * w; const A0 = [a[0] - nx, a[1] - nz], A1 = [a[0] + nx, a[1] + nz], B0 = [b[0] - nx, b[1] - nz], B1 = [b[0] + nx, b[1] + nz]; pos.push(A0[0], Y(A0[0], A0[1]), A0[1], B0[0], Y(B0[0], B0[1]), B0[1], B1[0], Y(B1[0], B1[1]), B1[1], A0[0], Y(A0[0], A0[1]), A0[1], B1[0], Y(B1[0], B1[1]), B1[1], A1[0], Y(A1[0], A1[1]), A1[1]); };
    for (let k = 0; k + 3 < pts.length; k += 5) { if (!inGore(k) || !inGore(k + 3) || !on(k)) continue; const p = pts[k], q = pts[k + 3]; if (gap(p) < 1.2 || gap(q) < 1.2) continue; const ent = k < kG0; const a = trk(ent ? p : q, HW + 0.8), b = edge(ent ? q : p, -q.h + 0.3); seg(a, b, 0.18); }
    if (pos.length) { const gg = new THREE.BufferGeometry(); if (hR) gg.userData.road = 1; gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const cl = []; for (let q = 0; q < pos.length / 3; q++) cl.push(0.95, 0.95, 0.95); gg.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); gg.userData.paint = 1; out.push(gg); } }
  // outer white edge line
  out.push(quads(pts.map(p => edge(p, p.h - 0.25)), pts.map(p => edge(p, p.h)), k => on(k) && (pts[k].fr || pts[k].lat + pts[k].h > HW + 0.8) ? '#f4f4f4' : null, 0.05));
  // inner white line = the pit-entry line / exit blend line: drawn from where it is 1.6 m inside the track edge, so it visibly leaves (and rejoins) the track
  const inl = p => p.fr ? -p.h : Math.max(-p.h, HW - 1.6 - p.lat); // offset of the painted line from the lane centre
  const paint = k => { const p = pts[k]; return p.fr || p.lat - p.h > HW - 1.6; };
  { const g = quads(pts.map(p => edge(p, inl(p))), pts.map(p => edge(p, inl(p) + 0.3)), k => on(k) && paint(k) && paint(k + 1) ? '#f4f4f4' : null, 0.055); g.userData.paint = 1; out.push(g); }
  // the solid line carries on along the track edge before the split (entry) and after the merge (blend line), like the real paint
  let kE = pts.findIndex((p, k) => paint(k)), kX = -1; for (let k = pts.length - 1; k >= 0; k--) if (paint(k)) { kX = k; break; }
  const ln = (d0, d1) => { const a = [], b = []; for (let d = d0; d <= d1; d++) { const i = ix(d); a.push([T.X[i] - T.TY[i] * (HW - 1.6) * sg, T.Y[i] + T.TX[i] * (HW - 1.6) * sg]); b.push([T.X[i] - T.TY[i] * (HW - 1.3) * sg, T.Y[i] + T.TX[i] * (HW - 1.3) * sg]); } return quads(a, b, () => '#f4f4f4', 0.055); };
  if (kE >= 0) { const d = pts[kE].d, g = ln(d - 18, d); g.userData.paint = 1; out.push(g); }
  if (kX >= 0 && !PL.tun) { const d = pts[kX].d, g = ln(d, d + 30); g.userData.paint = 1; out.push(g); }
  return out;
}
// s21: the free part of a pit lane (inside a corner) gets its own concrete wall on the far side, never across the lane or on the track
function laneWalls(T, HW, PL, sg, D) {
  const N = T.N, ix = d => ((d % N) + N) % N; if (!PL.LX || !PL.FRn) return null;
  const pos = [], nor = [];
  let prev = null;
  const core = d => { for (let e = -14; e <= 14; e += 2) if (!PL.FR[ix(d + e)]) return false; return true; }; // not where the lane is still peeling off the track
  for (let d = PL.E0; d <= PL.X1; d++) { const i = ix(d), j = ix(d + 1); if (!core(d) || !core(d + 1) || isNaN(PL.LX[i]) || isNaN(PL.LX[j])) { prev = null; continue; }
    const tx = PL.LX[j] - PL.LX[i], ty = PL.LY[j] - PL.LY[i], L = Math.hypot(tx, ty) || 1, nx = -ty / L * sg, ny = tx / L * sg, o = PL.halfA[i] + 2.2;
    const a = [PL.LX[i] + nx * o, PL.LY[i] + ny * o], b = [PL.LX[j] + nx * o, PL.LY[j] + ny * o];
    if (D.nearOther(a[0], a[1], -99999, 30) < HW + 2.5 || D.nearOther(b[0], b[1], -99999, 30) < HW + 2.5) continue;
    const F = window.F1D, ha = F && F.hAt && T.hf ? F.hAt(T, a[0], a[1]) : 0, hb = F && F.hAt && T.hf ? F.hAt(T, b[0], b[1]) : 0;
    pos.push(a[0], ha - WALL_SKIRT, a[1], b[0], hb - WALL_SKIRT, b[1], b[0], hb + 1.1, b[1], a[0], ha - WALL_SKIRT, a[1], b[0], hb + 1.1, b[1], a[0], ha + 1.1, a[1]); /* s29s: skirt */ for (let q = 0; q < 6; q++) nor.push(-nx, 0, -ny); }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: '#d9dbde', side: THREE.DoubleSide })); m.name = 'pitLaneWall'; if (window.F1D && window.F1D.hAt && T.hf) m.userData.noLift = true; return m;
}
function buildPitArea(T, HW, D, sg, gr, night) {
  const N = T.N, TM = (window.F1D && window.F1D.TEAMS) || [], PL = window.F1D && window.F1D.PIT; if (!PL || N <= 800) return;
  const tx = pitTex(), M = new Merge(), Lit = new Merge(), _add = M.add.bind(M), WHITE = [0.27, 0.01, 0.2, 0.1];
  M.add = (g, c, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, uv = null) => _add(g, c, x, y, z, ry, sx, sy, sz, uv || WHITE);
  const box = new THREE.BoxGeometry(1, 1, 1); const quad = new THREE.PlaneGeometry(1, 1);
  const F = HW + (PL.F || 17), DEPTH = PL.GD || 10, G0 = PL.G0 != null ? PL.G0 : PIT_G0, G1 = PL.G1 != null ? PL.G1 : PIT_G1, BS0 = PL.BS || 8, BS = TM.length > 11 ? BS0 * 10 / (TM.length - 1) : BS0, Wl = PL.W || 4; /* s25: 12 teams share the box stretch */ // garage front line, depth
  const frame = (d, o) => { const i = (Math.round(d) + N) % N, p = px(T, i, sg * o), nx = -T.TY[i] * sg, ny = T.TX[i] * sg; return { i, p, yaw: Math.atan2(nx, ny), face: Math.atan2(-nx, -ny) }; };
  // ground: concrete between the pit wall and the garages, painted boxes, team names
  const g = [], gm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  g.push(stripVar(T, () => sg * (HW + Wl + 0.2), () => sg * (F + 0.2), () => '#6e7075', 0.022, G0 - 4, G1 + 4));
  g.push(stripVar(T, () => sg * (HW + (PL.fast + PL.box) / 2 - 0.1), () => sg * (HW + (PL.fast + PL.box) / 2 + 0.1), () => '#f4f4f4', 0.052, G0, G1)); // working-lane line
  TM.forEach(tm => { const b = window.F1D.boxIdx(tm), L0 = HW + PL.box - 1.6, L1 = HW + PL.box + 1.6;
    g.push(stripVar(T, () => sg * L0, () => sg * (L0 + 0.22), () => '#ffffff', 0.056, b - 3, b + 3));
    g.push(stripVar(T, () => sg * (L1 - 0.22), () => sg * L1, () => '#ffffff', 0.056, b - 3, b + 3));
    g.push(stripVar(T, () => sg * L0, () => sg * L1, () => '#ffffff', 0.056, b - 3, b - 2));
    g.push(stripVar(T, () => sg * L0, () => sg * L1, () => '#ffffff', 0.056, b + 2, b + 3));
    g.push(stripVar(T, () => sg * (HW + PL.box - 0.15), () => sg * (HW + PL.box + 0.15), () => '#ffd200', 0.058, b - 1, b)); // front-jack mark
  });
  g.forEach(x => gr.add(new THREE.Mesh(x, gm)));
  const names = new Merge();
  TM.forEach((tm, k) => { const b = window.F1D.boxIdx(tm), f = frame(b, F - 1.6); const q = quad.clone().rotateX(-Math.PI / 2); names.add(q, '#ffffff', f.p[0], 0.06, f.p[1], f.yaw + Math.PI, BS * 1.5, 1, 1.5, [0, 1 - (k + 1) * 64 / (Math.max(11, TM.length) * 64), 1, 64 / (Math.max(11, TM.length) * 64)]); });
  gr.add(new THREE.Mesh(names.build(), new THREE.MeshBasicMaterial({ map: tx.ground, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
  // garages: one bay per team, centred on its box
  const slots = []; TM.forEach((tm, k) => slots.push({ tm, k, b: window.F1D.boxIdx(tm) }));
  for (let d = G0; d <= G1; d += 4) if (!slots.some(s => Math.abs(s.b - d) < BS / 2 + 1.9)) slots.push({ tm: null, b: d, w: 8 }); // hospitality/plain units at the ends
  const GH = DEPTH < 7 ? 5.5 : 8; // s12: low, shallow garages where the paddock is cramped (Monaco)
  slots.forEach(s => {
    const w = s.tm ? BS * 2 - 0.4 : 7.6, c1 = s.tm ? s.tm.c1 : '#9aa0a8';
    let dep = DEPTH; if (D.gRoom) { for (let e = -BS / 2; e <= BS / 2; e++) dep = Math.min(dep, D.gRoom(s.b + e)); } // s12b: shallower where another part of the track is close behind
    if (dep < 2.5) { if (!s.tm) return; dep = 2.5; }
    const f = frame(s.b, F + dep / 2), fr = frame(s.b, F + 0.02);
    M.add(box, '#e6e8ec', f.p[0], GH / 2, f.p[1], f.yaw, w, GH, dep); // shell
    M.add(box, '#cfd3d8', f.p[0], GH + 0.25, f.p[1], f.yaw, w + 0.2, 0.5, dep + 0.4); // roof lip
    if (!s.tm) { M.add(quad, '#5b6b7c', fr.p[0], 3.6, fr.p[1], fr.face, w - 1, 3, 1); return; }
    const op = frame(s.b, F - 0.03), bd = frame(s.b, F - 0.08);
    M.add(quad, '#ffffff', op.p[0], Math.min(2.6, GH / 2 - 0.6), op.p[1], op.face, w - 2.4, Math.min(5.2, GH - 2.2), 1, [0.5, 0, 0.5, 0.25]); // open bay: interior back wall texture
    const pz = BS / 2 - 0.25; M.add(box, c1, frame(s.b - pz, F - 0.1).p[0], GH / 2, frame(s.b - pz, F - 0.1).p[1], f.yaw, 1.1, GH, 0.25); // team-colour pillars
    M.add(box, c1, frame(s.b + pz, F - 0.1).p[0], GH / 2, frame(s.b + pz, F - 0.1).p[1], f.yaw, 1.1, GH, 0.25);
    Lit.add(quad, '#ffffff', bd.p[0], GH - 1.7, bd.p[1], bd.face, w - 0.6, 1.7, 1, ROW(s.k)); // livery board with team name
    const fl = frame(s.b, F - 0.06); M.add(quad.clone().rotateX(-Math.PI / 2), '#3a3d44', fl.p[0], 0.07, fl.p[1], f.yaw, w - 2.6, 1, 0.6); // garage floor edge
  });
  if (T.def && T.def.id === 'mc-1929') { try { /* s28m: Monaco: the backs and ends of the pit garages face the swimming-pool road and Rascasse; they were plain grey walls (his "grey wall" at 1:05). Now they read as the real paddock buildings: cream / ochre facades with shutters and balconies, shopfronts at street level */
    const B = mcBuilder(night), st = T.step || 2, cols = ['#efe2c6', '#e8cf9f', '#f2d9c4', '#e9dcc0'];
    slots.forEach((s, n) => { const w = s.tm ? BS * 2 - 0.4 : 7.6; let dep = DEPTH; if (D.gRoom) { for (let e = -BS / 2; e <= BS / 2; e++) dep = Math.min(dep, D.gRoom(s.b + e)); } if (dep < 2.5) { if (!s.tm) return; dep = 2.5; }
      const h = w / 2 / st, o1 = F + dep + 0.06, o0 = F + 0.4, a = frame(s.b - h, o1).p, e = frame(s.b + h, o1).p, a0 = frame(s.b - h, o0).p, e0 = frame(s.b + h, o0).p, col = cols[n % cols.length];
      B.quad(B.F, a, e, 0, 0, GH + 0.5, GH + 0.5, col, 6, 3, 0, 0); B.quad(B.F, a0, a, 0, 0, GH + 0.5, GH + 0.5, col, 6, 3, 0, 0); B.quad(B.F, e, e0, 0, 0, GH + 0.5, GH + 0.5, col, 6, 3, 0, 0); });
    B.meshes(gr, mcTex(), null, 'mcPitBack'); } catch (e) { console.warn('mc pit back', e); } }
  // pit-wall stands: one per team on the wall, roof in team colour with name, bank of screens facing the track
  const laE = d => { const i = ((Math.round(d) % N) + N) % N; return PL.latA && PL.N === N ? PL.latA[i] - PL.halfA[i] : HW + PL.lane - PL.half; }; // lane inner edge
  if (PL.fast - Wl >= 3.5) TM.forEach((tm, k) => { const b = window.F1D.boxIdx(tm), f = frame(b, HW + Wl + 0.7), roofO = frame(b, HW + Wl + 0.1);
    for (let e = -3; e <= 3; e++) if (laE(b + e) < HW + Wl + 1.8) return; // s12b: no stand where the lane still bends in toward the wall
    M.add(box, '#30333a', f.p[0], 0.9, f.p[1], f.yaw, 6.2, 1.8, 1.6); // platform
    for (const z of [-2.6, 2.6]) { const q = frame(b + z / 2, HW + Wl + 0.7); M.add(box, '#555a63', q.p[0], 2.4, q.p[1], 0, 0.18, 2.4, 0.18); }
    M.add(box, tm.c1, roofO.p[0], 3.7, roofO.p[1], f.yaw, 6.6, 0.25, 2.8); // roof
    Lit.add(quad, '#ffffff', frame(b, HW + Wl + 1.52).p[0], 3.25, frame(b, HW + Wl + 1.52).p[1], frame(b, HW + Wl + 1.52).yaw, 6.4, 0.75, 1, ROW(k)); // name board facing the lane
    const sc = frame(b, HW + Wl + 0.15); Lit.add(quad, '#ffffff', sc.p[0], 2.35, sc.p[1], sc.yaw + Math.PI, 2.4, 1, 1, [0.25, 0.125, 0.125, 0.125]); // screens facing the track
    const sc2 = frame(b + 1.5, HW + Wl + 0.15); Lit.add(quad, '#ffffff', sc2.p[0], 2.35, sc2.p[1], sc2.yaw + Math.PI, 2.4, 1, 1, [0.375, 0.125, 0.125, 0.125]);
    for (const z of [-1.8, 0, 1.8]) { const q = frame(b + z / 2, HW + Wl + 1.0); M.add(box, tm.c1, q.p[0], 2.15, q.p[1], 0, 0.5, 0.7, 0.45); M.add(box, '#1b1b1f', q.p[0], 2.72, q.p[1], 0, 0.36, 0.36, 0.36); } // engineers
  });
  // pit wall itself (concrete with a fence on top) + debris fence
  const wall = wallVar(T, () => sg * (HW + Wl), 0, 1.25, i => (PL.wallA ? PL.wallA[i] : (() => { const d = (i > N / 2 ? i - N : i); return d > G0 - 8 && d < G1 + 6; })()) ? '#d9dbde' : null); /* s12: the whole length, entry road → merge */ gr.add(new THREE.Mesh(wall, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  if (T.def && T.def.id === 'mc-1929') { /* s28m: Monaco: a tall debris fence on the pit wall like the real one, so the pit lane, the stands and the cars in it read as clearly off the track */ const onW = i => (PL.wallA ? PL.wallA[i] : (() => { const d = (i > N / 2 ? i - N : i); return d > G0 - 8 && d < G1 + 6; })()); const fg = wallVar(T, () => sg * (HW + Wl), 1.25, 4.4, i => onW(i) ? '#ffffff' : null, null, 0.25); const fm = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ map: sharedTex().fence, transparent: true, opacity: 0.85, alphaTest: 0.25, side: THREE.DoubleSide, depthWrite: false, vertexColors: true, color: night ? 0x777777 : 0xffffff })); fm.renderOrder = 2; fm.name = 'mcPitFence'; gr.add(fm);
    const pp = []; for (let i = 0; i < N; i += 3) if (onW(i)) pp.push(px(T, i, sg * (HW + Wl))); if (pp.length) { const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 3.3, 0.14).translate(0, 1.25 + 1.65, 0), new THREE.MeshLambertMaterial({ color: 0x8d9298 }), pp.length); const m4 = new THREE.Matrix4(); pp.forEach((p, k) => { m4.makeTranslation(p[0], 0, p[1]); im.setMatrixAt(k, m4); }); gr.add(im); } }
  // speed-limit boards: PIT 80 at the speed line, end-of-limit after the exit line (both sides of the lane), facing the cars
  const sign = (d, o, uv) => { const f = frame(d, o), i = f.i, yaw = Math.atan2(-T.TX[i], -T.TY[i]); M.add(box, '#8d9298', f.p[0], 1.5, f.p[1], 0, 0.14, 3, 0.14); Lit.add(quad, '#ffffff', f.p[0] - T.TX[i] * 0.09, 3.6, f.p[1] - T.TY[i] * 0.09, yaw, 1.4, 2.8, 1, uv); };
  const sgnPit = [0, 0, 0.125, 0.25], sgnEnd = [0.125, 0, 0.125, 0.25];
  const ixl = d => ((Math.round(d) % N) + N) % N, la = d => PL.latA && PL.N === N ? PL.latA[ixl(d)] : HW + PL.lane, ha = d => PL.halfA && PL.N === N ? PL.halfA[ixl(d)] : PL.half; // s12b: signs beside the real lane edge, never in it
  sign(PL.E1 - 1, la(PL.E1 - 1) + ha(PL.E1 - 1) + 1.6, sgnPit); { let e = 1e9; for (let d = PL.E1 - 4; d <= PL.E1 + 2; d++) e = Math.min(e, la(d) - ha(d)); if (e - 1.4 > HW + 0.9) sign(PL.E1 - 1, e - 1.4, sgnPit); }
  sign(PL.X0 + 1, la(PL.X0 + 1) + ha(PL.X0 + 1) + 1.6, sgnEnd);
  const mesh = new THREE.Mesh(M.build(), new THREE.MeshLambertMaterial({ vertexColors: true, map: tx.atlas, side: THREE.DoubleSide })); gr.add(mesh);
  const lit = new THREE.Mesh(Lit.build(), new THREE.MeshBasicMaterial({ map: tx.atlas, side: THREE.DoubleSide, color: night ? 0xffffff : 0xf4f4f4 })); gr.add(lit);
}

/* ---------- s28l: Monaco pass 2 (the player: "Fix every part every turn like irl"): facade / shopfront / board / marshal-number textures, a small merged-geometry builder ---------- */
let _mcTx = null;
const MC_BRD = [['CHRONO RIVIERA', '#0b3d2e', '#d9c27c'], ['AZUR FUEL', '#c8102e', '#ffffff'], ['MONTE TEMPS', '#111111', '#f0f0f0'], ['PORT HERCULE', '#ffffff', '#0a2a5c'], ['GRAND TOURISME', '#ffd200', '#111111'], ['PRESTIGE WATCHES', '#1a1a1a', '#c9a54b'], ['LIGURIA OIL', '#00843d', '#ffd200'], ["COTE D'AZUR", '#0a5aa8', '#ffffff']];
function mcTex() { if (_mcTx) return _mcTx;
  const mk = (w, h, draw, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  /* one tile = 6 m x one 3 m floor: two windows with open green shutters, a balcony rail, a cornice line (tinted by the wall colour) */
  const fac = mk(128, 64, x => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, 128, 64); x.fillStyle = '#e4ddd0'; x.fillRect(0, 0, 128, 2); x.fillRect(0, 62, 128, 2);
    for (const wx of [32, 96]) { x.fillStyle = '#7f9c7c'; x.fillRect(wx - 21, 11, 8, 37); x.fillRect(wx + 13, 11, 8, 37); x.fillStyle = 'rgba(0,0,0,0.22)'; for (let yy = 13; yy < 47; yy += 3) { x.fillRect(wx - 20, yy, 6, 1); x.fillRect(wx + 14, yy, 6, 1); }
      x.fillStyle = '#2e3944'; x.fillRect(wx - 12, 11, 24, 37); x.fillStyle = '#56697a'; x.fillRect(wx - 12, 11, 24, 7); x.fillStyle = '#f6f2ea'; x.fillRect(wx - 1, 11, 2, 37); x.fillRect(wx - 14, 7, 28, 4);
      x.fillStyle = '#cfc8ba'; x.fillRect(wx - 17, 48, 34, 3); x.fillStyle = '#262626'; x.fillRect(wx - 17, 37, 34, 2); for (let bx = wx - 17; bx <= wx + 16; bx += 3) x.fillRect(bx, 37, 1, 11); } }, true);
  /* one tile = 6 m x 4 m street level: striped awning, lit shop window, door */
  const shop = mk(128, 64, x => { x.fillStyle = '#f2ece2'; x.fillRect(0, 0, 128, 64); x.fillStyle = '#1d1d1d'; x.fillRect(0, 22, 128, 3);
    for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? '#ffffff' : '#a3263b'; x.fillRect(k * 16, 6, 16, 11); x.beginPath(); x.arc(k * 16 + 8, 17, 8, 0, Math.PI); x.fill(); }
    x.fillStyle = '#1f252c'; x.fillRect(6, 27, 76, 37); const g = x.createLinearGradient(0, 27, 0, 64); g.addColorStop(0, '#e2b878'); g.addColorStop(1, '#7a5634'); x.fillStyle = g; x.fillRect(9, 30, 70, 34);
    x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(9, 30, 70, 6); x.fillStyle = '#3d2b1f'; x.fillRect(92, 28, 28, 36); x.fillStyle = '#c9a66b'; x.fillRect(103, 44, 2, 6); }, true);
  /* trackside boards: made-up watch / fuel style names (8 rows) */
  const brd = mk(512, 512, x => MC_BRD.forEach(([t, b, f], k) => { x.fillStyle = b; x.fillRect(0, k * 64, 512, 64); x.fillStyle = f; x.fillRect(0, k * 64, 512, 3); x.font = 'bold 38px Arial, Helvetica, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 256, k * 64 + 34, 490); }), false);
  /* marshal post numbers 1-25 (white plate, orange frame) */
  const num = mk(320, 320, x => { for (let k = 0; k < 25; k++) { const cx = (k % 5) * 64, cy = (k / 5 | 0) * 64; x.fillStyle = '#ff7a00'; x.fillRect(cx, cy, 64, 64); x.fillStyle = '#ffffff'; x.fillRect(cx + 5, cy + 5, 54, 54); x.fillStyle = '#111111'; x.font = 'bold 36px Arial, Helvetica, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(k + 1), cx + 32, cy + 35); } }, false);
  return (_mcTx = { fac, shop, brd, num }); }
/* s28n: the Nouvelle Chicane escape road (Monaco): Avenue J. F. Kennedy straight on from the left-hander, then the slip road back onto the track after the chicane.
   T.esc = { s: [{ hw, p: [x, y, ...] }], gap } (game.js TRACK_FIX). Ground: asphalt + red/white painted run-off at its mouth. Walls: armco along both edges, a tyre wall across the end, polystyrene blocks in the slip road. */
function mcNearTrack(T, x, y) { let b = 1e18; for (let i = 0; i < T.N; i += 2) { const d = (x - T.X[i]) ** 2 + (y - T.Y[i]) ** 2; if (d < b) b = d; } return Math.sqrt(b); }
function mcEscGround(T, HW) {
  const E = T.esc, pos = [], col = [], c = new THREE.Color(); if (!E) return null;
  E.s.forEach((s, si) => { const p = s.p, n = p.length / 2; let arc = 0;
    for (let k = 0; k < n - 1; k++) { const ax = p[2 * k], ay = p[2 * k + 1], bx = p[2 * k + 2], by = p[2 * k + 3], L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy, ny = ux, m = Math.max(1, Math.ceil(L / 1.5));
      for (let q = 0; q < m; q++) { const t0 = q / m, t1 = (q + 1) / m, x0 = ax + (bx - ax) * t0, y0 = ay + (by - ay) * t0, x1 = ax + (bx - ax) * t1, y1 = ay + (by - ay) * t1, a = arc + L * t0, w = s.hw + 0.35;
        if (mcNearTrack(T, (x0 + x1) / 2, (y0 + y1) / 2) < HW + 0.4) continue; /* the track itself draws its own road there */
        const paint = si === 0 && a > 6 && a < 30 ? ((Math.floor(a / 2.2) % 2) ? '#f2f2f2' : '#d4202a') : '#4a4b50'; c.set(paint);
        const xs = [x0 + nx * w, x0 - nx * w, x1 - nx * w, x1 + nx * w], ys = [y0 + ny * w, y0 - ny * w, y1 - ny * w, y1 + ny * w];
        for (const v of [0, 1, 2, 0, 2, 3]) { pos.push(xs[v], 0, ys[v]); col.push(c.r, c.g, c.b); } }
      arc += L; } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
function mcEscWalls(T, HW, walls) {
  const E = T.esc; if (!E) return 0; const box = new THREE.BoxGeometry(1, 1, 1); let n = 0;
  const seg = (ax, ay, bx, by, h, th, colr) => { const L = Math.hypot(bx - ax, by - ay); if (L < 0.2) return; walls.add(box, colr, (ax + bx) / 2, h / 2, (ay + by) / 2, -Math.atan2(by - ay, bx - ax), L, h, th); n++; };
  E.s.forEach((s, si) => { const p = s.p, np = p.length / 2;
    for (const side of [1, -1]) { for (let k = 0; k < np - 1; k++) { const ax = p[2 * k], ay = p[2 * k + 1], bx = p[2 * k + 2], by = p[2 * k + 3], L = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / L, ny = (bx - ax) / L, o = (s.hw + 0.5) * side, m = Math.max(1, Math.ceil(L / 3));
        for (let q = 0; q < m; q++) { const x0 = ax + (bx - ax) * q / m + nx * o, y0 = ay + (by - ay) * q / m + ny * o, x1 = ax + (bx - ax) * (q + 1) / m + nx * o, y1 = ay + (by - ay) * (q + 1) / m + ny * o, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
          if (mcNearTrack(T, mx, my) < HW + 2.2) continue; /* open where it meets the track */
          let inOther = false; E.s.forEach((s2, sj) => { if (sj === si) return; const p2 = s2.p; for (let r = 0; r + 3 < p2.length; r += 2) { const ex = p2[r + 2] - p2[r], ey = p2[r + 3] - p2[r + 1], t = Math.max(0, Math.min(1, ((mx - p2[r]) * ex + (my - p2[r + 1]) * ey) / (ex * ex + ey * ey))); if (Math.hypot(mx - p2[r] - ex * t, my - p2[r + 1] - ey * t) < s2.hw + 0.3) inOther = true; } });
          if (inOther) continue; /* the slip road opens off the main escape road */
          seg(x0, y0, x1, y1, 1.0, 0.3, ((q + k) % 6) === 0 ? '#d7dadd' : '#aeb4ba'); seg(x0, y0, x1, y1, 0.32, 0.36, '#7d858d'); } } }
    if (si === 0) { /* tyre wall across the far end */ const k = np - 2, ax = p[2 * k], ay = p[2 * k + 1], bx = p[2 * k + 2], by = p[2 * k + 3], L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy, ny = ux, cx = bx + ux * 0.6, cy = by + uy * 0.6;
      for (let r = 0; r < 3; r++) for (let t = -s.hw - 0.4; t <= s.hw + 0.4; t += 0.75) walls.add(new THREE.CylinderGeometry(0.36, 0.36, 0.3, 10), (Math.floor((t + 9) / 0.75) + r) % 3 === 0 ? '#e8e8e8' : '#1c1c1e', cx + nx * t + ux * r * 0.05, 0.15 + r * 0.3, cy + ny * t + uy * r * 0.05); }
    if (si === 1) { /* polystyrene blocks in the slip road: the car has to weave round them to rejoin */ const ax = p[0], ay = p[1], bx = p[2], by = p[3], L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy, ny = ux;
      [[0.35, 1], [0.6, -1], [0.85, 1]].forEach(([f, sd]) => { const cx = ax + (bx - ax) * f + nx * sd * (s.hw - 1.0), cy = ay + (by - ay) * f + ny * sd * (s.hw - 1.0), ry = -Math.atan2(uy, ux);
        walls.add(box, '#f4f4f4', cx, 0.45, cy, ry, 1.6, 0.9, 1.0); walls.add(box, '#d4202a', cx, 0.62, cy, ry, 1.62, 0.22, 1.02); n++; }); }
  });
  return n;
}
const MC_TYRE = [[34, 74, 1], [488, 526, 1], [999, 1014, 1], [1396, 1420, 1]]; /* s28n: the chicane's tyre wall is on the outside of the right-hander; the left-hander's outside is the open escape road (track3d mcEscape) */ /* s28l: [from, to, side 0 = right / 1 = left] Sainte Devote, Mirabeau, Nouvelle Chicane, Rascasse */
const MC_LOWF = [[330, 440], [1080, 1400]];
const MC_GBACK = [1306, 1342, 1.6, 4.5]; /* s28o: [from, to, metres past the edge, s28p: the real half width it is measured from] the pool-to-Rascasse road's wall on the pit-garage side (side 0) */
const MC_WIDE = [[985, 1040, 4.6], [1110, 1170, 3.6], [1195, 1345, 3.8], [380, 425, 3.2], [505, 545, 3.2], [40, 90, 3.2]]; /* s28l: [from, to, metres past the edge] a little more room where the cars arrive fast: the chicanes, Tabac, the pool, Casino, Mirabeau, Ste Devote exit */
const MC_STANDS = [[20, 1, 60], [1100, 0, 60], [1215, 1, 70], [1290, 1, 50], [1385, 0, 40], [1590, 0, 80]];
const mcBrdUV = k => { const a = [0, 1 - ((k % 8) + 1) / 8, 1, 1 / 8]; a.mc = 1; return a; };
const mcNumUV = k => [(k % 5) / 5, 1 - ((k / 5 | 0) % 5 + 1) / 5, 1 / 5, 1 / 5];
function mcBuilder(night) {
  const F = { p: [], u: [], c: [] }, Sh = { p: [], u: [], c: [] }, Pl = { p: [], c: [] }, M = new Merge(), cc = new THREE.Color();
  const dk = col => night ? '#' + new THREE.Color(col).multiplyScalar(0.55).getHexString() : col;
  const v = (B, x, y, z, u, w, col) => { B.p.push(x, y, z); if (B.u) B.u.push(u, w); cc.set(col); if (night) cc.multiplyScalar(0.55); B.c.push(cc.r, cc.g, cc.b); };
  const quad = (B, a, e, ya, ye, ta, te, col, tw, th, u0, v0) => { const L = Math.hypot(e[0] - a[0], e[1] - a[1]); if (L < 0.05) return u0; const u1 = u0 + L / tw;
    v(B, a[0], ya, a[1], u0, (ya - v0) / th, col); v(B, e[0], ye, e[1], u1, (ye - v0) / th, col); v(B, e[0], te, e[1], u1, (te - v0) / th, col);
    v(B, a[0], ya, a[1], u0, (ya - v0) / th, col); v(B, e[0], te, e[1], u1, (te - v0) / th, col); v(B, a[0], ta, a[1], u0, (ta - v0) / th, col); return u1; };
  const tri = (a, b, c2, col) => { for (const q of [a, b, c2]) v(Pl, q[0], q[1], q[2], 0, 0, col); };
  /* a prism on a footprint ring [[x,z],...] from base (a number, or one per vertex) to top; o.shop(a, e) = a shopfront band at street level on that edge */
  const prism = (P, base, top, col, roofCol, o) => { o = o || {}; const n = P.length, tw = o.tw || 6, th = o.th || 3; let u = 0;
    for (let q = 0; q < n; q++) { const a = P[q], e = P[(q + 1) % n]; let ba = Array.isArray(base) ? base[q] : base, be = Array.isArray(base) ? base[(q + 1) % n] : base; if (o.edgeMax) ba = be = Math.max(ba, be);
      if (o.shop && ba === 0 && be === 0 && top > 7 && o.shop(a, e)) { quad(Sh, a, e, 0, 0, 4, 4, o.shopCol || '#ffffff', 6, 4, u, 0); u = quad(F, a, e, 4, 4, top, top, col, tw, th, u, 4); }
      else u = quad(F, a, e, ba, be, top, top, col, tw, th, u, 0); }
    if (roofCol) { try { const tr = THREE.ShapeUtils.triangulateShape(P.map(p => new THREE.Vector2(p[0], p[1])), []); for (const t of tr) tri([P[t[0]][0], top, P[t[0]][1]], [P[t[2]][0], top, P[t[2]][1]], [P[t[1]][0], top, P[t[1]][1]], roofCol); } catch (e) {} } };
  const rect = (cx, cz, tx, tz, w, d) => { const nx = -tz, nz = tx; return [[cx - tx * w / 2 - nx * d / 2, cz - tz * w / 2 - nz * d / 2], [cx + tx * w / 2 - nx * d / 2, cz + tz * w / 2 - nz * d / 2], [cx + tx * w / 2 + nx * d / 2, cz + tz * w / 2 + nz * d / 2], [cx - tx * w / 2 + nx * d / 2, cz - tz * w / 2 + nz * d / 2]]; };
  /* a hipped roof (terracotta / copper / slate) on a rect() at height y, rising r */
  const hip = (R4, y, r, col) => { let [a, b, c2, d] = R4; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < Math.hypot(d[0] - a[0], d[1] - a[1])) [a, b, c2, d] = [d, a, b, c2];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), W = Math.hypot(d[0] - a[0], d[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, mx = (a[0] + b[0] + c2[0] + d[0]) / 4, mz = (a[1] + b[1] + c2[1] + d[1]) / 4, k = Math.max(0, L / 2 - W / 2);
    const r1 = [mx - ux * k, y + r, mz - uz * k], r2 = [mx + ux * k, y + r, mz + uz * k], A = [a[0], y, a[1]], Bq = [b[0], y, b[1]], C = [c2[0], y, c2[1]], Dq = [d[0], y, d[1]];
    tri(A, Bq, r2, col); tri(A, r2, r1, col); tri(C, Dq, r1, col); tri(C, r1, r2, col); tri(Bq, C, r2, col); tri(Dq, A, r1, col); };
  const flat = (R4, y, col) => { const [a, b, c2, d] = R4; tri([a[0], y, a[1]], [b[0], y, b[1]], [c2[0], y, c2[1]], col); tri([a[0], y, a[1]], [c2[0], y, c2[1]], [d[0], y, d[1]], col); };
  const add = (g, col, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => M.add(g, dk(col), x, y, z, ry, sx, sy, sz);
  const dome = (x, y, z, r, col, sy = 1) => add(new THREE.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), col, x, y, z, 0, 1, sy, 1);
  const meshes = (gr, tx, nwt, nm) => { const out = [];
    const mk = (B, map, n2) => { if (!B.p.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); if (B.u) g.setAttribute('uv', new THREE.Float32BufferAttribute(B.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3)); g.computeVertexNormals();
      const m = new THREE.MeshLambertMaterial({ map: map || null, vertexColors: true, side: THREE.DoubleSide }); if (nwt && map === tx.fac) { m.emissiveMap = nwt; m.emissive = new THREE.Color(0xffe2b0); m.emissiveIntensity = 1; gr.userData.nightMats.push([m, 'emissiveIntensity', 1]); }
      const me = new THREE.Mesh(g, m); me.name = nm + n2; gr.add(me); out.push(me); };
    mk(F, tx.fac, 'Facades'); mk(Sh, tx.shop, 'Shops'); mk(Pl, null, 'Roofs');
    if (!M.empty) { const me = new THREE.Mesh(M.build(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); me.name = nm + 'Detail'; gr.add(me); out.push(me); } return out; };
  return { F, Sh, Pl, M, quad, tri, prism, rect, hip, flat, add, dome, meshes, dk };
}
/* s28l: the landmarks around the lap, built from the real spots (window.F1_MC.lm): Casino de Monte-Carlo + gardens, Hotel de Paris, Cafe de Paris, Hotel Hermitage, the Fairmont over the tunnel,
   Tip Top, La Rascasse, and the Rocher (Monaco-Ville) with the Prince's Palace, the cathedral and the Musee Oceanographique beyond the harbour. Returns the footprints they take and palm spots. */
function buildMonacoLM(T, HW, D, B, RB, seaY, MC, stats) {
  const LM = MC.lm || {}, N = T.N, zones = [], palms = [];
  const hash = k => { const s = Math.sin(k * 91.7 + 17.3) * 43758.5453; return s - Math.floor(s); };
  const ring = a => { const P = []; for (let q = 0; q + 1 < a.length; q += 2) P.push([a[q], a[q + 1]]); return P; };
  const nearI = (x, z) => { let bi = 0, bd = 1e18; for (let i = 0; i < N; i++) { const dd = (T.X[i] - x) * (T.X[i] - x) + (T.Y[i] - z) * (T.Y[i] - z); if (dd < bd) { bd = dd; bi = i; } } return bi; };
  const face = (x, z) => { const i = nearI(x, z), o = (x - T.X[i]) * -T.TY[i] + (z - T.Y[i]) * T.TX[i], sg = o >= 0 ? 1 : -1; return { i, o: Math.abs(o), tx: T.TX[i], tz: T.TY[i], nx: -T.TY[i] * sg, nz: T.TX[i] * sg, x0: T.X[i], z0: T.Y[i] }; };
  const at = (f, a, b) => [f.x0 + f.tx * a + f.nx * b, f.z0 + f.tz * a + f.nz * b];
  const rectF = (f, a, b, w, d) => { const c0 = at(f, a, b + d / 2); return B.rect(c0[0], c0[1], f.tx, f.tz, w, d); };
  const yawF = f => Math.atan2(-f.tz, f.tx);
  const box = (Bq, x, y, z, w, h, d, col, ry) => Bq.add(new THREE.BoxGeometry(w, h, d), col, x, y + h / 2, z, ry);
  const shopE = (a, e) => { const mx = (a[0] + e[0]) / 2, mz = (a[1] + e[1]) / 2; return Math.hypot(e[0] - a[0], e[1] - a[1]) > 4 && D.nearOther(mx, mz, -99999, 40) < HW + 26; };
  const cu = '#5f9e89';
  if (LM.casino) { const f = face(LM.casino[0], LM.casino[1]), b0 = Math.max(f.o - 15, HW + 10), cream = '#ecdcb6', yw = yawF(f);
    const main = rectF(f, 0, b0, 34, 30); B.prism(main, 0, 15, cream, null, { tw: 4.5, th: 5 }); B.hip(main, 15, 6, cu);
    for (const s of [-1, 1]) { const tw = rectF(f, s * 20.5, b0 - 1, 7, 10); B.prism(tw, 0, 22, cream, cu, { tw: 3.5, th: 5.5 }); const c0 = at(f, s * 20.5, b0 + 4); B.dome(c0[0], 22, c0[1], 4.1, cu, 1.55); box(B, c0[0], 28.2, c0[1], 0.5, 2.4, 0.5, '#c9b06a', yw); }
    const por = rectF(f, 0, b0 - 3, 13, 4); B.prism(por, 0, 17.5, '#f4ead2', '#f4ead2', { tw: 4.3, th: 5.8 }); const pc = at(f, 0, b0 - 1); B.dome(pc[0], 17.5, pc[1], 3.3, cu, 1.25);
    const pd = at(f, 0, b0 - 3.15); B.add(new THREE.CylinderGeometry(1.35, 1.35, 0.3, 16).rotateX(Math.PI / 2), '#faf6ea', pd[0], 14.2, pd[1], yw);
    const g0 = HW + 3.2, g1 = b0 - 3.6; if (g1 - g0 > 2) { for (const s of [-1, 1]) B.flat(rectF(f, s * 10, g0, 15, g1 - g0), 0.14, '#5f9c45'); const fc = at(f, 0, (g0 + g1) / 2); B.add(new THREE.CylinderGeometry(2.6, 2.8, 0.7, 18), '#d9d2c2', fc[0], 0.35, fc[1]); B.add(new THREE.CylinderGeometry(2.2, 2.2, 0.72, 18), '#3fa3c9', fc[0], 0.37, fc[1]);
      for (const a of [-17.5, -6, 6, 17.5]) palms.push(at(f, a, g0 + 0.6)); }
    zones.push(rectF(f, 0, b0 - 4, 50, 38)); stats.casino = 1; }
  if (LM.hdp) { const P = ring(LM.hdp); B.prism(P, 0, 24, '#efe4cc', '#6d727a', { tw: 4.2, th: 4, shop: shopE });
    let best = P[0], bd = 1e9; if (LM.casino) for (const p of P) { const dd = Math.hypot(p[0] - LM.casino[0], p[1] - LM.casino[1]); if (dd < bd) { bd = dd; best = p; } }
    B.add(new THREE.CylinderGeometry(5, 5, 6, 14), '#efe4cc', best[0], 27, best[1]); B.dome(best[0], 30, best[1], 5.2, cu, 1.3); zones.push(P); stats.hdp = 1; }
  if (LM.cafe) { const f = face(LM.cafe[0], LM.cafe[1]), b0 = Math.max(HW + 8, f.o - 9), R4 = rectF(f, 0, b0, 28, 18); B.prism(R4, 0, 11, '#f2e6cd', '#b9b4aa', { tw: 4, th: 4, shop: () => true, shopCol: '#ffffff' });
    const k0 = R4[0]; B.add(new THREE.CylinderGeometry(4, 4, 11, 16), '#9fc6cc', k0[0], 5.5, k0[1]); B.dome(k0[0], 11, k0[1], 4.2, cu, 0.9);
    for (let a = -10; a <= 10; a += 5) { const p = at(f, a, b0 - 3); B.add(new THREE.ConeGeometry(1.7, 0.8, 8), '#b0263a', p[0], 2.6, p[1]); B.add(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 4), '#d8d8d8', p[0], 1.2, p[1]); }
    zones.push(rectF(f, 0, b0 - 4, 34, 24)); }
  if (LM.herm) { const f = face(LM.herm[0], LM.herm[1]), b0 = Math.max(HW + 10, f.o - 11), R4 = rectF(f, 0, b0, 64, 22); B.prism(R4, 0, 26, '#f1cdb6', null, { tw: 4.4, th: 3.8 }); B.hip(R4, 26, 4.5, '#7c8088');
    const c0 = at(f, 22, b0 + 11); B.dome(c0[0], 26, c0[1], 7, '#a8d0c8', 1.15); zones.push(rectF(f, 0, b0 - 2, 70, 28)); stats.hermitage = 1; }
  if (LM.tiptop) { const f = face(LM.tiptop[0], LM.tiptop[1]), b0 = Math.max(HW + 5, f.o - 4.5), R4 = rectF(f, 0, b0, 13, 9); B.prism(R4, 0, 10, '#dba15e', '#b5603e', { tw: 4.5, th: 3, shop: () => true }); zones.push(R4); }
  if (LM.rasc) { const f = face(LM.rasc[0], LM.rasc[1]), b0 = Math.max(HW + 5.5, f.o - 5), R4 = rectF(f, 0, b0, 17, 10); B.prism(R4, 0, 8.5, '#efe0c4', '#b5603e', { tw: 4.5, th: 3, shop: () => true }); zones.push(R4);
    palms.push(at(f, -11, b0 + 1), at(f, 11, b0 + 1)); }
  /* the Fairmont: the real footprint, standing on the tunnel roof where it crosses the road */
  if (LM.fair) { const P = ring(LM.fair), base = P.map((p, k) => LM.fairB && LM.fairB[k] ? 8.8 : 0); B.prism(P, base, 36, '#f3f0e8', '#bdb9b0', { tw: 3.2, th: 3, edgeMax: true });
    for (let k = 0; k < P.length; k += 4) { const p = P[k]; if (!base[k]) B.add(new THREE.BoxGeometry(3, 2.2, 3), '#9a968e', p[0] * 0.85 + P[(k + 9) % P.length][0] * 0.15, 37.1, p[1] * 0.85 + P[(k + 9) % P.length][1] * 0.15); }
    zones.push(P); stats.fairmont = 1; }
  /* the Rocher (Monaco-Ville) beyond the harbour: sheer cliffs, old-town houses, the Palace, the cathedral, the museum on the cliff edge (absolute heights from sea level) */
  if (LM.rock && RB) { const P = ring(LM.rock), y0 = seaY - 1.5, top = seaY + 52, n = P.length;
    { let cx = 0, cz = 0; P.forEach(p => { cx += p[0]; cz += p[1]; }); cx /= n; cz /= n; const rk = ['#a8936f', '#9b8763', '#b39d78', '#8f7d5c'];
      for (let q = 0, s = 0; q < n; q++) { const a = P[q], e = P[(q + 1) % n], L = Math.hypot(e[0] - a[0], e[1] - a[1]), m = Math.max(2, Math.round(L / 9));
        for (let j = 0; j < m; j++, s++) { const f0 = j / m, f1 = (j + 1) / m, A = [a[0] + (e[0] - a[0]) * f0, a[1] + (e[1] - a[1]) * f0], E = [a[0] + (e[0] - a[0]) * f1, a[1] + (e[1] - a[1]) * f1];
          const jt = k => top - 2 - hash(k) * 7, out = (p, k) => { const dx = p[0] - cx, dz = p[1] - cz, l = Math.hypot(dx, dz) || 1, o = (hash(k + 50) - 0.3) * 6; return [p[0] + dx / l * o, p[1] + dz / l * o]; }; /* broken cliff faces: a bulging middle band, a ragged top */
          const ka = q * 100 + j, ke = j + 1 === m ? ((q + 1) % n) * 100 : ka + 1, Am = out(A, ka), Em = out(E, ke), ym = y0 + (top - y0) * 0.45, c1 = rk[s % 4], c2 = rk[(s + 2) % 4];
          RB.tri([A[0], y0, A[1]], [E[0], y0, E[1]], [Em[0], ym, Em[1]], c1); RB.tri([A[0], y0, A[1]], [Em[0], ym, Em[1]], [Am[0], ym, Am[1]], c1);
          RB.tri([Am[0], ym, Am[1]], [Em[0], ym, Em[1]], [E[0], jt(ke), E[1]], c2); RB.tri([Am[0], ym, Am[1]], [E[0], jt(ke), E[1]], [A[0], jt(ka), A[1]], c2);
          RB.tri([A[0], jt(ka), A[1]], [E[0], jt(ke), E[1]], [E[0], top, E[1]], '#6f7d4a'); RB.tri([A[0], jt(ka), A[1]], [E[0], top, E[1]], [A[0], top, A[1]], '#6f7d4a'); } } }
    try { const tr = THREE.ShapeUtils.triangulateShape(P.map(p => new THREE.Vector2(p[0], p[1])), []); for (const t of tr) RB.tri([P[t[0]][0], top, P[t[0]][1]], [P[t[2]][0], top, P[t[2]][1]], [P[t[1]][0], top, P[t[1]][1]], '#8b8a60'); } catch (e) {}
    const inP = (x, z) => { let ins = false; for (let a = 0, b = n - 1; a < n; b = a++) if (((P[a][1] > z) !== (P[b][1] > z)) && (x < (P[b][0] - P[a][0]) * (z - P[a][1]) / (P[b][1] - P[a][1]) + P[a][0])) ins = !ins; return ins; };
    const xs = P.map(p => p[0]), zs = P.map(p => p[1]), X0 = Math.min(...xs), X1 = Math.max(...xs), Z0 = Math.min(...zs), Z1 = Math.max(...zs), pal = ['#f0dfc0', '#ecc9a0', '#f3d3bd', '#f6ead6', '#e5b98c'];
    const taken = [LM.pal, LM.cath, LM.musee].filter(Boolean);
    for (let k = 0, put = 0; k < 400 && put < 60; k++) { const x = X0 + hash(k * 3 + 1) * (X1 - X0), z = Z0 + hash(k * 3 + 2) * (Z1 - Z0), w = 9 + hash(k) * 9, d = 8 + hash(k + 99) * 6, a = hash(k + 7) * 3.14;
      const R4 = RB.rect(x, z, Math.cos(a), Math.sin(a), w, d); if (!R4.every(p => inP(p[0], p[1]))) continue; if (taken.some(t => Math.hypot(t[0] - x, t[1] - z) < 40)) continue;
      const h = 7 + hash(k + 33) * 9; RB.prism(R4, top, top + h, pal[k % pal.length], null, { tw: 6, th: 3 }); RB.hip(R4, top + h, 2.2, '#b45f3c'); put++; }
    if (LM.pal) { const R4 = RB.rect(LM.pal[0], LM.pal[1], 1, 0, 64, 36); RB.prism(R4, top, top + 15, '#e6c99d', '#c9b089', { tw: 4.5, th: 3.8 });
      const tc = R4[1]; RB.prism(RB.rect(tc[0], tc[1], 1, 0, 9, 9), top, top + 26, '#e6c99d', '#c9b089', { tw: 3, th: 4 }); for (let q = 0; q < 4; q++) RB.add(new THREE.BoxGeometry(1.4, 1.4, 1.4), '#e6c99d', tc[0] + (q % 2 ? 3.6 : -3.6), top + 26.7, tc[1] + (q > 1 ? 3.6 : -3.6)); }
    if (LM.cath) { const R4 = RB.rect(LM.cath[0], LM.cath[1], 0.2, 0.98, 46, 18); RB.prism(R4, top, top + 19, '#efe9dc', null, { tw: 5, th: 6 }); RB.hip(R4, top + 19, 4, '#8a8c90'); }
    if (LM.musee) { const R4 = RB.rect(LM.musee[0], LM.musee[1], 0.85, -0.53, 60, 24); RB.prism(R4, seaY + 20, top + 12, '#e8dfcc', '#b9b2a2', { tw: 4.5, th: 5 }); }
    stats.rocher = 1; }
  return { zones, palms };
}
/* s28k: Monaco from the real map (window.F1_MC, OpenStreetMap ODbL): the real buildings at their real heights, the harbour and the open sea at sea level,
   yachts berthed on the real pontoons, the swimming pools, and the Fairmont hotel built over the tunnel. Returns the footprint centres placed (the generic
   street blocks keep clear of them). Everything here is merged into a handful of meshes (phones). */
function mcMaskT(MC) { if (MC._m) return MC._m; const S = MC.sea, m = new Uint8Array(S.w * S.h), r = S.runs; for (let k = 0; k < r.length; k += 3) m.fill(1, r[k] * S.w + r[k + 1], r[k] * S.w + r[k + 1] + r[k + 2]); MC._m = m; return m; }
function buildMonaco(T, HW, D, tex, night, gr, stats) {
  const MC = window.F1_MC; if (!MC) return null; const N = T.N, cents = [];
  let mn = 1e9; if (T.HE) for (let i = 0; i < N; i++) mn = Math.min(mn, T.HE[i]); if (mn > 1e8) mn = 0; const seaY = (T.hf && T.hf.seaY != null) ? T.hf.seaY : mn - 1.4;
  const hash = k => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const c = new THREE.Color();
  /* s28l: landmarks first (their footprints keep the plain map buildings out), the Rocher in its own sea-level meshes */
  const B = mcBuilder(night), RB = mcBuilder(night); let LMr = { zones: [], palms: [] }; try { LMr = buildMonacoLM(T, HW, D, B, RB, seaY, MC, stats); } catch (e) { console.warn('mc landmarks', e); }
  RB.meshes(gr, mcTex(), null, 'mcRock').forEach(m => { m.userData.noLift = true; });
  if (T.esc) for (const s of T.esc.s) { const p = s.p, w = s.hw + 3.5; for (let k = 0; k + 3 < p.length; k += 2) { const ax = p[k], ay = p[k + 1], bx = p[k + 2], by = p[k + 3], L = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy * w, ny = ux * w; LMr.zones.push([[ax - ux * w + nx, ay - uy * w + ny], [bx + ux * w + nx, by + uy * w + ny], [bx + ux * w - nx, by + uy * w - ny], [ax - ux * w - nx, ay - uy * w - ny]]); } } /* s28n: nothing is built on the chicane escape road */
  const inZ = (x, z) => LMr.zones.some(P => { let ins = false; for (let a = 0, b = P.length - 1; a < P.length; b = a++) if (((P[a][1] > z) !== (P[b][1] > z)) && (x < (P[b][0] - P[a][0]) * (z - P[a][1]) / (P[b][1] - P[a][1]) + P[a][0])) ins = !ins; return ins; });
  LMr.zones.forEach(P => { let x = 0, z = 0; P.forEach(p => { x += p[0]; z += p[1]; }); cents.push([x / P.length, z / P.length]); });
  /* the real buildings: Monaco facades (cream / ochre / pink, shutters, balconies), shopfronts at street level where they face the track, terracotta roofs on the low ones */
  const pal = ['#f3e3c3', '#efd2a8', '#f2c9a8', '#fff4e0', '#e9b78f', '#f6e7d0', '#e7d3b5', '#f0dcc8', '#dcc6a3', '#f4ead8', '#efc3b4', '#e8cf9a'];
  const shopE = (a, e) => { const mx = (a[0] + e[0]) / 2, mz = (a[1] + e[1]) / 2; return Math.hypot(e[0] - a[0], e[1] - a[1]) > 5 && D.nearOther(mx, mz, -99999, 40) < HW + 16; };
  let nb = 0;
  MC.bld.forEach((b, k) => { const h0 = b[0], n = (b.length - 1) / 2; if (n < 3) return; const P = []; for (let q = 0; q < n; q++) P.push([b[1 + q * 2], b[2 + q * 2]]);
    for (const p of P) if (D.nearOther(p[0], p[1], -99999, 40) < HW + 3.2 || D.inFoot(p[0], p[1], 0.8)) return;
    let cx = 0, cy = 0; P.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= n; cy /= n; if (D.nearOther(cx, cy, -99999, 40) < HW + 3.2 || inZ(cx, cy)) return;
    const h = h0 > 3 ? Math.min(90, h0) : 11 + hash(k) * 22, wall = pal[k % pal.length], roof = h < 18 ? '#b5603e' : '#9c9a94';
    B.prism(P, 0, h, wall, roof, { shop: shopE, shopCol: k % 3 ? '#ffffff' : '#f3e4e4' });
    cents.push([cx, cy]); nb++; });
  stats.mcBuildings = nb;
  /* the harbour and the sea: one flat sheet at sea level (not lifted onto the land) */
  if (MC.sea) { const S = MC.sea, r = S.runs, sp = []; for (let k = 0; k < r.length; k += 3) { const y0 = S.o[1] + r[k] * S.r, y1 = y0 + S.r, x0 = S.o[0] + r[k + 1] * S.r, x1 = x0 + r[k + 2] * S.r; sp.push(x0, 0, y0, x0, 0, y1, x1, 0, y1, x0, 0, y0, x1, 0, y1, x1, 0, y0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); g.computeVertexNormals();
    const sm = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color: night ? 0x0b2236 : 0x1f6a96, specular: 0x88aacc, shininess: 60, side: THREE.DoubleSide }));
    sm.position.y = seaY; sm.userData.noLift = true; sm.name = 'mcSea'; sm.renderOrder = 0.5; gr.add(sm); }
  /* yachts on the pontoons: hull, deck house, dark window band, a mast on some of the smaller ones */
  if (MC.yachts && MC.yachts.length) { const Y = MC.yachts, n = Y.length;
    const hs = new THREE.Shape([new THREE.Vector2(-0.5, -0.5), new THREE.Vector2(0.22, -0.5), new THREE.Vector2(0.5, 0), new THREE.Vector2(0.22, 0.5), new THREE.Vector2(-0.5, 0.5)]);
    const hull = new THREE.ExtrudeGeometry(hs, { depth: 1, bevelEnabled: false }); hull.rotateX(-Math.PI / 2);
    const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), cyl = new THREE.CylinderGeometry(0.06, 0.08, 1, 5).translate(0, 0.5, 0);
    const mk = (geo, color, cnt) => { const im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color }), cnt); im.userData.noLift = true; gr.add(im); return im; };
    const iH = mk(hull, night ? 0x8a8a8a : 0xf7f7f4, n), iD = mk(box, night ? 0x7a7a7a : 0xeeeeea, n), iW = mk(box, 0x1c2a38, n), masts = Y.filter((y, k) => y[3] <= 18 && hash(k + 7) < 0.45), iM = masts.length ? mk(cyl, 0xdddddd, masts.length) : null;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pp = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0); let km = 0;
    Y.forEach((y, k) => { const L = y[3], B = L * 0.27, ry = -y[2], fx = Math.cos(y[2]), fz = Math.sin(y[2]); q.setFromAxisAngle(up, ry);
      sc.set(L, 1.9 + L * 0.02, B); pp.set(y[0], seaY - 0.7, y[1]); m4.compose(pp, q, sc); iH.setMatrixAt(k, m4);
      const dh = 1.2 + L * 0.05; sc.set(L * 0.42, dh, B * 0.72); pp.set(y[0] - fx * L * 0.08, seaY + 1.15 + L * 0.02 - 0.7 + 0.05, y[1] - fz * L * 0.08); m4.compose(pp, q, sc); iD.setMatrixAt(k, m4);
      sc.set(L * 0.43, 0.42, B * 0.74); pp.set(y[0] - fx * L * 0.08, seaY + 1.15 + L * 0.02 - 0.7 + dh * 0.45, y[1] - fz * L * 0.08); m4.compose(pp, q, sc); iW.setMatrixAt(k, m4);
      if (iM && L <= 18 && hash(k + 7) < 0.45) { sc.set(1, L * 1.1, 1); pp.set(y[0] + fx * L * 0.05, seaY + 0.5, y[1] + fz * L * 0.05); m4.compose(pp, q, sc); iM.setMatrixAt(km++, m4); } });
    stats.yachts = n; }
  /* swimming pools (the Stade Nautique beside the track) */
  if (MC.pools && MC.pools.length) { const pp2 = []; for (const p of MC.pools) { const n = p.length / 2; if (n < 3) continue; const P = []; for (let q = 0; q < n; q++) P.push(new THREE.Vector2(p[q * 2], p[q * 2 + 1]));
      try { const tri = THREE.ShapeUtils.triangulateShape(P, []); for (const t of tri) for (const q of t) pp2.push(P[q].x, 0.22, P[q].y); } catch (e) {} }
    if (pp2.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pp2, 3)); g.computeVertexNormals(); const pm = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x37b6d8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); pm.name = 'mcPools'; gr.add(pm); } }
  return { cents, B, palms: LMr.palms, seaY, inZ };
}
export function buildScenery(T, HW, theme, sat, opts) {
  const D = prepTrack(T, HW, theme), N = T.N, gr = new THREE.Group(); gr.name = 'scenery';
  const tex = sharedTex(), night = theme.night;
  let seed = (T.N * 7919 + 13) % 233280; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const lam = (o) => new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, o || {}));
  const stats = {}; gr.userData.nightMats = []; gr.userData.lamps = []; /* s24c */
  // --- barriers: tyre walls on corner outsides, armco / concrete elsewhere, plus catch fence + posts ---
  const walls = new Merge(), fences = new Merge(), lowF = new Merge();
  for (let s = 0; s < 2; s++) {
    const sg = s === 0 ? 1 : -1, o = i => sg * D.off[s][i], oc = D.outC[s];
    const stS = theme.street || roSide(theme, s) === 'walls'; /* s28g */
    const mcTy = theme.mc ? MC_TYRE.filter(r => r[2] === s) : null; const tyre = i => mcTy ? mcTy.some(r => i >= r[0] && i <= r[1]) : (!stS && oc[i] > 0.3); /* s28l: Monaco: tyre walls at the real run-offs */
    const BRW = ['#1b2a6b', '#1b2a6b', '#16357a', '#f2c400', '#1b2a6b', '#e9ebee', '#16357a', '#1b2a6b'];
    const wc = i => theme.br ? BRW[((i >> 4) + s * 3) % BRW.length] /* s29w: Interlagos: concrete walls with the sponsors' panels (dark blue, Pirelli yellow, blue, white), no tyre stacks */ : tyre(i) ? (((i >> 1) % 3) === 0 ? '#e8e8e8' : '#1c1c1e') : theme.mc ? (((i >> 3) % 6) === 0 ? '#d7dadd' : '#aeb4ba') /* s28l: Monaco armco */ : stS ? (((i >> 4) % 4) === 0 ? '#e10600' : '#c9c9c4') : '#b8bcc2';
    const fd0 = D.fold[s], gp0 = D.gap ? D.gap[s] : null, fd = { length: N }; for (let i = 0; i < N; i++) fd[i] = fd0[i] || fd0[(i + 1) % N] || fd0[(i - 1 + N) % N] || (gp0 && gp0[i]); const po = D.po ? D.po[s] : null; /* s29y: pit-only: the open samples get a low tyre line instead */ const wcl = i => lowAt(T, i) && !fd[i] && !(po && po[i]) ? wc(i) : null; const g1 = wallVar(T, o, -WALL_SKIRT, theme.br ? 1.25 : 1.05, wcl); walls.add(g1, theme.br ? null : '#ffffff', 0, 0, 0); if (po) { const gT = wallVar(T, o, -WALL_SKIRT, 0.78, i => lowAt(T, i) && !fd[i] && po[i] ? ((i % 9) === 0 ? '#e4e4e4' : (i >> 1) % 2 ? '#1b1b1d' : '#26262a') : null); walls.add(gT, '#ffffff', 0, 0, 0); } /* s29s: the barrier goes 0.8 m into the ground (no gap under it on any slope) */
    const g2 = wallVar(T, i => sg * (D.off[s][i] + 0.05), 0.75, 1.0, i => !lowAt(T, i) || fd[i] || tyre(i) || theme.br || (po && po[i]) ? null : theme.mc ? '#7d858d' : stS ? null : '#2a5fb5'); walls.add(g2, '#ffffff', 0, 0, 0); // armco blue rail
    { const mcLow = i => theme.mc && MC_LOWF.some(r => i >= r[0] && i <= r[1]); const f = wallVar(T, i => sg * (D.off[s][i] + 0.4), 1.0, theme.mc ? 3.4 : theme.street ? 4.2 : 3.6, i => lowAt(T, i) && !fd[i] && !mcLow(i) && !(po && po[i]) ? '#ffffff' : null, null, 0.25); (theme.mc ? lowF : fences).add(f, '#ffffff', 0, 0, 0);
      if (theme.mc) { const f2 = wallVar(T, i => sg * (D.off[s][i] + 0.4), 1.0, 2.5, i => lowAt(T, i) && !fd[i] && mcLow(i) ? '#ffffff' : null, null, 0.25); lowF.add(f2, '#ffffff', 0, 0, 0); } } /* s28l: a low, see-through fence along Tabac and the pool so the harbour shows like on TV */
  }
  if (theme.mc && T.esc) stats.escWalls = mcEscWalls(T, HW, walls); /* s28n */
  const wallMesh = new THREE.Mesh(walls.build(), lam({ side: THREE.DoubleSide })); gr.add(wallMesh);
  if (!fences.empty) { const fm = new THREE.Mesh(fences.build(), new THREE.MeshBasicMaterial({ map: tex.fence, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, depthWrite: false, vertexColors: true, color: night ? 0x777777 : 0xffffff })); fm.renderOrder = 2; gr.add(fm); }
  if (!lowF.empty) { const fm = new THREE.Mesh(lowF.build(), new THREE.MeshBasicMaterial({ map: tex.fence, transparent: true, opacity: 0.5, alphaTest: 0.2, side: THREE.DoubleSide, depthWrite: false, vertexColors: true, color: night ? 0x777777 : 0xffffff })); fm.renderOrder = 2; fm.name = 'mcLowFence'; gr.add(fm); }
  if (theme.mc) { /* s28l: painted run-off (red / white) where the real run-off areas are: Sainte Devote, Mirabeau, the Nouvelle Chicane escape, Rascasse */
    const pm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    for (const [a, b, s] of MC_TYRE) { const sg = s === 0 ? 1 : -1; const g = stripVar(T, i => sg * (HW + 1.0), i => sg * Math.max(HW + 1.0, D.off[s][i] - 0.25), i => D.off[s][i] > HW + 2.2 ? (((i >> 1) % 2) ? '#f2f2f2' : '#d4202a') : null, 0.05, a, b); const me = new THREE.Mesh(g, pm); me.name = 'mcRunoff'; gr.add(me); } }
  // posts every ~12 units (instanced)
  const postPts = [];
  for (let s = 0; s < 2; s++) for (let i = 0; i < N; i += 6) { if (!lowAt(T, i) || D.fold[s][i] || (D.gap && D.gap[s][i]) || (D.po && D.po[s][i])) continue; const p = px(T, i, (s ? -1 : 1) * (D.off[s][i] + 0.45)); postPts.push(p); }
  if (postPts.length) { const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, (theme.street ? 4.4 : 3.8) + WALL_SKIRT, 0.18).translate(0, (theme.street ? 2.2 : 1.9) - WALL_SKIRT / 2, 0), new THREE.MeshLambertMaterial({ color: 0x8d9298 }), postPts.length); const m = new THREE.Matrix4(); postPts.forEach((p, k) => { m.makeTranslation(p[0], 0, p[1]); im.setMatrixAt(k, m); }); gr.add(im); }
  // --- billboards + distance boards (one merged mesh, atlas texture) ---
  const boards = new Merge(), quad = new THREE.PlaneGeometry(1, 1);
  const placeBoard = (i, s, w, h, y, uv, extra = 1.6) => { if (D.gap) { for (let q = -4; q <= 4; q++) if (D.gap[s][((i + q) % N + N) % N]) return false; } /* s28n: never across the escape-road openings */ const sg = s === 0 ? 1 : -1, o = D.off[s][i] + extra, p = px(T, i, sg * o); const a = ang(T, i); const ry = -a + (sg > 0 ? Math.PI : 0) + Math.PI / 2 * (sg > 0 ? -1 : 1) * 0;
    // face the track: plane normal +z must point toward the centreline
    const nx = T.TY[i] * sg, nz = -T.TX[i] * sg; const yaw = Math.atan2(nx, nz);
    // s12b: a wide board on a curve must not swing its ends into the run-off / road, and never stands in the pit lane
    for (const e of [-w / 2, w / 2]) { const ex = p[0] + T.TX[i] * e, ey = p[1] + T.TY[i] * e; if (D.nearOther(ex, ey, -99999, o + 30) < o - 0.25 || D.inFoot(ex, ey, 0.3, i) || (D.inLane && D.inLane(ex, ey, 0.5))) return false; }
    if (D.inLane && D.inLane(p[0], p[1], 0.5)) return false; // s21: never over the pit lane on its real path
    { const PLb = window.F1D && window.F1D.PIT; if (PLb && PLb.latA && PLb.N === N && s === D.pitSide) { let d = i % N; if (d > N / 2) d -= N; if (d >= PLb.E0 - 10 && d <= PLb.X1 + 10) return false; } }
    (uv === 'FLAG' ? fboards : uv && uv.mc ? mcb : boards).add(quad, '#ffffff', p[0], y + h / 2, p[1], yaw, w, h, 1, uv === 'FLAG' ? undefined : uv); return { p, yaw, nx, nz }; }; /* s28z: truthy with where it went */
  const mcb = theme.mc ? new Merge() : null; /* s28l */ const fboards = new Merge(); // s13: the host country's flag on trackside banners
  let bk = 0;
  const hostNat = (window.F1D && window.F1D.trackNatOf && window.F1D.Game && window.F1D.Game.def) ? window.F1D.trackNatOf(window.F1D.Game.def) : '';
  /* s28z: braking-distance boards (brakePlan above), 3.2 x 2.4 m (game-legible at speed): on two legs in front of the barrier where the run-off has room (at most 6.5 m from the track edge, at
     least 3.6 m: never on the kerb or asphalt, for either track width since HW is this race's), otherwise hung on the barrier / fence above the wall top (street circuits); plain dark back */
  const bPlan = brakePlan(T, D), dAt = [[], []], dNear = (s, i, r) => dAt[s].some(j => { const d = Math.abs(j - i); return Math.min(d, N - d) <= r; }), legG = new THREE.BoxGeometry(1, 1, 1);
  let dN = 0; const dC = new Set(), dPos = []; const BW = 3.2, BH = 2.4;
  bPlan.boards.forEach(b => { if (dNear(b.s, b.i, 3)) return; const off = D.off[b.s][b.i], tgt = Math.min(off - 1.6, HW + 6.5), legs = !theme.street && tgt >= HW + 3.6, y = legs ? 0.85 : 1.15;
    { const sg = b.s === 0 ? 1 : -1, o = legs ? tgt : off - 0.12; for (const e of [-BW / 2, 0, BW / 2]) { const q = px(T, b.i, sg * o), ex = q[0] + T.TX[b.i] * e, ey = q[1] + T.TY[b.i] * e; if (D.nearOther(ex, ey, b.i, 40) < HW + 3.2) return; } } /* never beside another part of the track (crossovers, hairpins doubling back) */
    const r = placeBoard(b.i, b.s, BW, BH, y, DIST_UV(b.k), legs ? tgt - off : -0.12); if (!r) return;
    const ln = Math.hypot(r.nx, r.nz) || 1, ox = -r.nx / ln * 0.05, oz = -r.nz / ln * 0.05; boards.add(quad, '#ffffff', r.p[0] + ox, y + BH / 2, r.p[1] + oz, r.yaw + Math.PI, BW + 0.06, BH + 0.06, 1, DIST_DARK);
    if (legs) for (const e of [-1.15, 1.15]) boards.add(legG, '#ffffff', r.p[0] + T.TX[b.i] * e + ox * 1.6, y / 2, r.p[1] + T.TY[b.i] * e + oz * 1.6, r.yaw, 0.1, y, 0.1, DIST_DARK);
    dAt[b.s].push(b.i); dPos.push([b.i, b.s, b.k, +r.p[0].toFixed(2), +r.p[1].toFixed(2), y, legs ? 1 : 0]); dN++; dC.add(b.c); });
  legG.dispose(); stats.distBoards = dN; stats.brakeCorners = dC.size; gr.userData.brakePlan = bPlan; gr.userData.distBoards = dAt; gr.userData.distPos = dPos; gr.userData.distStats = { boards: dN, corners: dC.size, planned: bPlan.boards.length }; /* tests */
  for (let i = 10; i < N; i += theme.mc ? 21 : 34) { const s = (i / 34 | 0) % 2; if (D.off[s][i] < HW + 2.2 && !theme.mc) continue; if (dNear(s, i, 5)) continue; /* s28z: not over a distance board */ placeBoard(i, s, 12, 2.2, theme.street ? 1.0 : 0.6, theme.mc ? mcBrdUV(bk++) : R(bk++ % SPONSORS.length), theme.street ? 0.3 : 1.6);
    if (hostNat && (i / 34 | 0) % 2 === 0) { const j = (i + 9) % N; if (D.off[s][j] >= HW + 2.2 && !dNear(s, j, 3)) placeBoard(j, s, 3.3, 2.2, theme.street ? 1.0 : 0.6, 'FLAG', theme.street ? 0.3 : 1.6); } }
  /* s28z: the old 3 / 2 / 1 boards (300 / 200 / 100 m before a few big stops, D.brakes) are replaced by the distance boards above */
  if (!boards.empty) { const bm = new THREE.Mesh(boards.build(), new THREE.MeshBasicMaterial({ map: tex.atlas, side: THREE.DoubleSide, color: night ? 0xdddddd : 0xffffff })); gr.add(bm); }
  if (mcb && !mcb.empty) { const me = new THREE.Mesh(mcb.build(), new THREE.MeshBasicMaterial({ map: mcTex().brd, side: THREE.DoubleSide, color: night ? 0xdddddd : 0xffffff })); me.name = 'mcBoards'; gr.add(me); }
  let flagTex = null; if (hostNat && window.F1Flags) { flagTex = new THREE.CanvasTexture(window.F1Flags.canvas(hostNat, 96, 64)); flagTex.colorSpace = THREE.SRGBColorSpace; }
  if (flagTex && !fboards.empty) { gr.add(new THREE.Mesh(fboards.build(), new THREE.MeshBasicMaterial({ map: flagTex, side: THREE.DoubleSide, color: night ? 0xdddddd : 0xffffff }))); stats.flagBoards = 1; }
  stats.brakeZones = D.brakes.length;
  // --- grandstands: start straight (opposite the pits) + biggest corners' outsides (instanced) ---
  const standGeo = (() => { const m = new Merge(); for (let r = 0; r < 5; r++) { m.add(new THREE.BoxGeometry(1, 2, 3.2), '#8a8f99', 0, 1 + r * 2, r * 3.2, 0, 1, 1, 1); m.add(new THREE.PlaneGeometry(1, 1.9).rotateX(-0.55), '#ffffff', 0, 2.05 + r * 2, r * 3.2 - 1.75, 0, 1, 1, 1, CROWD_UV); } m.add(new THREE.BoxGeometry(1, 0.4, 18), '#e8e8ec', 0, 13.5, 7, 0, 1, 1, 1); m.add(new THREE.BoxGeometry(1, 13.5, 0.4), '#9aa0aa', 0, 6.75, 15.8, 0, 1, 1, 1); return m.build(); })();
  const stands = [];
  const tryStand = (i, s, len) => { const sg = s === 0 ? 1 : -1, o = D.off[s][i] + 7; const p = px(T, i, sg * o);
    for (let k = -len / 2; k <= len / 2; k += len / 4) { const q = [p[0] + T.TX[i] * k, p[1] + T.TY[i] * k]; if (D.nearOther(q[0], q[1], -99999, 60) < o - 2) return false; for (const dd of [0, 8, 16]) { const nx0 = -T.TY[i] * sg, ny0 = T.TX[i] * sg; if (D.inFoot(q[0] + nx0 * dd, q[1] + ny0 * dd, 1.0)) return false; } for (const st of stands) if (Math.hypot(st.p[0] - q[0], st.p[1] - q[1]) < 40) return false;  if (T.structs && T.structs.g) for (const rs of T.structs.g) for (const v of rs.p) if (Math.hypot(v[0] - q[0], v[1] - q[1]) < 45) return false; }
    const nx = -T.TY[i] * sg, ny = T.TX[i] * sg; stands.push({ p, yaw: Math.atan2(nx, ny), len }); return true; };
  { // s12b: stands, pits, fences and marshal posts in every ground mode (map / satellite too)
    if (theme.gs !== 0) tryStand(Math.round(12 / 2), 1 - D.pitSide, 90) || tryStand(30, 1 - D.pitSide, 60); /* s28g: STANDS OFF */
    const cs = [...D.corners].sort((a, b) => b.k - a.k);
    let n = 0; for (const c of cs) { if (n >= (theme.gs === 0 ? 0 : theme.street ? 3 : 6)) break; if (tryStand(c.i, c.side === 1 ? 1 : 0, 50)) n++; }
    if (theme.mc && theme.gs !== 0) { let m = 0; for (const [i, s, len] of MC_STANDS) if (tryStand(i, s, len) || tryStand(i, 1 - s, len)) m++; stats.mcStands = m; } /* s28l: Sainte Devote, Tabac, the pool, Rascasse, the harbour front */
  }
  if (stands.length) { const im = new THREE.InstancedMesh(standGeo, new THREE.MeshLambertMaterial({ vertexColors: true, map: tex.atlas }), stands.length); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pp = new THREE.Vector3();
    stands.forEach((st, k) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), st.yaw); sc.set(st.len, 1, 1); pp.set(st.p[0], 0, st.p[1]); m.compose(pp, q, sc); im.setMatrixAt(k, m); }); gr.add(im);
    if (flagTex) { // s13: a row of host-country flags flying on the grandstand roofs (instanced: one draw for poles, one for flags)
      const fl = []; stands.forEach(st => { const c = Math.cos(st.yaw), s2 = Math.sin(st.yaw); for (let x = -st.len / 2 + 5; x <= st.len / 2 - 4; x += 9) { const lz = 15.4; fl.push({ x: st.p[0] + x * c + lz * s2, z: st.p[1] - x * s2 + lz * c, yaw: st.yaw }); } });
      if (fl.length) { const pm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.07, 3.6, 5).translate(0, 13.7 + 1.8, 0), new THREE.MeshLambertMaterial({ color: 0xd0d0d6 }), fl.length);
        const fg = new THREE.PlaneGeometry(2.4, 1.6, 4, 1); { const a = fg.attributes.position; for (let v = 0; v < a.count; v++) { const u = (a.getX(v) + 1.2) / 2.4; a.setZ(v, Math.sin(u * 4.2) * 0.18 * u); } } fg.translate(1.2, 13.7 + 2.75, 0);
        const fm = new THREE.InstancedMesh(fg, new THREE.MeshLambertMaterial({ map: flagTex, side: THREE.DoubleSide }), fl.length); const m2 = new THREE.Matrix4(), q2 = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), p2 = new THREE.Vector3();
        fl.forEach((f, k) => { p2.set(f.x, 0, f.z); m2.makeTranslation(f.x, 0, f.z); pm.setMatrixAt(k, m2); q2.setFromAxisAngle(new THREE.Vector3(0, 1, 0), f.yaw + Math.PI / 2 + 0.35); m2.compose(p2, q2, one); fm.setMatrixAt(k, m2); });
        gr.add(pm); gr.add(fm); stats.standFlags = fl.length; } }
  }
  stats.stands = stands.length;
  // --- pit lane, pit wall and garages along the start straight ---
  if (!theme.noPits) {
    const s = D.pitSide, sg = s === 0 ? 1 : -1, iA = -167, iB = 110, pit = new Merge(), garage = new Merge();
    for (let ii = iA; ii < iB; ii += 3) { const i = (ii + N) % N; if (D.off[s][i] < HW + 2.5) continue; }
    buildPitArea(T, HW, D, sg, gr, night);
    // drivable pit lane: surface with tapered entry/exit, white edge lines, speed lines, team boxes
    const PL = window.F1D && window.F1D.PIT, pitLat = window.F1D && window.F1D.pitLat;
    if (PL && pitLat && N > 800) {
      const sd = i => { let d = i % N; if (d > N / 2) d -= N; return d; };
      const inR = i => { const d = sd(i); return d >= PL.E0 && d < (PL.tun ? PL.tun.d0 : PL.X1); }; // s19: the tunnel exit road is its own mesh (buildPitTunnel)
      const ph = d => (window.F1D.pitHalf ? window.F1D.pitHalf(d) : PL.half), lo = i => Math.max(HW + 0.5, pitLat(sd(i), HW) - ph(sd(i))), hi = i => pitLat(sd(i), HW) + ph(sd(i));
      const geos = [];
      if (PL.LX) geos.push(...laneRibbons(T, HW, PL, sg, inR)); else { // s21: a lane on its real path is drawn from its own world points
      geos.push(stripVar(T, i => sg * lo(i), i => sg * Math.max(lo(i), hi(i)), i => inR(i) && hi(i) > HW + 0.6 ? '#3a3b40' : null, 0.03, PL.E0, PL.X1));
      geos.push(stripVar(T, i => sg * lo(i), i => sg * (lo(i) + 0.25), i => inR(i) && lo(i) > HW + 0.55 ? '#f4f4f4' : null, 0.05, PL.E0, PL.X1));
      geos.push(stripVar(T, i => sg * (hi(i) - 0.25), i => sg * hi(i), i => inR(i) && hi(i) > HW + 0.8 ? '#f4f4f4' : null, 0.05, PL.E0, PL.X1)); }
      for (const d0 of [PL.E1, PL.X0]) geos.push(stripVar(T, i => sg * lo(i), i => sg * hi(i), () => '#f4f4f4', 0.055, d0, d0 + 1));
      const TM = (window.F1D && window.F1D.TEAMS) || [];
      TM.forEach(tm => { const b = window.F1D.boxIdx(tm); geos.push(stripVar(T, () => sg * (HW + PL.box - 1.45), () => sg * (HW + PL.box + 1.45), () => tm.c1, 0.045, b - 2, b + 2)); });
      const lm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
      geos.forEach(gg => { const m = new THREE.Mesh(gg, lm); m.name = gg.userData.paint ? 'pitPaint' : 'pitLane'; if (gg.userData.road) m.userData.noLift = true; gr.add(m); });
      { const lw = laneWalls(T, HW, PL, sg, D); if (lw) gr.add(lw); }
      stats.pitLane = true;
    }
    stats.pits = true; D.pitRange = [iA, iB];
  }
  // --- marshal posts (instanced) ---
  const mp = [];
  for (let i = 20; i < N; i += 70) { const s = (i / 70 | 0) % 2; const p = px(T, i, (s ? -1 : 1) * (D.off[s][i] + 3)); if (D.nearOther(p[0], p[1], -99999, 30) < HW + 4 || D.inFoot(p[0], p[1], 1.8) || D.fold[s][i] || (T.esc && s === 0 && i >= T.esc.a && i <= T.esc.b)) continue; mp.push([p, Math.atan2(-T.TY[i], T.TX[i])]); }
  if (mp.length) { const m0 = new Merge(); m0.add(new THREE.BoxGeometry(2.2, 2.4, 2.2), '#f2f2f2', 0, 1.2, 0); m0.add(new THREE.BoxGeometry(2.5, 0.25, 2.5), '#ff7a00', 0, 2.5, 0); m0.add(new THREE.BoxGeometry(0.6, 0.6, 0.05), '#f2c200', 0, 1.6, 1.13);
    const im = new THREE.InstancedMesh(m0.build(), lam(), mp.length); const m = new THREE.Matrix4(); mp.forEach(([p, a], k) => { m.makeRotationY(a); m.setPosition(p[0], 0, p[1]); im.setMatrixAt(k, m); }); gr.add(im);
    if (theme.mc) { const nm = new Merge(), pq = new THREE.PlaneGeometry(1, 1); mp.forEach(([p, a], k) => { const sn = Math.sin(a), cs = Math.cos(a), uv = mcNumUV(k); /* s28l: numbered marshal posts */
        for (const [dx, dz, ry] of [[1.15 * sn, 1.15 * cs, a], [-1.15 * sn, -1.15 * cs, a + Math.PI], [1.15 * cs, -1.15 * sn, a + Math.PI / 2], [-1.15 * cs, 1.15 * sn, a - Math.PI / 2]]) nm.add(pq, '#ffffff', p[0] + dx, 1.75, p[1] + dz, ry, 1.05, 1.05, 1, uv); });
      const me = new THREE.Mesh(nm.build(), new THREE.MeshBasicMaterial({ map: mcTex().num, color: night ? 0xbbbbbb : 0xffffff })); me.name = 'mcPostNums'; gr.add(me); stats.marshalNums = mp.length; } }
  // --- city blocks for street circuits ---
  if (theme.city && !sat) {
    const bl = []; let mcC = null, mcR = null; if (theme.mc && window.F1_MC) { try { mcR = buildMonaco(T, HW, D, tex, night, gr, stats); mcC = mcR && mcR.cents; } catch (e) { console.warn('monaco', e); } } /* s28k; s28l: + landmarks */
    for (let s = 0; s < 2; s++) for (let i = 0; i < N; i += 7) {
      const sg = s === 0 ? 1 : -1; const o = D.off[s][i] + 9 + rnd() * 6; const p = px(T, i, sg * o);
      if (D.nearOther(p[0], p[1], -99999, 50) < o - 1) continue; if (rnd() < 0.15) continue;
      if (mcC && (mcC.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 24) || (window.F1_MC && window.F1_MC.sea && (() => { const S = window.F1_MC.sea, a = Math.floor((p[0] - S.o[0]) / S.r), b = Math.floor((p[1] - S.o[1]) / S.r); return a >= 0 && b >= 0 && a < S.w && b < S.h && mcMaskT(window.F1_MC)[b * S.w + a] === 1; })()))) continue; /* s28k: no made-up block on a real building's spot or in the harbour */
      if (mcR && mcR.inZ(p[0], p[1])) continue; /* s28l: not inside a landmark */
      const b = { i, p, yaw: -ang(T, i), w: 10 + rnd() * 8, d: 10 + rnd() * 10, h: (theme.night ? 14 : 10) + rnd() * (theme.harbour ? 22 : 40) };
      { const c = Math.cos(b.yaw), sn = Math.sin(b.yaw); let bad = false; // s12b: no corner or edge of a block inside any road / run-off / pit area
        for (const [u, v] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5], [0, -.5], [0, .5], [-.5, 0], [.5, 0], [0, 0]]) { const lx = u * b.w, lz = v * b.d, x = p[0] + lx * c + lz * sn, y = p[1] - lx * sn + lz * c; if (D.inFoot(x, y, 1.2) || D.nearOther(x, y, -99999, 40) < HW + 4) { bad = true; break; } }
        if (bad) continue; }
      if (mcR && [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]].some(([u, v]) => { const c = Math.cos(b.yaw), sn = Math.sin(b.yaw), lx = u * b.w, lz = v * b.d; return mcR.inZ(p[0] + lx * c + lz * sn, p[1] - lx * sn + lz * c); })) continue;
      bl.push(b);
    }
    if (mcR) { /* s28l: Monaco apartments instead of plain blocks: cream / ochre / pink facades with shutters and balconies, shopfronts at street level (Casino, Portier, the harbour), hipped terracotta roofs, heights stepping up the hill */
      const MB = mcR.B, mpal = ['#f1e1c0', '#eccb9c', '#f2c4ae', '#f7ead4', '#e6b07a', '#f0d6b8', '#efc9b9', '#e9d9a8', '#f4e3d0', '#dcae8a'];
      bl.forEach((b, k) => { const c = Math.cos(b.yaw), sn = Math.sin(b.yaw), P = [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]].map(([u, v]) => [b.p[0] + u * b.w * c + v * b.d * sn, b.p[1] - u * b.w * sn + v * b.d * c]);
        const busy = (b.i > 320 && b.i < 470) || (b.i > 600 && b.i < 700) || (b.i > 1380 && b.i < 1460) || rnd() < 0.3, h = Math.round((9 + rnd() * 21) / 3) * 3 + 1;
        MB.prism(P, 0, h, mpal[k % mpal.length], h < 22 ? null : '#9c9a94', { shop: busy ? (a, e) => D.nearOther((a[0] + e[0]) / 2, (a[1] + e[1]) / 2, -99999, 40) < HW + 20 : null, shopCol: k % 2 ? '#ffffff' : '#eaf0f6' });
        if (h < 22) MB.hip(P, h, 2.4 + rnd(), '#b45f3c'); else MB.add(new THREE.BoxGeometry(3.5, 2.6, 3.5), '#bdb8ad', b.p[0], h + 1.3, b.p[1], -b.yaw); });
      stats.mcApartments = bl.length; bl.length = 0; }
    if (bl.length) { const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), (() => { const bm = new THREE.MeshLambertMaterial({ map: tex.win }); if (night) { bm.emissiveMap = nightWinTex(); bm.emissive = new THREE.Color(0xffe2b0); bm.emissiveIntensity = 1; gr.userData.nightMats.push([bm, 'emissiveIntensity', 1]); } return bm; })(), bl.length); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pp = new THREE.Vector3(), c = new THREE.Color();
      const pal = theme.harbour ? ['#f1e3c6', '#f4d2b0', '#e8c9a4', '#fff2dc', '#f0b9a0', '#e9dcc0'] : ['#c9ccd2', '#a8b3bf', '#d6d0c4', '#8e9aa8', '#bfc6cf', '#e0ddd6'];
      bl.forEach((b, k) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.yaw); sc.set(b.w, b.h, b.d); pp.set(b.p[0], 0, b.p[1]); m.compose(pp, q, sc); im.setMatrixAt(k, m); c.set(pal[k % pal.length]); if (night) c.multiplyScalar(0.55); im.setColorAt(k, c); }); gr.add(im); }
    stats.buildings = bl.length;
    if (mcR) { /* s28l: palms (harbour front, Casino gardens, Portier, the pool) and Monaco street lamps behind the barriers; then the merged Monaco meshes */
      const seaAt = (x, z) => { const S2 = window.F1_MC.sea; if (!S2) return false; const a = Math.floor((x - S2.o[0]) / S2.r), b = Math.floor((z - S2.o[1]) / S2.r); return a >= 0 && b >= 0 && a < S2.w && b < S2.h && mcMaskT(window.F1_MC)[b * S2.w + a] === 1; };
      const fx = window.F1D && window.F1D.TRACK_FIX && window.F1D.TRACK_FIX['mc-1929'], tun = (fx && fx.tunnel) || [0, -1];
      const okAt = (p, s, i, o) => !(D.fold[s][i] || D.inFoot(p[0], p[1], 1.2) || (D.inLane && D.inLane(p[0], p[1], 1.2)) || D.nearOther(p[0], p[1], -99999, 40) < o - 0.6 || seaAt(p[0], p[1]) || mcR.inZ(p[0], p[1]) || (i >= tun[0] - 6 && i <= tun[1] + 4));
      const palmW = i => i > 1460 || i < 45 || (i > 1090 && i < 1400) || (i > 330 && i < 440) || (i > 615 && i < 705) || (i > 60 && i < 130);
      const pl = mcR.palms.slice(), lp = [];
      for (let s = 0; s < 2; s++) for (let i = 3 + s * 5; i < N; i += 10) { if (!palmW(i)) continue; const o = D.off[s][i] + 2.4, p = px(T, i, (s ? -1 : 1) * o); if (okAt(p, s, i, o)) pl.push(p); }
      for (let s = 0; s < 2; s++) for (let i = 8 + s * 7; i < N; i += 14) { const o = D.off[s][i] + 1.3, p = px(T, i, (s ? -1 : 1) * o); if (okAt(p, s, i, o)) lp.push([p, -ang(T, i) + (s ? Math.PI : 0)]); }
      const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
      if (pl.length) { const pg = new Merge(); pg.add(new THREE.CylinderGeometry(0.17, 0.3, 8.4, 6), night ? '#4a3a2a' : '#8b6b4a', 0, 4.2, 0);
        for (let k = 0; k < 8; k++) pg.add(new THREE.ConeGeometry(0.55, 4.4, 3).translate(0, 2.2, 0).rotateZ(-1.85 - (k % 2) * 0.35).scale(1, 1, 0.35), night ? '#1f3d22' : (k % 2 ? '#3f7f36' : '#4d9142'), 0, 8.3, 0, k * Math.PI / 4);
        pg.add(new THREE.IcosahedronGeometry(0.45, 0), '#6b5a2a', 0, 8.1, 0);
        const im = new THREE.InstancedMesh(pg.build(), lam(), pl.length); pl.forEach((p, k) => { const sc = 0.85 + ((k * 37) % 10) * 0.04; q4.setFromAxisAngle(up, k * 1.7); s3.set(sc, sc, sc); p3.set(p[0], 0, p[1]); m4.compose(p3, q4, s3); im.setMatrixAt(k, m4); }); im.name = 'mcPalms'; gr.add(im); stats.palms = pl.length; }
      if (lp.length) { const lg = new Merge(); lg.add(new THREE.CylinderGeometry(0.07, 0.13, 5.6, 6), '#26332b', 0, 2.8, 0); lg.add(new THREE.CylinderGeometry(0.2, 0.25, 0.5, 6), '#26332b', 0, 0.25, 0); lg.add(new THREE.BoxGeometry(0.09, 0.09, 1.1), '#26332b', 0, 5.5, -0.5);
        lg.add(new THREE.CylinderGeometry(0.26, 0.16, 0.55, 6), '#f3e2a8', 0, 5.15, -1.0); lg.add(new THREE.ConeGeometry(0.33, 0.3, 6), '#26332b', 0, 5.58, -1.0);
        const im = new THREE.InstancedMesh(lg.build(), lam(), lp.length); lp.forEach(([p, a], k) => { m4.makeRotationY(a); m4.setPosition(p[0], 0, p[1]); im.setMatrixAt(k, m4); }); im.name = 'mcLamps'; gr.add(im); stats.lamps = lp.length; }
      mcR.B.meshes(gr, mcTex(), night ? nightWinTex() : null, 'mc'); }
    if (theme.palms && !mcR) { /* s30b: palm rows behind the barriers on a street circuit by the sea (Tel Aviv), the Monaco palm model, kept out of roads, pits, folds and buildings */
      const inB = (x, z) => bl.some(b => { const dx = x - b.p[0], dz = z - b.p[1]; if (dx * dx + dz * dz > 900) return false; const c = Math.cos(b.yaw), sn = Math.sin(b.yaw), u = dx * c - dz * sn, v = dx * sn + dz * c; return Math.abs(u) < b.w / 2 + 1.5 && Math.abs(v) < b.d / 2 + 1.5; });
      const okP = (p, s, i, o) => !(D.fold[s][i] || D.inFoot(p[0], p[1], 1.6) || (D.inLane && D.inLane(p[0], p[1], 2)) || D.nearOther(p[0], p[1], -99999, 40) < o - 0.6 || inB(p[0], p[1]));
      const pl = []; for (let s = 0; s < 2; s++) for (let i = 4 + s * 6; i < N; i += 12) { if (((i / 120) | 0) % 3 === 2) continue; const o = D.off[s][i] + 2.6, p = px(T, i, (s ? -1 : 1) * o); if (okP(p, s, i, o)) pl.push(p); }
      if (pl.length) { const pg = new Merge(); pg.add(new THREE.CylinderGeometry(0.17, 0.3, 8.4, 6), night ? '#4a3a2a' : '#8b6b4a', 0, 4.2, 0);
        for (let k = 0; k < 8; k++) pg.add(new THREE.ConeGeometry(0.55, 4.4, 3).translate(0, 2.2, 0).rotateZ(-1.85 - (k % 2) * 0.35).scale(1, 1, 0.35), night ? '#1f3d22' : (k % 2 ? '#3f7f36' : '#4d9142'), 0, 8.3, 0, k * Math.PI / 4);
        pg.add(new THREE.IcosahedronGeometry(0.45, 0), '#6b5a2a', 0, 8.1, 0);
        const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
        const im = new THREE.InstancedMesh(pg.build(), lam(), pl.length); pl.forEach((p, k) => { const sc = 0.85 + ((k * 37) % 10) * 0.04; q4.setFromAxisAngle(up, k * 1.7); s3.set(sc, sc, sc); p3.set(p[0], 0, p[1]); m4.compose(p3, q4, s3); im.setMatrixAt(k, m4); }); im.name = 'ilPalms'; gr.add(im); stats.palms = pl.length; } }
  }
  // --- trees (two kinds), kept outside the barriers ---
  if (!sat && !theme.city) {
    const want = Math.min(theme.forest ? 1100 : 700, Math.round(N * (theme.forest ? 0.4 : 0.25))), ptsC = [], ptsR = [];
    const wantDesert = theme.desert;
    for (let tries = 0; tries < want * 4 && ptsC.length + ptsR.length < want; tries++) {
      const i = Math.floor(rnd() * N), s = rnd() < 0.5 ? 0 : 1, sg = s ? -1 : 1, o = D.off[s][i] + 6 + rnd() * (theme.forest ? 70 : 140);
      const p = px(T, i, sg * o); if (D.nearOther(p[0], p[1], -99999, 40) < HW + 14 || D.inFoot(p[0], p[1], 4.5)) continue;
      let ok = true; for (let j = -6; j <= 6; j += 3) { const k = (i + j + N) % N; if (Math.hypot(T.X[k] - p[0], T.Y[k] - p[1]) < D.off[s][k] + 4) ok = false; } if (!ok) continue;
      (rnd() < (wantDesert ? 0.9 : 0.45) ? ptsR : ptsC).push([p[0], p[1], 0.7 + rnd() * 0.8, rnd() * 6.28]);
    }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pp = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const put = (geo, color, pts) => { if (!pts.length) return; const im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color }), pts.length); pts.forEach(([x, y, k, r], n) => { q.setFromAxisAngle(up, r); sc.set(k, k * (0.85 + (n % 5) * 0.08), k); pp.set(x, 0, y); m.compose(pp, q, sc); im.setMatrixAt(n, m); }); gr.add(im); };
    const tc = new Merge(); tc.add(new THREE.ConeGeometry(3.2, 11, 7), night ? '#1d3a22' : '#2d6b34', 0, 7.5, 0); tc.add(new THREE.CylinderGeometry(0.45, 0.55, 2.4, 5), '#5b3d22', 0, 1.2, 0);
    const tr = new Merge(); if (wantDesert) { tr.add(new THREE.CylinderGeometry(0.3, 0.4, 9, 5), '#7a5a3a', 0, 4.5, 0); for (let k = 0; k < 5; k++) tr.add(new THREE.ConeGeometry(0.6, 4.5, 3), '#4f7a3a', Math.cos(k * 1.256) * 1.6, 8.6, Math.sin(k * 1.256) * 1.6, k * 1.256, 1, 0.35, 1); }
    else { tr.add(new THREE.IcosahedronGeometry(3.6, 0), night ? '#20402a' : '#3f7d3a', 0, 6.4, 0); tr.add(new THREE.IcosahedronGeometry(2.6, 0), night ? '#264a2e' : '#4c8e45', 1.6, 7.8, 0.8); tr.add(new THREE.CylinderGeometry(0.45, 0.6, 3.6, 5), '#5b3d22', 0, 1.8, 0); }
    const putM = (mg, pts) => { if (!pts.length) return; const im = new THREE.InstancedMesh(mg.build(), lam(), pts.length); pts.forEach(([x, y, k, r], n) => { q.setFromAxisAngle(up, r); sc.set(k, k * (0.85 + (n % 5) * 0.08), k); pp.set(x, 0, y); m.compose(pp, q, sc); im.setMatrixAt(n, m); }); gr.add(im); };
    putM(tc, ptsC); putM(tr, ptsR); stats.trees = ptsC.length + ptsR.length;
  }
  // --- floodlights for night races (s24c: instanced poles with an arm reaching over the barrier, a bright lamp bank, and one additive glow sprite per lamp) ---
  if (night && !sat) {
    const lp = [], st = !!theme.street, step = st ? 16 : 18, PH = st ? 11 : 17, arm = st ? 3.2 : 1.6;
    for (let s = 0; s < 2; s++) for (let i = 3 + s * (step >> 1); i < N; i += step) { const p = px(T, i, (s ? -1 : 1) * (D.off[s][i] + 2.2)); if (D.fold[s][i] || D.inFoot(p[0], p[1], 1, i)) continue; lp.push([p, s ? -1 : 1, i]); }
    const poleG = new Merge(); poleG.add(new THREE.CylinderGeometry(0.16, 0.26, PH, 5, 1, true), '#5a5e66', 0, PH / 2, 0); poleG.add(new THREE.BoxGeometry(0.18, 0.18, arm + 0.4), '#5a5e66', 0, PH - 0.2, -arm / 2);
    const pole = new THREE.InstancedMesh(poleG.build(), new THREE.MeshLambertMaterial({ vertexColors: true }), lp.length);
    const headG = new THREE.BoxGeometry(2.4, 0.42, 1.0).translate(0, PH - 0.55, -arm);
    const headM = new THREE.MeshBasicMaterial({ color: 0xfff6dc }); gr.userData.nightMats.push([headM, 'color', 1]);
    const head = new THREE.InstancedMesh(headG, headM, lp.length);
    const m = new THREE.Matrix4(), v = new THREE.Vector3();
    lp.forEach(([p, sg, i], k) => { const a = -ang(T, i) + (sg > 0 ? 0 : Math.PI); m.makeRotationY(a); m.setPosition(p[0], 0, p[1]); pole.setMatrixAt(k, m); head.setMatrixAt(k, m);
      v.set(0, PH - 0.75, -arm).applyMatrix4(m); gr.userData.lamps.push(v.x, v.y, v.z); });
    gr.add(pole, head);
    stats.lights = lp.length;
  }
  gr.userData.stats = stats;
  return gr;
}
// s24c: lit windows for buildings at night (emissive map: dark facade, a random mix of lit windows)
let _nwt = null;
function nightWinTex() { if (_nwt) return _nwt; const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 64, 128);
  let s = 9; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let yy = 3; yy < 126; yy += 6) for (let xx = 3; xx < 62; xx += 6) if (r() < 0.55) { const t = r(); x.fillStyle = t < 0.6 ? '#ffd9a0' : t < 0.85 ? '#fff4e0' : '#a8d4ff'; x.globalAlpha = 0.5 + r() * 0.5; x.fillRect(xx, yy, 3.5, 3.6); }
  x.globalAlpha = 1; _nwt = new THREE.CanvasTexture(c); _nwt.colorSpace = THREE.SRGBColorSpace; _nwt.wrapS = _nwt.wrapT = THREE.RepeatWrapping; return _nwt; }
// light pools under floodlights / city glow (ground pass) — night only
export function nightGlow(T, HW, D, groundMat, st = 18) { // s24c: the floodlights' pools on the road: bright and even, brightest under each lamp and on its side, fading into the run-off
  const N = T.N, pos = [], col = [], O = [-(HW + 6), -(HW + 1), -HW * 0.45, 0, HW * 0.45, HW + 1, HW + 6], c = new THREE.Color('#fff0d2');
  const lit = (i, o) => { let b = 0; for (const [s, ph] of [[1, 3], [-1, 3 + (st >> 1)]]) { const ii = (((i - ph) % st) + st) % st, da = Math.min(ii, st - ii) * (T.step || 2), lat = o * s; // distance along to the nearest lamp on this side, lateral distance from it
      const dl = (HW + 2.2) - lat; b += Math.exp(-(da * da) / (2 * 9.5 * 9.5)) * Math.exp(-(dl * dl) / (2 * 11 * 11)); }
    const e = Math.abs(o) > HW + 1.5 ? Math.max(0, 1 - (Math.abs(o) - HW - 1) / 5) : 1; return Math.min(1.2, 0.12 + 0.95 * b) * e; };
  for (let i = 0; i < N; i += 2) { const j = (i + 2) % N; if (!lowAt(T, i)) continue; /* every 2nd sample: the pools are 16-18 m apart */
    for (let q = 0; q < O.length - 1; q++) { const o0 = O[q], o1 = O[q + 1];
      const P = (k, o) => [T.X[k] - T.TY[k] * o, 0, T.Y[k] + T.TX[k] * o], a0 = P(i, o0), a1 = P(i, o1), b0 = P(j, o0), b1 = P(j, o1);
      pos.push(...a0, ...a1, ...b1, ...a0, ...b1, ...b0);
      for (const [k, o] of [[i, o0], [i, o1], [j, o1], [i, o0], [j, o1], [j, o0]]) { const v = lit(k, o); col.push(c.r * v, c.g * v, c.b * v); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return [g, groundMat({ vertexColors: true, opacity: 0.62, blending: THREE.AdditiveBlending }), 4.5];
}

// s12: a covered tunnel (Monaco, after Portier): side walls, a roof in short chunks (the ones over the camera fade out so a high camera is never blocked),
// strip lights in the ceiling, portals at both ends and a shadow over the road. Range = [first, last] sample.
export function buildTunnel(T, HW, range) {
  if (!range) return null;
  const N = T.N, D = T._d3, H = 7.2, grp = new THREE.Group(); grp.name = 'tunnel';
  const P = (i, o, y) => { i = ((Math.round(i) % N) + N) % N; return [T.X[i] - T.TY[i] * o, y, T.Y[i] + T.TX[i] * o]; };
  const wo = (i, s) => { const k = ((i % N) + N) % N; return Math.max(HW + 1.2, Math.min(HW + 3.2, D ? D.off[s > 0 ? 0 : 1][k] + 0.2 : HW + 2.4)); };
  const mk = () => ({ pos: [], col: [] }), c = new THREE.Color();
  const quad = (G, a, b, cc, d, color) => { c.set(color); G.pos.push(...a, ...b, ...cc, ...a, ...cc, ...d); for (let k = 0; k < 6; k++) G.col.push(c.r, c.g, c.b); };
  const geo = G => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(G.pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(G.col, 3)); g.computeVertexNormals(); return g; };
  const [a0, a1] = range, walls = mk(), lights = mk(), shade = mk(), chunks = [];
  for (let i = a0; i < a1; i++) { const j = i + 1;
    for (const s of [1, -1]) { const oi = s * wo(i, s), oj = s * wo(j, s);
      quad(walls, P(i, oi, 0), P(j, oj, 0), P(j, oj, H), P(i, oi, H), (i >> 2) % 2 ? '#e2dccf' : '#d9d2c3'); // tiled wall (s28l: lighter, lit tiles)
      quad(walls, P(i, oi * 0.98, 0.0), P(j, oj * 0.98, 0.0), P(j, oj * 0.98, 0.9), P(i, oi * 0.98, 0.9), '#e8e2d4'); } // pale skirting
    quad(shade, P(i, -wo(i, -1), 0.07), P(i, wo(i, 1), 0.07), P(j, wo(j, 1), 0.07), P(j, -wo(j, -1), 0.07), '#000000');
    if (i % 2 === 0) for (const o of [-HW * 0.55, HW * 0.55]) quad(lights, P(i, o - 0.4, H - 0.05), P(i, o + 0.4, H - 0.05), P(i + 1, o + 0.4, H - 0.05), P(i + 1, o - 0.4, H - 0.05), '#fff0c8');
    for (const s of [1, -1]) { const oi = s * wo(i, s) * 0.985, oj = s * wo(j, s) * 0.985; quad(lights, P(i, oi, H - 1.0), P(j, oj, H - 1.0), P(j, oj, H - 0.75), P(i, oi, H - 0.75), '#ffe6a8'); } } /* s28l: a continuous lamp band along both walls */
  for (let s0 = a0; s0 < a1; s0 += 8) { const R = mk(), s1 = Math.min(a1, s0 + 8);
    for (let i = s0; i < s1; i++) { const j = i + 1, L = -wo(i, -1) - 0.6, Rr = wo(i, 1) + 0.6, Lj = -wo(j, -1) - 0.6, Rj = wo(j, 1) + 0.6;
      quad(R, P(i, L, H), P(i, Rr, H), P(j, Rj, H), P(j, Lj, H), '#a39d92'); // ceiling (seen from below)
      quad(R, P(i, L, H + 1.6), P(i, Rr, H + 1.6), P(j, Rj, H + 1.6), P(j, Lj, H + 1.6), (i >> 3) % 2 ? '#8f8a80' : '#8a857b'); // top
      for (const [o1, o2] of [[L, Lj], [Rr, Rj]]) quad(R, P(i, o1, H), P(j, o2, H), P(j, o2, H + 1.6), P(i, o1, H + 1.6), '#9d978c'); }
    const m = new THREE.Mesh(geo(R), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 1 }));
    const k = Math.round((s0 + s1) / 2), cp = P(k, 0, 0); m.userData = { cx: cp[0], cz: cp[2] }; chunks.push(m); grp.add(m); }
  // portals: a thick facade with the name over each mouth
  for (const [i, dir] of [[a0, -1], [a1, 1]]) { const F = mk(), L = -wo(i, -1) - 6, Rr = wo(i, 1) + 6, d2 = i + dir * 1.2;
    quad(F, P(i, L, H), P(i, Rr, H), P(i, Rr, H + 4.5), P(i, L, H + 4.5), '#d9d2c3'); quad(F, P(d2, L, H), P(d2, Rr, H), P(d2, Rr, H + 4.5), P(d2, L, H + 4.5), '#cfc8b8');
    quad(F, P(i, L, 0), P(i, -wo(i, -1), 0), P(i, -wo(i, -1), H), P(i, L, H), '#d4cdbd'); quad(F, P(i, wo(i, 1), 0), P(i, Rr, 0), P(i, Rr, H), P(i, wo(i, 1), H), '#d4cdbd');
    quad(F, P(i, -HW * 0.9, H + 1.2), P(i, HW * 0.9, H + 1.2), P(i, HW * 0.9, H + 2.6), P(i, -HW * 0.9, H + 2.6), '#1d3f73');
    const m = new THREE.Mesh(geo(F), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 1 })); const cp = P(i, 0, 0); m.userData = { cx: cp[0], cz: cp[2] }; chunks.push(m); grp.add(m); }
  grp.add(new THREE.Mesh(geo(walls), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x5a5244 }))); /* s28l: the lamps light the walls */
  const lm = new THREE.Mesh(geo(lights), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); grp.add(lm);
  const sh = new THREE.Mesh(geo(shade), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); sh.renderOrder = 6; grp.add(sh);
  grp.userData = { chunks, range, H };
  return grp;
}

// bridge deck for the raised branch of a self-crossing track: road, lines, parapets, girders and piers (depth-tested)
export function buildBridge(T, HW) {
  if (!T.hasBridge) return null;
  const qiddiya = T.def && T.def.id === 'sa-2028';
  const N = T.N, Z = T.Z, pos = [], col = [], c = new THREE.Color();
  const P = (i, o, y) => [T.X[i] - T.TY[i] * o, y, T.Y[i] + T.TX[i] * o];
  const quad = (a, b, cc, d, color) => { c.set(color); pos.push(...a, ...b, ...cc, ...a, ...cc, ...d); for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b); };
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N; if (Z[i] < 0.3 && Z[j] < 0.3) continue; if (T.EM && (T.EM[i] || T.EM[j])) continue;
    const zi = Z[i] + 0.02, zj = Z[j] + 0.02, E = HW + (qiddiya ? 0.9 : 1.4);
    // Keep the elevated section looking like racing tarmac, not a massive concrete viaduct.
    quad(P(i, -(HW - 0.25), zi + 0.01), P(i, HW - 0.25, zi + 0.01), P(j, HW - 0.25, zj + 0.01), P(j, -(HW - 0.25), zj + 0.01), qiddiya ? '#42464b' : ((i >> 3) % 2 ? '#3b3c42' : '#393a40'));
    for (const side of [1, -1]) {
      const kerb = qiddiya && (Math.floor(i / 5) % 2 === 0) ? '#e10600' : '#f2f2f2';
      quad(P(i, side * (HW - 0.25), zi + 0.01), P(i, side * (HW + 0.45), zi + 0.01), P(j, side * (HW + 0.45), zj + 0.01), P(j, side * (HW - 0.25), zj + 0.01), kerb);
      quad(P(i, side * (HW + 0.45), zi), P(i, side * E, zi), P(j, side * E, zj), P(j, side * (HW + 0.45), zj), qiddiya ? '#4b5056' : '#6f7075');
      quad(P(i, side * E, zi), P(i, side * E, zi + (qiddiya ? 0.65 : 1.1)), P(j, side * E, zj + (qiddiya ? 0.65 : 1.1)), P(j, side * E, zj), qiddiya ? '#858b91' : '#c9cbd0');
      if (!qiddiya) quad(P(i, side * E, zi - 1.3), P(i, side * E, zi), P(j, side * E, zj), P(j, side * E, zj - 1.3), '#8a8d93');
    }
    if (!qiddiya) {
      quad(P(i, -E, zi - 1.3), P(i, E, zi - 1.3), P(j, E, zj - 1.3), P(j, -E, zj - 1.3), '#55585e');
      if (i % 9 === 0 && Z[i] > 2.5) for (const side of [1, -1]) {
        const p = P(i, side * (HW + 0.6), 0), [x, , z] = p; let clear = true;
        for (let k = 0; k < N; k += 2) { if (Z[k] > 0.3) continue; if (Math.hypot(T.X[k] - x, T.Y[k] - z) < HW + 2.5) { clear = false; break; } }
        if (!clear) continue;
        const w = 0.9, y1 = Z[i] - 1.3, cs = [[-w, -w], [w, -w], [w, w], [-w, w]];
        for (let q = 0; q < 4; q++) { const a = cs[q], b = cs[(q + 1) % 4]; quad([x + a[0], 0, z + a[1]], [x + b[0], 0, z + b[1]], [x + b[0], y1, z + b[1]], [x + a[0], y1, z + a[1]], '#a2a5ab'); }
      }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.name = 'bridge'; return m;
}

// s13: raised road — banked corners (the surface tilts across, inside edge at ground level) and hills (the road on its embankment): asphalt, kerbs,
// edge lines, run-off out to the barriers, barriers on both sides, and grass slopes down to the ground. Replaces the flat ground layers there.
const BRICK_TOP = 2.0; /* s30j: the AVUS brick lip: the high-side wall stands this far past the white line */
let _brickTex = null;
function brickTex() { /* s30j: a 2 m x 2 m tile of brick courses (8 courses, half-bond), the AVUS banking's surface and wall */
  if (_brickTex) return _brickTex; const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
  x.fillStyle = '#6f645b'; x.fillRect(0, 0, 256, 256); const pal = ['#8c3d2b', '#9a4733', '#7c3426', '#a4553c', '#86402f', '#93503a', '#713022'];
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let r = 0; r < 8; r++) { const y0 = r * 32, sh = r % 2 ? 32 : 0; for (let b = -1; b < 4; b++) { const x0 = b * 64 + sh; x.fillStyle = pal[Math.floor(rnd() * pal.length)]; x.fillRect(x0 + 2, y0 + 2, 60, 28);
    x.fillStyle = 'rgba(0,0,0,' + (rnd() * 0.18).toFixed(3) + ')'; x.fillRect(x0 + 2, y0 + 2, 60, 28); x.fillStyle = 'rgba(255,230,200,0.07)'; x.fillRect(x0 + 2, y0 + 2, 60, 5); } }
  for (let n = 0; n < 2500; n++) { x.fillStyle = 'rgba(0,0,0,' + (rnd() * 0.12).toFixed(3) + ')'; x.fillRect(rnd() * 256, rnd() * 256, 2, 2); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace; return (_brickTex = t); }
export function buildRaised(T, HW) {
  if (!T.raised || !T.EM) return null;
  const N = T.N, Z = T.Z, BS = T.BS, D = T._d3, pos = [], col = [], c = new THREE.Color();
  if (!D) return null;
  const BR = !!(T.features && T.features.brick), bp = [], bu = [], bc = []; let tbm = 0; if (BR) for (let i = 0; i < N; i++) tbm = Math.max(tbm, Math.abs(BS[i] || 0)); /* s30j: brick parts (own textured mesh) */
  const bw = i => BR && tbm > 0 ? Math.abs(BS[i] || 0) / tbm : 0, sl = [0]; for (let i = 1; i <= N; i++) sl[i] = sl[i - 1] + Math.hypot(T.X[i % N] - T.X[i - 1], T.Y[i % N] - T.Y[i - 1]);
  const bq = (a, b, cc, d, ua, ub, ucc, ud, sh) => { bp.push(...a, ...b, ...cc, ...a, ...cc, ...d); bu.push(...ua, ...ub, ...ucc, ...ua, ...ucc, ...ud); for (let k = 0; k < 6; k++) bc.push(sh, sh, sh); };
  const P = (i, o, y) => [T.X[i] - T.TY[i] * o, y, T.Y[i] + T.TX[i] * o];
  const zb = (i, o) => Math.max(0.03, Z[i] + o * (BS[i] || 0)) + 0.03, ER = HW + 0.9;
  const zf = (i, o) => Math.abs(o) <= ER ? zb(i, o) : Math.max(0.03, zb(i, Math.sign(o) * ER) - 0.035 * (Math.abs(o) - ER)); // s18: past the kerb the run-off stays level with the top of the banking (gentle fall-away), it no longer keeps climbing at the bank angle into a 10 m wall
  const quad = (a, b, cc, d, color) => { c.set(color); pos.push(...a, ...b, ...cc, ...a, ...cc, ...d); for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b); };
  const band = (i, j, o0, o1, color, dy = 0) => quad(P(i, o0, zf(i, o0) + dy), P(i, o1, zf(i, o1) + dy), P(j, o1, zf(j, o1) + dy), P(j, o0, zf(j, o0) + dy), color);
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N; if (!T.EM[i] && !T.EM[j]) continue; if (Z[i] < 0.12 && Z[j] < 0.12) continue;
    const oL = Math.max(HW + 1.2, D.off[0][i]), oR = Math.max(HW + 1.2, D.off[1][i]), oLj = Math.max(HW + 1.2, D.off[0][j]), oRj = Math.max(HW + 1.2, D.off[1][j]);
    const kerb = (i >> 1) % 2 ? '#e8e8e8' : '#d0161b', bank = BS[i] || BS[j];
    const wb = Math.min(bw(i), bw(j)), brk = wb >= 0.35, si = sl[i] / 2, sj = sl[i + 1] / 2; /* s30j: the steep part of the AVUS banking is brick, the ramps asphalt (a seam across, as on the real one) */
    if (brk) { const n = Math.ceil((2 * HW - 0.5) / 2); for (let q = 0; q < n; q++) { const o0 = -HW + 0.25 + (2 * HW - 0.5) * q / n, o1 = -HW + 0.25 + (2 * HW - 0.5) * (q + 1) / n;
      bq(P(i, o0, zf(i, o0)), P(i, o1, zf(i, o1)), P(j, o1, zf(j, o1)), P(j, o0, zf(j, o0)), [o0 / 2, si], [o1 / 2, si], [o1 / 2, sj], [o0 / 2, sj], 0.78); } }
    else band(i, j, -HW + 0.25, HW - 0.25, (i >> 3) % 2 ? '#3b3c42' : '#393a40');
    for (const s of [1, -1]) {
      band(i, j, s * (HW - 0.25), s * HW, '#f2f2f2', 0.005);
      band(i, j, s * HW, s * (HW + 0.9), bank ? kerb : '#3d3e44', 0.005);
      const oi = s > 0 ? oL : oR, oj = s > 0 ? oLj : oRj;
      quad(P(i, s * (HW + 0.9), zf(i, s * (HW + 0.9))), P(i, s * oi, zf(i, s * oi)), P(j, s * oj, zf(j, s * oj)), P(j, s * (HW + 0.9), zf(j, s * (HW + 0.9))), bank && s * (BS[i] || 0) > 0 ? '#9a9486' : '#4f8a3a'); // run-off (gravel on a banking's high side)
      const zi = zf(i, s * oi), zj = zf(j, s * oj);
      if (BR && s * (BS[i] || 0) > 0 && Math.max(bw(i), bw(j)) > 0.02) { /* s30j: AVUS high side: a brick wall on the top edge (inner face, cap, outer face down to the ground) */
        const hi = 1.05 + 0.85 * Math.min(1, bw(i) * 3), hj = 1.05 + 0.85 * Math.min(1, bw(j) * 3), T0 = 0.6, ui = sl[i] / 2, uj = sl[i + 1] / 2;
        bq(P(i, s * oi, zi - WALL_SKIRT), P(i, s * oi, zi + hi), P(j, s * oj, zj + hj), P(j, s * oj, zj - WALL_SKIRT), [ui, (zi - WALL_SKIRT) / 2], [ui, (zi + hi) / 2], [uj, (zj + hj) / 2], [uj, (zj - WALL_SKIRT) / 2], 1);
        bq(P(i, s * oi, zi + hi), P(i, s * (oi + T0), zi + hi), P(j, s * (oj + T0), zj + hj), P(j, s * oj, zj + hj), [ui, 0], [ui, 0.3], [uj, 0.3], [uj, 0], 1.15);
        bq(P(i, s * (oi + T0), zi + hi), P(i, s * (oi + T0), -WALL_SKIRT), P(j, s * (oj + T0), -WALL_SKIRT), P(j, s * (oj + T0), zj + hj), [ui, (zi + hi) / 2], [ui, -WALL_SKIRT / 2], [uj, -WALL_SKIRT / 2], [uj, (zj + hj) / 2], 0.9);
        continue; }
      quad(P(i, s * oi, zi - WALL_SKIRT), P(i, s * oi, zi + 1.05), P(j, s * oj, zj + 1.05), P(j, s * oj, zj - WALL_SKIRT), (i >> 4) % 4 === 0 ? '#e10600' : '#c9cbd0'); // barrier (s29s: + skirt)
      quad(P(i, s * (oi + 0.05), zi + 0.75), P(i, s * (oi + 0.05), zi + 1.0), P(j, s * (oj + 0.05), zj + 1.0), P(j, s * (oj + 0.05), zj + 0.75), '#2a5fb5');
      const wi = Math.min(40, zi * 3 + 0.5), wj = Math.min(40, zj * 3 + 0.5); // embankment slope to the ground (s18: ~18°, a grassy bank, not a wall)
      quad(P(i, s * oi, zi), P(i, s * (oi + wi), 0.02), P(j, s * (oj + wj), 0.02), P(j, s * oj, zj), '#5d8f45');
    }
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.name = 'raised'; if (!bp.length) return m;
  const gb = new THREE.BufferGeometry(); gb.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); gb.setAttribute('uv', new THREE.Float32BufferAttribute(bu, 2)); gb.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3)); gb.computeVertexNormals();
  const mb = new THREE.Mesh(gb, new THREE.MeshLambertMaterial({ map: brickTex(), vertexColors: true, side: THREE.DoubleSide })); mb.name = 'raisedBrick';
  const grp = new THREE.Group(); grp.name = 'raised'; grp.add(m, mb); return grp; /* s30j */
}
// s13: covered sections — a hotel block bridging the road, a grandstand built over it, or the Sphere beside a covered stretch
export function buildCovers(T, HW) {
  if (!T.covers || !T.covers.length) return null;
  const N = T.N, D = T._d3, grp = new THREE.Group(); grp.name = 'covers'; if (!D) return null;
  const lam = col => new THREE.MeshLambertMaterial({ color: col, emissive: new THREE.Color(col).multiplyScalar(0.38) }); // undersides stay readable from the car
  const box = (w, h, d, col, x, y, z, yaw) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(col)); m.position.set(x, y, z); m.rotation.y = yaw; grp.add(m); return m; };
  T.covers.forEach(cv => {
    const a = cv.a, b = cv.b, mid = ((Math.round((a + b) / 2) % N) + N) % N, len = (b - a) * T.step, yaw = -Math.atan2(T.TY[mid], T.TX[mid]);
    const oL = Math.max(HW + 2, D.off[0][mid]) + 1.5, oR = Math.max(HW + 2, D.off[1][mid]) + 1.5, span = oL + oR + 2, cOff = (oL - oR) / 2;
    const C = [T.X[mid] - T.TY[mid] * cOff, T.Y[mid] + T.TX[mid] * cOff];
    const at = (f, o) => [C[0] + T.TX[mid] * f - T.TY[mid] * o, C[1] + T.TY[mid] * f + T.TX[mid] * o];
    const H0 = cv.kind === 'stand' ? 7.5 : 9;
    for (const f of [-len / 2 + 1, len / 2 - 1]) for (const o of [-span / 2, span / 2]) { const p = at(f, o); box(1.4, H0, 1.4, '#9aa0aa', p[0], H0 / 2, p[1], yaw); } // pillars outside the barriers
    if (cv.kind === 'hotel') { // the Yas hotel: a long deck across the road with the glass block above it
      box(len, 2.2, span + 2, '#e9ecef', C[0], H0 + 1.1, C[1], yaw);
      const g = box(len * 0.9, 9, span * 0.8, '#7fb3d5', C[0], H0 + 6.7, C[1], yaw); g.material.emissive = new THREE.Color('#123a55');
      box(len * 1.15, 0.5, span * 1.25, '#f4f6f8', C[0], H0 + 11.5, C[1], yaw); // roof lattice (flat)
    } else if (cv.kind === 'stand') { // a grandstand built over the track: underside deck, raked seating, roof
      box(len, 1.2, span + 2, '#8a8f99', C[0], H0 + 0.6, C[1], yaw);
      for (let r = 0; r < 4; r++) { const p = at(0, -span / 2 + 3 + r * 3.2); const s = box(len, 1.4, 3.2, r % 2 ? '#c84a3a' : '#2d5fa8', p[0], H0 + 1.9 + r * 1.4, p[1], yaw); }
      box(len, 0.4, span + 4, '#e8e8ec', C[0], H0 + 9, C[1], yaw);
    } else { // the Sphere section: a covered stretch (deck + LED fascia) with the giant sphere beside it
      box(len, 1.6, span + 2, '#30333a', C[0], H0 + 0.8, C[1], yaw);
      const led = box(len, 1.2, 0.2, '#ff3d7f', at(0, -span / 2 - 1.1)[0], H0 + 0.8, at(0, -span / 2 - 1.1)[1], yaw); led.material.emissive = new THREE.Color('#ff1a66');
      let side = 1; if (D.off[0][mid] > D.off[1][mid]) side = 1; else side = -1;
      // s24c: the real Sphere (157 m wide, 112 m tall) at its real spot east of the Strip, an LED skin that glows day and night
      let sp = at(0, side * (span / 2 + 34)), R = 28; const dd = T.def && T.def.c;
      if (dd) { const rx = (-115.1617 - dd[1]) * 111320 * Math.cos(dd[0] * Math.PI / 180), rz = -(36.1210 - dd[0]) * 110574; let md = 1e9; for (let k = 0; k < N; k += 2) md = Math.min(md, Math.hypot(T.X[k] - rx, T.Y[k] - rz)); if (md > 40) { sp = [rx, rz]; R = Math.min(78, md - 12); } }
      let ok = true; for (let k = 0; k < N; k += 3) if (Math.hypot(T.X[k] - sp[0], T.Y[k] - sp[1]) < R + 8) { ok = false; break; }
      if (ok) { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#0a1a5a'); g.addColorStop(0.5, '#e8106a'); g.addColorStop(1, '#ffb000'); x.fillStyle = g; x.fillRect(0, 0, 512, 256);
          x.fillStyle = 'rgba(255,255,255,.9)'; x.font = 'bold 54px Arial'; x.textAlign = 'center'; x.fillText('LAS VEGAS', 128, 120); x.fillText('GRAND PRIX', 128, 178); x.fillText('LAS VEGAS', 384, 120); x.fillText('GRAND PRIX', 384, 178);
          for (let k = 0; k < 16; k++) { x.fillStyle = k % 2 ? '#111' : '#fff'; x.fillRect(k * 32, 222, 32, 16); x.fillStyle = k % 2 ? '#fff' : '#111'; x.fillRect(k * 32, 238, 32, 16); }
          const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = THREE.RepeatWrapping;
          const s = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 24), new THREE.MeshBasicMaterial({ map: tx, fog: false })); s.position.set(sp[0], R * 0.72, sp[1]); grp.add(s); }
    }
  });
  return grp;
}

// s20: real structures over and beside the track, laid from map data (T.structs, see mapStructs in game.js): road overpasses, footbridges, the Vegas monorail,
// the Monza oval banking over Serraglio, plus the real grandstand footprints (Foro Sol, the Hockenheim Motodrom) raised as raked stands. Decks clear the road by
// at least `cl` metres; piers and stair towers only ever stand outside the road + run-off and the pit lane. Absolute heights (not lifted again). Merged: 4 draws.
export function buildStructs(T, HW, F, hRoad, hLand) {
  const S = T.structs, D = T._d3; if (!S || !D || (!S.b.length && !S.g.length)) return null;
  const N = T.N, grp = new THREE.Group(); grp.name = 'structs'; grp.userData.noLift = true; const ceil = [], pierL = [];
  const conc = new Merge(), shad = new Merge(), top = new Merge(), box = new THREE.BoxGeometry(1, 1, 1);
  const PL = F && F.PIT, hw = T.HW || HW;
  const CS = 24, grid = new Map(), key = (a, b) => a * 100003 + b; for (let i = 0; i < N; i++) { const k = key(Math.floor(T.X[i] / CS), Math.floor(T.Y[i] / CS)); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(i); }
  const nearIdx = (x, y, R) => { let bd = 1e9, bi = -1; const gx = Math.floor(x / CS), gy = Math.floor(y / CS), r = Math.ceil(R / CS); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const L = grid.get(key(gx + a, gy + b)); if (!L) continue; for (const j of L) { const d = Math.hypot(T.X[j] - x, T.Y[j] - y); if (d < bd) { bd = d; bi = j; } } } return [bi, bd]; };
  const inPit = (x, y, m) => { if (!PL || !PL.N || PL.N !== N || PL.E0 == null) return false; if (PL.LX && D.inLane && D.inLane(x, y, m)) return true; /* s21: the lane on its real path */ for (let d = PL.E0 - 12; d <= PL.X1 + 12; d += 2) { const i = ((d % N) + N) % N, la = (F.pitLat ? F.pitLat(d, hw) : hw + (PL.lane || 6)) * (PL.side || 1), hf = (PL.halfA && PL.halfA[i]) || PL.half || 3;
      const dx = x - T.X[i], dy = y - T.Y[i]; if (Math.abs(dx * T.TX[i] + dy * T.TY[i]) > 1.4) continue; const lat = -dx * T.TY[i] + dy * T.TX[i]; if (Math.sign(lat) === Math.sign(la) && Math.abs(lat) < Math.abs(la) + hf + m) return true; } return false; }; // the pit lane and everything between it and the track
  const free = (x, y, m) => !D.inFoot(x, y, m) && !inPit(x, y, m) && nearIdx(x, y, 48)[1] > hw + m;
  const B = (col, x, y, z, ry, sx, sy, sz, M) => (M || conc).add(box, col, x, y, z, ry, sx, sy, sz);
  const freeBox = (x, y, ux, uy, hl, hw2, m) => { const nx = -uy, ny = ux; for (const a of [-hl, 0, hl]) for (const c of [-hw2, 0, hw2]) if (!free(x + ux * a + nx * c, y + uy * a + ny * c, m)) return false; return true; };
  S.b.forEach(b => { const pl = b.pl.map(v => v.slice()), w = b.w, k = b.k, th = k === 'foot' ? 0.8 : k === 'rail' ? 1.8 : 1.5;
    for (const end of [0, 1]) { const e = end ? pl[pl.length - 1] : pl[0], f = end ? pl[pl.length - 2] : pl[1], L = Math.hypot(e[0] - f[0], e[1] - f[1]) || 1, ux = (e[0] - f[0]) / L, uy = (e[1] - f[1]) / L; let x = e[0], y = e[1], ext = 0;
      while (ext < 45 && !freeBox(x, y, ux, uy, 2.5, w / 2 + 0.5, 0.8)) { x += ux * 1.5; y += uy * 1.5; ext += 1.5; } if (ext > 0 && ext < 45) { if (end) pl.push([x, y]); else pl.unshift([x, y]); } } // the deck reaches solid ground beyond the run-off
    // deck height: the road under it + clearance, never below the land it spans
    let yb = -1e9, yl = -1e9; const samp = []; for (let s = 0; s < pl.length - 1; s++) { const a = pl[s], c = pl[s + 1], L = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(1, Math.ceil(L / 2)); for (let q = 0; q <= n; q++) { const x = a[0] + (c[0] - a[0]) * q / n, y = a[1] + (c[1] - a[1]) * q / n; samp.push([x, y]); } }
    samp.forEach(([x, y]) => { const [j, d] = nearIdx(x, y, 60); if (j >= 0 && d < hw + w / 2 + 4) yb = Math.max(yb, F.surfZ(T, j, x, y) + b.cl); yl = Math.max(yl, hLand(T, x, y)); });
    if (yb < -1e8) return; yb = Math.max(yb, yl + 2.5); b.yb = yb;
    const deckC = k === 'foot' ? '#c9ccd2' : k === 'rail' ? '#d8d8d4' : k === 'oval' ? '#b9b3a8' : '#a9adb3', sideC = k === 'foot' ? '#1d3557' : k === 'oval' ? '#d9d4c9' : '#8f949b';
    for (let s = 0; s < pl.length - 1; s++) { const a = pl[s], c = pl[s + 1], dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy); if (L < 0.3) continue; const ux = dx / L, uy = dy / L, nx = -uy, ny = ux, ry = -Math.atan2(dy, dx), mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2, Le = L + Math.min(w * 0.4, 3);
      ceil.push([a[0], a[1], c[0], c[1], w / 2 + 0.6, yb]);
      B(deckC, mx, yb + th / 2, my, ry, Le, th, w);
      if (k === 'rail') { B('#e3e3df', mx, yb + th + 1.6, my, ry, Le, 3.0, 3.0); B('#2b6cb0', mx, yb + th + 2.2, my, ry, Le, 0.5, 3.06); continue; } // monorail beam + train-height fascia
      const ph = k === 'foot' ? 1.5 : k === 'oval' ? 1.3 : 1.1, pt = k === 'foot' ? 0.12 : 0.35;
      for (const sg of [-1, 1]) { const ox = mx + nx * sg * (w / 2 - pt / 2), oy = my + ny * sg * (w / 2 - pt / 2); B(sideC, ox, yb + th + ph / 2, oy, ry, Le, ph, pt); }
      if (k === 'foot') { for (const sg of [-1, 1]) { const ox = mx + nx * sg * (w / 2 + 0.06), oy = my + ny * sg * (w / 2 + 0.06); B('#e10600', ox, yb + 0.25, oy, ry, Le, 0.3, 0.06); } B('#dfe3e8', mx, yb + th + 2.9, my, ry, Le, 0.18, w + 0.4); } // red trim + a light roof (covered footbridge)
      if (k === 'oval') { B('#c8c2b6', mx + nx * (w / 2 + 0.4), yb + th + 2.2, my + ny * (w / 2 + 0.4), ry, Le, 2.4, 0.4); } // the banking's high wall
    }
    // piers: every ~20 m (road / oval / rail) or at the ends (footbridges), only outside the road, run-off and pit lane
    const sp = k === 'foot' ? 1e9 : k === 'oval' ? 16 : 20; let acc = sp * 0.5; const piers = [];
    for (let s = 0; s < pl.length - 1; s++) { const a = pl[s], c = pl[s + 1], L = Math.hypot(c[0] - a[0], c[1] - a[1]); for (let u = 0; u < L; u += 2) { acc += 2; if (acc >= sp) { const x = a[0] + (c[0] - a[0]) * u / L, y = a[1] + (c[1] - a[1]) * u / L; { const ux = (c[0] - a[0]) / L, uy = (c[1] - a[1]) / L; if (freeBox(x, y, ux, uy, 1.2, k === 'foot' ? 0.6 : w * 0.45, 1.0)) { piers.push([x, y, -Math.atan2(c[1] - a[1], c[0] - a[0])]); acc = 0; } } } } }
    const e0 = pl[0], e1 = pl[pl.length - 1]; for (const [e, f] of [[e0, pl[1]], [e1, pl[pl.length - 2]]]) { const dx = f[0] - e[0], dy = f[1] - e[1], L = Math.hypot(dx, dy) || 1; if (freeBox(e[0], e[1], dx / L, dy / L, 2.2, Math.max(2.2, w * 0.45), 0.5)) piers.push([e[0], e[1], -Math.atan2(dy, dx), 1]); }
    piers.forEach(([x, y, ry, end]) => { const g0 = hLand(T, x, y) - 0.6, h = yb - g0; if (h < 0.5) return; pierL.push([+x.toFixed(1), +y.toFixed(1), k === 'foot' && end ? 3.2 : k === 'foot' ? 0.5 : w * 0.45 + 1]);
      if (k === 'foot' && end) { B('#59616b', x, g0 + (h + th + 3) / 2, y, ry, 4.2, h + th + 3, 4.2); B('#1d3557', x, g0 + h + th + 2.6, y, ry, 4.4, 0.9, 4.4); } // stair / lift tower
      else if (k === 'foot') B('#6b7280', x, g0 + h / 2, y, ry, 0.7, h, 0.7);
      else { const pw = k === 'rail' ? 1.6 : Math.min(2.0, 1.1 + w * 0.05), nx = Math.sin(ry), ny = Math.cos(ry); for (const o of (k === 'rail' || w < 9 ? [0] : [-w * 0.3, w * 0.3])) B('#9ba1a8', x + nx * o, g0 + h / 2, y + ny * o, ry, pw, h, pw); B('#8d939a', x, yb - 0.45, y, ry, pw + 0.8, 0.9, w * 0.92); } });
    // its shadow on the road (a dark band where the deck passes over)
    samp.forEach(([x, y], q) => { if (q % 1) return; const [j, d] = nearIdx(x, y, 40); if (j < 0 || d > hw + 1.2) return; const s = Math.min(q, samp.length - 2), a = samp[s], c = samp[s + 1], dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy) || 1;
      shad.add(box, '#000000', x, F.surfZ(T, j, x, y) + 0.06, y, -Math.atan2(dy, dx), 2.05, 0.02, w); });
  });
  // grandstands from their real footprints: a raked seating deck rising away from the track (crowd rows run parallel to the road), concrete sides
  const walls = new Merge(); let any = false;
  S.g.forEach(st => { let p = []; st.p.forEach((v, n) => { const c = st.p[(n + 1) % st.p.length], L = Math.hypot(c[0] - v[0], c[1] - v[1]), m = Math.max(1, Math.ceil(L / 3)); for (let q = 0; q < m; q++) p.push([v[0] + (c[0] - v[0]) * q / m, v[1] + (c[1] - v[1]) * q / m]); }); if (p.length < 3) return;
    const info = p.map(v => nearIdx(v[0], v[1], 160)); // keep every corner outside the road / run-off: push it out along the nearest normal
    p.forEach((v, n) => { if (info[n][0] < 0) return; for (let it = 0; it < 70 && (D.inFoot(v[0], v[1], 1.0) || inPit(v[0], v[1], 1.0)); it++) { const j = nearIdx(v[0], v[1], 96)[0]; if (j < 0) break; const lat = -(v[0] - T.X[j]) * T.TY[j] + (v[1] - T.Y[j]) * T.TX[j], sg = lat >= 0 ? 1 : -1; v[0] += -T.TY[j] * sg * 1.0; v[1] += T.TX[j] * sg * 1.0; } info[n] = nearIdx(v[0], v[1], 160); });
    const dmin = Math.min(...info.map(q => q[1])), depth = Math.max(...info.map(q => q[1])) - dmin, ht = info.map((q, n) => hLand(T, p[n][0], p[n][1]) + Math.min(26, 3.2 + 0.5 * Math.max(0, q[1] - dmin)));
    const tri = THREE.ShapeUtils.triangulateShape(p.map(v => new THREE.Vector2(v[0], v[1])), []); if (!tri.length) return; any = true;
    const pos = [], uv = [], nor = []; tri.forEach(f => f.forEach(n => { pos.push(p[n][0], ht[n], p[n][1]); uv.push((info[n][0] * 2) / 5, info[n][1] / 3.2); }));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    { const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) if (nn.getY(i) < 0) nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i)); } top.add(g, STAND_TINT[S.g.indexOf(st) % STAND_TINT.length], 0, 0, 0); g.dispose();
    for (let n = 0; n < p.length; n++) { const a = p[n], c = p[(n + 1) % p.length], ya = ht[n], yc = ht[(n + 1) % p.length], ga = hLand(T, a[0], a[1]) - 1, gc = hLand(T, c[0], c[1]) - 1;
      const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute([a[0], ga, a[1], c[0], gc, c[1], c[0], yc, c[1], a[0], ga, a[1], c[0], yc, c[1], a[0], ya, a[1]], 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(0), 2)); wg.computeVertexNormals(); walls.add(wg, '#9a9fa6', 0, 0, 0); wg.dispose();
      const L = Math.hypot(c[0] - a[0], c[1] - a[1]), ry = -Math.atan2(c[1] - a[1], c[0] - a[0]), da = info[n][1] - dmin, dc = info[(n + 1) % p.length][1] - dmin, mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2;
      if (da < 3 && dc < 3) B(n % 6 < 3 ? '#e10600' : '#f4f4f4', mx, Math.max(ya, yc) - 0.6, my, ry, L + 0.3, 1.6, 0.4, walls); // front fascia (advertising band)
      else B('#e8e8ec', mx, Math.max(ya, yc) + 0.5, my, ry, L + 0.3, 1.0, 0.35, walls);
      if (da > depth * 0.7 && dc > depth * 0.7 && depth > 14) { const jj = nearIdx(mx, my, 160)[0]; if (jj >= 0) { let tx = T.X[jj] - mx, ty = T.Y[jj] - my; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl; const rl = Math.min(16, depth * 0.55), hy = Math.max(ya, yc) + 5.5;
        B('#eef0f2', mx + tx * rl / 2, hy, my + ty * rl / 2, ry, L + 0.6, 0.45, rl, walls); B('#8e949b', mx, (hLand(T, mx, my) + hy) / 2, my, ry, 0.5, hy - hLand(T, mx, my), 0.5, walls); } } } // roof canopy over the back rows on its columns
  });
  const lam = new THREE.MeshLambertMaterial({ vertexColors: true });
  if (!conc.empty) { const m = new THREE.Mesh(conc.build(), lam); m.name = 'structDecks'; grp.add(m); }
  if (!walls.empty) { const m = new THREE.Mesh(walls.build(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.name = 'standWalls'; grp.add(m); }
  if (any) { const m = new THREE.Mesh(top.build(), new THREE.MeshLambertMaterial({ map: crowdTex(), vertexColors: true, side: THREE.DoubleSide, emissive: new THREE.Color('#303030') })); m.name = 'standSeats'; grp.add(m); }
  if (!shad.empty) { const m = new THREE.Mesh(shad.build(), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.name = 'structShadow'; m.userData.decal = true; m.renderOrder = 1; grp.add(m); }
  grp.userData.ceil = ceil; grp.userData.piers = pierL; return grp;
}
const STAND_TINT = ['#ffffff', '#ffd0d0', '#d0dcff', '#fff0c8'];
let _crowdT = null;
function crowdTex() { if (_crowdT) return _crowdT; const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#56606e'; x.fillRect(0, 0, 64, 64);
  const cols = ['#e10600', '#ffffff', '#1d4ed8', '#f59e0b', '#111827', '#16a34a', '#f472b6', '#facc15', '#9ca3af']; let s = 7; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let row = 0; row < 4; row++) { x.fillStyle = '#2f353d'; x.fillRect(0, row * 16 + 13, 64, 3); for (let k = 0; k < 16; k++) { if (r() < 0.08) continue; x.fillStyle = cols[Math.floor(r() * cols.length)]; x.fillRect(k * 4 + 0.5, row * 16 + 3 + r() * 2, 3, 8); } }
  _crowdT = new THREE.CanvasTexture(c); _crowdT.wrapS = _crowdT.wrapT = THREE.RepeatWrapping; _crowdT.colorSpace = THREE.SRGBColorSpace; _crowdT.anisotropy = 4; return _crowdT; }

// s19: a pit-exit road on its real path that dives under the track (Yas Marina): road, trench walls, the covered box under the track with its
// lights, portals, and a concrete apron round the open ramps. Absolute heights (ground = the road field), so the group is not lifted again.
export function buildPitTunnel(T, HW, F, hRoad, hLand) {
  const PL = F && F.PIT, U = PL && PL.tun; if (!U || !PL.latA || PL.N !== T.N) return null;
  const N = T.N, sg = PL.side, ix = d => ((d % N) + N) % N, d0 = U.d0 - 4, d1 = PL.X1;
  const P = (d, o) => { const i = ix(d), l = (F.pitLat(d, HW) + o) * sg; return [T.X[i] - T.TY[i] * l, T.Y[i] + T.TX[i] * l]; };
  const G = (x, y) => hRoad(T, x, y);
  const pos = [], col = [], c = new THREE.Color(), emi = [], ecol = [];
  const tri = (arr, carr, a, b, cc, color) => { c.set(color); arr.push(...a, ...b, ...cc); for (let k = 0; k < 3; k++) carr.push(c.r, c.g, c.b); };
  const quad = (a, b, cc, dd, color, arr = pos, carr = col) => { tri(arr, carr, a, b, cc, color); tri(arr, carr, a, cc, dd, color); };
  const V3 = (d, o, up) => { const p = P(d, o); return [p[0], G(p[0], p[1]) + F.laneZd(d) + up, p[1]]; };
  const V3g = (d, o, up) => { const p = P(d, o); return [p[0], G(p[0], p[1]) + up, p[1]]; };
  const hw = d => F.pitHalf(d), cov = d => d >= U.c0 && d <= U.c1, open = d => F.laneZd(d) < -0.05 && !cov(d);
  for (let d = d0; d < d1; d++) { const e = d + 1, h0 = hw(d), h1 = hw(e);
    quad(V3(d, -h0, 0.04), V3(d, h0, 0.04), V3(e, h1, 0.04), V3(e, -h1, 0.04), (d >> 2) % 2 ? '#3b3c41' : '#393a3f'); // road
    for (const s of [-1, 1]) { quad(V3(d, s * (h0 - 0.3), 0.06), V3(d, s * h0, 0.06), V3(e, s * h1, 0.06), V3(e, s * (h1 - 0.3), 0.06), '#f2f2f2'); }
    const z0 = F.laneZd(d), z1 = F.laneZd(e);
    if (z0 < -0.05 || z1 < -0.05) for (const s of [-1, 1]) { // trench / tunnel walls: from the road up to the ground (+ a parapet on the open ramps)
      const o0 = s * (h0 + 0.6), o1 = s * (h1 + 0.6), top0 = cov(d) ? U.roof : -z0 + 0.95, top1 = cov(e) ? U.roof : -z1 + 0.95;
      quad(V3(d, o0, 0), V3(e, o1, 0), V3(e, o1, top1), V3(d, o0, top0), (d >> 3) % 2 ? '#b9b7b0' : '#c2c0b8');
      if (open(d) || open(e)) { quad(V3g(d, o0, 0.95), V3g(e, o1, 0.95), V3g(e, o1 + s * 0.35, 0.95), V3g(d, o0 + s * 0.35, 0.95), '#d4d2ca'); // parapet top
        quad(V3g(d, o0 + s * 0.35, 0.95), V3g(e, o1 + s * 0.35, 0.95), V3g(e, o1 + s * 0.35, -0.2), V3g(d, o0 + s * 0.35, -0.2), '#a9a79f'); }
      if (cov(d)) { const yy = (k, oo) => V3(k, oo, 0); if ((d % 6) < 2) quad(V3(d, s * (h0 + 0.55), U.roof - 1.0), V3(e, s * (h1 + 0.55), U.roof - 1.0), V3(e, s * (h1 + 0.55), U.roof - 0.75), V3(d, s * (h0 + 0.55), U.roof - 0.75), '#fff6dc', emi, ecol); } }
    if (cov(d)) { quad(V3(d, -(h0 + 0.6), U.roof), V3(e, -(h1 + 0.6), U.roof), V3(e, h1 + 0.6, U.roof), V3(d, h0 + 0.6, U.roof), (d >> 1) % 2 ? '#5f5e5a' : '#646360', emi, ecol); // ceiling (unlit concrete grey, not tinted by the sky light)
      if ((d % 4) === 0) quad(V3(d, -0.5, U.roof - 0.05), V3(e, -0.5, U.roof - 0.05), V3(e, 0.5, U.roof - 0.05), V3(d, 0.5, U.roof - 0.05), '#fff3cf', emi, ecol); } // light strip
  }
  for (const [dd, sgn] of [[U.c0, -1], [U.c1, 1]]) { const h = hw(dd) + 0.6, zz = -F.laneZd(dd); // portals: the headwall above each mouth, up to the ground
    quad(V3(dd, -h - 2.5, U.roof), V3(dd, h + 2.5, U.roof), V3(dd, h + 2.5, zz + 0.95), V3(dd, -h - 2.5, zz + 0.95), '#bdbbb3');
    quad(V3(dd, -h - 2.5, U.roof - 0.4), V3(dd, h + 2.5, U.roof - 0.4), V3(dd, h + 2.5, U.roof), V3(dd, -h - 2.5, U.roof), '#2c2c30'); }
  const grp = new THREE.Group(); grp.name = 'pitTunnel'; grp.userData.noLift = true;
  const mk = (p, cc, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.userData.noLift = true; return m; };
  grp.add(mk(pos, col, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  if (emi.length) grp.add(mk(emi, ecol, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  // apron round the open ramps (covers the ground cut away for the trench)
  const ap = [], apc = [];
  for (let d = U.d0 - 6; d < U.d1 + 6; d++) { const e = d + 1; if (cov(d) && cov(e)) continue; const h0 = hw(d) + 0.95, h1 = hw(e) + 0.95, W0 = 16;
    for (const s of [-1, 1]) { const pl = F.pitLat(d, HW), Wd = s === -Math.sign(pl) ? Math.max(0, Math.min(W0, Math.abs(pl) - h0 - HW - 0.5)) : W0; if (Wd < 0.3) continue; const a = P(d, s * h0), b = P(e, s * h1), cc = P(e, s * (h1 + Wd)), dd = P(d, s * (h0 + Wd)); // toward the track it stops short of the road
      const y = (p) => Math.min(hLand(T, p[0], p[1]), G(p[0], p[1])) - 0.02;
      quad([a[0], y(a), a[1]], [b[0], y(b), b[1]], [cc[0], y(cc), cc[1]], [dd[0], y(dd), dd[1]], (d >> 2) % 2 ? '#cfccc4' : '#d3d0c8', ap, apc); } }
  if (ap.length) { const m = mk(ap, apc, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.name = 'pitApron'; grp.add(m); }
  // footprint of the open trench (for cutting the ground / paint above it): lane points with their reach
  const foot = []; for (let d = U.d0; d <= U.d1; d++) if (!cov(d) && F.laneZd(d) < -0.15) { const p = P(d, 0); foot.push([p[0], p[1], hw(d) + 0.9]); }
  grp.userData.foot = foot; return grp;
}
