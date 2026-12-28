/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import { DOOR, HALL, LEVEL, ROSTER, SCALES, WEIGH, WING } from './depotPlan';
import { dice, facing, tasks, type Stop } from './rounds';
import { levelOf } from './sidePlan';
import type { Block, Shift, Walker } from './traffic';

/** Each movement covers its whole distance with zero velocity and acceleration at both ends. */
function ease(t: number, a: number, b: number) {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * x * (10 + x * (6 * x - 15));
}

/** The same lot rolls in, hangs from the load cell, settles and rolls back.
 * The head is already touching it when the locks close and still there on release. */
export function weighing(seconds: number) {
  const t = ((seconds % WEIGH.seconds) + WEIGH.seconds) % WEIGH.seconds;
  const way = ease(t, 1, 8) - ease(t, 23, 30);
  const reach = ease(t, 8.5, 11) - ease(t, 19.5, 22);
  const rise = 1.15 * (ease(t, 12, 14.5) - ease(t, 16, 18.5));
  const bottom = WEIGH.deck + rise;
  const head = WEIGH.high - reach * (WEIGH.high - WEIGH.deck - WEIGH.height) + rise;
  return { x: WEIGH.from + way * (WEIGH.scale - WEIGH.from), bottom, head, locked: t >= 11.5 && t < 19 };
}

const BACK = Math.PI;
export const walkHeight = 3.2;
/** No vehicle in the depot. The first operator runs the fixed weighing line.
 * The door, gauges, pressure valves and transfer tiers have separate rounds. */
export function depotShift(level: number, seed: string): Shift {
  const roll = dice(seed + '|depot'), walkers: Walker[] = [];
  const blocks: Block[] = [
    { ...ROSTER, hx: 0.62, hz: 0.38 }, { ...SCALES, hx: 1.12, hz: 0.48 }, { ...LEVEL, hx: 0.6, hz: 0.4 },
    { x: 11.875, z: WEIGH.z, hx: 4.6, hz: 0.94 },
  ];
  const read = (x: number, z: number, y = 0, face = BACK): Stop => ({ x, y, z, rest: 12, face, deed: 'read' });
  const post = (x: number): Stop[] => facing({
    x, z: SCALES.z + SCALES.front + 0.36, deed: 'work', face: BACK, rest: 21, exact: true,
    touch: { y: SCALES.top, z: 0.5, wide: 0.19, flat: true },
  });
  const inspect = (a: number, b: number, z: number, slate = false, y = 0) => {
    const middle = (a + b) / 2;
    walkers.push({
      stops: tasks([[read(a, z, y)], [read(middle, z + 0.3, y, BACK - 0.42)],
        [{ ...read(b, z, y, BACK + 0.15), deed: slate ? 'read' : 'signal', rest: 7 }]], roll, 9),
      pace: 0.88 + 0.25 * roll(), late: 75 * roll(), slate,
    });
  };
  walkers.push({ stops: tasks([post(SCALES.x - 0.44), post(SCALES.x + 0.44), [read(SCALES.x, -4.25)]], roll, 9) });
  inspect(8.35, 15.6, -3.7);
  walkers.push({ stops: tasks([[read(3.1, -1.32)], [read(13.3, -1.32)], [read(21, -1.32)],
    [read(HALL - 2, -1.32)]], roll), slate: true, late: 48 * roll() });
  walkers.push({ stops: tasks([[read(DOOR.x, -9)], [read(DOOR.x - 0.5, -12.3, 0, 1.3)],
    [read(DOOR.x + 0.7, -14.8)]], roll, 8), late: 50 * roll() });
  inspect(20.1, 23.1, -5.95, true);
  inspect(25, 30.3, -5.9);
  inspect(32.4, 37.85, -5.9, true);
  inspect(1.3, 3.4, -3.6, true);
  inspect(24.6, 30.3, -3.34, true);
  inspect(32.7, 37.6, -3.34);
  // Complete pairs only. Nobody talks to an absent colleague on a short shift.
  const talk = (x: number, z: number) => {
    const phase = roll() * 6;
    for (const side of [0, 1] as const) walkers.push({
      stops: [{ x: x + side * 1.35, z, face: (side ? -1 : 1) * 1.46, rest: 1e5 }], talk: { seed: phase, side },
    });
  };
  talk(19.2, -3.22);
  for (let n = 0; n < levelOf(level) - 1; n++) {
    const x = HALL + n * WING;
    inspect(x + 1.4, x + 3.8, -5.6, true);
    inspect(x + 5.9, x + 9.9, -5.6);
    inspect(x + 1.2, x + 9.8, -1.25, true);
    inspect(x + 1.2, x + 9.8, -6.65, true, walkHeight);
    inspect(x + 1.2, x + 4.1, -3.25);
    inspect(x + 6.1, x + 9.9, -3.25, true);
  }
  return { walkers, drivers: [], blocks };
}
