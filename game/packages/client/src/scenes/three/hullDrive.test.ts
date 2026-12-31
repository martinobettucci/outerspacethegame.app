/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @verifies docs/BACKLOG.md#O1-92 */
import { describe, expect, it } from 'vitest';
import { hull } from '../../testkit/fixtures';
import { HullDrive, hullService } from './hullDrive';

const iso = (ms: number) => new Date(ms).toISOString();
const leg = {
  originX: 1, originY: 2, destX: 3, destY: 4, destBodyId: 'w',
  departedAt: iso(0), flightEndsAt: iso(60_000), arrivesAt: iso(120_000),
};
const dock = hull({ status: 'docked', dockedBodyId: 'w', cargo: { ore: 1 } });
const flying = hull({ status: 'transit', mission: leg, fuel: { cold: 0 } });

describe('The service actually available to a hull', () => {
  it('distinguishes the apron, dock, guest and founder', () => {
    expect(hullService(dock, 10)).toMatchObject({ landed: true, berthed: true, free: false, power: 1 });
    for (const change of [{ withoutPort: true }, { hullCategory: 'personal' },
      { hullCategory: 'combat', hullSize: 's' }, { status: 'colonizing' }])
      expect(hullService({ ...dock, ...change }, 0)).toMatchObject({ landed: true, berthed: false });
    expect(hullService({ ...dock, followShipId: 'carrier', dockedBodyId: null }, 0).power).toBe(0);
  });

  it('arrests even an old paid course on storage, custody, loss or unknown state', () => {
    const d = new HullDrive();
    expect(d.sample(flying, 30_000, 1, false).thrust).toBeGreaterThan(0);
    for (const change of [
      ...['cargo', 'derelict', 'wreck', 'stranded', 'warehoused', 'building', 'unknown'].map(status => ({ status })),
      { custody: 'packing' as const }, { custody: 'sealed' as const }, { hull: { ...dock.hull, hp: 0 } },
    ]) expect(d.sample({ ...flying, ...change }, 30_000, 1.5, false))
      .toMatchObject({ power: 0, windows: 0, heat: 0, thrust: 0, brake: 0, surge: 0 });
  });

  it('takes the paid leg, its actual end and the flying leader, never the later estimate', () => {
    const d = new HullDrive();
    const escort = hull({ status: 'hovering', followShipId: 'carrier' });
    const cruise = d.sample(escort, 25_000, 1, false, flying);
    expect(cruise.phase).toBe('cruise');
    expect(cruise.thrust).toBeGreaterThan(0);
    expect(d.sample(escort, 58_800, 2, false, flying).brake).toBeGreaterThan(0);
    expect(d.sample(escort, 60_100, 3, false, flying).phase).toBe('settle');
    expect(d.sample(escort, 65_100, 4, false, flying).heat).toBe(0);
    expect(d.sample({ ...escort, status: 'docked' }, 25_000, 5, false, flying).thrust).toBe(0);
  });

  it('keeps pilot and probe independent of a roster, cuts a paying empty tank', () => {
    const dry = hull({ fuel: { cold: 0, hot: 4 }, fuelRatePerDay: -1 });
    expect(hullService(dry, 0).power).toBe(0);
    expect(hullService({ ...dry, status: 'hovering', hoverBodyId: 'w' }, 0).power).toBe(0);
    expect(hullService({ ...dry, status: 'hovering', hoverBodyId: 'w', fuelRatePerDay: 0 }, 0).power).toBe(1);
    expect(hullService({ ...dry, hullCategory: 'probe', crewCount: 0 }, 0)).toMatchObject({ power: 1, windows: 0 });
    expect(hullService({ ...dry, hullCategory: 'personal', crewCount: 0 }, 0)).toMatchObject({ power: 1, windows: 0 });
    expect(hullService({ ...dry, hullCategory: 'probe', fuel: {} }, 0).power).toBe(0);
    expect(hullService(flying, 25_000).power).toBe(1);
  });

  it('gives the working glass only an awake watch, allows the paid flight to continue', () => {
    const asleep = { crewPeople: { forged: 5, human: 0, vess: 0 }, survival: { ...dock.survival, standby: true } };
    expect(hullService({ ...dock, ...asleep }, 0)).toMatchObject({ power: 0, windows: 0 });
    expect(hullService({ ...dock, crewCount: 0 }, 0).power).toBe(0);
    expect(hullService({ ...flying, ...asleep }, 10_000)).toMatchObject({ power: 1, windows: 0 });
    const cryo = { ...dock, conversions: { cryo_stasis_pod_enhanced: {
      runPct: 0, direction: '', startedAtMs: 1, processEndsAtMs: 100, waking: true,
    } } };
    expect(hullService(cryo, 99).windows).toBe(0);
    expect(hullService(cryo, 100).windows).toBeGreaterThan(0);
    expect(hullService({ ...dock, hull: { ...dock.hull, hp: 40 } }, 10).power).toBeCloseTo(0.4);
  });
});

