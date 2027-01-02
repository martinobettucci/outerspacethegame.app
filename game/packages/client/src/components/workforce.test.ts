/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-108 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-108 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
import { FORECAST_DAYS } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import { statsWorld } from '../testkit/statsWorld';
import { adultParts, employers, roundedParts, workersAhead } from './workforce';

const sum = (parts: Record<string, number>) => Object.values(parts).reduce((n, part) => n + part, 0);

describe('what the adults do', () => {
  it('places every adult once', () => {
    const world = statsWorld(), parts = adultParts(world);
    expect(parts).toEqual({ posts: 98, standby: 4, works: 26, training: 4, free: 83 });
    expect(sum(parts)).toBe(world.pyramid.actives);
  });
  it('counts the other posts, pupils and running works when the separator produces', () => {
    const world = statsWorld(), d = world.demographics;
    const awake = world.pyramid.actives - world.peoples.forged.standby;
    expect(world.buildings.find(b => b.id === 'mine')).toMatchObject({
      recipe: 'generic_mine', workforce: 0, workforceOptimal: 0, effBatchesPerDay: 24,
    });
    const assigned = world.buildings.reduce((n, b) => n + b.workforce, 0);
    expect(assigned).toBe(102);
    const employed = assigned + d.onWorks! - d.waitingOnWorks!;
    expect(world.workforceAssigned).toBe(employed);
    expect(d.employedActives).toBe(employed);
    expect(d.employmentRate).toBeCloseTo(employed / awake, 8);
    expect(d.unemploymentRate).toBeCloseTo(1 - employed / awake, 8);
    expect(world.workforceAssignable).toBe(awake);
    expect(world.worksStore.freeWorkers).toBe(awake - assigned - d.onWorks!);
  });
  it('keeps the rounding of the free hands out of the class', () => {
    const world = statsWorld();
    world.peoples.trades!.training = {};
    world.worksStore.freeWorkers = 86;
    const { human } = world.ageForecast.points[0]!.residents;
    human.actives -= 0.4;
    expect(sum(adultParts(world))).toBe(215);
    expect(adultParts(world)).toMatchObject({ training: 0 });
  });
  it('shows no spare hand when every Forged sleeps on a world that rounds up', () => {
    const world = statsWorld(), none = { children: 0, actives: 0, seniors: 0 };
    const forged = { children: 0, actives: 6.809, seniors: 47.186 };
    world.ageForecast.points[0]!.residents = { human: none, vess: none, forged };
    world.pyramid = { children: 0, actives: 7, seniors: 47 };
    world.demographics = { ...world.demographics, employedActives: 0, onShift: 0, onWorks: 0, waitingOnWorks: 0 };
    world.peoples = { ...world.peoples, trades: undefined, counts: { human: none, vess: none, forged },
      forged: { ...world.peoples.forged, awakeShare: 0 } };
    expect(adultParts(world)).toEqual({ posts: 0, standby: 6.809, works: 0, training: 0, free: 0 });
  });
  it('rounds the parts together, finer on a small world', () => {
    expect(sum(roundedParts({ a: 33.4, b: 33.4, c: 33.4 }))).toBeCloseTo(100, 9);
    expect(roundedParts({ a: 1.2344, b: 0.0004 })).toEqual({ a: 1.234, b: 0.001 });
  });
});

describe('where they work', () => {
  it('counts the hands at work and the construction crews, by people', () => {
    const world = statsWorld(), rows = employers(world);
    expect(rows.map((row) => row.kind)).toEqual(['food', 'industry', 'services', 'defense', 'sites']);
    expect(rows.reduce((n, row) => n + row.total, 0)).toBeCloseTo(world.demographics.onShift! + world.demographics.onWorks!, 9);
    for (const { by, total } of rows) {
      expect(sum(by)).toBeCloseTo(Math.round(total * 10) / 10, 9);
      expect(Object.values(by).every((n) => Math.abs(n * 10 - Math.round(n * 10)) < 1e-9)).toBe(true);
    }
    expect(rows.at(-1)!.by.human).toBeGreaterThan(rows.at(-1)!.by.forged);
  });
  it('says nothing of a kind without anybody', () => {
    const world = statsWorld();
    world.buildings = world.buildings.filter(({ key }) => key === 'farm');
    Object.assign(world.demographics, { onWorks: 0, waitingOnWorks: 0, onShift: 26 });
    expect(employers(world).map((row) => row.kind)).toEqual(['food']);
  });
});

describe('the workers to come', () => {
  it('compares the adults of each date with the posts of the best crews', () => {
    const world = statsWorld(), { filled, best, points } = workersAhead(world)!;
    expect(points.map(({ day }) => day)).toEqual([...FORECAST_DAYS]);
    expect(filled).toBe(102);
    const without = { ...world, buildings: world.buildings.filter(b => b.id !== 'mine') };
    expect(workersAhead(world)).toEqual(workersAhead(without));
    expect(employers(world)).toEqual(employers(without));
    // A ruin and a site employ nobody.
    expect(best).toBe(workersAhead({ ...world, buildings: world.buildings.filter(({ id }) => id !== 'ruin' && id !== 'depot') })!.best);
    expect(points[0]!.adults).toBeCloseTo(world.pyramid.actives, 9);
    for (const { adults, margin } of points) expect(margin).toBeCloseTo(adults - best, 9);
  });
  it('waits for a forecast', () => {
    expect(workersAhead({ ...statsWorld(), ageForecast: undefined } as never)).toBeNull();
  });
});
