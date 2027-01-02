/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §§14.223, 14.237 | docs/ANIMATION.md §35 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 | docs/ANIMATION.md §18 */
import { onSpiral } from './gait';
import { BALCONY, BELT, BENCH, BRIDGE, CONSOLE, CONTROL, DESK, doorOf, DOSER, FLOORS, inPod, JAR_STAND, JARS, LIFT, linesOf, PACK_STANDS, podStand, SPIRAL, stairOf, TABLE, wheelsAt, type Stand } from './labPlan';
import { dice, facing, type Stop } from './rounds';
import { levelOf } from './sidePlan';
import { take } from './storeCrew';
import type { Shift, Walker } from './traffic';

const BACK = Math.PI;
const STAIRS = stairOf();
type Place = readonly [x: number, z: number];
const full = { carry: true } as const;

/** Up or down in the cabin with a case in both hands: in, and out backwards, so that nothing turns between its panes. */
const ride = (from: number, to: number): Stop[] => {
  const { x, wait } = LIFT, z = LIFT.z + 0.15, holds = { deed: 'hold', face: BACK, ...full } as const;
  return [{ x, z: wait, y: from, rest: 3, pace: 0.7, ...holds }, { x, z, y: from, rest: 3, pace: 0.8, keep: true, ...holds }, { x, z, y: to, rest: 3, pace: 0.6, keep: true, ...holds }, { x, z: wait, y: to, face: BACK, ...full }];
};
/** From the lift to the stand of a pod, on its floor. The way to a high bridge is slanted: nobody turns sharply with a case in both hands. */
function wayTo(line: number): Stop[] {
  const door = doorOf(line), y = FLOORS[line + 1]!, p = (x: number, z: number): Stop => { const [X, , Z] = inPod(line, x * door, 0, z); return { x: X, z: Z, y, ...full }; };
  const mid = (BALCONY.from + BALCONY.to) / 2, ways: Stop[] = line === 0 ? [{ x: mid, z: -11.5, y, ...full }, { x: mid, z: -6.96, y, ...full }] : [{ x: LIFT.x - door * 1.3, z: BRIDGE.z, y, ...full }];
  return [...ways, p(3.7, line ? BRIDGE.door + 0.08 : 1.84), p(3, 2.05), p(2.2, 2.72)];
}
/** From a floor to another one by the spiral stair, one turn a floor. They turn on each landing where they stand,
 * once both feet are down: the legs never cross. */
const climb = (from: number, to: number): Stop[] => {
  const way = Math.sign(to - from), first = 16 * from - 1, last = 16 * to - 1, n = Math.abs(last - first) * 2;
  const landing = (floor: number, u: number, face: number, rest: number): Stop => { const { x, z } = onSpiral(STAIRS, u); return { x, y: FLOORS[floor], z, face, rest, pace: 0.5 }; };
  return [landing(from, first, (way * Math.PI) / -2, 1.6), ...Array.from({ length: n - 1 }, (_, i) => { const { x, y, z } = onSpiral(STAIRS, first + (way * (i + 1)) / 2); return { x, y, z, pace: 0.55 }; }), landing(to, last, onSpiral(STAIRS, last).yaw + (way < 0 ? Math.PI : 0), 1.2), landing(to, last, 0, 1.6)];
};

/** Everybody who may serve the lab, the most useful first. Each one keeps to a stretch of their own,
 * under a roof, and so does each way to a lamp: nobody ever crosses anybody. The first stop of each
 * round is where they leave it from: on the spot, with free hands. */
