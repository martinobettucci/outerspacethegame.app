/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @verifies docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8,10 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14.31 | docs/MANUAL_PLAN.md §10 */
import { randomUUID } from 'node:crypto';
import { setTimeout as pause } from 'node:timers/promises';
import type pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { config } from '../../src/config.js';
import { collectExchangeClaim, exchangeTransaction, moveStock, readStock } from '../../src/services/exchangeBase.js';
import { undockShip } from '../../src/services/ships.js';
import { processDueEvents } from '../../src/sim/events.js';
import { survivalOut } from '../../src/sim/handlers.js';
import { BourseSite, exchangeLab, type Trader } from './bourseFixtures.js';

let lab: Awaited<ReturnType<typeof exchangeLab>>;
let s: BourseSite;
beforeAll(async () => { lab = await exchangeLab(); });
afterAll(async () => { await lab?.close(); });
beforeEach(async () => { s = await new BourseSite(lab.pool, lab.server).setup(); });

async function nova(x: number) {
  const star = await s.row(
    `INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_stock,star_fuel_initial,star_fuel_as_of,r_nova)
     VALUES('star','Spent',$1,$2,$3,'m',0,100,now(),3) RETURNING id`, [x, s.y, randomUUID()],
  );
  const event = { id: '0', kind: 'star_supernova' as const, dueAt: new Date(Date.now()), payload: { bodyId: star!.id } };
  await s.apply(event);
  await s.apply(event);
  await s.check();
}

async function offer() {
  const { visitor, pilot, place } = s;
  await s.cross();
  const tripId = (await s.shipment(visitor)).id;
  await s.stop(pilot, place);
  await s.stop(pilot, visitor.home);
  await s.post(visitor, 'offer', {
    tripId, reward: { depotBodyId: visitor.home, resource: 'carbon', mT: 503 },
  });
  return { tripId, shipId: pilot.ship };
}

async function exhaustHull(who: Trader, destination: string) {
  await s.stop(who, destination, true);
  const stamp = Date.now();
  await lab.pool.query(
    `UPDATE ships SET survival='{"water":1,"food_2":0}',survival_as_of=$2,survival_watch='{"human":1000,"forged":0,"vess":0}' WHERE id=$1`,
    [who.ship, new Date(stamp)],
  );
  return new Date(stamp + 1);
}

/** Observe actual lock dependencies instead of comparing response times. */
async function blocked(holder: pg.PoolClient, finished: () => boolean) {
  const limit = performance.now() + 3000;
  while (!finished() && performance.now() < limit) {
    const { rows } = await holder.query(
      'SELECT EXISTS (SELECT FROM pg_locks WHERE NOT granted AND pg_backend_pid()=ANY(pg_blocking_pids(pid))) AS waiting',
    );
    if (rows[0]!.waiting) return true;
    await pause(5);
  }
  return false;
}

async function whileLocked(
  prepare: (holder: pg.PoolClient) => Promise<void>, who: Trader, path: string, payload: object, commit = false,
  inspectWorld?: string,
) {
  const holder = await lab.pool.connect();
  let finished = false, waiting = false, open = false;
  try {
    await holder.query('BEGIN');
    open = true;
    await prepare(holder);
    const request = lab.server.inject({
      method: 'POST', url: '/bourse/' + path, headers: { cookie: who.cookie }, payload,
    }).then((response) => { finished = true; return response; });
    waiting = await blocked(holder, () => finished);
    const available = inspectWorld && waiting ? (await holder.query(
      'SELECT id FROM bodies WHERE id=$1 FOR UPDATE SKIP LOCKED', [inspectWorld],
    )).rowCount : null;
    await holder.query(commit ? 'COMMIT' : 'ROLLBACK');
    open = false;
    const response = await request;
    return { waiting, response, available };
  } finally {
    try { if (open) await holder.query('ROLLBACK'); } finally { holder.release(); }
  }
}

async function underHullLock(ship: string, who: Trader, path: string, payload: object) {
  const { waiting, response } = await whileLocked(async (holder) => {
    await holder.query('SELECT id FROM ships WHERE id=$1 FOR UPDATE', [ship]);
  }, who, path, payload);
  expect(waiting, 'the request waited on a hull lock while holding exchange worlds').toBe(false);
  return response;
}

