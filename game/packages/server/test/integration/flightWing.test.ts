/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
import { afterAll, beforeAll, expect, it } from 'vitest';
import { Lane, day, scale } from './flightLab.js';
import { moveShip } from '../../src/services/ships.js';
import { combatCommand } from '../../src/services/combatOrders.js';
import { flightSignature, programmeControl } from '../../src/services/flightSignature.js';
const lab = new Lane();
beforeAll(() => lab.start());
afterAll(() => lab.db.end());

it('supports a friendly receiver through the actual tank without duplicating cargo on a repeated wake', async () => {
  const { home, order } = await lab.pair();
  const donor = await lab.vessel(home, 'cargo', 28, { fuel_cold: 2 });
  const leader = await lab.vessel(home, 'cargo', 10);
  const p = {
    kind: 'support' as const,
    period: 20,
    checks: [],
    leader,
    resource: 'fuel_cold' as const,
    limit: 10,
    floor: 24,
    start: order.start,
  };
  await lab.order(donor, p);
  const r = await lab.step(donor);
  expect(r).toMatchObject({ completed: 1, blocked: null, wake: 3 });
  expect(await lab.hull(donor)).toMatchObject({ fuel: { cold: 24 }, cargo: { fuel_cold: 2 } });
  expect(await lab.hull(leader)).toMatchObject({ fuel: { cold: 14 }, cargo: {} });
  await lab.run();
  expect((await lab.hull(leader)).fuel.cold).toBe(14);
  await lab.stop(donor);
  await lab.row('UPDATE ships SET fuel=\'{"hot":3}\' WHERE id=$1', leader);
  await expect(lab.order(donor, p)).rejects.toThrow(/compatible/);
  await expect(lab.order(donor, { ...p, leader: donor })).rejects.toThrow(/different/);
});

it('pays for an independent intercept, waits for the leader and does not create an attachment', async () => {
  const { home, away, order } = await lab.pair();
  const wing = await lab.vessel(home, 'combat', 26, {}, 'hovering');
  const leader = await lab.vessel(home);
  const trip = await moveShip(
    lab.db,
    lab.owner,
    leader,
    { bodyId: away.id },
    { nowMs: lab.now, timeScale: scale },
  );
  await lab.order(wing, {
    kind: 'escort',
    leader,
    retaliate: true,
    period: 30,
    checks: [],
    start: order.start,
  });
  const mid = await lab.step(wing);
  expect(mid.phase).toBe('meet');
  expect(mid.due).toBeGreaterThanOrEqual(trip.arrivesAt.getTime());
  const ship = await lab.hull(wing);
  expect(ship.status).toBe('transit');
  expect(ship.fuel.cold).toBeLessThan(26);
  expect(ship.follow_ship_id).toBeNull();
  const reached = await lab.cycle(wing);
  expect(reached).toMatchObject({ completed: 1, blocked: null });
  const current = await lab.hull(wing);
  expect(current).toMatchObject({
    x: away.x,
    y: away.y,
    status: 'idle',
    combat_posture: 'escort',
    combat_retaliate: true,
    follow_ship_id: null,
  });
  await lab.stop(wing);
});

it('applies patrol rules and a console order wins without teleporting the hull', async () => {
  const { home, away, order } = await lab.pair();
  const id = await lab.vessel(home, 'combat', 26, {}, 'hovering');
  await lab.order(id, {
    kind: 'patrol',
    period: 10,
    points: [away, home],
    engage: 'retaliate',
    start: order.start,
    checks: [],
  });
  const pass = await lab.cycle(id);
  expect(pass.blocked).toBeNull();
  expect(pass.completed).toBe(1);
  const patroller = await lab.hull(id);
  expect(patroller).toMatchObject({
    hover_body_id: home.id,
    combat_posture: 'respond',
    combat_retaliate: true,
  });
  await combatCommand(
    lab.db,
    lab.owner,
    {
      action: 'policy',
      shipId: id,
      posture: 'hold',
      priority: patroller.combat_priority,
      retaliate: false,
      evade: false,
    },
    lab.now,
  );
  expect(await lab.read(id)).toBeUndefined();
  await lab.run(pass.anchor + 11 * day);
  expect(await lab.hull(id)).toMatchObject({ x: home.x, y: home.y, combat_posture: 'hold' });
});

