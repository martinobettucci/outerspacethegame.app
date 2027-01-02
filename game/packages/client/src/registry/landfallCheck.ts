/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.81 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/**
 * First-landing model: decides what still prevents settlers from disembarking on
 * an owned, uninhabited world, and words it in English and French.
 *
 * Pure module: no React, no DOM, no clock. Two rules shape every number here:
 *  - a reading that is missing or impossible is `null`, never a silent zero;
 *  - rounding never flatters: reserves round down, shortfalls round up.
 */

import { people, peoplePlural } from '@atg/shared';

export type LandfallLang = 'en' | 'fr';
export type LandfallClimate = 'temperate' | 'hot' | 'cold' | 'poison';

/** Blocking on hostile worlds. */
export const OXYGEN_DAYS_REQUIRED = 1;
/** Advice for water and food; never blocks a landing. */
export const ADVISED_DAYS = 5;

export interface LandfallInput {
  /** An actual manifest distinguishes no demand from an unreadable estimate. */
  readonly forgedOnly?: boolean;
  readonly climate: LandfallClimate;
  /** Smallest group allowed to disembark first. */
  readonly minimum: number;
  /** Residents already on the ground. */
  readonly present: number;
  /** Potential settlers aboard the landed Civil transport. */
  readonly aboard: number;
  readonly waterKg: number;
  readonly oxygenKg: number;
  readonly foodKg: number;
  /** Total daily demands at first landing. */
  readonly dayWaterKg: number;
  readonly dayOxygenKg: number;
  readonly dayFoodKg: number;
  /** A Civil transport is on the ground. */
  readonly hasCivilian: boolean;
}

export type CheckState = 'met' | 'unmet' | 'unknown';
export type ConstraintId = 'transport' | 'settlers' | 'oxygen';
export type LandfallAction = 'fleet' | 'freight' | 'help';

export interface StoreCheck {
  readonly state: CheckState;
  readonly stockKg: number | null;
  /** `null` when missing or not positive: no endurance can be derived from it. */
  readonly demandKg: number | null;
  /** Unrounded endurance. */
  readonly days: number | null;
  readonly targetDays: number;
  /** Kilograms to add, rounded up to 0.1 kg; 0 once met, `null` when unknown. */
  readonly shortKg: number | null;
}

export interface SettlersCheck {
  readonly state: CheckState;
  /** `null` without a landed transport: there is nothing to count. */
  readonly aboard: number | null;
  readonly minimum: number | null;
  readonly missing: number | null;
}

export type NextStep =
  | { readonly kind: 'land-transport'; readonly action: 'fleet'; readonly minimum: number | null }
  | {
      readonly kind: 'board-settlers';
      readonly action: 'fleet';
      readonly minimum: number;
      readonly missing: number;
    }
  | { readonly kind: 'deliver-oxygen'; readonly action: 'freight'; readonly shortKg: number }
  | { readonly kind: 'verify-settlers'; readonly action: 'fleet' }
  | { readonly kind: 'verify-minimum'; readonly action: 'help' }
  | { readonly kind: 'verify-oxygen'; readonly action: 'help' }
  | { readonly kind: 'disembark'; readonly action: 'fleet' };

export interface OpenLandfall {
  readonly phase: 'open';
  readonly transportLanded: boolean;
  readonly settlers: SettlersCheck;
  /** `null` on temperate worlds, where no oxygen reserve is needed. */
  readonly oxygen: StoreCheck | null;
  readonly water: StoreCheck;
  readonly food: StoreCheck;
  /** Every blocking condition not proven met, in display order. */
  readonly unmet: readonly ConstraintId[];
  readonly total: number;
  readonly next: NextStep;
}

export type LandfallAssessment =
  | OpenLandfall
  | { readonly phase: 'settled'; readonly residents: number }
  | { readonly phase: 'orbital-only' }
  /** Resident count missing: neither "settled" nor "uninhabited" can be claimed. */
  | { readonly phase: 'unavailable' };

