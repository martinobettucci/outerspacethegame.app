/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 | docs/ANIMATION.md §18 */
import { Way } from './drive';
import { dice, facing, tasks, type Stop } from './rounds';
import { levelOf } from './sidePlan';
import { take } from './storeCrew';
import type { Block, Shift, Walker } from './traffic';
import { bayOf, BENCH, DECK, DESK, JOIN, levelBoard, METER, ROSTER, STANDS, TROUBLE, VALVES, WASH, waterRoom, WING } from './waterPlan';

const BACK = Math.PI, RIGHT = Math.PI / 2, LEFT = -Math.PI / 2;
export const CART_LANE = { z: -2.7, from: 12.4, way: 20 } as const;

/** Everybody who may serve the water plant, the most useful first. `trouble`
 * closes the place of the leak. */
export function waterShift(level: number, seed: string, trouble: boolean): Shift {
  const n = levelOf(level), roll = dice(seed + '|water'), late = () => roll() * 60, walkers: Walker[] = [];
  const L = waterRoom(level).length, bay = bayOf(level), board = levelBoard(level);
  const read = (x: number, z: number, rest = 11, face = BACK): Stop => ({ x, z, rest, face, deed: 'read' });
  const desk = (x: number, at: { x: number; z: number; top: number; front: number }, rest: number): Stop[] => facing({
    x: at.x + x, z: at.z + at.front + 0.36, deed: 'work', face: BACK, rest, exact: true, touch: { y: at.top, z: 0.5, wide: 0.19, flat: true },
  });
  const tool = (post: { x: number; y?: number; z: number; face: number }, uses: string, deed: Stop['deed'], rest: number): Stop[] => facing({ ...post, deed, rest, exact: true, uses });
  const inspect = (a: number, b: number, z: number, slate = false) => walkers.push({
    stops: tasks([[read(a, z)], [read((a + b) / 2, z + 0.2, 9, BACK - 0.35)], [{ ...read(b, z, 7, BACK + 0.15), deed: slate ? 'read' : 'signal' }]], roll, 9),
    pace: 0.9 + 0.2 * roll(), late: late(), slate,
  });
  const talk = (x: number, z: number) => {
    const phase = roll() * 6;
    for (const side of [0, 1] as const) walkers.push({ stops: [{ x: x + side * 1.35, z, face: (side ? -1 : 1) * 1.46, rest: 1e5 }], talk: { seed: phase, side } });
  };

  // The pumps, the valves and the drained bed keep the water moving.
  walkers.push({ stops: tasks([desk(-0.45, DESK, 20), desk(0.45, DESK, 16), [read(DESK.x, -4.25, 9)]], roll, 9) });
  walkers.push({ stops: tasks([tool(VALVES.post, 'feed valve', 'valve', 19), [read(VALVES.post.x + 0.9, -4.5, 8, BACK + 0.5)], tool(VALVES.post, 'feed valve', 'valve', 13)], roll, 7), late: 4 });
  walkers.push({ stops: [
    ...tool(DECK.post, 'rake', 'rake', 32), { x: DECK.from + 0.5, y: DECK.y, z: DECK.near - 0.62, deed: 'read', face: LEFT, rest: 7 },
    ...tool(DECK.post, 'rake', 'rake', 25), { x: DECK.from + 0.5, y: DECK.y, z: DECK.near - 0.62, deed: 'stand', face: -0.5, rest: 6 },
  ], late: 3 });
  // One sample at a time: from the tap to the bench, and the clean case back.
  const at = (i: number, deed: 'lift' | 'drop') => take(STANDS[i]!.x, 0, STANDS[i]!.z, BACK, deed), aisle = (i: number, carry: boolean): Stop => ({ x: STANDS[i]!.x + (i ? -0.7 : 0.7), z: -4.75, carry });
  walkers.push({ pace: 1.05, late: late(), stops: [
    ...at(1, 'lift'), aisle(1, true), aisle(0, true), ...at(0, 'drop'), { x: STANDS[0].x + 0.2, z: -4.85, rest: 14, face: BACK, deed: 'read' },
    ...at(0, 'lift'), aisle(0, true), aisle(1, true), ...at(1, 'drop'), { x: STANDS[1].x + 0.3, z: -4.85, rest: 12, face: BACK, deed: 'read' },
  ] });
  walkers.push({ stops: [...tool(WASH.post, 'lance', 'hose', 27), { ...read(WASH.post.x - 0.5, -4.2, 8, BACK - 0.4) }, ...tool(WASH.post, 'lance', 'hose', 21), { x: WASH.post.x - 0.9, z: -4.3, deed: 'stand', face: BACK, rest: 6 }], late: 5 });
  walkers.push({ stops: tasks([[{ x: bay - 1.4, z: -6.2, deed: 'signal', face: BACK, rest: 6 }], [read(bay + 1.5, -6.3, 12)], [{ x: bay, z: -5.6, deed: 'signal', face: BACK - 0.2, rest: 5 }], [read(bay - 2.2, -5.5, 9)]], roll), late: late() });
  walkers.push({ stops: tasks([desk(-0.42, BENCH, 22), desk(0.4, BENCH, 17), [read(BENCH.x - 0.3, -4.55, 7)]], roll, 8), late: late() });
  inspect(32.3, 35.5, -5.6, true);
  walkers.push({ stops: tasks([[read(2.4, -1.12, 5)], [read(L * 0.4, -1.12, 7)], [read(L * 0.62, -1.12, 5, BACK + 0.2)], [read(L - 2, -1.12, 6)]], roll), slate: true, late: late() });
  inspect(2.9, 5, -4.6, true);
  talk(19.1, -4.55);
  for (let w = 0; w < n - 1; w++) {
    const x = JOIN + w * WING;
    // In the last wing the flow meter has its own reader: the inspector stays before it.
    inspect(x + (w ? -0.7 : 1.7), x + (w ? 1.4 : 4.6), -5.9);
    inspect(x + 6.9, x + 9.9, -5.7, true);
    inspect(x + 1.2, x + 5.2, -4.1, true);
    if (w) walkers.push({ stops: tasks([[read(METER.x - 0.5, -6.8, 12)], [read(METER.x + 1.2, -6.5, 9)], [read(METER.x + 2.5, -6.5, 6)]], roll), late: late() });
    else inspect(x + 7.2, x + 10, -3.95);
    talk(x + 5.6, -2.6 - 0.2 * w);
  }
  const blocks: Block[] = [
    { ...ROSTER, hx: 0.62, hz: 0.4 }, { ...board, hx: 0.62, hz: 0.4 }, { x: VALVES.x, z: VALVES.z, hx: 0.95, hz: 0.5 },
    { x: VALVES.post.x - 0.46, z: VALVES.post.z, hx: 0.34, hz: 0.34 }, { x: BENCH.x, z: BENCH.z, hx: 1.05, hz: 0.42 },
    ...STANDS.map((p) => ({ ...p, hx: 0.28, hz: 0.2 })), { x: DESK.x, z: DESK.z, hx: 1.2, hz: 0.46 },
    { x: WASH.post.x + 0.8, z: WASH.post.z, hx: 0.3, hz: 0.3 }, { x: WASH.rack, z: WASH.post.z, hx: 0.75, hz: 0.85 },
    ...(trouble ? [{ x: TROUBLE.x, z: TROUBLE.z, hx: TROUBLE.hx + 0.1, hz: TROUBLE.hz + 0.1 }] : []),
  ];
  return {
    drivers: [{ id: 'cart', late: 6, body: { half: 0.76, front: 2.5, back: 0.85 }, way: new Way({ x: CART_LANE.from, z: CART_LANE.z, yaw: RIGHT }, [{ rest: 9, tag: 'load' }, { go: CART_LANE.way }, { rest: 11, tag: 'load' }, { go: -CART_LANE.way }], 1.9, 0.7) }],
    walkers, blocks,
  };
}
