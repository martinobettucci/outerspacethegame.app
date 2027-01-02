/** @verifies docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
import { describe, it, expect } from 'vitest';
import { NOX_MATERIAL, NOX_PULL_T, noxWearPerDay, roomForNox, winchDebit, winchProgress } from './nox.js';
const order = { world: 'Z', id: 'A', started: 100, due: 700, target: 1.75, delivered: 1 };
describe('poison work', () => {
  it('excludes articles, vehicles and slack outside the one material', () => {
    expect(
      roomForNox({
        containers: 7,
        cargo: { ore: 0.02, water: 1.4, [NOX_MATERIAL]: 0.4 },
        itemCargo: ['crate'],
        vehicleContainers: 2,
      }),
    ).toBeCloseTo(0.6);
    expect(roomForNox({ containers: 2, cargo: { ore: 0.02, water: 1.4, [NOX_MATERIAL]: 0.4 } })).toBe(0);
    expect(roomForNox({ containers: 2, cargo: { [NOX_MATERIAL]: -1 } })).toBe(0);
  });
  it('pays to the least of stock, order, hold and machine limit', () => {
    expect(winchDebit(order, 5, 8)).toBe(0.75);
    expect(winchDebit(order, 0.164, 2)).toBe(0.164);
    expect(winchDebit(order, 8, 0.01)).toBe(0.01);
    expect(winchDebit({ ...order, delivered: 0 }, 8, 8)).toBe(NOX_PULL_T);
    expect(winchDebit(order, 0, 9)).toBe(0);
    expect(winchDebit(order, 1, NaN)).toBe(0);
  });
  it('does not allocate twice across consecutive pulls in a partial shared hold', () => {
    for (let stock = 0.02; stock < 4; stock += 0.073) {
      for (let fill = 0.09; fill < 2; fill += 0.102) {
        let delivered = 0;
        for (let i = 0; i < 5; i++) {
          const room = roomForNox({ containers: 3, cargo: { [NOX_MATERIAL]: fill + delivered } });
          delivered += winchDebit({ ...order, target: 2.9, delivered }, stock - delivered, room);
        }
        expect(delivered).toBeCloseTo(Math.min(stock, 3 - fill, 2.9), 8);
      }
    }
  });
  it('wear applies only while exposed', () => {
    expect(noxWearPerDay(1000, false)).toBe(50);
    expect(noxWearPerDay(1000, true)).toBe(0);
    expect(noxWearPerDay(-1, false)).toBe(0);
  });
  it('limits the progress dial to one pull', () => {
    expect([25, 100, 250, 400, 700, 880, NaN].map((t) => winchProgress(order, t))).toEqual([
      0, 0, 0.25, 0.5, 1, 1, 0,
    ]);
    expect(winchProgress({ ...order, due: 99 }, 500)).toBe(0);
  });
});
