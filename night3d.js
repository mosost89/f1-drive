// F1 Drive s24c — night races: sky palette from day to sunset to night, floodlight glows, lit city skylines and real landmarks.
// Cheap fakes only (no dynamic lights): emissive meshes, additive sprites (one Points draw), canvas textures, a fog that turns dark.
import * as THREE from './three.module.min.js?v=s31d7';

const C = s => new THREE.Color(s);
const DAY = { top: C('#2f6fc4'), hor: C('#bcd3ea'), fog: C('#b9cfe6') };
const SUNSET = { top: C('#2c3566'), hor: C('#f2925a'), fog: C('#9a7a7e') };
const NIGHT = { top: C('#010309'), hor: C('#121a33'), fog: C('#070b16') };
// city glow on the horizon (light pollution) per circuit
const GLOW = { 'sg-2008': '#3a2c3c', 'us-2023': '#2c1c3a', 'sa-2021': '#2e2a30', 'qa-2004': '#211f2c', 'bh-2002': '#1d1c28', 'ae-2009': '#2a2238' };

// nk 0 = day, 0.5 = sunset, 1 = night. Returns sky / fog colours and the light rig.
export function nightPalette(nk, dayCols, id) {
  const D = dayCols || DAY, top = new THREE.Color(), hor = new THREE.Color(), fog = new THREE.Color();
  const N = { top: NIGHT.top, hor: GLOW[id] ? C(GLOW[id]) : NIGHT.hor, fog: NIGHT.fog };
  if (nk <= 0.5) { const t = nk / 0.5; top.copy(D.top).lerp(SUNSET.top, t); hor.copy(D.hor).lerp(SUNSET.hor, t); fog.copy(D.fog).lerp(SUNSET.fog, t); }
  else { const t = Math.min(1, (nk - 0.5) / 0.5); top.copy(SUNSET.top).lerp(N.top, t); hor.copy(SUNSET.hor).lerp(N.hor, Math.pow(t, 0.7)); fog.copy(SUNSET.fog).lerp(N.fog, Math.pow(t, 0.8)); }
  // the light rig: by day the sun; at sunset a low orange sun; at night the floodlights (bright, even, slightly warm white, from high above)
  const s = Math.min(1, nk / 0.5), n = Math.max(0, (nk - 0.5) / 0.5);
  const sunCol = new THREE.Color(0xffffff).lerp(C('#ffb27a'), s * (1 - n)).lerp(C('#fff1dc'), n);
  const hemiCol = new THREE.Color(0xdfefff).lerp(C('#c9a7b0'), s * (1 - n)).lerp(C('#8f9cc4'), n);
  const sunI = 1.9 + (1.45 - 1.9) * s + (1.55 - 1.45) * n, hemiI = 1.6 + (1.05 - 1.6) * s + (0.62 - 1.05) * n;
  const sunPos = new THREE.Vector3(0.4, 1, 0.3).lerp(new THREE.Vector3(0.9, 0.28, 0.2), s * (1 - n)).lerp(new THREE.Vector3(0.15, 1, 0.12), n);
  const lights = Math.max(0, Math.min(1, (nk - 0.3) / 0.45)); // floodlights come on before sunset and reach full power after dark
  const ground = 1 - 0.5 * Math.min(1, nk); // unlit surroundings (grass, run-off) go darker
  const fogNear = 450 + (300 - 450) * Math.min(1, nk), fogFar = 2000 + (1100 - 2000) * Math.min(1, nk);
  if (SUNNY[id]) { const d = 1 - s, Y = SUNNY[id]; top.lerp(Y.top, d); hor.lerp(Y.hor, d); fog.lerp(Y.fog, d); sunCol.lerp(Y.sunCol, d); hemiCol.lerp(Y.hemiCol, d); /* s28m: a bright Riviera afternoon (by day only; sunset and night untouched) */
    return { top, hor, fog, sunCol, hemiCol, sunI: sunI + (Y.sunI - 1.9) * d, hemiI: hemiI + (Y.hemiI - 1.6) * d, sunPos, lights, ground, fogNear, fogFar: fogFar + 600 * d }; }
  return { top, hor, fog, sunCol, hemiCol, sunI, hemiI, sunPos, lights, ground, fogNear, fogFar };
}
/* s28m: Monaco race day reads bright and sunny like the real race (the player's s28l feedback: flat cloudy light): deeper blue sky, clearer horizon, a warm strong sun */
const SUNNY = { 'mc-1929': { top: C('#1c64cf'), hor: C('#a8d0f0'), fog: C('#b4d4ee'), sunCol: C('#fff3dc'), hemiCol: C('#e6f2ff'), sunI: 2.35, hemiI: 1.55 } };

