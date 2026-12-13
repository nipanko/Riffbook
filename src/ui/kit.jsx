import { useSyncExternalStore, useRef, useEffect, useState } from 'react';
// --- saved progress ---
const KEY = 'riffbook-v1', blank = { done: {}, page: {}, best: {}, days: {}, jams: [], vol: 0.9, hand: true };
let st = blank; try { st = { ...blank, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
const subs = new Set();
export const save = patch => { st = { ...st, ...(typeof patch === 'function' ? patch(st) : patch) }; try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} subs.forEach(f => f()); };
export const saved = () => st;
export const useSaved = () => useSyncExternalStore(f => (subs.add(f), () => subs.delete(f)), () => st);
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// --- address: #/guitar/g1-2/3 ---
const parse = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
let route = parse(); const rs = new Set(); addEventListener('hashchange', () => { route = parse(); rs.forEach(f => f()); });
export const useRoute = () => useSyncExternalStore(f => (rs.add(f), () => rs.delete(f)), () => route);
export const go = (...p) => { location.hash = '/' + p.map(encodeURIComponent).join('/'); };

const I = { play: 'M7 4l14 8-14 8z', pause: 'M6 4h4v16H6zM14 4h4v16h-4z', back: 'M5 4h3v16H5zM20 4v16L9 12z', loop: 'M12 4a8 8 0 0 1 7.7 6h-3.2A5 5 0 0 0 8 8.600L10 11H3V4l2.800 2.600A8 8 0 0 1 12 4zM12 20a8 8 0 0 1-7.700-6h3.200A5 5 0 0 0 16 15.400L14 13h7v7l-2.800-2.600A8 8 0 0 1 12 20z', mic: 'M9 3h6v11H9zM5 10h2v5h10v-5h2v7h-6v3h3v2H8v-2h3v-3H5z', hand: 'M6 21V11H4V7h2V4h3v6h1V2h3v8h1V4h3v7h1V7h3v10l-3 4z', x: 'M5 3l7 7 7-7 2 2-7 7 7 7-2 2-7-7-7 7-2-2 7-7-7-7z', vol: 'M3 9h5l6-5v16l-6-5H3zM17 8h2v8h-2zM20.500 5h2v14h-2z', tick: 'M4 12l3-3 4 4 8-9 3 3L11 19z', next: 'M8 3l10 9-10 9z', prev: 'M16 3L6 12l10 9z', plus: 'M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z', file: 'M5 2h9l5 5v15H5zM13 4v5h5z', down: 'M10 3h4v9h5l-7 8-7-8h5zM4 20h16v2H4z', click: 'M9 2h6l4 20H5zM11 5l-1 9 7-8-1-1-4 5V5z' };
export const Icon = ({ n, s = 22 }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={I[n]} /></svg>;
export const Btn = ({ go: g, on, small, icon, children, className = '', ...p }) => <button type="button" className={`btn ${g ? 'btn-go' : ''} ${on ? 'btn-on' : ''} ${small ? 'btn-sm' : ''} ${className}`} aria-pressed={on === undefined ? undefined : !!on} {...p}>{icon && <Icon n={icon} s={small ? 18 : 22} />}{children}</button>;
export const Pick = ({ value, onChange, options, label }) => <div className="seg" role="radiogroup" aria-label={label}>{options.map(([v, t]) => <button type="button" key={v} role="radio" aria-checked={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{t}</button>)}</div>;
export const Select = ({ value, onChange, options, label }) => <label className="sel"><span>{label}</span><select value={value} onChange={e => onChange(e.target.value)}>{options.map(o => Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o}>{o}</option>)}</select></label>;
export const Slide = ({ value, onChange, min, max, step = 1, label, show }) => <label className="slide"><span>{label}<b>{show ?? value}</b></span><input type="range" {...{ min, max, step, value }} onChange={e => onChange(+e.target.value)} /></label>;
/** Amp knob: drag up/down, or focus it and use the arrow keys. */
export function Knob({ value, onChange, label, max = 10 }) {
  const d = useRef(null), a = -135 + value / max * 270, set = v => onChange(Math.max(0, Math.min(max, Math.round(v * 2) / 2)));
  return <label className="knob" onPointerDown={e => { d.current = [e.clientY, value]; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={e => d.current && set(d.current[1] + (d.current[0] - e.clientY) / 16)} onPointerUp={() => d.current = null} onPointerCancel={() => d.current = null}>
    <svg viewBox="0 0 80 80" aria-hidden="true">{Array.from({ length: 11 }, (_, i) => { const t = (-135 + i * 27) * Math.PI / 180; return <line key={i} x1={40 + Math.sin(t) * 33} y1={40 - Math.cos(t) * 33} x2={40 + Math.sin(t) * 38} y2={40 - Math.cos(t) * 38} stroke="#000" strokeWidth="3" />; })}<circle cx="40" cy="40" r="27" fill="#000" /><line x1="40" y1="34" x2="40" y2="16" stroke="#ffc61a" strokeWidth="5" transform={`rotate(${a} 40 40)`} /></svg>
    <input type="range" min="0" max={max} step="0.5" value={value} onChange={e => set(+e.target.value)} aria-label={label} /><span>{label}</span><b>{value}</b></label>;
}
export const useKey = (keys, fn, deps = []) => useEffect(() => { const h = e => { if (e.target.matches?.('input:not([type=range]),select,textarea') || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key === ' ' ? 'Space' : e.key; if (keys.includes(k) && !(k === 'Space' && e.target.matches?.('button:not(.stay)') && false)) { e.preventDefault(); fn(k, e); } }; addEventListener('keydown', h); return () => removeEventListener('keydown', h); }, deps);
export const useTick = (ms, on = true) => { const [, f] = useState(0); useEffect(() => { if (!on) return; const t = setInterval(() => f(x => x + 1), ms); return () => clearInterval(t); }, [ms, on]); };
let toastT; export const toast = text => { let el = document.getElementById('toast'); if (!el) { el = Object.assign(document.createElement('div'), { id: 'toast' }); el.setAttribute('role', 'status'); document.body.append(el); } el.textContent = text; el.className = 'show'; clearTimeout(toastT); toastT = setTimeout(() => el.className = '', 2600); };