describe('One history of actual movements', () => {
  it('changes the supports once and keeps them down at rest on a landing', () => {
    const d = new HullDrive();
    expect(d.sample(dock, 0, 0, false)).toMatchObject({ gear: 1, lock: 1 });
    d.sample(dock, 100, 0.1, false);
    const lift = d.sample(flying, 500, 0.5, false);
    expect(lift.gear).toBeGreaterThan(0);
    expect(lift.gear).toBeLessThan(1);
    expect(d.sample(flying, 1600, 1.6, false)).toMatchObject({ gear: 0, lock: 0 });
    expect(new HullDrive().sample({ ...dock, crewCount: 0 }, 1, 0, true)).toMatchObject({ gear: 1, lock: 1 });
  });

  it('moves just once for a witnessed change aboard, including the opposite direction', () => {
    const d = new HullDrive();
    const load = { ...dock, cargo: { ore: 4 } };
    const people = { ...load, settlers: 7 };
    expect(d.sample(dock, 0, 0, false)).toMatchObject({ freight: 0, passage: 0 });
    d.sample(load, 100, 0.1, false);
    expect(d.sample({ ...load }, 1500, 1.5, false)).toMatchObject({ freight: 1, passage: 0, handling: 1 });
    for (let i = 2; i < 6; i++) d.sample(load, i * 1000, i, false);
    expect(d.sample(load, 5500, 5.5, false).freight).toBe(0);
    d.sample(people, 6000, 6, false);
    expect(d.sample(people, 7250, 7.25, false)).toMatchObject({ passage: 1, freight: 0 });
    d.sample(dock, 8000, 8, false);
    expect(d.sample(dock, 9100, 9.1, false)).toMatchObject({ freight: 1, handling: -1 });
  });

  it('never counts a wait, conversion, reordering, gap, new berth or identity as handling', () => {
    for (const [from, to, elapsed] of [
      [dock, { ...dock, quayOpensAt: iso(800) }, 1],
      [dock, { ...dock, id: 'another', cargo: {} }, 1],
      [dock, { ...dock, dockedBodyId: 'elsewhere', cargo: {} }, 1],
      [dock, { ...dock, cargo: {}, installingItem: 'armor' }, 1],
      [dock, { ...dock, cargo: {}, conversions: { farm: { runPct: 60, startedAtMs: 0, direction: '' } } }, 1],
      [{ ...dock, itemCargo: ['a', 'b'] }, { ...dock, itemCargo: ['b', 'a'] }, 1],
      [dock, { ...dock, cargo: {} }, 90],
    ] as const) {
      const d = new HullDrive();
      d.sample(from, 0, 0, false);
      d.sample(to, elapsed * 1000, elapsed, false);
      expect(d.sample(to, (elapsed + 1) * 1000, elapsed + 1, false).handling).toBe(0);
    }
  });

  it('runs only an actual tanker, cuts the sound on the deadline even on hold', () => {
    const tanker = hull({ hullCategory: 'probe', probeLevel: 3, crewCount: 0 });
    const d = new HullDrive();
    const first = d.sample(tanker, 0, 1, false);
    expect(first).toMatchObject({ deployment: 1, coupling: 0, transfer: false });
    const sending = { ...tanker, transfer: { targetId: 'r', fuelType: 'cold', unitsPlanned: 3, endsAt: iso(5000) } };
    d.sample(sending, 1000, 2, false);
    const open = d.sample(sending, 3000, 3, false);
    expect(open.transfer).toBe(true);
    expect(open.coupling).toBeGreaterThan(0);
    expect(d.sample(sending, 5000, 4, true)).toMatchObject({ coupling: open.coupling, transfer: false, time: open.time });
    expect(new HullDrive().sample({ ...sending, probeLevel: 2 }, 1000, 2, false).coupling).toBe(0);
  });

  it('measures visible time, not simulation hours or frame count, and never catches up a hold', () => {
    function run(rate: number, fps: number, hp: number) {
      const d = new HullDrive(), s = { ...dock, hull: { ...dock.hull, hp } };
      const start = d.sample(s, 0, 0, false).time;
      for (let i = 1; i < fps * 2; i++) d.sample(s, (i / fps) * 1000 * rate, i / fps, false);
      const end = d.sample(s, 2000 * rate, 2, false).time;
      expect(d.sample(s, 3000 * rate, 3, true).time).toBe(end);
      expect(d.sample(s, 8000 * rate, 8, false).time).toBe(end);
      return end - start;
    }
    expect(run(1, 15, 100)).toBeCloseTo(2);
    expect(run(3600, 60, 100)).toBeCloseTo(2);
    expect(run(3600, 20, 35)).toBeCloseTo(0.7);
  });
});

