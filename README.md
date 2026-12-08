# FullDrums – Drum Machines 🥁

אפליקציית דפדפן לנגינה, עריכה, הקלטה והדפסה של מקצבי תופים, על גבי מערכת תופים אקוסטית וירטואלית בסטודיו ניאון.

A browser drum machine: play an acoustic kit from the computer keyboard, edit beats on a timeline, record, and translate both ways to printable drum notation.

## Run

```bash
npm install
```

```bash
npm run dev
```

Open the printed URL in Chrome / Edge / Firefox / Safari on a desktop.

```bash
npm test
```

```bash
npm run build
```

## Features

| # | Feature | Where |
|---|---------|-------|
| 1 | Live drum machine: Web Audio engine with a synthesized acoustic kit (19 drums, articulations, hi-hat choke) and a lookahead sequencer | `src/audio/` |
| 2 | Play from the keyboard. **Hold time = hit strength**: the hit sounds on key release, louder the longer you hold (full at 300 ms, then it fires automatically). Recorded hits are timed from the key press. Shift = accent, Alt = ghost | `src/input/useKeyboardDrums.ts`, `src/domain/timing.ts` |
| 3 | Key mapping per drum and articulation (layout-independent `KeyboardEvent.code`, so it works with a Hebrew keyboard layout too) + velocity sensitivity settings | `src/ui/KeyMappingDialog.tsx` |
| 4 | Acoustic kit view with the mapped keys on each piece; pieces glow when they're hit and show a "charging" ring while a key is held | `src/ui/DrumKit.tsx` |
| 5 | Step editor with one row per drum and articulations (right-click), velocity (drag), 1/8, 1/16, 1/32 and triplet grids, BPM, tap tempo, a visual metronome (beat lights and pendulum), time signature and bar count | `src/ui/StepGrid.tsx`, `src/ui/Transport.tsx`, `src/ui/Metronome.tsx` |
| 6 | Two-way translator between hits and drum notation (VexFlow). The score is editable: clicking the staff adds or removes notes, and the kit, grid and score always show the same rhythm | `src/notation/model.ts`, `src/notation/renderScore.ts`, `src/ui/ScoreView.tsx` |
| 7 | Desktop browser SPA (Vite, React, TypeScript), Hebrew RTL and English | |
| 8 | Print the score on A4 with a title, tempo and a drum legend (also works as "Save as PDF"). MIDI export | `src/notation/print.ts`, `src/notation/midi.ts` |
| 9b | Bars: add, insert before/after, duplicate or delete any bar from the step-editor bar header, the score (hover a bar, or right-click it), or the −/+ bar counter. Later bars shift and undo covers it | `src/domain/bars.ts`, `src/ui/BarTools.tsx` |
| 9 | REC button (count-in, overdub or replace, adjustable quantize) and a Play/Edit mode switch | `src/audio/Scheduler.ts` |
| 10 | Projects: autosave, rename, duplicate, archive and restore, delete, export and import JSON (stored in the browser's IndexedDB) | `src/ui/ProjectsDialog.tsx`, `src/storage/` |

## Shortcuts

- **Enter**: play / stop
- **Esc**: stop
- **Ctrl+Z / Ctrl+Y**: undo / redo
- Default keys: Space = kick, F/J = snare, G/H = closed hi-hat, T/Y = open hi-hat, C = hi-hat pedal, U/I/O = toms, L/; = floor toms, E = crash, P = ride, Q = china, R = splash. All keys can be remapped.

## Real drum samples (optional)

The kit is synthesized, so it works with no audio files. To use recorded samples, put audio files in `public/samples/` and add a `public/samples/manifest.json` that maps drum ids to file names:

```json
{ "kick": "kick.wav", "snare": "snare.wav", "hhClosed": "hh-closed.wav" }
```

Drum ids are listed in `src/domain/drums.ts`. Any drum without a sample keeps its synthesized sound.

## Live demo (GitHub Pages)

**https://yanayzag.github.io/FullDrumsApp/**

`.github/workflows/deploy.yml` builds, tests and publishes the app on every push. One-time setup: in the repository go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
