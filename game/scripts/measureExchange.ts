/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 | docs/BACKLOG.md#O1-37 | docs/AUDIO_PLAN.md §§10/11 | docs/AUDIO_TAKES.md | docs/BROADCAST.md §7 */
/** @verifies docs/BACKLOG.md#O1-37 | docs/AUDIO_PLAN.md §§10/11 | docs/AUDIO_TAKES.md | docs/BROADCAST.md §7 */
/** From game/, pass a studio recording directory to
 * packages/server/node_modules/.bin/tsx scripts/measureExchange.ts
 * after earMarket.play.ts or relay.play.ts. No connection to the game. */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { spotOneShot } from '../packages/client/src/audio/lab/spotOneShot';
const root = resolve('packages/client/public/audio');
const exchange = ['ticker', 'teletype', 'bell', 'load', 'delivery'];
const relay = ['elias', 'sable', 'iri'];
const radio = ['personal-select', 'cargo_s-select', 'cargo_s-accept'];
type Window = { label: string; from: number; seconds: number; peak: number };
function mono(args: string[]) {
  const data = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-nostdin', ...args, '-ar', '8000', '-ac', '1', '-f', 'f32le', '-'],
    { maxBuffer: 8 * 1024 * 1024 },
  );
  return new Float32Array(data.buffer, data.byteOffset, data.byteLength / 4);
}
function recorded(folder: string, span: Window) {
  const { from, seconds } = span;
  if (!Number.isFinite(from) || from < 0 || !(seconds > 0 && seconds < 12))
    throw new Error('Invalid measurement window');
  const captured = mono([
    '-f',
    'f32le',
    '-ar',
    '48000',
    '-ac',
    '2',
    '-ss',
    String(from),
    '-t',
    String(seconds),
    '-i',
    join(folder, 'stream.f32le'),
  ]);
  if (captured.length < seconds * 8000 - 2) throw Error('Truncated capture for ' + span.label);
  return captured;
}
function sources(cues: string[]) {
  return cues.flatMap((label) => {
    const dir = exchange.includes(label) ? 'exchange' : relay.includes(label) ? 'relay' : 'radio';
    if (label === 'mechanical')
      return [
        { label, name: 'cargo_s', clip: mono(['-i', join(root, 'select', 'cargo_s.ogg'), '-t', '1.8']) },
      ];
    // A spoken label is a speaker, with its occasion: the take heard depends on who holds the post.
    const [speaker, occasion = 'ident'] = label.replaceAll('_', '-').split(/-(?=select$|accept$)/);
    const line = new RegExp(
      dir === 'exchange' ? `^${speaker}-[123]\\.ogg$` : `^${speaker}-[a-z]+-[a-z]+-en-${occasion}-[123]\\.ogg$`,
    );
    return readdirSync(join(root, dir)).filter((file) => line.test(file)).map((file) =>
      ({ label, name: file.slice(0, -4), clip: mono(['-i', join(root, dir, file)]) }));
  });
}
function verify(folder: string) {
  const spans = JSON.parse(readFileSync(join(folder, 'parameters.json'), 'utf8')) as Window[];
  const tv = spans.some((x) => x.label === 'elias');
  const cues = tv ? [...relay, ...radio, 'mechanical'] : exchange;
  const clips = sources(cues);
  const errors: string[] = [];
  for (const label of ['standby', ...cues, ...(tv ? ['local mute'] : [])]) {
    const wins = spans.filter((x) => x.label === label);
    if (wins.length !== 1) throw Error('Missing or duplicated window ' + label);
    const win = wins[0]!;
    if (!Number.isFinite(win.peak) || win.peak >= 0) errors.push(label + ' peak');
    const obs = recorded(folder, win);
    if (!cues.includes(label)) {
      if (win.peak > -65 || obs.some((x) => Math.abs(x) > 0.00057)) errors.push(label + ' leakage');
      console.log(label, win.peak, 'dBFS');
      continue;
    }
    const ranked = clips
      .map(({ clip, label, name }) => ({ label, name, ...spotOneShot(clip, obs) }))
      .sort((a, b) => b.score - a.score);
    const best = ranked.find((x) => x.label === label)!;
    // With the reply enabled, the same mechanical selection plays under the voice.
    const other = ranked.find(
      (x) => x.label !== label && !(x.label === 'mechanical' && label === 'cargo_s-select'),
    )!;
    console.log(
      label,
      win.peak,
      'dBFS',
      best.name,
      best.score.toFixed(3),
      Math.round(best.offsetMs) + 'ms',
      best.rate.toFixed(5),
      'control',
      other.name,
      other.score.toFixed(3),
    );
    if (!(best.score >= 0.7 && best.score - other.score >= 0.16)) errors.push(label + ' unclear source');
    if (label === 'mechanical' && ranked.some((x) => radio.includes(x.label) && x.score >= 0.45))
      errors.push('reply when disabled');
  }
  if (errors.length) throw Error(errors.join(', '));
}
if (process.argv.length < 3)
  throw new Error('Supply the signal folder from the completed browser rehearsal');
for (const folder of process.argv.slice(2)) verify(resolve(folder));