it('rejects reusing a patrol waypoint, unsafe quantities, extra fields, invalid checks and forged control revisions', async () => {
  const { home, away, order, commerce } = await lab.pair();
  const wing = {
    kind: 'support',
    leader: away.id,
    limit: 1,
    floor: 0,
    resource: 'fuel_cells',
    period: 1,
    start: order.start,
    checks: [],
  };
  const patrol = {
    kind: 'patrol',
    points: [home, away],
    engage: 'hold',
    period: 1,
    start: order.start,
    checks: [],
  };
  for (const p of [patrol, order, commerce, { ...wing, resource: 'fuel_cold' }])
    expect(flightSignature.safeParse(p).success).toBe(true);
  for (const p of [
    wing,
    { ...patrol, points: [home, home] },
    { ...patrol, points: [home] },
    { ...order, extra: 1 },
    { ...order, home: { ...home, cost: 0 } },
    { ...order, out: { ...order.out, tons: 1e-6 } },
    { ...order, out: { ...order.out, floor: -1 } },
    { ...order, away: home },
    { ...order, period: 0 },
    { ...order, period: 366 },
    { ...order, checks: undefined },
    { ...order, checks: [{ kind: 'toll', ceiling: 1 }] },
    { ...order, checks: [{ kind: 'fuel', minimumPercent: 101 }] },
    { ...commerce, back: { ...commerce.back, resource: 'ore' } },
    { ...commerce, out: { ...commerce.out, resource: 'fuel_cells' } },
    { ...commerce, gate: { id: home.id, tollCap: 1, resource: null } },
    {
      ...commerce,
      gate: { id: home.id, resource: 'ore', tollCap: 0.01, via: { entry: away, exit: home } },
    },
  ])
    expect(flightSignature.safeParse(p).success, JSON.stringify(p)).toBe(false);
  for (const wake of [-1, 0.5, Infinity, Number.MAX_SAFE_INTEGER + 1])
    expect(programmeControl.safeParse({ id: home.id, wake, command: 'resume' }).success).toBe(false);
});

it('a refused attachment leaves the signature intact, a real carrier takes over on boarding', async () => {
  const { home, away, order } = await lab.pair();
  const id = await lab.vessel(home, 'cargo', 60, {}, 'idle');
  const leader = await lab.vessel(home, 'cargo', 20);
  const carrier = await lab.vessel(away, 'combat', 26, {}, 'idle');
  await lab.row(
    'UPDATE ships SET hull_size=\'l\',crusader_infra=\'{"residential":3,"factoriesL3":true}\' WHERE id=$1',
    carrier,
  );
  const mission = await lab.order(id, {
    kind: 'support',
    period: 30,
    checks: [],
    leader,
    resource: 'fuel_cold',
    floor: 30,
    limit: 4,
    start: order.start,
  });
  const { dockAtCrusader } = await import('../../src/services/ships.js');
  await expect(dockAtCrusader(lab.db, lab.owner, id, carrier, { nowMs: lab.now })).rejects.toThrow();
  expect(await lab.get(id)).toEqual(mission);
  await lab.row('UPDATE ships SET x=$2 WHERE id=$1', carrier, home.x + 0.5);
  await dockAtCrusader(lab.db, lab.owner, id, carrier, { nowMs: lab.now });
  expect(await lab.read(id)).toBeUndefined();
  await lab.run();
  expect((await lab.hull(id)).follow_ship_id).toBe(carrier);
  expect((await lab.hull(leader)).fuel.cold).toBe(20);
});

