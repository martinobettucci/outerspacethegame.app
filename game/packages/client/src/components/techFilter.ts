/** @spec docs/BACKLOG.md#O1-109 | docs/DESIGN_SYSTEM_APP.md §14.192 | docs/MANUAL_PLAN.md §10.170 */
/** Which keys of the technology tree stay on the chart for a search and the held
 * kinds and states. */
import { purposeOf, TECH_NODES, technologySubject, type TechNodeKey } from '@atg/shared';
import { normalizeSearch } from '../directory/normalizeSearch';
import { technologyName, technologyNote, type TechState } from '../i18n/technologyLabels';
import type { Language } from '../i18n/terms';

/** The four kinds offered. Programmes count with the studies. */
export const FILTER_KINDS = ['building', 'unit_card', 'accessory', 'study'] as const;
export type FilterKind = (typeof FILTER_KINDS)[number];

export const kindOf = (key: TechNodeKey): FilterKind => {
  const { kind } = TECH_NODES[key];
  return kind === 'program' ? 'study' : kind;
};

/** Held kinds and states: none held means all. */
export interface TechFilter {
  query: string;
  kinds: ReadonlySet<FilterKind>;
  states: ReadonlySet<TechState>;
}

export const isFiltering = ({ query, kinds, states }: TechFilter): boolean =>
  normalizeSearch(query) !== '' || kinds.size > 0 || states.size > 0;

/** The name of a key and the sentence of purpose that its file shows. */
export function technologyWords(lang: Language, key: TechNodeKey): string[] {
  const { kind } = TECH_NODES[key];
  const purpose = kind === 'study' || kind === 'program'
    ? technologyNote(lang, key)
    : purposeOf(kind === 'building' ? 'building' : kind === 'unit_card' ? 'unit' : 'gear', technologySubject(key), lang);
  return [technologyName(lang, key), purpose];
}

/** The keys that stay: the matches and, dimmed, the building under which a
 * found accessory hangs when that building does not match itself. */
export function filterTechnologies(
  keys: readonly TechNodeKey[],
  { query, kinds, states }: TechFilter,
  read: { state: (key: TechNodeKey) => TechState; words: (key: TechNodeKey) => readonly string[] },
): { kept: Set<TechNodeKey>; dimmed: Set<TechNodeKey> } {
  const sought = normalizeSearch(query).split(' ').filter(Boolean);
  const kept = new Set(keys.filter((key) => {
    if (kinds.size > 0 && !kinds.has(kindOf(key))) return false;
    if (states.size > 0 && !states.has(read.state(key))) return false;
    if (sought.length === 0) return true;
    const words = normalizeSearch(read.words(key).join(' '));
    return sought.every((word) => words.includes(word));
  }));
  const dimmed = new Set<TechNodeKey>();
  for (const key of kept) {
    const host = TECH_NODES[key].kind === 'accessory' ? TECH_NODES[key].prerequisites[0] : undefined;
    if (host && !kept.has(host)) dimmed.add(host);
  }
  for (const host of dimmed) kept.add(host);
  return { kept, dimmed };
}
