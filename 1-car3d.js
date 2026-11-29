// F1 Drive — s22: detailed 2026 F1 car. Body = merged low-poly parts with a per-team livery atlas (side + top projection),
// three LODs (hi ≤ ~32 m, mid ≤ ~100 m, low beyond), per-driver decals (numbers, code, flag), instanced wheels with sidewall markings.
import * as THREE from './three.module.min.js?v=s31d7';
import { makeHelmet } from './helmet3d.js?v=s31d7';

// base colours per team (used for solid parts and by other modules: cockpit mirrors, etc.)
export const LIVERY = {
  mclaren:  { body:'#FF8000', pod:'#202227', cover:'#202227', fin:'#FF8000', wing:'#FF8000', flap:'#FF8000', plate:'#FF8000', stripe:'#202227', num:'#202227', numStroke:'rgba(255,255,255,0.85)', finStyle:'plain', halo:'#202227', mirror:'#0E5C55', wheel:'#3d8fb5', gloss:90 },
  ferrari:  { body:'#E8102E', pod:'#E8102E', cover:'#E8102E', fin:'#E8102E', wing:'#E8102E', flap:'#E8102E', plate:'#E8102E', stripe:'#FFFFFF', num:'#FFFFFF', extra:'#FFE300', halo:'#E8102E', mirror:'#E8102E', gloss:110 },
  redbull:  { body:'#1E2C72', pod:'#1E2C72', cover:'#1E2C72', fin:'#1E2C72', wing:'#111216', flap:'#1E2C72', plate:'#1E2C72', stripe:'#D8102E', num:'#D8102E', numStroke:'#FFFFFF', finStyle:'plain', extra:'#FFD400', halo:'#1E2C72', mirror:'#1E2C72', gloss:115 },
  mercedes: { body:'#BFC4C8', pod:'#121214', cover:'#BFC4C8', fin:'#121214', wing:'#121214', flap:'#00D7B6', plate:'#121214', stripe:'#00D7B6', num:'#FFFFFF', halo:'#121214', mirror:'#121214', gloss:95 },
  aston:    { body:'#0B4D3F', pod:'#0B4D3F', cover:'#0B4D3F', fin:'#0B4D3F', wing:'#0E1512', flap:'#7FD3F5', plate:'#0E1512', stripe:'#CEDC00', num:'#FFFFFF', halo:'#0B4D3F', mirror:'#0B4D3F', gloss:35 },
  alpine:   { body:'#0A55A8', pod:'#0A55A8', cover:'#121214', fin:'#FF87BC', wing:'#121214', flap:'#FF87BC', plate:'#0A55A8', stripe:'#FF87BC', num:'#FFFFFF', halo:'#121214', mirror:'#0A55A8', gloss:90 },
  williams: { body:'#1449B8', pod:'#1449B8', cover:'#0F1012', fin:'#1449B8', wing:'#1449B8', flap:'#FFFFFF', plate:'#1449B8', stripe:'#E4002B', num:'#FFFFFF', halo:'#0F1012', mirror:'#1449B8', gloss:105 },
  rb:       { body:'#F2F4F7', pod:'#F2F4F7', cover:'#1634CB', fin:'#F2F4F7', wing:'#1634CB', flap:'#F2F4F7', plate:'#1634CB', stripe:'#E30613', num:'#1634CB', halo:'#1634CB', mirror:'#F2F4F7', gloss:95 },
  haas:     { body:'#F0F0F0', pod:'#F0F0F0', cover:'#F0F0F0', fin:'#E0001B', wing:'#151517', flap:'#E0001B', plate:'#151517', stripe:'#E0001B', num:'#151517', halo:'#151517', mirror:'#F0F0F0', gloss:95 },
  audi:     { body:'#A7A9AC', pod:'#A7A9AC', cover:'#17181A', fin:'#17181A', wing:'#17181A', flap:'#17181A', plate:'#17181A', stripe:'#F0412D', num:'#F0412D', numStroke:'rgba(0,0,0,.6)', finStyle:'plain', halo:'#A7A9AC', mirror:'#A7A9AC', gloss:70 },
  cadillac: { body:'#F2F2F0', pod:'#0D0D0F', cover:'#F2F2F0', fin:'#0D0D0F', wing:'#0D0D0F', flap:'#0D0D0F', plate:'#F2F2F0', stripe:'#0D0D0F', num:'#0D0D0F', numStroke:'rgba(255,255,255,.9)', finStyle:'plain', halo:'#F2F2F0', mirror:'#0D0D0F', wheel:'#e9e9e7', gloss:105 },
};
export const NUMBERS = { NOR:1, PIA:81, LEC:16, HAM:44, VER:3, HAD:6, RUS:63, ANT:12, ALO:14, STR:18, GAS:10, COL:43, SAI:55, ALB:23, LAW:30, LIN:41, OCO:31, BEA:87, HUL:27, BOR:5, PER:11, BOT:77 };
if (typeof window !== 'undefined') window.F1Car = { NUMBERS }; /* s24a: the number guard in the My Driver panel reads it */
const CARBON = '#1b1b1f', DARK = '#0b0b0d', TI = '#5b5e66', LED = '#ff2a2a';
const COMPOUND = ['#E10600', '#FFD200', '#F2F2F2'];
const WHITE = '#ffffff';

const tkey = team => team.own ? team.id + '~' + [team.c1, team.c2, team.c3, team.liv, team.name].join('~') : team.id; /* s25: a player-made 12th team repaints when its colours / template change */
export function liveryFor(team) {
  const L = LIVERY[team.id]; if (L) return L;
  if (team.own) { const c3 = team.c3 || '#111111'; return { body: team.c1, pod: team.liv === 'split' ? team.c2 : team.c1, cover: team.c1, fin: team.c2, wing: c3, flap: team.c2, plate: team.c2, stripe: team.c2, num: '#FFFFFF', halo: c3, mirror: team.c1, gloss: 85 }; }
  return { body: team.c1, pod: team.c1, cover: team.c1, fin: team.c2, wing: '#151517', flap: team.c2, plate: team.c1, stripe: team.c2, num: '#FFFFFF', halo: '#151517', mirror: team.c1, gloss: 80 };
}

// ---------- livery atlas: 1024 x 768 — right side (rows 0-255), left side (256-511), top view (512-767) ----------
// s24a: real 2026 overhangs. The body is designed in 'design' x; warpX maps it to the real car: the axles stay put (1.62 / -1.78), the front overhang
// stretches to the real 1.52 m (nose/wing tip at 3.14) and the rear overhang shrinks to the real 0.73 m (rear-wing trailing edge at -2.51), measured on
// the side-on Austria photos (cand/index.json: hubs 1712 px apart = 3.4 m wheelbase). The atlas is in real x, so the photo liveries line up.
const KF = 1.40, KR = 0.68; /* s27b: front overhang 1.40 m to the wing's leading edge, rear 0.76 m (side-on photos; s24a had 1.333 / 0.61 = 1.31 / 0.69 m) */
/* s27b: between the axles too. Measured on the same side-on photos (all 11 teams agree within ~5 cm): the helmet sits 1.35 m behind the front axle and 2.05 m
   ahead of the rear one (the s24a body had it 1.82 / 1.58), the sidepod inlet ~0.75 m and the airbox ~1.75 m behind the front axle. So design x -0.2 (helmet)
   maps to real 0.27; the front part shrinks (x0.742), the rear part stretches (x1.297); the axles stay put. Smooth 0.25 m blend at the knee. */
const WA = -0.2, WR = 0.27, K1 = (1.62 - WR) / (1.62 - WA), K2 = (WR + 1.78) / (WA + 1.78), WB = 0.25;
function warpMid(x) { const d = x - WA; if (d >= WB) return WR + d * K1; if (d <= -WB) return WR + d * K2;
  const t = (d + WB) / (2 * WB); return WR - WB * K2 + (d + WB) * K2 + (K1 - K2) * 2 * WB * (t * t * t - t * t * t * t / 2); } /* the integral of the smoothstep-blended slope */
function warpK(x) { if (x > 1.62) return KF; if (x < -1.78) return KR; const d = x - WA; if (d >= WB) return K1; if (d <= -WB) return K2; const t = (d + WB) / (2 * WB); return K2 + (K1 - K2) * t * t * (3 - 2 * t); }
export function warpX(x) { return x > 1.62 ? 1.62 + (x - 1.62) * KF : x < -1.78 ? -1.78 + (x + 1.78) * KR : warpMid(x); }
const AW = 1024, AH = 768, X0 = -2.75, XS = AW / 6.0, YS = 256 / 1.2, ZS = 128;
const uvSolid = [0.004, 0.83], uvWhite = [1 - 5 / 1024, 5 / 768]; /* s29m: a white dot the photo liveries never cover (the T-cam keeps its own colour on the photo-livery cars) */
function uvFor(x, y, z, proj) { // proj: 0 right, 1 left, 2 top
  const u = Math.min(1, Math.max(0, (x - X0) / 6));
  if (proj === 2) { const zz = Math.min(1, Math.max(-1, z)); return [u, (128 - zz * ZS) / AH]; }
  const yy = Math.min(1.2, Math.max(0, y)) * YS; return [u, ((proj === 0 ? 512 : 256) + yy) / AH];
}

