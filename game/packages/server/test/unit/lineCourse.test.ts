/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @verifies docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
import { expect, it } from 'vitest';
import { lineView, lineMoment, remainingScoop, type LineCourse } from '../../src/sim/lineCourse.js';

const near = { id: 'a', name: 'Near', x: 50, y: 0 };
const equal = { id: 'b', name: 'Alongside', x: 50, y: 1 };
const late = { id: 'c', name: 'Far', x: 90, y: 0 };
const course: LineCourse = {
  wave: 'flight', from: { x: 0, y: 0 }, to: { x: 100, y: 0 }, known: [], served: [],
  share: 0, dayMs: 1000, arrival: 1000, reserve: 0, free: false,
};
const clock = { depart: 0, arrival: 1000, bends: [{ atMs: 100, share: 0.3 }] };
it('announces at the first radar contact, before meeting, even with a change of pace', () => {
  expect(lineMoment(course, clock, [late, near], 20)).toMatchObject({ kind: 'sight', at: 100, world: near });
  const seen = { ...course, known: [near] };
  expect(lineMoment(seen, clock, [late, near], 20)).toMatchObject({ kind: 'stop', at: 358, world: near });
  expect(lineMoment(course, clock, [], 20)).toBeNull();
});
it('continues from the exact projection without skipping a second world abreast', () => {
  const rest = { ...course, known: [equal, late], share: 0.5, served: ['a'] };
  const straight = { depart: 1500, arrival: 2000 };
  expect(lineMoment(rest, straight, [late, near, equal], 20)).toMatchObject({ world: equal, at: 1500, kind: 'stop' });
  expect(lineMoment({ ...rest, served: ['a', 'b'] }, straight, [near, equal, late], 20))
    .toMatchObject({ world: late, at: 1900, kind: 'stop' });
});
it('blocks a turn only for a stop due since the outstanding alarm, including on the exact tick', async () => {
  const { stopBeforeTurn } = await import('../../src/sim/lineCourse.js');
  const straight = { depart: 100, arrival: 1100 };
  // A new world at 50 pc, already behind us by the time the chart changed.
  expect(stopBeforeTurn(course, straight, [near], 601, 700)).toBe(false);
  // A radar or survey alarm that has not yet run cannot let us skip the stop.
  expect(stopBeforeTurn(course, straight, [near], 400, 599)).toBe(false);
  expect(stopBeforeTurn(course, straight, [near], 400, 600)).toBe(true);
  expect(stopBeforeTurn({ ...course, served: ['a'] }, straight, [near], 400, 700)).toBe(false);
  expect(stopBeforeTurn(course, clock, [near], 90, 357)).toBe(false);
  expect(stopBeforeTurn(course, clock, [near], 90, 358)).toBe(true);
});

it('does not give a new radar or fuel credit for the part already crossed', () => {
  const scoop = { grade: 'cold', credited: 5, limit: 10, arcs: [
    { from: 0, to: 0.25, units: 2 }, { from: 0.25, to: 0.75, units: 4 },
  ] };
  expect(remainingScoop(scoop, 0.5)).toEqual({ grade: 'cold', credited: 1, limit: 10,
    arcs: [{ from: 0, to: 0.5, units: 2 }] });
  expect(remainingScoop(scoop, 0.75)).toBeUndefined();
});

it('settles an exact fraction of a paid leg even between clock ticks and after a previous stop', async () => {
  const { tankAtShare, tankInFlight } = await import('../../src/sim/paidLeg.js');
  const hull = { status: 'transit', departed_at: new Date(500), arrives_at: new Date(510), fuel: { cold: 5 },
    flight_leg: { id: 'leg', draws: [{ grade: 'cold', units: 90 }],
      scoop: { grade: 'cold', limit: 100, credited: 5, arcs: [{ from: 0.5, to: 1, units: 5 }] } } };
  // Three equal portions take 3⅓ ticks apiece. The alarm fires on the fourth.
  expect(tankInFlight(hull, 504)?.fuel.cold).toBeCloseTo(54);
  expect(tankAtShare(hull, 1 / 3)?.fuel.cold).toBeCloseTo(60);
  expect(tankAtShare(hull, 2 / 3)?.fuel.cold).toBeCloseTo(30 + 5 / 3);
  expect(tankAtShare(hull, 1)?.fuel.cold).toBeCloseTo(5);
});

it('shares neither a future sighting nor internal receipts with the bridge', () => {
  expect(lineView(course)).toBeUndefined();
  const price = { resource: 'ore' as const, tons: 1 };
  const secret = 'private';
  const order: LineCourse = { ...course, receipt: secret, wave: secret, share: 0.5, served: ['a'],
    known: [{ ...near, surprise: true }, late], held: {
      world: { ...near, toll: price }, ticket: 'ticket', opened: true, creditor: secret, paid: false,
      until: 1500, surprise: true, reason: 'toll', together: false, extended: false,
      returning: false, onwardFuel: 2, returnFuel: 3,
      scoop: { grade: secret, credited: 2, limit: 4, arcs: [] },
    } };
  const bill = lineView(order, price);
  expect(bill).toMatchObject({ stops: [late], arrival: null, held: { paid: false, world: { toll: price } } });
  expect(bill?.held).not.toHaveProperty('opened');
  expect(JSON.stringify(bill)).not.toContain(secret);
  expect(lineView(order, null, 1501)?.held).toMatchObject({ paid: true, reason: 'orders' });
  order.held!.paid = true;
  expect(lineView(order, { ...price, tons: 9 })?.held?.world.toll).toEqual(price);
});

it('waits for the new fix of a moving world and never rewinds the ship for a new planet', () => {
  const fix = { ...near, x: 85 };
  const straight = { depart: 100, arrival: 1100 };
  const seen = { ...course, known: [near] };
  expect(lineMoment(seen, straight, [fix], 20, 200)).toMatchObject({ kind: 'sight', at: 750 });
  expect(lineMoment(course, straight, [near], 20, 500)).toMatchObject({ kind: 'sight', at: 500 });
  expect(lineMoment(course, straight, [near], 20, 601)).toBeNull();
  expect(lineMoment(seen, straight, [near], 20, 600)).toMatchObject({ kind: 'stop', at: 600 });
});

it('waits for the later ship at a signed rendezvous, without following a new destination', async () => {
  const { meetingAt } = await import('../../src/sim/lineCourse.js');
  const follower = { ...course.to, at: 800, body: null };
  expect(meetingAt(follower, course)).toBe(1000);
  expect(meetingAt({ ...follower, at: 1100 }, course)).toBe(1100);
  expect(meetingAt({ ...follower, y: 1 }, course)).toBeUndefined();
  expect(meetingAt(follower)).toBeUndefined();
  const waiting: LineCourse = { ...course, held: {
    world: near, ticket: 'ticket', paid: true, reason: 'orders', extended: true,
    returning: false, until: 600, together: false, surprise: true, onwardFuel: 2, returnFuel: 2,
  } };
  expect(meetingAt(follower, waiting)).toBeNull();
  waiting.held!.returning = true;
  expect(meetingAt(follower, waiting)).toBeUndefined();
});
