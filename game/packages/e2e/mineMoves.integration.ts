/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §23 | docs/AUDIO_PLAN.md §15 */
/** @verifies docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §23 | docs/AUDIO_PLAN.md §15 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** Run against proof/mineMoves.sql on a fresh world at each clock speed.
 * The service test takes the request fixture only. No played order lives here. */
import { expect, test } from '@playwright/test';
import { GENERIC_MINE, industryEfficiency, storageBrake, type FoodId } from '@atg/shared';
import type { Me, PlanetBuilding, PlanetDetail } from '../client/src/api';
import { BuildingDrives } from '../client/src/scenes/three/architecture/buildingDrive';
import { siteActivity } from '../client/src/scenes/three/siteActivity';
import { mechanismFor, readWorksite } from '../client/src/scenes/three/worksite/site';
import { siteVoices } from '../client/src/audio/locations';
import { hearing } from '../client/src/audio/listeningDesk';
import { WorkLens } from '../client/src/scenes/three/worksite/workLens';
import { monitorMix } from '../client/src/scenes/three/worksite/microphone';

const plans = [
  ['pitHoist', 1, 'extract:carbon'], ['pitHoist', 2, 'extract:lithium'], ['pitHoist', 3, 'extract:ore'],
  ['ionWell', 1, 'extract:hydrogen'], ['ionWell', 2, 'extract:oxygen'], ['ionWell', 3, 'extract:deuterium'],
  ['traceSeparator', GENERIC_MINE.level, GENERIC_MINE.recipe],
  ['glassOrchard', 1, 'food_1'], ['glassOrchard', 2, 'food_1'], ['glassOrchard', 3, 'food_1'],
  ['pitHoist', 1, 'extract:gold'],
] as const;
const byPlot = (planet: PlanetDetail) => [...planet.buildings].sort((a,b) => a.tileIndex! - b.tileIndex!);
const point = { x: 0, y: 0, selected: true };

