/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { conditionAt } from '@atg/shared';
import type { PlanetBuilding } from '../../api';
import { aftermath } from './aftermath';
import { dereliction } from './dereliction';
import { pitCrew } from './pitCrew';
import { seedOf } from './atelier';

/** Install before positioning and pier scaling so the crew works in plot space. */
export function dressCondition(model: T.Group, b: PlanetBuilding) {
  const site = b.condition;
  if (!site?.repairOre) return null;
  const seed = seedOf(b.id);
  const height = Math.max(0.2, new T.Box3().setFromObject(model, true).max.y);
  const severity = Math.max(0.12, conditionAt(site, 0, 1).severity);
  const debris = dereliction(seed, severity);
  const flames = site.hp < site.maxHp ? aftermath(seed, height, severity) : null;
  const crew = site.repairDueAt !== null ? pitCrew(seed) : null;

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
  model.add(debris.root);
  if (flames) model.add(flames.root);
  if (crew) model.add(crew.root);
  return (time: number, now: number, scale: number, still: boolean) => {
    const state = conditionAt(site, now, scale);
    // Keep evidence visible until authoritative completion or a fresh hit.
    const progress = Math.min(0.99, state.repair);
    flames?.tick(time, state.hot * (1 - progress), still);
    debris.tick(time, progress, still);
    crew?.tick(time, progress, still);
  };
}
