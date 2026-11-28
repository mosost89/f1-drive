// F1 Drive — s21d: detailed driver helmets (each 2026 driver's own design colours + pattern, visor, number) and race-suit / glove textures.
// One canvas texture per driver (cached), a shell + a visor mesh per helmet. Front of the helmet faces +x.
import * as THREE from './three.module.min.js?v=s31d7';

// base, a, b, c = the design's colours; p = pattern; vt = visor tint. Colours and motifs follow each driver's real 2026 helmet (stylised).
export const HELMET_DESIGN = {
  NOR: { base: '#E6F23A', a: '#151515', b: '#1F4FD8', c: '#D4AF37', p: 'blobs', vt: '#2b2b10' },      // neon yellow + black/blue blobs, gold #1 (2026 champion)
  PIA: { base: '#13286B', a: '#E31B23', b: '#F7C600', c: '#FFFFFF', p: 'swoosh', flagSide: 'AU', bold: 1 },     // red, blue and yellow, Australian flag on the sides
  LEC: { base: '#F4F4F4', a: '#D90012', b: '#7EC8F0', c: '#141414', p: 'split' },                      // Monaco red + white, baby-blue accents
  HAM: { base: '#F6D21E', a: '#D90012', b: '#B0000F', c: '#141414', p: 'stars' },                     // chrome yellow base, sharp red pinstripes, star motifs, 44
  VER: { base: '#16204A', a: '#FFFFFF', b: '#E30613', c: '#E8B54A', p: 'lines' },                     // clean navy, red/blue Dutch lines, gold leaf
  HAD: { base: '#F2CC1F', a: '#2C2470', b: '#FFFFFF', c: '#E30613', p: 'blocks' },                    // yellow + deep purple-blue blocks
  RUS: { base: '#1E5BD8', a: '#0B1A3C', b: '#FFFFFF', c: '#8FD0FF', p: 'chevron' },                   // blue-dominant 2026 design
  ANT: { base: '#F2F2F2', a: '#009246', b: '#CE2B37', c: '#1E5BD8', p: 'tricolore' },                 // Italian green-white-red, blue accents
  ALO: { base: '#1F5FB8', a: '#F6D21E', b: '#D90012', c: '#FFFFFF', p: 'stripes', vt: '#3b1f6e' },    // blue, yellow, red; blue/purple visor
  STR: { base: '#F4F4F4', a: '#00594F', b: '#E8A0B4', c: '#CEDC00', p: 'wave' },                      // white, team green, cherry-blossom pink
  GAS: { base: '#9FD3F0', a: '#FF5FA2', b: '#0B2A6B', c: '#FFFFFF', p: 'stripes' },                   // ice blue, BWT pink stripes to the crown
  COL: { base: '#74ACDF', a: '#FFFFFF', b: '#FF4FA0', c: '#F6B40E', p: 'chevron' },                   // Argentina sky blue + white, pink accents
  SAI: { base: '#C8102E', a: '#0B1F5C', b: '#F6C400', c: '#FFFFFF', p: 'crown' },                     // candy red, navy crown, Spanish yellow
  ALB: { base: '#F4F4F4', a: '#B9C2CC', b: '#1E5BD8', c: '#0B1F5C', p: 'swoosh' },                    // white + chrome + blue (2026 refresh)
  LAW: { base: '#13244F', a: '#FFFFFF', b: '#E30613', c: '#FF6FB0', p: 'wave' },                      // navy + white, red accents
  LIN: { base: '#F4F4F4', a: '#F7D117', b: '#1B2C6E', c: '#141414', p: 'camo', stars6: 1 },                      // white, bright yellow, RB-blue digital camo
  OCO: { base: '#D41A1A', a: '#8E0D12', b: '#C0C6CC', c: '#FFFFFF', p: 'lines' },                     // all red, two shades, silver lines
  BEA: { base: '#1E4FD8', a: '#F7D117', b: '#FFFFFF', c: '#0B1F5C', p: 'swoosh' },                    // fully blue, yellow + white highlights
  HUL: { base: '#D7192A', a: '#C8CDD3', b: '#151515', c: '#FFFFFF', p: 'crown' },                     // red, chrome crown, stars
  BOR: { base: '#F7D117', a: '#009B3A', b: '#0B1F5C', c: '#FFFFFF', p: 'senna' },                     // Senna-style yellow with green + blue bands
  PER: { base: '#121212', a: '#C8F02A', b: '#2E8B57', c: '#FFFFFF', p: 'blocks', crownFlag: 'MX' },                    // gloss black + acid yellow panels
  BOT: { base: '#121212', a: '#FFFFFF', b: '#2C7BE5', c: '#8A8A8A', p: 'lines' },                     // black with white detail
};
export const DRIVER_NUM = { NOR: 1, PIA: 81, LEC: 16, HAM: 44, VER: 3, HAD: 6, RUS: 63, ANT: 12, ALO: 14, STR: 18, GAS: 10, COL: 43, SAI: 55, ALB: 23, LAW: 30, LIN: 41, OCO: 31, BEA: 87, HUL: 27, BOR: 5, PER: 11, BOT: 77 };
const SPONSOR = { mclaren: 'McLAREN', ferrari: 'FERRARI', redbull: 'RED BULL', mercedes: 'MERCEDES', aston: 'ASTON MARTIN', alpine: 'ALPINE', williams: 'WILLIAMS', rb: 'RACING BULLS', haas: 'HAAS', audi: 'AUDI', cadillac: 'CADILLAC' };
export const sponsorOf = team => SPONSOR[team && team.id] || String(team && team.name || 'F1 DRIVE').toUpperCase();
const lum = c => { const k = new THREE.Color(c); return k.r * 0.3 + k.g * 0.59 + k.b * 0.11; };
const ink = c => lum(c) > 0.5 ? '#111' : '#fff';
// a design for anyone: the real drivers' own, else his own helmet colour with the team's colours
/* s28k: his own helmet design (HELMET DESIGNER in the YOU sheet), saved as f1d_me.hd; window.F1D_HD = that design + base (= f1d_me.helmet).
   Any helmet drawn with opts.helmet equal to his base colour is his, so every place that already passes me.helmet shows the full design. */
