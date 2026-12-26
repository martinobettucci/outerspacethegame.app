/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import {
  ChevronDown,
  Coins,
  Droplets,
  Fuel,
  KeyRound,
  Minus,
  Package,
  Plus,
  Radar,
  Shield,
  Tag,
  Wheat,
  Wind,
  X,
  type LucideIcon,
} from 'lucide-react';
import './conditions.css';
import { routeValue } from '../i18n/issuedNames';

/* -------------------------------------------------------------------------- */
/* Model                                                                      */
/* -------------------------------------------------------------------------- */

export type GateCheck =
  | { kind: 'fuel' | 'food' | 'water' | 'oxygen' | 'hull'; minimumPercent: number }
  | { kind: 'toll'; ceiling: number }
  | { kind: 'price'; resource: string; side: 'sell' | 'buy'; limit: number }
  | { kind: 'stock'; port: 'home' | 'away'; resource: string; floor: number }
  | { kind: 'quiet'; radius: number }
  | { kind: 'rights'; permission: 'land' | 'store' | 'trade' };

export type GateKind = GateCheck['kind'];
export type GateLanguage = 'fr' | 'en';
export type GateMeasure = { status: 'ok' | 'blocked' | 'unknown'; text: string };
export type GateResource = { id: string; name: string };

export interface ConditionRackProps {
  value: readonly GateCheck[];
  update: (value: GateCheck[]) => void;
  language: GateLanguage;
  resources: readonly GateResource[];
  disabled?: boolean;
  measure?: (check: GateCheck) => GateMeasure;
}

type Side = 'sell' | 'buy';
type Port = 'home' | 'away';
type Permission = 'land' | 'store' | 'trade';

const SIDES: readonly Side[] = ['sell', 'buy'];
const PORTS: readonly Port[] = ['home', 'away'];
const PERMISSIONS: readonly Permission[] = ['land', 'store', 'trade'];

export const MAX_CHECKS = 8;

/** Numeric contract of a field. `step` and `leap` are whole numbers. */
export interface AmountLimit {
  min: number;
  max: number;
  decimals: number;
  step: number;
  leap: number;
}

export const PERCENT_LIMIT: AmountLimit = { min: 0, max: 100, decimals: 0, step: 5, leap: 25 };
export const QUANTITY_LIMIT: AmountLimit = {
  min: 0,
  max: 1_000_000,
  decimals: 3,
  step: 10,
  leap: 1_000,
};
/** A price must be positive: the smallest one expressible with three decimals is 0.001. */
export const PRICE_LIMIT: AmountLimit = {
  min: 0.001,
  max: 1_000_000,
  decimals: 3,
  step: 1,
  leap: 100,
};
export const RADIUS_LIMIT: AmountLimit = { min: 0.1, max: 500, decimals: 3, step: 1, leap: 10 };

export type AmountProblem = 'empty' | 'format' | 'low' | 'high' | 'decimals';
export type EntryResult = { ok: true; value: number } | { ok: false; problem: AmountProblem };

/** Identity of a check: its kind and discriminants, never its threshold. */
export function checkKey(check: GateCheck): string {
  switch (check.kind) {
    case 'price':
      return `price:${check.side}:${check.resource}`;
    case 'stock':
      return `stock:${check.port}:${check.resource}`;
    case 'rights':
      return `rights:${check.permission}`;
    default:
      return check.kind;
  }
}

export function limitOf(kind: GateKind): AmountLimit | null {
  switch (kind) {
    case 'rights':
      return null;
    case 'price':
      return PRICE_LIMIT;
    case 'toll':
    case 'stock':
      return QUANTITY_LIMIT;
    case 'quiet':
      return RADIUS_LIMIT;
    default:
      return PERCENT_LIMIT;
  }
}

export function amountOf(check: GateCheck): number | null {
  switch (check.kind) {
    case 'rights':
      return null;
    case 'price':
      return check.limit;
    case 'toll':
      return check.ceiling;
    case 'stock':
      return check.floor;
    case 'quiet':
      return check.radius;
    default:
      return check.minimumPercent;
  }
}

export function withAmount(check: GateCheck, amount: number): GateCheck {
  switch (check.kind) {
    case 'rights':
      return check;
    case 'price':
      return { ...check, limit: amount };
    case 'toll':
      return { ...check, ceiling: amount };
    case 'stock':
      return { ...check, floor: amount };
    case 'quiet':
      return { ...check, radius: amount };
    default:
      return { ...check, minimumPercent: amount };
  }
}

export function amountProblem(amount: number, limit: AmountLimit): AmountProblem | null {
  if (!Number.isFinite(amount)) return 'format';
  if (amount < limit.min) return 'low';
  if (amount > limit.max) return 'high';
  if (Number(amount.toFixed(limit.decimals)) !== amount) return 'decimals';
  return null;
}

export function checkProblem(check: GateCheck): AmountProblem | null {
  const limit = limitOf(check.kind);
  const amount = amountOf(check);
  return limit === null || amount === null ? null : amountProblem(amount, limit);
}

