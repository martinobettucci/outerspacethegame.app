/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-78 | docs/BACKLOG.md#O1-96 | docs/ASSET_PIPELINE.md §10.17 | docs/AUDIO_PLAN.md §8.3/13
 * Run with a directory of original WAVs. Optional second argument selects a single public id.
 * Write only new files. Rebuild into an empty directory with the third argument.
 */
import { cutRecordings } from './cutRecordings.mjs';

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

cutRecordings(loops, hits);
