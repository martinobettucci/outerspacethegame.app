/** @spec docs/BACKLOG.md#O1-132 | docs/DAT.md §14.247 */
/** The game hours of an article and of a hull on one site. The card and its
 * confirmation read them here. The server keeps its own rule and decides. */
import { GEAR, SHIP_BUILD_HOURS, type HullSize } from '@atg/shared';
import type { PlanetBuilding } from '../api';

/** `industrial` is the factor of the government. A weapon takes the hours of its
 * own line, and none when that line cannot run. */
export function articleHours(host: PlanetBuilding | undefined, def: (typeof GEAR)[string], industrial: number): number | undefined {
  if (def.fabricator === 'weapon_foundry') return host?.service?.lineHours;
  return def.fabricationHours * industrial / (host?.service?.articleRate ?? host?.service?.rate ?? 1);
}

export function hullHours(yard: PlanetBuilding | undefined, size: HullSize, industrial: number): number {
  return SHIP_BUILD_HOURS[size] * industrial / (yard?.service?.effective ?? 1);
}