/**
 * Reads what a person typed. Spaces may group digits in both languages.
 * A comma is a decimal mark in French; in English it only groups thousands, so
 * that "1,000" is never silently taken for one.
 */
export function parseEntry(text: string, limit: AmountLimit, language: GateLanguage): EntryResult {
  const compact = text.replace(/\s/gu, '');
  if (compact === '') return { ok: false, problem: 'empty' };
  if (/^[-\u2212][\d.,]*\d/u.test(compact)) return { ok: false, problem: 'low' };

  let plain = compact;
  if (language === 'fr') {
    plain = compact.replace(',', '.');
  } else if (/^\d{1,3}(?:,\d{3})+(?:\.\d*)?$/u.test(compact)) {
    plain = compact.replaceAll(',', '');
  }
  if (!/^(?:\d+\.?\d*|\.\d+)$/u.test(plain)) return { ok: false, problem: 'format' };

  const fraction = (plain.split('.')[1] ?? '').replace(/0+$/u, '');
  if (fraction.length > limit.decimals) return { ok: false, problem: 'decimals' };

  const value = Number(plain);
  const problem = amountProblem(value, limit);
  return problem === null ? { ok: true, value } : { ok: false, problem };
}

/** Text of a committed amount inside its field: no grouping, local decimal mark. */
export function formatEntry(amount: number, language: GateLanguage): string {
  if (!Number.isFinite(amount)) return '';
  return routeValue(amount, language);
}

/** Moves to the next multiple of the step, then clamps to the limit. */
export function stepAmount(amount: number, direction: 1 | -1, limit: AmountLimit, leap = false): number {
  if (!Number.isFinite(amount)) return limit.min;
  const size = leap ? limit.leap : limit.step;
  const notch = direction === 1 ? Math.floor(amount / size) + 1 : Math.ceil(amount / size) - 1;
  return Math.min(limit.max, Math.max(limit.min, notch * size));
}

/**
 * Text being typed. `holds` is the amount the order keeps while this text is on
 * screen: the typed amount when valid, the previous one otherwise.
 */
export interface EntryDraft {
  text: string;
  holds: number;
  problem: AmountProblem | null;
}

export function draftEntry(
  text: string,
  current: number,
  limit: AmountLimit,
  language: GateLanguage,
): EntryDraft {
  const result = parseEntry(text, limit, language);
  return result.ok
    ? { text, holds: result.value, problem: null }
    : { text, holds: current, problem: result.problem };
}

/** Returns the extended stack, or null when full, duplicated or out of range. */
export function addCheck(value: readonly GateCheck[], check: GateCheck): GateCheck[] | null {
  if (value.length >= MAX_CHECKS || checkProblem(check) !== null) return null;
  const key = checkKey(check);
  return value.some((other) => checkKey(other) === key) ? null : [...value, check];
}

/**
 * Returns the edited stack, or null when the edit would introduce a fault.
 * A fault already present in the received value does not block unrelated edits.
 */
export function replaceCheck(
  value: readonly GateCheck[],
  index: number,
  check: GateCheck,
): GateCheck[] | null {
  const previous = value[index];
  if (previous === undefined) return null;
  const key = checkKey(check);
  if (
    key !== checkKey(previous) &&
    value.some((other, position) => position !== index && checkKey(other) === key)
  ) {
    return null;
  }
  const amountChanged = !Object.is(amountOf(check), amountOf(previous));
  if (amountChanged && checkProblem(check) !== null) return null;
  return value.map((other, position) => (position === index ? check : other));
}

export function removeCheck(value: readonly GateCheck[], index: number): GateCheck[] {
  return value.filter((_, position) => position !== index);
}

function candidates(kind: GateKind, resources: readonly GateResource[]): GateCheck[] {
  switch (kind) {
    case 'price':
      return resources.flatMap(({ id }) =>
        SIDES.map((side): GateCheck => ({ kind: 'price', resource: id, side, limit: 1 })),
      );
    case 'stock':
      return resources.flatMap(({ id }) =>
        PORTS.map((port): GateCheck => ({ kind: 'stock', port, resource: id, floor: 10 })),
      );
    case 'rights':
      return PERMISSIONS.map((permission): GateCheck => ({ kind: 'rights', permission }));
    case 'toll':
      return [{ kind: 'toll', ceiling: 100 }];
    case 'quiet':
      return [{ kind: 'quiet', radius: 5 }];
    case 'hull':
      return [{ kind: 'hull', minimumPercent: 60 }];
    default:
      return [{ kind, minimumPercent: 25 }];
  }
}

/** First unused variant of a kind, with its starting threshold. */
export function nextCheck(
  kind: GateKind,
  value: readonly GateCheck[],
  resources: readonly GateResource[],
): GateCheck | null {
  const used = new Set(value.map(checkKey));
  return candidates(kind, resources).find((check) => !used.has(checkKey(check))) ?? null;
}

