/* F1 Drive s28r: every race trophy rebuilt from the photos the player sent (see TROPHY_INFO and NOTES.md s28r). s28t: 11 of them rebuilt again after his notes (NOTES.md s28t). s28u: Las Vegas, Canada, Zandvoort, Spa and Mexico rebuilt from the real photos he sent (NOTES.md s28u). */
// F1 Drive — s21f: the real podium trophy of every Grand Prix in the game (research: 2025/2026 designs from formula1.com, organisers, makers, Wikipedia;
// see TROPHY_INFO for each one's year, look and how sure we are). P2 and P3 are the same design, smaller — unless the real ones differ (noted per track).
// Shared by the podium and the trophy room. Everything is built from a few lathes / extrusions / tubes; repeated parts are merged so a trophy stays a few draw calls.
import * as THREE from './three.module.min.js?v=s31d7';
const V2 = (x, y) => new THREE.Vector2(x, y), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function tex(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
// a soft studio reflection for the metals (no HDR file to load)
let ENV = null;
function env() { if (ENV) return ENV; ENV = tex(256, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#9aa3b4'); g.addColorStop(0.5, '#2a2c33'); g.addColorStop(0.62, '#6b6f7a'); g.addColorStop(1, '#16171b'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(w * 0.2, h * 0.18, w * 0.12, h * 0.1); c.fillRect(w * 0.65, h * 0.2, w * 0.18, h * 0.07); }); ENV.mapping = THREE.EquirectangularReflectionMapping; return ENV; }

/* s28r: polished metal = a studio reflection tinted by the metal's own colour, mixed over the lit colour (bright highlights, a dark horizon line, like the photos) */
const ENVT = new Map();
function envT(c) { const key = new THREE.Color(c).getHexString(); if (ENVT.has(key)) return ENVT.get(key); const k = new THREE.Color(c), lift = x => Math.round(255 * Math.min(1, 0.12 + x * 0.95));
  const tint = 'rgb(' + lift(k.r) + ',' + lift(k.g) + ',' + lift(k.b) + ')';
  const t = tex(256, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, '#d8dade'); g.addColorStop(0.46, '#f4f4f4'); g.addColorStop(0.5, '#3a3b40'); g.addColorStop(0.54, '#a8aab0'); g.addColorStop(0.8, '#d2d4d8'); g.addColorStop(1, '#6a6c72'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = '#ffffff'; x.fillRect(w * 0.08, h * 0.12, w * 0.1, h * 0.22); x.fillRect(w * 0.42, h * 0.08, w * 0.16, h * 0.12); x.fillRect(w * 0.74, h * 0.16, w * 0.08, h * 0.26); x.fillStyle = 'rgba(20,20,24,.75)'; x.fillRect(w * 0.27, h * 0.05, w * 0.05, h * 0.42); x.fillRect(w * 0.9, h * 0.1, w * 0.04, h * 0.38);
    x.globalCompositeOperation = 'multiply'; x.fillStyle = tint; x.fillRect(0, 0, w, h); });
  t.mapping = THREE.EquirectangularReflectionMapping; ENVT.set(key, t); return t; }
function metalMix(c, r = 0.55, sh = 120, em = '#000') { return new THREE.MeshPhongMaterial({ color: c, specular: '#ffffff', shininess: sh, envMap: envT(c), combine: THREE.MixOperation, reflectivity: Math.min(0.92, 0.35 + r * 0.75), emissive: em, side: THREE.DoubleSide }); }
const MC = new Map();
function mat(key) { if (MC.has(key)) return MC.get(key); let m;
  const metal = (c, r = 0.55, sh = 120, em = '#000') => metalMix(c, r, sh, em);
  switch (key) {
    case 'gold': m = metal('#f7d36a', 0.5, 110, '#2a1c00'); break; case 'silver': m = metal('#d9dde4', 0.55, 120, '#16181c'); break; case 'chrome': m = metal('#f2f4f8', 0.85, 160, '#101114'); break;
    case 'bronze': m = metal('#c47e3c', 0.45, 90, '#1e0e00'); break; case 'rose': m = metal('#e7a58c', 0.5, 110, '#22100a'); break; case 'platinum': m = metal('#e6e8ee', 0.6, 130, '#18191c'); break;
    case 'alu': m = metal('#c9ced6', 0.4, 70, '#141518'); break; case 'pewter': m = metal('#9ea3a8', 0.35, 50, '#121315'); break; case 'copper': m = metal('#c9764b', 0.45, 90, '#1e0c04'); break;
    case 'black': m = new THREE.MeshPhongMaterial({ color: '#111114', specular: '#666', shininess: 70 }); break;
    case 'carbon': m = new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#888', shininess: 90, map: tex(64, 64, (c, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#1b1c20' : '#2b2d33'; c.fillRect(x * 8, y * 8, 8, 8); } }) }); break;
    case 'wood': m = new THREE.MeshPhongMaterial({ color: '#ffffff', shininess: 40, map: tex(64, 128, (c, w, h) => { c.fillStyle = '#6b3f22'; c.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { c.strokeStyle = i % 2 ? 'rgba(40,20,8,.35)' : 'rgba(150,95,55,.3)'; c.beginPath(); c.moveTo(0, i * 5); c.bezierCurveTo(20, i * 5 + 3, 40, i * 5 - 3, 64, i * 5 + 1); c.stroke(); } }) }); break;
    case 'red': m = new THREE.MeshPhongMaterial({ color: '#d0101c', specular: '#fff', shininess: 90 }); break; case 'crimson': m = new THREE.MeshPhongMaterial({ color: '#a3102a', specular: '#fff', shininess: 80 }); break;
    case 'blue': m = new THREE.MeshPhongMaterial({ color: '#1f3fae', specular: '#fff', shininess: 90 }); break; case 'green': m = new THREE.MeshPhongMaterial({ color: '#1f8a3c', specular: '#fff', shininess: 90 }); break;
    case 'white': m = new THREE.MeshPhongMaterial({ color: '#f4f4f0', specular: '#fff', shininess: 110 }); break; case 'navy': m = new THREE.MeshPhongMaterial({ color: '#16224f', specular: '#fff', shininess: 90 }); break;
    case 'redglow': m = new THREE.MeshBasicMaterial({ color: '#ff2a3a' }); break; case 'cyanglow': m = new THREE.MeshBasicMaterial({ color: '#4ff0ff' }); break;
    case 'sand': m = new THREE.MeshLambertMaterial({ color: '#d6b98a' }); break; case 'diamond': m = new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#fff', shininess: 200, envMap: env(), reflectivity: 1, emissive: '#555' }); break;
    case 'aventurine': m = new THREE.MeshPhongMaterial({ color: '#ffffff', shininess: 80, specular: '#9f9', map: tex(128, 64, (c, w, h) => { c.fillStyle = '#1f6b45'; c.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { c.fillStyle = i % 3 ? 'rgba(170,255,200,.35)' : 'rgba(10,40,25,.5)'; c.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); } }) }); break;
    case 'herend': m = new THREE.MeshPhongMaterial({ color: '#ffffff', shininess: 130, specular: '#fff', map: tex(256, 128, (c, w, h) => { c.fillStyle = '#fbfbf7'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1a1a1a'; c.lineWidth = 1.2; // folk-art line drawing
      for (let i = 0; i < 8; i++) { const x = i * 32 + 16, y = 64; c.beginPath(); c.moveTo(x, y + 34); c.bezierCurveTo(x - 10, y + 10, x + 10, y - 6, x, y - 30); c.stroke(); for (let p = 0; p < 5; p++) { c.beginPath(); c.ellipse(x + Math.cos(p * 1.26) * 9, y - 30 + Math.sin(p * 1.26) * 9, 6, 3, p * 1.26, 0, 7); c.stroke(); } c.beginPath(); c.ellipse(x - 8, y + 6, 7, 3, -0.6, 0, 7); c.stroke(); c.beginPath(); c.ellipse(x + 8, y - 6, 7, 3, 0.6, 0, 7); c.stroke(); } }) }); break;
    default: m = extra[key] ? extra[key]() : key.startsWith('ctacc|') ? new THREE.MeshPhongMaterial({ color: key.slice(6), specular: '#4a4a4a', shininess: 40 }) /* s29d: his accent colour, soft shine so it keeps its colour */
      : key.startsWith('ctdish|') ? (() => { const b0 = mat(key.slice(7)), d = b0.clone(); if (d.reflectivity != null) d.reflectivity *= 0.55; d.map = tex(8, 256, (c, w, h) => { c.fillStyle = '#d2d2d2'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 6) { c.fillStyle = 'rgba(0,0,0,' + (0.18 + 0.1 * Math.sin(y)) + ')'; c.fillRect(0, y, w, 2); } }); return d; })()
      : new THREE.MeshPhongMaterial({ color: key, specular: '#fff', shininess: 90 });
  }
  MC.set(key, m); return m; }
// ---- geometry helpers: every part goes into a per-material bucket, merged at the end ----
function Builder() { const B = new Map(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(); let post = null, bbT = null; /* s29e: post = an extra matrix after each part (his body / topper sizes); bbT = the box of the parts put while tracking (before post) */
  const put = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => { M4.compose(V3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)); const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(M4); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); if (bbT) { g.computeBoundingBox(); bbT.union(g.boundingBox); } if (post) g.applyMatrix4(post); if (!B.has(m)) B.set(m, []); B.get(m).push(g); };
  const done = () => { const grp = new THREE.Group(); B.forEach((list, key) => { let n = 0; list.forEach(g => n += g.attributes.position.count); const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); let o = 0;
    list.forEach(g => { if (!g.attributes.normal) g.computeVertexNormals(); P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); U.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); geo.computeBoundingSphere();
    grp.add(new THREE.Mesh(geo, mat(key))); }); return grp; };
  const setPost = m => { post = m || null; }, track = on => { const r = bbT; bbT = on ? new THREE.Box3() : null; return r; };
  return { put, done, setPost, track }; }
let LODQ = 1; /* s28r: 1 = full detail (podium), 0.5 = the trophy room's lighter copy (fewer segments, same shape) */
const lq = (n, m = 3) => Math.max(m, Math.round(n * LODQ));
const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(p => V2(Math.max(0, p[0]), p[1])), lq(seg, 6));
const cyl = (r1, r2, h, s = 24) => new THREE.CylinderGeometry(r1, r2, h, s <= 8 ? s : lq(s, 8));
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const sph = (r, a = 18, b = 12) => new THREE.SphereGeometry(r, lq(a, 6), lq(b, 4));
const tor = (R, r, a = 8, b = 32, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, lq(a, 4), lq(b, 8), arc);
const ext = (shape, depth, bevel = 0.004) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 10 }).translate(0, 0, -depth / 2);
const shp = pts => { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); s.closePath(); return s; };
const tube = (pts, r, closed = false, seg = 64, rs = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(p[0], p[1], p[2] || 0)), closed), lq(seg, 8), r, lq(rs, 3), closed);
// the circuit as the game draws it, normalised to a 1 × 1 box (x right, y up)
function outline(id, n = 90) { const d = window.F1D && window.F1D.trackById ? window.F1D.trackById(id) : null; const p = d && d.pts; if (!p || p.length < 8) return null;
  let a = []; for (let i = 0; i < p.length; i += 2) a.push([p[i], -p[i + 1]]); const st = Math.max(1, Math.floor(a.length / n)); a = a.filter((_, i) => i % st === 0);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; a.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
  const s = 1 / Math.max(x1 - x0, y1 - y0); return a.map(([x, y]) => [(x - (x0 + x1) / 2) * s, (y - (y0 + y1) / 2) * s]); }
const ringPts = (r, y, n, f) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return f ? f(a, i) : [Math.cos(a) * r, y, Math.sin(a) * r]; });
const leaf = (w, h) => shp([[0, 0], [w * 0.5, h * 0.35], [w * 0.35, h * 0.8], [0, h], [-w * 0.35, h * 0.8], [-w * 0.5, h * 0.35]]);
const placeMat = (k, a = ['gold', 'silver', 'bronze']) => a[k] || a[0];

/* ---------- s28r: the trophies copied from the photos the player sent (trophy_refs/LIST.md), built in CENTIMETRES (real size, y up, base at y = 0) ---------- */
/* makeTrophy scales by CM (60 cm = 0.69 units, the size the podium and the room were tuned on), so a bigger real trophy is bigger in the game. */
const CM = 0.0115;
const T = {};
const PI = Math.PI;
/* a flat band along a 2D centre line (x, y in cm) with a width per point, closed or open, extruded `depth` deep: the track-outline and ribbon trophies */
function band(cl, wf, depth, closed = false, bev = 0.3) { if (closed && area(cl) > 0) cl = cl.slice().reverse(); /* clockwise, so the left edge is the outside */ const n = cl.length, L = [], Rr = [];
  for (let i = 0; i < n; i++) { const a = cl[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], c = cl[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]; let dx = c[0] - a[0], dy = c[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; const w = (typeof wf === 'function' ? wf(i / (n - 1), i) : wf) / 2;
    L.push([cl[i][0] - dy * w, cl[i][1] + dx * w]); Rr.push([cl[i][0] + dy * w, cl[i][1] - dx * w]); }
  let s; if (closed) { s = shp(L); s.holes.push(new THREE.Path(Rr.slice().reverse().map(p => V2(p[0], p[1])))); } else s = shp(L.concat(Rr.reverse()));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -depth / 2); }
/* the circuit outline (game data) in cm, rotated by `rot` (rad) and fitted to `size` cm on its longest side; mirror = flip x */
function trackCM(id, size, rot = 0, n = 120, mirror = false) { const o = outline(id, n); if (!o) return null; const c = Math.cos(rot), s = Math.sin(rot);
  let p = o.map(([x, y]) => [(mirror ? -x : x) * c - y * s, (mirror ? -x : x) * s + y * c]); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; p.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
  const k = size / Math.max(x1 - x0, y1 - y0); p = p.map(([x, y]) => [(x - (x0 + x1) / 2) * k, (y - (y0 + y1) / 2) * k]); return area(p) < 0 ? p.reverse() : p; }
const area = p => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; } return a / 2; };
const lowest = p => p.reduce((m, q) => q[1] < m[1] ? q : m, p[0]);
const ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d), oct = r => new THREE.OctahedronGeometry(r, 0), cone = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);
/* a classic lidded cup (Bahrain / Sepang / Argentina / Silverstone family): profile points [r, y] for the body, a lid, two handles */
function handles(b, m, y0, y1, rOut, rIn, thick = 0.9) { [-1, 1].forEach(s => b.put(tube([[s * rIn, y1, 0], [s * (rOut + 1), y1 + 1.5, 0], [s * (rOut + 3), y1 - 3, 0], [s * (rOut + 1.5), (y0 + y1) / 2, 0], [s * rIn, y0, 0]], thick, false, 24, 6), m)); }

/* a twisting ribbon: f(t) -> [centre x, y, z, half-width, angle about y]; two-sided strip */
function strip(f, n = 40, t0 = 0, t1 = 1) { const P = [], U = [], I = []; for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n, [x, y, z, w, a, lean = 0.2] = f(t), dx = Math.cos(a) * w, dz = Math.sin(a) * w; P.push(x - dx, y - w * lean, z - dz, x + dx, y + w * lean, z + dz); U.push(0, i / n, 1, i / n); if (i < n) { const k = i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; }

T['it-1922'] = (b) => { /* Monza 'FRAGILE' (vedovamazzei): a leaning stack of chrome mugs, cups and bowls on a small white base */
  b.put(box(12, 5, 12), 'white', 0, 2.5, 0); b.put(box(4.5, 1.5, 0.3), 'plaque', 0, 2.5, 6.05);
  const mug = (r, h) => lathe([[r * 0.9, 0], [r, 0.4], [r, h], [r * 0.92, h], [r * 0.92, 0.6], [0, 0.6]], 20), bowl = (r, h) => lathe([[r * 0.42, 0], [r * 0.55, 0.3], [r * 0.9, h * 0.6], [r, h], [r * 0.94, h], [r * 0.84, h * 0.6], [r * 0.48, 0.8], [0, 0.8]], 24), ring = (r, h) => lathe([[r, 0], [r * 1.08, h * 0.5], [r, h], [0, h]], 20);
  const st = [['mug', 5.2, 9, 0, 0], ['mug', 4.8, 7, 0.03, 0.3], ['ring', 5.6, 1.4, -0.04, 0.4], ['mug', 4.6, 7, 0.06, -0.6, 1], ['bowl', 7, 4.5, -0.1, 0.4], ['mug', 4.8, 6, 0.12, 1.2, 1], ['bowl', 9, 5, 0.22, 1.4], ['bowl', 11.5, 6.5, -0.42, 0.4], ['bowl', 12, 7, 0.5, 2.6]];
  let y = 5; st.forEach(([t, r, h, tilt, dx, hd]) => { const g = t === 'mug' ? mug(r, h) : t === 'bowl' ? bowl(r, h) : ring(r, h); b.put(g, 'chrome', dx, y, 0, tilt * 0.35, 0, tilt); if (hd) b.put(tor(h * 0.32, 0.6, 6, 14, PI), 'chrome', dx + r + 0.1, y + h * 0.5, 0, 0, 0, -PI / 2); y += (t === 'bowl' ? h * 0.9 : h * 0.97); }); };
T['gb-1948'] = (b) => { /* British GP: ornate repoussé gold two-handled cup with a domed lid and finial, on a red drum with gold bands */
  b.put(cyl(7.5, 8, 7, 32), 'red', 0, 3.5, 0); b.put(tor(7.6, 0.45, 6, 32), 'gold', 0, 6.6, 0, PI / 2); b.put(tor(8, 0.45, 6, 32), 'gold', 0, 0.5, 0, PI / 2);
  b.put(lathe([[0, 7], [6.4, 7], [6, 8.4], [3.6, 10.5], [1.8, 12], [1.5, 15], [2.6, 16.5], [1.5, 18], [2.4, 20], [4.5, 21.5], [8, 25], [10, 30], [10.6, 35], [10, 37.5], [10.6, 38.5], [0, 38.5]], 32), 'goldorn');
  b.put(tor(10.4, 0.5, 6, 32), 'gold', 0, 34, 0, PI / 2); b.put(tor(6.2, 0.6, 6, 32), 'gold', 0, 22.6, 0, PI / 2); b.put(cyl(3.2, 3.2, 0.7, 20), 'gold', 0, 30, 10.2, PI / 2 - 0.15);
  b.put(lathe([[0, 38.5], [10.2, 38.5], [9.4, 40], [7, 43.5], [4, 46], [1.6, 47], [2.4, 49], [1.2, 51], [0, 51]], 28), 'goldorn'); b.put(sph(2, 12, 8), 'gold', 0, 52.8, 0); b.put(cone(1, 4.5, 10), 'gold', 0, 56.8, 0);
  [-1, 1].forEach(s => b.put(tube([[s * 9.8, 37, 0], [s * 13.5, 38.5, 0], [s * 15.5, 33, 0], [s * 14.2, 27, 0], [s * 11, 23.5, 0], [s * 7.6, 22.4, 0]], 0.85, false, 36, 6), 'gold')); };
T['sa-2021'] = (b) => { /* Saudi Arabian (2025 design): a slim silver lattice vase, purple gem low on the front, a crown of rose-gold palm leaves */
  b.put(lathe([[0, 0], [7.5, 0], [7.5, 1.2], [6, 3], [5.4, 8], [4.6, 20], [4, 32], [3.4, 40], [3.8, 44], [0, 44]], 28), 'silver');
  for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; b.put(tube(Array.from({ length: 10 }, (_, j) => { const t = j / 9, aa = a + Math.sin(t * PI) * 0.5, r = 5.2 - t * 1.6 + Math.sin(t * PI) * 0.5; return [Math.cos(aa) * r, 9 + t * 33, Math.sin(aa) * r]; }), 0.3, false, 16, 4), i % 2 ? 'rose' : 'silver'); }
  [9, 26, 42].forEach(y => b.put(tor(y > 30 ? 3.7 : y > 20 ? 4.8 : 5.4, 0.45, 6, 24), 'rose', 0, y, 0, PI / 2)); b.put(oct(1.9), 'purple', 0, 6, 5.6, 0, 0, 0, 1, 1.3, 0.6);
  const lf = ext(leaf(3.4, 19), 0.3, 0.1); for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; b.put(lf, i % 2 ? 'rose' : 'silver', Math.cos(a) * 3.4, 43.5, Math.sin(a) * 3.4, 0, -a + PI / 2, -0.22 - (i % 2) * 0.14); }
  b.put(cyl(1.2, 1.6, 9, 10), 'rose', 0, 48, 0); };
T['az-2016'] = (b) => { /* Azerbaijan GP: a glossy black flame loop, open at the top in two tips (left one higher), red light along the inside */
  const P = [[-2.4, 56], [-5, 47], [-8.5, 36], [-10, 26], [-9.4, 15], [-6.6, 7], [0, 3.8], [6.6, 7], [9.4, 15], [10, 26], [8, 36], [4.6, 44], [2.6, 49]];
  const cl = new THREE.CatmullRomCurve3(P.map(p => V3(p[0], p[1], 0))).getPoints(40).map(v => [v.x, v.y]);
  b.put(band(cl, t => 0.8 + Math.pow(Math.sin(t * PI), 1.4) * 6.4, 4.6, false, 0.9), 'gloss'); b.put(box(15, 1.4, 5.5), 'gloss', 0, 0.7, 0);
  const inner = cl.map((p, i) => { const t = i / (cl.length - 1), w = (0.8 + Math.pow(Math.sin(t * PI), 1.4) * 6.4) / 2 - 0.5; const a = cl[Math.max(0, i - 1)], c = cl[Math.min(cl.length - 1, i + 1)]; let dx = c[0] - a[0], dy = c[1] - a[1]; const l = Math.hypot(dx, dy); return [p[0] + dy / l * w, p[1] - dx / l * w]; });
  [-3.05, 3.05].forEach(z => b.put(tube(inner.slice(2, -2).map(([x, y]) => [x, y, z]), 0.4, false, 60, 4), 'redglow')); };
T['mc-1929'] = (b, k) => { /* Monaco (2026 redesign, carbon fibre + 24 ct gold + a diamond): the circuit as a gold wire standing tall on a long stem, carbon drum with a gold band */
  b.put(cyl(7.5, 7.5, 8, 36), 'carbon', 0, 4, 0); b.put(new THREE.CylinderGeometry(7.65, 7.65, 5, 36, 1, true, -1.25, 2.5), 'gold', 0, 4, 0); b.put(tor(7.5, 0.3, 6, 36), 'gold', 0, 8, 0, PI / 2);
  const o = trackCM('mc-1929', 34, 0.52, 160); /* turned so it stands like the photo: the hairpin loop on top, the stem under the last corners */ if (o) { const r = o.map(([x, y]) => [x, 36 + y, 0]); const lo = lowest(r); const sx = lo[0] * 0.3, len = Math.hypot(lo[0] - sx, lo[1] - 8); b.put(cyl(0.5, 0.75, len, 8), 'gold', (lo[0] + sx) / 2, 8 + (lo[1] - 8) / 2, 0, 0, 0, -Math.atan2(lo[0] - sx, lo[1] - 8));
    b.put(tube(r, 0.6, true, 240, 5), 'gold'); b.put(tube(r.map(([x, y]) => [x, y, 0.62]), 0.28, true, 240, 4), 'chrome'); b.put(oct(1), 'diamond', r[0][0], r[0][1], 0.9); }
  else b.put(tor(16, 0.6, 6, 48), 'gold', 0, 36, 0); };
T['jp-1962'] = (b) => { /* Japanese GP: a mirror bowl on three bamboo pillars, sakura engraving, black stepped drum with a silver plaque */
  b.put(cyl(9, 9.8, 9, 36), 'gloss', 0, 4.5, 0); b.put(cyl(6.5, 7.5, 5, 36), 'gloss', 0, 11.5, 0); b.put(new THREE.CylinderGeometry(9.5, 9.5, 5, 36, 1, true, -0.45, 0.9), 'plaque', 0, 4.8, 0);
  b.put(lathe([[0, 14], [5, 14], [3.8, 16], [3, 17]], 24), 'chrome');
  for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2, x = Math.cos(a) * 1.5, z = Math.sin(a) * 1.5; b.put(cyl(1.8, 1.9, 24, 10), 'chrome', x, 28, z); for (let n = 0; n < 6; n++) b.put(tor(1.9, 0.42, 5, 12), 'chrome', x, 18 + n * 4.2, z, PI / 2); }
  b.put(lathe([[0, 39], [3.4, 39], [6.2, 40.5], [8.4, 44], [9.3, 48.5], [9.4, 53], [8.9, 53], [8.7, 49], [7.8, 45], [5.4, 42], [0, 41.5]], 36), 'chrome'); };
T['au-1953'] = (b, k) => { /* Australian GP: the mirror-silver dish with the wooden rim and three-spoke wheel of Brabham's 1959 Cooper-Climax, on a stand (P2/P3: smaller versions) */
  const y = 24, tl = -0.13, cz = (a, r, z) => { const ly = Math.sin(a) * r; return [Math.cos(a) * r, y + ly * Math.cos(tl) - z * Math.sin(tl), ly * Math.sin(tl) + z * Math.cos(tl)]; }; b.put(box(16, 2, 8), 'gloss', 0, 1, -1); b.put(box(2.2, 6, 2.2), 'gloss', 0, 4, -2.2, -0.15);
  b.put(cyl(21, 21, 0.8, 48), 'chrome', 0, y, 0, PI / 2 + tl); b.put(tor(21.3, 1.6, 8, 48), 'wood', 0, y, 0, tl); b.put(cyl(5.2, 5.2, 1, 24), 'gold', ...cz(0, 0, 0.9), PI / 2 + tl);
  for (let i = 0; i < 18; i++) { const a = i / 18 * PI * 2; b.put(sph(0.45, 5, 4), 'silver', ...cz(a, 21.3, 1.5)); }
  [PI * 0.83, PI * 0.17, PI * 1.5].forEach(a => { const p = cz(a, 9.5, 0.9); b.put(box(16, 3.6, 0.7), 'silver', p[0], p[1], p[2], tl, 0, a); for (let j = 0; j < 3; j++) { const q = cz(a, 6 + j * 4, 1.3); b.put(box(2.2, 1, 0.2), 'darkchrome', q[0], q[1], q[2], tl, 0, a); } });
  b.put(cyl(4.6, 4.6, 1.6, 28), 'gold', ...cz(0, 0, 1.4), PI / 2 + tl); b.put(cyl(3.4, 3.4, 0.3, 28), 'f1gold', ...cz(0, 0, 2.3), PI / 2 + tl, PI); };

T['es-1991'] = (b) => { /* Barcelona-Catalunya: the circuit as a thick light-wood cut-out (track line inlaid) in front of a lace-carved wooden pedestal */
  b.put(ext(shp([[-6, 0], [6, 0], [9, 5], [9, 26], [-3, 38], [-9, 26], [-9, 5]]), 5, 0.4), 'lacewood', 2, 0, -1.5); b.put(box(4, 1.2, 0.3), 'plaque', 0, 5, 1.3);
  const o = trackCM('es-1991', 36, 3.665, 110); if (o) { const p = o.map(([x, y]) => [x - 3, 36 + y]); b.put(band(p, 3.4, 4, true, 0.5), 'lwood', 0, 0, 2.6); b.put(band(p, 1, 0.5, true, 0), '#f3dcae', 0, 0, 4.9); } };
T['cn-2004'] = (b) => { /* Chinese GP (2026): a gold double cone, the upper one a scalloped bell, the lower one flaring like a swirling flame, a black grip at the waist */
  b.put(cyl(9, 9.4, 1.8, 36), 'crimson', 0, 0.9, 0);
  b.put(lathe([[0, 1.8], [8, 1.8], [7, 3], [4.6, 6], [2.8, 10], [1.9, 14], [0, 14]], 32), 'gold');
  for (let s = 0; s < 8; s++) b.put(tube(Array.from({ length: 8 }, (_, i) => { const t = i / 7, a = s / 8 * PI * 2 + t * 2.2, r = 7.8 - t * 5.8; return [Math.cos(a) * r, 2.2 + t * 11.5, Math.sin(a) * r]; }), 0.32, false, 14, 4), 'gold');
  b.put(cyl(2.2, 2.2, 5, 20), 'gloss', 0, 16.5, 0); b.put(tor(2.2, 0.3, 5, 20), 'gold', 0, 14, 0, PI / 2); b.put(tor(2.2, 0.3, 5, 20), 'gold', 0, 19, 0, PI / 2);
  b.put(lathe([...Array.from({ length: 14 }, (_, i) => { const t = i / 13; return [1.9 + 12.6 * Math.pow(t, 2.6), 19 + t * 39]; }), [14.1, 58.3], ...Array.from({ length: 8 }, (_, i) => { const t = 1 - (i + 1) / 9; return [Math.max(0, 1.4 + 12.2 * Math.pow(t, 2.6)), 21 + t * 36.6]; })], 44), 'gold'); b.put(tor(14.4, 0.4, 6, 44), 'gold', 0, 57.7, 0, PI / 2);
   };
T['hu-1986'] = (b, k) => { /* Hungarian GP (2026): hand-painted Herend porcelain urn with folk-art drawing; the top three differ in the ornament's metal: gold (P1), silver (P2), bronze (P3) */
  const o = ['gold', 'silver', 'bronze'][k] || 'gold';
  b.put(lathe([[0, 0], [8, 0], [8, 1.5], [6, 3], [4, 6], [2.6, 9], [3, 11]], 32), o); b.put(lathe([[0, 11], [3, 11], [4.5, 13], [9, 18], [11.5, 25], [11.8, 32], [10.4, 38], [7, 42], [5, 43.5], [0, 43.5]], 36), 'herendR' + (k ? k + 1 : ''), 0, 0, 0, 0, PI, 0);
  b.put(tor(11.6, 0.4, 6, 32), o, 0, 30, 0, PI / 2); b.put(tor(4.6, 0.5, 6, 24), o, 0, 13, 0, PI / 2); b.put(tor(5.4, 0.6, 6, 24), o, 0, 43.4, 0, PI / 2);
  b.put(lathe([[0, 43.5], [6, 43.5], [6.4, 45], [5.4, 48], [3.4, 50.5], [1.6, 52], [0, 52]], 28), 'herendR' + (k ? k + 1 : '')); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; b.put(tor(1.3, 0.25, 4, 10), o, Math.cos(a) * 4.6, 48, Math.sin(a) * 4.6, 0, -a, 0); }
  b.put(sph(1.8, 12, 8), o, 0, 53.5, 0); b.put(cone(0.9, 3.4, 8), o, 0, 56.5, 0);
  [-1, 1].forEach(s => b.put(tube([[s * 9.5, 39, 0], [s * 13.6, 40, 0], [s * 14.2, 35, 0], [s * 12, 30, 0]], 0.7, false, 20, 6), o)); };
T['us-2012'] = (b) => { /* United States GP (COTA): a chrome-wire longhorn skull whose face is two mirrored COTA layouts, wide horns, on a black stand */
  b.put(ext(shp([[-6.5, 0], [6.5, 0], [2.6, 15], [-2.6, 15]]), 6, 0.3), 'bronzed'); b.put(box(4.5, 1.4, 0.3), 'plaque', 0, 3.5, 3.2);
  [false, true].forEach(m => { const o = trackCM('us-2012', 32, PI / 2, 90, m); if (!o) return; b.put(tube(o.map(([x, y]) => [x * 0.8 + (m ? 7.2 : -7.2), 31 + y, 0]), 0.85, true, 160, 4), 'chrome'); });
  [-1, 1].forEach(s => { b.put(tube([[s * 4, 45, 0], [s * 13, 47.5, -1], [s * 21, 46.5, -1.5], [s * 28, 49, -1], [s * 31, 55, 0]], 1.1, false, 40, 6), 'chrome'); b.put(tube([[s * 28, 49, -1], [s * 31, 55, 0], [s * 31.6, 59, 0.4]], 0.55, false, 12, 5), 'chrome'); }); };
T['us-2022'] = (b) => { /* Miami GP (2026, Tiffany & Co): a faceted silver column engraved with a palm, crowned like the Hard Rock Stadium canopy with its masts */
  b.put(box(12, 2.6, 12), 'silver', 0, 1.3, 0); b.put(box(9, 1.4, 9), 'chrome', 0, 3.3, 0);
  const col = new THREE.CylinderGeometry(6.4, 3, 44, 4, 1); b.put(col, 'silver', 0, 26, 0, 0, PI / 4, 0);
  b.put(tube([[0, 12, 3.1], [0.4, 22, 3.6], [0.2, 32, 4.3]], 0.25, false, 10, 4), 'darkchrome'); for (let i = 0; i < 6; i++) { const a = -PI / 2 + (i - 2.5) * 0.55; b.put(tube([[0.2, 32, 4.4], [Math.cos(a + PI) * 1.5, 33.5, 4.5], [Math.cos(a + PI) * 3.5, 32 + Math.sin(-a) * 0.5 - 1.5, 4.6]], 0.2, false, 8, 3), 'darkchrome'); }
  const crown = shp([[-8.5, -8.5], [8.5, -8.5], [8.5, 8.5], [-8.5, 8.5]]); crown.holes.push(new THREE.Path([V2(-5.5, -5.5), V2(-5.5, 5.5), V2(5.5, 5.5), V2(5.5, -5.5)])); b.put(ext(crown, 1.4, 0.2), 'chrome', 0, 49, 0, PI / 2 - 0.25, 0, 0);
  [[-7, -7], [7, -7], [7, 7], [-7, 7]].forEach(([x, z], i) => b.put(cone(0.7, 13 - (i % 2) * 3, 6), 'chrome', x * 0.95, 55 + (z > 0 ? -1.6 : 1.6) - (i % 2) * 1.5, z * 0.95, z * -0.02, 0, x * 0.02)); };
T['bh-2002'] = (b, k) => { /* Bahrain GP (2025 design, the last one raced at Sakhir): a gold cup with a silver ornamental band, big silver handles, a silver lid with a tall gold spire, on a domed silver foot */
  b.put(lathe([[0, 0], [10, 0], [10, 1.2], [8, 3], [5, 6], [3, 8], [2, 10]], 36), 'silver'); b.put(lathe([[0, 10], [2, 10], [2.4, 12], [1.6, 14], [2.8, 16], [1.8, 18], [3, 20]], 24), 'gold');
  b.put(lathe([[0, 20], [3, 20], [6, 22], [9, 26], [10.4, 31], [10.6, 36], [10, 40], [10.6, 41], [0, 41]], 36), 'gold'); b.put(new THREE.CylinderGeometry(10.7, 10.6, 2.6, 36, 1, true), 'silver', 0, 31.5, 0);
  b.put(tor(10.7, 0.4, 6, 36), 'silver', 0, 32.8, 0, PI / 2); b.put(tor(10.6, 0.4, 6, 36), 'silver', 0, 30.2, 0, PI / 2);
  b.put(lathe([[0, 41], [10.4, 41], [9, 43], [6, 45.5], [3, 47], [1.5, 48]], 32), 'silver'); b.put(lathe([[0, 47.5], [1.6, 47.5], [1.1, 52], [0.6, 60], [0, 63]], 12), 'gold'); b.put(sph(1.5, 10, 8), 'gold', 0, 50, 0);
  b.put(oct(1.4), 'teal', 0, 63.5, 0, 0, 0, 0, 1, 1.2, 1);
  [-1, 1].forEach(s => b.put(tube([[s * 10, 39, 0], [s * 14.5, 40.5, 0], [s * 15.5, 34, 0], [s * 13, 27, 0], [s * 8.6, 24, 0]], 0.9, false, 30, 6), 'silver')); };
T['my-1999'] = (b, k) => { /* Sepang (2026: the Bahrain GP held in Malaysia): the silver version of the classic lidded cup, a red-white-blue finial */
  b.put(lathe([[0, 0], [9, 0], [9, 1.2], [7, 3], [4.4, 6], [2.4, 9]], 36), 'silver'); b.put(lathe([[0, 9], [2.4, 9], [1.8, 12], [3.2, 14], [1.8, 16], [2, 20], [3, 22]], 24), 'silver');
  b.put(lathe([[0, 22], [3, 22], [5, 25], [7.5, 30], [9.4, 36], [10.2, 41], [9.8, 42], [0, 42]], 36), 'chrome'); b.put(tor(10, 0.4, 6, 36), 'silver', 0, 34, 0, PI / 2);
  b.put(lathe([[0, 42], [9.8, 42], [8.4, 44], [5.5, 46.5], [2.5, 48], [1.4, 49]], 32), 'silver'); b.put(cyl(0.7, 1, 8, 10), 'silver', 0, 53, 0); b.put(sph(1.6, 10, 8), 'red', 0, 57.5, 0); b.put(cyl(1.2, 1.2, 1, 10), 'blue', 0, 59.5, 0); b.put(cone(0.8, 2.4, 8), 'white', 0, 61, 0);
  [-1, 1].forEach(s => b.put(tube([[s * 9.6, 40, 0], [s * 14, 41, 0], [s * 15, 35, 0], [s * 12.4, 28, 0], [s * 8.4, 26, 0]], 0.8, false, 30, 6), 'silver')); };
T['br-1940'] = (b) => { /* São Paulo GP (2025 design): an hourglass of overlapping leaf scales, silver below, copper-gold flaring at the top */
  b.put(lathe([[0, 0], [8.4, 0], [8.6, 1.4], [7.4, 2.2], [4.6, 8], [3, 18], [2.6, 24], [3.6, 32], [7, 42], [12, 50], [15, 55], [0, 50]], 32), 'darkchrome'); b.put(tor(8.4, 0.7, 6, 32), 'gold', 0, 1, 0, PI / 2);
  const lf = ext(leaf(5, 8), 0.35, 0.1); for (let r = 0; r < 13; r++) { const t = r / 12, y = 2.5 + t * 50, rad = t < 0.42 ? 7.6 - t / 0.42 * 4.8 : 2.8 + Math.pow((t - 0.42) / 0.58, 1.4) * 12; const n = 12 + (r > 8 ? 4 : 0); for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + r * 0.27; b.put(lf, (r + i) % 4 ? 'chrome' : 'silver', Math.cos(a) * rad, y, Math.sin(a) * rad, 0, -a + PI / 2, t < 0.42 ? -0.35 : -0.25 - (t - 0.42) * 1.6); } } };
T['qa-2004'] = (b) => { /* Qatar GP (2025 design): a tall twisted navy blade with a white edge rising to the 'FIRST PLACE' panel, on a square base with a glass slab */
  b.put(cyl(7.5, 8, 4, 32), 'white', 0, 2, 0); b.put(cyl(9, 9, 1.2, 32), 'acryl', 0, 4.6, 0);
  const g = new THREE.BoxGeometry(5, 46, 1.6, 1, 30, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 23, t = y / 46, a = (1 - t) * 2.6, w = 1 + Math.pow(t, 3) * 0.9, x = p.getX(i) * w, z = p.getZ(i); p.setXYZ(i, x * Math.cos(a) - z * Math.sin(a), p.getY(i), x * Math.sin(a) + z * Math.cos(a)); } g.computeVertexNormals();
  b.put(g, 'navyg', 0, 28.2, 0); b.put(tube(Array.from({ length: 16 }, (_, i) => { const t = i / 15, a = (1 - t) * 2.6, x = 2.6 * (1 + Math.pow(t, 3) * 0.9); return [x * Math.cos(a), 5.2 + t * 46, x * Math.sin(a)]; }), 0.4, false, 40, 4), 'white');
  b.put(box(9.4, 15, 1.8), 'qaplate', 0, 57, 0); b.put(box(10, 15.6, 1.4), 'chrome', 0, 57, -0.4); };
T['at-1969'] = (b) => { /* Austrian GP: the Red Bull Ring as a flat gold ribbon, carried on a long gold stem from a small gold base marked F1 */
  const o = trackCM('at-1969', 38, 4.19, 110); const oy = o ? 10 - lowest(o)[1] : 0; const p = o ? o.map(([x, y]) => [x, oy + y]) : null, lo = p ? lowest(p) : [0, 17]; const bx = lo[0];
  b.put(ext(shp([[-7, 0], [7, 0], [7, 2.5], [5, 6], [-5, 6], [-7, 2.5]]), 6, 0.3), 'gold', bx, 0, 0); b.put(box(6, 1.2, 0.2), 'plaque', bx, 4, 2.7, -0.6);
  if (p) { b.put(band(p, 2.2, 4.4, true, 0.3), 'gold'); b.put(box(2.2, lo[1] - 5, 4.4), 'gold', bx, 5 + (lo[1] - 5) / 2, 0); } };

T['de-1927'] = (b) => { /* Eifel GP (Nürburgring 2020): a tall chrome trumpet on a wide flared foot ringed black-red-gold, a small cup at the top */
  b.put(lathe([[0, 0], [10.5, 0], [10.5, 0.8], [8.6, 4], [6.6, 10], [4.8, 17], [3.2, 25], [2.2, 33], [1.7, 40], [2, 45], [3.6, 50], [5.6, 55], [6.6, 58], [6.2, 58.4], [4.6, 55], [0, 53]], 40), 'chrome');
  [['#111', 2.2, 9.9], ['red', 3.6, 9.4], ['gold', 5, 8.8]].forEach(([m, y, r]) => b.put(tor(r, 0.5, 6, 36), m, 0, y, 0, PI / 2)); b.put(tor(1.95, 0.45, 5, 20), 'orange', 0, 43, 0, PI / 2); b.put(tor(6.4, 0.35, 5, 28), 'gold', 0, 58.2, 0, PI / 2); };
T['it-1953'] = (b) => { /* Emilia-Romagna GP (Imola): the circuit as a terraced silver relief, layer on layer, on a slim stem and a faceted base */
  b.put(lathe([[0, 0], [7, 0], [6.6, 1.5], [3, 9], [1.4, 12]], 8), 'darkchrome'); b.put(cyl(0.9, 1.2, 14, 8), 'silver', 0, 18, 0);
  const o = trackCM('it-1953', 40, 2.09, 110); if (o) { const lo = lowest(o), p = o.map(([x, y]) => [x - lo[0], y - lo[1] + 25]); [[5, 'silver'], [3.8, 'chrome'], [2.6, 'silver'], [1.4, 'chrome']].forEach(([w, m], i) => b.put(band(p, w, 1, true, 0.15), m, 0, 0, -1.5 + i * 1)); } };
T['tr-2005'] = (b) => { /* Turkish GP (2021): a rose-gold '8' for the famous Turn 8, its upper loop an open crescent around a silver star, on a black faceted base */
  b.put(lathe([[0, 0], [7.5, 0], [6, 7], [0, 7]], 8), 'gloss', 0, 0, 0, 0, PI / 8, 0); b.put(box(3.4, 2.4, 0.2), 'plaque', 0, 3.6, 6.25, -0.2);
  b.put(tor(8, 1.7, 10, 40), 'rose', 0, 16, 0); b.put(tor(9.5, 1.8, 10, 40, PI * 1.62), 'rose', 0, 33.5, 0, 0, 0, PI * 0.47);
  const st = shp(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * PI * 2 + PI / 2, r = i % 2 ? 2.2 : 5; return [Math.cos(a) * r, Math.sin(a) * r]; })); b.put(ext(st, 1.6, 0.3), 'silver', 4.6, 37, 0, 0, 0, -0.3); };
T['pt-2008'] = (b) => { /* Portuguese GP (Portimão 2021): a slim green-chrome vase with a red waist band, flaring into a jagged crown tipped in red, on a small black plinth */
  b.put(box(8, 4, 8), 'gloss', 0, 2, 0); b.put(box(3, 2, 0.2), 'plaque', 0, 2.2, 4.05);
  b.put(lathe([[0, 4], [5.4, 4], [4.6, 9], [3.2, 18], [2.2, 26], [1.8, 30], [2.4, 36], [4.2, 45], [6.2, 52], [0, 49]], 12), 'chrome'); b.put(cyl(2, 2, 2.2, 12), 'red', 0, 30, 0);
  [[-1, 'red'], [1, 'dkgreen']].forEach(([s, m]) => b.put(band(Array.from({ length: 12 }, (_, i) => { const t = i / 11, y = 4 + t * 48, r = t < 0.54 ? 5.4 - t / 0.54 * 3.6 : 1.8 + (t - 0.54) / 0.46 * 4.6; return [s * (r + 0.5), y]; }), 1.4, 1.2, false, 0.2), m));
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; b.put(cone(2, 11 + (i % 2) * 4, 4), i % 3 === 0 ? 'red' : i % 3 === 1 ? 'chrome' : 'dkgreen', Math.cos(a) * 5, 56 + (i % 2) * 2, Math.sin(a) * 5, Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3); } };
T['fr-1969'] = (b) => { /* French GP (Paul Ricard 2022): a leaning tower of faceted chrome shards on a black square base */
  b.put(box(12, 9, 12), 'carbon', 0, 4.5, 0); b.put(box(4, 1.6, 0.2), 'plaque', 0, 4.5, 6.05);
  const fr = (w, h) => { const s = shp([[-w, -w], [w, -w], [w, w], [-w, w]]); s.holes.push(new THREE.Path([V2(-w + 1.2, -w + 1.2), V2(-w + 1.2, w - 1.2), V2(w - 1.2, w - 1.2), V2(w - 1.2, -w + 1.2)])); return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-PI / 2); };
  for (let i = 0; i < 7; i++) { const w = 5 - i * 0.25, h = 6.2; b.put(fr(w, h), i % 2 ? 'chrome' : 'silver', Math.sin(i * 1.1) * 1.4, 9 + i * 6.4, Math.cos(i * 0.9) * 0.8, Math.sin(i * 1.7) * 0.12, i * 0.42, Math.cos(i * 1.3) * 0.12); } };
T['it-1914'] = (b) => { /* Tuscan GP (Mugello 2020): a tall chrome trumpet with a gold rim and gold rings, a green-white-red band round the foot */
  b.put(lathe([[0, 0], [10.6, 0], [10.6, 0.8], [9, 3], [7, 8], [5, 14], [3.4, 21], [2.4, 28], [2.2, 33], [3, 40], [4.6, 47], [6.8, 53], [8.4, 58], [8, 58.4], [6, 54], [0, 51]], 40), 'chrome'); b.put(tor(10.5, 0.55, 6, 40), 'gold', 0, 0.6, 0, PI / 2);
  b.put(tor(8.2, 0.5, 6, 36), 'gold', 0, 58.2, 0, PI / 2); [29, 31, 33].forEach(y => b.put(tor(2.45, 0.35, 5, 16), 'gold', 0, y, 0, PI / 2)); [['green', 2.4, 9.3], ['white', 3.6, 8.9], ['red', 4.8, 8.5]].forEach(([m, y, r]) => b.put(tor(r, 0.55, 6, 36), m, 0, y, 0, PI / 2)); };
T['us-1956'] = (b) => { /* United States GP (Watkins Glen): a wide, shallow silver bowl on a short stem */
  b.put(lathe([[0, 0], [7, 0], [7, 0.8], [5, 2], [2.4, 3.5], [2.2, 5], [3.4, 6], [7, 7.5], [11.5, 11], [15, 16.5], [16.4, 20.5], [15.8, 20.6], [14.4, 16.8], [10.8, 11.8], [5, 8.6], [0, 8.2]], 40), 'silver'); b.put(tor(16.2, 0.45, 6, 40), 'silver', 0, 20.4, 0, PI / 2); };
T['ar-1952'] = (b) => { /* Argentine GP (Buenos Aires): a silver-gilt two-handled cup with an acorn on its lid, on a round pink-wood base with a gold plaque */
  b.put(cyl(10, 10.6, 6, 40), 'salmon', 0, 3, 0); b.put(box(6, 2.4, 0.3), 'gold', 0, 3, 10.3);
  b.put(lathe([[0, 6], [8, 6], [7.6, 7.4], [5, 9], [2.6, 11], [1.8, 15], [3, 17], [1.8, 19], [2.2, 22], [4.4, 24], [7.4, 28], [9, 33], [9.4, 38], [9, 40], [9.6, 41], [0, 41]], 36), 'silver');
  b.put(lathe([[0, 41], [9.6, 41], [8.4, 43], [5.4, 45.5], [2.6, 47], [1.4, 48]], 32), 'silver'); b.put(sph(2.2, 12, 10), 'gold', 0, 50, 0, 0, 0, 0, 1, 1.3, 1); b.put(cyl(2.3, 2.3, 1, 12), 'silver', 0, 48.8, 0); b.put(cyl(3, 3, 0.6, 20), 'gilt', 0, 32, 8.9, PI / 2 - 0.1);
  [-1, 1].forEach(s => b.put(tube([[s * 9.2, 39.5, 0], [s * 13.6, 41.5, 0], [s * 16.2, 37, 0], [s * 15.4, 31, 0], [s * 12, 27.6, 0], [s * 8.2, 27.4, 0]], 0.9, false, 32, 6), 'silver')); };
T['br-1977'] = (b) => { /* Brazilian GP (Jacarepaguá): a winged figure on a lidded silver urn, raised on four columns over a black base */
  b.put(box(15, 4, 15), 'gloss', 0, 2, 0); b.put(box(12, 1.4, 12), 'silver', 0, 4.7, 0);
  [[-4.5, -4.5], [4.5, -4.5], [4.5, 4.5], [-4.5, 4.5]].forEach(([x, z]) => { b.put(cyl(0.9, 0.9, 18, 10), 'wood', x, 14.4, z); b.put(cyl(1.3, 1.3, 1, 10), 'silver', x, 6, z); b.put(cyl(1.3, 1.3, 1, 10), 'silver', x, 23, z); });
  b.put(box(12, 1.4, 12), 'silver', 0, 24.2, 0);
  b.put(lathe([[0, 25], [4.6, 25], [3.6, 27], [2, 29], [1.6, 31], [4, 33], [6.6, 37], [7, 41], [6, 44.5], [6.4, 45.4], [0, 45.4]], 28), 'silver'); b.put(lathe([[0, 45.4], [6.2, 45.4], [4.6, 47.2], [2, 48.6], [1.4, 49.6]], 24), 'silver');
  b.put(cyl(0.5, 0.8, 8, 8), 'gold', 0, 53.6, 0); b.put(cyl(0.9, 0.7, 5, 8), 'gold', 0, 60, 0); b.put(cyl(0.7, 0.4, 3, 8), 'gold', 0, 56.4, 0); b.put(sph(0.85, 8, 6), 'gold', 0, 63.4, 0);
  [-1, 1].forEach(s => { b.put(cyl(0.28, 0.28, 4.4, 6), 'gold', s * 1.2, 64.4, 0, 0, 0, -s * 0.35); b.put(cyl(0.3, 0.3, 3.4, 6), 'gold', s * 0.4, 56, 0, 0, 0, s * 0.08); b.put(ext(shp([[0, 0], [2.6, 1.6], [3.4, 5], [1.4, 3.2]]), 0.25, 0.05), 'gold', s * 0.6, 59.6, -0.7, 0, s > 0 ? 0 : PI, 0); }); };
T['fr-1960'] = (b) => { /* French GP (Magny-Cours): a cobalt-blue porcelain tureen with blue handles, a gold domed lid and flame finial, gold foot, black stepped base */
  b.put(box(26, 3, 15), 'gloss', 0, 1.5, 0); b.put(box(21, 2.4, 12), 'gloss', 0, 4.2, 0); b.put(box(7, 1.8, 0.3), 'gold', 0, 2, 7.6);
  b.put(lathe([[0, 5.4], [8, 5.4], [7.4, 6.6], [5, 8], [4.6, 10]], 36), 'gold'); b.put(lathe([[0, 10], [4.6, 10], [9, 12.5], [12.5, 17], [13.6, 22], [13, 26], [0, 26]], 40), 'cobalt'); b.put(tor(13.3, 0.6, 6, 40), 'gold', 0, 25.8, 0, PI / 2);
  b.put(lathe([[0, 26], [13.2, 26], [12, 28], [8.6, 32], [4.4, 34.5], [2.4, 35]], 36), 'gold'); b.put(cyl(1.6, 2.2, 3, 12), 'gold', 0, 36.5, 0); b.put(cone(1.8, 6, 10), 'gold', 0, 41, 0); b.put(sph(1.8, 10, 8), 'gold', 0, 38.4, 0);
  [-1, 1].forEach(s => b.put(tor(3.4, 1, 8, 20, PI), 'cobalt', s * 13.2, 20, 0, 0, 0, s > 0 ? -PI / 2 : PI / 2)); };
T['pt-1972'] = (b) => { /* Portuguese GP (Estoril): an open balloon of curved silver strips, pinched at a waist and splayed into legs, red accents, on a wooden block */
  b.put(box(13, 7, 11), 'wood', 0, 3.5, 0); b.put(box(6, 2.2, 0.3), 'gold', 0, 3.5, 5.6);
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; const R = t => t < 0.25 ? 4.4 - t / 0.25 * 3 : 1.4 + Math.sin(Math.min(1, (t - 0.25) / 0.72) * PI) * 13.5;
    b.put(strip(t => { const r = R(t); return [Math.cos(a) * r, 7 + t * 46, Math.sin(a) * r, t < 0.25 ? 0.6 : 0.6 + Math.sin((t - 0.25) / 0.75 * PI) * 2.6, a + PI / 2, 0]; }, 36), i % 2 ? 'silver' : 'chrome');
    b.put(strip(t => { const r = R(t) + 0.15; return [Math.cos(a) * r, 7 + t * 46, Math.sin(a) * r, 0.5, a + PI / 2, 0]; }, 8, 0, 0.3), 'red'); } b.put(sph(1.6, 10, 8), 'chrome', 0, 53.2, 0); };
T['us-1909'] = (b) => { /* United States GP (Indianapolis): a silver globe on top of a colonnade of slim rods, on a stepped round base */
  b.put(cyl(9, 9.6, 3, 40), 'silver', 0, 1.5, 0); b.put(cyl(7.4, 7.8, 3, 36), 'silver', 0, 4.5, 0); b.put(cyl(6, 6, 1, 32), 'chrome', 0, 6.5, 0);
  for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; b.put(cyl(0.38, 0.38, 36, 6), 'gold', Math.cos(a) * 4.6, 25, Math.sin(a) * 4.6); } b.put(cyl(4.2, 4.2, 36, 20), 'acryl', 0, 25, 0);
  b.put(cyl(6, 6, 1.2, 32), 'chrome', 0, 43.6, 0); b.put(cyl(2, 3, 2, 16), 'silver', 0, 45.2, 0);
  b.put(sph(8.4, 24, 18), 'silver', 0, 54.2, 0); for (let i = 0; i < 4; i++) b.put(tor(8.5, 0.24, 4, 32), 'gold', 0, 54.2, 0, 0, i * PI / 4, 0); b.put(tor(8.5, 0.24, 4, 32), 'gold', 0, 54.2, 0, PI / 2); };

/* s30a: the ten added classics. No clear photo of their real trophies was found, so each gets a classic cup in its own metals (TROPHY_INFO says so) */
const CUP30 = (o) => (b) => { const bm = o.base || 'black', body = o.body || 'silver', trim = o.trim || 'gold';
  b.put(box(18, 4, 18), bm, 0, 2, 0); b.put(box(15, 3, 15), bm, 0, 5.5, 0); b.put(box(7, 1.6, 0.3), trim, 0, 3, 9.1);
  b.put(lathe([[0, 7], [6.5, 7], [6, 8.4], [3, 10], [2, 16], [2.6, 18], [0, 18]], 28), trim);
  if (o.shape === 'bowl') { b.put(lathe([[0, 18], [3, 18], [9, 20.5], [14, 25], [16, 29], [15.2, 29.4], [0, 25]], 36), body); b.put(tor(15.6, 0.5, 6, 36), trim, 0, 29.1, 0, Math.PI / 2); }
  else if (o.shape === 'vase') { b.put(lathe([[0, 18], [4, 18], [6.5, 22], [7.5, 30], [6, 38], [5, 44], [8, 50], [7.4, 50.4], [0, 46]], 32), body); b.put(tor(7.8, 0.45, 6, 32), trim, 0, 50.1, 0, Math.PI / 2); if (o.band) b.put(cyl(7.62, 7.62, 2.2, 32), o.band, 0, 30, 0); }
  else { b.put(lathe([[0, 18], [4, 18], [9, 22], [12, 30], [12.6, 38], [12, 40.4], [0, 36]], 32), body); b.put(tor(12.3, 0.5, 6, 32), trim, 0, 40.2, 0, Math.PI / 2); if (o.band) b.put(cyl(12.25, 12.25, 2.4, 32), o.band, 0, 31, 0);
    [-1, 1].forEach(s => b.put(tor(4.2, 0.8, 6, 16, Math.PI), o.handles || body, s * 12.2, 33, 0, 0, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2));
    if (o.lid) { b.put(lathe([[0, 40], [11.6, 40], [9, 42.5], [4, 44.5], [1.6, 45]], 32), o.lid); b.put(sph(2, 12, 8), trim, 0, 47, 0); } } };
const CUP30_DEF = { 'il-2026': { body: 'silver', trim: 'silver', band: 'cobalt', lid: 'silver' } /* s30b: Tel Aviv concept, blue and white */, 'in-2011': { body: 'silver', trim: 'gold', band: 'crimson', lid: 'gold' }, 'kr-2010': { body: 'chrome', trim: 'gold', band: 'cobalt', shape: 'vase' }, 'jp-1965': { body: 'silver', trim: 'gold', band: 'red', shape: 'bowl' },
  'gb-1931': { body: 'gold', trim: 'gold', lid: 'gold', base: 'wood' }, 'es-1985': { body: 'silver', trim: 'gold', band: 'red', base: 'wood' }, 'ca-1961': { body: 'silver', trim: 'silver', band: 'red', base: 'wood', shape: 'vase' },
  'jp-1990': { body: 'chrome', trim: 'gold', shape: 'bowl' }, 'se-1968': { body: 'silver', trim: 'gold', band: 'cobalt', lid: 'silver', base: 'wood' }, 'fr-1972': { body: 'gold', trim: 'gold', band: 'cobalt', shape: 'vase' },
  'de-1994': { body: 'silver', trim: 'gold', lid: 'silver' },
  /* s30i batch 1 */ 'us-1975': { body: 'silver', trim: 'gold', band: 'red', shape: 'vase' },
  'au-1985': { body: 'gold', trim: 'gold', lid: 'gold' },
  'us-1982': { body: 'chrome', trim: 'gold', shape: 'bowl' },
  'fr-1926': { body: 'gold', trim: 'gold', band: 'cobalt', base: 'wood' },
  'be-1963': { body: 'silver', trim: 'gold', lid: 'silver' },
  'es-1967': { body: 'gold', trim: 'gold', band: 'red', shape: 'vase' },
  'us-1981': { body: 'gold', trim: 'gold', shape: 'bowl' },
  'us-1989': { body: 'chrome', trim: 'silver', band: 'cobalt' },
  'es-1933': { body: 'silver', trim: 'gold', band: 'red', base: 'wood' },
  'be-1971': { body: 'gold', trim: 'gold', shape: 'vase' },
  'ca-1964': { body: 'silver', trim: 'silver', band: 'red', base: 'wood' },
  'ma-1957': { body: 'gold', trim: 'gold', band: 'red', lid: 'gold' },
  'pt-1950': { body: 'silver', trim: 'gold', shape: 'bowl', base: 'wood' },
  'fr-1950': { body: 'silver', trim: 'gold', band: 'cobalt', shape: 'vase' },
  'it-1924': { body: 'gold', trim: 'gold', band: 'crimson', base: 'wood' },
  'us-1957': { body: 'silver', trim: 'silver', lid: 'silver', base: 'wood' },
  'at-1957': { body: 'silver', trim: 'gold', band: 'red' },
  'us-1984': { body: 'gold', trim: 'silver', shape: 'vase' },
  'es-1946': { body: 'gold', trim: 'gold', lid: 'gold', base: 'wood' },
  'th-2028': { body: 'gold', trim: 'gold', band: 'red', shape: 'vase' },
  'sa-2028': { body: 'chrome', trim: 'silver', band: 'green', shape: 'vase' }, /* Qiddiya Speed Park concept trophy */,
  'rw-2030': { body: 'chrome', trim: 'gold', band: 'green', shape: 'vase' }, /* s31g: Bugesera concept trophy */
  /* s30i batch 2 */ 'es-2008': { body: 'chrome', trim: 'silver', band: 'red', shape: 'vase' },
  'fr-1965': { body: 'silver', trim: 'gold', band: 'cobalt' },
  'us-1950': { body: 'silver', trim: 'silver', shape: 'bowl', base: 'wood' },
  'fr-1958': { body: 'gold', trim: 'gold', band: 'cobalt', shape: 'vase' },
  'za-1959': { body: 'gold', trim: 'gold', lid: 'gold' },
  'gb-1954': { body: 'silver', trim: 'gold', lid: 'silver', base: 'wood' },
  'de-1921': { body: 'silver', trim: 'silver', band: 'crimson' },
  'gb-1926': { body: 'gold', trim: 'gold', band: 'crimson', base: 'wood' },
  'ch-1931': { body: 'silver', trim: 'gold', band: 'red', lid: 'silver' },
  'pt-1954': { body: 'gold', trim: 'gold', band: 'crimson', shape: 'vase' } };
Object.keys(CUP30_DEF).forEach(id => { T[id] = CUP30(CUP30_DEF[id]); });
const GENERIC = (b) => { b.put(box(16, 6, 16), 'gloss', 0, 3, 0); b.put(lathe([[0, 6], [6, 6], [3, 9], [2, 20], [4, 23], [10, 30], [12, 42], [13, 46], [12, 46.5], [0, 40]], 28), 'silver'); [-1, 1].forEach(s => b.put(tor(4.5, 0.8, 6, 16, PI), 'silver', s * 12.5, 37, 0, 0, 0, s > 0 ? -PI / 2 : PI / 2)); };
// extra materials named by some builders
const extra = { chk: () => new THREE.MeshBasicMaterial({ map: tex(32, 16, (c, w, h) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#111' : '#fff'; c.fillRect(x * 4, y * 4, 4, 4); } }) }),
  mcflag: () => new THREE.MeshBasicMaterial({ map: tex(16, 16, (c, w, h) => { c.fillStyle = '#ce1126'; c.fillRect(0, 0, w, 8); c.fillStyle = '#fff'; c.fillRect(0, 8, w, 8); }) }),
  silverlace: () => { const m = mat('silver').clone(); m.map = tex(128, 128, (c, w, h) => { c.fillStyle = '#f2f3f6'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(60,64,72,.55)'; for (let y = 8; y < h; y += 16) for (let x = 8; x < w; x += 16) { c.beginPath(); c.arc(x, y, 6, 0, 7); c.stroke(); c.beginPath(); c.arc(x, y, 2, 0, 7); c.stroke(); } }); return m; },
  redcarbon: () => { const m = mat('carbon').clone(); m.color = new THREE.Color('#ff3b3b'); return m; }, bluecarbon: () => { const m = mat('carbon').clone(); m.color = new THREE.Color('#4a6dff'); return m; },
  delft1: () => new THREE.MeshPhongMaterial({ color: '#fff', shininess: 140, specular: '#fff', flatShading: true, map: tex(256, 128, (c, w, h) => { c.fillStyle = '#f7f8fb'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1d3f9a'; c.lineWidth = 2; for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32 + 16, h); c.stroke(); } c.strokeStyle = '#d4af37'; c.lineWidth = 1.5; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(Math.random() * w, 0); c.lineTo(Math.random() * w, h); c.stroke(); } c.fillStyle = '#1d3f9a'; c.font = '900 40px Arial'; c.textAlign = 'center'; c.fillText('🦁', w * 0.5, h * 0.7); }) }),
  delft2: () => new THREE.MeshPhongMaterial({ color: '#fff', shininess: 140, specular: '#fff', flatShading: true, map: tex(256, 128, (c, w, h) => { c.fillStyle = '#f7f8fb'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d3f9a'; c.strokeStyle = '#1d3f9a';
    for (let i = 0; i < 4; i++) { const x = 20 + i * 64; c.fillRect(x, 70, 6, 30); c.beginPath(); c.moveTo(x + 3, 70); for (let k = 0; k < 4; k++) { c.lineTo(x + 3 + Math.cos(k * 1.57) * 16, 70 + Math.sin(k * 1.57) * 16); c.moveTo(x + 3, 70); } c.stroke(); c.beginPath(); c.moveTo(x + 30, 100); c.lineTo(x + 50, 100); c.lineTo(x + 40, 85); c.fill(); }
    for (let i = 0; i < 9; i++) { c.beginPath(); for (let k = 0; k < 6; k++) c.lineTo(i * 30 + 12 + Math.cos(k * 1.047) * 9, 22 + Math.sin(k * 1.047) * 9); c.closePath(); c.stroke(); } c.fillRect(0, 108, w, 4); }) }) };


/* s28r materials */
const metalM = (c, r = 0.55, sh = 120, em = '#000') => metalMix(c, r, sh, em);
const irisT = (h0) => tex(16, 128, (c, w, h) => { for (let y = 0; y < h; y++) { c.fillStyle = 'hsl(' + ((h0 + y * 2.2) % 360) + ',85%,60%)'; c.fillRect(0, y, w, 1); } });
const herendTex = n => new THREE.MeshPhongMaterial({ color: '#ffffff', shininess: 150, specular: '#fff', map: tex(256, 256, (c, w, h) => { c.fillStyle = '#fbfbf8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#3b3b40'; c.fillStyle = '#5a5c63'; c.lineWidth = 1.6;
    for (let r = 0; r < 7; r++) for (let i = 0; i < 9; i++) { const x = i * 29 + (r % 2) * 14, y = r * 38 + 20; c.beginPath(); c.moveTo(x, y + 26); c.bezierCurveTo(x - 10, y + 6, x + 10, y - 6, x, y - 24); c.stroke(); for (let p = 0; p < 6; p++) { c.beginPath(); c.ellipse(x + Math.cos(p * 1.05) * 7, y - 24 + Math.sin(p * 1.05) * 7, 4.5, 2.2, p * 1.05, 0, 7); c.fill(); } c.beginPath(); c.ellipse(x - 9, y + 4, 7, 2.6, -0.6, 0, 7); c.fill(); c.beginPath(); c.ellipse(x + 9, y - 4, 7, 2.6, 0.6, 0, 7); c.fill(); }
    c.fillStyle = '#ffffff'; c.fillRect(w * 0.36, h * 0.42, w * 0.28, h * 0.2); c.strokeRect(w * 0.36, h * 0.42, w * 0.28, h * 0.2); c.fillStyle = '#c0101c'; c.font = 'italic 900 20px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('F1', w * 0.5, h * 0.48); c.fillStyle = '#111'; c.font = '900 22px Arial'; c.fillText(String(n), w * 0.5, h * 0.57); }) });
Object.assign(extra, {
  lacewood: () => new THREE.MeshPhongMaterial({ color: '#ffffff', shininess: 40, specular: '#665544', map: tex(128, 128, (c, w, h) => { c.fillStyle = '#9a6a3c'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(60,35,15,.6)'; c.lineWidth = 1.2; for (let y = 8; y < h; y += 16) for (let x = 8; x < w; x += 16) { c.beginPath(); c.arc(x, y, 6, 0, 7); c.stroke(); for (let p = 0; p < 6; p++) { c.beginPath(); c.arc(x + Math.cos(p * 1.05) * 4, y + Math.sin(p * 1.05) * 4, 1.6, 0, 7); c.stroke(); } } }) }),
  herendR: () => herendTex(1), herendR2: () => herendTex(2), herendR3: () => herendTex(3),
  qaplate: () => new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#ffffff', shininess: 120, map: tex(64, 128, (c, w, h) => { c.fillStyle = '#16224f'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.fillRect(4, 4, w - 8, 4); c.font = 'italic 900 18px Arial'; c.textAlign = 'center'; c.fillStyle = '#e01020'; c.fillText('F1', w / 2, 40); c.fillStyle = '#fff'; c.font = '900 34px Arial'; c.fillText('1', w / 2, 80); c.font = '700 8px Arial'; c.fillText('FIRST PLACE', w / 2, 100); }) }),
  maple: () => new THREE.MeshPhongMaterial({ color: '#d4121e', specular: '#fff', shininess: 120 }),
  irisC: () => new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#ffffff', shininess: 140, envMap: envT('#ffc890'), combine: THREE.MixOperation, reflectivity: 0.28, emissive: '#3a1a06', side: THREE.DoubleSide, map: tex(16, 128, (c, w, h) => { const g = c.createLinearGradient(0, h, 0, 0); g.addColorStop(0, '#d0602a'); g.addColorStop(0.4, '#f09a4a'); g.addColorStop(0.75, '#e8c080'); g.addColorStop(1, '#58b8c8'); c.fillStyle = g; c.fillRect(0, 0, w, h); }) }),
  goldorn: () => { const m = metalMix('#e9b43a', 0.5, 110, '#2a1c00'); m.map = tex(128, 128, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(90,60,10,.55)'; c.lineWidth = 2; for (let y = 10; y < h; y += 28) for (let x = 10; x < w; x += 28) { c.beginPath(); c.arc(x, y, 9, 0.3, 5.2); c.stroke(); c.beginPath(); c.arc(x + 6, y + 4, 4, 2, 6.5); c.stroke(); } }); return m; },
  delftR: () => new THREE.MeshPhongMaterial({ color: '#fff', shininess: 150, specular: '#fff', flatShading: true, envMap: envT('#ffffff'), combine: THREE.MixOperation, reflectivity: 0.12, map: tex(256, 128, (c, w, h) => { c.fillStyle = '#f8f9fc'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1d3f9a'; c.fillStyle = '#1d3f9a'; c.lineWidth = 2;
    for (let i = 0; i < 8; i++) { const x = i * 32 + 16, y = 60 + (i % 2) * 14; c.beginPath(); c.moveTo(x, y + 40); c.bezierCurveTo(x - 8, y + 20, x + 8, y + 6, x, y - 18); c.stroke(); for (let p = 0; p < 6; p++) { c.beginPath(); c.ellipse(x + Math.cos(p * 1.05) * 7, y - 18 + Math.sin(p * 1.05) * 7, 4.5, 2.4, p * 1.05, 0, 7); c.fill(); } c.beginPath(); c.ellipse(x - 7, y + 10, 6, 2.5, -0.6, 0, 7); c.fill(); c.beginPath(); c.ellipse(x + 7, y, 6, 2.5, 0.6, 0, 7); c.fill(); }
    c.fillRect(0, 4, w, 3); c.fillRect(0, h - 7, w, 3); c.strokeStyle = '#d4af37'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 12); c.lineTo(w, 12); c.stroke(); }) }),
  gloss: () => new THREE.MeshPhongMaterial({ color: '#0b0b0e', specular: '#ffffff', shininess: 160, envMap: env(), reflectivity: 0.18 }),
  darkchrome: () => metalM('#5d6068', 0.7, 140, '#08080a'), rosegold: () => metalM('#e3a990', 0.5, 110, '#1e0d08'),
  crystal: () => new THREE.MeshPhongMaterial({ color: '#d8ecff', specular: '#ffffff', shininess: 220, envMap: envT('#e4f2ff'), combine: THREE.MixOperation, reflectivity: 0.62, transparent: true, opacity: 0.86, flatShading: true, side: THREE.DoubleSide }),
  frost: () => new THREE.MeshPhongMaterial({ color: '#e9f1f5', specular: '#ffffff', shininess: 90, envMap: envT('#ffffff'), combine: THREE.MixOperation, reflectivity: 0.25, transparent: true, opacity: 0.78, side: THREE.DoubleSide }),
  acryl: () => new THREE.MeshPhongMaterial({ color: '#f2f7ff', specular: '#ffffff', shininess: 200, envMap: envT('#ffffff'), combine: THREE.MixOperation, reflectivity: 0.5, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }),
  iris1: () => new THREE.MeshPhongMaterial({ map: irisT(0), specular: '#ffffff', shininess: 140, envMap: env(), reflectivity: 0.25, side: THREE.DoubleSide }),
  iris2: () => new THREE.MeshPhongMaterial({ map: irisT(30), specular: '#ffffff', shininess: 140, envMap: env(), reflectivity: 0.25, side: THREE.DoubleSide }),
  iris3: () => new THREE.MeshPhongMaterial({ map: irisT(160), specular: '#ffffff', shininess: 140, envMap: env(), reflectivity: 0.25, side: THREE.DoubleSide }),
  iris4: () => new THREE.MeshPhongMaterial({ map: irisT(220), specular: '#ffffff', shininess: 140, envMap: env(), reflectivity: 0.25, side: THREE.DoubleSide }),
  iris5: () => new THREE.MeshPhongMaterial({ map: irisT(280), specular: '#ffffff', shininess: 140, envMap: env(), reflectivity: 0.25, side: THREE.DoubleSide }),
  iris6: () => new THREE.MeshPhongMaterial({ map: irisT(90), specular: '#ffffff', shininess: 140, envMap: env(), reflectivity: 0.25, side: THREE.DoubleSide }),
  purple: () => new THREE.MeshPhongMaterial({ color: '#6b2fb8', specular: '#ffffff', shininess: 200, envMap: env(), reflectivity: 0.3, emissive: '#1a0630' }),
  sakura: () => new THREE.MeshPhongMaterial({ color: '#f2a7c3', specular: '#fff', shininess: 60 }),
  f1gold: () => new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#fff3c0', shininess: 110, envMap: env(), reflectivity: 0.3, map: tex(64, 64, (c, w, h) => { c.fillStyle = '#e9b43a'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a1206'; c.font = 'italic 900 26px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('F1', w / 2, h / 2); }) }),
  porc: () => new THREE.MeshPhongMaterial({ color: '#fbfbf8', specular: '#ffffff', shininess: 150 }),
  cobalt: () => new THREE.MeshPhongMaterial({ color: '#1d3a9e', specular: '#ffffff', shininess: 160, envMap: env(), reflectivity: 0.12 }),
  lwood: () => new THREE.MeshPhongMaterial({ color: '#ffffff', shininess: 50, specular: '#776655', map: tex(64, 128, (c, w, h) => { c.fillStyle = '#c99a5e'; c.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { c.strokeStyle = i % 2 ? 'rgba(120,80,40,.3)' : 'rgba(235,200,150,.3)'; c.beginPath(); c.moveTo(0, i * 5); c.bezierCurveTo(20, i * 5 + 3, 40, i * 5 - 3, 64, i * 5 + 1); c.stroke(); } }) }),
  salmon: () => new THREE.MeshPhongMaterial({ color: '#c98a78', specular: '#ffffff', shininess: 90 }),
  gilt: () => metalM('#efe3c2', 0.6, 120, '#1a1408'), bronzed: () => metalM('#5a3b22', 0.45, 90, '#120804'), teal: () => metalM('#5fb8b0', 0.5, 110, '#04120f'),
  dkgreen: () => metalM('#2d5b45', 0.6, 120, '#04100a'), navyg: () => new THREE.MeshPhongMaterial({ color: '#16224f', specular: '#ffffff', shininess: 140, envMap: env(), reflectivity: 0.15 }),
  yellow: () => new THREE.MeshPhongMaterial({ color: '#f2c200', specular: '#fff', shininess: 90 }), orange: () => new THREE.MeshPhongMaterial({ color: '#f07a1a', specular: '#fff', shininess: 90 }),
  plaque: () => new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#fff', shininess: 90, map: tex(64, 32, (c, w, h) => { c.fillStyle = '#d9dde4'; c.fillRect(0, 0, w, h); c.fillStyle = '#c0101c'; c.font = 'italic 900 15px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('F1', w * 0.32, h / 2); c.fillStyle = '#111'; c.font = '900 18px Arial'; c.fillText('1', w * 0.72, h / 2); }) }),
});
/* ---------- s28t: 11 trophies rebuilt after the player's notes (Oct 30): Madrid (not a C), Zandvoort / Canada / Las Vegas (no circular layout), Mexico + Spa (rounded), Singapore + Abu Dhabi, Hockenheim, Kyalami, Sochi ---------- */
/* a parametric surface: f(u, v) -> [x, y, z] on an (nu x nv) grid; front face = du x dv; uv = (u, v) */
function surf(nu, nv, f, uv) { nu = lq(nu, 4); nv = lq(nv, 3); const P = [], U = [], I = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v); P.push(p[0], p[1], p[2]); const q = uv ? uv(u, v) : [u, v]; U.push(q[0], q[1]); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 2, d = a + nu + 1; I.push(a, b, d, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; }
/* a tube along a 2D centre line (x, y) with a varying section: sec(t) -> [a (in-plane half size), b (depth half size), twist, z]; rho(th, t) shapes the section (1 = ellipse) */
function sweep2(cl, sec, ns, rho) { const n = cl.length, F = [];
  for (let i = 0; i < n; i++) { const p = cl[Math.max(0, i - 1)], q = cl[Math.min(n - 1, i + 1)]; let dx = q[0] - p[0], dy = q[1] - p[1]; const l = Math.hypot(dx, dy) || 1; F.push([-dy / l, dx / l]); }
  const at = (t) => { const k = Math.min(n - 1.0001, Math.max(0, t * (n - 1))), i = Math.floor(k), f = k - i; const A = cl[i], B = cl[i + 1]; const NA = F[i], NB = F[i + 1]; return [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, NA[0] + (NB[0] - NA[0]) * f, NA[1] + (NB[1] - NA[1]) * f]; };
  return surf(ns, Math.max(8, n), (u, v) => { const [x, y, nx, ny] = at(v), [a, b, tw = 0, z = 0] = sec(v), th = u * PI * 2, r = rho ? rho(th, v) : 1; const ca = Math.cos(th) * a * r, sb = Math.sin(th) * b * r;
    const c = Math.cos(tw), s = Math.sin(tw); const un = ca * c - sb * s, uz = ca * s + sb * c; return [x + nx * un, y + ny * un, z + uz]; }); }
const crv = (P, n) => new THREE.CatmullRomCurve3(P.map(p => V3(p[0], p[1], p[2] || 0))).getPoints(n).map(v => [v.x, v.y, v.z]);
const srand = (seed) => { let x = seed >>> 0; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); };
const lerpT = (tab, y) => { if (y <= tab[0][0]) return tab[0][1]; for (let i = 1; i < tab.length; i++) if (y <= tab[i][0]) { const [y0, r0] = tab[i - 1], [y1, r1] = tab[i]; const f = (y - y0) / (y1 - y0), s = f * f * (3 - 2 * f); return r0 + (r1 - r0) * (0.35 * f + 0.65 * s); } return tab[tab.length - 1][1]; };
Object.assign(extra, {
  crystalS: () => new THREE.MeshPhongMaterial({ color: '#c6def6', specular: '#ffffff', shininess: 220, envMap: envT('#d8ecff'), combine: THREE.MixOperation, reflectivity: 0.68, transparent: true, opacity: 0.74, side: THREE.DoubleSide }),
  hgreen: () => new THREE.MeshPhongMaterial({ color: '#0f3a27', specular: '#ffffff', shininess: 160, envMap: env(), reflectivity: 0.22 }),
  pearl: () => new THREE.MeshPhongMaterial({ color: '#eef1f4', specular: '#ffffff', shininess: 70, envMap: envT('#ffffff'), combine: THREE.MixOperation, reflectivity: 0.22, side: THREE.DoubleSide }),
  chkD: () => new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#ffffff', shininess: 90, side: THREE.DoubleSide, map: (() => { const t = tex(64, 64, (c, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#141414' : '#f4f4f4'; c.fillRect(x * 8, y * 8, 8, 8); } }); return t; })() }),
  sgOut: () => new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#ffffff', shininess: 150, envMap: env(), combine: THREE.MixOperation, reflectivity: 0.2, side: THREE.BackSide, map: tex(64, 16, (c, w, h) => { c.fillStyle = '#121418'; c.fillRect(0, 0, w, h); [[6, '#2a8f86'], [20, '#c86a3a'], [44, '#3aa0a0'], [56, '#7a4a30']].forEach(([x, col]) => { c.fillStyle = col; c.fillRect(x, 0, 2, h); }); }) }),
  sgIn: () => new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#ffffff', shininess: 140, envMap: envT('#ffc890'), combine: THREE.MixOperation, reflectivity: 0.25, emissive: '#3a1606', side: THREE.FrontSide, map: tex(32, 128, (c, w, h) => { const g = c.createLinearGradient(0, h, 0, 0); g.addColorStop(0, '#5a2a14'); g.addColorStop(0.25, '#d0602a'); g.addColorStop(0.6, '#f08a3c'); g.addColorStop(0.85, '#f4b070'); g.addColorStop(1, '#e07a3a'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(80,200,190,.55)'; c.fillRect(2, 0, 2, h); c.fillStyle = 'rgba(255,230,180,.5)'; c.fillRect(18, 0, 3, h); }) }),
  featherS: () => { const m = metalMix('#e6e9ee', 0.7, 140, '#121316'); m.map = tex(256, 16, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(40,44,52,.55)'; for (let x = 0; x < w; x += 8) c.fillRect(x, 0, 1.5, h); }); m.side = THREE.FrontSide; return m; },
  goldIn: () => { const m = metalMix('#f2c75a', 0.5, 110, '#2a1c00'); m.side = THREE.BackSide; return m; },
  icecore: () => new THREE.MeshPhongMaterial({ color: '#2f4f78', specular: '#ffffff', shininess: 200, envMap: envT('#a8c8ff'), combine: THREE.MixOperation, reflectivity: 0.5, transparent: true, opacity: 0.55 }),
  gunmetal: () => metalM('#4c4a4a', 0.75, 150, '#070707'),
  delftN: () => new THREE.MeshPhongMaterial({ color: '#21357e', specular: '#ffffff', shininess: 150, flatShading: true }),
});

T['es-2026'] = (b) => { /* Madrid 'Monumental' (Pininfarina, 2026): the Madring layout stretched into the banked Monumental corner: a ribbed U-shaped band, the long arm rising up-right to a flat top, the short arm ending in the circuit's section; a crimson line runs along it; black plinth */
  b.put(box(14, 8.2, 8), 'gloss', 0, 4.1, -0.6); b.put(box(6, 2, 0.3), 'plaque', 0, 4.2, 3.5);
  const P = [[635, 430], [680, 560], [690, 700], [640, 830], [520, 900], [390, 900], [270, 850], [195, 740], [190, 600], [230, 450], [300, 320], [370, 220], [425, 155], [470, 95]].map(([x, y]) => [(x - 440) * 0.06, (1000 - y) * 0.06 + 6.5]);
  const cl = crv(P, 70), TOP = (1000 - 150) * 0.06 + 6.5;
  const A = t => t < 0.12 ? 2.8 + t / 0.12 * 1.0 : t < 0.7 ? 3.8 + Math.sin((t - 0.12) / 0.58 * PI) * 0.4 : 3.8 + Math.pow((t - 0.7) / 0.3, 1.5) * 2.4;
  const rib = (th) => { const s = Math.sin(th), c = Math.cos(th), e = 2.6, r = Math.pow(Math.pow(Math.abs(c), e) + Math.pow(Math.abs(s), e), -1 / e); return r * (s > 0.2 ? 1 - 0.035 * (0.5 + 0.5 * Math.cos(c * 18)) : 1); };
  const g = sweep2(cl, t => [A(t), 2.7, 0, 0], 40, rib); const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > TOP) p.setY(i, TOP); g.computeVertexNormals(); b.put(g, 'pearl');
  /* flat top face of the long arm */ b.put(box(11.5, 0.3, 5.4), 'pearl', 2.2, TOP, 0, 0, 0, 0);
  /* the crimson line along the inner front edge, and the section of the short arm outlined in red */
  const nrm = (i) => { const a = cl[Math.max(0, i - 1)], c = cl[Math.min(cl.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [-(c[1] - a[1]) / l, (c[0] - a[0]) / l]; };
  const red = []; for (let i = 1; i < cl.length - 3; i++) { const t = i / (cl.length - 1), [nx, ny] = nrm(i), w = -A(t) * 0.78; const y = cl[i][1] + ny * w; if (y < TOP - 0.6) red.push([cl[i][0] + nx * w, y, 2.25]); } b.put(tube(red, 0.3, false, 90, 4), 'red');
  { const [nx, ny] = nrm(0), c0 = cl[0], ring = []; for (let k = 0; k <= 24; k++) { const th = k / 24 * PI * 2, r = rib(th) * 0.92; const un = Math.cos(th) * 2.8 * r; ring.push([c0[0] + nx * un, c0[1] + ny * un + 0.05, Math.sin(th) * 2.7 * r]); } b.put(tube(ring, 0.28, true, 32, 4), 'red');
    const o = trackCM('es-2026', 4.4, 0, 60); if (o) b.put(tube(o.map(([x, z]) => [c0[0] + x * 0.55, c0[1] + 0.12, z * 0.9]), 0.12, true, 60, 3), 'red'); } };

T['nl-1948'] = (b, k) => { /* s28u: Dutch GP (the player's photo Oct 30): the Studio Piet Boon / Royal Delft porcelain goblet: a big smooth rounded chalice of glossy white porcelain hand-painted with cobalt Delft florals, a patterned rim band, slim stem with a blue knot, a flaring bell foot, a white band with the F1 logo and the place number, a scroll-patterned base ring */
  const NL_P = [[10.98, 0.0], [11.07, 1.37], [11.07, 1.47], [10.85, 2.72], [10.78, 3.14], [10.48, 4.04], [10.29, 4.61], [9.56, 4.87], [8.92, 5.1], [8.87, 5.78], [8.82, 6.37], [8.82, 7.15], [8.82, 8.52], [8.82, 9.89], [8.82, 10.29], [8.53, 11.07], [8.45, 11.19], [7.7, 12.34], [6.95, 13.48], [6.86, 13.62], [6.01, 14.48], [5.04, 15.45], [4.41, 16.07], [4.05, 16.4], [3.03, 17.31], [2.45, 17.84], [2.01, 18.23], [1.37, 18.82], [1.25, 19.31], [1.08, 19.99], [1.66, 20.31], [2.16, 20.58], [2.16, 21.27], [2.04, 21.31], [1.08, 21.66], [1.07, 22.01], [1.02, 23.38], [0.98, 24.4], [1.07, 24.74], [1.37, 25.87], [1.47, 26.04], [2.16, 27.15], [2.13, 27.21], [1.76, 28.03], [2.05, 28.41], [2.35, 28.81], [3.13, 29.19], [4.37, 29.79], [5.39, 30.28], [5.57, 30.43], [6.63, 31.31], [7.68, 32.19], [8.33, 32.73], [8.56, 33.2], [9.18, 34.43], [9.79, 35.65], [10.29, 36.65], [10.33, 36.91], [10.52, 38.26], [10.71, 39.62], [10.9, 40.98], [10.98, 41.55], [11.0, 42.35], [11.05, 43.72], [11.1, 45.09], [11.14, 46.46], [11.17, 47.33], [11.31, 47.81], [11.37, 48.02], [10.78, 47.82], [10.75, 47.29], [10.68, 45.92], [10.6, 44.55], [10.53, 43.18], [10.45, 41.81], [10.39, 40.67], [10.32, 40.46], [9.88, 39.16], [9.44, 37.86], [9.0, 36.56], [8.56, 35.26], [8.23, 34.3], [7.89, 34.2], [6.57, 33.81], [5.26, 33.41], [3.94, 33.02], [2.63, 32.63], [1.31, 32.24], [0.0, 31.85]]; /* s28u Zandvoort profile (r, y cm) from the photo; texture zones by v (see delftPT) */
  b.put(lathe(NL_P, 40), 'delftP' + Math.min(3, (k || 0) + 1), 0, 0, 0, 0, PI, 0); };

/* s28u: the Zandvoort goblet's painted porcelain: v bands follow NL_P (index-based lathe v); u = 0.5 faces the front after the PI turn */
function delftPT(n) { return tex(512, 1024, (c, w, h) => { const rnd = srand(77 + n), B = '#1d3b9a', B2 = '#3f63c4', Y = v => h * (1 - v);
  c.fillStyle = '#fbfbf8'; c.fillRect(0, 0, w, h);
  const flower = (x, y, s) => { c.fillStyle = '#1a3590'; c.beginPath(); c.arc(x, y, s * 0.75, 0, 7); c.fill(); c.strokeStyle = '#e8eefc'; c.lineWidth = Math.max(1, s * 0.05); for (let p = 0; p < 6; p++) { const a = p / 6 * PI * 2 + rnd(); c.fillStyle = p % 2 ? '#2a4cb0' : '#13296f'; c.beginPath(); c.ellipse(x + Math.cos(a) * s * 0.55, y + Math.sin(a) * s * 0.55 * 0.8, s * 0.42, s * 0.22, a, 0, 7); c.fill(); c.stroke(); }
    c.fillStyle = B; c.beginPath(); c.arc(x, y, s * 0.18, 0, 7); c.fill(); };
  const leaf = (x, y, s, a) => { c.fillStyle = '#1d3b9a'; c.beginPath(); c.ellipse(x, y, s * 0.5, s * 0.16, a, 0, 7); c.fill(); c.strokeStyle = B; c.lineWidth = 1; c.beginPath(); c.moveTo(x - Math.cos(a) * s * 0.5, y - Math.sin(a) * s * 0.5); c.lineTo(x + Math.cos(a) * s * 0.5, y + Math.sin(a) * s * 0.5); c.stroke(); };
  const florals = (v0, v1, cnt, s) => { for (let i = 0; i < cnt; i++) { const x = rnd() * w, y = Y(v0 + rnd() * (v1 - v0)); c.strokeStyle = B; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + 20, y - 10, x + 30, y + 20, x + 50, y + 5); c.stroke(); leaf(x + 25, y + 4, s * 0.8, rnd() * 3); leaf(x - 12, y - 6, s * 0.7, rnd() * 3); } for (let i = 0; i < cnt; i++) flower(rnd() * w, Y(v0 + rnd() * (v1 - v0)), s * (0.7 + rnd() * 0.5)); };
  const band = (v0, v1, kind) => { c.fillStyle = kind === 'solid' ? B : '#fbfbf8'; c.fillRect(0, Y(v1), w, Y(v0) - Y(v1)); if (kind === 'solid') return; c.fillStyle = B; c.fillRect(0, Y(v1), w, 2); c.fillRect(0, Y(v0) - 2, w, 2); const hh = Y(v0) - Y(v1), n2 = kind === 'scroll' ? 14 : 24;
    for (let i = 0; i < n2; i++) { const x = (i + 0.5) * w / n2, y = Y(v1) + hh / 2; c.strokeStyle = B; c.lineWidth = 2.2; c.beginPath(); if (kind === 'scroll') { c.arc(x - 6, y, hh * 0.3, PI * 0.2, PI * 1.6); c.moveTo(x + 6 + hh * 0.3, y); c.arc(x + 6, y, hh * 0.3, 0, PI * 1.2, true); } else { c.moveTo(x - w / n2 / 2, y + hh * 0.3); c.lineTo(x, y - hh * 0.3); c.lineTo(x + w / n2 / 2, y + hh * 0.3); } c.stroke(); c.fillStyle = B2; c.beginPath(); c.arc(x, y, hh * 0.1, 0, 7); c.fill(); } };
  c.fillStyle = 'rgba(29,59,154,.5)'; for (let i = 0; i < 26; i++) { c.beginPath(); c.arc(rnd() * w, Y(0.18 + rnd() * 0.56), 18 + rnd() * 30, 0, 7); c.fill(); } florals(0.175, 0.284, 34, 30); florals(0.284, 0.33, 14, 12); florals(0.39, 0.49, 16, 16); florals(0.49, 0.735, 46, 50);
  band(0, 0.035, 'solid'); band(0.035, 0.09, 'scroll'); band(0.09, 0.1136, 'zig'); band(0.159, 0.175, 'zig'); band(0.3295, 0.3864, 'solid'); band(0.736, 0.7727, 'zig'); band(0.7727, 0.795, 'solid');
  c.fillStyle = '#fbfbf8'; c.fillRect(0, Y(0.159), w, Y(0.1136) - Y(0.159)); c.fillStyle = B; c.fillRect(0, Y(0.159), w, 2); c.fillRect(0, Y(0.1136) - 2, w, 2);
  const yb = (Y(0.1136) + Y(0.159)) / 2, fh = (Y(0.1136) - Y(0.159)) * 0.62; c.fillStyle = '#16161a'; c.font = 'italic 900 ' + Math.round(fh) + 'px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('F1', w * 0.47, yb); c.fillStyle = B; c.fillText(String(n), w * 0.55, yb); }); }
Object.assign(extra, { delftP1: () => delftPM(1), delftP2: () => delftPM(2), delftP3: () => delftPM(3) });
function delftPM(n) { return new THREE.MeshPhongMaterial({ color: '#ffffff', map: delftPT(n), specular: '#ffffff', shininess: 160, envMap: envT('#ffffff'), combine: THREE.MixOperation, reflectivity: 0.06, emissive: '#2a2a2c', side: THREE.DoubleSide }); }
T['ca-1978'] = (b) => { /* s28u: Canadian GP (the player's photo Oct 30, the Protocole design): nine long dark-brown carbon rods fanning up out of a short light-wood drum (gold plaque and a red panel on the front), a thick gold maple-leaf outline mounted across their tops, tilted back */
  b.put(cyl(6, 6, 12.5, 32), 'cawood', 0, 6.25, 0);
  b.put(new THREE.CylinderGeometry(6.08, 6.08, 9.5, lq(20, 8), 1, true, 0.05, 1.45), 'cared', 0, 6.4, 0);
  b.put(box(5.2, 5.4, 0.25), 'f1gold', -2.2, 6.6, 5.6, 0, -0.38, 0);
  const rods = [[-3.2, 0.6, -9.5, 47, -2], [-2, -1.6, -4.5, 55, -4], [-0.6, 1.8, -1, 50, 1], [0.6, -2.2, 2, 57, -5], [1.8, 1.2, 6, 52, 0], [2.8, -1, 10, 56, -3], [3.6, 0.8, 13.5, 50, -1], [-1.4, 2.8, -6, 42, 3], [2.4, 3, 8, 45, 2.5]];
  const up = V3(0, 1, 0), E = new THREE.Euler(), Q = new THREE.Quaternion();
  rods.forEach(([x0, z0, x1, y1, z1]) => { const A = V3(x0, 12.3, z0), B = V3(x1, y1, z1), d = B.clone().sub(A), L = d.length(); E.setFromQuaternion(Q.setFromUnitVectors(up, d.clone().normalize()));
    b.put(cyl(0.65, 0.65, L, 8), 'cfbrown', (A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2, E.x, E.y, E.z); });
  const s = 1.75, leaf = [[0.9, -4], [6, -5], [5, -2.5], [8.5, 1], [6, 1.6], [7, 6], [3.5, 4.5], [2.6, 7], [0, 10], [-2.6, 7], [-3.5, 4.5], [-7, 6], [-6, 1.6], [-8.5, 1], [-5, -2.5], [-6, -5], [-0.9, -4]].map(p => [p[0] * s, p[1] * s]);
  const LX = 1.5, LY = 48, LZ = -1.5, rx = -0.8, ry = -0.35, rz = 0.32;
  b.put(band(leaf, 1.7, 1.5, true, 0.35), 'gold', LX, LY, LZ, rx, ry, rz);
  const sv = V3(0, -4 * s - 3.2, 0).applyEuler(new THREE.Euler(rx, ry, rz)); b.put(box(1.5, 6.4, 1.5), 'gold', LX + sv.x, LY + sv.y, LZ + sv.z, rx, ry, rz); };
Object.assign(extra, { /* s28u: Canada */
  cawood: () => new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#fff2dc', shininess: 50, map: tex(128, 64, (c, w, h) => { c.fillStyle = '#e2c48e'; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.strokeStyle = i % 2 ? 'rgba(160,110,50,.28)' : 'rgba(255,240,200,.3)'; c.beginPath(); c.moveTo(i * 3.3, 0); c.bezierCurveTo(i * 3.3 + 3, h * 0.3, i * 3.3 - 3, h * 0.7, i * 3.3 + 1, h); c.stroke(); } }) }),
  cared: () => new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#ffffff', shininess: 90, side: THREE.DoubleSide, map: tex(64, 64, (c, w, h) => { c.fillStyle = '#c4122a'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(60,0,10,.55)'; c.beginPath(); c.moveTo(0, h * 0.75); c.bezierCurveTo(w * 0.3, h * 0.4, w * 0.6, h * 0.9, w, h * 0.35); c.lineTo(w, h); c.lineTo(0, h); c.fill(); }) }),
  cfbrown: () => new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#c9a27a', shininess: 70, map: tex(16, 64, (c, w, h) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 4; x++) { c.fillStyle = (x + y) % 2 ? '#3a2014' : '#5a3424'; c.fillRect(x * 4, y * 4, 4, 4); } }) })
});
T['us-2023'] = (b) => { /* s28u: Las Vegas GP (2025 design, the player's photo Oct 30): a twisting stack of thin clear slats, each edged in a neon colour (pink, yellow, lime, cyan, red), rising narrow from the stem and fanning out wide to the top right; stepped copper-wood tiers on a polished chrome drum with the F1 logo */
 const VG_N = 42, VG_W = 0.55, VG_ROLL0 = -0.5, VG_ROLL = 1.4, VG_U = [[-4.5, 15, -3], [-8, 21, -3], [-10.5, 29, -1.5], [-11.2, 38, 0.5], [-9.5, 47, 2], [-6, 55, 3], [-2, 58, 2.5], [4, 56, 1], [10, 52, -1], [15, 47.5, -3]], VG_L = [[1, 9.5, 0], [0.6, 12.5, 1], [0.2, 16, 1.4], [0.3, 20, 1.2], [1, 24.5, 0.6], [2.4, 29.5, -0.2], [4.8, 35, -1], [8, 40, -1.8], [10.5, 43.5, -2.4]], VG_C = 0.75; /* s28u layout from the photo (cm) */
  b.put(cyl(11.8, 11.8, 6, 40), 'chrome', 0, 3, 0); b.put(box(5, 2, 0.3), 'plaque', 0, 3, 11.85);
  [[10.4, 6, 1.6, 0.5, -0.3, 1.0, 0.86], [8.4, 7.6, 1.5, -0.4, 0.4, 1.0, 0.84], [6.2, 9.1, 1.4, 0.3, 0.1, 1.0, 0.8]].forEach(([r, y, h, ox, oz, sx, sz]) => b.put(cyl(r * 0.97, r, h, 22), 'vgwood', ox, y + h / 2, oz, 0, 0, 0, sx, 1, sz));
  const U = new THREE.CatmullRomCurve3(VG_U.map(p => V3(p[0], p[1], p[2]))), L = new THREE.CatmullRomCurve3(VG_L.map(p => V3(p[0], p[1], p[2])));
  const cols = ['vgpink', 'vgyel', 'vglime', 'vgcyan', 'vgred', 'vglime', 'vgpink', 'vgcyan'], up = V3(0, 1, 0), N = VG_N, Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler();
  for (let i = 0; i < N; i++) { const t = i / (N - 1), A = L.getPoint(t), Bp = U.getPoint(t), d = Bp.clone().sub(A), len = d.length(); d.normalize();
    Q.setFromUnitVectors(up, d); Q2.setFromAxisAngle(up, VG_ROLL0 + VG_ROLL * t); Q.multiply(Q2); E.setFromQuaternion(Q);
    const m = A.clone().add(Bp).multiplyScalar(0.5), side = V3(1, 0, 0).applyQuaternion(Q);
    b.put(box(VG_W, len, 0.3), 'vgslat', m.x - side.x * VG_C / 2, m.y - side.y * VG_C / 2, m.z - side.z * VG_C / 2, E.x, E.y, E.z);
    b.put(box(VG_C, len, 0.42), cols[i % cols.length], m.x + side.x * VG_W / 2, m.y + side.y * VG_W / 2, m.z + side.z * VG_W / 2, E.x, E.y, E.z);
    const cs = 1 + (1 - t) * 0.6; b.put(box((VG_W + VG_C) * cs, 0.8 * cs, 0.6 * cs), 'vgcap', Bp.x, Bp.y, Bp.z, E.x, E.y, E.z); } };

Object.assign(extra, { /* s28u: Las Vegas slats */
  vgslat: () => new THREE.MeshPhongMaterial({ color: '#eef4ff', specular: '#ffffff', shininess: 180, envMap: envT('#ffffff'), combine: THREE.MixOperation, reflectivity: 0.35, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false }),
  vgcap: () => metalMix('#f1d9c4', 0.7, 150, '#140c08'),
  vgpink: () => new THREE.MeshPhongMaterial({ color: '#ff2f9a', emissive: '#7a0a44', specular: '#ffffff', shininess: 120 }),
  vgyel: () => new THREE.MeshPhongMaterial({ color: '#ffe414', emissive: '#6e5a00', specular: '#ffffff', shininess: 120 }),
  vglime: () => new THREE.MeshPhongMaterial({ color: '#7dff2a', emissive: '#2c6a00', specular: '#ffffff', shininess: 120 }),
  vgcyan: () => new THREE.MeshPhongMaterial({ color: '#36d6ff', emissive: '#08506a', specular: '#ffffff', shininess: 120 }),
  vgred: () => new THREE.MeshPhongMaterial({ color: '#ff2a2a', emissive: '#6a0606', specular: '#ffffff', shininess: 120 }),
  vgwood: () => new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#ffd6b0', shininess: 90, map: tex(64, 128, (c, w, h) => { c.fillStyle = '#9a5a32'; c.fillRect(0, 0, w, h); for (let i = 0; i < 30; i++) { c.strokeStyle = i % 2 ? 'rgba(60,26,10,.35)' : 'rgba(214,140,90,.35)'; c.beginPath(); c.moveTo(0, i * 4.3); c.bezierCurveTo(20, i * 4.3 + 3, 44, i * 4.3 - 3, 64, i * 4.3 + 1); c.stroke(); } }) })
});
T['mx-1962'] = (b) => { /* s28u: Mexico City GP (the player's photo Oct 30): all mirror chrome: a tall slim conical cup wrapped by two flame-like blades that spiral up round it and rise above the rim as two pointed horns, on a tall pale mint-green frosted glass column (white star + Heineken lettering, a chrome F1 band low down) */
  b.put(lathe([[0, 0], [4.6, 0], [4.6, 3.3], [4.45, 7.8], [3.5, 24.2], [3.2, 24.6], [0, 24.6]], 36), 'mxmint', 0, 0, 0, 0, PI, 0);
  b.put(cyl(4.86, 4.83, 4.5, 36), 'chrome', 0, 5.55, 0); b.put(new THREE.CylinderGeometry(4.88, 4.85, 3, lq(10, 6), 1, true, -0.6, 1.2), 'mxband', 0, 5.55, 0);
  b.put(lathe([[0, 24.4], [1.5, 24.6], [1.8, 27], [2.5, 32.5], [3.5, 40], [4.6, 50.4], [4.65, 50.9], [4.4, 50.9], [3.3, 41], [0.2, 35]], 40), 'chrome');
  const up = V3(0, 1, 0); [PI * 0.42, PI * 1.09, PI * 1.75].forEach(th0 => {
    const C = t => { const y = 24.5 + t * 39, r = 1.9 + Math.sin(Math.min(1, t / 0.9) * PI * 0.8) * 3.4 + t * 1.2, a = th0 + PI * 0.5 - t * PI * 2 * 0.5 + (t > 0.85 ? (t - 0.85) * 1.2 : 0); return [Math.sin(a) * r, y, Math.cos(a) * r, a, r]; };
    const Wd = t => Math.max(0.05, Math.sin(Math.min(1, t * 1.05) * PI) * 5.6 * (t < 0.15 ? t / 0.15 : 1)) * (t > 0.8 ? Math.max(0.05, (1 - t) / 0.2) : 1);
    b.put(surf(6, 40, (u, v) => { const [x, y, z, a, r] = C(v), w = Wd(v) * (u - 0.5), tx = Math.cos(a), tz = -Math.sin(a), be = 1.0, dx = tx * Math.sin(be), dy = Math.cos(be), dz = tz * Math.sin(be), cup = (u - 0.5) * (u - 0.5) * Wd(v) * 0.5;
      return [x + dx * w + Math.sin(a) * cup, y + dy * w, z + dz * w + Math.cos(a) * cup]; }), 'chrome'); }); };
Object.assign(extra, { /* s28u: Mexico */
  mxmint: () => new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#ffffff', shininess: 70, emissive: '#1c2e26', map: tex(256, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#94c8b0'); g.addColorStop(0.5, '#c4ecd8'); g.addColorStop(1, '#94c8b0'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const x = w / 2, y = h * 0.42; c.fillStyle = '#ffffff'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, rr = i % 2 ? 2.4 : 6; c.lineTo(x + Math.cos(a) * rr, y - 8 + Math.sin(a) * rr); } c.fill(); c.font = 'italic 700 9px Georgia'; c.textAlign = 'center'; c.fillText('Heineken', x, y + 6); }) }),
  mxband: () => new THREE.MeshBasicMaterial({ transparent: true, map: tex(64, 32, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#111'; c.font = 'italic 900 13px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('F1', w * 0.3, h / 2); c.font = '700 5px Arial'; c.fillText('MEXICO CITY', w * 0.68, h * 0.42); c.fillText('GRAND PRIX', w * 0.68, h * 0.6); }) })
});
T['be-1925'] = (b, k) => { /* s28u: Belgian GP (the player's photo Oct 30; the 2019 Johnnie Walker design): a faceted, low-poly polished-silver Striding Man (top hat, tailcoat, cane, hand to the hat brim) on a round silver platter, held up by three bent flat silver legs (one with a red and black stripe) round a slim silver cone, on a black base with the F1 logo and the place */
  b.put(cyl(8.6, 10.6, 9.1, 36), 'black', 0, 4.55, 0); b.put(new THREE.CylinderGeometry(8.64, 10.64, 7, lq(16, 8), 1, true, -1.15, 2.3), 'spatxt' + Math.min(3, (k || 0) + 1), 0, 4.4, 0);
  b.put(lathe([[0, 0], [9.3, 0], [10.2, 0.5], [10.2, 1], [9.5, 1.5], [0, 1.5]], 40), 'silver', 0, 28.2, 0); b.put(cyl(0.45, 1.9, 19.2, 10), 'silver', 0, 18.6, 0);
  const up = V3(0, 1, 0), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const seg = (A, Bp, w, d, m, roll = 0) => { const dir = V3(Bp[0] - A[0], Bp[1] - A[1], Bp[2] - A[2]), L = dir.length(); Q.setFromUnitVectors(up, dir.normalize()); if (roll) Q.multiply(new THREE.Quaternion().setFromAxisAngle(up, roll)); E.setFromQuaternion(Q); b.put(box(w, L + d * 0.3, d), m, (A[0] + Bp[0]) / 2, (A[1] + Bp[1]) / 2, (A[2] + Bp[2]) / 2, E.x, E.y, E.z); };
  const limb = (A, Bp, r1, r2, n = 6) => { const dir = V3(Bp[0] - A[0], Bp[1] - A[1], Bp[2] - A[2]), L = dir.length(); E.setFromQuaternion(Q.setFromUnitVectors(up, dir.normalize())); b.put(new THREE.CylinderGeometry(r2, r1, L, n), 'facet', (A[0] + Bp[0]) / 2, (A[1] + Bp[1]) / 2, (A[2] + Bp[2]) / 2, E.x, E.y, E.z); };
  [[-0.95, 0], [0.95, 1], [PI, 0]].forEach(([a, stripe]) => { const s = Math.sin(a), c = Math.cos(a), P = (r, y) => [s * r, y, c * r];
    seg(P(6.8, 9.1), P(8.7, 15), 1.7, 0.55, 'silver', a); seg(P(8.7, 15), P(5.2, 28.2), 1.7, 0.55, 'silver', a);
    if (stripe) { const o = 0.33, Po = (r, y) => [s * r + c * 0, y, c * r]; const n = [Math.sin(a + PI / 2), 0, Math.cos(a + PI / 2)];
      const sh = (p, k) => [p[0] + s * o + n[0] * k, p[1], p[2] + c * o + n[2] * k]; seg(sh(P(6.8, 9.6), 0.25), sh(P(8.7, 15), 0.25), 0.3, 0.1, 'red', a); seg(sh(P(8.7, 15), 0.25), sh(P(5.3, 27.8), 0.25), 0.3, 0.1, 'red', a);
      seg(sh(P(6.8, 9.6), -0.15), sh(P(8.7, 15), -0.15), 0.25, 0.1, 'black', a); seg(sh(P(8.7, 15), -0.15), sh(P(5.3, 27.8), -0.15), 0.25, 0.1, 'black', a); } });
  /* the Striding Man, 31 cm, walking to the right, turned a little to the front */
  const ry = -0.45, cy = Math.cos(ry), sy = Math.sin(ry), K = 1.13, F = (x, y, z = 0) => [(x * cy + z * sy) * K, 29.7 + y * K, (-x * sy + z * cy) * K];
  limb(F(-0.6, 15.5, -0.9), F(-4.2, 7.5, -1), 1.9, 1.3); limb(F(-4.2, 7.5, -1), F(-8.4, 1.2, -1.1), 1.3, 0.85); b.put(box(4.2, 1.3, 1.8), 'facet', ...F(-8.8, 0.7, -1.1), 0, ry - 0.25, 0.2);
  limb(F(1, 15.5, 0.9), F(3.6, 8, 1), 1.9, 1.3); limb(F(3.6, 8, 1), F(6.4, 1.2, 1.1), 1.3, 0.85); b.put(box(4.4, 1.3, 1.9), 'facet', ...F(7.4, 0.7, 1.1), 0, ry, 0);
  limb(F(0, 14.5), F(0.9, 24.2), 2.5, 3.1, 7); b.put(sph(3, 7, 4), 'facet', ...F(0.9, 23.4), 0, ry, 0, 1, 0.7, 0.8);
  { const g = new THREE.ConeGeometry(4.2, 10.5, 5, 1, true); b.put(g, 'facet', ...F(-4.2, 12.8, 0), 0, ry, 1.1, 1, 1, 0.42); }
  b.put(cyl(0.9, 1.2, 1.6, 6), 'facet', ...F(1.1, 26.3)); b.put(sph(1.9, 7, 5), 'facet', ...F(1.3, 28.2), 0, ry, 0, 0.95, 1.1, 0.95);
  b.put(cyl(2.9, 2.9, 0.3, 10), 'facet', ...F(1.2, 29.9), 0, 0, -0.12); b.put(cyl(1.7, 1.55, 2.9, 8), 'facet', ...F(1.1, 31.4), 0, 0, -0.12);
  limb(F(2.6, 24, 1.5), F(6, 25.2, 2.2), 1.15, 0.95); limb(F(6, 25.2, 2.2), F(3.7, 28.6, 1.6), 0.95, 0.8); b.put(sph(0.95, 6, 4), 'facet', ...F(3.6, 28.9, 1.5));
  limb(F(-0.6, 23.6, -2), F(1.4, 19, -2.3), 1.15, 0.95); limb(F(1.4, 19, -2.3), F(4.6, 17.4, -1.6), 0.95, 0.8); b.put(sph(1, 6, 4), 'facet', ...F(5, 17.3, -1.4));
  limb(F(5.1, 17.6, -1.4), F(-1.2, 0.3, -0.4), 0.22, 0.22, 6); b.put(sph(0.55, 8, 6), 'chrome', ...F(5.3, 18.3, -1.4)); };
Object.assign(extra, { /* s28u: Spa */
  facet: () => { const m = metalMix('#e4e6ea', 0.62, 130, '#18191c'); m.flatShading = true; return m; },
  spatxt1: () => spaT(1), spatxt2: () => spaT(2), spatxt3: () => spaT(3)
});
function spaT(n) { return new THREE.MeshBasicMaterial({ transparent: true, side: THREE.FrontSide, map: tex(256, 64, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.font = 'italic 900 26px Arial'; c.textBaseline = 'middle'; c.fillText('F1', 22, 30); c.font = '700 7px Arial'; ['FORMULA 1', 'JOHNNIE WALKER', 'BELGIAN GRAND PRIX', ['FIRST', 'SECOND', 'THIRD'][n - 1] + ' PLACE'].forEach((t, i) => c.fillText(t, 88, 16 + i * 10)); c.fillRect(170, 8, 1.5, 46); c.font = '900 38px Arial'; c.fillText(String(n), 196, 30); }) }); }
T['sg-2008'] = (b) => { /* Singapore GP: two tall curved petals (a split flame / orchid bud), copper-iridescent inside and black with teal streaks outside, rising in a V from a short black cuff with the plaque; the tips lean in towards each other */
  b.put(cyl(5.4, 5.9, 10.7, 32), 'gloss', 0, 5.35, 0); b.put(box(3.4, 4.2, 0.3), 'plaque', 0, 5.4, 5.75, -0.05);
  const RP = [[10.4, 1.4], [14.6, 3.3], [22.2, 6.0], [29.9, 8.0], [37.5, 9.4], [45.2, 10.6], [49, 10.9], [52.9, 10.1], [55.9, 8.4], [58.4, 5.4], [60.2, 2.4], [61, 0.9]];
  const petal = sgn => surf(12, 30, (u, v) => { const y = 10.2 + v * 50.8, xo = lerpT(RP, y), sm = Math.max(0, Math.min(1, (v - 0.72) / 0.28)), xi = xo * (0.2 + 0.75 * sm * sm * (3 - 2 * sm)) + 0.15, w = xo - xi, x = xi + w * u, z = -Math.sin(u * PI) * w * 0.42 + u * u * w * 0.3 - (1 - v) * 0.6; return [sgn * x, y, z]; });
  const L = petal(-1), Rg = petal(1); const ix = L.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } L.computeVertexNormals();
  [L, Rg].forEach(g => { b.put(g, 'sgOut'); b.put(g, 'sgIn'); }); };
T['ae-2009'] = (b) => { /* Abu Dhabi GP (2025 design): a tall polished hourglass, feather lines running up from a broad foot to a narrow waist, opening into two falcon wings whose feather tips rise at the sides, gold inside, a gold falcon between them */
  const LO = [[0, 4.6], [6, 4.4], [12, 3.9], [18, 3.0], [24, 1.8], [27, 1.5]], UP = [[27, 1.5], [30, 2.1], [33, 3.0], [36, 4.2], [39, 6.2], [42, 7.6], [45, 8.1], [48, 8.2]];
  b.put(surf(36, 14, (u, v) => { const th = u * PI * 2, y = v * 27, r = lerpT(LO, y) * (1 + 0.04 * Math.cos(th * 12)); return [Math.sin(th) * r, y, Math.cos(th) * r]; }), 'featherS'); b.put(cyl(4.6, 4.6, 0.3, 32), 'chrome', 0, 0.15, 0);
  [-1, 1].forEach(sgn => { const wing = surf(24, 20, (u, v) => { const q = u * 2 - 1, half = (90 - 24 * Math.pow(v, 0.7)) * PI / 180, ph = (sgn < 0 ? 1.5 * PI : 0.5 * PI) + q * half, lift = v * v * (3.2 * Math.cos(q * PI / 2) + 0.9 * Math.abs(Math.sin(u * PI * 7))), y = 27 + v * 20 + lift, r = lerpT(UP, 27 + v * 21) * (1 + 0.03 * Math.cos(u * PI * 14)); return [Math.sin(ph) * r, y, Math.cos(ph) * r]; }, (u, v) => [u * 0.5, v]); b.put(wing, 'featherS'); b.put(wing, 'goldIn'); });
  b.put(lathe([[0, 29], [1.6, 29], [2.4, 36], [2.2, 42], [0, 44]], 16), 'gold');
  b.put(ext(shp([[0, 0], [1.2, 1.8], [3.4, 3.4], [1.3, 3.1], [0.6, 4.2], [0, 5], [-0.6, 4.2], [-1.3, 3.1], [-3.4, 3.4], [-1.2, 1.8]]), 0.5, 0.12), 'gold', 0, 35.2, 3.0, -0.3, 0, 0, 0.9, 0.9, 1); b.put(tor(1.55, 0.18, 4, 20), 'gold', 0, 27, 0, PI / 2); };
T['de-1932'] = (b) => { /* German GP (Hockenheim, last F1 race 2019): a tight bundle of thick red flame tongues bursting out of a wide clear acrylic drum (gold, red and black bands inside), sweeping up and to one side together with a gentle S-wave, tapering to upturned points */
  b.put(cyl(8, 8, 10, 36), 'acryl', 0, 5, 0); [['gold', 2.2], ['red', 4.6], ['black', 7]].forEach(([m, y]) => b.put(cyl(7, 7, 2, 32), m, 0, y, 0)); b.put(cyl(8.2, 8.2, 0.6, 36), 'chrome', 0, 0.3, 0); b.put(cyl(8.1, 8.1, 0.5, 36), 'acryl', 0, 10, 0);
  const rnd = srand(1932);
  for (let i = 0; i < 7; i++) { const sx = -3.3 + i * 1.1, sz = (i % 2 ? 0.8 : -0.8) + (rnd() - 0.5) * 0.5, L = 52 - i * 1.4 + (rnd() - 0.5) * 3, ph = rnd() * 0.5, l0 = 0.02 + i * 0.045; let x = sx, y = 9.6, z = sz; const cl = [[x, y]], zz = [z], NS = 32;
    for (let k = 1; k <= NS; k++) { const s = k / NS, lam = l0 + 0.62 * Math.sin(Math.min(1, s / 0.8) * PI * 0.62 + ph * 0.3) * Math.min(1, s / 0.3) - 0.5 * Math.pow(s, 4), d = L / NS; x += Math.sin(lam) * d + Math.sin(s * 9 + i) * 0.1; y += Math.cos(lam) * d; cl.push([x, y]); zz.push(z * (1 + s * 0.4)); }
    b.put(sweep2(cl, s => { const r = 1.3 * (1 - Math.pow(Math.max(0, (s - 0.7) / 0.3), 1.3)) * (1 + 0.07 * Math.sin(s * 8 + i)) + 0.1; return [r, r * 0.9, 0, zz[Math.round(s * NS)]]; }, 8), 'red'); } };
T['za-1961'] = (b) => { /* South African GP (Kyalami): a wide black-chrome ribbon swirling into an open loop that curls inward at the top, twisting edge-on at the bottom, on a clear block over a black glass plinth */
  b.put(box(12.4, 7.2, 9), 'gloss', 0, 3.6, 0); b.put(box(5, 2.2, 0.3), 'plaque', 0, 3.6, 4.6); b.put(box(10.4, 5, 7.6), 'acryl', 0, 9.7, 0); b.put(cyl(1.4, 1.8, 5, 12), 'navyg', 0, 9.7, 0);
  const P = [[305, 62], [240, 46], [170, 52], [110, 85], [68, 150], [52, 240], [60, 330], [95, 410], [150, 470], [215, 500], [285, 485], [345, 430], [385, 350], [392, 280], [370, 215], [325, 175], [272, 168], [248, 192]].map(([x, y]) => [(x - 225) * 0.066, (700 - y) * 0.066]);
  const cl = crv(P, 80); b.put(sweep2(cl, t => [2.25 - t * 0.5, 0.42, (PI / 2) * Math.exp(-Math.pow((t - 0.5) / 0.13, 2)), Math.sin(t * PI * 2) * 2.4], 10), 'gunmetal');
  b.put(box(1.4, 1.2, 1.4), 'gunmetal', (215 - 225) * 0.066, (700 - 500) * 0.066 - 0.8, 0); };

T['ru-2014'] = (b) => { /* Russian GP (Sochi): a wide gold bowl on a slim stem through an open lyre frame (two flat gold outlines with a stepped shoulder, red badges at the top) around a silver globe; flared stepped foot on a broad gold drum */
  const Y = py => (700 - py) * 0.08, X = px => (px - 170) * 0.08;
  b.put(lathe([[0, 0], [12.4, 0], [12.6, 0.8], [12.2, 1.4], [12.2, 7.6], [12.6, 8.2], [12, 8.8], [6.4, 9.6], [6, 11.2], [3.4, 12.2], [2.4, 14.4], [1.6, 16], [0, 16]], 40), 'gold'); b.put(box(5, 2.6, 0.3), 'plaque', 0, 4.4, 12.3);
  b.put(cyl(0.5, 0.5, 26, 10), 'gold', 0, 29, 0); b.put(sph(3.6, 24, 16), 'chrome', 0, Y(310), 0); [0, 0.5, -0.5].forEach(o => b.put(tor(3.6 * Math.cos(o), 0.12, 4, 28), 'gold', 0, Y(310) + 3.6 * Math.sin(o), 0, PI / 2));
  const side = [[178, 186], [270, 200], [250, 240], [300, 266], [300, 380], [250, 440], [214, 500], [188, 560]];
  [-1, 1].forEach(sg => { const pts = crv(side.map(([x, y]) => [X(x) * sg, Y(y)]), 50).map(p => [p[0], p[1]]); b.put(band(pts, 1.25, 1.2, false, 0.15), 'gold'); const inn = crv(side.slice(1, -1).map(([x, y]) => [(X(x) - 1.7) * sg, Y(y) - (y > 300 && y < 400 ? 0 : 0)]), 40).map(p => [p[0], p[1]]); b.put(band(inn, 0.45, 0.6, false, 0), 'gold');
    b.put(box(2.2, 1.8, 0.5), 'red', X(sg < 0 ? 228 : 232) * sg, Y(205), 0.8, 0, 0, sg * 0.08); });
  b.put(sph(1.6, 14, 10), 'gold', 0, Y(170), 0); b.put(lathe([[0, Y(150)], [3.4, Y(140)], [7, Y(118)], [10, Y(98)], [12, Y(64)], [13.2, Y(4)], [13.4, Y(0)], [12.9, Y(0)], [11.8, Y(60)], [9.6, Y(96)], [6.4, Y(118)], [0, Y(136)]], 48), 'gold'); b.put(tor(13.25, 0.35, 6, 48), 'gold', 0, Y(0) - 0.4, 0, PI / 2); };
const SIZE = {}; /* s28r: P1 / P2 / P3 scale. FIA rules: winner's trophy 50-65 cm, P2/P3 at least 35 cm; the races give smaller versions of the same design (default [1, 0.8, 0.74]), Hungary's top three differ in metal, see hu-1986 */
SIZE['hu-1986'] = [1, 0.86, 0.8];
/* S30L-BEGIN */
/* ---------- s30l: real trophies for the 30 tracks added in s30i + Buddh (India). Sources per track in NOTES.md s30l. Built in centimetres like s28r; shared lathe profiles + the cached materials keep each one a few draw calls ---------- */
const S30L = {};
/* a radial fin: a thin plate in the (r, y) plane between an inner and an outer edge, extruded `t` thick, then turned to angle a */
const lFin = (inner, outer, t = 0.5) => ext(shp(inner.concat(outer.slice().reverse())), t, 0.08);
/* a twisted rope along a centre line: two strands wound round it (the AVUS jug handle, rope rims) */
function lRope(b, m, pts, r = 0.9, turns = 10, n = 140) { const C = new THREE.CatmullRomCurve3(pts.map(p => V3(p[0], p[1], p[2] || 0))), fr = C.computeFrenetFrames(n, false);
  for (let s = 0; s < 2; s++) { const P = []; for (let i = 0; i <= n; i++) { const t = i / n, c = C.getPointAt(t), N = fr.normals[i], Bn = fr.binormals[i], a = t * turns * PI * 2 + s * PI;
      P.push([c.x + (N.x * Math.cos(a) + Bn.x * Math.sin(a)) * r * 0.55, c.y + (N.y * Math.cos(a) + Bn.y * Math.sin(a)) * r * 0.55, c.z + (N.z * Math.cos(a) + Bn.z * Math.sin(a)) * r * 0.55]); }
    b.put(tube(P, r * 0.5, false, n, 6), m); } }
/* a lathe whose top opens into a pouring spout towards +x (jugs, ewers) */
function lSpout(pts, y0, len, lift = 0, seg = 32) { const g = lathe(pts, seg), p = g.attributes.position, y1 = Math.max(...pts.map(q => q[1]));
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y <= y0) continue; const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), f = Math.pow((y - y0) / (y1 - y0), 2), c = Math.max(0, Math.cos(a)), w = Math.pow(c, 3);
    p.setX(i, x + f * len * w); p.setY(i, y + f * lift * w - f * lift * 0.35 * (1 - c)); p.setZ(i, z * (1 - 0.35 * f * w)); } g.computeVertexNormals(); return g; }
/* engraving: text on a curved, see-through patch laid on a round body (radius r, centred at height y, facing +z) */
function lEngrave(b, lines, prof, arc = 1.5, col = 'rgba(70,72,78,.85)') { /* prof = the body's own [r, y] profile over the engraved band, bottom to top */ const key = 'eng|' + lines.join('/') + '|' + col; if (!extra[key]) extra[key] = (() => { const t = tex(512, 256, (c, w, hh) => { c.clearRect(0, 0, w, hh); c.fillStyle = col; c.textAlign = 'center'; const n = lines.length;
    lines.forEach((s, i) => { const big = i === 0 || (n > 3 && i === 1); c.font = (big ? '700 ' : 'italic 600 ') + Math.min(big ? 34 : 40, Math.floor(w * (big ? 1.25 : 1.4) / Math.max(8, s.length))) + 'px Georgia, serif'; c.fillText(s, w / 2, (i + 0.8) * hh / (n + 0.3)); }); }); return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }); });
  b.put(new THREE.LatheGeometry(prof.map(p => V2(p[0] + 0.06, p[1])), 20, -arc / 2, arc), key); }
/* a flat engraved plate: the text drawn on a plate of w x h cm facing +z at (x, y, z), tilted back by tx */
function lPlate(b, lines, w, h, x, y, z, tx = 0, bg = '#d9dde4', ink = '#1b1d22', ry = 0) { const key = 'plate|' + lines.join('/') + '|' + bg + '|' + ink; if (!extra[key]) extra[key] = (() => { const t = tex(512, Math.round(512 * h / w), (c, W2, H2) => { if (bg) { c.fillStyle = bg; c.fillRect(0, 0, W2, H2); } else c.clearRect(0, 0, W2, H2); c.fillStyle = ink; c.textAlign = 'center'; const n = lines.length; lines.forEach((s, i) => { c.font = '700 ' + Math.min(H2 / (n + 0.6), Math.floor(W2 * 1.15 / Math.max(6, s.length))) + 'px Georgia, serif'; c.fillText(s, W2 / 2, (i + 0.85) * H2 / (n + 0.25)); }); }); return bg ? new THREE.MeshPhongMaterial({ map: t, specular: '#fff', shininess: 90 }) : new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }); });
  if (bg) b.put(box(w, h, 0.2), key, x, y, z, tx, ry, 0); else b.put(new THREE.PlaneGeometry(w, h), key, x, y, z, tx, ry, 0); }

/* Buddh (India), the 2013 Airtel Indian GP trophy, from the maker's drawing the player sent (after the Ashok Chakra): an hourglass of vertical aluminium slivers,
   silver and black, with ragged tips; a red central stem; the stainless central plaque at the waist with the tricolour ring above it; a red bottom ring round the F1 base plaque; a top ring */
S30L['in-2011'] = (b, k) => { const N = 28, ro = y => y < 22 ? 5.9 + Math.pow((22 - y) / 22, 1.25) * 4.8 : 5.9 + Math.pow((y - 22) / 38, 1.15) * 4.9;
  const blade = (h, cut) => { const o = [], i = []; for (let s = 0; s <= 12; s++) { const y = -0.6 + (h + 0.6) * s / 12; o.push([ro(y) + (y < 1.5 ? 0.8 : 0), y]); i.push([ro(y) - 1.3, Math.min(y, h - cut)]); } return lFin(i, o, 0.42); };
  const B = [blade(60, 2.4), blade(57, 1.2), blade(62.5, 3.2), blade(55, 0.6)];
  for (let j = 0; j < N; j++) { const a = j / N * PI * 2; b.put(B[(j * 7) % 4], j % 3 === 1 ? '#2b2d33' : j % 3 === 2 ? 'pewter' : 'chrome', 0, 0, 0, 0, -a, 0); }
  b.put(lathe([[0, 0.2], [9.4, 0.2], [9.6, 0.8], [9.6, 3.2], [9.2, 3.6], [0, 3.6]], 36), 'red'); b.put(cyl(8.4, 8.4, 0.3, 36), '#3a3d44', 0, 3.7, 0);
  b.put(lathe([[0, 3.6], [3.4, 3.6], [3.1, 10], [2.7, 22], [3.0, 36], [3.7, 50], [0, 52]], 20), 'red');
  b.put(new THREE.CylinderGeometry(6.35, 6.45, 6.2, 36, 1, true), 'silver', 0, 20.6, 0); b.put(new THREE.CylinderGeometry(6.2, 6.3, 6.0, 36, 1, true), 'silver', 0, 20.6, 0);
  [['#138808', 24.3], ['white', 25.1], ['#ff8f1f', 25.9]].forEach(([c, y]) => b.put(cyl(6.42, 6.36, 0.8, 36), c, 0, y, 0));
  b.put(tor(ro(49) - 0.7, 0.32, 6, 40), 'silver', 0, 49, 0, PI / 2);
  lEngrave(b, ['FORMULA 1 AIRTEL INDIAN GRAND PRIX', ['1st', '2nd', '3rd'][k || 0] + ' Place'], [[6.43, 18.2], [6.4, 20.6], [6.37, 23]], 2.2, 'rgba(40,40,46,.9)'); };

/* AVUS, Grosser Preis von Deutschland 1959: the silver ewer from the photo the player sent (round body on a stepped foot, a waisted neck opening into a wide spout,
   a twisted rope handle from the lip to the shoulder; engraved "Grosser Preis von Deutschland / Avus Berlin 1959 / Ehrenpreis") */
S30L['de-1921'] = (b, k) => {
  b.put(lathe([[0, 0], [6.6, 0], [6.8, 0.6], [6.4, 1.2], [6.6, 1.8], [6.0, 2.4], [5.2, 2.8], [5.0, 3.4], [0, 3.4]], 36), 'silver');
  b.put(lathe([[0, 3.2], [5.2, 3.2], [8.4, 5], [10.6, 8], [11.6, 12], [11.4, 16], [10, 19.5], [7.6, 22], [5.6, 23.6], [5.4, 24.4], [0, 24.4]], 36), 'silver');
  b.put(lSpout([[5.6, 23.4], [5.5, 24.6], [5.4, 26], [5.8, 28], [6.6, 30], [7.2, 31.4], [7.3, 31.8], [6.9, 31.8], [6.8, 31.4], [6.2, 30], [5.4, 28], [5.0, 26], [5.1, 24.6], [5.2, 23.4]], 25.5, 5.5, 2.6, 36), 'silver');
  b.put(tor(5.5, 0.3, 6, 36), 'silver', 0, 24.4, 0, PI / 2);
  lRope(b, 'silver', [[-6.6, 30.6], [-9.5, 32.6], [-13, 32.4], [-15, 29], [-15.2, 24], [-14, 19.5], [-11.6, 16.6], [-10.6, 15.6]], 1.25, 13, 150);
  b.put(sph(1.0, 10, 8), 'silver', -6.8, 30.6, 0); b.put(sph(1.0, 10, 8), 'silver', -10.8, 15.8, 0);
  lEngrave(b, ['GROSSER PREIS', 'VON DEUTSCHLAND', 'Avus Berlin 1959', 'Ehrenpreis'], [[10.9, 8.6], [11.4, 10.4], [11.6, 12], [11.56, 14], [11.4, 16], [10.9, 17.6]], 2.3, 'rgba(80,82,90,.55)'); };
SIZE['de-1921'] = [1.45, 1.2, 1.1]; /* a 32 cm ewer: drawn a little bigger so it reads on the shelf next to the 60 cm cups */

/* Bangkok (concept, no race yet): a futuristic concept trophy in the Thai flag's colours: a black glass drum banded red-white-blue-white-red like the flag, two twisting ribbons (chrome and blue) rising into a
   flame curl like the chofa finial on a temple roof, three floating tiers (red, white, blue) that step in like the prang of Wat Arun, a glowing blue core and a tilted hovering ring */
S30L['th-2028'] = (b, k) => {
  [['#c8102e', 0, 1.2], ['white', 1.2, 0.9], ['#22317a', 2.1, 1.8], ['white', 3.9, 0.9], ['#c8102e', 4.8, 1.2]].forEach(([m, y, h]) => b.put(cyl(9.6, 9.6, h, 40), m, 0, y + h / 2, 0));
  b.put(cyl(9.9, 9.9, 0.4, 40), 'chrome', 0, 6.2, 0); b.put(cyl(4.4, 6, 1.4, 32), 'chrome', 0, 7.1, 0);
  const rib = (ph) => strip(t => { const y = 7.8 + t * 44, w = 3.6 * (1 - t * 0.55) * (t > 0.86 ? (1 - t) / 0.14 + 0.15 : 1), cx = Math.sin(t * PI * 0.9) * 1.6 * t; return [cx, y, 0, w, ph + t * PI * 1.6, 0.05]; }, 48);
  b.put(rib(0), 'chrome'); b.put(rib(PI / 2), '#22317a'); b.put(cyl(0.5, 0.9, 38, 8), 'blueglow', 0, 27, 0);
  [[8.4, 18, '#c8102e'], [6.8, 25.6, 'white'], [5.2, 32.6, '#22317a']].forEach(([r, y, m]) => b.put(lathe([[r - 2.4, 0], [r, 0.2], [r + 0.4, 0.6], [r - 0.2, 1], [r - 2.4, 1]], 32), m, 0, y, 0));
  b.put(tor(4.6, 0.32, 6, 32), 'chrome', 0.6, 42.4, 0, PI / 2 - 0.35, 0, 0.25); b.put(sph(1.1, 12, 8), 'redglow', 1.4, 53.4, 0); };

/* Qiddiya Speed Park (concept, no race yet): a Saudi-green enamel drum on a dark plinth, a polished silver-and-gold tower inspired by the Tuwaiq escarpment, and a sweeping chrome loop recalling the circuit's dramatic elevated turns. This is an original concept trophy, not a claimed real-world award. */
S30L['sa-2028'] = (b, k) => {
  const y0 = plinth(b, 9, 3, 6.5, 'gloss');
  b.put(lathe([[0, y0], [6.4, y0], [6.6, y0 + 0.8], [5.2, y0 + 1.8], [3.2, y0 + 3.6], [2.2, y0 + 5.4], [2.8, y0 + 7.2], [4.8, y0 + 9.4], [6.8, y0 + 12.4], [7.2, y0 + 15.8], [6.8, y0 + 16.4], [0, y0 + 16.4]], 36), 'chrome');
  b.put(cyl(7.05, 7.05, 1.1, 40), '#006c35', 0, y0 + 13.2, 0);
  b.put(tor(7.1, 0.34, 6, 40), 'silver', 0, y0 + 13.7, 0, PI / 2);
  b.put(tor(6.8, 0.24, 6, 40), 'gold', 0, y0 + 16.1, 0, PI / 2);
  b.put(tube([[-5.4, y0 + 12, 0], [-7.2, y0 + 20, 0], [-5.4, y0 + 29, 0], [-1.8, y0 + 37, 0], [3.4, y0 + 43, 0], [6.4, y0 + 49, 0]], 0.72, false, 48, 7), 'chrome');
  b.put(tube([[5.4, y0 + 12, 0], [7.2, y0 + 20, 0], [5.4, y0 + 29, 0], [1.8, y0 + 37, 0], [-3.4, y0 + 43, 0], [-6.4, y0 + 49, 0]], 0.48, false, 48, 7), 'gold');
  b.put(tor(8.1, 0.34, 6, 48), 'chrome', 0, y0 + 35, 0, PI / 2 - 0.38, 0, 0.24);
  b.put(sph(1.15, 12, 8), 'green', 0, y0 + 51, 0);
};

Object.assign(extra, { /* s30l materials */
  blackmarble: () => new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#ffffff', shininess: 130, envMap: env(), combine: THREE.MixOperation, reflectivity: 0.12, map: tex(128, 128, (c, w, h) => { c.fillStyle = '#121214'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(200,200,210,.22)'; c.lineWidth = 1; for (let i = 0; i < 9; i++) { c.beginPath(); let x = (i * 37) % w, y = 0; c.moveTo(x, y); while (y < h) { x += (Math.sin(i * 7 + y) * 9); y += 12; c.lineTo(x, y); } c.stroke(); } }) }),
  cobaltglass: () => new THREE.MeshPhongMaterial({ color: '#1f47c8', specular: '#ffffff', shininess: 200, envMap: envT('#9fb8ff'), combine: THREE.MixOperation, reflectivity: 0.35, transparent: true, opacity: 0.88, emissive: '#081650' }),
  cutcrystal: () => new THREE.MeshPhongMaterial({ color: '#e6f2ff', specular: '#ffffff', shininess: 220, envMap: envT('#eef6ff'), combine: THREE.MixOperation, reflectivity: 0.55, transparent: true, opacity: 0.9, side: THREE.DoubleSide, map: tex(128, 128, (c, w, h) => { c.fillStyle = '#dfe8f2'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(90,110,140,.55)'; c.lineWidth = 2; for (let i = -8; i < 16; i++) { c.beginPath(); c.moveTo(i * 12, 0); c.lineTo(i * 12 + h, h); c.stroke(); c.beginPath(); c.moveTo(i * 12, h); c.lineTo(i * 12 + h, 0); c.stroke(); } c.fillStyle = 'rgba(255,255,255,.7)'; for (let y = 6; y < h; y += 12) for (let x = 0; x < w; x += 12) c.fillRect(x + ((y / 12) % 2) * 6, y, 2, 2); }) }),
  greenrock: () => new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#888', shininess: 40, flatShading: true, map: tex(64, 64, (c, w, h) => { c.fillStyle = '#3d4a40'; c.fillRect(0, 0, w, h); for (let i = 0; i < 300; i++) { c.fillStyle = i % 2 ? 'rgba(160,175,160,.4)' : 'rgba(15,22,18,.5)'; c.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); } }) }),
  lacquer: () => new THREE.MeshPhongMaterial({ color: '#9c0f22', specular: '#ffffff', shininess: 170, envMap: env(), combine: THREE.MixOperation, reflectivity: 0.16 }),
  glassR: () => new THREE.MeshPhongMaterial({ color: '#e0283c', specular: '#fff', shininess: 160, transparent: true, opacity: 0.85, emissive: '#3a0008' }), glassG: () => new THREE.MeshPhongMaterial({ color: '#2fa35a', specular: '#fff', shininess: 160, transparent: true, opacity: 0.85, emissive: '#002a10' }),
  glassP: () => new THREE.MeshPhongMaterial({ color: '#f07fb0', specular: '#fff', shininess: 160, transparent: true, opacity: 0.85, emissive: '#3a0820' }), glassV: () => new THREE.MeshPhongMaterial({ color: '#4b2a7a', specular: '#fff', shininess: 160, transparent: true, opacity: 0.88, emissive: '#10061e' }),
  blueglow: () => new THREE.MeshBasicMaterial({ color: '#3d7bff' }), whiteglow: () => new THREE.MeshBasicMaterial({ color: '#f4f8ff' }),
  brass: () => metalMix('#d8b25a', 0.5, 100, '#201400') });

/* shared stepped round plinths (black / ebonised wood), r = top radius */
const plinth = (b, r, h1 = 2.4, h2 = 3.2, m = 'gloss', band) => { b.put(lathe([[0, 0], [r + 2, 0], [r + 2.2, 0.5], [r + 2, h1], [0, h1]], 32), m); b.put(lathe([[0, h1], [r, h1], [r, h1 + h2], [r - 0.4, h1 + h2 + 0.3], [0, h1 + h2 + 0.3]], 32), m);
  if (band) b.put(new THREE.CylinderGeometry(r + 0.05, r + 0.05, h2 * 0.7, 32, 1, true), band, 0, h1 + h2 / 2, 0); return h1 + h2 + 0.3; };
/* a ring of upright leaves round a body: n leaves of w x h, centre radius r, from height y, leaning out by `lean` */
const leafRing = (b, m, n, r, y, w, h, lean = 0.18, ph = 0) => { const L = ext(leaf(w, h), 0.3, 0.08).rotateX(lean); /* lean > 0 = the tip tilts outwards */ for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + ph; b.put(L, m, Math.cos(a) * r, y, Math.sin(a) * r, 0, -a + PI / 2, 0); } };
const wreathRing = (b, m, R, x, y, z = 0, ry = 0, n = 14) => { b.put(tor(R, 0.45, 6, 20), m, x, y, z, 0, ry, 0); const L = ext(leaf(1.1, 1.9), 0.25, 0.05); for (let i = 0; i < n; i++) { const a = i / n * PI * 2; b.put(L, m, x + Math.cos(ry) * Math.cos(a) * R, y + Math.sin(a) * R, z - Math.sin(ry) * Math.cos(a) * R, 0, ry, a - 0.6); } };

/* Adelaide, 1993 Foster's Australian Formula One Grand Prix winner's trophy (Senna's last win): a square cobalt-blue glass column held by four gilt corner strips that flare and curl out at the top, in a silver collar on a round silver foot */
S30L['au-1985'] = (b, k) => {
  b.put(lathe([[0, 0], [9.5, 0], [9.6, 0.5], [9.2, 1.4], [0, 1.4]], 36), 'chrome'); b.put(box(10, 6, 10), 'chrome', 0, 4.4, 0); b.put(box(10.4, 0.6, 10.4), 'chrome', 0, 7.5, 0); b.put(box(5.6, 2.4, 0.2), 'brass', 0, 4.4, 5.05);
  b.put(box(7, 36, 7), 'cobaltglass', 0, 25.6, 0);
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => { const a = Math.atan2(sz, sx), P = [[0, 7.6], [0, 30], [0.3, 38], [2.2, 44], [5, 46.5], [6.8, 45], [5.8, 42.8], [4.2, 44]];
    b.put(tube(P.map(([r, y]) => [Math.cos(a) * (4.95 + r), y, Math.sin(a) * (4.95 + r)]), 0.55, false, 48, 6), 'gold'); b.put(box(1.2, 36, 1.2), 'gold', sx * 3.6, 25.6, sz * 3.6, 0, 0, 0); });
  b.put(box(7.6, 1, 7.6), 'gold', 0, 8.2, 0); b.put(box(7.6, 0.8, 7.6), 'gold', 0, 43.2, 0); };

/* Detroit, Detroit Grand Prix VII 1988 (Senna): "The Bendix Trophy", a tall fluted four-sided silver obelisk topped by flat lattice wings crossed by orbit rings, on black marble */
S30L['us-1982'] = (b, k) => {
  b.put(box(16, 4, 12), 'blackmarble', 0, 2, 0); b.put(box(6.4, 2.6, 0.2), 'silver', 0, 2, 6.05); b.put(cyl(5.6, 5.8, 3.2, 32), 'blackmarble', 0, 5.6, 0);
  const ob = new THREE.CylinderGeometry(1.25 * Math.SQRT2, 2.6 * Math.SQRT2, 44, 4, 1); b.put(ob, 'silver', 0, 29.2, 0, 0, PI / 4, 0);
  for (let i = 0; i < 4; i++) { const a = i * PI / 2; [-0.7, 0, 0.7].forEach(o => b.put(box(0.18, 40, 0.18), 'pewter', Math.cos(a) * 1.95 + Math.sin(a) * o, 29.2, Math.sin(a) * 1.95 - Math.cos(a) * o, Math.cos(a) * 0.03, 0, -Math.sin(a) * 0.03)); }
  b.put(box(3.4, 1.2, 0.16), 'gold', 0, 18, 2.55 - 0.18, -0.03, 0, 0);
  const wing = new THREE.Group(); [-1, 1].forEach(s => { b.put(box(11, 4.2, 0.4), 'silver', s * 6.6, 53.6, 0, 0, 0, s * 0.32); for (let j = 1; j < 5; j++) b.put(box(0.25, 4.3, 0.55), 'pewter', s * (1.6 + j * 2.1), 53.6 + s * 0 + (j * 2.1 + 1.6) * 0.33 - 0.5, 0, 0, 0, s * 0.32); });
  b.put(tor(4.2, 0.28, 6, 36), 'silver', 0, 54.6, 0, 0, 0, 0); b.put(tor(4.2, 0.28, 6, 36), 'silver', 0, 54.6, 0, 0, PI / 2, 0); b.put(tor(4.2, 0.24, 6, 36), 'silver', 0, 54.6, 0, PI / 2, 0, 0.4); b.put(sph(1.3, 12, 8), 'silver', 0, 54.6, 0); };

/* Jarama, XX Gran Premio de España 1974 (Lauda), Real Automóvil Club de España: an Empire-style silver tureen, the lid's finial two swans back to back holding a ring of leaves, swan-neck handles, on a black round base */
S30L['es-1967'] = (b, k) => { const y0 = plinth(b, 8.5, 2.4, 6.4, 'gloss'); b.put(box(8, 3.6, 0.3), 'silver', 0, 5.6, 8.65);
  b.put(lathe([[0, y0], [6, y0], [6.2, y0 + 0.8], [4.4, y0 + 1.6], [2.2, y0 + 3.6], [1.6, y0 + 5], [2.4, y0 + 6], [0, y0 + 6]], 28), 'silver');
  const yb = y0 + 6; b.put(lathe([[0, yb], [2.6, yb], [7, yb + 1.4], [11.4, yb + 4], [13.4, yb + 6.4], [13.6, yb + 7.4], [0, yb + 7.4]], 36), 'silver'); b.put(tor(13.6, 0.35, 6, 40), 'chrome', 0, yb + 7.2, 0, PI / 2);
  const yl = yb + 7.4; b.put(lathe([[0, yl], [13.4, yl], [12.8, yl + 1], [10.4, yl + 2.6], [6.4, yl + 4], [4.6, yl + 4.4], [0, yl + 4.6]], 36), 'silver'); b.put(tor(13.3, 0.3, 6, 40), 'chrome', 0, yl + 0.4, 0, PI / 2);
  leafRing(b, 'chrome', 14, 4.2, yl + 3.6, 1.5, 2.8, 0.9);
  [-1, 1].forEach(s => { b.put(tube([[s * 0.4, yl + 4.6, 0], [s * 0.9, yl + 7, 0], [s * 0.6, yl + 9.4, 0], [s * 0.2, yl + 10, 0]], 0.5, false, 16, 6), 'silver'); b.put(sph(1.5, 10, 8), 'silver', s * 1.4, yl + 5.4, 0, 0, 0, 0, 1.3, 0.8, 0.9); b.put(ext(leaf(2.4, 4), 0.3, 0.06), 'silver', s * 2.6, yl + 5.6, 0, 0, 0, -s * 1.2); });
  wreathRing(b, 'silver', 1.7, 0, yl + 12, 0, 0, 10);
  [-1, 1].forEach(s => b.put(tube([[s * 12.8, yb + 6.6, 0], [s * 15.6, yb + 7.2, 0], [s * 16.4, yb + 10, 0], [s * 15, yb + 12, 0], [s * 13.6, yb + 10.6, 0]], 0.5, false, 24, 6), 'silver')); };

/* Riverside, 1960 United States Grand Prix (Moss): a wide silver rose bowl with laurel-wreath ring handles on a short collared foot, on a black plinth with an engraved silver band */
S30L['us-1957'] = (b, k) => { const y0 = plinth(b, 8.6, 3.2, 5.4, 'gloss', 'silver');
  b.put(lathe([[0, y0], [6.4, y0], [6.6, y0 + 0.8], [5.4, y0 + 1.6], [5.6, y0 + 2.4], [4.2, y0 + 3], [3.4, y0 + 4.2], [0, y0 + 4.2]], 32), 'silver');
  const yb = y0 + 4; b.put(lathe([[0, yb], [5, yb], [10, yb + 2.2], [13.6, yb + 5.6], [15.2, yb + 9.4], [15.6, yb + 11], [15.1, yb + 11], [14.6, yb + 9.6], [13, yb + 6], [9.4, yb + 3], [0, yb + 1.4]], 40), 'silver');
  b.put(tor(15.5, 0.5, 6, 44), 'silver', 0, yb + 11, 0, PI / 2); [-1, 1].forEach(s => wreathRing(b, 'silver', 2.3, s * 17.2, yb + 8.6, 0, 0, 12)); };

/* Monsanto, 1959 Grande Prémio de Portugal (Moss): a silver-gilt beaker goblet wrapped low in applied silver acanthus leaves, a leafy baluster stem, on a tall black bell-shaped plinth with a gilt plaque and a small red and white badge */
S30L['pt-1954'] = (b, k) => {
  b.put(lathe([[0, 0], [7.8, 0], [7.8, 1], [6.8, 3], [5.4, 8], [4.6, 14], [4.4, 18], [0, 18]], 32), 'gloss'); b.put(box(4.2, 2.8, 0.2), 'gold', 0, 8.6, 5.62, -0.17, 0, 0); b.put(cyl(0.8, 0.8, 0.3, 16), 'red', 0, 12.6, 4.86, PI / 2 - 0.15, 0, 0); b.put(cyl(0.45, 0.45, 0.32, 12), 'white', 0, 12.6, 4.94, PI / 2 - 0.15, 0, 0);
  b.put(lathe([[0, 18], [4.6, 18], [4.6, 18.8], [3.4, 19.6], [1.8, 21.6], [1.6, 23], [2.6, 24.4], [1.6, 25.6], [2.2, 27.4], [3.6, 28], [0, 28]], 28), 'gold');
  b.put(lathe([[0, 27.6], [3.6, 27.6], [5.6, 31], [6.2, 36], [6.6, 42], [7.2, 47], [6.8, 47.2], [6.3, 42.4], [0, 40]], 32), 'gold'); b.put(new THREE.CylinderGeometry(7.25, 7.15, 2.2, 32, 1, true), 'gold', 0, 46.2, 0);
  leafRing(b, 'silver', 9, 4.0, 28.0, 4.2, 11, 0.32, 0.2); leafRing(b, 'silver', 7, 1.9, 22.2, 1.6, 3.4, 0.55); };

/* East London (Prince George), 1962 South African Grand Prix (Graham Hill): a silver punch bowl with a cast grapevine border at the rim, drop-ring handles, a trumpet foot, on a black two-tier plinth */
S30L['za-1959'] = (b, k) => { const y0 = plinth(b, 8.8, 3, 6.4, 'gloss');
  b.put(lathe([[0, y0], [8, y0], [8.2, y0 + 0.8], [6.6, y0 + 1.4], [4.2, y0 + 3.6], [3, y0 + 6], [3.8, y0 + 6.6], [2.8, y0 + 7.4], [0, y0 + 7.4]], 32), 'silver');
  const yb = y0 + 7; b.put(lathe([[0, yb], [4, yb], [9, yb + 2], [12.6, yb + 5.6], [14.2, yb + 10], [14.4, yb + 13.4], [13.9, yb + 13.4], [13.7, yb + 10], [12, yb + 6], [0, yb + 1.6]], 40), 'silver');
  leafRing(b, 'silver', 18, 14.1, yb + 13.6, 3, 3.4, 2.75, 0); for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2 + 0.17; [[0, 0], [0.7, 0.9], [-0.7, 0.9], [0, 1.6]].forEach(([dx, dy]) => b.put(sph(0.62, 8, 6), 'silver', Math.cos(a) * 14.6 - Math.sin(a) * dx, yb + 9.6 + dy, Math.sin(a) * 14.6 + Math.cos(a) * dx)); }
  b.put(tor(14.2, 0.4, 6, 44), 'silver', 0, yb + 13.4, 0, PI / 2); [-1, 1].forEach(s => { b.put(sph(0.8, 8, 6), 'silver', s * 14.4, yb + 10.8, 0); b.put(tor(2.4, 0.4, 6, 20), 'silver', s * 14.9, yb + 8.4, 0, 0, PI / 2, 0); }); };

/* Brands Hatch, 1986 Shell Oils British Grand Prix (Mansell): a heavy cut-crystal footed bowl, 38 cm, diamond-cut all over with a smooth front panel engraved with the Union flag, the car and "BRANDS HATCH 13TH JULY 1986 WINNER" */
S30L['gb-1926'] = (b, k) => {
  b.put(lathe([[0, 0], [11.6, 0], [11.8, 0.8], [11, 1.8], [4, 2.8], [2.6, 3.6], [0, 3.6]], 24), 'crystal'); b.put(lathe([[0, 3.4], [2.6, 3.4], [2.4, 6], [3.6, 7.6], [2.4, 9.2], [2.8, 11], [0, 11]], 14), 'crystal');
  const P = [[0, 10.6], [3, 10.6], [8, 12.4], [12.6, 16.8], [15, 23], [15.8, 29], [16, 34], [16.4, 35.4], [16.6, 38], [15.2, 38], [15, 35], [14.4, 29], [13.6, 23], [11, 17], [0, 13.6]];
  b.put(lathe(P, 18), 'cutcrystal'); b.put(tor(15.9, 0.45, 6, 36), 'crystal', 0, 38, 0, PI / 2);
  b.put(new THREE.LatheGeometry([[14.05, 21.6], [15, 25], [15.6, 29], [16.06, 34.4]].map(p => V2(p[0], p[1])), 12, PI / 2 - 0.55, 1.1), 'crystal'); lEngrave(b, ['BRITISH GRAND PRIX', 'BRANDS HATCH 13th JULY 1986', 'WINNER'], [[14.15, 21.8], [15.1, 25], [15.7, 29], [16.16, 34]], 1.05, 'rgba(255,255,255,.95)'); };

/* Pedralbes, Gran Premio de España 1951 (Fangio): a Spanish silver two-handled lidded urn with a pineapple finial, chased bands, scroll handles, on a four-tier ebonised wooden base; engraved "GRAN PREMIO DE ESPAÑA 1951 BARCELONA 28-X-1951" */
S30L['es-1946'] = (b, k) => {
  b.put(lathe([[0, 0], [9, 0], [9, 2.2], [7.8, 2.2], [7.8, 4.4], [6.6, 4.4], [6.6, 6.4], [5.4, 6.4], [5.4, 8.6], [0, 8.6]], 32), 'gloss');
  b.put(lathe([[0, 8.6], [4.6, 8.6], [4.6, 9.4], [3.4, 10.2], [1.8, 12.6], [1.7, 14.6], [2.6, 15.4], [2, 16.4], [0, 16.4]], 28), 'silver'); b.put(tor(4.5, 0.35, 6, 28), 'silver', 0, 9.2, 0, PI / 2);
  b.put(lathe([[0, 16.2], [2.6, 16.2], [5, 18.4], [7, 22.6], [7.8, 28], [7.8, 32], [8.2, 33.4], [0, 33.4]], 32), 'silver'); b.put(new THREE.CylinderGeometry(8.0, 7.85, 2.6, 32, 1, true), 'chrome', 0, 31.4, 0);
  b.put(lathe([[0, 33.4], [8, 33.4], [7.6, 34.4], [6.8, 35], [6.6, 36.4], [5, 38.2], [2.6, 39.6], [1.6, 40], [0, 40]], 32), 'silver'); b.put(tor(6.7, 0.3, 6, 28), 'chrome', 0, 35.6, 0, PI / 2);
  b.put(lathe([[0, 39.6], [1.2, 39.6], [1.8, 41], [1.9, 42.6], [1.2, 44.4], [0.4, 45.4], [0, 45.6]], 10), 'silver'); b.put(sph(0.5, 8, 6), 'silver', 0, 45.8, 0);
  [-1, 1].forEach(s => { b.put(tube([[s * 7.9, 32.4, 0], [s * 10.6, 33.6, 0], [s * 12, 31, 0], [s * 11.2, 27.4, 0], [s * 9, 24.8, 0], [s * 8.4, 22.6, 0], [s * 7.0, 21.6, 0]], 0.6, false, 30, 6), 'silver'); b.put(sph(0.9, 8, 6), 'silver', s * 12, 31.4, 0); });
  lEngrave(b, ['GRAN PREMIO DE ESPAÑA', '=1951=', 'BARCELONA 28-X-1951'], [[7.1, 21.8], [7.6, 25], [7.8, 28.6]], 1.4); };

/* Aintree, 1962 RAC British Grand Prix (Jim Clark): a slim gilt figure of winged Mercury with one arm raised, on a tall squared pedestal with a round blue enamel badge */
S30L['gb-1954'] = (b, k) => {
  b.put(box(10, 2.4, 10), 'gloss', 0, 1.2, 0); b.put(box(7.4, 1.2, 7.4), 'gold', 0, 3, 0); b.put(new THREE.CylinderGeometry(2.6 * Math.SQRT2, 3.1 * Math.SQRT2, 22, 4, 1), 'white', 0, 14.6, 0, 0, PI / 4, 0);
  b.put(box(6.6, 1.2, 6.6), 'gold', 0, 26.2, 0); b.put(box(4.6, 1, 4.6), 'gold', 0, 27.3, 0); b.put(cyl(1.7, 1.7, 0.4, 20), 'enamelblue', 0, 19.6, 2.95, PI / 2 + 0.023, 0, 0); b.put(tor(1.7, 0.18, 4, 20), 'gold', 0, 19.6, 3.1, 0.023, 0, 0); b.put(box(3.4, 1.6, 0.2), 'gold', 0, 13.6, 3.02, 0.023, 0, 0);
  const y = 27.8, g = 'gold'; b.put(tube([[-0.7, y, 0.2], [-0.8, y + 4.4, 0.6], [-0.6, y + 8.6, 0]], 0.75, false, 12, 6), g); b.put(tube([[0.8, y + 1.2, -1.6], [0.7, y + 5, -0.6], [0.6, y + 8.6, 0]], 0.75, false, 12, 6), g);
  b.put(lathe([[0, 0], [1.5, 0.3], [1.9, 2.6], [1.5, 5], [0.7, 5.6], [0, 5.6]], 12), g, 0, y + 8.2, 0, 0, 0, 0, 1, 1, 0.7); b.put(sph(1.15, 12, 10), g, 0, y + 15.2, 0);
  b.put(tube([[-1.4, y + 13, 0], [-2.4, y + 10.6, 0.8], [-2.2, y + 8.8, 1.4]], 0.45, false, 10, 5), g); b.put(tube([[1.4, y + 13, 0], [2.2, y + 16, 0.4], [2.6, y + 19.6, 0.2]], 0.45, false, 10, 5), g);
  b.put(cyl(0.18, 0.18, 7, 6), g, 2.7, y + 21, 0.2); b.put(ext(leaf(2, 3.2), 0.2, 0.05), g, 2.7, y + 24, 0.2, 0, 0, 0.9); b.put(ext(leaf(2, 3.2), 0.2, 0.05), g, 2.7, y + 24, 0.2, 0, 0, -0.9);
  [-1, 1].forEach(s => b.put(ext(leaf(1, 2), 0.15, 0.04), g, s * 0.9, y + 16.2, 0, 0, 0, -s * 1.1)); };

/* Zeltweg: the cup from the podium photo the player sent (John Watson, 1976 Grosser Preis von Österreich): a big silver two-handled cup, a tall tulip bowl, tall open scrolled handles
   that rise above the rim, a trumpet stem with a knop, on a dark wooden plinth with a silver plate */
S30L['at-1957'] = (b, k) => {
  b.put(box(17, 7, 17), '#2a1a12', 0, 3.5, 0); b.put(box(15.4, 1.2, 15.4), '#2a1a12', 0, 7.6, 0); b.put(box(9, 3.6, 0.2), 'silver', 0, 3.6, 8.55);
  b.put(lathe([[0, 8.2], [6.8, 8.2], [7, 9], [6, 9.8], [3.6, 11.2], [2.2, 13.6], [1.6, 17], [2.8, 18.4], [1.7, 19.6], [1.6, 21.6], [3.2, 22.8], [0, 22.8]], 30), 'silver');
  b.put(lathe([[0, 22.4], [3.2, 22.4], [6.6, 24.6], [9.6, 28.4], [11.2, 33], [11.8, 38], [11.6, 43], [11, 47], [10.6, 50], [11.2, 51.4], [10.7, 51.6], [0, 47]], 36), 'chrome');
  b.put(tor(11.1, 0.42, 6, 40), 'silver', 0, 51.4, 0, PI / 2); b.put(tor(10.2, 0.35, 6, 40), 'silver', 0, 26.6, 0, PI / 2);
  lEngrave(b, ['GROSSER PREIS', 'VON ÖSTERREICH'], [[11.2, 33], [11.8, 38], [11.65, 42.4]], 1.3);
  [-1, 1].forEach(s => { const P = [[s * 10.8, 30, 0], [s * 13.4, 33.4, 0], [s * 14, 40, 0], [s * 13.6, 47, 0], [s * 13.2, 53.4, 0], [s * 11.8, 56.4, 0], [s * 10.2, 55.4, 0], [s * 10.8, 53.2, 0], [s * 12, 54.2, 0]];
    b.put(tube(P, 0.75, false, 48, 6), 'silver'); b.put(tube([[s * 11.4, 36, 0], [s * 13.9, 38, 0]], 0.45, false, 6, 5), 'silver'); b.put(sph(1.1, 8, 6), 'silver', s * 10.9, 30.4, 0); }); };

/* Valencia, 2012 Grand Prix of Europe (Alonso): a polished flame of three swept blades on a tapering teardrop body, on a black drum with a silver band */
S30L['es-2008'] = (b, k) => {
  b.put(cyl(5.4, 5.6, 9, 36), 'gloss', 0, 4.5, 0); b.put(new THREE.CylinderGeometry(5.47, 5.5, 2.2, 36, 1, true), 'chrome', 0, 6.6, 0); b.put(cyl(4.8, 5.4, 0.6, 36), 'chrome', 0, 9.3, 0);
  b.put(lathe([[0, 9.4], [1.4, 9.4], [1.2, 12], [1.8, 15], [3.4, 20], [4.6, 25], [5, 28.4], [4.2, 30.6], [0, 31]], 28), 'chrome');
  const bl = (h, w, lean) => { const g = lFin([[0, 0], [0.4, h * 0.5], [0, h]], [[w, h * 0.18], [w * 1.1, h * 0.5], [w * 0.4, h * 0.85], [0, h]].slice(0), 0.4); return g; };
  b.put(lFin([[0, 26], [0, 46]], [[3.4, 28], [3, 36], [1.2, 43], [0, 46]], 0.5), 'chrome', 0, 0, 0, 0, PI / 2, 0); b.put(lFin([[0, 26], [0, 46]], [[3.4, 28], [3, 36], [1.2, 43], [0, 46]], 0.5), 'chrome', 0, 0, 0, 0, -PI / 2, 0);
  [-1, 1].forEach(s => b.put(lFin([[3.6, 26], [4.4, 34], [6.2, 40.6]], [[5, 27], [7.2, 33], [9.4, 40], [8.4, 42.4]], 0.5), 'chrome', 0, 0, 0, 0, s > 0 ? 0 : PI, -0.02)); };

/* Long Beach, 1977 United States Grand Prix West (Mario Andretti): a wide shallow silver dish on a slender faceted flared stem, on a black cube with a round silver medallion and the black four-point Long Beach star on each side */
S30L['us-1975'] = (b, k) => {
  b.put(box(14, 13, 14), 'gloss', 0, 6.5, 0); for (let i = 0; i < 4; i++) { const a = i * PI / 2, x = Math.sin(a) * 7.05, z = Math.cos(a) * 7.05; b.put(cyl(4.2, 4.2, 0.3, 28), 'silver', x, 6.5, z, PI / 2, a, 0, 1, 1, 1);
    const st = lFin([[0, 0], [0, 0]], [[0, 3.4], [0.9, 0.9], [3.4, 0], [0.9, -0.9], [0, -3.4], [-0.9, -0.9], [-3.4, 0], [-0.9, 0.9]], 0.2); b.put(st, 'black', x * 1.03, 6.5, z * 1.03, 0, a, 0); }
  b.put(cyl(5.4, 5.4, 0.6, 32), 'silver', 0, 13.3, 0);
  b.put(new THREE.CylinderGeometry(0.9, 3.4, 22, 6, 1), 'chrome', 0, 24.6, 0); b.put(cyl(1.6, 1, 1.6, 12), 'silver', 0, 36, 0);
  b.put(lathe([[0, 36.6], [3, 36.6], [9, 37.6], [15, 39.4], [18, 40.8], [18.4, 41.6], [17.8, 41.6], [14.8, 40.2], [9, 38.6], [0, 37.8]], 44), 'silver'); b.put(tor(18.1, 0.45, 6, 48), 'silver', 0, 41.4, 0, PI / 2); };

/* Caesars Palace, 1981 Caesars Palace Grand Prix (Alan Jones; Williams has it): a big gilded Roman centurion's helmet crowned with oak leaves, on a stepped black marble base with a gilt badge (described in the auction listing and Williams' own post; the helmet's own shape from the Roman galea) */
S30L['us-1981'] = (b, k) => {
  b.put(box(20, 3, 16), 'blackmarble', 0, 1.5, 0); b.put(box(17, 3, 13), 'blackmarble', 0, 4.5, 0); b.put(box(14, 3, 10.4), 'blackmarble', 0, 7.5, 0); b.put(box(5.4, 2.4, 0.3), 'gold', 0, 4.5, 6.6);
  const yb = 9.6, G = 'gold';
  b.put(lathe([[8.6, 0], [9.4, 3], [9.6, 7], [9, 11], [7.6, 14.6], [5.2, 17.4], [2.4, 18.8], [0, 19.1]], 32), G, 0, yb + 3, 0, 0, 0, 0, 1, 1, 1.15); /* the bowl of the galea */
  b.put(tor(9.0, 0.6, 6, 36), G, 0, yb + 9.4, 0, PI / 2, 0, 0, 1, 1.15, 1); /* brow ridge */
  b.put(new THREE.CylinderGeometry(9.2, 13, 5, 24, 1, true, PI * 0.62, PI * 0.76), G, 0, yb + 2.2, 0, 0, 0, 0, 1, 1, 1.15); /* the flared neck guard at the back */
  [-1, 1].forEach(s => b.put(ext(shp([[0, 0], [5.4, 0.2], [5.8, -5], [4, -9.6], [1.2, -8.6], [0, -3]]), 0.5, 0.15), G, s * 8.7, yb + 6.4, 3.4, 0, -s * 1.38, 0)); /* hinged cheek guards */
  b.put(box(9, 1.2, 0.8), G, 0, yb + 7.2, 10.3, -0.2, 0, 0);
  b.put(tube([[0, yb + 21.6, -9], [0, yb + 23.6, -3], [0, yb + 23.8, 3], [0, yb + 21.8, 9]], 1, false, 16, 6), G); const L = ext(leaf(3.2, 6.2), 0.3, 0.08);
  for (let i = 0; i < 15; i++) { const t = i / 14, z = -9.6 + t * 19.2, hy = yb + 21.6 + Math.sin(t * PI) * 2.4; [-1, 1].forEach(s => b.put(L, G, s * 0.9, hy, z, 0, s * PI / 2, s * (0.35 + 0.3 * Math.sin(i * 1.7)))); b.put(sph(0.8, 8, 6), G, 0, hy + 3, z, 0, 0, 0, 1, 1.3, 1); } };

/* Ain-Diab, Grand Prix International du Maroc 1957 (Behra; the 1958 world championship race followed on the same circuit): a bronze two-spoke steering wheel on a rough grey-green marble rock with a silver plaque "ROYAL AUTOMOBILE CLUB MAROCAIN / GRAND PRIX INTERNATIONAL DU MAROC / VAINQUEUR" */
S30L['ma-1957'] = (b, k) => {
  b.put(box(16, 9, 12), 'greenrock', 0, 4.5, 0); b.put(ico(8.2, 1), 'greenrock', 0, 11.2, 0, 0.4, 0.3, 0.2, 1, 0.62, 0.74); b.put(ico(5, 0), 'greenrock', 3, 13, -1, 0.9, 0.2, 0.5, 1, 0.8, 0.9);
  lPlate(b, ['ROYAL AUTOMOBILE CLUB MAROCAIN', 'GRAND PRIX INTERNATIONAL DU MAROC', 'VAINQUEUR'], 10, 3.8, 0, 4.6, 6.05);
  const y = 21, t = -0.95; b.put(tor(12.6, 1.05, 10, 48), '#6b5235', 0, y, 1.2, t, 0, 0); b.put(lathe([[0, 0], [3.2, 0], [3, 1.4], [1.8, 2.6], [0, 2.9]], 20), '#6b5235', 0, y, 1.2, t + PI / 2, 0, 0);
  [-1, 1].forEach(s => b.put(new THREE.CylinderGeometry(0.75, 1.1, 10, 8), '#6b5235', s * 7.6, y, 1.2, t, 0, PI / 2)); b.put(cyl(1.4, 2.4, 6, 12), '#6b5235', 0, y - 3.2, -0.6, t, 0, 0); };

/* the Belgian GP's royal cup, the "Coupe de S.M. Léopold III" (McLaren heritage photos; Zolder 1982 Watson, Nivelles 1974 Fittipaldi): an octagonal silver cup with flat panels,
   a crown over "COUPE DE S.M. LÉOPOLD III" on the front and winners' names round the sides, open square wire handles, a ribbed spool stem, on a black octagonal base with the ACB badge */
const leopold = (yr, base) => (b, k) => {
  if (base === 'wood') { b.put(box(19, 3, 19), 'wood', 0, 1.5, 0); b.put(cyl(8.6, 9.2, 6, 8), 'wood', 0, 6, 0, 0, PI / 8, 0); lPlate(b, [yr[3]], 8, 2, 0, 1.5, 9.55, 0, '#d9c27a', '#2a1c08'); } /* Nivelles: told apart by its plinth and plaque (NOTES.md s30l) */
  else { b.put(cyl(9.2, 9.6, 9, 8), 'gloss', 0, 4.5, 0, 0, PI / 8, 0); b.put(cyl(1.3, 1.3, 0.3, 16), 'silver', 0, 4.6, 8.95, PI / 2 + 0.04, 0, 0); }
  b.put(lathe([[0, 9], [6.4, 9], [6.4, 9.8], [4.4, 10.6], [3.6, 11.4], [4.4, 12.2], [3.4, 13], [4.2, 13.8], [3.2, 14.6], [3.8, 15.4], [2.8, 16.2], [0, 16.2]], 24), 'silver');
  b.put(lathe([[0, 16], [3, 16], [9.6, 21.8], [10, 22.2], [0, 22.2]], 8), 'silver', 0, 0, 0, 0, PI / 8, 0);
  b.put(new THREE.CylinderGeometry(10.2, 10, 9.8, 8, 1, true), 'silver', 0, 27.1, 0, 0, PI / 8, 0); b.put(cyl(10.6, 10.6, 0.8, 8), 'chrome', 0, 32.2, 0, 0, PI / 8, 0); b.put(cyl(9.6, 9.6, 0.6, 8), 'pewter', 0, 32.0, 0, 0, PI / 8, 0);
  const ap = 10.1 * Math.cos(PI / 8) + 0.06; lPlate(b, ['♛', 'COUPE DE S.M.', 'LÉOPOLD III'], 7.2, 7.4, 0, 27.4, ap, 0, null, 'rgba(50,52,60,.9)');
  [-1, 1].forEach(s => lPlate(b, yr.slice(0, 3), 7.2, 7.4, s * ap * Math.SQRT1_2, 27.4, ap * Math.SQRT1_2, 0, null, 'rgba(60,62,70,.8)', s * PI / 4)); /* two of the winners' panels (front-left / front-right faces are turned below) */
  [-1, 1].forEach(s => b.put(tube([[s * 10, 31, 0], [s * 13.6, 31.4, 0], [s * 13.8, 24, 0], [s * 10, 23.6, 0]], 0.42, false, 20, 6), 'silver')); };
S30L['be-1963'] = leopold(['1933 MASERATI NUVOLARI', '1939 MERCEDES LANG', '1982 WATSON']);
S30L['be-1971'] = leopold(['1934 BUGATTI DREYFUS', '1958 T. BROOKS', '1974 FITTIPALDI', 'NIVELLES-BAULERS 1974'], 'wood');

/* Charade, 1970 Grand Prix de France (Jochen Rindt), the lot "38 x 28 x 28 cm": a wide silver coupe with a beaded rim, two dolphin-headed scroll handles rising above it, a fluted bell foot, on a chamfered oak block with a silver plate */
S30L['fr-1958'] = (b, k) => {
  b.put(box(17, 7.6, 17), 'wood', 0, 3.8, 0); [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => b.put(box(2.6, 7.62, 2.6), 'wood', sx * 8.1, 3.8, sz * 8.1, 0, PI / 4, 0)); b.put(box(9.4, 4.2, 0.2), 'silver', 0, 3.8, 8.55);
  b.put(lathe([[0, 7.6], [6.2, 7.6], [6.4, 8.4], [5.4, 9.4], [3.6, 11.6], [2.2, 13], [2.6, 13.8], [1.8, 14.8], [2.4, 16], [0, 16]], 28), 'silver');
  for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; b.put(box(0.6, 3.6, 0.5), 'pewter', Math.cos(a) * 4.6, 10.3, Math.sin(a) * 4.6, 0, -a, Math.PI / 2 - 0.95 + PI / 2); }
  b.put(lathe([[0, 15.6], [3.4, 15.6], [9, 17.4], [14.2, 21.4], [16.4, 24.8], [16.6, 25.6], [16, 25.6], [13.8, 22], [8.6, 18.6], [0, 17.2]], 40), 'silver');
  for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2; b.put(sph(0.45, 6, 4), 'silver', Math.cos(a) * 16.25, 24.9, Math.sin(a) * 16.25); }
  [-1, 1].forEach(s => { b.put(tube([[s * 15.4, 22.6, 0], [s * 17.6, 25, 0], [s * 18.4, 29, 0], [s * 17.6, 32.6, 0], [s * 18.8, 34.8, 0]], 0.7, false, 28, 6), 'silver');
    b.put(sph(1.3, 10, 8), 'silver', s * 19.2, 35.4, 0, 0, 0, s * 0.5, 1.5, 0.9, 0.9); b.put(cone(0.6, 2, 6), 'silver', s * 20.9, 36, 0, 0, 0, -s * 1.2); b.put(ext(leaf(1.6, 2.6), 0.2, 0.05), 'silver', s * 18.6, 36.6, 0, 0, 0, s * 0.6); }); };

/* Fair Park Dallas, 1984 Dallas Grand Prix (Keke Rosberg): the tall cut-crystal piece he holds on the podium photo: a slim diamond-cut body, sloping shoulders, a narrow neck with a round top (the base is hidden by flowers in the photo, so a plain crystal foot) */
S30L['us-1984'] = (b, k) => {
  b.put(lathe([[0, 0], [6.4, 0], [6.6, 1], [5.4, 2.6], [0, 2.6]], 16), 'crystal');
  b.put(lathe([[0, 2.4], [4.6, 2.4], [5.4, 8], [6.2, 18], [6.8, 28], [6.6, 32], [5, 35.4], [2.6, 37.4], [1.6, 38.4], [0, 38.4]], 12), 'cutcrystal');
  b.put(lathe([[0, 38], [1.5, 38], [1.4, 42], [1.9, 43], [0, 43]], 12), 'crystal'); b.put(ico(2.3, 0), 'crystal', 0, 45, 0, 0.3, 0.2, 0, 1, 1.1, 1); };

/* no source found for these four (NOTES.md s30l lists what was tried), so each is a clearly period-correct design of its year and place, said so in its description */
/* Pescara 1957: a 1950s Italian silver coppa: a tall lidded cup on a slim stem with a ribbon-tied laurel band and a winged-wheel finial, on a dark marble base */
S30L['it-1924'] = (b, k) => {
  b.put(box(13, 4, 13), 'blackmarble', 0, 2, 0); b.put(box(10.6, 2.2, 10.6), 'blackmarble', 0, 5.1, 0);
  b.put(lathe([[0, 6.2], [5.2, 6.2], [5.4, 7], [3.6, 8.4], [1.4, 11], [1.1, 18], [1.8, 19], [1.2, 20], [1.6, 22], [0, 22]], 24), 'silver');
  b.put(lathe([[0, 21.6], [1.6, 21.6], [4.6, 24.6], [7.4, 30], [8.4, 36], [8.6, 40], [0, 40]], 32), 'silver'); b.put(tor(8.6, 0.38, 6, 32), 'chrome', 0, 40, 0, PI / 2);
  for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; b.put(ext(leaf(1.4, 3), 0.25, 0.05), 'gold', Math.cos(a) * 8.15, 33.4, Math.sin(a) * 8.15, 0, -a + PI / 2, PI / 2 + 0.2); }
  b.put(lathe([[0, 40], [8.4, 40], [7.6, 41.2], [5, 42.6], [2.2, 43.6], [1.2, 44.4], [0, 44.6]], 32), 'silver');
  b.put(tor(2.6, 0.5, 6, 24), 'silver', 0, 48, 0); for (let i = 0; i < 6; i++) b.put(box(0.3, 5, 0.3), 'silver', 0, 48, 0, 0, 0, i * PI / 6);
  [-1, 1].forEach(s => b.put(ext(shp([[0, 0], [5.2, 1.4], [6.4, 3.4], [4.6, 2.8], [5.4, 4.8], [3.4, 3.4], [0, 2.4]]), 0.3, 0.06), 'silver', s * 2.6, 47.2, 0, 0, s > 0 ? 0 : PI, 0)); };

/* Bugatti Le Mans 1967: a 1960s French silver-plated vase trophy: a tall plain amphora-shaped vase with no handles, a gilt rim and foot, on a two-tier white marble base */
S30L['fr-1965'] = (b, k) => {
  b.put(box(13, 3.6, 13), 'white', 0, 1.8, 0); b.put(box(10, 3, 10), 'white', 0, 5.1, 0);
  b.put(lathe([[0, 6.6], [4.6, 6.6], [4.6, 7.6], [3.2, 8.4], [2.2, 10], [3.2, 13], [6.4, 20], [8, 28], [7.6, 36], [5.2, 42], [3.6, 46], [3.4, 50], [4.6, 53], [4.2, 53.4], [3, 50.4], [0, 48]], 32), 'chrome');
  b.put(tor(4.5, 0.4, 6, 28), 'gold', 0, 53.1, 0, PI / 2); b.put(tor(4.6, 0.35, 6, 28), 'gold', 0, 7.4, 0, PI / 2); b.put(new THREE.CylinderGeometry(8.02, 7.8, 2.4, 32, 1, true), 'gold', 0, 29.4, 0); };

/* Sebring 1959: a 1950s American three-handled silver loving cup on a stepped walnut base with a silver plate */
S30L['us-1950'] = (b, k) => {
  b.put(box(16, 3, 16), 'wood', 0, 1.5, 0); b.put(box(13, 3, 13), 'wood', 0, 4.5, 0); b.put(box(10, 3, 10), 'wood', 0, 7.5, 0); b.put(box(7, 2.2, 0.2), 'silver', 0, 4.5, 6.55);
  b.put(lathe([[0, 9], [5.4, 9], [5.6, 9.8], [4.4, 10.6], [2.4, 12.6], [1.8, 15], [2.6, 16], [0, 16]], 28), 'silver');
  b.put(lathe([[0, 15.6], [2.6, 15.6], [6.6, 18.4], [9, 23], [9.8, 29], [10.2, 34], [10.8, 36], [10.3, 36.2], [0, 32]], 36), 'silver'); b.put(tor(10.6, 0.4, 6, 36), 'chrome', 0, 36, 0, PI / 2);
  for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2 + PI / 2, c = Math.cos(a), s = Math.sin(a); b.put(tube([[c * 10.4, 34, s * 10.4], [c * 14.2, 34.4, s * 14.2], [c * 14.8, 28, s * 14.8], [c * 12, 21.6, s * 12], [c * 8.6, 20.6, s * 8.6]], 0.7, false, 28, 6), 'silver'); } };

/* Bremgarten 1954 (period design): a 1950s Swiss bronze statuette of the Bern bear, the city's emblem, standing up holding the red shield with the white cross, on a dark stone block */
S30L['ch-1931'] = (b, k) => { const Bz = 'bronze';
  b.put(box(13, 5, 10), 'blackmarble', 0, 2.5, 0); b.put(box(11, 2, 8), 'blackmarble', 0, 6, 0); b.put(box(7, 2.4, 0.2), 'gold', 0, 2.6, 5.05);
  [-1, 1].forEach(s => { b.put(sph(2.2, 12, 8), Bz, s * 2.4, 9.4, 0.6, 0, 0, 0, 1, 1.5, 1.3); b.put(sph(1.5, 10, 6), Bz, s * 2.6, 7.6, 1.8, 0, 0, 0, 1.1, 0.6, 1.6); });
  b.put(sph(5, 16, 12), Bz, 0, 16, 0, 0, 0, 0, 1, 1.45, 0.85); b.put(sph(3.4, 14, 10), Bz, 0, 23.2, 0.4, 0, 0, 0, 1, 1, 0.9);
  b.put(sph(3.2, 14, 10), Bz, 0, 27.4, 0.6); b.put(sph(1.6, 10, 8), Bz, 0, 26.8, 3.2, 0, 0, 0, 1, 0.85, 1.2); b.put(sph(0.5, 6, 4), 'black', 0, 27.2, 4.9);
  [-1, 1].forEach(s => { b.put(sph(1.05, 8, 6), Bz, s * 2.3, 30, 0.2, 0, 0, 0, 1, 1, 0.6); b.put(sph(0.35, 6, 4), 'black', s * 1.2, 28.4, 3.2);
    b.put(tube([[s * 3.6, 22, 0.6], [s * 4.6, 19.6, 3.2], [s * 2.6, 17.6, 5.4]], 1.25, false, 12, 6), Bz); });
  b.put(ext(shp([[-3.4, 3], [3.4, 3], [3.4, -1], [0, -4.6], [-3.4, -1]]), 0.5, 0.15), '#c8102e', 0, 17.4, 5.6, -0.12, 0, 0); b.put(box(3.6, 1.1, 0.3), 'white', 0, 17.4, 6.0, -0.12, 0, 0); b.put(box(1.1, 3.6, 0.3), 'white', 0, 17.4, 6.0, -0.12, 0, 0); };

/* Reims (period design): a French silver-gilt Médicis (campana) vase of the 1950s-60s, the classic French trophy shape: a bell-shaped body with a gadrooned lower half, two low scroll handles, on a square black base */
S30L['fr-1926'] = (b, k) => {
  b.put(box(14, 4, 14), 'gloss', 0, 2, 0); b.put(box(10.4, 3, 10.4), 'gloss', 0, 5.5, 0); b.put(box(8, 2.6, 0.2), 'gold', 0, 2, 7.05);
  b.put(lathe([[0, 7], [5.6, 7], [5.6, 8], [4.4, 8.6], [2.4, 10.4], [1.8, 13], [2.8, 14], [0, 14]], 28), 'gold');
  b.put(lathe([[0, 13.8], [3, 13.8], [6.6, 15.6], [8, 19], [8.2, 22.6], [8.6, 23.4], [8.6, 24], [9, 28], [10.4, 33], [11.4, 35.6], [11, 35.8], [0, 33]], 36), 'gold'); b.put(tor(11.2, 0.45, 6, 36), 'gold', 0, 35.6, 0, PI / 2);
  for (let i = 0; i < 18; i++) { const a = i / 18 * PI * 2; b.put(sph(1.3, 8, 6), 'gold', Math.cos(a) * 7.0, 19.2, Math.sin(a) * 7.0, 0, -a, 0, 0.55, 2.6, 0.9); }
  b.put(tor(8.7, 0.4, 6, 36), 'gold', 0, 23.6, 0, PI / 2);
  [-1, 1].forEach(s => b.put(tube([[s * 8.4, 22.4, 0], [s * 10.6, 21, 0], [s * 11.8, 23.2, 0], [s * 10.6, 25.4, 0], [s * 9.2, 24.6, 0]], 0.55, false, 20, 6), 'gold')); };

/* Rouen-les-Essarts (period design): a French 1960s plaquette trophy: a big round silver medallion framed by a gilt laurel wreath, standing on a block of white marble */
S30L['fr-1950'] = (b, k) => {
  b.put(box(16, 3, 9), 'white', 0, 1.5, 0); b.put(box(13, 6, 7), 'white', 0, 6, 0); b.put(box(8, 2.4, 0.2), 'gold', 0, 6, 3.55);
  b.put(box(2.4, 6, 2.4), 'gold', 0, 12, 0); const yc = 26; b.put(cyl(11, 11, 1.2, 40), 'silver', 0, yc, 0, PI / 2, 0, 0); b.put(cyl(9, 9, 1.3, 40), 'chrome', 0, yc, 0, PI / 2, 0, 0);
  lPlate(b, ['GRAND PRIX', 'DE FRANCE', 'ROUEN'], 12, 9, 0, yc, 0.72, 0, null, 'rgba(60,62,70,.85)');
  const L = ext(leaf(1.5, 3), 0.4, 0.08); for (let i = 0; i < 30; i++) { const a = -PI / 2 + 0.25 + i / 29 * (PI * 2 - 0.5), r = 11.6; b.put(L, 'gold', Math.cos(a) * r, yc + Math.sin(a) * r, 0.2, 0, 0, a + (i % 2 ? 0.5 : -0.5)); }
  b.put(tor(11.4, 0.4, 6, 40), 'gold', 0, yc, 0.3); b.put(box(4, 1.6, 1.4), 'gold', 0, yc - 11.6, 0.3); };

/* Phoenix (period design): an American trophy of the early 1990s: a gold-finish globe in a chrome ring on a slender fluted column, on a stepped black base */
S30L['us-1989'] = (b, k) => {
  b.put(box(15, 3, 15), 'gloss', 0, 1.5, 0); b.put(box(12, 3, 12), 'gloss', 0, 4.5, 0); b.put(box(7, 2.2, 0.2), 'gold', 0, 4.5, 6.05);
  b.put(cyl(3.6, 4.2, 1.4, 24), 'chrome', 0, 6.7, 0); b.put(cyl(1.6, 2.2, 28, 12), 'chrome', 0, 21.4, 0); b.put(cyl(3, 1.8, 1.6, 24), 'chrome', 0, 36, 0);
  b.put(sph(6.2, 28, 18), 'gold', 0, 43.6, 0); b.put(tor(7.4, 0.4, 6, 40), 'chrome', 0, 43.6, 0, 0, 0, 0.4); b.put(tor(6.3, 0.18, 4, 32), 'chrome', 0, 43.6, 0, PI / 2);
  b.put(tor(6.3, 0.14, 4, 32), 'chrome', 0, 43.6, 0, 0, PI / 2, 0); b.put(tor(6.3, 0.14, 4, 32), 'chrome', 0, 43.6, 0, 0, PI / 4, 0); b.put(tor(6.3, 0.14, 4, 32), 'chrome', 0, 43.6, 0, 0, -PI / 4, 0); };

/* Montjuïc (period design): a Spanish silver "copa" of the early 1970s: a tall slim trumpet-shaped cup with a chased band, on a long knopped stem and a dark wooden base */
S30L['es-1933'] = (b, k) => { const y0 = plinth(b, 6.6, 3, 5, 'wood');
  b.put(lathe([[0, y0], [5.8, y0], [6, y0 + 0.8], [4, y0 + 1.6], [1.8, y0 + 4], [1.2, y0 + 10], [2.2, y0 + 11.2], [1.2, y0 + 12.4], [1, y0 + 20], [2, y0 + 21], [0, y0 + 21]], 24), 'silver');
  const yb = y0 + 20.6; b.put(lathe([[0, yb], [2, yb], [3.6, yb + 8], [5.2, yb + 16], [7.4, yb + 22], [9.2, yb + 25.4], [8.7, yb + 25.6], [0, yb + 20]], 32), 'silver'); b.put(tor(9, 0.38, 6, 32), 'chrome', 0, yb + 25.4, 0, PI / 2);
  b.put(new THREE.CylinderGeometry(4.0, 3.5, 3, 32, 1, true), 'chrome', 0, yb + 9.8, 0); b.put(tor(3.6, 0.3, 6, 28), 'silver', 0, yb + 8.4, 0, PI / 2); b.put(tor(4.1, 0.3, 6, 28), 'silver', 0, yb + 11.3, 0, PI / 2); };

/* Mont-Tremblant (period design): a North American lidded silver tankard of the 1960s, the classic trophy mug: a straight-sided body with bands, a scroll handle with a thumb-piece, a stepped lid, on a maple-coloured wooden base */
S30L['ca-1964'] = (b, k) => {
  b.put(box(16, 3.6, 16), 'wood', 0, 1.8, 0); b.put(box(13, 2.4, 13), 'wood', 0, 4.8, 0); b.put(box(7, 2.2, 0.2), 'silver', 0, 1.8, 8.05);
  b.put(lathe([[0, 6], [8.6, 6], [8.8, 6.8], [8, 7.6], [7.6, 8], [7.0, 26], [7.4, 26.6], [0, 26.6]], 36), 'silver'); b.put(tor(7.9, 0.4, 6, 36), 'chrome', 0, 9, 0, PI / 2); b.put(tor(7.2, 0.35, 6, 36), 'chrome', 0, 23.6, 0, PI / 2);
  b.put(lathe([[0, 26.6], [7.8, 26.6], [7.6, 27.6], [6, 28.6], [5.6, 30], [4, 31], [1.4, 31.6], [0, 32]], 36), 'silver'); b.put(sph(1.1, 10, 8), 'silver', 0, 32.4, 0);
  b.put(tube([[-6.9, 23.6, 0], [-11, 23, 0], [-12.6, 18, 0], [-11.4, 12.6, 0], [-9.4, 10.2, 0], [-7.6, 9.8, 0]], 0.95, false, 28, 6), 'silver'); b.put(box(2.4, 1.6, 2.4), 'silver', -8.8, 28.6, 0, 0, 0, 0.4); b.put(sph(0.9, 8, 6), 'silver', -9.6, 30, 0); };

/* Boavista (period design): a Portuguese silver "taça" of the late 1950s: a lidded round bowl with two flat pierced ear handles, on a tall turned dark wooden column */
S30L['pt-1950'] = (b, k) => {
  b.put(lathe([[0, 0], [8.4, 0], [8.4, 1.6], [7.2, 2.4], [6.6, 4], [4.4, 6], [3.6, 14], [4.2, 16], [5.6, 17], [5.6, 18.4], [0, 18.4]], 28), 'gloss'); b.put(box(5.4, 2.4, 0.2), 'silver', 0, 3.4, 7.05, -0.4, 0, 0);
  b.put(lathe([[0, 18.4], [4.6, 18.4], [4.2, 19.6], [2.6, 21], [2.6, 22.6], [0, 22.6]], 24), 'silver');
  b.put(lathe([[0, 22.4], [3, 22.4], [7.6, 24], [10.4, 27.6], [11, 31], [10.8, 32.4], [0, 32.4]], 36), 'silver'); b.put(tor(10.9, 0.4, 6, 36), 'chrome', 0, 32.4, 0, PI / 2);
  b.put(lathe([[0, 32.4], [10.6, 32.4], [9.4, 33.6], [6.4, 35.4], [3, 36.6], [1.6, 37.4], [0, 37.6]], 36), 'silver'); b.put(lathe([[0, 0], [1.4, 0], [1.6, 1.4], [0.8, 2.4], [1.2, 3.4], [0, 4.4]], 12), 'silver', 0, 37.4, 0);
  const ear = ext(shp([[0, -1.6], [3.6, -2.2], [6, -1], [6.4, 0.6], [5, 1.8], [1.6, 1.8], [0, 1.2]]), 0.5, 0.12); [-1, 1].forEach(s => { b.put(ear, 'silver', s * 10.4, 31.2, 0, PI / 2, 0, s > 0 ? 0 : PI); [2.2, 4.4].forEach(d => b.put(cyl(0.7, 0.7, 0.62, 10), 'gloss', s * (10.4 + d), 31.2, 0)); }); };

/* Tel Aviv (concept, a made-up track): a futuristic concept trophy in the Israeli flag's blue and white: a breaking wave of blue glass and chrome (the Mediterranean shore) rising from a white base
   with the flag's two blue stripes, and a glowing blue Star of David floating above the crest */
S30L['il-2026'] = (b, k) => {
  const rb = (w, d, h, r, y, m) => { const s = new THREE.Shape(); s.moveTo(-w / 2 + r, -d / 2); s.lineTo(w / 2 - r, -d / 2); s.absarc(w / 2 - r, -d / 2 + r, r, -PI / 2, 0); s.lineTo(w / 2, d / 2 - r); s.absarc(w / 2 - r, d / 2 - r, r, 0, PI / 2); s.lineTo(-w / 2 + r, d / 2); s.absarc(-w / 2 + r, d / 2 - r, r, PI / 2, PI); s.lineTo(-w / 2, -d / 2 + r); s.absarc(-w / 2 + r, -d / 2 + r, r, PI, PI * 1.5);
    b.put(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 6 }).rotateX(-PI / 2), m, 0, y, 0); };
  rb(18, 12, 1.6, 4, 0, 'white'); rb(18.1, 12.1, 1.1, 4, 1.6, '#0038b8'); rb(18, 12, 2.4, 4, 2.7, 'white'); rb(18.1, 12.1, 1.1, 4, 5.1, '#0038b8'); rb(18, 12, 1.6, 4, 6.2, 'white');
  b.put(cyl(3.6, 4.4, 1.2, 28), 'chrome', -1.6, 8.4, 0);
  const wave = lFin([[0, 9.6], [1.6, 20], [0.6, 30], [2.6, 38]], [[6.4, 9.6], [7.6, 18], [8.4, 28], [9.4, 36], [8, 44], [4.4, 47.6], [0.8, 46], [2.6, 44.4], [4.8, 43]], 3.4);
  b.put(wave, 'cobaltglass', -3.2, 0, 0); b.put(lFin([[0, 9.6], [0.4, 22]], [[2.4, 9.6], [3.4, 16], [4.6, 26], [7.4, 34], [6.2, 35.2], [2.6, 28]], 3.8), 'chrome', -3.6, 0, 0);
  const tri = (a0) => { const P = [0, 1, 2].map(j => [Math.cos(a0 + j * 2 * PI / 3) * 4.2, Math.sin(a0 + j * 2 * PI / 3) * 4.2]); for (let j = 0; j < 3; j++) { const A = P[j], B2 = P[(j + 1) % 3]; b.put(tube([[A[0], 55 + A[1], 0], [B2[0], 55 + B2[1], 0]], 0.42, false, 2, 6), 'blueglow', 1.4, 0, 0); } };
  tri(PI / 2); tri(-PI / 2); b.put(cyl(0.18, 0.18, 3.4, 6), 'chrome', 1.4, 49.6, 0); };

/* Korea (Yeongam), 2010 Korean Grand Prix (Alonso): a tall polished silver beaker narrowing to a gold waist band, a gold rim, two tall wooden stave handles held off the body on silver rods, a black ring and a flared silver foot */
S30L['kr-2010'] = (b, k) => {
  b.put(lathe([[0, 0], [8.4, 0], [8.4, 1.2], [6.6, 4], [4.6, 9], [3.6, 11], [0, 11]], 32), 'chrome'); b.put(cyl(4.2, 4.6, 2.2, 32), 'gloss', 0, 11.6, 0); b.put(cyl(3.6, 3.6, 2.4, 24), 'gold', 0, 13.8, 0);
  b.put(lathe([[0, 15], [3.8, 15], [4.6, 17], [5.2, 21], [6.4, 30], [7.8, 40], [9, 49], [9.4, 51], [0, 51]], 36), 'chrome'); b.put(new THREE.CylinderGeometry(5.3, 4.65, 4, 36, 1, true), 'gold', 0, 19, 0);
  b.put(new THREE.CylinderGeometry(9.5, 9.05, 3, 36, 1, true), 'gold', 0, 49.4, 0); b.put(cyl(1.7, 1.7, 0.3, 16), 'crimson', 0, 44, 8.5, PI / 2 - 0.12, 0, 0); b.put(tor(1.7, 0.2, 4, 18), 'gold', 0, 44, 8.6, -0.12, 0, 0);
  [-1, 1].forEach(s => { b.put(box(1.8, 32, 1.1), 'wood', s * 12.6, 38, 0); b.put(sph(0.9, 8, 6), 'wood', s * 12.6, 54, 0, 0, 0, 0, 1, 0.6, 0.6); b.put(sph(0.9, 8, 6), 'wood', s * 12.6, 22, 0, 0, 0, 0, 1, 0.6, 0.6);
    [46, 30].forEach(y => b.put(cyl(0.35, 0.35, 5, 8), 'chrome', s * 10.1, y, 0, 0, 0, PI / 2)); }); };

/* Donington, 1993 Sega European Grand Prix (Senna's famous wet win; McLaren keeps it): the bronze statue of Sonic the Hedgehog holding a cup up high, on a block with the big SEGA letters */
S30L['gb-1931'] = (b, k) => { const Bz = 'bronze';
  b.put(box(16, 14, 11), Bz, 0, 7, 0); b.put(box(17, 1.2, 12), Bz, 0, 0.6, 0); lPlate(b, ['SEGA'], 15, 7, 0, 7.4, 5.55, 0, null, '#1f3fae');
  [-1, 1].forEach(s => { b.put(sph(1.9, 12, 8), Bz, s * 2.4, 15.6, 1.8, 0, 0, 0, 1, 0.7, 1.9); b.put(cyl(0.7, 0.8, 4, 8), Bz, s * 1.9, 17.8, 0); });
  b.put(sph(3.6, 14, 10), Bz, 0, 23.4, 0, 0, 0, 0, 1, 1.15, 0.95); b.put(sph(5.6, 16, 12), Bz, 0, 31.2, 0);
  for (let i = 0; i < 6; i++) { const a = -0.9 + i * 0.36; b.put(cone(1.9, 7.6, 8), Bz, 0, 31.6 + Math.sin(a) * 4.6, -4.2 - Math.cos(a) * 0.6, -PI / 2 - 0.25 + a * 0.6, 0, 0); }
  [-1, 1].forEach(s => { b.put(sph(2, 12, 8), 'white', s * 2.1, 32.4, 4.6, 0, 0, 0, 0.8, 1.3, 0.4); b.put(sph(0.7, 8, 6), 'black', s * 1.8, 32.4, 5.3); b.put(cone(1.5, 4, 8), Bz, s * 3.6, 37, -0.6, 0, 0, -s * 0.3); });
  b.put(sph(1.3, 10, 8), Bz, 0, 29.6, 5.6); b.put(sph(0.6, 8, 6), 'black', 0, 30.2, 6.8);
  b.put(tube([[3.2, 25.4, 0], [5.4, 30, 0.6], [6.4, 35.4, 0.6]], 0.9, false, 10, 6), Bz); b.put(sph(1.3, 8, 6), 'white', 6.5, 36.2, 0.6);
  b.put(lathe([[0, 0], [1.6, 0], [1.2, 1], [0.8, 2.4], [2.2, 3.6], [2.8, 5.6], [0, 5.6]], 16), Bz, 6.5, 37.4, 0.6); [-1, 1].forEach(s => b.put(tor(1, 0.25, 4, 12, PI), Bz, 6.5 + s * 2.6, 41.2, 0.6, 0, 0, s > 0 ? -PI / 2 : PI / 2));
  b.put(tube([[-3.2, 25.4, 0], [-5, 22.6, 1.2], [-4.6, 20, 2.4]], 0.9, false, 10, 6), Bz); b.put(sph(1.3, 8, 6), 'white', -4.6, 19.4, 2.6); };

/* Fuji, 2008 Fuji Television Japanese Grand Prix (Alonso): a deep red lacquer bowl on a cage of slim silver rods round a silver ball, on a wide red lacquer dish with a silver rim */
S30L['jp-1965'] = (b, k) => {
  b.put(lathe([[0, 0], [11.6, 0], [12, 0.8], [11.2, 4.6], [9.4, 6.8], [5.4, 7.6], [0, 7.8]], 40), 'lacquer'); b.put(tor(11.8, 0.4, 6, 44), 'chrome', 0, 0.8, 0, PI / 2); b.put(tor(9.6, 0.3, 6, 40), 'chrome', 0, 6.6, 0, PI / 2);
  b.put(new THREE.CylinderGeometry(11.0, 11.62, 2.2, 40, 1, true, -0.5, 1), 'black', 0, 2.6, 0); b.put(cyl(3.2, 4, 1.2, 24), 'chrome', 0, 8.2, 0);
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; b.put(cyl(0.45, 0.45, 18, 8), 'chrome', Math.cos(a) * 2.8, 17.6, Math.sin(a) * 2.8); } b.put(sph(2.4, 16, 12), 'chrome', 0, 17, 0);
  b.put(cyl(3.6, 3, 1.2, 24), 'chrome', 0, 27, 0);
  b.put(lathe([[0, 27.4], [3.4, 27.4], [6.8, 28.6], [9.4, 31.4], [10.8, 35.6], [11.4, 40.2], [10.9, 40.4], [0, 36]], 36), 'lacquer'); b.put(tor(11.2, 0.4, 6, 40), 'chrome', 0, 40.2, 0, PI / 2);
  b.put(cyl(1.3, 1.3, 0.3, 16), 'white', 0, 35, 10.7, PI / 2 - 0.36, 0, 0); };

/* Jerez, 1986 Gran Premio Tío Pepe de España (Senna): the silver Tío Pepe sherry-bottle figure with its cordobés hat, short jacket and Spanish guitar, on a black two-tier plinth */
S30L['es-1985'] = (b, k) => {
  b.put(box(13, 3, 10), 'gloss', 0, 1.5, 0); b.put(box(10.4, 3.2, 8), 'gloss', 0, 4.6, 0); b.put(box(5.6, 1.8, 0.2), 'silver', 0, 4.6, 4.05);
  b.put(lathe([[0, 6.2], [4.4, 6.2], [4.6, 7], [4.5, 28], [4.2, 30.6], [3, 33], [1.6, 35], [1.4, 41], [1.6, 41.6], [0, 41.6]], 28), 'chrome');
  b.put(lathe([[0, 0], [4.8, 0], [4.9, 0.4], [0, 0.5]], 24), 'silver', 0, 42.2, 0, 0.18, 0, 0.1); b.put(cyl(1.8, 2, 2.6, 20), 'silver', 0, 43.6, 0, 0.18, 0, 0.1); b.put(cyl(2.02, 2.02, 0.5, 20), 'gloss', 0, 42.9, 0, 0.18, 0, 0.1);
  b.put(new THREE.CylinderGeometry(4.75, 4.85, 12, 28, 1, true, -PI * 0.7, PI * 1.4), 'pewter', 0, 23, 0); b.put(sph(0.5, 6, 4), 'gold', 0, 21, 4.8); b.put(sph(0.5, 6, 4), 'gold', 0, 18, 4.8);
  b.put(tube([[4.4, 27.4, 0], [7, 26, 0.8], [7.6, 22, 1.6], [5.6, 19.2, 2.6]], 0.8, false, 12, 6), 'silver'); b.put(tube([[-4.4, 27.4, 0], [-7.4, 28.6, 0.4], [-9.2, 31.6, 0.6]], 0.8, false, 12, 6), 'silver');
  b.put(sph(1.8, 12, 8), 'silver', 6.4, 13, 3.4, 0, 0, 0.3, 1.1, 1.3, 0.45); b.put(sph(1.4, 10, 8), 'silver', 6.8, 16.2, 3.4, 0, 0, 0.3, 1, 1.2, 0.45); b.put(box(0.7, 10, 0.4), 'silver', 7.8, 21.6, 3.4, 0, 0, 0.3); b.put(box(1.1, 1.8, 0.5), 'silver', 9.2, 26.6, 3.4, 0, 0, 0.3); };

/* Mosport, 1967 Grand Prix of Canada (Brabham; Canada's centennial year): an upright polished chrome hoop on two slim legs framing a six-pointed star of red, pink, green and violet glass triangles, on a block base */
S30L['ca-1961'] = (b, k) => {
  b.put(box(18, 7, 8), 'gloss', 0, 3.5, 0); b.put(box(12, 4.6, 0.2), 'white', 0, 3.8, 4.05); b.put(box(8, 3, 0.22), '#3a3d44', 0, 3.8, 4.1);
  const yc = 26, R = 13.4; b.put(tor(R, 0.6, 8, 48), 'chrome', 0, yc, 0); [-1, 1].forEach(s => b.put(tube([[s * 6.4, 7, 0], [s * 8.4, 13, 0], [s * 9.6, 16.4, 0]], 0.5, false, 10, 6), 'chrome'));
  const tri = (a0, m) => { const P = [0, 1, 2].map(j => [Math.cos(a0 + j * 2 * PI / 3) * 10.6, Math.sin(a0 + j * 2 * PI / 3) * 10.6]); b.put(ext(shp(P), 0.4, 0.05), m, 0, yc, 0); };
  tri(PI / 2, 'glassR'); tri(-PI / 2, 'glassG'); b.put(ext(shp([0, 1, 2, 3, 4, 5].map(j => [Math.cos(j * PI / 3) * 6.1, Math.sin(j * PI / 3) * 6.1])), 0.5, 0.05), 'glassV', 0, yc, 0);
  for (let j = 0; j < 6; j++) { const a = j * PI / 3 + PI / 6; b.put(ext(shp([[0, 0], [Math.cos(a - 0.52) * 6.1, Math.sin(a - 0.52) * 6.1], [Math.cos(a + 0.52) * 6.1, Math.sin(a + 0.52) * 6.1]].map(([x, y]) => [x, y])), 0.55, 0.04), j % 2 ? 'glassP' : 'glassV', 0, yc, 0.05); }
  const S = [PI / 2, -PI / 2].flatMap(a0 => [0, 1, 2].map(j => [Math.cos(a0 + j * 2 * PI / 3) * 10.6, Math.sin(a0 + j * 2 * PI / 3) * 10.6]));
  [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3]].forEach(([i, j]) => b.put(tube([[S[i][0], yc + S[i][1], 0.4], [S[j][0], yc + S[j][1], 0.4]], 0.18, false, 2, 4), 'chrome')); };

/* period designs reworked so no two trophies in the game share a silhouette (steer 7:40 PM): */
/* Pescara 1957 (period design): an Italian "targa", the plaque prize of Italian road races: an embossed silver panel with the car and the Adriatic coast in a gilt frame, on an easel stand */
S30L['it-1924'] = (b, k) => {
  b.put(box(18, 2.4, 9), 'blackmarble', 0, 1.2, 0); b.put(box(1.2, 30, 1.2), 'gold', 0, 15, -3.4, -0.25, 0, 0);
  const yc = 21; b.put(box(22, 28, 1.2), 'gold', 0, yc, 0.6, -0.16, 0, 0); b.put(box(19, 25, 1.3), 'silver', 0, yc, 0.7, -0.16, 0, 0);
  lPlate(b, ['GRAN PREMIO', 'DI PESCARA', '1957'], 15, 8, 0, yc + 6.4, 2.4, -0.16, null, 'rgba(60,60,66,.85)');
  b.put(box(13, 1.2, 0.6), 'chrome', 0, yc - 4.4, 1.9, -0.16, 0, 0); b.put(box(8, 1.8, 0.6), 'chrome', -0.6, yc - 3.2, 2.0, -0.16, 0, 0); [-4.2, 3.8].forEach(x => b.put(cyl(1.4, 1.4, 0.8, 14), 'pewter', x, yc - 5.4, 2.2, PI / 2 - 0.16, 0, 0));
  for (let i = 0; i < 5; i++) b.put(box(17, 0.35, 0.5), 'pewter', 0, yc - 8 - i * 0.9, 1.9 + i * 0.15, -0.16, 0, Math.sin(i) * 0.02); };
/* Montjuïc (period design): a Spanish silver "centro de mesa" of the 1970s: two shallow dishes stacked on one baluster stem (an epergne), on a dark wooden base */
S30L['es-1933'] = (b, k) => { const y0 = plinth(b, 7, 2.6, 4.4, 'wood');
  b.put(lathe([[0, y0], [6, y0], [6.2, y0 + 0.8], [3.8, y0 + 1.6], [1.6, y0 + 4], [1.3, y0 + 10], [2.4, y0 + 11.4], [1.3, y0 + 12.8], [1.2, y0 + 30], [2, y0 + 31], [0, y0 + 31]], 24), 'silver');
  const dish = (r, y) => { b.put(lathe([[0, y], [2, y], [r * 0.6, y + 1.4], [r * 0.92, y + 3.4], [r, y + 4.4], [r * 0.95, y + 4.5], [r * 0.86, y + 3.4], [r * 0.55, y + 1.8], [0, y + 1.6]], 40), 'silver'); b.put(tor(r * 0.98, 0.35, 6, 44), 'chrome', 0, y + 4.4, 0, PI / 2); };
  dish(15, y0 + 13); dish(9.4, y0 + 30.4); b.put(sph(1.4, 12, 8), 'silver', 0, y0 + 36.6, 0); };
/* Phoenix (period design): an early-1990s gilt sunburst, the rayed sun of the Arizona flag, on a slim chrome stem and a stepped black base */
S30L['us-1989'] = (b, k) => {
  b.put(box(15, 3, 15), 'gloss', 0, 1.5, 0); b.put(box(12, 3, 12), 'gloss', 0, 4.5, 0); b.put(box(7, 2.2, 0.2), 'gold', 0, 4.5, 6.05);
  b.put(cyl(3.6, 4.2, 1.4, 24), 'chrome', 0, 6.7, 0); b.put(cyl(1, 1.6, 22, 12), 'chrome', 0, 18.4, 0);
  const yc = 38; b.put(cyl(5, 5, 1.6, 32), 'gold', 0, yc, 0, PI / 2, 0, 0); b.put(cyl(3.2, 3.2, 1.8, 28), 'copper', 0, yc, 0, PI / 2, 0, 0);
  const ray = ext(shp([[-1.3, 0], [1.3, 0], [0, 10]]), 0.6, 0.1); for (let i = 0; i < 13; i++) { const a = PI / 2 + (i - 6) * PI / 12; b.put(ray, 'gold', Math.cos(a) * 5.4, yc + Math.sin(a) * 5.4, 0, 0, 0, a - PI / 2); }
  for (let i = 0; i < 12; i++) { const a = PI / 2 + (i - 5.5) * PI / 12; b.put(ext(shp([[-0.7, 0], [0.7, 0], [0, 5.6]]), 0.5, 0.08), '#e8a020', Math.cos(a) * 5.2, yc + Math.sin(a) * 5.2, -0.2, 0, 0, a - PI / 2); } };
/* Sebring (period design): a 1950s American car trophy: a silver-plated cast front-engined racing car on a stepped walnut block with a silver plate */
S30L['us-1950'] = (b, k) => {
  b.put(box(22, 4, 12), 'wood', 0, 2, 0); b.put(box(19, 4, 9.6), 'wood', 0, 6, 0); b.put(box(9, 2.4, 0.2), 'silver', 0, 2.2, 6.05);
  const y = 8, S = 'chrome'; b.put(lathe([[0, 0], [1.6, 0.2], [2.6, 2], [3, 5], [2.9, 9], [2.6, 13], [2.2, 15.4], [1.4, 16.4], [0, 16.6]], 16), S, -8.4, y + 3.4, 0, 0, 0, -PI / 2, 1, 1, 0.82);
  b.put(sph(1.6, 12, 8), 'gloss', 0.4, y + 5.6, 0, 0, 0, 0, 1, 0.8, 1); b.put(box(2, 3.6, 0.3), S, 4.4, y + 6.6, 0, 0, 0, -0.3);
  [[-5.6, 1], [-5.6, -1], [5.2, 1], [5.2, -1]].forEach(([x, s]) => { b.put(cyl(2.3, 2.3, 1.8, 18), 'gloss', x, y + 2.3, s * 3.8, PI / 2, 0, 0); b.put(cyl(1.4, 1.4, 1.9, 14), 'silver', x, y + 2.3, s * 3.8, PI / 2, 0, 0); });
  b.put(cyl(0.3, 0.3, 7.4, 6), S, -5.6, y + 2.3, 0, PI / 2, 0, 0); b.put(cyl(0.3, 0.3, 7.4, 6), S, 5.2, y + 2.3, 0, PI / 2, 0, 0); };
/* Boavista (period design): a 1950s Portuguese silver Galo de Barcelos, the rooster of northern Portugal, on a black column plinth */
S30L['pt-1950'] = (b, k) => {
  b.put(lathe([[0, 0], [7.6, 0], [7.6, 1.4], [6.4, 2.2], [5.6, 4], [4.4, 6], [4, 14], [4.8, 15.6], [5.6, 16.4], [5.6, 17.6], [0, 17.6]], 28), 'gloss'); b.put(box(5, 2.2, 0.2), 'silver', 0, 3.4, 6.35, -0.4, 0, 0);
  const y = 17.6, S = 'silver'; [-1, 1].forEach(s => { b.put(cyl(0.45, 0.4, 5, 8), 'gold', s * 1.2, y + 2.5, 0); b.put(box(2.4, 0.4, 1.4), 'gold', s * 1.2, y + 0.2, 0.6); });
  b.put(sph(5, 16, 12), S, 0, y + 9.6, 0, 0, 0, -0.25, 1.35, 1, 0.8); b.put(sph(2.6, 12, 10), S, 4.8, y + 15.2, 0, 0, 0, 0, 1, 1.15, 0.85);
  b.put(cone(0.9, 2.4, 8), 'gold', 7.6, y + 15.2, 0, 0, 0, -PI / 2); for (let i = 0; i < 4; i++) b.put(sph(0.9, 8, 6), '#c8102e', 3.8 + i * 0.9, y + 17.6 + Math.sin(i) * 0.4, 0, 0, 0, 0, 1, 1.4, 0.4); b.put(sph(0.9, 8, 6), '#c8102e', 6.2, y + 13, 0, 0, 0, 0, 0.6, 1.4, 0.4);
  const tf = ext(leaf(3.2, 13), 0.4, 0.1); for (let i = 0; i < 5; i++) b.put(tf, i % 2 ? 'gold' : S, -4.6, y + 9, -1.4 + i * 0.7, 0, 0, 0.6 + i * 0.22);
  for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; b.put(sph(0.7, 6, 4), i % 3 ? 'gold' : '#c8102e', Math.cos(a) * 3.6 + 0.4, y + 9 + Math.sin(a) * 2.6, 3.9); } };

/* TI Aida (period design, no source found): a mid-1990s modern trophy: a polished chrome crescent arc holding a blue glass sphere, on a black base */
S30L['jp-1990'] = (b, k) => {
  b.put(cyl(7.6, 8, 3, 6), 'gloss', 0, 1.5, 0, 0, PI / 6, 0); b.put(cyl(6.2, 6.6, 2, 6), 'gloss', 0, 4, 0, 0, PI / 6, 0); b.put(box(5.6, 1.6, 0.2), 'chrome', 0, 1.6, 6.82);
  const arc = []; for (let i = 0; i <= 24; i++) { const a = -PI * 0.42 + i / 24 * PI * 1.3; arc.push([Math.cos(a) * 11 - 2, 22 + Math.sin(a) * 15, 0]); }
  b.put(tube([[0, 5, 0], [0.4, 8, 0], arc[0]], 1.1, false, 8, 8), 'chrome'); b.put(tube(arc, 1.1, false, 48, 8).scale(1, 1, 1), 'chrome', 0, 0, 0, 0, 0, 0, 1, 1, 1.6);
  b.put(sph(6, 24, 16), 'cobaltglass', -1.6, 24, 0); b.put(tor(6.3, 0.18, 4, 32), 'chrome', -1.6, 24, 0, PI / 2 - 0.4, 0, 0); };

/* Anderstorp (period design, no source found; the only real object found is a 1973 competitors' plaque by Westins of Stockholm): Swedish art glass of the 1970s, a thick clear slab
   with a rounded top and a blue and yellow core, etched with the race, on a birch base */
S30L['se-1968'] = (b, k) => {
  b.put(box(18, 3.4, 9), '#d8c39a', 0, 1.7, 0); b.put(box(16, 0.6, 7.6), '#22317a', 0, 3.7, 0);
  const s = new THREE.Shape(); s.moveTo(-6.4, 0); s.lineTo(6.4, 0); s.lineTo(6.6, 26); s.absarc(0, 26, 6.6, 0, PI, false); s.lineTo(-6.4, 0);
  b.put(new THREE.ExtrudeGeometry(s, { depth: 4.4, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 0.8, bevelSegments: 2, curveSegments: 16 }).translate(0, 0, -2.2), 'crystal', 0, 4, 0);
  b.put(ext(shp([[-1.6, 0], [1.6, 0], [1.2, 24], [0, 30], [-1.2, 24]]), 1.4, 0.3), '#2a56c8', 0, 6, 0); b.put(ext(shp([[-0.7, 0], [0.7, 0], [0.5, 20], [0, 25], [-0.5, 20]]), 1.8, 0.2), '#f2c200', 0, 7, 0);
  lPlate(b, ['SVERIGES', 'GRAND PRIX', 'ANDERSTORP'], 11, 6.6, 0, 22, 3.15, 0, null, 'rgba(255,255,255,.9)'); };

/* Dijon-Prenois (period design, no source found; the one podium photo shows only the winner's laurel wreath): a French blue porcelain lidded urn with gilt mounts in the Sèvres manner,
   ringed by a green laurel wreath like the one the winner wore, on a gilt square foot */
S30L['fr-1972'] = (b, k) => {
  b.put(box(11, 2.4, 11), 'gold', 0, 1.2, 0); b.put(box(8.6, 1.4, 8.6), 'gloss', 0, 3.1, 0);
  b.put(lathe([[0, 3.8], [4, 3.8], [4.2, 4.6], [2.6, 5.6], [1.8, 7.4], [2.6, 8.4], [0, 8.4]], 24), 'gold');
  b.put(lathe([[0, 8.2], [2.6, 8.2], [5.8, 10], [8.4, 14], [9.4, 19], [9, 24], [7.2, 28], [4.6, 30.4], [3.4, 31], [0, 31]], 32), 'enamelblue');
  b.put(tor(9.35, 0.35, 6, 36), 'gold', 0, 19.4, 0, PI / 2); b.put(tor(3.5, 0.35, 6, 24), 'gold', 0, 30.9, 0, PI / 2);
  b.put(lathe([[0, 31], [3.6, 31], [3.4, 32.4], [2.4, 34.6], [1.2, 36], [0.5, 38.8], [0, 40]], 20), 'enamelblue'); b.put(sph(0.9, 10, 8), 'gold', 0, 40, 0);
  [-1, 1].forEach(s => b.put(tube([[s * 7.6, 27.4, 0], [s * 10.6, 28.2, 0], [s * 11.2, 25, 0], [s * 9.2, 22.4, 0]], 0.55, false, 16, 6), 'gold'));
  const L = ext(leaf(1.4, 3.2), 0.3, 0.06); for (let i = 0; i < 30; i++) { const a = i / 30 * PI * 2; b.put(L, 'green', Math.cos(a) * 9.8, 15.2, Math.sin(a) * 9.8, 0, -a + PI / 2, PI / 2 + (i % 2 ? 0.5 : -0.5)); } b.put(tor(9.7, 0.28, 4, 40), '#1d5e2c', 0, 15.2, 0, PI / 2); };

Object.keys(S30L).forEach(id => { T[id] = S30L[id]; });
/* S30L-END */
/* ---------- s28f: the FIA championship trophies (season-end titles; research in TROPHY_INFO.wdc / .wcc) ---------- */
/* the trumpet-vase body shared by every championship trophy: narrow at the collar, flaring up to the rim (photos of the 1995 Fox Silver trophy) */
const WY0 = 0.19, WY1 = 0.86, WR0 = 0.042, WR1 = 0.19;
const wR = y => { const t = Math.max(0, Math.min(1, (y - WY0) / (WY1 - WY0))); return WR0 + (WR1 - WR0) * Math.pow(t, 1.85); };
function wVase(b, body, trim, dark) {
  /* domed silver foot, engraved band, laurel crown, checkered collar */
  b.put(lathe([[0, 0], [0.15, 0], [0.153, 0.012], [0.146, 0.022], [0.125, 0.045], [0.095, 0.07], [0.078, 0.086], [0, 0.086]], 40), body === 'wccbody' ? 'silver' : body);
  b.put(tor(0.149, 0.004, 6, 48), trim, 0, 0.013, 0, Math.PI / 2);
  if (dark) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; b.put(ext(leaf(0.05, 0.085), 0.008, 0.002), trim, Math.cos(a) * 0.062, 0.078, Math.sin(a) * 0.062, -0.42, Math.PI / 2 - a, 0, 1.12, 1.08, 1); b.put(ext(leaf(0.04, 0.07), 0.01, 0.002), dark, Math.cos(a) * 0.066, 0.083, Math.sin(a) * 0.066, -0.42, Math.PI / 2 - a, 0); }
  b.put(cyl(0.05, 0.052, 0.034, 32), trim === 'gold' ? 'chkgold' : trim, 0, 0.162, 0);
  b.put(tor(0.052, 0.005, 6, 32), trim, 0, 0.145, 0, Math.PI / 2); b.put(tor(0.05, 0.005, 6, 32), trim, 0, 0.18, 0, Math.PI / 2);
  /* the vase */
  const P = []; for (let i = 0; i <= 26; i++) { const y = WY0 + (WY1 - WY0) * i / 26; P.push([wR(y), y]); }
  P.push([WR1 + 0.012, WY1 + 0.025], [WR1 + 0.022, WY1 + 0.045], [WR1 + 0.012, WY1 + 0.05], [WR1 - 0.004, WY1 + 0.02], [wR(WY1 - 0.05) - 0.006, WY1 - 0.04], [0, 0.3]);
  b.put(lathe(P, 44), body);
  b.put(tor(WR1 + 0.022, 0.006, 8, 56), body === 'wccbody' ? 'silver' : body, 0, WY1 + 0.046, 0, Math.PI / 2);
}
function wBand(b, m, y0, y1, ribs) { /* the ribbed band under the rim */
  const P = []; for (let i = 0; i <= 6; i++) { const y = y0 + (y1 - y0) * i / 6; P.push([wR(y) + 0.004, y]); } b.put(lathe(P, 44), m);
  for (let i = 0; i <= ribs; i++) { const y = y0 + (y1 - y0) * i / ribs; b.put(tor(wR(y) + 0.005, 0.0035, 6, 48), m, 0, y, 0, Math.PI / 2); }
}
T['wdc'] = (b, k) => { /* k 0 = World Champion (silver + gold + blue enamel), 1 = runner-up (plain silver), 2 = third (bronze tone): see TROPHY_INFO */
  const body = ['silver', 'silver', 'bronze'][k] || 'silver', trim = k ? body : 'gold';
  wVase(b, body, trim, k ? null : 'black');
  wBand(b, trim, 0.74, 0.79, 4);
  if (k) return;
  /* the gold spiral band (the champions' signatures run along it) ending at the blue enamel globe */
  const turns = 2.35, N = 70, sp = []; for (let i = 0; i <= N; i++) { const t = i / N, y = 0.205 + t * 0.5, a = t * turns * Math.PI * 2; sp.push([Math.cos(a) * (wR(y) + 0.004), y, Math.sin(a) * (wR(y) + 0.004)]); }
  b.put(tube(sp, 0.0075, false, 160, 6), 'gold');
  const sp2 = sp.map(p => [p[0] * 1.002, p[1] + 0.022, p[2] * 1.002]).slice(0, N - 4); b.put(tube(sp2, 0.0028, false, 140, 4), 'gold');
  const ae = turns * Math.PI * 2 + 0.35, ye = 0.725, re = wR(ye) + 0.012;
  b.put(sph(0.034, 22, 14), 'enamelblue', Math.cos(ae) * re, ye, Math.sin(ae) * re, 0, Math.PI / 2 - ae, 0, 1, 1, 0.42);
  b.put(tor(0.034, 0.004, 6, 28), 'gold', Math.cos(ae) * re, ye, Math.sin(ae) * re, 0, Math.PI / 2 - ae, 0);
  /* checkered-flag clips on the band */
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4, r = wR(0.765) + 0.008; b.put(box(0.034, 0.03, 0.006), 'chk', Math.cos(a) * r, 0.765, Math.sin(a) * r, 0, Math.PI / 2 - a, 0); }
};
T['wcc'] = (b) => { /* the Constructors' Championship trophy: the same vase, covered in the winning teams' enamel badges */
  wVase(b, 'wccbody', 'gold', 'black');
  wBand(b, 'gold', 0.76, 0.8, 3);
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, r = wR(0.735) + 0.004; b.put(box(0.026, 0.026, 0.005), i % 2 ? 'chk' : 'gold', Math.cos(a) * r, 0.735, Math.sin(a) * r, 0, Math.PI / 2 - a, 0); }
};
SIZE['wdc'] = [1, 0.86, 0.8]; SIZE['wcc'] = [1, 1, 1];
Object.assign(extra, {
  chkgold: () => new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#fff6d0', shininess: 110, envMap: env(), reflectivity: 0.35, map: tex(128, 8, (c, w, h) => { for (let y = 0; y < 2; y++) for (let x = 0; x < 32; x++) { c.fillStyle = (x + y) % 2 ? '#15120c' : '#e9b43a'; c.fillRect(x * 4, y * 4, 4, 4); } }) }),
  enamelblue: () => new THREE.MeshPhongMaterial({ color: '#2456c8', specular: '#ffffff', shininess: 160, envMap: env(), reflectivity: 0.25, emissive: '#06123a', map: tex(64, 32, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.0)'; c.fillStyle = '#7fb0ff'; for (let i = 0; i < 9; i++) c.fillRect(Math.random() * w, Math.random() * h, 6, 3); }) }),
  wccbody: () => new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#ffffff', shininess: 120, envMap: env(), reflectivity: 0.4, side: THREE.DoubleSide, map: tex(512, 256, (c, w, h) => {
    c.fillStyle = '#d9dde4'; c.fillRect(0, 0, w, h);
    const C = ['#d0101c', '#1f3fae', '#ff8000', '#1f8a3c', '#f4f4f0', '#0b1f4f', '#00a19c', '#e8c000', '#6b0f1a', '#111114', '#2b9bdc', '#c0c0c0'];
    for (let row = 0; row < 7; row++) for (let i = 0; i < 16; i++) { const x = i * 32 + (row % 2) * 16 + 4, y = 52 + row * 28; c.fillStyle = '#b08a2a'; c.fillRect(x - 1, y - 1, 26, 20); c.fillStyle = C[(row * 5 + i * 3) % C.length]; c.fillRect(x, y, 24, 18); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(x + 4, y + 7, 16, 3); }
  }) })
});
/* s28r: TROPHY_INFO, one per race: the design copied from the player's photos (trophy_refs), the year by his rule (2026 design if the race has run in 2026 so far, else 2025;
   classics: the last F1 race there), 'high' = matched to his photo + the official description, 'medium' = matched to his photo, materials read from it */
export const TROPHY_INFO = {"au-1953": {"name": "Australian GP trophy (2026 design)", "desc": "Embossed silver dish with the wooden rim and three-spoke steering wheel of Sir Jack Brabham's 1959 Cooper-Climax, gold F1 hub, on a stand. Sterling silver and wood, about 45 cm across. P2/P3 get smaller versions. Modelled from the photo you sent.", "conf": "high", "year": 2026}, "cn-2004": {"name": "Chinese GP trophy (2026 design)", "desc": "Gold double cone: a scalloped trumpet bell on top, a short swirling flame foot, black grip at the waist, dark red base. About 60 cm. Modelled from the photo you sent.", "conf": "high", "year": 2026}, "jp-1962": {"name": "Japanese GP trophy (2026 design)", "desc": "Mirror-polished bowl on three bamboo-style pillars (sakura engraving), black stepped base with a silver plaque. About 55 cm. Modelled from the photo you sent.", "conf": "high", "year": 2026}, "bh-2002": {"name": "Bahrain GP trophy (2025 design)", "desc": "Classic lidded cup: gold body with a silver ornamental band, big silver handles, silver lid with a tall gold spire, domed silver foot. About 65 cm. (2025 design: Sakhir didn't host in 2026, the race moved to Sepang.) Modelled from the photo you sent.", "conf": "high", "year": 2025}, "sa-2021": {"name": "Saudi Arabian GP trophy (2025 design)", "desc": "Slim silver lattice vase with a purple gem low on the front and a crown of rose-gold palm leaves. About 65 cm. (2025 design: the 2026 race was cancelled.) Modelled from the photo you sent.", "conf": "high", "year": 2025}, "us-2022": {"name": "Miami GP trophy (2026 design)", "desc": "Tiffany & Co faceted silver column engraved with a palm, crowned like the Hard Rock Stadium canopy with its masts. About 65 cm. Modelled from the photo you sent.", "conf": "high", "year": 2026}, "ca-1978": {"name": "Canadian GP trophy (2026 design)", "desc": "Nine long dark-brown carbon rods fanning up out of a short light-wood drum (gold plaque, red panel), a thick gold maple-leaf outline mounted across their tops, tilted back. About 60 cm. Modelled from the photo you sent.", "conf": "high", "year": 2026}, "mc-1929": {"name": "Monaco GP trophy (2026 design)", "desc": "2026 redesign: the circuit drawn as a gold wire standing on a long stem over a carbon-fibre drum with a gold band, a diamond on the start line. Carbon fibre, 24-carat gold. About 50 cm. Modelled from the photo you sent.", "conf": "high", "year": 2026}, "es-1991": {"name": "Barcelona-Catalunya GP trophy (2026 design)", "desc": "A thick cut-out of the circuit layout in light wood, with Catalan lace carved on the pedestal behind it. About 50 cm, heavy. Modelled from the photo you sent.", "conf": "high", "year": 2026}, "at-1969": {"name": "Austrian GP trophy (2026 design)", "desc": "The Red Bull Ring layout as a deep gold ribbon on a short stem from a small gold base marked F1. About 55 cm. Modelled from the photo you sent.", "conf": "high", "year": 2026}, "gb-1948": {"name": "British GP trophy (2026 design)", "desc": "Ornate repoussé gold two-handled cup with a domed lid and finial on a red drum with gold bands (as in his photo). About 60 cm. Modelled from the photo you sent.", "conf": "high", "year": 2026}, "be-1925": {"name": "Belgian GP trophy (Johnnie Walker design)", "desc": "A faceted polished-silver Johnnie Walker Striding Man (top hat, tailcoat, cane, hand to the brim) on a round silver platter held up by three bent flat legs (one striped red and black) round a slim cone, on a black base with the F1 logo and the place. About 62 cm. Modelled from the photo you sent.", "conf": "high", "year": 2019}, "hu-1986": {"name": "Hungarian GP trophy (2026 design)", "desc": "Hand-painted Herend porcelain urn with folk-art drawing, white F1 plaque; the ornament is gold for P1, silver for P2, bronze for P3 (the real top three differ only in that metal). About 60 cm. Modelled from the photo you sent.", "conf": "high", "year": 2026}, "nl-1948": {"name": "Dutch GP trophy (2026 design)", "desc": "Royal Delft porcelain goblet (Studio Piet Boon): a big smooth rounded chalice of glossy white porcelain hand-painted with cobalt-blue Delft flowers, patterned rim band, slim stem with a blue knot, a flaring bell foot, a white band with the F1 logo and the place, a scroll-patterned base ring. About 48 cm. Modelled from the photo you sent.", "conf": "high", "year": 2026}, "it-1922": {"name": "Italian GP trophy (2026 design)", "desc": "'FRAGILE' by vedovamazzei: a leaning tower of chrome mugs, cups and bowls on a white base. About 63 cm. Modelled from the photo you sent.", "conf": "high", "year": 2026}, "es-2026": {"name": "Spanish GP (Madring) trophy (2026 design)", "desc": "'Monumental' by Pininfarina: the Madring layout stretched into the banked Monumental corner, a ribbed U-shaped band whose long arm rises to a flat top, with a crimson line and the circuit at the short arm's end, on a black plinth. About 57 cm. Modelled from the photo you sent and the official one.", "conf": "high", "year": 2026}, "az-2016": {"name": "Azerbaijan GP trophy (2026 design)", "desc": "Glossy black flame loop, open at the top in two tips, red light along its inner edges. About 55 cm. Modelled from the photo you sent.", "conf": "high", "year": 2026}, "sg-2008": {"name": "Singapore GP trophy (2026 design)", "desc": "Two tall curved petals, copper-iridescent inside and black outside, rising in a V from a short black cuff. About 59 cm. Modelled from the photo you sent.", "conf": "high", "year": 2026}, "us-2012": {"name": "United States GP (COTA) trophy (2026 design)", "desc": "A chrome-wire longhorn skull whose face is two mirrored COTA layouts, wide horns, on a bronze stand. About 60 cm high, 65 cm across. Modelled from the photo you sent.", "conf": "high", "year": 2026}, "mx-1962": {"name": "Mexico City GP trophy (2025 design)", "desc": "Mirror chrome: a tall slim conical cup wrapped by two flame blades that spiral up round it and rise above the rim as two pointed horns, on a tall mint-green frosted glass column with a white star and Heineken lettering and a chrome F1 band. About 61 cm. (2025 design: the 2026 race hasn't run yet.) Modelled from the photo you sent.", "conf": "high", "year": 2025}, "br-1940": {"name": "São Paulo GP trophy (2025 design)", "desc": "Hourglass of overlapping leaf scales flaring wide at the top, gold ring round the foot. About 55 cm. (2025 design: the 2026 race hasn't run yet.) Modelled from the photo you sent.", "conf": "high", "year": 2025}, "us-2023": {"name": "Las Vegas GP trophy (2025 design)", "desc": "A twisting stack of thin clear slats, each edged in a neon colour (pink, yellow, lime, cyan, red): narrow at the stem, a stepped edge up the left, fanning out wide to the top right; stepped copper-wood tiers on a polished chrome drum with the F1 logo. About 58 cm. (2025 design: the 2026 race hasn't run yet.) Modelled from the photo you sent.", "conf": "high", "year": 2025}, "qa-2004": {"name": "Qatar GP trophy (2025 design)", "desc": "Tall twisted navy blade with a white edge rising to the 'FIRST PLACE' panel, on a round base with a glass disc. About 65 cm. (2025 design: the 2026 race hasn't run yet.) Modelled from the photo you sent.", "conf": "high", "year": 2025}, "ae-2009": {"name": "Abu Dhabi GP trophy (2025 design)", "desc": "A tall polished hourglass with feather lines, opening into two falcon wings lined with gold, a gold falcon between them. About 50 cm. (2025 design: the 2026 race hasn't run yet.) Modelled from the photo you sent.", "conf": "high", "year": 2025}, "my-1999": {"name": "Malaysian GP trophy (Sepang) (2026 design)", "desc": "The silver lidded cup with a red-white-blue finial, as given at Sepang in 2026 when the Bahrain GP was held there. About 62 cm. Modelled from the photo you sent.", "conf": "high", "year": 2026}, "it-1953": {"name": "Emilia-Romagna GP trophy (Imola, 2025)", "desc": "The Imola circuit as a terraced silver relief, layer on layer, on a slim stem and a faceted base. About 55 cm. Modelled from the photo you sent.", "conf": "medium", "year": 2025}, "tr-2005": {"name": "Turkish GP trophy (2021)", "desc": "A rose-gold '8' for Turn 8, its upper loop a crescent around a silver star, on a black faceted base. About 55 cm. Modelled from the photo you sent.", "conf": "medium", "year": 2021}, "de-1932": {"name": "German GP trophy (Hockenheim)", "desc": "A bundle of thick red flame tongues bursting from a wide clear acrylic drum with gold, red and black bands, sweeping up and to one side. About 58 cm. Modelled from the photo you sent.", "conf": "medium", "year": 2019}, "de-1927": {"name": "Eifel GP trophy (Nürburgring 2020)", "desc": "A tall chrome trumpet on a flared foot ringed black-red-gold, a small cup at the top. About 60 cm. Modelled from the photo you sent.", "conf": "medium", "year": 2020}, "pt-2008": {"name": "Portuguese GP trophy (Portimão 2021)", "desc": "A slim chrome vase with red and green edges and a red waist band, flaring into a jagged crown, on a black plinth. About 65 cm. Modelled from the photo you sent.", "conf": "medium", "year": 2021}, "fr-1969": {"name": "French GP trophy (Paul Ricard 2022)", "desc": "A leaning tower of faceted chrome blocks on a black carbon base. About 60 cm. Modelled from the photo you sent.", "conf": "medium", "year": 2022}, "it-1914": {"name": "Tuscan GP trophy (Mugello 2020)", "desc": "A tall chrome trumpet with a gold rim and gold rings, a green-white-red band round the foot. About 60 cm. Modelled from the photo you sent.", "conf": "medium", "year": 2020}, "za-1961": {"name": "South African GP trophy (Kyalami)", "desc": "A wide black-chrome ribbon swirling into an open loop that curls inward at the top, on a clear block over a black glass plinth. About 46 cm. Modelled from the photo you sent.", "conf": "medium", "year": 1993}, "us-1956": {"name": "United States GP trophy (Watkins Glen)", "desc": "A wide, deep silver bowl on a short stem. About 33 cm across. Modelled from the photo you sent.", "conf": "medium", "year": 1980}, "ar-1952": {"name": "Argentine GP trophy (Buenos Aires)", "desc": "A silver two-handled cup with a gilt medallion and an acorn on its lid, on a round pink-wood base with a gold plaque. About 55 cm. Modelled from the photo you sent.", "conf": "medium", "year": 1998}, "br-1977": {"name": "Brazilian GP trophy (Jacarepaguá)", "desc": "A small gold winged figure on a lidded silver urn, raised on four columns over a black base. About 65 cm. Modelled from the photo you sent.", "conf": "medium", "year": 1989}, "fr-1960": {"name": "French GP trophy (Magny-Cours)", "desc": "A cobalt-blue porcelain tureen with blue handles, a gold domed lid and flame finial, gold foot, black stepped base. About 45 cm. Modelled from the photo you sent.", "conf": "medium", "year": 2008}, "pt-1972": {"name": "Portuguese GP trophy (Estoril)", "desc": "An open balloon of curved silver strips, pinched at the waist and splayed into legs with red accents, on a wooden block. About 55 cm. Modelled from the photo you sent.", "conf": "medium", "year": 1996}, "ru-2014": {"name": "Russian GP trophy (Sochi)", "desc": "A wide gold bowl on a slim stem through an open lyre frame of flat gold outlines with red badges, around a silver globe, on a flared foot and gold drum. About 56 cm. Modelled from the photo you sent.", "conf": "medium", "year": 2021}, "us-1909": {"name": "United States GP trophy (Indianapolis)", "desc": "A silver globe with gold meridians on a colonnade of slim gold rods in clear glass, stepped silver base. About 63 cm. Modelled from the photo you sent.", "conf": "medium", "year": 2007}};
/* s30a: the ten added classics (year = the last F1 race there) */
TROPHY_INFO['il-2026'] = { name: "Tel Aviv GP trophy (concept)", desc: "A made-up track, so there is no real trophy: a classic cup in blue and white.", conf: 'low', year: 2026 }; /* s30b */
TROPHY_INFO['in-2011'] = { name: "Indian GP trophy (Buddh)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: silver, a crimson band, a gold lid.", conf: 'low', year: 2013 };
TROPHY_INFO['kr-2010'] = { name: "Korean GP trophy (Yeongam)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a chrome vase with a blue band.", conf: 'low', year: 2013 };
TROPHY_INFO['jp-1965'] = { name: "Japanese GP trophy (Fuji)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a wide silver bowl with a red band.", conf: 'low', year: 2008 };
TROPHY_INFO['gb-1931'] = { name: "European GP trophy (Donington)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a gold lidded cup on wood.", conf: 'low', year: 1993 };
TROPHY_INFO['es-1985'] = { name: "Spanish / European GP trophy (Jerez)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a silver cup with a red band on wood.", conf: 'low', year: 1997 };
TROPHY_INFO['ca-1961'] = { name: "Canadian GP trophy (Mosport)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a silver vase with a red band on wood.", conf: 'low', year: 1977 };
TROPHY_INFO['jp-1990'] = { name: "Pacific GP trophy (Aida)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a wide chrome bowl.", conf: 'low', year: 1995 };
TROPHY_INFO['se-1968'] = { name: "Swedish GP trophy (Anderstorp)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a silver lidded cup with a blue band on wood.", conf: 'low', year: 1978 };
TROPHY_INFO['fr-1972'] = { name: "French GP trophy (Dijon-Prenois)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a gold vase with a blue band.", conf: 'low', year: 1984 };
TROPHY_INFO['de-1994'] = { name: "German GP trophy (old Hockenheim)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a silver lidded cup.", conf: 'low', year: 2001 };
/* s30i: batch 1 classics + Bangkok concept */
TROPHY_INFO['us-1975'] = { name: "United States GP West trophy (Long Beach)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a silver vase with a red band.", conf: 'low', year: 1981 };
TROPHY_INFO['au-1985'] = { name: "Australian GP trophy (Adelaide)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a gold lidded cup.", conf: 'low', year: 1995 };
TROPHY_INFO['us-1982'] = { name: "Detroit GP trophy", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a chrome bowl with gold trim.", conf: 'low', year: 1988 };
TROPHY_INFO['fr-1926'] = { name: "French GP trophy (Reims)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a gold cup with a blue band on a wooden base.", conf: 'low', year: 1966 };
TROPHY_INFO['be-1963'] = { name: "Belgian GP trophy (Zolder)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a silver lidded cup.", conf: 'low', year: 1984 };
TROPHY_INFO['es-1967'] = { name: "Spanish GP trophy (Jarama)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a gold vase with a red band.", conf: 'low', year: 1981 };
TROPHY_INFO['us-1981'] = { name: "Caesars Palace GP trophy", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a gold bowl.", conf: 'low', year: 1982 };
TROPHY_INFO['us-1989'] = { name: "United States GP trophy (Phoenix)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a chrome cup with a blue band.", conf: 'low', year: 1991 };
TROPHY_INFO['es-1933'] = { name: "Spanish GP trophy (Montjuïc)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a silver cup with a red band on a wooden base.", conf: 'low', year: 1975 };
TROPHY_INFO['be-1971'] = { name: "Belgian GP trophy (Nivelles)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a gold vase.", conf: 'low', year: 1974 };
TROPHY_INFO['ca-1964'] = { name: "Canadian GP trophy (Mont-Tremblant)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a silver cup with a red band on a wooden base.", conf: 'low', year: 1970 };
TROPHY_INFO['ma-1957'] = { name: "Moroccan GP trophy (Ain-Diab)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a gold lidded cup with a red band.", conf: 'low', year: 1958 };
TROPHY_INFO['pt-1950'] = { name: "Portuguese GP trophy (Boavista)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a silver bowl on a wooden base.", conf: 'low', year: 1960 };
TROPHY_INFO['fr-1950'] = { name: "French GP trophy (Rouen)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a silver vase with a blue band.", conf: 'low', year: 1968 };
TROPHY_INFO['it-1924'] = { name: "Pescara GP trophy (Coppa Acerbo)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a gold cup with a crimson band on a wooden base.", conf: 'low', year: 1957 };
TROPHY_INFO['us-1957'] = { name: "United States GP trophy (Riverside)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a silver lidded cup on a wooden base.", conf: 'low', year: 1960 };
TROPHY_INFO['at-1957'] = { name: "Austrian GP trophy (Zeltweg)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a silver cup with a red band.", conf: 'low', year: 1964 };
TROPHY_INFO['us-1984'] = { name: "Dallas GP trophy", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a gold vase.", conf: 'low', year: 1984 };
TROPHY_INFO['es-1946'] = { name: "Spanish GP trophy (Pedralbes)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a gold lidded cup on a wooden base.", conf: 'low', year: 1954 };
TROPHY_INFO['th-2028'] = { name: "Bangkok GP trophy (concept)", desc: "A planned track with no race yet, so there is no real trophy: a classic cup, a gold vase with a red band.", conf: 'low', year: 2028 };
TROPHY_INFO['es-2008'] = { name: "European GP trophy (Valencia)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a chrome vase with a red band.", conf: 'low', year: 2012 };
TROPHY_INFO['fr-1965'] = { name: "French GP trophy (Bugatti Circuit)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a silver cup with a blue band.", conf: 'low', year: 1967 };
TROPHY_INFO['us-1950'] = { name: "United States GP trophy (Sebring)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a silver bowl on a wooden base.", conf: 'low', year: 1959 };
TROPHY_INFO['fr-1958'] = { name: "French GP trophy (Charade)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a gold vase with a blue band.", conf: 'low', year: 1972 };
TROPHY_INFO['za-1959'] = { name: "South African GP trophy (East London)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a gold lidded cup.", conf: 'low', year: 1965 };
TROPHY_INFO['gb-1954'] = { name: "British GP trophy (Aintree)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a silver lidded cup on a wooden base.", conf: 'low', year: 1962 };
TROPHY_INFO['de-1921'] = { name: "German GP trophy (AVUS)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a silver cup with a crimson band.", conf: 'low', year: 1959 };
TROPHY_INFO['gb-1926'] = { name: "British GP trophy (Brands Hatch)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a gold cup with a crimson band on a wooden base.", conf: 'low', year: 1986 };
TROPHY_INFO['ch-1931'] = { name: "Swiss GP trophy (Bremgarten)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a silver lidded cup with a red band.", conf: 'low', year: 1954 };
TROPHY_INFO['pt-1954'] = { name: "Portuguese GP trophy (Monsanto)", desc: "No clear photo of the real trophy was found, so it is shown as a classic cup: a gold vase with a crimson band.", conf: 'low', year: 1959 };
/* s28f: the season-end championship trophies (BBC Sport "Ask Me Anything" Dec 2025; ESPN Dec 2025; Wikimedia Commons photos of the real trophies, checked by eye) */
TROPHY_INFO['wdc'] = { name: "FIA Formula One World Drivers' Championship trophy", desc: "Designed and hand-made in 1995 by silversmith Richard Fox (Fox Silver), commissioned by Bernie Ecclestone: sterling silver, 24ct gold and enamel, 525 mm tall. A flared trumpet vase; a gold spiral winds up it carrying every champion's signature from Farina (1950) on, ending at a blue enamel globe; a gold ribbed band with checkered flags under the rim; a checkered collar, a black and gold laurel crown and a domed silver foot.", conf: 'high' };
TROPHY_INFO['wdc2'] = { name: "FIA championship runner-up trophy", desc: "The FIA presents a trophy to the championship runner-up at its season-end gala (confirmed), but no clear photo of its design was found: shown as a smaller plain-silver version of the champion's vase.", conf: 'low' };
TROPHY_INFO['wdc3'] = { name: "FIA championship third-place trophy", desc: "The FIA presents a trophy for third in the championship (confirmed), but no clear photo of its design was found: shown as a smaller bronze-tone version of the champion's vase.", conf: 'low' };
TROPHY_INFO['wcc'] = { name: "FIA Formula One World Constructors' Championship trophy", desc: "Made by Fox Silver alongside the drivers' trophy: the same tall vase shape, but instead of signatures it carries the enamel badge of each year's champion team, with checkered squares and a gold band.", conf: 'medium' };

const UNIT = new Set(['wdc', 'wdc2', 'wdc3', 'wcc']); /* the s28f championship trophies keep their own units */
/* S30L-INFO-BEGIN */
/* s30l: the real trophies (NOTES.md s30l has the source per track); plaque = the real Grand Prix name on the trophy-room plaque */
TROPHY_INFO['in-2011'] = { name: "Indian GP trophy (Buddh, 2013)", desc: "The 2013 Airtel Indian Grand Prix trophy, from the drawing you sent: an hourglass of silver and black slivers after the Ashok Chakra, a red core, the tricolour ring over the steel plaque, a red ring at the base.", conf: 'high', year: 2013, plaque: "Airtel Indian Grand Prix · Buddh" };
TROPHY_INFO['de-1921'] = { name: "Grosser Preis von Deutschland trophy (AVUS 1959)", desc: "The 1959 honour prize from the photo you sent: a silver ewer with a twisted rope handle, engraved \"Grosser Preis von Deutschland, Avus Berlin 1959, Ehrenpreis\". Won by Tony Brooks (Ferrari).", conf: 'high', year: 1959, plaque: "Grosser Preis von Deutschland · AVUS" };
TROPHY_INFO['at-1957'] = { name: "Grosser Preis von Österreich trophy", desc: "The big silver two-handled cup from the photo you sent (John Watson, 1976): a tall tulip bowl with scrolled handles on a dark wooden plinth.", conf: 'high', year: 1976, plaque: "Grosser Preis von Österreich · Zeltweg" };
TROPHY_INFO['au-1985'] = { name: "Australian GP trophy (Adelaide 1993)", desc: "Senna's last win: a square cobalt-blue glass column held by four gilt corner strips that curl out at the top, on a silver collar and foot. From an auction photo of the real one.", conf: 'high', year: 1993, plaque: "Foster's Australian Grand Prix · Adelaide" };
TROPHY_INFO['us-1982'] = { name: "Detroit GP trophy (1988)", desc: "From the 1988 race (Senna's win for McLaren-Honda): \"The Bendix Trophy\", the winning constructor's trophy, a tall fluted silver obelisk topped by flat lattice wings and orbit rings, on black marble. From a photo of the real one in the Honda Collection Hall; the driver's own piece wasn't found.", conf: 'medium', year: 1988, plaque: "Detroit Grand Prix" };
TROPHY_INFO['es-1967'] = { name: "Spanish GP trophy (Jarama 1974)", desc: "Lauda's first win: an Empire-style silver tureen from the Real Automóvil Club de España, two swans on the lid holding a ring of leaves, swan-neck handles, on a black base. From an auction photo.", conf: 'high', year: 1974, plaque: "Gran Premio de España · Jarama" };
TROPHY_INFO['us-1957'] = { name: "United States GP trophy (Riverside 1960)", desc: "Stirling Moss's trophy: a wide silver rose bowl with laurel-wreath ring handles, on a black plinth with an engraved silver band. From an auction photo.", conf: 'high', year: 1960, plaque: "United States Grand Prix · Riverside" };
TROPHY_INFO['pt-1954'] = { name: "Portuguese GP trophy (Monsanto 1959)", desc: "Stirling Moss's trophy: a gilt goblet wrapped in silver acanthus leaves on a tall black bell plinth with a gilt plaque. From an auction photo.", conf: 'high', year: 1959, plaque: "Grande Prémio de Portugal · Monsanto" };
TROPHY_INFO['za-1959'] = { name: "South African GP trophy (East London 1962)", desc: "Graham Hill's title-winning race: a silver punch bowl with a grapevine border and drop-ring handles on a black plinth. From an auction photo.", conf: 'high', year: 1962, plaque: "South African Grand Prix · East London" };
TROPHY_INFO['gb-1926'] = { name: "British GP trophy (Brands Hatch 1986)", desc: "Mansell's trophy: a heavy cut-crystal bowl, 38 cm, diamond-cut all over, engraved \"Brands Hatch 13th July 1986, Winner\". From an auction listing with photos.", conf: 'high', year: 1986, plaque: "British Grand Prix · Brands Hatch" };
TROPHY_INFO['es-1946'] = { name: "Spanish GP trophy (Pedralbes 1951)", desc: "Fangio's first title race: a Spanish silver two-handled lidded urn with a pineapple finial on a stepped black wooden base, engraved \"Gran Premio de España 1951 Barcelona\". From an auction photo.", conf: 'high', year: 1951, plaque: "Gran Premio de España · Pedralbes" };
TROPHY_INFO['gb-1954'] = { name: "British GP trophy (Aintree 1962)", desc: "Jim Clark's trophy: a slim gilt winged figure on a tall pedestal with a round blue badge. From podium photos (the figure's details are a close match, not exact).", conf: 'medium', year: 1962, plaque: "RAC British Grand Prix · Aintree" };
TROPHY_INFO['es-2008'] = { name: "European GP trophy (Valencia 2012)", desc: "Alonso's home win: a polished flame of swept blades on a black drum with a silver band. From the podium photos.", conf: 'medium', year: 2012, plaque: "Grand Prix of Europe · Valencia" };
TROPHY_INFO['us-1975'] = { name: "United States GP West trophy (Long Beach 1977)", desc: "Mario Andretti's trophy: a wide shallow silver dish on a slim stem, on a black cube with the Long Beach star medallions. From the podium photo.", conf: 'medium', year: 1977, plaque: "United States Grand Prix West · Long Beach" };
TROPHY_INFO['us-1981'] = { name: "Caesars Palace GP trophy (1981)", desc: "Alan Jones's trophy (Williams still has it): a big gilded Roman centurion's helmet with oak leaves on top, on a stepped black marble base. From the auction description.", conf: 'medium', year: 1981, plaque: "Caesars Palace Grand Prix · Las Vegas" };
TROPHY_INFO['ma-1957'] = { name: "Moroccan GP trophy (Ain-Diab)", desc: "The Royal Automobile Club Marocain's winner's trophy (1957, Jean Behra): a bronze steering wheel on a rough green marble rock with a silver plaque. From auction photos.", conf: 'high', year: 1957, plaque: "Grand Prix du Maroc · Ain-Diab" };
TROPHY_INFO['be-1963'] = { name: "Belgian GP trophy (Zolder 1982)", desc: "The royal cup, \"Coupe de S.M. Léopold III\": an octagonal silver cup with a crown on the front, winners' names round the sides, square wire handles, on a black octagonal base. From team heritage photos.", conf: 'high', year: 1982, plaque: "Grand Prix de Belgique · Zolder" };
TROPHY_INFO['be-1971'] = { name: "Belgian GP trophy (Nivelles 1974)", desc: "The same royal cup as Zolder, the \"Coupe de S.M. Léopold III\" (Fittipaldi won it here in 1974): an octagonal silver cup with a crown on the front, on a black octagonal base.", conf: 'high', year: 1974, plaque: "Grand Prix de Belgique · Nivelles" };
TROPHY_INFO['fr-1958'] = { name: "French GP trophy (Charade 1970)", desc: "Jochen Rindt's trophy: a wide silver coupe with a beaded rim and dolphin-headed scroll handles, on a chamfered oak block. From an auction listing.", conf: 'high', year: 1970, plaque: "Grand Prix de France · Charade" };
TROPHY_INFO['us-1984'] = { name: "Dallas GP trophy (1984)", desc: "Keke Rosberg's trophy: a tall cut-crystal piece, diamond-cut, with a narrow neck. From the podium photo (its base is hidden by flowers there).", conf: 'medium', year: 1984, plaque: "Dallas Grand Prix · Fair Park" };
TROPHY_INFO['it-1924'] = { name: "Pescara GP trophy (period design)", desc: "No photo of the real 1957 trophy was found, so this is a period design: an Italian road-race \"targa\", an embossed silver plaque with the car in a gilt frame on an easel.", conf: 'low', year: 1957, plaque: "Gran Premio di Pescara" };
TROPHY_INFO['fr-1965'] = { name: "French GP trophy (Bugatti Circuit, period design)", desc: "No photo of the real 1967 trophy was found, so this is a 1960s French silver vase trophy of the time, on white marble.", conf: 'low', year: 1967, plaque: "Grand Prix de France · Le Mans" };
TROPHY_INFO['us-1950'] = { name: "United States GP trophy (Sebring, period design)", desc: "No photo of the real 1959 trophy was found, so this is a period design: a 1950s American car trophy, a silver cast front-engined racer on a walnut block.", conf: 'low', year: 1959, plaque: "United States Grand Prix · Sebring" };
TROPHY_INFO['ch-1931'] = { name: "Swiss GP trophy (Bremgarten, period design)", desc: "No photo of the real trophy was found, so this is a period design: a 1950s Swiss bronze statuette of the Bern bear holding the Swiss shield, on a dark stone block.", conf: 'low', year: 1954, plaque: "Grosser Preis der Schweiz · Bremgarten" };
TROPHY_INFO['th-2028'] = { name: "Bangkok GP trophy (concept)", desc: "A planned race with no trophy yet, so this is a futuristic concept trophy in the Thai flag's red, white and blue: twisting chrome and blue ribbons rising like a temple-roof flame, three floating tiers like the prang of Wat Arun, on a drum banded like the flag.", conf: 'low', year: 2028, plaque: "Bangkok Grand Prix · concept trophy" };
TROPHY_INFO['rw-2030'] = { name: "Rwandan GP trophy (concept)", desc: "Rwanda has no Formula One race trophy yet, so this is a concept in the national flag's green, yellow and blue: a polished chrome vase with a gold rim and a green band, a rolling-hills wave around the shoulder for the land of a thousand hills.", conf: 'low', year: 2030, plaque: "Rwandan Grand Prix \u00b7 concept trophy" }; /* s31g */
TROPHY_INFO['sa-2028'] = { name: "Qiddiya Speed Park trophy (concept)", desc: "Qiddiya has no Formula One race trophy yet. This original concept uses a Saudi-green enamel band, polished silver and gold, and a sweeping elevated loop inspired by the dramatic circuit setting.", conf: 'low', year: 2028, plaque: "Qiddiya Speed Park · concept trophy" };
TROPHY_INFO['fr-1926'] = { name: "French GP trophy (Reims, period design)", desc: "No photo of the real Reims trophy was found, so this is a French silver-gilt Médicis vase of the 1950s-60s, the classic French trophy shape of the time.", conf: 'low', year: 1966, plaque: "Grand Prix de l'ACF · Reims" };
TROPHY_INFO['fr-1950'] = { name: "French GP trophy (Rouen, period design)", desc: "No photo of the real Rouen trophy was found, so this is a 1960s French plaquette trophy of the time: a silver medallion in a gilt laurel wreath on white marble.", conf: 'low', year: 1968, plaque: "Grand Prix de l'ACF · Rouen" };
TROPHY_INFO['us-1989'] = { name: "United States GP trophy (Phoenix, period design)", desc: "No photo of the real Phoenix trophy was found, so this is a period design: an early-1990s gilt sunburst like the rayed sun on the Arizona flag, on a chrome stem.", conf: 'low', year: 1991, plaque: "United States Grand Prix · Phoenix" };
TROPHY_INFO['es-1933'] = { name: "Spanish GP trophy (Montjuïc, period design)", desc: "No photo of the real Montjuïc trophy was found, so this is a period design: a 1970s Spanish silver centrepiece, two dishes stacked on one stem, on a dark wooden base.", conf: 'low', year: 1975, plaque: "Gran Premio de España · Montjuïc" };
TROPHY_INFO['ca-1964'] = { name: "Canadian GP trophy (Mont-Tremblant, period design)", desc: "No photo of the real Mont-Tremblant trophy was found, so this is a 1960s North American lidded silver tankard of the time, on a maple base.", conf: 'low', year: 1970, plaque: "Grand Prix du Canada · Mont-Tremblant" };
TROPHY_INFO['pt-1950'] = { name: "Portuguese GP trophy (Boavista, period design)", desc: "No photo of the real Boavista trophy was found, so this is a period design: a 1950s Portuguese silver rooster of Barcelos, the emblem of northern Portugal, on a black column.", conf: 'low', year: 1960, plaque: "Grande Prémio de Portugal · Boavista" };
TROPHY_INFO['kr-2010'] = { name: "Korean GP trophy (Yeongam 2010)", desc: "Alonso's 2010 trophy: a tall polished silver beaker with gold bands and two tall wooden stave handles held off the body, on a flared silver foot. From the podium photos.", conf: 'medium', year: 2010, plaque: "Korean Grand Prix · Yeongam" };
TROPHY_INFO['gb-1931'] = { name: "European GP trophy (Donington 1993)", desc: "Senna's famous wet win: the Sega European Grand Prix trophy, a bronze statue of Sonic the Hedgehog holding a cup up high, on a block with the SEGA letters (McLaren keeps it). From photos of the real one.", conf: 'high', year: 1993, plaque: "Sega European Grand Prix · Donington" };
TROPHY_INFO['jp-1965'] = { name: "Japanese GP trophy (Fuji 2008)", desc: "Alonso's 2008 trophy: a deep red lacquer bowl on a cage of slim silver rods round a silver ball, on a wide red dish. From the podium photo.", conf: 'medium', year: 2008, plaque: "Japanese Grand Prix · Fuji" };
TROPHY_INFO['es-1985'] = { name: "Spanish GP trophy (Jerez 1986)", desc: "Senna's 1986 trophy: the silver Tío Pepe sherry-bottle figure with its cordobés hat, short jacket and guitar, on a black plinth. From the podium photo.", conf: 'medium', year: 1986, plaque: "Gran Premio Tío Pepe de España · Jerez" };
TROPHY_INFO['ca-1961'] = { name: "Canadian GP trophy (Mosport 1967)", desc: "Jack Brabham's 1967 trophy, from Canada's centennial year: a chrome hoop on two legs framing a six-pointed star of coloured glass triangles. From the podium photo (partly hidden by a flag).", conf: 'medium', year: 1967, plaque: "Grand Prix of Canada · Mosport" };
TROPHY_INFO['il-2026'] = { name: "Tel Aviv GP trophy (concept)", desc: "A made-up track, so this is a futuristic concept trophy in the Israeli flag's blue and white: a blue glass wave rising from a white base with the flag's two blue stripes, and a glowing blue Star of David floating above it.", conf: 'low', year: 2026, plaque: "Tel Aviv Grand Prix · concept trophy" };
TROPHY_INFO['jp-1990'] = { name: "Pacific GP trophy (TI Aida, period design)", desc: "No photo of the real trophy was found (the 1994 podium photo shows no trophy), so this is a period design: a mid-1990s chrome arc holding a blue glass sphere.", conf: 'low', year: 1995, plaque: "Pacific Grand Prix · TI Aida" };
TROPHY_INFO['se-1968'] = { name: "Swedish GP trophy (Anderstorp, period design)", desc: "No photo of the real winner's trophy was found, so this is a period design: 1970s Swedish art glass, a clear slab with a blue and yellow core, on a birch base.", conf: 'low', year: 1978, plaque: "Sveriges Grand Prix · Anderstorp" };
TROPHY_INFO['fr-1972'] = { name: "French GP trophy (Dijon-Prenois, period design)", desc: "No photo of the real trophy was found (the 1979 podium photo shows only the winner's laurel wreath), so this is a period design: a French blue porcelain urn with gilt mounts, ringed by a laurel wreath.", conf: 'low', year: 1979, plaque: "Grand Prix de France · Dijon-Prenois" };
Object.assign(TROPHY_INFO['bh-2002'], { name: 'Bahrain GP trophy', desc: 'Classic lidded cup: gold body with a silver ornamental band, big silver handles, silver lid with a tall gold spire, domed silver foot. About 65 cm. Modelled from the photo you sent.' });
Object.assign(TROPHY_INFO['sa-2021'], { name: 'Saudi Arabian GP trophy', desc: 'Slim silver lattice vase with a purple gem low on the front and a crown of rose-gold palm leaves. About 65 cm. Modelled from the photo you sent.' });
Object.assign(TROPHY_INFO['my-1999'], { name: 'Malaysian GP trophy (Sepang)', desc: 'The silver lidded cup with a red-white-blue finial, as given at Sepang. About 62 cm. Modelled from the photo you sent.' });
/* S30L-INFO-END */
export function trophyInfo(id) { if (TROPHY_INFO[id]) return TROPHY_INFO[id]; if (id === 'constructor') return { name: "Constructors' trophy", desc: '', conf: 'low' };
  const ct = ctFor(id); if (ct) { const c = ct.cfg, sh0 = (c.shape === 'outline' || c.shape === 'crystal') && !ct.o ? 'cup' : c.shape, sh = sh0 === 'draw' ? (c.dp ? (c.dm === 'profile' ? 'drawp' : 'draw') : 'cup') : sh0; /* s29d: his own design (s29e: + his drawing) */
    return { name: (ct.name || 'My track') + ' Trophy', desc: 'Your own design: ' + CT_NAMES[sh].toLowerCase() + ' in ' + (c.metal === 'clear' ? 'clear crystal' : c.metal) + ' on a ' + c.base + ' base, engraved "' + (c.text || ct.name || 'MY TRACK').toUpperCase() + '".', conf: 'high', custom: true }; }
  return { name: 'Custom-track trophy', desc: 'Your own track: a classic cup.', conf: 'high' }; }
const cache = new Map();
// k = 0 / 1 / 2 for P1 / P2 / P3, 'c' for the winning constructor (the same design as the winner's: no separate constructors' design was found for most races)

/* s29a (the player 12:58 AM Nov 1, with a photo of the real 2025 sprint trophies: "Like this every sprint the same"): the F1 SPRINT trophy, a
   western belt-buckle plaque: scalloped silver plate with a gold rope border, engraved scrolls, stars in round bosses in the corners, the
   car emblem at the top, "F1 SPRINT", "1ST / 2ND / 3RD PLACE" in gold and the Grand Prix name, upright on a small black angled stand.
   Same design for every sprint; only the place and the GP name change. Light: one extruded plate + one canvas texture + a rope tube.
   place = 1 | 2 | 3, gp = the round's Grand Prix name. Size ≈ 0.26 x 0.2 m (much smaller than a Grand Prix trophy). */
const SPR_W = 0.26, SPR_H = 0.2, sprTex = new Map();
function buckleOutline(n = 160) { const pts = [], a = SPR_W / 2, b = SPR_H / 2;
  for (let i = 0; i < n; i++) { const th = i / n * Math.PI * 2, c = Math.cos(th), s = Math.sin(th), e = 4.2;
    let r = 1 / Math.pow(Math.pow(Math.abs(c / a), e) + Math.pow(Math.abs(s / b), e), 1 / e);
    const sc = Math.max(0, -Math.cos(8 * th)); r *= 1 - 0.06 * Math.pow(sc, 3); /* scallops beside each corner lobe */
    const lobe = Math.max(0, -Math.cos(4 * th)); r *= 1 + 0.035 * Math.pow(lobe, 6);
    pts.push(new THREE.Vector2(c * r, s * r)); } return pts; }
function sprintFace(place, gp) { const key = place + '|' + gp; if (sprTex.has(key)) return sprTex.get(key);
  const W = 640, H = 492, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#f2f3f6'); g.addColorStop(0.45, '#b9bcc4'); g.addColorStop(0.7, '#e8e9ee'); g.addColorStop(1, '#9a9ea8'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  /* engraved scrolls (filigree): fixed pseudo-random curls so every buckle is the same */
  let sd = 7; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  c.lineCap = 'round'; for (let i = 0; i < 70; i++) { const x = rnd() * W, y = rnd() * H, r = 10 + rnd() * 26, a0 = rnd() * 6.28;
    c.strokeStyle = 'rgba(70,74,84,.55)'; c.lineWidth = 2.2; c.beginPath(); for (let k = 0; k < 40; k++) { const t = k / 39, a = a0 + t * 5.2, rr = r * (1 - t * 0.85); const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr; k ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1; c.stroke(); }
  /* gold inner frame */
  const gold = c.createLinearGradient(0, 0, 0, H); gold.addColorStop(0, '#fbe7a1'); gold.addColorStop(0.5, '#d4a640'); gold.addColorStop(1, '#a8781e');
  c.strokeStyle = gold; c.lineWidth = 9; c.beginPath(); c.roundRect ? c.roundRect(46, 40, W - 92, H - 80, 60) : c.rect(46, 40, W - 92, H - 80); c.stroke();
  /* corner stars in round bosses */
  const star = (x, y, R) => { c.fillStyle = '#c9ccd4'; c.beginPath(); c.arc(x, y, R * 1.45, 0, 7); c.fill(); c.strokeStyle = gold; c.lineWidth = 5; c.stroke();
    c.fillStyle = '#4a5468'; c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? R * 0.45 : R; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.fill(); c.strokeStyle = '#eef'; c.lineWidth = 1.5; c.stroke(); };
  [[62, 58], [W - 62, 58], [62, H - 58], [W - 62, H - 58]].forEach(p => star(p[0], p[1], 26));
  /* the car emblem at the top: a head-on single-seater in raised silver with gold outline */
  c.save(); c.translate(W / 2, 120); const cg = c.createLinearGradient(0, -40, 0, 30); cg.addColorStop(0, '#fff7d6'); cg.addColorStop(0.5, '#d9ad48'); cg.addColorStop(1, '#8a6a20');
  c.fillStyle = cg; c.strokeStyle = '#5c4510'; c.lineWidth = 2.5; c.beginPath(); /* side-on single-seater, nose to the right */
  [[-128, 10], [-128, -34], [-104, -34], [-100, -12], [-70, -14], [-52, -30], [-30, -34], [-18, -24], [6, -22], [20, -12], [70, -8], [118, 2], [132, 4], [132, 14], [96, 16], [-128, 16]].forEach((p, k) => k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]));
  c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(-22, -24); c.quadraticCurveTo(-6, -40, 14, -22); c.lineWidth = 4; c.strokeStyle = '#8a6a20'; c.stroke(); /* the halo */
  [[-88, 14, 20], [76, 15, 17]].forEach(w => { c.beginPath(); c.arc(w[0], w[1], w[2], 0, 7); c.fillStyle = '#3a3e48'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#d9ad48'; c.stroke(); c.beginPath(); c.arc(w[0], w[1], w[2] * 0.45, 0, 7); c.fillStyle = '#c9ccd4'; c.fill(); });
  c.restore();
  /* F1 SPRINT */
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  c.font = 'italic 900 50px Arial'; const f1w = c.measureText('F1').width; c.font = 'italic 800 40px Arial'; const spw = c.measureText(' SPRINT').width, x0 = W / 2 - (f1w + spw) / 2;
  c.textAlign = 'left'; c.font = 'italic 900 50px Arial'; c.fillStyle = '#e10600'; c.fillText('F1', x0, 214); c.font = 'italic 800 40px Arial'; c.fillStyle = '#5c6070'; c.fillText(' SPRINT', x0 + f1w, 212);
  /* 1ST PLACE in raised gold */
  c.textAlign = 'center'; const pl = ['1ST', '2ND', '3RD'][Math.max(0, Math.min(2, (place | 0) - 1))];
  c.font = '900 92px Georgia, "Times New Roman", serif'; c.lineWidth = 8; c.strokeStyle = '#6b4c10'; c.strokeText(pl + ' PLACE', W / 2, 318, W - 120); c.fillStyle = gold; c.fillText(pl + ' PLACE', W / 2, 318, W - 120);
  c.lineWidth = 2; c.strokeStyle = '#fff6cf'; c.strokeText(pl + ' PLACE', W / 2, 316, W - 120);
  /* the Grand Prix */
  c.font = 'bold 30px Georgia, serif'; c.fillStyle = '#3a3e48'; c.fillText(String(gp || 'GRAND PRIX').toUpperCase(), W / 2, 372, W - 150);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.keep = true; sprTex.set(key, t); return t; }
/* s31d (the player 5:43 AM Nov 10: "every season has 6 different trophies for sprint like if it's the first sprint you get trophy one if it's the second you get
   trophy 2 ... we already have one so make another 5"; 5:46 AM with photos of real sprint trophies: "there's already 1 in the game make this 3 then the last 2
   come up with something cool but not big it's a sprint"): SIX sprint trophy designs. The Nth sprint of a season gets design N (sprintNo below, read from the
   season's own calendar, nothing stored). 1 = the belt buckle above (unchanged). 2 = China 2024: clear acrylic frame with corner screws around a metal plate,
   on an angled acrylic base. 3 = Qatar 2023: chrome twisted-X stem, black diamond top, black round base with the place number. 4 = Brazil 2023: clear acrylic V
   frame with a hexagon medal on a ribbon in the host flag's colours, on a clear block. 5 = (our own) a carbon F1 steering wheel on its column. 6 = (our own) a
   mini rear wing (main plane + upper element, no DRS: 2026 regs) on a carbon block. Each: a few meshes + ONE canvas texture (regions of it mapped to the parts). P1 / P2 / P3 of a sprint share
   the design; the place text, the gold / silver / bronze tint and the size (1 / 0.92 / 0.85) differ. */
export const SPRINT_DESIGNS = [
  { name: 'Belt buckle', desc: 'the belt-buckle plaque every sprint top three gets: silver with gold' },
  { name: 'Acrylic frame', desc: 'a clear acrylic frame with corner screws around a metal plate (gold / silver / bronze), on an angled acrylic base, like the 2024 China sprint trophies' },
  { name: 'Twisted X', desc: 'a chrome twisted-X stem with a black diamond top, on a black round base with the place number, like the 2023 Qatar sprint trophies' },
  { name: 'Medal frame', desc: 'a clear acrylic V frame with a hexagon medal on a ribbon in the host flag\'s colours, like the 2023 Brazil sprint trophies' },
  { name: 'Steering wheel', desc: 'a carbon-fibre F1 steering wheel with its display showing the place, on a chrome column' },
  { name: 'Rear wing', desc: 'a mini rear wing with a metal upper element, endplates and a carbon block with the flag' }];
const SPR_ROUNDS_STD = [2, 6, 7, 11, 14, 18], SPR_TRACKS_STD = ['cn-2004', 'us-2022', 'ca-1978', 'gb-1948', 'nl-1948', 'sg-2008'];
/* the design number (1..6) of the sprint at 1-based round `round` (track id `track`) of season c: its index among that season's sprint rounds, by the
   season's own rule (weekend.js isSprint: c.sprintRounds / sprintFrom, or the real sprint tracks on older saves and career seasons). Read-only. Without a
   season (a finished career season's summary, a quick sprint): the real sprint weekend of that track, else of that round number, else 1. */
export function sprintNo(c, round, track) { const r = round | 0;
  try { const WE = window.Weekend, F = window.F1D;
    if (c && Array.isArray(c.races) && c.races.length && WE && WE.isSprint && r >= 1) { const L = [];
      c.races.forEach((id, i) => { let s = false; try { s = !!WE.isSprint((c.defs && c.defs[id]) || (F && F.trackById ? F.trackById(id) : null) || { id }, c, i); } catch (e) { s = false; } if (s) L.push(i + 1); });
      const i = L.indexOf(r); if (i >= 0) return i % 6 + 1; } } catch (e) { }
  let i = track ? SPR_TRACKS_STD.indexOf(track) : -1; if (i < 0) i = SPR_ROUNDS_STD.indexOf(r); return i >= 0 ? i + 1 : 1; }

const SPR_TINT = [['#fff4c2', '#dcb04a', '#94681a'], ['#ffffff', '#c6cad2', '#7e838d'], ['#ffe0c4', '#c8864a', '#7a4518']]; /* gold / silver / bronze: light, mid, dark */
const SPR_METAL = ['#dcb04a', '#c9ccd4', '#c4813f'], SPR_SC = [1, 0.92, 0.85];
const sprK = p => Math.max(0, Math.min(2, (p | 0) - 1));
const sprTex2 = new Map();
function sCanvas(W, H) { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; return [cv, cv.getContext('2d')]; }
function sTex(cv) { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.keep = true; return t; }
function sGrad(c, x0, y0, x1, y1, k) { const t = SPR_TINT[k], g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, t[0]); g.addColorStop(0.45, t[1]); g.addColorStop(0.7, t[0]); g.addColorStop(1, t[2]); return g; }
function sBrush(c, x, y, w, h, a) { let sd = 11; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  for (let i = 0; i < 90; i++) { const yy = y + rnd() * h; c.strokeStyle = rnd() > 0.5 ? 'rgba(255,255,255,' + a + ')' : 'rgba(0,0,0,' + a * 0.6 + ')'; c.lineWidth = 1 + rnd(); c.beginPath(); c.moveTo(x, yy); c.lineTo(x + w, yy + (rnd() - 0.5) * 3); c.stroke(); } c.restore(); }
function sCarbon(c, x, y, w, h, s = 14) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = '#121317'; c.fillRect(x, y, w, h);
  for (let i = 0; i * s < w + s; i++) for (let j = 0; j * s < h + s; j++) { const px = x + i * s, py = y + j * s, hz = (i + j) % 2 === 0;
    const g = hz ? c.createLinearGradient(px, py, px, py + s) : c.createLinearGradient(px, py, px + s, py); g.addColorStop(0, '#2b2e36'); g.addColorStop(0.5, '#3b3f49'); g.addColorStop(1, '#0d0e11');
    c.fillStyle = g; c.fillRect(px + 1, py + 1, s - 2, s - 2); } const sh = c.createLinearGradient(x, y, x + w, y + h); sh.addColorStop(0, 'rgba(255,255,255,.10)'); sh.addColorStop(0.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(255,255,255,.06)'); c.fillStyle = sh; c.fillRect(x, y, w, h); c.restore(); }
function sLogo(c, cx, y, s, ink) { /* "F1 SPRINT": red F1, SPRINT in ink, centred on cx, baseline y, s = the F1 size in px */
  c.save(); c.textBaseline = 'alphabetic'; c.textAlign = 'left'; const f1 = 'italic 900 ' + s + 'px Arial', sp = 'italic 800 ' + Math.round(s * 0.78) + 'px Arial';
  c.font = f1; const a = c.measureText('F1').width; c.font = sp; const b = c.measureText(' SPRINT').width, x = cx - (a + b) / 2;
  c.font = f1; c.fillStyle = '#e10600'; c.fillText('F1', x, y); c.font = sp; c.fillStyle = ink; c.fillText(' SPRINT', x + a, y); c.restore(); }
function sFlag(c, nat, x, y, w, h) { c.save(); try { if (nat && window.F1Flags && window.F1Flags.draw) window.F1Flags.draw(c, nat, x, y, w, h); else throw 0; }
  catch (e) { for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#111' : '#fff'; c.fillRect(x + i * w / 6, y + j * h / 4, w / 6 + 0.6, h / 4 + 0.6); } }
  c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 2; c.strokeRect(x, y, w, h); c.restore(); }
function sOrd(c, k, cx, y, s, fill, stroke) { /* the big "1st" / "2nd" / "3rd" */
  c.save(); c.textBaseline = 'alphabetic'; c.textAlign = 'left'; const n = String(k + 1), sup = ['st', 'nd', 'rd'][k], fa = '900 ' + s + 'px Georgia, "Times New Roman", serif', fb = '900 ' + Math.round(s * 0.4) + 'px Georgia, serif';
  c.font = fa; const w1 = c.measureText(n).width; c.font = fb; const w2 = c.measureText(sup).width, x = cx - (w1 + w2) / 2;
  if (stroke) { c.lineWidth = Math.max(3, s * 0.05); c.strokeStyle = stroke; c.font = fa; c.strokeText(n, x, y); c.font = fb; c.strokeText(sup, x + w1, y - s * 0.46); }
  c.fillStyle = fill; c.font = fa; c.fillText(n, x, y); c.font = fb; c.fillText(sup, x + w1, y - s * 0.46); c.restore(); }
function sGP(c, gp, cx, y, s, ink, maxW) { c.save(); c.font = 'bold ' + s + 'px Arial'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = ink; c.fillText(String(gp || 'GRAND PRIX').toUpperCase(), cx, y, maxW); c.restore(); }
function sRR(c, x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }
/* a region of the canvas (pixels) as uv bounds */
const sReg = (W, H, x0, y0, x1, y1) => [x0 / W, 1 - y1 / H, x1 / W, 1 - y0 / H];
function sMapUV(geo, R, bb) { geo.computeBoundingBox(); const b = bb || geo.boundingBox, uv = geo.attributes.uv, p = geo.attributes.position, sx = b.max.x - b.min.x || 1, sy = b.max.y - b.min.y || 1;
  for (let i = 0; i < p.count; i++) uv.setXY(i, R[0] + (p.getX(i) - b.min.x) / sx * (R[2] - R[0]), R[1] + (p.getY(i) - b.min.y) / sy * (R[3] - R[1])); uv.needsUpdate = true; return geo; }
function sPlane(w, h, R) { return sMapUV(new THREE.PlaneGeometry(w, h), R); }
function sMat(o, opts) { const m = Object.assign({}, o); if (opts.matte && (m.metalness || 0) > 0.3) { m.metalness *= 0.45; m.roughness = Math.min(0.6, (m.roughness || 0.3) + 0.16); } return new THREE.MeshStandardMaterial(m); }
const sAcryl = (op, col) => new THREE.MeshStandardMaterial({ color: col || '#eaf6ff', metalness: 0, roughness: 0.04, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide });
function sRoundRect(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
const sExt = (shape, d, bv) => new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: !!bv, bevelThickness: bv || 0, bevelSize: bv || 0, bevelSegments: 1, curveSegments: 6 });
function sFace(shape, z, R, mat) { const m = new THREE.Mesh(sMapUV(new THREE.ShapeGeometry(shape, 6), R), mat); m.position.z = z; return m; }

/* ---- 2: China 2024 acrylic frame ---- */
function face2(k, gp, nat) { const [cv, c] = sCanvas(512, 900);
  /* the metal plate (0..512 x 0..740) */
  c.fillStyle = sGrad(c, 0, 0, 512, 740, k); c.fillRect(0, 0, 512, 740); sBrush(c, 0, 0, 512, 740, 0.12);
  c.strokeStyle = 'rgba(40,40,46,.55)'; c.lineWidth = 6; sRR(c, 22, 22, 468, 696, 34); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2; sRR(c, 30, 30, 452, 680, 28); c.stroke();
  sLogo(c, 256, 112, 74, '#1b1c20');
  /* the Grand Prix emblem: a round seal with the flag */
  c.save(); c.beginPath(); c.arc(256, 268, 92, 0, 7); c.fillStyle = 'rgba(20,20,24,.85)'; c.fill(); c.lineWidth = 7; c.strokeStyle = sGrad(c, 160, 170, 350, 360, k); c.stroke(); c.beginPath(); c.arc(256, 268, 80, 0, 7); c.clip(); sFlag(c, nat, 166, 214, 180, 112); c.restore();
  c.save(); c.beginPath(); c.arc(256, 268, 80, 0, 7); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.6)'; c.stroke(); c.restore();
  sGP(c, gp, 256, 400, 30, '#26272c', 430);
  sOrd(c, k, 256, 620, 210, k === 1 ? '#3c3f47' : '#2a2216', 'rgba(255,255,255,.65)');
  sGP(c, 'SPRINT', 256, 686, 26, 'rgba(30,30,34,.8)', 400);
  /* the base label (0..512 x 760..900): red F1 + black SPRINT on clear */
  c.clearRect(0, 745, 512, 155); sLogo(c, 256, 860, 88, '#111');
  const t = sTex(cv); return { t, plate: sReg(512, 900, 0, 0, 512, 740), base: sReg(512, 900, 0, 760, 512, 900) }; }
function build2(k, gp, nat, opts, T) { const g = new THREE.Group(), FW = 0.17, FH = 0.24, FD = 0.022, BH = 0.05;
  const frame = new THREE.Mesh(sExt(sRoundRect(FW, FH, 0.026), FD, 0.003), [sAcryl(0.16), sAcryl(0.55, '#d8f0ff')]); frame.position.set(0, BH - 0.012 + FH / 2, -FD / 2); g.add(frame);
  const ps = sRoundRect(0.128, 0.186, 0.012), plate = new THREE.Mesh(sExt(ps, 0.004, 0), sMat({ color: SPR_METAL[k], metalness: 0.85, roughness: 0.3 }, opts)); plate.position.set(0, frame.position.y, -0.002); g.add(plate);
  const pf = sFace(ps, 0.0025, T.plate, sMat({ map: T.t, metalness: opts.matte ? 0.1 : 0.55, roughness: 0.32 }, {})); pf.position.y = frame.position.y; g.add(pf);
  const scr = sMat({ color: '#e6e8ee', metalness: 1, roughness: 0.18 }, opts), sg = new THREE.CylinderGeometry(0.0065, 0.0065, FD + 0.006, 12); sg.rotateX(Math.PI / 2);
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(q => { const m = new THREE.Mesh(sg, scr); m.position.set(q[0] * (FW / 2 - 0.016), frame.position.y + q[1] * (FH / 2 - 0.016), 0); g.add(m); });
  /* the angled acrylic base: side profile extruded across */
  const pr = new THREE.Shape([new THREE.Vector2(-0.04, 0), new THREE.Vector2(0.045, 0), new THREE.Vector2(0.026, BH), new THREE.Vector2(-0.04, BH)]), bg = sExt(pr, 0.2, 0.002); bg.rotateY(Math.PI / 2); bg.translate(-0.1, 0, 0);
  const base = new THREE.Mesh(bg, [sAcryl(0.22), sAcryl(0.6, '#d8f0ff')]); g.add(base);
  const lab = new THREE.Mesh(sPlane(0.17, 0.034, T.base), new THREE.MeshBasicMaterial({ map: T.t, transparent: true, alphaTest: 0.08 })); lab.rotation.x = -Math.atan2(0.019, BH); lab.position.set(0, BH / 2 + 0.002, 0.0365); g.add(lab);
  return g; }

/* ---- 3: Qatar 2023 twisted X + diamond ---- */
function face3(k, gp, nat) { const [cv, c] = sCanvas(512, 680);
  /* the diamond face (0..512 x 0..512), drawn upright then the diamond is the square turned 45 degrees */
  c.fillStyle = '#0c0c0f'; c.fillRect(0, 0, 512, 512); const gl = c.createLinearGradient(0, 0, 512, 512); gl.addColorStop(0, 'rgba(255,255,255,.16)'); gl.addColorStop(0.45, 'rgba(255,255,255,0)'); c.fillStyle = gl; c.fillRect(0, 0, 512, 512);
  c.save(); c.translate(256, 256); c.rotate(Math.PI / 4); c.strokeStyle = '#e10600'; c.lineWidth = 6; c.strokeRect(-150, -150, 300, 300); c.strokeStyle = 'rgba(220,224,232,.8)'; c.lineWidth = 2; c.strokeRect(-140, -140, 280, 280); c.restore();
  sLogo(c, 256, 214, 66, '#ffffff');
  sFlag(c, nat, 206, 246, 100, 64); sGP(c, gp, 256, 352, 22, '#d9dbe2', 250);
  c.font = 'bold 18px Arial'; c.fillStyle = sGrad(c, 200, 370, 312, 400, k); c.textAlign = 'center'; c.fillText(['WINNER', '2ND PLACE', '3RD PLACE'][k], 256, 394);
  /* the place number on the base (0..256 x 520..680) */
  c.fillStyle = '#0c0c0f'; c.fillRect(0, 520, 256, 160); c.font = '900 130px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineWidth = 5; c.strokeStyle = SPR_TINT[k][2]; c.strokeText(String(k + 1), 128, 650); c.fillStyle = sGrad(c, 80, 540, 176, 660, k); c.fillText(String(k + 1), 128, 650);
  return { t: sTex(cv), dia: sReg(512, 680, 0, 0, 512, 512), num: sReg(512, 680, 0, 520, 256, 680) }; }
function build3(k, gp, nat, opts, T) { const g = new THREE.Group(), BH = 0.034, BR = 0.066, SH = 0.15;
  const blk = sMat({ color: '#0d0d10', metalness: 0.5, roughness: 0.18 }, opts), chrome = sMat({ color: '#eef0f4', metalness: 1, roughness: 0.1 }, opts);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(BR * 0.94, BR, BH, 8, 1, false, Math.PI / 8), blk); base.position.y = BH / 2; g.add(base);
  const fw = 2 * BR * 0.97 * Math.sin(Math.PI / 8); const num = new THREE.Mesh(sPlane(fw * 0.92, BH * 0.86, T.num), new THREE.MeshStandardMaterial({ map: T.t, metalness: opts.matte ? 0.1 : 0.6, roughness: 0.3 }));
  num.position.set(0, BH / 2, BR * 0.97 * Math.cos(Math.PI / 8) + 0.0012); num.rotation.x = -0.03; g.add(num);
  /* the stem: two chrome blades crossed in an X, twisted a quarter turn and pinched in the middle */
  for (let q = 0; q < 2; q++) { const sg = new THREE.BoxGeometry(0.05, SH, 0.006, 1, 16, 1), p = sg.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = y / SH + 0.5, a = t * Math.PI / 2 + q * Math.PI / 2, s = 0.45 + 0.55 * Math.abs(2 * t - 1), x = p.getX(i) * s, z = p.getZ(i);
      p.setXYZ(i, x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a)); } sg.computeVertexNormals();
    const m = new THREE.Mesh(sg, chrome); m.position.y = BH + SH / 2; g.add(m); }
  /* the black diamond on top, its lower tip on the stem */
  const D = 0.058, ds = new THREE.Shape([new THREE.Vector2(0, -D), new THREE.Vector2(D, 0), new THREE.Vector2(0, D), new THREE.Vector2(-D, 0)]);
  const dy = BH + SH + D - 0.012, dia = new THREE.Mesh(sExt(ds, 0.012, 0.003), [blk, chrome]); dia.position.set(0, dy, -0.006); g.add(dia);
  const bb = new THREE.Box3(new THREE.Vector3(-D, -D, 0), new THREE.Vector3(D, D, 0));
  const f = new THREE.Mesh(sMapUV(new THREE.ShapeGeometry(ds), T.dia, bb), new THREE.MeshStandardMaterial({ map: T.t, metalness: 0.2, roughness: 0.15 })); f.position.set(0, dy, 0.0095); g.add(f);
  return g; }

/* ---- 4: Brazil 2023 acrylic V + hexagon medal on a ribbon ---- */
function face4(k, gp, nat) { const [cv, c] = sCanvas(512, 768);
  /* the medal face (0..512 x 0..512): a hexagon */
  c.fillStyle = sGrad(c, 0, 0, 512, 512, k); c.fillRect(0, 0, 512, 512); sBrush(c, 0, 0, 512, 512, 0.1);
  c.save(); c.translate(256, 256); c.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; c.lineTo(Math.cos(a) * 214, Math.sin(a) * 214); } c.closePath(); c.lineWidth = 8; c.strokeStyle = SPR_TINT[k][2]; c.stroke(); c.restore();
  sOrd(c, k, 256, 266, 170, '#24252a', 'rgba(255,255,255,.6)'); sLogo(c, 256, 330, 50, '#24252a');
  sFlag(c, nat, 214, 352, 84, 54); sGP(c, gp, 256, 440, 22, '#2a2b30', 300);
  /* the base label (0..400 x 520..640) */
  c.clearRect(0, 512, 512, 256); sLogo(c, 200, 612, 74, '#111');
  /* the ribbon (416..512 x 520..768): the host flag's colours down its length */
  c.save(); c.translate(416, 768); c.rotate(-Math.PI / 2); sFlag(c, nat, 0, 0, 248, 96); c.restore();
  c.fillStyle = 'rgba(10,30,90,.55)'; c.fillRect(416, 520, 18, 248); c.fillRect(494, 520, 18, 248);
  return { t: sTex(cv), med: sReg(512, 768, 0, 0, 512, 512), base: sReg(512, 768, 0, 530, 400, 650), rib: sReg(512, 768, 416, 520, 512, 768) }; }
function build4(k, gp, nat, opts, T) { const g = new THREE.Group(), BH = 0.04, TW = 0.16, BW = 0.07, VH = 0.2, BAR = 0.013;
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.17, BH, 0.07), [sAcryl(0.6, '#d8f0ff'), sAcryl(0.6, '#d8f0ff'), sAcryl(0.5, '#e6f6ff'), sAcryl(0.3), sAcryl(0.22), sAcryl(0.22)]); base.position.y = BH / 2; g.add(base);
  const lab = new THREE.Mesh(sPlane(0.15, 0.045, T.base), new THREE.MeshBasicMaterial({ map: T.t, transparent: true, alphaTest: 0.08 })); lab.position.set(0, BH / 2, 0.0352); g.add(lab);
  /* the V frame: a trapezoid outline (wide at the top), clear acrylic */
  const o = new THREE.Shape([new THREE.Vector2(-BW / 2, 0), new THREE.Vector2(BW / 2, 0), new THREE.Vector2(TW / 2, VH), new THREE.Vector2(-TW / 2, VH)]);
  const ih = new THREE.Path([new THREE.Vector2(-BW / 2 + BAR * 0.8, BAR * 1.6), new THREE.Vector2(-TW / 2 + BAR * 1.15, VH - BAR), new THREE.Vector2(TW / 2 - BAR * 1.15, VH - BAR), new THREE.Vector2(BW / 2 - BAR * 0.8, BAR * 1.6)]); o.holes.push(ih);
  const fr = new THREE.Mesh(sExt(o, 0.014, 0.002), [sAcryl(0.2), sAcryl(0.7, '#d4eeff')]); fr.position.set(0, BH - 0.006, -0.007); g.add(fr);
  /* the medal: a hexagon disc on a ribbon from the frame's top corners */
  const MR = 0.044, my = BH + VH * 0.36, edge = sMat({ color: SPR_METAL[k], metalness: 0.9, roughness: 0.25 }, opts);
  const hx = new THREE.CylinderGeometry(MR, MR, 0.005, 6); hx.rotateX(Math.PI / 2); const md = new THREE.Mesh(hx, edge); md.position.set(0, my, 0.004); g.add(md);
  const cg = new THREE.CircleGeometry(MR * 0.985, 6); const mf = new THREE.Mesh(sMapUV(cg, T.med, new THREE.Box3(new THREE.Vector3(-MR, -MR, 0), new THREE.Vector3(MR, MR, 0))), sMat({ map: T.t, metalness: 0.55, roughness: 0.3 }, opts)); mf.position.set(0, my, 0.0068); g.add(mf);
  const rm = new THREE.MeshStandardMaterial({ map: T.t, metalness: 0, roughness: 0.6, side: THREE.DoubleSide }), topY = BH + VH - 0.022;
  [-1, 1].forEach(sx => { const x0 = sx * (TW / 2 - 0.03), y0 = topY, x1 = sx * 0.009, y1 = my + MR * 0.85, len = Math.hypot(x1 - x0, y1 - y0);
    const r = new THREE.Mesh(sPlane(0.016, len, T.rib), rm); r.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0.0015); r.rotation.z = Math.atan2(-(x1 - x0), y1 - y0); g.add(r); });
  return g; }

/* ---- 5: our own, the carbon steering wheel ---- */
function wheelShape() { const s = new THREE.Shape(); s.moveTo(-0.055, 0.052); s.lineTo(0.055, 0.052); s.quadraticCurveTo(0.08, 0.052, 0.088, 0.03);
  s.lineTo(0.1, -0.02); s.quadraticCurveTo(0.106, -0.05, 0.085, -0.058); s.quadraticCurveTo(0.064, -0.064, 0.058, -0.044); s.lineTo(0.05, -0.032); s.quadraticCurveTo(0, -0.022, -0.05, -0.032);
  s.lineTo(-0.058, -0.044); s.quadraticCurveTo(-0.064, -0.064, -0.085, -0.058); s.quadraticCurveTo(-0.106, -0.05, -0.1, -0.02); s.lineTo(-0.088, 0.03); s.quadraticCurveTo(-0.08, 0.052, -0.055, 0.052); return s; }
function face5(k, gp, nat) { const W = 640, H = 352, [cv, c] = sCanvas(W, H); sCarbon(c, 0, 0, W, H, 16);
  /* grips: rubber at both ends */
  c.fillStyle = 'rgba(24,24,28,.92)'; c.fillRect(0, 60, 96, 300); c.fillRect(W - 96, 60, 96, 300);
  /* shift lights */
  for (let i = 0; i < 15; i++) { const x = 182 + i * 19.6; c.beginPath(); c.arc(x, 26, 7, 0, 7); c.fillStyle = i < 5 ? '#27e05a' : i < 10 ? '#ff2a2a' : '#3a7bff'; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.5)'; c.stroke(); }
  /* the display */
  sRR(c, 196, 50, 248, 168, 12); c.fillStyle = '#05070c'; c.fill(); c.lineWidth = 5; c.strokeStyle = SPR_METAL[k]; c.stroke();
  sLogo(c, 320, 92, 34, '#ffffff');
  c.font = '900 italic 82px Arial'; c.textAlign = 'center'; c.fillStyle = sGrad(c, 260, 110, 380, 190, k); c.fillText('P' + (k + 1), 320, 178);
  sFlag(c, nat, 222, 188, 38, 24); sGP(c, gp, 336, 207, 15, '#aeb4c2', 160);
  /* buttons and rotaries */
  [[150, 92, '#e10600'], [150, 150, '#ffd400'], [150, 208, '#1e5bd8'], [490, 92, '#14a04a'], [490, 150, '#ff7a00'], [490, 208, '#f4f4f0']].forEach(b => { c.beginPath(); c.arc(b[0], b[1], 16, 0, 7); c.fillStyle = b[2]; c.fill(); c.lineWidth = 3; c.strokeStyle = '#000'; c.stroke(); c.beginPath(); c.arc(b[0] - 4, b[1] - 5, 5, 0, 7); c.fillStyle = 'rgba(255,255,255,.45)'; c.fill(); });
  [[240, 270], [320, 285], [400, 270]].forEach(r => { c.beginPath(); c.arc(r[0], r[1], 24, 0, 7); c.fillStyle = '#2c2f36'; c.fill(); c.lineWidth = 4; c.strokeStyle = SPR_METAL[k]; c.stroke(); c.beginPath(); c.moveTo(r[0], r[1]); c.lineTo(r[0], r[1] - 20); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(); });
  return { t: sTex(cv), all: [0, 0, 1, 1] }; }
function build5(k, gp, nat, opts, T) { const g = new THREE.Group(), sh = wheelShape();
  const carbon = sMat({ color: '#1a1b20', metalness: 0.3, roughness: 0.3 }, opts), rim = sMat({ color: SPR_METAL[k], metalness: 0.9, roughness: 0.24 }, opts), chrome = sMat({ color: '#e8eaef', metalness: 1, roughness: 0.14 }, opts);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.02, 32), sMat({ color: '#101114', metalness: 0.4, roughness: 0.3 }, opts)); base.position.y = 0.01; g.add(base);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.003, 6, 40), rim); ring.rotation.x = Math.PI / 2; ring.position.y = 0.02; g.add(ring);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.012, 0.11, 14), chrome); col.position.set(0, 0.07, -0.012); col.rotation.x = -0.22; g.add(col);
  const wg = new THREE.Group(); wg.position.set(0, 0.13, 0.0); wg.rotation.x = -0.24; g.add(wg);
  const body = new THREE.Mesh(sExt(sh, 0.018, 0.003), [carbon, rim]); body.position.z = -0.009; wg.add(body);
  wg.add(sFace(sh, 0.0122, T.all, sMat({ map: T.t, metalness: 0.25, roughness: 0.32 }, opts)));
  return g; }

/* ---- 6: our own, the mini rear wing ---- */
function face6(k, gp, nat) { const [cv, c] = sCanvas(512, 440);
  /* main plane (0..512 x 0..150): carbon, F1 SPRINT */
  sCarbon(c, 0, 0, 512, 150, 14); c.fillStyle = '#e10600'; c.fillRect(0, 0, 512, 10); c.fillRect(0, 140, 512, 10); sLogo(c, 256, 104, 84, '#ffffff');
  /* the upper element (0..512 x 160..250): the place in metal */
  c.fillStyle = sGrad(c, 0, 160, 0, 250, k); c.fillRect(0, 160, 512, 90); sBrush(c, 0, 160, 512, 90, 0.12);
  c.font = '900 italic 60px Arial'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = '#1b1c20'; c.fillText(['1ST PLACE', '2ND PLACE', '3RD PLACE'][k], 256, 228, 480);
  /* the block's front (0..512 x 260..440): flag + Grand Prix */
  sCarbon(c, 0, 260, 512, 180, 14); sFlag(c, nat, 40, 300, 120, 78); sGP(c, gp, 330, 330, 30, '#ffffff', 320); sGP(c, 'SPRINT', 330, 380, 34, '#e10600', 320);
  return { t: sTex(cv), main: sReg(512, 440, 0, 0, 512, 150), flap: sReg(512, 440, 0, 160, 512, 250), blk: sReg(512, 440, 0, 260, 512, 440) }; }
function build6(k, gp, nat, opts, T) { const g = new THREE.Group(), WW = 0.15, PY = 0.112;
  const carbon = sMat({ color: '#17181c', metalness: 0.3, roughness: 0.32 }, opts), metal = sMat({ color: SPR_METAL[k], metalness: 0.9, roughness: 0.24 }, opts), chrome = sMat({ color: '#e8eaef', metalness: 1, roughness: 0.14 }, opts);
  const blk = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.06), carbon); blk.position.y = 0.02; g.add(blk);
  const bf = new THREE.Mesh(sPlane(0.116, 0.038, T.blk), new THREE.MeshStandardMaterial({ map: T.t, metalness: 0.2, roughness: 0.35 })); bf.position.set(0, 0.02, 0.0302); g.add(bf);
  /* twin swan-neck pillars, from the block up and over to the back of the main plane */
  const ns = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.012, 0), new THREE.Vector2(0.006, 0.05), new THREE.Vector2(-0.012, 0.074), new THREE.Vector2(-0.024, 0.074), new THREE.Vector2(-0.008, 0.048)]), ng = sExt(ns, 0.004, 0); ng.rotateY(-Math.PI / 2);
  [-1, 1].forEach(sx => { const m = new THREE.Mesh(ng, chrome); m.position.set(sx * 0.02 + 0.002, 0.04, -0.012); g.add(m); });
  /* the main plane (leaning back, its face to the camera) and the fixed upper element just above it */
  const mp = new THREE.Group(); mp.position.set(0, PY, 0.004); mp.rotation.x = -0.32; g.add(mp);
  mp.add(new THREE.Mesh(new THREE.BoxGeometry(WW, 0.04, 0.006), carbon)); const mf = new THREE.Mesh(sPlane(WW, 0.04, T.main), new THREE.MeshStandardMaterial({ map: T.t, metalness: 0.25, roughness: 0.3 })); mf.position.z = 0.0032; mp.add(mf);
  const fp = new THREE.Group(); fp.position.set(0, PY + 0.034, -0.002); fp.rotation.x = -0.4; g.add(fp);
  fp.add(new THREE.Mesh(new THREE.BoxGeometry(WW, 0.026, 0.005), metal)); const ff = new THREE.Mesh(sPlane(WW, 0.026, T.flap), sMat({ map: T.t, metalness: 0.55, roughness: 0.3 }, opts)); ff.position.z = 0.0027; fp.add(ff);
  /* the endplates: tall, cut away at the front, the flag's metal */
  const ep = new THREE.Shape([new THREE.Vector2(-0.034, -0.04), new THREE.Vector2(0.022, -0.04), new THREE.Vector2(0.03, 0.03), new THREE.Vector2(0.018, 0.064), new THREE.Vector2(-0.03, 0.068), new THREE.Vector2(-0.04, 0.02)]), eg = sExt(ep, 0.004, 0.001); eg.rotateY(Math.PI / 2);
  [-1, 1].forEach(sx => { const m = new THREE.Mesh(eg, metal); m.position.set(sx * (WW / 2 + 0.0025) - 0.002, PY, 0.0); g.add(m); });
  return g; }

const SPR_BUILD = [null, [face2, build2], [face3, build3], [face4, build4], [face5, build5], [face6, build6]];
function buildSprintN(n, place, gp, opts) { const k = sprK(place), nat = opts.nat || '', key = n + '|' + k + '|' + gp + '|' + nat, B = SPR_BUILD[n - 1];
  let T = sprTex2.get(key); if (!T) { T = B[0](k, gp, nat); sprTex2.set(key, T); }
  const inner = B[1](k, gp, nat, opts, T), g = new THREE.Group(); inner.scale.setScalar(SPR_SC[k]);
  if (opts.stand === false) inner.position.y = -0.05 * SPR_SC[k]; /* held in the hand by its base */
  g.add(inner); g.userData.sprint = true; g.userData.design = n; g.userData.plate = inner; return g; }
/* s31d: opts.n = the design (1..6, sprintNo), opts.nat = the host country (the flag on designs 2-6); no n / n = 1 = the belt buckle, built as before */
export function makeSprintTrophy(place, gp, opts = {}) {
  const sn = opts.n | 0; if (sn >= 2 && sn <= 6) return buildSprintN(sn, place, gp, opts);
  const g = new THREE.Group(), out = buckleOutline(), shape = new THREE.Shape(out);
  const mt = opts.matte ? 0.4 : 1; /* matte: a scene without an environment map (the trophy hall) */
  const silver = new THREE.MeshStandardMaterial({ color: '#c9ccd4', metalness: 0.9 * mt, roughness: opts.matte ? 0.45 : 0.25 }), goldM = new THREE.MeshStandardMaterial({ color: '#d9ad48', metalness: 0.95 * mt, roughness: opts.matte ? 0.4 : 0.22 });
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 4 }), silver);
  const face = new THREE.ShapeGeometry(shape, 1), uv = face.attributes.uv, pos = face.attributes.position;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / SPR_W + 0.5, pos.getY(i) / SPR_H + 0.5);
  const fm = new THREE.Mesh(face, new THREE.MeshStandardMaterial({ map: sprintFace(place, gp), metalness: opts.matte ? 0.05 : 0.35, roughness: opts.matte ? 0.55 : 0.34 })); fm.position.z = 0.0155;
  const plate = new THREE.Group(); plate.add(body); plate.add(fm);
  if (!opts.lod) { const curve = new THREE.CatmullRomCurve3(out.map(p => new THREE.Vector3(p.x * 0.985, p.y * 0.985, 0.0155)), true);
    plate.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 120, 0.0035, 5, true), goldM)); }
  if (opts.stand === false) { g.add(plate); g.userData.sprint = true; g.userData.plate = plate; return g; } /* held in the hand: the plate alone */
  /* upright on a small black angled stand, leaning back a little */
  plate.position.set(0, SPR_H / 2 + 0.036, 0); plate.rotation.x = -0.18; g.add(plate);
  const blk = new THREE.MeshStandardMaterial({ color: '#111216', metalness: 0.4, roughness: 0.45 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(SPR_W * 0.7, 0.012, 0.09), blk); base.position.set(0, 0.006, 0.0); g.add(base);
  const strut = new THREE.Mesh(new THREE.BoxGeometry(SPR_W * 0.5, 0.11, 0.008), blk); strut.position.set(0, 0.06, -0.035); strut.rotation.x = 0.45; g.add(strut);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(SPR_W * 0.7, 0.02, 0.01), blk); lip.position.set(0, 0.016, 0.04); g.add(lip);
  g.userData.sprint = true; g.userData.plate = plate; return g;
}

/* ---------- s29d: HIS OWN TROPHY for each of his own tracks, designed in the track builder (CUSTOMIZE > TROPHY), saved as def.cust.trophy ---------- */
/* shape cup | outline | wheel | helmet | tyre | crystal | plate; metal gold | silver | chrome | bronze | carbon | clear; base black | white | wood | marble | carbon;
   acc = accent colour; text = engraved line ('' = the track's name); h = s | n | t (height). A track with no trophy keeps the GENERIC cup. Built in cm like the rest. */
export const CT = { shapes: ['cup', 'outline', 'wheel', 'helmet', 'tyre', 'crystal', 'plate', 'draw'], metals: ['gold', 'silver', 'chrome', 'bronze', 'carbon', 'clear'], bases: ['black', 'white', 'wood', 'marble', 'carbon'],
  acc: ['#e10600', '#f2c230', '#1f5fd6', '#14a04a', '#ff7a00', '#7b3fe4', '#f4f4f0', '#16161a'], h: ['s', 'n', 't'] };
/* s29e: the designer grew (draw your own body, parts, a look per part, 3 engraved lines). The new fields are stored flat in the same object and only
   when they differ from CT2 (then v = 2), so an s29d design ({v:1,...}) normalises to exactly the same object and builds the same trophy.
   dm outline | profile, dp = his drawing as [x, y, x, y...] in 0..1 (y up; profile: x = radius 0..1), max 64 points, mir = mirrored outline (dp = the right half),
   th = thickness 1..5; pb base tier | round | square | stepped | plinth, bh = base height x; stem std | none | thin | thick | twist; hnd auto | none | classic | wings;
   top none | star | car | helmet | wheel | laurel | flag | num (tn = the number); bs / ts = body / topper size x; bm = body colour (#hex, '' = metal);
   sm / tm = stem / topper metal or #hex ('' = like the body); pm = base colour (#hex, '' = base); fin shiny | brushed | matte; gem 0 | 1, gc = gem colour; t2 / t3 = lines 2-3; font block | race | classic */
export const CT2 = { dm: 'outline', dp: null, dpo: 0, dpm: 0, mir: 0, th: 2.5, pb: 'tier', bh: 1, stem: 'std', hnd: 'auto', top: 'none', tn: '1', bs: 1, ts: 1, bm: '', sm: '', pm: '', tm: '', fin: 'shiny', gem: 0, gc: '', t2: '', t3: '', font: 'block' };
export const CTL2 = { dm: ['outline', 'profile'], pb: ['tier', 'round', 'square', 'stepped', 'plinth'], stem: ['std', 'none', 'thin', 'thick', 'twist'], hnd: ['auto', 'none', 'classic', 'wings'], top: ['none', 'star', 'car', 'helmet', 'wheel', 'laurel', 'flag', 'num'], fin: ['shiny', 'brushed', 'matte'], font: ['block', 'race', 'classic'] };
function ct2Fields(t, metals) { const hex = v => /^#[0-9a-f]{6}$/i.test(v || '') ? String(v).toLowerCase() : '', txt = v => String(v || '').replace(/[\u0000-\u001f<>]/g, '').slice(0, 24);
  const num = (v, a, b, d) => { v = +v; return isFinite(v) && v !== 0 ? Math.round(Math.min(b, Math.max(a, v)) * 100) / 100 : d; }, pk = k => CTL2[k].indexOf(t[k]) >= 0 ? t[k] : CT2[k], mt = v => metals.indexOf(v) >= 0 ? v : hex(v);
  let dp = null; const q3 = v => Math.round(Math.min(1, Math.max(0, +v || 0)) * 1000) / 1000; if (Array.isArray(t.dp) && Array.isArray(t.dp[0])) { dp = t.dp.filter(Array.isArray).slice(0, 8).map(s => { const a = s.slice(0, 128).map(q3); if (a.length % 2) a.pop(); return a; }).filter(a => a.length >= 4); if (!dp.length) dp = null; } /* s29f: strokes */
  else if (Array.isArray(t.dp) && t.dp.length >= 6) { dp = t.dp.slice(0, 128).map(q3); if (dp.length % 2) dp.pop(); }
  const msk = v => dp && Array.isArray(dp[0]) ? (+v | 0) & ((1 << dp.length) - 1) : 0;
  const v = { dm: pk('dm'), dp, dpo: msk(t.dpo), dpm: msk(t.dpm), mir: t.mir ? 1 : 0, th: num(t.th, 1, 5, 2.5), pb: pk('pb'), bh: num(t.bh, 0.6, 2, 1), stem: pk('stem'), hnd: pk('hnd'), top: pk('top'), tn: String(t.tn || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 2) || '1',
    bs: num(t.bs, 0.6, 1.6, 1), ts: num(t.ts, 0.5, 2, 1), bm: hex(t.bm), sm: mt(t.sm), pm: hex(t.pm), tm: mt(t.tm), fin: pk('fin'), gem: t.gem ? 1 : 0, gc: hex(t.gc), t2: txt(t.t2), t3: txt(t.t3), font: pk('font') };
  Object.keys(v).forEach(k => { if (k === 'dp' ? !v.dp : v[k] === CT2[k]) delete v[k]; }); return v; }
export function ctNorm(t) { if (!t || typeof t !== 'object') return null; const pick = (a, v, d) => a.indexOf(v) >= 0 ? v : d;
  const r = { v: 1, shape: pick(CT.shapes, t.shape, 'cup'), metal: pick(CT.metals, t.metal, 'gold'), base: pick(CT.bases, t.base, 'black'), acc: /^#[0-9a-f]{6}$/i.test(t.acc || '') ? t.acc.toLowerCase() : '#e10600',
    text: String(t.text || '').replace(/[\u0000-\u001f<>]/g, '').slice(0, 24), h: pick(CT.h, t.h, 'n') };
  const x = ct2Fields(t, CT.metals); if (Object.keys(x).length) { r.v = 2; Object.assign(r, x); } return r; }
const CT_METAL = { gold: 'gold', silver: 'silver', chrome: 'chrome', bronze: 'bronze', carbon: 'ctcarbon', clear: 'ctclear' };
const CT_BASE = { black: 'gloss', white: 'white', wood: 'wood', marble: 'ctmarble', carbon: 'ctcarbon' };
const CT_PLATE = { gold: ['#e9c766', '#3a2a06'], silver: ['#d8dce3', '#1d2026'], chrome: ['#eef0f4', '#16181c'], bronze: ['#c98a4c', '#2a1606'], carbon: ['#1a1b20', '#e8e8ec'], clear: ['#d8dce3', '#1d2026'] };
Object.assign(extra, {
  ctcarbon: () => new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#ffffff', shininess: 150, envMap: env(), combine: THREE.MixOperation, reflectivity: 0.16, map: (() => { const t = tex(64, 64, (c, w, h) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { c.fillStyle = (x + y) % 2 ? '#15161a' : '#2c2e35'; c.fillRect(x * 4, y * 4, 4, 4); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t; })() }),
  ctclear: () => new THREE.MeshPhongMaterial({ color: '#e8f4ff', specular: '#ffffff', shininess: 240, envMap: envT('#eaf6ff'), combine: THREE.MixOperation, reflectivity: 0.55, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
  ctblock: () => new THREE.MeshPhongMaterial({ color: '#dff0ff', specular: '#ffffff', shininess: 240, envMap: envT('#eaf6ff'), combine: THREE.MixOperation, reflectivity: 0.5, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }),
  ctvisor: () => new THREE.MeshPhongMaterial({ color: '#07070b', specular: '#3a3a44', shininess: 30, envMap: envT('#8fb0ff'), combine: THREE.MixOperation, reflectivity: 0.22 }),
  ctetch: () => new THREE.MeshBasicMaterial({ color: '#f4fbff', transparent: true, opacity: 0.85 }),
  ctscreen: () => new THREE.MeshBasicMaterial({ map: tex(128, 64, (c, w, h) => { c.fillStyle = '#05070a'; c.fillRect(0, 0, w, h); c.fillStyle = '#1e2a3a'; c.fillRect(4, 4, w - 8, h - 8); c.fillStyle = '#ffffff'; c.font = '900 40px Arial'; c.textAlign = 'center'; c.fillText('1', w / 2, 46); c.fillStyle = '#3ddc84'; c.font = '700 11px Arial'; c.fillText('P1', 20, 20); c.fillStyle = '#ffd23a'; c.fillText('WIN', w - 22, 20); }) }),
  ctmarble: () => new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#ffffff', shininess: 120, envMap: env(), combine: THREE.MixOperation, reflectivity: 0.1, map: tex(128, 128, (c, w, h) => { c.fillStyle = '#eceae6'; c.fillRect(0, 0, w, h); let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 14; i++) { c.strokeStyle = i % 3 ? 'rgba(120,118,125,.35)' : 'rgba(70,68,80,.45)'; c.lineWidth = 0.6 + r() * 1.6; c.beginPath(); let x = r() * w, y = 0; c.moveTo(x, y); while (y < h) { x += (r() - 0.5) * 26; y += 6 + r() * 12; c.lineTo(x, y); } c.stroke(); } }) })
});
/* the engraved plate: one canvas per text / metal / place (cached like every material; old ones are dropped past 48) */
const ENG = [];
function engMat(text, metal, k) { const key = 'cteng|' + metal + '|' + k + '|' + text; if (MC.has(key)) return key; const [bg, fg] = CT_PLATE[metal] || CT_PLATE.gold;
  const m = new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#ffffff', shininess: 110, envMap: env(), combine: THREE.MixOperation, reflectivity: 0.12, map: tex(512, 128, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, bg); g.addColorStop(0.5, '#ffffff'); g.addColorStop(0.52, bg); g.addColorStop(1, bg); c.fillStyle = bg; c.fillRect(0, 0, w, h); c.globalAlpha = 0.25; c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalAlpha = 1;
    c.strokeStyle = fg; c.globalAlpha = 0.6; c.lineWidth = 3; c.strokeRect(7, 7, w - 14, h - 14); c.globalAlpha = 1; c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    const t = String(text || '').toUpperCase(); let fs = 56; c.font = '900 ' + fs + 'px Arial'; while (fs > 22 && c.measureText(t).width > w - 40) { fs -= 2; c.font = '900 ' + fs + 'px Arial'; } c.fillText(t, w / 2, 52);
    c.font = '700 22px Arial'; c.globalAlpha = 0.85; c.fillText(['WINNER', '2ND PLACE', '3RD PLACE'][k] || 'WINNER', w / 2, 100); }) });
  MC.set(key, m); ENG.push(key); while (ENG.length > 48) { const old = ENG.shift(); const om = MC.get(old); MC.delete(old); if (om) { if (om.map) om.map.dispose(); om.dispose(); } } return key; }
/* his track's line in cm, fitted to `size` on its longest side (x right, y up), from the def's own points */
function ptsOutline(pts, n = 120) { if (!pts || pts.length < 16) return null; let a = []; for (let i = 0; i < pts.length; i += 2) a.push([pts[i], -pts[i + 1]]); const st = Math.max(1, Math.floor(a.length / n)); a = a.filter((_, i) => i % st === 0);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; a.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }); const s = 1 / Math.max(x1 - x0, y1 - y0, 1e-6);
  const o = a.map(([x, y]) => [(x - (x0 + x1) / 2) * s, (y - (y0 + y1) / 2) * s]); return area(o) < 0 ? o.reverse() : o; }
const fitCM = (o, size) => o.map(([x, y]) => [x * size, y * size]);
/* s29e: materials for the new look options (cached in MC like every material; the free colours / finishes / gems / numbers drop the oldest past 64) */
const CTX = [];
function ctKeep(key, make) { if (MC.has(key)) return key; MC.set(key, make()); CTX.push(key); while (CTX.length > 64) { const old = CTX.shift(), om = MC.get(old); MC.delete(old); if (om) { if (om.map && /^ctnum/.test(old)) om.map.dispose(); om.dispose(); } } return key; }
let BRUSH = null;
function brushTex() { if (BRUSH) return BRUSH; BRUSH = tex(16, 128, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); let s = 11; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; for (let y = 0; y < h; y++) { c.fillStyle = 'rgba(70,70,76,' + (0.04 + r() * 0.16) + ')'; c.fillRect(0, y, w, 1); } }); BRUSH.wrapS = BRUSH.wrapT = THREE.RepeatWrapping; BRUSH.repeat.set(1, 6); return BRUSH; }
/* a part's metal: a metal name or a free #hex (metallic paint), with the finish (shiny = the s29d material itself) */
function ctMat(v, fin) { let key = /^#/.test(v || '') ? ctKeep('ctcol|' + v, () => metalMix(v, 0.38, 100, '#000')) : CT_METAL[v] || 'gold';
  if (!fin || fin === 'shiny' || key === 'ctclear') return key;
  return ctKeep('ctfin|' + fin + '|' + key, () => { const m = mat(key).clone(); if (fin === 'matte') { m.shininess = 6; m.specular = new THREE.Color('#2a2a2a'); if (m.reflectivity != null) m.reflectivity *= 0.12; }
    else { m.shininess = Math.min(m.shininess, 45); if (m.reflectivity != null) m.reflectivity *= 0.5; if (!m.map) m.map = brushTex(); } m.needsUpdate = true; return m; }); }
const ctPaint = hex => ctKeep('ctpaint|' + hex, () => new THREE.MeshPhongMaterial({ color: hex, specular: '#9a9a9a', shininess: 80 }));
const ctGem = hex => ctKeep('ctgem|' + hex, () => { const c = new THREE.Color(hex); return new THREE.MeshPhongMaterial({ color: c, specular: '#ffffff', shininess: 250, emissive: c.clone().multiplyScalar(0.28), envMap: env(), combine: THREE.MixOperation, reflectivity: 0.3, flatShading: true }); });
const ctNum = (n, hex) => ctKeep('ctnum|' + n + '|' + hex, () => new THREE.MeshBasicMaterial({ transparent: true, map: tex(128, 128, (c, w, h) => { c.fillStyle = hex; c.textAlign = 'center'; c.textBaseline = 'middle'; let fs = 92; c.font = '900 ' + fs + 'px Arial'; while (fs > 30 && c.measureText(n).width > 100) { fs -= 4; c.font = '900 ' + fs + 'px Arial'; } c.fillText(n, w / 2, h / 2 + 5); }) }));
/* the engraved plate with up to 3 lines and a font (s29e); a v1 plate (one line, block font, the standard size) still uses engMat */
const CT_FONT = { block: s => '900 ' + s + 'px Arial', race: s => 'italic 700 ' + s + 'px TW, Arial', classic: s => 'italic 700 ' + s + 'px Georgia, "Times New Roman", serif' };
function engMat2(lines, font, metal, k, wcm, hcm) { const fl = font === 'race' && document.fonts && document.fonts.check ? (document.fonts.check("italic 700 20px TW") ? 1 : 0) : 0, Hc = Math.max(64, Math.min(256, Math.round(512 * hcm / wcm)));
  const key = 'cteng2|' + [metal, k, font, fl, Hc].concat(lines).join('|'); if (MC.has(key)) return key; const [bg, fg] = CT_PLATE[metal] || CT_PLATE.gold, F = CT_FONT[font] || CT_FONT.block;
  const m = new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#ffffff', shininess: 110, envMap: env(), combine: THREE.MixOperation, reflectivity: 0.12, map: tex(512, Hc, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, bg); g.addColorStop(0.5, '#ffffff'); g.addColorStop(0.52, bg); g.addColorStop(1, bg); c.fillStyle = bg; c.fillRect(0, 0, w, h); c.globalAlpha = 0.25; c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalAlpha = 1;
    c.strokeStyle = fg; c.globalAlpha = 0.6; c.lineWidth = 3; c.strokeRect(7, 7, w - 14, h - 14); c.globalAlpha = 1; c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    const L = lines.map((t, i) => [font === 'classic' ? String(t) : String(t).toUpperCase(), i ? 0.62 : 1]).concat([[['WINNER', '2ND PLACE', '3RD PLACE'][k] || 'WINNER', 0.42]]), sum = L.reduce((s, q) => s + q[1], 0), u = (h - 22) / sum; let y = 11;
    L.forEach(([t, wgt], i) => { let fs = Math.round(u * wgt * 0.84); c.font = F(fs); while (fs > 10 && c.measureText(t).width > w - 36) { fs -= 2; c.font = F(fs); } if (i === L.length - 1) { c.font = '700 ' + fs + 'px Arial'; c.globalAlpha = 0.85; } c.fillText(t, w / 2, y + u * wgt / 2 + 1); y += u * wgt; }); }) });
  MC.set(key, m); ENG.push(key); while (ENG.length > 48) { const old = ENG.shift(); const om = MC.get(old); MC.delete(old); if (om) { if (om.map) om.map.dispose(); om.dispose(); } } return key; }
/* his drawing -> a closed outline in cm (x centred, bottom at 0) or a lathe profile [[r, y]] in cm; null when there is nothing usable */
const chaikin = (p, closed) => { const n = p.length, o = []; for (let i = 0; i < (closed ? n : n - 1); i++) { const a = p[i], c = p[(i + 1) % n]; o.push([a[0] * 0.75 + c[0] * 0.25, a[1] * 0.75 + c[1] * 0.25], [a[0] * 0.25 + c[0] * 0.75, a[1] * 0.25 + c[1] * 0.75]); } if (!closed) { o.unshift(p[0]); o.push(p[n - 1]); } return o; };
const crossX = (p, x) => { const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + 1) % p.length]; if ((a[0] - x) * (c[0] - x) <= 0 && a[0] !== c[0]) o.push(a[1] + (c[1] - a[1]) * (x - a[0]) / (c[0] - a[0])); } return o; };
const sideAt = (p, y) => { let m = null; for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + 1) % p.length]; if ((a[1] - y) * (c[1] - y) <= 0 && a[1] !== c[1]) { const x = Math.abs(a[0] + (c[0] - a[0]) * (y - a[1]) / (c[1] - a[1])); m = m == null ? x : Math.max(m, x); } } return m; };
const profAt = (P, y) => { for (let i = 1; i < P.length; i++) { const a = P[i - 1], c = P[i]; if ((a[1] - y) * (c[1] - y) <= 0 && a[1] !== c[1]) return a[0] + (c[0] - a[0]) * (y - a[1]) / (c[1] - a[1]); } return null; };
/* s29f: a drawing made of strokes (dp = [[x, y...], ...]): every closed line is a piece; a piece inside another one is a hole in it (the inside of an O); cup side = the strokes in one line, bottom to top */
const ptIn = (q, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > q[1]) !== (b[1] > q[1]) && q[0] < (b[0] - a[0]) * (q[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
function ctDrawStrokes(cfg) { const st = cfg.dp.map(s => { const a = []; for (let i = 0; i + 1 < s.length; i += 2) a.push([s[i], s[i + 1]]); return a; }).filter(a => a.length >= 2), m = cfg.dpm | 0;
  if (cfg.dm === 'profile') { const segs = st.map(a => a[0][1] > a[a.length - 1][1] ? a.slice().reverse() : a).sort((u, v) => u[0][1] - v[0][1]); const a = [].concat(...segs); if (a.length < 3) return null;
    let y0 = 1e9, y1 = -1e9, rm = 0; a.forEach(([r, y]) => { y0 = Math.min(y0, y); y1 = Math.max(y1, y); rm = Math.max(rm, r); }); if (y1 - y0 < 0.05 || rm < 0.03) return null;
    const S = Math.min(28 / (y1 - y0), 17 / (rm * 0.5)); return { mode: 'profile', P: a.map(([r, y]) => [r * 0.5 * S, (y - y0) * S]) }; }
  let pcs = st.map((a, i) => { if (!((m >> i) & 1)) return a; const h = a.map(([x, y]) => [Math.max(0.5, x), y]); if (h[0][0] > 0.502) h.unshift([0.5, h[0][1]]); if (h[h.length - 1][0] > 0.502) h.push([0.5, h[h.length - 1][1]]); return h.concat(h.slice(1, -1).reverse().map(([x, y]) => [1 - x, y])); }).filter(a => a.length >= 3);
  if (!pcs.length) return null; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; pcs.forEach(a => a.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); })); const big = Math.max(x1 - x0, y1 - y0); if (big < 0.04) return null;
  const cx = (x0 + x1) / 2, S = 30 / big; pcs = pcs.map(a => a.map(([x, y]) => [(x - cx) * S, (y - y0) * S])).filter(p => Math.abs(area(p)) >= 1.5).map(p => area(p) < 0 ? p.reverse() : p); if (!pcs.length) return null;
  const A = pcs.map(p => Math.abs(area(p))), inside = (i, j) => { let k = 0; [0, Math.floor(pcs[i].length / 3), Math.floor(pcs[i].length * 2 / 3)].forEach(t => { if (ptIn(pcs[i][t], pcs[j])) k++; }); return k >= 2; };
  const dep = pcs.map((_, i) => pcs.reduce((s, _, j) => s + (j !== i && A[j] > A[i] && inside(i, j) ? 1 : 0), 0)), parts = [];
  pcs.forEach((p, i) => { if (dep[i] % 2 === 0) parts.push({ i, o: p, holes: [] }); });
  pcs.forEach((p, i) => { if (dep[i] % 2 === 0) return; let best = null; parts.forEach(z => { if (dep[z.i] === dep[i] - 1 && A[z.i] > A[i] && inside(i, z.i) && (!best || A[z.i] < A[best.i])) best = z; }); if (best) best.holes.push(p.slice().reverse()); });
  if (!parts.length) return null; parts.sort((u, v) => A[v.i] - A[u.i]); return { mode: 'outline', p: parts[0].o, parts }; }
export function ctDrawShape(cfg) { const d = cfg && cfg.dp; if (d && Array.isArray(d[0])) return ctDrawStrokes(cfg); if (!d || d.length < 6) return null; let a = []; for (let i = 0; i + 1 < d.length; i += 2) a.push([d[i], d[i + 1]]);
  if (cfg.dm === 'profile') { if (a[0][1] > a[a.length - 1][1]) a.reverse(); let y0 = 1e9, y1 = -1e9, rm = 0; a.forEach(([r, y]) => { y0 = Math.min(y0, y); y1 = Math.max(y1, y); rm = Math.max(rm, r); }); if (y1 - y0 < 0.05 || rm < 0.03) return null;
    const S = Math.min(28 / (y1 - y0), 17 / (rm * 0.5)); let P = a.map(([r, y]) => [r * 0.5 * S, (y - y0) * S]); P = chaikin(P, false); return { mode: 'profile', P }; }
  if (cfg.mir) { const h = a.map(([x, y]) => [Math.max(0.5, x), y]); if (h[0][0] > 0.502) h.unshift([0.5, h[0][1]]); if (h[h.length - 1][0] > 0.502) h.push([0.5, h[h.length - 1][1]]); a = h.concat(h.slice(1, -1).reverse().map(([x, y]) => [1 - x, y])); }
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; a.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }); const big = Math.max(x1 - x0, y1 - y0); if (big < 0.04) return null;
  const cx = cfg.mir ? 0.5 : (x0 + x1) / 2, S = 30 / big; let p = chaikin(a.map(([x, y]) => [(x - cx) * S, (y - y0) * S]), true); if (area(p) < 0) p.reverse(); if (Math.abs(area(p)) < 6) return null; return { mode: 'outline', p }; }
/* the builder for one design: cfg = ctNorm(...), o = the track outline (unit box) or null, name = the track's name. s29e: base / stem / body / handles / topper,
   a material per part, gems and the 3-line plate; a v1 design takes exactly the s29d path (same parts, same materials). */
function ctBuild(b, cfg, kk, o, name) { const fin = cfg.fin || 'shiny', main = cfg.bm || cfg.metal, M = ctMat(main, fin), MS = ctMat(cfg.sm || main, fin), MT = ctMat(cfg.tm || main, fin), A = 'ctacc|' + cfg.acc;
  const BS = cfg.pm ? ctPaint(cfg.pm) : CT_BASE[cfg.base], H = { s: 3, n: 9, t: 17 }[cfg.h], clear = main === 'clear', G = cfg.gem ? ctGem(cfg.gc || cfg.acc) : null;
  let shape = (cfg.shape === 'outline' || cfg.shape === 'crystal') && !o ? 'cup' : cfg.shape, dr = null; if (shape === 'draw') { try { dr = ctDrawShape(cfg); } catch (e) { dr = null; } if (!dr) shape = 'cup'; }
  const TR = main === 'clear' ? 'silver' : M, PF = main === 'clear' || main === 'carbon' ? 'silver' : M;
  const gemAt = (x, y, z, ry = 0, s = 1) => { if (G) b.put(oct(0.62 * s), G, x, y, z, 0.62, ry, 0.785, 1, 1.25, 1); };
  /* the engraved plate on the front (flat, or curved round a round base) */
  const lines = [cfg.text || name || 'MY TRACK'].concat([cfg.t2, cfg.t3].filter(x => x)), multi = lines.length > 1 || (cfg.font && cfg.font !== 'block');
  const plate = (w, hMax, y, z, R) => { const hb = Math.max(2, Math.min(lines.length > 1 ? 5.7 : 4.4, hMax)), pw = w - 0.8, ph = hb - 0.7, v1 = !multi && !R && Math.abs(pw - 14.6) < 1e-6 && Math.abs(ph - 3.7) < 1e-6;
    const em = v1 ? engMat(lines[0], cfg.metal, kk) : engMat2(lines, cfg.font || 'block', cfg.metal, kk, pw, ph);
    if (R) { const tl = w / R, tl2 = pw / (R + 0.12); b.put(new THREE.CylinderGeometry(R, R, hb, lq(24, 8), 1, true, -tl / 2, tl), PF, 0, y, 0); b.put(new THREE.CylinderGeometry(R + 0.12, R + 0.12, ph, lq(24, 8), 1, true, -tl2 / 2, tl2), em, 0, y, 0); }
    else { b.put(box(w, hb, 0.25), PF, 0, y, z); b.put(new THREE.PlaneGeometry(pw, ph), em, 0, y, z + 0.15); } };
  /* the base (s29d = 'tier': a plinth with an accent band and the plate, a smaller tier on top) */
  const bh = cfg.bh || 1, pb = cfg.pb || 'tier'; let y0;
  if (pb === 'round') { const h1 = 6.5 * bh; b.put(cyl(11, 11, h1, 48), BS, 0, h1 / 2, 0); b.put(tor(11.05, 0.42, 6, 48), A, 0, h1 - 0.3, 0, PI / 2); b.put(cyl(8, 8.6, 3, 40), BS, 0, h1 + 1.5, 0); b.put(cyl(8.2, 8.2, 0.35, 40), TR, 0, h1 + 3.05, 0);
    plate(15, h1 - 1.0, h1 / 2 - 0.25, 0, 11.1); if (G) for (let i = 0; i < 14; i++) { const a = (i + 0.5) / 14 * PI * 2; gemAt(Math.sin(a) * 11.5, h1 - 0.3, Math.cos(a) * 11.5, a); } y0 = h1 + 3.2; }
  else if (pb === 'square') { const h1 = 8 * bh; b.put(box(20, h1, 20), BS, 0, h1 / 2, 0); b.put(box(20.3, 0.6, 20.3), A, 0, h1 - 0.9, 0); b.put(box(20.2, 0.35, 20.2), TR, 0, h1 + 0.175, 0);
    plate(15.4, h1 - 2.4, (h1 - 1.2) / 2, 10.05); if (G) for (let i = 0; i < 9; i++) gemAt(-8.8 + i * 2.2, h1 - 0.9, 10.25); y0 = h1 + 0.35; }
  else if (pb === 'stepped') { const t1 = 4.6 * bh, t2 = 2.6 * bh, t3 = 2.2 * bh; b.put(box(24, t1, 17), BS, 0, t1 / 2, 0); b.put(box(24.3, 0.5, 17.3), A, 0, t1 - 0.25, 0); b.put(box(19, t2, 13.5), BS, 0, t1 + t2 / 2, 0); b.put(box(14.5, t3, 10), BS, 0, t1 + t2 + t3 / 2, 0);
    b.put(box(14.7, 0.35, 10.2), TR, 0, t1 + t2 + t3 + 0.175, 0); plate(15.4, t1 - 0.9, t1 / 2 - 0.2, 8.55); if (G) for (let i = 0; i < 10; i++) gemAt(-10.4 + i * 2.3, t1 - 0.25, 8.75); y0 = t1 + t2 + t3 + 0.35; }
  else if (pb === 'plinth') { const c = 11 * bh; b.put(box(17, 1.4, 14), BS, 0, 0.7, 0); b.put(box(17.2, 0.3, 14.2), TR, 0, 1.55, 0); b.put(box(12, c, 10), BS, 0, 1.4 + c / 2, 0); b.put(box(12.3, 0.5, 10.3), A, 0, 1.4 + c - 1.2, 0);
    b.put(box(15, 1.3, 12.5), BS, 0, 1.4 + c + 0.65, 0); b.put(box(15.2, 0.35, 12.7), TR, 0, 1.4 + c + 1.475, 0); plate(11, c - 3, 1.4 + c * 0.42, 5.05); if (G) for (let i = 0; i < 6; i++) gemAt(-4.75 + i * 1.9, 1.4 + c - 1.2, 5.3); y0 = 1.4 + c + 1.65; }
  else { const h1 = 6.5 * bh; b.put(box(22, h1, 15), BS, 0, h1 / 2, 0); b.put(box(22.3, 0.6, 15.3), A, 0, h1 - 0.3, 0); b.put(box(16, 3, 11), BS, 0, h1 + 1.5, 0); b.put(box(16.2, 0.35, 11.2), TR, 0, h1 + 3.05, 0);
    plate(15.4, h1 - 1.0, h1 / 2 - 0.25, 7.55); if (G) for (let i = 0; i < 9; i++) gemAt(-9.6 + i * 2.4, h1 - 0.3, 7.8); y0 = h1 + 3.2; }
  let top = y0; const sk = cfg.stem || 'std';
  /* the stem (s29d = 'std': a turned column with an accent ring; H = the height option) */
  const column = (r = 1.7) => { if (shape === 'crystal') return;
    if (sk === 'none') { b.put(lathe([[0, 0], [4.6, 0], [4.4, 0.6], [0, 0.6]], 28), MS, 0, y0, 0); top = y0 + 0.6; return; }
    if (sk === 'twist') { b.put(lathe([[0, 0], [4.6, 0], [4.4, 1.1], [2.6, 2.2], [r * 1.25, 3.2], [0, 3.2]], 28), MS, 0, y0, 0); b.put(cyl(r * 0.55, r * 0.55, H + 0.4, 10), MS, 0, y0 + 3.2 + H / 2, 0);
      for (let j = 0; j < 3; j++) b.put(tube(Array.from({ length: 25 }, (_, i) => { const t = i / 24, a = j * PI * 2 / 3 + t * PI * (1 + H / 6); return [Math.cos(a) * r * 1.0, y0 + 3.2 + t * H, Math.sin(a) * r * 1.0]; }), r * 0.4, false, 48, 6), MS);
      b.put(lathe([[0, 0], [r * 1.4, 0], [r + 1.2, 1], [r + 1.8, 2], [0, 2]], 28), MS, 0, y0 + 3.2 + H, 0); top = y0 + H + 5.2; return; }
    if (sk === 'std') b.put(lathe([[0, 0], [4.6, 0], [4.4, 1.1], [2.6, 2.2], [r, 3.2], [r, H + 3.2], [r + 1.2, H + 4.2], [r + 1.8, H + 5.2], [0, H + 5.2]], 28), MS, 0, y0, 0);
    const R = sk === 'thin' ? r * 0.55 : sk === 'thick' ? r * 1.9 : r, rr = sk === 'thick' ? R * 1.3 : R;
    if (sk !== 'std') b.put(lathe([[0, 0], [4.6, 0], [4.4, 1.1], [Math.max(2.6, R + 0.6), 2.2], [R, 3.2]].concat(sk === 'thick' ? [[R * 1.3, 3.2 + H * 0.5]] : []).concat([[R, H + 3.2], [R + 1.2, H + 4.2], [R + 1.8, H + 5.2], [0, H + 5.2]]), 28), MS, 0, y0, 0);
    b.put(tor(rr + 0.15, 0.32, 6, 24), A, 0, y0 + 3.4 + H * 0.5, 0, PI / 2); if (G) for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; gemAt(Math.sin(a) * (rr + 0.5), y0 + 3.4 + H * 0.5, Math.cos(a) * (rr + 0.5), a, 0.8); }
    top = y0 + H + 5.2; };
  const bs = cfg.bs || 1; let side = null, lidAt = null, cup = null; /* side(y) = half width of the body at y (handles); lidAt = an open top [y, r] a topper sits on */
  let tb = top; const startBody = () => { tb = top; if (bs !== 1) b.setPost(new THREE.Matrix4().makeTranslation(0, top, 0).multiply(new THREE.Matrix4().makeScale(bs, bs, bs)).multiply(new THREE.Matrix4().makeTranslation(0, -top, 0))); b.track(true); };
  const handles = shape === 'cup' && (!cfg.hnd || cfg.hnd === 'auto' || cfg.hnd === 'classic');
  if (shape === 'cup') { column(); startBody(); const y = top - 0.2;
    b.put(lathe([[0, 0], [3.4, 0], [2.4, 1.5], [2, 5], [3.4, 7], [8.5, 12], [11, 20], [12, 27], [12.6, 30], [12.1, 30.4], [11.3, 27.5], [10.4, 20.5], [0, 14]].map(([r, h]) => [r, y + h]), 40), M);
    b.put(tor(11.05, 0.55, 6, 40), A, 0, y + 20, 0, PI / 2); b.put(tor(12.4, 0.4, 6, 40), M, 0, y + 30.1, 0, PI / 2);
    if (handles) [-1, 1].forEach(s => b.put(tube([[s * 9.4, y + 25.5, 0], [s * 15, y + 26.5, 0], [s * 16.2, y + 21, 0], [s * 13.5, y + 15.5, 0], [s * 8.3, y + 13, 0]], 0.75, false, 28, 8), M));
    cup = [[3.4, 0], [2.4, 1.5], [2, 5], [3.4, 7], [8.5, 12], [11, 20], [12, 27], [12.6, 30]].map(([r, h]) => [r, y + h]); side = yy => profAt(cup, yy); lidAt = [y + 30.3, 12.3];
    if (G) for (let i = 0; i < 10; i++) { const a = (i + 0.5) / 10 * PI * 2, r = 11.2 + 0.25; gemAt(Math.sin(a) * r, y + 23.5, Math.cos(a) * r, a); } }
  else if (shape === 'draw' && dr.mode === 'profile') { column(); startBody(); const y = top - 0.2, P = dr.P.map(([r, h]) => [r, h]); if (P[0][0] > 0.3) P.unshift([0, P[0][1]]); else P[0][0] = 0;
    const n = P.length, t = 0.8, rTop = P[n - 1][0], hTop = P[n - 1][1]; let C;
    if (rTop > 1.2) { const inner = []; for (let i = n - 1; i >= 1; i--) inner.push([Math.max(0, P[i][0] - t), Math.max(P[0][1] + t, P[i][1])]); C = P.concat(inner, [[0, P[0][1] + t]]); lidAt = [y + hTop + 0.2, rTop]; }
    else { C = P.concat([[0, hTop]]); }
    b.put(lathe(C.map(([r, h]) => [r, y + h]), 48), M); if (rTop > 1.2) b.put(tor(rTop - t / 2, t * 0.62, 6, 40), M, 0, y + hTop, 0, PI / 2);
    const ya = hTop * 0.55, ra = profAt(P, ya); if (ra && ra > 1.5) b.put(tor(ra + 0.05, 0.45, 6, 40), A, 0, y + ya, 0, PI / 2);
    const PP = P.map(([r, h]) => [r, y + h]); side = yy => profAt(PP, yy);
    if (G) { const yg = hTop * 0.72, rg = profAt(P, yg); if (rg && rg > 1.5) for (let i = 0; i < 10; i++) { const a = (i + 0.5) / 10 * PI * 2; gemAt(Math.sin(a) * (rg + 0.25), y + yg, Math.cos(a) * (rg + 0.25), a); } } }
  else if (shape === 'draw' && dr.parts) { column(1.4); startBody(); const d = 1 + (cfg.th || 2.5) * 0.9; /* s29f: several pieces (and holes), on a bar when they stand apart */
    let ylo = 1e9; dr.parts.forEach(z => z.o.forEach(q => { ylo = Math.min(ylo, q[1]); })); let ox = 0; if (dr.parts.length === 1 && !crossX(dr.parts[0].o, 0).length) ox = -lowest(dr.parts[0].o)[0];
    const dy = top + 2.2 - ylo, T2 = a => a.map(([x, yy]) => [x + ox, yy + dy]), parts = dr.parts.map(z => ({ o: T2(z.o), holes: z.holes.map(T2) })); let g = null;
    try { g = new THREE.ExtrudeGeometry(parts.map(z => { const s = shp(z.o); z.holes.forEach(h => { const H = new THREE.Path(); h.forEach((q, i) => i ? H.lineTo(q[0], q[1]) : H.moveTo(q[0], q[1])); H.closePath(); s.holes.push(H); }); return s; }), { depth: d, bevelEnabled: true, bevelThickness: 0.45, bevelSize: 0.4, bevelSegments: 2, curveSegments: 2 }).translate(0, 0, -d / 2); } catch (e) { g = null; }
    if (g) b.put(g, M); b.put(box(2.2, 3.4, Math.max(2, d - 0.4)), M, 0, top + 1.6, 0);
    const feet = parts.map(z => { const c0 = crossX(z.o, 0); if (c0.length) return [0, Math.min(...c0)]; const lo = lowest(z.o); return [lo[0], lo[1]]; }), fx = feet.map(f => f[0]), bx0 = Math.min(-1.1, ...fx) - 0.6, bx1 = Math.max(1.1, ...fx) + 0.6;
    if (bx1 - bx0 > 3.6) b.put(box(bx1 - bx0, 1.2, Math.max(1.6, d - 0.8)), M, (bx0 + bx1) / 2, top + 1.6, 0);
    feet.forEach(([x, yy]) => { const h = yy - (top + 2.2); if (h > 0.25) b.put(box(1.1, h + 0.5, Math.max(1.4, d - 0.9)), M, x, top + 2.2 + h / 2 - 0.1, 0); });
    const dens = q => { const o = []; q.forEach((a, i) => { const c = q[(i + 1) % q.length], n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 1.6)); for (let k = 0; k < n; k++) o.push([a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n]); }); return o; }; /* straight edges stay straight in the accent line */
    parts.forEach(z => [z.o].concat(z.holes).forEach(q0 => { const q = dens(q0); [-1, 1].forEach(s => b.put(tube(q, 0.26, true, Math.min(240, q.length * 2), 4), A, 0, 0, s * (d / 2 + 0.45))); }));
    side = yy => { let m = null; parts.forEach(z => { const v = sideAt(z.o, yy); if (v != null) m = m == null ? v : Math.max(m, v); }); return m; };
    { let c0 = []; parts.forEach(z => { c0 = c0.concat(crossX(z.o, 0)); }); if (c0.length) lidAt = [Math.max(...c0), 0]; }
    if (G) parts.forEach(z => { const q = z.o, cxm = q.reduce((s, w) => s + w[0], 0) / q.length, cym = q.reduce((s, w) => s + w[1], 0) / q.length, st = Math.max(1, Math.floor(q.length / (parts.length > 1 ? 8 : 12))); for (let i = 0; i < q.length; i += st) { const [x, yy] = q[i]; [-1, 1].forEach(s => gemAt(x + (cxm - x) * 0.14, yy + (cym - yy) * 0.14, s * (d / 2 + 0.5), 0, 0.85)); } }); }
  else if (shape === 'draw') { column(1.4); startBody(); const p = dr.p, d = 1 + (cfg.th || 2.5) * 0.9; let cr = crossX(p, 0), ox = 0, ylo; if (cr.length) ylo = Math.min(...cr); else { const lo = lowest(p); ox = -lo[0]; ylo = lo[1]; }
    const dy = top + 2.2 - ylo, q = p.map(([x, yy]) => [x + ox, yy + dy]); let g = null;
    try { g = new THREE.ExtrudeGeometry(shp(q), { depth: d, bevelEnabled: true, bevelThickness: 0.45, bevelSize: 0.4, bevelSegments: 2, curveSegments: 2 }).translate(0, 0, -d / 2); } catch (e) { g = null; }
    if (g) b.put(g, M); b.put(box(2.2, 3.4, Math.max(2, d - 0.4)), M, 0, top + 1.6, 0);
    [-1, 1].forEach(s => b.put(tube(q.filter((_, i) => i % 2 === 0), 0.26, true, Math.min(240, q.length * 2), 4), A, 0, 0, s * (d / 2 + 0.45)));
    side = yy => sideAt(q, yy); const c0 = crossX(q, 0); if (c0.length) lidAt = [Math.max(...c0), 0];
    if (G) { const cxm = q.reduce((s, z) => s + z[0], 0) / q.length, cym = q.reduce((s, z) => s + z[1], 0) / q.length, st = Math.max(1, Math.floor(q.length / 12)); for (let i = 0; i < q.length; i += st) { const [x, yy] = q[i]; [-1, 1].forEach(s => gemAt(x + (cxm - x) * 0.14, yy + (cym - yy) * 0.14, s * (d / 2 + 0.5), 0, 0.85)); } } }
  else if (shape === 'outline') { column(1.4); startBody(); const p = fitCM(o, 36), lo = lowest(p), dy = top + 3 - lo[1], q = p.map(([x, y]) => [x - lo[0], y + dy]);
    b.put(band(q, 2.4, 3.6, true, 0.3), M); b.put(band(q, 0.7, 0.4, true, 0), A, 0, 0, 2.05); b.put(box(2.4, 3.6, 3.6), M, 0, top + 1.6, 0);
    const s0 = q[0]; b.put(box(0.6, 3.2, 4.2), 'chk', s0[0], s0[1], 0); side = yy => sideAt(q, yy); { const c0 = crossX(q, 0); if (c0.length) lidAt = [Math.max(...c0), 0]; }
    if (G) { const st = Math.max(1, Math.floor(q.length / 14)); for (let i = st; i < q.length; i += st) gemAt(q[i][0], q[i][1], 2.4, 0, 0.8); } }
  else if (shape === 'wheel') { column(1.6); startBody(); const cy = top + 9.5;
    const W = shp([[-6.5, -6.8], [6.5, -6.8], [8.2, -4.8], [10.5, -7.5], [13.2, -7], [14, -3], [13.6, 4.5], [12, 7], [9, 7.2], [7.5, 5.8], [-7.5, 5.8], [-9, 7.2], [-12, 7], [-13.6, 4.5], [-14, -3], [-13.2, -7], [-10.5, -7.5], [-8.2, -4.8]]);
    b.put(ext(W, 3.2, 0.5), M, 0, cy, 0); [-1, 1].forEach(s => b.put(cyl(1.9, 1.9, 11.5, 14), clear ? 'ctclear' : 'gloss', s * 11.6, cy - 0.6, 0.2, 0, 0, 0.06 * s));
    b.put(box(8, 5, 0.3), 'ctscreen', 0, cy + 0.3, 2.45); b.put(box(8.8, 5.8, 0.4), 'gloss', 0, cy + 0.3, 2.2);
    const led = ['#2bd14b', '#2bd14b', '#2bd14b', '#2bd14b', 'redglow', 'redglow', 'redglow', 'cyanglow', 'cyanglow', 'cyanglow']; led.forEach((c, i) => b.put(box(0.55, 0.55, 0.3), c, -3.6 + i * 0.8, cy + 4.1, 2.35));
    [[-5.6, -2.6], [5.6, -2.6], [-5.6, 1.6], [5.6, 1.6], [-2.6, -4.8], [2.6, -4.8]].forEach(([x, yy], i) => b.put(cyl(0.8, 0.8, 1.2, 12), i < 4 ? A : '#f4f4f0', x, cy + yy, 2.5, PI / 2));
    b.put(box(4, 6.5, 2.4), M, 0, top + 2.6, -0.6); side = () => 13; lidAt = [cy + 5.8, 0]; }
  else if (shape === 'helmet') { column(1.8); startBody(); const cy = top + 10.5;
    b.put(new THREE.SphereGeometry(11, lq(32, 10), lq(22, 8), 0, PI * 2, 0, PI * 0.74), M, 0, cy, 0, 0, 0, 0, 1, 1, 1.12);
    b.put(new THREE.SphereGeometry(11.25, lq(24, 8), lq(8, 4), PI / 2 - 1.0, 2.0, PI * 0.36, PI * 0.2), 'ctvisor', 0, cy, 0, 0, 0, 0, 1, 1, 1.12); b.put(sph(6.2, 20, 12), M, 0, cy - 5.6, 6.4, 0.2, 0, 0, 1.35, 0.62, 1); b.put(box(9, 1.1, 4.5), M, 0, cy + 9.6, -6.5, 0.35);
    b.put(tube(Array.from({ length: 16 }, (_, i) => { const t = 0.5 + i / 15 * (PI - 0.05); return [0, cy + 11.35 * Math.sin(t), 11.35 * 1.12 * Math.cos(t)]; }), 0.62, false, 40, 6), A);
    [-1, 1].forEach(s => b.put(tube(Array.from({ length: 10 }, (_, i) => { const t = 0.55 + i / 9 * 1.9; return [s * 11.3 * Math.sin(t) * 0.999, cy - 1.8 + 1.4 * Math.sin(i / 9 * PI), 11.3 * 1.12 * Math.cos(t)]; }), 0.4, false, 24, 5), A));
    b.put(tor(8.1, 0.9, 6, 36), M, 0, cy - 7.4, 0, PI / 2, 0, 0, 1, 1.12, 1); b.put(cyl(3.2, 4.2, 3.4, 20), M, 0, top + 1.5, 0); side = yy => Math.sqrt(Math.max(0, 121 - (yy - cy) * (yy - cy))) * 0.97; }
  else if (shape === 'tyre') { column(1.8); startBody(); const cy = top + 12.6;
    b.put(lathe([[6.2, -4.2], [9.8, -4.6], [11.3, -3.8], [11.8, -1.5], [11.8, 1.5], [11.3, 3.8], [9.8, 4.6], [6.2, 4.2], [6.2, -4.2]], 44), M, 0, cy, 0, PI / 2);
    [-1, 1].forEach(s => b.put(tor(9.4, 0.32, 5, 44), A, 0, cy, s * 4.55)); b.put(cyl(6.3, 6.3, 7, 30), clear ? 'ctclear' : 'darkchrome', 0, cy, 0, PI / 2); b.put(cyl(1.6, 1.6, 8.6, 12), M, 0, cy, 0, PI / 2);
    for (let i = 0; i < 5; i++) b.put(box(1.1, 9.8, 1), M, 0, cy, 3.2, 0, 0, i / 5 * PI * 2);
    const Lf = leaf(1.6, 3.8); [-1, 1].forEach(s => { for (let i = 0; i < 11; i++) { const a = -PI / 2 + s * (0.3 + i * 0.24), R = 14.3; [0.55, -0.55].forEach(o2 => b.put(ext(Lf, 0.35, 0.05), M, Math.cos(a) * R + Math.cos(a) * o2, cy + Math.sin(a) * R + Math.sin(a) * o2, 1, 0, 0, (s > 0 ? a : a - PI) + (o2 > 0 ? 0.55 : -0.55) * s)); }
      b.put(tube(Array.from({ length: 12 }, (_, i) => { const a = -PI / 2 + s * (0.25 + i * 0.24); return [Math.cos(a) * 14.3, cy + Math.sin(a) * 14.3, 1]; }), 0.22, false, 32, 4), M); });
    b.put(box(6, 4, 4), M, 0, top + 1.6, 0); side = yy => Math.sqrt(Math.max(0, 140 - (yy - cy) * (yy - cy))); }
  else if (shape === 'crystal') { const h = 30 + H * 1.3, w = 14, d = 5.5, yb = y0 + 0.3; top = yb; startBody();
    b.put(box(w + 1.4, 1.2, d + 1.4), M === 'ctclear' ? 'silver' : M, 0, yb + 0.6, 0);
    b.put(ext(shp([[-w / 2, 0], [w / 2, 0], [w / 2, h - 5], [w / 2 - 3.5, h], [-w / 2, h - 1.5]]), d, 0.25), 'ctblock', 0, yb + 1.2, 0);
    const p = fitCM(o, 11.5), cyy = yb + 1.2 + h * 0.52; b.put(tube(p.map(([x, y]) => [x, cyy + y, 0]), 0.2, true, 220, 4), 'ctetch'); b.put(sph(0.45, 8, 6), A, p[0][0], cyy + p[0][1], 0);
    top = yb + 1.2 + h; side = () => w / 2; }
  else if (shape === 'plate') { column(1.6); startBody(); const cy = top + 15.5, tilt = -0.18;
    b.put(lathe([...Array.from({ length: 10 }, (_, i) => [i * 1.25, i * 0.015]), [12.5, 0.15], [13.6, 1.1], [15.4, 1.7], [15.6, 2.3], [15.0, 2.3], [13.3, 1.7], [12.3, 0.85], [6, 0.75], [0, 0.7]], 56), clear || cfg.metal === 'carbon' ? M : 'ctdish|' + M, 0, cy, -1.2, PI / 2 + tilt);
    b.put(tor(15.4, 0.42, 6, 56), A, 0, cy + Math.sin(-tilt) * 2.2, -1.2 + Math.cos(tilt) * 2.2, tilt); b.put(tor(12.4, 0.22, 4, 56), A, 0, cy + Math.sin(-tilt) * 0.95, -1.2 + Math.cos(tilt) * 0.95, tilt);
    if (o) { const p = fitCM(o, 15); b.put(band(p, 1.1, 0.6, true, 0), A, 0, cy + Math.sin(-tilt) * 1.0, -1.2 + Math.cos(tilt) * 1.0, tilt); } else b.put(cyl(4, 4, 0.5, 30), A, 0, cy + Math.sin(-tilt) * 1.0, -1.2 + Math.cos(tilt) * 1.0, PI / 2 + tilt);
    [-1, 1].forEach(s => b.put(cyl(0.6, 0.6, 15, 8), M, s * 4.5, top + 6, -2.6, -0.35, 0, s * -0.12)); b.put(box(12, 1.2, 3), M, 0, top + 0.6, -0.8); side = yy => Math.sqrt(Math.max(0, 240 - (yy - cy) * (yy - cy))); }
  /* s29e: handles (classic loops or wings) on any body, a lid + topper on top */
  let bb = b.track(true); const hk = cfg.hnd || 'auto';
  if (bb && !bb.isEmpty() && ((hk === 'classic' && !handles) || hk === 'wings')) { const yA = bb.min.y, hB = bb.max.y - bb.min.y, sx = yy => { const v = side ? side(yy) : null; return v != null && isFinite(v) ? v : bb.max.x * 0.8; };
    if (hk === 'classic') { const y1 = yA + hB * 0.8, y0h = yA + hB * 0.42, x1 = sx(y1), x0 = sx(y0h), out = Math.max(x0, x1), sz = Math.max(4, hB * 0.16);
      [-1, 1].forEach(s => b.put(tube([[s * (x1 - 0.5), y1, 0], [s * (out + sz * 0.8), y1 + sz * 0.15, 0], [s * (out + sz), (y0h + y1) / 2 + sz * 0.2, 0], [s * (out + sz * 0.6), y0h + (y1 - y0h) * 0.15, 0], [s * (x0 - 0.5), y0h, 0]], 0.75, false, 28, 8), M)); }
    else { const ym = yA + hB * 0.55, xs = sx(ym), S = Math.max(8, Math.min(17, hB * 0.55)), wing = chaikin([[0, 0.3], [0.25, 0.5], [0.5, 0.72], [0.75, 0.9], [1, 1.02], [0.93, 0.86], [0.8, 0.8], [0.85, 0.66], [0.62, 0.6], [0.67, 0.45], [0.44, 0.38], [0.47, 0.24], [0.22, 0.16], [0, 0]], true);
      [-1, 1].forEach(s => { const pts = wing.map(([x, y]) => [s * x * S, y * S]); b.put(ext(shp(s > 0 ? pts : pts.slice().reverse()), 0.9, 0.2), M, s * (xs - 0.8), ym - S * 0.3, 0); }); } }
  { const bh2 = b.track(false); if (bb && bh2 && !bh2.isEmpty()) bb.union(bh2); } const tk = cfg.top || 'none';
  if (tk !== 'none' && bb && !bb.isEmpty()) { let yt = bb.max.y;
    if (lidAt && lidAt[1] > 1.5) { const R = lidAt[1], hL = Math.min(6, R * 0.38); b.track(true); b.put(lathe([[R, 0], [R * 0.92, hL * 0.35], [R * 0.66, hL * 0.75], [R * 0.3, hL * 0.97], [0, hL]], 40), M, 0, lidAt[0], 0); b.put(cyl(0.9, 1.4, 1.6, 12), M, 0, lidAt[0] + hL + 0.6, 0); yt = Math.max(yt, lidAt[0] + hL + 1.2); b.track(false); }
    else if (lidAt && lidAt[0] < yt - 1) { b.put(cyl(0.5, 0.5, yt - lidAt[0] + 1.2, 8), M, 0, (yt + lidAt[0] + 1.2) / 2, 0); yt += 1.0; }
    else yt += 0.4;
    b.setPost(null); const Y = tb + (yt - tb) * bs, ts = cfg.ts || 1; b.setPost(new THREE.Matrix4().makeTranslation(0, Y, 0).multiply(new THREE.Matrix4().makeScale(ts, ts, ts))); ctTopper(b, tk, MT, A, cfg.tn || '1', main === 'clear', cfg.acc); }
  b.setPost(null); return top; }
/* the toppers, built at the origin (bottom at y = 0, about 10-13 cm tall) */
function ctTopper(b, k, MT, A, tn, clear, acc) { const blk = clear ? 'ctclear' : 'gloss';
  if (k === 'star') { b.put(cyl(1.0, 1.5, 1.4, 12), MT, 0, 0.7, 0); const st = []; for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, r = i % 2 ? 2.7 : 6.2; st.push([Math.cos(a) * r, Math.sin(a) * r]); } b.put(ext(shp(st), 1.8, 0.35), MT, 0, 6.9, 0); b.put(sph(0.9, 10, 8), A, 0, 6.9, 1.2); }
  else if (k === 'car') { b.put(cyl(4.6, 5.0, 0.8, 28), MT, 0, 0.4, 0); const y = 0.8;
    b.put(box(11, 1.1, 2.4), MT, 0, y + 1.6, 0); b.put(box(4.6, 0.7, 1.3), MT, 7.2, y + 1.35, 0, 0, 0, -0.08); b.put(box(1.8, 0.25, 7.2), A, 9.3, y + 0.85, 0); [-1, 1].forEach(s => b.put(box(1.8, 0.9, 0.2), MT, 9.3, y + 1.15, s * 3.6));
    b.put(box(5, 1.2, 4.6), MT, -0.6, y + 1.6, 0); b.put(box(5.6, 1.5, 1.5), MT, -2.6, y + 2.6, 0); b.put(box(1.6, 1.2, 1.1), MT, -0.4, y + 3.6, 0); b.put(tor(1.0, 0.16, 4, 16, PI), blk, 1.6, y + 2.6, 0, 0, PI / 2, 0);
    b.put(box(1.4, 0.35, 5.6), A, -6.4, y + 4.3, 0); [-1, 1].forEach(s => b.put(box(1.8, 2.6, 0.25), MT, -6.4, y + 3.2, s * 2.8)); b.put(box(0.6, 2.2, 0.4), MT, -6.2, y + 2.8, 0);
    [[6, 1.35], [-4.6, 1.5]].forEach(([x, r]) => [-1, 1].forEach(s => b.put(cyl(r, r, 1.3, 16), blk, x, y + r, s * 3.1, PI / 2))); }
  else if (k === 'helmet') { b.put(cyl(2.2, 2.8, 1.2, 16), MT, 0, 0.6, 0); const cy = 5.6; b.put(new THREE.SphereGeometry(4.6, lq(24, 8), lq(16, 6), 0, PI * 2, 0, PI * 0.74), MT, 0, cy, 0, 0, 0, 0, 1, 1, 1.12);
    b.put(new THREE.SphereGeometry(4.72, lq(18, 6), lq(6, 3), PI / 2 - 1.0, 2.0, PI * 0.36, PI * 0.2), 'ctvisor', 0, cy, 0, 0, 0, 0, 1, 1, 1.12);
    b.put(tube(Array.from({ length: 12 }, (_, i) => { const t = 0.5 + i / 11 * (PI - 0.05); return [0, cy + 4.75 * Math.sin(t), 4.75 * 1.12 * Math.cos(t)]; }), 0.32, false, 24, 5), A); b.put(sph(2.6, 14, 10), MT, 0, cy - 2.3, 2.7, 0.2, 0, 0, 1.35, 0.62, 1); }
  else if (k === 'wheel') { b.put(box(1.6, 2.6, 1.2), MT, 0, 1.3, 0); const W = shp([[-6.5, -6.8], [6.5, -6.8], [8.2, -4.8], [10.5, -7.5], [13.2, -7], [14, -3], [13.6, 4.5], [12, 7], [9, 7.2], [7.5, 5.8], [-7.5, 5.8], [-9, 7.2], [-12, 7], [-13.6, 4.5], [-14, -3], [-13.2, -7], [-10.5, -7.5], [-8.2, -4.8]].map(([x, y]) => [x * 0.45, y * 0.45]));
    const cy = 5.8; b.put(ext(W, 1.4, 0.25), MT, 0, cy, 0); b.put(box(3.6, 2.3, 0.2), 'ctscreen', 0, cy + 0.15, 0.85); [-1, 1].forEach(s => b.put(cyl(0.85, 0.85, 5.2, 10), blk, s * 5.2, cy - 0.3, 0.1)); [-2.4, 2.4].forEach(x => b.put(cyl(0.38, 0.38, 0.5, 10), A, x, cy - 1.2, 0.9, PI / 2)); }
  else if (k === 'laurel') { b.put(cyl(1.0, 1.6, 1.2, 12), MT, 0, 0.6, 0); const cy = 6.4, R = 4.9, Lf = leaf(0.9, 2.2);
    [-1, 1].forEach(s => { for (let i = 0; i < 9; i++) { const a = -PI / 2 + s * (0.35 + i * 0.29); [0.4, -0.4].forEach(o2 => b.put(ext(Lf, 0.3, 0.04), MT, Math.cos(a) * (R + o2), cy + Math.sin(a) * (R + o2), 0, 0, 0, (s > 0 ? a : a - PI) + (o2 > 0 ? 0.55 : -0.55) * s)); }
      b.put(tube(Array.from({ length: 10 }, (_, i) => { const a = -PI / 2 + s * (0.3 + i * 0.29); return [Math.cos(a) * R, cy + Math.sin(a) * R, 0]; }), 0.16, false, 24, 4), MT); });
    b.put(sph(0.8, 10, 8), A, 0, cy - R, 0.2); }
  else if (k === 'flag') { b.put(cyl(1.4, 1.9, 0.9, 14), MT, 0, 0.45, 0); b.put(cyl(0.26, 0.26, 13.5, 8), MT, -4.4, 7.4, 0); b.put(sph(0.6, 10, 8), MT, -4.4, 14.3, 0); b.put(box(8.6, 5.6, 0.22), 'chk', 0, 11.1, 0); }
  else if (k === 'num') { b.put(cyl(1.0, 1.6, 1.4, 12), MT, 0, 0.7, 0); const cy = 6.4; b.put(cyl(4.8, 4.8, 1.2, 40), MT, 0, cy, 0, PI / 2); b.put(tor(4.8, 0.36, 6, 40), A, 0, cy, 0);
    const nm = ctNum(tn, '#16161a'); b.put(new THREE.CircleGeometry(4.2, 32), nm, 0, cy, 0.62); b.put(new THREE.CircleGeometry(4.2, 32), nm, 0, cy, -0.62, 0, PI, 0); } }
const ctShapeOf = cfg => cfg.shape;
/* his trophy for a track id: { cfg, o, name, sig } or null (no design yet -> the generic cup) */
const CTL = { t: 0, m: new Map() };
function ctFor(id) { if (!id || T[id] || UNIT.has(id)) return null; const now = Date.now(); if (now - CTL.t > 1500) { CTL.m.clear(); CTL.t = now; } if (CTL.m.has(id)) return CTL.m.get(id);
  let d = null; try { const F = window.F1D; d = F && F.trackById ? F.trackById(id) : null; if (!d && F && F.Game && F.Game.def && F.Game.def.id === id) d = F.Game.def; } catch (e) { d = null; }
  const cfg = d && d.cust && d.cust.trophy ? ctNorm(d.cust.trophy) : null; let r = null;
  if (cfg) { const o = ptsOutline(d.pts); let h = 0; if (d.pts) for (let i = 0; i < d.pts.length; i += 7) h = (h * 31 + Math.round(d.pts[i] * 10)) | 0; r = { cfg, o, name: d.name || '', sig: JSON.stringify(cfg) + '|' + (d.name || '') + '|' + h }; }
  CTL.m.set(id, r); return r; }
export function trophySig(id) { const r = ctFor(id); return r ? r.sig : ''; }
export const CT_NAMES = { cup: 'Classic cup', outline: 'Track outline', wheel: 'Steering wheel', helmet: 'Helmet', tyre: 'Tyre & laurel', crystal: 'Crystal', plate: 'Plate', draw: 'Hand-drawn shape', drawp: 'Hand-drawn cup' };
/* a fresh model straight from a design (the builder's live preview: not cached, the caller disposes it with disposeTrophy) */
export function buildCustomTrophy(cfg, pts, name, k = 0) { cfg = ctNorm(cfg) || ctNorm({}); const b = Builder(); ctBuild(b, cfg, k, ptsOutline(pts), name); const g = b.done(); g.scale.setScalar(CM * [1, 0.8, 0.74][k]); const out = new THREE.Group(); out.add(g); return out; }
export function disposeTrophy(g) { if (!g) return; g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }

export function makeTrophy(id, k = 0, label, lod) {
  const kk = k === 'c' ? 0 : k, ct = ctFor(id), key = id + '|' + k + (lod ? '|lod' : '') + (ct ? '|' + ct.sig : ''); /* s29d: his own design is part of the key, so an edited trophy is rebuilt */
  let tpl = cache.get(key);
  if (!tpl) { LODQ = lod ? 0.5 : 1; const b = Builder(), unit = UNIT.has(id), own = T[id]; const f = own || (ct ? (bb, k2) => ctBuild(bb, ct.cfg, k2, ct.o, ct.name) : GENERIC); try { f(b, kk, k === 'c'); } finally { LODQ = 1; } /* s28r: kk = 0/1/2 to every builder; a builder draws a different P2/P3 only where the real race does */ tpl = b.done();
    const s = k === 'c' ? 0.9 : (SIZE[id] || [1, 0.8, 0.74])[kk]; tpl.scale.setScalar(s * (unit ? 0.92 : CM)); cache.set(key, tpl); LODQ = 1; }
  const g = new THREE.Group(); const c = tpl.clone(); g.add(c); return g; // clones share geometry + materials
}
export const TROPHY_IDS = Object.keys(T).filter(id => !UNIT.has(id));
