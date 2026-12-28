/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.92 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import type { PlanetBuilding } from '../../api';
import { stacks } from './stacks';
import { disposeTree } from './atelier';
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
  // The local relief follows its compressor and the site brake, including in inspection.
  if (!site.drawOff && plant.key === 'mine' && /^extract:(oxygen|hydrogen|deuterium)$/.test(plant.recipe ?? ''))
    for (let i = 0; i < plant.level; i++) add(-0.33 + i * 0.06, 0.475 + i * 0.06, 0.18);
  return set;
}

export function portService(scene: T.Group, seed: number) {
  let vapour: ReturnType<typeof stacks> | undefined;
  let key = '';
  return {
    update(sites: Site[], buildings: readonly Plant[]) {
      const plots = new Map(sites.map((s) => [s.id, s]));
      const vents: Outlet[] = [];
      for (const plant of buildings) {
        const grid = plant.tileIndex == null ? undefined : plots.get(plant.tileIndex);
        if (!grid || grid.load <= 0 || plant.status !== 'active') continue;
        vents.push(...outletPositions(plant, grid));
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
      vapour?.tick(t, still);
    },
  };
}
