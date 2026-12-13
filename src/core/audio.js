// Sound: Karplus-Strong strings heard through the Astroman's pickups, then a small practice amp. No samples.
import { hz, midiAt, TUNING } from './theory.js';

const SCALE = 647.7;
// Distance of each pickup coil from the saddles in mm, read off the product photo.
export const PICKUPS = { neck: [156], middle: [99], bridge: [54, 33] };
export const SWITCH = [null,
  { n: 'Bridge', use: ['bridge'], d: 'Humbucker. Loud, thick, cuts through. Riffs and heavy lead.' },
  { n: 'Bridge + middle', use: ['bridge', 'middle'], d: 'Bright and hollow. Funk chops and clean picking.' },
  { n: 'Middle', use: ['middle'], d: 'Even and clear. Good all-rounder for strumming.' },
  { n: 'Middle + neck', use: ['middle', 'neck'], d: 'Soft and glassy. Clean arpeggios.' },
  { n: 'Neck', use: ['neck'], d: 'Warm and round. Blues solos and mellow chords.' }];
export const PRESETS = {
  clean: { n: 'Clean', gain: 1.5, bass: 5, mid: 5, treble: 5.5, master: 6, boost: false, reverb: 2.5, delay: 0, pickup: 4 },
  crunch: { n: 'Rock crunch', gain: 5, bass: 5, mid: 6.5, treble: 5.5, master: 6, boost: false, reverb: 1.5, delay: 0, pickup: 1 },
  lead: { n: 'Lead', gain: 7, bass: 5, mid: 7, treble: 5.5, master: 6, boost: true, reverb: 2.5, delay: 3, pickup: 1 },
  metal: { n: 'Metal', gain: 9, bass: 7, mid: 3.5, treble: 6.5, master: 6, boost: true, reverb: 0.5, delay: 0, pickup: 1 },
  blues: { n: 'Blues', gain: 4, bass: 5.5, mid: 6, treble: 4.5, master: 6, boost: false, reverb: 3, delay: 0, pickup: 5 },
  funk: { n: 'Funk', gain: 1, bass: 4, mid: 5, treble: 7.5, master: 5, boost: false, reverb: 1, delay: 0, pickup: 2 },
};
export const tone = { ...PRESETS.clean, volume: 10, tone1: 10, tone2: 10, preset: 'clean' };

