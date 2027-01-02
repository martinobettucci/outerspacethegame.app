/** @verifies docs/BACKLOG.md#O6-25 | docs/BACKLOG.md §P1 | docs/OVERHAUL.md §O6.25 | docs/DAT.md §14/14.28 | docs/SCHEMA.md §061 | CLAUDE.md §20 */
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { engagementRadius, SPATIAL_GRID_CELL_PC as width } from '@atg/shared';
import { instrumentGrid, patrolGrid } from '../../src/services/combatGrid.js';
import { combatBoard } from '../../src/services/combatIntel.js';
import { contactAtRest } from '../../src/services/combatWatch.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => {
  pool = await createTestPool();
});
afterAll(async () => {
  await pool.end();
});

it('keeps the two migration 061 expression indexes usable by the exact production predicates', async () => {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    // A small isolated table normally favours a sequential scan. Check
    // eligibility, without claiming a particular planner choice at scale.
    await db.query('SET LOCAL enable_seqscan = off');
    const { rows } = await db.query(`SELECT indexname, indexdef FROM pg_indexes
      WHERE schemaname=current_schema() AND indexname IN ('ships_contact_grid','ships_patrol_grid')`);
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(row.indexdef).toContain('x / (' + width + ')');
      expect(row.indexdef).toContain('y / (' + width + ')');
    }
    const captain = '12345678-9abc-4def-8abc-123456789abc';
    for (const [query, args, index] of [
      [
        'SELECT s.id FROM ships s WHERE ' + patrolGrid,
        [-width, 0, 0, width, captain],
        'ships_patrol_grid',
      ],
      [instrumentGrid, [captain, null, [0], [0], [1]], 'ships_contact_grid'],
    ] as const) {
      const plan = await db.query('EXPLAIN (FORMAT JSON) ' + query, [...args]);
      const tree = JSON.stringify(plan.rows);
      expect(tree).toContain(index);
      expect(tree).toContain('Index Cond');
    }
  } finally {
    await db.query('ROLLBACK');
    db.release();
  }
});

it.each([-width, 0, width])(
  'crosses cell boundary %s on both axes with exact range and no overlap duplicates',
  async (edge) => {
    const site = new CombatSite(pool);
    const own = await site.player('Radar');
    const visitor = await site.player('Echo');
    const x = edge - 0.125;
    const y = edge + 0.125;
    const range = engagementRadius({});
    const place = async (id: string, a: number, b: number) => {
      await pool.query('UPDATE ships SET x=$2, y=$3 WHERE id=$1', [id, a, b]);
    };
    const scanner = await site.ship(own, 'Sentinel');
    const mate = await site.ship(own, 'Wing');
    await place(scanner, x, y);
    await place(mate, x, y);
    await pool.query("UPDATE ships SET combat_posture='all' WHERE id=$1", [scanner]);
    const first = await site.ship(visitor, 'Rim');
    const second = await site.ship(visitor, 'Zenith');
    const diagonal = await site.ship(visitor, 'Beyond');
    await place(first, x + range, y);
    await place(second, x, y - range);
    await place(diagonal, x + range, y - range);
    const db = await pool.connect();
    try {
      await contactAtRest(db, scanner, site.now);
      const { rows } = await db.query(
        `SELECT payload->>'target' AS id FROM events
      WHERE kind='combat_contact' AND payload->>'watcher'=$1`,
        [scanner],
      );
      expect(rows.map((r) => r.id).sort()).toEqual([first, second].sort());
      const board = await combatBoard(db, own, site.now);
      for (const id of [first, second]) expect(board.contacts.filter((c) => c.id === id)).toHaveLength(1);
      // A candidate in the same rectangular grid may still be outside a circular scope.
      const { rows: ids } = await db.query(instrumentGrid, [own, null, [x], [y], [range]]);
      expect(ids.some((s) => s.id === diagonal)).toBe(false);
      expect(ids.filter((s) => s.id === first || s.id === second)).toHaveLength(2);
    } finally {
      db.release();
    }
  },
);
