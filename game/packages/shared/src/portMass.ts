/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.162 | docs/MANUAL_PLAN.md §10.139 */
/** The counter and its refusals must agree even if the ship has spent
 * fuel since the review. A payment can be a fraction of a gram. Three
 * decimals read to the gram in kg and to the kilogram in T. A smaller
 * amount keeps three significant digits, so a charge never reads as zero. */
export const KG_PER_TONNE = 1000;

const format = (lang: string) => new Intl.NumberFormat(lang, {
  maximumFractionDigits: 3, maximumSignificantDigits: 3, roundingPriority: 'morePrecision',
});
const formats = { en: format('en-US'), fr: format('fr-FR') };

export function portMass(lang: 'en' | 'fr', tons: number) {
  if (!Number.isFinite(tons)) return '\u2014';
  const kg = Math.abs(tons) < 1;
  return formats[lang].format(kg ? tons * KG_PER_TONNE : tons) + '\u00a0' + (kg ? 'kg' : 'T');
}
