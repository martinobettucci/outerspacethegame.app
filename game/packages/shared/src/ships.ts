/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 25 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-48 | docs/DAT.md §14.64 | docs/DESIGN_SYSTEM_APP.md §14.83 | docs/SCHEMA.md §097 | docs/MANUAL_PLAN.md §10.64 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–5 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O3 | docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/EXCHANGE.md §1–§6 | docs/DIPLOMACY.md §1–§6 | docs/DAT.md §13 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P3 “Ship hulls”/“Free flight”/“Hovering”/“Sondes L3”; docs/MASTER_PLAN.md §W1–§W6; docs/GAME_BOOK.md §6/§7/§14/§21; docs/DESIGN_GUIDE.md §3.5/§7–§9. */
/**
 * Coques et modules — DESIGN_GUIDE §8 (v0.9.2). COMPLET :
 * 9 coques (Combat/Cargo/Civil × S/M/L) + vaisseau personnel + sonde.
 * Tous les chiffres [TUNE].
 */
import { OXYGEN_PER_1000_PER_DAY } from './popv2.js';
import type { CostBundle } from './resources.js';
import type { HullCategory, HullSize, StarFuelType } from './types.js';

export interface SlotLayout {
  engine: number;
  armor: number;
  fuel: number;
  obs: number;
  weapon: number;
  accessory: number;
  cargo: number;
}

export type IssuedName = 'anchor' | 'hauler';

export interface HullDef {
  category: HullCategory;
  size: HullSize;
  /** Surnom canon (« bee », « bird », « crusader »). */
  nickname?: string;
  speedPcPerDay: number;
  armorHp: number;
  tankU: number;
  burnUPerPc: number;
  containers: number;
  /** Passagers (coques Civil). */
  pax?: number;
  slots: SlotLayout;
  survivalCrewDays: number;
  buildCost: CostBundle;
}

export const HULLS: Record<`${HullCategory}_${HullSize}`, HullDef> = {
  combat_s: {
    category: 'combat',
    size: 's',
    nickname: 'bee',
    speedPcPerDay: 30,
    armorHp: 60,
    tankU: 40,
    burnUPerPc: 0.2,
    containers: 0,
    slots: { engine: 1, armor: 1, fuel: 2, obs: 0, weapon: 1, accessory: 1, cargo: 0 },
    survivalCrewDays: 2,
    buildCost: { steel_l: 30, fuel_cells: 10 },
  },
  combat_m: {
    category: 'combat',
    size: 'm',
    nickname: 'bird',
    speedPcPerDay: 22,
    armorHp: 180,
    tankU: 90,
    burnUPerPc: 0.4,
    containers: 0,
    slots: { engine: 2, armor: 2, fuel: 2, obs: 2, weapon: 1, accessory: 1, cargo: 0 },
    survivalCrewDays: 14,
    buildCost: { steel_l: 90, steel_h: 20, fuel_cells: 40 },
  },
  combat_l: {
    category: 'combat',
    size: 'l',
    nickname: 'crusader',
    speedPcPerDay: 12,
    armorHp: 700,
    tankU: 400,
    burnUPerPc: 1.0,
    containers: 4,
    slots: { engine: 2, armor: 4, fuel: 4, obs: 4, weapon: 4, accessory: 4, cargo: 4 },
    survivalCrewDays: 60,
    buildCost: { steel_h: 400, fuel_cells: 200 },
  },
  cargo_s: {
    category: 'cargo',
    size: 's',
    speedPcPerDay: 24,
    armorHp: 80,
    tankU: 60,
    burnUPerPc: 0.25,
    containers: 3,
    slots: { engine: 2, armor: 2, fuel: 2, obs: 0, weapon: 0, accessory: 1, cargo: 1 },
    survivalCrewDays: 14,
    buildCost: { steel_l: 40, fuel_cells: 10 },
  },
  cargo_m: {
    category: 'cargo',
    size: 'm',
    speedPcPerDay: 18,
    armorHp: 160,
    tankU: 120,
    burnUPerPc: 0.5,
    containers: 6,
    slots: { engine: 2, armor: 2, fuel: 2, obs: 0, weapon: 0, accessory: 1, cargo: 4 },
    survivalCrewDays: 30,
    buildCost: { steel_l: 120, fuel_cells: 30 },
  },
  cargo_l: {
    category: 'cargo',
    size: 'l',
    speedPcPerDay: 10,
    armorHp: 400,
    tankU: 400,
    burnUPerPc: 1.25,
    containers: 24,
    slots: { engine: 2, armor: 2, fuel: 4, obs: 0, weapon: 0, accessory: 2, cargo: 16 },
    survivalCrewDays: 365,
    buildCost: { steel_h: 300, fuel_cells: 150 },
  },
  civil_s: {
    category: 'civil',
    size: 's',
    speedPcPerDay: 26,
    armorHp: 70,
    tankU: 50,
    burnUPerPc: 0.22,
    containers: 1,
    pax: 200,
    slots: { engine: 2, armor: 1, fuel: 2, obs: 0, weapon: 0, accessory: 1, cargo: 1 },
    survivalCrewDays: 14,
    buildCost: { steel_l: 35, fuel_cells: 10 },
  },
  civil_m: {
    category: 'civil',
    size: 'm',
    speedPcPerDay: 20,
    armorHp: 150,
    tankU: 100,
    burnUPerPc: 0.45,
    containers: 2,
    pax: 800,
    slots: { engine: 2, armor: 2, fuel: 2, obs: 0, weapon: 0, accessory: 1, cargo: 2 },
    survivalCrewDays: 30,
    buildCost: { steel_l: 110, fuel_cells: 30 },
  },
  civil_l: {
    category: 'civil',
    size: 'l',
    speedPcPerDay: 11,
    armorHp: 380,
    tankU: 350,
    burnUPerPc: 1.1,
    containers: 4,
    pax: 3_000,
    slots: { engine: 2, armor: 2, fuel: 4, obs: 0, weapon: 0, accessory: 2, cargo: 4 },
    survivalCrewDays: 180,
    buildCost: { steel_h: 280, fuel_cells: 140 },
  },
};

