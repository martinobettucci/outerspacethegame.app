/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.162 | docs/MANUAL_PLAN.md §10.139 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2, 11.7 | docs/DESIGN_SYSTEM_APP.md §14.124 | docs/DAT.md §14.106 */
/**
 * The one preview of a payment in fuel. Every surface asks this hook what a
 * price costs a ship, shows `FuelTender` when the asked good is short, then
 * sends the signature. The server computes the same split again.
 */
import { useCallback, useEffect, useState } from 'react';
import {
  coversCrossing, paymentLimits, validFuelLimits,
  type FuelDelivery, type FuelGuard, type FuelLimits,
  splitPayment, type BourseFuelQuote, type FuelRates, type FuelSignature, type FuelTerms, type PaymentParts,
  type ResourceBundle, type ResourceId, type StarFuel,
} from '@atg/shared';
import { api } from '../api';
import { fuelLimitLabels } from '../i18n/fuelLimitLabels';
import { fuelLabels } from '../i18n/fuelLabels';
import { usePortText } from '../exchange/portText';

export interface Purse {
  shipId?: string;
  /** The hold of a ship, or the stock of a world. */
  cargo: ResourceBundle;
  /** A world pays the game from its stock: it has no tank. */
  tank?: { fuel: StarFuel; units: number };
}

/** The two views of a ship name its tank in the same way: a bare type and its units. */
export const purseOf = (ship: {
  id?: string; cargo: ResourceBundle; fuel: Record<string, number>; fuelType: string;
}): Purse => ({
  cargo: ship.cargo, shipId: ship.id,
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
        tankT: purse.tank?.fuel === fuel ? purse.tank.units : 0, reserveT: terms.guard ? undefined : terms.reserveT,
      }),
    };
  });
}

function completeGuard(guard?: FuelGuard): guard is FuelGuard {
  const valid = (u: number) => Number.isFinite(u) && u >= 0;
  return !!guard && validFuelLimits(guard.limits) && valid(guard.reserveU) &&
    (guard.otherU === undefined || valid(guard.otherU)) &&
    (guard.previousU === undefined || valid(guard.previousU)) &&
    Array.isArray(guard.byLoadU) && guard.byLoadU.length > 0 && guard.byLoadU.every(valid) &&
    (guard.dryLoads === undefined || (Array.isArray(guard.dryLoads) &&
      guard.dryLoads.every(i => Number.isInteger(i) && i >= 0 && i < guard.byLoadU.length)));
}

/** A single read for every line of a port bill. A failure cannot turn a
 * protected price into a signature without the limits. */
export function useFuelGuard(shipId?: string, gateId?: string) {
  const [reading, set] = useState<{ id: string; gateId?: string; guard?: FuelGuard }>();
  const [attempt, again] = useState(0);
  const reload = useCallback(() => { set(undefined); again(n => n + 1); }, []);
  useEffect(() => {
    if (!shipId) { set(undefined); return; }
    let current = true;
    api.fuelGuard(shipId, gateId).then(guard => {
      if (current) set({ id: shipId, gateId, guard: completeGuard(guard) ? guard : undefined });
    }, () => { if (current) set({ id: shipId, gateId }); });
    return () => { current = false; };
  }, [shipId, gateId, attempt]);
  const here = reading?.id === shipId && reading?.gateId === gateId ? reading : undefined;
  return { guard: here?.guard, failed: !!here && !here.guard, loading: !!shipId && !here, reload };
}

export function reviewFuel(guard: FuelGuard, cargo: ResourceBundle, tankU: number,
  resource: ResourceId, chosen: Pick<Quote, 'fuel' | 'rate' | 'parts'>, service: boolean,
  delivery?: FuelDelivery, keepCurrent = false) {
  const { fuel, rate, parts } = chosen;
  const { limits, crossed, dry } = paymentLimits(guard, { cargo, resource, fuel, parts },
    { rate, tankU, service, delivery, keepCurrent });
  const key = JSON.stringify([resource, fuel, rate, parts, tankU, guard.otherU, delivery, limits, service, dry]);
  return { limits, service, crossed, dry, needsConsent: !coversCrossing(crossed), key };
}

type Approval = { key?: string; change: (key?: string) => void };

type Reading = { at: string; terms?: FuelTerms; failed?: unknown };

