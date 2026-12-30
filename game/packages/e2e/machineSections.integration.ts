/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** Separate from the films. Read the actual colony, sky, active lines
 * and saved production orders on a fresh proof world at each speed. */
import { expect, test, type APIRequestContext, type TestInfo } from '@playwright/test';
import { GENERATOR_KEYS, isGenerator, type SkyObservation } from '@atg/shared';
import type { Me, PlanetBuilding, PlanetDetail, ShipView } from '../client/src/api';
import { colonyCraft, type ColonyCraft } from '../client/src/scenes/colonyCraft';
import { flightVisits } from '../client/studies/yard/flightTargets';
import { isFlight } from '../client/src/scenes/three/architecture/flightService';
import { machineParts } from '../client/src/audio/machineParts';
import { sectionReading } from '../client/src/scenes/three/sectionReading';
import { BuildingDrives } from '../client/src/scenes/three/architecture/buildingDrive';
import { isFactory } from '../client/src/scenes/three/colonyModels';
import { siteActivity } from '../client/src/scenes/three/siteActivity';
import { readWorksite } from '../client/src/scenes/three/worksite/site';
import { factoryVisits } from '../client/studies/yard/factoryTargets';
import { visits } from '../client/studies/yard/plantTargets';

type Reading = Awaited<ReturnType<typeof sectionReading>>;

async function colony(request: APIRequestContext, info: TestInfo, email: string, password: string,
  select: (b: PlanetBuilding) => boolean) {
  const login = await request.post('/api/auth/login', { data: { email, password } });
  expect(login.ok()).toBe(true);
  async function get<T>(path: string): Promise<T> {
    const response = await request.get('/api/' + path);
    expect(response.ok(), path).toBe(true);
    return response.json();
  }
  const me = await get<Me>('me');
  expect([1, 3600]).toContain(me.timeScale);
  expect(me.timeScale).toBe(Number(process.env.TIME_SCALE));
  const worlds: PlanetDetail[] = [];
  for (const { id } of me.planets) {
    const world = await get<PlanetDetail>('planets/' + id);
    if (world.buildings.some(select)) worlds.push(world);
  }
  expect(worlds).toHaveLength(1);
  const home = worlds[0]!, path = 'planets/' + home.id;
  const order = home.buildings.filter(select).sort((a, b) => a.tileIndex! - b.tileIndex!);
  const rows: Reading[] = [];
  async function inspect(world: PlanetDetail, b: PlanetBuilding, active: boolean, craft?: ColonyCraft) {
    const sky = (await get<SkyObservation>('galaxy/sky?bodyId=' + world.id)).skies[world.id];
    expect(sky).toBeDefined();
    const row = await sectionReading(world, b, me.timeScale, sky!, craft);
    expect(row.load > 0, row.mechanism).toBe(active);
    expect(row).toMatchObject({
      match: { copy: false }, faults: [], equipped: true, inspection: row.load, shaft: row.load,
      working: active, held: true, mapHeld: true, mapLights: active, machineLights: active, voiced: active,
      // Under a single sky observation the solar table holds its aim.
      mapWorking: active && b.key !== 'solar_field',
    });
    if (b.lines) expect(row.lines).toEqual(b.lines.map(l => {
      const runs = active && l.on && !l.readyAt;
      return { food: l.recipe, working: runs, mapWorking: runs, voiced: runs };
    }));
    rows.push(row);
    return row;
  }
  const switchRun = async (id: string, runPct: 0 | 100) => {
    const save = await request.patch('/api/' + path + '/buildings/' + id, { data: { runPct } });
    expect(save.ok()).toBe(true);
    const world = await get<PlanetDetail>(path);
    const b = world.buildings.find(plot => plot.id === id)!;
    expect(b.runPct).toBe(runPct);
    const row = await inspect(world, b, runPct > 0);
    if (isGenerator(b.key)) {
      const meter = world.power!.sites.find(p => p.buildingId === id)!;
      expect(meter.stop).toBe(runPct ? null : 'paused');
      expect(row.load).toBe(runPct ? meter.reading.reasons.factor : 0);
    } else expect((b.effBatchesPerDay ?? 0) > 0).toBe(runPct > 0);
  };
  const middleBed = async (id: string, on: boolean) => {
    const save = await request.post('/api/' + path + '/buildings/' + id + '/lines', { data: { line: 1, on } });
    expect(save.ok()).toBe(true);
    const world = await get<PlanetDetail>(path);
    const b = world.buildings.find(plot => plot.id === id)!;
    expect(b.lines!.map(l => l.on)).toEqual([true, on, true]);
    expect(b.lines!.map(l => (l.effBatchesPerDay ?? 0) > 0)).toEqual([true, on, true]);
    await inspect(world, b, true);
  };
  const record = () => info.attach('sections-' + me.timeScale + '.json', {
    body: JSON.stringify(rows), contentType: 'application/json',
  });
  const fleet = async () => (await get<{ ships: ShipView[] }>('fleet')).ships;
  return { home, order, fleet, inspect, switchRun, middleBed, record, scale: me.timeScale, read: () => get<PlanetDetail>(path), path: '/api/' + path };
}

