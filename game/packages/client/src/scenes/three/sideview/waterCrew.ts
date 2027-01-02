/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 | docs/ANIMATION.md §36 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 | docs/ANIMATION.md §18 */
import { Way } from './drive';
import { dice, facing, tasks, type Stop } from './rounds';
import { levelOf } from './sidePlan';
import { take } from './storeCrew';
import type { Block, Shift, Walker } from './traffic';
import { AISLES, BAY, BENCH, DESK, levelBoard, METER, ROOFS, ROSTER, SCREEN, SERVICE, STAIRS, STANDS, TROUBLE, VALVES, WALK, WASH, waterRoom } from './waterPlan';

const BACK = Math.PI, RIGHT = Math.PI / 2, LEFT = -Math.PI / 2;
export const CART_LANE = { z: -2.7, from: 5, way: 26 } as const;
/** Between the foot of the stair and the terrace, past the loading bay. */
const LANE = 40;

/** Everybody who may serve the water plant, the most useful first. `trouble` closes the place of the
 * leak. The rain stops nobody: no rule of the game stops the work of a building for it. */
export function waterShift(level: number, seed: string, trouble: boolean): Shift {
  const n = levelOf(level), roll = dice(seed + '|water'), late = () => roll() * 60, walkers: Walker[] = [];
  const L = waterRoom(level).length;
  const read = (x: number, z: number, rest = 11, face = BACK): Stop => ({ x, z, rest, face, deed: 'read' });
  const desk = (x: number, at: { x: number; z: number; top: number; front: number }, rest: number): Stop[] => facing({
    x: at.x + x, z: at.z + at.front + 0.36, deed: 'work', face: BACK, rest, exact: true, touch: { y: at.top, z: 0.5, wide: 0.19, flat: true },
  });
  const tool = (post: { x: number; y?: number; z: number; face: number }, uses: string, deed: Stop['deed'], rest: number): Stop[] => facing({ ...post, deed, rest, exact: true, uses });
  const inspect = (a: number, b: number, z: number, slate = false) => walkers.push({
    stops: tasks([[read(a, z)], [read((a + b) / 2, z + 0.2, 9, BACK - 0.35)], [{ ...read(b, z, 7, BACK + 0.15), deed: slate ? 'read' : 'signal' }]], roll, 9),
    pace: 0.9 + 0.2 * roll(), late: late(), slate,
  });
  const talk = (x: number, z: number, y?: number) => {
    const phase = roll() * 6;
    for (const side of [0, 1] as const) walkers.push({ stops: [{ x: x + side * 1.35, z, y, face: (side ? -1 : 1) * 1.46, rest: 1e5 }], talk: { seed: phase, side } });
  };
  /** A place on the walkway behind the canal. */
  const aloft = (x: number, rest: number, face: number, deed: Stop['deed'] = 'read'): Stop => ({ x, y: WALK.y, z: WALK.line, deed, face, rest });

  // The pumps, the valves and the screen keep the water moving.
  walkers.push({ stops: tasks([desk(-0.45, DESK, 20), desk(0.45, DESK, 16), [read(DESK.x + 0.1, -4.45, 9)]], roll, 9) });
  walkers.push({ stops: tasks([tool(VALVES.post, 'feed valve', 'valve', 19), [read(VALVES.post.x + 0.9, -4.5, 8, BACK + 0.5)], tool(VALVES.post, 'feed valve', 'valve', 13)], roll, 7), late: 4 });
  walkers.push({ stops: [
    ...tool(SCREEN.post, 'rake', 'rake', 32), aloft(SCREEN.post.x + 1.3, 7, RIGHT - 0.6), ...tool(SCREEN.post, 'rake', 'rake', 25), aloft(SCREEN.post.x + 1.1, 6, 0.5, 'stand'),
  ], late: 3 });
  // One sample at a time: from the tap to the bench, and the clean case back.
  const at = (i: number, deed: 'lift' | 'drop') => take(STANDS[i]!.x, 0, STANDS[i]!.z, BACK, deed), aisle = (i: number, carry: boolean): Stop => ({ x: STANDS[i]!.x + (i ? -0.7 : 0.7), z: -4.75, carry });
  walkers.push({ pace: 1.05, late: late(), stops: [
    ...at(1, 'lift'), aisle(1, true), aisle(0, true), ...at(0, 'drop'), { x: STANDS[0].x + 0.2, z: -4.85, rest: 14, face: BACK, deed: 'read' },
    ...at(0, 'lift'), aisle(0, true), aisle(1, true), ...at(1, 'drop'), { x: STANDS[1].x + 0.3, z: -4.85, rest: 12, face: BACK, deed: 'read' },
  ] });
  walkers.push({ stops: [...tool(WASH.post, 'lance', 'hose', 27), { ...read(WASH.post.x - 0.5, -4.2, 8, BACK - 0.4) }, ...tool(WASH.post, 'lance', 'hose', 21), { x: WASH.post.x - 0.9, z: -4.3, deed: 'stand', face: BACK, rest: 6 }], late: 5 });
  walkers.push({ stops: tasks([[{ x: BAY - 1.4, z: -6.2, deed: 'signal', face: BACK, rest: 6 }], [read(BAY - 0.1, -6.3, 12)], [{ x: BAY - 0.7, z: -5.9, deed: 'signal', face: BACK - 0.2, rest: 5 }], [read(BAY - 2.2, -6, 9)]], roll), late: late() });
  walkers.push({ stops: tasks([desk(-0.42, BENCH, 22), desk(0.4, BENCH, 17), [read(BENCH.x - 0.3, -4.55, 7)]], roll, 8), late: late() });
  // Up the stair to the canal and the nets, and down again. On the steps nobody stops, nor turns right in front of them: these places are exact.
  const foot: Stop = { x: LANE, z: STAIRS.z, exact: true, pace: 0.7 }, low: Stop = { x: STAIRS.x, z: STAIRS.z, y: 0, exact: true, pace: 0.6 }, high: Stop = { x: WALK.to, z: STAIRS.z, y: WALK.y, exact: true, pace: 0.8 };
  walkers.push({ stairs: STAIRS, late: roll() * 14, stops: [
    { ...read(LANE, -5.4, 12, LEFT - 0.4) }, foot, low, high, aloft(27.6, 9, 0.25), aloft(25.4, 13, BACK), aloft(26.5, 8, -0.3, 'stand'), { ...high, pace: 0.6 }, { ...low, pace: 0.7 }, { ...foot, pace: undefined },
  ] });
  inspect(24.7, 26.1, -4.8, true);
  // Along the front of the terrace, with the whole work in view. The largest crew shares that round between two.
  const along = (...at: number[]) => walkers.push({ stops: tasks(at.map((k, i) => [read(L * k, -1.12, 5 + (i % 2) * 2, BACK + (i > 1 ? 0.2 : 0))]), roll), slate: true, late: late() });
  if (n > 2) along(0.06, 0.2, 0.32, 0.44); else along(0.06, 0.3, 0.55, 0.82);
  inspect(2.9, 4.2, -4.85, true);
  if (n > 1) {
    talk(19.2, WALK.line, WALK.y);
    inspect(14.5, 15, -5.75);
    // Where the flow meter stands, its reader takes the place of the one who looks at the mains.
    if (n > 2) walkers.push({ stops: tasks([[read(METER.x + 1.3, -7.25, 22)], [read(METER.x + 1.8, -7.2, 19)]], roll), late: late() });
    else inspect(32.4, 33.1, -5.35, true);
    // They stay for good: the free way passes clear of them, and nobody works behind them.
    talk(37.7, -4.92);
  }
  if (n > 2) {
    walkers.push({ stops: [aloft(16.9, 18, 0.2), aloft(17.7, 15, BACK), aloft(17.3, 10, 0, 'stand')], pace: 0.8, late: late(), slate: true });
    inspect(22.8, 23.4, -4.7);
    inspect(5.7, 6.5, -4.85);
    talk(22.2, WALK.line, WALK.y);
    along(0.6, 0.7, 0.84);
  }
  const blocks: Block[] = [
    { ...ROSTER, hx: 0.62, hz: 0.4 }, { ...levelBoard, hx: 0.62, hz: 0.4 }, { x: VALVES.x, z: VALVES.z, hx: 0.95, hz: 0.5 },
    { x: VALVES.post.x - 0.46, z: VALVES.post.z, hx: 0.34, hz: 0.34 }, { x: BENCH.x, z: BENCH.z, hx: 1.05, hz: 0.42 },
    ...ROOFS.flatMap((r) => [r.from + 0.1, r.to - 0.1].map((x) => ({ x, z: r.posts, hx: 0.12, hz: 0.12 }))),
    ...STANDS.map((p) => ({ ...p, hx: 0.28, hz: 0.2 })), { x: DESK.x, z: DESK.z, hx: 1.2, hz: 0.46 }, { ...SERVICE.post, hx: 0.2, hz: 0.2 },
    { x: WASH.post.x + 0.8, z: WASH.post.z, hx: 0.3, hz: 0.3 }, { x: WASH.rack, z: WASH.post.z, hx: 0.85, hz: 0.95 }, { x: BAY, z: -9.2, hx: 2.65, hz: 1.1 },
    ...(trouble ? [{ x: TROUBLE.x, z: TROUBLE.z, hx: TROUBLE.hx + 0.1, hz: TROUBLE.hz + 0.1 }] : []),
  ];
  // One loose row under the service lamp, so that nobody has to pass between two others. It stands on the lane
  // that the tug has left for one of its ends. Whoever works at the front of the room waits there.
  const { x: mid } = SERVICE.lamp, spot = (x: number, z: number, to: number) => ({ x: +x.toFixed(2), z, face: Math.atan2(mid - x, to - z) }), off = (p: { x: number }) => Math.abs(p.x - mid);
  const places = Array.from({ length: 16 }, (_, i) => spot(8.6 + i * 1.33, -2.7, -0.6)).sort((p, q) => off(p) - off(q));
  places.push(spot(mid - 1.4, -1.3, 0), spot(mid + 1.4, -1.3, 0));
  return {
    drivers: [{ id: 'cart', late: 6, body: { half: 0.76, front: 2.5, back: 0.85 }, way: new Way({ x: CART_LANE.from, z: CART_LANE.z, yaw: RIGHT }, [{ rest: 9, tag: 'load' }, { go: CART_LANE.way }, { rest: 11, tag: 'load' }, { go: -CART_LANE.way }], 1.9, 0.7) }],
    walkers, blocks, wait: { ways: AISLES, places },
  };
}
