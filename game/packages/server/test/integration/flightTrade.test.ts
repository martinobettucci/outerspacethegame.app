/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @verifies docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @verifies docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2, 11.7 | docs/DAT.md §14.106 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import {
  ALL_RESOURCE_IDS, type ApprovedPoint, type Passage, type ResourceId, gateExitPoint,
} from '@atg/shared';
import { setFuelLimits } from '../../src/services/fuelLimits.js';
import { setMarketSlot } from '../../src/services/market.js';
import { moveShip } from '../../src/services/ships.js';
import { Lane, scale } from './flightLab.js';
/** A gate drops a ship up to 15 pc from the far world, by a draw on the ship
 * and the instant, new at each run. The worlds of the lab stand on one line
 * 8 pc long: an approach could pass over another one, stop there for a day
 * (FLIGHT §29) and keep the circuit away until the home world has starved.
 * Every crossing of this file comes out 3 pc beside the line.
 * @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 */
vi.mock('@atg/shared', async (original) => {
  const shared = await original<typeof import('@atg/shared')>();
  return { ...shared, stargateExitOffset: () => ({ dx: 0, dy: 3 }),
    // This mock replaces the one of test/setup/humanStarters.ts.
    starterResidents: (...input: Parameters<typeof shared.starterResidents>) => shared.residentsOf(input[0], null) };
});
const lab = new Lane();
beforeAll(() => lab.start());
afterAll(async () => {
  await lab.db.query('DELETE FROM census_snapshots WHERE id=ANY($1::bigint[])', [snapshots]);
  await lab.db.end();
});

async function market(port: ApprovedPoint, buy = 0.5, sell = 2, player = lab.owner) {
  const { id } = await lab.row(
    `INSERT INTO buildings(body_id,key,level,tile_index,status,workforce)
    VALUES($1,'market',3,1,'active',0) RETURNING id`,
    port.id,
  );
  const terms = { dailyLimitT: 0, absoluteLimitT: 0, whitelist: [] };
  const then = { nowMs: lab.now - 600_000 };
  await setMarketSlot(
    lab.db,
    player,
    port.id,
    id,
    0,
    { ...terms, give: 'ore', get: 'fuel_cells', rate: sell },
    then,
  );
  await setMarketSlot(
    lab.db,
    player,
    port.id,
    id,
    1,
    { ...terms, give: 'fuel_cells', get: 'carbon', rate: buy },
    then,
  );
  await lab.stock(port, 'fuel_cells', 10);
  return async (rate: number) =>
    setMarketSlot(
      lab.db,
      player,
      port.id,
      id,
      1,
      { ...terms, give: 'fuel_cells', get: 'carbon', rate },
      { nowMs: lab.now },
    );
}

