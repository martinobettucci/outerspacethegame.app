/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–5 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P2 “Industry”; docs/GAME_BOOK.md §9; docs/DESIGN_GUIDE.md §3.3/§5.1/§6. */
/**
 * Recettes d'industrie (fongibles) et items dérivés (non fongibles) —
 * DESIGN_GUIDE §6 (v0), COMPLET. Tous les chiffres [TUNE].
 *
 * « Une industrie mint exactement une chose » (canon GB §9) : chaque
 * instance choisit UNE recette à la construction ; changer = retool 24 h.
 */
import type { BuildingKey } from './buildings.js';
import type { ResourceBundle, ResourceId } from './resources.js';

export type RecipeId =
  | 'steel_l'
  | 'steel_h'
  | 'water'
  | 'heavy_water'
  | 'food_1'
  | 'food_2'
  | 'food_3'
  | 'med_1'
  | 'med_2'
  | 'med_3'
  | 'cells_from_hot'
  | 'cells_from_cold'
  | 'cells_from_temperate'
  | 'cells_from_nox'
  | 'mine_extraction'
  | 'crystal_extraction';

export interface RecipeDef {
  id: RecipeId;
  /** Bâtiments capables d'exécuter cette recette. */
  buildings: readonly BuildingKey[];
  /** Entrées consommées par lot. Vide pour l'extraction (gisement). */
  inputs: ResourceBundle;
  /** Sorties produites par lot. Extraction : résolue par le gisement. */
  outputs: ResourceBundle;
  /** Extraction sur gisement (mine / crystal_extractor) ? */
  extraction?: boolean;
}

export const RECIPES: Record<RecipeId, RecipeDef> = {
  mine_extraction: {
    id: 'mine_extraction',
    buildings: ['mine'],
    inputs: {},
    outputs: {},
    extraction: true,
  },
  crystal_extraction: {
    id: 'crystal_extraction',
    buildings: ['crystal_extractor'],
    inputs: {},
    outputs: {},
    extraction: true,
  },
  steel_l: {
    id: 'steel_l',
    buildings: ['smelter'],
    inputs: { ore: 2, carbon: 1 },
    outputs: { steel_l: 1 },
  },
  steel_h: {
    id: 'steel_h',
    buildings: ['smelter'],
    inputs: { ore: 3, uranium: 1 },
    outputs: { steel_h: 1 },
  },
  water: {
    id: 'water',
    buildings: ['waterworks'],
    inputs: { hydrogen: 2, oxygen: 1 },
    outputs: { water: 1 },
  },
  heavy_water: {
    id: 'heavy_water',
    buildings: ['waterworks'],
    inputs: { water: 1, deuterium: 1 },
    outputs: { heavy_water: 1 },
  },
  food_1: {
    id: 'food_1',
    buildings: ['farm'],
    inputs: { carbon: 1, water: 1, phosphor: 1 },
    outputs: { food_1: 1 },
  },
  food_2: {
    id: 'food_2',
    buildings: ['farm'],
    inputs: { carbon: 1, water: 1, sulfur: 1 },
    outputs: { food_2: 1 },
  },
  food_3: {
    id: 'food_3',
    buildings: ['farm'],
    inputs: { carbon: 1, water: 1, silicon: 1 },
    outputs: { food_3: 1 },
  },
  med_1: {
    id: 'med_1',
    buildings: ['lab'],
    inputs: { water: 1, lithium: 1 },
    outputs: { med_1: 1 },
  },
  med_2: {
    id: 'med_2',
    buildings: ['lab'],
    inputs: { water: 1, sulfur: 1 },
    outputs: { med_2: 1 },
  },
  med_3: {
    id: 'med_3',
    buildings: ['lab'],
    inputs: { water: 1, phosphor: 1 },
    outputs: { med_3: 1 },
  },
  // Cellules : 1 cristal + 1 silicium → 2 cellules ; Nox → 4. [TUNE]
  cells_from_hot: {
    id: 'cells_from_hot',
    buildings: ['refinery', 'fuelcell_plant'],
    inputs: { crystal_hot: 1, silicon: 1 },
    outputs: { fuel_cells: 2 },
  },
  cells_from_cold: {
    id: 'cells_from_cold',
    buildings: ['refinery', 'fuelcell_plant'],
    inputs: { crystal_cold: 1, silicon: 1 },
    outputs: { fuel_cells: 2 },
  },
  cells_from_temperate: {
    id: 'cells_from_temperate',
    buildings: ['refinery', 'fuelcell_plant'],
    inputs: { crystal_temperate: 1, silicon: 1 },
    outputs: { fuel_cells: 2 },
  },
  cells_from_nox: {
    id: 'cells_from_nox',
    buildings: ['refinery', 'fuelcell_plant'],
    inputs: { crystal_nox: 1, silicon: 1 },
    outputs: { fuel_cells: 4 },
  },
};

export const ALL_RECIPE_IDS = Object.keys(RECIPES) as RecipeId[];

/** Recettes exécutables par un bâtiment donné. */
export function recipesForBuilding(key: BuildingKey): RecipeDef[] {
  return ALL_RECIPE_IDS.map((id) => RECIPES[id]).filter((r) =>
    r.buildings.includes(key),
  );
}

/** Usure environnementale sans bouclier : 5 % des HP max/jour. [TUNE] DG §8.8 */
export const CLIMATE_WEAR_RATIO_PER_DAY = 0.05;

export const COLONY_MIN_SETTLERS = 200;
/**
 * Provisions d'amorçage du colonisateur. Oxygène ajouté au chunk
 * BA (DG §3.2-v2 b/i) : sur un climat hostile la population respire AU
 * STOCK et l'épuisement est une mort INSTANTANÉE — coloniser hot/cold
 * sans bouteilles serait un suicide immédiat. Quantités mesurées
 * (BALANCE_LOG Round 43) : deux mois de vie pour les 200 premiers colons,
 * et une charge que le stock de départ d'un monde neuf peut payer. The food is
 * counted in the fine food of the humans: staple rations weigh a third more.
 * @spec docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §12 | docs/BALANCE_LOG.md Round 43
 */
export const COLONY_SEED_STOCK: ResourceBundle = {
  food_2: 12,
  water: 12,
  oxygen: 8,
};
export const COLONY_ESTABLISH_HOURS = 72;
