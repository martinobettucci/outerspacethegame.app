/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/GAME_BOOK.md §§3, 9, 18 | docs/DAT.md §14.183 */
/** One rule for the simulation, the requests, the drawing and the Codex. */
import { BUILDINGS, type BuildingKey } from './buildings.js';
import { isGenericMine } from './genericMine.js';
import { isGenerator } from './skyPower.js';
import type { Climate, PlanetSize } from './types.js';

export const ARTIFICIAL_LAND = 'artificial_land' satisfies BuildingKey;
/** One plot for each level. The size of the world sets the last level. */
export const LAND_LEVEL_BY_SIZE = { s: 1, m: 2, l: 3 } as const satisfies Record<PlanetSize, number>;
/** [TUNE] Fuel cells a game day for each open plot. */
export const LAND_UPKEEP_CELLS = 4;
/** [TUNE] Game hours of upkeep in store before a stopped structure starts again. */
export const LAND_RESTART_HOURS = 1;

export interface LandWorld { size: PlanetSize; climate: Climate; artificial: boolean }
/** The last level this world can carry. Zero where the structure is refused. */
export function landLevelLimit({ size, climate, artificial }: LandWorld): 0 | 1 | 2 | 3 {
  return artificial || climate === 'poison' ? 0 : LAND_LEVEL_BY_SIZE[size];
}

export interface LandSite { level: number; status: string; upgradeTo?: number | null }
/** Plots open now. A level under works keeps the plots it already has. The
 * plot that a dismantling takes away closes at once. */
export function landPlots(land: LandSite | null | undefined): number {
  if (!land || (land.status === 'constructing' && !land.upgradeTo)) return 0;
  return land.status === 'demolishing' ? land.level - 1 : land.level;
}

/** An artificial plot is numbered after the natural ones. */
export const isArtificialPlot = (index: number | null | undefined, tiles: number) =>
  index !== null && index !== undefined && tiles > 0 && index >= tiles;

/** What lies under a plot number, or null when this world has no such plot. */
export function plotGround(index: number, tiles: number, plots: number): 'natural' | 'artificial' | null {
  if (!Number.isInteger(index) || index < 0 || tiles <= 0 || index >= tiles + plots) return null;
  return index < tiles ? 'natural' : 'artificial';
}

const NATURAL: readonly BuildingKey[] = ['mine', 'crystal_extractor'];
export const needsNaturalGround = (key: BuildingKey) => NATURAL.includes(key);
/** Can this design stand on an artificial plot? The only place of a foreign one. */
export const foreignPlot = (key: BuildingKey) => BUILDINGS[key].usesTile && !needsNaturalGround(key);

/** Nobody works here: no shift, no holder, nobody to fight for. */
export const runsAlone = (key: string, recipe?: string | null) =>
  isGenerator(key) || key === ARTIFICIAL_LAND || isGenericMine(key, recipe);

export const landUpkeep = (plots: number) => plots * LAND_UPKEEP_CELLS;

export interface LandPower {
  buildingId: string;
  /** Tonnes of cells a game day at the present number of plots. */
  cells: number;
  /** Did it have power until now? */
  on: boolean;
}
/** Without the wait, a trickle of cells would switch the plots on and off
 * without end. `restartT` is what the store must hold. */
export function landPower({ cells, on }: Pick<LandPower, 'cells' | 'on'>, stockT: number) {
  const restartT = cells * LAND_RESTART_HOURS / 24;
  return { on: on || stockT >= restartT - 1e-9, restartT };
}

/** What the owner reads of the structure. */
export interface LandReading {
  /** The last level for the size of this world. */
  limit: 1 | 2 | 3;
  /** Null while nothing is built or under works. */
  buildingId: string | null;
  plots: number;
  /** Plots with a building, a site or a dismantling on them. */
  used: number;
  powered: boolean;
  /** Start of the present cut. */
  cutAt: string | null;
  /** Fuel cells a game day. */
  upkeepCells: number;
  /** Cells in store that switch it on again. */
  restartCells: number;
  /** End of the cells at the present pace. */
  outAt: string | null;
}

export interface KnownDesign {
  /** Drawn by the seed of this world, or standing on its natural ground. */
  inDna: boolean;
  known: boolean;
  /** Level limit of a design learned from a foreign schema. */
  cap: number | null;
}
/** What reading a schema of this level brings here, or null for nothing new. */
export function schemaGain({ inDna, known, cap }: KnownDesign, level: number): 'learn' | 'raise' | null {
  if (!known) return 'learn';
  return !inDna && level > (cap ?? 0) ? 'raise' : null;
}
