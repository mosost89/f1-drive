/* F1 Drive s28i: the CAR SELECT showroom. One car at a time on a lit turntable in a dark garage: the game's own 3D car (car3d.js makeDetailedCar,
   the real 2026 livery) slowly turning, drag to spin it (with a flick), a camera swoop when the car changes, the old car drives off and its own
   textures/materials are freed before the new one rolls on. The renderer only runs while the CHOOSE YOUR CAR screen is open. */
import * as THREE from './three.module.min.js?v=s31d7';
import { makeDetailedCar, setWheelPose } from './car3d.js?v=s31d7';
import { makeClassicCar } from './classic3d.js?v=s31d7'; /* s30o: CLASSIC cars on the turntable */
import { designFor } from './helmet3d.js?v=s31d7';

let R = null, scene, cam, cv = null, raf = 0, running = false, W = 0, H = 0, envRT = null;
let table, carHold, ring, ring2, beam, spot, rimL, rimR, floorM, shadow, car = null, carKey = '', pending = null;
let yaw = 0.6, vel = 0, drag = null, lastTouch = 0, t0 = 0, tPrev = 0;
const CAM = { az: 0.62, el: 0.19, dist: 9.0, tx: 0, ty: 0.55 }, camFrom = { az: 0, el: 0, dist: 0 }, camTo = { az: 0.62, el: 0.2, dist: 9.0 };
let camT = 1, camDur = 1, carAnim = null, wSteer = 0;
const ease = x => x < 0 ? 0 : x > 1 ? 1 : 1 - Math.pow(1 - x, 3);

function radialTex(stops, size) { const c = document.createElement('canvas'); c.width = c.height = size || 256; const x = c.getContext('2d'), s = c.width / 2;
  const g = x.createRadialGradient(s, s, 0, s, s, s); stops.forEach(([o, col]) => g.addColorStop(o, col)); x.fillStyle = g; x.fillRect(0, 0, c.width, c.width);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function deckTex() { /* the turntable top: brushed dark metal with radial grooves and a lit outer band, so the turning is visible */
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), s = 256;
  const g = x.createRadialGradient(s, s, 0, s, s, s); g.addColorStop(0, '#2a2c33'); g.addColorStop(0.82, '#17181d'); g.addColorStop(0.9, '#3a3d46'); g.addColorStop(0.93, '#101116'); g.addColorStop(1, '#25272e');
  x.fillStyle = g; x.fillRect(0, 0, 512, 512); x.strokeStyle = 'rgba(255,255,255,.05)'; x.lineWidth = 2;
  for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; x.beginPath(); x.moveTo(s + Math.cos(a) * 60, s + Math.sin(a) * 60); x.lineTo(s + Math.cos(a) * 228, s + Math.sin(a) * 228); x.stroke(); }
  for (const rr of [60, 140, 200]) { x.beginPath(); x.arc(s, s, rr, 0, 7); x.strokeStyle = 'rgba(255,255,255,.07)'; x.stroke(); }
  x.fillStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; x.beginPath(); x.arc(s + Math.cos(a) * 240, s + Math.sin(a) * 240, 3, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function studioEnv() { /* a small softbox studio for the paint's reflections, made on this renderer (PMREM) and freed when the screen closes */
  const pm = new THREE.PMREMGenerator(R), sc = new THREE.Scene(), geo = new THREE.SphereGeometry(10, 24, 12), p = geo.attributes.position, col = [], c = new THREE.Color();
  const top = new THREE.Color('#2a2f3a'), hor = new THREE.Color('#5a606c'), gnd = new THREE.Color('#0c0d10');
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; if (y > 0) c.copy(hor).lerp(top, Math.pow(y, 0.5)); else c.copy(hor).lerp(gnd, Math.min(1, -y * 5)); col.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); sc.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const panels = [];
  for (const [x, y, z, w, h, k] of [[0, 8, 0, 9, 3, 1.6], [7, 3, 5, 5, 1.2, 1.1], [-7, 3, -5, 5, 1.2, 1.1], [-6, 2.5, 6, 3, 0.8, 0.8]]) {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide }), pan = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); pan.position.set(x, y, z); pan.lookAt(0, 0, 0); sc.add(pan); panels.push(pan); }
  envRT = pm.fromScene(sc, 0.02); pm.dispose(); geo.dispose(); panels.forEach(q => { q.geometry.dispose(); q.material.dispose(); });
  return envRT.texture; }

