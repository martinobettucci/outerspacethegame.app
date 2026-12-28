/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 */
/** @spec docs/BACKLOG.md#O1-59 | docs/ANIMATION.md §18 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/ANIMATION.md §18 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @spec docs/BACKLOG.md#O1-76 | docs/BACKLOG.md#O1-78 | docs/DAT.md §14.96 */
/** @verifies docs/BACKLOG.md#O1-76 | docs/BACKLOG.md#O1-78 | docs/ANIMATION.md §§8, 18 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { describe, expect, it } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { moor, portShift, type Door, type Reach } from './portCrew';
import { dice, Round, tasks, type Stop } from './rounds';
import { BELLY, berthsOf, HULL_METRES } from './sidePlan';
import { depotShift } from './depotCrew';
import { storeShift } from './storeCrew';
import { Traffic, type Shift } from './traffic';
import { waterShift } from './waterCrew';

const DT = 1 / 15;
/** Follows a room without a picture, and reports every contact. */
function watch(shift: Shift, hands: number, minutes: number) {
  const yard = new Traffic(shift, hands), contacts: string[] = [], still = yard.people.map(() => 0);
  const seen = yard.people.map(() => new Set<string>()), travelled = yard.people.map(() => 0);
  let longest = 0;
  for (let t = 0; t < minutes * 60; t += DT) {
    const was = yard.people.map((p) => p.gone);
    yard.tick(DT);
    const load = shift.falling?.(t + DT);
    yard.people.forEach((p, i) => {
      travelled[i]! += p.gone - was[i]!;
      const waits = p.waited > 0;
      still[i] = waits ? still[i]! + DT : 0;
      longest = Math.max(longest, still[i]!);
      seen[i]!.add([Math.round(p.x), Math.round(p.z)].join());
      if (p.y > 0.3) return;
      yard.people.slice(i + 1).forEach((q, k) => {
        if (q.y < 0.3 && Math.hypot(p.x - q.x, p.z - q.z) < 0.5) contacts.push(`people ${i} and ${i + 1 + k} at ${t.toFixed(1)} s, ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
      });
      for (const [k, m] of yard.machines.entries()) {
        const s = Math.sin(m.yaw), c = Math.cos(m.yaw), dx = p.x - m.x, dz = p.z - m.z, across = dx * c - dz * s, along = dx * s + dz * c;
        if (Math.abs(across) < m.body.half + 0.2 && along > -m.body.back - 0.2 && along < m.body.front + 0.2) contacts.push(`person ${i} and machine ${k} at ${t.toFixed(1)} s, ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
      }
      // Whoever climbs stairs or takes a case has the thing in front of them.
      if (p.y > 0 || p.beat.strict || p.beat.left === 0) return;
      for (const b of [...(shift.blocks ?? []), ...(load ? [load] : [])])
        if (Math.abs(p.x - b.x) < b.hx + 0.1 && Math.abs(p.z - b.z) < b.hz + 0.1) contacts.push(`person ${i} and a load at ${t.toFixed(1)} s, ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    });
  }
  return { contacts, longest, seen, travelled, yard };
}
const doors = (level: number, taken: readonly number[]) => new Map<number, Door>(berthsOf(level).flatMap((b, i) => {
  const length = HULL_METRES[b.size];
  // A hull as wide as a box: how far it reaches along one way, seen from the middle of its berth.
  const s = Math.sin(b.yaw), c = Math.cos(b.yaw), reach: Reach = (out, way) => (at) => {
    let most = 0;
    for (let u = -0.5; u <= 0.5; u += 0.02) for (const v of [-0.28, 0.28]) { const x = (u * s + v * c) * length, z = (u * c - v * s) * length; if (Math.abs(x * way[0] + z * way[1] - at) < 0.4) most = Math.max(most, x * out[0] + z * out[1]); }
    return most;
  };
  return taken.includes(i) ? [[i, moor(b, i, { length, height: length * 0.27, belly: BELLY[b.size] }, reach)] as const] : [];
}));

describe('people of a room give way', () => {
  const depots = [1, 2, 3].flatMap((level) => ['a', 'b'].map((seed) => [level, seed] as const));
  it.each(depots)('depot of level %i, building %s: the weighing line stays clear for twelve minutes', (level, seed) => {
    const hands = crewShown(6, level), shift = depotShift(level, seed);
    const { contacts, longest, travelled, yard } = watch(shift, hands, 12);
    expect(yard.people).toHaveLength(hands);
    expect(contacts.slice(0, 5)).toEqual([]);
    expect(longest).toBeLessThan(45);
    expect(travelled.filter((d) => d > 20).length).toBeGreaterThan(hands / 2);
  }, 60_000);
  const plants = [1, 2, 3].flatMap((level) => ['a', 'b'].map((seed) => [level, seed, level === 2] as const));
  it.each(plants)('water plant of level %i, building %s, leak %s: everybody keeps their task without a collision', (level, seed, leak) => {
    const hands = crewShown(6, level), { contacts, longest, travelled, yard } = watch(waterShift(level, seed, leak), hands, 12);
    expect(yard.people.length + yard.machines.length).toBe(hands);
    expect(contacts.slice(0, 5)).toEqual([]);
    expect(longest).toBeLessThan(45);
    expect(travelled.filter((d) => d > 20).length).toBeGreaterThan(hands / 2);
  }, 60_000);
  const stores = [1, 2, 3].flatMap((level) => ['a', 'b'].map((seed) => [level, seed, level !== 2] as const));
  it.each(stores)('warehouse of level %i, building %s: nobody touches anybody, a machine or a load', (level, seed, stocked) => {
    const { contacts, longest, travelled } = watch(storeShift(level, stocked, seed), crewShown(6, level), 12);
    expect(contacts.slice(0, 5)).toEqual([]);
    expect(longest).toBeLessThan(45);
    expect(travelled.filter((d) => d > 20).length).toBeGreaterThan(travelled.length / 2);
  }, 60_000);
  const ports = ([[1, [0, 1]], [1, []], [1, [1]], [2, [0, 2]], [3, [0, 1, 2, 3, 4, 5]], [3, [3, 5]]] as const).flatMap(([level, taken]) => ['a', 'b'].map((seed) => [level, taken, seed] as const));
  it.each(ports)('port of level %i with hulls at %j, building %s', (level, taken, seed) => {
    const { contacts, longest } = watch(portShift(level, doors(level, taken), seed), crewShown(6, level), 12);
    expect(contacts.slice(0, 5)).toEqual([]);
    expect(longest).toBeLessThan(45);
  }, 60_000);
  it('two people who meet on a line pass on their right', () => {
    const line = (from: number, to: number): Stop[] => [{ x: from, z: -3, rest: 1 }, { x: to, z: -3, rest: 1 }];
    const yard = new Traffic({ drivers: [], walkers: [{ stops: line(0, 20) }, { stops: line(20, 0), late: 3 }] }, 2);
    let nearest = Infinity;
    for (let t = 0; t < 120; t += DT) { yard.tick(DT); const [a, b] = yard.people; nearest = Math.min(nearest, Math.hypot(a!.x - b!.x, a!.z - b!.z)); }
    expect(nearest).toBeGreaterThan(0.6);
  });
  it('shows nobody beyond the staff, and never machines only', () => {
    const shift = storeShift(3, true, 'a'), few = new Traffic(shift, 2);
    expect([few.machines.length, few.people.length]).toEqual([1, 1]);
    expect(new Traffic(shift, 24).people.length + new Traffic(shift, 24).machines.length).toBe(24);
  });
  it('starts a room in small pieces, and it is the same room', () => {
    const shift = storeShift(3, true, 'a'), opening = Traffic.open(shift, 24), at = (t: Traffic) => [...t.people, ...t.machines].map((o) => [o.x, o.z, o.yaw, o.clock]);
    let pieces = 0, step = opening.next();
    for (; !step.done; step = opening.next()) pieces++;
    expect(pieces).toBeGreaterThanOrEqual(30);
    expect(at(step.value)).toEqual(at(new Traffic(shift, 24)));
  });
});

describe('rounds', () => {
  it('change from one building to another, never from one visit to the next', () => {
    const at = (seed: string) => storeShift(1, true, seed).walkers.map((w) => w.stops.map((s) => s.x.toFixed(2)).join());
    expect(at('a')).toEqual(at('a'));
    expect(at('a')).not.toEqual(at('b'));
  });
  it('do not repeat the same short path: a round holds several tasks and lasts over a minute', () => {
    for (const w of [...storeShift(3, true, 'a').walkers, ...portShift(3, doors(3, [0, 2]), 'a').walkers]) {
      if (w.stops.length === 1) continue;
      expect(new Round(w.stops, w.pace ?? 1.25).lap).toBeGreaterThan(50);
      expect(w.stops.length, JSON.stringify(w.stops)).toBeGreaterThan(4);
    }
  });
  it('close: a case is taken where it was last set down, all round the day', () => {
    const carriers = [...storeShift(3, true, 'a').walkers, ...portShift(3, doors(3, [0, 2]), 'a').walkers].filter((w) => w.stops.some((s) => s.carry));
    expect(carriers.length).toBeGreaterThan(3);
    for (const { stops } of carriers) {
      const held = stops.filter((s) => s.load);
      expect(held.length % 2).toBe(0);
      held.forEach((s, i) => { if (s.deed === 'lift') expect(s.load).toEqual(held.at(i - 1)!.load); });
    }
  });
  it('never give the same task twice in a row', () => {
    const list = tasks([[{ x: 1, z: 0 }], [{ x: 2, z: 0 }], [{ x: 3, z: 0 }]], dice('x'), 40).map((s) => s.x);
    list.forEach((x, i) => { if (i) expect(x).not.toBe(list[i - 1]); });
  });
  it('rest at a post, then walk without a jump, and come back', () => {
    const round = new Round([{ x: 0, z: 0, rest: 2, deed: 'read', face: 1 }, { x: 4, z: 0, carry: true }, { x: 4, z: 3 }], 1);
    expect(round.at(1)).toMatchObject({ x: 0, z: 0, deed: 'read' });
    expect(round.at(7)).toMatchObject({ deed: 'carry', moving: true });
    for (let t = 0; t < 40; t += 0.1) {
      const a = round.at(t), b = round.at(t + 0.1);
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThanOrEqual(0.1 + 1e-6);
    }
    expect(round.at(3).x).toBeCloseTo(round.at(3 + round.lap).x);
  });
});
