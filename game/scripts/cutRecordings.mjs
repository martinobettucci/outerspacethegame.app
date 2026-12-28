/** @spec docs/BACKLOG.md#O1-78 | docs/BACKLOG.md#O1-96 | docs/ASSET_PIPELINE.md §10.17 | docs/AUDIO_PLAN.md §8.3/13 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

function run(args, input) {
  const result = spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-n', ...args],
    { input, maxBuffer: 16000000 });
  if (result.error || result.status !== 0) throw result.error || new Error(result.stderr.toString());
  return result;
}
const pcm = ['-f', 'f32le', '-ar', '48000', '-ac', '2'];
// Smooth slow changes in the air or engine load without flattening short contacts.
// Use the same gain on both channels and wrap the measurement around the seam.
function evenLevel(cut, block = 4800) {
  const count = cut.length / (8 * block);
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

function edit([id, source, start, end, target, { filters: corrections = [], settle = false, vorbis = 5, mp3 = 2 } = {}], loop, masters, root) {
  const sky = id.startsWith('sky/');
  const length = end - start;
  const filters = ['aresample=48000', 'aformat=channel_layouts=stereo',
    ...(sky ? [] : ['pan=stereo|c0=0.5*c0+0.5*c1|c1=0.5*c0+0.5*c1']),
    'highpass=f=' + (sky ? 32 : 46), ...corrections, 'atrim=' + start + ':' + end, 'asetpts=N/SR/TB'];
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
  // A second pass over 55 ms evens out isolated knocks in a continuous drive.
  if (loop && settle) evenLevel(cut, 240);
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
  for (const [codec, ext, quality] of [['libvorbis', 'ogg', vorbis], ['libmp3lame', 'mp3', mp3]]) {
    run(['-v', 'error', ...pcm, '-i', '-', '-af', 'volume=' + gain + 'dB',
      '-fflags', '+bitexact', '-c:a', codec, '-q:a', String(quality), join(root, id + '.' + ext)], final);
  }
  console.log(id, cut.length / 384000, 's', gain.toFixed(2), 'dB');
}
export function cutRecordings(loops, hits) {
  const [masters, only, output] = process.argv.slice(2);
  if (!masters) throw new Error('Supply the source directory');
  const root = output || fileURLToPath(new URL('../packages/client/public/audio/', import.meta.url));
  const rows = [...loops, ...hits].filter(([id]) => !only || id === only);
  if (!rows.length) throw new Error('Unknown recording ' + only);
  for (const row of rows) edit(row, loops.includes(row), masters, root);
}
