// Practice tools. Each one is a left-page panel that drives the shared 3D guitar.
import { useEffect, useRef, useState } from 'react';
import * as A from '../core/audio.js';
import { ear } from '../core/listen.js';
import { stage } from '../three/stage.js';
import { TUNING, name, hz, SCALES, CHORDS, shapes, shapeNotes, scaleNotes, pretty, INTERVALS, parseChord, pc } from '../core/theory.js';
import { Btn, Pick, Select, Slide, Knob, useKey } from './kit.jsx';
import { ChordBox, frameFor } from './stage.jsx';
import { Level } from './deck.jsx';
import { strumSoon } from './boards.jsx';

export const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'].map(r => [r, pretty(r)]);
const flatKey = r => /b/.test(r) || r === 'F';
/** Timers that stop when the panel closes. */
function useLater() { const t = useRef([]); useEffect(() => () => t.current.forEach(clearTimeout), []); return (f, ms) => t.current.push(setTimeout(f, ms)); }

export function Tuner() {
  const [on, setOn] = useState(false), [err, setErr] = useState(null), [hit, setHit] = useState(null), [lock, setLock] = useState(0), [done, setDone] = useState({}), hold = useRef(0), sm = useRef(null);
  useEffect(() => { stage.setCam('headstock'); return () => { ear.stop(); stage.setLabels([]); stage.show([]); }; }, []);
  useEffect(() => ear.sub(h => {
    if (!h || h.midi === null || h.midi > 70) return;
    const s = lock || TUNING.map((m, i) => [Math.abs(h.midi - m), i + 1]).sort((a, b) => a[0] - b[0])[0][1]; let d = h.midi - TUNING[s - 1]; if (Math.abs(d - 12) < 1) d -= 12; const c = d * 100;
    sm.current = sm.current?.s === s && Math.abs(sm.current.c - c) < 60 ? { s, c: sm.current.c * 0.7 + c * 0.3, hz: h.hz } : { s, c, hz: h.hz }; setHit({ ...sm.current });
    if (Math.abs(sm.current.c) < 4) { if (++hold.current === 14) { setDone(x => ({ ...x, [s]: true })); A.blip(true); } } else hold.current = 0;
  }), [lock]);
  const s = lock || hit?.s || 6, c = hit ? Math.max(-60, Math.min(60, hit.c)) : 0, ok = hit && Math.abs(hit.c) < 4;
  useEffect(() => {
    stage.show([{ s, f: 0, label: name(TUNING[s - 1]), color: '#ffc61a' }]); const k = stage.G?.parts.tuners?.find(t => t.userData.string === s); stage.setLabels([{ part: 'tuners', text: `String ${s}: ${name(TUNING[s - 1])}` }]);
    if (k) { stage.labels[0].p.copy(k.position); stage.labels[0].p.y -= 0.23; }
  }, [s]);
  const toggle = async () => { if (on) { ear.stop(); setOn(false); return; } const r = await ear.start(); setOn(r); setErr(r ? null : ear.error); };
  return <div className="tool"><div className="gauge"><svg viewBox="0 0 400 215" aria-hidden="true"><path d="M30 190A170 170 0 0 1 370 190" fill="none" stroke="#000" strokeWidth="46" /><path d="M32 190A168 168 0 0 1 368 190" fill="none" stroke="#fff" strokeWidth="36" /><path d="M183 21A170 170 0 0 1 217 21" fill="none" stroke="#12b76a" strokeWidth="38" />
    {[-50, -25, 25, 50].map(q => { const t = q / 60 * 1.45 - Math.PI / 2; return <text key={q} x={200 + 170 * Math.cos(t)} y={192 + 170 * Math.sin(t)} textAnchor="middle" dominantBaseline="central" fontSize="16" fontWeight="800">{q}</text>; })}
    <g style={{ transform: `rotate(${c / 60 * 1.45}rad)`, transformOrigin: '200px 190px', transition: 'transform .12s' }}><path d="M192 190L200 34L208 190Z" fill={ok ? '#12b76a' : '#ff5a1f'} stroke="#000" strokeWidth="4" /></g><circle cx="200" cy="190" r="16" /></svg>
    <div className="gnote"><b>{name(TUNING[s - 1])}</b><span>String {s}, {hz(TUNING[s - 1]).toFixed(1)} Hz{hit ? `. You: ${hit.hz.toFixed(1)} Hz` : ''}</span></div>
    <p className={'gsay ' + (ok ? 'ok' : '')} role="status">{!on ? 'Turn on the microphone, then pick one string.' : !hit ? 'Listening. Pick one string and let it ring.' : ok ? 'In tune. Next string.' : hit.c < 0 ? 'Too low. Tighten the peg a little.' : 'Too high. Loosen below the note, then come back up.'}</p></div>
    <div className="pegs" role="group" aria-label="Strings">{[6, 5, 4, 3, 2, 1].map(q => <button key={q} type="button" aria-pressed={lock === q} className={`${lock === q ? 'on' : ''} ${done[q] ? 'ok' : ''}`} onClick={() => { setLock(lock === q ? 0 : q); setHit(null); sm.current = null; stage.touch(q, 0); }}><b>{name(TUNING[q - 1])}</b>{q}</button>)}</div>
    <div className="row"><Btn go icon="mic" onClick={toggle}>{on ? 'Stop listening' : 'Start the tuner'}</Btn>{on && <Level />}</div><p className="hint">{lock ? 'Locked to one string. Click it again and the tuner finds the string for you.' : 'Click a letter to hear that string and lock the tuner to it.'}</p>{err && <p className="warnbox" role="alert">{err}</p>}</div>;
}