let _glow = null;
export function glowTexture() { if (_glow) return _glow;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.12, 'rgba(255,250,235,.9)'); g.addColorStop(0.35, 'rgba(255,235,200,.28)'); g.addColorStop(1, 'rgba(255,230,190,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); _glow = new THREE.CanvasTexture(c); _glow.colorSpace = THREE.SRGBColorSpace; return _glow; }

// additive glow sprites for every lamp head (one draw call)
export function glowPoints(pts, size, color) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const m = new THREE.PointsMaterial({ map: glowTexture(), size, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: color || 0xfff2d8, fog: false, opacity: 1 });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 18; return p; }

// ---- skyline: a ring of lit towers far away (fog-free), drawn once on a canvas per city ----
const CITY = { // density 0..1, tall (m), palette of window colours, landmark silhouettes drawn into the ring
  'sg-2008': { d: 1, tall: 260, win: ['#ffe2a8', '#fff4dc', '#bfe3ff', '#ffd27a'], tint: '#0b1020' },
  'us-2023': { d: 0.9, tall: 210, win: ['#ffd27a', '#ff6fd8', '#7ae0ff', '#fff1c4', '#ff9d3b', '#c39bff'], tint: '#0d0a18', neon: 1 },
  'sa-2021': { d: 0.55, tall: 170, win: ['#ffe6b0', '#fff4dc', '#9fd8ff'], tint: '#0c0e16' },
  'qa-2004': { d: 0.22, tall: 150, win: ['#ffe6b0', '#fff4dc'], tint: '#0c0e16' },
  'ae-2009': { d: 0.25, tall: 120, win: ['#ffe6b0', '#d6c6ff'], tint: '#0c0e16' },
  'bh-2002': { d: 0.12, tall: 90, win: ['#ffe6b0'], tint: '#0c0e16' },
  'mc-1929': { d: 0.8, tall: 110, win: ['#ffe2a8', '#fff4dc'], tint: '#0c0e16' },
  'az-2016': { d: 0.7, tall: 190, win: ['#ffe2a8', '#fff4dc', '#ff9d3b'], tint: '#0c0e16' },
  _city: { d: 0.5, tall: 130, win: ['#ffe2a8', '#fff4dc'], tint: '#0c0e16' },
  _open: { d: 0.1, tall: 60, win: ['#ffe2a8'], tint: '#0c0e16' },
};
function skylineCanvas(cfg, seed) {
  const W = 2048, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  let s = seed || 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  x.clearRect(0, 0, W, H);
  const n = Math.round(40 + 220 * cfg.d);
  for (let k = 0; k < n; k++) {
    const bw = 8 + rnd() * 26, bx = rnd() * W, bh = (0.12 + Math.pow(rnd(), 1.8) * 0.85) * H * (0.35 + 0.65 * cfg.d);
    x.fillStyle = cfg.tint; x.fillRect(bx, H - bh, bw, bh);
    const wc = cfg.win[(rnd() * cfg.win.length) | 0], lit = 0.25 + rnd() * 0.5;
    for (let yy = H - bh + 3; yy < H - 2; yy += 4) for (let xx = bx + 2; xx < bx + bw - 2; xx += 3) if (rnd() < lit) { x.fillStyle = wc; x.globalAlpha = 0.55 + rnd() * 0.45; x.fillRect(xx, yy, 1.6, 1.8); }
    x.globalAlpha = 1;
    if (rnd() < 0.18) { x.fillStyle = '#ff3b30'; x.fillRect(bx + bw / 2 - 1, H - bh - 3, 2, 2); } // aviation light
    if (cfg.neon && rnd() < 0.35) { x.fillStyle = cfg.win[(rnd() * cfg.win.length) | 0]; x.globalAlpha = 0.9; x.fillRect(bx, H - bh, bw, 2); x.fillRect(bx, H - bh * 0.4, bw, 1.5); x.globalAlpha = 1; }
  }
  // a soft glow band at the foot (street lights)
  const g = x.createLinearGradient(0, H - 40, 0, H); g.addColorStop(0, 'rgba(255,190,120,0)'); g.addColorStop(1, 'rgba(255,190,120,.35)'); x.fillStyle = g; x.fillRect(0, H - 40, W, 40);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
}
function themeCity(id, theme) { return CITY[id] || (theme && (theme.city || theme.street) ? CITY._city : CITY._open); }

// lat/lon -> the track frame (metres east / south of def.c)
function ll(def, lat, lon) { const c = def.c; return [(lon - c[1]) * 111320 * Math.cos(c[0] * Math.PI / 180), -(lat - c[0]) * 110574]; }
function farFromTrack(T, x, z, r) { for (let k = 0; k < T.N; k += 4) if (Math.hypot(T.X[k] - x, T.Y[k] - z) < r) return false; return true; }

