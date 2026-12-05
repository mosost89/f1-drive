// F1 Drive — team radio (engineer messages, quick replies) and team orders. Reads the game state; never drives the car.
(() => {
'use strict';
const F = window.F1D, $ = s => document.querySelector(s), esc = F.esc;
const ENG = { mclaren: 'Will', ferrari: 'Bryan', redbull: 'GP', mercedes: 'Marcus', aston: 'Andrew', alpine: 'Stuart', williams: 'Gaetan', rb: 'Pierre', haas: 'Laura', audi: 'Steve', cadillac: 'Gary' };
function towerGap(G, c) { try { const S = G.standings(), lead = S[0]; if (c === lead) return 0; if (c.finished || c.dnf || !G.cpTimes) return null; const lt = G.cpTimes[c.cpK]; if (lt == null || c.cpT == null) return null; if (lead.lap * G.T.N + lead.prog - (c.lap * G.T.N + c.prog) >= G.T.N) return null; return Math.round(Math.max(0, c.cpT - lt) * 10) / 10; } catch (e) { return null; } } // s23e: the gap exactly as the timing tower shows it (to the leader, 0.1 s)
const AGE = new WeakMap(); /* s29g: the lap each car's current tyres went on (for sets without l0) */
function avgV(G) { const T = G.T; return Math.max(20, (T.N * (T.step || 2)) / (G.refLap || 60)); } // s23e
// s23e: the championship reason for a swap — only in the second half of the season, only when one of the two is clearly the team's contender and the other is out of it
function champReason(G, P, mate) { try { if (!G.champ || !window.Champ || !window.Champ.get) return null; const c = window.Champ.get(); if (!c || c.over || !c.pts) return null;
  const total = (c.races || []).length, round = (c.i | 0) + 1; if (!total || round <= total / 2) return null;
  const myKey = c.me ? 'ME' : (P.realCode || P.code), mine = c.pts[myKey] || 0, his = c.pts[mate.code] || 0, lead = Math.max(0, ...Object.values(c.pts).map(x => +x || 0)), left = (total - round + 1) * 26;
  const inFight = p => lead - p <= left * 0.6, out = (p, other) => lead - p > left || other - p > Math.max(25, other * 0.35);
  if (inFight(mine) && out(his, mine)) return 'me'; if (inFight(his) && out(mine, his)) return 'mate'; return null; } catch (e) { return null; } }
const R = window.Radio = {
  s28r: 1, /* s28r: the tyre-rule briefing, reminders and last calls live here (tyres.js TS.radio stands down) */
  lastT: -99, until: 0, q: [], order: null, cool: 0, G: null,
  reset(G) { this.G = G; this.lastT = -99; this.lastInfo = -99; this.order = null; this.cool = 0; this.tw = 0; this.bb = 0; this.lapSeen = 0; this.tl = 0; this.blue = false; this.hold = false; this.seen = {}; this.st = null; this.log = []; this.pend = []; this.hide(); this.vStop(); clearTimeout(this._mT); { const m = $('#radioMenu'); if (m) m.classList.remove('on'); document.body.classList.remove('rm-on'); } },
  on() { return F.state.radio !== false; },
  /* s28r (the player: "he should give me more information about everything and don't make it go away fast ... 10-15 seconds", "only real stuff"):
     every message stays 12 s (fades at the end), at most 2 on screen (a third pushes the oldest out), priority messages (force / prio) always go out, info
     messages at most one every 22 s, the same line never twice within its repeat window, and every message is logged (Radio.log: lap, time, text, reason). */
  say(text, o) { o = o || {}; const G = F.Game; if (!this.on() || !G || !G.running) return false; const now = G.time || 0, prio = o.prio != null ? o.prio : (o.force ? 1 : 0);
    if (!this.seen) this.seen = {}; if (!this.log) this.log = []; if (!this.pend) this.pend = [];
    if (!prio && ((!o.bat && now - (this.lastInfo == null ? -99 : this.lastInfo) < 22) || now - this.lastT < (o.bat ? 7 : 6))) return false; /* s33y: battle chatter (o.bat) skips the 22 s info bucket, keeps the 7 s gap */
    const key = o.key || text; if (!o.me && this.seen[key] != null && now - this.seen[key] < (o.rep || 90)) return false;
    if (G.red && o.opts && o.opts[0] === 'BOX NOW') return false; /* s29q: no strategy box prompt under a red flag */
    const el = $('#radioBox'); if (!el) return false;
    if (!o.opts && $('#pitPick') && $('#pitPick').classList.contains('on')) { if (prio) this.pend.push([text, o]); return false; } /* don't cover the tyre picker (a priority message waits for it to close) */
    this.seen[key] = now; this.lastT = now; if (!prio && !o.bat) this.lastInfo = now;
    const t = G.team, tcol = o.tc || t.c1; el.style.setProperty('--tc', tcol === '#151515' ? '#666' : tcol);
    const id = 'rc' + (this.nid = (this.nid || 0) + 1), card = document.createElement('div'); card.className = 'rcard' + (o.cls ? ' ' + o.cls : ''); card.id = id;
    card.innerHTML = `<div class="rh">📻 ${o.hdr ? esc(o.hdr) : `RADIO <span>${esc(ENG[t.id] || 'Engineer')} · ${esc(t.name)}</span>`}</div><div class="rt">${o.me ? '<b>YOU:</b> ' : ''}${esc(text)}</div>` + (o.opts ? `<div class="ro">${o.opts.map((x, k) => `<button data-k="${k}">${esc(x)}</button>`).join('')}</div>` : '');
    card._cb = o.cb || null; card._box = !!(o.opts && o.opts[0] === 'BOX NOW'); const cards = [...el.querySelectorAll('.rcard')];
    while (cards.length >= 2) { const old = cards.find(c => !c._cb) || cards[0]; cards.splice(cards.indexOf(old), 1); this.drop(old, true); }
    el.appendChild(card); el.classList.toggle('rq', G.session === 'quali'); el.classList.add('on');
    const life = o.life || 12000; card._t1 = setTimeout(() => card.classList.add('fade'), life - 900); card._t2 = setTimeout(() => this.drop(card), life);
    this.log.push({ lap: G.player ? G.player.lap : 0, t: Math.round(now * 10) / 10, text: (o.me ? 'YOU: ' : '') + text, why: o.why || (prio ? 'event' : 'info'), prio, data: o.data || null });
    if (!o.me || o.voice) this.speak(text, prio, !!o.me); /* s30x: his own box request is spoken too (a different voice pitch) */
    if (window.Sfx && window.Sfx.radio) try { window.Sfx.radio(); } catch (e) {}
    return true; },
  /* s30w (the player, Nov 9: "add a voice so I don't have to read it while fighting on track"): every engineer line is also spoken (Web Speech, en-GB when the phone
     has it, a little quick, radio volume), one at a time: a line waits for the one speaking, a line older than 6 s is dropped, at most 2 wait. Settings: Radio voice (f1d_voice).
     iOS only speaks after a tap, so the first tap anywhere primes it (an empty utterance). */
  thOn() { try { return !!(window.F1D_thumbOn && window.F1D_thumbOn()); } catch (e) { return false; } }, /* s30z: the voice + thumb RADIO only where the game says (PRO, or every level with THUMB_ALL_LEVELS) */
  vOn() { return this.thOn() && F.state.voice !== false && !this.sndOff() && !!window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function'; },
  /* s30z: the top sound button (f1d_mute, Sfx.muted) silences the engineer too; the radio cards still show */
  sndOff() { try { if (window.Sfx && typeof window.Sfx.muted === 'boolean') return window.Sfx.muted; return localStorage.getItem('f1d_mute') === '1'; } catch (e) { return false; } },
  vPrime() { try { if (this.vOn()) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.onend = u.onerror = () => { if (this._vBusy || !this.vOn()) return; const now = Date.now(); this.vq = (this.vq || []).filter(x => now - x.t < 6000); const n = this.vq.shift(); if (n) this.vSay(n.text, n.me); }; speechSynthesis.speak(u); this._primed = true; } } catch (e) {} }, /* a line that arrives while the silent primer plays follows it */
  vPick() { try { if (this._v !== undefined && this._vN === speechSynthesis.getVoices().length) return this._v; const vs = speechSynthesis.getVoices(); this._vN = vs.length; this._v = vs.find(v => /en-GB/i.test(v.lang) && /Daniel|Arthur|Male|Google UK English Male/i.test(v.name)) || vs.find(v => /en-GB/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null; return this._v; } catch (e) { return null; } },
  vText(t) { return String(t).replace(/\bP(\d+)/g, 'P $1').replace(/(\d)\s?s\b/g, '$1 seconds').replace(/→/g, ' then ').replace(/\bSC\b/g, 'safety car').replace(/\bVSC\b/g, 'virtual safety car').replace(/\bDRS\b/g, 'D R S').replace(/[📻🛞⚡🏁⏱️📋🔧🌦️▲▼📍]/gu, ''); },
  speak(text, prio, me) { if (!this.vOn()) { if (this.sndOff()) this.vq = []; return; } const now = Date.now(); this.vq = (this.vq || []).filter(x => now - x.t < 6000);
    try { if (speechSynthesis.speaking || speechSynthesis.pending || this._vBusy) { if (prio) this.vq.unshift({ text, t: now, me }); else this.vq.push({ text, t: now, me }); while (this.vq.length > 2) this.vq.pop(); return; } this.vSay(text, me); } catch (e) {} },
  vSay(text, me) { const u = new SpeechSynthesisUtterance(this.vText(text)); u.lang = 'en-GB'; const v = this.vPick(); if (v) u.voice = v; u.rate = me ? 1.2 : 1.12; u.pitch = me ? 1.35 : 1.0; u.volume = 0.85; this._vBusy = true;
    const next = () => { this._vBusy = false; const now = Date.now(); this.vq = (this.vq || []).filter(x => now - x.t < 6000); const n = this.vq.shift(); if (n && this.vOn()) this.vSay(n.text, n.me); };
    u.onend = next; u.onerror = next; clearTimeout(this._vT); this._vT = setTimeout(() => { if (this._vBusy) next(); }, 9000); (this.vlog = this.vlog || []).push((me ? 'YOU: ' : '') + text); speechSynthesis.speak(u); },
  vStop() { this.vq = []; this._vBusy = false; try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} },
  /* s30w (the player: "when I click something on the radio then it closes itself"): the menu closes the moment an option is picked, and by itself after 4 s with no pick */
  menuSet(on) { const m = $('#radioMenu'); if (!m) return; const t = F.Game && F.Game.team; if (on) { if (t) m.style.setProperty('--tc', t.c1 === '#151515' ? '#666' : t.c1); menuVis(m); }
    m.classList.toggle('on', !!on); document.body.classList.toggle('rm-on', !!on); clearTimeout(this._mT); if (on && this.thOn()) this._mT = setTimeout(() => this.menuSet(false), 4000); /* s30z: below PRO the menu stays open as in s30v */ },
  thumb() { const m = $('#radioMenu'); this.menuSet(!(m && m.classList.contains('on'))); },
  drop(card, now) { if (!card) return; clearTimeout(card._t1); clearTimeout(card._t2); card._cb = null; const el = $('#radioBox'); if (card.parentNode) card.parentNode.removeChild(card); if (el && !el.querySelector('.rcard')) el.classList.remove('on'); },
  hide() { const el = $('#radioBox'); if (el) { el.querySelectorAll('.rcard').forEach(c => this.drop(c)); el.classList.remove('on'); } },
  pick(k, card) { card = card || [...document.querySelectorAll('#radioBox .rcard')].find(c => c._cb); if (!card) return; const cb = card._cb; this.drop(card); if (cb) cb(k); },
  flush() { if (!this.pend || !this.pend.length || ($('#pitPick') && $('#pitPick').classList.contains('on'))) return; const p = this.pend.splice(0); p.forEach(([t, o]) => this.say(t, o)); },
  /* the tyre rule that applies to his race right now: { sets: sets needed (Monaco 3), two: 2 compounds needed, stops: stops still missing, done } */
  rule(G) { const P = G.player, nS = G.ts && window.TS && window.TS.needSets ? window.TS.needSets(G) : 0, two = G.needTwo ? G.needTwo() : !!G.mandatoryPit;
    const sets = P.setsN || 1, comp = (P.used || []).length || 1, needS = nS ? Math.max(0, nS - sets) : 0, needC = two && comp < 2 ? 1 : 0;
    return { nS, two, stops: Math.max(needS, needC), done: !needS && !needC, any: !!nS || two }; },
  // ---- events pushed by the game ----
  event(type, d) { const G = F.Game; if (!G || !G.running) return; d = d || {}; const P = G.player;
    if (type === 'pitDone') { const q = this.rule(G), n = P.pitN || 1, stp = d.t < 2.5 ? `Great stop, ${d.t.toFixed(1)}.` : d.t < 3.3 ? `Stop was ${d.t.toFixed(1)}.` : `Slow stop, ${d.t.toFixed(1)}, sorry.`;
      const rq = !q.any ? '' : q.done ? (q.nS ? ` That's stop ${n}, three sets used: tyre rule done.` : ' Two compounds used: tyre rule done.') : ` That's stop ${n}, ${q.stops === 1 ? 'one more stop' : q.stops + ' more stops'} needed.`;
      this.say(stp + rq + (q.done || !q.any ? ' Push now.' : ''), { force: true, why: 'pit stop done, rule status' }); this.st && (this.st.tyLap0 = P.lap); }
    else if (type === 'finish' && !d.dnf && this.dsqWhy(G)) this.say(this.dsqWhy(G), { force: true, why: 'disqualified: tyre rule' });
    else if (type === 'finish') this.say(d.dnf ? (d.how === 'garage' ? 'That\'s it, we retire the car. Bad luck today.' : 'Car\'s done, sorry mate. Bad luck today.') : d.pos === 1 ? 'P1!! Get in there! What a drive!' : d.pos <= 3 ? `P${d.pos}! Podium! Brilliant job.` : d.pos <= 10 ? `P${d.pos}, good points today. Great job.` : `P${d.pos}. We'll go again next time.`, { force: true });
    else if (type === 'tl') this.say(d.pen ? `Five second penalty, track limits at turn ${d.turn}.${d.tot > 5 ? ` That's ${d.tot} seconds in total.` : ''} Serve it at the stop, or it goes on your time.` : d.n === 3 ? `Black and white flag, track limits turn ${d.turn}. The next one is a penalty!` : `Track limits, turn ${d.turn}. That's warning ${d.n}.${d.n === 8 || (d.n > 8 && (d.n - 6) % 5 === 2) ? ' One more is a penalty.' : ''}`, { force: d.n >= 2 || !!d.pen }); // s23: the player's ladder
    else if (type === 'qStart') this.say(d.round === 3 ? 'Q3. Top ten shootout — let\'s go for pole.' : `Q${d.round}. Tyres are ready, go out when you're ready.`, { force: true });
    else if (type === 'qPush') this.say(G.q && G.q.left < G.q.lapRef * 1.25 ? 'Final lap, give it everything!' : 'OK, push lap now. Go, go.', {});
    else if (type === 'qLap') this.say(d.invalid ? 'Lap deleted, track limits. Go again.' : d.pos === 1 ? 'P1! Provisional pole!' : d.round < 3 && d.pos > d.cut ? `P${d.pos}. You're in the drop zone, we need more.` : `P${d.pos}. ${d.round < 3 ? 'Safe for now.' : 'Good lap.'}`, { force: true });
    else if (type === 'sc') this.say(d.needStop ? 'Safety car, safety car! Box now for a cheap stop?' : 'Safety car, safety car. No overtaking, keep the tyres warm.', d.needStop ? { force: true, opts: ['BOX NOW', 'STAY OUT'], cb: k => { if (k === 0) G.boxReq(true); } } : { force: true });
    else if (type === 'scIn') this.say('Safety car in this lap. Be ready for the restart.', { force: true });
    else if (type === 'vsc') this.say('VSC, VSC. Slow down, stay under the delta.', { force: true });
    else if (type === 'dnf') { const c = d.c; if (c && c.team === P.team && c !== P) this.say(`Bad news — ${c.code} is out of the race.`, { force: true }); else if (c) { let near = false; try { const S = G.standings(), pi = S.indexOf(P), ci = S.indexOf(c); near = ci >= 0 && Math.abs(ci - pi) <= 3; } catch (e) {} if (near || !d.pits && c.lap === P.lap && Math.abs((c.idx || 0) - (P.idx || 0)) < G.T.N * 0.12) this.say(d.pits ? `${c.code} has retired in the pits.` : `${c.code} has stopped on track.`, {}); } /* s34v: only a car around him, or a stopped car just ahead on his track */ }
    else if (type === 'qFlag') this.say('Chequered flag. Finish the lap if you\'re on a push lap.', { force: true });
  },

  /* s33y (R3, the player Nov 30: "radio massages rivels chaos every lap, the top drivers killing each other"): mid-lap battle chatter, event driven.
     His engineer on his own fights, and rival drivers heard on the broadcast when the top cars swap places or touch. Only reads the race (standings, G.stewLog);
     changes nothing on track. Own limits: 7 s between any two radio cards, 8 s between battle lines, one per event key. */
  battle(G, S, pi) {
    const st = this.st, now = G.time || 0, P = G.player; if (!st || G.red || (G.sc && G.sc.on) || G.vsc) return;
    if (now - (st.bT || -9) < 0.35) return; st.bT = now;
    const N = G.T.N, v = avgV(G), dist = c => c.lap * N + c.prog, gp = (a, b) => (dist(a) - dist(b)) * G.T.step / v, pick = (a, k) => a[Math.abs(k | 0) % a.length];
    const tcol = c => { try { return (typeof teamById === 'function' ? teamById(c.team).c1 : null) || '#e10600'; } catch (e) { return '#e10600'; } };
    const tnm = c => { try { return typeof teamById === 'function' ? teamById(c.team).name : ''; } catch (e) { return ''; } };
    const near = c => c === P || c.team === P.team || Math.abs((pos.get(c) || 99) - (pos.get(P) || 0)) <= 2; /* s34v: rival radio only from his teammate or the cars right around him (P+-2) */
    const rv = (c, text, key, o) => !near(c) ? false : this.say('"' + text + '"', Object.assign({ bat: true, key, rep: 40, why: 'rival radio', hdr: `HEARD · ${c.code} · ${tnm(c)}`, tc: tcol(c) }, o || {}));
    const pos = new Map(S.map((c, i) => [c, i + 1]));
    const live = c => !c.dnf && !c.finished && !c.pitS && !c.cleared;
    const ok = () => now - (st.batT || -99) > 8;
    const fire = f => { if (ok() && f()) st.batT = now; };
    st.n = (st.n || 0);
    /* positions: who swapped with whom since the last look */
    const prev = st.bpos || null; st.bpos = pos;
    if (prev && P.lap >= 1 && now - (G.raceStart || 0) > 25) {
      const sw = [];
      for (const [c, p] of pos) { const q = prev.get(c); if (q != null && q > p && p <= 8 && live(c)) { /* c moved up */
          const d = S.find(x => x !== c && prev.get(x) === p && pos.get(x) > p && x !== c); if (d && live(d)) sw.push([c, d, p]); } }
      for (const [c, d, p] of sw) {
        if (c === P) { fire(() => this.say(`Got ${d.code}! P${p}. Now open a gap, don't give it back.`, { bat: true, key: 'pg' + d.code + P.lap, why: 'you passed ' + d.code })); }
        else if (d === P) { fire(() => this.say(`${c.code} has got through. P${pos.get(P)}. Stay on him, he's in the dirty air.`, { bat: true, key: 'pl' + c.code + P.lap, why: c.code + ' passed you' })); }
        else if (p <= 6) { st.n++; fire(() => st.n % 2 ? rv(d, pick(['He went round the outside, I had nothing to do.', 'I got a bad exit, he was straight past.', 'Come on, we are too slow in the straights!', 'He barely left me a car width, unbelievable.'], st.n), 'rd' + d.code + c.code + P.lap) : rv(c, pick(['Yes! That is how you do it.', 'Got him into turn one, brake late and hold on.', 'He was slow on the exit, easy move.', 'Gap is there, I am going for the next one.'], st.n), 'rc' + c.code + d.code + P.lap)); }
      }
    }
    /* his own fight: a car right on him, or him right on a car */
    const a = S[pi - 1], b = S[pi + 1];
    if (b && live(b) && P.lap >= 2) { const g = gp(P, b); if (g > 0 && g < 0.55) fire(() => this.say(pick([`${b.code} is all over you, he has a run. Cover the inside.`, `${b.code} is in your mirrors, a car length. Defend!`, `${b.code} is attacking, stay tight.`], dist(b) | 0), { bat: true, key: 'at' + b.code + Math.floor(now / 40), why: b.code + ' attacking, gap ' + g.toFixed(2) })); }
    if (a && live(a) && P.lap >= 2) { const g = gp(a, P); if (g > 0 && g < 0.5) fire(() => this.say(pick([`You're right with ${a.code}. Get a good exit and go for it.`, `${a.code} ahead, half a second. Look for the move.`, `Close on ${a.code}. Stay in his tow, keep the pressure on.`], dist(a) | 0), { bat: true, key: 'an' + a.code + Math.floor(now / 40), why: 'on ' + a.code + ', gap ' + g.toFixed(2) })); }
    /* rival fights among the top six: a chaser right behind a car (not him) */
    for (let i = 1; i < Math.min(6, S.length); i++) { const f = S[i - 1], c = S[i]; if (!f || !c || f === P || c === P || !live(f) || !live(c) || P.lap < 2) continue; const g = gp(f, c);
      if (g > 0 && g < 0.4) { st.n++; fire(() => st.n % 3 ? rv(c, pick(['I am right with him, DRS and I am through.', 'Gearbox is fine, I am all over him, tell me when.', 'He is defending hard, I am looking for the gap.', 'Close up on him. One more lap and I have him.'], st.n), 'rf' + c.code + f.code + Math.floor(now / 45)) : rv(f, pick(['He is all over me, I am defending the inside.', 'I cannot shake him, he is stuck to my gearbox.', 'Stay out of my way, I am holding the line.'], st.n), 'rb' + f.code + c.code + Math.floor(now / 45))); break; } }
    /* contact between the top cars (read from the stewards' log) */
    const lg = G.stewLog || []; st.lgN = st.lgN == null ? lg.length : st.lgN;
    for (; st.lgN < lg.length; st.lgN++) { const q = lg[st.lgN]; if (!q || !q.a || !q.b || q.vn < 7 || q.a === P || q.b === P) continue;
      const pa = pos.get(q.a), pb = pos.get(q.b); if (!pa || !pb || Math.min(pa, pb) > 6) continue; if (now - (q.t0 || now) > 3) continue;
      const w = q.f || (st.n % 2 ? q.a : q.b), o = w === q.a ? q.b : q.a; st.n++;
      fire(() => rv(o, pick(['He turned in on me! Did you see that?!', 'He just drove into the side of me, unbelievable.', 'I felt that on the front wing, check the damage.', 'Come on, I was already there! He has to give me room.'], st.n), 'ct' + o.code + w.code + Math.round(now / 30), { force: false })); }
  },
  // ---- polled each frame from the game loop ----
  tick(G, dt) {
    if (G && G.cars) try { for (const c of G.cars) { const t = c.tyre; if (t && t.l0 == null && !AGE.has(t)) { AGE.set(t, c.lap || 0); t._w0 = t.wear || 0; } else if (t && t.l0 != null && t._w0 == null) t._w0 = t.wear || 0; } } catch (e) {} /* s29g: tyre age + wear at fitting for the radio answers */
    if (G && G.red) { const rb = $('#radioBox'); if (rb) rb.querySelectorAll('.rcard').forEach(c => { if (c._box) this.drop(c); }); } /* s29q: a BOX NOW / STAY OUT call still on screen goes when the red flag comes out (the stop is free in the pit queue) */
    if (!this.on() || !G || G.session !== 'race' || G.phase !== 'go' || !G.cars) return; const P = G.player; if (P.dnf || P.finished) return;
    const N = G.T.N, L = G.raceLaps(), now = G.time || 0, dist = c => c.lap * N + c.prog;
    if (!this.st) this.st = { pos0: null, lastPos: null, gA: null, tyLap0: 1, tyObj: P.tyre, brief: 0, rl: {}, wx: '', flLap: 0, info: 0 };
    const st = this.st, S = G.standings(), pi = S.indexOf(P), pos = pi + 1, left = L - P.lap + 1, q = this.rule(G), w = P.tyre ? P.tyre.wear || 0 : 0;
    if (P.tyre !== st.tyObj) { st.tyObj = P.tyre; st.tyLap0 = P.lap; }
    if (st.pos0 == null && P.lap >= 1) st.pos0 = pos;
    this.flush(); try { this.battle(G, S, pi); } catch (e) {}
    /* the briefing: laps, the tyre rule, rain if the forecast shows it (once, as the race starts) */
    if (!st.brief && now - (G.raceStart != null ? G.raceStart : now) > 3) { st.brief = 1; let r = '';
      const dq = (G.ts || G.quick) ? 'or we\'re disqualified' : 'or it\'s a 10 second penalty';
      if (q.nS) r = ` Mandatory two stops today: three sets of tyres${q.two ? ', two dry compounds' : ''}, ${dq}.`;
      else if (q.two) r = ` One stop minimum, two different dry compounds, ${dq}.`;
      else if (G.mandatoryPit) r = ' Wet tyres used, so no compound rule today.';
      let wx = ''; try { const f = G.wxFore ? G.wxFore() : null; if (f && /RAIN IN/.test(f.t || '')) { wx = ' Rain expected in about ' + f.t.replace(/^RAIN IN /, '').toLowerCase() + '.'; st.wx = f.t; } } catch (e) {}
      this.say(`${L} lap${L === 1 ? '' : 's'} today.${r}${wx}${q.any ? '' : ' No mandatory stop.'}`, { force: true, why: 'race briefing' }); }
    /* the stop rule: reminders and the last calls (priority; only while it can still be done) */
    if (q.any && !q.done && !P.pitS && !G.pitReq && !P.dnf && !G.red /* s29p: no stop-rule calls under a red flag */) {
      if (left <= 3 && left >= 2 && st.rl['u' + P.lap] == null) { st.rl['u' + P.lap] = 1;
        const pn = (G.ts || G.quick) ? 'we\'ll be disqualified' : 'it\'s a 10 second penalty';
        this.say(left === 2 ? `Last chance! Box this lap or ${pn}.` : `${left - 1} laps left after this one and we still need ${q.stops === 1 ? 'a stop' : q.stops + ' stops'}. Box this lap or ${pn}.`, { force: true, key: 'urgent' + P.lap, why: `rule unmet, ${left} laps left`, opts: ['BOX NOW', 'STAY OUT'], cb: k => { if (k === 0) G.boxReq(true); } }); }
      else if (left === 1 && !st.rl.lost) { st.rl.lost = 1; this.say(`We missed the mandatory stop${q.stops > 1 ? 's' : ''}. ${(G.ts || G.quick) ? 'We\'ll be disqualified at the flag' : 'That\'s 10 seconds on our time'}, sorry.`, { force: true, why: 'rule unmet on the final lap' }); }
      else if (P.lap >= Math.ceil(L * 0.5) && left > 3 && !st.rl.half) { st.rl.half = 1; const pz = (G.ts || G.quick) ? 'or it\'s a DSQ' : 'or it\'s 10 seconds'; this.say(q.nS ? `Reminder: we still need ${q.stops === 1 ? 'one more stop' : q.stops + ' stops'}, three sets in total, ${pz}.` : `Reminder: we still need our stop for the second compound, ${pz}.`, { force: true, why: 'rule unmet past half distance' }); } }
    /* box calls: only when the window is really open (tyres near the cliff, or the rule's window), never in the first quarter */
    if (!P.pitS && !G.pitReq && !G.sprint /* s29k: no box call in a sprint */ && !G.red /* s29p: none under a red flag (the change in the queue is free) */ && P.lap < L && left > 3 && P.lap > Math.max(1, Math.floor(L * 0.25)) && now - (this.bbT || -99) > 90 && this.bb < 3) {
      const lapsOn = Math.max(1, P.lap - st.tyLap0), perLap = w / lapsOn, cliff = w > 0.78;
      const ruleWin = q.any && !q.done && (q.nS ? ((P.setsN || 1) === 1 ? P.lap >= Math.round(L * 0.3) && w > 0.3 : P.lap >= Math.round(L * 0.6)) : (P.lap >= Math.round(L * 0.4) && (w > 0.45 || perLap * (left - 1) > 0.55)));
      if (cliff || (ruleWin && !(G.engOn && G.engOn() && P.stPlan && P.stPlan.stops && P.stPlan.stops.length > (P.stPlan.k || 0)))) { /* s30w: his engineer's plan makes the window call itself */ this.bbT = now; this.bb++; this.say(cliff ? `Box, box. Tyres at ${Math.round(w * 100)}% wear, they're on the cliff. Your call.` : `Box, box. Window is open${q.nS ? ` for stop ${(P.setsN || 1)} of 2` : ' for the second compound'}, tyres ${Math.round(w * 100)}% worn. Your call.`, { force: true, key: 'box' + P.lap, why: cliff ? 'tyre wear > 78%' : 'rule window open', opts: ['BOX NOW', 'STAY OUT'], cb: k => { if (k === 0) G.boxReq(true); } }); } }
    /* after each lap: one useful line, chosen from what really changed */
    if (G.red && G.session === 'race') this.lapSeen = Math.max(this.lapSeen, P.lap); else if (this.lapSeen > P.lap) this.lapSeen = P.lap; /* s29i: no lap line for the laps driven under a red flag; after the restart the lap count is the leader's again */
    if (P.lap > this.lapSeen && P.prog > 3 && P.prog < N * 0.5) { this.lapSeen = P.lap; if (P.lap >= 2 && P.lap <= L) { /* s28r: read a few metres after the line (on the crossing frame the standings still put him a lap ahead) */ const a = S[pi - 1], b = S[pi + 1], v = avgV(G);
        const tP = towerGap(G, P), tA = a ? towerGap(G, a) : null, tB = b ? towerGap(G, b) : null;
        const ga = a && !a.dnf ? (tP != null && tA != null ? Math.max(0, tP - tA) : (dist(a) - dist(P)) * G.T.step / v) : null, gb = b && !b.dnf && !b.finished ? (tP != null && tB != null ? Math.max(0, tB - tP) : (dist(P) - dist(b)) * G.T.step / v) : null;
        const lt = P.lapTimes && P.lapTimes.length ? P.lapTimes[P.lapTimes.length - 1] : null, ltA = a && a.lapTimes && a.lapTimes.length ? a.lapTimes[a.lapTimes.length - 1] : null, fmtL = ms => Math.floor(ms / 60000) + ':' + ((ms % 60000) / 1000).toFixed(1).padStart(4, '0');
        const C = []; const add = (sc, text, why, key) => C.push({ sc, text, why, key });
        const mate = G.cars.find(c => c.isAI && c.team === P.team && !c.dnf && !c.finished);
        if (mate) {
          const matePos = S.indexOf(mate) + 1, myPos = S.indexOf(P) + 1, mateGap = Math.abs(dist(P) - dist(mate)) * G.T.step / v;
          const changedLead = st.matePos != null && ((myPos < matePos) !== (st.myMatePos < st.matePos));
          if (mateGap < 2.2) add(changedLead ? 88 : 72,
            changedLead ? (myPos < matePos ? `You've beaten your teammate into the corner and moved ahead. Keep him behind — no gifts.` : `${mate.code} has got ahead of you. Don't let your teammate win this fight; get back past him.`) :
            `${mate.code} is only ${mateGap.toFixed(1)} seconds away. You're racing your own teammate now — fight for it, but leave room.`,
            'teammate rivalry battle', 'matebattle' + P.lap);
          st.matePos = matePos; st.myMatePos = myPos;
        }
        if (P.lap === L) add(100, `Final lap! P${pos}.${gb != null && gb < 1.5 ? ` ${b.code} is ${gb.toFixed(1)} behind, defend.` : ga != null && ga < 1 ? ` ${a.code} is ${ga.toFixed(1)} ahead, go for it.` : ' Bring it home.'}`, 'final lap', 'final');
        if (G.fl && G.fl.c === P && G.fl.lap === P.lapTimes.length && st.flLap !== G.fl.lap) { st.flLap = G.fl.lap; add(90, `Purple! Fastest lap of the race, ${fmtL(G.fl.ms)}.`, 'his lap is the fastest lap', 'fl' + G.fl.ms); }
        if (left === 10 || left === 5) add(70, `${left} laps to go. P${pos}${ga != null && ga < 4 ? `, ${ga.toFixed(1)} behind ${a.code}` : ''}${gb != null && gb < 4 ? `, ${b.code} ${gb.toFixed(1)} behind you` : ''}.`, 'laps-to-go milestone', 'ltg' + left);
        if (st.lastPos != null && pos !== st.lastPos) add(80, pos < st.lastPos ? `Good job, P${pos} now${st.pos0 && st.pos0 > pos ? `, ${st.pos0 - pos} place${st.pos0 - pos > 1 ? 's' : ''} up from the start` : ''}.` : `${pos - st.lastPos > 1 ? `We've lost ${pos - st.lastPos} places` : 'We\'ve lost a place'}, P${pos}.${ga != null && ga < 2 ? ` ${a.code} is ${ga.toFixed(1)} ahead.` : ''}`, `position ${st.lastPos} -> ${pos}`, 'pos' + pos + '_' + P.lap);
        if (ga != null && a && st.gA && st.gA.code === a.code && st.gA.lap === P.lap - 1) { const dg = st.gA.g - ga;
          if (dg >= 0.2 && ga < 6) add(60 + (ga < 2 ? 15 : 0), `Gap to ${a.code} ${ga.toFixed(1)}, you're catching him, ${dg.toFixed(1)} a lap.`, `gap ahead ${st.gA.g.toFixed(1)} -> ${ga.toFixed(1)}`, 'catch' + a.code + P.lap);
          else if (dg <= -0.3 && ga < 6) add(40, `${a.code} is pulling away, gap ${ga.toFixed(1)}. ${w > 0.5 ? 'Your tyres are older, look after them.' : 'Keep pushing.'}`, `gap ahead ${st.gA.g.toFixed(1)} -> ${ga.toFixed(1)}`, 'away' + a.code + P.lap); }
        if (gb != null && gb < 1.0) add(65, gb < 0.3 ? `${b.code} is right on your gearbox. Defend.` : `${b.code} is ${gb.toFixed(1)} behind you, inside a second. Defend.`, `gap behind ${gb.toFixed(1)}`, 'def' + b.code + Math.round(gb * 10));
        if (pi === 0 && gb != null) add(30, `You're leading by ${gb.toFixed(1)}. Keep it clean.`, `leading, gap ${gb.toFixed(1)}`, 'lead' + Math.round(gb));
        if (lt && !lt.invalid && ltA && !ltA.invalid && a) { const d = (ltA.ms - lt.ms) / 1000; if (Math.abs(d) >= 0.2 && Math.abs(d) < 3) add(35, `Last lap ${fmtL(lt.ms)}, ${Math.abs(d).toFixed(1)} ${d > 0 ? 'quicker' : 'slower'} than ${a.code}.`, 'lap time vs the car ahead', 'lt' + P.lap); }
        { const lapsOn = Math.max(1, P.lap - st.tyLap0), tt = P.tt; if (w > 0.25 && !st.rl['ty' + Math.floor(w * 4)]) { let tx = ''; if (tt && tt.b && tt.s) { const g = i => 0.7 * tt.b[i] + 0.3 * tt.s[i], fr = (g(0) + g(1)) / 2, rr = (g(2) + g(3)) / 2; tx = ` Temps fronts ${Math.round(fr)}, rears ${Math.round(rr)}.`; }
          const perLap = w / lapsOn, lapsToCliff = perLap > 0 ? Math.max(0, Math.floor((0.78 - w) / perLap)) : 99; st.rl['ty' + Math.floor(w * 4)] = 1;
          add(45, `Tyres ${Math.round(w * 100)}% worn after ${lapsOn} lap${lapsOn > 1 ? 's' : ''}.${tx}${lapsToCliff < left - 1 && P.lap > L * 0.25 ? ` About ${lapsToCliff} lap${lapsToCliff === 1 ? '' : 's'} before they drop off.` : ''}`, `tyre wear ${Math.round(w * 100)}%`, 'ty' + Math.floor(w * 4)); } }
        try { const f = G.wxFore ? G.wxFore() : null; if (f && /RAIN IN/.test(f.t || '') && f.t !== st.wx) { st.wx = f.t; add(85, `Rain expected in about ${f.t.replace(/^RAIN IN /, '').toLowerCase()}. We'll call you in for inters when it's time.`, 'forecast: ' + f.t, 'wx' + f.t); } } catch (e) {}
        C.sort((x, y) => y.sc - x.sc); for (const c of C) if (this.say(c.text, { prio: c.sc >= 85 ? 1 : 0, key: c.key, why: c.why })) break;
        st.lastPos = pos; st.gA = a && ga != null ? { code: a.code, g: ga, lap: P.lap } : null; } }
    if (P.lap > this.lapSeen && P.prog >= N * 0.5) this.lapSeen = P.lap; /* s28r: missed the read window (pit lane etc.): skip that lap's line */
    // blue flags
    if (P.blue && !this.blue) this.say('Blue flags. Let the leader through, please.', {}); this.blue = !!P.blue;
    this.orders(G, dt);
  },
  dsqWhy(G) { try { const P = G.player, q = this.rule(G); if (!(G.ts || G.quick) || q.done || !q.any) return null; return q.nS && (P.setsN || 1) < q.nS ? `We've been disqualified, sorry. Monaco needs at least three sets of tyres in the race, two stops, and we only used ${P.setsN || 1}.` : `We've been disqualified, sorry. A dry race needs two different compounds and we only ran one.`; } catch (e) { return null; } },
  orders(G, dt) {
    if (F.state.teamOrders === false) return; const P = G.player, mate = G.cars.find(c => c.isAI && c.team === P.team && !c.dnf && !c.finished); if (!mate) return;
    const N = G.T.N, L = G.raceLaps(), now = G.time || 0, dist = c => c.lap * N + c.prog, d = dist(P) - dist(mate), myPace = P.paceK || null, mp = mate.target || 1e9;
    const o = this.order;
    if (o) { // follow up
      if (o.k === 'letby') { if (d < -25) { this.say(`Thanks, that's the right thing for the team.`, { force: true }); this.end(); } else if (now > o.until) { this.say(o.ignored ? 'Noted…' : 'OK, he didn\'t get by. Hold position for now.', { force: true }); this.end(); } }
      else if (o.k === 'swap') { if (d > 25) { this.say(`${mate.code} has let you through. Go get the car ahead.`, { force: true }); this.end(); } else if (now > o.until) this.end(); }
      else if (o.k === 'hold' && P.lap > L) this.end();
      return; }
    if (now < this.cool || P.lap < 2 || P.pitS || mate.pitS || P.dnf || P.limp || mate.limp || mate.failing || G.mp || P.lap >= L) return;
    // s23e (the player): a swap is asked ONLY when (a) the car right behind is clearly faster and could really catch the car ahead (a place for the team), and the
    // driver in front is not fighting for the lead or a podium; or (b) in the second half of a championship, one of them is the team's title contender and the
    // other is realistically out of it. Never in other cases; never asked of the leader unless (b). Both directions. It's an ask, and it's rare.
    const S = G.standings(), pi = S.indexOf(P), mi = S.indexOf(mate), stp = G.T.step || 2, v = avgV(G), gapT = Math.abs(d) * stp / v;
    if (Math.abs(pi - mi) !== 1 || gapT > 1.0) return; // directly behind / ahead, within about a second
    if (now - (this.chk || -99) < 8) return; this.chk = now;
    const front = d > 0 ? P : mate, back = d > 0 ? mate : P, fi = Math.min(pi, mi), ahead = S[fi - 1], gapAhead = ahead && !ahead.dnf ? (dist(ahead) - dist(front)) * stp / v : 99;
    const tw = c => (c.tyre ? c.tyre.wear || 0 : 0), backPace = back === P ? myPace : mp, frontPace = front === P ? myPace : mp;
    const clearlyFaster = backPace && frontPace && backPace < frontPace * 0.99 && (tw(front) - tw(back) > 0.15 || (back.tyre && front.tyre && back.tyre.c !== front.tyre.c));
    const fighting = fi <= 2 || (fi === 3 && gapAhead < 2.0); // P1–P3, or right on the podium's tail: racing other teams for the lead / podium
    const reasonA = clearlyFaster && !fighting && ahead && gapAhead < 4 && L - P.lap >= 2;
    const ch = champReason(G, P, mate), reasonB = ch && ((ch === 'me' && back === P) || (ch === 'mate' && back === mate));
    if (!reasonA && !reasonB) return;
    if (Math.random() > 0.4) { this.cool = now + (G.refLap || 60) * 1.5; return; } // rare, even when it would make sense
    const why = reasonB ? (back === mate ? `${mate.code} is fighting for the championship` : 'you are fighting for the championship') : `${back === mate ? mate.code + ' is' : 'you are'} quicker on ${tw(front) - tw(back) > 0.15 ? 'fresher' : 'different'} tyres and can catch ${ahead ? ahead.code : 'the car ahead'}`;
    if (back === mate) { this.order = { k: 'letby', until: now + (G.refLap || 60) * 2 }; mate.orderAtk = true;
      this.say(`${why}. Can you let him by? Your call.`, { force: true, opts: ['LET HIM BY', 'NO, I\'M RACING'], cb: k => { if (k === 1) { this.order.ignored = true; mate.orderAtk = false; this.say('No, I\'m racing.', { force: true, me: true }); } else this.say('Copy, I\'ll let him by.', { force: true, me: true }); } }); }
    else { this.order = { k: 'swap', until: now + (G.refLap || 60) * 1.2 }; mate.orderFor = P; this.say(`${why[0].toUpperCase() + why.slice(1)}. We've asked ${mate.code} to let you by.`, { force: true }); }
  },
  end() { const G = F.Game, P = G.player; const mate = G.cars.find(c => c.isAI && c.team === P.team); if (mate) { mate.orderFor = null; mate.orderAtk = false; } this.order = null; this.cool = (G.time || 0) + (G.refLap || 60) * 2; },
  reply(k) { const G = F.Game, P = G && G.player; if (!G || !G.running || !P) return;
    if (k >= 4) return this.ask(k);
    if (k === 2 && G.session === 'race' && G.diff === 'pro' /* s30z: PRO only */ && !G.mp && G.pitAsk && G.bxOK && G.bxOK() && !(P.mech && (P.retireIn || P.mech.fix))) { G.pitAsk('radio'); return; } /* s30x: "Box now?" = the PIT exchange (engineer's numbers, then confirm) */
    const t = ['Copy.', 'The tyres are gone!', 'Box now?', 'Let me push!'][k]; this.say(t, { force: true, me: true });
    setTimeout(() => { if (k === 1 || k === 2) { const q0 = this.rule(G), hurt0 = !!((P.dm && P.dm.pun) || P.wingDmg || P.punct || (P.mech && !P.mech.fix)), L0 = G.raceLaps(); if (G.session === 'race' && !P.pitS && P.lap < L0 && !hurt0 && !(q0.any && !q0.done) && (G.sprint || P.lap >= L0 - 1)) this.say(G.sprint ? 'Stay out, stay out. It\'s a sprint, no stop. Manage the tyres.' : 'Stay out, stay out. ' + (L0 - P.lap === 1 ? 'One lap' : (L0 - P.lap) + ' laps') + ' to go, a stop won\'t pay off.', { force: true }); /* s29k: no box in a sprint or going into the last lap, unless the car is damaged or the tyre rule still needs a stop; the pit button still works */ else if (G.session === 'race' && !P.pitS && P.lap < L0) { G.boxReq(true); this.say('Understood. Box this lap.', { force: true }); } else this.say(G.session === 'quali' ? 'Copy, box at the end of this lap.' : 'Stay out, stay out.', { force: true }); if (G.session === 'quali' && !P.garage) { G.pitReq = true; G.pitBtnLbl(); } }
      else if (k === 3) this.say('OK, go for it. Engine mode max.', { force: true }); }, 1300); },
  /* s29g (the player: "add more radio stuff ... for back and forward"): questions to the engineer. His line shows at once, the answer ~1.3 s later, built from
     the live race at that moment (the timing tower's gaps, last lap times, each car's tyre set, the tyre model, the weather model, the car's temps and damage).
     Nothing is made up: anything the game doesn't know is left out of the answer. Answers count as priority messages (12 s, max 2 cards). */
  ASKS: { 4: 'Gap ahead?', 5: 'Gap behind?', 6: 'Who\'s fastest?', 7: 'Where am I?', 8: 'How are my tyres?', 9: 'Weather?', 10: 'How\'s the car?', 11: 'Strategy?' },
  /* which questions make sense in this session: race (grid / formation / racing), quali + practice (the timesheet), time trial (his own laps only) */
  askVis(G) { const s = G ? G.session : '', race = s === 'race', q = s === 'quali', tt = s === 'tt';
    return { 4: race || q, 5: race || q, 6: true, 7: race || q, 8: true, 9: true, 10: true, 11: race && !(G && G.mpGuest) }; },
  ask(k) { const G = F.Game, P = G && G.player; if (!G || !G.running || !P) return; const qtxt = this.ASKS[k]; if (!qtxt) return;
    this.say(qtxt, { force: true, me: true, why: 'his question' });
    setTimeout(() => { if (!G.running || F.Game !== G) return; let a = null; try { a = this.answer(k, G); } catch (e) { console.warn('radio answer', e); a = null; }
      if (!a) a = { t: 'Sorry, no data on that right now.' }; if (typeof a === 'string') a = { t: a };
      this.say(a.t, Object.assign({ force: true, key: 'ans' + k + '_' + (this.nid || 0), why: 'answer: ' + qtxt, cls: 'rans' }, a.o || {})); }, 1300); },
  answer(k, G) { const P = G.player, s = G.session;
    if (k === 4 || k === 5) return s === 'quali' ? this.aQGap(G, k === 4) : this.aGap(G, k === 4);
    if (k === 6) return this.aFast(G); if (k === 7) return s === 'quali' ? this.aQPos(G) : this.aPos(G);
    if (k === 8) return this.aTyres(G); if (k === 9) return this.aWx(G); if (k === 10) return this.aCar(G); if (k === 11) return this.aStrat(G); return null; },
  /* ---- helpers for the answers ---- */
  tyAge(c) { const t = c && c.tyre; if (!t) return null; const l0 = t.l0 != null ? t.l0 : AGE.get(t); if (l0 == null) return null; return Math.max(0, (c.lap || 0) - l0) + ((t.s && t.s.l) || 0); },
  tyTxt(c, short) { const t = c && c.tyre; if (!t) return ''; const T = F.TYRE && F.TYRE[t.c], n = T ? T.n.charAt(0) + T.n.slice(1).toLowerCase() + 's' : t.c, a = this.tyAge(c), w = Math.round((t.wear || 0) * 100);
    return short ? `${n}, ${a != null ? a + ' lap' + (a === 1 ? '' : 's') + ' old, ' : ''}${w}% worn` : `${n}${a != null ? ` (${a} lap${a === 1 ? '' : 's'} old` : ' ('}${a != null ? ', ' : ''}${w}% worn)`; },
  lastLap(c) { const L = c && c.lapTimes; if (!L || !L.length) return null; const x = L[L.length - 1]; return x && !x.sc && x.ms > 0 ? x.ms : null; },
  /* the same lap for both cars (the last one both have finished): + = x was slower than c on it; null when either lap was a pit / SC / restart lap (>= 3 s apart) */
  lapDiff(c, x) { const A = c && c.lapTimes, B = x && x.lapTimes; if (!A || !B) return null; const n = Math.min(A.length, B.length); if (n < 2) return null; /* lap 1 times depend on the grid slot: no trend from it */ if (n <= ((F.Game && F.Game.rfLapN) || 0)) return null; /* s29i: no trend from laps run before a red-flag restart */ const a = A[n - 1], b = B[n - 1]; if (!a || !b || a.sc || b.sc || !(a.ms > 0) || !(b.ms > 0)) return null; const d = (b.ms - a.ms) / 1000; return Math.abs(d) < 3 ? d : null; },
  bestLap(c) { let b = null; ((c && c.lapTimes) || []).forEach(x => { if (x && !x.invalid && !x.sc && x.ms > 0 && (b == null || x.ms < b)) b = x.ms; }); return b; },
  gapOf(G, P, x) { const N = G.T.N, dist = c => (c.lap || 0) * N + (c.prog || 0), d = Math.abs(dist(x) - dist(P));
    if (!x.finished && !P.finished && d >= N) return { laps: Math.floor(d / N) };
    const tP = towerGap(G, P), tX = towerGap(G, x); if (tP != null && tX != null) return { g: Math.max(0.1, Math.abs(tX - tP)) };
    return { g: Math.max(0.1, d * (G.T.step || 2) / avgV(G)) }; },
  gTxt(o) { return o.laps ? `${o.laps} lap${o.laps > 1 ? 's' : ''}` : o.g.toFixed(1) + 's'; },
  drsOk(G) { return !(G.wx && (G.wx.w || 0) > 0.4); }, /* s29m: (was DRS) Straight Mode fully open = not in the wet */
  fmtL(ms) { return (F.fmt ? F.fmt(ms) : (ms / 1000).toFixed(3)); },
  /* ---- race: the car ahead / behind ---- */
  aGap(G, ahead) { const P = G.player, S = G.standings(), pi = S.indexOf(P), n = S.filter(c => !c.dnf).length;
    if (pi < 0) return null;
    if (P.dnf) return 'We\'re out of the race, sorry.';
    const pre = G.phase !== 'go' && !P.finished;
    if (P.finished) return `Chequered flag's out. You finished P${pi + 1}.`;
    if (P.plH) { const a = S.filter(c => !c.dnf && c !== P && !c.plH).slice(-1)[0]; return ahead ? (a ? `We're in the pit lane, waiting for the green. Last car on the road is ${a.code}${G.phase === 'go' ? '' : ', he starts at the back of the grid'}.` : 'We\'re in the pit lane, waiting for the green.') : 'Nobody behind, we start from the pit lane.'; } /* s29j */
    if (pre) { const a = S[pi - 1], b = S[pi + 1], w = G.form ? 'Formation lap' : 'On the grid';
      if (ahead) return a ? `${w}. You're P${pi + 1}, ${a.code} starts ahead of you on ${this.tyTxt(a, 1)}.` : `${w}. You're on pole, P1! ${b ? b.code + ' starts behind you.' : ''}`;
      return b ? `${w}. ${b.code} starts behind you, P${pi + 2}, on ${this.tyTxt(b, 1)}.` : `${w}. You start last, nobody behind.`; }
    const lt = this.lastLap(P);
    if (ahead) {
      if (pi === 0) { const b = S.slice(1).find(c => !c.dnf); if (!b) return 'You\'re leading, nobody else is running.'; const o = this.gapOf(G, P, b), d = o.g != null ? this.lapDiff(P, b) : null;
        const tr = d == null ? '' : d <= -0.1 ? ` He's closing, ${(-d).toFixed(1)} a lap.` : d >= 0.1 ? ` You're pulling away, ${d.toFixed(1)} a lap.` : ' Gap is steady.';
        return `You're leading! P2 is ${b.code}, ${this.gTxt(o)} behind.${tr}`; }
      const a = S[pi - 1]; if (!a) return null; const o = this.gapOf(G, P, a), d = o.g != null ? this.lapDiff(P, a) : null;
      const tr = d == null ? '' : d >= 0.1 ? ` You're catching him, ${d.toFixed(1)} a lap.` : d <= -0.1 ? ` He's pulling away, ${(-d).toFixed(1)} a lap.` : ' Gap is steady.';
      const pu = P.pu || {}, wetX = G.wx && (G.wx.w || 0) > 0.4, drs = o.g != null && o.g < 1 ? (wetX ? ' Inside a second, use the tow. Overtake is off in the wet.' : pu.ot ? ' Inside a second and Overtake is on this lap: extra power down the straights. Go for it!' : (pu.soc != null && pu.soc < 0.8 ? ' Inside a second, but the battery is low: recharge first, then attack.' : ' Inside a second: stay there to the final corner and you get Overtake next lap. Use the tow.')) : ''; /* s29m: no DRS in 2026: Overtake Mode, Boost, the battery */
      return `${a.code} is P${pi}, ${this.gTxt(o)} ahead${a.finished ? ' (he\'s finished)' : ''}.${a.pitS ? ' He\'s in the pits now.' : ''}${tr} He's on ${this.tyTxt(a)}.${drs}`; }
    const bi = S.findIndex((c, i) => i > pi && !c.dnf), b = bi > 0 ? S[bi] : null;
    if (!b) return pi + 1 >= n ? `You're last${n < S.length ? ' of the cars still running' : ''}, P${pi + 1}. Nobody behind you.` : null;
    const o = this.gapOf(G, P, b), d = o.g != null ? this.lapDiff(P, b) : null;
    const tr = d == null ? '' : d <= -0.1 ? ` He's closing, ${(-d).toFixed(1)} a lap.` : d >= 0.1 ? ` He's dropping back, ${d.toFixed(1)} a lap.` : ' Gap is steady.';
    const bp = b.pu || {}, drs = o.g != null && o.g < 1 ? (bp.ot ? ' He\'s inside a second with Overtake. Defend!' : ' He\'s inside a second, he gets a tow and Overtake next lap if he stays there. Defend!') : ''; /* s29m */
    return `${b.code} is P${bi + 1}, ${this.gTxt(o)} behind.${b.pitS ? ' He\'s in the pits now.' : ''}${tr} He's on ${this.tyTxt(b)}.${drs}`; },
  /* ---- quali / practice: the timesheet ---- */
  qName(G) { const q = G.q || {}; return q.fp ? 'practice' : (q.sq ? 'SQ' : 'Q') + (q.round || 1); },
  aQGap(G, ahead) { const q = G.q, P = G.player; if (!q || !G.qOrder) return null; const O = G.qOrder(), pi = O.indexOf(P), timed = O.filter(c => c.qBest != null), push = c => c.qMode === 'push' ? ' He\'s on a push lap now.' : '';
    if (P.qBest == null) { const top = timed[0]; return ahead ? (top ? `No lap time from you yet. Top of the timesheet is ${top.code}, ${this.fmtL(top.qBest)}.` : 'Nobody has set a time yet.') : timed.length ? `No lap time from you yet. ${timed.length} driver${timed.length === 1 ? ' has' : 's have'} a time.` : 'Nobody has set a time yet, you included.'; }
    if (ahead) { if (pi === 0) { const b = O[1] && O[1].qBest != null ? O[1] : null; return `You're P1${q.fp ? ' on the timesheet' : ', provisional pole'}!${b ? ` ${b.code} is P2, ${((b.qBest - P.qBest) / 1000).toFixed(3)} slower.${push(b)}` : ' Nobody else has a time yet.'}`; }
      const a = O[pi - 1]; return `${a.code} is P${pi}, ${((P.qBest - a.qBest) / 1000).toFixed(3)} quicker than you (${this.fmtL(a.qBest)}).${push(a)}`; }
    const b = O[pi + 1]; if (!b) return `You're last on the timesheet, P${pi + 1}.`;
    if (b.qBest == null) return `Nobody behind you has a time yet. You're P${pi + 1}.`;
    return `${b.code} is P${pi + 2}, ${((b.qBest - P.qBest) / 1000).toFixed(3)} slower than you.${push(b)}`; },
  aQPos(G) { const q = G.q, P = G.player; if (!q || !G.qOrder) return null; const O = G.qOrder(), pi = O.indexOf(P), n = O.length, lt = Math.max(0, q.left || 0), clk = Math.floor(lt / 60) + ':' + String(Math.floor(lt % 60)).padStart(2, '0'), top = O[0];
    const left = q.flag ? 'Chequered flag is out.' : `${clk} left in ${this.qName(G)}.`;
    if (P.qBest == null) return `No time yet. ${left}${top && top.qBest != null ? ` P1 is ${top.code}, ${this.fmtL(top.qBest)}.` : ''}`;
    let t = `P${pi + 1} of ${n}${q.fp ? ' on the timesheet' : ''}, ${pi === 0 ? (q.fp ? 'fastest so far' : 'provisional pole') : '+' + ((P.qBest - top.qBest) / 1000).toFixed(3) + ' to ' + (q.fp ? 'P1' : 'pole')}. ${left}`;
    if (!q.fp && (q.round || 1) < 3 && q.cut && q.cut < n) { const cc = O[q.cut - 1], oc = O[q.cut];
      if (pi < q.cut) { t += oc && oc.qBest != null ? ` Safe by ${((oc.qBest - P.qBest) / 1000).toFixed(3)} to P${q.cut + 1}.` : ' In the top ' + q.cut + ' for now.'; }
      else t += cc && cc.qBest != null ? ` Drop zone! You need ${((P.qBest - cc.qBest) / 1000 + 0.001).toFixed(3)} to get into the top ${q.cut}.` : ' Drop zone, push!'; }
    return t; },
  /* ---- fastest laps ---- */
  aFast(G) { const P = G.player;
    if (G.session === 'quali' && G.q && G.qOrder) { const O = G.qOrder(), top = O[0], pi = O.indexOf(P);
      if (!top || top.qBest == null) return 'Nobody has set a time yet.';
      if (top === P) return `You are! ${this.fmtL(P.qBest)}, P1.${O[1] && O[1].qBest != null ? ` ${O[1].code} is ${((O[1].qBest - P.qBest) / 1000).toFixed(3)} off.` : ''}`;
      return `${top.code}, ${this.fmtL(top.qBest)}. ${P.qBest != null ? `Your best is ${this.fmtL(P.qBest)}, +${((P.qBest - top.qBest) / 1000).toFixed(3)}, P${pi + 1}.` : 'You have no time yet.'}`; }
    const mb = this.bestLap(P);
    if (G.session !== 'race') return mb ? `Your best lap is ${this.fmtL(mb)}.` : 'No clean lap from you yet.';
    const fl = G.fl; if (!fl || !fl.c) return mb ? `No fastest lap set yet. Your best is ${this.fmtL(mb)}.` : 'Nobody has a clean lap yet.';
    if (fl.c === P) return `You have the fastest lap, ${this.fmtL(fl.ms)} on lap ${fl.lap}. Purple!`;
    return `${fl.c.code} has the fastest lap, ${this.fmtL(fl.ms)} on lap ${fl.lap}. ${mb ? `Your best is ${this.fmtL(mb)}, +${((mb - fl.ms) / 1000).toFixed(3)}.` : 'No clean lap from you yet.'}`; },
  /* ---- race position ---- */
  aPos(G) { const P = G.player, S = G.standings(), pi = S.indexOf(P), n = S.length, L = G.raceLaps(), pos = pi + 1;
    if (P.dnf) return 'We\'re out of the race, sorry.';
    if (P.plH) return G.phase !== 'go' ? `Pit lane start: we wait at the end of the pit lane until the whole field has gone past on lap 1, then the light goes green. ${L} lap${L === 1 ? '' : 's'} today.` : `Still in the pit lane. The light goes green once the whole field has passed the pit exit, then limiter on to the line.`; /* s29j */
    if (G.phase !== 'go' && !P.finished) return `${G.form ? 'Formation lap' : 'On the grid'}: you start P${pos} of ${n}. ${L} lap${L === 1 ? '' : 's'} today.`;
    let pts = ''; if (G.champ && !G.mp) { const T = G.sprint ? (F.SPRINT_PTS || [8, 7, 6, 5, 4, 3, 2, 1]) : [25, 18, 15, 12, 10, 8, 6, 4, 2, 1], p = T[pi] || 0; pts = p ? ` P${pos} is ${p} point${p > 1 ? 's' : ''}${G.sprint ? ' in the sprint' : ''}.` : ` No points at P${pos}, top ${T.length} score.`; }
    if (P.finished) return `You finished P${pos} of ${n}.${pts}`;
    const lap = Math.min(L, Math.max(1, (G.lapShown ? G.lapShown(P) : P.lap) || 1)), left = L - lap + 1, lead = S[0]; /* s29i: the lap on his HUD (frozen under a red flag, the leader's lap after a restart) */
    let ld = ''; if (pi === 0) { const b = S[1]; ld = ` You're leading${b && !b.dnf ? ', ' + b.code + ' ' + this.gTxt(this.gapOf(G, P, b)) + ' behind' : ''}.`; }
    else { const o = this.gapOf(G, P, lead); ld = o.laps ? ` ${o.laps} lap${o.laps > 1 ? 's' : ''} down on the leader, ${lead.code}.` : ` ${o.g.toFixed(1)}s behind the leader, ${lead.code}.`; }
    return `P${pos} of ${n}. Lap ${lap} of ${L}, ${left === 1 ? 'final lap!' : left + ' to go.'}${ld}${pts}`; },
  /* ---- his tyres ---- */
  aTyres(G) { const P = G.player, t = P.tyre; if (!t) return 'No tyres fitted right now.';
    let r = `You're on ${this.tyTxt(P, 1)}.`; const W = F.TTW && F.TTW[t.c];
    if (P.tt && W && F.ttAvg) { const a = F.ttAvg(P), f = F.ttAvg(P, 'f'), rr = F.ttAvg(P, 'r');
      r += ` Fronts ${Math.round(f)}°, rears ${Math.round(rr)}°: ${a < W[0] ? 'cold, under the window (' + W[0] + '-' + W[1] + '°). Push to warm them.' : a > W[1] ? 'too hot, over the window (' + W[0] + '-' + W[1] + '°). Be smooth.' : 'in the window.'}`; }
    if (G.session === 'race' && G.phase === 'go' && !P.finished) { const w = t.wear || 0, per = this.perLap(G, P), left = G.raceLaps() - (P.lap || 1);
      if (per > 0 && w < 0.78) { const lc = Math.floor((0.78 - w) / per); if (lc < left) r += ` About ${lc} lap${lc === 1 ? '' : 's'} before they drop off.`; else r += ' They should last to the flag.'; }
      else if (w >= 0.78) r += ' They\'re on the cliff!'; }
    return r; },
  /* wear per lap: what his set has really done (2+ laps on it), else the game's tyre model for this race */
  perLap(G, c) { const t = c.tyre; if (!t) return 0; const l0 = t.l0 != null ? t.l0 : AGE.get(t), st = l0 != null ? Math.max(0, (c.lap || 0) - l0) : 0, w = t.wear || 0;
    if (st >= 2 && t._w0 != null && w - t._w0 > 0.005) return Math.max(0.002, (w - t._w0) / st);
    const T = F.TYRE && F.TYRE[t.c]; if (!T) return 0; return T.w * (G.wearK || 1) * (F.wxWear ? F.wxWear(t.c, G.wx ? G.wx.w || 0 : 0) : 1); },
  /* ---- weather ---- */
  aWx(G) { const X = G.wx; let f = null; try { f = G.wxFore ? G.wxFore() : null; } catch (e) {}
    if (!X) return 'Dry. No weather on our radar.';
    const w = X.w || 0, r = X.r || 0, A = F.ttAmb ? F.ttAmb(G) : null, race = G.session === 'race';
    let t = r >= 0.05 ? (r > 0.55 ? 'Heavy rain' : 'Light rain') + `, track ${Math.round(w * 100)}% wet.` : w > 0.12 ? `Drying, track ${Math.round(w * 100)}% wet.` : w > 0.02 ? 'Damp, but there\'s a dry line.' : `Dry${X.cloud > 0.5 ? ', cloudy' : ''}.`;
    if (A) t += ` Track ${A.trk}°, air ${A.air}°.`;
    const ft = f && f.t || '';
    if (/RAIN IN/.test(ft)) t += ` Rain expected in about ${ft.replace(/^RAIN IN /, '').toLowerCase()}.`;
    else if (/STOPS ~/.test(ft)) t += ` Rain should stop in about ${ft.split('STOPS ~')[1].toLowerCase()}.`;
    else if (r < 0.05) t += ` No rain expected for the rest of the ${race ? 'race' : 'session'}.`;
    if (F.wxBest && w >= 0.15) { const b = F.wxBest(w); t += b === 'W' ? ' Full wets are the tyre.' : b === 'I' ? ' Inters are the tyre.' : ''; }
    return t; },
  /* ---- the car: engine + brake temperatures, damage, failures (the game has no fuel model, so no fuel talk) ---- */
  aCar(G) { const P = G.player, D = P.dm, K = F.DMK || {}, M = F.MECH || {}, out = [];
    if (P.mech && P.mech.type) { const m = M[P.mech.type]; out.push(`${m ? m.n.charAt(0) + m.n.slice(1).toLowerCase() : 'Car problem'}${P.mech.nurse ? ', nurse it home.' : '.'}`); }
    if (D) { if (D.pun) out.push(`Puncture, ${(F.WNAME || [])[D.pun.w] || 'one tyre'}! Box.`);
      if (P.wingDmg) out.push('Front wing damage, new nose at the stop.');
      if (D.floor) out.push('Floor damage, a bit less grip.');
      if (D.sus > 0) out.push('Suspension damage, the car pulls.');
      if (D.eT != null) out.push(`Engine ${Math.round(D.eT)}°${D.eT > K.eCrit ? ', critical! Lift and coast.' : D.eT > K.eWarn ? ', hot. Lift and coast.' : ', normal.'}${D.eD > 0.3 ? ' Some engine damage.' : ''}`);
      if (D.bC != null) out.push(`Brakes ${Math.round(D.bC)}°${D.bC > K.bCrit ? ', overheating! Brake earlier.' : D.bC > K.bWarn ? ', hot.' : ', OK.'}`);
      if ((D.gD || 0) >= 0.3) out.push(`Gearbox ${D.gD >= 1 ? 'is damaged, careful on the kerbs.' : 'has taken some hits, stay off high kerbs.'}`);
      if ((D.hD || 0) >= 0.3) out.push(`Hydraulics ${D.hD >= 1 ? 'are damaged.' : 'are taking some damage.'}`); }
    if (P.pu && P.pu.soc != null && G.session !== 'tt') { const e = Math.round(P.pu.soc / 4 * 100); out.push(`Battery ${e}%${e < 20 ? ', low! Recharge: lift and coast before the braking zones.' : e < 45 ? ', save a bit for attacking and defending.' : ', OK.'}${P.pu.ot && G.session === 'race' ? ' Overtake is on this lap.' : ''}`); } /* s29m: the 2026 battery */
    if (!out.length) return 'Car looks good from here, no problems.';
    const bad = out.filter(x => !/normal\.|OK\.$/.test(x)).length; return (bad ? '' : 'All good. ') + out.join(' '); },
  /* ---- strategy (race): the game's own tyre model + the stop rule; the next compound is the one the AI strategists would pick (Game.aiNext) ---- */
  aStrat(G) { const P = G.player, L = G.raceLaps(), q = this.rule(G), t = P.tyre;
    try { const SP = P.stPlan; if (G.engOn && G.engOn() && G.phase === 'go' && SP && t && !(F.TYRE[t.c] && F.TYRE[t.c].wet)) { const nx = SP.stops[SP.k || 0], nm = c => F.TYRE[c].n.toLowerCase() + 's'; /* s30w: the answer is his live plan, the same numbers the engineer calls */
        if (!nx) return `No more stops: ${L - P.lap + 1} lap${L - P.lap ? 's' : ''} on these ${nm(t.c)}, ${Math.round((t.wear || 0) * 100)}% worn.`;
        const rj = G.engRejoin(); return `Plan ${SP.id === '-' ? '' : SP.id + ' '}: box lap ${nx.lap} for ${nm(nx.tyre)}${SP.stops.length - (SP.k || 0) > 1 ? ', then lap ' + SP.stops[(SP.k || 0) + 1].lap + ' for ' + nm(SP.stops[(SP.k || 0) + 1].tyre) : ''}. Tyres ${Math.round((t.wear || 0) * 100)}% worn. If you stopped now you'd come out P${rj.pos}.`; } } catch (e) {}
    if (P.dnf) return 'We\'re out of the race, sorry.'; if (P.finished) return 'Race is done. Good job.'; if (!t) return null;
    const nm = c => { const T = F.TYRE && F.TYRE[c]; return T ? T.n.charAt(0) + T.n.slice(1).toLowerCase() + 's' : c; };
    const X = G.wx, ww = X ? X.w || 0 : 0, wet = F.TYRE && F.TYRE[t.c] && F.TYRE[t.c].wet;
    if (!G.pitOn) return 'No pit stops in this race. Bring it home.';
    if (P.pitS || G.pitReq) return 'You\'re boxing this lap. Crew is ready.';
    const lap = G.phase === 'go' ? Math.max(1, P.lap || 1) : 1, after = L - lap, w = t.wear || 0;
    if (F.wxBest) { const b = F.wxBest(ww); if (!wet && b !== 'D' && ww >= 0.15) return { t: `Track is ${Math.round(ww * 100)}% wet, slicks won't work. Box for ${b === 'W' ? 'full wets' : 'inters'}.`, o: after >= 1 && G.phase === 'go' ? { opts: ['BOX NOW', 'STAY OUT'], cb: k => { if (k === 0) G.boxReq(true); } } : {} };
      if (wet && b === 'D') return { t: `Track is drying, ${Math.round(ww * 100)}% wet. Slicks are faster now, box when you're ready.`, o: after >= 1 && G.phase === 'go' ? { opts: ['BOX NOW', 'STAY OUT'], cb: k => { if (k === 0) G.boxReq(true); } } : {} }; }
    if (after < 1) return q.any && !q.done ? 'Final lap, we missed the stop. Bring it home.' : 'Final lap, no stop. Bring it home!';
    const hurt = !!((P.dm && P.dm.pun) || P.wingDmg || P.punct || (P.mech && !P.mech.fix)); /* s29k: damage still means a stop */
    const per = this.perLap(G, P), cliffIn = per > 0 ? Math.max(0, Math.floor((0.78 - w) / per)) : 99, need = q.any && !q.done;
    const sc = G.sc && G.sc.on ? ' Safety car is out: a stop now is cheap.' : '';
    let fc = ''; try { const f = G.wxFore ? G.wxFore() : null, ft = f && f.t || ''; if (/RAIN IN/.test(ft) && !wet) fc = ` Rain expected in about ${ft.replace(/^RAIN IN /, '').toLowerCase()}, we'll call you in for wet tyres when it's time.`; else if (/STOPS ~/.test(ft) && wet) fc = ` Rain should stop in about ${ft.split('STOPS ~')[1].toLowerCase()}, we'll call you in for slicks when it dries.`; } catch (e) {}
    const proj = Math.round(Math.min(1.2, w + per * after) * 100);
    if (!hurt && G.sprint) return `Sprint, no stop. Tyres ${Math.round(w * 100)}% now, about ${Math.min(99, proj)}% at the flag. Bring it home.`; /* s29k: nobody stops in a sprint */
    if (!hurt && !need && lap > L - 2) return `No stop, ${after === 1 ? 'one lap' : after + ' laps'} to go. Tyres ${Math.round(w * 100)}%, nurse them home.`; /* s29k: a stop going into the last lap never pays off */
    if (!need && (w + per * after) <= 0.85) return `No stop needed. Tyres ${Math.round(w * 100)}% now, about ${Math.min(99, proj)}% at the flag.${fc || ' Bring it home.'}`;
    let boxLap = lap + cliffIn;
    if (need) { if (q.stops >= 2) boxLap = Math.min(boxLap, lap + Math.floor(after / 3)); else boxLap = Math.min(boxLap, Math.max(lap, Math.round(L * 0.75))); }
    boxLap = Math.max(lap, Math.min(need ? L - 1 : L - 2, boxLap)); /* s29k: a strategy stop at the end of lap L-2 at the latest */ const lapsAfterStop = Math.max(1, q.stops >= 2 && need ? Math.ceil((L - boxLap) / 2) : L - boxLap);
    let comp = null; try { comp = G.aiNext ? G.aiNext(P, lapsAfterStop) : null; } catch (e) {}
    const why = need ? (q.nS ? `We still need ${q.stops === 1 ? 'one more stop' : q.stops + ' stops'} (three sets).` : 'We still need the second compound.') : `Tyres ${Math.round(w * 100)}% worn, they won't make the flag.`;
    const go = comp ? ` for ${nm(comp)}` : '';
    if (boxLap <= lap) return { t: `${why} Box this lap${go}.${sc}${fc}`, o: { opts: ['BOX NOW', 'STAY OUT'], cb: k => { if (k === 0) G.boxReq(true); } } };
    return `${why} Plan: box on lap ${boxLap} (in ${boxLap - lap} lap${boxLap - lap === 1 ? '' : 's'})${go}.${sc}${fc}`; },
};
// UI: radio box (option buttons), reply menu
document.addEventListener('click', e => { const b = e.target.closest('#radioBox .ro button'); if (b) { e.stopPropagation(); R.pick(+b.dataset.k, b.closest('.rcard')); } }, true);
/* s29g: the menu shows the questions that make sense in this session. s29l (the player: "when I click it in middle of a race it stays open but the back is clear"): it stays
   open after a pick and on taps elsewhere; only the 📻 button closes it (a new session starts closed); body.rm-on moves the answer cards beside it */
function menuVis(m) { const G = F.Game, v = R.askVis(G); m.querySelectorAll('button[data-r]').forEach(b => { const k = +b.dataset.r; b.hidden = k >= 4 && !v[k]; }); m.dataset.s = G ? G.session || '' : ''; }
/* s30w: pointerdown, not click: iOS can skip the click of a tap made while another finger holds a pedal (the click that follows is ignored) */
let rmPd = 0; const rb = $('#radioBtn'); if (rb) { rb.addEventListener('pointerdown', e => { if (!R.thOn()) return; /* s30z: below PRO the s30v click toggle */ e.stopPropagation(); rmPd = Date.now(); R.thumb(); }); rb.addEventListener('click', e => { e.stopPropagation(); if (R.thOn() && Date.now() - rmPd < 800) return; R.thumb(); }); }
const rm = $('#radioMenu'); if (rm) { const go = e => { e.stopPropagation(); const b = e.target.closest('button[data-r]'); if (!b) return; if (!R.thOn()) { if (e.type !== 'click') return; R.reply(+b.dataset.r); menuVis(rm); return; } /* s30z: below PRO the menu stays open after a pick (s30v) */ if (e.type === 'click' && Date.now() - rmPd < 800) return; if (e.type === 'pointerdown') rmPd = Date.now(); R.menuSet(false); R.reply(+b.dataset.r); };
  rm.addEventListener('pointerdown', go); rm.addEventListener('click', go); ['touchstart', 'touchend'].forEach(t => rm.addEventListener(t, e => e.stopPropagation(), { passive: true })); }
document.addEventListener('pointerdown', function prime() { if (!R.vOn()) return; document.removeEventListener('pointerdown', prime, true); R.vPrime(); }, true); /* s30w: iOS speaks only after a tap */
/* s29l: no close-on-outside-tap any more (his thumbs on the wheel / pedals must not shut it) */
})();
