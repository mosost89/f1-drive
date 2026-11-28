/* F1 Drive s30o: CLASSIC cars (the CLASSIC tab). Each of the 26 legendary cars is built here from its own spec (classic.js F1C.CARS[i].m):
   real dimensions in metres (length, wheelbase, track, wheel sizes), a lofted body (super-ellipse sections along the car), side pods, nose, wings,
   airbox, fan, six wheels, the period wheels and tyres (treaded / slick / grooved), and the livery as vertex colours from paint rules
   (bands, stripes, chevrons), numbers on roundels drawn on a canvas. No sponsor text or logos.
   Frame: +x forward, y up, z sideways, origin on the ground at mid-wheelbase. The car carries its own wheels (view3d skips the 2026 wheel instances). */
import * as THREE from './three.module.min.js?v=s31d7';
const TAU = Math.PI * 2;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
function cr(p0, p1, p2, p3, t) { const t2 = t * t, t3 = t2 * t; return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3); }
/* stations [x, hw, hh, yc, n] from the tail (low x) to the nose: a smooth loft (Catmull-Rom through the stations) */
function loftRings(st, sub) { const out = [], n = st.length;
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < sub; k++) { const t = k / sub, a = st[Math.max(0, i - 1)], b = st[i], c = st[i + 1], d = st[Math.min(n - 1, i + 2)];
    const r = [b[0] + (c[0] - b[0]) * t]; for (let j = 1; j < 5; j++) r.push(cr(a[j], b[j], c[j], d[j], t)); out.push(r); }
  out.push(st[n - 1].slice()); return out; }
function loftGeo(st, o) { o = o || {}; const seg = o.seg || 28, rings = loftRings(st, o.sub || 5), pos = [], idx = [], bot = o.bot, zc = o.z || 0;
  for (const r of rings) { const hw = Math.max(0.004, r[1]), hh = Math.max(0.004, r[2]), yc = r[3], e = 2 / Math.max(1.2, r[4] || 2);
    for (let j = 0; j < seg; j++) { const th = TAU * j / seg, c = Math.cos(th), s = Math.sin(th); let y = yc + hh * Math.sign(s) * Math.pow(Math.abs(s), e); if (bot != null && y < bot) y = bot;
      pos.push(r[0], y, zc + hw * Math.sign(c) * Math.pow(Math.abs(c), e)); } }
  const R = rings.length; for (let i = 0; i < R - 1; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + (j + 1) % seg, c = a + seg, d = b + seg; idx.push(a, c, b, b, c, d); }
  for (const [ri, flip] of [[0, 1], [R - 1, 0]]) { const r = rings[ri], ci = pos.length / 3; pos.push(r[0], Math.max(bot != null ? bot : -9, r[3]), zc);
    for (let j = 0; j < seg; j++) { const a = ri * seg + j, b = ri * seg + (j + 1) % seg; if (flip) idx.push(ci, a, b); else idx.push(ci, b, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
/* the body's half-width / centre / half-height at x (numbers on the sides, cockpit, helmet) */
export function stAt(st, x) { const R = loftRings(st, 8); if (x <= R[0][0]) return R[0]; for (let i = 0; i < R.length - 1; i++) if (x <= R[i + 1][0]) { const a = R[i], b = R[i + 1], t = (x - a[0]) / Math.max(1e-6, b[0] - a[0]); return a.map((v, j) => v + (b[j] - v) * t); } return R[R.length - 1]; }
/* a flat outline in the x-y plane, extruded sideways (endplates, bargeboards, fins, fences); yaw turns it about y */
function plateG(pts, th, z, yaw) { const sh = new THREE.Shape(); pts.forEach((q, i) => i ? sh.lineTo(q[0], q[1]) : sh.moveTo(q[0], q[1]));
  const g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false, curveSegments: 4 }); g.translate(0, 0, -th / 2); if (yaw) { const cx = pts.reduce((a, q) => a + q[0], 0) / pts.length; g.translate(-cx, 0, 0); g.rotateY(yaw * Math.PI / 180); g.translate(cx, 0, 0); } g.translate(0, 0, z); return g; }
/* a wing element: an airfoil (thickness t of the chord, camber cam) extruded along the span, leading edge at x; aoa in rad (nose down = positive downforce), sweep / dihedral in metres over the span */
function foilG(w, s) { const ch = w.ch, t = w.t || 0.1, cam = w.cam != null ? w.cam : 0.06, N = 14, up = [], lo = [];
  for (let i = 0; i <= N; i++) { const u = (1 - Math.cos(Math.PI * i / N)) / 2, yt = 5 * t * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4), yc = cam * 4 * u * (1 - u); up.push([-u * ch, (yc + yt) * ch]); lo.push([-u * ch, (yc - yt) * ch]); }
  const sh = new THREE.Shape(); sh.moveTo(up[0][0], -up[0][1]); for (const q of up) sh.lineTo(q[0], -q[1]); for (let i = lo.length - 1; i >= 0; i--) sh.lineTo(lo[i][0], -lo[i][1]); /* downforce: camber faces down */
  const span = w.span, g = new THREE.ExtrudeGeometry(sh, { depth: span, bevelEnabled: false, curveSegments: 2 }); g.translate(0, 0, w.z0 != null ? 0 : -span / 2);
  g.rotateZ(-(w.aoa || 0)); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const zz = P.getZ(i) + (w.z0 != null ? w.z0 : 0), f = Math.abs(zz) / Math.max(0.01, span / (w.z0 != null ? 1 : 2)); P.setX(i, P.getX(i) - (w.sweep || 0) * f); P.setY(i, P.getY(i) + (w.dih || 0) * f); P.setZ(i, zz * s); }
  g.translate(w.x, w.y, (w.z || 0) * s); g.computeVertexNormals(); return g; }
function boxG(sx, sy, sz, x, y, z, rz, ry, rx) { const g = new THREE.BoxGeometry(sx, sy, sz); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); return g; }
function cylG(r1, r2, len, x, y, z, axis, seg) { const g = new THREE.CylinderGeometry(r1, r2, len, seg || 12); if (axis === 'x') g.rotateZ(-Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2); g.translate(x, y, z); return g; }
function rodG(a, b, r) { const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A), L = d.length(), g = new THREE.CylinderGeometry(r || 0.012, r || 0.012, L, 5);
  g.translate(0, L / 2, 0); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.applyQuaternion(q); g.translate(A.x, A.y, A.z); return g; }
/* paint rules: [colour, cond]; cond: p part(s), x/y/az ranges, ny normal-y range, ch chevron [x0, k, w] (x - x0 + k|z| in [0, w]), zs side (+1/-1) */
function inR(v, r) { return !r || (v >= r[0] && v <= r[1]); }
function painter(rules) { const cs = rules.map(r => new THREE.Color(r[0]).convertSRGBToLinear ? new THREE.Color(r[0]) : new THREE.Color(r[0]));
  return (part, x, y, z, ny, out) => { let col = cs[0]; for (let i = 1; i < rules.length; i++) { const c = rules[i][1] || {}, az = Math.abs(z);
      if (c.p && (Array.isArray(c.p) ? c.p.indexOf(part) < 0 : c.p !== part)) continue; if (c.np && (Array.isArray(c.np) ? c.np.indexOf(part) >= 0 : c.np === part)) continue;
      if (!inR(x, c.x) || !inR(y, c.y) || !inR(az, c.az) || !inR(ny, c.ny)) continue;
      if (c.ch) { const d = x - c.ch[0] + c.ch[1] * az; if (d < 0 || d > c.ch[2]) continue; }
      if (c.sl) { const yy = c.sl[0] + c.sl[1] * x; if (c.sl[2] > 0 ? y < yy : y > yy) continue; } /* above / below a sloped line y = a + b*x */
      col = cs[i]; } out.copy(col); }; }
const _c = new THREE.Color(); let M_NOFLAT = false;
function colourise(g, part, paint, fixed) { if (!g.attributes.normal) g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, cl = new Float32Array(p.count * 3);
  if (g.index && !fixed && !M_NOFLAT) { g = g.toNonIndexed(); g.computeVertexNormals(); return colourise(g, part, paint, fixed); } /* liveries: one colour per triangle, crisp edges */
  if (g.index || fixed) { for (let i = 0; i < p.count; i++) { if (fixed) _c.set(fixed); else paint(part, p.getX(i), p.getY(i), p.getZ(i), n ? n.getY(i) : 0, _c); cl[i * 3] = _c.r; cl[i * 3 + 1] = _c.g; cl[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); return g; }
  /* non-indexed (extruded) parts: one colour per triangle, read at its centre */
  for (let i = 0; i < p.count; i += 3) { if (fixed) _c.set(fixed); else { let x = 0, y = 0, z = 0, ny = 0; for (let k = 0; k < 3; k++) { x += p.getX(i + k); y += p.getY(i + k); z += p.getZ(i + k); ny += n ? n.getY(i + k) : 0; } paint(part, x / 3, y / 3, z / 3, ny / 3, _c); }
    for (let k = 0; k < 3; k++) { cl[(i + k) * 3] = _c.r; cl[(i + k) * 3 + 1] = _c.g; cl[(i + k) * 3 + 2] = _c.b; } }
  g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); return g; }
function merge(list) { let n = 0; const gs = list.map(g => { const q = g.index ? g.toNonIndexed() : g; if (!q.attributes.normal) q.computeVertexNormals(); n += q.attributes.position.count; return q; });
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0;
  for (const g of gs) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); C.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; g.dispose(); }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(P, 3)); m.setAttribute('normal', new THREE.BufferAttribute(N, 3)); m.setAttribute('color', new THREE.BufferAttribute(C, 3)); m.computeBoundingSphere(); return m; }
/* tyres: treaded (blocks), slick, grooved (4 lines, 1998-2008) on a canvas wrapped round the tread */
const texCache = {};
function canvas(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; }
function treadTex(kind) { if (texCache['t' + kind]) return texCache['t' + kind];
  const cv = canvas(256, 64, (x, w, h) => { x.fillStyle = '#1b1b1d'; x.fillRect(0, 0, w, h);
    if (kind === 'tread') { x.fillStyle = '#0a0a0b'; for (let i = 0; i < 48; i++) { const u = i * w / 48; for (let r = 0; r < 4; r++) { const v = 6 + r * 14; x.fillRect(u + (r % 2) * 2.6, v, 3, 9); } } }
    else if (kind === 'groove') { x.fillStyle = '#060607'; for (let r = 0; r < 4; r++) x.fillRect(0, 9 + r * 14, w, 3); }
    else { x.fillStyle = 'rgba(255,255,255,.04)'; x.fillRect(0, 26, w, 12); } });
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (texCache['t' + kind] = t); }
function rimTex(kind, col) { const k = 'r' + kind + col; if (texCache[k]) return texCache[k];
  const cv = canvas(128, 128, (x, w, h) => { const c = w / 2; x.fillStyle = '#111'; x.fillRect(0, 0, w, h);
    if (kind === 'wire') { x.fillStyle = '#2a2a2c'; x.beginPath(); x.arc(c, c, 62, 0, TAU); x.fill(); x.strokeStyle = '#d8dade'; x.lineWidth = 1.3; for (let i = 0; i < 48; i++) { const a = i * TAU / 48, b = a + (i % 2 ? 0.5 : -0.5); x.beginPath(); x.moveTo(c + 14 * Math.cos(b), c + 14 * Math.sin(b)); x.lineTo(c + 60 * Math.cos(a), c + 60 * Math.sin(a)); x.stroke(); }
      x.lineWidth = 7; x.strokeStyle = '#c9ccd0'; x.beginPath(); x.arc(c, c, 60, 0, TAU); x.stroke(); x.fillStyle = '#c9ccd0'; x.beginPath(); x.arc(c, c, 15, 0, TAU); x.fill(); x.fillStyle = '#e8e9ea'; x.beginPath(); for (let i = 0; i < 3; i++) { const a = i * TAU / 3; x.moveTo(c, c); x.lineTo(c + 26 * Math.cos(a), c + 26 * Math.sin(a)); } x.lineWidth = 6; x.strokeStyle = '#e8e9ea'; x.stroke(); }
    else { x.fillStyle = col; x.beginPath(); x.arc(c, c, 61, 0, TAU); x.fill(); x.fillStyle = 'rgba(0,0,0,.55)'; const n = kind === 'star' ? 5 : kind === 'disc' ? 0 : kind === 'bbs' ? 0 : 8; if (kind === 'bbs' || kind === 'gun') { /* s30q: F2004 BBS forged rim, many thin spokes; MP4/4 gunmetal */ x.fillStyle = kind === 'gun' ? '#1c1d20' : '#2a2b2e'; x.beginPath(); x.arc(c, c, 54, 0, TAU); x.fill(); x.strokeStyle = col; x.lineWidth = 5; const ns = kind === 'gun' ? 6 : 12; if (kind === 'gun') x.lineWidth = 11; for (let i = 0; i < ns; i++) { const a = i * TAU / ns; x.beginPath(); x.moveTo(c + 14 * Math.cos(a), c + 14 * Math.sin(a)); x.lineTo(c + 56 * Math.cos(a + 0.12), c + 56 * Math.sin(a + 0.12)); x.stroke(); } x.fillStyle = col; x.beginPath(); x.arc(c, c, 17, 0, TAU); x.fill(); }
      for (let i = 0; i < n; i++) { const a = i * TAU / n; x.beginPath(); x.ellipse(c + 36 * Math.cos(a), c + 36 * Math.sin(a), 15, 9, a, 0, TAU); x.fill(); }
      x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.arc(c, c, 16, 0, TAU); x.fill(); x.strokeStyle = 'rgba(255,255,255,.25)'; x.lineWidth = 3; x.beginPath(); x.arc(c, c, 58, 0, TAU); x.stroke(); } });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return (texCache[k] = t); }
