// Pure music theory. Strings are numbered the way guitarists do: 1 = thin high E, 6 = thick low E.
export const TUNING = [64, 59, 55, 50, 45, 40];
export const FRETS = 22;
export const FINGER = ['open', 'index', 'middle', 'ring', 'pinky'];
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
export const mod12 = n => ((n % 12) + 12) % 12;
export const hz = m => 440 * 2 ** ((m - 69) / 12);
export const hzToMidi = f => 69 + 12 * Math.log2(f / 440);
export const name = (m, flat) => (flat ? FLAT : SHARP)[mod12(m)];
export const nameOct = (m, flat) => name(m, flat) + (Math.floor(m / 12) - 1);
export const midiAt = (s, f, tuning = TUNING) => tuning[s - 1] + f;
export const pretty = t => t.replace(/#/g, '♯').replace(/([A-G])b/g, '$1♭');
export function pc(n) {
  const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[n[0]];
  if (base === undefined) throw Error('Not a note: ' + n);
  return mod12(base + (n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0));
}

export const SCALES = {
  major: { n: 'Major', i: [0, 2, 4, 5, 7, 9, 11], feel: 'bright, settled' },
  minor: { n: 'Natural minor', i: [0, 2, 3, 5, 7, 8, 10], feel: 'sad, serious' },
  minorPentatonic: { n: 'Minor pentatonic', i: [0, 3, 5, 7, 10], feel: 'rock and blues solos' },
  majorPentatonic: { n: 'Major pentatonic', i: [0, 2, 4, 7, 9], feel: 'sweet, country. Raga Bhupali uses these notes' },
  blues: { n: 'Blues', i: [0, 3, 5, 6, 7, 10], feel: 'gritty' },
  dorian: { n: 'Dorian', i: [0, 2, 3, 5, 7, 9, 10], feel: 'cool minor, funk. Close to Kafi thaat' },
  phrygian: { n: 'Phrygian', i: [0, 1, 3, 5, 7, 8, 10], feel: 'dark, Spanish. Close to Bhairavi thaat' },
  lydian: { n: 'Lydian', i: [0, 2, 4, 6, 7, 9, 11], feel: 'dreamy. Close to Kalyan thaat' },
  mixolydian: { n: 'Mixolydian', i: [0, 2, 4, 5, 7, 9, 10], feel: 'bluesy major. Close to Khamaj thaat' },
  locrian: { n: 'Locrian', i: [0, 1, 3, 5, 6, 8, 10], feel: 'unstable' },
  harmonicMinor: { n: 'Harmonic minor', i: [0, 2, 3, 5, 7, 8, 11], feel: 'dramatic, neoclassical' },
  melodicMinor: { n: 'Melodic minor', i: [0, 2, 3, 5, 7, 9, 11], feel: 'jazz minor' },
  phrygianDominant: { n: 'Phrygian dominant', i: [0, 1, 4, 5, 7, 8, 10], feel: 'Middle Eastern metal' },
  chromatic: { n: 'Chromatic', i: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], feel: 'every note' },
};
export const DEGREE = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7'];
export const INTERVALS = ['Unison', 'Minor 2nd', 'Major 2nd', 'Minor 3rd', 'Major 3rd', 'Perfect 4th', 'Tritone', 'Perfect 5th', 'Minor 6th', 'Major 6th', 'Minor 7th', 'Major 7th', 'Octave'];
export const scalePcs = (root, type) => SCALES[type].i.map(i => mod12(pc(root) + i));
export function scaleNotes(root, type, from = 0, to = FRETS, strings = [1, 2, 3, 4, 5, 6]) {
  const r = pc(root), set = SCALES[type].i, out = [];
  for (const s of strings) for (let f = from; f <= to; f++) {
    const d = mod12(midiAt(s, f) - r);
    if (set.includes(d)) out.push({ s, f, deg: DEGREE[d], root: d === 0 });
  }
  return out;
}

