// The two storybooks: chapter map and page reader.
import { useEffect, useMemo, useRef, useState } from 'react';
import { go, save, saved, useSaved, useKey, Btn, Icon } from '../ui/kit.jsx';
import { StageView, frameFor } from '../ui/stage.jsx';
import { Deck } from '../ui/deck.jsx';
import { Board } from '../ui/boards.jsx';
import { Activity, deckFor } from '../ui/activities.jsx';
import { stage } from '../three/stage.js';
import { chordNotes, pretty } from '../core/theory.js';
import * as A from '../core/audio.js';
import { BOOKS, GROUND, lessonsOf } from '../content/index.js';

export function BookMap({ book }) {
  const { done, page } = useSaved(), B = BOOKS[book], all = lessonsOf(book), next = all.find(l => !done[l.id]) || all[0];
  return <main className="map" style={{ '--ground': GROUND[book === 'guitar' ? 0 : 3] }}><header className="maphead"><h1>{B.title}</h1><p>{B.blurb}</p><Btn go icon="next" onClick={() => go(book, next.id)}>{Object.keys(done).some(k => all.some(l => l.id === k)) || page[next.id] ? `Continue: ${next.title}` : `Start: ${next.title}`}</Btn></header>
    <ol className="chapters">{B.chapters.map((c, i) => { const n = c.lessons.filter(l => done[l.id]).length; return <li key={c.id} className="chapter" style={{ '--c': GROUND[i % GROUND.length] }}><div className="chead"><span className="cnum">{i + 1}</span><div><h2>{c.title}</h2><p>{c.blurb}</p></div><span className="cdone" aria-label={`${n} of ${c.lessons.length} done`}>{n}/{c.lessons.length}</span></div>
      <ol>{c.lessons.map(l => <li key={l.id}><button type="button" className={`lesson ${done[l.id] ? 'done' : ''} ${l.id === next.id ? 'next' : ''}`} onClick={() => go(book, l.id)}><span className="tickbox">{done[l.id] && <Icon n="tick" s={18} />}</span><span><b>{l.title}</b><small>{l.goal}</small></span><em>{l.mins} min</em></button></li>)}</ol></li>; })}</ol></main>;
}

/** Lesson text: bold, lists, and tappable [[6:3]] notes and [[Em]] chords. */
export function Rich({ t, onChip }) {
  const inline = s => s.split(/(\*\*[^*]+\*\*|\[\[[^\]]+\]\])/).map((x, i) => x.startsWith('**') ? <b key={i}>{x.slice(2, -2)}</b> : x.startsWith('[[') ? <Chip key={i} x={x.slice(2, -2)} onChip={onChip} /> : x);
  return t.split(/\n\n+/).map((p, i) => { const L = p.split('\n'); const li = L.filter(l => l.startsWith('- ')), txt = L.filter(l => !l.startsWith('- ')); return <div key={i}>{txt.length > 0 && <p>{inline(txt.join(' '))}</p>}{li.length > 0 && <ul>{li.map((l, j) => <li key={j}>{inline(l.slice(2))}</li>)}</ul>}</div>; });
}
function Chip({ x, onChip }) {
  const m = /^(\d):(\d+)$/.exec(x), press = () => { A.wake(); if (m) { const n = { s: +m[1], f: +m[2] }; stage.touch(n.s, n.f); onChip?.([{ ...n, color: '#ffc61a', label: n.f }]); } else { const ns = chordNotes(x); A.strum(ns, { dur: 2.8 }); ns.forEach((n, i) => setTimeout(() => stage.strike(n.s, n.f, 0.8), i * 14)); onChip?.(ns); } };
  return <button type="button" className="inchip" onClick={press} title="Hear it and see it">{m ? `string ${m[1]}, ${m[2] === '0' ? 'open' : 'fret ' + m[2]}` : pretty(x)}</button>;
}

export function Reader({ book, id, pg }) {
  const all = lessonsOf(book), i = all.findIndex(l => l.id === id), L = all[i]; if (!L) { go(book); return null; }
  const n = Math.max(0, Math.min(L.pages.length - 1, pg ?? saved().page[id] ?? 0)), P = L.pages[n], last = n === L.pages.length - 1, ground = GROUND[L.ci % GROUND.length], [proof, setProof] = useState({}), paper = useRef(null), nextL = all[i + 1];
  const deck = useMemo(() => P.do ? deckFor(P.do) : null, [id, n]), hasTool = P.do?.k === 'tool' || P.do?.k === 'find' || P.do?.k === 'changes';
  useEffect(() => { save(s => ({ page: { ...s.page, [id]: n }, last: [book, id] })); paper.current?.scrollTo(0, 0); }, [id, n]);
  useEffect(() => { if (P.do?.k === 'chord') { stage.show(chordNotes(P.do.chord)); } }, [id, n]);
  const turn = d => { if (d > 0 && last) { save(s => ({ done: { ...s.done, [id]: s.done[id] || Date.now() } })); if (nextL) go(book, nextL.id, 0); else go(book); } else if (n + d >= 0) go(book, id, n + d); };
  useKey(['ArrowRight', 'ArrowLeft', 'PageDown', 'PageUp'], k => turn(k === 'ArrowRight' || k === 'PageDown' ? 1 : -1), [id, n]);
  const chip = ns => { if (deck?.track) return; stage.show(ns); if (!hasTool) stage.setCam(frameFor(ns)); };
  const look = P.look || (P.do?.chord ? { chord: P.do.chord } : null);
  return <main className="reader" style={{ '--ground': ground }}>
    <article className="page" ref={paper} key={id + n}><div className="crumb"><button type="button" onClick={() => go(book)}>{L.ch}</button><span>{L.title}</span></div><h1>{P.h}</h1><div className="text"><Rich t={P.t} onChip={chip} /></div>{P.board && deck && <div className="inboard"><Board b={P.board} /></div>}
      {P.do && <Activity d={P.do} onProof={() => setProof(p => ({ ...p, [n]: true }))} />}{P.tip && <aside className="tip"><b>Tip</b> {P.tip}</aside>}{proof[n] && <p className="stamp" role="status"><Icon n="tick" s={20} /> Done</p>}</article>
    <section className="side">{P.board && !deck ? <div className="boardwrap" style={{ background: ground }}><Board b={P.board} /></div> : deck ? <Deck key={id + n} score={deck.score} track={deck.track} scale={deck.scale} names="note" ground={ground} loopAll={deck.loop} listen={deck.listen !== false} onProof={() => setProof(p => ({ ...p, [n]: true }))} /> : <StageView key={id + n} cam={P.cam} look={look} names={P.look?.scale ? 'note' : undefined} ground={ground} free={hasTool && P.do.tool !== 'metronome'} />}</section>
    <nav className="turn" aria-label="Pages"><Btn icon="prev" disabled={n === 0} onClick={() => turn(-1)}>Back</Btn><div className="dots">{L.pages.map((_, k) => <button key={k} type="button" aria-label={'Page ' + (k + 1)} aria-current={k === n ? 'page' : undefined} className={`${k === n ? 'on' : ''} ${k < n || saved().done[id] ? 'past' : ''}`} onClick={() => go(book, id, k)} />)}</div><Btn go onClick={() => turn(1)}>{last ? (nextL ? `Finish. Next: ${nextL.title}` : 'Finish the book') : 'Next page'}<Icon n="next" /></Btn></nav></main>;
}
