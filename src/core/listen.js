// Microphone listening: one clear pitch (YIN) for single notes, 12-note energy (chroma) for chords.
import { wake } from './audio.js'; import { hzToMidi, mod12 } from './theory.js';
/** YIN pitch. Returns { hz, clarity } or null. */
export function pitch(buf, sr, min = 70, max = 1400) {
  const W = Math.floor(buf.length / 2), tMax = Math.min(W, Math.floor(sr / min)), tMin = Math.max(2, Math.floor(sr / max)), d = new Float32Array(tMax + 1); let run = 0; d[0] = 1;
  for (let t = 1; t <= tMax; t++) { let s = 0; for (let i = 0; i < W; i++) { const x = buf[i] - buf[i + t]; s += x * x; } run += s; d[t] = run ? s * t / run : 1; }
  let t = tMin; for (; t < tMax; t++) if (d[t] < 0.14) { while (t + 1 < tMax && d[t + 1] < d[t]) t++; break; }
  if (t >= tMax) { t = tMin; for (let i = tMin; i < tMax; i++) if (d[i] < d[t]) t = i; if (d[t] > 0.32) return null; }
  const a = d[t - 1], b = d[t], c = d[t + 1] ?? b, q = a + c - 2 * b, off = q ? (a - c) / (2 * q) : 0;
  return { hz: sr / (t + off), clarity: 1 - b };
}
export const rms = b => { let s = 0; for (const x of b) s += x * x; return Math.sqrt(s / b.length); };
/** 12 pitch-class energies from a dB spectrum, with overtones of strong lower notes discounted. */
export function chroma(db, sr, fft) {
  // take real spectral peaks only, at their interpolated pitch, so one note never smears into its neighbours
  const out = new Float32Array(12), lin = new Float32Array(49), a = Math.max(2, Math.floor(72 * fft / sr)), z = Math.min(db.length - 3, Math.ceil(1400 * fft / sr));
  for (let i = a; i <= z; i++) { const y = db[i]; if (!(y > db[i - 1] && y >= db[i + 1] && y > db[i - 2] && y >= db[i + 2])) continue; const q = db[i - 1] + db[i + 1] - 2 * y, m = hzToMidi((i + (q ? (db[i - 1] - db[i + 1]) / (2 * q) : 0)) * sr / fft), r = Math.round(m); if (Math.abs(m - r) < 0.4 && r >= 40 && r <= 88) lin[r - 40] = Math.max(lin[r - 40], 10 ** (y / 20)); }
  // above A4 a chord is nearly all overtones (A2 alone gives a loud C#5), so only the range of real chord notes votes
  for (let i = 29; i >= 0; i--) { let v = lin[i]; for (const [h, w] of [[12, .5], [19, 3.5], [24, .5], [28, 3]]) if (i >= h) v -= lin[i - h] * w; out[mod12(i + 40)] += Math.max(0, v); }
  const mx = Math.max(...out) || 1; return out.map(x => x / mx);
}
/** 0..1 how well the heard notes fit the wanted pitch classes. */
export function chordFit(ch, pcs) { let inn = 0, out = 0, weak = 0, odd = 0; for (let i = 0; i < 12; i++) if (pcs.includes(i)) { inn += ch[i]; if (ch[i] < 0.08) weak++; } else { out += ch[i]; odd = Math.max(odd, ch[i]); } return Math.max(0, inn / (inn + out + 1e-6) - weak * 0.35 - odd * 0.25); }

class Ear {
  on = false; level = 0; subs = new Set(); state = { on: false, error: null };
  sub(f) { this.subs.add(f); return () => this.subs.delete(f); }
  async start() {
    if (this.on) return true; const ctx = wake();
    try { this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
    catch (e) { this.error = e.name === 'NotAllowedError' ? 'Microphone is blocked. Click the mic icon in the address bar, allow it, then try again.' : e.name === 'NotFoundError' ? 'No microphone found. Plug one in, then try again.' : 'The microphone could not start: ' + e.message; this.subs.forEach(f => f(null)); return false; }
    this.error = null; this.src = ctx.createMediaStreamSource(this.stream); this.attach(this.src, ctx); return true;
  }
  /** Also used by tests to listen to a synthetic source. */
  attach(node, ctx) {
    this.an = ctx.createAnalyser(); this.an.fftSize = 16384; this.an.smoothingTimeConstant = 0; node.connect(this.an); this.sr = ctx.sampleRate; this.tb = new Float32Array(4096); this.fb = new Float32Array(8192); this.on = true; this.past = []; this.hit = 0; this.quiet = 0.004;
    const loop = () => { if (!this.on) return; this.read(); this.raf = setTimeout(loop, 33); }; loop(); this.subs.forEach(f => f(null));
  }
  stop() { this.on = false; clearTimeout(this.raf); this.stream?.getTracks().forEach(t => t.stop()); this.src?.disconnect(); this.level = 0; this.subs.forEach(f => f(null)); }
  read() {
    this.an.getFloatTimeDomainData(this.tb); const recent = this.tb.subarray(this.tb.length - 1024), r = rms(recent); this.level = r;
    // a fresh pick is louder, or at least much brighter, than the string was a moment ago
    let d = 0; for (let i = 1; i < recent.length; i++) d += (recent[i] - recent[i - 1]) ** 2; const hf = Math.sqrt(d / recent.length), t = performance.now(), lo = k => Math.min(...this.past.map(x => x[k])), onset = r > this.quiet * 2 && t - this.hit > 90 && (!this.past.length || r > 1.45 * lo(0) || hf > 1.8 * lo(1)); if (onset) this.hit = t; this.past = [...this.past, [r, hf]].slice(-3);
    let p = null; if (r > this.quiet) p = pitch(this.tb, this.sr);
    const m = p && hzToMidi(p.hz), hit = { level: r, onset, hz: p?.hz || null, midi: m, near: m === null ? null : Math.round(m), cents: m === null ? null : Math.round((m - Math.round(m)) * 100), clarity: p?.clarity || 0, chroma: () => { this.an.getFloatFrequencyData(this.fb); return chroma(this.fb, this.sr, this.an.fftSize); } };
    this.subs.forEach(f => f(hit));
  }
}
export const ear = new Ear();
