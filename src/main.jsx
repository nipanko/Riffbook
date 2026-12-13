import { createRoot } from 'react-dom/client';
import { Component, useEffect, useMemo, useRef } from 'react';
import './styles.css';
import { go, save, saved, useRoute, useSaved, today, Btn, Icon } from './ui/kit.jsx';
import { StageView, PART } from './ui/stage.jsx';
import { Deck, usePlayer } from './ui/deck.jsx';
import { TOOLS } from './ui/tools.jsx';
import { BookMap, Reader } from './views/book.jsx';
import { Make } from './views/make.jsx';
import { Simulator, Now, songScore } from './views/sim.jsx';
import { stage } from './three/stage.js';
import { player, Player } from './core/player.js';
import { ear, chordFit } from './core/listen.js';
import * as A from './core/audio.js';
import { parseChord } from './core/theory.js';
import * as S from './core/score.js';
import * as O from './import/open.js';
import { BOOKS, SONGS, lessonsOf, GROUND } from './content/index.js';

const NAV = [['guitar', 'Guitar'], ['music', 'Music'], ['songs', 'Songs'], ['make', 'Make'], ['simulator', 'Simulator'], ['tools', 'Tools']];
function Bar({ at }) {
  const { vol } = useSaved(); useEffect(() => { A.setVolume(vol); }, [vol]);
  return <nav className="bar" aria-label="Main"><button type="button" className="brand" onClick={() => go()} aria-current={!at ? 'page' : undefined}>Riffbook</button><div className="tabs">{NAV.map(([k, n]) => <button key={k} type="button" className={at === k ? 'on' : ''} aria-current={at === k ? 'page' : undefined} onClick={() => go(k)}>{n}</button>)}</div>
    <div className="barend"><button type="button" onClick={() => go('tools', 'tuner')}>Tune</button><label className="vol"><Icon n="vol" s={20} /><input type="range" min="0" max="1" step="0.05" value={vol} aria-label="Volume" onChange={e => save({ vol: +e.target.value })} /></label></div></nav>;
}
function Home() {
  const s = useSaved(), all = lessonsOf('guitar'), next = all.find(l => !s.done[l.id]) || all[0], song = SONGS.find(x => !s.best['song:' + x.id]) || SONGS[0], el = useRef(null), days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return [d.toLocaleDateString('en', { weekday: 'narrow' }), s.days[today(d)] || 0]; }), wk = days.reduce((a, d) => a + d[1], 0), started = Object.keys(s.done).length || Object.keys(s.page).length;
  useEffect(() => { stage.show([]); stage.glow([]); stage.setCam('hero', true); A.setPreset('clean'); const un = stage.mount(el.current); stage.partNames = PART; stage.onPart = () => {}; return () => { un(); stage.onPart = null; }; }, []);
  return <main className="home"><section className="cover"><h1 aria-label="Riffbook">Riffbook</h1><div className="herostage" ref={el} /><div className="coverfoot"><p>Learn electric guitar from the first string to your own songs. <span>Run the mouse across the strings.</span></p><Btn go icon="next" className="big" onClick={() => go('guitar', next.id)}>{started ? `Continue: ${next.title}` : 'Open the book'}</Btn></div></section>
    <section className="today"><h2>Today</h2><ol><li><button type="button" onClick={() => go('tools', 'tuner')}><b>Tune up</b><span>1 minute. Always first.</span></button></li><li><button type="button" onClick={() => go('guitar', next.id)}><b>{next.title}</b><span>{next.goal}</span></button></li><li><button type="button" onClick={() => go('tools', 'ear')}><b>Train your ear</b><span>Ten sounds. Grows every day.</span></button></li><li><button type="button" onClick={() => go('songs', song.id)}><b>{song.title}</b><span>Play a real tune at your speed.</span></button></li></ol>
      <div className="week"><div className="bars" role="img" aria-label={`${wk} minutes practised in the last 7 days`}>{days.map(([d, m], i) => <div key={i}><i style={{ height: Math.min(100, m / 30 * 100) + '%' }} /><span>{d}</span></div>)}</div><p><b>{wk}</b> minutes this week<br />{Object.keys(s.done).length} lessons finished</p></div><p className="credit">Made with 💖 by <a href="https://github.com/nipanko/Riffbook" target="_blank" rel="noreferrer">nipanko (Tried Indie)</a></p></section></main>;
}
function Songs({ id }) {
  const { best } = useSaved(), s = SONGS.find(x => x.id === id) || SONGS[0], sc = useMemo(() => songScore(s), [s.id]), L = ['', 'First week', 'First month', 'Getting good', 'Strong', 'Show off'];
  useEffect(() => { A.setPreset(s.tone || 'clean'); if (s.switch) A.applyTone({ pickup: s.switch }); stage.G?.setSwitch(A.tone.pickup); }, [s.id]);
  return <main className="reader" style={{ '--ground': GROUND[2] }}><article className="page"><h1>{s.title}</h1><p className="by">{s.by}</p><p>{s.about}</p><p className="hint">Trains: {s.skills.join(', ').toLowerCase()}.</p>{[1, 2, 3, 4, 5].map(l => { const g = SONGS.filter(x => x.level === l); return g.length > 0 && <div key={l}><h3>{L[l]}</h3><ul className="songs">{g.map(x => <li key={x.id}><button type="button" className={x.id === s.id ? 'on' : ''} aria-current={x.id === s.id || undefined} onClick={() => go('songs', x.id)}><b>{x.title}</b><span>{x.style}</span>{best['song:' + x.id] > 0 && <em>{best['song:' + x.id]}%</em>}</button></li>)}</ul></div>; })}</article>
    <section className="side"><Deck key={s.id} score={sc} track={sc.tracks[0]} ground={GROUND[2]} extra={<Now sc={sc} t={sc.tracks[0]} />} onProof={pc => save(b => ({ best: { ...b.best, ['song:' + s.id]: Math.max(b.best['song:' + s.id] || 0, pc || 60) } }))} /></section></main>;
}
function Tools({ id }) {
  const k = TOOLS[id] ? id : 'tuner', T = TOOLS[k][1]; useEffect(() => { if (k === 'metronome' || k === 'ear') { stage.show([]); stage.glow([]); stage.setCam('full'); } }, [k]); return <main className="reader" style={{ '--ground': GROUND[4] }}><article className="page"><div className="toolnav" role="tablist">{Object.entries(TOOLS).map(([q, [n]]) => <button key={q} type="button" role="tab" aria-selected={q === k} className={q === k ? 'on' : ''} onClick={() => go('tools', q)}>{n}</button>)}</div><h1>{TOOLS[k][0]}</h1><T key={k} /></article><section className="side"><StageView ground={GROUND[4]} free /></section></main>;
}
/** One broken page must not blank the app. */
class Safe extends Component { state = {}; static getDerivedStateFromError(e) { return { e }; } componentDidCatch(e) { console.error(e); } componentDidUpdate(p) { if (p.at !== this.props.at && this.state.e) this.setState({ e: null }); } render() { return this.state.e ? <main className="drop"><div className="dropbox"><h1>This page broke</h1><p>Your progress is safe. Reload, or open another page from the bar above.</p><p className="hint">{String(this.state.e.message || this.state.e)}</p><Btn go onClick={() => location.reload()}>Reload</Btn></div></main> : this.props.children; } }
function App() {
  const [at, a, b] = useRoute(); usePlayer();
  // count practice minutes: the tab is visible and something was played or pressed in the last two minutes
  useEffect(() => { let last = 0; const mark = () => last = Date.now(); for (const e of ['pointerdown', 'keydown']) addEventListener(e, mark); const t = setInterval(() => { if (player.on || ear.level > 0.01) mark(); if (!document.hidden && Date.now() - last < 120000) save(s => ({ days: { ...s.days, [today()]: (s.days[today()] || 0) + 1 } })); }, 60000); return () => { clearInterval(t); for (const e of ['pointerdown', 'keydown']) removeEventListener(e, mark); }; }, []);
  useEffect(() => { document.title = (NAV.find(n => n[0] === at)?.[1] ? NAV.find(n => n[0] === at)[1] + ' | ' : '') + 'Riffbook'; }, [at]);
  return <><Bar at={at} /><Safe at={[at, a, b].join('/')}>{at === 'guitar' || at === 'music' ? a ? <Reader key={a} book={at} id={a} pg={b === undefined ? undefined : +b} /> : <BookMap book={at} /> : at === 'songs' ? <Songs id={a} /> : at === 'make' ? <Make /> : at === 'simulator' ? <Simulator /> : at === 'tools' ? <Tools id={a} /> : <Home />}</Safe></>;
}
document.fonts.load('40px "Bowlby One"').finally(() => createRoot(document.getElementById('app')).render(<App />));
window.RB = { stage, player, A, S, ear, go, saved, BOOKS, SONGS, songScore, Player, chordFit, parseChord, ...O }; // handle for tests and the curious