test('water sections from the three saved pumps', async ({ request }, info) => {
  const { home, order, inspect, switchRun, record } = await colony(request, info,
    'demo@atg.local', 'demo-password-1', b => b.key === 'waterworks');
  expect(order.map(b => [b.level, b.recipe])).toEqual([[1, 'water'], [2, 'water'], [3, 'heavy_water']]);
  for (const b of order) expect((await inspect(home, b, true)).mechanism).toBe('waterStation');
  for (const runPct of [0, 100] as const) await switchRun(order[2]!.id, runPct);
  await record();
});

test('mine sections and crops from the live concessions, trays and exhausted face', async ({ request }, info) => {
  const { home, order, inspect, switchRun, middleBed, record } = await colony(request, info,
    'demo@atg.local', 'demo-password-1', b => b.key === 'farm' || b.key === 'mine');
  expect(order.map(b => [b.level, b.recipe])).toEqual(visits.map(v => [v.level, v.recipe]));
  expect(order.at(-1)!.limiting).toBe('deposit_dry');
  const mechanisms: string[] = [];
  for (const [i, b] of order.entries()) {
    const row = await inspect(home, b, i !== order.length - 1);
    mechanisms.push(row.mechanism);
    if (b.key === 'farm') expect(row.foods).toEqual(['food_1', 'food_2', 'food_3'].slice(0, b.level));
  }
  expect(mechanisms).toEqual(['pitHoist', 'pitHoist', 'pitHoist', 'ionWell', 'ionWell', 'ionWell',
    'traceSeparator', 'glassOrchard', 'glassOrchard', 'glassOrchard', 'pitHoist']);
  for (const b of order.filter(plot => plot.level === 3 && plot.limiting !== 'deposit_dry')) {
    for (const runPct of [0, 100] as const) await switchRun(b.id, runPct);
    if (b.key === 'farm') for (const on of [false, true]) await middleBed(b.id, on);
  }
  await record();
});

for (const [percent, level] of [[10, 1], [90, 2], [50, 3]] as const) {
  test('power sections at level ' + level + ' follow the saved switches', async ({ request }, info) => {
    const { home, order, inspect, switchRun, record } = await colony(request, info,
      'weather-' + percent + '@atg.local', 'OrbitStage-47', b => isGenerator(b.key));
    expect(order.map(b => b.key).sort()).toEqual([...GENERATOR_KEYS].sort());
    for (const b of order) {
      expect(b.level).toBe(level);
      expect(b.workforce).toBe(0);
      const row = await inspect(home, b, true);
      expect(row.mechanism).toBe(b.key === 'solar_field' ? 'sunTracker' : 'windRotor');
      await switchRun(b.id, 0);
      await switchRun(b.id, 100);
    }
    await record();
  });
}

/** At the fast clock a game day lasts 24 seconds. Send every order and keep each
 * answer first. The models are then opened on those saved answers, one by one. */