test('Saved production, stops and line changes reach both views and the listener', async ({ request }, info) => {
  const login = await request.post('/api/auth/login', {
    data: { email: 'demo@atg.local', password: 'demo-password-1' },
  });
  expect(login.ok()).toBe(true);
  const me: Me = await (await request.get('/api/me')).json();
  expect([1, 3600]).toContain(me.timeScale);
  expect(me.timeScale).toBe(Number(process.env.TIME_SCALE));
  async function read(id: string): Promise<PlanetDetail> {
    const response = await request.get('/api/planets/' + id);
    expect(response.ok()).toBe(true);
    return response.json();
  }
  const worlds = await Promise.all(me.planets.map(p => read(p.id)));
  const prepared = worlds.filter(p => p.buildings.some(b => b.recipe === GENERIC_MINE.recipe));
  expect(prepared).toHaveLength(1);
  const home = prepared[0]!, initial = byPlot(home);
  expect(initial.map(b => [mechanismFor(b), b.level, b.recipe])).toEqual(plans);
  expect(initial.slice(7, 10).map(f => f.lines!.map(l => l.recipe))).toEqual([
    ['food_1'], ['food_1', 'food_2'], ['food_1', 'food_2', 'food_3'],
  ]);
  expect(initial[6]!.workforce).toBeGreaterThan(0);
  expect(initial[10]!.limiting).toBe('deposit_dry');
  const motors = new BuildingDrives(home.id);
  motors.reconcile(initial, home.tiles);
  const bearings = initial.map(b => motors.get(b.id)!);
  const evidence: unknown[] = [];
  const lens = new WorkLens(.85, .8);
  lens.select('machine');
  lens.resize(900, 600);
  const camera = { inspect: false, selected: true, detail: 1, project: (x: number, y: number) => ({ x, y }) };
  let time = 0;
  function verify(planet: PlanetDetail, action: string) {
    const plants = byPlot(planet);
    expect(plants.map(b => b.id)).toEqual(initial.map(b => b.id));
    motors.reconcile(plants, planet.tiles);
    const readings = plants.map((b, i) => {
      const rate = b.effBatchesPerDay ?? 0, separator = b.recipe === GENERIC_MINE.recipe;
      const active = b.runPct > 0 && b.workforce > 0 && i !== 10;
      const plot = siteActivity(b, planet), site = readWorksite(planet, b, me.timeScale, motors);
      expect(mechanismFor(b)).toBe(plans[i]![0]);
      expect(rate > 0, action + ' rate on ' + i).toBe(active);
      if (!b.workforce)
        expect(b).toMatchObject({ limiting: 'no_team', workforceU: 0, effBatchesPerDay: 0 });
      expect(plot.load > 0, action + ' power on ' + i).toBe(active);
      expect(site.load).toBe(plot.load);
      const motor = site.drives!.get(b.id)!;
      expect(motor).toBe(bearings[i]);
      motor.sample(time, plot.load, false, b);
      motor.sample(time + 1, site.load, false, b);
      expect(motor.activity).toBe(site.load);
      const sources = siteVoices(b, site.staffed, site.load, false, point, point,
        planet.serverNowMs, me.timeScale, motor, camera).sources;
      const monitor = monitorMix(site, lens, planet.serverNowMs, motor);
      const signature = (points: typeof sources) => points.map(p => [p.id, p.clip, p.power, p.rate, p.weight]);
      expect(signature(monitor.points)).toEqual(signature(sources));
      const audible = hearing(monitor.points, monitor.zoom, new Set(), true).voices;
      expect(audible.length > 0).toBe(active);
      if (!active) expect(monitor.contacts).toEqual([]);
      const details = sources.filter(p => p.clip !== b.key);
      expect(details.length > 0).toBe(active);
      if (active && !b.lines) {
        const tool = separator ? 'separator' : mechanismFor(b) === 'ionWell' ? 'fan' : 'drill';
        expect(details.some(p => p.clip === tool && p.motor === motor.activity)).toBe(true);
      }
      expect(sources.some(p => p.power > 0)).toBe(active);
      if (separator) {
        const daily = GENERIC_MINE.totalPerDay * industryEfficiency(b.workforceU!) * b.runPct / 100 *
          storageBrake(planet.storageU);
        expect(rate).toBe(Math.round(daily * 100) / 100);
        expect(sources.map(p => p.clip)).toEqual(active ? ['mine', 'separator'] : ['mine']);
        expect(motor.activity).toBeCloseTo(Math.sqrt(rate / GENERIC_MINE.totalPerDay), 4);
      }
      if (b.lines) {
        expect(sources.filter(p => p.clip === 'farm')).toHaveLength(b.lines.length);
        const live = b.lines.filter(l => l.on && !l.readyAt).map(l => l.recipe);
        for (const l of b.lines) {
          const running = active && live.includes(l.recipe);
          expect((l.effBatchesPerDay ?? 0) > 0).toBe(running);
          const power = motor.lines![l.recipe]!.activity;
          expect(power > 0).toBe(running);
          const parts = details.filter(p => p.id.startsWith(b.id + '.' + l.recipe + '.'));
          expect(parts.some(p => p.clip === 'irrigation')).toBe(running);
          expect(parts.every(p => p.motor === power && p.power > 0)).toBe(true);
          if (!running) expect(parts).toEqual([]);
          expect(sources.find(s => s.id === b.id + '.' + l.recipe)!.power > 0).toBe(running);
        }
      }
      return { plot: i, recipe: b.recipe, crew: b.workforce, rate, load: plot.load, lines: b.lines,
        parts: signature(details), heard: audible.map(v => v.id) };
    });
    time++;
    evidence.push({ action, readings });
    return plants;
  }
  verify(home, 'start');
  const url = (target: PlanetBuilding) => '/api/planets/' + home.id + '/buildings/' + target.id;
  for (const i of [2, 5, 6, 9]) {
    const target = initial[i]!;
    const orders = [{ runPct: 0 }, { runPct: 100 }];
    const team = [{ workforce: 0 }, { workforce: target.workforce }];
    for (const data of [...team, ...orders]) {
      const saved = await request.patch(url(target), { data });
      expect(saved.ok()).toBe(true);
      const plants = verify(await read(home.id), i + ' ' + JSON.stringify(data));
      expect(plants[i]).toMatchObject(data);
    }
  }
  const farm = initial[9]!;
  for (const on of [false, true]) {
    const response = await request.post(url(farm) + '/lines', { data: { line: 1, on } });
    expect(response.ok()).toBe(true);
    const changed = verify(await read(home.id), 'preserves ' + on)[9]!;
    expect(changed.lines!.map(l => l.on)).toEqual([true, on, true]);
    if (!on) expect(changed.lines![1]!.limiting).toBe('stopped');
    expect(changed.lines![0]!.effBatchesPerDay).toBeCloseTo(changed.effBatchesPerDay! / (on ? 3 : 2), 1);
  }
  // An Industrialist may fit the first change instantly. The next one
  // then has a deadline at either clock speed. The first bed keeps working.
  const other = initial[8]!;
  async function refit(recipe: FoodId) {
    const response = await request.post(url(other) + '/retool', { data: { line: 1, recipe } });
    expect(response.ok()).toBe(true);
    const changed = verify(await read(home.id), 'fit ' + recipe)[8]!;
    expect(changed.lines!.map(l => l.recipe)).toEqual(['food_1', recipe]);
    expect(changed.lines![0]!.effBatchesPerDay).toBeGreaterThan(0);
    return changed.lines![1]!;
  }
  const first = await refit('food_3');
  const pending = first.readyAt ? first : await refit('food_2');
  expect(pending.readyAt).toBeTruthy();
  expect(pending.limiting).toBe('retooling');
  await info.attach('production-' + me.timeScale + '.json', {
    contentType: 'application/json', body: JSON.stringify(evidence),
  });
});