export function Metronome({ bpm: b0 = 80 }) {
  const [bpm, setBpm] = useState(b0), [n, setN] = useState(4), [sub, setSub] = useState(1), [on, setOn] = useState(false), [beat, setBeat] = useState(-1), [ramp, setRamp] = useState(false), taps = useRef([]), v = useRef({}); v.current = { bpm, n, sub, ramp };
  useEffect(() => {
    if (!on) { setBeat(-1); return; } A.wake(); let next = A.now() + 0.08, k = 0; const q = [];
    const t = setInterval(() => {
      while (next < A.now() + 0.12) { const { bpm, n, sub, ramp } = v.current, main = k % sub === 0, b = Math.floor(k / sub), i = b % n; if (main) { A.click(next, i === 0); q.push([next, i]); if (ramp && b && b % (n * 4) === 0) setBpm(x => Math.min(240, x + 2)); } else A.drum('hat', next, 0.4); next += 60 / bpm / sub; k++; }
      while (q.length && q[0][0] <= A.now()) setBeat(q.shift()[1]);
    }, 20); return () => clearInterval(t);
  }, [on]);
  useKey(['Space'], () => setOn(x => !x));
  const tap = () => { const t = performance.now(), a = taps.current = [...taps.current.filter(x => t - x < 2500), t].slice(-6); if (a.length > 2) setBpm(Math.max(30, Math.min(240, Math.round(60000 * (a.length - 1) / (a.at(-1) - a[0]))))); };
  return <div className="tool"><div className="beats" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} className={beat === i ? 'on' : ''}>{i + 1}</i>)}</div>
    <div className="bigbpm"><Btn aria-label="One slower" onClick={() => setBpm(b => Math.max(30, b - 1))}>−</Btn><b>{bpm}</b><Btn aria-label="One faster" onClick={() => setBpm(b => Math.min(240, b + 1))}>+</Btn></div><Slide label="Beats per minute" min={30} max={240} value={bpm} onChange={setBpm} />
    <div className="row"><Btn go icon={on ? 'pause' : 'play'} onClick={() => setOn(!on)}>{on ? 'Stop' : 'Start'}</Btn><Btn onClick={tap}>Tap the tempo</Btn><Btn on={ramp} onClick={() => setRamp(!ramp)}>Speed up slowly</Btn></div>
    <h3>Beats in a bar</h3><Pick label="Beats in a bar" value={n} onChange={setN} options={[2, 3, 4, 5, 6, 7].map(x => [x, x])} /><h3>Clicks on each beat</h3><Pick label="Clicks on each beat" value={sub} onChange={setSub} options={[[1, '1'], [2, '2'], [3, '3'], [4, '4']]} />{ramp && <p className="hint">Adds 2 beats per minute every 4 bars.</p>}</div>;
}