/* ---------- Numbers ---------- */

/** Absorbs binary floating-point noise only; far below any displayed digit. */
const RELATIVE_TOLERANCE = 1e-9;

function toTenths(value: number, round: (tenths: number) => number): number {
  const tenths = value * 10;
  const nearest = Math.round(tenths);
  const tolerance = RELATIVE_TOLERANCE * Math.max(1, Math.abs(tenths));
  return (Math.abs(tenths - nearest) <= tolerance ? nearest : round(tenths)) / 10;
}

/** Rounds down to one decimal, so 0.99 never reads as 1. */
export function floorTenth(value: number): number {
  return toTenths(value, Math.floor);
}

/** Rounds up to one decimal, so the stated shortfall is always sufficient. */
export function ceilTenth(value: number): number {
  return toTenths(value, Math.ceil);
}

function reading(value: number): number | null {
  if (!Number.isFinite(value) || value < 0) return null;
  // Also turns -0 into 0, which Intl would otherwise print as "-0".
  return value === 0 ? 0 : value;
}

function countReading(value: number): number | null {
  const known = reading(value);
  return known === null ? null : Math.floor(known);
}

/* ---------- Assessment ---------- */

export function assessStore(stock: number, demand: number, targetDays: number): StoreCheck {
  const stockKg = reading(stock);
  const knownDemand = reading(demand);
  const demandKg = knownDemand === 0 ? null : knownDemand;
  const days = stockKg === null || demandKg === null ? null : reading(stockKg / demandKg);

  if (stockKg === null || demandKg === null || days === null) {
    return { state: 'unknown', stockKg, demandKg, days: null, targetDays, shortKg: null };
  }
  // Compared on the displayed value: the state can never contradict the figure.
  if (floorTenth(days) >= targetDays) {
    return { state: 'met', stockKg, demandKg, days, targetDays, shortKg: 0 };
  }
  const shortKg = Math.max(0.1, ceilTenth(demandKg * targetDays - stockKg));
  return { state: 'unmet', stockKg, demandKg, days, targetDays, shortKg };
}

function assessSettlers(input: LandfallInput): SettlersCheck {
  const aboard = input.hasCivilian ? countReading(input.aboard) : null;
  const knownMinimum = reading(input.minimum);
  // A first landing always needs at least one person, whatever the setting says.
  const minimum = knownMinimum === null ? null : Math.max(1, Math.ceil(knownMinimum));

  if (aboard === null || minimum === null) {
    return { state: 'unknown', aboard, minimum, missing: null };
  }
  const missing = Math.max(0, minimum - aboard);
  return { state: missing === 0 ? 'met' : 'unmet', aboard, minimum, missing };
}

/** Steps the player can carry out come before readings that need checking. */
function chooseNextStep(
  transportLanded: boolean,
  settlers: SettlersCheck,
  oxygen: StoreCheck | null,
): NextStep {
  if (!transportLanded) {
    return { kind: 'land-transport', action: 'fleet', minimum: settlers.minimum };
  }
  if (settlers.state === 'unmet' && settlers.minimum !== null && settlers.missing !== null) {
    return {
      kind: 'board-settlers',
      action: 'fleet',
      minimum: settlers.minimum,
      missing: settlers.missing,
    };
  }
  if (oxygen?.state === 'unmet' && oxygen.shortKg !== null) {
    return { kind: 'deliver-oxygen', action: 'freight', shortKg: oxygen.shortKg };
  }
  if (settlers.aboard === null) return { kind: 'verify-settlers', action: 'fleet' };
  if (settlers.minimum === null) return { kind: 'verify-minimum', action: 'help' };
  if (oxygen?.state === 'unknown') return { kind: 'verify-oxygen', action: 'help' };
  return { kind: 'disembark', action: 'fleet' };
}

