/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/**
 * Player-facing names, statuses and short codes for the things a player holds.
 * Pure: no DOM, no network, no clock, and inputs are never modified.
 */

export type HoldingLanguage = 'en' | 'fr';
export type HoldingKind = 'world' | 'ship' | 'unit' | 'npc' | 'article' | 'card';
export type HoldingDisposition = 'ready' | 'locked' | 'denied';

export type HoldingReason =
  | 'account'
  | 'age'
  | 'material'
  | 'noWarehouse'
  | 'displayed'
  | 'locked'
  | 'combat'
  | 'listed'
  | 'guest'
  | 'occupied'
  | 'relocating'
  | 'rules'
  | 'title'
  | 'noAccess'
  | 'unavailable';

export interface Holding {
  /** Full UUID. Never shown; only `shortCode` is meant for players. */
  readonly id: string;
  /** Technical key. Never shown. */
  readonly key: string;
  readonly kind: HoldingKind;
  /** Already localized by the caller. */
  readonly label: string;
  /** Already localized by the caller. */
  readonly location: string;
  readonly disposition: HoldingDisposition;
  /** Normally a `HoldingReason`; an unknown value falls back to the general status. */
  readonly reason?: string | undefined;
}

export interface HoldingText {
  /** At most `SHORT_CODE_MAX_LENGTH` characters, distinct for each id in the list. */
  readonly shortCode: string;
  readonly typeName: string;
  readonly statusText: string;
  readonly displayName: string;
}

export type DescribedHolding<T extends Holding = Holding> = T & HoldingText;

/** The part of an earlier result needed to keep its codes. */
export type KnownCode = Pick<Holding, 'id'> & Pick<HoldingText, 'shortCode'>;

export const SHORT_CODE_MAX_LENGTH = 10;

interface Copy {
  readonly kinds: Readonly<Record<HoldingKind, string>>;
  readonly dispositions: Readonly<Record<HoldingDisposition, string>>;
  /** Written to follow a disposition and a colon, whatever the gender of the holding. */
  readonly reasons: Readonly<Record<HoldingReason, string>>;
  readonly colon: string;
}

const COPY: Readonly<Record<HoldingLanguage, Copy>> = {
  en: {
    kinds: {
      world: 'World',
      ship: 'Ship',
      unit: 'Unit',
      npc: 'Character',
      article: 'Item',
      card: 'Card',
    },
    dispositions: {
      ready: 'Ready for transfer',
      locked: 'On hold',
      denied: 'Refused',
    },
    reasons: {
      account: 'this account does not allow the transfer',
      age: 'the age requirement is not met',
      material: 'its materials do not allow the transfer',
      noWarehouse: 'no warehouse can take it in',
      displayed: 'on display',
      locked: 'under lock',
      combat: 'combat under way',
      listed: 'on sale at the market',
      guest: 'guest status does not allow the transfer',
      occupied: 'occupants are still on site',
      relocating: 'on its way to another place',
      rules: 'the rules in force forbid the transfer',
      title: 'ownership is not established',
      noAccess: 'access not granted',
      unavailable: 'unavailable for now',
    },
    colon: ': ',
  },
  fr: {
    kinds: {
      world: 'Monde',
      ship: 'Vaisseau',
      unit: 'Unité',
      npc: 'Personnage',
      article: 'Objet',
      card: 'Carte',
    },
    dispositions: {
      ready: 'Disponible pour un transfert',
      locked: 'En attente',
      denied: 'Refus',
    },
    reasons: {
      account: 'ce compte ne permet pas le transfert',
      age: 'la condition d’âge n’est pas remplie',
      material: 'ses matériaux ne permettent pas le transfert',
      noWarehouse: 'aucun entrepôt ne peut l’accueillir',
      displayed: 'en exposition',
      locked: 'sous verrou',
      combat: 'combat en cours',
      listed: 'en vente sur le marché',
      guest: 'le statut d’invité ne permet pas le transfert',
      occupied: 'des occupants sont encore sur place',
      relocating: 'en route vers un autre lieu',
      rules: 'le règlement en vigueur interdit le transfert',
      title: 'titre de propriété non établi',
      noAccess: 'accès non accordé',
      unavailable: 'indisponible pour le moment',
    },
    // French typography keeps a non-breaking space before the colon.
    colon: '\u00A0: ',
  },
};

interface CodeShape {
  readonly head: number;
  readonly tail: number;
}

/** From shortest to longest; the first shape that singles out an id is used. */
const CODE_SHAPES: readonly CodeShape[] = [
  { head: 4, tail: 0 },
  { head: 5, tail: 0 },
  { head: 6, tail: 0 },
  { head: 7, tail: 0 },
  { head: 8, tail: 0 },
  { head: 4, tail: 4 },
  { head: 3, tail: 6 },
];

const RANKED_HEAD_LENGTH = 4;

const LOOKALIKES: Readonly<Record<string, string>> = {
  B: '8',
  D: '0',
  G: '6',
  I: '1',
  L: '1',
  O: '0',
  Q: '0',
  S: '5',
  Z: '2',
};

