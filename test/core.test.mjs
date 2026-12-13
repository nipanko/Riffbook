import test from 'node:test'; import assert from 'node:assert/strict';
import * as T from '../src/core/theory.js'; import * as S from '../src/core/score.js';
test('open strings are E A D G B E at concert pitch', () => {
  assert.deepEqual([6, 5, 4, 3, 2, 1].map(s => +T.hz(T.midiAt(s, 0)).toFixed(2)), [82.41, 110, 146.83, 196, 246.94, 329.63]);
});
test('every chord shape contains only its own notes, with root and third, under one hand', () => {
  for (const r of ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']) for (const q in T.CHORDS) {
    const c = T.parseChord(r + q), list = T.shapes(r + q); assert.ok(list.length, 'no shape ' + r + q);
    for (const sh of list) {
      const ns = T.shapeNotes(sh), pcs = new Set(ns.map(n => T.mod12(n.m)));
      for (const p of pcs) assert.ok(c.pcs.includes(p), `${r + q} ${sh.frets} has ${T.name(p)}`);
      assert.ok(pcs.has(c.root), r + q); if (c.pcs.length > 2) assert.ok(pcs.has(c.pcs[1]), `${r + q} ${sh.frets} lacks third`);
      assert.equal(T.mod12(Math.min(...ns.map(n => n.m))), c.root, `${r + q} bass`);
      const fr = ns.filter(n => n.f).map(n => n.f); if (fr.length) assert.ok(Math.max(...fr) - Math.min(...fr) <= 3 && Math.max(...fr) <= 22, `${r + q} ${sh.frets} stretch`);
      for (const n of ns) assert.equal(n.f > 0, n.g > 0, `${r + q} ${sh.frets}/${sh.fingers} finger mismatch`);
      const byF = {}; for (const n of ns) if (n.g) { assert.ok(byF[n.g] === undefined || byF[n.g] === n.f, `${r + q} finger ${n.g} on two frets`); byF[n.g] = n.f; }
      const g = Object.entries(byF); for (const [a, fa] of g) for (const [b, fb] of g) if (+a < +b) assert.ok(fa <= fb, `${r + q} ${sh.frets}/${sh.fingers} fingers cross`);
    }
  }
  for (const c of ['D/F#', 'G/B', 'C/G']) { const p = T.parseChord(c); const ns = T.chordNotes(c); for (const n of ns) assert.ok(p.pcs.includes(T.mod12(n.m)), c); assert.equal(T.mod12(Math.min(...ns.map(n => n.m))), p.bass); }
});
test('chord naming, keys and diatonic chords', () => {
  for (const c of ['C', 'Am', 'G7', 'Dm7', 'Fmaj7', 'E5', 'Bm7b5', 'Dsus4']) { const n = T.nameChord(T.chordNotes(c).map(x => x.m)); assert.ok(n && T.parseChord(n).pcs.slice().sort().join() === T.parseChord(c).pcs.slice().sort().join(), c + ' → ' + n); }
  assert.equal(T.findKey([60, 62, 64, 65, 67, 69, 71, 72, 60, 67, 64].map(m => ({ m, d: 1 }))).label, 'C major');
  assert.deepEqual(T.diatonic('G').map(c => c.chord), ['G', 'Am', 'Bm', 'C', 'D', 'Em', 'F#dim']);
  assert.deepEqual(T.diatonic('A', 'minor').map(c => c.roman), ['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII']);
});
test('riff text', () => {
  const r = S.parseRiff('q 6:0 6:3 e 5:2h r [Em] [Em]^ | h 6:0+5:2 -');
  assert.equal(r.length, 8); assert.equal(r.notes.filter(n => n.t === 3).length, 6); assert.equal(r.notes.at(-1).d, 4); assert.equal(r.notes[2].x, 'h');
  assert.throws(() => S.parseRiff('q 6:0 6:3 6:5 6:0 6:0 | q 6:0')); assert.throws(() => S.parseRiff('q 6:99'));
  const sc = S.finish({ bpm: 120, tempos: [{ t: 4, bpm: 60 }], tracks: [{ notes: [{ t: 6, d: 1, m: 60 }] }], length: 8 });
  assert.equal(sc.tracks[0].notes[0].ts, 4); assert.equal(S.toBeat(sc, 4), 6); assert.equal(sc.dur, 6);
});
test('placing pitches on the neck keeps the pitch and the hand together', () => {
  const scale = [40, 43, 45, 47, 50, 52, 55, 57, 59, 62, 64, 67].map((m, i) => ({ t: i, d: 1, m }));
  const chord = [40, 47, 52, 56, 59, 64].map(m => ({ t: 20, d: 1, m })); const all = [...scale, ...chord];
  const r = S.placeOnNeck(all); assert.equal(r.lost, 0);
  for (const n of all) assert.equal(T.midiAt(n.s, n.f), n.m);
  assert.deepEqual(chord.map(n => n.f), [0, 2, 2, 1, 0, 0]);
  const low = [{ t: 0, d: 1, m: 30 }]; assert.equal(S.placeOnNeck(low).moved, 1); assert.equal(low[0].gm, 42);
});
