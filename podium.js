// F1 Drive — s21f podium celebration (~18 s, tap to skip): parc fermé cars, the podium balcony with its backdrop and the team crews below,
// the anthem with the flags going up, trophies that differ for 1st / 2nd / 3rd (in the track's own style where known), the trophy lift,
// champagne spray, confetti, fireworks for his win, and a moving camera. Light on purpose: canvas textures, instancing, a few hundred particles.
import * as THREE from './three.module.min.js?v=s31d7';
import { makeDetailedCar, carEnv } from './car3d.js?v=s31d7';
import { suitTexture, gloveTexture, sponsorOf, kit, TEAM_NAT } from './helmet3d.js?v=s31d7';
import { makeTrophy, makeSprintTrophy, sprintNo } from './trophies.js?v=s31d7';

let R = null, raf = 0, audio = null, nodes = [];
const DUR = 20; // seconds, then it moves on by itself
const LSK = 'f1d_mute';
const muted = () => { try { return localStorage.getItem(LSK) === '1'; } catch (e) { return false; } };
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const ss = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const lam = c => new THREE.MeshLambertMaterial({ color: c });
function tex(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const FLAG = (nat, w, h) => { const F = window.F1Flags; if (!F || !nat) return null; try { const t = new THREE.CanvasTexture(F.canvas(nat, w, h)); t.colorSpace = THREE.SRGBColorSpace; return t; } catch (e) { return null; } };
const natName = n => { try { return window.F1Flags && window.F1Flags.name ? window.F1Flags.name(n) : n; } catch (e) { return n; } };

// ---------- trophies: 1st / 2nd / 3rd differ in size, metal and detail; the track's own style where known ----------

// ---------- a driver: race suit with sponsor panels, gloves, cap; arms with shoulder + elbow joints ----------
// static parts are merged into one vertex-coloured mesh per figure (draw calls stay low on a phone)
const _M = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _E = new THREE.Euler(), _P = new THREE.Vector3(), _S = new THREE.Vector3(), _C = new THREE.Color();
function merged(parts) { // parts: [geometry, colour, x, y, z, sx, sy, sz]
  let n = 0; const gs = parts.map(([g, c, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1]) => { const q = g.index ? g.toNonIndexed() : g.clone(); q.applyMatrix4(_M.compose(_P.set(x, y, z), _Q.identity(), _S.set(sx, sy, sz))); n += q.attributes.position.count; return [q, c]; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  gs.forEach(([q, c]) => { pos.set(q.attributes.position.array, o * 3); nor.set(q.attributes.normal.array, o * 3); _C.set(c); for (let i = 0; i < q.attributes.position.count; i++) { col[(o + i) * 3] = _C.r; col[(o + i) * 3 + 1] = _C.g; col[(o + i) * 3 + 2] = _C.b; } o += q.attributes.position.count; q.dispose(); });
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setAttribute('color', new THREE.BufferAttribute(col, 3)); return G;
}
const VC = new THREE.MeshLambertMaterial({ vertexColors: true });
const L2 = pts => pts.map(p => new THREE.Vector2(p[0], p[1]));
// opts.rep: a team representative (team polo + trousers, no race suit) for the constructors' trophy
function driverFigure(d, opts = {}) {
  const team = d.team, g = new THREE.Group(), [ka, kb, kc] = kit(team), skin = d.skin || '#d9a679', dark = '#141418', boot = '#1a1a1e';
  const suit = new THREE.MeshPhongMaterial({ map: opts.rep ? shirtTexture(team) : suitTexture(team, d.name, d.nat), shininess: 8, specular: '#1a1a1a' }), glove = new THREE.MeshLambertMaterial({ map: gloveTexture(team) });
  const VCm = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 8, specular: '#1a1a1a' });
  const P = [];
  // legs: thigh → knee → shin, with the panel stripe down the outside, knee pads, race boots
  [-1, 1].forEach(s => { const x = s * 0.12;
    P.push([new THREE.LatheGeometry(L2([[0.0, 0], [0.085, 0.02], [0.092, 0.2], [0.098, 0.42], [0.112, 0.6], [0.125, 0.82], [0.13, 0.9], [0.0, 0.92]]), 12), opts.rep ? '#22242a' : ka, x, 0.07, 0]);
    if (!opts.rep) P.push([new THREE.BoxGeometry(0.03, 0.78, 0.07), kb, x + s * 0.1, 0.5, 0], [new THREE.BoxGeometry(0.012, 0.78, 0.072), kc, x + s * 0.118, 0.5, 0], [new THREE.BoxGeometry(0.15, 0.1, 0.03), kb, x, 0.48, 0.095]);
    P.push([new THREE.SphereGeometry(0.09, 10, 6), boot, x, 0.06, 0.08, 1, 0.65, 1.9], [new THREE.BoxGeometry(0.17, 0.05, 0.32), '#0d0d10', x, 0.025, 0.05], [new THREE.BoxGeometry(0.15, 0.025, 0.05), opts.rep ? '#fff' : kb, x, 0.09, 0.2]); });
  // hips + belt + buckle
  P.push([new THREE.CylinderGeometry(0.235, 0.215, 0.18, 16), opts.rep ? '#22242a' : ka, 0, 0.97, 0], [new THREE.CylinderGeometry(0.238, 0.238, 0.07, 16), kb, 0, 1.03, 0], [new THREE.BoxGeometry(0.08, 0.05, 0.02), '#c9ccd4', 0, 1.03, 0.235]);
  // shoulders (rounded), epaulettes, collar (FIA stand-up collar with piping), neck, head (ears, nose), hair under the cap
  P.push([new THREE.SphereGeometry(0.1, 10, 8), ka, -0.29, 1.5, 0], [new THREE.SphereGeometry(0.1, 10, 8), ka, 0.29, 1.5, 0]);
  if (!opts.rep) P.push([new THREE.BoxGeometry(0.16, 0.025, 0.11), kb, -0.25, 1.585, 0], [new THREE.BoxGeometry(0.16, 0.025, 0.11), kb, 0.25, 1.585, 0]);
  P.push([new THREE.CylinderGeometry(0.085, 0.1, 0.075, 14, 1, true), opts.rep ? ka : kb, 0, 1.64, 0], [new THREE.TorusGeometry(0.086, 0.008, 4, 14).rotateX(Math.PI / 2), opts.rep ? '#fff' : kc, 0, 1.677, 0],
    [new THREE.CylinderGeometry(0.062, 0.07, 0.11, 10), skin, 0, 1.7, 0], [new THREE.SphereGeometry(0.135, 16, 12), skin, 0, 1.86, 0.005, 0.93, 1.12, 1.0],
    [new THREE.SphereGeometry(0.03, 6, 4), skin, -0.128, 1.85, 0, 0.6, 1, 1], [new THREE.SphereGeometry(0.03, 6, 4), skin, 0.128, 1.85, 0, 0.6, 1, 1], [new THREE.ConeGeometry(0.022, 0.05, 6).rotateX(Math.PI / 2), skin, 0, 1.84, 0.135],
    [new THREE.SphereGeometry(0.014, 6, 4), dark, -0.045, 1.875, 0.118], [new THREE.SphereGeometry(0.014, 6, 4), dark, 0.045, 1.875, 0.118], [new THREE.BoxGeometry(0.05, 0.008, 0.01), '#9a5a4a', 0, 1.8, 0.124],
    [new THREE.SphereGeometry(0.14, 12, 8), d.hair || '#3a2a1e', 0, 1.88, -0.025, 0.95, 0.9, 1.0]);
  g.add(new THREE.Mesh(merged(P), VCm));
  // torso: lathe from waist to shoulders (chest wider than the waist), suit texture with the front at the middle
  const torso = new THREE.Mesh(new THREE.LatheGeometry(L2([[0.215, 0], [0.205, 0.12], [0.225, 0.3], [0.255, 0.44], [0.27, 0.52], [0.255, 0.58], [0.16, 0.64], [0.09, 0.66]]), 24, Math.PI), suit);
  torso.position.y = 1.0; torso.scale.set(1.05, 1, 0.78); g.add(torso);
  // team cap: crown with the team name on the front, brim
  const capT = tex(256, 64, (c, w, h) => { c.fillStyle = ka; c.fillRect(0, 0, w, h); c.fillStyle = kb; c.fillRect(0, h * 0.78, w, h * 0.22); c.fillStyle = ink2(ka); c.font = 'italic 900 15px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(sponsorOf(team), w * 0.5, h * 0.55, w * 0.36); if (d.num && !opts.rep) { c.font = 'italic 900 14px Arial'; c.fillText(String(d.num), w * 0.02 + 14, h * 0.55); } });
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.148, 18, 8, Math.PI, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ map: capT })); cap.position.y = 1.9; cap.scale.set(1, 0.8, 1.05); g.add(cap);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.014, 16, 1, false, -Math.PI / 2, Math.PI), new THREE.MeshLambertMaterial({ color: kb })); brim.position.set(0, 1.905, 0.085); brim.scale.set(0.95, 1, 1.05); brim.rotation.x = 0.12; g.add(brim);
  // arms: shoulder → upper arm (suit) → elbow → forearm → glove with fingers
  const upG = opts.rep ? merged([[new THREE.CylinderGeometry(0.078, 0.074, 0.16, 10), ka, 0, -0.08, 0], [new THREE.CylinderGeometry(0.079, 0.079, 0.025, 10), kb, 0, -0.155, 0], [new THREE.CylinderGeometry(0.058, 0.052, 0.2, 10), skin, 0, -0.26, 0], [new THREE.SphereGeometry(0.054, 8, 6), skin, 0, -0.34, 0]])
    : merged([[new THREE.CylinderGeometry(0.072, 0.064, 0.34, 10), ka, 0, -0.17, 0], [new THREE.CylinderGeometry(0.074, 0.074, 0.08, 10), kb, 0, -0.1, 0], [new THREE.SphereGeometry(0.066, 8, 6), ka, 0, -0.34, 0]]);
  const foG = merged([[new THREE.CylinderGeometry(0.062, 0.052, 0.29, 10), opts.rep ? skin : ka, 0, -0.145, 0], [new THREE.CylinderGeometry(0.056, 0.056, 0.05, 10), opts.rep ? skin : kb, 0, -0.28, 0]]);
  const fiG = merged([0, 1, 2, 3].map(k => [new THREE.BoxGeometry(0.02, 0.07, 0.024), ka, -0.034 + k * 0.023, -0.085, 0.004]).concat([[new THREE.BoxGeometry(0.02, 0.05, 0.024), ka, 0.06, -0.02, 0.025]]));
  const arm = s => { const S = new THREE.Group(); S.position.set(s * 0.31, 1.5, 0); g.add(S); S.add(new THREE.Mesh(upG, VCm));
    const E = new THREE.Group(); E.position.y = -0.34; S.add(E); E.add(new THREE.Mesh(foG, VCm));
    const H = new THREE.Group(); H.position.y = -0.31; E.add(H);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.1, 0.05), opts.rep ? new THREE.MeshLambertMaterial({ color: skin }) : glove); hand.position.y = -0.02; H.add(hand);
    const fi = new THREE.Mesh(fiG, opts.rep ? new THREE.MeshLambertMaterial({ color: skin }) : VC); fi.scale.x = s; H.add(fi);
    return { S, E, H }; };
  g.userData = { L: arm(-1), R: arm(1), wet: [suit, VCm] };
  return g;
}
const ink2 = c => { const k = new THREE.Color(c); return k.r * 0.3 + k.g * 0.59 + k.b * 0.11 > 0.5 ? '#111' : '#fff'; };
function bottle() { // a podium magnum in the Ferrari Trento style F1 uses: near-black green glass, gold foil, black-and-gold label; the cork is its own child (it flies at the pop)
  const b = new THREE.Group(), glass = new THREE.MeshPhongMaterial({ color: '#0f2016', shininess: 140, specular: '#9fb8aa', transparent: true, opacity: 0.96 });
  const gold = new THREE.MeshPhongMaterial({ color: '#d9b04a', shininess: 120, specular: '#fff3c0', emissive: '#2a1e00' });
  b.add(new THREE.Mesh(new THREE.LatheGeometry([[0, -0.2], [0.055, -0.2], [0.072, -0.185], [0.074, 0.06], [0.068, 0.1], [0.045, 0.15], [0.026, 0.2], [0.024, 0.27], [0.028, 0.28], [0, 0.28]].map(p => new THREE.Vector2(p[0], p[1])), 16), glass));
  const foil = new THREE.Mesh(new THREE.LatheGeometry([[0.0255, 0.17], [0.027, 0.2], [0.0255, 0.27], [0.03, 0.285], [0.022, 0.3], [0, 0.3]].map(p => new THREE.Vector2(p[0], p[1])), 14), gold); b.add(foil);
  const lt = tex(256, 64, (c, w, h) => { c.fillStyle = '#0c0c0e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d9b04a'; c.lineWidth = 2; c.strokeRect(4, 4, w * 0.5 - 8, h - 8); c.fillStyle = '#d9b04a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'italic 900 17px Georgia'; c.fillText('FERRARI', w * 0.25, h * 0.38); c.font = '700 9px Arial'; c.fillText('TRENTODOC · F1® PODIUM', w * 0.25, h * 0.72); c.fillRect(w * 0.5, h * 0.45, w * 0.5, 3); });
  const lab = new THREE.Mesh(new THREE.CylinderGeometry(0.0745, 0.0745, 0.11, 16, 1, true), new THREE.MeshPhongMaterial({ map: lt, shininess: 60 })); lab.position.y = -0.04; b.add(lab);
  const neckL = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.06, 0.03, 14, 1, true), gold); neckL.position.y = 0.125; b.add(neckL);
  const cork = new THREE.Group(); const ck = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.018, 0.04, 8), new THREE.MeshLambertMaterial({ color: '#c49a62' })); ck.position.y = 0.3; cork.add(ck);
  const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 8), gold); cage.position.y = 0.318; cork.add(cage); b.add(cork); b.userData.cork = cork;
  return b; }
