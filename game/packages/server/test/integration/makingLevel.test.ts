/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 */
/** @verifies docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 */
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PROBE, PROBE_SCAN_PC, unitBuildCost, unitStats } from '@atg/shared';
import { config } from '../../src/config.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { buyOrBid, recordSale } from '../../src/services/exchange.js';
import { cradleOrder } from '../../src/services/probeCradle.js';
import { readProbeJournal } from '../../src/services/probeJournal.js';
import { buildProbe, moveShip } from '../../src/services/ships.js';
import { visibleBodies } from '../../src/services/world.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { hoverFuelDue } from '../../src/sim/shipDrain.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
const timeScale = config.TIME_SCALE;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(() => pool.end());

async function drain() {
  const result = await processDueEvents(pool, baseHandlers(timeScale));
  expect(result.failed).toBe(0);
}

async function yard() {
  const s = new CombatSite(pool), seller = await s.player(), buyer = await s.player('South');
  const bodyId = await s.planet(seller);
  const pad = await s.building(bodyId, 'probe_pad');
  for (const resource of ['ore', 'silicon', 'fuel_cold']) await s.stock(bodyId, resource, 500);
  const ship = await s.ship(seller, 'Rook', { category: 'cargo', hover: bodyId });
  await pool.query(`UPDATE ships SET accessories='["probe_cradle"]' WHERE id=$1`, [ship]);
  const { probeId: id } = await buildProbe(pool, seller, bodyId, { level: 1, timeScale });
  const cradle = (action: 'load' | 'unload') => cradleOrder(pool, seller, ship, { action, probeId: id }, timeScale);
  return { s, seller, buyer, bodyId, pad, ship, id, cradle };
}