it('releases the earlier depot before waiting on a place held by a transfer or departure', async () => {
  const { owner, visitor } = s;
  const [seller, host] = owner.home < visitor.home ? [owner, visitor] : [visitor, owner];
  if (host === visitor) {
    await s.npc(host.id, host.home, 'planet', 'merchant');
    await s.post(host, 'place', { bodyId: host.home, open: true });
    await s.stop(seller, host.home);
    await s.stop(seller, seller.home);
  }
  s.place = host.home;
  const { waiting, available, response } = await whileLocked(async (holder) => {
    await holder.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [host.home]);
  }, seller, 'order', s.sell(seller), false, seller.home);
  expect(waiting).toBe(true);
  expect(available, 'the transfer must still be able to refund the earlier depot').toBe(1);
  expect(response.statusCode).toBe(200);
  expect(response.json().receipt).toMatchObject({ ok: true, restingMt: 1000 });
  expect(await s.tons(seller.home)).toBeCloseTo(18.9, 8);
  await s.check();
});

it('rechecks hostility committed after matching but before locking the transfer parties', async () => {
  const { visitor, owner, place } = s;
  const maker = await s.sign(owner, s.sell(owner));
  const before = await s.tons(visitor.home, 'water');
  const { waiting, response } = await whileLocked(async (holder) => {
    const parties = [owner.id, visitor.id];
    await holder.query('SELECT id FROM players WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE', [parties]);
    await holder.query(
      'INSERT INTO hostilities(player_a,player_b) VALUES(LEAST($1::uuid,$2::uuid),GREATEST($1::uuid,$2::uuid))',
      parties,
    );
  }, visitor, 'order', { ...s.buy(visitor), hours: 0 }, true);
  expect(waiting, 'the transaction must actually overlap the declaration').toBe(true);
  expect(response.statusCode).toBe(200);
  expect(response.json().receipt).toMatchObject({ ok: false, refusal: 'transfer_not_available' });
  expect(await s.count('SELECT FROM bourse_trades WHERE body_id=$1', [place])).toBe(0);
  expect(await s.count('SELECT FROM bourse_orders WHERE id=$1', [maker.orderId])).toBe(1);
  expect(await s.tons(visitor.home, 'water')).toBe(before);
  expect(await s.count('SELECT FROM combat_receipts WHERE player_id=ANY($1::uuid[])', [[visitor.id, owner.id]])).toBe(0);
  await s.check();
});

it('expires a local order without taking a lock on an unrelated remote deposit', async () => {
  const { owner, visitor, place } = s;
  const { orderId } = await s.sign(owner, s.sell(owner));
  const unrelated = await s.sign(visitor, s.sell(visitor));
  const expiry = await s.edge('bourse_expiry', { orderId }, false);
  const holder = await lab.pool.connect();
  let finished = false, waiting = false;
  let close: Promise<void> | undefined;
  try {
    await holder.query('BEGIN');
    await holder.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [visitor.home]);
    close = s.apply(expiry).finally(() => { finished = true; });
    waiting = await blocked(holder, () => finished);
  } finally {
    try { await holder.query('ROLLBACK'); } finally { holder.release(); }
  }
  await close;
  expect(waiting).toBe(false);
  await s.apply(expiry);
  expect(await s.tons(place)).toBeCloseTo(20, 8);
  expect(await s.count('SELECT FROM bourse_orders WHERE id=$1', [unrelated.orderId])).toBe(1);
  await s.check();
});

it('lets a personal ship leave without waiting for foreign stores if another Merchant remains', async () => {
  const { owner, visitor, place } = s;
  await lab.pool.query("UPDATE players SET politics='mercantile' WHERE id=$1", [owner.id]);
  const governor = await s.ship(owner.id, 'Consul', { category: 'personal', dock: place });
  await s.sign(visitor, s.sell(visitor));
  const holder = await lab.pool.connect();
  let finished = false;
  const go = () => undockShip(lab.pool, owner.id, governor).finally(() => { finished = true; });
  let flight: ReturnType<typeof go> | undefined;
  let waiting = false;
  try {
    await holder.query('BEGIN');
    await holder.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [visitor.home]);
    flight = go();
    waiting = await blocked(holder, () => finished);
  } finally {
    try { await holder.query('ROLLBACK'); } finally { holder.release(); }
  }
  expect((await flight)?.bodyId).toBe(place);
  expect(waiting).toBe(false);
  expect((await s.book(visitor)).asks).toHaveLength(1);
});

