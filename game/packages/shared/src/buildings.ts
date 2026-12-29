/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §5.1 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §13 | docs/DESIGN_GUIDE.md §8.1 | docs/GAME_BOOK.md §12 | docs/MANUAL_PLAN.md §4 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P2 “Building catalog” and “Card hand”; docs/GAME_BOOK.md §9/§25; docs/DESIGN_GUIDE.md §5.1/§6. */
/**
 * Catalogue des bâtiments — DESIGN_GUIDE §5/§5.1/§6 (v0.10), COMPLET (32).
 * Clés = contrat d'assets (`building_{key}_l{n}.gif`).
 *
 * Règles transverses (canon/§6) :
 * - 1 bâtiment = 1 tuile exactement, sauf `probe_pad` et `artificial_land`
 *   (infrastructure, 0 tuile) ; `telescope` est unique et sur tuile depuis la décision
 *   responsable 2026-07-20 ;
 * - 3 niveaux, montée de niveau sur place ;
 * - HP par niveau : 1 500 / 3 000 / 6 000 [round 4b] ;
 * - démolition : remboursement 50 %, tuile libérée, 6 h [TUNE] ;
 * - temps de construction 6 h / 24 h / 72 h par niveau [TUNE]
 *   (ingénieurs −10 %/palier de rareté) ;
 * - placement = 50 % du coût d'unlock sauf mention contraire [TUNE].
 *
 * Coûts de montée de niveau : lorsque le guide les chiffre (depot §3.3b,
 * warehouse §5.1, nœuds de niveau spaceport_l2/shipyard_l3/market_l2/
 * residential_l3), valeurs exactes ; sinon règle générique [TUNE-GAP,
 * proposition en attente d'un tour d'équilibrage, voir TUNE_GAPS] :
 * L2 = 3 × placement, L3 = 6 × placement (ratio du ladder depot).
 */
import type { CostBundle } from './resources.js';
import { PROBE } from './ships.js';
import type { Archetype } from './types.js';

// A full shift in a cutaway. The drawing and the handbook share this scale.
export const ROOM_CREW_STEPS = 6;
/** Days of work at the full pace of the level that fill the glass of a feed, in a room that makes something. */
export const FEED_DAYS = 5; // [TUNE]
export const roomCrewSize = (steps: number, level: number) => steps * (Math.min(3, Math.max(1, level)) + 1);
export const MAX_ROOM_CREW = roomCrewSize(ROOM_CREW_STEPS, 3);
/** People drawn in the homes, by level: the residents, then the crew that serves them (docs/DAT.md §14.187). The drawing and the handbook share them. */
export const HOME_RESIDENTS: readonly [number, number, number] = [9, 13, 17]; // [TUNE]
export const HOME_CREW: readonly [number, number, number] = [3, 5, 7]; // [TUNE]
/** One at least as soon as somebody serves, all of them for a full shift. */
export const homeCrewSize = (steps: number, level: number) =>
  steps > 0 ? Math.max(1, Math.round((HOME_CREW[Math.min(3, Math.max(1, level)) - 1]! * Math.min(steps, ROOM_CREW_STEPS)) / ROOM_CREW_STEPS)) : 0;

export type BuildingKey =
  | 'telescope'
  | 'probe_pad'
  | 'depot'
  | 'warehouse'
  | 'mine'
  | 'farm'
  | 'waterworks'
  | 'smelter'
  | 'crystal_extractor'
  | 'refinery'
  | 'fuelcell_plant'
  | 'spaceport'
  | 'workshop'
  | 'market'
  | 'residential'
  | 'lab'
  | 'clinic'
  | 'obs_station'
  | 'shipyard'
  | 'military_district'
  | 'weapon_foundry'
  | 'research_center'
  | 'diplomatic_district'
  | 'casino'
  | 'commerce_district'
  | 'faction_hq'
  | 'stargate_yard'
  | 'terraformer'
  | 'artificial_planet_yard'
  | 'solar_field'
  | 'wind_turbine'
  | 'artificial_land';

export type Tier = 0 | 1 | 2 | 3 | 4 | 5;

