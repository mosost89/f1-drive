// F1 Drive — s23: Ghost challenge. A personal-best lap becomes a short link / code (track, car, name, lap time and the lap's
// position trace, delta-encoded and deflated). Opening it loads that track with the challenger's ghost in his livery, a name
// tag and a live delta. Codes are checked (checksum, version, track, car, time, trace shape and that the trace lies on the
// track) and never write anything to the save: a challenge lives in memory only.
(() => {
'use strict';
const F = window.F1D, $ = s => document.querySelector(s), esc = F.esc, fmt = F.fmt, LS = F.LS;
const VER = 1, MAGIC = 0x47; // 'G'
const enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: true });

// ---------- bytes ----------
const b64e = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const b64d = str => { if (!/^[A-Za-z0-9_-]+$/.test(str)) throw new Error('bad characters'); str = str.replace(/-/g, '+').replace(/_/g, '/'); while (str.length % 4) str += '='; const s = atob(str), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
function fnv(u8, n) { let h = 0x811c9dc5; for (let i = 0; i < n; i++) { h ^= u8[i]; h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; }
class Wr { constructor() { this.a = []; } byte(b) { this.a.push(b & 255); } u(v) { v = Math.max(0, Math.floor(v)); while (v >= 128) { this.a.push((v % 128) | 128); v = Math.floor(v / 128); } this.a.push(v); } z(v) { v = Math.round(v); this.u(v >= 0 ? v * 2 : -v * 2 - 1); } bytes(u8) { for (const b of u8) this.a.push(b); } out() { return Uint8Array.from(this.a); } }
class Rd { constructor(u8) { this.b = u8; this.i = 0; } byte() { if (this.i >= this.b.length) throw new Error('short'); return this.b[this.i++]; } u() { let v = 0, m = 1; for (let k = 0; k < 6; k++) { const b = this.byte(); v += (b & 127) * m; if (!(b & 128)) return v; m *= 128; } throw new Error('varint'); } z() { const v = this.u(); return v % 2 ? -(v + 1) / 2 : v / 2; } bytes(n) { if (this.i + n > this.b.length) throw new Error('short'); const o = this.b.subarray(this.i, this.i + n); this.i += n; return o; } }
async function pipe(u8, T, max) { const s = new Blob([u8]).stream().pipeThrough(T), rd = s.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > max) { try { rd.cancel(); } catch (e) {} throw new Error('too big'); } parts.push(value); }
  const o = new Uint8Array(n); let k = 0; parts.forEach(p => { o.set(p, k); k += p.length; }); return o; }
const deflate = u8 => window.CompressionStream ? pipe(u8, new CompressionStream('deflate-raw'), 1 << 20).catch(() => null) : Promise.resolve(null);
const inflate = u8 => { if (!window.DecompressionStream) throw new Error('This browser is too old to open compressed codes. Update it, or ask for a new code.'); return pipe(u8, new DecompressionStream('deflate-raw'), 300000); };

// ---------- trace codec: x, y in 0.1 m, heading in 0.01 rad; second-order deltas, zig-zag varints ----------
function packTrace(w, d) { const n = Math.floor(d.length / 3); w.u(n); let px = 0, py = 0, ph = 0, dx0 = 0, dy0 = 0, dh0 = 0;
  for (let i = 0; i < n; i++) { const x = Math.round(d[i * 3] * 10), y = Math.round(d[i * 3 + 1] * 10), h = Math.round(d[i * 3 + 2] * 100);
    if (i === 0) { w.z(x); w.z(y); w.z(h); } else { const dx = x - px, dy = y - py; let dh = h - ph; w.z(dx - dx0); w.z(dy - dy0); w.z(dh - dh0); dx0 = dx; dy0 = dy; dh0 = dh; }
    px = x; py = y; ph = h; } }
function unpackTrace(r) { const n = r.u(); if (n < 20 || n > 9000) throw new Error('trace length'); const d = new Array(n * 3); let x = 0, y = 0, h = 0, dx = 0, dy = 0, dh = 0;
  for (let i = 0; i < n; i++) { if (i === 0) { x = r.z(); y = r.z(); h = r.z(); } else { dx += r.z(); dy += r.z(); dh += r.z(); x += dx; y += dy; h += dh; }
    d[i * 3] = x / 10; d[i * 3 + 1] = y / 10; d[i * 3 + 2] = h / 100; }
  return d; }

