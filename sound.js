/* F1 Drive — game sound (WebAudio).
   s27d: the player's engine now plays rpm-banded loops (snd/eng26.wav, 5 rpm bands x on/off throttle, crossfaded and
   pitch-shifted by rpm). The loops are rendered offline from a model fitted to real 2026 onboard audio: harmonic
   balance per engine order (order 2 = rpm/30 Hz strongest, every half-order present), the broadband noise floor,
   cycle-to-cycle roughness. No broadcast audio is shipped. Gearbox retuned to the measured 2026 behaviour: grid hold
   ~11.5k rpm, upshifts ~12k dropping ~1.3-2.5k, aggressive downshifts that keep 8.5-12k under braking.
   s27a (kept: turbo, crackle, limiters, AI voices, HUD gear): a 2026 F1 power unit (1.6 L turbo V6 + 350 kW MGU-K): 8-speed gearbox model with real upshift cuts and
   downshift blips, firing-order harmonics (order 3 = rpm/20 Hz) through exhaust/intake resonances, combustion rasp,
   turbo whistle + whoosh, MGU-K whine, lift-off crackle, pit-limiter stutter, rev limiter, idle.
   Nearby cars: up to 3 voices with real Doppler + distance + pan. Plus tyre squeal, kerbs, impacts, lights, beeps. */
(() => {
'use strict';
const KEY = 'f1d_mute';
const S = window.Sfx = { ctx: null, on: false, muted: (() => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } })() };
let master, bus, comp, noiseBuf, last = {};
let E = null, ai = [], sqF, sqG, kerbO, kerbG;
/* gearbox: km/h at the 12,000 rpm limit in each gear (2026: ~350 km/h in 8th) */
const GT = [0, 116, 150, 184, 216, 248, 282, 318, 356], RL = 12200, IDLE = 4100, NV = 3;
/* s27d engine loops: offset/length in samples inside snd/eng26.wav (22.05 kHz mono), rpm each loop was rendered at, on = full load (1) or overrun (0) */
const LOOPS = [[0, 26460, 5200.0, 1], [26460, 22050, 5160.0, 0], [48510, 26460, 7200.0, 1], [74970, 22050, 7200.0, 0], [97020, 26460, 9000.0, 1], [123480, 22050, 9000.0, 0], [145530, 26460, 10500.0, 1], [171990, 22050, 10560.0, 0], [194040, 26460, 11900.0, 1], [220500, 22050, 11880.0, 0]];
const BANDS = [5200, 7200, 9000, 10500, 11900];
const A26 = [0.0677, 0.1466, 0.2397, 0.61, 0.1783, 0.36, 0.2666, 0.2078, 0.1423, 0.1314, 0.1528, 0.1833, 0.1603, 0.1866, 0.1901, 0.1831, 0.1607, 0.1559, 0.1348, 0.1243, 0.0818, 0.0816, 0.0717, 0.0551, 0.0532, 0.0437, 0.0354, 0.0366, 0.0327, 0.0301, 0.0277, 0.0276, 0.0222, 0.0222, 0.0209, 0.0206, 0.0201, 0.0185, 0.0171, 0.0181];
let SAMP = null, sampBuf = null, sampErr = 0;
try { SAMP = fetch('snd/eng26.wav?v=' + (window.F1D_VERSION || 's31d7')).then(r => { if (!r.ok) throw new Error('eng26 ' + r.status); return r.arrayBuffer(); }); SAMP.catch(() => { sampErr = 1; }); } catch (e) { sampErr = 1; }
/* s30o: CLASSIC cars. CUR = the player's engine/gearbox profile: the 2026 power unit by default (exactly the numbers above), or a classic car's own
   (gears, rev limit, idle, shift time, turbo / supercharger / fan). A classic car's engine voice = 8 loops (4 rpm bands x on/off throttle) rendered here
   from a pulse model of its engine: one exhaust pulse per firing (cylinders, firing pattern per layout: straight-4/6/8, V6, cross-plane V8 burble,
   flat-plane DFV, V10, V12, flat-12, turbo V6), each a damped resonance + a little rasp, so each car has its own pitch, rhythm and colour. */
const CUR0 = { R0: 12000, N: 8, GT, IDLE, RL, shT: 0.11, tb: 1, cl: null };
let CUR = CUR0, CL = null;
const PAT = { i4: [1, .9, 1.06, .95], i6: [1, .95, 1.03, .97, 1.02, .94], i8: [1, .93, 1.04, .96, 1.02, .95, 1.05, .92], v6: [1, .82, 1, .84, 1, .82], v8x: [1, .6, 1, 1, .6, 1, .6, .6],
  dfv: [1, .74, 1, .76, 1, .74, 1, .78], v8f: [1, .84, 1, .86, 1, .84, 1, .86], v8s: [1, .88, 1, .9, 1, .88, 1, .9], f12: [1, .95, 1, .96, 1, .95, 1, .97, 1, .95, 1, .96], v12: [1, .93, 1, .95, 1, .94, 1, .93, 1, .95, 1, .94],
  v10: [1, .86, 1, .9, 1, .86, 1, .9, 1, .88], v6t: [1, .9, 1, .92, 1, .9] };
