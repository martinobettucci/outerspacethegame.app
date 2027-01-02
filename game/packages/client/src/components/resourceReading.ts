/** @spec docs/BACKLOG.md#O5-44 | docs/DAT.md §14.191 | docs/DESIGN_SYSTEM_APP.md §14.193 */
/** @spec docs/BACKLOG.md#O4-25 | docs/DAT.md §14.151 | docs/DESIGN_SYSTEM_APP.md §14.152 */
/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.111 | docs/DESIGN_SYSTEM_APP.md §14.129 */
/**
 * The printed figures of one resource. Every line uses the same unit and the same
 * decimals, and the lines are rounded together: what is printed adds up to the
 * printed total, by hand, on the screen.
 */
import { ALL_RESOURCE_IDS, type DailyTake, type FlowSource, type GarrisonFire, type ResourceId, type ResourceLedgerEntry } from '@atg/shared';
import { formatMetric, type L } from '../i18n/displayUnits';

/** `other` is a part that the server did not explain. It has never been seen. */
export type LineSource = FlowSource | { kind: 'other' };
/** `grains` counts whole steps of the last printed decimal. */
export interface PrintedLine { source: LineSource; grains: number; tPerDay: number }
interface Scale { unit: 'kg' | 'T'; digits: number; /** Tonnes in one step. */ grain: number }
export interface ResourceReading {
  scale: Scale;
  made: PrintedLine[]; used: PrintedLine[];
  madeGrains: number; usedGrains: number; balance: number;
  daily: DailyTake[];
  /** Tonnes that recycling gives back once a day. */
  returned?: number;
  /** What the guns of the garrison took in the last game day. */
  fired?: GarrisonFire;
  /** Something makes it, uses it, or would if it were not stopped. */
  moves: boolean;
}

export function scaleFor(largest: number): Scale {
  if (largest >= 100) return { unit: 'T', digits: 1, grain: 0.1 };
  if (largest >= 1) return { unit: 'T', digits: 2, grain: 0.01 };
  return largest >= 0.01 ? { unit: 'kg', digits: 0, grain: 0.001 } : { unit: 'kg', digits: 1, grain: 0.0001 };
}

/** Largest remainders: whole steps whose sum is the rounded sum. */
export function apportion(amounts: readonly number[], grain: number): number[] {
  const exact = amounts.map((amount) => amount / grain + 1e-9);
  const steps = exact.map(Math.floor);
  let left = Math.round(exact.reduce((sum, n) => sum + n, 0)) - steps.reduce((sum, n) => sum + n, 0);
  const order = exact.map((n, i) => ({ i, rest: n - steps[i]! })).sort((a, b) => b.rest - a.rest || a.i - b.i);
  for (const { i } of order) { if (left <= 0) break; steps[i]!++; left--; }
  return steps;
}

type Flow = { amount: number; ratePerDay: number };
export function readResource(entry: ResourceLedgerEntry | undefined, flow: Flow | undefined): ResourceReading {
  const sum = (lines: readonly { tPerDay: number }[]) => lines.reduce((total, line) => total + line.tPerDay, 0);
  const made: { source: LineSource; tPerDay: number }[] = [...(entry?.made ?? [])];
  const used: { source: LineSource; tPerDay: number }[] = [...(entry?.used ?? [])];
  // The balance served is rounded to 0.01 T. Anything past that is named.
  const rest = (flow?.ratePerDay ?? 0) - (sum(made) - sum(used));
  if (Math.abs(rest) > 0.0051) (rest > 0 ? made : used).push({ source: { kind: 'other' }, tPerDay: Math.abs(rest) });
  const scale = scaleFor(Math.max(sum(made), sum(used)));
  const print = (lines: typeof made): PrintedLine[] => {
    const steps = apportion(lines.map((line) => line.tPerDay), scale.grain);
    return lines.map((line, i) => ({ ...line, grains: steps[i]! })).sort((a, b) => b.tPerDay - a.tPerDay);
  };
  const madeLines = print(made), usedLines = print(used);
  const total = (lines: PrintedLine[]) => lines.reduce((n, line) => n + line.grains, 0);
  const madeGrains = total(madeLines), usedGrains = total(usedLines), daily = entry?.daily ?? [];
  return { scale, made: madeLines, used: usedLines, madeGrains, usedGrains, balance: madeGrains - usedGrains, daily,
    moves: made.length + used.length + daily.length > 0 || !!entry?.fired || !!entry?.returned, fired: entry?.fired,
    returned: entry?.returned };
}

export function printGrains(lang: L, grains: number, { unit, digits }: Scale): string {
  return formatMetric(lang, grains / 10 ** digits, unit, grains === 0 ? 0 : digits);
}
export const printBalance = (lang: L, reading: ResourceReading): string =>
  (reading.balance > 0 ? '+' : '') + printGrains(lang, reading.balance, reading.scale);
/** A real flow under the last decimal never reads as nothing. */
export const printLine = (lang: L, line: PrintedLine, scale: Scale): string =>
  line.grains === 0 && line.tPerDay > 1e-9 ? `< ${printGrains(lang, 1, scale)}` : printGrains(lang, line.grains, scale);

/** Resources that move first, the most negative balance ahead; then those that
 * are only in store, then the empty ones. What an open work still has to take
 * counts as moving, even while the work is stopped (O5.28). */
export function orderResources(ledger: Partial<Record<ResourceId, ResourceLedgerEntry>> | undefined,
  stock: Record<string, Flow | undefined>, awaited: ReadonlySet<ResourceId> = new Set()) {
  const all = ALL_RESOURCE_IDS.map((resource) => ({ resource, amount: stock[resource]?.amount ?? 0,
    reading: readResource(ledger?.[resource], stock[resource]) }));
  const net = ({ reading }: (typeof all)[number]) => reading.balance * reading.scale.grain;
  return {
    moving: all.filter((row) => row.reading.moves || awaited.has(row.resource)).sort((a, b) => net(a) - net(b)),
    still: all.filter((row) => !row.reading.moves && !awaited.has(row.resource)).sort((a, b) => Number(b.amount > 0) - Number(a.amount > 0)),
  };
}
