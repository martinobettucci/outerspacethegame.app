/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** Separate from the filmed journey. Read each answer before doing any
 * geometry work. At ×3600 a game day passes in twenty-four seconds. */
import { expect, test } from '@playwright/test';
import { BUILDINGS, SERVICE_FLOOR, type SkyObservation } from '@atg/shared';
import type { Me, PlanetBuilding, PlanetDetail } from '../client/src/api';
import { machineParts } from '../client/src/audio/machineParts';
import { tradeParts } from '../client/src/i18n/tradeTools';
import { BuildingDrives } from '../client/src/scenes/three/architecture/buildingDrive';
import { sectionReading } from '../client/src/scenes/three/sectionReading';
import { siteActivity } from '../client/src/scenes/three/siteActivity';
import { readWorksite } from '../client/src/scenes/three/worksite/site';
import { isTradeSite, tradeMechanisms, type TradeSite } from '../client/src/tradeSites';
import { tradeVisits } from '../client/studies/yard/tradeTargets';

test('the five stations follow the saved crew, service, prices, medicine and works', async ({ request }, info) => {
  test.setTimeout(300_000);
  async function get<T>(path: string): Promise<T> {
    const reply = await request.get(path);
    expect(reply.ok(), path).toBe(true);
    return reply.json();
  }
  const login = await request.post('/api/auth/login', { data: { email: 'demo@atg.local', password: 'demo-password-1' } });
  expect(login.ok()).toBe(true);
  const me = await get<Me>('/api/me'), scale = me.timeScale;
  expect([1, 3600]).toContain(scale);
  expect(scale).toBe(Number(process.env.TIME_SCALE));
  const worlds: PlanetDetail[] = [];
  for (const { id } of me.planets) {
    const world = await get<PlanetDetail>('/api/planets/' + id);
    if (world.buildings.some(b => b.key === 'lab')) worlds.push(world);
  }
  expect(worlds).toHaveLength(1);
  const home = worlds[0]!, path = '/api/planets/' + home.id;
  const order = home.buildings.filter(b => isTradeSite(b.key)).sort((a, b) => a.tileIndex! - b.tileIndex!);
  expect(order.map(b => [b.key, b.level, b.recipe])).toEqual(tradeVisits.map(v => [v.key, v.level, v.recipe]));
  // Pair the sky with the snapshot it lit. Rendering twenty readings
  // later can cost a whole game day at the faster clock.
  const skies = new Map<PlanetDetail, SkyObservation>();
  async function save(world: PlanetDetail) {
    const sky = await get<SkyObservation>('/api/galaxy/sky?bodyId=' + world.id);
    expect(sky.skies[world.id]).toBeDefined();
    skies.set(world, sky);
    return world;
  }
  await save(home);
  const read = async () => save(await get<PlanetDetail>(path));
  const site = (world: PlanetDetail, key: TradeSite) => world.buildings.find(b => b.key === key)!;
  const address = (key: TradeSite) => path + '/buildings/' + site(home, key).id;
  const readings: { world: PlanetDetail; key: TradeSite; active: boolean }[] = [];
  function keep(world: PlanetDetail, key: TradeSite, active: boolean) {
    const b = site(world, key);
    expect(b.id).toBe(site(home, key).id);
    expect(b.status).toBe('active');
    expect(siteActivity(b, world).load > 0, key).toBe(active);
    if (key === 'lab') expect((b.effBatchesPerDay ?? 0) > 0).toBe(active);
    else {
      expect(b.service).toBeTruthy();
      expect(b.service!.present > 0).toBe(active);
      expect(b.service!.rate).toBeGreaterThanOrEqual(SERVICE_FLOOR);
    }
    readings.push({ world, key, active });
  }
  async function set(key: TradeSite, data: { workforce: number } | { runPct: number }) {
    const result = await request.patch(address(key), { data });
    expect(result.ok(), key + JSON.stringify(data)).toBe(true);
    const world = await read();
    expect(site(world, key)).toMatchObject(data);
    return world;
  }
  async function post(key: TradeSite, action: string, data: object) {
    const result = await request.post(address(key) + '/' + action, { data });
    expect(result.ok(), key + '/' + action).toBe(true);
    return read();
  }
  for (const { key } of tradeVisits) keep(home, key, true);
  // Observe both local selectors through ordinary fixed-price and pool orders.
  const offer = await post('market', 'market-slot', { slotIndex: 0, give: 'ore', get: 'silicon', rate: 1 });
  expect(site(offer, 'market').marketSlots?.[0]).toMatchObject({ give: 'ore', get: 'silicon' });
  const pooled = await post('market', 'amm', { slotIndex: 1, x: 'sulfur', y: 'carbon', depositX: 5, depositY: 5 });
  expect(site(pooled, 'market').marketSlots?.[1]).toMatchObject({ mode: 'amm', pool: { rx: 5, ry: 5 } });
  keep(pooled, 'market', true);
  for (const { key } of tradeVisits) {
    const workforce = site(home, key).workforce;
    const empty = await set(key, { workforce: 0 });
    if (key === 'lab') expect(site(empty, key).limiting).toBe('no_team');
    expect(readWorksite(empty, site(empty, key), scale).unattended).toBe(true);
    keep(empty, key, false);
    keep(await set(key, { workforce }), key, true);
  }
  for (const runPct of [0, 100]) keep(await set('lab', { runPct }), 'lab', runPct > 0);

  // The industrialist starter has its first free change. The new recipe
  // must fit the current line even before a level adds the sample lift.
  const bottles = await post('lab', 'retool', { recipe: 'med_2' });
  expect(site(bottles, 'lab')).toMatchObject({ status: 'active', level: 1, recipe: 'med_2' });
  keep(bottles, 'lab', true);
  const works = await post('lab', 'levelup', { workers: 20 });
  const lab = site(works, 'lab');
  expect(lab).toMatchObject({ level: 1, status: 'constructing', upgradeTo: 2 });
  expect(siteActivity(lab, works)).toEqual({ use: 'works', load: 1 });
  expect(readWorksite(works, lab, scale).load).toBe(0);
  if (scale === 3600) {
    const active = async () => {
      await expect.poll(async () => site(await get<PlanetDetail>(path), 'lab').status, { timeout: 60_000 }).toBe('active');
      return read();
    };
    const raised = await active();
    expect(site(raised, 'lab')).toMatchObject({ level: 2, recipe: 'med_2' });
    keep(raised, 'lab', true);
    const refit = await post('lab', 'retool', { recipe: 'med_3' });
    if (site(refit, 'lab').status === 'retooling') expect(readWorksite(refit, site(refit, 'lab'), scale).load).toBe(0);
    const ready = await active();
    expect(site(ready, 'lab')).toMatchObject({ level: 2, recipe: 'med_3' });
    keep(ready, 'lab', true);
  }

  const results = [];
  for (const { world, key, active } of readings) {
    const sky = skies.get(world)!;
    const b: PlanetBuilding = site(world, key), row = await sectionReading(world, b, scale, sky.skies[world.id]!);
    const speed = key === 'lab' ? Math.sqrt(b.effBatchesPerDay! / BUILDINGS.lab.batchesPerDayByLevel![b.level - 1]!)
      : b.service!.effective ?? b.service!.rate;
    expect(row.load).toBeCloseTo(active ? Math.min(1, speed) : 0, 8);
    expect(row).toMatchObject({
      mechanism: tradeMechanisms[key], equipped: true, match: { copy: false }, faults: [],
      inspection: row.load, shaft: row.load, held: true, mapHeld: true, voiced: active,
      working: active, mapWorking: active, machineLights: active, mapLights: active,
    });
    const drives = new BuildingDrives(home.id);
    drives.observe(world);
    const motor = drives.get(b.id)!;
    motor.sample(0, row.load, false, b);
    motor.sample(1, row.load, false, b);
    if (key === 'market') expect(motor.quotes).toBe(b.marketSlots?.[1] ? 9 : 0);
    const parts = tradeParts(key, b.level, b.recipe)!;
    expect(parts.length).toBeGreaterThan(3);
    const heard = [];
    for (const inspect of [false, true]) {
      const clips = new Set<string>();
      const camera = { inspect, selected: true, detail: 1, project: (x: number, y: number) => ({ x, y }) };
      for (let i = 0; i <= 160; i++) {
        const frame = { ...motor, seconds: motor.seconds + i / 10 };
        for (const v of machineParts(b, frame, camera).sources) if (v.power > 0) clips.add(v.clip);
      }
      expect(clips.size > 0, key).toBe(active);
      heard.push([...clips]);
    }
    results.push({ ...row, parts, heard, quotes: motor.quotes, atMs: world.serverNowMs, skyAtMs: sky.atMs });
  }
  await info.attach('trade-stations-' + scale + '.json', { body: JSON.stringify(results), contentType: 'application/json' });
});