function clRender(sp) { const c = S.ctx, sr = c.sampleRate, nc = sp.c, pat = PAT[sp.k] || [1], low = sp.k === 'i4' ? 0.55 : sp.k[0] === 'i' ? 0.35 : sp.k === 'v8x' ? 0.4 : sp.k === 'v6t' ? 0.3 : 0.18;
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const bands = [0.3, 0.5, 0.7, 0.9].map(f => Math.round(sp.rpm * f)), out = { bufs: [], rpm: [], on: [], bands };
  for (const br of bands) for (const on of [1, 0]) { const fc = br / 120, ncy = Math.max(4, Math.round(0.36 * fc)), L = Math.round(ncy * sr / fc), d = new Float32Array(L), T = L / ncy;
    const fr = sp.res * (0.62 + 0.38 * br / sp.rpm), tau = (sp.tau / 1000) * (on ? 1 : 0.7) * sr, K = Math.min(L, Math.round(tau * 6)), w = 2 * Math.PI * fr / sr, wl = w * 0.33, nA = on ? 0.04 + 0.06 * (sp.ex || 0.6) : 0.16;
    const ker = new Float32Array(K); for (let i = 0; i < K; i++) { const e = Math.exp(-i / tau); ker[i] = e * Math.sin(w * i) + low * Math.exp(-i / (tau * 2.2)) * Math.sin(wl * i); }
    for (let cy = 0; cy < ncy; cy++) for (let k = 0; k < nc; k++) { const t0 = Math.round(cy * T + (k / nc) * T + (rnd() - 0.5) * T * 0.004), a = pat[k % pat.length] * (on ? 1 : 0.4 + 0.5 * rnd()) * (1 + (rnd() - 0.5) * 0.08);
      for (let i = 0; i < K; i++) { const j = (t0 + i) % L; d[j] += a * (ker[i] + nA * (rnd() * 2 - 1) * Math.exp(-i / (tau * 0.5))); } }
    /* colour: a one-pole low-pass (turbo cars are muffled), then normalise */
    const a1 = 1 - Math.exp(-2 * Math.PI * (900 + 4200 * (sp.br || 0.6)) / sr); let y = 0, y2 = 0, pk = 1e-6; for (let pass = 0; pass < 2; pass++) for (let i = 0; i < L; i++) { y += a1 * (d[i] - y); y2 += a1 * (y - y2); if (pass) { d[i] = y2; pk = Math.max(pk, Math.abs(y2)); } } /* two poles, run twice round the loop so the start joins the end */
    const g = (on ? 0.9 : 0.5) / pk; for (let i = 0; i < L; i++) d[i] *= g;
    const b = c.createBuffer(1, L, sr); b.getChannelData(0).set(d); out.bufs.push(b); out.rpm.push(120 * sr / T); out.on.push(on); }
  return out; }
function clGears(sp) { const n = sp.gears, r1 = n >= 7 ? 0.3 : n === 6 ? 0.34 : n === 5 ? 0.4 : 0.48, top = sp.top * 1.03, gt = [0]; for (let g = 1; g <= n; g++) gt.push(Math.round(top * (r1 + (1 - r1) * Math.pow((g - 1) / Math.max(1, n - 1), 0.85))));
  return gt; }
function clMount() { if (!S.ctx || !E || !CUR.cl) return; if (CL && CL.id === CUR.cl.id) return; clDrop(); const sp = CUR.cl.s;
  try { CL = Object.assign(clRender(sp), { id: CUR.cl.id, src: [], gs: [] }); const t = S.ctx.currentTime + 0.05;
    for (let i = 0; i < CL.bufs.length; i++) { const g = gain(0), s = S.ctx.createBufferSource(); s.buffer = CL.bufs[i]; s.loop = true; s.playbackRate.value = GB.rpm / CL.rpm[i]; s.connect(g); g.connect(E.mix); s.start(t, 0); CL.src.push(s); CL.gs.push(g); }
    CL.ready = 1; } catch (e) { CL = null; } }
function clDrop() { if (!CL) return; for (const s of CL.src) try { s.stop(); s.disconnect(); } catch (e) {} for (const g of CL.gs) try { g.disconnect(); } catch (e) {} CL = null; }
/* the player's car: null = the 2026 car; a classic = { id, s: its sound spec } (classic.js) */
S.setCar = (cl) => { if (!cl || !cl.s) { if (CUR !== CUR0) { CUR = CUR0; clDrop(); } return; } if (CUR.cl && CUR.cl.id === cl.id) { clMount(); return; } const sp = cl.s;
  CUR = { R0: sp.rpm, N: sp.gears, GT: clGears(sp), IDLE: sp.idle, RL: Math.round(sp.rpm * 1.015), shT: sp.man ? 0.26 : 0.1, tb: sp.tb ? 4.5 * sp.tb : 0.12, cl, man: !!sp.man, sc: !!sp.sc, fan: !!sp.fan,
    tone0: 2400 + 3200 * (sp.br || 0.6), tone1: 2200 + 4800 * (sp.br || 0.6) };
  GB.gear = Math.min(GB.gear, CUR.N); clMount(); };
