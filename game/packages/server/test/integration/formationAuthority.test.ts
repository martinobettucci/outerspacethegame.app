/** @verifies docs/BACKLOG.md#O2-35 | docs/FLIGHT.md §27 | docs/FLEET_INSTRUCTIONS.md §11 | docs/DAT.md §14.49 | docs/DESIGN_SYSTEM_APP.md §14.70 | docs/MANUAL_PLAN.md §10.49 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Lane, scale } from './flightLab.js';
import { fleet, moveShip } from '../../src/services/ships.js';
import { organizeFleet, fleetRegister } from '../../src/services/formations.js';

const lab = new Lane();
beforeAll(() => lab.start());
afterAll(() => lab.db.end());

async function setup() {
  const { home, away, order } = await lab.pair();
  const a = await lab.vessel(home),
    b = await lab.vessel(home);
  const form = () => organizeFleet(lab.db, lab.owner, { name: 'Carina', members: [a, b] });
  const depart = (id = a) =>
    moveShip(lab.db, lab.owner, id, { bodyId: away.id }, { nowMs: lab.now, timeScale: scale });
  return { a, b, home, away, order, form, depart };
}
describe('O2.35 · one authority over a conventional departure', () => {
  it('attaches membership to private charts, refuses a stale solo command, then permits a named single and a released ship', async () => {
    const { a, b, form, depart } = await setup();
    const before = await lab.hull(a);
    const current = await form();
    const chart = () => fleet(lab.db, lab.owner, lab.now);
    for (const ship of (await chart()).filter((k) => [a, b].includes(k.id)))
      expect(ship.formation).toEqual({ id: current.id, name: 'Carina', size: 2 });
    expect((await fleet(lab.db, lab.foreign, lab.now)).some((k) => k.formation?.id === current.id)).toBe(
      false,
    );
    await expect(depart()).rejects.toMatchObject({ code: 'not_available' });
    expect(await lab.hull(a)).toEqual(before);
    const one = await organizeFleet(lab.db, lab.owner, { name: 'Carina', members: [a], current });
    expect((await chart()).find((k) => k.id === a)?.formation?.size).toBe(1);
    expect((await chart()).find((k) => k.id === b)?.formation).toBeUndefined();
    const flight = await depart();
    const following = await depart(b);
    expect(flight.fuelBurned).toBeGreaterThan(0);
    const next = await organizeFleet(lab.db, lab.owner, { name: 'Aquila', members: [a, b], current: one });
    await organizeFleet(lab.db, lab.owner, { name: 'Aquila', members: [b], current: next });
    expect((await lab.hull(a)).arrives_at).toEqual(flight.arrivesAt);
    expect((await lab.hull(b)).arrives_at).toEqual(following.arrivesAt);
  });
  it('prevents a running programme from being silently superseded and blocks the opposite order of operations', async () => {
    const { a, order, form } = await setup();
    const recorded = await lab.order(a, order);
    await expect(form()).rejects.toMatchObject({ code: 'not_available' });
    expect(await lab.get(a)).toEqual(recorded);
    await lab.stop(a);
    await form();
    await expect(lab.order(a, order)).rejects.toMatchObject({ code: 'not_available' });
    expect(await lab.read(a)).toBeUndefined();
  });
  it('sets aside a pre-existing conflicting instruction before loading any freight and always allows stop', async () => {
    const { a, b, home, order } = await setup();
    await lab.order(a, order);
    const old = await organizeFleet(lab.db, lab.owner, { name: 'Legacy', members: [b] });
    // A previous version permitted assigning a ship with standing orders.
    await lab.row('INSERT INTO fleet_members(formation_id,ship_id,priority) VALUES($1,$2,2)', old.id, a);
    const before = await lab.hull(a),
      held = await lab.step(a);
    expect(held.due).toBeNull();
    expect(held.blocked).toMatch(/fleet|formation/i);
    expect((await lab.hull(a)).cargo).toEqual(before.cargo);
    expect(await lab.quantity(home, 'ore')).toBe(9);
    await expect(lab.action(held, 'resume')).rejects.toMatchObject({ code: 'not_available' });
    await lab.stop(a);
  });
  it('serializes signature and membership under the hull locks', async () => {
    const { a, order, form } = await setup();
    const result = await Promise.allSettled([form(), lab.order(a, order)]);
    expect(result.filter((k) => k.status === 'fulfilled')).toHaveLength(1);
    expect(result.find((k) => k.status === 'rejected')).toMatchObject({
      reason: { code: 'not_available' },
    });
    const assigned = (await fleetRegister(lab.db, lab.owner)).some((f) => f.members.includes(a));
    expect(!!(await lab.read(a))).toBe(!assigned);
    if (!assigned) await lab.stop(a);
  });
});