export interface BuildingDef {
  key: BuildingKey;
  tier: Tier;
  /** Politique requise pour la construction (null = masque commun). */
  politics: Archetype | null;
  /** Politique requise à partir d'un niveau donné (ex. market L2+ Mercantile). */
  politicsFromLevel?: { level: 2 | 3; archetype: Archetype };
  /** Consomme une tuile ? (`probe_pad` et `artificial_land` : non — infrastructure). */
  usesTile: boolean;
  /** Coût d'unlock du nœud tech (une fois par planète). [TUNE] */
  unlockCost: CostBundle;
  /** Coût de placement par instance ; défaut = 50 % de l'unlock. [TUNE] */
  placementCost: CostBundle;
  /** Coûts de montée de niveau [L2, L3]. */
  levelUpCost: [CostBundle, CostBundle];
  /** Hours of the works by level, when they are not those of every building. [TUNE] */
  buildHoursByLevel?: readonly [number, number, number];
  /** Nombre maximal d'instances par planète (telescope/clinic : 1). */
  maxInstances?: number;
  /**
   * Débit industriel par niveau (lots/jour × E) — uniquement pour les
   * bâtiments-industrie à recette (DG §6). [TUNE]
   */
  batchesPerDayByLevel?: [number, number, number];
  /** Description structurée des effets par niveau (source UI + moteur). */
  effects: string;
}

/** HP des bâtiments par niveau [round 4b ×10]. */
export const BUILDING_HP_BY_LEVEL = [1_500, 3_000, 6_000] as const;

/** Temps de construction par niveau (heures). [TUNE] DG §6 */
export const BUILD_HOURS_BY_LEVEL = [6, 24, 72] as const;

/** Démolition : part remboursée et durée (heures). [TUNE] DG §6 */
export const DEMOLISH_REFUND_RATIO = 0.5;
export const DEMOLISH_HOURS = 6;

/** Rééquipage d'une industrie : « re-targeting = 24 h retool ». [TUNE] */
export const RETOOL_HOURS = 24;
/** Gouvernance Industrialist : retool INSTANTANÉ, ≤ 1 switch par 24 h
 * (DG §4.1) — au-delà de la fenêtre, le retool standard s'applique
 * [TUNE-v1 interp]. */
export const INSTANT_RETOOL_WINDOW_HOURS = 24;

/** Earliest real millisecond at which this world can change a building
 * immediately. Only an all-industrialist government has a window. */
export function nextInstantRetoolMs(lastMs: number | null, timeScale: number, nowMs: number): number {
  if (lastMs === null) return nowMs;
  const windowMs = Math.ceil(INSTANT_RETOOL_WINDOW_HOURS * 3_600_000 / timeScale);
  return Math.max(nowMs, lastMs + windowMs);
}

const half = (b: CostBundle): CostBundle =>
  Object.fromEntries(
    Object.entries(b).map(([k, v]) => [k, Math.ceil((v as number) / 2)]),
  ) as CostBundle;

const times = (b: CostBundle, f: number): CostBundle =>
  Object.fromEntries(
    Object.entries(b).map(([k, v]) => [k, Math.ceil((v as number) * f)]),
  ) as CostBundle;

/** Règle générique de montée de niveau [TUNE-GAP] : ×3 / ×6 du placement. */
const genericLevelUp = (
  placement: CostBundle,
): [CostBundle, CostBundle] => [times(placement, 3), times(placement, 6)];

function def(
  d: Omit<BuildingDef, 'placementCost' | 'levelUpCost'> & {
    placementCost?: CostBundle;
    levelUpCost?: [CostBundle, CostBundle];
  },
): BuildingDef {
  const placementCost = d.placementCost ?? half(d.unlockCost);
  return {
    ...d,
    placementCost,
    levelUpCost: d.levelUpCost ?? genericLevelUp(placementCost),
  };
}