async function encode(ch) {
  const head = { tr: ch.tr, tm: ch.tm, di: ch.di | 0, n: String(ch.n || '').slice(0, 16), c: ch.code, num: ch.num || 0, hel: ch.hel || '', nat: ch.nat || '', ms: Math.round(ch.ms), me: ch.isMe ? 1 : 0, w: ch.w === 'wide' ? 1 : 0, day: Math.floor(Date.now() / 864e5) };
  const body = new Wr(); const hb = enc.encode(JSON.stringify(head)); body.u(hb.length); body.bytes(hb); packTrace(body, ch.d);
  const raw = body.out(), z = await deflate(raw), use = z && z.length < raw.length ? z : raw;
  const o = new Uint8Array(3 + use.length + 4); o[0] = MAGIC; o[1] = VER; o[2] = use === raw ? 0 : 1; o.set(use, 3); const h = fnv(o, 3 + use.length); new DataView(o.buffer).setUint32(3 + use.length, h); return b64e(o); }

const fail = m => { const e = new Error(m); e.user = true; throw e; };
async function decode(str) {
  str = String(str || '').trim(); const m = str.match(/(?:#g=|F1G-)?([A-Za-z0-9_-]{24,60000})\s*$/); if (!m) fail('That is not a challenge code.');
  let u; try { u = b64d(m[1]); } catch (e) { fail('That code is damaged (it has characters a code never has).'); }
  if (u.length < 12 || u.length > 45000) fail('That code is the wrong length.');
  const n = u.length - 4; if (fnv(u, n) !== new DataView(u.buffer, u.byteOffset).getUint32(n)) fail('That code is incomplete or was changed (checksum does not match). Ask for it again, and copy all of it.');
  if (u[0] !== MAGIC) fail('That is not a ghost challenge code.'); if (u[1] !== VER) fail('That code comes from a newer version of the game. Close and reopen the app to update.');
  let body = u.subarray(3, n); try { if (u[2] === 1) body = await inflate(body); else if (u[2] !== 0) fail('Unknown code format.'); } catch (e) { if (e.user) throw e; fail(e.message && /old/.test(e.message) ? e.message : 'That code could not be unpacked.'); }
  const r = new Rd(body); let head, d;
  try { const hl = r.u(); if (hl > 600) throw 0; head = JSON.parse(dec.decode(r.bytes(hl))); d = unpackTrace(r); } catch (e) { fail('That code is damaged.'); }
  return validate(head, d); }

function validate(h, d) {
  if (!h || typeof h !== 'object') fail('That code is damaged.');
  const def = typeof h.tr === 'string' && F.trackById(h.tr); if (!def || def.cat === 'mine') fail('That track is not in this game (challenges work on the 34 real tracks).');
  const tm = F.TEAMS.find(t => t.id === h.tm); if (!tm) fail('Unknown car in that code.');
  const ms = +h.ms; if (!isFinite(ms) || ms < 20000 || ms > 900000) fail('The lap time in that code is not possible.');
  const n = d.length / 3; if (n < ms / 100 * 0.85 - 5 || n > ms / 100 * 1.08 + 5) fail('The lap in that code does not match its lap time.');
  for (let i = 0; i < d.length; i++) if (!isFinite(d[i])) fail('That code is damaged.');
  const T = F.buildTrack(def), N = T.N; let on = 0, tot = 0, jumps = 0;
  for (let i = 0; i < n; i += 5) { const x = d[i * 3], y = d[i * 3 + 1]; let bd = 1e18; for (let k = 0; k < N; k += 2) { const dx = T.X[k] - x, dy = T.Y[k] - y, q = dx * dx + dy * dy; if (q < bd) bd = q; } tot++; if (bd < 70 * 70) on++; }
  for (let i = 1; i < n; i++) { const dx = d[i * 3] - d[i * 3 - 3], dy = d[i * 3 + 1] - d[i * 3 - 2]; if (dx * dx + dy * dy > 13 * 13) jumps++; }
  if (on < tot * 0.9 || jumps > n * 0.01 + 2) fail('The lap in that code is not on ' + (def.name || 'that track') + '.');
  const clean = (s, k) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, '').slice(0, k);
  const code = /^[A-Z0-9]{2,3}$/.test(String(h.c || '')) ? h.c : (tm.codes || ['DRV'])[0];
  return { tr: def.id, def, tm: tm.id, team: tm, di: h.di === 1 ? 1 : 0, n: clean(h.n, 16).trim() || code, code, num: Math.min(99, Math.max(0, h.num | 0)) || null, hel: /^#[0-9a-f]{6}$/i.test(h.hel || '') ? h.hel : '#ffd400', nat: /^[a-z]{2}(-[a-z]+)?$/i.test(h.nat || '') ? h.nat : '', ms, isMe: !!h.me, w: h.w ? 'wide' : 'real', d }; }

// ---------- his own personal-best laps (read only) ----------
function myGhosts() { const B = LS.get('best16', {}) || {}, out = [];
  Object.keys(B).forEach(k => { const [tr, tmid] = k.split('|'), def = F.trackById(tr), tm = F.TEAMS.find(t => t.id === tmid); if (!def || def.cat === 'mine' || !tm) return; const g = LS.get('ghost16_' + k, null); if (!g || !Array.isArray(g.d) || g.d.length < 60) return; out.push({ key: k, def, tm, ms: g.t || B[k], d: g.d }); });
  return out.sort((a, b) => String(a.def.name).localeCompare(String(b.def.name))); }
function whoAmI(tm) { const S = F.state, me = S.me && S.me.on && S.me.name ? S.me : null, di = S.team === tm.id ? S.driver | 0 : 0;
  if (me) return { n: me.name, code: me.code || me.name.slice(0, 3).toUpperCase(), num: +me.num || null, hel: me.helmet, nat: me.nat || '', isMe: true, di };
  return { n: tm.drivers[di], code: tm.codes[di], num: null, hel: '', nat: '', isMe: false, di }; }
function linkFor(code) { return location.origin + location.pathname.replace(/index\.html$/, '') + '#g=' + code; }

// ---------- share sheet (also used by the live room) ----------
const Share = window.F1Share = {
  open(o) { // o: { title, text, url, code, note }
    const el = $('#shareOv'); const msg = o.text + (o.url ? '\n' + o.url : '');
    el.innerHTML = `<div class="shbox"><h3>${esc(o.title)}</h3>${o.note ? `<p class="shnote">${o.note}</p>` : ''}
      <div class="shbtns"><a class="btn primary" id="shWa" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">WhatsApp</a>${navigator.share ? '<button class="btn" id="shNative">Share…</button>' : ''}<button class="btn" id="shCopy">${o.url ? 'Copy link' : 'Copy code'}</button>${o.url && o.code ? '<button class="btn" id="shCopyC">Copy code</button>' : ''}<button class="btn" id="shClose">Close</button></div>
      <textarea id="shTxt" readonly rows="2">${esc(o.code || o.url || '')}</textarea><small id="shMsg"></small></div>`;
    el.classList.add('on');
    const say = t => { $('#shMsg').textContent = t; };
    const copy = t => { (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => say('Copied ✓'), () => { const ta = $('#shTxt'); ta.value = t; ta.select(); try { document.execCommand('copy'); say('Copied ✓'); } catch (e) { say('Select the text above and copy it'); } }); };
    if ($('#shNative')) $('#shNative').onclick = () => navigator.share({ title: o.title, text: o.text, url: o.url || undefined }).catch(() => {});
    $('#shCopy').onclick = () => copy(o.url ? msg : o.code); if ($('#shCopyC')) $('#shCopyC').onclick = () => copy(o.code);
    $('#shClose').onclick = () => el.classList.remove('on');
  },
  close() { $('#shareOv').classList.remove('on'); } };

async function sendChallenge(ch, back) {
  let code; try { code = await encode(ch); } catch (e) { alert('Could not make the code: ' + e.message); return; }
  const url = linkFor(code), def = F.trackById(ch.tr), tm = F.teamById(ch.tm);
  Share.open({ title: back ? '⚔️ SEND IT BACK' : '⚔️ CHALLENGE A FRIEND', text: `⚔️ ${ch.n} challenges you on F1 Drive: ${def.name || ''}, ${fmt(ch.ms)} in the ${tm.name}. Beat my ghost:`, url, code: 'F1G-' + code,
    note: `${esc(def.name || '')} · ${esc(tm.name)} · <b>${fmt(ch.ms)}</b>. The link opens the game with your ghost on track. (${code.length + 4} characters.)` });
  return code; }

// ---------- accept / race / result ----------
let saved = null, cur = null, best = null;
const C = window.Chal = {
  encode, decode, myGhosts, sendChallenge, linkFor,
  async openCode(str) { let ch; try { ch = await decode(str); } catch (e) { this.cardError(e.user ? e.message : 'That code could not be read.'); return false; } this.card(ch); return true; },
  cardError(m) { const el = $('#chCard'); el.innerHTML = `<div class="chbox"><h3>⚔️ GHOST CHALLENGE</h3><p class="cherr">${esc(m)}</p><p class="chsmall">Nothing was changed in your game.</p><div class="chbtns"><button class="btn" id="chNo">OK</button></div></div>`; el.classList.add('on'); $('#chNo').onclick = () => el.classList.remove('on'); },
  card(ch) { const el = $('#chCard'), S = F.state, mine = F.teamById(S.team), me = S.me && S.me.on && S.me.name ? S.me.name : '';
    el.innerHTML = `<div class="chbox"><h3>⚔️ ${esc(ch.n.toUpperCase())} CHALLENGES YOU</h3>
      <div class="chline">${F.trackFlagHTML(ch.def)} <b>${esc(ch.def.name || '')}</b> · <i class="chdot" style="background:${ch.team.c1}"></i>${esc(ch.team.name)}${ch.num ? ' #' + ch.num : ''} · <b class="chms">${fmt(ch.ms)}</b>${ch.w === 'wide' ? ' · extra-wide track' : ''}</div>
      <p class="chsmall">Beat his lap. His ghost drives with you (see-through, his livery and name). One flying lap counts; keep going as many laps as you like.</p>
      <div class="chcar"><label><input type="radio" name="chCar" value="same" checked> Same car (${esc(ch.team.name)})</label><label><input type="radio" name="chCar" value="mine"> My car (${esc(mine.name)})</label></div>
      <label class="chname">Your name <input id="chMe" maxlength="16" value="${esc(me)}" placeholder="Your name"></label>
      <div class="chbtns"><button class="btn primary" id="chGo">ACCEPT ›</button><button class="btn" id="chNo">NOT NOW</button></div></div>`;
    el.classList.add('on'); $('#chNo').onclick = () => el.classList.remove('on');
    $('#chGo').onclick = () => { const same = (el.querySelector('input[name=chCar]:checked') || {}).value !== 'mine'; ch.myName = ($('#chMe').value || '').trim().slice(0, 16); el.classList.remove('on'); this.start(ch, same); }; },
  start(ch, same) { // temporary session settings only; restored when the session ends (nothing is written)
    const S = F.state; if (F.Game.running) F.Game.stop();
    saved = { team: S.team, driver: S.driver, mode: S.mode, ghost: S.ghost, width: S.width, weather: S.weather, track: S.track };
    if (same) { S.team = ch.tm; S.driver = ch.di; }
    S.mode = 'tt'; S.ghost = false; S.width = ch.w; S.weather = 'dry'; S.track = ch.tr; cur = ch; best = null;
    F.Game.start(ch.def, { challenge: ch }); },
  end() { const S = F.state; if (saved) { Object.assign(S, saved); saved = null; } cur = null; const r = $('#chRes'); if (r) r.classList.remove('on'); },
  lap(G, ms, invalid, rec) {
    if (!cur) return; const ch = cur; if (!invalid && rec.length > 60 && (!best || ms < best.ms)) best = { ms, d: rec, tm: G.team.id };
    const me = ch.myName || (whoAmI(G.team).n), diff = (ms - ch.ms) / 1000, won = !invalid && diff < 0;
    const el = $('#chRes'); G.paused = true;
    el.innerHTML = `<div class="chbox"><h3>${invalid ? 'LAP DELETED · TRACK LIMITS' : won ? '🏆 YOU BEAT ' + esc(ch.n.toUpperCase()) + '!' : esc(ch.n.toUpperCase()) + ' IS STILL FASTER'}</h3>
      <table class="chtab"><tr class="${won ? '' : 'w'}"><td><i class="chdot" style="background:${ch.team.c1}"></i>${esc(ch.n)}</td><td>${fmt(ch.ms)}</td></tr><tr class="${won ? 'w' : ''}"><td><i class="chdot" style="background:${G.team.c1}"></i>${esc(me || 'You')}</td><td>${fmt(ms)}${invalid ? ' <small>deleted</small>' : ''}</td></tr></table>
      <p class="chdiff">${invalid ? 'Stay inside the white lines for the lap to count.' : (diff < 0 ? '−' : '+') + Math.abs(diff).toFixed(3) + ' s'}${best && !invalid && best.ms !== ms ? ` · your best: ${fmt(best.ms)}` : ''}</p>
      <div class="chbtns"><button class="btn primary" id="chAgain">GO AGAIN</button>${best ? `<button class="btn gold" id="chBack">⚔️ SEND BACK ${fmt(best.ms)}</button>` : ''}<button class="btn" id="chQuit">QUIT</button></div></div>`;
    el.classList.add('on');
    $('#chAgain').onclick = () => { el.classList.remove('on'); G.paused = false; G.last = performance.now(); };
    $('#chQuit').onclick = () => { el.classList.remove('on'); G.stop(); F.show('home'); };
    if ($('#chBack')) $('#chBack').onclick = () => { const tm = F.teamById(best.tm), w = whoAmI(tm); sendChallenge(Object.assign({}, w, { n: me || w.n, tr: ch.tr, tm: tm.id, ms: best.ms, d: best.d, w: ch.w }), true); };
  },
  // friends screen: his personal-best laps, each one a challenge; and a box to paste a code
  html() { const L = myGhosts();
    return `<div class="frsec"><div class="frpaste"><input id="frCode" placeholder="Got a code? Paste it here (F1G-…)" autocomplete="off" spellcheck="false"><button class="btn primary" id="frOpen">OPEN</button></div>
      <p class="frhint">Send a friend one of your personal-best laps. He races your ghost on the same track; when he finishes he can send his lap back.</p>
      ${L.length ? '<table class="axt frg"><thead><tr><th>TRACK</th><th>CAR</th><th>BEST LAP</th><th></th></tr></thead><tbody>' + L.map((g, i) => `<tr><td>${F.trackFlagHTML(g.def)} ${esc(g.def.name || '')}</td><td><i class="chdot" style="background:${g.tm.c1}"></i>${esc(g.tm.name)}</td><td><b>${fmt(g.ms)}</b></td><td><button class="btn small gold" data-gi="${i}">⚔️ CHALLENGE</button></td></tr>`).join('') + '</tbody></table>'
        : '<div class="axempty">No personal-best laps yet. Drive a Time Trial (or any race): each track + car keeps your best lap as a ghost, and it shows up here.</div>'}</div>`; },
  bind(root) { const L = myGhosts();
    root.querySelectorAll('[data-gi]').forEach(b => b.onclick = () => { const g = L[+b.dataset.gi], w = whoAmI(g.tm); sendChallenge(Object.assign({}, w, { tr: g.def.id, tm: g.tm.id, ms: g.ms, d: g.d, w: F.state.width })); });
    const go = () => this.openCode($('#frCode').value); $('#frOpen').onclick = go; $('#frCode').onkeydown = e => { if (e.key === 'Enter') go(); }; },
  // TT pause menu: challenge with the PB on this track + car
  pauseBtn(G) { if (!G || G.session !== 'tt' || G.chal || G.mp) return ''; const g = myGhosts().find(x => x.key === G.gkey); return g ? `<button class="btn gold" id="pChal">⚔️ CHALLENGE A FRIEND · ${fmt(g.ms)}</button>` : ''; },
  bindPause(G) { const b = $('#pChal'); if (!b) return; b.onclick = () => { const g = myGhosts().find(x => x.key === G.gkey); if (!g) return; const w = whoAmI(g.tm); sendChallenge(Object.assign({}, w, { tr: g.def.id, tm: g.tm.id, ms: g.ms, d: g.d, w: F.state.width })); }; },
  fromHash() { const h = location.hash || ''; const m = h.match(/^#g=([A-Za-z0-9_-]+)/); if (!m) return false; try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} setTimeout(() => this.openCode(m[1]), 400); return true; }
};
C.fromHash(); window.addEventListener('hashchange', () => C.fromHash());
})();

// ---------- the PLAY WITH A FRIEND screen ----------
(() => { const F = window.F1D, $ = s => document.querySelector(s); let tab = 'ghost';
  function render() { const b = $('#frBody'); if (!b) return; document.querySelectorAll('#frTabs button').forEach(x => x.classList.toggle('on', x.dataset.t === tab));
    if (tab === 'ghost') { b.innerHTML = window.Chal.html(); window.Chal.bind(b); }
    else if (window.MP && window.MP.html) { b.innerHTML = window.MP.html(); window.MP.bind(b); }
    else b.innerHTML = '<div class="axempty">Live races are coming in the next update.</div>'; }
  window.F1Friends = { open(t) { if (t) tab = t; F.show('friends'); render(); }, render, get tab() { return tab; } };
  const fb = $('#frBtn'); if (fb) fb.addEventListener('click', () => window.F1Friends.open());
  document.querySelectorAll('#frTabs button').forEach(x => x.addEventListener('click', () => { tab = x.dataset.t; render(); }));
})();
