/** @verifies docs/BACKLOG.md#O1-48 | docs/DAT.md §14.64 | docs/DESIGN_SYSTEM_APP.md §14.83 | docs/SCHEMA.md §097 | docs/MANUAL_PLAN.md §10.64 */
/** @verifies docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/DESIGN_GUIDE.md §9.1 | docs/MANUAL_PLAN.md §5 */
import { expect, it } from 'vitest';
import { courseDeparture, currentCourse, gradeList, type CourseShip } from './courseTurn';

const start = Date.UTC(2026, 8, 24);
const mission = {
  originX: 100, originY: 200, destX: 260, destY: 200, destBodyId: null,
  departedAt: new Date(start).toISOString(), arrivesAt: new Date(start + 8000).toISOString(),
  payment: { id: 'one', balance: { gas: 0, hot: 0, cold: 5 }, draws: [{ grade: 'gas', units: 1 }, { grade: 'hot', units: 3 }, { grade: 'cold', units: 4 }] },
};
const moving: CourseShip = {
  status: 'transit', x: 101, y: 200, mission,
  fuel: { gas: 0, hot: 0, cold: 5 },
};

it('quotes turns from the moving point, never from a stale survey or an earlier preview', () => {
  const first = courseDeparture(moving, start + 2000);
  expect(first).toMatchObject({ x: 140, y: 200, unburned: { hot: 2, cold: 4 }, fuel: { gas: 0, hot: 2, cold: 9 } });
  expect(gradeList(first.unburned!)).toBe('2.00 u hot · 4.00 u cold');
  expect(gradeList(first.unburned!, 'fr')).toBe('2,00 u chaud · 4,00 u froid');
  expect(courseDeparture(moving, start + 6000)).toMatchObject({
    x: 220, y: 200, unburned: { cold: 2 }, fuel: { gas: 0, hot: 0, cold: 7 },
  });
  expect(moving.fuel).toEqual({ gas: 0, hot: 0, cold: 5 });
});

it('binds a review to an ordinary leg through movement, replacement and arrival', () => {
  expect(currentCourse({ ...moving, x: 110 }, 'one', start + 500)).toBe(true);
  expect(currentCourse(moving, undefined, start + 500)).toBe(false);
  expect(currentCourse(moving, 'two', start + 500)).toBe(false);
  expect(currentCourse(moving, 'one', start + 8000)).toBe(false);
  expect(currentCourse({ ...moving, mission: { ...mission, payment: undefined } }, undefined, start + 1)).toBe(false);
  const stopped = { ...moving, status: 'idle', mission: null };
  expect(currentCourse(stopped, 'one', start + 9000)).toBe(false);
  expect(currentCourse(stopped, undefined, start + 9000)).toBe(true);
  expect(courseDeparture(stopped, start + 9000)).toEqual({ x: stopped.x, y: stopped.y, fuel: stopped.fuel });
});
