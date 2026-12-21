---
name: demo-video
description: Produce a synced 1080p product demo MP4 using Playwright (smooth SVG cursor, click ripple, gentle zoom-in), TTS voiceover (edge-tts or ElevenLabs API), subtle click SFX, and ffmpeg. Use when asked to record, narrate, or regenerate a web app demo video.
---

Produce a tight, synced 1920x1080 demo video (`.mp4`) where every UI action, zoom-in, and click sound aligns to the millisecond with its voiceover beat.

Keep all temporary artifacts (audio, raw WebM, Chrome profile, scripts) in `<appDataDir>/brain/<conversation-id>/scratch/demo-video/` so the target git repository stays clean.

## Workflow

### 1. Lock the beat-by-beat storyboard first
Draft a numbered beat table (`B01`..`Bnn`) mapping each short spoken sentence to one concrete UI action (`cursor target`, `zoom 1.16x`, `click + SFX`, expected state). Present it to the user and get confirmation before generating audio or recording.
- **Done when:** user approves the beats, voice gender/language, and TTS provider (`edge-tts` free vs. ElevenLabs API).

### 2. Prepare the scratch toolchain
Run once per session in `$SCRATCH`:
- Verify `/usr/bin/ffmpeg`, `/usr/bin/ffprobe`, and `/usr/bin/google-chrome`.
- Initialize `$SCRATCH/package.json` and install `playwright-core` plus Playwright's bundled recorder binary (`npx playwright-core install ffmpeg`).
- For `edge-tts`: create `$SCRATCH/venv` and `pip install edge-tts`.
- For ElevenLabs: ask the user to store `ELEVENLABS_API_KEY=sk_...` in `$SCRATCH/.env` (never echo the key).
- **Done when:** `playwright-core`, Playwright's `ffmpeg`, and the chosen TTS provider are ready.

### 3. Synthesize per-beat voiceover + click SFX
Write `$SCRATCH/beats.json` (`[{ id, scene, text }]`) and run the matching bundled script from this skill's `scripts/` folder with `SCRATCH_DIR="$SCRATCH"`:
- Free neural TTS: `node .agents/skills/demo-video/scripts/generate-audio-edge.mjs` (default `en-US-GuyNeural`, `TTS_RATE="-5%"`).
- ElevenLabs studio TTS: `node .agents/skills/demo-video/scripts/generate-audio-elevenlabs.mjs` (default `nPczCjzI2devNBz1zQrb` Brian, or `ELEVENLABS_VOICE_ID=TX3LPaxmHKxFdv7VOQHJ` Liam).
- Both scripts synthesize a 32ms tactile `audio/click.wav`, trim silence into 48kHz stereo WAVs, and write exact millisecond durations to `audio/manifest.json`.
- **Done when:** `audio/manifest.json` lists every beat with non-zero `durationMs` and `audio/click.wav` exists.

### 4. Record the synced live walkthrough
Write `$SCRATCH/record-demo.mjs` using `chromium.launchPersistentContext` (`$SCRATCH/chrome-profile`, `headless: false`, `viewport: { width: 1920, height: 1080 }`, `recordVideo` at `1920x1080`):
- Wait for the app's ready marker (allowing up to 3 minutes on first run if the user must sign in; subsequent runs reuse `chrome-profile` with zero login).
- Dismiss cookie/consent banners **before** capturing `demoStartMs`.
- Inject the top-level visual overlay (`#lc-demo-cursor` SVG pointer with cubic-bezier easing, `.lc-demo-ripple` ring, and `document.documentElement` CSS `scale(1.16)` transform centered on the target).
- For each beat in `audio/manifest.json`: run its UI action (`smoothZoomClick` logs exact `tsMs` into `timeline.clicks`), then hold until `beat.durationMs + 950` ms (relaxed pacing) so voice and visuals stay locked.
- Save `$SCRATCH/timeline.json` with `recordingOriginMs`, `demoStartMs`, `demoEndMs`, `rawVideoPath`, `beats`, and `clicks`.
- **Done when:** `record-demo.mjs` exits 0 with zero missing-target `[WARN]` lines and writes `timeline.json`.

### 5. Mix audio, click SFX, and render 1080p MP4
Run `SCRATCH_DIR="$SCRATCH" OUT_MP4="<output-path>.mp4" node .agents/skills/demo-video/scripts/render-video.mjs`.
- Trims login/setup before `demoStartMs`, mixes all beat WAVs and click WAVs via `adelay` + `amix=normalize=0` + `alimiter`, scales to `1920x1080` 30fps (`libx264 -crf 20`, `aac 192k`, `+faststart`) with subtle fade-in/out.
- **Done when:** `ffprobe` confirms both `video` (`1920x1080`) and `audio` streams and duration meets the target limit.

### 6. Visually inspect keyframes before handoff
Extract 4–6 representative frames across the MP4 (`ffmpeg -ss <sec> -i <mp4> -frames:v 1`) and inspect them with `read_file`. Fix any missed clicks, leftover banners, or clipped layouts and re-record (no re-login needed) before delivering the file.
- **Done when:** every inspected frame matches its beat cleanly.

## Reference
- Common runtime pitfalls, selector patterns, and ElevenLabs Free-tier premade voice IDs: [`references/gotchas.md`](references/gotchas.md).
