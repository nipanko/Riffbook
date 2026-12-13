// File readers. Loaded only when someone opens a file, because this part is large.
import { name, pc, mod12 } from '../core/theory.js';
import * as at from '../../node_modules/@coderline/alphatab/dist/alphaTab.core.mjs';
import { Midi } from '@tonejs/midi';
import * as tf from '@tensorflow/tfjs';
import { BasicPitch, noteFramesToTime, outputToNotesPoly } from '@spotify/basic-pitch';
import modelJson from '../../node_modules/@spotify/basic-pitch/model/model.json';
import weights from '../../node_modules/@spotify/basic-pitch/model/group1-shard1of1.bin';

const family = p => p >= 24 && p <= 31 ? 'guitar' : p >= 32 && p <= 39 ? 'bass' : p <= 7 ? 'keys' : p <= 15 ? 'bell' : p >= 40 && p <= 54 || p >= 88 && p <= 103 ? 'pad' : p <= 23 ? 'keys' : 'lead';
const GM = ['Piano', 'Bells', 'Organ', 'Guitar', 'Bass', 'Strings', 'Ensemble', 'Brass', 'Reed', 'Pipe', 'Synth lead', 'Synth pad', 'Synth FX', 'World', 'Percussion', 'Sound FX'];

// Guitar Pro drum ids are mostly General MIDI numbers; the higher ones are playing variants.
const drumMidi = (tr, id) => tr.percussionArticulations?.[id]?.outputMidiNumber ?? (id <= 87 ? id : id === 91 ? 37 : id === 92 ? 46 : id < 96 ? 51 : 49);
export function readMidi(buf, title) {
  const m = new Midi(buf), q = m.header.ppq, sig = m.header.timeSignatures[0]?.timeSignature || [4, 4];
  return { title: m.name || title, bpm: m.header.tempos[0]?.bpm || 120, tempos: m.header.tempos.map(t => ({ t: t.ticks / q, bpm: t.bpm })), sig: [sig[0] * 4 / sig[1], 4], sections: [], source: 'midi', fileKey: keyOf(m.header.keySignatures[0]),
    tracks: m.tracks.filter(t => t.notes.length).map((t, i) => { const drums = t.instrument.percussion || t.channel === 9; return { id: 't' + i, name: t.name || (drums ? 'Drums' : t.instrument.name), inst: drums ? 'Drum kit' : t.instrument.name, kind: drums ? 'drums' : family(t.instrument.number), program: t.instrument.number, notes: t.notes.map(n => ({ t: n.ticks / q, d: Math.max(0.05, n.durationTicks / q), m: n.midi, v: 0.3 + n.velocity * 0.6 })) }; }) };
}

