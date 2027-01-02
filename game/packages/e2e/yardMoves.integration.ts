/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
import { expect, test } from '@playwright/test';
import { CLIMATE_CRYSTAL, type SkyObservation } from '@atg/shared';
import type { Me, PlanetDetail } from '../client/src/api';
import { yardParts, yardReason } from '../client/src/i18n/yardTools';
import { isYard, yardOrders, type YardFit, type YardKey } from '../client/src/scenes/three/architecture/yardOrders';
import { sectionReading } from '../client/src/scenes/three/sectionReading';
import { siteActivity } from '../client/src/scenes/three/siteActivity';
import { mechanisms, readWorksite } from '../client/src/scenes/three/worksite/site';
import { yardVisits } from '../client/studies/yard/yardTargets';

test('four local orders drive the right tools in both views, with and without their crews', async ({ request }, info) => {
  test.setTimeout(300_000);
  async function get<T>(path: string): Promise<T> {
    const reply = await request.get(path);
    expect(reply.ok(), path).toBe(true);
    return reply.json();
  }
  async function post(path: string, data?: object) {
    const result = await request.post(path, { data });
    expect(result.ok(), path + ' ' + result.status()).toBe(true);
  }
  await post('/api/auth/login', { email: 'demo@atg.local', password: 'demo-password-1' });
  const me = await get<Me>('/api/me'), scale = me.timeScale;
  expect([1, 3600]).toContain(scale);
  expect(scale).toBe(Number(process.env.TIME_SCALE));
  const planets: PlanetDetail[] = [];
  for (const p of me.planets) planets.push(await get<PlanetDetail>('/api/planets/' + p.id));
  const home = planets.find(w => w.buildings.some(b => b.key === 'shipyard'))!;
  const other = planets.find(w => w.name === 'Nacre')!;
  expect(other.id).not.toBe(home.id);
  const path = '/api/planets/' + home.id;
  const site = (w: PlanetDetail, key: YardKey) => w.buildings.find(b => b.key === key)!;
  const host = (key: YardKey) => site(home, key).id;
  const address = (key: YardKey) => path + '/buildings/' + host(key);
  const plots = home.buildings.filter(b => isYard(b.key)).sort((a, b) => a.tileIndex! - b.tileIndex!);
  expect(plots.map(b => [b.key, b.level, b.recipe])).toEqual(yardVisits.map(v => [v.key, v.level, v.recipe]));
  // Finish all time-sensitive work at the service before making the meshes.
  // Keep the light that went with each reading, even at a day in 24 seconds.
  const skies = new Map<PlanetDetail, SkyObservation>();
  async function save(world: PlanetDetail) {
    const sky = await get<SkyObservation>('/api/galaxy/sky?bodyId=' + world.id);
    expect(sky.skies[world.id]).toBeDefined();
    skies.set(world, sky);
    return world;
  }
  await save(home);
  const read = async () => save(await get<PlanetDetail>(path));
  const readings: { world: PlanetDetail; key: YardKey; active: boolean }[] = [];
  function keep(world: PlanetDetail, key: YardKey, fit: YardFit, stop?: 'order' | 'crew' | 'suspended') {
    const b = site(world, key), order = yardOrders(b, world);
    expect(b.id).toBe(host(key));
    expect(b.status).toBe('active');
    expect(order.fit, key).toEqual(fit);
    expect(order.stop, key).toBe(stop);
    expect(order.load > 0, key).toBe(!stop);
    expect(siteActivity(b, world).load).toBe(order.load);
    readings.push({ world, key, active: !stop });
    return order;
  }
  for (const { key } of yardVisits) keep(home, key, key === 'shipyard' ? { engine: 'cold' } : {}, 'order');

  await post(path + '/ships', { category: 'combat', size: 'm', engine: 'cold', yardId: host('shipyard'), name: 'Alcyon' });
  await post(path + '/items', { itemKey: 'weapon_l3', hostId: host('weapon_foundry') });
  await post('/api/stargates', { fromBodyId: home.id, toBodyId: other.id });
  await post('/api/combat/orders', { action: 'unit_build', bodyId: home.id, districtId: host('military_district'),
    key: 'tank_combined', level: 3 });
  const kinds = { shipyard: 'ship', military_district: 'unit', stargate_yard: 'gate', weapon_foundry: 'item' };
  // Do not infer the first cut from the response to a command. Pause
  // only once even the slow clock has paid some time on every seat.
  await expect.poll(async () => {
    const current = await get<PlanetDetail>(path);
    return yardVisits.filter(({ key }) => !current.orders?.some(o =>
      o.subject?.hostId === host(key) && o.kind === kinds[key] && o.state === 'running' && o.doneMs > 0
    )).map(v => v.key);
  }, { timeout: 12_000 }).toEqual([]);
  const busy = await read();
  const fitted: Record<YardKey, YardFit> = {
    shipyard: { engine: 'cold', part: { kind: 'hull', category: 'combat', size: 'm' } },
    military_district: { part: { kind: 'unit', key: 'tank_combined', level: 3 } },
    stargate_yard: { part: { kind: 'sector', crystal: CLIMATE_CRYSTAL[busy.climate] } },
    weapon_foundry: { part: { kind: 'weapon', key: 'weapon_l3' } },
  };
  const job = (key: YardKey) => busy.orders!.find(w => w.subject?.hostId === host(key) && w.kind === kinds[key])!;
  for (const { key } of yardVisits) {
    expect(job(key)).toMatchObject({ state: 'running', subject: { store: 'world', hostId: host(key) } });
    keep(busy, key, fitted[key]);
  }
  const remote = await get<PlanetDetail>('/api/planets/' + other.id);
  expect(remote.orders?.some(w => w.kind === 'gate' && w.subject?.hostId)).toBeFalsy();

  // An order remains on its seat when suspended after the first cut.
  const command = (key: YardKey, action: 'suspend' | 'resume') => post(path + '/works/' + job(key).id + '/' + action);
  await command('weapon_foundry', 'suspend');
  const held = await read();
  expect(held.orders!.find(w => w.id === job('weapon_foundry').id)).toMatchObject({ state: 'suspended' });
  keep(held, 'weapon_foundry', fitted.weapon_foundry, 'suspended');
  await command('weapon_foundry', 'resume');
  keep(await read(), 'weapon_foundry', fitted.weapon_foundry);

  for (const { key } of yardVisits) {
    const workforce = site(busy, key).workforce;
    const set = async (count: number) => {
      const result = await request.patch(address(key), { data: { workforce: count } });
      expect(result.ok(), key + ' ' + count).toBe(true);
      const world = await read(), present = site(world, key).workforce;
      // One or two people can retire before the fast-clock read.
      expect(present).toBeGreaterThanOrEqual(Math.max(0, count - (scale === 3600 ? 2 : 0)));
      expect(present).toBeLessThanOrEqual(count);
      return world;
    };
    const empty = await set(0);
    expect(readWorksite(empty, site(empty, key), scale).yard?.stop).toBe('crew');
    keep(empty, key, fitted[key], 'crew');
    keep(await set(workforce), key, fitted[key]);
  }

  // The equipment spindle has its own drive even on a world with no
  // level-three manufacturing plant. Stop only the hull and read both.
  await post(path + '/items', { itemKey: 'cargo_l1', hostId: host('shipyard') });
  const both = { ...fitted.shipyard, article: 'cargo_l1' };
  const together = keep(await read(), 'shipyard', both);
  expect(together.main!.speed).toBeGreaterThan(0);
  expect(together.bench!.speed).toBeGreaterThan(0);
  await command('shipyard', 'suspend');
  const bench = keep(await read(), 'shipyard', both);
  expect(bench.main).toMatchObject({ speed: 0, lock: { stop: 'suspended' } });
  expect(bench.bench!.speed).toBeGreaterThan(0);
  await command('shipyard', 'resume');

  await post(address('shipyard') + '/levelup', { workers: 12 });
  const works = await read(), b = site(works, 'shipyard');
  expect(b).toMatchObject({ level: 1, status: 'constructing', upgradeTo: 2 });
  expect(siteActivity(b, works)).toEqual({ use: 'works', load: 1 });
  expect(readWorksite(works, b, scale).load).toBe(0);
  if (scale === 3600) {
    await expect.poll(async () => site(await get<PlanetDetail>(path), 'shipyard').status, { timeout: 90_000 }).toBe('active');
    const raised = await read();
    expect(site(raised, 'shipyard')).toMatchObject({ level: 2, recipe: 'engine_cold' });
    // The hull and the short accessory can both finish during construction.
    const ours = raised.orders?.filter(w => w.subject?.hostId === b.id) ?? [];
    const hull = ours.some(w => w.kind === 'ship'), accessory = ours.some(w => w.subject!.name === 'cargo_l1');
    keep(raised, 'shipyard', { ...(hull ? fitted.shipyard : { engine: 'cold' as const }),
      ...(accessory && { article: 'cargo_l1' }) }, hull || accessory ? undefined : 'order');
  }

  const results = [];
  for (const { world, key, active } of readings) {
    const sky = skies.get(world)!, b = site(world, key);
    const row = await sectionReading(world, b, scale, sky.skies[world.id]!);
    expect(row).toMatchObject({
      mechanism: mechanisms[key], equipped: true, match: { copy: false }, faults: [],
      inspection: row.load, shaft: row.load, held: true, mapHeld: true, voiced: active,
      working: active, mapWorking: active, machineLights: active, mapLights: active,
    });
    const parts = yardParts(key, b.level, b.recipe, row.yard!.fit);
    expect(parts).toContain(key === 'shipyard' && b.level === 2 ? 'plateStand' : yardVisits.find(v => v.key === key)!.list);
    const reasons = (['en', 'fr'] as const).map(lang => yardReason(lang, row.yard!));
    results.push({ ...row, parts, reasons, workers: b.workforce, atMs: world.serverNowMs, skyAtMs: sky.atMs });
  }
  await info.attach('yard-readings.json', { body: JSON.stringify({ scale, results }, null, 2), contentType: 'application/json' });
});
