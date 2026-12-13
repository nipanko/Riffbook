// One "score" shape for lessons, songs, jams and imported files. Times are in beats (quarter notes).
import { TUNING, FRETS, midiAt, chordNotes, mod12 } from './theory.js';

const DUR = { w: 4, h: 2, q: 1, e: 0.5, s: 0.25, 'w.': 6, 'h.': 3, 'q.': 1.5, 'e.': 0.75, qt: 2 / 3, et: 1 / 3, st: 1 / 6 };
const NOTE = /^([1-6]):(\d+|x)(?:\.([1-4]))?(h|p|s|b1|b)?(~)?(m)?(\*)?$/;
/**
 * Riff text → notes. `q 6:0 6:3 e 5:2h r [Em] [Em]^ 6:0+5:2 - |`
 * q/e/s/h/w(.)/et/qt set the length, r rests, - holds, [Chord] strums down, ^ strums up.
 * After a fret: .2 finger, h hammer-on, p pull-off, s slide into, b bend, b1 half bend, ~ vibrato, m palm mute, * harmonic.
 */
export function parseRiff(text, beats = 4) {
  let t = 0, d = 1, last = [], bar = 0; const notes = [], bars = [0], chords = [];
  for (const tok of text.trim().split(/\s+/)) {
    if (tok in DUR) { d = DUR[tok]; continue; }
    if (tok === '|') { if (Math.abs(t - bar - beats) > 0.01) throw Error(`Bar ${bars.length} has ${+(t - bar).toFixed(2)} beats, not ${beats}: ${text}`); bar = t; bars.push(t); continue; }
    if (tok === 'r') { t += d; last = []; continue; }
    if (tok === '-') { last.forEach(n => n.d += d); t += d; continue; }
    const ch = /^\[(.+)\](\^)?(m)?$/.exec(tok);
    if (ch) {
      let ns = chordNotes(ch[1]); const up = !!ch[2];
      if (up) ns = ns.filter(n => n.s <= 4);
      last = ns.map(n => ({ t, d, ...n, up, strum: true, x: ch[3] ? 'm' : undefined }));
      if (!chords.length || chords.at(-1).name !== ch[1]) chords.push({ t, name: ch[1] });
    } else last = tok.split('+').map(p => {
      const m = NOTE.exec(p); if (!m) throw Error(`Bad note "${p}" in: ${text}`);
      const s = +m[1], dead = m[2] === 'x', f = dead ? 0 : +m[2];
      if (f > FRETS) throw Error(`Fret ${f} is off the neck`);
      return { t, d, s, f, m: midiAt(s, f), g: m[3] ? +m[3] : undefined, x: dead ? 'x' : m[4] || (m[6] && 'm') || (m[7] && '*') || undefined, vib: !!m[5] || undefined };
    });
    notes.push(...last); t += d;
  }
  return { notes: fingers(notes), length: t, chords };
}
/** Fill in missing fret-hand fingers from the hand position of each phrase. */
export function fingers(notes) {
  const byT = groups(notes); let pos = null;
  for (let i = 0; i < byT.length; i++) {
    const fs = byT[i].flatMap(n => n.f > 0 && n.x !== 'x' && !n.g ? [n.f] : []);
    if (!fs.length) { byT[i].forEach(n => { if (!n.f) n.g = 0; }); continue; }
    const lo = Math.min(...fs), hi = Math.max(...fs);
    if (pos === null || lo < pos || hi > pos + 3) {
      // look ahead: place the hand so the next few notes fit too
      let a = lo, b = hi;
      for (let j = i + 1; j < Math.min(byT.length, i + 8); j++) { const g = byT[j].filter(n => n.f > 0).map(n => n.f); if (!g.length) continue; const na = Math.min(a, ...g), nb = Math.max(b, ...g); if (nb - na > 3) break; a = na; b = nb; }
      pos = Math.max(1, b - a > 3 ? lo : a);
    }
    const used = {};
    for (const n of byT[i].slice().sort((a, b) => a.f - b.f || b.s - a.s)) {
      if (n.x === 'x') continue; if (!n.f) { n.g = 0; continue; } if (n.g) continue;
      let g = Math.min(4, Math.max(1, n.f - pos + 1));
      while (used[g] !== undefined && used[g] !== n.f && g < 4) g++;
      used[g] = n.f; n.g = g;
    }
  }
  return notes;
}
export function groups(notes, eps = 0.02) {
  const s = notes.slice().sort((a, b) => a.t - b.t), out = [];
  for (const n of s) { const g = out.at(-1); if (g && n.t - g[0].t < eps) g.push(n); else out.push([n]); }
  return out;
}
export function riffScore(riff, o = {}) {
  const beats = o.sig?.[0] || 4, r = parseRiff(riff, beats);
  return finish({ title: o.title || 'Riff', bpm: o.bpm || 80, sig: o.sig || [4, 4], length: Math.max(beats, Math.ceil(r.length / beats - 0.01) * beats), chords: r.chords, sections: [],
    tracks: [{ id: 'gtr', name: 'Guitar', kind: 'guitar', notes: r.notes }, ...(o.tracks || [])], tempos: [] , key: o.key });
}
/** Adds seconds to every note using the tempo map. Call again after editing notes. */
export function finish(sc) {
  const map = [{ t: 0, bpm: sc.bpm }, ...(sc.tempos || []).filter(x => x.t > 0)].sort((a, b) => a.t - b.t);
  if (sc.tempos?.[0]?.t === 0) map[0].bpm = sc.tempos[0].bpm;
  let sec = 0; map.forEach((p, i) => { if (i) sec += (p.t - map[i - 1].t) * 60 / map[i - 1].bpm; p.sec = sec; });
  sc.map = map; sc.bpm = map[0].bpm;
  for (const tr of sc.tracks) { tr.notes.sort((a, b) => a.t - b.t); for (const n of tr.notes) { n.ts = toSec(sc, n.t); n.ds = toSec(sc, n.t + n.d) - n.ts; } }
  sc.length ||= Math.max(1, ...sc.tracks.flatMap(t => t.notes.map(n => n.t + n.d)));
  sc.dur = toSec(sc, sc.length); return sc;
}
export function toSec(sc, beat) { let p = sc.map[0]; for (const q of sc.map) if (q.t <= beat) p = q; else break; return p.sec + (beat - p.t) * 60 / p.bpm; }
export function toBeat(sc, sec) { let p = sc.map[0]; for (const q of sc.map) if (q.sec <= sec) p = q; else break; return p.t + (sec - p.sec) * p.bpm / 60; }