export function readTab(bytes, title) {
  const set = new at.Settings(), score = at.importer.ScoreLoader.loadScoreFromBytes(bytes, set), Q = 960;
  // The midi generator walks repeats and endings in play order, so the song is laid out the way it is heard.
  const gen = new at.midi.MidiFileGenerator(score, set, new at.midi.AlphaSynthMidiFileHandler(new at.midi.MidiFile())); gen.generate();
  const walk = gen.tickLookup.masterBars, tempos = [], sections = [], tracks = []; let mbs = score.masterBars;
  for (const w of walk) { for (const c of w.tempoChanges || []) if (!tempos.length || tempos.at(-1).bpm !== c.tempo) tempos.push({ t: c.tick / Q, bpm: c.tempo }); if (w.masterBar.section) sections.push({ t: w.start / Q, name: (w.masterBar.section.text || w.masterBar.section.marker || '').trim() || 'Part' }); }
  score.tracks.forEach((tr, ti) => tr.staves.forEach((st, si) => {
    const drums = st.isPercussion, notes = [], tun = st.stringTuning?.tunings?.slice() || [], tab = tun.length > 0 && !drums, prog = tr.playbackInfo.program;
    for (const w of walk) {
      const bar = st.bars[w.masterBar.index]; if (!bar) continue; const off = w.start - w.masterBar.start;
      for (const vo of bar.voices) for (const b of vo.beats) for (const n of b.notes) {
        const t = (b.absolutePlaybackStart + off) / Q, d = b.playbackDuration / Q;
        if (n.isTieDestination) { const p = notes.findLast(x => x.key === (tab ? n.string : n.realValue)); if (p) { p.d = t + d - p.t; continue; } }
        const from = n.hammerPullOrigin, o = { t, d, m: drums ? drumMidi(tr, n.percussionArticulation) : n.realValue, key: tab ? n.string : n.realValue, v: n.isGhost ? 0.45 : 0.78 };
        if (tab) { o.s = tun.length + 1 - n.string; o.f = n.fret + (st.capo || 0); }
        if (n.isDead) o.x = 'x'; else if (n.isPalmMute) o.x = 'm'; else if (from) o.x = from.fret < n.fret ? 'h' : 'p'; else if (n.slideOrigin) o.x = 's'; else if (n.hasBend && n.maxBendPoint?.value >= 1) o.x = n.maxBendPoint.value >= 4 ? 'b' : 'b1'; else if (n.harmonicType) o.x = '*';
        if (n.vibrato || b.vibrato) o.vib = true; if (b.brushType) { o.strum = true; o.up = b.brushType === at.model.BrushType.BrushUp; }
        notes.push(o);
      }
    }
    if (notes.length) tracks.push({ id: `t${ti}_${si}`, name: tr.name || 'Track ' + (ti + 1), inst: drums ? 'Drum kit' : GM[prog >> 3], kind: drums ? 'drums' : tab && tun.length >= 6 && family(prog) !== 'bass' ? 'guitar' : family(prog), program: prog, tuning: tab ? tun : undefined, capo: st.capo || 0, exact: tab, notes });
  }));
  const sig = [mbs[0].timeSignatureNumerator * 4 / mbs[0].timeSignatureDenominator, 4];
  return { title: score.title || title, artist: score.artist, bpm: tempos[0]?.bpm || score.tempo || 120, tempos, sig, sections, tracks, length: walk.at(-1).end / Q, source: 'tab' };
}

let model;
export async function readAudio(mono22k, onProgress) {
  if (!model) {
    const bin = weights.buffer.slice(weights.byteOffset, weights.byteOffset + weights.byteLength);
    model = tf.loadGraphModel(tf.io.fromMemory({ modelTopology: modelJson.modelTopology, weightSpecs: modelJson.weightsManifest[0].weights, weightData: bin, format: modelJson.format, generatedBy: modelJson.generatedBy, convertedBy: modelJson.convertedBy }));
  }
  const bp = new BasicPitch(model), F = [], O = [];
  await bp.evaluateModel(mono22k, (f, o) => { F.push(...f); O.push(...o); }, p => onProgress?.(p));
  return noteFramesToTime(outputToNotesPoly(F, O, 0.5, 0.3, 5)).map(n => ({ sec: n.startTimeSeconds, len: n.durationSeconds, m: n.pitchMidi, v: n.amplitude }));
}
// For tests: make a real Guitar Pro file from alphaTex.
export function makeGp(tex) { const im = new at.importer.AlphaTexImporter(), s = new at.Settings(); im.initFromString(tex, s); return new at.exporter.Gp7Exporter().export(im.readScore(), s); }
export { Midi };

// most programs stamp C major on every file, so that one says nothing; the library names a minor key by its relative major
function keyOf(k) { if (!k?.key || (k.key === 'C' && k.scale === 'major')) return null; const root = k.scale === 'minor' ? name(mod12(pc(k.key) + 9), /b|F/.test(k.key)) : k.key; return { root, type: k.scale, label: root + ' ' + k.scale }; }
/** MIDI bytes with a key signature. The library's own encoder writes the wrong byte, so it is set here. */
export function midiBytes(m, root, scale) { m.header.keySignatures = [{ ticks: 0, key: 'C', scale }]; const b = m.toArray(), major = mod12(pc(root) + (scale === 'minor' ? 3 : 0)), sharps = (major * 7 + 5) % 12 - 5; for (let i = 14; i < b.length - 4; i++) if (b[i] === 0xff && b[i + 1] === 0x59 && b[i + 2] === 2) { b[i + 3] = sharps & 255; break; } return b; }