function build(canvas) {
  cv = canvas; R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
  R.setClearColor(0, 0); R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1;
  scene = new THREE.Scene(); scene.environment = studioEnv();
  cam = new THREE.PerspectiveCamera(28, 2, 0.1, 120);
  scene.add(new THREE.HemisphereLight('#c9d3ff', '#120f0c', 0.55));
  const key = new THREE.DirectionalLight('#ffffff', 1.6); key.position.set(4, 9, 6); scene.add(key);
  const fill = new THREE.DirectionalLight('#dfe6ff', 0.45); fill.position.set(-6, 4, -3); scene.add(fill);
  rimL = new THREE.PointLight('#ff3030', 14, 16, 2); rimL.position.set(-4.5, 2.2, -4); scene.add(rimL);
  rimR = new THREE.PointLight('#ff3030', 10, 16, 2); rimR.position.set(5, 1.6, -4.5); scene.add(rimR);
  /* floor: a dark glossy disc that fades into the page's garage glow (the CSS behind the canvas) */
  floorM = new THREE.MeshStandardMaterial({ map: radialTex([[0, '#26272d'], [0.45, '#141519'], [1, 'rgba(10,10,14,0)']]), transparent: true, roughness: 0.35, metalness: 0.6, depthWrite: false });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 48), floorM); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.02; scene.add(floor);
  /* the turntable: a low drum, its grooved deck, two team-colour light rings */
  table = new THREE.Group(); scene.add(table);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(3.45, 3.55, 0.16, 64, 1, true), new THREE.MeshStandardMaterial({ color: '#2b2d34', roughness: 0.3, metalness: 0.85 })); drum.position.y = 0.06; table.add(drum);
  const deck = new THREE.Mesh(new THREE.CircleGeometry(3.45, 64), new THREE.MeshStandardMaterial({ map: deckTex(), roughness: 0.42, metalness: 0.7 })); deck.rotation.x = -Math.PI / 2; deck.position.y = 0.141; table.add(deck);
  ring = new THREE.Mesh(new THREE.TorusGeometry(3.52, 0.035, 8, 96), new THREE.MeshBasicMaterial({ color: '#ff2020', toneMapped: false })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.15; scene.add(ring);
  ring2 = new THREE.Mesh(new THREE.RingGeometry(3.56, 4.6, 96), new THREE.MeshBasicMaterial({ map: radialTex([[0, 'rgba(255,255,255,0)'], [0.76, 'rgba(255,255,255,0)'], [0.79, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]), color: '#ff2020', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  ring2.rotation.x = -Math.PI / 2; ring2.position.y = 0.005; scene.add(ring2);
  /* soft contact shadow under the car */
  shadow = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2.5), new THREE.MeshBasicMaterial({ map: radialTex([[0, 'rgba(0,0,0,.85)'], [0.55, 'rgba(0,0,0,.45)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.146; table.add(shadow);
  carHold = new THREE.Group(); carHold.position.y = 0.145; table.add(carHold);
  /* a light beam from the roof rig onto the turntable */
  const bm = new THREE.ConeGeometry(3.9, 9, 40, 1, true); bm.translate(0, -4.5, 0);
  const bt = document.createElement('canvas'); bt.width = 4; bt.height = 128; { const x = bt.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,.0)'); g.addColorStop(0.3, 'rgba(255,255,255,.035)'); g.addColorStop(1, 'rgba(255,255,255,.10)'); x.fillStyle = g; x.fillRect(0, 0, 4, 128); }
  beam = new THREE.Mesh(bm, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bt), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, color: '#fff6e8' })); beam.position.y = 9.2; scene.add(beam);
  spot = new THREE.SpotLight('#fff4e0', 60, 22, 0.5, 0.5, 1.6); spot.position.set(0, 9.5, 1.5); spot.target.position.set(0, 0, 0); scene.add(spot); scene.add(spot.target);
  /* swipe / drag to spin the turntable; a flick keeps it turning and it settles back to the slow turn */
  const pt = e => (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
  const down = e => { const p = pt(e); drag = { x: p.clientX, y: p.clientY, t: performance.now(), moved: 0 }; vel = 0; lastTouch = performance.now(); };
  const move = e => { if (!drag) return; const p = pt(e), now = performance.now(), dx = p.clientX - drag.x, dt = Math.max(1, now - drag.t);
    const k = 5.2 / Math.max(260, cv.clientWidth); yaw += dx * k; vel = dx * k / dt * 1000; drag.moved += Math.abs(dx); drag.x = p.clientX; drag.t = now; lastTouch = now; if (e.cancelable && drag.moved > 4) e.preventDefault(); };
  const up = () => { if (drag && performance.now() - drag.t > 90) vel = 0; drag = null; lastTouch = performance.now(); };
  cv.addEventListener('touchstart', down, { passive: true }); cv.addEventListener('touchmove', move, { passive: false }); cv.addEventListener('touchend', up); cv.addEventListener('touchcancel', up);
  cv.addEventListener('mousedown', e => { down(e); const mm = ev => move(ev), mu = () => { up(); window.removeEventListener('mousemove', mm); window.removeEventListener('mouseup', mu); }; window.addEventListener('mousemove', mm); window.addEventListener('mouseup', mu); });
}

function freeCar(g) { /* only what belongs to this one car: its decal texture/material and brake light; the shared livery geometry and paint stay cached in car3d.js for the race */
  if (!g) return; g.traverse(o => { const m = o.material; if (!m || !o.isMesh) return;
    if (m.isMeshBasicMaterial && m.map && m.map.isCanvasTexture && m.polygonOffset) { m.map.dispose(); m.dispose(); }
    else if (m.isMeshBasicMaterial && !m.map && o.geometry && o.geometry.type === 'TorusGeometry') { m.dispose(); o.geometry.dispose(); }
    else if (o.userData.own) { m.dispose(); o.geometry.dispose(); } }); /* s29l: the per-car lights meshes */
  if (g.parent) g.parent.remove(g); }

function clearCars() { if (!carHold) return; carHold.children.slice().forEach(freeCar); car = null; carAnim = null; pending = null; }
function size() { if (!cv || !R) return; const w = cv.clientWidth | 0, h = cv.clientHeight | 0; if (!w || !h) return; if (w === W && h === H) return; W = w; H = h;
  R.setPixelRatio(Math.min(window.devicePixelRatio || 1, w * h > 300000 ? 1.5 : 2)); R.setSize(w, h, false); cam.aspect = w / h;
  cam.fov = w / h > 1.25 ? 26 : 36; cam.updateProjectionMatrix(); }
function placeCam() { const k = ease(camT), az = camFrom.az + (camTo.az - camFrom.az) * k, el = camFrom.el + (camTo.el - camFrom.el) * k, d = camFrom.dist + (camTo.dist - camFrom.dist) * k;
  const fit = cam.aspect < 1.25 ? 1.45 : cam.aspect < 1.6 ? 1.12 : 1; /* narrower stage: step back so the whole car stays in frame */
  cam.position.set(Math.sin(az) * Math.cos(el) * d * fit, CAM.ty + Math.sin(el) * d * fit, Math.cos(az) * Math.cos(el) * d * fit); cam.lookAt(CAM.tx, CAM.ty, 0); }
function swoop(intro) { camFrom.az = intro ? 1.9 : CAM.az + 0.55; camFrom.el = intro ? 0.62 : 0.32; camFrom.dist = intro ? 17 : 13.2; camTo.az = CAM.az; camTo.el = CAM.el; camTo.dist = CAM.dist; camT = 0; camDur = intro ? 1.6 : 0.95; }

function frame(now) {
  if (!running) return; raf = requestAnimationFrame(frame); size();
  const dt = Math.min(0.1, (now - (tPrev || now)) / 1000); tPrev = now; const t = (now - t0) / 1000;
  if (!drag) { if (Math.abs(vel) > 0.05) { yaw += vel * dt; vel *= Math.pow(0.12, dt); } else { vel = 0; if (now - lastTouch > 2200) yaw += 0.22 * dt; } }
  if (POSE) { yaw = POSE.yaw; vel = 0; camT = 1; if (!carAnim) carHold.position.x = 0; }
  table.rotation.y = yaw;
  if (camT < 1) camT = Math.min(1, camT + dt / camDur); placeCam();
  if (POSE) { const P = POSE; cam.position.set(P.cx, P.cy, P.cz); cam.lookAt(P.lx, P.ly, P.lz); if (P.fov) { cam.fov = P.fov; cam.updateProjectionMatrix(); } }
  if (carAnim) { carAnim.t += dt; const a = carAnim, f = Math.min(1, a.t / a.dur);
    if (a.out) { carHold.position.x = 9 * f * f; if (f >= 1) { freeCar(a.g); carAnim = null; if (pending) { const p = pending; pending = null; mountCar(p); } } }
    else { carHold.position.x = -9 * (1 - ease(f)); if (f >= 1) { carHold.position.x = 0; carAnim = null; } } }
  { /* s28k: the wheels roll with the car when it drives on/off, and the fronts turn a little once it is parked (showroom pose) */
    const tgt = carAnim ? 0 : (POSE && POSE.steer != null ? POSE.steer : 0.2); wSteer += (tgt - wSteer) * Math.min(1, dt * (carAnim ? 8 : 2.5));
    const spin = -carHold.position.x / 0.35; carHold.children.forEach(c => c.userData && c.userData.classic ? c.userData.pose(spin, wSteer) : setWheelPose(c, spin, wSteer)); }
  const pulse = 0.75 + 0.25 * Math.sin(t * 2.2); ring.material.opacity = 1; ring.scale.setScalar(1 + 0.004 * Math.sin(t * 2.2)); ring2.material.opacity = pulse;
  try { R.render(scene, cam); } catch (e) {}
}

function setColour(c1, c2) { const glow = new THREE.Color(c1), b = new THREE.Color(c2 || c1); /* c1 = the team's glow colour (game.js csGlow) */
  ring.material.color.copy(glow); ring2.material.color.copy(glow); rimL.color.copy(glow); rimR.color.copy(b.getHSL({}).l < 0.15 || b.getHSL({}).s < 0.1 ? glow : b); }

function mountCar(o) {
  const g = o.classic ? makeClassicCar(o.classic, { hq: true }) : makeDetailedCar(o.team, o.code, o.dIdx, 1, Object.assign({ wheels: true, hq: true, lodHi: 1e6, lodDist: 2e6, compound: 1 }, o.opts || {}) /* s28k: showroom on mediums */);
  if (o.classic) g.scale.setScalar(Math.min(1.3, Math.max(1, 5.3 / ((o.classic.m && o.classic.m.L) || 5)))); /* s30o: the older, shorter cars a touch bigger on the turntable */
  g.position.set(0.15, 0, 0); carHold.add(g); car = g; carHold.position.x = o.instant ? 0 : -9; carAnim = o.instant ? null : { g, t: 0, dur: 0.75, out: false };
}

export function show(canvas, o) {
  if (!R) build(canvas); W = 0; size();
  const key = [o.team.id, o.code, o.dIdx, JSON.stringify(o.opts || {})].join('|'), same = key === carKey;
  setColour(o.c1, o.c2);
  if (!running) { running = true; t0 = performance.now(); tPrev = 0; raf = requestAnimationFrame(frame); }
  if (same && car) return; carKey = key;
  if (o.intro || (!car && !carAnim)) { clearCars(); carHold.position.x = 0; swoop(!!o.intro); mountCar(Object.assign({}, o, { instant: !!o.intro })); if (o.intro) { yaw = 0.25; vel = 0; } return; }
  swoop(false); if (carAnim && carAnim.out) { pending = o; return; }
  if (carAnim && !carAnim.out) { clearCars(); mountCar(o); return; }
  const old = car; car = null; carAnim = { g: old, t: 0, dur: 0.32, out: true }; pending = o;
}
let POSE = null; /* tests: freeze the turntable + camera for same-angle shots */
export function pose(p) { POSE = p || null; if (!p && cam) size(); }
export function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
export function release() { /* screen closed: drop the car, the reflections and the GPU context so the race gets the memory */
  stop(); clearCars(); carKey = ''; }
export function helmetDesign(code, team, opts) { try { return designFor(code, team, opts || {}); } catch (e) { return null; } }
export function stats() { return R ? { calls: R.info.render.calls, tris: R.info.render.triangles, geos: R.info.memory.geometries, tex: R.info.memory.textures, cars: carHold ? carHold.children.length : 0, running } : null; }