async function link(y: number, toll = 0.25) {
  const entry = await lab.body(1002, y, lab.foreign),
    exit = await lab.body(1005, y, lab.foreign);
  const { id } = await lab.row(
    `INSERT INTO stargates(a_body_id,b_body_id,owner_id,status,toll_resource,toll_amount)
    VALUES($1,$2,$3,'active','ore',$4) RETURNING id`,
    entry.id,
    exit.id,
    lab.foreign,
    toll,
  );
  const signature: NonNullable<Passage['gate']> = {
    id,
    resource: 'ore',
    tollCap: 0.25,
    via: { entry, exit },
  };
  return { signature, entry, exit, id };
}
const snapshots: string[] = [];
/** A last census with a thousand tonnes of everything, except what the test says. */
async function censusOf(rare: Partial<Record<ResourceId, number>>) {
  const totals = Object.fromEntries(ALL_RESOURCE_IDS.map((r) => [r, { totalT: rare[r] ?? 1000 }]));
  const { id } = await lab.row(
    "INSERT INTO census_snapshots(taken_at,totals) VALUES(now()+interval '1 day',$1) RETURNING id", JSON.stringify(totals));
  snapshots.push(id);
}
/** Rate that a host asks for one tonne, in every type of fuel. */
async function fuelRate(port: ApprovedPoint, resource: string, rate: number) {
  await lab.db.query(
    `INSERT INTO world_fuel_rates(body_id,resource,fuel,rate) SELECT $1,$2,f,$3
       FROM unnest(ARRAY['fuel_cold','fuel_hot','fuel_gas']) f
     ON CONFLICT(body_id,resource,fuel) DO UPDATE SET rate=EXCLUDED.rate`,
    [port.id, resource, rate],
  );
}
it('never sells twice after an expensive purchase, even with enough unrelated fuel cells on board', async () => {
  const { home, away, commerce } = await lab.pair();
  const id = await lab.vessel(home, 'cargo', 60, { fuel_cells: 1 });
  const price = await market(away, 0.2);
  await censusOf({});
  await lab.order(id, { ...commerce, back: { ...commerce.back, maximum: 6 } });
  const held = await lab.cycle(id);
  expect(held.phase).toBe('buy');
  expect(held.blockedDetail?.key).toBe('notices.fuelAboveLimit');
  expect(held.progress.cells).toBeCloseTo(2);
  expect((await lab.hull(id)).cargo).toEqual({ fuel_cells: 3 });
  const count = async () =>
    Number((await lab.row('SELECT count(*) FROM trades WHERE body_id=$1', away.id)).count);
  expect(await count()).toBe(1);
  await lab.action(held, 'resume');
  const heldAgain = await lab.step(id);
  expect(heldAgain.phase).toBe('buy');
  expect(heldAgain.progress.current).toEqual(held.progress.current);
  expect(held.progress.current?.at(-1)?.action).toContain('Sold 1 T ore');
  expect(await count()).toBe(1);
  await price(0.5);
  await lab.action(heldAgain, 'resume');
  const done = await lab.cycle(id);
  expect(done.blocked).toBeNull();
  expect(done.completed).toBe(1);
  expect(await count()).toBe(2);
  const receipts = done.progress.previous?.map((item) => item.action);
  expect(receipts?.filter((x) => x.startsWith('Sold '))).toEqual([
    'Sold 1 T ore · received 2 T fuel_cells',
  ]);
  expect(receipts).toContain('Spent 1 T fuel_cells · received 0.5 T carbon');
  expect(receipts).toContain('Returned 1 T of unspent cells');
  expect(done.progress.current).toBeUndefined();
  expect(await lab.quantity(home, 'carbon')).toBeCloseTo(0.5);
  expect(await lab.quantity(home, 'fuel_cells')).toBeCloseTo(1);
  expect((await lab.hull(id)).cargo).toEqual({ fuel_cells: 1 });
  await lab.stop(id);
});

it('refuses a below-floor sale and does not leak a remote foreign market through a price condition', async () => {
  const { home, away, commerce } = await lab.pair();
  const id = await lab.vessel(home);
  await lab.row('UPDATE bodies SET owner_id=$2 WHERE id=$1', away.id, lab.foreign);
  await lab.row(
    'UPDATE buildings SET config=config || \'{"landing":"everyone"}\'::jsonb WHERE body_id=$1 AND key=\'spaceport\'',
    away.id,
  );
  await market(away, 1, 0.25, lab.foreign);
  await lab.order(id, {
    ...commerce,
    checks: [{ kind: 'price', resource: 'ore', side: 'sell', limit: 0.1 }],
  });
  expect((await lab.step(id)).blocked).toMatch(/No current reading/);
  await lab.stop(id);
  await lab.order(id, commerce);
  const stopped = await lab.cycle(id);
  expect(stopped.phase).toBe('sell');
  expect(stopped.blocked).toMatch(/floor/);
  expect((await lab.hull(id)).cargo).toEqual({ ore: 1 });
  await lab.stop(id);
});

