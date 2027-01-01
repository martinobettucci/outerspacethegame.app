/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** Separate routes on two floors. The tap is operated by a wheel in
 * front of the guard, never by somebody walking up to the hot channel. */
import type { RoomPlan } from '../../../interior/roomPlan';
import { faces } from './crew';
import {
  BAYS, BENCH_X, CHECK, DECK, DESK, DUTY, FLIGHT, HEAD, KEYS, KEY_Z, LEVEL, PLANS, WHEEL,
} from './foundryPlan';
import type { Role } from './people';
import { dice, facing, type Stop } from './rounds';
import type { Shift, Walker } from './traffic';
import { DESK as PANEL } from './waterPlan';
import { BENCH } from './workshopPlan';
import { CONSOLE } from './yardPlan';

const BACK = Math.PI;
const stop = (x: number, y: number, z: number, rest: number, deed: Stop['deed'] = 'stand', face = BACK): Stop =>
  ({ x, y, z, rest, face, deed });
// A call back to work can arrive mid-stride. Take shorter steps on
// the last approach, so a turn keeps the weight over the planted foot.
const wait = (from: Stop, x = from.x, z = -1.32): Stop[] =>
  [{ x: from.x, y: from.y, z: from.z, pace: 0.58 }, { x, y: from.y, z, pace: 0.58, face: x % 2 < 1 ? 0.53 : -0.53 }];

export function foundryShift(plan: RoomPlan): { shift: Shift; roles: (Role | undefined)[] } {
  const roll = dice(plan.id + '|foundry'), late = () => roll() * 26;
  const inspect = (x: number, y = 0, z = -3.58, signal = false): Walker => {
    const home = stop(x, y, z + 0.68, 3.8, 'stand', BACK - 0.34);
    return {
      stops: [home, stop(x - 0.42, y, z, 6 + roll() * 3, 'read', BACK - 0.52),
        stop(x + 0.39, y, z + 0.08, 7 + roll() * 4, signal ? 'signal' : 'read', BACK + 0.5)],
      slate: !signal, pace: 0.82, late: late(), gather: wait(home),
    };
  };
  const console = (x: number, y = DECK, edge = KEY_Z + CONSOLE.front, high: number = CONSOLE.top): Walker => {
    const home = stop(x, y, edge + 1.48, 3, 'stand', BACK - 0.47);
    const work = (u: number) => facing({ x: x + u, y, z: edge + 0.36, deed: 'work', face: BACK,
      rest: 8 + roll() * 3, exact: true, touch: { y: high, z: 0.5, wide: 0.18, flat: true } });
    return { stops: [home, ...work(-0.06), stop(x + 0.45, y, edge + 1.12, 4, 'read', BACK + 0.4), ...work(0.06)],
      pace: 0.85, late: late(), gather: wait(home) };
  };
  const atTap = stop(WHEEL.x - 0.31, DECK, -2.52, 4, 'stand', BACK - 0.29);
  const valve: Walker = { stops: [atTap, ...facing({ ...WHEEL, deed: 'valve', exact: true, rest: 15.1, uses: 'tap' }),
    stop(WHEEL.x + 0.48, DECK, -2.88, 6, 'signal', BACK - 0.5)], pace: 0.88, late: late(), gather: wait(atTap) };
  const z = FLIGHT.z, x = FLIGHT.x;
  const below = stop(x - 0.88, 0, z, 4, 'read', Math.PI / 2);
  const stair: Walker = {
    stops: [below, { x: x - 0.51, z, pace: 0.6 }, { x, z, pace: 0.6 }, { x: HEAD, z, y: DECK, pace: 0.65 },
      { x: HEAD + 0.54, z, y: DECK }, stop(HEAD + 0.99, DECK, z, 7, 'read', BACK),
      { x: HEAD + 0.54, z, y: DECK, pace: 0.67 }, { x: HEAD, z, y: DECK, pace: 0.6 },
      { x, z, pace: 0.55 }, { x: x - 0.51, z }],
    stairs: FLIGHT, pace: 0.85, late: late(), gather: wait(below, x - 0.46, -2.02),
  };
  const board = plan.foundry?.piece?.board;
  const operator = console(DESK.x, 0, DESK.z + PANEL.front, PANEL.top + 0.018);
  const fitter = inspect(BENCH_X + 1.45, 0, -5.97, true);
  // From beside the tool case, the fitter sees the contacts without
  // hiding the face of the board from the aisle in front.
  for (const point of fitter.stops) point.face = BACK + Math.atan2(point.x - BENCH_X, point.z - BENCH.z);
  // A small sample begins at the order. The driver, checker, fitter,
  // engineer and storekeeper are all paid for out of that same sample.
  const team: Walker[] = [
    ...(board ? [fitter, operator, inspect(BAYS[3]!)] : [valve, console(KEYS[2]!), console(KEYS[0]!)]),
    console(KEYS[1]!), inspect(BAYS[1]!), stair,
    ...(board ? [inspect(WHEEL.x, DECK), console(KEYS[2]!), console(KEYS[0]!)] : [operator, console(KEYS[3]!), fitter]),
    inspect(3.92, DECK, -3.65, true), inspect(CHECK.x), inspect(22.02, DECK, -3.67, true),
    inspect(PLANS[0]!, 0, -3.44), inspect(11.04, DECK, -3.5), inspect(DUTY.x),
    inspect(BAYS[0]!), inspect(31.73, DECK, -3.83, true), inspect(1.47, DECK, -4.06),
    inspect(PLANS[1]!, 0, -3.4), inspect(13.45, DECK, -3.52), inspect(8.55, DECK, -3.6, true),
    inspect(BAYS[2]!), inspect(LEVEL.x), board ? console(KEYS[3]!) : inspect(BAYS[3]!),
  ];
  const people = faces(plan.folk);
  const roles = team.map((w, seed): Role | undefined => !board && (w === valve || seed === 7)
    ? { people: people[seed % people.length]!, age: 'actives', dress: 'heat', seed } : undefined);
  return { shift: { drivers: [], walkers: team, floors: [0, DECK], apart: true }, roles };
}
