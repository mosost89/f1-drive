/* F1 Drive s28f: the WORLD CHAMPION celebration. Shown after the Grand Prix that clinches the drivers' title (or the final round), and a smaller version for P2 / P3
   in the final standings. A title card with his name, number and flag, the team radio, fireworks and gold confetti, then the FIA gala stage where he lifts the
   real World Championship trophy (trophies.js 'wdc'). Tap to skip. Light on purpose: one scene, canvas textures, two particle systems. */
import * as THREE from './three.module.min.js?v=s31d7';
import { makeTrophy } from './trophies.js?v=s31d7';
import { driverFigure } from './podium.js?v=s31d7';

const DUR = 12.5;
const ENG = { mclaren: 'Will', ferrari: 'Bryan', redbull: 'GP', mercedes: 'Marcus', aston: 'Andrew', alpine: 'Stuart', williams: 'Gaetan', rb: 'Pierre', haas: 'Laura', audi: 'Steve', cadillac: 'Gary' };
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const ss = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const muted = () => { try { return localStorage.getItem('f1d_mute') === '1'; } catch (e) { return false; } };
function tex(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
let R = null, raf = 0, AC = null, nodes = [];

function ac() { if (muted()) return null; try { const S = window.Sfx; if (S && S.ctx && S.ctx.state !== 'closed') { if (S.ctx.state === 'suspended') S.ctx.resume(); return S.ctx; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; AC = AC || new A(); if (AC.state === 'suspended') AC.resume(); return AC; } catch (e) { return null; } }
function gain(a, v) { const g = a.createGain(); g.gain.value = v; g.connect(a.destination); nodes.push(g); return g; }
function fanfare(big) { const a = ac(); if (!a) return; try { const t0 = a.currentTime + 0.1, m = gain(a, big ? 0.13 : 0.09), lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.connect(m); nodes.push(lp);
  /* a rising brass-like fanfare (not any real tune) */
  const seq = big ? [[0, 392, 0.22], [0.24, 523, 0.22], [0.48, 659, 0.22], [0.72, 784, 0.6], [1.4, 659, 0.2], [1.62, 784, 0.2], [1.84, 1047, 1.3]] : [[0, 440, 0.3], [0.34, 554, 0.3], [0.68, 659, 1.0]];
  seq.forEach(([at, f, d]) => [1, 1.5, 2].forEach((h, i) => { const o = a.createOscillator(), g = a.createGain(); o.type = i ? 'sawtooth' : 'square'; o.frequency.value = f * h * (i === 1 ? 0.5 : 1); g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(0.32 / (i + 1), t0 + at + 0.04); g.gain.setValueAtTime(0.28 / (i + 1), t0 + at + d * 0.7); g.gain.linearRampToValueAtTime(0, t0 + at + d); o.connect(g); g.connect(lp); o.start(t0 + at); o.stop(t0 + at + d + 0.05); nodes.push(o); })); } catch (e) {} }
function pop(at, v) { const a = ac(); if (!a) return; try { const len = Math.floor(a.sampleRate * 0.5), b = a.createBuffer(1, len, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = gain(a, v || 0.16); f.type = 'lowpass'; f.frequency.value = 900; s.buffer = b; s.connect(f); f.connect(g); s.start(a.currentTime + at); nodes.push(s, f); } catch (e) {} }
function beep() { const a = ac(); if (!a) return; try { const o = a.createOscillator(), g = gain(a, 0.05); o.frequency.value = 1400; o.connect(g); o.start(); o.stop(a.currentTime + 0.09); nodes.push(o); } catch (e) {} }

/* the LED wall behind the stage */
function wallTex(info) {
  return tex(1024, 384, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#04081c'); g.addColorStop(0.55, '#0b1a4a'); g.addColorStop(1, '#03050f'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.globalAlpha = 0.18; for (let x = 0; x < w; x += 6) { c.fillStyle = x % 12 ? '#2a4fff' : '#000'; c.fillRect(x, 0, 2, h); } c.globalAlpha = 1;
    for (let i = 0; i < 26; i++) { const x = (i / 25) * w; c.fillStyle = (i % 2) ? '#ffffff' : '#111'; c.fillRect(x - 10, h - 22, 20, 10); c.fillStyle = (i % 2) ? '#111' : '#ffffff'; c.fillRect(x - 10, h - 12, 20, 10); }
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#9fb6ff'; c.font = '900 30px Arial'; c.fillText('FIA FORMULA ONE WORLD CHAMPIONSHIP · ' + info.year, w / 2, 46);
    const big = ['WORLD CHAMPION', 'CHAMPIONSHIP RUNNER-UP', '3RD IN THE CHAMPIONSHIP'][info.k];
    const gr = c.createLinearGradient(0, 110, 0, 190); gr.addColorStop(0, '#fff6c8'); gr.addColorStop(0.5, info.k === 0 ? '#f2c14e' : info.k === 1 ? '#dfe4ee' : '#e0a065'); gr.addColorStop(1, info.k === 0 ? '#9a6b12' : info.k === 1 ? '#8a909c' : '#8a5a2c');
    c.fillStyle = gr; c.font = '900 ' + (info.k ? 74 : 96) + 'px Arial'; c.fillText(big, w / 2, 150, w - 60);
    c.fillStyle = '#ffffff'; c.font = '900 46px Arial'; c.fillText(String(info.name || '').toUpperCase() + (info.num ? '  #' + info.num : ''), w / 2, 238, w - 80);
    c.fillStyle = info.team && info.team.c1 ? info.team.c1 : '#ffd400'; c.fillRect(w / 2 - 160, 276, 320, 6);
    c.fillStyle = '#c9d4ff'; c.font = 'bold 26px Arial'; c.fillText(String(info.team && info.team.name || '').toUpperCase() + ' · ' + info.pts + ' PTS · ' + info.wins + ' WIN' + (info.wins === 1 ? '' : 'S'), w / 2, 310, w - 80);
  });
}

function build(info) {
  const el = document.getElementById('titleCel'), cv = document.createElement('canvas'); cv.className = 'tcv'; el.prepend(cv);
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75)); r.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#05060d'); scene.fog = new THREE.Fog('#05060d', 12, 30);
  const cam = new THREE.PerspectiveCamera(40, 2, 0.1, 80);
  scene.add(new THREE.HemisphereLight('#c8d6ff', '#120a06', 0.55));
  const key = new THREE.SpotLight('#fff3dc', 34, 18, 0.42, 0.5, 1.4); key.position.set(1.2, 7.5, 4.5); key.target.position.set(0, 1.0, 0); scene.add(key, key.target);
  const rim = new THREE.DirectionalLight('#7fa0ff', 0.9); rim.position.set(-4, 4, -4); scene.add(rim);
  const front = new THREE.DirectionalLight('#ffffff', 0.55); front.position.set(0, 2.5, 6); scene.add(front);
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); scene.add(o); return o; };
  /* stage: glossy black floor, a round lit platform with a gold ring, the LED wall, light towers */
  add(new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ color: '#07080c', specular: '#3a4060', shininess: 90 }), 0, 0, 0);
  add(new THREE.CylinderGeometry(2.6, 2.75, 0.3, 64), new THREE.MeshPhongMaterial({ color: '#101218', specular: '#8090c0', shininess: 120 }), 0, 0.15, 0);
  add(new THREE.TorusGeometry(2.62, 0.035, 8, 96).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: info.k === 0 ? '#ffcc55' : info.k === 1 ? '#dfe4ee' : '#e0a065' }), 0, 0.3, 0);
  add(new THREE.CircleGeometry(1.2, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0.305, 0);
  add(new THREE.PlaneGeometry(13, 4.875), new THREE.MeshBasicMaterial({ map: wallTex(info) }), 0, 3.5, -4.2);
  add(new THREE.BoxGeometry(13.4, 5.2, 0.2), new THREE.MeshLambertMaterial({ color: '#0a0b10' }), 0, 3.5, -4.35);
  const cone = new THREE.MeshBasicMaterial({ color: '#cfe0ff', transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beams = []; [-5.5, -3, 3, 5.5].forEach((x, i) => { add(new THREE.BoxGeometry(0.25, 7, 0.25), new THREE.MeshLambertMaterial({ color: '#14161e' }), x, 3.5, -3.4); const b = add(new THREE.ConeGeometry(1.4, 8, 24, 1, true).translate(0, -4, 0), cone, x, 7, -3.2); b.userData.ph = i; beams.push(b); });
  /* the driver, the trophy on its plinth beside him, his team mates either side */
  const fig = driverFigure({ name: info.name, nat: info.nat, team: info.team, code: info.code, num: info.num, helmet: info.helmet }); fig.position.set(0, 0.3, 0); scene.add(fig);
  const plinth = add(new THREE.CylinderGeometry(0.22, 0.26, 1.0, 32), new THREE.MeshPhongMaterial({ color: '#0d0e12', specular: '#999', shininess: 100 }), 0.7, 0.8, 0.45);
  add(new THREE.TorusGeometry(0.225, 0.012, 6, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffcc55' }), 0.7, 1.3, 0.45);
  const tro = makeTrophy('wdc', info.k); tro.scale.setScalar(0.88); scene.add(tro);
  const crew = []; try { [-1, 1].forEach(s => { const f = driverFigure({ team: info.team, name: info.team && info.team.name, nat: '', skin: s < 0 ? '#c99068' : '#e0b48c', hair: '#3a2a1c' }, { rep: true }); f.position.set(s * 1.75, 0.3, -0.7); f.rotation.y = -s * 0.45; f.scale.setScalar(0.95); scene.add(f); crew.push(f); }); } catch (e) {}
  /* fireworks + confetti: two Points systems */
  const NF = info.k === 0 ? 900 : 0, NC = info.k === 0 ? 500 : 260;
  const fw = { n: NF, p: new Float32Array(NF * 3), v: new Float32Array(NF * 3), c: new Float32Array(NF * 3), life: new Float32Array(NF), next: 0 };
  let fwPts = null; if (NF) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(fw.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(fw.c, 3)); fwPts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.15, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); fwPts.frustumCulled = false; scene.add(fwPts); for (let i = 0; i < NF; i++) fw.p[i * 3 + 1] = -99; }
  const cf = { p: new Float32Array(NC * 3), v: new Float32Array(NC * 3), c: new Float32Array(NC * 3) }; const pal = info.k === 0 ? ['#ffd24a', '#fff2b0', '#e9b43a', '#ffffff', info.team && info.team.c1 || '#ff2a3a'] : info.k === 1 ? ['#e8ecf2', '#b8c0cc', '#ffffff'] : ['#e0a065', '#c47e3c', '#fff0e0'];
  for (let i = 0; i < NC; i++) { cf.p[i * 3] = (Math.random() - 0.5) * 9; cf.p[i * 3 + 1] = 6 + Math.random() * 7; cf.p[i * 3 + 2] = (Math.random() - 0.5) * 5; cf.v[i * 3] = (Math.random() - 0.5) * 0.4; cf.v[i * 3 + 1] = -0.6 - Math.random() * 0.8; const k = new THREE.Color(pal[i % pal.length]); cf.c[i * 3] = k.r; cf.c[i * 3 + 1] = k.g; cf.c[i * 3 + 2] = k.b; }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.BufferAttribute(cf.p, 3)); cg.setAttribute('color', new THREE.BufferAttribute(cf.c, 3));
  const cfPts = new THREE.Points(cg, new THREE.PointsMaterial({ size: 0.06, vertexColors: true })); cfPts.frustumCulled = false; cfPts.visible = false; scene.add(cfPts);
  const burst = (x, y, z) => { const col = new THREE.Color().setHSL(Math.random(), 0.85, 0.62), n = 110; for (let j = 0; j < n; j++) { const i = fw.next; fw.next = (fw.next + 1) % NF; const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1), sp = 2.2 + Math.random() * 1.2;
    fw.p[i * 3] = x; fw.p[i * 3 + 1] = y; fw.p[i * 3 + 2] = z; fw.v[i * 3] = Math.sin(ph) * Math.cos(th) * sp; fw.v[i * 3 + 1] = Math.cos(ph) * sp; fw.v[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * sp; fw.c[i * 3] = col.r; fw.c[i * 3 + 1] = col.g; fw.c[i * 3 + 2] = col.b; fw.life[i] = 1.6 + Math.random() * 0.5; } };
  const v3 = new THREE.Vector3(); let t = 0, last = performance.now(), nextB = 0.8, ended = false, frames = 0;
  const pose = (t, dt) => {
    const L = fig.userData.L, Rr = fig.userData.R, reach = ss(3.4, 4.2, t), lift = ss(4.6, 5.5, t), pump = lift * Math.sin(t * 4.2) * 0.12, wave = ss(0.6, 1.0, t) * (1 - ss(3.0, 3.4, t));
    fig.rotation.y = 0.35 * reach * (1 - lift) + Math.sin(t * 0.7) * 0.05 * lift;
    /* right arm waves to the crowd, then joins the left on the trophy */
    Rr.S.rotation.z = 0.12 + wave * (2.5 + Math.sin(t * 7) * 0.25) * (1 - lift) + lift * 2.72; Rr.S.rotation.x = -0.8 * reach * (1 - lift) - 0.25 * lift; Rr.E.rotation.x = -0.9 * reach * (1 - lift) - wave * 0.4 + pump; Rr.E.rotation.z = 0.55 * lift;
    L.S.rotation.z = -0.12 - lift * 2.72 - reach * (1 - lift) * 0.15; L.S.rotation.x = -0.8 * reach * (1 - lift) - 0.25 * lift; L.E.rotation.x = -0.9 * reach * (1 - lift) + pump; L.E.rotation.z = -0.55 * lift;
    fig.position.y = 0.3 + (t > 5.5 ? Math.max(0, Math.sin(t * 4.2)) * 0.07 : 0);
    fig.updateWorldMatrix(true, true);
    if (t < 4.1) { tro.position.set(0.7, 1.3, 0.45); tro.rotation.set(0, t * 0.6, 0); }
    else { L.H.getWorldPosition(v3); const a = v3.clone(); Rr.H.getWorldPosition(v3); a.add(v3).multiplyScalar(0.5); tro.position.set(a.x, a.y - 0.16 + lift * 0.02, a.z + 0.1); tro.rotation.set(0, fig.rotation.y, lift * Math.sin(t * 4.2) * 0.05); }
    crew.forEach((f, i) => { const u = f.userData, cl = ss(4.8, 5.2, t); u.R.S.rotation.z = 0.12 + cl * (2.4 + Math.sin(t * 9 + i) * 0.3); u.L.S.rotation.z = -0.12 - cl * (2.4 + Math.sin(t * 9 + i + 1) * 0.3); f.position.y = 0.3 + cl * Math.max(0, Math.sin(t * 7 + i * 2)) * 0.12; });
    beams.forEach(b => { b.rotation.z = Math.sin(t * 0.9 + b.userData.ph * 1.7) * 0.35; b.rotation.x = Math.cos(t * 0.7 + b.userData.ph) * 0.2; });
    /* camera: wide sweep in, then around him for the lift */
    const ang = -0.55 + t * 0.07, dist = 9.2 - ss(0, 4, t) * 3.3 - ss(4.5, 6.5, t) * 0.5, hy = 2.5 - ss(0, 4, t) * 0.55;
    cam.position.set(Math.sin(ang) * dist, hy, Math.cos(ang) * dist); cam.lookAt(0, 1.55 + lift * 0.55, 0);
    if (dt > 0) {
      if (NF) { if (t > nextB && t < DUR - 0.5) { burst((Math.random() - 0.5) * 10, 3.4 + Math.random() * 1.8, -2.4 - Math.random() * 1.2); pop(0, 0.12); nextB = t + (t > 4.5 ? 0.35 : 0.7) + Math.random() * 0.3; }
        for (let i = 0; i < NF; i++) { if (fw.life[i] <= 0) continue; fw.life[i] -= dt; const j = i * 3; fw.v[j + 1] -= 2.2 * dt; fw.v[j] *= 0.985; fw.v[j + 1] *= 0.985; fw.v[j + 2] *= 0.985; fw.p[j] += fw.v[j] * dt; fw.p[j + 1] += fw.v[j + 1] * dt; fw.p[j + 2] += fw.v[j + 2] * dt; const f = Math.max(0, Math.min(1, fw.life[i])); if (fw.life[i] <= 0) fw.p[j + 1] = -99; else { fw.c[j] *= 0.995; fw.c[j + 1] *= 0.99; fw.c[j + 2] *= 0.99; } if (f < 0.05) fw.p[j + 1] = -99; }
        fwPts.geometry.attributes.position.needsUpdate = true; fwPts.geometry.attributes.color.needsUpdate = true; }
      cfPts.visible = t > 4.9; if (cfPts.visible) { for (let i = 0; i < NC; i++) { const j = i * 3; cf.p[j] += (cf.v[j] + Math.sin(t * 2 + i) * 0.3) * dt; cf.p[j + 1] += cf.v[j + 1] * dt; if (cf.p[j + 1] < 0.32) { cf.p[j + 1] = 6 + Math.random() * 3; } } cfPts.geometry.attributes.position.needsUpdate = true; }
    }
  };
  const size = () => { const w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight; r.setSize(w, h, false); cam.aspect = w / h; cam.fov = cam.aspect < 1.3 ? 52 : 40; cam.updateProjectionMatrix(); };
  size(); window.addEventListener('resize', size);
  const api = { r, scene, size, get t() { return t; }, get frames() { return frames; },
    loop() { const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; t = Math.min(DUR, t + dt); pose(t, dt); r.render(scene, cam); frames++; if (t >= DUR && !ended) { ended = true; api.onEnd && api.onEnd(); } },
    seek(s) { /* jump (tests and the skip): run the particle sim in coarse steps so the frame looks like that moment */ const to = Math.min(DUR, s); while (t < to - 1e-6) { const d = Math.min(0.05, to - t); t += d; pose(t, d); } pose(t, 0); r.render(scene, cam); last = performance.now(); },
    dispose() { window.removeEventListener('resize', size); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); }); r.dispose(); try { r.forceContextLoss(); } catch (e) {} } };
  return api;
}