export const VISOR = { clear: { c: '#9fb2c4', o: 0.38, e: '#000000' }, dark: { c: '#10121c', o: 0.94, e: '#05060a' }, blue: { c: '#1a4fe0', o: 0.93, e: '#040c2a' },
  gold: { c: '#b88410', o: 0.93, e: '#2a1a02' }, red: { c: '#c02418', o: 0.93, e: '#2a0402' }, silver: { c: '#9aa3ad', o: 0.93, e: '#14171b' } };
export const HD_PATTERNS = ['stripes', 'chevron', 'halo', 'flames', 'stars', 'split', 'fade', 'checkered', 'lightning', 'plain'];
function hdFor(opts) { const h = window.F1D_HD; return h && h.base && opts && opts.helmet && String(opts.helmet).toLowerCase() === String(h.base).toLowerCase() ? h : null; }
export function hdSig(opts) { const h = (opts && opts.hd) || hdFor(opts); return h ? [h.base, h.a, h.b, h.c, h.p, h.vt, h.fin, h.num === false ? 0 : 1, h.flag ? h.nat || 1 : 0].join(',') : ''; }
export function designFor(code, team, opts = {}) {
  const h = opts.hd || hdFor(opts);
  if (h) return { base: h.base, a: h.a || '#111111', b: h.b || '#ffffff', c: h.c || h.b || '#ffffff', p: h.p || 'plain', vt: (VISOR[h.vt] || VISOR.dark).c, vk: VISOR[h.vt] ? h.vt : 'dark', fin: h.fin || 'gloss', noNum: h.num === false, flagSide: h.flag ? h.nat || opts.nat || '' : '', own: true, hd: true };
  if (opts.helmet || !HELMET_DESIGN[code]) { const t = team || { c1: '#e10600', c2: '#111' }; const base = opts.helmet || t.c1;
    return { base, a: t.c1 === base ? t.c2 || '#111' : t.c1, b: t.c2 || '#fff', c: lum(base) > 0.5 ? '#151515' : '#ffffff', p: 'swoosh', own: true }; }
  return HELMET_DESIGN[code];
}
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const texCache = new Map();
// equirectangular paint for a SphereGeometry: x = around (front of the helmet at the middle), y = top → bottom
export function helmetTexture(code, team, opts = {}) {
  let num = opts.num != null && opts.num !== '' ? opts.num : DRIVER_NUM[code];
  const D = designFor(code, team, opts), key = [code, team && team.id, opts.helmet || '', num, opts.nat || '', opts.hq ? 'hq' : '', hdSig(opts)].join('|');
  if (!opts.nocache && texCache.has(key)) return texCache.get(key); if (D.noNum) num = '';
  const W = 512, H = 256, K = opts.hq ? 2 : 1, cv = document.createElement('canvas'); cv.width = W * K; cv.height = H * K; const x = cv.getContext('2d'); x.scale(K, K);
  const TL = 0.8, U = u => u * W, V = v => v / TL * H; // v = polar angle / π (the shell runs to 0.8 π)
  seed = 7 + [...String(code)].reduce((s, ch) => s + ch.charCodeAt(0) * 31, 0);
  x.fillStyle = D.base; x.fillRect(0, 0, W, H);
  const band = (v0, v1, col, wav = 0, per = 2, ph = 0) => { x.fillStyle = col; x.beginPath(); for (let i = 0; i <= 64; i++) { const u = i / 64; x.lineTo(U(u), V(v0 + wav * Math.sin((u * per + ph) * Math.PI * 2))); } for (let i = 64; i >= 0; i--) { const u = i / 64; x.lineTo(U(u), V(v1 + wav * Math.sin((u * per + ph) * Math.PI * 2))); } x.fill(); };
  const vee = (v0, depth, th, col) => { x.fillStyle = col; x.beginPath(); for (let i = 0; i <= 64; i++) { const u = i / 64; x.lineTo(U(u), V(v0 + depth * Math.abs(u - 0.5) * 2)); } for (let i = 64; i >= 0; i--) { const u = i / 64; x.lineTo(U(u), V(v0 + th + depth * Math.abs(u - 0.5) * 2)); } x.fill(); };
  const star = (cx, cy, r, col) => { x.fillStyle = col; x.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * rr * 0.6, cy + Math.sin(a) * rr); } x.fill(); };
  switch (D.p) {
    case 'halo': band(0.1, 0.15, D.a); band(0.15, 0.17, D.b); x.fillStyle = D.a; x.fillRect(0, 0, W, V(0.05)); band(0.27, 0.3, D.b); band(0.58, 0.62, D.a); break; /* s28k designer patterns */
    case 'flames': { x.fillStyle = D.a; x.beginPath(); x.moveTo(0, V(0.66)); for (let k = 0; k <= 24; k++) { const u = k / 24, tip = k % 2 ? 0.2 + 0.08 * Math.sin(k * 1.7) : 0.42; x.quadraticCurveTo(U(u - 0.02), V(tip + 0.12), U(u), V(tip)); } x.lineTo(W, V(0.66)); x.fill();
      x.fillStyle = D.b; x.beginPath(); x.moveTo(0, V(0.66)); for (let k = 0; k <= 24; k++) { const u = k / 24, tip = k % 2 ? 0.34 + 0.05 * Math.sin(k * 2.3) : 0.5; x.quadraticCurveTo(U(u - 0.02), V(tip + 0.08), U(u), V(tip)); } x.lineTo(W, V(0.66)); x.fill(); break; }
    case 'fade': { const g2 = x.createLinearGradient(0, 0, 0, V(0.66)); g2.addColorStop(0, D.base); g2.addColorStop(0.35, D.base); g2.addColorStop(1, D.a); x.fillStyle = g2; x.fillRect(0, 0, W, V(0.7)); band(0.27, 0.295, D.b); break; }
    case 'checkered': { const cw = W / 32, ch = V(0.3) / 6; for (let j = 0; j < 6; j++) for (let i = 0; i < 32; i++) if ((i + j) % 2) { x.fillStyle = D.a; x.fillRect(i * cw, j * ch, cw, ch); } band(0.3, 0.32, D.b); band(0.58, 0.62, D.a); break; }
    case 'lightning': for (const u0 of [0.18, 0.68]) { x.fillStyle = D.a; x.beginPath(); const pts = [[0, 0.04], [0.09, 0.04], [0.05, 0.26], [0.12, 0.26], [-0.01, 0.6], [0.03, 0.33], [-0.04, 0.33]]; pts.forEach(([du, v], k) => k ? x.lineTo(U(u0 + du), V(v)) : x.moveTo(U(u0 + du), V(v))); x.fill(); x.strokeStyle = D.b; x.lineWidth = 2.5; x.stroke(); } band(0.27, 0.29, D.b); break;
    case 'plain': break;
    case 'blobs': for (let k = 0; k < 26; k++) { x.fillStyle = k % 3 ? D.a : D.b; x.beginPath(); x.ellipse(U(rnd()), V(0.05 + rnd() * 0.32), 6 + rnd() * 22, 4 + rnd() * 9, rnd() * 3, 0, 7); x.fill(); } band(0.6, 0.66, D.a); break;
    case 'swoosh': band(0.2, 0.27, D.a, 0.05, 2, 0.1); band(0.28, 0.31, D.b, 0.05, 2, 0.1); band(0.55, 0.62, D.a, 0.03, 1, 0.3); break;
    case 'split': x.fillStyle = D.a; x.fillRect(0, 0, W, V(0.3)); band(0.3, 0.335, D.b, 0.02, 2); band(0.335, 0.35, D.c); x.fillStyle = D.a; x.fillRect(U(0.47), 0, U(0.06), V(0.3)); break;
    case 'stars': band(0.24, 0.26, D.a); band(0.29, 0.305, D.a); band(0.55, 0.6, D.b, 0.02, 3); for (let k = 0; k < 14; k++) star(U(rnd()), V(0.06 + rnd() * 0.15), 7 + rnd() * 6, k % 3 ? D.a : D.b); x.fillStyle = D.c; x.fillRect(0, V(0.62), W, V(0.06)); break;
    case 'lines': x.fillStyle = D.a; x.fillRect(0, V(0.26), W, V(0.03)); x.fillStyle = D.b; x.fillRect(0, V(0.295), W, V(0.012)); x.fillStyle = D.c; x.fillRect(0, V(0.315), W, V(0.01)); x.fillStyle = D.a; for (const u of [0.48, 0.52]) x.fillRect(U(u), 0, 3, V(0.26)); x.fillStyle = D.b; x.fillRect(0, V(0.6), W, V(0.02)); break;
    case 'blocks': for (let k = 0; k < 9; k++) { const u0 = k / 9 + rnd() * 0.02, w = 0.05 + rnd() * 0.05, v0 = 0.04 + rnd() * 0.12; x.fillStyle = k % 2 ? D.a : D.c; x.beginPath(); x.moveTo(U(u0), V(v0)); x.lineTo(U(u0 + w), V(v0 + 0.03)); x.lineTo(U(u0 + w * 0.7), V(v0 + 0.2)); x.lineTo(U(u0 - 0.02), V(v0 + 0.16)); x.fill(); } band(0.24, 0.31, D.a, 0.0); band(0.31, 0.325, D.b); band(0.56, 0.66, D.a, 0.02, 2); break;
    case 'chevron': vee(0.12, 0.18, 0.06, D.a); vee(0.2, 0.18, 0.025, D.b); vee(0.24, 0.18, 0.012, D.c); x.fillStyle = D.a; x.fillRect(0, V(0.6), W, V(0.08)); break;
    case 'tricolore': [[0.06, D.a], [0.12, D.base], [0.18, D.b]].forEach(([o, col]) => { x.fillStyle = col; x.fillRect(U(0.14 + o), 0, U(0.06), V(0.62)); x.fillRect(U(0.68 + o), 0, U(0.06), V(0.62)); }); band(0.27, 0.3, D.c); break;
    case 'stripes': for (let k = 0; k < 3; k++) { x.fillStyle = [D.a, D.b, D.c][k]; x.fillRect(U(0.455 + k * 0.03), 0, U(0.022), V(0.3)); x.fillRect(U(0.955 + k * 0.03 - 1) < 0 ? 0 : U(0.955 + k * 0.03 - 1), 0, U(0.022), V(0.45)); } band(0.27, 0.3, D.a); band(0.3, 0.315, D.b); band(0.58, 0.62, D.a, 0.02, 2); break;
    case 'wave': band(0.14, 0.2, D.a, 0.06, 3); band(0.22, 0.26, D.b, 0.06, 3, 0.15); band(0.56, 0.62, D.a, 0.03, 2); break;
    case 'crown': x.fillStyle = D.a; x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); for (let i = 64; i >= 0; i--) { const u = i / 64; x.lineTo(U(u), V(0.2 + 0.05 * Math.cos(u * Math.PI * 2))); } x.fill(); band(0.27, 0.3, D.b); for (let k = 0; k < 6; k++) star(U(0.1 + k * 0.16), V(0.08), 8, D.c); break;
    case 'camo': for (let k = 0; k < 120; k++) { x.fillStyle = [D.a, D.b, D.c][k % 3]; const s = 6 + (rnd() * 3 | 0) * 4; x.fillRect(U(rnd()), V(0.02 + rnd() * 0.25), s, s); } band(0.29, 0.31, D.b); break;
    case 'senna': band(0.26, 0.31, D.a); band(0.31, 0.35, D.b); break;
  }
  // s22 extras from the 2026 designs
  if (D.bold) { band(0.33, 0.35, D.b, 0.03, 2, 0.1); }
  if (D.stars6) for (let k = 0; k < 6; k++) { const cx = U(0.38 + k * 0.048), cy = V(0.2); x.fillStyle = '#C9CED3'; x.beginPath(); for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j * Math.PI / 5, rr = j % 2 ? 2.6 : 6; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.fill(); }
  if (D.crownFlag && window.F1Flags && window.F1Flags.draw) { band(0.0, 0.05, '#2E8B57'); band(0.05, 0.08, '#FFFFFF'); try { window.F1Flags.draw(x, D.crownFlag, U(0.46), V(0.085), 40, 24); } catch (e) {} }
  // pinstripe edges: a thin dark keyline under the visor band and around the chin (sharper read at a distance)
  x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(0, V(0.398), W, 1.2); x.fillRect(0, V(0.655), W, 1.2);
  // visor area (front): the visor mesh sits on top; this is the opening's rubber seal
  x.fillStyle = '#0d0d10'; x.fillRect(U(0.378), V(0.402), U(0.244), V(0.196)); // visor opening seal (under the visor mesh)
  // visor strip (sponsor band) just above the visor
  const sp = sponsorOf(team); x.fillStyle = '#0f0f12'; x.fillRect(U(0.36), V(0.34), U(0.28), V(0.055));
  x.fillStyle = '#fff'; x.font = 'italic 900 12px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(sp, U(0.5), V(0.368), U(0.26));
  // chin bar: small sponsor + air intake
  x.fillStyle = 'rgba(0,0,0,.55)'; for (const du of [-0.03, 0, 0.03]) x.fillRect(U(0.5 + du) - 5, V(0.67), 10, 4);
  // number on both sides and on the top front
  if (num != null && num !== '') { x.font = 'italic 900 34px Arial'; x.lineWidth = 5; x.strokeStyle = 'rgba(0,0,0,.6)'; const nc = D.c === D.base ? ink(D.base) : (lum(D.base) > 0.55 ? '#111' : '#fff');
    for (const u of [0.25, 0.75]) { x.strokeText(String(num), U(u), V(0.5)); x.fillStyle = nc; x.fillText(String(num), U(u), V(0.5)); }
    x.font = 'italic 900 22px Arial'; x.save(); x.translate(U(0.5), V(0.14)); x.scale(1, 0.7); x.strokeText(String(num), 0, 0); x.fillStyle = nc; x.fillText(String(num), 0, 0); x.restore();
    if (D.c === '#D4AF37' || code === 'NOR') { x.fillStyle = '#D4AF37'; x.font = 'italic 900 34px Arial'; for (const u of [0.25, 0.75]) x.fillText(String(num), U(u), V(0.5)); } }
  // name + flag at the back
  const nat = opts.nat || (window.F1Flags && window.F1Flags.DRIVER_NAT && window.F1Flags.DRIVER_NAT[code]) || '';
  x.font = 'italic 900 15px Arial'; x.fillStyle = ink(D.base); x.fillText(String(opts.name || code || '').toUpperCase().slice(0, 12), U(0.015), V(0.36)); x.fillText(String(opts.name || code || '').toUpperCase().slice(0, 12), U(0.985), V(0.36));
  if (nat && window.F1Flags && window.F1Flags.draw) { try { window.F1Flags.draw(x, nat, U(0.885), V(0.42), 34, 22); window.F1Flags.draw(x, nat, U(0.05), V(0.42), 34, 22); } catch (e) {} }
  if (D.flagSide && window.F1Flags && window.F1Flags.draw) { try { window.F1Flags.draw(x, D.flagSide, U(0.21), V(0.24), 40, 22); window.F1Flags.draw(x, D.flagSide, U(0.71), V(0.24), 40, 22); } catch (e) {} }
  x.fillStyle = '#111114'; x.fillRect(0, H - 7, W, 7); // neck opening rim
  // gloss: soft top highlight
  if (D.fin === 'chrome') { const cg = x.createLinearGradient(0, 0, 0, H); [[0, .45], [0.12, 0], [0.22, .35], [0.3, 0], [0.45, .25], [0.6, 0], [0.8, .2], [1, 0]].forEach(([o, a]) => cg.addColorStop(o, 'rgba(255,255,255,' + a + ')')); x.fillStyle = cg; x.fillRect(0, 0, W, H); } /* s28k: chrome = bright reflection bands */
  const gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, D.fin === 'matte' ? 'rgba(255,255,255,0)' : 'rgba(255,255,255,.18)'); gr.addColorStop(0.3, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.25)'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (!opts.nocache) texCache.set(key, t); return t;
}
const geo = {};
function geos() { // s22: a shaped shell (chin bar, flat crown), visor with a peak, rear spoiler, hinge pods, tear-off tabs, top intake — one mesh + the visor
  if (geo.shell) return geo;
  const sh = new THREE.SphereGeometry(1, 40, 26, 0, Math.PI * 2, 0, Math.PI * 0.8).toNonIndexed(), p = sh.attributes.position;
  for (let i = 0; i < p.count; i++) { let X = p.getX(i), Y = p.getY(i), Z = p.getZ(i);
    if (Y < -0.33 && X > 0) { const t = Math.min(1, (-0.33 - Y) / 0.4), f = Math.max(0, X); X += 0.16 * t * f * f; Y -= 0.04 * t * f; } // chin bar juts forward
    if (Y > 0.75) Y = 0.75 + (Y - 0.75) * 0.8;  // slightly flatter crown
    if (X < -0.5 && Y < 0) Z *= 0.97;           // tapered rear
    p.setXYZ(i, X, Y, Z); }
  sh.computeVertexNormals();
  const parts = [[new THREE.BoxGeometry(0.1, 0.035, 0.78), 0.93, 0.36, 0, -0.55], [new THREE.BoxGeometry(0.3, 0.035, 0.72), -0.86, 0.44, 0, 0.42],
    [new THREE.BoxGeometry(0.2, 0.05, 0.18), 0.6, 0.8, 0, -0.6]];
  for (const s of [1, -1]) { parts.push([new THREE.CylinderGeometry(0.09, 0.09, 0.05, 10).rotateX(Math.PI / 2), 0.34, 0.02, s * 0.95, 0]); parts.push([new THREE.BoxGeometry(0.06, 0.12, 0.04), 0.72, -0.08, s * 0.68, 0]); }
  const geoms = [sh]; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (const [g0, x, y, z, rz] of parts) { const g = g0.toNonIndexed(); m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(0, 0, rz)), new THREE.Vector3(1, 1, 1)); g.applyMatrix4(m);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 0.012); geoms.push(g); }
  let n = 0; geoms.forEach(g => n += g.attributes.position.count);
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2); let o = 0;
  geoms.forEach(g => { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); UV.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; });
  geo.shell = new THREE.BufferGeometry(); geo.shell.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.shell.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.shell.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); geo.shell.computeBoundingSphere();
  geo.visor = new THREE.SphereGeometry(1.025, 22, 8, Math.PI * 2 * 0.37, Math.PI * 2 * 0.26, Math.PI * 0.395, Math.PI * 0.21);
  return geo;
}
const matCache = new Map();
// a helmet of radius 1 (scale it), front = +x. opts: num, helmet (his own colour), nat, name, alpha
export function makeHelmet(code, team, opts = {}) {
  const G = geos(), D = designFor(code, team, opts), g = new THREE.Group();
  const tr = opts.alpha != null && opts.alpha < 1, mk = [code, team && team.id, opts.helmet || '', opts.num || '', tr ? opts.alpha : 1, opts.hq ? 'hq' : '', hdSig(opts), opts.nat || ''].join('|');
  let m = opts.nocache ? null : matCache.get(mk); const VZ = D.vk ? VISOR[D.vk] : null, fin = D.fin || 'gloss'; /* s28k: finish + visor tint from his design */
  if (!m) { m = { shell: new THREE.MeshPhongMaterial({ map: helmetTexture(code, team, opts), shininess: fin === 'matte' ? 6 : fin === 'chrome' ? 160 : 110, specular: fin === 'matte' ? 0x161616 : fin === 'chrome' ? 0xffffff : 0x666666, transparent: tr, opacity: tr ? opts.alpha : 1, depthWrite: !tr }),
    visor: new THREE.MeshPhongMaterial({ color: D.vt || '#10121c', emissive: VZ ? VZ.e : '#05060a', specular: VZ && D.vk !== 'dark' && D.vk !== 'clear' ? 0x9a9a9a : 0x8899bb, shininess: 90, transparent: true, opacity: tr ? opts.alpha * (VZ ? VZ.o : 0.9) : VZ ? VZ.o : 0.94 }),
    lip: new THREE.MeshLambertMaterial({ color: '#111114', transparent: tr, opacity: tr ? opts.alpha : 1 }) }; if (!tr && !opts.nocache) matCache.set(mk, m); }
  const s = new THREE.Mesh(G.shell, m.shell); g.add(s); // SphereGeometry puts u=0.5 (the front of the paint) at +x
  const v = new THREE.Mesh(G.visor, m.visor); g.add(v);
  g.scale.set(1, 1, 0.93); g.userData.design = D; return g;
}
// 2026 team kit colours (suit main, panels, accent) — as the teams' race suits look, not just the car's colours
export const SUIT = { redbull: ['#1B2A6B', '#E1062B', '#FFC906'], mclaren: ['#FF8000', '#1C1C1F', '#47C7FC'], ferrari: ['#D40000', '#FFEB00', '#FFFFFF'], mercedes: ['#111214', '#00D7B6', '#C8CCCE'],
  aston: ['#00594F', '#CEDC00', '#0B2E28'], alpine: ['#0A55A8', '#FF87BC', '#121214'], williams: ['#0B1F5C', '#00A0DE', '#FFFFFF'], rb: ['#F2F4F7', '#1634CB', '#E30613'],
  haas: ['#E6E6E6', '#151517', '#DA291C'], audi: ['#2A2B2F', '#E0002A', '#9AA0A6'], cadillac: ['#151515', '#F2F2F2', '#C8A765'] };
