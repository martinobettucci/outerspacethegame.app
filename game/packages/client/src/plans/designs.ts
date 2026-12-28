/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
import { titleTerm } from '../i18n/catalogue';
import { resourceName } from '../i18n/terms';
import type { PlanetDetail } from '../api';
import {
  ARTIFICIAL_LAND,
  BUILDINGS,
  GEAR,
  planStockKey,
  PLAN_DESIGNS,
  resolveCost,
  type BuildingKey,
  type TechNodeKey,
  type CostBundle,
} from '@atg/shared';

export type PlanLanguage = 'en' | 'fr';
export const pressCopy = {
  en: {
    study: 'Printed plan · Review in Technology DNA',
    available: 'Plan held',
    invalid: 'This surface cannot use this plan.',
    unavailable: 'Plan reader offline',
    stockOnly: 'Research with materials',
    short: 'More materials needed',
    alternative: 'You have a plan. Without it, you would need more materials to learn this design.',
  },
  fr: {
    study: 'Plan en stock · Consulter l’ADN technologique',
    available: 'En stock',
    invalid: 'Ce plan ne convient pas à cette surface.',
    unavailable: 'Lecteur de plans indisponible',
    stockOnly: 'Recherche par matériaux',
    short: 'Matériaux insuffisants',
    alternative:
      'Vous avez un plan. Sans lui, il faudrait plus de matériaux pour apprendre cette technique.',
  },
};
export function localBill(planet: PlanetDetail, cost: CostBundle, lang: PlanLanguage) {
  return Object.entries(resolveCost(cost, planet.climate)).map(([key, tons]) => ({
    key,
    tons: tons ?? 0,
    label: resourceName(lang, key),
  }));
}
export function acceptsSurface(p: Pick<PlanetDetail, 'civil' | 'land'>, k: BuildingKey) {
  // The server sends no reading of artificial land to a world that has no shore for it.
  if (k === ARTIFICIAL_LAND && p.land === null) return false;
  return !p.civil?.artificial || !['mine', 'crystal_extractor', 'terraformer', 'wind_turbine'].includes(k);
}
export function currentPlan(p: PlanetDetail, k: TechNodeKey, lang: PlanLanguage = 'en') {
  const key = PLAN_DESIGNS.find((key) => key === k);
  if (!key) return;
  const stock = p.tech.plans?.[key];
  if (!stock) return;
  return {
    design: key,
    stock,
    image: '/generated/models/gear-' + planStockKey(key) + '.webp',
    placement: localBill(p, BUILDINGS[key].placementCost, lang),
  };
}
export function printingDesk(p: PlanetDetail, lang: PlanLanguage) {
  return PLAN_DESIGNS.filter(
    (k) => p.tech.unlocked.includes(k) && p.tech.maskAllowed.includes(k) && acceptsSurface(p, k),
  )
    .map((k) => {
      const def = GEAR[planStockKey(k)]!;
      return {
        key: def.key,
        label: titleTerm(lang, k),
        image: '/generated/models/building-' + k + '-1.webp',
        hours: def.fabricationHours,
        materials: localBill(p, def.fabricationCost, lang),
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label, lang));
}
