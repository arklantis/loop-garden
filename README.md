# Loop Garden

A browser-based music sketchpad: hum a melody, play your computer keyboard, draw notes, or generate an arrangement and edit it. **Experimental prototype**, with English as the default and a Traditional Chinese language switch. Your language choice is remembered on this browser.

**[Try it in your browser](https://arklantis.github.io/loop-garden/)** (no install or account needed)

![Loop Garden editor](docs/screenshot.png)

## Run locally

Install Node.js 18 or later, then:

```sh
git clone https://github.com/arklantis/loop-garden.git
cd loop-garden
npm start
```

Open http://127.0.0.1:8766/ . No dependency installation, API key or account is required. Click a piano key or Try example to start. The local server must stay running while you use the app.

This is a static browser app. You can also serve these files from a remote static host; microphone access requires HTTPS (localhost is allowed for development). The included server deliberately listens only on localhost and is a development helper, not a public hosting server. The [hosted version](https://arklantis.github.io/loop-garden/) is served by GitHub Pages from the `main` branch.

## Make a loop

1. **Keyboard** opens with a blank score. Click the piano or type A S D F G H J for C through B. W E T Y U play black keys. Z and X move the octave. Use Rest or change the step length. To fix a note, select its chip and play its replacement. Live recording keeps your performed timing and simultaneous notes.
2. Choose a style, mood, tempo and 2, 4 or 8 bars. **New rhythm** (the default) keeps your notes in order and rearranges beat positions, lengths and rests before writing the backing. Simultaneous notes stay together. **Keep melody** repeats your original keyboard phrase in whole bars, including the final rest. Turn off **Repeat phrase** in Advanced to hear it only once. **Develop** preserves the notes you entered and writes responses, a variation and a turnaround in the following bars. Leave at least one bar free and unlock a recorded or imported melody before developing it. **Scale** composes from the allowed notes instead.
3. **Generate loop** plays the highest-ranked arrangement. Use **A / B / C** to compare up to three distinct takes at the same position. Editing notes, locking tracks or loading a project dismisses the alternatives. Saving and exporting use the selected take. **Regenerate** draws a fresh seed and tries to avoid repeating the previous opening rhythm. **New backing** keeps the melody of the current take, including its timing. For repeatable results, enable **Use a fixed seed** in Advanced or enter a seed manually. Lock the tracks you want to keep. Use the chord menus above the timeline to change just one section and its unlocked bass. Click any lane to edit individual notes, regenerate that part, or audition it alone. Mute and volume affect the running mix. Undo and redo retain up to 50 changes during the session.
4. In the editor select a note or set the beat range for velocity, accents and phrasing. Guitar strums stagger attacks, and supported strings can switch between recorded arco and pizzicato samples. Legato, tenuto, staccato and swells use timing and gain on the existing Web Audio sounds. This browser app does not host native VST plug-ins.
5. **Export → WAV · Seamless loop** renders one cycle and wraps effect tails into its beginning. Other audio exports retain a three-second tail. **Project → Save project JSON** preserves the editable score and mix. Use the same project menu to reopen it.

## Arranging a game loop

Try C4, E4 and G4 at 96 BPM with **Develop** and eight bars. Compare Village, Chapel, Standoff, Battle and Farewell in the mood menu. Uncheck **Keep instruments** in Advanced to let the scene assign instruments to unlocked tracks. Leave it on to compare rhythm and harmony with the same sounds. A key suggestion appears when another major or minor key fits at least three different pitches better. Accepting it leaves existing note pitches intact.

The local rule-based arranger builds six candidates, scores melody fit, repetition, register movement and the return to the first bar, then keeps different takes when available. Rhythm density and rests affect the backing even with a fixed melody. A short theme can fit more than one harmony. Use the chord menus or the piano roll to correct a choice. The original phrase and melody mode are saved in the project, not the rejected takes.

**Balance instrument levels** compensates for uneven sample levels and slow attacks at playback and export. It defaults to on for new projects and off when opening older JSON files. The original samples, note velocities and mixer faders are preserved.

## What you can do

- Choose microphone, computer keyboard, mouse, automatic generation, music-file import or AI copy/paste input. The note editor remains available after transcription.
- Edit four tracks: melody, chord accompaniment, bass and rhythm. Lock tracks while regenerating the others.
- Choose major or natural minor keys, 2/4/8 bars in 4/4, seven style directions, mood, tempo and a repeatable random seed.
- Use sampled piano, guitar, orchestral solo/section instruments, synthesizers, drums and explicitly labelled synthetic Chinese-instrument approximations.
- Draw notes, drag their duration, use exact duration buttons down to sixteenth notes, and use the context menu. Physical computer keys act like piano keys.
- Use available bowed/plucked string articulations, guitar voicings, strums, arpeggios, panning, delay and reverb.
- Save/open the complete Loop Garden JSON project. Copy an arrangement request to your preferred AI and paste its JSON response back; there is no built-in AI service or subscription integration.

## Import and export

| Format | Import | Export |
| --- | --- | --- |
| Loop Garden JSON | Complete project; pasted JSON or JSON/text file | Complete editable project |
| MIDI | Type 0/1, fixed tempo; choose a fragment and map up to four parts | Type 1, tempo/key metadata, approximate General MIDI programs |
| MusicXML | Uncompressed score-partwise XML; selected parts and fragment | Four-part score with notes, rests and ties |
| WAV / MP3 | Audio transcription, not recovery of the original project | Stereo audio rendered with the app's sounds and effects |
| Other browser-decodable audio | OGG/M4A/AAC/FLAC/WebM when supported by your browser | No |

## Current limits

- Humming works best with one clear voice and no accompaniment. Beatbox recognition is a rough onset classifier. Transcription can make pitch/timing mistakes; review the notes. Audio input is limited to 45 seconds / 30 MB.
- Mixed songs cannot be separated into a complete score or stems. Tempo is not automatically recovered from audio.
- Fixed four tracks, 4/4 meter, 2/4/8 bars and 50–180 BPM. This is a short-phrase tool, not a complete DAW.
- MIDI tempo changes, SMPTE timing and type 2 files are unsupported. Compressed MXL and MusicXML repeats/layout are unsupported. Score imports are limited to 5 MB.
- MIDI/MusicXML do not preserve the app's sample sound or full effects. Keep JSON for the most faithful editable project.
- Loop WAV targets a whole number of frames at 44.1 kHz. It wraps up to eight seconds of release and effect tails. MP3 and normal WAV include a three-second tail.
- Sparse samples are transposed across notes. Chinese instruments and vowels are approximations, not authentic recordings or a real choir.
- No Mercury command interpreter is included.

## Privacy and saved work

Recording, transcription, imported files, synthesis and encoding run in your browser. The app does not upload recordings or call an AI API. Microphone access asks for browser permission. Export your project JSON to keep a durable copy; the language setting is stored locally. Files pasted into an external AI are subject to that service's own policies.

## Development

Plain HTML, CSS and JavaScript; no build step. Run `npm run check` for JavaScript syntax checks and `npm test` for arrangement, chord-editing, track-lock and articulation tests. Test changes in a browser, including playback, both languages and a project save/open round trip.

Start with `app.js` (project/audio engine), `arrangement.js` (phrase development, scenes, scoring), `genres.js` (harmony, voicing and rhythm), `piano-roll.js` (editing), `hum.js` and `pitch-worker.js` (transcription), `importers.js` / `exporters.js` (interchange), and `i18n.js` / `i18n-en.js` (language presentation). Original UI source strings are Traditional Chinese; the English presentation layer also translates dynamically generated controls.

Bug reports and pull requests are welcome. Include browser/version, steps, expected/actual behavior and a small non-private project file if relevant. Do not contribute samples without documented redistribution rights.

## License

Original Loop Garden code: [MIT](LICENSE). Bundled samples and the MP3 encoder retain their respective **CC BY 3.0, CC0 and LGPL** licenses. See [third-party notices](THIRD_PARTY_NOTICES.md) and [sound provenance](SOURCES.md). Attribution requirements can also matter when you distribute audio made with the samples.
