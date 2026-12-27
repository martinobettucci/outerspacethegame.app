/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import { ALL_RESOURCE_IDS } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import { depotRoom, gauges, vesselsAt, WEIGH } from './depotPlan';
import { depotShift, weighing } from './depotCrew';
import { sampleRoom } from './sampleRoom';
import { Round, WALK } from './rounds';

describe('the depot in metres', () => {
  it.each([1, 2, 3])('fits every product at level %i without moving a single earlier place', (level) => {
    const room = depotRoom(level), places = vesselsAt(level);
    expect(new Set(places.map((p) => p.resource))).toEqual(new Set(ALL_RESOURCE_IDS));
    expect(new Set(places.map((p) => p.kind))).toEqual(new Set(['tank', 'bin', 'silo']));
    if (level > 1) {
      const earlier = vesselsAt(level - 1);
      expect(places.slice(0, earlier.length)).toEqual(earlier);
      expect(places.length).toBeGreaterThan(earlier.length);
      expect(room.length).toBeGreaterThan(depotRoom(level - 1).length);
      expect(room.height).toBeGreaterThan(depotRoom(level - 1).height);
    }
    for (const [i, p] of places.entries()) {
      expect(p.x - p.width / 2).toBeGreaterThan(0);
      expect(p.x + p.width / 2).toBeLessThan(room.length);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y + p.height).toBeLessThan(room.height);
      expect(p.z + p.width / 2).toBeLessThan(-6.2);
      expect(p.z - p.width / 2).toBeGreaterThan(-room.depth);
      for (const q of places.slice(i + 1)) {
        const clear = Math.abs(p.x - q.x) >= (p.width + q.width) / 2 ||
          Math.abs(p.z - q.z) >= (p.width + q.width) / 2 || p.y + p.height <= q.y || q.y + q.height <= p.y;
        expect(clear, p.resource + '/' + q.resource).toBe(true);
      }
    }
  });
  it('reserves market room once and keeps glasses proportional to available masses', () => {
    const p = sampleRoom('depot', 1, 0.5), g = gauges(p);
    expect(g.ready).toBeCloseTo(0.45);
    expect(g.pooled).toBeCloseTo(0.05);
    expect(Math.max(...g.fill.values())).toBeCloseTo(g.ready);
    const amounts = (r: string) => p.objects.flatMap((o) => o.kind === 'bulk' && o.resource === r ? [o.amount] : [])[0]!;
    expect(g.fill.get('ore')! / g.fill.get('water')!).toBeCloseTo(amounts('ore') / amounts('water'));
    const over = gauges({ ...p, storage: { used: 500, cap: 300, pooled: 50, free: 0 } });
    expect(over.ready + over.pooled).toBeCloseTo(1);
    expect(over.ready).toBeCloseTo(0.9);
    const empty = gauges(sampleRoom('depot', 3, 0));
    expect([...empty.fill.values()].every((height) => height === 0)).toBe(true);
    expect(empty.ready + empty.pooled).toBe(0);
  });
});

describe('weighing one closed lot', () => {
  it('rolls only on its supports, stays on the head throughout the lift and returns', () => {
    const travel = new Set<number>(), rise = new Set<number>();
    for (let i = 0; i <= WEIGH.seconds * 30; i++) {
      const p = weighing(i / 30), q = weighing(i / 30 + WEIGH.seconds);
      expect(q.x).toBeCloseTo(p.x, 6);
      expect(q.bottom).toBeCloseTo(p.bottom, 6);
      expect(q.head).toBeCloseTo(p.head, 6);
      expect(p.bottom).toBeGreaterThanOrEqual(WEIGH.deck);
      expect(p.head - p.bottom).toBeGreaterThanOrEqual(WEIGH.height - 1e-8);
      if (p.bottom > WEIGH.deck) {
        expect(p.x).toBe(WEIGH.scale);
        expect(p.head - p.bottom).toBeCloseTo(WEIGH.height);
        expect(p.locked).toBe(true);
      }
      if (p.x < WEIGH.scale) expect(p.head).toBe(WEIGH.high);
      travel.add(Math.floor(p.x));
      rise.add(Math.floor(p.bottom * 10));
    }
    expect(travel.size).toBeGreaterThan(5);
    expect(rise.size).toBeGreaterThan(8);
  });
  it('gives each team its own long rounds and keeps the first operator at the controls', () => {
    const team = depotShift(3, 'a');
    expect(team.walkers).toEqual(depotShift(3, 'a').walkers);
    expect(team.walkers).not.toEqual(depotShift(3, 'b').walkers);
    expect(team.walkers[0]!.stops.some((s) => s.touch?.flat)).toBe(true);
    for (const w of team.walkers) if (w.stops.length > 1) {
      expect(new Round(w.stops, w.pace ?? WALK).lap).toBeGreaterThan(50);
      expect(w.stops.length).toBeGreaterThan(4);
    }
  });
});
