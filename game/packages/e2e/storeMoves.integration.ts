/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** A new proof/storeMoves.sql seed at each speed. Only the request fixture
 * drives these orders. Nothing in the played journey calls the API. */
import { expect, test } from '@playwright/test';
import { planetItemCapacity } from '@atg/shared';
import type { Me, PlanetDetail, ShipView } from '../client/src/api';
import type { Articles, Call } from '../client/src/scenes/three/architecture/stockReadings';
import { BuildingDrives } from '../client/src/scenes/three/architecture/buildingDrive';
import { siteActivity } from '../client/src/scenes/three/siteActivity';
import { mechanismFor, readWorksite } from '../client/src/scenes/three/worksite/site';
import { siteVoices } from '../client/src/audio/locations';

const byPlot = (world: PlanetDetail) => [...world.buildings].sort((a,b) => a.tileIndex! - b.tileIndex!);
const point = { x: 0, y: 0, selected: true };
const itemKey = 'cargo_netting', amount = 2;

test('Occupied homes, real cargo in both directions and a saved crew stop', async ({ request }, info) => {
  const login = await request.post('/api/auth/login', {
    data: { email: 'demo@atg.local', password: 'demo-password-1' },
  });
  expect(login.ok()).toBe(true);
  async function get<T>(path: string): Promise<T> {
    const response = await request.get('/api/' + path);
    expect(response.ok(), path + ' ' + response.status()).toBe(true);
    return response.json();
  }
  const me = await get<Me>('me');
  expect([1, 3600]).toContain(me.timeScale);
  expect(me.timeScale).toBe(Number(process.env.TIME_SCALE));
  const worlds = await Promise.all(me.planets.map(p => get<PlanetDetail>('planets/' + p.id)));
  const prepared = worlds.filter(p => p.buildings.filter(b => b.key === 'depot').length === 3);
  expect(prepared).toHaveLength(1);
  const home = prepared[0]!, initial = byPlot(home), path = 'planets/' + home.id;
  expect(initial.map(b => [mechanismFor(b), b.level])).toEqual(
    ['homeStation', 'supplySilo', 'itemStation'].flatMap(label => [1, 2, 3].map(level => [label, level])));
  const fleet = await get<{ ships: ShipView[] }>('fleet');
  const ship = fleet.ships.find(s => s.dockedBodyId === home.id && s.issuedName === 'hauler')!;
  expect(ship).toMatchObject({ hullCategory: 'cargo', status: 'docked', cargo: {}, itemCargo: [] });
  const berth = '/api/ships/' + ship.id;
  const drives = new BuildingDrives(home.id);
  const evidence: unknown[] = [];
  let tick = 0;
  drives.observe(home);
  const bearings = initial.map(b => drives.get(b.id)!);
  expect(new Set(bearings.slice(0, 3).map(m => m.phase)).size).toBeGreaterThan(1);

  async function check(action: string, world: PlanetDetail, expected?: Call, idle?: number) {
    const goods = await get<Articles>(path + '/items');
    const sites = byPlot(world);
    expect(world.population).toBeGreaterThan(0);
    expect(world.storageUsedT).toBeLessThan(world.storageCapT);
    expect(goods.capacity).toBe(planetItemCapacity([1, 2, 3]));
    expect(goods.privateFree).toBeGreaterThan(0);
    expect(goods.fabricating).toEqual([]);
    expect(sites.map(b => b.id)).toEqual(initial.map(b => b.id));
    drives.observe(world);
    drives.articles(goods);
    const calls: Call[] = [];
    const readings = sites.map((b, i) => {
      const plot = siteActivity(b, world), site = readWorksite(world, b, me.timeScale, drives);
      expect(site.load).toBe(plot.load);
      const motor = site.drives!.get(b.id)!;
      expect(motor).toBe(bearings[i]);
      const home = b.key === 'residential';
      if (home) {
        expect(b.workforce).toBe(0);
        expect(plot.load).toBeCloseTo(Math.sqrt(Math.min(1, world.population / world.popCap)), 6);
      } else {
        expect(site.load > 0).toBe(b.workforce > 0);
        expect(motor.store).toBeDefined();
        if (b.key === 'warehouse') expect(motor.store!.levels.items).toBeCloseTo(goods.items[0]!.count / goods.capacity, 6);
        else expect(['solid', 'liquid', 'gas'].every(k => motor.store!.levels[k as 'solid'|'liquid'|'gas'] > 0)).toBe(true);
      }
      motor.sample(tick, plot.load, false, b);
      const view = motor.sample(tick + 1, site.load, false, b);
      const call = view.store?.call;
      if (call) calls.push(call);
      const source = siteVoices(b, site.staffed, site.load, false, point, point,
        world.serverNowMs, me.timeScale, motor).sources.find(s => s.id === b.id)!;
      expect(source.clip).toBe(b.key);
      expect(source.power > 0, action + ' plot ' + i).toBe(home || !!call);
      expect(source.motor).toBe(motor.activity);
      if (!home && (b.workforce === 0 || idle === i)) {
        expect(call).toBeUndefined();
        expect(motor.activity).toBe(0);
      }
      return { plot: i, crew: b.workforce, demand: plot.load, power: source.power,
        levels: view.store?.levels, call };
    });
    if (expected) {
      expect(calls.filter(c => (c.kind === 'items') === (expected.kind === 'items'))).toEqual([expected]);
      const receiver = readings[expected.kind === 'items' ? 8 : 5]!;
      expect(receiver.call).toEqual(expected);
      expect(receiver.power).toBeGreaterThan(0);
    }
    expect(calls.filter(c => c.kind !== 'items').length).toBeLessThanOrEqual(1);
    expect(calls.filter(c => c.kind === 'items').length).toBeLessThanOrEqual(1);
    evidence.push({ action, at: world.serverNowMs, population: world.population, goods: goods.items, readings });
    // Drain the finite calls without observing any new balances. This is
    // the same visible clock at either simulation speed.
    tick++;
    for (let count = 0; count < 180 && bearings.some(m => m.changing); count++) {
      tick++;
      sites.forEach((b, i) => bearings[i]!.sample(tick, readings[i]!.demand, false, b));
    }
    for (const motor of bearings.slice(3)) {
      expect(motor.activity).toBe(0);
      expect(motor.store!.busy).toBe(false);
    }
    return { goods, calls };
  }

  const first = await check('opening balances', home);
  expect(first.goods.items).toEqual([{ itemKey, count: 225 }]);
  expect(first.calls).toEqual([]);
  expect(initial.map(b => b.workforce)).toEqual([0, 0, 0, 0, 0, 10, 0, 0, 20]);
  for (const [resource, kind] of [['ore', 'solid'], ['heavy_water', 'liquid'], ['hydrogen', 'gas']] as const) {
    const balance = home.stock[resource]!.amount;
    for (const direction of ['load', 'unload'] as const) {
      const loading = direction === 'load';
      const response = await request.post(berth + '/cargo', { data: { direction, resource, tons: amount } });
      expect(response.ok()).toBe(true);
      const result = await response.json();
      expect(result.cargo[resource] ?? 0).toBe(loading ? amount : 0);
      const world = await get<PlanetDetail>(path);
      expect(world.stock[resource]!.amount).toBeCloseTo(balance - (loading ? amount : 0), 2);
      await check(direction + ' ' + resource, world, { kind, sign: loading ? -1 : 1 });
    }
  }
  async function moveItem(loading: boolean, staffed = true) {
    const direction = loading ? 'load' : 'unload';
    const response = await request.post(berth + '/item-cargo', { data: { direction, itemKey } });
    expect(response.ok()).toBe(true);
    expect((await response.json()).itemCargo).toEqual(loading ? [itemKey] : []);
    const { goods } = await check(direction + ' item', await get<PlanetDetail>(path),
      staffed ? { kind: 'items', sign: loading ? -1 : 1 } : undefined, staffed ? undefined : 8);
    expect(goods.items).toEqual([{ itemKey, count: loading ? 224 : 225 }]);
    expect(goods.privateFree).toBe(first.goods.privateFree + Number(loading));
  }
  await moveItem(true);
  await moveItem(false);

  async function post(plot: number, workforce: number) {
    const response = await request.patch('/api/' + path + '/buildings/' + initial[plot]!.id, { data: { workforce } });
    expect(response.ok()).toBe(true);
    const world = await get<PlanetDetail>(path);
    expect(byPlot(world)[plot]!.workforce).toBe(workforce);
    await check('post ' + workforce + ' on ' + plot, world, undefined, plot);
  }
  await post(8, 0);
  await moveItem(true, false);
  await post(8, initial[8]!.workforce);
  await moveItem(false);
  await post(5, 0);
  await post(5, initial[5]!.workforce);
  await info.attach('stores-' + me.timeScale + '.json', {
    contentType: 'application/json', body: JSON.stringify(evidence),
  });
});