describe('the level paid for stays on the article', () => {
  it('keeps the built probe, its range, burn and book across a raised pad, a cradle and settlement of a sale', async () => {
    const { s, seller, buyer, bodyId, pad, id, cradle } = await yard();
    const host = await s.player('North');
    const near = await s.planet(host, { dx: PROBE_SCAN_PC });
    const far = await s.planet(host, { dx: PROBE_SCAN_PC + 1 });
    const read = async (viewer: string) => (await readProbeJournal(pool, viewer, id))?.entries;
    async function checkActive(owner: string) {
      const vessel = await s.row('SELECT * FROM ships WHERE id=$1', [id]);
      expect(vessel).toMatchObject({ probe_level: 1, owner_id: owner });
      expect(await combatTransaction(pool, c => hoverFuelDue(c, vessel!))).toBe(PROBE.hoverUPerDay);
      const chart = (await visibleBodies(pool, owner)).map(b => b.id);
      expect(chart).toContain(near);
      expect(chart).not.toContain(far);
      const ids = (await read(owner))?.map(e => e.id);
      expect(ids).toContain(near);
      expect(ids).not.toContain(far);
    }
    await drain();
    await checkActive(seller);
    await pool.query('UPDATE buildings SET level=3 WHERE id=$1', [pad]);
    await drain();
    await checkActive(seller);
    await cradle('load');
    await drain();
    expect(await s.row('SELECT * FROM ships WHERE id=$1', [id])).toBeUndefined();
    const asleep = await read(seller);
    expect(asleep?.find(e => e.id === near)).toMatchObject({ name: 'Frosthaven' });
    expect(await read(buyer)).toBeUndefined();
    await pool.query("UPDATE bodies SET name='Northbank' WHERE id=$1", [near]);
    const newWorld = await s.planet(host, { dx: 21 });
    await drain();
    expect(await read(seller)).toEqual(asleep);
    await cradle('unload');
    await drain();
    await checkActive(seller);
    expect((await read(seller))?.find(e => e.id === near)).toMatchObject({ name: 'Northbank' });
    expect((await read(seller))?.map(e => e.id)).toContain(newWorld);

    // The public picker offers sized hulls only. Start at the exchange's
    // custody boundary, then exercise the actual debit, sale and delivery.
    const marketId = await s.building(bodyId, 'market');
    const warehouseId = await s.building(bodyId, 'warehouse');
    await pool.query(`UPDATE buildings SET config='{"visibility":"public"}' WHERE id=$1`, [warehouseId]);
    const payer = await s.ship(buyer, 'Paymaster', { category: 'cargo', dock: bodyId, cargo: { ore: 3 } });
    await pool.query(`UPDATE ships SET status='warehoused',docked_body_id=$2,hover_body_id=NULL,warehouse_id=$3
      WHERE id=$1`, [id, bodyId, warehouseId]);
    await drain();
    const stored = await read(seller);
    const probe = await s.row('SELECT name,probe_level FROM ships WHERE id=$1', [id]);
    const lot = await combatTransaction(pool, c => recordSale(c, { id: bodyId, owner_id: seller }, seller,
      { kind: 'ship', id, key: 'probe', name: probe!.name, warehouseId, level: probe!.probe_level, public: true },
      { marketId, slotIndex: 0, resource: 'ore', reserveT: 1, bond: 1 }, Date.now()));
    expect(await buyOrBid(pool, buyer, { listingId: lot.id, shipId: payer, action: 'buy', amountT: 1 }))
      .toMatchObject({ status: 'sold', debitT: 1 });
    expect(await s.row('SELECT cargo FROM ships WHERE id=$1', [payer])).toMatchObject({ cargo: { ore: 2 } });
    expect(await s.row('SELECT winner_id,paid_t FROM exchange_listings WHERE id=$1', [lot.id]))
      .toMatchObject({ winner_id: buyer, paid_t: 1 });
    await pool.query("UPDATE bodies SET name='Southbank' WHERE id=$1", [near]);
    const later = await s.planet(host, { dx: 40 });
    await drain();
    expect(await read(seller)).toBeUndefined();
    // A changed captain has different live circles. The saved readings
    // themselves, including both dates, must be identical.
    const readings = (entries: typeof stored) => entries?.map(({ inSight: _, ...picture }) => picture);
    expect(readings(await read(buyer))).toEqual(readings(stored));
    expect((await read(buyer))?.map(e => e.id)).not.toContain(later);
    await pool.query("UPDATE ships SET status='idle',docked_body_id=NULL,warehouse_id=NULL WHERE id=$1", [id]);
    await drain();
    await checkActive(buyer);
    expect((await read(buyer))?.find(e => e.id === near)).toMatchObject({ name: 'Southbank' });
    expect((await read(buyer))?.map(e => e.id)).toContain(later);
    const flight = await moveShip(pool, buyer, id, { x: s.x + 2 * PROBE_SCAN_PC, y: s.y }, { timeScale });
    expect(flight.fuelBurned).toBeCloseTo(flight.distancePc * PROBE.burnUPerPc, 9);
  });

  it.each(['removed', 'destroyed'])('erases the sleeping book if its carrier or cradle is %s', async cause => {
    const { s, seller, bodyId, ship, id, cradle } = await yard();
    await drain();
    await cradle('load');
    await drain();
    expect((await readProbeJournal(pool, seller, id))?.entries.map(e => e.id)).toContain(bodyId);
    if (cause === 'removed') await pool.query("UPDATE ships SET accessories='[]' WHERE id=$1", [ship]);
    else await pool.query('DELETE FROM ships WHERE id=$1', [ship]);
    expect(await readProbeJournal(pool, seller, id)).toBeNull();
    expect(await s.count('SELECT FROM probe_journal WHERE probe_id=$1', [id])).toBe(0);
  });

  it('finishes the paid level-one tank even if the district rises before completion', async () => {
    const s = new CombatSite(pool), player = await s.player();
    const bodyId = await s.planet(player), key = 'tank_ground';
    await s.npc(player, bodyId);
    const districtId = await s.building(bodyId, 'military_district', 1);
    await s.building(bodyId, 'warehouse');
    await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'unit_tank_ground')", [bodyId]);
    for (const [resource, tons] of Object.entries(unitBuildCost(key, 1))) await s.stock(bodyId, resource, tons! + 1);
    await s.order(player, { action: 'unit_build', bodyId, districtId, key, level: 1 });
    const job = await s.row('SELECT id,level FROM unit_queue WHERE district_id=$1', [districtId]);
    expect(job?.level).toBe(1);
    await pool.query('UPDATE buildings SET level=3 WHERE id=$1', [districtId]);
    await s.edge('combat_ground', { phase: 'build', queue: String(job!.id) });
    expect(await s.row('SELECT * FROM ground_units WHERE body_id=$1', [bodyId])).toMatchObject({
      unit_key: key, level: 1, hp: unitStats(key, 1).hp, status: 'stored', owner_id: player,
    });
    expect(await s.count('SELECT FROM unit_queue WHERE district_id=$1', [districtId])).toBe(0);
  });
});
