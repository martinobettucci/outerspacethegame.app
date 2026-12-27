/** @spec docs/BACKLOG.md#O1-78 | docs/BACKLOG.md#O1-96 | docs/ASSET_PIPELINE.md §10.17 | docs/AUDIO_PLAN.md §8.3/13
 * Run with a directory of original WAVs. Optional second argument selects a single public id.
 * Write only new files. Rebuild into an empty directory with the third argument.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [masters, only, output] = process.argv.slice(2);
if (!masters) throw new Error('Supply the source directory');
const root = output || fileURLToPath(new URL('../packages/client/public/audio/', import.meta.url));
// Public id, private master, start and end (seconds), LUFS for loops or dBFS peak for hits.
const loops = [
  ['room/crane', 'crane3', 1, 13, -24],
  ['room/hoist', 'hoist2', 2, 14, -24],
  ['room/forklift', 'forklift', 1.9, 13.9, -23],
  ['room/forks', 'forks3', 1.05, 13.05, -24],
  ['room/cart', 'cart', 2, 14, -25],
  ['room/keys', 'keys2', 1, 14, -30],
  ['room/talk', 'talk', 1, 13.4, -30],
  ['sky/temperate-day', 'temperate-day2', 0, 16, -21],
  ['sky/temperate-night', 'temperate-night2', 0, 16, -21],
  ['sky/cold-day', 'cold-day', 0, 16, -21],
  ['sky/cold-night', 'cold-night', 0, 16, -21],
  ['sky/hot-day', 'hot-day', 0, 16, -21],
  ['sky/hot-night', 'hot-night', 0, 16, -21],
  ['sky/poison-day', 'poison-day', 0, 16, -21],
  ['sky/poison-night', 'poison-night', 0, 16, -21],
  ['sky/rain', 'rain3', 0, 16, -21],
  ['sky/acid-rain', 'acid-rain3', 0, 16, -21],
  ['sky/wind', 'wind', 0, 16, -21],
  ['sky/snow-wind', 'snow-wind2', 0, 16, -21],
  ['sky/sand', 'sand2', 0, 16, -21],
];
const hits = [
  ['room/step-1', 'step', 1.571, 1.821, -18],
  ['room/step-2', 'step', 4.562, 4.827, -18],
  ['room/step-3', 'step', 7.544, 7.824, -18],
  ['room/step-4', 'step2', 0.0, 0.26, -18],
  ['room/step-5', 'step2', 2.013, 2.248, -18],
  ['room/step-6', 'step2', 4.014, 4.269, -18],
  ['room/tread-1', 'tread', 1.604, 1.994, -18],
  ['room/tread-2', 'tread', 4.606, 5.036, -18],
  ['room/tread-3', 'tread', 7.592, 7.942, -18],
  ['room/tread-4', 'tread2', 0.071, 0.356, -18],
  ['room/tread-5', 'tread2', 2.056, 2.341, -18],
  ['room/tread-6', 'tread2', 4.052, 4.337, -18],
  ['room/lift-1', 'lift', 0.282, 0.627, -20],
  ['room/lift-2', 'lift', 4.235, 4.725, -20],
  ['room/lift-3', 'lift2', 4.066, 4.386, -20],
  ['room/case-1', 'case', 0.141, 0.456, -16],
  ['room/case-2', 'case', 2.121, 2.436, -16],
  ['room/case-3', 'case', 4.081, 4.396, -16],
  ['room/pallet-1', 'pallet', 0.281, 0.831, -12],
  ['room/pallet-2', 'pallet', 2.551, 3.101, -12],
  ['room/pallet-3', 'pallet', 5.191, 5.741, -12],
  ['sky/thunder-1', 'thunder', 0.0, 3.7, -13],
  ['sky/thunder-2', 'thunder', 6.998, 10.698, -16],
  ['sky/thunder-3', 'thunder', 14.001, 18.351, -19],
];

function run(args, input) {
  const result = spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-n', ...args],
    { input, maxBuffer: 16000000 });
  if (result.error || result.status !== 0) throw result.error || new Error(result.stderr.toString());
  return result;
}
const pcm = ['-f', 'f32le', '-ar', '48000', '-ac', '2'];
// Smooth slow changes in the air or engine load without flattening short contacts.
// Use the same gain on both channels and wrap the measurement around the seam.
function evenLevel(cut) {
  const block = 4800, count = cut.length / (8 * block);
  const energy = Array.from({length: count}, (_, b) => {
    let sum = 0;
    for (let i = 0; i < block * 8; i += 4) sum += cut.readFloatLE(b * block * 8 + i) ** 2;
    return sum;
  });
  const mean = energy.reduce((a, b) => a + b) / count;
  const gain = energy.map((_, b) => {
    let local = 0;
    for (let k = -5; k <= 5; k++) local += (6 - Math.abs(k)) * energy[(b + k + count) % count];
    return Math.max(0.5, Math.min(2, (36 * mean / local) ** 0.4));
  });
  for (let i = 0; i < cut.length; i += 8) {
    const pos = (i / (block * 8) + count - 0.5) % count;
    const b = Math.floor(pos);
    const scale = gain[b] + (gain[(b + 1) % count] - gain[b]) * (pos - b);
    for (const c of [0, 4]) cut.writeFloatLE(cut.readFloatLE(i + c) * scale, i + c);
  }
}

function peakDb(data) {
  let peak = 0;
  for (let i = 0; i < data.length; i += 4) peak = Math.max(peak, Math.abs(data.readFloatLE(i)));
  if (!peak) throw new Error('Silent cut');
  return 20 * Math.log10(peak);
}

// Choose adjacent samples with similar energy on both sides, away from a pause.
// Rotate the entire cycle without losing a sample or changing its duration.
function placeJoin(data) {
  const power = [0];
  for (let i = 0; i < data.length; i += 8) {
    power.push(power.at(-1) + data.readFloatLE(i) ** 2 + data.readFloatLE(i + 4) ** 2);
  }
  const mean = power.at(-1) / (power.length - 1);
  let best = Infinity, at = 0;
  for (let i = 4800; i + 4800 < power.length; i += 8) {
    const before = power[i] - power[i - 4800], after = power[i + 4800] - power[i];
    const centre = power[i + 240] - power[i - 240];
    if (!(before && after && centre)) continue;
    const cost = Math.abs(Math.log(before / after)) + Math.abs(Math.log(centre / (480 * mean)))
      + Math.abs(Math.log((before + after) / (9600 * mean)))
      + (power[i + 1] - power[i - 1]) / mean;
    if (cost < best) { best = cost; at = i * 8; }
  }
  return Buffer.concat([data.subarray(at), data.subarray(0, at)]);
}

function edit([id, source, start, end, target], loop) {
  const sky = id.startsWith('sky/');
  const length = end - start;
  const filters = ['aresample=48000', 'aformat=channel_layouts=stereo',
    ...(sky ? [] : ['pan=stereo|c0=0.5*c0+0.5*c1|c1=0.5*c0+0.5*c1']),
    'highpass=f=' + (sky ? 32 : 46), 'atrim=' + start + ':' + end, 'asetpts=N/SR/TB'];
  // Keep the turned-away murmur below the band carrying consonants.
  if (id === 'room/talk') filters.push('lowpass=f=320', 'lowpass=f=320');
  if (!loop) {
    const fade = Math.min(0.18, length * 0.15);
    filters.push('afade=t=in:d=0.001', 'afade=t=out:st=' + (length - fade) + ':d=' + fade);
  }
  const raw = run(['-v', 'error', '-i', join(masters, source + '.wav'), '-af', filters.join(','), ...pcm, '-']).stdout;
  if (raw.length !== Math.round(length * 48000) * 8) throw new Error('Incomplete cut ' + id);
  // Overlap the last two seconds with the first two. Rotate so playback wraps between adjacent samples.
  if (loop) {
    const overlap = 2 * 48000;
    for (let frame = 0; frame < overlap; frame++) {
      const phase = frame * Math.PI / (2 * (overlap - 1));
      for (const channel of [0, 4]) {
        const head = frame * 8 + channel;
        const tail = raw.length - overlap * 8 + head;
        raw.writeFloatLE(raw.readFloatLE(tail) * Math.cos(phase) + raw.readFloatLE(head) * Math.sin(phase), tail);
      }
    }
  }
  const cut = loop ? raw.subarray(2 * 48000 * 8) : raw;
  if (loop && id !== 'room/keys' && id !== 'room/talk') evenLevel(cut);
  const samples = loop ? placeJoin(cut) : cut;
  // Measure well above the absolute gate even on a very quiet source.
  const loudness = data => Number(run([...pcm, '-i', '-', '-af', 'volume=30dB,ebur128', '-f', 'null', '-'], data)
    .stderr.toString().match(/Integrated loudness:\s+I:\s+([-\d.]+) LUFS/)?.[1]) - 30;
  let gain = target - (loop ? loudness(samples) : peakDb(samples));
  let final = samples;
  if (loop && peakDb(samples) + gain > -5) {
    // Limit only the occasional crest. Supply context at both ends of the loop.
    const padded = Buffer.concat([samples.subarray(-38400), samples, samples.subarray(0, 38400)]);
    final = run(['-v', 'error', ...pcm, '-i', '-', '-af',
      'volume=' + gain + 'dB,alimiter=limit=0.5:attack=4:release=65:level=false:latency=true',
      ...pcm, '-'], padded).stdout.subarray(38400, 38400 + samples.length);
    gain = target - loudness(final);
  }
  if (!Number.isFinite(gain) || peakDb(final) + gain > -4.5) throw new Error('Check level ' + id);
  mkdirSync(join(root, id.split('/')[0]), {recursive: true});
  for (const [codec, ext, quality] of [['libvorbis', 'ogg', '5'], ['libmp3lame', 'mp3', '2']]) {
    run(['-v', 'error', ...pcm, '-i', '-', '-af', 'volume=' + gain + 'dB',
      '-c:a', codec, '-q:a', quality, join(root, id + '.' + ext)], final);
  }
  console.log(id, cut.length / 384000, 's', gain.toFixed(2), 'dB');
}
const rows = [...loops, ...hits].filter(([id]) => !only || id === only);
if (!rows.length) throw new Error('Unknown recording ' + only);
for (const row of rows) edit(row, loops.includes(row));
