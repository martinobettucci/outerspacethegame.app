/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DAT.md §14.139 */
/** @spec docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/GAME_BOOK.md §18 | docs/DESIGN_GUIDE.md §5 | docs/DAT.md §14.112 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–5 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P2 “Tech tree runtime”; docs/GAME_BOOK.md §18; docs/DESIGN_GUIDE.md §5. */
/**
 * Arbre technologique — GAMEBOOK §18, DESIGN_GUIDE §5 (v0.9.2).
 *
 * UN DAG global ; chaque planète en voit un sous-ensemble déterministe
 * (masque de seed). Le contenu du graphe (prérequis exacts) n'était pas
 * chiffré par le guide (« model exists; content does not », GB §27.B) :
 * les arêtes marquées [TUNE-GAP] ci-dessous sont des propositions,
 * listées dans TECH_TUNE_GAPS et en attente d'un tour d'équilibrage.
 *
 * Canon intangible : telescope, probe_pad, depot, mine, solar_field, wind_turbine, artificial_land, colony_program ET
 * spaceport ne sont JAMAIS masqués par le seed (garantie du démarrage,
 * GB §18/§19 ; spaceport ajouté par la réforme colonisation anti-soft-lock,
 * décision responsable 2026-07-24 — tout monde possédable peut toujours
 * poser un spaceport L1 : il embarque les settlers ET fabrique le
 * colonisateur, GB §19.3). Le spaceport reste DEPTH-CAPPÉ normalement
 * (les T0 et colony_program gardent L3 garanti,
 * cf. NEVER_CAPPED) : L1 est garanti, L2/L3 restent une chance de seed.
 */
import { BUILDINGS, type BuildingKey } from './buildings.js';
import { PREFABRICATION } from './constructionPace.js';
import { GEAR } from './items.js';
import type { CostBundle } from './resources.js';
import { SeededStream } from './rng.js';
import type { Archetype } from './types.js';
import { UNITS, type UnitKey } from './units.js';

export type UnitCardKey = `unit_${UnitKey}`;

/** Every accessory that a world draws and studies (GEAR_CATALOG §4.2). The
 * colonizer, the metamorphic hull and the harvest rig are absent: they are
 * always available. A test compares the list with the catalogue both ways. */
const DRAWN_ACCESSORIES = [
  'advanced_refueling_system', 'junk_collector', 'claim_rig', 'electrolyzer', 'electrolyzer_l2',
  'cell_decompressor', 'vivarium', 'heat_recycler', 'cryo_larder', 'docking_clamps', 'signal_mirror',
  'survey_suite', 'ballast_shielding', 'flare_dampers', 'trim_vanes', 'berth_module', 'course_optimizer',
  'cargo_netting', 'mooring_winch', 'bilge_purifier', 'stargate_caller', 'salvage_grapnel', 'haggler_matrix',
  'ore_hopper', 'solar_sails', 'escape_thrusters', 'gyro_stabilizers', 'cell_cracker', 'arc_furnace',
  'med_synth', 'fab_bay', 'electrolysis_vat', 'hydroponic_run', 'smelting_run', 'apothecary_still',
  'salvo_router', 'repair_cassette', 'hull_patch_kit', 'ram_scoop', 'gravity_sling', 'jump_primer',
  'kedge_winch', 'deep_scan_pulse', 'cryo_stasis_pod', 'beacon_transponder', 'probe_cradle',
] as const;
export type AccessoryNodeKey = `gear_${(typeof DRAWN_ACCESSORIES)[number]}`;
export const ACCESSORY_NODES = DRAWN_ACCESSORIES.map((key) => `gear_${key}` as const) satisfies AccessoryNodeKey[];

export type TechNodeKey = BuildingKey | UnitCardKey | 'colony_program' | AccessoryNodeKey | typeof PREFABRICATION[number];

export interface TechNodeDef {
  key: TechNodeKey;
  kind: 'building' | 'unit_card' | 'program' | 'accessory' | 'study';
  tier: 0 | 1 | 2 | 3 | 4 | 5;
  /** Prérequis (arêtes du DAG). */
  prerequisites: readonly TechNodeKey[];
  /** Politique de production requise (null = masque commun). */
  politics: Archetype | null;
  /** Jamais masqué par le seed (canon). */
  neverMasked: boolean;
  unlockCost: CostBundle;
}

