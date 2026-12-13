import test from 'node:test'; import assert from 'node:assert/strict';
import { renderString, PICKUPS } from '../src/core/audio.js'; import { pitch } from '../src/core/listen.js'; import { hz, hzToMidi } from '../src/core/theory.js';
test('every note on the neck is in tune and the tuner hears it', () => {
  const sr = 48000;
  for (let m = 40; m <= 86; m++) { const d = renderString({ f0: hz(m), sr, sec: 0.6, coils: PICKUPS.neck }); const p = pitch(d.subarray(9600, 9600 + 4096), sr); assert.ok(p, 'no pitch for ' + m); const c = (hzToMidi(p.hz) - m) * 100; assert.ok(Math.abs(c) < 6, `midi ${m} is ${c.toFixed(1)} cents off`); }
});
test('strings ring, then fade', () => { const d = renderString({ f0: 110, sr: 48000, sec: 3 }), e = (a, b) => Math.hypot(...Array.from(d.subarray(a, b)).slice(0, 4000)); assert.ok(e(4800, 9600) > e(96000, 100800) * 1.5); assert.ok(d.every(x => Math.abs(x) < 2.5 && !Number.isNaN(x))); });
