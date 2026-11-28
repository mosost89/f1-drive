// F1 Drive — s23b: the live-race link between two phones. WebRTC data channels (peer to peer, STUN only: no free TURN server
// was found that works without an account), signalled through two public brokers at once — the PeerJS cloud server and
// the public HiveMQ MQTT broker — so either one being down is survivable. When the two phones cannot see each other
// directly (some mobile networks), the game traffic falls back to the MQTT broker as a relay (slower, still playable).
(() => {
'use strict';
const PEERJS = 'wss://0.peerjs.com/peerjs?key=peerjs';
const MQTT = ['wss://broker.hivemq.com:8884/mqtt', 'wss://mqtt-dashboard.com:8884/mqtt'];
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }];
const TOPIC = 'f1drive/v1/';
const rid = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
const te = new TextEncoder(), td = new TextDecoder();

// ---------- a tiny MQTT 3.1.1 client (QoS 0 publish / subscribe) ----------
function mqttConnect(url, id, topic, onMsg, onState) {
  let ws, alive = false, pingT = null, closed = false;
  const str = s => { const b = te.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  const len = n => { const o = []; do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; o.push(d); } while (n > 0); return o; };
  const pkt = (h, body) => Uint8Array.from([h, ...len(body.length), ...body]);
  function open() {
    try { ws = new WebSocket(url, 'mqtt'); } catch (e) { onState && onState('error'); return; }
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => { ws.send(pkt(0x10, [...str('MQTT'), 4, 0x02, 0, 30, ...str(id)])); };
    ws.onmessage = e => { const u = new Uint8Array(e.data); let i = 0;
      while (i < u.length) { const t = u[i] >> 4; let m = 1, n = 0, k = i + 1, b; do { b = u[k++]; n += (b & 127) * m; m *= 128; } while (b & 128); const body = u.subarray(k, k + n); i = k + n;
        if (t === 2) { if (body[1] === 0) { ws.send(pkt(0x82, [0, 1, ...str(topic), 0])); } else onState && onState('refused'); }
        else if (t === 9) { alive = true; onState && onState('open'); clearInterval(pingT); pingT = setInterval(() => { try { if (ws.readyState === 1) ws.send(Uint8Array.from([0xc0, 0])); } catch (e) {} }, 20000); }
        else if (t === 3) { const tl = (body[0] << 8) | body[1], tp = td.decode(body.subarray(2, 2 + tl)); const qos = (u[0] >> 1) & 3; onMsg(tp, body.subarray(2 + tl + (qos ? 2 : 0))); } } };
    ws.onclose = () => { alive = false; clearInterval(pingT); onState && onState('closed'); if (!closed) setTimeout(open, 2000); };
    ws.onerror = () => {};
  }
  open();
  return { pub(tp, data) { if (!alive || !ws || ws.readyState !== 1) return false; const t = te.encode(tp), d = typeof data === 'string' ? te.encode(data) : data, body = new Uint8Array(2 + t.length + d.length); body[0] = t.length >> 8; body[1] = t.length & 255; body.set(t, 2); body.set(d, 2 + t.length); ws.send(pkt(0x30, Array.from(body))); return true; },
    get ok() { return alive; }, close() { closed = true; clearInterval(pingT); try { if (ws.readyState === 1) ws.send(Uint8Array.from([0xe0, 0])); ws.close(); } catch (e) {} } };
}

