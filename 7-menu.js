// F1 Drive s25 — the refreshed main menu (hero shot of your car, F1 TV-style tiles), Settings, the Drivers database screen and the grid editor.
(() => {
'use strict';
const F = window.F1D, S = F.state, LS = F.LS, esc = F.esc, $ = s => document.querySelector(s), DB = window.F1DB;
const flag = c => (c && window.F1Flags ? window.F1Flags.img(c) : '');
const ovrCol = o => o >= 90 ? '#ffd200' : o >= 85 ? '#3bd16f' : o >= 80 ? '#27F4D2' : o >= 75 ? '#9ec5ff' : o >= 70 ? '#c9c9d4' : '#8a8a96';
const ovrHTML = o => `<span class="ovr" style="background:${ovrCol(o)}">${Math.round(o)}</span>`;
const money = m => '$' + (m >= 10 ? Math.round(m) : m.toFixed(1)) + 'M';
const M = window.F1Menu = { ovrCol, ovrHTML, money, flag };

/* ---------- home ---------- */
function teamCol(t) { return t.c1 === '#151515' || t.c1 === '#1B2A6B' ? t.c2 : t.c1; }
function homeTiles() {
  const c = LS.get('champ', null), sub = $('#hmChampSub');
  const rl = c && !c.over && window.Weekend && window.Weekend.resumeLabel ? window.Weekend.resumeLabel(c) : null; /* s30m: a weekend under way: "▶ Italy · Q2" under CHAMPIONSHIP (same tile, same look) */
  if (sub) sub.textContent = c && !c.over ? (rl ? `▶ ${window.Weekend.resumeTrack(c)} · ${rl}` : `Continue · R${c.i + 1}/${c.races.length}${(c.results || []).length && window.Champ ? ' · P' + window.Champ.myPos(c) : ''}`) : 'Your calendar, your grid';
  const k = LS.get('career', null), cs = $('#hmCarSub');
  if (cs) cs.textContent = k ? `${k.mode === 'owner' ? 'Team owner' : 'Driver'} · ${k.year} · ${k.mode === 'owner' ? (k.extra && k.extra.name) || '' : (F.teamById(k.team) || {}).name || ''}` : 'Start as a rookie or a reserve, or build your own F1 team.' /* s33i */;
  const r = $('#hmRookie'), o = $('#hmOwner');
  if (r && o) { if (k) { r.innerHTML = `CONTINUE <small>${esc(k.me && k.me.name || '')} ›</small>`; o.innerHTML = 'NEW CAREER <small>Rookie / reserve / owner ›</small>'; } else { r.innerHTML = 'DRIVER <small>Rookie or reserve ›</small>'; o.innerHTML = 'TEAM OWNER <small>12th team ›</small>'; } /* s33i */ }
  const t = F.teamById(S.team), me = S.me && S.me.on && S.me.name ? S.me : null, NUM = window.F1D.STW_NUM || {};
  const num = me && me.num ? me.num : NUM[t.codes[S.driver]] != null ? NUM[t.codes[S.driver]] : '';
  const nm = me ? me.name : t.drivers[S.driver];
  const tag = $('#homePick'); if (tag) { tag.style.setProperty('--tc', teamCol(t)); tag.innerHTML = `<span class="p">${esc(String(num))}</span><span class="n">${esc(DB ? DB.lastName(nm) : nm)} <small>${esc(t.name)} · YOUR CAR</small></span>`; }
  hero();
}
let heroKey = '', heroBusy = false;
function hero() {
  const cv = $('#heroCv'); if (!cv || !document.querySelector('#home.active')) return;
  const t = F.teamById(S.team), me = S.me && S.me.on && S.me.name ? S.me : null, w = cv.clientWidth || innerWidth, h = cv.clientHeight || innerHeight;
  const key = [t.id, S.driver, me ? me.name + me.num + me.helmet + me.nat + JSON.stringify(me.hd || '') : '', w, h].join('|'); if (key === heroKey || heroBusy) return; heroKey = key; heroBusy = true;
  const v = (document.querySelector('script[src*="game.js"]') || {}).src || ''; const q = window.F1D_VQ ? window.F1D_VQ() : (v.match(/\?v=[^&]+/) || ['?v=s31d7'])[0];
  Promise.all([import('./three.module.min.js' + q), import('./car3d.js' + q)]).then(([THREE, C]) => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'low-power' }); r.setPixelRatio(dpr); r.setSize(w, h, false); r.setClearColor(0, 0);
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    const sc = new THREE.Scene(); sc.environment = C.carEnv(r);
    sc.add(new THREE.HemisphereLight(0xbfd4ff, 0x221a18, 1.1)); const k = new THREE.DirectionalLight(0xffffff, 2.2); k.position.set(4, 8, 6); sc.add(k); const rim = new THREE.DirectionalLight(0xff3020, 1.6); rim.position.set(-6, 2, -6); sc.add(rim);
    const opts = { wheels: true, hq: true }; if (me) { opts.num = me.num || ''; opts.helmet = me.helmet; opts.nat = me.nat || ''; opts.name = DB ? DB.lastName(me.name) : me.name; opts.codeTxt = me.code; }
    const car = C.makeDetailedCar(t, me ? me.code || 'ME' : t.codes[S.driver], S.driver, 1, opts); sc.add(car);
    const sh = document.createElement('canvas'); sh.width = sh.height = 128; { const x = sh.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(.55, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); }
    const shm = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 2.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), transparent: true, depthWrite: false })); shm.rotation.x = -Math.PI / 2; shm.position.y = 0.005; sc.add(shm);
    const narrow = w / h < 1.6, cam = new THREE.PerspectiveCamera(narrow ? 34 : 23.5, w / h, 0.1, 200); cam.position.set(6.6, 1.25, 7.6); cam.lookAt(-0.4, 0.55, 0);
    if (!narrow) cam.setViewOffset(w, h, -0.065 * w, 0, w, h);
    let n = 0; const draw = () => { try { r.render(sc, cam); cv.classList.add('on'); } catch (e) { } };
    draw(); const tick = () => { n++; draw(); if (n < 3) setTimeout(tick, 1400); else { r.dispose(); heroBusy = false; } }; setTimeout(tick, 900); /* photo liveries arrive a moment later: draw again, then let the renderer go (no running loop on the menu) */
  }).catch(e => { heroBusy = false; console.warn('hero', e); });
}
M.home = homeTiles;
window.addEventListener('resize', () => { if (document.querySelector('#home.active')) setTimeout(hero, 200); });
const on = (id, fn) => { const e = $(id); if (e) e.addEventListener('click', fn); };
let garage = false;
on('#hmQuick', () => { garage = false; if (S.mode === 'champ') { S.mode = 'race'; LS.set('mode', 'race'); } F.show('cars'); });
on('#hmGarage', () => { garage = true; F.show('cars'); });
on('#hmChamp', () => { garage = false; const c = LS.get('champ', null); if (c && !c.over && window.Champ) { window.Champ.KEY = 'champ'; window.Champ.next(); return; } S.mode = 'champ'; LS.set('mode', 'champ'); F.show('cars'); });
on('#hmDrivers', () => F.show('drivers'));
on('#hmSettings', () => F.show('settings'));
on('#hmRookie', e => { e.stopPropagation(); window.Career && (LS.get('career', null) ? window.Career.hub() : window.Career.newMenu()); }); /* s33i: a fresh player picks rookie OR reserve here */
on('#hmOwner', e => { e.stopPropagation(); if (!window.Career) return; if (LS.get('career', null)) window.Career.newMenu(); else window.Career.create('owner'); });
/* the car screen as a garage: NEXT reads DONE and goes home */
{ const nb = document.querySelector('#cars .bar .btn.primary'); if (nb) nb.addEventListener('click', e => { if (garage) { e.stopImmediatePropagation(); garage = false; F.show('home'); } }, true); }
const _show = F.show;
function show2(id) {
  if (id !== 'settings') putBackOpts();
  if (id === 'cars') S.csGarage = garage; /* s30o: the GARAGE offers the CLASSIC tab even when the last mode was a championship */
  _show(id);
  const nb = document.querySelector('#cars .bar .btn.primary'), h2 = document.querySelector('#cars .bar h2'); if (id === 'cars' && nb && h2) { nb.textContent = garage ? 'DONE ✓' : 'NEXT ›'; h2.textContent = garage ? 'GARAGE' : 'CHOOSE YOUR CAR'; { const cg = document.getElementById('csGo'); if (cg) cg.textContent = garage ? 'DONE ✓' : 'CONFIRM ›'; const cs = document.getElementById('csSub'); if (cs) cs.textContent = garage ? 'YOUR CAR FOR EVERY RACE' : S.mode === 'champ' ? 'CHAMPIONSHIP · YOUR CAR FOR THE SEASON' : 'PICK YOUR TEAM AND DRIVER'; } /* s28i: the showroom's CONFIRM button */ }
  if (id === 'settings') takeOpts();
  if (id === 'drivers') drawDB();
  if (id === 'tracks') gridBtn();
}
F.show = show2;
document.querySelectorAll('#drivers [data-go],#settings [data-go],#home [data-go]').forEach(b => { b.addEventListener('click', e => { e.stopImmediatePropagation(); show2(b.dataset.go); }, true); });
document.querySelectorAll('[data-go]').forEach(b => { if (b.closest('#drivers,#settings,#home')) return; b.addEventListener('click', e => { e.stopImmediatePropagation(); show2(b.dataset.go); }, true); });

