/** @spec docs/BACKLOG.md#O1-78 | docs/AUDIO_PLAN.md §13 | docs/ASSET_PIPELINE.md §10.17 */

/** Steady sounds of the things in a room, one recording each. */
export const ROOM_LOOPS = ['crane', 'hoist', 'forklift', 'forks', 'cart', 'keys', 'talk'] as const;
export type RoomLoop = `room/${(typeof ROOM_LOOPS)[number]}`;
export const isRoomLoop = (s: string): s is RoomLoop => ROOM_LOOPS.some((k) => s === 'room/' + k);

const takes = (name: string, n: number) => Array.from({ length: n }, (_, i) => `room/${name}-${i + 1}`);
/** Short sounds of a room: their takes, their trim before the Effects fader, and the least time between two. */
export const ROOM_HITS = {
  step: { files: takes('step', 6), gain: 0.4, gapMs: 90 },
  tread: { files: takes('tread', 6), gain: 0.42, gapMs: 90 },
  lift: { files: takes('lift', 3), gain: 0.5, gapMs: 200 },
  case: { files: takes('case', 3), gain: 0.55, gapMs: 200 },
  pallet: { files: takes('pallet', 3), gain: 0.7, gapMs: 300 },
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
/** Short sounds of a room that may ring together. */
export const ROOM_HIT_VOICES = 6;