function shirtTexture(team) { // the team representative's team shirt: kit colour, side panels, team name on the chest, sponsor on the back
  const [a, b2, c] = kit(team); return tex(512, 256, (x, w, h) => { x.fillStyle = a; x.fillRect(0, 0, w, h); for (const u of [0.25, 0.75]) { x.fillStyle = b2; x.fillRect(u * w - 34, 0, 68, h); }
    x.fillStyle = c; x.fillRect(0, 0, w, 10); x.fillStyle = ink2(a); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'italic 900 18px Arial'; x.fillText(sponsorOf(team), w * 0.5 + 34, h * 0.3, 90); x.font = 'italic 900 26px Arial'; x.fillText(sponsorOf(team), 0, h * 0.35); x.fillText(sponsorOf(team), w, h * 0.35);
    x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(w * 0.5 - 1, 0, 2, h * 0.28); }); }

// ---------- sound: fanfare, a short anthem chorale, crowd, corks ----------
function ac() { if (muted()) return null; try { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; audio = audio || new AC(); if (audio.state === 'suspended') audio.resume(); return audio; } catch (e) { return null; } }
function out(a, v) { const g = a.createGain(); g.gain.value = v; g.connect(a.destination); nodes.push(g); return g; }
function fanfare(win, at = 0) { const a = ac(); if (!a) return; try { const t0 = a.currentTime + 0.08 + at, master = out(a, 0.15), lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; lp.connect(master);
  const N = { C4: 261.6, E4: 329.6, G4: 392, C5: 523.3, D5: 587.3, E5: 659.3, F5: 698.5, G5: 784, A4: 440, B4: 493.9 };
  const seq = win ? [['G4', 0, .18], ['C5', .2, .18], ['E5', .4, .18], ['G5', .6, .5], ['E5', 1.15, .16], ['G5', 1.33, .9], ['C5', 1.33, .9], ['E5', 1.33, .9]] : [['C5', 0, .2], ['E5', .22, .2], ['G5', .44, .55], ['F5', 1.05, .18], ['A4', 1.05, .18], ['G5', 1.27, .8], ['C5', 1.27, .8]];
  seq.forEach(([n, t, d]) => { const o = a.createOscillator(), o2 = a.createOscillator(), g = a.createGain(); o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = N[n]; o2.frequency.value = N[n] * 1.003;
    g.gain.setValueAtTime(0, t0 + t); g.gain.linearRampToValueAtTime(0.5, t0 + t + 0.03); g.gain.setValueAtTime(0.42, t0 + t + d * 0.7); g.gain.exponentialRampToValueAtTime(0.001, t0 + t + d + 0.25);
    o.connect(g); o2.connect(g); g.connect(lp); o.start(t0 + t); o2.start(t0 + t); o.stop(t0 + t + d + 0.3); o2.stop(t0 + t + d + 0.3); nodes.push(o, o2); }); } catch (e) {} }
function anthem(at, half) { const a = ac(); if (!a) return; try { const t0 = a.currentTime + at, master = out(a, 0.09); // a slow brass-like chorale (not any real anthem's melody)
  const ch = [[261.6, 329.6, 392], [349.2, 440, 523.3], [392, 493.9, 587.3], [261.6, 329.6, 392], [220, 261.6, 329.6], [349.2, 440, 523.3], [392, 493.9, 587.3], [261.6, 329.6, 523.3]];
  ch.slice(half ? 4 : 0, half ? 8 : 4).concat(half ? [] : [ch[7]]).forEach((c, i0) => c.forEach(f => { const i = i0 === 4 ? 7 : i0; const o = a.createOscillator(), g = a.createGain(), lp = a.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f / 2 * (i === 7 ? 1 : 1); lp.type = 'lowpass'; lp.frequency.value = 900;
    const t = t0 + i * 0.5, d = i === 7 ? 1.2 : 0.5; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.28, t + 0.08); g.gain.setValueAtTime(0.24, t + d * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.15);
    o.connect(lp); lp.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.2); nodes.push(o); })); } catch (e) {} }
function noise(at, dur, f, q, v) { const a = ac(); if (!a) return; try { const len = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / len);
  const s = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; g.gain.value = v; s.buffer = buf; s.connect(bp); bp.connect(g); g.connect(out(a, 1)); s.start(a.currentTime + at); nodes.push(s); } catch (e) {} }

// ---------- s23g: real national anthems (public-domain recordings, see NOTES.md) — the race winner's country, then the winning constructor's, like F1 ----------
// d = clip length (s); sh = where the shorter constructor cut fades out; w = where a winner's anthem that runs long fades out (s24a: Hatikvah ~44.5 s, at the end of its first full statement). One anthem only when the driver and the team share a country (as in F1).
const ANTH = {"AR":{d:40.2},"AT":{d:50.9,sh:38.9},"AU":{d:53.4,sh:30.05},"BR":{d:45.2},"CA":{d:48.7,sh:37.2},"DE":{d:49.0,sh:34.65},"ES":{d:57.4,sh:40.1},"FI":{d:45.9},"FR":{d:58.3,sh:28.95},"GB":{d:59.3,sh:28.0},"IL":{d:74.1,sh:28.2,w:43.0},"IT":{d:45.9},"MC":{d:52.9,sh:32.95},"MX":{d:47.6,sh:28.35},"NL":{d:43.9},"NZ":{d:50.9,sh:34.85},"TH":{d:38.0},"US":{d:42.6}};
const ANTH_URL = n => 'anthems/v1/' + n + '.mp3';
const LSA = 'f1d_anthem';
const anthOn = () => { try { return localStorage.getItem(LSA) !== '0'; } catch (e) { return true; } };
let abufs = {};
function actx() { const S = window.Sfx; if (S && S.ctx && S.ctx.state !== 'closed') { try { if (S.ctx.state === 'suspended' && !document.hidden) S.ctx.resume(); } catch (e) {} return S.ctx; } return ac(); }
function loadAnth(nat, a) { if (!nat || !ANTH[nat] || !a) return Promise.resolve(null); if (abufs[nat]) return abufs[nat];
  const p = fetch(ANTH_URL(nat)).then(r => { if (!r.ok) throw new Error('anthem ' + r.status); return r.arrayBuffer(); })
    .then(ab => new Promise((res, rej) => { try { const q = a.decodeAudioData(ab, res, rej); if (q && q.then) q.then(res, rej); } catch (e) { rej(e); } }))
    .catch(() => null);
  abufs[nat] = p; return p; }

