// F1 Drive — 3D renderer for CHASE and COCKPIT cameras. Driven by the same game state as the top view.
import * as THREE from './three.module.min.js?v=s32m';
import { carEnv, wheelCover, makeDetailedCar, tcamSeat, setCarLights, liveryFor, carTriangles, wheelGeometry, tyreGeometry, rimGeometry, tyreMaterial, rimMaterial, LOD_HI, WHEELS, CAR_SCALE, CAR_SCALE_Y, CAR_SCALE_Z } from './car3d.js?v=s32u';
import { makeClassicCar, makeClassicCockpit } from './classic3d.js?v=s31d7'; /* s30o: his CLASSIC car */ /* s30p: + its own cockpit */
import { makeCrews } from './crew3d.js?v=s31d7';
import { gloveTexture, kit } from './helmet3d.js?v=s31d7';
import { themeFor, groundLayers, kerbLayers, buildScenery, nightGlow, prepTrack, buildBridge, buildTunnel, lowAt, buildRaised, buildCovers, buildPitTunnel, buildStructs } from './track3d.js?v=s31d7';
import { nightPalette, glowPoints, buildNightDressing } from './night3d.js?v=s31d7'; /* s24c: night races */

const V = { ok: false, track: null, groundShown: 'grass' };
V._pose = (T, c) => { c._poseF = -1; return carPose(T, c); }; V._dmPose = c => dmPose(c); /* s29s: test hook (elevation checker) */
window.View3D = V; V.camRef = () => camera; V.wxO = () => ({ rainA, rainB, spray, drops: dropsEl }); /* s29q: test hook (wet visibility) */ V.ckTune = o => { if (o) { if (o.hz != null) CK_HZ = o.hz; if (o.wtop != null) CK_WTOP = o.wtop; if (o.ww != null) CK_WW = o.ww; if (o.knee != null) CK_KNEE = o.knee; if (o.cap != null) CK_CAP = o.cap; if (o.rise != null) CK_RISE = o.rise; if (o.rim != null) CK_RIM = o.rim; if (o.hoop != null) CK_HOOP = o.hoop; if (cockpitBits) cockpitBits.userData._lk = ''; } return { hz: CK_HZ, wtop: CK_WTOP, ww: CK_WW, knee: CK_KNEE, cap: CK_CAP, rise: CK_RISE }; }; /* s29q: test hook (cockpit layout tuning) */ V.ckU = () => cockpitBits && cockpitBits.userData; /* s29h: test hook (wheel dip / LEDs) */ /* s28k: test hook (camera stability checks) */
let renderer, canvas, camGround, sceneG, sceneO, camera, sky, hills, grass, grassTex, satMesh = null, satKey = null;
let trackGroup = null, objGroup = null, cars = new Map(), ghostCar = null, gantryLights = [], cockpitBits = null, tcamBits = null;
let HW = 8.6, prMax = 1.5, pr = 1.5, fpsT = 0, fpsN = 0, lastNow = 0;
const SKY_TOP = new THREE.Color('#2f6fc0'), SKY_HOR = new THREE.Color('#cfe3f2');
const FOG = new THREE.Color('#c4dbec');

export function init(raceEl, beforeEl) {
  if (V.inited) return; V.inited = true;
  canvas = document.createElement('canvas'); canvas.id = 'g3d';
  beforeEl.after(canvas);
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false }); V._r = renderer; V._T3 = THREE;
  } catch (e) { console.warn('WebGL unavailable', e); V.ok = false; return; }
  prMax = Math.min(window.devicePixelRatio || 1, 1.5); pr = prMax;
  renderer.setPixelRatio(pr);
  renderer.autoClear = false; renderer.info.autoReset = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  V.maxTex = renderer.capabilities.maxTextureSize; V.aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  sceneG = new THREE.Scene(); sceneO = new THREE.Scene();
  sceneG.fog = new THREE.Fog(FOG, 450, 2000); /* s16: real-scale tracks, see further */ sceneO.fog = sceneG.fog;
  camera = new THREE.PerspectiveCamera(60, 2, 0.12, 4000); V._cam = camera;
  sceneO.add(camera);
  hemiL = new THREE.HemisphereLight(0xdfefff, 0x4a6a3a, 1.6); sceneO.add(hemiL);
  const sun = new THREE.DirectionalLight(0xffffff, 1.9); sun.position.set(0.4, 1, 0.3); sceneO.add(sun); sunL = sun;
  sceneO.environment = carEnv(renderer); /* s24a: reflections for the near cars' clear-coat paint */
  buildSky(); buildGrass();
  V.ok = true;
  V.resize();
}

V.resize = function () {
  if (!renderer) return;
  const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
};

// ---------- materials / helpers ----------
const groundMat = (opts) => new THREE.MeshBasicMaterial(Object.assign({ depthTest: true, depthWrite: false, transparent: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }, opts)); // s16: ground paint is depth-tested against the real terrain (a crest hides the road beyond it)
function strip(T, o0, o1, color, filter, y = 0) {
  // ribbon between lateral offsets o0..o1 along the centreline; color(i) may return null to skip
  const N = T.N, pos = [], col = [], ix = [];
  const c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    if (filter && !filter(i)) continue;
    const cc = typeof color === 'function' ? color(i) : color; if (cc == null) continue;
    c.set(cc);
    const nxi = -T.TY[i], nyi = T.TX[i], nxj = -T.TY[j], nyj = T.TX[j];
    const a0 = [T.X[i] + nxi * o0, T.Y[i] + nyi * o0], a1 = [T.X[i] + nxi * o1, T.Y[i] + nyi * o1];
    const b0 = [T.X[j] + nxj * o0, T.Y[j] + nyj * o0], b1 = [T.X[j] + nxj * o1, T.Y[j] + nyj * o1];
    pos.push(a0[0], y, a0[1], a1[0], y, a1[1], b1[0], y, b1[1], a0[0], y, a0[1], b1[0], y, b1[1], b0[0], y, b0[1]);
    for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b); ix.push(i, i, j, i, j, j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aIdx', new THREE.Float32BufferAttribute(ix, 1)); /* s29s: lap sample per vertex (lifted onto that stretch's road surface) */
  return g;
}
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = V.aniso || 1;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}

function buildSky() {
  const g = new THREE.SphereGeometry(3000, 24, 12);
  const cols = [], p = g.attributes.position, c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 3000; c.copy(SKY_HOR).lerp(SKY_TOP, Math.pow(Math.max(0, y), 0.55)); if (y < 0) c.copy(FOG); cols.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  sky = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false }));
  sky.renderOrder = -10; sceneG.add(sky);
}
function buildGrass() {
  grassTex = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#3f8a3a'; x.fillRect(0, 0, w, h); x.fillStyle = '#4a9842'; x.fillRect(0, 0, w / 2, h);
    for (let i = 0; i < 1400; i++) { x.fillStyle = `rgba(${20 + Math.random() * 40|0},${70 + Math.random() * 60|0},${20 + Math.random() * 30|0},.35)`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  }, true);
  grassTex.repeat.set(160, 160);
  grass = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000).rotateX(-Math.PI / 2), groundMat({ map: grassTex }));
  grass.renderOrder = 0; sceneG.add(grass);
}
function buildHills(T) {
  if (hills) { sceneG.remove(hills); hills.geometry.dispose(); hills.children.forEach(ch => { if (ch.geometry) ch.geometry.dispose(); if (ch.material) ch.material.dispose(); }); }
  const [x0, y0, x1, y1] = T.bounds, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const R = Math.max(x1 - x0, y1 - y0) / 2 + 1700, n = 96, pos = [], col = [];
  const near = new THREE.Color('#6d8f86'), far = new THREE.Color('#9db8c4');
  let seed = (T.N * 9301 + 49297) % 233280; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const hs = []; for (let i = 0; i < n; i++) hs.push(60 + rnd() * 170);
  for (let i = 0; i < n; i++) hs[i] = (hs[i] + hs[(i + 1) % n] + hs[(i + n - 1) % n]) / 3;
  for (let i = 0; i < n; i++) {
    const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2;
    const p0 = [cx + Math.cos(a0) * R, cy + Math.sin(a0) * R], p1 = [cx + Math.cos(a1) * R, cy + Math.sin(a1) * R];
    pos.push(p0[0], -5, p0[1], p1[0], -5, p1[1], p1[0], hs[(i + 1) % n], p1[1], p0[0], -5, p0[1], p1[0], hs[(i + 1) % n], p1[1], p0[0], hs[i], p0[1]);
    [near, near, far, near, far, far].forEach(c => col.push(c.r, c.g, c.b));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  hills = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, depthTest: false, depthWrite: false, fog: false, transparent: true, opacity: 0.95 }));
  hills.renderOrder = -9; sceneG.add(hills); hills.material.color.setScalar(Math.pow(1 - 0.8 * Math.min(1, V.nk || 0), 2.2));
  if ((V.theme || {}).br) { /* s29w: Interlagos sits inside São Paulo: a band of city towers on the horizon behind the hills (the skyline you see from Junção, the Lago and the pit straight) */
    const tp = [], tc = [], c1 = new THREE.Color('#8797a2'), c2 = new THREE.Color('#a7b5be'), cw = new THREE.Color(); let sd = 7331; const rr = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
    for (let k = 0; k < 260; k++) { const a = rr() * Math.PI * 2, d = R * (0.55 + 0.4 * rr()), w = 18 + rr() * 34, h = 30 + Math.pow(rr(), 1.6) * 150, x = cx + Math.cos(a) * d, z = cy + Math.sin(a) * d, ux = -Math.sin(a) * w / 2, uz = Math.cos(a) * w / 2;
      cw.copy(c1).lerp(c2, rr()); tp.push(x - ux, -5, z - uz, x + ux, -5, z + uz, x + ux, h, z + uz, x - ux, -5, z - uz, x + ux, h, z + uz, x - ux, h, z - uz); for (let q = 0; q < 6; q++) tc.push(cw.r, cw.g, cw.b); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3));
    const sk = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, depthTest: false, depthWrite: false, fog: false, transparent: true, opacity: 0.9 })); sk.renderOrder = -9.5; sk.material.color.copy(hills.material.color); sk.frustumCulled = false; hills.add(sk); }
}


const _thTOD = new Map();
function themeTOD(def, on) { const b = themeFor(def), k = (def && def.id) + '|' + (on ? 1 : 0); let t = _thTOD.get(k); if (!t || t._b !== b) { t = Object.assign({}, b, { night: on ? 1 : 0 }); if (!on) delete t.night; t._b = b; _thTOD.set(k, t); } return t; }
let hemiL, sunL, sandTex, cityTex;
function applyTheme(th) {
  wxKey = '';
  const nk = V.nk || 0, P = nightPalette(nk, DAYC, V.def && V.def.id);
  const p = sky.geometry.attributes.position, col = sky.geometry.attributes.color, c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 3000; c.copy(P.hor).lerp(P.top, Math.pow(Math.max(0, y), 0.55)); if (y < 0) c.copy(P.fog); col.setXYZ(i, c.r, c.g, c.b); }
  col.needsUpdate = true; sceneG.fog.color.copy(P.fog); sceneG.fog.near = P.fogNear; sceneG.fog.far = P.fogFar;
  hemiL.intensity = P.hemiI; sunL.intensity = P.sunI; hemiL.color.copy(P.hemiCol); sunL.color.copy(P.sunCol);
  if (th.desert && !sandTex) sandTex = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#c8a874'; x.fillRect(0, 0, w, h); for (let i = 0; i < 1600; i++) { x.fillStyle = `rgba(${150 + Math.random() * 60|0},${120 + Math.random() * 50|0},${80 + Math.random() * 40|0},.35)`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }, true);
  if (th.city && !th.desert && !cityTex) cityTex = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#7d8086'; x.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { x.fillStyle = `rgba(${90 + Math.random() * 60|0},${90 + Math.random() * 60|0},${95 + Math.random() * 60|0},.4)`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }, true);
  const t = th.desert ? sandTex : th.city ? cityTex : grassTex; if (t !== grassTex) { t.repeat.set(160, 160); }
  grass.material.map = t; grass.material.color.setScalar(Math.pow(1 - 0.8 * Math.min(1, nk), 2.2)); grass.material.needsUpdate = true;
  if (hills) hills.material.color.setScalar(Math.pow(1 - 0.8 * Math.min(1, nk), 2.2)); if (hills) hills.children.forEach(ch => ch.material && ch.material.color.copy(hills.material.color));
}
const DAYC = { top: SKY_TOP, hor: SKY_HOR, fog: FOG };

// ---------- track ----------
function disposeGroup(gr) { if (!gr) return; gr.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); }); gr.parent && gr.parent.remove(gr); }

V.setTrack = function (G, halfW) {
  HW = halfW; puffs = []; const T = G.T; V.track = T; V.def = G.def;
  disposeGroup(trackGroup); disposeGroup(objGroup);
  cars.forEach(c => { if (c.userData.shadow) disposeGroup(c.userData.shadow); disposeGroup(c); }); cars.clear();
  if (cockpitBits) { disposeGroup(cockpitBits); cockpitBits = null; } if (tcamBits) { disposeGroup(tcamBits); tcamBits = null; } if (ghostCar) { disposeGroup(ghostCar); ghostCar = null; }
  if (V.decor) { disposeGroup(V.decor); V.decor = null; }
  if (satMesh) { disposeGroup(satMesh); satMesh = null; satKey = null; }
  trackGroup = new THREE.Group(); objGroup = new THREE.Group(); sceneG.add(trackGroup); sceneO.add(objGroup);
  V.nk = G.nightK || 0; V.nightOn = !!G.nightOn; V.theme = themeTOD(G.def, V.nightOn); applyTheme(V.theme); /* s24c: night is the session's time of day (G.nightOn / G.nightK), not fixed per track */
  buildHills(T); if (hills) hills.position.y = T.hf ? T.hf.base : 0;
  V.groundKind = null; // decided per frame
  // cars
  G.cars.forEach(c => cars.set(c, makeCarMesh(c.team, c.isAI ? c.code : null, 1, c.code, c)));
  cars.forEach(m => objGroup.add(m)); V._cars = cars;
  buildWheels();
  ghostCar = makeCarMesh(G.team, null, 0.35, G.player && G.player.code, G.player); ghostCar.visible = false; objGroup.add(ghostCar);
  if (V.chGhost) { disposeGroup(V.chGhost); V.chGhost = null; }
  if (G.chal) { const ch = G.chal, tm = window.F1D.teamById(ch.tm); V.chGhost = makeCarMesh(tm, String(ch.n || ch.code || '').toUpperCase().slice(0, 8), 0.42, ch.code, ch.isMe ? { isMe: true, num: ch.num, helmet: ch.hel, driver: ch.n, code: ch.code } : { realCode: ch.code }); V.chGhost.visible = false; objGroup.add(V.chGhost); } // s23: the challenger's car, his livery + name tag
  buildStartGantry(T);
  cockpitBits = buildCockpit(G.team); camera.add(cockpitBits); tcamBits = buildCockpit(G.team); tcamBits.visible = false; sceneO.add(tcamBits); /* s32s: the T-cam interior is a second copy of the cockpit view's own bits (halo, wheel, hands, mirrors), the cockpit view itself is untouched */
  if (V.clCk) { camera.remove(V.clCk); V.clCk = null; } { const pc = G.player && G.player.classic; if (pc) { try { V.clCk = makeClassicCockpit(pc); V.clCk.visible = false; V.clCk.userData._lk = ''; camera.add(V.clCk); } catch (e) { console.warn('classic cockpit', e); V.clCk = null; } } } /* s30p: a classic car's own cockpit (classic3d makeClassicCockpit), cached per car */
  V.decor = null; // scenery built when we know the ground
  V.smooth = null;
};

function buildTrackLayers(T, sat) {
  disposeGroup(trackGroup); trackGroup = new THREE.Group(); sceneG.add(trackGroup); V._tg = trackGroup;
  const add = (geo, mat, order) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = order; m.frustumCulled = false; trackGroup.add(m); return m; };
  const vc = { vertexColors: true };
  const TH = V.theme || {};
  if (T.hf && !sat) { const tm = buildTerrain(T); trackGroup.add(tm); if (T.gx) { const bed = buildGround(T, tm, tm.material, (x, z) => [x / 50, -z / 50], 0.2); if (bed) trackGroup.add(bed); } } // s16: real elevation; s29s: + the road bed
  else if (T.hf && sat && satMesh && T.gx && satMesh.userData.uvAt) { const bed = buildGround(T, satMesh, satMesh.material, satMesh.userData.uvAt, 0.5); if (bed) trackGroup.add(bed); } /* s29s: the map ground's own road bed (the imagery mapped onto it) */
  const gl = groundLayers(T, HW, TH, sat, groundMat); gl.layers.forEach(([g, m, o]) => add(g, m, o));
  add(strip(T, -(HW + 0.45), HW + 0.45, '#f2f2f2', i => lowAt(T, i)), groundMat(Object.assign({ opacity: sat ? 0.9 : 1 }, vc)), 3); // white edge lines
  add(lineAttr(strip(T, -(HW - 0.25), HW - 0.25, i => (i >> 3) % 2 ? '#3b3c42' : '#393a40', i => lowAt(T, i)), T, -(HW - 0.25), HW - 0.25, i => lowAt(T, i)), groundMat(Object.assign({ opacity: sat ? 0.85 : 1 }, vc)), 4); // asphalt (s24d: + each vertex's distance from the racing line, for the dry line)
  // kerbs on corners: red / white blocks
  kerbLayers(T, HW, gl.D, groundMat).forEach(([g, m, o]) => add(g, m, o));
  if (TH.night) { const [g, m, o] = nightGlow(T, HW, gl.D, groundMat, TH.street ? 16 : 18); const pm = add(g, m, o); pm.userData.nightPool = 1; }
  trackGroup.traverse(o => { if (o !== trackGroup && o.material && o.material.color && o.renderOrder < 4.5 && o.renderOrder !== 4) { o.userData.nGround = 1; } }); /* s24c: darkened by the time of day in applyWx */
  wetAll(trackGroup); /* s24d: wet asphalt / kerbs / run-off shaders */
  // racing line hint: subtle rubbered dashes down the middle on straights? keep clean: centre dashes on start straight only
  // start / finish checkers + grid boxes
  const i0 = 0, x = T.X[i0], y = T.Y[i0], a = Math.atan2(T.TY[i0], T.TX[i0]);
  const cTex = canvasTex(64, 320, (c, w, h) => { const s = w / 2; for (let r = 0; r < 2; r++) for (let k = 0; k < 10; k++) { c.fillStyle = (r + k) % 2 ? '#111' : '#fff'; c.fillRect(r * s, k * (h / 10), s, h / 10); } });
  cTex.magFilter = THREE.NearestFilter;
  const sq = HW * 2 / 10;
  const startQ = new THREE.Mesh(new THREE.PlaneGeometry(sq * 2, HW * 2).rotateX(-Math.PI / 2), groundMat({ map: cTex }));
  startQ.position.set(x - Math.cos(a) * sq / 2, 0, y - Math.sin(a) * sq / 2); startQ.rotation.y = -a; startQ.renderOrder = 6; trackGroup.add(startQ);
  // grid boxes
  // s16: a grid box for every car (22), each exactly where the game lines the car up (2 m samples, 8 m per slot, staggered), following the straight
  const lineM = groundMat({ color: 0xffffff }), N = T.N, F = window.F1D, fx = F && F.TRACK_FIX && T.def && F.TRACK_FIX[T.def.id], gap = ((fx && fx.gridGap) || 8) / (T.step || 2), back = Math.round(14 / (T.step || 2)), lat = Math.min(HW * 0.45, 3.4);
  const nCars = (F && F.Game && F.Game.cars && F.Game.cars.length > 1) ? F.Game.cars.length : 22;
  for (let k = 0; k < nCars; k++) {
    const i = ((Math.round(-back - k * gap) % N) + N) % N, side = k % 2 ? 1 : -1, cx = T.X[i] - T.TY[i] * lat * side, cy = T.Y[i] + T.TX[i] * lat * side;
    const gb = new THREE.Group(); gb.position.set(cx, 0, cy); gb.rotation.y = -Math.atan2(T.TY[i], T.TX[i]); gb.renderOrder = 6;
    [[3.5, -1.15, 3, 0.25], [3.5, 1.15, 3, 0.25], [2.0, 0, 0.3, 2.55]].forEach(([px, pz, w, d]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), lineM); m.position.set(px, 0, pz); m.renderOrder = 6; gb.add(m);
    });
    trackGroup.add(gb);
  }
}

function nearDist2(T, x, y, stride) {
  let bd = 1e18; for (let i = 0; i < T.N; i += stride) { const dx = T.X[i] - x, dy = T.Y[i] - y, d = dx * dx + dy * dy; if (d < bd) bd = d; } return bd;
}
function buildDecor(T, sat) {
  // trees + grandstands, kept clear of the track; none on real-map ground (the imagery has its own world)
  const gr = new THREE.Group(); gr.name = 'decor';
  if (false) {
    let seed = (T.N * 7919) % 233280; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const pts = [], want = Math.min(420, Math.round(T.N * 0.45));
    for (let tries = 0; tries < want * 4 && pts.length < want; tries++) {
      const i = Math.floor(rnd() * T.N), side = rnd() < 0.5 ? -1 : 1, off = HW + 28 + rnd() * 140;
      const x = T.X[i] - T.TY[i] * off * side, y = T.Y[i] + T.TX[i] * off * side;
      if (nearDist2(T, x, y, 3) < (HW + 24) * (HW + 24)) continue;
      pts.push([x, y, 0.7 + rnd() * 0.8]);
    }
    const cone = new THREE.ConeGeometry(3.2, 11, 6).translate(0, 7.5, 0), trunk = new THREE.CylinderGeometry(0.5, 0.6, 2.4, 5).translate(0, 1.2, 0);
    const im1 = new THREE.InstancedMesh(cone, new THREE.MeshLambertMaterial({ color: 0x2d6b34 }), pts.length);
    const im2 = new THREE.InstancedMesh(trunk, new THREE.MeshLambertMaterial({ color: 0x5b3d22 }), pts.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    pts.forEach(([x, y, k], n) => { s.set(k, k * (0.8 + (n % 5) * 0.1), k); p.set(x, 0, y); m.compose(p, q, s); im1.setMatrixAt(n, m); im2.setMatrixAt(n, m); });
    gr.add(im1, im2);
    // grandstand beside the start straight (whichever side is clear)
    const crowd = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#5a5f6a'; c.fillRect(0, 0, w, h); const cols = ['#e10600', '#ffd400', '#fff', '#1e5bd8', '#ff8000', '#00a19c', '#111']; for (let i = 0; i < 900; i++) { c.fillStyle = cols[i % cols.length]; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }, true);
    for (const side of [1, -1]) {
      const off = HW + 16, len = 70, i = 4;
      const nx = -T.TY[i] * side, ny = T.TX[i] * side, cx = T.X[i] + nx * (off + 6), cy = T.Y[i] + ny * (off + 6);
      let clear = true; for (let k = -30; k <= 30; k += 10) { const ax = cx + T.TX[i] * k, ay = cy + T.TY[i] * k; if (nearDist2(T, ax, ay, 2) < (HW + 10) * (HW + 10)) clear = false; }
      if (!clear) continue;
      const stand = new THREE.Group();
      for (let r = 0; r < 4; r++) {
        const tex = crowd.clone(); tex.needsUpdate = true; tex.repeat.set(len / 20, 1);
        const step = new THREE.Mesh(new THREE.BoxGeometry(len, 2.2, 3), [new THREE.MeshLambertMaterial({ color: 0x8a8f99 }), new THREE.MeshLambertMaterial({ color: 0x8a8f99 }), new THREE.MeshLambertMaterial({ color: 0x9aa0aa }), new THREE.MeshLambertMaterial({ color: 0x9aa0aa }), new THREE.MeshLambertMaterial({ map: tex }), new THREE.MeshLambertMaterial({ map: tex })]);
        step.position.set(0, 1.1 + r * 2.2, r * 3 * 1); stand.add(step);
      }
      const a = Math.atan2(T.TY[i], T.TX[i]);
      stand.position.set(cx, 0, cy);
      // local +z must point away from the track
      stand.lookAt(cx + nx, 0, cy + ny); // local +z faces away from the track, length runs along it
      gr.add(stand); break;
    }
  }
  return gr;
}

function buildStartGantry(T) {
  const i = Math.min(3, T.N - 1), x = T.X[i], y = T.Y[i], a = Math.atan2(T.TY[i], T.TX[i]);
  const g = new THREE.Group(); g.position.set(x, 0, y); g.rotation.y = -a;
  const dark = new THREE.MeshLambertMaterial({ color: 0x1b1b20 });
  const GH = 12; const post = new THREE.BoxGeometry(0.8, GH + 0.5, 0.8);
  [-(HW + 2.2), HW + 2.2].forEach(z => { const m = new THREE.Mesh(post, dark); m.position.set(0, (GH + 0.5) / 2, z); g.add(m); });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.6, HW * 2 + 5.2), dark); beam.position.set(0, GH, 0); g.add(beam);
  const banner = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.4, HW * 2 + 2), new THREE.MeshLambertMaterial({ color: 0xe10600 })); banner.position.set(-0.75, GH + 1.6, 0); g.add(banner);
  gantryLights = [];
  for (let k = 0; k < 5; k++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), new THREE.MeshBasicMaterial({ color: 0x330000 }));
    m.position.set(-0.7, GH, (k - 2) * 1.3); g.add(m); gantryLights.push(m);
  }
  objGroup.add(g); liftAll(g, T, new Set());
}

// ---------- cars ----------
function tcamFor(car, team, code, dIdx) { /* s29m: the T-cam colour belongs to the seat (car3d tcamSeat): whoever sits in it, AI or him */ try { return team && team.id ? tcamSeat(team.id, dIdx) : null; } catch (e) { return null; } }
function makeCarMesh(team, label, alpha, code, car) {
  if (car && car.classic) { const g = makeClassicCar(car.classic, { alpha }); /* s30o: a classic car carries its own body, wheels and driver */
    if (alpha >= 1) { const shTex = V.shTex || (V.shTex = canvasTex(64, 128, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.setTransform(1, 0, 0, 2, 0, 0); c.fillStyle = gr; c.fillRect(0, 0, w, h / 2); }));
      const L = car.classic.m.L || 4.4, shm = new THREE.Mesh(new THREE.PlaneGeometry(L * 1.45, 3.4).rotateX(-Math.PI / 2), groundMat({ map: shTex })); shm.renderOrder = 7; shm.frustumCulled = false; sceneG.add(shm); g.userData.shadow = shm; }
    return g; }
  const dIdx = Math.max(0, (team.codes || []).indexOf(car && car.realCode || code)), tcam = tcamFor(car, team, code, dIdx);
  const g = makeDetailedCar(team, code || (team.codes || [])[0], dIdx, alpha, Object.assign({ wheels: alpha < 1, lodDist: car && car.isAI ? 100 : 140 }, tcam ? { tcam } : {}, car && car.isMe ? { num: car.num, helmet: car.helmet, name: car.driver, codeTxt: car.code, nat: car.netHuman && car.nat != null ? car.nat : window.F1D && window.F1D.playerNat ? window.F1D.playerNat() : '' } : {}));
  const tr = alpha < 1;
  // blob shadow (drawn in ground pass)
  if (!tr) {
    const shTex = V.shTex || (V.shTex = canvasTex(64, 128, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.setTransform(1, 0, 0, 2, 0, 0); c.fillStyle = gr; c.fillRect(0, 0, w, h / 2); }));
    const shm = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 3.6).rotateX(-Math.PI / 2), groundMat({ map: shTex }));
    shm.renderOrder = 7; shm.frustumCulled = false; sceneG.add(shm); g.userData.shadow = shm;
  }
  if (label) {
    const tex = canvasTex(128, 48, (c, w, h) => { c.fillStyle = 'rgba(0,0,0,.65)'; c.fillRect(0, 0, w, h); c.fillStyle = team.c1; c.fillRect(0, 0, 8, h); c.fillStyle = '#fff'; c.font = 'bold 32px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, w / 2 + 4, h / 2 + 2, w - 16); });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, sizeAttenuation: false })); sp.scale.set(0.085, 0.032, 1); sp.position.set(0, 4.2, 0); sp.renderOrder = 20; g.add(sp); g.userData.label = sp;
  }
  return g;
}

function buildCrew() { // 10 crew in team kit: 4 wheel guns, jacks front + rear, lollipop
  const g = new THREE.Group(), suitM = new THREE.MeshLambertMaterial({ color: '#cccccc' }), helm = new THREE.MeshLambertMaterial({ color: '#202020' }), gun = new THREE.MeshLambertMaterial({ color: '#111' });
  const body = new THREE.BoxGeometry(0.5, 0.9, 0.42), head = new THREE.SphereGeometry(0.2, 8, 6);
  const at = (x, z, kneel) => { const b = new THREE.Mesh(body, suitM); b.userData = { suit: 1, bob: 1, y0: kneel ? 0.45 : 0.75 }; b.position.set(x, b.userData.y0, z); g.add(b);
    const h = new THREE.Mesh(head, helm); h.position.set(0, 0.6, 0); b.add(h); const gg = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.15, 0.15), gun); gg.position.set(0, 0, z > 0 ? -0.3 : 0.3); b.add(gg); };
  for (const [x, z] of [[1.85, 1.35], [1.85, -1.35], [-2.0, 1.35], [-2.0, -1.35]]) at(x, z, true);
  at(3.6, 0, false); at(-3.6, 0, false); at(0.9, 1.6, false); at(-0.9, -1.7, false);
  const lp = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), gun); pole.position.y = 1.1; lp.add(pole);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.05, 16), new THREE.MeshBasicMaterial({ color: '#e10600' })); disc.rotation.z = Math.PI / 2; disc.position.y = 2.2; lp.add(disc); lp.position.set(5.2, 0, 0); g.add(lp);
  g.scale.set(CAR_SCALE, CAR_SCALE_Y, CAR_SCALE_Z); return g;
}
function buildGridMark() { /* s25d: grid box marker: a glowing outline of his box (car frame: +x forward) and an arrow above it */
  const g = new THREE.Group(), mats = [], mat = () => { const m = new THREE.MeshBasicMaterial({ color: 0xffd400, transparent: true, opacity: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }); mats.push(m); return m; };
  const bar = (lx, lz, x, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(lx, 0.04, lz), mat()); b.position.set(x, 0.06, z); g.add(b); };
  const L = 6.2, Wd = 2.6, t = 0.22; bar(t * 1.6, Wd, L / 2, 0); bar(t, Wd, -L / 2, 0); bar(L, t, 0, Wd / 2); bar(L, t, 0, -Wd / 2);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.1, 4), mat()); arrow.rotation.x = Math.PI; arrow.position.set(0, 2.7, 0); g.add(arrow);
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.9, 0.22), mats[mats.length - 1]); stem.position.set(0, 0.95, 0); arrow.add(stem); stem.position.set(0, -0.9, 0);
  g.userData = { mats, arrow }; g.renderOrder = 3; return g; }
function buildSC() { /* s31d4 (the player sent 4 photos of the real 2026 car: "rebuild it"): the 2026 FIA F1 safety car, a Mercedes-AMG GT Black Series-style coupe in F1 red
   with white and black graphics: CROWDSTRIKE on the doors and the tail, FIA SAFETY CAR on the tail, the F1 logo on the bonnet, an amber light bar on the roof,
   the big rear wing with green lights, black wheels. The body is lofted from cross-sections (long bonnet, cab set back, low fastback); the decals follow the body.
   Real metres, x forward, y up, z to the side. userData.leds[0..1] = the two halves of the roof bar (they flash alternately and glow). */
  const g = new THREE.Group(), Lm = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o || {})), Bm = c => new THREE.MeshBasicMaterial({ color: c });
  const RED = '#d4000a', red = Lm(RED), black = Lm('#0b0b0d'), carbon = Lm('#1a1b1e'), glass = Lm('#141a22'), chrome = Lm('#9aa0a8');
  const sm = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); }, lerp = (a, b, t) => a + (b - a) * t;
  const tab = (P, x) => { if (x >= P[0][0]) return P[0][1]; for (let k = 1; k < P.length; k++) if (x >= P[k][0]) { const t = (x - P[k][0]) / (P[k - 1][0] - P[k][0]), s = t * t * (3 - 2 * t); return lerp(P[k][1], P[k - 1][1], s); } return P[P.length - 1][1]; };
  const X0 = 2.28, X1 = -2.27, AF = 1.27, AR = -1.36, WR = 0.355; /* nose, tail, front / rear axle, wheel radius */
  const HW = [[2.28, 0.74], [2.1, 0.9], [1.7, 0.98], [1.27, 1.0], [0.7, 0.97], [-0.2, 0.95], [-0.9, 0.99], [-1.36, 1.01], [-1.9, 0.97], [-2.2, 0.86], [-2.27, 0.8]];
  const TOP = [[2.28, 0.56], [2.2, 0.64], [1.9, 0.7], [1.2, 0.77], [0.55, 0.84], [0.25, 0.88], [-0.6, 0.9], [-1.6, 0.93], [-2.05, 0.96], [-2.2, 0.92], [-2.27, 0.8]];
  const BOT = x => { let b = 0.16 + 0.06 * sm(1.9, 2.28, x) + 0.1 * sm(-1.95, -2.27, x); for (const a of [AF, AR]) { const d = Math.abs(x - a), R = 0.43; if (d < R) b = Math.max(b, 0.36 + Math.sqrt(R * R - d * d) * 0.98); } return b; };
  const NS = 64, NA = 48; /* stations along x, points around the section */
  const loft = (xs, fn, na, mat, col) => { const pos = [], uv = [], cl = [], idx = [], C = new THREE.Color();
    for (let i = 0; i < xs.length; i++) for (let j = 0; j <= na; j++) { const t = j / na, p = fn(xs[i], t); pos.push(xs[i], p[1], p[0]); uv.push(i / (xs.length - 1), t); if (col) { C.set(col(xs[i], p[1], p[0], t)); cl.push(C.r, C.g, C.b); } }
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (col) ge.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); ge.setIndex(idx); ge.computeVertexNormals();
    const m = new THREE.Mesh(ge, mat); g.add(m); return m; };
  const xsB = []; for (let i = 0; i <= NS; i++) { const u = i / NS; xsB.push(lerp(X0, X1, u)); }
  /* the body: red, with a black sill / lower edge and a black front splitter lip */
  const bump = (x, q) => { /* the front wings and rear haunches rise above the bonnet and the deck */ const fr = sm(0.35, 1.0, x) * (1 - sm(1.95, 2.25, x)), rr = sm(-0.5, -1.1, x) * (1 - sm(-1.75, -2.15, x)); return (0.06 * fr + 0.045 * rr) * Math.exp(-Math.pow((q - 0.8) / 0.16, 2)) + 0.03 * sm(0.45, 0.9, x) * (1 - sm(1.85, 2.2, x)) * Math.exp(-Math.pow(q / 0.3, 2)); }; /* + the bulge down the middle of the bonnet */
  const body = (x, t) => { const w = tab(HW, x), yt = tab(TOP, x), yb = BOT(x), sh = yb + (yt - yb) * 0.58;
    if (t < 0.18 || t > 0.82) { const k = (t < 0.5 ? t : 1 - t) / 0.18, sd = t < 0.5 ? -1 : 1; /* the side, sill to shoulder: widest low down, tucked in at the shoulder */ const f = k < 0.55 ? 0.9 + 0.1 * Math.sin(k / 0.55 * Math.PI / 2) : 1 - 0.07 * sm(0.55, 1, k); return [sd * w * f, yb + (sh - yb) * k]; }
    const k = (t - 0.5) / 0.32, q = Math.abs(k), z = Math.sign(k) * w * 0.93 * q; /* the top: shoulder to the crown */ return [z, sh + (yt - sh) * Math.pow(Math.max(0, 1 - Math.pow(q, 3.2)), 0.55) + bump(x, q)]; };
  const bodyY = (x, z) => { const w = tab(HW, x), yt = tab(TOP, x), yb = BOT(x), sh = yb + (yt - yb) * 0.58, q = Math.min(1, Math.abs(z) / (w * 0.93)); return sh + (yt - sh) * Math.pow(Math.max(0, 1 - Math.pow(q, 3.2)), 0.55) + bump(x, q); };
  loft(xsB, body, NA, Lm('#ffffff', { vertexColors: true }), (x, y, z, t) => (y < BOT(x) + 0.08 || (x > 2.12 && y < BOT(x) + 0.13)) ? '#0b0b0d' : RED);
  for (const xc of [X0, X1]) { /* nose and tail caps */ const pos = [], cl = [], idx = [], C = new THREE.Color(), yb = BOT(xc), yt = tab(TOP, xc); pos.push(xc, (yb + yt) / 2, 0); C.set(xc > 0 ? '#0b0b0d' : RED); cl.push(C.r, C.g, C.b);
    for (let j = 0; j <= NA; j++) { const p = body(xc, j / NA); pos.push(xc, p[1], p[0]); C.set(p[1] < yb + 0.09 ? '#0b0b0d' : RED); cl.push(C.r, C.g, C.b); if (j) idx.push(0, j, j + 1); }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ge.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); ge.setIndex(idx); ge.computeVertexNormals(); g.add(new THREE.Mesh(ge, Lm('#ffffff', { vertexColors: true, side: THREE.DoubleSide }))); }
  /* underbody + inner wheel houses */
  { const ub = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.06, 1.8), black); ub.position.set(0, 0.2, 0); g.add(ub);
    for (const a of [AF, AR]) { const wh = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.36, 1.62), black); wh.position.set(a, 0.5, 0); g.add(wh); } }
  /* greenhouse: windscreen, side windows, the fastback rear window; red roof panel and A/C pillars */
  const GX0 = 0.3, GX1 = -1.98, xsG = []; for (let i = 0; i <= 44; i++) xsG.push(lerp(GX0, GX1, i / 44));
  const ROOF = [[0.3, 0.9], [0.05, 1.08], [-0.25, 1.22], [-0.6, 1.27], [-0.95, 1.25], [-1.35, 1.13], [-1.7, 1.03], [-1.98, 0.96]];
  const belt = x => tab(TOP, x) - 0.005, gw = x => tab(HW, x) * (0.78 - 0.08 * sm(-1.2, -1.98, x)) * (0.9 + 0.1 * sm(0.3, -0.2, x));
  const gh = (x, t) => { const b = belt(x), r = Math.max(b + 0.005, tab(ROOF, x)), w = gw(x), a = (t - 0.5) * Math.PI, s = Math.sin(a), c = Math.cos(a);
    const k = Math.min(1, Math.abs(s)), z = Math.sign(s) * w * Math.pow(k, 0.55) * (1 - 0.32 * (1 - k)), y = b + (r - b) * Math.pow(Math.max(0, c), 0.42); return [z, y]; };
  loft(xsG, gh, 36, Lm('#ffffff', { vertexColors: true }), (x, y, z, t) => { const w = gw(x), r = tab(ROOF, x); const roof = Math.abs(z) < w * 0.55 && x < -0.1 && x > -1.2 && y > r - 0.1; const pillarA = x > 0.02 && x < 0.3 && Math.abs(z) > w * 0.78; const pillarC = x < -1.25 && Math.abs(z) > w * 0.6 && y < r - 0.02 && x > -1.9 && Math.abs(z) > w * (0.6 + 0.25 * sm(-1.25, -1.9, x)); return roof || pillarA || pillarC ? RED : '#141a22'; });
  /* decals that follow the body: a patch over x0..x1, y0..y1 on a side (sd = +-1), or over x0..x1, z0..z1 on top */
  const sideZ = (x, y) => { let lo = 0.5, hi = 0.18; for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2, p = body(x, m); if (p[1] > y) lo = m; else hi = m; } return Math.abs(body(x, (lo + hi) / 2)[0]); };
  const patch = (tex, x0, x1, a0, a1, f, nx, ny) => { const pos = [], uv = [], idx = []; for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const u = i / nx, v = j / ny, p = f(lerp(x0, x1, u), lerp(a0, a1, v)); pos.push(p[0], p[1], p[2]); uv.push(u, v); }
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = i * (ny + 1) + j, b = a + ny + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); ge.setIndex(idx); ge.computeVertexNormals();
    const m = new THREE.Mesh(ge, new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })); g.add(m); return m; };
  const canvas = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); c.clearRect(0, 0, w, h); draw(c, w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const font = (c, px, wt) => { c.font = (wt || 'bold') + ' ' + px + 'px Titillium Web, Arial, sans-serif'; };
  const falcon = (c, x, y, s) => { c.save(); c.translate(x, y); c.scale(s, s); c.beginPath(); c.moveTo(-40, -6); c.quadraticCurveTo(-8, -26, 40, -22); c.quadraticCurveTo(10, -14, 6, -4); c.quadraticCurveTo(26, -2, 38, 10); c.quadraticCurveTo(10, 4, -2, 10); c.quadraticCurveTo(-14, 2, -40, -6); c.fill(); c.restore(); };
  /* the side: a white swoosh from the front wheel to the rear haunch over a black lower sweep; on the door CROWDSTRIKE (with the falcon) and SAFETY CAR */
  const sideTex = canvas(1024, 128, (c, W, H) => { /* u: 0 = rear .. 1 = front, as seen on the car's right side; v: 0 = top .. 1 = bottom */
    c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(1024, 52); c.bezierCurveTo(700, 40, 380, 74, 0, 20); c.lineTo(0, 30); c.bezierCurveTo(380, 84, 700, 50, 1024, 60); c.closePath(); c.fill();
    c.fillStyle = '#0b0b0d'; c.beginPath(); c.moveTo(940, 128); c.bezierCurveTo(700, 92, 380, 116, 0, 70); c.lineTo(0, 128); c.closePath(); c.fill(); });
  const doorTex = canvas(512, 160, (c) => { c.fillStyle = '#ffffff'; font(c, 52, '900'); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('CROWDSTRIKE', 96, 54); falcon(c, 52, 52, 0.85);
    font(c, 40, 'bold'); c.textAlign = 'center'; c.fillText('SAFETY CAR', 256, 124); });
  const onSide = (sd, x, y) => [x, y, sd * (sideZ(x, y) + 0.006)];
  for (const sd of [1, -1]) { /* the texture's u runs rear -> front on the right side (+z) and front -> rear on the left, so both read the right way round */
    const xa = sd > 0 ? -2.1 : 1.95, xb = sd > 0 ? 1.95 : -2.1;
    patch(sideTex, xa, xb, 0, 1, (x, v) => { const yt = BOT(x) + (tab(TOP, x) - BOT(x)) * 0.58 - 0.012, ylo = Math.max(BOT(x) + 0.03, 0.3), y = lerp(Math.min(yt - 0.02, ylo), yt, v); return onSide(sd, x, y); }, 48, 4);
    patch(doorTex, sd > 0 ? -0.82 : 0.62, sd > 0 ? 0.62 : -0.82, 0.42, 0.68, (x, y) => onSide(sd, x, y), 16, 4); }
  /* bonnet: the F1 logo and the black vents of the Black Series */
  const hoodTex = canvas(512, 512, (c) => { /* canvas x = along the bonnet (left = the nose), canvas y = across it (top = the right side): the F1 logo at the nose, CROWDSTRIKE across it, the Black Series' carbon vent */
    c.fillStyle = '#121214'; c.beginPath(); c.moveTo(300, 200); c.lineTo(470, 186); c.lineTo(470, 326); c.lineTo(300, 312); c.closePath(); c.fill();
    c.strokeStyle = '#2a2b2f'; c.lineWidth = 3; for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(318 + k * 26, 204 - k * 2); c.lineTo(318 + k * 26, 308 + k * 2); c.stroke(); }
    c.save(); c.translate(70, 256); c.rotate(Math.PI / 2); c.fillStyle = '#ffffff'; font(c, 64, '900 italic'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('F1', 0, 0); c.restore();
    c.save(); c.translate(190, 256); c.rotate(Math.PI / 2); c.fillStyle = '#ffffff'; font(c, 40, '900'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('CROWDSTRIKE', 14, 0); falcon(c, -150, -2, 0.5); c.restore(); });
  patch(hoodTex, 2.12, 0.42, -0.62, 0.62, (x, z) => [x, bodyY(x, z) + 0.008, z], 20, 12);
  /* the tail: FIA SAFETY CAR + CROWDSTRIKE across the rear panel */
  const rearTex = canvas(512, 160, (c) => { c.fillStyle = '#ffffff'; font(c, 46, '900'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('FIA SAFETY CAR', 256, 50); font(c, 30, 'bold'); c.fillText('CROWDSTRIKE', 280, 118); falcon(c, 150, 116, 0.55); });
  { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.39), new THREE.MeshLambertMaterial({ map: rearTex, transparent: true, depthWrite: false })); p.position.set(X1 - 0.012, 0.62, 0); p.rotation.y = -Math.PI / 2; g.add(p); }
  /* front: the big Panamericana grille (wider at the bottom, vertical chrome slats, the star), the SAFETY CAR plate, big black side intakes, a carbon splitter,
     slim swept-back LED headlights (an unlit material, so they glow) */
  { const sh = new THREE.Shape(); sh.moveTo(-0.43, 0.25); sh.lineTo(0.43, 0.25); sh.lineTo(0.37, 0.56); sh.quadraticCurveTo(0, 0.6, -0.37, 0.56); sh.closePath();
    const gge = new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false }); gge.rotateY(Math.PI / 2); const gm = new THREE.Mesh(gge, black); gm.position.set(X0 - 0.07, 0, 0); g.add(gm);
    for (let k = -7; k <= 7; k++) { const z = k * 0.052, top = 0.56 - 0.04 * (k / 7) * (k / 7), bot = 0.25, hb = top - bot - 0.03; const sl = new THREE.Mesh(new THREE.BoxGeometry(0.02, hb, 0.012), chrome); sl.position.set(X0 + 0.04, bot + 0.015 + hb / 2, z * (1 - 0.0 * k)); g.add(sl); }
    const star = new THREE.Group(); star.add(new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.011, 6, 24), chrome)); for (let k = 0; k < 3; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.085, 0.012), chrome); sp.position.set(Math.sin(k * 2.094) * 0.042, Math.cos(k * 2.094) * 0.042, 0); sp.rotation.z = -k * 2.094; star.add(sp); }
    star.rotation.y = Math.PI / 2; star.position.set(X0 + 0.055, 0.42, 0); g.add(star);
    const plT = canvas(256, 48, (c) => { c.fillStyle = '#0b0b0d'; c.fillRect(0, 0, 256, 48); c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.strokeRect(3, 3, 250, 42); c.fillStyle = '#ffffff'; font(c, 30, 'bold'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SAFETY CAR', 128, 25); });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.075), new THREE.MeshBasicMaterial({ map: plT })); pl.rotation.y = Math.PI / 2; pl.position.set(X0 + 0.035, 0.205, 0); g.add(pl);
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 1.62), carbon); sp.position.set(X0 - 0.06, 0.15, 0); g.add(sp);
    for (const sd of [1, -1]) { const is = new THREE.Shape(); is.moveTo(0, 0); is.lineTo(0.34, 0); is.lineTo(0.32, 0.2); is.lineTo(0.05, 0.27); is.closePath(); const ige = new THREE.ExtrudeGeometry(is, { depth: 0.08, bevelEnabled: false }); ige.rotateY(Math.PI / 2);
      const im = new THREE.Mesh(ige, black); im.scale.set(1, 1, sd > 0 ? 1 : -1); im.scale.x = 0.95; im.position.set(X0 - 0.15, 0.19, sd * 0.8); g.add(im);
      for (let k = 0; k < 3; k++) { const fn = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, 0.26), carbon); fn.position.set(X0 - 0.06, 0.25 + k * 0.06, sd * 0.64); g.add(fn); } } }
  const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.12), Bm('#ff9a00')); f1.position.set(X0 + 0.05, 0.3, 0.3); g.add(f1); /* strobes in the grille */
  const f2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.12), Bm('#ff9a00')); f2.position.set(X0 + 0.05, 0.3, -0.3); g.add(f2);
  /* headlights: slim, swept back along the corner of the nose, a dark lens with the LED daytime light strips */
  const hlT = canvas(256, 64, (c) => { c.fillStyle = '#1b1f26'; c.beginPath(); c.moveTo(0, 8); c.lineTo(256, 20); c.lineTo(256, 56); c.lineTo(0, 40); c.closePath(); c.fill();
    c.fillStyle = '#f4f8ff'; c.fillRect(8, 12, 238, 6); c.fillRect(8, 12, 6, 24); c.fillStyle = '#9fc3ff'; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(70 + k * 50, 36, 9, 0, 7); c.fill(); } });
  const hlM = new THREE.MeshBasicMaterial({ map: hlT, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 });
  for (const sd of [1, -1]) { const pos = [], uv = [], idx = [], NX = 10, NY = 3; for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) { const u = i / NX, vv = j / NY, x = lerp(X0 - 0.02, 1.86, u), tt = sd > 0 ? lerp(0.79, 0.85, vv) + 0.03 * u : lerp(0.21, 0.15, vv) - 0.03 * u, p = body(x, tt); pos.push(x, p[1] + 0.004, p[0] * 1.01); uv.push(u, 1 - vv); }
    for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) { const a2 = i * (NY + 1) + j, b2 = a2 + NY + 1; idx.push(a2, b2, a2 + 1, b2, b2 + 1, a2 + 1); }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); ge.setIndex(idx); g.add(new THREE.Mesh(ge, hlM)); }
  /* roof: the amber light bar (two halves) on a black base */
  const RY = tab(ROOF, -0.55); { const base = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 1.12), black); base.position.set(-0.5, RY + 0.03, 0); g.add(base); }
  const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.075, 0.5), Bm('#ff9a00')); l1.position.set(-0.5, RY + 0.09, 0.27); g.add(l1);
  const l2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.075, 0.5), Bm('#ff9a00')); l2.position.set(-0.5, RY + 0.09, -0.27); g.add(l2);
  { const cap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 1.06), Lm('#2b2f36')); cap.position.set(-0.5, RY + 0.135, 0); g.add(cap); }
  /* rear: the big two-element wing on swan-neck pillars (green lights in its endplates), thin LED tail lights, diffuser, four tailpipes */
  { const wy = 1.24; for (const sd of [1, -1]) { const up = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.04), carbon); up.position.set(-2.02, wy - 0.15, sd * 0.42); up.rotation.z = -0.25; g.add(up);
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.22, 0.025), carbon); ep.position.set(-2.12, wy - 0.02, sd * 0.94); g.add(ep);
      const gl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.03), Bm('#18e04a')); gl.position.set(-2.36, wy - 0.02, sd * 0.94); g.add(gl); }
    const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.035, 1.86), carbon); w1.position.set(-2.1, wy, 0); w1.rotation.z = 0.1; g.add(w1);
    const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 1.86), carbon); w2.position.set(-2.32, wy + 0.08, 0); w2.rotation.z = 0.32; g.add(w2);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 1.5), Bm('#d0001a')); tl.position.set(X1 - 0.005, 0.83, 0); g.add(tl);
    for (const sd of [1, -1]) { const tc = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.22), Bm('#d0001a')); tc.position.set(X1 + 0.02, 0.8, sd * 0.66); g.add(tc); }
    const df = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 1.7), carbon); df.position.set(-2.12, 0.24, 0); g.add(df);
    for (let k = -3; k <= 3; k++) { const fin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.015), black); fin.position.set(-2.14, 0.25, k * 0.2); g.add(fin); }
    for (const z of [-0.62, -0.5, 0.5, 0.62]) { const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 12).rotateZ(Math.PI / 2), chrome); ex.position.set(-2.27, 0.3, z); g.add(ex); } }
  /* wheels: black forged rims (spokes), tyres, yellow calipers behind them */
  const tg = new THREE.CylinderGeometry(WR, WR, 0.3, 22).rotateX(Math.PI / 2), rg = new THREE.CylinderGeometry(0.26, 0.26, 0.302, 18).rotateX(Math.PI / 2), tm = Lm('#121212'), rm = Lm('#1d1e21'), sk = Lm('#2e3035');
  for (const [wx, wz] of [[AF, 0.83], [AF, -0.83], [AR, 0.84], [AR, -0.84]]) { const w = new THREE.Mesh(tg, tm); w.position.set(wx, WR, wz); g.add(w); const r = new THREE.Mesh(rg, rm); r.position.set(wx, WR, wz + Math.sign(wz) * 0.004); g.add(r);
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2, s = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.22, 0.02), sk); s.position.set(wx + Math.sin(a) * 0.12, WR + Math.cos(a) * 0.12, wz + Math.sign(wz) * 0.155); s.rotation.z = -a; g.add(s); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 10).rotateX(Math.PI / 2), sk); hub.position.set(wx, WR, wz + Math.sign(wz) * 0.16); g.add(hub);
    const ca = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.04), Lm('#f2c200')); ca.position.set(wx + 0.14, WR + 0.14, wz + Math.sign(wz) * 0.12); ca.rotation.z = -0.6; g.add(ca); }
  /* mirrors (red caps, black arms) */
  for (const sd of [1, -1]) { const zb = sideZ(0.12, 0.84); const mi = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.085, 0.17), red); mi.position.set(0.1, 0.93, sd * (zb + 0.1)); g.add(mi); const ar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.14), black); ar.position.set(0.12, 0.88, sd * (zb + 0.01)); g.add(ar); }
  const leds = [l1, l2, f1, f2];
  g.userData.l1 = l1; g.userData.l2 = l2; g.userData.leds = leds; return g;
}
function placeCar(m, x, y, h, z = 0, roll = 0, pitch = 0, lift = 0) { m.position.set(x, z + lift, y); m.rotation.order = 'YXZ'; m.rotation.y = -h; m.rotation.x = roll; m.rotation.z = pitch; if (m.userData.shadow) { const s = m.userData.shadow; s.position.set(x, z + 0.02, y); s.rotation.order = 'YXZ'; s.rotation.y = -h; s.rotation.x = roll; s.rotation.z = pitch; s.visible = lift < 0.3; } } // s18: pitch on slopes; the shadow lies on the surface (banking too)
const hAt = (T, x, y) => (window.F1D && window.F1D.hAt && T && T.hf ? window.F1D.hAt(T, x, y) : 0), hTer = (T, x, y, l) => (window.F1D && window.F1D.hTer && T && T.hf ? window.F1D.hTer(T, x, y, l) : hAt(T, x, y)), hDec = (T, x, y) => hTer(T, x, y, 'd'), hGnd = (T, x, y) => hTer(T, x, y, 'g'), heAt = (T, c) => (T && T.HE && window.F1D.heAt ? window.F1D.heAt(T, c) : 0); // s16: real elevation
const zNear = (T, x, y) => { const F = window.F1D; if (F && F.gndCands && T && T.gx) { const n = F.gndCands(T, x, y); if (n) { let b = 0; for (let s = 1; s < n; s++) if (Math.abs(T.gx.cl[s]) < Math.abs(T.gx.cl[b])) b = s; return F.surfZ(T, T.gx.ci[b], x, y); } } return hAt(T, x, y); }; /* s29s: the road surface (with banking) under a point that has no lap index (ghosts, grid mark) */
const zAt = (T, c) => (window.F1D && window.F1D.surfZ ? window.F1D.surfZ(T, c.idx, c.x, c.y) : zAt0(T, c) + heAt(T, c)); // s18: the drivable surface (land + banking/bridge) under the car itself
// s18: a car's pose on the surface: height under its centre, pitch from its axles (±1.8 m), roll from its sides (±0.8 m) — glued to the road on hills, crests and banking
let _poseF = 0; const _sz = (T, i, x, y) => window.F1D.surfZ(T, i, x, y);
function onKerb(T, c) { // s24a: wheels over the white line on a cornering kerb (cockpit buzz only there)
  if (!T || !T.X) return false; const n = ((c.idx % T.N) + T.N) % T.N, K = T.K || T.Kc; if (K && Math.abs(K[n]) < 0.004) return false;
  const lat = Math.abs((c.x - T.X[n]) * -T.TY[n] + (c.y - T.Y[n]) * T.TX[n]), hw = T.HW || HW; return lat > hw - 1.0 && lat < hw + 2.0; }
function carPose(T, c) { if (c._poseF === _poseF && c._pose) return c._pose; const p = c._pose || (c._pose = { z: 0, pitch: 0, roll: 0 }); c._poseF = _poseF;
  if (!T || !window.F1D || !window.F1D.surfZ) { p.z = 0; p.pitch = 0; p.roll = rollAt(T, c); return p; }
  const fx = Math.cos(c.h), fy = Math.sin(c.h), i = c.idx, st = T.step || 2, n = ((i % T.N) + T.N) % T.N, dir = fx * T.TX[n] + fy * T.TY[n] >= 0 ? 1 : -1, di = Math.max(1, Math.round(1.8 / st));
  if (!T.hf && !T.Z) { p.z = _sz(T, i, c.x, c.y); p.pitch = 0; p.roll = 0; return p; }
  /* s29s: the car stands on its four tyres: each contact patch (front axle +1.62 m, rear -1.78 m, +-0.8 m across) reads the one surface height, and the body is the
     plane through them (it used the height under its centre, raised to the average of two points 1.8 m ahead/behind: up to ~5 cm in the air over a crest) */
  const ka = Math.max(1, Math.round(1.62 / st)), kb = Math.max(1, Math.round(1.78 / st)), WX = WHEELS[0][0] * CAR_SCALE, WR = -WHEELS[2][0] * CAR_SCALE, WZ = 0.8;
  const pt = (k, ax, sd) => _sz(T, i + dir * k, c.x + fx * ax - fy * sd, c.y + fy * ax + fx * sd);
  const zFL = pt(ka, WX, -WZ), zFR = pt(ka, WX, WZ), zRL = pt(-kb, -WR, -WZ), zRR = pt(-kb, -WR, WZ), zF = (zFL + zFR) / 2, zB = (zRL + zRR) / 2;
  p.z = zB + (zF - zB) * WR / (WX + WR); p.pitch = Math.atan2(zF - zB, WX + WR); p.roll = -Math.atan2((zFR + zRR) / 2 - (zFL + zRL) / 2, 2 * WZ);
  const zf = zF, zr = zB, zR = (zFR + zRR) / 2, zL = (zFL + zRL) / 2;
  const F = window.F1D; if (F.carLaneZ && c.pitS) { const lz = F.carLaneZ(T, c); if (lz) { const dd = ((i % T.N) + T.N) % T.N > T.N / 2 ? (i % T.N) - T.N : i % T.N, l1 = F.laneZd(dd + dir * di), l2 = F.laneZd(dd - dir * di); p.z += lz; const zf2 = zf + l1, zr2 = zr + l2; p.z = Math.max(p.z, (zf2 + zr2) / 2); p.pitch = Math.atan2(zf2 - zr2, 3.6); p.roll = -Math.atan2(zR - zL, 1.6); return p; } } // s19: in the pit-exit tunnel
  return p; }
/* s29v (the player 10:20 PM Nov 4 on s29t: "Literally nothing changed", "every hill is still bouncy"; his s29t video, Interlagos cockpit): the onboard view was bolted to the car's
   own pitch (the slope under its 3.4 m wheelbase). Over Interlagos' hills that swung the camera 12-13 deg each lap, the horizon travelled ~27% of the screen height up and down
   (most of the window between the halo and the dash), and at the foot of every climb the road filled the view up to the halo. A driver's eyes look where the road goes, so the
   view now pitches with the road's average slope over the next CK_PD m, only CK_PA of it, through a slower critically damped spring (CK_PW /s). Same at every frame rate. */
/* s29w (the player 3:39 AM Nov 5 on s29v: "bouncing much much less but ... when going uphill I can't see shit only at 2 turns"): s29v pitched the onboard view with only 40% of
   the road's slope, so on every Interlagos climb (8-11%) the road ahead rose 3-4 deg above its flat-road place and filled the window between the dash and the halo hoop (no
   horizon, no corner, nothing ahead), and over the crest the view looked into the sky / the track two corners away. A driver's eyes look along the road: the view now aims at
   where the road goes, ~0.5-1.4 s ahead (several look points, so a crest or a dip turns the view early and smoothly), with CK_PA of that angle on the same slow critically
   damped spring, so the road always sits in the window where it sits on the flat. Only the nod's speed is filtered, never where the road is. */
const CK_PA = 0.5, CK_PT = 1.0, CK_PD0 = 28, CK_PD1 = 70, CK_PW = 3.6, CK_PK = [[0.5, 0.15], [0.8, 0.3], [1.1, 0.35], [1.4, 0.2]], CK_SEE = [20, 35, 50, 70, 95, 125, 160], CK_TOP = 0.056;
/* CK_SEE / CK_TOP: and never so low that a climbing road ahead (up to 160 m) rises more than CK_TOP rad (~3.2 deg) above where it would sit on the flat: the halo hoop is ~4.9 deg
   above the flat horizon in the Real view, so the climb stays in sight under it (at the foot of Subida dos Boxes and the Ferradura climb it was hidden behind the hoop) */
function ckPitch(T, c, ps) { const F = window.F1D; if (!T || !F || !F.surfZ || (!T.hf && !T.Z) || c.pitS || !T.TX) return 0.6 * (ps.pitch || 0);
  const N = T.N, st = T.step || 2, i = ((c.idx % N) + N) % N, dir = Math.cos(c.h) * T.TX[i] + Math.sin(c.h) * T.TY[i] >= 0 ? 1 : -1;
  const D = Math.max(CK_PD0, Math.min(CK_PD1, Math.abs(c.speed || 0) * CK_PT));
  const al = Math.max(-st, Math.min(st, (c.x - T.X[i]) * T.TX[i] + (c.y - T.Y[i]) * T.TY[i])), z0 = F.surfZ(T, i, T.X[i] + T.TX[i] * al, T.Y[i] + T.TY[i] * al);
  const zk = d => { const k = Math.max(1, Math.round(d / st)), j = (((i + dir * k) % N) + N) % N; return [F.surfZ(T, j, T.X[j] + T.TX[j] * al, T.Y[j] + T.TY[j] * al), k * st]; };
  let s = 0, ws = 0; for (const [f, w] of CK_PK) { const [z1, d] = zk(D * f), a = Math.atan2(z1 - z0, d); if (isFinite(a)) { s += w * a; ws += w; } }
  let tp = CK_PA * (ws ? s / ws : 0);
  { const fx = Math.cos(c.h), fy = Math.sin(c.h); for (const d0 of CK_SEE) { const k = Math.max(1, Math.round(d0 / st)), j = (((i + dir * k) % N) + N) % N, dx = T.X[j] - c.x, dy = T.Y[j] - c.y, f = dx * fx + dy * fy, sd = -dx * fy + dy * fx;
    if (f < 12 || Math.abs(sd) > 0.9 * f) continue; /* only road that is in the picture; its height on screen goes with its depth (forward distance), not its distance along the lap */
    const z1 = F.surfZ(T, j, T.X[j] + T.TX[j] * al, T.Y[j] + T.TY[j] * al), a = Math.atan2(z1 - z0, f) - Math.atan2(CK_EYE, f) + Math.atan2(CK_EYE, 160); if (isFinite(a) && a - CK_TOP > tp) tp = a - CK_TOP; } }
  return Math.max(-0.3, Math.min(0.3, tp)); }
const zAt0 = (T, c) => { if (!T.Z) return 0; const i = c.idx, z = T.Z[i] || 0; if (!T.BS || !T.BS[i]) return z; const lat = (c.x - T.X[i]) * -T.TY[i] + (c.y - T.Y[i]) * T.TX[i]; return Math.max(0, z + lat * T.BS[i]); }; // s13: on a banked corner the height follows the slope
const rollAt = (T, c) => (T.BS && T.BS[c.idx] ? -Math.atan(T.BS[c.idx]) : 0);
const _eul = new THREE.Euler(0, 0, 0, 'YXZ');
let CK_EYE = 0.97, CK_HFOV = 84, CK_HZ = 0.35, CK_WW = 0.45, CK_WTOP = 0.43, CK_HOOP = 0.79, CK_RIM = 0.41; /* s29w: horizon 0.33 -> 0.35 from the top and the halo hoop's lower edge 0.775 -> 0.79 from the bottom: ~6 deg of view above the flat horizon instead of ~4.9, so a climb (Interlagos: Ferradura, Subida dos Boxes) shows its top and what comes after it under the hoop */ /* s29q (the player 3:20 AM Nov 4 at Interlagos: "I can't see shit in cockpit mode"; 3:46 "that whole track"): the road strip between the horizon and the
   wheel/dash was ~17% of the screen and the turned wheel's hands and sleeves covered it in every corner (Interlagos: steering > 0.4 in about half the lap). Real now looks a
   touch lower (horizon 0.37 -> 0.33 from the top), the wheel sits lower and a little smaller (top 0.485 -> 0.43, width 0.47 -> 0.45) and the dash rim is lower
   (0.455 -> 0.41): the strip is ~24% of the screen height; the halo hoop, pillar and mirrors are where they were */ /* s29d Real cockpit: eye height, horizontal lens, horizon from the top, wheel width and wheel top (screen fractions); s29e: game-cam layout, halo hoop lower edge and cockpit rim (fractions from the bottom) */
/* s29h: the wheel's small team-colour accents (handle line + stitching): the suit's panel colour, or the first light-enough team colour (a black kit still gets a visible line) */
function ckAccent(team) { const lum = v => { const m = /^#?([0-9a-f]{6})$/i.exec(String(v || '').trim()); if (!m) return -1; const n = parseInt(m[1], 16); return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; };
  let lv = {}, k = []; try { lv = liveryFor(team) || {}; k = kit(team) || []; } catch (e) { }
  for (const v of [k[1], lv.stripe, k[2], k[0], lv.body]) if (lum(v) > 0.3) return v; return '#c8ccce'; }
/* s30k (the player on s30j: "when I'm in cockpit mode it jumps like crazy" at the AVUS banking): on a steep banking (any slope over 0.6, i.e. only AVUS's 43 deg) the cockpit view tilts CK_BK of the bank and the T-cam CK_BT, through a spring of CK_BW /s; every other track's banking still tilts the view in full */
const CK_BK = 0.45, CK_BT = 0.5, CK_BW = 4.2;
function ckBankK(T, mode) { if (!T || !T.BS) return 1; if (T._ckBm == null || T._ckBs !== T.BS) { let m = 0; for (let i = 0; i < T.N; i++) m = Math.max(m, Math.abs(T.BS[i] || 0)); T._ckBm = m; T._ckBs = T.BS; } return T._ckBm > 0.6 ? (mode === 'tcam' ? CK_BT : CK_BK) : 1; }
const CK_ROLL = 0.03; /* s29q: max onboard roll from a road's sideways slope (rad, ~1.7 deg) on top of real banking */
let CK_KNEE = 0.4, CK_CAP = 0.62, CK_RISE = 0.092, /* s29q: was 0.45 / 0.7 / 0.105: the wheel still turns (to ~36 deg at lock) but dips sooner, so the hands stay at the straight wheel's top line */ CK_PTS = [[0.098, 0.089], [0.137, 0.079], [0.157, 0.059], [0.167, 0.035], [0.168, -0.04], [0.16, -0.098], [0.17, 0.058], [0.19, 0.044], [0.2, 0.018], [0.196, -0.05]]; /* s29h: highest allowed point of the turned Real wheel (wheel metres; its straight top is 0.089) and the rim / handle / hand points checked (x mirrored) */
const HM_SIGN = -1; /* s29c: head offset sign vs the yaw rate (checked in the corner test: the head leans to the outside) */

function buildCockpit(team) {
  // s17: what the driver sees, attached to the camera — a 2026-style steering wheel (carbon, grips, centre screen, shift lights,
  // labelled rotaries and buttons, paddles behind), the halo with its centre pillar, and the mirrors.
  const g = new THREE.Group(); g.visible = false;
  const bm = (c, o) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, o || {}));
  const carbon = bm(0x17171a), dark = bm(0x0b0b0c);
  const weave = (c, cell, a) => { const p = document.createElement('canvas'); p.width = p.height = cell * 2; const q = p.getContext('2d'); q.fillStyle = 'rgba(255,255,255,' + a + ')'; q.fillRect(0, 0, cell, cell); q.fillRect(cell, cell, cell, cell); return c.createPattern(p, 'repeat'); }; /* s29e: carbon weave as one pattern fill */
  const W = 0.32, H = 0.2; // wheel face, metres
  // face texture: silhouette + carbon + grips + labelled controls (drawn once)
  const fc = document.createElement('canvas'); fc.width = 640; fc.height = 400; const x = fc.getContext('2d');
  const sx = v => (v / W + 0.5) * 640, sy = v => (0.5 - v / H) * 400;
  const outline = () => { x.beginPath(); x.moveTo(sx(-0.105), sy(0.085)); x.lineTo(sx(0.105), sy(0.085)); x.quadraticCurveTo(sx(0.128), sy(0.083), sx(0.135), sy(0.065));
    x.lineTo(sx(0.158), sy(0.02)); x.quadraticCurveTo(sx(0.163), sy(-0.06), sx(0.14), sy(-0.095)); x.lineTo(sx(0.112), sy(-0.095)); x.quadraticCurveTo(sx(0.1), sy(-0.06), sx(0.075), sy(-0.062));
    x.lineTo(sx(-0.075), sy(-0.062)); x.quadraticCurveTo(sx(-0.1), sy(-0.06), sx(-0.112), sy(-0.095)); x.lineTo(sx(-0.14), sy(-0.095)); x.quadraticCurveTo(sx(-0.163), sy(-0.06), sx(-0.158), sy(0.02));
    x.lineTo(sx(-0.135), sy(0.065)); x.quadraticCurveTo(sx(-0.128), sy(0.083), sx(-0.105), sy(0.085)); x.closePath(); };
  outline(); x.save(); x.clip();
  x.fillStyle = '#1b1b1f'; x.fillRect(0, 0, 640, 400);
  for (let yy = 0; yy < 400; yy += 6) for (let xx = (yy / 6) % 2 ? 0 : 6; xx < 640; xx += 12) { x.fillStyle = 'rgba(255,255,255,.035)'; x.fillRect(xx, yy, 6, 6); } // carbon weave
  // grips (rubber)
  const grip = (s) => { x.fillStyle = '#0c0c0d'; x.beginPath(); x.moveTo(sx(s * 0.118), sy(0.06)); x.lineTo(sx(s * 0.165), sy(0.02)); x.lineTo(sx(s * 0.165), sy(-0.1)); x.lineTo(sx(s * 0.108), sy(-0.1)); x.quadraticCurveTo(sx(s * 0.104), sy(-0.02), sx(s * 0.118), sy(0.06)); x.fill();
    x.strokeStyle = 'rgba(255,255,255,.06)'; x.lineWidth = 2; for (let k = 0; k < 7; k++) { const yy = 0.04 - k * 0.018; x.beginPath(); x.moveTo(sx(s * 0.112), sy(yy)); x.lineTo(sx(s * 0.162), sy(yy - 0.01)); x.stroke(); } };
  grip(1); grip(-1);
  // screen bezel
  x.fillStyle = '#050506'; x.fillRect(sx(-0.052), sy(0.052), sx(0.052) - sx(-0.052), sy(-0.022) - sy(0.052));
  // rotaries
  const rot = (cx, cy, r, col, lbl) => { x.fillStyle = '#2c2c31'; x.beginPath(); x.arc(sx(cx), sy(cy), r, 0, 7); x.fill(); x.fillStyle = col; x.beginPath(); x.arc(sx(cx), sy(cy), r * 0.62, 0, 7); x.fill();
    x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(sx(cx), sy(cy)); x.lineTo(sx(cx) + r * 0.55, sy(cy) - r * 0.55); x.stroke();
    x.fillStyle = '#e8e8e8'; x.font = 'bold 13px Arial'; x.textAlign = 'center'; x.fillText(lbl, sx(cx), sy(cy) + r + 13); };
  rot(-0.072, -0.038, 15, '#e0b400', 'ENTRY'); rot(0.072, -0.038, 15, '#d23c3c', 'STRAT'); rot(-0.03, -0.05, 12, '#3a8de0', 'MID'); rot(0.03, -0.05, 12, '#2fb36a', 'HPP');
  // buttons (the lit ones — DRS, PL — are separate lamps on top of these)
  const btn = (cx, cy, col, lbl, tc) => { x.fillStyle = col; x.beginPath(); x.arc(sx(cx), sy(cy), 13, 0, 7); x.fill(); x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = 2; x.stroke();
    x.fillStyle = tc || '#fff'; x.font = 'bold 12px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(lbl, sx(cx), sy(cy) + 1); x.textBaseline = 'alphabetic'; };
  btn(-0.082, 0.052, '#1d6b34', 'SM'); btn(-0.082, 0.022, '#1f4fa8', 'RAD'); btn(-0.064, 0.0, '#b88a00', 'PL', '#111');
  btn(0.082, 0.052, '#8e2a8e', 'OT'); btn(0.082, 0.022, '#c4c4c4', 'N', '#111'); btn(0.064, 0.0, '#c0392b', 'BOX');
  btn(-0.1, -0.008, '#444', 'B+'); btn(0.1, -0.008, '#444', 'B−');
  x.fillStyle = '#9a9a9a'; x.font = 'bold 11px Arial'; x.textAlign = 'center'; x.fillText('MULTI', sx(0), sy(-0.078));
  x.restore();
  const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace; ft.anisotropy = 4;
  const tilt = new THREE.Group(), wheel = new THREE.Group(); tilt.add(wheel);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), bm(0xffffff, { map: ft, alphaTest: 0.5 })); wheel.add(face);
  // thickness behind the face, grips' depth, paddles, column
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.15, 0.03), carbon); back.position.set(0, -0.005, -0.017); wheel.add(back);
  [-1, 1].forEach(s => { const gp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.05), dark); gp.position.set(s * 0.137, -0.035, -0.02); wheel.add(gp);
    const pd = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.05, 0.006), bm(0x2a2a30)); pd.position.set(s * 0.115, 0.07, -0.045); pd.rotation.z = s * 0.25; wheel.add(pd); });
  // centre screen (redrawn a few times a second)
  const lc = document.createElement('canvas'); lc.width = 256; lc.height = 128; const lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace;
  const lcd = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.07), bm(0xffffff, { map: lt })); lcd.position.set(0, 0.015, 0.001); wheel.add(lcd);
  // shift lights: 15 along the top
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.014), bm(0x050506)); strip.position.set(0, 0.073, 0.0015); wheel.add(strip);
  const leds = new THREE.InstancedMesh(new THREE.CircleGeometry(0.0048, 10), bm(0xffffff), 15); { const m4 = new THREE.Matrix4(), c0 = new THREE.Color(0x1a1a1a); for (let k = 0; k < 15; k++) { m4.makeTranslation(-0.07 + k * 0.01, 0.073, 0.002); leds.setMatrixAt(k, m4); leds.setColorAt(k, c0); } } leds.frustumCulled = false; wheel.add(leds); // one draw call
  const lamp = (px, py) => { const l = new THREE.Mesh(new THREE.RingGeometry(0.0065, 0.0085, 16), bm(0x111111)); l.position.set(px, py, 0.002); wheel.add(l); return l; };
  const drsL = lamp(-0.082, 0.052), plL = lamp(-0.064, 0.0), otL = lamp(0.064, 0.052); /* s29m: drsL = the SM (Straight Mode) lamp, otL = Overtake */
  /* s29h (the player 5:11 AM Nov 2, his photo of the Mercedes-AMG F1 2024 wheel: "Try to make the steering wheel like this but no symbol just the screen you have before"):
     the Real face redrawn from that wheel in the same 0.32 x 0.2 m frame (so the s29e screen, lamps and hands line up): flat top with the rounded ears, separate rubber
     handles with an open gap to the body (the paddles and his fingertips show through it), flat bottom, twill carbon with a sheen, the black glass with the LED row over
     the s29e colour screen and three flag lights each side, the coloured buttons where the photo has them (DRS / +10 / N, OT / +1 / PL, DR, the red cross, the white
     and green ones, BB- / BB+), the thumb rollers (ENTRY, HI SPEED, BMIG, BBAL, MID, the green rocker), the three rotaries with tick rings (yellow STRAT, the bigger
     purple MULTI, teal HPP), grey push buttons and toggles along the bottom, screws, and a thin line in his team colour on each handle. No badge, star or team name. */
  const fr = document.createElement('canvas'); fr.width = 1280; fr.height = 800; { const x = fr.getContext('2d'), pm = 1280 / W, sx = v => (v / W + 0.5) * 1280, sy = v => (0.5 - v / H) * 800;
    const acc = ckAccent(team), circ = (X, Y, R) => { x.beginPath(); x.arc(X, Y, R, 0, 7); };
    const RS = [[0, 0.089], [0.098, 0.089], [0.128, 0.0905, 0.137, 0.079], [0.157, 0.059], [0.166, 0.05, 0.167, 0.035], [0.168, -0.04], [0.169, -0.097, 0.149, -0.098], [0.131, -0.098, 0.131, -0.08],
      [0.131, 0.016], [0.121, 0.038, 0.111, 0.016], [0.111, -0.06], [0.111, -0.075, 0.096, -0.075], [0, -0.075]]; /* right half, top centre clockwise to bottom centre (metres); the left half mirrors it */
    const outline = () => { x.beginPath(); x.moveTo(sx(RS[0][0]), sy(RS[0][1])); for (let i = 1; i < RS.length; i++) { const p = RS[i]; if (p.length === 4) x.quadraticCurveTo(sx(p[0]), sy(p[1]), sx(p[2]), sy(p[3])); else x.lineTo(sx(p[0]), sy(p[1])); }
      for (let i = RS.length - 1; i > 0; i--) { const p = RS[i], q = RS[i - 1], e = q.length === 4 ? [q[2], q[3]] : q; if (p.length === 4) x.quadraticCurveTo(sx(-p[0]), sy(p[1]), sx(-e[0]), sy(e[1])); else x.lineTo(sx(-e[0]), sy(e[1])); } x.closePath(); };
    const twill = () => { const p = document.createElement('canvas'), c = 7; p.width = p.height = c * 4; const q = p.getContext('2d'); /* 2x2 twill: tows alternate along a diagonal */
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const hz = (i + j) % 4 < 2; q.fillStyle = hz ? 'rgba(255,255,255,0.065)' : 'rgba(0,0,0,0.16)'; q.fillRect(i * c, j * c, c, c); q.fillStyle = hz ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.025)'; if (hz) q.fillRect(i * c, j * c + 1, c, 1); else q.fillRect(i * c + 1, j * c, 1, c); }
      return x.createPattern(p, 'repeat'); };
    outline(); x.save(); x.clip();
    let gr = x.createLinearGradient(0, 0, 0, 800); gr.addColorStop(0, '#2d2e34'); gr.addColorStop(0.45, '#1b1c21'); gr.addColorStop(1, '#0c0c0f'); x.fillStyle = gr; x.fillRect(0, 0, 1280, 800);
    x.fillStyle = twill(); x.fillRect(0, 0, 1280, 800); /* carbon weave (one pattern fill) */
    gr = x.createLinearGradient(160, 0, 1120, 800); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.075)'); gr.addColorStop(0.38, 'rgba(255,255,255,0.01)'); gr.addColorStop(0.62, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.045)'); gr.addColorStop(0.78, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 1280, 800); /* clear-coat sheen */
    /* the rubber handles (below the ears) */
    [-1, 1].forEach(s => { const X0 = sx(s * 0.127), X1 = sx(s * 0.175), Y0 = sy(0.036); gr = x.createLinearGradient(sx(s * 0.131), 0, sx(s * 0.168), 0); gr.addColorStop(0, '#060607'); gr.addColorStop(0.35, '#1d1d21'); gr.addColorStop(0.6, '#141417'); gr.addColorStop(1, '#050506'); x.fillStyle = gr;
      x.beginPath(); x.moveTo(X0, sy(-0.11)); x.lineTo(X0, Y0 + 10); x.quadraticCurveTo((X0 + X1) / 2, Y0 - 16, X1, Y0 + 6); x.lineTo(X1, sy(-0.11)); x.closePath(); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.05)'; for (let yy = sy(0.03); yy < sy(-0.095); yy += 13) for (let k = 0; k < 4; k++) { circ(sx(s * (0.136 + k * 0.0085)) + ((yy / 13 | 0) % 2) * 5, yy, 2.2); x.fill(); } /* grip dimples */
      x.strokeStyle = acc; x.lineWidth = 4; x.beginPath(); x.moveTo(sx(s * 0.1345), Y0 + 14); x.lineTo(sx(s * 0.1345), sy(-0.088)); x.stroke(); /* team-colour line down the handle */
      x.lineWidth = 5; x.beginPath(); x.moveTo(X0, Y0 + 12); x.quadraticCurveTo((X0 + X1) / 2, Y0 - 14, X1, Y0 + 8); x.stroke();
      x.strokeStyle = 'rgba(255,255,255,0.55)'; x.lineWidth = 1.5; x.setLineDash([5, 4]); x.beginPath(); x.moveTo(X0, Y0 + 20); x.quadraticCurveTo((X0 + X1) / 2, Y0 - 6, X1, Y0 + 16); x.stroke(); x.setLineDash([]); /* stitching */ });
    x.lineWidth = 5; x.strokeStyle = 'rgba(255,255,255,0.13)'; outline(); x.stroke(); x.lineWidth = 2; x.strokeStyle = 'rgba(0,0,0,0.6)'; x.stroke(); /* bevel */
    x.strokeStyle = 'rgba(255,255,255,0.22)'; x.lineWidth = 2; x.beginPath(); x.moveTo(sx(-0.1), sy(0.0875)); x.lineTo(sx(0.1), sy(0.0875)); x.stroke(); /* light along the flat top */
    const rr = (x0, y0, x1, y1, r) => { x.beginPath(); x.moveTo(x0 + r, y0); x.arcTo(x1, y0, x1, y1, r); x.arcTo(x1, y1, x0, y1, r); x.arcTo(x0, y1, x0, y0, r); x.arcTo(x0, y0, x1, y0, r); x.closePath(); };
    /* the black glass: the LED row on top, the s29e colour screen (a separate live mesh) below it */
    rr(sx(-0.0695), sy(0.0825), sx(0.0695), sy(-0.0118), 18); x.fillStyle = '#040406'; x.fill(); x.strokeStyle = '#33353c'; x.lineWidth = 3; x.stroke();
    gr = x.createLinearGradient(0, sy(0.0825), 0, sy(0.06)); gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; rr(sx(-0.067), sy(0.0812), sx(0.067), sy(0.062), 12); x.fill();
    for (let k = 0; k < 15; k++) { circ(sx(-0.0616 + k * 0.0088), sy(0.0752), 0.0044 * pm); x.fillStyle = '#16171b'; x.fill(); x.strokeStyle = '#2b2d33'; x.lineWidth = 1.5; x.stroke(); } /* LED wells */
    [-1, 1].forEach(s => [0.052, 0.044, 0.036].forEach(yy => { circ(sx(s * 0.0748), sy(yy), 0.003 * pm); x.fillStyle = '#0b0b0d'; x.fill(); x.strokeStyle = '#3a3c44'; x.lineWidth = 1.5; x.stroke(); })); /* flag-light wells */
    /* buttons: drop shadow, domed cap, rim, label */
    const btn = (cx, cy, r, col, lbl, tc) => { const X0 = sx(cx), Y0 = sy(cy), R0 = r * pm; x.fillStyle = 'rgba(0,0,0,0.65)'; circ(X0 + 2.5, Y0 + 4, R0 + 3); x.fill(); x.fillStyle = '#0a0a0b'; circ(X0, Y0, R0 + 3); x.fill();
      gr = x.createRadialGradient(X0 - R0 * 0.35, Y0 - R0 * 0.4, 1, X0, Y0, R0); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.3, col); gr.addColorStop(1, col); x.fillStyle = gr; circ(X0, Y0, R0); x.fill();
      x.strokeStyle = 'rgba(0,0,0,0.45)'; x.lineWidth = 2; x.stroke();
      if (lbl) { x.fillStyle = tc || '#fff'; x.font = 'bold ' + Math.round(R0 * (lbl.length > 2 ? 0.62 : 0.8)) + 'px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(lbl, X0, Y0 + 1); x.textBaseline = 'alphabetic'; } };
    const tiny = (t, cx, cy, col, sz, al) => { x.fillStyle = col || '#bdbdc4'; x.font = 'bold ' + (sz || 11) + 'px Arial'; x.textAlign = al || 'center'; x.textBaseline = 'middle'; x.fillText(t, sx(cx), sy(cy)); x.textBaseline = 'alphabetic'; };
    /* thumb rollers: a cylinder in a slot, ribbed, numbers on it */
    const roller = (cx, cy, w, h, ang, col, nums) => { x.save(); x.translate(sx(cx), sy(cy)); x.rotate(ang); const Wp = w * pm, Hp = h * pm;
      rr(-Wp / 2 - 5, -Hp / 2 - 5, Wp / 2 + 5, Hp / 2 + 5, 7); x.fillStyle = '#060607'; x.fill(); x.strokeStyle = '#34363d'; x.lineWidth = 1.5; x.stroke();
      gr = x.createLinearGradient(-Wp / 2, 0, Wp / 2, 0); gr.addColorStop(0, '#000'); gr.addColorStop(0.3, col); gr.addColorStop(0.5, '#ffffff'); gr.addColorStop(0.58, col); gr.addColorStop(1, '#000'); x.fillStyle = gr; rr(-Wp / 2, -Hp / 2, Wp / 2, Hp / 2, 5); x.fill();
      x.fillStyle = 'rgba(0,0,0,0.35)'; for (let yy = -Hp / 2 + 4; yy < Hp / 2 - 2; yy += 6) x.fillRect(-Wp / 2, yy, Wp, 2);
      if (nums) { x.fillStyle = '#fff'; x.font = 'bold ' + Math.round(Wp * 0.42) + 'px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; nums.forEach((n, i) => x.fillText(n, 0, -Hp / 2 + Hp * (i + 0.5) / nums.length)); x.textBaseline = 'alphabetic'; }
      x.restore(); };
    /* rotaries: dark dial with a tick ring and numbers, knurled coloured knob, white pointer */
    const dial = (cx, cy, R, col, la, lbl) => { const X0 = sx(cx), Y0 = sy(cy), Rp = R * pm, Kp = Rp * 0.58;
      x.fillStyle = 'rgba(0,0,0,0.6)'; circ(X0 + 3, Y0 + 5, Rp + 3); x.fill(); gr = x.createRadialGradient(X0, Y0 - Rp * 0.3, 2, X0, Y0, Rp); gr.addColorStop(0, '#2a2b31'); gr.addColorStop(1, '#111215'); x.fillStyle = gr; circ(X0, Y0, Rp); x.fill(); x.strokeStyle = '#43454d'; x.lineWidth = 2.5; x.stroke();
      x.strokeStyle = '#f2f2f2'; x.lineWidth = 2.4; x.font = 'bold ' + Math.round(Rp * 0.17) + 'px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
      for (let k = 0; k < 12; k++) { const a = Math.PI * (0.75 + k * 1.5 / 11), ca = Math.cos(a), sa = Math.sin(a); x.beginPath(); x.moveTo(X0 + ca * Rp * 0.86, Y0 + sa * Rp * 0.86); x.lineTo(X0 + ca * Rp * 0.97, Y0 + sa * Rp * 0.97); x.stroke();
        x.fillStyle = k % 3 === 0 ? col : '#d6d6dc'; x.fillText(String(k + 1), X0 + ca * Rp * 0.72, Y0 + sa * Rp * 0.72); }
      x.textBaseline = 'alphabetic'; x.beginPath(); for (let k = 0; k <= 40; k++) { const a = k / 40 * Math.PI * 2, rk = k % 2 ? Kp * 0.92 : Kp; k ? x.lineTo(X0 + Math.cos(a) * rk, Y0 + Math.sin(a) * rk) : x.moveTo(X0 + rk, Y0); } x.closePath();
      gr = x.createLinearGradient(0, Y0 - Kp, 0, Y0 + Kp); gr.addColorStop(0, col); gr.addColorStop(1, '#000'); x.fillStyle = gr; x.fill(); /* knurled edge */
      gr = x.createRadialGradient(X0 - Kp * 0.3, Y0 - Kp * 0.35, 1, X0, Y0, Kp * 0.82); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.25, col); gr.addColorStop(1, col); x.fillStyle = gr; circ(X0, Y0, Kp * 0.8); x.fill();
      x.strokeStyle = '#fff'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(X0 + Math.cos(la) * Kp * 0.18, Y0 + Math.sin(la) * Kp * 0.18); x.lineTo(X0 + Math.cos(la) * Kp * 0.74, Y0 + Math.sin(la) * Kp * 0.74); x.stroke(); x.lineCap = 'butt';
      if (lbl) { x.save(); x.translate(X0 + lbl[1] * pm, Y0 - lbl[2] * pm); x.rotate(lbl[3]); x.fillStyle = col; x.font = 'italic bold 17px Arial'; x.textAlign = 'center'; x.fillText(lbl[0], 0, 0); x.restore(); } };
    dial(-0.048, -0.0355, 0.0168, '#f5c400', -2.0, ['STRAT', -0.0185, 0.0185, -0.62]); dial(0, -0.0335, 0.0195, '#7d43d6', -1.57, null); dial(0.0455, -0.0365, 0.0168, '#16bfae', -1.0, ['HPP', 0.0185, 0.0195, 0.62]);
    tiny('MULTI', 0, -0.0582, '#9a9aa3', 11);
    /* left side (as the photo) */
    btn(-0.125, 0.0743, 0.0068, '#f2c200', 'SM', '#1a1400'); btn(-0.105, 0.0697, 0.0062, '#6b3fc4', '+10'); btn(-0.0865, 0.058, 0.0062, '#14b3a3', 'N', '#04241f'); btn(-0.093, 0.0795, 0.0026, '#2a2b30', '');
    roller(-0.1435, 0.0655, 0.0085, 0.02, Math.PI / 4, '#d42020', ['3', '4', '5']); tiny('ENTRY', -0.1335, 0.0505, '#e6e6ea', 11);
    roller(-0.0915, 0.031, 0.0088, 0.0165, 0, '#d4a017', ['1', '2']); tiny('BMIG', -0.0805, 0.0395, '#e2c060', 10, 'left');
    btn(-0.079, 0.0052, 0.0066, '#ff7a1a', 'DR'); roller(-0.0995, -0.006, 0.0078, 0.016, 0, '#8d9098', null); tiny('MID', -0.0995, 0.0075, '#c9c9cf', 10);
    btn(-0.083, -0.019, 0.0066, '#e0262a', '\u2716'); btn(-0.0876, -0.0434, 0.006, '#2a2b30', 'BB-');
    /* right side */
    btn(0.1216, 0.0755, 0.0068, '#1e7fe0', 'OT'); btn(0.1015, 0.0697, 0.0062, '#6b3fc4', '+1'); btn(0.083, 0.058, 0.0062, '#f2c200', 'PL', '#1a1400'); btn(0.093, 0.0795, 0.0026, '#2a2b30', '');
    roller(0.1435, 0.0655, 0.0085, 0.02, -Math.PI / 4, '#1f6fe0', ['8', '9', '10']); tiny('HI SPEED', 0.1325, 0.0505, '#e6e6ea', 10);
    roller(0.0865, 0.031, 0.0088, 0.0165, 0, '#d4a017', ['5', '6']); tiny('BBAL', 0.0755, 0.0395, '#e2c060', 10, 'right');
    btn(0.0776, 0.0052, 0.0066, '#f1f1f3', 'R', '#333'); { const X0 = sx(0.0985), Y0 = sy(-0.006); rr(X0 - 20, Y0 - 34, X0 + 20, Y0 + 34, 8); x.fillStyle = '#050506'; x.fill(); x.strokeStyle = '#34363d'; x.lineWidth = 1.5; x.stroke();
      gr = x.createLinearGradient(0, Y0 - 28, 0, Y0 + 28); gr.addColorStop(0, '#8dffb0'); gr.addColorStop(0.45, '#1fae5b'); gr.addColorStop(1, '#0b4a25'); x.fillStyle = gr; rr(X0 - 13, Y0 - 27, X0 + 13, Y0 + 27, 6); x.fill(); /* green rocker */
      tiny('2', 0.0915, 0.0016, '#9ad6ae', 9, 'right'); tiny('10', 0.0915, -0.006, '#9ad6ae', 9, 'right'); tiny('11', 0.0915, -0.0136, '#9ad6ae', 9, 'right'); }
    btn(0.080, -0.019, 0.0066, '#1fae5b', 'TR'); btn(0.085, -0.0434, 0.006, '#2a2b30', 'BB+');
    /* bottom edge: small grey push buttons, toggle knobs in the corners */
    [-0.0742, -0.0262, 0.0262, 0.0742].forEach(cx => btn(cx, cx * cx > 0.003 ? -0.0575 : -0.0598, 0.0031, '#8a8c93', ''));
    [-1, 1].forEach(s => { const X0 = sx(s * 0.0975), Y0 = sy(-0.061); x.fillStyle = '#060607'; circ(X0, Y0, 0.0052 * pm); x.fill(); x.save(); x.translate(X0, Y0); x.rotate(s * 0.5); gr = x.createLinearGradient(-9, 0, 9, 0); gr.addColorStop(0, '#3a3c42'); gr.addColorStop(0.5, '#c9cbd1'); gr.addColorStop(1, '#3a3c42'); x.fillStyle = gr; rr(-8, -16, 8, 16, 5); x.fill(); x.restore(); }); /* toggles */
    /* screws, and print too small to read next to the controls */
    [[-0.097, 0.0848], [0.097, 0.0848], [-0.069, -0.0152], [0.069, -0.0152], [-0.116, 0.052], [0.116, 0.052], [-0.06, -0.071], [0.06, -0.071], [-0.106, -0.068], [0.106, -0.068]].forEach(([cx, cy]) => { const X0 = sx(cx), Y0 = sy(cy);
      gr = x.createRadialGradient(X0 - 2, Y0 - 2, 0.5, X0, Y0, 7); gr.addColorStop(0, '#d8dade'); gr.addColorStop(1, '#4a4c52'); x.fillStyle = gr; circ(X0, Y0, 6.5); x.fill(); x.strokeStyle = '#1a1b1e'; x.lineWidth = 2; x.beginPath(); x.moveTo(X0 - 4, Y0); x.lineTo(X0 + 4, Y0); x.moveTo(X0, Y0 - 4); x.lineTo(X0, Y0 + 4); x.stroke(); });
    [['PIT', -0.1115, 0.0585], ['RAD', 0.1115, 0.0585], ['ACK', -0.0985, -0.032], ['MARK', 0.0985, -0.032]].forEach(t => tiny(t[0], t[1], t[2], '#7e7f87', 9));
    x.restore(); }
  const frT = new THREE.CanvasTexture(fr); frT.colorSpace = THREE.SRGBColorSpace; frT.anisotropy = 4;
  const faceR = new THREE.Mesh(new THREE.PlaneGeometry(W, H), bm(0xffffff, { map: frT, alphaTest: 0.5 })); faceR.visible = false; wheel.add(faceR);
  const lcR = document.createElement('canvas'); lcR.width = 512; lcR.height = 264; const ltR = new THREE.CanvasTexture(lcR); ltR.colorSpace = THREE.SRGBColorSpace;
  const lcdR = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.067), bm(0xffffff, { map: ltR })); lcdR.position.set(0, 0.0255, 0.001); lcdR.visible = false; wheel.add(lcdR);
  /* s29h: Real-only parts round the new face. clrOnly = the s29c pieces Clear keeps (thick back box, grip blocks, paddles, LED strip); realOnly = the LED row in the
     glass (15, with a soft additive glow each, one draw call per row), the six flag lights beside the screen, the paddles behind the handles (upshift paddle + clutch
     paddle, seen through the gap) and the steering column / quick-release hub under the flat bottom. */
  const clrOnly = [back, strip, leds], realOnly = []; wheel.children.forEach(o => { if (o !== back && o.geometry && o.geometry.type === 'BoxGeometry') clrOnly.push(o); });
  const ledsR = new THREE.InstancedMesh(new THREE.CircleGeometry(0.0034, 12), bm(0xffffff), 15), glowR = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.017, 0.017), bm(0xffffff, { map: canvasTex(64, 64, (c, w, h) => { const q = c.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,0.9)'); q.addColorStop(0.35, 'rgba(255,255,255,0.3)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, w, h); }), blending: THREE.AdditiveBlending, depthWrite: false }), 15);
  { const m4 = new THREE.Matrix4(), c0 = new THREE.Color(0x26272b), cz = new THREE.Color(0); for (let k = 0; k < 15; k++) { m4.makeTranslation(-0.0616 + k * 0.0088, 0.0752, 0.002); ledsR.setMatrixAt(k, m4); ledsR.setColorAt(k, c0); m4.makeTranslation(-0.0616 + k * 0.0088, 0.0752, 0.0025); glowR.setMatrixAt(k, m4); glowR.setColorAt(k, cz); } }
  const sideR = new THREE.InstancedMesh(new THREE.CircleGeometry(0.0022, 10), bm(0xffffff), 6); { const m4 = new THREE.Matrix4(), c0 = new THREE.Color(0x3a3a3e); let k = 0; [-1, 1].forEach(s => [0.052, 0.044, 0.036].forEach(yy => { m4.makeTranslation(s * 0.0748, yy, 0.002); sideR.setMatrixAt(k, m4); sideR.setColorAt(k++, c0); })); }
  [ledsR, glowR, sideR].forEach(m => { m.frustumCulled = false; m.visible = false; wheel.add(m); realOnly.push(m); });
  const padT = canvasTex(256, 320, (c, w, h) => { /* right-hand paddles, x 0.06..0.15 m, y -0.08..0.04 m (mirrored for the left) */ const px = v => (v - 0.06) / 0.09 * w, py = v => (0.04 - v) / 0.12 * h;
    const blade = (x0, x1, y0, y1, c0, c1) => { const g0 = c.createLinearGradient(0, py(y0), 0, py(y1)); g0.addColorStop(0, c0); g0.addColorStop(1, c1); c.fillStyle = g0; c.beginPath(); c.moveTo(px(x0), py(y0)); c.lineTo(px(x1 - 0.012), py(y0)); c.quadraticCurveTo(px(x1), py(y0), px(x1), py((y0 + y1) / 2)); c.quadraticCurveTo(px(x1), py(y1), px(x1 - 0.012), py(y1)); c.lineTo(px(x0), py(y1)); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 2; c.beginPath(); c.moveTo(px(x0), py(y0) + 2); c.lineTo(px(x1 - 0.012), py(y0) + 2); c.quadraticCurveTo(px(x1) - 2, py(y0) + 2, px(x1) - 2, py((y0 + y1) / 2)); c.stroke(); };
    blade(0.07, 0.146, 0.031, 0.002, '#3a3b41', '#141418'); blade(0.08, 0.14, -0.034, -0.07, '#2c2d33', '#0e0e11');
    c.fillStyle = 'rgba(255,255,255,0.05)'; for (let yy = py(0.03); yy < py(0.004); yy += 6) c.fillRect(px(0.07), yy, px(0.135) - px(0.07), 2); });
  [-1, 1].forEach(s => { const pd = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.12), bm(0xffffff, { map: padT })); pd.scale.x = s; pd.position.set(s * 0.105, -0.02, -0.004); pd.userData.ro = 30; pd.visible = false; wheel.add(pd); realOnly.push(pd); });
  { const hubT = canvasTex(160, 128, (c, w, h) => { let q = c.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#0a0a0c'); q.addColorStop(0.45, '#4a4c54'); q.addColorStop(0.6, '#2a2b31'); q.addColorStop(1, '#08080a'); c.fillStyle = q; c.fillRect(24, 0, w - 48, h);
      c.fillStyle = '#7d8088'; c.fillRect(18, 26, w - 36, 14); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(18, 26, w - 36, 3); c.fillStyle = '#e07a1a'; c.fillRect(w / 2 + 14, 40, 7, h - 40); c.fillStyle = '#c9cbd1'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(34 + i * 31, 33, 3, 0, 7); c.fill(); } });
    const hub = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.048), bm(0xffffff, { map: hubT })); hub.position.set(0, -0.092, -0.006); hub.userData.ro = 30; hub.visible = false; wheel.add(hub); realOnly.push(hub); }

  tilt.position.set(0, -0.158, -0.5); tilt.rotation.x = -0.36; tilt.scale.setScalar(0.82); g.add(tilt); // s24a: wheel low in the frame, the road above it stays clear; s29c: compact, its top ~27% up from the bottom edge so the screen and the gloves show
  /* s29d (the player 7:52 PM Nov 1: "The cockpit look doesn't look anything like the real"): Real mode in the proportions of the visor cam. A screen-fixed layer (rl:
     local x, y = -1..1 at the screen edges, scaled from the lens every frame in ckLayout) carries the tub sides in his livery rising from the bottom corners with
     the mirrors mounted on top, the nose top ahead of the wheel over a dark footwell, and the halo: the thick centre pillar from behind the wheel up into the hoop
     that curves round the top corners, soft because the eye focuses on the road. The road shows through the slot between the sides, under the hoop.
     Clear mode keeps the s29c sides and mirrors (cl) and no halo. Shapes are cut to their outline (ShapeGeometry), so the blended area stays small. */
  const rl = new THREE.Group(), cl = new THREE.Group(); g.add(rl); g.add(cl);
  const lv0 = liveryFor(team), bodyC = new THREE.Color(lv0.body || '#333'), strC = lv0.stripe || lv0.extra || '#ddd', hx = c => '#' + c.getHexString();
  const lum = bodyC.r * 0.3 + bodyC.g * 0.59 + bodyC.b * 0.11, hiC = bodyC.clone().lerp(new THREE.Color(1, 1, 1), lum > 0.6 ? 0.25 : 0.32), loC = bodyC.clone().multiplyScalar(lum > 0.6 ? 0.55 : 0.42);
  const scrTex = (r, w, h, draw) => canvasTex(w, h, c => draw(c, f => (f - r[0]) / (r[2] - r[0]) * w, f => (r[3] - f) / (r[3] - r[1]) * h, w, h));
  const scrMesh = (pts, tex, r, ro) => { const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0] * 2 - 1, p[1] * 2 - 1))), geo = new THREE.ShapeGeometry(sh), pa = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pa.count; i++) uv.setXY(i, ((pa.getX(i) + 1) / 2 - r[0]) / (r[2] - r[0]), ((pa.getY(i) + 1) / 2 - r[1]) / (r[3] - r[1]));
    const m = new THREE.Mesh(geo, bm(0xffffff, { map: tex, transparent: true, depthWrite: false })); m.userData.ro = ro; m.frustumCulled = false; return m; };
  /* s29e (the player 10:17 PM Nov 1, a screenshot of the F1 game's cockpit cam: "I need a view like this"): Real mode in the game-cam layout. Halo: a solid dark-carbon
     hoop across the top (~22% of the screen in the middle, curving down at both sides) with the thin centre pillar flaring into it. Cockpit: a clean rim in his
     livery colour sweeping across just above the wheel from mirror to mirror, the dark cockpit opening under it, the bodywork down the outer edges, dark mirror
     housings at rim height on both sides. The road shows through the band between the hoop and the rim. Same screen-fixed layer and helpers as s29d. */
  const halo = new THREE.Group(); rl.add(halo); const pillar = halo;
  const hoopY = fx => { const u = Math.min(1, Math.abs(fx - 0.5) / 0.5); return CK_HOOP - 0.17 * Math.pow(Math.max(0, (u - 0.28) / 0.72), 1.7); }, /* the hoop's lower edge, fraction from the bottom */
    pwF = fy => 0.009 + 0.003 * Math.max(0, (fy - 0.48) / 0.16) + 0.05 * Math.pow(Math.max(0, (fy - 0.64) / (CK_HOOP - 0.64)), 2.2); /* pillar half-width (screen fraction): thin, then the flare into the hoop */
  { const R = [-0.01, 0.42, 1.01, 1.01], fyMin = d => { if (d <= pwF(0.42)) return 0.42; let a = 0.42, b = CK_HOOP; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (pwF(m) < d) a = m; else b = m; } return b; },
      low = fx => Math.min(hoopY(fx), fyMin(Math.abs(fx - 0.5)));
    const tex = scrTex(R, 1280, 360, (c, X, Y, w, h) => {
      c.beginPath(); c.moveTo(X(-0.01), Y(1.01)); c.lineTo(X(1.01), Y(1.01)); for (let i = 400; i >= 0; i--) { const fx = -0.01 + i / 400 * 1.02; c.lineTo(X(fx), Y(low(fx) - 0.006)); } c.closePath();
      let gr = c.createLinearGradient(0, Y(1.0), 0, Y(0.6)); gr.addColorStop(0, '#16171b'); gr.addColorStop(0.4, '#23252b'); gr.addColorStop(0.75, '#30333a'); gr.addColorStop(1, '#3a3d45'); c.fillStyle = gr; c.fill();
      c.save(); c.clip();
      c.fillStyle = weave(c, 4, 0.045); c.fillRect(0, 0, w, h); /* carbon weave */
      c.lineCap = 'round'; [[30, 'rgba(255,255,255,0.05)', 0.07], [10, 'rgba(255,255,255,0.07)', 0.075]].forEach(([lw, col, off]) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); let pen = false; for (let i = 0; i <= 300; i++) { const fx = -0.01 + i / 300 * 1.02; if (Math.abs(fx - 0.5) < 0.06) { pen = false; continue; } const y = Y(hoopY(fx) + off); if (pen) c.lineTo(X(fx), y); else c.moveTo(X(fx), y); pen = true; } c.stroke(); }); /* sheen along the top of the tube */
      gr = c.createLinearGradient(X(0.48), 0, X(0.52), 0); gr.addColorStop(0, 'rgba(0,0,0,0.35)'); gr.addColorStop(0.5, 'rgba(120,124,134,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0.35)'); c.fillStyle = gr; c.fillRect(X(0.47), Y(0.8), X(0.53) - X(0.47), Y(0.42) - Y(0.8)); /* round pillar */
      c.lineCap = 'round';
      [[18, 'rgba(85,90,102,0.6)', 0.022], [7, 'rgba(170,176,190,0.75)', 0.01], [2.5, 'rgba(0,0,0,0.7)', 0.002]].forEach(([lw, col, off]) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); let pen = false;
        for (let i = 0; i <= 300; i++) { const fx = -0.01 + i / 300 * 1.02; if (Math.abs(fx - 0.5) < 0.085) { pen = false; continue; } const y = Y(hoopY(fx) + off); if (pen) c.lineTo(X(fx), y); else c.moveTo(X(fx), y); pen = true; } c.stroke(); }); /* the tube's lit underside */
      c.strokeStyle = 'rgba(140,146,160,0.5)'; c.lineWidth = 3; c.beginPath(); c.moveTo(X(0.4975), Y(0.43)); c.lineTo(X(0.4975), Y(0.64)); c.stroke(); /* light along the pillar */
      c.restore(); });
    const pts = [[-0.01, 1.01], [1.01, 1.01]]; for (let i = 0; i <= 400; i++) { const fx = 1.01 - i / 400 * 1.02; pts.push([fx, Math.max(R[1], low(fx))]); }
    halo.add(scrMesh(pts, tex, R, 26)); }
  /* the cockpit: rim line (fraction from the bottom) high in the middle where the halo's front mount sits, lower towards the sides, rising again under the mirrors */
  const MX = [0.128, 0.276], MY = [0.44, 0.54]; /* x from the screen edge: just inside the timing tower, so the left glass is never under the HUD */ const MXg = [MX[0] + 0.0094, MX[1] - 0.0094], MYg = [MY[0] + 0.0129, MY[1] - 0.0129]; /* s30c (the player Nov 6: "the mirror needs a remake make it more realistic and perfect position"): wide slim 2026 mirrors, low at the screen edges just above the wheel top */
  const rimY = fx => { const u = Math.min(1, Math.abs(fx - 0.5) / 0.5); return CK_RIM - 0.072 * Math.sin(Math.min(1, u / 0.72) * Math.PI / 2) + 0.05 * Math.pow(Math.max(0, (u - 0.72) / 0.28), 1.6) + 0.024 * Math.exp(-Math.pow((fx - 0.5) / 0.028, 2)); };
  const inMir = fx => (fx > MX[0] - 0.004 && fx < MX[1] + 0.004) || (fx > 1 - MX[1] - 0.004 && fx < 1 - MX[0] + 0.004);
  { const R = [-0.01, -0.01, 1.01, 0.56], band = 0.034, opY = fx => rimY(fx) - band, opL = 0.165; /* the opening spans opL..1-opL across the top */
    const tex = scrTex(R, 1408, 576, (c, X, Y, w, h) => {
      const rimPath = () => { c.beginPath(); c.moveTo(X(-0.01), Y(-0.01)); for (let i = 0; i <= 400; i++) { const fx = -0.01 + i / 400 * 1.02; c.lineTo(X(fx), Y(rimY(fx))); } c.lineTo(X(1.01), Y(-0.01)); c.closePath(); };
      rimPath(); let gr = c.createLinearGradient(0, Y(0.48), 0, Y(0)); gr.addColorStop(0, hx(hiC)); gr.addColorStop(0.12, hx(bodyC)); gr.addColorStop(0.6, hx(loC)); gr.addColorStop(1, '#060607'); c.fillStyle = gr; c.fill();
      c.save(); rimPath(); c.clip();
      gr = c.createLinearGradient(X(0), 0, X(0.5), 0); gr.addColorStop(0, 'rgba(255,255,255,0.16)'); gr.addColorStop(0.3, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, w / 2, h);
      gr = c.createLinearGradient(X(1), 0, X(0.5), 0); gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(0.3, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(w / 2, 0, w / 2, h); /* light on the sidepods */
      /* livery stripe along the rim on the outer parts */
      c.lineCap = 'round'; c.strokeStyle = strC; c.lineWidth = 7; [[0, opL + 0.05], [1, 1 - opL - 0.05]].forEach(([a, b]) => { c.beginPath(); for (let i = 0; i <= 60; i++) { const fx = a + (b - a) * i / 60; const y = Y(rimY(fx) - 0.03 - 0.035 * Math.abs(fx - 0.5 < 0 ? fx : 1 - fx)); if (i) c.lineTo(X(fx), y); else c.moveTo(X(fx), y); } c.stroke(); });
      /* the cockpit opening: dark, padded, the rim band in the livery colour above it */
      const opPath = () => { c.beginPath(); c.moveTo(X(opL - 0.06), Y(-0.01)); c.quadraticCurveTo(X(opL - 0.03), Y(opY(opL) - 0.12), X(opL), Y(opY(opL)));
        for (let i = 0; i <= 200; i++) { const fx = opL + (1 - 2 * opL) * i / 200; c.lineTo(X(fx), Y(opY(fx))); } c.quadraticCurveTo(X(1 - opL + 0.03), Y(opY(1 - opL) - 0.12), X(1 - opL + 0.06), Y(-0.01)); c.closePath(); };
      opPath(); gr = c.createLinearGradient(0, Y(0.45), 0, Y(0)); gr.addColorStop(0, '#202126'); gr.addColorStop(0.25, '#121316'); gr.addColorStop(1, '#050506'); c.fillStyle = gr; c.fill();
      c.save(); opPath(); c.clip(); c.fillStyle = weave(c, 5, 0.022); c.fillRect(0, 0, w, h);
      [[22, 0.25], [12, 0.35], [5, 0.5]].forEach(([lw, al]) => { c.strokeStyle = 'rgba(0,0,0,' + al + ')'; c.lineWidth = lw; opPath(); c.stroke(); }); c.restore(); /* shadow under the lip */
      c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i <= 200; i++) { const fx = opL + (1 - 2 * opL) * i / 200; if (i) c.lineTo(X(fx), Y(opY(fx)) + 1); else c.moveTo(X(fx), Y(opY(fx)) + 1); } c.stroke(); /* lip edge */
      c.restore();
      c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i <= 400; i++) { const fx = i / 400; if (i) c.lineTo(X(fx), Y(rimY(fx)) + 2.5); else c.moveTo(X(fx), Y(rimY(fx)) + 2.5); } c.stroke(); /* light along the rim */
      c.strokeStyle = 'rgba(0,0,0,0.55)'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i <= 400; i++) { const fx = i / 400; if (i) c.lineTo(X(fx), Y(rimY(fx))); else c.moveTo(X(fx), Y(rimY(fx))); } c.stroke();
      /* s30c mirror housings: wide slim rounded rectangles (~3:1) in the team's mirror colour with a thin rim, on two short stalks from the sidepod shoulder */
      { const mC = new THREE.Color(liveryFor(team).mirror || liveryFor(team).body), mHi = '#' + mC.clone().offsetHSL(0, 0, 0.14).getHexString(), mLo = '#' + mC.clone().multiplyScalar(0.5).getHexString(), mMid = '#' + mC.getHexString();
      [0, 1].forEach(sd => { const fxs = v => sd ? 1 - v : v, x0 = X(fxs(MX[0])), x1 = X(fxs(MX[1])), xa = Math.min(x0, x1), xb = Math.max(x0, x1), ya = Y(MY[1]), yb = Y(MY[0]);
        [0.05, 0.112].forEach(f => { const fx = fxs(MX[0] + f), sx0 = X(fx), y1 = Y(rimY(fx)) + 6; gr = c.createLinearGradient(sx0 - 8, 0, sx0 + 8, 0); gr.addColorStop(0, mLo); gr.addColorStop(0.5, mHi); gr.addColorStop(1, mLo); c.fillStyle = gr;
          c.beginPath(); c.moveTo(sx0 - 6, yb - 6); c.lineTo(sx0 + 6, yb - 6); c.lineTo(sx0 + 9, y1); c.lineTo(sx0 - 9, y1); c.closePath(); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 1.5; c.stroke(); });
        const hp = (i, r) => { c.beginPath(); c.moveTo(xa + i + r, ya + i); c.arcTo(xb - i, ya + i, xb - i, yb - i, r); c.arcTo(xb - i, yb - i, xa + i, yb - i, r); c.arcTo(xa + i, yb - i, xa + i, ya + i, r); c.arcTo(xa + i, ya + i, xb - i, ya + i, r); c.closePath(); };
        hp(0, 34); gr = c.createLinearGradient(0, ya, 0, yb); gr.addColorStop(0, mHi); gr.addColorStop(0.45, mMid); gr.addColorStop(1, mLo); c.fillStyle = gr; c.fill(); c.strokeStyle = 'rgba(0,0,0,0.7)'; c.lineWidth = 3; c.stroke();
        hp(3, 31); c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 2; c.stroke(); /* the thin light rim */
        hp(13, 24); c.fillStyle = '#07080a'; c.fill(); }); }
    });
    const pts = [[-0.01, -0.01]]; for (let i = 0; i <= 400; i++) { const fx = -0.01 + i / 400 * 1.02; pts.push([fx, inMir(fx) ? MY[1] + 0.004 : rimY(fx) + 0.004]); } pts.push([1.01, -0.01]);
    rl.add(scrMesh(pts, tex, R, 27)); }
  // s29c: the cockpit sides in his car's livery along the bottom corners (body colour with its light on top, the stripe colour on the rim, the dark
  // side padding inside), rising towards the mirrors like the visor cam; they sit behind the touch buttons, the road stays clear
  { const lv = liveryFor(team), body = lv.body || '#333', strp = lv.stripe || lv.extra || '#ddd';
    const rt = canvasTex(256, 160, (c, w, h) => { const top = x => 112 - 74 * Math.pow(x / w, 0.8); /* the rim line: low at the inside, high at the outside */
      c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 8) c.lineTo(x, top(x)); c.lineTo(w, h); c.closePath();
      const gr = c.createLinearGradient(0, 40, 0, h); gr.addColorStop(0, body); gr.addColorStop(1, '#000'); c.fillStyle = gr; c.fill();
      c.save(); c.clip(); c.globalAlpha = 0.25; const g2 = c.createLinearGradient(0, 40, w, h); g2.addColorStop(0, '#fff'); g2.addColorStop(0.35, 'rgba(255,255,255,0)'); c.fillStyle = g2; c.fillRect(0, 0, w, h); c.globalAlpha = 1;
      c.fillStyle = '#1a1b1f'; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= 120; x += 8) c.lineTo(x, top(x) + 4); for (let x = 120; x >= 0; x -= 8) c.lineTo(x, top(x) + 22 - x * 0.12); c.closePath(); c.fill(); c.restore(); /* side padding */
      c.strokeStyle = strp; c.lineWidth = 5; c.beginPath(); for (let x = 0; x <= w; x += 8) { const y = top(x) + 2; if (x) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); });
    [-1, 1].forEach(s => { const r = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.1625), bm(0xffffff, { map: rt, transparent: true, side: THREE.DoubleSide })); r.scale.x = s; r.position.set(s * 0.235, -0.108, -0.4); cl.add(r); }); }
  // mirrors (s29c): small, out at the far left/right edges at eye level like the real onboard, housings in the team colour on a thin stalk;
  // the glass shows a rear view when the phone has the headroom (view3d renders it), else a sky/road tint
  const mc = new THREE.Color(liveryFor(team).mirror || liveryFor(team).body);
  const mt = canvasTex(64, 32, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9fb6cc'); gr.addColorStop(0.55, '#c9d6e0'); gr.addColorStop(0.56, '#4a4d52'); gr.addColorStop(1, '#2c2e31'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const mirrors = [];
  const rr = (c, x0, y0, w, h, r) => { c.beginPath(); c.moveTo(x0 + r, y0); c.arcTo(x0 + w, y0, x0 + w, y0 + h, r); c.arcTo(x0 + w, y0 + h, x0, y0 + h, r); c.arcTo(x0, y0 + h, x0, y0, r); c.arcTo(x0, y0, x0 + w, y0, r); c.closePath(); };
  const hsT = canvasTex(128, 48, (c, w, h) => { rr(c, 1, 1, w - 2, h - 2, 16); const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#' + mc.clone().offsetHSL(0, 0, 0.12).getHexString()); gr.addColorStop(1, '#' + mc.clone().multiplyScalar(0.55).getHexString()); c.fillStyle = gr; c.fill(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 2; c.stroke(); });
  const glA = canvasTex(108, 30, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); rr(c, 1, 1, w - 2, h - 2, 9); c.fillStyle = '#fff'; c.fill(); });
  /* s30c: a faint sky reflection across the glass (the glass itself is tinted darker) */
  const glR = canvasTex(108, 30, (c, w, h) => { c.clearRect(0, 0, w, h); c.save(); rr(c, 1, 1, w - 2, h - 2, 9); c.clip(); let g2 = c.createLinearGradient(0, 0, w, h); g2.addColorStop(0, 'rgba(255,255,255,0.20)'); g2.addColorStop(0.3, 'rgba(255,255,255,0.05)'); g2.addColorStop(0.5, 'rgba(255,255,255,0)'); g2.addColorStop(0.78, 'rgba(255,255,255,0.07)'); g2.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g2; c.fillRect(0, 0, w, h);
    g2 = c.createLinearGradient(0, 0, 0, h); g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,0,0,0.25)'); c.fillStyle = g2; c.fillRect(0, 0, w, h); c.restore(); });
  [-1, 1].forEach(s => { const mx = s * 0.305, my = -0.036; const hs = new THREE.Mesh(new THREE.PlaneGeometry(0.168, 0.056), bm(0xffffff, { map: hsT, transparent: true })); hs.position.set(mx, my, -0.66); hs.rotation.y = -s * 0.15; cl.add(hs);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.042), bm(0xccd2d8, { map: mt, alphaMap: glA, transparent: true })); gl.position.set(mx, my, -0.652); gl.rotation.y = -s * 0.15; gl.userData.side = s; cl.add(gl); mirrors.push(gl);
    const rf = new THREE.Mesh(gl.geometry, bm(0xffffff, { map: glR, transparent: true, depthWrite: false })); rf.position.set(mx, my, -0.6515); rf.rotation.y = -s * 0.15; cl.add(rf);
    [-0.035, 0.035].forEach(o => { const st = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.03, 0.01), bm(mc)); st.position.set(mx + o + s * 0.004, my - 0.04, -0.665); st.rotation.z = s * 0.25; cl.add(st); }); }); /* s30c: wider, slimmer (3:1), two stalks in the team colour */
  /* s29d: Real-mode mirror glass on the housings (same live rear view / tint as the s29c glass); s29e: set into the dark housings at rim height */
  [-1, 1].forEach(s => { const gx = (MXg[0] + MXg[1]) / 2, gy = (MYg[0] + MYg[1]) / 2, gw = MXg[1] - MXg[0], gh = MYg[1] - MYg[0]; /* s30c: the glass fills the housing's recess (screen fractions) */
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(2 * gw, 2 * gh), bm(0xccd2d8, { map: mt, alphaMap: glA, transparent: true, depthWrite: false })); gl.position.set(s * (1 - 2 * gx), 2 * gy - 1, 0); gl.userData.side = s; gl.userData.ro = 29; gl.frustumCulled = false; rl.add(gl); mirrors.push(gl);
    const rf = new THREE.Mesh(gl.geometry, bm(0xffffff, { map: glR, transparent: true, depthWrite: false })); rf.position.copy(gl.position); rf.userData.ro = 30; rf.frustumCulled = false; rl.add(rf); });
  // s21d: his gloves on the grips (team colours, logo on the back, palm grip, thumb over the front) and the race-suit sleeves running back to the camera
  const gloveT = gloveTexture(team), gMat = bm(0xffffff, { map: gloveT }), palm = bm(0x1a1a1e), palm2 = bm(0x2a2a30), cuffM = bm(new THREE.Color(kit(team)[1]));
  const gloves = [], arms = [], hands = [];
  /* s29h (the player 5:15 AM: "make fingers actually gripping the wheel because now the hand is just on the front of the steering wheel"; 5:17 AM: keep every team's own
     glove and add details): the Real hand now wraps the handle. Front layer (over the face): the back of his team glove on the OUTER side of the handle, shaded as it
     turns away, padded knuckle band, stitched back panel, the kit stripe, a plain accent patch (no logo), the index finger curling over the top of the handle, the thumb
     lying across the front near the top of the handle (where real thumbs rest by the buttons), the cuff with its velcro strap. Back layer (behind the face): the
     fingertips coming round the INNER edge of the handle, seen through the gap between handle and body. Drawn for the right hand, mirrored for the left. */
  const kc = kit(team), K0 = new THREE.Color(kc[0]), lumK = K0.r * 0.3 + K0.g * 0.59 + K0.b * 0.11, lift = (c, f) => hx(c.clone().lerp(new THREE.Color(1, 1, 1), f)), sink = (c, f) => hx(c.clone().multiplyScalar(f)), dk = lumK < 0.03;
  const baseK = dk ? lift(K0, 0.035) : kc[0], hiK = lift(K0, dk ? 0.16 : 0.24), loK = dk ? '#050506' : sink(K0, 0.42), palmK = hx(K0.clone().multiplyScalar(0.4).lerp(new THREE.Color(0.035, 0.035, 0.04), 0.5)), seamK = dk ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.42)', stitchK = lumK > 0.5 ? 'rgba(0,0,0,0.38)' : 'rgba(255,255,255,0.45)';
  const handT = canvasTex(320, 504, (c, w, h) => { const X = v => (v - 0.105) / 0.095 * w, Y = v => (0.06 - v) / 0.15 * h, M = w / 0.095;
    const rr3 = (x0, y0, x1, y1, r) => { c.beginPath(); c.moveTo(x0 + r, y0); c.arcTo(x1, y0, x1, y1, r); c.arcTo(x1, y1, x0, y1, r); c.arcTo(x0, y1, x0, y0, r); c.arcTo(x0, y0, x1, y0, r); c.closePath(); };
    /* cuff + velcro strap */
    rr3(X(0.151), Y(-0.043), X(0.199), Y(-0.09), 16); c.fillStyle = kc[1]; c.fill(); c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 2; c.stroke();
    c.fillStyle = 'rgba(0,0,0,0.36)'; c.fillRect(X(0.152), Y(-0.055), X(0.198) - X(0.152), Y(-0.066) - Y(-0.055)); c.fillStyle = kc[2]; rr3(X(0.186), Y(-0.0535), X(0.199), Y(-0.0675), 5); c.fill();
    c.strokeStyle = stitchK; c.lineWidth = 1.5; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(X(0.153), Y(-0.0525)); c.lineTo(X(0.197), Y(-0.0525)); c.moveTo(X(0.153), Y(-0.0685)); c.lineTo(X(0.197), Y(-0.0685)); c.stroke(); c.setLineDash([]);
    /* back of the hand, turned outward on the outer side of the handle: rounded (lit along the knuckles, dark where it turns away) */
    const backP = () => { c.beginPath(); c.moveTo(X(0.152), Y(0.045)); c.quadraticCurveTo(X(0.178), Y(0.052), X(0.193), Y(0.036)); c.quadraticCurveTo(X(0.201), Y(0.012), X(0.198), Y(-0.012)); c.lineTo(X(0.195), Y(-0.047)); c.quadraticCurveTo(X(0.175), Y(-0.055), X(0.154), Y(-0.047)); c.quadraticCurveTo(X(0.144), Y(-0.01), X(0.152), Y(0.045)); c.closePath(); };
    let q = c.createLinearGradient(X(0.145), 0, X(0.2), 0); q.addColorStop(0, hiK); q.addColorStop(0.38, baseK); q.addColorStop(1, loK); c.fillStyle = q; backP(); c.fill();
    c.save(); backP(); c.clip();
    q = c.createLinearGradient(0, Y(0.05), 0, Y(0.0)); q.addColorStop(0, 'rgba(255,255,255,0.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, w, h); /* light from above */
    c.fillStyle = kc[1]; c.beginPath(); c.moveTo(X(0.158), Y(-0.004)); c.quadraticCurveTo(X(0.178), Y(-0.012), X(0.2), Y(0.004)); c.lineTo(X(0.2), Y(-0.004)); c.quadraticCurveTo(X(0.178), Y(-0.02), X(0.158), Y(-0.012)); c.closePath(); c.fill(); /* kit stripe */
    rr3(X(0.165), Y(0.03), X(0.194), Y(-0.038), 14); c.strokeStyle = seamK; c.lineWidth = 2; c.stroke(); c.strokeStyle = stitchK; c.lineWidth = 1.3; c.setLineDash([4, 3]); rr3(X(0.1672), Y(0.0275), X(0.1918), Y(-0.0355), 11); c.stroke(); c.setLineDash([]); /* stitched back panel */
    rr3(X(0.17), Y(-0.02), X(0.189), Y(-0.031), 5); c.fillStyle = kc[2]; c.fill(); c.fillStyle = kc[1]; c.fillRect(X(0.1725), Y(-0.0243), X(0.1865) - X(0.1725), Y(-0.0267) - Y(-0.0243)); /* plain patch, no logo */
    q = c.createLinearGradient(X(0.188), 0, X(0.2), 0); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,0.45)'); c.fillStyle = q; c.fillRect(X(0.188), 0, w, h); /* turning away */
    c.restore();
    /* the knuckles: four padded bumps running DOWN the inner edge, where the fingers fold round behind the handle (index at the top) */
    [[0.0335, 0.0155], [0.0175, 0.0152], [0.0015, 0.0146], [-0.0145, 0.0136], [-0.0285, 0.0128]].forEach(([cy, hh], i) => { const x0 = X(0.1455 + (i === 4 ? 0.004 : Math.abs(i - 1.5) * 0.0012)), x1 = X(0.1615), y0 = Y(cy + hh / 2), y1 = Y(cy - hh / 2), r = (y1 - y0) / 2;
      q = c.createLinearGradient(x0, 0, x1, 0); q.addColorStop(0, i === 4 ? baseK : hiK); q.addColorStop(1, baseK); c.fillStyle = q; c.beginPath(); c.moveTo(x1, y0); c.lineTo(x0 + r, y0); c.arc(x0 + r, y0 + r, r, -Math.PI / 2, Math.PI / 2, true); c.lineTo(x1, y1); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 2; c.stroke(); if (i < 4) { c.fillStyle = lift(K0, dk ? 0.1 : 0.16); rr3(x0 + 5, y0 + 4, x0 + (x1 - x0) * 0.62, y1 - 4, 5); c.fill(); c.strokeStyle = stitchK; c.lineWidth = 1; c.stroke(); } }); /* knuckle pads */
    c.strokeStyle = dk ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.3)'; c.lineWidth = 2; c.beginPath(); c.moveTo(X(0.153), Y(0.046)); c.quadraticCurveTo(X(0.178), Y(0.0525), X(0.192), Y(0.037)); c.stroke(); /* rim light along the top */
    /* thumb: from the ball of the thumb over the top of the handle onto the wheel's face by the buttons */
    c.fillStyle = baseK; c.beginPath(); c.ellipse(X(0.149), Y(0.039), 0.0085 * M, 0.0095 * M, -0.5, 0, 7); c.fill(); /* ball of the thumb */
    q = c.createLinearGradient(0, Y(0.054), 0, Y(0.031)); q.addColorStop(0, hiK); q.addColorStop(0.55, baseK); q.addColorStop(1, loK); c.fillStyle = q;
    c.beginPath(); c.moveTo(X(0.152), Y(0.0475)); c.quadraticCurveTo(X(0.137), Y(0.0545), X(0.122), Y(0.0505)); c.quadraticCurveTo(X(0.1165), Y(0.0445), X(0.1215), Y(0.0385)); c.quadraticCurveTo(X(0.137), Y(0.0375), X(0.152), Y(0.03)); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.55)'; c.lineWidth = 2; c.stroke();
    c.fillStyle = palmK; c.beginPath(); c.ellipse(X(0.1222), Y(0.0446), 0.0042 * M, 0.0052 * M, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(X(0.1205), Y(0.0488), 0.0035 * M, 2); /* grippy thumb tip */
    c.strokeStyle = stitchK; c.lineWidth = 1.3; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(X(0.1505), Y(0.0455)); c.quadraticCurveTo(X(0.137), Y(0.051), X(0.128), Y(0.0492)); c.stroke(); c.setLineDash([]);
    c.strokeStyle = seamK; c.lineWidth = 2; c.beginPath(); c.moveTo(X(0.1355), Y(0.052)); c.lineTo(X(0.1345), Y(0.039)); c.stroke(); /* thumb joint */ });
  const fingT = canvasTex(96, 240, (c, w, h) => { const X = v => (v - 0.118) / 0.024 * w, Y = v => (0.018 - v) / 0.06 * h;
    [[0.0062, 0.0128], [-0.0072, 0.0124], [-0.0198, 0.0112], [-0.0305, 0.0095]].forEach(([cy, hh]) => { const y0 = Y(cy + hh / 2), y1 = Y(cy - hh / 2), r = (y1 - y0) / 2;
      const q = c.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, lift(K0, dk ? 0.14 : 0.12)); q.addColorStop(0.45, dk ? lift(K0, 0.05) : palmK); q.addColorStop(1, '#050506'); c.fillStyle = q; c.beginPath(); c.moveTo(X(0.142), y0); c.lineTo(X(0.1225) + r, y0); c.arc(X(0.1225) + r, y0 + r, r, -Math.PI / 2, Math.PI / 2, true); c.lineTo(X(0.142), y1); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 1.5; c.stroke(); c.strokeStyle = seamK; c.beginPath(); c.moveTo(X(0.1275), y0 + 2); c.lineTo(X(0.1275), y1 - 2); c.stroke(); }); });
  [-1, 1].forEach(s => { const gg = new THREE.Group(); gg.position.set(s * 0.139, -0.035, 0.016); gg.rotation.z = -s * 0.1;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.084, 0.04), palm); grip.position.set(s * 0.004, 0, -0.01); gg.add(grip);   // palm + fingers round the grip (dark)
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.08, 0.018), gMat); back.position.set(s * 0.006, 0, 0.016); gg.add(back); // back of the hand, team colours + logo
    for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.017, 0.03), k % 2 ? palm2 : palm); f.position.set(-s * 0.03, 0.028 - k * 0.019, 0.008); f.rotation.y = -s * 0.3; gg.add(f); } // knuckles / fingertips over the inside edge
    const th = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.016, 0.02), gMat); th.position.set(-s * 0.026, 0.044, 0.02); th.rotation.z = s * 0.55; gg.add(th); // thumb over the front
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.031, 0.03, 10), cuffM); cuff.position.set(s * 0.008, -0.056, 0.012); gg.add(cuff);
    gg.traverse(o => { o.userData.ro = 35; }); wheel.add(gg); gloves.push(gg);
    { /* s29h: Real hand = the wrapped front layer + the fingertips behind the face (s29c box glove stays for Clear) */
      const gp = new THREE.Mesh(new THREE.PlaneGeometry(0.095, 0.15), bm(0xffffff, { map: handT, transparent: true, depthWrite: false })); gp.scale.x = s; gp.position.set(s * 0.1525, -0.015, 0.03); gp.userData.ro = 35; gp.visible = false; wheel.add(gp); hands.push(gp);
      const gf = new THREE.Mesh(new THREE.PlaneGeometry(0.024, 0.06), bm(0xffffff, { map: fingT, transparent: true, depthWrite: false })); gf.scale.x = s; gf.position.set(s * 0.13, -0.012, -0.002); gf.userData.ro = 30.4; gf.visible = false; wheel.add(gf); hands.push(gf); }
    // sleeve: from the wrist back towards the camera, out of the bottom corners of the view. s29c: the arm follows the hand on the turning wheel from a fixed
    // shoulder (it used to turn rigidly with the wheel and swung up across the screen at full lock); updated in updateCockpit
    const sg = new THREE.CylinderGeometry(0.036, 0.025, 1, 10); sg.translate(0, 0.5, 0); const r0 = y => 0.0262 + 0.0118 * y;
    const tg = new THREE.CylinderGeometry(r0(0.42), r0(0.22), 0.2, 10, 1, true); tg.translate(0, 0.32, 0);
    const arm = new THREE.Group(); const sl = new THREE.Mesh(sg, bm(new THREE.Color(kit(team)[0]).multiplyScalar(0.7))); sl.userData.ro = 34; arm.add(sl);
    const st = new THREE.Mesh(tg, bm(kit(team)[1])); st.userData.ro = 34; arm.add(st); tilt.add(arm);
    arms.push({ arm, s, w: new THREE.Vector3(s * 0.143, -0.11, 0.03), wR: new THREE.Vector3(s * 0.176, -0.086, 0.03), /* s29h: the Real wrist sits outside the handle */ sh: new THREE.Vector3(s * 0.3, -0.42, 0.34) }); });
  g.userData = { wheel, tilt, arms, halo, pillar, rl, cl, leds, drsL, plL, otL, lcd: { c: lc, t: lt, k: '' }, lcdR: { c: lcR, t: ltR, k: '' }, face, faceR, lcdM: lcd, lcdRM: lcdR, mirrors, mirTex: mt, gloves, hands, clrOnly, realOnly, ledsR, glowR, sideR };
  g.traverse(o => { if (o.material) { o.material.depthTest = false; o.material.fog = false; o.material.transparent = true; o.renderOrder = 30; } }); /* s29c: all transparent-pass, so no see-through car decal (drawn in the transparent pass) lands on top of the wheel */
  face.renderOrder = faceR.renderOrder = 31; strip.renderOrder = 32; lcd.renderOrder = lcdR.renderOrder = 32; leds.renderOrder = ledsR.renderOrder = sideR.renderOrder = 33; glowR.renderOrder = 33.5; drsL.renderOrder = plL.renderOrder = 32; // drawn over the wheel body
  g.traverse(o => { if (o.userData.ro) o.renderOrder = o.userData.ro; }); // s21d: sleeves, then gloves, over the wheel
  return g;
}
/* s29d: the Real cockpit layer fills the screen whatever the lens (rl scaled so its -1..1 meets the screen edges at 0.9 m), and the wheel is sized and placed so it
   spans CK_WW of the screen width with its top CK_WTOP up from the bottom; Clear mode keeps the s29c wheel and parts */
function ckLayout(U, clr, vfov, asp) {
  const k = (clr ? 'c' : 'r') + vfov.toFixed(2) + ':' + asp.toFixed(3); if (U._lk === k) return; U._lk = k;
  U.rl.visible = !clr; U.cl.visible = clr; U.halo.visible = !clr; U.hands.forEach(m => { m.visible = !clr; }); U.gloves.forEach(gg => gg.children.forEach(m => { if (m.geometry && m.geometry.type === 'BoxGeometry') m.visible = clr; })); U.face.visible = U.lcdM.visible = clr; U.faceR.visible = U.lcdRM.visible = !clr; U.lcd.k = U.lcdR.k = ''; if (U.clrOnly) { U.clrOnly.forEach(m => { m.visible = clr; }); U.realOnly.forEach(m => { m.visible = !clr; }); } /* s29h */ /* s29e: game-style face + colour screen in Real */
  if (clr) { U.drsL.position.set(-0.082, 0.052, 0.002); U.plL.position.set(-0.064, 0.0, 0.002); if (U.otL) U.otL.position.set(0.064, 0.052, 0.002); } else { U.drsL.position.set(-0.125, 0.0743, 0.002); U.plL.position.set(0.083, 0.058, 0.002); if (U.otL) U.otL.position.set(0.1216, 0.0755, 0.002); } /* s29m: + the OT lamp */ /* s29h: the DRS / PL buttons of the new face */
  const tv = Math.tan(vfov * Math.PI / 360), d = 0.9; U.rl.position.set(0, 0, -d); U.rl.scale.set(d * tv * asp, d * tv, 1);
  const W = U.tilt;
  if (clr) { W.position.set(0, -0.158, -0.5); W.rotation.x = -0.36; W.scale.setScalar(0.82); return; }
  const zw = 0.55, rx = 0.22, sc = CK_WW * zw * tv * asp / 0.163, ty = 0.09 * sc, nd = 2 * CK_WTOP - 1;
  W.rotation.x = -rx; W.scale.setScalar(sc); W.position.set(0, nd * tv * (zw + ty * Math.sin(rx)) - ty * Math.cos(rx), -zw);
}
function updateCockpit(G, P, spd, dt) { // s17: wheel turns with the steering, shift lights, DRS / PL lamps, the centre screen
  const U = cockpitBits.userData; { /* s29c: real lock — ~95° of wheel at hairpin speeds, ~40° at 300 km/h (fast corners need little wheel), smoothed so taps turn it like hands do */ const kmh0 = Math.abs(spd) * 3.6, lock = (95 - 55 * Math.max(0, Math.min(1, (kmh0 - 90) / 210))) * Math.PI / 180, tgt = -(P.steer || 0) * lock * (U.faceR && U.faceR.visible ? 0.7 : 1); /* s29e: the bigger Real wheel turns a touch less so the road stays clear */ U.sw = U.sw == null ? tgt : U.sw + (tgt - U.sw) * Math.min(1, dt * 14); U.wheel.rotation.z = U.sw;
    if (U.faceR && U.faceR.visible) { const a = Math.abs(U.sw); if (a > CK_KNEE) U.wheel.rotation.z = Math.sign(U.sw) * (CK_KNEE + (CK_CAP - CK_KNEE) * Math.tanh((a - CK_KNEE) / (CK_CAP - CK_KNEE))); } /* s29h: Real wheel = the same 0.7x turn up to ~26 deg, then eased into ~40 deg at hairpin lock so the hands and sleeves stay low */
    /* s29h: in tight corners the turned wheel used to lift its top corner and his glove into the road view (s29e corner shot): Real mode now lowers the wheel just
       enough that the highest point of the rim, handles and hands stays within CK_RISE of the straight-ahead top (same 0.7x turn, the road stays clear) */
    if (U.faceR && U.faceR.visible) { const c0 = Math.cos(U.wheel.rotation.z), s0 = Math.sin(U.wheel.rotation.z); let m = -1; for (const p of CK_PTS) for (let sg = -1; sg <= 1; sg += 2) { const y = p[0] * sg * s0 + p[1] * c0; if (y > m) m = y; } U.dip = Math.max(0, m - CK_RISE); U.wheel.position.y = -U.dip; } else if (U.wheel.position.y) { U.dip = 0; U.wheel.position.y = 0; } }
  if (U.arms) { const c0 = Math.cos(U.wheel.rotation.z), s0 = Math.sin(U.wheel.rotation.z), wp = U.wheel.position, d = U._ad || (U._ad = new THREE.Vector3()), up = U._au || (U._au = new THREE.Vector3(0, 1, 0)); /* s29c: arms from the hands to the shoulders */
    const rw = U.faceR && U.faceR.visible; for (const A of U.arms) { const aw = rw && A.wR ? A.wR : A.w; A.arm.position.set(aw.x * c0 - aw.y * s0 + wp.x, aw.x * s0 + aw.y * c0 + wp.y, aw.z + wp.z); d.copy(A.sh).sub(A.arm.position); const L = d.length(); A.arm.quaternion.setFromUnitVectors(up, d.multiplyScalar(1 / L)); A.arm.scale.set(1, L, 1); } }
  const kmh = Math.max(0, spd * 3.6), sf = window.Sfx, gb = sf && sf.gb && sf.gear && P === G.player ? sf.gb : null; let gear, rpm, flash;
  if (gb) { const r = gb.rpm || 0; gear = kmh < 2 ? 0 : sf.gear(); rpm = Math.max(0, Math.min(1, (r - 9300) / 2500)); flash = r >= 11800 || !!gb.lim; } /* s29h: the sound's 8-speed gearbox (the HUD gear reads it too): LEDs from ~9.3k rpm, all flash at the ~11.8-12k shift point and on the limiter */
  else { gear = kmh < 2 ? 0 : Math.min(8, 1 + Math.floor(kmh / 42)); rpm = gear === 0 ? 0.1 : gear === 8 ? Math.min(1, (kmh - 294) / 60 + 0.4) : ((kmh % 42) / 42); flash = Math.round(rpm * 15) >= 15; }
  const lit = flash ? 15 : Math.min(14, Math.round(rpm * 15)), pl = !!(G.pitLimiter && P === G.player);
  const on = (performance.now() / 70 | 0) % 2, lc = U.ledC || (U.ledC = new THREE.Color()), col = i => pl ? ((i + ((performance.now() / 250 | 0) % 2)) % 2 ? 0x3d6bff : -1) : flash ? (on ? 0x8a3cff : -1) : i < lit ? (i < 5 ? 0x19e35f : i < 10 ? 0xff2a1a : 0x3d6bff) : -1; /* pit limiter = alternate blue */
  if (U.ledsR && U.ledsR.visible) { for (let i = 0; i < 15; i++) { const v = col(i); lc.setHex(v < 0 ? 0x26272b : v); U.ledsR.setColorAt(i, lc); lc.setHex(v < 0 ? 0 : v); U.glowR.setColorAt(i, lc); } U.ledsR.instanceColor.needsUpdate = U.glowR.instanceColor.needsUpdate = true;
    const fl = (G.sc && G.sc.on) || G.vsc ? ((performance.now() / 300 | 0) % 2 ? 0xffc400 : 0x3a2c00) : 0x3a3a3e; if (U._sl !== fl) { U._sl = fl; lc.setHex(fl); for (let i = 0; i < 6; i++) U.sideR.setColorAt(i, lc); U.sideR.instanceColor.needsUpdate = true; } } /* flag lights: yellow under SC / VSC */
  else { for (let i = 0; i < 15; i++) { const v = col(i); lc.setHex(v < 0 ? 0x1a1a1a : v); U.leds.setColorAt(i, lc); } U.leds.instanceColor.needsUpdate = true; }
  U.drsL.material.color.setHex(P._drs ? 0x2bff6a : 0x111111); U.plL.material.color.setHex(P.pitS ? 0xffd000 : 0x111111); if (U.otL) { const pu = P.pu, bo = pu && pu.boost, ot = pu && pu.ot && G.session === 'race'; U.otL.material.color.setHex(bo ? ((performance.now() / 160 | 0) % 2 ? 0xffd400 : 0x332a00) : ot ? 0xff3d8a : 0x111111); } /* s29m: SM lamp = Straight Mode open; OT lamp = pink with Overtake, flashing yellow on Boost */
  U.lt = (U.lt == null ? 1 : U.lt) + dt; if (U.lt < 0.12) return; U.lt = 0;
  const lapN = G.session === 'race' && G.raceLaps ? Math.max(1, Math.min(G.raceLaps(), P.lap || 0)) + '/' + G.raceLaps() : String(Math.max(1, P.lap || 0));
  const del = (document.getElementById('hDelta') || {}).textContent || '';
  { const a = (spd - (U.lspd == null ? spd : U.lspd)) / Math.max(0.05, U.lt0 || 0.12); U.lspd = spd; U.ers = P.pu && P.pu.soc != null ? Math.max(0, Math.min(1, P.pu.soc / 4)) : Math.max(0, Math.min(1, (U.ers == null ? 0.8 : U.ers) + (a < -3 ? 0.03 : spd > 60 && a > 0.3 ? -0.012 : 0.002))); } /* s29m: the real battery (4 MJ store) */ // s24a: ERS store: harvests under braking, deploys on full-throttle acceleration
  if (G.session === 'race' && (U.posT = (U.posT || 0) + 1) % 4 === 1 && G.standings) { try { U.pos = G.standings().indexOf(P) + 1; } catch (e) { } }
  const dm = del.match(/([−+-])\s?(\d+\.\d+)/); const key = gear + '|' + Math.round(kmh) + '|' + lapN + '|' + (dm ? dm[0] : '') + '|' + (P.pitS ? 1 : 0) + '|' + Math.round((U.ers || 0) * 100) + '|' + (U.pos || 0) + '|' + (P.pu ? (P.pu.ot ? 1 : 0) + (P.pu.boost ? 2 : 0) + (P.pu.hm ? 4 : 0) + (P._drs ? 8 : 0) : 0);
  if (U.faceR.visible) { /* s29e: the game-style colour screen (Real mode) */
    const tt = P.tt, tw = i => tt && tt.b ? 0.7 * tt.b[i] + 0.3 * tt.s[i] : null, tts = [0, 1, 2, 3].map(i => { const v = tw(i); return v == null ? null : Math.round(v); });
    const kR = key + '|' + tts.map(v => v == null ? '' : Math.round(v / 2)).join(',') + '|' + (P._drs ? 1 : 0); if (kR === U.lcdR.k) return; U.lcdR.k = kR;
    const c = U.lcdR.c.getContext('2d'), box = (x0, y0, w, h, bg) => { c.fillStyle = bg; c.fillRect(x0, y0, w, h); };
    box(0, 0, 512, 264, '#000');
    c.textBaseline = 'middle';
    box(6, 6, 150, 40, '#1565c0'); c.fillStyle = '#fff'; c.font = 'bold 26px Arial'; c.textAlign = 'center'; c.fillText('LAP ' + lapN, 81, 27);
    { const neg = dm ? dm[1] !== '+' : true; box(166, 6, 180, 40, dm ? (neg ? '#1b7a34' : '#a32020') : '#26282d'); c.fillStyle = '#fff'; c.font = 'bold 28px Arial'; c.fillText(dm ? (neg ? '-' : '+') + dm[2] : '--.---', 256, 27); }
    box(356, 6, 150, 40, '#fdd835'); c.fillStyle = '#111'; c.font = 'bold 28px Arial'; c.fillText(U.pos ? 'P' + U.pos : (G.session === 'race' ? 'P-' : 'PUSH'), 431, 27);
    c.strokeStyle = '#fff'; c.lineWidth = 4; c.strokeRect(200, 56, 112, 140); c.fillStyle = '#fff'; c.font = 'bold 128px Arial'; c.textAlign = 'center'; c.fillText(gear === 0 ? 'N' : String(gear), 256, 132);
    c.textAlign = 'right'; c.font = 'bold 66px Arial'; c.fillStyle = '#fff'; c.fillText(String(Math.round(kmh)), 190, 106); c.font = 'bold 18px Arial'; c.fillStyle = '#9ad'; c.fillText('KM/H', 190, 146);
    c.textAlign = 'left'; c.font = 'bold 20px Arial'; c.fillStyle = '#4dd0e1'; c.fillText('BB 56.5', 12, 182);
    const tc = v => v == null ? '#333' : v < 65 ? '#1e88e5' : v < 82 ? '#00acc1' : v < 108 ? '#2e9d4a' : v < 120 ? '#f9a825' : '#e53935';
    [[324, 58], [420, 58], [324, 128], [420, 128]].forEach(([x0, y0], i) => { box(x0, y0, 86, 62, tc(tts[i])); c.fillStyle = '#fff'; c.font = 'bold 30px Arial'; c.textAlign = 'center'; c.fillText(tts[i] == null ? '--' : tts[i] + '°', x0 + 43, y0 + 33); });
    if (P.tyre && P.tyre.c) { c.fillStyle = '#000'; c.beginPath(); c.arc(416, 124, 15, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = 'bold 18px Arial'; c.fillText(String(P.tyre.c).slice(0, 1), 416, 125); }
    { const e = U.ers || 0; c.fillStyle = '#fff'; c.font = 'bold 20px Arial'; c.textAlign = 'left'; c.fillText('ERS', 8, 232); const x0 = 58, w = 330, n = 16;
      for (let i = 0; i < n; i++) { const on = i < Math.round(e * n); c.fillStyle = on ? (i < 4 ? '#e53935' : i < 9 ? '#fdd835' : '#43a047') : '#1d1f24'; c.fillRect(x0 + i * w / n + 1, 214, w / n - 3, 36); } }
    { const pu = P.pu, st = P.pitS ? ['PIT', '#fdd835', '#111'] : pu && pu.boost ? ['BOOST', '#ffd400', '#111'] : pu && pu.ot && G.session === 'race' ? ['OT', '#ff3d8a', '#fff'] : P._drs ? ['SM', '#2bff6a', '#111'] : pu && pu.hm ? ['CHRG', '#1b7a34', '#fff'] : [Math.round((U.ers || 0) * 100) + '%', '#6a1b9a', '#fff']; /* s29m: Boost / Overtake / Straight Mode / recharging / battery % */ box(398, 210, 108, 44, st[1]); c.fillStyle = st[2]; c.font = 'bold 26px Arial'; c.textAlign = 'center'; c.fillText(st[0], 452, 233); }
    c.textBaseline = 'alphabetic'; U.lcdR.t.needsUpdate = true; return; }
  if (key === U.lcd.k) return; U.lcd.k = key;
  const c = U.lcd.c.getContext('2d'); c.fillStyle = '#04110a'; c.fillRect(0, 0, 256, 128);
  c.fillStyle = '#0e2a1a'; c.fillRect(4, 4, 248, 120);
  c.textAlign = 'center'; c.fillStyle = '#ffffff'; c.font = 'bold 74px Arial'; c.fillText(gear === 0 ? 'N' : String(gear), 128, 82);
  c.font = 'bold 30px Arial'; c.textAlign = 'left'; c.fillStyle = '#9ff0b8'; c.fillText(String(Math.round(kmh)), 10, 40); c.font = 'bold 14px Arial'; c.fillText('KM/H', 12, 58);
  c.textAlign = 'right'; c.fillStyle = '#ffffff'; c.font = 'bold 22px Arial'; c.fillText('L ' + lapN, 246, 34);
  if (dm) { const neg = dm[1] !== '+'; c.fillStyle = neg ? '#36e06a' : '#ff4a4a'; c.font = 'bold 22px Arial'; c.fillText((neg ? '-' : '+') + dm[2], 246, 66); }
  { const e = U.ers || 0; c.fillStyle = '#123'; c.fillRect(10, 72, 60, 12); c.fillStyle = e > 0.25 ? '#2fd0ff' : '#ff5a3a'; c.fillRect(10, 72, 60 * e, 12); c.fillStyle = '#cfefff'; c.font = 'bold 13px Arial'; c.textAlign = 'left'; c.fillText('ERS ' + Math.round(e * 100) + '%', 10, 100); }
  if (U.pos) { c.textAlign = 'right'; c.fillStyle = '#ffd34a'; c.font = 'bold 22px Arial'; c.fillText('P' + U.pos, 246, 98); }
  if (P.pitS) { c.fillStyle = '#ffd000'; c.textAlign = 'center'; c.font = 'bold 18px Arial'; c.fillText('PIT LIMITER', 128, 116); }
  else { c.fillStyle = '#7fbf98'; c.textAlign = 'center'; c.font = 'bold 14px Arial'; c.fillText(P.pu && P.pu.boost ? 'BOOST' : P.pu && P.pu.ot && G.session === 'race' ? 'OVERTAKE' : P._drs ? 'STRAIGHT MODE' : (G.session === 'race' ? 'RACE' : 'PUSH'), 128, 116); }
  U.lcd.t.needsUpdate = true;
}
function drsZones(T) { // s17: where the rear-wing flap opens — straight for the next ~160 m (2026 straight-line mode)
  const N = T.N, look = Math.max(10, Math.round(160 / (T.step || 2))), z = new Uint8Array(N);
  for (let i = 0; i < N; i++) { let ok = 1; for (let j = 0; j < look; j++) { if (Math.abs(T.K[(i + j) % N]) > 0.004) { ok = 0; break; } } z[i] = ok; }
  return z;
}


// ---------- s16: real elevation ----------
// every static piece (road paint, kerbs, walls, stands, pit building, bridges, tunnel) stands on the height field: big merged meshes are bent
// vertex by vertex, small objects are lifted whole; instanced objects per instance. Dynamic things (cars, crews, smoke) add the height themselves.
/* s30n (the player, Nov 8: "with the big track ... it was lagging"): every ground layer, run-off, kerb, land and scenery mesh was ONE mesh for the whole circuit,
   most with frustumCulled = false, so each frame (and each mirror / water pass) sent the whole 25.8 km of Pescara to the GPU (2.4 M triangles a pass, 4.6 M with the mirrors,
   against 0.7 M at Monza). Here, once the track is built and lifted, each big mesh is cut into square cells of the land: the cells keep the SAME vertex buffers (shared,
   no copy), the same material, render order and transform; each cell gets its own bounding sphere and is frustum-culled by the camera that draws it (main view, mirrors,
   water). Nothing moves, nothing changes look: only the cells that are completely outside the picture (behind, beside, beyond the far plane) are skipped. */
const S30N = { per: 16000, cell: 450, minTri: 8000, minR: 600, n: 0, made: 0, skip: [] };
const S30N_OFF = new THREE.Sphere(new THREE.Vector3(0, -1e8, 0), 0); /* the emptied parent: always outside every frustum */
function s30nCell(bb, tris) { /* the cell side: few cells for a small mesh (each cell is one more draw call), more for the big land / run-off meshes */ const mx = tris >= 200000 ? 40 : tris >= 30000 ? 16 : 8, a = Math.max(1, (bb.max.x - bb.min.x) * (bb.max.z - bb.min.z)); return Math.max(S30N.cell, Math.sqrt(a / mx)); }
function s30nSplitMesh(o, cell, k0) {
  const g = o.geometry, pa = g && g.attributes && g.attributes.position; if (!pa || pa.itemSize !== 3 || pa.isInterleavedBufferAttribute) return 0;
  if (Array.isArray(o.material) || (g.groups && g.groups.length > 1) || g.morphAttributes && Object.keys(g.morphAttributes).length || o.isSkinnedMesh || o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) return 0;
  if (g.drawRange.start !== 0 || (g.drawRange.count !== Infinity && g.drawRange.count < (g.index ? g.index.count : pa.count))) return 0;
  const ix = g.index ? g.index.array : null, nT = Math.floor((ix ? ix.length : pa.count) / 3); if (nT < S30N.minTri) return 0;
  if (!g.boundingSphere) g.computeBoundingSphere(); if (!g.boundingSphere || g.boundingSphere.radius < S30N.minR) return 0;
  if (!g.boundingBox) g.computeBoundingBox(); if (!o.userData.s30nCell) cell = s30nCell(g.boundingBox, nT); else cell = o.userData.s30nCell; const P = pa.array, vi = t => ix ? ix[t] : t; const map = new Map(), keys = new Int32Array(nT);
  for (let t = 0; t < nT; t++) { const a = vi(3 * t) * 3, b = vi(3 * t + 1) * 3, c = vi(3 * t + 2) * 3; const cx = (P[a] + P[b] + P[c]) / 3, cz = (P[a + 2] + P[b + 2] + P[c + 2]) / 3;
    const k = (Math.floor(cx / cell) + 4096) * 8192 + (Math.floor(cz / cell) + 4096); keys[t] = k; map.set(k, (map.get(k) || 0) + 1); }
  if (nT / map.size > S30N.per && cell > S30N.cell + 50) { const r = s30nSplitMesh.depth = (s30nSplitMesh.depth || 0) + 1; if (r < 4) { o.userData.s30nCell = cell / 2; const k = s30nSplitMesh(o, cell / 2, k0); s30nSplitMesh.depth = r - 1; return k; } s30nSplitMesh.depth = r - 1; } /* big cells of a dense mesh: halve them (at most 3 times) */
  if (map.size < 2) return 0;
  const big = pa.count > 65535, lists = new Map(); map.forEach((n, k) => lists.set(k, { a: big ? new Uint32Array(n * 3) : new Uint16Array(n * 3), n: 0 }));
  for (let t = 0; t < nT; t++) { const L = lists.get(keys[t]); L.a[L.n++] = vi(3 * t); L.a[L.n++] = vi(3 * t + 1); L.a[L.n++] = vi(3 * t + 2); }
  const tr = !!(o.material && o.material.transparent), ro = o.renderOrder + (tr ? k0 * 1e-6 : 0), v = new THREE.Vector3(), bb = new THREE.Box3();
  lists.forEach(L => { const cg = new THREE.BufferGeometry(); for (const nm in g.attributes) cg.setAttribute(nm, g.attributes[nm]); cg.setIndex(new THREE.BufferAttribute(L.a, 1));
    bb.makeEmpty(); for (let q = 0; q < L.a.length; q++) { const j = L.a[q] * 3; v.set(P[j], P[j + 1], P[j + 2]); bb.expandByPoint(v); } cg.boundingBox = bb.clone(); const sp = new THREE.Sphere(); bb.getCenter(sp.center);
    let r2 = 0; for (let q = 0; q < L.a.length; q++) { const j = L.a[q] * 3, dx = P[j] - sp.center.x, dy = P[j + 1] - sp.center.y, dz = P[j + 2] - sp.center.z, d = dx * dx + dy * dy + dz * dz; if (d > r2) r2 = d; } sp.radius = Math.sqrt(r2) + 0.01; cg.boundingSphere = sp;
    const m = new THREE.Mesh(cg, o.material); m.renderOrder = ro; m.frustumCulled = true; m.name = (o.name || '') + '~c'; m.userData = { s30n: 1, noLift: true, lifted: true }; m.matrixAutoUpdate = false; o.add(m); S30N.made++; });
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)); eg.boundingSphere = S30N_OFF.clone(); eg.boundingBox = new THREE.Box3(new THREE.Vector3(0, -1e8, 0), new THREE.Vector3(0, -1e8, 0));
  o.userData.s30nGeo = g; o.geometry = eg; o.frustumCulled = true; S30N.n++; return lists.size; }
function s30nSplitInst(o, cell) {
  const n = o.count; if (n < 24 || o.instanceMatrix.isInterleavedBufferAttribute || Array.isArray(o.material) || o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) return 0;
  const g = o.geometry, pc = g.index ? g.index.count / 3 : g.attributes.position.count / 3; if (pc * n < S30N.minTri) return 0;
  o.computeBoundingSphere(); if (!o.boundingSphere || o.boundingSphere.radius < S30N.minR) return 0;
  const E = o.instanceMatrix.array, ib = new THREE.Box3(), iv = new THREE.Vector3(); for (let k = 0; k < n; k++) ib.expandByPoint(iv.set(E[k * 16 + 12], 0, E[k * 16 + 14])); cell = Math.max(S30N.cell, Math.sqrt(Math.max(1, (ib.max.x - ib.min.x) * (ib.max.z - ib.min.z)) / 12)); const m4 = new THREE.Matrix4(), map = new Map();
  for (let k = 0; k < n; k++) { const x = E[k * 16 + 12], z = E[k * 16 + 14], key = (Math.floor(x / cell) + 4096) * 8192 + (Math.floor(z / cell) + 4096); if (!map.has(key)) map.set(key, []); map.get(key).push(k); }
  if (map.size < 2) return 0; const col = new THREE.Color();
  map.forEach(ks => { const im = new THREE.InstancedMesh(g, o.material, ks.length); ks.forEach((k, j) => { o.getMatrixAt(k, m4); im.setMatrixAt(j, m4); if (o.instanceColor) { o.getColorAt(k, col); im.setColorAt(j, col); } });
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere(); im.renderOrder = o.renderOrder; im.frustumCulled = true; im.name = (o.name || '') + '~c'; im.userData = { s30n: 1, noLift: true, lifted: true }; im.matrixAutoUpdate = false; o.add(im); S30N.made++; });
  o.count = 0; o.boundingSphere = S30N_OFF.clone(); o.frustumCulled = true; S30N.n++; return map.size; }
function s30nChunk(roots, T, skip) { const cell = S30N.cell, list = [];
  roots.forEach(r => { if (r) r.traverse(o => { if (o.userData && o.userData.s30n) return; list.push(o); }); });
  let k0 = 0; list.forEach(o => { if (!o.isMesh) return; for (let p = o; p; p = p.parent) if (skip.indexOf(p) >= 0 || (p.userData && p.userData.noChunk)) return; if (o.name === 'racingLine') return;
    k0++; try { if (o.isInstancedMesh) s30nSplitInst(o, cell); else if (!o.isLine && !o.isPoints && !o.isSprite) s30nSplitMesh(o, cell, k0); } catch (e) { if (!S30N.err) { S30N.err = 1; console.warn('s30n chunk', e); } } }); }
V._s30n = S30N;
function cutFoot(root, foot, margin) { // s19: drop the triangles whose centre lies over the open pit-exit trench
  const CS = 10, H = new Map(); for (const f of foot) { const k = Math.floor(f[0] / CS) * 100003 + Math.floor(f[1] / CS); let a = H.get(k); if (!a) H.set(k, a = []); a.push(f); }
  const R = Math.ceil((margin + 6) / CS), inF = (x, z) => { const gx = Math.floor(x / CS), gz = Math.floor(z / CS); for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { const L = H.get((gx + a) * 100003 + gz + b); if (!L) continue; for (const f of L) if (Math.hypot(f[0] - x, f[1] - z) < f[2] + margin) return true; } return false; };
  const v = new THREE.Vector3(); root.updateMatrixWorld(true);
  root.traverse(o => { if (!o.isMesh || o.isInstancedMesh || !o.geometry || !o.geometry.attributes.position) return; const g = o.geometry, pa = g.attributes.position, mw = o.matrixWorld;
    const W = k => { v.fromBufferAttribute(pa, k).applyMatrix4(mw); return [v.x, v.z]; };
    if (g.index) { const ix = g.index.array, out = []; for (let t = 0; t < ix.length; t += 3) { const a = W(ix[t]), b = W(ix[t + 1]), c = W(ix[t + 2]); if (!inF((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3)) out.push(ix[t], ix[t + 1], ix[t + 2]); } if (out.length < ix.length) g.setIndex(out); }
    else { let n = 0; for (let t = 0; t + 2 < pa.count; t += 3) { const a = W(t), b = W(t + 1), c = W(t + 2); if (inF((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3)) { for (let q = 1; q < 3; q++) pa.setXYZ(t + q, pa.getX(t), pa.getY(t), pa.getZ(t)); n++; } } if (n) pa.needsUpdate = true; } }); }
function liftAll(root, T, seen, fn) { const hF = fn || hDec;
  if (!root || !T || !T.hf) return; root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4(), v = new THREE.Vector3(), mt = new THREE.Matrix4();
  const walk = o => {
    if (o.userData.noLift || o.userData.lifted) return;
    if (o.isInstancedMesh) { for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, mt); v.setFromMatrixPosition(mt).applyMatrix4(o.matrixWorld); mt.elements[13] += hF(T, v.x, v.z); o.setMatrixAt(k, mt); } o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere && o.computeBoundingSphere(); o.userData.lifted = true; return; }
    if (o.isMesh && o.geometry && o.geometry.attributes.position) {
      const g = o.geometry, pa = g.attributes.position;
      if (!seen.has(g)) { seen.add(g); inv.copy(o.matrixWorld).invert();
        const ai = g.attributes.aIdx, sz = ai && window.F1D && window.F1D.surfZ; /* s29s: a road ribbon vertex stands on its own stretch's surface (surfZ: the ground + banking / ramp), the exact height the cars ride */
        for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld); v.y += sz ? sz(T, ai.getX(i), v.x, v.z) : hF(T, v.x, v.z); v.applyMatrix4(inv); pa.setXYZ(i, v.x, v.y, v.z); }
        pa.needsUpdate = true; g.computeBoundingSphere(); g.computeBoundingBox(); }
      else { v.setFromMatrixPosition(o.matrixWorld); o.position.y += hF(T, v.x, v.z); o.updateMatrixWorld(true); }
      o.userData.lifted = true; return;
    }
    if (o.isSprite || o.isPoints || o.isLine) { v.setFromMatrixPosition(o.matrixWorld); o.position.y += hF(T, v.x, v.z); o.userData.lifted = true; return; }
    o.children.forEach(walk);
  };
  walk(root);
}
function buildTerrain(T) { // the grass itself follows the land (16 m grid), a little under the road paint so the paint always wins the depth test
  const F = T.hf, pos = [], uv = [], idx = [], nx = F.nx, ny = F.ny, one = !!T.gx; /* s29s: on the one-ground tracks the grid vertices stand on G itself (buildGround lowers only what the road bed must cover) */
  for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) { const x = F.gx0 + a * F.CS, z = F.gy0 + b * F.CS; pos.push(x, one ? hAt(T, x, z) : (F.hg || F.h)[b * nx + a] - 0.4, z); uv.push(x / 50, -z / 50); }
  for (let b = 0; b < ny - 1; b++) for (let a = 0; a < nx - 1; a++) { const k = b * nx + a; idx.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const tex = grass.material.map.clone(); tex.repeat.set(1, 1); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.needsUpdate = true;
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, color: grass.material.color.clone(), side: THREE.DoubleSide }));
  m.renderOrder = 0.2; m.frustumCulled = false; m.userData.lifted = true; m.name = 'terrain'; return m;
}
/* s29s: the corridor offsets (barrier + 1.5 m flat, pit lane included) go to the one ground function before anything is lifted */
function gndReady(T) { const F = window.F1D; if (!T || !T.gx || !F || !F.gndOff) return null; const D = prepTrack(T, HW, V.theme || {}); F.gndOff(T, D); return D; }
/* s29s: a triangle lookup for a ground mesh (grid or map) in world space (both sit at the origin) */
function triIndex(g, CSz) { const pa = g.attributes.position, ix = g.index ? g.index.array : null, n = ix ? ix.length : pa.count, cs = CSz || 8, m = new Map();
  for (let t = 0; t + 2 < n; t += 3) { const a = ix ? ix[t] : t, b = ix ? ix[t + 1] : t + 1, c = ix ? ix[t + 2] : t + 2; const xs = [pa.getX(a), pa.getX(b), pa.getX(c)], zs = [pa.getZ(a), pa.getZ(b), pa.getZ(c)];
    const x0 = Math.floor(Math.min(...xs) / cs), x1 = Math.floor(Math.max(...xs) / cs), z0 = Math.floor(Math.min(...zs) / cs), z1 = Math.floor(Math.max(...zs) / cs);
    for (let p = x0; p <= x1; p++) for (let q = z0; q <= z1; q++) { const k = p * 100003 + q; let L = m.get(k); if (!L) m.set(k, L = []); L.push(t); } }
  const at = (x, z, out) => { const L = m.get(Math.floor(x / cs) * 100003 + Math.floor(z / cs)); if (!L) return null;
    for (const t of L) { const a = ix ? ix[t] : t, b = ix ? ix[t + 1] : t + 1, c = ix ? ix[t + 2] : t + 2, x0 = pa.getX(a), z0 = pa.getZ(a), x1 = pa.getX(b), z1 = pa.getZ(b), x2 = pa.getX(c), z2 = pa.getZ(c);
      const d = (z1 - z2) * (x0 - x2) + (x2 - x1) * (z0 - z2); if (Math.abs(d) < 1e-9) continue; const l0 = ((z1 - z2) * (x - x2) + (x2 - x1) * (z - z2)) / d, l1 = ((z2 - z0) * (x - x2) + (x0 - x2) * (z - z2)) / d, l2 = 1 - l0 - l1;
      if (l0 < -1e-6 || l1 < -1e-6 || l2 < -1e-6) continue; if (out) { out[0] = a; out[1] = b; out[2] = c; } return l0 * pa.getY(a) + l1 * pa.getY(b) + l2 * pa.getY(c); } return null; };
  return { at }; }
/* s29s: the ROAD BED. A ground ribbon along every stretch of the lap, from the centre line out past the barrier to where the corridor has blended back into the
   land, with a vertex at every 2 m sample and at the edges that matter (white line, run-off edge, the barrier itself). Under the paint it sits 1.5 cm below the
   road surface the cars ride (surfZ), from the run-off edge out it is exactly the ground G (so every barrier base touches it), and its outer edge lands exactly
   on the coarse grass / map mesh, which is pushed down wherever it would rise through the bed. It writes depth, so a crest or a bank hides the road behind it
   (the road paint itself does not write depth: before, on a climb, the far side of the track showed through the near road and under the walls). */
function buildGround(T, gm, mat, uvAt, order) {
  const F = window.F1D, X = T.gx, D = T._d3; if (!X || !D || !F || !F.surfZ) return null; const N = T.N, g = gm.geometry, pa = g.attributes.position, low = i => lowAt(T, i);
  const RS = 6, NR = 3 + RS + 3 + 2 + 1, KR = 2 + RS; /* rows per side: 0, verge, run-off inner edge, the run-off ribbon's RS lanes (its own vertices: track3d RUNOFF_SUB), off-0.3, off (the barrier), off+0.8, 2 blend, outer */
  const rowsOf = (s, j) => { const off = Math.max(HW + 1.2, D.off[s][j]), e = D.edg[s][j], ee = D.roE[s][j], lm = Math.max(ee + 1.6, D.lin[s][j]); let ro = Math.max(off + 1.5, X.r1[s][j]); const r = [0, HW + 0.45, e];
    for (let k = 1; k <= RS; k++) r.push(e + (ee - e) * k / RS); r.push(off - 0.3, off, off + 0.8); for (let k = 1; k <= 2; k++) r.push(off + 0.8 + (ro - off - 0.8) * k / 3); r.push(ro);
    for (let k = 1; k < r.length; k++) if (r[k] < r[k - 1] + 0.02) r[k] = r[k - 1] + 0.02;
    if (r[NR - 1] > lm) { const a = r[KR], f = (lm - a) / Math.max(1e-3, r[NR - 1] - a); for (let k = KR + 1; k < NR; k++) r[k] = a + 0.02 * (k - KR) + (r[k] - a) * Math.max(0, f); } return r; }; /* inside a bend the ribbon stops short of folding over itself (track3d D.lin); past it the coarse ground (on G) carries on */
  const yOf = (s, j, o, x, z) => { if (!low(j)) return hAt(T, x, z) - 0.03; const off = Math.max(HW + 1.2, D.off[s][j]), gz = hAt(T, x, z); if (o >= off) return gz; const rz = F.surfZ(T, j, x, z) - 0.015; if (o <= off - 0.6) return rz; const f = (o - (off - 0.6)) / 0.6; return rz + (gz - rz) * f; };
  const P = new Float32Array(2 * N * NR * 3); /* [side][sample][row] xyz */
  for (let s = 0; s < 2; s++) { const sg = s ? -1 : 1; for (let j = 0; j < N; j++) { const r = rowsOf(s, j), nx = -T.TY[j] * sg, nz = T.TX[j] * sg; for (let k = 0; k < NR; k++) { const o = r[k], x = T.X[j] + nx * o, z = T.Y[j] + nz * o, q = ((s * N + j) * NR + k) * 3; P[q] = x; P[q + 1] = k === NR - 1 ? NaN : yOf(s, j, o, x, z); P[q + 2] = z; } } }
  /* push the coarse ground under the bed (5 cm under it, at every bed vertex and quad centre) */
  const TI = triIndex(g, 8), tv = [0, 0, 0]; let lowered = 0; const lowerAt = (x, z, ymax) => { const y = TI.at(x, z, tv); if (y == null || y <= ymax) return; const e = y - ymax; for (const a of tv) pa.setY(a, pa.getY(a) - e); lowered++; };
  for (let pass = 0; pass < 2; pass++) for (let s = 0; s < 2; s++) for (let j = 0; j < N; j++) { const jn = (j + 1) % N; for (let k = 0; k < NR - 1; k++) { const q = ((s * N + j) * NR + k) * 3, q2 = ((s * N + jn) * NR + k) * 3;
    lowerAt(P[q], P[q + 2], P[q + 1] - 0.05); if (k < NR - 2) { const q1 = q + 3, q3 = q2 + 3; lowerAt((P[q] + P[q1] + P[q2] + P[q3]) / 4, (P[q + 2] + P[q1 + 2] + P[q2 + 2] + P[q3 + 2]) / 4, (P[q + 1] + P[q1 + 1] + P[q2 + 1] + P[q3 + 1]) / 4 - 0.05); lowerAt((P[q] + P[q2]) / 2, (P[q + 2] + P[q2 + 2]) / 2, (P[q + 1] + P[q2 + 1]) / 2 - 0.05); } } }
  pa.needsUpdate = true; g.computeBoundingSphere(); g.computeBoundingBox();
  for (let s = 0; s < 2; s++) for (let j = 0; j < N; j++) { const q = ((s * N + j) * NR + NR - 1) * 3, y = TI.at(P[q], P[q + 2]); P[q + 1] = y == null ? hAt(T, P[q], P[q + 2]) : y; } /* the outer edge = the coarse ground's own surface */
  const pos = [], uv = [], idx = []; let nv = 0; const vtx = (x, y, z) => { pos.push(x, y, z); const u = uvAt(x, z); uv.push(u[0], u[1]); return nv++; };
  for (let s = 0; s < 2; s++) { const base = nv; for (let j = 0; j < N; j++) for (let k = 0; k < NR; k++) { const q = ((s * N + j) * NR + k) * 3; vtx(P[q], P[q + 1], P[q + 2]); }
    for (let j = 0; j < N; j++) { const jn = (j + 1) % N; for (let k = 0; k < NR - 1; k++) { const a = base + j * NR + k, b = base + jn * NR + k; idx.push(a, a + 1, b + 1, a, b + 1, b); } } /* the same diagonal as the road / run-off ribbons (inner at j to outer at j+1): coplanar with the paint */
    const sk = nv; for (let j = 0; j < N; j++) { const q = ((s * N + j) * NR + NR - 1) * 3; vtx(P[q], P[q + 1] - 1.5, P[q + 2]); } /* a skirt under the outer edge: no hairline crack against the coarse mesh */
    for (let j = 0; j < N; j++) { const jn = (j + 1) % N, a = base + j * NR + NR - 1, b = base + jn * NR + NR - 1; idx.push(a, b, sk + j, sk + j, b, sk + jn); } }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); bg.setIndex(idx);
  const m = new THREE.Mesh(bg, mat); m.renderOrder = order; m.frustumCulled = false; m.name = 'apron'; m.userData.lifted = true; m.userData.noLift = true; m.userData.lowered = lowered; return m;
}
// ---------- satellite / street ground ----------
const TILE = { sat: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`, map: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png` };
const lon2tx = (lon, z) => (lon + 180) / 360 * Math.pow(2, z);
const lat2ty = (lat, z) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * Math.pow(2, z); };
const tx2lon = (x, z) => x / Math.pow(2, z) * 360 - 180;
const ty2lat = (y, z) => { const n = Math.PI - 2 * Math.PI * y / Math.pow(2, z); return 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))); };
function buildSat(T, kind) {
  const c = T.def.c, sc = T.scale, [x0, y0, x1, y1] = T.bounds, M = 260;
  const m2ll = (x, y) => [c[0] - y / sc / 110540, c[1] + x / sc / (111320 * Math.cos(c[0] * Math.PI / 180))];
  const ll2w = (lat, lon) => [(lon - c[1]) * 111320 * Math.cos(c[0] * Math.PI / 180) * sc, -(lat - c[0]) * 110540 * sc];
  const [latN, lonW] = m2ll(x0 - M, y0 - M), [latS, lonE] = m2ll(x1 + M, y1 + M);
  const cap = Math.min(3072, V.maxTex || 2048);
  let z = 18, tx0, tx1, ty0, ty1;
  for (; z >= 12; z--) { tx0 = Math.floor(lon2tx(lonW, z)); tx1 = Math.floor(lon2tx(lonE, z)); ty0 = Math.floor(lat2ty(latN, z)); ty1 = Math.floor(lat2ty(latS, z)); if ((tx1 - tx0 + 1) * 256 <= cap && (ty1 - ty0 + 1) * 256 <= cap) break; }
  const nx = tx1 - tx0 + 1, ny = ty1 - ty0 + 1;
  const cv = document.createElement('canvas'); cv.width = nx * 256; cv.height = ny * 256; const ctx = cv.getContext('2d');
  ctx.fillStyle = kind === 'sat' ? '#3b4a33' : '#e8e4da'; ctx.fillRect(0, 0, cv.width, cv.height);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = V.aniso || 1;
  // grid mesh whose vertices follow the tile grid exactly (Mercator rows)
  const SEG = T.hf ? Math.max(96, Math.min(240, Math.ceil(Math.max(x1 - x0, y1 - y0) / 18))) : 24, /* s18b: ~18 m cells on real-elevation tracks (was ~50 m: the map ground cut through the road in dips) */ pos = [], uv = [], idx = []; // s16: finer where the land has real elevation
  for (let j = 0; j <= SEG; j++) for (let i = 0; i <= SEG; i++) {
    const tx = tx0 + nx * i / SEG, ty = ty0 + ny * j / SEG; const w = ll2w(ty2lat(ty, z), tx2lon(tx, z));
    pos.push(w[0], 0, w[1]); uv.push(i / SEG, 1 - j / SEG);
  }
  for (let j = 0; j < SEG; j++) for (let i = 0; i < SEG; i++) { const a = j * (SEG + 1) + i, b = a + 1, d = a + SEG + 1, e = d + 1; idx.push(a, d, b, b, d, e); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, groundMat({ map: tex })); mesh.renderOrder = 0.5; mesh.frustumCulled = false; mesh.userData.uvAt = (x, y) => { const [la, lo] = m2ll(x, y); return [(lon2tx(lo, z) - tx0) / nx, 1 - (lat2ty(la, z) - ty0) / ny]; }; /* s29s: world -> imagery uv (the road bed) */
  let loaded = 0, failed = 0, dirty = false; const total = nx * ny;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const img = new Image(); img.crossOrigin = 'anonymous'; img.decoding = 'async';
    img.onload = () => { ctx.drawImage(img, i * 256, j * 256); loaded++; dirty = true; };
    img.onerror = () => { failed++; };
    img.src = TILE[kind](z, tx0 + i, ty0 + j);
  }
  mesh.userData.tick = () => { if (dirty) { dirty = false; tex.needsUpdate = true; } };
  mesh.userData.stats = () => ({ z, tiles: total, loaded, failed, px: [cv.width, cv.height] });
  return mesh;
}


// ---------- s11 weather: grey sky, wet tarmac, rain streaks, spray ----------
let wxKey = '', rainA = null, rainB = null, spray = null, sprayN = 0;
const SP_MAX = 900, spP = new Float32Array(SP_MAX * 3), spV = new Float32Array(SP_MAX * 3), spL = new Float32Array(SP_MAX);
const GREY_TOP = new THREE.Color('#454e57'), GREY_HOR = new THREE.Color('#78828c'), GREY_FOG = new THREE.Color('#6e7882'); // s23d: darker rain sky
function buildRain() {
  const n = 2200, R = 30, H = 26, pos = new Float32Array(n * 6); // s23d: much heavier rain (was 700 streaks)
  for (let i = 0; i < n; i++) { const x = (Math.random() * 2 - 1) * R, y = Math.random() * H, z = (Math.random() * 2 - 1) * R, l = 1.1 + Math.random() * 1.3; pos.set([x, y, z, x + 0.16, y - l, z + 0.06], i * 6); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, H / 2, 0), 60);
  const mat = new THREE.LineBasicMaterial({ color: 0xdae6f2, transparent: true, opacity: 0.55, depthWrite: false, fog: false });
  rainA = new THREE.LineSegments(geo, mat); rainB = new THREE.LineSegments(geo, mat); rainA.userData.n = n; rainA.userData.H = H; rainA.frustumCulled = rainB.frustumCulled = false; rainA.renderOrder = rainB.renderOrder = 20; sceneO.add(rainA); sceneO.add(rainB);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(spP, 3)); sg.setDrawRange(0, 0);
  const tex = canvasTex(32, 32, (x, w, h) => { const g = x.createRadialGradient(16, 16, 1, 16, 16, 15); g.addColorStop(0, 'rgba(235,240,245,.9)'); g.addColorStop(1, 'rgba(235,240,245,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  spray = new THREE.Points(sg, new THREE.PointsMaterial({ map: tex, size: 5.2, sizeAttenuation: true, transparent: true, opacity: 0.4, depthWrite: false, color: 0xdde3ea })); spray.frustumCulled = false; spray.renderOrder = 19; sceneO.add(spray);
  /* s29q (the player 3:20 AM Nov 4 at Interlagos: "I can't see shit in cockpit mode"): from the low onboard eye the 5 m spray puffs of the cars just ahead sat right in
     front of the lens and whited out the whole screen in the wet. In cockpit / T-cam each puff now fades out as it gets close to the camera (SPN: transparent nearer
     than n0 m, full from n1 m), so the rooster tails and the mist ahead still show but the road can be seen through them. Chase / TV cameras keep the s24d look. */
  { const su = { uSN0: { value: -1 }, uSN1: { value: 0 } }; spray.userData.su = su;
    spray.material.onBeforeCompile = sh => { sh.uniforms.uSN0 = su.uSN0; sh.uniforms.uSN1 = su.uSN1;
      sh.vertexShader = sh.vertexShader.replace('void main() {', 'uniform float uSN0, uSN1; varying float vSNf;\nvoid main() {').replace('#include <fog_vertex>', '#include <fog_vertex>\n\tvSNf = clamp((-mvPosition.z - uSN0) / max(uSN1 - uSN0, 0.001), 0.0, 1.0); vSNf *= vSNf;');
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying float vSNf;\nvoid main() {').replace('#include <alphatest_fragment>', 'diffuseColor.a *= vSNf;\n\t#include <alphatest_fragment>'); }; }
}
// s24c: rear light / rain light glow at night and in spray — one additive Points draw for the cars near the camera
// s29l: the same draw carries every lit light (rain light, endplate strips, amber lateral lights, a red ERS light): small in dry daylight so a flash still reads,
// big in spray / at night; carLights() decides each light per car and frame
let rlG = null; const _rv = new THREE.Vector3(), GLN = 72;
const LT = { ris0: 0x2a0606, risOn: 0xe01414, risBr: 0xff2020, risNight: 0xff4a3a, ep0: 0x3a0909, epOn: 0xff2a2a, ersG: 0x14d24a, ersR: 0xff1a1a, lat0: 0x2a1d06, latOn: 0xffa000 };
function lightMode(c, G, dt, nowS) { /* the power-unit / limiter state behind the flashes, held long enough to read (real: 1 flash, 2 flashes, fast flashes) */
  const v = c.speed || 0, F = window.F1D, PIT = F && F.PIT, T = G.T; let mode = 0;
  if (c.pitS && PIT && T && T.N && PIT.E1 != null) { let d = ((Math.round(c.idx) % T.N) + T.N) % T.N; if (d > T.N / 2) d -= T.N; if (d >= PIT.E1 && d < PIT.X0) mode = 3; } /* pit lane: limiter on */
  if (!mode && !c.dnf && !c.pitS && (G.phase === 'go' || G.phase === 'form' || G.phase === 'done')) {
    const a = dt > 0 ? (v - (c._ltV != null ? c._ltV : v)) / dt : 0; c._ltA = (c._ltA || 0) + (a - (c._ltA || 0)) * Math.min(1, dt * 4);
    if (v > (c._ltVm || 0)) c._ltVm = v; else c._ltVm = (c._ltVm || 0) - dt * 0.05; /* the car's top speed on this track */
    const thr = c.throttle != null ? c.throttle : 1, br = c.brake > 0;
    if (c.puH != null && c.pu) { mode = c.puH === 2 ? 2 : c.puH === 1 ? 1 : 0; } /* s29m: the real battery state: superclipping (recharging flat out) = fast flashes, lift and coast (recharging) = two flashes */
    else if (thr > 0.9 && !br && v > 50 && v > (c._ltVm || 0) * 0.94 && c._ltA < 0.9) mode = 2;          /* flat out but no longer accelerating: super clipping (MGU-K recharging) */
    else if (thr < 0.12 && !br && v > 22) mode = 1;                                                 /* lift and coast: MGU-K off, not recharging */
    else if (c.dm && c.dm.mgOn && thr > 0.9 && v > 40 && v > (c._ltVm || 0) * 0.85) mode = 1;    /* an AI managing its temperatures lifts and coasts down the straights */
  }
  c._ltV = v;
  if (mode === 3) { c._ltM = 3; c._ltH = nowS + 0.2; }
  else if (mode && (mode !== c._ltM || !(c._ltH > nowS))) { if (mode !== c._ltM) { c._ltM = mode; c._ltT0 = nowS; } c._ltH = nowS + (mode === 1 ? 1.0 : 0.7); }
  else if (!(c._ltH > nowS)) c._ltM = 0;
  return c._ltM || 0;
}
function flashOn(mode, ms, ph) { const t = ms + ph;
  if (mode === 3) return t % 334 < 167;                               /* pit limiter: steady ~3 Hz */
  if (mode === 2) return t % 120 < 60;                                /* recharging: multiple fast flashes */
  if (mode === 1) { const p = t % 1000; return p < 90 || (p >= 190 && p < 280); } /* two flashes */
  return false; }
function carLights(m, c, G, now, dt) {
  const U = m.userData; if (!U.lights) return; const nk = V.nk || 0, wx = G.wxVis, wetT = wx ? wx.wet || 0 : 0, v = c.speed || 0, gar = !!c.garage;
  const wetTy = !!(c.tyre && (c.tyre.c === 'I' || c.tyre.c === 'W')), wet = !gar && (wetT > 0.25 || wetTy);                 /* real: on in the wet / on intermediate or wet tyres */
  const mode = gar ? 0 : lightMode(c, G, dt, (G.time || 0)), fl = mode ? flashOn(mode, V.ltNow != null ? V.ltNow : now, V.ltNow != null ? 0 : (c.idx || 0) * 37 % 400) : false; /* V.ltNow: test hook (freeze the flash phase for screenshots) */
  const brake = !gar && c.brake > 0 && v > 2 && !c.dnf;                                                                     /* the brake light (kept as before) */
  let risLit = mode ? fl : wet, ris = risLit ? (nk > 0.4 ? 0xff3020 : LT.risOn) : LT.ris0; if (brake && mode !== 3) { ris = nk > 0.4 ? LT.risNight : LT.risBr; risLit = true; } /* on the pit limiter its flash wins */
  if (c.dnf && !wet) { risLit = false; ris = LT.ris0; }
  const epLit = mode ? fl : wet;                                                                                            /* the endplate strips mirror the rain light's pattern (not the brake light) */
  const stopped = !!c.dnf && !c.retiredPit && !c.gone, ers = c.dnf ? LT.ersR : LT.ersG;                                     /* ERS: red = electrical danger once a car has crashed out / failed */
  const onTrack = !gar && !c.pitS && !c.finished && !c.retiredPit, latOn = onTrack && ((G.phase === 'grid' && !c.plH) || ((G.phase === 'go' || G.phase === 'done') && !c.finished && (stopped || (v < 5.6 && (G.time || 0) > 3)))); /* amber: stopped / under 20 km/h on track, or in neutral on the grid */
  setCarLights(m, { ris, ep: epLit ? LT.epOn : LT.ep0, ers, lat: latOn ? LT.latOn : LT.lat0 });
  U.lightsNow = { ris: risLit ? (brake ? 1 : 0.8) : 0, ep: epLit ? 0.75 : 0, lat: latOn ? 1 : 0, ers: c.dnf ? 1 : 0, wet };
}
function rearGlow(G, now, camMode) {
  const nk = V.nk || 0, wet = G.wxVis ? G.wxVis.wet || 0 : 0, spray = Math.min(1, wet * 1.6);
  if (!rlG) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(GLN * 3), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(GLN * 3), 3));
    rlG = glowPoints(new Float32Array(GLN * 3), 1.6); rlG.geometry.dispose(); rlG.geometry = g; rlG.material.vertexColors = true; rlG.material.color.set(0xffffff); rlG.material.needsUpdate = true; rlG.frustumCulled = false; sceneO.add(rlG); }
  rlG.visible = true; const P = rlG.geometry.attributes.position, Cc = rlG.geometry.attributes.color, cam = camera.position; let n = 0;
  const vis = Math.max(nk > 0.3 ? 0.55 + 0.45 * Math.min(1, (nk - 0.3) / 0.5) : 0, spray * 0.8, 0.32); /* s29l: a small glow even in dry daylight */
  const add = (x, y, z, r, g, b) => { if (n >= GLN) return; P.setXYZ(n, x, y, z); Cc.setXYZ(n, r, g, b); n++; };
  cars.forEach((m, c) => { const L = m.userData.lightsNow; if (n >= GLN || !m.visible || !L || c.gone) return; const inn = m.children[0]; if (!inn) return;
    m.userData.brake.getWorldPosition(_rv); const d = _rv.distanceTo(cam); if (d > 170 || d < 1.0) return;
    if (L.ris > 0) { const a = L.ris * (L.wet ? Math.max(vis, 0.6) : vis); add(_rv.x, _rv.y, _rv.z, a, a * 0.12, a * 0.08); }
    if (d > 90) return;
    if (L.ep > 0) { const E = m.userData.epPts; if (E) for (const p of E) { _rv.set(p[0], p[1], p[2]).applyMatrix4(inn.matrixWorld); const a = L.ep * vis * 0.8; add(_rv.x, _rv.y, _rv.z, a, a * 0.1, a * 0.07); } }
    if (L.lat > 0 && !(m === cars.get(G.player) && camMode === 'cockpit')) for (const p of m.userData.latPts || []) { _rv.set(p[0], p[1], p[2]).applyMatrix4(inn.matrixWorld); const a = Math.max(vis, 0.55); add(_rv.x, _rv.y, _rv.z, a, a * 0.55, 0); }
    if (L.ers > 0 && d < 45) { const p = m.userData.ersPt; if (p) { _rv.set(p[0], p[1], p[2]).applyMatrix4(inn.matrixWorld); const a = 0.45; add(_rv.x, _rv.y, _rv.z, a, a * 0.08, a * 0.05); } } });
  if (V.scCar && V.scCar.visible && V.scCar.userData.leds) { for (const k of [0, 1]) { const l = V.scCar.userData.leds[k]; if (!l || !(l.material.color.r > 0.5)) continue; l.getWorldPosition(_rv); if (_rv.distanceTo(cam) < 200) { const a = Math.max(vis, 0.5); add(_rv.x, _rv.y, _rv.z, a, a * 0.5, 0); } } } /* the safety car's flashing LED bars */
  for (let k = n; k < GLN; k++) { P.setXYZ(k, 0, -999, 0); Cc.setXYZ(k, 0, 0, 0); }
  P.needsUpdate = true; Cc.needsUpdate = true;
}

function applyWx(G, dt, now) {
  const w = G.wxVis || { rain: 0, wet: 0, cloud: 0 };
  if (G.nightK != null && Math.abs((V.nk || 0) - G.nightK) > 0.004) V.nk = G.nightK; /* s24c: Abu Dhabi's sunset turns to night during the race */
  const nk = V.nk || 0;
  const k = Math.min(1, w.cloud * 0.55 + w.rain * 0.9), key = Math.round(k * 25) + '|' + Math.round(w.wet * 25) + '|' + Math.round(w.rain * 25) + '|' + Math.round(nk * 60) + '|' + (trackGroup ? trackGroup.id : 0) + '|' + (V.decor ? V.decor.id : 0);
  if (key !== wxKey) { wxKey = key;
    const P = nightPalette(nk, DAYC, V.def && V.def.id), dk = 1 - 0.82 * Math.min(1, nk), kS = k * (1 - 0.6 * Math.min(1, nk)); /* rain clouds are dark at night */
    const top = P.top.clone().lerp(GREY_TOP.clone().multiplyScalar(dk), kS), hor = P.hor.clone().lerp(GREY_HOR.clone().multiplyScalar(dk), kS), fog = P.fog.clone().lerp(GREY_FOG.clone().multiplyScalar(dk), kS);
    const p = sky.geometry.attributes.position, col = sky.geometry.attributes.color, c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 3000; c.copy(hor).lerp(top, Math.pow(Math.max(0, y), 0.55)); if (y < 0) c.copy(fog); col.setXYZ(i, c.r, c.g, c.b); }
    col.needsUpdate = true; sceneG.fog.color.copy(fog); sceneG.fog.near = P.fogNear * (1 - 0.6 * w.rain); sceneG.fog.far = P.fogFar * (1 - 0.55 * w.rain); // s23d: rain hangs in the air
    const fl = Math.min(1, nk) * P.lights; /* floodlights don't dim under cloud */
    hemiL.intensity = P.hemiI * (1 - 0.36 * k * (1 - 0.5 * fl)); sunL.intensity = P.sunI * (1 - 0.72 * k * (1 - 0.8 * fl)); hemiL.color.copy(P.hemiCol); sunL.color.copy(P.sunCol); V.hemiB = hemiL.intensity; V.sunB = sunL.intensity;
    grass.material.color.setScalar(Math.pow(1 - 0.8 * Math.min(1, nk), 2.2)); if (hills) hills.material.color.setScalar(Math.pow(1 - 0.8 * Math.min(1, nk), 2.2)); if (hills) hills.children.forEach(ch => ch.material && ch.material.color.copy(hills.material.color));
    const nn = Math.min(1, nk), gk = Math.pow(1 - 0.6 * nn, 2.2), ak = Math.pow(1 - 0.4 * nn, 2.2); /* colours are linear: darken by perceived brightness (sRGB) */
    if (trackGroup) trackGroup.traverse(o => { if (!o.material || !o.material.color) return;
      if (o.renderOrder === 4) { if (o.material.userData.wet) o.material.color.setScalar(ak); else { const b = ak * (1 - 0.5 * Math.min(1, w.wet * 1.4)), u = Math.min(1, w.wet * 1.4); o.material.color.setRGB(b * (1 - 0.08 * u), b * (1 - 0.04 * u), b); } } /* s24d: the wet shader darkens it, per spot (dry line / off-line) */ // wet tarmac is darker, a touch blue (sky in the water)
      else if (o.userData.nGround) o.material.color.setScalar(gk);
      else if (o.userData.nightPool) { o.material.opacity = 0.3 * P.lights * (1 - 0.45 * Math.min(1, Math.max(0, (w.wet - 0.1) * 2))); o.visible = P.lights > 0.01; } }); /* s24d: on a wet track the light is a reflection (glare), not a diffuse pool */ // s24c: the light pools under the floodlights (brighter on a wet, shiny track)
    WU.uSkyH.value.copy(hor); WU.uSkyT.value.copy(top); /* s24d: the sky the water shows when the reflection pass is off */
    V.nLights = P.lights; (V.nightMats || []).forEach(([m, prop, mx]) => { const v = mx * (prop === 'opacity' ? P.lights : 0.18 + 0.82 * P.lights); if (prop === 'opacity') m.opacity = v; else if (prop === 'emissiveIntensity') m.emissiveIntensity = mx * P.lights; else m.color.setScalar(v); });
  }
  const raining = w.rain > 0.03;
  if (raining && !rainA) buildRain();
  if (rainA) { rainA.visible = rainB.visible = raining; if (raining) { const H = rainA.userData.H, n = Math.round(rainA.userData.n * Math.min(1, 0.12 + w.rain * 1.15)), y0 = camera.position.y - H * 0.5 - ((now / 1000 * 32) % H);
      rainA.geometry.setDrawRange(0, n * 2); rainA.material.opacity = 0.3 + 0.5 * w.rain; rainA.position.set(camera.position.x, y0, camera.position.z); rainB.position.set(camera.position.x, y0 + H, camera.position.z); } }
  // spray behind cars on a wet track (only near the camera, capped pool)
  if (w.wet > 0.15 || sprayN > 0) { if (!spray) buildRain();
    for (let i = 0; i < SP_MAX; i++) { if (spL[i] <= 0) continue; spL[i] -= dt; spP[i * 3] += spV[i * 3] * dt; spP[i * 3 + 1] += spV[i * 3 + 1] * dt; spV[i * 3 + 1] -= 6 * dt; spP[i * 3 + 2] += spV[i * 3 + 2] * dt; spV[i * 3] *= 0.92; spV[i * 3 + 2] *= 0.92; if (spL[i] <= 0) spP[i * 3 + 1] = -50; }
    if (w.wet > 0.15) { let free = 0; const cx = camera.position.x, cz = camera.position.z, vcar = G.viewCar ? G.viewCar() : G.player;
      for (const c of G.cars) { if (c.dnf || c.garage || c.gone || (c.speed || 0) < 15) continue; const dx = c.x - cx, dz = c.y - cz; if (dx * dx + dz * dz > 25000) continue;
        const wl = c.wetL != null ? c.wetL : w.wet; if (wl < 0.12) continue; /* s24d: each car's own spot: little spray on a drying line, a wall off it */
        let e = Math.pow(wl, 1.5) * 1.25 * (c.speed / 60) * dt * 72 * (c === vcar && (G.cam === 'chase' || G.cam === 'far') ? 0.4 : 1); /* s23d: rooster tails */ const fx = Math.cos(c.h), fy = Math.sin(c.h), z0 = zAt(V.track, c);
        while (e > Math.random() && e > 0) { e -= 1; while (free < SP_MAX && spL[free] > 0) free++; if (free >= SP_MAX) break; const s = (Math.random() - 0.5) * 1.6;
          const sd = Math.random() < 0.5 ? 0.78 : -0.78; spP.set([c.x - fx * 2.4 - fy * (sd + s * 0.3), z0 + 0.3, c.y - fy * 2.4 + fx * (sd + s * 0.3)], free * 3); spV.set([fx * c.speed * 0.5 + (Math.random() - .5) * 4, 2 + Math.random() * 3.5 + (c.pudD || 0) * 3, fy * c.speed * 0.5 + (Math.random() - .5) * 4], free * 3); spL[free] = 0.55 + Math.random() * 0.6; } } }
    let hi = 0; for (let i = 0; i < SP_MAX; i++) if (spL[i] > 0) hi = i + 1; sprayN = hi; spray.geometry.setDrawRange(0, hi); spray.geometry.attributes.position.needsUpdate = true; spray.material.opacity = 0.14 + 0.5 * Math.pow(Math.min(1, w.wet), 1.3); { const su = spray.userData.su, onb = (G.cam === 'cockpit' || G.cam === 'tcam') && !V.camOverride && !V._cutOn && !(V.pitBl > 0), S = V.SPN || [2.5, 12]; if (su) { su.uSN0.value = onb ? S[0] : -1; su.uSN1.value = onb ? S[1] : 0; } } /* s29q: onboard near fade */ spray.material.color.setScalar(1 - 0.3 * Math.min(1, V.nk || 0)); } /* s24d: spray scales with how wet it is (a damp track throws a mist, standing water a wall); dimmer at night */
}



// ---------- s24d: wet track: darker glossy asphalt + a low-res planar reflection (cars, sky, floodlights, boards), a spatial dry line, damp kerbs / run-off ----------
const WU = { uRefl: { value: null }, uTexMat: { value: new THREE.Matrix4() }, uReflOn: { value: 0 }, uWL: { value: 0 }, uWO: { value: 0 }, uWP: { value: 0 }, uDL: { value: 1.6 }, uBand: { value: 1 }, uRefK: { value: 1 }, uStreak: { value: 1 }, uSkyH: { value: new THREE.Color(0x8794a1) }, uSkyT: { value: new THREE.Color(0x56616c) }, uTexel: { value: new THREE.Vector2(1 / 256, 1 / 128) } };
const WR = { rt: null, cam: new THREE.PerspectiveCamera(60, 2, 0.3, 450), plane: new THREE.Plane(), clip: new THREE.Vector4(), q: new THREE.Vector4(), n: new THREE.Vector3(0, 1, 0), a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), m: new THREE.Matrix4(), on: false, scale: 0.25, every: 1, f: 0, hideO: [], gloss: 0 };
V._WR = WR; V._WU = WU;
const WET_HEAD = `varying vec3 vWP;
uniform sampler2D uRefl; uniform mat4 uTexMat; uniform float uReflOn, uWL, uWO, uWP, uDL, uBand, uRefK, uStreak; uniform vec3 uSkyH, uSkyT; uniform vec2 uTexel;
float wHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float wNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x), mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), f.x), f.y); }
`;
const WET_K = { 1: [0.5, 0.85], 2: [0.3, 0.6], 3: [0.3, 0.38], 4: [0.35, 1.0] }; /* per surface: [how much darker when wet, how much it mirrors] */
function wetBody(kind) { const [dk, rk] = WET_K[kind], taps = kind === 1 || kind === 4 ? 3 : kind === 2 ? 1 : 0;
  return `{
  vec2 wq = vWP.xz - floor(vWP.xz / 2048.0) * 2048.0; /* keep the noise inputs small (precision on phones) */
  float n1 = wNoise(wq * 0.21), n2 = wNoise(wq * 1.37 + 7.0);
  ${kind === 1 ? 'float wOff = abs(vL) + (n1 - 0.5) * 1.2; float wB = smoothstep(uDL, uDL + uBand, wOff); float wT = 1.0 - smoothstep(0.18, 0.55, abs(abs(vL) - 0.85) + (n2 - 0.5) * 0.15); wB = max(wB, (1.0 - wT) * 0.5 * (1.0 - smoothstep(1.7, 3.2, uDL))); /* early on, the two tyre tracks dry first */ float w = mix(uWL, uWO, wB);' : kind === 4 ? 'float w = 1.0;' : 'float w = uWO;'}
  w = clamp(w + (n2 - 0.5) * 0.1 * smoothstep(0.0, 0.25, w), 0.0, 1.0);
  float damp = smoothstep(0.02, 0.32, w), film = smoothstep(0.14, 0.62, w);
  outgoingLight *= 1.0 - ${dk.toFixed(2)} * damp;
  ${kind === 1 ? 'outgoingLight *= 1.0 - 0.12 * (1.0 - wB) * smoothstep(0.04, 0.2, uWO - uWL); /* the drying line: rubber-dark and matte */' : ''}
  float wc = clamp(normalize(cameraPosition - vWP).y, 0.0, 1.0), wi = 1.0 - wc;
  float wf = 0.06 + 0.94 * wi * wi * wi;
  vec3 rc = mix(uSkyH, uSkyT, 0.3);
  ${taps ? `if (uReflOn > 0.5) { vec4 tp = uTexMat * vec4(vWP, 1.0); vec2 uv = tp.xy / tp.w; uv.x += (n2 - 0.5) * uTexel.x * 2.5;
    ${taps === 3 ? 'float s = uTexel.y * (1.8 + 2.4 * (1.0 - film)) * uStreak; rc = texture2D(uRefl, uv).rgb * 0.44 + (texture2D(uRefl, uv + vec2(0.0, s)).rgb + texture2D(uRefl, uv - vec2(0.0, s)).rgb) * 0.28;' : 'rc = texture2D(uRefl, uv).rgb;'} }` : ''}
  float wk = clamp(film * wf * ${rk.toFixed(2)} * uRefK * (0.7 + 0.6 * n1), 0.0, 0.9);
  outgoingLight = mix(outgoingLight, rc, wk);
}`; }
function wetPatch(mat, kind) { if (!mat || mat.userData.wet) return mat; mat.userData.wet = kind;
  mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, WU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;' + (kind === 1 ? '\nattribute float aL; varying float vL;' : ''))
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;' + (kind === 1 ? ' vL = aL;' : ''));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + WET_HEAD + (kind === 1 ? 'varying float vL;\n' : ''))
      .replace('#include <opaque_fragment>', wetBody(kind) + '\n#include <opaque_fragment>'); };
  mat.customProgramCacheKey = () => 'wet24d-' + kind; mat.needsUpdate = true; return mat; }
/* ---------- s28y: RACING LINE (visual only, the player 2:54 PM Oct 30: "make a racing line" / "I should be able to turn it on or off")
   The exact line the AI drives (T.R from racingLine), drawn as one merged ribbon of forward chevrons a few cm over the asphalt (surfZ, so it follows banking,
   raised sections and the land). Built once per track / car (key: T.R + his car params + steering assist), never touched per frame on the CPU: the colour is
   decided in the vertex shader from 6 uniforms. Per sample the mesh carries its index, the target speed of his car there (F1D.rlProf: the AI's own speed
   profile for his car) and a corner flag. Colour per point = how hard he would have to brake from his CURRENT speed to reach that point's target speed:
   need = (v^2 - vt^2) / (2 d) against his braking (brkAt, wet, assist). Low = GREEN (flat out), mid = YELLOW (lift / ease off), high = RED (brake now) -
   so it only goes red when he is too fast for what is coming. In the wet the targets and the brakes drop with his car's wet grip, so red comes earlier.
   Fades in a few metres ahead of the car and out further ahead (further when faster). Setting state.rline: off | corners (only braking zones + corners) | full.
   Hidden in the pit lane, replays and when the camera follows another car. No assist, no stats: nothing in game.js reads it. */
const RL = { mesh: null, key: null, U: null };
function rlBuild(T, P) {
  const F = window.F1D, R = T.R, N = T.N; if (!R || !R.X || !N || !F || !F.rlProf) return null;
  const st = T.step || 2, hw = 0.5, prof = F.rlProf(T, P), vmax = (() => { let m = 0; for (let i = 0; i < N; i++) if (prof[i] > m) m = prof[i]; return P.p && P.p.vmax ? Math.min(P.p.vmax, m) : m; })();
  /* corner flag: the target speed under 94% of his top speed (a corner and its braking zone), widened 50 m before and 20 m after, soft edges */
  const cf = new Float32Array(N), cz = new Float32Array(N), back = Math.round(50 / st), fwd = Math.round(20 / st);
  for (let i = 0; i < N; i++) if (prof[i] < vmax * 0.94) for (let k = -back; k <= fwd; k++) cf[((i + k) % N + N) % N] = 1;
  const bw = Math.max(2, Math.round(12 / st)); for (let pass = 0; pass < 2; pass++) { for (let i = 0; i < N; i++) { let s = 0; for (let k = -bw; k <= bw; k++) s += cf[((i + k) % N + N) % N]; cz[i] = s / (2 * bw + 1); } cf.set(cz); }
  const pos = new Float32Array(N * 18), aI = new Float32Array(N * 6), aU = new Float32Array(N * 6), aS = new Float32Array(N * 6), aV = new Float32Array(N * 6), aC = new Float32Array(N * 6), aN = new Float32Array(N * 12);
  const TX = new Float32Array(N), TY = new Float32Array(N); for (let i = 0; i < N; i++) { const a = (i - 1 + N) % N, b = (i + 1) % N, tx = R.X[b] - R.X[a], ty = R.Y[b] - R.Y[a], l = Math.hypot(tx, ty) || 1; TX[i] = tx / l; TY[i] = ty / l; }
  const nx = i => -TY[i], ny = i => TX[i];
  const pt = (i, u) => { const x = R.X[i] + nx(i) * hw * u, y = R.Y[i] + ny(i) * hw * u; let z = 0; try { z = F.surfZ(T, i, x, y); } catch (e) {} return [x, (isFinite(z) ? z : 0) + 0.045, y]; };
  const L = new Array(N), Rt = new Array(N); for (let i = 0; i < N; i++) { L[i] = pt(i, -1); Rt[i] = pt(i, 1); }
  let p = 0, q = 0, s = 0;
  for (let i = 0; i < N; i++) { const j = (i + 1) % N, dl = Math.hypot(R.X[j] - R.X[i], R.Y[j] - R.Y[i]) || st, sa = s % 240, sb = sa + dl; s += dl;
    /* a0 a1 b1 / a0 b1 b0 (same order as strip()) */
    const V6 = [[L[i], i, -1, sa], [Rt[i], i, 1, sa], [Rt[j], i + 1, 1, sb], [L[i], i, -1, sa], [Rt[j], i + 1, 1, sb], [L[j], i + 1, -1, sb]];
    for (const [v, ii, u, ss] of V6) { pos[p++] = v[0]; pos[p++] = v[1]; pos[p++] = v[2]; const k = ii % N; aN[q * 2] = nx(k); aN[q * 2 + 1] = ny(k); aI[q] = ii; aU[q] = u; aS[q] = ss; aV[q] = prof[k]; aC[q] = cf[k]; q++; } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aI', new THREE.BufferAttribute(aI, 1)); g.setAttribute('aU', new THREE.BufferAttribute(aU, 1));
  g.setAttribute('aS', new THREE.BufferAttribute(aS, 1)); g.setAttribute('aV', new THREE.BufferAttribute(aV, 1)); g.setAttribute('aC', new THREE.BufferAttribute(aC, 1)); g.setAttribute('aN', new THREE.BufferAttribute(aN, 2));
  const U = { uIdx: { value: 0 }, uN: { value: N }, uStep: { value: st }, uSp: { value: 0 }, uCap: { value: 30 }, uWet: { value: 1 }, uFar: { value: 200 }, uMode: { value: 0 }, uDim: { value: 1 } };
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    vertexShader: `attribute float aI; attribute float aU; attribute float aS; attribute float aV; attribute float aC; attribute vec2 aN;
uniform float uIdx, uN, uStep, uSp, uCap, uWet, uFar, uMode;
varying vec3 vCol; varying float vA; varying float vU; varying float vS; varying float vD;
void main() {
  float d = mod(aI - uIdx + uN * 2.0, uN) * uStep;
  float vt = aV * uWet;
  float need = (uSp * uSp - vt * vt) / (2.0 * max(d, 3.0));
  float r = need / uCap;
  vec3 c = mix(vec3(0.12, 0.86, 0.26), vec3(1.0, 0.82, 0.0), smoothstep(0.22, 0.5, r));
  c = mix(c, vec3(1.0, 0.1, 0.06), smoothstep(0.56, 0.82, r));
  vCol = c;
  float a = smoothstep(4.0, 15.0, d) * (1.0 - smoothstep(uFar * 0.55, uFar, d));
  vA = a * mix(1.0, aC, uMode); vU = aU; vS = aS; vD = d;
  vec3 p = position; float wx = 1.25 * smoothstep(18.0, 110.0, d); p.x += aN.x * aU * wx; p.z += aN.y * aU * wx;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`,
    fragmentShader: `uniform float uDim; varying vec3 vCol; varying float vA; varying float vU; varying float vS; varying float vD;
void main() {
  float au = abs(vU);
  float e = 1.0 - smoothstep(0.86, 1.0, au);
  float ph = fract((vS - au * 1.1) / 3.4);
  float ch = mix(ph < 0.66 ? 1.0 : 0.2, 1.0, smoothstep(45.0, 120.0, vD));
  float rim = smoothstep(0.62, 0.78, au);
  vec3 col = mix(vCol, vCol * 0.22, rim);
  float a = vA * e * ch * mix(0.88, 0.7, rim);
  if (a < 0.01) discard;
  gl_FragColor = vec4(col * uDim, a);
}` });
  m.userData.noWet = true;
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 5.5; mesh.frustumCulled = false; mesh.userData.noLift = true; mesh.userData.lifted = true; mesh.name = 'racingLine'; mesh.userData.U = U;
  return mesh;
}
function rlTick(G, P, mode) {
  const F = window.F1D, S = F && F.state, want = S && (S.rline === 'full' || S.rline === 'corners') ? S.rline : 'off', T = G.T, me = G.player;
  const show = want !== 'off' && T && T.R && me && me.p && P === me && !me.isAI && !me.pitS && !me.garage && !me.dnf && !G.replay && !G.cut && trackGroup;
  if (!show) { if (RL.mesh) RL.mesh.visible = false; V.rlOn = false; return; }
  const key = T.R, k2 = me.p, k3 = !!me.assist;
  if (!RL.mesh || RL.mesh.parent !== trackGroup || RL.key !== key || RL.k2 !== k2 || RL.k3 !== k3) {
    if (RL.mesh) { if (RL.mesh.parent) RL.mesh.parent.remove(RL.mesh); RL.mesh.geometry.dispose(); RL.mesh.material.dispose(); RL.mesh = null; }
    const t0 = performance.now(); RL.mesh = rlBuild(T, me); RL.key = key; RL.k2 = k2; RL.k3 = k3; V.rlBuildMs = Math.round(performance.now() - t0); V.rlBuilds = (V.rlBuilds || 0) + 1;
    if (!RL.mesh) { V.rlOn = false; return; } trackGroup.add(RL.mesh);
  }
  const U = RL.mesh.userData.U, N = T.N, sp = Math.max(0, me.speed || 0), wk = Math.max(0.3, me.wetK || 1);
  U.uIdx.value = ((me.idx % N) + N) % N; U.uSp.value = sp; U.uWet.value = Math.sqrt(wk);
  U.uCap.value = (20 + 0.0028 * sp * sp) * (35 / 38) * (me.assist ? 1 : 0.9) * Math.pow(wk, 0.9);
  U.uFar.value = Math.max(110, Math.min(330, 80 + sp * 3.2)); U.uMode.value = want === 'corners' ? 1 : 0; U.uDim.value = 1 - 0.25 * Math.min(1, V.nk || 0);
  RL.mesh.visible = true; V.rlOn = want;
}
V._rl = RL;
function lineAttr(geo, T, o0, o1, filter) { /* per vertex: lateral distance from the racing line the AI drives (same vertex order as strip()) */
  const N = T.N, R = T.R && T.R.off, out = []; for (let i = 0; i < N; i++) { const j = (i + 1) % N; if (filter && !filter(i)) continue; const ri = R ? R[i] || 0 : 0, rj = R ? R[j] || 0 : 0; out.push(o0 - ri, o1 - ri, o1 - rj, o0 - ri, o1 - rj, o0 - rj); }
  if (out.length === geo.attributes.position.count) geo.setAttribute('aL', new THREE.Float32BufferAttribute(out, 1)); return geo; }
function wetAll(group) { if (!group) return; group.traverse(o => { if (!o.isMesh || !o.material || o.userData.nightPool || o.material.userData.noWet) return; const r = o.renderOrder;
  if (r === 4 && o.geometry.attributes.aL) wetPatch(o.material, 1); else if (r === 3 || r === 5 || r === 2) wetPatch(o.material, 2); else if (r === 1) wetPatch(o.material, 3); }); }
function wetReflPass(G, P, mode) { const w = G.wxVis, T = G.T;
  const gl = w ? Math.max(w.line != null ? w.line : w.wet || 0, w.off != null ? w.off : 0, w.pud != null ? Math.min(1, (w.pud - 0.3) / 0.4) : 0) : 0;
  WR.gloss = gl; WU.uWL.value = w ? (w.line != null ? w.line : w.wet || 0) : 0; WU.uWO.value = w ? (w.off != null ? w.off : w.wet || 0) : 0; WU.uWP.value = w ? w.pud || 0 : 0; WU.uDL.value = w && w.dl ? w.dl : 1.6; WU.uStreak.value = 1 + 1.6 * Math.min(1, V.nk || 0); /* at night the floodlights smear into long streaks */
  const want = gl > 0.12 && !V.noRefl && mode !== 'top' && !V.noFog;
  if (!want) { WU.uReflOn.value = 0; WR.on = false; return; }
  const cw = renderer.domElement.width, ch = renderer.domElement.height, rw = Math.max(160, Math.round(cw * WR.scale)), rh = Math.max(80, Math.round(ch * WR.scale));
  if (!WR.rt) { WR.rt = new THREE.WebGLRenderTarget(rw, rh, { depthBuffer: true, stencilBuffer: false }); WR.rt.texture.colorSpace = THREE.SRGBColorSpace; WR.rt.texture.generateMipmaps = false; WU.uRefl.value = WR.rt.texture; }
  else if (WR.rt.width !== rw || WR.rt.height !== rh) WR.rt.setSize(rw, rh);
  WU.uTexel.value.set(1 / rw, 1 / rh); WR.on = true; WU.uReflOn.value = 1;
  if ((WR.f++ % WR.every) !== 0) return; /* phones under load: every other frame */
  const h0 = P ? zAt(T, P) : 0, cam = camera, vc = WR.cam; cam.updateMatrixWorld();
  WR.c.setFromMatrixPosition(cam.matrixWorld); if (WR.c.y <= h0 + 0.05) { WU.uReflOn.value = 0; return; }
  const mp = WR.a.set(WR.c.x, h0, WR.c.z), view = WR.b.subVectors(mp, WR.c).reflect(WR.n).negate().add(mp);
  WR.m.extractRotation(cam.matrixWorld); const look = new THREE.Vector3(0, 0, -1).applyMatrix4(WR.m).add(WR.c), tgt = mp.clone().sub(look).reflect(WR.n).negate().add(mp);
  vc.position.copy(view); vc.up.set(0, 1, 0).applyMatrix4(WR.m).reflect(WR.n); vc.lookAt(tgt);
  vc.fov = cam.fov; vc.aspect = cam.aspect; vc.near = Math.max(0.1, cam.near); vc.far = 450; vc.updateProjectionMatrix(); vc.updateMatrixWorld();
  WU.uTexMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
  /* oblique near plane at the road: nothing under the road shows in the water */
  WR.plane.setFromNormalAndCoplanarPoint(WR.n, mp).applyMatrix4(vc.matrixWorldInverse); const cp = WR.clip.set(WR.plane.normal.x, WR.plane.normal.y, WR.plane.normal.z, WR.plane.constant), pm = vc.projectionMatrix.elements, q = WR.q;
  q.x = (Math.sign(cp.x) + pm[8]) / pm[0]; q.y = (Math.sign(cp.y) + pm[9]) / pm[5]; q.z = -1; q.w = (1 + pm[10]) / pm[14]; cp.multiplyScalar(2 / cp.dot(q)); pm[2] = cp.x; pm[6] = cp.y; pm[10] = cp.z + 1 - 0.003; pm[14] = cp.w;
  /* what the water shows: the sky (+ hills) from the ground scene, everything standing up from the object scene */
  const sv = []; sceneG.children.forEach(o => { sv.push(o.visible); o.visible = o === sky || o === hills; });
  if (!WR.flat || WR.flatD !== V.decor) { WR.flatD = V.decor; WR.flat = []; if (V.decor) V.decor.traverse(o => { if ((o.isMesh || o.isPoints) && (/pit|Shadow|Deck|Paint/i.test(o.name || '') || (o.isMesh && o.renderOrder > 0 && o.renderOrder < 3))) WR.flat.push(o); }); } /* flat paint / shadows / decks never show in the water */
  const far = []; cars.forEach((m, c) => { if (m.visible && (c.x - WR.c.x) ** 2 + (c.y - WR.c.z) ** 2 > 14400) far.push(m); }); /* only the cars within 120 m */
  const hide = [RL.mesh, rainA, rainB, spray, pudGroup, cockpitBits, tcamBits, S23E.streak, S23E.sparks, ghostCar, V.chGhost].concat(reflPool.map(r => r && r.grp), WR.flat, far), hv = hide.map(o => o ? o.visible : false); hide.forEach(o => { if (o) o.visible = false; });
  const fogN = sceneG.fog.near, fogF = sceneG.fog.far; sceneG.fog.near *= 0.6; sceneG.fog.far *= 0.6;
  renderer.setRenderTarget(WR.rt); renderer.setClearColor(sceneG.fog.color, 1); renderer.clear(); renderer.render(sceneG, vc); renderer.render(sceneO, vc); renderer.setRenderTarget(null);
  sceneG.fog.near = fogN; sceneG.fog.far = fogF; sceneG.children.forEach((o, k) => { o.visible = sv[k]; }); hide.forEach((o, k) => { if (o) o.visible = hv[k]; }); }

// ---------- s23d: puddles, wet reflections, debris + marshals, visor drops ----------
let pudKey = null, pudGroup = null, reflPool = [], debMeshes = new Map(), dropsEl = null, dropsOn = false;
function buildPuddles(T) { const F = window.F1D, P = F && F.puddlesOf ? F.puddlesOf(T) : []; const g = new THREE.Group(); g.name = 'puddles'; const N = T.N;
  const matD = new THREE.MeshBasicMaterial({ color: 0x75879a, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });
  const matS = new THREE.MeshBasicMaterial({ color: 0xaebfd0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 });
  for (const p of P) { const n = Math.max(4, p.n), pos = [], idx = [];
    for (let k = 0; k <= n; k++) { const i = (p.i + k) % N, u = k / n, w = p.hw * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u))), 0.6) + 0.05, nx = -T.TY[i], ny = T.TX[i];
      for (const s of [-1, 1]) { const lat = p.lat + s * w, x = T.X[i] + nx * lat, y = T.Y[i] + ny * lat, z = zAt(T, { idx: i, x, y }) + 0.09; pos.push(x, z, y); } if (k) { const a = (k - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    const m1 = new THREE.Mesh(geo, matD), m2 = new THREE.Mesh(geo, matS); m1.renderOrder = 6; m2.renderOrder = 7; m1.frustumCulled = m2.frustumCulled = false; g.add(m1); g.add(m2); }
  g.userData = { matD, matS }; return g; }
function debrisGroup(T, d) { const g = new THREE.Group(); let h = (d.id * 2654435761) >>> 0; const rnd = () => { h = (Math.imul(h ^ (h >>> 13), 1274126177) >>> 0); return (h % 10000) / 10000; };
  const carbon = new THREE.MeshLambertMaterial({ color: 0x18191b }), col = new THREE.MeshLambertMaterial({ color: 0x3a3f46 });
  const z0 = zAt(T, { idx: d.idx, x: d.x, y: d.y }); g.position.set(d.x, z0 + 0.03, d.y); g.userData.pieces = [];
  for (let k = 0; k < 16; k++) { const big = k < 3, gw = big ? 0.5 + rnd() * 0.4 : 0.12 + rnd() * 0.28, gl = big ? 0.25 + rnd() * 0.3 : 0.06 + rnd() * 0.16;
    const m = new THREE.Mesh(new THREE.BoxGeometry(gw, 0.035 + rnd() * 0.03, gl), k % 4 === 0 ? col : carbon); const r = Math.sqrt(rnd()) * 1.5, a = rnd() * Math.PI * 2;
    m.position.set(Math.cos(a) * r * 1.6, 0.02, Math.sin(a) * r); m.rotation.set((rnd() - 0.5) * 0.3, rnd() * Math.PI, (rnd() - 0.5) * 0.3); g.add(m); g.userData.pieces.push(m); }
  const mk = () => { const M = new THREE.Group(), orange = new THREE.MeshLambertMaterial({ color: 0xff7a00 }), dark = new THREE.MeshLambertMaterial({ color: 0x222831 }), white = new THREE.MeshLambertMaterial({ color: 0xf2f2f2 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.3), orange); body.position.y = 1.18; M.add(body);
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.86, 0.24), dark); legs.position.y = 0.45; M.add(legs);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), white); head.position.y = 1.65; M.add(head);
    const broom = new THREE.Group(), stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 6), new THREE.MeshLambertMaterial({ color: 0xc9a46a })); stick.position.y = 0.75; broom.add(stick);
    const brush = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.12), dark); brush.position.y = 0.02; broom.add(brush); broom.position.set(0.3, 0, 0.35); broom.rotation.x = -0.5; M.add(broom); M.userData.broom = broom; return M; };
  g.userData.marsh = [mk(), mk()]; g.userData.marsh.forEach(m => { m.visible = false; g.add(m); }); return g; }
function applyS23d(G, dt, now, mode) { const T = G.T; if (!T || !objGroup) return; const w = G.wxVis || { rain: 0, wet: 0 }, S = window.F1D && window.F1D.state;
  // puddles: in the low spots once the track is properly wet (dark water + a sheen of sky), drying with the track
  if (pudKey !== T) { pudKey = T; if (pudGroup) { disposeGroup(pudGroup); pudGroup = null; } try { pudGroup = buildPuddles(T); objGroup.add(pudGroup); } catch (e) { console.warn('puddles', e); } }
  if (pudGroup) { const dep = Math.max(0, Math.min(1, ((w.pud != null ? w.pud : w.wet) - 0.3) / 0.4)), U = pudGroup.userData; if (!U.matD.userData.wet) { wetPatch(U.matD, 4); U.matD.color.set(0x2a3138); } /* s24d: puddles are dark mirrors, and they last longest */ pudGroup.visible = dep > 0.02; U.matD.opacity = 0.72 * dep; U.matS.opacity = (0.22 + 0.12 * Math.sin(now / 260) * Math.min(1, w.rain * 2)) * dep; }
  // wet track: each nearby car's reflection in the water (its colours, stretched under it) and its rain light glowing in the spray
  const wk = Math.max(0, Math.min(1, (w.wet - 0.08) / 0.4)); let used = 0;
  if (wk > 0) { const cx = camera.position.x, cz = camera.position.z;
    for (const c of G.cars) { if (used >= 12) break; if (c.dnf || c.garage || c.gone || c.cleared) continue; const dx = c.x - cx, dz = c.y - cz; if (dx * dx + dz * dz > 16000) continue;
      let R = reflPool[used]; if (!R) { const pm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });
        const gm = new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });
        const a = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 6.4), pm), b = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 4.5), gm); a.rotation.x = b.rotation.x = -Math.PI / 2; a.renderOrder = b.renderOrder = 8; const grp = new THREE.Group(); grp.add(a); grp.add(b); b.position.z = 0; objGroup.add(grp); R = reflPool[used] = { grp, a, b }; }
      const z = zAt(T, c) + 0.04; R.grp.visible = true; R.grp.position.set(c.x, z, c.y); R.grp.rotation.y = -c.h + Math.PI / 2; R.a.position.set(0, 0, 0.6); R.b.position.set(0, 0.01, 4.4);
      const tc = c.team && c.team.c1 ? c.team.c1 : '#888888'; if (R.col !== tc) { R.col = tc; R.a.material.color.set(tc); } R.a.visible = !WR.on; R.a.material.opacity = 0.22 * wk; /* s24d: the real reflection pass shows the car itself */ R.b.material.opacity = (0.22 + 0.2 * Math.min(1, w.rain * 2)) * wk; used++; } }
  for (let k = used; k < reflPool.length; k++) reflPool[k].grp.visible = false;
  // debris + marshals
  const D = G.debris || [], live = new Set();
  for (const d of D) { if (d.st >= 2 && d.sw >= 1) continue; live.add(d.id); let g = debMeshes.get(d.id); if (!g) { g = debrisGroup(T, d); objGroup.add(g); debMeshes.set(d.id, g); g.userData.t1 = null; }
    const P = g.userData.pieces, n = P.length; for (let k = 0; k < n; k++) P[k].visible = (k + 0.5) / n > d.sw;
    const M = g.userData.marsh; if (d.st === 1) { if (g.userData.t1 == null) g.userData.t1 = now; const tin = Math.min(1, (now - g.userData.t1) / 4000), edge = (d.lat >= 0 ? 1 : -1) * (HW - Math.abs(d.lat) + 2.5);
      M.forEach((m, j) => { m.visible = true; const sw = Math.sin(now / 420 + j * 2.1); const tx = (j ? -0.8 : 0.9) + sw * 0.7 * tin, tz = (j ? 0.5 : -0.4); m.position.set(tx * (1 - tin) * 0 + tx, 0, tz + edge * (1 - tin)); m.rotation.y = (j ? Math.PI : 0) + sw * 0.4; m.userData.broom.rotation.z = Math.sin(now / 160 + j) * 0.5 * tin; }); }
    else M.forEach(m => { m.visible = false; }); }
  for (const [id, g] of debMeshes) if (!live.has(id)) { disposeGroup(g); debMeshes.delete(id); }
  // drops on the visor / cockpit view in the rain
  if (!dropsEl) { dropsEl = document.createElement('div'); dropsEl.id = 'rainDrops'; let h = ''; for (let k = 0; k < 34; k++) { const s = 6 + Math.random() * 16; h += `<i style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 88).toFixed(1)}%;width:${s.toFixed(0)}px;height:${(s * (1 + Math.random() * 0.5)).toFixed(0)}px;animation-delay:-${(Math.random() * 6).toFixed(2)}s;animation-duration:${(3 + Math.random() * 5).toFixed(2)}s"></i>`; } dropsEl.innerHTML = h; const rc = document.getElementById('race'); if (rc) rc.appendChild(dropsEl); }
  const want = w.rain > 0.05 && (mode === 'cockpit' || mode === 'tcam' || (mode === 'chase' && w.rain > 0.35)); if (want !== dropsOn) { dropsOn = want; dropsEl.classList.toggle('on', want); }
  if (want) { const o = (Math.min(1, 0.35 + w.rain) * (mode === 'chase' ? 0.55 : 1)).toFixed(2); if (dropsEl._o !== o) { dropsEl._o = o; dropsEl.style.opacity = o; } }
}

// ---------- s23f: big crashes — parts fly off as real physics pieces (pooled and capped), a wheel on its tether, sparks and dust ----------
const PART_N = 64; /* s31d7: was 40 (wing pieces and endplates now stay on the track ~60 s) */
const S23F = { built: false, grp: null, parts: [], geo: null, teth: null, next: 0 };
function s23fBuild() {
  const G0 = {
    wing: new THREE.BoxGeometry(0.42, 0.05, 1.55), plate: new THREE.BoxGeometry(0.5, 0.32, 0.04), nose: new THREE.CylinderGeometry(0.07, 0.17, 0.95, 8).rotateZ(Math.PI / 2),
    wheel: new THREE.CylinderGeometry(0.34, 0.34, 0.32, 14).rotateX(Math.PI / 2), rwing: new THREE.BoxGeometry(0.3, 0.06, 1.0), shard: new THREE.BoxGeometry(0.34, 0.035, 0.24), bit: new THREE.BoxGeometry(0.14, 0.03, 0.1), mirror: new THREE.BoxGeometry(0.1, 0.08, 0.16) };
  S23F.geo = G0;
  for (let i = 0; i < PART_N; i++) { const m = new THREE.Mesh(G0.bit, new THREE.MeshLambertMaterial({ color: 0x181818 })); m.visible = false; m.frustumCulled = false; m.userData = { life: 0, v: new THREE.Vector3(), w: new THREE.Vector3(), rest: false, hh: 0.03 }; objGroup.add(m); S23F.parts.push(m); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(4 * 6), 3)); g.setDrawRange(0, 0);
  S23F.teth = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x111111 })); S23F.teth.frustumCulled = false; objGroup.add(S23F.teth); }
function partGround(T, x, z, idx) { const F = window.F1D; try { if (F && F.surfZ && idx != null) return F.surfZ(T, idx, x, z); } catch (e) {} return hAt(T, x, z); }
V.partsClear = function () { S23F.parts.forEach(m => { m.visible = false; m.userData.life = 0; }); if (S31D7.grp === objGroup) { S31D7.wheels.forEach(g => objGroup.remove(g)); S31D7.wheels = []; } };
V.crashBurst = function (c, sev, G) { // sev 0..1+: how big the hit was
  if (!objGroup || !c) return; G = G || (window.F1D && window.F1D.Game); const T = G && G.T; if (!T) return;
  if (S23F.grp !== objGroup) { S23F.grp = objGroup; S23F.built = false; S23F.parts = []; }
  if (!S23F.built) { S23F.built = true; s23fBuild(); }
  sev = Math.max(0.2, Math.min(1.3, sev || 0.5)); const t = c.team || {}, tc = new THREE.Color(t.c1 && t.c1 !== '#151515' ? t.c1 : '#3a3a40');
  const fx = Math.cos(c.h), fy = Math.sin(c.h), sx = -fy, sy = fx, z0 = (V.track ? zAt(V.track, c) : 0) + 0.35, vx0 = c.vx || 0, vy0 = c.vy || 0;
  const kinds = []; if (sev > 0.35) kinds.push('wing', 'plate'); if (sev > 0.55) kinds.push('nose', 'mirror'); if (sev > 0.75) kinds.push('rwing'); /* s31d7: no thrown wheel here: the tethers hold it (a wheel comes off only as V.wheelOff, the car then on 3 wheels) */ if (sev > 0.5) kinds.push('plate', 'wing'); const ns = Math.round(3 + sev * 9); for (let k = 0; k < ns; k++) kinds.push(k % 3 ? 'bit' : 'shard');
  let wheels = 0; for (const kd of kinds) { const m = S23F.parts[S23F.next]; S23F.next = (S23F.next + 1) % PART_N; const U = m.userData;
    m.geometry = S23F.geo[kd]; m.material.color.copy(kd === 'wheel' ? new THREE.Color(0x111111) : kd === 'bit' || kd === 'plate' ? new THREE.Color(0x161618) : tc);
    const ff = kd === 'wing' || kd === 'nose' || kd === 'plate' ? 2.4 : kd === 'rwing' ? -2.4 : (Math.random() - 0.5) * 3, ss = (Math.random() - 0.5) * 1.6;
    m.position.set(c.x + fx * ff + sx * ss, z0 + Math.random() * 0.3, c.y + fy * ff + sy * ss); m.rotation.set(Math.random() * 6, -c.h, Math.random() * 6);
    const sp = (3 + Math.random() * 8) * sev, a = Math.random() * Math.PI * 2, keep = 0.55 + Math.random() * 0.35;
    U.v.set(vx0 * keep + Math.cos(a) * sp, (2 + Math.random() * 7) * sev + (kd === 'wheel' ? 3 : 0), vy0 * keep + Math.sin(a) * sp);
    U.w.set((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 18); U.life = 52 + Math.random() * 10; U.rest = false; U.idx = c.idx; U.kick = 0; /* s31d7: debris stays ~60 s */
    U.hh = kd === 'wheel' ? 0.34 : kd === 'nose' ? 0.17 : kd === 'plate' ? 0.16 : 0.04; U.car = null; /* s31d7: no dangling tethered wheel (the car's own wheel stays on) */ m.visible = true; }
  for (let k = 0; k < Math.round(24 * sev); k++) { const a = Math.random() * Math.PI * 2, s = 3 + Math.random() * 9; emitSpark(c.x + (Math.random() - 0.5) * 2, z0, c.y + (Math.random() - 0.5) * 2, vx0 * 0.4 + Math.cos(a) * s, 1 + Math.random() * 5, vy0 * 0.4 + Math.sin(a) * s, true); }
  if (sev > 0.6 && V.smoke) { const mk = puffs.length; V.smoke(c); for (let k = mk; k < puffs.length; k++) puffs[k].userData.dust = 1; } };
// s23f: brake lock-up smoke: short white puffs off the locked front wheel (a small pool, nothing allocated while racing)
const LKP = { pool: [], i: 0, grp: null, tex: null };
function lockFx(G, dt) {
  if (!objGroup) return;
  if (!LKP.tex) LKP.tex = canvasTex(64, 64, (x, w, h) => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(236,236,236,.92)'); g.addColorStop(1, 'rgba(236,236,236,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  if (LKP.grp !== objGroup) { LKP.pool = []; LKP.grp = objGroup; for (let k = 0; k < 36; k++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: LKP.tex, transparent: true, depthWrite: false })); s.visible = false; s.frustumCulled = false; s.userData = { t: 0, life: 0 }; objGroup.add(s); LKP.pool.push(s); } }
  for (const c of G.cars) { if (!(c.lock > 0 || c.lockNet) || c.gone || c.garage) { c._lkE = 0; continue; } c._lkE = (c._lkE || 0) - dt; if (c._lkE > 0) continue; c._lkE = 0.035;
    const s = LKP.pool[LKP.i++ % LKP.pool.length], fx = Math.cos(c.h), fy = Math.sin(c.h), w = c.lkW || 1, px = c.x + fx * 1.75 - fy * 0.8 * w, py = c.y + fy * 1.75 + fx * 0.8 * w, z = V.track ? zAt(V.track, c) : 0;
    s.userData = { t: 0, life: 1.0, x: px, y: py, z, vx: (c.vx || 0) * 0.3 + (Math.random() - 0.5) * 1.6, vy: (c.vy || 0) * 0.3 + (Math.random() - 0.5) * 1.6 }; s.visible = true; s.position.set(px, z + 0.35, py); s.scale.setScalar(0.9); s.material.opacity = 0.95; }
  for (const s of LKP.pool) { if (!s.visible) continue; const u = s.userData; u.t += dt; if (u.t >= u.life) { s.visible = false; continue; } u.x += u.vx * dt; u.y += u.vy * dt; u.vx *= 0.96; u.vy *= 0.96;
    s.position.set(u.x, u.z + 0.35 + u.t * 1.1, u.y); s.scale.setScalar(0.9 + u.t * 4.2); s.material.opacity = 0.9 * (1 - u.t / u.life); }
}
function applyS23f(G, dt) {
  if (!S23F.built || S23F.grp !== objGroup) return; const T = G.T, g = 9.81; let nt = 0; const tp = S23F.teth.geometry.attributes.position.array;
  for (const m of S23F.parts) { const U = m.userData; if (!m.visible) continue; U.life -= dt; if (U.life <= 0 || (U.car && U.car.gone)) { m.visible = false; continue; } if (U.life < 1) m.scale.setScalar(Math.max(0.01, U.life));
    else if (m.scale.x !== 1) m.scale.setScalar(1);
    if (!U.rest) { U.v.y -= g * dt; m.position.addScaledVector(U.v, dt); m.rotation.x += U.w.x * dt; m.rotation.y += U.w.y * dt; m.rotation.z += U.w.z * dt;
      const gy = partGround(T, m.position.x, m.position.z, U.idx) + U.hh; if (m.position.y < gy) { m.position.y = gy; if (U.v.y < 0) U.v.y = -U.v.y * 0.32; U.v.x *= 0.62; U.v.z *= 0.62; U.w.multiplyScalar(0.55);
        if (Math.abs(U.v.y) < 0.6 && Math.hypot(U.v.x, U.v.z) < 0.5) { U.rest = true; m.rotation.x = U.hh > 0.3 ? Math.PI / 2 : 0; m.rotation.z = 0; m.position.y = gy; } } }
    if (U.rest && (U.kick = (U.kick || 0) - dt) <= 0) { U.kick = 0.2; /* s31d7: a car running over a piece kicks it about */ for (const c of G.cars) { if (c.dnf || c.garage || c.gone || (c.speed || 0) < 6) continue; const dx = m.position.x - c.x, dz = m.position.z - c.y; if (dx * dx + dz * dz > 10) continue; const ax = dx * Math.cos(c.h) + dz * Math.sin(c.h), al = -dx * Math.sin(c.h) + dz * Math.cos(c.h); if (Math.abs(ax) > 3 || Math.abs(al) > 1.1) continue;
      const sp = c.speed || 0; U.rest = false; U.v.set((c.vx || 0) * (0.25 + Math.random() * 0.25) + (Math.random() - 0.5) * 3, 0.6 + Math.random() * 2.4 * Math.min(1, sp / 40), (c.vy || 0) * (0.25 + Math.random() * 0.25) + (Math.random() - 0.5) * 3); U.w.set((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 18); U.life = Math.max(U.life, 8); break; } }
    if (U.car && nt < 4) { const c = U.car, ax = c.x, az = c.y, ay = (V.track ? zAt(V.track, c) : 0) + 0.45, dx = m.position.x - ax, dz = m.position.z - az, d = Math.hypot(dx, dz), L = 2.3;
      if (d > L) { m.position.x = ax + dx / d * L; m.position.z = az + dz / d * L; U.v.x *= -0.3; U.v.z *= -0.3; } /* the tether holds it */
      tp.set([ax, ay, az, m.position.x, m.position.y, m.position.z], nt * 6); nt++; } }
  S23F.teth.geometry.setDrawRange(0, nt * 2); S23F.teth.geometry.attributes.position.needsUpdate = true; }
/* ---------- s31d7 (the player, Nov 12: "make the whole damage look better", "if a wheel falls off in a crash the car is undrivable", "a crash full force in the wall crushes the car, not fully, just like irl"):
   damage you can see. c.vd (game.js) = { fw: front crush 0..1, wl / wr: that half of the front wing gone, nose: the nose cone gone, sd: side-pod dent (signed, + = right side), sx: where along the pod,
   tw: which way the crushed nose twists, bw / ba: a bent corner and its angle, off: a wheel torn off (-1 none), hv: how heavy it is (smoke) }. The body deforms in the vertex shader of per-car
   copies of its materials (made only once a car is damaged); pieces that break off tumble and lie on the track ~60 s (cars running over them kick them about); a torn-off wheel bounces, rolls
   and falls over; sparks on hard contact; smoke trails a badly damaged car. Pools are capped (64 parts, 3 loose wheels, 36 smoke puffs, 4 smoking cars) for the phone. */
const DMG_GLSL = `
float dmH(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
vec3 dmN(vec3 p) { return vec3(dmH(p), dmH(p + 3.1), dmH(p + 7.7)) - 0.5; }
vec3 dmDeform(vec3 p) {
  if (p.x > 2.2 && p.y < 0.45) { float az = abs(p.z);
    if ((uDmA.w > 0.5 && p.x > 2.3) || (az > 0.17 && ((p.z > 0.0 && uDmA.z > 0.5) || (p.z < 0.0 && uDmA.y > 0.5)))) return vec3(2.28, 0.13, sign(p.z) * 0.08); }
  float fw = uDmA.x;
  if (fw > 0.001 && p.x > 1.95) { float t = p.x - 1.95, k = fw * smoothstep(0.0, 0.9, t); vec3 n = dmN(floor(p * 7.0));
    p.x = 1.95 + t * (1.0 - 0.5 * fw); p.y += -0.08 * k + 0.15 * k * n.y; p.z += 0.17 * k * n.z + 0.13 * k * uDmB.y; }
  float sd = uDmB.x;
  if (abs(sd) > 0.001 && p.z * sd > 0.24 && p.x > -1.5 && p.x < 1.15 && p.y > 0.04 && p.y < 0.9) {
    float w = (1.0 - smoothstep(0.25, 0.95, abs(p.x - uDmB.z))) * smoothstep(0.24, 0.55, abs(p.z)); float d = abs(sd) * 0.26 * w;
    p.z -= sign(sd) * d * (0.8 + 0.5 * dmH(floor(p * 9.0))); p.y -= 0.3 * d; }
  return p; }
float dmCr(vec3 p) { float k = 0.0; if (uDmA.x > 0.001 && p.x > 1.95) k = uDmA.x * smoothstep(0.0, 0.9, p.x - 1.95);
  if (abs(uDmB.x) > 0.001 && p.z * uDmB.x > 0.24 && p.x > -1.5 && p.x < 1.15) k = max(k, abs(uDmB.x) * (1.0 - smoothstep(0.25, 0.95, abs(p.x - uDmB.z)))); return k; }
`;
function dmgMat(mat, U, off) { const m = mat.clone(); m.userData = Object.assign({}, mat.userData); const ob = mat.onBeforeCompile, base = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : null, noop = THREE.Material.prototype.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { if (ob && ob !== noop) ob.call(m, sh, r); sh.uniforms.uDmA = U.a; sh.uniforms.uDmB = U.b; sh.uniforms.uDmO = { value: off };
    sh.vertexShader = 'uniform vec4 uDmA;\nuniform vec4 uDmB;\nuniform vec3 uDmO;\nvarying float vDmK;\n' + DMG_GLSL + sh.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{ float dk = dmCr(position + uDmO); if (dk > 0.01) objectNormal = normalize(objectNormal + dk * 1.3 * dmN(floor((position + uDmO) * 8.0))); }')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDmK = dmCr(transformed + uDmO);\ntransformed = dmDeform(transformed + uDmO) - uDmO;');
    sh.fragmentShader = 'varying float vDmK;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 1.0 - 0.7 * clamp(vDmK * 1.5 - 0.2, 0.0, 1.0);'); }; /* crushed carbon: the paint is gone, darker */
  m.customProgramCacheKey = () => (base ? base() : '') + '|dmS31d7'; return m; }
function vdBody(vd) { return !!vd && (vd.fw > 0.005 || vd.wl || vd.wr || vd.nose || Math.abs(vd.sd || 0) > 0.005); }
function dmgBody(m, c) { const vd = c.vd;
  if (!m.userData.dmU) { if (!vdBody(vd) || !m.userData.lod) return;
    const U = { a: { value: new THREE.Vector4() }, b: { value: new THREE.Vector4() } }, cache = new Map();
    const conv = o => { if (!o || !o.isMesh || !o.material || Array.isArray(o.material)) return; const off = o.position, key = o.material.uuid + '|' + off.x.toFixed(3) + ',' + off.y.toFixed(3) + ',' + off.z.toFixed(3);
      let nm = cache.get(key); if (!nm) { nm = dmgMat(o.material, U, off.clone()); cache.set(key, nm); } o.material = nm; };
    for (const Lv of m.userData.lod.levels) { const ob = Lv.object; if (ob.isMesh) conv(ob); ob.children.forEach(ch => { conv(ch); if (ch === m.userData.helmet || ch === m.userData.helmetMid) ch.children.forEach(cc => { if (cc.userData && cc.userData.own) conv(cc); }); }); }
    m.userData.dmU = U; }
  const U = m.userData.dmU; if (!vd) { U.a.value.set(0, 0, 0, 0); U.b.value.set(0, 0, 0, 0); return; }
  U.a.value.set(Math.min(0.95, vd.fw || 0), vd.wl ? 1 : 0, vd.wr ? 1 : 0, vd.nose ? 1 : 0); U.b.value.set(Math.max(-1, Math.min(1, vd.sd || 0)), vd.tw || 0, vd.sx != null ? vd.sx : -0.1, 0); }
const S31D7 = { wheels: [], trail: [], trailI: 0, grp: null };
function s31d7Grp() { if (S31D7.grp !== objGroup) { S31D7.grp = objGroup; S31D7.wheels = []; S31D7.trail = []; S31D7.trailI = 0; } }
function sparkOK() { return !!(S23E.sparks && S23E.grp === objGroup && S23E.sparks.userData && S23E.sparks.userData.life); }
function partSpawn(kd, col, x, y, z, vx, vy, vz, life, idx) { if (!objGroup) return null; if (S23F.grp !== objGroup) { S23F.grp = objGroup; S23F.built = false; S23F.parts = []; } if (!S23F.built) { S23F.built = true; s23fBuild(); }
  const m = S23F.parts[S23F.next]; S23F.next = (S23F.next + 1) % PART_N; const U = m.userData; m.geometry = S23F.geo[kd] || S23F.geo.bit; m.material.color.copy(col); m.position.set(x, y, z); m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); m.scale.setScalar(1);
  U.v.set(vx, vy, vz); U.w.set((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 16); U.life = life; U.rest = false; U.idx = idx; U.car = null; U.kick = 0; U.hh = kd === 'nose' ? 0.17 : kd === 'plate' ? 0.16 : 0.035; m.visible = true; return m; }
function carCol(c) { const t = (c && c.team) || {}; return new THREE.Color(t.c1 && t.c1 !== '#151515' ? t.c1 : '#3a3a40'); }
V.wingShed = function (c, side, sev) { /* the front wing breaks: the endplate, a piece of the wing and carbon bits from that side (side 0 = both, + the nose when it is a big one) */
  if (!objGroup || !c || !window.F1D || !window.F1D.Game || !window.F1D.Game.T) return; sev = Math.max(0.2, Math.min(1.3, sev || 0.5));
  const tc = carCol(c), blk = new THREE.Color(0x161618), fx = Math.cos(c.h), fy = Math.sin(c.h), sx = -fy, sy = fx, z0 = (V.track ? zAt(V.track, c) : 0) + 0.25, vx0 = c.vx || 0, vy0 = c.vy || 0;
  for (const s of side ? [side] : [1, -1]) { const px = c.x + fx * 2.75 * CAR_SCALE + sx * s * 0.72 * CAR_SCALE_Z, py = c.y + fy * 2.75 * CAR_SCALE + sy * s * 0.72 * CAR_SCALE_Z;
    const kv = (k, up) => [vx0 * k + sx * s * (0.8 + Math.random() * 3) + (Math.random() - 0.5) * 2, up, vy0 * k + sy * s * (0.8 + Math.random() * 3) + (Math.random() - 0.5) * 2];
    let q = kv(0.75, 1.5 + Math.random() * 3 * sev); partSpawn('plate', blk, px, z0, py, q[0], q[1], q[2], 55 + Math.random() * 10, c.idx);
    q = kv(0.7, 1 + Math.random() * 2.5 * sev); partSpawn('wing', tc, px - sx * s * 0.35, z0, py - sy * s * 0.35, q[0], q[1], q[2], 55 + Math.random() * 10, c.idx);
    for (let k = 0; k < 2 + Math.round(3 * sev); k++) { q = kv(0.55 + Math.random() * 0.35, 1 + Math.random() * 4 * sev); partSpawn(k % 2 ? 'shard' : 'bit', k % 2 ? tc : blk, px, z0 + 0.1, py, q[0], q[1], q[2], 42 + Math.random() * 18, c.idx); }
    if (sparkOK()) for (let k = 0; k < 10; k++) { const a = Math.random() * 6.283, sp = 2 + Math.random() * 6; emitSpark(px, z0, py, vx0 * 0.5 + Math.cos(a) * sp, 0.5 + Math.random() * 3, vy0 * 0.5 + Math.sin(a) * sp, true); } }
  if (!side && sev > 0.9) partSpawn('nose', tc, c.x + fx * 2.9, z0 + 0.1, c.y + fy * 2.9, vx0 * 0.7, 1 + Math.random() * 2, vy0 * 0.7, 58, c.idx); };
V.rubber = function (c, wi) { /* a puncture: shreds of rubber off that tyre */ if (!objGroup || !c || !window.F1D || !window.F1D.Game || !window.F1D.Game.T) return; const Wd = WHEELS[wi & 3], fx = Math.cos(c.h), fy = Math.sin(c.h), sx = -fy, sy = fx, px = c.x + fx * Wd[0] * CAR_SCALE + sx * Wd[1] * CAR_SCALE_Z, py = c.y + fy * Wd[0] * CAR_SCALE + sy * Wd[1] * CAR_SCALE_Z, z0 = (V.track ? zAt(V.track, c) : 0) + 0.3, blk = new THREE.Color(0x0e0e0e);
  for (let k = 0; k < 5; k++) partSpawn(k % 2 ? 'bit' : 'shard', blk, px, z0, py, (c.vx || 0) * 0.6 + (Math.random() - 0.5) * 4, 1 + Math.random() * 3, (c.vy || 0) * 0.6 + (Math.random() - 0.5) * 4, 40 + Math.random() * 15, c.idx); };
V.hitFx = function (x, y, vn, vx, vy) { /* sparks where two cars (or a car and the wall) hit hard */ if (!objGroup || !sparkOK() || !window.F1D || !window.F1D.Game) return; const T = window.F1D.Game.T; if (!T) return; const z0 = partGround(T, x, y, null) + 0.15, n = Math.min(40, Math.round(6 + (vn || 8) * 1.6));
  for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, s = 2 + Math.random() * (3 + (vn || 8) * 0.35); emitSpark(x + (Math.random() - 0.5) * 0.8, z0 + Math.random() * 0.3, y + (Math.random() - 0.5) * 0.8, (vx || 0) * 0.5 + Math.cos(a) * s, 0.6 + Math.random() * 3.5, (vy || 0) * 0.5 + Math.sin(a) * s, true); } };
V.wheelOff = function (c, wi, v) { /* the tethers gave way: the wheel comes off, bounces, rolls on and falls over */
  if (!objGroup || !c || !window.F1D || !window.F1D.Game || !window.F1D.Game.T) return; s31d7Grp(); if (S31D7.wheels.length >= 3) { const o = S31D7.wheels.shift(); objGroup.remove(o); }
  const Wd = WHEELS[wi & 3], fx = Math.cos(c.h), fy = Math.sin(c.h), sx = -fy, sy = fx, px = c.x + fx * Wd[0] * CAR_SCALE + sx * Wd[1] * CAR_SCALE_Z, py = c.y + fy * Wd[0] * CAR_SCALE + sy * Wd[1] * CAR_SCALE_Z;
  const g = new THREE.Group(), R = Wd[2] * CAR_SCALE_Y, W = Wd[3] * CAR_SCALE_Z;
  const tyre = new THREE.Mesh(V._woTyre || (V._woTyre = new THREE.CylinderGeometry(1, 1, 1, 20).rotateX(Math.PI / 2)), new THREE.MeshLambertMaterial({ color: 0x151515 })); tyre.scale.set(R, R, W); g.add(tyre);
  const tc = (c.tyre && { S: '#e10600', M: '#ffd200', H: '#f2f2f2', I: '#2fb14a', W: '#1e7bff' }[c.tyre.c]) || '#ffd200', rimC = new THREE.Color((c.team && c.team._wcov) || '#26262a');
  for (const s of [1, -1]) { const rim = new THREE.Mesh(V._woRim || (V._woRim = new THREE.CircleGeometry(1, 18)), new THREE.MeshLambertMaterial({ color: rimC, side: THREE.DoubleSide })); rim.scale.setScalar(R * 0.64); rim.position.z = s * (W / 2 + 0.006); g.add(rim);
    const band = new THREE.Mesh(V._woBand || (V._woBand = new THREE.RingGeometry(0.8, 0.86, 24)), new THREE.MeshBasicMaterial({ color: tc, side: THREE.DoubleSide })); band.scale.setScalar(R); band.position.z = s * (W / 2 + 0.008); g.add(band); }
  const z0 = (V.track ? zAt(V.track, c) : 0) + R; g.position.set(px, z0, py); objGroup.add(g);
  const k = Math.min(1.6, (v || 20) / 25), side = Math.sign(Wd[1]) || 1, vx0 = c.vx || 0, vy0 = c.vy || 0, lat = 2.5 + 3.5 * k * (0.7 + Math.random() * 0.6);
  g.userData = { v: new THREE.Vector3(vx0 * 0.5 + sx * side * lat + fx * (Wd[4] ? 2 : -1), 3 + 3.5 * k * (0.7 + Math.random() * 0.6), vy0 * 0.5 + sy * side * lat + fy * (Wd[4] ? 2 : -1)), spin: 0, lean: 0, yaw: -c.h, R, W, life: 62, idx: c.idx, ws: (Math.random() - 0.5) * 6, kick: 0 };
  g.rotation.set(0, -c.h, 0, 'YXZ'); S31D7.wheels.push(g);
  if (sparkOK()) for (let k2 = 0; k2 < 18; k2++) { const a = Math.random() * 6.283, s2 = 2 + Math.random() * 7; emitSpark(px, z0, py, vx0 * 0.4 + Math.cos(a) * s2, 1 + Math.random() * 4, vy0 * 0.4 + Math.sin(a) * s2, true); } };
V.looseWheels = () => S31D7.grp === objGroup ? S31D7.wheels.map(g => ({ x: +g.position.x.toFixed(2), y: +g.position.y.toFixed(2), z: +g.position.z.toFixed(2), sp: +Math.hypot(g.userData.v.x, g.userData.v.z).toFixed(2), lean: +g.userData.lean.toFixed(2), life: +g.userData.life.toFixed(1) })) : []; /* tests */
V.partsLive = () => S23F.grp === objGroup ? S23F.parts.filter(m => m.visible).length : 0; /* tests */
function woTick(G, dt) { const T = G.T, D3 = T._d3, N = T.N;
  for (let i = S31D7.wheels.length - 1; i >= 0; i--) { const g = S31D7.wheels[i], U = g.userData; U.life -= dt; if (U.life <= 0) { objGroup.remove(g); S31D7.wheels.splice(i, 1); continue; } if (U.life < 1) g.scale.setScalar(Math.max(0.01, U.life));
    const p = g.position; U.v.y -= 9.81 * dt; p.addScaledVector(U.v, dt);
    let bi = U.idx, bd = 1e18; for (let j = -14; j <= 14; j++) { const q = ((U.idx + j) % N + N) % N, dx = p.x - T.X[q], dz = p.z - T.Y[q], d = dx * dx + dz * dz; if (d < bd) { bd = d; bi = q; } } U.idx = bi;
    if (D3 && D3.off) { const nx = -T.TY[bi], ny = T.TX[bi], lat = (p.x - T.X[bi]) * nx + (p.z - T.Y[bi]) * ny, lim = (lat > 0 ? D3.off[0][bi] : D3.off[1][bi]) - 0.5; /* the barrier stops it */
      if (lim > 2 && Math.abs(lat) > lim) { const s = Math.sign(lat), vn = U.v.x * nx * s + U.v.z * ny * s; p.x -= nx * s * (Math.abs(lat) - lim); p.z -= ny * s * (Math.abs(lat) - lim); if (vn > 0) { U.v.x -= nx * s * vn * 1.45; U.v.z -= ny * s * vn * 1.45; U.v.x *= 0.7; U.v.z *= 0.7; U.ws = -U.ws; } } }
    const cl = Math.abs(Math.cos(U.lean)), sl = Math.abs(Math.sin(U.lean)), gy = partGround(T, p.x, p.z, bi) + U.R * cl + U.W * 0.5 * sl, hv = Math.hypot(U.v.x, U.v.z);
    let onG = false; if (p.y <= gy) { p.y = gy; onG = true; if (U.v.y < -1.5) { U.v.y = -U.v.y * 0.42; U.v.x *= 0.88; U.v.z *= 0.88; U.ws += (Math.random() - 0.5) * 3; } else U.v.y = 0; }
    if (onG && U.v.y === 0) { const f = Math.max(0, 1 - (U.lean > 0.5 ? 3.5 : 0.45) * dt); U.v.x *= f; U.v.z *= f;
      if (hv > 0.4 && U.lean < 0.5) { let want = -Math.atan2(U.v.z, U.v.x), d = want - U.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; U.yaw += d * Math.min(1, dt * 6); }
      if (hv > 2.4) U.lean += (0.12 * Math.sin(U.life * 5) - U.lean) * Math.min(1, dt * 4); else U.lean += (Math.PI / 2 - U.lean) * Math.min(1, dt * (hv < 1 ? 3 : 1.2)); /* it rolls upright while fast, then wobbles and falls over */
      U.spin -= hv / U.R * dt * (U.lean < 0.8 ? 1 : 0.2); }
    else { U.spin -= (hv / U.R) * dt * 0.6; U.lean += U.ws * dt * 0.25; }
    if (onG && (U.kick = (U.kick || 0) - dt) <= 0) { U.kick = 0.25; for (const c of G.cars) { if (c.dnf || c.garage || c.gone || (c.speed || 0) < 6) continue; const dx = p.x - c.x, dz = p.z - c.y, ax = dx * Math.cos(c.h) + dz * Math.sin(c.h), al = -dx * Math.sin(c.h) + dz * Math.cos(c.h); if (Math.abs(ax) > 3 || Math.abs(al) > 1.2) continue;
      U.v.set((c.vx || 0) * 0.45 + (Math.random() - 0.5) * 3, 1.5 + Math.random() * 2.5, (c.vy || 0) * 0.45 + (Math.random() - 0.5) * 3); U.lean = Math.min(U.lean, 1.2); break; } }
    g.rotation.set(U.lean, U.yaw, U.spin, 'YXZ'); } }
function trailTick(G, dt) { const now = G.time || 0;
  if (!S31D7.trail.length) { const tex = V.smokeTex || (V.smokeTex = canvasTex(64, 64, (x, w, h) => { const gr = x.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(90,90,90,.85)'); gr.addColorStop(1, 'rgba(90,90,90,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); }));
    for (let i = 0; i < 36; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; s.userData = { t: 9, life: 1 }; objGroup.add(s); S31D7.trail.push(s); } }
  let n = 0; const cx = camera.position.x, cz = camera.position.z;
  for (const c of G.cars) { const vd = c.vd; if (n >= 4) break; if (!vd || !(vd.hv >= 0.55) || c.gone || c.garage || c.cleared || (c.dnf && now - (c._dnfAt || 0) > 20)) continue; const dx = c.x - cx, dz = c.y - cz; if (dx * dx + dz * dz > 90000) continue; n++;
    c._trE = (c._trE || 0) - dt; if (c._trE > 0) continue; const sp = c.speed || 0; c._trE = 0.06 + (1 - Math.min(1, vd.hv)) * 0.1 + (sp < 3 ? 0.12 : 0);
    const s = S31D7.trail[S31D7.trailI++ % S31D7.trail.length], fx = Math.cos(c.h), fy = Math.sin(c.h), at = vd.fw > 0.45 && S31D7.trailI % 2 ? 1.9 : -1.3, sd = (Math.random() - 0.5) * 0.8;
    s.userData = { t: 0, life: 1.3 + Math.random() * 0.7, x: c.x + fx * at - fy * sd, y: c.y + fy * at + fx * sd, z: (V.track ? zAt(V.track, c) : 0) + 0.75, vx: (c.vx || 0) * 0.2, vy: (c.vy || 0) * 0.2, k: 0.45 + 0.55 * Math.min(1, vd.hv) }; s.visible = true; }
  for (const s of S31D7.trail) { if (!s.visible) continue; const U = s.userData; U.t += dt; if (U.t >= U.life) { s.visible = false; continue; } const f = U.t / U.life; U.x += U.vx * dt; U.y += U.vy * dt; U.z += 1.2 * dt;
    s.position.set(U.x, U.z, U.y); s.scale.setScalar(0.9 + 3.4 * f); s.material.opacity = 0.6 * U.k * (1 - f) * Math.min(1, f * 6); } }
function s31d7Tick(G, dt) { if (!objGroup || !G || !G.T) return; s31d7Grp(); if (S31D7.wheels.length) woTick(G, dt); trailTick(G, dt); }
// ---------- s23e: damage you can see — a flat tyre that sags and shreds, rubber flapping, sparks from the rim, glowing brake discs,
// an overheating engine's haze, the driver climbing out of a car that stopped on track, the crane lifting it away ----------
const WSD = [1, -1, 1, -1], WFR = [1, 1, 0, 0];
function dmPose(c) { const D = c.dm, p = D && D.pun; let dr = 0, dp = 0, dz = 0;
  if (p && p.d > 0.02) { const drop = 0.12 * p.d + 0.07 * p.sh; dr += WSD[p.w] * drop / 1.56; dp += (WFR[p.w] ? -1 : 1) * drop / 3.4; dz -= drop * 0.3; }
  if (D && D.sus > 0.05) { const drop = 0.06 * Math.min(1, D.sus); dr += WSD[D.susW & 3] * drop / 1.56; dp += (WFR[D.susW & 3] ? -1 : 1) * drop / 3.4; }
  const vd = c.vd; if (vd) { if (vd.off >= 0) { const w = vd.off & 3, drop = 0.27; dr += WSD[w] * drop / 1.56; dp += (WFR[w] ? -1 : 1) * drop / 3.4; dz -= 0.05; } /* s31d7: a wheel torn off: the car sits on three corners, that corner on the floor */
    else if (vd.bw >= 0 && vd.ba > 0.02) { const w = vd.bw & 3, drop = 0.1 * Math.min(1, vd.ba / 0.3); dr += WSD[w] * drop / 1.56; dp += (WFR[w] ? -1 : 1) * drop / 3.4; } /* bent suspension: that corner sags */
    if (vd.fw > 0.3) dp -= 0.012 * vd.fw; }
  return { dr, dp, dz }; }
const S23E = { built: false, sparks: null, glow: null, haze: null, flaps: null, figs: new Map(), cable: null, fade: null };
const SPK_N = 220, GLOW_N = 96, HZ_N = 90, FLAP_N = 24;
function s23eBuild() {
  const mkPts = (n, size, add, op) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setDrawRange(0, 0);
    const m = new THREE.PointsMaterial({ size, vertexColors: true, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, opacity: op, sizeAttenuation: true, map: V.dotTex || (V.dotTex = canvasTex(32, 32, (x, w, h) => { const gr = x.createRadialGradient(16, 16, 1, 16, 16, 15); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); })) });
    const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 5; objGroup.add(p); return p; };
  S23E.sparks = mkPts(SPK_N, 0.2, true, 1); S23E.sparks.userData.ev = new Float32Array(SPK_N * 2);
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPK_N * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SPK_N * 6), 3)); g.setDrawRange(0, 0);
    S23E.streak = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); S23E.streak.frustumCulled = false; S23E.streak.renderOrder = 5; objGroup.add(S23E.streak); } S23E.sparks.userData.v = new Float32Array(SPK_N * 3); S23E.sparks.userData.life = new Float32Array(SPK_N); S23E.sparks.userData.l0 = new Float32Array(SPK_N);
  S23E.glow = mkPts(GLOW_N, 0.62, true, 0.95);
  S23E.haze = mkPts(HZ_N, 1.6, true, 0.35); S23E.haze.userData.v = new Float32Array(HZ_N * 3); S23E.haze.userData.life = new Float32Array(HZ_N);
  const fg = new THREE.PlaneGeometry(0.15, 0.4); fg.translate(0, -0.18, 0); fg.rotateY(Math.PI / 2); /* a strip of tread hanging off the tyre */ S23E.flaps = new THREE.InstancedMesh(fg, new THREE.MeshLambertMaterial({ color: 0x1c1c1e, side: THREE.DoubleSide }), FLAP_N); S23E.flaps.count = 0; S23E.flaps.frustumCulled = false; objGroup.add(S23E.flaps);
  S23E.cable = new THREE.Group(); { const cb = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6), new THREE.MeshLambertMaterial({ color: 0x222222 })); cb.position.y = 0.5; S23E.cable.add(cb); S23E.cable.userData.cb = cb;
    const hk = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.5), new THREE.MeshLambertMaterial({ color: 0xffb000 })); S23E.cable.add(hk); [-1, 1].forEach(s => [-1, 1].forEach(t => { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.9, 4), new THREE.MeshLambertMaterial({ color: 0x333333 })); st.position.set(s * 0.8, -0.85, t * 0.45); st.rotation.z = s * 0.42; st.rotation.x = -t * 0.24; S23E.cable.add(st); })); }
  S23E.cable.visible = false; objGroup.add(S23E.cable);
  const host = document.getElementById('race'); if (host && !document.getElementById('cutFade')) { const f = document.createElement('div'); f.id = 'cutFade'; f.className = 'cutfade'; host.appendChild(f); } S23E.fade = document.getElementById('cutFade'); }
function makeFig(c) { // a driver in his race suit and helmet, ~1.75 m
  const g = new THREE.Group(), t = c.team || {}, suit = new THREE.MeshLambertMaterial({ color: new THREE.Color(t.c1 && t.c1 !== '#151515' ? t.c1 : '#2a2a30') }), dark = new THREE.MeshLambertMaterial({ color: 0x15161a }), hel = new THREE.MeshLambertMaterial({ color: new THREE.Color(c.helmet || t.c2 || '#ffd400') });
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  const legL = new THREE.Group(), legR = new THREE.Group(), armL = new THREE.Group(), armR = new THREE.Group();
  [[legL, -0.1], [legR, 0.1]].forEach(([L, z]) => { L.position.set(0, 0.86, z); const m = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.82, 0.15), suit); m.position.y = -0.41; L.add(m); const b = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.13), dark); b.position.set(0.05, -0.82, 0); L.add(b); g.add(L); });
  box(0.24, 0.58, 0.36, suit, 0, 1.15, 0); box(0.25, 0.08, 0.37, dark, 0, 0.9, 0);
  [[armL, -0.24], [armR, 0.24]].forEach(([A, z]) => { A.position.set(0, 1.4, z); const m = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.56, 0.11), suit); m.position.y = -0.28; A.add(m); const h = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), dark); h.position.y = -0.58; A.add(h); g.add(A); });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), hel); head.position.set(0, 1.6, 0); g.add(head); const vis = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.2), dark); vis.position.set(0.13, 1.62, 0); g.add(vis);
  g.userData = { legL, legR, armL, armR }; g.traverse(o => { o.castShadow = false; }); return g; }
function emitSpark(x, y, z, vx, vy, vz, hot) { const S = S23E.sparks, U = S.userData, pos = S.geometry.attributes.position.array; let k = -1; for (let i = 0; i < SPK_N; i++) if (U.life[i] <= 0) { k = i; break; } if (k < 0) return;
  pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; U.v[k * 3] = vx; U.v[k * 3 + 1] = vy; U.v[k * 3 + 2] = vz; U.life[k] = U.l0[k] = (hot ? 0.28 : 0.2) + Math.random() * 0.3; if (U.ev) { U.ev[k * 2] = U.cvx || 0; U.ev[k * 2 + 1] = U.cvz || 0; } }
const _m4 = new THREE.Matrix4(), _m5 = new THREE.Matrix4(), _mT = new THREE.Matrix4(), _v3 = new THREE.Vector3(), _q4 = new THREE.Quaternion(), _e4 = new THREE.Euler();
function carMat(T, c, out) { const ps = carPose(T, c), dp = dmPose(c); _cq.setFromEuler(_eul.set(ps.roll + dp.dr, -c.h, ps.pitch + dp.dp, 'YXZ')); return out.compose(_wp.set(c.x, ps.z + dp.dz + (c._lift || 0), c.y), _cq, _ws.set(CAR_SCALE, CAR_SCALE_Y, CAR_SCALE_Z)); }
function applyS23e(G, dt, now, mode, P) {
  if (!objGroup) return; if (S23E.grp !== objGroup) { S23E.grp = objGroup; S23E.built = false; S23E.figs.clear(); FLATS.length = 0; } // a new track rebuilt the scene
  if (!S23E.built) { S23E.built = true; try { s23eBuild(); } catch (e) { console.warn('s23e build', e && e.stack || e); } } if (!S23E.flaps || !S23E.cable || !S23E.streak) return; const T = G.T, cx = camera.position.x, cz = camera.position.z, near2 = 140 * 140;
  // sparks (rim on the tarmac, a broken floor), brake glow, engine haze, rubber flaps
  const sp = S23E.sparks, U = sp.userData, sPos = sp.geometry.attributes.position.array, sCol = sp.geometry.attributes.color.array;
  const gl = S23E.glow, gPos = gl.geometry.attributes.position.array, gCol = gl.geometry.attributes.color.array; let ng = 0, nf = 0;
  const hz = S23E.haze, HU = hz.userData, hPos = hz.geometry.attributes.position.array, hCol = hz.geometry.attributes.color.array;
  for (const c of G.cars) { const m = cars.get(c); if (!m || !m.visible || c.gone || !c.dm) continue; const dx = c.x - cx, dz = c.y - cz; if (dx * dx + dz * dz > near2) continue;
    const D = c.dm, p = D.pun, v = Math.max(0, c.speed || 0); let M = null; const fx = Math.cos(c.h), fy = Math.sin(c.h);
    if (p && p.d > 0.3 && !c.pitS) { M = carMat(T, c, _m4); const [x, z, r, w] = WHEELS[p.w];
      U.cvx = c.vx; U.cvz = c.vy; const rate = (p.sh > 0.3 ? 140 * Math.min(1, (v - 10) / 35) : p.d > 0.95 && v > 30 ? 10 : 0) * dt; let n = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0);
      for (let k = 0; k < n; k++) { _v3.set(x + (Math.random() - 0.5) * 0.4, 0.04, z + Math.sign(z) * 0.1).applyMatrix4(M); const back = 4 + Math.random() * 9, lat = (Math.random() - 0.5) * 5;
        emitSpark(_v3.x, _v3.y, _v3.z, c.vx * 0.55 - fx * back - fy * lat, 1 + Math.random() * 3.5, c.vy * 0.55 - fy * back + fx * lat, p.sh > 0.6); }
      if (nf < FLAP_N - 4) { const nfl = p.sh > 0.3 ? 4 : p.d > 0.7 ? 3 : 2, zs = Math.sign(z); for (let j = 0; j < nfl; j++) { const a = (c._spin || 0) + j * 2 * Math.PI / nfl, fl = 0.25 + 0.5 * Math.abs(Math.sin(now / (35 + j * 9) + j * 1.7)) * (0.4 + Math.min(1, v / 35));
        _m5.copy(_m4).multiply(_mT.makeTranslation(x, r, z)).multiply(_mT.makeRotationZ(a)).multiply(_mT.makeTranslation(r * (0.97 - 0.2 * p.sh), 0, zs * w * (-0.3 + 0.6 * (j + 0.5) / nfl))).multiply(_mT.makeRotationZ(fl)).multiply(_mT.makeRotationY(zs * (0.7 + 0.6 * Math.sin(now / (28 + j * 5) + j)))); S23E.flaps.setMatrixAt(nf++, _m5); } } }
    if (D.floor && v > 40 && Math.random() < dt * 8) { M = M || carMat(T, c, _m4); _v3.set(-0.5 + Math.random(), 0.02, (Math.random() - 0.5) * 1.2).applyMatrix4(M); for (let k = 0; k < 3; k++) emitSpark(_v3.x, _v3.y, _v3.z, c.vx * 0.6 - fx * (3 + Math.random() * 6), 0.5 + Math.random() * 2, c.vy * 0.6 - fy * (3 + Math.random() * 6), false); }
    const bk = Math.max(0, Math.min(1, ((D.bT || 0) - 620) / 380)); if (bk > 0.02 && ng < GLOW_N - 4) { M = M || carMat(T, c, _m4);
      for (const [x, z, r, w] of WHEELS) { _v3.set(x, r, z + Math.sign(z) * (w * 0.5 + 0.03)).applyMatrix4(M); gPos[ng * 3] = _v3.x; gPos[ng * 3 + 1] = _v3.y; gPos[ng * 3 + 2] = _v3.z; gCol[ng * 3] = bk; gCol[ng * 3 + 1] = bk * (0.22 + 0.45 * bk); gCol[ng * 3 + 2] = bk * 0.05; ng++; } }
    const ek = Math.max(0, Math.min(1, ((D.eT || 0) - 126) / 14)); if (ek > 0 && Math.random() < dt * 14 * ek) { M = M || carMat(T, c, _m4); let k = -1; for (let i = 0; i < HZ_N; i++) if (HU.life[i] <= 0) { k = i; break; }
      if (k >= 0) { _v3.set(-1.2 - Math.random() * 0.5, 0.95, (Math.random() - 0.5) * 0.4).applyMatrix4(M); hPos[k * 3] = _v3.x; hPos[k * 3 + 1] = _v3.y; hPos[k * 3 + 2] = _v3.z; HU.v[k * 3] = c.vx * 0.3; HU.v[k * 3 + 1] = 1.2; HU.v[k * 3 + 2] = c.vy * 0.3; HU.life[k] = 1.2; } } }
  S23E.flaps.count = nf; if (nf) S23E.flaps.instanceMatrix.needsUpdate = true;
  gl.geometry.setDrawRange(0, ng); if (ng) { gl.geometry.attributes.position.needsUpdate = true; gl.geometry.attributes.color.needsUpdate = true; }
  let hi = 0; for (let i = 0; i < SPK_N; i++) { if (U.life[i] <= 0) { sCol[i * 3] = sCol[i * 3 + 1] = sCol[i * 3 + 2] = 0; { const lc = S23E.streak.geometry.attributes.color.array; for (let q = 0; q < 6; q++) lc[i * 6 + q] = 0; } continue; } U.life[i] -= dt; const f = Math.max(0, U.life[i] / U.l0[i]);
    U.v[i * 3 + 1] -= 9.8 * dt; sPos[i * 3] += U.v[i * 3] * dt; sPos[i * 3 + 1] = Math.max(0, sPos[i * 3 + 1] + U.v[i * 3 + 1] * dt); sPos[i * 3 + 2] += U.v[i * 3 + 2] * dt; if (sPos[i * 3 + 1] <= 0.01) { U.v[i * 3 + 1] *= -0.3; }
    sCol[i * 3] = 1; sCol[i * 3 + 1] = 0.35 + 0.6 * f; sCol[i * 3 + 2] = 0.1 + 0.5 * f * f; hi = i + 1;
    { const L = S23E.streak.geometry.attributes, lp = L.position.array, lc = L.color.array, rx = U.v[i * 3] - U.ev[i * 2], ry = U.v[i * 3 + 1], rz = U.v[i * 3 + 2] - U.ev[i * 2 + 1], kk = 0.045; /* a short streak along its path, as the eye sees a spark */
      lp[i * 6] = sPos[i * 3]; lp[i * 6 + 1] = sPos[i * 3 + 1]; lp[i * 6 + 2] = sPos[i * 3 + 2]; lp[i * 6 + 3] = sPos[i * 3] - rx * kk; lp[i * 6 + 4] = Math.max(0, sPos[i * 3 + 1] - ry * kk); lp[i * 6 + 5] = sPos[i * 3 + 2] - rz * kk;
      lc[i * 6] = 1; lc[i * 6 + 1] = 0.75 * f + 0.2; lc[i * 6 + 2] = 0.3 * f; lc[i * 6 + 3] = 0.5 * f; lc[i * 6 + 4] = 0.15 * f; lc[i * 6 + 5] = 0; } }
  for (let i = hi; i < (S23E.streakHi || 0); i++) { const lc = S23E.streak.geometry.attributes.color.array; for (let q = 0; q < 6; q++) lc[i * 6 + q] = 0; }
  S23E.streakHi = hi; S23E.streak.geometry.setDrawRange(0, hi * 2); S23E.streak.geometry.attributes.position.needsUpdate = true; S23E.streak.geometry.attributes.color.needsUpdate = true;
  sp.geometry.setDrawRange(0, hi); sp.geometry.attributes.position.needsUpdate = true; sp.geometry.attributes.color.needsUpdate = true;
  let hh = 0; for (let i = 0; i < HZ_N; i++) { if (HU.life[i] <= 0) { hCol[i * 3] = hCol[i * 3 + 1] = hCol[i * 3 + 2] = 0; continue; } HU.life[i] -= dt; const f = HU.life[i] / 1.2; hPos[i * 3] += HU.v[i * 3] * dt; hPos[i * 3 + 1] += HU.v[i * 3 + 1] * dt; hPos[i * 3 + 2] += HU.v[i * 3 + 2] * dt; hCol[i * 3] = hCol[i * 3 + 1] = hCol[i * 3 + 2] = 0.32 * f; hh = i + 1; }
  hz.geometry.setDrawRange(0, hh); hz.geometry.attributes.position.needsUpdate = true; hz.geometry.attributes.color.needsUpdate = true;
  // the crane lifting a stopped car off the track
  { let lc = null; for (const c of G.cars) if ((c._lift || 0) > 0.02 && !c.gone && !c.cleared) { lc = c; break; } const cb = S23E.cable; cb.visible = !!lc;
    if (lc) { const ps = carPose(T, lc), top = 16, y0 = ps.z + lc._lift + 1.15; cb.position.set(lc.x, y0, lc.y); cb.rotation.y = -lc.h; cb.userData.cb.scale.y = top; } }
  // drivers out of their stopped cars
  const want = new Set(); if (G.cut && G.cut.c && !G.replay && !G.cut.pf) want.add(G.cut.c); /* s30c: not on the parc fermé TV shot */
  if (G.cd && G.cd.pfK === 's' && !G.replay) for (const c of G.cars) { if (want.size >= 3) break; if (c.cdPark && (c.cdRank || 99) <= 3 && !c.dnf && (G.time || 0) - (c.cdParkT || 0) > 0.6 && (c !== G.player || (G.cut && G.cut.pf))) want.add(c); } /* s30d: the top 3 climb out on the straight */
  for (const c of G.cars) { if (want.size >= 3 || G.replay) break; if (c.dnf && !c.retiredPit && !c.gone && (c.term || c._netStop || c.failCause || c.dnf === 'barrier' || c.dnf === 'collision' || c.dnf === 'spun off' || /\(/.test(String(c.dnf)))) { const dx = c.x - cx, dz = c.y - cz; if (dx * dx + dz * dz < 250 * 250 || S23E.figs.has(c)) want.add(c); } }
  for (const [c, F] of S23E.figs) if (!want.has(c) || c.gone) { objGroup.remove(F.g); S23E.figs.delete(c); const m = cars.get(c); if (m && m.userData.helmet && c.gone) m.userData.helmet.visible = true; }
  for (const c of want) { let F = S23E.figs.get(c); if (!F) { const lat = T ? (c.x - T.X[c.idx]) * -T.TY[c.idx] + (c.y - T.Y[c.idx]) * T.TX[c.idx] : 1; F = { g: makeFig(c), t0: G.cut && G.cut.c === c ? G.cut.t0 : (G.time || 0) - 0.8, side: Math.abs(lat) > 1 ? Math.sign(lat) : (c.failSide || 1), wx: null }; objGroup.add(F.g); S23E.figs.set(c, F); } if (!F.pfc && c.cdPark && (c.cdRank || 99) <= 3 && G.cd && G.cd.pfK === 's') { F.pfc = 1; F.t0 = Math.max(F.t0, (c.cdParkT || 0) + 0.4); }
    const t = (G.time || 0) - F.t0, m = cars.get(c), g = F.g, ud = g.userData, sd = F.side; let lx = -0.15, ly = 0, lz = 0, walk = 0, yaw = 0, vis = t > 1.0;
    if (t < 2.0) { const k = Math.max(0, (t - 1.0) / 1.0); ly = -0.95 + 1.15 * k * (2 - k); lz = 0; yaw = 0; }
    else if (t < 2.8) { const k = (t - 2.0) / 0.8; ly = 0.2 - 0.05 * k; lz = sd * 1.25 * k; yaw = sd * Math.PI / 2 * k; }
    else if (t < 3.3) { const k = (t - 2.8) / 0.5; ly = 0.15 * (1 - k) + 0.25 * Math.sin(k * Math.PI); lz = sd * (1.25 + 0.7 * k); yaw = sd * Math.PI / 2; }
    else if (F.pfc) { lz = sd * 1.8; yaw = sd * Math.PI / 2 * Math.max(0, 1 - (t - 3.3) / 0.5); } /* s30d: he stands by his car in parc fermé */ else { lz = sd * 1.95; yaw = sd * Math.PI / 2; walk = 1; }
    g.visible = vis; if (m && m.userData.helmet) m.userData.helmet.visible = !vis && m.userData.helmet.visible;
    if (!walk || !F.wx) { carMat(T, c, _m4); _v3.set(lx, ly, lz).applyMatrix4(_m4); if (walk) { F.wx = { x: _v3.x, y: _v3.y, z: _v3.z, h: -c.h - sd * Math.PI / 2 + Math.PI / 2, dx: -Math.sin(c.h) * sd, dz: Math.cos(c.h) * sd, t: t }; }
      g.position.set(_v3.x, _v3.y, _v3.z); g.rotation.set(0, -c.h - yaw, 0); }
    if (walk && F.wx) { const wt = Math.min(5, t - F.wx.t), d = wt * 1.35; const sTot = 1.35 * 5; g.position.set(F.wx.x + F.wx.dx * d, F.wx.y, F.wx.z + F.wx.dz * d); g.rotation.set(0, Math.atan2(-F.wx.dz, F.wx.dx) , 0);
      const sw = wt < 5 ? Math.sin(t * 8) * 0.55 : 0; ud.legL.rotation.z = sw; ud.legR.rotation.z = -sw; ud.armL.rotation.z = -sw * 0.8; ud.armR.rotation.z = sw * 0.8; if (wt >= 5) { g.rotation.y += sd > 0 ? Math.PI : 0; } }
    else { const cl = t < 2.0 ? 0.0 : t < 3.3 ? 0.6 : 0; ud.legL.rotation.z = cl; ud.legR.rotation.z = -cl * 0.5; ud.armL.rotation.z = t < 2 ? -1.2 : 0; ud.armR.rotation.z = t < 2 ? -1.2 : 0; } }
}
let puffs = [];
V.smoke = function (c) {
  if (!objGroup) return;
  const tex = V.smokeTex || (V.smokeTex = canvasTex(64, 64, (x, w, h) => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(90,90,90,.85)'); g.addColorStop(1, 'rgba(90,90,90,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }));
  for (let k = 0; k < 7; k++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); s.position.set(c.x + (Math.random() - .5) * 3, 1 + k * 0.6, c.y + (Math.random() - .5) * 3); s.scale.setScalar(3); s.userData.t = k * 0.4; s.userData.c = c; objGroup.add(s); puffs.push(s); }
};
function tickSmoke(dt) { puffs.forEach(s => { if (s.userData.c && s.userData.c.gone) { s.visible = false; return; } s.userData.t += dt; if (s.userData.dust && s.userData.t > 3.5) { s.visible = false; return; } /* s29d: crash dust is a short burst, not a smoking car that keeps driving */ const t = s.userData.t % 2.8, c = s.userData.c; if (c._smZf !== _poseF) { c._smZf = _poseF; c._smZ = V.track ? zAt(V.track, c) : 0; } s.position.y = (c._smZ || 0) + 1 + t * 2.2; /* s22b: on the ground at hilly tracks too */ s.position.x = s.userData.c.x + Math.sin(t * 2 + s.id) * 1.2; s.position.z = s.userData.c.y + Math.cos(t * 1.7 + s.id) * 1.2; s.scale.setScalar(2 + t * 2.4); s.material.opacity = 1 - t / 2.8; }); }


let wheelsIM = null, rimsIM = null, farIM = null, wheelGeo = null, rimGeo = null, farGeo = null, tyreMat = null, rimMat = null; // s22: near wheels = lathe tyre (sidewall markings in the compound colour) + rim/cover; far wheels = a cheap cylinder
function buildWheels() {
  for (const m of [wheelsIM, rimsIM, farIM]) if (m) { objGroup.remove(m); m.dispose(); }
  wheelGeo = wheelGeo || tyreGeometry(); rimGeo = rimGeo || rimGeometry(); tyreMat = tyreMat || tyreMaterial(); rimMat = rimMat || rimMaterial();
  if (!farGeo) { farGeo = new THREE.CylinderGeometry(1, 1, 1, 12).rotateX(Math.PI / 2); const n = farGeo.attributes.position.count, col = new Float32Array(n * 3).fill(0.02); farGeo.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
  const N = Math.max(4, cars.size * 4);
  wheelsIM = new THREE.InstancedMesh(wheelGeo, tyreMat, N); rimsIM = new THREE.InstancedMesh(rimGeo, rimMat, N); farIM = new THREE.InstancedMesh(farGeo, new THREE.MeshLambertMaterial({ vertexColors: true }), N);
  wheelGeo.setAttribute('aBlur', new THREE.InstancedBufferAttribute(new Float32Array(N), 1)); /* s24a: per-tyre lettering smear at speed */
  const col = new THREE.Color('#ff0000'); for (let k = 0; k < N; k++) { wheelsIM.setColorAt(k, col); rimsIM.setColorAt(k, col.set('#1c1d21')); farIM.setColorAt(k, col.set('#ffffff')); col.set('#ff0000'); }
  for (const m of [wheelsIM, rimsIM, farIM]) { m.frustumCulled = false; m.count = 0; objGroup.add(m); }
  wheelsIM.instanceColor.needsUpdate = true; rimsIM.instanceColor.needsUpdate = true; farIM.instanceColor.needsUpdate = true;
}
// s23e: a flat tyre is its own mesh: the tyre turns, but the bottom stays squashed flat on the road with the sidewall bulging out; as it shreds the rubber wears down to the rim
const FLATS = []; V._flats = FLATS; V._s23e = S23E;
function flatGet(k) { if (FLATS[k]) return FLATS[k]; const g = tyreGeometry(), base = Float32Array.from(g.attributes.position.array), m = tyreMaterial(); m.userData.tint = new THREE.Color('#ffd200');
  const mesh = new THREE.Mesh(g, m); mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; objGroup.add(mesh); return (FLATS[k] = { mesh, base, g }); }
function flatTick(n) { for (let k = 0; k < FLATS.length; k++) { const F = FLATS[k]; if (k >= n) { F.mesh.visible = false; continue; } if (F.mesh.parent !== objGroup) objGroup.add(F.mesh);
    const B = F.base, A = F.g.attributes.position.array, cs = Math.cos(F.spin), sn = Math.sin(F.spin), d = F.d, sh = F.sh, fl = 1 - 0.33 * d, kr = 0.25 * sh;
    for (let i = 0; i < B.length; i += 3) { const X = B[i], Y = B[i + 1]; let z = B[i + 2]; let x = X * cs - Y * sn, y = X * sn + Y * cs; const rad = Math.hypot(x, y);
      if (rad > 0.7 && kr > 0) { const q = 1 - kr * (rad - 0.7) / 0.3; x *= q; y *= q; }
      if (y < -fl) { const e = -fl - y; y = -fl + e * 0.12; x *= 1 + e * 0.9; } // squashed flat on the road, the contact patch spreading
      const bot = Math.max(0, Math.min(1, (-y - 0.35) / 0.45)); z *= 1 + 0.42 * d * bot * (1 - 0.5 * sh); if (sh > 0.3 && rad > 0.9) { z *= 1 - 0.25 * (sh - 0.3) * Math.abs(Math.sin(i * 0.7)); } // the sidewall bulges; the tread frays
      A[i] = x; A[i + 1] = y; A[i + 2] = z; }
    F.g.attributes.position.needsUpdate = true; if ((F.nt = (F.nt || 0) + 1) % 4 === 0) F.g.computeVertexNormals();
    F.mesh.material.userData.tint.set(sh > 0.4 ? '#3a3a3c' : F.tc); } }
const WHEEL_NEAR2 = (LOD_HI * 1.15) * (LOD_HI * 1.15);

const _bq7 = new THREE.Quaternion(), _be7 = new THREE.Euler(); /* s31d7 */
const _cm = new THREE.Matrix4(), _wm = new THREE.Matrix4(), _wq = new THREE.Quaternion(), _we = new THREE.Euler(), _wp = new THREE.Vector3(), _ws = new THREE.Vector3(), _cq = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
const TYRE_COL = { S: '#e10600', M: '#ffd200', H: '#f2f2f2', I: '#2fb14a', W: '#1e7bff' }, _wc3 = new THREE.Color(), _wc = new THREE.Color(), _wc2 = new THREE.Color(), _sqM = new THREE.Matrix4();
function updateWheels(G, dt) {
  if (!wheelsIM) return; let kn = 0, kf = 0, flatN = 0; const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
  G.cars.forEach(c => {
    const m = cars.get(c); if (!m || !m.visible) return;
    if (m.userData.ownWheels) { try { m.userData.tick(c, dt); } catch (e) {} return; } /* s30o: a classic car turns its own wheels (and the fan) */
    c._spin = ((c._spin || 0) - (c.speed || 0) * dt / (0.36 * CAR_SCALE_Y)) % (Math.PI * 2);
    const tc = TYRE_COL[c._wc || (c.tyre && c.tyre.c)] || m.userData.compound || '#ff0000';
    const ps = carPose(G.T, c), dpz = dmPose(c), pun = c.dm && c.dm.pun; _cq.setFromEuler(_eul.set(ps.roll + dpz.dr, -c.h, ps.pitch + dpz.dp, 'YXZ')); _cm.compose(_wp.set(c.x, ps.z + dpz.dz + (c._lift || 0), c.y), _cq, _ws.set(CAR_SCALE, CAR_SCALE_Y, CAR_SCALE_Z));
    const dx = c.x - cx, dy = ps.z - cy, dz = c.y - cz, near = dx * dx + dy * dy + dz * dz < WHEEL_NEAR2;
    const wo = (c._wOut || 0) / CAR_SCALE_Z;
    if (near) { _wc.set(tc); _wc3.set(c.team._wcov || (c.team._wcov = wheelCover(c.team))); }
    const blr = Math.min(1, Math.abs(c.speed || 0) / 22), bA = wheelGeo.attributes.aBlur;
    for (let wi = 0; wi < 4; wi++) { const [x, z, r, w, front] = WHEELS[wi];
      _we.set(0, front ? -(c.steer || 0) * 0.38 : 0, c._spin, 'YZX'); _wq.setFromEuler(_we);
      const vd = c.vd, gone = !!(vd && vd.off === wi), bent = !gone && vd && vd.bw === wi && vd.ba > 0.01; /* s31d7: torn off (on its tether no more) / bent suspension */
      if (bent) { _bq7.setFromEuler(_be7.set(-WSD[wi] * vd.ba, (front ? 1 : -0.5) * WSD[wi] * vd.ba * 0.7, 0, 'XYZ')); _wq.premultiply(_bq7); }
      if (c._wHide || gone) _wm.makeScale(0, 0, 0); else { _wm.compose(_wp.set(x - (bent ? 0.06 * Math.sign(x) * vd.ba / 0.3 : 0), r - (bent ? 0.05 * vd.ba / 0.3 : 0), z + Math.sign(z) * wo - (bent ? Math.sign(z) * 0.07 * vd.ba / 0.3 : 0)), _wq, _ws.set(r, r, w)); _wm.premultiply(_cm); }
      if (gone) continue; /* the wheel is lying somewhere else (V.wheelOff) */
      if (pun && pun.w === wi && !c._wHide && pun.d > 0.01) { // s23e: the flat tyre: the sidewall squashes and bulges, then the rubber shreds down to the rim (the rim keeps its size)
        const d = pun.d, sh = pun.sh, rr = r * (1 - 0.25 * sh), bz = 1 + 0.28 * d * (1 - 0.6 * sh), sy = 1 - 0.24 * d * (1 - 0.5 * sh); _wm.compose(_wp.set(0, 0, 0), _wq, _ws.set(r, r, w * bz)); _wm.premultiply(_sqM.makeScale(1, 1 - 0.06 * d, 1)); _wm.setPosition(x, r, z + Math.sign(z) * wo); _wm.premultiply(_cm); if (near) rimsIM.setMatrixAt(kn, _wm); /* the rim sinks with the corner */
        _wm.compose(_wp.set(0, 0, 0), _wq, _ws.set(rr, rr, w * bz)); _wm.premultiply(_sqM.makeScale(1 + 0.05 * d, sy, 1)); _wm.setPosition(x, r - (r - rr) * 0.6 - 0.02 * d, z + Math.sign(z) * wo); _wm.premultiply(_cm);
        if (near && flatN < 2) { const F = flatGet(flatN++); F.c = c; F.d = d; F.sh = sh; F.tc = tc; F.mesh.visible = true; _we.set(0, front ? -(c.steer || 0) * 0.38 : 0, 0, 'YZX'); _wq.setFromEuler(_we); // the real flat tyre (deformed at the bottom, see flatTick)
          F.mesh.matrix.compose(_wp.set(x, r, z + Math.sign(z) * wo), _wq, _ws.set(r, r, w)); F.mesh.matrix.premultiply(_cm); F.spin = c._spin || 0; wheelsIM.setMatrixAt(kn, _sqM.makeScale(0, 0, 0)); wheelsIM.setColorAt(kn, _wc); kn++; continue; }
        if (near) { wheelsIM.setMatrixAt(kn, _wm); _wc2.set(sh > 0.35 ? '#2b2b2d' : tc); wheelsIM.setColorAt(kn, _wc2); kn++; } else farIM.setMatrixAt(kf++, _wm); continue; }
      if (near) { wheelsIM.setMatrixAt(kn, _wm); rimsIM.setMatrixAt(kn, _wm); wheelsIM.setColorAt(kn, _wc); rimsIM.setColorAt(kn, _wc3); if (bA && kn < bA.count) bA.array[kn] = blr; kn++; } else { farIM.setMatrixAt(kf++, _wm); }
    }
  });
  wheelsIM.count = kn; rimsIM.count = kn; farIM.count = kf; flatTick(flatN);
  wheelsIM.instanceMatrix.needsUpdate = true; rimsIM.instanceMatrix.needsUpdate = true; farIM.instanceMatrix.needsUpdate = true; if (kn) { wheelsIM.instanceColor.needsUpdate = true; rimsIM.instanceColor.needsUpdate = true; if (wheelGeo.attributes.aBlur) wheelGeo.attributes.aBlur.needsUpdate = true; }
}


/* s29x: parc fermé 1 / 2 / 3 boards (G.cdPF.boards, game coordinates of the spot just ahead of each parked car) and the crowd's flares across the main straight while he celebrates the title (G.cel) */
function cxBoardTex(n) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#e10600'; x.fillRect(0, 0, 128, 16); x.fillRect(0, 112, 128, 16);
  x.fillStyle = '#111'; x.font = '900 96px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), 64, 70); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
/* s30d: his cool-down guide (G.cdGuideV): a painted yellow box on the road at his parc fermé spot with a dashed lead-in line in his lane, and a marshal in orange waving him in
   (at the pit entry when he is not top 3). Shown only while he is still driving. */
function cdGuide3(G, T, t) { const X = V._cg && V._cg.grp === objGroup ? V._cg : (V._cg = { grp: objGroup }), D = G.cdGuideV, P = G.player, show = !!(D && P && P.cd && !P.cdPark && !P.cdLane && !P.pitS);
  if (X.d !== D) { if (X.g) { objGroup.remove(X.g); X.g = null; } X.d = D; if (D) { const g = new THREE.Group(), ym = new THREE.MeshBasicMaterial({ color: 0xffd400, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
      const strip = (p, h, len, w, ox, oy) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(len, w), ym); m.rotation.x = -Math.PI / 2; m.rotation.z = -h; const c = Math.cos(h), s = Math.sin(h); const x = p.x + c * ox - s * oy, y = p.y + s * ox + c * oy; m.position.set(x, hAt(T, x, y) + 0.035, y); m.renderOrder = 2; g.add(m); };
      if (D.box) { const b = D.box, L = 5.8, W2 = 2.7; strip(b, b.h, L, 0.16, 0, -W2 / 2); strip(b, b.h, L, 0.16, 0, W2 / 2); strip(b, b.h, 0.16, W2, L / 2, 0); strip(b, b.h, 0.16, W2, -L / 2, 0); }
      for (const p of D.line || []) strip(p, p.h, 2.4, 0.14, 0, 0);
      if (D.mar) { const f = makeFig({ team: { c1: '#ff6a00' }, helmet: '#f2f2f2' }), m = D.mar; f.position.set(m.x, hAt(T, m.x, m.y), m.y); f.rotation.set(0, -m.h + Math.PI, 0); g.add(f); X.f = f; } else X.f = null;
      X.g = g; objGroup.add(g); } }
  if (!X.g) return; X.g.visible = show; if (show && X.f) { const u = X.f.userData, w = Math.sin(t * 7); u.armR.rotation.x = -2.5 - 0.45 * w; u.armL.rotation.x = 2.5 - 0.45 * w; } }
function celFx3(G, T, dt) { if (!objGroup) return; const X = V._cx && V._cx.grp === objGroup ? V._cx : (V._cx = { grp: objGroup }), PF = G.cdPF;
  if (X.pf !== PF) { if (X.boards) { objGroup.remove(X.boards); X.boards = null; } if (X.fl) { objGroup.remove(X.fl.g); X.fl = null; } X.pf = PF; }
  if (!PF) return;
  if (!X.boards && PF.boards && PF.boards.length) { X.boards = new THREE.Group(); const pm = new THREE.MeshLambertMaterial({ color: '#2a2a30' }), pg = new THREE.CylinderGeometry(0.06, 0.06, 1.3, 6).translate(0, 0.65, 0), qg = new THREE.PlaneGeometry(1.05, 1.05); /* s30d: real-size boards, the cars stay in view */
    PF.boards.forEach((b, k) => { const o = new THREE.Group(); o.add(new THREE.Mesh(pg, pm)); const bm = new THREE.MeshBasicMaterial({ map: cxBoardTex(k + 1) }); for (const ry of [0, Math.PI]) { const pan = new THREE.Mesh(qg, bm); pan.position.y = 1.75; pan.rotation.y = ry; o.add(pan); } /* s30c: the number reads the right way round from both sides */
      o.position.set(b.x, hAt(T, b.x, b.y), b.y); o.rotation.y = Math.atan2(-Math.cos(b.h), -Math.sin(b.h)); X.boards.add(o); }); objGroup.add(X.boards); }
  if (G.cel && !X.fl && PF.flares && PF.flares.length) { const ne = PF.flares.length, per = 12, n = ne * per, g = new THREE.Group();
    const mk = (size, col, op, add) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const m = new THREE.Points(geo, new THREE.PointsMaterial({ size, color: col, transparent: true, opacity: op, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true })); m.frustumCulled = false; g.add(m); return m; };
    const smoke = mk(2.4, '#ff6060', 0.24, false), glow = mk(1.2, '#ffd0a0', 1, true), gp = new Float32Array(ne * 3); glow.geometry.setAttribute('position', new THREE.BufferAttribute(gp, 3)); glow.geometry.setDrawRange(0, ne);
    const P = []; PF.flares.forEach((f, e) => { const y0 = hAt(T, f.x, f.y) + 3.0; gp[e * 3] = f.x; gp[e * 3 + 1] = y0; gp[e * 3 + 2] = f.y; for (let k = 0; k < per; k++) P.push({ e, x: f.x, y: y0, z: f.y, y0, a: Math.random() * 3 }); });
    X.fl = { g, smoke, glow, P }; objGroup.add(g); }
  if (X.fl) { X.fl.g.visible = !!G.cel; if (G.cel) { const F = X.fl, pa = F.smoke.geometry.attributes.position.array; F.P.forEach((p, k) => { p.a += dt; if (p.a > 3) { const f = PF.flares[p.e]; p.a = 0; p.x = f.x; p.z = f.y; p.y = p.y0; } p.y += dt * 1.6; p.x += dt * 0.5; pa[k * 3] = p.x; pa[k * 3 + 1] = p.y; pa[k * 3 + 2] = p.z; });
    F.smoke.geometry.attributes.position.needsUpdate = true; F.glow.material.size = 0.9 + Math.random() * 0.6; } }
}
// ---------- per-frame ----------
const tmpV = new THREE.Vector3();
let texTick = 0;
V.render = function (G, mode, ground) {
  const T = G.T, P = (G.viewCar && G.viewCar()) || G.player, now = performance.now(); _poseF++; // s23e: after his DNF the camera follows the race (TV view)
  if (G.cut && G.cut.c) { const ct = (G.time || 0) - G.cut.t0; mode = G.cut.cam === 'cockpit' && ct < 1.15 ? 'cockpit' : 'cut'; if (S23E.fade) S23E.fade.classList.toggle('on', G.cut.cam === 'cockpit' && ct > 0.8 && ct < 1.35); } else if (S23E.fade && S23E.fade.classList.contains('on')) S23E.fade.classList.remove('on');
  let farCam = false, freeCam = false; if (mode === 'far') { farCam = true; mode = 'chase'; } if (mode === 'free') { freeCam = true; mode = 'chase'; } /* s31d6: FREE CAM = the chase camera's rules with an orbit position */ /* s28z: FAR CHASE (the player 7:28 PM: "back but a little up") is the chase camera further back and higher: every chase rule below applies to it */
  const dt = V._dtFix || (lastNow ? Math.min(0.1, (now - lastNow) / 1000) : 0.016); lastNow = now; /* _dtFix: test harness stepping */
  // ground kind
  const sat = ground === 'sat' || ground === 'map';
  if (V.groundKind !== ground) {
    V.groundKind = ground;
    if (satMesh) { disposeGroup(satMesh); satMesh = null; }
    gndReady(T); /* s29s: the one ground knows the barrier / pit-lane corridor before anything is lifted onto it */
    if (sat) { satMesh = buildSat(T, ground); V._sat = satMesh; V._grass = grass; sceneG.add(satMesh); if (T.hf) { liftAll(satMesh, T, new Set(), hGnd); satMesh.position.y = T.gx ? 0 : T.def && T.def.flat ? -0.06 : -0.4; /* s28m: on the flat track the map ground sits right under the road level, so walls, fences and buildings meet it with no step; s29s: on G itself (the road bed covers the corridor) */ satMesh.material.depthWrite = true; } }
    buildTrackLayers(T, sat);
    if (V.decor) disposeGroup(V.decor); V.decor = buildDecor(T, sat); objGroup.add(V.decor); V.scenery = buildScenery(T, HW, V.theme || {}, sat); V.decor.add(V.scenery); const br = buildBridge(T, HW); if (br) V.decor.add(br); { const rz = buildRaised(T, HW); if (rz) V.decor.add(rz); const cv = buildCovers(T, HW); if (cv) V.decor.add(cv); }
    V.nightMats = []; if (V.nightOn) { try { const nd = buildNightDressing(V.def, T, V.theme); if (!sat) V.decor.add(nd.group); if (!sat) V.nightMats.push(...nd.mats); const su = V.scenery.userData || {}; if (su.nightMats) V.nightMats.push(...su.nightMats); if (su.lamps && su.lamps.length) { const gp = glowPoints(su.lamps, 11); V.decor.add(gp); V.nightMats.push([gp.material, 'opacity', 1]); } V.decor.traverse(o => { if (o.name === 'covers' && o.userData.nightMats) V.nightMats.push(...o.userData.nightMats); }); } catch (e) { console.warn('night', e); } } wxKey = ''; /* s24c */
    V.structs = null; try { const st = buildStructs(T, HW, window.F1D, hAt, hGnd); if (st) { V.structs = st; V.decor.add(st); } } catch (e) { console.warn('structs', e); } V.ptun = null; try { const pt = buildPitTunnel(T, HW, window.F1D, hAt, hGnd); if (pt) { V.ptun = pt; V.decor.add(pt); } } catch (e) { console.warn('pit tunnel', e); } V.tunnel = null; V.hemiB = null; V.tunK = 0; { const fx = window.F1D && window.F1D.TRACK_FIX && T.def && window.F1D.TRACK_FIX[T.def.id]; if (fx && fx.tunnel) { try { V.tunnel = buildTunnel(T, HW, fx.tunnel); if (V.tunnel) V.decor.add(V.tunnel); } catch (e) { console.warn('tunnel', e); } } }
    V.crews = null; V.crewC = null; if (window.F1D && T.N > 800 && !(V.theme || {}).noPits) { try { const sg = T._d3 && T._d3.pitSide === 1 ? -1 : 1; V.crews = makeCrews(T, HW, sg, window.F1D); V.decor.add(V.crews.group); } catch (e) { console.warn('crews', e); V.crews = null; } }
    if (T.hf) { if (V.crews) V.crews.group.userData.noLift = true; const seen = new Set(); trackGroup.children.forEach(o => { if (o.renderOrder !== 0.2) liftAll(o, T, seen, hAt); }); /* s18b: the road paint stands on the road; the land and scenery on the land */ liftAll(V.decor, T, seen); }
    if (V.ptun && V.ptun.userData.foot.length) { const ft = V.ptun.userData.foot; trackGroup.children.forEach(o => cutFoot(o, ft, o.renderOrder === 0.2 ? 7 : 0.4)); if (satMesh) cutFoot(satMesh, ft, 8); } // s19: no ground or paint over the open trench
    if (!V.noChunk) try { S30N.n = 0; S30N.made = 0; s30nChunk([trackGroup, V.decor, satMesh], T, [V.crews && V.crews.group].filter(Boolean)); } catch (e) { console.warn('s30n', e); } /* s30n: big meshes in culled cells */
    V.groundShown = sat ? ground : 'grass';
    grassTex.repeat.set(160, 160);
  }
  if (satMesh && (texTick++ % 20 === 0)) satMesh.userData.tick();
  // cars
  G.cars.forEach(c => {
    let m = cars.get(c); if (!m) { m = makeCarMesh(c.team, c.isAI ? c.code : null, 1, c.code, c); cars.set(c, m); objGroup.add(m); buildWheels(); }
    m.visible = !c.gone; if (c.gone) return; // s11: recovered (craned away)
    { const ps = carPose(T, c), dp = dmPose(c); placeCar(m, c.x, c.y, c.h, ps.z + dp.dz, ps.roll + dp.dr, ps.pitch + dp.dp, c._lift || 0); } // s23e: the car sits down on a flat tyre / broken corner
    if (m.userData.label) { const dx = c.x - P.x, dy = c.y - P.y; m.userData.label.visible = dx * dx + dy * dy < 1800 && !c.dnf && !c.garage; }
    if (c.dnf && !m.userData.smoked) { m.userData.smoked = true; V.smoke(c); if (/^(collision|barrier|spun off)/.test(String(c.dnf)) && !(c._burstT != null && Math.abs((G.time || 0) - c._burstT) < 5)) { c._burstT = G.time || 0; try { V.crashBurst(c, 0.9, G); } catch (e) {} } } /* s23f: parts fly for any crash, also one seen over the network */
    if (c.vd || m.userData.dmU) try { dmgBody(m, c); } catch (e) { console.warn('s31d7 body', e); } /* s31d7: the crushed / dented body, the missing wing */
    carLights(m, c, G, now, dt); /* s29l: every real 2026 light (rain light + brake light as before, harvest / lift-and-coast / pit-limiter flashes, endplate strips, ERS status, amber lateral lights) */
    { let ao, part = false; if (c.aeroOpen != null) { ao = Math.min(1, Math.max(0, +c.aeroOpen || 0)); part = !!c.aeroPart; } else { const Z = T._drs || (T._drs = drsZones(T)), k = ((c.idx % T.N) + T.N) % T.N; ao = !c.pitS && !c.dnf && !c.garage && (c.speed || 0) > 50 && Z[k] === 1 && !(c.brake > 0) && !(G.wxVis && G.wxVis.wet > 0.3) ? 1 : 0; } c._drs = ao > 0.5; /* s29m: the game's Straight Mode state (c.aeroOpen, puStep); the old look-only rule only for a car without it */
      const f = m.userData.flap; if (f) { const u = m.userData, s0 = u.flapShut != null ? u.flapShut : 0.55, s1 = u.flapOpen != null ? u.flapOpen : 0.02, tg = s0 + (s1 - s0) * (part ? 0 : ao); /* s29m: wet = partial activation: front wing flaps only */ f.rotation.z += (tg - f.rotation.z) * Math.min(1, dt * 9); if (u.flapMid) u.flapMid.rotation.z = f.rotation.z; if (u.fwFlaps) { u._fwK = (u._fwK || 0) + (ao * 0.26 - (u._fwK || 0)) * Math.min(1, dt * 9); u.fwFlaps[0].rotation.z = u._fwK; u.fwFlaps[1].rotation.z = u._fwK; } } } /* s29m: Straight Mode: the rear flap + the front flaps open on the straights */ // s17: DRS flap opens on the straights
  });
  if (V.crews) { if (!V.crewC) { const PL = window.F1D.PIT, d = Math.round(((PL.G0 || 0) + (PL.G1 || 0)) / 2), i = ((d % T.N) + T.N) % T.N; V.crewC = [T.X[i], T.Y[i]]; } const near = Math.hypot(camera.position.x - V.crewC[0], camera.position.z - V.crewC[1]) < 450 || (P && P.pitS); V.crews.group.visible = !!near; if (near) V.crews.update(G, dt); } // s16 LOD: the pit crews (24k triangles) only near the pit lane
  if (G.cdPF || V._cx) try { celFx3(G, T, Math.min(0.1, Math.max(0, +dt || 0.016))); } catch (e) { if (!V._cxErr) { V._cxErr = 1; console.warn('s29x fx', e); } } /* s29x */ if (G.cdGuideV || V._cg) try { cdGuide3(G, T, G.time || 0); } catch (e) { if (!V._cgErr) { V._cgErr = 1; console.warn('s30d guide', e); } }
  // s25c: the safety car drives out of the pit exit, leads the field on the track and peels back into the pit lane (G.sc.vis while it is anywhere visible)
  { const sc = G.sc, on = !!(sc && sc.vis && sc.x != null);
    if (on && (!V.scCar || V.scCar.parent !== objGroup)) { V.scCar = buildSC(); objGroup.add(V.scCar); }
    if (V.scCar) { V.scCar.visible = on; if (on) { { const ps = carPose(T, sc); placeCar(V.scCar, sc.x, sc.y, sc.h, ps.z, ps.roll, ps.pitch); } const f = Math.floor(now / 140) % 2, lt = sc.lt !== false, U = V.scCar.userData;
      if (U._lt !== (lt ? f : -1)) { U._lt = lt ? f : -1; U.leds.forEach((m, k) => m.material.color.setHex(!lt ? 0x2a1600 : (k % 2 === 0) === !!f ? 0xff9a00 : 0x3a2200)); } } } }
  { const M = G.rfMark, on = !!(M && M.on); /* s25d: his own grid box on the lap to the grid (standing restart in a long race): an outline on the road + a bobbing arrow */
    if (on && (!V.gridMark || V.gridMark.parent !== objGroup)) { V.gridMark = buildGridMark(); objGroup.add(V.gridMark); }
    if (V.gridMark) { V.gridMark.visible = on; if (on) { placeCar(V.gridMark, M.x, M.y, M.h, zNear(T, M.x, M.y)); const U = V.gridMark.userData, col = M.ok ? 0x3be37a : 0xffd400; if (U._c !== col) { U._c = col; U.mats.forEach(m => m.color.setHex(col)); }
      U.arrow.position.y = 2.7 + Math.sin(now / 260) * 0.35; U.arrow.rotation.y = now / 700; U.arrow.visible = !M.ok || (Math.floor(now / 400) % 2 === 0); } } }
  tickSmoke(dt); updateWheels(G, dt);
  // ghost
  let gv = false;
  if (G.ghostShow && P.lapStart != null && window.F1D.state.ghost && G.session === 'tt') { /* s28h: the session (not the menu's mode picker), and his best lap here in any car */
    const d = G.ghostShow.d, f0 = (G.time - P.lapStart) / 0.1, k = Math.floor(f0);
    if (k * 3 + 2 < d.length) {
      const f = f0 - k, a = k * 3, b = Math.min(d.length - 3, a + 3);
      let hh = d[b + 2] - d[a + 2]; while (hh > Math.PI) hh -= 2 * Math.PI; while (hh < -Math.PI) hh += 2 * Math.PI;
      { const gx = d[a] + (d[b] - d[a]) * f, gy = d[a + 1] + (d[b + 1] - d[a + 1]) * f; placeCar(ghostCar, gx, gy, d[a + 2] + hh * f, zNear(T, gx, gy)); } gv = true;
    }
  }
  ghostCar.visible = gv; V.ghostVis = gv; /* s28h: read by the test harness */
  if (V.chGhost) { let cv = false; const ch = G.chal; // s23
    if (ch && P.lapStart != null) { const d = ch.d, f0 = (G.time - P.lapStart) / 0.1, k = Math.floor(f0);
      if (k * 3 + 2 < d.length) { const f = f0 - k, a = k * 3, b = Math.min(d.length - 3, a + 3); let hh = d[b + 2] - d[a + 2]; while (hh > Math.PI) hh -= 2 * Math.PI; while (hh < -Math.PI) hh += 2 * Math.PI;
        const gx = d[a] + (d[b] - d[a]) * f, gy = d[a + 1] + (d[b + 1] - d[a + 1]) * f; placeCar(V.chGhost, gx, gy, d[a + 2] + hh * f, zNear(T, gx, gy)); cv = true; } }
    V.chGhost.visible = cv; }
  // start lights on the gantry
  const n = G.phase === 'lights' ? Math.min(5, Math.floor(G.lightT / 0.7)) : 0;
  gantryLights.forEach((l, i) => l.material.color.setHex(i < n ? 0xff1a1a : 0x330000));
  // camera
  const spd = Math.max(0, P.speed || 0);
  if (!V.smooth || V.smoothFor !== P) { V.smooth = { h: P.h, x: P.x, y: P.y }; V.smoothFor = P; }
  const S = V.smooth;
  let dh = P.h - S.h; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
  const pm = cars.get(P);
  if (pm && pm.userData.tcamPiece) pm.userData.tcamPiece.visible = mode !== 'tcam'; // s32g: hide the yellow/black camera housing only from the T-cam driver's view
  if (tcamBits) tcamBits.visible = false;
  if (pm && pm.userData.helmetDet) { const H = pm.userData.helmetDet; if (!H._b) H._b = H.position.clone(); H.position.copy(H._b); if (mode === 'tcam') { H.position.x -= 0.16; H.position.y -= 0.14; } } /* s32s: T-cam only, the helmet sits lower and further back, restored every frame for the other views */
  if (mode === 'tcam') {
    S.h = P.h; S.mode = 'tcam';
    const fx = Math.cos(P.h), fy = Math.sin(P.h);
    /* s32s: T-cam = the cockpit view's own eye, lens and overlay (a second copy of its halo, wheel, hands and mirrors), the eye 8 cm higher; the cockpit view code is not touched */
    /* s32s: the cockpit overlay copy now sits in the world where the cockpit eye is (a virtual cockpit camera places it); the real T-cam lens is up and behind the helmet looking forward and down over it */
    const ey = CK_EYE + 0.42, ckx = -0.6;
    { const asp = camera.aspect || 2, hf = (CK_HFOV + Math.min(2, spd * 0.04)) * Math.PI / 360, vf = Math.max(38, Math.min(72, 2 * Math.atan(Math.tan(hf) / asp) * 180 / Math.PI)); camera.fov = vf;
      const vc = V._tvc || (V._tvc = new THREE.PerspectiveCamera(vf, asp, 0.2, 10)); vc.fov = vf; vc.aspect = asp; vc.position.set(P.x + fx * 0.49, CK_EYE, P.y + fy * 0.49); tmpV.set(P.x + fx * 30, CK_EYE - 30 * (1 - 2 * CK_HZ) * Math.tan(vf * Math.PI / 360), P.y + fy * 30); vc.lookAt(tmpV); vc.updateMatrixWorld(); tcamBits.position.copy(vc.position); tcamBits.position.y += 0.02 + zAt(T, P); tcamBits.quaternion.copy(vc.quaternion); }
    camera.position.set(P.x + fx * ckx, ey, P.y + fy * ckx);
    tmpV.set(P.x + fx * 30, ey - 30 * (1 - 2 * 0.30) * Math.tan(camera.fov * Math.PI / 360), P.y + fy * 30); camera.lookAt(tmpV);
    if (pm) { pm.userData.helmet.visible = true; pm.userData.halo.visible = false; pm.userData.pillar.visible = false; if (pm.userData.sw3) pm.userData.sw3.visible = false; }
    ckLayout(tcamBits.userData, false, camera.fov, camera.aspect || 2); tcamBits.userData.rl.visible = false; { const W = tcamBits.userData.tilt, k = W._tk || (W._tk = {}); if (k.l !== tcamBits.userData._lk) { k.l = tcamBits.userData._lk; k.y = W.position.y; } W.rotation.x = 0.06; W.position.y = k.y - 0.3; } /* upright wheel, sunk into the tub */ /* the cockpit's frame-filling plane is only for the eye-level view */
    tcamBits.userData.halo.visible = true; tcamBits.visible = !(pm && pm.userData.classic);
    { const keep = cockpitBits; cockpitBits = tcamBits; try { updateCockpit(G, P, spd, dt); } finally { cockpitBits = keep; } }
    tcamBits.userData.wheel.position.set(0, -(tcamBits.userData.dip || 0), 0);
    cockpitBits.visible = false; camera.near = 0.22;
  } else if (mode === 'cockpit') {
    S.h = P.h;
    const fx = Math.cos(P.h), fy = Math.sin(P.h);
    // s24a (the player: "make the cockpit view actually drivable"): eye low in the tub just behind the halo's front pillar, looking level a touch above the nose;
    // ~84° horizontal field of view whatever the phone's shape; no shake at speed, a short buzz only on the kerbs
    /* s29c: eye in the tub just under the halo, a touch higher than a true helmet cam so the road, the apex and the braking point stay clear (the player: "I should still be able
       to see"); looking ~3° down so the horizon sits ~42% from the top; ~78° horizontal lens (not a fish-eye). Settings "Cockpit view: Clear" = eye 12 cm higher, no halo. */
    const clr = !!(window.F1D && window.F1D.state && window.F1D.state.cockpit === 'clear'); let ey = clr ? 1.14 : CK_EYE;
    const cku = pm && pm.userData.classic ? pm.userData : null; /* s30o: a classic car: the eye sits in its own cockpit (front-engined cars sit far back, the old ones sit high) */
    if (cku) ey = cku.ckY + (!clr && cku.ckYr ? cku.ckYr : 0); /* s30v */ const ckx = cku ? cku.ckX : 0.49;
    camera.position.set(P.x + fx * ckx, ey, P.y + fy * ckx); /* s24a: taller real-size body (×1.12); s27b: the cockpit sits 1.35 m behind the front axle (real) */
    { const asp = camera.aspect || 2, hf = ((clr ? 78 : CK_HFOV) + Math.min(clr ? 3 : 2, spd * 0.04)) * Math.PI / 360; camera.fov = Math.max(38, Math.min(72, 2 * Math.atan(Math.tan(hf) / asp) * 180 / Math.PI)); }
    /* s29d: Real mode = the visor cam: eye low in the tub, ~88° lens with a touch of fish-eye feel, looking down so the horizon sits CK_HZ from the top (the car fills the bottom) */
    if (clr) tmpV.set(P.x + fx * 30, ey - 1.9, P.y + fy * 30); else tmpV.set(P.x + fx * 30, ey - 30 * (1 - 2 * (cku && cku.ckHz != null && !clr ? cku.ckHz : CK_HZ)) * Math.tan(camera.fov * Math.PI / 360), P.y + fy * 30); camera.lookAt(tmpV); /* s30v: cku.ckHz = a classic's own horizon (the Alfa 158 looks down over its long bonnet) */
    { const U = cockpitBits.userData; U.halo.visible = !clr; }
    if (pm) { pm.userData.helmet.visible = false; pm.userData.halo.visible = false; pm.userData.pillar.visible = false; if (pm.userData.sw3) pm.userData.sw3.visible = clr && !!pm.userData.sw3c; /* s30v */ }
    cockpitBits.visible = !cku; /* s30o: no 2026 wheel / halo in a classic car: its own steering wheel and body are there */
    updateCockpit(G, P, spd, dt);
    if (cku && V.clCk && !V.noClCk) { V.clCk.visible = true; try { const sf = window.Sfx; V.clCk.userData.tick(P, spd * 3.6, sf && sf.gb ? sf.gb.rpm : 0, sf && sf.gear ? sf.gear() : 0, dt, now); } catch (e) { if (!V._ckE) { V._ckE = 1; console.warn('classic cockpit', e); } } } /* s30p */
    camera.near = 0.22; /* s24a: the tub's own edges never fill the screen (the cockpit bits ride further out) */
    { const U = cockpitBits.userData, k = G.cut && G.cut.c === P ? Math.min(1, ((G.time || 0) - G.cut.t0) / 0.9) : 0; U.wheel.position.set(0, 0.2 * k - (k ? 0 : U.dip || 0), 0.1 * k); } /* s29h: keeps the corner dip (U.dip, set in updateCockpit) */ // s23e: the steering wheel comes off before he climbs out
    /* near set above */
  } else {
    // chase: high and far enough back to see the next corner coming
    // spring-damped follow: heading lags a little in turns, position eases toward the target
    S.h += dh * Math.min(1, dt * 4.2);
    const z0 = (window.F1D && window.F1D.state && window.F1D.state.camZoom) || 0.7, classic = z0 > 1.005, z = classic ? 0.7 : z0; // chase distance (🔍 button): 0.5 very close … 1 far, CLASSIC = the pre-s24a high camera
    // s24a (the player: "big like the real size"): lower and closer, wider lens, so the real-size car fills the frame like a TV/game chase cam
    const back = farCam ? 11.4 + spd * 0.03 : classic ? (10.0 + spd * 0.03) * z : (8.2 + spd * 0.022) * z, up = farCam ? 4.3 + spd * 0.011 : classic ? (3.8 + spd * 0.012) * (0.45 + 0.55 * z) : (2.25 + spd * 0.006) * (0.5 + 0.5 * z); /* s28z: far chase ≈ 1.9x back, 2.1x up (no zoom steps) */
    const fx = Math.cos(S.h), fy = Math.sin(S.h);
    const tx = P.x - fx * back, ty = P.y - fy * back;
    if (S.cx == null || S.mode !== 'chase') { S.cx = tx; S.cy = ty; S.mode = 'chase'; }
    const kk = Math.min(1, dt * 9); S.cx += (tx - S.cx) * kk; S.cy += (ty - S.cy) * kk;
    { // s18c: the chase camera never ends up behind a barrier or fence (e.g. after the finish when the car rolls to a stop beside the wall): kept inside the run-off
      const D = T._d3, N = T.N; if (D && D.off && !P.pitS && !P.garage) { let i = ((P.idx - Math.round(back / (T.step || 2))) % N + N) % N;
        for (let n = 0; n < 8; n++) { const al = (S.cx - T.X[i]) * T.TX[i] + (S.cy - T.Y[i]) * T.TY[i]; if (al > 1.2) i = (i + 1) % N; else if (al < -1.2) i = (i - 1 + N) % N; else break; }
        const lat = (S.cx - T.X[i]) * -T.TY[i] + (S.cy - T.Y[i]) * T.TX[i], pl = (P.x - T.X[P.idx]) * -T.TY[P.idx] + (P.y - T.Y[P.idx]) * T.TX[P.idx];
        const lim = lat >= 0 ? (D.off[0][i] || 1e9) - 0.7 : -((D.off[1][i] || 1e9) - 0.7);
        if (Math.abs(pl) < Math.abs(lim) && Math.abs(lat) > Math.abs(lim)) { const dl = lim - lat; S.cx += -T.TY[i] * dl; S.cy += T.TX[i] * dl; }
        /* s30j: on a steep banking (AVUS) the camera keeps to the car's own lane behind it, so it doesn't drift up the bank and lose the car */
        { const b = T.BS ? Math.abs(T.BS[i] || 0) : 0; if (b > 0.05) { const e = Math.min(1, b / 0.6), cl = (S.cx - T.X[i]) * -T.TY[i] + (S.cy - T.Y[i]) * T.TX[i], dl = (pl - cl) * e; S.cx += -T.TY[i] * dl; S.cy += T.TX[i] * dl; } } } }
    camera.position.set(S.cx, up, S.cy);
    camera.fov = farCam ? 62 + spd * 0.06 : classic ? 60 + spd * 0.09 : 66 + spd * 0.08;
    tmpV.set(P.x + fx * (farCam ? 30 : 26), farCam ? 0.5 : classic ? 1.2 : 0.95, P.y + fy * (farCam ? 30 : 26)); camera.lookAt(tmpV); /* s28z: far chase looks a little down: the car sits in the lower third */
    if (pm) { pm.userData.helmet.visible = true; pm.userData.halo.visible = true; pm.userData.pillar.visible = true; if (pm.userData.sw3) pm.userData.sw3.visible = false; /* s32u: the physical wheel is never shown outside the cockpit's own clr case */ }
    cockpitBits.visible = false;
    camera.near = 0.5;
    if (freeCam) { /* s31d6 FREE CAM: an orbit around his car at the chase distance; yaw / pitch relative to the car's (smoothed) heading, from G.fc (the drag), smoothed here;
         the offset rides the car (no chase lag, so a side view stays beside it); kept off the ground (shared pass below), inside the barriers and over other cars */
      const F = G.fc || { yaw: 0, dp: 0, zm: 1 }, Q = V.fcS || (V.fcS = { y: 0, p: 0, z: 1, lf: 0 }), hb = 0.6, p0 = Math.atan2(Math.max(0.3, up - hb), back); V.fcP0 = p0;
      const k = Math.min(1, dt * 12); let dy = (F.yaw || 0) - Q.y; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; Q.y += dy * k; while (Q.y > Math.PI) Q.y -= 2 * Math.PI; while (Q.y < -Math.PI) Q.y += 2 * Math.PI;
      Q.p += (Math.max(0.05, Math.min(1.05, p0 + (F.dp || 0))) - Q.p) * k; Q.z += ((F.zm || 1) - Q.z) * k;
      const d0 = Math.hypot(back, up - hb), dn = Math.hypot((8.2 + spd * 0.022) * 0.5, (2.25 + spd * 0.006) * 0.75 - hb), df = Math.hypot(11.4 + spd * 0.03, 4.3 + spd * 0.011 - hb), D = Math.max(dn, Math.min(df, d0 * Q.z));
      const a = S.h + Math.PI + Q.y, r = D * Math.cos(Q.p); let cx = P.x + Math.cos(a) * r, cz = P.y + Math.sin(a) * r, cy = hb + D * Math.sin(Q.p);
      const n0 = ((P.idx % T.N) + T.N) % T.N, dr = Math.cos(P.h) * T.TX[n0] + Math.sin(P.h) * T.TY[n0] >= 0 ? 1 : -1, al = -r * Math.cos(Q.y); V._fcAl = al * dr; /* along the track, for the ground under the camera */
      { const Dd = T._d3, N = T.N; if (Dd && Dd.off && !P.pitS && !P.garage) { let i = ((P.idx + dr * Math.round(al / (T.step || 2))) % N + N) % N; /* inside the run-off (as the chase camera, s18c) */
          for (let n = 0; n < 10; n++) { const q = (cx - T.X[i]) * T.TX[i] + (cz - T.Y[i]) * T.TY[i]; if (q > 1.2) i = (i + 1) % N; else if (q < -1.2) i = (i - 1 + N) % N; else break; }
          const lat = (cx - T.X[i]) * -T.TY[i] + (cz - T.Y[i]) * T.TX[i], pl = (P.x - T.X[P.idx]) * -T.TY[P.idx] + (P.y - T.Y[P.idx]) * T.TX[P.idx], lim = lat >= 0 ? (Dd.off[0][i] || 1e9) - 0.7 : -((Dd.off[1][i] || 1e9) - 0.7);
          if (Math.abs(pl) < Math.abs(lim) && Math.abs(lat) > Math.abs(lim)) { const dl = lim - lat; cx += -T.TY[i] * dl; cz += T.TX[i] * dl; } } }
      { let lt = 0; const cs = G.cars || []; for (let j = 0; j < cs.length; j++) { const c = cs[j]; if (c === P || c.gone || c.out) continue; const d = Math.hypot(c.x - cx, c.y - cz); if (d < 3.2) lt = Math.max(lt, (3.2 - d) / 3.2); } /* another car under the lens: rise over it */
        Q.lf += (lt - Q.lf) * Math.min(1, dt * 8); cy = Math.max(cy, cy + (1.9 - cy) * Q.lf); }
      camera.position.set(cx, cy, cz);
      const la = 26 * Math.pow(Math.max(0, Math.cos(Q.y)), 3) * Math.max(0, 1 - Math.max(0, Q.p - p0) / 0.6); V._fcLA = la / 26; /* behind the car it looks down the road like the chase camera; round the side / from above it looks at the car */
      tmpV.set(P.x + Math.cos(S.h) * la, 0.7 + 0.25 * V._fcLA, P.y + Math.sin(S.h) * la); camera.lookAt(tmpV);
      V._fc = { y: +Q.y.toFixed(3), p: +Q.p.toFixed(3), D: +D.toFixed(2) };
    } else { V._fcAl = null; V._fcLA = null; }
  }
  { const pc = V.crews && mode !== 'tcam' ? V.crews.cam(G, P) : null; V.pitBl = Math.max(0, Math.min(1, (V.pitBl || 0) + (pc ? dt * 2.2 : -dt * 2.6)));
    if (pc) V.pitCam = pc; if (V.pitBl > 0 && V.pitCam) { const e = V.pitBl * V.pitBl * (3 - 2 * V.pitBl), q = V.pitCam;
      const lx = tmpV.x, ly = tmpV.y, lz = tmpV.z; camera.position.set(camera.position.x + (q.pos[0] - camera.position.x) * e, camera.position.y + (q.pos[1] - camera.position.y) * e, camera.position.z + (q.pos[2] - camera.position.z) * e);
      tmpV.set(lx + (q.look[0] - lx) * e, ly + (q.look[1] - ly) * e, lz + (q.look[2] - lz) * e); camera.lookAt(tmpV); camera.fov = camera.fov + (52 - camera.fov) * e; if (cockpitBits) cockpitBits.visible = cockpitBits.visible && e < 0.5; if (pm && e > 0.5) { pm.userData.helmet.visible = true; pm.userData.halo.visible = true; pm.userData.pillar.visible = true; } camera.near = 0.3; } }
  if (V.noFog) { sceneG.fog.near = 1e5; sceneG.fog.far = 2e5; } if (sky) sky.visible = !V.noFog; if (hills) hills.visible = !V.noFog; // test/aerial shots
  if (V.camOverride) { const o = V.camOverride, fx = Math.cos(P.h), fy = Math.sin(P.h), sx = -fy, sy = fx;
    camera.position.set(P.x + fx * o.f + sx * o.s, o.u, P.y + fy * o.f + sy * o.s); camera.fov = o.fov || 50; tmpV.set(P.x + fx * (o.lf || 0), o.lu || 0.6, P.y + fy * (o.lf || 0)); camera.lookAt(tmpV);
    if (pm) { pm.userData.helmet.visible = true; if (pm.userData.sw3) pm.userData.sw3.visible = false; /* s32u: the physical wheel is never shown outside the cockpit's own clr case */ } cockpitBits.visible = false; camera.near = 0.3; }
  V._cutOn = false; if (mode === 'cut' && G.cut && G.cut.c && G.cut.cam === 'tv' && G.cut.pos) { const c = G.cut.c, o = G.cut.pos; V._cutOn = true; /* s23f replay: a TV camera on the track side */
    const dz = V.track ? zAt(V.track, c) - zAt(V.track, P) : 0; camera.position.set(o.x, dz + o.h, o.y); camera.fov = o.fov || 34; tmpV.set(c.x, dz + (G.cut.pf ? 1.0 : 0.7), c.y); /* s30d: parc fermé shot: the three cars sit low in the frame, the boards clear of the banner */ /* the shared pass below adds his road height back */ camera.lookAt(tmpV); cockpitBits.visible = false; camera.near = 0.3; } else if (mode === 'cut' && G.cut && G.cut.c) { const c = G.cut.c, ct = (G.time || 0) - G.cut.t0, fx = Math.cos(c.h), fy = Math.sin(c.h), F = S23E.figs.get(c), sd = F ? -F.side : -1, sx = -fy * sd, sy = fx * sd; V._cutOn = true; /* the camera stands on the track side; he climbs out away from it */ // s23e: the shot of him climbing out
    const a = ct * 0.12, fb = -3.2 + Math.sin(a) * 2.5; camera.position.set(c.x + sx * 7.5 + fx * fb, 2.3 + Math.max(0, 2.5 - ct) * 0.6, c.y + sy * 7.5 + fy * fb); camera.fov = 48;
    let lx = c.x - sx * 0.6, ly = 0.9, lz = c.y - sy * 0.6; if (F && F.g.visible && ct > 3) { lx = (lx + F.g.position.x) / 2; lz = (lz + F.g.position.z) / 2; } tmpV.set(lx, ly, lz); camera.lookAt(tmpV); cockpitBits.visible = false; camera.near = 0.3; }
  { // s18: cameras ride the road surface. Cockpit / T-cam: rigid on the car (its pitch and roll). Chase: the height follows the car through a light
    // predictive filter (no lag on a steady climb, no jolt on a crest) and looks at the surface ahead on the car's own line; never below the land.
    const ps = carPose(T, P), S2 = V.smooth, sp = V.pitBl > 0 || !!V.camOverride || V._cutOn;
    if (ps.z || ps.pitch || ps.roll || T.hf) {
      const fx = Math.cos(P.h), fy = Math.sin(P.h), n0 = ((P.idx % T.N) + T.N) % T.N, dir = fx * T.TX[n0] + fy * T.TY[n0] >= 0 ? 1 : -1, st = T.step || 2;
      const ja = ((P.idx + dir * Math.round(26 / st)) % T.N + T.N) % T.N, steep = T.BS && Math.abs(T.BS[ja] || 0) > 0.3, la = steep ? (P.x - T.X[n0]) * -T.TY[n0] + (P.y - T.Y[n0]) * T.TX[n0] : 0; /* s30j: on a steep banking (AVUS, 43 deg) the chase camera looks at the road ahead on the car's own lane, not at the point straight ahead up the bank (that tipped the view up the brick wall and the car under the HUD) */
      const za = window.F1D && window.F1D.surfZ ? (steep ? window.F1D.surfZ(T, ja, T.X[ja] - T.TY[ja] * la, T.Y[ja] + T.TX[ja] * la) : window.F1D.surfZ(T, P.idx + dir * Math.round(26 / st), P.x + fx * 26, P.y + fy * 26)) : ps.z;
      if (S2.zy == null || S2.zT !== T || Math.abs(S2.zy - ps.z) > 8) { S2.zy = ps.z; S2.zp = ps.z; S2.zv = 0; S2.zl = za; S2.zT = T; }
      const vz = dt > 0 ? Math.max(-40, Math.min(40, (ps.z - S2.zp) / dt)) : 0; S2.zp = ps.z; S2.zv += (vz - S2.zv) * Math.min(1, dt * 5);
      S2.zy += S2.zv * dt; S2.zy += (ps.z - S2.zy) * Math.min(1, dt * 7); S2.zl += (za - S2.zl) * Math.min(1, dt * 4);
      if (sp) { camera.position.y += ps.z; tmpV.y += ps.z; camera.lookAt(tmpV); }
      else if (mode === 'cockpit' || mode === 'tcam') { /* s28k: the onboard view rides the car's pitch and roll through a short low-pass (no jolt over a crest or a kerb) */ if (S2.pf == null || S2.pfT !== T || S2.pfM !== mode || Math.abs(S2.cz - ps.z) > 2) { S2.pf = ckPitch(T, P, ps); S2.rf = ps.roll; S2.pv = 0; S2.rv = 0; S2.cz = ps.z; S2.czp = ps.z; S2.czv = 0; S2.pfT = T; S2.pfM = mode; } /* s29t: smoother onboard ride (the player: "every hill is bouncy"): pitch and roll follow the car through a critically damped spring (no step in the turn rate where a slope starts), the eye height follows the car with its climb rate fed forward (no lag on a steady climb) and never drifts more than 5 cm from the seat */ { const h = Math.min(dt, 0.05), w = 10, wp = CK_PW, tp = ckPitch(T, P, ps); /* s29v: the onboard pitch aims at where the road goes (its slope over the next CK_PD m), half of it (CK_PA), on a slower spring: the horizon no longer nods with the car over every crest and dip */ S2.pv += (wp * wp * (tp - S2.pf) - 2 * wp * S2.pv) * h; S2.pf += S2.pv * h; S2.rv += (w * w * (ps.roll - S2.rf) - 2 * w * S2.rv) * h; S2.rf += S2.rv * h; const vz = h > 0 ? Math.max(-40, Math.min(40, (ps.z - S2.czp) / h)) : 0; S2.czp = ps.z; S2.czv += (vz - S2.czv) * Math.min(1, h * 6); S2.cz += S2.czv * h; S2.cz += (ps.z - S2.cz) * Math.min(1, h * 8); S2.cz = ps.z + 0.05 * Math.tanh((S2.cz - ps.z) / 0.05); } camera.position.y += S2.cz; tmpV.y += S2.cz + 30 * Math.tan(S2.pf); if (ckBankK(T, mode) < 1) { const n = ((P.idx % T.N) + T.N) % T.N, b = S2.bk != null && S2.bkT === T && S2.bkM === mode ? Math.tan(-S2.bk) : (T.BS && T.BS[n]) || 0; if (Math.abs(b) > 1e-4) { /* s30k: on a steep banking the eye sits where the seat is in the tilted car (it stayed straight above the car's centre, ~0.7 m out over the high-side sidepod at 43 deg, with the front wheel filling the view); it follows the smoothed bank (S2.bk), so it eases in and out with the view's tilt */ const th = Math.atan(Math.abs(b)), sg = -Math.sign(b), e0 = camera.position.y - S2.cz, ux = -T.TY[n] * sg * e0 * Math.sin(th), uz = T.TX[n] * sg * e0 * Math.sin(th), dy = -e0 * (1 - Math.cos(th)); camera.position.x += ux; camera.position.z += uz; camera.position.y += dy; tmpV.x += ux; tmpV.z += uz; tmpV.y += dy; } } camera.lookAt(tmpV); { const bk = rollAt(T, P), ex = S2.rf - bk, kB = ckBankK(T, mode); let bv = bk; if (kB < 1) { /* s30k: on a steep banking the onboard view leans only part of the road's tilt (a driver's head stays nearer level), on its own slow critically damped spring, so the horizon eases in and out */ const hh = Math.min(dt, 0.05), wb = CK_BW; if (S2.bk == null || S2.bkT !== T || S2.bkM !== mode) { S2.bk = bk; S2.bkv = 0; S2.bkT = T; S2.bkM = mode; } S2.bkv += (wb * wb * (bk - S2.bk) - 2 * wb * S2.bkv) * hh; S2.bk += S2.bkv * hh; bv = kB * S2.bk; } camera.rotateZ(-(bv + CK_ROLL * Math.tanh(ex / CK_ROLL))); } } /* s29q: a real banked corner (T.BS) still tilts the view; the sideways slope a road takes from the hillside it crosses (Interlagos: up to ~9 deg, the world tilted and the bank rose up the screen) is eased to at most CK_ROLL */
      else { camera.position.y += S2.zy; const fcm = freeCam && V._fcAl != null, gmin = (window.F1D && window.F1D.surfZ ? window.F1D.surfZ(T, fcm ? P.idx + Math.round(V._fcAl / st) : P.idx - dir * Math.round(8 / st), camera.position.x, camera.position.z) : 0) + (fcm ? 0.75 : 1.3); /* s31d6: FREE CAM: the ground under the orbit camera, which may sit in front of or beside the car, and a lower floor */ S2.gm = S2.gm == null || S2.zT !== T ? gmin : S2.gm + (gmin - S2.gm) * Math.min(1, dt * 6); { const kq = 0.35, dq = (camera.position.y - S2.gm) / kq; camera.position.y = S2.gm + (dq > 20 ? dq : Math.log(1 + Math.exp(dq))) * kq; } /* s29t: a soft floor (smooth max): the old hard clamp snapped the chase camera up/down in one frame (up to ~10 g) wherever it touched the ground behind the car */ tmpV.y += fcm && V._fcLA != null ? S2.zy + (S2.zl - S2.zy) * V._fcLA : S2.zl; camera.lookAt(tmpV); { const bk = rollAt(T, P); S2.cr = S2.cr == null ? bk : S2.cr + (bk - S2.cr) * Math.min(1, dt * 3); if (Math.abs(S2.cr) > 0.01) camera.rotateZ(-0.5 * S2.cr * (fcm && V.fcS ? Math.cos(V.fcS.y) : 1)); } /* s31d6: FREE CAM looks at the car's height (the road ahead only from behind); the lean fades round the side */ } /* s30j: the chase view leans half of a real banking (AVUS 43 deg -> ~21 deg), eased in */
    } }
  { const F = window.F1D, U = F && F.PIT && F.PIT.tun; V.ptK = V.ptK || 0; // s19: Yas pit-exit tunnel — the chase camera follows the car down the trench and through the tunnel, never through its walls or roof
    let lz = 0, dP = 0; if (U && P.pitS && F.PIT.N === T.N) { dP = ((P.idx % T.N) + T.N) % T.N; if (dP > T.N / 2) dP -= T.N; lz = F.laneZd(dP); }
    if (lz < -0.2 && mode !== 'cockpit' && mode !== 'tcam' && !V.camOverride) { const e = Math.min(1, -lz / 1.6), back = 5, dc = dP - back, ic = ((dc % T.N) + T.N) % T.N, la = F.pitLat(dc, T.HW || HW) * F.PIT.side;
      const cx = T.X[ic] - T.TY[ic] * la, cz = T.Y[ic] + T.TX[ic] * la, cy = hAt(T, cx, cz) + F.laneZd(dc) + Math.min(2.6, U.roof - 1.4), ps = carPose(T, P);
      camera.position.set(camera.position.x + (cx - camera.position.x) * e, camera.position.y + (cy - camera.position.y) * e, camera.position.z + (cz - camera.position.z) * e);
      const ia = ((dP + 9) % T.N + T.N) % T.N, lb = F.pitLat(dP + 9, T.HW || HW) * F.PIT.side, ax = T.X[ia] - T.TY[ia] * lb, az = T.Y[ia] + T.TX[ia] * lb;
      tmpV.set(P.x + (ax - P.x) * 0.5, ps.z + 1.0 + (hAt(T, ax, az) + F.laneZd(dP + 9) - ps.z) * 0.5, P.y + (az - P.y) * 0.5); camera.lookAt(tmpV); camera.near = 0.2; }
    const inCov = U && lz < -U.depth * 0.6 && dP > U.c0 - 6 && dP < U.c1 + 6; V.ptK = Math.max(0, Math.min(1, V.ptK + (inCov ? dt * 2.5 : -dt * 2.5)));
    if (V.hemiB == null && (V.ptK > 0 || V.ptWas)) { V.hemiB = hemiL.intensity; V.sunB = sunL.intensity; }
    if (V.ptK > 0 || V.ptWas) { hemiL.intensity = V.hemiB * (1 - 0.5 * V.ptK); sunL.intensity = V.sunB * (1 - 0.85 * V.ptK); V.ptWas = V.ptK > 0; } }
  if (V.structs && mode !== 'cockpit') { const C = V.structs.userData.ceil, cx = camera.position.x, cz = camera.position.z; // s20: the camera never rises into a bridge deck it is passing under
    for (let k = 0; k < C.length; k++) { const c = C[k], dx = c[2] - c[0], dz = c[3] - c[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((cx - c[0]) * dx + (cz - c[1]) * dz) / L2)), ex = cx - c[0] - dx * t, ez = cz - c[1] - dz * t;
      if (ex * ex + ez * ez < (c[4] + 1.5) * (c[4] + 1.5) && camera.position.y > c[5] - 1.0 && camera.position.y < c[5] + 4) { camera.position.y = c[5] - 1.0; camera.near = Math.min(camera.near, 0.3); } } }
  if (cockpitBits) { /* s29c: the driver's head in the cockpit view — leans out in corners (lateral g), nods forward under braking, settles back on throttle, a faint
       buzz at high speed and a firmer (still small) one over kerbs; all low-passed and a few cm at most, no horizon roll. The cockpit parts (wheel, halo, mirrors)
       belong to the car, so they get the opposite offset: the head moves inside the cockpit, the world does not swing. */
    if (V.clCk && V.clCk.visible && (mode !== 'cockpit' || cockpitBits.visible || V.camOverride || V._cutOn || V.pitBl > 0.5)) V.clCk.visible = false; /* s30p: the classic cockpit only in his own cockpit view */
    const HM = V.hm || (V.hm = { la: 0, lo: 0, h: null, v: 0, kb: 0 }), U = cockpitBits.userData, CC = V.clCk && V.clCk.visible ? V.clCk : null;
    const on = mode === 'cockpit' && (cockpitBits.visible || !!CC) && !V.camOverride && !V._cutOn && !(V.pitBl > 0) && dt > 0 && P;
    if (on) {
      let dh = HM.h == null ? 0 : P.h - HM.h; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI; HM.h = P.h;
      const v0 = Math.abs(spd), la = Math.max(-45, Math.min(45, v0 * dh / dt)), lo = Math.max(-55, Math.min(30, (v0 - HM.v) / dt)); HM.v = v0;
      HM.la += (la - HM.la) * Math.min(1, dt * 3.5); HM.lo += (lo - HM.lo) * Math.min(1, dt * 4.5);
      const gl = HM.la / 9.81, gb = Math.max(0, -HM.lo / 9.81), ga = Math.max(0, HM.lo / 9.81);
      const kerb = v0 > 8 && onKerb(T, P) ? 1 : 0; HM.kb += (kerb - HM.kb) * Math.min(1, dt * 12);
      const vib = Math.pow(Math.min(1, v0 / 90), 2) * 0.0009 + HM.kb * 0.0032, t = now / 1000;
      const ox = Math.max(-0.02, Math.min(0.02, HM_SIGN * gl * 0.0045)) + vib * 0.5 * Math.sin(t * 61.0 + 1.3);
      const oy = -Math.min(0.014, gb * 0.0035) + vib * (Math.sin(t * 83.0) * 0.7 + Math.sin(t * 47.0) * 0.3);
      const oz = -Math.min(0.022, gb * 0.0055) + Math.min(0.008, ga * 0.006);
      const rx = -Math.min(0.012, gb * 0.003);
      camera.translateX(ox); camera.translateY(oy); camera.translateZ(oz); camera.rotateX(rx);
      cockpitBits.position.set(-ox, -oy, -oz); cockpitBits.rotation.set(-rx, 0, 0); if (CC) { CC.position.set(-ox, -oy, -oz); CC.rotation.set(-rx, 0, 0); } V._hm = { gl: +gl.toFixed(2), gb: +gb.toFixed(2), ox: +ox.toFixed(4), oy: +oy.toFixed(4), oz: +oz.toFixed(4), st: +(P.steer || 0).toFixed(2), kb: kerb };
    } else { HM.h = null; HM.la = HM.lo = 0; HM.v = Math.abs(spd || 0); cockpitBits.position.set(0, 0, 0); cockpitBits.rotation.set(0, 0, 0); } }
  if (camera.aspect < 1) camera.fov += 22; // portrait: keep a usable sideways view
  { const ckOn = mode === 'cockpit' && !!cockpitBits && cockpitBits.visible, clr = !!(window.F1D && window.F1D.state && window.F1D.state.cockpit === 'clear'); /* s32h: cockpit wheel/hands overlay is exclusive to cockpit mode */
    if (ckOn) ckLayout(cockpitBits.userData, clr, camera.fov, camera.aspect || 2);
    if (mode === 'cockpit' && V.clCk && V.clCk.visible) V.clCk.userData.layout(clr, camera.fov, camera.aspect || 2); /* s30p */
    const rc = ckOn && !clr; if (V._ckR !== rc) { V._ckR = rc; document.body.classList.toggle('ck-real', rc); } }
  camera.updateProjectionMatrix();
  // follow ground and sky to camera
  const gs = 8000 / 160; grass.position.set(Math.round(camera.position.x / gs) * gs, T.hf ? (T.hf.lo != null ? T.hf.lo : T.hf.base) - 3 - (V.ptun && window.F1D.PIT.tun ? window.F1D.PIT.tun.depth + 1 : 0) : 0, /* s18b: the far grass plane sits under the lowest land (it sat at the mean height and sliced through every valley: the 'grass walls' on hilly tracks) */ Math.round(camera.position.z / gs) * gs);
  sky.position.set(camera.position.x, 0, camera.position.z);
  try { applyWx(G, dt, now); } catch (e) { console.warn('wx3d', e); }
  try { rearGlow(G, now, mode); } catch (e) { console.warn('rlglow', e); } /* s24c */
  try { applyS23d(G, dt, now, mode); } catch (e) { console.warn('s23d3d', e); }
  try { applyS23e(G, dt, now, mode, P); } catch (e) { console.warn('s23e3d', e); }
  try { applyS23f(G, dt); } catch (e) { console.warn('s23f3d', e); } try { s31d7Tick(G, dt); } catch (e) { console.warn('s31d7', e); } try { lockFx(G, dt); } catch (e) { console.warn('s23f lock', e); }
  if (V.tunnel) { const U = V.tunnel.userData, cx = camera.position.x, cz = camera.position.z, cy = camera.position.y - heAt(T, P), hi = cy > U.H - 0.6; // s12 tunnel: never block the view, darker inside
    for (const m of U.chunks) { const d = Math.hypot(m.userData.cx - cx, m.userData.cz - cz), op = hi ? Math.max(0, Math.min(1, (d - 14) / 26)) : 1; m.material.opacity = op; m.visible = op > 0.03; m.material.depthWrite = op > 0.97; }
    const N = G.T.N, k = ((G.player.idx % N) + N) % N, inT = k >= U.range[0] + 2 && k <= U.range[1] - 2; V.tunK = Math.max(0, Math.min(1, (V.tunK || 0) + (inT ? dt * 2.5 : -dt * 2.5)));
    if (V.hemiB == null) { V.hemiB = hemiL.intensity; V.sunB = sunL.intensity; } if (V.tunK > 0 || V.tunWas) { hemiL.intensity = V.hemiB * (1 - 0.45 * V.tunK); sunL.intensity = V.sunB * (1 - 0.8 * V.tunK); V.tunWas = V.tunK > 0; } }
  if (P && P.flat && !V._cutOn && !V.camOverride && Math.abs(P.speed || 0) > 12) { const k = Math.min(1, Math.abs(P.speed) / 60) * (mode === 'cockpit' || mode === 'tcam' ? 0.008 : 0.015) /* s24a: half the shake */; camera.position.y += Math.sin(now * 0.095) * k; camera.position.x += Math.sin(now * 0.071) * k * 0.3; } /* s23f: a flat-spotted tyre shakes the picture */ V._sG = sceneG; V._sO = sceneO; renderer.info.reset(); renderer.clear();
  try { rlTick(G, P, mode); } catch (e) { if (RL.mesh) RL.mesh.visible = false; if (!V._rlErr) { V._rlErr = 1; console.warn('racing line', e); } } /* s28y */
  try { wetReflPass(G, P, mode); } catch (e) { WU.uReflOn.value = 0; V.noRefl = true; console.warn('wet refl', e); } /* s24d */
  renderer.render(sceneG, camera);
  renderer.render(sceneO, camera);
  const ckM = mode === 'cockpit' && V.clCk && V.clCk.visible && V.clCk.userData.mirrors && V.clCk.userData.mirrors.length ? V.clCk : null; /* s30v: the classics' mirrors use the same shared rear view */
  if (mode === 'cockpit' && ((cockpitBits && cockpitBits.visible) || ckM)) { // s17: rear view in the mirrors, every third frame, only while the phone has headroom
    const U = ckM ? ckM.userData : cockpitBits.userData, okPerf = (V.fps == null ? !!V.mirTest : V.fps >= 40) && !V.noMirrors; // s24a: cheap low-res rear view (192×48, ~10 Hz) whenever there is some headroom
    if (okPerf) { if (!V.mirRT) { V.mirRT = new THREE.WebGLRenderTarget(432, 60); V.mirRT.texture.colorSpace = THREE.SRGBColorSpace; V.mirCam = new THREE.PerspectiveCamera(17, 7.2, 2.4, 320); /* near 2.4 m: his own rear wing is not in the glass */ /* s30c: each glass half is 3.6:1, ~47 deg across */ }
      if (!U._uvF) { U._uvF = 1; if (!U.classic) U.mirrors.forEach((m, k) => { const g = m.geometry, uv = g.attributes.uv; for (let q = 0; q < uv.count; q++) { const u = uv.getX(q); uv.setX(q, m.userData.side < 0 ? 1 - u * 0.5 : 0.5 - u * 0.5); } uv.needsUpdate = true; }); } // mirror image: flipped, each glass shows its own side (s30c: the halves were swapped, a car behind on the right showed in the left glass)
      if (U.mirMap !== V.mirRT.texture) { U.mirMap = V.mirRT.texture; U.mirrors.forEach(m => { m.material.map = V.mirRT.texture; m.material.needsUpdate = true; }); }
      V.mirF = (V.mirF || 0) + 1;
      if (V.mirF % 3 === 1) { const P2 = G.player, bx = Math.cos(P2.h), by = Math.sin(P2.h), h0 = zAt(T, P2);
        V.mirCam.position.set(P2.x - bx * 0.6, h0 + 1.12, P2.y - by * 0.6); tmpV.set(P2.x - bx * 40, h0 + 0.4, P2.y - by * 40); V.mirCam.lookAt(tmpV); V.mirCam.updateMatrixWorld();
        const cbV = cockpitBits.visible; cockpitBits.visible = false; if (ckM) ckM.visible = false; renderer.setRenderTarget(V.mirRT); renderer.clear(); renderer.render(sceneG, V.mirCam); renderer.render(sceneO, V.mirCam); renderer.setRenderTarget(null); cockpitBits.visible = cbV; if (ckM) ckM.visible = true; } } /* s30v: restores what was shown (a classic has no 2026 cockpit bits) */
    else if (U.mirMap !== U.mirTex) { U.mirMap = U.mirTex; U.mirrors.forEach(m => { m.material.map = U.mirTex; m.material.needsUpdate = true; }); }
  }
  if (mode === 'tcam' && tcamBits && tcamBits.visible) { /* s32s: the T-cam copy of the cockpit's rear-view glass and layout */
    ckLayout(tcamBits.userData, false, camera.fov, camera.aspect || 2);
    const U = tcamBits.userData, okPerf = (V.fps == null ? !!V.mirTest : V.fps >= 40) && !V.noMirrors;
    if (okPerf) { if (!V.mirRT) { V.mirRT = new THREE.WebGLRenderTarget(432, 60); V.mirRT.texture.colorSpace = THREE.SRGBColorSpace; V.mirCam = new THREE.PerspectiveCamera(17, 7.2, 2.4, 320); }
      if (!U._uvF) { U._uvF = 1; if (!U.classic) U.mirrors.forEach(m => { const g = m.geometry, uv = g.attributes.uv; for (let q = 0; q < uv.count; q++) { const u = uv.getX(q); uv.setX(q, m.userData.side < 0 ? 1 - u * 0.5 : 0.5 - u * 0.5); } uv.needsUpdate = true; }); }
      if (U.mirMap !== V.mirRT.texture) { U.mirMap = V.mirRT.texture; U.mirrors.forEach(m => { m.material.map = V.mirRT.texture; m.material.needsUpdate = true; }); }
      V.mirF = (V.mirF || 0) + 1;
      if (V.mirF % 3 === 1) { const P2 = G.player, bx = Math.cos(P2.h), by = Math.sin(P2.h), h0 = zAt(T, P2);
        V.mirCam.position.set(P2.x - bx * 0.6, h0 + 1.12, P2.y - by * 0.6); tmpV.set(P2.x - bx * 40, h0 + 0.4, P2.y - by * 40); V.mirCam.lookAt(tmpV); V.mirCam.updateMatrixWorld();
        const tv = tcamBits.visible; tcamBits.visible = false; renderer.setRenderTarget(V.mirRT); renderer.clear(); renderer.render(sceneG, V.mirCam); renderer.render(sceneO, V.mirCam); renderer.setRenderTarget(null); tcamBits.visible = tv; } }
    else if (U.mirMap !== U.mirTex) { U.mirMap = U.mirTex; U.mirrors.forEach(m => { m.material.map = U.mirTex; m.material.needsUpdate = true; }); }
  }
  // adaptive resolution: drop pixel ratio if a phone can't keep up
  fpsN++; fpsT += dt;
  if (fpsT > 2) {
    const fps = fpsN / fpsT; V.fps = fps; fpsN = 0; fpsT = 0;
    if (WR.on) { if (fps < 40 && pr <= 1.01) WR.every = 2; else if (fps > 55) WR.every = 1; } /* s24d: a struggling phone refreshes the wet reflection every other frame */
    if (fps < 45 && pr > 1) { pr = Math.max(1, pr - 0.25); renderer.setPixelRatio(pr); V.resize(); }
    else if (fps > 58 && pr < prMax) { pr = Math.min(prMax, pr + 0.25); renderer.setPixelRatio(pr); V.resize(); }
  }
  V.pr = pr;
};
V.prep = (T, hw, def) => prepTrack(T, hw, themeTOD(def, def && V.def === def ? V.nightOn : false));
V.stats = () => ({ fps: V.fps, pr, calls: renderer && renderer.info.render.calls, tris: renderer && renderer.info.render.triangles, sat: satMesh && satMesh.userData.stats() });
