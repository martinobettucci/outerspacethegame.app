/** @verifies docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8,10 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14.31 | docs/MANUAL_PLAN.md §10 */
import { bourseRules as rules, COMBAT, exchangeDeadline } from '@atg/shared';
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { placeOrder, type OrderInput } from '../../src/bourse/orders.js';
import { setPlace } from '../../src/bourse/places.js';
import { bourseDesk, comparePlaces } from '../../src/bourse/readings.js';
import { config } from '../../src/config.js';
import { tradeAllowance } from '../../src/services/combatRules.js';
import { BourseSite, exchangeLab } from './bourseFixtures.js';

let lab: Awaited<ReturnType<typeof exchangeLab>>;
let s: BourseSite;
beforeAll(async () => { lab = await exchangeLab(); });
afterAll(async () => { await lab?.close(); });
beforeEach(async () => { s = await new BourseSite(lab.pool, lab.server).setup(); });

/** Count real statements on checked-out clients, including transaction control.
 * Do not turn a slow CI machine into a failed latency assertion. */
async function measured<T>(run: () => Promise<T>) {
  const client = vi.spyOn(pg.Client.prototype, 'query');
  try {
    const value = await run();
    expect(client.mock.calls.length).toBeGreaterThan(0);
    return { value, count: client.mock.calls.length };
  } finally { client.mockRestore(); }
}

async function sites() {
  const { owner, visitor, place } = s;
  const { rows } = await lab.pool.query(
    `INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles,owner_id,
       population,pop_children,pop_seniors,pop_as_of)
     SELECT 'planet','Market '||i,$2::float8+i,$3,gen_random_uuid()::text,'m','temperate','B',12,$1,
       5000,350,120,now() FROM generate_series(1,199) g(i) RETURNING id`,
    [owner.id, s.x + 200, s.y],
  );
  const ids = rows.map((r) => String(r.id));
  await lab.pool.query(
    `INSERT INTO npcs(gender,face,owner_id,people,role,rarity,bound_host_type,bound_host_id)
     SELECT 'she',1,$1,'human','merchant','common','planet',id FROM unnest($2::uuid[]) w(id)`, [owner.id, ids],
  );
  await lab.pool.query('INSERT INTO bourse_places(body_id,is_open) SELECT unnest($1::uuid[]),true', [ids]);
  await lab.pool.query('INSERT INTO bourse_visits(player_id,body_id) SELECT $1,unnest($2::uuid[])', [visitor.id, ids]);
  return [place, ...ids];
}

/** Reproduce the balances after the deposits. Free stock excludes the locks. */
async function asks(places: string[], perPlace: number) {
  const at = Date.now();
  await lab.pool.query(
    `WITH added AS (
       INSERT INTO bourse_orders(id,body_id,player_id,base,quote,side,price,open_mt,
         depot_body_id,locked_mt,bond_mt,placed_at,hours,expires_at)
       SELECT gen_random_uuid(),id,$2,'ore','water','sell',1000000,100,id,100,0,$3,168,$4
       FROM unnest($1::uuid[]) w(id) CROSS JOIN generate_series(1,$5::integer)
       RETURNING id,expires_at
     ) INSERT INTO events(due_at,kind,payload)
       SELECT expires_at,'bourse_expiry',jsonb_build_object('orderId',id) FROM added`,
    [places, s.owner.id, new Date(at), new Date(exchangeDeadline(at, 168, config.TIME_SCALE)), perPlace],
  );
}

it('does not disclose a hostile visitor’s orders through public depth on neutral ground', async () => {
  const { place, owner, visitor, pilot } = s;
  await s.stop(pilot, place);
  await s.stop(pilot, pilot.home);
  await s.sign(visitor, s.sell(visitor, 1234));
  const before = await s.book(pilot);
  expect(before.asks).toEqual([{ price: 2_000_000, mT: 1234 }]);
  await lab.pool.query(
    'INSERT INTO hostilities(player_a,player_b) VALUES(LEAST($1::uuid,$2::uuid),GREATEST($1::uuid,$2::uuid))',
    [visitor.id, pilot.id],
  );
  expect((await s.book(pilot)).asks).toEqual(before.asks);
  expect((await s.book(owner)).asks).toEqual(before.asks);
  expect(JSON.stringify(await s.book(pilot))).not.toContain(visitor.id);
  const { receipt } = await s.sign(pilot, { ...s.buy(pilot), hours: 0 });
  expect(receipt.fills).toHaveLength(0);
  expect(await s.count('SELECT FROM bourse_trades WHERE body_id=$1', [place])).toBe(0);
});