export function assessLandfall(input: LandfallInput): LandfallAssessment {
  // Climate first: a poison world can never be reported as settled.
  if (input.climate === 'poison') return { phase: 'orbital-only' };

  const residents = countReading(input.present);
  if (residents === null) return { phase: 'unavailable' };
  if (residents > 0) return { phase: 'settled', residents: Math.round(input.present) };

  const transportLanded = input.hasCivilian;
  const settlers = assessSettlers(input);
  const oxygen =
    input.climate === 'temperate' || (input.forgedOnly && input.dayOxygenKg === 0)
      ? null
      : assessStore(input.oxygenKg, input.dayOxygenKg, OXYGEN_DAYS_REQUIRED);

  const unmet: ConstraintId[] = [];
  if (!transportLanded) unmet.push('transport');
  if (settlers.state !== 'met') unmet.push('settlers');
  if (oxygen !== null && oxygen.state !== 'met') unmet.push('oxygen');

  return {
    phase: 'open',
    transportLanded,
    settlers,
    oxygen,
    water: assessStore(input.waterKg, input.dayWaterKg, ADVISED_DAYS),
    food: assessStore(input.foodKg, input.dayFoodKg, ADVISED_DAYS),
    unmet,
    total: oxygen === null ? 2 : 3,
    next: chooseNextStep(transportLanded, settlers, oxygen),
  };
}

/** Decorative gauge fill, 0 to 100, or `null` when endurance is unknown. */
export function gaugePercent(store: StoreCheck): number | null {
  if (store.days === null) return null;
  return Math.min(100, (floorTenth(store.days) / store.targetDays) * 100);
}

/* ---------- Formatting ---------- */

const NBSP = '\u00a0';

const NUMBERS: Record<LandfallLang, Intl.NumberFormat> = {
  en: new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }),
  fr: new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }),
};

const PLURALS: Record<LandfallLang, Intl.PluralRules> = {
  en: new Intl.PluralRules('en-US'),
  fr: new Intl.PluralRules('fr-FR'),
};

const UNAVAILABLE: Record<LandfallLang, string> = { en: 'unavailable', fr: 'indisponible' };
const UNDER: Record<LandfallLang, string> = { en: 'under', fr: 'moins de' };

function noun(value: number, lang: LandfallLang, one: string, many: string): string {
  return PLURALS[lang].select(value) === 'one' ? one : many;
}

function counted(value: number, lang: LandfallLang, one: string, many: string): string {
  return `${NUMBERS[lang].format(value)}${NBSP}${noun(value, lang, one, many)}`;
}

function measured(value: number | null, lang: LandfallLang, one: string, many: string): string {
  if (value === null) return UNAVAILABLE[lang];
  const shown = floorTenth(value);
  // A trace is not an empty store.
  if (value > 0 && shown === 0) return `${UNDER[lang]} ${counted(0.1, lang, one, many)}`;
  return counted(shown, lang, one, many);
}

export function formatDays(days: number | null, lang: LandfallLang): string {
  return lang === 'fr' ? measured(days, lang, 'jour', 'jours') : measured(days, lang, 'day', 'days');
}

export function formatKg(kg: number | null, lang: LandfallLang): string {
  return measured(kg, lang, 'kg', 'kg');
}

/** Inhabitants are written in thousands; days and kilograms keep `counted`. */
function heads(value: number, lang: LandfallLang, one: string, many: string): string {
  return `${people(value, lang, 1)}${NBSP}${peoplePlural(value, lang, 1) ? many : one}`;
}

function formatSettlers(count: number, lang: LandfallLang): string {
  return lang === 'fr'
    ? heads(count, lang, 'colon', 'colons')
    : heads(count, lang, 'settler', 'settlers');
}

/* ---------- Copy ---------- */

export interface LandfallCopy {
  readonly title: string;
  readonly nextStep: string;
  readonly climate: Readonly<Record<LandfallClimate, string>>;
  readonly state: Readonly<Record<CheckState, string>>;
  readonly action: Readonly<Record<LandfallAction, string>>;
  readonly transport: string;
  readonly transportLanded: string;
  readonly transportMissing: string;
  readonly oxygen: string;
  readonly minimumRule: string;
  readonly adviceTitle: string;
  readonly adviceNote: string;
  readonly water: string;
  readonly food: string;
  readonly orbitalOnly: string;
  readonly residentsUnavailable: string;
  progress(met: number, total: number): string;
  settlers(minimum: number | null): string;
  settled(residents: number): string;
}