/**
 * Choose strings and frets for plain pitches so the hand moves as little as possible.
 * Returns { lost, moved }: notes that could not fit under one hand, and notes shifted an octave.
 */
export function placeOnNeck(notes, tuning = TUNING, maxFret = FRETS) {
  let lost = 0, moved = 0; const lo = Math.min(...tuning), hi = Math.max(...tuning) + maxFret;
  const gs = groups(notes, 0.04); let beam = [{ pos: 2, cost: 0, prev: null, pick: [], ring: [] }];
  for (const g of gs) {
    const want = [...new Map(g.map(n => { let m = n.m; while (m < lo) m += 12; while (m > hi) m -= 12; if (m !== n.m) moved++; return [m, { n, m }]; })).values()].sort((a, b) => a.m - b.m);
    lost += g.length - want.length; for (const n of g) n.skip = true;
    let opts = [];
    for (;;) { opts = place(want, tuning, maxFret); if (opts.length || want.length < 2) break; want.splice(want.length > 2 ? 1 + Math.floor((want.length - 2) / 2) : 0, 1); lost++; }
    if (!opts.length) { lost++; continue; }
    const next = [];
    for (const o of opts) {
      let best = null;
      for (const b of beam) {
        const pos = o.lo === null ? b.pos : o.lo >= b.pos && o.hi <= b.pos + 3 ? b.pos : o.lo > b.pos ? Math.max(1, o.hi - 3) : o.lo;
        // Reusing a string cuts off the note still ringing on it. Open strings are easy low down, awkward high up.
        const cut = o.pick.filter(p => (b.ring[p.s] || 0) > g[0].t + 0.12).length, open = o.pick.filter(p => p.f === 0).length;
        const c = b.cost + Math.abs(pos - b.pos) * 1.1 + o.cost + cut * 0.9 + open * (pos <= 4 ? -0.2 : 0.35);
        if (!best || c < best.cost) best = { pos, cost: c, prev: b, pick: o.pick };
      }
      best.ring = best.prev.ring.slice(); for (const p of o.pick) best.ring[p.s] = p.n.t + p.n.d;
      next.push(best);
    }
    beam = next.sort((a, b) => a.cost - b.cost).slice(0, 16);
  }
  for (let b = beam[0]; b && b.prev; b = b.prev) for (const { n, m, s, f } of b.pick) {
    n.s = s; n.f = f; n.gm = m; delete n.skip; n.g = f ? Math.min(4, Math.max(1, f - b.pos + 1)) : 0;
  }
  return { lost, moved };
}
function place(want, tuning, maxFret) {
  const res = [];
  const rec = (i, used, pick, lo, hi) => {
    if (res.length > 400) return;
    if (i === want.length) {
      const strs = pick.map(p => p.s);
      const gap = Math.max(...strs) - Math.min(...strs) + 1 - strs.length;
      res.push({ pick, lo, hi, cost: (lo === null ? 0 : (hi - lo) * 0.5 + Math.max(0, lo - 9) * 0.12) + gap * 0.5 }); return;
    }
    for (let s = 6; s >= 1; s--) {
      if (used & (1 << s)) continue;
      const f = want[i].m - tuning[s - 1]; if (f < 0 || f > maxFret) continue;
      const l = f ? (lo === null ? f : Math.min(lo, f)) : lo, h = f ? (hi === null ? f : Math.max(hi, f)) : hi;
      if (l !== null && h - l > 3 + (l > 9 ? 1 : 0)) continue;
      rec(i + 1, used | (1 << s), [...pick, { n: want[i].n, m: want[i].m, s, f }], l, h);
    }
  };
  rec(0, 0, [], null, null);
  return res.sort((a, b) => a.cost - b.cost).slice(0, 12);
}
/** Which pitch classes sound in [a,b) beats, for chord naming. */
export const sounding = (notes, a, b) => notes.filter(n => n.t < b - 0.01 && n.t + n.d > a + 0.01);
export const pcsOf = notes => [...new Set(notes.map(n => mod12(n.m)))];