it('cools only the paid leg, including a final empty tank, and discards a lost course', () => {
  const d = new HullDrive();
  expect(d.sample(flying, 59_000, 1, false).phase).toBe('brake');
  expect(d.sample(flying, 60_100, 2, false)).toMatchObject({ phase: 'settle', flight: false, thrust: 0 });
  expect(d.sample(flying, 65_000, 3, false)).toMatchObject({ phase: 'cold', power: 0 });
  const loss = new HullDrive();
  loss.sample(flying, 57_000, 4, false);
  loss.sample({ ...flying, hull: { hp: 0, maxHp: 100 } }, 58_000, 5, false);
  expect(loss.sample(dock, 60_000, 6, false).heat).toBe(0);
});

it('does not hear a shutter indefinitely during a held picture, or move its leaf on hold', () => {
  const drive = new HullDrive(), load = { ...dock, cargo: { ore: 5 } };
  drive.sample(dock, 0, 0, false);
  drive.sample(load, 100, 0.1, false);
  const position = drive.sample(load, 500, 0.5, false);
  expect(position.hatchMoving).toBe(true);
  for (let i = 1; i <= 5; i++) {
    const frame = drive.sample(load, i * 1000, i, true);
    expect(frame.freight).toBe(position.freight);
    if (i === 5) expect(frame).toMatchObject({ hatchMoving: false, handling: 0 });
  }
});

it('does not infer one handling direction from opposed resource and item changes', () => {
  const d = new HullDrive();
  d.sample({ ...dock, itemCargo: ['box'] }, 0, 0, false);
  expect(d.sample({ ...dock, cargo: { ore: 3 }, itemCargo: [] }, 10, 0.01, false).handling).toBe(0);
});

it('does not start an unobserved watch for a shape without a roster', () => {
  const shape = { hullCategory: 'cargo', hullSize: 'm', status: 'docked' };
  expect(hullService(shape, 0).power).toBe(0);
  expect(hullService({ ...shape, status: 'hovering', sighting: {} }, 0))
    .toMatchObject({ power: 1, windows: 0 });
});

it('holds the attitude without stopping the leg, heat or confirmed blackout', () => {
  const d = new HullDrive();
  const live = d.sample(flying, 5000, 0, false);
  const { pitch, yaw, roll, rise, surge } = live;
  const brake = d.sample(flying, 58_800, 1, true);
  expect(brake.brake).toBeGreaterThan(0);
  expect(brake).toMatchObject({ pitch, yaw, roll, rise, surge });
  expect(d.sample({ ...flying, status: 'wreck' }, 58_900, 1.1, true))
    .toMatchObject({ power: 0, thrust: 0, brake: 0, heat: 0 });
});

it('keeps the Sovereign’s real course to a meeting and back while remote orders are unavailable', () => {
  const away = hull({ ...flying, hullCategory: 'personal', hullSize: null, meetingAway: true,
    crewCount: 0, engineType: null, fuel: {} });
  expect(new HullDrive().sample(away, 30_000, 1, false))
    .toMatchObject({ phase: 'cruise', power: 1, windows: 0, flight: true });
  expect(hullService({ ...away, status: 'idle', mission: null }, 70_000).power).toBe(1);
});

it('keeps a held chart current to the last service deadline, including after the itinerary disappears', () => {
  const d = new HullDrive();
  const idle = hull({ status: 'idle' });
  expect(d.sample(flying, 59_000, 1, true).changing).toBe(true);
  expect(d.sample(idle, 60_100, 2, true)).toMatchObject({ changing: true, phase: 'settle' });
  expect(d.sample(idle, 65_000, 3, true).changing).toBe(false);
  const winch = hull({ status: 'hovering', noxWork: {
    id: 'winch', world: 'w', started: 66_000, due: 69_000, target: 2, delivered: 1 } });
  expect(d.sample(winch, 68_999, 4, true).changing).toBe(true);
  expect(d.sample(winch, 69_000, 5, true).changing).toBe(false);
  const claim = { ...idle, claimRig: true, claimingTargetId: 'target', claimsAt: iso(71_000) };
  expect(d.sample(claim, 70_000, 6, true).changing).toBe(true);
  expect(d.sample(claim, 71_000, 7, true).changing).toBe(false);
});
