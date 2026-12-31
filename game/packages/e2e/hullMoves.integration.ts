/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @verifies docs/BACKLOG.md#O1-92 */
import { expect, test } from '@playwright/test';
import { HULLS, UNIVERSE_SIZE_PC } from '@atg/shared';
import type { Me, PlanetDetail, ShipView } from '../client/src/api';
import { engineNoise } from '../client/src/audio/locations';
import { HullDrive } from '../client/src/scenes/three/hullDrive';
import { colonyCraft } from '../client/src/scenes/colonyCraft';

test('the starter berths, changes its load, lifts, lands and burns the paid leg', async ({ request }, info) => {
  test.setTimeout(300_000);
  async function get<T>(path: string): Promise<T> {
    const reply = await request.get(path);
    expect(reply.ok(), path + ' ' + reply.status()).toBe(true);
    return reply.json();
  }
  async function post(path: string, data?: object) {
    const reply = await request.post(path, { data });
    expect(reply.ok(), path + ' ' + reply.status()).toBe(true);
  }
  await post('/api/auth/login', { email: 'demo@atg.local', password: 'demo-password-1' });
  const { timeScale } = await get<Me>('/api/me');
  expect([1, 3600]).toContain(timeScale);
  expect(timeScale).toBe(Number(process.env.TIME_SCALE));
  const fleet = async () => (await get<{ ships: ShipView[] }>('/api/fleet')).ships;
  const start = await fleet();
  const anchor = start.find(s => s.issuedName === 'anchor')!;
  const cargo = start.find(s => s.issuedName === 'hauler')!;
  expect(cargo.crewCount).toBeGreaterThan(0);
  expect(cargo.quayOpensAt).toBeUndefined();
  const world = await get<PlanetDetail>('/api/planets/' + cargo.dockedBodyId);
  const surface = colonyCraft(world, start);
  expect(surface.ground.map(s => s.id)).toContain(anchor.id);
  expect(surface.plan.berths.some(b => b.guest?.id === cargo.id)).toBe(true);
  const path = '/api/ships/' + cargo.id;
  const next = async () => (await fleet()).find(s => s.id === cargo.id)!;
  await post(path + '/cargo', { direction: 'load', resource: 'ore', tons: 1 });
  const loaded = await next();
  expect(loaded.cargo.ore).toBe((cargo.cargo.ore ?? 0) + 1);
  await post(path + '/cargo', { direction: 'unload', resource: 'ore', tons: 1 });
  const unloaded = await next();
  expect(unloaded.cargo.ore ?? 0).toBe(cargo.cargo.ore ?? 0);
  await post(path + '/undock');
  const over = await next();
  expect(over).toMatchObject({ status: 'hovering', hoverBodyId: world.id });
  await post(path + '/land');
  const down = await next();
  expect(down).toMatchObject({ status: 'docked', dockedBodyId: world.id });
  const distance = HULLS.cargo_s.speedPcPerDay * 3;
  await post(path + '/move', { x: cargo.x + (cargo.x < UNIVERSE_SIZE_PC / 2 ? distance : -distance), y: cargo.y });
  const flying = await next();
  expect(flying.status).toBe('transit');
  const leg = flying.mission!;
  const from = Date.parse(leg.departedAt), to = Date.parse(leg.flightEndsAt ?? leg.arrivesAt);
  expect(to - from).toBeGreaterThan(10_000);
  expect(Math.hypot(leg.destX - leg.originX, leg.destY - leg.originY)).toBeCloseTo(distance);

  // The trip can take days. Replay the dates actually returned, including
  // the last seconds. Only the mechanism's visible clock advances by hand.
  const log: object[] = [];
  const drive = new HullDrive();
  function observe(ship: ShipView, seconds: number, at = from) {
    const f = drive.sample(ship, at, seconds, false);
    const clips = engineNoise(ship, f, { x: 0, y: 0 }, false, false, at).filter(v => v.power > 0).map(v => v.clip);
    const { phase, gear, lock, handling, freight, windows, power, heat, thrust, brake } = f;
    log.push({ id: ship.id, status: ship.status, seconds, at, phase, gear, lock, handling, freight, windows,
      power, heat, thrust, brake, clips });
    return { ...f, clips };
  }
  expect(observe(anchor, 0)).toMatchObject({ gear: 1, lock: 0, windows: 0, clips: ['personal'] });
  const berth = observe(cargo, 0);
  expect(berth).toMatchObject({ gear: 1, lock: 1, handling: 0, clips: ['cargo_s'] });
  expect(berth.windows).toBeGreaterThan(0);
  expect(observe(loaded, .1)).toMatchObject({ handling: 1, freightMoving: true });
  expect(observe(loaded, 1.5).freight).toBe(1);
  expect(observe(unloaded, 2).handling).toBe(-1);
  expect(observe(unloaded, 3.5).freight).toBe(1);
  expect(observe(over, 4).contactMoving).toBe(true);
  expect(observe(over, 5)).toMatchObject({ gear: 0, lock: 0, phase: 'hover' });
  expect(observe(down, 5.25).contactMoving).toBe(true);
  expect(observe(down, 6.5)).toMatchObject({ gear: 1, lock: 1, phase: 'cold' });
  expect(observe(flying, 7, from + 100).phase).toBe('preheat');
  expect(observe(flying, 8.5, from + 2000).phase).toBe('launch');
  expect(observe(flying, 10, (from + to) / 2)).toMatchObject({
    phase: 'cruise', gear: 0, lock: 0, clips: ['cargo_s', 'hot'],
  });
  const braking = observe(flying, 11, to - 1200);
  expect(braking.phase).toBe('brake');
  expect(braking.clips).toContain('coast');
  expect(observe(flying, 12, to + 100)).toMatchObject({ phase: 'settle', thrust: 0 });
  expect(observe(flying, 18, to + 5000)).toMatchObject({ power: 0, heat: 0, clips: [] });
  await info.attach('hulls-x' + timeScale, {
    body: JSON.stringify({ timeScale, from, to, log }, null, 2), contentType: 'application/json',
  });
});