/** Two codes with the same silhouette are easily mistaken for one another. */
function silhouette(code: string): string {
  return code.replace(/[BDGILOQSZ]/g, (character) => LOOKALIKES[character] ?? character);
}

function readableId(id: string): string {
  return id.toUpperCase().replace(/[^0-9A-Z]/g, '');
}

function cutCode(readable: string, shape: CodeShape): string | undefined {
  if (readable.length < shape.head + shape.tail) return undefined;
  const start = readable.slice(0, shape.head);
  return shape.tail === 0 ? start : `${start}-${readable.slice(-shape.tail)}`;
}

/** The start gives way to the rank, so the length limit holds for very long lists. */
function rankedCode(readable: string, rank: number): string {
  const suffix = `/${rank}`;
  const room = Math.max(0, SHORT_CODE_MAX_LENGTH - suffix.length);
  return readable.slice(0, Math.min(RANKED_HEAD_LENGTH, room)) + suffix;
}

/**
 * Gives each distinct id its own code, whatever the order of the list.
 *
 * No code of this length can be unique among all possible UUIDs, so a code has
 * to depend on its neighbours. Passing the previous codes is what keeps them
 * fixed when neighbours come and go.
 */
function assignShortCodes(
  assets: readonly Pick<Holding, 'id'>[],
  previous: readonly KnownCode[],
): ReadonlyMap<string, string> {
  // The default sort compares code units: same result on every device and locale.
  const ids = [...new Set(assets.map((asset) => asset.id))].sort();
  const readable = new Map(ids.map((id) => [id, readableId(id)] as const));
  const codes = new Map<string, string>();
  const taken = new Set<string>();

  const claim = (id: string, code: string): boolean => {
    const shape = silhouette(code);
    if (taken.has(shape)) return false;
    taken.add(shape);
    codes.set(id, code);
    return true;
  };

  const known = new Map(previous.map((entry) => [entry.id, entry.shortCode] as const));
  let pending = ids.filter((id) => {
    const code = known.get(id);
    if (code === undefined || code === '' || code.length > SHORT_CODE_MAX_LENGTH) return true;
    return !claim(id, code);
  });

  for (const shape of CODE_SHAPES) {
    if (pending.length === 0) break;

    // Count across every id, not only pending ones: a cut shared with a
    // neighbour is refused to both, which keeps the result order-independent.
    const bearers = new Map<string, number>();
    for (const text of readable.values()) {
      const code = cutCode(text, shape);
      if (code === undefined) continue;
      const seen = silhouette(code);
      bearers.set(seen, (bearers.get(seen) ?? 0) + 1);
    }

    pending = pending.filter((id) => {
      const code = cutCode(readable.get(id) ?? '', shape);
      if (code === undefined || bearers.get(silhouette(code)) !== 1) return true;
      return !claim(id, code);
    });
  }

  // Ids alike at both ends are numbered in id order. Ranks only grow and
  // `taken` is finite, so a free code is always found.
  const nextRanks = new Map<string, number>();
  for (const id of pending) {
    const text = readable.get(id) ?? '';
    const group = silhouette(text.slice(0, RANKED_HEAD_LENGTH));
    let rank = nextRanks.get(group) ?? 1;
    while (!claim(id, rankedCode(text, rank))) rank += 1;
    nextRanks.set(group, rank + 1);
  }

  return codes;
}

function describeStatus(asset: Holding, copy: Copy): string {
  const status = copy.dispositions[asset.disposition];
  const { reason } = asset;
  if (asset.disposition === 'ready' || reason === undefined) return status;
  // `hasOwn` keeps inherited names such as "constructor" out of the lookup.
  if (!Object.hasOwn(copy.reasons, reason)) return status;
  return `${status}${copy.colon}${copy.reasons[reason as HoldingReason]}`;
}

function describeName(asset: Holding, typeName: string): string {
  const name = asset.label.trim() || typeName;
  const location = asset.location.trim();
  return location === '' || location === name ? name : `${name} — ${location}`;
}

/**
 * Adds localized text and a short code to each holding, in the order received.
 *
 * Describe the complete list first, then filter or sort the result: codes are
 * only guaranteed distinct within one call. Pass the last result as `previous`
 * to keep every code already shown to the player. Rows sharing an id share a code.
 */
export function describeHoldings<T extends Holding>(
  assets: readonly T[],
  language: HoldingLanguage,
  previous: readonly KnownCode[] = [],
): DescribedHolding<T>[] {
  const copy = COPY[language];
  const codes = assignShortCodes(assets, previous);

  return assets.map((asset) => {
    const typeName = copy.kinds[asset.kind];
    return {
      ...asset,
      // `assignShortCodes` covers every id in `assets`.
      shortCode: codes.get(asset.id) as string,
      typeName,
      statusText: describeStatus(asset, copy),
      displayName: describeName(asset, typeName),
    };
  });
}
