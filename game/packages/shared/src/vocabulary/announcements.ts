/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 */
import { announcementGood, type AnnouncementGood, type AnnouncementQuote } from '../announcements.js';
import { KG_PER_TONNE } from '../portMass.js';
import { levelMark, localeFor, titleTerm } from './catalogue.js';
import type { Language } from './terms.js';

export function announcementName(lang: Language, good: AnnouncementGood) {
  return good.family === 'vehicle'
    ? titleTerm(lang, good.unit) + ' ' + levelMark(lang, good.level)
    : titleTerm(lang, good.key);
}

// A named amount is a term of the notice. Keep gram-sized differences
// above a tonne as well as below, without exposing conversion noise.
const format = (lang: Language) => new Intl.NumberFormat(localeFor(lang), { maximumSignificantDigits: 15 });
const figures = { en: format('en'), fr: format('fr') };

export function announcementAmount(lang: Language, good: AnnouncementGood, amount: number) {
  const number = figures[lang];
  if (good.family !== 'resource') return number.format(amount);
  return amount < 1 ? number.format(amount * KG_PER_TONNE) + '\u00a0kg' : number.format(amount) + '\u00a0T';
}

/** The channel keeps a plain reading too, for readers without structured quotes. */
export function announcementLine(lang: Language, quote: AnnouncementQuote) {
  const good = announcementGood(quote.good)!;
  const action = lang === 'fr'
    ? quote.kind === 'looking' ? 'recherche' : 'propose'
    : quote.kind === 'looking' ? 'is looking for' : 'is offering';
  return [quote.author, action, announcementAmount(lang, good, quote.amount), '·', announcementName(lang, good)].join(' ');
}
