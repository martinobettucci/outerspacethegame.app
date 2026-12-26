/** @verifies docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { SERVICE_FLOOR } from '@atg/shared';
import { Lane, day, scale } from './flightLab.js';
import { amendFlight, fleetProgrammes } from '../../src/services/flightProgrammes.js';
import { moveShip, transferCargo } from '../../src/services/ships.js';
import { enqueue } from '../../src/sim/events.js';
import { setAutoTrade } from '../../src/services/hoverTrade.js';
const lab = new Lane();
beforeAll(() => lab.start());
afterAll(() => lab.db.end());

it('round trips without a browser, pays both legs exactly once and only releases the signed amounts', async () => {
  const { home, away, order } = await lab.pair();
  const id = await lab.vessel(home, 'cargo', 60, { ore: 0.25 });
  const ticket = await lab.order(id, order);
  await enqueue(lab.db, 'fleet_instruction', new Date(ticket.anchor), {
    shipId: id,
    id: ticket.id,
    wake: 0,
  });
  await enqueue(lab.db, 'fleet_instruction', new Date(ticket.anchor + 1), {
    shipId: id,
    id: ticket.id,
    wake: 2,
  });
  await lab.run(ticket.anchor + Math.round(10 * day));
  const settled = await lab.get(id);
  expect(settled.blocked).toBeNull();
  expect(settled).toMatchObject({ phase: 'load', slot: 1, wake: 10, completed: 1 });
  expect(settled.due).toBe(ticket.anchor + 30 * day);
  expect(settled.lastAt).toBeLessThan(lab.now);
  expect(await lab.quantity(home, 'ore')).toBeCloseTo(8);
  expect(await lab.quantity(away, 'ore')).toBeCloseTo(1);
  expect(await lab.quantity(away, 'carbon')).toBeCloseTo(3.5);
  expect(await lab.quantity(home, 'carbon')).toBeCloseTo(0.5);
  const hull = await lab.hull(id);
  expect(hull.cargo).toEqual({ ore: 0.25 });
  expect(hull.status).toBe('docked');
  expect(hull.docked_body_id).toBe(home.id);
  expect(hull.fuel.cold).toBeLessThan(60);
  await lab.stop(id);
});

it('waits for the quay of a port without staff, then carries on by itself', async () => {
  const { home, away, order } = await lab.pair();
  await lab.row("UPDATE bodies SET service_rates=jsonb_build_object('spaceport',$2::float8) WHERE id=$1", away.id, SERVICE_FLOOR);
  await lab.row("UPDATE buildings SET workforce=0 WHERE body_id=$1 AND key='spaceport'", away.id);
  const id = await lab.vessel(home, 'cargo', 60);
  const ticket = await lab.order(id, order);
  await lab.run(ticket.anchor + Math.round(10 * day));
  const settled = await lab.get(id);
  expect(settled.blocked).toBeNull();
  expect(settled).toMatchObject({ phase: 'load', slot: 1, completed: 1 });
  expect(await lab.quantity(away, 'ore')).toBeCloseTo(1);
  expect(await lab.quantity(home, 'carbon')).toBeCloseTo(0.5);
  await lab.stop(id);
});

it('refuses a second signature, unknown body, another captain, sparse stock and a stale continuation', async () => {
  const { order, home, away } = await lab.pair();
  const id = await lab.vessel(home);
  await expect(lab.order(id, { ...order, away: { ...away, id: randomUUID() } })).rejects.toMatchObject({
    code: 'not_found',
  });
  await expect(lab.order(id, { ...order, away: { ...away, x: away.x + 1 } })).rejects.toThrow(/moved/);
  const plan = { ...order, out: { ...order.out, floor: 9 } };
  const attempts = await Promise.allSettled([lab.order(id, plan), lab.order(id, plan)]);
  expect(attempts.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
  expect(await fleetProgrammes(lab.db, lab.foreign)).toHaveLength(0);
  const first = await lab.get(id);
  await expect(
    amendFlight(lab.db, lab.foreign, id, { command: 'stop', id: first.id, wake: first.wake }, lab.now),
  ).rejects.toThrow();
  const r = await lab.step(id);
  expect(r.blocked).toMatch(/keep/);
  expect(r.due).toBeNull();
  await expect(lab.action(first, 'stop')).rejects.toThrow(/advanced/);
  expect(await lab.quantity(home, 'ore')).toBeCloseTo(9);
  await lab.stock(home, 'ore', 12);
  await lab.action(r, 'resume');
  await expect(lab.action(r, 'resume')).rejects.toThrow(/advanced/);
  const flying = await lab.step(id);
  expect(flying).toMatchObject({ blocked: null, phase: 'arrive', completed: 0 });
  expect(await lab.quantity(home, 'ore')).toBeCloseTo(11);
  await lab.stop(id);
  await lab.run(flying.due!);
  expect(await lab.hull(id)).toMatchObject({
    status: 'hovering',
    hover_body_id: away.id,
    cargo: { ore: 1 },
  });
  expect(await lab.quantity(away, 'ore')).toBe(0);
});

it('retains a load at a full store, then unloads once with the rest of the circuit intact', async () => {
  const { order, away, home } = await lab.pair();
  const id = await lab.vessel(home);
  await lab.stock(away, 'steel_h', 1000000);
  await lab.order(id, order);
  const stopped = await lab.cycle(id);
  expect(stopped.phase).toBe('unload');
  expect(stopped.blocked).toMatch(/full/i);
  expect(await lab.hull(id)).toMatchObject({ status: 'docked', cargo: { ore: 1 } });
  expect(await lab.quantity(away, 'ore')).toBe(0);
  await lab.stock(away, 'steel_h', 1);
  await lab.action(stopped, 'resume');
  expect(await lab.cycle(id)).toMatchObject({ completed: 1, blocked: null });
  expect(await lab.quantity(away, 'ore')).toBeCloseTo(1);
  expect(await lab.quantity(home, 'ore')).toBeCloseTo(8);
  await lab.stop(id);
});

it('a direct refusal keeps the slot, an accepted command releases it, a stopped wake cannot run on another issuance', async () => {
  const { home, order } = await lab.pair();
  const id = await lab.vessel(home);
  const first = await lab.order(id, order);
  await expect(
    transferCargo(
      lab.db,
      lab.owner,
      id,
      { resource: 'ore', direction: 'load', tons: 99 },
      { nowMs: lab.now },
    ),
  ).rejects.toThrow();
  expect(await lab.get(id)).toEqual(first);
  await transferCargo(
    lab.db,
    lab.owner,
    id,
    { resource: 'ore', direction: 'load', tons: 0.5 },
    { nowMs: lab.now },
  );
  expect(await lab.read(id)).toBeUndefined();
  const second = await lab.order(id, { ...order, out: { ...order.out, tons: 1.5 } });
  expect(second.id).not.toBe(first.id);
  const left = await lab.step(id);
  expect(left.wake).toBe(2);
  expect((await lab.hull(id)).cargo).toEqual({ ore: 2 });
  await lab.stop(id);
  await lab.run(left.due!);
});

it('accepted manual diversion takes priority while a failed course leaves the guard in place', async () => {
  const { home, order } = await lab.pair();
  const id = await lab.vessel(home);
  const conditions = {
    ...order,
    checks: [
      { kind: 'fuel' as const, minimumPercent: 90 },
      { kind: 'stock' as const, port: 'away' as const, resource: 'carbon', floor: 5 },
    ],
  };
  await lab.order(id, conditions);
  const r = await lab.step(id);
  expect(r.blocked).toBeTruthy();
  await expect(
    moveShip(lab.db, lab.owner, id, { x: home.x, y: home.y }, { nowMs: lab.now, timeScale: scale }),
  ).rejects.toThrow();
  expect(await lab.get(id)).toEqual(r);
  await moveShip(
    lab.db,
    lab.owner,
    id,
    { x: home.x + 3, y: home.y },
    { nowMs: lab.now, timeScale: scale },
  );
  expect(await lab.read(id)).toBeUndefined();
});

it('invalidates an order immediately after loss, transfer and storage, including recovery before a queued wake', async () => {
  const { home, order } = await lab.pair();
  for (const field of ['derelict', 'owner', 'warehoused']) {
    const id = await lab.vessel(home);
    await lab.order(id, order);
    if (field === 'owner') {
      await lab.row('UPDATE ships SET owner_id=$2 WHERE id=$1', id, lab.foreign);
      await lab.row('UPDATE ships SET owner_id=$2 WHERE id=$1', id, lab.owner);
    } else {
      await lab.row('UPDATE ships SET status=$2 WHERE id=$1', id, field);
      await lab.row("UPDATE ships SET status='docked' WHERE id=$1", id);
    }
    await lab.run();
    expect(await lab.read(id)).toBeUndefined();
    expect((await lab.hull(id)).cargo).toEqual({});
  }
  expect(await lab.quantity(home, 'ore')).toBe(9);
});

it('blocks a moved destination, refuses competing purchases and cannot depart uncrewed', async () => {
  const { home, away, order } = await lab.pair();
  const id = await lab.vessel(home);
  await lab.order(id, order);
  await expect(
    setAutoTrade(lab.db, lab.owner, id, [{ resource: 'food_1', belowT: 1, buyT: 1 }]),
  ).rejects.toThrow(/flight programme/);
  const trip = await lab.step(id);
  await lab.row(
    "UPDATE bodies SET x=x+1,config=jsonb_build_object('artificial',true) WHERE id=$1",
    away.id,
  );
  const missed = await lab.step(id);
  expect(missed.blocked).toMatch(/moved/);
  expect(missed.lastAt).toEqual(trip.lastAt);
  expect((await lab.hull(id)).cargo).toEqual({ ore: 1 });
  await lab.stop(id);
  const empty = await lab.vessel(home);
  await lab.row("DELETE FROM npcs WHERE bound_host_type='ship' AND bound_host_id=$1", empty);
  await expect(lab.order(empty, order)).rejects.toThrow(/Crew/);
});

it('preserves the signed fuel stock through the automatic departure top-up', async () => {
  const { home, order } = await lab.pair();
  await lab.stock(home, 'fuel_cold', 4);
  const id = await lab.vessel(home, 'cargo', 28);
  await lab.order(id, { ...order, out: { resource: 'fuel_cold', tons: 1, floor: 3 } });
  expect(await lab.step(id)).toMatchObject({ phase: 'arrive', blocked: null });
  expect(await lab.quantity(home, 'fuel_cold')).toBeCloseTo(3, 9);
  expect((await lab.hull(id)).fuel.cold).toBeLessThan(28);
  expect((await lab.hull(id)).cargo).toEqual({ fuel_cold: 1 });
  await lab.stop(id);
});

it.each(['source', 'rights'])(
  'rechecks the %s before resuming the already loaded hull',
  async (change) => {
    const { home, away, order } = await lab.pair();
    const id = await lab.vessel(home, 'cargo', 0.1);
    await lab.order(id, { ...order, checks: [{ kind: 'rights', permission: 'land' }] });
    const waiting = await lab.step(id);
    expect(waiting.phase).toBe('fly');
    expect(waiting.blocked).toMatch(/Not enough fuel/);
    await lab.stock(home, 'fuel_cold', 20);
    if (change === 'source') {
      await lab.row(
        "UPDATE bodies SET x=x+1,config=jsonb_build_object('artificial',true) WHERE id=$1",
        home.id,
      );
      await lab.row('UPDATE ships SET x=x+1 WHERE id=$1', id);
    } else {
      await lab.row('UPDATE bodies SET owner_id=$2 WHERE id=$1', away.id, lab.foreign);
      await lab.row("UPDATE buildings SET config='{}' WHERE body_id=$1", away.id);
    }
    await lab.action(waiting, 'resume');
    const held = await lab.step(id);
    expect(held.blocked).toMatch(change === 'source' ? /moved/ : /denied/);
    expect(held.phase).toBe('fly');
    expect(await lab.quantity(home, 'ore')).toBe(8);
    expect(await lab.quantity(home, 'fuel_cold')).toBe(20);
    expect((await lab.hull(id)).cargo).toEqual({ ore: 1 });
    await lab.stop(id);
  },
);

it('checks the return berth when the loaded shuttle itself occupies the final outward dock', async () => {
  const { home, away, order } = await lab.pair();
  await lab.row("UPDATE buildings SET level=1 WHERE body_id=$1 AND key='spaceport'", away.id);
  const waiting = await lab.vessel(away);
  const id = await lab.vessel(home);
  await lab.order(id, { ...order, checks: [{ kind: 'rights', permission: 'land' }] });
  expect(await lab.cycle(id)).toMatchObject({ completed: 1, blocked: null });
  expect((await lab.hull(id)).docked_body_id).toBe(home.id);
  expect((await lab.hull(waiting)).docked_body_id).toBe(away.id);
  expect(await lab.quantity(home, 'carbon')).toBeCloseTo(0.5);
  await lab.stop(id);
});
