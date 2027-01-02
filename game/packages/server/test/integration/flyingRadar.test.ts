/** @spec docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 */
/** @verifies docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { hullRadar, PROBE_SCAN_PC, type CombatHull } from '@atg/shared';
import { config } from '../../src/config.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { bodyIntel, pointInSight, sightCircles, visibleBodies } from '../../src/services/world.js';
import { chartDesk } from '../../src/services/diplomacyCharts.js';
import { shipPosition } from '../../src/services/ships.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

async function site() {
  const s = new CombatSite(pool);
  const captain = await s.player(), foreign = await s.player('Other');
  // Unowned, so pointInSight cannot find the test planet's own horizon.
  const planet = async (dx: number, dy = 0) => {
    const row = await s.row(`INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles)
      VALUES ('planet','Passage',$1,$2,$3,'m','temperate','B',12) RETURNING id`,
      [s.x + dx, s.y + dy, randomUUID()]);
    return row!.id as string;
  };
  return { s, captain, foreign, planet };
}

// Use PostgreSQL's fixed transaction clock instead of racing a real arrival
// or moving only the JS clock. Run the file under both TIME_SCALE settings.
async function onCourse(ship: string, s: CombatSite, check: (
  db: pg.PoolClient, now: number, place: (elapsed: number, bend?: boolean) => Promise<void>,
) => Promise<void>) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const now = (await db.query('SELECT now() AS instant')).rows[0].instant.getTime();
    const duration = gameDaysToRealMs(8, config.TIME_SCALE);
    await check(db, now, async (elapsed, bend) => {
      const start = now - duration * elapsed;
      await db.query(`UPDATE ships SET status='transit',x=$2,y=$3,origin_x=$2,origin_y=$3,
        dest_x=$4,dest_y=$5,departed_at=$6,arrives_at=$7,flight_leg=$8 WHERE id=$1`,
        [ship, s.x - 400, s.y - 300, s.x + 400, s.y + 300, new Date(start), new Date(start + duration),
          bend ? JSON.stringify({ id: randomUUID(), draws: [], bends: [
            { atMs: start + duration / 4, share: 0.5 }, { atMs: start + duration * 0.75, share: 0.875 },
          ] }) : null]);
    });
  } finally {
    await db.query('ROLLBACK');
    db.release();
  }
}

const cases: [CombatHull, number, string[]][] = [
  ['personal', 1, []], ['probe', 1, []], ['probe', 2, []], ['probe', 3, []],
  ['cargo', 1, []], ['civil', 1, []], ['combat', 1, []],
  ['cargo', 1, ['signal_mirror']], ['civil', 1, ['signal_mirror_enhanced']],
];
it.each(cases)('%s level %i with %j sees the same circle and detail throughout the flight',
  async (hullCategory, probeLevel, accessories) => {
    const { s, captain, foreign, planet } = await site();
    const id = await s.ship(captain, 'Lookout', { category: hullCategory, dx: -400 });
    await pool.query('UPDATE ships SET probe_level=$2,accessories=$3 WHERE id=$1',
      [id, probeLevel, JSON.stringify(accessories)]);
    const { radiusPc: radius } = hullRadar({ hullCategory, probeLevel, accessories });
    const start = await planet(-400, -300), end = await planet(400, 300);
    const middle = await planet(0), rim = await planet(0, radius), beyond = await planet(0, radius + 1);
    const probe = hullCategory === 'probe';
    await onCourse(id, s, async (db, now, place) => {
      const detail = (world: string, reader = captain) => bodyIntel(db, reader, world, now, { liveOnly: true });
      const seen = async (reader = captain) => (await visibleBodies(db, reader)).map(b => b.id).sort();
      const subjects = async () => (await chartDesk(db, captain)).candidates.map(b => b.id);
      for (const [phase, world] of [[0, start], [0.5, middle], [1, end]] as const) {
        await place(phase);
        expect(await seen()).toEqual((phase === 0.5 ? [middle, rim] : [world]).sort());
        expect(await pointInSight(db, s.x, s.y)).toBe(phase === 0.5);
        await expect(detail(world)).resolves.toMatchObject({ tier: probe ? 4 : 1 });
        if (phase === 0.5) {
          expect(await seen(foreign)).toEqual([]);
          await expect(detail(middle, foreign)).rejects.toMatchObject({ code: 'not_found' });
          await expect(detail(beyond)).rejects.toMatchObject({ code: 'not_found' });
          await expect(detail(rim)).resolves.toMatchObject({ tier: probe && radius <= PROBE_SCAN_PC ? 4 : 1 });
          expect(await pointInSight(db, s.x, s.y + radius)).toBe(true);
          expect(await pointInSight(db, s.x, s.y + radius + 1)).toBe(false);
          expect((await subjects()).includes(middle)).toBe(probe);
          expect((await subjects()).includes(rim)).toBe(probe && radius <= PROBE_SCAN_PC);
        } else {
          await expect(detail(middle)).rejects.toMatchObject({ code: 'not_found' });
          expect(await subjects()).not.toContain(middle);
        }
      }
      await db.query("UPDATE ships SET status='idle',x=$2,y=$3 WHERE id=$1", [id, s.x, s.y]);
      expect(await seen()).toEqual([middle, rim].sort());
      await expect(detail(middle)).resolves.toMatchObject({ tier: probe ? 4 : 1 });
    });
  });

it('uses the flight clock on both sides of changes of speed and clamps the ends', async () => {
  const { s, captain, planet } = await site();
  const id = await s.ship(captain, 'Pilot', { category: 'personal' });
  const world = await planet(0);
  await onCourse(id, s, async (db, now, place) => {
    for (const phase of [-0.125, 0.125, 0.25, 0.5, 0.875, 1.125]) {
      await place(phase, true);
      const row = (await db.query('SELECT * FROM ships WHERE id=$1', [id])).rows[0];
      const position = shipPosition(row, now);
      expect(await sightCircles(db, captain)).toEqual([{ ...position, radius: hullRadar({ hullCategory: 'personal' }).radiusPc }]);
      expect(await pointInSight(db, s.x, s.y)).toBe(phase === 0.25);
      if (phase === 0.25) await expect(bodyIntel(db, captain, world, now)).resolves.toMatchObject({ tier: 1 });
    }
  });
});

it('tracks an escort at its carrier, excludes a passenger and keeps the remaining cover', async () => {
  const { s, captain, planet } = await site();
  const carrier = await s.ship(captain, 'Carrier', { category: 'combat', size: 'l', dx: -400 });
  const guest = await s.ship(captain, 'Escort', { category: 'cargo', size: 's', dx: -400, crew: 1 });
  const close = await planet(0), far = await planet(50);
  await onCourse(carrier, s, async (db, now, place) => {
    await place(0.5);
    await db.query(`UPDATE ships SET status='hovering',follow_ship_id=$2,
      accessories='["signal_mirror","survey_suite"]' WHERE id=$1`, [guest, carrier]);
    expect(await pointInSight(db, s.x + 50, s.y)).toBe(true);
    await expect(bodyIntel(db, captain, close, now)).resolves.toMatchObject({ tier: 2 });
    await expect(bodyIntel(db, captain, far, now)).resolves.toMatchObject({ tier: 2 });
    await db.query("UPDATE ships SET status='docked' WHERE id=$1", [guest]);
    expect(await pointInSight(db, s.x + 50, s.y)).toBe(false);
    await expect(bodyIntel(db, captain, close, now)).resolves.toMatchObject({ tier: 1 });
    await expect(bodyIntel(db, captain, far, now)).rejects.toMatchObject({ code: 'not_found' });
    expect((await visibleBodies(db, captain)).map(b => b.id)).toEqual([close]);
    expect((await chartDesk(db, captain)).candidates).toEqual([]);
  });
});

it('gives no circle to a stored hull, freight, a wreck or an unowned flight', async () => {
  const { s, captain, planet } = await site();
  const world = await planet(0);
  const carrier = await s.ship(captain, 'Freighter', { category: 'cargo', size: 'l', dx: -400 });
  await s.ship(captain, 'Stored', { category: 'civil', status: 'warehoused' });
  await pool.query(`INSERT INTO ships(hull_category,hull_size,name,x,y,status,freight_ship_id)
    VALUES ('cargo','s','Packed',$1,$2,'cargo',$3), ('civil','s','Wreck',$1,$2,'derelict',NULL)`,
    [s.x, s.y, carrier]);
  const ghost = await s.row(`INSERT INTO ships(hull_category,name,x,y,status)
    VALUES ('probe','Unowned',$1,$2,'idle') RETURNING id`, [s.x, s.y]);
  await onCourse(ghost!.id, s, async (db, now, place) => {
    await place(0.5);
    expect(await pointInSight(db, s.x, s.y)).toBe(false);
    expect(await visibleBodies(db, captain)).toEqual([]);
    await expect(bodyIntel(db, captain, world, now)).rejects.toMatchObject({ code: 'not_found' });
  });
});
