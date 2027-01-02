/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 */
import {
  ALL_RESOURCE_IDS, EXCHANGE_MAX_T, PEOPLE_NEEDS, RESCUE,
  type FuelRates, type RescueBill, type RescueLine, type ResourceBundle, type ResourceId,
} from '@atg/shared';

// Rates have two significant digits down to 0.001. Keep payment in
// whole grams and the common value in ten-thousandths of a fuel gram.
// A million tonnes of each good in one offer can exceed safe integers.
const grams = (tons: number) => BigInt(Math.round(tons * 1e6));
const tons = (g: bigint) => Number(g) / 1e6;
const price = (rates: FuelRates, key: ResourceId) => BigInt(Math.round(rates[key].fuel_cold * 1e4));
const divideUp = (n: bigint, d: bigint) => (n + d - 1n) / d;

function seat(rates: FuelRates) {
  const { water, oxygen, food } = PEOPLE_NEEDS.human;
  return BigInt(RESCUE.priceDays) * (grams(water) * price(rates, 'water') +
    grams(oxygen) * price(rates, 'oxygen') + grams(food) * price(rates, 'food_2'));
}

/** Used for the balance comparison only. No proposal leaves the server. */
export const rescueFare = (rates: FuelRates) => Number(seat(rates)) / 1e10;

/** One example for the owner, in the good with the most buying power. */
export function minimumRescue(rates: FuelRates, stock: ResourceBundle): RescueLine {
  let key: ResourceId = 'ore', best = 0;
  for (const id of ALL_RESOURCE_IDS) {
    const value = (stock[id] ?? 0) * rates[id].fuel_cold;
    if (value > best) { best = value; key = id; }
  }
  return { key, tons: tons(divideUp(seat(rates) * BigInt(RESCUE.min), price(rates, key))) };
}

export function validRescueMass(value: number) {
  return value > 0 && value <= EXCHANGE_MAX_T && tons(grams(value)) === value;
}

function available(limit: number, stock = 0) {
  const left = Math.min(limit, stock);
  const rounded = grams(left);
  return tons(tons(rounded) > left ? rounded - 1n : rounded);
}

/** Only goods that the captain can actually put on the table. */
export function rescueStock(stock: ResourceBundle): ResourceBundle {
  const goods: ResourceBundle = {};
  for (const key of ALL_RESOURCE_IDS) {
    const mass = available(EXCHANGE_MAX_T, stock[key]);
    if (mass > 0) goods[key] = mass;
  }
  return goods;
}

/** Never count an incoming ration towards its own fare. The stock
 * may have moved by fractions of a gram since the table opened. */
export function availableOffer(lines: RescueLine[], stock: ResourceBundle): RescueLine[] {
  return lines.flatMap(({ key, tons: offered }) => {
    const mass = available(offered, stock[key]);
    return mass > 0 ? [{ key, tons: mass }] : [];
  });
}

export function rescueBill(rates: FuelRates, lines: RescueLine[]): RescueBill {
  const each = seat(rates);
  const offered = lines.reduce((n, line) => n + grams(line.tons) * price(rates, line.key), 0n);
  const count = Math.min(RESCUE.max, Number(offered / each));
  if (count < RESCUE.min) return { count: 0, paid: [] };
  let left = each * BigInt(count);
  const paid: RescueLine[] = [];
  for (const line of lines) {
    if (left <= 0n) break;
    const rate = price(rates, line.key);
    const used = grams(line.tons) * rate <= left ? grams(line.tons) : divideUp(left, rate);
    paid.push({ key: line.key, tons: tons(used) });
    left -= used * rate;
  }
  return { count, paid };
}
