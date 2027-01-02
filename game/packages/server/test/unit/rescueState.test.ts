/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 */
/** @verifies docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 */
import type pg from 'pg';
import { expect, it } from 'vitest';
import { emptyResidents, GAME_DAY_SECONDS, type RescueReading } from '@atg/shared';
import { newDanger, rescueState } from '../../src/services/rescueState.js';

const at = Date.UTC(2026, 11, 31, 16);
const day = 86_400_000;
const world = { id: 'shore', population: 54, climate: 'hot', rescue_loss: true };
function call(battle = false, closed = false, last: Date | null = null, now = at) {
  const people = emptyResidents();
  people.forged.actives = 54;
  const c = { query: async (_: string, ids: string[]) => {
    expect(ids).toEqual([world.id]);
    return { rowCount: battle ? 1 : 0 };
  } } as unknown as pg.PoolClient;
  return { people, read: (patch = {}) => rescueState(c, { ...world, ...patch }, people, last, now, closed) };
}

it('requires a local loss, with nobody living left in any age group', async () => {
  const { people, read } = call();
  for (const patch of [{ rescue_loss: false }, { population: 0.99 }, { awaiting_founders: true },
    { climate: 'poison' }, { config: { annihilated: true } }]) expect(await read(patch)).toBeUndefined();
  for (const p of ['human', 'vess'] as const) {
    for (const age of ['children', 'actives', 'seniors'] as const) {
      people[p][age] = 0.001;
      expect(await read({ population: 54.001 })).toBeUndefined();
      people[p][age] = 0;
    }
  }
  expect(await read({ climate: 'temperate' })).toEqual({ lost: true, nextAt: null });
  people.forged.actives = 0;
  people.forged.seniors = 54;
  expect(await read()).toEqual({ lost: true, nextAt: null });
});

it('waits for reopening and peace, and counts a real day to the millisecond', async () => {
  expect(await call(true).read()).toMatchObject({ blocked: 'battle' });
  expect(await call(false, true).read()).toMatchObject({ blocked: 'closed' });
  const last = new Date(at), nextAt = '2027-01-01T16:00:00.000Z';
  for (const time of [at, at + day / 3600, at + day - 1]) {
    const { read } = call(false, false, last, time);
    expect(await read()).toEqual({ lost: true, nextAt });
    expect(await read({ rescue_loss: false })).toEqual({ lost: false, nextAt });
  }
  const { read } = call(false, false, last, at + day);
  expect(await read()).toEqual({ lost: true, nextAt: null });
  expect(await read({ rescue_loss: false })).toBeUndefined();
});

const quote: RescueReading = {
  ticket: 'ticket', paid: [{ key: 'ore', tons: 3.780414 }], count: 4, homeless: false, crowded: false,
  warnings: { water: { days: 7 }, food: { days: 4, hungry: ['vess'], cause: { resource: 'carbon', days: 2 } } },
};
it.each([1, 3600])('keeps the promised calendar when the captain reads at ×%i', speed => {
  const dayMs = GAME_DAY_SECONDS * 1000 / speed, elapsed = 5_000;
  const check = (patch: Partial<RescueReading>) => newDanger(quote, { ...quote, ...patch }, elapsed, dayMs);
  expect(check({})).toBe(false);
  expect(check({ warnings: {} })).toBe(false);
  expect(check({ warnings: { water: { days: 7 - elapsed / dayMs } } })).toBe(false);
  expect(check({ warnings: { water: { days: 8 } } })).toBe(false);
  expect(check({ warnings: { water: { days: 7 - (elapsed + 2) / dayMs } } })).toBe(true);
  for (const patch of [{ homeless: true }, { crowded: true }, { warnings: { oxygen: { days: 8 } } },
    { warnings: { water: { days: 0 } } }, { warnings: { food: { days: 6, hungry: ['human'] as const } } },
    { warnings: { food: { days: 5, cause: { resource: 'ore' as const, days: 2 } } } }]) expect(check(patch)).toBe(true);
});