let nb, ctx, N = {}, cache = new Map(), live = new Map(), wantVol = 0.9;
export const audioCtx = () => ctx;
export const now = () => ctx ? ctx.currentTime : 0;
/** Must run from a click or key press the first time. */
export function wake(offline) {
  if (!ctx || offline) build(offline || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }));
  if (!offline && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
/** Render something silently and fast: fn schedules sounds, the result is an AudioBuffer. */
export async function offline(sec, fn) {
  const old = [ctx, N, cache, live], o = new OfflineAudioContext(2, Math.ceil(44100 * sec), 44100);
  try { cache = new Map(); live = new Map(); build(o); fn(); } finally { [ctx, N, cache, live] = old; }
  return o.startRendering();
}
export function toWav(b) {
  const n = b.length, d = new DataView(new ArrayBuffer(44 + n * 4)), w = (o, t) => [...t].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0))), L = b.getChannelData(0), R = b.getChannelData(1); let pk = 0.01; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
  w(0, 'RIFF'); d.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 2, true); d.setUint32(24, b.sampleRate, true); d.setUint32(28, b.sampleRate * 4, true); d.setUint16(32, 4, true); d.setUint16(34, 16, true); w(36, 'data'); d.setUint32(40, n * 4, true);
  const g = 0.95 / pk * 32767; for (let i = 0; i < n; i++) { d.setInt16(44 + i * 4, L[i] * g, true); d.setInt16(46 + i * 4, R[i] * g, true); } return d.buffer;
}
const gain = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
const bq = (type, f, g = 0, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.gain.value = g; b.Q.value = q; return b; };
const chain = (...n) => { for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]); return n.at(-1); };
function build(c) {
  ctx = c; cache.clear(); live.clear(); N = {}; nb = null;
  N.out = gain(wantVol); N.lim = ctx.createDynamicsCompressor(); N.lim.threshold.value = -8; N.lim.ratio.value = 12; N.lim.attack.value = 0.003; N.lim.release.value = 0.15;
  // pick attacks outrun the limiter, so a soft ceiling catches them: nothing leaves above 0.95
  const fit = gain(0.25), top = ctx.createWaveShaper(); top.curve = Float32Array.from({ length: 2049 }, (_, i) => 0.95 * Math.tanh((i / 1024 - 1) * 4 * 0.85)); top.oversample = '2x'; chain(N.out, N.lim, fit, top, ctx.destination);
  N.gtr = gain(); N.vol = gain(); N.toneLP = bq('lowpass', 5000, 0, 0.9); N.hp = bq('highpass', 75); N.pre = gain(); N.shape = ctx.createWaveShaper(); N.shape.oversample = '4x';
  N.dc = bq('highpass', 30); N.b = bq('lowshelf', 160); N.m = bq('peaking', 650, 0, 0.8); N.t = bq('highshelf', 2600);
  N.cab1 = bq('highpass', 85, 0, 0.8); N.cab2 = bq('peaking', 2400, 4, 1); N.cab3 = bq('lowpass', 4800, 0, 0.8); N.cab4 = bq('lowpass', 6000, 0, 0.6); N.master = gain();
  chain(N.gtr, N.vol, N.toneLP, N.hp, N.pre, N.shape, N.dc, N.b, N.m, N.t, N.cab1, N.cab2, N.cab3, N.cab4, N.master, N.out);
  N.rev = ctx.createConvolver(); N.rev.buffer = room(1.9); N.revG = gain(0); chain(N.master, N.revG, N.rev, N.out);
  N.dly = ctx.createDelay(1); N.dly.delayTime.value = 0.36; N.fb = gain(0.32); N.dlyG = gain(0); chain(N.master, N.dlyG, N.dly, N.out); chain(N.dly, N.fb, N.dly);
  N.band = gain(0.85); N.band.connect(N.out); N.bandRev = gain(0.16); chain(N.band, N.bandRev, N.rev);
  N.click = gain(0.5); N.click.connect(ctx.destination);
  applyTone();
}
function room(sec) {
  const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const k = i / n; lp += (Math.random() * 2 - 1 - lp) * (0.55 - 0.42 * k); d[i] = lp * (1 - k) ** 3.2 * (i < 400 ? i / 400 : 1) * 0.55; } }
  return b;
}
export function applyTone(patch) {
  if (patch) Object.assign(tone, patch); if (!ctx) return;
  const t = ctx.currentTime, set = (p, v) => p.setTargetAtTime(v, t, 0.015);
  const g = tone.gain + (tone.boost ? 1.6 : 0), hum = SWITCH[tone.pickup].use.includes('bridge');
  set(N.vol.gain, (tone.volume / 10) ** 1.6);
  // Tone knobs roll off treble. Typical S-S-H wiring: one for the neck pickup, one for the middle.
  const use = SWITCH[tone.pickup].use, kn = Math.min(use.includes('neck') ? tone.tone1 : 10, use.includes('middle') ? tone.tone2 : 10);
  set(N.toneLP.frequency, (hum ? 3600 : 5200) * (0.12 + 0.88 * (kn / 10) ** 1.8));
  const drive = 1.1 * 1.62 ** g; set(N.pre.gain, drive);
  const hard = Math.min(1, g / 8), n = 2048, w = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, y = x + 0.06 * hard; w[i] = Math.tanh(y * (1 + hard * 1.6)) - Math.tanh(0.06 * hard * (1 + hard * 1.6)); }
  N.shape.curve = w;
  set(N.b.gain, (tone.bass - 5) * 2.4); set(N.m.gain, (tone.mid - 5) * 2.2); set(N.t.gain, (tone.treble - 5) * 2.4);
  // Keep loudness level as gain goes up, so more gain means more grit and not just more volume.
  set(N.master.gain, (tone.master / 10) * 1.9 / (1 + 0.62 * g ** 1.02) * 1.45);
  set(N.revG.gain, tone.reverb / 10 * 0.9); set(N.dlyG.gain, tone.delay / 10 * 0.8);
}
export const setPreset = p => applyTone({ ...PRESETS[p], preset: p });
export const setVolume = v => { wantVol = v; if (ctx) N.out.gain.setTargetAtTime(v, ctx.currentTime, 0.02); };