// ---------- the scene ----------
const BAL = 4.0, STEP_H = [1.0, 0.7, 0.45], STEP_X = [0, -2.5, 2.5];
function build(info) {
  const el = document.getElementById('podium'), W = window.innerWidth, H = window.innerHeight;
  let renderer = null; try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch (e) { renderer = null; }
  if (!renderer) return null;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); renderer.setSize(W, H); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.domElement.className = 'podcv'; el.prepend(renderer.domElement);
  const scene = new THREE.Scene(), top = info.top.filter(Boolean);
  scene.background = tex(4, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a1430'); g.addColorStop(0.5, '#28407e'); g.addColorStop(1, '#e48a4a'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  scene.fog = new THREE.Fog('#2c3a66', 45, 110);
  const cam = new THREE.PerspectiveCamera(46, W / H, 0.1, 220);
  const hemi = new THREE.HemisphereLight('#dfe8ff', '#3a2a20', 1.05); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff3dc', 1.5); sun.position.set(6, 16, 12); scene.add(sun); scene.environment = carEnv(renderer); /* s24a */
  const spot = new THREE.PointLight('#ffffff', 40, 16); spot.position.set(0, BAL + 5.5, 3.5); scene.add(spot);
  // pit lane + pit building under the balcony
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 80), lam('#3a3b40')); ground.rotation.x = -Math.PI / 2; ground.position.z = 10; scene.add(ground);
  [5.2, 12.6].forEach(z => { const l = new THREE.Mesh(new THREE.PlaneGeometry(60, 0.18), new THREE.MeshBasicMaterial({ color: '#ffffff' })); l.rotation.x = -Math.PI / 2; l.position.set(0, 0.01, z); scene.add(l); });
  const build = new THREE.Mesh(new THREE.BoxGeometry(34, BAL, 3), new THREE.MeshLambertMaterial({ map: tex(1024, 128, (c, w, h) => { c.fillStyle = '#20222a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 10; i++) { c.fillStyle = '#0d0e12'; c.fillRect(i * w / 10 + 12, 26, w / 10 - 24, h - 26); c.fillStyle = '#e10600'; c.fillRect(i * w / 10 + 12, 18, w / 10 - 24, 6); } }) }));
  build.position.set(0, BAL / 2, -2.6); scene.add(build);
  // the balcony: slab, fascia banner, glass rail
  const slab = new THREE.Mesh(new THREE.BoxGeometry(16, 0.35, 4.2), lam('#2b2d35')); slab.position.set(0, BAL - 0.175, -0.4); scene.add(slab);
  const fascia = new THREE.Mesh(new THREE.PlaneGeometry(16, 0.9), new THREE.MeshBasicMaterial({ map: tex(1024, 64, (c, w, h) => { c.fillStyle = '#e10600'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; c.fillRect(0, h - 8, w, 8); c.fillStyle = '#fff'; c.font = 'italic 900 34px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('F1 DRIVE  ·  ' + String(info.title || 'GRAND PRIX').toUpperCase() + '  ·  F1 DRIVE', w / 2, h / 2 - 3, w - 30); }) }));
  fascia.position.set(0, BAL - 0.45, 1.72); scene.add(fascia);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(16, 1.0), new THREE.MeshPhongMaterial({ color: '#9fc4e0', transparent: true, opacity: 0.22, shininess: 100, depthWrite: false })); glass.position.set(0, BAL + 0.5, 1.68); scene.add(glass);
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 16, 8).rotateZ(Math.PI / 2), lam('#c9ccd4')); rail.position.set(0, BAL + 1.0, 1.68); scene.add(rail);
  // backdrop: big board with the race name, sponsor strip, roof canopy with light bars, grandstand behind
  const back = new THREE.Mesh(new THREE.PlaneGeometry(16, 5.6), new THREE.MeshLambertMaterial({ map: tex(1024, 360, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#15172a'); gr.addColorStop(1, '#0b0c14'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,.05)'; for (let i = -h; i < w; i += 22) { c.beginPath(); c.moveTo(i, h); c.lineTo(i + h, 0); c.stroke(); }
    c.fillStyle = '#fff'; c.font = 'italic 900 70px Arial'; c.textAlign = 'center'; c.fillText('F1 DRIVE', w / 2, 92); c.fillStyle = '#e10600'; c.fillRect(w / 2 - 210, 104, 420, 8);
    c.fillStyle = '#ffd400'; c.font = 'bold 40px Arial'; c.fillText(((info.hostNat ? natName(info.hostNat) + ' GRAND PRIX' : String(info.title || 'GRAND PRIX')) + ' 2026').toUpperCase(), w / 2, 160, w - 60); c.fillStyle = '#c9ccd4'; c.font = 'bold 22px Arial'; c.fillText(String(info.title || '').toUpperCase(), w / 2, 196, w - 60);
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#e10600' : '#20222c'; c.fillRect(i * w / 8, h - 60, w / 8, 60); c.fillStyle = '#fff'; c.font = 'bold 20px Arial'; c.fillText(['PIRELLI', 'ROLEX', 'DHL', 'ARAMCO', 'HEINEKEN', 'AWS', 'LENOVO', 'MSC'][i], (i + 0.5) * w / 8, h - 22); } }) }));
  back.position.set(0, BAL + 2.8, -2.45); scene.add(back);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(17, 0.25, 5), lam('#1b1c22')); roof.position.set(0, BAL + 5.9, -0.2); scene.add(roof);
  for (let i = 0; i < 6; i++) { const lb = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.06, 0.2), new THREE.MeshBasicMaterial({ color: '#fffbe8' })); lb.position.set(-6.5 + i * 2.6, BAL + 5.76, 0.8); scene.add(lb); }
  [-8.2, 8.2].forEach(x => { const col = new THREE.Mesh(new THREE.BoxGeometry(0.3, 6, 0.3), lam('#2a2c34')); col.position.set(x, BAL + 3, 1.5); scene.add(col); });
  const stand = new THREE.Mesh(new THREE.PlaneGeometry(80, 18), new THREE.MeshLambertMaterial({ map: tex(512, 128, (c, w, h) => { c.fillStyle = '#23263a'; c.fillRect(0, 0, w, h); const cols = ['#e10600', '#ffd400', '#ffffff', '#1e5bd8', '#ff8000', '#00d2be', '#c0c0c0'];
    for (let y = 6; y < h; y += 7) for (let x = (y / 7 % 2) * 3; x < w; x += 6) { c.fillStyle = cols[(x * 7 + y * 13) % cols.length]; c.globalAlpha = 0.55; c.fillRect(x, y, 3, 4); } }) }));
  stand.position.set(0, 9, -14); scene.add(stand);
  // podium steps on the balcony: white blocks, red tops, place numbers + driver flags on the fronts
  for (let k = 0; k < 3; k++) {
    const h = STEP_H[k], x = STEP_X[k], b = new THREE.Mesh(new THREE.BoxGeometry(2.3, h, 2.0), new THREE.MeshPhongMaterial({ color: '#f4f4f6', shininess: 30 })); b.position.set(x, BAL + h / 2, -0.6); scene.add(b);
    const t = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.06, 2.04), lam(['#e10600', '#1e1e24', '#1e1e24'][k])); t.position.set(x, BAL + h + 0.03, -0.6); scene.add(t);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(2.3, Math.min(0.62, h * 0.8)), new THREE.MeshBasicMaterial({ map: tex(256, 64, (c, w, hh) => { c.fillStyle = '#f4f4f6'; c.fillRect(0, 0, w, hh); c.fillStyle = ['#d4af37', '#b9bcc6', '#cd7f32'][k]; c.beginPath(); c.arc(60, hh / 2, 27, 0, 7); c.fill(); c.fillStyle = '#111'; c.font = '900 38px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(k + 1), 60, hh / 2 + 2);
      c.fillStyle = '#111'; c.font = 'italic 900 20px Arial'; c.fillText(['WINNER', 'SECOND', 'THIRD'][k], 165, hh / 2 + 1); }) }));
    f.position.set(x, BAL + h / 2, 0.41); scene.add(f);
  }
  // flags: anthem poles behind the podium, the host country's flags on the columns
  const poles = [], waves = [];
  top.forEach((d, k) => { const x = [0, -2.5, 2.5][k], ph = k === 0 ? 3.7 : 3.2;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, ph, 6), lam('#d6d8de')); pole.position.set(x, BAL + 1.8 + ph / 2, -2.3); scene.add(pole);
    const ft = FLAG(d.nat, 192, 128); if (!ft) return; const geo = new THREE.PlaneGeometry(1.2, 0.8, 10, 1), fl = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: ft, side: THREE.DoubleSide }));
    fl.position.set(x + 0.62, BAL + 2.6, -2.28); scene.add(fl); poles.push({ fl, y0: BAL + 2.0, y1: BAL + 1.8 + ph - 0.45, k }); waves.push({ geo, base: geo.attributes.position.array.slice(), k }); });
  if (info.hostNat) [-8.2, 8.2].forEach((x, i) => { const ft = FLAG(info.hostNat, 192, 128); if (!ft) return; const geo = new THREE.PlaneGeometry(1.5, 1.0, 10, 1), m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: ft, side: THREE.DoubleSide })); m.position.set(x + (i ? -0.8 : 0.8), BAL + 4.6, 1.52); scene.add(m); waves.push({ geo, base: geo.attributes.position.array.slice(), k: i + 3 }); });
  // drivers + their trophies + bottles
  const style = info.trackId || '', short = String(info.title || '').replace(/ grand prix/i, ' GP').toUpperCase();
  const figs = [], trophies = [], bottles = [], anchors = [];
  info.top.forEach((d, k) => { if (!d) return;
    const f = driverFigure(d); f.position.set(STEP_X[k], BAL + STEP_H[k] + 0.06, -0.5); f.rotation.y = [0, 0.18, -0.18][k]; scene.add(f); figs[k] = f;
    const tr = makeTrophy(style, k, short.slice(0, 14)); tr.visible = false; scene.add(tr); trophies[k] = tr; // held upright: it follows the hand, it does not turn with the arm
    const b = bottle(); b.visible = false; scene.add(b); bottles[k] = b;
    anchors[k] = new THREE.Vector3();
  });
  // the winning constructor's representative, beside the podium, with the constructors' trophy
  let rep = null, repT = null;
  if (top[0]) { const tm0 = top[0].team; rep = driverFigure({ team: tm0, name: tm0.name, nat: TEAM_NAT[tm0.id] || '', skin: '#e0b48c', hair: '#5a4632' }, { rep: true }); rep.position.set(4.55, BAL + 0.02, -0.15); rep.rotation.y = -0.4; scene.add(rep);
    repT = makeTrophy(info.trackId || '', 'c'); repT.visible = false; scene.add(repT); }
  // their cars in parc fermé below, each with the driver's helmet still on the seat
  top.forEach((d, k) => { try {
    const car = makeDetailedCar(d.team, d.code, d.dIdx || 0, 1, Object.assign({ wheels: true, hq: true }, d.isMe ? { num: d.num, helmet: d.helmet, name: d.name } : {}));
    car.position.set([0, -6.4, 6.4][k], 0, 2.9); car.rotation.y = [0, 0.12, -0.12][k]; car.scale.setScalar(0.98); scene.add(car);
  } catch (e) { /* the car is decoration */ } });
  // team crews below the balcony (instanced): each podium team's crew in their kit, plus others
  const CN = 66, crewTeams = []; top.forEach(d => { for (let i = 0; i < 16; i++) crewTeams.push(d.team); }); const others = (window.F1D && window.F1D.TEAMS) || []; while (crewTeams.length < CN) crewTeams.push(others[crewTeams.length % Math.max(1, others.length)] || top[0].team);
  const bodyG = new THREE.BoxGeometry(0.5, 1.2, 0.32).translate(0, 0.6 + 0.0, 0), cBody = new THREE.InstancedMesh(bodyG, lam('#ffffff'), CN), cHead = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 8, 6), lam('#ffffff'), CN);
  const cArm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.11, 0.11).translate(0, 0, 0), lam('#ffffff'), CN * 2);
  const crew = []; const C = new THREE.Color();
  for (let i = 0; i < CN; i++) { const tmm = crewTeams[i], row = i % 4, x = -9 + ((i * 7.3) % 18) + (row % 2) * 0.4, z = 7.0 + row * 1.1 + ((i * 3.7) % 0.6); crew.push({ x, z, ph: (i * 1.7) % 6.28, sp: 4 + (i % 5) * 0.6, s: 0.92 + (i % 4) * 0.04 });
    const kk = kit(tmm); cBody.setColorAt(i, C.set(kk[0])); cHead.setColorAt(i, C.set(i % 3 ? ['#d9a679', '#c58c5c', '#8d5a3a', '#e8c3a0'][i % 4] : kk[1])); cArm.setColorAt(i * 2, C.set(kk[0])); cArm.setColorAt(i * 2 + 1, C.set(kk[0])); }
  [cBody, cHead, cArm].forEach(m => { m.instanceColor.needsUpdate = true; m.frustumCulled = false; scene.add(m); });
  const barrier = new THREE.Mesh(new THREE.BoxGeometry(22, 1.0, 0.12), new THREE.MeshLambertMaterial({ map: tex(512, 32, (c, w, h) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#e10600' : '#f2f2f2'; c.fillRect(i * w / 16, 0, w / 16, h); } }) })); barrier.position.set(0, 0.5, 6.3); scene.add(barrier);
  // particles: champagne, confetti, fireworks
  const dot = tex(32, 32, c => { const g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); });
  const SPN = 900, spPos = new Float32Array(SPN * 3), spVel = new Float32Array(SPN * 3), spLife = new Float32Array(SPN); for (let i = 0; i < SPN; i++) spPos[i * 3 + 1] = -50;
  const spGeo = new THREE.BufferGeometry(); spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  const spray = new THREE.Points(spGeo, new THREE.PointsMaterial({ size: 0.2, map: dot, color: '#fff6d6', transparent: true, depthWrite: false, opacity: 0.95 })); spray.frustumCulled = false; scene.add(spray); let spI = 0;
  // droplets: small, bright, longer-lived, falling on the drivers, the rep and the crews
  const DRN = 1400, drPos = new Float32Array(DRN * 3), drVel = new Float32Array(DRN * 3), drLife = new Float32Array(DRN); for (let i = 0; i < DRN; i++) drPos[i * 3 + 1] = -50;
  const drGeo = new THREE.BufferGeometry(); drGeo.setAttribute('position', new THREE.BufferAttribute(drPos, 3));
  const drops = new THREE.Points(drGeo, new THREE.PointsMaterial({ size: 0.065, map: dot, color: '#f3fbff', transparent: true, depthWrite: false, opacity: 0.9 })); drops.frustumCulled = false; scene.add(drops); let drI = 0;
  const CFN = 320, conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.1, 0.06), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CFN), cf = [];
  const ccol = ['#e10600', '#ffd400', '#ffffff', '#00d2be', '#ff8000', '#1e5bd8', ...top.map(d => d.team.c1)];
  for (let i = 0; i < CFN; i++) { cf.push({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, r: Math.random() * 6, s: 2 + Math.random() * 5, w: Math.random() * 6, on: false }); conf.setColorAt(i, C.set(ccol[i % ccol.length])); }
  conf.instanceColor.needsUpdate = true; conf.frustumCulled = false; scene.add(conf); let cfI = 0;
  const cannon = (x, z, n, up) => { for (let k = 0; k < n; k++) { const c = cf[cfI++ % CFN], a = Math.random() * 6.283, s = 2 + Math.random() * 3; c.on = true; c.x = x; c.y = BAL + 0.2; c.z = z; c.vx = Math.cos(a) * s * 0.5 + (x > 0 ? -1 : 1) * 0.6; c.vy = up + Math.random() * 3; c.vz = Math.sin(a) * s * 0.4 + 1.2; } };
  const FN = info.youWin ? 1300 : 0, fwPos = new Float32Array(FN * 3), fwVel = new Float32Array(FN * 3), fwCol = new Float32Array(FN * 3), fwLife = new Float32Array(FN); let fw = null, fwGeo = null, fwI = 0, fwNext = 0;
  if (FN) { fwGeo = new THREE.BufferGeometry(); fwGeo.setAttribute('position', new THREE.BufferAttribute(fwPos, 3)); fwGeo.setAttribute('color', new THREE.BufferAttribute(fwCol, 3)); for (let i = 0; i < FN; i++) fwPos[i * 3 + 1] = -50;
    fw = new THREE.Points(fwGeo, new THREE.PointsMaterial({ size: 0.4, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); fw.frustumCulled = false; scene.add(fw); }
  const burst = () => { const cx = (Math.random() - 0.5) * 26, cy = 13 + Math.random() * 6, cz = -10 - Math.random() * 6; C.setHSL(Math.random(), 1, 0.6);
    for (let n = 0; n < 140; n++) { const i = fwI++ % FN, a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), s = 4 + Math.random() * 2.5; fwPos[i * 3] = cx; fwPos[i * 3 + 1] = cy; fwPos[i * 3 + 2] = cz;
      fwVel[i * 3] = Math.sin(b) * Math.cos(a) * s; fwVel[i * 3 + 1] = Math.cos(b) * s; fwVel[i * 3 + 2] = Math.sin(b) * Math.sin(a) * s; fwLife[i] = 1.6 + Math.random() * 0.6; fwCol[i * 3] = C.r; fwCol[i * 3 + 1] = C.g; fwCol[i * 3 + 2] = C.b; } };
  // HTML: labels above the drivers, the anthem caption, a progress bar
  const labs = info.top.map((d, k) => { if (!d) return null; const l = document.createElement('div'); l.className = 'plab p' + (k + 1) + (d.isMe ? ' me' : ''); l.innerHTML = `<b>${k + 1}</b><span><i style="background:${d.team.c1}"></i>${d.nat && window.F1Flags ? window.F1Flags.img(d.nat) + ' ' : ''}${esc(d.name)}</span><small>${esc(d.team.name)}${d.gap ? ' · ' + esc(d.gap) : ''}</small>`; l.style.opacity = '0'; el.appendChild(l); return l; });
  const capEl = document.createElement('div'); capEl.className = 'panthem'; const w0 = top[0]; capEl.innerHTML = `🎶 <b>${w0 && w0.nat && window.F1Flags ? window.F1Flags.img(w0.nat) + ' ' : ''}${esc(w0 && w0.nat ? natName(w0.nat) : 'Winner')}</b><small>National anthem · ${esc(w0 ? w0.name : '')}</small>`; el.appendChild(capEl);
  const tN = w0 ? TEAM_NAT[w0.team.id] || '' : '', cap2 = `🎶 <b>${tN && window.F1Flags ? window.F1Flags.img(tN) + ' ' : ''}${esc(w0 ? w0.team.name : '')}</b><small>Winning constructor${tN ? ' · ' + esc(natName(tN)) : ''}</small>`;
  // s23g: the anthem player. Scene time holds in the 6-10 s anthem window while the real recordings play (winner 6.0-8.2, constructor 8.2-10.0;
  // one anthem = the whole window). A country with no recording, a failed load, anthems switched off or sound muted: the old short chorale, normal timing.
  const wN = w0 && w0.nat ? String(w0.nat).toUpperCase() : '', A = { st: 'idle', parts: [], i: 0, ae: 0, wait: 0, src: null, g: null, t0: 0, a: null, one: false };
  { const tn = String(tN || '').toUpperCase(); A.one = !!(wN && tn && wN === tn && ANTH[wN]);
    A.parts = A.one ? [{ nat: wN, s0: 6.0, s1: 10.0, half: 0, con: false }] : [{ nat: wN, s0: 6.0, s1: 8.2, half: 0, con: false }, { nat: tn, s0: 8.2, s1: 10.0, half: 1, con: true }];
    if (anthOn() && !muted()) { A.a = actx(); if (A.a) A.parts.forEach(q => { if (ANTH[q.nat]) { q.p = loadAnth(q.nat, A.a); q.p.then(b => { q.buf = b; q.done = 1; }); } }); } }
  const cap1one = A.one ? `🎶 <b>${window.F1Flags ? window.F1Flags.img(wN) + ' ' : ''}${esc(natName(wN))}</b><small>National anthem · ${esc(w0.name)} · ${esc(w0.team.name)}</small>` : '';
  const anthBtn = document.createElement('button'); anthBtn.className = 'panth'; anthBtn.id = 'podAnthSkip'; anthBtn.innerHTML = 'SKIP ANTHEM ⏭'; anthBtn.style.display = 'none'; el.appendChild(anthBtn);
  const aStop = () => { try { if (A.g && A.a) { A.g.gain.cancelScheduledValues(A.a.currentTime); A.g.gain.setTargetAtTime(0, A.a.currentTime, 0.08); } if (A.src) A.src.stop(A.a ? A.a.currentTime + 0.4 : 0); } catch (e) {} A.src = null; A.g = null; };
  const aNext = () => { aStop(); A.i++; A.ae = 0; A.wait = 0; if (A.i >= A.parts.length) A.st = 'done'; };
  const aPlay = q => { try { const a = A.a, s = a.createBufferSource(), g = a.createGain(), now = a.currentTime + 0.05; s.buffer = q.buf; g.gain.value = 0.85; s.connect(g); g.connect(a.destination);
      const cut = q.con ? ANTH[q.nat].sh : ANTH[q.nat].w; q.dur = cut ? Math.min(q.buf.duration, cut + 1.5) : q.buf.duration;
      if (q.dur < q.buf.duration) { g.gain.setValueAtTime(0.85, now + q.dur - 1.5); g.gain.linearRampToValueAtTime(0.0001, now + q.dur); }
      s.start(now); s.stop(now + q.dur + 0.05); A.src = s; A.g = g; A.t0 = now; nodes.push(s, g); q.mode = 'real'; } catch (e) { q.mode = 'synth'; } };
  A.skip = () => { if (A.st !== 'play') return; aStop(); A.st = 'done'; if (t < 10.0) t = 10.0; };
  anthBtn.addEventListener('click', e => { e.stopPropagation(); A.skip(); });
  // returns the scene time to use this frame (null = advance normally)
  const aTick = dt => {
    if (A.st !== 'play') return null;
    if (muted() || !anthOn()) { A.skip(); return null; }
    const q = A.parts[A.i];
    if (!q.mode) {
      if (!A.a || !ANTH[q.nat]) q.mode = 'synth';
      else if (q.done) { if (q.buf) aPlay(q); else q.mode = 'synth'; }
      else { const now = performance.now(); if (!A.wait) A.wait = now; if (now - A.wait > 2500) q.mode = 'synth'; else return q.s0; } // still loading: hold the scene up to 2.5 s (real time)
      if (q.mode === 'synth') { anthem(q.half ? 0 : 0.05, q.half); if (A.one) anthem(2.25, 1); }
    }
    if (q.mode === 'synth') { const nt = Math.max(t, q.s0) + dt; if (nt >= q.s1) { aNext(); return q.s1; } return nt; }
    A.ae += dt; const el = Math.max(A.ae, A.a.currentTime - A.t0);
    if (el >= q.dur) { aNext(); return q.s1; }
    return q.s0 + (q.s1 - q.s0) * Math.max(0, el / q.dur);
  };
  const bar = document.createElement('div'); bar.className = 'pbar'; bar.innerHTML = '<i></i>'; el.appendChild(bar); const barI = bar.firstChild;
  // camera path: keyframes (time, position, look-at), Catmull-Rom between them
  const K = [[0, [-10.5, 1.5, 5.3], [-3, 0.6, 2.9]], [2.6, [4.5, 1.4, 5.6], [7.0, 0.6, 2.9]], [4.4, [0, 3.4, 12.5], [0, BAL + 1.8, 0]], [6.2, [0, BAL + 1.5, 9.5], [0, BAL + 2.2, -0.5]],
    [10.0, [0.3, BAL + 2.0, 6.5], [0, BAL + 2.6, -0.5]], [11.8, [1.0, BAL + 2.7, 4.4], [0, BAL + 2.9, -0.5]], [13.1, [5.9, BAL + 2.0, 3.4], [4.55, BAL + 1.6, -0.2]],
    [14.6, [-4.5, BAL + 1.0, 8.0], [0, BAL + 2.0, -0.5]], [17.2, [4.8, BAL + 2.4, 8.4], [0, BAL + 2.0, -0.5]], [DUR, [0, BAL + 3.2, 11.5], [0, BAL + 1.9, -0.8]]];
  const V3 = a => new THREE.Vector3(a[0], a[1], a[2]); const Pc = new THREE.CatmullRomCurve3(K.map(k => V3(k[1]))), Lc = new THREE.CatmullRomCurve3(K.map(k => V3(k[2])));
  const camAt = t => { t = Math.max(0, Math.min(DUR, t)); let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const u = (t - K[i][0]) / (K[i + 1][0] - K[i][0]), e = u * u * (3 - 2 * u) * 0.35 + u * 0.65, s = (i + e) / (K.length - 1);
    cam.position.copy(Pc.getPoint(s)); cam.lookAt(Lc.getPoint(s)); };
  let t = 0, rt = 0, last = performance.now(), cue = {}; const v3 = new THREE.Vector3(), dir = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const once = (k, at, f) => { if (!cue[k] && t >= at) { cue[k] = 1; f(); } };
  const step = (dt) => {
    rt += dt; { const at = aTick(dt); if (at != null) t = Math.max(t, at); else t += dt; } camAt(t); anthBtn.style.display = A.st === 'play' && t > 6.3 ? '' : 'none';
    // labels after the crane up; anthem caption 6-10 s
    labs.forEach(l => { if (l) l.style.opacity = String(ss(4.6, 5.4, t) * (1 - ss(10.0, 10.4, t)) + ss(16.6, 17.2, t)); });
    once('mini', 3.6, () => { const h = el.querySelector('.ptitle'); if (h) h.classList.add('mini'); }); capEl.style.opacity = String(ss(6.1, 6.6, t) * (1 - ss(9.9, 10.3, t))); once('cap2', 8.2, () => { capEl.innerHTML = A.st !== 'idle' && A.one ? cap1one : cap2; }); barI.style.width = (Math.min(1, t / DUR) * 100).toFixed(1) + '%';
    once('anth', 6.0, () => { if (A.a && anthOn() && !muted() && A.parts.some(q => ANTH[q.nat])) { A.st = 'play'; if (A.one) capEl.innerHTML = cap1one; } else { A.st = 'legacy'; anthem(0.05, 0); } }); if (A.st === 'legacy') once('anth2', 8.25, () => anthem(0.0, 1)); once('crowd1', 10.4, () => noise(0, 3, 900, 0.6, 0.35)); once('cork', 14.0, () => { noise(0, 0.12, 2500, 1.5, 0.8); noise(0.15, 0.12, 2200, 1.5, 0.7); noise(0.3, 0.12, 2700, 1.5, 0.7); noise(0.3, 4, 1200, 0.5, 0.25); });
    once('conf1', 11.7, () => { cannon(-7.6, 1.4, 90, 6); cannon(7.6, 1.4, 90, 6); }); once('conf2', 15.6, () => { cannon(-7.6, 1.4, 70, 7); cannon(7.6, 1.4, 70, 7); }); once('conf3', 18.2, () => { cannon(-7.6, 1.4, 60, 7); cannon(7.6, 1.4, 60, 7); });
    // flags up during the anthem
    poles.forEach(P => { const u = ss(6.2, 9.8, t); P.fl.position.y = P.y0 + (P.y1 - P.y0) * u; });
    waves.forEach(P => { const a = P.geo.attributes.position.array, b = P.base, wd = 1.2; for (let i = 0; i < a.length; i += 3) { const s = (b[i] + wd / 2) / wd; a[i + 2] = b[i + 2] + Math.sin(rt * 4 - s * 5 + P.k) * 0.05 * s; } P.geo.attributes.position.needsUpdate = true; });
    // drivers: wave (3-6 s), still with hand on chest for the anthem (6-10 s), trophy lift in turn P3 → P2 → P1 (10-13 s), champagne (13-18 s)
    figs.forEach((f, k) => { if (!f) return; const u = f.userData, L = u.L, Rr = u.R, ph = t * 3 + k;
      const lift = ss([11.4, 10.8, 10.2][k], [11.4, 10.8, 10.2][k] + 0.55, t), show = t >= [11.0, 10.5, 10.0][k], spray = ss(13.9, 14.3, t), wave = ss(3.0, 3.4, t) * (1 - ss(5.8, 6.2, t)), chest = ss(6.0, 6.4, t) * (1 - ss(9.9, 10.2, t));
      trophies[k].visible = show; bottles[k].visible = t >= 13.5;
      // left arm: down → trophy held in front → lifted high (pumping) → trophy at the side while spraying
      const hold = show ? 1 : 0, pump = lift * (1 - spray) * Math.sin(t * 5 + k) * 0.12;
      L.S.rotation.z = -0.12 * (1 - hold) - (0.15 + lift * 2.65) * hold * (1 - spray) - spray * 0.35; L.S.rotation.x = -0.9 * hold * (1 - lift) * (1 - spray) - spray * 0.5;
      L.E.rotation.x = -1.2 * hold * (1 - lift) * (1 - spray) - spray * 0.9 + pump; L.E.rotation.z = -0.1 * lift * (1 - spray);
      // right arm: wave, hand on chest, then the bottle: shake, then spray at the others
      const sh = t > 13.5 && t < 13.9 ? Math.sin(t * 40) * 0.35 : 0, sw = Math.sin(t * 2.2 + k * 1.3);
      Rr.S.rotation.z = 0.12 + wave * (2.6 + Math.sin(ph * 2) * 0.25) + chest * 0.25 + (t >= 13.5 ? 0.9 + spray * (0.6 + sw * 0.25) : 0) * (1 - wave);
      Rr.S.rotation.x = -chest * 1.0 - (t >= 13.5 ? 0.9 + sh : 0); Rr.E.rotation.x = -chest * 1.9 - (t >= 13.5 ? 0.5 : 0) - wave * 0.4;
      f.position.y = BAL + STEP_H[k] + 0.06 + (t > 10 && t < 12.6 ? Math.max(0, Math.sin(t * 6 + k)) * 0.1 * lift : 0) + (t > 14 ? Math.max(0, Math.sin(t * 5 + k * 2)) * 0.06 : 0);
      f.updateWorldMatrix(true, true);
      if (show) { L.H.getWorldPosition(v3); trophies[k].position.set(v3.x, v3.y - 0.07 - (1 - lift) * 0.05, v3.z + 0.05); trophies[k].rotation.set(0, f.rotation.y, (1 - spray) * lift * Math.sin(t * 5 + k) * 0.08); }
      // champagne: shake (13.5-14.0), pop (14.0), spray each other / the crowd / the team rep (14.0-17.4), then a swig (17.5-18.5)
      const swig = ss(17.4, 17.8, t) * (1 - ss(18.6, 19.0, t));
      if (swig > 0) { Rr.S.rotation.x = -0.9 - swig * 1.5; Rr.S.rotation.z = 0.12 + 0.9 * (1 - swig) + swig * 0.35; Rr.E.rotation.x = -0.5 - swig * 1.7; }
      if (bottles[k].visible) { Rr.H.getWorldPosition(v3); bottles[k].position.copy(v3);
        const fx = f.position.x, tgt = (x, y, z) => dir.set(x - fx, y - (BAL + 2.0), z).normalize();
        const ph2 = t < 15.2 ? 0 : t < 16.2 ? 1 : 2;
        if (k === 0) { if (ph2 === 0) tgt(Math.sin(t * 2.4) * 2.6, BAL + 1.6, 0.2); else if (ph2 === 1) tgt(Math.sin(t * 1.3) * 3, 0.8, 8); else tgt(4.55, BAL + 1.7, -0.1); }
        else if (k === 1) { if (ph2 === 1) tgt(-1.5 + Math.sin(t * 1.5), 0.8, 8); else tgt(0, BAL + STEP_H[0] + 1.7, 0); }
        else { if (ph2 === 1) tgt(4.55, BAL + 1.7, -0.1); else if (ph2 === 2) tgt(2 + Math.sin(t * 1.5), 0.8, 8); else tgt(0, BAL + STEP_H[0] + 1.7, 0); }
        if (t < 14.0) dir.set(0.05, 1, 0.12).normalize(); // shaking, neck up
        if (swig > 0.2) { v3.set(0, 1.84, 0.12); f.localToWorld(v3); dir.subVectors(v3, bottles[k].position).normalize(); dir.y = -Math.abs(dir.y) - 0.6; dir.normalize(); } // neck to the mouth, tipped up
        if (sh) dir.x += sh * 0.3; bottles[k].quaternion.setFromUnitVectors(UP, dir.clone().normalize());
        // the pop: the cork flies off
        const ck = bottles[k].userData.cork; if (t >= 14.0 + k * 0.08 && !ck.userData.flying && !ck.userData.gone) { ck.userData.flying = true; ck.updateWorldMatrix(true, false); const p = new THREE.Vector3(); ck.getWorldPosition(p); bottles[k].remove(ck); scene.add(ck); ck.position.copy(p); ck.userData.v = dir.clone().multiplyScalar(9).add(new THREE.Vector3(0, 3, 0)); }
        if (ck.userData.flying) { ck.userData.v.y -= 9.8 * dt; ck.position.addScaledVector(ck.userData.v, dt); ck.rotation.x += dt * 20; if (ck.position.y < 0) { ck.userData.flying = false; ck.userData.gone = true; ck.visible = false; } }
        if (t < 14.0) { ck.userData.flying = false; ck.userData.gone = false; if (ck.parent !== bottles[k]) { scene.remove(ck); bottles[k].add(ck); ck.position.set(0, 0, 0); ck.rotation.set(0, 0, 0); } ck.visible = true; }
      }
      const spraying = t >= 14.0 + k * 0.08 && t < 17.4 && swig === 0;
      if (spraying && t < DUR - 0.6) { v3.set(0, 0.3, 0).applyQuaternion(bottles[k].quaternion).add(bottles[k].position);
        const burst = t < 14.4 ? 3 : 1;
        for (let n = 0; n < 6 * burst; n++) { const i = spI++ % SPN, s = 5.5 + Math.random() * 3; spPos[i * 3] = v3.x; spPos[i * 3 + 1] = v3.y; spPos[i * 3 + 2] = v3.z; spVel[i * 3] = dir.x * s + (Math.random() - 0.5) * 1.2; spVel[i * 3 + 1] = dir.y * s + (Math.random() - 0.3) * 1.2; spVel[i * 3 + 2] = dir.z * s + (Math.random() - 0.5) * 1.2; spLife[i] = 0.55 + Math.random() * 0.3; }
        for (let n = 0; n < 10 * burst; n++) { const i = drI++ % DRN, s = 6 + Math.random() * 5; drPos[i * 3] = v3.x; drPos[i * 3 + 1] = v3.y; drPos[i * 3 + 2] = v3.z; drVel[i * 3] = dir.x * s + (Math.random() - 0.5) * 2.2; drVel[i * 3 + 1] = dir.y * s + (Math.random() - 0.2) * 2.2; drVel[i * 3 + 2] = dir.z * s + (Math.random() - 0.5) * 2.2; drLife[i] = 1.6; } }
      // wet suits: darker and glossier as the champagne lands
      { const w = ss(14.3, 16.8, t) * (k === 0 ? 1 : 0.85); u.wet.forEach(m => { m.color.setScalar(1 - w * 0.22); m.specular.setScalar(0.1 + w * 0.5); m.shininess = 8 + w * 70; }); }
      if (labs[k]) { v3.set(0, 2.25, 0); f.localToWorld(v3); anchors[k].copy(v3); } });
    if (rep) { const u = rep.userData, show = t >= 12.3, lift = ss(12.7, 13.2, t), wave = ss(16.0, 16.4, t);
      { const w = ss(16.2, 17.6, t); u.wet.forEach(m => { m.color.setScalar(1 - w * 0.2); m.specular.setScalar(0.1 + w * 0.45); m.shininess = 8 + w * 60; }); }
      repT.visible = show; u.L.S.rotation.z = show ? -(0.15 + lift * 2.6) : -0.1; u.L.S.rotation.x = show ? -0.9 * (1 - lift) : 0; u.L.E.rotation.x = show ? -1.2 * (1 - lift) + lift * Math.sin(t * 5) * 0.1 : -0.1;
      u.R.S.rotation.z = 0.1 + wave * 2.3 * (0.9 + Math.sin(t * 6) * 0.1); u.R.E.rotation.x = -wave * 0.4; rep.updateWorldMatrix(true, true);
      if (show) { u.L.H.getWorldPosition(v3); repT.position.set(v3.x, v3.y - 0.07 - (1 - lift) * 0.05, v3.z + 0.05); repT.rotation.set(0, rep.rotation.y, lift * Math.sin(t * 5) * 0.06); } }
    for (let i = 0; i < SPN; i++) { if (spLife[i] <= 0) continue; spLife[i] -= dt; spVel[i * 3 + 1] -= 9 * dt; spPos[i * 3] += spVel[i * 3] * dt; spPos[i * 3 + 1] += spVel[i * 3 + 1] * dt; spPos[i * 3 + 2] += spVel[i * 3 + 2] * dt; if (spLife[i] <= 0 || spPos[i * 3 + 1] < 0) { spLife[i] = 0; spPos[i * 3 + 1] = -50; } }
    spGeo.attributes.position.needsUpdate = true;
    for (let i = 0; i < DRN; i++) { if (drLife[i] <= 0) continue; drLife[i] -= dt; drVel[i * 3 + 1] -= 9.8 * dt; drPos[i * 3] += drVel[i * 3] * dt; drPos[i * 3 + 1] += drVel[i * 3 + 1] * dt; drPos[i * 3 + 2] += drVel[i * 3 + 2] * dt; if (drLife[i] <= 0 || drPos[i * 3 + 1] < 0) { drLife[i] = 0; drPos[i * 3 + 1] = -50; } }
    drGeo.attributes.position.needsUpdate = true;
    const M4 = new THREE.Object3D();
    for (let i = 0; i < CFN; i++) { const c = cf[i]; if (c.on) { c.vy -= 3.2 * dt; c.vx *= 0.985; c.vz *= 0.985; if (c.vy < -1.1) c.vy = -1.1; c.x += (c.vx + Math.sin(t * 2 + c.w) * 0.4) * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.r += c.s * dt; if (c.y < 0) c.on = false; }
      M4.position.set(c.on ? c.x : 0, c.on ? c.y : -50, c.z); M4.rotation.set(c.r, c.r * 0.7, c.w); M4.updateMatrix(); conf.setMatrixAt(i, M4.matrix); }
    conf.instanceMatrix.needsUpdate = true;
    // crews: bouncing, arms up from the trophies on
    const cheer = ss(10.0, 10.6, t), still = ss(6.0, 6.3, t) * (1 - ss(10.0, 10.3, t));
    for (let i = 0; i < CN; i++) { const c = crew[i], j = (1 - still) * Math.max(0, Math.sin(t * c.sp + c.ph)) * (0.08 + cheer * 0.22);
      M4.rotation.set(0, Math.atan2(-c.x, 12 - c.z) * 0.3, 0); M4.scale.set(c.s, c.s, c.s); M4.position.set(c.x, j, c.z); M4.updateMatrix(); cBody.setMatrixAt(i, M4.matrix);
      M4.position.set(c.x, 1.36 * c.s + j, c.z); M4.updateMatrix(); cHead.setMatrixAt(i, M4.matrix);
      const up = (1 - still) * (0.2 + cheer * (0.9 + Math.sin(t * c.sp * 0.7 + c.ph) * 0.3));
      for (const s of [-1, 1]) { M4.position.set(c.x + s * 0.3 * c.s, (1.1 + up * 0.35) * c.s + j, c.z); M4.rotation.set(0, 0, s * (0.2 + up * 1.2)); M4.updateMatrix(); cArm.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), M4.matrix); } }
    [cBody, cHead, cArm].forEach(m => { m.instanceMatrix.needsUpdate = true; });
    if (fw && t > 13.4) { fwNext -= dt; if (fwNext <= 0) { burst(); fwNext = 0.45 + Math.random() * 0.6; } }
    if (fw) { for (let i = 0; i < FN; i++) { if (fwLife[i] <= 0) continue; fwLife[i] -= dt; fwVel[i * 3 + 1] -= 3 * dt; for (let a = 0; a < 3; a++) { fwVel[i * 3 + a] *= 0.985; fwPos[i * 3 + a] += fwVel[i * 3 + a] * dt; } if (fwLife[i] <= 0) fwPos[i * 3 + 1] = -50; }
      fwGeo.attributes.position.needsUpdate = true; fwGeo.attributes.color.needsUpdate = true; }
    spot.intensity = 40 * (1 - 0.45 * still) + cheer * 20;
  };
  const place = () => { const w = el.clientWidth, h = el.clientHeight; labs.forEach((l, k) => { if (!l || !anchors[k]) return; v3.copy(anchors[k]); v3.project(cam); const vis = v3.z < 1 && Math.abs(v3.x) < 1.2; l.style.display = vis ? '' : 'none';
    l.style.transform = `translate(${(v3.x * 0.5 + 0.5) * w}px, ${(-v3.y * 0.5 + 0.5) * h - (k === 0 ? 20 : 0)}px) translate(${k === 1 ? -80 : k === 2 ? -20 : -50}%, -100%)`; }); };
  let ended = false;
  const frame = (now) => { raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; step(dt); renderer.render(scene, cam); place(); if (t >= DUR && !ended) { ended = true; R && R.onEnd && R.onEnd(); } };
  const onResize = () => { const w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  window.addEventListener('resize', onResize);
  step(0); renderer.render(scene, cam); place(); raf = requestAnimationFrame(frame);
  return { renderer, scene, onResize, labs, anthSkip: () => A.skip(), get anth() { return { st: A.st, i: A.i, one: A.one, parts: A.parts.map(q => ({ nat: q.nat, mode: q.mode || '', dur: q.dur || 0, con: q.con })) }; }, get t() { return t; }, seek: (s) => { const n = Math.round(Math.max(0, s - t) * 30); for (let i = 0; i < n; i++) step(1 / 30); renderer.render(scene, cam); place(); }, advance: (s) => { for (let i = 0; i < s * 30; i++) step(1 / 30); renderer.render(scene, cam); place(); } };
}

