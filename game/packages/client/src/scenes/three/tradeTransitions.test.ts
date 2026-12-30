/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import { WORKS_SHARES } from '@atg/shared';
import { Box3, Vector3 } from 'three';
import { expect, it } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../../api';
import { BuildingDrive, BuildingDrives } from './architecture/buildingDrive';
import { machineMotion, machineSweeps } from './architecture/motionPlan';
import { disposeTree } from './atelier';
import { buildStructure, surveyed } from './colonyModels';
import { partsOf } from './jointSkin';
import { machine, placed } from './productionCases';
import { siteActivity } from './siteActivity';
import { tradeCases, tradePlant } from './tradeCases';
import { swept } from './waterCheck';
import { PLOT, SLAB } from './works/sorting';
import { deckY, dockMachine, equipmentBounds, houseX, rigX, yardWidth } from './worksite/mount';
import { equipped, progressOf, readWorksite, siteSignature } from './worksite/site';

function colony(buildings: PlanetBuilding[]) {
  return { id: 'W', buildings, tiles: 9, population: 700, popCap: 900, climate: 'temperate',
    serverNowMs: 1_000 } as unknown as PlanetDetail;
}

it.each(tradeCases)('fits $key $recipe L$level on its own pad throughout the stroke', async ({ key, recipe, level }) => {
  const b = tradePlant(key, recipe, level), rear = placed(b);
  const actor = await machine(b, 0xffffffff), front = actor.group.children[0]!, berth = dockMachine(actor);
  try {
    rear.position.set(houseX, .061, 0);
    rear.updateMatrixWorld(true);
    berth.updateMatrixWorld(true);
    const mounted = equipmentBounds(berth);
    expect(mounted.min.y).toBeCloseTo(deckY, 6);
    // Test the actual mounting transformation on each joint's complete
    // envelope, including lamps, the operator and the carried packages.
    const all = [];
    for (const [model, x, y, scale] of [[front, rigX, deckY, yardWidth], [rear, houseX, .061, 1]] as const) {
      const motion = machineSweeps(model)!;
      const limits = new Box3(), rim = scale * PLOT;
      for (const part of partsOf(model)) {
        const { box } = swept(part, motion.get(part.name))[0]!;
        box.applyMatrix4(model.matrixWorld);
        limits.union(box);
        if (part.mobile) expect(box.min.y, part.name).toBeGreaterThanOrEqual(y + SLAB * scale - .000001);
      }
      expect(limits.isEmpty()).toBe(false);
      expect(Math.max(x - limits.min.x, limits.max.x - x, -limits.min.z, limits.max.z)).toBeLessThanOrEqual(rim + .000001);
      all.push(limits);
    }
    const [opened, building] = all;
    expect(opened!.min.x - building!.max.x).toBeGreaterThan(.15);
    expect(opened!.expandByScalar(.000001).containsBox(mounted)).toBe(true);
    expect(new Vector3(0, 1, 0).transformDirection(front.matrixWorld).y).toBeCloseTo(1, 10);
  } finally { disposeTree(rear); actor.dispose(); }
});

it.each(tradeCases)('keeps the production drive off during works at $key $recipe L$level', ({ key, recipe, level }) => {
  const b = tradePlant(key, recipe, level), world = colony([b]);
  const start = 1_000, end = 101_000, date = (ms: number) => new Date(ms).toISOString();
  const durations = [0, WORKS_SHARES.structure, WORKS_SHARES.semi, 1];
  const stages = ['grounds', 'structure', 'semi'] as const;
  const signature = siteSignature(readWorksite(world, b, 1));
  for (const status of ['constructing', 'demolishing'] as const) {
    for (const goal of status === 'constructing' && level < 3 ? [null, level + 1] : [null]) {
      const changed = { ...b, status, upgradeTo: goal, startedAt: date(start), completesAt: date(end) };
      const site = readWorksite(world, changed, 1);
      expect(site.load).toBe(0);
      expect(siteActivity(changed, world)).toEqual({ use: 'works', load: 1 });
      for (const [index, stage] of stages.entries()) {
        const model = buildStructure(key, level, 'temperate', status, recipe, { stage, goal, live: true });
        try {
          expect(model.userData.stage).toBe(stage);
          expect(machineMotion(model)).toBeUndefined();
        } finally { disposeTree(model); }
        const lo = durations[index]!, hi = durations[index + 1]!;
        for (const progress of [lo, hi - .00001]) {
          const now = Math.round(start + (status === 'constructing' ? progress : 1 - progress) * (end - start));
          expect(progressOf(site, now)).toMatchObject({ stage, goal });
          expect(equipped(site, now)).toBe(goal !== null || stage === 'semi');
        }
      }
      const lock = { ...site, frozenAt: start + 5_000 };
      expect(progressOf(lock, end)).toEqual(progressOf(lock, start + 6_000));
      if (goal) {
        expect(siteSignature(site)).toBe(signature);
        expect(siteSignature(readWorksite(world, { ...b, level: goal }, 1))).not.toBe(signature);
      }
    }
  }
  expect(equipped(readWorksite(world, b, 1), end)).toBe(true);
  if (key === 'lab') expect(surveyed(key, level, recipe)).not.toBe(surveyed(key, level, null));
});

it.each(tradeCases.filter(f => f.level === 3))('keeps the phase of $key $recipe between cameras, neighbours and frame rates', ({ key, recipe, level }) => {
  const b = tradePlant(key, recipe, level);
  const all = Array.from({ length: 9 }, (_, i) => ({ ...b, id: 'site-' + i, tileIndex: i }));
  const drives = new BuildingDrives('W');
  drives.observe(colony(all));
  const centre = drives.get('site-4')!;
  expect(all.filter(s => drives.get(s.id)!.phase === centre.phase)).toHaveLength(1);
  function exercise(motor: BuildingDrive, hz: number) {
    for (let frame = 0; frame <= 4 * hz; frame++) {
      const t = frame / hz, demand = t < 2 ? .47 : 0;
      const first = motor.sample(t, demand, false, b).seconds;
      expect(motor.sample(t, demand, false, b).seconds).toBe(first);
    }
    const where = motor.seconds;
    expect(motor.activity).toBe(0);
    motor.sample(4_000, 1, false, b);
    motor.suspend();
    expect(motor.sample(4_001, 1, false, b).seconds).toBe(where);
    expect(motor.sample(4_001.5, 1, false, b).seconds).toBeGreaterThan(where);
    return where;
  }
  for (const hz of [6, 24, 60]) expect(exercise(new BuildingDrive(centre.phase), hz))
    .toBeCloseTo(.47 * (2 - .45 / 2 + .8 / 2), 10);
  drives.reconcile(all.map(s => ({ ...s, level: 2 })).reverse(), 9);
  expect(drives.get('site-4')).toBe(centre);
});
