/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
import type { PlanetDetail } from '../api';
import {
  BUILDINGS,
  GEAR,
  planStockKey,
  PLAN_DESIGNS,
  RESOURCES,
  resolveCost,
  type BuildingKey,
  type TechNodeKey,
  type CostBundle,
  type ResourceId,
} from '@atg/shared';

export type PlanLanguage = 'en' | 'fr';
export const pressCopy = {
  en: {
    study: 'Printed plan · Review in Technology DNA',
    available: 'Plan held',
    invalid: 'This surface cannot use this plan.',
    working: 'Research order in progress.',
    unavailable: 'Plan reader offline',
    stockOnly: 'Research with materials',
    short: 'More materials needed',
    alternative: 'You have a plan. Without it, you would need more materials to learn this design.',
  },
  fr: {
    study: 'Plan en stock · Consulter l’ADN technologique',
    available: 'Plan en stock',
    invalid: 'Ce plan ne convient pas à cette surface.',
    working: 'Recherche en cours.',
    unavailable: 'Lecteur de plans indisponible',
    stockOnly: 'Recherche par matériaux',
    short: 'Matériaux insuffisants',
    alternative:
      'Vous avez un plan. Sans lui, il faudrait plus de matériaux pour apprendre cette technique.',
  },
};
export function localBill(planet: PlanetDetail, cost: CostBundle) {
  return Object.entries(resolveCost(cost, planet.climate)).map(([key, tons]) => ({
    key,
    tons: tons ?? 0,
    label: RESOURCES[key as ResourceId].name,
  }));
}
export function acceptsSurface(p: PlanetDetail, k: BuildingKey) {
  return !p.civil?.artificial || !['mine', 'crystal_extractor', 'terraformer'].includes(k);
}
export function currentPlan(p: PlanetDetail, k: TechNodeKey) {
  const key = PLAN_DESIGNS.find((key) => key === k);
  if (!key) return;
  const stock = p.tech.plans?.[key];
  if (!stock) return;
  return {
    design: key,
    stock,
    image: '/generated/models/gear-' + planStockKey(key) + '.webp',
    placement: localBill(p, BUILDINGS[key].placementCost),
  };
}
export function printingDesk(p: PlanetDetail) {
  return PLAN_DESIGNS.filter(
    (k) => p.tech.unlocked.includes(k) && p.tech.maskAllowed.includes(k) && acceptsSurface(p, k),
  )
    .map((k) => {
      const def = GEAR[planStockKey(k)]!;
      return {
        key: def.key,
        label: k.charAt(0).toUpperCase() + k.slice(1).replace(/_/g, ' '),
        image: '/generated/models/building-' + k + '-1.webp',
        hours: def.fabricationHours,
        materials: localBill(p, def.fabricationCost),
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}
