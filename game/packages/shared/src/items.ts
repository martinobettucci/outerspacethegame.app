/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DAT.md §14.139 */
/** @spec docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DAT.md §14.135 */
/** @spec docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DAT.md §14.112 | docs/DESIGN_GUIDE.md §5.1 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/GEAR_CATALOG.md §6 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 */
/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2/§4 | All declarations and algorithms in this file implement: docs/MASTER_PLAN.md §W6; docs/BACKLOG.md §P3 “Ship hulls”; docs/GAME_BOOK.md §14; docs/DESIGN_GUIDE.md §8.2/§8.8. */
/**
 * ITEMS non-fongibles (W6, MASTER_PLAN — décisions responsable
 * 2026-07-21) : accessoires et upgrades fabriqués comme des OBJETS
 * occupant la balance d'items des warehouses (50 × mult/niveau — chunk
 * AD, réveillée ici), installés sur une coque ENTREPOSÉE (temps +
 * ressources). PAS de rnd de slots : les slots sont ceux de la coque
 * (canon). Un upgrade L3 en stock s'installe DIRECTEMENT (pas de
 * « montée » L2→L3).
 *
 * A world studies an accessory before its host of the required level makes
 * it (techtree.ts, GEAR_CATALOG §4.2). A mounted or bought part needs nothing.
 */
import { cradleCapacity } from './probeCradle.js';
import { refusals, type Notice } from './refusals/index.js';
import { UPGRADE_EFFECTS } from './ships.js';
import { FREE_GROUND_BUFFER } from './units.js';
import {BUILDINGS, type BuildingKey} from './buildings.js';
import { isProgramme } from './civil.js';
import type { CostBundle } from './resources.js';

export type ItemSlot = 'accessory' | 'engine' | 'armor' | 'obs' | 'weapon' | 'fuel' | 'cargo';

export interface GearDef {
  key: string;
  kind: 'accessory' | 'upgrade';
  slot: ItemSlot;
  /** Cargo uses L1/L2, other upgrades L2/L3. Accessories have no grade. */
  level?: 1 | 2 | 3;
  /** Bâtiment hôte de FABRICATION (doit être ACTIF sur le monde). */
  fabricator: BuildingKey;
  /** Niveau minimal du bâtiment hôte (grades ENHANCED : 3). [TUNE] */
  fabricatorMinLevel?: 2 | 3;
  fabricationCost: CostBundle;
  /** Durée de fabrication (h-jeu). [TUNE] */
  fabricationHours: number;
  /** Coût d'installation (payé au stock du monde). [TUNE] */
  installCost: CostBundle;
  /** Immobilisation d'installation (h-jeu, coque entreposée). [TUNE] */
  installHours: number;
  /** Available for equipment whose effect has not been enabled yet. */
  dormant?: boolean;
  /**
   * Item de FRET consommable, jamais installé sur un slot (le colonisateur) :
   * il voyage en soute (`item_cargo`) et se consomme à l'usage. Le montage
   * est refusé. Réforme colonisation anti-soft-lock (2026-07-24, GB §19.3).
   */
  freightOnly?: boolean;
  /** Single-use plan issued from this learned node. */
  design?: BuildingKey;
  /** Level limit of the world that printed it. */
  designLevel?: 1 | 2 | 3;
  note: string;
}

/** Multiplicateurs DG §8.2 (L2/L3 = « level 1 / level 2 » du guide). */
export const ENGINE_SPEED_MULT: Record<2 | 3, number> = { 2: 1.15, 3: 1.3 };
export const ARMOR_HP_MULT: Record<2 | 3, number> = { 2: 1.3, 3: 1.6 };
export const TANK_MULT: Record<2 | 3, number> = { 2: 1.5, 3: 2.0 };

const upgrade = (
  slot: Exclude<ItemSlot, 'accessory'>,
  level: 1 | 2 | 3,
  fabricator: BuildingKey,
  fabricationCost: CostBundle,
  note: string,
  dormant = false,
): GearDef => ({
  key: `${slot}_l${level}`,
  kind: 'upgrade',
  slot,
  level,
  fabricator,
  fabricationCost,
  fabricationHours: level === (slot === 'cargo' ? 1 : 2) ? 24 : 72,
  installCost: { steel_l: 10 },
  installHours: 12,
  dormant,
  note,
});

