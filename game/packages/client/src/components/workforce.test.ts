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
    expect(parts).toEqual({ posts: 143, standby: 4, works: 26, training: 4, free: 38 });
    expect(sum(parts)).toBe(world.pyramid.actives);
  });
  it('keeps the rounding of the free hands out of the class', () => {
    const world = statsWorld();
    world.peoples.trades!.training = {};
    world.worksStore.freeWorkers = 41;
    world.pyramid = { ...world.pyramid, actives: 214.6 };
    expect(adultParts(world)).toMatchObject({ training: 0 });
  });
  it('rounds the parts together, finer on a small world', () => {
    expect(sum(roundedParts({ a: 33.4, b: 33.4, c: 33.4 }))).toBeCloseTo(100, 9);
    expect(roundedParts({ a: 1.2344, b: 0.0004 })).toEqual({ a: 1.234, b: 0.001 });
  });
});

describe('where they work', () => {
  it('counts the hands at work and the construction crews, by people', () => {
    const world = statsWorld(), rows = employers(world);
    expect(rows.map((row) => row.kind)).toEqual(['extraction', 'food', 'industry', 'services', 'defense', 'sites']);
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
    expect(filled).toBe(147);
    // A ruin and a site employ nobody.
    expect(best).toBe(workersAhead({ ...world, buildings: world.buildings.filter(({ id }) => id !== 'ruin' && id !== 'depot') })!.best);
    expect(points[0]!.adults).toBeCloseTo(world.pyramid.actives, 9);
    for (const { adults, margin } of points) expect(margin).toBeCloseTo(adults - best, 9);
  });
  it('waits for a forecast', () => {
    expect(workersAhead({ ...statsWorld(), ageForecast: undefined } as never)).toBeNull();
  });
});
