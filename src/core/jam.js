// Backing band: chord text + a style become drum, bass, chord and guitar tracks.
import { parseChord, shapes, shapeNotes, mod12 } from './theory.js'; import { finish } from './score.js';
// Drum rows are 16 sixteenths per bar (12 in 3/4). x = hit, o = soft hit. bass/comp: [sixteenth, length in sixteenths, scale step or strength]
export const STYLES = {
  rock: { n: 'Rock', bpm: 110, k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', bass: [[0, 4, 0], [4, 2, 0], [6, 2, 0], [8, 4, 0], [12, 2, 7], [14, 2, 0]], comp: [[0, 8], [8, 6], [14, 2]], sound: 'gtr', power: true },
  punk: { n: 'Punk', bpm: 160, k: 'x...x...x...x...', s: '..x...x...x...x.', h: 'x.x.x.x.x.x.x.x.', bass: [0, 2, 4, 6, 8, 10, 12, 14].map(t => [t, 2, 0]), comp: [0, 2, 4, 6, 8, 10, 12, 14].map(t => [t, 2]), sound: 'gtr', power: true },
  blues: { n: 'Blues shuffle', bpm: 92, swing: true, k: 'x.......x.......', s: '....x.......x...', r: 'x..xx..xx..xx..x', bass: [[0, 3, 0], [4, 3, 4], [8, 3, 7], [12, 3, 9]], comp: [[4, 2], [12, 2]], sound: 'keys' },
  funk: { n: 'Funk', bpm: 100, k: 'x..x......x..x..', s: '....x..o.o..x..o', h: 'xxxxxxxxxxxxxxxx', bass: [[0, 2, 0], [3, 1, 0], [6, 1, 10], [7, 1, 12], [10, 2, 0], [13, 1, 7]], comp: [[2, 1], [6, 1], [9, 1], [14, 1]], sound: 'keys' },
  metal: { n: 'Metal', bpm: 140, k: 'x.xxx.xxx.xxx.xx', s: '....x.......x...', h: 'x...x...x...x...', bass: [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15].map(t => [t, 1, 0]), comp: [[0, 16]], sound: 'gtr', power: true, crash: true },
  ballad: { n: 'Ballad', bpm: 72, k: 'x.......x.x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', bass: [[0, 8, 0], [8, 6, 7], [14, 2, 0]], comp: [[0, 4], [4, 4], [8, 4], [12, 4]], sound: 'keys', pad: true },
  reggae: { n: 'Reggae', bpm: 76, k: '........x.......', s: '........x.......', h: 'x.x.x.x.x.x.x.x.', bass: [[0, 3, 0], [4, 2, 7], [6, 2, 4], [10, 4, 0]], comp: [[4, 2], [12, 2]], sound: 'keys' },
  lofi: { n: 'Lo-fi', bpm: 78, swing: true, k: 'x......x..x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.xo', bass: [[0, 6, 0], [7, 3, 0], [10, 4, 7]], comp: [[0, 7], [7, 9]], sound: 'keys', pad: true },
  waltz: { n: 'Waltz', bpm: 100, three: true, k: 'x...........', s: '....o...o...', h: 'x...x...x...', bass: [[0, 4, 0], [8, 4, 7]], comp: [[4, 3], [8, 3]], sound: 'keys' },
  indie: { n: 'Indie', bpm: 122, k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.', bass: [0, 2, 4, 6, 8, 10, 12, 14].map(t => [t, 2, 0]), comp: [[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2]], sound: 'keys', pad: true },
  disco: { n: 'Disco', bpm: 116, k: 'x...x...x...x...', s: '....x.......x...', h: 'o.x.o.x.o.x.o.x.', bass: [[0, 2, 0], [2, 2, 12], [4, 2, 0], [6, 2, 12], [8, 2, 0], [10, 2, 12], [12, 2, 0], [14, 2, 12]], comp: [[2, 1], [6, 1], [10, 1], [14, 1]], sound: 'keys' },
  bossa: { n: 'Bossa nova', bpm: 120, k: 'x..xx..xx..xx..x', s: '', h: 'xxxxxxxxxxxxxxxx', rim: 'x..x..x...x..x..', bass: [[0, 3, 0], [3, 1, 7], [4, 4, 7], [8, 3, 0], [11, 1, 7], [12, 4, 7]], comp: [[0, 3], [3, 3], [6, 4], [10, 3], [13, 3]], sound: 'keys' },
};
export function parseProg(text) { return text.trim().split(/[\s|]+/).filter(Boolean).map(x => { const m = /^(.+?)(?::(\d+(?:\.\d+)?))?$/.exec(x); parseChord(m[1]); return { name: m[1], d: +(m[2] || 4) }; }); }
/** Voice a chord close to middle C for keys. */
const keysVoice = c => { const p = parseChord(c); return p.pcs.map(x => { let m = 48 + x; while (m < 55) m += 12; while (m > 67) m -= 12; return m; }).sort((a, b) => a - b); };
/** Build tracks. chords: text or [{name,d}], loops the progression to fill `beats` when given. */
export function backing(style, chords, { beats, drums = true, bass = true, comp = true, drumGrid } = {}) {
  const S = STYLES[style], prog = typeof chords === 'string' ? parseProg(chords) : chords, bar = S.three ? 3 : 4, one = prog.reduce((a, c) => a + c.d, 0), total = beats || one, list = []; for (let t = 0, i = 0; t < total - 0.01; i++) { const c = prog[i % prog.length]; list.push({ t, name: c.name, d: Math.min(c.d, total - t) }); t += c.d; }
  const at = (b, q) => { let x = b * bar + q / 4; if (S.swing) { const e = q % 4; if (e === 2) x += 0.5 / 3 * 1; else if (e === 3) x += 0.25 / 3 * -1; else if (e === 1) x += 0.02; } return x; };
  const D = [], B = [], C = [], P = [], slots = bar * 4, bars = Math.ceil(total / bar - 0.01), chordAt = t => list.findLast(c => c.t <= t + 0.01) || list[0], g = drumGrid || { kick: S.k, snare: S.s, hat: S.h, ride: S.r, rim: S.rim };
  for (let b = 0; b < bars; b++) {
    const fill = !drumGrid && bars > 3 && (b + 1) % 4 === 0;
    for (const [id, row] of Object.entries(g)) if (row) for (let q = 0; q < slots; q++) { const c = row[q]; if (!c || c === '.' || (fill && q >= slots - 4 && id !== 'kick')) continue; D.push({ t: at(b, q), d: 0.2, m: id, v: (c === 'o' ? 0.35 : 0.8) * (id === 'hat' && q % 4 ? 0.75 : 1) }); }
    if (fill) ['snare', 'snare', 'tomH', 'tomL'].forEach((m, i) => D.push({ t: at(b, slots - 4 + i), d: 0.2, m, v: 0.6 + i * 0.08 })); if (b % 8 === 0 && b) D.push({ t: at(b, 0), d: 1, m: 'crash', v: 0.6 });
    for (const [q, l, iv] of S.bass) { const t = at(b, q); if (t >= total) continue; const p = parseChord(chordAt(t).name); let step = iv === 4 && !p.pcs.includes(mod12(p.root + 4)) ? 3 : iv === 9 && !S.swing ? 7 : iv === 7 && p.pcs.includes(mod12(p.root + 6)) && !p.pcs.includes(mod12(p.root + 7)) ? 6 : iv; let m = 28 + mod12((step === 0 ? p.bass : p.root) - 4) + step % 12 + (step >= 12 ? 12 : 0); B.push({ t, d: l / 4 * 0.92, m, v: 0.75 }); }
    for (const [q, l] of S.comp) { const t = at(b, q); if (t >= total) continue; const c = chordAt(t).name; if (S.sound === 'gtr') { const p = parseChord(c), sh = shapes(p.rootName + '5')[0] || shapes(c)[0]; shapeNotes(sh).forEach(n => C.push({ ...n, t, d: l / 4 * 0.95, v: 0.5, strum: true, up: false })); } else keysVoice(c).forEach(m => C.push({ t, d: l / 4 * 0.9, m, v: 0.42 })); }
  }
  if (S.pad) for (const c of list) keysVoice(c.name).forEach(m => P.push({ t: c.t, d: c.d * 0.98, m, v: 0.5 }));
  const tracks = []; if (drums) tracks.push({ id: 'drums', name: 'Drums', kind: 'drums', notes: D.filter(n => n.t < total) }); if (bass) tracks.push({ id: 'bass', name: 'Bass', kind: 'bass', notes: B }); if (comp) tracks.push({ id: 'comp', name: S.sound === 'gtr' ? 'Rhythm guitar' : 'Keys', kind: S.sound === 'gtr' ? 'guitar' : S.sound, notes: C }); if (P.length && comp) tracks.push({ id: 'pad', name: 'Pad', kind: 'pad', notes: P });
  return { tracks, chords: list.filter((c, i) => c.name !== list[i - 1]?.name).map(c => ({ t: c.t, name: c.name })), length: total, sig: [bar, 4] };
}
export function jamScore({ style, chords, bpm, beats, title = 'Jam', scale, ...o }) { const b = backing(style, chords, { beats, ...o }); return finish({ title, bpm: bpm || STYLES[style].bpm, ...b, sections: [], tempos: [], scale }); }