const b = (key: BuildingKey, prerequisites: readonly TechNodeKey[]): TechNodeDef => ({
  key,
  kind: 'building',
  tier: BUILDINGS[key].tier,
  prerequisites,
  politics: BUILDINGS[key].politics,
  neverMasked: ['telescope', 'probe_pad', 'depot', 'mine', 'spaceport', 'solar_field', 'wind_turbine', 'artificial_land'].includes(key),
  unlockCost: BUILDINGS[key].unlockCost,
});

/** A missing starter production line is made researchable after normal pruning. */
export const STARTER_INDUSTRY: readonly BuildingKey[] = [
  'farm', 'waterworks', 'smelter', 'crystal_extractor', 'refinery', 'warehouse', 'shipyard',
];

/**
 * Nœuds jamais-masqués QUI gardent AUSSI un plafond de profondeur L3 garanti
 * (les T0 originels + colony_program). Le spaceport est jamais-masqué (toujours
 * disponible, réforme 2026-07-24) mais NON dans ce set : son plafond reste
 * roulé — L1 garanti, L2/L3 = chance de seed (GB §19.3). [TUNE]
 */
const NEVER_CAPPED = new Set<TechNodeKey>([
  'telescope',
  'probe_pad',
  'depot',
  'mine',
  'solar_field',
  'wind_turbine',
  // The size of the world caps it, never the seed.
  'artificial_land',
  'colony_program',
]);

const u = (
  key: UnitKey,
  tier: 2 | 3,
  prerequisites: readonly TechNodeKey[],
): TechNodeDef => ({
  key: `unit_${key}`,
  kind: 'unit_card',
  tier,
  prerequisites,
  politics: 'militarist',
  neverMasked: false,
  unlockCost: UNITS[key].cardUnlockCost,
});

/** Copies whose materials pay for one study: the ratio of the buildings. [TUNE] */
export const ACCESSORY_STUDY_COPIES = 2;

const a = (key: AccessoryNodeKey): [AccessoryNodeKey, TechNodeDef] => {
  const { fabricator, fabricationCost } = GEAR[technologySubject(key)]!;
  return [key, {
    key,
    kind: 'accessory',
    tier: Math.min(5, BUILDINGS[fabricator].tier + 1) as TechNodeDef['tier'],
    prerequisites: [fabricator],
    // The host carries the politics and must be learned first.
    politics: null,
    neverMasked: false,
    unlockCost: Object.fromEntries(
      Object.entries(fabricationCost).map(([resource, amount]) => [resource, amount! * ACCESSORY_STUDY_COPIES]),
    ),
  }];
};

/** The catalogue name of a building, unit, programme, study or item. */
export function technologySubject(node: string): string {
  return node.replace(/^(unit|gear)_/, '');
}

/** The study that an item needs, its enhanced grade included. Null when the
 * item is always available, an upgrade or a printed plan. */
export function accessoryNode(itemKey: string): AccessoryNodeKey | null {
  const node = `gear_${itemKey.replace(/_enhanced$/, '')}`;
  return ACCESSORY_NODES.find((key) => key === node) ?? null;
}

