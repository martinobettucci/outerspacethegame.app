/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 */
/** @spec docs/BACKLOG.md#O4-15 | docs/DAT.md §14.55 */
import { ARTIFICIAL_LAND, BUILDINGS, foreignPlot, landPlots, type BuildingKey } from '@atg/shared';
import { landLabels } from '../i18n/landLabels';
import { colonyLabels } from '../i18n/colonyLabels';
import type { Language } from '../i18n/terms';

/** The lots of a colony. The server only records a building on a lot of the
 * grid. A record that says otherwise stands nowhere and takes no lot. */
export const onLot = (tileIndex: number | null, tiles: number): tileIndex is number =>
  tileIndex !== null && tileIndex >= 0 && tileIndex < tiles;

export const occupiedLots = (buildings: readonly { tileIndex: number | null }[], tiles: number) =>
  new Set(buildings.map((b) => b.tileIndex).filter((i) => onLot(i, tiles)));

type Standing = { key?: string; tileIndex: number | null; status?: string; level?: number; upgradeTo?: number | null };
/** The structure on the shore. It takes no plot and there is one at most. */
export const shoreLand = <B extends Standing>(buildings: readonly B[]) =>
  buildings.find((b) => b.key === ARTIFICIAL_LAND && b.tileIndex === null);
/** Every plot of a world, the natural ones first, then the open artificial ones. */
export function allPlots(buildings: readonly Standing[], tiles: number) {
  const land = shoreLand(buildings);
  return tiles + (land ? landPlots({ level: land.level ?? 1, status: land.status ?? 'active', upgradeTo: land.upgradeTo }) : 0);
}
/** Artificial plots without a building, a site or a dismantling. */
export function freeShorePlots(buildings: readonly Standing[], tiles: number) {
  const plots = allPlots(buildings, tiles), taken = occupiedLots(buildings, plots);
  return Array.from({ length: plots - tiles }, (_, i) => tiles + i).filter((i) => !taken.has(i));
}

export type PlotWorld = { tiles: number; buildings: readonly Standing[]; tech?: { foreign?: Partial<Record<BuildingKey, number>> } };
/** The free plots where this design can go: a mine keeps to natural ground, and
 * a design that the DNA lacks keeps to artificial plots. The server decides again. */
export function plotsFor(world: PlotWorld, key: BuildingKey): ReadonlySet<number> {
  if (!BUILDINGS[key].usesTile) return new Set();
  const plots = allPlots(world.buildings, world.tiles), taken = occupiedLots(world.buildings, plots);
  const foreign = world.tech?.foreign?.[key] !== undefined;
  return new Set(Array.from({ length: plots }, (_, i) => i).filter((i) => !taken.has(i)
    && (i < world.tiles ? !foreign : foreignPlot(key))));
}

/** The slot of a building on the map, in the order of `boardPlan`. */
export function slotsOf(buildings: readonly (Standing & { id: string })[], tiles: number) {
  const land = shoreLand(buildings), slots = new Map<string, number>();
  let pier = allPlots(buildings, tiles);
  for (const b of buildings) if (b !== land) slots.set(b.id, b.tileIndex ?? pier++);
  if (land) slots.set(land.id, pier);
  return slots;
}

/** How each slot of the map is called and marked. */
export function slotNames(board: { ground: number; landSlot: number }, tiles: number, lang: Language) {
  const copy = landLabels[lang];
  const read = <R>(i: number, plot: (n: number) => R, shore: (n: number) => R, land: R, pier: (n: number) => R) =>
    i === board.landSlot ? land : i < tiles ? plot(i + 1) : i < board.ground ? shore(i - tiles + 1) : pier(i - board.ground + 1);
  return {
    /** Beside a name, in a plate. */
    site: (i: number) => read(i, (n) => 'Site ' + String(n).padStart(2, '0'), copy.plot, copy.shore,
      (n) => (lang === 'fr' ? 'Ponton ' : 'Pier ') + n),
    /** Before the name of a building, in a button. */
    place: (i: number) => read(i, (n) => `${colonyLabels[lang].tile} ${n}`, copy.plot, copy.shore,
      (n) => (lang === 'fr' ? 'Ponton de service ' : 'Service pier ') + n),
    code: (i: number) => read(i, String, (n) => copy.code + n, copy.code, (n) => 'P' + n),
  };
}