// painter in car coordinates (metres): x forward, y up (side views), z right (top view)
function painter(ctx) {
  const px = x => (warpX(x) - X0) * XS, pyS = (y, s) => (s > 0 ? 256 : 512) - y * YS, pyT = z => 640 + z * ZS;
  const D = {
    ctx,
    base(c) { ctx.fillStyle = c; ctx.fillRect(0, 0, AW, AH); },
    // side polygon on both sides; pts [[x,y],...]
    sp(pts, c, only) { for (const s of [1, -1]) { if (only && only !== s) continue; ctx.fillStyle = c; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(px(p[0]), pyS(p[1], s)) : ctx.moveTo(px(p[0]), pyS(p[1], s))); ctx.closePath(); ctx.fill(); } },
    // side band between two curves y0(x) .. y1(x), x from a to b
    sband(a, b, f0, f1, c) { const pts = []; for (let i = 0; i <= 24; i++) { const x = a + (b - a) * i / 24; pts.push([x, f0(x)]); } for (let i = 24; i >= 0; i--) { const x = a + (b - a) * i / 24; pts.push([x, f1(x)]); } D.sp(pts, c); },
    // top polygon, mirrored to the other side unless half = false; pts [[x,z],...]
    tp(pts, c, mirror = true) { for (const m of mirror ? [1, -1] : [1]) { ctx.fillStyle = c; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(px(p[0]), pyT(p[1] * m)) : ctx.moveTo(px(p[0]), pyT(p[1] * m))); ctx.closePath(); ctx.fill(); } },
    tband(a, b, f0, f1, c) { const pts = []; for (let i = 0; i <= 24; i++) { const x = a + (b - a) * i / 24; pts.push([x, f0(x)]); } for (let i = 24; i >= 0; i--) { const x = a + (b - a) * i / 24; pts.push([x, f1(x)]); } D.tp(pts, c, false); },
    // both: same polygon painted on the sides (by y) — helper for whole-car zones: a region of x with everything above / below a line
    zoneAbove(a, b, f, c) { D.sband(a, b, f, () => 1.3, c); },
    zoneBelow(a, b, f, c) { D.sband(a, b, () => -0.1, f, c); },
    // a logo drawn by fn(ctx, w, h) into a box centred at (x,y) on each side (flipped on the left so it reads correctly)
    sLogo(x, y, wM, hM, fn) { for (const s of [1, -1]) { const w = wM * XS, h = hM * YS; ctx.save(); ctx.translate(px(x), pyS(y, s)); if (s < 0) ctx.scale(-1, 1); ctx.translate(-w / 2, -h / 2); fn(ctx, w, h); ctx.restore(); } },
    st(text, x, y, hM, c, o = {}) { D.sLogo(x, y, o.w || 2, hM, (g, w, h) => { g.fillStyle = c; g.font = (o.f || 'italic 900') + ' ' + Math.round(h * (o.k || 0.92)) + 'px ' + (o.ff || 'Arial, sans-serif'); g.textAlign = 'center'; g.textBaseline = 'middle'; if (o.stroke) { g.lineWidth = o.stroke; g.strokeStyle = o.sc || '#000'; g.strokeText(text, w / 2, h / 2 + h * 0.05, w); } g.fillText(text, w / 2, h / 2 + h * 0.05, w); }); },
    // top logo centred at (x,z), reading from behind the car (letters point forward); w along z, h along x (metres)
    tLogo(x, z, wM, hM, fn, front) { const w = wM * ZS, h = hM * XS; ctx.save(); ctx.translate(px(x), pyT(z)); ctx.rotate(front && front !== 'rear' ? -Math.PI / 2 : Math.PI / 2); /* s24a: front = reads from in front (front-wing sponsors); 'rear' = reads from behind (rear-wing elements) */ if (front === 'rear') ctx.scale(1, -1); ctx.translate(-w / 2, -h / 2); fn(ctx, w, h); ctx.restore(); },
    tt(text, x, z, wM, hM, c, o = {}) { D.tLogo(x, z, wM, hM, (g, w, h) => { g.fillStyle = c; g.font = (o.f || 'italic 900') + ' ' + Math.round(h * (o.k || 0.9)) + 'px ' + (o.ff || 'Arial, sans-serif'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + h * 0.05, w); }, o.front); },
    fin(c) { const ct = [[-0.3, 0.76], [-0.75, 0.82], [-1.2, 0.7], [-1.7, 0.55], [-2.15, 0.44], [-2.45, 0.36]], top = x => { for (let i = 0; i < ct.length - 1; i++) if (x <= ct[i][0] && x >= ct[i + 1][0]) { const t = (x - ct[i][0]) / (ct[i + 1][0] - ct[i][0]); return ct[i][1] + t * (ct[i + 1][1] - ct[i][1]) + 0.01; } return 0.36; };
      D.sband(-2.4, -1.22, top, () => 1.2, c); },
    pattern(fn, alpha) { ctx.save(); ctx.globalAlpha = alpha; fn(ctx); ctx.restore(); },
    // s24a: front-wing endplates paint 0.6 m higher in the side view (a free part of the atlas): ep = polygon, ept = text, epl = logo, in the endplate's own x / y
    ep(pts, c) { D.sp(pts.map(p => [p[0], p[1] + 0.6]), c); D._fep = 1; },
    ept(text, x, y, hM, c, o) { D.st(text, x, y + 0.6, hM, c, o); },
    epl(x, y, wM, hM, fn) { D.sLogo(x, y + 0.6, wM, hM, fn); },
    // s24a: rear-wing main plane (x -2.5 .. -2.86) and flap (x -2.82 .. -3.1) are painted from the top view: rw = band across the whole span
    rw(a, b, c) { D.tp([[a, 0], [b, 0], [b, 1], [a, 1]], c); D._rw = 1; },
    // generic text with a box behind it (sponsor patches)
    stb(text, x, y, wM, hM, bg, c, o = {}) { D.sLogo(x, y, wM, hM, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = c; g.font = (o.f || '900') + ' ' + Math.round(h * (o.k || 0.7)) + 'px ' + (o.ff || 'Arial, sans-serif'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + h * 0.05, w * 0.92); }); },
    ttb(text, x, z, wM, hM, bg, c, o = {}) { D.tLogo(x, z, wM, hM, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = c; g.font = (o.f || '900') + ' ' + Math.round(h * (o.k || 0.7)) + 'px ' + (o.ff || 'Arial, sans-serif'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + h * 0.05, w * 0.92); }); },
  };
  return D;
}
// ---- logos (drawn into a w x h box) ----
const LOGO = {
  redbull(g, w, h) { // yellow sun + two charging red bulls
    g.fillStyle = '#FFC906'; g.beginPath(); g.ellipse(w * 0.5, h * 0.52, h * 0.3, h * 0.3, 0, 0, 7); g.fill();
    g.fillStyle = '#E30613';
    for (const s of [-1, 1]) { g.save(); g.translate(w * 0.5 + s * w * 0.2, h * 0.58); g.scale(-s, 1); g.beginPath(); g.moveTo(-w * 0.2, h * 0.12); g.quadraticCurveTo(-w * 0.16, -h * 0.22, w * 0.05, -h * 0.2); g.lineTo(w * 0.12, -h * 0.36); g.lineTo(w * 0.1, -h * 0.16); g.quadraticCurveTo(w * 0.2, -h * 0.05, w * 0.12, h * 0.1); g.lineTo(w * 0.05, h * 0.28); g.lineTo(w * 0.0, h * 0.1); g.lineTo(-w * 0.12, h * 0.14); g.lineTo(-w * 0.16, h * 0.3); g.closePath(); g.fill(); g.restore(); }
  },
  ford(g, w, h) { g.fillStyle = '#133A7C'; g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.48, h * 0.44, 0, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, h * 0.06); g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.43, h * 0.37, 0, 0, 7); g.stroke();
    g.fillStyle = '#fff'; g.font = 'italic bold ' + Math.round(h * 0.55) + 'px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Ford', w / 2, h * 0.54, w * 0.8); },
  mastercard(g, w, h) { const r = h * 0.42; g.fillStyle = '#EB001B'; g.beginPath(); g.arc(w / 2 - r * 0.55, h / 2, r, 0, 7); g.fill(); g.fillStyle = '#F79E1B'; g.beginPath(); g.arc(w / 2 + r * 0.55, h / 2, r, 0, 7); g.fill();
    g.fillStyle = '#FF5F00'; g.beginPath(); g.ellipse(w / 2, h / 2, r * 0.42, r * 0.82, 0, 0, 7); g.fill(); },
  star(g, w, h, col) { const r = Math.min(w, h) * 0.45, cx = w / 2, cy = h / 2; g.strokeStyle = col || '#C9CED3'; g.lineWidth = r * 0.12; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.fillStyle = col || '#C9CED3';
    for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + k * Math.PI * 2 / 3; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.95, cy + Math.sin(a) * r * 0.95); g.lineTo(cx + Math.cos(a + 1.75) * r * 0.16, cy + Math.sin(a + 1.75) * r * 0.16); g.lineTo(cx + Math.cos(a - 1.75) * r * 0.16, cy + Math.sin(a - 1.75) * r * 0.16); g.fill(); } },
  rings(g, w, h, col) { const r = h * 0.36; g.strokeStyle = col || '#fff'; g.lineWidth = h * 0.09; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(w / 2 + (k - 1.5) * r * 1.35, h / 2, r, 0, 7); g.stroke(); } },
  hp(g, w, h) { const r = Math.min(w, h) * 0.45; g.fillStyle = '#024AD8'; g.beginPath(); g.arc(w / 2, h / 2, r, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = 'italic bold ' + Math.round(r * 1.15) + 'px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('hp', w / 2, h / 2 + r * 0.05); },
  shield(g, w, h) { g.fillStyle = '#FFE300'; g.beginPath(); g.moveTo(w * 0.2, h * 0.08); g.lineTo(w * 0.8, h * 0.08); g.lineTo(w * 0.8, h * 0.6); g.quadraticCurveTo(w * 0.8, h * 0.85, w * 0.5, h * 0.95); g.quadraticCurveTo(w * 0.2, h * 0.85, w * 0.2, h * 0.6); g.fill();
    g.fillStyle = '#009246'; g.fillRect(w * 0.2, h * 0.08, w * 0.2, h * 0.1); g.fillStyle = '#fff'; g.fillRect(w * 0.4, h * 0.08, w * 0.2, h * 0.1); g.fillStyle = '#CE2B37'; g.fillRect(w * 0.6, h * 0.08, w * 0.2, h * 0.1);
    g.fillStyle = '#111'; g.beginPath(); g.moveTo(w * 0.42, h * 0.8); g.lineTo(w * 0.45, h * 0.45); g.lineTo(w * 0.35, h * 0.35); g.lineTo(w * 0.5, h * 0.25); g.lineTo(w * 0.62, h * 0.38); g.lineTo(w * 0.55, h * 0.5); g.lineTo(w * 0.6, h * 0.8); g.fill(); },
  shell(g, w, h) { const r = Math.min(w, h) * 0.45; g.fillStyle = '#FBCE07'; g.beginPath(); g.arc(w / 2, h * 0.58, r, Math.PI, 0); g.lineTo(w / 2 + r * 0.3, h * 0.95); g.lineTo(w / 2 - r * 0.3, h * 0.95); g.closePath(); g.fill(); g.strokeStyle = '#DD1D21'; g.lineWidth = r * 0.12; g.stroke();
    for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(w / 2, h * 0.9); g.lineTo(w / 2 + k * r * 0.4, h * 0.58 - r * 0.8 * Math.cos(k * 0.35)); g.stroke(); } },
  cadillac(g, w, h) { const pts = [[0.5, 0.04], [0.9, 0.18], [0.84, 0.72], [0.5, 0.98], [0.16, 0.72], [0.1, 0.18]]; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0] * w, p[1] * h) : g.moveTo(p[0] * w, p[1] * h)); g.closePath(); g.fillStyle = '#111'; g.fill(); g.strokeStyle = '#C8A765'; g.lineWidth = Math.max(1, w * 0.05); g.stroke();
    const cols = ['#C8A765', '#B8102E', '#1E3A8A', '#E8E8E8']; for (let k = 0; k < 4; k++) { g.fillStyle = cols[k]; g.fillRect(w * (0.22 + (k % 2) * 0.29), h * (0.24 + (k >> 1) * 0.3), w * 0.26, h * 0.26); } },
  aston(g, w, h, col) { g.strokeStyle = col || '#fff'; g.lineWidth = h * 0.07; for (const s of [-1, 1]) { g.beginPath(); for (let k = 0; k < 5; k++) { g.moveTo(w / 2 + s * w * 0.06, h * (0.3 + k * 0.1)); g.lineTo(w / 2 + s * w * (0.48 - k * 0.07), h * (0.22 + k * 0.1)); } g.stroke(); }
    g.fillStyle = col || '#fff'; g.font = 'bold ' + Math.round(h * 0.2) + 'px Arial'; g.textAlign = 'center'; g.fillText('ASTON MARTIN', w / 2, h * 0.86, w * 0.55); },
  alpine(g, w, h) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w * 0.5, h * 0.06); g.lineTo(w * 0.9, h * 0.94); g.lineTo(w * 0.68, h * 0.94); g.lineTo(w * 0.5, h * 0.5); g.lineTo(w * 0.32, h * 0.94); g.lineTo(w * 0.1, h * 0.94); g.fill(); g.fillStyle = '#0A55A8'; g.beginPath(); g.moveTo(w * 0.5, h * 0.62); g.lineTo(w * 0.6, h * 0.94); g.lineTo(w * 0.4, h * 0.94); g.fill(); },
  williams(g, w, h, col) { g.strokeStyle = col || '#fff'; g.lineWidth = h * 0.14; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(w * 0.08, h * 0.15); g.lineTo(w * 0.3, h * 0.85); g.lineTo(w * 0.5, h * 0.35); g.lineTo(w * 0.7, h * 0.85); g.lineTo(w * 0.92, h * 0.15); g.stroke(); },
  tgr(g, w, h) { g.fillStyle = '#E0001B'; g.beginPath(); g.moveTo(0, h); g.lineTo(w * 0.22, 0); g.lineTo(w, 0); g.lineTo(w * 0.78, h); g.fill(); g.fillStyle = '#fff'; g.font = 'italic 900 ' + Math.round(h * 0.8) + 'px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TGR', w / 2, h * 0.55, w * 0.7); },
  bull(g, w, h) { // one charging bull (faces the car's nose), red with a yellow edge
    const P = [[0, 0.12], [0.08, 0.3], [0.12, 0.33], [0.35, 0.22], [0.6, 0.17], [0.72, 0.24], [0.8, 0.34], [0.9, 0.4], [0.96, 0.16], [0.995, 0.14], [0.96, 0.38], [1, 0.56], [0.9, 0.64], [0.82, 0.56], [0.79, 0.7], [0.9, 0.96], [0.82, 0.98], [0.69, 0.76], [0.6, 0.72], [0.44, 0.71], [0.3, 0.72], [0.13, 0.99], [0.04, 0.96], [0.17, 0.64], [0.1, 0.5], [0.07, 0.36], [0.03, 0.2]];
    g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0] * w, p[1] * h) : g.moveTo(p[0] * w, p[1] * h)); g.closePath(); g.lineJoin = 'round'; g.lineWidth = Math.max(1.5, h * 0.06); g.strokeStyle = '#FFD400'; g.stroke(); g.fillStyle = '#D8102E'; g.fill(); },
  bullTop(g, w, h) { g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); LOGO.bull(g, h, w); g.restore(); },
  mobil1(g, w, h) { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.font = '900 ' + Math.round(h * 0.78) + 'px Arial'; g.textBaseline = 'middle'; g.textAlign = 'left';
    const t1 = 'M', t2 = 'o', t3 = 'bil', x0 = w * 0.06; let x = x0; g.fillStyle = '#123E8F'; g.fillText(t1, x, h * 0.54); x += g.measureText(t1).width; g.fillStyle = '#E2231A'; g.fillText(t2, x, h * 0.54); x += g.measureText(t2).width; g.fillStyle = '#123E8F'; g.fillText(t3, x, h * 0.54); x += g.measureText(t3).width + h * 0.15;
    g.fillStyle = '#123E8F'; g.fillRect(x, h * 0.12, h * 0.7, h * 0.76); g.fillStyle = '#fff'; g.fillText('1', x + h * 0.14, h * 0.54); },
  twg(g, w, h, col) { g.strokeStyle = col || '#0D0D0F'; g.lineWidth = w * 0.1; g.strokeRect(w * 0.08, h * 0.08, w * 0.84, h * 0.84); g.beginPath(); g.moveTo(w * 0.25, h * 0.3); g.lineTo(w * 0.5, h * 0.75); g.lineTo(w * 0.75, h * 0.3); g.stroke(); },
  ifs(g, w, h) { const r = Math.min(w, h) * 0.45; g.fillStyle = '#0D0D0F'; g.beginPath(); g.arc(w / 2, h / 2, r, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = r * 0.12; for (let k = -2; k <= 2; k++) { g.beginPath(); g.ellipse(w / 2, h / 2, r * Math.abs(k) * 0.3 + 0.01, r, 0, 0, 7); g.stroke(); } },
  gemini(g, w, h) { const cx = w / 2, cy = h / 2, r = Math.min(w, h) * 0.48; const gr = g.createLinearGradient(0, h, w, 0); gr.addColorStop(0, '#1C7CF4'); gr.addColorStop(0.5, '#8C6CF0'); gr.addColorStop(1, '#F25A70');
    g.fillStyle = gr; g.beginPath(); g.moveTo(cx, cy - r); g.quadraticCurveTo(cx, cy, cx + r, cy); g.quadraticCurveTo(cx, cy, cx, cy + r); g.quadraticCurveTo(cx, cy, cx - r, cy); g.quadraticCurveTo(cx, cy, cx, cy - r); g.fill(); },
  visa(g, w, h, col) { g.fillStyle = col || '#1634CB'; g.font = 'italic 900 ' + Math.round(h * 0.95) + 'px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('VISA', w / 2, h * 0.55, w); g.fillStyle = '#F7B600'; g.fillRect(w * 0.08, h * 0.02, w * 0.12, h * 0.12); },
};

// ---------- team liveries (2026 race liveries, stylised; see the s22 notes for sources) ----------
const lowLine = (y1, y2) => x => x > 1.3 ? y1 : x > -0.6 ? y1 + (1.3 - x) / 1.9 * (y2 - y1) : y2 + (-0.6 - x) * 0.1;
/* s25: livery templates for the player's own 12th team (career team owner): c1 = main, c2 = accent, c3 = dark parts; the team name on the sidepod */
function ownPaint(D, L, team) {
  const c1 = team.c1 || '#fff', c2 = team.c2 || '#e10600', c3 = team.c3 || '#111', nm = String(team.name || '').toUpperCase(), tpl = team.liv || 'classic';
  D.base(c1);
  if (tpl === 'classic') { D.zoneBelow(-3.2, 2.8, lowLine(0.2, 0.3), c3); D.sband(-1.6, 2.9, x => 0.34 + Math.max(0, x - 1.4) * 0.05, x => 0.42 + Math.max(0, x - 1.4) * 0.05, c2); D.tp([[2.9, -0.05], [-1.4, -0.05], [-1.4, 0.05], [2.9, 0.05]], c2); }
  else if (tpl === 'split') { D.sp([[-3.2, -0.1], [-3.2, 1.3], [0.4, 1.3], [-0.6, -0.1]], c2); D.tp([[-3.2, -1], [0.1, -1], [0.1, 1], [-3.2, 1]], c2); D.zoneBelow(-3.2, 2.8, lowLine(0.14, 0.2), c3); }
  else if (tpl === 'stripes') { D.zoneBelow(-3.2, 2.8, lowLine(0.16, 0.24), c3); D.tp([[2.9, 0.06], [-2.4, 0.06], [-2.4, 0.16], [2.9, 0.16]], c2); D.tp([[2.9, -0.06], [-2.4, -0.06], [-2.4, -0.16], [2.9, -0.16]], c2); D.sband(-2.4, 2.9, () => 0.5, () => 0.56, c2); }
  else if (tpl === 'arrow') { D.zoneBelow(-3.2, 2.8, lowLine(0.18, 0.26), c3); D.sp([[2.6, 0.4], [1.2, 0.85], [0.2, 0.85], [1.4, 0.4], [0.2, 0.05], [1.2, 0.05]], c2); D.tp([[2.9, 0], [1.6, -0.35], [0.9, -0.35], [2.0, 0], [0.9, 0.35], [1.6, 0.35]], c2, false); }
  else if (tpl === 'fade') { for (let k = 0; k < 8; k++) { const a = 0.6 - k * 0.45; D.sp([[a, -0.1], [a, 1.3], [a - 0.45, 1.3], [a - 0.45, -0.1]], mix(c1, c2, (k + 1) / 8)); D.tp([[a, -1], [a - 0.45, -1], [a - 0.45, 1], [a, 1]], mix(c1, c2, (k + 1) / 8)); } D.zoneBelow(-3.2, 2.8, lowLine(0.12, 0.18), c3); }
  const dark = (() => { const c = new THREE.Color(c1); return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b > 0.6; })();
  D.st(nm, -0.2, 0.31, 0.11, dark ? '#111' : '#fff', { w: 1.1, f: 'italic 900' });
}
function mix(a, b, t) { const A = new THREE.Color(a), B = new THREE.Color(b); return '#' + A.lerp(B, t).getHexString(); }
const TEAM_PAINT = {
  redbull(D) { // s24a RB22 (the player's launch photos + Austria/Melbourne/Spa race photos): gloss racing blue with a faint jacquard, yellow nose front and airbox, one big red bull on the engine cover,
    // ORACLE on the sidepod and rear wing, red Red Bull wordmark, VISA on the front wing, Mobil 1 / Heineken 0.0 endplates, CARLYLE / 1Password / ROKT, Ford oval
    const BL = '#1E2C72', NV = '#0D1024', RD = '#D8102E', YE = '#FFD400';
    D.base(BL);
    D.pattern(g => { g.strokeStyle = '#3B50A8'; g.lineWidth = 1.2; for (let i = -800; i < 1900; i += 11) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 768, 768); g.stroke(); g.beginPath(); g.moveTo(i, 768); g.lineTo(i + 768, 0); g.stroke(); } }, 0.1);
    D.zoneBelow(-3.2, 2.8, x => x > 1.3 ? 0.15 : x > -0.6 ? 0.15 + (1.3 - x) / 1.9 * 0.09 : 0.24, NV);
    // yellow nose front (side + top), soft diagonal end
    D.sp([[2.9, 0], [2.9, 0.5], [2.02, 0.5], [2.2, 0.2], [2.35, 0]], YE); D.tp([[2.9, 0], [2.04, 0], [2.12, 0.2], [2.9, 0.2]], YE);
    D.sLogo(2.08, 0.25, 0.3, 0.12, LOGO.bull); D.tt('AT&T', 1.95, 0, 0.14, 0.05, '#fff', { f: 'bold' });
    D.sLogo(1.95, 0.32, 0.12, 0.07, (g, w, h) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect ? g.roundRect(0, 0, w, h, h * 0.3) : g.rect(0, 0, w, h); g.fill(); });  // nose number tile (decal draws the number)
    // airbox + roll hoop yellow, the big bull across the engine cover side, red 'Red Bull' wordmark low on the rear sidepod
    D.sp([[-0.36, 0.78], [-1.0, 0.8], [-1.25, 0.86], [-1.25, 1.1], [-0.36, 1.1]], YE); D.tp([[-0.36, 0], [-1.05, 0], [-1.05, 0.14], [-0.36, 0.16]], YE);
    D.sLogo(-1.12, 0.69, 1.05, 0.34, LOGO.bull); D.tLogo(-1.45, 0.36, 0.3, 0.6, LOGO.bullTop); D.tLogo(-1.45, -0.36, 0.3, 0.6, LOGO.bullTop);
    D.st('Red Bull', -1.42, 0.4, 0.09, RD, { w: 0.56, f: 'italic 900', stroke: 5, sc: '#fff' });
    D.st('ORACLE', -0.05, 0.31, 0.12, '#fff', { w: 1.05, f: '600' }); D.st('ROKT', 0.12, 0.6, 0.055, '#fff', { w: 0.22, f: '900' });
    D.st('CARLYLE', 0.95, 0.5, 0.05, '#fff', { w: 0.42, f: 'bold' }); D.st('1Password', 0.95, 0.42, 0.045, '#fff', { w: 0.4, f: 'bold' });
    D.st('CLEAR', -0.5, 0.17, 0.035, '#fff', { w: 0.2, f: 'bold' }); D.st('SIEMENS', -0.85, 0.17, 0.035, '#fff', { w: 0.25, f: 'bold' }); D.st('HEXAGON', -1.2, 0.17, 0.035, '#fff', { w: 0.25, f: 'bold' });
    D.sp([[-0.55, 0.47], [-0.98, 0.43], [-0.98, 0.5], [-0.55, 0.54]], '#6E7480'); D.pattern(g => { for (let k = 0; k < 7; k++) D.sp([[-0.57 - k * 0.06, 0.44], [-0.59 - k * 0.06, 0.44], [-0.59 - k * 0.06, 0.54], [-0.57 - k * 0.06, 0.54]], '#30343c'); }, 1); // sidepod cooling gills
    D.sLogo(-1.75, 0.5, 0.16, 0.07, LOGO.ford); D.st('RACING', -1.75, 0.44, 0.03, '#fff', { w: 0.15, f: 'bold' });
    D.tt('ORACLE', -0.3, 0.6, 0.4, 0.1, '#fff', { f: '600' }); D.tt('ORACLE', -0.3, -0.6, 0.4, 0.1, '#fff', { f: '600' }); D.tt('VISA', 0.05, 0, 0.14, 0.05, '#fff');
    // front wing: blue main plane with VISA, red flaps, Mobil 1 endplates
    D.tp([[2.52, 0.11], [2.8, 0.11], [2.8, 1.0], [2.52, 1.0]], RD); D.tp([[2.36, 0.11], [2.545, 0.11], [2.545, 1.0], [2.36, 1.0]], '#15161a'); D.tt('Red Bull', 2.59, 0.45, 0.36, 0.07, '#fff', { f: 'italic 900', front: 1 }); D.tt('Red Bull', 2.59, -0.45, 0.36, 0.07, '#fff', { f: 'italic 900', front: 1 });
    D.tt('VISA', 2.47, 0.5, 0.26, 0.06, '#fff', { f: 'italic 900', front: 1 }); D.tt('VISA', 2.47, -0.5, 0.26, 0.06, '#fff', { f: 'italic 900', front: 1 });
    D.ep([[1.95, 0.0], [2.8, 0.0], [2.8, 0.4], [1.95, 0.4]], BL); D.epl(2.34, 0.2, 0.36, 0.1, LOGO.mobil1);
    // rear wing: black main plane with ORACLE, blue flap, navy endplates with Mobil 1 + Heineken 0.0
    D.rw(-1.85, -2.37, BL); D.rw(-2.37, -2.75, '#111216'); D.tt('ORACLE', -2.53, 0, 0.9, 0.17, '#fff', { f: '600', front: 'rear' });
    D.sp([[-1.85, 0.3], [-3.1, 0.3], [-3.1, 1.35], [-1.85, 1.35]], NV); D.sLogo(-2.72, 0.93, 0.5, 0.13, LOGO.mobil1); D.st('Heineken', -2.72, 0.76, 0.06, '#fff', { w: 0.34, f: 'bold' }); D.st('0.0', -2.72, 0.69, 0.05, '#2BB24C', { w: 0.15, f: '900' });
    D.sp([[-2.36, 0.3], [-3.1, 0.3], [-3.1, 0.55], [-2.36, 0.5]], BL);
  },
  mclaren(D) { // s24a MCL40 (the player's launch + test photos): papaya over anthracite; a black wedge from the cockpit back across the engine cover (Gemini), teal allwyn airbox + mirrors,
    // papaya sidepod top with VELO, black lower sidepod (OKX, Mastercard), RICHARD MILLE + DP World on the chassis, DELL on the rear cover, nose-top sponsor stack, black main plane / papaya flaps (ONElight), workday endplates
    const PA = '#FF8000', AN = '#202227', TE = '#0E5C55';
    D.base(PA);
    D.zoneBelow(-3.2, 2.8, x => x > 1.9 ? 0.17 : x > 0.75 ? 0.17 + (1.9 - x) * 0.06 : 0.24, AN);                    // lower chassis / nose sides
    D.sp([[0.78, 0.2], [0.78, 0.44], [0.2, 0.43], [-0.4, 0.4], [-1.05, 0.33], [-1.5, 0.24], [-1.5, 0.2]], AN);        // lower sidepod
    D.sp([[0.32, 0.66], [0.05, 0.6], [-0.45, 0.53], [-1.0, 0.47], [-1.45, 0.43], [-1.5, 0.62], [-1.25, 0.72], [-0.75, 0.84], [-0.35, 0.8], [0.32, 0.8]], AN); // the engine-cover wedge
    D.sp([[-1.1, 0.12], [-3.2, 0.12], [-3.2, 1.0], [-1.6, 1.0], [-1.1, 0.5]], AN); D.tp([[-1.3, 0], [-3.2, 0], [-3.2, 0.4], [-1.3, 0.34]], AN); // MCL40: the whole rear body is anthracite
    D.sp([[-0.36, 0.84], [-1.1, 0.84], [-1.3, 0.8], [-1.3, 1.1], [-0.36, 1.1]], TE);                                   // airbox (allwyn teal)
    D.tp([[-0.36, 0], [-1.3, 0], [-1.3, 0.16], [-0.36, 0.18]], TE); D.tp([[0.3, 0.12], [-0.36, 0.2], [-1.45, 0.3], [-1.45, 0.18], [-0.36, 0.13], [0.3, 0.12]], AN);
    D.st('allwyn', -0.84, 0.93, 0.07, '#fff', { w: 0.34, f: 'bold' }); D.tt('allwyn', -0.85, 0, 0.22, 0.08, '#fff', { f: 'bold' });
    D.sLogo(-0.5, 0.67, 0.09, 0.09, LOGO.gemini); D.st('Gemini', -0.82, 0.66, 0.085, '#fff', { w: 0.45, f: '600' });
    D.st('cisco', -1.15, 0.53, 0.05, '#9fdcff', { w: 0.2, f: 'bold' });
    D.st('VELO', 0.3, 0.48, 0.07, AN, { w: 0.4, f: 'italic 900' });
    D.st('OKX', 0.25, 0.33, 0.11, '#fff', { w: 0.36, f: '900' }); D.sLogo(-0.45, 0.32, 0.26, 0.13, LOGO.mastercard);
    D.st('RICHARD MILLE', 0.85, 0.5, 0.05, AN, { w: 0.55, f: 'bold' }); D.stb('DP WORLD', 0.85, 0.42, 0.36, 0.06, '#1B1F5E', '#fff');
    D.st('DELL', -1.85, 0.44, 0.08, AN, { w: 0.4, f: '900', k: 0.95 }); D.st('Technologies', -1.85, 0.37, 0.035, AN, { w: 0.4, f: 'bold' });
    D.sLogo(1.38, 0.39, 0.26, 0.12, LOGO.mastercard);
    // nose top: the sponsor stack (reads from behind / the cockpit), McLaren speedmark near the tip
    D.tt('Dell', 2.35, 0, 0.17, 0.06, AN, { f: '900' }); D.tt('Deloitte.', 2.15, 0, 0.18, 0.05, AN, { f: 'bold' }); D.tt('webex', 2.0, 0, 0.16, 0.045, AN, { f: 'bold' });
    D.tt('rubrik', 1.17, 0, 0.2, 0.06, AN, { f: 'bold' }); D.tt('DEWALT', 1.03, 0, 0.2, 0.055, AN, { f: '900' }); D.tLogo(2.52, 0, 0.08, 0.08, LOGO.gemini);
    D.tt('Google Gemini', -0.25, 0.3, 0.3, 0.07, '#fff', { f: '600' }); D.tt('Google Gemini', -0.25, -0.3, 0.3, 0.07, '#fff', { f: '600' });
    D.tt('VELO', 0.3, 0.6, 0.26, 0.09, AN); D.tt('VELO', 0.3, -0.6, 0.26, 0.09, AN);
    // front wing: black main plane, papaya flaps with ONElight, Mastercard
    D.tp([[2.36, 0.11], [2.8, 0.11], [2.8, 1.0], [2.36, 1.0]], PA); D.tp([[2.52, 0.11], [2.8, 0.11], [2.8, 1.0], [2.52, 1.0]], AN); D.tp([[2.36, 0.11], [2.545, 0.11], [2.545, 0.42], [2.36, 0.42]], AN); // black main plane, papaya outer flaps
    D.tt('ONElight', 2.48, 0.55, 0.3, 0.045, AN, { f: 'bold', front: 1 }); D.tt('ONElight', 2.48, -0.55, 0.3, 0.045, AN, { f: 'bold', front: 1 });
    D.ep([[1.95, 0.0], [2.8, 0.0], [2.8, 0.12], [1.95, 0.12]], AN); D.ept('workday.', 2.36, 0.22, 0.07, '#fff', { w: 0.4, f: 'bold' });
    // rear wing: papaya endplates with Dropbox, papaya main plane with black McLaren, black flap tip
    D.sp([[-1.85, 0.3], [-3.1, 0.3], [-3.1, 1.35], [-1.85, 1.35]], AN); D.sp([[-1.85, 0.62], [-3.1, 0.62], [-3.1, 0.9], [-1.85, 0.9]], PA); D.st('Dropbox', -2.45, 0.78, 0.08, AN, { w: 0.42, f: 'bold' }); D.st('Dell', -2.72, 0.66, 0.08, '#fff', { w: 0.3, f: '900' });
    D.rw(-1.85, -2.37, PA); D.rw(-2.37, -2.75, '#121214'); D.tt('Google Gemini', -2.13, 0, 0.7, 0.12, AN, { f: '600', front: 'rear' }); D.tt('McLaren', -2.53, 0, 0.85, 0.16, '#fff', { f: 'bold', front: 'rear' });
  },
  ferrari(D) { // SF-26: glossy lighter red, white around the airbox and engine cover, HP, Shell, the prancing-horse shield
    D.base('#E8102E');
    D.zoneAbove(-2.0, -0.3, x => 0.62 - (-0.3 - x) * 0.07, '#F4F4F4'); D.tp([[-0.35, 0], [-2.0, 0], [-2.0, 0.13], [-0.8, 0.3], [-0.35, 0.33]], '#F4F4F4');
    D.sband(-2.0, -0.3, x => 0.6 - (-0.3 - x) * 0.07, x => 0.62 - (-0.3 - x) * 0.07, '#111'); D.fin('#E8102E');
    D.zoneBelow(-3.2, 2.8, lowLine(0.16, 0.2), '#141414');
    D.sLogo(-1.05, 0.73, 0.22, 0.2, LOGO.hp); D.tLogo(-1.2, 0, 0.18, 0.18, LOGO.hp);
    D.sLogo(-0.25, 0.33, 0.24, 0.2, LOGO.shell); D.st('UniCredit', 0.3, 0.42, 0.06, '#fff', { w: 0.4, f: 'bold' });
    D.sLogo(0.55, 0.62, 0.12, 0.13, LOGO.shield); D.tLogo(1.95, 0, 0.12, 0.13, LOGO.shield);
    D.st('HP', -2.7, 0.85, 0.15, '#fff', { w: 0.4 }); D.tt('Ferrari', -2.7, 0, 0.9, 0.17, '#fff', { f: 'italic bold' });
    D.sp([[2.3, 0], [2.36, 0], [2.36, 0.4], [2.3, 0.4]], '#009246'); D.sp([[2.36, 0], [2.42, 0], [2.42, 0.4], [2.36, 0.4]], '#fff');
    D.tp([[2.0, 0.6], [2.2, 0.6], [2.2, 1.0], [2.0, 1.0]], '#141414');
  },
  mercedes(D) { // W17: silver over black, AMG zebra stripes on the sidepods, PETRONAS teal, Microsoft on the airbox
    D.base('#BFC4C8');
    D.pattern(g => { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(0,0,0,.15)'); g.fillStyle = gr; g.fillRect(0, 0, AW, 512); }, 1);
    const lw = x => x > 1.0 ? 0.24 : x > -0.6 ? 0.24 + (1.0 - x) * 0.17 : 0.51 - (-0.6 - x) * 0.08;
    D.zoneBelow(-3.2, 2.8, lw, '#121214'); D.sband(-3.2, 2.8, lw, x => lw(x) + 0.018, '#00D7B6');
    D.pattern(g => { for (let k = 0; k < 14; k++) { const x0 = 0.55 - k * 0.12; D.sp([[x0, 0.12], [x0 - 0.05, 0.12], [x0 - 0.15, 0.47], [x0 - 0.1, 0.47]], '#BFC4C8'); } }, 1);
    D.st('AMG', -0.35, 0.3, 0.13, '#121214', { w: 0.4, stroke: 3, sc: '#BFC4C8' });
    D.st('PETRONAS', -1.25, 0.6, 0.09, '#00D7B6', { w: 0.62 }); D.sLogo(1.65, 0.36, 0.17, 0.15, (g, w, h) => LOGO.star(g, w, h, '#121214'));
    D.sp([[-0.42, 0.82], [-1.3, 0.72], [-1.3, 1.1], [-0.42, 1.1]], '#121214'); D.st('Microsoft', -0.85, 0.9, 0.07, '#fff', { w: 0.42, f: 'bold' });
    D.tt('PETRONAS', -1.5, 0, 0.36, 0.13, '#00A19C'); D.tLogo(1.9, 0, 0.16, 0.16, (g, w, h) => LOGO.star(g, w, h, '#121214')); D.tt('Microsoft', -0.85, 0, 0.26, 0.08, '#fff', { f: 'bold' });
    D.sp([[-2.36, 0.3], [-3.1, 0.3], [-3.1, 1.15], [-2.36, 1.15]], '#121214'); D.st('PETRONAS', -2.7, 0.85, 0.08, '#00D7B6', { w: 0.55 }); D.tt('PETRONAS', -2.7, 0, 0.9, 0.17, '#00D7B6');
    D.tp([[2.0, 0.2], [2.75, 0.2], [2.75, 1.0], [2.0, 1.0]], '#121214');
  },
  aston(D) { // AMR26: satin racing green, lime flashes, darker airbox, light-blue rear wing, Aramco, Honda
    D.base('#0B4D3F');
    D.zoneBelow(-3.2, 2.8, lowLine(0.17, 0.22), '#0A1411');
    D.sband(-1.6, 1.5, x => 0.45 + (x - 1.5) * 0.04, x => 0.48 + (x - 1.5) * 0.04, '#CEDC00');
    D.sp([[-0.42, 0.8], [-1.3, 0.7], [-1.3, 1.1], [-0.42, 1.1]], '#062A22'); D.tp([[-0.38, 0], [-1.35, 0], [-1.35, 0.17], [-0.38, 0.17]], '#062A22');
    D.st('aramco', -0.05, 0.3, 0.12, '#fff', { w: 0.7, f: 'bold' }); D.st('HONDA', -1.3, 0.6, 0.08, '#fff', { w: 0.4, f: 'bold' });
    D.sLogo(1.7, 0.35, 0.36, 0.14, LOGO.aston); D.tLogo(1.95, 0, 0.3, 0.14, LOGO.aston);
    D.tt('aramco', -1.6, 0, 0.4, 0.12, '#CEDC00', { f: 'bold' });
    D.sp([[-2.36, 0.3], [-3.1, 0.3], [-3.1, 1.15], [-2.36, 1.15]], '#7FD3F5'); D.st('aramco', -2.7, 0.85, 0.09, '#0B4D3F', { w: 0.55, f: 'bold' });
    D.tp([[-2.45, 0], [-3.1, 0], [-3.1, 0.6], [-2.45, 0.6]], '#7FD3F5'); D.tt('aramco', -2.7, 0, 0.9, 0.17, '#0B4D3F', { f: 'bold' });
    D.tp([[2.0, 0.2], [2.75, 0.2], [2.75, 1.0], [2.0, 1.0]], '#0A1411'); D.tp([[2.0, 0.6], [2.22, 0.6], [2.22, 1.0], [2.0, 1.0]], '#CEDC00');
  },
  alpine(D) { // A526: Alpine blue front, black engine cover, BWT pink, MSC Cruises
    D.base('#0A55A8');
    D.zoneBelow(-3.2, 2.8, lowLine(0.17, 0.24), '#121214');
    D.sband(-2.5, -0.3, x => 0.2, x => 0.9 + (x + 0.3) * 0.25, '#121214'); D.tp([[-0.35, 0], [-2.6, 0], [-2.6, 0.5], [-0.35, 0.5]], '#121214');
    D.sband(-1.6, 0.6, x => 0.15, x => 0.55 - Math.max(0, -0.6 - x) * 0.25, '#FF87BC'); D.tp([[0.6, 0.38], [-1.5, 0.38], [-1.5, 0.86], [0.6, 0.86]], '#FF87BC');
    D.st('BWT', -0.3, 0.33, 0.15, '#fff', { w: 0.5 }); D.st('MSC CRUISES', -1.35, 0.62, 0.07, '#fff', { w: 0.5, f: 'bold' });
    D.sLogo(1.7, 0.33, 0.16, 0.15, LOGO.alpine); D.tLogo(1.95, 0, 0.14, 0.14, LOGO.alpine); D.tLogo(-1.6, 0, 0.26, 0.26, LOGO.alpine);
    D.tt('BWT', -0.4, 0.6, 0.3, 0.14, '#fff'); D.tt('BWT', -0.4, -0.6, 0.3, 0.14, '#fff');
    D.sp([[-2.36, 0.3], [-3.1, 0.3], [-3.1, 1.15], [-2.36, 1.15]], '#FF87BC'); D.st('BWT', -2.7, 0.85, 0.12, '#fff', { w: 0.4 }); D.tt('BWT', -2.7, 0, 0.9, 0.17, '#FF87BC');
    D.tp([[2.0, 0.2], [2.75, 0.2], [2.75, 1.0], [2.0, 1.0]], '#121214'); D.tp([[2.0, 0.6], [2.22, 0.6], [2.22, 1.0], [2.0, 1.0]], '#FF87BC');
  },
  williams(D) { // FW48: gloss blue, a black sweep from the chassis side through the rear, red + white keyline, white flashes, Atlassian
    D.base('#1449B8');
    const sw = x => 0.62 + (x - 0.8) * 0.12;
    D.sband(-3.2, 0.8, () => -0.1, sw, '#0F1012'); D.tp([[-0.6, 0], [-3.2, 0], [-3.2, 0.6], [-0.6, 0.45]], '#0F1012');
    D.sband(-2.6, 0.8, sw, x => sw(x) + 0.02, '#E4002B'); D.sband(-2.6, 0.8, x => sw(x) + 0.02, x => sw(x) + 0.035, '#fff');
    D.st('Atlassian', 0.0, 0.42, 0.1, '#fff', { w: 0.62, f: 'bold' }); D.sLogo(1.7, 0.34, 0.22, 0.13, LOGO.williams); D.tLogo(1.95, 0, 0.2, 0.12, LOGO.williams);
    D.st('Barclays', -1.3, 0.5, 0.06, '#00AEEF', { w: 0.4, f: 'bold' }); D.tt('Atlassian', -1.5, 0, 0.36, 0.1, '#fff', { f: 'bold' });
    D.tt('Atlassian', -0.4, 0.6, 0.36, 0.1, '#fff', { f: 'bold' }); D.tt('Atlassian', -0.4, -0.6, 0.36, 0.1, '#fff', { f: 'bold' });
    D.sp([[-2.36, 0.3], [-3.1, 0.3], [-3.1, 1.15], [-2.36, 1.15]], '#1449B8'); D.st('WILLIAMS', -2.7, 0.85, 0.08, '#fff', { w: 0.55 }); D.tt('Atlassian', -2.7, 0, 0.9, 0.17, '#fff', { f: 'bold' });
    D.tp([[2.0, 0.2], [2.75, 0.2], [2.75, 1.0], [2.0, 1.0]], '#1449B8');
  },
  rb(D) { // VCARB 03: white with Visa blue, red pinstripes, VISA, Cash App, Red Bull
    D.base('#F2F4F7');
    const lw = lowLine(0.24, 0.34);
    D.zoneBelow(-3.2, 2.8, lw, '#1634CB'); D.sband(-3.2, 2.8, lw, x => lw(x) + 0.02, '#E30613');
    D.zoneAbove(-2.6, -0.4, x => 0.55 + (x + 0.4) * 0.1, '#1634CB'); D.tp([[-0.45, 0], [-2.6, 0], [-2.6, 0.5], [-0.45, 0.4]], '#1634CB');
    D.st('VISA', -0.05, 0.38, 0.16, '#1634CB', { w: 0.55 }); D.st('CASH APP', 1.2, 0.36, 0.06, '#00C244', { w: 0.35, f: 'bold' });
    D.sLogo(-1.25, 0.62, 0.7, 0.26, LOGO.redbull); D.tLogo(-1.5, 0, 0.36, 0.36, LOGO.redbull); D.tLogo(2.0, 0, 0.22, 0.12, (g, w, h) => LOGO.visa(g, w, h));
    D.tt('VISA', -0.4, 0.6, 0.36, 0.14, '#1634CB'); D.tt('VISA', -0.4, -0.6, 0.36, 0.14, '#1634CB');
    D.sp([[-2.36, 0.3], [-3.1, 0.3], [-3.1, 1.15], [-2.36, 1.15]], '#1634CB'); D.st('VISA', -2.7, 0.85, 0.12, '#fff', { w: 0.4 }); D.tt('VISA', -2.7, 0, 0.9, 0.17, '#F2F4F7');
    D.tp([[2.0, 0.2], [2.75, 0.2], [2.75, 1.0], [2.0, 1.0]], '#1634CB');
  },
  haas(D) { // VF-26: white and red for title partner Toyota Gazoo Racing, black lower and wings, HAAS
    D.base('#F0F0F0');
    D.zoneBelow(-3.2, 2.8, lowLine(0.2, 0.28), '#151517');
    D.sp([[-0.42, 0.8], [-1.3, 0.7], [-1.3, 1.1], [-0.42, 1.1]], '#E0001B'); D.tp([[-0.38, 0], [-1.35, 0], [-1.35, 0.17], [-0.38, 0.17]], '#E0001B');
    D.sband(-2.4, 0.9, x => 0.3 + (0.9 - x) * 0.02, x => 0.36 + (0.9 - x) * 0.06, '#E0001B');
    D.sLogo(0.0, 0.42, 0.42, 0.13, LOGO.tgr); D.st('HAAS', -1.3, 0.6, 0.1, '#151517', { w: 0.5 }); D.st('TOYOTA GAZOO Racing', 1.25, 0.37, 0.05, '#151517', { w: 0.42, f: 'bold' });
    D.tLogo(-1.55, 0, 0.36, 0.11, LOGO.tgr); D.tt('HAAS', 1.95, 0, 0.18, 0.08, '#151517');
    D.sp([[-2.36, 0.3], [-3.1, 0.3], [-3.1, 1.15], [-2.36, 1.15]], '#151517'); D.st('HAAS', -2.7, 0.85, 0.11, '#fff', { w: 0.5 }); D.tt('HAAS', -2.7, 0, 0.9, 0.17, '#fff');
    D.tp([[2.0, 0.2], [2.75, 0.2], [2.75, 1.0], [2.0, 1.0]], '#151517'); D.tp([[2.0, 0.6], [2.22, 0.6], [2.22, 1.0], [2.0, 1.0]], '#E0001B');
  },
  audi(D) { // s24a R26 (Australia/Austria/Bahrain race photos): titanium silver front half, black carbon rear half, a lava-red block on the rear sidepod, red outline rings,
    // Revolut on the sidepod / front wing / rear endplates, Castrol, NEXO, ninjaOne, visit QATAR
    const SI = '#A7A9AC', BK = '#17181A', RD = '#F0412D';
    D.base(SI);
    D.pattern(g => { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,255,255,.25)'); gr.addColorStop(1, 'rgba(0,0,0,.18)'); g.fillStyle = gr; g.fillRect(0, 0, AW, 512); }, 1);
    D.zoneBelow(-3.2, 2.8, lowLine(0.15, 0.22), BK);
    D.sp([[-0.35, 0.0], [-0.35, 0.58], [-0.6, 0.76], [-1.0, 0.9], [-1.28, 1.2], [-3.2, 1.2], [-3.2, 0]], BK);
    D.sp([[-0.35, 0.12], [-0.35, 0.62], [-0.98, 0.6], [-1.52, 0.12]], RD); for (let k = 0; k < 5; k++) D.sp([[-0.45 - k * 0.09, 0.5], [-0.5 - k * 0.09, 0.5], [-0.5 - k * 0.09, 0.58], [-0.45 - k * 0.09, 0.58]], '#3a1510');
    D.tp([[-0.9, 0], [-3.2, 0], [-3.2, 1], [-0.9, 1]], BK); D.tp([[-0.35, 0.36], [-1.0, 0.36], [-1.0, 0.85], [-0.35, 0.85]], RD);
    D.st('Revolut', 0.15, 0.4, 0.12, '#111', { w: 0.62, f: '800' }); D.st('Castrol', 0.45, 0.56, 0.045, '#3a3b3e', { w: 0.24, f: 'italic 800' });
    D.sLogo(-1.55, 0.62, 0.42, 0.13, (g, w, h) => LOGO.rings(g, w, h, RD)); D.st('NEXO', 0.85, 0.52, 0.045, '#111', { w: 0.2, f: '900' });
    D.st('visit QATAR', -0.7, 0.9, 0.035, '#eee', { w: 0.24, f: 'bold' }); D.stb('ninjaOne', 0.72, 0.2, 0.3, 0.07, BK, '#fff', { f: 'bold' });
    D.tt('Revolut', -0.2, 0.6, 0.3, 0.09, '#111', { f: '800' }); D.tt('Revolut', -0.2, -0.6, 0.3, 0.09, '#111', { f: '800' }); D.tt('Revolut', 0.05, 0, 0.13, 0.04, '#111', { f: '800' });
    D.tt('visit QATAR', 2.0, 0, 0.14, 0.035, '#333', { f: 'bold' }); D.tt('perk', 1.18, 0, 0.12, 0.05, '#111', { f: '900' }); D.tp([[2.72, 0], [2.6, 0], [2.6, 0.05], [2.72, 0.05]], RD);
    // airbox: red triangle outline around the mouth (front view) -> a red rim on the airbox front
    D.sp([[-0.36, 0.78], [-0.43, 0.78], [-0.43, 1.05], [-0.36, 1.05]], RD); D.tp([[-0.36, 0], [-0.43, 0], [-0.43, 0.15], [-0.36, 0.15]], RD);
    // front wing: silver main plane with Revolut, dark grey flaps, black endplates
    D.tp([[2.4, 0.11], [2.8, 0.11], [2.8, 1.0], [2.4, 1.0]], SI); D.tp([[1.95, 0.11], [2.4, 0.11], [2.4, 1.0], [1.95, 1.0]], '#2c2e32');
    D.tt('Revolut', 2.58, 0.52, 0.32, 0.11, '#111', { f: '800', front: 1 }); D.tt('Revolut', 2.58, -0.52, 0.32, 0.11, '#111', { f: '800', front: 1 });
    D.ep([[1.95, 0], [2.8, 0], [2.8, 0.45], [1.95, 0.45]], BK); D.ept('Revolut', 2.36, 0.2, 0.07, SI, { w: 0.4, f: '800' });
    // rear wing: black with big red outline rings, Revolut white on the endplates
    D.rw(-2.46, -3.15, BK); D.tLogo(-2.68, 0, 0.8, 0.22, (g, w, h) => LOGO.rings(g, w, h, RD));
    D.sp([[-2.36, 0.3], [-3.1, 0.3], [-3.1, 1.15], [-2.36, 1.15]], BK); D.st('Revolut', -2.7, 0.9, 0.1, '#fff', { w: 0.5, f: '800' });
  },
  cadillac(D) { // s24a MAC-26 launch livery (Australia/China race photos): ASYMMETRIC — right side white over a black lower wedge, left side black with a silver band;
    // TWG big on the sidepods, Cadillac script + Claro on the chassis, crest on the airbox, Core Scientific, Jim Beam on the bargeboard, IFS on the rear endplates
    const WH = '#F2F2F0', BK = '#0D0D0F', GR = '#9A9DA2';
    D.base(WH);
    // --- right side (white): black lower nose third, chassis band, sidepod-front black, rear wedge
    D.sp([[2.9, 0], [2.9, 0.14], [1.9, 0.17], [1.2, 0.22], [0.9, 0.56], [0.3, 0.58], [0.25, 0.33], [-0.3, 0.32], [-1.2, 0.35], [-1.75, 0.43], [-2.4, 0.56], [-2.5, 0.3], [-3.2, 0.3], [-3.2, 0]], BK, 1);
    D.sp([[-0.4, 0.27], [-1.4, 0.3], [-1.4, 0.31], [-0.4, 0.29]], GR, 1);
    D.st('TWG', -0.55, 0.41, 0.13, BK, { w: 0.5, f: '700', ff: 'Georgia, serif' }); D.sLogo(-0.98, 0.41, 0.12, 0.12, LOGO.twg);
    // --- left side (black): silver gradient band along the sidepod
    D.sp([[2.9, 0], [2.9, 1.2], [-3.2, 1.2], [-3.2, 0]], BK, -1);
    D.sp([[0.55, 0.32], [0.55, 0.5], [-0.4, 0.47], [-1.3, 0.38], [-1.3, 0.3], [-0.4, 0.3]], GR, -1); D.sp([[0.55, 0.42], [0.55, 0.5], [-0.4, 0.47], [-1.3, 0.38], [-1.3, 0.36], [-0.4, 0.42]], '#C9CBCE', -1);
    D.st('TWG', -0.4, 0.37, 0.12, '#fff', { w: 0.5, f: '700', ff: 'Georgia, serif' });
    D.st('Cadillac', 0.62, 0.5, 0.07, '#fff', { w: 0.5, f: 'italic 400', ff: 'Georgia, serif' }); D.st('Claro', 0.62, 0.4, 0.055, '#fff', { w: 0.25, f: 'bold' });
    // both sides: crest on the airbox, Core Scientific on the cockpit side, Jim Beam on the bargeboard, numbers handled by decals
    D.sLogo(-0.75, 0.88, 0.16, 0.12, LOGO.cadillac); D.st('CORE SCIENTIFIC', -0.15, 0.6, 0.035, '#777', { w: 0.42, f: 'bold' });
    D.stb('JIM BEAM', 0.72, 0.2, 0.28, 0.07, BK, '#fff', { f: '700', ff: 'Georgia, serif' });
    // top view: split on the centreline (right white, left black), crest on the airbox top, nose-top partner rows
    D.tp([[2.9, -1], [-3.2, -1], [-3.2, 0], [2.9, 0]], BK, false);
    D.tt('TWG', 2.25, 0, 0.12, 0.05, BK, { f: '700', ff: 'Georgia, serif' }); D.tt('TOMMY HILFIGER', 2.08, 0, 0.16, 0.03, BK, { f: 'bold' }); D.tt('Gainbridge', 1.15, 0, 0.18, 0.045, BK, { f: 'bold' });
    // front wing: black/carbon elements with thin white edges; endplates white outside (right) / black (left)
    D.tp([[1.95, 0.11], [2.8, 0.11], [2.8, 1.0], [1.95, 1.0]], BK); D.tp([[2.3, 0.11], [2.32, 0.11], [2.32, 1.0], [2.3, 1.0]], WH);
    D.ep([[1.95, 0], [2.8, 0], [2.8, 0.45], [1.95, 0.45]], WH); D.sp([[1.95, 0.6], [2.8, 0.6], [2.8, 1.05], [1.95, 1.05]], BK, -1); D.sp([[1.95, 0.6], [2.8, 0.6], [2.8, 0.68], [1.95, 0.68]], BK, 1);
    // rear wing: black elements; endplates white with a black top/rear corner and IFS (right), black (left)
    D.rw(-2.46, -3.15, BK);
    D.sp([[-2.36, 0.3], [-3.1, 0.3], [-3.1, 1.15], [-2.36, 1.15]], WH, 1); D.sp([[-2.36, 1.15], [-2.62, 1.15], [-3.1, 0.75], [-3.1, 1.15]], BK, 1); D.sp([[-2.36, 0.3], [-3.1, 0.3], [-3.1, 0.5], [-2.36, 0.46]], BK, 1);
    D.sp([[-2.36, 0.3], [-3.1, 0.3], [-3.1, 1.15], [-2.36, 1.15]], BK, -1);
    D.st('IFS', -2.66, 0.78, 0.09, BK, { w: 0.3, f: '900' }); D.sLogo(-2.47, 0.78, 0.07, 0.07, LOGO.ifs);
  },
};
/* s27c: photo tops. The top view (rows 512-767) used to be the old canvas paint even where the side photo shows the real car, so from the chase cam
   the engine cover and sidepod tops did not match the sides. Now every body surface seen from above takes the colour the side photo shows just under that
   surface's own height at the same x (the photo's flank right below the edge). hm = max y of the top-projected body surfaces per 4x4 px cell of the top
   atlas, rasterised once per team shape in Parts.build; photoTop() repaints the top cells where the photo is opaque. Cells under 0.25 m (floor, front wing)
   and the wing elements keep the canvas paint. */
const HMW = AW / 4, HMH = 64, TOPHM = new Map(), TOPST = new Map(), RS = new Uint8Array(12), GS = new Uint8Array(12), BS = new Uint8Array(12);
function med(v, n) { for (let i = 1; i < n; i++) { const x = v[i]; let j = i - 1; while (j >= 0 && v[j] > x) { v[j + 1] = v[j]; j--; } v[j + 1] = x; } return v[n >> 1]; }
function hmTri(hm, pa, a, ox, oy) {
  const P = [0, 3, 6].map(k => [((pa[a + k] + ox) - X0) * XS / 4, (128 + Math.max(-1, Math.min(1, pa[a + k + 2])) * ZS) / 4, pa[a + k + 1] + oy]);
  const x0 = Math.max(0, Math.floor(Math.min(P[0][0], P[1][0], P[2][0]))), x1 = Math.min(HMW - 1, Math.ceil(Math.max(P[0][0], P[1][0], P[2][0])));
  const y0 = Math.max(0, Math.floor(Math.min(P[0][1], P[1][1], P[2][1]))), y1 = Math.min(HMH - 1, Math.ceil(Math.max(P[0][1], P[1][1], P[2][1])));
  const d = (P[1][1] - P[2][1]) * (P[0][0] - P[2][0]) + (P[2][0] - P[1][0]) * (P[0][1] - P[2][1]); if (Math.abs(d) < 1e-9) return;
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const x = i + 0.5, y = j + 0.5;
    let l0 = ((P[1][1] - P[2][1]) * (x - P[2][0]) + (P[2][0] - P[1][0]) * (y - P[2][1])) / d, l1 = ((P[2][1] - P[0][1]) * (x - P[2][0]) + (P[0][0] - P[2][0]) * (y - P[2][1])) / d, l2 = 1 - l0 - l1;
    if (l0 < -0.02 || l1 < -0.02 || l2 < -0.02) continue; const h = l0 * P[0][2] + l1 * P[1][2] + l2 * P[2][2], k = j * HMW + i; if (h > hm[k]) hm[k] = h; }
}
/* palettes = the main livery colours as the photos show them; each sampled cell snaps to the nearest (or to 'unknown' when far: sponsor logos,
   gravel behind the car), then a 9 x 3 cell majority vote turns the samples into clean livery blocks */
const TOPPAL = {
  mclaren: ['#f07d23', '#1f1c1f'], redbull: ['#20254a', '#d8352a', '#f2c230'], mercedes: ['#14171c', '#3a3f46', '#2fa59c'],
  ferrari: ['#bf0e0c', '#e7dfe0', '#292324'], rb: ['#cdc9c5', '#2f3346'], aston: ['#076a6c', '#151f1f', '#c4e000'],
  alpine: ['#e8a9c7', '#1c1a1e', '#0b3d76', '#0a69a9'], williams: ['#0667ae', '#16171d', '#cbdde7'], haas: ['#e9e7e3', '#201c1d', '#d10c1c'],
  audi: ['#1b1a19', '#6d6a64', '#cb0a18'], cadillac: ['#1e1e20', '#e9eae9', '#57585a'] };
/* tops where the side photo's flank is another colour than the top (McLaren: black flanks, papaya tops; Ferrari's dark inlet; Red Bull):
   [x0, x1, palette index] in real x, from the team photos seen from the front / behind */
const TOPFIX = { mclaren: { p: [[-9, 9, 0]], c: [[-9, 9, 0]] }, ferrari: { p: [[-9, 9, 0]] }, redbull: { p: [[-9, 9, 0]], c: [[-9, 9, 0]] }, aston: { p: [[-9, 9, 0]] }, williams: { p: [[-9, 9, 0]] }, rb: { p: [[-9, 9, 0]] }, haas: { c: [[-1.33, 0.57, 0]] }, mercedes: { p: [[-9, 9, 0]] } }; /* p = sidepods, c = engine cover (McLaren: papaya cover top over black flanks, MCL40 launch / rear photos) */
function photoTop(st, hm) {
  if (!st || !hm || st.done) return; st.done = 1;
  try {
    const sd = st.side, ctx = st.ctx, top = new ImageData(AW, 256), td = top.data, N = HMW * HMH, lab = new Int8Array(N).fill(-2); /* new pixels only (alpha 0 elsewhere), composited over the atlas: no read-back of the GPU canvas */
    const pal = (TOPPAL[st.id] || []).map(h => [1, 3, 5].map(q => parseInt(h.slice(q, q + 2), 16))); if (!pal.length) return;
    const smp = (cx, cy) => { if (cx < 0 || cx >= AW || cy < 0 || cy >= 256) return null; const o = (cy * AW + cx) * 4; return sd[o + 3] > 200 ? o : null; };
    const iNose = Math.floor((1.2 - X0) * XS / 4); /* the nose and chassis ahead of x 1.2 sit between the front tyres in a side photo: canvas paint kept */
    for (let j = 0; j < HMH; j++) for (let i = 0; i < HMW; i++) { const k = j * HMW + i, h = hm[k]; if (!(h > 0.25) || i > iNose) continue;
      let n = 0;
      for (let a = 0; a < 4; a++) for (let c = 0; c < 3; c++) { const o = smp(i * 4 + (c ? c + 1 : 0), Math.round(256 - (h - 0.03 - a * 0.015) * YS)); if (o != null) { RS[n] = sd[o]; GS[n] = sd[o + 1]; BS[n] = sd[o + 2]; n++; } }
      if (n < 7) continue; const r = med(RS, n), g = med(GS, n), b = med(BS, n);
      let best = -1, bd = 1e9; pal.forEach((c, q) => { const dr = r - c[0], dg = g - c[1], db = b - c[2], dd = 0.3 * dr * dr + 0.59 * dg * dg + 0.11 * db * db; if (dd < bd) { bd = dd; best = q; } });
      lab[k] = bd < 55 * 55 ? best : -1; }
    /* blocks: in each column the runs of body cells along z are the engine cover (the run over the centre line) and the sidepods (the others); every
       run takes the colour most of its kind's samples show within +-0.14 m of x, so the tops read as clean livery blocks that change along the car */
    const kind = new Int8Array(N).fill(-1), H0 = HMH >> 1;
    for (let i = 0; i < HMW; i++) { let j = 0; while (j < HMH) { if (!(hm[j * HMW + i] > 0.25)) { j++; continue; } let e = j; while (e < HMH && hm[e * HMW + i] > 0.25) e++;
      const kd = (j <= H0 && e >= H0) ? 0 : 1; for (let q = j; q < e; q++) kind[q * HMW + i] = kd; j = e; } }
    const win = new Int16Array(HMW * 2).fill(-1), cnt = new Float32Array(pal.length);
    for (let i = 0; i < HMW; i++) for (let kd = 0; kd < 2; kd++) { cnt.fill(0); let n = 0;
      for (let p = -6; p <= 6; p++) { const ii = i + p; if (ii < 0 || ii >= HMW) continue; const wgt = p === 0 ? 2 : 1; for (let j = 0; j < HMH; j++) { const k = j * HMW + ii; if (kind[k] === kd && lab[k] >= 0) { cnt[lab[k]] += wgt; n++; } } }
      let best = -1, bc = 0; for (let q = 0; q < pal.length; q++) if (cnt[q] > bc) { bc = cnt[q]; best = q; } if (n >= 6) win[i * 2 + kd] = best;
      const ov = TOPFIX[st.id] && TOPFIX[st.id][kd ? 'p' : 'c']; if (ov && n >= 6) { const x = X0 + (i * 4 + 2) / XS; for (const [x0, x1, q] of ov) if (x >= x0 && x < x1) win[i * 2 + kd] = q; } }
    for (let kd = 0; kd < 2; kd++) { /* blocks shorter than 0.2 m along the car merge into the block before them (logos and seams, not livery) */
      let a = 0; while (a < HMW) { let b = a; while (b < HMW && win[b * 2 + kd] === win[a * 2 + kd]) b++;
        if (b - a < 9 && win[a * 2 + kd] >= 0) { const prev = a > 0 ? win[(a - 1) * 2 + kd] : (b < HMW ? win[b * 2 + kd] : -1); if (prev >= 0) for (let q = a; q < b; q++) win[q * 2 + kd] = prev; }
        a = b; } }
    for (let j = 0; j < HMH; j++) for (let i = 0; i < HMW; i++) { const k = j * HMW + i; if (kind[k] < 0 || lab[k] === -2) continue; const w = win[i * 2 + kind[k]]; if (w < 0) continue; const c = pal[w];
      for (let yy = 0; yy < 4; yy++) for (let xx = 0; xx < 4; xx++) { const o = ((j * 4 + yy) * AW + i * 4 + xx) * 4; td[o] = c[0]; td[o + 1] = c[1]; td[o + 2] = c[2]; td[o + 3] = 255; } }
    const oc = document.createElement('canvas'); oc.width = AW; oc.height = 256; oc.getContext('2d').putImageData(top, 0, 0); ctx.drawImage(oc, 0, 512); ctx.fillStyle = '#ffffff'; ctx.fillRect(AW - 10, AH - 10, 10, 10); st.t.needsUpdate = true; st.t.userData.top = 1; st.side = null;
  } catch (e) { }
}
/* s27c: the side photos carry the photographed driver's race number on the engine cover (left-side photos: Ferrari 16, Red Bull 3, Racing Bulls 30,
   Alpine 10). The car's own number decal sits a few cm away, so those cars showed two numbers (and a team-mate or a custom number showed the wrong one).
   The photo's number is painted out at load (filled from the paint around it: each pixel = inverse-distance mix of the box's edge pixels on the listed sides),
   so every car shows only its decal number. Boxes in real metres on the left-side photo: [x0, x1, y0, y1, edges | flat '#rrggbb' | 'c<dx>' = clone the panel dx metres away]. */
const NUMMASK = { ferrari: [[-1.535, -1.145, 0.785, 0.995, 'rb']], redbull: [[-1.37, -1.095, 0.795, 0.945, 'c-0.29#2b2c2e']], rb: [[-1.505, -1.155, 0.795, 0.96, 'ltr']], alpine: [[-1.43, -1.24, 0.795, 0.975, 'c-0.2']] };
function photoCanvas(img, id) {
  const c = document.createElement('canvas'); c.width = AW; c.height = 512; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, AW, 512); /* CPU canvas: the pixel reads below stay cheap */
  for (const m of NUMMASK[id] || []) { try {
    const c0 = Math.floor((m[0] - X0) * XS), c1 = Math.ceil((m[1] - X0) * XS), r0 = Math.floor(512 - m[3] * YS), r1 = Math.ceil(512 - m[2] * YS), w = c1 - c0 + 1, h = r1 - r0 + 1;
    const im = g.getImageData(c0 - 1, r0 - 1, w + 2, h + 2), d = im.data, W2 = w + 2, E = m[4] || 'lrtb', px = (x, y) => (y * W2 + x) * 4;
    if (E[0] === 'c') { const off = Math.round(parseFloat(E.slice(1)) * XS), src = g.getImageData(c0 - 1 + off, r0 - 1, w + 2, h + 2).data; /* clone: the same surface beside the number, shifted over it */
      const fb = E.includes('#') ? [1, 3, 5].map(q => parseInt(E.slice(E.indexOf('#') + q, E.indexOf('#') + q + 2), 16)) : null; /* where the clone source is off the photo: the fallback colour */
      for (let y = 1; y <= h; y++) for (let x = 1; x <= w; x++) { const o = px(x, y), e = Math.min(x, y, w + 1 - x, h + 1 - y), k = e >= 3 ? 1 : e / 3; if (!(d[o + 3] > 0)) continue;
        if (src[o + 3] > 128) for (let q = 0; q < 3; q++) d[o + q] = d[o + q] * (1 - k) + src[o + q] * k; else if (fb) for (let q = 0; q < 3; q++) d[o + q] = d[o + q] * (1 - k) + fb[q] * k; }
      g.putImageData(im, c0 - 1, r0 - 1); continue; }
    if (E[0] === '#') { const f = [1, 3, 5].map(q => parseInt(E.slice(q, q + 2), 16)); /* flat fill: a plain panel, edges blended over 2 px */
      for (let y = 1; y <= h; y++) for (let x = 1; x <= w; x++) { const o = px(x, y), e = Math.min(x, y, w + 1 - x, h + 1 - y), k = e >= 3 ? 1 : e / 3; if (d[o + 3] > 0) for (let q = 0; q < 3; q++) d[o + q] = d[o + q] * (1 - k) + f[q] * k; }
      g.putImageData(im, c0 - 1, r0 - 1); continue; }
    for (let y = 1; y <= h; y++) for (let x = 1; x <= w; x++) { const o = px(x, y); let r = 0, gg = 0, b = 0, n = 0;
      const add = (q, dist) => { if (d[q + 3] < 128) return; const k = 1 / (dist * dist); r += d[q] * k; gg += d[q + 1] * k; b += d[q + 2] * k; n += k; };
      if (E.includes('l')) add(px(0, y), x); if (E.includes('r')) add(px(w + 1, y), w + 1 - x); if (E.includes('t')) add(px(x, 0), y); if (E.includes('b')) add(px(x, h + 1), h + 1 - y);
      if (n > 0 && d[o + 3] > 0) { d[o] = r / n; d[o + 1] = gg / n; d[o + 2] = b / n; } }
    g.putImageData(im, c0 - 1, r0 - 1); } catch (e) { } }
  return c;
}
const liveryTexCache = new Map();
export const PHOTO_LIV = new Set(['mclaren', 'redbull', 'mercedes', 'ferrari', 'rb', 'aston', 'alpine', 'williams', 'haas', 'audi', 'cadillac']); // s24a: teams with a rectified photo side atlas in liv/v1/
export function liveryTexture(team) {
  const key = tkey(team); if (liveryTexCache.has(key)) return liveryTexCache.get(key);
  const cv = document.createElement('canvas'); cv.width = AW; cv.height = AH; const ctx = cv.getContext('2d'); const D = painter(ctx), L = liveryFor(team);
  const fn = TEAM_PAINT[team.id];
  if (!fn && team.own) ownPaint(D, L, team); else if (fn) fn(D, L); else { D.base(L.body); D.zoneBelow(-3.2, 2.8, lowLine(0.2, 0.3), L.pod === L.body ? '#151517' : L.pod); D.st(String(team.name || '').toUpperCase(), 0, 0.36, 0.1, '#fff', { w: 0.7 }); }
  if (!D._fep) D.sp([[1.95, 0.6], [2.8, 0.6], [2.8, 1.0], [1.95, 1.0]], L.plate);            // s24a: endplates not painted by the team -> its plate colour
  if (!D._rw) D.tp([[-2.46, 0], [-3.15, 0], [-3.15, 1], [-2.46, 1]], L.wing);                   // s24a: rear-wing elements not painted -> its wing colour
  // solid-colour strip (parts that carry a flat vertex colour sample here)
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, Math.ceil((-3.02 - X0) * XS), 256); ctx.fillRect(AW - 10, AH - 10, 10, 10);
  // clear-coat sheen: a soft highlight band along the upper body on the side views
  ctx.save(); ctx.globalAlpha = 0.07; ctx.fillStyle = '#fff'; for (const base of [0, 256]) ctx.fillRect(Math.ceil((-3.02 - X0) * XS), base + 256 - 0.7 * YS, AW, 0.06 * YS); ctx.restore();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; liveryTexCache.set(key, t);
  // s24a: photo livery — the real car's side photos (Wikimedia Commons, see credits.html), rectified onto the side panels offline; loaded lazily (own SW cache),
  // drawn over the painted sides where the photo shows the car; the canvas livery stays as the fallback (no photo, offline, decode error)
  if (PHOTO_LIV.has(team.id) && typeof Image !== 'undefined' && !(typeof window !== 'undefined' && window.F1D_noPhotoLiv)) {
    try { const img = new Image(); img.decoding = 'async';
      img.onload = () => { try { const pc = photoCanvas(img, team.id); ctx.drawImage(pc, 0, 0, AW, 512); ctx.fillStyle = '#ffffff'; ctx.fillRect(AW - 10, AH - 10, 10, 10); t.needsUpdate = true; t.userData.photo = 1;
        const st = { id: team.id, ctx, t, side: pc.getContext('2d').getImageData(0, 256, AW, 256).data }; TOPST.set(key, st); if (TOPHM.has(team.id)) photoTop(st, TOPHM.get(team.id)); } catch (e) { } }; /* s27c: number masked, tops from the photo */
      img.src = new URL('./liv/v1/' + team.id + '.webp?v=s24a', import.meta.url).href; } catch (e) { }
  }
  return t;
}