export const BUILDINGS: Record<BuildingKey, BuildingDef> = {
  telescope: def({
    key: 'telescope',
    tier: 0,
    politics: null,
    usesTile: true,
    unlockCost: { ore: 20, silicon: 10 },
    maxInstances: 1,
    effects: 'scope +200 pc/level; max 1 instance; exactly 1 tile',
  }),
  probe_pad: def({
    key: 'probe_pad',
    tier: 0,
    politics: null,
    usesTile: false,
    unlockCost: { ore: 15, carbon: 10 },
    // @spec docs/BACKLOG.md#O5-25 | docs/DESIGN_GUIDE.md §3.4.1/§6
    maxInstances: 1,
    effects: `builds probes, ${PROBE.startsPerDay.pad.join('/')} starts a day by level; one per planet; no tile`,
  }),
  depot: def({
    key: 'depot',
    tier: 0,
    politics: null,
    usesTile: true,
    unlockCost: { ore: 10 },
    placementCost: { ore: 10 },
    // Ladder exact §3.3b : L2 30 ore + 10 steelL ; L3 60 ore + 30 steelL.
    levelUpCost: [
      { ore: 30, steel_l: 10 },
      { ore: 60, steel_l: 30 },
    ],
    effects: '+200/400/600 T fungible storage',
  }),
  warehouse: def({
    key: 'warehouse',
    tier: 1,
    politics: null,
    usesTile: true,
    // §5.1 : unlock 40 ore + 20 steelL ; L2 80+40 ; L3 160+80 [TUNE].
    unlockCost: { ore: 40, steel_l: 20 },
    levelUpCost: [
      { ore: 80, steel_l: 40 },
      { ore: 160, steel_l: 80 },
    ],
    effects:
      'vehicle+item reserve: L1 = 2 L / 4 M / 6 S vehicles + 50 items; L2 ×2, L3 ×3; allied parking configurable; contents consume nothing',
  }),
  mine: def({
    key: 'mine',
    tier: 0,
    politics: null,
    usesTile: true,
    unlockCost: { ore: 15 },
    batchesPerDayByLevel: [10, 20, 40],
    effects: 'basic deposit extraction 10/20/40 T/day × E; max 1 extractor per deposit',
  }),
  farm: def({
    key: 'farm',
    tier: 1,
    politics: null,
    usesTile: true,
    unlockCost: { carbon: 15, hydrogen: 5 },
    batchesPerDayByLevel: [10, 20, 40],
    effects: 'food 10/20/40 batches/day × E, up to 1/2/3 foods side by side',
  }),
  waterworks: def({
    key: 'waterworks',
    tier: 1,
    politics: null,
    usesTile: true,
    unlockCost: { ore: 15, hydrogen: 5 },
    batchesPerDayByLevel: [10, 20, 40],
    effects: 'water 10/20/40 batches/day × E (one recipe per instance)',
  }),
  smelter: def({
    key: 'smelter',
    tier: 1,
    politics: null,
    usesTile: true,
    unlockCost: { ore: 30, uranium: 5 },
    batchesPerDayByLevel: [10, 20, 40],
    effects: 'steel (L/H) 10/20/40 batches/day × E (one recipe per instance)',
  }),
  crystal_extractor: def({
    key: 'crystal_extractor',
    tier: 1,
    politics: null,
    usesTile: true,
    unlockCost: { ore: 25, lithium: 10 },
    batchesPerDayByLevel: [8, 16, 32],
    effects: 'climate crystal 8/16/32 T/day × E; max 1 extractor per deposit',
  }),
  refinery: def({
    key: 'refinery',
    tier: 1,
    politics: null,
    usesTile: true,
    unlockCost: { ore: 60, steel_l: 20 },
    batchesPerDayByLevel: [20, 40, 80],
    effects: 'fuel cells 20/40/80 batches/day × E (crystals → cells)',
  }),
  fuelcell_plant: def({
    key: 'fuelcell_plant',
    tier: 2,
    politics: null,
    usesTile: true,
    // « 20 crystal » : cristal climatique de la planète [TUNE interp].
    unlockCost: { ore: 120, steel_l: 40, crystal_any: 20 },
    batchesPerDayByLevel: [40, 80, 160],
    effects:
      'dedicated cells line 40/80/160 batches/day × E (2× same-level refinery); recipe yields unchanged',
  }),
  spaceport: def({
    key: 'spaceport',
    tier: 1,
    politics: null,
    usesTile: true,
    unlockCost: { ore: 40, steel_l: 20 },
    // Nœuds de niveau : L2 = spaceport_l2 (T2, 120 ore + 60 steelL) ;
    // L3 [TUNE-GAP] : 240 ore + 120 steelL (double de L2).
    levelUpCost: [
      { ore: 120, steel_l: 60 },
      { ore: 240, steel_l: 120 },
    ],
    effects:
      'docks cumulative: L1 = 2 S; L2 = +2 M; L3 = +2 L; dock accepts hulls ≤ its size; docks = max simultaneous grounded visitors, reservable',
  }),
  workshop: def({
    key: 'workshop',
    maxInstances: 1,
    tier: 1,
    politics: null,
    usesTile: true,
    unlockCost: { ore: 30, silicon: 10 },
    effects:
      'repairs hulls and crafts accessories at L2+ · colonizers are made at spaceports',
  }),
  market: def({
    key: 'market',
    tier: 1,
    politics: null,
    politicsFromLevel: { level: 2, archetype: 'mercantile' },
    usesTile: true,
    unlockCost: { ore: 25, carbon: 10 },
    // market_l2 (T2 Mercantile) : 100 ore + 40 carbon + 25 cells ;
    // market L3 [TUNE-GAP] : 200 ore + 80 carbon + 50 cells.
    levelUpCost: [
      { ore: 100, carbon: 40, fuel_cells: 25 },
      { ore: 200, carbon: 80, fuel_cells: 50 },
    ],
    effects:
      'trade slots = level (1/2/3); L1 fixed-rate; L2 AMM pools + auctions; L3 LP fee 25→20 bp',
  }),
  residential: def({
    key: 'residential',
    maxInstances: 1,
    tier: 1,
    politics: null,
    politicsFromLevel: { level: 2, archetype: 'civic' },
    usesTile: true,
    unlockCost: { ore: 20, carbon: 20 },
    // residential_l3 (T3 Civic) : 150 ore + 150 carbon + 50 cells ;
    // L2 [TUNE-GAP] : règle générique.
    levelUpCost: [
      { ore: 30, carbon: 30 },
      { ore: 150, carbon: 150, fuel_cells: 50 },
    ],
    effects:
      'births 0.12/0.18/0.24 per active adult per day at L1/L2/L3; no births without it',
  }),
  lab: def({
    key: 'lab',
    maxInstances: 1,
    tier: 2,
    politics: null,
    usesTile: true,
    unlockCost: { ore: 80, silicon: 30, lithium: 10 },
    batchesPerDayByLevel: [10, 20, 40],
    effects: 'medicines 10/20/40 batches/day × E (one recipe per instance)',
  }),
  clinic: def({
    key: 'clinic',
    tier: 2,
    politics: null,
    usesTile: true,
    // [TUNE-v1] Le coût d'accès lie la clinique à la filière du lab ; la
    // population (pas le bâtiment) brûle ensuite la médecine optionnelle.
    // Placement = moitié arrondie comme le reste du catalogue.
    unlockCost: { ore: 80, silicon: 30, med_1: 10 },
    // Les réductions ne se cumulent pas : une seule clinique, dont le
    // niveau porte l'effet planétaire complet (DG §3.2-v2 h).
    maxInstances: 1,
    effects:
      'illness index reduction −0.10/−0.20/−0.35 by level (floor 0); one clinic per planet',
  }),
  obs_station: def({
    key: 'obs_station',
    maxInstances: 1,
    tier: 2,
    politics: null,
    usesTile: true,
    unlockCost: { ore: 60, silicon: 40 },
    effects: 'ground OBS umbrella radius 5/8/12 pc',
  }),
  shipyard: def({
    key: 'shipyard',
    tier: 2,
    politics: null,
    politicsFromLevel: { level: 3, archetype: 'industrialist' },
    usesTile: true,
    // @spec docs/BACKLOG.md#O6-49 : prix mesuré, moitié de l'ancien (BALANCE_LOG Round 43).
    unlockCost: { ore: 75, steel_l: 40, fuel_cells: 10 },
    // shipyard_l3 (T3 Industrialist) : 400 steelL + 100 steelH + 50 cells ;
    // L2 [TUNE-GAP] : règle générique.
    levelUpCost: [
      { ore: 225, steel_l: 120, fuel_cells: 30 },
      { steel_l: 400, steel_h: 100, fuel_cells: 50 },
    ],
    effects:
      'L1 builds S+M hulls; L2 bulk M (−25% cost); L3 builds L hulls (Industrialist)',
  }),
  military_district: def({
    key: 'military_district',
    tier: 3,
    politics: 'militarist',
    usesTile: true,
    unlockCost: { ore: 300, steel_h: 150, fuel_cells: 100 },
    effects:
      'enables conquest ops; garrison cap +50%/level; unit production 1 unit / 48·24·12 h × E by level (one queue; mints unit levels ≤ district level; per-unit cost paid at queue time)',
  }),
  weapon_foundry: def({
    key: 'weapon_foundry',
    tier: 3,
    politics: 'militarist',
    usesTile: true,
    unlockCost: { steel_h: 250, fuel_cells: 150, gold: 20 },
    effects: 'continuous derived-item mint: 1 item / 168·84·42 h × E',
  }),
  research_center: def({
    key: 'research_center',
    maxInstances: 1,
    tier: 3,
    politics: 'scientific',
    usesTile: true,
    unlockCost: { ore: 300, silicon: 200, fuel_cells: 100 },
    effects:
      'unlock costs −10%/level; discounts multiply, best scientist only, total capped −50%',
  }),
  diplomatic_district: def({
    key: 'diplomatic_district',
    maxInstances: 1,
    tier: 3,
    politics: 'diplomatic',
    usesTile: true,
    unlockCost: { ore: 250, steel_l: 100, fuel_cells: 100, gold: 20 },
    effects:
      'ping quota +10/day/level; share-grant slots +2/level; L3 required for sanctuary activation (earned status)',
  }),
  casino: def({
    key: 'casino',
    maxInstances: 1,
    tier: 3,
    politics: 'mercantile',
    usesTile: true,
    unlockCost: { ore: 200, steel_l: 100, fuel_cells: 150, gold: 30 },
    effects: 'house-cut income +5% RELATIVE/level (never percentage points)',
  }),
  commerce_district: def({
    key: 'commerce_district',
    maxInstances: 1,
    tier: 3,
    politics: 'mercantile',
    usesTile: true,
    unlockCost: { ore: 250, steel_l: 150, fuel_cells: 100 },
    effects: 'market daily limits +50%/level',
  }),
  faction_hq: def({
    key: 'faction_hq',
    maxInstances: 1,
    tier: 3,
    politics: 'diplomatic',
    usesTile: true,
    unlockCost: { ore: 300, steel_l: 150, fuel_cells: 100 },
    effects: 'faction charter/moderation seat; banner broadcast',
  }),
  stargate_yard: def({
    key: 'stargate_yard',
    maxInstances: 1,
    tier: 4,
    politics: null,
    usesTile: true,
    unlockCost: { steel_h: 1_000, fuel_cells: 500, crystal_any: 200 },
    effects: 'builds stargates, 1 at a time per yard level',
  }),
  terraformer: def({
    key: 'terraformer',
    maxInstances: 1,
    tier: 4,
    politics: 'civic',
    usesTile: true,
    unlockCost: { steel_h: 2_000, fuel_cells: 1_500, crystal_any: 500 },
    effects: 'one permanent quality grade after commissioning · research consumes stored colonizers',
  }),
  artificial_planet_yard: def({
    key: 'artificial_planet_yard',
    maxInstances: 1,
    tier: 5,
    politics: 'industrialist',
    usesTile: true,
    unlockCost: { steel_h: 5_000, fuel_cells: 3_000, crystal_any: 1_000 },
    effects: 'builds artificial planets',
  }),
  solar_field: def({
    key: 'solar_field', tier: 0, politics: null, usesTile: true, maxInstances: 1,
    unlockCost: { ore: 8, silicon: 4 },
    effects: 'a few fuel cells from sunlight, less under clouds. One per planet, no crew',
  }),
  wind_turbine: def({
    key: 'wind_turbine', tier: 0, politics: null, usesTile: true, maxInstances: 1,
    unlockCost: { ore: 6, carbon: 2 },
    effects: 'a few fuel cells from the wind. One per planet with weather, no crew',
  }),
  // The study is paid at once: it fits the 800 T store of a small world.
  artificial_land: def({
    key: 'artificial_land', tier: 4, politics: null, usesTile: false, maxInstances: 1,
    unlockCost: { steel_h: 500, fuel_cells: 250, gold: 20 },
    placementCost: { steel_h: 1_000, fuel_cells: 500, gold: 40 },
    levelUpCost: [
      { steel_h: 1_500, fuel_cells: 750, gold: 60 },
      { steel_h: 2_000, fuel_cells: 1_000, gold: 80 },
    ],
    buildHoursByLevel: [96, 144, 192],
    effects: 'one per planet, no crew',
  }),
};