export const LANDFALL_COPY: Readonly<Record<LandfallLang, LandfallCopy>> = {
  en: {
    title: 'First landing',
    nextStep: 'Next step',
    climate: {
      temperate: 'Temperate world',
      hot: 'Hot world',
      cold: 'Cold world',
      poison: 'Toxic world',
    },
    state: { met: 'Met', unmet: 'Not met', unknown: 'Unverified' },
    action: { fleet: 'Open fleet', freight: 'Open freight', help: 'Open guide' },
    transport: 'Civil transport landed',
    transportLanded: 'On the ground',
    transportMissing: 'None on the ground',
    oxygen: `${formatDays(OXYGEN_DAYS_REQUIRED, 'en')} of oxygen in store`,
    minimumRule: 'Nobody can disembark below this minimum.',
    adviceTitle: 'Advised reserves',
    adviceNote: `${formatDays(ADVISED_DAYS, 'en')} of water and food. Advice only, never a landing condition.`,
    water: 'Water',
    food: 'Food',
    orbitalOnly: 'Orbital operations only. No landing or settlement is possible on this world.',
    residentsUnavailable:
      'The resident count is unavailable, so this checklist cannot tell whether the world is already settled.',
    progress: (met, total) => `${met} of ${total} conditions met`,
    settlers: (minimum) =>
      minimum === null ? 'Minimum settlers aboard' : `At least ${formatSettlers(minimum, 'en')} aboard`,
    settled: (residents) =>
      `${heads(residents, 'en', 'resident', 'residents')} on the ground. The first landing is complete.`,
  },
  fr: {
    title: 'Premier débarquement',
    nextStep: 'Prochaine étape',
    climate: {
      temperate: 'Monde tempéré',
      hot: 'Monde chaud',
      cold: 'Monde froid',
      poison: 'Monde toxique',
    },
    state: { met: 'Remplie', unmet: 'Non remplie', unknown: 'Non vérifiée' },
    action: { fleet: 'Ouvrir la flotte', freight: 'Ouvrir le fret', help: 'Ouvrir le guide' },
    transport: 'Transport civil posé',
    transportLanded: 'Au sol',
    transportMissing: 'Aucun au sol',
    oxygen: `${formatDays(OXYGEN_DAYS_REQUIRED, 'fr')} d’oxygène en réserve`,
    minimumRule: 'Personne ne peut débarquer sous ce minimum.',
    adviceTitle: 'Réserves conseillées',
    adviceNote: `${formatDays(ADVISED_DAYS, 'fr')} d’eau et de nourriture. Simple conseil, jamais une condition de débarquement.`,
    water: 'Eau',
    food: 'Nourriture',
    orbitalOnly:
      'Opérations orbitales uniquement. Aucun atterrissage ni aucune colonie possible sur ce monde.',
    residentsUnavailable:
      'Le nombre d’habitants est indisponible : impossible de savoir si ce monde est déjà colonisé.'.replace(
        ' :',
        `${NBSP}:`,
      ),
    progress: (met, total) =>
      `${counted(met, 'fr', 'condition remplie', 'conditions remplies')} sur ${total}`,
    settlers: (minimum) =>
      minimum === null ? 'Minimum de colons à bord' : `Au moins ${formatSettlers(minimum, 'fr')} à bord`,
    settled: (residents) =>
      `${heads(residents, 'fr', 'habitant', 'habitants')} au sol. Le premier débarquement est terminé.`,
  },
};

