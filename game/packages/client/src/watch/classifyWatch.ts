/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.49/14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @spec docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
/**
 * Turns ship duty rows into the watch report shown to a ship owner.
 *
 * Pure: no clock, no I/O, no mutation of the input. The caller must pass only
 * rows the reader may see; this module does not authorise anyone. It does build
 * its output field by field, so owner ids, raw statuses and crew counts present
 * on a row never reach the report.
 *
 * Wording and levels are explained in Caution.md.
 */

export type Duty = {
  code: string;
  status: string;
  hp: number;
  capacity: number;
  people: number;
  minimum: number;
  /** Days of rations left, or null when no figure applies. */
  rationDays: number | null;
  oxygenKnown: boolean;
  /** True while the people aboard are drawing on the ship's own supplies. */
  onboardDrain: boolean;
  fuel: number;
  tank: number;
  /** The port check is waived. Has no effect on any other reason. */
  waived?: boolean;
  /** When the port check falls due, in the same unit as `now`. */
  inspectionAt?: number;
  inStorage?: boolean;
};

/** Every reason, most urgent first. Flags are always emitted in this order. */
export const REASON_ORDER = [
  'survival_now',
  'crew_short',
  'fuel_empty',
  'integrity_reduced',
  'oxygen_unknown',
  'readings_incomplete',
  'port_check_due',
] as const;

export type WatchReason = (typeof REASON_ORDER)[number];
export type WatchLevel = 'alert' | 'caution';
export type WatchPlace = 'away' | 'stored' | 'other';
export type WatchLocale = 'en' | 'fr';

export type WatchFlag = {
  readonly reason: WatchReason;
  readonly level: WatchLevel;
};

export type WatchEntry = {
  /** Public display code, or null when the row carries no printable one. */
  readonly code: string | null;
  /** `other` means only that the ship is reported neither away nor stored. */
  readonly place: WatchPlace;
  readonly flags: readonly WatchFlag[];
};

export type WatchReport = {
  /** Entries with at least one alert, most urgent first, ties in input order. */
  readonly urgent: readonly WatchEntry[];
  /** Entries reported away, in input order. */
  readonly away: readonly WatchEntry[];
  /** Entries in storage, in input order. */
  readonly stored: readonly WatchEntry[];
  /** One entry per input row, in input order. */
  readonly all: readonly WatchEntry[];
};

/**
 * Statuses read as "away", compared without case or surrounding spaces.
 * A status outside the list is never presented as away.
 */
export const DEFAULT_AWAY_STATUSES: readonly string[] = [
  'away',
  'en_route',
  'in_transit',
  'transit',
  'traveling',
  'travelling',
];

const ACTIVE_ALERTS: ReadonlySet<WatchReason> = new Set<WatchReason>([
  'survival_now',
  'crew_short',
  'fuel_empty',
]);

/** A stored ship is expected to be uncrewed and dry; survival still alerts. */
const STORED_ALERTS: ReadonlySet<WatchReason> = new Set<WatchReason>(['survival_now']);

export function classifyWatch(
  rows: readonly Duty[],
  now: number,
  awayStatuses: readonly string[] = DEFAULT_AWAY_STATUSES,
): WatchReport {
  const awaySet = new Set(awayStatuses.map(normaliseStatus));

  const all = rows.map((duty): WatchEntry => {
    const place = placeOf(duty, awaySet);
    const alerts = place === 'stored' ? STORED_ALERTS : ACTIVE_ALERTS;
    return {
      code: displayCode(duty.code),
      place,
      flags: reasonsFor(duty, now).map((reason) => ({
        reason,
        level: alerts.has(reason) ? 'alert' : 'caution',
      })),
    };
  });

  return {
    // filter() returns a new array and sort() is stable, so ties keep input order.
    urgent: all.filter(isUrgent).sort((a, b) => urgencyRank(a) - urgencyRank(b)),
    away: all.filter((entry) => entry.place === 'away'),
    stored: all.filter((entry) => entry.place === 'stored'),
    all,
  };
}

export function isUrgent(entry: WatchEntry): boolean {
  return entry.flags.some((flag) => flag.level === 'alert');
}

function reasonsFor(duty: Duty, now: number): WatchReason[] {
  const { hp, capacity, people, minimum, rationDays, fuel, tank, inspectionAt } = duty;

  // JSON may carry null where the type says the field is absent.
  const checkScheduled = duty.waived !== true && (inspectionAt ?? null) !== null;

  const met: Record<WatchReason, boolean> = {
    survival_now:
      duty.onboardDrain === true && isAbove(people, 0) && isAtMost(rationDays, 0),
    crew_short: isAbove(minimum, people),
    fuel_empty: isAbove(tank, 0) && isAtMost(fuel, 0),
    integrity_reduced: isAbove(capacity, 0) && isAbove(capacity, hp),
    oxygen_unknown: duty.oxygenKnown !== true,
    readings_incomplete:
      ![hp, capacity, people, minimum, fuel, tank].every(isReading) ||
      (rationDays !== null && !isReading(rationDays)) ||
      typeof duty.onboardDrain !== 'boolean' ||
      (checkScheduled && !(isReading(inspectionAt) && isReading(now))),
    port_check_due: checkScheduled && isAtMost(inspectionAt, now),
  };

  return REASON_ORDER.filter((reason) => met[reason]);
}