function hide() {
  cancelAnimationFrame(raf); raf = 0;
  nodes.forEach(n => { try { if (n.stop) n.stop(); n.disconnect(); } catch (e) {} }); nodes = []; abufs = {};
  const el = document.getElementById('podium'); if (!el) return;
  if (R) { window.removeEventListener('resize', R.onResize); R.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map && !m.map.userData.keep) m.map.dispose(); m.dispose(); }); });
    R.renderer.dispose(); try { R.renderer.forceContextLoss(); } catch (e) {} R = null; }
  el.classList.remove('on', 'win', 'flat', 'spr'); el.innerHTML = '';
}

// info: { title, trackId, hostNat, top:[{name, nat, team, code, dIdx, isMe, num, helmet, gap}], youPos (1-based or null), youWin, youDnf, youName }
/* s31c (the player Nov 10, 5:03 AM: "I got 2nd place [in a sprint] and by the cool down lap I pressed skip and it didn't show any podium no trophies"):
   the SKIP tap on the cool-down lap ends the lap on pointerup, the ceremony is built in that same moment (the podium module is already loaded after an
   earlier race), and the same tap's click then lands on the full-screen ceremony = "tap anywhere to skip": it was gone before it was ever drawn.
   A tap only skips once the ceremony has been up (built, on screen) for SKIP_GUARD ms (CONTINUE too); the cool-down SKIP button also cancels its own click (game.js cdHold). */
