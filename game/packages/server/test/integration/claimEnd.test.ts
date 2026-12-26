/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @verifies docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { CLAIM_HOURS, CLAIM_RADIUS_PC } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { destroyShip } from '../../src/services/combatDamage.js';
import { startHarvest } from '../../src/services/harvest.js';
import { cancelClaim, startClaim } from '../../src/services/junk.js';
import { anchorTransferFuel, cancelAnchorTransfer, fleet } from '../../src/services/ships.js';
import { enqueue, lockTimeline, processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { rebaseShipDrain, setTankBalance } from '../../src/sim/shipDrain.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });
const scale = config.TIME_SCALE;
const delay = CLAIM_HOURS * 3_600_000 / scale;
const run = async (nowMs: number) =>
  expect((await processDueEvents(pool, baseHandlers(scale), { nowMs })).failed).toBe(0);

async function fixture(ownerId?: string) {
  const s = new CombatSite(pool);
  const owner = ownerId ?? await s.player('Search');
  const tender = async (player: string) => {
    const ship = await s.ship(player, 'Tug', { size: 's', category: 'cargo', crew: 1 });
    await pool.query(`UPDATE ships SET claim_rig=true,accessories='["claim_rig"]' WHERE id=$1`, [ship]);
    return ship;
  };
  const id = await tender(owner);
  const wreck = (await s.row(
    `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,fuel,cargo)
     VALUES(NULL,'cargo','s','Drift',$1,$2,'derelict','{"cold":12}','{"ore":1}') RETURNING id`,
    [s.x + CLAIM_RADIUS_PC, s.y],
  ))!.id as string;
  const read = (who: string) => s.row('SELECT * FROM ships WHERE id=$1', [who]);
  const free = async (who = id) => {
    expect((await read(who))?.claiming_target_id).toBeNull();
    expect(await s.count(`SELECT 1 FROM events WHERE kind='salvage_claimed' AND processed_at IS NULL
      AND lower(payload->>'shipId')=$1`, [who])).toBe(0);
  };
  const begin = (nowMs = s.now) => startClaim(pool, owner, id, wreck, { nowMs, timeScale: scale });
  return { s, owner, tender, id, wreck, read, free, begin };
}

it('releases the line at fuel exhaustion, before the claim deadline, even with late processing', async () => {
  const { s, owner, id, wreck, read, free, begin } = await fixture();
  await pool.query(`UPDATE ships SET fuel='{"cold":1}',fuel_rate_u_per_day=-24,fuel_as_of=$2 WHERE id=$1`,
    [id, new Date(s.now)]);
  const dry = s.now + 3_600_000 / scale;
  const { claimsAt } = await begin();
  expect(claimsAt.getTime()).toBe(s.now + delay);
  await enqueue(pool, 'ship_fuel_out', new Date(dry), { shipId: id });
  await run(dry + 1);
  expect((await read(id))?.status).toBe('stranded');
  await free();
  expect((await fleet(pool, owner, dry + 1)).find(v => v.id === id))
    .toMatchObject({ claimingTargetId: null, claimsAt: null });
  await run(claimsAt.getTime() + 1);
  expect(await read(wreck)).toMatchObject({ status: 'derelict', owner_id: null });
});

it('does not award the wreck when the fuel alarm is second in an exact tie', async () => {
  const { s, id, wreck, read, free, begin } = await fixture();
  await pool.query(`UPDATE ships SET fuel='{"cold":2}',fuel_rate_u_per_day=-24,fuel_as_of=$2 WHERE id=$1`,
    [id, new Date(s.now)]);
  const { claimsAt } = await begin();
  await enqueue(pool, 'ship_fuel_out', claimsAt, { shipId: id });
  await run(claimsAt.getTime());
  await free();
  expect((await read(id))?.status).toBe('stranded');
  expect((await read(wreck))?.owner_id).toBeNull();
});

it('does not recover a wreck when life support expires on the same tick', async () => {
  const { s, id, wreck, free, begin, read } = await fixture();
  await pool.query(`UPDATE ships SET survival='{"food":2,"water":2}',survival_watch='{"human":24000,"forged":0,"vess":0}',
    survival_as_of=$2 WHERE id=$1`, [id, new Date(s.now)]);
  const { claimsAt } = await begin();
  await enqueue(pool, 'survival_out', claimsAt, { shipId: id });
  await run(claimsAt.getTime());
  await free();
  for (const hull of [id, wreck]) {
    expect(await read(hull)).toMatchObject({ status: 'derelict', owner_id: null });
  }
});

it('cannot start a dry claim or use a stale effect flag without the physical rig', async () => {
  const { id, free, begin } = await fixture();
  await pool.query(`UPDATE ships SET fuel='{"cold":0}' WHERE id=$1`, [id]);
  await expect(begin()).rejects.toMatchObject({ code: 'not_available' });
  await pool.query(`UPDATE ships SET fuel='{"cold":9}',accessories='[]' WHERE id=$1`, [id]);
  await expect(begin()).rejects.toMatchObject({ code: 'not_available' });
  await free();
});

it.each([
  ['owner changed', 'owner_id=$2'],
  ['owner lost', 'owner_id=NULL'],
  ['rig switched off', 'claim_rig=false'],
  ['accessory removed', "accessories='[]'"],
  ['docked', "status='docked'"],
  ['stranded', "status='stranded'"],
  ['drifted', 'x=x-1'],
])('revalidates the claimant at completion (%s)', async (_, change) => {
  const { s, id, wreck, read, free, begin } = await fixture();
  const { claimsAt } = await begin();
  await pool.query('UPDATE ships SET ' + change + ' WHERE id=$1',
    change.includes('$2') ? [id, await s.player('Rival')] : [id]);
  await run(claimsAt.getTime());
  expect(await read(wreck)).toMatchObject({ status: 'derelict', owner_id: null });
  await free();
});

it('landing and a tank rebase to zero both free the line in the same transaction', async () => {
  for (const landing of [true, false]) {
    const { s, id, wreck, read, free, begin } = await fixture();
    await begin();
    await combatTransaction(pool, async db => {
      const row = (await db.query(landing
        ? "UPDATE ships SET status='docked' WHERE id=$1 RETURNING *"
        : "SELECT * FROM ships WHERE id=$1 FOR UPDATE", [id])).rows[0];
      await rebaseShipDrain(db, row, s.now + 1, landing ? 'none' : 'tank', landing ? {} : { setUnits: 0 });
    });
    await free();
    expect((await read(wreck))?.owner_id).toBeNull();
  }
});

it('ends a claim when a conversion empties the tank, even if it is refilled in the same tick', async () => {
  const { s, id, wreck, free, begin, read } = await fixture();
  const { claimsAt } = await begin();
  await combatTransaction(pool, async db => {
    const row = (await db.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [id])).rows[0];
    await setTankBalance(db, row, s.now + 1, 0);
    await setTankBalance(db, row, s.now + 1, 1);
  });
  await free();
  await run(claimsAt.getTime());
  expect((await read(wreck))?.owner_id).toBeNull();
});