it('pays two third-party passages in separate ore, approaches each dispersed exit and returns only net receipts', async () => {
  const { home, away, commerce, y } = await lab.pair();
  const gate = await link(y);
  await market(away);
  const id = await lab.vessel(home, 'cargo', 60, { ore: 0.5 });
  await lab.order(id, { ...commerce, gate: gate.signature, checks: [{ kind: 'toll', ceiling: 0.25 }] });
  const done = await lab.cycle(id);
  expect(done.blocked).toBeNull();
  expect(done.completed).toBe(1);
  expect(await lab.quantity(gate.entry, 'ore')).toBeCloseTo(0.25);
  expect(await lab.quantity(gate.exit, 'ore')).toBeCloseTo(0.25);
  expect(await lab.quantity(home, 'carbon')).toBeCloseTo(0.5);
  expect((await lab.hull(id)).cargo).toEqual({});
  await lab.stop(id);
});

it('does not consume the protected sale lot to pay a gate and rechecks the cap under lock', async () => {
  const { home, commerce, y } = await lab.pair();
  const gate = await link(y);
  // At this rate no unattended payment accepts fuel for the toll.
  await fuelRate(gate.entry, 'ore', 1000);
  const id = await lab.vessel(home);
  await lab.order(id, { ...commerce, gate: gate.signature });
  const stopped = await lab.cycle(id);
  expect(stopped).toMatchObject({ phase: 'gate', completed: 0 });
  expect(stopped.blockedDetail?.key).toBe('notices.fuelPriceKept');
  expect(stopped.blocked).toMatch(/Load the asked good/);
  expect((await lab.hull(id)).cargo).toEqual({ ore: 1 });
  expect(await lab.quantity(gate.entry, 'ore')).toBe(0);
  await lab.row('UPDATE stargates SET toll_amount=.3 WHERE id=$1', gate.id);
  await lab.action(stopped, 'resume');
  expect((await lab.step(id)).blocked).toMatch(/terms changed/);
  await lab.stop(id);
});

it('authorises only an actual short gate approach or mobile approach, with an ordinary paid receipt', async () => {
  const { home, y } = await lab.pair(),
    { exit } = await link(y);
  const id = await lab.vessel(home, 'cargo', 60, {}, 'idle');
  // Under the half parsec that any other flight needs.
  const pos = gateExitPoint(exit, { dx: 0.4, dy: 0 });
  await lab.row('UPDATE ships SET x=$2,y=$3 WHERE id=$1', id, pos.x, pos.y);
  await expect(
    moveShip(lab.db, lab.owner, id, { x: exit.x, y: exit.y }, { nowMs: lab.now, timeScale: scale }),
  ).rejects.toThrow();
  const paid = await moveShip(
    lab.db,
    lab.owner,
    id,
    { bodyId: exit.id, from: pos, to: exit },
    { nowMs: lab.now, timeScale: scale },
  );
  expect(paid.fuelBurned).toBeGreaterThan(0);
  expect(paid.distancePc).toBeLessThan(0.5);
  await lab.run(paid.arrivesAt.getTime());
  expect(await lab.hull(id)).toMatchObject({ status: 'hovering', hover_body_id: exit.id });
});

it('rejects closed gates before taking cargo and revocation also blocks the paid approach', async () => {
  const { home, commerce, y } = await lab.pair();
  const gate = await link(y);
  const id = await lab.vessel(home, 'cargo', 60, { ore: 0.5 });
  const plan = { ...commerce, gate: gate.signature };
  await lab.row('UPDATE stargates SET restricted=true WHERE id=$1', gate.id);
  await expect(lab.order(id, plan)).rejects.toThrow(/permit/);
  expect(await lab.quantity(home, 'ore')).toBe(9);
  await lab.row('INSERT INTO gate_permits(gate_id,guest_id) VALUES($1,$2)', gate.id, lab.owner);
  await lab.order(id, plan);
  const first = await lab.step(id);
  expect(first).toMatchObject({ blocked: null, phase: 'arrive' });
  await lab.row('DELETE FROM gate_permits WHERE gate_id=$1', gate.id);
  const held = await lab.step(id);
  expect(held.blocked).toMatch(/permit/);
  expect(held.phase).toBe('gate');
  expect((await lab.hull(id)).cargo.ore).toBe(1.5);
  expect(await lab.quantity(gate.entry, 'ore')).toBe(0);
  await lab.stop(id);
});