S.carNow = () => (CUR.cl ? CUR.cl.id : null);
S._cl = () => (CL ? { id: CL.id, ready: CL.ready, n: CL.src.length, rpm: CL.rpm.map(Math.round), bands: CL.bands } : null); S._clRender = clRender; /* tests */
const GB = S.gb = { gear: 1, rpm: IDLE, tgt: IDLE, blip: 0, cut: 0, tShift: -9, lastThr: 0, boost: 0, lim: 0, t: 0, ms: 0, n: 0 };
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
function noise(len) { const c = S.ctx, b = c.createBuffer(1, Math.floor(c.sampleRate * len), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
function loopNoise() { const s = S.ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.loopStart = Math.random(); s.start(0, Math.random() * 1.5); return s; }
function filt(type, f, q, g) { const b = S.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; if (g != null) b.gain.value = g; return b; }
function gain(v) { const g = S.ctx.createGain(); g.gain.value = v; return g; }
function osc(type, f) { const o = S.ctx.createOscillator(); if (typeof type === 'string') o.type = type; else o.setPeriodicWave(type); o.frequency.value = f; o.start(); return o; }
function chain() { for (let i = 0; i < arguments.length - 1; i++) arguments[i].connect(arguments[i + 1]); return arguments[arguments.length - 1]; }
function wave26() { const N = A26.length, re = new Float32Array(N + 1), im = new Float32Array(N + 1); let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let n = 1; n <= N; n++) { const ph = rnd() * Math.PI * 2; re[n] = A26[n - 1] * Math.sin(ph); im[n] = A26[n - 1] * Math.cos(ph); }
  return S.ctx.createPeriodicWave(re, im); }
function shaper(k) { const ws = S.ctx.createWaveShaper(), cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; cv[i] = Math.tanh(x * k) / Math.tanh(k); } ws.curve = cv; return ws; }
function build() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  let c; try { c = S.ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { c = S.ctx = new AC(); }
  noiseBuf = noise(2);
  master = gain(0);
  const lim = c.createDynamicsCompressor(); lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.12;
  master.connect(lim); lim.connect(c.destination);
  comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 8; comp.ratio.value = 3.5; comp.attack.value = 0.004; comp.release.value = 0.18; comp.connect(master);
  bus = gain(0.36); bus.connect(comp);
  const WA = wave26();
  /* --- player power unit (s27d): 10 looped sources (5 rpm bands x on/off) -> mix -> shift cut -> limiter stutter -> tone -> bus.
     Until the loops decode, a measured-harmonics oscillator stands in (E.fb). --- */
  E = { src: [], gs: [], ready: 0 };
  E.mix = gain(1); E.sh = gain(1); E.lim = gain(1); E.tone = filt('lowpass', 7000, 0.6); E.g = gain(0);
  chain(E.mix, E.sh, E.lim, E.tone, E.g, bus);
  E.fb = osc(WA, 90); E.fbG = gain(0); E.fbJ = chain(loopNoise(), filt('lowpass', 40, 0.7), gain(0)); E.fbJ.connect(E.fb.frequency); chain(E.fb, E.fbG, E.mix);
  for (let i = 0; i < LOOPS.length; i++) { const g = gain(0); g.connect(E.mix); E.gs.push(g); }
  /* broadband floor that the loops carry is engine noise; road + wind rush grows with speed on its own */
  E.wind = gain(0); chain(loopNoise(), filt('bandpass', 700, 0.45), filt('lowpass', 2600, 0.7), E.wind, bus);
  /* pit / rev limiter stutter: square LFO on the limiter gain */
  E.lfo = osc('square', 12.5); E.lfoG = gain(0); E.lfo.connect(E.lfoG); E.lfoG.connect(E.lim.gain);
  /* turbo (no MGU-H in 2026): a faint whistle + intake whoosh; real 2026 onboards show no strong whistle line */
  E.tw = osc('sine', 2500); E.twG = gain(0); chain(E.tw, E.twG, bus);
  E.wf = filt('bandpass', 1600, 1.1); E.wG = gain(0); chain(loopNoise(), E.wf, E.wG, bus);
  /* s30o: supercharger whine (Alfa 158) and the fan roar (Brabham BT46B): silent unless the classic car has one */
  E.scO = osc('sawtooth', 900); E.scF = filt('bandpass', 1400, 3); E.scG = gain(0); chain(E.scO, E.scF, E.scG, bus);
  E.fanF = filt('bandpass', 500, 0.9); E.fanG = gain(0); chain(loopNoise(), E.fanF, E.fanG, bus); E.fanO = osc('triangle', 120); E.fanOG = gain(0); chain(E.fanO, E.fanOG, bus);
  /* drivetrain whine: real 2026 onboards carry faint lines at ~72 Hz per m/s of road speed (about 6 kHz at 300 km/h) */
  E.k = osc('sine', 600); E.k2 = osc('sine', 900); E.kf = filt('bandpass', 1800, 2); E.kG = gain(0); E.k2G = gain(0);
  E.kj = chain(loopNoise(), filt('lowpass', 12, 0.7), gain(6)); E.kj.connect(E.k.frequency);
  E.k.connect(E.kf); chain(E.kf, E.kG, bus); E.k2.connect(E.k2G); E.k2G.connect(E.kG);
  /* crackle / shift clicks bus */
  E.pop = chain(gain(1), filt('highpass', 350, 0.7)); E.pop.connect(bus);
  /* --- nearby cars: NV voices (Doppler, distance, pan); each plays the 10.5k full-load loop once it decodes --- */
  for (let k = 0; k < NV; k++) {
    const o = osc(WA, 50), og = gain(1), f = filt('lowpass', 1500, 0.8), g = gain(0), p = c.createStereoPanner ? c.createStereoPanner() : null;
    chain(o, og, f); chain(f, filt('highpass', 90, 0.7), g); if (p) { g.connect(p); p.connect(bus); } else g.connect(bus);
    ai.push({ o, og, f, g, p, s: null, car: null, pv: 0, thr: 0, cut: 0 });
  }
  if (SAMP) SAMP.then(ab => new Promise((res, rej) => { try { const pr = c.decodeAudioData(ab, res, rej); if (pr && pr.catch) pr.catch(rej); } catch (e) { rej(e); } }))
    .then(buf => { sampBuf = buf; attachLoops(); }).catch(() => { sampErr = 1; });
  if (CUR.cl) clMount();
  /* tyre squeal: band-passed noise */
  sqF = filt('bandpass', 2600, 6); sqG = gain(0); chain(loopNoise(), sqF, sqG, comp);
  /* kerb rumble: low square chopped */
  kerbO = osc('square', 38); kerbG = gain(0); chain(kerbO, filt('lowpass', 220), kerbG, comp);
  return true;
}
/* s27d: slice the loop file into one AudioBuffer per loop and start a looping source for each (player + AI voices) */
function attachLoops() {
  if (!sampBuf || !E || E.ready) return; const c = S.ctx, d = sampBuf.getChannelData(0), sr = sampBuf.sampleRate, t = c.currentTime;
  const q = sr / 22050; /* decodeAudioData resamples the 22.05 kHz file to the context rate: scale the offsets */
  E.bufs = LOOPS.map(L => { const a = Math.round(L[0] * q), n = Math.round(L[1] * q), b = c.createBuffer(1, n, sr); b.getChannelData(0).set(d.subarray(a, a + n)); return b; });
  /* every loop starts on a cycle boundary at the same instant and all rates follow the same rpm, so the harmonics of the
     loops being crossfaded stay phase-locked (no comb holes while the revs sweep through a band) */
  const t0 = t + 0.05; for (let i = 0; i < LOOPS.length; i++) { const s = c.createBufferSource(); s.buffer = E.bufs[i]; s.loop = true; s.connect(E.gs[i]); s.playbackRate.value = GB.rpm / LOOPS[i][2]; s.start(t0, 0); E.src.push(s); }
  for (const vo of ai) { const s = c.createBufferSource(); s.buffer = E.bufs[6]; s.loop = true; s.connect(vo.f); s.start(t, Math.random()); vo.s = s; vo.og.gain.setTargetAtTime(0, t, 0.05); }
  E.ready = 1;
}
S.unlock = () => {
  if (!S.ctx && !build()) return;
  if (S.ctx.state !== 'running' && !document.hidden) { try { S.ctx.resume(); } catch (e) {} }
  if (!S._u) { S._u = 1; try { const b = S.ctx.createBuffer(1, 1, 22050), s = S.ctx.createBufferSource(); s.buffer = b; s.connect(S.ctx.destination); s.start(0); } catch (e) {} } /* iOS: a silent buffer inside the first tap unlocks output */
  S.on = true;
};
['pointerdown', 'touchstart', 'touchend', 'keydown'].forEach(ev => window.addEventListener(ev, S.unlock, { passive: true }));
document.addEventListener('visibilitychange', () => { if (!S.ctx) return; if (document.hidden) S.ctx.suspend(); else if (!S.muted) S.ctx.resume(); });
S.setMuted = m => { S.muted = m; try { localStorage.setItem(KEY, m ? '1' : '0'); } catch (e) {} const b = document.getElementById('sndBtn'); if (b) b.textContent = m ? '🔇' : '🔊'; if (S.ctx) { if (m) master.gain.setTargetAtTime(0, S.ctx.currentTime, 0.03); } /* s30z: muting stops the engineer's voice at once (queue dropped, line cut); un-muting (a tap) primes iOS speech for the next new line */
  try { const Rd = window.Radio; if (m) { if (Rd && Rd.vStop) Rd.vStop(); else if (window.speechSynthesis) speechSynthesis.cancel(); } else if (Rd && Rd.vPrime && !Rd._primed) Rd.vPrime(); } catch (e) {} };
