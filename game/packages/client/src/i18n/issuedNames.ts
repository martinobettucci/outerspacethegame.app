/** @spec docs/BACKLOG.md#O1-48 | docs/DAT.md §14.64 | docs/DESIGN_SYSTEM_APP.md §14.83 | docs/SCHEMA.md §097 | docs/MANUAL_PLAN.md §10.64 */
import type { IssuedName } from '@atg/shared';

type Language = 'en' | 'fr';
type NamedHull = { name: string; issuedName?: IssuedName };

const titles = {
  anchor: { en: 'Sovereign anchor', fr: 'Ancre souveraine' },
  hauler: { en: 'First hauler', fr: 'Premier cargo' },
} satisfies Record<IssuedName, Record<Language, string>>;

/** Project the unmodified private feed. Never derive the origin from a string.
 * Preserve object identity where a label did not change. */
export function localHull<T extends NamedHull>(ship: T, lang: Language): T {
  const key = ship.issuedName;
  if (lang === 'en' || !key || !Object.hasOwn(titles, key)) return ship;
  const title = titles[key];
  return ship.name === title.en ? { ...ship, name: title.fr } : ship;
}

export function localFleet<T extends NamedHull>(ships: T[], lang: Language): T[] {
  return lang === 'en' ? ships : ships.map((ship) => localHull(ship, lang));
}

export function routeValue(value: number, lang: Language, precision?: number): string {
  const digits = precision === undefined ? String(value) : value.toFixed(precision);
  return lang === 'fr' ? digits.replace('.', ',') : digits;
}