it('honours a fractional fare decrease when the return balance differs by one binary digit', async () => {
  const { home, away, commerce, y } = await lab.pair();
  const gate = await link(y, 0.2);
  await market(away, 1, 1);
  await lab.row("UPDATE stargates SET toll_resource='water' WHERE id=$1", gate.id);
  const id = await lab.vessel(home, 'cargo', 60, { water: 0.3 });
  await lab.order(id, { ...commerce, gate: { ...gate.signature, resource: 'water' } });
  await lab.step(id);
  const trip = await lab.step(id);
  expect(trip.blocked).toBeNull();
  expect(await lab.quantity(gate.entry, 'water')).toBeCloseTo(0.2, 12);
  await lab.row('UPDATE stargates SET toll_amount=.1 WHERE id=$1', gate.id);
  // Inspect the landing tax on the second host at the instant of passage.
  // Its inhabitants subsequently consume this water during the return flight.
  const approach = await lab.step(id);
  expect(approach.phase).toBe('arrive');
  expect(approach.progress.course?.body).toBe(away.id);
  const sold = await lab.step(id);
  expect(sold.progress.bought).toBeCloseTo(0.5);
  const returned = await lab.step(id);
  expect(returned.blocked).toBeNull();
  expect(await lab.quantity(gate.exit, 'water')).toBeCloseTo(0.1, 12);
  const done = await lab.cycle(id);
  expect(done.blocked).toBeNull();
  expect(done.completed).toBe(1);
  expect((await lab.hull(id)).cargo).toEqual({});
  await lab.stop(id);
});

/** @verifies docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2, 11.4, 11.6, 11.7 */
it('pays its tolls from the tank when the ore for them is missing, and leaves the consignment alone', async () => {
  const { home, away, commerce, y } = await lab.pair();
  const gate = await link(y);
  await censusOf({});
  for (const port of [gate.entry, gate.exit]) await fuelRate(port, 'ore', 0.4);
  await market(away);
  const id = await lab.vessel(home, 'cargo', 60);
  await lab.order(id, { ...commerce, gate: gate.signature });
  const done = await lab.cycle(id);
  expect(done.blocked).toBeNull();
  expect(done.completed).toBe(1);
  for (const port of [gate.entry, gate.exit]) {
    expect(await lab.quantity(port, 'fuel_cold')).toBeCloseTo(0.1, 9);
    expect(await lab.quantity(port, 'ore')).toBe(0);
  }
  expect(await lab.quantity(home, 'carbon')).toBeCloseTo(0.5);
  const slips = done.progress.previous?.map((item) => item.action).filter((x) => x.startsWith('Crossed'));
  expect(slips).toHaveLength(2);
  for (const slip of slips!) expect(slip).toContain('0.1 T fuel_cold · 3.000 pc to approach');
  await lab.stop(id);
});

it('stops at the gate instead of burning the fuel of the way home', async () => {
  const { home, commerce, y } = await lab.pair();
  const gate = await link(y);
  await censusOf({});
  await fuelRate(gate.entry, 'ore', 0.4);
  const id = await lab.vessel(home, 'cargo', 60);
  await lab.order(id, { ...commerce, gate: gate.signature });
  // Enough to approach the gate, not enough for the exits still to come.
  await lab.row(`UPDATE ships SET fuel='{"cold":4}' WHERE id=$1`, id);
  const stopped = await lab.cycle(id);
  expect(stopped).toMatchObject({ phase: 'gate', completed: 0 });
  expect(stopped.blockedDetail?.key).toBe('notices.fuelReserveKept');
  expect(stopped.blocked).toMatch(/Refuel/);
  expect(await lab.quantity(gate.entry, 'fuel_cold')).toBe(0);
  expect((await lab.hull(id)).cargo).toEqual({ ore: 1 });
  await lab.stop(id);
});