export const TECH_NODES: Record<TechNodeKey, TechNodeDef> = {
  // T0 — universels, sans prérequis.
  telescope: b('telescope', []),
  probe_pad: b('probe_pad', []),
  depot: b('depot', []),
  mine: b('mine', []),
  // T1 — masque commun. Arêtes §5 ; warehouse←depot [TUNE-GAP].
  spaceport: b('spaceport', ['depot']),
  workshop: b('workshop', ['mine']),
  market: b('market', ['depot']),
  residential: b('residential', ['depot']),
  farm: b('farm', []),
  waterworks: b('waterworks', []),
  smelter: b('smelter', ['mine']),
  prefabrication_1: { key: 'prefabrication_1', kind: 'study', tier: 2, prerequisites: ['smelter'],
    politics: null, neverMasked: false, unlockCost: { ore: 24, steel_l: 8 } },
  prefabrication_2: { key: 'prefabrication_2', kind: 'study', tier: 3, prerequisites: ['prefabrication_1'],
    politics: null, neverMasked: false, unlockCost: { ore: 60, steel_l: 20, silicon: 10 } },
  prefabrication_3: { key: 'prefabrication_3', kind: 'study', tier: 4, prerequisites: ['prefabrication_2'],
    politics: null, neverMasked: false, unlockCost: { ore: 120, steel_l: 40, silicon: 20 } },
  crystal_extractor: b('crystal_extractor', ['mine']),
  refinery: b('refinery', ['crystal_extractor']),
  warehouse: b('warehouse', ['depot']),
  // T2 — arêtes [TUNE-GAP] : lab←waterworks, clinic←lab,
  // obs_station←telescope, shipyard←spaceport.
  lab: b('lab', ['waterworks']),
  clinic: b('clinic', ['lab']),
  obs_station: b('obs_station', ['telescope']),
  shipyard: b('shipyard', ['spaceport']),
  fuelcell_plant: b('fuelcell_plant', ['refinery']),
  unit_turret_light: u('turret_light', 2, ['workshop']),
  // T3 — arêtes [TUNE-GAP] sauf mention §5.
  military_district: b('military_district', ['spaceport']),
  weapon_foundry: b('weapon_foundry', ['military_district']),
  research_center: b('research_center', ['lab']),
  diplomatic_district: b('diplomatic_district', ['market']),
  casino: b('casino', ['market']),
  commerce_district: b('commerce_district', ['market']),
  faction_hq: b('faction_hq', ['diplomatic_district']),
  unit_tank_ground: u('tank_ground', 3, ['unit_turret_light']),
  unit_tank_antiair: u('tank_antiair', 3, ['unit_turret_light']),
  unit_turret_heavy: u('turret_heavy', 3, ['military_district']),
  unit_cannon: u('cannon', 3, ['military_district']),
  unit_tank_combined: u('tank_combined', 3, ['military_district']),
  colony_program: {
    key: 'colony_program',
    kind: 'program',
    tier: 3,
    // Sans prérequis : l'expansion libre n'est jamais verrouillée (v0.2).
    prerequisites: [],
    politics: null,
    neverMasked: true,
    unlockCost: { ore: 100, steel_l: 50, fuel_cells: 25 },
  },
  // T4 / T5 — arêtes [TUNE-GAP].
  stargate_yard: b('stargate_yard', ['shipyard']),
  terraformer: b('terraformer', ['lab']),
  artificial_planet_yard: b('artificial_planet_yard', ['stargate_yard']),
  // Append after existing draws. Inserting a T0 above would reroll every later study.
  solar_field: b('solar_field', []),
  wind_turbine: b('wind_turbine', []),
  artificial_land: b('artificial_land', []),
  ...(Object.fromEntries(ACCESSORY_NODES.map(a)) as Record<AccessoryNodeKey, TechNodeDef>),
};

export const ALL_TECH_KEYS = Object.keys(TECH_NODES) as TechNodeKey[];

/**
 * Savoir de départ du starter (GB §19 « starter knowledge », décision
 * responsable 2026-07-19) : les bâtiments T0 jamais-masqués naissent
 * DÉBLOQUÉS sur la planète starter — la pose reste payante. Sans cela,
 * dépenser la dotation avant l'unlock de la mine (ouverture télescope
 * d'abord, parfaitement naturelle) laissait le compte sans AUCUN revenu
 * ni rattrapage : softlock définitif. colony_program reste un unlock
 * payant (objectif de milieu de partie, tier 3).
 */
export const STARTER_PRE_UNLOCKED: readonly TechNodeKey[] = [
  'telescope',
  'probe_pad',
  'depot',
  'mine',
  'solar_field',
  'wind_turbine',
];

/** Probabilité de conservation d'une branche par palier. [TUNE] DG §5 */
export const SEED_KEEP_PROBABILITY: Record<number, number> = {
  0: 1,
  1: 0.95,
  2: 0.8,
  3: 0.55,
  4: 0.3,
  5: 0.12,
};

/**
 * Poids du plafond de profondeur (niveau max du bâtiment) roulé par
 * branche conservée : L3 50 % / L2 30 % / L1 20 %. [TUNE-GAP]
 */
