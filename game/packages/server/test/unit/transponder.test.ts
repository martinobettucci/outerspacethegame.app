/** @verifies docs/BACKLOG.md#O2-50 | docs/DIPLOMACY.md §4 | docs/DAT.md §14.135 */
import type pg from 'pg';
import { describe, expect, it, vi } from 'vitest';
import { setTransponder, transponderBeacons } from '../../src/services/transponder.js';

const NOW = Date.parse('2026-12-26T12:00:00Z');
const row = (over: Record<string, unknown> = {}) => ({
  id: 'ship', name: 'Lantern', issued_name: null, hull_category: 'combat', hull_size: 'm', display_name: 'Ada',
  accessories: ['beacon_transponder'], status: 'hovering', follow_ship_id: null, transponder_on: true,
  friend: true, faction: false, blocked: false,
  leader: null, x: 10, y: 20, docked_body_id: null, hover_body_id: 'known', dest_body_id: null,
  origin_x: null, origin_y: null, dest_x: null, dest_y: null, departed_at: null, arrives_at: null, flight_leg: null,
  // Columns that the reading must never pass on.
  cargo: { ore: 5 }, fuel: { fuel_cold: 9 }, hp: 3, ...over,
});
const read = async (rows: unknown[], known = [{ id: 'known', name: 'Aster' }]) => {
  const db = { query: vi.fn().mockResolvedValue({ rows }) };
  return transponderBeacons(db as unknown as pg.Pool, 'reader', known, NOW);
};
const flight = {
  status: 'transit', hover_body_id: null, dest_body_id: 'unknown', x: 0, y: 0, origin_x: 0, origin_y: 0,
  dest_x: 100, dest_y: 0, departed_at: new Date(NOW - 1000), arrives_at: new Date(NOW + 1000),
};

describe('transponder reading', () => {
  it('sends the ship, its position and the discovered world where it stands, and nothing else', async () => {
    expect(await read([row()])).toEqual([{
      id: 'ship', name: 'Lantern', category: 'combat', size: 'm', ownerName: 'Ada', link: 'friend',
      x: 10, y: 20, at: { id: 'known', name: 'Aster' },
    }]);
  });

  it('keeps the point and drops the name of an undiscovered world', async () => {
    const [still] = await read([row({ hover_body_id: 'unknown' })]);
    expect(still).not.toHaveProperty('at');
    const [moving] = await read([row(flight)]);
    expect(moving).toMatchObject({ x: 50, y: 0, to: { x: 100, y: 0 } });
    expect(moving!.to).not.toHaveProperty('body');
    expect(moving).not.toHaveProperty('at');
    expect(JSON.stringify([still, moving])).not.toContain('unknown');
  });

  it('names a discovered destination and follows the leader of a formation', async () => {
    const [moving] = await read([row({ follow_ship_id: 'lead', leader: { ...flight, dest_body_id: 'known' } })]);
    expect(moving).toMatchObject({ x: 50, to: { x: 100, y: 0, body: { id: 'known', name: 'Aster' } } });
  });

  it('drops what the shared rule hides', async () => {
    expect(await read([row({ blocked: true }), row({ friend: false }), row({ transponder_on: false }),
      row({ accessories: [] }), row({ status: 'warehoused' })])).toEqual([]);
  });
});

describe('transponder switch', () => {
  const pool = (ship: Record<string, unknown> | undefined) => {
    const query = vi.fn(async (sql: string) => ({ rows: sql.startsWith('SELECT') && ship ? [ship] : [] }));
    return { query, pool: { connect: async () => ({ query, on: () => undefined, removeListener: () => undefined, release: () => undefined }) } as unknown as pg.Pool };
  };
  const hull = { id: 'ship', owner_id: 'captain', accessories: ['beacon_transponder'] };

  it('is written by the captain, on a lock of the hull alone', async () => {
    const { query, pool: db } = pool(hull);
    await expect(setTransponder(db, 'captain', 'ship', true)).resolves.toEqual({ on: true });
    const statements = query.mock.calls.map(([sql]) => sql);
    expect(statements.filter((sql) => sql.includes('FOR UPDATE'))).toEqual([
      expect.stringContaining('FROM ships'),
    ]);
    expect(statements).toContain('UPDATE ships SET transponder_on=$2 WHERE id=$1');
    expect(statements.at(-1)).toBe('COMMIT');
  });

  it.each([
    ['another captain', 'intruder', hull, 'forbidden'],
    ['no part aboard', 'captain', { ...hull, accessories: [] }, 'not_available'],
    ['no such ship', 'captain', undefined, 'not_found'],
  ])('refuses %s', async (_, player, ship, code) => {
    const { query, pool: db } = pool(ship);
    await expect(setTransponder(db, player, 'ship', true)).rejects.toMatchObject({ code });
    expect(query.mock.calls.map(([sql]) => sql)).not.toContain('UPDATE ships SET transponder_on=$2 WHERE id=$1');
  });
});
