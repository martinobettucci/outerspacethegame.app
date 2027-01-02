/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** Cumulative quantities. A rebase posts only the difference between two
 * readings. The last return is by subtraction, never by a second quote. */
import {
  begunGram, builtMs, toTonnes, usedGrams, type PacedWork,
  daysBegun, portLineDue, REPAIR_STEEL_T_PER_HP as LIGHT, REPAIR_STEEL_H_T_PER_HP as HEAVY,
  type PortLine, type ResourceBundle, type ResourceId,
} from '@atg/shared';

export const items = (bundle: ResourceBundle) => Object.entries(bundle) as [ResourceId, number][];

export function combine(...bundles: ResourceBundle[]) {
  const net: ResourceBundle = {};
  for (const bundle of bundles) for (const [key, tons] of items(bundle)) {
    const next = (net[key] ?? 0) + tons;
    if (next === 0) delete net[key];
    else net[key] = next;
  }
  return net;
}

export function fraction(bundle: ResourceBundle, share: number): ResourceBundle {
  return share === 0 ? {} : Object.fromEntries(items(bundle).map(([key, tons]) => [key, tons * share]));
}

export function less(total: ResourceBundle, spent: ResourceBundle): ResourceBundle {
  return Object.fromEntries(items(total).flatMap(([key, tons]) => {
    const left = tons - (spent[key] ?? 0);
    return left > 0 ? [[key, left]] : [];
  }));
}

/** Products such as 0.3 / 0.1 fall a machine step short of the
 * requested number. Avoid a third material or a claim for that step. */
function capped(value: number, requested: number) {
  return requested - value <= 4 * Number.EPSILON * requested ? requested : value;
}

export function allocation(points: number, stock: ResourceBundle, floor: ResourceBundle): ResourceBundle {
  const light = Math.min(points * LIGHT, Math.max(0, (stock.steel_l ?? 0) - (floor.steel_l ?? 0)));
  const remaining = points - capped(light / LIGHT, points);
  const heavy = Math.min(remaining * HEAVY, Math.max(0, (stock.steel_h ?? 0) - (floor.steel_h ?? 0)));
  return { ...(light > 0 && { steel_l: light }), ...(heavy > 0 && { steel_h: heavy }) };
}

export interface Advance {
  line: PortLine;
  paid: ResourceBundle;
  materials: ResourceBundle;
  started: number;
  /** Instant and total gross points on the last change of rate. */
  at: number;
  served: number;
  rate: number;
}

export function balanceAt(a: Advance, now: number, day: number) {
  const { line, paid, materials, started, served, at, rate } = a;
  const { quantity, price } = line;
  let end: number, next: number, delivered: number, share: number;
  let used: ResourceBundle = {};
  if (line.service === 'repair') {
    const light = capped((materials.steel_l ?? 0) / LIGHT, quantity);
    const capacity = capped(light + (materials.steel_h ?? 0) / HEAVY, quantity);
    end = next = rate > 0 ? at + Math.max(0, capacity - served) * day / rate : Infinity;
    delivered = now >= end ? capacity : Math.min(capacity, served + Math.max(0, now - at) * rate / day);
    used = delivered >= capacity ? materials : allocation(delivered, materials, {});
    const inLight = Math.min(delivered, light);
    const value = inLight * price.unitT + (delivered - inLight) * (price.heavyT ?? price.unitT);
    const ceiling = portLineDue(line);
    share = ceiling ? capped(value / ceiling, 1) : 0;
  } else {
    delivered = daysBegun(now - started, day, quantity);
    share = delivered / quantity;
    end = started + day * quantity;
    next = started + day * delivered;
  }
  const earned = fraction(paid, share);
  return { delivered, earned, used, unearned: less(paid, earned), unused: less(materials, used),
    done: now >= end, end, next };
}

/** The receipt earns the steel actually fitted by the shared works clock.
 * The steel is already out of the store. Only the unused price is held. */
export function workBalance(a: Advance, w: PacedWork & { asOfMs: number }, now: number) {
  const { quantity, price } = a.line;
  const doneMs = builtMs({ ...w, asOf: new Date(w.asOfMs).toISOString() }, Math.round(now));
  const delivered = quantity * doneMs / w.totalMs;
  const end = w.state === 'running' ? w.asOfMs + (w.limitMs ?? w.totalMs) - w.doneMs : Infinity;
  const used = toTonnes(usedGrams(w, doneMs));
  const inLight = Math.min(delivered, ((used.steel_l ?? 0) + begunGram({ ...w, doneMs }, 'steel_l')) / LIGHT);
  const ceiling = portLineDue(a.line);
  const value = inLight * price.unitT + (delivered - inLight) * (price.heavyT ?? price.unitT);
  const earned = fraction(a.paid, ceiling ? capped(value / ceiling, 1) : 0);
  return { delivered, earned, used, unearned: less(a.paid, earned), unused: {},
    done: doneMs >= w.totalMs, end, next: end };
}
