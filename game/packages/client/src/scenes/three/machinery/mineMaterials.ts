/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
import type { BasicResource } from '@atg/shared';
import type { Atelier, XYZ } from '../atelier';

export type Solid = Exclude<BasicResource, 'hydrogen' | 'oxygen' | 'deuterium'>;
export type Ore = [rock: number, gleam: number, facets: number, height: number, cap: number];
export const oreCuts: Record<Solid, Ore> = {
  ore: [0xa86547, 0xe59a50, 7, .037, .66],
  carbon: [0x273342, 0x51677b, 5, .026, .84],
  lithium: [0xc6808b, 0xffc7ba, 6, .044, .55],
  sulfur: [0xf8ce39, 0xe49e26, 8, .031, .42],
  gold: [0xffcd48, 0xffe698, 4, .028, .73],
  uranium: [0x73984b, 0xbddb6a, 5, .04, .35],
  aluminium: [0x9caab5, 0xe3edef, 8, .024, .93],
  phosphor: [0xda7435, 0xffab68, 6, .032, .8],
  silicon: [0x655a93, 0xaca5da, 4, .045, .18],
};

export function mineral(a: Atelier, [stone, tip, n, h, cap]: Ore, [x, y, z]: XYZ, size: number) {
  const d = .031 * size, rise = h * size;
  a.drum(stone, [x, y + rise * .35, z], d, rise * .7, d * cap, n);
  a.drum(tip, [x, y + rise * .85, z], d * cap, rise * .3, d * cap * .24, n);
}

export const gasTint = { hydrogen: 0x478bbc, oxygen: 0x46bdb3, deuterium: 0x8c79bc };
export type Gas = keyof typeof gasTint;
