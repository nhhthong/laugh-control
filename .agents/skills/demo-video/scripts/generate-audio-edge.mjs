import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const ROOT = process.env.SCRATCH_DIR || process.cwd();
const AUDIO_DIR = path.join(ROOT, 'audio');
fs.mkdirSync(AUDIO_DIR, { recursive: true });

const edgeTtsBin = fs.existsSync(path.join(ROOT, 'venv/bin/edge-tts'))
  ? path.join(ROOT, 'venv/bin/edge-tts')
  : 'edge-tts';

const VOICE = process.env.TTS_VOICE || 'en-US-GuyNeural';
const RATE = process.env.TTS_RATE || '-5%';

const beats = JSON.parse(fs.readFileSync(path.join(ROOT, 'beats.json'), 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function probeDurationMs(filePath) {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1',
    filePath,
  ]);
  return Math.round(parseFloat(stdout.trim()) * 1000);
}

async function generateClickSfx() {
  const clickPath = path.join(AUDIO_DIR, 'click.wav');
  await execFileAsync('ffmpeg', [
    '-y',
    '-f', 'lavfi',
    '-i', 'sine=frequency=1100:duration=0.032',
    '-af', 'afade=t=in:st=0:d=0.003,afade=t=out:st=0.008:d=0.024,highpass=f=400,lowpass=f=2400,volume=0.22',
    '-ar', '48000',
    '-ac', '2',
    clickPath,
  ]);
  return clickPath;
}

async function generateBeat(beat) {
  const rawMp3 = path.join(AUDIO_DIR, `${beat.id}.mp3`);
  const wavOut = path.join(AUDIO_DIR, `${beat.id}.wav`);

  let lastErr;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      await execFileAsync(edgeTtsBin, [
        '--voice', VOICE,
        '--rate', RATE,
        '--text', beat.text,
        '--write-media', rawMp3,
      ]);
      lastErr = null;
      break;
    } catch (err) {
      lastErr = err;
      await sleep(800 * attempt);
    }
  }
  if (lastErr) throw lastErr;

  await execFileAsync('ffmpeg', [
    '-y',
    '-i', rawMp3,
    '-af', 'silenceremove=start_periods=1:start_silence=0.04:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_silence=0.08:start_threshold=-45dB,areverse',
    '-ar', '48000',
    '-ac', '2',
    wavOut,
  ]);
  const durationMs = await probeDurationMs(wavOut);
  return { ...beat, wavPath: wavOut, durationMs };
}

async function main() {
  await generateClickSfx();
  const results = [];
  for (const beat of beats) {
    const r = await generateBeat(beat);
    results.push(r);
    console.log(`  ${r.id}: ${(r.durationMs / 1000).toFixed(2)}s`);
    await sleep(250);
  }
  const totalMs = results.reduce((sum, b) => sum + b.durationMs, 0);
  const manifest = { provider: 'edge-tts', voice: VOICE, rate: RATE, totalAudioMs: totalMs, beats: results };
  fs.writeFileSync(path.join(AUDIO_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(`edge-tts done! ${results.length} beats. Total speech: ${(totalMs / 1000).toFixed(2)}s`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
