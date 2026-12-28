/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
// Inputs and cuts in AUDIO_PLAN §15 order. Run with the master directory,
// optional public id (empty for all) and optional empty output directory.
import { cutRecordings } from './cutRecordings.mjs';

// Small, narrow cuts in the stationary lines that stand above the moving
// texture. Leave the broadband character and speed changes to the machine.
const soften = (...frequencies) => frequencies.map(hz =>
  'equalizer=f=' + hz + ':t=h:w=' + (hz === 60 ? '6:g=-15' : '12:g=-10'));

const loops = [
  ['machine/drill', 'drill', 0, 12, -23, { settle: true, filters: soften(9199) }],
  ['machine/cable', 'cable', 1, 13, -24, { settle: true }],
  ['machine/crusher', 'crusher', 1, 13, -23],
  ['machine/belt', 'belt', 1, 13, -25, { filters: soften(3199, 4799, 5039, 5440, 6240) }],
  ['machine/slide', 'slide2', 1, 13, -25, { settle: true, filters: ['lowpass=f=4200', ...soften(4919, 5039, 5279, 5903, 5959, 6079, 6199, 6240)] }],
  ['machine/tyres', 'tyres', 1, 13, -24],
  ['machine/compressor', 'compressor', 1, 13, -23],
  ['machine/fan', 'fan', 1, 13, -25],
  ['machine/relief', 'relief', 1, 13, -25, { filters: soften(3199, 6079) }],
  ['machine/bottle', 'bottle', 1, 13, -25],
  ['machine/separator', 'separator', 1, 13, -23, { filters: soften(2880) }],
  ['machine/irrigation', 'irrigation', 1, 13, -24, { settle: true, filters: soften(961, 1919, 6800, 8001) }],
  ['machine/dose', 'dose3', 1, 13, -25],
  ['machine/shutter', 'shutter3', 1, 13, -24],
  ['machine/tray', 'tray3', 1, 13, -24, { settle: true }],
  ['machine/vent', 'vent2', 1, 13, -26, { filters: soften(60, 3199, 6240) }],
  ['machine/channel', 'channel', 1, 13, -24, { filters: soften(6199, 7600, 8599, 9199, 9501) }],
  ['machine/tap', 'tap', 1, 13, -26, { settle: true, filters: soften(1509, 2092, 4160, 6199, 6240, 6879, 8440, 8959, 9199, 9601, 9999) }],
  ['machine/sampler', 'sampler3', 1, 13, -24, { settle: true, filters: soften(1600, 5039, 5200, 6079, 6240, 6401, 6879, 8440, 8959, 9999) }],
  ['machine/draw', 'draw', 1, 13, -24, { filters: soften(6079, 6240, 6879, 8440, 9501, 9999) }],
  ['machine/pump', 'pump2', 1, 13, -23],
  ['machine/return', 'return', 1, 13, -25, { filters: soften(6079, 6401, 6800, 6879, 8440, 8520, 8959, 9785, 9999) }],
  ['room/rollers', 'rollers', 0, 12, -24],
  ['machine/gate', 'gate', 1, 13, -24, { settle: true, filters: soften(60, 1081) }],
  ['machine/orbital', 'orbital', 1, 13, -24, { settle: true, filters: soften(961) }],
  ['machine/dome', 'dome', 1, 13, -26],
];
// A sharper cut needs more bandwidth for the few milliseconds of its attack.
const contact = { vorbis: 7, mp3: 0 };
const hits = [
  ['machine/tip-1', 'tip', 0.204, 0.804, -14, contact],
  ['machine/tip-2', 'tip', 3.678, 4.278, -14, contact],
  ['machine/tip-3', 'tip', 7.203, 7.803, -14, contact],
  ['machine/coupling-1', 'coupling', 0.131, 0.376, -17, contact],
  ['machine/coupling-2', 'coupling', 3.086, 3.331, -17, contact],
  ['machine/coupling-3', 'coupling', 6.029, 6.274, -17, contact],
  ['machine/dip-1', 'dip2', 0.357, 0.857, -19, contact],
  ['machine/dip-2', 'dip2', 3.684, 4.184, -19, contact],
  ['machine/dip-3', 'dip2', 7.114, 7.614, -19, contact],
  ['room/scale-1', 'scale', 0.201, 0.381, -20, contact],
  ['room/scale-2', 'scale', 3.123, 3.303, -20, contact],
  ['room/scale-3', 'scale', 6.123, 6.303, -20, contact],
];
cutRecordings(loops, hits);