function winTex(cols, seed, w, h, lit) { const c = document.createElement('canvas'); c.width = w || 128; c.height = h || 256; const x = c.getContext('2d'); let s = seed || 3; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  x.fillStyle = '#0d1018'; x.fillRect(0, 0, c.width, c.height);
  for (let yy = 2; yy < c.height - 1; yy += 4) for (let xx = 2; xx < c.width - 1; xx += 4) if (rnd() < (lit || 0.6)) { x.fillStyle = cols[(rnd() * cols.length) | 0]; x.globalAlpha = 0.6 + rnd() * 0.4; x.fillRect(xx, yy, 2.4, 2.4); }
  x.globalAlpha = 1; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

// Landmarks at their real positions (emissive, fog-free so they read from far away at night). Each returns meshes added to grp; mats get their brightness from the time of day.
const LANDMARKS = {
  'sg-2008': (def, T, grp, mats) => {
    // Marina Bay Sands: three 55-storey towers and the SkyPark ship across the top
    const [mx, mz] = ll(def, 1.2834, 103.8607); const wt = winTex(['#ffe7b8', '#fff6e0'], 11, 128, 256, 0.75); wt.repeat.set(1, 1);
    const tm = new THREE.MeshBasicMaterial({ map: wt, fog: false, color: 0xffffff }); mats.push([tm, 'color', 1]);
    const yaw = 0.35, ca = Math.cos(yaw), sa = Math.sin(yaw);
    for (let k = -1; k <= 1; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(24, 194, 46), tm); m.position.set(mx + k * 72 * ca, 97, mz - k * 72 * sa); m.rotation.y = yaw; grp.add(m); }
    const shipM = new THREE.MeshBasicMaterial({ color: 0x9aa6b8, fog: false }); mats.push([shipM, 'color', 0.75]);
    const ship = new THREE.Mesh(new THREE.BoxGeometry(340, 8, 38), shipM); ship.position.set(mx + 20 * ca, 198, mz - 20 * sa); ship.rotation.y = yaw; grp.add(ship);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(342, 1.2, 39), new THREE.MeshBasicMaterial({ color: 0x7ad7ff, fog: false })); edge.position.copy(ship.position); edge.position.y -= 4; edge.rotation.y = yaw; grp.add(edge); mats.push([edge.material, 'color', 1]);
    // the Singapore Flyer: a 150 m wheel with a lit rim and spokes
    const [fx, fz] = ll(def, 1.2893, 103.8631); const rimM = new THREE.MeshBasicMaterial({ color: 0x9fe3ff, fog: false }); mats.push([rimM, 'color', 1]);
    const wheel = new THREE.Group(); wheel.add(new THREE.Mesh(new THREE.TorusGeometry(75, 1.4, 6, 64), rimM));
    for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2, sp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 75, 0.5), rimM); sp.position.set(Math.cos(a) * 37.5, Math.sin(a) * 37.5, 0); sp.rotation.z = a - Math.PI / 2; wheel.add(sp); }
    wheel.position.set(fx, 90, fz); wheel.rotation.y = 0.9; grp.add(wheel);
    return { far: 1 };
  },
  'us-2023': (def, T, grp, mats) => {
    // the STRAT tower (350 m) with its pod
    const [sx, sz] = ll(def, 36.1475, -115.1566); const tM = new THREE.MeshBasicMaterial({ color: 0xd8dde6, fog: false }); mats.push([tM, 'color', 0.85]);
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(6, 9, 300, 8), tM); sh.position.set(sx, 150, sz); grp.add(sh);
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(26, 20, 22, 16), new THREE.MeshBasicMaterial({ map: winTex(['#ffffff', '#ff6fd8', '#7ae0ff'], 5, 128, 64, 0.8), fog: false })); pod.position.set(sx, 300, sz); grp.add(pod); mats.push([pod.material, 'color', 1]);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(1, 2, 45, 6), tM); tip.position.set(sx, 333, sz); grp.add(tip);
    // the Luxor pyramid and its sky beam
    const [lx, lz] = ll(def, 36.0955, -115.1761); const pyM = new THREE.MeshBasicMaterial({ color: 0x1a1d26, fog: false }); const py = new THREE.Mesh(new THREE.ConeGeometry(130, 107, 4), pyM); py.position.set(lx, 53, lz); py.rotation.y = Math.PI / 4; grp.add(py);
    const bm = new THREE.MeshBasicMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); mats.push([bm, 'opacity', 0.35]);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(3, 7, 1800, 8, 1, true), bm); beam.position.set(lx, 107 + 900, lz); grp.add(beam);
    // Strip hotels: tall slabs with coloured crowns along Las Vegas Boulevard
    const H = [[36.1126, -115.1767, 155, '#ffd9a0'], [36.1162, -115.1745, 120, '#fff1d6'], [36.1212, -115.1697, 145, '#ffe4b0'], [36.1265, -115.1657, 187, '#e8b66a'], [36.1290, -115.1650, 180, '#e8b66a'], [36.1097, -115.1720, 105, '#ffe7c2'], [36.1025, -115.1745, 135, '#bfe3ff'], [36.1065, -115.1770, 100, '#ffd27a'], [36.1180, -115.1720, 110, '#ffffff']];
    H.forEach(([la, lo, h, col], k) => { const [x, z] = ll(def, la, lo); if (!farFromTrack(T, x, z, 30)) return; const m = new THREE.Mesh(new THREE.BoxGeometry(34, h, 22), new THREE.MeshBasicMaterial({ map: winTex([col, '#fff6e0'], 20 + k, 64, 256, 0.7), fog: false })); m.position.set(x, h / 2, z); m.rotation.y = k * 0.7; grp.add(m); mats.push([m.material, 'color', 1]);
      const cr = new THREE.Mesh(new THREE.BoxGeometry(35, 3, 23), new THREE.MeshBasicMaterial({ color: ['#ff4fb4', '#3fd5ff', '#ffb000', '#b47bff'][k % 4], fog: false })); cr.position.set(x, h - 2, z); cr.rotation.y = k * 0.7; grp.add(cr); mats.push([cr.material, 'color', 1]); });
    // the Paris Eiffel tower (half scale, 165 m), lit gold
    { const [ex, ez] = ll(def, 36.1125, -115.1707); if (farFromTrack(T, ex, ez, 25)) { const eM = new THREE.MeshBasicMaterial({ color: 0xffc463, fog: false, wireframe: true }); mats.push([eM, 'color', 1]); const e = new THREE.Mesh(new THREE.ConeGeometry(22, 165, 4, 6, true), eM); e.position.set(ex, 82, ez); grp.add(e); } }
    return { far: 1 };
  },
  'sa-2021': (def, T, grp, mats) => { // the corniche: a line of lit towers inland and the Red Sea dark to the west; the Jeddah Tower crane-lit to the north
    for (let k = 0; k < 16; k++) { const la = 21.60 + k * 0.007, lo = 39.112 + (k % 3) * 0.004; const [x, z] = ll(def, la, lo); if (!farFromTrack(T, x, z, 60)) continue; const h = 60 + ((k * 37) % 90);
      const m = new THREE.Mesh(new THREE.BoxGeometry(28, h, 24), new THREE.MeshBasicMaterial({ map: winTex(['#ffe6b0', '#fff4dc', '#9fd8ff'], 40 + k, 64, 256, 0.6), fog: false })); m.position.set(x, h / 2, z); grp.add(m); mats.push([m.material, 'color', 1]); }
    return {};
  },
};

