/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/BOURSE.md §3 | docs/DAT.md §14.133 */
/**
 * Fuel on the Exchange. One depot pays: the asked good as far as it may, then
 * one type of star-fuel for the rest, under the same limits. The rate is the
 * fair value, since a deal by correspondence has no owner who sets one.
 */
import {
  bourseRules as rules, STAR_FUELS, type BourseFuelQuote, type BoursePaidLine, type FuelSignature, type ResourceId,
  type StarFuel,
} from '@atg/shared';
import type pg from 'pg';
import { observe } from '../observatory/journal.js';
import { proposedRates } from '../services/fuelRates.js';
import { tonnes } from './storage.js';

type Client = pg.PoolClient;
export type DepotCover = (resource: ResourceId) => Promise<rules.BourseWorldStock | { availableTitleMt: number }>;

/** A refusal and the quantity that is missing, when one is. */
export type CoverProblem = string | rules.BourseRefusal | { code: string; missingMt: number };

export interface FuelCover {
  /** Why nothing may be signed, or nothing as it stands. */
  problem: CoverProblem | null;
  /** How the depot pays. With a problem, it only serves to show the terms. */
  split: rules.BourseSplit | null;
  quote?: BourseFuelQuote;
}

/**
 * The cover of one payment. Without a signature the asked good alone counts and
 * the refusal is the usual one, with what fuel would cost beside it.
 */
export async function fuelCover(c: Client, order: {
  held: rules.BourseLock; depot: rules.BourseDepot; cover: DepotCover;
  signed?: FuelSignature;
  /** The good that the payment buys: a fuel never buys itself. */
  buying?: ResourceId;
}): Promise<FuelCover> {
  const { held, depot, signed, buying } = order;
  const stock = await order.cover(held.resource);
  const problem = rules.checkBourseLock(held, depot, stock);
  if (!problem || !('missingMt' in problem)) return { problem, split: null };
  const goodRoom = rules.bourseRoomMt(held.resource, depot, stock);
  const rates = (await proposedRates(c))[held.resource];
  const fuels: { resource: StarFuel; rate: number; roomMt: number }[] = [];
  for (const fuel of STAR_FUELS) {
    if (fuel === held.resource || fuel === buying) continue;
    fuels.push({ resource: fuel, rate: rates[fuel], roomMt: rules.bourseRoomMt(fuel, depot, await order.cover(fuel)) });
  }
  const quote = rules.bourseFuelQuote(held, depot, goodRoom, fuels);
  const shared = (fuel: StarFuel) => rules.splitBourseLock(held, depot, goodRoom, fuel, rates[fuel]);
  if (!signed) {
    const payable = quote.costs.find((cost) => cost.mT <= cost.roomMt);
    return { problem, split: payable ? shared(payable.resource) : null, quote };
  }
  if (signed.resource === buying) return { problem: 'fuel_buys_itself', split: null, quote };
  const cost = quote.costs.find((row) => row.resource === signed.resource);
  if (!cost) return { problem: 'invalid_fuel', split: null, quote };
  if (!(cost.mT <= signed.maxT * rules.BOURSE_MT_PER_T + 1e-6)) {
    return { problem: 'fuel_cost_changed', split: null, quote };
  }
  if (cost.mT > cost.roomMt) {
    return { problem: { code: 'fuel_short', missingMt: cost.mT - cost.roomMt }, split: null, quote };
  }
  return { problem: null, split: shared(signed.resource), quote };
}

/** What leaves the depot, line by line. */
export function paidLines(
  good: { resource: string; principalMt: number; bondMt: number },
  fuel: { resource: string; principalMt: number; bondMt: number },
): BoursePaidLine[] {
  return [good, fuel].filter((line) => line.principalMt + line.bondMt > 0)
    .map(({ resource, principalMt, bondMt }) => ({ resource, principalMt, bondMt }));
}

/** The same observation as every other payment in fuel. */
export function observeFuel(c: Client, payment: {
  world: string; payer: string; channel: 'order' | 'premium' | 'exercise' | 'haulage'; atMs: number;
  resource: ResourceId; dueMt: number; goodMt: number; fuel: StarFuel; fuelMt: number;
}) {
  const { world, payer, channel, atMs, resource, dueMt, goodMt, fuel, fuelMt } = payment;
  return observe(c, 'fuel_payment', null, atMs, {
    world, ship: null, payer, channel, resource, due: tonnes(dueMt), replaced: tonnes(dueMt - goodMt),
    fuel, amount: tonnes(fuelMt), hold: tonnes(fuelMt), tank: 0,
  });
}