function numTex(num, st) { const k = 'n' + num + JSON.stringify(st); if (texCache[k]) return texCache[k];
  const cv = canvas(128, 128, (x, w, h) => { x.clearRect(0, 0, w, h); if (st.bg) { x.fillStyle = st.bg; if (st.sq) x.fillRect(8, 8, 112, 112); else { x.beginPath(); x.arc(64, 64, 60, 0, TAU); x.fill(); } }
    x.fillStyle = st.fg || '#111'; x.font = '900 ' + (String(num).length > 1 ? 70 : 84) + 'px system-ui,Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(num), 64, 68); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (texCache[k] = t); }
function nameTex(name, fg) { const k = 'm' + name + fg; if (texCache[k]) return texCache[k];
  const cv = canvas(256, 48, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = fg; x.font = 'italic 800 34px system-ui,Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name.toUpperCase(), w / 2, h / 2 + 2, w - 8); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return (texCache[k] = t); }

function grilleTex(kind) { const k = 'g' + kind; if (texCache[k]) return texCache[k];
  const cv = canvas(128, 128, (x, w, h) => { x.clearRect(0, 0, w, h); x.save(); x.beginPath(); if (kind === 'pod') x.roundRect(6, 6, 116, 116, 34); else x.ellipse(64, 64, 60, 60, 0, 0, TAU); x.clip(); x.fillStyle = '#0d0d0e'; x.fillRect(0, 0, w, h);
    if (kind === 'alfa') { x.strokeStyle = '#b9bcc2'; x.lineWidth = 3.2; for (let i = 0; i < 16; i++) { const u = 8 + i * 7.5; x.beginPath(); x.moveTo(u, 0); x.lineTo(u, h); x.stroke(); } }
    else if (kind === 'mesh') { x.strokeStyle = '#6e7176'; x.lineWidth = 1.6; for (let i = 0; i < 20; i++) { const u = i * 7; x.beginPath(); x.moveTo(u, 0); x.lineTo(u + 40, h); x.stroke(); x.beginPath(); x.moveTo(u + 40, 0); x.lineTo(u, h); x.stroke(); } }
    else if (kind === 'egg') { x.strokeStyle = '#c3c6cb'; x.lineWidth = 2.4; for (let i = 0; i < 12; i++) { const u = 6 + i * 10.5; x.beginPath(); x.moveTo(u, 0); x.lineTo(u, h); x.stroke(); x.beginPath(); x.moveTo(0, u); x.lineTo(w, u); x.stroke(); } }
    else if (kind === 'mouth' || kind === 'pod') { const gr = x.createRadialGradient(64, 70, 4, 64, 64, 64); gr.addColorStop(0, '#000'); gr.addColorStop(1, '#1d1d1f'); x.fillStyle = gr; x.fillRect(0, 0, w, h); x.strokeStyle = '#2b2b2e'; x.lineWidth = 1.5; for (let i = 0; i < 6; i++) { const v = 30 + i * 13; x.beginPath(); x.moveTo(0, v); x.lineTo(w, v); x.stroke(); } }
    else if (kind === 'merc') { x.strokeStyle = '#9ea2a8'; x.lineWidth = 3; for (let i = 0; i < 9; i++) { const v = 12 + i * 13; x.beginPath(); x.moveTo(0, v); x.lineTo(w, v); x.stroke(); } x.lineWidth = 1.5; for (let i = 0; i < 24; i++) { const u = i * 6; x.beginPath(); x.moveTo(u, 0); x.lineTo(u, h); x.stroke(); } }
    else if (kind === 'nostril') { x.fillStyle = '#050506'; x.fillRect(0, 0, w, h); x.strokeStyle = '#38383c'; x.lineWidth = 2; for (let i = 0; i < 8; i++) { const v = 8 + i * 16; x.beginPath(); x.moveTo(0, v); x.lineTo(w, v); x.stroke(); } }
    else { x.strokeStyle = '#3a3b3f'; x.lineWidth = 2; for (let i = 0; i < 10; i++) { const v = 10 + i * 12; x.beginPath(); x.moveTo(0, v); x.lineTo(w, v); x.stroke(); } }
    x.restore(); if (kind === 'pod') { /* no rim */ } else { x.strokeStyle = kind === 'alfa' || kind === 'mesh' || kind === 'egg' || kind === 'merc' ? '#dfe2e6' : kind === 'mouth' ? '#5a0c0c' : '#222'; x.lineWidth = kind === 'mouth' ? 5 : 8; x.beginPath(); x.ellipse(64, 64, 58, 58, 0, 0, TAU); x.stroke(); } });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return (texCache[k] = t); }

/* s30q: plain colour shapes for the liveries (no words): a yellow shell, a yellow shield with a black horse silhouette, a white chevron */
function patchTex(kind) { const k = 'pa' + kind; if (texCache[k]) return texCache[k];
  const cv = canvas(128, 128, (x, w, h) => { x.clearRect(0, 0, w, h);
    if (kind === 'shell') { x.fillStyle = '#d4141c'; x.beginPath(); x.moveTo(64, 120); x.lineTo(26, 112); x.quadraticCurveTo(-4, 70, 18, 38); x.quadraticCurveTo(64, -6, 110, 38); x.quadraticCurveTo(132, 70, 102, 112); x.closePath(); x.fill();
      x.fillStyle = '#ffd21a'; x.beginPath(); x.moveTo(64, 112); x.lineTo(32, 104); x.quadraticCurveTo(8, 70, 26, 42); x.quadraticCurveTo(64, 4, 102, 42); x.quadraticCurveTo(120, 70, 96, 104); x.closePath(); x.fill();
      x.strokeStyle = '#d4141c'; x.lineWidth = 5; for (let i = -3; i <= 3; i++) { x.beginPath(); x.moveTo(64, 108); x.lineTo(64 + i * 14, 30 + Math.abs(i) * 6); x.stroke(); } }
    else if (kind === 'shield') { x.fillStyle = '#ffcf00'; x.beginPath(); x.moveTo(18, 8); x.lineTo(110, 8); x.lineTo(110, 70); x.quadraticCurveTo(108, 104, 64, 122); x.quadraticCurveTo(20, 104, 18, 70); x.closePath(); x.fill();
      x.fillStyle = '#0a9a3a'; x.fillRect(18, 8, 31, 9); x.fillStyle = '#fff'; x.fillRect(49, 8, 30, 9); x.fillStyle = '#d4141c'; x.fillRect(79, 8, 31, 9);
      x.fillStyle = '#111'; x.beginPath(); x.moveTo(44, 104); x.lineTo(52, 74); x.quadraticCurveTo(40, 60, 50, 44); x.lineTo(58, 30); x.quadraticCurveTo(70, 22, 76, 34); x.lineTo(86, 30); x.lineTo(80, 44); x.quadraticCurveTo(86, 62, 74, 72); x.lineTo(80, 104); x.lineTo(70, 104); x.lineTo(66, 80); x.lineTo(58, 80); x.lineTo(54, 104); x.closePath(); x.fill(); }
    else if (kind === 'chev') { x.fillStyle = '#f3f3f1'; x.beginPath(); x.moveTo(0, 20); x.lineTo(70, 20); x.lineTo(128, 64); x.lineTo(70, 108); x.lineTo(0, 108); x.lineTo(50, 64); x.closePath(); x.fill(); }
    else if (kind === 'dot') { x.fillStyle = '#f3f3f1'; x.beginPath(); x.arc(64, 64, 58, 0, TAU); x.fill(); } });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (texCache[k] = t); }

/* s30q (the player on the remade F2004: "there's no sponsors"): the real sponsors as flat decals from one small canvas atlas per car (4 x 4 cells of 256 x 128).
   Tobacco as the cars ran at the tobacco-banned races: the Marlboro areas stay plain white, no word. */
const SPON_TOBACCO = true; /* s30q: the player asked for the Marlboro wordmarks too, as on the real cars; false = the plain white tobacco-ban look */
const SPON_ART = {}; /* s30s: cars whose atlas cells are drawn as the real logos (shapes, colours, fonts) by their own painter */
const SPON = {
  f2004: [['vodafone', '#e60000', '#fff', 'circle'], ['vodafone', '#fff', null], ['Shell', '#d4141c', null, 'shell'], ['shield'], ['Bridgestone', '#111', '#fff'], ['AMD', '#111', null],
    ['FIAT', '#fff', null], ['acer', '#fff', null], ['Shell V-Power', '#d4141c', '#fff'], ['Bridgestone', '#fff', null], ['vodafone', '#e60000', null], ['AMD', '#fff', null], ['', null, null, 'shell'], ['Marlboro', '#111', null]],
  mp44: [['Shell', '#d4141c', null, 'shell'], ['HONDA', '#fff', null], ['GOODYEAR', '#111', null], ['BOSS', '#111', null], ['McLaren', '#111', null], ['HONDA', '#d4141c', null], ['GOODYEAR', '#f2c200', '#1d3a8a'], ['', null, null, 'mband'], ['Marlboro', '#111', null], ['Marlboro', '#fff', null], ['', null, null, 'hbox'], ['POWERED by HONDA', '#111', null, 'phonda'], ['HERCULES', '#111', '#f4f4f2']] }; /* s30s: + the Honda H in its box (nose), POWERED by HONDA (engine cover) and HERCULES (rear endplates), from the photos */
function sponTex(id) { const k = 'sp' + id; if (texCache[k]) return texCache[k];
  const L = SPON[id] || [], cv = canvas(1024, 512, (x) => { x.clearRect(0, 0, 1024, 512);
    L.forEach((it, i) => { const cx = (i % 4) * 256, cy = Math.floor(i / 4) * 128, [txt, fg, bg, shp] = it; x.save(); x.translate(cx, cy);
      if (SPON_ART[id]) { SPON_ART[id](x, it); x.restore(); return; }
      if (txt === 'shield') { x.fillStyle = '#ffcf00'; x.beginPath(); x.moveTo(98, 8); x.lineTo(158, 8); x.lineTo(158, 70); x.quadraticCurveTo(156, 104, 128, 120); x.quadraticCurveTo(100, 104, 98, 70); x.closePath(); x.fill();
        x.fillStyle = '#0a9a3a'; x.fillRect(98, 8, 20, 8); x.fillStyle = '#fff'; x.fillRect(118, 8, 20, 8); x.fillStyle = '#d4141c'; x.fillRect(138, 8, 20, 8);
        x.fillStyle = '#111'; x.beginPath(); x.moveTo(116, 104); x.lineTo(121, 76); x.quadraticCurveTo(112, 62, 120, 46); x.lineTo(126, 30); x.quadraticCurveTo(136, 24, 140, 36); x.lineTo(148, 32); x.lineTo(143, 46); x.quadraticCurveTo(148, 64, 138, 74); x.lineTo(143, 104); x.lineTo(136, 104); x.lineTo(132, 82); x.lineTo(126, 82); x.lineTo(123, 104); x.closePath(); x.fill(); x.restore(); return; }
      if (shp === 'circle') { x.fillStyle = bg; x.beginPath(); x.arc(128, 64, 62, 0, TAU); x.fill(); x.fillStyle = fg; x.beginPath(); x.arc(128, 44, 22, 0, TAU); x.fill(); x.fillStyle = bg; x.beginPath(); x.arc(134, 44, 11, 0, TAU); x.fill();
        x.fillStyle = fg; x.font = 'bold 30px Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 128, 92); x.restore(); return; }
      if (shp === 'mband') { /* the rear-wing plate as raced at the tobacco-banned races: white band, red chevrons at each end, no word */ x.fillStyle = '#f5f5f3'; x.fillRect(0, 24, 256, 80); x.fillStyle = '#f2341f'; for (const [x0, d] of [[6, 1], [250, -1]]) { x.beginPath(); x.moveTo(x0, 30); x.lineTo(x0 + d * 34, 30); x.lineTo(x0 + d * 50, 64); x.lineTo(x0 + d * 34, 98); x.lineTo(x0, 98); x.lineTo(x0 + d * 16, 64); x.closePath(); x.fill(); } if (SPON_TOBACCO) { x.fillStyle = '#111'; x.font = 'bold 50px Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Marlboro', 128, 66); } x.restore(); return; }
      if (shp === 'phonda') { /* s30s: the H box, then POWERED by small over HONDA big */ x.strokeStyle = '#111'; x.lineWidth = 5; x.beginPath(); x.roundRect(8, 26, 60, 76, 10); x.stroke(); x.fillStyle = '#111'; x.beginPath(); x.moveTo(20, 38); x.lineTo(30, 37); x.lineTo(32, 60); x.lineTo(44, 60); x.lineTo(46, 37); x.lineTo(56, 38); x.lineTo(53, 90); x.lineTo(44, 91); x.lineTo(44, 70); x.lineTo(32, 70); x.lineTo(32, 91); x.lineTo(23, 90); x.closePath(); x.fill();
        x.textAlign = 'left'; x.textBaseline = 'middle'; x.font = 'bold 26px Arial,sans-serif'; x.fillText('POWERED by', 80, 44); x.font = 'bold 50px Georgia,Times New Roman,serif'; x.fillText('HONDA', 78, 88); x.restore(); return; }
      if (shp === 'hbox') { /* s30s: the Honda H in its rounded box (the MP4/4 nose and cockpit sides) */ x.strokeStyle = '#111'; x.lineWidth = 7; x.beginPath(); x.roundRect(88, 14, 80, 100, 14); x.stroke(); x.fillStyle = '#111'; x.beginPath(); x.moveTo(104, 30); x.lineTo(118, 28); x.lineTo(120, 58); x.lineTo(136, 58); x.lineTo(138, 28); x.lineTo(152, 30); x.lineTo(148, 98); x.lineTo(136, 100); x.lineTo(136, 72); x.lineTo(120, 72); x.lineTo(120, 100); x.lineTo(108, 98); x.closePath(); x.fill(); x.restore(); return; }
      if (bg) { x.fillStyle = bg; x.fillRect(4, 18, 248, 92); }
      let tx = 128; if (shp === 'shell' && !txt) { x.translate(64, 0); } if (shp === 'shell') { /* the shell mark beside the word */ x.save(); x.translate(10, 14); x.scale(0.78, 0.78); x.fillStyle = '#d4141c'; x.beginPath(); x.moveTo(64, 120); x.lineTo(26, 112); x.quadraticCurveTo(-4, 70, 18, 38); x.quadraticCurveTo(64, -6, 110, 38); x.quadraticCurveTo(132, 70, 102, 112); x.closePath(); x.fill();
        x.fillStyle = '#ffd21a'; x.beginPath(); x.moveTo(64, 112); x.lineTo(32, 104); x.quadraticCurveTo(8, 70, 26, 42); x.quadraticCurveTo(64, 4, 102, 42); x.quadraticCurveTo(120, 70, 96, 104); x.closePath(); x.fill(); x.restore(); tx = 170; }
      x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; const big = txt.length <= 4; let fs = big ? 84 : 64; x.font = txt === 'Marlboro' ? 'bold ' + fs + 'px Georgia,serif' : (txt === 'vodafone' || txt === 'acer' ? 'bold ' : '900 ') + (txt === 'Bridgestone' || txt === 'McLaren' || txt === 'Shell' || txt === 'Shell V-Power' ? 'italic ' : '') + (txt === 'Marlboro' ? '' : fs + 'px Arial,sans-serif');
      const maxW = shp === 'shell' ? 160 : 240; while (x.measureText(txt).width > maxW && fs > 18) { fs -= 4; x.font = x.font.replace(/\d+px/, fs + 'px'); }
      x.fillText(txt, tx, 66); x.restore(); }); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; return (texCache[k] = t); }
/* the outer surface of a loft at (x, y): its z, so a side decal sits on the skin */
function loftZ(st, x, y, zc) { const r = stAt(st, x), hw = r[1], hh = r[2], yc = r[3], e = 2 / Math.max(1.2, r[4] || 2); const s = Math.min(1, Math.abs((y - yc) / hh) ** (1 / e)); return (zc || 0) + hw * Math.pow(Math.max(0, 1 - s * s), e / 2); }

/* s30q: a colour panel that hugs a loft's skin with its edge exactly on the livery line (a strip sampled over the surface, raised a few mm), so the big colour
   boundaries (the MP4/4 chevron, the F2004 engine-cover panel) are crisp instead of following the triangles. mode 'top': fn(x) = [zLo, zHi]; mode 'side': fn(x) = [yLo, yHi] on the +z side. */
function skinG(st, zc, x0, x1, nx, nu, mode, fn, lift) { const pos = [], idx = []; lift = lift || 0.004;
  for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, r = stAt(st, x), hw = Math.max(0.004, r[1]), hh = Math.max(0.004, r[2]), yc = r[3], e = 2 / Math.max(1.2, r[4] || 2), [a, b] = fn(x, r);
    for (let j = 0; j <= nu; j++) { const q = a + (b - a) * j / nu; let y, z;
      if (mode === 'top') { const c = Math.min(1, Math.abs(q) / hw) ** (1 / e), s = Math.sqrt(Math.max(0, 1 - c * c)); z = q; y = yc + hh * s ** e; }
      else { const s = Math.min(1, Math.abs(q - yc) / hh) ** (1 / e), c = Math.sqrt(Math.max(0, 1 - s * s)); y = q; z = hw * c ** e; }
      const nyv = (y - yc) / hh, nzv = z / hw, nl = Math.hypot(nyv, nzv) || 1; pos.push(x, y + lift * nyv / nl, zc + z + lift * nzv / nl); } }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nu; j++) { const a = i * (nu + 1) + j, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
/* the z where a loft section reaches height y (its half-width at that height) */
function zAtY(r, y) { const hw = r[1], hh = r[2], yc = r[3], e = 2 / Math.max(1.2, r[4] || 2), s = Math.min(1, Math.abs(y - yc) / hh) ** (1 / e); return hw * Math.sqrt(Math.max(0, 1 - s * s)) ** e; }
const geoCache = new Map();
/* build the static body (cached per car id): 4 merged meshes by material (paint, satin black, metal, glass) */
function buildBody(spec) { if (spec.m.bespoke === 'f2004') return buildF2004(spec); if (spec.m.bespoke === 'mp44') return buildMP44(spec); /* s30q */ if (spec.m.bespoke === 'alfa158') return buildALFA158(spec); /* s30r */ const M = spec.m, P = painter(M.paint), L = { p: [], k: [], m: [], g: [] };
  const add = (mat, part, g, fixed) => { L[mat].push(colourise(g, part, P, mat === 'p' && !fixed ? null : fixed || (mat === 'k' ? M.kc || '#141416' : mat === 'm' ? '#b9bcc2' : '#aac6dd'))); };
  const bot = M.bot != null ? M.bot : 0.08;
  add('p', 'body', loftGeo(M.body, { bot, seg: M.seg || 64, sub: 14 }));
  if (M.pods) for (const s of [1, -1]) add('p', 'pod', loftGeo(M.pods.st, { z: s * M.pods.z, bot: M.pods.bot != null ? M.pods.bot : bot, seg: 40, sub: 16 }));
  if (M.ab) add('p', 'ab', loftGeo(M.ab, { seg: 28, sub: 8 }));
  if (M.cover) add('p', 'cov', loftGeo(M.cover, { bot, seg: 24, sub: 5 }));
  for (const e of (M.extra || [])) { const k = e[0];
    if (k === 'box') add(e[1], e[2], boxG(...e[3]), e[4]);
    else if (k === 'sbox') for (const s of [1, -1]) { const a = e[3].slice(); a[5] *= s; if (a[7]) a[7] *= s; if (a[8]) a[8] *= s; add(e[1], e[2], boxG(...a), e[4]); }
    else if (k === 'cyl') add(e[1], e[2], cylG(...e[3]), e[4]);
    else if (k === 'scyl') for (const s of [1, -1]) { const a = e[3].slice(); a[5] *= s; add(e[1], e[2], cylG(...a), e[4]); }
    else if (k === 'loft') add(e[1], e[2], loftGeo(e[3], e[5] || {}), e[4]);
    else if (k === 'sloft') for (const s of [1, -1]) add(e[1], e[2], loftGeo(e[3], Object.assign({}, e[5] || {}, { z: s * (e[5] && e[5].z || 0) })), e[4]);
    else if (k === 'rod') add(e[1], e[2], rodG(e[3], e[4], e[5]), e[6]);
    else if (k === 'srod') for (const s of [1, -1]) add(e[1], e[2], rodG([e[3][0], e[3][1], e[3][2] * s], [e[4][0], e[4][1], e[4][2] * s], e[5]), e[6]);
    else if (k === 'plate' || k === 'splate') for (const s of (k === 'splate' ? [1, -1] : [1])) add(e[1], e[2], plateG(e[3], e[4], s * e[5], e[6]), e[7]); /* [k, mat, part, [[x,y]..], thick, z, yawDeg, col] */
    else if (k === 'wing' || k === 'swing') for (const s of (k === 'swing' ? [1, -1] : [1])) add(e[1], e[2], foilG(e[3], s), e[4]); /* [k, mat, part, {x,y,z,span,ch,aoa,t,cam,sweep,dih}, col] */
    else if (k === 'tor' || k === 'stor') for (const s of (k === 'stor' ? [1, -1] : [1])) { const a = e[3], g = new THREE.TorusGeometry(a[0], a[1], 8, 20, a[6] != null ? a[6] : TAU); if (a[7]) g.rotateX(a[7]); if (a[8]) g.rotateY(a[8]); if (a[9]) g.rotateZ(a[9]); g.translate(a[2], a[3], s * a[4]); add(e[1], e[2], g, e[4]); }
    else if (k === 'sph' || k === 'ssph') for (const s of (k === 'ssph' ? [1, -1] : [1])) { const a = e[3], g = new THREE.SphereGeometry(1, 16, 10); g.scale(a[3], a[4], a[5]); g.translate(a[0], a[1], s * a[2]); add(e[1], e[2], g, e[4]); } }
  /* wings: [x, y, span, chord, aoa, epH, elements, epLen] */
  /* wings: [x (leading edge), y, span, chord, aoa, endplate height, elements, endplate length, {o: options}] as real airfoils with flat endplates */
  const wing = (w, part) => { if (!w) return; const [x, y, span, ch, aoa, epH, nel, epL, o0] = w, o = o0 || {}, n = nel || 1; let cx = x, cy = y;
    for (let i = 0; i < n; i++) { const c = ch / n * (i ? (o.k2 || 0.85) : 1.15); add('p', part, foilG({ x: cx, y: cy, span: span - 0.02, ch: c, aoa: (aoa || 0.12) + i * (o.step || 0.22), t: o.t || 0.12, cam: o.cam != null ? o.cam : 0.07, sweep: o.sweep || 0, dih: o.dih || 0 }, 1));
      cx -= c * Math.cos((aoa || 0.12) + i * 0.2) * 0.86; cy += c * Math.sin((aoa || 0.12) + i * 0.22) * 0.85 + 0.012; }
    if (epH) { const L0 = epL || ch * 1.2, x0 = x + 0.04, x1 = x0 - L0, yb = y - epH * (o.epLo != null ? o.epLo : 0.45), yt = yb + epH;
      const pts = o.epPts ? o.epPts.map(q => [x0 + q[0] * (x1 - x0), yb + q[1] * epH]) : [[x0, yb + epH * 0.1], [x0, yt - epH * 0.08], [x0 - L0 * 0.08, yt], [x1, yt], [x1, yb], [x0 - L0 * 0.1, yb]];
      for (const s of [1, -1]) add('p', part + 'ep', plateG(pts, o.epT || 0.014, s * (span / 2 + 0.002))); } };
  wing(M.fw, 'fw'); wing(M.rw, 'rw'); wing(M.rw2, 'rw');
  if (M.rwPost) add('k', 'post', boxG(0.05, M.rwPost[1], 0.03, M.rwPost[0], M.rwPost[2], 0));
  /* suspension arms to each wheel */
  const wf = M.wf, wr = M.wr, xf = M.wb / 2, xr = -M.wb / 2, tf = M.tf / 2, tr = M.tr / 2, sc = M.susp || '#1a1a1c';
  const arms = (x, r, t, inner) => { for (const s of [1, -1]) { add('k', 'susp', rodG([x + 0.12, r + 0.06, s * inner], [x, r + 0.02, s * (t - 0.06)], 0.014), sc); add('k', 'susp', rodG([x - 0.16, r - 0.08, s * inner], [x, r - 0.06, s * (t - 0.06)], 0.014), sc); } };
  if (!M.noArms) { arms(xf, wf[0], tf, M.armIn != null ? M.armIn : 0.2); if (M.six) arms(M.six[2], M.six[0], tf, 0.2); arms(xr, wr[0], tr, M.armInR != null ? M.armInR : 0.25); }
  /* cockpit opening + steering wheel + windscreen */
  const ck = M.ck, top = stAt(M.body, ck[0]); const ty = top[3] + top[2];
  { const g = cylG(1, 1, 0.03, 0, 0, 0, 'y', 22); g.scale(ck[1], 1, ck[2]); g.translate(ck[0], ty - 0.008, 0); add('k', 'cock', g, '#0b0b0c'); }
  if (!M.noSw) { const sw = new THREE.TorusGeometry(M.swR || 0.14, 0.014, 6, 20); /* s30q: noSw (F2002) = no body-scale wheel ring, its deep cockpit eye sits right behind it */ sw.rotateY(Math.PI / 2); sw.rotateZ(M.swA || 0.5); sw.translate(ck[0] + ck[1] * 0.55, ty + (M.swY || 0.04), 0); add('k', 'sw', sw, '#222'); }
  if (M.screen && M.screen[4] === 'wrap') { /* a wrap-around aero screen: an arc of a cylinder in front of the cockpit, raked back */ const s = M.screen, R = s[2] / 2, h = s[1], th = s[5] || 2.2;
    const g = new THREE.CylinderGeometry(R, R * 1.08, h, 18, 1, true, Math.PI / 2 - th / 2, th); g.translate(0, h / 2, 0); g.rotateZ(-(s[3] || -0.4)); g.translate(ck[0] + ck[1] * 0.95 - R * 0.7 + (s[6] || 0), ty - 0.01, 0); add('g', 'glass', g);
    }
  else if (M.screen) { const s = M.screen; add('g', 'glass', boxG(0.012, s[1], s[2], ck[0] + ck[1] * 0.92, ty + s[1] * 0.42, 0, s[3] || -0.5)); }
  if (M.mirrors) for (const s of [1, -1]) { const m = M.mirrors; add('p', 'mir', boxG(0.05, 0.05, 0.1, m[0], m[1], s * m[2])); add('k', 'mir', rodG([m[0], m[1] - 0.03, s * (m[2] - 0.05)], [m[0] - 0.02, m[1] - 0.12, s * (m[2] - 0.2)], 0.01)); }
  if (M.floor) add('k', 'floor', boxG(M.floor[1] - M.floor[0], 0.03, M.floor[2], (M.floor[0] + M.floor[1]) / 2, 0.055, 0), '#151517');
  const out = {}; for (const k in L) out[k] = L[k].length ? merge(L[k]) : null; out.ty = ty; return out; }


/* s30q (the player: "the F2004 needs a remake", with 4 photos of the real car; "the livery is one of the most important parts of the classic"): the F2004 gets its own
   hand-built body instead of the shared parametric one. Same frame (+x forward, metres, origin mid-wheelbase), same 4 merged meshes, same wheels/driver/decals.
   Shapes from the photos: high narrow nose sloping down to a wide low two-element front wing with curved endplates, two pylons; bargeboards behind the front wheels;
   sidepods undercut at the front, sloping down to the rear, chimneys and flip-ups; tall rounded airbox and a narrow fin-less spine down to a tall narrow rear wing
   with big flat endplates; black floor and diffuser. Livery from the photos as plain colour blocks (no words): Marlboro-era red, white rear-wing elements and endplate
   tops, white engine-cover side panel, white front-wing flaps and endplate edges, white sidepod bottom band, carbon floor/bargeboards/diffuser. */
const F04R = '#c8070b', F04W = '#f3f3f1', F04K = '#121214';
function f04paint(part, x, y, z, ny, out) { const az = Math.abs(z); let c = F04R;
  if (part === 'body') { if (y < 0.12 && x < 0.9) c = F04K; }
  else if (part === 'pod') { const yw = 0.25 - (x - 0.3) * 0.05; if (ny < -0.93) c = F04K; else if (x > -0.85 && x < 0.8 && y < yw && az > 0.56) c = F04W; }
  else if (part === 'ab') { /* the big white engine-cover side panel behind the airbox, its lower edge sloping down to the back */
  }
  else if (part === 'rwep') { c = y > 0.64 ? F04W : F04R; }
  else if (part === 'rw') { c = ny < -0.3 ? F04K : F04W; }
  else if (part === 'fwm') { c = ny < -0.3 ? F04K : (x > 2.3 ? F04W : F04R); }
  else if (part === 'fwf') { c = ny < -0.3 ? F04K : (az > 0.3 && az < 0.5 && y < 0.21 ? F04W : F04R); }
  else if (part === 'fwep') { c = y > 0.245 || (y < 0.075 && x > 2.13) ? F04W : F04R; }
  else if (part === 'fedge') { c = y > 0.071 && Math.abs(az - 0.6) < 0.012 ? F04R : F04W; }
  out.set(c); }
function buildF2004(spec) { const M = spec.m, L = { p: [], k: [], m: [], g: [] };
  const add = (mat, part, g, fixed) => { L[mat].push(colourise(g, part, f04paint, mat === 'p' && !fixed ? null : fixed || (mat === 'k' ? F04K : mat === 'm' ? '#b9bcc2' : '#aac6dd'))); };
  const F = (x, y, z, span, ch, aoa, o) => Object.assign({ x, y, z: z || 0, span, ch, aoa, t: 0.11, cam: 0.07 }, o || {});
  /* the tub, nose and engine cover */ add('p', 'body', loftGeo(M.body, { bot: 0.055, seg: 44, sub: 7 }));
  /* sidepods */ for (const s of [1, -1]) add('p', 'pod', loftGeo(M.pods.st, { z: s * M.pods.z, bot: 0.055, seg: 44, sub: 9 }));
  /* airbox + spine */ add('p', 'ab', loftGeo(M.ab, { seg: 48, sub: 10 }));
  { const g = cylG(1, 1, 0.02, 0, 0, 0, 'x', 20); g.scale(1, 0.085, 0.07); g.translate(M.ab[0][0] + 0.012, M.ab[0][3] + 0.01, 0); add('k', 'abface', g, '#050506'); }
  /* the white engine-cover panel (both sides), its front edge sloping forward up to the airbox */
  for (const s of [1, -1]) { const g = skinG(M.ab, 0, -1.12, -0.33, 40, 8, 'side', (x, r) => { const yb = x > -0.5 ? 0.64 + (x + 0.5) * 1.2 : 0.64 + (x + 0.5) * 0.12, yt = r[3] + r[2] * 0.82; return [Math.min(yb, yt), yt]; }); if (s < 0) { g.scale(1, 1, -1); const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.computeVertexNormals(); } add('p', 'abw', g, F04W); }
  /* intake mouths of the sidepods */ for (const s of [1, -1]) { const g = cylG(1, 1, 0.02, 0, 0, 0, 'x', 18); g.scale(1, 0.1, 0.12); g.translate(0.86, 0.41, s * 0.45); add('k', 'podface', g, '#070708'); }
  /* chimneys on the sidepods, black mouths */ for (const s of [1, -1]) { add('p', 'chim', cylG(0.045, 0.06, 0.14, -0.62, 0.52, s * 0.42, 'y', 12)); add('k', 'chimT', cylG(0.036, 0.036, 0.02, -0.62, 0.59, s * 0.42, 'y', 10), '#050506'); }
  /* floor (stepped), plank, diffuser */
  add('k', 'floor', boxG(2.45, 0.022, 1.28, -0.25, 0.045, 0)); add('k', 'floor', boxG(0.5, 0.022, 0.66, 1.1, 0.045, 0)); add('k', 'floor', boxG(0.55, 0.022, 0.98, -1.68, 0.06, 0));
  add('k', 'diff', boxG(0.55, 0.014, 0.9, -1.75, 0.15, 0, -0.42)); for (const zf of [0, 0.22, 0.43]) for (const s of (zf ? [1, -1] : [1])) add('k', 'diff', plateG([[-1.48, 0.05], [-2.03, 0.05], [-2.03, 0.27], [-1.62, 0.09]], 0.012, s * zf));
  /* the white floor edge under the sidepods, with its thin red line */ for (const s of [1, -1]) add('p', 'fedge', boxG(1.6, 0.02, 0.1, -0.2, 0.05, s * 0.6));
  /* bargeboards behind the front wheels, and the turning vanes under the nose */
  for (const s of [1, -1]) { add('k', 'barge', plateG([[1.18, 0.055], [1.12, 0.28], [1.02, 0.33], [0.92, 0.3], [0.9, 0.055]], 0.012, s * 0.4, s * 6), '#9a9ea4');
    add('k', 'barge', plateG([[1.36, 0.06], [1.3, 0.24], [1.16, 0.26], [1.12, 0.06]], 0.01, s * 0.3, s * 4)); }
  /* front wing: two pylons, mainplane across, a flap each side rising to the outside, curved endplates */
  for (const s of [1, -1]) add('k', 'pyl', plateG([[2.23, 0.1], [2.13, 0.38], [1.95, 0.42], [2.01, 0.1]], 0.016, s * 0.075));
  add('p', 'fwm', foilG(F(2.43, 0.085, 0, 1.4, 0.3, 0.07, { dih: 0.025, cam: 0.08 }), 1));
  for (const s of [1, -1]) { add('p', 'fwf', foilG(F(2.21, 0.165, 0, 0.47, 0.17, 0.5, { z0: 0.22, dih: 0.03, t: 0.1 }), s));
    add('p', 'fwf', foilG(F(2.1, 0.225, 0, 0.3, 0.1, 0.72, { z0: 0.39, t: 0.1 }), s));
    add('p', 'fwep', plateG([[2.45, 0.03], [2.43, 0.16], [2.36, 0.25], [2.23, 0.285], [1.97, 0.27], [1.905, 0.215], [1.91, 0.2], [1.93, 0.03]], 0.016, s * 0.705), F04R); add('p', 'fwep', plateG([[2.36, 0.07], [2.35, 0.2], [2.04, 0.2], [2.04, 0.07]], 0.006, s * 0.716), F04W);
    add('p', 'fwep', boxG(0.5, 0.012, 0.03, 2.19, 0.034, s * 0.705), F04W);
    add('k', 'fwft', boxG(0.5, 0.012, 0.05, 2.19, 0.032, s * 0.69)); }
  /* suspension: wishbones from the high nose and the gearbox, pushrods, track rods */
  const R = (a, b, r) => add('k', 'susp', rodG(a, b, r || 0.013));
  for (const s of [1, -1]) { const zf = 0.6;
    R([1.78, 0.53, s * 0.09], [1.53, 0.45, s * zf]); R([1.32, 0.5, s * 0.15], [1.53, 0.45, s * zf]); R([1.82, 0.43, s * 0.1], [1.525, 0.2, s * zf]); R([1.28, 0.37, s * 0.17], [1.525, 0.2, s * zf]);
    R([1.5, 0.21, s * (zf - 0.03)], [1.42, 0.56, s * 0.13], 0.011); R([1.63, 0.44, s * 0.12], [1.62, 0.34, s * zf], 0.01);
    const zr = 0.52; R([-1.25, 0.42, s * 0.14], [-1.525, 0.43, s * zr]); R([-1.75, 0.4, s * 0.1], [-1.525, 0.43, s * zr]); R([-1.2, 0.17, s * 0.2], [-1.525, 0.16, s * zr]); R([-1.8, 0.17, s * 0.12], [-1.525, 0.16, s * zr]);
    R([-1.5, 0.17, s * (zr - 0.03)], [-1.55, 0.42, s * 0.12], 0.011); }
  /* gearbox / crash structure under the rear wing, rain light */
  add('p', 'gbx', loftGeo([[-1.55, 0.1, 0.1, 0.27, 2.6], [-1.85, 0.08, 0.08, 0.27, 2.6], [-2.1, 0.05, 0.055, 0.28, 2.4], [-2.16, 0.035, 0.04, 0.28, 2.2]], { seg: 16, sub: 3 }));
  add('k', 'light', boxG(0.02, 0.05, 0.07, -2.165, 0.28, 0), '#3a0505');
  /* rear wing: tall flat endplates (white tops), 3 white elements up top, a dark beam wing low, the centre pillar */
  for (const s of [1, -1]) { add('p', 'rwep', plateG([[-1.62, 0.36], [-1.62, 0.64], [-2.215, 0.64], [-2.22, 0.42], [-1.95, 0.33]], 0.016, s * 0.465), F04R); add('p', 'rwep', plateG([[-1.62, 0.64], [-1.62, 0.9], [-1.66, 0.96], [-2.2, 0.98], [-2.215, 0.64]], 0.016, s * 0.465), F04W); }
  add('p', 'rw', foilG(F(-1.68, 0.83, 0, 0.92, 0.25, 0.2, { cam: 0.08 }), 1)); add('p', 'rw', foilG(F(-1.92, 0.885, 0, 0.92, 0.19, 0.48), 1)); add('p', 'rw', foilG(F(-2.09, 0.935, 0, 0.92, 0.1, 0.78), 1));
  add('k', 'beam', foilG(F(-1.85, 0.43, 0, 0.9, 0.2, 0.15), 1)); add('k', 'post', plateG([[-1.78, 0.3], [-1.74, 0.8], [-1.88, 0.8], [-1.98, 0.3]], 0.022, 0));
  /* flip-ups and the little winglets ahead of the rear wheels, on the sidepods */
  for (const s of [1, -1]) { add('k', 'flip', foilG(F(-0.93, 0.43, 0, 0.16, 0.14, 0.35, { z0: 0.44 }), s)); add('k', 'flip', plateG([[-1.0, 0.33], [-0.96, 0.5], [-1.12, 0.5], [-1.15, 0.33]], 0.012, s * 0.6));
    add('k', 'flip', plateG([[-1.08, 0.055], [-1.06, 0.26], [-1.2, 0.3], [-1.22, 0.055]], 0.012, s * 0.56)); }
  /* mirrors on stalks, out on the sidepods */ for (const s of [1, -1]) { add('p', 'mir', loftGeo([[0.72, 0.004, 0.004, 0.67, 2], [0.7, 0.07, 0.035, 0.67, 2.6], [0.62, 0.07, 0.035, 0.67, 2.6], [0.6, 0.004, 0.004, 0.67, 2]], { z: s * 0.5, seg: 12, sub: 2 }));
    add('k', 'mir', boxG(0.003, 0.05, 0.12, 0.599, 0.67, s * 0.5), '#3d4650'); R([0.64, 0.64, s * 0.46], [0.62, 0.52, s * 0.4], 0.009); }
  /* a dark inner tub so nothing shows through the car from the seat, and the small pointed nose tip */ add('k', 'tub', boxG(1.2, Math.max(0.1, stAt(M.body, 0.3)[3] + stAt(M.body, 0.3)[2] - 0.2), 0.34, 0.2, 0.1 + Math.max(0.1, stAt(M.body, 0.3)[3] + stAt(M.body, 0.3)[2] - 0.2) / 2, 0), '#08080a');
  add('p', 'body', loftGeo([[2.3, 0.1, 0.06, 0.3, 2.0], [2.37, 0.06, 0.045, 0.295, 2.0], [2.43, 0.025, 0.022, 0.29, 2.0], [2.46, 0.006, 0.006, 0.288, 2.0]], { seg: 20, sub: 3 }), F04R);
  /* cockpit opening (dark), padded headrest sides, the wheel inside */
  const ck = M.ck, top = stAt(M.body, ck[0]); const ty = top[3] + top[2];
  { const g = cylG(1, 1, 0.03, 0, 0, 0, 'y', 22); g.scale(ck[1] * 0.75, 1, ck[2]); g.translate(ck[0] - ck[1] * 0.85, ty - 0.006, 0); add('k', 'cock', g, '#060607'); } /* the opening ends where the dash starts, so from the seat the red top and nose show ahead */
  for (const s of [1, -1]) add('k', 'pad', boxG(0.34, 0.05, 0.05, ck[0] - ck[1] * 0.55, ty + 0.012, s * (ck[2] - 0.03)), '#1a1a1c');
  const out = {}; for (const k in L) out[k] = L[k].length ? merge(L[k]) : null; out.ty = ty; return out; }

/* s30q (the player, next: the 1988 McLaren MP4/4, with 5 photos of the real car): its own hand-built body like the F2004. Very low flat tub with a low pointed nose,
   long low sidepods, a low-line engine cover behind a slim roll hoop, single front wing with small endplates, big two-element rear wing over a beam wing.
   Livery from the photos as plain colour blocks: fluorescent red-orange top (nose chevron, cockpit surround, engine cover, sidepod tops), white lower body,
   sidepod sides and front wing; rear wing red-orange with a white band, red-orange endplates with white lower parts; dark diffuser; gunmetal wheels. */
const MPR = '#f2341f', MPW = '#f5f5f3';
function mp44paint(part, x, y, z, ny, out) { const az = Math.abs(z); let c = MPW;
  if (part === 'body') { if (y < 0.1) c = F04K; } /* the red-orange chevron on top is its own skin panel (buildMP44) */
  else if (part === 'pod') { if (ny < -0.6) c = F04K; else if ((y > 0.38 && x < 0.1) || x < -0.7) c = MPR; } /* s30r: taller pods, same red top band */
  else if (part === 'ab') { if (y < 0.51 + (x + 0.5) * 0.12 || x < -1.4) c = MPR; } /* s30r: taller engine cover */
  else if (part === 'rw') { c = az > 0.4 ? MPR : MPW; }
  else if (part === 'rw2') { c = MPR; }
  else if (part === 'rwep') { c = y > 0.56 ? MPR : MPW; }
  else if (part === 'fw' || part === 'fwep') { c = ny < -0.3 ? F04K : MPW; }
  out.set(c); }
function buildMP44(spec) { const M = spec.m, L = { p: [], k: [], m: [], g: [] };
  const add0 = (mat, part, g, fixed) => { L[mat].push(colourise(g, part, mp44paint, mat === 'p' && !fixed ? null : fixed || (mat === 'k' ? F04K : mat === 'm' ? '#b9bcc2' : '#aac6dd'))); };
  /* s30r: the real 4.394 m length: the overhangs ahead of the front axle and behind the rear axle are 0.935 of s30q (the m.body / pods / ab stations are already in the new
     coordinates, so only the hand-placed parts are squeezed here); the rear wing sits 3 cm lower so the car is the real 0.94 m tall */
  const AX = M.wb / 2, OK = 0.935, WX = (x) => x > AX ? AX + (x - AX) * OK : x < -AX ? -AX + (x + AX) * OK : x;
  const add = (mat, part, g, fixed) => { const p = g.attributes.position, dy = part === 'rw' || part === 'rw2' || part === 'rwep' ? -0.03 : 0; for (let i = 0; i < p.count; i++) { p.setX(i, WX(p.getX(i))); if (dy) p.setY(i, p.getY(i) + dy); } p.needsUpdate = true; add0(mat, part, g, fixed); };
  const F = (x, y, z, span, ch, aoa, o) => Object.assign({ x, y, z: z || 0, span, ch, aoa, t: 0.11, cam: 0.07 }, o || {});
  add0('p', 'body', loftGeo(M.body, { bot: 0.055, seg: 64, sub: 11 }));
  for (const s of [1, -1]) add0('p', 'pod', loftGeo(M.pods.st, { z: s * M.pods.z, bot: 0.055, seg: 44, sub: 9 }));
  add0('p', 'ab', loftGeo(M.ab, { seg: 60, sub: 16 })); /* s30r: finer, so the taller cover's colour edge stays clean */
  /* the chevron: red-orange over the top, from the cockpit sides to a point on the nose */ add0('p', 'chev', skinG(M.body, 0, WX(-1.9), WX(1.86), 80, 14, 'top', (x, r) => { const w = Math.max(0, Math.min(zAtY(r, 0.355) * 0.995, (WX(1.86) - x) * 0.21 / OK)); return [-w, w]; }), MPR);
  /* radiator mouths at the sidepod fronts */ for (const s of [1, -1]) { const g = cylG(1, 1, 0.02, 0, 0, 0, 'x', 18); g.scale(1, 0.13, 0.2); g.translate(0.86, 0.3, s * 0.5); add('k', 'podface', g, '#070708'); }
  /* the slim roll hoop behind his head */ { const g = new THREE.TorusGeometry(0.075, 0.018, 6, 16, Math.PI); g.translate(0, 0, 0); g.rotateY(Math.PI / 2); g.scale(1, 1.6, 1); g.translate(0.0, 0.75, 0); add('p', 'hoop', g); for (const s of [1, -1]) add('p', 'hoop', rodG([0.0, 0.55, s * 0.075], [0.0, 0.76, s * 0.075], 0.018)); } /* s30r: hoop up 7 cm, just above the helmet */
  /* floor, diffuser */ add('k', 'floor', boxG(2.3, 0.022, 1.36, -0.2, 0.045, 0)); add('k', 'diff', boxG(0.5, 0.014, 0.9, -1.75, 0.13, 0, -0.35));
  for (const zf of [0, 0.25, 0.45]) for (const s of (zf ? [1, -1] : [1])) add('k', 'diff', plateG([[-1.45, 0.05], [-2.0, 0.05], [-2.0, 0.24], [-1.6, 0.08]], 0.012, s * zf));
  /* front wing: single element plus a flap, small endplates, mounted to the nose sides */
  add('p', 'fw', foilG(F(2.3, 0.1, 0, 1.56, 0.3, 0.06, { cam: 0.07 }), 1)); for (const s of [1, -1]) add('p', 'fw', foilG(F(2.03, 0.15, 0, 0.5, 0.14, 0.42, { z0: 0.27 }), s));
  for (const s of [1, -1]) { add('p', 'fwep', plateG([[2.33, 0.05], [2.32, 0.15], [2.26, 0.19], [1.98, 0.19], [1.96, 0.05]], 0.014, s * 0.785)); add('p', 'fwep', boxG(0.42, 0.012, 0.04, 2.15, 0.052, s * 0.77)); }
  /* suspension (pushrods, wishbones) */ const R = (a, b, r) => add('k', 'susp', rodG(a, b, r || 0.013));
  for (const s of [1, -1]) { const zf = 0.76; R([1.66, 0.3, s * 0.18], [1.44, 0.34, s * zf]); R([1.2, 0.33, s * 0.24], [1.44, 0.34, s * zf]); R([1.68, 0.17, s * 0.17], [1.437, 0.17, s * zf]); R([1.18, 0.17, s * 0.24], [1.437, 0.17, s * zf]);
    R([1.43, 0.18, s * (zf - 0.03)], [1.32, 0.45, s * 0.2], 0.011);
    const zr = 0.66; R([-1.2, 0.38, s * 0.16], [-1.437, 0.42, s * zr]); R([-1.7, 0.36, s * 0.12], [-1.437, 0.42, s * zr]); R([-1.15, 0.15, s * 0.22], [-1.437, 0.16, s * zr]); R([-1.75, 0.15, s * 0.14], [-1.437, 0.16, s * zr]); }
  /* gearbox, rear wing: tall endplates, two big elements, a beam wing low, a centre post */
  add('p', 'gbx', loftGeo([[-1.5, 0.12, 0.1, 0.25, 2.6], [-1.85, 0.09, 0.08, 0.25, 2.6], [-2.05, 0.05, 0.05, 0.26, 2.4]], { seg: 16, sub: 3 }), MPR);
  for (const s of [1, -1]) { add('p', 'rwep', plateG([[-1.6, 0.34], [-1.6, 0.56], [-2.135, 0.56], [-2.14, 0.38], [-1.9, 0.3]], 0.016, s * 0.5), MPW); add('p', 'rwep', plateG([[-1.6, 0.56], [-1.6, 0.86], [-1.64, 0.92], [-2.12, 0.92], [-2.135, 0.56]], 0.016, s * 0.5), MPR); }
  add('p', 'rw', foilG(F(-1.64, 0.76, 0, 0.98, 0.3, 0.18, { cam: 0.09, t: 0.12 }), 1)); add('p', 'rw2', foilG(F(-1.93, 0.83, 0, 0.98, 0.2, 0.55), 1));
  add('k', 'beam', foilG(F(-1.82, 0.42, 0, 0.9, 0.18, 0.12), 1)); add('k', 'post', plateG([[-1.75, 0.3], [-1.72, 0.76], [-1.85, 0.76], [-1.95, 0.3]], 0.02, 0));
  /* mirrors on short stalks at the cockpit sides (s30v: their own geometry out.sw, hidden from the seat, where the screen layer draws them clear of the HUD) */ const n0 = { p: L.p.length, k: L.k.length, m: L.m.length }; for (const s of [1, -1]) { add('p', 'mir', loftGeo([[0.9, 0.004, 0.004, 0.56, 2], [0.88, 0.05, 0.026, 0.56, 2.6], [0.82, 0.05, 0.026, 0.56, 2.6], [0.8, 0.004, 0.004, 0.56, 2]], { z: s * 0.4, seg: 12, sub: 2 }), MPR);
    add('k', 'mir', boxG(0.003, 0.036, 0.085, 0.799, 0.56, s * 0.4), '#3d4650'); R([0.85, 0.54, s * 0.38], [0.85, 0.45, s * 0.32], 0.009); } const LWm = { p: L.p.splice(n0.p), k: L.k.splice(n0.k), m: L.m.splice(n0.m) };
  /* the small pointed nose tip and the pitot stub on top (photos) */ add('p', 'body', loftGeo([[2.2, 0.095, 0.046, 0.18, 2.0], [2.27, 0.06, 0.036, 0.172, 2.0], [2.33, 0.025, 0.02, 0.165, 2.0], [2.36, 0.006, 0.006, 0.163, 2.0]], { seg: 20, sub: 3 }));
  add('k', 'pitot', rodG([1.9, 0.27, 0], [2.0, 0.29, 0], 0.006), '#c9ccd0'); add('k', 'pitot', rodG([1.9, 0.245, 0], [1.9, 0.275, 0], 0.008), '#1a1a1c');
  /* dark inner tub (no see-through from the deep seat) and the hump of the cowl in front of the driver */ add('k', 'tub', boxG(1.2, 0.3, 0.32, 0.25, 0.25, 0), '#08080a');
  add('p', 'cowl', loftGeo([[0.42, 0.06, 0.004, 0.462, 2.2], [0.5, 0.17, 0.05, 0.455, 2.2], [0.68, 0.16, 0.06, 0.44, 2.2], [0.95, 0.1, 0.035, 0.41, 2.2], [1.15, 0.04, 0.008, 0.385, 2.0]], { seg: 28, sub: 5 }), MPR);
  /* small curved screen */ { const g = new THREE.CylinderGeometry(0.2, 0.22, 0.07, 14, 1, true, Math.PI / 2 - 0.9, 1.8); g.translate(0, 0.035, 0); g.rotateZ(0.5); g.translate(0.62, 0.48, 0); add('g', 'glass', g); }
  const ck = M.ck, top = stAt(M.body, ck[0]); const ty = top[3] + top[2];
  { const g = cylG(1, 1, 0.03, 0, 0, 0, 'y', 22); g.scale(ck[1], 1, ck[2]); g.translate(ck[0], ty - 0.006, 0); add('k', 'cock', g, '#060607'); }
  const out = {}; for (const k in L) out[k] = L[k].length ? merge(L[k]) : null; out.ty = ty; out.sw = { p: LWm.p.length ? merge(LWm.p) : null, k: LWm.k.length ? merge(LWm.k) : null, m: LWm.m.length ? merge(LWm.m) : null }; return out; }

/* s30r (the player's photos of the first championship car: brochure side/top/front/rear views, a studio side profile, cockpit close-ups): the Alfa Romeo 158/159
   "Alfetta" gets its own hand-built body. Real size: 4.28 m long, 2.502 m wheelbase, 1.25 m track (Museo Alfa Romeo / Wikipedia). Same frame as the other
   classics (+x forward, metres, origin mid-wheelbase, +z = the driver's right), same 4 merged meshes. From the photos: a long cigar body in Alfa red, a round
   nose filled by an oval grille with vertical chrome slats and a chrome surround, a long bonnet with rows of louvres along its sides, the exposed exhaust down
   the left side, a small curved screen, a tapered pointed tail with the white number roundel, the green quadrifoglio on a white triangle on the nose sides,
   leaf springs, trailing arms and swing axles out in the open, big wire wheels with knock-off spinners, a tan leather seat and a wood 3-spoke wheel. */
const ALR = '#b5121b', ALK = '#141416', ALM = '#c9ccd0', ALT = '#a8743f';
function alfapaint(part, x, y, z, ny, out) { out.set(y < 0.215 && ny < -0.5 ? '#3a0a0a' : ALR); }
function buildALFA158(spec) { const M = spec.m; let L = { p: [], k: [], m: [], g: [] };
  const add = (mat, part, g, fixed) => { L[mat].push(colourise(g, part, alfapaint, mat === 'p' && !fixed ? null : fixed || (mat === 'k' ? ALK : mat === 'm' ? ALM : '#aac6dd'))); };
  const R = (mat, a, b, r, col) => add(mat, 'susp', rodG(a, b, r || 0.014), col);
  const circ = (cx, cy, r, n) => { const p = []; for (let i = 0; i < (n || 14); i++) { const a = i * TAU / (n || 14); p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return p; };
  add('p', 'body', loftGeo(M.body, { bot: 0.2, seg: 64, sub: 12 }));
  /* the nose: chrome oval surround, dark mouth with the vertical slats (the slat decal is m.grilles) */
  { const g = new THREE.TorusGeometry(1, 0.075, 8, 32); g.rotateY(Math.PI / 2); g.scale(0.35, 0.175, 0.165); g.translate(1.945, 0.48, 0); add('m', 'gsur', g, '#d8dadc'); }
  { const g = cylG(1, 1, 0.05, 0, 0, 0, 'x', 28); g.scale(1, 0.175, 0.165); g.translate(1.92, 0.48, 0); add('k', 'mouth', g, '#0b0b0c'); }
  for (let i = -6; i <= 6; i++) { const z = i * 0.024, h = 0.33 * Math.sqrt(Math.max(0.05, 1 - Math.pow(z / 0.165, 2))); add('m', 'slat', boxG(0.012, h, 0.007, 1.956, 0.48, z), '#c4c7cc'); }
  /* louvres: two rows of slots along each bonnet side */
  for (const s of [1, -1]) for (let i = 0; i < 17; i++) for (const yy of [0.6, 0.69]) { const x = 0.22 + i * 0.07; if (yy > 0.65 && (i < 2 || i > 14)) continue; const z = loftZ(M.body, x, yy); add('k', 'louv', boxG(0.016, 0.075, 0.014, x, yy, s * (z - 0.002), 0.3), '#1e0405'); }
  /* the quadrifoglio: a green four-leaf clover on a white triangle, both nose sides */
  for (const s of [1, -1]) { const x0 = 1.5, y0 = 0.6, z0 = loftZ(M.body, x0, y0) + 0.004;
    add('p', 'qf', plateG([[x0 - 0.055, y0 - 0.04], [x0 + 0.055, y0 - 0.04], [x0, y0 + 0.055]], 0.004, s * z0), '#f4f4f0');
    for (const [u, v] of [[0, 0.016], [0, -0.016], [0.016, 0], [-0.016, 0]]) add('p', 'qf', plateG(circ(x0 + u, y0 + v, 0.0115, 10), 0.004, s * (z0 + 0.0015)), '#1f8a3c'); }
  { const x0 = 1.68, y0 = stAt(M.body, 1.68); const yt = y0[3] + y0[2] - 0.004; const g = new THREE.BufferGeometry(); const P = [[x0 + 0.06, 0], [x0 - 0.05, 0.055], [x0 - 0.05, -0.055]]; g.setAttribute('position', new THREE.Float32BufferAttribute([P[0][0], yt + 0.006, P[0][1], P[1][0], yt + 0.006, P[1][1], P[2][0], yt + 0.006, P[2][1]], 3)); g.computeVertexNormals(); add('p', 'qf', g, '#f4f4f0'); }
  /* the exhaust: a branch from the block into a long pipe down the LEFT side, ending behind the cockpit */
  { const z = -(loftZ(M.body, 0.3, 0.42) + 0.06);
    for (let i = 0; i < 4; i++) { const x = 1.0 - i * 0.17; R('m', [x, 0.56, z * 0.8], [x - 0.12, 0.43, z], 0.022, '#9a9286'); }
    add('m', 'exh', cylG(0.045, 0.045, 0.62, 0.7, 0.43, z, 'x', 12), '#8f877b'); R('m', [0.39, 0.43, z], [-0.2, 0.38, z - 0.01], 0.045, '#8a8276'); R('m', [-0.2, 0.38, z - 0.01], [-1.55, 0.33, z + 0.03], 0.046, '#837b70');
    add('m', 'exh', cylG(0.062, 0.048, 0.32, -1.7, 0.325, z + 0.035, 'x', 12), '#7d766c'); add('k', 'exh', cylG(0.05, 0.05, 0.01, -1.861, 0.325, z + 0.035, 'x', 12), '#151515'); }
  /* open suspension: front trailing arms + transverse leaf spring ahead of the axle, rear swing axles + leaf spring, friction dampers */
  const xf = M.wb / 2, xr = -M.wb / 2, tf = M.tf / 2, tr = M.tr / 2, wf = M.wf[0], wr = M.wr[0];
  add('k', 'leaf', boxG(0.06, 0.035, 1.02, xf + 0.18, 0.3, 0)); add('k', 'leaf', boxG(0.06, 0.035, 0.98, xr - 0.08, 0.36, 0));
  for (const s of [1, -1]) { R('k', [xf + 0.32, 0.4, s * 0.25], [xf, wf, s * (tf - 0.07)], 0.02); R('k', [xf + 0.32, 0.27, s * 0.24], [xf, wf - 0.06, s * (tf - 0.07)], 0.02); R('k', [xf + 0.18, 0.3, s * 0.5], [xf + 0.04, wf - 0.05, s * (tf - 0.08)], 0.016);
    add('m', 'damp', cylG(0.07, 0.07, 0.03, xf + 0.05, wf + 0.08, s * 0.33, 'z', 14), '#9a9da2');
    R('k', [xr + 0.05, 0.37, s * 0.1], [xr, wr, s * (tr - 0.07)], 0.032); R('k', [xr + 0.45, 0.33, s * 0.2], [xr, wr - 0.04, s * (tr - 0.08)], 0.016); add('m', 'damp', cylG(0.07, 0.07, 0.03, xr - 0.02, wr + 0.1, s * 0.32, 'z', 14), '#9a9da2');
    add('k', 'drum', cylG(0.19, 0.19, 0.1, xf, wf, s * (tf - 0.12), 'z', 18), '#2a2a2c'); add('k', 'drum', cylG(0.2, 0.2, 0.1, xr, wr, s * (tr - 0.12), 'z', 18), '#2a2a2c'); }
  add('k', 'gbx', boxG(0.4, 0.2, 0.3, xr - 0.05, 0.33, 0), '#2d2d30'); add('k', 'belly', boxG(2.6, 0.02, 0.42, 0, 0.205, 0), '#3a0a0a');
  /* the fuel filler on the tail and the small cap on the scuttle */
  add('m', 'fcap', cylG(0.075, 0.075, 0.04, -1.25, stAt(M.body, -1.25)[3] + stAt(M.body, -1.25)[2] - 0.005, 0, 'y', 14), '#d0d2d5');
  add('m', 'fcap', cylG(0.035, 0.035, 0.03, 0.55, stAt(M.body, 0.55)[3] + stAt(M.body, 0.55)[2] - 0.004, 0.12, 'y', 10), '#d0d2d5');
  /* cockpit: dark tub (no see-through), tan leather seat, silver dash, the small curved screen, the wood wheel with 3 alloy spokes */
  const ck = M.ck, top = stAt(M.body, ck[0]); const ty = top[3] + top[2];
  add('k', 'tub', boxG(ck[1] * 2.1, 0.5, ck[2] * 2.05, ck[0], ty - 0.26, 0), '#160c06');
  { const g = cylG(1, 1, 0.03, 0, 0, 0, 'y', 26); g.scale(ck[1], 1, ck[2]); g.translate(ck[0], ty - 0.008, 0); add('k', 'cock', g, '#0e0907'); }
  { const g = new THREE.TorusGeometry(1, 0.025, 6, 30); g.rotateX(Math.PI / 2); g.scale(ck[1] + 0.012, 1, ck[2] + 0.012); g.translate(ck[0], ty + 0.004, 0); add('k', 'roll', g, '#4a2b14'); }
  add('k', 'seat', boxG(0.07, 0.3, ck[2] * 1.6, ck[0] - ck[1] * 0.8, ty - 0.13, 0, -0.22), ALT); add('k', 'seat', boxG(0.4, 0.06, ck[2] * 1.6, ck[0] - ck[1] * 0.3, ty - 0.2, 0), ALT);
  add('m', 'dash', boxG(0.02, 0.13, ck[2] * 1.7, ck[0] + ck[1] * 0.93, ty - 0.03, 0, 0.2), '#b6b9bd');
  { const s = M.screen, Rr = s[2] / 2, h = s[1]; const g = new THREE.CylinderGeometry(Rr, Rr * 1.06, h, 18, 1, true, Math.PI / 2 - 1.0, 2.0); g.translate(0, h / 2, 0); g.rotateZ(0.42); g.translate(ck[0] + ck[1] + 0.03 - Rr * 0.75, ty - 0.012, 0); add('g', 'glass', g);
    const fr = new THREE.TorusGeometry(Rr * 1.06, 0.008, 4, 18, 2.0); fr.rotateX(Math.PI / 2); fr.rotateY(-1.0 + Math.PI); fr.translate(ck[0] + ck[1] + 0.03 - Rr * 0.75, ty - 0.008, 0); add('m', 'scrf', fr, '#d6d8db'); }
  /* s30v: the driver's wood wheel is its own geometry (out.sw), carried in the driver group, so it hides with the helmet in the cockpit view and never covers the long bonnet from the seat */
  const L0 = L, LW = { p: [], k: [], m: [], g: [] }; L = LW;
  { const sx = ck[0] + ck[1] * 0.55, sy = ty + (M.swY || 0.07), r0 = M.swR || 0.19, a = M.swA || 0.35; const tw = (g) => { g.rotateZ(a); g.translate(sx, sy, 0); return g; };
    const rim = new THREE.TorusGeometry(r0, 0.016, 8, 28); rim.rotateY(Math.PI / 2); add('k', 'sw', tw(rim), '#7a4a22');
    for (const an of [Math.PI / 2, -Math.PI / 2, Math.PI]) { const g = new THREE.BoxGeometry(0.008, 0.022, r0 * 0.95); g.translate(0, 0, r0 * 0.5); g.rotateX(an); add('m', 'sws', tw(g), '#c9ccd2'); }
    const hub = cylG(0.035, 0.035, 0.04, 0, 0, 0, 'x', 12); add('m', 'swh', tw(hub), '#c9ccd2'); R('k', [sx - 0.02, sy - 0.02, 0], [ck[0] + ck[1] + 0.25, ty - 0.08, 0], 0.016, '#333'); }
    L = L0;
const out = {}; for (const k in L) out[k] = L[k].length ? merge(L[k]) : null; out.ty = ty; out.sw = { k: LW.k.length ? merge(LW.k) : null, m: LW.m.length ? merge(LW.m) : null }; return out; }

const mats = {};
/* s30r (the player sent 5 photos of the 2005 Renault R25, one of them the Spa onboard): the R25 gets its own hand-built body like the F2004 / MP4/4.
   Same frame (+x forward, metres, origin mid-wheelbase), same 4 merged meshes, same wheels/driver/decals. Real size: 4.60 m long, 3.10 m wheelbase, 1.80 m wide, 0.95 m high.
   Shapes from the photos: high nose hanging over a low two-plane front wing on two pylons, curved blue endplates; "horn" winglets beside the cockpit; sidepods undercut at the
   front with the shark-gill slots behind; tall airbox and a narrow spine down to the rear wing; black floor, bargeboards and diffuser.
   Livery from the photos: Renault light blue nose and front wing with a white tip, yellow chassis top, sidepods and engine cover, blue sidepod fronts and lower body,
   dark blue rear-wing elements, blue endplates; mild seven, Telefonica, elf, HANJIN, RENAULT and TEAM SPIRIT as flat decals. */
const R5B = '#2a86de', R5Y = '#f6c800', R5N = '#123a86', R5W = '#eef3f8', R5K = '#121214';
function r25paint(part, x, y, z, ny, out) { const az = Math.abs(z); let c = R5B;
  if (part === 'body') { if (x > 2.355) c = ny < -0.15 ? '#d8261c' : R5N; /* s30s: the navy nose tip (red below), as the photos */ else if (x > 1.3) c = ny < -0.4 ? R5N : R5Y; /* s30s: the nose is yellow on top and sides, navy underneath (the player: "the nose has more yellow irl") */ else if (ny < -0.55) c = R5N; else if (x > 0.5 && x < 1.5 && y > 0.4 && ny < 0.75) c = R5Y; else if (x > -1.7 && x < 0.3 && ny > 0.3) c = R5Y; /* yellow engine cover, as the photos */ }
  else if (part === 'pod') { if (ny < -0.9) c = R5K; else if (x < 0.35 && ny > 0.35) c = R5Y; else if (y < 0.14) c = R5N; }
  else if (part === 'ab') { if (x < -0.4 && y < 0.7 && ny < 0.7) c = R5Y; }
  else if (part === 'rwep') { c = y > 0.8 ? R5N : R5B; }
  else if (part === 'rw') { c = ny < -0.3 ? R5K : R5N; }
  else if (part === 'fwm' || part === 'fwf') { c = ny < -0.3 ? R5K : R5B; }
  else if (part === 'fwep') { c = y > 0.22 ? R5Y : R5B; }
  out.set(c); }
/* s30s: the real car is 4.60 m; the s30r nose reached 2.45 and the front-wing decal 2.53 (4.72 m rendered). The nose stations ahead of x 1.6 are pulled in (classic.js) so its tip
   is at 2.42, the front wing moves back 3 cm with it, and no decal overhangs the wing: 2.42 + 2.18 = 4.60 m. R5FX maps an s30r nose x to its s30s place. */
const R5FX = (x) => x > 1.6 ? 1.6 + (x - 1.6) * (0.82 / 0.85) : x, R5FW = -0.03;
function buildR25(spec) { const M = spec.m, L = { p: [], k: [], m: [], g: [] };
  const add = (mat, part, g, fixed) => { L[mat].push(colourise(g, part, r25paint, mat === 'p' && !fixed ? null : fixed || (mat === 'k' ? R5K : mat === 'm' ? '#b9bcc2' : '#aac6dd'))); };
  const FG = (w, s) => { const g = foilG(w, s); if (s < 0) { /* s30s: a mirrored foil keeps its faces (and normals) pointing out, so the left-side flaps are not painted with their underside colour */
      const P = g.attributes.position, U = g.attributes.uv; if (g.index) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } }
      else for (let i = 0; i < P.count; i += 3) for (const A of [P, U]) if (A) { const k = A.itemSize, a = A.array; for (let j = 0; j < k; j++) { const t = a[i * k + j]; a[i * k + j] = a[(i + 1) * k + j]; a[(i + 1) * k + j] = t; } }
      g.deleteAttribute('normal'); g.computeVertexNormals(); } return g; };
  const F = (x, y, z, span, ch, aoa, o) => Object.assign({ x, y, z: z || 0, span, ch, aoa, t: 0.11, cam: 0.07 }, o || {});
  const mirZ = (g) => { g.scale(1, 1, -1); const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.computeVertexNormals(); return g; };
  /* the tub, the high nose and the engine cover */ add('p', 'body', loftGeo(M.body, { bot: 0.055, seg: 56, sub: 16 })); /* s30s: finer, so the yellow nose's colour edges are clean */
  /* sidepods */ for (const s of [1, -1]) add('p', 'pod', loftGeo(M.pods.st, { z: s * M.pods.z, bot: 0.055, seg: 44, sub: 9 }));
  /* the tall airbox + spine */ add('p', 'ab', loftGeo(M.ab, { seg: 48, sub: 10 }));
  { const g = cylG(1, 1, 0.02, 0, 0, 0, 'x', 20); g.scale(1, 0.08, 0.06); g.translate(M.ab[0][0] + 0.012, M.ab[0][3] + 0.01, 0); add('k', 'abface', g, '#050506'); }
  /* intake mouths of the sidepods */ for (const s of [1, -1]) { const g = cylG(1, 1, 0.02, 0, 0, 0, 'x', 18); g.scale(1, 0.11, 0.13); g.translate(M.pods.st[0][0] - 0.035, M.pods.st[1][3] + 0.01, s * (M.pods.z + 0.02)); add('k', 'podface', g, '#070708'); }
  /* the shark gills: dark slanted slots along the sidepod shoulders */ for (const s of [1, -1]) for (let i = 0; i < 6; i++) { const gx = -0.12 - i * 0.1, gy = 0.4 - i * 0.012, gz = loftZ(M.pods.st, gx, gy, 0) + M.pods.z - 0.012;
    add('k', 'gill', boxG(0.022, 0.09 - i * 0.006, 0.03, gx, gy, s * gz, 0.5, 0, 0), '#060607'); }
  /* the "horn" winglets beside the cockpit, on little pillars */ for (const s of [1, -1]) { add('p', 'horn', FG(F(0.78, 0.66, 0, 0.13, 0.13, 0.28, { z0: 0.33, t: 0.1 }), s)); add('p', 'horn', plateG([[0.84, 0.47], [0.83, 0.66], [0.7, 0.66], [0.72, 0.47]], 0.012, s * 0.4), R5B); }
  /* floor (stepped), plank, diffuser */
  add('k', 'floor', boxG(2.5, 0.022, 1.3, -0.25, 0.045, 0)); add('k', 'floor', boxG(0.55, 0.022, 0.66, 1.15, 0.045, 0)); add('k', 'floor', boxG(0.55, 0.022, 0.98, -1.72, 0.06, 0));
  add('k', 'diff', boxG(0.55, 0.014, 0.9, -1.8, 0.15, 0, -0.42)); for (const zf of [0, 0.22, 0.43]) for (const s of (zf ? [1, -1] : [1])) add('k', 'diff', plateG([[-1.52, 0.05], [-2.07, 0.05], [-2.07, 0.27], [-1.66, 0.09]], 0.012, s * zf));
  /* bargeboards behind the front wheels, and the turning vanes under the high nose */
  for (const s of [1, -1]) { add('k', 'barge', plateG([[1.18, 0.055], [1.13, 0.3], [1.02, 0.35], [0.92, 0.32], [0.9, 0.055]], 0.012, s * 0.42, s * 6), '#15161a');
    add('k', 'barge', plateG([[1.4, 0.06], [1.34, 0.28], [1.18, 0.3], [1.14, 0.06]], 0.01, s * 0.3, s * 4)); }
  /* front wing: low and wide, two pylons from the high nose, a mainplane and a flap each side, curved endplates (s30s: all 3 cm further back) */
  { const D = R5FW, sh = (pts) => pts.map((q) => [q[0] + D, q[1]]);
  /* s30s: the two separate pylons (the player: "the nose connects to the wing like irl, 2 pieces"): navy, swept, from under the nose down to the mainplane, an open gap between them */
  for (const s of [1, -1]) add('p', 'pyl', plateG([[2.3, 0.37], [2.32, 0.085], [2.1, 0.085], [2.08, 0.15], [2.11, 0.37]], 0.02, s * 0.058), R5N);
  add('p', 'fwm', FG(F(2.4 + D, 0.075, 0, 1.4, 0.32, 0.06, { dih: 0.02, cam: 0.08 }), 1));
  for (const s of [1, -1]) { add('p', 'fwf', FG(F(2.17 + D, 0.15, 0, 0.5, 0.2, 0.45, { z0: 0.2, dih: 0.025, t: 0.1 }), s));
    add('p', 'fwep', plateG(sh([[2.44, 0.03], [2.43, 0.15], [2.36, 0.24], [2.2, 0.27], [1.98, 0.25], [1.92, 0.2], [1.93, 0.03]]), 0.016, s * 0.705));
    add('k', 'fwft', boxG(0.5, 0.012, 0.05, 2.19 + D, 0.032, s * 0.69)); } }
  /* suspension: wishbones from the high nose and the gearbox, pushrods */
  const R = (a, b, r) => add('k', 'susp', rodG(a, b, r || 0.013));
  for (const s of [1, -1]) { const zf = 0.6, fx = M.wb / 2, rx = -M.wb / 2;
    R([fx + 0.27, 0.56, s * 0.09], [fx, 0.45, s * zf]); R([fx - 0.24, 0.53, s * 0.15], [fx, 0.45, s * zf]); R([fx + 0.3, 0.45, s * 0.1], [fx, 0.2, s * zf]); R([fx - 0.27, 0.4, s * 0.17], [fx, 0.2, s * zf]);
    R([fx - 0.03, 0.21, s * (zf - 0.03)], [fx - 0.12, 0.59, s * 0.13], 0.011); R([fx + 0.1, 0.47, s * 0.12], [fx + 0.09, 0.34, s * zf], 0.01);
    const zr = 0.52; R([rx + 0.3, 0.42, s * 0.14], [rx, 0.43, s * zr]); R([rx - 0.22, 0.4, s * 0.1], [rx, 0.43, s * zr]); R([rx + 0.35, 0.17, s * 0.2], [rx, 0.16, s * zr]); R([rx - 0.27, 0.17, s * 0.12], [rx, 0.16, s * zr]);
    R([rx + 0.03, 0.17, s * (zr - 0.03)], [rx - 0.02, 0.42, s * 0.12], 0.011); }
  /* gearbox / crash structure under the rear wing, rain light */
  add('p', 'gbx', loftGeo([[-1.6, 0.1, 0.1, 0.27, 2.6], [-1.9, 0.08, 0.08, 0.27, 2.6], [-2.12, 0.05, 0.055, 0.28, 2.4], [-2.17, 0.035, 0.04, 0.28, 2.2]], { seg: 16, sub: 3 }), R5N);
  add('k', 'light', boxG(0.02, 0.05, 0.07, -2.175, 0.28, 0), '#3a0505');
  /* rear wing: tall flat endplates, a two-element top wing, a dark beam wing low, the centre pillar */
  for (const s of [1, -1]) add('p', 'rwep', plateG([[-1.64, 0.36], [-1.64, 0.9], [-1.68, 0.95], [-2.17, 0.95], [-2.18, 0.42], [-1.95, 0.33]], 0.016, s * 0.465));
  add('p', 'rw', FG(F(-1.7, 0.8, 0, 0.92, 0.27, 0.2, { cam: 0.08 }), 1)); add('p', 'rw', FG(F(-1.97, 0.87, 0, 0.92, 0.2, 0.5), 1));
  add('k', 'beam', FG(F(-1.88, 0.43, 0, 0.9, 0.2, 0.15), 1)); add('k', 'post', plateG([[-1.8, 0.3], [-1.76, 0.78], [-1.9, 0.78], [-2.0, 0.3]], 0.022, 0));
  /* flip-ups ahead of the rear wheels */
  for (const s of [1, -1]) { add('k', 'flip', FG(F(-0.98, 0.42, 0, 0.16, 0.14, 0.35, { z0: 0.44 }), s)); add('k', 'flip', plateG([[-1.05, 0.33], [-1.01, 0.5], [-1.17, 0.5], [-1.2, 0.33]], 0.012, s * 0.6)); }
  /* mirrors on stalks, out on the sidepods */ for (const s of [1, -1]) { add('p', 'horn', loftGeo([[0.66, 0.004, 0.004, 0.66, 2], [0.64, 0.07, 0.035, 0.66, 2.6], [0.56, 0.07, 0.035, 0.66, 2.6], [0.54, 0.004, 0.004, 0.66, 2]], { z: s * 0.52, seg: 12, sub: 2 }));
    add('k', 'mir', boxG(0.003, 0.05, 0.12, 0.539, 0.66, s * 0.52), '#3d4650'); R([0.6, 0.63, s * 0.48], [0.58, 0.5, s * 0.4], 0.009); }
  /* a dark inner tub so nothing shows through the car from the seat */ { const tb = stAt(M.body, 0.3), th = Math.max(0.1, tb[3] + tb[2] - 0.2); add('k', 'tub', boxG(1.2, th, 0.36, 0.15, 0.1 + th / 2, 0), '#08080a'); }
  /* cockpit opening (dark), padded headrest sides */
  const ck = M.ck, top = stAt(M.body, ck[0]); const ty = top[3] + top[2];
  { const g = cylG(1, 1, 0.03, 0, 0, 0, 'y', 22); g.scale(ck[1] * 0.75, 1, ck[2]); g.translate(ck[0] - ck[1] * 0.85, ty - 0.006, 0); add('k', 'cock', g, '#060607'); }
  for (const s of [1, -1]) add('p', 'pad', boxG(0.34, 0.05, 0.05, ck[0] - ck[1] * 0.55, ty + 0.012, s * (ck[2] - 0.03)), R5B); /* s30s: light blue as the onboard photo (was near-black) */
  const out = {}; for (const k in L) out[k] = L[k].length ? merge(L[k]) : null; out.ty = ty; return out; }
/* s30s (the player: "please put all the sponsors on"): the R25's sponsors drawn as the real logos (shapes, colours and lettering in their style), not plain words.
   2005 list: chicanef1.com (Mild Seven Renault F1 Team sponsors: Mild Seven, Telefonica, Hanjin, Elf, Michelin, i-mode, Chronotech, ...); places and colours from the photos.
   Each cell is drawn for its own aspect A (decal w / h), so the 256 x 128 cell stretched over the decal shows the logo unsquashed. */
const R5LG = '#cddc2c'; /* the Telefonica yellow-green on the R25 */
function r5fit(x, txt, font, maxW, px) { let fs = px; x.font = font.replace('#', fs); while (x.measureText(txt).width > maxW && fs > 8) { fs -= 2; x.font = font.replace('#', fs); } return fs; }
function r5swirl(x, cx, cy, rx, ry) { /* the Mild Seven mark: a white oval with the blue wave through it */ x.save(); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, TAU); x.fill();
  x.fillStyle = '#1f6fd0'; x.beginPath(); x.moveTo(cx - rx * 0.95, cy + ry * 0.3); x.bezierCurveTo(cx - rx * 0.4, cy - ry * 1.1, cx + rx * 0.1, cy + ry * 0.5, cx + rx * 0.97, cy - ry * 0.45);
  x.bezierCurveTo(cx + rx * 0.2, cy + ry * 0.75, cx - rx * 0.35, cy + ry * 0.05, cx - rx * 0.95, cy + ry * 0.3); x.fill();
  x.fillStyle = '#9fd0ff'; x.beginPath(); x.moveTo(cx - rx * 0.7, cy + ry * 0.55); x.bezierCurveTo(cx - rx * 0.2, cy - ry * 0.1, cx + rx * 0.3, cy + ry * 0.8, cx + rx * 0.8, cy + ry * 0.25); x.bezierCurveTo(cx + rx * 0.3, cy + ry * 0.6, cx - rx * 0.2, cy + ry * 0.15, cx - rx * 0.7, cy + ry * 0.55); x.fill(); x.restore(); }
function r5bib(x, cx, cy, s, col) { /* a small Bibendum (the Michelin man): stacked tyre rolls */ x.fillStyle = col; for (const [dy, rx, ry] of [[-0.42, 0.2, 0.17], [-0.16, 0.3, 0.12], [0.06, 0.34, 0.13], [0.3, 0.3, 0.13], [0.52, 0.24, 0.1]]) { x.beginPath(); x.ellipse(cx, cy + dy * s, rx * s, ry * s, 0, 0, TAU); x.fill(); }
  x.beginPath(); x.ellipse(cx + 0.38 * s, cy - 0.12 * s, 0.13 * s, 0.08 * s, -0.5, 0, TAU); x.fill(); }
function r5diamond(x, cx, cy, h, fill, edge) { /* the Renault losange: a hollow diamond with the inner diamond */ const d = (k) => { x.beginPath(); x.moveTo(cx, cy - h * k); x.lineTo(cx + h * 0.62 * k, cy); x.lineTo(cx, cy + h * k); x.lineTo(cx - h * 0.62 * k, cy); x.closePath(); };
  x.save(); d(1); x.fillStyle = edge; x.fill(); d(0.86); x.fillStyle = fill; x.fill(); d(0.52); x.fillStyle = edge; x.fill(); d(0.4); x.globalCompositeOperation = 'destination-out'; x.fill(); x.restore(); }
SPON_ART.r25 = (x, it) => { const [nm, A] = it, H = 256 / A; x.scale(1, 128 / H); /* now draw in a 256 x H box */ const cx = 128, cy = H / 2;
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  if (nm === 'mild seven') { /* sidepod: the swirl, then MILD small over SEVEN big (white, slanted) */ r5swirl(x, H * 0.62, cy, H * 0.5, H * 0.26); x.fillStyle = '#fff'; x.textAlign = 'left';
    x.save(); x.transform(1, 0, -0.18, 1, 0, 0); r5fit(x, 'MILD', '900 #px Arial Black,Arial,sans-serif', 60, H * 0.3); x.fillText('MILD', H * 1.32 + 10, cy - H * 0.27); r5fit(x, 'SEVEN', '900 #px Arial Black,Arial,sans-serif', 256 - H * 1.3 - 4, H * 0.66); x.fillText('SEVEN', H * 1.32 + 8, cy + H * 0.13); x.restore(); }
  else if (nm === 'mild seven line') { r5swirl(x, H * 0.62, cy, H * 0.55, H * 0.4); x.fillStyle = '#fff'; x.textAlign = 'left'; x.save(); x.transform(1, 0, -0.15, 1, 0, 0); r5fit(x, 'MILD SEVEN', '900 #px Arial Black,Arial,sans-serif', 256 - H * 1.35, H * 0.62); x.fillText('MILD SEVEN', H * 1.3 + 4, cy + 1); x.restore(); }
  else if (nm === 'swirl') r5swirl(x, cx, cy, 120, H * 0.46);
  else if (nm === 'tipbars') { x.fillStyle = '#f6c800'; for (let i = 0; i < 4; i++) x.fillRect(8, 10 + i * (H - 20) / 4, 240, (H - 20) / 8); } /* s30s: the yellow bars across the navy nose tip */
  else if (nm === 'Telefonica' || nm === 'Telefonica w' || nm === 'Telefonica n') { if (nm === 'Telefonica n') { x.fillStyle = '#0d1a3c'; x.fillRect(0, 0, 256, H); } x.fillStyle = nm === 'Telefonica w' ? '#fff' : R5LG; r5fit(x, 'Telefónica', 'italic bold #px Georgia,Times New Roman,serif', 246, H * 0.8); x.fillText('Telefónica', cx, cy + H * 0.04); }
  else if (nm === 'HANJIN') { /* the Hanjin circle (blue, white wave, red dot) and the serif caps */ const r = H * 0.42; x.fillStyle = '#123a86'; x.beginPath(); x.arc(r + 6, cy, r, 0, TAU); x.fill();
    x.strokeStyle = '#fff'; x.lineWidth = r * 0.22; x.beginPath(); x.moveTo(6 + r * 0.35, cy + r * 0.2); x.quadraticCurveTo(6 + r, cy - r * 0.6, 6 + r * 1.65, cy + r * 0.2); x.stroke(); x.fillStyle = '#e3001b'; x.beginPath(); x.arc(6 + r, cy + r * 0.45, r * 0.18, 0, TAU); x.fill();
    x.fillStyle = '#123a86'; x.textAlign = 'left'; r5fit(x, 'HANJIN', 'bold #px Times New Roman,Georgia,serif', 250 - 2 * r - 14, H * 0.66); x.fillText('HANJIN', 2 * r + 14, cy + 2); }
  else if (nm === 'elf') { /* elf: white lowercase on the blue badge, the red flash at the side */ x.fillStyle = '#123a86'; x.beginPath(); x.roundRect(4, 6, 248, H - 12, H * 0.2); x.fill();
    x.fillStyle = '#e3001b'; x.beginPath(); x.moveTo(200, 6); x.lineTo(252, 6); x.lineTo(252, H - 6); x.lineTo(168, H - 6); x.closePath(); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(190, H - 6); x.lineTo(214, 6); x.lineTo(222, 6); x.lineTo(198, H - 6); x.closePath(); x.fill();
    x.fillStyle = '#fff'; x.save(); x.transform(1, 0, -0.2, 1, 0, 0); r5fit(x, 'elf', '900 italic #px Arial Black,Arial,sans-serif', 150, H * 0.82); x.fillText('elf', 104, cy + 2); x.restore(); }
  else if (nm === 'MICHELIN' || nm === 'MICHELIN w') { const band = nm === 'MICHELIN'; if (band) { x.fillStyle = '#0b2a6a'; x.fillRect(0, 2, 256, H - 4); }
    r5bib(x, H * 0.5 + 4, cy, H * 0.82, band ? '#fff' : '#fff'); x.fillStyle = '#fff'; x.save(); x.transform(1, 0, -0.22, 1, 0, 0); r5fit(x, 'MICHELIN', '900 #px Arial Black,Arial,sans-serif', 256 - H - 14, H * 0.66); x.textAlign = 'left'; x.fillText('MICHELIN', H + 12, cy + 2); x.restore(); }
  else if (nm === 'i-mode') { /* the i-mode mark: the round-topped yellow i with its dot, then mode */ const s = H; x.fillStyle = '#ffd200'; x.beginPath(); x.arc(s * 0.32, s * 0.2, s * 0.13, 0, TAU); x.fill(); x.beginPath(); x.roundRect(s * 0.2, s * 0.38, s * 0.24, s * 0.56, s * 0.05); x.fill();
    x.textAlign = 'left'; r5fit(x, 'mode', 'bold #px Arial,sans-serif', 256 - s * 0.55, s * 0.5); x.fillText('mode', s * 0.52, s * 0.66); }
  else if (nm === 'diamond') r5diamond(x, cx, cy, H * 0.47, '#ffd200', '#111');
  else if (nm === 'RENAULT') { x.fillStyle = '#f6c800'; x.fillRect(0, 4, 256, H - 8); x.fillStyle = '#0b2a6a'; r5fit(x, 'RENAULT', '900 #px Arial Black,Arial,sans-serif', 236, H * 0.7); x.fillText('RENAULT', cx, cy + 1); }
  else if (nm === 'TEAM SPIRIT' || nm === 'TEAM SPIRIT b') { if (nm === 'TEAM SPIRIT b') { x.fillStyle = '#2a6fc4'; x.fillRect(0, 0, 256, H); } x.fillStyle = '#e9eef3'; x.strokeStyle = '#0b2a6a'; r5fit(x, 'TEAM SPIRIT', 'bold #px Georgia,Times New Roman,serif', 240, H * 0.78); x.lineWidth = 5; x.strokeText('TEAM SPIRIT', cx, cy + 2); x.fillText('TEAM SPIRIT', cx, cy + 2); }
  else if (nm === 'CHRONOTECH') { const r = H * 0.36; x.strokeStyle = '#0b2a6a'; x.lineWidth = r * 0.25; x.beginPath(); x.arc(r + 8, cy, r, 0, TAU); x.stroke(); x.beginPath(); x.moveTo(r + 8, cy); x.lineTo(r + 8, cy - r * 0.6); x.moveTo(r + 8, cy); x.lineTo(r + 8 + r * 0.45, cy); x.stroke();
    x.fillStyle = '#0b2a6a'; x.textAlign = 'left'; r5fit(x, 'CHRONOTECH', 'bold italic #px Arial,sans-serif', 250 - 2 * r - 18, H * 0.6); x.fillText('CHRONOTECH', 2 * r + 18, cy + 1); } };
SPON.r25 = [['mild seven', 3.0], ['mild seven line', 4.2], ['swirl', 1.6], ['Telefonica', 4.6], ['HANJIN', 3.6], ['elf', 2.2], ['MICHELIN', 5.2], ['i-mode', 2.4], ['diamond', 1.25], ['RENAULT', 5.5], ['TEAM SPIRIT', 6.4], ['CHRONOTECH', 4.6], ['Telefonica w', 4.6], ['MICHELIN w', 5.2], ['TEAM SPIRIT b', 8.8], ['Telefonica n', 4.4], ['tipbars', 1.0]];
function tyreTxtTex(word, col) { const k = 'tt' + word + col; if (texCache[k]) return texCache[k]; /* the word twice round the sidewall, each letter turned to the circle */
  const cv = canvas(512, 512, (x) => { x.clearRect(0, 0, 512, 512); x.fillStyle = col; x.font = '900 40px Arial Black,Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; const R = 256 * 0.8, step = 0.105;
    for (const a0 of [Math.PI / 2, -Math.PI / 2]) { const n = word.length; for (let i = 0; i < n; i++) { const a = a0 - (i - (n - 1) / 2) * step; x.save(); x.translate(256 + Math.cos(a) * R, 256 - Math.sin(a) * R); x.rotate(Math.PI / 2 - a); x.fillText(word[i], 0, 0); x.restore(); } } });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (texCache[k] = t); }
/* s30r: route the R25 to its own builder (kept in this block so it sits apart from the other cars' code) */
{ const base = buildBody; buildBody = (spec) => spec.m.bespoke === 'r25' ? buildR25(spec) : base(spec); }
/* s30t (the player sent 4 photos of the 2013 Red Bull RB9 + its wheel and the Singapore onboard): the RB9 gets its own hand-built body like the F2004 / MP4/4 / R25.
   Same frame (+x forward, metres, origin mid-wheelbase), the same 4 merged meshes, wheels, driver and decals. Real size (Wikipedia RB9 infobox; snaplap.net): 5.08 m long,
   3.10 m wheelbase, 1.80 m wide, 0.95 m high. Shapes from the photos: the 2013 stepped nose with its vanity panel over the step, a slim nose on two pylons over a 1.8 m
   multi-element front wing with red endplates, undercut coke-bottle sidepods with the exhaust ramps (Coanda) down to the floor, a tall airbox and shark fin, a narrow
   high rear wing (750 mm) with the DRS flap and a beam wing, black floor and diffuser. Livery: matte navy with a purple sheen, the yellow airbox and nose tip, the red
   endplates and stripes, and the sponsors drawn as their logos (SPON_ART.rb9). */
const RBN = '#271e66', RBP = '#4a3592', RBV = '#5b3aa4', RBR = '#d6153c', RBY = '#fcd116', RBK = '#111113';
function rb9paint(part, x, y, z, ny, out) { const az = Math.abs(z); let c = RBN;
  if (part === 'body') { if (x > 2.3) c = ny < -0.45 ? RBN : RBY; /* the yellow nose tip */ else if (ny < -0.6) c = RBK; else if (x > -0.62 && x < -0.04 && ny > 0.78) c = RBY; /* the yellow runs from the airbox onto the engine cover */ else if (x < -0.6 && az < 0.2 && ny > 0.2) c = RBP; }
  else if (part === 'van') c = '#3a3088'; /* s30t round 2: the vanity panel reads as its own panel over the step */
  else if (part === 'pod') { if (ny < -0.85) c = RBK; else if (ny < 0.55) c = RBV; else if (x < 0.3) c = RBP; } /* s30t round 2: the purple pod sides of the photos */
  else if (part === 'ab') c = x > -0.42 ? RBY : RBN; /* s30t round 2: yellow only round the intake (the bulls' sun), navy behind */
  else if (part === 'fin') c = RBN;
  else if (part === 'rwep') { c = y > 0.6 ? RBR : RBN; } /* s30t round 2: red at the top, as photos 2 and 4 */
  else if (part === 'rw') { c = ny < -0.3 ? RBK : RBN; }
  else if (part === 'fwm' || part === 'fwf') { c = ny < -0.3 ? RBK : RBN; } else if (part === 'fwc') c = RBN;
  else if (part === 'fwep') c = y < 0.07 ? RBR : RBN; /* s30t round 2: navy endplates carrying the red Red Bull and TOTAL marks (photo 1), a red foot */
  else if (part === 'pyl') c = RBN;
  else if (part === 'mir') c = RBN;
  out.set(c); }
function buildRB9(spec) { const M = spec.m; let L = { p: [], k: [], m: [], g: [] };
  const add = (mat, part, g, fixed) => { L[mat].push(colourise(g, part, rb9paint, mat === 'p' && !fixed ? null : fixed || (mat === 'k' ? RBK : mat === 'm' ? '#b9bcc2' : '#aac6dd'))); };
  const FG = (w, s) => { const g = foilG(w, s); if (s < 0) { const P = g.attributes.position, U = g.attributes.uv; if (g.index) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } }
      else for (let i = 0; i < P.count; i += 3) for (const A of [P, U]) if (A) { const k = A.itemSize, a = A.array; for (let j = 0; j < k; j++) { const t = a[i * k + j]; a[i * k + j] = a[(i + 1) * k + j]; a[(i + 1) * k + j] = t; } }
      g.deleteAttribute('normal'); g.computeVertexNormals(); } return g; }; /* a mirrored foil keeps its faces pointing out (as the R25's) */
  const F = (x, y, z, span, ch, aoa, o) => Object.assign({ x, y, z: z || 0, span, ch, aoa, t: 0.1, cam: 0.07 }, o || {});
  /* the tub, the stepped nose and the engine cover */ add('p', 'body', loftGeo(M.body, { bot: 0.055, seg: 56, sub: 14 }));
  /* the vanity panel: a slim fairing over the 2013 step (the chassis top at 0.62 m drops to the 0.55 m nose), so the top line runs on smoothly */
  add('p', 'van', loftGeo([[1.5, 0.004, 0.004, 0.61, 2.4], [1.6, 0.05, 0.026, 0.6, 2.4], [1.75, 0.048, 0.03, 0.578, 2.4], [1.9, 0.045, 0.03, 0.54, 2.4], [2.05, 0.04, 0.026, 0.505, 2.4], [2.12, 0.004, 0.004, 0.49, 2.4]], { seg: 24, sub: 6 }));
  /* sidepods (s30t round 2): undercut (the lower half tucks in under the top) and a tight coke bottle (each station's centre M.pods.zc moves in toward the gearbox) */
  const rbPod = (s) => { const g = loftGeo(M.pods.st, { z: 0, bot: 0.055, seg: 44, sub: 9 }), P = g.attributes.position, a = P.array, zc = M.pods.zc, uc = M.pods.uc || 0;
    const zAt = (x) => { if (x >= zc[0][0]) return zc[0][1]; for (let i = 0; i < zc.length - 1; i++) if (x >= zc[i + 1][0]) { const t = (x - zc[i][0]) / (zc[i + 1][0] - zc[i][0]); return zc[i][1] + (zc[i + 1][1] - zc[i][1]) * t; } return zc[zc.length - 1][1]; };
    for (let i = 0; i < P.count; i++) { const x = a[i * 3], y = a[i * 3 + 1]; let z = a[i * 3 + 2]; const r = stAt(M.pods.st, x), u = y < r[3] ? Math.min(1, (r[3] - y) / Math.max(0.01, r[2])) : 0;
      if (z > 0) z *= 1 - uc * Math.pow(u, 1.4); a[i * 3 + 2] = s * (zAt(x) + z); }
    if (s < 0 && g.index) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } }
    P.needsUpdate = true; g.computeVertexNormals(); return g; };
  for (const s of [1, -1]) add('p', 'pod', rbPod(s));
  /* the tall airbox over his head, then the spine */ add('p', 'ab', loftGeo(M.ab, { seg: 40, sub: 8 }));
  { const g = cylG(1, 1, 0.02, 0, 0, 0, 'x', 20); g.scale(1, 0.095, 0.065); g.translate(M.ab[0][0] + 0.012, M.ab[0][3] + 0.01, 0); add('k', 'abface', g, '#050506'); }
  /* the TV camera on the airbox and the radio antenna ahead of the cockpit */ add('p', 'ab', boxG(0.1, 0.012, 0.05, -0.08, 0.944, 0)); add('k', 'ant', rodG([0.95, 0.62, 0], [0.9, 0.78, 0], 0.004));
  /* the shark fin from the airbox down to the rear wing */ add('p', 'fin', plateG([[-0.62, 0.78], [-0.6, 0.9], [-0.85, 0.9], [-1.5, 0.84], [-1.93, 0.82], [-1.95, 0.52], [-1.4, 0.5], [-0.95, 0.64]], 0.012, 0));
  /* sidepod mouths */ for (const s of [1, -1]) { const g = cylG(1, 1, 0.02, 0, 0, 0, 'x', 18); g.scale(1, 0.1, 0.12); g.translate(M.pods.st[0][0] - 0.05, M.pods.st[1][3] + 0.01, s * (M.pods.z + 0.02)); add('k', 'podface', g, '#070708'); }
  /* the exhaust: an exit on top of the coke bottle and the ramp (Coanda) that blows it down to the floor beside the rear wheels */ for (const s of [1, -1]) {
    add('m', 'exh', cylG(0.04, 0.045, 0.1, -0.72, 0.4, s * 0.27, 'x', 12), '#5a5550'); add('k', 'exh', cylG(0.03, 0.03, 0.02, -0.775, 0.4, s * 0.27, 'x', 12), '#050505');
    add('k', 'ramp', plateG([[-0.66, 0.4], [-0.95, 0.3], [-1.2, 0.14], [-1.18, 0.06], [-0.98, 0.06], [-0.8, 0.26]], 0.03, s * 0.3), '#17181c'); }
  /* the sidepod vanes ahead of the pods */ for (const s of [1, -1]) add('k', 'vane', plateG([[0.98, 0.06], [0.96, 0.46], [0.82, 0.5], [0.76, 0.06]], 0.01, s * 0.62), '#16171b');
  /* floor (wide, stepped), the plank, the diffuser */
  add('k', 'floor', boxG(2.75, 0.022, 1.36, -0.2, 0.045, 0)); add('k', 'floor', boxG(0.5, 0.022, 0.5, 1.4, 0.045, 0)); add('k', 'floor', boxG(0.4, 0.022, 1.0, -1.75, 0.06, 0));
  add('k', 'diff', boxG(0.5, 0.014, 0.98, -1.85, 0.16, 0, -0.38)); for (const zf of [0, 0.24, 0.47]) for (const s of (zf ? [1, -1] : [1])) add('k', 'diff', plateG([[-1.58, 0.05], [-2.08, 0.05], [-2.08, 0.3], [-1.7, 0.09]], 0.012, s * zf));
  /* the turning vanes under the nose */ for (const s of [1, -1]) add('k', 'barge', plateG([[1.62, 0.06], [1.58, 0.3], [1.38, 0.32], [1.33, 0.06]], 0.01, s * 0.22, s * 3));
  /* front wing: 1.8 m wide, low mainplane, a cascade of flaps each side, red endplates; the slim nose hangs over it on two pylons */
  for (const s of [1, -1]) add('p', 'pyl', plateG([[2.44, 0.35], [2.52, 0.085], [2.30, 0.085], [2.24, 0.35]], 0.016, s * 0.06));
  add('p', 'fwm', FG(F(2.66, 0.07, 0, 1.76, 0.34, 0.05, { dih: 0.015, cam: 0.08 }), 1));
  for (const s of [1, -1]) { add('p', 'fwf', FG(F(2.44, 0.12, 0, 0.6, 0.22, 0.38, { z0: 0.27, dih: 0.03 }), s)); add('p', 'fwf', FG(F(2.30, 0.18, 0, 0.56, 0.17, 0.62, { z0: 0.3, dih: 0.03, t: 0.09 }), s));
    add('p', 'fwf', FG(F(2.54, 0.27, 0, 0.2, 0.1, 0.3, { z0: 0.64, t: 0.08 }), s)); /* the small cascade winglet near the endplate */
    add('p', 'fwf', FG(F(2.19, 0.245, 0, 0.5, 0.12, 0.85, { z0: 0.34, dih: 0.03, t: 0.08 }), s)); add('p', 'fwc', FG(F(2.6, 0.2, 0, 0.16, 0.12, 0.2, { z0: 0.7, t: 0.08 }), s)); /* s30t round 2: the 2013 wing's third flap and the upper cascade (multi-element, as photo 1) */
    add('p', 'fwep', plateG([[2.68, 0.03], [2.68, 0.2], [2.54, 0.29], [2.28, 0.29], [2.16, 0.2], [2.16, 0.03]], 0.014, s * 0.885));
    add('k', 'fwft', boxG(0.5, 0.01, 0.05, 2.41, 0.03, s * 0.87)); }
  /* suspension: pushrods at the front, pullrods at the rear, wishbones */
  const R = (a, b, r) => add('k', 'susp', rodG(a, b, r || 0.013));
  for (const s of [1, -1]) { const zf = 0.63, fx = M.wb / 2, rx = -M.wb / 2;
    R([fx + 0.25, 0.48, s * 0.09], [fx, 0.42, s * zf]); R([fx - 0.25, 0.47, s * 0.12], [fx, 0.42, s * zf]); R([fx + 0.28, 0.3, s * 0.1], [fx, 0.2, s * zf]); R([fx - 0.3, 0.28, s * 0.13], [fx, 0.2, s * zf]);
    R([fx - 0.02, 0.2, s * (zf - 0.04)], [fx - 0.18, 0.56, s * 0.13], 0.011); R([fx + 0.08, 0.42, s * 0.12], [fx + 0.08, 0.32, s * zf], 0.01);
    const zr = 0.56; R([rx + 0.3, 0.42, s * 0.14], [rx, 0.42, s * zr]); R([rx - 0.22, 0.4, s * 0.1], [rx, 0.42, s * zr]); R([rx + 0.35, 0.17, s * 0.2], [rx, 0.16, s * zr]); R([rx - 0.27, 0.17, s * 0.12], [rx, 0.16, s * zr]);
    R([rx + 0.05, 0.42, s * (zr - 0.04)], [rx + 0.15, 0.15, s * 0.14], 0.011); }
  /* gearbox / crash structure and the rain light */
  add('p', 'gbx', loftGeo([[-1.55, 0.1, 0.1, 0.27, 2.6], [-1.9, 0.08, 0.08, 0.27, 2.6], [-2.22, 0.05, 0.055, 0.28, 2.4], [-2.28, 0.035, 0.04, 0.28, 2.2]], { seg: 16, sub: 3 }), RBK);
  add('k', 'light', boxG(0.02, 0.05, 0.07, -2.29, 0.28, 0), '#3a0505');
  /* rear wing (750 mm): tall endplates (red low, navy high), the mainplane, the DRS flap, the beam wing, the centre pillar */
  for (const s of [1, -1]) add('p', 'rwep', plateG([[-1.92, 0.36], [-1.92, 0.92], [-1.98, 0.95], [-2.38, 0.95], [-2.4, 0.42], [-2.16, 0.3]], 0.016, s * 0.383));
  add('p', 'rw', FG(F(-1.98, 0.79, 0, 0.75, 0.3, 0.14, { cam: 0.08 }), 1)); add('p', 'rw', FG(F(-2.2, 0.855, 0, 0.75, 0.17, 0.52), 1));
  add('k', 'beam', FG(F(-2.0, 0.42, 0, 0.75, 0.2, 0.15), 1)); add('k', 'post', plateG([[-1.9, 0.3], [-1.92, 0.8], [-2.08, 0.8], [-2.1, 0.3]], 0.02, 0));
  /* mirrors on stalks beside the cockpit (s30v: their own geometry out.sw, hidden from the seat in the Real view, where the screen layer draws them, so no flat 3D box fills the top corners) */ const L0 = L; L = { p: [], k: [], m: [], g: [] }; const LW = L; for (const s of [1, -1]) { add('p', 'mir', loftGeo([[0.74, 0.004, 0.004, 0.64, 2], [0.72, 0.075, 0.03, 0.64, 2.6], [0.64, 0.075, 0.03, 0.64, 2.6], [0.62, 0.004, 0.004, 0.64, 2]], { z: s * 0.5, seg: 12, sub: 2 }));
    add('k', 'mirg', boxG(0.003, 0.045, 0.13, 0.619, 0.64, s * 0.5), '#3d4650'); R([0.69, 0.62, s * 0.44], [0.72, 0.56, s * 0.24], 0.009); } L = L0;
  /* a dark inner tub so nothing shows through the car from the seat */ { const tb = stAt(M.body, 0.3), th = Math.max(0.1, tb[3] + tb[2] - 0.2); add('k', 'tub', boxG(1.2, th, 0.36, 0.15, 0.1 + th / 2, 0), '#08080a'); }
  /* cockpit opening (dark) and the navy padded headrest sides */
  const ck = M.ck, top = stAt(M.body, ck[0]); const ty = top[3] + top[2];
  { const g = cylG(1, 1, 0.03, 0, 0, 0, 'y', 22); g.scale(ck[1] * 0.75, 1, ck[2]); g.translate(ck[0] - ck[1] * 0.85, ty - 0.006, 0); add('k', 'cock', g, '#060607'); }
  /* s30v: the padded headrest sides ride with the mirrors (LW), hidden from the seat: right beside the eye they were two big flat navy slabs (the player: "paper with a lot of holes") */ L = LW; for (const s of [1, -1]) add('p', 'pad', boxG(0.34, 0.05, 0.05, ck[0] - ck[1] * 0.55, ty + 0.012, s * (ck[2] - 0.03)), RBN); L = L0;
  const out = {}; for (const k in L) out[k] = L[k].length ? merge(L[k]) : null; out.ty = ty; out.sw = { p: LW.p.length ? merge(LW.p) : null, k: LW.k.length ? merge(LW.k) : null, m: LW.m.length ? merge(LW.m) : null }; return out; }
/* s30t: the RB9's sponsors drawn as the real logos (shapes, colours and lettering in their style). 2013 list: Wikipedia RB9 "Sponsorship and livery" (Infiniti, Red Bull
   on the sidepods, engine cover, nose and wings, Rauch, Pepe Jeans, Casio, Geox; Total fuel and lubricants; Pirelli tyres; Renault engine); places and colours from the photos.
   Each cell is drawn for its own aspect A (decal w / h), so the 256 x 128 cell stretched over the decal shows the logo unsquashed. */
function rbFit(x, txt, font, maxW, px) { let fs = px; x.font = font.replace('#', fs); while (x.measureText(txt).width > maxW && fs > 8) { fs -= 2; x.font = font.replace('#', fs); } return fs; }
function rbInfOval(x, cx, cy, rx, ry, col, lw) { /* the Infiniti mark: an open-bottomed oval and the road running up to a point near its top (no centre line) */ x.save(); x.strokeStyle = col; x.fillStyle = col; x.lineWidth = lw;
  x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, Math.PI * 0.62, Math.PI * 2.38); x.stroke();
  x.beginPath(); x.moveTo(cx - rx * 0.62, cy + ry * 0.62); x.quadraticCurveTo(cx - rx * 0.2, cy + ry * 0.05, cx, cy - ry * 0.55); x.quadraticCurveTo(cx + rx * 0.2, cy + ry * 0.05, cx + rx * 0.62, cy + ry * 0.62);
  x.quadraticCurveTo(cx + rx * 0.14, cy + ry * 0.2, cx, cy - ry * 0.3); x.quadraticCurveTo(cx - rx * 0.14, cy + ry * 0.2, cx - rx * 0.62, cy + ry * 0.62); x.closePath(); x.fill();
  x.restore(); }
