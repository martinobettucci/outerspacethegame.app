/** @spec docs/BACKLOG.md#O1-116 | docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** How the recruitment screen writes its goods and figures. */
import { ofResource, type Rarity, type ResourceId } from '@atg/shared';
import { localeFor, term } from '../i18n/catalogue';

type Language = 'en' | 'fr';

/** Tonnes as served: the price keeps its two decimals. */
export const tonnes = (lang: Language, value: number) =>
  value.toLocaleString(localeFor(lang), { maximumFractionDigits: 2 }) + '\u00a0T';

/** A good inside a sentence: « of sulfur », « d’eau ». */
export const ofGood = (lang: Language, good: ResourceId) =>
  lang === 'fr' ? ofResource(good) : 'of ' + term('en', good);

export const RARITY_COLOR: Record<Rarity, string> = {
  common: 'var(--text-secondary)',
  uncommon: 'var(--success-500, #238C33)',
  rare: 'var(--primary-300, #6e96e8)',
  epic: 'var(--violet-400, #a78bfa)',
  legendary: 'var(--accent-400, #D9CF4A)',
};