export function labShift(level: number, seed: string, making: boolean): Shift {
  const n = levelOf(level), wheels = wheelsAt(n), roll = dice(seed + '|lab'), late = () => roll() * 40;
  const person = (stops: Stop[], gather: Stop[] | undefined, pace = 0.9, slate = false): Walker => ({ stops, pace, late: late(), slate, ...(gather && { gather }) });
  const read = (x: number, y: number, z: number, rest: number, face = BACK, more: Partial<Stop> = {}): Stop => ({ x, y, z, rest, face, deed: 'read', ...more });
  const stay = (x: number, y: number, z: number, rest = 5): Stop => ({ x, y, z, rest, face: BACK });
  /** From the first stop to the place where they wait, face to the viewer's side of their lamp. */
  const waits = ({ x, y, z }: Stop, [tx, tz]: Place, face = 0.25): Stop[] => [{ x, y, z }, { x: tx, y, z: tz, face }];
  const flat = (x: number, y: number, front: number, rest: number, high: number): Stop[] => facing({ x, y, z: front + 0.36, deed: 'work', face: BACK, rest, exact: true, touch: { y: high, z: 0.5, wide: 0.19, flat: true } });

  // On the terrace.
  const front = DESK.z + DESK.front, seat = stay(DESK.x, 0, -3.4);
  const operator = { ...person([seat, ...flat(DESK.x - 0.45, 0, front, 21, DESK.top), stay(DESK.x, 0, -3.5, 6), ...flat(DESK.x + 0.45, 0, front, 17, DESK.top)], waits(seat, [4.2, -2.75])), late: 0 };
  // Reads the samples of the reactors at the control table.
  const analyst = (dx: number, to: number) => {
    const x = CONTROL.x + dx, rest = stay(x, 0, -3.45, 6), edge = CONTROL.z + CONTROL.depth / 2;
    return person([rest, ...flat(x, 0, edge, 20, CONTROL.top), read(x + 0.15, 0, -3.5, 10, BACK - 0.25), ...flat(x, 0, edge, 14, CONTROL.top)], waits(rest, [to, -2.75]), 0.9, true);
  };
  const look = (a: number, b: number, z: number, to: Place, slate = true) => {
    const rest = stay((a + b) / 2, 0, z + 0.3);
    return person([rest, read(a, 0, z, 14), read((a + b) / 2, 0, z + 0.05, 9, BACK - 0.3), read(b, 0, z, 9, BACK + 0.15, { deed: 'signal' })], waits(rest, to), 0.9, slate);
  };
  const pack = () => {
    const { x, z } = BELT.console, edge = z + CONSOLE.front, rest = stay(x, 0, -1.8, 6);
    return person([rest, ...flat(x, 0, edge, 16, CONSOLE.top), read(x + 0.3, 0, -1.85, 8, BACK - 0.2), ...flat(x, 0, edge, 13, CONSOLE.top)], waits(rest, [19.15, -1.75]), 0.9, true);
  };
  // One case of medicine: to the other stand, a pause, and back.
  const carry = ([a, b]: readonly Stand[], to: Place) => {
    // They come to a stand and leave it straight, so that the arms are square to the case.
    const mid = (a!.x + b!.x) / 2, z = -1.62, rest = stay(mid, 0, -1.8), hold = (s: Stand, deed: 'lift' | 'drop') => take(s.x, s.y, s.z, s.face, deed), lane = (s: Stand): Stop => ({ x: s.x, y: 0, z, ...full });
    return person([rest, { ...lane(a!), carry: false }, ...hold(a!, 'lift'), lane(a!), lane(b!), ...hold(b!, 'drop'), read(mid + 0.2, 0, -1.9, 13), { ...lane(b!), carry: false }, ...hold(b!, 'lift'), lane(b!), lane(a!), ...hold(a!, 'drop')], waits(rest, to), 0.95);
  };
  // The accessory has its own work: its maker does not gather while one is on the bench.
  const bx = BENCH.x, edge = BENCH.console + 0.17, off = stay(bx, 0, -2.55, 6);
  const maker = person(making ? [off, ...flat(bx - 0.5, 0, edge, 23, CONSOLE.top), read(bx + 0.3, 0, -2.65, 6), ...flat(bx + 0.5, 0, edge, 19, CONSOLE.top)] : [off, read(bx - 0.4, 0, -2.75, 14), read(bx + 0.5, 0, -2.7, 11, BACK + 0.2)], making ? undefined : waits(off, [27.2, -2.6]));

  /** The jars of the first lines first: one case goes up in the lift, stays at the pod for a dose, and comes back. */
  const rider = (): Walker => {
    const { x, z } = JAR_STAND, rest = stay(x, 0, -5.95, 6), yard: Stop[] = [{ x: 13.35, z: -7.3, y: 0, ...full }, { x: 14.7, z: -9.7, y: 0, ...full }], back = (s: Stop[]) => [...s].reverse();
    // After each trip they are back where the round begins: a stop of the lines keeps them for one trip at most.
    const trips = linesOf(n).flatMap((i): Stop[] => {
      const y = FLOORS[i + 1]!, s = podStand(i), way = wayTo(i), [rx, , rz] = inPod(i, 1.85 * doorOf(i), 0, 2.62), hold = (deed: 'lift' | 'drop') => take(s.x, s.y, s.z, s.face, deed);
      return [...(i ? [{ ...rest, leaves: true }] : []), ...take(x, 0, z, BACK, 'lift'), ...yard, ...ride(0, y), ...way, ...hold('drop'), read(rx, y, rz, 12), ...hold('lift'), ...back(way), ...ride(y, 0), ...back(yard), ...take(x, 0, z, BACK, 'drop')];
    });
    return { ...person([rest, ...trips], [{ x: rest.x, y: 0, z: rest.z }, { x: 12.45, z: -4.2 }, { x: 11.5, z: -2.8, face: 0.25 }], 0.95), lift: true };
  };
  /** Up the spiral stair, a look from each floor, and down again. */
  const climber = (): Walker => {
    // They look from well behind the way of the jars, which goes past them on the second floor.
    const foot: Stop = stay(SPIRAL.x, 0, -11.9, 9), look = (floor: number, rest: number): Stop => ({ x: SPIRAL.x, y: FLOORS[floor], z: -12.55, rest, face: 0, deed: 'read' });
    return { ...person([foot, ...climb(0, 1), look(1, 9), ...climb(1, 2), look(2, 12), ...climb(2, 3), look(3, 16), ...climb(3, 0)], waits(foot, [12.9, -10.9]), 0.8, true), stairs: STAIRS };
  };

  // In each pod: before the cabin, before the reactor, at its wheel and at the filling table.
  const doses = (i: number) => {
    const [x, y, ledge] = inPod(i, (DOSER.from + DOSER.to) / 2, 0, DOSER.ledge), rest = stay(x, y, ledge + 1.1);
    return person([rest, ...flat(x, y, ledge, 19, DOSER.top), read(x + 0.15, y, ledge + 1, 8, BACK - 0.2), ...flat(x, y, ledge, 15, DOSER.top)], waits(rest, inFront(i, -2.5, 1.1)));
  };
  const reads = (i: number) => {
    const [x, y, z] = inPod(i, -1.05, 0, 0.25), rest = stay(x, y, z + 0.35);
    return person([rest, read(x - 0.2, y, z, 15, BACK - 0.3), read(x + 0.05, y, z + 0.1, 7, BACK, { deed: 'stand' }), read(x + 0.15, y, z, 12, BACK + 0.1)], waits(rest, inFront(i, -0.75, 1.35)), 0.85, true);
  };
  const turns = (id: number, to: Place) => {
    const post = wheels[id]!, wheel = (seconds: number) => facing({ ...post, deed: 'valve', rest: seconds, exact: true, uses: 'line ' + id });
    // Between two turns they stay one step straight behind the wheel: whoever comes from the side still turns while their hands take it.
    const { x, z } = wheel(1)[0]!, rest = stay(x, post.y, z, 6);
    return person([rest, ...wheel(19), read(x, post.y, z, 8, BACK + 0.3), ...wheel(13)], waits(rest, to));
  };
  const watch = (i: number, seconds: readonly [number, number]) => {
    const [x, y, z] = inPod(i, TABLE.x, 0, CONSOLE.z + CONSOLE.front), rest = stay(x, y, z + 0.78, 6);
    return person([rest, ...flat(x, y, z, seconds[0], CONSOLE.top), read(x + 0.2, y, z + 0.78, 8, BACK - 0.2), ...flat(x, y, z, seconds[1], CONSOLE.top)], waits(rest, inFront(i, 2.65, 1.55)));
  };
  function inFront(i: number, x: number, z: number): Place { const [X, , Z] = inPod(i, x, 0, z); return [X, Z]; }
  const picks = look(JARS.x - 0.5, JARS.x + 0.5, -3.95, [9.7, -2.75]);

  const team = making ? [maker] : [];
  const walkers: Walker[] = [
    operator, doses(0), analyst(-0.75, 6), watch(0, [18, 15]), rider(), reads(0), ...team,
    climber(), turns(1, inFront(0, 0.95, 1.45)), carry(PACK_STANDS, [22.65, -1.75]), pack(), picks, turns(0, [6.9, -6.55]), ...(making ? [] : [maker]),
  ];
  for (const i of linesOf(n).slice(1)) walkers.push(doses(i), watch(i, [14, 17]), reads(i), turns(i + 1, inFront(i, 0.95, 1.45)), ...(i === 1 ? [analyst(0.8, 7.8), look(29.9, 30.7, -3.2, [29.3, -2.7])] : [look(20.5, 20.9, -2, [20.9, -1.75]), look(7.4, 8.2, -6.65, [8.7, -6.6])]));
  return { drivers: [], walkers, apart: true, floors: FLOORS };
}
