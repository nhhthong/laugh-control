import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const ROOT = process.env.SCRATCH_DIR || process.cwd();
const OUT_MP4 = process.env.OUT_MP4 || path.join(ROOT, 'demo.mp4');

async function main() {
  const timeline = JSON.parse(fs.readFileSync(path.join(ROOT, 'timeline.json'), 'utf8'));
  const audioManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'audio/manifest.json'), 'utf8'));
  const clickWav = path.join(ROOT, 'audio/click.wav');
  const beatWavMap = Object.fromEntries(audioManifest.beats.map((b) => [b.id, b.wavPath]));

  const startSec = Math.max(0, timeline.demoStartMs / 1000);
  const totalDurSec = Math.max(1, (timeline.demoEndMs - timeline.demoStartMs) / 1000);

  const args = ['-y', '-ss', startSec.toFixed(3), '-t', totalDurSec.toFixed(3), '-i', timeline.rawVideoPath];
  const filterParts = [];
  const mixLabels = [];
  let idx = 1;

  for (const beat of timeline.beats) {
    const wavPath = beatWavMap[beat.id];
    const relStartMs = Math.max(0, Math.round(beat.startMs - timeline.demoStartMs));
    args.push('-i', wavPath);
    filterParts.push(`[${idx}:a]adelay=${relStartMs}|${relStartMs},volume=1.0[b${idx}]`);
    mixLabels.push(`[b${idx}]`);
    idx++;
  }

  for (const click of timeline.clicks) {
    const relMs = Math.round(click.tsMs - timeline.demoStartMs);
    if (relMs < 0 || relMs > totalDurSec * 1000) continue;
    args.push('-i', clickWav);
    filterParts.push(`[${idx}:a]adelay=${relMs}|${relMs},volume=0.85[c${idx}]`);
    mixLabels.push(`[c${idx}]`);
    idx++;
  }

  filterParts.push(
    `${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=longest:dropout_transition=0:normalize=0,alimiter=limit=0.95[aout]`
  );
  const fadeOutStart = Math.max(0, totalDurSec - 0.5).toFixed(2);
  filterParts.push(
    `[0:v]scale=1920:1080:flags=lanczos,fps=30,fade=t=in:st=0:d=0.35,fade=t=out:st=${fadeOutStart}:d=0.5[vout]`
  );

  args.push(
    '-filter_complex', filterParts.join(';'),
    '-map', '[vout]',
    '-map', '[aout]',
    '-c:v', 'libx264',
    '-preset', 'medium',
    '-crf', '20',
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-movflags', '+faststart',
    '-shortest',
    OUT_MP4
  );

  console.log(`Rendering 1080p MP4 (${totalDurSec.toFixed(2)}s, ${timeline.beats.length} beats, ${timeline.clicks.length} clicks)...`);
  await execFileAsync('ffmpeg', args, { maxBuffer: 10 * 1024 * 1024 });

  const { stdout } = await execFileAsync('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration,size:stream=codec_type,width,height',
    '-of', 'json',
    OUT_MP4,
  ]);
  console.log('Rendered successfully:', OUT_MP4);
  console.log(stdout);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