/* ---------- settings: the same switches as the pause menu (moved in while the screen is open) ---------- */
let optHome = null;
function takeOpts() { const panel = $('#pauseMenu .panel'), box = $('#setOpts'); if (!panel || !box) return; const L = [...panel.querySelectorAll(':scope > label.tog')]; if (!L.length) return; optHome = L; L.forEach(l => box.appendChild(l)); }
function putBackOpts() { if (!optHome) return; const panel = $('#pauseMenu .panel'), pb = panel && panel.querySelector('.pbtns'); if (panel && pb) optHome.forEach(l => panel.insertBefore(l, pb)); optHome = null; }

/* ---------- drivers database screen ---------- */
let dbF = 'all', dbSort = 'ovr', dbQ = '';
function seatedTeam(code) { return F.TEAMS.find(t => t.codes.includes(code)) || null; }
function rows(filter) { const L = DB.LIST.slice(); return filter === 'all' ? L : L.filter(d => DB.group(d) === filter); }
function drawDB() {
  const body = $('#dbBody'); if (!body) return;
  document.querySelectorAll('#dbTabs button').forEach(b => b.classList.toggle('on', b.dataset.f === dbF));
  const q = dbQ.trim().toLowerCase(); let L = rows(dbF).filter(d => !q || (d.name + ' ' + d.code + ' ' + (window.F1Flags ? window.F1Flags.name(d.nat) : '')).toLowerCase().includes(q));
  const key = { ovr: d => -d.ovr, pace: d => -d.pace, racecraft: d => -d.racecraft, wet: d => -d.wet, consistency: d => -d.consistency, age: d => DB.age(d), salary: d => -d.salary, name: d => DB.lastName(d.name) };
  L.sort((a, b) => { const A = key[dbSort](a), B = key[dbSort](b); return typeof A === 'string' ? A.localeCompare(B) : A - B || b.ovr - a.ovr; });
  const th = (k, l) => `<th data-s="${k}" class="${dbSort === k ? 'on' : ''}">${l}${dbSort === k ? ' ▾' : ''}</th>`;
  const NUM = F.STW_NUM || {};
  body.innerHTML = `<div class="dbsort"><input id="dbQ" placeholder="Search name / country" value="${esc(dbQ)}" autocomplete="off"> ${L.length} drivers · ratings 0-100 from real 2025-26 form · salary per season</div>
  <table class="dbt"><thead><tr><th>#</th>${th('name', 'DRIVER')}<th>TEAM / SERIES</th>${th('age', 'AGE')}${th('pace', 'PACE')}${th('racecraft', 'RACECRAFT')}${th('wet', 'WET')}${th('consistency', 'CONSIST.')}${th('ovr', 'OVR')}${th('salary', 'SALARY')}</tr></thead><tbody>
  ${L.map(d => { const t = d.team ? F.teamById(d.team) : null; const n = d.cat === 'F1' ? NUM[d.code] : d.num;
    return `<tr><td><span class="num">${n != null ? n : '–'}</span></td><td class="nm">${flag(d.nat)} ${esc(d.name)}<small>${esc(d.code)}</small></td>
    <td>${t ? `<i class="tm" style="background:${teamCol(t)}"></i>${esc(t.name)}` : `<span class="cat ${d.cat}">${DB.CAT_NAME[d.cat]}</span> <small style="color:#999">${esc(d.last.replace(/^F[23] 20\d\d /, ''))}</small>`}</td>
    <td>${DB.age(d)}</td><td>${d.pace}</td><td>${d.racecraft}</td><td>${d.wet}</td><td>${d.consistency}</td><td>${ovrHTML(d.ovr)}</td><td>${money(d.salary)}</td></tr>`; }).join('')}</tbody></table>`;
  const qi = $('#dbQ'); qi.oninput = () => { dbQ = qi.value; const p = qi.selectionStart; drawDB(); const n = $('#dbQ'); n.focus(); try { n.setSelectionRange(p, p); } catch (e) { } };
  body.querySelectorAll('th[data-s]').forEach(h => h.onclick = () => { dbSort = h.dataset.s; drawDB(); });
}
document.querySelectorAll('#dbTabs button').forEach(b => b.addEventListener('click', () => { dbF = b.dataset.f; drawDB(); $('#dbBody').scrollTop = 0; }));
on('#dbGrid', () => GE.open('drivers'));

