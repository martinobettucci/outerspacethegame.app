/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
import type { ResourceId } from '@atg/shared';
import * as T from 'three';
import { equipmentBounds, machineFinish } from '../worksite/mount';
import { inspectionBase } from './inspectionBase';
import { recoveryPallet } from './recoveryPallet';
import { oxygenCradle } from './oxygenCradle';
import { waterDewar } from './waterDewar';
import { oreHopper } from './oreHopper';
import { rationCassette } from './rationCassette';
import { cellTrolley } from './cellTrolley';
import { metalSkid } from './metalSkid';
import { triageCase } from './triageCase';
import { propellantRack } from './propellantRack';
import { prismVault } from './prismVault';
import { isotopeRack } from './isotopeRack';
import { substratePack } from './substratePack';
import { sealedDrums } from './sealedDrums';

interface Pack {
  group: T.Group;
  tick(time: number, fill: number, activity: number, quiet: boolean): void;
  dispose(): void;
}

/** One demonstration container of each product. The manifest provides the
 * measured mass separately. No stock, recipe or trade values are inferred by
 * the animation. All paints and mechanisms are private to the instrument. */
const designs: Record<ResourceId, () => Pack> = {
  oxygen: () => oxygenCradle(184),
  carbon: () => substratePack(541, 'carbon'),
  hydrogen: () => isotopeRack(705, 'hydrogen'),
  ore: () => oreHopper(614),
  lithium: () => substratePack(171, 'lithium'),
  sulfur: () => sealedDrums(829, 'sulfur'),
  gold: () => metalSkid(910, 'gold'),
  uranium: () => sealedDrums(23, 'uranium'),
  deuterium: () => isotopeRack(987, 'deuterium'),
  aluminium: () => metalSkid(279, 'aluminium'),
  phosphor: () => sealedDrums(521, 'phosphor'),
  silicon: () => substratePack(342, 'silicon'),
  crystal_hot: () => prismVault(102, 'hot'),
  crystal_cold: () => prismVault(240, 'cold'),
  crystal_temperate: () => prismVault(560, 'temperate'),
  crystal_nox: () => prismVault(773, 'nox'),
  steel_l: () => metalSkid(950, 'steel_l'),
  steel_h: () => metalSkid(735, 'steel_h'),
  water: () => waterDewar(633),
  heavy_water: () => isotopeRack(526, 'heavy_water'),
  food_1: () => rationCassette(934, 1),
  food_2: () => rationCassette(437, 2),
  food_3: () => rationCassette(561, 3),
  med_1: () => triageCase(72, 1),
  med_2: () => triageCase(38, 2),
  med_3: () => triageCase(29, 3),
  fuel_cells: () => cellTrolley(168),
  fuel_cold: () => propellantRack(675, 'cold'),
  fuel_hot: () => propellantRack(652, 'hot'),
  fuel_gas: () => propellantRack(468, 'gas'),
  junk: recoveryPallet,
};

export function specimen(key: ResourceId, studio = true) {
  const prop = designs[key]();
  const group = new T.Group();
  group.name = 'specimen-' + key;
  const rations = key === 'food_1' || key === 'food_2' || key === 'food_3';
  const elapsed = rations || key === 'ore';
  // Set a complete, legible resting pose first. That also establishes the
  // instance counts for pack contents before we measure projected extents.
  const level = key === 'ore' ? 0.72 : 0.85;
  const active = rations ? 0.98 : 0.77;
  prop.tick(0, level, active, true);
  machineFinish(prop.group, 3.2);
  group.add(prop.group);
  const bounds = equipmentBounds(group);
  const size = bounds.getSize(new T.Vector3());
  const center = bounds.getCenter(new T.Vector3());
  prop.group.position.sub(center);
  group.scale.setScalar(3.01 / Math.max(0.15, size.x, size.y, size.z));
  const mount = studio ? undefined : inspectionBase();
  if (mount) {
    // The plate takes the shipping footprint. A narrow, tall bottle rack
    // needs a minimum base for stability. Scaled before the orbit pivot.
    const radius = Math.max(1.16 / group.scale.x, 0.555 * Math.hypot(size.x, size.z));
    mount.group.scale.set(radius, Math.min(0.83, radius), radius);
    mount.group.position.y = -size.y / 2;
    group.add(mount.group);
  }
  group.updateMatrixWorld(true);
  let live = true,
    last = 0;
  function tick(secs: number, quiet: boolean, pitch = 0.49) {
    if (!live) return;
    const t = Number.isFinite(secs) ? Math.max(0, secs) : 0;
    const dt = T.MathUtils.clamp(t - last, 0, 0.16);
    last = t;
    // The sample case closes briefly after inspection. Its seal releases
    // before the hinge rises. Never vary the inventory itself.
    const action =
      rations && !quiet ? 0.08 + 0.9 * T.MathUtils.smoothstep(Math.cos(0.64 * t), -0.77, -0.32) : active;
    prop.tick(elapsed ? dt : t, level, action, quiet);
    mount?.pose(pitch, t, quiet);
  }
  function dispose() {
    if (!live) return;
    live = false;
    mount?.dispose();
    group.removeFromParent();
    prop.group.removeFromParent();
    prop.dispose();
  }
  return { group, tick, dispose };
}