it('an actual survival threshold supersedes a live support appointment and the return is paid', async () => {
  const { home, order } = await lab.pair();
  const id = await lab.vessel(home, 'cargo', 60);
  const leader = await lab.vessel(home, 'cargo', 20, {}, 'idle');
  await lab.row('UPDATE ships SET x=x+3 WHERE id=$1', leader);
  await lab.row(
    `UPDATE ships SET flee_armed=true,survival='{"food_2":0.0036,"water":0.006,"oxygen":1}' WHERE id=$1`,
    id,
  );
  await lab.order(id, {
    kind: 'support',
    period: 30,
    checks: [],
    leader,
    resource: 'fuel_cold',
    floor: 30,
    limit: 2,
    start: order.start,
  });
  const trip = await lab.step(id);
  expect(trip.blocked).toBeNull();
  const remaining = (await lab.hull(id)).fuel.cold;
  await lab.run(trip.due!);
  const returning = await lab.hull(id);
  expect(returning).toMatchObject({ status: 'transit', dest_body_id: home.id });
  expect(returning.fuel.cold).toBeLessThan(remaining);
  expect(await lab.read(id)).toBeUndefined();
  await lab.run(returning.arrives_at.getTime());
  expect((await lab.hull(id)).hover_body_id).toBe(home.id);
});

// A watch whose reach covers the berth engages less than one round before arrival.
it('a hostile watch covering the berth prevents landing and preserves the consignment during interception', async () => {
  const { home, away, order } = await lab.pair();
  const id = await lab.vessel(home);
  const patrol = await lab.vessel(away, 'combat', 26, {}, 'idle');
  await lab.row('UPDATE ships SET x=x+2.995,owner_id=$2 WHERE id=$1', patrol, lab.foreign);
  await lab.row(
    "UPDATE npcs SET owner_id=$2 WHERE bound_host_type='ship' AND bound_host_id=$1",
    patrol,
    lab.foreign,
  );
  await lab.row("UPDATE ships SET combat_posture='all' WHERE id=$1", patrol);
  await lab.order(id, order);
  const run = await lab.step(id);
  const contact = await lab.row(
    "SELECT due_at FROM events WHERE kind='combat_contact' AND processed_at IS NULL AND payload->>'target'=$1 ORDER BY due_at LIMIT 1",
    id,
  );
  expect(contact).toBeDefined();
  await lab.run(contact.due_at.getTime());
  expect(await lab.row('SELECT 1 FROM combat_participants WHERE ship_id=$1', id)).toBeDefined();
  expect(await lab.quantity(away, 'ore')).toBe(0);
  expect((await lab.hull(id)).cargo).toEqual({ ore: 1 });
  await lab.run(run.due!);
  expect(await lab.quantity(away, 'ore')).toBe(0);
  const r = await lab.read(id);
  if (r) {
    expect(r.completed).toBe(0);
    expect(r.blocked).toBeTruthy();
    await lab.stop(id);
  }
});

it('charges the same drive units and time for a manual flight and a signed patrol from equivalent hulls', async () => {
  const { home, away, order } = await lab.pair();
  const auto = await lab.vessel(home, 'combat', 26, {}, 'hovering');
  const manual = await lab.vessel(home, 'combat', 26, {}, 'hovering');
  const ticket = await lab.order(auto, {
    kind: 'patrol',
    period: 10,
    points: [away, home],
    engage: 'retaliate',
    start: order.start,
    checks: [],
  });
  const run = await moveShip(
    lab.db,
    lab.owner,
    manual,
    { bodyId: away.id },
    { nowMs: ticket.due!, timeScale: scale },
  );
  const next = await lab.step(auto);
  expect(next.phase).toBe('arrive');
  expect(next.due).toBe(run.arrivesAt.getTime());
  const driven = await lab.hull(manual),
    programmed = await lab.hull(auto);
  expect(programmed.fuel).toEqual(driven.fuel);
  expect(programmed.fuel.cold).toBeCloseTo(26 - run.fuelBurned, 7);
  expect(programmed.status).toBe('transit');
  await lab.stop(auto);
  await lab.run(run.arrivesAt.getTime());
  for (const id of [manual, auto]) {
    expect(await lab.hull(id)).toMatchObject({
      status: 'hovering',
      hover_body_id: away.id,
      x: away.x,
      y: away.y,
    });
  }
});
