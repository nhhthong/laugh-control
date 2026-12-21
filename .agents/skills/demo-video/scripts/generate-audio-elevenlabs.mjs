import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const ROOT = process.env.SCRATCH_DIR || process.cwd();
const AUDIO_DIR = path.join(ROOT, 'audio');
const ENV_PATH = path.join(ROOT, '.env');
fs.mkdirSync(AUDIO_DIR, { recursive: true });

function loadApiKey() {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY.trim();
  if (!fs.existsSync(ENV_PATH)) {
    throw new Error(`Missing ${ENV_PATH} with ELEVENLABS_API_KEY`);
  }
  const raw = fs.readFileSync(ENV_PATH, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?ELEVENLABS_API_KEY\s*=\s*(.+?)\s*$/);
    if (m) return m[1].replace(/^['"]|['"]$/g, '').trim();
  }
  throw new Error('ELEVENLABS_API_KEY not found in .env');
}

const API_KEY = loadApiKey();
const VOICE_ID = process.env.ELEVENLABS_VOICE_ID || 'nPczCjzI2devNBz1zQrb';
const MODEL_ID = process.env.ELEVENLABS_MODEL_ID || 'eleven_multilingual_v2';
const SPEED = Number(process.env.ELEVENLABS_SPEED || 0.96);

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

async function synthesizeBeat(beat) {
  const rawMp3 = path.join(AUDIO_DIR, `${beat.id}.mp3`);
  const wavOut = path.join(AUDIO_DIR, `${beat.id}.wav`);

  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': API_KEY,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text: beat.text,
        model_id: MODEL_ID,
        voice_settings: {
          stability: 0.55,
          similarity_boost: 0.78,
          style: 0.2,
          use_speaker_boost: true,
          speed: SPEED,
        },
      }),
    }
  );

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`ElevenLabs HTTP ${res.status} on ${beat.id}: ${errBody.slice(0, 300)}`);
  }

  fs.writeFileSync(rawMp3, Buffer.from(await res.arrayBuffer()));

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
  console.log(`Synthesizing ${beats.length} beats with ElevenLabs (${MODEL_ID}, voice=${VOICE_ID})...`);
  const results = [];
  for (const beat of beats) {
    const r = await synthesizeBeat(beat);
    results.push(r);
    console.log(`  ${r.id}: ${(r.durationMs / 1000).toFixed(2)}s`);
    await sleep(200);
  }
  const totalMs = results.reduce((sum, b) => sum + b.durationMs, 0);
  const manifest = { provider: 'elevenlabs', voiceId: VOICE_ID, modelId: MODEL_ID, totalAudioMs: totalMs, beats: results };
  fs.writeFileSync(path.join(AUDIO_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(`ElevenLabs done! ${results.length} beats. Total speech: ${(totalMs / 1000).toFixed(2)}s`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