const LICK = [[3, 7, 0, 'b'], [2, 5, 0.5], [1, 5, 0.75], [1, 8, 1], [1, 5, 1.25], [2, 8, 1.5], [2, 5, 2, undefined, true]], DEMO = { clean: 'C', crunch: 'A5', metal: 'E5', funk: 'E9' };
export function Amp() {
  const [, redraw] = useState(0), later = useLater(), t = A.tone;
  const set = p => { A.applyTone(p); stage.G?.setSwitch(A.tone.pickup); for (const k of ['volume', 'tone1', 'tone2']) stage.G?.setKnob(k, A.tone[k]); redraw(x => x + 1); };
  const demo = p => {
    A.wake(); const t0 = A.now() + 0.05; if (!DEMO[p]) return LICK.forEach(([s, f, d, x, vib]) => { A.pluck({ s, f, when: t0 + d, dur: d === 2 ? 1.6 : 0.48, x, vib }); later(() => stage.strike(s, f, 0.8, { x, vib }), d * 1000 + 50); });
    const c = shapeNotes(shapes(DEMO[p])[0]); [0, 0.4, 0.8, 1.2].forEach((d, i) => { A.strum(c, { when: t0 + d, dur: i === 3 ? 2 : 0.36, up: i % 2 === 1 && p !== 'metal', x: p === 'metal' && i < 2 ? 'm' : undefined }); later(() => c.forEach(n => stage.strike(n.s, n.f, 0.7)), d * 1000 + 50); });
  };
  useEffect(() => { stage.show([]); stage.setCam('pickups'); set({}); }, []);
  useEffect(() => { stage.glow([...A.SWITCH[t.pickup].use.map(x => x + 'Pickup'), 'switch'], A.SWITCH[t.pickup].use.map(x => ({ part: x + 'Pickup', text: 'On' }))); return () => stage.glow([]); }, [t.pickup]);
  return <div className="tool"><div className="ampbox"><div className="amphead"><b>ME20</b><Btn small on={t.boost} onClick={() => set({ boost: !t.boost, preset: '' })}>Boost</Btn></div><div className="knobs">{[['gain', 'Gain'], ['master', 'Master'], ['bass', 'Bass'], ['mid', 'Mid'], ['treble', 'Treble']].map(([k, n]) => <Knob key={k} label={n} value={t[k]} onChange={v => set({ [k]: v, preset: '' })} />)}</div></div>
    <div className="chips">{Object.entries(A.PRESETS).map(([k, p]) => <button key={k} type="button" className={'chip ' + (t.preset === k ? 'on' : '')} onClick={() => { A.setPreset(k); set({}); demo(k); }}><b>{p.n}</b></button>)}</div><div className="row"><Btn go icon="play" onClick={() => demo(t.preset || 'clean')}>Hear this sound</Btn></div>
    <h3>On the guitar</h3><Pick label="Pickup switch" value={t.pickup} onChange={v => { set({ pickup: v }); demo(t.preset || 'clean'); }} options={[1, 2, 3, 4, 5].map(i => [i, A.SWITCH[i].n])} /><p className="hint">{A.SWITCH[t.pickup].d}</p>
    <div className="knobs small">{[['volume', 'Volume'], ['tone1', 'Tone 1'], ['tone2', 'Tone 2'], ['reverb', 'Reverb'], ['delay', 'Echo']].map(([k, n]) => <Knob key={k} label={n} value={t[k]} onChange={v => set({ [k]: v })} />)}</div><p className="hint">On most guitars wired like yours, Tone 1 works the neck pickup and Tone 2 the middle one. Reverb and echo are only in this app, not on your amp.</p></div>;
}

