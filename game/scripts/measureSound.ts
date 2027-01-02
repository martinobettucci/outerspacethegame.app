/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
/** @verifies docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
/** Technical QA, separate from the keyboard/mouse game journey. Use
 * packages/server/node_modules/.bin/tsx scripts/measureSound.ts [proof-dir]
 * from game/. Only accept raw output made by proof/studio.ts in that run. */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { edgeQuality, profile, similarity } from '../packages/client/src/audio/lab/loopAudit';
import { weldLoop } from '../packages/client/src/audio/lab/weldLoop';
import { MasterMeter } from '../packages/client/src/audio/lab/masterMeter';
import { findSource } from '../packages/client/src/audio/lab/findSource';
const audio = resolve('packages/client/public/audio');
function pcm(args: string[]) {
  const data = execFileSync('ffmpeg', ['-v', 'error', '-nostdin', ...args, '-f', 'f32le', '-'], {
    maxBuffer: 24 * 1024 * 1024,
  });
  return new Float32Array(data.buffer, data.byteOffset, data.byteLength / 4);
}

function machines(codec='.ogg') {
  const machines = [];
  for (const dir of ['machine', 'ambience']) {
    for (const name of readdirSync(join(audio, dir)).filter((x) => x.endsWith(codec))) {
      const sample = pcm(['-i', join(audio, dir, name), '-ar', '48000', '-ac', '1']);
      const before = edgeQuality(sample);
      const changed = weldLoop([sample], 48000);
      const seam = edgeQuality(sample);
      const p = profile(sample);
      machines.push({ name, seam, before, changed, p });
    }
  }
  const pairs = [];
  for (const [i, a] of machines.entries())
    for (const b of machines.slice(i + 1)) {
      pairs.push({ a: a.name, b: b.name, likeness: similarity(a.p, b.p) });
    }
  pairs.sort((a, b) => b.likeness - a.likeness);
  return {
    sources: machines.length,
    pairs: pairs.length,
    closest: pairs.slice(0, 8),
    edges: machines.map(({ name, seam, before, changed }) => ({ name, before, changed, ...seam })),
  };
}

/** Measure the original capture in 100 ms blocks. No channel summing,
 * gain matching, resampling, clipping or trimming of the programme. */
function levels(path: string, start: number, seconds: number) {
  const meter = new MasterMeter();
  const file = readFileSync(path);
  const first = Math.round(start * 48000);
  const last = Math.min(Math.floor(file.byteLength / 8), first + Math.round(seconds * 48000));
  const left = new Float32Array(4800),
    right = new Float32Array(4800);
  for (let i = first; i < last; i += 4800) {
    const len = Math.min(4800, last - i);
    for (let n = 0; n < len; n++) {
      left[n] = file.readFloatLE((i + n) * 8);
      right[n] = file.readFloatLE((i + n) * 8 + 4);
    }
    meter.push(left.subarray(0, len), right.subarray(0, len));
  }
  return meter.summary();
}
function journey(dir: string) {
  const src = join(dir, 'stream.f32le');
  const data: { from: number; seconds: number; label: string }[] = JSON.parse(
    readFileSync(join(dir, 'parameters.json'), 'utf8'),
  );
  const out = [];
  const whole = levels(src, 0, Infinity);
  if (whole.clipped > 0 || whole.dbtp > 0) process.exitCode = 1;
  out.push({ label: 'aggregate', measurements: whole, top: [] });
  const samples = new Map<string, Float32Array>();
  for (const row of data) {
    if (
      !/^(0[2-6]-|market|construction|ashore|battle|after|watch|trade|firing|hangar|glide)/.test(row.label)
    )
      continue;
    const frame = pcm([
      '-f',
      'f32le',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-ss',
      String(row.from),
      '-t',
      String(row.seconds),
      '-i',
      src,
      '-ar',
      '8000',
    ]);
    const left = frame.filter((_, i) => !(i % 2)),
      right = frame.filter((_, i) => !!(i % 2));
    const matches = [];
    const primary = /^0[2-6]-/.test(row.label);
    const clips = primary
      ? ['ambience/telescope.ogg']
      : readdirSync(join(audio, 'program'))
          .filter((x) => x.endsWith('.ogg'))
          .map((s) => 'program/' + s);
    for (const name of clips) {
      const sample = samples.get(name) ?? pcm([
        '-i',
        join(audio, name),
        // The proof dish is staffed 7 of 10 at full working efficiency.
        // Match the source rate, leaving the recorded signal untouched.
        ...(primary ? ['-af', 'asetrate=' + Math.round(44100 * (0.86 + 0.16 * 0.7))] : []),
        '-ac',
        '1',
        '-ar',
        '8000',
      ]);
      samples.set(name, sample);
      const match = findSource(sample, left, right);
      matches.push({ name, ...match });
    }
    matches.sort((a, b) => b.confidence - a.confidence);
    out.push({
      label: row.label,
      measurements: levels(src, row.from, row.seconds),
      top: matches.slice(0, 3),
    });
  }
  return out;
}
const option = process.argv[2];
if(option && option!=='--mp3') console.log(JSON.stringify(journey(option), null, 2));
else {
  const result=machines(option==='--mp3'?'.mp3':'.ogg')
  if(result.edges.some(e=>e.warning)||result.sources!==51||result.closest.some(p=>p.likeness>.98))process.exitCode=1
  console.log(JSON.stringify(result,null,2))
}