// ---------- geometry helpers ----------
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
class Parts {
  constructor() { this.list = []; }
  // o: { liv: livery-projected, top: force the top projection (wing elements), lvl: 0 = mid+hi, 1 = hi only }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, o) {
    if (!geo.attributes.normal) geo.computeVertexNormals();
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
    g.applyMatrix4(_m);
    if (!this.nowarp) { const pa = g.attributes.position.array, na = g.attributes.normal.array, ox = this.ox || 0, w0 = ox ? warpX(ox) : 0; /* s28k: nowarp = unit parts (wheels) keep real x */ // s24a: design x -> real x (see warpX)
      for (let i = 0; i < pa.length; i += 3) { const x = pa[i] + ox, k = warpK(x); pa[i] = warpX(x) - w0; if (k !== 1) { na[i] /= k; const l = Math.hypot(na[i], na[i + 1], na[i + 2]) || 1; na[i] /= l; na[i + 1] /= l; na[i + 2] /= l; } } } /* s27b: every x is warped (between the axles too) */
    if (sx * sy * sz < 0) { const pa = g.attributes.position.array, na = g.attributes.normal.array;
      for (let i = 0; i < pa.length; i += 9) for (let k = 0; k < 3; k++) { let t = pa[i + 3 + k]; pa[i + 3 + k] = pa[i + 6 + k]; pa[i + 6 + k] = t; t = na[i + 3 + k]; na[i + 3 + k] = na[i + 6 + k]; na[i + 6 + k] = t; } }
    this.list.push([g, color, o || {}]); return this;
  }
  sym(geo, color, x, y, z, rx = 0, ry = 0, rz = 0, o) { this.add(geo, color, x, y, z, rx, ry, rz, 1, 1, 1, o); this.add(geo, color, x, y, -z, -rx, -ry, rz, 1, 1, -1, o); return this; }
  // filter(entry) -> include; uv: write uvs (livery projection for liv parts, the white strip for the rest)
  build(filter, uv = true, uvOff) {
    const L = this.list.filter(filter || (() => true)); let n = 0; L.forEach(([g]) => n += g.attributes.position.count);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), uvs = uv ? new Float32Array(n * 2) : null; let o = 0;
    const ox = uvOff ? uvOff[0] : 0, oy = uvOff ? uvOff[1] : 0;
    L.forEach(([g, c, op]) => {
      const pa = g.attributes.position.array, cnt = g.attributes.position.count;
      pos.set(pa, o * 3); nor.set(g.attributes.normal.array, o * 3);
      _c.set(op.liv ? WHITE : c);
      for (let i = 0; i < cnt; i++) { col[(o + i) * 3] = _c.r; col[(o + i) * 3 + 1] = _c.g; col[(o + i) * 3 + 2] = _c.b; }
      if (uv) {
        if (!op.liv) { const us = op.sw ? uvWhite : uvSolid; for (let i = 0; i < cnt; i++) { uvs[(o + i) * 2] = us[0]; uvs[(o + i) * 2 + 1] = us[1]; } }
        else for (let t = 0; t < cnt; t += 3) {
          const a = t * 3, b = a + 3, d = a + 6;
          const e1x = pa[b] - pa[a], e1y = pa[b + 1] - pa[a + 1], e1z = pa[b + 2] - pa[a + 2], e2x = pa[d] - pa[a], e2y = pa[d + 1] - pa[a + 1], e2z = pa[d + 2] - pa[a + 2];
          let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x; const ln = Math.hypot(nx, ny, nz) || 1; nx /= ln; ny /= ln; nz /= ln;
          const cz = (pa[a + 2] + pa[b + 2] + pa[d + 2]) / 3;
          const proj = (op.top || ny > 0.62) ? 2 : (Math.abs(nz) > 0.2 ? (nz > 0 ? 0 : 1) : (cz >= 0 ? 0 : 1));
          if (this.hm && proj === 2 && !op.top && !op.uo) hmTri(this.hm, pa, a, ox, oy); /* s27c: top-view height map (photo tops) */
          const ux = op.uo ? op.uo[0] : 0, uy = op.uo && proj !== 2 ? op.uo[1] : 0; /* s24a: uo = atlas offset (endplates paint in a free part of the side view) */
          for (let k = 0; k < 3; k++) { const j = a + k * 3; const w = uvFor(pa[j] + ox + ux, pa[j + 1] + oy + uy, pa[j + 2], proj); uvs[(o + t + k) * 2] = w[0]; uvs[(o + t + k) * 2 + 1] = w[1]; }
        }
      }
      o += cnt;
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (uv) geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.computeBoundingSphere(); return geo;
  }
  dispose() { this.list.forEach(([g]) => g.dispose()); this.list = []; }
}
// lofted tube along x through cross-sections [x, halfWidth, yBottom, yTop, squareness]
function loft(secs, R = 12) {
  const pos = [], idx = [];
  secs.forEach(([x, hw, yb, yt, n, tp]) => {
    const yc = (yb + yt) / 2, hh = (yt - yb) / 2, e = 2 / (n || 3.2), t = tp || 0;
    for (let k = 0; k < R; k++) { const a = k / R * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), ys = Math.sign(sa) * Math.pow(Math.abs(sa), e);
      pos.push(x, yc + hh * ys, hw * Math.sign(ca) * Math.pow(Math.abs(ca), e) * (1 - t * (0.5 + 0.5 * ys))); }
  });
  const S = secs.length;
  for (let s = 0; s < S - 1; s++) for (let k = 0; k < R; k++) { const a = s * R + k, b = s * R + (k + 1) % R, c = a + R, d = b + R; idx.push(a, c, b, b, c, d); }
  const c0 = pos.length / 3; pos.push(secs[0][0], (secs[0][2] + secs[0][3]) / 2, 0);
  const c1 = c0 + 1; const L = secs[S - 1]; pos.push(L[0], (L[2] + L[3]) / 2, 0);
  for (let k = 0; k < R; k++) { idx.push(c0, k, (k + 1) % R); idx.push(c1, (S - 1) * R + (k + 1) % R, (S - 1) * R + k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const p = g.attributes.position, nn = g.attributes.normal; let dot = 0;
  for (let i = 0; i < R; i++) dot += (p.getZ(R + i) * nn.getZ(R + i)) + ((p.getY(R + i) - (secs[1][2] + secs[1][3]) / 2) * nn.getY(R + i));
  if (dot < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); }
  return g;
}
function plate(shape2d, thick) { const s = new THREE.Shape(); shape2d.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2); }
// an airfoil section (chord c along -x from the leading edge at 0, thickness t) extruded along z by span
function foil(c, t, span, camber = 0.25) { const pts = []; const N = 7;
  for (let i = 0; i <= N; i++) { const u = i / N; pts.push([-u * c, t * (camber * Math.sin(u * Math.PI)) + t * 0.5 * Math.sqrt(Math.max(0, 1 - Math.pow(2 * u - 1, 2))) * (1 - u * 0.4)]); }
  for (let i = N - 1; i > 0; i--) { const u = i / N; pts.push([-u * c, t * (camber * Math.sin(u * Math.PI)) - t * 0.35 * Math.sqrt(Math.max(0, 1 - Math.pow(2 * u - 1, 2)))]); }
  return plate(pts, span); }
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r1, r2, h, n) => new THREE.CylinderGeometry(r1, r2, h, n || 10);
function rodGeo(a, b, r, n = 5, flat = 1) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz);
  const g = new THREE.CylinderGeometry(r, r, l, n); if (flat !== 1) g.scale(flat, 1, 1);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize());
  g.applyQuaternion(q); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return g; }