export const CHORDS = {
  '': { n: 'major', i: [0, 4, 7] }, m: { n: 'minor', i: [0, 3, 7] }, 5: { n: 'power chord', i: [0, 7] },
  7: { n: 'dominant 7th', i: [0, 4, 7, 10] }, maj7: { n: 'major 7th', i: [0, 4, 7, 11] }, m7: { n: 'minor 7th', i: [0, 3, 7, 10] },
  sus2: { n: 'suspended 2nd', i: [0, 2, 7] }, sus4: { n: 'suspended 4th', i: [0, 5, 7] }, add9: { n: 'added 9th', i: [0, 4, 7, 2] },
  6: { n: '6th', i: [0, 4, 7, 9] }, m6: { n: 'minor 6th', i: [0, 3, 7, 9] }, 9: { n: '9th', i: [0, 4, 7, 10, 2] }, m9: { n: 'minor 9th', i: [0, 3, 7, 10, 2] },
  dim: { n: 'diminished', i: [0, 3, 6] }, aug: { n: 'augmented', i: [0, 4, 8] }, m7b5: { n: 'half diminished', i: [0, 3, 6, 10] },
  dim7: { n: 'diminished 7th', i: [0, 3, 6, 9] }, '7#9': { n: '7 sharp 9', i: [0, 4, 7, 10, 3] },
};
export function parseChord(c) {
  const m = /^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/.exec(c);
  if (!m || !(m[2] in CHORDS)) throw Error('Unknown chord: ' + c);
  const root = pc(m[1]), pcs = CHORDS[m[2]].i.map(i => mod12(root + i)), bass = m[3] ? pc(m[3]) : root;
  return { root, q: m[2], bass, pcs: pcs.includes(bass) ? pcs : [...pcs, bass], rootName: m[1], full: m[1] + ' ' + CHORDS[m[2]].n + (m[3] ? ' over ' + m[3] : '') };
}

// Open shapes: frets and fingers from string 6 to string 1, "x" = do not play.
const OPEN = {
  C: 'x32010 032010', A: 'x02220 001230', G: '320003 210003', E: '022100 023100', D: 'xx0232 000132', F: '133211 134211',
  Am: 'x02210 002310', Em: '022000 023000', Dm: 'xx0231 000231',
  A7: 'x02020 002030', B7: 'x21202 021304', C7: 'x32310 032410', D7: 'xx0212 000213', E7: '020100 020100', G7: '320001 320001',
  Cmaj7: 'x32000 032000', Amaj7: 'x02120 002130', Dmaj7: 'xx0222 000111', Emaj7: '021100 031200', Gmaj7: '320002 320001', Fmaj7: 'xx3210 003210',
  Am7: 'x02010 002010', Em7: '020000 020000', Dm7: 'xx0211 000211', Bm7: 'x20202 010203',
  Asus2: 'x02200 001200', Asus4: 'x02230 001240', Dsus2: 'xx0230 000130', Dsus4: 'xx0233 000134', Esus4: '022200 023400', Cadd9: 'x32033 021034',
  E5: '022xxx 012000', A5: 'x022xx 001200', D5: 'xx023x 000130', 'D/F#': '20023x 200130', 'G/B': 'x20003 020003', 'C/G': '332010 342010',
};
const X = null;
// Movable shapes: offsets from the root fret, root on string 6 (E) or string 5 (A).
const MOVE = [
  ['', 6, [0, 2, 2, 1, 0, 0], '134211'], ['m', 6, [0, 2, 2, 0, 0, 0], '134111'], ['7', 6, [0, 2, 0, 1, 0, 0], '131211'], ['m7', 6, [0, 2, 0, 0, 0, 0], '131111'],
  ['maj7', 6, [0, X, 1, 1, 0, X], '103420'], ['5', 6, [0, 2, 2, X, X, X], '134000'], ['sus4', 6, [0, 2, 2, 2, 0, 0], '123411'],
  ['', 5, [X, 0, 2, 2, 2, 0], '012341'], ['m', 5, [X, 0, 2, 2, 1, 0], '013421'], ['7', 5, [X, 0, 2, 0, 2, 0], '013141'], ['m7', 5, [X, 0, 2, 0, 1, 0], '013121'],
  ['maj7', 5, [X, 0, 2, 1, 2, 0], '013241'], ['5', 5, [X, 0, 2, 2, X, X], '013400'], ['sus2', 5, [X, 0, 2, 2, 0, 0], '013411'], ['sus4', 5, [X, 0, 2, 2, 3, 0], '012341'],
  ['9', 5, [X, 0, -1, 0, 0, 0], '021333'], ['m9', 5, [X, 0, -2, 0, 0, X], '021340'], ['7#9', 5, [X, 0, -1, 0, 1, X], '021340'], ['m7b5', 5, [X, 0, 1, 0, 1, X], '013240'], ['dim7', 5, [X, 0, 1, -1, 1, X], '023140'],
  ['dim', 5, [X, 0, 1, 2, 1, X], '012430'], ['aug', 5, [X, 0, -1, -2, -2, X], '032110'], ['6', 5, [X, 0, 2, 2, 2, 2], '013333'], ['m6', 5, [X, 0, X, -1, 1, 0], '020143'],
  ['add9', 5, [X, 0, -1, -3, 0, -3], '032141'],
];
/** All playable shapes of a chord, easiest first. frets/fingers run string 6 → 1. */
export function shapes(chord) {
  const c = parseChord(chord), out = [];
  if (OPEN[chord]) {
    const [f, g] = OPEN[chord].split(' ');
    out.push({ frets: [...f].map(x => x === 'x' ? null : +x), fingers: [...g].map(Number), label: chord === 'F' ? 'Barre' : 'Open' });
  }
  if (c.bass === c.root) for (const [q, s, off, g] of MOVE) {
    if (q !== c.q) continue;
    let base = mod12(c.root - TUNING[s - 1]);
    if (Math.min(...off.filter(o => o !== null)) + base < 1) base += 12;
    const frets = off.map(o => o === null ? null : o + base);
    if (out.some(o => o.frets.join() === frets.join())) continue;
    out.push({ frets, fingers: [...g].map(Number), label: `${s === 6 ? 'E' : 'A'} shape, fret ${Math.min(...frets.filter(x => x !== null))}` });
  }
  return out;
}
export const shapeNotes = sh => sh.frets.flatMap((f, i) => f === null ? [] : [{ s: 6 - i, f, g: sh.fingers[i], m: midiAt(6 - i, f) }]);
export const chordNotes = chord => { const s = shapes(chord)[0]; if (!s) throw Error('No shape for ' + chord); return shapeNotes(s); };

