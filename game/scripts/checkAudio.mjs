/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3-2 | docs/AUDIO_PLAN.md §3/8–10 | docs/BROADCAST.md §5/7 | docs/BOURSE.md §5/9 | docs/ASSET_PIPELINE.md §10.4/10.7 | docs/MANUAL_PLAN.md §10/10.1 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
/** @verifies docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 */
/** Decode both shipped formats and check samples, not only file headers.
 * Run from game/ with node scripts/checkAudio.mjs. Requires ffmpeg. */
import { readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../packages/client/public/audio/', import.meta.url));
const seen = new Map();
const failures = [];
const db = x => Math.round(200 * Math.log10(Math.max(1e-10, x))) / 10;
const levels = [];
const catalogue = {bgm: 3, ambience: 29, select: 15, effects: 18, environment: 6, program: 12, machine: 22,
  radio: 1968, relay: 18, exchange: 15};
// A voice file bears the identifier of its line, the presenters under relay/.
const table = readFileSync(new URL('../content/voices/lines.jsonl', import.meta.url), 'utf8')
  .trimEnd().split('\n').map((row) => JSON.parse(row));
const lines = {
  radio: table.filter((line) => line.occasion !== 'ident').map((line) => line.id),
  relay: table.filter((line) => line.occasion === 'ident').map((line) => line.id),
};
for (const [family,count] of Object.entries(catalogue)) {
  const files = readdirSync(join(root, family)).filter(name => /\.(ogg|mp3)$/.test(name));
  const names = new Set(files.map(x => x.slice(0, -4)));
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
      const decoded = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-xerror', '-i', join(root, file),
        '-ar', '48000', '-ac', '2', '-f', 'f32le', '-'], { maxBuffer: 128 * 1024 * 1024 });
      if (decoded.status !== 0 || !decoded.stdout.length) {
        failures.push(file + ' cannot be decoded');
        continue;
      }
      const hash = createHash('sha256').update(decoded.stdout).digest('hex');
      if (seen.has(hash)) failures.push(file + ' duplicates ' + seen.get(hash));
      seen.set(hash, file);
      const data = new Float32Array(decoded.stdout.buffer, decoded.stdout.byteOffset, decoded.stdout.length / 4);
      let energy = 0, peak = 0, bad = 0;
      for (const v of data) {
        energy += v * v;
        peak = Math.max(peak, Math.abs(v));
        if (Math.abs(v) >= 1) bad++;
      }
      const rms = Math.sqrt(energy / data.length);
      const seconds = data.length / 96000;
      levels.push({ file, seconds, rms: db(rms), peak: db(peak), overs: bad });
      if (!Number.isFinite(peak) || !Number.isFinite(rms) || db(rms) < -58 ||
          seconds < ({ bgm: 25, ambience: 6, select: 0.1, environment: 13.95, program: 23.95, machine: 7.95,
            radio: 0.5, relay: 2, exchange: 0.1 }[family] ?? 0.012)) {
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
console.log(JSON.stringify({files: levels.length, failures, levels}, null, 2));
process.exitCode = failures.length ? 1 : 0;
