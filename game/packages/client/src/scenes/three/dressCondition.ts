/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @spec docs/BACKLOG.md#O4-1 | docs/OVERHAUL.md §O4.1 | docs/COMBAT.md §10 | docs/ANIMATION.md §6 | docs/DESIGN_SYSTEM_APP.md §14.51 | docs/MANUAL_PLAN.md §10.29 */
/** @spec docs/BACKLOG.md#O1-34 | docs/ANIMATION.md §1–3/5.3 | docs/DESIGN_SYSTEM_APP.md §14.48 | docs/MANUAL_PLAN.md §10.26 */
import { emergencyRig } from './emergencyRig';
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { conditionAt } from '@atg/shared';
import type { PlanetBuilding } from '../../api';
import { localBreeze } from './sky/openAir';
import { aftermath } from './aftermath';
import { createSteamRupture, type SteamRupture } from './steamRupture';
import { dereliction } from './dereliction';
import { pitCrew } from './pitCrew';
import { seedOf } from './atelier';

/** Keep the same service side throughout an incident. The primary face
 * points to the nearer street on the outside of its quadrant. */
export function responseHeading(x: number, z: number) {
  return x < 0 ? (z < 0 ? 180 : 270) : z < 0 ? 90 : 0;
}

/** Install before positioning and pier scaling so the crew works in plot space. */
export function dressCondition(
  model: T.Group,
  b: Pick<PlanetBuilding,'id'|'condition'>,
  pausedAt: number | null = null,
  staffed = true,
  heading = 0,
) {
  const site = b.condition;
  if (!site?.repairOre) return null;
  const seed = seedOf(b.id);
  const height = Math.max(0.2, new T.Box3().setFromObject(model, true).max.y);
  const severity = Math.max(0.12, conditionAt(site, 0, 1).severity);
  const debris = dereliction(seed, severity);
  const flames = site.hp < site.maxHp ? aftermath(seed, height, severity) : null;
  const response = staffed && pausedAt === null;
  const crew = response && site.repairDueAt !== null ? pitCrew(seed) : null;
  const team = emergencyRig(seed);
  // Align the nozzle and the source on the same side of the building.
  team.root.rotation.y = T.MathUtils.degToRad(heading);
  if (flames) flames.root.rotation.y = team.root.rotation.y;
  team.root.traverse((o) => {
    o.raycast = () => {};
  });

  // Surface corrosion persists after the flame front dies. Don't extinguish
  // operating windows or recolour nearby healthy rigs sharing a relief map.
  const burnt = new Set<T.Material>();
  model.traverse((o) => {
    if (!(o instanceof T.Mesh) || !o.userData.skin) return;
    const m = o.material;
    if (
      m instanceof T.MeshStandardMaterial &&
      !burnt.has(m) &&
      !['glass', 'lamp'].includes(o.userData.skin)
    ) {
      m.color.multiplyScalar(1 - 0.48 * severity);
      burnt.add(m);
    }
  });
  model.add(debris.root, team.root);
  if (flames) model.add(flames.root);
  if (crew) model.add(crew.root);
  // A break in the cooling circuit by the service hatch. Cold wreckage
  // costs no particle buffers. disposeTree owns attached GPU resources.
  let rupture: SteamRupture | undefined;
  const breeze = localBreeze(team.root);
  return (time: number, now: number, scale: number, still: boolean) => {
    const state = conditionAt(site, now, scale);
    // Keep evidence visible until authoritative completion or a fresh hit.
    // Only the repair timer is domestic. The incident keeps its own deadline.
    const progress = Math.min(
      0.99,
      pausedAt === null ? state.repair : conditionAt(site, pausedAt, scale).repair,
    );
    const stage = !response ? 'ruin' : crew ? 'repair' : state.hot > 0 ? 'fire' : 'ruin';
    team.tick(time, stage === 'repair' ? Math.max(0.18, 1 - progress) : state.hot, stage, still);
    const heat = state.hot * (1 - progress);
    const wind = heat > 0 ? breeze() : undefined;
    flames?.tick(time, heat, still, wind);
    if (heat > 0 && !rupture) {
      rupture = createSteamRupture(seed);
      const vent = rupture.root;
      vent.scale.setScalar(0.36);
      vent.rotation.y = T.MathUtils.degToRad(heading);
      vent.position.set(-0.25, 0.062, 0.265).applyQuaternion(vent.quaternion);
      vent.traverse((part) => {
        part.raycast = () => {};
      });
      model.add(vent);
    }
    rupture?.update(time, heat * Math.min(1, 0.32 + severity), still, wind);
    debris.tick(time, progress, still);
    crew?.tick(time, progress, still);
  };
}