it.each(['balance', 'rebase'])('cannot preserve a dry claim by refilling before the worker runs (%s)', async mode => {
  const { s, id, wreck, free, begin, read } = await fixture();
  await pool.query(`UPDATE ships SET fuel='{"cold":1}',fuel_rate_u_per_day=-24,fuel_as_of=$2 WHERE id=$1`,
    [id, new Date(s.now)]);
  const { claimsAt } = await begin();
  const dry = s.now + 3_600_000 / scale;
  await combatTransaction(pool, async db => {
    const row = (await db.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [id])).rows[0];
    if (mode === 'balance') await setTankBalance(db, row, dry, 1);
    else await rebaseShipDrain(db, row, dry, 'tank', { setUnits: 1 });
  });
  await free();
  await run(claimsAt.getTime());
  expect((await read(wreck))?.owner_id).toBeNull();
});

it('settles a tanker delivery without restoring a claim after fuel exhaustion', async () => {
  const { s, owner, id, wreck, free, begin, read } = await fixture();
  const tanker = await s.ship(owner, 'Pump', { category: 'probe', fuel: 50 });
  await pool.query('UPDATE ships SET probe_level=3 WHERE id=$1', [tanker]);
  await pool.query(`UPDATE ships SET fuel='{"cold":1}',fuel_rate_u_per_day=-24,fuel_as_of=$2 WHERE id=$1`,
    [id, new Date(s.now)]);
  const { claimsAt } = await begin();
  const dry = s.now + 3_600_000 / scale;
  await enqueue(pool, 'ship_fuel_out', new Date(dry), { shipId: id });
  await anchorTransferFuel(pool, owner, tanker, {
    toShipId: id, units: 30, nowMs: s.now, timeScale: scale,
  });
  // The command precedes the worker but the tank has already run dry.
  const delivery = await cancelAnchorTransfer(pool, owner, tanker, { nowMs: dry + 1, timeScale: scale });
  expect(delivery.moved).toBeGreaterThan(0);
  expect((await read(id))?.fuel.cold).toBeCloseTo(delivery.moved);
  await free();
  await run(claimsAt.getTime());
  expect((await read(wreck))?.owner_id).toBeNull();
});

