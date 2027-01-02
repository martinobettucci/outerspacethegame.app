/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/DAT.md §14.100 | docs/MANUAL_PLAN.md §10.99 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.4 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec All declarations and algorithms in this file implement: docs/MASTER_PLAN.md §W8; docs/GAME_BOOK.md §14; docs/DESIGN_GUIDE.md §8. */
/**
 * W8 — le CRUSADER, petite planète volante (MASTER_PLAN W8, décisions
 * responsable 2026-07-21) : le combat_l ne se pose JAMAIS. Il naît en
 * SURVOL avec 25 % de la population de la planète source (proportions
 * d'âges), une infrastructure FIGÉE (non modifiable : ni construire, ni
 * placer, ni upgrader), des stocks fongibles plafonnés à l'équivalent
 * d'une planète S, l'oxygène AU STOCK (cap pop 2 000 [TUNE]).
 */

import type { ProbeQuota } from './ships.js';
import { roomCapacity } from './privateStorage.js';
import type { VehicleSize } from './types.js';
import { UNIT_PRODUCTION_HOURS_BY_DISTRICT_LEVEL, type UnitKey } from './units.js';

export const CRUSADER = {
  /** Capacité de stock fongible (équivalent planète S). [TUNE] */
  stockCapT: 800,
  /** Plafond de population à bord. [TUNE] */
  popCap: 2_000,
  /** Fraction de la population source qui migre à la naissance. */
  migrationFraction: 0.25,
  /** Provisions d'amorçage puisées au stock du monde source — l'oxygène
   *  d'abord : à bord on respire AU STOCK (mort instantanée à sec). `food` se
   *  compte en vrais repas (O5.27).
   *  [TUNE-v1 interp annoncée] */
  birthStock: { oxygen: 100, food: 50, water: 50 },
  /** Emplois FIXES à bord (infra figée : ni construire ni upgrader) —
   *  le chômage se mesure contre CE plafond. [TUNE-v1] */
  fixedJobs: 400,
  /** Infrastructure FIGÉE (descriptive v1 — les effets s'activent par
   *  sous-chunk W8b→W8e) : residential L3, usines L3 (usinage partiel
   *  d'office), 3 spaceports L3, 3 warehouses L3, ADN complet, PAS de
   *  markets. */
  infra: {
    residential: 3,
    factoriesL3: true,
    spaceports: [3, 3, 3],
    warehouses: [3, 3, 3],
    /** One pad: the daily limit of a world with a single level 3 pad. [TUNE] */
    probePads: [3],
    dna: 'full',
    markets: false,
  },
  /** The air aboard is kept temperate, so a price that asks for the crystal
   * of the local climate asks for this one. [TUNE] */
  climate: 'temperate',
} as const;

/** Docks VOLANTS (W8c) : 3 spaceports L3 figés — comptes cumulés L3
 *  (2S+2M+2L chacun) → 6 S / 6 M / 6 L. Les invités DOCKENT au
 *  Crusader et consomment « comme au sol » sur SES ressources. */
export function crusaderDocks(): { s: number; m: number; l: number } {
  return { s: 6, m: 6, l: 6 };
}

/** One unit takes the time of a level 3 military district. */
export const CRUSADER_UNIT_HOURS = UNIT_PRODUCTION_HOURS_BY_DISTRICT_LEVEL[2];

/** Places for finished ground vehicles, separate for each size. The three
 * warehouses count. A ship has no open ground to add to them. */
export function crusaderVehicleCapacity(): Record<VehicleSize, number> {
  const places = (size: VehicleSize) =>
    CRUSADER.infra.warehouses.reduce((sum, level) => sum + roomCapacity(size, level), 0);
  return { s: places('s'), m: places('m'), l: places('l') };
}

/** What the captain reads about the workshops of an own Crusader. */
export interface CrusaderWorkshops {
  probes: ProbeQuota;
  vehicles: { key: UnitKey; level: number; count: number }[];
  /** Places taken or promised to an order, against `crusaderVehicleCapacity`. */
  vehiclePlaces: Record<VehicleSize, number>;
}

/** Le Crusader est LA coque combat L (une seule classe volante). */
export function isCrusader(
  category: string | null | undefined,
  size: string | null | undefined,
): boolean {
  return category === 'combat' && size === 'l';
}

/**
 * Ventile un total de migrants en cohortes PROPORTIONNELLES aux âges de
 * la source (arrondis réparés sur les actifs — jamais de somme fausse).
 */
export function crusaderMigrants(
  source: { children: number; actives: number; seniors: number },
  fraction = CRUSADER.migrationFraction,
  cap = CRUSADER.popCap,
): { children: number; actives: number; seniors: number; total: number } {
  const pop = source.children + source.actives + source.seniors;
  const total = Math.min(Math.floor(pop * fraction), cap);
  if (pop <= 0 || total <= 0) return { children: 0, actives: 0, seniors: 0, total: 0 };
  let children = Math.floor((source.children / pop) * total);
  let seniors = Math.floor((source.seniors / pop) * total);
  // Demographic carry stays on the ground. The two remainders normally
  // round to whole adults. On a very old world there may be none left.
  const actives = Math.min(Math.floor(source.actives), total - children - seniors);
  const additional = Math.min(Math.floor(source.children) - children, total - actives - children - seniors);
  children += additional;
  seniors += total - children - seniors - actives;
  return { children, actives, seniors, total };
}