/** Rows often come from JSON, so numbers are checked rather than trusted. */
function isReading(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** False when either side is unusable; `readings_incomplete` reports that case. */
function isAbove(left: unknown, right: unknown): boolean {
  return isReading(left) && isReading(right) && left > right;
}

function isAtMost(left: unknown, right: unknown): boolean {
  return isReading(left) && isReading(right) && left <= right;
}

function placeOf(duty: Duty, awaySet: ReadonlySet<string>): WatchPlace {
  if (duty.inStorage === true) return 'stored';
  return awaySet.has(normaliseStatus(duty.status)) ? 'away' : 'other';
}

function normaliseStatus(status: unknown): string {
  return typeof status === 'string' ? status.trim().toLowerCase() : '';
}

/** Drops control and invisible formatting characters, which can disguise a code. */
function displayCode(code: unknown): string | null {
  if (typeof code !== 'string') return null;
  const printable = code.replace(/[\p{Cc}\p{Cf}\p{Cs}]/gu, '').trim();
  return printable === '' ? null : printable;
}

function urgencyRank(entry: WatchEntry): number {
  const first = entry.flags[0];
  return first === undefined ? REASON_ORDER.length : REASON_ORDER.indexOf(first.reason);
}

export type WatchLexicon = {
  readonly views: Readonly<Record<keyof WatchReport, string>>;
  readonly levels: Readonly<Record<WatchLevel, string>>;
  readonly reasons: Readonly<
    Record<WatchReason, { readonly label: string; readonly detail: string }>
  >;
  readonly noCode: string;
  readonly noFlags: string;
  /** Goes between a level and its label; French sets a no-break space first. */
  readonly separator: string;
};

/** Texts state what was read. They give no orders and announce no outcome. */
export const WATCH_LEXICON: Readonly<Record<WatchLocale, WatchLexicon>> = {
  en: {
    views: { urgent: 'Urgent', away: 'Away', stored: 'In storage', all: 'All ships' },
    levels: { alert: 'Alert', caution: 'Caution' },
    reasons: {
      survival_now: {
        label: 'Survival at stake now',
        detail:
          'People are aboard and living on onboard supplies, and the ration count is at zero. Their condition is not known from this reading.',
      },
      crew_short: {
        label: 'Crew below minimum',
        detail:
          'Fewer people can work aboard than the minimum for this ship. Forged on standby do not count.',
      },
      fuel_empty: {
        label: 'Fuel empty',
        detail: 'This ship has a fuel tank and it reads empty.',
      },
      integrity_reduced: {
        label: 'Integrity below full',
        detail: 'Ship integrity reads below its full value.',
      },
      oxygen_unknown: {
        label: 'Oxygen unknown',
        detail: 'No oxygen reading is available. This does not mean the oxygen has run out.',
      },
      readings_incomplete: {
        label: 'Readings incomplete',
        detail: 'At least one reading is missing or unusable, so some checks were not possible.',
      },
      port_check_due: {
        label: 'Port check due',
        detail: 'The port check date has been reached. The check itself is confirmed separately.',
      },
    },
    noCode: 'Ship without a display code',
    noFlags: 'No alerts or cautions in the available readings',
    separator: ': ',
  },
  fr: {
    views: {
      urgent: 'Urgent',
      away: 'En déplacement',
      stored: 'Entreposés',
      all: 'Tous les vaisseaux',
    },
    levels: { alert: 'Alerte', caution: 'Mise en garde' },
    reasons: {
      survival_now: {
        label: 'Survie en jeu maintenant',
        detail:
          'Des personnes sont à bord et vivent sur les réserves du vaisseau, et le compte de rations est à zéro. Ce relevé ne dit rien de leur état.',
      },
      crew_short: {
        label: 'Équipage sous le minimum',
        detail:
          'Moins de personnes peuvent travailler à bord que le minimum prévu pour ce vaisseau. Les Forgés en veille ne comptent pas.',
      },
      fuel_empty: {
        label: 'Carburant épuisé',
        detail: 'Ce vaisseau a un réservoir, et le relevé indique qu’il est vide.',
      },
      integrity_reduced: {
        label: 'Intégrité incomplète',
        detail: 'L’intégrité relevée est inférieure à sa valeur maximale.',
      },
      oxygen_unknown: {
        label: 'Oxygène inconnu',
        detail:
          'Aucun relevé d’oxygène n’est disponible. Cela ne signifie pas que l’oxygène est épuisé.',
      },
      readings_incomplete: {
        label: 'Relevés incomplets',
        detail:
          'Au moins un relevé manque ou est inutilisable : certaines vérifications n’ont pas été possibles.',
      },
      port_check_due: {
        label: 'Contrôle au port à échéance',
        detail:
          'La date du contrôle au port est atteinte. Le contrôle lui-même est confirmé séparément.',
      },
    },
    noCode: 'Vaisseau sans code d’affichage',
    noFlags: 'Aucune alerte ni mise en garde dans les relevés disponibles',
    separator: '\u00a0: ',
  },
};

/**
 * One plain-text line for an entry, for example as an accessible name. Levels
 * are spelled out, so the meaning never depends on colour or an icon.
 */
export function describeEntry(entry: WatchEntry, locale: WatchLocale): string {
  const words = WATCH_LEXICON[locale];
  const parts = entry.flags.map(
    ({ level, reason }) =>
      `${words.levels[level]}${words.separator}${words.reasons[reason].label}`,
  );
  const body = parts.length > 0 ? parts : [words.noFlags];
  return `${[entry.code ?? words.noCode, ...body].join('. ')}.`;
}
