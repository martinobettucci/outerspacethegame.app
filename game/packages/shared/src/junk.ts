/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.2–§O6.5 | docs/DAT.md §14 | docs/GAME_BOOK.md §15/§22 | docs/DESIGN_GUIDE.md §1/§3.2/§10.4 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P3 “Junk fields” and “Salvage claims”; docs/GAME_BOOK.md §6/§22; docs/DESIGN_GUIDE.md §8.8/§10.4. */
/**
 * Champs de junk (GB §22, DG §10.4) — règles PURES.
 *
 * Un dump ou un kill dépose du junk dans une CELLULE de 0,5 pc (max un
 * champ par cellule — les apports fusionnent) ; le champ inflige des
 * dégâts de coque à qui s'y attarde, DÉCROÎT de 10 %/jour, se collecte
 * au junk collector (30 T/jour), et disparaît près d'un trou noir (puits
 * canon sans conséquence).
 */
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/MANUAL_PLAN.md §5 */
import type { ResourceId } from './resources.js';

/** Côté d'une cellule de champ (pc) [TUNE — DG §10.4 « 0.5 pc cell »]. */
export const JUNK_CELL_PC = 0.5;
/** Décroissance du champ : fraction restante après un jour [TUNE]. */
export const JUNK_DECAY_KEEP_PER_DAY = 0.9;
/** One impact per crossing. The same coefficient applies per day at rest. */
export const JUNK_IMPACT_HP_PER_T = 15 / 30;
export const JUNK_HAZARD_HP_PER_T_PER_DAY = JUNK_IMPACT_HP_PER_T;
/** Dumps par jour RÉEL et par coque [TUNE]. */
export const JUNK_DUMPS_PER_DAY = 5;
/** Inner exclusion radius of a Sovereign's sole founding world (pc). */
export const JUNK_NO_DUMP_STARTER_PC = 50;
/** Rayon du puits d'un trou noir : dump sans conséquence (canon). */
export const JUNK_SINK_RADIUS_PC = 5;
/** Un coup de collecte (v1 : le « 30 T/day » du collector, discrétisé en
 * UN scoop par 24 h-jeu [TUNE-v1 annoncé]). */
export const JUNK_SCOOP_T = 30;
export const JUNK_SCOOP_COOLDOWN_HOURS = 24;
/** En deçà, le champ est réputé dissipé (nettoyage paresseux). */
export const JUNK_FIELD_EPSILON_T = 0.05;

/** A relinquished founding world has no owner and therefore zero owned planets. */
export function protectedFromDumping(starter: boolean, ownedPlanets: number, distancePc: number) {
  return starter && ownedPlanets === 1 && distancePc < JUNK_NO_DUMP_STARTER_PC;
}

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

/** Tonnage ÉVALUÉ d'un champ à nowMs — décroissance EXPONENTIELLE
 * (0,9^jours), jamais négative. */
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

/** Taux de dégâts de présence d'un champ (HP/jour) pour son tonnage. */
export function junkHazardHpPerDay(amountT: number): number {
  return Math.max(0, amountT) * JUNK_HAZARD_HP_PER_T_PER_DAY;
}

/** Carcasse d'une coque détruite (T de junk) par taille [TUNE-v1] —
 * s'ajoute au fret qui se répand (GB §22 « destroyed ships become junk »). */
export const JUNK_CARCASS_T: Record<string, number> = { s: 10, m: 20, l: 40 };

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
