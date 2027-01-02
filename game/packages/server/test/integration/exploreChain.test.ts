/** @spec docs/BACKLOG.md#O1-102 | docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92, §14.156 | docs/SCHEMA.md §150 */
/** @verifies docs/BACKLOG.md#O1-102 | docs/BACKLOG.md#O1-103 | docs/DESIGN_SYSTEM_APP.md §14.97, §14.160 | docs/MANUAL_PLAN.md §10.79, §10.137 */
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { COMBAT, PROBE, PROBE_SCAN_PC, SHIP_SCAN_PC } from '@atg/shared';
import { config } from '../../src/config.js';
import { combatBoard } from '../../src/services/combatIntel.js';
import { combatReports } from '../../src/services/combatReports.js';
import { listComms, listMessages, pingBack, postMessage, sendHail } from '../../src/services/comms.js';
import { readProbeJournal } from '../../src/services/probeJournal.js';
import { fleet, moveShip } from '../../src/services/ships.js';
import { bodyIntel, visibleBodies } from '../../src/services/world.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

it('finds a colony in flight, calls its captain and loses the only watch to that captain’s battery', async () => {
  const s = new CombatSite(pool), timeScale = config.TIME_SCALE;
  const explorer = await s.player('Explorer'), host = await s.player('Host');
  const world = await s.planet(host);
  await pool.query("INSERT INTO deposits(body_id,resource,initial_t,amount_t) VALUES ($1,'ore',480,480)", [world]);
  const probe = await s.ship(explorer, 'Kestrel', { category: 'probe', dx: -100, fuel: PROBE.tankU });
  // Two parsecs beside the world: the line has no compulsory stop (O2.47).
  const lane = 2;
  await pool.query('UPDATE ships SET y=y+$2 WHERE id=$1', [probe, lane]);
  const cargo = await s.ship(explorer, 'Petrel', { category: 'cargo', size: 's', dx: 32 });
  await s.npc(explorer, cargo, 'ship', 'pilot');
  const guard = await s.ship(host, 'Vigil', { size: 'l', dx: -32 });

  // Use the orders' actual dates at either speed. Read moving instruments at
  // explicit instants. The public chart and hails take their own database
  // clock, so exercise those with the craft at rest between orders.
  const wake = async (nowMs: number) => {
    const result = await processDueEvents(pool, baseHandlers(timeScale), { nowMs });
    expect(result.failed).toBe(0);
  };
  const course = async (id: string, dx: number, nowMs: number, dy = 0) =>
    (await moveShip(pool, explorer, id, { x: s.x + dx, y: s.y + dy }, { nowMs, timeScale })).arrivesAt.getTime();
  const chart = () => visibleBodies(pool, explorer, { bodyId: world });
  const intel = (at: number) => bodyIntel(pool, explorer, world, at, { liveOnly: true });
  const hail = () => sendHail(pool, explorer, 'planet', world);
  const entries = async (at: number) => (await readProbeJournal(pool, explorer, probe, at))
    ?.entries.filter(e => e.id === world);
  const start = Date.now();
  await wake(start);
  expect(await chart()).toEqual([]);
  expect(await entries(start)).toEqual([]);
  await expect(hail()).rejects.toMatchObject({ code: 'not_available' });

  const finish = await course(probe, 100, start, lane);
  const middle = start + (finish - start) / 2;
  const halfWatch = (finish - start) * Math.sqrt(PROBE_SCAN_PC ** 2 - lane ** 2) / 200;
  const first = middle - halfWatch, last = middle + halfWatch;
  const deep = {
    tier: 4, quality: 'B', ownerName: 'Host',
    deposits: [{ resource: 'ore', initialT: 480, remainingT: 480 }],
  };
  await expect(intel(first - 1)).rejects.toMatchObject({ code: 'not_found' });
  await expect(intel(middle)).resolves.toMatchObject(deep);
  await expect(intel(last + 1)).rejects.toMatchObject({ code: 'not_found' });
  await wake(finish);
  expect(await chart()).toEqual([]);
  expect(await entries(finish)).toMatchObject([{
    id: world, kind: 'planet', firstSeenMs: first, lastSeenMs: last, intel: deep, inSight: false,
  }]);
  const patrol = (await readProbeJournal(pool, explorer, probe, finish))?.entries.find(e => e.id === guard);
  expect(patrol).toMatchObject({ kind: 'hull', name: 'Vigil', ownerName: 'Host', x: s.x - 32, y: s.y, inSight: false });
  await expect(hail()).rejects.toMatchObject({ code: 'not_available' });
  expect(await readProbeJournal(pool, host, probe, finish)).toBeNull();

  const posted = await course(probe, patrol!.x - s.x, finish + 1, lane);
  await wake(posted);
  expect(await chart()).toMatchObject([{ id: world, ownerId: host, quality: null }]);
  expect(await entries(posted)).toMatchObject([{
    firstSeenMs: first, lastSeenMs: posted, intel: deep, inSight: true,
  }]);
  const visit = await moveShip(pool, explorer, cargo, { bodyId: world }, { nowMs: posted + 1, timeScale });
  const { pingId } = await hail();
  expect((await listComms(pool, host)).incoming).toMatchObject([{
    id: pingId, fromName: 'Explorer', bodyName: 'Frosthaven', kind: 'planet',
  }]);
  const { channelId } = await pingBack(pool, host, pingId);
  const body = 'Petrel calling Frosthaven.';
  await postMessage(pool, explorer, channelId, body);
  expect(await listMessages(pool, host, channelId)).toMatchObject([{ authorName: 'Explorer', body, mine: false }]);

  const arrival = visit.arrivesAt.getTime();
  await wake(arrival);
  expect(await fleet(pool, explorer, arrival)).toContainEqual(expect.objectContaining({
    id: cargo, status: 'hovering', hoverBodyId: world,
  }));
  const away = await course(cargo, 32, arrival + 1);
  await wake(away);
  expect(await intel(away)).toMatchObject(deep);
  const vessels = await fleet(pool, explorer, away);
  const freighter = vessels.find(h => h.id === cargo)!;
  expect(freighter).toMatchObject({ x: s.x + 32, y: s.y, status: 'idle' });
  expect(Math.hypot(freighter.x - s.x, freighter.y - s.y)).toBeGreaterThan(SHIP_SCAN_PC);
  const scout = vessels.find(h => h.id === probe)!;
  expect(scout).toMatchObject({ x: patrol!.x, y: s.y + lane, status: 'idle', hull: { hp: PROBE.maxHp } });
  expect(Math.hypot(scout.x - s.x, scout.y - s.y)).toBeLessThan(PROBE_SCAN_PC);
  const contact = (await combatBoard(pool, host, away)).contacts.find(c => c.id === probe);
  expect(contact).toMatchObject({ name: 'Kestrel', status: 'idle', category: 'probe', protected: false });
  expect(Math.hypot(contact!.x - patrol!.x, contact!.y - patrol!.y)).toBeLessThan(COMBAT.baseRadiusPc);
  await s.order(host, { action: 'attack', shipIds: [guard], targetId: probe }, away + 1);
  const battle = await s.row('SELECT engagement_id FROM combat_participants WHERE ship_id=$1', [probe]);
  const shot = await s.edge('combat_round', { id: battle!.engagement_id }, false);
  const when = shot.dueAt.getTime();
  await wake(when);

  expect(await chart()).toEqual([]);
  await expect(intel(when)).rejects.toMatchObject({ code: 'not_found' });
  expect((await fleet(pool, explorer, when)).map(h => h.id)).toEqual([cargo]);
  expect(await readProbeJournal(pool, explorer, probe, when)).toBeNull();
  expect(await s.count('SELECT FROM probe_books WHERE probe_id=$1', [probe])).toBe(0);
  expect(await s.count('SELECT FROM probe_journal WHERE probe_id=$1', [probe])).toBe(0);
  for (const captain of [explorer, host]) {
    expect((await combatReports(pool, captain)).filter(r => r.kind === 'lost')).toMatchObject([{
      title: 'Destroyed · Kestrel', french: { title: 'Détruit · Kestrel' },
      hits: [{ source: 'Vigil', target: 'Kestrel', replay: { targetLost: true } }],
    }]);
  }
}, 60_000);