/** Niveau du bâtiment hôte exigé pour FABRIQUER un grade enhanced. */
export const ENHANCED_FABRICATOR_LEVEL = 3;

/** Fabrique la variante ENHANCED d'un accessoire (bâtiment hôte L3,
 *  coût ×2 [TUNE]) — le grade se fige À LA FABRICATION. */
function enhanced(base: GearDef): GearDef {
  const cost: Record<string, number> = {};
  for (const [k, v] of Object.entries(base.fabricationCost)) cost[k] = (v as number) * 2;
  return {
    ...base,
    key: `${base.key}_enhanced`,
    fabricationCost: cost,
    fabricationHours: base.fabricationHours * 2,
    fabricatorMinLevel: ENHANCED_FABRICATOR_LEVEL,
    note: `${base.note} (enhanced grade — L3 fabrication).`,
  };
}

export const PLAN_PRINT_HOURS=6
export const PLAN_DESIGNS=(Object.keys(BUILDINGS) as BuildingKey[]).filter(key=>!isProgramme(key))
/** A schema carries the level limit of the world that printed it. The key alone
 * travels in holds, stores and offers, so the level is part of the key. */
export const SCHEMA_LEVELS=[1,2,3] as const
export type SchemaLevel=(typeof SCHEMA_LEVELS)[number]
export const planStockKey=(building:BuildingKey,level:SchemaLevel=1)=>'plan_'+building+(level>1?'_l'+level:'')

/** A print becomes an individual freight article when its fabrication
 * completes. A research entry itself never leaves the originating world. */
const transferableDesigns:Record<string,GearDef>=Object.fromEntries(
  PLAN_DESIGNS.flatMap(design=>SCHEMA_LEVELS.map(designLevel=>{
    const key=planStockKey(design,designLevel)
    const plate:GearDef={
      key, design, designLevel, kind:'accessory',slot:'cargo',fabricator:'spaceport',
      freightOnly:true, fabricationCost:BUILDINGS[design].unlockCost,
      fabricationHours:PLAN_PRINT_HOURS,installCost:{},installHours:0,
      note:'One use in Technology DNA on an inhabited world. Pay for construction separately.',
    }
    return [key,plate]
  }))
)

/** The level limit that a schema carries, or null for any other article. */
export const schemaLevel=(key:string):SchemaLevel|null=>transferableDesigns[key]?.designLevel??null