/** Stable identity of a row, kept when its discriminants are edited. */
export interface RackSlot {
  id: number;
  key: string;
  kind: GateKind;
}

/**
 * Matches rows by key first. A row whose key vanished passes its identity to a
 * new check of the same kind at the same position, so an edited row keeps its
 * focus and its unfinished entry.
 */
export function reconcileSlots(previous: readonly RackSlot[], value: readonly GateCheck[]): RackSlot[] {
  const free = new Map(previous.map((slot) => [slot.id, slot]));
  const matched = value.map((check) => {
    const key = checkKey(check);
    for (const slot of free.values()) {
      if (slot.key === key) {
        free.delete(slot.id);
        return slot;
      }
    }
    return null;
  });

  let nextId = Math.max(0, ...previous.map((slot) => slot.id)) + 1;
  return value.map((check, index) => {
    const slot = matched[index];
    if (slot) return slot;
    const key = checkKey(check);
    const former = previous[index];
    if (former !== undefined && former.kind === check.kind && free.delete(former.id)) {
      return { ...former, key };
    }
    return { id: nextId++, key, kind: check.kind };
  });
}

function slotsMatch(slots: readonly RackSlot[], value: readonly GateCheck[]): boolean {
  return (
    slots.length === value.length && value.every((check, index) => slots[index]?.key === checkKey(check))
  );
}

/* -------------------------------------------------------------------------- */
/* Copy                                                                       */
/* -------------------------------------------------------------------------- */

interface RackCopy {
  title: string;
  rule: string;
  empty: string;
  draft: string;
  add: string;
  full: string;
  shipGroup: string;
  routeGroup: string;
  noResources: string;
  taken: string;
  unlisted: string;
  unlistedNote: string;
  duplicateNote: string;
  atLeast: string;
  atMost: string;
  within: string;
  resource: string;
  side: string;
  port: string;
  permission: string;
  decrease: string;
  increase: string;
  percent: string;
  parsecs: string;
  arrows: string;
  count: (count: number) => string;
  added: (name: string) => string;
  removed: (name: string) => string;
  remove: (description: string) => string;
  range: (min: string, max: string) => string;
  held: (amount: string) => string;
  kinds: Record<GateKind, string>;
  keys: Record<GateKind, string>;
  sides: Record<Side, string>;
  ports: Record<Port, string>;
  permissions: Record<Permission, string>;
  sidePrices: Record<Side, string>;
  portStocks: Record<Port, string>;
  statuses: Record<GateMeasure['status'], string>;
}

