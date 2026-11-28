/* F1 Drive s29d: the TROPHY designer's live 3D preview (track builder > CUSTOMIZE > 🏆 TROPHY). Loaded on demand by game.js (ctLoad).
   open(canvas, {cfg, pts, name}) starts it, update(...) rebuilds the trophy (coalesced to one rebuild per frame), close() stops the loop and disposes
   the renderer, the turntable and the trophy geometry. It slowly spins; a finger drag turns it (it keeps spinning a moment after you let go). s29e: two fingers pinch-zoom; the trophy can be his drawing / parts design. */
import * as THREE from './three.module.min.js?v=s31d7';
import { buildCustomTrophy, disposeTrophy } from './trophies.js?v=s31d7';
let R = null;
export function isOpen() { return !!R; }
export function open(cv, st) {
  if (R && R.cv === cv) { update(st); return; } if (R) close(); if (!cv) return;
  const rnd = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: false, powerPreference: 'low-power' }); rnd.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); rnd.outputColorSpace = THREE.SRGBColorSpace; rnd.setClearColor('#0d0c12');
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.05, 40);
  scene.add(new THREE.HemisphereLight('#fff6e6', '#2a2430', 0.9)); const key = new THREE.DirectionalLight('#ffffff', 1.5); key.position.set(2.5, 4, 3.5); scene.add(key);
  const rim = new THREE.DirectionalLight('#ffd9a0', 0.8); rim.position.set(-3, 2.5, -2.5); scene.add(rim); const fill = new THREE.DirectionalLight('#a8c8ff', 0.35); fill.position.set(-2, 1, 3); scene.add(fill);
  const own = []; const keep = (o) => { own.push(o); return o; };
  /* turntable: a black gloss drum with a gold ring and a soft light pool on the floor */
  const tt = new THREE.Group(); scene.add(tt);
  const drum = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.24, 0.26, 0.05, 64)), keep(new THREE.MeshPhongMaterial({ color: '#111116', specular: '#666', shininess: 90 }))); drum.position.y = -0.025; tt.add(drum);
  const ring = new THREE.Mesh(keep(new THREE.TorusGeometry(0.245, 0.005, 6, 72)), keep(new THREE.MeshBasicMaterial({ color: '#e7b84a' }))); ring.rotation.x = Math.PI / 2; ring.position.y = 0.0; tt.add(ring);
  const pc = document.createElement('canvas'); pc.width = pc.height = 128; { const c = pc.getContext('2d'), gr = c.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,200,110,.55)'); gr.addColorStop(1, 'rgba(255,200,110,0)'); c.fillStyle = gr; c.fillRect(0, 0, 128, 128); }
  const pt = keep(new THREE.CanvasTexture(pc)); const pool = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.3, 1.3)), keep(new THREE.MeshBasicMaterial({ map: pt, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))); pool.rotation.x = -Math.PI / 2; pool.position.y = -0.051; scene.add(pool);
  const holder = new THREE.Group(); tt.add(holder);
  R = { cv, rnd, scene, cam, tt, holder, own, g: null, st: null, dirty: true, a: 0.6, v: 0.45, drag: null, idle: 0, raf: 0, last: performance.now(), frames: 0, builds: 0, h: 0.6, z: 1, pinch: null };
  /* s29e: one finger turns it, two fingers pinch-zoom (R.z), the mouse wheel zooms too */
  const P = new Map(), pd = () => { const a = [...P.values()]; return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1; };
  const down = e => { if (!R) return; P.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { cv.setPointerCapture(e.pointerId); } catch (er) { } if (P.size === 2) { R.drag = null; R.pinch = { d: pd(), z: R.z }; return; } if (P.size > 2) return; R.hold = false; R.drag = { id: e.pointerId, x: e.clientX, a: R.a, t: performance.now() }; };
  const move = e => { if (!R) return; if (P.has(e.pointerId)) P.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (R.pinch && P.size >= 2) { R.z = Math.max(0.6, Math.min(2.6, R.pinch.z * pd() / R.pinch.d)); return; } if (!R.drag || R.drag.id !== e.pointerId) return; const dx = e.clientX - R.drag.x, now = performance.now(); const na = R.drag.a + dx * 0.012; R.v = (na - R.a) / Math.max(0.016, (now - R.drag.t) / 1000) * 0.5 + R.v * 0.5; R.a = na; R.drag.t = now; R.drag.a = na; R.drag.x = e.clientX; };
  const up = e => { if (!R) return; P.delete(e.pointerId); if (P.size < 2) R.pinch = null; if (!R.drag || R.drag.id !== e.pointerId) return; R.drag = null; R.v = Math.max(-6, Math.min(6, R.v)); };
  const wheel = e => { if (!R) return; e.preventDefault(); R.z = Math.max(0.6, Math.min(2.6, R.z * (e.deltaY > 0 ? 0.9 : 1.1))); };
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('wheel', wheel, { passive: false });
  R.off = () => { cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); cv.removeEventListener('wheel', wheel); };
  update(st); const loop = () => { if (!R) return; R.raf = requestAnimationFrame(loop); frame(); }; R.raf = requestAnimationFrame(loop);
}
export function update(st) { if (!R) return; if (st) R.st = st; R.dirty = true; }
function rebuild() { const st = R.st || {}; if (R.g) { R.holder.remove(R.g); disposeTrophy(R.g); R.g = null; }
  const g = buildCustomTrophy(st.cfg, st.pts, st.name, 0); const bb = new THREE.Box3().setFromObject(g); R.h = Math.max(0.3, bb.max.y - bb.min.y); R.w = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z); R.holder.add(g); R.g = g; R.builds++; }
