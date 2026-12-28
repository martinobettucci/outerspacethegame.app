/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_GUIDE.md §§3.3, 3.4.1 | docs/MANUAL_PLAN.md §§10.134, 10.152 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @spec docs/BACKLOG.md#O5-20 | docs/DESIGN_GUIDE.md §§16, 19 | docs/OPTIONAL_SERVICES.md §5.5 | docs/DAT.md §14.108 */
/** @spec docs/BACKLOG.md#O6-27 | docs/BACKLOG.md §P2 “Fungible storage” and “Efficiency engine” | docs/DESIGN_GUIDE.md §3.3b/§3.4 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §5/§8/§14.3 | docs/MANUAL_PLAN.md §5/§6 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P2 “Efficiency engine” and “Fungible storage”; docs/GAME_BOOK.md §10; docs/DESIGN_GUIDE.md §3.3b/§3.4. */
/**
 * Formules canoniques — DESIGN_GUIDE §3 (v0.9.2).
 * Chaque constante [TUNE] est nommée et centralisée ici.
 */
import type { PlanetSize, Quality } from './types.js';

/** @spec docs/BACKLOG.md#O6-83 | docs/DESIGN_SYSTEM_APP.md §14.7
 * Tonnes rounded down to the hundredth, as a stock is shown. A subtraction can
 * leave 0.51 as 0.50999…: the margin keeps that hundredth, which nobody spent. */
export const floorCents = (tons: number) => Math.floor(tons * 100 + 1e-6) / 100;

/* ------------------------------------------------------------------ */
/* §3.4 — Efficacité : la cloche inclinée (THE formula)               */
/* ------------------------------------------------------------------ */

/** Plancher d'efficacité. [TUNE] DG §3.4 */
export const EFFICIENCY_FLOOR = 0.12;
/** Point idéal d'utilisation (~70 %). [TUNE] DG §3.4 */
export const EFFICIENCY_MU = 0.7;
/** Écart-type côté sous-utilisation (indulgent). [TUNE] DG §3.4 */
export const EFFICIENCY_SIGMA_UNDER = 0.35;
/** Écart-type côté surcharge (punitif). [TUNE] DG §3.4 */
export const EFFICIENCY_SIGMA_OVER = 0.15;

/**
 * E(u) = max(0.12, exp(−(u−μ)² / (2σ(u)²))) — cloche asymétrique.
 * `u` = utilisation du domaine (workforce, stock, population…).
 */
export function efficiency(u: number): number {
  if (!Number.isFinite(u) || u < 0) return EFFICIENCY_FLOOR;
  const sigma = u < EFFICIENCY_MU ? EFFICIENCY_SIGMA_UNDER : EFFICIENCY_SIGMA_OVER;
  const d = u - EFFICIENCY_MU;
  return Math.max(EFFICIENCY_FLOOR, Math.exp(-(d * d) / (2 * sigma * sigma)));
}

/** Use the unrounded share actually at work. Ordinary trace extraction
 * runs at its flat rate as soon as somebody works. The generic mine
 * follows the bell. Sky generators and services have their own rules. */
export function industryEfficiency(u: number, trace = false): number {
  if (!Number.isFinite(u) || u <= 0) return 0;
  return trace ? 1 : efficiency(u);
}

/** Whole posts at the peak shown on the shift controls. */
export const recommendedCrew = (posts: number) => Math.round(posts * EFFICIENCY_MU);

/* ------------------------------------------------------------------ */
/* §3.3b — Frein de stockage unilatéral (ne jamais punir le stock bas) */
/* ------------------------------------------------------------------ */

/** Seuil au-delà duquel le frein s'applique. [TUNE] DG §3.3b */
export const STORAGE_BRAKE_START = 0.7;
const STORAGE_BRAKE_HALT = 1;
/** Rising utilisation levels at which the simulation revisits the brake. */
export const STORAGE_EDGE_FRACTIONS = [STORAGE_BRAKE_START, 0.85, STORAGE_BRAKE_HALT] as const;

/** Owner-only snapshot. Pooled tonnes are included in the total. */
export interface StorageReading {
  storageUsedT: number;
  storagePooledT: number;
  storageCapT: number;
  storageU: number;
  /** No higher edge at capacity. A null date means no projected crossing. */
  storageNext: { u: number; atMs: number | null } | null;
}

/**
 * Multiplicateur de production selon l'utilisation du stockage :
 * 1 pour u ≤ 0.7 ; branche droite de E(u) au-dessus ; halt à u ≥ 1.
 */
export function storageBrake(u: number): number {
  if (!Number.isFinite(u) || u <= STORAGE_BRAKE_START) return 1;
  if (u >= STORAGE_BRAKE_HALT) return 0;
  return efficiency(u);
}

/* ------------------------------------------------------------------ */
/* §3.3b — Franchise de stockage de base (le « plancher »)             */
/* ------------------------------------------------------------------ */

