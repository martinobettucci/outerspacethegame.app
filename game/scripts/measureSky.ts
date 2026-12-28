/** @spec docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** Run from game/ with packages/server/node_modules/.bin/tsx scripts/measureSky.ts.
 * Offline PCM at the faders. Does not model room acoustics or the master limiter. */
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { AUDIO_BUS_DEFAULTS, NEARNESS, type Climate, type SkyWeather } from '../packages/shared/dist/index.js';
import { skyLevel, skyMix } from '../packages/client/src/audio/skyMix';
import { hearing } from '../packages/client/src/audio/listeningDesk';
import { edgeQuality } from '../packages/client/src/audio/lab/loopAudit';
import { MasterMeter } from '../packages/client/src/audio/lab/masterMeter';
import { weldLoop } from '../packages/client/src/audio/lab/weldLoop';

const root = 'packages/client/public/audio/';
const rate = 48000;
type Stereo = [Float32Array, Float32Array];
const silence = (): Stereo => [new Float32Array(14 * rate), new Float32Array(14 * rate)];
function decode(path: string): Stereo {
  const b = execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-i', root + path, '-ar', String(rate), '-ac', '2', '-f', 'f32le', '-'],
    { maxBuffer: 8 * 1024 * 1024 });
  const samples = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
  const a = new Float32Array(samples.length / 2), bSide = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) { a[i] = samples[2 * i]!; bSide[i] = samples[2 * i + 1]!; }
  return [a, bSide];
}
function add(out: Stereo, source: Stereo, gain: number, once = false) {
  for (const c of [0, 1] as const) {
    const dst = out[c], src = source[c];
    for (let i = 0; i < (once ? src.length : dst.length); i++) dst[i] += src[i % src.length]! * gain;
  }
}
function meter([l, r]: Stereo) {
  const m = new MasterMeter();
  m.push(l, r);
  return m.summary();
}

for (const codec of ['ogg', 'mp3']) {
  const sounds = new Map<string, Stereo>();
  let warnings = 0, seams = 0;
  for (const file of readdirSync(root + 'sky').filter(f => f.endsWith('.' + codec))) {
    const pcm = decode('sky/' + file);
    if (!file.startsWith('thunder')) {
      weldLoop(pcm, rate);
      for (const channel of pcm) {
        seams++;
        if (edgeQuality(channel).warning) { warnings++; console.warn('Seam', file); }
      }
    }
    sounds.set('sky/' + file.split('.')[0], pcm);
  }
  if (sounds.size !== 16) throw Error('Incomplete sky catalogue');
  const close = hearing([{ id: 'site', clip: 'wind_turbine', power: 0.49, selected: false, x: 0, y: 0 }], 4, new Set(), false);
  const machine = silence();
  add(machine, decode('ambience/wind_turbine.' + codec), close.voices[0]!.gain * AUDIO_BUS_DEFAULTS.machines);
  const work = meter(machine);
  const skies = [];
  for (const [climate, weather] of [
    ['temperate', 'thunderstorm'], ['cold', 'blizzard'], ['hot', 'sandstorm'], ['poison', 'electric_storm'],
  ] as const satisfies readonly [Climate, SkyWeather][]) {
    for (const height of [1, 0, -1]) for (const wet of [false, true]) {
      const parts = !wet ? [] : height === 0
        ? [{ weather, strength: 0.5 }, { weather: 'wind' as const, strength: 0.5 }]
        : [{ weather, strength: 1 }];
      const gain = skyLevel(climate, 1) * AUDIO_BUS_DEFAULTS.ambience * (1 - (1 - NEARNESS.nature) * close.near);
      const mix = silence();
      for (const [file, weight] of skyMix(climate, height, parts)) add(mix, sounds.get(file)!, weight * gain);
      if (wet && weather.endsWith('storm') && climate !== 'hot' && climate !== 'cold')
        add(mix, sounds.get('sky/thunder-' + (height + 2))!, gain * 0.45 * parts[0]!.strength, true);
      const sky = meter(mix);
      add(mix, machine, 1);
      const together = meter(mix);
      skies.push({ climate, height, wet, sky: sky.integrated, peak: together.dbtp, margin: work.integrated - sky.integrated });
    }
  }
  const margin = Math.min(...skies.map(s => s.margin)), peak = Math.max(...skies.map(s => s.peak));
  console.log({ codec, seams, warnings, scenes: skies.length, machine: work.integrated,
    sky: [Math.min(...skies.map(s => s.sky)), Math.max(...skies.map(s => s.sky))], margin, peak });
  if (!(margin > 10 && peak < 0 && !warnings)) process.exitCode = 1;
}