it('does not advertise a fill that siege rules already forbid at signature', async () => {
  const { place, owner, visitor, pilot } = s;
  await s.sign(owner, s.sell(owner));
  await lab.pool.query(
    `INSERT INTO combat_engagements(body_id,initiator_id,defender_id,mode,started_at,next_at)
     VALUES($1,$2,$3,'raid',now(),now()+interval '1 minute')`, [place, pilot.id, owner.id],
  );
  expect((await s.sign(visitor, s.buy(visitor))).receipt.refusal).toBe('siege');
  expect(await s.get(visitor, '/compare?give=water&get=ore&mT=1000')).toEqual({ rows: [] });
});

it('bounds desk and quote queries at 200 sites and 50,000 orders without opening private gates', async () => {
  const { owner, visitor, pilot, place } = s;
  const ids = await sites();
  await asks(ids, 250);
  expect(await s.count('SELECT FROM bourse_orders WHERE body_id=ANY($1::uuid[])', [ids])).toBe(50_000);
  await s.stop(visitor, pilot.home);
  await lab.pool.query(
    `WITH gates AS (
       INSERT INTO stargates(a_body_id,b_body_id,owner_id,status,toll_resource,toll_amount,restricted)
       SELECT $1,id,$2,'active','carbon',0.4,true FROM unnest($3::uuid[]) w(id)
       RETURNING id,b_body_id
     ) INSERT INTO gate_permits(gate_id,guest_id) SELECT id,$4 FROM gates WHERE b_body_id=$5`,
    [pilot.home, pilot.id, ids, visitor.id, place],
  );
  const desk = await measured(() => bourseDesk(lab.pool, visitor.id));
  expect(desk.value.places.filter((p) => p.open)).toHaveLength(200);
  expect(desk.value.depots.map((d) => d.bodyId)).toEqual([visitor.home]);
  expect(desk.value.orders).toHaveLength(0);
  expect(desk.count).toBeLessThanOrEqual(12);
  const own = await measured(() => bourseDesk(lab.pool, owner.id));
  expect(own.value.depots).toHaveLength(200);
  expect(own.value.depots.find((d) => d.bodyId === place)?.stock.ore).toBe(45_000);
  expect(own.count).toBeLessThanOrEqual(12);
  const quote = (ship?: string) => comparePlaces(lab.pool, visitor.id, 'water', 'ore', 25_000, ship);
  const plain = await measured(() => quote());
  expect(plain.value.rows).toHaveLength(200);
  expect(plain.value.rows.every((r) =>
    r.averagePrice === 1_000_000 && r.executableMt === 25_000 && !r.trip)).toBe(true);
  expect(plain.count).toBeLessThanOrEqual(6);
  const carried = await measured(() => quote(visitor.ship));
  expect(carried.value.rows).toHaveLength(200);
  expect(carried.value.rows.filter((r) => r.trip?.tolls.carbon).map((r) => r.bodyId)).toEqual([place]);
  expect(carried.value.rows.find((r) => r.bodyId === place)?.trip?.tolls).toEqual({ carbon: 800 });
  expect(carried.count).toBeLessThanOrEqual(10);
  expect(await comparePlaces(lab.pool, pilot.id, 'water', 'ore', 25_000)).toEqual({ rows: [] });
}, 90_000);

it('releases 250 local locks and a separate remote bond once when suspending the place', async () => {
  const { owner, visitor, place } = s;
  await asks([place], 250);
  const { orderId } = await s.sign(visitor, s.sell(visitor));
  const before = await s.oreCensus();
  const event = await s.edge('bourse_expiry', { orderId }, false);
  const closed = await measured(() => setPlace(lab.pool, owner.id, place, false));
  await s.apply(event);
  await s.apply(event);
  expect(await s.count('SELECT FROM bourse_orders WHERE body_id=$1', [place])).toBe(0);
  expect(await s.tons(place)).toBeCloseTo(45, 8);
  expect(await s.tons(visitor.home)).toBeCloseTo(20, 8);
  expect(await s.oreCensus()).toBeCloseTo(before);
  await s.check();
  expect(closed.count).toBeLessThan(250);
}, 60_000);