// build the night dressing for a track: skyline ring + landmarks. Returns { group, mats } (mats: [material, prop, max] scaled by the lights level)
export function buildNightDressing(def, T, theme) {
  const grp = new THREE.Group(); grp.name = 'night'; const mats = [];
  if (!def || !T) return { group: grp, mats };
  const id = def.id, cfg = themeCity(id, theme);
  // skyline ring around the track's bounds, beyond the fog
  const b = T.bounds || { minX: -1000, maxX: 1000, minY: -1000, maxY: 1000 };
  const cx = ((b.minX != null ? b.minX : b[0]) + (b.maxX != null ? b.maxX : b[2])) / 2 || 0, cz = ((b.minY != null ? b.minY : b[1]) + (b.maxY != null ? b.maxY : b[3])) / 2 || 0;
  let R = 0; for (let k = 0; k < T.N; k += 8) R = Math.max(R, Math.hypot(T.X[k] - cx, T.Y[k] - cz)); R += 900;
  const tex = skylineCanvas(cfg, (id || 'x').split('').reduce((a, ch) => a + ch.charCodeAt(0), 0) + 3); tex.repeat.set(3, 1);
  const Hs = cfg.tall * 1.6, geo = new THREE.CylinderGeometry(R, R, Hs, 48, 1, true); geo.translate(0, Hs / 2 - 8, 0);
  const sm = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.BackSide, depthWrite: false, fog: false, opacity: 1 });
  const ring = new THREE.Mesh(geo, sm); ring.position.set(cx, 0, cz); ring.renderOrder = -8; ring.frustumCulled = false; grp.add(ring); mats.push([sm, 'opacity', 1]);
  grp.userData.ring = ring;
  if (LANDMARKS[id]) { try { LANDMARKS[id](def, T, grp, mats); } catch (e) { console.warn('landmarks', e); } }
  return { group: grp, mats };
}