export const ALL_HULL_KEYS = Object.keys(HULLS) as (keyof typeof HULLS)[];

/**
 * Sonde — seule classe SANS équipage du jeu (DG §8.1).
 * Vitesse **120 pc/j** [TUNE, décision responsable 2026-07-20] : PLUS DE
 * TROIS FOIS le véhicule le plus rapide de la galaxie (la coque légère
 * `combat_s`, 30 pc/j, pleinement améliorée moteur L2 = 39 pc/j). La sonde
 * est l'éclaireur : rien ne la rattrape.
 */
export const PROBE = {
  buildCost: { ore: 15, silicon: 10 } as CostBundle,
  /** Surcoût du niveau 2 (télescope de bord). [TUNE-v1 interp] */
  l2Surcost: { ore: 20, silicon: 10 } as CostBundle,
  speedPcPerDay: 120,
  buildCapPerDayPerPad: 5,
  /**
   * Sondes v3 (décisions responsable 2026-07-20) : carburant RÉEL.
   * tank 70 u × 0,05 u/pc = 1 400 pc ≥ 1 386 exigés (aller-retour du
   * plus grand télescope 660 pc + 5 %). [TUNE]
   */
  tankU: 70,
  burnUPerPc: 0.05,
  /** Survol : L1 0,06 u/j (≥ 3× plus sobre que la coque S 0,2) ;
   *  L2 = MOITIÉ (espionnage). À sec : la sonde est PERDUE. [TUNE] */
  hoverUPerDay: 0.06,
  /** Points de coque — fragile, attaquable (combat P5). [TUNE] */
  maxHp: 50,
  /** Scoop stellaire : plein direct à ≤ 8 pc d'une étoile, au prix de
   *  la coque (10 HP par scoop). [TUNE] */
  scoopRangePc: 8,
  scoopHullDamage: 10,
  /** W3 — L3 = L2 + capacité TANKER (ancrage & transfert). Surcoût
   *  au-delà du L2 [TUNE], gate pad L3 [interp]. */
  l3Surcost: { ore: 40, silicon: 25 } as CostBundle,
  /** Débit de transfert ancré, en u par HEURE-jeu. LENT à dessein
   *  (fenêtre d'attaque-0, hook P5). [TUNE] */
  transferUPerHour: 20,
} as const;

