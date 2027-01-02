/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
// Same master directory, optional path and destination as editFactories.mjs.
import { cutRecordings } from './cutRecordings.mjs';

const loop = (name, level, lines = [], filters = [], start = 1, source = name) => [
  'room/' + name, source, start, start + 12, level,
  { settle: true, vorbis: 8, filters: [...filters, ...lines.map(hz => 'equalizer=f=' + hz + ':t=h:w=12:g=-12')] },
];
const contact = { vorbis: 7, mp3: 0 };
cutRecordings([
  loop('bath', -25),
  loop('liquor', -26, [6199, 6401, 6601, 6721, 8001, 8599, 9199, 9299]),
  loop('fill', -25, [1919, 8001, 9999]),
  loop('rail', -24, [], [], 1.4),
  loop('lance', -24, [8001, 8399, 9501, 9601], ['acompressor=threshold=0.006:ratio=6:attack=1:release=45:makeup=4', 'dynaudnorm=f=18:g=3:p=0.5:m=80:r=0.10', 'volume=-18dB'], 1.95),
  loop('steam', -26, [999, 6601, 7500, 7600, 8001, 8200, 8599, 9199, 9501]),
  loop('drums', -25),
  loop('beam', -25, [1919, 6401, 8001, 9601, 9999]),
  loop('charge', -25, [50, 60], [], 1.5),
  loop('servo', -26, [50, 60, 1600, 1919], ['highpass=f=105']),
  loop('finish', -26, [961, 1081, 1919, 4160, 4799, 6401, 6800, 7400, 8001, 9601, 9999], ['acompressor=threshold=0.006:ratio=6:attack=1:release=45:makeup=4', 'dynaudnorm=f=18:g=3:p=0.5:m=80:r=0.10', 'volume=-18dB'], 1.95),
  loop('jars', -25, [1600, 2880, 7201, 7901, 8001, 8399, 8599, 9100, 9199, 9299, 9501], [], 1, 'jars2'),
  loop('sickle', -26, [7699, 8001, 9199], ['dynaudnorm=f=18:g=3:p=0.5:m=80:r=0.10', 'volume=-18dB'], 1.95),
  loop('leaves', -25, [2921, 6601, 8300, 9199]),
  loop('wash', -25),
  loop('stir', -26),
  loop('cage', -25, [2159, 6899], ['asetrate=36000', 'aresample=48000'], 4.5),
], [
  ['room/seal-1', 'metal', 0.33, 0.713, -16, contact],
  ['room/bar-1', 'metal', 3.903, 5.054, -15, contact],
  ['room/slab-1', 'metal', 7.756, 8.412, -14, contact],
  ['room/strap-1', 'metal', 11.572, 12.376, -17, contact],
  ['room/flap-1', 'glass', 0.214, 0.497, -17, contact],
  ['room/crack-1', 'glass', 3.954, 4.234, -16, contact],
  ['room/chips-1', 'glass', 7.786, 8.594, -18, contact],
  ['room/pad-1', 'glass', 11.515, 11.787, -19, contact],
  ['room/plate-1', 'power', 0.236, 0.496, -19, contact],
  ['room/contact-1', 'power', 3.984, 4.244, -17, contact],
  ['room/bell-1', 'power', 7.738, 7.998, -17, contact],
  ['room/clip-1', 'care', 0.246, 0.506, -19, contact],
  ['room/bin-1', 'care', 4.162, 4.642, -19, contact],
  ['room/hood-1', 'care', 7.802, 8.322, -19, contact],
  ['room/coil-1', 'coil2', 0.167, 0.84, -19, contact],
]);