/** Best chord name for a set of midi notes, or null. */
export function nameChord(midis, flat) {
  const set = [...new Set(midis.map(mod12))];
  if (set.length < 2) return null;
  const bass = mod12(Math.min(...midis));
  let best = null;
  for (let r = 0; r < 12; r++) for (const q in CHORDS) {
    const want = CHORDS[q].i.map(i => mod12(r + i));
    const hit = want.filter(p => set.includes(p)).length, extra = set.length - hit, miss = want.length - hit;
    if (!set.includes(r) || hit < 2) continue;
    const score = hit * 2 - extra * 2.5 - miss * 2.2 + (r === bass ? 1.2 : 0) - want.length * 0.05;
    if (!best || score > best.score) best = { score, r, q, extra, miss };
  }
  if (!best || best.extra > 1 || best.miss > 1) return null;
  return name(best.r, flat) + best.q + (bass !== best.r && CHORDS[best.q].i.some(i => mod12(best.r + i) === bass) ? '/' + name(bass, flat) : '');
}

const KMAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], KMIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
/** Krumhansl key finding on notes [{m,d}]. */
export function findKey(notes) {
  const h = Array(12).fill(0);
  for (const n of notes) h[mod12(n.m)] += Math.max(n.d || 0.25, 0.1);
  const corr = (a, b) => { const ma = a.reduce((x, y) => x + y) / 12, mb = b.reduce((x, y) => x + y) / 12; let n = 0, da = 0, db = 0; for (let i = 0; i < 12; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; } return n / Math.sqrt(da * db || 1); };
  let best = { c: -2 };
  for (let r = 0; r < 12; r++) for (const [t, k] of [['major', KMAJ], ['minor', KMIN]]) {
    const c = corr(h, k.map((_, i) => k[mod12(i - r)]));
    if (c > best.c) best = { c, root: name(r, [5, 10, 3, 8, 1].includes(r)), type: t };
  }
  // relative keys share all their notes (C major, A minor): the first bass note says which one is home
  const t0 = notes.reduce((a, n) => Math.min(a, n.t ?? Infinity), Infinity), bass = mod12(notes.filter(n => n.t < t0 + 0.3).reduce((a, n) => Math.min(a, n.m), 999)), rel = mod12(pc(best.root) + (best.type === 'major' ? 9 : 3));
  if (Number.isFinite(t0) && bass === rel) best = { c: best.c, root: name(rel, [5, 10, 3, 8, 1].includes(rel)), type: best.type === 'major' ? 'minor' : 'major' };
  return { ...best, label: best.root + ' ' + best.type };
}
/** The seven chords of a key. */
export function diatonic(root, type = 'major') {
  const sc = SCALES[type].i, flat = /b/.test(root) || (type === 'major' ? root === 'F' : ['D', 'G', 'C', 'F'].includes(root));
  const rn = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  return sc.map((d, i) => {
    const t = mod12(sc[(i + 2) % 7] - d), f = mod12(sc[(i + 4) % 7] - d);
    const q = t === 4 ? (f === 8 ? 'aug' : '') : f === 6 ? 'dim' : 'm';
    return { chord: name(pc(root) + d, flat) + q, roman: (q === '' || q === 'aug' ? rn[i] : rn[i].toLowerCase()) + (q === 'dim' ? '°' : '') };
  });
}