export function describeNextStep(step: NextStep, lang: LandfallLang): string {
  const fr = lang === 'fr';
  switch (step.kind) {
    case 'land-transport':
      if (step.minimum === null) {
        return fr
          ? 'Posez un transport civil avec des colons à bord.'
          : 'Land a Civil transport with settlers aboard.';
      }
      return fr
        ? `Posez un transport civil avec au moins ${formatSettlers(step.minimum, lang)} à bord.`
        : `Land a Civil transport with at least ${formatSettlers(step.minimum, lang)} aboard.`;
    case 'board-settlers': {
      const missing = people(step.missing, lang, 1);
      return fr
        ? `Portez le transport civil posé à ${formatSettlers(step.minimum, lang)}${NBSP}: il en manque ${missing}.`
        : `Bring the landed Civil transport up to ${formatSettlers(step.minimum, lang)}: ${missing} more needed.`;
    }
    case 'deliver-oxygen': {
      const kg = formatKg(step.shortKg, lang);
      const target = formatDays(OXYGEN_DAYS_REQUIRED, lang);
      return fr
        ? `Livrez au moins ${kg} d’oxygène pour atteindre ${target} de réserve.`
        : `Deliver at least ${kg} of oxygen to reach ${target} in store.`;
    }
    case 'verify-settlers':
      return fr
        ? 'Le nombre de colons à bord est indisponible. Vérifiez le transport civil dans la flotte.'
        : 'The number of settlers aboard is unavailable. Check the Civil transport in the fleet.';
    case 'verify-minimum':
      return fr
        ? 'Le minimum de colons est indisponible. Consultez le guide avant de débarquer.'
        : 'The settler minimum is unavailable. Consult the guide before disembarking.';
    case 'verify-oxygen':
      return fr
        ? 'La réserve d’oxygène ne peut pas être vérifiée. Consultez le guide avant de débarquer.'
        : 'The oxygen reserve cannot be verified. Consult the guide before disembarking.';
    case 'disembark':
      return fr
        ? 'Toutes les conditions sont remplies. Débarquez les colons du transport civil.'
        : 'All conditions are met. Disembark the settlers from the Civil transport.';
  }
}

export function describeSettlers(
  check: SettlersCheck,
  transportLanded: boolean,
  lang: LandfallLang,
): string {
  const fr = lang === 'fr';
  if (!transportLanded) {
    return fr
      ? 'Décompte impossible sans transport civil posé'
      : 'Cannot be counted without a landed Civil transport';
  }
  if (check.aboard === null) return fr ? 'Décompte indisponible' : 'Count unavailable';

  const aboard = `${people(check.aboard, lang, 1)} ${fr ? 'à bord' : 'aboard'}`;
  if (check.missing === null) {
    return `${aboard}, ${fr ? 'minimum indisponible' : 'minimum unavailable'}`;
  }
  if (check.missing === 0) return aboard;
  const missing = people(check.missing, lang, 1);
  return fr ? `${aboard}, il en manque ${missing}` : `${aboard}, ${missing} more needed`;
}

/** Stock and demand behind an endurance figure; each may be missing on its own. */
export function describeStore(store: StoreCheck, lang: LandfallLang): string {
  const fr = lang === 'fr';
  const stock =
    store.stockKg === null
      ? fr
        ? 'réserve indisponible'
        : 'stock unavailable'
      : `${formatKg(store.stockKg, lang)} ${fr ? 'en réserve' : 'in store'}`;
  const demand =
    store.demandKg === null
      ? fr
        ? 'besoin quotidien indisponible'
        : 'daily demand unavailable'
      : `${formatKg(store.demandKg, lang)}${fr ? '/jour' : '/day'}`;
  return `${stock}, ${demand}`;
}

/** What to add to reach the target, or `null` when met or unknown. */
export function describeShortfall(store: StoreCheck, lang: LandfallLang): string | null {
  if (store.state !== 'unmet' || store.shortKg === null) return null;
  const kg = formatKg(store.shortKg, lang);
  const target = formatDays(store.targetDays, lang);
  return lang === 'fr' ? `Ajouter ${kg} pour atteindre ${target}` : `Add ${kg} to reach ${target}`;
}