it('completes the proceeds of the sale with fuel, never with other cells aboard', async () => {
  const { home, away, commerce } = await lab.pair();
  const id = await lab.vessel(home, 'cargo', 60, { fuel_cells: 1 });
  await market(away, 0.2);
  await fuelRate(away, 'fuel_cells', 0.1);
  // Carbon is common: 2 T of cells for 0.7 T is above three times the census.
  await censusOf({ carbon: 100_000 });
  await lab.order(id, { ...commerce, back: { ...commerce.back, tons: 0.7, maximum: 6 } });
  const refused = await lab.cycle(id);
  expect(refused.blockedDetail?.key).toBe('notices.fuelAboveLimit');
  expect((await lab.hull(id)).cargo).toEqual({ fuel_cells: 3 });
  expect(await lab.quantity(away, 'fuel_cold')).toBe(0);
  // The same purchase, once carbon is rare enough for the known limit.
  await censusOf({ carbon: 1 });
  await lab.action(refused, 'resume');
  const done = await lab.cycle(id);
  expect(done.blocked).toBeNull();
  const receipts = done.progress.previous?.map((item) => item.action);
  expect(receipts).toContain('Spent 2 T fuel_cells + 0.15 T fuel_cold · received 0.7 T carbon');
  // The ship then idles above its own world, which feeds it from this stock.
  expect((await lab.row(
    "SELECT evidence FROM economic_observations WHERE stream='fuel_payment' AND evidence->>'world'=$1", away.id)).evidence)
    .toMatchObject({ resource: 'fuel_cells', fuel: 'fuel_cold', amount: expect.closeTo(0.15, 9), tank: expect.closeTo(0.15, 9) });
  expect(await lab.quantity(home, 'carbon')).toBeCloseTo(0.7);
  expect((await lab.hull(id)).cargo).toEqual({ fuel_cells: 1 });
  await lab.stop(id);
});

it('reads the new ship limits en route and resumes the blocked purchase without a second sale', async () => {
  const { home, away, commerce } = await lab.pair();
  await lab.stock(home, 'fuel_cold', 100);
  await market(away, 0.2);
  await fuelRate(away, 'fuel_cells', 0.5);
  await censusOf({ carbon: 1 });
  const id = await lab.vessel(home);
  const plan = { ...commerce, back: { ...commerce.back, maximum: 6 }, fuelLimits: { maxFuelT: 1 } };
  await lab.order(id, plan);
  const started = await lab.step(id);
  expect(started.blocked).toBeNull();
  expect(started.signature).toMatchObject({ fuelLimits: plan.fuelLimits });
  await setFuelLimits(lab.db, lab.owner, id, { maxFuelT: 0.4 });
  const expensive = await lab.cycle(id);
  expect(expensive).toMatchObject({ phase: 'buy', completed: 0, blockedDetail: { key: 'notices.fuelPriceKept' } });
  expect(expensive.blocked).toMatch(/review the ship and order limits/);
  expect((await lab.hull(id)).cargo).toEqual({ fuel_cells: 2 });
  await setFuelLimits(lab.db, lab.owner, id, { reserveU: 60 });
  expect((await lab.get(id)).blocked).toBe(expensive.blocked);
  await lab.action(expensive, 'resume');
  const short = await lab.cycle(id);
  expect(short).toMatchObject({ phase: 'buy', completed: 0, blockedDetail: { key: 'notices.fuelReserveKept' } });
  expect(short.progress.current).toEqual(expensive.progress.current);
  expect(await lab.quantity(away, 'fuel_cold')).toBe(0);
  await setFuelLimits(lab.db, lab.owner, id, {});
  await lab.action(short, 'resume');
  const done = await lab.cycle(id);
  expect(done).toMatchObject({ completed: 1, blocked: null });
  expect(done.progress.previous?.filter(item => item.action.startsWith('Sold '))).toHaveLength(1);
  // The ship then idles above this world of its own, which feeds it from that fuel.
  expect((await lab.row(
    "SELECT evidence FROM economic_observations WHERE stream='fuel_payment' AND evidence->>'world'=$1", away.id)).evidence)
    .toMatchObject({ resource: 'fuel_cells', fuel: 'fuel_cold', amount: expect.closeTo(0.25, 9) });
  expect(await lab.quantity(home, 'carbon')).toBeCloseTo(0.5);
  await lab.stop(id);
});

