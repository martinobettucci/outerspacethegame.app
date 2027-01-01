/** @spec docs/BACKLOG.md#O1-132 | docs/DAT.md §14.247 */
/** The game hours of an article and of a hull on one site. The card and its
 * confirmation read them here. The server keeps its own rule and decides. */
import { GEAR, SHIP_BUILD_HOURS, type HullSize } from '@atg/shared';
import type { PlanetBuilding } from '../api';
import { span } from '../hooks/durations';
import type { Language } from '../i18n/terms';

/** `industrial` is the factor of the government. A weapon takes the hours of its
 * own line, and none when that line cannot run. */
export function articleHours(host: PlanetBuilding | undefined, def: (typeof GEAR)[string], industrial: number): number | undefined {
  if (def.fabricator === 'weapon_foundry') return host?.service?.lineHours;
  return def.fabricationHours * industrial / (host?.service?.articleRate ?? host?.service?.rate ?? 1);
}

export function hullHours(yard: PlanetBuilding | undefined, size: HullSize, industrial: number): number {
  return SHIP_BUILD_HOURS[size] * industrial / (yard?.service?.effective ?? 1);
}

/** The end of a card's line of facts, « · 3 d 20 h »: the writing of the
 * confirmation, kept on one line. Empty when the site has no time to give. */
export function hoursOnCard(hours: number | undefined, lang: Language): string {
  return hours !== undefined && hours > 0 && Number.isFinite(hours)
    ? ' · ' + span(hours * 3_600_000, lang).replaceAll(' ', '\u00a0') : '';
}
