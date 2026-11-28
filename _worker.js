/* F1 Drive s31d3: the site's Worker. Every path outside /api/ is the static game, served unchanged from ASSETS.
   /api/ is the optional cloud save: an account is a username plus a 4-6 digit PIN (PBKDF2-SHA256 with a per-account random salt; the PIN is never stored),
   a sign-in returns a random token (only its SHA-256 is stored), and the save is one JSON blob per account in the DATA KV store.
   Every answer is HTTP 200 JSON with ok true/false (an app-level refusal is not a browser console error), Cache-Control no-store.
   KV keys: u:<name> account, t:<sha256(token)> session, s:<name> save blob, m:<name> save meta, rf:<ip> wrong-PIN count per IP, rc:<ip> sign-ups per IP. */
const ITER = 100000, MAX_BODY = 6 * 1024 * 1024, TOKEN_TTL = 400 * 86400;
const USER_RE = /^[a-z0-9_]{3,20}$/, PIN_RE = /^[0-9]{4,6}$/;
const LOCK_AFTER = 5, LOCK_BASE = 15 * 60 * 1000, LOCK_MAX = 24 * 3600 * 1000, IP_FAILS_HOUR = 30, IP_SIGNUPS_HOUR = 10;
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const unhex = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)));
const rand = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return hex(a); };
const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
async function pinHash(pin, saltHex, iter) {
  const k = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(saltHex), iterations: iter }, k, 256));
}
function same(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
const J = (o) => new Response(JSON.stringify(o), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const no = (error, extra) => J(Object.assign({ ok: false, error }, extra || {}));
const normUser = u => String(u || '').trim().toLowerCase();
const ipOf = req => req.headers.get('CF-Connecting-IP') || 'local';
async function body(req) {
  const len = +(req.headers.get('Content-Length') || 0); if (len > MAX_BODY) return null;
  const t = await req.text(); if (t.length > MAX_BODY) return null;
  try { return JSON.parse(t); } catch (e) { return null; }
}
async function count(kv, key, ttl) { const n = (+(await kv.get(key)) || 0) + 1; await kv.put(key, String(n), { expirationTtl: ttl }); return n; }
async function session(req, kv) {
  const a = req.headers.get('Authorization') || '', m = a.match(/^Bearer ([0-9a-f]{64})$/); if (!m) return null;
  const s = await kv.get('t:' + await sha(m[1]), 'json'); return s && s.u ? s : null;
}
async function newToken(kv, u) { const tok = rand(32); await kv.put('t:' + await sha(tok), JSON.stringify({ u, at: Date.now() }), { expirationTtl: TOKEN_TTL }); return tok; }
const meta = (kv, u) => kv.get('m:' + u, 'json');

async function api(req, env, path) {
  const kv = env.DATA; if (!kv) return no('storage_unavailable');
  const M = req.method;
  if (path === '/api/ping') return J({ ok: true, v: 's31d3' });
  if (path === '/api/account' && M === 'POST') { /* create an account */
    const b = await body(req); if (!b) return no('bad_request');
    const u = normUser(b.user), pin = String(b.pin || '');
    if (!USER_RE.test(u)) return no('bad_user'); if (!PIN_RE.test(pin)) return no('bad_pin');
    const ip = ipOf(req), rc = 'rc:' + ip;
    if ((+(await kv.get(rc)) || 0) >= IP_SIGNUPS_HOUR) return no('too_many', { retryIn: 3600 });
    if (await kv.get('u:' + u)) return no('taken');
    const salt = rand(16), hash = await pinHash(pin, salt, ITER);
    await kv.put('u:' + u, JSON.stringify({ salt, hash, iter: ITER, created: Date.now(), fails: 0, lockUntil: 0 }));
    await count(kv, rc, 3600);
    return J({ ok: true, user: u, token: await newToken(kv, u), meta: null });
  }
  if (path === '/api/signin' && M === 'POST') { /* sign in: wrong PINs are limited per account (5, then a lock that doubles from 15 min up to 24 h) and per IP (30 an hour) */
    const b = await body(req); if (!b) return no('bad_request');
    const u = normUser(b.user), pin = String(b.pin || ''), ip = ipOf(req), rf = 'rf:' + ip, now = Date.now();
    if (!USER_RE.test(u) || !PIN_RE.test(pin)) return no('wrong');
    if ((+(await kv.get(rf)) || 0) >= IP_FAILS_HOUR) return no('locked', { retryIn: 3600 });
    const a = await kv.get('u:' + u, 'json');
    if (!a) { await count(kv, rf, 3600); return no('wrong'); }
    if (a.lockUntil && a.lockUntil > now) return no('locked', { retryIn: Math.ceil((a.lockUntil - now) / 1000) });
    const h = await pinHash(pin, a.salt, a.iter || ITER);
    if (!same(h, a.hash)) {
      a.fails = (a.fails || 0) + 1; let left = LOCK_AFTER - (a.fails % LOCK_AFTER);
      if (a.fails % LOCK_AFTER === 0) { a.lockUntil = now + Math.min(LOCK_MAX, LOCK_BASE * Math.pow(2, a.fails / LOCK_AFTER - 1)); left = 0; }
      await kv.put('u:' + u, JSON.stringify(a)); await count(kv, rf, 3600);
      return left ? no('wrong', { left }) : no('locked', { retryIn: Math.ceil((a.lockUntil - now) / 1000) });
    }
    if (a.fails || a.lockUntil) { a.fails = 0; a.lockUntil = 0; await kv.put('u:' + u, JSON.stringify(a)); }
    return J({ ok: true, user: u, token: await newToken(kv, u), meta: await meta(kv, u) });
  }
  const s = await session(req, kv);
  if (!s) return no('signed_out');
  if (path === '/api/signout' && M === 'POST') { const m = (req.headers.get('Authorization') || '').slice(7); await kv.delete('t:' + await sha(m)); return J({ ok: true }); }
  if (path === '/api/meta' && M === 'GET') return J({ ok: true, user: s.u, meta: await meta(kv, s.u) });
  if (path === '/api/save' && M === 'GET') {
    const m = await meta(kv, s.u); if (!m) return J({ ok: true, user: s.u, meta: null, save: null });
    return J({ ok: true, user: s.u, meta: m, save: await kv.get('s:' + s.u, 'json') });
  }
  if (path === '/api/save' && (M === 'PUT' || M === 'POST')) { /* base = the cloud updatedAt the device last synced with; a newer cloud copy answers conflict unless force */
    const b = await body(req); if (!b || !b.save || typeof b.save.keys !== 'object' || !b.save.keys) return no('bad_request');
    const cur = await meta(kv, s.u);
    if (cur && !b.force && b.base !== cur.updatedAt) return no('conflict', { meta: cur });
    const now = Math.max(Date.now(), cur ? cur.updatedAt + 1 : 0), dev = String(b.save.device || '').slice(0, 40);
    const save = { v: 1, updatedAt: now, device: dev, savedAt: +b.save.savedAt || now, keys: b.save.keys };
    const txt = JSON.stringify(save), m = { updatedAt: now, device: dev, size: txt.length, n: Object.keys(b.save.keys).length };
    await kv.put('s:' + s.u, txt); await kv.put('m:' + s.u, JSON.stringify(m));
    return J({ ok: true, meta: m });
  }
  return no('not_found');
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      try { return await api(req, env, url.pathname); } catch (e) { return no('server_error'); }
    }
    return env.ASSETS.fetch(req);
  }
};
