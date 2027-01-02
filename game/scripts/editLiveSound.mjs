/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
/** Pass the private source folder. 'program' holds independent recorded
 * passages. 'machine' holds mono point sources in their own level range.
 * Input, signed originals and cached edit files never enter public/. */
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
const root = fileURLToPath(new URL('../packages/client/public/audio/', import.meta.url));
if (process.argv.length !== 3) throw new Error('Supply the Sound master directory.');
const dir = resolve(process.argv[2]);
const machines = {
  cannon: ['batteries', 0],
  turret_light: ['batteries', 10],
  turret_heavy: ['loader', 0],
  tank_ground: ['batteries', 30],
  tank_antiair: ['radar', 0],
  tank_combined: ['hybrid', 0],
  combat_s: ['cruisers', 0],
  combat_m: ['cruisers', 10],
  combat_l: ['cruisers', 20],
  personal: ['cruisers', 30],
  probe: ['cruisers', 40],
  civil_s: ['ferries', 0],
  civil_m: ['ferries', 10],
  civil_l: ['passenger', 0],
  cargo_s: ['ferries', 30],
  cargo_m: ['ferries', 40],
  cargo_l: ['ferries', 50],
  fire: ['works', 0],
  repair: ['works', 10],
  building: ['works', 20],
  coast: ['brake', 0],
  hot: ['burner', 0],
};
const program = ['foundry', 'exchange', 'siege', 'release'];

function cut(family, name, reel, start) {
  const point = family === 'machine';
  const out = join(root, family);
  mkdirSync(out, { recursive: true });
  if (existsSync(join(out, name + '.ogg')) && existsSync(join(out, name + '.mp3'))) {
    console.log(name, 'already encoded');
    return;
  }
  // Avoid the edges of a cut between two different effects. Focus the
  // small actuators in the midrange. Keep low frequencies for large hulls.
  const begin = point ? start + 0.65 : start;
  const len = point ? 8.7 : 24;
  const edges = point ? 'aformat=channel_layouts=mono,highpass=f=39,lowpass=f=12000' : 'highpass=f=25';
  const eq =
    { coast: ',lowpass=f=4200', combat_s: ',lowpass=f=6400', tank_antiair: ',lowpass=f=5400' }[name] ?? '';
  const args = [
    '-nostdin',
    '-hide_banner',
    '-ss',
    String(begin),
    '-t',
    String(len),
    '-i',
    join(dir, reel + '.wav'),
  ];
  const edit = edges + eq;
  // Constant-gain, not streaming AGC. Very bright drives need extra
  // headroom and the stereo music should retain the dynamic attack.
  const measurement = spawnSync(
    'ffmpeg',
    [...args, '-af', edit + ',loudnorm=print_format=json', '-f', 'null', '-'],
    { encoding: 'utf8', stdio: ['ignore', 'ignore', 'pipe'] },
  ).stderr;
  const target = point ? -21 : -19.5;
  const stats = JSON.parse(
    measurement.slice(measurement.lastIndexOf('{'), measurement.lastIndexOf('}') + 1),
  );
  const gain = Math.min(30, target - Number(stats.input_i), -4.9 - Number(stats.input_tp));
  if (!Number.isFinite(gain)) throw Error('Invalid measurement for ' + name);
  const setup = '[0:a]' + edit + ',volume=' + gain.toFixed(3) + 'dB,aresample=48000';
  // Rotate the seam into the clip. This leaves consecutive samples at
  // the wrap point, without multiplying the entire recording by a window.
  const filter = point
    ? [
        setup + ',asplit=3[a][b][c]',
        '[a]atrim=0:0.7,asetpts=N/SR/TB[head]',
        '[b]atrim=0.7:8,asetpts=N/SR/TB[body]',
        '[c]atrim=8:8.7,asetpts=N/SR/TB[tail]',
        '[tail][head]acrossfade=d=0.7:c1=qsin:c2=qsin[join]',
        '[body][join]concat=n=2:v=0:a=1,asplit=2[ogg][mp3]',
      ].join(';')
    : setup + ',afade=t=in:st=0:d=0.018,afade=t=out:st=23.82:d=0.18,asplit=2[ogg][mp3]';
  execFileSync('ffmpeg', [
    '-n',
    '-v',
    'error',
    ...args,
    '-filter_complex',
    filter,
    '-map',
    '[ogg]',
    '-c:a',
    'libvorbis',
    '-q:a',
    point ? '5' : '6',
    join(out, name + '.ogg'),
    '-map',
    '[mp3]',
    '-c:a',
    'libmp3lame',
    '-q:a',
    '2',
    join(out, name + '.mp3'),
  ]);
  console.log(name, begin, stats.input_i, gain.toFixed(3));
}
for (const [id, [reel, s]] of Object.entries(machines)) cut('machine', id, reel, s);
for (const reel of program) for (let i = 0; i < 3; i++) cut('program', reel + '-' + (i + 1), reel, 24 * i);
