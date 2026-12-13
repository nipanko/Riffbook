// Lesson activities. Left-page panels; the ones that play a score also hand a Deck to the right side (see deckFor).
import { useEffect, useMemo, useRef, useState } from 'react';
import * as A from '../core/audio.js';
import { ear, chordFit } from '../core/listen.js';
import { player } from '../core/player.js';
import { stage } from '../three/stage.js';
import { chordNotes, shapes, parseChord, pc, midiAt, mod12, name, pretty } from '../core/theory.js';
import { riffScore, finish } from '../core/score.js';
import { backing, jamScore } from '../core/jam.js';
import { Btn, Slide, useKey, saved, save } from './kit.jsx';
import { ChordBox, frameFor } from './stage.jsx';
import { Level } from './deck.jsx';
import { rhythmHits } from './boards.jsx';
import { TOOLS, EarGym } from './tools.jsx';

/** Scores for the activities that play through the deck. */
export function deckFor(d) {
  if (d.k === 'play') { const s = riffScore(d.riff, { bpm: d.bpm, sig: d.sig, title: 'Riff' }); if (d.back) { const b = backing(d.back.style, d.back.chords, { beats: s.length }); if (!s.chords.length) s.chords = b.chords; s.tracks.push(...b.tracks); finish(s); } return { score: s, track: s.tracks[0] }; }
  if (d.k === 'strum') { const ns = strumNotes(d), s = finish({ title: 'Strum', bpm: d.bpm, sig: [4, 4], length: 8, chords: [{ t: 0, name: d.chord }], sections: [], tracks: [{ id: 'gtr', name: 'Guitar', kind: 'guitar', notes: [...ns, ...ns.map(n => ({ ...n, t: n.t + 4 }))] }, ...backing('rock', d.chord + ':8', { bass: false, comp: false }).tracks] }); return { score: s, track: s.tracks[0], loop: true, listen: false }; }
  if (d.k === 'jam') return { score: jamScore({ style: d.style, chords: d.chords, bpm: d.bpm, scale: d.scale }), track: null, scale: d.scale, loop: true, listen: false };
  return null;
}
function strumNotes({ chord, pattern }) {
  const all = chordNotes(chord), step = 4 / pattern.length, out = []; let last = [];
  [...pattern].forEach((c, i) => { if (c === '-') { last.forEach(n => n.d += step); return; } const up = c === 'U', src = up ? all.filter(n => n.s <= 4) : all; last = src.map(n => ({ ...n, t: i * step, d: step, up, strum: true, x: c === 'X' ? 'x' : undefined, v: up ? 0.62 : 0.8 })); out.push(...last); });
  return out;
}

export function Activity({ d, onProof }) {
  const K = { play: PlayInfo, jam: JamInfo, strum: StrumInfo, chord: ChordCheck, changes: Changes, quiz: Quiz, find: Find, tap: Tap, ear: p => <EarGym fixed mode={p.d.mode} set={p.d.set} n={p.d.n || 6} onDone={p.onProof} />, tool: ToolBox, check: Check }[d.k];
  useEffect(() => { if (d.tone || ['play', 'jam', 'strum', 'chord', 'changes'].includes(d.k)) { A.setPreset(d.tone || 'clean'); if (d.switch) A.applyTone({ pickup: d.switch }); stage.G?.setSwitch(A.tone.pickup); } }, [d]);
  return <div className="act"><K d={d} onProof={onProof} /></div>;
}
const PlayInfo = () => <><p><b>Play</b> shows you how it goes. Then choose <b>Wait for me</b>: the app listens and stops on each note until you get it. When it feels easy, choose <b>Play along</b> for a score.</p><p className="hint">Wear headphones for Play along, so the microphone hears only you and not the backing band.</p></>;
const JamInfo = ({ d, onProof }) => <><p>Press <b>Play</b> and improvise with the dots on the neck. Black dots are home. Start and end on them.</p><Btn onClick={onProof}>I jammed for a full minute</Btn></>;
function StrumInfo({ d, onProof }) {
  const [slot, setSlot] = useState(-1), n = d.pattern.length; useEffect(() => { const t = setInterval(() => setSlot(player.on ? Math.floor((player.beat() % 4) / 4 * n + 0.02) : -1), 30); return () => clearInterval(t); }, [n]);
  return <><div className={'strum ' + (n > 8 ? 'tight' : '')} role="img" aria-label={'Strum pattern ' + d.pattern}>{[...d.pattern].map((c, i) => <div key={i} className={`${slot === i ? 'now' : ''} ${c === '-' ? 'miss' : ''}`}><span>{c === 'D' ? '↓' : c === 'U' ? '↑' : c === 'X' ? '×' : '·'}</span><i>{n === 8 ? (i % 2 ? '&' : i / 2 + 1) : i % 4 === 0 ? i / 4 + 1 : ''}</i></div>)}</div><p>Your arm never stops. On a dot it still swings, it just misses the strings.</p><Btn onClick={onProof}>I kept it going for 8 rounds</Btn></>;
}