const SKIP_GUARD = 900;
function tapSkip(finish) { const t0 = performance.now(); return () => { if (performance.now() - t0 < SKIP_GUARD) return; finish(); }; }
export function show(info, onDone) {
  hide();
  const el = document.getElementById('podium');
  el.classList.add('on'); el.classList.toggle('win', !!info.youWin);
  let done = false; const finish = () => { if (done) return; done = true; hide(); onDone && onDone(); };
  try { R = build(info); } catch (e) { console.warn('podium 3D failed', e); R = null; try { el.querySelectorAll('canvas').forEach(c => c.remove()); } catch (e2) {} }
  if (!R) { el.classList.add('flat'); el.insertAdjacentHTML('beforeend', '<div class="pflat">' + [1, 0, 2].map(k => { const d = info.top[k]; return d ? `<div class="ps s${k + 1}${d.isMe ? ' me' : ''}"><div class="pn"><i style="background:${d.team.c1}"></i>${d.nat && window.F1Flags ? window.F1Flags.img(d.nat) + ' ' : ''}${esc(d.name)}<small>${esc(d.team.name)}</small></div><div class="ptro">🏆</div><div class="pb">${k + 1}</div></div>` : ''; }).join('') + '</div>'); }
  else R.onEnd = finish;
  const yp = info.youPos;
  const head = yp && yp <= 3 ? `<div class="ptitle you"><span class="pp">P${yp}</span> — ${yp === 1 ? 'YOU WIN!' : 'PODIUM!'}<small>${esc(info.youName || '')} · ${esc(info.title || '')}</small></div>`
                             : `<div class="ptitle">PODIUM<small>${esc(info.title || '')}${yp ? ' · you finished P' + yp : info.youDnf ? (info.youDsq ? ' · you: DSQ' : ' · you: DNF') : ''}</small></div>`;
  el.insertAdjacentHTML('beforeend', head + `<button class="pmute" id="podMute" aria-label="Sound">${muted() ? '🔇' : '🔊'}</button><button class="pmute pant${anthOn() ? '' : ' off'}" id="podAnth" aria-label="Anthems">🎶</button><button class="btn primary pnext" id="podNext">CONTINUE ›</button><div class="ptap">TAP ANYWHERE TO SKIP</div>`);
  if (info.youPos && info.youPos <= 3 && window.Champ && window.Champ.confetti) window.Champ.confetti();
  fanfare(!!info.youWin);
  el.querySelector('#podMute').addEventListener('click', e => { e.stopPropagation(); const m = !muted(); try { localStorage.setItem(LSK, m ? '1' : '0'); } catch (x) {} e.currentTarget.textContent = m ? '🔇' : '🔊'; if (window.Sfx) window.Sfx.setMuted(m); if (m && audio) audio.suspend(); else if (!m && audio) audio.resume(); });
  el.querySelector('#podAnth').addEventListener('click', e => { e.stopPropagation(); const on = !anthOn(); try { localStorage.setItem(LSA, on ? '1' : '0'); } catch (x) {} e.currentTarget.classList.toggle('off', !on); if (!on && R && R.anthSkip) R.anthSkip(); });
  el.onclick = tapSkip(finish);
  return { finish, advance: s => R && R.advance(s), seek: s => R && R.seek(s), get t() { return R ? R.t : 0; }, get anth() { return R ? R.anth : null; } };
}