it('releases the dying hull before waiting on a rebase and accounts for the retried event batch once', async () => {
  const { visitor, pilot } = s;
  await s.cross();
  const tripId = (await s.shipment(visitor)).id;
  await s.post(visitor, 'load', { tripId, shipId: visitor.ship, mT: 1000 });
  await s.stop(visitor, visitor.home, true);
  // Isolate this pair from any other events scheduled by the fixtures.
  const at = Date.UTC(2001, 0, 1);
  await lab.pool.query(
    `UPDATE ships SET survival='{"water":1,"food_2":0}',survival_as_of=$2,survival_watch='{"human":1000,"forged":0,"vess":0}' WHERE id=$1`,
    [visitor.ship, new Date(at - 10)],
  );
  await lab.pool.query(
    `INSERT INTO events(due_at,kind,payload) VALUES ($1,'bourse_expiry','{}'),
       ($2,'survival_out',jsonb_build_object('shipId',$3::uuid))`, [new Date(at - 1), new Date(at), visitor.ship],
  );
  const holder = await lab.pool.connect();
  let finished = false;
  const reports: number[] = [];
  const run = () => processDueEvents(lab.pool, {
    // A real transactional marker before the loss must survive exactly once.
    bourse_expiry: async (c) => {
      await c.query("UPDATE planet_stock SET amount_t=amount_t+1 WHERE body_id=$1 AND resource='carbon'", [pilot.home]);
    },
    survival_out: survivalOut,
  }, { nowMs: at, afterCommit: (n) => reports.push(n) }).finally(() => { finished = true; });
  let drain: ReturnType<typeof run> | undefined;
  let free = false, waiting = false;
  try {
    await holder.query('BEGIN');
    await holder.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [visitor.home]);
    drain = run();
    waiting = await blocked(holder, () => finished);
    free = (await holder.query('SELECT id FROM ships WHERE id=$1 FOR UPDATE SKIP LOCKED', [visitor.ship])).rowCount === 1;
  } finally {
    try { await holder.query('ROLLBACK'); } finally { holder.release(); }
  }
  expect(await drain).toEqual({ processed: 2, failed: 0 });
  expect(reports).toEqual([2]);
  expect(waiting).toBe(true);
  expect(free).toBe(true);
  expect(await s.tons(pilot.home, 'carbon')).toBe(21);
  expect(await s.count("SELECT FROM ships WHERE id=$1 AND status='derelict'", [visitor.ship])).toBe(1);
  expect(await s.count('SELECT FROM bourse_parcels WHERE trip_id=$1', [tripId])).toBe(0);
  await s.check();
}, 15_000);