function ChordCheck({ d, onProof }) {
  const sh = shapes(d.chord)[0], ns = chordNotes(d.chord), want = parseChord(d.chord).pcs, [fit, setFit] = useState(0), [on, setOn] = useState(false), [ok, setOk] = useState(false), [err, setErr] = useState(null), hold = useRef(0), [ch, setCh] = useState(null);
  useEffect(() => () => ear.stop(), []);
  useEffect(() => ear.sub(h => { if (!h || h.level < 0.006) return; const c = h.chroma(), f = chordFit(c, want); setCh(c); setFit(x => x * 0.6 + f * 0.4); if (f > 0.6) { if (++hold.current === 5) { setOk(true); A.blip(true); onProof?.(); } } else hold.current = 0; }), [d.chord]);
  const hear = () => { A.wake(); A.strum(ns, { dur: 3 }); ns.forEach((n, i) => setTimeout(() => stage.strike(n.s, n.f, 0.8), i * 14)); };
  const one = () => { A.wake(); ns.forEach((n, i) => { A.pluck({ s: n.s, f: n.f, when: A.now() + i * 0.35, dur: 2 }); setTimeout(() => stage.strike(n.s, n.f, 0.8), i * 350); }); };
  return <><div className="chordrow"><ChordBox shape={sh} title={d.chord} size={170} /><div><div className="row"><Btn go icon="play" onClick={hear}>Strum it</Btn><Btn onClick={one}>One by one</Btn></div><Btn icon="mic" on={on} onClick={async () => { if (on) { ear.stop(); setOn(false); return; } const r = await ear.start(); setOn(r); setErr(r ? null : ear.error); }}>{on ? 'Listening' : 'Check mine'}</Btn>
    {on && <><div className="meter"><i style={{ width: Math.min(100, fit / 0.7 * 100) + '%' }} /></div><div className="pcs">{want.map(p => <span key={p} className={ch && ch[p] > 0.15 ? 'on' : ''}>{pretty(name(p, /b/.test(d.chord)))}</span>)}</div></>}<p role="status">{ok ? 'That is the chord. Every note is there.' : on ? 'Strum and let it ring. Grey notes are not sounding yet. Keep the amp gain low: distortion blurs a chord.' : ''}</p>{err && <p className="warnbox" role="alert">{err}</p>}</div></div></>;
}

/** One-minute chord changes. */
function Changes({ d, onProof }) {
  const [bpm, setBpm] = useState(d.bpm), [left, setLeft] = useState(null), [i, setI] = useState(0), [n, setN] = useState(0), key = 'chg:' + d.chords.join('-'), [best, setBest] = useState(saved().best[key] || 0), beats = d.beats || 4, v = useRef({}); v.current = { n, best };
  useEffect(() => { stage.glow([]); const c = chordNotes(d.chords[i]); stage.show(c); stage.setCam(frameFor(c)); }, [i]);
  useEffect(() => {
    if (left === null) return; A.wake(); const t0 = A.now() + 0.1, spb = 60 / bpm; let k = 0; const q = [], t = setInterval(() => {
      const now = A.now(); while (t0 + k * spb < now + 0.12) { const b = k, w = t0 + k * spb; if (k * spb < 60) { A.click(w, b % beats === 0); if (b % beats === 0) { const c = Math.floor(b / beats) % d.chords.length; A.strum(chordNotes(d.chords[c]), { when: w, dur: spb * 1.5, v: 0.3 }); q.push([w, c]); } } k++; }
      while (q.length && q[0][0] <= now) setI(q.shift()[1]); const L = Math.max(0, Math.ceil(60 - (now - t0))); setLeft(L); if (L === 0) { clearInterval(t); setLeft(null); const { n, best } = v.current; if (n > best) { setBest(n); save(s => ({ best: { ...s.best, [key]: n } })); } if (n >= 10) onProof?.(); }
    }, 40); return () => clearInterval(t);
  }, [left === null, bpm]);
  const clean = () => left !== null && setN(x => x + 1); useKey(['Space', 'Enter'], clean, [left]);
  return <><div className="boxes two">{d.chords.map((c, k) => <div key={c + k} className={'boxbtn ' + (k === i ? 'on' : '')}><ChordBox shape={shapes(c)[0]} title={c} size={d.chords.length > 2 ? 120 : 150} /></div>)}</div>
    {left === null ? <><p>You get one minute. The chord switches every {beats} beats. Press <b>space</b> each time a change sounds clean.</p><Slide label="Speed" min={30} max={160} value={bpm} onChange={setBpm} show={bpm + ' bpm'} /><div className="row"><Btn go icon="play" onClick={() => { setN(0); setLeft(60); }}>Start the minute</Btn><span className="hint">{best ? `Best: ${best} clean changes` : 'Aim for 10 clean changes first.'}</span></div></> : <div className="count"><b>{left}</b><span>seconds</span><b>{n}</b><span>clean</span><Btn go className="stay" onClick={clean}>Clean change</Btn><Btn onClick={() => setLeft(null)}>Stop</Btn></div>}</>;
}