export interface FuelTenderState {
  /** The service counter reads small masses in kilograms. */
  mass?: (tons: number) => string;
  resource: ResourceId;
  /** Tonnes of the asked good that the hold lacks. Zero: nothing to show. */
  shortT: number;
  quotes: Quote[] | null;
  failed: boolean;
  /** The stock of a world pays, at the rate of the game. */
  fromStock: boolean;
  /** A depot of the Exchange pays: what it may still give of the chosen fuel. */
  depot?: { title: boolean; mayT: number };
  /** Fuel that the tank keeps under a payment settled later. */
  keptT?: number;
  bill?: ReturnType<typeof reviewFuel>;
  delayed?: boolean;
  accepted?: boolean;
  accept?: (yes: boolean) => void;
  guardIssue?: string;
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

export function useFuelTender({ bodyId, resource, dueT, purse, buying, keptBy, rates, selection, mass,
  service = false, delivery, guard: suppliedGuard, approval }: {
  service?: boolean; delivery?: FuelDelivery;
  guard?: ReturnType<typeof useFuelGuard>; approval?: Approval;
  mass?: FuelTenderState['mass'];
  bodyId: string; resource: ResourceId; dueT: number; purse?: Purse; buying?: ResourceId;
  /** The ship whose signature the port settles later, without its captain. */
  keptBy?: string;
  /** The rates that a sale keeps, instead of those of the port today. */
  rates?: Record<StarFuel, number>;
  /** A multi-line review keeps the choice so later lines spend the remainder. */
  selection?: { fuel?: StarFuel; pick: (fuel: StarFuel) => void };
}): FuelTenderState {
  const { tonnes, resourceName, lang, exchangeText } = usePortText();
  const words = fuelLabels[lang];
  const [reading, setReading] = useState<Reading | null>(null);
  const [attempt, again] = useState(0);
  const [choice, setChoice] = useState<{ resource: ResourceId; fuel: StarFuel; shipId?: string } | null>(null);
  const price = Number.isFinite(dueT) && dueT > 0 ? dueT : 0;
  const cargo = purse?.cargo ?? {};
  const tank = purse?.tank;
  const fromStock = !!purse && !tank;
  const inGood = splitPayment({ resource, dueT: price, cargo, fuel: 'fuel_cold', rate: 1, tankT: 0 });
  const shortT = purse ? inGood.replacedT : 0;
  const wanted = shortT > 0;
  const localGuard = useFuelGuard(wanted && !keptBy && !suppliedGuard ? purse?.shipId : undefined, delivery?.gateId);
  const policy = suppliedGuard ?? localGuard;
  const limitsText = fuelLimitLabels[lang];
  const [agreed, agree] = useState<string>();
  const at = keptBy ? `${bodyId}/${keptBy}` : bodyId;
  useEffect(() => {
    if (!wanted || rates) return;
    let current = true;
    (keptBy ? api.fuelRates(bodyId, keptBy) : api.fuelRates(bodyId)).then(
      (terms) => { if (current) setReading({ at, terms }); },
      (failed: unknown) => { if (current) setReading({ at, failed: failed ?? true }); },
    );
    return () => { current = false; };
  }, [wanted, at, bodyId, keptBy, attempt, !!rates]);
  const reload = useCallback(() => {
    setReading(null); again((n) => n + 1); agree(undefined); policy.reload();
  }, [policy.reload]);

  const here = reading?.at === at ? reading : null;
  const read = here?.terms && (fromStock ? { ...here.terms, rates: here.terms.proposed ?? here.terms.rates } : here.terms);
  const terms: FuelTerms | undefined = rates ? { bodyId, rates: { [resource]: rates } as FuelRates } : read;
  const guard = keptBy ? terms?.guard : policy.guard;
  const guardFailed = policy.failed || !!(keptBy && terms && !completeGuard(guard));
  const guardIssue = !wanted ? undefined : guardFailed ? limitsText.failed : policy.loading ? limitsText.reading : undefined;
  const quotes = wanted && purse && terms && !guardIssue
    ? quoteFuels({ terms, purse, resource, dueT: price, buying }) : null;
  const fuelChoice = selection ? selection.fuel : choice?.resource === resource && choice.shipId === purse?.shipId ? choice.fuel : undefined;
  const chosen = quotes?.find((q) => q.fuel === fuelChoice && !q.buying);
  const parts = chosen?.parts;
  const bill = chosen && guard && tank ? reviewFuel(guard, cargo, tank.units, resource, chosen, service, delivery, !!keptBy) : undefined;
  const identity = bill && (approval ? bill.key : JSON.stringify([bodyId, purse?.shipId, bill.key]));
  useEffect(() => { if (agreed !== undefined && agreed !== identity) agree(undefined); }, [identity, agreed]);
  const accepted = !!bill?.needsConsent && !keptBy && (approval ? approval.key : agreed) === identity;
  const accept = (yes: boolean) => (approval?.change ?? agree)(yes ? identity : undefined);
  const reason = !wanted ? '' : guardIssue ? guardIssue
    : !quotes ? here?.failed ? words.unread : words.reading
      : !chosen ? words.choose
        : parts!.shortT > 0 ? (fromStock ? words.stockLacks : words.lacks)(
          mass ? mass(parts!.shortT) : tonnes(Number(parts!.shortT.toPrecision(4))), resourceName(chosen.fuel))
          : bill?.needsConsent && !accepted ? (keptBy ? limitsText.delayed : limitsText.confirm) : '';
  const held = Number(cargo[resource] ?? 0);
  const fuelHeld = chosen
    ? (chosen.fuel === resource ? 0 : Number(cargo[chosen.fuel] ?? 0))
      + (tank?.fuel === chosen.fuel ? Math.max(0, tank.units - (terms?.reserveT ?? 0)) : 0)
    : 0;
  const stockT = chosen ? Number(cargo[chosen.fuel] ?? 0) : 0;
  const mostT = !parts ? 0 : fromStock ? Math.max(parts.fuelT, Math.min(stockT, parts.fuelT * (1 + STOCK_DRIFT))) : parts.fuelT;
  return {
    resource, shortT, quotes, fromStock, mass, keptT: bill?.limits.reserveU ?? terms?.reserveT,
    bill, delayed: !!keptBy, accepted, accept, guardIssue,
    leftT: !chosen ? 0 : fromStock ? stockT - parts!.fromHoldT : (tank?.units ?? 0) + (guard?.otherU ?? 0) - parts!.fromTankT,
    failed: !!here?.failed || guardFailed,
    picked: chosen,
    pick: (fuel) => {
      agree(undefined);
      if (selection) selection.pick(fuel);
      else setChoice({ resource, fuel, shipId: purse?.shipId });
    },
    reload, reason: purse ? reason : exchangeText.chooseShip,
    goodT: wanted ? inGood.goodT : price,
    fromHold: chosen && parts!.fromHoldT > 0 ? { [chosen.fuel]: parts!.fromHoldT } : {},
    affordableT: held + (chosen ? fuelHeld / chosen.rate : 0),
    signature: chosen && !reason ? {
      resource: chosen.fuel, maxT: mostT, ...(accepted && { cross: bill!.crossed }),
    } : undefined,
    sign: async (send) => {
      try { return await send(); } catch (error) { if (wanted) reload(); throw error; }
    },
  };
}

/**
 * The same plate for a payment that the server sizes, such as a deal of the
 * Exchange: its preview gives what each type would take from the depot, bond
 * included, and what the depot may still give of it.
 */
export function useQuotedFuel({ quote, missingMt, resource, title }: {
  quote?: BourseFuelQuote;
  /** What the refusal says the depot lacks, bond included: the fuel covers that. */
  missingMt?: number | null;
  resource: ResourceId; title: boolean;
}): FuelTenderState {
  const { tonnes, resourceName, lang } = usePortText();
  const words = fuelLabels[lang];
  const [choice, pick] = useState<StarFuel | null>(null);
  const shortT = quote ? (missingMt ?? quote.missingMt) / 1000 : 0;
  const quotes: Quote[] | null = quote ? quote.costs.map(({ resource: fuel, rate, mT, roomMt }) => ({
    fuel, rate, buying: false,
    parts: {
      goodT: 0, replacedT: shortT, fuelT: mT / 1000, fromHoldT: Math.min(mT, roomMt) / 1000, fromTankT: 0,
      shortT: Math.max(0, mT - roomMt) / 1000,
    },
  })) : null;
  const cost = quote?.costs.find((row) => row.resource === choice);
  const picked = quotes?.find((row) => row.fuel === choice);
  const missingT = picked?.parts.shortT ?? 0;
  // The stock of a world drifts while its owner reads; a title does not.
  const mostMt = !cost ? 0 : title ? cost.mT
    : Math.max(cost.mT, Math.min(cost.roomMt, Math.floor(cost.mT * (1 + STOCK_DRIFT))));
  return {
    resource, shortT, quotes, failed: false, fromStock: true,
    depot: { title, mayT: (cost?.roomMt ?? 0) / 1000 },
    leftT: 0,
    picked,
    pick,
    reload: () => {},
    reason: !quote ? '' : !picked ? words.choose
      : missingT > 0 ? words.depotLacks(tonnes(Number(missingT.toPrecision(4))), resourceName(picked.fuel)) : '',
    goodT: 0,
    fromHold: {},
    affordableT: 0,
    signature: picked && !missingT ? { resource: picked.fuel, maxT: mostMt / 1000 } : undefined,
    sign: (send) => send(),
  };
}

/** What a decision names before the signature: the good, then the most of the fuel. */
export const paidWith = (good: { resource: ResourceId; tons: number }, fuel?: FuelSignature) => [
  ...(good.tons > 0 || !fuel ? [good] : []), ...(fuel ? [{ resource: fuel.resource, tons: fuel.maxT }] : []),
];
