/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
import { AGE_KEYS, emptyResidents, KG_PER_TONNE, PEOPLES, validExchangeQuantity, type Residents } from '@atg/shared';
import { routeValue } from '../i18n/issuedNames';

export type MassUnit = 'kg' | 'T';
const per = (unit: MassUnit) => unit === 'kg' ? KG_PER_TONNE : 1;
const clean = (n: number) => Number(n.toPrecision(12));

/** Both separators, no exponent, no sign. */
export function readFigure(text: string): number | null {
  const figure = text.trim().replace(',', '.');
  return /^\d{1,12}(\.\d{1,9})?$/.test(figure) ? Number(figure) : null;
}

/** A mass as the field shows it. It rounds down, so it never asks for more. */
export function writeMass(tons: number, unit: MassUnit, lang: 'en' | 'fr'): string {
  return routeValue(Math.floor(clean(tons * per(unit)) * 1000) / 1000, lang);
}

/** The mass in the field, or null outside what the hold covers. The figure
 * shown for the whole stock means the whole stock, crumbs included. */
export function readMass(text: string, unit: MassUnit, most: number): number | null {
  const figure = readFigure(text);
  if (figure === null) return null;
  if (figure === readFigure(writeMass(most, unit, 'en'))) return most;
  const tons = clean(figure / per(unit));
  return validExchangeQuantity(tons) && tons <= most ? tons : null;
}

export function readCount(text: string, most: number): number | null {
  const n = readFigure(text);
  return n !== null && Number.isInteger(n) && n > 0 && n <= most ? n : null;
}

export type Drafts = Record<string, string>;
export const cell = (people: string, age: string) => people + '/' + age;
/** People by kind and age. An empty field is nobody, a wrong one stops the line. */
export function readPeople(drafts: Drafts, aboard: Residents): Residents | null {
  const result = emptyResidents();
  let all = 0;
  for (const p of PEOPLES) for (const a of AGE_KEYS) {
    const text = drafts[cell(p, a)]?.trim() || '0';
    const n = readFigure(text);
    if (n === null || !Number.isInteger(n) || n > Math.floor(aboard[p][a])) return null;
    result[p][a] = n;
    all += n;
  }
  return all ? result : null;
}
