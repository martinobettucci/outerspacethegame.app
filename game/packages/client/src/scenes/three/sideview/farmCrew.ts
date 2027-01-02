/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.234 | docs/ANIMATION.md §37 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 | docs/ANIMATION.md §18 */
import { Way } from './drive';
import { AISLES, BEAT, CAN_POST, DESK, farmRoom, flightAt, gateOf, HALL, levelBoard, LINE, linesAt, RAKE_POST, ROSTER, SERVICE, SICKLE_POST, STANDS, TERRACE, towersAt, TROUBLE, TUG, tugWay, UPSTAIRS, VALVES, walkAt } from './farmPlan';
import { dice, facing, tasks, type Stop } from './rounds';
import { levelOf } from './sidePlan';
import { take } from './storeCrew';
import type { Block, Shift, Walker } from './traffic';

const BACK = Math.PI, RIGHT = Math.PI / 2;
/** What stands at the place of a line: its machine, its machine opened by the fitters, or nothing yet. */
export type LinePlace = 'line' | 'refit' | 'free';
/** The cook tastes the food of the first line that has its machine. */
export const cooksAt = (lines: readonly LinePlace[]) => lines.indexOf('line');
export const cookPost = (x: number) => ({ x: x + LINE.pot.x, z: LINE.pot.z + 0.52, face: BACK });

/** Everybody who may serve the farm, the most useful first. `trouble` closes
 * the place of the split pipe. */
