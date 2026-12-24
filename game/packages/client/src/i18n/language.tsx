/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import { t as english, type TextCatalogue } from './en';
import { fr } from './fr';
import type { Language } from './terms';
import { useLanguage } from './session';
export { useLanguage, BridgeLanguage } from './session';

const languages: Record<Language, TextCatalogue> = { en: english, fr };
export function textFor(lang: Language): TextCatalogue {
  return languages[lang];
}
export function useText(): TextCatalogue {
  return textFor(useLanguage());
}