const Roots = ({ root, set }) => <div className="chips roots" role="group" aria-label="Root note">{ROOTS.map(([r, t]) => <button key={r} type="button" aria-pressed={r === root} className={'chip ' + (r === root ? 'on' : '')} onClick={() => set(r)}><b>{t}</b></button>)}</div>;
export function ChordLab({ start = 'Em' }) {
  const p0 = parseChord(start), later = useLater(), [root, setRoot] = useState(p0.rootName), [q, setQ] = useState(p0.q), [i, setI] = useState(0), list = shapes(root + q), k = Math.min(i, list.length - 1), sh = list[k], c = parseChord(root + q);
  useEffect(() => { const ns = shapeNotes(sh); stage.show(ns); stage.setCam(frameFor(ns)); }, [root, q, k]);
  const hear = up => { A.wake(); const ns = shapeNotes(sh); A.strum(ns, { up, dur: 2.8 }); ns.forEach((n, j) => later(() => stage.strike(n.s, n.f, 0.8, { up }), (up ? ns.length - j : j) * 14)); };
  return <div className="tool"><Roots root={root} set={r => { setRoot(r); setI(0); }} /><Select label="Type" value={q} onChange={v => { setQ(v); setI(0); }} options={Object.entries(CHORDS).map(([k, v]) => [k, v.n])} /><h2 className="bigname">{pretty(root + q)}</h2><p className="hint">Notes: {c.pcs.map(x => pretty(name(x, flatKey(root)))).join(', ')}</p>
    <div className="boxes">{list.map((s, j) => <button key={j} type="button" aria-pressed={j === k} className={'boxbtn ' + (j === k ? 'on' : '')} onClick={() => setI(j)}><ChordBox shape={s} size={130} /><span>{s.label}</span></button>)}</div><div className="row"><Btn go icon="play" onClick={() => hear()}>Strum down</Btn><Btn onClick={() => hear(true)}>Strum up</Btn></div></div>;
}

// First fret of each hand position, counted from the root on string 6.
const BOX = { minor: [[0, 3], [2, 5], [4, 8], [7, 10], [9, 12]], major: [[-1, 2], [1, 5], [4, 7], [6, 9], [9, 12]] };
export function ScaleLab({ start = { root: 'A', type: 'minorPentatonic' } }) {
  const later = useLater(), [root, setRoot] = useState(start.root), [type, setType] = useState(start.type), [pos, setPos] = useState('all'), [lab, setLab] = useState('note'), S = SCALES[type];
  const lo = (pc(root) - 4 + 12) % 12 || 12, isMaj = S.i.includes(4) && type !== 'chromatic'; let a = 0, b = 22; if (pos !== 'all') { [a, b] = BOX[isMaj ? 'major' : 'minor'][pos].map(x => x + lo); if (S.i.length > 6) b++; if (a >= 12) { a -= 12; b -= 12; } if (a < 0) { a += 12; b += 12; } }
  const list = scaleNotes(root, type, a, b);
  useEffect(() => { stage.show(list.map(n => ({ s: n.s, f: n.f, label: lab === 'deg' ? n.deg.replace('b', '♭') : pretty(name(TUNING[n.s - 1] + n.f, flatKey(root))), color: n.root ? '#000000' : '#ffffff' }))); stage.setCam(pos === 'all' ? 'neck' : [Math.max(1, a - 1), Math.min(22, Math.max(b + 1, 5))]); }, [root, type, pos, lab]);
  const run = () => { A.wake(); const seen = new Set(), seq = (pos === 'all' ? scaleNotes(root, type, Math.max(0, lo - (isMaj ? 1 : 0)), lo + 3) : list).slice().sort((x, y) => y.s - x.s || x.f - y.f).filter(n => { const m = TUNING[n.s - 1] + n.f; return !seen.has(m) && seen.add(m); }); seq.forEach((n, k) => { A.pluck({ s: n.s, f: n.f, when: A.now() + 0.05 + k * 0.22, dur: 0.3 }); later(() => stage.strike(n.s, n.f, 0.8), 50 + k * 220); }); };
  return <div className="tool"><Roots root={root} set={setRoot} /><Select label="Scale" value={type} onChange={setType} options={Object.entries(SCALES).map(([k, v]) => [k, v.n])} /><h2 className="bigname">{pretty(root)} {S.n.toLowerCase()}</h2><p className="hint">Feel: {S.feel}. Black dots are the home note.</p>
    <Pick label="Position" value={pos} onChange={setPos} options={[['all', 'Whole neck'], ...[0, 1, 2, 3, 4].map(k => [k, 'Box ' + (k + 1)])]} /><Pick label="Labels" value={lab} onChange={setLab} options={[['note', 'Note names'], ['deg', 'Scale steps']]} /><div className="row"><Btn go icon="play" onClick={run}>Play it</Btn></div></div>;
}

