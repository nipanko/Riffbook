import g1 from './guitar-1.js'; import g2 from './guitar-2.js'; import g3 from './guitar-3.js'; import music from './music.js'; import songs from './songs.js';
// Page grounds. Kept apart from the finger colours, which only ever mean a finger.
export const GROUND = ['#ff5a1f', '#8fd3ff', '#c6e94f', '#b9a2ff', '#7fe3c0', '#ffb5a0'];
export const BOOKS = { guitar: { title: 'The guitar book', blurb: 'Twelve chapters, from plugging in to writing your own songs. Ten minutes a day beats two hours on Sunday.', chapters: [...g1, ...g2, ...g3] }, music: { title: 'The music book', blurb: 'What notes, rhythm, scales and chords really are. Read it beside the guitar book, one lesson for every two.', chapters: music } };
export const lessonsOf = b => BOOKS[b].chapters.flatMap((c, ci) => c.lessons.map(l => ({ ...l, ch: c.title, ci })));
export const SONGS = songs;