function rbBull(x, cx, cy, s, d) { /* one charging red bull, facing d (+1 right): body, lowered head, horns, legs, tail */ x.save(); x.translate(cx, cy); x.scale(d * s, s); x.fillStyle = '#d6153c'; x.strokeStyle = '#7a0a1e'; x.lineWidth = 0.025;
  x.beginPath(); x.moveTo(-0.62, -0.12); x.bezierCurveTo(-0.55, -0.42, 0.1, -0.5, 0.42, -0.3); x.lineTo(0.62, -0.08); x.lineTo(0.78, 0.12); x.lineTo(0.66, 0.2); x.lineTo(0.48, 0.1); x.lineTo(0.36, 0.08);
  x.lineTo(0.42, 0.42); x.lineTo(0.3, 0.44); x.lineTo(0.18, 0.12); x.lineTo(-0.3, 0.12); x.lineTo(-0.5, 0.44); x.lineTo(-0.62, 0.42); x.lineTo(-0.56, 0.06); x.quadraticCurveTo(-0.8, 0.0, -0.9, 0.22); x.quadraticCurveTo(-0.84, -0.06, -0.62, -0.12); x.closePath(); x.fill(); x.stroke();
  x.beginPath(); x.moveTo(0.6, -0.12); x.quadraticCurveTo(0.84, -0.3, 0.98, -0.2); x.quadraticCurveTo(0.84, -0.18, 0.66, -0.04); x.closePath(); x.fill(); x.restore(); }
