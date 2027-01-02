/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P2 “Universe gen” and §P3 “Star harvest”; docs/GAME_BOOK.md §22; docs/DESIGN_GUIDE.md §2.1/§8.8. */
/**
 * Étoiles & récolte (GB §22, DG §2.1/§8.8) — règles PURES.
 *
 * Le stock de carburant d'une étoile est ÉNORME mais fini, et totalement
 * ILLISIBLE (canon : « no way to read how much fuel remains ») — la seule
 * alerte de l'univers est le FLARE sous un seuil secret propre à chaque
 * étoile, visible de quiconque a l'étoile sous scope. La récolte est un gradient de distance :
 * rendement en s'approchant, dégâts de coque plus près encore (les dégâts
 * arrivent avec l'usure de coque — chunk climate shields, annoncé).
 */
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/MANUAL_PLAN.md §5 */
import { GAME_DAY_SECONDS } from './constants.js';
import type { ResourceId } from './resources.js';

/** Portée maximale du rig (au-delà : rendement nul) [TUNE]. */
export const HARVEST_D_MAX_PC = 8;
/** Distance de sécurité (en deçà : dégâts de coque, chunk usure) [TUNE]. */
export const HARVEST_D_SAFE_PC = 5;
/** Rendement maximal au contact (u/jour) [TUNE]. */
export const HARVEST_R_MAX_U_PER_DAY = 120;
/** Dégâts maximaux au contact (HP/jour) [TUNE] — usure : chunk dédié. */
export const HARVEST_D_MAX_HP_PER_DAY = 80;
/** @spec docs/BACKLOG.md#O2-49 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §2.1
 * Each star flares below its own secret share of its original reserve, drawn
 * in this range [TUNE]. Only the server knows the share of a given star. */
export const STAR_FLARE_MIN_FRACTION = 0.01;
export const STAR_FLARE_MAX_FRACTION = 0.2;

/** Coût du harvest rig (accessoire atelier, DG §8.8) [TUNE]. */
export const HARVEST_RIG_COST: Partial<Record<ResourceId, number>> = {
  steel_l: 20,
  crystal_temperate: 5,
  gold: 5,
};

/**
 * Rendement de récolte (u/jour) à la distance d (pc) — R_max × (1 − d/d_max)²
 * (DG §8.8). Nul au-delà de d_max ; jamais négatif.
 */
export function harvestYieldPerDay(dPc: number): number {
  if (dPc >= HARVEST_D_MAX_PC) return 0;
  const x = 1 - Math.max(0, dPc) / HARVEST_D_MAX_PC;
  return HARVEST_R_MAX_U_PER_DAY * x * x;
}

/**
 * Dégâts de coque (HP/jour) à la distance d — D_max × ((d_safe − d)/d_safe)²
 * en deçà de d_safe, 0 sinon (DG §8.8). Exposé dès maintenant pour l'UI
 * (préviewer le risque) ; l'application arrive avec l'usure de coque.
 */
export function harvestHullDamagePerDay(dPc: number): number {
  if (dPc >= HARVEST_D_SAFE_PC) return 0;
  const x = (HARVEST_D_SAFE_PC - Math.max(0, dPc)) / HARVEST_D_SAFE_PC;
  return HARVEST_D_MAX_HP_PER_DAY * x * x;
}

/** Division avoids rounding an exact boundary (e.g. 3 × .05) upwards. */
export function starIsFlaring(currentStockU: number, initialStockU: number, fraction: number): boolean {
  return initialStockU > 0 && currentStockU < initialStockU / (1 / fraction);
}

/** Private simulation clock. Test whole milliseconds with the sky's own
 * predicate so even a strict threshold changes on the same millisecond. */
export function starFlareAtMs(
  stock: number, initial: number, fraction: number,
  ratePerDay: number, asOfMs: number, timeScale: number,
): number | null {
  if (!(initial > 0)) return null;
  if (starIsFlaring(stock, initial, fraction)) return asOfMs;
  if (!(ratePerDay < 0 && timeScale > 0)) return null;
  const day = GAME_DAY_SECONDS * 1000;
  // Inverting the rate loses precision when a large stock is close to
  // the threshold. Search the same monotone readings as evalStarFuel.
  const visible = (at: number) =>
    starIsFlaring(stock + ratePerDay * ((at - asOfMs) / day * timeScale), initial, fraction);
  let before = Math.floor(asOfMs);
  let after = 8_640_000_000_000_000; // Last representable Date.
  if (!visible(after)) return null;
  while (after - before > 1) {
    const mid = before + Math.floor((after - before) / 2);
    if (visible(mid)) after = mid;
    else before = mid;
  }
  return after;
}