function Quiz({ d, onProof }) {
  const [a, setA] = useState(null); return <div className="quiz"><p className="q">{d.q}</p><div className="answers">{d.a.map((t, i) => <button key={i} type="button" className={a === null ? '' : i === d.c ? 'right' : i === a ? 'wrong' : ''} onClick={() => { if (a !== null && a === d.c) return; setA(i); A.wake(); A.blip(i === d.c); if (i === d.c) onProof?.(); }}>{t}</button>)}</div>{a !== null && <p role="status"><b>{a === d.c ? 'Right.' : 'Not that one.'}</b> {d.why}</p>}</div>;
}

function Find({ d, onProof }) {
  const max = d.max || 12, all = useMemo(() => d.strings.flatMap(s => Array.from({ length: max + 1 }, (_, f) => ({ s, f })).filter(n => mod12(midiAt(n.s, n.f)) === pc(d.note))), [d]), [got, setGot] = useState([]), [miss, setMiss] = useState(null), end = got.length === all.length;
  useEffect(() => { stage.setCam(max > 5 ? [0, max] : 'nut'); stage.glow([]); }, []);
  useEffect(() => { stage.show([...got.map(n => ({ ...n, color: '#12b76a', label: pretty(d.note) })), ...(miss ? [{ ...miss, color: '#ffffff', label: pretty(name(midiAt(miss.s, miss.f))) }] : [])]); }, [got, miss]);
  useEffect(() => { stage.onFret = e => { if (e.body || end) return; const hit = all.some(n => n.s === e.s && n.f === e.f), had = got.some(n => n.s === e.s && n.f === e.f); if (had) return; A.blip(hit); if (hit) { setMiss(null); const g = [...got, { s: e.s, f: e.f }]; setGot(g); if (g.length === all.length) onProof?.(); } else setMiss({ s: e.s, f: e.f }); }; return () => { stage.onFret = null; }; }, [got, end]);
  return <div className="quiz"><p className="q">{d.q}</p><p role="status">{end ? 'All found. Say the fret numbers out loud once from memory.' : miss ? `That is ${pretty(name(midiAt(miss.s, miss.f)))}. ${d.strings.includes(miss.s) ? 'Keep looking.' : 'Look on string ' + d.strings.join(' and ') + '.'}` : 'Click the frets on the 3D neck.'}</p><div className="found">{all.map((_, i) => <i key={i} className={i < got.length ? 'on' : ''} />)}</div>{!end && <Btn small onClick={() => { const n = all.find(a => !got.some(g => g.s === a.s && g.f === a.f)); setGot([...got, n]); stage.touch(n.s, n.f); if (got.length + 1 === all.length) onProof?.(); }}>Show me one</Btn>}</div>;
}

