/* F1 Drive s28k: HELMET DESIGNER (YOU sheet). A live spinning 3D helmet (helmet3d.js makeHelmet, drag to turn) with base / 2nd / 3rd colour,
   10 pattern presets, visor tint, finish, number + flag toggles, random and reset. Saved in f1d_me (me.helmet = base, me.hd = the rest; old saves get defaults).
   Loaded on demand from the YOUR DRIVER sheet; the renderer and its textures are freed when the sheet closes. */
import * as THREE from './three.module.min.js?v=s31d7';
import { makeHelmet, VISOR, HD_PATTERNS } from './helmet3d.js?v=s31d7';

const PN = { stripes: 'Stripes', chevron: 'Chevrons', halo: 'Halo ring', flames: 'Flames', stars: 'Stars', split: 'Split', fade: 'Fade', checkered: 'Checkered', lightning: 'Lightning', plain: 'Plain' };
const VN = { clear: 'Clear', dark: 'Dark', blue: 'Iridium blue', gold: 'Iridium gold', red: 'Iridium red', silver: 'Iridium silver' };
const FN = { gloss: 'Gloss', matte: 'Matte', chrome: 'Chrome' };
const PAL = ['#ffd400', '#e10600', '#ff8000', '#00d7b6', '#1e5bff', '#0b1f5c', '#2fb14a', '#ff5fa2', '#7a3cff', '#ffffff', '#c0c6cc', '#111111'];
export function defaults(base) { return { a: '#111111', b: '#ffffff', c: '#e10600', p: 'stripes', vt: 'dark', fin: 'gloss', num: true, flag: false, base: base || '#ffd400' }; }
export function normalize(me) { const d = defaults(me && me.helmet), h = Object.assign({}, d, (me && me.hd) || {}); h.base = (me && me.helmet) || d.base;
  if (!HD_PATTERNS.includes(h.p)) h.p = d.p; if (!VISOR[h.vt]) h.vt = d.vt; if (!FN[h.fin]) h.fin = d.fin; h.num = h.num !== false; h.flag = !!h.flag; return h; }
let el = null, R = null, scene = null, cam = null, holder = null, helm = null, raf = 0, yaw = -0.95, vy = 0.5, drag = null, H = null, ctx = null, rebuildT = 0;
const css = `#hdSheet{position:fixed;inset:0;z-index:300;background:rgba(6,6,10,.97);display:flex;flex-direction:column;font:600 12px system-ui,sans-serif;color:#fff;padding:env(safe-area-inset-top) env(safe-area-inset-right) 0 env(safe-area-inset-left)}
#hdSheet .hdbar{display:flex;align-items:center;gap:6px;padding:6px 10px;border-bottom:1px solid rgba(255,255,255,.1)}
#hdSheet .hdbar b{flex:1;font:900 14px system-ui;letter-spacing:.1em}
#hdSheet .hdbody{flex:1;display:flex;min-height:0}
#hdSheet .hdprev{flex:0 0 40%;position:relative;min-width:0}
#hdSheet .hdprev canvas{width:100%;height:100%;display:block;touch-action:none}
#hdSheet .hdprev small{position:absolute;left:0;right:0;bottom:6px;text-align:center;color:#888;font-size:10px;pointer-events:none}
#hdSheet .hdctl{flex:1;overflow-y:auto;padding:6px 10px 12px;-webkit-overflow-scrolling:touch}
#hdSheet h5{margin:7px 0 4px;font:800 9px system-ui;letter-spacing:.12em;color:#9aa0ad;text-transform:uppercase}
#hdSheet .row{display:flex;flex-wrap:wrap;gap:5px;align-items:center}
#hdSheet .chip{border:1px solid #3a3a46;background:#16161e;color:#ddd;border-radius:14px;padding:5px 9px;font:700 11px system-ui;min-height:28px}
#hdSheet .chip.on{border-color:#ffd400;background:#2a2610;color:#fff}
#hdSheet .cols{display:flex;gap:8px;flex-wrap:wrap}
#hdSheet .col{display:flex;align-items:center;gap:5px;background:#16161e;border:1px solid #333;border-radius:8px;padding:3px 6px}
#hdSheet .col input{width:34px;height:26px;border:0;padding:0;background:none}
#hdSheet .sw{display:flex;gap:4px;flex-wrap:wrap;margin-top:4px}
#hdSheet .sw i{width:20px;height:20px;border-radius:50%;border:1px solid rgba(255,255,255,.3);display:inline-block}
#hdSheet .vz i{width:12px;height:12px;border-radius:50%;display:inline-block;vertical-align:-2px;margin-right:4px;border:1px solid rgba(255,255,255,.35)}`;
function chips(key, names, extra) { return Object.keys(names).map(k => `<button type="button" class="chip${H[key] === k ? ' on' : ''}" data-k="${key}" data-v="${k}">${extra ? extra(k) : ''}${names[k]}</button>`).join(''); }
function ui() { const c = el.querySelector('.hdctl'), tgt = el.dataset.tgt || 'base';
  c.innerHTML = `<h5>Colours</h5><div class="cols">${[['base', 'Base'], ['a', '2nd'], ['b', '3rd']].map(([k, n]) => `<label class="col"><input type="color" data-c="${k}" value="${H[k]}">${n}</label>`).join('')}</div>
    <div class="sw">${PAL.map(p => `<i data-pal="${p}" style="background:${p}"></i>`).join('')}</div>
    <h5>Pattern</h5><div class="row">${chips('p', PN)}</div>
    <h5>Visor</h5><div class="row vz">${chips('vt', VN, k => `<i style="background:${VISOR[k].c}"></i>`)}</div>
    <h5>Finish</h5><div class="row">${chips('fin', FN)}</div>
    <h5>Extras</h5><div class="row"><button type="button" class="chip${H.num ? ' on' : ''}" data-t="num">#${ctx.me.num || '—'} number</button><button type="button" class="chip${H.flag ? ' on' : ''}" data-t="flag">${ctx.me.nat && window.F1Flags ? window.F1Flags.img(ctx.me.nat) + ' ' : ''}Flag${ctx.me.nat ? '' : ' (pick one in YOUR DRIVER)'}</button></div>`;
  c.querySelectorAll('.col').forEach(l => l.addEventListener('pointerdown', () => { el.dataset.tgt = l.querySelector('input').dataset.c; }));
}
function rand() { const pk = () => PAL[Math.random() * PAL.length | 0]; let a = pk(), b = pk(), c = pk(); while (b === a) b = pk(); while (c === a || c === b) c = pk();
  return Object.assign(H, { base: a, a: b, b: c, c, p: HD_PATTERNS[Math.random() * HD_PATTERNS.length | 0], vt: Object.keys(VISOR)[Math.random() * 6 | 0], fin: ['gloss', 'gloss', 'matte', 'chrome'][Math.random() * 4 | 0] }); }