/* s29a (the player 12:57 AM Nov 1: "after a sprint race there's no podium just the top 3 getting a small trophy no champagne"): the SPRINT ceremony.
   Like the real F1 sprints: no podium, no anthem, no champagne. The top three park behind their 1 / 2 / 3 boards in parc fermé, each driver
   is handed the SPRINT trophy (trophies.js makeSprintTrophy: the belt-buckle plaque, much smaller than a Grand Prix trophy), one slow camera pan, ~7 s, tap to skip.
   Sprint cups are not race trophies: nothing here is stored (trophy hall, counts and stats are untouched). */
const SDUR = 7.2;
const sprintGP = info => info.hostNat ? natName(info.hostNat) + ' Grand Prix' : String(info.title || 'Grand Prix').replace(/\s*·\s*sprint$/i, '');
/* s31d: the design of this sprint's trophy = the Nth sprint of the season (trophies.js sprintNo; info.sprN when the caller knows it) */
const sprN = info => { if (info.sprN >= 1) return info.sprN | 0; try { const W = window.Weekend, w = W && W.w, C = window.Champ, c = w && w.ctx && w.ctx.round && C && C.get ? C.get() : null;
  if (c) return sprintNo(c, w.ctx.round, info.trackId); } catch (e) { } return sprintNo(null, 0, info.trackId); };
