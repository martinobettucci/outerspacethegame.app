/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** Service integration, separate from the input-only film. Use the same
 * freshly seeded proof fixture, once at each of the two game speeds. */
import { expect, test } from '@playwright/test';
import type { Me, PlanetDetail } from '../client/src/api';
import { BuildingDrives } from '../client/src/scenes/three/architecture/buildingDrive';
import { localIndustry } from '../client/src/audio/locations';
import { hearing } from '../client/src/audio/listeningDesk';
import { WorkLens } from '../client/src/scenes/three/worksite/workLens';
import { monitorMix } from '../client/src/scenes/three/worksite/microphone';
import { siteActivity } from '../client/src/scenes/three/siteActivity';
import { mechanismFor, readWorksite } from '../client/src/scenes/three/worksite/site';

test('The saved crew and rate drive the same water plant on the colony and the site camera', async ({ request }, info) => {
  const login = await request.post('/api/auth/login', {
    data: { email: 'demo@atg.local', password: 'demo-password-1' },
  });
  expect(login.ok()).toBe(true);
  const me: Me = await (await request.get('/api/me')).json();
  expect([1, 3600]).toContain(me.timeScale);
  expect(me.timeScale).toBe(Number(process.env.TIME_SCALE));
  const read = async (id: string): Promise<PlanetDetail> => {
    const response = await request.get('/api/planets/' + id);
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const worlds = await Promise.all(me.planets.map(p => read(p.id)));
  const prepared = worlds.filter(p => p.buildings.some(b => b.key === 'waterworks'));
  expect(prepared).toHaveLength(1);
  const home = prepared[0]!;
  const ordered = (world: PlanetDetail) => [...world.buildings].sort((a, b) => a.level - b.level);
  const line = ordered(home);
  expect(line.map(b => [b.key, b.level, b.recipe, b.workforce, b.runPct])).toEqual([
    ['waterworks', 1, 'water', 20, 100],
    ['waterworks', 2, 'water', 48, 100],
    ['waterworks', 3, 'heavy_water', 100, 100],
  ]);
  const target = line[2]!, motors = new BuildingDrives(home.id);
  motors.reconcile(home.buildings, home.tiles);
  const motor = motors.get(target.id)!;
  const evidence: unknown[] = [];
  const lens = new WorkLens(.85, .8);
  lens.resize(900, 600);
  let time = 0;
  function verify(planet: PlanetDetail, workers: number, rate: number) {
    const plants = ordered(planet);
    expect(plants.map(b => b.id)).toEqual(line.map(b => b.id));
    expect(plants[2]).toMatchObject({ workforce: workers, runPct: rate, recipe: 'heavy_water' });
    motors.reconcile(planet.buildings, planet.tiles);
    for (const b of plants) {
      const running = b.id !== target.id || (workers > 0 && rate > 0);
      const plot = siteActivity(b, planet);
      const site = readWorksite(planet, b, me.timeScale, motors);
      expect(mechanismFor(b)).toBe('waterStation');
      expect(site.load).toBe(plot.load);
      // The heavy water line and the two views stop together when the team leaves.
      expect((b.effBatchesPerDay ?? 0) > 0).toBe(running);
      if (b.id === target.id && workers === 0)
        expect(b).toMatchObject({ limiting: 'no_team', workforceU: 0, effBatchesPerDay: 0 });
      expect(plot.load > 0).toBe(running);
      const drive = site.drives!.get(b.id)!;
      if (b.id === target.id) expect(drive).toBe(motor);
      drive.sample(time, plot.load, false);
      drive.sample(time + 1, site.load, false);
      expect(drive.activity).toBe(site.load);
      const map = localIndustry(planet, plants.map(() => ({ x: 1, y: 1, top: 0 })),
        2, 2, b.id, planet.serverNowMs, me.timeScale, id => motors.get(id),
        { zoom: 4, project: (_i, x, y) => ({ x: 1 + x, y: 1 - y }) });
      const inPlot = map.sources.filter(p => p.id.startsWith(b.id + '.'));
      const close = monitorMix(site, lens, planet.serverNowMs, drive);
      const heard = hearing(close.points, close.zoom, new Set(), true).voices;
      expect(heard.length > 0).toBe(running);
      const front = close.points.filter(p => p.id !== b.id);
      for (const parts of [inPlot, front]) {
        expect(parts.some(p => p.clip === 'channel')).toBe(running);
        expect(parts.some(p => p.clip === 'return')).toBe(running && b.recipe === 'heavy_water');
        expect(parts.filter(p => p.clip === 'fan')).toHaveLength(running ? 2 : 0);
        expect(parts.every(p => p.motor === drive.activity && p.power > 0)).toBe(true);
        if (!running) expect(parts).toEqual([]);
      }
      const strikes = map.contacts.filter(p => p.id.startsWith(b.id + '.'));
      const pins = (p: typeof strikes) => p.map(v => [v.hit, v.seconds, v.mark]);
      expect(pins(strikes)).toEqual(pins(close.contacts));
      expect(strikes).toHaveLength(running ? 3 : 0);
      evidence.push({ level: b.level, rate, workers, load: drive.activity, contacts: pins(strikes),
        plot: inPlot.map(p => p.id), inspection: front.map(p => p.id), heard: heard.map(p => p.id) });
    }
    time++;
  }
  verify(home, target.workforce, target.runPct);
  let workforce = target.workforce, runPct = target.runPct;
  for (const data of [{ workforce: 0 }, { workforce: target.workforce }, { runPct: 0 }, { runPct: target.runPct }]) {
    workforce = data.workforce ?? workforce;
    runPct = data.runPct ?? runPct;
    const saved = await request.patch('/api/planets/' + home.id + '/buildings/' + target.id, { data });
    expect(saved.ok()).toBe(true);
    verify(await read(home.id), workforce, runPct);
  }
  await info.attach('water-' + me.timeScale + '.json', {
    contentType: 'application/json', body: JSON.stringify(evidence),
  });
});