it('cannot carry a dry claim through an immediate switch to harvesting', async () => {
  const { s, owner, id, wreck, free, begin, read } = await fixture();
  const sun = await s.row(
    `INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_type,star_fuel_stock,
       star_fuel_initial,star_fuel_rate_u_per_day,star_fuel_as_of,r_nova)
     VALUES('star','Near',$1,$2,$3,'s','cold',10000,10000,0,$4,40) RETURNING id`,
    [s.x + 5, s.y, randomUUID(), new Date(s.now)],
  );
  await pool.query(`UPDATE ships SET fuel='{"cold":1}',fuel_rate_u_per_day=-24,fuel_as_of=$2,
    hull_size='l',harvest_rig=true,accessories='["claim_rig","harvest_rig"]' WHERE id=$1`, [id, new Date(s.now)]);
  const { claimsAt } = await begin();
  const dry = s.now + 3_600_000 / scale;
  await enqueue(pool, 'ship_fuel_out', new Date(dry), { shipId: id });
  await startHarvest(pool, owner, id, sun!.id, { nowMs: dry + 1 });
  await free();
  await run(claimsAt.getTime());
  expect((await read(wreck))?.owner_id).toBeNull();
});

it('respects the configured clock when the caller provides no scale', async () => {
  const { s, id, owner, wreck, free } = await fixture();
  const { claimsAt } = await startClaim(pool, owner, id, wreck, { nowMs: s.now });
  expect(claimsAt.getTime()).toBe(s.now + delay);
  await run(claimsAt.getTime());
  await free();
});

it('rejects pre-upgrade orders that cannot prove their original owner', async () => {
  const { id, wreck, read, free, begin } = await fixture();
  const { claimsAt } = await begin();
  await pool.query(`UPDATE events SET payload=payload-'ownerId' WHERE kind='salvage_claimed'
    AND processed_at IS NULL AND payload->>'shipId'=$1`, [id]);
  await run(claimsAt.getTime());
  await free();
  expect((await read(wreck))?.owner_id).toBeNull();
});

it('purges the matching timer when a targeted wreck is destroyed', async () => {
  const { s, id, owner, wreck, read, free, begin } = await fixture();
  await begin();
  await combatTransaction(pool, async db => {
    const row = (await db.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [wreck])).rows[0];
    await destroyShip(db, row, row, s.now + 1, 'nova');
  });
  expect(await read(wreck)).toBeUndefined();
  await free();
  expect((await fleet(pool, owner, s.now + 1)).find(v => v.id === id)?.claimsAt).toBeNull();
});

it('the first valid recovery frees all competing rigs immediately and preserves the actual cargo', async () => {
  const { s, id, owner, tender, wreck, read, free } = await fixture();
  const rival = await s.player('Rival');
  const second = await tender(rival);
  const { claimsAt } = await startClaim(pool, owner, id.toUpperCase(), wreck.toUpperCase(),
    { nowMs: s.now, timeScale: scale });
  expect((await fleet(pool, owner, s.now)).find(v => v.id === id)?.claimsAt).toBe(claimsAt.toISOString());
  await startClaim(pool, rival, second, wreck, { nowMs: s.now + 15, timeScale: scale });
  await run(claimsAt.getTime());
  expect(await read(wreck)).toMatchObject({ owner_id: owner, status: 'idle', cargo: { ore: 1 } });
  await free();
  await free(second);
  await run(claimsAt.getTime() + 16);
  expect((await read(wreck))?.owner_id).toBe(owner);
});

it('does not transfer an owned or no longer derelict target', async () => {
  for (const reclaimed of [false, true]) {
    const { s, wreck, read, free, begin } = await fixture();
    const rival = reclaimed ? await s.player('Salvager') : null;
    const { claimsAt } = await begin();
    await pool.query('UPDATE ships SET owner_id=$2,status=$3 WHERE id=$1', [wreck, rival, reclaimed ? 'derelict' : 'idle']);
    await run(claimsAt.getTime());
    expect((await read(wreck))?.owner_id).toBe(rival);
    await free();
  }
});

