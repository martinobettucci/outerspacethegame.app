/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import { test, expect } from '@playwright/test';
import { HABITAT, outstanding, refusals, type SkyObservation } from '@atg/shared';
import type { Me, PlanetDetail } from '../client/src/api';
import { civicParts, civicReason } from '../client/src/i18n/civicTools';
import { civicWork, type CivicKey, type CivicStop } from '../client/src/scenes/three/architecture/civicWork';
import { sectionReading } from '../client/src/scenes/three/sectionReading';
import { siteActivity } from '../client/src/scenes/three/siteActivity';
import { mechanisms, readWorksite } from '../client/src/scenes/three/worksite/site';
import { civicVisits, raisedDistrict } from '../client/studies/yard/civicTargets';

test('four councils, six machines and the same stops on both sides of the glass', async ({ request }, info) => {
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
  const me = await get<Me>('/api/me'), scale = me.timeScale;
  expect([1, 3600]).toContain(scale);
  expect(scale).toBe(Number(process.env.TIME_SCALE));
  const path = (id: string) => '/api/planets/' + id;
  const skies = new Map<PlanetDetail, SkyObservation>();
  async function read(id: string) {
    const world = await get<PlanetDetail>(path(id));
    const sky = await get<SkyObservation>('/api/galaxy/sky?bodyId=' + id);
    expect(sky.skies[id]).toBeDefined();
    skies.set(world, sky);
    return world;
  }
  const career = new Map<string, PlanetDetail>();
  for (const p of me.planets) {
    const w = await read(p.id);
    career.set(w.name, w);
  }
  expect(career.size).toBe(4);
  const visit = (key: CivicKey) => civicVisits.find(v => v.key === key)!;
  const home = (key: CivicKey) => career.get(visit(key).world)!;
  const site = (world: PlanetDetail, key: CivicKey) => world.buildings.find(b => b.key === key)!;
  const address = (key: CivicKey) => path(home(key).id) + '/buildings/' + site(home(key), key).id;
  const readings: { world: PlanetDetail; key: CivicKey; stop?: CivicStop }[] = [];
  function keep(world: PlanetDetail, key: CivicKey, stop?: CivicStop) {
    const b = site(world, key), work = civicWork(b, world);
    expect(b.status, key).toBe('active');
    expect(b.id).toBe(site(home(key), key).id);
    expect(work.stop, key).toBe(stop);
    expect(work.load > 0, key).toBe(!stop);
    expect(siteActivity(b, world).load).toBe(work.load);
    expect(readWorksite(world, b, scale).civic?.stop).toBe(stop);
    readings.push({ world, key, stop });
    return work;
  }
  const yard = 'artificial_planet_yard', air = 'terraformer', district = 'diplomatic_district';
  for (const { key, level } of civicVisits) {
    const w = home(key), b = site(w,key);
    expect(w.tech.maskAllowed).toContain(key);
    expect(b.level).toBe(level);
    if (key === 'artificial_land') {
      expect(w.land).toMatchObject({ buildingId: b.id, powered: true, plots: level });
      expect(b.workforce).toBe(0);
    }
    const work = keep(w,key,key === air ? 'cycle' : key === yard ? 'hull' : undefined);
    expect(work.piece).toBeUndefined();
  }

  // A partial receipt does not put a hull on the bed. The service alone
  // assigns the host, the next fitting point and the time of each order.
  async function fund(w: PlanetDetail, first = false) {
    const h = w.orbital!.hull;
    await post(path(w.id) + '/orbital-delivery', {
      id: h.id, buildingId: site(w,yard).id, revision: h.revision, total: h.total,
      delivery: first ? { steel: 1, cells: 0, crystal: 0, cores: 0 } : outstanding(h),
    });
    return read(w.id);
  }
  const paid = await fund(home(yard), true);
  expect(paid.orbital!.hull.startedAt).toBeNull();
  expect(keep(paid,yard,'hull').piece).toBeUndefined();
  const building = await fund(paid);
  const job = (w: PlanetDetail) => w.orders?.find(o => o.kind === 'habitat' && o.subject?.hostId === site(w,yard).id);
  const completed = (w: PlanetDetail) => {
    const h = w.orbital!.hull;
    expect(scale).toBe(3600);
    expect(job(w)).toBeUndefined();
    expect(h.assembling).toBeFalsy();
    expect(h.startedAt).toBeTruthy();
    expect(h.readyAt && Date.parse(h.readyAt) <= w.serverNowMs).toBe(true);
    expect(keep(w,yard,'hull').piece).toBeUndefined();
  };
  function assembling(w: PlanetDetail) {
    const order = job(w);
    if (!order) return completed(w);
    expect(order.subject).toMatchObject({ store: 'world', parts: { total: HABITAT.price.cores } });
    expect(w.orbital!.hull.assembling).toBe(true);
    const parts = order.subject!.parts!;
    if (order.doneMs >= order.totalMs && parts.fitted === parts.total) {
      expect(scale).toBe(3600);
      expect(keep(w,yard,'hull').piece).toBeUndefined();
      return;
    }
    const stop = parts.waiting ? 'core' : order.waitingFor.length ? 'goods' : undefined;
    if (stop) expect(scale).toBe(3600);
    const state = keep(w,yard,stop);
    expect(state.cores).toBe(parts.fitted);
    if (order.doneMs || !stop) expect(state.piece).toBeDefined();
  }
  assembling(building);
  const line = job(building);
  if (line?.state === 'running') {
    const command = path(paid.id) + '/works/' + line.id;
    const pause = await request.post(command + '/suspend');
    const held = await read(paid.id);
    if (!pause.ok()) {
      // Work can close between the reading and the command. No other
      // refusal, missing order or projected delivery is a success.
      expect(pause.status()).toBe(409);
      expect(await pause.json()).toMatchObject({
        error: 'not_available', detail: { key: refusals.notices.worksAlreadyFinished.key },
      });
      completed(held);
    } else {
      expect(job(held)?.state).toBe('suspended');
      const frame = keep(held,yard,'suspended');
      if (job(held)!.doneMs > 0) expect(frame.piece).toBeDefined();
      await post(command + '/resume');
      assembling(await read(paid.id));
    }
  }
  const atmosphere = home(air);
  await post(path(atmosphere.id) + '/terraform', { buildingId: site(atmosphere,air).id, grade: atmosphere.quality });
  function climate(w: PlanetDetail) {
    if (w.civil.cycle && Date.parse(w.civil.cycle.dueAt) > w.serverNowMs) {
      expect(w.civil.cycle.buildingId).toBe(site(w,air).id);
      expect(keep(w,air).piece).toBe('field');
    } else {
      expect(scale).toBe(3600);
      if (!w.civil.cycle) expect(w.quality).toBe('B');
      expect(keep(w,air,'cycle').piece).toBeUndefined();
    }
  }
  climate(await read(atmosphere.id));
  for (const { key } of civicVisits) {
    if (key === 'artificial_land') continue;
    const w = home(key), workers = site(w,key).workforce;
    const set = async (count: number) => {
      const reply = await request.patch(address(key), { data: { workforce: count } });
      expect(reply.ok(), key + ' ' + count).toBe(true);
      const current = await read(w.id), present = site(current,key).workforce;
      if (!count) expect(present).toBe(0);
      else {
        expect(present).toBeGreaterThan(0);
        expect(present).toBeLessThanOrEqual(count);
      }
      return current;
    };
    const away = await set(0);
    keep(away,key,'crew');
    if (key === 'casino') keep(away,'artificial_land');
    const restored = await set(workers);
    if (key === yard) assembling(restored);
    else if (key === air) climate(restored);
    else keep(restored,key);
  }
  // Accept a returned building only when the changed level proves the
  // work finished. Save the active readings before the mesh checks.
  await post(address(district) + '/levelup', { workers: 12 });
  const id = home(district).id, works = await read(id), base = site(works,district);
  if (base.status === 'constructing') {
    expect(base).toMatchObject({ level: 1, upgradeTo: 2 });
    expect(siteActivity(base,works)).toEqual({ use: 'works', load: 1 });
    expect(readWorksite(works,base,scale).load).toBe(0);
  } else {
    expect(scale).toBe(3600);
    expect(base).toMatchObject({ status: 'active', level: 2 });
  }
  if (scale === 3600) {
    await expect.poll(async () => site(await get<PlanetDetail>(path(id)),district).status,
      { timeout: 90_000 }).toBe('active');
    const raised = await read(id);
    expect(site(raised,district).level).toBe(raisedDistrict.level);
    keep(raised,district);
  }

  const results = [];
  for (const { world, key, stop } of readings) {
    const b = site(world,key), sky = skies.get(world)!, light = sky.skies[world.id]!;
    const row = await sectionReading(world,b,scale,light);
    const active = !stop, calm = key === district && b.level === 1 && !light.wind.speed;
    expect(row).toMatchObject({
      mechanism: mechanisms[key], equipped: true, match: { copy: false }, faults: [],
      inspection: row.load, shaft: row.load, held: true, mapHeld: true, voiced: active,
      working: active, mapWorking: active && !calm, machineLights: active, mapLights: active,
    });
    if (!active) expect(row.sounds).toEqual([]);
    const parts = civicParts(key,b.level,row.civic)!;
    expect(parts).toContain(key === district && b.level === 2 ? raisedDistrict.list : visit(key).list);
    expect(parts.includes('airField')).toBe(row.civic?.piece === 'field');
    expect(parts.includes('hullFrame')).toBe(key === yard && !!row.civic?.piece);
    expect(parts.includes('hullCores')).toBe(!!row.civic?.cores);
    const reasons = (['en','fr'] as const).map(lang => civicReason(lang,row.civic!));
    results.push({ ...row, world: world.name, workers: b.workforce, parts, reasons, atMs: world.serverNowMs, skyAtMs: sky.atMs });
  }
  await info.attach('civic-readings.json', { body: JSON.stringify({ scale, results }, null, 2), contentType: 'application/json' });
});