export const DEPTH_CAP_WEIGHTS = [0.2, 0.3, 0.5] as const;

/**
 * ADN enrichi des mondes bonus (DG §2.2b, directive responsable
 * 2026-07-20). Uplift de la probabilité de conservation par palier :
 * p → p + K·ρ·(1−p) ; uplift du plafond de profondeur : +1 (max 3) avec
 * probabilité BASE + SLOPE·ρ, tiré d'un flux SÉPARÉ (`tech-dna-bonus`)
 * consommé uniquement quand ρ > 0 — l'ADN des mondes standards reste
 * identique octet pour octet. [TUNE]
 */
export const DNA_BONUS_KEEP_FACTOR = 0.6;
export const DNA_BONUS_CAP_BASE = 0.3;
export const DNA_BONUS_CAP_SLOPE = 0.5;

export interface PlanetTechAvailability {
  /** Nœud présent dans l'ADN tech de la planète ? */
  available: Set<TechNodeKey>;
  /** Niveau max constructible par bâtiment (plafond de profondeur). */
  maxLevel: Map<TechNodeKey, 1 | 2 | 3>;
  /** Accessories the seed teaches, whether or not their host is in the DNA
   * or can reach the level they ask for. */
  drawn: ReadonlySet<AccessoryNodeKey>;
}

/** The smelter branch carries all three successive studies. No extra draw
 * moves any other node. Also applies after adding a standing smelter. */
export function withPrefabrication(availability: PlanetTechAvailability): PlanetTechAvailability {
  if (availability.available.has('smelter')) for (const key of PREFABRICATION) {
    availability.available.add(key);
    availability.maxLevel.set(key, 1);
  }
  return availability;
}

/** An accessory has no levels: its host caps the enhanced grade. It can be
 * learned once its host, in the DNA or standing on the world, can reach the
 * level the item asks for, so call this again after adding or raising a host. */
export function withLearnableAccessories(availability: PlanetTechAvailability): PlanetTechAvailability {
  for (const key of availability.drawn) {
    const level = GEAR[technologySubject(key)]!.fabricatorMinLevel ?? 1;
    if (TECH_NODES[key].prerequisites.every((host) => (availability.maxLevel.get(host) ?? 0) >= level)) {
      availability.available.add(key);
      availability.maxLevel.set(key, 1);
    }
  }
  return availability;
}

/**
 * Masque d'ADN tech d'une planète — fonction pure de (DAG, seed), jamais
 * stockée (canon GB §18). Un nœud dont un prérequis est masqué est
 * inatteignable même s'il est lui-même conservé (cohérence du DAG).
 *
 * `richness` (∈ [0, 1], DG §2.2b) : enrichissement d'ADN des mondes bonus.
 * À 0 (défaut), le chemin est STRICTEMENT identique à l'historique — aucun
 * tirage supplémentaire, mêmes seuils. À ρ > 0, les seuils de conservation
 * montent (superset garanti pour un même seed) et les plafonds gagnent +1
 * avec probabilité croissante via le flux séparé `tech-dna-bonus`.
 */
