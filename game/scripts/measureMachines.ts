/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
// From game/packages/server run node --import tsx ../../scripts/measureMachines.ts <files...>.
// An estimate on decoded samples. A person still checks the character and repetition.
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { basename } from 'node:path';
import { createFft } from '../packages/client/src/audio/lab/findSource';
import { edgeQuality } from '../packages/client/src/audio/lab/loopAudit';
import { MasterMeter } from '../packages/client/src/audio/lab/masterMeter';
import { weldLoop } from '../packages/client/src/audio/lab/weldLoop';

const hz = 48000;
const db = (ratio: number) => 20 * Math.log10(Math.max(1e-8, ratio));
const round = (x: number) => +x.toFixed(3);

function read(file: string) {
  const b = execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-xerror', '-i', file,
    '-ar', String(hz), '-ac', '2', '-f', 'f32le', '-'], { maxBuffer: 16 * 1024 * 1024 });
  const a = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
  const l = new Float32Array(a.length / 2), r = new Float32Array(l.length);
  for (let i = 0; i < l.length; i++) { l[i] = a[i*2]!; r[i] = a[i*2+1]!; }
  return [l, r] as const;
}

// Coherent amplitude alone at the two mains frequencies, in dBFS.
function tone(x: Float32Array, frequency: number) {
  let re = 0, im = 0;
  const step = 2 * Math.PI * frequency / hz;
  for (let i = 0; i < x.length; i++) {
    re += x[i]! * Math.cos(i * step);
    im += x[i]! * Math.sin(i * step);
  }
  return round(db(2 * Math.hypot(re, im) / x.length));
}

// A stationary high partial stands out in the mean of overlapping Hann spectra.
// Compare a bin to its neighbours 9–47 Hz away. Ignore the noise floor.
const size = 16384, fft = createFft(size);
function line(x: Float32Array) {
  const spectrum = new Float64Array(size / 2), a = new Float64Array(size), b = new Float64Array(size);
  for (let offset = 0; offset + size <= x.length; offset += size / 2) {
    for (let i = 0; i < size; i++) a[i] = x[offset + i]! * (.5 - .5 * Math.cos(2 * Math.PI * i / size));
    b.fill(0);
    fft(a, b);
    for (let i = 0; i < spectrum.length; i++) spectrum[i] = spectrum[i]! + a[i]! ** 2 + b[i]! ** 2;
  }
  const total = spectrum.reduce((sum, power) => sum + power);
  let excess = 0, bin = 0;
  const prominent: number[] = [];
  for (let i = Math.ceil(800 * size / hz); i < 10000 * size / hz; i++) {
    if (spectrum[i]! < total * 1e-6) continue;
    let around = 0;
    for (let j = 3; j <= 16; j++) around += spectrum[i-j]! + spectrum[i+j]!;
    const contrast = 10 * Math.log10(28 * spectrum[i]! / around);
    if (contrast > 8 && spectrum[i]! > total * .00016 && spectrum[i]! > spectrum[i-1]! && spectrum[i]! > spectrum[i+1]!)
      prominent.push(Math.round(i * hz / size));
    if (contrast > excess) { excess = contrast; bin = i; }
  }
  return { prominent, lineHz: Math.round(bin * hz / size), excess: round(excess),
    relative: round(10 * Math.log10(spectrum[bin]! / total)) };
}

// Scan the wrap as well as the body of the loop. A repeated pause above
// the silence floor can be as conspicuous as a single loud knock.
function swing(levels: number[], blocks: number) {
  const power = levels.map(x => 10 ** (x / 10));
  const windows = power.map((_, start) => {
    let energy = 0;
    for (let n = 0; n < blocks; n++) energy += power[(start + n) % power.length]!;
    return 10 * Math.log10(energy / blocks);
  }).sort((a, b) => a - b);
  const mid = Math.floor(windows.length / 2);
  const median = (windows[mid]! + windows[windows.length - mid - 1]!) / 2;
  return round(Math.max(windows.at(-1)! - median, median - windows[0]!));
}

function measure(file: string) {
  const [l, r] = read(file), meter = new MasterMeter();
  meter.push(l, r);
  const { integrated, dbtp, clipped } = meter.summary();
  const levels: number[] = [];
  let peak = 0, quiet = 0, longest = 0;
  for (let i = 0; i < l.length; i++) peak = Math.max(peak, Math.abs(l[i]!), Math.abs(r[i]!));
  for (let i = 0; i + 480 <= l.length; i += 480) {
    let square = 0;
    for (let j = i; j < i + 480; j++) {
      square += l[j]! ** 2 + r[j]! ** 2;
    }
    const level = db(Math.sqrt(square / 960));
    levels.push(level);
    quiet = level < -65 ? quiet + 10 : 0;
    longest = Math.max(longest, quiet);
  }
  const first = l.findIndex((v, i) => Math.max(Math.abs(v), Math.abs(r[i]!)) >= peak * .1);
  const attack = round(1000 * first / hz);
  const base = { file: basename(file), bytes: statSync(file).size, seconds: round(l.length / hz),
    peak: round(db(peak)), truePeak: round(dbtp), attack, silenceMs: longest, hum50: Math.max(tone(l, 50), tone(r, 50)), hum60: Math.max(tone(l, 60), tone(r, 60)) };
  if (first < 0 || !peak || clipped || dbtp >= 0) throw Error('Invalid samples ' + file);
  if (/-[123]\.(ogg|mp3)$/.test(file)) {
    const activeMs = 10 * levels.filter(value => value >= -65).length;
    if (attack > 5 || activeMs < 30 || levels.at(-1)! > -60) process.exitCode = 1;
    return { ...base, activeMs, tail: round(levels.at(-1)!) };
  }
  const swing100 = swing(levels, 10), swing250 = swing(levels, 25);
  const score = () => Math.min(edgeQuality(l).score, edgeQuality(r).score);
  const before = score(), spectral = line(l);
  const prominent = [...new Set([...spectral.prominent, ...line(r).prominent])];
  weldLoop([l, r], hz);
  const after = score();
  if (swing100 > 5 || swing250 > 4 || Math.min(before, after) < .5 || longest || prominent.length || l.length !== 10 * hz ||
      !Number.isFinite(integrated)) process.exitCode = 1;
  levels.sort((a, b) => a - b);
  return { ...base, lufs: round(integrated), low: round(levels[0]!), high: round(levels.at(-1)!),
    spread: round(levels.at(-1)! - levels[Math.floor(levels.length / 2)]!),
    swing100, swing250, ...spectral, prominent, join: round(before), welded: round(after) };
}

if (process.argv.length < 3) throw Error('Pass the encoded files to measure');
console.log(JSON.stringify(process.argv.slice(2).map(measure), null, 2));
