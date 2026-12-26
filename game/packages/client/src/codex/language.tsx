/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import { guideLabels } from './guideLabels';
export { LanguageScope as BookLanguage } from '../i18n/session';
import { useLanguage } from '../i18n/session';
import type { Language } from '../i18n/terms';
import { count, days, pct, perDay } from './facts';
import { codexEn, type CodexStrings } from './strings';
import { codexFr } from './stringsFr';

const bare = (x: number) => x.toLocaleString('fr-FR', { maximumFractionDigits: 12 });
const french = {
  c: codexFr,
  extra: guideLabels.fr,
  lang: 'fr' as const,
  count: bare,
  days: (value: number) => bare(value) + (value > 1 ? ' jours' : ' jour'),
  perDay: (value: number) => bare(value) + ' T/j',
  pct: (value: number) => String(Math.round(value * 100)) + '\u00a0%',
};
const english = { c: codexEn, extra: guideLabels.en, lang: 'en' as const, count, days, pct, perDay };
export function bookFor(lang: Language): {
  c: CodexStrings;
  extra: typeof guideLabels.en;
  lang: Language;
  count: typeof count;
  days: typeof days;
  pct: typeof pct;
  perDay: typeof perDay;
} {
  return lang === 'fr' ? french : english;
}
export function useBook() {
  return bookFor(useLanguage());
}
