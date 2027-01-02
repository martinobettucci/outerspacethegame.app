/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
import {
  bestExchangeRoute,
  exchangeForOutput,
  quoteExchangeLeg,
  validExchangeQuantity,
  EXCHANGE_MIN_T,
  type ExchangeLeg,
  type ExchangePath,
} from '../exchange.js';
import type { ResourceId } from '../resources.js';

export type FlightMarket = { paths: readonly ExchangePath[]; dailyMultiplier: number };
export type SpotTicket = {
  action: 'fixed' | 'route';
  marketId: string;
  slotIndex: number;
  give: ResourceId;
  get: ResourceId;
  giveT: number;
  getT: number;
};

/** The exchange settles either a fixed lot or the best AMM path at a given
 * input. A cheap partial delivery does not satisfy a signed purchase. */
export function programmeSale(
  book: FlightMarket,
  give: ResourceId,
  get: ResourceId,
  amount: number,
): SpotTicket | null {
  if (!validExchangeQuantity(amount) || give === get) return null;
  const { paths, dailyMultiplier } = book;
  let best: SpotTicket | null = null;
  function compare(first: ExchangeLeg, last: ExchangeLeg, action: 'fixed' | 'route') {
    if (last.get !== get || first.give !== give || !Number.isFinite(last.gotT)) return;
    if (
      best &&
      (last.gotT < best.getT ||
        (last.gotT === best.getT &&
          (first.marketId > best.marketId ||
            (first.marketId === best.marketId && first.pair.index >= best.slotIndex))))
    )
      return;
    best = {
      action,
      marketId: first.marketId,
      slotIndex: first.pair.index,
      give,
      get,
      giveT: first.gaveT,
      getT: last.gotT,
    };
  }
  for (const path of paths) {
    if (path.pair.mode !== 'fixed') continue;
    const leg = quoteExchangeLeg(path, give, amount, dailyMultiplier);
    if (leg) compare(leg, leg, 'fixed');
  }
  const route = bestExchangeRoute(paths, give, get, amount, dailyMultiplier);
  if (route.length) compare(route[0]!, route.at(-1)!, 'route');
  return best;
}

/** Invert each available direct or two-pool path before comparing offers.
 * Binary search across the entire book is unsafe. A daily limit can remove
 * the cheapest route at a larger order size, making net output fall. */
export function programmePurchase(
  book: FlightMarket,
  give: ResourceId,
  get: ResourceId,
  target: number,
): SpotTicket | null {
  if (!validExchangeQuantity(target) || give === get) return null;
  const { paths, dailyMultiplier } = book;
  const candidates = new Set<number>();
  for (const exit of paths) {
    const last = exchangeForOutput(exit, get, target, dailyMultiplier);
    if (!last || last.get !== get) continue;
    if (last.give === give) candidates.add(last.gaveT);
    else if (exit.pair.mode === 'amm') {
      for (const entry of paths) {
        if (
          entry.pair.mode !== 'amm' ||
          (entry.marketId === exit.marketId && entry.pair.index === exit.pair.index)
        )
          continue;
        const first = exchangeForOutput(entry, last.give, last.gaveT, dailyMultiplier);
        if (first?.give === give) candidates.add(first.gaveT);
      }
    }
  }
  // Confirm the exact forward quote, with a limited rounding allowance in
  // the input direction. Under no circumstances round the output up.
  let best: SpotTicket | null = null;
  for (const initial of candidates) {
    const cost = Math.max(EXCHANGE_MIN_T, initial);
    if (best && best.giveT <= cost) continue;
    for (const factor of [1, 1 + Number.EPSILON * 2, 1 + Number.EPSILON * 8, 1 + 1e-12, 1 + 1e-9]) {
      const offer = programmeSale(book, give, get, cost * factor);
      if (!offer || offer.getT < target) continue;
      if (!best || offer.giveT < best.giveT) best = offer;
      break;
    }
  }
  return best;
}