const SETS = { interval: [4, 5, 7, 12], chord: ['', 'm', '7'], scale: ['major', 'minor', 'minorPentatonic'], updown: ['up', 'down', 'same'] }, UD = { up: 'Higher', down: 'Lower', same: 'Same' };
const label = (mode, v) => mode === 'interval' ? INTERVALS[v] : mode === 'chord' ? CHORDS[v].n : mode === 'scale' ? SCALES[v].n : UD[v];
/** Ear questions. fixed = a lesson round with n questions. */
export function EarGym({ mode: m0, set: s0, n = 8, onDone, fixed }) {
  const [mode, setMode] = useState(m0 || 'interval'), set = fixed && s0 && mode !== 'updown' ? s0 : SETS[mode], [q, setQ] = useState(null), [ans, setAns] = useState(null), [score, setScore] = useState([0, 0]), end = fixed && score[1] >= n;
  const reset = () => { setQ(null); setAns(null); setScore([0, 0]); }; useEffect(reset, [mode]);
  const sound = q => {
    A.wake(); const t = A.now() + 0.05, P = (m, w, d) => { const s = TUNING.findIndex(x => x <= m) + 1 || 6; A.pluck({ s, f: m - TUNING[s - 1], when: w, dur: d }); };
    if (mode === 'interval' || mode === 'updown') { P(q.r, t, 0.55); P(q.r + (mode === 'interval' ? q.v : q.j), t + 0.6, 1.2); } else if (mode === 'chord') strumSoon(name(q.r) + q.v, 2.2); else [...SCALES[q.v].i, 12].forEach((i, k) => P(q.r + i, t + k * 0.26, 0.4));
  };
  const ask = () => { const v = set[Math.floor(Math.random() * set.length)], j = v === 'same' ? 0 : (1 + Math.floor(Math.random() * 7)) * (v === 'up' ? 1 : -1), nq = { v, j, r: 47 + Math.floor(Math.random() * 14) }; setQ(nq); setAns(null); sound(nq); };
  const reply = v => { if (ans !== null) return; const ok = v === q.v, s = [score[0] + ok, score[1] + 1]; A.blip(ok); setAns(v); setScore(s); if (fixed && s[1] >= n && s[0] / n >= 0.6) onDone?.(); };
  return <div className="tool">{!fixed && <Pick label="Train" value={mode} onChange={setMode} options={[['updown', 'High or low'], ['interval', 'Intervals'], ['chord', 'Chords'], ['scale', 'Scales']]} />}
    <div className="earcard"><b>{score[0]} right of {fixed ? n : score[1]}</b>{end ? <p role="status">{score[0] / n >= 0.8 ? 'Sharp ears. You have this.' : score[0] / n >= 0.6 ? 'Good. Do it again tomorrow.' : 'Listen a few more times and try again. Ears grow with short daily practice.'}</p> : q ? <Btn icon="vol" onClick={() => sound(q)}>Hear it again</Btn> : <Btn go icon="play" onClick={ask}>Play the first one</Btn>}</div>
    <div className="answers">{set.map(v => <button key={v} type="button" disabled={!q} className={ans === null ? '' : v === q.v ? 'right' : v === ans ? 'wrong' : ''} onClick={() => reply(v)}>{label(mode, v)}</button>)}</div>{ans !== null && !end && <Btn go icon="next" onClick={ask}>Next sound</Btn>}{end && <Btn onClick={reset}>Start again</Btn>}</div>;
}
export const TOOLS = { tuner: ['Tuner', Tuner], metronome: ['Metronome', Metronome], amp: ['Amp and tone', Amp], chords: ['Chords', ChordLab], scales: ['Scales', ScaleLab], ear: ['Ear training', EarGym] };
