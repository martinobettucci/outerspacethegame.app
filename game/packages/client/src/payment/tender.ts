/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2, 11.7 | docs/DESIGN_SYSTEM_APP.md §14.124 | docs/DAT.md §14.106 */
/**
 * The one preview of a payment in fuel. Every surface asks this hook what a
 * price costs a ship, shows `FuelTender` when the asked good is short, then
 * sends the signature. The server computes the same split again.
 */
import { useCallback, useEffect, useState } from 'react';
import {
  splitPayment, type FuelSignature, type FuelTerms, type PaymentParts, type ResourceBundle,
  type ResourceId, type StarFuel,
} from '@atg/shared';
import { api } from '../api';
import { fuelLabels } from '../i18n/fuelLabels';
import { usePortText } from '../exchange/portText';

export interface Purse {
  /** The hold of a ship, or the stock of a world. */
  cargo: ResourceBundle;
  /** A world pays the game from its stock: it has no tank. */
  tank?: { fuel: StarFuel; units: number };
}

/** The two views of a ship name its tank in the same way: a bare type and its units. */
export const purseOf = (ship: {
  cargo: ResourceBundle; fuel: Record<string, number>; fuelType: string;
}): Purse => ({
  cargo: ship.cargo,
  tank: { fuel: `fuel_${ship.fuelType}` as StarFuel, units: Number(ship.fuel[ship.fuelType] ?? 0) },
});

/** A world keeps consuming its stock while its owner reads the price. The most
 * signed covers that drift, and the server still charges the exact cost. [TUNE] */
const STOCK_DRIFT = 0.02;

export interface Quote { fuel: StarFuel; rate: number; parts: PaymentParts; buying: boolean }

/** What each type costs for this price. */
export function quoteFuels(input: {
  terms: FuelTerms; purse: Purse; resource: ResourceId; dueT: number; buying?: string;
}): Quote[] {
  const { terms, purse, resource, dueT, buying } = input;
  return (['fuel_cold', 'fuel_hot', 'fuel_gas'] as const).map((fuel) => {
    const rate = fuel === resource ? 1 : terms.rates[resource][fuel];
    return {
      fuel, rate, buying: fuel === buying,
      parts: splitPayment({
        resource, dueT, fuel, rate, cargo: purse.cargo,
        tankT: purse.tank?.fuel === fuel ? purse.tank.units : 0,
      }),
    };
  });
}

type Reading = { bodyId: string; terms?: FuelTerms; failed?: unknown };

export interface FuelTenderState {
  resource: ResourceId;
  /** Tonnes of the asked good that the hold lacks. Zero: nothing to show. */
  shortT: number;
  quotes: Quote[] | null;
  failed: boolean;
  /** The stock of a world pays, at the rate of the game. */
  fromStock: boolean;
  /** Fuel of the chosen type left where it was taken. */
  leftT: number;
  picked?: Quote;
  pick: (fuel: StarFuel) => void;
  reload: () => void;
  /** Why the payment cannot be signed yet, empty when it can. */
  reason: string;
  /** What leaves the hold: the asked good, then the fuel carried. */
  goodT: number;
  fromHold: ResourceBundle;
  /** The largest price in the asked good that this ship can pay now. */
  affordableT: number;
  signature?: FuelSignature;
  /** Sends the order, then reads the rates again when it is refused. */
  sign: <T>(send: () => Promise<T>) => Promise<T>;
}

export function useFuelTender({ bodyId, resource, dueT, purse, buying }: {
  bodyId: string; resource: ResourceId; dueT: number; purse?: Purse; buying?: ResourceId;
}): FuelTenderState {
  const { tonnes, resourceName, lang, exchangeText } = usePortText();
  const words = fuelLabels[lang];
  const [reading, setReading] = useState<Reading | null>(null);
  const [attempt, again] = useState(0);
  const [choice, setChoice] = useState<{ resource: ResourceId; fuel: StarFuel } | null>(null);
  const price = Number.isFinite(dueT) && dueT > 0 ? dueT : 0;
  const cargo = purse?.cargo ?? {};
  const tank = purse?.tank;
  const fromStock = !!purse && !tank;
  const inGood = splitPayment({ resource, dueT: price, cargo, fuel: 'fuel_cold', rate: 1, tankT: 0 });
  const shortT = purse ? inGood.replacedT : 0;
  const wanted = shortT > 0;
  useEffect(() => {
    if (!wanted) return;
    let current = true;
    api.fuelRates(bodyId).then(
      (terms) => { if (current) setReading({ bodyId, terms }); },
      (failed: unknown) => { if (current) setReading({ bodyId, failed: failed ?? true }); },
    );
    return () => { current = false; };
  }, [wanted, bodyId, attempt]);
  const reload = useCallback(() => { setReading(null); again((n) => n + 1); }, []);

  const here = reading?.bodyId === bodyId ? reading : null;
  const terms = here?.terms && (fromStock ? { ...here.terms, rates: here.terms.proposed ?? here.terms.rates } : here.terms);
  const quotes = wanted && purse && terms
    ? quoteFuels({ terms, purse, resource, dueT: price, buying }) : null;
  const chosen = choice?.resource === resource ? quotes?.find((q) => q.fuel === choice.fuel && !q.buying) : undefined;
  const parts = chosen?.parts;
  const reason = !wanted ? ''
    : !quotes ? here?.failed ? words.unread : words.reading
      : !chosen ? words.choose
        : parts!.shortT > 0 ? (fromStock ? words.stockLacks : words.lacks)(tonnes(Number(parts!.shortT.toPrecision(4))), resourceName(chosen.fuel)) : '';
  const held = Number(cargo[resource] ?? 0);
  const fuelHeld = chosen
    ? (chosen.fuel === resource ? 0 : Number(cargo[chosen.fuel] ?? 0)) + (tank?.fuel === chosen.fuel ? tank.units : 0)
    : 0;
  const stockT = chosen ? Number(cargo[chosen.fuel] ?? 0) : 0;
  const mostT = !parts ? 0 : fromStock ? Math.max(parts.fuelT, Math.min(stockT, parts.fuelT * (1 + STOCK_DRIFT))) : parts.fuelT;
  return {
    resource, shortT, quotes, fromStock,
    leftT: !chosen ? 0 : fromStock ? stockT - parts!.fromHoldT : (tank?.units ?? 0) - parts!.fromTankT,
    failed: !!here?.failed,
    picked: chosen,
    pick: (fuel) => setChoice({ resource, fuel }),
    reload, reason: purse ? reason : exchangeText.chooseShip,
    goodT: wanted ? inGood.goodT : price,
    fromHold: chosen && parts!.fromHoldT > 0 ? { [chosen.fuel]: parts!.fromHoldT } : {},
    affordableT: held + (chosen ? fuelHeld / chosen.rate : 0),
    signature: chosen && !parts!.shortT ? { resource: chosen.fuel, maxT: mostT } : undefined,
    sign: async (send) => {
      try { return await send(); } catch (error) { if (wanted) reload(); throw error; }
    },
  };
}

/** What a decision names before the signature: the good, then the most of the fuel. */
export const paidWith = (good: { resource: ResourceId; tons: number }, fuel?: FuelSignature) => [
  ...(good.tons > 0 || !fuel ? [good] : []), ...(fuel ? [{ resource: fuel.resource, tons: fuel.maxT }] : []),
];
