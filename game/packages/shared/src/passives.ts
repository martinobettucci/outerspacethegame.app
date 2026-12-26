/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12 | docs/DESIGN_GUIDE.md §8.1–8.4 | docs/OVERHAUL.md §O6.5 | docs/DAT.md §14 */
import type { GearDef } from './items.js';
import { UPGRADE_EFFECTS, type HullDef } from './ships.js';
/** @spec All declarations and algorithms in this file implement: docs/GEAR_CATALOG.md §1; JOURNAL 2026-07-22 (« go pour tout »). */
/**
 * W9d — effets des accessoires PASSIFS (chiffres [TUNE] jusqu'au tour
 * d'équilibrage W9f). Chaque helper lit la liste `accessories` d'une
 * coque et rend le modificateur applicable ; le grade ENHANCED est la
 * variante `<key>_enhanced` (fabriquée sur bâtiment hôte L3, figée à
 * la fabrication).
 */

function grade(accessories: readonly string[], key: string): 0 | 1 | 2 {
  if (accessories.includes(`${key}_enhanced`)) return 2;
  if (accessories.includes(key)) return 1;
  return 0;
}

/** heat_recycler : drain de survol ×0,85 / ×0,75. */
export function hoverDrainMult(accessories: readonly string[]): number {
  return [1, 0.85, 0.75][grade(accessories, 'heat_recycler')]!;
}

/** cryo_larder : capacité de provisions ×1,5 / ×2. */
export function survivalCapacityMult(accessories: readonly string[]): number {
  return [1, 1.5, 2][grade(accessories, 'cryo_larder')]!;
}

/** docking_clamps : séjour à quai étranger ×2 / ×3. */
export function dwellMult(accessories: readonly string[]): number {
  return [1, 2, 3][grade(accessories, 'docking_clamps')]!;
}

/** signal_mirror : rayon de scan du vaisseau (pc) — 20 de base.
 * @spec docs/BACKLOG.md#O1-65 | docs/DAT.md §14.81 */
export const SIGNAL_MIRROR_SCAN_PC = { basic: 60, enhanced: 100 } as const;
export function shipScanPc(accessories: readonly string[], basePc: number): number {
  return [basePc, SIGNAL_MIRROR_SCAN_PC.basic, SIGNAL_MIRROR_SCAN_PC.enhanced][grade(accessories, 'signal_mirror')]!;
}

/** survey_suite : +1 palier d'intel en survol, plafonné L2 / L3. */
export function surveyIntelCap(accessories: readonly string[]): 0 | 2 | 3 {
  return [0, 2, 3][grade(accessories, 'survey_suite')] as 0 | 2 | 3;
}

/** ballast_shielding : dégâts de junk ×0,5 / ×0,25. */
export function junkDamageMult(accessories: readonly string[]): number {
  return [1, 0.5, 0.25][grade(accessories, 'ballast_shielding')]!;
}

/** flare_dampers : usure champ stellaire/flare ×0,5 / ×0,25 —
 *  CUMULABLE avec la morphose appariée (qui annule déjà tout). */
export function starFieldWearMult(accessories: readonly string[]): number {
  return [1, 0.5, 0.25][grade(accessories, 'flare_dampers')]!;
}

/** trim_vanes : pénalité de charge (loadFrac, DG §8.2) ÷2 / ÷4. */
export function loadPenaltyMult(accessories: readonly string[]): number {
  return [1, 0.5, 0.25][grade(accessories, 'trim_vanes')]!;
}

/** berth_module : pax ×1,25 / ×1,5. */
export function paxMult(accessories: readonly string[]): number {
  return [1, 1.25, 1.5][grade(accessories, 'berth_module')]!;
}

/** course_optimizer : burn de trajet ×0,9 / ×0,85. */
export function travelBurnMult(accessories: readonly string[]): number {
  return [1, 0.9, 0.85][grade(accessories, 'course_optimizer')]!;
}

/** cargo_netting : +1 / +2 conteneurs. */
export function containerBonus(accessories: readonly string[]): number {
  return [0, 1, 2][grade(accessories, 'cargo_netting')]!;
}

/** mooring_winch : redéploiement d'entrepôt ÷2 / ÷3. */
export function retrieveTimeMult(accessories: readonly string[]): number {
  return [1, 0.5, 1 / 3][grade(accessories, 'mooring_winch')]!;
}

/** bilge_purifier : drain de survie équipage ×0,75 / ×0,5. */
export function survivalDrainMult(accessories: readonly string[]): number {
  return [1, 0.75, 0.5][grade(accessories, 'bilge_purifier')]!;
}

/** stargate_caller : péage de gate étranger ×0,75 / ×0,5. */
export function gateTollMult(accessories: readonly string[]): number {
  return [1, 0.75, 0.5][grade(accessories, 'stargate_caller')]!;
}

