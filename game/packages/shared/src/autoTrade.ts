/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P4 “Hover auto-trade”; docs/GAME_BOOK.md §7; docs/DESIGN_GUIDE.md §3.5. */
/**
 * Auto-trade du survol étranger (GB §7, DG §3.5) — règles PURES.
 *
 * Canon : « the ship may auto-trade to top up (e.g. if food < 20, buy
 * 200 food best effort — best effort = the first available matching
 * market pair) ». La coque en survol d'un monde d'AUTRUI rachète au
 * marché local quand un réservoir passe sous son seuil ; la borne par
 * défaut refuse les prix abusifs (anti survival-extortion).
 */
import {checkText} from './vocabulary/checks.js';
import type { ResourceId } from './resources.js';
import { FOOD_RESOURCES } from './resources.js';

/** Nombre maximal de règles par coque [TUNE-v1]. */
export const MAX_AUTO_TRADE_RULES = 3;
/**
 * Borne de prix : coût maximal en tonnes de CONTREPARTIE par tonne
 * reçue. [TUNE-v1 interp du canon « refuses prices > 3× the census
 * median » — la médiane de PRIX census n'existe pas encore (le census
 * publie des totaux) ; en attendant le pricing des pods, la borne vaut
 * un taux d'échange ≤ 3:1, annoncé.]
 */
export const AUTO_TRADE_MAX_COST_PER_T = 3;

export interface AutoTradeRule {
  /** Ressource à racheter (le « give » du slot marché côté monde). */
  resource: ResourceId;
  /** Seuil de déclenchement (T) sur le réservoir de DESTINATION. */
  belowT: number;
  /** Quantité visée par rachat (T, best effort). */
  buyT: number;
}

export type AutoTradeDestination = 'tank' | 'survival_food' | 'survival_water' | 'survival_oxygen' | 'cargo';

/**
 * Réservoir de DESTINATION d'une ressource rachetée : le carburant du
 * type du réservoir va au TANK, les familles food/water/oxygen vont aux
 * PROVISIONS de survie (1 T = 1 T [TUNE-v1]), le reste en SOUTE.
 */
export function autoTradeDestination(
  resource: ResourceId,
  tankFuelType: string,
): AutoTradeDestination {
  if (resource === `fuel_${tankFuelType}`) return 'tank';
  if ((FOOD_RESOURCES as readonly string[]).includes(resource)) {
    return 'survival_food';
  }
  if (resource === 'water') return 'survival_water';
  if (resource === 'oxygen') return 'survival_oxygen';
  return 'cargo';
}

/** Valide une liste de règles (bornes simples, unicité par ressource). */
export function validateAutoTradeRules(rules: AutoTradeRule[],lang:'en'|'fr'='en'): string | null {
  if (rules.length > MAX_AUTO_TRADE_RULES) {
    return checkText.rulesMax(lang, MAX_AUTO_TRADE_RULES);
  }
  const seen = new Set<string>();
  for (const r of rules) {
    if (!Number.isFinite(r.belowT) || r.belowT < 0) return checkText.trigger(lang);
    if (!Number.isFinite(r.buyT) || r.buyT <= 0) return checkText.purchasePositive(lang);
    if (seen.has(r.resource)) return checkText.uniqueRule(lang);
    seen.add(r.resource);
  }
  return null;
}