function tube(pts, r, segs = 24, rs = 6) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2]))), segs, r, rs, false); }


// ---------- s24a: swept aerofoil (front/rear wing elements as real curved sections) ----------
// st: [{ z, x, y, c, a, t }] — leading edge (x, y) at span z, chord c, angle a (rad, + = trailing edge UP: downforce), thickness ratio t; camber bulges downward (inverted wing)
function wingGeo(st, camb = 0.06, P = 9) {
  const pos = [], idx = [], ring = [];
  for (let i = 0; i <= P; i++) { const u = i / P; ring.push(u); }
  const sec = (s) => { const pts = [], c = s.c, t = s.t || 0.1, ca = Math.cos(s.a), sa = Math.sin(s.a);
    const th = u => 5 * t * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u * u * u - 0.1036 * u * u * u * u);
    const up = [], lo = [];
    for (const u of ring) { const yc = -camb * 4 * u * (1 - u) * c, h = th(u) * c; up.push([-u * c, yc + h * 0.6]); lo.push([-u * c, yc - h * 0.9]); }
    const loop = up.concat(lo.slice(1, -1).reverse());
    return loop.map(([x, y]) => [s.x + x * ca + y * sa, s.y - x * sa + y * ca, s.z]); };
  const R = 2 * (P + 1) - 2;
  st.forEach(s => sec(s).forEach(p => pos.push(p[0], p[1], p[2])));
  for (let k = 0; k < st.length - 1; k++) for (let j = 0; j < R; j++) { const a = k * R + j, b = k * R + (j + 1) % R, c = a + R, d = b + R; idx.push(a, b, c, b, d, c); }
  const cap = (k, flip) => { const c0 = pos.length / 3; let cx = 0, cy = 0; for (let j = 0; j < R; j++) { cx += pos[(k * R + j) * 3]; cy += pos[(k * R + j) * 3 + 1]; } pos.push(cx / R, cy / R, st[k].z);
    for (let j = 0; j < R; j++) { const a = k * R + j, b = k * R + (j + 1) % R; flip ? idx.push(c0, b, a) : idx.push(c0, a, b); } };
  cap(0, false); cap(st.length - 1, true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // orientation check: normals should point away from each section's centre
  const p = g.attributes.position, n = g.attributes.normal; let dot = 0; const k0 = Math.min(1, st.length - 1);
  let mx = 0, my = 0; for (let j = 0; j < R; j++) { mx += p.getX(k0 * R + j); my += p.getY(k0 * R + j); } mx /= R; my /= R;
  for (let j = 0; j < R; j++) { const i = k0 * R + j; dot += (p.getX(i) - mx) * n.getX(i) + (p.getY(i) - my) * n.getY(i); }
  if (dot < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); }
  return g;
}
// spanwise stations from 0..1 profile functions: f(s) -> {x, y, c, a}; z from z0 to z1 (s = 0..1), N stations (denser at the tip)
function stations(z0, z1, N, f) { const out = []; for (let i = 0; i <= N; i++) { const s = 1 - Math.pow(1 - i / N, 1.6), z = z0 + (z1 - z0) * s; out.push(Object.assign({ z }, f(s))); } return out; }
const ramp = (s, s0) => s <= s0 ? 0 : Math.pow((s - s0) / (1 - s0), 2);

