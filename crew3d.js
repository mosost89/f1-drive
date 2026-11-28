// F1 Drive — pit crews: 16 people in team kit at every box (instanced, low-poly), animated stops, pit-stop camera.
import * as THREE from './three.module.min.js?v=s31d7';
import { WHEELS, CAR_SCALE, CAR_SCALE_Z } from './car3d.js?v=s31d7';

const NPER = 16;
const WX = [WHEELS[0][0] * CAR_SCALE, WHEELS[2][0] * CAR_SCALE], WZ = WHEELS[0][1] * CAR_SCALE_Z;
const ss = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
// role list: [name, workAx, workAz, kneel]  (ax forward along the car, az toward the garage)
function roles() {
  const R = [];
  [[0, 1], [0, -1], [1, 1], [1, -1]].forEach(([fr, s]) => { const x = WX[fr];
    R.push({ r: 'gun', w: [x, s * (WZ + 0.8)], kneel: 1, s, fr });
    R.push({ r: 'off', w: [x - 0.6, s * (WZ + 1.45)], s, fr });
    R.push({ r: 'on', w: [x + 0.65, s * (WZ + 1.5)], s, fr }); });
  R.push({ r: 'fjack', w: [4.35, 0] }); R.push({ r: 'rjack', w: [-4.0, 0] });
  R.push({ r: 'lolli', w: [5.3, 1.7] }); R.push({ r: 'stab', w: [0.1, 2.2] });
  // idle: two rows in front of the garage, facing the lane
  R.forEach((p, k) => { const row = k % 2, col = (k >> 1); p.i = [-5.6 + col * 1.6, 3.0 + row * 0.9]; });
  return R;
}
const ROLES = roles();
const TYC = { S: '#e10600', M: '#ffd200', H: '#f2f2f2' };