/** Tonnage libre sans bâtiment, par taille de planète. [TUNE] DG §3.3b */
export const BASE_STORAGE_ALLOWANCE_T: Record<PlanetSize, number> = {
  s: 800,
  m: 1_000,
  l: 1_200,
};

/* ------------------------------------------------------------------ */
/* §3.2 — Population                                                   */
/* ------------------------------------------------------------------ */

/** Population de base par taille. [TUNE] DG §3.2 */
export const POP_BASE: Record<PlanetSize, number> = {
  s: 2_000,
  m: 12_000,
  l: 60_000,
};

/** Multiplicateur de qualité. [TUNE] DG §3.2 */
export const POP_QUALITY_MULT: Record<Quality, number> = {
  F: 1.0,
  E: 1.3,
  D: 1.7,
  C: 2.2,
  B: 3.0,
  A: 4.0,
};

export function popCap(size: PlanetSize, quality: Quality): number {
  return Math.round(POP_BASE[size] * POP_QUALITY_MULT[quality]);
}

/** Taux de croissance logistique journalier r. [TUNE] DG §3.2 */
export const POP_GROWTH_R = 0.05;

/**
 * Besoins de base par 1 000 têtes pondérées et par jour (tonnes). Les poids
 * survival/medicine distincts sont appliqués dans la simulation v2. [TUNE]
 */
export const POP_NEEDS_PER_1000_PER_DAY = {
  food: 1,
  water: 1,
  medicine: 0.1,
} as const;

/**
 * Compatibilité v1 : l'habitabilité ne dépend plus que de food/water.
 * La médecine v2 est optionnelle, hors natalité et agit uniquement sur la
 * pression de maladie (DG §3.2-v2 b/h). Le 3e argument reste pour ne pas
 * casser les appelants historiques de cette fonction exportée.
 */
export function habitability(
  foodSat: number,
  waterSat: number,
  _medicineSat: number,
): number {
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  return Math.min(clamp(foodSat), clamp(waterSat));
}

/** Maladie v1 : dI/jour = 1.5 × max(0, u − 0.9) − 0.05 × I (×2 sans médecine). [TUNE] */
export const ILLNESS_CROWDING_THRESHOLD = 0.9;
export const ILLNESS_GROWTH_COEF = 1.5;
export const ILLNESS_DECAY_COEF = 0.05;
export const ILLNESS_DEATH_COEF = 0.03;

export function illnessDelta(
  u: number,
  illness: number,
  medicineUnavailable: boolean,
): number {
  const growth =
    ILLNESS_GROWTH_COEF *
    Math.max(0, u - ILLNESS_CROWDING_THRESHOLD) *
    (medicineUnavailable ? 2 : 1);
  return growth - ILLNESS_DECAY_COEF * illness;
}

/**
 * Variation journalière de population :
 * ΔP = r × P × (1 − P/popCap) × H − morts de maladie.
 */
export function populationDelta(
  pop: number,
  cap: number,
  h: number,
  illness: number,
): number {
  const growth = POP_GROWTH_R * pop * (1 - pop / cap) * h;
  const deaths = ILLNESS_DEATH_COEF * illness * pop;
  return growth - deaths;
}

/* ------------------------------------------------------------------ */
/* §3.4 — Workforce                                                    */
/* ------------------------------------------------------------------ */

/** Workforce optimale par niveau de bâtiment (mines/industries). [TUNE] */
export const WORKFORCE_OPTIMAL_BY_LEVEL = [50, 120, 250] as const;
/** Part maximale de la population assignable. [TUNE] DG §3.4 */
export const WORKFORCE_ASSIGNABLE_SHARE = 0.6;

/* ------------------------------------------------------------------ */
/* §3.3 — Gisements                                                    */
/* ------------------------------------------------------------------ */

/** Minage de trace (sans gisement) : 2 T/jour, hors efficacité. [TUNE] */
export const TRACE_MINING_T_PER_DAY = 2;

/** Multiplicateur de taille pour le stock initial des gisements. [TUNE] */
export const DEPOSIT_SIZE_MULT: Record<PlanetSize, number> = {
  s: 1,
  m: 3,
  l: 10,
};

/** Stock initial : S0 = 2000 × sizeMult × qMult × U(0.6, 1.4). [TUNE] DG §3.3 */
export const DEPOSIT_BASE_STOCK_T = 2_000;
export const DEPOSIT_SPREAD_MIN = 0.6;
export const DEPOSIT_SPREAD_MAX = 1.4;
/** Deposits of an ordinary world. [TUNE] DG §2.1 */
export const DEPOSIT_COUNT_MIN = 3;
export const DEPOSIT_COUNT_MAX = 7;

/* ------------------------------------------------------------------ */
/* §4.1 — Gouvernance                                                  */
/* ------------------------------------------------------------------ */

/** Multiplicateur G d'une grande planète sous-gouvernée. Canon GB §11. */
export const UNDERGOVERNED_LARGE_MULT = 0.5;
/** Bonus G par palier de rareté du gouverneur le plus faible. [TUNE] */
export const G_RARITY_BONUS_PER_TIER = 0.02;
