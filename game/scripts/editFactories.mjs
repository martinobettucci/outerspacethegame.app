/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
// Same arguments and stereo processing as editMachines.mjs.
import { cutRecordings } from './cutRecordings.mjs';

const loop = (name, level, lines = [], start = 1, filters = [], source = name) => [
  'machine/' + name, source, start, start + 12, level,
  { settle: true, vorbis: name === 'platform' || name === 'transformer' ? 8 : 5, filters: [...filters, ...lines.map(hz => 'equalizer=f=' + hz + ':t=h:w=12:g=-12')] },
];
const contact = { vorbis: 7, mp3: 0 };
cutRecordings([
  loop('furnace', -24),
  loop('pour', -24, [961, 1919, 8001, 9999]),
  loop('rolling', -23, [4564, 5060, 5115, 6050], 12, ['asetrate=26400', 'aresample=48000']),
  loop('arc', -25, [1919, 6401, 9601, 9999]),
  loop('transformer', -26, [961, 1078, 1137, 1201, 1216, 1280, 1345, 1440, 1699, 1799, 1919], 1.5, ['lowpass=f=1100']),
  loop('flare', -25),
  loop('saw', -25, [1181, 6401, 8440, 8520, 8561, 8599, 8959, 9439, 9501, 9999]),
  loop('shaker', -24),
  loop('rake', -26, [6401, 8440, 8959, 9501, 9999], 1, [], 'rake2'),
  loop('jet', -25, [7020, 8300, 8599, 9199, 9501]),
  loop('wheel', -26),
  loop('platform', -26, [50, 60], 1.75),
], [
  ['machine/discharge-1', 'contacts', .009, .479, -18, contact],
  ['machine/press-1', 'contacts', 3.820, 4.500, -15, contact],
]);
