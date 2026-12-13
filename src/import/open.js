// Turn any supported file into a score.
import { finish, placeOnNeck, sounding } from '../core/score.js'; import { findKey, nameChord, mod12, TUNING } from '../core/theory.js'; import { wake, audioCtx } from '../core/audio.js';
export const ACCEPT = '.mid,.midi,.gp,.gp3,.gp4,.gp5,.gpx,.xml,.musicxml,.mxl,.mp3,.wav,.ogg,.m4a,.flac,.aac,.webm';
let lib; export function heavy() { if (!lib) { const el = document.createElement('script'); el.textContent = document.getElementById('heavy').textContent + ';window.RB_HEAVY=RB_HEAVY;'; document.head.append(el); lib = window.RB_HEAVY; if (!lib) throw Error('The file readers did not load. Reload the page and try again.'); } return lib; }
const tick = () => new Promise(r => setTimeout(r, 30));
export async function openFile(file, onStep = () => {}) {
  const ext = file.name.split('.').pop().toLowerCase(), title = file.name.replace(/\.[^.]+$/, '');
  onStep('Reading the file', 0.02); await tick(); const buf = await file.arrayBuffer(), H = heavy();
  const exact = f => { try { return dress(f()); } catch (e) { console.warn(e); throw Error(`"${file.name}" is damaged or is not really a .${ext} file. Try downloading it again.`); } };
  if (['mid', 'midi'].includes(ext)) return exact(() => H.readMidi(buf, title));
  if (['gp', 'gp3', 'gp4', 'gp5', 'gpx', 'xml', 'musicxml', 'mxl'].includes(ext)) return exact(() => H.readTab(new Uint8Array(buf), title));
  const ctx = wake(); let audio; try { audio = await ctx.decodeAudioData(buf.slice(0)); } catch { throw Error(`"${file.name}" is not a music file this app can read. Use MIDI, Guitar Pro, MusicXML, MP3, WAV, OGG, M4A or FLAC.`); }
  onStep('Listening for notes', 0.05); await tick(); const sc = await transcribe(audio, p => onStep('Listening for notes', 0.05 + p * 0.9), H); sc.title = title;
  const el = new Audio(URL.createObjectURL(file)); el.preservesPitch = true; sc.media = el; return dress(sc);
}
export async function mono22k(audio) { const o = new OfflineAudioContext(1, Math.ceil(audio.duration * 22050), 22050), s = o.createBufferSource(); s.buffer = audio; s.connect(o.destination); s.start(); return (await o.startRendering()).getChannelData(0); }
/** Overtones of a louder note often show up as extra notes. Drop those, and anything fainter than the detail setting allows. */
export function deghost(raw, detail = 0.5) {
  const min = 0.6 - detail * 0.4;
  return raw.filter(n => n.v > min && !raw.some(a => [12, 19, 24, 28, 31, 34, 36].includes(n.m - a.m) && a.sec < n.sec + 0.06 && a.sec + a.len > n.sec + 0.03 && n.v < a.v * 0.78));
}
export async function transcribe(audio, onP, H = heavy()) { const heard = await H.readAudio(await mono22k(audio), onP); return fromHeard(heard, audio.duration); }
export function fromHeard(heard, duration, detail = 0.5) {
  const raw = deghost(heard, detail), { bpm, offset } = tempo(raw, duration), B = bpm / 60;
  const mk = (id, name, kind, test) => ({ id, name, inst: name, kind, estimated: true, notes: raw.filter(n => test(n.m)).map(n => ({ t: n.sec * B, d: Math.max(0.1, n.len * B), m: n.m, v: Math.min(0.95, 0.35 + n.v * 0.7) })) });
  return { title: '', bpm, sig: [4, 4], tempos: [], sections: [], source: 'audio', grid: (offset * B) % 4, length: duration * B, heard, duration, tracks: [mk('gtr', 'Notes heard', 'guitar', m => m >= 40 && m <= 86), mk('low', 'Low notes heard', 'bass', m => m < 40)].filter(t => t.notes.length) };
}
/** Tempo from note starts: try every bpm and keep the one whose grid catches the most energy. */
export function tempo(notes, dur) {
  if (notes.length < 4) return { bpm: 100, offset: 0 }; const hop = 0.01, n = Math.ceil(dur / hop) + 1, e = new Float32Array(n);
  for (const x of notes) { const i = Math.round(x.sec / hop); for (let k = -3; k <= 3; k++) if (e[i + k] !== undefined) e[i + k] += (x.v || 0.5) * (1 - Math.abs(k) / 4); }
  let best = { s: -1 };
  for (let bpm = 60; bpm <= 180; bpm += 0.5) { const per = 60 / bpm / hop; for (let o = 0; o < per; o += 2) { let a = 0, h = 0, c = 0; for (let t = o; t < n; t += per) { a += e[Math.round(t)] || 0; h += e[Math.round(t + per / 2)] || 0; c++; } const s = (a + h * 0.45) / Math.sqrt(c) * Math.exp(-0.5 * (Math.log2(bpm / 108) / 0.9) ** 2); if (s > best.s) best = { s, bpm, offset: o * hop }; } }
  return best;
}
/** Name the chord in each slot of the bar from everything that sounds there. */
export function chordLane(sc, step = 2) {
  const all = sc.tracks.filter(t => t.kind !== 'drums').flatMap(t => t.notes), out = [], flat = /b/.test(sc.key?.root || '');
  for (let a = (sc.grid || 0) - (sc.grid ? step * 2 : 0); a < sc.length; a += step) {
    const ns = sounding(all, a, a + step); if (!ns.length) { if (out.length && out.at(-1).name) out.push({ t: Math.max(0, a), name: '' }); continue; }
    const w = Array(12).fill(0); let low = null; for (const n of ns) { const ov = Math.min(n.t + n.d, a + step) - Math.max(n.t, a); w[mod12(n.m)] += ov * (n.v || 0.7); if (ov > step * 0.2 && (low === null || n.m < low)) low = n.m; }
    const mx = Math.max(...w), pcs = w.map((x, i) => [x, i]).filter(x => x[0] > mx * 0.2).sort((x, y) => y[0] - x[0]).slice(0, 4).map(x => x[1]); const name = nameChord([...(low !== null && pcs.includes(mod12(low)) ? [low] : []), ...pcs.map(p => p + 60)], flat);
    if (name && name !== out.at(-1)?.name) out.push({ t: Math.max(0, a), name });
  }
  return out;
}
/** Fill in everything the screen needs: frets, key, chords, seconds. */
export function dress(sc) {
  sc.tracks = sc.tracks.filter(t => t.notes.length); if (!sc.tracks.length) throw Error('No notes were found in this file.');
  for (const t of sc.tracks) { if (t.kind === 'drums') continue; const std = t.exact && t.tuning?.length === 6; if (!std) { t.fit = placeOnNeck(t.notes); t.tuning = TUNING; } else for (const n of t.notes) n.gm = n.m; }
  sc.key = sc.fileKey || findKey(sc.tracks.filter(t => t.kind !== 'drums').flatMap(t => t.notes)); finish(sc); if (!sc.chords?.length) sc.chords = chordLane(sc, sc.sig[0] >= 4 ? 2 : sc.sig[0]);
  return sc;
}