/** Tap a rhythm: space bar, click, or any loud note into the mic is not needed here. */
function Tap({ d, onProof }) {
  const sig = d.sig || [4, 4], r = useMemo(() => rhythmHits(d.pattern, sig), [d]), [run, setRun] = useState(false), [marks, setMarks] = useState({}), [res, setRes] = useState(null), T = useRef(null), cv = useRef(null), taps = useRef([]), spb = 60 / d.bpm, RB = 2;
  const start = demo => { A.wake(); setRes(null); setMarks({}); taps.current = []; const t0 = A.now() + 0.15 + sig[0] * spb; for (let i = 0; i < sig[0]; i++) A.click(t0 - (sig[0] - i) * spb, i === 0); for (let k = 0; k < RB; k++) { for (let i = 0; i < r.length; i++) A.click(t0 + (k * r.length + i) * spb, i % sig[0] === 0); if (demo || k === 0) r.notes.forEach(n => A.drum('clap', t0 + (k * r.length + n.t) * spb, demo ? 0.9 : 0.5)); } T.current = { t0, demo }; setRun(true); };
  useEffect(() => {
    if (!run) return; const t = setInterval(() => { const q = (A.now() - T.current.t0) / spb; if (cv.current) cv.current.style.left = Math.max(0, Math.min(100, ((q % r.length) + (q < 0 ? r.length : 0)) / r.length * 100 * (q < 0 ? 0 : 1))) + '%'; if (q > r.length * RB + 0.3) { clearInterval(t); setRun(false); if (!T.current.demo) { const m = {}; let err = 0, n = 0; r.notes.forEach((x, i) => { const at = r.length + x.t, best = taps.current.map(y => y - at).sort((a, b) => Math.abs(a) - Math.abs(b))[0]; if (best !== undefined && Math.abs(best * spb) < 0.13) { m[i] = 'hit'; err += best * spb; n++; } else m[i] = 'miss'; }); const extra = taps.current.filter(y => y > r.length - 0.3).length - n, pcnt = Math.max(0, Math.round((n - Math.max(0, extra) * 0.5) / r.notes.length * 100)); setMarks(m); setRes({ pc: pcnt, off: n ? err / n * 1000 : 0 }); A.blip(pcnt >= 75); if (pcnt >= 75) onProof?.(); } } }, 25); return () => clearInterval(t);
  }, [run]);
  const hit = () => { if (!run || T.current.demo) return; taps.current.push((A.now() - 0.03 - T.current.t0) / spb); A.drum('rim', A.now(), 1); }; useKey(['Space'], (k, e) => { if (!e.repeat) run ? hit() : start(false); }, [run]);
  return <div className="tap"><div className="lane"><i ref={cv} className="cur" />{Array.from({ length: Math.round(r.length) }, (_, i) => <span key={'b' + i} style={{ left: i / r.length * 100 + '%' }}>{i % sig[0] + 1}</span>)}{r.notes.map((n, i) => <b key={i} className={marks[i] || ''} style={{ left: n.t / r.length * 100 + '%', width: Math.max(4, n.d / r.length * 100 - 1.2) + '%' }} />)}</div>
    <p>Four clicks, then you hear the rhythm once, then <b>you tap it on the space bar</b>.</p><div className="row"><Btn go icon="play" className="stay" onPointerDown={() => run && hit()} onClick={() => !run && start(false)}>{run ? 'Tap here' : 'Start'}</Btn><Btn onClick={() => !run && start(true)}>Just listen</Btn></div>{res && <p role="status"><b>{res.pc}%</b> {res.pc >= 90 ? 'Tight timing.' : res.pc >= 75 ? 'Good.' : 'Try again and count out loud.'} {Math.abs(res.off) > 25 ? (res.off > 0 ? 'You tap a little late.' : 'You tap a little early.') : res.pc >= 75 ? 'Right on the beat.' : ''}</p>}</div>;
}

function ToolBox({ d, onProof }) {
  if (d.tool === 'make' || d.tool === 'simulator') return <><p>{d.tool === 'make' ? 'Make opens on its own page. Your place in this lesson is saved.' : 'The simulator opens on its own page. Your place in this lesson is saved.'}</p><Btn go icon="next" onClick={() => { onProof?.(); location.hash = '/' + d.tool; }}>Open {d.tool === 'make' ? 'Make' : 'the simulator'}</Btn></>;
  const T = TOOLS[d.tool][1]; return <T />;
}
function Check({ d, onProof }) {
  const [on, setOn] = useState([]), all = on.length === d.items.length; useEffect(() => { if (all) onProof?.(); }, [all]);
  return <div className="checks">{d.items.map((t, i) => <label key={i}><input type="checkbox" checked={on.includes(i)} onChange={() => setOn(o => o.includes(i) ? o.filter(x => x !== i) : [...o, i])} /><span>{t}</span></label>)}{all && <p role="status">All true. Move on.</p>}</div>;
}
export { Level };
