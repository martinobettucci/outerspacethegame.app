/** @spec docs/BACKLOG.md#O5-23 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DESIGN_SYSTEM_APP.md §14.125 | docs/MANUAL_PLAN.md §10.107 */
/** @spec docs/BACKLOG.md#O1-65 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.81 | docs/DESIGN_SYSTEM_APP.md §14.9/14.97 | docs/MANUAL_PLAN.md §10.79 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O2 | docs/DESIGN_SYSTEM_APP.md §14.9 | docs/GAME_BOOK.md §4 | docs/MANUAL_PLAN.md §4 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P2 “Universe gen” and §P3 “Galaxy map”/“Telescope intel”; docs/GAME_BOOK.md §2/§4/§6/§22; docs/DESIGN_GUIDE.md §2/§9; docs/MASTER_PLAN.md §W4. */
/**
 * Superpositions COSMÉTIQUES de la carte galaxie (décisions responsable
 * 2026-07-20, JOURNAL) — maths pures, testables sans three.js :
 *
 * - halo de portée télescope à la sélection d'une planète équipée
 *   (rayon = ciel du monde, règle partagée `telescopeRangePc` ; le
 *   brouillard réel reste calculé serveur, union de tous les scopes) ;
 * - cercles d'autonomie du vaisseau sélectionné : pointillés ROUGE =
 *   panne sèche avec 5 % de tolérance (0,95 × autonomie), VERT =
 *   aller-retour (0,45 × autonomie).
 */

import { BASE_SKY_PC, telescopeRangePc, TELESCOPE_SCOPE_PC_PER_LEVEL } from '@atg/shared';
export const HALO_BASE_SKY_PC = BASE_SKY_PC;
export const HALO_PC_PER_LEVEL = TELESCOPE_SCOPE_PC_PER_LEVEL;

/** Rayon du halo télescope pour un niveau de télescope ACTIF (1–3). */
export function telescopeHaloRadiusPc(level: number, crewRate = 1): number {
  return telescopeRangePc(Math.max(1, Math.min(3, level)), crewRate);
}

/** Tolérance de sécurité sur l'autonomie (5 % — canon responsable). */
export const RANGE_TOLERANCE = 0.05;

/**
 * Rayons des cercles d'autonomie (pc) : aller simple 0,95 × autonomie,
 * aller-retour 0,45 × autonomie. `null` si la coque n'a pas d'autonomie
 * mesurable (pas de fuel, pas de conso — personal/probe).
 */
export function shipRangeRadiiPc(
  fuelUnits: number,
  burnUPerPc: number,
): { oneWay: number; roundTrip: number } | null {
  if (!(fuelUnits > 0) || !(burnUPerPc > 0)) return null;
  const rangePc = fuelUnits / burnUPerPc;
  // 95 % = aller simple toléré ; 45 % = aller-retour (50 % − tolérance).
  return { oneWay: 0.95 * rangePc, roundTrip: 0.45 * rangePc };
}