// ---------- s24a: per-team 2026 shape parameters (see NOTES "s24a shapes"); every team = SHAPE0 deep-merged with its own entry ----------
// loft section: [x, halfWidth, yBottom, yTop, squareness, topTaper(0 = box/ellipse, 1 = triangle to a ridge)]
const SHAPE0 = {
  nose: { x: 2.55, w: 0.055, yb: 0.12, yt: 0.2, n: 2.6, tp: 0.25, w2: 0.11, h2: 0.4, droop: 0, pill: 'main' },   // tip; w2/h2 = half-width / top at x 2.2
  tub: { w: 0.25, top: 0.63, tp: 0.25 },                                                                        // chassis at the front bulkhead (x 1.35)
  pod: { inX: 0.64, inYb: 0.24, inYt: 0.5, inW: 0.19, inN: 3.2, z: 0.58, top: [0.5, 0.56, 0.565, 0.5, 0.4, 0.3, 0.2], w: [0.15, 0.21, 0.235, 0.22, 0.18, 0.13, 0.06], under: [0.2, 0.13, 0.1, 0.1, 0.1, 0.1, 0.1], tp: 0.12, gills: 4, len: 1 },
  cover: { top: 0.82, w: 0.38, tp: 0.35, tail: 0.36, fin: 1, finTop: 0.97, finBack: -2.2, air: 0.6, airW: 0.15, airTop: 1.0, airTp: 0.45, cannon: 0, louvre: 0 },
  // s24a wings at real 2026 size (the player: "still too big"): FW span 1.5 m, total chord ≈0.27 m real (design x is stretched ×1.333 in front, see warpX),
  // 2–4 cm thick elements, 7–12 cm off the ground, endplates ≤0.25 m; RW span 1.0 m, main+flap ≈0.35 m real (×0.61 behind the rear axle), top ≈0.95 m
  fw: { half: 0.75, le: 2.62, sweep: 0.05, mainC: 0.11, mainT: 0.17, mainY: 0.07, dih: 0.035, tipRise: 0.025, inner: 0.1, pv: [2.485, 0.085],
        f1: { x: 2.485, c: 0.066, y0: 0.08, y1: 0.098, a0: 0.4, a1: 0.55, curl: 0.06, aCurl: 0.55, cw: 0.15, t: 0.2 }, f2: { x: 2.438, c: 0.056, y0: 0.1, y1: 0.12, a0: 0.62, a1: 0.85, curl: 0.065, aCurl: 0.6, cw: 0.1, t: 0.2 },
        plate: [[2.560, 0.025], [2.540, 0.2], [2.260, 0.222], [2.120, 0.13], [2.150, 0.025]] },
  rw: { half: 0.54, le: -1.92, tipBack: -0.02, mainC: 0.49, camb: 0.05, mainY: 0.97, mainA: 0.08, tipA: 0.08, mainT: 0.08, flapT: 0.08, spoon: 0.01, tipDrop: 0.04, tipS: 0.75, flapX: -2.36, flapY: 1.0, flapC: 0.25, flapA: 0.5,
        ep: [[-1.92, 1.03], [-2.9, 1.03], [-2.88, 0.8], [-2.64, 0.52], [-2.6, 0.3], [-2.5, 0.3], [-2.38, 0.55], [-2.0, 0.78]], epFootZ: 0.36, strutT: 0.012, pillar: 'twin', shut: 0, open: 0.5 },
  mirror: 'chassis', halo: 'plain', tcamY: 1.04,
};
const SHAPES = {
  // McLaren MCL40 (the player's launch/test photos): long slim nose to the main plane, high narrow letterbox inlet, deep undercut, steep downwash ramp, low tail, square-top rear wing on one swan neck
  // McLaren MCL40 (the player's photos): needle nose with a ridged top, wide high letterbox inlet over a deep undercut, full rounded sidepod, LOW engine cover that tapers fast,
  // narrow triangular airbox, small fin, slim chassis-mounted mirrors, twin rear-wing pillars, parallelogram front endplates
  mclaren: { nose: { x: 2.57, w: 0.038, yb: 0.11, yt: 0.18, n: 2.2, tp: 0.45, w2: 0.09, h2: 0.39 }, tub: { w: 0.24, top: 0.62, tp: 0.35 },
    pod: { inX: 0.64, inYb: 0.36, inYt: 0.5, inW: 0.205, inN: 5, top: [0.52, 0.565, 0.555, 0.48, 0.385, 0.29, 0.2], w: [0.17, 0.225, 0.245, 0.225, 0.18, 0.13, 0.06], under: [0.3, 0.18, 0.12, 0.1, 0.1, 0.1, 0.1], tp: 0.18 },
    cover: { fin: 0.55, finTop: 0.9, sec: [[-0.3, 0.42, 0.14, 0.76, 3.6, 0.1], [-0.75, 0.38, 0.14, 0.8, 3, 0.2], [-1.2, 0.3, 0.16, 0.66, 2.8, 0.35], [-1.7, 0.2, 0.18, 0.52, 2.6, 0.4], [-2.15, 0.11, 0.2, 0.42, 2.4, 0.35], [-2.45, 0.065, 0.22, 0.35, 2.2, 0.2]],
      airSec: [[-0.4, 0.12, 0.72, 0.97, 2.6, 0.78], [-0.5, 0.14, 0.72, 1.0, 2.6, 0.82], [-0.66, 0.15, 0.72, 1.01, 2.4, 0.8], [-0.95, 0.13, 0.7, 0.9, 2.4, 0.6], [-1.3, 0.07, 0.66, 0.76, 2.4, 0.4]] },
    fw: { plate: [[2.560, 0.025], [2.530, 0.21], [2.240, 0.22], [2.130, 0.12], [2.160, 0.025]] }, rw: { pillar: 'twin', mainY: 0.85, flapY: 0.875, ep: [[-1.92, 0.9], [-2.9, 0.9], [-2.88, 0.72], [-2.64, 0.5], [-2.6, 0.3], [-2.5, 0.3], [-2.38, 0.52], [-2.0, 0.7]] }, mirror: 'chassis', halo: 'plain' },
  // Red Bull RB22: narrow nose with a broad tip onto the main plane, wide shallow inlet set high, very steep ramp + big undercut, slim cover, small fin
  // Red Bull RB22 (the player's launch photos + Austria): broad flat 'duck' nose tip, small high P-shaped inlet, very deep undercut + steep downwash ramp, HIGH long
  // engine cover running flat to the rear wing with a cooling cannon, big round/oval airbox, no shark fin, mirrors on twin stalks from the sidepods, faired halo, one central pillar
  redbull: { nose: { x: 2.54, w: 0.085, yb: 0.12, yt: 0.2, n: 3.6, tp: 0.05, w2: 0.12, h2: 0.4 }, tub: { w: 0.26, top: 0.63, tp: 0.15 },
    pod: { inX: 0.55, inYb: 0.41, inYt: 0.555, inW: 0.13, inN: 2.4, top: [0.57, 0.605, 0.6, 0.5, 0.36, 0.24, 0.17], w: [0.15, 0.2, 0.245, 0.235, 0.19, 0.13, 0.06], under: [0.4, 0.25, 0.14, 0.1, 0.1, 0.1, 0.1], tp: 0.06 },
    cover: { fin: 0, cannon: 1, tail: 0.55, sec: [[-0.3, 0.42, 0.14, 0.77, 3.6, 0.1], [-0.75, 0.36, 0.14, 0.85, 3, 0.25], [-1.2, 0.27, 0.16, 0.81, 2.8, 0.42], [-1.7, 0.18, 0.18, 0.75, 2.6, 0.5], [-2.1, 0.12, 0.2, 0.67, 2.4, 0.45], [-2.42, 0.08, 0.22, 0.58, 2.2, 0.3]],
      airSec: [[-0.37, 0.16, 0.73, 1.03, 2.0, 0.0], [-0.48, 0.175, 0.72, 1.06, 2.05, 0.04], [-0.7, 0.175, 0.72, 1.06, 2.2, 0.1], [-1.0, 0.14, 0.72, 0.99, 2.4, 0.3], [-1.4, 0.08, 0.7, 0.88, 2.4, 0.5]] },
    fw: { dih: 0.045, plate: [[2.570, 0.02], [2.560, 0.215], [2.280, 0.225], [2.130, 0.14], [2.160, 0.02]] },
    rw: { pillar: 'single', tipDrop: 0.06 }, mirror: 'pod', halo: 'faired' },
  /* ---- s27b: the other 9 teams fitted on side-on photos (research/cand) + the player's photos; BASE27 is merged first (real 2026 nose height on the
     wheel-hub line, tall front endplates, flaps rising to the nose), then the team's own nose / tub / pod / cover / airbox / wings / mirrors / halo ---- */
  mercedes: { /* W17: long slim flat nose with a slight droop, small high rectangular inlet, very slim pod with a deep undercut and a long steep ramp,
      slim high cover, low small fin, rounded-triangle airbox, single pillar, squared endplates, 6 gills */
    nose: { x: 2.59, w: 0.042, yb: 0.28, yt: 0.37, n: 2.4, tp: 0.3, w2: 0.095, h2: 0.4, droop: 0.02 }, tub: { w: 0.245, top: 0.63, tp: 0.25 },
    pod: { inX: 0.66, inYb: 0.39, inYt: 0.535, inW: 0.15, inN: 4.2, top: [0.545,  0.585,  0.58,  0.53,  0.48,  0.36,  0.21], w: [0.13, 0.19, 0.215, 0.2, 0.16, 0.11, 0.05], under: [0.37, 0.22, 0.13, 0.1, 0.1, 0.1, 0.1], tp: 0.12, gills: 6 },
    cover: { fin: 0.45, finTop: 0.92, cannon: 0, sec: [[-0.3,  0.41,  0.14,  0.77,  3.6,  0.1],  [-0.75,  0.36,  0.14,  0.86,  3,  0.22],  [-1.2,  0.28,  0.16,  0.93,  2.8,  0.36],  [-1.7,  0.19,  0.18,  0.88,  2.6,  0.44],  [-2.1,  0.12,  0.2,  0.74,  2.4,  0.4],  [-2.42,  0.07,  0.22,  0.52,  2.2,  0.25]],
      airSec: [[-0.4, 0.12, 0.72, 0.98, 2.4, 0.6], [-0.5, 0.14, 0.72, 1.01, 2.4, 0.66], [-0.66, 0.145, 0.72, 1.02, 2.3, 0.62], [-0.95, 0.12, 0.7, 0.93, 2.4, 0.5], [-1.3, 0.07, 0.66, 0.84, 2.4, 0.4]] },
    fw: { plate: [[2.565, 0.025], [2.555, 0.3], [2.29, 0.31], [2.13, 0.17], [2.15, 0.025]] },
    rw: { pillar: 'single', ep: [[-1.92, 1.04], [-2.9, 1.04], [-2.88, 0.8], [-2.64, 0.52], [-2.6, 0.3], [-2.5, 0.3], [-2.38, 0.55], [-1.98, 0.8]] }, mirror: 'chassis', halo: 'plain' },
  ferrari: { /* SF-26: wider rounded flat-bottomed nose, wide fairly low inlet with an overbite, bulky 'bathtub' pod with a gentle ramp, big undercut,
      bulky high cover with a cooling outlet, medium fin, wide rounded-triangle airbox, slightly spooned main plane, single pillar, cut-back endplate corner */
    nose: { x: 2.57, w: 0.07, yb: 0.28, yt: 0.37, n: 3.2, tp: 0.12, w2: 0.125, h2: 0.41 }, tub: { w: 0.265, top: 0.645, tp: 0.15 },
    pod: { inX: 0.6, inYb: 0.33, inYt: 0.5, inW: 0.2, inN: 4.5, top: [0.535,  0.58,  0.585,  0.575,  0.55,  0.46,  0.24], w: [0.17, 0.23, 0.25, 0.235, 0.19, 0.13, 0.06], under: [0.3, 0.18, 0.12, 0.1, 0.1, 0.1, 0.1], tp: 0.04, gills: 3 },
    cover: { fin: 0.6, finTop: 0.95, cannon: 1, tail: 0.64, sec: [[-0.3,  0.43,  0.14,  0.78,  3.6,  0.08],  [-0.75,  0.4,  0.14,  0.88,  3.2,  0.18],  [-1.2,  0.32,  0.16,  0.94,  3,  0.28],  [-1.7,  0.22,  0.18,  0.89,  2.8,  0.36],  [-2.1,  0.14,  0.2,  0.75,  2.5,  0.34],  [-2.42,  0.08,  0.22,  0.525,  2.2,  0.25]],
      airSec: [[-0.4, 0.15, 0.72, 0.99, 2.6, 0.55], [-0.5, 0.17, 0.72, 1.02, 2.6, 0.6], [-0.66, 0.175, 0.72, 1.03, 2.5, 0.58], [-0.95, 0.15, 0.7, 0.95, 2.5, 0.45], [-1.3, 0.09, 0.66, 0.86, 2.4, 0.35]] },
    fw: { plate: [[2.565, 0.025], [2.55, 0.29], [2.28, 0.3], [2.13, 0.16], [2.15, 0.025]] },
    rw: { pillar: 'single', spoon: 0.03, ep: [[-2.04, 1.03], [-2.9, 1.03], [-2.9, 0.8], [-2.64, 0.52], [-2.6, 0.3], [-2.5, 0.3], [-2.38, 0.55], [-2.0, 0.78], [-1.92, 0.93]] }, mirror: 'chassis', halo: 'plain' },
  aston: { /* AMR26 (Newey): long narrow drooped nose, very high narrow near-vertical slot inlet over a huge undercut, very slim pod with an extreme ramp,
      big louvre panel, slim tight cover, small fin, narrow rounded-triangle airbox, strongly curled flaps, tall squared endplates, single pillar */
    nose: { x: 2.61, w: 0.035, yb: 0.26, yt: 0.34, n: 2.2, tp: 0.4, w2: 0.085, h2: 0.39, droop: 0.03 }, tub: { w: 0.24, top: 0.63, tp: 0.3 },
    pod: { inX: 0.58, inYb: 0.42, inYt: 0.6, inW: 0.1, inN: 2.6, top: [0.62,  0.63,  0.6,  0.55,  0.5,  0.38,  0.2], w: [0.12, 0.18, 0.21, 0.2, 0.16, 0.11, 0.05], under: [0.42, 0.26, 0.14, 0.1, 0.1, 0.1, 0.1], tp: 0.1, gills: 8 },
    cover: { fin: 0.4, finTop: 0.9, louvre: 4, sec: [[-0.3,  0.4,  0.14,  0.77,  3.6,  0.1],  [-0.75,  0.34,  0.14,  0.86,  3,  0.25],  [-1.2,  0.25,  0.16,  0.91,  2.8,  0.42],  [-1.7,  0.17,  0.18,  0.86,  2.6,  0.48],  [-2.1,  0.11,  0.2,  0.72,  2.4,  0.42],  [-2.42,  0.065,  0.22,  0.51,  2.2,  0.28]],
      airSec: [[-0.4, 0.11, 0.72, 0.98, 2.4, 0.65], [-0.5, 0.13, 0.72, 1.01, 2.4, 0.7], [-0.66, 0.135, 0.72, 1.02, 2.3, 0.68], [-0.95, 0.11, 0.7, 0.93, 2.4, 0.5], [-1.3, 0.065, 0.66, 0.84, 2.4, 0.4]] },
    fw: { f1: { curl: 0.095, aCurl: 0.7 }, f2: { curl: 0.1, aCurl: 0.75 }, plate: [[2.6, 0.025], [2.56, 0.31], [2.3, 0.32], [2.13, 0.17], [2.15, 0.025]] },
    rw: { pillar: 'single', ep: [[-1.92, 1.06], [-2.9, 1.06], [-2.88, 0.8], [-2.64, 0.52], [-2.6, 0.3], [-2.5, 0.3], [-2.38, 0.55], [-1.98, 0.82]] }, mirror: 'chassis', halo: 'plain' },
  alpine: { /* A526: long slim flat nose, wide medium-height letterbox inlet, long pod with a moderate ramp and deep undercut, medium cover, small fin,
      rounded-triangle airbox, big flat endplate panels, single pillar, squared endplates */
    nose: { x: 2.59, w: 0.045, yb: 0.28, yt: 0.37, n: 2.6, tp: 0.25, w2: 0.1, h2: 0.4 }, tub: { w: 0.25, top: 0.635 },
    pod: { inX: 0.62, inYb: 0.34, inYt: 0.5, inW: 0.2, inN: 5, top: [0.53,  0.575,  0.58,  0.57,  0.55,  0.45,  0.23], w: [0.16, 0.22, 0.24, 0.225, 0.18, 0.12, 0.055], under: [0.31, 0.19, 0.12, 0.1, 0.1, 0.1, 0.1], tp: 0.08, gills: 4 },
    cover: { fin: 0.45, finTop: 0.92, sec: [[-0.3,  0.42,  0.14,  0.77,  3.6,  0.1],  [-0.75,  0.37,  0.14,  0.86,  3,  0.2],  [-1.2,  0.29,  0.16,  0.93,  2.8,  0.34],  [-1.7,  0.2,  0.18,  0.88,  2.6,  0.42],  [-2.1,  0.12,  0.2,  0.74,  2.4,  0.38],  [-2.42,  0.07,  0.22,  0.52,  2.2,  0.25]],
      airSec: [[-0.4, 0.12, 0.72, 0.98, 2.5, 0.55], [-0.5, 0.14, 0.72, 1.01, 2.5, 0.6], [-0.66, 0.145, 0.72, 1.02, 2.4, 0.58], [-0.95, 0.12, 0.7, 0.93, 2.4, 0.45], [-1.3, 0.07, 0.66, 0.84, 2.4, 0.38]] },
    fw: { plate: [[2.57, 0.025], [2.56, 0.32], [2.24, 0.33], [2.1, 0.2], [2.13, 0.025]] },
    rw: { pillar: 'single' }, mirror: 'chassis', halo: 'plain' },
  williams: { /* FW48: long slim nose with a wider rounded low tip, wide letterbox inlet with a chin, flat top shelf then a long ramp, moderate undercut,
      slim tight cover, small fin, round 'barrel' airbox, 4-element wing with tall squared endplates, twin pillars, forward-swept cut endplate tops */
    nose: { x: 2.57, w: 0.06, yb: 0.26, yt: 0.35, n: 3.0, tp: 0.15, w2: 0.11, h2: 0.4 }, tub: { w: 0.25, top: 0.635, tp: 0.2 },
    pod: { inX: 0.62, inYb: 0.36, inYt: 0.52, inW: 0.22, inN: 5.5, top: [0.53,  0.57,  0.575,  0.57,  0.56,  0.47,  0.24], w: [0.17, 0.23, 0.25, 0.235, 0.19, 0.13, 0.06], under: [0.28, 0.18, 0.12, 0.1, 0.1, 0.1, 0.1], tp: 0.03, gills: 3 },
    cover: { fin: 0.4, finTop: 0.9, sec: [[-0.3,  0.41,  0.14,  0.77,  3.6,  0.1],  [-0.75,  0.36,  0.14,  0.87,  3,  0.18],  [-1.2,  0.28,  0.16,  0.94,  2.8,  0.3],  [-1.7,  0.19,  0.18,  0.89,  2.6,  0.4],  [-2.1,  0.12,  0.2,  0.75,  2.4,  0.38],  [-2.42,  0.07,  0.22,  0.525,  2.2,  0.25]],
      airSec: [[-0.4, 0.13, 0.73, 1.0, 2.0, 0.0], [-0.5, 0.14, 0.72, 1.03, 2.0, 0.0], [-0.66, 0.14, 0.72, 1.03, 2.1, 0.05], [-0.95, 0.12, 0.7, 0.95, 2.3, 0.3], [-1.3, 0.07, 0.66, 0.85, 2.4, 0.4]] },
    fw: { plate: [[2.565, 0.025], [2.555, 0.31], [2.27, 0.32], [2.12, 0.18], [2.15, 0.025]] },
    rw: { pillar: 'twin', ep: [[-1.86, 0.97], [-2.1, 1.04], [-2.9, 1.04], [-2.88, 0.8], [-2.64, 0.52], [-2.6, 0.3], [-2.5, 0.3], [-2.38, 0.55], [-1.98, 0.78]] }, mirror: 'chassis', halo: 'plain' },
  rb: { /* VCARB 03 (Red Bull parts): slim nose with a broad tip, medium rectangular inlet with an overbite, bulkier pod than the RB22, deep undercut,
      high RB-style cover, small fin, oval airbox, sidepod-stalk mirrors, faired halo, single pillar */
    nose: { x: 2.53, w: 0.075, yb: 0.28, yt: 0.36, n: 3.4, tp: 0.08, w2: 0.12, h2: 0.4 }, tub: { w: 0.26, top: 0.63, tp: 0.15 },
    pod: { inX: 0.58, inYb: 0.37, inYt: 0.54, inW: 0.16, inN: 3.2, top: [0.56,  0.6,  0.6,  0.565,  0.53,  0.42,  0.22], w: [0.15, 0.21, 0.245, 0.23, 0.185, 0.13, 0.06], under: [0.36, 0.22, 0.13, 0.1, 0.1, 0.1, 0.1], tp: 0.08, gills: 4 },
    cover: { fin: 0.3, finTop: 0.88, tail: 0.5, sec: [[-0.3,  0.42,  0.14,  0.77,  3.6,  0.1],  [-0.75,  0.37,  0.14,  0.86,  3,  0.24],  [-1.2,  0.28,  0.16,  0.95,  2.8,  0.4],  [-1.7,  0.19,  0.18,  0.9,  2.6,  0.46],  [-2.1,  0.12,  0.2,  0.76,  2.4,  0.42],  [-2.42,  0.08,  0.22,  0.53,  2.2,  0.28]],
      airSec: [[-0.37, 0.15, 0.73, 1.01, 2.1, 0.08], [-0.48, 0.165, 0.72, 1.04, 2.1, 0.1], [-0.7, 0.165, 0.72, 1.04, 2.2, 0.15], [-1.0, 0.13, 0.72, 0.97, 2.4, 0.3], [-1.4, 0.075, 0.7, 0.87, 2.4, 0.5]] },
    fw: { dih: 0.045, plate: [[2.6, 0.025], [2.56, 0.29], [2.28, 0.3], [2.13, 0.16], [2.15, 0.025]] },
    rw: { pillar: 'single' }, mirror: 'pod', halo: 'faired' },
  haas: { /* VF-26: long slim flat-topped nose with a rounded narrow tip, compact high inlet set forward over a big undercut, tall flat 'bathtub' pod that
      drops late at the rear wheel, broad flat-sided bulky cover tapering late, oval airbox, single pillar, cut top-front endplate corner */
    nose: { x: 2.61, w: 0.045, yb: 0.27, yt: 0.36, n: 2.8, tp: 0.12, w2: 0.1, h2: 0.4 }, tub: { w: 0.25, top: 0.64, tp: 0.15 },
    pod: { inX: 0.66, inYb: 0.38, inYt: 0.54, inW: 0.16, inN: 4.5, top: [0.55,  0.595,  0.6,  0.595,  0.58,  0.5,  0.26], w: [0.15, 0.21, 0.235, 0.23, 0.2, 0.14, 0.06], under: [0.36, 0.22, 0.14, 0.11, 0.1, 0.1, 0.1], tp: 0.02, gills: 5, len: 1.04 },
    cover: { fin: 0.35, finTop: 0.9, sec: [[-0.3,  0.43,  0.14,  0.78,  3.8,  0.06],  [-0.75,  0.4,  0.14,  0.88,  3.4,  0.12],  [-1.2,  0.35,  0.16,  0.94,  3.2,  0.18],  [-1.7,  0.27,  0.18,  0.89,  3,  0.25],  [-2.1,  0.16,  0.2,  0.75,  2.6,  0.3],  [-2.42,  0.08,  0.22,  0.525,  2.2,  0.25]],
      airSec: [[-0.4, 0.13, 0.72, 0.99, 3.0, 0.15], [-0.5, 0.15, 0.72, 1.02, 3.0, 0.18], [-0.66, 0.155, 0.72, 1.03, 2.8, 0.2], [-0.95, 0.13, 0.7, 0.95, 2.6, 0.3], [-1.3, 0.08, 0.66, 0.86, 2.4, 0.35]] },
    fw: { plate: [[2.565, 0.025], [2.55, 0.27], [2.3, 0.28], [2.15, 0.15], [2.16, 0.025]] },
    rw: { pillar: 'single', ep: [[-2.06, 1.03], [-2.9, 1.03], [-2.88, 0.8], [-2.64, 0.52], [-2.6, 0.3], [-2.5, 0.3], [-2.38, 0.55], [-2.0, 0.78], [-1.92, 0.9]] }, mirror: 'chassis', halo: 'plain' },
  audi: { /* R26: long slim nose with a narrow rounded tip on the main plane, high narrow letterbox under a protruding lip, strong undercut, a high level
      shoulder that drops steeply just ahead of the rear tyre, compact tight cover with louvres, sharp TRIANGULAR airbox, low squared endplates,
      twin swan necks, mirrors on stalks from the sidepods, cut-down front endplate corner */
    nose: { x: 2.63, w: 0.04, yb: 0.27, yt: 0.36, n: 2.4, tp: 0.3, w2: 0.095, h2: 0.4 }, tub: { w: 0.245, top: 0.63, tp: 0.25 },
    pod: { inX: 0.6, inYb: 0.4, inYt: 0.53, inW: 0.17, inN: 5, top: [0.55,  0.59,  0.595,  0.595,  0.59,  0.5,  0.24], w: [0.14, 0.2, 0.225, 0.22, 0.19, 0.12, 0.055], under: [0.38, 0.23, 0.14, 0.1, 0.1, 0.1, 0.1], tp: 0.05, gills: 0 },
    cover: { fin: 0.35, finTop: 0.88, louvre: 4, sec: [[-0.3,  0.4,  0.14,  0.77,  3.6,  0.1],  [-0.75,  0.35,  0.14,  0.85,  3,  0.25],  [-1.2,  0.26,  0.16,  0.9,  2.8,  0.4],  [-1.7,  0.17,  0.18,  0.85,  2.6,  0.45],  [-2.1,  0.11,  0.2,  0.71,  2.4,  0.4],  [-2.42,  0.065,  0.22,  0.505,  2.2,  0.25]],
      airSec: [[-0.4, 0.13, 0.72, 0.99, 2.0, 0.92], [-0.5, 0.15, 0.72, 1.03, 2.0, 0.95], [-0.66, 0.155, 0.72, 1.04, 2.0, 0.92], [-0.95, 0.12, 0.7, 0.95, 2.2, 0.7], [-1.3, 0.07, 0.66, 0.84, 2.4, 0.45]] },
    fw: { plate: [[2.565, 0.025], [2.55, 0.24], [2.27, 0.25], [2.13, 0.13], [2.15, 0.025]] },
    rw: { pillar: 'swan2', ep: [[-2.1, 1.04], [-2.9, 1.04], [-2.88, 0.8], [-2.64, 0.52], [-2.6, 0.3], [-2.5, 0.3], [-2.38, 0.55], [-2.0, 0.76], [-1.92, 0.88]] }, mirror: 'pod', halo: 'plain' },
  cadillac: { /* MAC-26: long slim pointed nose drooping onto the main plane, high wide letterbox with the top lip pushed forward over a very deep undercut,
      smooth ramp to the floor (long teardrop), medium cover tight at the back, low small fin, rounded-triangle airbox, tall plain endplates with a rounded
      top-front corner, big flat RW endplates with a rounded top-rear corner, twin pillars */
    nose: { x: 2.63, w: 0.04, yb: 0.25, yt: 0.34, n: 2.4, tp: 0.35, w2: 0.095, h2: 0.4, droop: 0.04 }, tub: { w: 0.25, top: 0.635, tp: 0.25 },
    pod: { inX: 0.62, inYb: 0.38, inYt: 0.55, inW: 0.21, inN: 5, top: [0.56,  0.59,  0.585,  0.55,  0.5,  0.4,  0.22], w: [0.16, 0.22, 0.24, 0.22, 0.18, 0.13, 0.06], under: [0.36, 0.22, 0.13, 0.1, 0.1, 0.1, 0.1], tp: 0.1, gills: 4, len: 1.04 },
    cover: { fin: 0.4, finTop: 0.88, sec: [[-0.3,  0.41,  0.14,  0.77,  3.6,  0.1],  [-0.75,  0.36,  0.14,  0.86,  3,  0.22],  [-1.2,  0.28,  0.16,  0.9,  2.8,  0.36],  [-1.7,  0.19,  0.18,  0.85,  2.6,  0.44],  [-2.1,  0.12,  0.2,  0.71,  2.4,  0.4],  [-2.42,  0.07,  0.22,  0.505,  2.2,  0.25]],
      airSec: [[-0.4, 0.12, 0.72, 0.98, 2.4, 0.6], [-0.5, 0.14, 0.72, 1.02, 2.4, 0.66], [-0.66, 0.145, 0.72, 1.03, 2.3, 0.62], [-0.95, 0.12, 0.7, 0.94, 2.4, 0.5], [-1.3, 0.07, 0.66, 0.84, 2.4, 0.4]] },
    fw: { plate: [[2.55, 0.025], [2.555, 0.27], [2.5, 0.31], [2.26, 0.31], [2.12, 0.17], [2.15, 0.025]] },
    rw: { pillar: 'twin', ep: [[-1.92, 1.03], [-2.76, 1.03], [-2.86, 0.99], [-2.9, 0.91], [-2.88, 0.8], [-2.64, 0.52], [-2.6, 0.3], [-2.5, 0.3], [-2.38, 0.55], [-2.0, 0.78]] }, mirror: 'chassis', halo: 'plain' },
};
const RW_SHIFT = -0.15, RW_UO = [-RW_SHIFT * KR, 0]; /* s29l: design-x shift of the rear-wing elements (= -0.102 m real); RW_UO keeps their top paint where it was */
const BASE27 = { fw: { f1: { y0: 0.12, y1: 0.11 }, f2: { y0: 0.15, y1: 0.13 } }, rw: { mainY: 1.0, flapY: 1.03 } }; /* s27b: the flaps' inner ends climb to meet the higher 2026 nose */
const NEW27 = new Set(['mercedes', 'ferrari', 'aston', 'alpine', 'williams', 'rb', 'haas', 'audi', 'cadillac']);
function shapeFor(team) { const o = JSON.parse(JSON.stringify(SHAPE0)), s = SHAPES[team.id] || {}; const mg = (d, src) => { for (const k in src) { const v = src[k]; if (v && typeof v === 'object' && !Array.isArray(v) && d[k] && typeof d[k] === 'object' && !Array.isArray(d[k])) mg(d[k], v); else d[k] = v; } }; if (NEW27.has(team.id)) mg(o, BASE27); mg(o, s); if (NEW27.has(team.id)) o.rw.ep = o.rw.ep.map(p => [p[0], p[1] > 0.9 ? p[1] + 0.04 : p[1]]); if (NEW27.has(team.id) && !o.nose.keepH) { o.nose.yb -= 0.085; o.nose.yt -= 0.085; } /* s28k: 2026 noses come down onto the wing (photos: the tip sits on the main plane, not floating at hub height) */ o.rw.le += RW_SHIFT; o.rw.flapX += RW_SHIFT; /* s29l: the wing elements sit 0.1 m further back (their leading edge was over the middle of the rear tyre; the side photos put it over the back of the tyre) */ return o; } /* s27b: the 9 teams' rear wings sit 3-4 cm higher (photos) */