// ---------- the PeerJS cloud signalling server (its WebSocket protocol, no library) ----------
function peerjsConnect(id, onMsg, onState) {
  let ws, hb = null, closed = false, ok = false, tries = 0;
  function open() {
    try { ws = new WebSocket(PEERJS + '&id=' + encodeURIComponent(id) + '&token=' + rid(10)); } catch (e) { onState && onState('error'); return; }
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m.type === 'OPEN') { ok = true; tries = 0; onState && onState('open'); clearInterval(hb); hb = setInterval(() => { try { if (ws.readyState === 1) ws.send('{"type":"HEARTBEAT"}'); } catch (x) {} }, 5000); }
      else if (m.type === 'ID-TAKEN') { onState && onState('taken'); }
      else if ((m.type === 'OFFER' || m.type === 'ANSWER' || m.type === 'CANDIDATE') && m.payload) onMsg(m.src, m.payload); };
    ws.onclose = () => { ok = false; clearInterval(hb); onState && onState('closed'); if (!closed && ++tries < 30) setTimeout(open, 2500); };
    ws.onerror = () => {};
  }
  open();
  // the cloud server checks the shape of what it forwards: our envelope rides as a PeerJS "CANDIDATE" message
  return { send(dst, payload) { if (!ok || ws.readyState !== 1) return false; ws.send(JSON.stringify({ type: 'CANDIDATE', dst, payload: Object.assign({ candidate: { candidate: 'x' }, type: 'data', connectionId: 'dc_f1d' }, payload) })); return true; }, get ok() { return ok; }, close() { closed = true; clearInterval(hb); try { ws.close(); } catch (e) {} } };
}

