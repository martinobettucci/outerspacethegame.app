/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 */
/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 */
/** @verifies docs/BACKLOG.md#O4-22 | docs/COMBAT.md §25 | docs/DESIGN_SYSTEM_APP.md §14.107 | docs/MANUAL_PLAN.md §10.91 | docs/DAT.md §14.91 */
/** @verifies docs/BACKLOG.md#O4-19 | docs/COMBAT.md §§4, 26 | docs/DESIGN_GUIDE.md §10.1 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 */
/** @verifies docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @verifies docs/BACKLOG.md#O4-14 | docs/COMBAT.md §25 | docs/ANIMATION.md §12 | docs/DESIGN_SYSTEM_APP.md §14.74 | docs/MANUAL_PLAN.md §10.53 | docs/DAT.md §14.54 */
import { describe, it, expect, vi } from 'vitest';
import * as T from 'three';
import type { ColonyPost, ColonyStructure, CombatTerrain, CombatWatch } from '@atg/shared';
import { assembleActor } from './encounterActors';
import {
  createBattlefield,
  fieldClimate,
  fieldGrid,
  fieldLevel,
  fieldHeight,
  localField,
} from './battleField';
import { plotManifest, fieldTown, surveyLabel } from './fieldTown';
import { disposeTree } from '../scenes/three/atelier';
import { coastline } from '../scenes/three/landscape';
import { perimeterPosts, perimeterWatch } from '../scenes/three/perimeterWatch';
import { colonyGrid, servicePier } from '../scenes/three/planetRelief';
import { padSpur, deckScale } from '../scenes/three/orbitalPlatform';
const gun: ColonyPost = { id: 'w', key: 'turret_light', powered: true, level: 1 };
const rig: ColonyStructure = {
  id: 'r',
  key: 'mine',
  level: 2,
  tileIndex: 6,
  status: 'active',
  recipe: null,
};
const pier: ColonyStructure = { ...rig, id: 'pier', key: 'probe_pad', tileIndex: null };
const home: CombatTerrain = {
  plots: 12,
  size: 'm',
  artificial: false,
  climate: 'temperate',
  plan: { kind: 'local', staffed: true, buildings: [pier, rig], perimeter: [gun] },
};
const grid = fieldGrid(home);
describe('Theatre and observation', () => {
  it('keeps ship duels separate from planetary fire', () => {
    const fight = {
      world: { id: 'Velix', terrain: home, altitude: 'hover' },
      ground: [gun],
    } as unknown as CombatWatch;
    expect(localField({ ...fight, mode: 'duel' })).toBeUndefined();
    expect(localField({ ...fight, mode: 'raid' })).toMatchObject({
      id: 'Velix',
      terrain: home,
      posts: ['w'],
      altitude: 'hover',
      range: 'hover',
    });
    expect(fieldClimate(home)).toBe('temperate');
    expect(fieldClimate({ ...home, climate: 'unknown' })).toBeUndefined();
    expect(fieldClimate()).toBeUndefined();
  });
  it('keeps the feet still, airspace clear, and landed hulls on the deck', () => {
    const f = { id: 'P', altitude: 'hover' as const };
    const hover = fieldHeight(f, true, 1, 0.61, 'hovering');
    const docked = fieldHeight(f, true, 1, 0.61, 'docked');
    const intercept = fieldHeight({ ...f, altitude: 'landing' }, true, 1, 0.61);
    expect(hover).toBeGreaterThan(intercept);
    expect(intercept).toBeGreaterThan(docked);
    expect(docked - 0.61).toBeCloseTo(fieldLevel + 0.04);
    expect(fieldHeight(f, false, 0.5, 100)).toBeCloseTo(fieldLevel + 0.245 * 0.5);
    const turret = assembleActor(
      {
        name: 'Test',
        figure: { kind: 'unit', status: 'installed', powered: true, level: 1, key: 'turret_light' },
      },
      -1,
      true,
      undefined,
      true,
    );
    const base = turret.stand.position.clone();
    const tip = new T.Vector3();
    turret.traverse?.(0.1, 0);
    turret.tip?.getWorldPosition(tip);
    const initial = tip.clone();
    turret.traverse?.(0.6, 0.4);
    turret.tip?.getWorldPosition(tip);
    expect(tip.distanceTo(initial)).toBeGreaterThan(0.1);
    expect(turret.stand.position).toEqual(base);
    disposeTree(turret.stand);
  });
  it('uses the builder’s grid and true off-grid service berths on the coast and in orbit', () => {
    expect(grid.sites).toEqual(colonyGrid(12).sites);
    const a = plotManifest(grid, home);
    expect(a.plots.map((p) => p.slot)).toEqual([12, 6]);
    expect(a.piers).toEqual([servicePier(grid, 0)]);
    const b = plotManifest(grid, { ...home, artificial: true });
    expect(b.piers).toEqual([padSpur(0, deckScale(grid.cols, grid.rows))]);
  });
  it('draws the artificial land and its buildings, dark in a cut, on a natural shore only', () => {
    const land: ColonyStructure = { ...rig, id: 'land', key: 'artificial_land', level: 2, tileIndex: null };
    const radar: ColonyStructure = { ...rig, id: 'radar', key: 'obs_station', level: 1, tileIndex: 13 };
    const on = (over: Partial<ColonyStructure> = {}): CombatTerrain =>
      ({ ...home, plan: { kind: 'local', staffed: true, buildings: [{ ...land, ...over }, pier, radar], perimeter: [gun] } });
    const plan = plotManifest(grid, on());
    expect(plan.plots.map((p) => [p.building.id, p.slot])).toEqual([['pier', 14], ['radar', 13]]);
    expect(plan.rects).toHaveLength(2);
    expect(plan.piers).toEqual(plotManifest(grid, home).piers);
    expect(plotManifest(grid, { ...on(), artificial: true }).rects).toEqual([]);
    const lit = (terrain: CombatTerrain) => {
      const town = fieldTown(grid, terrain, [], 1);
      town.tick(0, true, 1);
      const deck = town.group.getObjectByName('artificial-land')!;
      let glow = 0;
      deck.traverse((o) => {
        if (o instanceof T.Mesh && o.geometry.type === 'SphereGeometry') glow += (o.material as T.MeshBasicMaterial).color.r;
      });
      const at = town.group.children.find((c) => c.userData.parcel === 13)!.position;
      town.dispose();
      disposeTree(town.group);
      return { glow, z: at.z };
    };
    expect(lit(on()).glow).toBeGreaterThan(0);
    expect(lit(on({ dark: true })).glow).toBe(0);
    expect(lit(on()).z).toBeGreaterThan(grid.rows / 2);
  });
  it('reconstructs the survey, dropping any private operational data', () => {
    const external: CombatTerrain = {
      climate: 'hot',
      artificial: false,
      size: 's',
      plan: { kind: 'survey', buildings: [rig] },
    };
    const a = plotManifest(fieldGrid(external), external);
    expect(a.plots).toEqual([
      {
        slot: 0,
        building: { id: 'r', key: 'mine', level: 2, tileIndex: 0, recipe: null, status: 'active' },
      },
    ]);
    expect(surveyLabel(external, false)).toBe('Estimated layout · 1 building');
    const hidden = { ...external, plan: undefined };
    expect(plotManifest(fieldGrid(hidden), hidden).plots).toHaveLength(0);
    expect(surveyLabel(hidden, true)).toBe('Bâtiments masqués');
    expect(
      surveyLabel(
        { ...home, plan: { kind: 'local', buildings: [], perimeter: [], staffed: false } },
        false,
      ),
    ).toBe('Local plan · 0 buildings');
    expect(surveyLabel(home, true)).toBe('Plan local · 2 bâtiments');
  });
  it('places actual 3D models on the identified plots and keeps a single gun per active seat', () => {
    const town = fieldTown(grid, home, [gun.id], 1);
    const anchor = town.group.children.find((c) => c.userData.parcel === 6)!;
    expect(anchor.position.toArray()).toEqual([grid.sites[6]!.x, 0, grid.sites[6]!.z]);
    expect(new T.Box3().setFromObject(anchor).isEmpty()).toBe(false);
    expect(town.posts).toHaveLength(1);
    expect(town.group.getObjectByName('Emplacement · turret_light')).toBeUndefined();
    expect(town.group.getObjectByName('Reinforced footings')).toBeDefined();
    town.tick(30, false);
    town.tick(30, true);
    town.dispose();
    disposeTree(town.group);
  });
  it('can retire an unobserved, a fully known artificial and a historical scene', () => {
    for (const terrain of [
      undefined,
      { ...home, artificial: true },
      { ...home, plan: undefined, climate: null },
    ]) {
      const scene = new T.Scene();
      const path = createBattlefield({ id: 'one', terrain, posts: ['w'] }, vi.fn());
      scene.add(path.root);
      path.tick(1, true, new T.PerspectiveCamera(), new T.DirectionalLight());
      const point = path.post(gun.id);
      if (terrain?.plan) expect(point?.y).toBeGreaterThan(fieldLevel);
      else expect(point).toBeUndefined();
      path.dispose();
      path.dispose();
      expect(scene.children).toHaveLength(0);
    }
  });
});
describe('Garrison placement', () => {
  it('preserves order and spacing even with several belts of guns around a pier', () => {
    const units = Array.from({ length: 94 }, (_, n) => ({ ...gun, id: 'G' + n }));
    for (const count of [1, 4, 9, 12, 16, 30]) {
      const plan = colonyGrid(count),
        pier = servicePier(plan, 0);
      const posts = perimeterPosts(plan, units, [pier]);
      expect(posts).toHaveLength(units.length);
      expect(perimeterPosts(plan, [...units].reverse(), [pier])).toEqual(posts);
      let closest = Infinity;
      for (const [i, p] of posts.entries()) {
        expect(plan.site(p.x, p.z)).toBe(-1);
        expect(Math.hypot(pier.x - p.x, pier.z - p.z)).toBeGreaterThanOrEqual(0.79);
        for (const q of posts.slice(i + 1)) closest = Math.min(closest, Math.hypot(p.x - q.x, p.z - q.z));
      }
      expect(closest).toBeGreaterThanOrEqual(0.408);
    }
  });
  it('fills the two sides facing the camera before the sides behind the roofs', () => {
    const units = Array.from({ length: 24 }, (_, n) => ({ ...gun, id: 'G' + String(n).padStart(2, '0') }));
    for (const count of [4, 9, 12, 16]) {
      const plan = colonyGrid(count);
      const near = perimeterPosts(plan, units).map((p) => p.x > plan.cols / 2 || p.z > plan.rows / 2);
      const first = near.indexOf(false);
      // A stationary camera looks from the +x and +z corner.
      expect(first === -1 ? units.length : first).toBeGreaterThanOrEqual(Math.min(6, count));
      const posts = perimeterPosts(plan, units.slice(0, 2));
      expect(posts.map((p) => [p.x > plan.cols / 2, p.z > plan.rows / 2])).toEqual([[false, true], [true, false]]);
      if (count === 12) expect(first).toBe(16);
    }
  });
  it('clears the plants that would hide a gun and grows them back when it leaves', () => {
    for (const climate of ['temperate', 'cold', 'hot', 'poison'] as const) {
      const plan = colonyGrid(12);
      const land = coastline(plan, climate, 337);
      const batches: T.InstancedMesh[] = [];
      land.scenery.traverse((m) => {
        if (m instanceof T.InstancedMesh && m.instanceMatrix.count === 480) batches.push(m);
      });
      expect(batches.length).toBeGreaterThan(0);
      const read = () => batches.map((m) => m.instanceMatrix.array.slice());
      const whole = read();
      const posts = perimeterPosts(plan, Array.from({ length: 16 }, (_, n) => ({ ...gun, id: 'G' + n })));
      const hiding = () =>
        batches.flatMap((m) =>
          Array.from({ length: m.count }, (_, i) => {
            const at = new T.Vector3(), size = new T.Vector3(), matrix = new T.Matrix4();
            m.getMatrixAt(i, matrix);
            matrix.decompose(at, new T.Quaternion(), size);
            // The camera looks down at 30 degrees from the +x and +z corner.
            return size.y > 0 && posts.some((p) => {
              const near = (at.x - p.x + at.z - p.z) / Math.SQRT2, side = (at.x - p.x - at.z + p.z) / Math.SQRT2;
              return Math.abs(side) < 0.2 && near > -0.2 && near < 0.2 + 1.7 * size.y;
            });
          }).filter(Boolean),
        ).length;
      expect(hiding(), climate).toBeGreaterThan(0);
      land.clear(posts);
      expect(hiding(), climate).toBe(0);
      land.clear([]);
      expect(read()).toEqual(whole);
      land.sway?.dispose();
    }
  });
  it('holds the guns of a sealed world still without putting out the lamps of a powered one', () => {
    const lamps = (sealed: boolean, powered: boolean) => {
      const scene = new T.Scene();
      const watch = perimeterWatch(scene, grid, vi.fn());
      watch.reconcile([{ ...gun, powered }], [], sealed);
      const guns: T.InstancedMesh[] = [];
      const paints: number[][] = [];
      scene.traverse((m) => {
        if (m instanceof T.InstancedMesh) guns.push(m);
        else if (m instanceof T.Mesh) paints.push([...(m.geometry.getAttribute('color')?.array ?? [])]);
      });
      const before = guns.map((m) => m.instanceMatrix.array.slice());
      watch.tick(4, false);
      const moved = guns.some((m, i) => m.instanceMatrix.array.some((n, j) => n !== before[i]![j]));
      watch.dispose();
      return { paints, moved };
    };
    const awake = lamps(false, true), sealed = lamps(true, true), dark = lamps(false, false);
    expect(awake.moved).toBe(true);
    expect(sealed.moved).toBe(false);
    expect(dark.paints).not.toEqual(awake.paints);
    expect(sealed.paints).toEqual(awake.paints);
  });
  it('batches matching variants, moves only powered assemblies and releases their buffers on removal', () => {
    const scene = new T.Scene(),
      finish = vi.fn();
    const watch = perimeterWatch(scene, grid, finish);
    const units = [gun, { ...gun, id: 'x', powered: false }];
    expect(watch.reconcile(units, [], false)).toBe(true);
    expect(watch.reconcile(units, [], false)).toBe(false);
    expect(finish).toHaveBeenCalledTimes(1);
    const batches: T.InstancedMesh[] = [];
    scene.traverse((m) => {
      if (m instanceof T.InstancedMesh) batches.push(m);
    });
    expect(batches.length).toBeGreaterThan(0);
    const before = batches.map((m) => m.instanceMatrix.array.slice());
    const disposed = vi.fn();
    batches[0]!.addEventListener('dispose', disposed);
    watch.tick(4, false);
    expect(
      batches.some((m, i) => m.instanceMatrix.array.slice(0, 16).some((n, j) => n !== before[i]![j])),
    ).toBe(true);
    for (const [i, m] of batches.entries()) {
      expect(m.count).toBe(2);
      expect(m.instanceMatrix.array.slice(16)).toEqual(before[i]!.slice(16));
    }
    watch.tick(2, true);
    expect(batches.map((m) => m.instanceMatrix.array.slice())).toEqual(before);
    expect(watch.reconcile([], [], false)).toBe(true);
    expect(disposed).toHaveBeenCalledTimes(1);
    watch.dispose();
    watch.dispose();
    expect(scene.children).toHaveLength(0);
  });
});