function rbLogo(x, cx, cy, h) { /* the Red Bull mark: two red bulls charging each other in front of the yellow sun */ x.fillStyle = '#fcd116'; x.beginPath(); x.arc(cx, cy - h * 0.06, h * 0.3, 0, TAU); x.fill();
  rbBull(x, cx - h * 0.42, cy + h * 0.02, h * 0.5, 1); rbBull(x, cx + h * 0.42, cy + h * 0.02, h * 0.5, -1); }
SPON_ART.rb9 = (x, it) => { const [nm, A] = it, H = 256 / A; x.scale(1, 128 / H); /* now draw in a 256 x H box */ const cx = 128, cy = H / 2;
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  if (nm === 'infiniti') { /* sidepod: the big oval, INFINITI big under it (s30t round 2: as photos 2 and 4) */ rbInfOval(x, cx, H * 0.33, H * 0.46, H * 0.27, '#eef0f4', H * 0.045); x.fillStyle = '#f4f5f7'; rbFit(x, 'INFINITI', '700 #px Arial,Helvetica,sans-serif', 250, H * 0.3); x.fillText('INFINITI', cx, H * 0.8); }
  else if (nm === 'INFINITI' || nm === 'INFINITI s') { x.fillStyle = '#f2f3f5'; const t = nm === 'INFINITI s' ? 'INFINITI' : 'I N F I N I T I'; rbFit(x, t, '600 #px Arial,Helvetica,sans-serif', 248, H * 0.78); x.fillText(t, cx, cy + 1); }
  else if (nm === 'ioval') rbInfOval(x, cx, cy, 120, H * 0.42, '#e9ebef', H * 0.07);
  else if (nm === 'bull') { x.save(); x.translate(cx, 0); x.scale(1.6, 1.3); rbLogo(x, 0, cy / 1.3 + H * 0.05, H * 0.98); x.restore(); } /* s30t round 2: the mark stretched along the engine cover (the car's big bulls) */
  else if (nm === 'bulls') { /* the Red Bull mark with the words under it */ rbLogo(x, cx, H * 0.38, H * 0.6); x.fillStyle = '#d6153c'; x.strokeStyle = '#fcd116'; x.lineWidth = H * 0.025; rbFit(x, 'Red Bull', '900 italic #px Arial Black,Arial,sans-serif', 230, H * 0.28); x.strokeText('Red Bull', cx, H * 0.82); x.fillText('Red Bull', cx, H * 0.82); }
  else if (nm === 'Red Bull') { /* the red wordmark with its yellow edge (the wings) */ x.fillStyle = '#d6153c'; x.strokeStyle = '#fcd116'; x.lineWidth = H * 0.06; rbFit(x, 'Red Bull', '900 italic #px Arial Black,Arial,sans-serif', 244, H * 0.82); x.strokeText('Red Bull', cx, cy + 2); x.fillText('Red Bull', cx, cy + 2); }
  else if (nm === 'TOTAL' || nm === 'TOTAL w') { /* Total: the white word and its striped globe (red box on the endplates) */ if (nm === 'TOTAL') { x.fillStyle = '#d6153c'; x.fillRect(0, 0, 256, H); }
    const r = H * 0.34, gx = r + 10; for (const [k, col] of [[0, '#ee7d00'], [1, '#e2001a'], [2, '#1d4f91']]) { x.fillStyle = col; x.beginPath(); x.ellipse(gx, cy - r * 0.55 + k * r * 0.55, r * (1 - Math.abs(k - 1) * 0.25), r * 0.24, 0, 0, TAU); x.fill(); }
    x.fillStyle = '#fff'; x.textAlign = 'left'; rbFit(x, 'TOTAL', '900 #px Arial Black,Arial,sans-serif', 250 - 2 * r - 16, H * 0.62); x.fillText('TOTAL', 2 * r + 16, cy + 2); }
  else if (nm === 'RENAULT') { x.fillStyle = '#f2f3f5'; const d = H * 0.42; x.save(); x.translate(d * 0.7 + 4, cy); x.strokeStyle = '#f2f3f5'; x.lineWidth = d * 0.16; x.beginPath(); x.moveTo(0, -d); x.lineTo(d * 0.62, 0); x.lineTo(0, d); x.lineTo(-d * 0.62, 0); x.closePath(); x.stroke(); x.restore();
    x.textAlign = 'left'; rbFit(x, 'RENAULT', '700 #px Arial,Helvetica,sans-serif', 250 - d * 1.6, H * 0.6); x.fillText('RENAULT', d * 1.5 + 8, cy + 1); }
  else if (nm === 'PIRELLI') { /* the long P over the word */ x.fillStyle = '#f2f3f5'; x.textAlign = 'left'; const fs = rbFit(x, 'PIRELLI', '900 #px Arial Black,Arial,sans-serif', 236, H * 0.58); const w = x.measureText('IRELLI').width, w0 = x.measureText('P').width, x0 = (256 - w - w0) / 2;
    x.save(); x.translate(x0, cy + fs * 0.32); x.scale(1, 1.55); x.fillText('P', 0, -fs * 0.2); x.restore(); x.fillText('IRELLI', x0 + w0, cy + fs * 0.08); x.fillRect(x0 + w0 * 0.8, cy - fs * 0.62, w + w0 * 0.2, fs * 0.13); }
  else if (nm === 'CASIO') { x.fillStyle = '#f2f3f5'; rbFit(x, 'CASIO', '900 #px Arial Black,Arial,sans-serif', 244, H * 0.7); x.save(); x.translate(cx, cy + 2); x.scale(1.15, 1); x.fillText('CASIO', 0, 0); x.restore(); }
  else if (nm === 'Pepe Jeans') { x.fillStyle = '#f2f3f5'; rbFit(x, 'Pepe Jeans', 'italic 700 #px Georgia,Times New Roman,serif', 240, H * 0.62); x.fillText('Pepe Jeans', cx, cy - H * 0.06); x.font = '600 ' + Math.round(H * 0.18) + 'px Arial,sans-serif'; x.fillText('L O N D O N', cx, cy + H * 0.34); }
  else if (nm === 'GEOX') { x.fillStyle = '#f2f3f5'; rbFit(x, 'GEOX', '900 #px Arial Black,Arial,sans-serif', 240, H * 0.8); x.save(); x.translate(cx, cy + 2); x.scale(1.2, 1); x.fillText('GEOX', 0, 0); x.restore(); }
  else if (nm === 'Rauch') { x.fillStyle = '#fcd116'; x.beginPath(); x.ellipse(cx, cy, 124, H * 0.46, 0, 0, TAU); x.fill(); x.strokeStyle = '#d6153c'; x.lineWidth = H * 0.05; x.stroke(); x.fillStyle = '#d6153c'; rbFit(x, 'Rauch', 'italic 900 #px Georgia,Times New Roman,serif', 200, H * 0.66); x.fillText('Rauch', cx, cy + 2); }
  else if (nm === 'stripes') { x.fillStyle = '#d6153c'; for (let i = 0; i < 2; i++) { const y0 = H * (0.28 + i * 0.34); x.beginPath(); x.moveTo(0, y0 + H * 0.12); x.lineTo(256, y0 - H * 0.12); x.lineTo(256, y0 - H * 0.02); x.lineTo(0, y0 + H * 0.22); x.closePath(); x.fill(); } } };
SPON.rb9 = [['infiniti', 1.6], ['INFINITI', 7.5], ['bull', 3.4], ['Red Bull', 4.2], ['TOTAL', 3.0], ['RENAULT', 4.6], ['PIRELLI', 3.4], ['CASIO', 3.2], ['Pepe Jeans', 3.0], ['GEOX', 3.2], ['Rauch', 2.2], ['ioval', 1.6], ['stripes', 3.0], ['bulls', 1.8], ['TOTAL w', 3.4], ['INFINITI s', 4.0]];
/* s30t: route the RB9 to its own builder (kept in this block, apart from the other cars' code) */
{ const base = buildBody; buildBody = (spec) => spec.m.bespoke === 'rb9' ? buildRB9(spec) : base(spec); }
/* s30t (the player sent 5 photos of the 1976 Tyrrell P34 plus 2 of its cockpit and wheel): the six-wheeler gets its own hand-built body like the F2004 / MP4/4 / R25.
   Same frame (+x forward, metres, origin mid-wheelbase), same 4 merged meshes, same wheels (all four 10-inch fronts steer and spin: m.six), driver and decals.
   Real size (Wikipedia / conceptcarz P34/2: wheelbase 2,453 mm, front track 1,234 mm, rear track 1,473 mm; vecarz: 4,030 x ~1,980 x 1,010 mm): nose 1.91, rear wing 2.12 behind.
   Shapes from the photos: the wide flat "shovel" nose in front of the four small wheels with its angled GOODYEAR endplates and the yellow lip, a narrow tub with the little
   windows in its sides (to see the front wheels), the small screen, the tall elf airbox behind the head, the bare Cosworth V8 with its 8 pipes, radiator pods ahead of the
   rear wheels, and the big single-plane rear wing on a centre post with tall endplates. Livery: Tyrrell French blue, white elf / FIRST NATIONAL CITY / GOODYEAR,
   the yellow Scheckter #3, dark blue undersides. */
const P3B = '#1f4aa6', P3D = '#11246a', P3Y = '#f5cf1a', P3W = '#f4f4f2', P3K = '#141416';
function p34paint(part, x, y, z, ny, out) { let c = P3B; const az = Math.abs(z);
  if (part === 'body') { if (ny < -0.55) c = P3D; else if (ny > 0.42 && x > -0.2 && x < 0.98) c = P3W; /* s30t v2: the white scuttle and cockpit surround (photos 2-5), French blue sides */ }
  else if (part === 'nose' || part === 'ab') { if (ny < -0.55) c = P3D; }
  else if (part === 'pod') { if (ny < -0.6) c = P3D; }
  else if (part === 'rw') { c = ny < -0.3 ? P3D : P3B; }
  out.set(c); }
function buildP34(spec) { const M = spec.m, L = { p: [], k: [], m: [], g: [] };
  const add = (mat, part, g, fixed) => { L[mat].push(colourise(g, part, p34paint, mat === 'p' && !fixed ? null : fixed || (mat === 'k' ? P3K : mat === 'm' ? '#b9bcc2' : '#aac6dd'))); };
  const F = (x, y, z, span, ch, aoa, o) => Object.assign({ x, y, z: z || 0, span, ch, aoa, t: 0.11, cam: 0.07 }, o || {});
  const R = (a, b, r, c) => add('k', 'susp', rodG(a, b, r || 0.013), c);
  /* the tub and its nose cone */ add('p', 'body', loftGeo(M.body, { bot: 0.07, seg: 48, sub: 12 }));
  /* the wide flat nose ahead of the front wheels, its angled endplates */ add('p', 'nose', loftGeo(M.nose, { bot: 0.075, seg: 40, sub: 8 }));
  for (const s of [1, -1]) { add('p', 'nose', plateG([[1.47, 0.07], [1.91, 0.07], [1.91, 0.2], [1.62, 0.27], [1.47, 0.27]], 0.018, s * 0.655, s * -4));
    add('k', 'nose', boxG(0.3, 0.012, 0.05, 1.75, 0.068, s * 0.64)); }
  /* radiator pods ahead of the rear wheels, their dark intakes */ for (const s of [1, -1]) { add('p', 'pod', loftGeo(M.pods.st, { z: s * M.pods.z, bot: 0.09, seg: 32, sub: 6 }));
    const f = M.pods.st[M.pods.st.length - 1], g = cylG(1, 1, 0.02, 0, 0, 0, 'x', 16); g.scale(1, f[2] * 0.78, f[1] * 0.8); g.translate(f[0] + 0.004, f[3], s * M.pods.z); add('k', 'podface', g, '#070708'); }
  /* the tall elf airbox behind the head, its dark mouth */ add('p', 'ab', loftGeo(M.ab, { seg: 36, sub: 8 }));
  { const f = M.ab[M.ab.length - 1], g = cylG(1, 1, 0.02, 0, 0, 0, 'x', 18); g.scale(1, f[2] * 0.72, f[1] * 0.78); g.translate(f[0] + 0.005, f[3] + 0.01, 0); add('k', 'abface', g, '#050506'); }
  /* the little windows in the cockpit sides (the driver looked through them at the front wheels) */
  for (const s of [1, -1]) { const wx = 0.86, r = stAt(M.body, wx); add('k', 'win', plateG([[0.74, 0.36], [0.98, 0.33], [0.98, 0.4], [0.76, 0.44]], 0.006, s * (zAtY(r, 0.39) + 0.004)), '#2c3d5c'); }
  /* the small screen and the roll hoop */ { const top = stAt(M.body, 0.5); add('g', 'glass', boxG(0.012, 0.11, 0.42, 0.5, top[3] + top[2] + 0.04, 0, -0.55)); }
  R([-0.06, 0.55, 0.16], [-0.1, 0.86, 0.1], 0.016, '#b9bcc2'); R([-0.06, 0.55, -0.16], [-0.1, 0.86, -0.1], 0.016, '#b9bcc2'); R([-0.1, 0.86, 0.1], [-0.1, 0.86, -0.1], 0.016, '#b9bcc2');
  /* the Cosworth DFV, bare: block, two cam covers per bank, eight trumpets in the airbox, eight pipes out the back */
  add('k', 'engine', boxG(0.62, 0.26, 0.34, -0.98, 0.33, 0), '#2a2b2e');
  for (const s of [1, -1]) { add('m', 'bank', cylG(0.06, 0.06, 0.58, -0.98, 0.5, s * 0.11, 'x', 10), '#b5b8bd');
    for (let i = 0; i < 4; i++) { const ex = -0.76 - i * 0.15; R([ex, 0.42, s * 0.19], [-1.86, 0.43 + i * 0.012, s * (0.1 + i * 0.03)], 0.02, '#8c8f94'); } }
  add('k', 'vee', boxG(0.56, 0.06, 0.14, -0.98, 0.49, 0), '#1b1b1d');
  add('k', 'gearbox', boxG(0.48, 0.2, 0.28, -1.55, 0.3, 0), '#3b3c3f'); add('k', 'oil', boxG(0.16, 0.12, 0.34, -1.82, 0.38, 0), '#2a2b2e');
  /* floor */ add('k', 'floor', boxG(2.0, 0.025, 0.62, 0.35, 0.075, 0), '#151517');
  /* rear wing: one big plane on a centre post, tall flat endplates */
  add('p', 'rw', foilG(F(-1.7, 0.88, 0, 1.02, 0.42, 0.13, { t: 0.1, cam: 0.08 }), 1));
  for (const s of [1, -1]) add('p', 'rwep', plateG([[-1.64, 0.7], [-1.64, 1.0], [-2.12, 1.0], [-2.12, 0.74], [-1.86, 0.66]], 0.016, s * 0.52));
  add('k', 'post', plateG([[-1.72, 0.36], [-1.76, 0.86], [-1.96, 0.86], [-1.9, 0.36]], 0.03, 0));
  /* suspension: wishbones and rods to both front axles and the rear */
  for (const s of [1, -1]) { for (const fx of [M.wb / 2, M.six[2]]) { const zf = M.tf / 2 - 0.08; R([fx + 0.08, 0.3, s * 0.2], [fx, 0.28, s * zf]); R([fx - 0.1, 0.29, s * 0.2], [fx, 0.28, s * zf]); R([fx + 0.08, 0.13, s * 0.2], [fx, 0.13, s * zf]); R([fx - 0.1, 0.13, s * 0.2], [fx, 0.13, s * zf]); }
    const rx = -M.wb / 2, zr = M.tr / 2 - 0.16; R([rx + 0.35, 0.36, s * 0.16], [rx, 0.42, s * zr]); R([rx - 0.2, 0.36, s * 0.12], [rx, 0.42, s * zr]); R([rx + 0.4, 0.16, s * 0.2], [rx, 0.15, s * zr]); R([rx - 0.2, 0.16, s * 0.14], [rx, 0.15, s * zr]); }
  /* mirrors on short stalks either side of the cockpit */ for (const s of [1, -1]) { add('p', 'mir', boxG(0.05, 0.05, 0.11, 0.52, 0.62, s * 0.46)); add('k', 'mir', boxG(0.003, 0.04, 0.09, 0.494, 0.62, s * 0.46), '#3d4650'); R([0.53, 0.55, s * 0.3], [0.52, 0.6, s * 0.42], 0.01); }
  /* a dark inner tub so nothing shows through the car from the seat */ { const tb = stAt(M.body, 0.45), th = Math.max(0.1, tb[3] + tb[2] - 0.16); add('k', 'tub', boxG(0.85, th, 0.4, 0.225, 0.08 + th / 2, 0), '#08080a'); add('k', 'tub', boxG(0.52, 0.2, 0.36, 0.86, 0.18, 0), '#08080a'); add('k', 'tub', boxG(0.3, 0.27, 0.4, 0.72, 0.215, 0), '#08080a'); } /* s30t v2: ends at the cockpit front so it no longer pokes through the white scuttle */
  /* cockpit opening (dark) and blue padded rim */
  const ck = M.ck, top = stAt(M.body, ck[0]); const ty = top[3] + top[2];
  { const g = cylG(1, 1, 0.03, 0, 0, 0, 'y', 22); g.scale(ck[1], 1, ck[2]); g.translate(ck[0], ty - 0.006, 0); add('k', 'cock', g, '#060607'); }
  const out = {}; for (const k in L) out[k] = L[k].length ? merge(L[k]) : null; out.ty = ty; return out; }
/* the P34's sponsors drawn as the logos (shapes, colours and lettering in their style). 1976 list: racingsportscars.com (P34 photo archive: "Sponsors: elf / FIRST NATIONAL
   CITY TRAVELERS CHECKS, Colours: blue/white, Tyres: Goodyear"), Wikipedia P34 (fuel Elf, tyres Goodyear); places from the photos. Each cell is drawn for its decal's
   aspect A (it[1] = w / h): the 256 x 128 cell is squeezed by 2 / A so the logo shows unsquashed. */
function p3fit(x, txt, font, maxW, px) { let fs = px; x.font = font.replace('#', fs); while (x.measureText(txt).width > maxW && fs > 8) { fs -= 2; x.font = font.replace('#', fs); } return fs; }
function p3elf(x, cx, cy, h, col) { /* the 70s elf wordmark: fat round lowercase letters, the f's bar run long to the right */ x.save(); x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.font = '900 ' + Math.round(h * 1.25) + 'px Arial Black,Arial,sans-serif'; const w = x.measureText('elf').width; x.fillText('elf', cx - h * 0.08, cy + h * 0.45);
  x.fillRect(cx + w * 0.3, cy - h * 0.16, h * 0.42, h * 0.17); x.restore(); }
function p3foot(x, cx, cy, h, col) { /* the Goodyear winged foot */ x.save(); x.fillStyle = col; x.beginPath(); x.moveTo(cx - h * 0.5, cy + h * 0.3); x.lineTo(cx + h * 0.15, cy + h * 0.3);
  x.quadraticCurveTo(cx + h * 0.42, cy + h * 0.3, cx + h * 0.45, cy + h * 0.1); x.lineTo(cx + h * 0.18, cy + h * 0.05); x.lineTo(cx + h * 0.2, cy - h * 0.3); x.lineTo(cx - h * 0.05, cy - h * 0.3); x.lineTo(cx - h * 0.1, cy + h * 0.08); x.lineTo(cx - h * 0.5, cy + h * 0.12); x.closePath(); x.fill();
  for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(cx - h * 0.02, cy - h * (0.28 - i * 0.12)); x.lineTo(cx - h * (0.55 - i * 0.05), cy - h * (0.42 - i * 0.12)); x.lineTo(cx - h * (0.5 - i * 0.05), cy - h * (0.3 - i * 0.12)); x.closePath(); x.fill(); } x.restore(); }
SPON_ART.tyrrellp34 = (x, it) => { const [kind, A] = it, sx = 2 / (A || 2), VW = 256 / sx, cx = VW / 2; x.scale(sx, 1); x.textAlign = 'center'; x.textBaseline = 'middle';
  if (kind === 'elf') { /* s30t v2: the wordmark fills its decal (the photos show elf huge on the nose, airbox and wing) */ x.font = '900 100px Arial Black,Arial,sans-serif'; const w100 = x.measureText('elf').width * 1.12 + 42; p3elf(x, cx + 6, 66, Math.min(92, 100 * VW * 0.94 / w100), P3W); return; }
  if (kind === 'n3') { x.font = '900 112px Arial Black,Arial,sans-serif'; x.lineJoin = 'round'; x.lineWidth = 12; x.strokeStyle = P3D; x.strokeText('3', cx, 70); x.fillStyle = P3Y; x.fillText('3', cx, 70); return; }
  if (kind === 'gy') { const fs = p3fit(x, 'GOODYEAR', '900 italic #px Arial Black,Arial,sans-serif', VW * 0.86, 76); x.fillStyle = P3W; const w = x.measureText('GOOD').width, w2 = x.measureText('YEAR').width, gap = fs * 0.75, tot = w + gap + w2, x0 = cx - tot / 2;
    x.textAlign = 'left'; x.fillText('GOOD', x0, 66); p3foot(x, x0 + w + gap / 2, 62, fs * 0.8, P3W); x.fillText('YEAR', x0 + w + gap, 66); return; }
  if (kind === 'fnc') { /* the First National City Travelers Checks mark: the bank's name in white capitals, the line under it smaller */ x.fillStyle = P3W; p3fit(x, 'FIRST NATIONAL CITY', 'bold #px Times New Roman,Georgia,serif', VW * 0.94, 64); x.fillText('FIRST NATIONAL CITY', cx, 52);
    x.fillRect(VW * 0.06, 86, VW * 0.88, 3); p3fit(x, 'TRAVELERS CHECKS', 'bold #px Arial,sans-serif', VW * 0.6, 26); x.fillText('TRAVELERS CHECKS', cx, 106); return; }
  if (kind === 'fncN') { /* s30t v2: on the white scuttle the bank's name is navy */ x.fillStyle = P3D; p3fit(x, 'FIRST NATIONAL CITY', 'bold #px Times New Roman,Georgia,serif', VW * 0.96, 70); x.fillText('FIRST NATIONAL CITY', cx, 50);
    x.fillRect(VW * 0.05, 86, VW * 0.9, 4); p3fit(x, 'TRAVELERS CHECKS', 'bold #px Arial,sans-serif', VW * 0.62, 28); x.fillText('TRAVELERS CHECKS', cx, 107); return; }
  if (kind === 'name') { x.fillStyle = P3W; p3fit(x, 'SCHECKTER', 'bold #px Arial,sans-serif', VW * 0.9, 70); x.fillText('SCHECKTER', cx, 66); return; } };
SPON.tyrrellp34 = [['elf', 5], ['n3', 1], ['gy', 6], ['fnc', 4.4], ['name', 6], ['elf', 2.6], ['elf', 3.2], ['fnc', 4], ['fncN', 3.6], ['elf', 2.2], ['gy', 9], ['elf', 3]]; /* s30t v2: 8-11 = navy FNC (scuttle), the airbox elf, the slim front-lip GOODYEAR, the big nose elf */
/* the P34 wheel, from the player's cockpit photos: a small thick black leather rim with its stitching, three flat black spokes (3, 9 and 6 o'clock) with long slots and silver bolts,
   a black boss with the polished centre and the white straight-ahead mark at the top */
function p34Wheel(x, X, Y, S, k, N) { const R = S * 0.9, rim = S * 0.085, Rk = r => r * k;
  for (const a of [0, Math.PI, Math.PI * 1.5]) { const ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, w0 = S * 0.13, w1 = S * 0.09, r0 = S * 0.12, r1 = R - rim * 0.5;
    const pt = (r, w) => [X(ca * r + nx * w), Y(sa * r + ny * w)]; const g = x.createLinearGradient(...pt(r0, w0), ...pt(r0, -w0)); g.addColorStop(0, '#4a4b50'); g.addColorStop(0.5, '#26272b'); g.addColorStop(1, '#121214'); x.fillStyle = g;
    x.beginPath(); x.moveTo(...pt(r0, w0)); x.lineTo(...pt(r1, w1)); x.lineTo(...pt(r1, -w1)); x.lineTo(...pt(r0, -w0)); x.closePath(); x.fill(); x.strokeStyle = 'rgba(30,30,34,.7)'; x.lineWidth = 2; x.stroke();
    x.strokeStyle = '#050506'; x.lineCap = 'round'; x.lineWidth = Rk(S * 0.04); x.beginPath(); x.moveTo(X(ca * (r0 + S * 0.12)), Y(sa * (r0 + S * 0.12))); x.lineTo(X(ca * (r1 - S * 0.12)), Y(sa * (r1 - S * 0.12))); x.stroke();
    for (const q of [r0 + S * 0.06, r1 - S * 0.06]) { x.fillStyle = '#d8dade'; x.beginPath(); x.arc(X(ca * q), Y(sa * q), Rk(S * 0.018), 0, TAU); x.fill(); } }
  { const g = x.createRadialGradient(X(-S * 0.03), Y(S * 0.03), 2, X(0), Y(0), Rk(S * 0.2)); g.addColorStop(0, '#3a3b40'); g.addColorStop(1, '#0c0c0e'); x.fillStyle = g; x.beginPath(); x.arc(X(0), Y(0), Rk(S * 0.2), 0, TAU); x.fill(); }
  { const g = x.createRadialGradient(X(-S * 0.02), Y(S * 0.02), 1, X(0), Y(0), Rk(S * 0.08)); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#8d9197'); x.fillStyle = g; x.beginPath(); x.arc(X(0), Y(0), Rk(S * 0.08), 0, TAU); x.fill(); }
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.5; x.fillStyle = '#c9ccd2'; x.beginPath(); x.arc(X(Math.cos(a) * S * 0.145), Y(Math.sin(a) * S * 0.145), Rk(S * 0.016), 0, TAU); x.fill(); }
  /* the leather rim */ { const g = x.createRadialGradient(X(0), Y(0), Rk(R - rim), X(0), Y(0), Rk(R + rim)); g.addColorStop(0, '#050506'); g.addColorStop(0.45, '#232327'); g.addColorStop(0.75, '#2c2c31'); g.addColorStop(1, '#070708'); x.strokeStyle = g; x.lineWidth = rim * 2 * k; x.lineCap = 'butt'; x.beginPath(); x.arc(X(0), Y(0), Rk(R), 0, TAU); x.stroke(); }
  x.strokeStyle = 'rgba(200,200,205,.35)'; x.lineWidth = 1.3; for (let i = 0; i < 120; i++) { const a = i * TAU / 120; x.beginPath(); x.moveTo(X(Math.cos(a) * (R - rim * 0.12)), Y(Math.sin(a) * (R - rim * 0.12))); x.lineTo(X(Math.cos(a + 0.025) * (R + rim * 0.12)), Y(Math.sin(a + 0.025) * (R + rim * 0.12))); x.stroke(); }
  x.strokeStyle = 'rgba(255,255,255,.13)'; x.lineWidth = rim * 0.5 * k; x.beginPath(); x.arc(X(0), Y(0), Rk(R + rim * 0.35), Math.PI * 1.1, Math.PI * 1.9); x.stroke();
  x.strokeStyle = '#ececec'; x.lineWidth = rim * 2 * k; x.beginPath(); x.arc(X(0), Y(0), Rk(R), Math.PI * 0.48, Math.PI * 0.52); x.stroke(); }
/* s30t: route the P34 to its own builder (kept in this block so it sits apart from the other cars' code) */
/* s30t v2: from the seat, the P34's cockpit surround is white (photo 3) and the little windows in its sides show the small front tyres turning below (the real driver
   watched them through these). Drawn over the shared cockpit-side layer for this car only, all opaque, so the see-through sweep is unchanged. */
{ const base = ckLayerCanvas; ckLayerCanvas = (spec, type, clr) => { const cv = base(spec, type, clr); if (spec.id !== 'tyrrellp34') return cv;
  const x = cv.getContext('2d'), Wc = cv.width, Hc = cv.height, X = f => f * Wc, Y = f => (1 - f) * Hc, kc = clr ? 0.7 : 1, hi = 0.17, inn = 0.2;
  for (const s of [0, 1]) { const ex = s ? 1.01 : -0.01, ix = s ? 1 - inn : inn, sg = s ? 1 : -1;
    x.strokeStyle = P3W; x.lineWidth = 16; x.lineCap = 'round'; x.beginPath(); x.moveTo(X(ex), Y(hi * kc - 0.012)); x.quadraticCurveTo(X(ex - sg * 0.08), Y(hi * kc * 0.92 - 0.012), X(ix), Y(0.035 * kc - 0.004)); x.stroke();
    x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 3; x.beginPath(); x.moveTo(X(ex), Y(hi * kc - 0.03)); x.quadraticCurveTo(X(ex - sg * 0.08), Y(hi * kc * 0.92 - 0.03), X(ix), Y(0.035 * kc - 0.02)); x.stroke();
    const wx = s ? 0.69 : 0.31, wy = 0.115 * kc, cx = X(wx), cy = Y(wy), rx = 44, ry = 30;
    x.fillStyle = shade(P3B, -0.15); x.beginPath(); x.ellipse(cx, cy, rx + 9, ry + 8, 0, 0, TAU); x.fill();
    x.save(); x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, TAU); x.clip();
    x.fillStyle = '#5b6068'; x.fillRect(cx - rx, cy - ry, 2 * rx, 2 * ry); /* the track far below, grey */
    const tx = cx + sg * 6, ty = cy + 4; /* the little 10-inch tyre: black tread with its grooves, the grey sidewall, the silver rim */
    x.fillStyle = '#121214'; x.beginPath(); x.ellipse(tx, ty, 30, 27, 0, 0, TAU); x.fill();
    x.fillStyle = '#2a2b2f'; x.beginPath(); x.ellipse(tx - sg * 7, ty, 18, 23, 0, 0, TAU); x.fill();
    x.fillStyle = '#c9ccd2'; x.beginPath(); x.ellipse(tx - sg * 9, ty, 9, 13, 0, 0, TAU); x.fill(); x.fillStyle = '#7d8187'; x.beginPath(); x.ellipse(tx - sg * 9, ty, 4, 6, 0, 0, TAU); x.fill();
    x.strokeStyle = 'rgba(255,255,255,.18)'; x.lineWidth = 3; x.beginPath(); x.ellipse(tx, ty, 28, 25, 0, Math.PI * 1.15, Math.PI * 1.75); x.stroke();
    x.fillStyle = 'rgba(244,244,242,.85)'; for (let i = 0; i < 5; i++) { x.fillRect(tx + sg * 14, ty - 16 + i * 7, 3, 4); }
    x.restore();
    x.strokeStyle = P3W; x.lineWidth = 5; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, TAU); x.stroke(); }
  return cv; }; }
{ const base = buildBody; buildBody = (spec) => spec.m.bespoke === 'tyrrellp34' ? buildP34(spec) : base(spec); }
/* s30t (the player sent 5 photos of the Brabham BT46B "fan car" and 3 of its cockpit): the BT46B gets its own hand-built body like the F2004 / MP4/4 / R25.
   Real size (en.wikipedia.org/wiki/Brabham_BT46): 2.59 m wheelbase, 1.549 m front / 1.626 m rear track; ~4.15 m long (from the side photo, scaled by the wheelbase).
   From the photos: a low flat wedge nose (white top, blue Parmalat) with small wings at its sides, the triangular-section tub, low wide sidepods with the sliding skirts,
   the wide flat engine cover over the Alfa Romeo flat-12 with the big flat radiator lying on top of it, NO rear wing, and the huge round fan in its red housing at the very
   back, spinning with the engine (it was driven off the gearbox: the faster the engine ran, the harder it sucked). Parmalat red with white, #1 (Lauda, Anderstorp 1978). */
const BTR = '#cf1f2b', BTW = '#f4f4f2', BTB = '#1b3a8c', BTK = '#141416', BTN = '#16244f';
let BT_ST = null; /* s30t v2: the body stations, so the paint knows the nose's half-width at x */
function btHalfW(x) { return BT_ST ? stAt(BT_ST, x)[1] : 0.3; }
function btpaint(part, x, y, z, ny, out) { let c = BTR;
  if (part === 'body') { if (ny < -0.6) c = BTK; else if (y < 0.165 && x < 2.0) c = BTN; else if (y < 0.186 && x < 1.95) c = BTW; /* v2: the dark blue lower stripe the whole length of the car, the thin white line over it (photos 2 / 4) */
    else if (x > 1.1 && ny > 0.12 && Math.abs(z) < btHalfW(x) * 0.93) c = BTW; /* v2: the big white panel over the WHOLE nose top (photo 3), the blue pinstripes are drawn on it */
    else if (ny > 0.45 && x > 0.5 && x < 1.0) c = BTN; /* the dark blue cockpit surround */ }
  else if (part === 'pod') { if (ny < -0.6) c = BTK; else if (y < 0.165) c = BTN; else if (y < 0.186) c = BTW; } /* the dark blue lower sides with a thin white line, as the photos */
  else if (part === 'fanh') { c = BTR; }
  else if (part === 'fw' || part === 'rw') { c = BTR; } /* v2: all red (the mirrored wing's flipped normals painted its top black) */
  out.set(c); }
