# Writing lessons for Riffbook

The reader is an adult beginner in India who just bought a **Kadence Astroman** (black, double-cutaway "super strat" body, 22 frets, 25.5" scale, 43 mm nut, two single-coil pickups + bridge humbucker, 5-way switch, 1 volume + 2 tone knobs, synchronized tremolo with arm, 6-in-line tuners on the thick-string side, strings .010-.046) and a **Kadence ME20** 20 W amp (knobs: Gain, Master Volume, Bass, Mid, Treble; a Boost; headphone out). Box also has strap, picks, cable, spare strings, gig bag. Goal: go from zero to playing, understanding and making any music.

**Voice:** simple English, short sentences, second person, warm and direct, one idea per page. They read from a metre away with a guitar on their lap: **at most 65 words in `t`**. Say what to do, what it should feel and sound like, and the usual mistake. No hype, no filler, no emoji, no em dashes, no "Let's dive in". Explain every new word the first time. Never repeat the heading in the text. Numbers of strings: 1 = thin high E, 6 = thick low E.

## File shape
`export default [chapter, ...]` (plain JS, no imports).
```js
{ id: 'g1', title: 'Meet your Astroman', blurb: 'One line: what you can do after this chapter.', lessons: [
  { id: 'g1-1', title: 'Parts of the guitar', mins: 5, goal: 'You can name and find every part.', pages: [ PAGE, PAGE, ... ] } ] }
```
## PAGE
`{ h: 'Short heading', t: 'Text', tip?: 'One practical tip', cam?, look?, board?, do? }`
- `t`: paragraphs split by `\n\n`; lines starting `- ` make a list; `**bold**`; `[[6:3]]` is a tappable note (string:fret) that plays and shows on the 3D guitar; `[[Em]]` is a tappable chord. Use them a lot.
- `cam`: 'full' 'neck' 'nut' (frets 0-4) 'middle' (frets 4-9) 'high' (frets 10-22) 'headstock' 'body' 'pickups' 'bridge' 'controls' 'player' (looking down, as you play) 'back', or `[fromFret, toFret]`.
- `look` (what the 3D guitar shows): `{ glow: [parts], labels: [{part, text}], notes: [{s, f, g?, label?}], chord: 'Em', scale: {root:'A', type:'minorPentatonic', from:5, to:8, strings?:[..]} }` (any one or a mix). Parts: headstock tuners nut neck fretboard frets dots strings body pickguard neckPickup middlePickup bridgePickup bridge arm volume tone1 tone2 switch jack strap neckPlate tremCover.
- `board` (music book only: a 2D board shown instead of the guitar): `{k:'piano', notes:[60,64,67], labels:true}` (midi, 60 = middle C) · `{k:'staff', notes:['E4','G4','B4']}` (treble clef, written pitch; add `clef:'bass'` if needed) · `{k:'wave', a:110, b?:220}` (sound waves in Hz, tappable) · `{k:'circle', key:'C'}` (circle of fifths) · `{k:'rhythm', pattern:'q e e q q', sig:[4,4], bpm:80}` (moving beat wheel) · `{k:'stack', root:'C', q:'maj7'}` (chord built note by note).
- `do` (one activity per page):
  - `{k:'play', riff:'e 6:0 6:0 6:3 6:0', bpm:70, back?:{style:'rock', chords:'Em:4 G:4'}, tone?:'clean'|'crunch'|'lead'|'metal'|'blues'|'funk', switch?:1..5}` app demonstrates, slows down, loops, then listens to the learner.
  - `{k:'chord', chord:'Em'}` play it, the mic checks it.
  - `{k:'changes', chords:['Em','Am'], bpm:60, beats:4}` chord-change trainer.
  - `{k:'strum', chord:'Em', pattern:'D-DU-UDU', bpm:70}` 8 slots = one bar of eighths (D down, U up, - miss, X muted hit). 16 slots = sixteenths.
  - `{k:'quiz', q, a:['..','..','..'], c:0, why:'One sentence.'}` (c = index of the right answer; vary it)
  - `{k:'find', q:'Find every A on strings 6 and 5', note:'A', strings:[6,5], max:12}` learner clicks frets.
  - `{k:'tap', pattern:'q q e e q', bpm:70}` tap the rhythm on the space bar.
  - `{k:'ear', mode:'interval'|'chord'|'scale'|'updown', set:[...], n:6}` sets: interval = semitones e.g. [4,7,12]; chord = qualities e.g. ['','m','7']; scale = types e.g. ['major','minor']; updown needs no set.
  - `{k:'jam', style:'blues', chords:'A7:16 D7:8 A7:8 E7:4 D7:4 A7:8', scale:{root:'A',type:'blues'}, bpm:90}` backing track to improvise over, scale shown on the neck.
  - `{k:'tool', tool:'tuner'|'metronome'|'amp'|'chords'|'scales'|'ear'|'make'|'simulator'}` opens that tool in the page.
  - `{k:'check', items:['..','..']}` honest self-check list.

## Riff text
Space separated. Length tokens stay on until changed: `w h q e s` (whole, half, quarter, eighth, sixteenth), dotted `h. q. e.`, triplets `qt et st`. Notes `string:fret`. `+` joins notes played together `6:0+5:2+4:2`. `[Em]` strums a whole chord down, `[Em]^` up, `[E5]m` palm muted. `r` rest, `-` hold the last note for one more length, `|` bar line. **Every bar must add up exactly** (4 beats unless `sig` is given on the activity, e.g. `sig:[3,4]`). The last `|` is optional.
After the fret, in this order: `.1`-`.4` finger, then one of `h` hammer-on `p` pull-off `s` slide into `b` full bend `b1` half bend, then `~` vibrato, then `m` palm mute, then `*` natural harmonic. `5:x` = dead note. Example: `e 5:5 5:7h 4:5 4:7b q 4:7~ 5:5.1m`.
Riffs: 1 to 4 bars, must sound good and be playable at the level taught. Original or public domain only, never a riff from a copyrighted song (you may name famous songs as listening suggestions).

## Values the checker accepts
Chord names: root + one of: (nothing) m 5 7 maj7 m7 sus2 sus4 add9 6 m6 9 m9 dim aug m7b5 dim7 7#9; slash chords only D/F# G/B C/G.
Scale types: major minor minorPentatonic majorPentatonic blues dorian phrygian lydian mixolydian locrian harmonicMinor melodicMinor phrygianDominant chromatic.
Backing styles: rock punk blues funk metal ballad reggae lofi waltz indie disco bossa. `chords:'Em:4 G:4'` = chord:beats.

Check your file: `node tools/check.mjs src/content/YOURFILE.js` and fix every line it prints until it says OK. Do not edit any other file.
