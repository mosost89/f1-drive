/* s31d3: CLOUD SAVE (the player, Nov 10: "Can't you make like a sign in"). Optional: the game works exactly as before without it.
   An account is a name + a 4-6 digit PIN on this site's own /api/ (plain same-origin fetch, no popups, works in the Android app's WebView).
   The save is every f1d_* localStorage key (plus f1l-liveries-v1 / f1a-anthems-v1 if they ever exist as localStorage keys; today they are the
   service worker's livery / anthem download caches, which each device fills on its own). Sync state lives in f1s_* keys, which no save export carries.
   - push: after each session / race / weekend (the game stops running, or a race reaches its result), when the app goes to the background, and on reconnect.
     Only a changed save is sent, and only while no session is running. Offline: the push waits (f1s_pend) and goes out when the phone is back online.
   - pull: on open (and on return to the app): a newer cloud copy is loaded when this device has nothing unsynced; if both changed, the player chooses.
     A device signing in with its own save is always asked. Nothing is overwritten silently, and the local save is copied to a one-slot backup first.
   - every call times out (6 s, 15 s for the save itself) and fails silently; the game never waits on the network. */
(function () {
  const F = window.F1D || {}, $ = s => document.querySelector(s), esc = F.esc || (s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'));
  const K = { tok: 'f1s_tok', user: 'f1s_user', dev: 'f1s_dev', base: 'f1s_base', hash: 'f1s_hash', pend: 'f1s_pend', last: 'f1s_last', lt: 'f1s_lt', bak: 'f1s_bak' };
  const EXTRA = ['f1l-liveries-v1', 'f1a-anthems-v1'];
  /* keys a brand-new device writes by itself on its first open (migrations, version marks): a save made only of these counts as empty */
  const FRESH = /^f1d_(migHad24|mig[A-Za-z0-9_]*|trackRev|statsRules|laps|laps16|cam|mute|anthem)$/;
  const g = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const p = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, String(v)); } catch (e) {} };
  const dev = () => { let d = g(K.dev); if (!d) { d = 'd' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); p(K.dev, d); } return d; };
  function collect() { const o = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && (k.indexOf('f1d_') === 0 || EXTRA.includes(k))) o[k] = localStorage.getItem(k); } } catch (e) {} return o; }
  function hashOf(o) { const ks = Object.keys(o).sort(); let h1 = 0x811c9dc5, h2 = 0x01000193 ^ ks.length; for (const k of ks) { const s = k + '\u0001' + o[k] + '\u0002'; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = Math.imul(h2 ^ c, 2246822519) + 1; } } return (h1 >>> 0).toString(36) + '.' + (h2 >>> 0).toString(36) + '.' + ks.length; }
  const empty = o => !Object.keys(o).some(k => !FRESH.test(k) && !/^(\{\}|\[\]|null|""|0)$/.test(o[k]));
  const signed = () => !!(g(K.tok) && g(K.user));
  const busy = () => { const G = F.Game; return !!(G && G.running && G.phase !== 'done'); };
  const online = () => navigator.onLine !== false;
  /* the local change clock: when the save last changed on this device (seen at each check) */
  function localNow() { const o = collect(), h = hashOf(o), s = g('f1s_seen'); if (h !== s) { p('f1s_seen', h); if (s) p(K.lt, Date.now()); } return { o, h }; } /* the first look only marks the save as seen: its age is unknown */
  async function call(path, opt, ms) {
    if (!online() || !window.fetch) return { ok: false, error: 'offline' };
    const ac = window.AbortController ? new AbortController() : null, t = setTimeout(() => ac && ac.abort(), ms || 6000);
    try {
      const h = { 'Content-Type': 'application/json' }, tok = g(K.tok); if (tok) h.Authorization = 'Bearer ' + tok;
      const r = await fetch(path, Object.assign({ cache: 'no-store', credentials: 'same-origin', headers: h, signal: ac ? ac.signal : undefined }, opt || {}));
      const j = await r.json(); if (j && j.error === 'signed_out' && g(K.tok)) signOutLocal(); return j || { ok: false, error: 'net' };
    } catch (e) { return { ok: false, error: 'net' }; } finally { clearTimeout(t); }
  }
  /* one-slot local backup, kept before any overwrite of this device's save (Cache Storage: no localStorage room is taken; localStorage if no caches) */
  const BK = 'f1s-backup', BKU = './__f1s_backup.json';
  async function backup(o) {
    const rec = JSON.stringify({ at: Date.now(), keys: o || collect() });
    try { if (window.caches) { const c = await caches.open(BK); await c.put(BKU, new Response(rec, { headers: { 'Content-Type': 'application/json' } })); p(K.bak, Date.now()); return true; } } catch (e) {}
    try { localStorage.setItem('f1s_bakdata', rec); p(K.bak, Date.now()); return true; } catch (e) { return false; }
  }
  async function readBackup() {
    try { if (window.caches) { const c = await caches.open(BK), r = await c.match(BKU); if (r) return await r.json(); } } catch (e) {}
    try { const t = localStorage.getItem('f1s_bakdata'); return t ? JSON.parse(t) : null; } catch (e) { return null; }
  }
  /* replace this device's f1d_* save with keys (after a backup), then reload so every screen reads it */
  async function apply(keys, m, why) {
    if (!(await backup())) return false;
    const cur = collect(); Object.keys(cur).forEach(k => { if (!(k in keys)) p(k, null); });
    try { Object.keys(keys).forEach(k => { if (k.indexOf('f1d_') === 0 || EXTRA.includes(k)) localStorage.setItem(k, keys[k]); }); }
    catch (e) { /* storage full: put the old save back from the copy just taken */ const b = await readBackup(); if (b && b.keys) { Object.keys(collect()).forEach(k => p(k, null)); Object.keys(b.keys).forEach(k => p(k, b.keys[k])); } return false; }
    const h = hashOf(collect()); p(K.hash, h); p('f1s_seen', h); p(K.lt, Date.now()); if (m) { p(K.base, m.updatedAt); p(K.last, Date.now()); } p(K.pend, null);
    try { sessionStorage.setItem('f1s_note', why || 'cloud'); } catch (e) {}
    location.reload(); return true;
  }
  let pushing = false;
  async function push(force) {
    if (!signed()) return { ok: false };
    if (busy()) { p(K.pend, 1); return { ok: false, error: 'busy' }; }
    const { o, h } = localNow();
    if (!force && h === g(K.hash) && g(K.base)) { p(K.pend, null); return { ok: true, same: true }; }
    if (!online()) { p(K.pend, 1); paint(); return { ok: false, error: 'offline' }; }
    if (pushing) return { ok: false, error: 'busy' }; pushing = true;
    try {
      const base = g(K.base) ? +g(K.base) : null;
      const r = await call('/api/save', { method: 'PUT', body: JSON.stringify({ base, force: !!force, save: { device: dev(), savedAt: +g(K.lt) || Date.now(), keys: o } }) }, 15000);
      if (r.ok && r.meta) { p(K.base, r.meta.updatedAt); p(K.hash, h); p(K.pend, null); p(K.last, Date.now()); }
      else if (r.error === 'conflict') { p(K.pend, null); conflictFlow(r.meta); }
      else if (signed()) p(K.pend, 1);
      paint(); return r;
    } finally { pushing = false; }
  }
  let checking = false, lastCheck = 0, recheck = false;
  /* on open / on return: compare the cloud copy with what this device last synced */
  async function check(opts) {
    opts = opts || {};
    if (!signed() || !online() || checking) return; if (!opts.now && Date.now() - lastCheck < 20000) return;
    if (busy()) return; if (!$('#home.active')) { recheck = true; return; } /* a cloud copy is only loaded on the home screen, never in the middle of a menu or a weekend */
    recheck = false; checking = true; lastCheck = Date.now();
    try {
      const r = await call('/api/meta'); if (!r.ok) return;
      const m = r.meta, { o, h } = localNow(), base = g(K.base) ? +g(K.base) : null, dirty = h !== g(K.hash);
      if (!m) { if (!empty(o)) await push(true); else { p(K.base, null); } return; }
      if (base === m.updatedAt) { if (dirty || g(K.pend)) await push(false); else p(K.last, Date.now()); paint(); return; }
      /* the cloud has a copy this device has not seen */
      if (empty(o) || (base != null && !dirty)) { const s = await call('/api/save', { method: 'GET' }, 15000); if (s.ok && s.save && s.meta) { if (hashOf(s.save.keys) === h) { p(K.base, s.meta.updatedAt); p(K.hash, h); paint(); return; } if (empty(s.save.keys) && !empty(o)) { conflictFlow(m); return; } /* an empty cloud copy never replaces a real save on its own */ if (!busy()) await apply(s.save.keys, s.meta, 'pulled'); } return; }
      conflictFlow(m);
    } finally { checking = false; }
  }
  /* both this device and the cloud have a save that differs: ask (never overwrite silently) */
  let asking = false;
  async function conflictFlow(m) {
    if (asking || !m) return;
    if (busy() || !$('#home.active')) { setTimeout(() => conflictFlow(m), 5000); return; }
    const s = await call('/api/save', { method: 'GET' }, 15000); if (!s.ok || !s.save) return;
    const { o, h } = localNow(); if (hashOf(s.save.keys) === h) { p(K.base, s.meta.updatedAt); p(K.hash, h); paint(); return; }
    if (busy() || !$('#home.active')) { setTimeout(() => conflictFlow(m), 5000); return; }
    asking = true;
    const lt = +g(K.lt) || 0, cloudNewer = lt ? s.meta.updatedAt > lt : null, when = fmtDate(s.meta.updatedAt), el = ov();
    const sum = keys => { const c = (() => { try { return JSON.parse(keys.f1d_career || 'null'); } catch (e) { return null; } })(), ch = (() => { try { return JSON.parse(keys.f1d_champ || 'null'); } catch (e) { return null; } })(), se = (() => { try { return JSON.parse(keys.f1d_seasons || '[]'); } catch (e) { return []; } })();
      const bits = []; if (c && c.year) bits.push('career ' + c.year + (c.season ? ' (season ' + c.season + ')' : '')); if (ch && ch.races && ch.races.length) bits.push('championship ' + Math.min(ch.races.length, (ch.results || []).length) + '/' + ch.races.length + ' races'); if (Array.isArray(se) && se.length) bits.push(se.length + ' season' + (se.length > 1 ? 's' : '') + ' in archive');
      return bits.length ? bits.join(' · ') : Object.keys(keys).length + ' saved items'; };
    el.innerHTML = `<div class="chbox sybox"><h3>☁️ CLOUD SAVE</h3><p class="chline sy-q">${cloudNewer === false ? `Use cloud save (from ${esc(when)}) or keep this device's (newer)?` : cloudNewer ? `Use cloud save (newer, from ${esc(when)}) or keep this device's?` : `Use cloud save (from ${esc(when)}) or keep this device's?`}</p>
      <div class="sy-two"><div class="sy-opt"><b>CLOUD</b><small>${esc(when)}${s.meta.device === dev() ? ' · this device' : ' · other device'}</small><small>${esc(sum(s.save.keys))}</small></div>
      <div class="sy-opt"><b>THIS DEVICE</b><small>${lt ? esc(fmtDate(lt)) : 'not synced yet'}</small><small>${esc(sum(o))}</small></div></div>
      <div class="chbtns sy-btns"><button class="btn primary" id="syUseCloud" type="button">USE CLOUD SAVE</button><button class="btn" id="syKeep" type="button">KEEP THIS DEVICE'S</button></div>
      <p class="chsmall">The save you don't pick is kept as a backup on this device (Account → Restore backup).</p></div>`;
    el.classList.add('on');
    el.querySelector('#syUseCloud').onclick = async () => { el.querySelector('.sy-btns').innerHTML = '<small>Loading the cloud save…</small>'; const ok = await apply(s.save.keys, s.meta, 'cloud'); if (!ok) { asking = false; close(); } };
    el.querySelector('#syKeep').onclick = async () => { el.querySelector('.sy-btns').innerHTML = '<small>Saving this device\'s save to the cloud…</small>'; await backupCloud(s.save); p(K.base, s.meta.updatedAt); await push(true); asking = false; close(); };
  }
  /* "keep this device's": the cloud copy being replaced goes into the one backup slot, so it can still be restored here */
  async function backupCloud(save) { return backup(save.keys); }
  const fmtDate = t => { try { const d = new Date(+t); return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ', ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); } catch (e) { return String(new Date(+t)); } };
  function ov() { let el = $('#syOv'); if (!el) { el = document.createElement('div'); el.className = 'chov syov'; el.id = 'syOv'; (document.getElementById('app') || document.body).appendChild(el); } return el; }
  function close() { const el = $('#syOv'); if (el) { el.classList.remove('on'); el.innerHTML = ''; } }
  function signOutLocal() { p(K.tok, null); p(K.user, null); p(K.base, null); p(K.hash, null); p(K.pend, null); p(K.last, null); paint(); }
  /* the home-screen chip */
  function paint() {
    const b = $('#syBtn'); if (!b) return; const on = signed(), u = g(K.user) || '';
    b.classList.toggle('sy-on', on); b.classList.toggle('sy-pend', on && !!g(K.pend));
    b.querySelector('.hm-cl').textContent = on ? u : 'Sign in'; b.setAttribute('aria-label', on ? 'Account: ' + u : 'Sign in to sync your save');
    fit();
  }
  function fit() { /* on a narrow screen the chips would reach the logo: this chip drops its label first, then (as before) STANDINGS, then the season label */
    const b = $('#syBtn'), t = document.querySelector('#home .hm-top'), r = document.querySelector('#home .hm-chips'), hs = $('#hmStand'), hm = $('#home'); if (!b || !t || !r || !hs || !$('#home.active')) return;
    const over = () => r.getBoundingClientRect().left < t.getBoundingClientRect().right + 6;
    b.classList.remove('tight'); hs.classList.remove('tight'); hm.classList.remove('hm-st2');
    if (over()) b.classList.add('tight'); if (over()) hs.classList.add('tight'); if (over()) hm.classList.add('hm-st2'); }
  async function panel(msg) {
    const el = ov(), on = signed(), u = g(K.user) || '', bak = +g(K.bak) || 0;
    if (!on) {
      el.innerHTML = `<div class="chbox sybox"><h3>☁️ SIGN IN</h3><p class="chsmall sy-why">Keep one save on your phone and tablet. Optional: the game plays the same without it, offline too.</p>
        <div class="sy-row"><label>NAME<input id="syUser" maxlength="20" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="3-20 letters or numbers"></label>
        <label>PIN<input id="syPin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="current-password" placeholder="4-6 digits"></label></div>
        <p class="cherr" id="syErr">${msg ? esc(msg) : ''}</p>
        <div class="chbtns sy-btns"><button class="btn primary" id="sySignIn" type="button">SIGN IN</button><button class="btn" id="syCreate" type="button">CREATE ACCOUNT</button><button class="btn" id="syClose" type="button">CLOSE</button></div>
        ${bak ? `<p class="chsmall"><button class="btn small" id="syRestore" type="button">RESTORE BACKUP</button> from ${esc(fmtDate(bak))}</p>` : ''}</div>`;
    } else {
      const pend = !!g(K.pend), last = +g(K.last) || 0;
      el.innerHTML = `<div class="chbox sybox"><h3>☁️ ACCOUNT</h3><p class="chline">Signed in as <b>${esc(u)}</b></p>
        <p class="chsmall" id="syState">${pend ? (online() ? 'Waiting to sync…' : 'Offline: your save will sync when you are back online.') : last ? 'Synced ' + esc(fmtDate(last)) : 'Not synced yet'}</p>
        <p class="cherr" id="syErr">${msg ? esc(msg) : ''}</p>
        <div class="chbtns sy-btns"><button class="btn primary" id="sySync" type="button">SYNC NOW</button><button class="btn" id="sySignOut" type="button">SIGN OUT</button><button class="btn" id="syClose" type="button">CLOSE</button></div>
        <p class="chsmall">Your save syncs on its own after each session and when you leave the app. Signing out keeps the save on this device.${bak ? ` <button class="btn small" id="syRestore" type="button">RESTORE BACKUP</button> from ${esc(fmtDate(bak))}` : ''}</p></div>`;
    }
    el.classList.add('on');
    const err = m => { const e = el.querySelector('#syErr'); if (e) e.textContent = m || ''; };
    const q = id => el.querySelector(id);
    q('#syClose').onclick = close;
    if (q('#syRestore')) q('#syRestore').onclick = async () => { const b = await readBackup(); if (!b || !b.keys) { err('No backup on this device.'); return; } if (busy()) return;
      const cur = collect(); await backup(cur); /* the restore swaps: the save it replaces becomes the backup */
      Object.keys(cur).forEach(k => p(k, null)); Object.keys(b.keys).forEach(k => p(k, b.keys[k])); p(K.lt, Date.now()); p('f1s_seen', null); try { sessionStorage.setItem('f1s_note', 'restored'); } catch (e) {} location.reload(); };
    if (!on) {
      const go = async (create) => {
        const user = (q('#syUser').value || '').trim().toLowerCase(), pin = (q('#syPin').value || '').trim();
        if (!/^[a-z0-9_]{3,20}$/.test(user)) { err('Name: 3-20 letters, numbers or _'); return; }
        if (!/^[0-9]{4,6}$/.test(pin)) { err('PIN: 4 to 6 digits'); return; }
        if (!online()) { err('You are offline. Sign in when you have internet.'); return; }
        err(''); const bs = q('.sy-btns'); bs.style.opacity = '.5'; bs.style.pointerEvents = 'none';
        const r = await call(create ? '/api/account' : '/api/signin', { method: 'POST', body: JSON.stringify({ user, pin }) });
        bs.style.opacity = ''; bs.style.pointerEvents = '';
        if (!r.ok) { err(({ taken: 'That name is taken. Pick another, or SIGN IN if it is yours.', wrong: 'Wrong name or PIN.' + (r.left ? ' ' + r.left + ' tr' + (r.left > 1 ? 'ies' : 'y') + ' left.' : ''), locked: 'Too many wrong PINs. Try again in ' + Math.max(1, Math.ceil((r.retryIn || 900) / 60)) + ' min.', too_many: 'Too many new accounts from here. Try later.', bad_user: 'Name: 3-20 letters, numbers or _', bad_pin: 'PIN: 4 to 6 digits', offline: 'You are offline.', net: 'No answer from the server. Try again in a moment.' })[r.error] || 'Could not sign in. Try again.'); return; }
        p(K.tok, r.token); p(K.user, r.user); p(K.base, null); p(K.hash, null); p(K.pend, null);
        paint(); close(); afterSignIn(r.meta);
      };
      q('#sySignIn').onclick = () => go(false); q('#syCreate').onclick = () => go(true);
      q('#syPin').addEventListener('keydown', e => { if (e.key === 'Enter') go(false); });
      setTimeout(() => { try { q('#syUser').focus({ preventScroll: true }); } catch (e) {} }, 50);
    } else {
      q('#sySync').onclick = async () => { const st = q('#syState'); if (st) st.textContent = 'Syncing…'; if (!online()) { if (st) st.textContent = 'Offline: your save will sync when you are back online.'; p(K.pend, 1); paint(); return; }
        const { h } = localNow(); if (h !== g(K.hash) || !g(K.base)) { const r = await push(false); if (!r.ok && r.error !== 'conflict' && st) st.textContent = r.error === 'busy' ? 'Finish the session first.' : 'No answer from the server. It will retry on its own.'; else if (r.ok && st) st.textContent = 'Synced ' + fmtDate(Date.now()); }
        else { await check({ now: true }); if (st && !asking) st.textContent = 'Synced ' + fmtDate(+g(K.last) || Date.now()); } };
      q('#sySignOut').onclick = async () => { if (online()) await call('/api/signout', { method: 'POST', body: '{}' }); signOutLocal(); panel('Signed out. Your save stays on this device.'); };
    }
  }
  /* first sign-in on this device */
  async function afterSignIn(m) {
    const { o, h } = localNow();
    if (!empty(o)) await backup(o); /* the first sign-in on a device always copies its save to the backup slot first */
    if (!m) { if (!empty(o)) await push(true); return; }
    if (empty(o)) { const s = await call('/api/save', { method: 'GET' }, 15000); if (s.ok && s.save) await apply(s.save.keys, s.meta, 'pulled'); return; }
    conflictFlow(m);
  }
  /* triggers */
  let wasRun = false;
  setInterval(() => { const G = F.Game, run = !!(G && G.running && G.phase !== 'done');
    if (wasRun && !run) setTimeout(() => { if (signed()) push(false); else localNow(); }, 1500); /* a session / race / weekend just ended */
    wasRun = run; if (!run && signed() && g(K.pend) && online()) push(false); if (recheck && !run && signed() && $('#home.active')) check({ now: true }); }, 2000);
  document.addEventListener('visibilitychange', () => { if (!signed()) { if (document.hidden) localNow(); return; } if (document.hidden) push(false); else setTimeout(() => check(), 800); });
  window.addEventListener('pagehide', () => { if (signed()) push(false); });
  window.addEventListener('online', () => { if (signed()) setTimeout(() => { if (g(K.pend)) push(false); else check({ now: true }); }, 1000); });
  window.addEventListener('offline', paint);
  window.addEventListener('resize', () => setTimeout(fit, 120)); window.addEventListener('orientationchange', () => setTimeout(fit, 400));
  const btn = $('#syBtn'); if (btn) btn.addEventListener('click', () => panel());
  paint(); setTimeout(fit, 900); setTimeout(() => { if (!signed()) localNow(); }, 3000); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(fit, 50)).catch(() => {});
  try { const n = sessionStorage.getItem('f1s_note'); if (n) sessionStorage.removeItem('f1s_note'); } catch (e) {}
  if (signed()) setTimeout(() => check({ now: true }), 1200);
  window.F1Sync = { push, check, panel, collect, hashOf, signed, readBackup };
})();