function buildBT46B(spec) { const M = spec.m, L = { p: [], k: [], m: [], g: [] }; BT_ST = M.body;
  const add = (mat, part, g, fixed) => { L[mat].push(colourise(g, part, btpaint, mat === 'p' && !fixed ? null : fixed || (mat === 'k' ? BTK : mat === 'm' ? '#b9bcc2' : '#aac6dd'))); };
  const R = (a, b, r, col) => add('k', 'susp', rodG(a, b, r || 0.013), col);
  /* the tub, the wedge nose and the engine cover */ add('p', 'body', loftGeo(M.body, { bot: 0.06, seg: 56, sub: 14 }));
  /* v2: crisp colour panels hugging the skin (skinG, as the MP4/4 chevron): the big white panel over the whole nose top with its blue double pinstripes (photo 3),
     and the dark blue lower stripe with the thin white line over it along the whole side of the nose, tub and sidepods (photos 2 / 4) */
  { const mir = (g) => { const q = g.clone(); q.scale(1, 1, -1); const I = q.index.array; for (let k = 0; k < I.length; k += 3) { const t = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = t; } q.computeVertexNormals(); return q; };
    const top = (x0, x1, fn, col, lift) => add('p', 'skin', skinG(M.body, 0, x0, x1, 40, 10, 'top', (x, r) => fn(r[1]), lift), col);
    top(1.1, 2.07, (w) => [-w * 0.93, w * 0.93], BTW, 0.004);
    for (const [a, b] of [[0.8, 0.86], [0.69, 0.73]]) for (const s of [1, -1]) top(1.13, 2.04, (w) => s > 0 ? [w * a, w * b] : [-w * b, -w * a], BTB, 0.007);
    top(1.13, 1.142, (w) => [-w * 0.86, w * 0.86], BTB, 0.007); top(1.165, 1.177, (w) => [-w * 0.73, w * 0.73], BTB, 0.007);
    const side = (st, zc, x0, x1, fn, col) => { const g = skinG(st, zc, x0, x1, 48, 3, 'side', fn, 0.004); add('p', 'skin', g, col); add('p', 'skin', mir(g), col); };
    const lo = (r) => Math.max(0.062, r[3] - r[2] + 0.002);
    side(M.body, 0, 0.8, 2.02, (x, r) => [lo(r), Math.max(lo(r), 0.165)], BTN); side(M.body, 0, 0.8, 1.97, (x, r) => [Math.max(lo(r), 0.165), Math.max(lo(r), 0.186)], BTW);
    side(M.body, 0, -1.74, -0.9, (x, r) => [lo(r), 0.165], BTN); side(M.body, 0, -1.74, -0.9, (x, r) => [0.165, 0.186], BTW);
    const ps = M.pods.st, px0 = Math.min(ps[0][0], ps[ps.length - 1][0]) + 0.02, px1 = Math.max(ps[0][0], ps[ps.length - 1][0]) - 0.02, plo = (r) => Math.max(0.052, r[3] - r[2] + 0.002);
    side(ps, M.pods.z, px0, px1, (x, r) => [plo(r), Math.max(plo(r), 0.165)], BTN); side(ps, M.pods.z, px0, px1, (x, r) => [Math.max(plo(r), 0.165), Math.max(plo(r), 0.186)], BTW); }
  /* the low wide sidepods (white below the red, as the photos) */ for (const s of [1, -1]) add('p', 'pod', loftGeo(M.pods.st, { z: s * M.pods.z, bot: 0.05, seg: 40, sub: 8 }));
  /* the sliding skirts down to the road along the pod edges, black */ for (const s of [1, -1]) { add('k', 'skirt', plateG([[0.84, 0.022], [0.84, 0.072], [-0.9, 0.072], [-0.9, 0.022]], 0.014, s * 0.6), '#0e0e10');
    add('k', 'skirt', boxG(1.74, 0.01, 0.03, -0.03, 0.072, s * 0.592), '#2a2a2e'); } /* v2: the skirts hang under the pods (they were covering the blue stripe) */
  /* the floor (dark) */ add('k', 'floor', boxG(2.9, 0.02, 1.2, -0.2, 0.045, 0), '#0b0b0c');
  /* the flat radiator on top of the engine: a black matrix with silver fins, in a red frame */ { const x0 = -0.75, x1 = -1.42, n = 18; for (let i = 0; i <= n; i++) { const xx = x0 + (x1 - x0) * i / n, tp = stAt(M.body, xx), yt = tp[3] + tp[2] - 0.004;
      add('k', 'radf', boxG(0.012, 0.012, tp[1] * 1.3, xx, yt + 0.006, 0), i % 2 ? '#8d9096' : '#5a5d63'); }
    for (let i = 0; i < 6; i++) { const xx = x0 + (x1 - x0) * (i + 0.5) / 6, tp = stAt(M.body, xx), yt = tp[3] + tp[2] - 0.004; add('k', 'rad', boxG((x0 - x1) / 6 + 0.01, 0.01, tp[1] * 1.34, xx, yt + 0.001, 0), '#121315'); } }
  /* the BT46's flat surface heat exchangers on the pod tops beside the engine (thin finned panels) */ for (const s of [1, -1]) for (let i = 0; i < 9; i++) { const xx = -0.15 - i * 0.065, tp = stAt(M.pods.st, xx);
    add('m', 'hx', boxG(0.018, 0.008, 0.2, xx, tp[3] + tp[2] - 0.004, s * M.pods.z), '#a7aab0'); }
  /* the fan housing: a big round red duct behind the gearbox, black lip, the dark throat inside */
  { const fx = M.fanX, fy = M.fanY, fr = M.fanR; const sh = new THREE.CylinderGeometry(fr + 0.03, fr + 0.045, 0.26, 40, 1, true); sh.rotateZ(Math.PI / 2); sh.translate(fx + 0.1, fy, 0); add('p', 'fanh', sh);
    const lip = new THREE.TorusGeometry(fr + 0.035, 0.03, 8, 40); lip.rotateY(Math.PI / 2); lip.translate(fx - 0.03, fy, 0); add('p', 'fanh', lip); /* v2: the housing's rim is RED (his rear photos), a thin black edge inside it */
    const lip2 = new THREE.TorusGeometry(fr + 0.006, 0.01, 6, 40); lip2.rotateY(Math.PI / 2); lip2.translate(fx - 0.045, fy, 0); add('k', 'fanlip', lip2, '#18181a');
    const th = new THREE.CylinderGeometry(fr + 0.028, fr + 0.028, 0.24, 40, 1, true); th.rotateZ(Math.PI / 2); th.translate(fx + 0.1, fy, 0); add('k', 'throat', th, '#0a0a0b');
    add('k', 'fanback', cylG(fr + 0.03, fr + 0.03, 0.02, fx + 0.135, fy, 0, 'x', 32), '#0c0c0d');
    /* the hub carrier: three struts across the duct */ for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + i * TAU / 3; R([fx + 0.06, fy, 0], [fx + 0.06, fy + Math.sin(a) * fr, Math.cos(a) * fr], 0.012, '#2a2b2e'); } }
  /* gearbox and the rear crash structure in front of the fan */ add('k', 'gbx', boxG(0.42, 0.22, 0.3, -1.45, 0.22, 0), '#2e2f33');
  /* the wide low front wing either side of the wedge nose (red, Parmalat on top), with small red endplates */ for (const s of [1, -1]) { add('p', 'fw', foilG({ x: 2.22, y: 0.105, z: 0, z0: 0.12, span: 0.63, ch: 0.42, aoa: 0.1, t: 0.09, cam: 0.05, sweep: 0.05 }, s));
    add('p', 'fwep', plateG([[2.18, 0.05], [2.16, 0.22], [1.86, 0.2], [1.76, 0.05]], 0.014, s * 0.755), BTR); }
  /* the rear wing high over the fan: one wide red element, Parmalat on top, tall endplates, a centre pillar to the gearbox */
  add('p', 'rw', foilG({ x: -1.5, y: 0.9, z: 0, span: 0.98, ch: 0.44, aoa: 0.16, t: 0.11, cam: 0.08 }, 1));
  for (const s of [1, -1]) add('p', 'rwep', plateG([[-1.46, 0.74], [-1.46, 1.0], [-1.98, 1.0], [-1.98, 0.8]], 0.014, s * 0.5), BTR);
  add('k', 'post', plateG([[-1.62, 0.5], [-1.66, 0.88], [-1.8, 0.88], [-1.78, 0.5]], 0.03, 0), '#1a1a1c');
  /* suspension: wishbones out to the uprights, the rocker covers */ for (const s of [1, -1]) { const fx = M.wb / 2, rx = -M.wb / 2, zf = M.tf / 2 - 0.1, zr = M.tr / 2 - 0.16;
    R([fx + 0.2, 0.3, s * 0.2], [fx, 0.36, s * zf]); R([fx - 0.2, 0.32, s * 0.24], [fx, 0.36, s * zf]); R([fx + 0.22, 0.15, s * 0.22], [fx, 0.18, s * zf]); R([fx - 0.2, 0.14, s * 0.26], [fx, 0.18, s * zf]);
    R([rx + 0.3, 0.35, s * 0.24], [rx, 0.4, s * zr]); R([rx - 0.2, 0.35, s * 0.18], [rx, 0.4, s * zr]); R([rx + 0.3, 0.14, s * 0.22], [rx, 0.17, s * zr]); R([rx - 0.22, 0.14, s * 0.16], [rx, 0.17, s * zr]);
    R([rx - 0.05, 0.15, s * zr], [rx - 0.1, 0.42, s * 0.16], 0.011); }
  /* the roll hoop behind the driver (black) and the oil tank fairing under it */ { const hx = M.ck[0] - M.ck[1] * 1.3, tp = stAt(M.body, hx), yb = tp[3] + tp[2] - 0.02;
    R([hx, yb, 0.17], [hx - 0.04, yb + 0.25, 0.1], 0.02, '#151517'); R([hx, yb, -0.17], [hx - 0.04, yb + 0.25, -0.1], 0.02, '#151517'); R([hx - 0.04, yb + 0.25, 0.1], [hx - 0.04, yb + 0.25, -0.1], 0.02, '#151517');
    R([hx - 0.04, yb + 0.25, 0], [hx - 0.42, yb + 0.02, 0], 0.016, '#151517'); }
  /* the mirrors on short stalks at the cockpit sides */ for (const s of [1, -1]) { add('p', 'mirb', boxG(0.06, 0.055, 0.12, 0.62, 0.58, s * 0.36), BTR); add('k', 'mir', boxG(0.004, 0.044, 0.105, 0.588, 0.58, s * 0.36), '#3d4650'); R([0.63, 0.56, s * 0.31], [0.66, 0.46, s * 0.24], 0.012); }
  /* a dark inner tub so nothing shows through the car from the seat; the footwell box up to the dash */ { const tb = stAt(M.body, 0.3), th = Math.max(0.1, tb[3] + tb[2] - 0.14); add('k', 'tub', boxG(1.25, th, 0.42, 0.25, 0.07 + th / 2, 0), '#07070a'); }
  /* cockpit opening (dark), the blue padded rim, the little windscreen deflector */
  const ck = M.ck, top = stAt(M.body, ck[0]); const ty = top[3] + top[2];
  { const g = cylG(1, 1, 0.03, 0, 0, 0, 'y', 22); g.scale(ck[1] * 0.8, 1, ck[2]); g.translate(ck[0] - ck[1] * 0.8, ty - 0.006, 0); add('k', 'cock', g, '#060607'); }
  for (const s of [1, -1]) add('p', 'pad', boxG(0.4, 0.035, 0.04, ck[0] - ck[1] * 0.75, ty + 0.006, s * (ck[2] - 0.01)), BTN);
  { const g = new THREE.CylinderGeometry(0.24, 0.26, 0.11, 18, 1, true, Math.PI / 2 - 0.9, 1.8); g.rotateZ(-0.35); g.translate(ck[0] + 0.07 - 0.24, ty + 0.04, 0); add('g', 'screen', g, '#9fb8cc'); }
  const out = {}; for (const k in L) out[k] = L[k].length ? merge(L[k]) : null; out.ty = ty; return out; }
/* the sponsors as the real 1978 logos (photos + en.wikipedia.org/wiki/Brabham_BT46: Parmalat Racing Team, Alfa Romeo engine, Goodyear tyres), drawn in their style */
function btfit(x, txt, font, maxW, px) { let fs = px; x.font = font.replace('#', fs); while (x.measureText(txt).width > maxW && fs > 8) { fs -= 2; x.font = font.replace('#', fs); } return fs; }
function btAlfaBadge(x, cx, cy, r) { /* the Alfa Romeo roundel: blue ring, the red cross of Milan on white (left), the green biscione on light blue (right) */
  x.save(); x.fillStyle = '#c9a54a'; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); x.fillStyle = '#163a8a'; x.beginPath(); x.arc(cx, cy, r * 0.9, 0, TAU); x.fill();
  x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, cy, r * 0.62, Math.PI / 2, Math.PI * 1.5); x.fill(); x.fillStyle = '#9fc6e6'; x.beginPath(); x.arc(cx, cy, r * 0.62, -Math.PI / 2, Math.PI / 2); x.fill();
  x.fillStyle = '#d0141c'; x.fillRect(cx - r * 0.62, cy - r * 0.08, r * 0.62, r * 0.16); x.fillRect(cx - r * 0.38, cy - r * 0.58, r * 0.16, r * 1.16);
  x.strokeStyle = '#1f8a3c'; x.lineWidth = r * 0.12; x.beginPath(); x.moveTo(cx + r * 0.1, cy - r * 0.5); x.bezierCurveTo(cx + r * 0.6, cy - r * 0.3, cx - r * 0.05, cy, cx + r * 0.3, cy + r * 0.2); x.quadraticCurveTo(cx + r * 0.5, cy + r * 0.35, cx + r * 0.2, cy + r * 0.5); x.stroke();
  x.fillStyle = '#d0141c'; x.beginPath(); x.arc(cx + r * 0.2, cy + r * 0.5, r * 0.09, 0, TAU); x.fill();
  x.fillStyle = '#fff'; x.font = 'bold ' + Math.round(r * 0.24) + 'px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ALFA', cx, cy - r * 0.76); x.fillText('ROMEO', cx, cy + r * 0.77); x.restore(); }
function btParmalat(x, cx, cy, maxW, px, fill, edge) { /* the Parmalat script: a heavy slanted italic with the long swash under it */ x.save(); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  const fs = btfit(x, 'Parmalat', 'italic 900 #px Georgia,"Times New Roman",serif', maxW, px); x.transform(1, 0, -0.12, 1, 0, 0);
  if (edge) { x.strokeStyle = edge; x.lineWidth = Math.max(3, fs * 0.14); x.strokeText('Parmalat', cx + cy * 0.12, cy); } x.fillStyle = fill; x.fillText('Parmalat', cx + cy * 0.12, cy);
  const w = x.measureText('Parmalat').width; x.strokeStyle = fill; x.lineWidth = Math.max(2, fs * 0.07); x.beginPath(); x.moveTo(cx + cy * 0.12 - w * 0.42, cy + fs * 0.5); x.quadraticCurveTo(cx + cy * 0.12, cy + fs * 0.66, cx + cy * 0.12 + w * 0.5, cy + fs * 0.38); x.stroke(); x.restore(); }
SPON_ART.bt46b = (x, it) => { const [nm, A] = it, H = 256 / A; x.scale(1, 128 / H); const cx = 128, cy = H / 2;
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  if (nm === 'Parmalat side' || nm === 'Parmalat pod') btParmalat(x, cx, cy - H * 0.06, 240, H * 0.82, '#fff', '#1b3a8c');
  else if (nm === 'Parmalat ep') btParmalat(x, cx, cy - H * 0.06, 236, H * 0.8, '#fff', null);
  else if (nm === 'Parmalat nose') btParmalat(x, cx, cy - H * 0.06, 236, H * 0.8, '#1b3a8c', null);
  else if (nm === 'Parmalat w') btParmalat(x, cx, cy - H * 0.06, 236, H * 0.8, '#fff', null);
  else if (nm === 'Alfa Romeo') { btAlfaBadge(x, H * 0.5, cy, H * 0.46); x.fillStyle = '#fff'; x.textAlign = 'left'; x.save(); x.transform(1, 0, -0.1, 1, 0, 0); btfit(x, 'ALFA ROMEO', '900 #px Arial Black,Arial,sans-serif', 250 - H * 1.05, H * 0.42); x.fillText('ALFA ROMEO', H * 1.05 + cy * 0.1, cy + 2); x.restore(); }
  else if (nm === 'BRABHAM') { x.fillStyle = '#fff'; x.save(); x.transform(1, 0, -0.22, 1, 0, 0); btfit(x, 'BRABHAM', '900 italic #px Arial Black,Arial,sans-serif', 236, H * 0.8); x.fillText('BRABHAM', cx + cy * 0.22, cy + 2); x.restore(); }
  else if (nm === 'GOODYEAR') { /* yellow letters with the winged foot between GOOD and YEAR, on the blue band */ x.fillStyle = '#123a8c'; x.fillRect(0, 2, 256, H - 4); x.fillStyle = '#f6c800';
    const fs = btfit(x, 'GOODYEAR', '900 #px Arial Black,Arial,sans-serif', 200, H * 0.68); x.textAlign = 'right'; x.fillText('GOOD', cx - 14, cy + 2); x.textAlign = 'left'; x.fillText('YEAR', cx + 14, cy + 2);
    x.beginPath(); x.ellipse(cx, cy + fs * 0.12, 11, fs * 0.3, 0.2, 0, TAU); x.fill(); x.beginPath(); x.moveTo(cx - 4, cy - fs * 0.05); x.lineTo(cx - 16, cy - fs * 0.5); x.lineTo(cx + 2, cy - fs * 0.2); x.closePath(); x.fill(); } };
SPON.bt46b = [['Parmalat side', 4.4], ['Parmalat nose', 4.0], ['Alfa Romeo', 3.0], ['BRABHAM', 5.0], ['GOODYEAR', 6.0], ['Parmalat w', 4.6], ['Parmalat pod', 7.7], ['Parmalat ep', 3.5]]; /* v2: + the big sidepod and rear-endplate Parmalat cells */
/* s30t: route the BT46B to its own builder; its own fan (spinning with the engine's revs: rpm from the speed through the 5 gears, as the sound does); its own cockpit art */
{ const base = buildBody; buildBody = (spec) => spec.m.bespoke === 'bt46b' ? buildBT46B(spec) : base(spec); }
function btFan(spec, alpha) { const M = spec.m, fr = M.fanR, g = new THREE.Group(), o = (m) => { if (alpha < 1) { m.transparent = true; m.opacity = alpha; } return m; };
  /* v2: light bare-metal blades (his rear photos; the s30s fan read better with its light blades) on the dark throat, lit a little from inside so they read from behind */
  const bm = o(new THREE.MeshStandardMaterial({ color: '#aeb2b9', emissive: '#30333a', roughness: 0.42, metalness: 0.25, side: THREE.DoubleSide })), hm = o(new THREE.MeshStandardMaterial({ color: '#d4d7dc', emissive: '#2e3034', roughness: 0.3, metalness: 0.3 }));
  const spin = new THREE.Group(); g.add(spin);
  for (let i = 0; i < 8; i++) { /* a broad twisted blade, root to tip */ const bg = new THREE.PlaneGeometry(0.12, fr * 0.84, 1, 6), P = bg.attributes.position;
    for (let k = 0; k < P.count; k++) { const yy = P.getY(k) + fr * 0.5, tw = 0.75 - 0.35 * (yy / fr), xx = P.getX(k); P.setXYZ(k, -Math.sin(tw) * xx, yy, Math.cos(tw) * xx); } bg.computeVertexNormals();
    const b = new THREE.Mesh(bg, bm); const h = new THREE.Group(); h.rotation.x = i * TAU / 8; h.add(b); spin.add(h); }
  const hub = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.12, 16).rotateZ(Math.PI / 2), hm); hub.position.x = -0.05; spin.add(hub);
  const blur = new THREE.Mesh(new THREE.CircleGeometry(fr * 0.97, 36), new THREE.MeshBasicMaterial({ color: '#8f939a', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); blur.rotation.y = Math.PI / 2; blur.position.x = -0.07; blur.visible = false; /* v2: a light grey see-through blur, only at high revs */ g.add(blur);
  g.position.set(M.fanX + 0.05, M.fanY, 0); return { g, spin, blur }; }
function btRpm(spec, c) { const sp = spec.s, n = sp.gears || 5, r1 = n === 6 ? 0.34 : n === 5 ? 0.4 : 0.48, top = (sp.top || 300) * 1.03, kmh = Math.max(0, ((c && c.speed) || 0) * 3.6);
  for (let gi = 1; gi <= n; gi++) { const gt = top * (r1 + (1 - r1) * Math.pow((gi - 1) / Math.max(1, n - 1), 0.85)); if (kmh <= gt * 0.97 || gi === n) return Math.max(sp.idle + ((c && c.throttle) || 0) * 3000 * Math.max(0, 1 - kmh / 60), kmh / gt * sp.rpm); } return sp.idle; }
{ const base = makeClassicCar; makeClassicCar = (spec, opts) => { const g = base(spec, opts); if (!spec.m || spec.m.bespoke !== 'bt46b') return g;
    const alpha = opts && opts.alpha != null ? opts.alpha : 1, f = btFan(spec, alpha); g.children[0].add(f.g); const U = g.userData, t0 = U.tick, R0 = spec.s.rpm || 12000;
    U.fan = f.spin; U.fanRpm = 0;
    if (spec.m.numPitch && spec.m.nums && spec.m.nums[0]) { const d = spec.m.nums[0], Z = new THREE.Vector3(0, 0, 1); g.traverse(q => { if (q.isMesh && q.geometry && q.geometry.type === 'PlaneGeometry' && q.geometry.parameters.width === d[3] && Math.abs(q.position.x - d[0]) < 1e-6) q.rotateOnWorldAxis(Z, spec.m.numPitch); }); } /* v2: the big #1 lies along the sloping nose (read from the front, as photo 3) */
    U.tick = function (c, dt) { t0.call(U, c, dt); const rpm = btRpm(spec, c); U.fanRpm = rpm; const w = 4 + 30 * Math.min(1.1, rpm / R0); f.spin.rotation.x = (f.spin.rotation.x + w * (dt || 0)) % TAU; const bo = Math.min(0.55, Math.max(0, (rpm / R0 - 0.62) * 1.6)) * alpha; f.blur.material.opacity = bo; f.blur.visible = bo > 0.01; };
    return g; }; }
/* the cockpit (ref ck1-3, a BT46B at a historic meeting): the black leather MOMO 3-spoke dished wheel with the yellow MOMO badge on the lower spoke; the big rev counter
   in the middle with the small gauges beside it and the red button at the left; the dark blue cockpit surround with the white Parmalat script; the dark tub inside */
function btWheel(S) { const N = 512, k = N / (2 * S), X = v => N / 2 + v * k, Y = v => N / 2 - v * k, Rk = r => r * k;
  return canvas(N, N, (x) => { x.clearRect(0, 0, N, N); x.lineCap = 'round'; const R = S * 0.9, rim = S * 0.085;
    /* the dish: three flat black anodised spokes (9, 3 and 6 o'clock) narrowing out to the rim, a slot down each, seen dished toward the hub */
    for (const a of [Math.PI, 0, -Math.PI / 2]) { const ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, w0 = S * 0.13, w1 = S * 0.075, r0 = S * 0.14, r1 = R - rim * 0.5, pt = (r, w) => [X(ca * r + nx * w), Y(sa * r + ny * w)];
      const g = x.createLinearGradient(...pt(r0, 0), ...pt(r1, 0)); g.addColorStop(0, '#0c0c0e'); g.addColorStop(0.55, '#2c2d31'); g.addColorStop(1, '#45474c'); x.fillStyle = g;
      x.beginPath(); x.moveTo(...pt(r0, w0)); x.lineTo(...pt(r1, w1)); x.lineTo(...pt(r1, -w1)); x.lineTo(...pt(r0, -w0)); x.closePath(); x.fill(); x.strokeStyle = 'rgba(255,255,255,.18)'; x.lineWidth = 2; x.stroke();
      x.fillStyle = '#050506'; x.beginPath(); x.moveTo(...pt(r0 + S * 0.12, S * 0.03)); x.lineTo(...pt(r1 - S * 0.12, S * 0.022)); x.lineTo(...pt(r1 - S * 0.12, -S * 0.022)); x.lineTo(...pt(r0 + S * 0.12, -S * 0.03)); x.closePath(); x.fill();
      for (const t of [0.25, 0.78]) { const rr = r0 + (r1 - r0) * t; x.fillStyle = '#9da1a7'; for (const ww of [-1, 1]) { x.beginPath(); x.arc(...pt(rr, ww * S * 0.05 * (1 - t * 0.35)), Rk(S * 0.012), 0, TAU); x.fill(); } } }
    /* the hub: black with the horn push */ { const g = x.createRadialGradient(X(-S * 0.03), Y(S * 0.03), 2, X(0), Y(0), Rk(S * 0.17)); g.addColorStop(0, '#3c3d42'); g.addColorStop(1, '#08080a'); x.fillStyle = g; x.beginPath(); x.arc(X(0), Y(0), Rk(S * 0.17), 0, TAU); x.fill(); }
    x.fillStyle = '#18191c'; x.beginPath(); x.arc(X(0), Y(0), Rk(S * 0.1), 0, TAU); x.fill(); x.strokeStyle = 'rgba(255,255,255,.22)'; x.lineWidth = 2; x.stroke();
    x.fillStyle = '#9da1a7'; for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.5; x.beginPath(); x.arc(X(Math.cos(a) * S * 0.135), Y(Math.sin(a) * S * 0.135), Rk(S * 0.011), 0, TAU); x.fill(); }
    /* the yellow MOMO badge on the lower spoke */ { const bw = S * 0.2, bh = S * 0.075, by = -S * 0.42; x.fillStyle = '#ffcc00'; x.beginPath(); x.roundRect(X(-bw / 2), Y(by + bh / 2), bw * k, bh * k, 4); x.fill(); x.strokeStyle = '#111'; x.lineWidth = 2; x.stroke();
      x.fillStyle = '#111'; x.font = 'italic 900 ' + Math.round(bh * k * 0.78) + 'px Arial Black,Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('MOMO', X(0), Y(by) + 1); }
    /* the black leather rim: thick, stitched on the inside, a soft highlight at the top */
    { const g = x.createRadialGradient(X(0), Y(0), Rk(R - rim), X(0), Y(0), Rk(R + rim)); g.addColorStop(0, '#060607'); g.addColorStop(0.5, '#2a2b2f'); g.addColorStop(0.75, '#1a1b1e'); g.addColorStop(1, '#030304'); x.strokeStyle = g; x.lineWidth = rim * 2 * k; x.beginPath(); x.arc(X(0), Y(0), Rk(R), 0, TAU); x.stroke(); }
    x.strokeStyle = 'rgba(200,200,205,.35)'; x.lineWidth = 1.4; x.setLineDash([5, 5]); x.beginPath(); x.arc(X(0), Y(0), Rk(R - rim * 0.62), 0, TAU); x.stroke(); x.setLineDash([]);
    x.strokeStyle = 'rgba(255,255,255,.08)'; x.lineWidth = 1; for (let i = 0; i < 120; i++) { const a = i * TAU / 120; x.beginPath(); x.moveTo(X(Math.cos(a) * (R - rim * 0.4)), Y(Math.sin(a) * (R - rim * 0.4))); x.lineTo(X(Math.cos(a) * (R + rim * 0.4)), Y(Math.sin(a) * (R + rim * 0.4))); x.stroke(); }
    x.strokeStyle = 'rgba(255,255,255,.2)'; x.lineWidth = rim * 0.4 * k; x.beginPath(); x.arc(X(0), Y(0), Rk(R + rim * 0.3), -Math.PI * 0.8, -Math.PI * 0.2); x.stroke(); }); }
{ const bW = ckWheelCanvas; ckWheelCanvas = (spec, type, S) => spec.id === 'bt46b' && spec.m.bespoke === 'bt46b' ? btWheel(S) : bW(spec, type, S); }
{ const bD = ckDashCanvas; ckDashCanvas = (spec, type, dials, W, H) => { const cv = bD(spec, type, dials, W, H); if (spec.id !== 'bt46b' || spec.m.bespoke !== 'bt46b') return cv;
    const x = cv.getContext('2d'), N = 512, k = N / (2 * W), X = v => N / 2 + v * k, Y = v => N * H / W / 2 - v * k;
    /* the red button at the left (ck3), two toggle switches, the warning lights */ x.fillStyle = '#050506'; x.beginPath(); x.arc(X(-0.62), Y(0.16), 0.055 * k, 0, TAU); x.fill(); { const g = x.createRadialGradient(X(-0.635), Y(0.175), 1, X(-0.62), Y(0.16), 0.045 * k); g.addColorStop(0, '#ff6a5a'); g.addColorStop(1, '#a80c0c'); x.fillStyle = g; x.beginPath(); x.arc(X(-0.62), Y(0.16), 0.045 * k, 0, TAU); x.fill(); }
    for (const u of [0.62, 0.74]) { x.fillStyle = '#9da1a7'; x.beginPath(); x.arc(X(u), Y(0.15), 0.025 * k, 0, TAU); x.fill(); x.strokeStyle = '#d8dade'; x.lineWidth = 0.014 * k; x.beginPath(); x.moveTo(X(u), Y(0.15)); x.lineTo(X(u + 0.01), Y(0.22)); x.stroke(); }
    for (const [u, c] of [[0.27, '#ff9a1a'], [-0.27, '#3fd04a']]) { x.fillStyle = '#050506'; x.beginPath(); x.arc(X(u), Y(0.22), 0.03 * k, 0, TAU); x.fill(); x.fillStyle = c; x.beginPath(); x.arc(X(u), Y(0.22), 0.02 * k, 0, TAU); x.fill(); }
    return cv; }; }
function btSurround(x, Wc, Hc, X, Y, x0, x1, yTop) { /* repaint the body-coloured edges dark blue (only where something is drawn), then the white Parmalat script along each side */
  x.save(); x.globalCompositeOperation = 'source-atop'; const g = x.createLinearGradient(0, Y(yTop), 0, Y(0)); g.addColorStop(0, '#24356e'); g.addColorStop(1, '#0d1631'); x.fillStyle = g;
  x.fillRect(X(x0[0]), Y(yTop), X(x0[1]) - X(x0[0]), Y(-0.02) - Y(yTop)); x.fillRect(X(x1[0]), Y(yTop), X(x1[1]) - X(x1[0]), Y(-0.02) - Y(yTop)); x.restore(); }
{ const bL = ckLayerCanvas; ckLayerCanvas = (spec, type, clr) => { const cv = bL(spec, type, clr); if (spec.id !== 'bt46b' || spec.m.bespoke !== 'bt46b') return cv;
    const x = cv.getContext('2d'), Wc = cv.width, Hc = cv.height, X = f => f * Wc, Y = f => (1 - f) * Hc, kc = clr ? 0.7 : 1;
    btSurround(x, Wc, Hc, X, Y, [-0.02, 0.26], [0.74, 1.02], 0.3);
    for (const s of [0, 1]) { x.save(); x.globalCompositeOperation = 'source-atop'; const cx = s ? 0.86 : 0.14, cy = 0.07 * kc; x.translate(X(cx), Y(cy)); x.rotate(s ? 0.36 : -0.36); btParmalat(x, 0, 0, 130 * kc, 38 * kc, '#f4f4f2', null); x.restore(); }
    return cv; }; }
{ const bC = ckCowlCanvas; ckCowlCanvas = (spec, type, clr) => { const cv = bC(spec, type, clr); if (spec.id !== 'bt46b' || spec.m.bespoke !== 'bt46b') return cv;
    const x = cv.getContext('2d'), Wc = cv.width, Hc = cv.height, X = f => f * Wc, Y = f => (1 - f) * Hc, dtop = clr ? 0.16 : 0.22, ct = dtop + (clr ? 0.05 : 0.08);
    /* the scuttle in front of the wheel: dark blue with the Parmalat script, as ck2 / ck3 */ x.save(); x.globalCompositeOperation = 'source-atop'; const g = x.createLinearGradient(0, Y(ct), 0, Y(ct - 0.07)); g.addColorStop(0, '#2a3c78'); g.addColorStop(1, '#0d1631'); x.fillStyle = g; x.fillRect(0, Y(ct + 0.01), Wc, Y(ct - 0.05) - Y(ct + 0.01));
    x.globalAlpha = 0.85; btParmalat(x, X(0.5), Y(ct - 0.022), 120, Math.max(10, (Y(ct - 0.05) - Y(ct)) * 0.9), '#e8e8ec', null); x.restore();
    return cv; }; }
{ const bK = makeClassicCockpit; makeClassicCockpit = (spec) => { const g = bK(spec); if (spec.id !== 'bt46b' || spec.m.bespoke !== 'bt46b' || g.userData._bt) return g; g.userData._bt = 1;
    /* the footwell cowl reaches 4 % past the screen's bottom edge, so the last pixel rows under the wheel never show the road */ const cw = []; g.traverse(o => { if (o.isMesh && o.renderOrder === 30) cw.push(o); });
    cw.forEach((o, i) => { const ct = i ? 0.21 : 0.3, s = 1.06; o.scale.y = s; o.position.y = (2 * ct - 1) * (1 - s); }); /* scaled about the cowl's top edge (Real, then Clear), so only the bottom grows */
    return g; }; }
function matsFor(spec, alpha) { const tr = alpha < 1, key = spec.id + '|' + alpha; if (mats[key]) return mats[key]; const M = spec.m;
  const o = (m) => { if (tr) { m.transparent = true; m.opacity = alpha; m.depthWrite = false; } m.side = THREE.DoubleSide; /* s30q: no see-through faces from the deep seat; s30s: every classic (the onboard view sits inside the body) */ return m; };
  return (mats[key] = { p: o(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: M.rough != null ? M.rough : 0.32, metalness: M.metal || 0.08, envMapIntensity: 1.1 })),
    k: o(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.2 })), m: o(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.9 })),
    g: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.32 * alpha, depthWrite: false }),
    tyre: {}, rim: {} }); }
function wheel(spec, r, w, alpha, Mt) { const M = spec.m, g = new THREE.Group(), spin = new THREE.Group(); g.add(spin);
  const tk = M.tyre || 'slick', tm = Mt.tyre[tk] || (Mt.tyre[tk] = new THREE.MeshStandardMaterial({ map: treadTex(tk), roughness: 0.88, metalness: 0, transparent: alpha < 1, opacity: alpha }));
  const side = Mt.tyre.side || (Mt.tyre.side = new THREE.MeshStandardMaterial({ color: '#19191b', roughness: 0.9, transparent: alpha < 1, opacity: alpha }));
  const rk0 = M.rimK || 0.62, sh = Math.min(w * 0.22, r * 0.12), bulge = M.era < 1965 ? 0.55 : 0.3; /* the tread, then a rounded shoulder and a sidewall that bulges out a little */
  const tg = new THREE.CylinderGeometry(r, r, w - 2 * sh, 36, 1, true); tg.rotateX(Math.PI / 2); const tyre = new THREE.Mesh(tg, tm);
  { const pr = []; for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; pr.push(new THREE.Vector2(r - sh + sh * Math.cos(a), sh * Math.sin(a))); } for (let i = 1; i <= 4; i++) { const t = i / 4, rr = r - sh - (r - sh - r * rk0) * t; pr.push(new THREE.Vector2(rr, sh + sh * bulge * Math.sin(Math.PI * t) * 0.9 - sh * 0.15 * t)); }
    for (const s of [1, -1]) { const lg = new THREE.LatheGeometry(pr, 36); lg.rotateX(Math.PI / 2); if (s < 0) lg.scale(1, 1, -1); lg.translate(0, 0, s * (w / 2 - sh)); const m = new THREE.Mesh(lg, side); spin.add(m); } }
  const sg = new THREE.RingGeometry(r * (M.rimK || 0.62), r, 32); const s1 = new THREE.Mesh(sg, side), s2 = new THREE.Mesh(sg, side); s1.position.z = w / 2; s2.position.z = -w / 2; s2.rotation.y = Math.PI;
  /* round the tyre shoulders a little: a slightly smaller ring just outside each wall */
  const rk = M.rim || ['disc', '#c9ccd0'], rkey = rk.join('|'), rmat = Mt.rim[rkey] || (Mt.rim[rkey] = new THREE.MeshStandardMaterial({ map: rimTex(rk[0], rk[1]), roughness: 0.35, metalness: 0.6, transparent: alpha < 1, opacity: alpha }));
  const rimG = new THREE.CircleGeometry(r * (M.rimK || 0.62), 28); const rim1 = new THREE.Mesh(rimG, rmat), rim2 = new THREE.Mesh(rimG, rmat); rim1.position.z = w / 2 - 0.02; rim2.position.z = -w / 2 + 0.02; rim2.rotation.y = Math.PI;
  spin.add(tyre, rim1, rim2); side.side = THREE.DoubleSide;
  let txt = null; if (M.tyreTxt) { /* s30s: the tyre maker's name on the outer sidewall (a ring textured from one canvas) */ const tk2 = 'tt|' + M.tyreTxt.join('|'), tt = Mt.tyre[tk2] || (Mt.tyre[tk2] = new THREE.MeshBasicMaterial({ map: tyreTxtTex(M.tyreTxt[0], M.tyreTxt[1]), transparent: true, opacity: alpha, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    const rg = new THREE.RingGeometry(r * rk0 + 0.004, r - sh * 0.4, 40, 1); txt = new THREE.Mesh(rg, tt); txt.position.z = w / 2 + sh * 0.22; txt.renderOrder = 1; spin.add(txt); }
  if (rk[0] === 'wire') { /* the knock-off spinner on the outer hub */ const km = Mt.rim.ko || (Mt.rim.ko = new THREE.MeshStandardMaterial({ color: '#d8dadc', roughness: 0.25, metalness: 0.9, transparent: alpha < 1, opacity: alpha }));
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.13, r * 0.16, 0.07, 10).rotateX(Math.PI / 2), km); hub.position.z = w / 2 + 0.02; spin.add(hub);
    for (let i = 0; i < (M.ko || 3); i++) { const e = new THREE.Mesh(new THREE.BoxGeometry(r * 0.5, 0.035, 0.03), km); e.rotation.z = i * TAU / (M.ko || 3); e.position.z = w / 2 + 0.05; spin.add(e); } }
  else if (M.era >= 1960) { const nm = Mt.rim.nut || (Mt.rim.nut = new THREE.MeshStandardMaterial({ color: '#2a2a2c', roughness: 0.4, metalness: 0.7, transparent: alpha < 1, opacity: alpha }));
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.12, r * 0.14, 0.04, 8).rotateX(Math.PI / 2), nm); hub.position.z = w / 2 - 0.005; spin.add(hub); }
  /* the outer wheel is mirrored on the -z side by the caller via scale.z */
  return { g, spin, txt }; }