/**
 * W3 : sondes ancrées simultanément sur UN receveur — 1 de base, 2 avec
 * l'accessoire « système de ravitaillement avancé » (W6, hook config).
 */
export const MAX_ANCHORED_PROBES = 1;

/** Conso de survol d'une sonde selon son niveau (L2 = moitié). */
export function probeHoverUPerDay(level: number): number {
  return level >= 2 ? PROBE.hoverUPerDay / 2 : PROBE.hoverUPerDay;
}

/** Ordre canonique de consommation multi-fuel des sondes (W1). */
export const FUEL_ORDER_DEFAULT = ['cold', 'hot', 'gas'] as const;

/** Slot ACTIF d'un réservoir multi-type : premier de l'ordre avec du stock. */
export function activeFuelSlot(
  fuel: Record<string, number>,
  order?: readonly string[] | null,
): string {
  const seq = order && order.length ? order : FUEL_ORDER_DEFAULT;
  for (const t of seq) if ((fuel[t] ?? 0) > 1e-9) return t;
  // Types hors ordre (défensif) puis défaut.
  for (const t of Object.keys(fuel)) if ((fuel[t] ?? 0) > 1e-9) return t;
  // Réservoir à SEC : un slot EXISTANT (même vide) garde son type — une
  // coque mono-type `{gas: 0}` reste 'gas' (régression W1 corrigée : le
  // fallback 'cold' faisait ravitailler le mauvais carburant).
  for (const t of seq) if (t in fuel) return t;
  const present = Object.keys(fuel);
  if (present[0]) return present[0];
  return seq[0] ?? 'cold';
}

/** Total d'un réservoir multi-type. */
export function totalFuelUnits(fuel: Record<string, number>): number {
  return Object.values(fuel).reduce((s, v) => s + Math.max(0, v ?? 0), 0);
}

/** Fraction de plein à la NAISSANCE de tout véhicule (2026-07-20). [TUNE] */
export const BUILD_FUEL_FRACTION = 0.25;

/**
 * W2 — moteurs typés à l'usinage (2026-07-21) : le moteur d'une coque
 * (hors sonde/personnelle) est FIGÉ au build ; refuel et transferts sont
 * contraints à son type. Le chantier naval s'outille via le patron
 * industrie (recipe `engine_<type>`, retool 24 h [TUNE]) ; recipe NULL =
 * accordé à l'étoile NATALE du monde.
 */
export const ENGINE_TYPES = ['cold', 'hot', 'gas'] as const;
export type EngineType = (typeof ENGINE_TYPES)[number];

/** Recette d'outillage chantier pour un type moteur. */
export function engineRecipe(type: EngineType): string {
  return `engine_${type}`;
}

/** Type moteur d'une recette d'outillage chantier (null si étrangère). */
export function recipeEngine(recipe: string | null | undefined): EngineType | null {
  if (!recipe) return null;
  const t = recipe.startsWith('engine_') ? recipe.slice('engine_'.length) : null;
  return t && (ENGINE_TYPES as readonly string[]).includes(t)
    ? (t as EngineType)
    : null;
}

/** Travel effects of the engine, applied once to a typed hull on its own fuel. [TUNE]
 * `speed` covers both legs, `burn` is per pc, `wear` is the unshielded
 * stellar field toll in transit. Hover, sling, combat and junk ignore it. */
export interface EngineTravel { speed: number; burn: number; wear: number }
export const ENGINE_TRAVEL: Record<EngineType, EngineTravel> = {
  cold: { speed: 1, burn: 0.98, wear: 1.02 },
  hot: { speed: 1.02, burn: 1, wear: 1.02 },
  gas: { speed: 1.01, burn: 0.988, wear: 0.97 },
};
const NEUTRAL_ENGINE: EngineTravel = { speed: 1, burn: 1, wear: 1 };