S.isMuted = () => S.muted;
function ramp(p, v, tc) { p.setTargetAtTime(v, S.ctx.currentTime, tc || 0.04); }
/* one-shot sounds */
S.beep = (f, d, type, vol) => { if (!S.ctx || S.muted) return; const c = S.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = type || 'sine'; o.frequency.value = f; g.gain.setValueAtTime(vol || 0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.05); };
S.thud = (k) => { if (!S.ctx || S.muted) return; const c = S.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.value = 380; g.gain.setValueAtTime(0.9 * k, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35); s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + 0.4);
  const o = c.createOscillator(), og = c.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.25); og.gain.setValueAtTime(0.7 * k, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.3); o.connect(og); og.connect(master); o.start(t); o.stop(t + 0.32); };
S.radio = () => { if (!S.ctx || S.muted) return; const c = S.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 1.2; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.22, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22); s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + 0.25); S.beep(1250, 0.07, 'square', 0.1); setTimeout(() => S.beep(1650, 0.07, 'square', 0.08), 90); }; /* team radio click + static */
/* s28i: a short engine rev for the car select (blip up to ~11,500 rpm and back), straight to the speakers so it plays in the menus too; silent when muted */
S.rev = () => { if (S.muted) return; if (!S.ctx) S.unlock(); const c = S.ctx; if (!c || c.state !== 'running') return; const now = c.currentTime; if (S._revT && now - S._revT < 0.35) return; S._revT = now;
  try { const out = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(2600, now); lp.frequency.linearRampToValueAtTime(6500, now + 0.32); lp.frequency.exponentialRampToValueAtTime(1800, now + 1.2);
    out.gain.setValueAtTime(0.0001, now); out.gain.exponentialRampToValueAtTime(0.5, now + 0.06); out.gain.setValueAtTime(0.5, now + 0.4); out.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
    lp.connect(out); out.connect(c.destination);
    const B = E && E.bufs; let s;
    if (CUR.cl && !CL && E) clMount();
    if (CUR.cl && CL && CL.ready) { s = c.createBufferSource(); s.buffer = CL.bufs[4]; s.loop = true; const lr = CL.rpm[4], r0 = CUR.IDLE * 1.4 / lr, r1 = CUR.R0 * 0.94 / lr; s.playbackRate.setValueAtTime(r0, now); s.playbackRate.exponentialRampToValueAtTime(r1, now + (CUR.man ? 0.42 : 0.34)); s.playbackRate.exponentialRampToValueAtTime(r0 * 0.9, now + 1.2); } /* s30o: the classic car revs with its own engine */
    else if (B && B[6]) { s = c.createBufferSource(); s.buffer = B[6]; s.loop = true; const r0 = 5200 / LOOPS[6][2], r1 = 11500 / LOOPS[6][2]; s.playbackRate.setValueAtTime(r0, now); s.playbackRate.exponentialRampToValueAtTime(r1, now + 0.34); s.playbackRate.exponentialRampToValueAtTime(r0 * 0.9, now + 1.2); }
    else { s = c.createOscillator(); s.type = 'sawtooth'; s.frequency.setValueAtTime(5200 / 20, now); s.frequency.exponentialRampToValueAtTime(11500 / 20, now + 0.34); s.frequency.exponentialRampToValueAtTime(4600 / 20, now + 1.2); }
    s.connect(lp); s.start(now); s.stop(now + 1.3); s.onended = () => { try { out.disconnect(); } catch (e) {} };
  } catch (e) {} };
