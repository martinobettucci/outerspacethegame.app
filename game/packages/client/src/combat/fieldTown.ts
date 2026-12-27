/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_SYSTEM_APP.md §14.144/14.150 | docs/VARIANTS.md */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O4-22 | docs/COMBAT.md §25 | docs/DAT.md §14.91 | docs/DESIGN_SYSTEM_APP.md §14.107 */
/** @spec docs/BACKLOG.md#O1-72 | docs/COMBAT.md §26 | docs/DESIGN_SYSTEM_APP.md §14.99 | docs/DAT.md §14.82 */
/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
import { siteLamps } from '../scenes/three/sky/siteLamps';
import * as T from 'three';
import { portResponse } from '../scenes/three/portResponse';
import type { ColonyStructure, CombatTerrain } from '@atg/shared';
import { buildStructure } from '../scenes/three/colonyModels';
import { cropsOf } from '../scenes/three/crops';
import { dressCondition, responseHeading } from '../scenes/three/dressCondition';
import { utilitySignals } from '../scenes/three/surfaceSignals';
import { moorings, placeParcel } from '../scenes/three/parcelLayout';
import { perimeterWatch } from '../scenes/three/perimeterWatch';
import { weaponRanges, type BattleRange } from './battleRange';
import type { Climate, Field } from '../scenes/three/planetRelief';
import { settlementPlot } from '../scenes/three/settlementPlot';
import { settlementDome } from '../scenes/three/settlementDome';

export function plotManifest(grid: Field, terrain?: CombatTerrain) {
  const plan = terrain?.plan;
  const plots: { slot: number; building: ColonyStructure }[] = [];
  const artificial = !!terrain?.artificial;
  const count = grid.sites.length;
  let extra = 0;
  if (plan?.kind === 'local') {
    const taken = new Set<number>();
    for (const b of plan.buildings) {
      const slot = b.tileIndex === null ? count + extra++ : b.tileIndex;
      if (
        !Number.isSafeInteger(slot) ||
        slot < 0 ||
        taken.has(slot) ||
        (b.tileIndex !== null && slot >= count)
      )
        continue;
      taken.add(slot);
      plots.push({ slot, building: b });
    }
  } else if (plan?.kind === 'survey') {
    // No private coordinates or operating/damage state in the survey. Even a
    // malformed caller cannot smuggle an exact slot through the projection.
    plan.buildings.forEach(({ id, key, level }, i) => {
      const tileIndex = i < count ? i : null;
      plots.push({
        slot: tileIndex ?? count + extra++,
        building: { id, key, level, tileIndex, recipe: null, status: 'active' },
      });
    });
  }
  return { plots, piers: moorings(grid, artificial, extra) };
}

export function fieldTown(
  grid: Field,
  terrain: CombatTerrain | undefined,
  actors: readonly string[],
  rate: number,
  seed = 1,
  alert = true,
  range?: BattleRange,
) {
  const group = new T.Group();
  group.name = 'Colony';
  const { plots, piers } = plotManifest(grid, terrain);
  const plan = terrain?.plan;
  const local = plan?.kind === 'local' ? plan : undefined;
  // Same place as on the colony screen. A survey exists for an owned world only,
  // and an owned world is lived in: the dome tells an attacker nothing new.
  const plot = plan ? settlementPlot(grid, !!terrain?.artificial) : undefined;
  const dome = plot && settlementDome(group, plot, (terrain?.climate ?? 'temperate') as Climate, seed);
  dome?.reconcile(!local || local.staffed ? 'living' : null);
  const guards = perimeterWatch(group, grid, () => {}, plot);
  // The combat actors replace the corresponding guns, not their footings. A
  // gun that cannot fire at this range leaves its footing empty on this field.
  if (local) {
    const away = range ? local.perimeter.filter((p) => !weaponRanges(p.key).includes(range)) : [];
    guards.reconcile(local.perimeter, piers, false, new Set([...actors, ...away.map((p) => p.id)]));
  }
  const relief = portResponse(group, grid, seed);
  relief.reconcile(
    !!local?.staffed &&
      plots.some(({ building }) => building.key === 'military_district' && building.status === 'active'),
    terrain?.artificial && plot ? [...guards.posts(), plot] : guards.posts(),
    piers,
  );
  const steps: Array<(time: number, now: number, still: boolean) => void> = [];
  // A survey does not say what works. All its lamps then follow the hour alike.
  const lamps = dome?.root ? [{ light: siteLamps(dome.root), activity: !local || local.staffed ? 1 : 0 }] : [];
  for (const { slot, building: b } of plots) {
    const mesh = buildStructure(b.key, b.level, terrain?.climate ?? 'temperate', b.status, b.recipe, undefined, cropsOf(b));
    const p = grid.sites[slot] ?? piers[slot - grid.sites.length]!;
    const hit =
      local && b.condition
        ? dressCondition(mesh, b, null, local.staffed, responseHeading(p.x, p.z))
        : null;
    placeParcel(mesh, grid, piers, slot, !!terrain?.artificial);
    mesh.userData.parcel = slot;
    group.add(mesh);
    const working = !local || (local.staffed && b.status === 'active' && !b.condition?.abandoned);
    lamps.push({ light: siteLamps(mesh), activity: working ? 0.7 : 0 });
    if (local) {
      const tick = utilitySignals(mesh, b, local.staffed && !b.condition?.abandoned);
      steps.push((t, now, still) => {
        tick(t);
        hit?.(t, now, rate, still);
      });
    }
  }
  return {
    group,
    posts: guards.posts(),
    plot,
    piers,
    tick(t: number, still: boolean, night = 0) {
      const now = Date.now();
      guards.tick(t, still);
      relief.tick(t, 0.91, alert, still);
      dome?.tick(t, still);
      for (const { light, activity } of lamps) light(night, activity);
      for (const step of steps) step(t, now, still);
    },
    // Parent scene owns the static buildings, including any damage visuals.
    dispose() {
      relief.dispose();
      dome?.dispose();
      guards.dispose();
    },
  };
}

export function surveyLabel(terrain: CombatTerrain | undefined, fr: boolean) {
  const plan = terrain?.plan;
  if (!plan) return fr ? 'Bâtiments masqués' : 'Buildings masked';
  const count = plan.buildings.length;
  const suffix = count === 1 ? '' : 's';
  const mark =
    plan.kind === 'local' ? (fr ? 'Plan local' : 'Local plan') : fr ? 'Relevé estimé' : 'Estimated layout';
  return mark + ' · ' + count + (fr ? ' bâtiment' : ' building') + suffix;
}
