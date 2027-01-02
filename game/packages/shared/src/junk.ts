/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.2–§O6.5 | docs/DAT.md §14 | docs/GAME_BOOK.md §15/§22 | docs/DESIGN_GUIDE.md §1/§3.2/§10.4 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P3 “Junk fields” and “Salvage claims”; docs/GAME_BOOK.md §6/§22; docs/DESIGN_GUIDE.md §8.8/§10.4. */
/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 | docs/BALANCE_LOG.md Round 86 */
/**
 * Debris fields (GB §22, DG §10.4), pure rules.
 *
 * A battle leaves debris in a cell of 0.5 pc, one field per cell. The field
 * loses 1.5 % of what remains each day. It strikes a hull once on landing,
 * once on take-off and once per crossing, and wears it a little each day in
 * orbit. A junk collector gathers 30 T a day.
 */
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/MANUAL_PLAN.md §5 */
import { junkDamageMult } from './passives.js';
import type { ResourceId } from './resources.js';
import { HULL_WEAR_FLOOR_HP } from './wear.js';

/** Côté d'une cellule de champ (pc) [TUNE — DG §10.4 « 0.5 pc cell »]. */
export const JUNK_CELL_PC = 0.5;
/** Share of a field that is left after one day (owner, 2026-12-28). */
export const JUNK_DECAY_KEEP_PER_DAY = 0.985;
/** One hit: HP per tonne of debris in the cell [TUNE, Round 86]. */
export const JUNK_HIT_HP_PER_T = 0.05;
/** One hit never costs more, however dense the field [TUNE, Round 86]. */
export const JUNK_HIT_MAX_HP = 3;
/** A day in orbit costs this share of a hit [TUNE, Round 86]. */
export const JUNK_WEAR_SHARE_PER_DAY = 1 / 20;
/** Debris takes at least this long to finish a hull on its last point,
 * whatever else has worn it down (owner, 2026-12-28). */
export const JUNK_LAST_POINT_DAYS = 60;
/** The wear of the last hull point, as a share of the wear above it. */
export const JUNK_LAST_POINT_SHARE =
  1 / (JUNK_LAST_POINT_DAYS * JUNK_HIT_MAX_HP * JUNK_WEAR_SHARE_PER_DAY);
/** Un coup de collecte (v1 : le « 30 T/day » du collector, discrétisé en
 * UN scoop par 24 h-jeu [TUNE-v1 annoncé]). */
export const JUNK_SCOOP_T = 30;
export const JUNK_SCOOP_COOLDOWN_HOURS = 24;
/** At this mass or less the field is gone (owner, 2026-12-28). */
export const JUNK_FIELD_EPSILON_T = 0.1;

export function isLiveJunk(amountT: number) {
  return amountT > JUNK_FIELD_EPSILON_T;
}

/** Coût du junk collector (accessoire atelier L2 — DG §8.8) [TUNE]. */
export const JUNK_COLLECTOR_COST: Partial<Record<ResourceId, number>> = {
  steel_l: 15,
  silicon: 5,
};

/** Indice de cellule d'une coordonnée (grille fixe alignée sur 0). */
export function junkCellOf(coordPc: number): number {
  return Math.floor(coordPc / JUNK_CELL_PC);
}

/** Mass of a field at nowMs. It thins without a step and never backwards. */
export function evalJunkAmount(
  amountT: number,
  asOfMs: number,
  nowMs: number,
  timeScale=1,
): number {
  if (amountT <= 0) return 0;
  const days = Math.max(0, nowMs - asOfMs)*timeScale / 86_400_000;
  return amountT * Math.pow(JUNK_DECAY_KEEP_PER_DAY, days);
}

/** HP of one hit: a landing, a take-off or a crossing. Plating reduces the
 * hit after the ceiling, or it would be worth nothing in a dense field. */
export function junkHitHp(amountT: number, accessories: readonly string[] = []): number {
  if (!isLiveJunk(amountT)) return 0;
  return Math.min(JUNK_HIT_MAX_HP, amountT * JUNK_HIT_HP_PER_T) * junkDamageMult(accessories);
}

/** Hull left after one hit. Debris annoys: a hit never takes the last point. */
export function junkHitLeaves(hp: number, hitHp: number): number {
  return Math.max(Math.min(hp, HULL_WEAR_FLOOR_HP), hp - Math.max(0, hitHp));
}

/** HP that a hull loses in one day of orbit, at the present mass. */
export function junkWearHpPerDay(amountT: number, accessories: readonly string[] = []): number {
  return junkHitHp(amountT, accessories) * JUNK_WEAR_SHARE_PER_DAY;
}

/** What a stopped hull keeps in store: the wear before the ceiling. It thins
 * with the field, so the wear stays level until the field is thin enough. */
export function junkWearDrive(amountT: number, accessories: readonly string[] = []): number {
  if (!isLiveJunk(amountT)) return 0;
  return amountT * JUNK_HIT_HP_PER_T * JUNK_WEAR_SHARE_PER_DAY * junkDamageMult(accessories);
}

/** The ceiling of the daily wear for this hull. */
export function junkWearMost(accessories: readonly string[] = []): number {
  return JUNK_HIT_MAX_HP * JUNK_WEAR_SHARE_PER_DAY * junkDamageMult(accessories);
}

/** Claim rig (DG §8.8) : réclamer les coques SANS propriétaire (épaves du
 * survival-out — GB §6 « no honor », l'économie du salvage) [TUNE]. */
export const CLAIM_RIG_COST: Partial<Record<ResourceId, number>> = {
  steel_l: 25,
  gold: 5,
};
/** Durée de la réclamation (heures de jeu — canon « after 2 h ») [TUNE]. */
export const CLAIM_HOURS = 2;
/** Proximité exigée, au départ ET à l'échéance (pc) [TUNE-v1 — le canon
 * dit « proximity » sans la chiffrer ; même échelle que le transfert de
 * carburant]. */
export const CLAIM_RADIUS_PC = 1;

export function claimInReach(a: { x: number; y: number }, b: { x: number; y: number }) {
  return Math.hypot(a.x - b.x, a.y - b.y) <= CLAIM_RADIUS_PC;
}

/** Apply the same exhausted-tank tolerance as the fuel alarm. */
export function canHoldClaim(hull: {
  status: string;
  claimRig: boolean;
  followShipId: string | null;
  fuelUnits: number;
}) {
  return (hull.status === 'idle' || hull.status === 'hovering') && !hull.followShipId &&
    hull.claimRig && Number.isFinite(hull.fuelUnits) && hull.fuelUnits > 1e-9;
}
