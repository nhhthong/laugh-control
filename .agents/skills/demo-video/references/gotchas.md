# Demo Video Gotchas & Voice Reference

## Playwright & Recording
- **Playwright bundled ffmpeg**: `recordVideo` requires Playwright's own ffmpeg binary even when `/usr/bin/ffmpeg` is installed. Run `npx playwright-core install ffmpeg` inside `$SCRATCH` before first recording.
- **Persistent login profile**: Always use `chromium.launchPersistentContext("$SCRATCH/chrome-profile", { headless: false, executablePath: '/usr/bin/google-chrome', ... })`. The user signs in once; all subsequent re-takes skip login automatically.
- **Iframe-first exact selectors**: In embedded platforms (Jira Forge, etc.), always search subframes before `mainFrame` and use `{ exact: true }` on short button names like `Open` so Playwright does not click host shell buttons (`Open sidebar`).
- **Scroll before visibility check**: Check `await loc.count() > 0`, call `await loc.scrollIntoViewIfNeeded()`, wait ~120ms, then check `isVisible()` and `boundingBox()`.
- **Clean frame start**: Dismiss cookie/telemetry banners *before* recording `timeline.demoStartMs` so `render-video.mjs` trims them out completely.

## TTS Providers
- **`edge-tts` rate limiting**: Parallel WebSocket requests frequently fail with `ConnectionClosedBeforeAudio (1006)`. Synthesize beats **sequentially** with ~250ms spacing and 4x retry backoff.
- **ElevenLabs Free plan API (`HTTP 402`)**: Community Voice Library IDs return `paid_plan_required` over the API on Free accounts. Use ElevenLabs **premade** voices:

| Voice | ID | Style |
|---|---|---|
| Brian | `nPczCjzI2devNBz1zQrb` | American male, deep, calm, executive narrator |
| Liam | `TX3LPaxmHKxFdv7VOQHJ` | American male, young, crisp, modern SaaS |
| Adam | `pNInz6obpgDQGcFmaJgB` | American male, clear, authoritative |
| Chris | `iP95p4xoKVk53GoZ742B` | American male, casual, conversational |
| Eric | `cjVigY5qzO86Huf0OWal` | American male, friendly, energetic |
| Daniel | `onwK4e9ZLuTAKqWW03F9` | British male, polished, authoritative |
| George | `JBFqnCBsd6RMkjVDRZzb` | British male, warm storyteller |

## Pacing & Audio Mixing
- **Speech rate**: `edge-tts` works best at `-5%` to `0%`; ElevenLabs `eleven_multilingual_v2` works best at `speed: 0.95–0.98`.
- **Breathing room**: Add `+850ms` to `+950ms` after each beat's `durationMs` so viewers can read transitions without feeling rushed.
- **No volume drop in `amix`**: Always pass `normalize=0` to `amix` followed by `alimiter=limit=0.95`; otherwise `ffmpeg` divides audio volume by the number of inputs (making 30+ beat/click inputs nearly silent).