export function makeCrews(T, HW, sg, F1D) {
  const TM = F1D.TEAMS, PL = F1D.PIT, N = T.N, nT = TM.length, n = nT * NPER;
  const g = new THREE.Group(); g.name = 'crews';
  const legs = new THREE.BoxGeometry(0.5, 0.9, 0.34).translate(0, 0.45, 0), torso = new THREE.BoxGeometry(0.64, 0.78, 0.42).translate(0, 1.28, 0);
  const bodyG = mergeG([legs, torso]);
  const lam = c => new THREE.MeshLambertMaterial({ color: c });
  const body = new THREE.InstancedMesh(bodyG, lam('#ffffff'), n), head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 8, 6), lam('#ffffff'), n);
  const tyreG = new THREE.CylinderGeometry(0.42, 0.42, 0.36, 12).rotateX(Math.PI / 2);
  const tyres = new THREE.InstancedMesh(tyreG, lam('#ffffff'), nT * 8), gun = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.16, 0.16), lam('#16161a'), nT * 4);
  const jack = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.14, 0.22), lam('#ff8a00'), nT * 2);
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 2.3, 5).translate(0, 1.15, 0), lam('#222'), nT);
  const disc = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 14).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff' }), nT);
  [body, head, tyres, gun, jack, pole, disc].forEach(m => { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.add(m); });
  const col = new THREE.Color();
  const teams = TM.map((tm, k) => { const b = F1D.boxIdx(tm), i = (b + N) % N, o = sg * (HW + PL.box);
    const B = [T.X[i] - T.TY[i] * o, T.Y[i] + T.TX[i] * o], f = [T.TX[i], T.TY[i]], nn = [-T.TY[i] * sg, T.TX[i] * sg];
    const people = ROLES.map(r => ({ r, x: 0, z: 0, yaw: 0, kn: 0, init: false }));
    for (let p = 0; p < NPER; p++) { body.setColorAt(k * NPER + p, col.set(tm.c1)); head.setColorAt(k * NPER + p, col.set(p % 3 === 0 ? tm.c2 : '#1c1c20')); }
    for (let t = 0; t < 8; t++) tyres.setColorAt(k * 8 + t, col.set(t < 4 ? tm.c2 : '#1a1a1a'));
    disc.setColorAt(k, col.set('#e10600'));
    return { tm, k, B, f, n: nn, people, work: 0, car: null, lastCar: null, relT: -9, blanket: tm.c2 };
  });
  [body, head, tyres, disc].forEach(m => { m.instanceColor.needsUpdate = true; });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const hA = (x, z) => (F1D.hAt && T.hf ? F1D.hAt(T, x, z) : 0); // s16: real elevation under the pit crew
  const put = (im, idx, x, y, z, yaw, sx = 1, sy = 1, sz = 1) => { Q.setFromAxisAngle(UP, yaw); M.compose(V.set(x, y + hA(x, z), z), Q, S.set(sx, sy, sz)); im.setMatrixAt(idx, M); };
  const hide = (im, idx) => { M.makeScale(0, 0, 0); im.setMatrixAt(idx, M); };
  let lastT = 0;
  function update(G, dt) {
    const now = G.time || 0;
    for (const tm of teams) {
      // the team's car that is pitting now (or just left)
      let car = null;
      for (const c of G.cars) { if (c.team !== tm.tm || c.dnf || c.cd) continue; /* s29x: a car parking after the cool-down is no pit stop */
        if (c.pitS === 'stop' || (c.pitS === 'in' && !c.pitServed && c.box != null)) { const d = F1D.sidxOf(T, c.idx); if (c.pitS === 'stop' || c.box - d < 26) { car = c; break; } } }
      if (car) { tm.car = car; tm.lastCar = car; } else if (tm.car) { tm.relT = now; tm.car = null; }
      const busy = !!tm.car || now - tm.relT < 1.3;
      tm.work += ((busy ? 1 : 0) - tm.work) * Math.min(1, dt * (busy ? 4 : 1.6));
      const c = tm.car || tm.lastCar;
      let O = tm.B, f = tm.f, nn = tm.n;
      if (c && tm.work > 0.01) { // anchor the work positions on where the car actually stops (the box), keep the box axes
        O = tm.car && tm.car.pitS === 'stop' ? [c.x, c.y] : tm.B; }
      let u = -1; if (tm.car && tm.car.pitS === 'stop' && tm.car.stopDur) u = Math.min(1, (now - tm.car.stopT0) / tm.car.stopDur);
      const after = !tm.car && now - tm.relT < 1.3; // just released
      // car animation hooks: jack lift + wheels off/on
      if (tm.car) { const cc = tm.car;
        if (u >= 0) { cc._lift = 0.22 * ss(0.0, 0.08, u) * (1 - ss(0.86, 0.95, u));
          const out = ss(0.1, 0.3, u) - ss(0.44, 0.66, u); cc._wOut = out * 1.5; cc._wHide = u > 0.3 && u < 0.44; if (u > 0.44 && cc.nextTyre) cc._wc = cc.nextTyre; }
        else { cc._lift = 0; cc._wOut = 0; cc._wHide = false; } }
      if (tm.lastCar && !tm.car) { tm.lastCar._lift = 0; tm.lastCar._wOut = 0; tm.lastCar._wHide = false; tm.lastCar._wc = null; }
      const w = tm.work, base = tm.k * NPER;
      for (let p = 0; p < NPER; p++) { const P = tm.people[p], r = P.r;
        let ax = r.i[0] + (r.w[0] - r.i[0]) * w, az = r.i[1] + (r.w[1] - r.i[1]) * w, kn = r.kneel ? w : 0;
        if (u >= 0 && r.r === 'off') az += r.s * (r.s > 0 ? 1.4 : 0.7) * ss(0.12, 0.32, u); // takes the old wheel away
        if (u >= 0 && r.r === 'on') { az += r.s * ((r.s > 0 ? 0.9 : 0.4) * (1 - ss(0.4, 0.6, u))); }
        if (r.r === 'fjack' || r.r === 'rjack') ax += (r.r === 'fjack' ? 1 : -1) * 0.5 * (u >= 0 ? (1 - ss(0.86, 0.95, u)) * ss(0, 0.08, u) : 0);
        if (r.r === 'lolli' && after) az += 1.5 * ss(0, 0.6, now - tm.relT);
        const wave = !!(G.cel && G.player && tm.tm === G.player.team && !tm.car); /* s29x: World Champion: his crew jumps on the pit wall */
        if (wave) { ax = -15 + p * 2; az = -(PL.box - (PL.W || 4) - 0.8); kn = 0; }
        const x = O[0] + f[0] * ax + nn[0] * az, y = O[1] + f[1] * ax + nn[1] * az;
        // face the car while working, the lane while waiting
        const tx = w > 0.5 ? O[0] - x : -nn[0], ty = w > 0.5 ? O[1] - y : -nn[1];
        const yaw = Math.atan2(tx, ty);
        let bob = w > 0.5 && u >= 0 && u < 0.9 && (r.r === 'gun' || r.r === 'on' || r.r === 'off') ? Math.abs(Math.sin(now * 14 + p)) * 0.05 : 0;
        if (wave) bob = Math.abs(Math.sin(now * 7 + p * 0.9)) * 0.45;
        put(body, base + p, x, bob, y, yaw, 1, kn ? 0.62 : 1, 1);
        put(head, base + p, x, (kn ? 1.27 : 1.92) + bob, y, yaw);
        P.x = x; P.z = y; P.yaw = yaw;
        if (r.r === 'gun') { const gi = tm.k * 4 + ((r.fr * 2) + (r.s > 0 ? 0 : 1)); put(gun, gi, x - Math.sin(yaw) * -0.35, kn ? 0.75 : 1.1, y - Math.cos(yaw) * -0.35, yaw + Math.PI / 2); }
        if (r.r === 'on' || r.r === 'off') { const ti = tm.k * 8 + (r.r === 'on' ? 0 : 4) + (r.fr * 2) + (r.s > 0 ? 0 : 1);
          const show = r.r === 'on' ? !(u > 0.44 || after) : (u > 0.3 || (after && w > 0.3));
          if (show) put(tyres, ti, x + Math.sin(yaw) * 0.45, 1.0, y + Math.cos(yaw) * 0.45, yaw); else hide(tyres, ti); }
        if (r.r === 'fjack' || r.r === 'rjack') { const ji = tm.k * 2 + (r.r === 'fjack' ? 0 : 1); put(jack, ji, x + Math.sin(yaw) * 0.8, 0.25, y + Math.cos(yaw) * 0.8, yaw + Math.PI / 2); }
        if (r.r === 'lolli') { put(pole, tm.k, x + Math.sin(yaw) * 0.3, 0, y + Math.cos(yaw) * 0.3, yaw); put(disc, tm.k, x + Math.sin(yaw) * 0.3, 2.3, y + Math.cos(yaw) * 0.3, yaw);
          const green = u > 0.92 || after; if (tm.green !== green) { tm.green = green; disc.setColorAt(tm.k, col.set(green ? '#18c25a' : '#e10600')); disc.instanceColor.needsUpdate = true; } }
      }
    }
    [body, head, tyres, gun, jack, pole, disc].forEach(m => { m.instanceMatrix.needsUpdate = true; });
  }
  // side-on camera at the player's box while he stops
  function cam(G, P) {
    const tm = teams.find(t => t.tm === P.team); if (!tm) return null;
    const d = F1D.sidxOf(T, P.idx);
    const near = P.pitS === 'stop' || (P.pitS === 'in' && !P.pitServed && P.box != null && P.box - d < 9 && (P.speed || 0) < 14) || (P.pitS === 'out' && P.relT != null && (G.time || 0) - P.relT < 0.9);
    if (!near) return null;
    const O = P.pitS === 'stop' ? [P.x, P.y] : tm.B, f = tm.f, nn = tm.n;
    const h0 = 0; // the view adds the car's road height to every camera
    return { pos: [O[0] - nn[0] * 7.0 + f[0] * 7.5, 6.2 + h0, O[1] - nn[1] * 8.5 + f[1] * 6.5], look: [O[0] + nn[0] * 1.2 - f[0] * 0.6, 0.5 + h0, O[1] + nn[1] * 1.2 - f[1] * 0.6] };
  }
  return { group: g, update, cam, teams };
}
function mergeG(list) { // tiny merge of indexed box geometries (position + normal)
  const pos = [], nor = [];
  list.forEach(gm => { const g = gm.index ? gm.toNonIndexed() : gm; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