export const GEAR: Record<string, GearDef> = {
  ...transferableDesigns,
  /**
   * Colonisateur (réforme anti-soft-lock, décision responsable 2026-07-24,
   * GB §19.3 / DG §6/§12) : l'item « terraform core » enfin réalisé. Fabriqué
   * au SPACEPORT L1 (jamais-masqué → tout monde possédable peut en produire),
   * coût UNIQUEMENT en basiques toujours minables (jamais raffinés/cristaux —
   * dénomination anti-soft-lock ; biais aux gisements = [TUNE-GAP] v2). Item de
   * FRET consommable : chargé en soute, il donne le droit de coloniser (le
   * premier par monde est OFFERT — cf. bodies.free_colonizer_granted), et il
   * est consommé quand la coque se dépense à l'établissement. [TUNE]
   */
  colonizer: {
    key: 'colonizer',
    kind: 'accessory',
    slot: 'cargo',
    fabricator: 'spaceport',
    fabricationCost: { ore: 200, silicon: 100 },
    fabricationHours: 48,
    installCost: {},
    installHours: 0,
    freightOnly: true,
    note: 'A terraform seed-core — carry it to a wild world to found a colony. First per world is free.',
  },
  /** W3 : porte le nombre de sondes ancrées de 1 à 2. */
  advanced_refueling_system: {
    key: 'advanced_refueling_system',
    kind: 'accessory',
    slot: 'accessory',
    fabricator: 'workshop',
    fabricatorMinLevel: 2,
    fabricationCost: { steel_l: 30, silicon: 15, gold: 5 },
    fabricationHours: 48,
    installCost: { steel_l: 10 },
    installHours: 12,
    note: 'Twin anchor manifolds — two tanker probes may couple at once.',
  },
  /** Rigs historiques — DES ACCESSOIRES comme les autres (erratum
   *  responsable 2026-07-22) : un slot accessoire chacun. */
  harvest_rig: {
    key: 'harvest_rig',
    kind: 'accessory',
    slot: 'accessory',
    fabricator: 'workshop',
    fabricatorMinLevel: 2,
    fabricationCost: { steel_l: 20, crystal_temperate: 5, gold: 5 },
    fabricationHours: 24,
    installCost: { steel_l: 10 },
    installHours: 12,
    note: 'Stellar collector and Nox winch. Mind the heat or fit radio protection before a toxic pull.',
  },
  junk_collector: {
    key: 'junk_collector',
    kind: 'accessory',
    slot: 'accessory',
    fabricator: 'workshop',
    fabricatorMinLevel: 2,
    fabricationCost: { steel_l: 15, silicon: 5 },
    fabricationHours: 24,
    installCost: { steel_l: 10 },
    installHours: 12,
    note: 'Scoops drifting junk fields — 30 T/day.',
  },
  claim_rig: {
    key: 'claim_rig',
    kind: 'accessory',
    slot: 'accessory',
    fabricator: 'workshop',
    fabricatorMinLevel: 2,
    fabricationCost: { steel_l: 25, gold: 5 },
    fabricationHours: 24,
    installCost: { steel_l: 10 },
    installHours: 12,
    note: 'Claims ownerless wrecks after two hours of held proximity.',
  },
  /** W9a — la coque MÉTAMORPHOSE est un accessoire : installée D'OFFICE
   *  sans surcoût à la construction, démontable pour arbitrer les
   *  slots ; SANS elle, pas de bouclier morphique (W5). */
  metamorphic_hull: {
    key: 'metamorphic_hull',
    kind: 'accessory',
    slot: 'accessory',
    fabricator: 'workshop',
    fabricatorMinLevel: 2,
    fabricationCost: { steel_l: 20, silicon: 10 },
    fabricationHours: 24,
    installCost: { steel_l: 5 },
    installHours: 12,
    note: 'Molecular-rewrite lattice — enables climate morphing. Fitted free on every new hull; strip it to free the slot.',
  },
  /** W9b — électrolyseur : eau → O2 + H (L2 : aussi l'inverse). */
  electrolyzer: {
    key: 'electrolyzer',
    kind: 'accessory',
    slot: 'accessory',
    fabricator: 'workshop',
    fabricatorMinLevel: 2,
    fabricationCost: { steel_l: 25, silicon: 15, gold: 5 },
    fabricationHours: 24,
    installCost: { steel_l: 10 },
    installHours: 12,
    note: 'Splits water into oxygen and hydrogen — burns fuel while running.',
  },
  electrolyzer_l2: {
    key: 'electrolyzer_l2',
    kind: 'accessory',
    slot: 'accessory',
    fabricator: 'workshop',
    fabricatorMinLevel: 2,
    fabricationCost: { steel_l: 40, silicon: 25, gold: 10 },
    fabricationHours: 48,
    installCost: { steel_l: 10 },
    installHours: 12,
    note: 'Runs the split both ways — water from oxygen and hydrogen too.',
  },
  /** W9-batch — décompresseur de cells : 1 fuel_cell → 50 fuel, 1 jour
   *  À L'ARRÊT, zéro carburant brûlé (exemple canon 2026-07-22). */
  cell_decompressor: {
    key: 'cell_decompressor',
    kind: 'accessory',
    slot: 'accessory',
    fabricator: 'fuelcell_plant',
    fabricationCost: { steel_l: 25, silicon: 10, gold: 5 },
    fabricationHours: 24,
    installCost: { steel_l: 10 },
    installHours: 12,
    note: 'Cracks one fuel cell into raw drive fuel — a day at rest, no burn.',
  },
  /** W9c — vivarium : carburant + oxygène → nourriture (sans niveaux). */
  vivarium: {
    key: 'vivarium',
    kind: 'accessory',
    slot: 'accessory',
    fabricator: 'workshop',
    fabricatorMinLevel: 2,
    fabricationCost: { steel_l: 30, phosphor: 10, water: 10 },
    fabricationHours: 48,
    installCost: { steel_l: 10 },
    installHours: 12,
    note: 'A sealed garden — grows food from oxygen while the lights burn fuel.',
  },
  // W9d — les 19 PASSIFS du catalogue (effets dans passives.ts,
  // chiffres [TUNE] jusqu'à W9f). Gates = bâtiment hôte thématique.
  heat_recycler: { key: 'heat_recycler', kind: 'accessory', slot: 'fuel', fabricator: 'refinery', fabricationCost: { steel_l: 20, silicon: 10 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Recaptures idle heat — hover drain −15%.' },
  cryo_larder: { key: 'cryo_larder', kind: 'accessory', slot: 'accessory', fabricator: 'lab', fabricationCost: { steel_l: 15, silicon: 10, phosphor: 5 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Deep-cold stores — crew provisions capacity +50%.' },
  docking_clamps: { key: 'docking_clamps', kind: 'accessory', slot: 'accessory', fabricator: 'spaceport', fabricationCost: { steel_l: 25, aluminium: 10 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Heavy moorings — foreign dock dwell ×2.' },
  signal_mirror: { key: 'signal_mirror', kind: 'accessory', slot: 'obs', fabricator: 'telescope', fabricationCost: { silicon: 25, gold: 5 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Folded optics — ship scan 20 → 60 pc.' },
  probe_cradle: {
    key: 'probe_cradle', kind: 'accessory', slot: 'cargo', fabricator: 'probe_pad',
    fabricationCost: { steel_l: 25, silicon: 10 }, fabricationHours: 24,
    installCost: { steel_l: 10 }, installHours: 12,
    note: 'Carries finished probes for launch from a stopped ship.',
  },
  beacon_transponder: { key: 'beacon_transponder', kind: 'accessory', slot: 'obs', fabricator: 'obs_station', fabricationCost: { silicon: 20, gold: 5 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Shows the ship and its route to friends, at any distance. Off when fitted.' },
  survey_suite: { key: 'survey_suite', kind: 'accessory', slot: 'obs', fabricator: 'research_center', fabricationCost: { silicon: 30, gold: 10 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Field instruments — +1 intel tier while hovering (cap L2).' },
  ballast_shielding: { key: 'ballast_shielding', kind: 'accessory', slot: 'armor', fabricator: 'military_district', fabricationCost: { steel_l: 30 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Kinetic baffles — junk-field damage −50%.' },
  flare_dampers: { key: 'flare_dampers', kind: 'accessory', slot: 'armor', fabricator: 'obs_station', fabricationCost: { steel_l: 20, silicon: 15 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Ablative weave — star-field & flare wear −50% (stacks with morphing).' },
  trim_vanes: { key: 'trim_vanes', kind: 'accessory', slot: 'engine', fabricator: 'shipyard', fabricationCost: { steel_l: 25, aluminium: 10 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Load trim — weight penalty halved.' },
  berth_module: { key: 'berth_module', kind: 'accessory', slot: 'cargo', fabricator: 'residential', fabricationCost: { steel_l: 30, aluminium: 10 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Stacked berths — passenger capacity +25%.' },
  course_optimizer: { key: 'course_optimizer', kind: 'accessory', slot: 'engine', fabricator: 'research_center', fabricationCost: { silicon: 25, gold: 10 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Plotting core — travel burn −10%.' },
  cargo_netting: { key: 'cargo_netting', kind: 'accessory', slot: 'cargo', fabricator: 'warehouse', fabricationCost: { steel_l: 15 }, fabricationHours: 24, installCost: { steel_l: 5 }, installHours: 12, note: 'Rigged webbing — +1 container.' },
  mooring_winch: { key: 'mooring_winch', kind: 'accessory', slot: 'accessory', fabricator: 'warehouse', fabricationCost: { steel_l: 20 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Powered moorings — warehouse redeploy time halved.' },
  bilge_purifier: { key: 'bilge_purifier', kind: 'accessory', slot: 'accessory', fabricator: 'waterworks', fabricationCost: { steel_l: 15, silicon: 10 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Closed-loop recycling — crew survival drain −25%.' },
  stargate_caller: { key: 'stargate_caller', kind: 'accessory', slot: 'accessory', fabricator: 'stargate_yard', fabricationCost: { silicon: 30, gold: 15 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Gate handshake — foreign gate tolls −25%.' },
  salvage_grapnel: { key: 'salvage_grapnel', kind: 'accessory', slot: 'accessory', fabricator: 'workshop', fabricatorMinLevel: 2, fabricationCost: { steel_l: 25, gold: 5 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Claw and cable — wreck claims in half the time.' },
  haggler_matrix: { key: 'haggler_matrix', kind: 'accessory', slot: 'accessory', fabricator: 'commerce_district', fabricationCost: { silicon: 20, gold: 10 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Trade heuristics — innate prices −10%.' },
  ore_hopper: { key: 'ore_hopper', kind: 'accessory', slot: 'cargo', fabricator: 'smelter', fabricationCost: { steel_l: 25 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Wide intake — junk scooping +50%.' },
  solar_sails: { key: 'solar_sails', kind: 'accessory', slot: 'fuel', fabricator: 'fuelcell_plant', fabricationCost: { silicon: 30, aluminium: 15 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Starlight canvas — free hover within 8 pc of a star.' },
  escape_thrusters: { key: 'escape_thrusters', kind: 'accessory', slot: 'engine', fabricator: 'military_district', fabricationCost: { steel_l: 25, fuel_cells: 10 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Hair-trigger burn — auto-flee alarm at 40%.' },
  gyro_stabilizers: { key: 'gyro_stabilizers', kind: 'accessory', slot: 'accessory', fabricator: 'shipyard', fabricationCost: { steel_l: 15, silicon: 5 }, fabricationHours: 24, installCost: { steel_l: 5 }, installHours: 12, note: 'Gimballed flywheel. Landing wear −50%.' },
  // W9e — ACTIFS restants (recettes dans conversions.ts, [TUNE] W9f).
  cell_cracker: { key: 'cell_cracker', kind: 'accessory', slot: 'fuel', fabricator: 'fuelcell_plant', fabricationCost: { steel_l: 25, silicon: 15 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Cracks fuel cells into drive fuel on the move — the cargo-hold reservoir.' },
  arc_furnace: { key: 'arc_furnace', kind: 'accessory', slot: 'accessory', fabricator: 'smelter', fabricationCost: { steel_l: 35, silicon: 10 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Melts junk into light steel while the arc burns fuel.' },
  med_synth: { key: 'med_synth', kind: 'accessory', slot: 'accessory', fabricator: 'lab', fabricationCost: { steel_l: 20, silicon: 15, phosphor: 10 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Brews field medicine from water and phosphor.' },
  fab_bay: { key: 'fab_bay', kind: 'accessory', slot: 'accessory', fabricator: 'workshop', fabricatorMinLevel: 2, fabricationCost: { steel_l: 40, silicon: 15, gold: 5 }, fabricationHours: 48, installCost: { steel_l: 10 }, installHours: 12, note: 'Onboard fabricators — self-repair from hold steel, burning fuel.' },
  electrolysis_vat: { key: 'electrolysis_vat', kind: 'accessory', slot: 'accessory', fabricator: 'workshop', fabricatorMinLevel: 2, fabricationCost: { steel_l: 25, silicon: 15 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Batch electrolysis at rest — better yield, no burn.' },
  hydroponic_run: { key: 'hydroponic_run', kind: 'accessory', slot: 'accessory', fabricator: 'farm', fabricationCost: { steel_l: 20, water: 10, phosphor: 5 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'A still garden — batch food from oxygen, no burn.' },
  smelting_run: { key: 'smelting_run', kind: 'accessory', slot: 'accessory', fabricator: 'smelter', fabricationCost: { steel_l: 30 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Batch smelt at rest — junk to steel, better yield.' },
  apothecary_still: { key: 'apothecary_still', kind: 'accessory', slot: 'accessory', fabricator: 'lab', fabricationCost: { steel_l: 20, silicon: 10, phosphor: 10 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Patient distillation — batch medicine, no burn.' },
  salvo_router: {
    key:'salvo_router', kind:'accessory', slot:'accessory', fabricator:'weapon_foundry',
    fabricationCost:{steel_l:25,silicon:15}, fabricationHours:24,
    installCost:{steel_l:10},installHours:12,
    note:'Parallels the firing circuits for fan fire or armor piercing.',
  },
  repair_cassette: {
    key:'repair_cassette', kind:'accessory', slot:'accessory', fabricator:'workshop', fabricatorMinLevel: 2,
    fabricationCost:{steel_l:10,silicon:2}, fabricationHours:12,
    installCost:{steel_l:1},installHours:2,
    note:'Sealed field parts for one in-flight patch without hold space.',
  },
  hull_patch_kit: { key: 'hull_patch_kit', kind: 'accessory', slot: 'accessory', fabricator: 'workshop', fabricatorMinLevel: 2, fabricationCost: { steel_l: 20 }, fabricationHours: 24, installCost: { steel_l: 5 }, installHours: 12, note: 'Plates and sealant — a day of patching restores a quarter of the hull.' },
  // W9e partie 2 — actifs couplés au déplacement et au temps.
  ram_scoop: { key: 'ram_scoop', kind: 'accessory', slot: 'fuel', fabricator: 'refinery', fabricationCost: { steel_l: 30, silicon: 15 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Scoops star-field fuel in transit — the crossing gnaws the hull.' },
  gravity_sling: { key: 'gravity_sling', kind: 'accessory', slot: 'engine', fabricator: 'shipyard', fabricationCost: { steel_l: 35, fuel_cells: 10 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Rides a star\'s well at departure — speed for hull damage.' },
  jump_primer: { key: 'jump_primer', kind: 'accessory', slot: 'engine', fabricator: 'shipyard', fabricationCost: { steel_l: 30, silicon: 20, gold: 5 }, fabricationHours: 48, installCost: { steel_l: 10 }, installHours: 12, note: 'Charge at rest, then jump — boosted speed for three times the charge.' },
  kedge_winch: { key: 'kedge_winch', kind: 'accessory', slot: 'accessory', fabricator: 'spaceport', fabricationCost: { steel_l: 30 }, fabricationHours: 24, installCost: { steel_l: 10 }, installHours: 12, note: 'Hauls the hull on nothing — slow parsecs without a drop of fuel.' },
  deep_scan_pulse: { key: 'deep_scan_pulse', kind: 'accessory', slot: 'obs', fabricator: 'research_center', fabricationCost: { silicon: 35, gold: 15 }, fabricationHours: 48, installCost: { steel_l: 10 }, installHours: 12, note: 'A half-day pulse — a strategic snapshot of the nearest scanned body.' },
  cryo_stasis_pod: { key: 'cryo_stasis_pod', kind: 'accessory', slot: 'accessory', fabricator: 'lab', fabricationCost: { steel_l: 25, silicon: 20, phosphor: 10 }, fabricationHours: 48, installCost: { steel_l: 10 }, installHours: 12, note: 'Deep sleep — survival and aging frozen; ten minutes to wake.' },
  cargo_l1: upgrade('cargo', 1, 'shipyard', { steel_l: 50, fuel_cells: 15 },
    `Cargo hulls only. Base hold ×${UPGRADE_EFFECTS.cargo.containersMult[0]} before netting.`),
  cargo_l2: upgrade('cargo', 2, 'shipyard', { steel_l: 140, fuel_cells: 45 },
    `Cargo hulls only. Base hold ×${UPGRADE_EFFECTS.cargo.containersMult[1]} before netting.`),
  engine_l2: upgrade('engine', 2, 'shipyard', { steel_l: 40, fuel_cells: 20 }, 'Speed ×1.15.'),
  engine_l3: upgrade('engine', 3, 'shipyard', { steel_h: 60, fuel_cells: 50 }, 'Speed ×1.30.'),
  armor_l2: upgrade('armor', 2, 'shipyard', { steel_l: 50 }, 'Hull ×1.3.'),
  armor_l3: upgrade('armor', 3, 'shipyard', { steel_h: 80 }, 'Hull ×1.6.'),
  fuel_l2: upgrade('fuel', 2, 'shipyard', { steel_l: 30, silicon: 10 }, 'Tank ×1.5.'),
  fuel_l3: upgrade('fuel', 3, 'shipyard', { steel_h: 45, silicon: 20 }, 'Tank ×2.0.'),
  // @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2 | docs/DESIGN_GUIDE.md §8.2/§10.1
  obs_l2: upgrade('obs', 2, 'shipyard', { silicon: 40, gold: 10 }, 'Extends interception range and improves targeting.'),
  obs_l3: upgrade('obs', 3, 'shipyard', { silicon: 80, gold: 25 }, 'Maximum interception range and targeting accuracy.'),
  weapon_l2: upgrade('weapon', 2, 'weapon_foundry', { steel_l: 60, fuel_cells: 15 }, 'Stronger anti-ship and ground batteries.'),
  weapon_l3: upgrade('weapon', 3, 'weapon_foundry', { steel_h: 90, fuel_cells: 40 }, 'Maximum power for every battery on this hull.'),
};

// Grades ENHANCED des actifs W9b (le catalogue passif W9d ajoutera les
// siens) — enregistrés après coup pour rester DRY.
for (const key of [
  'electrolyzer', 'electrolyzer_l2', 'vivarium', 'cell_decompressor',
  'heat_recycler', 'cryo_larder', 'docking_clamps', 'signal_mirror',
  'survey_suite', 'ballast_shielding', 'flare_dampers', 'trim_vanes',
  'berth_module', 'course_optimizer', 'cargo_netting', 'mooring_winch',
  'bilge_purifier', 'stargate_caller', 'salvage_grapnel',
  'haggler_matrix', 'ore_hopper', 'solar_sails', 'escape_thrusters',
  'gyro_stabilizers',
  'cell_cracker', 'arc_furnace', 'med_synth', 'fab_bay',
  'electrolysis_vat', 'hydroponic_run', 'smelting_run',
  'apothecary_still', 'hull_patch_kit',
  'ram_scoop', 'gravity_sling', 'jump_primer', 'kedge_winch',
  'deep_scan_pulse', 'cryo_stasis_pod', 'beacon_transponder', 'probe_cradle',
]) {
  GEAR[`${key}_enhanced`] = enhanced(GEAR[key]!);
}

export const ALL_GEAR_KEYS = Object.keys(GEAR);

/** W9a — démontage d'un accessoire (coque entreposée), h-jeu. [TUNE] */
export const UNINSTALL_HOURS = 6;
/** W9a — désassemblage : fraction du coût de fabrication remboursée.
 *  [TUNE-v1 interp annoncée] */
export const DISASSEMBLE_REFUND_FRACTION = 0.5;

/** @spec docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142
 * What one recycled copy puts back in the store. The review shown before the
 * order and the credit of the server both read it here. */
export function disassemblyRefund(def: Pick<GearDef, 'fabricationCost'>): Record<string, number> {
  return Object.fromEntries(Object.entries(def.fabricationCost)
    .map(([good, tons]) => [good, (tons as number) * DISASSEMBLE_REFUND_FRACTION]));
}

/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §8 | docs/DESIGN_GUIDE.md §6 */
export function planetItemCapacity(warehouseLevels: number[]): number {
  return FREE_GROUND_BUFFER.items + itemCapacity(warehouseLevels);
}

/** Capacité d'ITEMS des seuls entrepôts : Σ 50 × mult par warehouse ACTIF
 * (chunk AD — réveillée par W6). */
export function itemCapacity(warehouseLevels: number[]): number {
  let cap = 0;
  for (const level of warehouseLevels) {
    cap += 50 * ([1, 2, 3][(level as 1 | 2 | 3) - 1] ?? 0);
  }
  return cap;
}

/**
 * W9c — familles de slots PARTAGÉES (décision responsable 2026-07-22) :
 * upgrades ET accessoires consomment la capacité de LEUR famille
 * (HULLS.slots). Occupation par famille : accessoires montés de la
 * famille + 1 par upgrade installé de la famille.
 */
export function slotFamilyUsage(
  accessories: readonly string[],
  upgrades: Record<string, number> | null | undefined,
): Record<ItemSlot, number> {
  const usage: Record<ItemSlot, number> = {
    accessory: 0,
    engine: 0,
    armor: 0,
    fuel: 0,
    obs: 0,
    weapon: 0,
    cargo: 0,
  };
  for (const key of accessories) {
    const d = GEAR[key];
    usage[(d?.slot ?? 'accessory') as ItemSlot] += 1;
  }
  for (const [fam, lvl] of Object.entries(upgrades ?? {})) {
    if (lvl && fam in usage) usage[fam as ItemSlot] += 1;
  }
  return usage;
}

/**
 * Peut-on monter cet item ? (partage de famille W9c). Pour un upgrade
 * qui REMPLACE un niveau inférieur de sa famille : pas de slot
 * supplémentaire.
 */
export function fitRefusal(
  def: GearDef,
  accessories: readonly string[],
  upgrades: Record<string, number> | null | undefined,
  slots: Record<string, number>,
  category?: string,
): Notice | null {
  const { fittings } = refusals;
  if (def.freightOnly) return fittings.cargoOnly;
  const family = def.slot;
  if (def.kind === 'upgrade') {
    if (family === 'cargo' && category !== 'cargo') return fittings.needsCargoHull;
    if ((upgrades?.[family] ?? 0) >= (def.level ?? 0)) return fittings.gradeInstalled;
  } else if (accessories.includes(def.key) || (cradleCapacity([def.key]) && cradleCapacity(accessories))) {
    return fittings.alreadyInstalled;
  }
  const cap = slots[family] ?? 0;
  if (cap <= 0) return fittings.noSlot(family);
  const usage = slotFamilyUsage(accessories, upgrades);
  const replacing = def.kind === 'upgrade' && !!(upgrades ?? {})[family];
  const needed = replacing ? 0 : 1;
  return usage[family] + needed > cap ? fittings.slotsFull(family, usage[family], cap) : null;
}

/** The same rule, already written in the language of a screen. */
export function canFitGear(
  def: GearDef,
  accessories: readonly string[],
  upgrades: Record<string, number> | null | undefined,
  slots: Record<string, number>,
  lang: 'en' | 'fr' = 'en',
  category?: string,
): { ok: boolean; reason: string | null } {
  const refusal = fitRefusal(def, accessories, upgrades, slots, category);
  return { ok: !refusal, reason: refusal?.[lang] ?? null };
}

/** Upgrades installés d'une coque : {slot: niveau}. */
export type InstalledUpgrades = Partial<Record<Exclude<ItemSlot, 'accessory' | 'cargo'>, 2 | 3>> & {
  cargo?: 1 | 2;
};

/** Cargo starts at L1. The other families start at L2. */
export function installedUpgradeKeys(upgrades: Record<string, number> | null | undefined): string[] {
  return Object.entries(upgrades ?? {})
    .map(([family, level]) => `${family}_l${level}`)
    .filter((key) => GEAR[key]?.kind === 'upgrade');
}

/** Extensions retain their physical identity just like removable accessories. */
export function removableGear(def: GearDef): boolean {
  return !def.freightOnly && (def.kind === 'accessory' || def.slot === 'cargo');
}

/** Multiplicateur de VITESSE d'une coque selon son upgrade moteur. */
export function engineSpeedMult(upgrades: InstalledUpgrades | null | undefined): number {
  const l = upgrades?.engine;
  return l ? ENGINE_SPEED_MULT[l] : 1;
}

/** Multiplicateur de HP max selon l'upgrade d'armure. */
export function armorHpMult(upgrades: InstalledUpgrades | null | undefined): number {
  const l = upgrades?.armor;
  return l ? ARMOR_HP_MULT[l] : 1;
}

/** Capacité de réservoir EFFECTIVE (u) : tank de coque × upgrade fuel. */
export function effectiveTankU(
  baseTankU: number,
  upgrades: InstalledUpgrades | null | undefined,
): number {
  const l = upgrades?.fuel;
  return baseTankU * (l ? TANK_MULT[l] : 1);
}
