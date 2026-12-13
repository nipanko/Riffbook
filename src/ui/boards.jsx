// 2D boards for the music book.
import { useEffect, useRef, useState } from 'react';
import * as A from '../core/audio.js';
import { name, nameOct, pc, pretty, CHORDS, INTERVALS, diatonic, mod12, parseChord } from '../core/theory.js';
import { parseRiff, finish } from '../core/score.js';
import { player } from '../core/player.js';
import { Btn, Slide } from './kit.jsx';

const blackKey = m => [1, 3, 6, 8, 10].includes(mod12(m));
const ring = (m, d = 1.2) => { A.wake(); A.tonePlay('keys', m, A.now(), d, 0.9); };

export function Piano({ notes = [], labels = true, root, onKey }) {
  const [hot, setHot] = useState(null);
  const lo = Math.floor(Math.min(60, ...notes) / 12) * 12, hi = Math.max(lo + 23, Math.ceil((Math.max(60, ...notes) + 1) / 12) * 12 - 1);
  const all = Array.from({ length: hi - lo + 2 }, (_, i) => lo + i), white = all.filter(m => !blackKey(m)), w = 100 / white.length;
  const press = m => { ring(m); setHot(m); setTimeout(() => setHot(null), 250); onKey?.(m); };
  const cls = m => `${notes.includes(m) ? 'lit' : ''} ${hot === m ? 'hot' : ''} ${root !== undefined && mod12(m) === mod12(root) && notes.includes(m) ? 'root' : ''}`;
  const key = (m, c, left, width, text) => <button key={m} type="button" className={c + ' ' + cls(m)} style={{ left: left + '%', width: width + '%' }} onPointerDown={() => press(m)} onKeyDown={e => e.key === 'Enter' && press(m)} aria-label={nameOct(m)}>{text && <span>{text}</span>}</button>;
  return <div className="piano" role="group" aria-label="Piano">
    {white.map((m, i) => key(m, 'wk', i * w, w, (labels || notes.includes(m)) && name(m) + (m % 12 === 0 ? m / 12 - 1 : '')))}
    {all.filter(blackKey).map(m => key(m, 'bk', white.filter(x => x < m).length * w - w * 0.3, w * 0.6, notes.includes(m) && pretty(name(m))))}
  </div>;
}

