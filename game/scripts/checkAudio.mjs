/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3-2 | docs/AUDIO_PLAN.md §3/8–10 | docs/BROADCAST.md §5/7 | docs/BOURSE.md §5/9 | docs/ASSET_PIPELINE.md §10.4/10.7 | docs/MANUAL_PLAN.md §10/10.1 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
/** @verifies docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 */
/** @spec docs/BACKLOG.md#O1-78 | docs/ASSET_PIPELINE.md §10.17 */
/** @spec docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.3 | docs/DESIGN_SYSTEM_APP.md §14.145 */
/** @verifies docs/BACKLOG.md#O1-78 | docs/BACKLOG.md#O1-96 | docs/ASSET_PIPELINE.md §10.17 | docs/AUDIO_PLAN.md §8.3/13 */
/** Decode both shipped formats and check samples, not only file headers.
 * Run from game/ with node scripts/checkAudio.mjs [folder]. Requires ffmpeg.
 * The folder defaults to the shipped audio. Up to eight files decode at once,
 * as many as the machine has; the report keeps the order of the catalogue. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { ALL_BUILDING_KEYS } from '../packages/shared/dist/buildings.js';
import { MACHINE_LOOPS, PART_LOOPS } from '../packages/shared/dist/audio.js';
import { MACHINE_HIT_FILES, ROOM_FILES, ROOM_LOOPS } from '../packages/shared/dist/roomSounds.js';

const root = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL('../packages/client/public/audio/', import.meta.url));
const width = Math.min(8, availableParallelism());
const seen = new Map();
const failures = [];
const db = x => Math.round(200 * Math.log10(Math.max(1e-10, x))) / 10;
const levels = [];
const sky = [
  ...['temperate', 'cold', 'hot', 'poison'].flatMap(c => [c + '-day', c + '-night']),
  'rain', 'acid-rain', 'wind', 'snow-wind', 'sand', 'thunder-1', 'thunder-2', 'thunder-3',
];
const machines = [...MACHINE_LOOPS, ...MACHINE_HIT_FILES.map(file => file.slice('machine/'.length))];
const catalogue = {bgm: 3, ambience: ALL_BUILDING_KEYS.length, select: 15, effects: 18, environment: 6, program: 12, machine: machines.length,
  radio: 1968, relay: 18, exchange: 15, room: ROOM_FILES.length, sky: sky.length};
// A voice file bears the identifier of its line, the presenters under relay/.
const table = readFileSync(new URL('../content/voices/lines.jsonl', import.meta.url), 'utf8')
  .trimEnd().split('\n').map((row) => JSON.parse(row));
const lines = {
  ambience: ALL_BUILDING_KEYS,
  machine: machines,
  room: ROOM_FILES.map(file => file.slice('room/'.length)),
  sky,
  radio: table.filter((line) => line.occasion !== 'ident').map((line) => line.id),
  relay: table.filter((line) => line.occasion === 'ident').map((line) => line.id),
};

/** The figures of decoded samples, never the samples: a voice set keeps no more than its hashes. */
function measure(pcm) {
  const hash = createHash('sha256').update(pcm).digest('hex');
  const data = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length / 4);
  let energy = 0, peak = 0, bad = 0;
  for (const v of data) {
    energy += v * v;
    peak = Math.max(peak, Math.abs(v));
    if (Math.abs(v) >= 1) bad++;
  }
  return { hash, seconds: data.length / 96000, rms: Math.sqrt(energy / data.length), peak, bad };
}

/** Decodes one file; null when ffmpeg refuses it or returns no sample. */
function decode(file) {
  return new Promise((done) => {
    const ffmpeg = spawn('ffmpeg', ['-nostdin', '-v', 'error', '-xerror', '-i', join(root, file),
      '-ar', '48000', '-ac', '2', '-f', 'f32le', '-'], { stdio: ['ignore', 'pipe', 'ignore'] });
    const chunks = [];
    ffmpeg.stdout.on('data', (chunk) => chunks.push(chunk));
    ffmpeg.on('error', () => done(null));
    ffmpeg.on('close', (status) => {
      const pcm = Buffer.concat(chunks);
      done(status === 0 && pcm.length ? measure(pcm) : null);
    });
  });
}

/** Decodes the files `width` at a time. Results come back in the order of `files`. */
async function decodeAll(files) {
  const results = new Array(files.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(width, files.length) }, async () => {
    while (next < files.length) {
      const index = next++;
      results[index] = await decode(files[index]);
    }
  }));
  return results;
}

const folders = Object.keys(catalogue).map((family) => {
  const files = existsSync(join(root, family))
    ? readdirSync(join(root, family)).filter(name => /\.(ogg|mp3)$/.test(name)) : [];
  return { family, files, names: new Set(files.map(x => x.slice(0, -4))) };
});
const measured = await decodeAll(folders.flatMap(({ family, names }) =>
  [...names].sort().flatMap((id) => ['ogg', 'mp3'].map((ext) => family + '/' + id + '.' + ext))));

let cursor = 0;
for (const [family,count] of Object.entries(catalogue)) {
  const { files, names } = folders.find((folder) => folder.family === family);
  if (names.size !== count || files.length !== count*2) failures.push(family + ' expected ' + count + ' pairs');
  if (lines[family]) {
    const wanted = new Set(lines[family]);
    for (const id of wanted) {
      for (const ext of ['ogg', 'mp3']) {
        if (!files.includes(id + '.' + ext)) failures.push(family + '/' + id + '.' + ext + ' missing');
      }
    }
    for (const id of names) if (!wanted.has(id)) failures.push(family + '/' + id + ' is not a line of the table');
  }
  for (const id of [...names].sort()) {
    const versions = [];
    for (const ext of ['ogg', 'mp3']) {
      const file = family + '/' + id + '.' + ext;
      const result = measured[cursor++];
      if (!result) {
        failures.push(file + ' cannot be decoded');
        continue;
      }
      if (seen.has(result.hash)) failures.push(file + ' duplicates ' + seen.get(result.hash));
      seen.set(result.hash, file);
      const { seconds, rms, peak, bad } = result;
      levels.push({ file, seconds, rms: db(rms), peak: db(peak), overs: bad });
      if (!Number.isFinite(peak) || !Number.isFinite(rms) || db(rms) < -58 ||
          seconds < ({ bgm: 25, ambience: 6, select: 0.1, environment: 13.95, program: 23.95,
            machine: MACHINE_HIT_FILES.includes('machine/' + id) ? 0.15 : PART_LOOPS.includes(id) ? 10 : 7.95,
            radio: 0.5, relay: 2, exchange: 0.1, room: ROOM_LOOPS.includes(id) ? 10 : 0.15,
            sky: id.startsWith('thunder-') ? 0.1 : 13.95 }[family] ?? 0.012)) {
        failures.push(file + ' silent, invalid or truncated');
      }
      if (bad) failures.push(file + ' full-scale samples ' + bad);
      versions.push(seconds);
    }
    if (versions.length === 2 && Math.abs(versions[0] - versions[1]) > 0.075) {
      failures.push(family + '/' + id + ' codec duration mismatch');
    }
  }
}
if (!levels.length) failures.push('No recordings');
const awaited = [...machines.map(id => 'machine/' + id), ...ROOM_FILES, ...sky.map(id => 'sky/' + id)].filter(f =>
  ['ogg', 'mp3'].some(ext => !existsSync(join(root, f + '.' + ext))));
console.log(JSON.stringify({files: levels.length, failures, awaited, levels}, null, 2));
process.exitCode = failures.length ? 1 : 0;