it('only the authorized owner can withdraw this order, and a replay cannot resolve its replacement', async () => {
  const app = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: randomUUID() } });
  try {
    const register = async () => {
      const res = await app.inject({ method: 'POST', url: '/auth/register', payload: {
        email: randomUUID() + '@test.local', displayName: 'Tug captain', password: randomUUID(), politics: 'civic',
      } });
      expect(res.statusCode).toBe(201);
      return { id: res.json().playerId, headers: { cookie: res.cookies[0]!.name + '=' + res.cookies[0]!.value } };
    };
    const pilot = await register(), stranger = await register();
    const { s, id, wreck, begin, read, free } = await fixture(pilot.id);
    const post = (path: string, payload: Record<string, string>, headers = pilot.headers) =>
      app.inject({ method: 'POST', url: '/ships/' + id + path, headers, payload });
    const first = await post('/claim', { targetId: wreck });
    expect(first.statusCode).toBe(200);
    const old = await s.edge('salvage_claimed', { shipId: id }, false);
    const order = { targetId: wreck, claimsAt: first.json().claimsAt };
    const path = '/claim/cancel';
    expect((await post(path, order, stranger.headers)).statusCode).toBe(403);
    expect((await post(path, { ...order, targetId: randomUUID() })).statusCode).toBe(409);
    const translated = await post(path, { ...order, targetId: randomUUID() }, { ...pilot.headers, 'x-atg-language': 'fr' } as never);
    expect(translated.json().message).toBe('Cette récupération est terminée ou a changé. Consultez Systèmes.');
    expect((await post(path, { ...order, targetId: 'invalid' })).statusCode).toBe(400);
    expect((await read(id))?.claiming_target_id).toBe(wreck);
    expect((await post(path, order)).statusCode).toBe(200);
    await free();
    const next = await begin(old.dueAt.getTime() + 1);
    expect((await post(path, order)).statusCode).toBe(409);
    await s.apply(old);
    expect((await read(wreck))?.owner_id).toBeNull();
    expect((await read(id))?.claiming_target_id).toBe(wreck);
    await run(next.claimsAt.getTime());
    await free();
    expect((await read(wreck))?.owner_id).toBe(pilot.id);
  } finally { await app.close(); }
});

it('frees the wreck the moment the rig leaves the hull, not at the claim deadline', async () => {
  const { s, owner, id, wreck, read, free, begin } = await fixture();
  // A carrier refits in orbit, where it can also reach a wreck.
  const world = await s.planet(owner);
  await pool.query(`UPDATE ships SET hull_category='combat',hull_size='l',status='hovering',hover_body_id=$2,
    installing_item='uninstall:claim_rig',install_started_at=$3 WHERE id=$1`, [id, world, new Date(s.now)]);
  const { claimsAt } = await begin();
  const removed = s.now + (claimsAt.getTime() - s.now) / 2;
  await enqueue(pool, 'item_uninstalled', new Date(removed), {
    shipId: id, itemKey: 'claim_rig', startedAtMs: s.now, bodyId: world, playerId: owner, carrierId: null, reserved: true,
  });
  await run(removed);
  expect(await read(id)).toMatchObject({ claim_rig: false, accessories: [] });
  await free();
  expect((await read(wreck))?.owner_id).toBeNull();
});

it('ends a claim as soon as a winch hauls the claimant off its position', async () => {
  const { s, owner, id, wreck, read, free, begin } = await fixture();
  await pool.query(`UPDATE ships SET accessories='["claim_rig","kedge_winch"]',conversions=$2 WHERE id=$1`, [id,
    { kedge_winch: { runPct: 100, direction: 'forward', startedAtMs: s.now, processEndsAtMs: s.now + 1,
      targetX: s.x, targetY: s.y + 40 } }]);
  const { claimsAt } = await begin();
  await enqueue(pool, 'conversion_edge', new Date(s.now + 2), { shipId: id, itemKey: 'kedge_winch' });
  await run(s.now + 2);
  expect((await read(id))?.y).toBeGreaterThan(s.y);
  await free();
  expect((await fleet(pool, owner, s.now + 2)).find(v => v.id === id))
    .toMatchObject({ claimingTargetId: null, claimsAt: null });
  await run(claimsAt.getTime());
  expect((await read(wreck))?.owner_id).toBeNull();
});

it('lets the captain withdraw an order signed before owners were recorded', async () => {
  const { id, owner, wreck, free, begin } = await fixture();
  const { claimsAt } = await begin();
  await pool.query(`UPDATE events SET payload=payload-'ownerId' WHERE kind='salvage_claimed'
    AND processed_at IS NULL AND payload->>'shipId'=$1`, [id]);
  await cancelClaim(pool, owner, id, { targetId: wreck, claimsAt: claimsAt.toISOString() });
  await free();
});

it('withdraws beside other orders, without waiting for every departure in the galaxy', async () => {
  const { owner, id, wreck, free, begin } = await fixture();
  const { claimsAt } = await begin();
  const other = await pool.connect();
  try {
    await other.query('BEGIN');
    await lockTimeline(other, 'order');
    const withdrawal = cancelClaim(pool, owner, id, { targetId: wreck, claimsAt: claimsAt.toISOString() });
    const settled = await Promise.race([
      withdrawal.then(() => 'withdrawn'),
      new Promise(resolve => setTimeout(resolve, 3_000, 'blocked')),
    ]);
    await other.query('COMMIT');
    await withdrawal;
    expect(settled).toBe('withdrawn');
  } finally {
    await other.query('ROLLBACK');
    other.release();
  }
  await free();
});