export function planetTechAvailability(
  seed: string,
  richness = 0,
): PlanetTechAvailability {
  const stream = new SeededStream(seed, 'tech-dna');
  const bonus =
    richness > 0 ? new SeededStream(seed, 'tech-dna-bonus') : null;
  const kept = new Set<TechNodeKey>();
  const maxLevel = new Map<TechNodeKey, 1 | 2 | 3>();
  // Ordre stable = ordre de déclaration (déterministe).
  const chance = (tier: number) => {
    const p0 = SEED_KEEP_PROBABILITY[tier] ?? 1;
    return bonus !== null ? p0 + DNA_BONUS_KEEP_FACTOR * richness * (1 - p0) : p0;
  };
  for (const key of ALL_TECH_KEYS) {
    const node = TECH_NODES[key];
    if (node.kind === 'accessory' || node.kind === 'study') continue; // resolved after pruning
    const roll = stream.float(); // consommé pour CHAQUE nœud (stabilité)
    const capRoll = stream.weighted(DEPTH_CAP_WEIGHTS);
    // Flux bonus : UN tirage par nœud, conservé ou non (stabilité du flux
    // indépendante du keep-set).
    const capUplift =
      bonus !== null &&
      bonus.float() < DNA_BONUS_CAP_BASE + DNA_BONUS_CAP_SLOPE * richness;
    if (node.neverMasked || roll < chance(node.tier)) {
      kept.add(key);
      const guaranteedL3 = NEVER_CAPPED.has(key);
      const base = guaranteedL3 ? 3 : capRoll + 1;
      maxLevel.set(
        key,
        Math.min(3, base + (capUplift && !guaranteedL3 ? 1 : 0)) as
          | 1
          | 2
          | 3,
      );
    }
  }
  // Élagage : un nœud sans chemin complet de prérequis disponibles est retiré.
  let changed = true;
  while (changed) {
    changed = false;
    for (const key of [...kept]) {
      if (
        TECH_NODES[key].prerequisites.some((p) => !kept.has(p))
      ) {
        kept.delete(key);
        maxLevel.delete(key);
        changed = true;
      }
    }
  }
  // Match the generator's natural planet kind before any player-supplied
  // suffix. A wild world with ":starter:" in its founder's email stays wild.
  if (/:(starter|wild|bonus):/.exec(seed)?.[1] === 'starter') {
    for (const key of STARTER_INDUSTRY) {
      if (kept.has(key)) continue;
      kept.add(key);
      maxLevel.set(key, 1);
    }
  }
  // One stream per accessory: an addition to the catalogue moves no other draw.
  const drawn = new Set(ACCESSORY_NODES.filter(
    (key) => new SeededStream(seed, `tech-dna:${key}`).float() < chance(TECH_NODES[key].tier),
  ));
  return withPrefabrication(withLearnableAccessories({ available: kept, maxLevel, drawn }));
}

/* ------------------------------------------------------------------ */
/* Masques de gouvernance — DG §4.1                                    */
/* ------------------------------------------------------------------ */

/**
 * Un archétype autorise-t-il ce nœud ?
 * Nœud commun (politics null) : toujours. Nœud politisé : seulement le
 * même archétype. (La colonne « denies » de §4.1 est portée par le champ
 * politics des nœuds — chaque nœud sensible est mono-politique en v0.)
 */
export function archetypeAllows(
  archetype: Archetype,
  node: TechNodeKey,
): boolean {
  const politics = TECH_NODES[node].politics;
  return politics === null || politics === archetype;
}

/**
 * Masque effectif d'une planète = intersection des masques de tous les
 * gouverneurs présents (canon GB §11). Sans gouverneur ni vaisseau
 * personnel : masque commun uniquement.
 */
export function effectiveMask(governorArchetypes: readonly Archetype[]): Set<TechNodeKey> {
  const out = new Set<TechNodeKey>();
  for (const key of ALL_TECH_KEYS) {
    if (governorArchetypes.length === 0) {
      if (TECH_NODES[key].politics === null) out.add(key);
    } else if (governorArchetypes.every((a) => archetypeAllows(a, key))) {
      out.add(key);
    }
  }
  return out;
}

/** The council and the public sale disclose the host once. Local studies
 * and accessories depend on it without changing the terms of a sale. */
export function councilNode(key: TechNodeKey): boolean {
  const { kind } = TECH_NODES[key];
  return kind !== 'accessory' && kind !== 'study';
}

/** Écarts [TUNE-GAP] du contenu de l'arbre (règle de complétude). */
export const TECH_TUNE_GAPS: readonly string[] = [
  'Arêtes de prérequis proposées (non chiffrées par le guide) : warehouse←depot, lab←waterworks, clinic←lab, obs_station←telescope, shipyard←spaceport, military_district←spaceport, weapon_foundry←military_district, research_center←lab, diplomatic_district←market, casino←market, commerce_district←market, faction_hq←diplomatic_district, tank_ground/tank_antiair←turret_light, turret_heavy/cannon/tank_combined←military_district, stargate_yard←shipyard, terraformer←lab, artificial_planet_yard←stargate_yard',
  'Plafond de profondeur par branche : poids L1 20 % / L2 30 % / L3 50 % (DEPTH_CAP_WEIGHTS)',
];