/** salvage_grapnel : temps de réclamation ×0,5 / ×0,25. */
export function claimTimeMult(accessories: readonly string[]): number {
  return [1, 0.5, 0.25][grade(accessories, 'salvage_grapnel')]!;
}

/** haggler_matrix : prix du négoce inné ×0,9 / ×0,85. */
export function innatePriceMult(accessories: readonly string[]): number {
  return [1, 0.9, 0.85][grade(accessories, 'haggler_matrix')]!;
}

/** ore_hopper : scoop de junk ×1,5 / ×2. */
export function junkScoopMult(accessories: readonly string[]): number {
  return [1, 1.5, 2][grade(accessories, 'ore_hopper')]!;
}

/** solar_sails : rayon (pc) de survol GRATUIT autour d'une étoile. */
export function solarSailFreeHoverPc(accessories: readonly string[]): number {
  return [0, 8, 15][grade(accessories, 'solar_sails')]!;
}

/** gyro_stabilizers: landing wear ×0.5 / ×0.25.
 * @spec docs/BACKLOG.md#O2-45 | docs/GEAR_CATALOG.md §1 | docs/DIPLOMACY.md §5 */
export function landingWearMult(accessories: readonly string[]): number {
  return [1, 0.5, 0.25][grade(accessories, 'gyro_stabilizers')]!;
}

/** escape_thrusters : fraction d'alarme d'auto-fuite (base 0,25). */
export function fleeAlarmFraction(accessories: readonly string[], baseFraction: number): number {
  return [baseFraction, 0.4, 0.5][grade(accessories, 'escape_thrusters')]!;
}

/**
 * Coefficients de pénalité de charge (DG §8.2). À charge pleine (loadFrac = 1,
 * sans accessoire), la vitesse chute de `LOAD_SPEED_PENALTY` et la consommation
 * grimpe de `LOAD_BURN_PENALTY`. Nommés pour que le Codex les rende EN DIRECT
 * (contrat anti-dérive, facts.ts) — jamais dupliqués en littéral. [TUNE] DG §8.2
 */
export const LOAD_SPEED_PENALTY = 0.15;
export const LOAD_BURN_PENALTY = 0.5;

/**
 * Pénalité de CHARGE (DG §8.2 — livrée avec W9d) : loadFrac =
 * conteneurs utilisés / conteneurs + surcharge de blindage. speedEff = v×(1 − 0,15×f×mult),
 * burnEff = b×(1 + 0,5×f×mult) — trim_vanes divise la pénalité.
 */
export function loadFracPenalty(
  usedContainers: number,
  totalContainers: number,
  accessories: readonly string[],
  armor?: number,
): { speedMult: number; burnMult: number; loadFrac: number; hold: number; weight: number } {
  const hold = totalContainers > 0 ? Math.min(1, Math.max(0, usedContainers / totalContainers)) : 0;
  const weight = UPGRADE_EFFECTS.armor.weightAdd[(armor ?? 1) - 2] ?? 0;
  const f = hold + weight;
  const mult = loadPenaltyMult(accessories);
  return {
    loadFrac: f,
    hold,
    weight,
    speedMult: 1 - LOAD_SPEED_PENALTY * f * mult,
    burnMult: 1 + LOAD_BURN_PENALTY * f * mult,
  };
}

/** W9d cargo_netting : conteneurs EFFECTIFS d'une coque. */
export function effectiveContainers(baseContainers: number, accessories: readonly string[]): number {
  return baseContainers + containerBonus(accessories);
}

/** Apply the extension to the bare cargo hull, then add the best net once. */
export function fittedContainers(
  hull: Pick<HullDef, 'category' | 'containers'> | null | undefined,
  accessories: readonly string[],
  upgrades: Record<string, number> | null | undefined,
): number {
  if (!hull) return 0;
  const level = hull.category === 'cargo' ? upgrades?.cargo : undefined;
  const multiplier = level === 1 || level === 2 ? UPGRADE_EFFECTS.cargo.containersMult[level - 1]! : 1;
  return effectiveContainers(hull.containers * multiplier, accessories);
}

/** Project a detachment without mutating either the live hull or its preview. */
export function afterGearRemoval(
  def: GearDef,
  hull: HullDef | undefined,
  accessories: readonly string[],
  upgrades: Record<string, number>,
) {
  if (!hull || def.freightOnly) return null;
  const next = { ...upgrades };
  if (def.kind === 'upgrade') {
    if (def.slot !== 'cargo' || hull.category !== 'cargo' || next.cargo !== def.level) return null;
    delete next.cargo;
  } else if (!accessories.includes(def.key)) return null;
  const remaining = accessories.filter((key) => key !== def.key);
  return {
    accessories: remaining, upgrades: next, containers: fittedContainers(hull, remaining, next),
    pax: Math.floor((hull.pax ?? 0) * paxMult(remaining)),
  };
}
