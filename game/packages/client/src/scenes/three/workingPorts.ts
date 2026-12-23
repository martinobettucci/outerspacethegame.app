/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import type { PlanetBuilding } from '../../api';
import { stacks } from './stacks';
import { lifters } from './lifters';
import { disposeTree, seedOf } from './atelier';
import type * as T from 'three';
import type { Site } from './streetTypes';

type Plant = Pick<PlanetBuilding, 'key' | 'level' | 'recipe' | 'id' | 'status' | 'tileIndex'>;
type Outlet = Parameters<typeof stacks>[0][number];

// Centres of the open flues in architecture/{smelter,refinery,gasworks}.
// Sites are in the same frame as the street. Never intersect a window to
// suggest that every industrial roof emits smoke.
export function outletPositions(plant: Plant, site: Site): Outlet[] {
  const { load, x, z } = site;
  if (load <= 0 || plant.status !== 'active') return [];
  const set: Outlet[] = [];
  const add = (dx: number, y: number, dz: number, hot = false) =>
    set.push({ x: x + dx, y, z: z + dz, load, hot });
  if (plant.key === 'smelter')
    for (let i = 0; i < plant.level; i++) add(0.26 - 0.14 * i, 0.746 + 0.08 * i, -0.37, true);
  if (plant.key === 'refinery' && plant.level >= 3) add(0.1, 0.88, -0.4, true);
  if (plant.key === 'mine' && /^extract:(oxygen|hydrogen|deuterium)$/.test(plant.recipe ?? ''))
    for (let i = 0; i < plant.level; i++) add(-0.33 + i * 0.06, 0.475 + i * 0.06, 0.18);
  return set;
}

export function portService(scene: T.Group, seed: number) {
  const pads = new Map<string, { load: number; controller: ReturnType<typeof lifters> }>();
  let vapour: ReturnType<typeof stacks> | undefined;
  let key = '';
  return {
    update(sites: Site[], buildings: readonly Plant[]) {
      const plots = new Map(sites.map((s) => [s.id, s]));
      const present = new Set<string>();
      const vents: Outlet[] = [];
      for (const plant of buildings) {
        const grid = plant.tileIndex == null ? undefined : plots.get(plant.tileIndex);
        if (!grid || grid.load <= 0 || plant.status !== 'active') continue;
        vents.push(...outletPositions(plant, grid));
        if (plant.key !== 'spaceport') continue;
        present.add(plant.id);
        const old = pads.get(plant.id);
        if (old?.load === grid.load) continue;
        if (old) disposeTree(old.controller.root);
        const controller = lifters(seedOf(plant.id), grid.load);
        controller.root.position.set(grid.x + 0.17, 0.128, grid.z + 0.17);
        controller.root.scale.set(0.52, 0.96, 0.52);
        pads.set(plant.id, { load: grid.load, controller });
        scene.add(controller.root);
      }
      for (const [id, pad] of pads)
        if (!present.has(id)) {
          disposeTree(pad.controller.root);
          pads.delete(id);
        }
      const next = JSON.stringify(vents);
      if (next !== key) {
        key = next;
        if (vapour) disposeTree(vapour.root);
        vapour = vents.length ? stacks(vents, seed) : undefined;
        if (vapour) scene.add(vapour.root);
      }
    },
    tick(t: number, still: boolean) {
      for (const entry of pads.values()) entry.controller.tick(t, still);
      vapour?.tick(t, still);
    },
  };
}
