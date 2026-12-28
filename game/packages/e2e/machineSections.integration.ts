/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** Separate from the films. Read the actual colony, sky, active lines
 * and saved production orders on a fresh proof world at each speed. */
import { expect, test, type APIRequestContext, type TestInfo } from '@playwright/test';
import { GENERATOR_KEYS, isGenerator, type SkyObservation } from '@atg/shared';
import type { Me, PlanetBuilding, PlanetDetail } from '../client/src/api';
import { sectionReading } from '../client/src/scenes/three/sectionReading';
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
  async function inspect(world: PlanetDetail, b: PlanetBuilding, active: boolean) {
    const sky = (await get<SkyObservation>('galaxy/sky?bodyId=' + world.id)).skies[world.id];
    expect(sky).toBeDefined();
    const row = await sectionReading(world, b, me.timeScale, sky!);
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
  return { home, order, inspect, switchRun, middleBed, record };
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