// --- string model ---
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 * 2 - 1;
/** Render one plucked string as Float32Array. dist = pickup coils' distance from the saddles (mm). */
export function renderString({ f0, sr, sec, bright = 0.7, t60 = 6, len = SCALE, coils = [99], pick = 0.13, mute }) {
  const total = Math.floor(sr * sec), P = sr / f0, S = mute ? 0.45 : 0.22 - 0.16 * bright, out = new Float32Array(total);
  let D = Math.floor(P - S - 0.1); const fr = P - S - D, ap = (1 - fr) / (1 + fr);
  const line = new Float32Array(D), g = 10 ** (-3 * P / (sr * (mute ? 0.35 : t60)));
  seed = 7 + Math.round(f0 * 10); let lp = 0, dc = 0; const tmp = new Float32Array(D), k = 0.25 + 0.7 * bright;
  for (let i = 0; i < D; i++) { lp += (rnd() - lp) * k; tmp[i] = lp; dc += lp; }
  const pp = Math.max(1, Math.round(pick * D)); let peak = 0;
  for (let i = 0; i < D; i++) { line[i] = tmp[i] - dc / D - 0.9 * (tmp[(i - pp + D) % D] - dc / D); peak = Math.max(peak, Math.abs(line[i])); }
  for (let i = 0; i < D; i++) line[i] /= peak || 1;
  const raw = new Float32Array(total); let p = 0, x1 = 0, y1 = 0, z = 0;
  for (let i = 0; i < total; i++) {
    const x = line[p]; raw[i] = x; const v = g * ((1 - S) * x + S * z); z = x;
    const y = ap * (v - y1) + x1; x1 = v; y1 = y; line[p] = y; if (++p >= D) p = 0;
  }
  // A pickup cannot hear harmonics that have a still point above it: a comb filter set by its position.
  for (const c of coils) { const d = P * Math.min(0.5, c / len), di = Math.floor(d), df = d - di; for (let i = 0; i < total; i++) { const b = i > di ? raw[i - di] * (1 - df) + raw[i - di - 1] * df : 0; out[i] += (raw[i] - b) / coils.length; } }
  const a = Math.floor(sr * 0.0015), r = Math.floor(sr * 0.05); for (let i = 0; i < a; i++) out[i] *= i / a; for (let i = 0; i < r; i++) out[total - 1 - i] *= i / r;
  return out;
}
function stringBuffer(s, m, mode) {
  const use = SWITCH[tone.pickup].use.flatMap(u => PICKUPS[u]), key = `${s}|${m}|${mode}|${tone.pickup}`;
  let b = cache.get(key); if (b) return b;
  const f0 = hz(m), open = TUNING[s - 1] ?? 40, sr = ctx.sampleRate, mute = mode === 'm';
  const sec = mute ? 0.5 : Math.min(5, 2 + 260 / f0);
  const d = renderString({ f0, sr, sec, mute, bright: mode === 'soft' ? 0.35 : mode === '*' ? 0.95 : 0.55 + 0.06 * s * (s > 3 ? 0.8 : 1), t60: Math.min(9, 3 + 420 / f0), len: SCALE / 2 ** (Math.max(0, m - open) / 12), coils: use });
  b = ctx.createBuffer(1, d.length, sr); b.copyToChannel(d, 0); cache.set(key, b); if (cache.size > 700) cache.delete(cache.keys().next().value);
  return b;
}
/** Play a guitar note. x: h p s b b1 m x *, vib: vibrato. */
export function pluck({ s = 3, f = 0, m, when = 0, dur = 2, v = 0.8, x, vib, from, dest }) {
  if (!ctx) return; const t = Math.max(when || 0, ctx.currentTime); m ??= midiAt(s, f);
  stopString(s, t);
  const src = ctx.createBufferSource(), g = gain(0); g.connect(dest || N.gtr);
  if (x === 'x') { src.buffer = noise(); const bp = bq('bandpass', 700, 0, 1.2); chain(src, bp, g); g.gain.setValueAtTime(v * 0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); src.start(t); src.stop(t + 0.07); return; }
  const legato = x === 'h' || x === 'p';
  src.buffer = stringBuffer(s, x === '*' ? m + (f === 12 ? 12 : f === 7 ? 12 : f === 5 ? 19 : 0) - (f === 12 ? 12 : 0) : m, x === 'm' ? 'm' : legato ? 'soft' : x === '*' ? '*' : 'n');
  src.connect(g);
  const lvl = v * (legato ? 0.75 : 1) * 0.5; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + 0.002);
  const c = src.detune;
  if (x === 's' && from !== undefined && from !== m) { c.setValueAtTime((from - m) * 100, t); c.linearRampToValueAtTime(0, t + Math.min(0.12, dur * 0.5)); }
  if (x === 'b' || x === 'b1') { const top = x === 'b' ? 200 : 100; c.setValueAtTime(0, t); c.linearRampToValueAtTime(0, t + Math.min(0.06, dur * 0.15)); c.linearRampToValueAtTime(top, t + Math.min(0.28, dur * 0.5)); }
  if (vib) { const o = ctx.createOscillator(), og = gain(0); o.frequency.value = 5.4; og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(28, t + Math.min(0.45, dur * 0.6)); chain(o, og, c); o.start(t); o.stop(t + dur + 0.2); }
  const end = t + (x === 'm' ? 0.4 : dur), rel = 0.07; g.gain.setValueAtTime(lvl, Math.max(t + 0.003, end)); g.gain.setTargetAtTime(0, Math.max(t + 0.003, end), rel / 3);
  src.start(t, legato ? 0.004 : 0); src.stop(end + rel * 2.5); live.set(s, { g, src, t, end }); return { src, g };
}
export function stopString(s, t = now()) { const o = live.get(s); if (!o || o.end <= t) return; o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0, t, 0.006); try { o.src.stop(t + 0.05); } catch {} live.delete(s); }
/** Strum notes [{s,f,m?}]; down = low to high strings. */
export function strum(notes, { when = now(), dur = 2.5, v = 0.75, up = false, gap = 0.014, x } = {}) {
  notes.slice().sort((a, b) => up ? a.s - b.s : b.s - a.s).forEach((n, i) => pluck({ ...n, x: n.x || x, when: Math.max(when, now()) + i * gap, dur, v: v * (1 - i * 0.03) }));
}