test('factory sections follow their recipes, crews, orders and works', async ({ request }, info) => {
  test.setTimeout(900_000);
  const { home, order, inspect, record, scale, read, path } = await colony(request, info,
    'demo@atg.local', 'demo-password-1', b => isFactory(b.key));
  expect(order.map(b => [b.key, b.level, b.recipe])).toEqual(factoryVisits.map(v => [v.key, v.level, v.recipe]));
  const seen: [PlanetDetail, PlanetBuilding, boolean][] = [];
  const plant = (world: PlanetDetail, plot: number) => world.buildings.find(b => b.id === order[plot]!.id)!;
  const keep = (world: PlanetDetail, plot: number, active: boolean) => seen.push([world, plant(world, plot), active]);
  const change = async (plot: number, data: { workforce: number } | { runPct: number }) => {
    const save = await request.patch(path + '/buildings/' + order[plot]!.id, { data });
    expect(save.ok(), JSON.stringify(data)).toBe(true);
    const world = await read();
    expect(plant(world, plot)).toMatchObject(data);
    return world;
  };
  for (const [plot, b] of order.entries()) keep(home, plot, b.key !== 'workshop');
  // An empty fixture waits for the first real order.
  const idle = readWorksite(home, order[8]!, scale);
  expect([idle.load, idle.idle]).toEqual([0, 'order']);
  const make = await request.post(path + '/items', { data: { itemKey: 'harvest_rig', hostId: order[8]!.id } });
  expect(make.ok()).toBe(true);
  const busy = await read();
  expect(busy.machining).toHaveLength(1);
  expect(busy.machining![0]).toMatchObject({ kind: 'item', status: 'running', hostId: order[8]!.id });
  const drives = new BuildingDrives(home.id);
  drives.observe(busy);
  expect(drives.get(order[8]!.id)!.job).toBe('item');
  keep(busy, 8, true);
  for (const plot of [1, 3, 5, 7, 8]) {
    const { workforce } = order[plot]!;
    const away = await change(plot, { workforce: 0 });
    if (plot !== 8) expect(plant(away, plot)).toMatchObject({ limiting: 'no_team', effBatchesPerDay: 0 });
    keep(away, plot, false);
    keep(await change(plot, { workforce }), plot, true);
  }
  for (const runPct of [0, 100]) keep(await change(6, { runPct }), 6, runPct > 0);
  // The first smelter stops for its works, then runs again with one more stage.
  const raise = await request.post(path + '/buildings/' + order[0]!.id + '/levelup', { data: { workers: 20 } });
  expect(raise.ok()).toBe(true);
  const works = await read(), site = plant(works, 0);
  expect(site).toMatchObject({ level: 1, status: 'constructing' });
  // Its crew builds, and the machine itself stands still.
  expect(siteActivity(site, works)).toEqual({ use: 'works', load: 1 });
  expect(readWorksite(works, site, scale).load).toBe(0);
  if (scale === 3600) {
    await expect.poll(async () => plant(await read(), 0).status, { timeout: 60_000 }).toBe('active');
    const raised = await read();
    expect(plant(raised, 0)).toMatchObject({ level: 2, recipe: 'steel_l' });
    keep(raised, 0, true);
  }
  const takes = {
    smelter: ['furnace', 'pour', 'rolling'], refinery: ['flare'], crystal_extractor: ['shaker', 'saw'],
    fuelcell_plant: ['transformer', 'press', 'discharge'], workshop: ['arc', 'press'],
  };
  const sounds = [];
  const mechanisms = { smelter: 'castHouse', refinery: 'crystalStills', crystal_extractor: 'gemBench', fuelcell_plant: 'coreHall', workshop: 'repairBay' };
  for (const [world, b, active] of seen) {
    const row = await inspect(world, b, active);
    if (!isFactory(b.key)) continue;
    expect(row.mechanism).toBe(mechanisms[b.key]);
    const bank = new BuildingDrives(world.id);
    bank.observe(world);
    const drive = bank.get(b.id)!;
    drive.sample(0, row.load, false, b);
    drive.sample(2, row.load, false, b);
    expect(drive.activity).toBe(row.load);
    // Inspect the same saved order through one complete turn of the drive.
    // No real-time wait for the slowest crew at either calendar speed.
    for (const inspect of [false, true]) {
      const clips = new Set<string>();
      const camera = { inspect, selected: true, detail: 1, project: (x: number, y: number) => ({ x, y }) };
      for (let i = 0; i <= 160; i++) {
        const parts = machineParts(b, { ...drive, seconds: drive.seconds + i / 10 }, camera);
        for (const v of parts.sources) if (v.power > 0) clips.add(v.clip);
        for (const c of parts.contacts) if (c.mark > 0) clips.add(c.hit);
      }
      expect(clips.size > 0, b.key).toBe(active);
      if (active && b.level === 3) for (const name of takes[b.key]) {
        const sectionOnly = name === 'rolling' || (b.key === 'workshop' && name === 'press');
        expect(clips.has(name), b.key + ' / ' + name).toBe(inspect || !sectionOnly);
      }
      sounds.push({ plot: b.tileIndex, inspect, active, clips: [...clips] });
    }
  }
  await info.attach('factory-sounds-' + scale + '.json', {
    body: JSON.stringify(sounds), contentType: 'application/json',
  });
  await record();
});

