/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.162 | docs/MANUAL_PLAN.md §10.139 */
import { KG_PER_TONNE, portPriceBasis, type PortService } from '@atg/shared';
import type { Language } from '../i18n/terms';

const scale = (priceFor?: PortService) => priceFor ? portPriceBasis(priceFor) : KG_PER_TONNE;
const fieldFormat = (lang: Language) =>
  new Intl.NumberFormat(lang, { useGrouping: false, maximumSignificantDigits: 15 });
const ungrouped = { en: fieldFormat('en'), fr: fieldFormat('fr') };

/** No grouping or exponent in an editable field. Price basis applies only
 * to a tariff, never to the quantity, reserve, payment or refund. */
export function kgText(tons: number, lang: Language, priceFor?: PortService) {
  return ungrouped[lang].format(tons * scale(priceFor));
}

/** Preserve a previous price exactly when editing only its ally rule.
 * A gram per tonne on an old provision costs 0.0001 kg per 100 kg. */
export function storedKg(text: string, priceFor?: PortService, priorT?: number) {
  const value = text.trim().replace(',', '.');
  if (priorT !== undefined && value === kgText(priorT, 'en', priceFor)) return priorT;
  if (!/^(?:\d+(?:\.\d{0,3})?|\.\d{1,3})$/.test(value)) return NaN;
  const grams = Math.round(Number(value) * 1000);
  return Number.isSafeInteger(grams) ? grams / (1000 * scale(priceFor)) : NaN;
}

/** A crew eats continuously. Discard partial grams. Allow for the
 * subtraction of two gauge readings (0.15 T less 0.14 T is 10 kg).
 * This tolerance stays well inside the delivery check at the port. */
export function wholeGramRoom(roomT: number) {
  const tolerance = 4 * Number.EPSILON * Math.max(1, roomT);
  return Math.floor((roomT + tolerance) * 1e6) / 1e6;
}