// ---------- the link ----------
// role 'host' waits in room CODE and takes up to opt.max guests (s26: star topology, one WebRTC connection per guest, all
// signalled through the same brokers); role 'guest' knocks. Events: onStatus(text, kind), onOpen(mode, was, peerId),
// onMsg(obj, peerId), onBin(Uint8Array, peerId). A guest's only peer is 'h' (the host).
class Peer {
  constructor(id, sess) { this.id = id; this.sess = sess; this.pc = null; this.dcR = null; this.dcU = null; this.mode = null; this.iceQ = []; this.lastIn = 0; this.t0 = Date.now(); this.relayIn = false; this.p2pT = null; this.stats = { sent: 0, recv: 0, bytesOut: 0, bytesIn: 0 }; }
  get connected() { return this.mode === 'p2p' || this.mode === 'relay'; }
}
class Link {
  constructor(role, code, h, opt) { this.role = role; this.code = code.toLowerCase(); this.h = h; this.max = Math.max(1, (opt && opt.max) || 1); this.locked = null; this.me = role === 'host' ? 'h' : 'g' + rid(6); this.peers = new Map(); this.seen = new Set(); this.stats = { sent: 0, recv: 0, bytesOut: 0, bytesIn: 0 }; this.closed = false; this.sess = null; this.start(); }
  /* the guest's view of its one peer (the host), kept under the old names */
  get hp() { return this.role === 'guest' ? this.peers.get('h') || null : null; }
  get mode() { if (this.role === 'guest') { const p = this.hp; return p ? p.mode : null; } let m = null; for (const p of this.peers.values()) { if (p.mode === 'relay') return 'relay'; if (p.mode === 'p2p') m = 'p2p'; else if (!m && p.mode) m = p.mode; } return m; }
  get peer() { const ids = this.peerIds(); return ids[0] || null; }
  peerIds(all) { return [...this.peers.values()].filter(p => all || p.connected).map(p => p.id); }
  modeOf(id) { const p = this.peers.get(id); return p ? p.mode : null; }
  start() {
    const tp = TOPIC + this.code + '/' + this.me;
    this.mq = []; (window.__f1NoMQ ? [] : MQTT.slice(0, 1)).forEach(u => this.mq.push(mqttConnect(u, 'f1d' + rid(10), tp, (t, d) => this.onRelay(d), s => this.sig('mqtt', s))));
    this.pj = window.__f1NoPJ ? { send() { return false; }, ok: false, close() {} } : peerjsConnect('f1drive-' + this.code + '-' + this.me, (src, p) => this.onSig(p, 'peerjs'), s => { if (s === 'taken' && this.role === 'host') this.h.onStatus && this.h.onStatus('That room code is already in use. Making a new one…', 'taken'); this.sig('peerjs', s); });
    if (this.role === 'guest') { this.knockT = setInterval(() => this.knock(), 1500); setTimeout(() => this.knock(), 300); }
  }
  sig(which, s) { this.h.onSig && this.h.onSig(which, s); }
  /* signalling envelope: { k, from, sess, id, ... } sent through BOTH brokers; duplicates are dropped by id */
  sendSig(o, p) { const to = this.role === 'host' ? (p && p.id) : 'h'; if (!to) return; o.sess = this.role === 'host' ? p.sess : this.sess; this.sendTo(to, o); }
  sendTo(peer, o) { o.from = this.me; o.id = rid(8); this.pj.send('f1drive-' + this.code + '-' + peer, o); const b = te.encode(JSON.stringify(o)), u = new Uint8Array(1 + b.length); u[0] = 0x53; u.set(b, 1); this.mq.forEach(m => m.pub(TOPIC + this.code + '/' + peer, u)); }
  knock() { const p = this.hp; if (this.closed || (p && p.mode && p.mode !== 'connecting')) { clearInterval(this.knockT); return; } this.sess = this.sess || rid(6); this.sendSig({ k: 'knock' }); }
  /* relay frames: 0x53 signalling, 0x52 data (host -> guest, and an old guest -> host), 0x72 data tagged with the sender (s26 guest -> host) */
  onRelay(u) { if (!u.length) return; if (u[0] === 0x53) { let o; try { o = JSON.parse(td.decode(u.subarray(1))); } catch (e) { return; } this.onSig(o, 'mqtt'); return; }
    if (this.role === 'guest') { const p = this.hp; if (u[0] === 0x52 && p && (p.mode === 'relay' || p.relayIn)) this.inData(p, u.subarray(1)); return; }
    if (u[0] === 0x72) { const n = u[1] || 0, id = td.decode(u.subarray(2, 2 + n)), p = this.peers.get(id); if (p && (p.mode === 'relay' || p.relayIn)) this.inData(p, u.subarray(2 + n)); return; }
    if (u[0] === 0x52) { const rp = [...this.peers.values()].filter(p => p.mode === 'relay' || p.relayIn); if (rp.length === 1) this.inData(rp[0], u.subarray(1)); } }
  /* a seat in the room is taken by a peer that is connected, or connecting / heard from in the last 10 s */
  busy(p) { return p.mode && p.mode !== 'closed' && (p.connected || Date.now() - Math.max(p.lastIn || 0, p.t0) < 10000); }
  onSig(o, via) {
    if (!o || typeof o !== 'object' || !o.k || this.closed) return; if (o.id) { if (this.seen.has(o.id)) return; this.seen.add(o.id); if (this.seen.size > 800) this.seen = new Set([...this.seen].slice(-300)); }
    let p;
    if (this.role === 'host') {
      p = this.peers.get(o.from);
      if (o.k === 'knock') {
        if (!p) { if (this.locked) { this.sendTo(o.from, { k: 'full', why: this.locked }); return; }
          for (const q of [...this.peers.values()]) if (!this.busy(q)) this.dropPeer(q.id, true); /* a phone that went quiet gives its seat back */
          if (this.peers.size >= this.max) { this.sendTo(o.from, { k: 'full', n: this.max + 1 }); return; } }
        if (!p || p.sess !== o.sess) { if (p) this.killPC(p); p = new Peer(o.from, o.sess); this.peers.set(o.from, p); this.newPC(p); }
        this.sendSig({ k: 'hi' }, p); this.h.onStatus && this.h.onStatus('Friend found, connecting…', 'conn'); return; }
      if (!p || o.sess !== p.sess) return;
    } else { if (o.k === 'full') { this.h.onStatus && this.h.onStatus(o.why ? String(o.why).slice(0, 120) : 'That room is full (' + (o.n ? o.n + ' players' : 'two players') + ' max).', 'full'); return; } if (o.sess !== this.sess) return;
      p = this.hp;
      if (o.k === 'hi' && !(p && p.pc)) { if (!p) { p = new Peer('h', this.sess); this.peers.set('h', p); } clearInterval(this.knockT); this.knockT = setInterval(() => { const q = this.hp; if (q && q.mode === 'connecting' && !q.pc) this.knock(); }, 3000); this.h.onStatus && this.h.onStatus('Room found, connecting…', 'conn'); this.newPC(p); this.offer(p); }
      if (!p) return; }
    if (o.k === 'offer' && p.pc) { const pc = p.pc; pc.setRemoteDescription(o.sdp).then(() => pc.createAnswer()).then(a => pc.setLocalDescription(a)).then(() => this.sendSig({ k: 'answer', sdp: pc.localDescription }, p)).then(() => this.flushIce(p)).catch(e => console.warn('offer', e)); }
    else if (o.k === 'answer' && p.pc) p.pc.setRemoteDescription(o.sdp).then(() => this.flushIce(p)).catch(e => console.warn('answer', e));
    else if (o.k === 'ice' && p.pc) { if (p.pc.remoteDescription) p.pc.addIceCandidate(o.c).catch(() => {}); else p.iceQ.push(o.c); }
    else if (o.k === 'relay') { p.relayIn = true; if (p.mode !== 'p2p') this.useRelay(p); }
  }
  flushIce(p) { (p.iceQ || []).forEach(c => p.pc.addIceCandidate(c).catch(() => {})); p.iceQ = []; }
  killPC(p) { clearTimeout(p.p2pT); if (p.pc) try { p.pc.close(); } catch (e) {} p.pc = null; }
  newPC(p) { this.killPC(p);
    p.mode = 'connecting'; p.dcR = p.dcU = null; p.iceQ = [];
    const pc = p.pc = new RTCPeerConnection(window.__f1NoP2P ? { iceServers: [], iceTransportPolicy: 'relay' } : { iceServers: ICE }); /* __f1NoP2P: test hook that forces the relay path */
    pc.onicecandidate = e => { if (e.candidate) this.sendSig({ k: 'ice', c: e.candidate.toJSON() }, p); };
    pc.onconnectionstatechange = () => { const s = pc.connectionState; if (pc !== p.pc) return; if ((s === 'failed' || s === 'disconnected') && p.mode === 'p2p') { this.h.onStatus && this.h.onStatus('Direct link dropped, switching to the relay…', 'relay'); this.useRelay(p, true); } };
    pc.ondatachannel = e => this.wire(p, e.channel);
    if (this.role === 'guest') { this.wire(p, pc.createDataChannel('r', { ordered: true })); this.wire(p, pc.createDataChannel('u', { ordered: false, maxRetransmits: 0 })); }
    p.p2pT = setTimeout(() => { if (p.mode === 'connecting' && pc === p.pc) { this.sendSig({ k: 'relay' }, p); this.useRelay(p); } }, 9000); /* no direct path in 9 s: use the relay */
  }
  offer(p) { const pc = p.pc; pc.createOffer().then(o => pc.setLocalDescription(o)).then(() => this.sendSig({ k: 'offer', sdp: pc.localDescription }, p)).catch(e => console.warn('createOffer', e)); }
  wire(p, dc) { dc.binaryType = 'arraybuffer';
    if (dc.label === 'r') p.dcR = dc; else p.dcU = dc;
    dc.onopen = () => { if (p.dcR && p.dcR.readyState === 'open' && p.mode !== 'p2p' && this.peers.get(p.id) === p) { const was = p.mode; p.mode = 'p2p'; clearTimeout(p.p2pT); this.h.onOpen && this.h.onOpen('p2p', was, p.id); } };
    dc.onmessage = e => this.inData(p, typeof e.data === 'string' ? te.encode(e.data) : new Uint8Array(e.data));
    dc.onclose = () => { if (p.mode === 'p2p' && !this.closed && this.peers.get(p.id) === p) { this.useRelay(p, true); } };
  }
  useRelay(p, fromP2P) { if (this.closed || p.mode === 'relay' || p.mode === 'closed') return; const was = p.mode; p.mode = 'relay'; p.relayIn = true; if (this.role === 'guest') clearInterval(this.knockT); this.h.onOpen && this.h.onOpen('relay', was, p.id); }
  inData(p, u) { if (this.peers.get(p.id) !== p) return; p.lastIn = this.lastIn = Date.now(); p.stats.recv++; p.stats.bytesIn += u.length; this.stats.recv++; this.stats.bytesIn += u.length; if (u[0] === 0x7b) { let o; try { o = JSON.parse(td.decode(u)); } catch (e) { return; } this.h.onMsg && this.h.onMsg(o, p.id); } else this.h.onBin && this.h.onBin(u, p.id); }
  targets(to) { if (this.role === 'guest') { const p = this.hp; return p ? [p] : []; } if (to) { const p = this.peers.get(to); return p ? [p] : []; } return [...this.peers.values()].filter(p => p.connected); }
  /* reliable JSON (to: one guest; omitted: every guest). The JSON is made once. */
  send(o, to) { const s = typeof o === 'string' ? o : JSON.stringify(o); let ok = false, enc = null;
    for (const p of this.targets(to)) { this.stats.sent++; this.stats.bytesOut += s.length; p.stats.sent++; p.stats.bytesOut += s.length;
      if (p.mode === 'p2p' && p.dcR && p.dcR.readyState === 'open') { try { p.dcR.send(s); ok = true; continue; } catch (e) {} }
      if (this.relay(enc || (enc = te.encode(s)), p)) ok = true; }
    return ok; }
  /* state stream: unordered, unreliable */
  sendBin(u8, to) { let ok = false;
    for (const p of this.targets(to)) { this.stats.sent++; this.stats.bytesOut += u8.length; p.stats.sent++; p.stats.bytesOut += u8.length;
      if (p.mode === 'p2p' && p.dcU && p.dcU.readyState === 'open') { if (p.dcU.bufferedAmount > 64000) continue; try { p.dcU.send(u8); ok = true; continue; } catch (e) {} }
      if (this.relay(u8, p)) ok = true; }
    return ok; }
  relay(u8, p) { if (!p || p.mode !== 'relay') return false; let o;
    if (this.role === 'host') { o = new Uint8Array(u8.length + 1); o[0] = 0x52; o.set(u8, 1); return this.mq.some(m => m.pub(TOPIC + this.code + '/' + p.id, o)); }
    const id = te.encode(this.me); o = new Uint8Array(u8.length + 2 + id.length); o[0] = 0x72; o[1] = id.length; o.set(id, 2); o.set(u8, 2 + id.length); return this.mq.some(m => m.pub(TOPIC + this.code + '/h', o)); }
  get connected() { if (this.role === 'guest') { const p = this.hp; return !!(p && p.connected); } for (const p of this.peers.values()) if (p.connected) return true; return false; }
  /* host: forget one guest (he left, or never finished connecting) */
  dropPeer(id, quiet) { const p = this.peers.get(id); if (!p) return; if (!quiet && p.connected) { try { this.send({ t: 'bye' }, id); } catch (e) {} } p.mode = 'closed'; this.peers.delete(id); setTimeout(() => this.killPC(p), 300); }
  close() { if (this.closed) return; try { this.send({ t: 'bye' }); } catch (e) {} this.closed = true; clearInterval(this.knockT); const ps = [...this.peers.values()]; ps.forEach(p => { clearTimeout(p.p2pT); p.mode = 'closed'; }); setTimeout(() => { ps.forEach(p => { try { p.pc && p.pc.close(); } catch (e) {} }); this.mq.forEach(m => m.close()); this.pj.close(); }, 300); }
}
window.F1Net = { Link, rid, code: () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('') };
})();