function save() { const me = ctx.me; me.helmet = H.base; me.hd = { a: H.a, b: H.b, c: H.b, p: H.p, vt: H.vt, fin: H.fin, num: H.num, flag: H.flag }; window.F1D_HD = Object.assign({ nat: me.nat || '' }, me.hd, { base: me.helmet }); ctx.onSave && ctx.onSave(); }
function rebuild() { if (!holder) return; if (helm) { holder.remove(helm); helm.traverse(o => { if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); }
  const hd = Object.assign({}, H, { c: H.b, nat: ctx.me.nat || '' });
  helm = makeHelmet(ctx.me.code || 'ME', ctx.team, { hd, num: ctx.me.num || '', nat: ctx.me.nat || '', name: ctx.me.name || '', hq: true, nocache: true }); holder.add(helm); }
function changed() { save(); clearTimeout(rebuildT); rebuildT = setTimeout(rebuild, 60); }
function size() { if (!R) return; const cv = R.domElement, w = cv.clientWidth || 300, h = cv.clientHeight || 300; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
function loop(t) { raf = requestAnimationFrame(loop); if (!drag) { yaw += 0.006 + vy * 0.02; vy *= 0.95; } if (holder) holder.rotation.y = yaw; R.render(scene, cam); }
export function open(o) { ctx = o; H = normalize(o.me); if (el) close();
  if (!document.getElementById('hdCss')) { const st = document.createElement('style'); st.id = 'hdCss'; st.textContent = css; document.head.appendChild(st); }
  el = document.createElement('div'); el.id = 'hdSheet';
  el.innerHTML = `<div class="hdbar"><b>HELMET DESIGNER</b><button type="button" class="btn small" id="hdRand">🎲 Random</button><button type="button" class="btn small" id="hdReset">↺ Reset</button><button type="button" class="btn small primary" id="hdDone">DONE ✓</button></div>
    <div class="hdbody"><div class="hdprev"><canvas id="hdCv"></canvas><small>⟲ drag to spin</small></div><div class="hdctl"></div></div>`;
  document.body.appendChild(el); ui();
  const cv = el.querySelector('#hdCv');
  try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); R.outputColorSpace = THREE.SRGBColorSpace;
    scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0, 0.35, 5.2); cam.lookAt(0, 0.05, 0);
    scene.add(new THREE.HemisphereLight(0xdde6ff, 0x202028, 0.75)); const k = new THREE.DirectionalLight(0xffffff, 1.05); k.position.set(3, 4, 5); scene.add(k); const r2 = new THREE.DirectionalLight(0x88aaff, 0.55); r2.position.set(-4, 1, -3); scene.add(r2);
    holder = new THREE.Group(); scene.add(holder); rebuild(); size(); raf = requestAnimationFrame(loop);
  } catch (e) { console.warn('helmet preview', e); }
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: yaw }; cv.setPointerCapture && cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!drag) return; const ny = drag.y + (e.clientX - drag.x) * 0.012; vy = (ny - yaw) * 2; yaw = ny; });
  const up = () => { drag = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  el.addEventListener('input', e => { const c = e.target.dataset && e.target.dataset.c; if (c) { H[c] = e.target.value; el.dataset.tgt = c; changed(); } });
  el.addEventListener('click', e => { const b = e.target.closest('button, i[data-pal]'); if (!b) return;
    if (b.id === 'hdDone') { close(); return; }
    if (b.id === 'hdRand') { rand(); ui(); changed(); return; }
    if (b.id === 'hdReset') { H = Object.assign(defaults(ctx.base0 || '#ffd400'), { num: true, flag: false }); ui(); changed(); return; }
    if (b.dataset.pal) { const k = el.dataset.tgt || 'base'; H[k] = b.dataset.pal; ui(); changed(); return; }
    if (b.dataset.k) { H[b.dataset.k] = b.dataset.v; ui(); changed(); return; }
    if (b.dataset.t) { H[b.dataset.t] = !H[b.dataset.t]; ui(); changed(); } });
  window.addEventListener('resize', size);
}
export function close() { cancelAnimationFrame(raf); raf = 0; window.removeEventListener('resize', size);
  if (helm) helm.traverse(o => { if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); helm = null; holder = null;
  if (R) { R.dispose(); try { R.forceContextLoss(); } catch (e) {} R = null; } scene = null;
  if (el) { el.remove(); el = null; } const c = ctx; ctx = null; if (c && c.onClose) c.onClose(); }
export function isOpen() { return !!el; }