it('nets 250 liens with one seal at sea and one unloaded reward without refunding the seal', async () => {
  const { visitor, owner, place } = s;
  await asks([place], 250);
  const order = await s.sign(visitor, { ...s.buy(visitor, 25_000, 1_000_000), hours: 0 });
  expect(order.receipt.fills).toHaveLength(250);
  const trips = (await s.desk(visitor)).trips.filter((t) => t.mine && t.resource === 'water');
  expect(trips).toHaveLength(250);
  const tripId = trips[0]!.id;
  await s.post(visitor, 'load', { tripId, shipId: visitor.ship, mT: 100 });
  await s.post(visitor, 'offer', {
    tripId: trips[1]!.id, reward: { depotBodyId: visitor.home, resource: 'carbon', mT: 503 },
  });
  const due = await s.edge('bourse_delivery', { tripId }, false);
  const resale = await s.sign(visitor, { ...s.sell(visitor, 5000, 6_000_000), depot: { kind: 'title' } });
  expect(resale.orderId).toBeTruthy();
  const before = await s.oreCensus();
  const priorWater = (await s.row(
    "SELECT amount_t,as_of,rate_t_per_day FROM planet_stock WHERE body_id=$1 AND resource='water'", [visitor.home],
  ))!;
  const input: OrderInput = {
    ...s.buy(owner, 5000, 6_000_000), hours: 0, depot: { kind: 'world', bodyId: owner.home },
  };
  const net = await measured(() => placeOrder(lab.pool, owner.id, input));
  expect(net.value.receipt.ok).toBe(true);
  const after = (await s.row(
    "SELECT amount_t,as_of FROM planet_stock WHERE body_id=$1 AND resource='water'", [visitor.home],
  ))!;
  const drift = (after.as_of.getTime() - priorWater.as_of.getTime()) * config.TIME_SCALE / 86_400_000;
  // 24.9 T on land and all 2.5 T in bonds, with one 0.1 T parcel still at sea.
  expect(Number(after.amount_t) - Number(priorWater.amount_t) - drift * Number(priorWater.rate_t_per_day))
    .toBeCloseTo(27.4, 6);
  expect(await s.tons(visitor.home, 'carbon')).toBeCloseTo(20, 8);
  expect((await s.desk(visitor)).trips).toMatchObject([{ id: tripId, status: 'aboard', mT: 100 }]);
  await s.apply(due);
  await s.stop(visitor, place);
  await s.post(visitor, 'deliver', { tripId });
  await s.apply(due);
  expect(await s.claims(visitor, place, 'water', 'bourse_parcel')).toBeCloseTo(0.1, 8);
  expect(await s.oreCensus()).toBeCloseTo(before);
  await s.check();
  expect(net.count).toBeLessThan(350);
}, 90_000);

it('bounds the write cost of 250 fills, preserving receipts, order of execution and event identities', async () => {
  const { visitor, owner, place } = s;
  await asks([place], 250);
  await lab.pool.query(
    `UPDATE bourse_orders SET price=2000000
     WHERE id=(SELECT id FROM bourse_orders WHERE body_id=$1 ORDER BY id LIMIT 1)`, [place],
  );
  const input: OrderInput = {
    ...s.buy(visitor, 25_000), hours: 0, depot: { kind: 'world', bodyId: visitor.home },
  };
  const signed = await measured(() => placeOrder(lab.pool, visitor.id, input));
  const { receipt } = signed.value;
  expect(receipt.ok).toBe(true);
  expect(receipt.fills).toHaveLength(250);
  expect(receipt.fills.at(-1)).toEqual({ price: 2_000_000, mT: 100 });
  expect((await s.book(visitor)).last?.price).toBe(2_000_000);
  const fees = 250 * rules.bourseHouseFeeMt(100, visitor.id, owner.id);
  expect(receipt.feeMt).toBe(fees);
  expect((await tradeAllowance(lab.pool, owner.id)).remainingT).toBeCloseTo(COMBAT.receiptLimitT - 25.1);
  expect((await tradeAllowance(lab.pool, visitor.id)).remainingT).toBeCloseTo(COMBAT.receiptLimitT - 25 + fees / 1000);
  expect(await s.count('SELECT FROM bourse_orders WHERE body_id=$1', [place])).toBe(0);
  expect(await s.count('SELECT FROM bourse_trades WHERE body_id=$1', [place])).toBe(250);
  const events = await s.row(
    `SELECT count(*)::text AS n,count(DISTINCT t.id)::text AS trips,sum(t.owed_mt)::text AS owed
     FROM bourse_trips t JOIN events e ON e.payload->>'tripId'=t.id::text AND e.due_at=t.due_at
     WHERE t.body_id=$1 AND e.kind='bourse_delivery'`, [place],
  );
  expect(events).toMatchObject({ n: '250', trips: '250', owed: '25100' });
  await s.check();
  // Only 24 T now remain. A fresh aggregate must still check the maker.
  await lab.pool.query('UPDATE combat_receipts SET tons=$2 WHERE player_id=$1', [owner.id, COMBAT.receiptLimitT - 24]);
  await asks([place], 250);
  expect((await placeOrder(lab.pool, visitor.id, input)).receipt.refusal).toBe('transfer_not_available');
  expect(await s.count('SELECT FROM bourse_orders WHERE body_id=$1', [place])).toBe(250);
  expect(await s.count('SELECT FROM bourse_trades WHERE body_id=$1', [place])).toBe(250);
  await s.check();
  expect(signed.count).toBeLessThan(160);
}, 60_000);
