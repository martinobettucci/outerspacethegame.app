/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 */
import { apportionResidents } from './colonization.js';
import { emptyResidents, residentNeeds } from './residents.js';
import type { ResourceBundle, ResourceId } from './resources.js';
import type { SupplyOutlook } from './supplyOutlook.js';

/** [TUNE] Round 93. One seat is one census unit. Times of the ship
 * and the captain are real. Rations are measured in game days. */
export const RESCUE = {
  min: 4, max: 200, vessShare: 0.25,
  ages: { children: 24, actives: 160, seniors: 16 },
  supplyDays: 5, priceDays: 120, cooldownHours: 24, visitMinutes: 10,
} as const;

export function rescueParty(count: number) {
  if (!Number.isInteger(count) || count < RESCUE.min || count > RESCUE.max) throw new RangeError('Party size');
  const residents = emptyResidents();
  const vess = Math.round(count * RESCUE.vessShare);
  residents.human = apportionResidents(RESCUE.ages, count - vess);
  residents.vess = apportionResidents(RESCUE.ages, vess);
  return residents;
}

/** All ships carry air, including those bound for a temperate colony. */
export function rescueStores(count: number) {
  const needs = residentNeeds(rescueParty(count), true, 0);
  const pack = (tons: number) => Math.round(tons * RESCUE.supplyDays * 1e6) / 1e6;
  return { food_2: pack(needs.meals.human), food_3: pack(needs.meals.vess),
    water: pack(needs.water), oxygen: pack(needs.oxygen) };
}

export type RescueWarnings = Pick<SupplyOutlook['short'], 'oxygen' | 'water' | 'food'>;
export function rescueWarnings({ short }: SupplyOutlook): RescueWarnings {
  const result: RescueWarnings = {};
  for (const key of ['oxygen', 'water', 'food'] as const) {
    const lack = short[key];
    if (lack && lack.days <= (short.oxygen?.days ?? Infinity)) result[key] = lack;
  }
  return result;
}

export interface RescueState {
  lost: boolean;
  nextAt: string | null;
  blocked?: 'battle' | 'closed';
}
export interface RescueLine { key: ResourceId; tons: number }
export interface RescueBill { count: number; paid: RescueLine[] }
export interface RescueReading extends RescueBill {
  ticket: string | null;
  warnings: RescueWarnings;
  homeless: boolean;
  crowded: boolean;
}
export interface RescueTable {
  visit: string;
  until: string;
  remainingMs: number;
  stock: ResourceBundle;
  offered: RescueLine[];
  minimum: RescueLine;
  quote: RescueReading | null;
}
export type RescueOrder =
  | { kind: 'call' }
  | { kind: 'offer'; visit: string; lines: RescueLine[] }
  | { kind: 'agree'; visit: string; ticket: string; confirmed: true }
  | { kind: 'leave'; visit: string };

export type RescueReply =
  | { kind: 'table'; table: RescueTable }
  | { kind: 'left' }
  | { kind: 'landed'; nextAt: string };