// ---------- the car ----------
const geoCache = new Map();
const H1 = { lvl: 1 }, LIV = { liv: true }, LIV1 = { liv: true, lvl: 1 }, WING = { liv: true, top: true }, WING1 = { liv: true, top: true, lvl: 1 }, FEP = { liv: true, uo: [0, 0.6] }, FEP1 = { liv: true, uo: [0, 0.6], lvl: 1 };
const TCO = { sw: 1 };
function buildBody(team, code, dIdx, tcC) {
  const L = liveryFor(team), SH = shapeFor(team), P = new Parts(), H = new Parts(), F = new Parts(), FF = new Parts();
  F.ox = SH.rw.flapX; FF.ox = SH.fw.pv[0]; // s24a: the flaps are built about their pivots; the warp needs their real place
  const fwx = 1.62, rwx = -1.78; // axle positions (m) — 2026 wheelbase 3.4 m
  const N = SH.nose, T = SH.tub, PD = SH.pod, CV = SH.cover, FW = SH.fw, RW = SH.rw;
  // ===== floor: plank, flat bottom, 2026 simplified edges, edge wing, fences, in-wash bargeboards =====
  P.add(plate([[1.15, 0], [-1.5, 0], [-1.5, 0.045], [1.15, 0.045]], 1.2), CARBON, 0, 0.035, 0);
  P.sym(plate([[1.0, 0], [-1.5, 0], [-1.5, 0.04], [0.75, 0.04]], 0.3), CARBON, 0, 0.035, 0.66);
  P.add(box(2.4, 0.012, 0.3), '#8a7a52', -0.2, 0.03, 0);                                    // the skid block plank (wood + titanium skids)
  P.sym(box(2.25, 0.07, 0.022), CARBON, -0.38, 0.1, 0.83, 0, 0, 0.02);                       // floor edge (upturned)
  P.sym(foil(0.5, 0.03, 0.12), CARBON, 0.25, 0.14, 0.8, 0, 0, 0.18, H1);                     // floor edge wing
  P.sym(box(1.6, 0.02, 0.05), L.edge || CARBON, -0.55, 0.137, 0.835, 0, 0, 0.02, H1);       // edge tip
  for (const [zz, ry] of [[0.3, 0.12], [0.41, 0.2], [0.52, 0.28]]) P.sym(plate([[1.15, 0.04], [0.65, 0.04], [0.7, 0.2], [1.1, 0.24]], 0.016), CARBON, 0, 0, zz, 0, ry, 0, H1); // floor fences
  P.sym(plate([[0.95, 0.06], [0.55, 0.06], [0.5, 0.36], [0.7, 0.38]], 0.02), CARBON, 0, 0, 0.8, 0, -0.18, 0, H1);   // 2026 in-wash bargeboard
  P.sym(plate([[0.9, 0.36], [0.62, 0.36], [0.6, 0.41], [0.86, 0.41]], 0.016), CARBON, 0, 0, 0.8, 0, -0.18, 0, H1);  // bargeboard top vane
  for (let k = 0; k < 4; k++) P.sym(box(0.06, 0.012, 0.18), DARK, -0.45 - k * 0.22, 0.083, 0.81, 0, 0, 0, H1); // edge slots
  // ===== survival cell + nose (per team: tip width/height/length, droop) =====
  const nx = N.x, dr = N.droop || 0;
  const nl = N.lift != null ? N.lift : 0.14; /* s24a: tip height from the photos */ const tYb = N.yb - dr + nl * 0.25, tYt = N.yt - dr + nl * 0.25; /* s28k: one smooth line from the tip up to the bulkhead (s24a had a step 0.2 m behind the tip) */
  SH._nose = [[nx, N.w, tYb, tYt, N.n, N.tp], [nx - 0.09, N.w * 1.1 + 0.004, tYb + 0.003, tYt + 0.022, N.n, N.tp], [nx - 0.2, N.w + (N.w2 - N.w) * 0.45, tYb + 0.01, tYt + 0.055, N.n, N.tp], [2.2, N.w2, 0.14, Math.max(N.h2 - 0.01, tYt + 0.1), 2.7, N.tp],
    [1.9, (N.w2 + T.w) * 0.5 + 0.02, 0.15, (Math.max(N.h2, tYt + 0.11) + T.top) / 2 + 0.04, 2.8, T.tp], [1.6, T.w - 0.04, 0.17, T.top - 0.08, 3, T.tp], [1.35, T.w, 0.19, T.top, 3, T.tp], [0.8, 0.32, 0.18, 0.66, 3.4, 0.1], [0.25, 0.39, 0.16, 0.72, 3.8, 0.05], [-0.35, 0.41, 0.14, 0.74, 3.8, 0.05]];
  { const mY = SH.fw.mainY + (SH.fw.mainT || 0.09) * SH.fw.mainC * 0.5; /* s28k: the nose sits ON the wing: a faired block from the tip's underside down to the main plane (the 2026 'neutral' centre section) */
    P.add(loft([[nx + 0.005, N.w * 0.8, mY, tYb + 0.03, 2.4, 0], [nx - 0.1, N.w * 0.95, mY, tYb + 0.035, 2.4, 0], [nx - 0.24, N.w * 0.7, mY + 0.01, tYb + 0.04, 2.4, 0]], 10), L.nosePyl || L.body, 0, 0, 0); }
  P.add(loft(SH._nose, 16), WHITE, 0, 0, 0, 0, 0, 0, 1, 1, 1, LIV);
  P.add(cyl(0.006, 0.006, 0.24, 4), TI, nx + 0.1, (N.yb + N.yt) / 2 - dr, 0, 0, 0, Math.PI / 2, 1, 1, 1, H1);    // pitot tube
  // cockpit opening (dark), padded rim and headrest
  P.add(loft([[0.3, 0.17, 0.66, 0.728, 2.6], [0.05, 0.215, 0.66, 0.738, 2.8], [-0.36, 0.205, 0.66, 0.745, 2.8]], 14), DARK);
  P.sym(box(0.5, 0.022, 0.03), '#16161a', -0.05, 0.742, 0.215, 0, 0, 0, H1);                                  // cockpit side bolsters (padding)
  // ===== engine cover, airbox, roll hoop, shark fin, cooling (per team bulk, taper, fin, airbox shape) =====
  const ct = CV.sec ? CV.sec[1][3] : CV.top, cw = CV.sec ? CV.sec[1][1] : CV.w;
  const covS = CV.sec || [[-0.3, cw + 0.03, 0.14, 0.76, 3.6, 0.1], [-0.75, cw, 0.14, ct, 3, CV.tp * 0.5], [-1.2, cw * 0.78, 0.16, ct - 0.12, 2.8, CV.tp], [-1.7, cw * 0.52, 0.18, ct - 0.27, 2.6, CV.tp], [-2.15, cw * 0.29, 0.2, CV.tail + 0.08, 2.4, CV.tp], [-2.45, 0.065, 0.22, CV.tail, 2.2, 0.2]];
  SH._cov = covS; P.add(loft(covS, 16), WHITE, 0, 0, 0, 0, 0, 0, 1, 1, 1, LIV);   /* engine cover: per-team sections (CV.sec) */
  const aT = CV.airTop, aw = CV.airW;
  const airS = CV.airSec || [[-0.4, aw * 0.85, 0.7, aT - 0.04, 2.6, CV.airTp], [-0.5, aw, 0.7, aT, 2.6, CV.airTp], [-0.66, aw * 1.03, 0.7, aT + 0.02, 2.4, CV.airTp], [-0.95, aw * 0.9, 0.7, aT - 0.07, 2.4, CV.airTp * 0.8], [-1.3, aw * 0.52, 0.66, ct - 0.04, 2.4, CV.airTp * 0.5]];
  P.add(loft(airS, 14), WHITE, 0, 0, 0, 0, 0, 0, 1, 1, 1, LIV);   /* airbox + roll hoop: per-team sections (CV.airSec) */
  { const a0 = airS[0], mw = a0[1] * 0.72, mb = a0[2] + (a0[3] - a0[2]) * 0.22, mt = a0[3] - (a0[3] - a0[2]) * 0.14; P.add(loft([[a0[0] + 0.005, mw, mb, mt, a0[4], a0[5]], [a0[0] - 0.02, mw, mb, mt, a0[4], a0[5]]], 12), DARK); }   /* airbox intake mouth */
  P.sym(loft([[-0.5, 0.05, 0.62, 0.72, 2.4], [-0.52, 0.05, 0.62, 0.72, 2.4]], 8), DARK, 0, 0, 0.17, 0, 0, 0, H1);        // roll-hoop side inlets
  { const a2 = airS[2] || airS[1], a3 = airS[3] || a2, ex = a2[0] - 0.03, k = a3[0] !== a2[0] ? (ex - a2[0]) / (a3[0] - a2[0]) : 0; SH._ers = [ex, a2[3] + (a3[3] - a2[3]) * k + 0.006]; } /* s29l: the ERS status light sits on top of the roll hoop, behind the T-cam */
  const tcY = Math.max(...airS.map(q => q[3])) + 0.03; { const tc = (tcC || (dIdx === 0 ? 'B' : 'Y')) === 'B' ? '#111111' : '#F5EE00'; P.add(box(0.06, 0.06, 0.045), tc, airS[1][0] - 0.06, tcY - 0.01, 0, 0, 0, 0, 1, 1, 1, TCO); P.add(box(0.09, 0.036, 0.23), tc, airS[1][0] - 0.06, tcY + 0.035, 0, 0, 0, 0, 1, 1, 1, TCO); } /* s29m (the player 11 PM Nov 2: "add on every car the black and yellow piece one teammate black one yellow"): the T-cam as a real T (stem + wide top), sized to read from the chase cams; real F1: the team's first car (first-listed driver) black, the second car fluorescent yellow (was the other way round) */
  P.add(cyl(0.012, 0.012, 0.09, 5), TI, airS[2][0] - 0.1, tcY - 0.01, 0, 0, 0, 0, 1, 1, 1, H1);                              // antenna
  if (CV.fin > 0) { const f = CV.fin, ft = ct + (CV.finTop - ct) * f, fb = CV.finBack;                                    // shark fin (2026: most are small)
    P.add(plate([[-0.95, ct + 0.1], [-1.25, ft], [fb + 0.05, ft - 0.1 * f], [fb - 0.03, CV.tail + 0.12], [-1.25, ct - 0.16], [-0.95, ct + 0.02]], 0.022), WHITE, 0, 0, 0, 0, 0, 0, 1, 1, 1, LIV); }
  for (let k = 0; k < CV.louvre; k++) P.sym(box(0.16, 0.01, 0.05), DARK, -1.35 - k * 0.1, ct - 0.2 - k * 0.028, cw * 0.52 - k * 0.012, 0.35, 0, -0.25, H1); // engine-cover louvres
  if (CV.cannon) P.add(loft([[-2.0, 0.07, CV.tail + 0.05, CV.tail + 0.17, 2.2], [-2.5, 0.06, CV.tail + 0.02, CV.tail + 0.13, 2.2]], 10), WHITE, 0, 0, 0, 0, 0, 0, 1, 1, 1, LIV); // cooling 'cannon' outlet
  P.add(cyl(0.045, 0.05, 0.12, 10), TI, -2.5, 0.38, 0, 0, 0, Math.PI / 2);                                       // central exhaust
  P.add(cyl(0.032, 0.032, 0.125, 10), '#222', -2.505, 0.38, 0, 0, 0, Math.PI / 2, 1, 1, 1, H1);
  // ===== sidepods (per team): inlet shape/height, undercut, downwash ramp =====
  const sx = [0, -0.14, -0.44, -0.94, -1.44, -1.84, -2.24].map(d => PD.inX + d * PD.len), pz = PD.z;
  const pod = loft(sx.map((x, i) => [x, PD.w[i], PD.under[i], PD.top[i], i ? 3.4 - i * 0.12 : PD.inN, PD.tp]), 16);
  P.add(pod.clone(), WHITE, 0, 0, pz, 0, 0, 0, 1, 1, 1, LIV); P.add(pod, WHITE, 0, 0, -pz, 0, 0, 0, 1, 1, 1, LIV);
  P.sym(loft([[PD.inX + 0.015, PD.inW, PD.inYb, PD.inYt, PD.inN], [PD.inX - 0.04, PD.inW, PD.inYb, PD.inYt, PD.inN]], 12), DARK, 0, 0, pz + 0.01);   // inlet mouth (dark)
  P.sym(box(0.025, PD.inYt - PD.inYb + 0.02, 0.02), L.body, PD.inX + 0.02, (PD.inYb + PD.inYt) / 2, pz + PD.inW + 0.005, 0, 0, 0, H1);            // inlet lip (outer)
  P.sym(box(0.03, 0.02, PD.inW * 2 + 0.02), L.body, PD.inX + 0.02, PD.inYt + 0.006, pz + 0.01, 0, 0, 0, H1);                                    // inlet lip (top)
  P.sym(box(0.45, 0.1, 0.012), DARK, PD.inX - 0.4, PD.under[1] + 0.05, pz + 0.02, 0, 0, 0, H1);                                                  // undercut shadow
  for (let k = 0; k < PD.gills; k++) P.sym(box(0.11, 0.008, 0.16), DARK, PD.inX - 1.0 - k * 0.11, PD.top[3] + 0.005 - k * 0.02, pz, 0, 0, -0.18, H1); // sidepod-top cooling gills
  // ===== mirrors + halo + headrest + helmet collar (hidden in the cockpit view) =====
  if (SH.mirror === 'pod') { H.sym(rodGeo([0.44, 0.52, 0.58], [0.42, 0.74, 0.57], 0.015, 6, 2.8), L.mirror, 0, 0, 0); H.sym(rodGeo([0.34, 0.53, 0.47], [0.38, 0.74, 0.49], 0.013, 6, 2.4), L.mirror, 0, 0, 0); } /* s27b: mirrors 0.1 lower (side-on photos) */
  else H.sym(rodGeo([0.28, 0.66, 0.33], [0.39, 0.75, 0.49], 0.016, 6, 2.2), L.mirror, 0, 0, 0);                    // mirror stalk (from the chassis side)
  /* s30c (the player Nov 6: mirrors "more realistic and perfect position"): the 2026 shape, a wide slim aero housing (~0.21 m across, 0.07 m tall) with the glass on its back face, towards the driver */
  H.sym(loft([[0.45, 0.07, 0.748, 0.79, 2.4], [0.42, 0.102, 0.735, 0.803, 3.4], [0.37, 0.106, 0.733, 0.805, 3.6], [0.355, 0.104, 0.735, 0.803, 3.6]], 12), L.mirror, 0, 0, 0.53); // mirror housing
  H.sym(box(0.006, 0.056, 0.192), '#4f5f70', 0.352, 0.769, 0.53, 0, 0, 0, H1);                                  // mirror glass (rear face, tinted)
  H.sym(box(0.006, 0.008, 0.2), '#16171a', 0.353, 0.799, 0.53, 0, 0, 0, H1);                                    // thin dark rim over the glass
  H.sym(box(0.07, 0.008, 0.012), L.mirror, 0.41, 0.809, 0.6, 0, 0, 0, H1);                                      // mirror winglet
  H.add(loft([[-0.33, 0.17, 0.7, 0.81, 2.2], [-0.45, 0.19, 0.7, 0.83, 2.2], [-0.56, 0.16, 0.7, 0.8, 2.2]], 12), '#202024'); // headrest
  H.add(cyl(0.13, 0.15, 0.06, 14), DARK, -0.2, 0.71, 0);                                                          // HANS collar
  H.sym(box(0.16, 0.06, 0.12), (team.c1 || L.body), -0.24, 0.69, 0.16);                                          // shoulders in team colour
  { const hc = L.halo; // the halo: a hoop over the head from two rear mounts, the centre pillar from the cockpit front, and its aero fairing
    const hx = p => [p[0] < 0 ? p[0] * 0.62 : p[0], p[1], p[2]]; /* s27b: the halo is one rigid part; with the real cockpit stretch its rear mounts land at real x ~0 (side-on photos) */
    H.add(tube([[-0.66, 0.73, -0.31], [-0.5, 0.8346, -0.33], [-0.25, 0.8777, -0.3], [0.0, 0.89, -0.2], [0.12, 0.89, -0.07], [0.14, 0.89, 0], [0.12, 0.89, 0.07], [0.0, 0.89, 0.2], [-0.25, 0.8777, 0.3], [-0.5, 0.8346, 0.33], [-0.66, 0.73, 0.31]].map(hx), 0.026, 36, 7), hc);
    H.add(tube([[0.44, 0.7, 0], [0.32, 0.78, 0], [0.2, 0.85, 0], [0.14, 0.885, 0]], 0.03, 8, 7), hc, 0, 0, 0, 0, 0, 0, 1, 1, 0.7);
    H.sym(box(0.09, 0.04, 0.05), hc, -0.66 * 0.62, 0.73, 0.31);                                                          // rear mount feet
    if (SH.halo === 'faired') H.add(tube([[-0.3, 0.875, -0.3], [-0.1, 0.895, -0.24], [0.06, 0.9, -0.12], [0.13, 0.9, 0], [0.06, 0.9, 0.12], [-0.1, 0.895, 0.24], [-0.3, 0.975, 0.3]].map(hx), 0.034, 24, 8), hc, 0, 0.012, 0, 0, 0, 0, 1, 0.45, 1, H1); // halo top aero fairing (flat, wide)
  }
  P.sym(cyl(0.024, 0.024, 0.08, 8), '#111', airS[1][0] - 0.02, tcY - 0.12, airS[1][1] + 0.02, 0, 0, Math.PI / 2, H1);                // roll-hoop camera pods
  // ===== 2026 front wing (s24a rebuild): main plane + two flaps as curved aerofoils that rise and curl up into tall endplates, footplate + outwash vane;
  // the flaps are the active-aero part (own mesh, pivot at flap 1's leading edge) =====
  const fh = FW.half, f1 = FW.f1, f2 = FW.f2, epTop = Math.max(...FW.plate.map(q => q[1]));
  const f3 = FW.f3 !== false && epTop >= 0.26 ? Object.assign({ x: f2.x - f2.c * 0.78, c: f2.c * 0.8, y0: f2.y0 + 0.028, y1: Math.min(f2.y1 + 0.03, epTop - 0.03 - FW.dih * 0.88 - f2.curl * 1.05), a0: f2.a0 + 0.22, a1: f2.a1 + 0.2, curl: f2.curl * 1.05, aCurl: f2.aCurl, cw: 0.08, t: 0.2 }, FW.f3 || {}) : null; /* s28k */
  const mainSt = stations(0, fh - 0.01, 9, s => ({ x: FW.le - FW.sweep * s * s, y: FW.mainY + FW.dih * Math.max(0, s - 0.12) + FW.tipRise * ramp(s, 0.55), c: FW.mainC * (1 - 0.15 * s), a: 0.05 + 0.35 * ramp(s, 0.7), t: FW.mainT || 0.09 }));
  P.add(wingGeo(mainSt.map(q => Object.assign({}, q, { z: -q.z })).reverse().concat(mainSt.slice(1)), 0.07), WHITE, 0, 0, 0, 0, 0, 0, 1, 1, 1, WING);    // main plane, one piece
  const flapSt = (F0, z0) => stations(z0, fh - 0.012, 9, s => ({ x: F0.x - FW.sweep * s * s * 0.8 - (F0.dx || 0) * s, y: F0.y0 + (F0.y1 - F0.y0) * s + FW.dih * Math.max(0, s - 0.12) + F0.curl * ramp(s, 0.62), c: F0.c * (1 + (F0.cw || 0) * s), a: F0.a0 + (F0.a1 - F0.a0) * s + F0.aCurl * ramp(s, 0.62), t: F0.t || 0.1 }));
  for (const s of [1, -1]) {
    const mir = st => st.map(q => Object.assign({}, q, { z: q.z * s, x: q.x - FW.pv[0], y: q.y - FW.pv[1] }));
    const a1 = mir(flapSt(f1, FW.inner)), a2 = mir(flapSt(f2, FW.inner + 0.02));
    FF.add(wingGeo(s > 0 ? a1 : a1.reverse(), 0.08), WHITE, 0, 0, 0, 0, 0, 0, 1, 1, 1, WING);          // flap 1
    FF.add(wingGeo(s > 0 ? a2 : a2.reverse(), 0.08), WHITE, 0, 0, 0, 0, 0, 0, 1, 1, 1, WING1);         // flap 2
    if (f3) { const a3 = mir(flapSt(f3, FW.inner + 0.05)); FF.add(wingGeo(s > 0 ? a3 : a3.reverse(), 0.08), WHITE, 0, 0, 0, 0, 0, 0, 1, 1, 1, WING1); } /* s28k: 2026 four-element wing (main + 3 flaps) where the endplate is tall enough */
    P.add(plate(FW.plate, 0.01), WHITE, 0, 0, s * (fh + 0.004), 0, 0, 0, 1, 1, 1, FEP);                  // endplate (painted at y+0.6 in the atlas)
    { const pa = FW.plate[0][0], pb = Math.min(...FW.plate.map(q => q[0])); P.add(box(pa - pb + 0.03, 0.01, 0.07), CARBON, (pa + pb) / 2, 0.03, s * (fh - 0.03), 0, 0, 0, 1, 1, 1, H1); }  // footplate
    P.add(plate([[0.09, 0], [0, 0], [0.01, 0.05], [0.08, 0.04]], 0.008), CARBON, FW.plate[0][0] - 0.06, 0.035, s * (fh + 0.03), 0, s * 0.45, 0, 1, 1, 1, H1); // outwash vane at the foot
    P.add(foil(0.07, 0.008, 0.05), CARBON, FW.plate[0][0] - 0.12, 0.16, s * (fh + 0.03), 0, 0, -0.2, 1, -1, 1, H1);       // small endplate winglet (outwash)
  }
  if (N.pill !== 'none') P.sym(plate([[2.52, 0.09], [2.42, 0.1], [2.4, 0.17], [2.48, 0.16]], 0.016), CARBON, 0, 0, 0.09); // nose pillars onto the main plane
  P.sym(cyl(0.022, 0.022, 0.08, 8), '#111', 1.95, 0.29, N.w2 + 0.045, 0, 0, Math.PI / 2, H1);                        // nose camera pods
  // ===== front suspension: wishbones (faired), pushrod, track rod, uprights, brake ducts =====
  const S = (a, b, r, fl = 2.2) => P.sym(rodGeo(a, b, r, 6, fl), CARBON, 0, 0, 0);
  S([fwx + 0.3, 0.44, 0.18], [fwx + 0.02, 0.47, 0.66], 0.016); S([fwx - 0.35, 0.44, 0.22], [fwx + 0.02, 0.47, 0.66], 0.016);   // upper wishbone
  S([fwx + 0.28, 0.24, 0.16], [fwx, 0.22, 0.68], 0.016); S([fwx - 0.42, 0.24, 0.2], [fwx, 0.22, 0.68], 0.016);                // lower wishbone
  S([fwx - 0.18, 0.56, 0.14], [fwx - 0.02, 0.25, 0.64], 0.015, 1.4);                                                         // pushrod
  S([fwx + 0.12, 0.33, 0.2], [fwx + 0.1, 0.33, 0.68], 0.012, 1.6);                                                          // steering track rod
  P.sym(box(0.08, 0.3, 0.06), TI, fwx, 0.35, 0.66, 0, 0, 0, H1);                                                              // upright
  P.sym(cyl(0.2, 0.2, 0.1, 16), CARBON, fwx, 0.35, 0.62, Math.PI / 2, 0, 0);                                                 // front brake-duct drum
  P.sym(box(0.14, 0.1, 0.09), CARBON, fwx + 0.17, 0.39, 0.62, 0, 0, 0, H1); P.sym(box(0.012, 0.075, 0.07), DARK, fwx + 0.245, 0.39, 0.62, 0, 0, 0, H1); // duct inlet scoop
  // ===== rear suspension, driveshafts, gearbox, crash structure, rear brake ducts =====
  S([rwx + 0.42, 0.43, 0.18], [rwx, 0.48, 0.6], 0.016); S([rwx - 0.28, 0.41, 0.14], [rwx, 0.48, 0.6], 0.016);
  S([rwx + 0.48, 0.2, 0.2], [rwx, 0.22, 0.62], 0.016); S([rwx - 0.25, 0.2, 0.16], [rwx, 0.22, 0.62], 0.016);
  S([rwx + 0.2, 0.22, 0.16], [rwx + 0.02, 0.48, 0.58], 0.014, 1.4);                                                         // pullrod
  S([rwx - 0.3, 0.3, 0.13], [rwx - 0.1, 0.33, 0.6], 0.012, 1.6);                                                            /* s29l: toe link (behind the driveshaft, as on the photos) */
  P.sym(rodGeo([rwx, 0.33, 0.12], [rwx, 0.34, 0.58], 0.03, 8), TI, 0, 0, 0, 0, 0, 0, H1);                                   // driveshaft
  P.sym(cyl(0.05, 0.05, 0.05, 10), DARK, rwx, 0.335, 0.13, Math.PI / 2, 0, 0, H1);                                           /* s29l: driveshaft inner joint (CV boot) */
  P.add(box(0.75, 0.18, 0.26), DARK, -2.2, 0.27, 0);                                                                       // gearbox
  P.add(loft([[-2.0, 0.09, 0.2, 0.34, 2.4], [-2.38, 0.078, 0.215, 0.335, 2.4], [-2.66, 0.066, 0.236, 0.326, 2.2]], 8), CARBON); /* s29l: rear crash structure, tapering to the light's housing */
  P.add(box(0.035, 0.078, 0.15), DARK, -2.672, 0.281, 0);                                                                   /* s29l: the 2026 light housing (the oval RIS light sits on its face: lights mesh) */
  P.add(cyl(0.011, 0.011, 0.02, 8), '#050505', -2.69, 0.318, 0, 0, 0, Math.PI / 2, 1, 1, 1, H1);                             /* s29l: its rear-facing camera above the light */
  P.sym(cyl(0.19, 0.19, 0.08, 16), CARBON, rwx, 0.321, 0.505, Math.PI / 2, 0, 0);                                           /* s29l: rear brake-duct drum inside the rim */
  P.sym(box(0.16, 0.11, 0.07), CARBON, rwx + 0.2, 0.47, 0.5, 0, 0, -0.2, H1); P.sym(box(0.012, 0.08, 0.05), DARK, rwx + 0.28, 0.49, 0.5, 0, 0, -0.2, H1); // rear brake-duct scoop + inlet
  P.sym(box(0.3, 0.018, 0.12), CARBON, rwx + 0.02, 0.6, 0.5, 0, 0, 0.12, H1);                                               // duct winglet
  P.sym(box(0.26, 0.014, 0.09), CARBON, rwx - 0.04, 0.66, 0.53, 0, 0, 0.16, H1);                                            /* s29l: second duct winglet (the 'cascade' above the axle) */
  P.sym(plate([[rwx + 0.16, 0.44], [rwx - 0.17, 0.44], [rwx - 0.17, 0.7], [rwx + 0.13, 0.75]], 0.012), CARBON, 0, 0, 0.56, 0, 0, 0, H1); /* s29l: the duct's outer fence the winglets hang on (they floated) */
  // ===== diffuser + strakes + fences (2026: no beam wing above it) =====
  P.add(plate([[-1.5, 0.035], [-2.62, 0.3], [-2.62, 0.34], [-1.5, 0.08]], 0.98), CARBON);
  for (const [z, d] of [[-0.3, 0], [0.3, 0], [-0.13, 0.03], [0.13, 0.03], [-0.42, 0.05], [0.42, 0.05]]) P.add(plate([[-1.7 - d, 0.06 + d * 0.2], [-2.55, 0.27], [-2.55, 0.11 + d]], 0.012), DARK, 0, 0, z, 0, 0, 0, 1, 1, 1, H1); /* s29l: six strakes (was two) */
  P.sym(plate([[-1.55, 0.06], [-2.62, 0.34], [-2.62, 0.08]], 0.02), CARBON, 0, 0, 0.5);
  P.add(box(0.04, 0.03, 0.98), DARK, -2.63, 0.345, 0, 0, 0, -0.5, 1, 1, 1, H1);                                                       /* s29l: the diffuser's trailing-edge kick (gurney) */
  // ===== 2026 rear wing (s29l rebuild of the s24a wing): main plane + flap whose tips droop into the endplates; each endplate = a sponsor panel that
  // covers both element tips (its top follows the flap's trailing edge) + a slim strut down behind the tyre onto the diffuser fence; LED strip on the
  // panel's trailing edge, pillar(s) per team down onto the crash structure, oval rain light on the crash structure; no beam wing (2026 rules) =====
  const rh = RW.half, WINGU = { liv: true, top: true, uo: RW_UO }; /* s29l: the elements moved back 0.1 m; their top paint follows them */
  const rMain = stations(0, rh, 8, s => ({ x: RW.le + RW.tipBack * ramp(s, 0.6), y: RW.mainY - RW.spoon * (1 - s * s) - RW.tipDrop * ramp(s, RW.tipS), c: RW.mainC, a: RW.mainA + (RW.tipA != null ? RW.tipA : 0.5) * ramp(s, RW.tipS), t: RW.mainT || 0.1 }));
  P.add(wingGeo(rMain.map(q => Object.assign({}, q, { z: -q.z })).reverse().concat(rMain.slice(1)), RW.camb != null ? RW.camb : 0.07), WHITE, 0, 0, 0, 0, 0, 0, 1, 1, 1, WINGU);   // main plane
  const rFlap = stations(0, rh - 0.005, 8, s => ({ x: RW.flapX + RW.tipBack * ramp(s, 0.6) - RW.flapX, y: -RW.tipDrop * 1.1 * ramp(s, RW.tipS), c: RW.flapC, a: RW.flapA + (RW.tipA != null ? RW.tipA * 0.7 : 0.35) * ramp(s, RW.tipS), t: RW.flapT || 0.11 }));
  F.add(wingGeo(rFlap.map(q => Object.assign({}, q, { z: -q.z })).reverse().concat(rFlap.slice(1)), RW.camb != null ? RW.camb : 0.09), WHITE, 0, 0, 0, 0, 0, 0, 1, 1, 1, WINGU);   // flap (rotates open about its leading edge)
  { /* s29l: the old endplate was one huge flat slab (0.67 m long, from the wing down to the diffuser, leaning 18 cm inboard), so from behind and in the chase
       cam the rear read as a black box / sail, and the flap's trailing edge stuck ~9 cm out above it. Now: a panel sized to the element tips + a strut. */
    const tipX = RW.le + RW.tipBack, yM = RW.mainY - RW.tipDrop, aF = RW.flapA + (RW.tipA != null ? RW.tipA * 0.7 : 0.35);
    const fTE = [RW.flapX + RW.tipBack - RW.flapC * Math.cos(aF), RW.flapY - RW.tipDrop * 1.1 + RW.flapC * Math.sin(aF)];
    const ep = [[tipX + 0.035, yM - 0.06], [tipX + 0.04, yM + 0.06], [fTE[0] + 0.04, fTE[1] + 0.035], [fTE[0] - 0.1, fTE[1] + 0.015], [fTE[0] - 0.11, yM - 0.12], [fTE[0] + 0.06, yM - 0.2], [tipX - 0.2, yM - 0.14]];
    const th = RW.strutT || 0.012;
    P.sym(plate(ep, th), WHITE, 0, 0, rh + 0.004, 0, 0, 0, LIV);                                                             // panel, painted from the side view (the photo's sponsor board sits right here)
    P.sym(plate(ep.map(q => [q[0] - 0.006, q[1] - 0.006]), 0.004), '#16171b', 0, 0, rh - th / 2 - 0.001, 0, 0, 0, H1);      // dark inner face (sponsors only on the outside)
    const zf = 0.5 - rh, sp = [[fTE[0] + 0.03, yM - 0.15, 0], [fTE[0] + 0.09, yM - 0.36, zf * 0.25], [fTE[0] + 0.16, 0.48, zf * 0.65], [fTE[0] + 0.25, 0.29, zf]];
    const strut = tube(sp.map(p => [p[0], p[1], p[2] / 0.42]), 0.03, 12, 6); strut.scale(1, 1, 0.42); P.sym(strut, CARBON, 0, 0, rh, 0, 0, 0);  // strut down to the diffuser fence
    P.sym(box(0.05, 0.03, 0.03), CARBON, fTE[0] + 0.25, 0.29, 0.5, 0, 0, 0, H1);                                           // its foot
    SH._epL = { x: fTE[0] - 0.11, y0: yM - 0.1, y1: fTE[1] + 0.0, z: rh + 0.004 };                                         // where the lights mesh puts the endplate LED strips
  }
  { const py = RW.mainY - RW.spoon - 0.02, p0 = RW.le - 0.12, p1 = RW.le - 0.3, pb = 0.31; /* s29l: the pillars reach the crash structure (they stopped 6 cm above it) */
    if (RW.pillar === 'twin') P.sym(plate([[p0, py], [p1, py], [p1 - 0.06, pb], [p0 - 0.06, pb]], 0.018), CARBON, 0, 0, 0.075);
    else if (RW.pillar === 'swan2') { for (const zz of [-0.12, 0.12]) P.add(tube([[p1 + 0.22, pb, zz], [p1 + 0.12, 0.62, zz], [p1 + 0.04, py + 0.1, zz], [p1 - 0.04, py + 0.06, zz], [p1 - 0.08, py + 0.02, zz]], 0.016, 10, 6), CARBON, 0, 0, 0, 0, 0, 0, 1, 1, 0.6); } /* s27b: two swan necks (Audi) */
    else if (RW.pillar === 'swan') { P.add(tube([[p1 + 0.22, pb], [p1 + 0.12, 0.62], [p1 + 0.04, py + 0.1], [p1 - 0.04, py + 0.06], [p1 - 0.08, py + 0.02]], 0.022, 10, 6), CARBON, 0, 0, 0, 0, 0, 0, 1, 1, 0.6); }
    else P.add(plate([[p0, py], [p1, py], [p1 - 0.08, pb], [p0 - 0.08, pb]], 0.04), CARBON); }                    // single central pillar
  P.sym(box(0.24, 0.016, 0.1), CARBON, rwx + 0.02, 0.72, 0.6, 0, 0, 0.1, H1);                                                         // rear brake-duct winglets above the tyres (s29l: carbon, they showed as floating livery-white tiles)
  // ===== decals live elsewhere; build the levels =====
  const MATTE = new Set([CARBON, DARK, TI, '#8a7a52', '#16161a', '#111', '#222']);
  const isM = e => !e[2].liv && MATTE.has(e[1]);
  if (PHOTO_LIV.has(team.id) && !TOPHM.has(team.id)) P.hm = new Float32Array(HMW * HMH); /* s27c: photo tops */
  const tcamGeo = P.build(e => !!e[2].sw), hiP = P.build(e => !isM(e) && !e[2].sw), hiM = P.build(e => isM(e), false);
  if (P.hm) { TOPHM.set(team.id, P.hm); P.hm = null; photoTop(TOPST.get(tkey(team)), TOPHM.get(team.id)); }
  const midP = P.build(e => !isM(e) && !e[2].lvl && !e[2].sw), midM = P.build(e => isM(e) && !e[2].lvl, false);
  const hideHi = H.build(), hideMid = H.build(e => !e[2].lvl);
  const fpv = [warpX(RW.flapX), RW.flapY], fwpv = [warpX(FW.pv[0]), FW.pv[1]]; // flap pivots (real x)
  const flap = F.build(null, true, fpv), fflap = FF.build(null, true, fwpv), fflapM = FF.build(e => !e[2].lvl, true, fwpv);
  P.dispose(); H.dispose(); F.dispose(); FF.dispose();
  return { hiP, hiM, tcamGeo, midP, midM, hideHi, hideMid, flap, fpv, fwpv, fflap, fflapM, SH };
}
function buildLow(team) { // far LOD: one mesh, vertex colours only (~250 triangles)
  const L = liveryFor(team), SH = shapeFor(team), P = new Parts();
  P.add(loft([[SH.nose.x, 0.07, 0.13, 0.22, 2.5], [1.2, 0.26, 0.15, 0.55, 3], [-0.3, 0.4, 0.14, 0.76, 3], [-1.5, 0.22, 0.16, 0.55, 3], [-2.4, 0.07, 0.2, 0.36, 3]], 6), L.body);
  P.add(box(1.9, 0.34, 1.4), L.pod, -0.4, 0.3, 0); P.add(box(0.6, 0.25, 0.28), L.cover, -0.8, 0.85, 0);
  P.add(box(0.45, 0.04, 1.78), L.wing, 2.44, 0.1, 0); P.add(box(0.62, 0.17, 1.06), L.flap, -2.42, 0.99, 0);
  P.sym(box(0.7, 0.34, 0.03), L.plate, -2.45, 0.95, 0.54); P.sym(box(0.08, 0.5, 0.03), CARBON, -2.55, 0.52, 0.52); /* s29l: the far LOD's rear wing follows the new one (panel + strut) */ P.add(box(2.6, 0.05, 1.6), CARBON, -0.2, 0.06, 0);
  const g = P.build(null, false); P.dispose(); return g;
}

