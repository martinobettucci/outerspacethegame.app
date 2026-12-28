/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §3.5/§4.2 | docs/DAT.md §14.90 */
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
import { validFuelLimits, type FuelLimits } from './fuelLimits.js';
import { refusals, type Notice } from './refusals/index.js';
import { censusExchangePrice, type ExchangeLeg } from './exchange.js';
import type { ResourceId } from './resources.js';
import type { RefusalDetail } from './refusals/index.js';
import { crewMeals, daysUntil, type Stores, type Watch } from './crewSupplies.js';
import { isFood, mealDays, mealsOf } from './meals.js';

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
  /** Absent on orders signed before the captain saw the fuel limits. */
  fuelLimits?: FuelLimits;
  /** Ressource à racheter (le « give » du slot marché côté monde). */
  resource: ResourceId;
  /** Seuil de déclenchement (T) sur le réservoir de DESTINATION. */
  belowT: number;
  /** Quantité visée par rachat (T, best effort). */
  buyT: number;
}

export type SurvivalDestination = 'survival_food' | 'survival_water' | 'survival_oxygen';
export type AutoTradeDestination = 'tank' | SurvivalDestination | 'cargo';

/**
 * Réservoir de DESTINATION d'une ressource rachetée : le carburant du
 * type du réservoir va au TANK, les familles food/water/oxygen vont aux
 * PROVISIONS de survie (1 T = 1 T [TUNE-v1]), le reste en SOUTE. The three
 * foods fill one reserve, where each keeps its kind. Fuel cells bought in orbit
 * stay in the hold, where gate tolls are paid.
 */
export function autoTradeDestination(
  resource: ResourceId,
  tankFuelType: string,
): AutoTradeDestination {
  if (resource === `fuel_${tankFuelType}`) return 'tank';
  if (isFood(resource)) return 'survival_food';
  if (resource === 'water') return 'survival_water';
  if (resource === 'oxygen') return 'survival_oxygen';
  return 'cargo';
}

/** What the trigger of an order compares with its tonnes. The food aboard is
 * one reserve, counted in real meals for this crew. */
export function autoTradeLevel(destination: SurvivalDestination, stores: Stores, watch: Watch): number {
  if (destination === 'survival_water') return stores.water ?? 0;
  if (destination === 'survival_oxygen') return stores.oxygen ?? 0;
  const needs = crewMeals(watch);
  return mealsOf(needs) > 0 ? mealDays(stores, needs) * mealsOf(needs) : 0;
}

/** Days before the reserve behind an order falls to its trigger, or null when it
 * never does. */
export function autoTradeDays(
  destination: SurvivalDestination, stores: Stores, watch: Watch, belowT: number,
): number | null {
  if (destination !== 'survival_food') return daysUntil(stores, watch, destination === 'survival_water' ? 'water' : 'oxygen', belowT);
  const needs = crewMeals(watch), days = mealDays(stores, needs);
  return Number.isFinite(days) ? Math.max(0, days - belowT / mealsOf(needs)) : null;
}

/** Valide une liste de règles (bornes simples, unicité par ressource). */
export function validateAutoTradeRules(rules: AutoTradeRule[]): Notice | null {
  if (rules.length > MAX_AUTO_TRADE_RULES) {
    return refusals.checks.rulesMax(MAX_AUTO_TRADE_RULES);
  }
  const seen = new Set<string>();
  for (const r of rules) {
    if (r.fuelLimits !== undefined && !validFuelLimits(r.fuelLimits)) return refusals.notices.invalidFuelLimits;
    if (!Number.isFinite(r.belowT) || r.belowT < 0) return refusals.checks.trigger;
    if (!Number.isFinite(r.buyT) || r.buyT <= 0) return refusals.checks.purchasePositive;
    if (seen.has(r.resource)) return refusals.checks.uniqueRule;
    seen.add(r.resource);
  }
  return null;
}
