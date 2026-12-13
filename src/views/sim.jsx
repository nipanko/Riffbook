// Simulator: open a music file and see every string, fret, chord and technique it uses.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Btn, Icon, Slide, Pick } from '../ui/kit.jsx';
import { Deck, prep } from '../ui/deck.jsx';
import { ChordBox } from '../ui/stage.jsx';
import { player } from '../core/player.js';
import { stage } from '../three/stage.js';
import * as A from '../core/audio.js';
import { openFile, ACCEPT, dress, fromHeard } from '../import/open.js';
import { shapes, pretty, name, nameOct, SCALES, scalePcs, mod12, TUNING } from '../core/theory.js';
import { riffScore, finish } from '../core/score.js';
import { backing } from '../core/jam.js';

const G = '#8fd3ff';
export function songScore(s) { const sc = riffScore(s.gtr, { bpm: s.bpm, sig: s.sig, title: s.title }); if (s.back) { const b = backing(s.back.style, s.back.chords, { beats: sc.length }); sc.chords = b.chords; sc.tracks.push(...b.tracks); finish(sc); } const m = /^([A-G][#b]?)(m?)$/.exec(s.key); sc.key = { root: m[1], type: m[2] ? 'minor' : 'major' }; sc.artist = s.by; sc.source = 'book'; sc.tone = s.tone; sc.pickup = s.switch; return sc; }
/** Guess an amp sound from the instrument named in the file. */
export const toneFor = (t, sc) => sc?.tone || (!t ? 'clean' : t.program === 30 ? 'metal' : t.program === 29 ? 'crunch' : t.program === 28 ? 'funk' : 'clean');
const TECH = { h: 'Hammer-ons', p: 'Pull-offs', s: 'Slides', b: 'Full bends', b1: 'Half bends', m: 'Palm mutes', x: 'Muted hits', '*': 'Harmonics', '~': 'Vibrato' };
export function useOf(sc, t) {
  const ns = t?.notes.filter(n => n.s && !n.skip) || [], f = ns.map(n => n.f), tech = {}; for (const n of ns) { if (n.x) tech[n.x] = (tech[n.x] || 0) + 1; if (n.vib) tech['~'] = (tech['~'] || 0) + 1; }
  const pcs = Array(12).fill(0); ns.forEach(n => pcs[mod12(n.gm ?? n.m)] += n.d); const tot = pcs.reduce((a, b) => a + b, 0) || 1, cand = [];
  if (sc.key) { const rel = sc.key.type === 'major' ? ['major', 'majorPentatonic', 'mixolydian', 'lydian', 'blues'] : ['minor', 'minorPentatonic', 'blues', 'dorian', 'harmonicMinor', 'phrygian']; for (const ty of rel) { const set = scalePcs(sc.key.root, ty), fit = set.reduce((a, p) => a + pcs[p], 0) / tot; cand.push({ ty, fit: Math.round(fit * 100) }); } }
  const ch = new Map(); for (const c of sc.chords || []) if (c.name) ch.set(c.name, (ch.get(c.name) || 0) + 1);
  return { n: ns.length, lo: f.length ? Math.min(...f) : 0, hi: f.length ? Math.max(...f) : 0, open: f.filter(x => !x).length, tech, scales: cand.sort((a, b) => b.fit - a.fit || SCALES[a.ty].i.length - SCALES[b.ty].i.length).slice(0, 3), chords: [...ch].sort((a, b) => b[1] - a[1]).map(c => c[0]) };
}
export function Now({ sc, t }) {
  const [v, set] = useState({}); useEffect(() => { const i = setInterval(() => { const p = Math.max(0, player.pos()), b = player.beat(), on = t?.notes.filter(n => n.s && !n.skip && n.ts <= p + 0.02 && n.ts + n.ds > p) || [], C = (sc.chords || []).filter(c => c.name), k = C.findLastIndex(c => c.t <= b + 0.02); set({ c: C[k]?.name, nx: C[k + 1]?.name, notes: on.slice().sort((a, b) => b.s - a.s), x: [...new Set(on.flatMap(n => [n.x, n.vib && '~']).filter(Boolean))] }); }, 70); return () => clearInterval(i); }, [sc, t]);
  return <div className="nowcard" aria-hidden="true"><div><small>Chord</small><b>{v.c ? pretty(v.c) : '–'}</b></div>{v.nx && <div className="nx"><small>Next</small><b>{pretty(v.nx)}</b></div>}<div className="nn"><small>{v.x?.length ? v.x.map(x => TECH[x].replace(/s$/, '')).join(', ') : 'Notes'}</small><b>{v.notes?.length ? v.notes.slice(0, 6).map(n => pretty(name(n.gm ?? n.m))).join(' ') : '–'}</b></div></div>;
}
let keep = null; // the open file survives moving to another page and back
export function Simulator() {
  const [sc, setSc] = useState(keep), [tid, setTid] = useState(null), [step, setStep] = useState(null), [err, setErr] = useState(null), [over, setOver] = useState(false), inp = useRef(null);
  const open = async f => { if (!f) return; setErr(null); setStep(['Opening', 0.01]); player.pause(); try { const s = await openFile(f, (t, p) => setStep([t, p])); s.fid = Date.now(); keep = s; setTid(null); setSc(s); } catch (e) { setErr(e.message || String(e)); console.error(e); } setStep(null); };
  useEffect(() => { const over = e => { e.preventDefault(); setOver(true); }, leave = e => { if (!e.relatedTarget) setOver(false); }, drop = e => { e.preventDefault(); setOver(false); open(e.dataTransfer.files[0]); }; addEventListener('dragover', over); addEventListener('dragleave', leave); addEventListener('drop', drop); return () => { removeEventListener('dragover', over); removeEventListener('dragleave', leave); removeEventListener('drop', drop); }; }, []);
  const input = <input ref={inp} type="file" accept={ACCEPT} hidden onChange={e => { open(e.target.files[0]); e.target.value = ''; }} />;
  if (!sc) return <main className={'drop ' + (over ? 'over' : '')} style={{ '--ground': G }}>{input}<div className="dropbox"><h1>Drop a song here</h1><p>The 3D guitar plays it and shows every string, fret, finger and chord.</p><Btn go icon="file" disabled={!!step} onClick={() => inp.current.click()}>Choose a file</Btn>{step && <div className="prog" role="status"><span>{step[0]}</span><div className="meter"><i style={{ width: step[1] * 100 + '%' }} /></div></div>}{err && <p className="warnbox" role="alert">{err}</p>}</div>
    <dl className="kinds"><div><dt>Guitar Pro, MusicXML</dt><dd><b>Exact.</b> Real strings, frets, bends, slides and mutes, as the writer tabbed them.</dd></div><div><dt>MIDI</dt><dd><b>Exact notes.</b> The app works out the easiest place to play them on the neck.</dd></div><div><dt>MP3, WAV, M4A, OGG, FLAC</dt><dd><b>An estimate.</b> The app listens and writes down what it hears. Solo guitar works best; a full band with drums and singing is rough.</dd></div></dl></main>;
  return <Loaded key={sc.fid} sc={sc} setSc={s => { keep = s; setSc(s); }} tid={tid} setTid={setTid} step={step} err={err} over={over}>{input}<Btn icon="file" disabled={!!step} onClick={() => inp.current.click()}>Open another file</Btn><Btn onClick={() => { player.pause(); keep = null; setSc(null); }}>Close</Btn></Loaded>;
}
function Loaded({ sc, setSc, tid, setTid, step, err, children }) {
  const play = sc.tracks.filter(t => t.kind !== 'drums'), t = sc.tracks.find(x => x.id === tid) || play.find(x => x.kind === 'guitar') || play[0] || sc.tracks[0], u = useMemo(() => useOf(sc, t), [sc, t]), [own, setOwn] = useState(!!sc.media), [det, setDet] = useState(0.5), [mutes, setMutes] = useState({}), [solo, setSolo] = useState(false);
  const view = useMemo(() => own ? sc : { ...sc, media: null }, [sc, own]); prep(t);
  useEffect(() => { A.setPreset(toneFor(t, sc)); if (sc.pickup) A.applyTone({ pickup: sc.pickup }); stage.G?.setSwitch(A.tone.pickup); setMutes({}); setSolo(false); }, [t, view]);
  useEffect(() => { player.mute = solo ? Object.fromEntries(sc.tracks.filter(x => x.id !== t.id).map(x => [x.id, true])) : { ...mutes }; }, [mutes, solo, t, view]);
  const redo = d => { setDet(d); const s = dress(fromHeard(sc.heard, sc.duration, d)); s.title = sc.title; s.media = sc.media; s.fid = sc.fid; setTid(null); setSc(s); }, std = !t.tuning || t.tuning.join() === TUNING.join(), chords = u.chords.filter(c => { try { return shapes(c).length; } catch { return false; } });
  return <main className="reader sim" style={{ '--ground': G }}><article className="page"><h1>{sc.title || 'Untitled'}</h1>{sc.artist && <p className="by">{sc.artist}</p>}<p className={'src ' + (sc.source === 'audio' ? 'est' : '')}>{sc.source === 'audio' ? 'Estimated from sound. Trust your ears first.' : t.exact ? 'Exact tab from the file.' : 'Exact notes. Fingering chosen by the app.'}</p>
    <dl className="facts"><div><dt>Key</dt><dd>{pretty(sc.key.root)} {sc.key.type}</dd></div><div><dt>Tempo</dt><dd>{Math.round(sc.bpm)} bpm{sc.map.length > 1 ? ', changes' : ''}</dd></div><div><dt>Beats per bar</dt><dd>{+sc.sig[0].toFixed(2)}</dd></div><div><dt>Tuning</dt><dd>{std ? 'Standard' : t.tuning.slice().reverse().map(m => nameOct(m).replace(/\d/, '')).join(' ')}{t.capo ? `, capo ${t.capo}` : ''}</dd></div><div><dt>Frets used</dt><dd>{u.lo} to {u.hi}</dd></div><div><dt>Notes</dt><dd>{u.n}</dd></div></dl>
    {!std && t.kind === 'guitar' && <p className="warnbox">This part uses another tuning. The frets shown are right only if you tune your guitar to {t.tuning.slice().reverse().map(m => nameOct(m)).join(' ')}.</p>}
    {sc.source === 'audio' && <><Pick label="Listen to" value={own ? 'o' : 'g'} onChange={v => setOwn(v === 'o')} options={[['o', 'Original recording'], ['g', 'Only the notes found']]} /><Slide label="How much detail to show" min={0.1} max={0.9} step={0.1} value={det} show={det < 0.4 ? 'Main notes' : det > 0.6 ? 'Everything' : 'Balanced'} onChange={redo} /></>}
    <h3>Parts</h3><ul className="tracks">{sc.tracks.map(x => <li key={x.id} className={x.id === t.id ? 'on' : ''}><button type="button" disabled={x.kind === 'drums'} onClick={() => setTid(x.id)}><b>{x.name}</b><span>{x.inst}</span>{x.id === t.id && <em>On the guitar</em>}</button>{!view.media && <Btn small on={!mutes[x.id]} icon="vol" aria-label={(mutes[x.id] ? 'Unmute ' : 'Mute ') + x.name} onClick={() => setMutes(m => ({ ...m, [x.id]: !m[x.id] }))} />}</li>)}</ul>{!view.media && sc.tracks.length > 1 && <Btn small on={solo} onClick={() => setSolo(!solo)}>Hear only this part</Btn>}{t.fit?.lost > 0 && <p className="hint">{t.fit.lost} notes could not fit under one hand and are left out on the neck.</p>}
    {chords.length > 0 && <><h3>Chords used</h3><div className="boxes">{chords.slice(0, 12).map(c => <button key={c} type="button" className="boxbtn" onClick={() => { A.wake(); A.strum(shapes(c)[0].frets.flatMap((f, i) => f === null ? [] : [{ s: 6 - i, f }]), { dur: 2 }); }}><ChordBox shape={shapes(c)[0]} title={c} size={104} /></button>)}</div></>}
    {Object.keys(u.tech).length > 0 && <><h3>Techniques used</h3><ul className="tech">{Object.entries(u.tech).sort((a, b) => b[1] - a[1]).map(([k, n]) => <li key={k}><b>{n}</b>{TECH[k]}</li>)}</ul></>}
    <h3>Scales that fit this part</h3><ul className="tech">{u.scales.map(s => <li key={s.ty}><b>{s.fit}%</b>{pretty(sc.key.root)} {SCALES[s.ty].n.toLowerCase()}</li>)}</ul><div className="row save">{children}</div>{step && <p role="status">{step[0]} {Math.round(step[1] * 100)}%</p>}{err && <p className="warnbox" role="alert">{err}</p>}</article>
    <section className="side"><Deck key={t.id + own} score={view} track={t.kind === 'drums' ? null : t} ground={G} extra={<Now sc={sc} t={t} />} /></section></main>;
}
export { Icon };