/** Probes, the personal ship and hulls without a typed engine stay neutral. */
export function engineTravel(hullCategory: string, engineType: string | null | undefined): EngineTravel {
  return hullCategory === 'probe' || hullCategory === 'personal' ||
    !(ENGINE_TYPES as readonly (string | null | undefined)[]).includes(engineType)
    ? NEUTRAL_ENGINE
    : ENGINE_TRAVEL[engineType as EngineType];
}

/** Équipage minimal par taille de coque. [TUNE] DG §8.5 */
export const MIN_CREW: Record<HullSize, number> = { s: 1, m: 3, l: 8 };

/**
 * Chantier naval (DG §381) : L1 construit S+M ; L2 = M en masse (−25 % de
 * coût) ; L3 construit aussi les L.
 */
export function buildableSizes(shipyardLevel: 1 | 2 | 3): HullSize[] {
  return shipyardLevel >= 3 ? ['s', 'm', 'l'] : ['s', 'm'];
}

/** Remise de production de masse : M à −25 % sur un chantier L2+. */
export const BULK_M_DISCOUNT = 0.25;
export function shipBuildCost(
  hull: HullDef,
  shipyardLevel: 1 | 2 | 3,
): CostBundle {
  if (hull.size !== 'm' || shipyardLevel < 2) return hull.buildCost;
  const out: CostBundle = {};
  for (const [res, qty] of Object.entries(hull.buildCost)) {
    out[res as keyof CostBundle] =
      Math.round((qty as number) * (1 - BULK_M_DISCOUNT) * 100) / 100;
  }
  return out;
}

/**
 * Temps de chantier par taille de coque, en heures. [TUNE-GAP : le guide ne
 * chiffre pas les temps de construction navale — proposition alignée sur le
 * ladder bâtiments 6/24/72 h, en attente d'un tour d'équilibrage.]
 */
export const SHIP_BUILD_HOURS: Record<HullSize, number> = {
  s: 12,
  m: 24,
  l: 72,
};

/** Usure d'atterrissage : 1 % d'armure par atterrissage. [TUNE] DG §8.6 */
export const LANDING_WEAR_RATIO = 0.01;

/**
 * Conteneurs consommés par un manifeste de fret — DG §7 : « 1 conteneur =
 * 1 T d'UN fongible ; les tonnes partielles monopolisent leur conteneur. »
 */
export function containersUsed(cargo: Record<string, number>): number {
  return Object.values(cargo).reduce(
    (n, t) => n + Math.ceil(Math.max(0, t) - 1e-9),
    0,
  );
}

/**
 * W6c-b1 — conteneurs TOTAUX d'un manifeste : fongibles (DG §7) + items
 * en soute (objets discrets — UN conteneur chacun [TUNE-v1], JOURNAL
 * 2026-07-22). TOUTE vérification de capacité passe par ici.
 */
export function containersUsedTotal(
  cargo: Record<string, number>,
  itemCargo: readonly string[] | null | undefined,
  vehicleContainers = 0,
): number {
  return containersUsed(cargo) + (itemCargo?.length ?? 0) + vehicleContainers;
}

/**
 * Politique d'atterrissage v1 (GB §9 « self / friends / neighbours », liste
 * complète OPEN) : `self` | `everyone` — friends/neighbours arrivent avec
 * les factions (P4). [TUNE-v1]
 */
export type LandingPolicy = 'self' | 'everyone';

/**
 * Droit d'atterrir (GB §9 : « Spaceport → enables landing »).
 * v1 documentée : ses propres mondes accueillent toujours (précédent du
 * spawn : les vaisseaux du starter naissent dockés sans spaceport)
 * [TUNE-v1 interp] ; un monde étranger exige un spaceport ACTIF dont la
 * politique est `everyone`.
 */
export function canLand(input: {
  owned: boolean;
  hasActiveSpaceport: boolean;
  policy: LandingPolicy;
}): boolean {
  if (input.owned) return true;
  return input.hasActiveSpaceport && input.policy === 'everyone';
}

