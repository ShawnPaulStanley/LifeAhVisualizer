# Life Ah Visualizer — Retro CD Player & Audio Visualizer

A browser-based late-1990s Windows 95 CD Player and Web Audio visualizer with real-time appearance customization and client-side MP4 video export.

## Features

- **Authentic Windows 95 Interface**: Classic `#C0C0C0` 3D raised/sunken bevels, blue gradient title bar, `Disc` / `View` / `Options` / `Help` menus, Pixelated MS Sans Serif typography, vertical volume slider with tick marks & `Mute` checkbox, 8-button transport deck, and 3-pane `Length / Track / Remaining` status bar.
- **Real Web Audio API Player**:
  - Load local `.mp3` and `.wav` files (click `Open MP3 / WAV...`, `Disc → Open Audio File...`, the Eject button, or drag and drop onto the window).
  - Automatic metadata & artwork extraction (ID3v2.2/2.3/2.4 text tags + `APIC` embedded album art, ID3v1 fallback, WAV `RIFF LIST/INFO` chunks, and filename fallback).
  - Play, Pause, Stop, Restart/Rewind/Forward/Next, Progress Bar seek, Vertical Volume slider, Mute toggle, and keyboard shortcuts (`Space`, `S`, `←`/`→`, `↑`/`↓`, `M`, `O`, `F`).
- **Synchronized Visualizations**:
  - Horizontal oscilloscope waveform inside the black LCD behind the upright pixel timer (`AnalyserNode` time-domain data).
  - Pixelated vertical LED equalizer (`AnalyserNode` frequency spectrum with logarithmic bands and peak hold caps).
- **Synced Dino Runner Loop**: Classic Chrome T-Rex endless runner loop below the seek bar (runs and auto-jumps deterministically in sync with audio playback and MP4 export, with Classic or Theme-matched styling).
- **Customization & 5 Preset Themes**:
  - Presets: **Classic Windows 95** (default), **Windows 98**, **Retro Green Terminal**, **Pink LCD**, and **Dark CRT**.
  - Live editing for window title, artist, track title, description/album, custom album artwork, custom desktop background image (`Cover`, `Contain`, `Stretch`, `Win95 Tile`), palette colors, font styles, waveform thickness/height, equalizer bars/height, deck size, and animation intensity.
- **Fast Client-Side MP4 Export (`[ RENDER VIDEO ]`)**:
  - Shared `VideoRenderer` canvas engine with static-layer & sprite caching ensures the exported video matches the live preview while keeping render times fast.
  - Exports real `1920×1080 (1080p)` or `1280×720 (720p Fast)` at **30 FPS or 60 FPS** H.264 (`avc1`) + AAC (`mp4a.40.2`) `.mp4` files using hardware-preferred WebCodecs + `mp4-muxer` (with local FFmpeg.wasm fallback when needed) and validates MP4 box integrity (`ftyp`, `moov`, `mdat`, video + audio tracks) before offering download.

## Launch Instructions

### One-Click Launch (Windows)
Double-click [`Start Life Ah Visualizer.bat`](Start%20Life%20Ah%20Visualizer.bat) in the project folder. It checks for Node.js, installs dependencies automatically if needed, starts the server, and opens Life Ah Visualizer in your default browser.

### Development Server
```bash
npm install
npm run dev
```

### Production Build & Preview
```bash
npm run build
npm run preview
```

### Run Automated Tests
```bash
npm test
```

### Deploy to Vercel
This repository includes [`vercel.json`](vercel.json) and automatic FFmpeg.wasm asset copying during `npm install` and `npm run build`.
1. Import **`ShawnPaulStanley/LifeAhVisualizer`** in Vercel.
2. Keep the detected **Vite** preset (`Build Command`: `npm run build`, `Output Directory`: `dist`).
3. Deploy — the app runs 100% client-side over HTTPS.