// ---------- wheels: tyre (lathe, sidewall markings coloured by compound) + rim/wheel cover (not tinted) ----------
export const WHEELS = [[1.62, 0.8, 0.315, 0.29, 1], [1.62, -0.8, 0.315, 0.29, 1], [-1.78, 0.765, 0.321, 0.38, 0], [-1.78, -0.765, 0.321, 0.38, 0]]; // s24a: real 2026 size after the 1.12 height scale (Ø ≈ 0.705 / 0.72 m) // x, z, r, width, front — s24a: 2026 tyres (Ø705/710 mm, 25/30 mm narrower), car 1.9 m wide
export const CAR_SCALE = 5.63 / 5.73; // s16: true size — 5.63 m long (the model is 5.73 m at scale 1)
export const CAR_SCALE_Y = 1.12, CAR_SCALE_Z = 1.0; // s24a: heights calibrated on the side-on Austria photos (wheel Ø as the unit: halo ≈1.5 Ø, airbox ≈1.65 Ø) /* s24a: 1.9 m (was 1.07 = 2 m) */
export function compoundColor(i) { return COMPOUND[i % 3]; }
/* s30p: the 2026 wheel cover = the team's real colour (the car's main livery colour), as on his photo of the 2026 cars */
const WCOV26 = { mclaren: '#FF8000', ferrari: '#E8102E', redbull: '#1E2C72', mercedes: '#BFC4C8', aston: '#0B5A47', alpine: '#0A55A8', williams: '#1449B8', rb: '#F2F4F7', haas: '#F0F0F0', audi: '#A7A9AC', cadillac: '#F2F2F0' };
export function wheelCover(team) { if (team && WCOV26[team.id]) return WCOV26[team.id]; { const L0 = liveryFor(team); if (L0 && L0.body && /^#/.test(L0.body)) return L0.body; } /* s30p: own team = its main colour */ /* s28k: no covers in 2026 - this is now the team accent on the open rim (lip pinstripe + ring behind the spokes); a near-black pick falls back to a livery colour that shows */
  const L = liveryFor(team), lum = h => { const c = new THREE.Color(h); return 0.3 * c.r + 0.59 * c.g + 0.11 * c.b; };
  for (const h of [L.wheel, L.stripe, team.c2, L.fin, L.body]) if (h && /^#/.test(h) && lum(h) > 0.12) return h; return '#c8c8c8'; }
let sideTex = null;
function sidewallTexture() { /* s28k: the 2026 Pirelli sidewall as on the photos: a coloured ring on the outer shoulder, big P ZERO (slicks) / CINTURATO (I/W) letters just inside it, PIRELLI between them, all in the compound colour. R = slick mask, B = wet mask, G = the same smeared round (fast spin) */
  if (sideTex) return sideTex;
  const S = 512, c = S / 2, BR = 0.735, BW = 0.034, LR = 0.83, /* s31d4 (his photo): the thick compound stripe sits on the sidewall next to the rim, PIRELLI / P ZERO outside it (was BR 0.935, BW 0.026, LR 0.835) */ mk = (txt2) => { const cv = document.createElement('canvas'); cv.width = S; cv.height = S; const x = cv.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, S, S);
    x.strokeStyle = '#fff'; x.lineWidth = BW * 2 * c; x.beginPath(); x.arc(c, c, BR * c, 0, 7); x.stroke(); /* compound ring */
    x.lineWidth = 0.006 * c; x.beginPath(); x.arc(c, c, 0.675 * c, 0, 7); x.stroke(); /* thin bead line */
    const ring = (txt, a0, r, size, font) => { x.save(); x.translate(c, c); x.font = font.replace('#', size); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
      let w = 0; const ws = [...txt].map(ch => { const m = x.measureText(ch).width + size * 0.06; w += m; return m; }); let a = a0 - (w / (r * c)) / 2;
      [...txt].forEach((ch, i) => { const da = ws[i] / (r * c); a += da / 2; x.save(); x.rotate(a); x.translate(0, -r * c); x.fillText(ch, 0, 0); x.restore(); a += da / 2; }); x.restore(); };
    for (const a0 of [0, Math.PI]) { ring(txt2, a0, LR, txt2.length > 7 ? 32 : 44, 'italic 900 #px Arial'); ring('PIRELLI', a0 + Math.PI / 2, LR + 0.005, 32, 'bold #px Arial'); }
    return x.getImageData(0, 0, S, S).data; };
  const A = mk('P ZERO'), B = mk('CINTURATO');
  const cv = document.createElement('canvas'); cv.width = S; cv.height = S; const x = cv.getContext('2d'), out = x.createImageData(S, S), o = out.data;
  for (let y = 0; y < S; y++) for (let xx = 0; xx < S; xx++) { const i = (y * S + xx) * 4, r = Math.hypot(xx + 0.5 - c, y + 0.5 - c) / c;
    const band = Math.abs(r - BR) < BW ? 1 : 0, letters = r > LR - 0.05 && r < LR + 0.05 ? 0.3 : 0;
    o[i] = A[i]; o[i + 2] = B[i]; o[i + 1] = Math.round(255 * Math.max(band, letters)); o[i + 3] = 255; }
  x.putImageData(out, 0, 0);
  sideTex = new THREE.CanvasTexture(cv); sideTex.colorSpace = THREE.NoColorSpace; sideTex.anisotropy = 4; return sideTex;
}
export function tyreGeometry() { // unit wheel (r=1, width=1) along z
  const prof = [[0.655, -0.455], [0.7, -0.485], [0.75, -0.499]]; /* s31d4 (the player: "make the tyres have a round end like irl", then "more rounded like irl"): the sidewall bulges and rolls into the tread over ~28 % of the width each side
     (an elliptical shoulder 0.28 of the width across, 0.2 of the radius deep, 12 steps), the tread only slightly flat and crowned in the middle; 48 segments round (was 30) so the profile reads smooth */
  { const RZ = 0.28, RR = 0.2, cr = 1 - RR, cz = 0.5 - RZ, N = 12, pt = a => [cr + Math.sin(a) * RR, cz + Math.cos(a) * RZ];
    for (let k = 0; k <= N; k++) { const q = pt(k / N * Math.PI / 2); prof.push([q[0], -q[1]]); } prof.push([1.002, -0.11], [1.004, 0], [1.002, 0.11]);
    for (let k = N; k >= 0; k--) prof.push(pt(k / N * Math.PI / 2)); prof.push([0.75, 0.499], [0.7, 0.485], [0.655, 0.455]); }
  const SEG = 48, g = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), SEG).rotateX(Math.PI / 2);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) { const X = pos.getX(i), Y = pos.getY(i), Z = pos.getZ(i);
    if (Math.abs(Z) > 0.44) { const s = Z > 0 ? 1 : -1; uv.setXY(i, 0.5 + s * X / 2, 0.5 + Y / 2); } else uv.setXY(i, 0.5 + 0.985 * X / 2 * 0.0 + 0.01, 0.5); }
  // tread: a dark texel in the corner · s31d4: the tread carries its own coordinates (u = 2 + round the tyre, v = 2 + across it) for the inters' / wets' grooves (tyreMaterial)
  const NP = prof.length; for (let i = 0; i < pos.count; i++) if (Math.abs(pos.getZ(i)) <= 0.44) uv.setXY(i, 2 + Math.floor(i / NP) / SEG, 2 + (pos.getZ(i) + 0.44) / 0.88);
  g.computeVertexNormals(); return g;
}
export function rimGeometry() { /* s30p (the player, his photo of the 2026 cars: "the outside wheel has this cover ... with the real colour of the team") · s31d4 (the player: "the wheel covers look bad, make it more irl" + his Red Bull photo):
     the 2022+ aero cover as on the real cars: a plain matte black disc, slightly dished, almost flush with the rim edge, a ring of small round holes near the hub, a black centre
     with the red centre-lock nut showing through. No team colour and no marks across it (a real cover's face looks still). */
  const P = new Parts(); P.nowarp = true; /* s28k: the old rim went through the body's x warp and sat ~0.4 r ahead of the tyre's centre */
  for (const s of [1, -1]) { const ry = s > 0 ? 0 : Math.PI;
    P.add(new THREE.RingGeometry(0.6, 0.668, 36), '#1c1d20', 0, 0, s * 0.452, 0, ry, 0);            /* rim lip */
    { const d = new THREE.CircleGeometry(0.602, 36), p = d.attributes.position; p.setZ(0, -0.02); d.computeVertexNormals(); P.add(d, '#101113', 0, 0, s * 0.449, 0, ry, 0); } /* the dished matte black cover */
    P.add(new THREE.RingGeometry(0.205, 0.6, 48, 2), '#ffffff', 0, 0, s * 0.4485, 0, ry, 0);         /* the team's wheel face (rimMaterial draws the team's design from the instance colour, COVER26) */
    P.add(new THREE.RingGeometry(0.2, 0.212, 28), '#1a1b1e', 0, 0, s * 0.4415, 0, ry, 0);           /* the hub edge */
    P.add(new THREE.CircleGeometry(0.2, 20), '#08090a', 0, 0, s * 0.441, 0, ry, 0);                /* black centre */
    P.add(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 6).rotateX(Math.PI / 2), '#c8102e', 0, 0, s * 0.436, 0, 0, 0); /* the red centre-lock nut, set back in the hub */
  }
  P.add(new THREE.CylinderGeometry(0.655, 0.655, 0.9, 26, 1, true), '#1a1b1f', 0, 0, 0, Math.PI / 2, 0, 0); /* barrel */
  const g = P.build(null, false); P.dispose(); return g;
}
export function tyreMaterial(opts = {}) { // s24a: matte rubber; the compound colour (instance colour or opts.color) on the band + lettering; I/W tyres (green/blue) show CINTURATO; aBlur smears the lettering at speed
  const m = new THREE.MeshLambertMaterial({ map: sidewallTexture(), transparent: !!opts.transparent, opacity: opts.opacity != null ? opts.opacity : 1, depthWrite: !opts.transparent });
  if (opts.color) m.userData.tint = new THREE.Color(opts.color);
  m.onBeforeCompile = sh => {
    if (m.userData.tint) { sh.uniforms.uTint = { value: m.userData.tint }; sh.fragmentShader = 'uniform vec3 uTint;\n' + sh.fragmentShader; }
    sh.vertexShader = 'attribute float aBlur;\nvarying float vBlur;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vBlur = aBlur;');
    sh.fragmentShader = 'varying float vBlur;\n' + sh.fragmentShader.replace('#include <map_fragment>', `vec4 txS = texture2D( map, vMapUv );
      #if defined( USE_INSTANCING_COLOR ) || defined( USE_COLOR )
        vec3 tintS = vColor.rgb;
      #else
        vec3 tintS = ${m.userData.tint ? 'uTint' : 'vec3(1.0)'};
      #endif
      float wetS = step(tintS.r, 0.5);
      float mS = mix(mix(txS.r, txS.b, wetS), txS.g, clamp(vBlur, 0.0, 1.0));
      float rrS = length(vMapUv - 0.5) * 2.0;
      vec3 rubS = vec3(mix(0.026, 0.05, smoothstep(0.72, 0.98, rrS)));
      diffuseColor.rgb = mix( rubS, tintS, mS );
      if (vMapUv.x > 1.5) { /* s31d4 (the player: "make the wets and inters actually look like irl"): the tread. Slicks smooth; inters (green) shallow chevron sipes; full wets (blue) two deep
           circumferential grooves + wide, deep diagonal channels, dark in the groove with a lit edge so they read as depth at the race camera; the channels smear when it spins fast */
        float uT = vMapUv.x - 2.0, vT = clamp(vMapUv.y - 2.0, 0.0, 1.0), xT = abs(vT - 0.5) * 2.0, sdT = sign(vT - 0.5), blT = clamp(vBlur, 0.0, 1.0);
        float isW = wetS * step(tintS.g, tintS.b), isI = wetS - isW;
        float tread = 0.03, eg = 0.0, gr = 0.0;
        if (isI > 0.5) { float ph = fract(uT * 40.0 + xT * 2.7); float gI = (1.0 - smoothstep(0.09, 0.16, ph)) * step(0.16, xT) * (1.0 - step(0.93, xT));
          float cI = 1.0 - smoothstep(0.015, 0.035, abs(xT - 0.12)); gr = max(gI * (1.0 - blT * 0.8), cI * 0.8); eg = smoothstep(0.13, 0.16, ph) * (1.0 - smoothstep(0.16, 0.2, ph)) * step(0.16, xT) * (1.0 - blT); tread = mix(0.03, 0.006, gr) + eg * 0.035; }
        else if (isW > 0.5) { float ph = fract(uT * 30.0 + xT * 0.9); float gD = (1.0 - smoothstep(0.17, 0.25, ph)) * step(0.2, xT) * (1.0 - step(0.95, xT));
          float cW = 1.0 - smoothstep(0.045, 0.07, abs(xT - 0.4)); float cC = 1.0 - smoothstep(0.03, 0.05, xT); gr = max(gD * (1.0 - blT * 0.75), max(cW, cC));
          eg = (smoothstep(0.23, 0.26, ph) * (1.0 - smoothstep(0.26, 0.32, ph)) * step(0.2, xT) * (1.0 - blT)) + smoothstep(0.065, 0.075, abs(xT - 0.4)) * (1.0 - smoothstep(0.075, 0.1, abs(xT - 0.4)));
          tread = mix(0.032, 0.0, gr) + eg * 0.06; }
        diffuseColor.rgb = vec3(tread); }`).replace('#include <color_fragment>', '');
  };
  m.customProgramCacheKey = () => 'tyreS31d4' + (m.userData.tint ? 't' : '');
  return m;
}
/* s31d4 (the player: "check the 2026 cars and make every car like irl"): the 2026 wheel faces per team. 2026 dropped the mandatory covers and teams pick their own rims:
   Red Bull a plain matte black cover with a ring of small holes (his photo), McLaren the Google Chrome rings round a lime hub ring (his photo), Racing Bulls solid white rims with
   a black centre cover (raceteq / reddit); the others run open spoked rims: dark with the spokes showing and a thin team-colour line on the lip (no clear photo per team: a guess).
   The design is picked in rimMaterial from the team's wheelCover colour (WCOV26), which is unique per team. */