it.each([
  [{ maxFuelT: 0.09 }, 'notices.fuelPriceKept'],
  [{ reserveU: 60 }, 'notices.fuelReserveKept'],
] as const)('keeps the signed order limit %j at a programmed gate', async (fuelLimits, key) => {
  const { home, commerce, y } = await lab.pair();
  await lab.stock(home, 'fuel_cold', 100);
  const gate = await link(y);
  await fuelRate(gate.entry, 'ore', 0.4);
  const id = await lab.vessel(home);
  await lab.order(id, { ...commerce, gate: gate.signature, fuelLimits });
  const stopped = await lab.cycle(id);
  expect(stopped).toMatchObject({ phase: 'gate', completed: 0, blockedDetail: { key } });
  expect((await lab.hull(id)).cargo).toEqual({ ore: 1 });
  expect(await lab.quantity(gate.entry, 'fuel_cold')).toBe(0);
  await lab.stop(id);
});

it('does not strand a circuit by trading fuel from a half-full box for another box', async () => {
  const { home, away, commerce } = await lab.pair();
  await lab.stock(home, 'fuel_cold', 100);
  await market(away, 1, 1);
  await fuelRate(away, 'fuel_cells', 0.5);
  await censusOf({});
  const id = await lab.vessel(home, 'cargo', 60, { fuel_cold: 0.75 });
  await setFuelLimits(lab.db, lab.owner, id, { maxFuelT: 0 });
  await lab.order(id, { ...commerce, back: { ...commerce.back, tons: 2 }, fuelLimits: {}, refillBelow: 0 });
  const held = await lab.cycle(id);
  expect(held).toMatchObject({ phase: 'buy', blockedDetail: { key: 'notices.fuelPriceKept' } });
  // One cell and 0.75 T of carried fuel use two boxes. Receiving 2 T of
  // carbon would leave a quarter tonne of fuel and require all three.
  const before = { fuel_cells: 1, fuel_cold: 0.75 };
  expect((await lab.hull(id)).cargo).toEqual(before);
  await setFuelLimits(lab.db, lab.owner, id, { reserveU: 40 });
  await lab.row(`UPDATE ships SET fuel='{"cold":2.8}' WHERE id=$1`, id);
  await lab.action(held, 'resume');
  const short = await lab.cycle(id);
  expect(short).toMatchObject({ phase: 'buy', blockedDetail: { key: 'notices.fuelReserveKept' } });
  expect((await lab.hull(id)).cargo).toEqual(before);
  expect(await lab.quantity(away, 'fuel_cold')).toBe(0);
  // Four units cover the return. The forty-unit voluntary floor still
  // forbids drawing the tank, so the carried fuel alone pays.
  await lab.row(`UPDATE ships SET fuel='{"cold":4}' WHERE id=$1`, id);
  await lab.action(short, 'resume');
  expect(await lab.cycle(id)).toMatchObject({ completed: 1, blocked: null });
  expect((await lab.hull(id)).cargo).toEqual({ fuel_cold: 0.25 });
  // The ship then idles above this world of its own, which feeds it from that fuel.
  expect((await lab.row(
    "SELECT evidence FROM economic_observations WHERE stream='fuel_payment' AND evidence->>'world'=$1", away.id)).evidence)
    .toMatchObject({ resource: 'fuel_cells', fuel: 'fuel_cold', amount: expect.closeTo(0.5, 9) });
  expect(await lab.quantity(home, 'carbon')).toBeCloseTo(2, 9);
  await lab.stop(id);
});
