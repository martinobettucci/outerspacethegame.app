/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @verifies docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @verifies docs/BACKLOG.md#O4-1 | docs/OVERHAUL.md §O4.1 | docs/COMBAT.md §10 | docs/ANIMATION.md §6 | docs/DESIGN_SYSTEM_APP.md §14.51 | docs/MANUAL_PLAN.md §10.29 */
/** @verifies docs/BACKLOG.md#O1-34 | docs/ANIMATION.md §1–3/5.3 | docs/DESIGN_SYSTEM_APP.md §14.48 | docs/MANUAL_PLAN.md §10.26 */
import { describe, it, expect, vi } from 'vitest';
import { Group, InstancedMesh, Scene, Vector3, Matrix4, Mesh, type Object3D } from 'three';
import type { PlanetBuilding } from '../../api';
import { colonyGrid, reliefField } from './planetRelief';
import { harbour } from './harbour';
import { conditionAt } from '@atg/shared';
import { disposeTree } from './atelier';
import { dressCondition, responseHeading } from './dressCondition';

const pier = (tileIndex: number | null = 2): PlanetBuilding => ({
  id: 'harbour-' + tileIndex,
  key: 'spaceport',
  level: 1,
  tileIndex,
  status: 'active',
  completesAt: null,
  recipe: null,
  workforce: 8,
  runPct: 100,
  effBatchesPerDay: null,
  workforceOptimal: 8,
  workforceU: 1,
  limiting: null,
  landing: 'self',
  dwellHours: 8,
  reservedForSelf: 0,
  visibility: null,
  marketSlots: null,
});
const reading = (...buildings: PlanetBuilding[]) => ({
  population: 650,
  popCap: 1400,
  planetEfficiency: 1,
  buildings,
});
const fixture = (seed = 33, climate: Parameters<typeof harbour>[3] = 'temperate') => {
  const grid = colonyGrid(16);
  const scene = new Scene();
  const finish = vi.fn();
  const docks = harbour(scene, grid, seed, climate, -0.51, finish);
  const field = reliefField(grid, seed);
  const step = (t = 0, reduced = false) => docks.tick(t, 0.4, reduced);
  return { scene, grid, field, docks, finish, step };
};
function visible(o: Object3D | undefined) {
  for (let p = o; p; p = p.parent ?? undefined) if (!p.visible) return false;
  return !!o;
}
const item = (o: Object3D, name: string) => o.getObjectByName(name)!;
const state = (root: Object3D) => {
  const frames: number[] = [];
  root.traverseVisible((o) => {
    if (o instanceof InstancedMesh) frames.push(o.count, ...o.instanceMatrix.array.slice(0, 16 * o.count));
  });
  return frames;
};
describe('Harbour readings', () => {
  it('uses the active spaceport, follows staffing without cloning decks, and releases on closure', () => {
    const { scene, grid, docks, finish, step } = fixture();
    const first = pier(),
      next = pier(7);
    docks.reconcile(reading(first, next));
    step();
    const apron = item(scene, 'express-apron');
    const air = item(scene, 'air-cargo');
    expect(apron.position.toArray()).toEqual([grid.sites[2]!.x + 0.17, 0, grid.sites[2]!.z - 0.18]);
    expect(visible(air)).toBe(true);
    const released = vi.fn();
    air.traverse((part) => {
      if (part instanceof Mesh) part.geometry.addEventListener('dispose', released);
    });
    docks.reconcile(reading(next, first));
    step(1);
    expect(item(scene, 'express-apron')).toBe(apron);
    expect(finish).toHaveBeenCalledTimes(1);
    docks.reconcile(reading({ ...first, workforceU: 0 }, next));
    step(2);
    expect(released).toHaveBeenCalled();
    expect(item(scene, 'express-apron')).not.toBe(apron);
    expect(finish).toHaveBeenCalledTimes(2);
    expect(apron.parent).toBeNull();
    docks.reconcile(reading({ ...next, status: 'constructing', completesAt: '2026-01-01' }));
    step(3);
    expect(item(scene, 'air-cargo')).toBeUndefined();
    docks.dispose();
    docks.reconcile(reading(next));
    docks.coast(() => -1);
    step(4);
    docks.dispose();
    expect(scene.children).toHaveLength(0);
  });
  it('turns the shift off under seal, wakes on release and respects population and efficiency', () => {
    const { scene, docks, step } = fixture();
    const slice = reading(...Array.from({ length: 16 }, (_, i) => pier(i)));
    docks.coast(() => -1);
    docks.reconcile(slice);
    step();
    const lights = item(scene, 'city-lamp-lens'),
      wash = item(scene, 'kelvin-wash-content');
    expect(visible(lights) && visible(wash)).toBe(true);
    docks.tick(4, 0, false);
    expect(visible(lights)).toBe(false);
    for (const reading of [
      {
        ...slice,
        hibernation: {
          mode: 'sealed' as const,
          orderedMs: 0,
          dueMs: 10,
          sealedMs: 10,
          calendar: { total: 0, nextMs: null, groups: [] },
        },
      },
      { ...slice, population: 0 },
      { ...slice, planetEfficiency: 0 },
    ]) {
      docks.reconcile(reading);
      step(6);
      expect(visible(lights)).toBe(false);
      expect(visible(wash)).toBe(false);
      expect(item(scene, 'air-cargo')).toBeUndefined();
      docks.reconcile(slice);
      step(8);
      expect(visible(lights) && visible(wash)).toBe(true);
      expect(visible(item(scene, 'air-cargo'))).toBe(true);
    }
    docks.dispose();
  });
  it.each(['cold', 'poison', 'hot'] as const)('keeps launches out of %s climates', (climate) => {
    const { scene, docks, step } = fixture(21, climate);
    const sampler = vi.fn(() => -2);
    docks.coast(sampler);
    docks.reconcile(reading(pier()));
    step(10);
    expect(item(scene, 'kelvin-wash')).toBeUndefined();
    expect(sampler).not.toHaveBeenCalled();
    expect(visible(item(scene, 'air-cargo'))).toBe(true);
    docks.dispose();
  });
  it('does not strand boats on shallow rocks or leave obsolete shipping lanes after a resurvey', () => {
    const { scene, docks, step } = fixture();
    docks.reconcile(reading(pier()));
    docks.coast(() => -0.55);
    step(3);
    expect(item(scene, 'kelvin-wash-hull')).toBeUndefined();
    docks.coast(() => -1);
    step(5);
    const first = item(scene, 'kelvin-wash');
    expect(first.position.y).toBe(-0.51);
    expect(visible(item(first, 'kelvin-wash-hull'))).toBe(true);
    docks.reconcile(reading(pier(), { ...pier(null), key: 'probe_pad' }));
    step(10);
    expect(first.parent).toBeNull();
    expect(scene.getObjectsByProperty('name', 'kelvin-wash')).toHaveLength(1);
    docks.coast(() => 1);
    expect(item(scene, 'kelvin-wash-hull')).toBeUndefined();
    docks.dispose();
  });
  it('keeps actual boat hulls in deep water on seeded terrain, in motion and at rest', () => {
    let observed = 0;
    for (const seed of [0, 5, 21, 32, 115, 706, 885]) {
      const { scene, docks, field, step } = fixture(seed);
      docks.coast(field.height);
      docks.reconcile(reading(pier()));
      const boat = item(scene, 'kelvin-wash-hull') as InstancedMesh | undefined;
      if (boat) {
        for (let i = 0; i < 60; i++) {
          step(i * 1.27);
          const m = new Matrix4();
          for (let index = 0; index < boat.count; index++) {
            boat.getMatrixAt(index, m);
            const { x, z } = new Vector3().setFromMatrixPosition(m);
            if (field.height(x, z) >= -0.55) throw new Error('beached at ' + [seed, x, z]);
            observed++;
          }
        }
      }
      step(14, true);
      const fixed = state(scene);
      step(87, true);
      expect(state(scene)).toEqual(fixed);
      step(51);
      expect(state(scene)).not.toEqual(fixed);
      docks.dispose();
    }
    expect(observed).toBeGreaterThan(200);
  });
});
describe('Surface response', () => {
  it.each([
    [-2, -1, 180],
    [2, 1, 0],
    [1, -1, 90],
    [-1, 2, 270],
    [0, 0, 0],
  ])('aligns the fire and responders with the outer service wall at %s %s', (x, z, angle) => {
    const heading = responseHeading(x, z);
    expect(heading).toBe(angle);
    const model = new Group();
    const tick = dressCondition(model, { ...pier(), condition: burn }, null, true, heading)!;
    tick(0, 20, 1, false);
    const y = item(model, 'emergency-rig').rotation.y;
    expect(y).toBeCloseTo((Math.PI * angle) / 180);
    expect(item(model, 'aftermath').rotation.y).toBe(y);
    const vent = item(model, 'steam-rupture');
    expect(vent.rotation.y).toBe(y);
    expect(Math.max(Math.abs(vent.position.x), Math.abs(vent.position.z)) + vent.scale.x / 2).toBeLessThan(
      0.5,
    );
    disposeTree(model);
  });
  const burn = {
    hp: 2250,
    maxHp: 3000,
    revision: 1,
    incidentAt: 0,
    abandoned: false,
    repairDueAt: null,
    repairOre: 4,
  };
  it.each([1, 400, 3600])(
    'closes the fire lane when the fire ends at speed %s and keeps the cordon',
    (scale) => {
      const model = new Group();
      const tick = dressCondition(model, { ...pier(), condition: burn })!;
      const end = conditionAt(burn, 0, scale).fireMs;
      tick(0, 0, scale, false);
      expect(visible(item(model, 'smoke'))).toBe(true);
      expect(visible(item(model, 'steam-rupture'))).toBe(true);
      expect(visible(item(model, 'emergency-foam'))).toBe(true);
      expect(item(model, 'pitCrew')).toBeUndefined();
      expect(visible(item(model, 'emergency-weld'))).toBe(false);
      tick(end / 1000, end, scale, false);
      expect(visible(item(model, 'smoke'))).toBe(false);
      expect(visible(item(model, 'steam-rupture'))).toBe(false);
      const older = new Group();
      dressCondition(older, { ...pier(), condition: burn })!(0, end, scale, false);
      expect(older.getObjectByName('steam-rupture')).toBeUndefined();
      disposeTree(older);
      expect(visible(item(model, 'emergency-hazard'))).toBe(true);
      expect(visible(item(model, 'emergency-crew'))).toBe(false);
      disposeTree(model);
    },
  );
  it('only raises the paid repair gear when it can work, even while the incident runs', () => {
    for (const [held, staff] of [
      [null, true],
      [50, false],
      [50, true],
      [null, false],
    ] as const) {
      const site = { ...burn, repairDueAt: 2000 };
      const model = new Group();
      const tick = dressCondition(model, { ...pier(), condition: site }, held, staff)!;
      tick(0, 250, 3600, false);
      const active = staff && held === null;
      expect(visible(item(model, 'emergency-weld'))).toBe(active);
      expect(visible(item(model, 'pitCrew'))).toBe(active);
      expect(visible(item(model, 'smoke'))).toBe(true);
      tick(14, 15000, 3600, true);
      expect(visible(item(model, 'smoke'))).toBe(false);
      expect(visible(item(model, 'emergency-hazard'))).toBe(!active);
      disposeTree(model);
    }
    expect(dressCondition(new Group(), pier())).toBeNull();
  });
});

it('puts a landing at the surveyed ends and retires it when the channel closes', () => {
  const { scene, docks, step } = fixture();
  docks.reconcile(reading(pier()));
  docks.coast(() => -1);
  step();
  expect(item(scene, 'launch-moorings')).toBeDefined();
  docks.coast(() => 0);
  expect(item(scene, 'launch-moorings')).toBeUndefined();
  docks.dispose();
});
