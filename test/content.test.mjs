// Every lesson, song and band style must be playable: right format, notes on the neck, backing that fills the bars.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { checkBook, checkSongs } from '../src/core/check.js'; import { STYLES, backing } from '../src/core/jam.js';
for (const f of ['guitar-1', 'guitar-2', 'guitar-3', 'music']) test('book ' + f, async () => assert.deepEqual([...(await checkBook((await import(`../src/content/${f}.js`)).default) || [])], []));
test('songs', async () => assert.deepEqual([...(await checkSongs((await import('../src/content/songs.js')).default) || [])], []));
test('every style backs every bar', () => { for (const k in STYLES) { const b = backing(k, 'Am:4 F:4 C:4 G:4'); for (const t of b.tracks) { assert.ok(t.notes.every(n => Number.isFinite(n.t) && n.t >= 0 && n.t < 16.01 && n.d > 0), k + ' ' + t.id); for (let i = 0; i < 4; i++) assert.ok(t.notes.some(n => n.t >= i * 4 && n.t < i * 4 + 4), `${k} ${t.id} bar ${i + 1}`); } } });