export function makeClassicCar(spec, opts) { opts = opts || {}; const M = spec.m, alpha = opts.alpha != null ? opts.alpha : 1;
  let gs = geoCache.get(spec.id); if (!gs) { gs = buildBody(spec); geoCache.set(spec.id, gs); }
  const Mt = matsFor(spec, alpha), g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
  for (const k of ['p', 'k', 'm', 'g']) if (gs[k]) { const me = new THREE.Mesh(gs[k], Mt[k]); me.renderOrder = k === 'g' ? 2 : 0; body.add(me); }
  /* driver: helmet (+ goggles / visor), shoulders in the open cars */
  const hel = new THREE.Group(), ck = M.ck, hx = ck[0] - ck[1] * 0.35 + (M.hx || 0), hy = gs.ty + (M.hy != null ? M.hy : 0.1);
  { const hm = new THREE.MeshStandardMaterial({ color: M.hel || '#f2f2f2', roughness: 0.3, metalness: 0.1, transparent: alpha < 1, opacity: alpha }), h = new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 12), hm); h.scale.set(1.05, 1, 0.92); h.position.set(hx, hy, 0); hel.add(h);
    const vm = new THREE.MeshStandardMaterial({ color: M.era < 1970 ? '#5c4a2c' : '#111', roughness: 0.2, metalness: 0.4, transparent: alpha < 1, opacity: alpha }), v = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.17), vm); v.position.set(hx + 0.115, hy + 0.01, 0); hel.add(v);
    if (M.era < 1975) { const sm = new THREE.MeshStandardMaterial({ color: M.suit || '#d9dde2', roughness: 0.8, transparent: alpha < 1, opacity: alpha }), s = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), sm); s.scale.set(0.55, 0.45, 1); s.position.set(hx - 0.03, hy - 0.2, 0); hel.add(s);
      if (M.era < 1960) for (const z of [0.15, -0.15]) { const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.24, 4, 6), sm); a.rotation.z = -1.1; a.position.set(hx + 0.17, hy - 0.16, z); hel.add(a); } }
    if (M.helS) { const sm2 = new THREE.MeshStandardMaterial({ color: M.helS, roughness: 0.3, transparent: alpha < 1, opacity: alpha }), b = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.022, 6, 22), sm2); b.rotation.y = Math.PI / 2; b.rotation.x = Math.PI / 2; b.position.set(hx, hy + 0.025, 0); hel.add(b); } }
  body.add(hel); const sw3 = new THREE.Group(); if (gs.sw) { for (const q of ['p', 'k', 'm']) if (gs.sw[q]) sw3.add(new THREE.Mesh(gs.sw[q], Mt[q])); body.add(sw3); } /* s30v: the Alfa's 3D wheel / the RB9's mirrors are their own group, hidden from the seat in the Real view (the Alfa: never covers the long bonnet; the RB9: the screen layer draws its mirrors) */
  /* numbers / name on canvas planes */
  const decals = [];
  for (const d of (M.nums || [])) { if (spec.num == null || spec.num === '') break; const x = d[0], sz = d[3], face = d[4], st = Object.assign({ bg: '#fff', fg: '#111' }, M.numSt || {}); let y = d[1], z = d[2];
    { const S0 = stAt(M.body, x); if (y === 'top') y = S0[3] + S0[2] * 0.97 + 0.006; else if (y === 'auto') y = S0[3]; if (z === 'auto') z = S0[1] + 0.025; }
    const mat = new THREE.MeshBasicMaterial({ map: numTex(spec.num, st), transparent: true, opacity: alpha, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), mat); if (face === 'top') { pl.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0))); } /* lying on the nose, read from the cockpit (top of the digits forward) */ else if (face === 'front') { pl.rotation.y = Math.PI / 2; } else if (face === 'back') { pl.rotation.y = -Math.PI / 2; } else pl.rotation.y = 0;
    if (face && face.slope) pl.rotation.set(-Math.PI / 2 + face.slope, 0, -Math.PI / 2, 'XYZ');
    pl.position.set(x, y, z); pl.renderOrder = 1; body.add(pl); decals.push(mat);
    if (face === 'side') { const p2 = pl.clone(); p2.position.z = -z; p2.rotation.y = Math.PI; body.add(p2); } }
  if (M.nameAt && spec.drvShort) for (const s of [1, -1]) { const [x, y, z, w] = M.nameAt, mat = new THREE.MeshBasicMaterial({ map: nameTex(spec.drvShort, M.nameFg || '#fff'), transparent: true, opacity: alpha, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 48 / 256), mat); pl.rotation.y = s < 0 ? Math.PI : 0; pl.position.set(x, y, s * z); pl.renderOrder = 1; body.add(pl); decals.push(mat); }
  /* wheels */
  const W = []; const mk = (x, z, r, w, front) => { const q = wheel(spec, r, w, alpha, Mt); q.g.position.set(x, r, z); if (z < 0) { q.spin.scale.z = -1; if (q.txt) q.txt.scale.x = -1; /* s30s: keeps the sidewall word reading the right way */ } body.add(q.g); W.push({ g: q.g, spin: q.spin, front, r }); };
  const tf = M.tf / 2, tr = M.tr / 2;
  for (const s of [1, -1]) { mk(M.wb / 2, s * tf, M.wf[0], M.wf[1], true); if (M.six) mk(M.six[2], s * tf, M.six[0], M.six[1], true); mk(-M.wb / 2, s * tr, M.wr[0], M.wr[1], false); }
  /* the fan (BT46B) */
  let fan = null; if (M.fan) { const f = M.fan, fg = new THREE.Group(), fm = new THREE.MeshStandardMaterial({ color: M.fanCol || '#8a8d93', roughness: 0.35, metalness: 0.7, transparent: alpha < 1, opacity: alpha });
    for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.02, f[2] * 0.88, 0.1), fm); b.position.y = f[2] * 0.46; const h = new THREE.Group(); h.rotation.x = i * TAU / 9; b.rotation.y = 0.6; h.add(b); fg.add(h); }
    { const bd = new THREE.Mesh(new THREE.CircleGeometry(f[2] * 0.98, 28), new THREE.MeshStandardMaterial({ color: '#0d0d0e', roughness: 0.8, transparent: alpha < 1, opacity: alpha })); bd.rotation.y = -Math.PI / 2; bd.position.x = 0.05; fg.add(bd); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 12), fm); hub.rotation.z = Math.PI / 2; fg.add(hub); fg.position.set(f[0], f[1], 0); body.add(fg); fan = fg; }
  for (const gr of (M.grilles || [])) { const [x, y, z, w, h, kind] = gr, mat = new THREE.MeshBasicMaterial({ map: grilleTex(kind || 'alfa'), transparent: true, opacity: alpha, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); pl.rotation.y = Math.PI / 2; pl.position.set(x, y, z); pl.renderOrder = 1; body.add(pl); decals.push(mat); }
  for (const pa of (M.patches || [])) { const [x, y, z, w, h, kind, rz] = pa; /* s30q: plain colour shapes (no words) on the body sides, both sides */
    const mat = new THREE.MeshBasicMaterial({ map: patchTex(kind), transparent: true, opacity: alpha, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    if (rz === 'top') { const S0 = stAt(M.body, x), S1 = stAt(M.body, x + 0.05), sl = Math.atan2((S1[3] + S1[2]) - (S0[3] + S0[2]), 0.05), pl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      pl.rotation.set(-Math.PI / 2, sl, Math.PI / 2, 'XZY'); pl.rotation.set(0, 0, 0); pl.rotateZ(sl); pl.rotateX(-Math.PI / 2); pl.rotateZ(Math.PI / 2); pl.position.set(x, S0[3] + S0[2] * 0.985 + 0.006 + (y || 0), 0); pl.renderOrder = 1; body.add(pl); decals.push(mat); continue; }
    for (const s of [1, -1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); pl.rotation.set(0, s < 0 ? Math.PI : 0, s * (rz || 0)); pl.position.set(x, y, s * z); pl.renderOrder = 1; body.add(pl); } decals.push(mat); }
  if (M.spons) { /* s30q: sponsor decals [cell, on ('body' | 'pod' | 'ab' | a z), x, y, w, h, face ('side' | 'top' | 'back' | 'front'), rz] from the car's atlas */
    const mat = new THREE.MeshBasicMaterial({ map: sponTex(spec.id), transparent: true, opacity: alpha, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); decals.push(mat);
    const SG = []; /* every decal of the car in one mesh (one draw call) */
    for (const d of M.spons) { if (!SPON_TOBACCO && (SPON[spec.id] || [])[d[0]] && /^(Marlboro|mild seven|swirl)/.test(SPON[spec.id][d[0]][0])) continue; const [cell, on, x, y, w, h, face, rz] = d, wrap = M.sponWrap && face === 'side' && typeof on === 'string', g = new THREE.PlaneGeometry(w, h, wrap ? 16 : 1, wrap ? 4 : 1), uv = g.attributes.uv, cu = cell % 4, cr = Math.floor(cell / 4);
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (cu + uv.getX(i)) / 4, 1 - (cr + 1 - uv.getY(i)) / 4);
      const put = (s) => { const pl = new THREE.Object3D();
        if (face === 'top') { pl.rotation.set(-Math.PI / 2, 0, (rz || 0)); pl.position.set(x, y, typeof on === 'number' ? s * on : 0); }
        else if (face === 'back' || face === 'front') { pl.rotation.y = face === 'back' ? -Math.PI / 2 : Math.PI / 2; pl.position.set(x, y, typeof on === 'number' ? s * on : 0); }
        else { const z = typeof on === 'number' ? on : on === 'pod' ? loftZ(M.pods.st, x, y, M.pods.z) : on === 'ab' ? loftZ(M.ab, x, y) : loftZ(M.body, x, y); pl.rotation.set(0, s < 0 ? Math.PI : 0, s * (rz || 0)); pl.position.set(x, y, s * (z + 0.006)); }
        if (d[8]) pl.rotateOnWorldAxis(new THREE.Vector3(0, 0, 1), d[8]); /* s30s: a pitch so a decal lies on a sloped wing or nose */
        pl.updateMatrix(); const q = g.clone(); q.applyMatrix4(pl.matrix);
        if (wrap) { /* s30s: the decal bent onto the skin (each vertex on the loft's surface), so a long logo on a curved pod is never half inside it */ const st0 = on === 'pod' ? M.pods.st : on === 'ab' ? M.ab : M.body, st = st0[0][0] > st0[st0.length - 1][0] ? st0.slice().reverse() : st0 /* stAt reads stations front-last */, zc = on === 'pod' ? M.pods.z : 0, P = q.attributes.position;
          for (let i = 0; i < P.count; i++) P.setZ(i, s * (loftZ(st, P.getX(i), P.getY(i), zc) + 0.006)); }
        SG.push(q); };
      if (face === 'top' && !(typeof on === 'number' && on)) put(1); else if ((face === 'back' || face === 'front') && !(typeof on === 'number' && on)) put(1); else { put(1); put(-1); } } 
    { let n = 0; for (const q of SG) n += q.attributes.position.count; const P = new Float32Array(n * 3), U = new Float32Array(n * 2), I = []; let o = 0;
      for (const q of SG) { P.set(q.attributes.position.array, o * 3); U.set(q.attributes.uv.array, o * 2); for (const v of q.index.array) I.push(v + o); o += q.attributes.position.count; q.dispose(); }
      const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(P, 3)); mg.setAttribute('uv', new THREE.BufferAttribute(U, 2)); mg.setIndex(I); const me = new THREE.Mesh(mg, mat); me.renderOrder = 1; body.add(me); } }
  const brake = new THREE.Object3D(); brake.position.set(-M.L / 2 + 0.05, 0.35, 0); body.add(brake);
  const dummy = () => new THREE.Object3D();
  g.userData = { classic: spec.id, ownWheels: true, brake, helmet: hel, helmetMid: hel, halo: dummy(), pillar: dummy(), lod: null, compound: '#ff0000', ckX: hx + 0.08 + (M.eyeX || 0), ckY: gs.ty + (M.eyeY != null ? M.eyeY : M.era < 1970 ? 0.32 : 0.36), ckHz: M.ckHz, ckYr: M.eyeYr, sw3, sw3c: spec.id === 'alfa158' /* s30v: the Alfa's wheel shows in the Clear view; the RB9's mirrors never do from the seat */ /* s30v: a per-car Real-view horizon and eye lift (only the Alfa 158 sets them) */, decals,
    pose(spin, steer) { for (const w of W) { w.spin.rotation.z = spin * (0.35 / w.r); w.g.rotation.y = w.front ? -steer * 0.38 : 0; } },
    tick(c, dt) { const sp = (c && c.speed) || 0; for (const w of W) { w.spin.rotation.z = (w.spin.rotation.z - sp * dt / w.r) % TAU; w.g.rotation.y = w.front ? -((c && c.steer) || 0) * 0.38 : 0; }
      if (fan) fan.rotation.x += dt * (20 + 6 * Math.max(0, (c && c.throttle) || 0) * 10); },
    free() { for (const m of decals) m.dispose(); } };
  return g; }
export function triangles(spec) { const gs = geoCache.get(spec.id); if (!gs) return null; let n = 0; for (const k of ['p', 'k', 'm', 'g']) if (gs[k]) n += gs[k].attributes.position.count / 3; return n; }

/* s30p (the player on s30o: "there's no cockpit view no steering wheel no nothing"; before: "if it doesn't have a halo don't put one, if it doesn't have a glass or anything
   leave it like irl ... the steering wheel should be like it was irl for that car"): each classic car's own cockpit, seen from the seat. It rides the camera like the 2026
   cockpit (view3d), drawn over the car's own 3D nose and front wheels, which the eye sees for real. No halo on any of them (the halo came in 2018).
   Wheel by era: big thin wooden rim on alloy spokes (1950s), small leather rim on drilled spokes (60s-70s), small suede rim (80s turbo cars), small wheel with a few
   buttons (FW14B, B194), rectangular carbon wheel with buttons, display and shift lights (MP4/13 onwards). Instruments: the big rev counter in the middle with the
   small gauges beside it on the old cars (white faces in the 50s, black from the 60s), a small digital panel on the 90s cars, the display on the wheel after that.
   Windscreens as the real car: wrap-around in the 50s, a small low screen in the 60s, a little deflector in the 70s, a small lip in the 80s, none after.
   Cockpit sides low in the 50s-60s (the driver sat high, elbows out), higher by era, high padded sides from 1996. Mirrors where the real car had them, in the livery.
   Layout in screen fractions, so the road above stays clear (Real and Clear as for the 2026 car; Clear = smaller wheel, lower, thinner frame). */
/* s30u (the player: "make a little further away from the wheel"): the Real-view wheel of these three sits a little further off (smaller, a touch lower, the dash a touch smaller) */
const CK_FARBACK = { tyrrellp34: [0.03, 0.82, 0.92], bt46b: [0.03, 0.82, 0.92], alfa158: [0.06, 0.82, 0.92, 0.035] }; /* s30v: the Alfa's wheel 0.06 and dash/cowl 0.035 lower so the long bonnet shows over them */ /* [wheel top drop, wheel scale, dash scale] */
const CK_TYPE = { alfa158: 'wood', ferrari500: 'wood', w196: 'wood', maserati250f: 'wood', coopert51: 'wood', ferrari156: 'leather', lotus25: 'leather', lotus49: 'leather',
  lotus72: 'leather', m23: 'leather', ferrari312t: 'leather', tyrrellp34: 'leather', lotus79: 'leather', bt46b: 'leather', mp42: 'suede', fw11: 'suede', mp44: 'suede', ferrari641: 'suede',
  fw14b: 'btn', b194: 'btn', mp413: 'carbon', f2002: 'carbon', f2004: 'carbon', r25: 'carbon', bgp001: 'carbon', rb9: 'carbon' };
/* screen mirrors on the 50s-60s cars that carried them (small round ones on the screen frame); the 70s+ cars carry theirs on the body (spec.m.mirrors) */
const CK_SMIR = { maserati250f: 1, coopert51: 1, ferrari156: 1, lotus25: 1, lotus49: 1, w196: 1 };
function ckCols(spec) { const P = spec.m.paint || [[spec.c1]]; let top = P[0][0];
  for (let i = 1; i < P.length; i++) { const r = P[i][1]; if (r && r.ny && r.ny[0] >= 0.2 && !r.x && !r.az && !r.sl && (r.p === 'body' || (Array.isArray(r.p) && r.p.indexOf('body') >= 0))) { top = P[i][0]; break; } }
  return { body: top, base: P[0][0], c1: spec.c1, c2: spec.c2 }; }
function shade(hex, k) { const c = new THREE.Color(hex); if (k >= 0) c.lerp(new THREE.Color(1, 1, 1), k); else c.multiplyScalar(1 + k); return '#' + c.getHexString(); }
function ckTex(cv) { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
/* the wheel face, drawn on a canvas in "half screen height" units: S = half the canvas width */
function ckWheelCanvas(spec, type, S) { const N = 512, k = N / (2 * S), X = v => N / 2 + v * k, Y = v => N / 2 - v * k, era = spec.era;
  return canvas(N, N, (x) => { x.clearRect(0, 0, N, N); x.lineCap = 'round'; if (spec.id === 'tyrrellp34') { p34Wheel(x, X, Y, S, k, N); return; } /* s30t */
    if (spec.id === 'rb9') { /* s30t: the 2013 RB9 wheel from the player's close-up (ref ck1): carbon body with two high shoulders and thumb drums at the top corners, thick black grips,
        open windows between the grips and the centre panel, five big rotaries with coloured rings (TYRE blue, KERS cyan, CLUTCH yellow, MIX white, FWEN pink),
        and the coloured buttons down each arm (N, -10, radio, X, WARM, DRINK; +1, FAIL, OK, OIL, REV); a small display over the panel (the live LCD mesh sits on it) */
      const P = (u, v) => [X(u * S), Y(v * S)], Rk = (r) => r * S * k;
      const outer = () => { x.beginPath(); x.moveTo(...P(-0.34, 0.24)); x.lineTo(...P(0.34, 0.24)); x.bezierCurveTo(...P(0.5, 0.25), ...P(0.62, 0.44), ...P(0.74, 0.5)); x.lineTo(...P(0.92, 0.52)); x.bezierCurveTo(...P(1.0, 0.5), ...P(1.02, 0.4), ...P(1.0, 0.3));
        x.bezierCurveTo(...P(1.04, 0.0), ...P(1.03, -0.36), ...P(0.97, -0.62)); x.lineTo(...P(0.8, -0.64)); x.quadraticCurveTo(...P(0.6, -0.56), ...P(0.42, -0.6)); x.quadraticCurveTo(...P(0, -0.66), ...P(-0.42, -0.6)); x.quadraticCurveTo(...P(-0.6, -0.56), ...P(-0.8, -0.64)); x.lineTo(...P(-0.97, -0.62));
        x.bezierCurveTo(...P(-1.03, -0.36), ...P(-1.04, 0.0), ...P(-1.0, 0.3)); x.bezierCurveTo(...P(-1.02, 0.4), ...P(-1.0, 0.5), ...P(-0.92, 0.52)); x.lineTo(...P(-0.74, 0.5)); x.bezierCurveTo(...P(-0.62, 0.44), ...P(-0.5, 0.25), ...P(-0.34, 0.24)); x.closePath(); };
      const holes = () => { for (const s of [1, -1]) { x.moveTo(...P(s * 0.66, 0.26)); x.quadraticCurveTo(...P(s * 0.78, 0.26), ...P(s * 0.8, 0.12)); x.lineTo(...P(s * 0.8, -0.38)); x.quadraticCurveTo(...P(s * 0.79, -0.5), ...P(s * 0.7, -0.5)); x.quadraticCurveTo(...P(s * 0.62, -0.46), ...P(s * 0.62, -0.3)); x.lineTo(...P(s * 0.62, 0.12)); x.quadraticCurveTo(...P(s * 0.6, 0.24), ...P(s * 0.66, 0.26)); x.closePath(); } };
      /* paddles behind, seen through the windows */ for (const s of [1, -1]) { x.fillStyle = '#4c5057'; x.beginPath(); x.moveTo(...P(s * 0.62, 0.06)); x.lineTo(...P(s * 0.84, 0.02)); x.lineTo(...P(s * 0.84, -0.2)); x.lineTo(...P(s * 0.62, -0.16)); x.closePath(); x.fill(); }
      x.save(); outer(); holes(); x.clip('evenodd');
      const bg = x.createLinearGradient(0, Y(0.52 * S), 0, Y(-0.66 * S)); bg.addColorStop(0, '#2a2b30'); bg.addColorStop(1, '#0c0c0e'); x.fillStyle = bg; x.fillRect(0, 0, N, N);
      for (let yy = 0; yy < N; yy += 6) for (let xx = 0; xx < N; xx += 6) { const t = ((xx / 6 + yy / 6) % 4) < 2; x.fillStyle = t ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.2)'; x.fillRect(xx, yy, 6, t ? 3 : 6); } /* carbon twill */
      /* the centre panel edge and the arms' raised rims */ x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = Rk(0.02); x.beginPath(); x.moveTo(...P(-0.42, 0.2)); x.lineTo(...P(-0.42, -0.58)); x.moveTo(...P(0.42, 0.2)); x.lineTo(...P(0.42, -0.58)); x.stroke();
      /* the grips: thick black rubber with a ridge, from the shoulders down */ for (const s of [1, -1]) { const gg = x.createLinearGradient(X(s * 0.8 * S), 0, X(s * 1.04 * S), 0); gg.addColorStop(0, '#08080a'); gg.addColorStop(0.45, '#303136'); gg.addColorStop(1, '#060607');
        x.fillStyle = gg; x.beginPath(); x.moveTo(...P(s * 0.8, 0.3)); x.quadraticCurveTo(...P(s * 1.06, 0.26), ...P(s * 1.04, -0.12)); x.quadraticCurveTo(...P(s * 1.03, -0.64), ...P(s * 0.8, -0.64)); x.closePath(); x.fill();
        for (let i = 0; i < 9; i++) { x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(...P(s > 0 ? 0.82 : -1.02, 0.2 - i * 0.09), Rk(0.2), Rk(0.012)); } }
      /* the thumb drums at the top corners (white digits on black) */ for (const s of [1, -1]) { x.fillStyle = '#0a0a0b'; x.fillRect(...P(s > 0 ? 0.86 : -0.96, 0.5), Rk(0.1), Rk(0.2)); x.fillStyle = '#e8e8e8'; x.font = 'bold ' + Math.max(8, Math.round(Rk(0.055))) + 'px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
        for (let i = 0; i < 3; i++) x.fillText(String(s > 0 ? 6 + i : 4 + i), ...P(s * 0.91, 0.46 - i * 0.06)); }
      /* the small display at the top of the panel */ x.fillStyle = '#3a3d44'; x.fillRect(...P(-0.2, 0.235), Rk(0.4), Rk(0.15)); x.fillStyle = '#05080c'; x.fillRect(...P(-0.17, 0.205), Rk(0.34), Rk(0.1));
      x.textAlign = 'center'; x.textBaseline = 'middle';
      const btn = (u, v, col, t, r, tc) => { r = r || 0.058; x.fillStyle = '#8f9298'; x.beginPath(); x.arc(...P(u, v), Rk(r), 0, TAU); x.fill(); const g2 = x.createRadialGradient(...P(u - 0.014, v + 0.014), 1, ...P(u, v), Rk(r * 0.85)); g2.addColorStop(0, shade(col, 0.4)); g2.addColorStop(1, shade(col, -0.25));
        x.fillStyle = g2; x.beginPath(); x.arc(...P(u, v), Rk(r * 0.8), 0, TAU); x.fill(); if (t) { x.fillStyle = tc || '#111'; x.font = 'bold ' + Math.max(7, Math.round(Rk(t.length > 3 ? 0.032 : 0.042))) + 'px Arial'; x.fillText(t, ...P(u, v)); } };
      btn(-0.7, 0.42, '#1fb35a', 'N', 0.06, '#fff'); btn(-0.58, 0.33, '#f2f2f2', '-10'); btn(-0.52, 0.19, '#d42020', 'R', 0.06, '#fff'); btn(-0.5, 0.05, '#8fd0f0', 'X'); btn(-0.5, -0.09, '#f2c400', 'WARM'); btn(-0.5, -0.23, '#f2f2f2', 'DRINK');
      btn(0.7, 0.42, '#d42020', 'AT', 0.06, '#fff'); btn(0.58, 0.33, '#f2f2f2', '+1'); btn(0.52, 0.19, '#f07a1a', 'FAIL'); btn(0.5, 0.05, '#f2f2f2', 'OK'); btn(0.5, -0.09, '#f2c400', 'OIL'); btn(0.5, -0.23, '#b8b0f0', 'REV');
      /* the five rotaries: a coloured ring, the tick ring with its coloured steps, the black knob with its name */
      const rot = (u, v, r, col, nm, steps) => { x.fillStyle = '#16171a'; x.beginPath(); x.arc(...P(u, v), Rk(r * 1.32), 0, TAU); x.fill();
        const n = steps.length; for (let i = 0; i < n; i++) { const a0 = Math.PI * 1.25 - i * (Math.PI * 1.5) / n, a1 = a0 - (Math.PI * 1.5) / n + 0.05; x.strokeStyle = steps[i]; x.lineWidth = Rk(r * 0.16); x.beginPath(); x.arc(...P(u, v), Rk(r * 1.18), -a0, -a1); x.stroke(); }
        x.fillStyle = col; x.beginPath(); x.arc(...P(u, v), Rk(r), 0, TAU); x.fill(); x.fillStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.arc(...P(u - r * 0.25, v + r * 0.25), Rk(r * 0.35), 0, TAU); x.fill();
        const kg = x.createRadialGradient(...P(u - r * 0.15, v + r * 0.15), 1, ...P(u, v), Rk(r * 0.66)); kg.addColorStop(0, '#3a3b40'); kg.addColorStop(1, '#050506'); x.fillStyle = kg; x.beginPath(); x.arc(...P(u, v), Rk(r * 0.64), 0, TAU); x.fill();
        x.fillStyle = '#eee'; x.font = 'bold ' + Math.max(7, Math.round(Rk(r * 0.3))) + 'px Arial'; x.fillText(nm, ...P(u, v)); };
      const RB = ['#d42020', '#f07a1a', '#f2c400', '#1fb35a', '#2a86de', '#e8e8e8'];
      rot(-0.21, -0.06, 0.1, '#2a6ad8', 'TYRE', RB.concat(RB)); rot(0.21, -0.06, 0.1, '#5ec8ec', 'KERS', ['#f2c400', '#e8e8e8', '#1fb35a', '#1fb35a', '#5ec8ec', '#5ec8ec', '#2a86de', '#1fb35a']);
      rot(0, -0.21, 0.085, '#f2c400', 'CLUTCH', ['#f2c400', '#f2c400', '#f2c400', '#e8e8e8']); rot(-0.21, -0.41, 0.095, '#c9ccd2', 'MIX', ['#e8e8e8', '#e8e8e8', '#e8e8e8', '#e8e8e8', '#d42020', '#e8e8e8']); rot(0.21, -0.41, 0.095, '#e2338a', 'FWEN', ['#e8e8e8', '#e8e8e8', '#d42020', '#e2338a', '#e8e8e8', '#e8e8e8', '#1fb35a']);
      x.restore(); x.strokeStyle = 'rgba(255,255,255,.2)'; x.lineWidth = 2; outer(); x.stroke();
      return; }
    if (spec.id === 'alfa158') { /* s30r: the Alfetta wheel from the player's cockpit photos: a thick varnished wood rim with finger grips, THREE flat polished alloy
        spokes (10, 2 and 6 o'clock) drilled with rows of holes, and a polished alloy centre boss with its nut */
      const R = S * 0.9, rim = S * 0.06, Rk = r => r * k;
      for (const a of [Math.PI * 5 / 6, Math.PI / 6, Math.PI * 1.5]) { const ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, w0 = S * 0.075, w1 = S * 0.05, r0 = S * 0.1, r1 = R - rim * 0.6;
        const pt = (r, w) => [X(ca * r + nx * w), Y(sa * r + ny * w)];
        const g = x.createLinearGradient(...pt(r0, w0), ...pt(r0, -w0)); g.addColorStop(0, '#eef0f2'); g.addColorStop(0.5, '#b4b8be'); g.addColorStop(1, '#8a8e94'); x.fillStyle = g;
        x.beginPath(); x.moveTo(...pt(r0, w0)); x.lineTo(...pt(r1, w1)); x.lineTo(...pt(r1, -w1)); x.lineTo(...pt(r0, -w0)); x.closePath(); x.fill(); x.strokeStyle = 'rgba(40,40,44,.6)'; x.lineWidth = 1.5; x.stroke();
        for (let i = 0; i < 5; i++) { const t = r0 + S * 0.1 + (r1 - r0 - S * 0.16) * i / 4, hr = (S * (0.03 - i * 0.003)) * k; x.fillStyle = '#1a1a1c'; x.beginPath(); x.arc(X(ca * t), Y(sa * t), hr, 0, TAU); x.fill(); x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 1; x.beginPath(); x.arc(X(ca * t), Y(sa * t), hr, Math.PI * 0.9, Math.PI * 1.7); x.stroke(); } }
      /* the boss: polished alloy, a hex nut and the little badge */ { const g = x.createRadialGradient(X(-S * 0.04), Y(S * 0.04), 2, X(0), Y(0), Rk(S * 0.16)); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#c2c6cb'); g.addColorStop(1, '#7c8086'); x.fillStyle = g; x.beginPath(); x.arc(X(0), Y(0), Rk(S * 0.16), 0, TAU); x.fill(); }
      x.fillStyle = '#9da1a7'; x.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; const px = X(Math.cos(a) * S * 0.085), py = Y(Math.sin(a) * S * 0.085); if (i) x.lineTo(px, py); else x.moveTo(px, py); } x.closePath(); x.fill(); x.strokeStyle = '#55585e'; x.lineWidth = 2; x.stroke();
      x.fillStyle = '#f2f2f0'; x.beginPath(); x.arc(X(0), Y(0), Rk(S * 0.05), 0, TAU); x.fill(); x.fillStyle = '#b5121b'; x.beginPath(); x.arc(X(0), Y(0), Rk(S * 0.035), Math.PI / 2, Math.PI * 1.5); x.fill(); x.fillStyle = '#1f8a3c'; x.beginPath(); x.arc(X(0), Y(0), Rk(S * 0.035), -Math.PI / 2, Math.PI / 2); x.fill();
      /* the wood rim: varnished, with grain, a light top edge and finger grips on the inside */
      { const g = x.createRadialGradient(X(0), Y(0), Rk(R - rim), X(0), Y(0), Rk(R + rim)); g.addColorStop(0, '#5a3214'); g.addColorStop(0.45, '#9a5c28'); g.addColorStop(0.7, '#b06c32'); g.addColorStop(1, '#4e2a10'); x.strokeStyle = g; x.lineWidth = rim * 2 * k; x.beginPath(); x.arc(X(0), Y(0), Rk(R), 0, TAU); x.stroke(); }
      x.lineWidth = 1.4; for (let i = 0; i < 140; i++) { const a = Math.random() * TAU, rr = R + (Math.random() * 2 - 1) * rim * 0.8; x.strokeStyle = Math.random() < 0.5 ? 'rgba(50,24,6,.55)' : 'rgba(220,160,100,.25)'; x.beginPath(); x.arc(X(0), Y(0), Rk(rr), a, a + 0.15 + Math.random() * 0.35); x.stroke(); }
      x.fillStyle = 'rgba(40,18,4,.6)'; for (let i = 0; i < 44; i++) { const a = i * TAU / 44; x.beginPath(); x.arc(X(Math.cos(a) * (R - rim * 0.95)), Y(Math.sin(a) * (R - rim * 0.95)), Rk(rim * 0.28), 0, TAU); x.fill(); }
      x.strokeStyle = 'rgba(255,225,180,.4)'; x.lineWidth = rim * 0.45 * k; x.beginPath(); x.arc(X(0), Y(0), Rk(R + rim * 0.4), Math.PI * 0.15, Math.PI * 0.85); x.stroke();
      return; }
    if (spec.id === 'mp44') { /* s30q: the MP4/4 wheel from the player's cockpit photo (ref_mp44_moshe_wheel): a THICK round black suede rim (about 1/7 of the diameter),
        3 flat black spokes (left, right, bottom) in an open T/Y with tan suede strips, a black centre plate with the small gold crown logo, a green RADIO and a red BOOST button
        and silver bolts; the 3 openings between the spokes are left empty (transparent) so the dash shows through */
      const R = S * 0.83, rim = S * 0.14, P = (u, v) => [X(u * S), Y(v * S)], Rk = r => r * S * k;
      const suede = (path, base) => { x.fillStyle = base; path(); x.fill(); x.save(); path(); x.clip(); for (let i = 0; i < 900; i++) { x.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.25)'; x.fillRect(Math.random() * N, Math.random() * N, 2, 2); } x.restore(); };
      /* spokes: flat black bars, flaring into the centre plate */ const spoke = () => { x.beginPath();
        x.moveTo(...P(-0.76, 0.02)); x.lineTo(...P(-0.3, 0.1)); x.lineTo(...P(0.3, 0.1)); x.lineTo(...P(0.76, 0.02)); x.lineTo(...P(0.76, -0.16)); x.lineTo(...P(0.32, -0.14));
        x.quadraticCurveTo(...P(0.14, -0.2), ...P(0.09, -0.36)); x.lineTo(...P(0.07, -0.74)); x.lineTo(...P(-0.07, -0.74)); x.lineTo(...P(-0.09, -0.36)); x.quadraticCurveTo(...P(-0.14, -0.2), ...P(-0.32, -0.14)); x.lineTo(...P(-0.76, -0.16)); x.closePath(); };
      x.fillStyle = '#0d0d0f'; spoke(); x.fill(); x.strokeStyle = 'rgba(255,255,255,.14)'; x.lineWidth = 2; spoke(); x.stroke();
      /* tan suede strips on the left and right spokes, a brown patch on the bottom spoke */ for (const s of [1, -1]) suede(() => { x.beginPath(); x.moveTo(...P(s * 0.34, 0.07)); x.lineTo(...P(s * 0.74, 0.0)); x.lineTo(...P(s * 0.74, -0.13)); x.lineTo(...P(s * 0.34, -0.11)); x.closePath(); }, '#5a3d27');
      suede(() => { x.beginPath(); x.moveTo(...P(-0.065, -0.5)); x.lineTo(...P(0.065, -0.5)); x.lineTo(...P(0.06, -0.72)); x.lineTo(...P(-0.06, -0.72)); x.closePath(); }, '#4f3522');
      /* the centre plate */ const plate = () => { x.beginPath(); x.moveTo(...P(-0.3, 0.12)); x.lineTo(...P(0.3, 0.12)); x.lineTo(...P(0.28, -0.12)); x.quadraticCurveTo(...P(0.12, -0.18), ...P(0.08, -0.32)); x.lineTo(...P(-0.08, -0.32)); x.quadraticCurveTo(...P(-0.12, -0.18), ...P(-0.28, -0.12)); x.closePath(); };
      { const pg = x.createLinearGradient(0, Y(0.12 * S), 0, Y(-0.32 * S)); pg.addColorStop(0, '#2b2c30'); pg.addColorStop(1, '#0e0e10'); x.fillStyle = pg; plate(); x.fill(); x.strokeStyle = 'rgba(255,255,255,.22)'; x.lineWidth = 2; plate(); x.stroke(); }
      /* the gold crown and its word */ x.fillStyle = '#d8b04a'; x.beginPath(); x.moveTo(...P(-0.08, 0.02)); x.lineTo(...P(-0.09, 0.09)); x.lineTo(...P(-0.045, 0.055)); x.lineTo(...P(0, 0.1)); x.lineTo(...P(0.045, 0.055)); x.lineTo(...P(0.09, 0.09)); x.lineTo(...P(0.08, 0.02)); x.closePath(); x.fill();
      x.fillStyle = '#d8b04a'; x.font = 'bold ' + Math.max(9, Math.round(Rk(0.045))) + 'px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('personal', ...P(0, -0.02));
      const btn = (u, v, col, t) => { x.fillStyle = '#9a9ca2'; x.beginPath(); x.arc(...P(u, v), Rk(0.042), 0, TAU); x.fill(); const g2 = x.createRadialGradient(...P(u - 0.012, v + 0.012), 1, ...P(u, v), Rk(0.032)); g2.addColorStop(0, shade(col, 0.45)); g2.addColorStop(1, shade(col, -0.3)); x.fillStyle = g2; x.beginPath(); x.arc(...P(u, v), Rk(0.032), 0, TAU); x.fill();
        x.fillStyle = '#e6e6e6'; x.font = 'bold ' + Math.max(8, Math.round(Rk(0.028))) + 'px Arial'; x.fillText(t, ...P(u, v - 0.07)); };
      btn(-0.21, -0.03, '#1fb35a', 'RADIO'); btn(0.21, -0.03, '#d42020', 'BOOST');
      /* silver bolts */ for (const [u, v] of [[-0.1, -0.06], [0.1, -0.06], [0, -0.22], [-0.25, 0.08], [0.25, 0.08]]) { x.fillStyle = '#c9ccd2'; x.beginPath(); x.arc(...P(u, v), Rk(0.02), 0, TAU); x.fill(); x.fillStyle = '#55585e'; x.beginPath(); x.arc(...P(u, v), Rk(0.008), 0, TAU); x.fill(); }
      /* the rim: thick matte black suede, fuzzy grain, a soft top light and a dark inner edge */ x.strokeStyle = '#141416'; x.lineWidth = rim * 2 * k; x.beginPath(); x.arc(X(0), Y(0), R * k, 0, TAU); x.stroke();
      for (let i = 0; i < 6000; i++) { const a = Math.random() * TAU, rr = R + (Math.random() * 2 - 1) * rim * 0.97; x.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.4)'; x.fillRect(X(Math.cos(a) * rr), Y(Math.sin(a) * rr), 2, 2); }
      { const rg = x.createRadialGradient(X(0), Y(0), (R - rim) * k, X(0), Y(0), (R + rim) * k); rg.addColorStop(0, 'rgba(0,0,0,.55)'); rg.addColorStop(0.3, 'rgba(0,0,0,0)'); rg.addColorStop(0.6, 'rgba(255,255,255,.07)'); rg.addColorStop(1, 'rgba(0,0,0,.6)'); x.strokeStyle = rg; x.lineWidth = rim * 2 * k; x.beginPath(); x.arc(X(0), Y(0), R * k, 0, TAU); x.stroke(); }
      x.strokeStyle = 'rgba(255,255,255,.1)'; x.lineWidth = rim * 0.6 * k; x.beginPath(); x.arc(X(0), Y(0), (R + rim * 0.2) * k, Math.PI * 1.15, Math.PI * 1.85); x.stroke();
      return; }
    if (spec.id === 'r25') { /* s30r: the 2005 Renault wheel from the Spa onboard photo: a squared carbon body with a flat top, two thick black rubber grips,
        a dark LCD top centre with a row of shift LEDs above it, coloured round buttons left and right, two rotary selectors low down and the paddles behind */
      const P = (u, v) => [X(u * S), Y(v * S)], Rk = (r) => r * S * k;
      const outer = () => { x.beginPath(); x.moveTo(...P(-0.58, 0.54)); x.lineTo(...P(0.58, 0.54)); x.bezierCurveTo(...P(0.82, 0.54), ...P(0.98, 0.42), ...P(0.98, 0.14)); x.lineTo(...P(0.98, -0.32));
        x.bezierCurveTo(...P(0.98, -0.6), ...P(0.8, -0.68), ...P(0.56, -0.66)); x.quadraticCurveTo(...P(0, -0.56), ...P(-0.56, -0.66)); x.bezierCurveTo(...P(-0.8, -0.68), ...P(-0.98, -0.6), ...P(-0.98, -0.32));
        x.lineTo(...P(-0.98, 0.14)); x.bezierCurveTo(...P(-0.98, 0.42), ...P(-0.82, 0.54), ...P(-0.58, 0.54)); x.closePath(); };
      const holes = () => { for (const s of [1, -1]) { x.moveTo(...P(s * 0.6, 0.32)); x.quadraticCurveTo(...P(s * 0.74, 0.32), ...P(s * 0.74, 0.18)); x.lineTo(...P(s * 0.74, -0.34)); x.quadraticCurveTo(...P(s * 0.74, -0.46), ...P(s * 0.62, -0.46)); x.lineTo(...P(s * 0.58, -0.46)); x.lineTo(...P(s * 0.58, 0.32)); x.closePath(); } };
      /* paddles behind, seen through the windows */ for (const s of [1, -1]) { x.fillStyle = '#5d6168'; x.beginPath(); x.moveTo(...P(s * 0.56, 0.0)); x.lineTo(...P(s * 0.8, -0.03)); x.lineTo(...P(s * 0.8, -0.24)); x.lineTo(...P(s * 0.56, -0.2)); x.closePath(); x.fill(); }
      x.save(); outer(); holes(); x.clip('evenodd');
      const bg = x.createLinearGradient(0, Y(0.54 * S), 0, Y(-0.66 * S)); bg.addColorStop(0, '#26272c'); bg.addColorStop(1, '#0b0b0d'); x.fillStyle = bg; x.fillRect(0, 0, N, N);
      for (let yy = 0; yy < N; yy += 6) for (let xx = 0; xx < N; xx += 6) { const t = ((xx / 6 + yy / 6) % 4) < 2; x.fillStyle = t ? 'rgba(255,255,255,.055)' : 'rgba(0,0,0,.2)'; x.fillRect(xx, yy, 6, t ? 3 : 6); } /* carbon twill */
      /* the grips: thick black rubber, outer bulge, lit along the middle */ for (const s of [1, -1]) { const gg = x.createLinearGradient(X(s * 0.74 * S), 0, X(s * 0.98 * S), 0); gg.addColorStop(0, '#0a0a0b'); gg.addColorStop(0.5, '#34353a'); gg.addColorStop(1, '#070708');
        x.fillStyle = gg; x.beginPath(); x.moveTo(...P(s * 0.74, 0.42)); x.quadraticCurveTo(...P(s * 1.02, 0.36), ...P(s * 1.0, -0.1)); x.quadraticCurveTo(...P(s * 1.0, -0.62), ...P(s * 0.74, -0.6)); x.closePath(); x.fill();
        for (let i = 0; i < 9; i++) { x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(...P(s > 0 ? 0.76 : -0.97, 0.3 - i * 0.1), Rk(0.21), Rk(0.012)); } }
      /* the top bar and the LED strip */ x.fillStyle = '#16171a'; x.fillRect(...P(-0.42, 0.53), Rk(0.84), Rk(0.1));
      /* the LCD bezel (the live LCD mesh sits on it) */ x.fillStyle = '#3a3d44'; x.fillRect(...P(-0.25, 0.42), Rk(0.5), Rk(0.27)); x.fillStyle = '#0a1610'; x.fillRect(...P(-0.21, 0.4), Rk(0.42), Rk(0.21));
      /* a small yellow Renault diamond under the screen */ x.fillStyle = '#f2c400'; x.beginPath(); x.moveTo(...P(0, 0.11)); x.lineTo(...P(0.045, 0.05)); x.lineTo(...P(0, -0.01)); x.lineTo(...P(-0.045, 0.05)); x.closePath(); x.fill();
      x.fillStyle = '#111'; x.beginPath(); x.moveTo(...P(0, 0.085)); x.lineTo(...P(0.022, 0.05)); x.lineTo(...P(0, 0.015)); x.lineTo(...P(-0.022, 0.05)); x.closePath(); x.fill();
      x.textAlign = 'center'; x.textBaseline = 'middle';
      const btn = (u, v, col, t, r) => { r = r || 0.05; x.fillStyle = '#9a9ca2'; x.beginPath(); x.arc(...P(u, v), Rk(r), 0, TAU); x.fill(); const g2 = x.createRadialGradient(...P(u - 0.012, v + 0.012), 1, ...P(u, v), Rk(r * 0.8)); g2.addColorStop(0, shade(col, 0.45)); g2.addColorStop(1, shade(col, -0.3));
        x.fillStyle = g2; x.beginPath(); x.arc(...P(u, v), Rk(r * 0.78), 0, TAU); x.fill(); if (t) { x.fillStyle = '#e8e8e8'; x.font = 'bold ' + Math.max(8, Math.round(Rk(0.04))) + 'px Arial'; x.fillText(t, ...P(u, v + r + 0.04)); } };
      btn(-0.42, 0.3, '#d42020', 'N'); btn(-0.42, 0.1, '#f2c400', 'PL'); btn(-0.42, -0.1, '#2a6ad8', 'R'); btn(-0.24, -0.12, '#e8e8e8', 'BO', 0.04);
      btn(0.42, 0.3, '#1fb35a', 'OK'); btn(0.42, 0.1, '#e07a1a', 'D'); btn(0.42, -0.1, '#2a6ad8', 'TC'); btn(0.24, -0.12, '#d42020', 'L', 0.04);
      /* two rotary selectors low down */ for (const [u, col] of [[-0.24, '#f2c400'], [0.24, '#2a86de']]) { const v = -0.38; x.fillStyle = '#2b2c31'; x.beginPath(); x.arc(...P(u, v), Rk(0.105), 0, TAU); x.fill();
        for (let i = 0; i < 8; i++) { const a = -2.4 + i * 0.68; x.fillStyle = '#c9ccd2'; x.fillRect(X((u + Math.cos(a) * 0.13) * S) - 1.5, Y((v + Math.sin(a) * 0.13) * S) - 1.5, 3, 3); }
        x.fillStyle = '#0c0c0e'; x.beginPath(); x.arc(...P(u, v), Rk(0.08), 0, TAU); x.fill(); x.strokeStyle = col; x.lineWidth = Rk(0.025); x.beginPath(); x.moveTo(...P(u, v)); x.lineTo(...P(u + 0.05, v + 0.06)); x.stroke(); }
      btn(0, -0.3, '#e8e8e8', '', 0.035); btn(0, -0.46, '#d42020', '', 0.035);
      x.restore(); x.strokeStyle = 'rgba(255,255,255,.2)'; x.lineWidth = 2; outer(); x.stroke();
      return; }
    if (type === 'carbon' && (spec.id === 'f2004' || spec.id === 'f2002')) { /* s30q: the 2002-04 Ferrari wheel, copied from the player's studio photo (ref_f2004_moshe_wheel2):
        a wide closed oval with thick round black grips, a carbon bottom bar, a big grey LCD top centre with the yellow maker's word under it, LED strips and -/+ buttons in the
        top corners, six coloured rotary levers on numbered rings, a black ridged knob, a white gear knob with the yellow shield, small LCDs, lettered round buttons, paddles behind */
      const P = (u, v) => [X(u * S), Y(v * S)], Rk = (r) => r * S * k;
      const outer = () => { x.beginPath(); x.moveTo(...P(-0.62, 0.56)); x.lineTo(...P(0.62, 0.56)); x.bezierCurveTo(...P(0.86, 0.56), ...P(1.0, 0.42), ...P(1.0, 0.1)); x.lineTo(...P(1.0, -0.3)); x.bezierCurveTo(...P(1.0, -0.62), ...P(0.8, -0.7), ...P(0.5, -0.7));
        x.lineTo(...P(-0.5, -0.7)); x.bezierCurveTo(...P(-0.8, -0.7), ...P(-1.0, -0.62), ...P(-1.0, -0.3)); x.lineTo(...P(-1.0, 0.1)); x.bezierCurveTo(...P(-1.0, 0.42), ...P(-0.86, 0.56), ...P(-0.62, 0.56)); x.closePath(); };
      const holes = () => { for (const s of [1, -1]) { x.moveTo(...P(s * 0.62, 0.36)); x.bezierCurveTo(...P(s * 0.74, 0.36), ...P(s * 0.76, 0.3), ...P(s * 0.76, 0.2)); x.lineTo(...P(s * 0.76, -0.36)); x.bezierCurveTo(...P(s * 0.76, -0.44), ...P(s * 0.72, -0.48), ...P(s * 0.64, -0.48)); x.lineTo(...P(s * 0.6, -0.48)); x.lineTo(...P(s * 0.6, 0.36)); x.closePath(); } };
      /* paddles behind, seen through the windows */ for (const s of [1, -1]) { x.fillStyle = '#6b6f76'; x.beginPath(); x.moveTo(...P(s * 0.58, -0.02)); x.lineTo(...P(s * 0.86, -0.04)); x.lineTo(...P(s * 0.86, -0.26)); x.lineTo(...P(s * 0.58, -0.22)); x.closePath(); x.fill(); x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 2; x.stroke(); }
      x.save(); outer(); holes(); x.clip('evenodd');
      const bg = x.createLinearGradient(0, Y(0.56 * S), 0, Y(-0.7 * S)); bg.addColorStop(0, '#24252a'); bg.addColorStop(1, '#0c0c0e'); x.fillStyle = bg; x.fillRect(0, 0, N, N);
      for (let yy = 0; yy < N; yy += 6) for (let xx = 0; xx < N; xx += 6) { const t = ((xx / 6 + yy / 6) % 4) < 2; x.fillStyle = t ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.2)'; x.fillRect(xx, yy, 6, t ? 3 : 6); } /* carbon twill */
      /* the grips: thick round black rubber, lit along the middle */ for (const s of [1, -1]) { const gg = x.createLinearGradient(...P(s * 0.74, 0), ...P(s * 1.0, 0)); gg.addColorStop(0, '#0b0b0c'); gg.addColorStop(0.45, '#3a3b40'); gg.addColorStop(0.7, '#222326'); gg.addColorStop(1, '#070708'); x.fillStyle = gg;
        x.beginPath(); x.moveTo(...P(s * 0.66, 0.56)); x.bezierCurveTo(...P(s * 0.88, 0.56), ...P(s * 1.0, 0.42), ...P(s * 1.0, 0.1)); x.lineTo(...P(s * 1.0, -0.3)); x.bezierCurveTo(...P(s * 1.0, -0.6), ...P(s * 0.82, -0.68), ...P(s * 0.6, -0.68)); x.lineTo(...P(s * 0.6, -0.48)); x.lineTo(...P(s * 0.76, -0.4)); x.lineTo(...P(s * 0.76, 0.3)); x.lineTo(...P(s * 0.62, 0.38)); x.closePath(); x.fill(); }
      /* the carbon bottom bar */ { const bb = x.createLinearGradient(0, Y(-0.5 * S), 0, Y(-0.7 * S)); bb.addColorStop(0, '#2c2d31'); bb.addColorStop(0.5, '#151518'); bb.addColorStop(1, '#050506'); x.fillStyle = bb; x.fillRect(...P(-0.62, -0.53), 1.24 * S * k, 0.17 * S * k);
        x.fillStyle = 'rgba(255,255,255,.05)'; for (let xx = X(-0.62 * S); xx < X(0.62 * S); xx += 10) x.fillRect(xx, Y(-0.55 * S), 5, 0.12 * S * k); }
      const sh = x.createLinearGradient(0, Y(0.56 * S), 0, Y(-0.7 * S)); sh.addColorStop(0, 'rgba(255,255,255,.12)'); sh.addColorStop(0.3, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,.28)'); x.fillStyle = sh; x.fillRect(0, 0, N, N);
      x.restore(); x.strokeStyle = '#040405'; x.lineWidth = 5; outer(); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.2)'; x.lineWidth = 2; x.beginPath(); x.moveTo(...P(-0.6, 0.545)); x.lineTo(...P(0.6, 0.545)); x.stroke(); /* bevel */
      /* the big grey LCD (live digits ride a mesh over it), LED strips, -/+ */ x.fillStyle = '#0a0a0b'; x.fillRect(...P(-0.29, 0.54), 0.58 * S * k, 0.34 * S * k);
      for (const s of [1, -1]) { x.fillStyle = '#1b1c1f'; x.fillRect(...P(s > 0 ? 0.33 : -0.54, 0.535), 0.21 * S * k, 0.05 * S * k); x.fillStyle = '#3b6fd8'; x.beginPath(); x.arc(...P(s * 0.64, 0.5), Rk(0.035), 0, TAU); x.fill(); x.fillStyle = '#fff'; x.fillRect(X(s * 0.64 * S) - Rk(0.018), Y(0.5 * S) - 1.5, Rk(0.036), 3); if (s > 0) x.fillRect(X(0.64 * S) - 1.5, Y(0.5 * S) - Rk(0.018), 3, Rk(0.036)); }
      x.fillStyle = '#ffcc00'; x.font = '900 ' + Math.round(Rk(0.075)) + 'px Arial Black,Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('momo', ...P(0, 0.16));
      const lab = (t, u, v, col, fs) => { x.fillStyle = col || '#f2f2f2'; x.font = 'bold ' + Math.max(9, Math.round(Rk(fs || 0.034))) + 'px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, ...P(u, v)); };
      const btn = (u, v, col, t, tc) => { x.fillStyle = '#050506'; x.beginPath(); x.arc(...P(u, v), Rk(0.058), 0, TAU); x.fill(); const g2 = x.createRadialGradient(...P(u - 0.015, v + 0.015), 1, ...P(u, v), Rk(0.048)); g2.addColorStop(0, shade(col, 0.35)); g2.addColorStop(1, shade(col, -0.25)); x.fillStyle = g2; x.beginPath(); x.arc(...P(u, v), Rk(0.048), 0, TAU); x.fill();
        if (t) { x.fillStyle = tc || '#111'; x.font = 'bold ' + Math.max(8, Math.round(Rk(t.length > 3 ? 0.022 : t.length > 1 ? 0.035 : 0.05))) + 'px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, ...P(u, v)); } };
      const rot = (u, v, ring, lever, a, nums) => { x.fillStyle = '#070708'; x.beginPath(); x.arc(...P(u, v), Rk(0.105), 0, TAU); x.fill(); x.fillStyle = ring; x.beginPath(); x.arc(...P(u, v), Rk(0.092), 0, TAU); x.fill();
        if (nums) { x.fillStyle = ring === '#f2f2f2' || ring === '#ffd21a' ? '#111' : '#fff'; x.font = 'bold ' + Math.max(7, Math.round(Rk(0.022))) + 'px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 0; i < 7; i++) { const b = Math.PI * 0.8 - i * Math.PI * 0.27; x.fillText(String(i - 3 > 0 ? '+' + (i - 3) : i - 3), X((u + Math.cos(b) * 0.072) * S), Y((v + Math.sin(b) * 0.072) * S)); } }
        /* the lever: a raised, shaded paddle knob */ const ca = Math.cos(a), sa = Math.sin(a), g3 = x.createLinearGradient(...P(u - sa * 0.03, v + ca * 0.03), ...P(u + sa * 0.03, v - ca * 0.03)); g3.addColorStop(0, shade(lever, 0.4)); g3.addColorStop(1, shade(lever, -0.35)); x.fillStyle = g3;
        x.beginPath(); x.moveTo(...P(u - sa * 0.034 - ca * 0.03, v + ca * 0.034 - sa * 0.03)); x.lineTo(...P(u + ca * 0.085 - sa * 0.022, v + sa * 0.085 + ca * 0.022)); x.lineTo(...P(u + ca * 0.085 + sa * 0.022, v + sa * 0.085 - ca * 0.022)); x.lineTo(...P(u + sa * 0.034 - ca * 0.03, v - ca * 0.034 - sa * 0.03)); x.closePath(); x.fill();
        x.fillStyle = shade(lever, -0.2); x.beginPath(); x.arc(...P(u, v), Rk(0.042), 0, TAU); x.fill(); x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.arc(...P(u - 0.012, v + 0.012), Rk(0.014), 0, TAU); x.fill(); };
      rot(-0.31, 0.08, '#f2f2f2', '#18a8a8', 1.9, false); rot(-0.31, -0.12, '#1e7ad8', '#1d4f9a', 1.75, true); rot(-0.31, -0.35, '#f2f2f2', '#f4f4f4', 2.2, true);
      rot(0.3, 0.09, '#f2f2f2', '#e8501a', 1.2, false); rot(0.3, -0.12, '#ffd21a', '#f2c200', 1.5, true); rot(0.31, -0.34, '#6a3fc0', '#7a4ad6', 1.2, true);
      lab('LOC1', -0.42, 0.06, '#eee', 0.026); lab('LOC2', 0.42, 0.07, '#eee', 0.026); lab('IN', -0.42, -0.12, '#eee', 0.026); lab('TQ', 0.42, -0.12, '#eee', 0.026); lab('WS', -0.42, -0.34, '#eee', 0.026); lab('REV', 0.43, -0.32, '#eee', 0.026);
      /* centre: the two small round dials, the black ridged knob with the yellow plate, the small LCDs, the white gear knob with the shield */
      for (const s of [1, -1]) { x.fillStyle = '#3a3c40'; x.beginPath(); x.arc(...P(s * 0.155, 0.13), Rk(0.042), 0, TAU); x.fill(); x.fillStyle = '#0d0e10'; x.beginPath(); x.arc(...P(s * 0.155, 0.13), Rk(0.03), 0, TAU); x.fill(); }
      x.fillStyle = '#050506'; x.beginPath(); x.arc(...P(0, 0.0), Rk(0.12), 0, TAU); x.fill(); { const kg = x.createRadialGradient(...P(-0.03, 0.03), 2, ...P(0, 0), Rk(0.11)); kg.addColorStop(0, '#4a4b50'); kg.addColorStop(1, '#0e0e10'); x.fillStyle = kg; x.beginPath(); x.arc(...P(0, 0), Rk(0.105), 0, TAU); x.fill(); }
      x.strokeStyle = 'rgba(0,0,0,.7)'; x.lineWidth = 2.5; for (let i = 0; i < 24; i++) { const a = i * TAU / 24; x.beginPath(); x.moveTo(X(Math.cos(a) * 0.08 * S), Y(Math.sin(a) * 0.08 * S)); x.lineTo(X(Math.cos(a) * 0.105 * S), Y(Math.sin(a) * 0.105 * S)); x.stroke(); }
      x.fillStyle = '#ffcc00'; x.fillRect(...P(-0.085, 0.075), 0.17 * S * k, 0.045 * S * k);
      x.fillStyle = '#9da59c'; x.fillRect(...P(-0.13, -0.13), 0.26 * S * k, 0.075 * S * k); x.fillRect(...P(-0.13, -0.51), 0.26 * S * k, 0.08 * S * k); x.strokeStyle = '#050506'; x.lineWidth = 3; x.strokeRect(...P(-0.13, -0.13), 0.26 * S * k, 0.075 * S * k); x.strokeRect(...P(-0.13, -0.51), 0.26 * S * k, 0.08 * S * k);
      { const c = P(0, -0.32); x.fillStyle = '#f4f4f4'; x.beginPath(); for (let i = 0; i < 32; i++) { const a = i * TAU / 32, r = (i % 2 ? 0.11 : 0.128) * S * k; x.lineTo(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r); } x.closePath(); x.fill(); x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 2; x.stroke();
        const su = 0.06, sv = 0.07, cy = -0.32; x.fillStyle = '#ffd000'; x.beginPath(); x.moveTo(...P(-su, cy + sv)); x.lineTo(...P(su, cy + sv)); x.lineTo(...P(su, cy - sv * 0.2)); x.quadraticCurveTo(...P(su, cy - sv * 0.85), ...P(0, cy - sv)); x.quadraticCurveTo(...P(-su, cy - sv * 0.85), ...P(-su, cy - sv * 0.2)); x.closePath(); x.fill();
        x.fillStyle = '#0a9a3a'; x.fillRect(...P(-su, cy + sv), su * 0.66 * S * k, sv * 0.22 * S * k); x.fillStyle = '#d4141c'; x.fillRect(...P(su * 0.34, cy + sv), su * 0.66 * S * k, sv * 0.22 * S * k);
        x.fillStyle = '#111'; const Q = (a, b) => P(a * su, cy + b * sv); x.beginPath(); x.moveTo(...Q(-0.35, -0.7)); x.lineTo(...Q(-0.2, -0.1)); x.quadraticCurveTo(...Q(-0.5, 0.15), ...Q(-0.25, 0.45)); x.lineTo(...Q(-0.05, 0.7)); x.quadraticCurveTo(...Q(0.2, 0.8), ...Q(0.25, 0.5)); x.lineTo(...Q(0.5, 0.55)); x.lineTo(...Q(0.35, 0.3)); x.quadraticCurveTo(...Q(0.45, -0.05), ...Q(0.15, -0.2)); x.lineTo(...Q(0.3, -0.7)); x.lineTo(...Q(0.12, -0.7)); x.lineTo(...Q(0.02, -0.35)); x.lineTo(...Q(-0.08, -0.35)); x.lineTo(...Q(-0.18, -0.7)); x.closePath(); x.fill(); }
      /* the lettered buttons */ btn(-0.46, 0.43, '#2fb35a', 'N', '#111'); btn(-0.45, 0.25, '#d0308a', 'OV', '#fff'); btn(-0.49, 0.01, '#f2c200', 'Bf', '#111'); btn(-0.5, -0.18, '#2a8ae0', 'F', '#fff'); btn(-0.53, -0.39, '#f4f4f4', 'Oil', '#d4141c'); btn(-0.32, -0.53, '#f2c200', 'E', '#111');
      btn(0.44, 0.43, '#e0308a', 'L', '#111'); btn(0.43, 0.26, '#f2c200', 'RADIO', '#111'); btn(0.49, 0.02, '#141416', 'Bo', '#fff'); btn(0.5, -0.18, '#f4f4f4', 'DRINK', '#111'); btn(0.55, -0.38, '#2a8ae0', 'SC', '#111');
      x.fillStyle = '#111214'; x.beginPath(); x.arc(...P(0.34, -0.53), Rk(0.045), 0, TAU); x.fill();
      return; }
    if (type === 'carbon') { const w = S * 0.98, h = S * 0.62, id = spec.id;
      x.save(); x.beginPath(); const ear = id === 'mp413' || id === 'f2002' ? 0.22 : 0.12; /* MP4/13 and F2002: the butterfly-ish top corners; the later ones flatter */
      x.moveTo(X(-w * 0.62), Y(h * 0.5)); x.lineTo(X(w * 0.62), Y(h * 0.5)); x.quadraticCurveTo(X(w * 0.92), Y(h * (0.5 + ear)), X(w), Y(h * 0.18)); x.lineTo(X(w), Y(-h * 0.55)); x.quadraticCurveTo(X(w * 0.98), Y(-h * 0.98), X(w * 0.72), Y(-h * 0.98));
      x.quadraticCurveTo(X(w * 0.62), Y(-h * 0.62), X(w * 0.44), Y(-h * 0.6)); x.lineTo(X(-w * 0.44), Y(-h * 0.6)); x.quadraticCurveTo(X(-w * 0.62), Y(-h * 0.62), X(-w * 0.72), Y(-h * 0.98));
      x.quadraticCurveTo(X(-w * 0.98), Y(-h * 0.98), X(-w), Y(-h * 0.55)); x.lineTo(X(-w), Y(h * 0.18)); x.quadraticCurveTo(X(-w * 0.92), Y(h * (0.5 + ear)), X(-w * 0.62), Y(h * 0.5)); x.closePath(); x.clip();
      const g = x.createLinearGradient(0, Y(h * 0.6), 0, Y(-h)); g.addColorStop(0, '#2c2d32'); g.addColorStop(0.5, '#17181b'); g.addColorStop(1, '#0c0c0e'); x.fillStyle = g; x.fillRect(0, 0, N, N);
      x.fillStyle = 'rgba(255,255,255,.035)'; for (let yy = 0; yy < N; yy += 6) for (let xx = (yy / 6) % 2 ? 0 : 6; xx < N; xx += 12) x.fillRect(xx, yy, 6, 6);
      /* grips (suede / rubber) */ for (const s of [1, -1]) { x.fillStyle = id === 'mp413' ? '#1d1d20' : '#0a0a0b'; x.beginPath(); x.moveTo(X(s * w * 0.74), Y(h * 0.42)); x.lineTo(X(s * w), Y(h * 0.18)); x.lineTo(X(s * w), Y(-h)); x.lineTo(X(s * w * 0.7), Y(-h)); x.quadraticCurveTo(X(s * w * 0.66), Y(-h * 0.2), X(s * w * 0.74), Y(h * 0.42)); x.fill();
        x.strokeStyle = 'rgba(255,255,255,.07)'; x.lineWidth = 2; for (let i = 0; i < 6; i++) { const yy = h * (0.25 - i * 0.2); x.beginPath(); x.moveTo(X(s * w * 0.72), Y(yy)); x.lineTo(X(s * w * 0.98), Y(yy - h * 0.06)); x.stroke(); } }
      /* display (centre) */ x.fillStyle = '#050607'; const dw = id === 'mp413' ? 0.2 : 0.27, dh = 0.3; x.fillRect(X(-w * dw), Y(h * 0.34), (2 * w * dw) * k, (h * dh * 2) * k * 0.62);
      /* buttons and rotaries: colours as period wheels (no logos) */ const btn = (bx, by, r, col) => { x.fillStyle = col; x.beginPath(); x.arc(X(bx), Y(by), r * k, 0, TAU); x.fill(); x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = 2; x.stroke(); x.fillStyle = 'rgba(255,255,255,.28)'; x.beginPath(); x.arc(X(bx - r * 0.3), Y(by + r * 0.3), r * k * 0.35, 0, TAU); x.fill(); };
      const rot = (bx, by, r, col) => { x.fillStyle = '#2f3036'; x.beginPath(); x.arc(X(bx), Y(by), r * k, 0, TAU); x.fill(); x.fillStyle = col; x.beginPath(); x.arc(X(bx), Y(by), r * k * 0.55, 0, TAU); x.fill(); x.strokeStyle = '#ddd'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(X(bx), Y(by)); x.lineTo(X(bx + r * 0.5), Y(by + r * 0.5)); x.stroke(); };
      const B = id === 'mp413' ? [['#d22', -0.36, 0.22], ['#2a6ad8', 0.36, 0.22], ['#f2c200', -0.36, -0.02], ['#2fa84f', 0.36, -0.02]]
        : id === 'f2002' || id === 'f2004' ? [['#d22', -0.42, 0.24], ['#f2c200', 0.42, 0.24], ['#2a6ad8', -0.42, 0.04], ['#ddd', 0.42, 0.04], ['#2fa84f', -0.3, -0.2], ['#e07a1a', 0.3, -0.2]]
        : [['#d22', -0.43, 0.26], ['#f2c200', 0.43, 0.26], ['#2a6ad8', -0.43, 0.06], ['#2fa84f', 0.43, 0.06], ['#ddd', -0.43, -0.14], ['#e07a1a', 0.43, -0.14]];
      for (const b of B) btn(w * b[1], h * b[2], S * 0.045, b[0]);
      if (id !== 'mp413') { rot(-w * 0.2, -h * 0.42, S * 0.06, '#e0b400'); rot(w * 0.2, -h * 0.42, S * 0.06, '#d23c3c'); }
      if (id === 'r25' || id === 'bgp001' || id === 'rb9') { rot(-w * 0.05, -h * 0.52, S * 0.045, '#3a8de0'); rot(w * 0.09, -h * 0.52, S * 0.045, '#2fb36a'); }
      x.restore(); return; }
    /* round wheels: rim + spokes + hub */
    const R = S * 0.93, rim = type === 'wood' ? S * 0.035 : type === 'leather' ? S * 0.06 : spec.id === 'mp44' ? S * 0.1 : S * 0.075, nsp = type === 'wood' ? (spec.id === 'w196' || spec.id === 'coopert51' ? 4 : 3) : 3;
    const hubR = type === 'wood' ? S * 0.13 : S * 0.2, spW = type === 'wood' ? S * 0.05 : S * 0.085;
    const spokeCol = type === 'wood' ? '#c9ccd2' : type === 'leather' ? '#b9bcc2' : '#2b2c30';
    const angs = nsp === 4 ? [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75] : [0, Math.PI, Math.PI * 1.5]; /* 3 spokes: 3, 9 and 6 o'clock (T) */
    for (const a of angs) { const ca = Math.cos(a), sa = Math.sin(a); x.strokeStyle = spokeCol; x.lineWidth = spW * k; x.beginPath(); x.moveTo(X(ca * hubR * 0.6), Y(sa * hubR * 0.6)); x.lineTo(X(ca * (R - rim * 0.5)), Y(sa * (R - rim * 0.5))); x.stroke();
      x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = spW * k * 0.25; x.beginPath(); x.moveTo(X(ca * hubR) - sa * spW * k * 0.2, Y(sa * hubR) - ca * spW * k * 0.2); x.lineTo(X(ca * (R - rim)) - sa * spW * k * 0.2, Y(sa * (R - rim)) - ca * spW * k * 0.2); x.stroke();
      if (type !== 'suede') { /* drilled / slotted alloy spokes */ x.fillStyle = 'rgba(20,20,22,.85)'; const nh = type === 'wood' ? 4 : 3; for (let i = 1; i <= nh; i++) { const t = hubR + (R - rim - hubR) * i / (nh + 1); x.beginPath(); x.ellipse(X(ca * t), Y(sa * t), spW * k * (type === 'wood' ? 0.3 : 0.28), spW * k * (type === 'wood' ? 0.22 : 0.28), -a, 0, TAU); x.fill(); } } }
    /* hub */ x.fillStyle = type === 'suede' || type === 'btn' ? '#1a1a1d' : '#c4c7cc'; x.beginPath(); x.arc(X(0), Y(0), hubR * k, 0, TAU); x.fill();
    x.fillStyle = type === 'wood' ? '#2a2a2c' : '#111'; x.beginPath(); x.arc(X(0), Y(0), hubR * k * 0.55, 0, TAU); x.fill();
    if (type === 'btn') { /* FW14B / B194: a few buttons on the spokes and the hub */ const bt = [[-0.5, 0.04, '#d22'], [0.5, 0.04, '#f2c200'], [-0.36, 0.04, '#2a6ad8'], [0.36, 0.04, '#ddd'], [0, -0.42, '#2fa84f']];
      for (const b of bt) { x.fillStyle = b[2]; x.beginPath(); x.arc(X(R * b[0]), Y(R * b[1]), S * 0.042 * k, 0, TAU); x.fill(); x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = 2; x.stroke(); } }
    /* rim */ x.lineWidth = rim * 2 * k;
    if (type === 'wood') { x.strokeStyle = '#7a4a22'; x.beginPath(); x.arc(X(0), Y(0), R * k, 0, TAU); x.stroke(); x.strokeStyle = 'rgba(40,20,6,.55)'; x.lineWidth = 1.6; for (let i = 0; i < 60; i++) { const a = i * TAU / 60; x.beginPath(); x.arc(X(0), Y(0), (R + (i % 3 - 1) * rim * 0.5) * k, a, a + 0.07); x.stroke(); }
      x.strokeStyle = 'rgba(255,220,170,.35)'; x.lineWidth = rim * k * 0.5; x.beginPath(); x.arc(X(0), Y(0), (R + rim * 0.35) * k, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); }
    else { x.strokeStyle = type === 'leather' || spec.id === 'mp44' ? '#141416' : '#34343a'; x.beginPath(); x.arc(X(0), Y(0), R * k, 0, TAU); x.stroke(); x.strokeStyle = type === 'leather' ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.14)'; x.lineWidth = rim * k * 0.45; x.beginPath(); x.arc(X(0), Y(0), (R + rim * 0.35) * k, Math.PI * 1.1, Math.PI * 1.9); x.stroke();
      if (type === 'leather') { x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 1.2; for (let i = 0; i < 90; i++) { const a = i * TAU / 90; x.beginPath(); x.moveTo(X(Math.cos(a) * (R - rim * 0.7)), Y(Math.sin(a) * (R - rim * 0.7))); x.lineTo(X(Math.cos(a) * (R - rim * 0.3)), Y(Math.sin(a) * (R - rim * 0.3))); x.stroke(); } } }
    /* the straight-ahead mark at the top of the rim on the 70s-90s wheels */ if (type !== 'wood' && era >= 1970) { x.strokeStyle = '#e9e9e9'; x.lineWidth = rim * 2 * k; x.beginPath(); x.arc(X(0), Y(0), R * k, Math.PI * 0.485, Math.PI * 0.515); x.stroke(); } }); }
/* a gloved hand on the rim (rides the wheel) */
function ckGloveCanvas(col, s, wp) { return canvas(128, 160, (x, w, h) => { x.clearRect(0, 0, w, h); x.save(); if (s < 0) { x.translate(w, 0); x.scale(-1, 1); }
  const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, shade(col, -0.45)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.35)); x.fillStyle = g;
  x.beginPath(); x.moveTo(30, 150); x.quadraticCurveTo(14, 90, 26, 46); x.quadraticCurveTo(40, 12, 76, 14); x.quadraticCurveTo(110, 18, 112, 54); x.quadraticCurveTo(116, 96, 92, 150); x.closePath(); x.fill();
  x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 3; for (const yy of [40, 58, 76]) { x.beginPath(); x.moveTo(36, yy); x.quadraticCurveTo(70, yy - 8, 106, yy + 2); x.stroke(); }
  x.fillStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.ellipse(60, 34, 22, 8, -0.2, 0, TAU); x.fill();
  if (wp) { /* s30q: white patches on the backs and thumbs (the Ferrari / McLaren gloves in the photos) */ x.fillStyle = '#f2f2f2'; x.beginPath(); x.ellipse(70, 104, 20, 14, 0.15, 0, TAU); x.fill(); x.beginPath(); x.ellipse(30, 74, 7, 18, -0.4, 0, TAU); x.fill(); }
  x.restore(); }); }
/* the instrument panel (static faces; the needles are meshes) */
function ckDashCanvas(spec, type, dials, W, H) { const N = 512, k = N / (2 * W), X = v => N / 2 + v * k, Y = v => N * H / W / 2 - v * k, cols = ckCols(spec), era = spec.era, rpm = spec.s.rpm;
  return canvas(N, Math.round(N * H / W), (x, cw, chh) => { x.clearRect(0, 0, cw, chh);
    const al = spec.id === 'alfa158', panel = al ? '#a9adb2' : era < 1960 ? (spec.id === 'w196' ? '#3a3c40' : shade(cols.body, -0.35)) : era < 1990 ? '#141416' : '#101012';
    x.fillStyle = panel; x.beginPath(); x.moveTo(X(-W), Y(-H)); x.lineTo(X(-W), Y(H * 0.35)); x.quadraticCurveTo(X(-W * 0.7), Y(H), X(0), Y(H)); x.quadraticCurveTo(X(W * 0.7), Y(H), X(W), Y(H * 0.35)); x.lineTo(X(W), Y(-H)); x.closePath(); x.fill();
    if (al) { /* s30r: the Alfetta's bare alloy dash, engine-turned swirls */ for (let i = 0; i < 70; i++) { const cx = Math.random() * cw, cy = Math.random() * chh, r = 10 + Math.random() * 14; const g = x.createRadialGradient(cx, cy, 1, cx, cy, r); g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); } }
    if (era < 1990 && era >= 1960) { x.fillStyle = 'rgba(255,255,255,.03)'; for (let i = 0; i < 400; i++) x.fillRect(Math.random() * cw, Math.random() * chh, 2, 2); } /* crackle-black */
    x.strokeStyle = era < 1960 ? 'rgba(255,255,255,.25)' : 'rgba(255,255,255,.08)'; x.lineWidth = 3; x.beginPath(); x.moveTo(X(-W), Y(H * 0.35)); x.quadraticCurveTo(X(-W * 0.7), Y(H), X(0), Y(H)); x.quadraticCurveTo(X(W * 0.7), Y(H), X(W), Y(H * 0.35)); x.stroke();
    for (const d of dials) { const [dx, dy, r, kind] = d, white = era < 1960 && spec.id !== 'alfa158';
      x.fillStyle = era < 1960 ? (spec.id === 'alfa158' ? '#e4e6e8' : '#d9dadc') : '#2b2c30'; x.beginPath(); x.arc(X(dx), Y(dy), r * 1.12 * k, 0, TAU); x.fill(); /* bezel */
      x.fillStyle = white ? '#f1ede2' : '#0b0b0c'; x.beginPath(); x.arc(X(dx), Y(dy), r * k, 0, TAU); x.fill();
      if (kind === 'lcd') { x.fillStyle = '#0d1a10'; x.fillRect(X(dx - r), Y(dy + r * 0.5), 2 * r * k, r * k); continue; }
      const a0 = Math.PI * 1.25, a1 = -Math.PI * 0.25, nT = kind === 'rev' ? Math.round(rpm / 1000) + 1 : 6; x.strokeStyle = white ? '#111' : '#eee'; x.fillStyle = x.strokeStyle;
      for (let i = 0; i <= nT * 2; i++) { const a = a0 + (a1 - a0) * i / (nT * 2), big = i % 2 === 0, r0 = r * (big ? 0.78 : 0.86); x.lineWidth = big ? 3 : 1.5; x.beginPath(); x.moveTo(X(dx + Math.cos(a) * r0), Y(dy + Math.sin(a) * r0)); x.lineTo(X(dx + Math.cos(a) * r * 0.94), Y(dy + Math.sin(a) * r * 0.94)); x.stroke();
        if (big && kind === 'rev' && r > 0.15) { x.font = 'bold ' + Math.round(r * k * 0.2) + 'px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(i / 2), X(dx + Math.cos(a) * r * 0.6), Y(dy + Math.sin(a) * r * 0.6)); } }
      if (kind === 'rev') { /* the red line */ const ar = a0 + (a1 - a0) * Math.min(1, (rpm * 0.96 / 1000) / nT); x.strokeStyle = '#d01818'; x.lineWidth = r * k * 0.08; x.beginPath(); x.arc(X(dx), Y(dy), r * 0.9 * k, -a1, -ar, true); x.stroke(); }
      if (kind === 'rev' && r > 0.15) { x.fillStyle = white ? '#333' : '#bbb'; x.font = Math.round(r * k * 0.11) + 'px Arial'; x.textAlign = 'center'; x.fillText('RPM x1000', X(dx), Y(dy - r * 0.42)); } }
  }); }
/* the screen layer: cockpit sides, windscreen, screen mirrors (fractions of the screen; drawn on a 2.16:1 canvas = his phone in landscape) */
/* s30v (the player: "make the mirrors work for all classic cars"): where each classic's mirror glass sits on the screen (fractions, y from the bottom), era-correct:
   the 50s a small round mirror on the cowl at each end of the little screen, the 60s small ovals on short stalks at the screen ends, the 70s and 80s mirrors on stalks
   off the cockpit sides, the 90s / 2000s on the sidepods or cockpit sides. The glass shows the shared live rear view (view3d, V.mirRT), flipped, each glass its own side. */
function ckMirSpots(spec, clr) { const id = spec.id, era = spec.era, out = [];
  /* s30v (review at 844x390 with the iPhone's 47 px side insets): every glass and housing clear of the HUD: the timing tower (to x 185 px, y 118-258), the radio box
     (from x 594, down to y 191), the arrow buttons (y from 265), BRAKE (x from 577, y from 229), the top row and the minimap. The 70s-on cars (the MP4/4 and RB9 too)
     all sit in one band on the cockpit sides (x 0.29 / 0.71, y 0.462), the 50s / 60s ones beside the bonnet. */
  for (const s of [0, 1]) { const sg = s ? 1 : -1; let o;
    const big = !clr && (id === 'rb9' || id === 'f2004' || id === 'f2002' || id === 'r25'); /* the big carbon wheels reach x 0.30 / 0.70 from the seat: their glass sits in the gap between the tower and the wheel */
    if (id === 'rb9') o = { x: big ? (s ? 0.735 : 0.265) : s ? 0.71 : 0.29, y: 0.462, rx: big ? 0.03 : 0.04, ry: 0.0198, k: 'round' };
    else if (era < 1960) o = { x: s ? 0.65 : 0.35, y: clr ? 0.3 : 0.355, rx: 0.019, ry: 0.034, k: 'round', house: 1 }; /* beside the long bonnet, clear of the touch buttons */
    else if (era < 1970) o = { x: s ? 0.64 : 0.36, y: clr ? 0.29 : 0.33, rx: 0.03, ry: 0.024, k: 'round', house: 1, stalk: 1 };
    else { const mw = big ? 0.037 : 0.05, mh = 0.04; o = { x: big ? (s ? 0.735 : 0.265) : s ? 0.71 : 0.29, y: 0.462, rx: mw * 0.82, ry: mh * 0.7, k: 'rect', house: 1, stalk: 1, mw, mh }; }
    o.s = sg; out.push(o); }
  return out; }
function ckLayerCanvas(spec, type, clr) { const Wc = 1024, Hc = 474, X = f => f * Wc, Y = f => (1 - f) * Hc, cols = ckCols(spec), era = spec.era, id = spec.id;
  return canvas(Wc, Hc, (x) => { x.clearRect(0, 0, Wc, Hc);
    /* cockpit sides: how high they rise at the screen edge and how far in they reach */
    const hi = id === 'rb9' ? 0.37 /* s30t */ : id === 'r25' ? 0.37 /* s30r */ : id === 'f2004' || id === 'f2002' ? 0.37 : id === 'mp44' ? 0.31 : era < 1960 ? 0.07 : era < 1970 ? 0.1 : era < 1980 ? 0.17 : era < 1990 ? 0.21 : era < 1996 ? 0.25 : 0.31, /* s30q: F2004 / MP4/4 lower so both front tyres show, as in the onboard photos */ inn = id === 'mp44' ? 0.3 : era < 1960 ? 0.13 : era < 1970 ? 0.16 : era < 1990 ? 0.2 : 0.23, kc = clr ? 0.7 : 1; /* the old cars: low sides, so the front wheels show beside the bonnet */
    for (const s of [0, 1]) { const ex = s ? 1.01 : -0.01, ix = s ? 1 - inn : inn, sg = s ? 1 : -1;
      const g = x.createLinearGradient(X(ex), 0, X(ix), 0); g.addColorStop(0, shade(cols.body, id === 'r25' ? -0.12 : id === 'rb9' ? -0.08 : -0.45)); /* s30s: the R25's sides stay light blue up close, as the Spa onboard */ g.addColorStop(0.6, cols.body); g.addColorStop(1, shade(cols.body, 0.18)); x.fillStyle = g;
      x.beginPath(); x.moveTo(X(ex), Y(-0.01)); x.lineTo(X(ex), Y(hi * kc)); x.quadraticCurveTo(X(ex - sg * 0.08), Y(hi * kc * 0.92), X(ix), Y(0.035 * kc)); x.lineTo(X(ix + sg * 0.02), Y(-0.01)); x.closePath(); x.fill();
      x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = 3; x.beginPath(); x.moveTo(X(ex), Y(hi * kc)); x.quadraticCurveTo(X(ex - sg * 0.08), Y(hi * kc * 0.92), X(ix), Y(0.035 * kc)); x.stroke();
      if (era >= 1996 && id !== 'r25' && id !== 'rb9') { /* the padded head surround (black) inside the high sides (s30s: not on the R25, whose sides read light blue in the onboard) */ x.fillStyle = '#121214'; x.beginPath(); x.moveTo(X(ex), Y(hi * kc * 0.92)); x.quadraticCurveTo(X(ex - sg * 0.05), Y(hi * kc * 0.8), X(ex - sg * 0.1), Y(0.1 * kc)); x.lineTo(X(ex - sg * 0.1), Y(-0.01)); x.lineTo(X(ex), Y(-0.01)); x.closePath(); x.fill(); }
      if (id === 'tyrrellp34') { /* the P34's little windows in the cockpit sides: the driver looked down through them at the small front tyres turning */ const wx = s ? 0.69 : 0.31, wy = 0.115 * kc; x.fillStyle = shade(cols.body, -0.1); x.beginPath(); x.ellipse(X(wx), Y(wy), 46, 32, 0, 0, TAU); x.fill();
        x.save(); x.beginPath(); x.ellipse(X(wx), Y(wy), 36, 24, 0, 0, TAU); x.clip(); x.fillStyle = '#9fb6c9'; x.fillRect(X(wx) - 40, Y(wy) - 30, 80, 60); x.fillStyle = '#161618'; x.beginPath(); x.ellipse(X(wx + sg * 0.004), Y(wy - 0.03), 34, 26, 0, 0, TAU); x.fill();
        x.strokeStyle = '#2c2c30'; x.lineWidth = 3; for (let i = -3; i <= 3; i++) { x.beginPath(); x.moveTo(X(wx) + i * 9, Y(wy - 0.03) - 20); x.lineTo(X(wx) + i * 9 + 4, Y(wy - 0.03) + 20); x.stroke(); } x.restore();
        x.strokeStyle = '#f2f2f2'; x.lineWidth = 4; x.beginPath(); x.ellipse(X(wx), Y(wy), 36, 24, 0, 0, TAU); x.stroke(); }
      if (id === 'rb9') { /* s30v (the player: the RB9 onboard "feels like paper with a lot of holes"): the sides get real thickness, an inner wall falling away under the edge, a padded navy-black lip on top of it with a highlight and a shadow, so the tub reads as a solid moulded wall, not a flat sheet */ const ey = hi * kc, cx0 = ex - sg * 0.08, cy0 = hi * kc * 0.92, ex2 = ex - sg * 0.004;
        const edge = (dy, dx) => { x.moveTo(X(ex2), Y(ey + dy)); x.quadraticCurveTo(X(cx0 + (dx || 0)), Y(cy0 + dy), X(ix + (dx || 0)), Y(0.035 * kc + dy)); };
        { const wg = x.createLinearGradient(0, Y(ey), 0, Y(ey - 0.09)); wg.addColorStop(0, '#0c0d22'); wg.addColorStop(1, 'rgba(12,13,34,0)'); x.fillStyle = wg; x.beginPath(); edge(0); x.lineTo(X(ix + sg * 0.03), Y(0.0)); x.quadraticCurveTo(X(cx0 + sg * 0.03), Y(cy0 - 0.075), X(ex2), Y(ey - 0.075)); x.closePath(); x.fill(); }
        x.lineCap = 'round'; x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 30; x.beginPath(); edge(-0.012); x.stroke();
        x.strokeStyle = '#15173a'; x.lineWidth = 24; x.beginPath(); edge(0); x.stroke();
        x.strokeStyle = '#2a2e6a'; x.lineWidth = 12; x.beginPath(); edge(0.006); x.stroke();
        x.strokeStyle = 'rgba(190,200,255,.35)'; x.lineWidth = 3; x.beginPath(); edge(0.017); x.stroke(); x.lineCap = 'butt'; }
      if (id === 'rb9') { /* s30t: the navy cockpit sides carry INFINITI-REDBULLRACING.COM in white along the inner edge, as the Singapore onboard (ck2) */ x.save(); const ax = s ? 0.975 : 0.025, ay = 0.3 * kc, bx = s ? 0.79 : 0.21, by = 0.055 * kc;
        x.translate(X((ax + bx) / 2), Y((ay + by) / 2)); x.rotate(Math.atan2(Y(by) - Y(ay), X(bx) - X(ax)) + (s ? Math.PI : 0)); x.translate(0, -12); x.fillStyle = 'rgba(245,246,250,.9)'; x.textAlign = 'center'; x.textBaseline = 'middle';
        const len = Math.hypot(X(bx) - X(ax), Y(by) - Y(ay)) * 0.95, t = 'INFINITI-REDBULLRACING.COM'; let fs = 34; x.font = '700 ' + fs + 'px Arial,Helvetica,sans-serif'; while (x.measureText(t).width > len && fs > 10) { fs -= 1; x.font = '700 ' + fs + 'px Arial,Helvetica,sans-serif'; } x.fillText(t, 0, 0); x.restore(); }
      if (era < 1960) { /* the 50s cockpit edge had a leather roll */ x.strokeStyle = '#3b2412'; x.lineWidth = 9; x.beginPath(); x.moveTo(X(ex), Y(hi * kc - 0.006)); x.quadraticCurveTo(X(ex - sg * 0.08), Y(hi * kc * 0.92 - 0.006), X(ix), Y(0.03 * kc)); x.stroke(); } }
    if (id === 'mp44' && !clr) { /* s30q: the MP4/4's black padded cockpit edge in front of the wheel and along the sides (onboard photos) */ x.fillStyle = '#1a1a1d'; x.beginPath(); x.moveTo(X(0.25), Y(-0.01)); x.quadraticCurveTo(X(0.28), Y(0.34), X(0.37), Y(0.37)); x.bezierCurveTo(X(0.42), Y(0.385), X(0.43), Y(0.45), X(0.5), Y(0.45)); x.bezierCurveTo(X(0.57), Y(0.45), X(0.58), Y(0.385), X(0.63), Y(0.37)); x.quadraticCurveTo(X(0.72), Y(0.34), X(0.75), Y(-0.01)); /* the hump of the cowl in the middle */ x.closePath(); x.fill(); { /* the flat black dash seen through the wheel (ref_mp44_moshe_wheel): a small grey LCD top centre, a red button at the left with small purple and green ones, a green and a red FUEL light at the right */
      x.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 500; i++) x.fillRect(X(0.3 + Math.random() * 0.4), Y(Math.random() * 0.55), 2, 2);
      x.fillStyle = '#050506'; x.fillRect(X(0.465), Y(0.42), (X(0.535) - X(0.465)), Y(0.38) - Y(0.42)); x.fillStyle = '#9aa39a'; x.fillRect(X(0.469), Y(0.416), (X(0.531) - X(0.469)), Y(0.384) - Y(0.416)); x.fillStyle = '#1b1e1b'; x.font = 'bold ' + Math.round(Y(0.386) - Y(0.414)) + 'px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('1:08.4', X(0.5), Y(0.4));
      const db = (u, v, r, c) => { x.fillStyle = '#0a0a0b'; x.beginPath(); x.arc(X(u), Y(v), r * 1.3, 0, TAU); x.fill(); x.fillStyle = c; x.beginPath(); x.arc(X(u), Y(v), r, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.arc(X(u) - r * 0.3, Y(v) - r * 0.3, r * 0.3, 0, TAU); x.fill(); };
      db(0.415, 0.33, 9, '#d42020'); db(0.435, 0.36, 5, '#7a4ad6'); db(0.445, 0.33, 5, '#2fb35a'); db(0.565, 0.36, 6, '#2fd35a'); db(0.585, 0.36, 6, '#e02020'); x.fillStyle = '#ddd'; x.font = 'bold 10px Arial'; x.fillText('FUEL', X(0.575), Y(0.385)); }
      x.strokeStyle = 'rgba(255,255,255,0)'; x.lineWidth = 3; x.beginPath(); x.moveTo(X(0.285), Y(0.02)); x.quadraticCurveTo(X(0.31), Y(0.462), X(0.5), Y(0.482)); x.quadraticCurveTo(X(0.69), Y(0.462), X(0.715), Y(0.02)); x.stroke(); }
    /* windscreen */ const scr = era < 1960 ? [0.2, 0.8, 0.205, 0.33, 'wrap'] : era < 1970 ? [0.3, 0.7, 0.215, 0.3, 'low'] : era < 1980 ? [0.38, 0.62, 0.225, 0.275, 'defl'] : era < 1990 ? [0.42, 0.58, 0.225, 0.255, 'lip'] : null;
    if (scr) { const [x0, x1, yb, yt, kd] = scr, cx = (x0 + x1) / 2, sd = kd === 'wrap' ? 0.05 : 0.025, ytt = clr ? yb + (yt - yb) * 0.8 : yt;
      x.beginPath(); x.moveTo(X(x0 - sd), Y(yb - 0.03)); x.quadraticCurveTo(X(x0), Y(ytt), X(cx), Y(ytt)); x.quadraticCurveTo(X(x1), Y(ytt), X(x1 + sd), Y(yb - 0.03)); x.lineTo(X(cx), Y(yb)); x.closePath();
      x.fillStyle = clr ? 'rgba(205,222,236,.07)' : kd === 'lip' ? 'rgba(60,70,80,.32)' : 'rgba(205,222,236,.16)'; x.fill();
      x.strokeStyle = 'rgba(255,255,255,' + (clr ? 0.35 : 0.6) + ')'; x.lineWidth = clr ? 2 : 3; x.beginPath(); x.moveTo(X(x0 - sd), Y(yb - 0.03)); x.quadraticCurveTo(X(x0), Y(ytt), X(cx), Y(ytt)); x.quadraticCurveTo(X(x1), Y(ytt), X(x1 + sd), Y(yb - 0.03)); x.stroke();
      if (kd === 'wrap' || kd === 'low') { x.strokeStyle = era < 1960 ? '#d6d8db' : '#222'; x.lineWidth = 6; x.beginPath(); x.moveTo(X(x0 - sd), Y(yb - 0.03)); x.quadraticCurveTo(X(cx), Y(yb + 0.012), X(x1 + sd), Y(yb - 0.03)); x.stroke(); } /* the frame / rubber strip at its foot */
      if (CK_SMIR[id] && !clr) for (const s of [0, 1]) { const mx = s ? x1 - 0.015 : x0 + 0.015, my = ytt + 0.005; x.fillStyle = '#c9ccd2'; x.beginPath(); x.ellipse(X(mx), Y(my), 26, 17, 0, 0, TAU); x.fill(); const mg = x.createLinearGradient(0, Y(my + 0.03), 0, Y(my - 0.03)); mg.addColorStop(0, '#9fb3c6'); mg.addColorStop(0.55, '#5d6670'); mg.addColorStop(1, '#2d3034'); x.fillStyle = mg; x.beginPath(); x.ellipse(X(mx), Y(my), 21, 13, 0, 0, TAU); x.fill(); } }
    /* body mirrors (70s on): housings in the livery on short stalks at the cockpit sides, glass showing the sky behind */
    if (id === 'rb9') for (const s of [0, 1]) { /* s30v: the RB9's mirrors from the seat: small rounded pods with real depth (a lit top, a dark underside, a shadow on the side wall, a thick stalk), not flat boxes */ const mx = clr ? (s ? 0.71 : 0.29) : s ? 0.735 : 0.265, my = 0.462, mw = clr ? 0.05 : 0.038, mh = 0.032, sg = s ? 1 : -1; /* s30v: in the 70s-on band (ckMirSpots), clear of the HUD */
      x.lineCap = 'round'; x.strokeStyle = '#090a18'; x.lineWidth = 13; x.beginPath(); x.moveTo(X(mx + sg * 0.012), Y(my - mh * 0.6)); x.quadraticCurveTo(X(mx + sg * 0.03), Y(my - mh * 1.6), X(mx + sg * 0.065), Y(0.24 * kc)); x.stroke(); x.strokeStyle = '#2a2e6a'; x.lineWidth = 4; x.beginPath(); x.moveTo(X(mx + sg * 0.008), Y(my - mh * 0.6)); x.quadraticCurveTo(X(mx + sg * 0.026), Y(my - mh * 1.6), X(mx + sg * 0.061), Y(0.24 * kc)); x.stroke(); x.lineCap = 'butt';
      x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(X(mx + sg * 0.006), Y(my - mh * 0.25), mw * Wc * 1.05, mh * Hc * 1.15, 0, 0, TAU); x.fill();
      const hg = x.createLinearGradient(0, Y(my + mh), 0, Y(my - mh)); hg.addColorStop(0, '#3a3f86'); hg.addColorStop(0.45, '#1d2156'); hg.addColorStop(1, '#07081a'); x.fillStyle = hg; x.beginPath(); x.ellipse(X(mx), Y(my), mw * Wc, mh * Hc, 0, 0, TAU); x.fill();
      const gg = x.createLinearGradient(0, Y(my + mh * 0.62), 0, Y(my - mh * 0.62)); gg.addColorStop(0, '#b9cde0'); gg.addColorStop(0.5, '#6f7c89'); gg.addColorStop(1, '#2f3439'); x.fillStyle = gg; x.beginPath(); x.ellipse(X(mx - sg * 0.004), Y(my + mh * 0.05), mw * Wc * 0.8, mh * Hc * 0.62, 0, 0, TAU); x.fill();
      x.strokeStyle = 'rgba(200,210,255,.45)'; x.lineWidth = 2; x.beginPath(); x.ellipse(X(mx), Y(my), mw * Wc, mh * Hc, 0, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); }
    /* s30v: the mirror housings of the cars that had none drawn here (the 50s / 60s cowl mirrors, the P34 / BT46B stalks, the Clear view) */ for (const o of ckMirSpots(spec, clr)) { if (!o.house) continue; const hx = o.rx * 1.25, hy = o.ry * 1.3;
      if (o.stalk) { x.strokeStyle = era < 1970 ? '#c9ccd2' : '#1a1a1c'; x.lineWidth = era < 1970 ? 5 : 7; x.beginPath(); x.moveTo(X(o.x + o.s * hx * 0.4), Y(o.y - hy * 0.7)); if (era < 1970) x.lineTo(X(o.x + o.s * hx * 0.75), Y(o.y - hy * 2.2)); else x.lineTo(X(o.x + o.s * 0.065), Y(0.24 * kc)); x.stroke(); }
      else if (era < 1960) { x.strokeStyle = '#c9ccd2'; x.lineWidth = 5; x.beginPath(); x.moveTo(X(o.x), Y(o.y - hy)); x.lineTo(X(o.x), Y(o.y - hy * 1.7)); x.stroke(); }
      x.fillStyle = era < 1970 ? '#d6d8db' : id === 'mp44' ? '#c8141c' : shade(cols.body, -0.15); x.beginPath(); if (o.k === 'round') x.ellipse(X(o.x), Y(o.y), hx * Wc, hy * Hc, 0, 0, TAU); else x.roundRect(X(o.x - hx), Y(o.y + hy), 2 * hx * Wc, 2 * hy * Hc, 9); x.fill();
      x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 2; x.stroke(); }
  }); }
const ckCache = new Map();
/* s30s (the player: "I shouldn't be able to see through it … the inside under the steering wheel is dark, not the track"): the cowl and footwell behind the dash, drawn under the dash and the sides so no road shows under or around the wheel */
function ckCowlCanvas(spec, type, clr) { const Wc = 512, Hc = 237, X = f => f * Wc, Y = f => (1 - f) * Hc, cols = ckCols(spec), era = spec.era, id = spec.id;
  const inn = era < 1960 ? 0.13 : era < 1970 ? 0.16 : era < 1990 ? 0.2 : 0.23, dtop = (clr ? 0.16 : (id === 'alfa158' ? 0.19 : type === 'wood' ? 0.24 : 0.22)) - (!clr && CK_FARBACK[id] && CK_FARBACK[id][3] ? CK_FARBACK[id][3] : 0) /* s30v */, ct = dtop + (type === 'wood' ? (clr ? 0.02 : 0.03) : (clr ? 0.05 : 0.08)), x0 = inn - 0.06, x1 = 1 - x0;
  return canvas(Wc, Hc, (x) => { x.clearRect(0, 0, Wc, Hc);
    const sh = () => { x.beginPath(); x.moveTo(X(x0), Y(-0.01)); x.lineTo(X(x0 + 0.02), Y(ct * 0.55)); x.quadraticCurveTo(X(x0 + 0.06), Y(ct * 0.96), X(0.3), Y(ct)); x.lineTo(X(0.7), Y(ct)); x.quadraticCurveTo(X(x1 - 0.06), Y(ct * 0.96), X(x1 - 0.02), Y(ct * 0.55)); x.lineTo(X(x1), Y(-0.01)); x.closePath(); };
    /* the scuttle top in the body colour, darker as it falls away under the dash */ const g = x.createLinearGradient(0, Y(ct), 0, Y(ct - 0.07)); g.addColorStop(0, shade(cols.body, -0.2)); g.addColorStop(1, shade(cols.body, -0.6)); x.fillStyle = g; sh(); x.fill();
    /* the footwell: dark inner tub */ x.save(); sh(); x.clip(); const f = x.createLinearGradient(0, Y(ct - 0.05), 0, Y(0)); f.addColorStop(0, '#16161a'); f.addColorStop(1, '#070708'); x.fillStyle = f; x.beginPath(); x.moveTo(X(0), Y(ct - 0.045)); x.quadraticCurveTo(X(0.5), Y(ct - 0.03), X(1), Y(ct - 0.045)); x.lineTo(X(1), Y(-0.01)); x.lineTo(X(0), Y(-0.01)); x.closePath(); x.fill();
      x.fillStyle = 'rgba(255,255,255,.035)'; for (let i = 0; i < 260; i++) x.fillRect(X(Math.random()), Y(Math.random() * (ct - 0.05)), 2, 2); x.restore();
    x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = 2; x.beginPath(); x.moveTo(X(x0 + 0.03), Y(ct * 0.8)); x.quadraticCurveTo(X(x0 + 0.06), Y(ct * 0.96), X(0.3), Y(ct)); x.lineTo(X(0.7), Y(ct)); x.quadraticCurveTo(X(x1 - 0.06), Y(ct * 0.96), X(x1 - 0.03), Y(ct * 0.8)); x.stroke(); }); }
const CK_COWL_SKIP = { f2004: 1, mp44: 1, r25: 1 }; /* s30s: these three already close under the wheel with their own framing (checked from the seat) */
export function makeClassicCockpit(spec) { const id = spec.id; if (ckCache.has(id)) return ckCache.get(id);
  const type = CK_TYPE[id] || (spec.era < 1960 ? 'wood' : spec.era < 1980 ? 'leather' : spec.era < 1992 ? 'suede' : 'carbon'), era = spec.era, cols = ckCols(spec);
  const bm = (o) => new THREE.MeshBasicMaterial(Object.assign({ transparent: true, depthTest: false, depthWrite: false, fog: false }, o));
  const g = new THREE.Group(); g.visible = false; g.name = 'classicCockpit';
  /* screen layer (Real / Clear) */ const lay = new THREE.Group(); g.add(lay);
  const layR = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bm({ map: ckTex(ckLayerCanvas(spec, type, false)) })), layC = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bm({ map: ckTex(ckLayerCanvas(spec, type, true)) }));
  layR.renderOrder = 34; layC.renderOrder = 34; lay.add(layR); lay.add(layC);
  let cowR = null, cowC = null; if (!CK_COWL_SKIP[id]) { cowR = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bm({ map: ckTex(ckCowlCanvas(spec, type, false)) })); cowC = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bm({ map: ckTex(ckCowlCanvas(spec, type, true)) })); cowR.renderOrder = 30; cowC.renderOrder = 30; lay.add(cowR); lay.add(cowC); } /* s30s */
  /* s30v: the mirror glass (Real and Clear sets), textured with the shared live rear view by view3d (U.mirrors / U.mirTex); each glass shows its own side, flipped */
  const mirTex = ckTex(canvas(128, 48, (x) => { const g = x.createLinearGradient(0, 0, 0, 48); g.addColorStop(0, '#a9bccd'); g.addColorStop(0.55, '#8a9aa8'); g.addColorStop(0.56, '#4a4f55'); g.addColorStop(1, '#2e3135'); x.fillStyle = g; x.fillRect(0, 0, 128, 48); }));
  const mirrors = [], mirR = [], mirC = []; for (const [set, cl] of [[mirR, false], [mirC, true]]) for (const o of ckMirSpots(spec, cl)) { const gg = o.k === 'round' ? new THREE.CircleGeometry(1, 22) : new THREE.PlaneGeometry(2, 2);
      const f = Math.min(1, (o.rx * 844) / (o.ry * 390) / 3.6) /* the part of its half of the rear view that fits this glass's shape (the half is 3.6:1), nearest straight behind */, uv = gg.attributes.uv; for (let q = 0; q < uv.count; q++) { const u0 = uv.getX(q); uv.setX(q, o.s < 0 ? 0.5 + 0.5 * f * (1 - u0) : 0.5 - 0.5 * f * u0); } uv.needsUpdate = true;
      const m = new THREE.Mesh(gg, bm({ map: mirTex, color: 0xd8dde2 })); m.scale.set(2 * o.rx, 2 * o.ry, 1); m.position.set(2 * o.x - 1, 2 * o.y - 1, 0.001); m.renderOrder = 34.5; m.userData.side = o.s; m.visible = false; lay.add(m); set.push(m); mirrors.push(m); }
  /* instruments: positions in half-height units of the dash group (uniform scale) */
  const dials = id === 'alfa158' ? [[0.16, -0.02, 0.32, 'rev'], [-0.5, 0.04, 0.16, 'g'], [-0.2, 0.24, 0.1, 'g'], [-0.5, -0.3, 0.09, 'g'], [0.7, 0.06, 0.11, 'g'], [-0.84, -0.06, 0.09, 'g']] /* s30r: the Alfetta dash (photos): the big rev counter, oil / water / fuel gauges */ : type === 'wood' ? [[0, 0, 0.3, 'rev'], [-0.55, -0.06, 0.15, 'g'], [0.55, -0.06, 0.15, 'g'], [-0.86, -0.1, 0.11, 'g'], [0.86, -0.1, 0.11, 'g']]
    : type === 'leather' ? [[0, 0, 0.26, 'rev'], [-0.46, -0.05, 0.13, 'g'], [0.46, -0.05, 0.13, 'g'], [-0.72, -0.09, 0.1, 'g']]
    : type === 'suede' ? [[0, 0.02, 0.22, 'rev'], [-0.4, -0.04, 0.11, 'g'], [0.4, -0.03, 0.12, 'lcd']]
    : type === 'btn' ? [[0, 0.02, 0.24, 'lcd'], [-0.38, -0.02, 0.1, 'g']] : [];
  let dash = null; const needles = [];
  if (dials.length) { const DW = type === 'wood' ? 1.05 : 0.9, DH = type === 'wood' ? 0.42 : 0.36; dash = new THREE.Group(); g.add(dash);
    const dm = new THREE.Mesh(new THREE.PlaneGeometry(2 * DW, 2 * DH), bm({ map: ckTex(ckDashCanvas(spec, type, dials, DW, DH)) })); dm.renderOrder = 31; dash.add(dm);
    for (const d of dials) { if (d[3] === 'lcd') continue; const nm = new THREE.Mesh(new THREE.PlaneGeometry(d[2] * 0.06, d[2] * 0.9).translate(0, d[2] * 0.36, 0), bm({ color: id === 'alfa158' ? 0xf4f4f4 : era < 1960 ? 0x111111 : d[3] === 'rev' ? 0xff7a1a : 0xf0f0f0 }));
      nm.position.set(d[0], d[1], 0.001); nm.renderOrder = 32; dash.add(nm); needles.push({ m: nm, rev: d[3] === 'rev', ph: Math.random() });
      const cap = new THREE.Mesh(new THREE.CircleGeometry(d[2] * 0.09, 12), bm({ color: 0x222222 })); cap.position.set(d[0], d[1], 0.002); cap.renderOrder = 32.5; dash.add(cap); }
    dash.userData = { DW, DH }; }
  /* the wheel */ const S = type === 'carbon' ? 0.85 : type === 'wood' ? 1.0 : type === 'leather' ? 0.84 : 0.8;
  const tilt = new THREE.Group(), wheel = new THREE.Group(); tilt.add(wheel); g.add(tilt);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2 * S, 2 * S), bm({ map: ckTex(ckWheelCanvas(spec, type, S)), alphaTest: 0.04 })); face.renderOrder = 35; wheel.add(face);
  /* carbon wheels: the display and shift lights (redrawn a few times a second) */ let lcd = null, leds = null;
  if (type === 'carbon' || type === 'btn' || type === 'suede') { const lc = document.createElement('canvas'); lc.width = 192; lc.height = 96; const lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace;
    const w = S * 0.98, h = S * 0.62, dw = id === 'mp413' ? 0.2 : 0.27;
    const lm = new THREE.Mesh(new THREE.PlaneGeometry(type === 'carbon' ? 2 * w * dw * 0.92 : 0.36, type === 'carbon' ? h * 0.34 : 0.17), bm({ map: lt })); lm.renderOrder = 36;
    if (id === 'rb9') { lm.geometry.dispose(); lm.geometry = new THREE.PlaneGeometry(S * 0.34, S * 0.1); lm.position.set(0, S * 0.155, 0.001); wheel.add(lm); } /* s30t: the RB9's display */ else if (id === 'r25') { lm.geometry.dispose(); lm.geometry = new THREE.PlaneGeometry(S * 0.42, S * 0.21); lm.position.set(0, S * 0.295, 0.001); wheel.add(lm); } /* s30r: the R25's LCD */ else
    if (type === 'carbon' && (id === 'f2004' || id === 'f2002')) { lm.geometry.dispose(); lm.geometry = new THREE.PlaneGeometry(S * 0.54, S * 0.3); lm.position.set(0, S * 0.37, 0.001); wheel.add(lm); } /* s30q: the big grey LCD top centre */
    else if (type === 'carbon') { lm.position.set(0, h * 0.34 - h * 0.19, 0.001); wheel.add(lm); } else if (dash) { const d = dials.find(q => q[3] === 'lcd'); lm.position.set(d[0], d[1], 0.002); lm.renderOrder = 32; dash.add(lm); }
    lcd = { c: lc, t: lt, k: '', m: lm };
    if (type === 'carbon' && id !== 'mp413') { leds = new THREE.InstancedMesh(new THREE.CircleGeometry(S * 0.018, 10), bm({ color: 0xffffff }), 11); const m4 = new THREE.Matrix4(), c0 = new THREE.Color(0x1a1a1a);
      const fl4 = id === 'f2004' || id === 'f2002'; for (let i = 0; i < 11; i++) { if (id === 'rb9') m4.makeTranslation((i - 5) * S * 0.033, S * 0.222, 0.002); /* s30t */ else if (id === 'r25') m4.makeTranslation((i - 5) * S * 0.07, S * 0.48, 0.002); /* s30r: the R25's LED row over the screen */ else if (fl4) m4.makeTranslation(i < 5 ? S * (-0.52 + i * 0.042) : S * (0.33 + (i - 5) * 0.036), S * 0.51, 0.002); else m4.makeTranslation((i - 5) * S * 0.05, h * 0.42, 0.002); leds.setMatrixAt(i, m4); leds.setColorAt(i, c0); } /* s30q: the F2004's LED strips in the top corners */ leds.frustumCulled = false; leds.renderOrder = 36; wheel.add(leds); } }
  /* gloves */ const gcol = id === 'rb9' ? '#23264f' /* s30t */ : id === 'r25' ? '#f2c400' /* s30r: yellow gloves as in the onboard */ : era < 1960 ? '#7b4a26' : era < 1970 ? '#5a3a24' : id === 'mp44' ? '#c8141c' : id === 'mp42' || id === 'mp413' ? '#e8e8e8' : id === 'f2002' || id === 'f2004' ? '#c41010' : era < 1990 ? '#222' : '#1c1c1e';
  const gl = []; for (const s of [-1, 1]) { const gk = id === 'rb9' || id === 'r25' || id === 'f2004' || id === 'f2002' || id === 'mp44' ? 1.6 : 1, gm = new THREE.Mesh(new THREE.PlaneGeometry(S * 0.3 * gk, S * 0.375 * gk), bm({ map: ckTex(ckGloveCanvas(gcol, s, id === 'rb9' || id === 'r25' || id === 'f2004' || id === 'f2002' || id === 'mp44')) })); gm.renderOrder = 37;
    if (type === 'carbon') gm.position.set(s * S * (id === 'rb9' ? 0.9 : id === 'r25' || id === 'f2004' || id === 'f2002' ? 0.84 : 0.88), -S * (id === 'r25' || id === 'rb9' ? 0.08 : id === 'f2004' || id === 'f2002' ? 0.02 : 0.2), 0.003); else if (id === 'mp44') { /* s30q: gripping the rim at 9 and 3 o'clock */ gm.position.set(s * S * 0.84, -S * 0.12, 0.003); gm.rotation.z = -s * 0.2; } else { const a = (90 - (type === 'wood' ? 52 : 62)) * Math.PI / 180; gm.position.set(s * S * 0.93 * Math.cos(a), S * 0.93 * Math.sin(a) - S * 0.08, 0.003); gm.rotation.z = -s * (type === 'wood' ? 0.55 : 0.4); }
    wheel.add(gm); gl.push(gm); }
  g.traverse(o => { if (o.material) o.frustumCulled = false; });
  const U = g.userData = { classic: id, type, wheel, tilt, dash, lay, layR, layC, lcd, leds, needles, gloves: gl, sw: 0, _lk: '', _t: 0, mirrors, mirTex, /* s30v */
    /* where everything sits on the screen (Real: the wheel's top ~43% up from the bottom, like the 2026 Real wheel; Clear: smaller and lower) */
    layout(clr, vfov, asp) { const key = (clr ? 'c' : 'r') + vfov.toFixed(2) + ':' + asp.toFixed(3); if (U._lk === key) return; U._lk = key;
      const d = 0.9, tv = Math.tan(vfov * Math.PI / 360), u = d * tv; layR.visible = !clr; layC.visible = clr; mirR.forEach(m => { m.visible = !clr; }); mirC.forEach(m => { m.visible = clr; }); /* s30v */ if (cowR) { cowR.visible = !clr; cowC.visible = clr; } lay.position.set(0, 0, -d); lay.scale.set(u * asp, u, 1);
      gl.forEach(m => { m.visible = !clr; });
      const fb = !clr ? CK_FARBACK[id] : null /* s30u */, fer = id === 'f2004' || id === 'f2002' || id === 'r25' || id === 'rb9' /* s30r */, top = (clr ? (fer ? 0.33 : 0.26) : (id === 'alfa158' ? 0.33 : type === 'wood' ? 0.37 : type === 'carbon' ? (fer ? 0.54 : 0.38) : type === 'suede' || type === 'btn' ? (id === 'mp44' ? 0.55 : 0.39) : 0.35)) - (fb ? fb[0] : 0), sc = (clr ? 0.72 : (type === 'wood' ? 0.92 : type === 'carbon' ? (id === 'f2004' || id === 'f2002' ? 1.02 : 1.02) : type === 'suede' || type === 'btn' ? (id === 'mp44' ? 0.86 : 0.95) : 0.88)) * (fb ? fb[1] : 1), Rv = type === 'carbon' ? S * 0.62 * sc : S * 0.93 * sc, cy = (2 * top - 1) - Rv;
      tilt.position.set(0, cy * u, -d); tilt.scale.setScalar(u * sc); tilt.rotation.x = 0;
      if (dash) { const DH = dash.userData.DH, dsc = (clr ? 0.62 : 0.74) * (fb ? fb[2] : 1), dtop = (clr ? 0.16 : (id === 'alfa158' ? 0.19 : type === 'wood' ? 0.24 : 0.22)) - (fb && fb[3] ? fb[3] : 0); dash.position.set(0, ((2 * dtop - 1) - DH * dsc) * u, -d - 0.002); dash.scale.setScalar(u * dsc); } },
    tick(P, kmh, rpm, gear, dt, now) { const lock = (95 - 55 * Math.max(0, Math.min(1, (kmh - 90) / 210))) * Math.PI / 180 * (type === 'wood' ? 0.75 : type === 'carbon' ? 0.75 : 0.85); /* old big wheels: slow racks, less wheel turn shown so the road stays clear */
      const tgt = -(P.steer || 0) * lock; U.sw += (tgt - U.sw) * Math.min(1, dt * 14); wheel.rotation.z = U.sw;
      const R0 = spec.s.rpm || 10000, f = Math.max(0, Math.min(1.05, (rpm || 0) / (R0 * 1.04)));
      for (const n of needles) { const a0 = Math.PI * 1.25, a1 = -Math.PI * 0.25; let v = n.rev ? f * (R0 * 1.04 / 1000) / (Math.round(R0 / 1000) + 1) : 0.55 + 0.03 * Math.sin(now / 900 + n.ph * 6); v = Math.max(0, Math.min(1, v)); n.m.rotation.z = (a0 + (a1 - a0) * v) - Math.PI / 2; }
      U._t += dt; if (lcd && U._t > 0.12) { U._t = 0; const key = gear + '|' + Math.round(kmh / 2) + '|' + Math.round(f * 20); if (key !== lcd.k) { lcd.k = key; const x = lcd.c.getContext('2d'), w = lcd.c.width, h = lcd.c.height;
        const lg = id === 'f2004' || id === 'f2002'; x.fillStyle = lg ? '#a7b0a5' : type === 'carbon' && era >= 2009 ? '#05080c' : '#0a1610'; x.fillRect(0, 0, w, h); const fg = lg ? '#1a1d1a' : type === 'carbon' && era >= 2009 ? '#e8f2ff' : '#ff8c1a';
        x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'bold 62px Arial'; x.fillText(gear ? String(gear) : 'N', w * 0.27, h * 0.54);
        x.font = 'bold 30px Arial'; x.fillText(String(Math.round(kmh)), w * 0.72, h * 0.36); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(w * 0.5, h * 0.68, w * 0.44, h * 0.16); x.fillStyle = f > 0.93 ? '#ff3030' : '#3ad46a'; x.fillRect(w * 0.5, h * 0.68, w * 0.44 * Math.min(1, f), h * 0.16); lcd.t.needsUpdate = true; } }
      if (leds) { const n = Math.round(Math.max(0, (f - 0.62) / 0.34) * 11), fl = f > 0.97 && (now % 160) < 80, c = U._c || (U._c = new THREE.Color());
        for (let i = 0; i < 11; i++) { c.set(i < n && !fl ? (i < 4 ? 0x23d24a : i < 8 ? 0xff2a2a : 0x2a6aff) : fl ? 0x2a6aff : 0x1a1a1a); leds.setColorAt(i, c); } leds.instanceColor.needsUpdate = true; } } };
  ckCache.set(id, g); return g; }