S.cheer = () => { if (!S.ctx || S.muted) return; const c = S.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise(3.5); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 0.5; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.6); g.gain.linearRampToValueAtTime(0, t + 3.4); s.connect(f); f.connect(g); g.connect(master); s.start(t); };
/* s30o: wastegate chatter: a quick run of high hissing chuffs */
function wastegate(t0, b) { const c = S.ctx, n = 5 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) { const t = t0 + 0.03 + i * (0.045 + Math.random() * 0.03), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), d = 0.03;
  s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 2400 + Math.random() * 1500; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime((0.05 + 0.08 * b) * (1 - i / (n + 2)), t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + d);
  s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random() * 1.5); s.stop(t + d + 0.02); } }
/* an exhaust pop: a 10-35 ms band-passed noise crack */
function pop(t, k, f) { const c = S.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), d = 0.012 + Math.random() * 0.025;
  s.buffer = noiseBuf; b.type = 'bandpass'; b.frequency.value = f || (500 + Math.random() * 1700); b.Q.value = 1.4; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(k, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0005, t + d);
  s.connect(b); b.connect(g); g.connect(E.pop); s.start(t, Math.random() * 1.8); s.stop(t + d + 0.02); }
function crackle(n, spread, k) { const t0 = S.ctx.currentTime + 0.03; for (let i = 0; i < n; i++) { const u = Math.pow(Math.random(), 1.6); pop(t0 + u * spread, k * (1 - 0.6 * u) * (0.5 + Math.random() * 0.7)); } }
function shiftUp(t) { const g = E.sh.gain; g.cancelScheduledValues(t); g.setValueAtTime(1, t); if (CUR.man) { g.linearRampToValueAtTime(0.12, t + 0.02); g.setValueAtTime(0.12, t + 0.13); g.linearRampToValueAtTime(1, t + 0.2); pop(t + 0.01, 0.06, 900); return; } /* s30o: an H-pattern gearbox: a real lift and a longer gap */ g.linearRampToValueAtTime(0.42, t + 0.008); g.setValueAtTime(0.42, t + 0.03); g.linearRampToValueAtTime(1, t + 0.06); pop(t + 0.005, 0.07, 1200); }
function shiftDown(t) { const g = E.sh.gain; g.cancelScheduledValues(t); g.setValueAtTime(1, t); g.linearRampToValueAtTime(0.5, t + 0.012); g.linearRampToValueAtTime(1.45, t + 0.04); g.linearRampToValueAtTime(1, t + 0.13);
  if (Math.random() < 0.8) crackle(1 + Math.floor(Math.random() * 3), 0.16, 0.12); }