/* ---------- driver picker (grid editor + career) ---------- */
const PK = M.pick = function (o) {
  /* o: { title, filter, list (drivers), exclude(d) -> reason|null, price(d) -> $M|null, budget, onPick(d), extraTop: [{code,name,...}] } */
  const box = $('#dPick'); let f = o.filter || 'all', q = '';
  const draw = () => {
    let L = (o.list || DB.LIST).filter(d => f === 'all' || DB.group(d) === f || (f === 'free' && d.cat === 'ME'));
    if (q) L = L.filter(d => (d.name + ' ' + d.code).toLowerCase().includes(q));
    L.sort((a, b) => b.ovr - a.ovr);
    const tabs = (o.tabs || ['all', 'current', 'free', 'f2', 'f3']).map(k => `<button data-f="${k}" class="${k === f ? 'on' : ''}">${{ all: 'ALL', current: 'F1', free: 'FREE', f2: 'F2', f3: 'F3' }[k]}</button>`).join('');
    box.innerHTML = `<div class="dpbox"><div class="dphead"><h3>${esc(o.title || 'Pick a driver')}</h3><input id="dpQ" placeholder="Search" value="${esc(q)}" autocomplete="off" style="width:110px;background:#1b1c24;border:1px solid #333;border-radius:8px;padding:6px 8px;color:#fff"><div class="tabs">${tabs}</div><button class="btn small" id="dpX" type="button">✕</button></div>
      <div class="dplist">${L.map(d => { const why = o.exclude ? o.exclude(d) : null, pr = o.price ? o.price(d) : null, t = seatedTeam(d.code);
        return `<button type="button" class="dprow${why ? ' dis' : ''}" data-c="${esc(d.code)}">${ovrHTML(d.ovr)}<span class="nm">${flag(d.nat)} ${esc(d.name)}<small>${esc(d.code)} · ${DB.age(d, o.year)} yrs</small></span><span class="st">${why ? esc(why) : t ? esc(t.name) : '<span class="cat ' + d.cat + '">' + DB.CAT_NAME[d.cat] + '</span>'}</span><span class="st">P${d.pace} R${d.racecraft} W${d.wet} C${d.consistency}</span>${pr != null ? `<span class="money${o.budget != null && pr > o.budget ? ' no' : ''}">${money(pr)}</span>` : ''}</button>`; }).join('') || '<div style="padding:14px;color:#999">Nobody here</div>'}</div></div>`;
    box.querySelectorAll('.dphead .tabs button').forEach(b => b.onclick = () => { f = b.dataset.f; draw(); });
    const qi = box.querySelector('#dpQ'); qi.oninput = () => { q = qi.value.trim().toLowerCase(); const p = qi.selectionStart; draw(); const n = box.querySelector('#dpQ'); n.focus(); try { n.setSelectionRange(p, p); } catch (e) { } };
    box.querySelector('#dpX').onclick = () => box.classList.remove('on');
    box.querySelectorAll('.dprow').forEach(b => b.onclick = () => { const d = (o.list || DB.LIST).find(x => x.code === b.dataset.c); if (!d) return; const why = o.exclude ? o.exclude(d) : null; if (why) return; box.classList.remove('on'); o.onPick(d); });
  };
  draw(); box.classList.add('on');
};
box0: { const b = $('#dPick'); if (b) b.addEventListener('click', e => { if (e.target === b) b.classList.remove('on'); }); }