const COPY: Record<GateLanguage, RackCopy> = {
  en: {
    title: 'Flight conditions',
    rule: 'Every condition must be met.',
    empty: 'No conditions yet. Pick one below.',
    draft: 'Local draft, not signed.',
    add: 'Add a condition',
    full: 'Rack full, eight conditions',
    shipGroup: 'Ship',
    routeGroup: 'Route and port',
    noResources: 'Price and stock need at least one listed resource.',
    taken: 'already set',
    unlisted: 'not listed',
    unlistedNote: 'This resource is no longer listed. Choose another one.',
    duplicateNote: 'Same condition as an earlier one. Change or remove it.',
    atLeast: 'at least',
    atMost: 'at most',
    within: 'within',
    resource: 'Resource',
    side: 'Trade side',
    port: 'Port',
    permission: 'Permission',
    decrease: 'Decrease',
    increase: 'Increase',
    percent: 'percent',
    parsecs: 'parsecs',
    arrows: 'Up and down arrows adjust the value.',
    count: (count) => `${count} of ${MAX_CHECKS} conditions`,
    added: (name) => `Added: ${name}.`,
    removed: (name) => `Removed: ${name}.`,
    remove: (description) => `Remove: ${description}`,
    range: (min, max) => `From ${min} to ${max}.`,
    held: (amount) => `Still set to ${amount}.`,
    kinds: {
      fuel: 'Fuel',
      food: 'Food',
      water: 'Water',
      oxygen: 'Oxygen',
      hull: 'Hull',
      toll: 'Toll',
      price: 'Price',
      stock: 'Stock',
      quiet: 'No hostiles',
      rights: 'Port rights',
    },
    keys: {
      fuel: 'Fuel',
      food: 'Food',
      water: 'Water',
      oxygen: 'Oxygen',
      hull: 'Hull',
      toll: 'Toll',
      price: 'Price',
      stock: 'Stock',
      quiet: 'Hostiles',
      rights: 'Rights',
    },
    sides: { sell: 'Sell', buy: 'Buy' },
    ports: { home: 'Home', away: 'Away' },
    permissions: { land: 'Land', store: 'Store', trade: 'Trade' },
    sidePrices: { sell: 'selling price', buy: 'buying price' },
    portStocks: { home: 'stock at the home port', away: 'stock at the away port' },
    statuses: { ok: 'Met', blocked: 'Not met', unknown: 'Unknown' },
  },
  fr: {
    title: 'Conditions de vol',
    rule: 'Toutes doivent être remplies.',
    empty: 'Aucune condition. Choisissez-en une ci-dessous.',
    draft: 'Brouillon local, non signé.',
    add: 'Ajouter une condition',
    full: 'Baie pleine, huit conditions',
    shipGroup: 'Vaisseau',
    routeGroup: 'Route et port',
    noResources: 'Prix et stock exigent au moins une ressource répertoriée.',
    taken: 'déjà posée',
    unlisted: 'non répertoriée',
    unlistedNote: 'Cette ressource n’est plus répertoriée. Choisissez-en une autre.',
    duplicateNote: 'Condition identique à une précédente. Modifiez-la ou retirez-la.',
    atLeast: 'au moins',
    atMost: 'au plus',
    within: 'à moins de',
    resource: 'Ressource',
    side: 'Sens de l’échange',
    port: 'Port',
    permission: 'Autorisation',
    decrease: 'Diminuer',
    increase: 'Augmenter',
    percent: 'pour cent',
    parsecs: 'parsecs',
    arrows: 'Les flèches haut et bas règlent la valeur.',
    count: (count) => `${count} conditions sur ${MAX_CHECKS}`,
    added: (name) => `Ajoutée\u00a0: ${name}.`,
    removed: (name) => `Retirée\u00a0: ${name}.`,
    remove: (description) => `Retirer\u00a0: ${description}`,
    range: (min, max) => `De ${min} à ${max}.`,
    held: (amount) => `Valeur conservée\u00a0: ${amount}.`,
    kinds: {
      fuel: 'Carburant',
      food: 'Vivres',
      water: 'Eau',
      oxygen: 'Oxygène',
      hull: 'Coque',
      toll: 'Péage',
      price: 'Prix',
      stock: 'Stock',
      quiet: 'Aucun hostile',
      rights: 'Droits au port',
    },
    keys: {
      fuel: 'Carburant',
      food: 'Vivres',
      water: 'Eau',
      oxygen: 'Oxygène',
      hull: 'Coque',
      toll: 'Péage',
      price: 'Prix',
      stock: 'Stock',
      quiet: 'Hostiles',
      rights: 'Droits',
    },
    sides: { sell: 'Vente', buy: 'Achat' },
    ports: { home: 'Attache', away: 'Distant' },
    permissions: { land: 'Atterrir', store: 'Stocker', trade: 'Échanger' },
    sidePrices: { sell: 'prix de vente', buy: 'prix d’achat' },
    portStocks: { home: 'stock au port d’attache', away: 'stock au port distant' },
    statuses: { ok: 'Remplie', blocked: 'Non remplie', unknown: 'Inconnue' },
  },
};

const NUMBER_FORMATS: Record<GateLanguage, Intl.NumberFormat> = {
  en: new Intl.NumberFormat('en-GB', { maximumFractionDigits: 3 }),
  fr: new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 }),
};

function formatAmount(amount: number, language: GateLanguage): string {
  return NUMBER_FORMATS[language].format(amount);
}

function resourceName(id: string, resources: readonly GateResource[]): string {
  return resources.find((resource) => resource.id === id)?.name ?? id;
}

function comparisonOf(check: GateCheck, copy: RackCopy): string {
  switch (check.kind) {
    case 'toll':
      return copy.atMost;
    case 'price':
      return check.side === 'buy' ? copy.atMost : copy.atLeast;
    case 'quiet':
      return copy.within;
    default:
      return copy.atLeast;
  }
}

/** Full wording of a check, used for accessible names. */
export function describeCheck(
  check: GateCheck,
  language: GateLanguage,
  resources: readonly GateResource[],
): string {
  const copy = COPY[language];
  const comparison = comparisonOf(check, copy);
  switch (check.kind) {
    case 'rights':
      return `${copy.kinds.rights}, ${copy.permissions[check.permission]}`;
    case 'toll':
      return `${copy.kinds.toll}, ${comparison} ${formatAmount(check.ceiling, language)}`;
    case 'price':
      return `${resourceName(check.resource, resources)}, ${copy.sidePrices[check.side]} ${comparison} ${formatAmount(check.limit, language)}`;
    case 'stock':
      return `${resourceName(check.resource, resources)}, ${copy.portStocks[check.port]} ${comparison} ${formatAmount(check.floor, language)}`;
    case 'quiet':
      return `${copy.kinds.quiet} ${comparison} ${formatAmount(check.radius, language)} ${copy.parsecs}`;
    default: {
      const space = language === 'fr' ? '\u00a0' : '';
      return `${copy.kinds[check.kind]}, ${comparison} ${formatAmount(check.minimumPercent, language)}${space}%`;
    }
  }
}