/** Effets d'upgrade (niveau 1 / niveau 2). [TUNE] DG §8.2 */
export const UPGRADE_EFFECTS = {
  engine: { speedMult: [1.15, 1.3] },
  armor: { hpMult: [1.3, 1.6], weightAdd: [0.08, 0.16] },
  fuel: { tankMult: [1.5, 2.0] },
  obs: { accuracyMult: [1.2, 1.4], rangeMult: [1.25, 1.5] },
  cargo: { containersMult: [2, 3] },
} as const;

/** Pénalité de poids. [TUNE] DG §8.2 */
export function speedEff(speed: number, loadFrac: number): number {
  return speed * (1 - 0.15 * Math.min(1, Math.max(0, loadFrac)));
}
export function burnEff(burn: number, loadFrac: number): number {
  return burn * (1 + 0.5 * Math.min(1, Math.max(0, loadFrac)));
}

/** Matrice fuel × tuning moteur (efficacité divisant le burn). [TUNE] DG §8.3 */
export const FUEL_ENGINE_MATRIX: Record<
  StarFuelType,
  Record<StarFuelType, number>
> = {
  cold: { cold: 1.0, hot: 0.6, gas: 0.4 },
  hot: { cold: 0.6, hot: 1.0, gas: 0.55 },
  gas: { cold: 0.45, hot: 0.55, gas: 1.0 },
};

/** range = tank × matrixEff / burnEff (canon §8.4). */
export function derivedRangePc(
  tankU: number,
  matrixEff: number,
  burnUPerPc: number,
): number {
  return (tankU * matrixEff) / burnUPerPc;
}

/** Conso à l'arrêt en survol : 0.2 u/jour × sizeMult {1,2,4}. [TUNE] DG §3.5 */
export const HOVER_IDLE_FUEL_U_PER_DAY = 0.2;
export const HOVER_SIZE_MULT: Record<HullSize, number> = { s: 1, m: 2, l: 4 };
/** Daily food and water per awake crew member in tonnes. */
export const HOVER_SURVIVAL_T_PER_CREW_PER_DAY = 0.01;

/** Alarme de survie (DG §3.5) : à 25 % restants de la capacité de la
 * coque, auto-flee-home ARMÉE par défaut (anti-extorsion). [TUNE] */
export const SURVIVAL_ALARM_FRACTION = 0.25;

export const SURVIVAL_CLOCK_RESOURCES = ['food','water','oxygen'] as const;
export type LifeReserve=typeof SURVIVAL_CLOCK_RESOURCES[number];
export type Stores={food:number;water:number;oxygen?:number|null};
export const CREW_OXYGEN_PER_DAY = OXYGEN_PER_1000_PER_DAY / 1000;
export const OXYGEN_RATION_RATIO = CREW_OXYGEN_PER_DAY / HOVER_SURVIVAL_T_PER_CREW_PER_DAY;

export function rationRatio(key:LifeReserve) {
  return key==='oxygen'?OXYGEN_RATION_RATIO:1;
}

/** Limiting reserve, expressed in the common clock's water tonnes.
 * A missing air slot is a legacy two-reserve vessel. Zero is binding. */
export function limitingReserve(stores:Stores) {
  let resource:LifeReserve=stores.food<=stores.water?'food':'water';
  let amount=Math.min(stores.food,stores.water);
  if(stores.oxygen!=null && stores.oxygen/OXYGEN_RATION_RATIO < amount) {
    resource='oxygen';
    amount=stores.oxygen/OXYGEN_RATION_RATIO;
  }
  return {resource,amount:Math.max(0,amount)};
}

/**
 * Capacité de provisions de la coque PAR ressource de survie (T) :
 * survivalCrewDays × 0.01 × équipage — l'ancre déterministe de l'alarme
 * des 25 % [TUNE-v1 interp : le canon dit « 25% remaining » sans ancre].
 */
export function survivalCapacityT(
  survivalCrewDays: number,
  crewCount: number,
): number {
  return survivalCrewDays * HOVER_SURVIVAL_T_PER_CREW_PER_DAY * Math.max(0, crewCount);
}