export function farmShift(level: number, seed: string, lines: readonly LinePlace[], trouble: boolean): Shift {
  const n = levelOf(level), roll = dice(seed + '|farm'), late = () => roll() * 60, walkers: Walker[] = [];
  const L = farmRoom(level).length, gate = gateOf(level).x, board = levelBoard(level), at = linesAt(level);
  const read = (x: number, z: number, rest = 11, face = BACK): Stop => ({ x, z, rest, face, deed: 'read' });
  const desk = (x: number, rest: number): Stop[] => facing({ x: DESK.x + x, z: DESK.z + DESK.front + 0.36, deed: 'work', face: BACK, rest, exact: true, touch: { y: DESK.top, z: 0.5, wide: 0.19, flat: true } });
  const tool = (post: { x: number; y?: number; z: number; face: number }, uses: string, deed: Stop['deed'], rest: number): Stop[] => facing({ ...post, deed, rest, exact: true, uses });
  const inspect = (a: number, b: number, z: number, slate = false, y = 0) => walkers.push({
    stops: tasks([[read(a, z, 13)], [read((a + b) / 2, z + 0.2, 11, BACK - 0.35)], [{ ...read(b, z, 9, BACK + 0.15), deed: slate ? 'read' : 'signal' }]].map((task) => task.map((s) => ({ ...s, ...(y ? { y } : {}) }) as Stop)), roll, 9),
    pace: 0.9 + 0.2 * roll(), late: late(), slate,
  });
  const talk = (x: number, z: number) => {
    const phase = roll() * 6;
    for (const side of [0, 1] as const) walkers.push({ stops: [{ x: x + side * 1.35, z, face: (side ? -1 : 1) * 1.46, rest: 1e5 }], talk: { seed: phase, side } });
  };
  /** The people of one place. A line that is being changed has its own, who stay when the farm stands. */
  const serve = (i: number) => {
    const x = at[i]!, { console, belt } = LINE;
    if (lines[i] === 'refit') {
      walkers.push({ site: true, stops: [{ x: x + 2.1, z: -5.45, deed: 'weld', face: BACK, rest: 1e5, exact: true }] }, { site: true, slate: true, stops: [{ x: x + 4.35, z: -5.3, deed: 'read', face: BACK + 0.5, rest: 1e5 }] });
      return;
    }
    if (lines[i] === 'free') { inspect(x + 2.6, x + 6.2, -5.6); return; }
    // Both hands on the edge of the belt, where the packages go by.
    const pack = (dx: number, rest: number): Stop[] => facing({ x: x + LINE.packer + dx, z: belt.z + belt.wide / 2 + 0.08 + 0.45, deed: 'work', face: BACK, rest, exact: true, touch: { y: belt.y + 0.05, z: 0.5, wide: 0.24, flat: true, quiet: true } });
    const board = (dx: number, rest: number): Stop[] => facing({ x: x + console.x + dx, z: console.z + 0.62, deed: 'work', face: BACK, rest, exact: true, touch: { y: 1.02, z: 0.45, wide: 0.16, flat: true } });
    walkers.push({ stops: tasks([pack(-0.35, 6 * BEAT), pack(0.4, 5 * BEAT), [read(x + LINE.packer + 0.9, -4.95, 7)]], roll, 9), late: late() });
    walkers.push({ stops: tasks([board(0, 21), board(0, 15), [read(x + 4.05, -5.2, 7)], [read(x + 3.5, -4.9, 8)]], roll, 9), slate: false, late: late() });
  };

  /** Up one flight, along the walk over it between two rows of plants, and down again. In line with the
   * steps from the foot to the landing: nobody stops on them. */
  const climb = (i: number, stops: readonly Stop[]): Stop[] => {
    const f = flightAt(i), low = f.y ?? 0, y = walkAt(i).y, w = walkAt(i), step = { pace: 0.6, exact: true };
    const at = (z: number, h: number, face: number): Stop => ({ x: f.x, z, y: h, face, rest: 1.1, pace: 0.6 }), first: Stop = { x: f.x, z: f.z, y: low, ...step }, last: Stop = { x: f.x, z: f.z - f.count * f.run, y, ...step }, on: Stop = { x: TERRACE.to - 0.7, z: w.z - 0.02, y };
    // They stand for a moment at each end of a flight and turn there: the corner is a sharp one.
    const foot = f.z + 0.34, top = last.z - 0.5;
    return [{ ...at(foot, low, BACK), exact: true }, first, last, at(top, y, -RIGHT), on, ...stops.map((s) => ({ ...s, y })), on, at(top, y, 0), last, first, at(foot, low, -RIGHT)];
  };
  walkers.push({ stops: tasks([desk(-0.45, 20), desk(0.45, 16), [read(DESK.x, -4.25, 9)]], roll, 9) });
  const cook = cooksAt(lines);
  if (cook < 0) inspect(at[0]! + 1.2, at[0]! + 5.2, -4.75, true);
  else { const post = cookPost(at[cook]!); walkers.push({ stops: [...tool(post, 'ladle', 'work', 26), read(post.x + 0.5, -4.85, 6), ...tool(post, 'ladle', 'work', 19), { x: post.x + 0.9, z: -4.9, deed: 'stand', face: BACK - 0.5, rest: 5 }], late: 2 }); }
  walkers.push({ stops: [
    ...tool(RAKE_POST, 'rake', 'rake', 32), { x: RAKE_POST.x - 0.7, z: RAKE_POST.z + 1.5, deed: 'read', face: BACK - 0.5, rest: 7 },
    ...tool(RAKE_POST, 'rake', 'rake', 25), { x: RAKE_POST.x - 0.6, z: RAKE_POST.z + 1.6, deed: 'stand', face: 0.8, rest: 6 },
  ], late: 3 });
  // One harvest case at a time: from the steps to the drum, and the empty case back.
  const case_ = (i: number, deed: 'lift' | 'drop') => take(STANDS[i]!.x, 0, STANDS[i]!.z, BACK, deed), aisle = (i: number, carry: boolean): Stop => ({ x: STANDS[i]!.x + (i ? -0.7 : 0.7), z: -4.75, carry });
  walkers.push({ pace: 1.05, late: late(), stops: [
    ...case_(0, 'lift'), aisle(0, true), aisle(1, true), ...case_(1, 'drop'), { x: STANDS[1].x - 0.1, z: -4.85, rest: 16, face: BACK, deed: 'read' },
    ...case_(1, 'lift'), aisle(1, true), aisle(0, true), ...case_(0, 'drop'), { x: STANDS[0].x - 0.2, z: -4.85, rest: 17, face: BACK, deed: 'read' },
  ] });
  walkers.push({ stops: [...tool(CAN_POST, 'can', 'hose', 23), read(CAN_POST.x + 0.6, -4.95, 8, BACK - 0.3), ...tool(CAN_POST, 'can', 'hose', 18), { x: CAN_POST.x - 0.7, z: -4.95, deed: 'stand', face: BACK, rest: 6 }], late: 7 });
  walkers.push({ stops: tasks([tool(VALVES.post, 'feed valve', 'valve', 19), [read(VALVES.post.x + 0.6, -4.9, 8, BACK + 0.5)], tool(VALVES.post, 'feed valve', 'valve', 13)], roll, 7), late: 4 });
  serve(0);
  walkers.push({ stairs: flightAt(0), stops: [...tool(SICKLE_POST, 'sickle', 'hose', 27), read(SICKLE_POST.x - 0.7, -4.9, 7, BACK + 0.3), ...tool(SICKLE_POST, 'sickle', 'hose', 20),
    // Then up between the first two rows, to see which fruit is ready. By the free way and not
    // along the first step: whoever makes room for the harvest case there would walk into it.
    { x: 22.2, z: AISLES[0] }, { x: 25.4, z: AISLES[0] }, { x: 26.1, z: -4.5 }, ...climb(0, [read(20.6, walkAt(0).z - 0.02, 12), { x: 16.9, z: walkAt(0).z - 0.02, deed: 'signal', face: 0.3, rest: 6 }, read(18.2, walkAt(0).z - 0.02, 9, 0)]), { x: 26.1, z: -4.5 }, { x: 25.4, z: AISLES[0] }, { x: 22.2, z: AISLES[0] }], late: 5 });
  walkers.push({ stops: tasks([[{ x: gate - 1.4, z: -6.2, deed: 'signal', face: BACK, rest: 6 }], [read(gate + 1.5, -6.3, 12)], [{ x: gate, z: -5.6, deed: 'signal', face: BACK - 0.2, rest: 5 }], [read(gate - 2.0, -5.5, 9)]], roll), late: late() });
  walkers.push({ stops: tasks([[read(2.4, -1.2, 5)], [read(L * 0.4, -1.2, 7)], [read(L * 0.62, -1.2, 5, BACK + 0.2)], [read(L - 2, -1.2, 6)]], roll), slate: true, late: late() });
  // Somebody lives between the upper rows: from the second walk to the third and back.
  const upper = walkAt(1), high = walkAt(2);
  walkers.push({ stairs: flightAt(2), late: 4 + roll() * 8, stops: [
    { x: 21.4, z: upper.z - 0.02, y: upper.y, deed: 'read', face: BACK, rest: 14 }, { x: 16.3, z: upper.z - 0.02, y: upper.y, deed: 'signal', face: BACK - 0.2, rest: 7 }, { x: TERRACE.to - 0.7, z: upper.z - 0.02, y: upper.y },
    ...climb(2, [read(20.2, high.z - 0.02, 15), read(14.8, high.z - 0.02, 11, 0), read(22.7, high.z - 0.02, 8, BACK + 0.2)]),
  ] });
  for (let w = 1; w < n; w++) {
    serve(w);
    const x = towersAt(level)[w - 1]!;
    inspect(x - 0.7, x + 1, UPSTAIRS.z, false, UPSTAIRS.y);
  }
  // They stay for good: the free way passes clear of them, and nobody works behind them.
  talk(13.3, -4.95);
  inspect(2.7, 4.2, -4.7, true);
  // Beside the cook, past the fitters, or before the machine: a step away from the next one who looks on.
  // No slate in their hands: they follow each other to the service lamp, and it would touch the one ahead.
  for (let w = 1; w < n; w++) { const from = at[w]! + (cook === w ? 8.1 : lines[w] === 'refit' ? 6 : 0.2); inspect(from, from + 1.4, -4.8); }
  if (n > 1) talk(8.7, -7.1);
  if (n > 2) talk(9.2, -9.2);
  const block = (x: number, z: number, hx: number, hz: number): Block => ({ x, z, hx, hz });
  const blocks: Block[] = [
    { ...ROSTER, hx: 0.62, hz: 0.4 }, { ...board, hx: 0.62, hz: 0.4 }, block(VALVES.x, VALVES.z, 0.95, 0.5), block(VALVES.post.x - 0.46, VALVES.post.z, 0.34, 0.34),
    ...STANDS.map((p) => ({ ...p, hx: 0.28, hz: 0.2 })), block(DESK.x, DESK.z, 1.2, 0.46), { ...SERVICE.post, hx: 0.2, hz: 0.2 },
    block(SICKLE_POST.x, SICKLE_POST.z - 0.72, 0.2, 0.2),
    // The front of the first step: whoever makes room for somebody stays clear of it.
    block((TERRACE.from + TERRACE.to) / 2, TERRACE.near - 0.15, (TERRACE.to - TERRACE.from) / 2, 0.2),
    // The two front pillars of the great vault, clear of a slate held by whoever goes by.
    ...[HALL.from + HALL.rib / 2, HALL.to - HALL.rib / 2].map((x) => block(x, HALL.z + HALL.radius, 0.36, 0.42)),
    ...at.flatMap((x, i) => (lines[i] === 'line' ? [block(x + LINE.console.x, LINE.console.z, 0.42, 0.24), block(x + LINE.mast.x, LINE.mast.z, 0.16, 0.16)]
      : lines[i] === 'refit' ? [block(x + 3.2, -6.6, 3.2, 0.7)] : [])),
    ...(cook < 0 ? [] : [block(at[cook]! + LINE.pot.x, LINE.pot.z, 0.3, 0.2)]),
    ...(trouble ? [block(TROUBLE.x, TROUBLE.z, TROUBLE.hx + 0.1, TROUBLE.hz + 0.1)] : []),
  ];
  // A loose row on each side of the way, under the service lamp, so that nobody has to pass between two
  // others. The front one stands on the lane that the tug has left for one of its ends. The back one
  // leaves the way of the harvest case and the way out of each post free.
  const { x: mid } = SERVICE.lamp, spot = (x: number, z: number, to: number) => ({ x: +x.toFixed(2), z, face: Math.atan2(mid - x, to - z) }), off = (p: { x: number }) => Math.abs(p.x - mid);
  const places = [...Array.from({ length: 14 }, (_, i) => spot(mid - 9.5 + i * 1.16, -2.8, -0.6)), ...[-9.5, -5.95, -2.54, -1.4, 2.2].map((d) => spot(mid + d, -5.1, -1))].sort((p, q) => off(p) - off(q));
  places.push(spot(mid - 1.4, -1.3, 0), spot(mid + 1.4, -1.3, 0));
  return {
    drivers: [{ id: 'cart', late: 6, body: { half: 0.76, front: 2.5, back: 0.85 }, way: new Way({ x: TUG.from, z: TUG.z, yaw: RIGHT }, [{ rest: 9, tag: 'load' }, { go: tugWay(level) }, { rest: 11, tag: 'load' }, { go: -tugWay(level) }], 1.9, 0.7) }],
    walkers, blocks, floors: [0, UPSTAIRS.y], wait: { ways: AISLES, places },
  };
}
