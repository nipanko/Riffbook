// Peak and loudness of every guitar sound and band style, rendered offline.
import { chromium } from 'playwright-core'; import { pathToFileURL } from 'node:url';
const b = await chromium.launch({ channel: 'msedge' }), p = await b.newPage(); p.on('pageerror', e => console.log(e.message)); await p.goto(pathToFileURL('dist/Riffbook.html').href); await p.waitForFunction(() => window.RB);
console.log((await p.evaluate(async () => { const { A, SONGS, songScore, Player } = RB, out = [], m = (n, b) => { let pk = 0, e = 0, k = 0; for (let c = 0; c < b.numberOfChannels; c++) for (const x of b.getChannelData(c)) { pk = Math.max(pk, Math.abs(x)); if (Math.abs(x) > 0.004) { e += x * x; k++; } } out.push(`${n.padEnd(24)} peak ${pk.toFixed(2)}  rms ${(20 * Math.log10(Math.sqrt(e / k))).toFixed(1)} dB`); };
  const em = [[6, 0], [5, 2], [4, 2], [3, 0], [2, 0], [1, 0]].map(([s, f]) => ({ s, f }));
  for (const k of Object.keys(A.PRESETS)) { m(k + ' chord', await A.offline(2, () => { A.setPreset(k); A.strum(em, { when: 0.1, dur: 1.8 }); })); m(k + ' one note', await A.offline(1.5, () => { A.setPreset(k); A.pluck({ s: 3, f: 5, when: 0.1, dur: 1.2 }); })); }
  if (SONGS) for (const s of [SONGS[2], SONGS[14], SONGS[20]]) { const sc = songScore(s); m('song ' + s.id, await A.offline(Math.min(14, sc.dur), () => { A.setPreset(s.tone || 'clean'); const q = new Player(); q.score = sc; q.last = {}; q.schedule(0, 13, { ctx: 0.05, sec: 0 }); })); }
  return out; })).join('\n')); await b.close();