/** Normal hours of the works that open this level. */
export const buildHours = (key: string | null | undefined, level: number): number =>
  (BUILDINGS[key as BuildingKey]?.buildHoursByLevel ?? BUILD_HOURS_BY_LEVEL)[level - 1] ?? BUILD_HOURS_BY_LEVEL[0];

export const ALL_BUILDING_KEYS = Object.keys(BUILDINGS) as BuildingKey[];

/**
 * Écarts [TUNE-GAP] assumés et visibles (règle de complétude CLAUDE.md) :
 * valeurs non chiffrées par le guide, proposées ici, à passer en tour
 * d'équilibrage avant d'être considérées fiables.
 */
export const TUNE_GAPS: readonly string[] = [
  'levelUpCost générique L2=3×/L3=6× placement (ratio ladder depot) pour les bâtiments sans coût de niveau chiffré',
  'spaceport L3 : 240 ore + 120 steelL (double du nœud L2 chiffré)',
  'market L3 : 200 ore + 80 carbon + 50 cells (double du nœud L2 chiffré)',
  'shipyard L2 : règle générique (seul L3 est chiffré par le guide)',
  'residential L2 : règle générique (seul L3 est chiffré par le guide)',
  'clinic : unlock 80 ore + 30 silicon + 10 med_1, max 1 instance ; placement et niveaux suivent les règles génériques',
];
