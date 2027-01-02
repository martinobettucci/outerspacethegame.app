/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 | docs/ANIMATION.md §36 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/ANIMATION.md §18 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 */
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
import { Way } from './drive';
import { Traffic, type Shift } from './traffic';
import { waterShift } from './waterCrew';
import { farmShift, type LinePlace } from './farmCrew';

const DT = 1 / 15;
/** Follows a room without a picture, and reports every contact. */
function watch(shift: Shift, hands: number, minutes: number, change?: (yard: Traffic, seconds: number) => void) {
  const yard = new Traffic(shift, hands), contacts: string[] = [], still = yard.people.map(() => 0);
  const seen = yard.people.map(() => new Set<string>()), travelled = yard.people.map(() => 0);
  let longest = 0;
  for (let t = 0; t < minutes * 60; t += DT) {
    const was = yard.people.map((p) => p.gone);
    change?.(yard, t);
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
        // In file, one behind the other: the feet reach further than the shoulders.
        const strides = (i: number, o: typeof p) => o.away && o.gone - was[i]! > DT * 0.5, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
        if (d < 0.75 && strides(i, p) && strides(i + 1 + k, q) && Math.cos(p.yaw - q.yaw) > 0.9 && Math.abs(dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) > 0.8 * d) contacts.push(`people ${i} and ${i + 1 + k} on each other's heels at ${t.toFixed(1)} s, ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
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

describe('a crew that waits for its line', () => {
  const plants = [1, 2, 3].flatMap((level) => ['a', 'b'].map((seed) => [level, seed, level === 2] as const));
  it.each(plants)('water plant of level %i, building %s, leak %s: four stops and starts, at any moment, without a contact', (level, seed, leak) => {
    const hands = crewShown(6, level), shift = waterShift(level, seed, leak), seen: { on: boolean; far: number; standing: number; idle: number; holds: number }[] = [];
    // The second start comes while people still walk to the lamp, the third stop while they walk back.
    const plan = [[20, true], [140, false], [200, true], [208, false], [216, true], [340, false], [400, true], [520, false]] as const;
    let on = false;
    const { contacts, longest, yard } = watch(shift, hands, 12, (yard, t) => {
      const last = plan.filter(([at]) => at <= t).at(-1), next = !!last?.[1];
      if (next !== on) {
        const down = yard.people.filter((p) => p.y < 0.05), spots = shift.wait!.places;
        seen.push({ on, far: Math.max(...down.map((p) => Math.min(...spots.map((s) => Math.hypot(s.x - p.x, s.z - p.z))))), standing: down.filter((p) => p.deed === 'stand').length, idle: down.length, holds: yard.machines.filter((m) => m.moving).length });
        yard.rest(on = next);
      }
    });
    expect(contacts.slice(0, 5)).toEqual([]);
    expect(longest).toBeLessThan(45);
    // At the end of each long stop everybody on the floor stands under the lamp, and the tug stands at an end of its way.
    for (const i of [1, 5, 7]) { expect(seen[i]!.on).toBe(true); expect(seen[i]!.far, 'stop ' + i).toBeLessThan(0.1); expect(seen[i]!.standing).toBe(seen[i]!.idle); expect(seen[i]!.holds).toBe(0); }
    expect(yard.people.every((p) => !p.away)).toBe(true);
  }, 60_000);
  it.each([[1, 'b', 71], [2, 'b', 37], [3, 'b', 37], [3, 'a', 71]] as const)('water plant of level %i, building %s, stopped at %i s: everybody has gathered within two minutes, and is back at work as soon', (level, seed, start) => {
    const yard = new Traffic(waterShift(level, seed, false), crewShown(6, level)), run = (seconds: number) => { for (let t = 0; t < seconds; t += DT) yard.tick(DT); };
    run(start); yard.rest(true); run(120);
    for (const p of yard.people.filter((p) => p.y < 0.05)) expect(Math.hypot(p.x - p.place!.x, p.z - p.place!.z), `${p.x} ${p.z}`).toBeLessThan(0.05);
    yard.rest(false); run(120);
    expect(yard.people.filter((p) => p.away)).toEqual([]);
  }, 60_000);
  // Each of these once left two people face to face, or somebody stopped beside the way of another.
  it.each([
    [3, 'c', [8, 25]], [3, 'a', [63, 65, 72, 120, 257, 301]], [3, 'd', [18, 140, 241, 302, 417, 448]], [2, 'b', [94, 131, 265, 296, 332, 363, 413, 415, 479, 500]],
    [3, 'd', [155, 178, 191, 349, 397, 405, 437, 443, 478, 500]], [3, 'd', [73, 223, 270, 313]], [3, 'h', [68, 145, 236, 258, 307, 345, 353, 366, 461, 500]], [3, 'f', [173, 293, 367, 393, 472, 500]],
    [2, 'e', [20, 32, 125, 240, 265, 268, 311, 324, 358, 366]], [3, 'e', [198, 206, 282, 321, 344, 369, 499, 500]],
    // Here two people who talk were back beside the way before everybody had passed.
    [1, 'f', [168.1, 266.1, 269.167, 288.567, 339.9, 342.567, 391.433, 469.167, 496.367, 500.033]],
    // This one left somebody behind the corner of the desk where they had stepped aside.
    [2, 'h', [140.033, 179.367, 226.633, 329.5, 338.833, 365.433, 488.633, 500.033]],
  ] as const)('water plant of level %i, building %s: orders that follow each other at %j seconds never lock two people', (level, seed, turns) => {
    let done = 0;
    const { contacts, longest, yard } = watch(waterShift(level, seed, false), crewShown(6, level), 11, (yard, t) => { while (done < turns.length && turns[done]! <= t) yard.rest(done++ % 2 === 0); });
    expect(contacts.slice(0, 5)).toEqual([]);
    expect(longest).toBeLessThan(45);
    expect(yard.people.every((p) => !p.away)).toBe(true);
  }, 60_000);
  it('lets go of its tool in a few seconds and never leaves with a case in its hands', () => {
    const shift = waterShift(3, 'a', false);
    for (const start of [0, 7, 19, 33, 48]) {
      const yard = new Traffic(shift, crewShown(6, 3));
      yard.tick(0); for (let t = 0; t < start; t += DT) yard.tick(DT);
      yard.rest(true);
      const left = yard.people.map(() => -1);
      for (let t = 0; t < 40; t += DT) { yard.tick(DT); yard.people.forEach((p, i) => { if (left[i]! < 0 && p.away) { left[i] = t; expect(['carry', 'hold', 'lift', 'drop']).not.toContain(p.deed); } }); }
      expect(Math.min(...left)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...left)).toBeLessThan(25);
      // The rake, the reader and both pairs who talk stay along the canal, and whoever has just climbed.
      { const up = yard.people.filter((p) => p.y > 0.3).length; expect(up).toBeGreaterThanOrEqual(6); expect(up).toBeLessThanOrEqual(7); }
    }
  });
  it('comes back to the moment of the round that it left', () => {
    const yard = new Traffic(waterShift(1, 'a', false), 12), left = new Map<number, number>();
    yard.rest(true);
    for (let t = 0; t < 60; t += DT) { yard.tick(DT); yard.people.forEach((p, i) => { if (p.away && !left.has(i)) left.set(i, p.back); }); }
    yard.rest(false);
    const home = new Map<number, number>();
    for (let t = 0; t < 90; t += DT) { yard.tick(DT); yard.people.forEach((p, i) => { if (!p.away && !home.has(i)) home.set(i, p.clock); }); }
    expect(home.size).toBe(yard.people.length);
    for (const [i, clock] of home) expect(Math.abs(clock - left.get(i)!)).toBeLessThan(0.2);
  });
  it('is there at once, and back at once, when nothing may move', () => {
    const shift = waterShift(3, 'b', false), yard = new Traffic(shift, crewShown(6, 3));
    expect(yard.rest(true, true)).toBe(true);
    expect(yard.rest(true, true)).toBe(false);
    for (const p of yard.people.filter((p) => p.y < 0.05)) { expect(p.deed).toBe('stand'); expect(shift.wait!.places.some((s) => s.x === p.x && s.z === p.z)).toBe(true); }
    expect(new Set(yard.people.map((p) => p.x + ' ' + p.z)).size).toBe(yard.people.length);
    expect(yard.machines.every((m) => !m.moving)).toBe(true);
    expect(yard.rest(false, true)).toBe(true);
    expect(yard.people.every((p) => !p.away)).toBe(true);
    for (const [i, p] of yard.people.entries()) for (const q of yard.people.slice(i + 1)) if (Math.abs(p.y - q.y) < 1) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(0.5);
  });
  it('is a rule of the industry rooms only', () => {
    const yard = new Traffic(storeShift(1, true, 'a'), 12), twin = new Traffic(storeShift(1, true, 'a'), 12);
    expect(yard.rest(true)).toBe(false);
    for (let t = 0; t < 30; t += DT) { yard.tick(DT); twin.tick(DT); }
    expect(yard.people.map((p) => [p.x, p.z, p.clock])).toEqual(twin.people.map((p) => [p.x, p.z, p.clock]));
  });
});

describe('a crew that keeps apart', () => {
  const at = (x: number, z: number, more: Partial<Stop> = {}): Stop => ({ x, z, y: 0, ...more });
  const gather = [at(0, -3), at(1, -2), at(6, -2, { face: 0.5 })];
  const worker = (): Shift => ({ drivers: [], apart: true, walkers: [{ stops: [at(0, -3, { rest: 5, face: Math.PI }), at(-4, -4, { rest: 20, face: Math.PI, deed: 'work', exact: true, uses: 'drill' })], pace: 0.9, gather }] });
  const play = (t: Traffic, seconds: number, each: () => void = () => undefined) => { for (let i = 0; i < seconds * 20; i++) { t.tick(0.05); each(); } };
  it('ends the gesture in hand, goes to its own place by its own way, and stays there', () => {
    const t = new Traffic(worker(), 1), [p] = t.people;
    for (let i = 0; i < 2000 && (p!.stop !== 1 || p!.beat.moving || p!.since < 3); i++) t.tick(0.05);
    expect(p!.x).toBeCloseTo(-4);
    expect(t.rest(true)).toBe(true);
    let x = p!.x, z = p!.z, turned = false;
    play(t, 40, () => { expect(Math.hypot(p!.x - x, p!.z - z)).toBeLessThan(0.1); x = p!.x; z = p!.z; turned ||= Math.hypot(x - 1, z + 2) < 0.05; });
    expect([p!.x, p!.z]).toEqual([6, -2]);
    expect(turned).toBe(true);
    const yaw = p!.yaw;
    play(t, 60);
    expect([p!.x, p!.z, p!.yaw]).toEqual([6, -2, yaw]);
    expect(yaw).toBeCloseTo(0.5);
  });
  it('comes back the same way and takes its round up again', () => {
    const t = new Traffic(worker(), 1), [p] = t.people;
    play(t, 2);
    t.rest(true); play(t, 40);
    expect(t.rest(false)).toBe(true);
    play(t, 60);
    expect(p!.away).toBe(false);
    expect(p!.x).toBeLessThan(0.01);
  });
  it('turns back on the way when the order changes, without a jump', () => {
    const t = new Traffic(worker(), 1), [p] = t.people;
    play(t, 2);
    let x = p!.x, z = p!.z, on = true;
    const calm = () => { expect(Math.hypot(p!.x - x, p!.z - z)).toBeLessThan(0.1); x = p!.x; z = p!.z; };
    for (const seconds of [6, 2, 3, 1, 5, 40]) { t.rest(on); on = !on; play(t, seconds, calm); }
    expect(p!.away).toBe(false);
    t.rest(true); play(t, 40, calm);
    expect([p!.x, p!.z]).toEqual([6, -2]);
  });
  it('is there at once, and back at once, when nothing may move', () => {
    const t = new Traffic(worker(), 1), [p] = t.people;
    expect(t.rest(true, true)).toBe(true);
    expect([p!.x, p!.z]).toEqual([6, -2]);
    expect(t.rest(true, true)).toBe(false);
    play(t, 5);
    expect([p!.x, p!.z]).toEqual([6, -2]);
    expect(t.rest(false, true)).toBe(true);
    expect([p!.x, p!.z]).toEqual([0, -3]);
    play(t, 14);
    expect(p!.x).toBeCloseTo(-4);
  });
  it('leaves no machine on the road when nothing may move', () => {
    const way = new Way({ x: 0, z: -8, yaw: 0 }, [{ rest: 5, tag: 'load' }, { go: 6 }, { rest: 5, tag: 'unload' }, { go: -6 }], 1, 0.6);
    const t = new Traffic({ ...worker(), drivers: [{ id: 'cart', body: { half: 0.7, front: 1, back: 1 }, way }] }, 2), [m] = t.machines;
    for (let i = 0; i < 400 && !m!.moving; i++) t.tick(0.05);
    expect(m!.moving).toBe(true);
    expect(t.rest(true, true)).toBe(true);
    expect(m!.moving).toBe(false);
    expect([-8, -2]).toContain(Math.round(m!.z * 100) / 100);
  });
  it('leaves a room without such ways as it was', () => {
    const shift = worker();
    delete shift.walkers[0]!.gather;
    expect(new Traffic(shift, 1).rest(true)).toBe(false);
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

describe('the crew of a farm', () => {
  const farms = ([[1, ['line']], [1, ['refit']], [2, ['line', 'line']], [2, ['line', 'refit']], [2, ['line', 'free']], [3, ['line', 'line', 'line']], [3, ['refit', 'line', 'refit']], [3, ['line', 'free', 'free']]] as [number, LinePlace[]][])
    .flatMap(([level, lines]) => (level > 2 && lines[1] !== 'free' ? ['a', 'b', 'c', 'h'] : ['a', 'b']).map((seed) => [level, seed, lines] as const));
  it.each(farms)('level %i, building %s, places %j: everybody keeps their task without a collision', (level, seed, lines) => {
    const hands = crewShown(6, level), { contacts, longest, travelled, yard } = watch(farmShift(level, seed, lines, seed === 'b'), hands, 12);
    expect(yard.people.length + yard.machines.length).toBe(hands);
    expect(contacts.slice(0, 5)).toEqual([]);
    expect(longest).toBeLessThan(45);
    expect(travelled.filter((d) => d > 20).length).toBeGreaterThan(hands / 2);
  }, 60_000);
  it.each(farms)('level %i, building %s, places %j: stops and starts at any moment, and the fitters stay at their line', (level, seed, lines) => {
    const hands = crewShown(6, level), shift = farmShift(level, seed, lines, seed === 'b'), plan = [[20, true], [140, false], [200, true], [208, false], [216, true], [340, false], [400, true], [520, false]] as const;
    let on = false, far = 0;
    const { contacts, longest, yard } = watch(shift, hands, 12, (yard, t) => {
      const next = !!plan.filter(([at]) => at <= t).at(-1)?.[1];
      if (next === on) return;
      if (on && ![208].includes(Math.floor(t))) for (const p of yard.people) if (!p.site && p.y < 0.05) far = Math.max(far, Math.hypot(p.x - p.place!.x, p.z - p.place!.z));
      yard.rest(on = next);
    });
    expect(contacts.slice(0, 5)).toEqual([]);
    expect(longest).toBeLessThan(45);
    expect(far).toBeLessThan(0.1);
    expect(yard.people.every((p) => !p.away)).toBe(true);
    for (const [i, p] of yard.people.entries()) if (p.site) { const [post] = shift.walkers[i]!.stops; expect(Math.hypot(p.x - post!.x, p.z - post!.z)).toBeLessThan(0.01); }
    expect(yard.people.filter((p) => p.site)).toHaveLength(2 * lines.filter((l) => l === 'refit').length);
  }, 60_000);
  it('leaves the fitters where they are when the picture may not move', () => {
    const shift = farmShift(2, 'a', ['refit', 'line'], false), yard = new Traffic(shift, crewShown(6, 2)), at = () => yard.people.filter((p) => p.site).map((p) => [p.x, p.z]), before = at();
    expect(yard.rest(true, true)).toBe(true);
    expect(at()).toEqual(before);
    expect(yard.rest(false, true)).toBe(true);
    expect(at()).toEqual(before);
  });
});
