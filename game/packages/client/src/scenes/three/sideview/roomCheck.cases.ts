/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/ANIMATION.md §18 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/ANIMATION.md §18 */
/** @spec docs/BACKLOG.md#O1-78 | docs/DAT.md §14.96 | docs/ANIMATION.md §18 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { describe, expect, it } from 'vitest';
import { report, watchRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleRoom } from './sampleRoom';

/** Time played in each room. `ROOM_SECONDS=600` plays ten minutes of each, on demand. */
const LONG = Number(process.env.ROOM_SECONDS ?? 0);
/** Every level, empty, half full and full. `turn` brings each kind of hull to each berth. The full
 * rooms and the half full store play the whole cycle of their machines, 76 s, the others the
 * first half minute. */
export const cases = [1, 2, 3].flatMap((level) => [[0, 0], [0.5, 1], [1, 0], ...(level === 1 ? [[1, 1], [1, 2]] : [])].map(([fill, turn]) => ({ level, fill: fill!, turn: turn! })));

export function checkRooms(key: keyof typeof rooms) {
  describe(`${key}: nothing goes through anything, slides, jumps or appears`, () => {
    const readings = key === 'depot' ? cases.filter(({ fill, turn }) => fill !== 1 || !turn) : cases;
    it.each(readings)(key === 'depot' ? 'level $level, $fill full' : 'level $level, $fill full, hulls turned by $turn', ({ level, fill, turn }) => {
      const whole = (fill === 1 && turn === 0) || (key === 'warehouse' && fill === 0.5);
      const { findings, people, still } = watchRoom(rooms[key].build, sampleRoom(key, level, fill, { turn }), { seconds: LONG || (whole ? 78 : 24), dt: LONG ? 0.1 : 0.15 });
      expect(report(findings)).toEqual([]);
      // The check saw a room, not an empty box.
      expect(people).toBeGreaterThan(8);
      expect(still).toBeGreaterThan(1000);
    }, LONG ? 600_000 : 60_000);
  });
}