/** Correction advice; `held` is the valid amount kept meanwhile, if any. */
export function problemMessage(
  problem: AmountProblem,
  limit: AmountLimit,
  language: GateLanguage,
  held: number | null,
): string {
  const french = language === 'fr';
  let advice: string;
  switch (problem) {
    case 'empty':
      advice = french ? 'Saisissez un nombre.' : 'Enter a number.';
      break;
    case 'format':
      advice = french
        ? 'Chiffres seulement, virgule pour les décimales.'
        : 'Digits only, with a point for decimals.';
      break;
    case 'low':
      advice = french
        ? `Minimum\u00a0: ${formatAmount(limit.min, language)}.`
        : `Minimum: ${formatAmount(limit.min, language)}.`;
      break;
    case 'high':
      advice = french
        ? `Maximum\u00a0: ${formatAmount(limit.max, language)}.`
        : `Maximum: ${formatAmount(limit.max, language)}.`;
      break;
    case 'decimals':
      if (limit.decimals === 0) {
        advice = french ? 'Nombre entier seulement.' : 'Whole numbers only.';
      } else {
        advice = french ? `${limit.decimals} décimales au plus.` : `${limit.decimals} decimals at most.`;
      }
      break;
  }
  return held === null ? advice : `${advice} ${COPY[language].held(formatAmount(held, language))}`;
}

/** Spoken unit of an amount. Prices, stocks and tolls have none. */
function unitName(kind: GateKind, copy: RackCopy): string | null {
  if (kind === 'quiet') return copy.parsecs;
  return kind === 'price' || kind === 'stock' || kind === 'toll' || kind === 'rights' ? null : copy.percent;
}

type AmountNotice = { amount: number } | { problem: AmountProblem; limit: AmountLimit; held: number | null };
/** The last change, kept as data so that the active language words it. */
type RackNotice =
  | { change: 'added' | 'removed'; check: GateCheck }
  | { amount: number; kind: GateKind }
  | Extract<AmountNotice, { problem: AmountProblem }>;

function describeRack(notice: RackNotice, language: GateLanguage, resources: readonly GateResource[]): string {
  const copy = COPY[language];
  if ('change' in notice) return copy[notice.change](describeCheck(notice.check, language, resources));
  if ('problem' in notice) return problemMessage(notice.problem, notice.limit, language, notice.held);
  return [formatAmount(notice.amount, language), unitName(notice.kind, copy)].filter(Boolean).join(' ');
}

/* -------------------------------------------------------------------------- */
/* Controls                                                                   */
/* -------------------------------------------------------------------------- */

const ICONS: Record<GateKind, LucideIcon> = {
  fuel: Fuel,
  food: Wheat,
  water: Droplets,
  oxygen: Wind,
  hull: Shield,
  toll: Coins,
  price: Tag,
  stock: Package,
  quiet: Radar,
  rights: KeyRound,
};

const SHIP_KINDS: readonly GateKind[] = ['fuel', 'food', 'water', 'oxygen', 'hull'];
const ROUTE_KINDS: readonly GateKind[] = ['quiet', 'toll', 'price', 'stock', 'rights'];

interface AmountFieldProps {
  amount: number;
  limit: AmountLimit;
  language: GateLanguage;
  disabled: boolean;
  name: string;
  comparison: string;
  unit: { short: string; long: string } | null;
  onCommit: (amount: number) => void;
  announce: (notice: AmountNotice | null) => void;
}

