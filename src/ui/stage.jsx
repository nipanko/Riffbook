import { useRef, useEffect, useState } from 'react';
import { stage } from '../three/stage.js'; import { chordNotes, scaleNotes, name, midiAt, pretty, shapeNotes } from '../core/theory.js'; import { Btn, useSaved, save } from './kit.jsx';
export const PART = { headstock: 'Headstock', tuners: 'Tuners', nut: 'Nut', neck: 'Neck', fretboard: 'Fretboard', frets: 'Frets', dots: 'Position dots', strings: 'Strings', body: 'Body', pickguard: 'Pickguard', neckPickup: 'Neck pickup', middlePickup: 'Middle pickup', bridgePickup: 'Bridge humbucker', bridge: 'Tremolo bridge', arm: 'Tremolo arm', volume: 'Volume', tone1: 'Tone, neck pickup', tone2: 'Tone, middle pickup', switch: '5-way switch', jack: 'Output jack', strap: 'Strap button', neckPlate: 'Neck plate', tremCover: 'Tremolo spring cover' };
/** Turn a lesson "look" into coins on the neck. */
export function coins(look, names) {
  if (!look) return []; const out = [];
  if (look.scale) { const { root, type, from = 0, to = 22, strings } = look.scale; for (const n of scaleNotes(root, type, from, to, strings)) out.push({ s: n.s, f: n.f, label: names === 'deg' ? n.deg.replace('b', '♭') : pretty(name(midiAt(n.s, n.f), /b/.test(root) || root === 'F')), color: n.root ? '#000000' : '#ffffff' }); }
  if (look.shape) out.push(...shapeNotes(look.shape)); else if (look.chord) out.push(...chordNotes(look.chord));
  for (const n of look.notes || []) out.push({ ...n }); if (names === 'note') for (const n of out) if (n.label === undefined) n.label = pretty(name(midiAt(n.s, n.f))); return out;
}
/** Frets to frame for a set of coins. */
export function frameFor(list) { const f = list.map(n => n.f), hi = Math.max(0, ...f), lo = Math.min(22, ...f.filter(Boolean)); if (!f.length) return 'neck'; if (hi <= 4) return 'nut'; return f.includes(0) ? [0, Math.max(5, hi + 1)] : [Math.max(1, lo - 1), Math.min(22, Math.max(hi + 1, lo + 4))]; }
const VIEWS = [['auto', 'Close'], ['neck', 'Neck'], ['full', 'Whole'], ['player', 'Your eyes'], ['back', 'Back']];
export function StageView({ cam, look, names, ground, children, free, onPart }) {
  const el = useRef(null), [view, setView] = useState('auto'), { hand } = useSaved(), key = JSON.stringify([cam, look, names]);
  useEffect(() => stage.mount(el.current), []);
  useEffect(() => { stage.opts.hand = hand; }, [hand]);
  useEffect(() => { stage.partNames = PART; stage.onPart = onPart || null; return () => { stage.onPart = null; }; }, [onPart]);
  useEffect(() => { if (free) return; const c = coins(look, names); stage.show(c); stage.glow(look?.glow || [], look?.labels || (look?.glow || []).map(p => ({ part: p, text: PART[p] }))); setView('auto'); stage.setCam(cam || (c.length ? frameFor(c) : 'full')); }, [key, free]);
  const pickView = v => { setView(v); stage.user = { yaw: 0, pitch: 0, zoom: 1 }; stage.setCam(v === 'auto' ? (stage.autoCam || cam || (look ? frameFor(coins(look)) : 'nut')) : v); stage.locked = v !== 'auto'; };
  useEffect(() => () => { stage.locked = false; }, []);
  return <div className="stage" ref={el} style={{ background: ground }} role="group" aria-label="3D guitar. Click strings to play them.">
    <div className="stage-views">{VIEWS.map(([v, t]) => <button key={v} type="button" className={view === v ? 'on' : ''} onClick={() => pickView(v)}>{t}</button>)}<button type="button" className={hand ? 'on' : ''} aria-pressed={hand} onClick={() => save({ hand: !hand })}>Hand</button></div>{children}</div>;
}
/** Chord box as printed in songbooks. */
export function ChordBox({ shape, title, size = 150 }) {
  const fr = shape.frets.filter(f => f), lo = Math.min(...fr), base = Math.max(...fr) <= 4 ? 1 : lo, X = i => 24 + i * 22, Y = f => 34 + (f - base + 1) * 26, C = ['', '#3d7bff', '#12b76a', '#ff6f91', '#ffc61a'], bar = {}; shape.fingers.forEach((g, i) => { if (g && shape.frets[i]) (bar[g] ||= []).push(i); });
  return <figure className="cbox" style={{ width: size }}><svg viewBox="0 0 158 152" role="img" aria-label={`${title}: ${shape.frets.map(f => f ?? 'x').join(' ')}`}>
    {base === 1 ? <rect x="21" y="30" width="116" height="7" /> : <text x="2" y={Y(base) - 8} fontSize="15" fontWeight="800">{base}</text>}
    {[0, 1, 2, 3, 4].map(i => <line key={i} x1="24" x2="134" y1={34 + i * 26} y2={34 + i * 26} stroke="#000" strokeWidth="2.5" />)}{[0, 1, 2, 3, 4, 5].map(i => <line key={i} x1={X(i)} x2={X(i)} y1="34" y2="138" stroke="#000" strokeWidth={4 - i * 0.45} />)}
    {shape.frets.map((f, i) => f === null ? <text key={i} x={X(i)} y="24" textAnchor="middle" fontSize="17" fontWeight="800">×</text> : f === 0 ? <circle key={i} cx={X(i)} cy="19" r="6" fill="none" stroke="#000" strokeWidth="2.5" /> : null)}
    {Object.entries(bar).filter(([, a]) => a.length > 1).map(([g, a]) => <rect key={'b' + g} x={X(a[0]) - 9.500} y={Y(shape.frets[a[0]]) - 22.5} width={X(a.at(-1)) - X(a[0]) + 19} height="19" rx="9.500" fill={C[g]} stroke="#000" strokeWidth="2.5" />)}
    {shape.frets.map((f, i) => f ? <g key={'d' + i}>{bar[shape.fingers[i]]?.length > 1 ? null : <circle cx={X(i)} cy={Y(f) - 13} r="9.500" fill={C[shape.fingers[i]]} stroke="#000" strokeWidth="2.5" />}<text x={X(i)} y={Y(f) - 8} textAnchor="middle" fontSize="14" fontWeight="800">{shape.fingers[i]}</text></g> : null)}</svg>{title && <figcaption>{pretty(title)}</figcaption>}</figure>;
}
export { Btn };
