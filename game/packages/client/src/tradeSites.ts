/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import type { BuildingKey } from '@atg/shared';

export const tradeMechanisms = {
  lab: 'doseBench',
  research_center: 'studyTable',
  clinic: 'careBay',
  market: 'priceHall',
  commerce_district: 'limitOffice',
} as const satisfies Partial<Record<BuildingKey, string>>;
export type TradeSite = keyof typeof tradeMechanisms;
export const isTradeSite = (key: BuildingKey): key is TradeSite => Object.hasOwn(tradeMechanisms, key);
export const isTradeService = (key: BuildingKey) => key !== 'lab' && isTradeSite(key);

/** The same fittings go on the plot, on the bench and in the key. An
 * unconfigured lab has an empty cradle, never a default medicine. */
export const doseFittings = {
  med_1: ['lithiumFeed', 'fieldPacks'],
  med_2: ['sulfurFeed', 'clinicalBottles'],
  med_3: ['phosphorFeed', 'advancedCartridges'],
} as const;
export type Medicine = keyof typeof doseFittings;
export const medicine = (recipe?: string | null): recipe is Medicine =>
  !!recipe && Object.hasOwn(doseFittings, recipe);