export const kit = team => SUIT[team && team.id] || [team.c1, team.c2 || '#222', '#ffffff'];
export const TEAM_NAT = { redbull: 'AT', mclaren: 'GB', ferrari: 'IT', mercedes: 'DE', aston: 'GB', alpine: 'FR', williams: 'GB', rb: 'IT', haas: 'US', audi: 'DE', cadillac: 'US' };
if (typeof window !== 'undefined') window.F1Helmet = { TEAM_NAT }; /* s25: the 12th team's nationality (anthem) is set at run time */
// race-suit torso texture for a LatheGeometry with phiStart = π (front of the chest at u = 0.5, the back on the seam at u = 0/1):
// side panels, shoulder yoke, zip, chest sponsor, arm-pit stretch panels, name on the belt, flag on the chest, team name across the back
export function suitTexture(team, name, nat) {
  const key = 'suit2|' + (team && team.id) + '|' + name + '|' + nat; if (texCache.has(key)) return texCache.get(key);
  const W = 512, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  const [a, b, c] = kit(team), ik = ink(a), F = W * 0.5;
  x.fillStyle = a; x.fillRect(0, 0, W, H);
  // side panels (under the arms) in the panel colour, with an accent piping
  for (const u of [0.25, 0.75]) { x.fillStyle = b; x.fillRect(U2(u - 0.07), 0, W * 0.14, H); x.fillStyle = c; x.fillRect(U2(u - 0.075), 0, 3, H); x.fillRect(U2(u + 0.07) - 3, 0, 3, H); }
  // shoulder yoke (top) + accent swoosh across the chest
  x.fillStyle = b; x.fillRect(0, 0, W, H * 0.12); x.fillStyle = c; x.beginPath(); x.moveTo(F - 120, H * 0.5); x.quadraticCurveTo(F, H * 0.36, F + 120, H * 0.18); x.lineTo(F + 120, H * 0.23); x.quadraticCurveTo(F, H * 0.42, F - 120, H * 0.56); x.fill();
  // zip down the middle
  x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(F - 1.5, 0, 3, H * 0.8);
  const patch = (cx, cy, w, h, bg, txt, fg, f) => { x.fillStyle = bg; x.fillRect(cx - w / 2, cy - h / 2, w, h); x.fillStyle = fg; x.font = f || 'italic 900 13px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, cx, cy + 1, w - 4); };
  patch(F, H * 0.27, 96, 22, '#ffffff', sponsorOf(team), '#111', 'italic 900 14px Arial');
  patch(F - 38, H * 0.48, 50, 14, b, 'PIRELLI', ink(b), 'bold 9px Arial'); patch(F + 38, H * 0.48, 50, 14, '#111', 'ROLEX', '#d4af37', 'bold 9px Arial');
  patch(F - 36, H * 0.64, 46, 12, '#fff', 'DHL', '#d40511', 'italic 900 10px Arial'); patch(F + 36, H * 0.64, 46, 12, c, 'ARAMCO', ink(c), 'bold 9px Arial');
  patch(F - 22, H * 0.15, 30, 12, '#fff', 'FIA', '#1a3a8a', 'bold 9px Arial');
  if (nat && window.F1Flags && window.F1Flags.draw) { try { window.F1Flags.draw(x, nat, F + 18, H * 0.11, 24, 16); } catch (e) {} }
  // belt with the name (front and back)
  x.fillStyle = b; x.fillRect(0, H * 0.82, W, H * 0.12); x.fillStyle = ink(b); x.font = 'italic 900 15px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(String(name || '').toUpperCase().slice(0, 16), F, H * 0.88); x.fillText(String(name || '').toUpperCase().slice(0, 16), 0, H * 0.88); x.fillText(String(name || '').toUpperCase().slice(0, 16), W, H * 0.88);
  // back: big team name across the shoulder blades (drawn on both sides of the seam)
  x.fillStyle = ik; x.font = 'italic 900 24px Arial'; x.fillText(sponsorOf(team), 0, H * 0.32); x.fillText(sponsorOf(team), W, H * 0.32);
  x.fillStyle = 'rgba(255,255,255,.07)'; for (let i = 0; i < W; i += 3) x.fillRect(i, 0, 1, H); x.fillStyle = 'rgba(0,0,0,.06)'; for (let j = 0; j < H; j += 3) x.fillRect(0, j, W, 1); // fabric weave
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache.set(key, t); return t; /* s28r: was 'if (!opts.nocache)' with no opts in scope here (ReferenceError: the 3D podium + title celebration fell back to the flat podium) */
  function U2(u) { return u * W; }
}
export function gloveTexture(team) {
  const key = 'glove2|' + (team && team.id); if (texCache.has(key)) return texCache.get(key);
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const x = cv.getContext('2d');
  const [ka, kb, kc] = kit(team); x.fillStyle = ka; x.fillRect(0, 0, 128, 64); x.fillStyle = kb; x.fillRect(0, 50, 128, 14); x.fillRect(0, 0, 128, 5); x.beginPath(); x.moveTo(0, 50); x.lineTo(128, 30); x.lineTo(128, 38); x.lineTo(0, 58); x.fill(); x.fillStyle = kc; x.fillRect(0, 47, 128, 2);
  x.fillStyle = ink(ka); x.font = 'italic 900 13px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(sponsorOf(team).slice(0, 10), 64, 26);
  x.fillStyle = 'rgba(0,0,0,.25)'; for (let k = 0; k < 4; k++) x.fillRect(10 + k * 30, 8, 2, 36); // finger seams
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; texCache.set(key, t); return t;
}
