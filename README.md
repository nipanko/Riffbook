# Riffbook

**Learn electric guitar and music with a 3D guitar that plays, shows every finger, and listens to you.** Free, offline, no account.

![Riffbook home page](docs/home.png)

## Download

**Windows:** get `Riffbook-Setup-1.0.0.exe` from the [latest release](https://github.com/nipanko/Riffbook/releases/latest) and run it.
The installer is not code signed, so Windows may say "Windows protected your PC". Click **More info**, then **Run anyway**.

**Mac, Linux, or no install:** get `Riffbook.html` from the same page and open it in Chrome, Edge or Brave.

## What is inside

| | |
|---|---|
| **Guitar book** | 12 chapters, from naming the parts and tuning up to solos, styles and writing songs |
| **Music book** | 32 lessons: notes, rhythm, reading, scales, keys, chords |
| **Songs** | 24 songs, traditional tunes and originals, with tab and a backing band |
| **Make** | Pick a style and chords, click a riff on the neck, shape the drums, export WAV or MIDI |
| **Simulator** | Open Guitar Pro, MusicXML, MIDI, MP3 or WAV and see the strings, frets, fingers and chords |
| **Tools** | Tuner, metronome, amp sounds, chords, scales, ear training |

Every exercise has three modes. **Watch** shows you. **Wait for me** listens and stops on each note until you play it. **Play along** gives you a score.

![A chord lesson with the 3D hand](docs/chord.png)
![The simulator playing a file](docs/simulator.png)
![Making a song](docs/make.png)

## Good to know

- The microphone is used only inside the app. Nothing is recorded or sent anywhere; the app makes no network requests.
- Keep the amp gain low when the app checks chords. Distortion blurs the notes together.
- Listening was tested with a simulated guitar. If your real guitar is not heard well, please [open an issue](https://github.com/nipanko/Riffbook/issues).
- MIDI and tab files give exact notes. MP3 and WAV are an estimate; solo guitar works best.
- The 3D guitar is modelled on a Kadence Astroman (two single coils and a humbucker), but the lessons work for any six-string guitar in standard tuning.

## Build it yourself

Needs Node 22.

```
npm install
npm run build       # dist/Riffbook.html
npm test
npm run app         # needs Electron: npx install-electron
npm run installer   # release/Riffbook-Setup-1.0.0.exe (Windows)
```

Lessons are plain data in `src/content`. See [CONTENT.md](CONTENT.md) for the format.

## Credits

Made with 💖 by **nipanko (Tried Indie)**. Built with Claude Code.

Code is under the [MIT licence](LICENSE). Bundled packages keep their own licences, listed in [THIRD-PARTY.txt](THIRD-PARTY.txt). Not affiliated with or endorsed by Kadence; the name belongs to its owner.