/* ---------- grid editor ---------- */
const GE = window.GridEd = {
  from: 'tracks', seats: null,
  real(t, di) { return F.REAL_TEAMS.find(x => x.id === t).codes[di]; },
  open(from) { this.from = from || 'tracks'; F.applyGrid(null); const g = LS.get('grid', null); this.seats = JSON.parse(JSON.stringify((g && g.seats) || {})); F.show('gridEd'); this.draw(); },
  code(t, di) { return (this.seats[t] && this.seats[t][di]) || this.real(t, di); },
  where(code) { for (const t of F.REAL_TEAMS) for (const di of [0, 1]) if (this.code(t.id, di) === code) return { t: t.id, di }; return null; },
  set(t, di, code) { const a = this.where(code), prev = this.code(t, di); this.put(t, di, code); if (a && !(a.t === t && a.di === di)) this.put(a.t, a.di, prev); },
  put(t, di, code) { const s = this.seats[t] || (this.seats[t] = [null, null]); s[di] = code === this.real(t, di) ? null : code; if (!s[0] && !s[1]) delete this.seats[t]; },
  draw() {
    const body = $('#geBody'), n = Object.keys(this.seats).reduce((a, t) => a + this.seats[t].filter(Boolean).length, 0);
    $('#geSub').textContent = n ? `${n} seat${n > 1 ? 's' : ''} changed · car pace + a modest driver effect` : 'Real 2026 grid · tap a seat to put anyone in it';
    const me = S.me && S.me.on && S.me.name;
    body.innerHTML = '<div class="gegrid">' + F.REAL_TEAMS.map(t => `<div class="geteam" style="--tc:${teamCol(t)}"><div class="tn">${esc(t.name)}<small>CAR ${carRank(t.id)}/11</small></div>` + [0, 1].map(di => {
      const c = this.code(t.id, di), d = DB.get(c) || { name: c, nat: '', ovr: 0 }, ch = c !== this.real(t.id, di), you = S.team === t.id && S.driver === di;
      return `<button type="button" class="geseat${ch ? ' chg' : ''}${you ? ' you' : ''}" data-t="${t.id}" data-d="${di}"><b>${flag(d.nat)} ${esc(you && me ? S.me.name : DB.lastName(d.name))}</b><small>${you && me ? 'replaces ' + esc(DB.lastName(d.name)) : ovrHTML(d.ovr) + ' ' + esc(DB.CAT_NAME[d.cat] || '')}</small></button>`; }).join('') + '</div>').join('') + '</div>';
    body.querySelectorAll('.geseat').forEach(b => b.onclick = () => { const t = b.dataset.t, di = +b.dataset.d, tm = F.REAL_TEAMS.find(x => x.id === t);
      PK({ title: `${tm.name} · seat ${di + 1} (now ${DB.lastName((DB.get(this.code(t, di)) || {}).name || '')})`, onPick: d => { this.set(t, di, d.code); this.draw(); } }); });
  },
  save() { const keep = Object.keys(this.seats).length ? { seats: this.seats } : null; LS.set('grid', keep); },
  back() { this.save(); if (this.from === 'champ' && window.Champ) window.Champ.open(); else F.show(this.from === 'drivers' ? 'drivers' : 'tracks'); }
};
const effGap = id => id === 'aston' ? 0.025 : F.CAR_GAP[id]; /* Aston's pace is car + driver (astonGap): ~midfield-to-back */
function carRank(id) { const L = F.REAL_TEAMS.map(t => t.id).sort((a, b) => effGap(a) - effGap(b)); return L.indexOf(id) + 1 || 11; }
on('#geReal', () => { GE.seats = {}; GE.draw(); });
on('#geDone', () => GE.back()); on('#geBack', () => GE.back());
on('#gridBtn', () => GE.open('tracks')); on('#chGrid', () => GE.open('champ'));
function gridBtn() { const b = $('#gridBtn'); if (!b) return; const g = LS.get('grid', null), n = g && g.seats ? Object.keys(g.seats).reduce((a, t) => a + g.seats[t].filter(Boolean).length, 0) : 0;
  b.textContent = n ? `GRID ✎ ${n}` : 'GRID ✎'; b.style.display = S.mode === 'race' || S.mode === 'sprint' || S.mode === 'champ' ? '' : 'none'; }
{ const ms = $('#modeSel'); if (ms) ms.addEventListener('change', gridBtn); }
{ const cg = $('#chGrid'); if (cg) { const upd = () => { const g = LS.get('grid', null); cg.textContent = g && g.seats ? 'GRID ✎ EDITED' : 'GRID ✎'; }; new MutationObserver(upd).observe($('#champ'), { attributes: true, attributeFilter: ['class'] }); upd(); } }
setTimeout(() => { try { F.renderHome(); } catch (e) { } }, 0);
})();
