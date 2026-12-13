import { useRef, useEffect, useState, useCallback } from 'react';
import { player } from '../core/player.js'; import { stage, FC } from '../three/stage.js'; import { ear, chordFit } from '../core/listen.js'; import { groups, toBeat, toSec } from '../core/score.js'; import { pretty, mod12 } from '../core/theory.js'; import * as A from '../core/audio.js'; import { Btn, Icon, Pick, useKey, toast } from './kit.jsx'; import { StageView } from './stage.jsx';
export function usePlayer() { const [, f] = useState(0); useEffect(() => player.sub(() => f(x => x + 1)), []); return player; }
const FF = '"Atkinson Hyperlegible Next Variable",Arial,sans-serif';
/** The tab staff. Dots are finger colours, numbers are frets. Click to jump, drag to choose a loop. */
export function TabStrip({ score, track, marks, cursor, height = 190 }) {
  const cv = useRef(null), live = useRef({}); Object.assign(live.current, { score, track, marks, cursor });
  useEffect(() => {
    const c = cv.current, x = c.getContext('2d'); let raf, drag = null; const geom = () => { const { score: s, track: t } = live.current, W = c.clientWidth, len = s.length, gap = t?.minGap || 0.5, want = Math.max(46, 30 / gap), fit = (W - 70) / len, px = fit >= Math.min(want, 64) ? Math.min(fit, 190) : want; return { W, px, fits: px * len <= W - 50 }; };
    const beatNow = () => live.current.cursor ?? player.beat();
    const x0 = (g, b) => g.fits ? 44 : g.W * 0.28 - b * g.px;
    const draw = () => {
      raf = requestAnimationFrame(draw); const { score: s, track: t, marks: mk } = live.current, W = c.clientWidth, H = c.clientHeight, r = Math.min(devicePixelRatio, 2); if (!W) return; if (c.width !== Math.round(W * r) || c.height !== Math.round(H * r)) { c.width = W * r; c.height = H * r; } x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, W, H);
      const g = geom(), b = beatNow(), ox = x0(g, b), X = q => ox + q * g.px, top = 44, gap = Math.min(24, (H - top - 22) / 5), Y = q => top + (q - 1) * gap, a0 = (-ox - 60) / g.px, a1 = (W - ox + 40) / g.px, sig = s.sig?.[0] || 4, grid = s.grid || 0;
      if (player.loop && live.current.cursor === undefined) { const l = player.loop.map(q => toBeat(s, q)); x.fillStyle = '#ffe9a3'; x.fillRect(X(l[0]), 0, (l[1] - l[0]) * g.px, H); }
      x.strokeStyle = '#000'; for (let q = 1; q <= 6; q++) { x.lineWidth = 1 + q * 0.28; x.beginPath(); x.moveTo(Math.max(0, X(0) - 12), Y(q)); x.lineTo(Math.min(W, X(s.length)), Y(q)); x.stroke(); }
      x.textBaseline = 'middle'; x.font = `800 12px ${FF}`; for (let q = grid - (grid > 0 ? sig : 0), i = grid > 0 ? 0 : 1; q <= s.length + 0.01; q += sig, i++) { if (q < -0.01 || q < a0 || q > a1) continue; x.lineWidth = 3; x.beginPath(); x.moveTo(X(q), Y(1)); x.lineTo(X(q), Y(6)); x.stroke(); x.fillStyle = '#000'; x.textAlign = 'left'; if (q < s.length) x.fillText(i, X(q) + 4, Y(6) + 13); }
      for (const ch of s.chords || []) if (ch.name && ch.t > a0 - 2 && ch.t < a1) { x.font = `800 19px ${FF}`; x.textAlign = 'left'; const n = pretty(ch.name), w = x.measureText(n).width + 14; x.fillStyle = '#000'; x.fillRect(X(ch.t) - 3, 5, w, 25); x.fillStyle = '#fff'; x.fillText(n, X(ch.t) + 4, 19); }
      for (const se of s.sections || []) if (se.t > a0 - 4 && se.t < a1) { x.font = `800 13px ${FF}`; x.textAlign = 'right'; x.fillStyle = '#000'; x.fillText(se.name, X(se.t) + Math.min(g.px * sig, 220) - 8, 18); }
      const ns = t?.notes || []; for (let i = stage.lower(ns, toSec(s, Math.max(0, a0 - 8))); i < ns.length; i++) {
        const n = ns[i]; if (n.t > a1) break; if (!n.s || n.skip || n.t + n.d < a0) continue; const px = X(n.t) + 11, py = Y(n.s), m = mk?.[n.gi], R = gap > 20 ? 11.5 : 10.5, now = b >= n.t - 0.02 && b < n.t + n.d;
        if (n.d * g.px > 26) { x.strokeStyle = '#000'; x.lineWidth = 7; x.beginPath(); x.moveTo(px, py); x.lineTo(X(n.t + n.d) - 5, py); x.stroke(); x.strokeStyle = m === 'miss' ? '#ddd' : FC[n.g || 0]; x.lineWidth = 3; x.stroke(); }
        x.beginPath(); x.arc(px, py, R + (now ? 2.5 : 0), 0, 7); x.fillStyle = n.x === 'x' ? '#000' : m === 'miss' ? '#e6e6e6' : FC[n.f ? n.g || 0 : 0]; x.fill(); x.lineWidth = now ? 4 : 2.5; x.strokeStyle = '#000'; x.stroke(); x.fillStyle = n.x === 'x' ? '#fff' : '#000'; x.textAlign = 'center'; x.font = `800 ${n.f > 9 ? 13 : 15}px ${FF}`; x.fillText(n.x === 'x' ? '×' : n.f, px, py + 1);
        const tag = { h: 'H', p: 'P', s: '/', b: 'full', b1: '½', m: 'PM', '*': 'harm' }[n.x], up = n.s === 1 ? -1 : -1; const s1 = !n.strum || n.s === Math.min(...[n.s]) ? tag : ''; if ((s1 || n.vib) && !(n.x === 'm' && n.s < 4 && ns.some(o => o.t === n.t && o.s > n.s))) { x.font = `800 11px ${FF}`; x.fillStyle = '#000'; x.textAlign = 'left'; const tx = (s1 || '') + (n.vib ? ' ∿' : ''), tw = x.measureText(tx).width; x.fillStyle = '#fff'; x.fillRect(px + R + 1, py + up * 15 - 1, tw + 3, 12); x.fillStyle = '#000'; x.fillText(tx, px + R + 2, py + up * 9); }
        if (m === 'hit') { x.lineWidth = 4; x.strokeStyle = '#12b76a'; x.beginPath(); x.moveTo(px - 8, py + R + 5); x.lineTo(px + 8, py + R + 5); x.stroke(); }
      }
      const cx = X(Math.max(0, b)) + 11; x.fillStyle = '#ff5a1f'; x.fillRect(cx - 2, 32, 4, H - 46); x.beginPath(); x.moveTo(cx - 9, 30); x.lineTo(cx + 9, 30); x.lineTo(cx, 42); x.fill();
      if (!g.fits) { x.fillStyle = '#fff'; x.fillRect(0, 34, 30, H - 34); } x.fillStyle = '#000'; x.font = `800 14px ${FF}`; x.textAlign = 'center'; ['E', 'B', 'G', 'D', 'A', 'E'].forEach((q, i) => x.fillText(q, g.fits ? 14 : 14, Y(i + 1)));
    }; draw();
    const at = e => { const g = geom(), bx = c.getBoundingClientRect(); return Math.max(0, Math.min(live.current.score.length, (e.clientX - bx.left - x0(g, drag?.b ?? beatNow()) - 11) / g.px)); };
    const dn = e => { if (live.current.cursor !== undefined) return; c.setPointerCapture(e.pointerId); drag = { b: beatNow(), x: e.clientX }; drag.q = at(e); player.pause(); }, mv = e => { if (!drag || Math.abs(e.clientX - drag.x) < 12) return; drag.moved = true; const sg = live.current.score.sig?.[0] || 4, gd = (live.current.score.grid || 0) % sg, q = at(e), lo = Math.floor((Math.min(q, drag.q) - gd) / sg) * sg + gd, hi = Math.ceil((Math.max(q, drag.q) - gd) / sg) * sg + gd; player.setLoop(toSec(live.current.score, Math.max(0, lo)), toSec(live.current.score, Math.min(live.current.score.length, hi))); }, up = e => { if (!drag) return; const d = drag; if (!d.moved) player.seek(toSec(live.current.score, d.q)); else player.seek(player.loop[0]); drag = null; };
    c.addEventListener('pointerdown', dn); c.addEventListener('pointermove', mv); c.addEventListener('pointerup', up); return () => { cancelAnimationFrame(raf); c.removeEventListener('pointerdown', dn); c.removeEventListener('pointermove', mv); c.removeEventListener('pointerup', up); };
  }, []);
  return <canvas ref={cv} className="tabstrip" style={{ height }} role="img" aria-label="Guitar tab. Click to jump, drag to loop some bars." />;
}
/** Number the note groups once, so listening and drawing agree. */
export function prep(track) { if (!track || track.gs) return track; const ns = track.notes.filter(n => n.s && !n.skip); track.gs = groups(ns, 0.04); let min = 4; track.gs.forEach((g, i) => { g.forEach(n => n.gi = i); if (i) min = Math.min(min, g[0].t - track.gs[i - 1][0].t); }); track.minGap = Math.max(0.2, min); return track; }
const want = g => [...new Set(g.filter(n => n.x !== 'x').map(n => mod12(n.gm ?? n.m)))];
/** Does this mic reading match the notes we are waiting for? */
export function heard(g, hit) {
  const w = want(g); if (!w.length) return hit.onset; if (g.length === 1) { if (hit.near === null) return false; const d = Math.abs(hit.midi - (g[0].gm ?? g[0].m)), bent = g[0].x === 'b' ? 2.4 : g[0].x === 'b1' ? 1.4 : 0.6; return d < bent || Math.abs(d - 12) < 0.4; }
  return hit.level > 0.006 && chordFit(hit.chroma(), w) > (w.length > 2 ? 0.58 : 0.5);
}
/** Stage + tab + transport. Everything that plays goes through here. */
export function Deck({ score, track, ground, scale, names, onProof, listen = true, extra, loopAll, autoplay }) {
  const p = usePlayer(), tr = prep(track), [mode, setMode] = useState('watch'), [idx, setIdx] = useState(0), [marks, setMarks] = useState(null), [result, setResult] = useState(null), [err, setErr] = useState(null), [rate, setRate] = useState(1), [slow, setSlow] = useState(false), micOk = useRef(false);
  useEffect(() => { player.mute = {}; player.load(score, { media: score.media || null }); player.rate = 1; setRate(1); setMode('watch'); setMarks(null); setResult(null); if (loopAll) player.setLoop(0, score.dur); player.countIn = !score.media; stage.follow(tr ? player : null, tr); if (autoplay) player.play(); return () => { player.pause(); stage.follow(null); stage.show([]); ear.stop(); }; }, [score, tr]);
  useEffect(() => { if (!tr && scale) return; stage.glow([], []); }, [score]);
  // camera follows the phrase
  useEffect(() => { if (!tr) return; let last = ''; const f = () => { const s = mode === 'wait' ? tr.gs[Math.min(idx, tr.gs.length - 1)]?.[0].ts ?? 0 : Math.max(0, player.pos()), near = []; for (let i = stage.lower(tr.notes, s - 1.2); i < tr.notes.length && tr.notes[i].ts < s + 4.5; i++) { const n = tr.notes[i]; if (n.s && !n.skip) near.push(n.f); } if (!near.length) return; const fr = near.filter(Boolean), lo = Math.min(...fr, 22), hi = Math.max(...fr, 3), open = near.includes(0), c = !fr.length || open && lo < 9 || lo <= 3 ? [0, Math.max(4, hi + 1), -0.5] : [Math.max(1, lo - 1), Math.min(22, Math.max(lo + 4, hi + 1)), -0.5]; if (c[0] === 0 && c[1] > 17) c[1] = 22; const k = c.join(); const prev = stage.autoCam; if (k !== last && !(prev && prev[0] <= c[0] && prev[1] >= c[1] && prev[1] - prev[0] - (c[1] - c[0]) < 3 && last)) { last = k; stage.autoCam = c; if (!stage.locked) stage.setCam(c); } }; f(); const t = setInterval(f, 300); return () => { clearInterval(t); stage.autoCam = null; }; }, [score, tr, mode, idx]);
  const mic = useCallback(async () => { const ok = await ear.start(); micOk.current = ok; setErr(ok ? null : ear.error); return ok; }, []);
  const pick = async m => { player.pause(); setMode(m); setResult(null); setMarks(null); setIdx(0); player.mute = m === 'along' ? { [tr.id]: true } : {}; if (m === 'watch') { ear.stop(); setErr(null); stage.follow(player, tr); } else { await mic(); if (m === 'wait') stage.follow(null); else { stage.follow(player, tr); player.seek(player.loop?.[0] || 0); player.play(); } } };
  // "Wait for me": hold on each note until it is heard, or clicked on the 3D neck
  useEffect(() => {
    if (mode !== 'wait') return; const g = tr.gs[idx]; if (!g) { A.blip(true); setResult({ t: 'You played every note.', full: true }); setMode('watch'); stage.follow(player, tr); ear.stop(); onProof?.(); return; }
    stage.show(g.map(n => ({ s: n.s, f: n.f, g: n.g, press: 1 }))); let ok = 0, born = performance.now(), clicked = new Set(), same = idx > 0 && want(tr.gs[idx - 1]).join() === want(g).join(), fresh = !same; const next = () => { g.forEach(n => stage.strike(n.s, n.f, 0.8)); setMarks(m => ({ ...m, [idx]: 'hit' })); setIdx(idx + 1); };
    const un = ear.sub(h => { if (!h) return; if (h.onset) fresh = true; if (performance.now() - born < 90 || !fresh) return; ok = heard(g, h) ? ok + 1 : 0; if (ok >= (g.length > 1 ? 2 : 2) || (!want(g).length && h.onset)) next(); });
    stage.onFret = e => { const hit = g.filter(n => n.s === e.s && (e.body || n.f === e.f)); hit.forEach(n => clicked.add(n.s)); if (g.every(n => clicked.has(n.s))) next(); }; return () => { un(); stage.onFret = null; };
  }, [mode, idx, tr]);
  useEffect(() => { setSlow(false); if (mode !== 'wait') return; const t = setTimeout(() => setSlow(true), 9000); return () => clearTimeout(t); }, [mode, idx]);
  // "Play along": score each note as the song runs
  useEffect(() => {
    if (mode !== 'along') return; const got = {}; let done = false; const lo = player.loop?.[0] || 0, hi = player.loop?.[1] || score.dur, mine = tr.gs.map((g, i) => [i, g]).filter(([, g]) => g[0].ts >= lo - 0.01 && g[0].ts < hi - 0.01);
    const un = ear.sub(h => { if (!h || !player.on) return; const pos = player.pos() - 0.06 * player.rate; for (const [i, g] of mine) { if (got[i] || g[0].ts > pos + 0.14) continue; if (pos > g[0].ts + Math.max(0.22, Math.min(0.5, g[0].ds))) continue; if (heard(g, h)) { got[i] = 'hit'; setMarks({ ...got }); } } });
    const fin = () => { if (done) return; done = true; for (const [i] of mine) got[i] ||= 'miss'; const n = mine.filter(([i]) => got[i] === 'hit').length, pc = Math.round(n / Math.max(1, mine.length) * 100); setMarks({ ...got }); setResult({ pc, t: !micOk.current ? 'The microphone is off, so nothing was scored.' : pc >= 90 ? 'Clean. Raise the speed or move on.' : pc >= 65 ? 'Good. Loop the bars with grey notes.' : 'Slow it down to 60% and try again.' }); setMode('watch'); player.mute = {}; ear.stop(); if (pc >= 65) { A.blip(true); onProof?.(pc); } };
    const u2 = player.sub(e => { if (e === 'end' || e === 'loop') { if (e === 'loop') player.pause(); fin(); } }); return () => { un(); u2(); };
  }, [mode, tr]);
  useKey(['Space', 'Home'], k => { if (mode === 'wait') { setIdx(i => i + 1); return; } if (k === 'Home') player.seek(player.loop?.[0] || 0); else player.toggle(); }, [mode]);
  const speed = r => { setRate(r); player.setRate(r); };
  return <div className="deck"><StageView ground={ground} free={!!tr} look={tr ? null : scale ? { scale } : null} names={names}>{extra}<CountIn />
    {mode === 'wait' && <div className="callout" role="status"><b>{err ? 'Click the notes on the neck' : 'Your turn'}</b><span>{Math.min(idx + 1, tr.gs.length)} of {tr.gs.length}</span>{slow && !err && <em>Not heard? Turn the gain down, pick once, let it ring.</em>}{!err && <Level />}<Btn small onClick={() => setIdx(idx + 1)}>Skip note</Btn></div>}
    {err && <div className="callout warn" role="alert"><span>{err}</span><Btn small icon="mic" onClick={() => pick('wait')}>Try again</Btn></div>}
    {result && <div className="callout good" role="status">{result.pc !== undefined && <b>{result.pc}%</b>}<span>{result.t}</span><Btn small icon="x" aria-label="Close" onClick={() => setResult(null)} /></div>}</StageView>
    {tr && <TabStrip score={score} track={tr} marks={marks} cursor={mode === 'wait' ? tr.gs[Math.min(idx, tr.gs.length - 1)][0].t : undefined} />}
    <div className="transport"><Btn go className="playbtn" icon={p.on ? 'pause' : 'play'} onClick={() => { if (mode === 'wait') pick('watch'); player.toggle(); }}>{p.on ? 'Pause' : 'Play'}</Btn><Btn icon="back" aria-label="Back to start" onClick={() => player.seek(player.loop?.[0] || 0)} />
      <label className="speed"><span>Speed <b>{Math.round(rate * 100)}%</b></span><input type="range" min="0.3" max="1.5" step="0.05" value={rate} onChange={e => speed(+e.target.value)} /></label>
      <Btn className="opt" icon="loop" on={!!p.loop} aria-label="Loop" title="Drag across the tab to choose bars" onClick={() => p.loop ? player.setLoop(null) : player.setLoop(0, score.dur)}>Loop</Btn>{!score.media && <Btn className="opt" icon="click" title="Metronome click" on={p.click} onClick={() => { player.click = !player.click; player.emit(); }}>Click</Btn>}
      {listen && tr && <div className="seg listen" role="radiogroup" aria-label="Practice mode">{[['watch', 'Watch'], ['wait', 'Wait for me'], ['along', 'Play along']].map(([v, t]) => <button key={v} type="button" role="radio" aria-checked={mode === v} className={mode === v ? 'on' : ''} onClick={() => pick(v)}>{t}</button>)}</div>}</div></div>;
}
/** Big 4, 3, 2, 1 before the music starts. */
function CountIn() { const [n, set] = useState(0); useEffect(() => { const t = setInterval(() => { const b = player.on ? player.beat() : 0; set(b < 0 ? Math.ceil(-b) : 0); }, 40); return () => clearInterval(t); }, []); return n > 0 && <b className="countin" key={n} role="status">{n}</b>; }
export function Level() { const r = useRef(null); useEffect(() => { const t = setInterval(() => { if (r.current) r.current.style.transform = `scaleX(${Math.min(1, ear.level * 14)})`; }, 50); return () => clearInterval(t); }, []); return <i className="level" aria-label="Microphone level"><i ref={r} /></i>; }
export { Pick, toast };