export const COVER26 = { redbull: 'plain black cover, ring of holes', mclaren: 'Chrome rings + lime hub ring', rb: 'white rim, black centre', ferrari: 'spoked, accent', mercedes: 'spoked, accent', aston: 'spoked, accent', alpine: 'spoked, accent', williams: 'spoked, accent', haas: 'spoked, accent', audi: 'spoked, accent', cadillac: 'spoked, accent' };
export function rimMaterial(opts = {}) { // s24a: the wheel cover (white vertex colour) takes the instance colour = the team's cover colour; rim, nut and rings keep theirs · s31d4: the white area is the cover design (McLaren: Chrome rings), black otherwise
  const m = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 18, specular: 0x202020, transparent: !!opts.transparent, opacity: opts.opacity != null ? opts.opacity : 1, depthWrite: !opts.transparent });
  m.onBeforeCompile = sh => { sh.vertexShader = 'varying float vDes;\nvarying vec3 vInst;\nvarying vec2 vRP;\n' + sh.vertexShader.replace('#include <color_vertex>', `#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
      vColor = vec3( 1.0 );
    #endif
    #ifdef USE_COLOR
      vColor = color;
    #endif
    vDes = 0.0; vInst = vec3(0.0); vRP = position.xy;
    #ifdef USE_INSTANCING_COLOR
      if (color.r > 0.99 && color.g > 0.99 && color.b > 0.99) { vDes = 1.0; vInst = instanceColor; vColor = vec3(0.045); }
    #endif`);
    sh.fragmentShader = 'varying float vDes;\nvarying vec3 vInst;\nvarying vec2 vRP;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      if (vDes > 0.5) { vec3 cI = vInst; float rD = length(vRP), aD = atan(vRP.y, vRP.x); vec3 cD = vec3(0.04);
        float mcl = step(0.98, cI.r) * step(abs(cI.g - 0.216), 0.03) * step(cI.b, 0.03);                                   /* McLaren #FF8000 */
        float rbr = step(abs(cI.r - 0.0129), 0.006) * step(abs(cI.g - 0.0251), 0.008) * step(abs(cI.b - 0.168), 0.03);        /* Red Bull #1E2C72 */
        float vcb = step(0.85, cI.r) * step(0.85, cI.g) * step(0.025, cI.b - cI.r) * step(cI.b - cI.r, 0.07);                 /* Racing Bulls #F2F4F7 */
        if (mcl > 0.5) { if (rD < 0.245) cD = vec3(0.45, 0.9, 0.04);
          else if (rD > 0.27 && rD < 0.47) { float q = mod(aD + 0.785398, 6.283185); float gp = abs(mod(q, 1.570796) - 0.785398); if (gp < 0.75) { float k = floor(q / 1.570796); cD = k < 0.5 ? vec3(0.06, 0.28, 0.95) : k < 1.5 ? vec3(0.85, 0.06, 0.04) : k < 2.5 ? vec3(1.0, 0.62, 0.0) : vec3(0.02, 0.45, 0.1); } } }
        else if (rbr > 0.5) { float hs = 6.283185 / 10.0, ah = mod(aD, hs) - hs * 0.5; vec2 hp = vec2(rD - 0.31, ah * 0.31); if (length(hp) < 0.026) cD = vec3(0.004); }
        else if (vcb > 0.5) { cD = rD > 0.4 ? vec3(0.82) : vec3(0.035); if (rD > 0.395 && rD < 0.405) cD = vec3(0.2); }
        else { float sp = fract(aD / 6.283185 * 10.0), hole = step(0.27, sp) * step(sp, 0.73) * step(0.24, rD) * step(rD, 0.545); cD = mix(vec3(0.07), vec3(0.006), hole);
          if (rD > 0.565 && rD < 0.585) cD = cI * 0.85; }
        diffuseColor.rgb = cD; }`); };
  m.customProgramCacheKey = () => 'rimS31d4'; return m; } /* s31d4: matte (the black cover) */
export function wheelGeometry() { return tyreGeometry(); } // compatibility
// a car's own four wheels (podium, ghost): two small instanced meshes
function wheelSet(compound, alpha, cover) {
  const wcol = new THREE.Color(cover || '#1c1d21');
  const tr = alpha < 1, g = new THREE.Group();
  const tg = tyreGeometry(); tg.setAttribute('aBlur', new THREE.InstancedBufferAttribute(new Float32Array(4), 1));
  const ty = new THREE.InstancedMesh(tg, tyreMaterial({ transparent: tr, opacity: alpha }), 4), rm = new THREE.InstancedMesh(rimGeometry(), rimMaterial({ transparent: tr, opacity: alpha }), 4);
  const col = new THREE.Color(compound), m = new THREE.Matrix4(), q = new THREE.Quaternion(); let k = 0;
  for (const [x, z, r, w] of WHEELS) { m.compose(new THREE.Vector3(x, r, z), q, new THREE.Vector3(r, r, w)); ty.setMatrixAt(k, m); rm.setMatrixAt(k, m); ty.setColorAt(k, col); rm.setColorAt(k, wcol); k++; }
  ty.instanceColor.needsUpdate = true; rm.instanceColor.needsUpdate = true; g.add(ty); g.add(rm); g.userData.tyres = ty; g.userData.rims = rm; g.userData.wheelSet = true; return g;
}
/* s28k: spin / steer a car's own wheel set (showroom): spin = rolled angle (rad, negative = forward), steer = front wheel angle (rad, + = left) */
const _wsM = new THREE.Matrix4(), _wsQ = new THREE.Quaternion(), _wsE = new THREE.Euler(), _wsP = new THREE.Vector3(), _wsS = new THREE.Vector3();
export function setWheelPose(car, spin, steer) {
  let ws = null; car.traverse(o => { if (!ws && o.userData && o.userData.wheelSet) ws = o; }); if (!ws) return false;
  const ty = ws.userData.tyres, rm = ws.userData.rims; let k = 0;
  for (const [x, z, r, w, front] of WHEELS) { _wsE.set(0, front ? steer : 0, spin, 'YZX'); _wsQ.setFromEuler(_wsE); _wsM.compose(_wsP.set(x, r, z), _wsQ, _wsS.set(r, r, w)); ty.setMatrixAt(k, _wsM); rm.setMatrixAt(k, _wsM); k++; }
  ty.instanceMatrix.needsUpdate = true; rm.instanceMatrix.needsUpdate = true; return true;
}

// ---------- per-driver decals: numbers (nose, fin, engine cover, rear wing, endplates), code, flag ----------
function decalCanvas(team, code, num, name, nat) {
  const L = liveryFor(team), dc = document.createElement('canvas'); dc.width = 512; dc.height = 256; const dx = dc.getContext('2d');
  const numCol = L.num;
  if (num != null && num !== '') { dx.font = 'italic 900 108px Arial, sans-serif'; dx.textAlign = 'center'; dx.textBaseline = 'middle'; dx.lineWidth = 10; dx.strokeStyle = L.numStroke || 'rgba(0,0,0,.5)'; dx.strokeText(String(num), 128, 70); dx.fillStyle = numCol; dx.fillText(String(num), 128, 70);
    // second number in a contrasting badge (for the engine cover / fin, readable on any colour)
    if (L.finStyle === 'plain') { dx.font = 'italic 900 112px Arial'; dx.lineWidth = 12; dx.strokeStyle = L.numStroke || 'rgba(0,0,0,.5)'; dx.strokeText(String(num), 384, 72); dx.fillStyle = numCol; dx.fillText(String(num), 384, 72); } /* s24a: number straight on the paint (e.g. RB22 red with a white edge) */
    else { dx.fillStyle = L.badgeBg || 'rgba(10,10,12,.82)'; dx.beginPath(); dx.roundRect ? dx.roundRect(268, 8, 232, 124, 18) : dx.rect(268, 8, 232, 124); dx.fill(); dx.font = 'italic 900 100px Arial'; dx.fillStyle = L.badgeInk || '#fff'; dx.fillText(String(num), 384, 72); } }
  const nm = String(name || code || '').toUpperCase().slice(0, 12), cd = String(code || nm).toUpperCase().slice(0, 3);
  dx.font = 'italic 900 52px Arial'; dx.textAlign = 'center'; dx.textBaseline = 'middle';
  const lum = new THREE.Color(L.body); const ink = (lum.r * 0.3 + lum.g * 0.59 + lum.b * 0.11) > 0.5 ? '#151515' : '#FFFFFF';
  dx.fillStyle = ink; dx.fillText(nm, 128, 168, 240);   // name (cockpit side)
  dx.fillStyle = 'rgba(10,10,12,.85)'; dx.fillRect(0, 200, 256, 56); dx.fillStyle = '#fff'; dx.font = 'italic 900 46px Arial'; dx.fillText(cd, 128, 229, 230); // code badge
  if (nat && typeof window !== 'undefined' && window.F1Flags) { dx.fillStyle = 'rgba(0,0,0,.5)'; dx.fillRect(299, 147, 170, 110); try { window.F1Flags.draw(dx, nat, 300, 148, 168, 108); } catch (e) {} }
  return dc;
}
const DEC = { num: [0, 0.5, 0.5, 1], badge: [0.5, 0.5, 1, 1], name: [0, 0.22, 0.5, 0.5], code: [0, 0, 0.5, 0.22], flag: [299 / 512, 0, 469 / 512, 109 / 256] };
// s24a: interpolate a loft section list ([x, hw, yb, yt, n, tp], x descending) at x -> { hw, yb, yt, tp }
function secAt(S, x) { for (let i = 0; i < S.length - 1; i++) { const a = S[i], b = S[i + 1]; if (x <= a[0] && x >= b[0]) { const t = (x - a[0]) / (b[0] - a[0]), L = (p, q) => p + (q - p) * t; return { hw: L(a[1], b[1]), yb: L(a[2], b[2]), yt: L(a[3], b[3]), tp: L(a[5] || 0, b[5] || 0) }; } }
  const e = x > S[0][0] ? S[0] : S[S.length - 1]; return { hw: e[1], yb: e[2], yt: e[3], tp: e[5] || 0 }; }
function decalGeometry(hasNum, hasNat, SH) {
  const geoms = []; const quad = (w, h, r) => { const q = new THREE.PlaneGeometry(w, h); const uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, r[0] + uv.getX(i) * (r[2] - r[0]), r[1] + uv.getY(i) * (r[3] - r[1])); return q; };
  const side = (q, x, y, z, ry = 0, rz = 0) => { const a = q.clone(); a.rotateZ(rz); a.rotateY(ry); a.translate(x, y, z); geoms.push(a); const b = q.clone(); b.rotateZ(rz); b.rotateY(Math.PI - ry); b.translate(x, y, -z); geoms.push(b); };
  const ns = SH._nose, cs = SH._cov, fin = SH.cover.fin > 0;
  const nT = secAt(ns, 1.74), nS = secAt(ns, 2.02), cvx = -1.78, cv = secAt(cs, cvx), cyM = cv.yb + (cv.yt - cv.yb) * 0.62, czM = cv.hw * (1 - cv.tp * 0.8) + 0.012;
  if (hasNum) {
    const q1 = quad(0.34, 0.17, DEC.num); q1.rotateX(-Math.PI / 2); q1.rotateY(Math.PI / 2); q1.rotateZ(-0.16); q1.translate(1.74, nT.yt + 0.004, 0); geoms.push(q1); // nose top (reads from the cockpit and chase cam)
    if (fin) side(quad(0.5, 0.27, DEC.badge), -1.62, 0.72, 0.0145);                                   // shark fin
    else side(quad(0.34, 0.18, DEC.badge), cvx + 0.05, cyM, czM, -0.12);                           // no fin: on the engine-cover side (e.g. RB22's '6')
    side(quad(0.22, 0.11, DEC.num), 2.02, (nS.yb + nS.yt) / 2 + 0.01, nS.hw + 0.006, 0, 0.0);       // nose sides
    side(quad(0.16, 0.08, DEC.num), 2.3, 0.2, SH.fw.half + 0.014);                                   // front-wing endplates
  }
  side(quad(0.3, 0.075, DEC.name), 0.05, 0.645, 0.388);                                            // driver's name on the cockpit side
  if (hasNat) { if (fin) side(quad(0.22, 0.14, DEC.flag), -1.42, 0.6, 0.0145); else side(quad(0.14, 0.09, DEC.flag), cvx + 0.3, cyM + 0.06, secAt(cs, cvx + 0.3).hw * 0.75 + 0.02, -0.12); side(quad(0.11, 0.07, DEC.flag), 0.32, 0.645, 0.39); }
  geoms.forEach(q => { const pa = q.attributes.position.array; for (let i = 0; i < pa.length; i += 3) pa[i] = warpX(pa[i]); }); // s24a: real overhangs
  let n = 0; geoms.forEach(q => n += q.attributes.position.count);
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = []; let o = 0;
  geoms.forEach(q => { pos.set(q.attributes.position.array, o * 3); uv.set(q.attributes.uv.array, o * 2); for (const i of q.index.array) idx.push(i + o); o += q.attributes.position.count; });
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); dg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); dg.setIndex(idx); return dg;
}

// ---------- assembly ----------
const matCache = new Map();
// s24a: real paint — the near/hi LOD uses a clear-coated physical material lit by a small environment map (carEnv); mid/far keep the cheap Phong/Lambert
let envTex = null;
export function carEnv(renderer) { if (envTex || !renderer) return envTex;
  try { const pm = new THREE.PMREMGenerator(renderer), sc = new THREE.Scene(), geo = new THREE.SphereGeometry(10, 32, 16), p = geo.attributes.position, col = [], c = new THREE.Color();
    const top = new THREE.Color('#5d8fc8'), hor = new THREE.Color('#b9c6d2'), gnd = new THREE.Color('#34373b');
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; if (y > 0) c.copy(hor).lerp(top, Math.pow(y, 0.6)); else c.copy(hor).lerp(gnd, Math.min(1, -y * 4)); col.push(c.r, c.g, c.b); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); sc.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    for (const [x, y, z, w, h] of [[0, 8, 2, 7, 2.5], [6, 4, -5, 4, 1.4], [-6, 3, 4, 4, 1.2]]) { const pan = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })); pan.position.set(x, y, z); pan.lookAt(0, 0, 0); sc.add(pan); }
    envTex = pm.fromScene(sc, 0.03).texture; pm.dispose(); geo.dispose();
  } catch (e) { envTex = null; }
  return envTex; }
function materials(team, alpha) {
  const tr = alpha < 1, key = tkey(team) + '|' + (tr ? alpha : 1); if (!tr && matCache.has(key)) return matCache.get(key);
  const L = liveryFor(team), map = liveryTexture(team);
  const m = { paint: new THREE.MeshPhongMaterial({ map, vertexColors: true, shininess: L.gloss || 80, specular: (L.gloss || 80) > 60 ? 0x777777 : 0x333333, transparent: tr, opacity: alpha, depthWrite: !tr }),
    matte: new THREE.MeshLambertMaterial({ vertexColors: true, transparent: tr, opacity: alpha, depthWrite: !tr }),
    low: new THREE.MeshLambertMaterial({ vertexColors: true, transparent: tr, opacity: alpha, depthWrite: !tr }) };
  if (!tr) { // hi LOD: gloss clear coat (satin where the real car is satin: L.rough / L.cc), carbon with a soft sheen
    m.paintHi = new THREE.MeshPhysicalMaterial({ map, vertexColors: true, roughness: L.rough != null ? L.rough : 0.3, metalness: L.metal != null ? L.metal : 0.08, clearcoat: L.cc != null ? L.cc : 0.8, clearcoatRoughness: L.ccRough != null ? L.ccRough : 0.08, envMapIntensity: 0.8 });
    m.matteHi = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.25, envMapIntensity: 0.7 }); }
  else { m.paintHi = m.paint; m.matteHi = m.matte; }
  if (!tr) matCache.set(key, m); return m;
}
/* s29l: the car's lights. Real 2026 F1 (FIA / F1.com "What do the new lights on F1 cars mean?", Feb 2026): an oval Rear Impact Structure light (red: on in the wet /
   on intermediates or wets; flashes for the power unit: 1 flash = MGU-K below full power, 2 flashes = MGU-K off and not recharging (lift and coast),
   fast multiple flashes = recharging with the engine flat out (super clipping); the pit limiter flashes it), rear-wing endplate LED strips that mirror its
   pattern and are always red, amber lateral safety lights on the mirrors (car stopped or below 20 km/h on track after a spin / accident, or in neutral on the
   grid until it selects gear), and the ERS status light on the roll hoop (green = safe to touch, red = electrical danger). Colours are written only when they change. */
export const LIGHT_IDLE = { ris: 0x2a0606, ep: 0x3a0909, ers: 0x14d24a, lat: 0x2a1d06 };
function lightsGeo(SH) {
  const mk = list => { let n = 0; const qs = list.map(([g, k]) => { const q = g.index ? g.toNonIndexed() : g; if (q !== g) g.dispose(); n += q.attributes.position.count; return [q, k]; });
    const pos = new Float32Array(n * 3), rng = {}; let o = 0;
    qs.forEach(([q, k]) => { const c = q.attributes.position.count; pos.set(q.attributes.position.array, o * 3); (rng[k] = rng[k] || []).push([o, o + c]); o += c; q.dispose(); });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.userData.rng = rng; geo.computeBoundingSphere(); return geo; };
  const ris = new THREE.CircleGeometry(1, 18).scale(0.052, 0.024, 1).rotateY(-Math.PI / 2).translate(warpX(-2.694), 0.281, 0);                  // the oval RIS light (faces backwards)
  const E = SH._epL || { x: -2.85, y0: 0.84, y1: 1.12, z: 0.544 }, eh = E.y1 - E.y0, ex = warpX(E.x) - 0.004, R = [[ris, 'ris']];
  for (const s of [1, -1]) R.push([new THREE.BoxGeometry(0.014, eh, 0.02).translate(ex, (E.y0 + E.y1) / 2, s * E.z), 'ep']);                  // endplate LED strips on the trailing edges
  const ers = SH._ers || [-0.69, 0.98]; R.push([new THREE.BoxGeometry(0.05, 0.022, 0.06).translate(warpX(ers[0]), ers[1], 0), 'ers']);             // ERS status light (roll hoop)
  const lat = []; for (const s of [1, -1]) lat.push([new THREE.BoxGeometry(0.085, 0.024, 0.012).translate(warpX(0.4), 0.765, s * 0.607), 'lat']); // amber lateral lights on the mirror housings' outer faces
  return { rear: mk(R), lat: mk(lat), epPts: [[ex - 0.03, (E.y0 + E.y1) / 2, E.z], [ex - 0.03, (E.y0 + E.y1) / 2, -E.z]], latPts: [[warpX(0.4), 0.765, 0.615], [warpX(0.4), 0.765, -0.615]], ersPt: [warpX(ers[0]), ers[1] + 0.01, 0] }; /* glow-sprite anchors (car-local, before the car scale) */
}
const _lc = new THREE.Color();
export function setCarLights(g, s) { const L = g && g.userData.lights; if (!L) return; const k = L.k;
  const put = (geo, key, hex) => { if (hex == null || k[key] === hex) return; k[key] = hex; const r = geo.userData.rng[key]; if (!r) return; _lc.setHex(hex); const a = geo.attributes.color.array;
    for (const [i0, i1] of r) for (let i = i0; i < i1; i++) { a[i * 3] = _lc.r; a[i * 3 + 1] = _lc.g; a[i * 3 + 2] = _lc.b; } geo.attributes.color.needsUpdate = true; };
  put(L.rear, 'ris', s.ris); put(L.rear, 'ep', s.ep); put(L.rear, 'ers', s.ers); put(L.lat, 'lat', s.lat); }

/* s29m (the player, Nov 3: "add on every car the black and yellow piece one teammate black one yellow"): each real 2026 driver's
   T-cam colour = his seat's colour (motorsport.com "The 2026 Formula 1 spotter's guide", checked against the r/formula1 2026 T-cam thread): [colour, real team, race number] */
export const TCAM26 = { NOR: ['Y', 'mclaren', 1], PIA: ['B', 'mclaren', 81], RUS: ['B', 'mercedes', 63], ANT: ['Y', 'mercedes', 12], HAM: ['Y', 'ferrari', 44], LEC: ['B', 'ferrari', 16],
  VER: ['B', 'redbull', 3], HAD: ['Y', 'redbull', 6], SAI: ['Y', 'williams', 55], ALB: ['B', 'williams', 23], BEA: ['Y', 'haas', 87], OCO: ['B', 'haas', 31], ALO: ['Y', 'aston', 14], STR: ['B', 'aston', 18],
  LAW: ['Y', 'rb', 30], LIN: ['B', 'rb', 41], GAS: ['B', 'alpine', 10], COL: ['Y', 'alpine', 43], HUL: ['B', 'audi', 27], BOR: ['Y', 'audi', 5], BOT: ['Y', 'cadillac', 77], PER: ['B', 'cadillac', 11] };
export function tcamSeat(teamId, dIdx) { /* s29m (the player, Nov 3: "every team has 2 if I change the grid who ever takes who's seat gets their color and only black and yellow"): the colour is the SEAT's —
   the real 2026 driver of that seat (REAL_TEAMS, the grid before his custom edits) gives it; every team = one black seat + one yellow seat; his own extra team: seat 1 black, seat 2 yellow */
  const RT = typeof window !== 'undefined' && window.F1D && window.F1D.REAL_TEAMS, r = RT && RT.find(t => t.id === teamId), cs = r ? r.codes || [] : [], d = dIdx === 1 ? 1 : 0;
  const a = TCAM26[cs[d]], b = TCAM26[cs[1 - d]]; return a ? a[0] : b ? (b[0] === 'B' ? 'Y' : 'B') : (d === 0 ? 'B' : 'Y'); }
export function tcamOf(code, dIdx, team) { if (team && team.id) return tcamSeat(team.id, dIdx); const r = TCAM26[code]; return r ? r[0] : (dIdx === 1 ? 'Y' : 'B'); }
export const LOD_HI = 34, LOD_MID = 105;
export function makeDetailedCar(team, code, dIdx, alpha, opts = {}) {
  const tr = alpha < 1, SC = CAR_SCALE, tcC = opts.tcam || tcamOf(code, dIdx, team);
  const key = tkey(team) + '|' + dIdx + '|' + tcC;
  let gs = geoCache.get(key);
  if (!gs) { gs = Object.assign(buildBody(team, code, dIdx, tcC), { low: buildLow(team) }); geoCache.set(key, gs); }
  const M = materials(team, alpha);
  const g = new THREE.Group(); const inner = new THREE.Group(); inner.scale.set(SC, CAR_SCALE_Y, CAR_SCALE_Z); g.add(inner);
  const lod = new THREE.LOD(); inner.add(lod);
  const LG = lightsGeo(gs.SH), lightM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: tr, opacity: alpha, depthWrite: !tr }); /* s29l: every light of the car in two small per-car meshes (one draw each): rear = the oval 2026 rain light (RIS), the endplate LED strips, the ERS status light; lat = the amber lateral safety lights on the mirrors */
  // hi
  const hi = new THREE.Group(); hi.add(new THREE.Mesh(gs.hiP, M.paintHi)); hi.add(new THREE.Mesh(gs.hiM, M.matteHi)); const tcamPiece = new THREE.Mesh(gs.tcamGeo, M.paintHi); hi.add(tcamPiece);
  const hide = new THREE.Mesh(gs.hideHi, M.paintHi); hi.add(hide);
  const SN = (typeof window !== 'undefined' && window.F1D && window.F1D.STW_NUM) || {}; /* s25: database drivers' numbers (grid editor / career) */
  const num = opts.num != null && opts.num !== '' ? opts.num : NUMBERS[code] != null ? NUMBERS[code] : SN[code] != null ? SN[code] : NUMBERS[(team.codes || [])[dIdx]]; /* s24a: a custom driver with no number keeps the seat's number */
  const hm = makeHelmet(code, team, { num, helmet: opts.helmet, nat: opts.nat, name: opts.name, alpha: tr ? alpha : undefined, hq: !!(opts.helmet || opts.hq) });
  hm.position.set(warpX(-0.17), 0.8, 0); hm.scale.setScalar(0.15); hm.rotation.z = -0.12; hide.add(hm); g.userData.helmetDet = hm;
  /* s32p: physical in-car steering assembly for the roll-hoop T-cam. Coordinates are car-local (x forward, y up, z across); this is real geometry, not a screen overlay. */
  const sw3 = new THREE.Group(); sw3.name = 'physical-driver-controls';
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x17191d, roughness: 0.72, metalness: 0.18 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x292c31, roughness: 0.9 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x777d85, metalness: 0.72, roughness: 0.34 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0xd9d4c8, roughness: 0.92 });
  const suitMat = new THREE.MeshStandardMaterial({ color: L.pod || '#17191d', roughness: 0.94 });
  const wheel = new THREE.Group(); wheel.position.set(warpX(0.57), 0.96, 0); sw3.add(wheel);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.016, 8, 28), wheelMat); rim.rotation.y = Math.PI / 2; wheel.add(rim);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.045, 12), metalMat); hub.rotation.z = Math.PI / 2; wheel.add(hub);
  for (const a of [0, Math.PI * 2 / 3, Math.PI * 4 / 3]) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.105, 0.012), metalMat);
    spoke.position.set(0, Math.cos(a) * 0.052, Math.sin(a) * 0.052); spoke.rotation.x = -a; wheel.add(spoke);
  }
  const grip = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.022, 7, 28, Math.PI * 0.72), gripMat);
  grip.rotation.y = Math.PI / 2; grip.rotation.z = Math.PI * 0.14; wheel.add(grip);
  const armSegment = (a, b, radius, material) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.82, radius, d.length(), 8), material);
    mesh.position.copy(A).add(B).multiplyScalar(0.5); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), d.normalize()); sw3.add(mesh); return mesh;
  };
  for (const side of [-1, 1]) {
    const shoulder = [warpX(0.20), 0.985, side * 0.155], elbow = [warpX(0.43), 0.975, side * 0.19], hand = [warpX(0.57), 0.96, side * 0.118];
    armSegment(shoulder, elbow, 0.043, suitMat); armSegment(elbow, hand, 0.038, suitMat);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), gloveMat); glove.position.set(...hand); glove.scale.set(0.78, 0.82, 1.12); sw3.add(glove);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.043, 0.055, 8), gripMat); cuff.position.set((elbow[0]+hand[0])*0.5, (elbow[1]+hand[1])*0.5, (elbow[2]+hand[2])*0.5); cuff.rotation.z = Math.PI/2; sw3.add(cuff);
  }
  hi.add(sw3);
  const RWs = gs.SH.rw, flap = new THREE.Mesh(gs.flap, M.paintHi); flap.position.set(gs.fpv[0], gs.fpv[1], 0); flap.rotation.z = RWs.shut; hi.add(flap);
  const ffl = new THREE.Mesh(gs.fflap, M.paintHi); ffl.position.set(gs.fwpv[0], gs.fwpv[1], 0); hi.add(ffl);
  const nat = opts.nat != null ? opts.nat : (typeof window !== 'undefined' && window.F1Flags && window.F1Flags.DRIVER_NAT[code]) || '';
  const dname = opts.name || String((team.drivers || [])[dIdx] || code || '').trim().split(/\s+/).pop();
  const dt = new THREE.CanvasTexture(decalCanvas(team, opts.codeTxt || code, num, dname, nat)); dt.colorSpace = THREE.SRGBColorSpace; dt.anisotropy = 4;
  const dm = new THREE.MeshBasicMaterial({ map: dt, transparent: true, opacity: alpha, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const dkey = (num != null && num !== '' ? 1 : 0) + '|' + (nat ? 1 : 0); gs.dec = gs.dec || {}; const dg = gs.dec[dkey] || (gs.dec[dkey] = decalGeometry(num != null && num !== '', !!nat, gs.SH));
  const dec = new THREE.Mesh(dg, dm); dec.renderOrder = 1; hi.add(dec);
  const bl1 = new THREE.Object3D(); bl1.position.set(warpX(-2.694), 0.281, 0); hi.add(bl1); /* s29l: marker at the rain light (glow sprites, tests) */
  const lr1 = new THREE.Mesh(LG.rear, lightM), ll1 = new THREE.Mesh(LG.lat, lightM); lr1.userData.own = ll1.userData.own = true; hi.add(lr1); hide.add(ll1); /* the lateral lights live on the mirrors: hidden with them in the cockpit view */
  // mid: the same shapes minus small parts, no decals, a one-piece helmet
  const mid = new THREE.Group(); mid.add(new THREE.Mesh(gs.midP, M.paint)); mid.add(new THREE.Mesh(gs.midM, M.matte));
  const hideM = new THREE.Mesh(gs.hideMid, M.paint); mid.add(hideM);
  { const D = hm.userData.design || {}; const hs = new THREE.Mesh(helmetLowGeo || (helmetLowGeo = new THREE.SphereGeometry(0.15, 10, 7)), new THREE.MeshLambertMaterial({ color: D.base || '#ddd', transparent: tr, opacity: alpha })); hs.position.set(warpX(-0.17), 0.8, 0); hs.scale.set(1, 1, 0.93); hideM.add(hs); }
  const flapM = new THREE.Mesh(gs.flap, M.paint); flapM.position.copy(flap.position); flapM.rotation.z = RWs.shut; mid.add(flapM);
  const fflM = new THREE.Mesh(gs.fflapM, M.paint); fflM.position.copy(ffl.position); mid.add(fflM);
  const lr2 = new THREE.Mesh(LG.rear, lightM), ll2 = new THREE.Mesh(LG.lat, lightM); lr2.userData.own = ll2.userData.own = true; mid.add(lr2); hideM.add(ll2);
  lod.addLevel(hi, 0); lod.addLevel(mid, opts.lodHi || LOD_HI); lod.addLevel(new THREE.Mesh(gs.low, M.low), opts.lodDist || LOD_MID);
  if (opts.wheels) inner.add(wheelSet(opts.tyreCol || compoundColor(opts.compound != null ? opts.compound : (team.id.length + dIdx)), alpha, wheelCover(team)));
  // the brake light: view3d sets userData.brake.material.color; the flap: both LOD flaps follow the hi one
  g.userData.brake = bl1; g.userData.lights = { rear: LG.rear, lat: LG.lat, mat: lightM, k: {} }; g.userData.epPts = LG.epPts; g.userData.latPts = LG.latPts; g.userData.ersPt = LG.ersPt; setCarLights(g, LIGHT_IDLE); g.userData.flap = flap; g.userData.flapMid = flapM; g.userData.flapShut = RWs.shut; g.userData.flapOpen = RWs.open; g.userData.fwFlaps = [ffl, fflM]; g.userData.helmet = hide; g.userData.helmetMid = hideM;
  sw3.visible = false; /* s32v: hidden on every car, the T-cam draws its own wheel */ g.userData.sw3 = sw3; g.userData.tcamPiece = tcamPiece; g.userData.halo = new THREE.Object3D(); g.userData.pillar = new THREE.Object3D(); g.userData.lod = lod;
  g.userData.compound = compoundColor(opts.compound != null ? opts.compound : (team.id.length + dIdx));
  return g;
}
let helmetLowGeo = null;
export function carTriangles(team, code, dIdx) { const gs = geoCache.get(tkey(team) + '|' + dIdx + '|' + tcamOf(code, dIdx, team)) || [...geoCache.entries()].filter(e => e[0].startsWith(tkey(team) + '|' + dIdx + '|')).map(e => e[1])[0]; if (!gs) return null; const t = g => g.attributes.position.count / 3;
  return { hi: t(gs.hiP) + t(gs.hiM) + t(gs.hideHi), mid: t(gs.midP) + t(gs.midM) + t(gs.hideMid), low: t(gs.low), flap: t(gs.flap) }; }
