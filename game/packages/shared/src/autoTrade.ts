/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.90 | docs/MANUAL_PLAN.md §10.90 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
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
import { refusals, type Notice } from './refusals/index.js';
import { censusExchangePrice, type ExchangeLeg } from './exchange.js';
import type { ResourceId } from './resources.js';
import type { RefusalDetail } from './refusals/index.js';
import { FOOD_RESOURCES } from './resources.js';
import type { Watch } from './crewSupplies.js';

/** Why each order bought nothing at its last check, by resource (docs/BACKLOG.md#O3-8). */
export type AutoTradeRefusals = Record<string, { at: string; detail: RefusalDetail }>;

/** Nombre maximal de règles par coque [TUNE-v1]. */
export const MAX_AUTO_TRADE_RULES = 3;
/** Maximum multiple of the latest census conversion [TUNE]. */
export const AUTO_TRADE_MAX_COST_PER_T = 3;

export function autoTradeLimit(prices: Record<ResourceId, number>, give: ResourceId, get: ResourceId) {
  return AUTO_TRADE_MAX_COST_PER_T * censusExchangePrice(prices, give, get);
}

/** A quoted leg already charges both pool fees and includes price impact. */
export function acceptsAutoTrade(
  prices: Record<ResourceId, number>, leg: Pick<ExchangeLeg, 'give' | 'get' | 'gaveT' | 'gotT'>,
): boolean {
  // Keep the comparison in payment tonnes. Dividing a fractional fill
  // back into a unit price can round an exact-limit quote above the cap.
  const budget = autoTradeLimit(prices, leg.give, leg.get) * leg.gotT;
  return [budget, leg.gaveT, leg.gotT].every(n => Number.isFinite(n) && n > 0)
    && leg.gaveT <= budget;
}

export interface AutoTradeRule {
  /** Ressource à racheter (le « give » du slot marché côté monde). */
  resource: ResourceId;
  /** Seuil de déclenchement (T) sur le réservoir de DESTINATION. */
  belowT: number;
  /** Quantité visée par rachat (T, best effort). */
  buyT: number;
}

export type AutoTradeDestination = 'tank' | 'survival_food' | 'survival_cultured' | 'survival_water' | 'survival_oxygen' | 'cargo';

/**
 * Réservoir de DESTINATION d'une ressource rachetée : le carburant du
 * type du réservoir va au TANK, les familles food/water/oxygen vont aux
 * PROVISIONS de survie (1 T = 1 T [TUNE-v1]), le reste en SOUTE. Cultured
 * meals join the reserve of the Vess when one is aboard. Fuel cells and
 * silicon bought in orbit stay in the hold, where gate tolls are paid.
 */
export function autoTradeDestination(
  resource: ResourceId,
  tankFuelType: string,
  watch?: Watch,
): AutoTradeDestination {
  if (resource === `fuel_${tankFuelType}`) return 'tank';
  if (resource === 'food_3' && watch?.vess) return 'survival_cultured';
  if ((FOOD_RESOURCES as readonly string[]).includes(resource)) {
    return 'survival_food';
  }
  if (resource === 'water') return 'survival_water';
  if (resource === 'oxygen') return 'survival_oxygen';
  return 'cargo';
}

/** Valide une liste de règles (bornes simples, unicité par ressource). */
export function validateAutoTradeRules(rules: AutoTradeRule[]): Notice | null {
  if (rules.length > MAX_AUTO_TRADE_RULES) {
    return refusals.checks.rulesMax(MAX_AUTO_TRADE_RULES);
  }
  const seen = new Set<string>();
  for (const r of rules) {
    if (!Number.isFinite(r.belowT) || r.belowT < 0) return refusals.checks.trigger;
    if (!Number.isFinite(r.buyT) || r.buyT <= 0) return refusals.checks.purchasePositive;
    if (seen.has(r.resource)) return refusals.checks.uniqueRule;
    seen.add(r.resource);
  }
  return null;
}