export function hide() {
  cancelAnimationFrame(raf); raf = 0; nodes.forEach(n => { try { if (n.stop) n.stop(); n.disconnect(); } catch (e) {} }); nodes = [];
  if (R) { try { R.dispose(); } catch (e) {} R = null; }
  const el = document.getElementById('titleCel'); if (el) el.remove();
}

/* info: { k: 0 champion / 1 runner-up / 2 third, clinch, left, year, pts, wins, podiums, rounds, of, ctitle, career, rival, name, nat, team, code, dIdx, isMe, num, helmet } */
export function show(info, onDone) {
  hide();
  const el = document.createElement('div'); el.id = 'titleCel'; el.className = 'tcel k' + info.k; document.body.appendChild(el);
  let done = false; const finish = () => { if (done) return; done = true; hide(); onDone && onDone(); };
  try { R = build(info); } catch (e) { console.warn('title 3D failed', e); R = null; }
  const flag = info.nat && window.F1Flags && window.F1Flags.img ? window.F1Flags.img(info.nat) + ' ' : '';
  const head = ['WORLD CHAMPION', 'CHAMPIONSHIP RUNNER-UP', 'P3 IN THE CHAMPIONSHIP'][info.k];
  const sub = info.k === 0 ? (info.clinch ? `Title clinched with ${info.left} race${info.left === 1 ? '' : 's'} to go` : `${info.year} drivers' champion`) : `${info.year} final standings`;
  const eng = (info.team && ENG[info.team.id]) || 'Engineer';
  const radio = info.k === 0 ? (info.clinch ? "YOU ARE THE WORLD CHAMPION!! Nobody can catch you now. Unbelievable, mate, what a season. Enjoy this one!" : "You are the world champion! World champion! What a season, mate, thank you. Enjoy it!")
    : info.k === 1 ? "P2 in the championship. Great season, mate, we go again next year." : "P3 in the championship, on the podium for the season. Well done, mate.";
  el.insertAdjacentHTML('beforeend', `<div class="tcard"><div class="tyr">${esc(info.year)} · FIA FORMULA ONE WORLD CHAMPIONSHIP</div><div class="thead">${head}</div>
    <div class="tname">${flag}${esc(String(info.name || '').toUpperCase())}${info.num ? ` <b>#${esc(info.num)}</b>` : ''}</div><div class="tsub"><i style="background:${esc(info.team && info.team.c1 || '#ffd400')}"></i>${esc(info.team && info.team.name || '')} · ${esc(sub)}</div>
    <div class="tstats"><span><b>${info.pts}</b>PTS</span><span><b>${info.wins}</b>WINS</span><span><b>${info.podiums}</b>PODIUMS</span>${info.ctitle ? '<span class="tc"><b>🏆</b>CONSTRUCTORS\' TITLE</span>' : ''}</div></div>
    <div class="tradio"><div class="trh">📻 ${esc(eng.toUpperCase())} · TEAM RADIO</div>${esc(radio)}</div>
    <div class="tend"><div class="tadd">🏆 Added to your Trophy Room</div><button class="btn primary" id="tcNext" type="button">CONTINUE ›</button></div>
    <div class="ttap">TAP TO SKIP</div>`);
  const endState = () => { el.classList.add('end'); };
  if (R) { R.onEnd = endState; const loop = () => { if (!R) return; raf = requestAnimationFrame(loop); R.loop(); }; raf = requestAnimationFrame(loop); setTimeout(() => el.classList.add('radio'), 1300); setTimeout(beep, 1300); setTimeout(() => el.classList.add('mini'), 3800); }
  else { el.classList.add('flat', 'radio', 'end'); }
  fanfare(info.k === 0);
  el.addEventListener('click', e => { if (e.target.closest('#tcNext')) { e.stopPropagation(); finish(); return; }
    if (!el.classList.contains('end') && R) { R.seek(10.5); el.classList.add('radio', 'mini', 'end'); } });
  return { finish, seek: s => R && R.seek(s), get t() { return R ? R.t : 0; }, get frames() { return R ? R.frames : 0; }, info: () => R ? Object.assign({}, R.r.info.render) : null };
}
window.TitleCel = { show, hide };