// --- the band ---
const noise = () => { if (nb) return nb; nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return nb; };
const env = (g, t, peak, dec, att = 0.002) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + att + dec); };
function nz(t, type, f, q, peak, dec) { const s = ctx.createBufferSource(); s.buffer = noise(); const b = bq(type, f, 0, q), g = gain(0); chain(s, b, g, N.band); env(g, t, peak, dec); s.start(t, Math.random() * 0.5, dec + 0.1); }
function osc(t, type, f, peak, dec, to, dt, dest) { const o = ctx.createOscillator(), g = gain(0); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dt); chain(o, g, dest || N.band); env(g, t, peak, dec); o.start(t); o.stop(t + dec + 0.05); }
export const DRUMS = { kick: 36, snare: 38, hat: 42, open: 46, crash: 49, ride: 51, tomL: 45, tomH: 48, clap: 39, rim: 37 };
export function drum(id, when, v = 0.8) {
  if (!ctx) return; const t = Math.max(when || 0, ctx.currentTime);
  if (typeof id === 'number') id = id <= 36 ? 'kick' : id === 37 ? 'rim' : id === 38 || id === 40 ? 'snare' : id === 39 ? 'clap' : [42, 44, 54, 69, 70, 82].includes(id) ? 'hat' : id === 46 ? 'open' : [41, 43, 45].includes(id) ? 'tomL' : [47, 48, 50].includes(id) ? 'tomH' : [51, 53, 59, 56].includes(id) ? 'ride' : [49, 52, 55, 57].includes(id) ? 'crash' : 'rim';
  if (id === 'kick') { osc(t, 'sine', 150, v * 0.95, 0.32, 46, 0.09); nz(t, 'lowpass', 1800, 0.7, v * 0.25, 0.015); }
  else if (id === 'snare') { osc(t, 'triangle', 220, v * 0.4, 0.12, 160, 0.06); nz(t, 'highpass', 1500, 0.6, v * 0.5, 0.17); }
  else if (id === 'hat') nz(t, 'highpass', 7800, 0.8, v * 0.28, 0.045);
  else if (id === 'open') nz(t, 'highpass', 7000, 0.8, v * 0.26, 0.3);
  else if (id === 'crash') nz(t, 'highpass', 4500, 0.5, v * 0.34, 1.3);
  else if (id === 'ride') { nz(t, 'bandpass', 8800, 1.5, v * 0.3, 0.4); osc(t, 'square', 5200, v * 0.02, 0.2); }
  else if (id === 'tomL') osc(t, 'sine', 130, v * 0.7, 0.35, 70, 0.2); else if (id === 'tomH') osc(t, 'sine', 210, v * 0.65, 0.28, 120, 0.18);
  else if (id === 'clap') { nz(t, 'bandpass', 1500, 1.2, v * 0.5, 0.02); nz(t + 0.014, 'bandpass', 1500, 1.2, v * 0.55, 0.14); } else osc(t, 'square', 1700, v * 0.14, 0.03);
}
/** Other instruments: bass, keys, pad, lead, bell. */
export function tonePlay(kind, m, when, dur = 1, v = 0.7) {
  if (!ctx) return; const t = Math.max(when || 0, ctx.currentTime), f = hz(m);
  if (kind === 'bass') {
    const key = 'bass|' + m; let b = cache.get(key); if (!b) { const d = renderString({ f0: f, sr: ctx.sampleRate, sec: 2.5, bright: 0.2, t60: 5, coils: [120], pick: 0.2 }); b = ctx.createBuffer(1, d.length, ctx.sampleRate); b.copyToChannel(d, 0); cache.set(key, b); }
    const s = ctx.createBufferSource(), g = gain(0), lp = bq('lowpass', 900); s.buffer = b; chain(s, lp, g, N.band); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.95, t + 0.004); g.gain.setTargetAtTime(0, t + dur, 0.03); s.start(t); s.stop(t + dur + 0.2); return;
  }
  if (kind === 'keys' || kind === 'bell') { const L = kind === 'bell' ? [[1, .4, 1.6], [2.76, .18, 1], [5.4, .08, .5]] : [[1, .34, 1.8], [2, .12, 1.1], [3, .07, .7], [4.01, .03, .4]]; for (const [r, a, d] of L) osc(t, 'sine', f * r, v * a, Math.min(d * (m < 60 ? 1.4 : 1), dur + 0.5)); return; }
  const lead = kind === 'lead', g = gain(0), lp = bq('lowpass', lead ? 2600 : 1300, 0, lead ? 2 : 0.6), pk = v * (lead ? 0.13 : 0.07), at = lead ? 0.012 : Math.min(0.18, dur * 0.4); chain(lp, g, N.band);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pk, t + at); g.gain.setValueAtTime(pk, t + Math.max(at, dur)); g.gain.setTargetAtTime(0, t + Math.max(at, dur), lead ? 0.03 : 0.12);
  for (const c of [-7, 6]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = c; o.connect(lp); o.start(t); o.stop(t + dur + 0.6); }
}
export function click(when, strong) { if (ctx) osc(Math.max(when || 0, ctx.currentTime), 'square', strong ? 1760 : 1175, strong ? 0.5 : 0.3, 0.035, null, 0, N.click); }
/** Small UI sounds. */
export const blip = ok => { if (!ctx) return; const t = now(); if (ok) { osc(t, 'triangle', 880, 0.18, 0.1, null, 0, N.click); osc(t + 0.08, 'triangle', 1320, 0.18, 0.16, null, 0, N.click); } else osc(t, 'triangle', 196, 0.25, 0.16, 147, 0.12, N.click); };
