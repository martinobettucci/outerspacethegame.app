/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
import { BUILDING_HP_BY_LEVEL } from './buildings.js';

export const STRUCTURE_FIRE_HOURS = 6;
export const EMERGENCY_HOURS = 2;
export const HP_PER_ORE = 200;
export const RECOVERY_PER_LEVEL = 1;

export type StructureCondition = {
  hp: number;
  maxHp: number;
  revision: number;
  incidentAt: number | null;
  abandoned: boolean;
  repairDueAt: number | null;
  repairOre: number;
};

/** Tonnes that one depot adds to the storage of its world. [TUNE] DG §3.3b */
export const depotStorageT = (level: number): number => [200, 400, 600][level - 1] ?? 0;

export function armourAt(level: number): number {
  const max = BUILDING_HP_BY_LEVEL[level - 1];
  if (!max) throw new RangeError('Invalid building level');
  return max;
}

export function siteQuote(level: number, hp: number | null, abandoned: boolean) {
  const maxHp = armourAt(level);
  const integrity = Math.max(0, Math.min(maxHp, hp ?? maxHp));
  const repairOre =
    integrity > 0
      ? Math.ceil((maxHp - integrity) / HP_PER_ORE) + (abandoned ? level * RECOVERY_PER_LEVEL : 0)
      : 0;
  return { hp: integrity, maxHp, repairOre };
}

/** UTC milliseconds, just like work orders. Animation never completes a paid repair. */
export function conditionAt(site: StructureCondition, now: number, scale: number) {
  const hour = 3_600_000 / Math.max(1e-9, scale);
  const fireEnd =
    site.incidentAt === null ? null : site.incidentAt + Math.round(STRUCTURE_FIRE_HOURS * hour);
  const fireMs =
    fireEnd === null || site.hp <= 0 || site.hp >= site.maxHp
      ? 0
      : Math.max(0, Math.min(STRUCTURE_FIRE_HOURS * hour, fireEnd - now));
  const hot = Math.min(1, fireMs / (hour * STRUCTURE_FIRE_HOURS * 0.4));
  const remainingMs = site.repairDueAt === null ? null : Math.max(0, site.repairDueAt - now);
  const repair =
    remainingMs === null
      ? 0
      : Math.min(1, Math.max(0, 1 - remainingMs / Math.max(1, Math.round(EMERGENCY_HOURS * hour))));
  const severity = Math.min(1, Math.max(site.abandoned ? 0.34 : 0, 1 - site.hp / site.maxHp));
  return { fireMs, hot, remainingMs, repair, severity };
}
