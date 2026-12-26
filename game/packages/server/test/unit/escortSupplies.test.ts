/** @spec docs/BACKLOG.md#O6-72 | docs/DAT.md §14.88 */
/** @verifies docs/BACKLOG.md#O6-72 | docs/DAT.md §14.88 */
import { COLONIZER_ITEM_KEY, COLONY_MIN_SETTLERS, type CompanyHull } from '@atg/shared';
import type pg from 'pg';
import { describe, expect, it } from 'vitest';
import { nameFoundingSupplies } from '../../src/services/orbitCompany.js';

const expedition = {
  id: 'escort', hull_category: 'civil', hull_size: 'm', item_cargo: [COLONIZER_ITEM_KEY],
  accessories: [], founding_supplies: null, settlers: COLONY_MIN_SETTLERS, settlers_children: 0,
  settlers_actives: COLONY_MIN_SETTLERS, settlers_seniors: 0, settlers_peoples: null,
};
const host = { id: 'carrier', owner_id: 'captain', hover_body_id: 'home', docked_body_id: null, settlers: 0 };
const listed = (): CompanyHull => ({
  id: 'escort', name: 'Ark', hullCategory: 'civil', hullSize: 'm', place: 'escort', follows: true,
  settlers: COLONY_MIN_SETTLERS, fuel: { units: 1, capacity: 1, grade: 'cold' },
});

async function read({ tons = 500, founding = true, keep = [] as string[] } = {}) {
  const asked: string[] = [];
  const client = {
    query: async (sql: string) => {
      asked.push(sql);
      if (sql.includes('FROM bodies h JOIN bodies d')) return { rows: founding ? [{ id: 'home' }] : [] };
      if (sql.includes('FROM ships WHERE id=ANY')) return { rows: [expedition] };
      if (sql.includes('FROM planet_stock'))
        return { rows: ['food_1', 'water', 'oxygen'].map((resource) =>
          ({ resource, amount_t: tons, rate_t_per_day: 0, as_of: new Date(0) })) };
      return { rows: [] };
    },
  } as unknown as pg.PoolClient;
  const hulls = [listed()];
  await nameFoundingSupplies(client, host, hulls, { to: 'target', keepBehind: new Set(keep), nowMs: 0 });
  return { hull: hulls[0]!, asked };
}

describe('the load of an escort in the route check of a Crusader alone', () => {
  it('names what the escort takes, and neither locks nor writes a stock', async () => {
    const { hull, asked } = await read();
    expect(hull.foundingSupplies?.map((line) => line.key)).toEqual(['food', 'water', 'oxygen']);
    for (const line of hull.foundingSupplies!) expect(line.tons).toBeGreaterThan(0);
    expect(asked.some((sql) => sql.includes('planet_stock') && sql.includes('FOR UPDATE'))).toBe(false);
    expect(asked.some((sql) => sql.startsWith('UPDATE'))).toBe(false);
  });
  it('names nothing towards a world that needs no founding, for a kept escort or a short stock', async () => {
    expect((await read({ founding: false })).hull.foundingSupplies).toBeUndefined();
    expect((await read({ keep: ['escort'] })).hull.foundingSupplies).toBeUndefined();
    expect((await read({ tons: 0 })).hull.foundingSupplies).toBeUndefined();
  });
});