function buildSprint(info) {
  const el = document.getElementById('podium'), W = window.innerWidth, H = window.innerHeight;
  let renderer = null; try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch (e) { renderer = null; }
  if (!renderer) return null;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); renderer.setSize(W, H); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.domElement.className = 'podcv'; el.prepend(renderer.domElement);
  const scene = new THREE.Scene(), top = info.top.filter(Boolean);
  scene.background = tex(4, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0d1a38'); g.addColorStop(0.6, '#3a5590'); g.addColorStop(1, '#d99a62'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  scene.fog = new THREE.Fog('#2c3a66', 30, 80);
  const cam = new THREE.PerspectiveCamera(44, W / H, 0.1, 160);
  scene.add(new THREE.HemisphereLight('#e4ecff', '#3a2a20', 1.1)); const sun = new THREE.DirectionalLight('#fff3dc', 1.6); sun.position.set(-6, 14, 12); scene.add(sun); scene.environment = carEnv(renderer);
  /* pit lane: asphalt, the white pit-lane lines, the yellow parc fermé box */
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), lam('#3a3b40')); ground.rotation.x = -Math.PI / 2; ground.position.z = 6; scene.add(ground);
  [7.4, 13].forEach(z => { const l = new THREE.Mesh(new THREE.PlaneGeometry(50, 0.16), new THREE.MeshBasicMaterial({ color: '#ffffff' })); l.rotation.x = -Math.PI / 2; l.position.set(0, 0.01, z); scene.add(l); });
  const box = new THREE.Mesh(new THREE.PlaneGeometry(12.4, 7.6), new THREE.MeshBasicMaterial({ map: tex(512, 320, (c, w, h) => { c.fillStyle = '#3a3b40'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffd400'; c.lineWidth = 10; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = 'rgba(255,212,0,.85)'; c.font = 'bold 26px Arial'; c.textAlign = 'center'; c.fillText('PARC FERMÉ', w / 2, h - 22); }), transparent: false }));
  box.rotation.x = -Math.PI / 2; box.position.set(0, 0.012, 1.6); scene.add(box);
  /* the pit building behind: garages + a SPRINT banner */
  const bld = new THREE.Mesh(new THREE.BoxGeometry(40, 6, 3), new THREE.MeshLambertMaterial({ map: tex(1024, 160, (c, w, h) => { c.fillStyle = '#20222a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) { c.fillStyle = '#0d0e12'; c.fillRect(i * w / 12 + 8, 50, w / 12 - 16, h - 50); c.fillStyle = ['#e10600', '#ffd400', '#00d2be', '#ff8000', '#1e5bd8', '#ffffff'][i % 6]; c.fillRect(i * w / 12 + 8, 40, w / 12 - 16, 6); } }) }));
  bld.position.set(0, 3, -5.2); scene.add(bld);
  const ban = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.6), new THREE.MeshBasicMaterial({ map: tex(1024, 116, (c, w, h) => { c.fillStyle = '#111'; c.fillRect(0, 0, w, h); c.fillStyle = '#e10600'; c.fillRect(0, 0, 300, h); c.fillStyle = '#fff'; c.font = 'italic 900 64px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SPRINT', 150, h / 2 + 3);
    c.font = 'bold 40px Arial'; c.fillStyle = '#ffd400'; c.fillText(String(info.title || '').replace(/\s*·\s*sprint$/i, '').toUpperCase().slice(0, 30), 300 + (w - 300) / 2, h / 2 + 2, w - 330); }) }));
  ban.position.set(0, 4.0, -3.68); scene.add(ban);
  /* the cars, nose to the camera, P1 in the middle */
  const CX = [0, -3.5, 3.5];
  top.forEach((d, k) => { try { const car = makeDetailedCar(d.team, d.code, d.dIdx || 0, 1, Object.assign({ wheels: true, hq: true }, d.isMe ? { num: d.num, helmet: d.helmet, name: d.name } : {}));
    car.position.set(CX[k], 0, -0.2); car.rotation.y = -Math.PI / 2; scene.add(car); } catch (e) { /* the car is decoration */ } });
  /* the 1 / 2 / 3 boards on stands in front of the cars */
  top.forEach((d, k) => { const x = CX[k] + 1.15;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.25, 6), lam('#c9ccd4')); post.position.set(x, 0.62, 3.35); scene.add(post);
    const ft = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.05, 12), lam('#222')); ft.position.set(x, 0.025, 3.35); scene.add(ft);
    const brd = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.62, 0.04), [lam('#eee'), lam('#eee'), lam('#eee'), lam('#eee'), new THREE.MeshBasicMaterial({ map: tex(128, 112, (c, w, h) => { c.fillStyle = '#f4f4f6'; c.fillRect(0, 0, w, h); c.fillStyle = ['#d4af37', '#a8acb6', '#cd7f32'][k]; c.fillRect(0, 0, w, 14); c.fillRect(0, h - 14, w, 14); c.fillStyle = '#111'; c.font = 'italic 900 78px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(k + 1), w / 2, h / 2 + 4); }) }), lam('#ddd')]);
    brd.position.set(x, 1.45, 3.35); scene.add(brd); });
  /* the drivers in front of their cars, each with a small sprint cup */
  const figs = [], cups = [], anchors = [], v3 = new THREE.Vector3(), SN = sprN(info);
  info.top.forEach((d, k) => { if (!d) return; const f = driverFigure(d); f.position.set(CX[k] - 0.2, 0, 3.6); f.rotation.y = [0, 0.16, -0.16][k]; scene.add(f); figs[k] = f;
    const cp = makeSprintTrophy(k + 1, sprintGP(info), { stand: false, n: SN, nat: info.hostNat || '' }); cp.visible = false; scene.add(cp); cups[k] = cp; anchors[k] = new THREE.Vector3(); });
  const labs = info.top.map((d, k) => { if (!d) return null; const l = document.createElement('div'); l.className = 'plab p' + (k + 1) + (d.isMe ? ' me' : ''); l.innerHTML = `<b>${k + 1}</b><span><i style="background:${d.team.c1}"></i>${d.nat && window.F1Flags ? window.F1Flags.img(d.nat) + ' ' : ''}${esc(d.name)}</span><small>${esc(d.team.name)}${d.gap ? ' · ' + esc(d.gap) : ''} · +${[8, 7, 6][k]} pts</small>`; l.style.opacity = '0'; el.appendChild(l); return l; });
  const bar = document.createElement('div'); bar.className = 'pbar'; const barI = document.createElement('i'); bar.appendChild(barI); el.appendChild(bar);
  /* one slow pan: from the left, across the three, ending square on P1 */
  const K = [[0, [-9.5, 2.8, 12.5], [-1.2, 1.2, 1.6]], [3.4, [-2.6, 2.3, 11.0], [-0.2, 1.3, 2.2]], [SDUR, [0.9, 2.0, 9.0], [0.1, 1.45, 3.0]]];
  const lerp3 = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  const camAt = t => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const u = ss(K[i][0], K[i + 1][0], t) * 0.5 + Math.max(0, Math.min(1, (t - K[i][0]) / (K[i + 1][0] - K[i][0]))) * 0.5;
    const p = lerp3(K[i][1], K[i + 1][1], u), q = lerp3(K[i][2], K[i + 1][2], u); cam.position.set(p[0], p[1], p[2]); cam.lookAt(q[0], q[1], q[2]); };
  const GIVE = [3.0, 2.3, 1.6]; /* P3 first, then P2, then P1 */
  let t = 0, ended = false, last = performance.now();
  const step = dt => { t = Math.min(SDUR, t + dt); camAt(t); barI.style.width = (t / SDUR * 100).toFixed(1) + '%';
    figs.forEach((f, k) => { if (!f) return; const u = f.userData, L = u.L, Rr = u.R, g0 = GIVE[k];
      const show = t >= g0, pop = ss(g0, g0 + 0.25, t), lift = ss(g0 + 0.5, g0 + 1.0, t), wave = ss(0.3, 0.7, t) * (1 - ss(g0 - 0.4, g0, t)), hold = show ? 1 : 0, pump = lift * Math.sin(t * 4 + k) * 0.08;
      L.S.rotation.z = -0.12 * (1 - hold) - 0.12 * hold; L.S.rotation.x = -(0.9 + 0.55 * lift) * hold; L.E.rotation.x = (-1.2 + 0.75 * lift) * hold + pump; L.E.rotation.z = 0;
      Rr.S.rotation.z = 0.12 + wave * (2.5 + Math.sin(t * 6 + k) * 0.25) + lift * 0.4; Rr.S.rotation.x = -lift * 0.3; Rr.E.rotation.x = -wave * 0.4 - lift * 0.3;
      f.updateWorldMatrix(true, true);
      cups[k].visible = show; if (show) { L.H.getWorldPosition(v3); cups[k].position.set(v3.x, v3.y + 0.04, v3.z + 0.07); cups[k].scale.setScalar((0.3 + 0.7 * pop) * 1.5); cups[k].rotation.set(0, f.rotation.y, lift * Math.sin(t * 4 + k) * 0.06); }
      if (labs[k]) { labs[k].style.opacity = String(ss(0.6, 1.2, t)); v3.set(0, 2.25, 0); f.localToWorld(v3); anchors[k].copy(v3); } });
  };
  const place = () => { const w = el.clientWidth, h = el.clientHeight; labs.forEach((l, k) => { if (!l || !anchors[k]) return; v3.copy(anchors[k]); v3.project(cam); const vis = v3.z < 1 && Math.abs(v3.x) < 1.2; l.style.display = vis ? '' : 'none';
    l.style.transform = `translate(${((v3.x + 1) / 2 * w).toFixed(1)}px, ${((1 - v3.y) / 2 * h).toFixed(1)}px) translate(-50%, -100%)`; }); };
  const frame = (now) => { raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; step(dt); renderer.render(scene, cam); place(); if (t >= SDUR && !ended) { ended = true; R && R.onEnd && R.onEnd(); } };
  const onResize = () => { const w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  window.addEventListener('resize', onResize); step(0); raf = requestAnimationFrame(frame);
  return { renderer, scene, onResize, labs, sprint: true, design: SN, get t() { return t; }, seek: s => { const n = Math.round(Math.max(0, s - t) * 30); for (let i = 0; i < n; i++) step(1 / 30); renderer.render(scene, cam); place(); }, advance: s => { const n = Math.round(s * 30); for (let i = 0; i < n; i++) step(1 / 30); renderer.render(scene, cam); place(); } };
}
// info: as show(); the top three of a sprint
export function showSprint(info, onDone) {
  hide();
  const el = document.getElementById('podium');
  el.classList.add('on', 'spr');
  let done = false; const finish = () => { if (done) return; done = true; hide(); onDone && onDone(); };
  try { R = buildSprint(info); } catch (e) { console.warn('sprint ceremony 3D failed', e); R = null; try { el.querySelectorAll('canvas').forEach(c => c.remove()); } catch (e2) {} }
  if (!R) { el.classList.add('flat'); el.insertAdjacentHTML('beforeend', '<div class="pflat">' + [1, 0, 2].map(k => { const d = info.top[k]; return d ? `<div class="ps s${k + 1}${d.isMe ? ' me' : ''}"><div class="pn"><i style="background:${d.team.c1}"></i>${d.nat && window.F1Flags ? window.F1Flags.img(d.nat) + ' ' : ''}${esc(d.name)}<small>${esc(d.team.name)}</small></div><div class="ptro spr">🏆<small>SPRINT</small></div><div class="pb">${k + 1}</div></div>` : ''; }).join('') + '</div>');
    clearTimeout(showSprint._t); showSprint._t = setTimeout(finish, SDUR * 1000); }
  else R.onEnd = finish;
  const yp = info.youPos, P = [8, 7, 6, 5, 4, 3, 2, 1];
  const head = yp && yp <= 3 ? `<div class="ptitle you"><span class="pp">P${yp}</span> — SPRINT ${yp === 1 ? 'WIN!' : 'TOP 3!'}<small>${esc(info.youName || '')} · ${esc(info.title || '')} · +${P[yp - 1]} pts</small></div>`
                             : `<div class="ptitle"><span class="sprtag">SPRINT</span> TOP 3<small>${esc(info.title || '')} · parc fermé${yp ? ' · you finished P' + yp + (yp <= 8 ? ' (+' + P[yp - 1] + ' pts)' : '') : info.youDnf ? ' · you: DNF' : ''}</small></div>`;
  el.insertAdjacentHTML('beforeend', head + `<button class="btn primary pnext" id="podNext">CONTINUE ›</button><div class="ptap">TAP ANYWHERE TO SKIP</div>`);
  el.onclick = tapSkip(finish);
  return { finish, sprint: true, design: R ? R.design : 0, advance: s => R && R.advance(s), seek: s => R && R.seek(s), get t() { return R ? R.t : 0; } };
}
export { hide, driverFigure }; /* s28f: the title celebration uses the same driver figure */
window.Podium = { show, showSprint, hide };
