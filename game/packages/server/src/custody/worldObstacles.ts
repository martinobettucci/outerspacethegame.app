/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
/**
 * Decides whether a world may enter hibernation, from one snapshot of its state.
 *
 * Pure and fail closed: only an own property that is exactly `false` clears an
 * obstacle. A missing, inherited or non-boolean flag counts as an obstacle.
 * The result is only as fresh as the snapshot, so evaluate it again at commit.
 */

/** Priority order, most decisive first. `WorldObstacles` is derived from it. */
const PRIORITY = [
  'home',
  'dead',
  'pending',
  'titleLost',
  'underAttack',
  'inTransfer',
  'inCustody',
  'pledges',
  'openMarket',
  'outstandingContract',
  'alreadyHeld',
] as const;

/** One required boolean per obstacle; `true` means the obstacle is present. */
export type WorldObstacles = Record<(typeof PRIORITY)[number], boolean>;

export type WorldLanguage = 'en' | 'fr';

/**
 * - `none`: eligible.
 * - `info`: nothing to fix, the request is redundant or already under way.
 * - `warning`: ineligible, without a threat to the world or its ownership.
 * - `critical`: the world or control over it is lost, threatened or unverifiable.
 */
export type WorldRisk = 'none' | 'info' | 'warning' | 'critical';

type Advice = Readonly<Record<WorldLanguage, string>>;

const RISKS: Readonly<Record<keyof WorldObstacles, WorldRisk>> = {
  home: 'warning',
  dead: 'critical',
  pending: 'info',
  titleLost: 'critical',
  underAttack: 'critical',
  inTransfer: 'warning',
  inCustody: 'critical',
  pledges: 'warning',
  openMarket: 'warning',
  outstandingContract: 'warning',
  alreadyHeld: 'info',
};

const ADVICE: Readonly<Record<keyof WorldObstacles, Advice>> = {
  home: {
    en: 'Your home world cannot hibernate. Choose another world.',
    fr: 'Votre monde d’origine ne peut pas hiberner. Choisissez un autre monde.',
  },
  dead: {
    en: 'This world is dead and cannot hibernate. Choose a living world.',
    fr: 'Ce monde est mort et ne peut pas hiberner. Choisissez un monde vivant.',
  },
  pending: {
    en: 'A request for this world is still being processed. Wait for it to finish, then try again.',
    fr: 'Une demande concernant ce monde est en cours de traitement. Attendez qu’elle aboutisse, puis réessayez.',
  },
  titleLost: {
    en: 'You no longer hold the title to this world. Recover it before trying again.',
    fr: 'Vous ne détenez plus le titre de ce monde. Récupérez-le avant de réessayer.',
  },
  underAttack: {
    en: 'This world is under attack. Wait until the attack ends, then try again.',
    fr: 'Ce monde est attaqué. Attendez la fin de l’attaque, puis réessayez.',
  },
  inTransfer: {
    en: 'This world is being transferred. Cancel the transfer or wait for it to finish, then try again.',
    fr: 'Ce monde est en cours de transfert. Annulez le transfert ou attendez sa fin, puis réessayez.',
  },
  inCustody: {
    en: 'This world is in custody. Have it released, then try again.',
    fr: 'Ce monde est sous scellé. Faites lever le scellé, puis réessayez.',
  },
  pledges: {
    en: 'This world has active pledges. Settle or withdraw them, then try again.',
    fr: 'Des engagements sont en cours sur ce monde. Honorez-les ou retirez-les, puis réessayez.',
  },
  openMarket: {
    en: 'This world still has an open market. Close it, then try again.',
    fr: 'Ce monde a encore un marché ouvert. Fermez-le, puis réessayez.',
  },
  outstandingContract: {
    en: 'This world has an outstanding contract. Fulfil or cancel it, then try again.',
    fr: 'Un contrat est encore en cours sur ce monde. Exécutez-le ou annulez-le, puis réessayez.',
  },
  alreadyHeld: {
    en: 'This world is already in hibernation. No action is needed.',
    fr: 'Ce monde est déjà en hibernation. Aucune action n’est nécessaire.',
  },
};

const UNVERIFIED: Advice = {
  en: 'The status of this world could not be verified. Refresh it, then try again.',
  fr: 'L’état de ce monde n’a pas pu être vérifié. Actualisez-le, puis réessayez.',
};

/** Returns the flag, or `undefined` when it is absent, inherited or not a boolean. */
function readFlag(state: unknown, code: keyof WorldObstacles): boolean | undefined {
  if (typeof state !== 'object' || state === null || !Object.hasOwn(state, code)) {
    return undefined;
  }
  const value = (state as Readonly<Record<string, unknown>>)[code];
  return typeof value === 'boolean' ? value : undefined;
}

/** True when every flag is an own boolean. Unrelated extra properties are ignored. */
export function isWorldObstacles(value: unknown): value is WorldObstacles {
  return PRIORITY.every((code) => readFlag(value, code) !== undefined);
}

/** Every obstacle present, in priority order. Unreadable flags are included. */
export function allObstacles(state: Readonly<WorldObstacles>): (keyof WorldObstacles)[] {
  return PRIORITY.filter((code) => readFlag(state, code) !== false);
}

/** The highest-priority obstacle, or `null` only when every flag is `false`. */
export function worldObstacle(state: Readonly<WorldObstacles>): keyof WorldObstacles | null {
  return PRIORITY.find((code) => readFlag(state, code) !== false) ?? null;
}

/** Copy for a snapshot rejected by `isWorldObstacles`. */
export function unverifiedAdvice(language: WorldLanguage): string {
  return language === 'fr' ? UNVERIFIED.fr : UNVERIFIED.en;
}

/** Player-facing remedy. Unknown codes get the unverified copy, unknown languages English. */
export function worldAdvice(code: keyof WorldObstacles, language: WorldLanguage): string {
  if (!Object.hasOwn(ADVICE, code)) return unverifiedAdvice(language);
  const advice = ADVICE[code];
  return language === 'fr' ? advice.fr : advice.en;
}

/** The worst severity among all obstacles, which may exceed that of the first one. */
export function worldRisk(state: Readonly<WorldObstacles>): WorldRisk {
  if (!isWorldObstacles(state)) return 'critical';
  const present = allObstacles(state).map((code) => RISKS[code]);
  const worstFirst = ['critical', 'warning', 'info'] as const;
  return worstFirst.find((risk) => present.includes(risk)) ?? 'none';
}