/* gearbox + rpm model (runs even when muted: the HUD gear reads it) */
function gbStep(G, dt) {
  const P = G.player; if (!P) return;
  const kmh = Math.max(0, P.speed || 0) * 3.6, inp = P.inp || {};
  const thr = G.phase === 'lights' ? clamp(G.gridGas || 0, 0, 1) : clamp(Math.max(P.throttle || 0, inp.gas || 0), 0, 1), brk = clamp(Math.max(P.brake || 0, inp.brake || 0), 0, 1);
  const now = (GB.t += dt), C = CUR, kR = C.R0 / 12000, kL = (C.R0 - C.IDLE) / (12000 - 4100); let g = clamp(GB.gear | 0, 1, C.N), ev = 0;
  const rin = n => kmh / C.GT[n] * C.R0;
  if (G.pitLimiter) { let pg = 1; for (let n = 1; n <= 3; n++) if (rin(n) >= 6000 * kR) pg = n; if (pg !== g && now - GB.tShift > 0.15) { ev = pg > g ? 1 : -1; g = pg; } }
  else if (now - GB.tShift > C.shT) {
    /* s27d, measured on 2026 onboards: full-throttle upshifts at ~12k; under braking the drivers rip down the box early so
       the revs stay 9-12k (each blip lands ~11.5-12k); a lift without braking holds the gear down to ~8.8k */
    const up = (11000 + 1150 * thr) * kR, dn = (brk > 0.25 ? 11700 : thr < 0.1 ? 8800 : 7000) * kR;
    const rs = g === 1 && G.phase !== 'lights' ? Math.max(rin(1), C.IDLE + ((GB.thrPk || 0) * 5200 + (GB.thrPk || 0) * 2800 * clamp(kmh / 108, 0, 1)) * kL) : rin(g);
    if (g < C.N && rs > up && thr > 0.15) { g++; ev = 1; }
    else if (g > 1 && (brk > 0.25 ? rin(g - 1) < dn : rin(g) < dn && rin(g - 1) < 11600 * kR)) { g--; ev = -1; }
    else if (kmh < 3 && g > 1) { g = 1; }
  }
  if (ev) { GB.tShift = now; GB.n++; if (ev < 0) GB.blip = 1; }
  GB.gear = g;
  let r = rin(g);
  /* grid: 2026 cars hold ~11-11.5k for turbo boost (no MGU-H); off the line the clutch slips so the revs only dip to ~8.5-9k */
  /* the clutch slips off the line: the revs dip from the ~11.4k grid hold to ~9.5k and stay there until 1st gear catches up
     (drivers are flat out for the first seconds, so a brief lift there does not drop the revs) */
  if (G.phase === 'lights') GB.goT = now; const launch = now - (GB.goT || -99) < 4;
  GB.thrPk = Math.max(launch ? Math.max(thr, 0.92) : thr, (GB.thrPk || 0) - dt / 1.2);
  if (G.phase === 'lights') r = Math.max(r, C.IDLE + thr * 7300 * kL);
  else if (g === 1) r = Math.max(r, (C.IDLE + GB.thrPk * 5200 * kL) + GB.thrPk * 2800 * kL * clamp(kmh / 108, 0, 1));
  if (P.dnf && kmh < 3) r = 0;
  r = Math.max(r, P.dnf ? 0 : C.IDLE * (0.97 + 0.03 * Math.sin(now * 7.3)));
  GB.lim = 0; if (r > C.RL) { r = C.RL; GB.lim = thr > 0.5 ? 1 : 0; }
  GB.blip = Math.max(0, GB.blip - dt / (C.man ? 0.2 : 0.12));
  r += GB.blip * 700 * kR;
  const tc = ev ? 0.02 : 0.05; GB.rpm += (r - GB.rpm) * (1 - Math.exp(-dt / tc)); if (ev > 0) GB.rpm = r; GB.tgt = r;
  GB.thr = thr; GB.brk = brk; GB.kmh = kmh; GB.ev = ev;
  return ev;
}
S.gear = () => GB.gear;
S.loopsReady = () => !!(E && E.ready);
/* per-frame update from the game loop */
S.update = (G, dt) => {
  const t0 = performance.now();
  let ev = 0; try { if (G && G.player && dt > 0 && G.running) ev = gbStep(G, Math.min(dt, 0.1)); } catch (e) {}
  if (!S.ctx || !S.on) return;
  const t = S.ctx.currentTime, active = G && G.running && !G.paused && !S.muted && !document.hidden;
  ramp(master.gain, active ? 0.9 : 0, 0.08);
  if (!active) { last.contact = G ? G.contactT : 0; return; }
  const P = G.player, KMH = 3.6, v = Math.max(0, P.speed || 0);
  /* --- player power unit (s27d loops) --- */
  const rpm = GB.rpm, rn = clamp((rpm - CUR.IDLE) / (CUR.RL - CUR.IDLE), 0, 1), thr = GB.thr || 0, brk = GB.brk || 0, off = rpm < 100;
  /* load: full-load loops on throttle, overrun loops off it */
  const lt = thr > 0.12 ? 0.6 + 0.4 * thr : 0; GB.lw = (GB.lw || 0) + (lt - (GB.lw || 0)) * (1 - Math.exp(-dt / (lt > (GB.lw || 0) ? 0.04 : 0.07)));
  const lw = clamp(GB.lw, 0, 1), won = Math.sqrt(lw), wof = Math.sqrt(1 - lw);
  let bi = 0; while (bi < BANDS.length - 2 && rpm > BANDS[bi + 1]) bi++;
  const bx = clamp(Math.log(Math.max(rpm, 1) / BANDS[bi]) / Math.log(BANDS[bi + 1] / BANDS[bi]), 0, 1), wa = Math.cos(bx * Math.PI / 2), wb = Math.sin(bx * Math.PI / 2);
  if (CUR.cl && !CL) clMount();
  if (CUR.cl && CL && CL.ready) { /* s30o: the classic car's own engine (4 bands x on/off), same crossfade as the 2026 loops */
    const BD = CL.bands; let ci = 0; while (ci < BD.length - 2 && rpm > BD[ci + 1]) ci++;
    const cx = clamp(Math.log(Math.max(rpm, 1) / BD[ci]) / Math.log(BD[ci + 1] / BD[ci]), 0, 1), ca = Math.cos(cx * Math.PI / 2), cb = Math.sin(cx * Math.PI / 2);
    for (let i = 0; i < CL.src.length; i++) { const b = i >> 1, on = (i & 1) === 0, wB = b === ci ? ca : b === ci + 1 ? cb : 0, w = off ? 0 : wB * (on ? won : wof);
      CL.src[i].playbackRate.setTargetAtTime(Math.max(0.05, rpm / CL.rpm[i]), t, 0.012); if (w > 0 || CL.gs[i]._w > 0) ramp(CL.gs[i].gain, w, 0.02); CL.gs[i]._w = w; }
    if (E.ready) for (let i = 0; i < LOOPS.length; i++) if (E.gs[i]._w > 0) { ramp(E.gs[i].gain, 0, 0.03); E.gs[i]._w = 0; }
    ramp(E.fbG.gain, 0, 0.1);
  } else if (E.ready) {
    for (let i = 0; i < LOOPS.length; i++) {
      const b = i >> 1, on = (i & 1) === 0, wB = b === bi ? wa : b === bi + 1 ? wb : 0, w = off ? 0 : wB * (on ? won : wof);
      E.src[i].playbackRate.setTargetAtTime(rpm / LOOPS[i][2], t, 0.012);
      if (w > 0 || E.gs[i]._w > 0) ramp(E.gs[i].gain, w, 0.02);
      E.gs[i]._w = w;
    }
    ramp(E.fbG.gain, 0, 0.1);
  } else {
    E.fb.frequency.setTargetAtTime(Math.max(1, rpm / 120), t, 0.012); E.fbJ.gain.setTargetAtTime(rpm / 120 * 0.006, t, 0.05); ramp(E.fbG.gain, off ? 0 : 0.32, 0.05);
  }
  E.tone.frequency.setTargetAtTime(CUR.cl ? CUR.tone0 + CUR.tone1 * lw : 3800 + 4200 * lw, t, 0.05);
  /* s30o: supercharger whine rises with the revs (Alfa 158); the fan car's fan is driven off the gearbox: its roar follows the engine */
  if (CUR.sc) { const f = rpm / 60 * 5.2; E.scO.frequency.setTargetAtTime(Math.max(40, f), t, 0.02); E.scF.frequency.setTargetAtTime(Math.max(80, f), t, 0.03); ramp(E.scG.gain, off ? 0 : 0.035 * rn * (0.35 + 0.65 * lw), 0.05); } else if (E.scG.gain.value > 0) ramp(E.scG.gain, 0, 0.05);
  if (CUR.fan) { const f = rpm / 60; E.fanF.frequency.setTargetAtTime(220 + f * 2.2, t, 0.05); E.fanO.frequency.setTargetAtTime(Math.max(20, f * 0.6 * 6), t, 0.03); ramp(E.fanG.gain, off ? 0 : 0.05 + 0.12 * rn, 0.06); ramp(E.fanOG.gain, off ? 0 : 0.012 + 0.02 * rn, 0.06); }
  else if (E.fanG.gain.value > 0) { ramp(E.fanG.gain, 0, 0.05); ramp(E.fanOG.gain, 0, 0.05); }
  ramp(E.g.gain, off ? 0 : (0.5 + 0.5 * rn) * (0.5 + 0.5 * lw) * 1.8 * (P.garage ? 0.6 : 1), 0.03);
  ramp(E.wind.gain, 0.012 * Math.pow(Math.min(1.2, v / 90), 2), 0.1);
  /* limiter stutter: pit lane (throttle on against the limiter) or the rev limiter */
  const stut = (G.pitLimiter && thr > 0.3) ? 0.36 : GB.lim ? 0.3 : 0;
  E.lfo.frequency.setTargetAtTime(G.pitLimiter ? 12.5 : 22, t, 0.05); ramp(E.lfoG.gain, stut, 0.02); ramp(E.lim.gain, 1 - stut, 0.02);
  if (ev > 0) shiftUp(t); else if (ev < 0) shiftDown(t);
  /* turbo: boost lags the throttle (no MGU-H in 2026), whistle + whoosh, a chuff when you lift */
  const bt = off ? 0 : thr * clamp((rpm - 5200) / 5200, 0, 1);
  GB.boost += (bt - GB.boost) * (1 - Math.exp(-dt / (bt > GB.boost ? 0.42 : 0.12)));
  const tbk = CUR.tb; /* s30o: 1 = the 2026 car; the 80s turbo cars whistle and whoosh much louder, the other classics barely */
  E.tw.frequency.setTargetAtTime(3200 + 4800 * GB.boost, t, 0.06); ramp(E.twG.gain, (0.002 + 0.007 * GB.boost * (0.4 + 0.6 * thr)) * tbk, 0.06);
  E.wf.frequency.setTargetAtTime(1100 + 1500 * GB.boost, t, 0.08); ramp(E.wG.gain, (0.008 * GB.boost + 0.002 * rn) * tbk, 0.06);
  /* lift-off: crackle + turbo chuff */
  if (GB.lastThr > 0.6 && thr < 0.2 && rpm > 8300 * (CUR.R0 / 12000) && t - (last.crk || 0) > 0.5) {
    last.crk = t; crackle(6 + Math.floor(Math.random() * 8), 0.75, 0.16 * (0.6 + 0.4 * rn));
    if (tbk > 1.5) wastegate(t, GB.boost); /* s30o: the 80s turbos chatter through the wastegate when he lifts */
    const c = S.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = noiseBuf; b.type = 'bandpass'; b.frequency.setValueAtTime(3000, t); b.frequency.exponentialRampToValueAtTime(900, t + 0.35); b.Q.value = 1.2;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09 * GB.boost + 0.02, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.4); s.connect(b); b.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + 0.45);
  }
  GB.lastThr = thr;
  /* gearbox whine: on every real 2026 onboard the brightest high line is speed-locked (it keeps rising straight through
     the upshifts): ~25-30 Hz per m/s, about 2.1-2.4 kHz at 300 km/h; a fainter one sits near 72 Hz per m/s */
  const kf = 30 * v; E.k.frequency.setTargetAtTime(Math.max(20, kf), t, 0.03); E.k2.frequency.setTargetAtTime(Math.max(12, kf * 0.58), t, 0.03); E.kf.frequency.setTargetAtTime(Math.max(60, kf), t, 0.05);
  ramp(E.kG.gain, off ? 0 : 0.11 * Math.min(1, v / 25) * (0.55 + 0.45 * lw), 0.05); ramp(E.k2G.gain, 0.6 * Math.min(1, v / 40), 0.1);
  /* --- nearby cars: the NV nearest within 90 m keep their voice while they stay near --- */
  const cars = G.cars;
  if (cars && cars.length > 1) {
    const near = last.near || (last.near = []); near.length = 0;
    for (let i = 0; i < cars.length; i++) { const c = cars[i]; if (c === P || c.cleared || c.dnf) continue; const d = Math.hypot(c.x - P.x, c.y - P.y); if (d < 90) near.push(c), c._sd = d; }
    near.sort((a, b) => a._sd - b._sd); if (near.length > NV) near.length = NV;
    for (const vo of ai) if (vo.car && near.indexOf(vo.car) < 0) vo.car = null;
    for (const c of near) if (!ai.some(vo => vo.car === c)) { const vo = ai.find(x => !x.car); if (vo) { vo.car = c; vo.fresh = 1; vo.pv = c.speed || 0; } }
    for (const vo of ai) {
      const c = vo.car; if (!c) { ramp(vo.g.gain, 0, 0.12); continue; }
      const d = Math.max(1, c._sd), dx = (c.x - P.x) / d, dy = (c.y - P.y) / d, vs = (c.vx || 0) * dx + (c.vy || 0) * dy, vl = (P.vx || 0) * dx + (P.vy || 0) * dy;
      const dop = clamp((343 + vl) / (343 + vs), 0.7, 1.4); /* source moving away (vs>0) -> lower; listener chasing it (vl>0) -> higher */
      const ck = Math.max(0, c.speed || 0) * KMH; let cg = 1; while (cg < 8 && ck > GT[cg] * 0.99) cg++;
      let cr = ck / GT[cg] * 12000; if (cg === 1) cr = Math.max(cr, IDLE + 6000 * (c.throttle || 0)); cr = clamp(cr, IDLE, RL);
      const cth = c.throttle != null ? c.throttle : ((c.speed || 0) >= vo.pv ? 1 : 0.2); vo.pv = c.speed || 0; vo.thr += (cth - vo.thr) * 0.25;
      const fq = cr / 120 * dop;
      if (vo.fresh) { vo.o.frequency.setValueAtTime(fq, t); vo.fresh = 0; } else vo.o.frequency.setTargetAtTime(fq, t, 0.03);
      if (vo.s) vo.s.playbackRate.setTargetAtTime(clamp(cr / LOOPS[6][2] * dop, 0.4, 1.7), t, 0.03);
      vo.f.frequency.setTargetAtTime((500 + 3200 * (0.35 + 0.65 * vo.thr)) / (1 + d * 0.025), t, 0.05);
      ramp(vo.g.gain, window.__sndNoAI ? 0 : (0.06 + 0.07 * vo.thr) / (1 + d * 0.085), 0.06);
      if (vo.p) { const s = Math.sin(P.h), co = Math.cos(P.h); vo.p.pan.setTargetAtTime(clamp((dx * s - dy * co) * -0.8, -1, 1), t, 0.06); }
    }
  }
  /* tyre squeal: sideways slip or locked brakes at speed */
  const hx = Math.cos(P.h), hy = Math.sin(P.h), lat = Math.abs(-P.vx * hy + P.vy * hx), lock = P.lock > 0 ? 1.1 : (P.brake || 0) > 0.85 && v > 25 ? 0.15 : 0; /* s23f: a real lock-up screeches */
  const sq = Math.min(1, Math.max(0, (lat - 2.2) / 6) + lock);
  ramp(sqG.gain, sq * (P.lock > 0 ? 0.2 : 0.12), P.lock > 0 ? 0.02 : 0.05); sqF.frequency.setTargetAtTime(2200 + sq * 900, t, 0.1);
  /* kerb rumble: on the painted edge */
  const HW = (window.F1D && window.F1D.HALF_W) || 8, od = P.offDist || 0, onKerb = od > HW - 1.0 && od < HW + 1.6 && v > 6;
  kerbO.frequency.setTargetAtTime(22 + v * 0.6, t, 0.05); ramp(kerbG.gain, onKerb ? 0.22 : 0, 0.03);
  /* impacts: contact timer jumps up */
  if ((G.contactT || 0) > (last.contact || 0) + 0.2) S.thud(G.contactT >= 0.5 ? 1 : 0.6); last.contact = G.contactT || 0;
  /* start lights + go */
  if (G.phase === 'lights') { const n = Math.min(5, Math.floor((G.lightT || 0) / 0.7)); if (n !== last.lights && n > 0) S.beep(880, 0.18, 'square', 0.18); last.lights = n; }
  else { if (last.lights != null && last.lights > 0) S.beep(1320, 0.5, 'square', 0.22); last.lights = null; }
  /* lap / sector beeps */
  const nl = (P.lapTimes || []).length; if (last.lapN != null && nl > last.lapN) { S.beep(1046, 0.12, 'sine', 0.25); setTimeout(() => S.beep(1568, 0.22, 'sine', 0.25), 130); } last.lapN = nl;
  const sc = P.sector || 0; if (last.sec != null && sc > last.sec) S.beep(1318, 0.09, 'sine', 0.16); last.sec = sc;
  /* pit limiter: a short dash beep every 0.8 s while it is on */
  if (G.pitLimiter) { last.pl = (last.pl || 0) - dt; if (last.pl <= 0) { S.beep(2000, 0.05, 'square', 0.05); last.pl = 0.8; } } else last.pl = 0;
  const ms = performance.now() - t0; GB.ms = GB.ms * 0.98 + ms * 0.02; GB.msMax = Math.max(GB.msMax || 0, ms);
};
S.reset = () => { last = {}; GB.gear = 1; GB.rpm = CUR.IDLE; GB.blip = 0; GB.boost = 0; GB.lastThr = 0; GB.lw = 0; };
const btn = document.getElementById('sndBtn');
if (btn) { btn.textContent = S.muted ? '🔇' : '🔊'; btn.addEventListener('click', e => { e.stopPropagation(); S.unlock(); S.setMuted(!S.muted); }); }
})();
