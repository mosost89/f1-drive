/* F1 Drive service worker. One cache per version: the game files are cached when this version installs and the old version's cache is deleted when it takes over.
   s25f: join.html (invite landing) is never touched by the worker.
   index.html, every navigation and version.json: network first (so the auto-update always sees a new version), cache when offline.
   everything else: this version's cache first (every file URL carries ?v=<version>, so a new version's files never come from an old cache). */
const VER = 's31ea';
const CACHE = 'f1d-' + VER;
const ASSETS = ["./", "manifest.webmanifest", "version.json", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png", "leaflet.css?v=s31ea", "leaflet.js?v=s31ea", "style.css?v=s31ea", "tracks.js?v=s31ea", "flags.js?v=s31ea", "classic.js?v=s31ea", "game.js?v=s31ea", "champ.js?v=s31ea", "archive.js?v=s31ea", "sound.js?v=s31ea", "snd/eng26.wav?v=s31ea", "radio.js?v=s31ea", "three.module.min.js?v=s31ea", "car3d.js?v=s31ea", "garage3d.js?v=s31ea", "classic3d.js?v=s31ea", "helmetdesigner.js?v=s31ea", "helmet3d.js?v=s31ea", "crew3d.js?v=s31ea", "track3d.js?v=s31ea", "view3d.js?v=s31ea", "podium.js?v=s31ea", "trophies.js?v=s31ea", "tdesign.js?v=s31ea", "troom.js?v=s31ea", "title.js?v=s31ea", "chal.js?v=s31ea", "net.js?v=s31ea", "mp.js?v=s31ea", "credits.html", "drivers.js?v=s31ea", "menu.js?v=s31ea", "career.js?v=s31ea", "sync.js?v=s31ea", "weekend.js?v=s31ea", "tyres.js?v=s31ea", "night3d.js?v=s31ea", "fonts/tw-400-normal.woff2", "fonts/tw-700-normal.woff2", "fonts/tw-900-normal.woff2", "fonts/tw-700-italic.woff2"];
/* s23g: podium anthems live in their own cache that survives version updates (not prefixed f1d-), filled in the background so the game install never waits on it */
const ACACHE = 'f1a-anthems-v1';
const ANTHEMS = ["AR", "AT", "AU", "BR", "CA", "DE", "ES", "FI", "FR", "GB", "IL", "IT", "MC", "MX", "NL", "NZ", "TH", "US"].map(n => 'anthems/v1/' + n + '.mp3');
function cacheAnthems() { return caches.open(ACACHE).then(c => Promise.all(ANTHEMS.map(u => c.match(u).then(h => h || fetch(u, { cache: 'reload' }).then(r => { if (r && r.ok) return c.put(u, r); }).catch(() => {}))))).catch(() => {}); }
/* s24a: photo liveries (WebP side atlases, ~60–120 KB per team) — own cache, lazily filled the first time a team's car is drawn, kept across versions */
const LCACHE = 'f1l-liveries-v1';
function livReq(req) { return caches.open(LCACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(r => { if (r && r.ok && r.type === 'basic') c.put(req, r.clone()); return r; }))).catch(() => fetch(req)); }
function anthemReq(req) { return caches.open(ACACHE).then(c => c.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => { if (r && r.ok && r.type === 'basic') c.put(req, r.clone()); return r; }))); }
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('f1d-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'SKIP_WAITING' || (e.data && e.data.type === 'SKIP_WAITING')) { self.skipWaiting(); return; } /* s25f: the page's bootstrap asks a waiting worker to take over */ if (e.data === 'version') e.source && e.source.postMessage({ sw: VER }); if (e.data === 'anthems') e.waitUntil(cacheAnthems()); });
const clean = r => r && r.redirected ? r.blob().then(b => new Response(b, { status: r.status, statusText: r.statusText, headers: r.headers })) : r;
/* s25f: every navigation (any mode 'navigate' request: '/', '/?v=…', '/?join=…', '/#room=…', credits) goes to the network first.
   Only the game page itself ('/' or index.html, any query) is stored as the offline copy; before s25f a credits visit could overwrite it.
   The cached copy is used when the network fails, or after 6 s of no answer for a plain open; an invite open (?room= / ?join=) waits for the network (12 s) so it never lands on an old copy.
   A cached page is never older than this worker's own version, and its inline bootstrap reloads onto anything newer. */
function isShell(u) { const p = u.pathname; return p === '/' || p.endsWith('/') || p.endsWith('/index.html'); }
function page(req) {
  const u = new URL(req.url), shell = isShell(u), invite = /[?&](room|join)=/.test(u.search);
  const net = fetch(req.url, { cache: 'no-store', credentials: 'same-origin' }).then(clean).then(r => { if (r && r.ok && shell) { const cp = r.clone(); caches.open(CACHE).then(c => c.put('./', cp)); } return r; });
  return caches.open(CACHE).then(c => shell ? c.match('./') : c.match(req, { ignoreSearch: true })).then(cached => {
    if (!cached) return net;
    const slow = new Promise(res => setTimeout(() => res(cached), invite ? 12000 : 6000));
    return Promise.race([net.catch(() => cached), slow]);
  });
}
function version(req) {
  return fetch(req.url, { cache: 'no-store' }).then(r => { if (r && r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put('version.json', cp)); } return r; })
    .catch(() => caches.open(CACHE).then(c => c.match('version.json')).then(r => r || new Response(JSON.stringify({ v: VER }), { headers: { 'Content-Type': 'application/json' } })));
}
function asset(req) {
  return caches.open(CACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(r => { if (r && r.ok && r.type === 'basic') c.put(req, r.clone()); return r; })
    .catch(err => c.match(req, { ignoreSearch: true }).then(r => { if (r) return r; throw err; }))));
}
// map / satellite tiles need the internet. With no connection, answer with a blank tile (no error in the game) and tell the game to race on grass.
const TILE_HOSTS = ['tile.openstreetmap.org', 'server.arcgisonline.com'];
const BLANK = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), ch => ch.charCodeAt(0));
let downTold = 0;
function tile(req) {
  return fetch(req).catch(() => {
    const now = Date.now(); if (now - downTold > 3000) { downTold = now; self.clients.matchAll().then(cs => cs.forEach(c => c.postMessage({ type: 'net-down' }))); }
    return new Response(BLANK, { headers: { 'Content-Type': 'image/png', 'Access-Control-Allow-Origin': '*' } });
  });
}
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (TILE_HOSTS.includes(u.hostname)) { e.respondWith(tile(req)); return; }
  if (u.origin !== self.location.origin) return; // search, routing: straight to the internet
  const p = u.pathname;
  if (p === '/api' || p.startsWith('/api/')) return; /* s31d3: the cloud save API is network only, never cached or answered by the worker */
  if (p.endsWith('/join.html') || p.endsWith('/join')) return; /* s25f: the invite landing page is never cached or answered by the worker */
  if (req.mode === 'navigate' || p === '/' || p.endsWith('/index.html')) { e.respondWith(page(req)); return; }
  if (p.endsWith('/version.json')) { e.respondWith(version(req)); return; }
  if (p.endsWith('/sw.js')) return;
  if (p.indexOf('/anthems/') >= 0) { e.respondWith(anthemReq(req)); return; }
  if (p.indexOf('/liv/') >= 0) { e.respondWith(livReq(req)); return; }
  e.respondWith(asset(req));
});
