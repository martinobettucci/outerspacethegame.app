/** @verifies docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 */
/** @verifies docs/BACKLOG.md#O1-45 | docs/AUDIO_PLAN.md §11.2 | docs/DAT.md §14.46 | docs/DESIGN_SYSTEM_APP.md §14.67 | docs/MANUAL_PLAN.md §10.46 */
import { it, expect, vi } from 'vitest';
import { specimen } from '../../../../studies/yard/specimen';
import { ListeningDesk } from '../../../audio/listeningDesk';
import { aimMix } from '../../../audio/aimMix';
import { WorkLens } from './workLens';
import { sitePickup, monitorMix } from './microphone';
const angle = () => {
  const lens = new WorkLens(0.8, 0.75);
  lens.resize(1020, 610);
  return lens;
};
it('puts a selected machine on its projected side, nearer on the machinery shot', () => {
  const site = specimen('spaceport', 'temperate', null, 2, 1),
    lens = angle();
  const solo = () => {
    const { points, zoom } = monitorMix(site, lens, 0);
    return aimMix(points, zoom, new Set(), 5)[0]!;
  };
  const far = solo();
  expect(far.pan).toBeGreaterThan(0.1);
  lens.rig.turn(180);
  lens.resize();
  expect(solo().pan).toBeCloseTo(-far.pan);
  lens.select('machine');
  expect(solo().gain).toBeGreaterThan(far.gain);
  expect(solo().pan).toBeCloseTo(0);
  for (const height of [0.25, 0.7, 1.05]) {
    const machine = new WorkLens(0.85, height);
    machine.select('machine');
    machine.resize(850, 610);
    const now = monitorMix(site, machine, 2000);
    expect(now.points[0]?.y).toBeCloseTo(0);
    const [voice] = aimMix(now.points, now.zoom, new Set(), 5);
    expect(voice!.gain).toBeGreaterThan(far.gain * 1.65);
  }
});
it('keeps emergency fire, the crew and building work on their own side of the image', () => {
  const site = specimen('mine', 'hot', null, 2, 0.75),
    lens = angle();
  site.building.condition = {
    hp: 1,
    maxHp: 5,
    revision: 1,
    incidentAt: 0,
    repairDueAt: 80000,
    repairOre: 1,
    abandoned: false,
  };
  const on = monitorMix(site, lens, 1000);
  expect(on.points.map((p) => p.clip)).toEqual(['mine', 'fire', 'repair']);
  expect(on.points[0]?.power).toBe(0);
  expect(on.points[1]!.x).toBeLessThan(0);
  expect(on.points[2]!.x).toBeLessThan(0);
  const sealed = monitorMix({ ...site, frozenAt: 500 }, lens, 1500);
  expect(sealed.points.filter((p) => p.power > 0).map((p) => p.clip)).toEqual(['fire']);
  const building = monitorMix(
    {
      ...site,
      load: 0,
      works: 0.88,
      building: { ...site.building, condition: undefined, status: 'constructing' },
    },
    lens,
    5000,
  );
  expect(building.points.filter((p) => p.power > 0).map((p) => p.clip)).toEqual(['building']);
});
it('returns the listener to the latest underlying scene without late updates', () => {
  const desk = new ListeningDesk(() => {}),
    base = {},
    receiver = {},
    lens = angle();
  const map = [{ id: 'map', clip: 'farm' as const, x: 0, y: 0, power: 0.8, selected: false }];
  desk.field(base, map, 1);
  const live = sitePickup(desk, receiver);
  const field = vi.spyOn(desk, 'field');
  const site = specimen('telescope', 'hot', null, 1, 0.95);
  for (let i = 0; i < 120; i++) live.place(site, lens, i * 16);
  expect(field).toHaveBeenCalledTimes(1);
  expect(desk.ambience).toEqual(['telescope']);
  desk.field(base, [{ ...map[0]!, clip: 'warehouse' }], 1.3);
  expect(desk.ambience).toEqual(['telescope']);
  // The works end while the monitor is open: the hammers stop, the machine is heard.
  live.place({ ...site, load: 0, works: 1, building: { ...site.building, status: 'constructing' } }, lens, 5000);
  expect(field.mock.lastCall![1].filter((p) => p.power > 0).map((p) => p.clip)).toEqual(['building']);
  live.place(site, lens, 5016);
  expect(desk.ambience).toEqual(['telescope']);
  live.release();
  live.place(site, lens, 9999);
  expect(desk.ambience).toEqual(['warehouse']);
  desk.dispose();
});
