/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/DAT.md §14.193 */
/** @verifies docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/DAT.md §14.193 */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type pg from 'pg';
import { JUNK_HIT_MAX_HP, junkHitHp, junkWearHpPerDay, junkWearMost } from '@atg/shared';
import { config } from '../../src/config.js';
import { surfaceStrike } from '../../src/sim/debrisHit.js';
import { evalShipHull, type ShipRow } from '../../src/sim/shipDrain.js';
import { stoppedRates } from '../../src/sim/stoppedHazards.js';

const now = Date.UTC(2030, 0, 1);
const day = 86_400_000 / config.TIME_SCALE;
const hull = (over: Partial<ShipRow> = {}): ShipRow => ({
  id: 'hull', owner_id: 'captain', name: 'Spar', hull_category: 'cargo', hull_size: 's', status: 'hovering',
  hover_body_id: 'world', x: 10, y: 20, accessories: [], upgrades: {}, hull_hp: 50, hull_as_of: new Date(now),
  hull_wear_hp_per_day: 0, hull_kinetic_hp_per_day: 0, ...over,
} as ShipRow);

function sky(tonnes: number, asOf = now) {
  const query = vi.fn(async (sql: string, _values?: unknown[]) => ({
    rows: sql.includes('FROM junk_fields') && tonnes ? [{ amount_t: tonnes, as_of: new Date(asOf) }] : [] as object[],
  }));
  const wrote = (table: string) => query.mock.calls.filter(([sql]) => sql.includes(table));
  return { c: { query } as unknown as pg.PoolClient, query, wrote };
}

describe('the hit of a landing or a take-off', () => {
  it('takes the hit of the shared rule, writes the hull and tells the captain once', async () => {
    const { c, wrote } = sky(22.5);
    const ship = hull();
    await surfaceStrike(c, ship, 'landing', now);
    expect(evalShipHull(ship, now).hp).toBeCloseTo(50 - junkHitHp(22.5), 9);
    const [write] = wrote('UPDATE ships');
    expect(write![1]).toEqual(expect.arrayContaining(['hull', 50 - junkHitHp(22.5)]));
    const reports = wrote('INSERT INTO combat_reports');
    expect(reports).toHaveLength(1);
    expect(reports[0]![1]).toEqual(expect.arrayContaining(['hazard', 'Debris landing · Spar', '1.1 HP lost.']));
  });

  it('names a take-off, counts plating after the ceiling and never finishes a hull', async () => {
    const dense = sky(5_000);
    const plated = hull({ accessories: ['ballast_shielding'] });
    await surfaceStrike(dense.c, plated, 'takeoff', now);
    expect(50 - Number(plated.hull_hp)).toBeCloseTo(junkHitHp(5_000, ['ballast_shielding']), 9);
    expect(50 - Number(plated.hull_hp)).toBeLessThan(JUNK_HIT_MAX_HP);
    expect(dense.wrote('INSERT INTO combat_reports')[0]![1]).toContain('Debris take-off · Spar');
    const last = hull({ hull_hp: 1.5 });
    await surfaceStrike(dense.c, last, 'takeoff', now);
    expect(last.hull_hp).toBe(1);
    await surfaceStrike(dense.c, last, 'landing', now);
    expect(last.hull_hp).toBe(1);
  });

  it('writes nothing under a clear sky, for a personal ship, or for debris of a later instant', async () => {
    for (const [ship, space] of [
      [hull(), sky(0)], [hull(), sky(0.1)], [hull(), sky(80, now + 1)], [hull({ hull_category: 'personal' }), sky(80)],
    ] as const) {
      const before = { ...ship };
      await surfaceStrike(space.c, ship, 'landing', now);
      expect(ship).toEqual(before);
      expect(space.wrote('UPDATE')).toHaveLength(0);
      expect(space.wrote('INSERT')).toHaveLength(0);
    }
  });

  it('first settles what the hull lost in orbit, and keeps its rates for the caller', async () => {
    const { c } = sky(60, now - 10 * day);
    const rate = junkWearHpPerDay(60);
    const ship = hull({ hull_as_of: new Date(now - 10 * day), hull_wear_hp_per_day: -rate, hull_kinetic_hp_per_day: rate });
    const orbit = evalShipHull(ship, now);
    expect(orbit.hp).toBeLessThan(50);
    await surfaceStrike(c, ship, 'landing', now);
    const after = evalShipHull(ship, now);
    expect(orbit.hp - after.hp).toBeCloseTo(junkHitHp(60 * 0.985 ** 10), 9);
    expect(after.net).toBeCloseTo(orbit.net, 12);
    expect(after.kinetic).toBeCloseTo(orbit.kinetic, 12);
  });
});

