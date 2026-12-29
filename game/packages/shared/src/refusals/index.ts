/** @spec docs/BACKLOG.md#O1-113 | docs/DAT.md §14.195 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/**
 * Every refusal of the server, by name, in both languages.
 *
 * The server throws a `Notice` and sends its `RefusalDetail`: the stable key and the raw
 * arguments. The client finds the same entry and writes the sentence in the active language.
 * An argument must be visible in the sentence: anything else would leak through the network.
 */
import { validateChecks, type GateCheck } from '../programmes/conditionBook.js';
import type { Language } from '../vocabulary/terms.js';
import type { Description } from './facts.js';
import { checks } from './checks.js';
import { combat } from './combat.js';
import { deposits } from './deposits.js';
import { details } from './details.js';
import { diplomacy } from './diplomacy.js';
import { fittings } from './fittings.js';
import { flights, isMeasured, type Measured } from './flights.js';
import { freight } from './freight.js';
import { gear } from './gear.js';
import { guards } from './guards.js';
import { manifest } from './manifest.js';
import { navigation } from './navigation.js';
import { registration } from './registration.js';
import { remoteExchange } from './remoteExchange.js';
import { services } from './services.js';
import { settlements } from './settlements.js';
import { ships } from './ships.js';
import { storage } from './storage.js';
import { trade } from './trade.js';
import { validation } from './validation.js';
import { worlds } from './worlds.js';

export { beyondWorld, decimal, equipmentLevel, label as factLabel, ofResource, type Description } from './facts.js';
export type { Measured } from './flights.js';

export interface RefusalDetail {
  key: string;
  args?: readonly RefusalFact[];
}
/** A fact of the sentence. A reason inside a reason is itself a detail. */
export type RefusalFact = string | number | null | RefusalDetail | GateCheck | Measured;

/** A sentence that remembers its name and its arguments. */
export interface Notice extends Description {
  readonly key: string;
  readonly args: readonly unknown[];
}
type Entry = Description | ((...args: never[]) => Description);
type Named<G> = {
  readonly [K in keyof G]: G[K] extends (...args: infer A) => Description ? (...args: A) => Notice : Notice;
};

const groups = {
  notices: {
    ...settlements, ...remoteExchange, ...deposits, ...details, ...combat, ...diplomacy,
    ...gear, ...storage, ...trade, ...navigation, ...ships, ...freight,
  },
  guards, manifest, validation, checks, fittings, flights, registration, services, worlds,
};

function name<G extends Record<string, Entry>>(group: string, entries: G): Named<G> {
  return Object.fromEntries(Object.entries(entries).map(([id, entry]) => {
    const key = group + '.' + id;
    return [id, typeof entry === 'function'
      ? (...args: unknown[]): Notice => ({ ...(entry as (...a: unknown[]) => Description)(...args), key, args })
      : { ...entry, key, args: [] }];
  })) as Named<G>;
}

/** Stable names used at the decision site. English stays the default public wording. */
export const refusals = {
  notices: name('notices', groups.notices),
  guards: name('guards', groups.guards),
  manifest: name('manifest', groups.manifest),
  validation: name('validation', groups.validation),
  checks: name('checks', groups.checks),
  fittings: name('fittings', groups.fittings),
  flights: name('flights', groups.flights),
  registration: name('registration', groups.registration),
  services: name('services', groups.services),
  worlds: name('worlds', groups.worlds),
};

export type Refusals = typeof refusals;

const isNotice = (value: unknown): value is Notice =>
  !!value && typeof value === 'object' && 'key' in value && 'en' in value;

/** The part of a refusal that travels: no sentence, only the key and the arguments. */
export function refusalDetail(notice: Notice): RefusalDetail {
  if (!notice.args.length) return { key: notice.key };
  return {
    key: notice.key,
    args: notice.args.map((arg) => (isNotice(arg) ? refusalDetail(arg) : ((arg ?? null) as RefusalFact))),
  };
}

const MAX_DEPTH = 3;
/** Entries with an argument that is not a plain name or quantity: the shape of each argument. */
type Shape = 'plain' | 'side' | 'reason' | 'check' | 'reading';
const shapes: Readonly<Record<string, readonly Shape[]>> = {
  'checks.amountPositive': ['side'],
  'checks.reduceAmount': ['side'],
  'notices.fittingReason': ['reason'],
  'flights.fleetMember': ['plain', 'reason'],
  'flights.unmetCheck': ['check', 'reading'],
};

/** The value of an argument, or null when the sentence could not show it. */
function fact(arg: unknown, shape: Shape, depth: number): unknown {
  switch (shape) {
    case 'plain': return typeof arg === 'string' || (typeof arg === 'number' && Number.isFinite(arg)) ? arg : null;
    case 'side': return arg === 'requested' || arg === 'offered' ? arg : null;
    case 'reason': return rebuild(arg, depth + 1);
    case 'check': return validateChecks([arg]).ok ? arg : null;
    case 'reading': return isMeasured(arg) ? arg : null;
  }
}

function rebuild(detail: unknown, depth: number): Description | null {
  if (!detail || typeof detail !== 'object' || depth > MAX_DEPTH) return null;
  const { key, args = [] } = detail as { key?: unknown; args?: unknown };
  if (typeof key !== 'string' || !Array.isArray(args)) return null;
  const [group, id] = key.split('.') as [string, string | undefined];
  if (id === undefined || !Object.hasOwn(groups, group)) return null;
  const entries: Record<string, Entry> = groups[group as keyof typeof groups];
  if (!Object.hasOwn(entries, id)) return null;
  const entry = entries[id]!;
  if (typeof entry !== 'function') return args.length ? null : entry;
  if (args.length !== entry.length) return null;
  const known = Object.hasOwn(shapes, key) ? shapes[key]! : [];
  const facts = args.map((arg, i) => fact(arg, known[i] ?? 'plain', depth));
  return facts.includes(null) ? null : (entry as (...a: unknown[]) => Description)(...facts);
}

/** The server reads back a refusal that it stored or passed as a detail. */
export function readRefusal(detail: RefusalDetail | null | undefined): Notice | null {
  const text = refusalText(detail, 'en');
  if (!detail || text === null) return null;
  return { en: text, fr: refusalText(detail, 'fr')!, key: detail.key, args: detail.args ?? [] };
}

/**
 * Write a received refusal. Null when this version does not know it, for instance when the
 * page was loaded before the server was updated. The caller then shows its general reason.
 */
export function refusalText(detail: unknown, lang: Language): string | null {
  try {
    return rebuild(detail, 0)?.[lang] ?? null;
  } catch {
    // An argument of an unexpected shape. The sentence would be wrong, so there is none.
    return null;
  }
}