function frame() { const now = performance.now(), dt = Math.min(0.1, (now - R.last) / 1000); R.last = now; if (document.hidden) return;
  if (R.dirty) { R.dirty = false; try { rebuild(); } catch (e) { console.warn('trophy preview', e); } }
  const cv = R.cv, w = cv.clientWidth || 1, h = cv.clientHeight || 1; if (w < 4 || h < 4) return; if (R.cw !== w || R.ch !== h) { R.cw = w; R.ch = h; R.rnd.setSize(w, h, false); R.cam.aspect = w / h; R.cam.updateProjectionMatrix(); }
  if (!R.drag && !R.hold) { const base = 0.45 * Math.sign(R.v || 1); R.v += (base - R.v) * Math.min(1, dt * 1.2); R.a += R.v * dt; }
  R.tt.rotation.y = R.a;
  /* frame the whole trophy: fit its height (and width) into the view, a little from above */
  const H = R.h + 0.08, fy = R.cam.fov * Math.PI / 360, dH = (H / 2) / Math.tan(fy) * 1.12, dW = ((R.w || 0.4) / 2 + 0.06) / (Math.tan(fy) * R.cam.aspect) * 1.15, d = Math.max(dH, dW, 0.9);
  const cy = (R.h - 0.05) / 2, dz = d / (R.z || 1); R.cam.position.set(0, cy + dz * 0.12, dz); R.cam.lookAt(0, cy, 0);
  R.rnd.render(R.scene, R.cam); R.frames++; }
export function close() { if (!R) return; cancelAnimationFrame(R.raf); if (R.off) R.off(); if (R.g) { R.holder.remove(R.g); disposeTrophy(R.g); }
  R.own.forEach(o => { try { o.dispose(); } catch (e) { } }); try { R.rnd.dispose(); } catch (e) { } R = null; }
export function pose(a, hold = true) { if (!R) return; R.a = a; R.v = 0; R.hold = !!hold; } /* tests / screenshots: face a fixed angle */
export function zoom(z) { if (R) R.z = Math.max(0.6, Math.min(2.6, z)); } /* s29e: tests */
export function info() { return R ? { open: true, z: R.z, frames: R.frames, builds: R.builds, h: R.h, a: R.a, calls: R.rnd.info.render.calls, tris: R.rnd.info.render.triangles, geos: R.rnd.info.memory.geometries, texs: R.rnd.info.memory.textures } : { open: false }; }