describe('the wear of a day', () => {
  it('wears a ship in orbit and leaves a ship on the ground alone', async () => {
    const { c } = sky(40);
    expect((await stoppedRates(c, hull(), now)).kinetic).toBeCloseTo(junkWearHpPerDay(40), 12);
    expect((await stoppedRates(c, hull({ status: 'docked', docked_body_id: 'world', hover_body_id: null }), now)).kinetic).toBe(0);
  });

  it('serves the wear under its ceiling while the stored rate is above it', () => {
    const most = junkWearMost([]);
    const ship = hull({ hull_wear_hp_per_day: -most, hull_kinetic_hp_per_day: most * 10 });
    const later = evalShipHull(ship, now + 5 * day);
    expect(later.hp).toBeCloseTo(50 - 5 * most, 9);
    expect(later.net).toBeCloseTo(-most, 12);
    expect(later.kinetic).toBeCloseTo(most * 10 * 0.985 ** 5, 9);
  });
});

/** Every write that moves a hull between the ground and the sky, found in the
 * sources. A new one must strike the hull or say here why it meets no debris. */
describe('every path between the ground and the sky', () => {
  const root = new URL('../../src/', import.meta.url);
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter(f => f.endsWith('.ts') && !f.startsWith('db/')).sort();
  const find = (pattern: RegExp) => files.flatMap(f =>
    [...readFileSync(new URL(f, root), 'utf8').matchAll(pattern)].map(m => m[1] ? `${f}:${m[1]}` : f));
  const strikes = [
    'services/colonization.ts:landing', 'services/combatGround.ts:takeoff', 'services/combatOperations.ts:landing',
    'services/combatOperations.ts:takeoff', 'services/diplomacyPorts.ts:landing', 'services/groundSettlement.ts:takeoff',
    'services/meetingFlight.ts:takeoff', 'services/ships.ts:takeoff', 'services/ships.ts:takeoff',
    'services/stargates.ts:takeoff', 'sim/handlers.ts:takeoff', 'sim/handlers.ts:takeoff', 'sim/handlers.ts:takeoff',
  ];
  const spared: Record<string, string> = {
    'services/combatDamage.ts': 'the host of the hull is gone, and the hull is adrift where it was',
    'services/meetingReturn.ts': 'the fleet of a meeting turns back in open space',
    'services/orbitCompany.ts': 'the hull leaves the bay of a carrier, which never lands',
    'services/vehicleFreight.ts': 'a packed hull changes hold on the ground',
    'sim/guestLedger.ts': 'the crew is dead and the hull stays where it is',
  };

  it('strikes the hull once at each of them', () => {
    expect(find(/\b(?:surfaceStrike|reportHit)\([^;]*?'(landing|takeoff)'/g).sort()).toEqual(strikes);
  });

  it('leaves no other write that lands or launches a hull', () => {
    const writes = new Set(find(/UPDATE ships(?: s)?\s+SET(?:(?!WHERE)[^`;])*?docked_body_id\s*=\s*(?:NULL|\$\d)/g));
    const struck = new Set(strikes.map(s => s.split(':')[0]!));
    expect([...writes].filter(f => !struck.has(f)).sort()).toEqual(Object.keys(spared).sort());
  });
});
