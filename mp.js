// F1 Drive — s23b: live rooms; s26: up to four phones in one room (the host + 3 friends). Race (all humans + AI on one grid),
// Friends only (no AI), Sprint or a Championship played together.
// The host's phone is the referee: it runs the AI, the race state (order, flags, safety car, pit stops, penalties, failures)
// and the final classification. Each player drives his own car on his own phone (no input lag) and streams it 20 times a
// second to the host; the host streams every car (the other friends' too) to every friend 15 times a second (star topology:
// one link per friend). Other cars are drawn ~0.1 s in the past and interpolated, so they move smoothly. Packets are binary:
// ~440 bytes host → each guest, ~60 bytes guest → host.
// A friend who leaves mid-race: the AI drives his car home (at once if he quits, after 12 s of silence if his phone drops).
// Nobody can join once the lights sequence has started; the room opens again back in the lobby.
(() => {
'use strict';
const F = window.F1D, $ = s => document.querySelector(s), esc = F.esc, fmt = F.fmt, LS = F.LS;
const PTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1], VER = 2, MAXG = 3, GRID_N = 22;
const SNAP_MS = 66, SELF_MS = 50, RS_MS = 500, PING_MS = 1000;
const TY = ['S', 'M', 'H', 'I', 'W'], PITS = [null, 'in', 'stop', 'out'];
let link = null, room = null, conn = { text: '', kind: '' }, race = null, savedState = null, lobbyOpen = false, note = '';
const now = () => performance.now();
const realTracks = () => F.TRACKS.filter(d => d && d.id && d.cat !== 'mine');
const cal26 = () => realTracks().filter(d => d.cat === 'current');
const myPid = () => { let v = LS.get('mpid', ''); if (!/^[a-z0-9]{6,12}$/.test(v || '')) { v = window.F1Net.rid(8); LS.set('mpid', v); } return v; };
const myId = () => room && room.role === 'host' ? 'host' : link ? link.me : 'me';

// ---------- who am I ----------
function seat() { const S = F.state; return room && room.seat ? room.seat : { team: S.team, di: S.driver | 0 }; }
function profile() { const S = F.state, me = S.me && S.me.on && S.me.name ? S.me : null, st = seat(), tm = F.teamById(st.team);
  return { v: VER, pid: myPid(), name: me ? me.name : tm.drivers[st.di], code: me ? (me.code || me.name.slice(0, 3).toUpperCase()) : tm.codes[st.di], num: me ? (+me.num || null) : null, helmet: me ? me.helmet : null, nat: me ? (me.nat || '') : '', me: !!me, team: tm.id, di: st.di, tyre: (room && room.tyre) || S.startTyre || 'M', ready: !!(room && room.ready) }; }
const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').slice(0, n);
function cleanProfile(p) { if (!p || typeof p !== 'object') return null; const tm = F.TEAMS.find(t => t.id === p.team) || F.TEAMS[0];
  return { name: clean(p.name, 16) || 'Friend', code: /^[A-Z0-9]{2,3}$/.test(p.code || '') ? p.code : 'FRD', num: Math.min(99, Math.max(0, p.num | 0)) || null, helmet: /^#[0-9a-f]{6}$/i.test(p.helmet || '') ? p.helmet : null, nat: /^[a-z]{2}(-[a-z]+)?$/i.test(p.nat || '') ? p.nat : '', me: !!p.me, team: tm.id, di: p.di === 1 ? 1 : 0, tyre: TY.includes(p.tyre) && p.tyre !== 'I' && p.tyre !== 'W' ? p.tyre : 'M', ready: !!p.ready, v: p.v | 0, pid: /^[a-z0-9]{6,12}$/.test(p.pid || '') ? p.pid : '' }; }
/* s26: everyone in the room, host first */
function players() { if (!room) return []; const L = []; if (room.host) L.push(Object.assign({ id: 'host' }, room.host)); (room.guests || []).forEach(g => L.push(g)); return L; }
const seatName = (team, di) => { const tm = F.teamById(team); return tm.name + ' · ' + tm.drivers[di]; };
const realNum = (team, di) => { const tm = F.teamById(team), n = F.STW_NUM && F.STW_NUM[tm.codes[di]]; return n != null ? n : null; };
const numOf = p => p.num || realNum(p.team, p.di);
function allSeats() { const L = []; F.TEAMS.slice(0, 11).forEach(t => [0, 1].forEach(di => L.push({ team: t.id, di }))); return L; }

// ---------- the room ----------
function pub() { if (!room) return null; return { v: VER, max: MAXG + 1, code: room.code, mode: room.mode, track: room.track, laps: room.laps, ai: room.ai, weather: room.weather, sc: room.sc, grid: room.grid, crashes: room.crashes, tod: room.tod || 'auto', rounds: room.rounds, champ: room.champ, host: room.host, guests: room.guests || [], guest: (room.guests || [])[0] || null, phase: room.phase }; }
function bcast() { if (room && room.role === 'host') { if (room.champ) room.champ.vs = (room.guests || []).map(g => g.name).join(', ') || room.champ.vs; if (link) { link.locked = room.phase === 'lobby' ? null : 'That race has already started. You can join when it is back in the room.'; link.send({ t: 'room', room: pub() }); } } render(); }
function setStatus(text, kind) { conn = { text, kind }; render(); }
function linkFor(code) { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'join.html?room=' + code; } /* s25f: invites go through join.html, an uncached page that clears old offline copies and opens the newest build in the room (was '#room=' + code) */
function waitText() { const n = (room && room.guests || []).length; return n ? n + ' friend' + (n > 1 ? 's' : '') + ' in · ' + (n >= MAXG ? 'room full' : 'room for ' + (MAXG - n) + ' more') : 'Room open. Send the link; waiting for friends…'; }
function openLink(role, code) {
  if (link) link.close();
  link = new window.F1Net.Link(role, code, {
    onStatus: (t, k) => { if (k === 'taken' && role === 'host') { setStatus('Room open (backup broker). ' + waitText(), 'wait'); return; } if (role === 'host' && k === 'conn' && room && room.guests && room.guests.length) { setStatus('Another friend is connecting… ' + waitText(), 'conn'); return; } setStatus(t, k); },
    onSig: (w, st) => { if (!link.connected && st === 'open') setStatus(role === 'host' ? waitText() : 'Looking for room ' + code.toUpperCase() + '…', 'wait'); },
    onOpen: (mode, was, id) => { if (role === 'host') setStatus((mode === 'p2p' ? 'Connected · direct links' : 'Connected · a friend is on the relay (a bit more lag)') + ' · ' + waitText(), mode); else setStatus(mode === 'p2p' ? 'Connected · direct link' : 'Connected · relay (no direct path between the phones; a bit more lag)', mode); hello(id); },
    onMsg: (o, id) => onMsg(o, id), onBin: (u, id) => onBin(u, id) }, { max: role === 'host' ? MAXG : 1 });
}
function hello(id) { if (!room) return; if (room.role === 'guest') link.send({ t: 'hi', p: profile(), v: VER }); else bcast(); }
/* lobby heartbeat: guests ping the host every 2 s; the host lets go of a friend it hasn't heard from in 12 s */
setInterval(() => { if (!room || !link || race) return;
  if (room.role === 'guest') { if (link.connected) link.send({ t: 'png', a: now() }); return; }
  const before = (room.guests || []).length; room.guests = (room.guests || []).filter(g => { const p = link.peers.get(g.id); return p && p.mode !== 'closed' && Date.now() - (p.lastIn || p.t0) < 12000; });
  if (room.guests.length !== before) { setStatus('A friend dropped out of the room. ' + waitText(), 'gone'); bcast(); } }, 2000);
const MP = window.MP = {
  get room() { return room; }, get link() { return link; }, get race() { return race; }, players,
  create(opts) { opts = opts || {}; const S = F.state; this.leave(true);
    const code = (opts.code || window.F1Net.code()).toUpperCase();
    room = { role: 'host', code, mode: opts.mode || 'race', track: opts.track || (realTracks().find(d => d.id === S.track) ? S.track : 'at-1969'), laps: opts.laps || Math.min(5, Math.max(2, S.laps || 3)), ai: S.diff || 'medium', weather: 'dry', sc: S.safetyCar !== false, grid: 'pace', crashes: !!S.crashes, rounds: opts.rounds || 5, champ: opts.champ || null, host: null, guests: [], phase: 'lobby', ready: true };
    if (room.champ) { room.mode = 'champ'; room.track = room.champ.rounds[Math.min(room.champ.results.length, room.champ.rounds.length - 1)]; room.laps = room.champ.laps || room.laps; }
    room.host = profile(); openLink('host', code); setStatus('Opening the room…', 'wait'); render(); },
  join(code) { code = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length < 4 || code.length > 8) { alert('Room codes are 5 letters/numbers.'); return; }
    this.leave(true); room = { role: 'guest', code, phase: 'lobby', ready: false, host: null, guests: [] }; openLink('guest', code); setStatus('Looking for room ' + code + '…', 'wait'); render(); },
  leave(quiet) { if (race && F.Game.running) { try { F.Game.stop(); } catch (e) {} } endRace(); if (link) { link.close(); link = null; } room = null; note = ''; conn = { text: '', kind: '' }; if (!quiet) render(); },
  setReady(on) { if (!room || room.role !== 'guest') return; room.ready = on; if (link && link.connected) link.send({ t: 'hi', p: profile() }); render(); },
  setSeat(team, di) { if (!room) return; room.seat = { team, di }; if (room.role === 'host') { room.host = profile(); fixGuests(); bcast(); } else { if (link && link.connected) link.send({ t: 'hi', p: profile() }); render(); } },
  setTyre(t) { if (!room) return; room.tyre = t; if (room.role === 'host') { room.host = profile(); bcast(); } else if (link && link.connected) link.send({ t: 'hi', p: profile() }); },
  set(k, v) { if (!room || room.role !== 'host' || room.phase !== 'lobby') return; if (room.champ && (k === 'mode' || k === 'track' || k === 'rounds' || k === 'laps') && room.champ.results.length) return; room[k] = v; bcast(); },
  /* s26: the host moves a friend to another free seat */
  assign(id, team, di) { if (!room || room.role !== 'host' || room.phase !== 'lobby') return; const g = (room.guests || []).find(x => x.id === id); if (!g) return; if (players().some(p => p.id !== id && p.team === team && p.di === di)) return;
    g.team = team; g.di = di; if (link) link.send({ t: 'seat', team, di, why: room.host.name + ' put you in the ' + seatName(team, di) + ' seat.' }, id); fixGuests(); bcast(); },
  canStart() { const G = room && room.guests || []; return !!(room && room.role === 'host' && room.phase === 'lobby' && link && link.connected && G.length && G.every(g => g.ready && link.modeOf(g.id) && (link.modeOf(g.id) === 'p2p' || link.modeOf(g.id) === 'relay'))); },
  start() { if (!this.canStart()) return; startRace(); },
  html() { return lobbyHTML(); }, bind(root) { bindLobby(root); },
  fromHash() { /* s25f: the code also comes from the bootstrap's saved copy (index.html F1BOOT), since a reload can drop the hash; and the join waits while the bootstrap may still reload onto a newer build */
    const m = (location.hash || '').match(/^#room=([A-Za-z0-9]{4,8})/), B = window.F1BOOT, code = m ? m[1] : (B && B.pendingRoom ? B.pendingRoom() : null); if (!code) return false;
    if (m) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    const t0 = Date.now(), go = () => { if (B && (B.pending || B.reloading) && Date.now() - t0 < 4000) { setTimeout(go, 150); return; } if (B && B.reloading) return; if (B && B.clearRoom) B.clearRoom(); if (window.F1Friends) window.F1Friends.open('live'); MP.join(code); };
    setTimeout(go, 500); return true; }
};
/* s26: no two humans in one seat, no two humans with one number (the host keeps his; a friend is moved / falls back to his seat's number) */
function freeSeat(taken, team) { const S = allSeats(), k = S.findIndex(s => s.team === team); for (let j = 0; j < S.length; j++) { const s = S[(Math.max(0, k) + j) % S.length]; if (!taken.some(t => t.team === s.team && t.di === s.di)) return s; } return null; }
function fixOne(p, others) {
  let why = '';
  if (others.some(o => o.team === p.team && o.di === p.di)) { const s = freeSeat(others, p.team); if (s) { const who = others.find(o => o.team === p.team && o.di === p.di); why = (who ? who.name : 'Someone') + ' is in that seat, so you have the ' + seatName(s.team, s.di) + ' seat.'; p.team = s.team; p.di = s.di; } }
  if (p.num) { const nums = others.map(numOf); const clash = others.find(o => numOf(o) === p.num); if (clash) { why += (why ? ' ' : '') + '#' + p.num + ' is ' + clash.name + "'s number, so you race with your seat's #" + (realNum(p.team, p.di) || '?') + '.'; p.num = null; } }
  return why; }
function fixGuests() { if (!room || room.role !== 'host') return; const done = [Object.assign({ id: 'host' }, room.host)];
  (room.guests || []).forEach(g => { const t0 = g.team, d0 = g.di, why = fixOne(g, done); if (why && link) link.send({ t: 'seat', team: g.team, di: g.di, num: g.num, why }, g.id); done.push(g); }); }

// ---------- messages ----------
function onMsg(o, id) {
  if (!o || typeof o.t !== 'string' || !room) return;
  if (o.t === 'bye' || o.t === 'left') { peerLeft(o.t === 'left' ? 'left the race' : 'left the room', id); return; }
  if (room.role === 'host') {
    if (o.t === 'hi') { const p = cleanProfile(o.p); if (!p) return;
      if (p.v < 2) { if (!(room.oldTold || (room.oldTold = new Set())).has(id)) { room.oldTold.add(id); link.send({ t: 'seat', team: p.team, di: p.di, why: 'Your game is an older version. Close it fully, then open the invite link again to update it.' }, id); setTimeout(() => { if (link) link.dropPeer(id); }, 1500); } return; }
      const G = room.guests || (room.guests = []), k = G.findIndex(g => g.id === id);
      if (k < 0 && (room.phase !== 'lobby' || G.length >= MAXG)) { link.send({ t: 'full', why: room.phase !== 'lobby' ? 'That race has already started.' : 'The room is full (4 players).' }, id); setTimeout(() => { if (link) link.dropPeer(id); }, 1500); return; }
      p.id = id; const prev = k >= 0 ? G[k] : null;
      const others = [Object.assign({ id: 'host' }, room.host)].concat(G.filter(g => g.id !== id)), why = fixOne(p, others);
      if (why && (!prev || prev.why !== why || prev.team !== p.team || prev.di !== p.di)) link.send({ t: 'seat', team: p.team, di: p.di, num: p.num, why }, id);
      p.why = why || (prev && prev.team === p.team && prev.di === p.di && prev.num === p.num ? prev.why || '' : ''); if (k >= 0) G[k] = p; else G.push(p); bcast(); return; }
    if (o.t === 'png') { link.send({ t: 'pong', a: o.a, h: now() }, id); return; }
    const rm = race && race.remotes && race.remotes.get(id);
    if (o.t === 'loaded' && rm) { rm.loaded = true; return; }
    if (o.t === 'dnf' && rm) { rm.dnf = clean(o.why, 40) || 'retired'; return; }
    if (o.t === 'fin' && rm) { rm.fin = true; return; }
  } else {
    if (o.t === 'room') { const was = room.phase; Object.assign(room, o.room, { role: 'guest' }); if (!Array.isArray(room.guests)) room.guests = room.guest ? [Object.assign({ id: link.me }, room.guest)] : []; { const mine = room.guests.find(x => x.id === link.me); if (mine) note = mine.why || ''; } if (room.champ) saveChamp(room.champ, 'guest'); if (o.room.phase === 'lobby' && race && was !== 'lobby') backToLobby(); render(); return; }
    if (o.t === 'seat') { room.seat = { team: o.team, di: o.di === 1 ? 1 : 0 }; note = clean(o.why, 160); link.send({ t: 'hi', p: profile() }); render(); return; }
    if (o.t === 'full') { setStatus(clean(o.why, 120) || 'The room is full.', 'full'); return; }
    if (o.t === 'pong' && race) { const t = now(), rtt = t - o.a; race.rtts.push(rtt); if (race.rtts.length > 30) race.rtts.shift(); race.rtt = rtt; race.pongs = (race.pongs || 0) + 1;
      /* s26: the host's clock, NTP-style: of the last 30 pings, the ones with the quickest round trips are the honest ones (a ping answered while a phone was busy loading the track lies by half its delay); take their median.
         Before, the first answer set the clock and a strict 1.3x-best-round-trip gate could freeze a bad first guess for the whole race. */
      const S = race.offS || (race.offS = []); S.push([rtt, o.h + rtt / 2 - t]); if (S.length > 30) S.shift();
      const minR = Math.min(...S.map(s => s[0])), good = S.filter(s => s[0] <= minR + Math.max(8, minR * 0.5)).map(s => s[1]).sort((a, b) => a - b);
      race.off = good[good.length >> 1]; race.bestRtt = minR; return; }
    if (o.t === 'pong') return;
    if (o.t === 'start') { beginRace(o.cfg); return; }
    if (o.t === 'rs' && race) { race.rs = o; applyRS(F.Game, o); return; }
    if (o.t === 'tk' && race) { const el = $('#ticker'); if (el) { el.innerHTML = String(o.h || '').replace(/<(?!\/?b>)[^>]*>/g, ''); el.classList.add('on'); clearTimeout(race.tkT); race.tkT = setTimeout(() => el.classList.remove('on'), 3200); } return; }
    if (o.t === 'result' && race) { guestResult(F.Game, o); return; }
  }
}
function peerLeft(what, id) { const G = F.Game;
  if (room && room.role === 'host') { const g = (room.guests || []).find(x => x.id === id); room.guests = (room.guests || []).filter(x => x.id !== id);
    const rm = race && race.remotes && race.remotes.get(id); if (rm && G.running && !race.final) rm.goneT = rm.goneT || now() - 13000;
    if (link) link.dropPeer(id, true); bcast(); setStatus((g ? g.name : 'A friend') + ' ' + what + '. ' + waitText(), 'gone'); return; }
  const other = room && room.host; if (race && G.running && !race.final) hostLost(true);
  setStatus((other ? other.name : 'The host') + ' ' + what + '.', 'gone'); }

// ---------- binary packets ----------
function snapPacket(G) { const n = race.slots.length, sc = G.sc && G.sc.vis && G.sc.x != null ? G.sc : null; /* s25c: the real safety car wherever it is visible (pit lane too) */
  const b = new ArrayBuffer(1 + 1 + 8 + 4 + 4 + 1 + n * 19 + 1 + (sc ? 21 : 0)), d = new DataView(b); let o = 0;
  d.setUint8(o, 1); o++; d.setUint8(o, G.phase === 'grid' ? 0 : G.phase === 'lights' ? 1 : G.phase === 'go' ? 2 : 3); o++; d.setFloat64(o, now()); o += 8; d.setFloat32(o, G.time); o += 4; d.setFloat32(o, G.lightT || 0); o += 4; d.setUint8(o, n); o++;
  for (const c of race.slots) { let h = c.h % (2 * Math.PI); if (h > Math.PI) h -= 2 * Math.PI; if (h < -Math.PI) h += 2 * Math.PI;
    d.setFloat32(o, c.x); d.setFloat32(o + 4, c.y); d.setInt16(o + 8, Math.round(h * 10000)); d.setInt16(o + 10, Math.round(Math.max(-327, Math.min(327, c.speed || 0)) * 100)); d.setUint16(o + 12, c.idx | 0); d.setUint8(o + 14, Math.max(0, Math.min(255, c.lap | 0))); d.setInt16(o + 15, Math.max(-32000, Math.min(32000, Math.round(c.prog || 0))));
    d.setUint8(o + 17, (c.brake > 0 ? 1 : 0) | (c.pitS ? 2 : 0) | (c.dnf ? 4 : 0) | (c.finished ? 8 : 0) | (c.gone ? 16 : 0) | (c.garage ? 32 : 0) | (c.cleared ? 64 : 0) | (c.failing || (c.dnf && !c.retiredPit) ? 128 : 0)); d.setInt8(o + 18, Math.round(Math.max(-1, Math.min(1, c.steer || 0)) * 100)); o += 19; }
  d.setUint8(o, sc ? 1 : 0); o++; if (sc) { d.setFloat32(o, sc.x); d.setFloat32(o + 4, sc.y); d.setInt16(o + 8, Math.round(((sc.h % 6.2832) + 9.4248) % 6.2832 * 10000 - 31416)); d.setUint16(o + 10, sc.idx | 0); d.setFloat32(o + 12, sc.d); d.setFloat32(o + 16, sc.v); d.setUint8(o + 20, (sc.lt !== false ? 1 : 0) | (sc.pitS ? 2 : 0)); }
  return new Uint8Array(b); }
function readSnap(u) { const d = new DataView(u.buffer, u.byteOffset, u.byteLength); let o = 1; const s = { phase: d.getUint8(o++), ht: d.getFloat64(o), gt: d.getFloat32(o + 8), lt: d.getFloat32(o + 12) }; o += 16; const n = d.getUint8(o++); s.c = new Array(n);
  for (let k = 0; k < n; k++) { s.c[k] = { x: d.getFloat32(o), y: d.getFloat32(o + 4), h: d.getInt16(o + 8) / 10000, v: d.getInt16(o + 10) / 100, idx: d.getUint16(o + 12), lap: d.getUint8(o + 14), prog: d.getInt16(o + 15), f: d.getUint8(o + 17), st: d.getInt8(o + 18) / 100 }; o += 19; }
  if (o < u.length && d.getUint8(o++)) s.sc = { x: d.getFloat32(o), y: d.getFloat32(o + 4), h: (d.getInt16(o + 8) + 31416) / 10000 - Math.PI, idx: d.getUint16(o + 10), d: d.getFloat32(o + 12), v: d.getFloat32(o + 16), fl: o + 20 < u.length ? d.getUint8(o + 20) : 1 };
  return s; }
// s23e: a car's damage, compactly (both ways): [flags (tyre+1 | floor 8 | wing 16 | stopping 32 | sus 128), deflation, shred, brake disc °C/5, engine °C−40, suspension, its wheel]
function dmPack(c) { const D = c.dm; if (!D) return null; const p = D.pun, f = (p ? p.w + 1 : 0) | (D.floor ? 8 : 0) | (c.wingDmg ? 16 : 0) | (c.term || c.failing ? 32 : 0) | (D.sus > 0 ? 128 : 0) | (c.lock > 0 ? 64 : 0); /* s23f: 64 = a locked wheel right now */
  return [f, p ? Math.round(p.d * 255) : 0, p ? Math.round(p.sh * 255) : 0, Math.max(0, Math.min(255, Math.round(D.bT / 5))), Math.max(0, Math.min(255, Math.round(D.eT - 40))), Math.round(Math.min(1, D.sus) * 255), (D.susW | 0) | (c.flat ? 8 : 0) | ((c.lkW || 1) < 0 ? 16 : 0)]; }
function dmApply(c, a) { if (!Array.isArray(a) || a.length < 7) return; const D = c.dm || (c.dm = F.dmNew()), w = a[0] & 7;
  D.pun = w ? Object.assign(D.pun && D.pun.w === w - 1 ? D.pun : { w: w - 1, dist: 0, t0: 0, src: '' }, { d: a[1] / 255, sh: a[2] / 255 }) : null;
  D.floor = a[0] & 8 ? 1 : 0; c.wingDmg = !!(a[0] & 16); c._netStop = !!(a[0] & 32); D.bT = a[3] * 5; D.eT = a[4] + 40; D.sus = a[5] / 255; D.susW = a[6] & 3; c.lockNet = !!(a[0] & 64); c.flat = a[6] & 8 ? 1 : 0; c.lkW = a[6] & 16 ? -1 : 1; } // s23f: lock-up smoke and a flat spot, from the other phone
function selfPacket(G) { const P = G.player, b = new ArrayBuffer(64), d = new DataView(b), t = P.tyre || { c: 'M', wear: 0 };
  d.setUint8(0, 2); d.setFloat64(1, now() + (race.off || 0)); d.setFloat32(9, P.x); d.setFloat32(13, P.y); d.setFloat32(17, P.h); d.setFloat32(21, P.vx || 0); d.setFloat32(25, P.vy || 0); d.setInt16(29, Math.round(Math.max(-327, Math.min(327, P.speed || 0)) * 100)); d.setInt8(31, Math.round(Math.max(-1, Math.min(1, P.steer || 0)) * 100)); d.setUint8(32, P.brake > 0 ? 255 : 0);
  d.setUint8(33, Math.max(0, PITS.indexOf(P.pitS || null)) | (P.dnf ? 4 : 0) | (P.finished ? 8 : 0) | (P.garage ? 16 : 0) | (P.mech && P.mech.type === 'engine' ? 32 : 0) | (G.phase === 'go' ? 64 : 0));
  d.setUint8(34, Math.max(0, TY.indexOf(t.c))); d.setUint8(35, Math.min(255, Math.round((t.wear || 0) * 200))); d.setUint8(36, P.pitN | 0); d.setUint8(37, (P.used || []).reduce((m, x) => m | (1 << Math.max(0, TY.indexOf(x))), 0));
  d.setUint8(38, Math.min(255, P.scPen | 0)); d.setUint8(39, Math.min(255, P.tlN | 0)); d.setUint8(40, Math.min(255, P.tlPen | 0)); d.setUint8(41, Math.min(255, P.tlDue | 0)); d.setUint8(42, Math.min(255, P.tlServed | 0)); d.setUint8(43, Math.min(255, P.pitPen | 0)); d.setUint8(44, Math.max(0, Math.min(255, P.lap | 0))); d.setInt16(45, Math.round(P.prog || 0)); d.setUint16(47, P.idx | 0); d.setFloat32(49, G.time);
  { const a = dmPack(P); if (a) a.forEach((x, k) => d.setUint8(53 + k, x)); } // s23e
  return new Uint8Array(b); }
function readSelf(u) { const d = new DataView(u.buffer, u.byteOffset, u.byteLength); const f = d.getUint8(33), used = d.getUint8(37);
  return { ht: d.getFloat64(1), x: d.getFloat32(9), y: d.getFloat32(13), h: d.getFloat32(17), vx: d.getFloat32(21), vy: d.getFloat32(25), v: d.getInt16(29) / 100, st: d.getInt8(31) / 100, br: d.getUint8(32) / 255, pitS: PITS[f & 3], dnf: !!(f & 4), fin: !!(f & 8), garage: !!(f & 16), smoke: !!(f & 32), go: !!(f & 64),
    tyre: TY[d.getUint8(34)] || 'M', wear: d.getUint8(35) / 200, pitN: d.getUint8(36), used: TY.filter((x, i) => used & (1 << i)), scPen: d.getUint8(38), tlN: d.getUint8(39), tlPen: d.getUint8(40), tlDue: d.getUint8(41), tlServed: d.getUint8(42), pitPen: d.getUint8(43), lap: d.getUint8(44), prog: d.getInt16(45), idx: d.getUint16(47), gt: d.getFloat32(49), at: now(), dm: u.byteLength >= 60 ? [0, 1, 2, 3, 4, 5, 6].map(k => d.getUint8(53 + k)) : null }; }
function onBin(u, id) { if (!race || !u.length) return; const G = F.Game;
  if (u[0] === 1 && room.role === 'guest') { let s; try { s = readSnap(u); } catch (e) { return; } s.at = now(); race.lastIn = s.at; const B = race.buf; if (B.length && s.ht <= B[B.length - 1].ht) return; B.push(s); if (B.length > 40) B.shift(); race.snaps++;
    if (B.length > 1) { const dt = s.ht - B[B.length - 2].ht; race.jit = race.jit == null ? 0 : race.jit * 0.9 + Math.abs(dt - SNAP_MS) * 0.1; } }
  else if (u[0] === 2 && room.role === 'host') { const rm = race.remotes && race.remotes.get(id); if (!rm) return; let s; try { s = readSelf(u); } catch (e) { return; } rm.lastIn = race.lastIn = now(); const B = rm.buf; if (B.length && s.ht <= B[B.length - 1].ht) return; B.push(s); if (B.length > 40) B.shift(); rm.snaps++; race.snaps++;
    if (B.length > 1) { const dt = s.ht - B[B.length - 2].ht; rm.jit = rm.jit == null ? 0 : rm.jit * 0.9 + Math.abs(dt - SELF_MS) * 0.1; } } }

// ---------- interpolation ----------
const wrapA = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
function delayMs(rm) { const relay = link && (rm ? link.modeOf(rm.id) : link.mode) === 'relay', jit = rm ? rm.jit : race.jit; return Math.max(relay ? 220 : 90, Math.min(600, (relay ? 1.8 : 1.6) * (room.role === 'host' ? SELF_MS : SNAP_MS) + 3 * (jit || 0))); }
function bracket(B, t) { if (!B.length) return null; if (t <= B[0].ht) return [B[0], B[0], 0]; for (let k = B.length - 1; k > 0; k--) if (B[k - 1].ht <= t) { const a = B[k - 1], b = B[k]; if (t >= b.ht) return [b, b, Math.min(0.3, (t - b.ht) / 1000)]; return [a, b, (t - a.ht) / Math.max(1, b.ht - a.ht)]; } return [B[B.length - 1], B[B.length - 1], 0]; }

// ---------- a race ----------
function startRace() {
  const def = F.trackById(room.track); if (!def) return; const T = F.buildTrack(def), H = room.host, Gs = room.guests || [];
  fixGuests();
  const hum = [{ h: 'host', p: H }].concat(Gs.map(g => ({ h: g.id, p: g }))), humans = {};
  hum.forEach(x => { const p = Object.assign({}, x.p); delete p.why; delete p.ready; humans[x.h] = p; x.q = F.paceGap(F.teamById(p.team).codes[p.di], p.team, def, true); });
  const shuffle = a => { for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
  let field;
  if (room.mode === '1v1') field = shuffle(hum.slice()).map(x => ({ h: x.h }));
  else { const L = F.allDrivers().filter(d => F.TEAMS.slice(0, 11).some(t => t.id === d.team) && !hum.some(x => x.p.team === d.team && x.p.di === d.di)).slice(0, GRID_N - hum.length);
    L.forEach(d => d.q = F.paceGap(d.code, d.team, def, true) + (Math.random() - 0.5) * 0.006); L.sort((a, b) => a.q - b.q);
    field = L.map(d => ({ team: d.team, di: d.di, q: d.q }));
    const g = room.grid, hs = shuffle(hum.slice());
    if (g === 'front') field.unshift(...hs);
    else if (g === 'back') field.push(...hs);
    else if (g === 'random') hs.forEach(x => field.splice(Math.floor(Math.random() * (field.length + 1)), 0, x));
    else hs.forEach(x => { const q = x.q + (Math.random() - 0.5) * 0.004; let k = field.findIndex(d => d.q > q); if (k < 0) k = field.length; field.splice(k, 0, Object.assign(x, { q })); }); /* 'pace': where their cars' pace puts them */
    field = field.map(d => d.h ? { h: d.h } : { team: d.team, di: d.di }); }
  /* championship keys: the host is h:host; a friend keeps his key across sessions by his device id (the first friend of an old 1v1 championship is h:guest) */
  const hkeys = { host: 'h:host' };
  if (room.champ) { const ch = room.champ, hk = ch.hk || (ch.hk = {}), used = new Set(Object.values(hk)); used.add('h:host');
    Gs.forEach(g => { let key = g.pid && hk[g.pid]; if (!key || used.has(key)) { if (!used.has('h:guest')) key = 'h:guest'; else { let n = 2; while (used.has('h:g' + n)) n++; key = 'h:g' + n; } if (g.pid) hk[g.pid] = key; } used.add(key); hkeys[g.id] = key; }); }
  else Gs.forEach((g, k) => { hkeys[g.id] = k ? 'h:g' + (k + 1) : 'h:guest'; });
  const cfg = { v: VER, mode: room.mode, track: room.track, laps: room.laps, ai: room.ai, weather: room.weather, sc: room.sc, crashes: room.crashes, tod: room.tod || F.state.tod || 'auto', sprint: room.mode === 'sprint', field, humans, hkeys, host: H, guest: Gs[0] || null, round: room.champ ? room.champ.results.length + 1 : null, of: room.champ ? room.champ.rounds.length : null, champId: room.champ ? room.champ.id : null, seed: Math.random() };
  room.phase = 'racing'; link.locked = 'That race has already started.'; link.send({ t: 'start', cfg }); bcast(); beginRace(cfg); }
function beginRace(cfg) {
  const def = F.trackById(cfg.track); if (!def || !Array.isArray(cfg.field)) return; const S = F.state, role = room.role, mid = role === 'host' ? 'host' : link.me;
  if (!cfg.humans) { cfg.humans = { host: cfg.host }; cfg.humans[mid] = cfg.guest; cfg.field = cfg.field.map(e => e.h === 'guest' ? { h: mid } : e); cfg.hkeys = { host: 'h:host' }; cfg.hkeys[mid] = 'h:guest'; } /* a v1 host (one friend) */
  const me = cfg.humans[mid]; if (!me) { setStatus('The race started without you.', 'gone'); return; }
  const others = Object.keys(cfg.humans).filter(k => k !== mid).map(k => Object.assign({ id: k }, cfg.humans[k])), other = role === 'host' ? others[0] : Object.assign({ id: 'host' }, cfg.humans.host);
  if (!savedState) savedState = { mode: S.mode, laps: S.laps, diff: S.diff, weather: S.weather, safetyCar: S.safetyCar, team: S.team, driver: S.driver, crashes: S.crashes, startTyre: S.startTyre, gridPos: S.gridPos, track: S.track, me: S.me };
  Object.assign(S, { mode: 'race', laps: cfg.laps, diff: cfg.ai, weather: cfg.weather, safetyCar: cfg.sc, crashes: !!cfg.crashes, team: me.team, driver: me.di, track: cfg.track });
  if (S.me && S.me.on && S.me.name) S.me = Object.assign({}, S.me, { num: me.num ? String(me.num) : '' }); /* s26: the number the host cleared for him (no two humans share one) */
  if (F.DIFF && F.DIFF[cfg.ai] != null) { try { S.ai = F.DIFF[cfg.ai]; } catch (e) {} }
  const grid = cfg.field.map(e => e.h ? (e.h === mid ? { player: true } : { team: (cfg.humans[e.h] || {}).team, di: (cfg.humans[e.h] || {}).di, other: true }) : { team: e.team, di: e.di });
  race = { arch: (G, rows) => archInfo(G, rows), role, mid, cfg, me, other, others, slots: [], buf: [], rtts: [], off: role === 'host' ? 0 : null, snaps: 0, sent: 0, lastIn: now(), t0: now(), nextSnap: 0, nextRS: 0, nextPing: 0, nextSelf: 0, stats: { maxGap: 0, desync: [], posMismatch: 0, posChecks: 0 }, myDnf: false, final: false, remotes: new Map(), humanCars: [] };
  room.phase = 'racing'; F.Game.start(def, { mp: race, grid, noGridPick: true, startTyre: me.tyre || 'M', tod: cfg.tod || 'auto', sprint: !!cfg.sprint, sessKey: cfg.sprint ? 'spr' : 'race' }); /* s24c: the host's Day / Night */
}
function endRace() { const S = F.state; if (savedState) { Object.assign(S, savedState); savedState = null; } race = null; }
function backToLobby() { const G = F.Game; if (G.running) { G.mpFinal = true; try { G.stop(); } catch (e) {} } endRace(); if (room) room.phase = 'lobby'; if (window.F1Friends) window.F1Friends.open('live'); }
const namesOf = L => L.map(o => o.name || 'Friend');
const nameList = L => { const n = namesOf(L); return n.length < 2 ? (n[0] || 'your friend') : n.slice(0, -1).join(', ') + ' & ' + n[n.length - 1]; };

MP.started = function (G) { const R = race; if (!R || G.mp !== R) return;
  /* field order on every phone: slots[f] is the car for field entry f */
  const nonP = G.cars.slice(1); let k = 0; R.slots = R.cfg.field.map(e => (e.h === R.mid) ? G.player : nonP[k++]);
  R.slots.forEach((c, f) => { c.slot = f; c.failAt = null; });
  G.player.hid = R.mid; G.player.hkey = (R.cfg.hkeys || {})[R.mid];
  R.cfg.field.forEach((e, f) => { if (!e.h || e.h === R.mid) return; const oc = R.slots[f], o = R.cfg.humans[e.h]; if (!oc || !o) return;
    Object.assign(oc, { netHuman: true, hid: e.h, hkey: (R.cfg.hkeys || {})[e.h], driver: o.name, code: o.code, realCode: F.teamById(o.team).codes[o.di], num: o.num || realNum(o.team, o.di), helmet: o.helmet || '#ffffff', isMe: !!o.me, nat: o.nat || '' }); oc.tyre = { c: o.tyre || 'M', wear: 0 }; oc.used = [oc.tyre.c];
    R.humanCars.push(oc);
    if (R.role === 'host') { oc.net = true; oc.netLap = true; oc.pitLap = null; R.remotes.set(e.h, { id: e.h, c: oc, p: Object.assign({ id: e.h }, o), buf: [], jit: null, lastIn: now(), snaps: 0, loaded: false, dnf: null, fin: false, goneT: null, lostSaid: false, aiTook: false }); } });
  R.remote = R.humanCars[0] || null; /* the old single-friend name, still read by tests */
  if (R.role === 'guest') { G.mpGuest = true; G.cars.forEach(c => { if (c !== G.player) { c.net = true; c.netLap = false; } }); }
  G.phase = 'grid'; G.lightHold = R.role === 'guest' ? 1e9 : 0; G.banner(R.role === 'host' ? '👥 WAITING FOR ' + esc(nameList(R.others).toUpperCase()) + '<small>loading the track on ' + (R.others.length > 1 ? 'their phones' : 'his phone') + '…</small>' : '👥 LIVE RACE<small>' + esc(R.other.name) + ' starts the lights</small>', 0);
  R.loadedT = now(); if (R.role === 'guest') setTimeout(() => { if (race === R && link) link.send({ t: 'loaded' }); }, 600);
};
MP.gameStopped = function () { const G = F.Game; if (!race) return; if (!race.final && link && link.connected) link.send({ t: 'left' }); const wasHost = room && room.role === 'host'; endRace(); if (room) { room.phase = 'lobby'; if (wasHost) bcast(); } };

/* host: one friend's car, drawn from his own stream */
function hostRemote(G, R, rm, t) { const c = rm.c;
  if (c && !c.dnf && c.net) { const tt = t - delayMs(rm), br = bracket(rm.buf, tt);
    if (br) { const [a, b, f] = br; let x, y, h, v;
      if (a === b) { const ex = f; h = b.h; v = b.v; x = b.x + Math.cos(h) * v * ex; y = b.y + Math.sin(h) * v * ex; }
      else { x = a.x + (b.x - a.x) * f; y = a.y + (b.y - a.y) * f; h = a.h + wrapA(b.h - a.h) * f; v = a.v + (b.v - a.v) * f; }
      const T = G.T, ni = F.nearest(T, x, y, c.idx); let d = ni - c.idx; if (d > T.N / 2) d -= T.N; if (d < -T.N / 2) d += T.N; c.prog += d; c.idx = ni;
      c.x = x; c.y = y; c.h = h; c.speed = v; c.vx = Math.cos(h) * v; c.vy = Math.sin(h) * v; c.steer = b.st; c.brake = b.br; c.garage = b.garage;
      const dx = x - T.X[ni], dy = y - T.Y[ni]; c.offDist = Math.abs(-T.TY[ni] * dx + T.TX[ni] * dy); c.off = c.offDist > F.HALF_W + 1.4 && !b.pitS;
      if (c.pitS !== b.pitS) { if (b.pitS === 'in' && !c.pitS) G.ticker('<b>' + esc(c.code) + '</b> pits'); c.pitS = b.pitS; }
      if (b.dm) dmApply(c, b.dm); /* s23e: his damage (flat tyre, glowing brakes…) drawn on this phone */
      c.tyre = { c: b.tyre, wear: b.wear }; c.used = b.used.length ? b.used : [b.tyre]; c.pitN = b.pitN; c.pitDone = b.pitN > 0; c.scPen = b.scPen; c.tlN = b.tlN; c.tlPen = b.tlPen; c.tlDue = b.tlDue; c.tlServed = b.tlServed; c.pitPen = b.pitPen;
      if (b.smoke && !c._smoked && window.View3D && window.View3D.smoke) { c._smoked = true; window.View3D.smoke(c); }
      c.netLag = (t - Math.min(t, b.ht)) / 1000; R.stats.maxGap = Math.max(R.stats.maxGap, t - (rm.lastIn || t));
      if ((b.dnf || rm.dnf) && !c.dnf) { c.netRetire = true; G.retire(c, rm.dnf || 'retired'); c.netRetire = false; c.retiredPit = !!b.pitS; } } }
  /* the friend dropped: after 3 s he is shown as lost; after 12 s (or at once if he quit) the AI drives his car home */
  if (c && c.net && !c.dnf && !c.finished && G.phase === 'go') { const gap = t - (rm.lastIn || R.t0), nm = rm.p.name || 'FRIEND';
    if (gap > 3000 && !rm.lostSaid) { rm.lostSaid = true; G.banner('📶 ' + esc(nm.toUpperCase()) + ' — CONNECTION LOST<small>waiting for his phone…</small>', 2500); }
    if (gap < 1000) rm.lostSaid = false;
    if (gap > 12000 || (rm.goneT && t - rm.goneT > 12000)) { try { G.netToAI(c); rm.aiTook = true; c.aiTook = true; G.ticker('<b>' + esc(c.code) + '</b> ' + esc(nm) + ' disconnected · the AI drives his car'); } catch (e) { c.netRetire = true; G.retire(c, 'disconnected'); } } } }
const remoteDone = rm => { const c = rm.c; return !c || c.finished || c.dnf || !c.net; };

MP.tick = function (G, dt) { const R = race; if (!R || G.mp !== R || !link) return; const t = now();
  if (R.role === 'host') {
    const rms = [...R.remotes.values()];
    if (G.phase === 'grid' && (rms.every(rm => rm.loaded || rm.goneT) || t - R.loadedT > 30000 || !rms.length)) { G.phase = 'lights'; G.lightT = 0; G.banner(''); }
    for (const rm of rms) hostRemote(G, R, rm, t);
    if (t >= R.nextSnap) { R.nextSnap = t + SNAP_MS; if (link.sendBin(snapPacket(G))) R.sent++; }
    if (t >= R.nextRS) { R.nextRS = t + RS_MS; link.send(rsMessage(G)); }
    if (G.mpWait || (R.waitHost && G.phase !== 'done')) { if (rms.every(remoteDone)) finalize(G); }
  } else {
    if (t >= R.nextPing) { R.nextPing = t + ((R.pongs || 0) < 10 ? 250 : PING_MS); link.send({ t: 'png', a: t }); } /* s26: quick pings first, so the clock settles in the first seconds */
    const B = R.buf, last = B[B.length - 1];
    if (last) {
      if (last.phase >= 1 && G.phase === 'grid') { G.phase = 'lights'; G.banner(''); }
      if (G.phase === 'lights') { G.lightT = last.lt + (t - last.at) / 1000; if (last.phase >= 2) { G.phase = 'go'; G.lightHold = 0; $('#lights').classList.remove('on'); G.banner('LIGHTS OUT!', 900); G.raceStart = G.time; } }
      const tt = t + (R.off || 0) - delayMs(), br = bracket(B, tt);
      if (br) { const [a, b, f] = br, N = G.T.N;
        R.slots.forEach((c, k) => { if (c === G.player || !a.c[k] || !b.c[k]) return; const A = a.c[k], Bc = b.c[k]; let x, y, h, v;
          if (a === b) { h = Bc.h; v = Bc.v; x = Bc.x + Math.cos(h) * v * f; y = Bc.y + Math.sin(h) * v * f; } else { x = A.x + (Bc.x - A.x) * f; y = A.y + (Bc.y - A.y) * f; h = A.h + wrapA(Bc.h - A.h) * f; v = A.v + (Bc.v - A.v) * f; }
          c.x = x; c.y = y; c.h = h; c.speed = v; c.vx = Math.cos(h) * v; c.vy = Math.sin(h) * v; c.idx = f < 0.5 ? A.idx : Bc.idx; c.steer = Bc.st;
          const rdA = A.lap * N + A.prog, rdB = Bc.lap * N + Bc.prog, rd = a === b ? rdB : rdA + (rdB - rdA) * f; c.lap = Math.floor(rd / N + 1e-6); c.prog = rd - c.lap * N; if (Bc.lap > 0 && A.lap === 0 && Bc.prog > N / 2) { c.lap = Bc.lap; c.prog = Bc.prog; }
          const fl = Bc.f; c.brake = fl & 1 ? 1 : 0; c.pitS = fl & 2 ? (c.pitS || 'in') : null; c.finished = !!(fl & 8); c.gone = !!(fl & 16); c.garage = !!(fl & 32); c.cleared = !!(fl & 64);
          if (fl & 4 && !c.dnf) { c.dnf = (R.rs && R.rs.dnf && R.rs.dnf[k]) || 'retired'; c.vx = c.vy = 0; }
          if (fl & 128 && !c._smoked && window.View3D && window.View3D.smoke) { c._smoked = true; window.View3D.smoke(c); } });
        const sc = G.sc || (b.sc ? (G.sc = { on: false, used: 0, vscUsed: 0 }) : null); if (sc) { const S0 = a.sc || b.sc, S1 = b.sc || a.sc; if (S0 && S1) { const k = a === b || !a.sc || !b.sc ? 1 : f; sc.x = S0.x + (S1.x - S0.x) * k; sc.y = S0.y + (S1.y - S0.y) * k; sc.h = S1.h; sc.idx = S1.idx; sc.d = S0.d + (S1.d - S0.d) * k; sc.v = S1.v; sc.vis = true; sc.lt = !!(S1.fl & 1); sc.pitS = S1.fl & 2 ? 'in' : null; } else if (!b.sc && !a.sc) { sc.x = null; sc.vis = false; } } /* s25c: the host's safety car, drawn on his phone too */ } }
    if (t >= R.nextSelf && G.phase !== 'grid') { R.nextSelf = t + SELF_MS; if (link.sendBin(selfPacket(G))) R.sent++; }
    // host gone
    const gap = t - (R.lastIn || R.t0);
    if (!R.final && G.phase !== 'grid' && gap > 3000) { if (!R.lostSaid) { R.lostSaid = true; G.banner('📶 CONNECTION TO ' + esc(R.other.name.toUpperCase()) + ' LOST<small>waiting for his phone…</small>', 0); } if (gap > 15000) hostLost(); }
    else if (R.lostSaid && gap < 1000) { R.lostSaid = false; G.banner('', 0); }
    // desync check: my own idea of the order vs the host's (both measured at the same moment, from the same positions)
    if (G.phase === 'go' && G.mpOrder && (R.chk = (R.chk || 0) + 1) % 30 === 0) checkSync(G);
  } };
function checkSync(G) { const R = race, N = G.T.N, key = c => c.finished ? 1e12 - (c.finishTime || 0) : c.dnf ? -1e12 + (c.lap * N + c.prog) : c.lap * N + c.prog;
  const mine = G.cars.filter(c => !c.dnf && !c.finished).slice().sort((a, b) => key(b) - key(a)), host = G.mpOrder.filter(c => !c.dnf && !c.finished);
  R.stats.posChecks++; let bad = 0; for (let k = 0; k < Math.min(mine.length, host.length); k++) if (mine[k] !== host[k]) bad++; if (bad) R.stats.posMismatch++; }
function hostLost(left) { const R = race; if (!R || R.final) return; R.final = true; const G = F.Game; G.mpWait = false; const nm = esc(R.other.name);
  const el = $('#chRes'); el.innerHTML = `<div class="chbox"><h3>📶 ${left ? nm + ' LEFT THE RACE' : 'LOST THE CONNECTION TO ' + nm.toUpperCase()}</h3><p class="chsmall">${left ? 'He quit the race on his phone.' : 'No data from his phone for 15 seconds.'} His phone runs the race (the AI, the order, the flags), so it can't go on without him. Nothing was saved for this race.</p><div class="chbtns"><button class="btn primary" id="mpLostOk">BACK TO THE ROOM</button></div></div>`;
  el.classList.add('on'); G.paused = true; $('#mpLostOk').onclick = () => { el.classList.remove('on'); backToLobby(); }; }

function rsMessage(G) { const R = race, S = G.standings(), lead = S[0], sc = G.sc, v = G.vsc;
  const o = { t: 'rs', order: S.map(c => c.slot), gaps: R.slots.map(c => c === lead ? 'LEADER' : G.gapOf(c, lead)), ty: R.slots.map(c => c.tyre ? [c.tyre.c, Math.round((c.tyre.wear || 0) * 100), c.pitN | 0] : null), pen: R.slots.map(c => [(c.tlDue | 0) + (c.scPen | 0) + (c.pitPen | 0) + (c.stDue | 0), c.tlN | 0]), stp: R.slots.map(c => c.stDue | 0), /* s24b: the stewards' (collision) time, judged on the host */ dnf: {}, flagOut: !!G.flagOut, fl: G.fl && G.fl.c ? [G.fl.c.slot, Math.round(G.fl.ms), G.fl.lap] : null, wx: G.wx ? [G.wx.r, G.wx.w, G.wx.cloud, G.wx.wo, G.wx.dl, G.wx.wp, G.wx.dm] : null, /* s24d: + the dry line (off-line wetness, line width, puddles, mode) */ wet: !!G.wetRace, nk: [G.nightOn ? 1 : 0, Math.round((G.nightK || 0) * 100) / 100], /* s24c: the host's time of day */
    sc: sc && (sc.on || sc.used) ? { on: !!sc.on, gone: !!sc.gone, an: !!sc.announced, used: sc.used | 0, vu: sc.vscUsed | 0, d: sc.d, ph: sc.ph || 'track', unl: sc.unl | 0 } : null, vsc: v ? { left: Math.max(0, v.until - G.time), end: !!v.end } : null, gt: G.time,
    db: (G.debris || []).filter(d => d.st < 2).map(d => [d.id, Math.round(d.x * 10) / 10, Math.round(d.y * 10) / 10, d.st, Math.round(d.sw * 100)]) }; // s23d: debris on track (id, x, y, state, swept %)
  R.slots.forEach((c, k) => { if (c.dnf) o.dnf[k] = (String(c.dnf) + (c.dnfWhy ? ' (' + c.dnfWhy + ')' : '')).slice(0, 40); });
  o.dm = {}; R.slots.forEach((c, k) => { if (c === G.player && R.role !== 'host') return; const a = dmPack(c); if (a && (a[0] || a[3] > 128 || a[4] > 88)) o.dm[k] = a; }); // s23e: only cars with something to show
  return o; }
function applyRS(G, o) { const R = race; if (!G.running || G.mp !== R) return; const sl = R.slots;
  if (Array.isArray(o.order)) { const ord = o.order.map(k => sl[k]).filter(Boolean); if (ord.length === sl.length) G.mpOrder = ord; }
  if (Array.isArray(o.gaps)) { const m = new Map(); o.gaps.forEach((g, k) => { if (sl[k] && typeof g === 'string') m.set(sl[k], g.slice(0, 12)); }); G.mpGaps = m; }
  sl.forEach((c, k) => { if (c === G.player) { if (Array.isArray(o.stp)) c.stDue = o.stp[k] | 0; return; } const ty = o.ty && o.ty[k]; if (ty) { c.tyre = { c: TY.includes(ty[0]) ? ty[0] : 'M', wear: (ty[1] || 0) / 100 }; c.pitN = ty[2] | 0; }
    const p = o.pen && o.pen[k]; if (p) { c.tlDue = p[0] | 0; c.tlN = p[1] | 0; } if (o.dnf && o.dnf[k] && !c.dnf) c.dnf = String(o.dnf[k]);
    if (o.dm) { if (o.dm[k]) dmApply(c, o.dm[k]); else { if (c.dm) { c.dm.pun = null; c.dm.bT = 300; c.dm.eT = 95; c.dm.sus = 0; c._netStop = false; } c.lockNet = false; } } });
  if (o.flagOut && !G.flagOut) G.flagOut = true;
  if (o.fl && sl[o.fl[0]]) { const c = sl[o.fl[0]], had = G.fl && G.fl.c; G.fl = { c, ms: o.fl[1], lap: o.fl[2] }; if (had !== c && c.lapTimes) { const el = $('#flToast'); if (el && o.fl[2] > 1) { el.innerHTML = `<i>⏱</i>FASTEST LAP <b>${esc(c.code || '')}</b> ${fmt(o.fl[1])}`; el.classList.add('on'); clearTimeout(R.flT); R.flT = setTimeout(() => el.classList.remove('on'), 2600); } } }
  if (Array.isArray(o.db)) { const T = G.T, D = G.debris || (G.debris = []), seen = new Set(); // s23d: the host's debris
    o.db.forEach(e => { if (!Array.isArray(e) || e.length < 5) return; const id = e[0] | 0; seen.add(id); let d = D.find(x => x.id === id);
      if (!d) { const x = +e[1] || 0, y = +e[2] || 0, i = F.nearest(T, x, y, G.player.idx), lat = (x - T.X[i]) * -T.TY[i] + (y - T.Y[i]) * T.TX[i]; d = { id, x, y, idx: i, lat, t0: G.time, st: 0, sw: 0, hit: new Set() }; D.push(d); if (G.ticker) G.ticker('⚠️ <b>DEBRIS</b> on track'); }
      d.st = Math.min(2, e[3] | 0); d.sw = Math.min(1, (+e[4] || 0) / 100); });
    D.forEach(d => { if (!seen.has(d.id) && d.st < 2) { d.st = 2; d.sw = 1; } }); }
  if (o.nk) { G.nightOn = !!o.nk[0]; G.nightK = +o.nk[1] || 0; G.todA = G.todB = G.nightK; } /* s24c: guests follow the host's night (setTrack rebuilds once if it differs) */
  if (o.wx && G.wx) { G.wx.r = +o.wx[0] || 0; G.wx.w = +o.wx[1] || 0; if (o.wx[2] != null) G.wx.cloud = +o.wx[2] || 0; if (o.wx[3] != null) { G.wx.wo = +o.wx[3] || 0; G.wx.dl = +o.wx[4] || 0.9; G.wx.wp = +o.wx[5] || 0; G.wx.dm = +o.wx[6] || 0; } G.wetRace = !!o.wet; try { G.wxSet(); } catch (e) {} }
  // safety car / VSC, as the host has them
  const sc = o.sc, P = G.player, N = G.T.N;
  if (sc && sc.on && !(G.sc && G.sc.on)) { const S0 = G.sc || { used: 0, vscUsed: 0 }; G.sc = Object.assign(S0, { on: true, gone: sc.gone, announced: sc.an, used: sc.used, vscUsed: sc.vu, d: sc.d, v: 20, t0: G.time, x: null, ph: sc.ph || 'track', unl: sc.unl | 0, delta: 70, dOver: 0, dPen: false });
    const pd = P.lap * N + P.prog; G.sc.noPass = new Set(G.cars.filter(c => c !== P && !c.dnf && !c.finished && c.lap * N + c.prog > pd && c.lap * N + c.prog - pd < N * 0.9)); G.sc.passPen = false;
    G.banner('🟨 SAFETY CAR<small>no overtaking</small>', 3500); if (window.Radio) window.Radio.event('sc', { needStop: false }); }
  else if (sc && sc.on && G.sc) { if (sc.an && !G.sc.announced) { G.banner('SAFETY CAR IN THIS LAP<small>get ready for the restart</small>', 2600); if (window.Radio) window.Radio.event('scIn', {}); } Object.assign(G.sc, { gone: sc.gone, announced: sc.an, ph: sc.ph || 'track', unl: sc.unl | 0 }); if (!G.sc.x) G.sc.d = sc.d; }
  else if ((!sc || !sc.on) && G.sc && G.sc.on) { G.sc.on = false; G.banner('🟩 GREEN FLAG<small>racing!</small>', 1800); }
  if (o.vsc && !G.vsc) { G.vsc = { until: G.time + o.vsc.left, over: 0, warned: false, t0: G.time }; G._vprof = { T: G.T, p: F.speedProfile(G.T.R, P.p, true) }; G.banner('🟨 VIRTUAL SAFETY CAR<small>slow down</small>', 3000); if (window.Radio) window.Radio.event('vsc', {}); }
  else if (o.vsc && G.vsc) { G.vsc.until = G.time + o.vsc.left; }
  else if (!o.vsc && G.vsc) { G.vsc = null; const el = $('#scBar'); if (el) el.classList.remove('on'); G.banner('🟩 GREEN FLAG<small>racing!</small>', 1500); }
}
MP.onTicker = function (G, html) { if (race && race.role === 'host' && G.mp === race && link && link.connected) link.send({ t: 'tk', h: String(html).slice(0, 300) }); };
MP.coolInput = function (G) { const P = G.player, T = G.T; if (!P.prof) P.prof = F.speedProfile(T.R, P.p, true); try { return Object.assign(F.aiInput2(P, T, G, 0.6), { gas: 0.35 }); } catch (e) { return { steer: 0, gas: 0.2, brake: 0 }; } };
MP.onFinish = function (G, dnf) { const R = race; if (!R || G.mp !== R) return false; R.myDnf = !!dnf; if (R.final) return false;
  if (R.role === 'host') { const left = [...R.remotes.values()].filter(rm => !remoteDone(rm)); if (left.length) { G.mpWait = !dnf; R.waitHost = true; G.banner((dnf ? '💥 RETIRED' : '🏁 FINISHED') + '<small>waiting for ' + esc(nameList(left.map(rm => rm.p))) + ' to finish…</small>', 0); return true; } finalize(G); return true; }
  link.send(dnf ? { t: 'dnf', why: (String(G.player.dnf || 'retired') + (G.player.dnfWhy ? ' (' + G.player.dnfWhy + ')' : '')).slice(0, 40) } : { t: 'fin' }); G.mpWait = !dnf; G.banner((dnf ? '💥 RETIRED' : '🏁 FINISHED') + '<small>waiting for the final classification…</small>', 0); return true; };
function finalize(G) { const R = race; if (!R || R.final) return; R.final = true; G.mpWait = false; G.mpFinal = true; const rows = G.classification();
  link.send({ t: 'result', rows: rows.map(r => ({ f: r.c.slot, t: r.t, dnf: r.dnf ? (String(r.dnf) + (r.c && r.c.dnfWhy ? ' (' + r.c.dnfWhy + ')' : '')).slice(0, 40) : null, pen: r.pen, down: r.down, noStop: !!r.noStop, tl: r.tl || 0, st: r.st || 0 })), fl: G.fl && G.fl.c ? [G.fl.c.slot, G.fl.ms, G.fl.lap] : null });
  champRound(G, rows); G.finishRace(R.myDnf, rows); }
function guestResult(G, o) { const R = race; if (!R || R.final || !Array.isArray(o.rows)) return; const sl = R.slots;
  const rows = o.rows.map(r => ({ c: sl[r.f], t: r.t == null ? null : +r.t, dnf: r.dnf || null, pen: +r.pen || 0, down: r.down | 0, noStop: !!r.noStop, tl: r.tl | 0, st: r.st | 0 })).filter(r => r.c);
  if (rows.length !== sl.length) return; rows.forEach(r => { if (r.dnf && !r.c.dnf) r.c.dnf = r.dnf; });
  if (o.fl && sl[o.fl[0]]) G.fl = { c: sl[o.fl[0]], ms: o.fl[1], lap: o.fl[2] };
  R.final = true; G.mpWait = false; G.mpFinal = true; G.phase = G.phase === 'done' ? 'go' : G.phase; champRound(G, rows); G.finishRace(R.myDnf || !!G.player.dnf, rows); }

// ---------- archive / results panel / championship ----------
MP.arch = function () { return null; };
function archInfo(G, rows) { const R = race; if (!R) return {}; let k = -1; rows.forEach((r, j) => { if (k < 0 && r.c && r.c.netHuman && !r.dnf) k = j; }); if (k < 0) k = rows.findIndex(r => r.c && r.c.netHuman);
  return { mp: { mode: R.cfg.mode, vs: namesOf(R.others).join(', '), vsTeam: R.other && R.other.team, vsPos: k >= 0 && !rows[k].dnf ? k + 1 : null, vsDnf: k >= 0 && !!rows[k].dnf, players: R.others.length + 1, host: R.role === 'host', room: room && room.code, round: R.cfg.round || null, of: R.cfg.of || null, link: link ? link.mode : null } }; }
function keyOf(c, R) { if (c.hkey) return c.hkey; if (c === F.Game.player) return R.role === 'host' ? 'h:host' : 'h:guest'; if (c.netHuman) return 'h:' + (c.hid || 'guest'); return 'ai:' + c.team.id + ':' + (c.team.codes || []).indexOf(c.realCode || c.code); }
function champRound(G, rows) { const R = race; if (!R || !R.cfg.champId || !room || !room.champ) return; const ch = room.champ; if (ch.results.length >= R.cfg.round) return;
  const res = rows.map((r, k) => { const key = keyOf(r.c, R), pos = r.dnf ? null : k + 1; ch.names[key] = { n: r.c.driver || r.c.code, team: r.c.team.id, code: r.c.code };
    return [key, pos && pos <= 10 ? PTS[pos - 1] + (G.fl && G.fl.c === r.c && pos <= 10 ? 1 : 0) : 0, pos]; });
  ch.results.push({ track: R.cfg.track, ts: Date.now(), res }); if (ch.results.length >= ch.rounds.length) ch.over = true; saveChamp(ch, R.role); }
function myKey(role) { const R = race; if (R && R.cfg && R.cfg.hkeys && R.cfg.hkeys[R.mid]) return R.cfg.hkeys[R.mid]; return role === 'host' ? 'h:host' : (room && room.champ && room.champ.hk && room.champ.hk[myPid()]) || 'h:guest'; }
function saveChamp(ch, role) { try { const L = LS.get('mpch', []); const A = Array.isArray(L) ? L : []; const k = A.findIndex(x => x.id === ch.id); const copy = JSON.parse(JSON.stringify(ch)); copy.role = role; copy.saved = Date.now(); copy.mykey = myKey(role);
    if (room) { const others = players().filter(p => role === 'host' ? p.id !== 'host' : p.id !== (link && link.me)); if (others.length) copy.vs = namesOf(others).join(', '); }
    if (k >= 0) A[k] = copy; else A.push(copy); while (A.length > 30) A.shift(); LS.set('mpch', A); } catch (e) { console.warn('mp champ save', e); } }
function standings(ch) { const D = {}, Tm = {}; (ch.results || []).forEach(r => (r.res || []).forEach(([key, pts, pos]) => { const d = D[key] || (D[key] = { key, pts: 0, wins: 0, best: 99 }); d.pts += pts; if (pos === 1) d.wins++; if (pos && pos < d.best) d.best = pos; const nm = ch.names[key]; if (nm) Tm[nm.team] = (Tm[nm.team] || 0) + pts; }));
  const drv = Object.values(D).sort((a, b) => b.pts - a.pts || b.wins - a.wins || a.best - b.best); const tms = Object.keys(Tm).map(t => ({ t, pts: Tm[t] })).sort((a, b) => b.pts - a.pts); return { drv, tms }; }
function standingsHTML(ch, mine) { const { drv, tms } = standings(ch); const show = drv.filter((d, k) => k < 10 || d.key.startsWith('h:'));
  return `<div class="mpst"><div><b>DRIVERS</b> · after round ${ch.results.length}/${ch.rounds.length}<table class="res">${show.map(d => { const k = drv.indexOf(d) + 1, nm = ch.names[d.key] || { n: d.key, team: 'mclaren' }, tm = F.teamById(nm.team); return `<tr class="${d.key === mine ? 'me' : d.key.startsWith('h:') ? 'mpo' : ''}"><td>${k}</td><td><i style="background:${tm.c1}"></i> ${esc(nm.n)}${d.key.startsWith('h:') ? ' 👤' : ''}</td><td>${d.pts}</td></tr>`; }).join('')}</table></div>
    <div><b>CONSTRUCTORS</b><table class="res">${tms.slice(0, 12).map((x, k) => `<tr><td>${k + 1}</td><td><i style="background:${F.teamById(x.t).c1}"></i> ${esc(F.teamById(x.t).name)}</td><td>${x.pts}</td></tr>`).join('')}</table></div></div>`; }
MP.panelHTML = function (G, rows, part) { const R = race || G.mp; if (!R) return ''; const host = R.role === 'host', ch = room && room.champ && R.cfg.champId === room.champ.id ? room.champ : null;
  if (part === 'bottom') return ch ? standingsHTML(ch, myKey(R.role)) : '';
  let h = `<div class="mpres">👥 LIVE ${R.cfg.mode === '1v1' ? (R.others.length > 1 ? 'FRIENDS ONLY' : '1v1') : R.cfg.mode === 'sprint' ? '<span class="sprtag">SPRINT</span>' : R.cfg.mode === 'champ' ? 'CHAMPIONSHIP · ROUND ' + R.cfg.round + '/' + R.cfg.of : 'RACE'} with ${esc(nameList(R.others))} · ${link && link.mode === 'relay' ? 'relay' : 'direct link'}</div>`;
  const nxt = ch && !ch.over ? F.trackById(ch.rounds[ch.results.length]) : null;
  h += `<div class="pbtns mpbtns">${host ? (nxt ? `<button class="btn primary" id="mpNext">NEXT ROUND: ${esc(nxt.name || '')} ›</button>` : `<button class="btn primary" id="mpNext">${ch ? 'CHAMPIONSHIP OVER · ROOM' : 'BACK TO THE ROOM'} ›</button>`) : `<span class="mpwait">${esc(R.other.name)} picks what's next…</span>`}<button class="btn" id="mpLeave">LEAVE ROOM</button></div>`;
  return h; };
MP.bindPanel = function (G) { const n = $('#mpNext'), l = $('#mpLeave'); $('#pResume').style.display = 'none'; { const rb = $('#pRestart'), qb = $('#pQuit'); if (rb) rb.style.display = 'none'; if (qb) qb.style.display = 'none'; }
  if (n) n.onclick = () => { $('#pauseMenu').classList.remove('on'); if (room && room.champ && !room.champ.over) { room.track = room.champ.rounds[room.champ.results.length]; } backToLobby(); if (room) { room.phase = 'lobby'; bcast(); } };
  if (l) l.onclick = () => { $('#pauseMenu').classList.remove('on'); MP.leave(); F.show('home'); }; };

// ---------- lobby ----------
function render() { if (window.F1Friends && window.F1Friends.tab === 'live' && $('#friends').classList.contains('active')) window.F1Friends.render(); }
const sel = (id, opts, v, dis, attr) => `<select id="${id}"${dis ? ' disabled' : ''}${attr || ''}>${opts.map(([k, l]) => `<option value="${esc(k)}"${String(k) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
/* s26: one row per human: colour, name, number, seat, start tyre, ready; the host can move a friend to a free seat */
function pRow(p, tag, ready, mine, assign) { if (!p) return `<div class="mpp empty">${tag}: waiting…</div>`; const tm = F.teamById(p.team), n = numOf(p);
  const free = assign ? allSeats().filter(s => !players().some(o => o.id !== p.id && o.team === s.team && o.di === s.di)) : null;
  return `<div class="mpp${mine ? ' mine' : ''}"><i class="chdot" style="background:${tm.c1}"></i><b>${esc(p.name)}</b>${n != null ? ' <span class="mpnum">#' + n + '</span>' : ''} · ${assign ? sel('mpAs_' + esc(p.id), free.map(s => [s.team + ':' + s.di, seatName(s.team, s.di)]), p.team + ':' + p.di, false, ' class="mpas" data-gid="' + esc(p.id) + '"') : esc(tm.name) + ` <small>(${esc(tm.drivers[p.di])}'s seat)</small>`} · ${esc(p.tyre)}<span class="mptag">${tag}${ready ? ' · ✅ READY' : ' · …'}</span></div>`; }
function lobbyHTML() {
  if (!room) { const L = (LS.get('mpch', []) || []).filter(c => c && !c.over).slice(-4).reverse();
    return `<div class="frsec mpin"><p class="frhint">Race up to 3 friends live, each on his own phone: all of you on one grid with the AI cars, just you and your friends, or a whole championship together. Your phone runs the race; they join with your link.</p>
      <div class="mpbig"><button class="btn primary big" id="mpCreate">🏁 CREATE A ROOM</button></div>
      <div class="frpaste"><input id="mpCode" placeholder="Got a room code? (5 letters)" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn primary" id="mpJoin">JOIN</button></div>
      ${L.length ? '<div class="mpsaved"><b>Championships with friends</b>' + L.map(c => { const st = standings(c), me = st.drv.findIndex(d => d.key === (c.mykey || 'h:' + c.role)) + 1; return `<div class="mprow">${esc(c.vs || 'friend')} · round ${c.results.length}/${c.rounds.length}${me ? ' · you P' + me : ''} ${c.role === 'host' ? `<button class="btn small gold" data-res="${esc(c.id)}">RESUME ›</button>` : `<small>the host resumes it: join with code <b>${esc(c.code)}</b></small>`}</div>`; }).join('') + '</div>' : ''}</div>`; }
  const host = room.role === 'host', R = room, connected = link && link.connected, edit = host && R.phase === 'lobby', champLocked = !!(R.champ && R.champ.results && R.champ.results.length);
  const trk = realTracks().map(d => [d.id, (d.cat === 'current' ? '' : '★ ') + (d.name || d.id)]), myP = host ? R.host : profile(), st = seat();
  const teams = F.TEAMS.slice(0, 11).map(t => [t.id, t.name]), seats = [0, 1].map(i => [i, F.teamById(st.team).drivers[i] + "'s seat"]);
  const G = R.guests || [], meId = link && link.me, canStart = MP.canStart(), nReady = G.filter(g => g.ready).length;
  let rows = pRow(R.host, 'HOST', true, host, false);
  for (let k = 0; k < MAXG; k++) { const g = G[k]; if (!g) { rows += `<div class="mpp empty">FRIEND ${k + 1}: ${host && R.phase === 'lobby' ? 'open seat · send the link' : 'open seat'}</div>`; continue; }
    const mine = !host && g.id === meId, p = mine ? Object.assign({}, g, { tyre: (myP && myP.tyre) || g.tyre }) : g; rows += pRow(p, mine ? 'YOU' : 'FRIEND', mine ? R.ready : g.ready, mine, edit); }
  if (!host && !G.some(g => g.id === meId) && connected) rows += pRow(Object.assign({}, profile(), { ready: R.ready }), 'YOU', R.ready, true, false);
  const goBtn = host ? `<button class="btn primary" id="mpStart"${canStart ? '' : ' disabled'}>START ${R.mode === 'champ' ? 'ROUND ' + ((R.champ ? R.champ.results.length : 0) + 1) : 'RACE'} ›</button>` : `<button class="btn ${R.ready ? '' : 'primary'}" id="mpReady"${connected ? '' : ' disabled'}>${R.ready ? 'NOT READY' : 'READY ✓'}</button>`;
  const hint = host ? (!G.length ? 'Send the link (📲 INVITE) to up to 3 friends. The room stays open while this screen is up.' : nReady < G.length ? 'Waiting for ' + esc(nameList(G.filter(g => !g.ready))) + ' to press READY (' + nReady + '/' + G.length + ' ready).' : 'Everyone is ready.' + (G.length < MAXG ? ' Room for ' + (MAXG - G.length) + ' more.' : ''))
    : (!connected ? 'Connecting to the room…' : R.ready ? 'Waiting for ' + esc(R.host ? R.host.name : 'the host') + ' to start.' : 'Pick your car, then READY.');
  const mineP = host ? R.host : G.find(g => g.id === meId), myNum = mineP ? numOf(mineP) : null;
  let ct = conn.text || '', ck = conn.kind || ''; if (host && G.length && ['p2p', 'relay', 'conn', 'wait'].includes(ck)) { const rel = G.some(g => link && link.modeOf(g.id) === 'relay'); ck = rel ? 'relay' : 'p2p'; ct = (rel ? 'Connected · a friend is on the relay (a bit more lag)' : 'Connected · direct links') + ' · ' + waitText(); }
  return `<div class="frsec mplobby"><div class="mphead"><div class="mpcode">ROOM <b>${esc(R.code)}</b></div><div class="mpconn ${esc(ck)}">${esc(ct)}</div>${host ? '<button class="btn small" id="mpInvite">📲 INVITE</button>' : ''}${goBtn}<button class="btn small" id="mpLeave2">LEAVE</button></div>
    <div class="mpcols"><div class="mpcol"><div class="mpcount">PLAYERS ${1 + G.length}/${MAXG + 1} · <span class="mphint">${hint}</span></div>${rows}${note && !host ? `<div class="mpnote">${esc(note)}</div>` : ''}
      <div class="mpme"><b>YOUR CAR</b> ${sel('mpTeam', teams, st.team)} ${sel('mpSeat', seats, st.di)} ${sel('mpTyre', [['S', 'Start: Soft'], ['M', 'Start: Medium'], ['H', 'Start: Hard']], (myP && myP.tyre) || 'M')}<small>${F.state.me && F.state.me.on && F.state.me.name ? 'You race as ' + esc(F.state.me.name) + (myNum != null ? ' #' + myNum : '') + '. ' : ''}No two players share a seat or a number.</small></div></div>
    <div class="mpcol mpset"><b>RACE</b>${R.mode == null ? '<div class="mpwait">waiting for the host…</div>' : `
      <label>Mode ${sel('mpMode', [['race', 'Race · all of you + AI'], ['sprint', 'Sprint · 1/3 distance, 8-1 points'], ['1v1', 'Friends only · no AI'], ['champ', 'Championship · together']], R.mode, !edit || champLocked)}</label>
      ${R.mode === 'champ' ? `<label>Rounds ${sel('mpRounds', [[3, '3'], [5, '5'], [8, '8'], [12, '12'], [24, 'All 24 (2026)']], R.champ ? R.champ.rounds.length : R.rounds, !edit || champLocked)}</label><label>${R.champ ? 'Next' : 'From'} ${sel('mpTrack', trk, R.track, !edit || champLocked)}</label>` : `<label>Track ${sel('mpTrack', trk, R.track, !edit)}</label>`}
      <label>Laps ${sel('mpLaps', F.LAP_OPTS.map(n => [n, F.lapsLabel(n)]), R.laps, !edit || champLocked)}</label>
      ${R.mode !== '1v1' ? `<label>AI ${sel('mpAI', [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], R.ai, !edit)}</label><label>Grid ${sel('mpGrid', [['pace', 'By car pace'], ['front', 'All of us at the front'], ['back', 'All of us at the back'], ['random', 'Random']], R.grid, !edit)}</label><label>Safety car ${sel('mpSC', [[1, 'On'], [0, 'Off']], R.sc ? 1 : 0, !edit)}</label>` : ''}
      <label>Weather ${sel('mpWx', [['dry', 'Dry'], ['auto', 'Real odds']], R.weather, !edit)}</label><label>Time ${sel('mpTod', [['auto', 'Real (night tracks at night)'], ['day', 'Day'], ['night', 'Night']], R.tod || 'auto', !edit)}</label>
      ${R.champ ? `<div class="mpwait">Championship with ${esc(R.champ.vs || 'friends')}: round ${R.champ.results.length + 1} of ${R.champ.rounds.length}</div>` : ''}`}
    </div></div>
    </div>`; }
function bindLobby(root) {
  const q = s => root.querySelector(s), on = (s, ev, f) => { const e = q(s); if (e) e.addEventListener(ev, f); };
  on('#mpCreate', 'click', () => MP.create()); on('#mpJoin', 'click', () => MP.join(q('#mpCode').value)); on('#mpCode', 'keydown', e => { if (e.key === 'Enter') MP.join(q('#mpCode').value); });
  root.querySelectorAll('[data-res]').forEach(b => b.onclick = () => { const c = (LS.get('mpch', []) || []).find(x => x.id === b.dataset.res); if (c) MP.create({ code: c.code, champ: c, laps: c.laps }); });
  root.querySelectorAll('select.mpas').forEach(s => s.onchange = () => { const [t, d] = s.value.split(':'); MP.assign(s.dataset.gid, t, +d); });
  on('#mpLeave2', 'click', () => { if (confirm('Leave the room?')) MP.leave(); });
  on('#mpInvite', 'click', () => window.F1Share.open({ title: '📲 INVITE YOUR FRIENDS', text: `🏁 Race me live on F1 Drive! Room ${room.code}:`, url: linkFor(room.code), code: room.code, note: 'Up to 3 friends can join with this link (or the game → PLAY WITH A FRIEND → RACE LIVE and the code <b>' + esc(room.code) + '</b>). Keep this screen open until they are in.' }));
  on('#mpTeam', 'change', e => MP.setSeat(e.target.value, seat().di)); on('#mpSeat', 'change', e => MP.setSeat(seat().team, +e.target.value)); on('#mpTyre', 'change', e => MP.setTyre(e.target.value));
  on('#mpMode', 'change', e => { const v = e.target.value; if (v === 'champ' && !room.champ) newChamp(); else if (v !== 'champ') room.champ = null; MP.set('mode', v); });
  on('#mpRounds', 'change', e => { room.rounds = +e.target.value; if (room.champ && !room.champ.results.length) newChamp(); bcast(); });
  on('#mpTrack', 'change', e => { room.track = e.target.value; if (room.champ && !room.champ.results.length) newChamp(); bcast(); });
  on('#mpLaps', 'change', e => { MP.set('laps', +e.target.value); if (room.champ) room.champ.laps = room.laps; });
  on('#mpAI', 'change', e => MP.set('ai', e.target.value)); on('#mpGrid', 'change', e => MP.set('grid', e.target.value)); on('#mpSC', 'change', e => MP.set('sc', e.target.value === '1')); on('#mpWx', 'change', e => MP.set('weather', e.target.value)); on('#mpTod', 'change', e => MP.set('tod', e.target.value)); /* s24c */
  on('#mpStart', 'click', () => MP.start()); on('#mpReady', 'click', () => MP.setReady(!room.ready)); }
function newChamp() { const C = cal26(), i0 = Math.max(0, C.findIndex(d => d.id === room.track)), n = Math.min(room.rounds || 5, C.length), rounds = []; for (let k = 0; k < n; k++) rounds.push(C[(i0 + k) % C.length].id);
  room.champ = { id: 'm' + Date.now().toString(36) + window.F1Net.rid(4), code: room.code, rounds, results: [], names: {}, hk: {}, laps: room.laps, vs: (room.guests || []).map(g => g.name).join(', ') || null, hostName: room.host.name, created: Date.now() }; room.track = rounds[0]; }

window.addEventListener('hashchange', () => MP.fromHash()); MP.fromHash();
/* archive hook (finishRace → F1Archive.record → G.mp.arch) */
Object.defineProperty(MP, 'archInfo', { value: archInfo });
})();