test('flight sections follow the local team, berth, equipment order, works and actual probe stock', async ({ request }, info) => {
  test.setTimeout(300_000);
  const { home, fleet, inspect, record, scale, read, path } = await colony(request, info,
    'demo@atg.local', 'demo-password-1', b => isFlight(b.key));
  const ships = await fleet();
  const post = (world: PlanetDetail, key: PlanetBuilding['key']) => world.buildings.find(b => b.key === key)!;
  const visit = async (world: PlanetDetail, key: PlanetBuilding['key'], active = true) => {
    const b = post(world,key);
    const craft = colonyCraft(world, ships);
    const row = await inspect(world, b, active, craft);
    expect(row.flight).toEqual(siteActivity(b, world, craft.plan).flight);
    expect(row.shafts?.grade).toBe(row.flight!.grade);
    if (key === 'spaceport') {
      expect(craft.docked.map(s => s.hullSize)).toEqual(['s']);
      expect(row.flight!.occupied).toBe(1);
      expect(row.shafts!.berths.map(n => n > 0)).toEqual([active,false,false,false,false,false]);
      expect(row.sounds!.filter(s => s.startsWith(b.id + '.berth-'))).toEqual(active ? [b.id + '.berth-0'] : []);
    }
    return row;
  };
  const mechanisms = { spaceport: 'groundHandler', probe_pad: 'probeDispatch', telescope: 'sweepArray', obs_station: 'aimTable' };
  for (const { key,level } of flightVisits) {
    const row = await visit(home,key);
    expect(row.mechanism).toBe(mechanisms[key]);
    expect(row.level).toBe(level);
    if (key === 'probe_pad') expect(row.flight!.grade).toBe(level);
  }
  const port = post(home,'spaceport');
  const make = await request.post(path + '/items', { data: { itemKey: 'docking_clamps', hostId: port.id } });
  expect(make.ok()).toBe(true);
  const busy = await read(), ticket = busy.machining!.find(o => o.hostId === port.id)!;
  expect(ticket).toMatchObject({ kind: 'item', status: 'running', name: 'docking_clamps' });
  expect(siteActivity(post(busy,'spaceport'),busy).flight!.article).toBe(ticket.stepsDone / ticket.stepsTotal);
  expect(siteActivity(post(busy,'obs_station'),busy).flight!.article).toBeUndefined();
  // Save both sides before examining the geometry. A fast world must be
  // free to finish an accessory or a level while the checks are running.
  const states: [PlanetDetail, PlanetBuilding['key'], boolean][] = [[busy,'spaceport',true]];
  for (const { key } of flightVisits) {
    const b = post(home,key);
    for (const workforce of [0,b.workforce]) {
      const save = await request.patch(path + '/buildings/' + b.id, { data: { workforce } });
      expect(save.ok(), key).toBe(true);
      const world = await read(), current = post(world,key);
      // At 24 s a day, a member of the team may retire before the reading.
      expect(current.workforce).toBeLessThanOrEqual(workforce);
      expect(current.workforce).toBeGreaterThanOrEqual(workforce && workforce - (scale === 3600 ? 2 : 0));
      if (!workforce) {
        expect(current.service!.rate).toBeGreaterThan(0);
        expect(readWorksite(world,current,scale).flight!.stop).toBe('crew');
      }
      states.push([world,key,workforce > 0]);
    }
  }
  const lens = post(home,'telescope');
  const raise = await request.post(path + '/buildings/' + lens.id + '/levelup', { data: { workers: 20 } });
  expect(raise.ok()).toBe(true);
  const works = await read(), upgrading = post(works,'telescope');
  expect(upgrading).toMatchObject({ id: lens.id, level: 1, upgradeTo: 2, status: 'constructing' });
  expect(siteActivity(upgrading,works)).toEqual({ use: 'works', load: 1 });
  expect(readWorksite(works,upgrading,scale).load).toBe(0);
  if (scale === 3600) {
    await expect.poll(async () => post(await read(),'telescope').status, { timeout: 90_000 }).toBe('active');
    const raised = await read();
    expect(post(raised,'telescope')).toMatchObject({ id: lens.id, level: 2 });
    states.push([raised,'telescope',true]);
  }

  // The launch stand follows only the orders the live store can pay for.
  // Stop as soon as the server allowance or the first required good runs out.
  let current = await read(), grade = 3;
  const maxOrders = current.probes.capacity;
  for (let i = 0; grade && i < maxOrders; i++) {
    const before = current.probes.built;
    const made = await request.post(path + '/probes', { data: { level: grade } });
    expect(made.ok(), 'probe ' + grade).toBe(true);
    current = await read();
    expect(current.probes.built).toBe(before+1);
    const fixture = readWorksite(current,post(current,'probe_pad'),scale).flight!;
    if (fixture.grade !== grade) states.push([current,'probe_pad',fixture.load > 0]);
    grade = fixture.grade;
  }
  const wait = readWorksite(current,post(current,'probe_pad'),scale).flight!;
  expect(wait.grade).toBe(0);
  expect(['ore','silicon','allowance']).toContain(wait.stop);
  for (const [world,key,active] of states) {
    const row = await visit(world,key,active);
    if (!active) expect(row.sounds).toEqual([]);
  }
  await record();
});
