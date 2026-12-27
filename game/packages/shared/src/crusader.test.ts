/** @verifies docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/DAT.md §14.100 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.4 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @verifies This test file verifies: docs/MASTER_PLAN.md §W8; docs/GAME_BOOK.md §14; docs/DESIGN_GUIDE.md §8. */
/** W8 — Crusader : ventilation des migrants (proportions d'âges, cap). */
import { describe, expect, it } from 'vitest';
import {
  CRUSADER, CRUSADER_UNIT_HOURS, crusaderMigrants, crusaderVehicleCapacity, isCrusader,
} from './crusader.js';
import { PROBE } from './ships.js';
import { roomCapacity } from './privateStorage.js';
import { UNIT_PRODUCTION_HOURS_BY_DISTRICT_LEVEL } from './units.js';

describe('W8 — crusaderMigrants', () => {
  it('25 % proportionnels, somme exacte', () => {
    const m = crusaderMigrants({ children: 200, actives: 600, seniors: 200 });
    expect(m.total).toBe(250);
    expect(m.children + m.actives + m.seniors).toBe(250);
    expect(m.children).toBe(50);
    expect(m.seniors).toBe(50);
    expect(m.actives).toBe(150);
  });

  it('cap 2 000 : une mégapole source ne déborde jamais le pont', () => {
    const m = crusaderMigrants({ children: 4000, actives: 12000, seniors: 4000 });
    expect(m.total).toBe(CRUSADER.popCap);
    expect(m.children + m.actives + m.seniors).toBe(CRUSADER.popCap);
  });

  it('source vide : personne ne monte ; isCrusader = combat L seul', () => {
    expect(crusaderMigrants({ children: 0, actives: 0, seniors: 0 }).total).toBe(0);
    expect(isCrusader('combat', 'l')).toBe(true);
    expect(isCrusader('combat', 'm')).toBe(false);
    expect(isCrusader('cargo', 'l')).toBe(false);
  });
});

it('leaves fractional census carry ashore and never borrows a missing adult', () => {
  for (const children of [0, 0.5, 1.3, 17.625, 160])
    for (const actives of [0, 0.35, 1, 16.125, 694.817])
      for (const seniors of [0.02, 0.625, 4.646, 55, 12000]) {
        const m = crusaderMigrants({ children, actives, seniors });
        expect(m.total).toBe(
          Math.min(
            CRUSADER.popCap,
            Math.floor((children + actives + seniors) * CRUSADER.migrationFraction),
          ),
        );
        expect(m.children + m.seniors + m.actives).toBe(m.total);
        for (const [count, max] of [
          [m.children, children],
          [m.actives, actives],
          [m.seniors, seniors],
        ] as const) {
          expect(Number.isInteger(count)).toBe(true);
          expect(count).toBeGreaterThanOrEqual(0);
          expect(count).toBeLessThanOrEqual(max);
        }
      }
});

describe('O2.46 — workshops aboard', () => {
  it('stores as many vehicles as three level 3 warehouses, size by size', () => {
    const three = (size: 's' | 'm' | 'l') => 3 * roomCapacity(size, 3);
    expect(crusaderVehicleCapacity()).toEqual({ s: three('s'), m: three('m'), l: three('l') });
    expect(crusaderVehicleCapacity()).toEqual({ s: 54, m: 36, l: 18 });
  });

  it('works like the best district and pad of a world', () => {
    expect(CRUSADER_UNIT_HOURS).toBe(Math.min(...UNIT_PRODUCTION_HOURS_BY_DISTRICT_LEVEL));
    expect(CRUSADER.infra.probePads).toEqual([3]);
    // Its own figure of the table: its level 3 pad does not follow a world's (O5.25).
    expect(PROBE.startsPerDay.crusader).toBe(5);
  });
});