const STEP = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
export function Staff({ notes, clef = 'treble' }) {
  const [on, setOn] = useState(-1), timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const base = clef === 'bass' ? 2 * 7 + 4 : 4 * 7 + 2; // bottom line: G2 or E4
  const ps = notes.map(n => { const m = /^([A-G])([#b]?)(\d)$/.exec(n); return { n, acc: m[2], st: +m[3] * 7 + STEP[m[1]] - base, midi: (+m[3] + 1) * 12 + pc(m[1] + m[2]) }; });
  const y = st => 170 - st * 12, W = Math.max(560, 150 + ps.length * 78);
  const play = () => { A.wake(); ps.forEach((p, i) => { A.tonePlay('keys', p.midi, A.now() + i * 0.45, 0.6, 0.9); timers.current.push(setTimeout(() => setOn(i), i * 450)); }); timers.current.push(setTimeout(() => setOn(-1), ps.length * 450)); };
  return <div className="board"><div className="paper"><svg viewBox={`0 0 ${W} 270`} role="img" aria-label={'Notes on the staff: ' + notes.join(' ')}>
    {[0, 2, 4, 6, 8].map(s => <line key={s} x1="20" x2={W - 20} y1={y(s)} y2={y(s)} stroke="#000" strokeWidth="3" />)}
    <text x="30" y={clef === 'bass' ? 150 : 175} fontSize={clef === 'bass' ? 96 : 130} fontFamily='"Segoe UI Symbol","Noto Music",serif'>{clef === 'bass' ? '𝄢' : '𝄞'}</text>
    {ps.map((p, i) => {
      const x = 150 + i * 78, led = [], up = p.st < 4, sx = x + (up ? 13.5 : -13.5);
      for (let s = -2; s >= p.st; s -= 2) led.push(s); for (let s = 10; s <= p.st; s += 2) led.push(s);
      return <g key={i} className="note" onClick={() => { ring(p.midi); setOn(i); }}>
        {led.map(s => <line key={s} x1={x - 24} x2={x + 24} y1={y(s)} y2={y(s)} stroke="#000" strokeWidth="3" />)}
        <ellipse cx={x} cy={y(p.st)} rx="15" ry="11" transform={`rotate(-18 ${x} ${y(p.st)})`} fill={on === i ? '#ff5a1f' : '#000'} stroke="#000" strokeWidth="2" />
        <line x1={sx} x2={sx} y1={y(p.st)} y2={y(p.st) + (up ? -76 : 76)} stroke="#000" strokeWidth="3.5" />
        {p.acc && <text x={x - 36} y={y(p.st) + 10} fontSize="30" fontWeight="700">{p.acc === '#' ? '♯' : '♭'}</text>}
        <text x={x} y="262" textAnchor="middle" fontSize="22" fontWeight="800">{pretty(p.n.slice(0, -1))}</text></g>;
    })}</svg></div><Btn go icon="play" onClick={play}>Play the notes</Btn></div>;
}

export function Wave({ a: a0, b: b0 }) {
  const cv = useRef(null), osc = useRef(null), [a, setA] = useState(a0), [b, setB] = useState(b0), [on, setOn] = useState(false), v = useRef({}); v.current = { a, b, on };
  useEffect(() => {
    let raf; const c = cv.current, x = c.getContext('2d');
    const f = () => {
      raf = requestAnimationFrame(f); const r = Math.min(2, devicePixelRatio), W = c.clientWidth, H = c.clientHeight; if (c.width !== Math.round(W * r) || c.height !== Math.round(H * r)) { c.width = W * r; c.height = H * r; }
      x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, W, H); const { a, b, on } = v.current, L = [[a, '#ff5a1f'], ...(b ? [[b, '#3d7bff']] : [])];
      L.forEach(([h, col], k) => { const mid = H * (k + 0.5) / L.length, amp = H / L.length * 0.34; x.lineJoin = 'round'; for (const [w, ink] of [[11, '#000'], [5, col]]) { x.beginPath(); x.lineWidth = w; x.strokeStyle = ink; for (let i = 0; i <= W; i += 1.5) x.lineTo(i, mid + Math.sin(i / W * h / 27.5 * 6.2832 - (on ? performance.now() / 260 : 0)) * amp); x.stroke(); } });
    }; f(); return () => cancelAnimationFrame(raf);
  }, []);
  useEffect(() => {
    if (!on) return; const c = A.wake(), g = c.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(0.16, c.currentTime + 0.05); g.connect(c.destination);
    const os = osc.current = [a, ...(b ? [b] : [])].map(f => { const o = c.createOscillator(); o.frequency.value = f; o.type = 'triangle'; o.connect(g); o.start(); return o; });
    return () => { g.gain.setTargetAtTime(0, c.currentTime, 0.03); os.forEach(o => o.stop(c.currentTime + 0.2)); };
  }, [on]);
  useEffect(() => { if (on) { osc.current?.[0]?.frequency.setTargetAtTime(a, A.now(), 0.02); if (b) osc.current?.[1]?.frequency.setTargetAtTime(b, A.now(), 0.02); } }, [a, b, on]);
  const near = f => pretty(nameOct(Math.round(69 + 12 * Math.log2(f / 440))));
  return <div className="board"><canvas ref={cv} className="paper wave" role="img" aria-label="Sound wave" /><div className="row"><Btn go icon={on ? 'pause' : 'play'} onClick={() => setOn(!on)}>{on ? 'Stop' : 'Hear it'}</Btn>
    <Slide label="Wave 1" min={55} max={880} value={a} onChange={setA} show={`${a} Hz, near ${near(a)}`} />{b && <Slide label="Wave 2" min={55} max={880} value={b} onChange={setB} show={`${b} Hz, near ${near(b)}`} />}</div></div>;
}

const FIFTHS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'], MIN = ['Am', 'Em', 'Bm', 'F#m', 'C#m', 'G#m', 'D#m', 'Bbm', 'Fm', 'Cm', 'Gm', 'Dm'];
const SIGN = ['no sharps or flats', '1 sharp', '2 sharps', '3 sharps', '4 sharps', '5 sharps', '6 sharps', '5 flats', '4 flats', '3 flats', '2 flats', '1 flat'];
/** Play a chord on keys with a bass note. */
export function strumSoon(chord, d = 1.6) {
  A.wake(); const p = parseChord(chord), t = A.now();
  p.pcs.forEach((x, i) => { let m = 48 + x; if (i) while (m < 48 + p.root) m += 12; A.tonePlay('keys', m, t + i * 0.02, d, 0.75); });
  A.tonePlay('bass', 36 + p.root - (p.root > 7 ? 12 : 0), t, d, 0.6);
}
export function Circle({ k = 'C', onKey }) {
  const [sel, setSel] = useState(Math.max(0, FIFTHS.indexOf(k)));
  const pt = (r, t) => `${200 + r * Math.cos(t)} ${200 + r * Math.sin(t)}`, arc = (i, r0, r1) => { const a = (i - 0.5) * Math.PI / 6 - Math.PI / 2, b = a + Math.PI / 6; return `M${pt(r0, a)}L${pt(r1, a)}A${r1} ${r1} 0 0 1 ${pt(r1, b)}L${pt(r0, b)}A${r0} ${r0} 0 0 0 ${pt(r0, a)}Z`; };
  const at = (i, r) => { const t = i * Math.PI / 6 - Math.PI / 2; return { x: 200 + r * Math.cos(t), y: 200 + r * Math.sin(t) }; };
  const pickK = i => { setSel(i); strumSoon(FIFTHS[i]); onKey?.(FIFTHS[i]); }, near = i => [sel, (sel + 1) % 12, (sel + 11) % 12].includes(i);
  return <div className="board"><svg className="circle" viewBox="0 0 400 400" role="group" aria-label="Circle of fifths">
    {FIFTHS.map((n, i) => <g key={n} tabIndex="0" role="button" aria-label={n + ' major'} onClick={() => pickK(i)} onKeyDown={e => e.key === 'Enter' && pickK(i)}><path d={arc(i, 128, 192)} fill={sel === i ? '#ffc61a' : near(i) ? '#ffe9a3' : '#fff'} stroke="#000" strokeWidth="4" /><text {...at(i, 160)} textAnchor="middle" dominantBaseline="central" fontSize="25" fontWeight="800">{pretty(n)}</text></g>)}
    {MIN.map((n, i) => <g key={n} tabIndex="0" role="button" aria-label={n} onClick={() => strumSoon(n)} onKeyDown={e => e.key === 'Enter' && strumSoon(n)}><path d={arc(i, 78, 128)} fill={near(i) ? '#cfe0ff' : '#fff'} stroke="#000" strokeWidth="4" /><text {...at(i, 103)} textAnchor="middle" dominantBaseline="central" fontSize="16" fontWeight="700">{pretty(n)}</text></g>)}
    <circle cx="200" cy="200" r="76" fill="#000" /><text x="200" y="194" textAnchor="middle" fill="#fff" fontSize="34" fontWeight="800">{pretty(FIFTHS[sel])}</text><text x="200" y="220" textAnchor="middle" fill="#fff" fontSize="13">{SIGN[sel]}</text></svg>
    <div className="chips">{diatonic(FIFTHS[sel]).map(c => <button key={c.chord} type="button" className="chip" onClick={() => strumSoon(c.chord)}><b>{pretty(c.chord)}</b>{c.roman}</button>)}</div></div>;
}

/** "q e e r" → timed hits. */
export const rhythmHits = (pattern, sig = [4, 4]) => parseRiff(pattern.split(/\s+/).map(x => /^([whqes]\.?|[qes]t)$/.test(x) ? x + ' 1:0' : x).join(' '), sig[0]);
export function Rhythm({ pattern, sig = [4, 4], bpm = 80 }) {
  const r = rhythmHits(pattern, sig), [, redraw] = useState(0), hand = useRef(null), dots = useRef([]);
  useEffect(() => {
    const s = finish({ title: 'Rhythm', bpm, sig, length: r.length, chords: [], tracks: [{ id: 'hit', kind: 'drums', notes: r.notes.map(n => ({ t: n.t, d: n.d, m: 'clap', v: 0.8 })) }, { id: 'pulse', kind: 'drums', notes: Array.from({ length: Math.round(r.length) }, (_, i) => ({ t: i, d: 0.2, m: i % sig[0] ? 'hat' : 'kick', v: 0.6 })) }] });
    player.load(s); player.setLoop(0, s.dur); player.countIn = false; const un = player.sub(() => redraw(x => x + 1)); let raf;
    const a = () => { raf = requestAnimationFrame(a); if (player.score !== s) return; const b = player.beat() % r.length; hand.current?.setAttribute('transform', `rotate(${b / r.length * 360} 200 200)`); dots.current.forEach((d, i) => r.notes[i] && d?.setAttribute('r', player.on && b >= r.notes[i].t && b < r.notes[i].t + 0.18 ? 25 : 17)); }; a();
    return () => { cancelAnimationFrame(raf); un(); player.pause(); player.countIn = true; };
  }, [pattern, bpm]);
  const P = (b, rad) => { const t = b / r.length * 2 * Math.PI - Math.PI / 2; return [200 + rad * Math.cos(t), 200 + rad * Math.sin(t)]; };
  return <div className="board"><svg className="circle" viewBox="0 0 400 400" role="img" aria-label={'Rhythm wheel: ' + pattern}><circle cx="200" cy="200" r="150" fill="#fff" stroke="#000" strokeWidth="5" />
    {Array.from({ length: Math.round(r.length) }, (_, i) => { const [x, y] = P(i, 150), [a, b] = P(i, 112), [tx, ty] = P(i, 84); return <g key={i}><line x1={a} y1={b} x2={x} y2={y} stroke="#000" strokeWidth={i % sig[0] ? 2 : 6} /><text x={tx} y={ty} textAnchor="middle" dominantBaseline="central" fontSize="24" fontWeight="800">{i % sig[0] + 1}</text></g>; })}
    {r.notes.map((n, i) => { const [x, y] = P(n.t, 150); return <circle key={i} ref={e => dots.current[i] = e} cx={x} cy={y} r="17" fill="#ff5a1f" stroke="#000" strokeWidth="4" />; })}
    <g ref={hand}><line x1="200" y1="200" x2="200" y2="62" stroke="#000" strokeWidth="7" strokeLinecap="round" /></g><circle cx="200" cy="200" r="15" fill="#000" /></svg>
    <Btn go icon={player.on ? 'pause' : 'play'} onClick={() => player.toggle()}>{player.on ? 'Stop' : 'Play the rhythm'}</Btn></div>;
}

export function Stack({ root = 'C', q = '' }) {
  const [ty, setTy] = useState(q), [off, setOff] = useState([]); useEffect(() => { setTy(q); setOff([]); }, [q, root]);
  const C = CHORDS[ty], base = 48 + pc(root), list = C.i.slice().map(i => ty.includes('9') && (i === 2 || (ty === '7#9' && i === 3)) ? i + 12 : i).sort((a, b) => a - b), on = list.filter((_, i) => !off.includes(i)), COL = ['#000', '#ff5a1f', '#3d7bff', '#12b76a', '#ff6f91'], flat = /b/.test(root) || root === 'F';
  const play = () => { A.wake(); on.forEach((i, k) => A.tonePlay('keys', base + i, A.now() + k * 0.3, 2.6 - k * 0.3, 0.85)); };
  return <div className="board"><div className="stack">{list.map((i, k) => <button key={k} type="button" aria-pressed={!off.includes(k)} className={off.includes(k) ? 'off' : ''} style={{ background: COL[k], color: k ? '#000' : '#fff', marginLeft: i * 1.6 + '%' }} onClick={() => { setOff(o => o.includes(k) ? o.filter(x => x !== k) : [...o, k]); ring(base + i); }}><b>{pretty(name(base + i, flat))}</b><span>{k ? i > 12 ? (i === 14 ? '9th' : 'Sharp 9th') : INTERVALS[i] : 'Root'}</span></button>).reverse()}</div>
    <Piano notes={on.map(i => base + i)} root={base} labels={false} />
    <div className="row"><Btn go icon="play" onClick={play}>Build {pretty(root + ty)}</Btn><label className="sel"><span>Type</span><select value={ty} onChange={e => { setTy(e.target.value); setOff([]); }}>{Object.entries(CHORDS).map(([k, v]) => <option key={k} value={k}>{v.n}</option>)}</select></label></div></div>;
}

export function Board({ b }) {
  switch (b.k) {
    case 'piano': return <div className="board"><Piano notes={b.notes} labels={b.labels !== false} /><Btn go icon="play" onClick={() => { A.wake(); (b.notes || []).forEach((m, i) => A.tonePlay('keys', m, A.now() + i * 0.32, 1.4, 0.9)); }}>Play these notes</Btn></div>;
    case 'staff': return <Staff {...b} />; case 'wave': return <Wave key={b.a + '-' + b.b} {...b} />; case 'circle': return <Circle k={b.key} />; case 'rhythm': return <Rhythm {...b} />; default: return <Stack {...b} />;
  }
}