describe('Fate of sealed freight across custody boundaries', () => {
  it.each(['delivery', 'evacuation', 'wreck'])('settles only this late parcel’s unpaid titles on %s', async (outcome) => {
    const { owner, visitor, pilot, place } = s;
    await s.cross();
    const tripId = (await s.shipment(visitor)).id;
    await s.post(visitor, 'load', { tripId, shipId: visitor.ship, mT: 1000 });
    await s.stop(pilot, place);
    await s.stop(pilot, pilot.home);
    // The original holder retains 600 mT. Of the 400 mT resold, 399 go to
    // the pilot and 1 returns to the original holder as the house fee.
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 100);
    try {
      const resale = await s.sign(owner, { ...s.sell(owner, 400), depot: { kind: 'title' } });
      expect(resale.orderId).toBeTruthy();
      expect((await s.sign(pilot, { ...s.buy(pilot, 400), hours: 0 })).receipt.feeMt).toBe(1);
    } finally { clock.mockRestore(); }
    // Exhaust the depot after signature. Only the original bond is left.
    await s.stock(visitor.home, 'ore', 0);
    const before = await s.oreCensus();
    const due = await s.edge('bourse_delivery', { tripId }, false);
    await s.apply(due);
    await s.apply(due);
    await s.check();
    expect(await s.claims(owner, visitor.home, 'ore', 'bourse_default')).toBeCloseTo(0.1, 8);
    expect(await s.oreCensus()).toBeCloseTo(before, 8);
    const later = vi.spyOn(Date, 'now').mockReturnValue(due.dueAt.getTime() + 1000);
    try {
      if (outcome === 'delivery') {
        await s.stop(visitor, place);
        await s.post(visitor, 'deliver', { tripId });
      } else if (outcome === 'evacuation') {
        await nova(s.x + 1);
      } else {
        const dueAt = await exhaustHull(visitor, place);
        await s.apply({ id: '0', kind: 'survival_out', dueAt, payload: { shipId: visitor.ship } });
      }
    } finally { later.mockRestore(); }
    await s.apply(due);
    await s.post(visitor, 'deliver', { tripId }, 404);
    const reason = outcome === 'evacuation' ? 'bourse_recovery' : 'bourse_parcel';
    const survived = outcome !== 'wreck';
    expect(await s.claims(owner, place, 'ore', reason)).toBeCloseTo(survived ? 0.501 : 0, 8);
    expect(await s.claims(pilot, place, 'ore', reason)).toBeCloseTo(survived ? 0.399 : 0, 8);
    expect(await s.claims(visitor, place, 'ore', reason)).toBeCloseTo(survived ? 0.1 : 0, 8);
    expect(await s.count('SELECT FROM bourse_trips WHERE id=$1', [tripId])).toBe(0);
    if (outcome !== 'evacuation') expect(await s.oreCensus()).toBeCloseTo(before - (survived ? 0 : 1), 8);
    await s.check();
  });

  it('burns both cross-docked parcels before either of two lost places can turn them into claims', async () => {
    const { owner, visitor, pilot, place } = s;
    const second = await s.planet(pilot.id, { dx: 2 });
    await s.stock(second, 'water', 500);
    await s.stock(second, 'food_1', 500);
    await s.npc(pilot.id, second, 'planet', 'merchant');
    await s.post(pilot, 'place', { bodyId: second, open: true });
    const other = { ...visitor, ship: await s.ship(visitor.id, 'Other', {
      category: 'cargo', size: 's', crew: 1, dock: visitor.home, dx: 40,
    }) };
    await s.stop(visitor, second);
    await s.stop(visitor, visitor.home);
    await s.cross();
    const firstTrip = (await s.shipment(visitor)).id;
    await s.post(visitor, 'load', { tripId: firstTrip, shipId: visitor.ship, mT: 1000 });
    await s.stop(visitor, second);
    s.place = second;
    await s.cross(visitor, { ...pilot, home: second });
    const secondTrip = (await s.shipment(visitor)).id;
    await s.post(visitor, 'load', { tripId: secondTrip, shipId: other.ship, mT: 1000 });
    await s.stop(other, place);
    // Each lost hull consumes its 100 mT bond and 900 mT of replacement.
    await nova(s.x + 1);
    expect(await s.tons(visitor.home)).toBeCloseTo(16, 8);
    expect(await s.claims(owner, place, 'ore', 'bourse_default')).toBeCloseTo(1, 8);
    expect(await s.claims(pilot, second, 'ore', 'bourse_default')).toBeCloseTo(1, 8);
    expect(await s.count('SELECT FROM bourse_trips WHERE id=ANY($1::uuid[])', [[firstTrip, secondTrip]])).toBe(0);
  });

  it('returns a burned convoy reward through neutral custody when its depot also dies', async () => {
    const { visitor, pilot } = s;
    const route = await offer();
    await s.post(pilot, 'accept', route);
    await s.post(pilot, 'load', { ...route, mT: 1000 });
    await nova(s.x + 41);
    expect(await s.claims(visitor, visitor.home, 'carbon', 'bourse_refund')).toBeCloseTo(0.503, 8);
    const claim = await s.row(
      "SELECT id FROM exchange_claims WHERE body_id=$1 AND player_id=$2 AND reason='bourse_refund' AND resource='carbon'",
      [visitor.home, visitor.id],
    );
    const home = await s.planet(visitor.id, { dx: 160 });
    await collectExchangeClaim(lab.pool, visitor.id, { claimId: claim!.id, targetBodyId: home });
    expect(await s.tons(home, 'carbon')).toBeCloseTo(0.503, 8);
    expect(await s.claims(pilot, s.place, 'carbon', 'bourse_freight')).toBe(0);
  });

  it('refuses to pay or release a parcel after crew death while survival_out is still pending', async () => {
    const { pilot, visitor, place } = s;
    const route = await offer();
    await s.post(pilot, 'accept', route);
    await s.post(pilot, 'load', { ...route, mT: 1000 });
    const dueAt = await exhaustHull(pilot, place);
    const clock = vi.spyOn(Date, 'now').mockReturnValue(dueAt.getTime());
    try {
      await s.post(pilot, 'deliver', { tripId: route.tripId }, 409);
      await s.post(visitor, 'deliver', { tripId: route.tripId }, 409);
    } finally { clock.mockRestore(); }
    const loss = { id: '0', kind: 'survival_out' as const, dueAt, payload: { shipId: pilot.ship } };
    await s.apply(loss);
    await s.apply(loss);
    await s.check();
    expect((await s.book(visitor)).vault.ore ?? 0).toBe(0);
    expect(await s.claims(pilot, place, 'carbon', 'bourse_freight')).toBe(0);
    expect(await s.tons(visitor.home, 'carbon')).toBeCloseTo(20, 8);
    expect(await s.shipment(visitor)).toMatchObject({ mT: 1000, status: 'ready', reward: null });
  });

  it('does not let a dead crew reserve a public route even before wreck processing', async () => {
    const route = await offer();
    const dueAt = await exhaustHull(s.pilot, s.visitor.home);
    const clock = vi.spyOn(Date, 'now').mockReturnValue(dueAt.getTime());
    try {
      await s.post(s.pilot, 'accept', route, 409);
    } finally { clock.mockRestore(); }
    expect((await s.shipment(s.visitor)).status).toBe('offered');
  });

  it('does not wait on a third party vessel named in a direct carrier command', async () => {
    const route = await offer();
    const { owner, pilot } = s;
    const response = await underHullLock(owner.ship, pilot, 'accept', { ...route, shipId: owner.ship });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual(await s.post(pilot, 'accept', { ...route, shipId: randomUUID() }, 404));
    expect((await s.shipment(s.visitor)).status).toBe('offered');
  });

  it('backs out of a delivery while a loss handler owns the hull, then permits a fresh attempt', async () => {
    const { visitor, place } = s;
    await s.cross();
    const tripId = (await s.shipment(visitor)).id;
    await s.post(visitor, 'load', { tripId, shipId: visitor.ship, mT: 1000 });
    await s.stop(visitor, place);
    const response = await underHullLock(visitor.ship, visitor, 'deliver', { tripId });
    expect(response.statusCode).toBe(409);
    expect((await s.book(visitor)).vault.ore ?? 0).toBe(0);
    await s.post(visitor, 'deliver', { tripId });
    expect((await s.book(visitor)).vault.ore).toBe(1000);
  });
});