/**
 * Drain de survie (T/jour PAR ressource food et water) : 0.01 × équipage.
 * Il court PARTOUT où l'équipage vit à bord — survol étranger/sauvage,
 * idle, TRANSIT (c'est l'horloge de mort du vol, GB §6), échoué — mais
 * pas : à quai / en entrepôt (l'hôte nourrit [TUNE-v1]), en survol de SON
 * monde (le stock planétaire paiera comme le fuel — chemin planète à
 * brancher, v1 : exempt [TUNE-v1 annoncé]), colonizing (les provisions du
 * kit sont comptées à part), derelict (plus personne à bord).
 */
export function survivalDrainTPerDay(
  category: HullCategory | string,
  status: string,
  crewCount: number,
  opts: { planetServes?: boolean } = {},
): number {
  if (crewCount <= 0) return 0;
  if (category === 'probe' || category === 'personal') return 0;
  if (['docked', 'warehoused', 'cargo', 'derelict', 'colonizing'].includes(status)) {
    return 0;
  }
  // GB §7 : en survol de SON monde, le stock planétaire nourrit l'équipage
  // — mais seulement s'il SERT réellement (familles food ET water couvertes,
  // décision du recompute planétaire) ; monde à sec ⇒ les provisions de la
  // coque paient (bascule au prochain recompute, patron fuel).
  if (status === 'hovering' && opts.planetServes) return 0;
  return HOVER_SURVIVAL_T_PER_CREW_PER_DAY * crewCount;
}

/**
 * Conso de loitering d'une coque (hovering OU idle — GB §7 : « both consume
 * resources » ; le guide ne chiffre qu'un taux, appliqué aux deux).
 * 0 pour probe (sans réservoir) et personal (GB §21 : ne consomme rien).
 */
export function hoverIdleFuelUPerDay(
  category: HullCategory | string,
  size: HullSize | string | null,
  probeLevel?: number,
): number {
  // Sondes v3 : elles consomment en survol (extrêmement sobres).
  if (category === 'probe') return probeHoverUPerDay(probeLevel ?? 1);
  if (category === 'personal') return 0;
  const mult = HOVER_SIZE_MULT[size as HullSize];
  if (!mult) return 0;
  return HOVER_IDLE_FUEL_U_PER_DAY * mult;
}

/**
 * Cible du drain de loitering — table de vérité PURE (GB §7) :
 * - docked / transit / warehoused / derelict / stranded / colonizing → rien
 *   (un échoué ne draine plus : réservoir figé à 0) ;
 * - hovering sur SON monde qui peut servir → le stock planétaire paie
 *   (« as if running resupply round-trips ») ;
 * - hovering sur son monde à sec, hovering étranger/sauvage, idle dans le
 *   vide → le réservoir du vaisseau paie.
 */
export function shipDrainTarget(input: {
  status: string;
  category: HullCategory | string;
  size: HullSize | string | null;
  overOwnPlanet: boolean;
  planetCanServe: boolean;
}): 'planet' | 'tank' | 'none' {
  if (hoverIdleFuelUPerDay(input.category, input.size) <= 0) return 'none';
  if (input.status === 'idle') return 'tank';
  if (input.status !== 'hovering') return 'none';
  if (input.overOwnPlanet && input.planetCanServe) return 'planet';
  return 'tank';
}

/**
 * Rayon de transfert de carburant vaisseau→vaisseau : 1 pc.
 * [TUNE-GAP] Le guide ne chiffre AUCUN rayon — proposition à valider par
 * un tour d'équilibrage avant d'être considérée fiable.
 */
export const FUEL_TRANSFER_RADIUS_PC = 1;

export type ProbeLevel = 1 | 2 | 3;
export interface ProbeQuota {
  built: number;
  capacity: number;
  nextAt: string | null;
  maxLevel: 0 | ProbeLevel;
}

export function probeBuildCost(level: ProbeLevel): CostBundle {
  const result: CostBundle = { ...PROBE.buildCost };
  for (const cost of [PROBE.l2Surcost, PROBE.l3Surcost].slice(0, level - 1)) {
    for (const resource of Object.keys(cost) as (keyof CostBundle)[]) {
      result[resource] = (result[resource] ?? 0) + (cost[resource] ?? 0);
    }
  }
  return result;
}