function AmountField({
  amount,
  limit,
  language,
  disabled,
  name,
  comparison,
  unit,
  onCommit,
  announce,
}: AmountFieldProps) {
  const copy = COPY[language];
  const id = useId();
  const [draft, setDraft] = useState<EntryDraft | null>(null);

  // The parent moved to another amount: its value wins over the typed text.
  const live = draft !== null && Object.is(draft.holds, amount) ? draft : null;
  if (draft !== null && live === null) setDraft(null);

  const committedProblem = amountProblem(amount, limit);
  const problem = live === null ? committedProblem : live.problem;
  const held = live !== null && committedProblem === null ? amount : null;
  const label = [name, comparison, unit?.long].filter(Boolean).join(', ');

  const type = (text: string) => {
    const next = draftEntry(text, amount, limit, language);
    setDraft(next);
    if (next.problem !== null) {
      announce({ problem: next.problem, limit, held: committedProblem === null ? amount : null });
      return;
    }
    announce(null);
    if (!Object.is(next.holds, amount)) onCommit(next.holds);
  };

  const step = (direction: 1 | -1, leap = false) => {
    const next = stepAmount(amount, direction, limit, leap);
    setDraft(null);
    announce({ amount: next });
    if (!Object.is(next, amount)) onCommit(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case 'Enter':
        // Enter in a text field would submit the surrounding form.
        event.preventDefault();
        if (live?.problem === null) setDraft(null);
        break;
      case 'Escape':
        if (live !== null) {
          event.preventDefault();
          event.stopPropagation();
          setDraft(null);
          announce(null);
        }
        break;
      case 'ArrowUp':
      case 'ArrowDown':
      case 'PageUp':
      case 'PageDown':
        event.preventDefault();
        step(event.key.endsWith('Up') ? 1 : -1, event.key.startsWith('Page'));
        break;
      default:
        break;
    }
  };

  return (
    <div className="rack-amount">
      <label className="rack-comparison" htmlFor={id}>
        {comparison}
      </label>
      <div className="rack-stepper" data-invalid={problem === null ? undefined : ''}>
        <button
          type="button"
          className="rack-step"
          tabIndex={-1}
          aria-label={`${copy.decrease}, ${name}`}
          disabled={disabled || amount <= limit.min}
          onClick={() => step(-1)}
        >
          <Minus size={14} aria-hidden="true" />
        </button>
        <input
          id={id}
          className="rack-entry"
          type="text"
          inputMode={limit.decimals === 0 ? 'numeric' : 'decimal'}
          autoComplete="off"
          spellCheck={false}
          aria-label={label}
          aria-invalid={problem === null ? undefined : true}
          aria-describedby={problem === null ? `${id}-hint` : `${id}-problem ${id}-hint`}
          disabled={disabled}
          value={live?.text ?? formatEntry(amount, language)}
          onChange={(event) => type(event.currentTarget.value)}
          onKeyDownCapture={(event) => {
            if (event.key === 'Escape') onKeyDown(event);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => {
            if (live?.problem === null) setDraft(null);
          }}
        />
        <button
          type="button"
          className="rack-step"
          tabIndex={-1}
          aria-label={`${copy.increase}, ${name}`}
          disabled={disabled || amount >= limit.max}
          onClick={() => step(1)}
        >
          <Plus size={14} aria-hidden="true" />
        </button>
      </div>
      {unit === null ? null : (
        <span className="rack-unit" aria-hidden="true">
          {unit.short}
        </span>
      )}
      <span id={`${id}-hint`} className="rack-sr">
        {`${copy.range(formatAmount(limit.min, language), formatAmount(limit.max, language))} ${copy.arrows}`}
      </span>
      {problem === null ? null : (
        <p id={`${id}-problem`} className="rack-problem">
          {problemMessage(problem, limit, language, held)}
        </p>
      )}
    </div>
  );
}

interface RockerProps<T extends string> {
  label: string;
  options: readonly T[];
  names: Record<T, string>;
  selected: T;
  takenLabel: string;
  disabled: boolean;
  isTaken: (option: T) => boolean;
  onPick: (option: T) => void;
}

function Rocker<T extends string>({
  label,
  options,
  names,
  selected,
  takenLabel,
  disabled,
  isTaken,
  onPick,
}: RockerProps<T>) {
  return (
    <div className="rack-rocker" role="group" aria-label={label}>
      {options.map((option) => {
        const active = option === selected;
        const taken = !active && isTaken(option);
        return (
          <button
            key={option}
            type="button"
            className="rack-rocker-key"
            aria-pressed={active}
            disabled={disabled || taken}
            onClick={() => {
              if (!active) onPick(option);
            }}
          >
            {names[option]}
            {taken ? <span className="rack-sr">{`, ${takenLabel}`}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

interface ResourceSelectProps {
  selected: string;
  resources: readonly GateResource[];
  copy: RackCopy;
  disabled: boolean;
  isTaken: (id: string) => boolean;
  onPick: (id: string) => void;
}

function ResourceSelect({ selected, resources, copy, disabled, isTaken, onPick }: ResourceSelectProps) {
  const listed = resources.some((resource) => resource.id === selected);
  return (
    <span className="rack-select">
      <select
        aria-label={copy.resource}
        aria-invalid={listed ? undefined : true}
        disabled={disabled}
        value={selected}
        onChange={(event) => onPick(event.currentTarget.value)}
      >
        {listed ? null : <option value={selected}>{`${selected} (${copy.unlisted})`}</option>}
        {resources.map(({ id, name }) => {
          const taken = id !== selected && isTaken(id);
          return (
            <option key={id} value={id} disabled={taken}>
              {taken ? `${name} (${copy.taken})` : name}
            </option>
          );
        })}
      </select>
      <ChevronDown size={14} aria-hidden="true" />
    </span>
  );
}

interface RackModuleProps {
  check: GateCheck;
  index: number;
  stack: readonly GateCheck[];
  resources: readonly GateResource[];
  language: GateLanguage;
  disabled: boolean;
  measure: ((check: GateCheck) => GateMeasure) | undefined;
  onReplace: (index: number, check: GateCheck) => void;
  onRemove: (index: number) => void;
  announce: (notice: RackNotice | null) => void;
}

function RackModule({
  check,
  index,
  stack,
  resources,
  language,
  disabled,
  measure,
  onReplace,
  onRemove,
  announce,
}: RackModuleProps) {
  const copy = COPY[language];
  const Icon = ICONS[check.kind];
  const name = copy.kinds[check.kind];
  const description = describeCheck(check, language, resources);

  const key = checkKey(check);
  const duplicate = stack.findIndex((other) => checkKey(other) === key) < index;
  const unlisted =
    (check.kind === 'price' || check.kind === 'stock') &&
    !resources.some((resource) => resource.id === check.resource);
  const faulty = duplicate || checkProblem(check) !== null;
  const reading = faulty || measure === undefined ? null : measure(check);
  const note = duplicate ? copy.duplicateNote : unlisted ? copy.unlistedNote : null;

  const limit = limitOf(check.kind);
  const amount = amountOf(check);
  const isTaken = (candidate: GateCheck) => replaceCheck(stack, index, candidate) === null;
  const pick = (candidate: GateCheck) => onReplace(index, candidate);

  let selectors: ReactNode = null;
  let unit: AmountFieldProps['unit'] = null;
  switch (check.kind) {
    case 'price': {
      const held = check;
      selectors = (
        <>
          <ResourceSelect
            selected={held.resource}
            resources={resources}
            copy={copy}
            disabled={disabled}
            isTaken={(resource) => isTaken({ ...held, resource })}
            onPick={(resource) => pick({ ...held, resource })}
          />
          <Rocker
            label={copy.side}
            options={SIDES}
            names={copy.sides}
            selected={held.side}
            takenLabel={copy.taken}
            disabled={disabled}
            isTaken={(side) => isTaken({ ...held, side })}
            onPick={(side) => pick({ ...held, side })}
          />
        </>
      );
      break;
    }
    case 'stock': {
      const held = check;
      selectors = (
        <>
          <ResourceSelect
            selected={held.resource}
            resources={resources}
            copy={copy}
            disabled={disabled}
            isTaken={(resource) => isTaken({ ...held, resource })}
            onPick={(resource) => pick({ ...held, resource })}
          />
          <Rocker
            label={copy.port}
            options={PORTS}
            names={copy.ports}
            selected={held.port}
            takenLabel={copy.taken}
            disabled={disabled}
            isTaken={(port) => isTaken({ ...held, port })}
            onPick={(port) => pick({ ...held, port })}
          />
        </>
      );
      break;
    }
    case 'rights': {
      const held = check;
      selectors = (
        <Rocker
          label={copy.permission}
          options={PERMISSIONS}
          names={copy.permissions}
          selected={held.permission}
          takenLabel={copy.taken}
          disabled={disabled}
          isTaken={(permission) => isTaken({ ...held, permission })}
          onPick={(permission) => pick({ ...held, permission })}
        />
      );
      break;
    }
    case 'quiet':
      unit = { short: 'pc', long: unitName(check.kind, copy)! };
      break;
    case 'toll':
      break;
    default:
      unit = { short: '%', long: unitName(check.kind, copy)! };
      break;
  }

  return (
    <li className="rack-slot">
      <div
        className="rack-module"
        role="group"
        aria-label={description}
        data-status={faulty ? 'fault' : (reading?.status ?? 'idle')}
        data-wide={check.kind === 'price' || check.kind === 'stock' ? '' : undefined}
      >
        <span className="rack-lamp" aria-hidden="true" />
        <span className="rack-name">
          <Icon size={15} aria-hidden="true" />
          {name}
        </span>
        <div className="rack-controls" data-controls="">
          {selectors}
          {limit === null || amount === null ? null : (
            <AmountField
              amount={amount}
              limit={limit}
              language={language}
              disabled={disabled}
              name={name}
              comparison={comparisonOf(check, copy)}
              unit={unit}
              onCommit={(next) => pick(withAmount(check, next))}
              announce={(notice) =>
                announce(notice && 'amount' in notice ? { ...notice, kind: check.kind } : notice)
              }
            />
          )}
        </div>
        {note === null ? null : <p className="rack-problem rack-note">{note}</p>}
        {reading === null ? null : (
          <p className="rack-readout">
            <span className="rack-status">{copy.statuses[reading.status]}</span>{' '}
            <span className="rack-reading">{reading.text}</span>
          </p>
        )}
        <button
          type="button"
          className="rack-remove"
          data-remove=""
          aria-label={copy.remove(description)}
          disabled={disabled}
          onClick={() => onRemove(index)}
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}

interface KeyBankProps {
  title: string;
  kinds: readonly GateKind[];
  value: readonly GateCheck[];
  resources: readonly GateResource[];
  copy: RackCopy;
  onAdd: (kind: GateKind) => void;
}

function KeyBank({ title, kinds, value, resources, copy, onAdd }: KeyBankProps) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id}>
      <p id={id} className="rack-bank-title">
        {title}
      </p>
      <div className="rack-bank">
        {kinds.map((kind) => {
          const Icon = ICONS[kind];
          const available = nextCheck(kind, value, resources) !== null;
          const exhausted = !available && value.some((check) => check.kind === kind);
          return (
            <button
              key={kind}
              type="button"
              className="rack-key"
              disabled={!available}
              onClick={() => onAdd(kind)}
            >
              <Icon size={14} aria-hidden="true" />
              {copy.keys[kind]}
              {exhausted ? <span className="rack-sr">{`, ${copy.taken}`}</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Rack                                                                       */
/* -------------------------------------------------------------------------- */

type FocusRequest = { type: 'added'; key: string } | { type: 'removed'; index: number };

/**
 * Controlled editor of the conditions attached to an automatic flight order.
 * It only reports a new array through `update`: it neither signs nor submits.
 */
export function ConditionRack({
  value,
  update,
  language,
  resources,
  disabled = false,
  measure,
}: ConditionRackProps) {
  const copy = COPY[language];
  const id = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const focusRequest = useRef<FocusRequest | null>(null);
  const [announcement, setAnnouncement] = useState<RackNotice | null>(null);
  const [trayChoice, setTrayChoice] = useState<boolean | null>(null);

  const [storedSlots, setStoredSlots] = useState(() => reconcileSlots([], value));
  let slots = storedSlots;
  if (!slotsMatch(storedSlots, value)) {
    slots = reconcileSlots(storedSlots, value);
    setStoredSlots(slots);
  }

  const full = value.length >= MAX_CHECKS;
  const trayOpen = !disabled && !full && (trayChoice ?? value.length === 0);

  useEffect(() => {
    const request = focusRequest.current;
    if (request === null) return;
    focusRequest.current = null;
    const rows = listRef.current?.children;

    if (request.type === 'added') {
      const row = rows?.[value.findIndex((check) => checkKey(check) === request.key)];
      const control = row?.querySelector<HTMLElement>(
        '[data-controls] :is(select, input, button[aria-pressed="true"])',
      );
      control?.focus();
      if (control instanceof HTMLInputElement) control.select();
      return;
    }
    const neighbour = rows?.[Math.min(request.index, value.length - 1)];
    const target = neighbour?.querySelector<HTMLElement>('[data-remove]') ?? toggleRef.current;
    target?.focus();
  }, [value]);

  const add = (kind: GateKind) => {
    if (disabled) return;
    const check = nextCheck(kind, value, resources);
    const next = check === null ? null : addCheck(value, check);
    if (check === null || next === null) return;
    focusRequest.current = { type: 'added', key: checkKey(check) };
    setTrayChoice(null);
    setAnnouncement({ change: 'added', check });
    update(next);
  };

  const replace = (index: number, check: GateCheck) => {
    if (disabled) return;
    const next = replaceCheck(value, index, check);
    if (next !== null) update(next);
  };

  const remove = (index: number) => {
    const check = value[index];
    if (disabled || check === undefined) return;
    focusRequest.current = { type: 'removed', index };
    setAnnouncement({ change: 'removed', check });
    update(removeCheck(value, index));
  };

  const onTrayKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    setTrayChoice(false);
    toggleRef.current?.focus();
  };

  return (
    <section
      className="condition-rack"
      lang={language}
      aria-labelledby={`${id}-title`}
      data-disabled={disabled ? '' : undefined}
    >
      <div className="rack-head">
        <h3 id={`${id}-title`} className="rack-title">
          {copy.title}
        </h3>
        <span className="rack-count" aria-hidden="true">
          <span className="rack-pips">
            {Array.from({ length: MAX_CHECKS }, (_, index) => (
              <i key={index} data-lit={index < value.length ? '' : undefined} />
            ))}
          </span>
          {`${value.length}/${MAX_CHECKS}`}
        </span>
        <span className="rack-sr">{copy.count(value.length)}</span>
        <p className="rack-rule">{value.length === 0 ? copy.empty : copy.rule}</p>
      </div>

      {value.length === 0 ? null : (
        <ul ref={listRef} className="rack-list" role="list">
          {value.map((check, index) => (
            <RackModule
              key={slots[index]?.id ?? `row-${index}`}
              check={check}
              index={index}
              stack={value}
              resources={resources}
              language={language}
              disabled={disabled}
              measure={measure}
              onReplace={replace}
              onRemove={remove}
              announce={setAnnouncement}
            />
          ))}
        </ul>
      )}

      <button
        ref={toggleRef}
        type="button"
        className="rack-toggle"
        aria-expanded={trayOpen}
        aria-controls={trayOpen ? `${id}-tray` : undefined}
        disabled={disabled || full}
        onClick={() => setTrayChoice(!trayOpen)}
      >
        <Plus size={15} aria-hidden="true" />
        {full ? copy.full : copy.add}
      </button>

      {trayOpen ? (
        <div
          id={`${id}-tray`}
          className="rack-tray"
          role="group"
          aria-label={copy.add}
          onKeyDownCapture={onTrayKeyDown}
        >
          <KeyBank
            title={copy.shipGroup}
            kinds={SHIP_KINDS}
            value={value}
            resources={resources}
            copy={copy}
            onAdd={add}
          />
          <KeyBank
            title={copy.routeGroup}
            kinds={ROUTE_KINDS}
            value={value}
            resources={resources}
            copy={copy}
            onAdd={add}
          />
          {resources.length === 0 ? <p className="rack-hint">{copy.noResources}</p> : null}
        </div>
      ) : null}

      <p className="rack-draft">{copy.draft}</p>
      <p className="rack-sr" role="status">
        {announcement && describeRack(announcement, language, resources)}
      </p>
    </section>
  );
}