describe('An older exchange event cannot rewind a newer stock rebase', () => {
  it('cancels a resale posted between crew death and processing the casualty', async () => {
    const { owner, visitor, place } = s;
    await s.cross();
    const tripId = (await s.shipment(visitor)).id;
    await s.post(visitor, 'load', { tripId, shipId: visitor.ship, mT: 1000 });
    await s.stock(visitor.home, 'ore', 0);
    const dueAt = await exhaustHull(visitor, place);
    const clock = vi.spyOn(Date, 'now').mockReturnValue(dueAt.getTime() + 100);
    try {
      const { orderId } = await s.sign(owner, { ...s.sell(owner, 500), depot: { kind: 'title' } });
      expect(orderId).toBeTruthy();
      const loss = { id: '0', kind: 'survival_out' as const, dueAt, payload: { shipId: visitor.ship } };
      await s.apply(loss);
      await s.apply(loss);
      expect(await s.count('SELECT FROM bourse_orders WHERE id=$1', [orderId])).toBe(0);
      expect((await s.desk(owner)).positions.find((p) => p.resource === 'ore')?.mT).toBe(100);
      await s.check();
    } finally { clock.mockRestore(); }
  });

  it.each([1, 3600])('preserves all stock clocks on expiry and late replacement at scale %i', async (scale) => {
    const original = config.TIME_SCALE;
    try {
      config.TIME_SCALE = scale;
      const { visitor } = s;
      const body = visitor.home;
      await s.cross();
      const tripId = (await s.shipment(visitor)).id;
      await s.post(visitor, 'load', { tripId, shipId: visitor.ship, mT: 1000 });
      const { orderId } = await s.sign(visitor, s.sell(visitor, 500));
      const expiry = await s.edge('bourse_expiry', { orderId }, false);
      const due = await s.edge('bourse_delivery', { tripId }, false);
      for (const [event, expected] of [[expiry, 18.9], [due, 17.9]] as const) {
        const later = event.dueAt.getTime() + 3600000 / scale;
        await exchangeTransaction(lab.pool, (c) => moveStock(c, body, { carbon: 1 }, later));
        const water = (await readStock(lab.pool, body, later)).water!;
        await s.apply(event);
        await s.apply(event);
        await s.check();
        const { rows } = await lab.pool.query('SELECT resource,as_of FROM planet_stock WHERE body_id=$1', [body]);
        expect(rows.every((r) => r.as_of.getTime() >= later)).toBe(true);
        const stock = await readStock(lab.pool, body, later);
        expect(stock.ore).toBeCloseTo(expected, 8);
        expect(stock.water).toBeCloseTo(water, 8);
      }
    } finally { config.TIME_SCALE = original; }
  });
});
