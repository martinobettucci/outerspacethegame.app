/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-78 | docs/AUDIO_PLAN.md §13 | docs/ASSET_PIPELINE.md §10.17 */

/** Steady sounds of the things in a room, one recording each. */
export const ROOM_LOOPS = ['crane', 'hoist', 'forklift', 'forks', 'cart', 'keys', 'talk', 'rollers',
  'bath', 'liquor', 'fill', 'rail', 'lance', 'steam', 'drums', 'beam', 'charge',
  'servo', 'finish', 'jars', 'sickle', 'leaves', 'wash', 'stir', 'cage',
] as const;
export type RoomLoop = `room/${(typeof ROOM_LOOPS)[number]}`;
export const isRoomLoop = (s: string): s is RoomLoop => ROOM_LOOPS.some((k) => s === 'room/' + k);

const takes = (name: string, n: number, family = 'room') => Array.from({ length: n }, (_, i) => `${family}/${name}-${i + 1}`);
/** Short contacts share the Machines fader and the same six voices in every view. */
export const ROOM_HITS = {
  seal: { files: takes('seal', 1), gain: 1, gapMs: 200 },
  bar: { files: takes('bar', 1), gain: 1, gapMs: 200 },
  slab: { files: takes('slab', 1), gain: 1, gapMs: 200 },
  strap: { files: takes('strap', 1), gain: 1, gapMs: 200 },
  flap: { files: takes('flap', 1), gain: 1, gapMs: 200 },
  crack: { files: takes('crack', 1), gain: 1, gapMs: 120 },
  chips: { files: takes('chips', 1), gain: 1, gapMs: 120 },
  pad: { files: takes('pad', 1), gain: 1, gapMs: 120 },
  plate: { files: takes('plate', 1), gain: 1, gapMs: 120 },
  contact: { files: takes('contact', 1), gain: 1, gapMs: 200 },
  bell: { files: takes('bell', 1), gain: 1, gapMs: 200 },
  coil: { files: takes('coil', 1), gain: 1, gapMs: 200 },
  clip: { files: takes('clip', 1), gain: 1, gapMs: 200 },
  bin: { files: takes('bin', 1), gain: 1, gapMs: 200 },
  hood: { files: takes('hood', 1), gain: 1, gapMs: 200 },
  step: { files: takes('step', 6), gain: 0.4, gapMs: 90 },
  tread: { files: takes('tread', 6), gain: 0.42, gapMs: 90 },
  lift: { files: takes('lift', 3), gain: 0.5, gapMs: 200 },
  case: { files: takes('case', 3), gain: 0.55, gapMs: 200 },
  pallet: { files: takes('pallet', 3), gain: 0.7, gapMs: 300 },
  scale: { files: takes('scale', 3), gain: 0.75, gapMs: 300 },
  discharge: { files: takes('discharge', 1, 'machine'), gain: .85, gapMs: 200 },
  press: { files: takes('press', 1, 'machine'), gain: 1, gapMs: 250 },
  tip: { files: takes('tip', 3, 'machine'), gain: 1, gapMs: 240 },
  coupling: { files: takes('coupling', 3, 'machine'), gain: 1, gapMs: 180 },
  dip: { files: takes('dip', 3, 'machine'), gain: 1, gapMs: 160 },
  /** The crane, with recordings that the exchange already has. */
  hook: { files: ['exchange/load-1'], gain: 0.65, gapMs: 600 },
  rest: { files: ['exchange/load-3'], gain: 0.7, gapMs: 600 },
  release: { files: ['exchange/delivery-1'], gain: 0.6, gapMs: 600 },
} as const satisfies Record<string, { files: readonly string[]; gain: number; gapMs: number }>;
export type RoomHit = keyof typeof ROOM_HITS;
export const ALL_ROOM_HITS = Object.keys(ROOM_HITS) as RoomHit[];
/** Every recording of the family of the rooms, whether it exists already or is still ordered. */
export const ROOM_FILES: readonly string[] = [
  ...ROOM_LOOPS.map((k) => 'room/' + k),
  ...ALL_ROOM_HITS.flatMap((k) => ROOM_HITS[k].files.filter((f: string) => f.startsWith('room/'))),
];
export const MACHINE_HIT_FILES = ALL_ROOM_HITS.flatMap(k =>
  ROOM_HITS[k].files.filter((f: string) => f.startsWith('machine/')));
/** Short contacts that may ring together. */
export const ROOM_HIT_VOICES = 6;
