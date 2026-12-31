/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 */
/** @spec docs/BACKLOG.md#O4-21 | docs/COMBAT.md §29.2 | docs/DAT.md §14.138 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §4.2/§6/§11.4 | docs/DAT.md §14.97 */
/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12 | docs/DESIGN_GUIDE.md §8.1–8.4 | docs/OVERHAUL.md §O6.5 | docs/DAT.md §14 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§5 | docs/DESIGN_GUIDE.md §2.2/§4.1/§9/§10/§18 | docs/MANUAL_PLAN.md §6 */
import { GAME_DAY_SECONDS, TICK_SECONDS } from './constants.js';
import { BUILDING_HP_BY_LEVEL } from './buildings.js';
import { GOVERNORS_REQUIRED } from './governance.js';
import { engineSpeedMult, type InstalledUpgrades } from './items.js';
import { fittedContainers, loadFracPenalty } from './passives.js';
import { HULLS, MIN_CREW, PROBE, UPGRADE_EFFECTS } from './ships.js';
import type { HullCategory, HullSize, PlanetSize, Vec2 } from './types.js';
import { UNITS, UNIT_LEVEL_MULT, type UnitKey } from './units.js';
export type * from './combatTypes.js';

/** [TUNE] The API, clocks, reports and Codex all read these values. */
export const COMBAT = {
  shieldDays: 14,
  shieldPc: 100,
  receiptLimitT: 100,
  starterBindDays: 45,
  roundSeconds: TICK_SECONDS,
  baseRadiusPc: 3,
  bandPc: 1,
  boardingPc: 0.5,
  boardingHours: 2,
  occupationHours: 24,
  impoundHours: 72,
  initiatorLock: 20,
  escapeRatio: 3,
  escapeCap: 8,
  armorMitigation: 0.15,
  /** Share of what broke up that becomes dangerous debris. */
  salvageFraction: 0.15,
  /** Share separated first from each loose resource, before debris. */
  cargoSurvival: 0.15,
  plunderFraction: 0.25,
  stationRadiiPc: [5, 8, 12],
  flagshipRadiusPc: 5,
  unsupportedFighter: 0.6,
  buildingHp: BUILDING_HP_BY_LEVEL,
  districtSlotsPerLevel: 0.5,
  tankSpecialty: 1.5,
  batteries: {
    s: { air: [12, 16, 20], ground: [10, 13, 16] },
    m: { air: [30, 39, 48], ground: [30, 39, 48] },
    l: { air: [55, 70, 85], ground: [55, 70, 85] },
  },
} as const;

export const COMBAT_POSTURES = ['hold', 'respond', 'escort', 'unknown', 'all'] as const;
export type CombatPosture = (typeof COMBAT_POSTURES)[number];
export const COMBAT_PRIORITIES = ['focus', 'weakest', 'strongest'] as const;
export type CombatPriority = (typeof COMBAT_PRIORITIES)[number];
export type CombatSide = 'attack' | 'defense';
export type CombatHull = HullCategory | 'probe' | 'personal';
export type CombatMode = 'duel' | 'raid' | 'screen';
export type GroundPosture = Exclude<CombatPosture, 'escort'>;
export type AtmosphericTarget = 'hover' | 'landed' | 'landing' | 'space';

export function shieldDeadlineMs(createdMs: number): number {
  return createdMs + COMBAT.shieldDays * GAME_DAY_SECONDS * 1000;
}

export function protectedAt(
  createdMs: number,
  voided: boolean,
  distancePc: number,
  nowMs: number,
): boolean {
  return !voided && distancePc <= COMBAT.shieldPc && nowMs < shieldDeadlineMs(createdMs);
}

export function earnsSanctuary(
  size: PlanetSize,
  roles: readonly string[],
  districtLevel: number,
): boolean {
  const seats = GOVERNORS_REQUIRED[size];
  return seats > 0 && roles.length === seats && roles.every((role) => role === 'diplomat')
    && districtLevel === 3;
}

export function combatDistance(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** First entry into a circle on [start, end]. Relative motion uses the same
 * quadratic after subtracting the observer's synchronized endpoints. */
export function contactFraction(start: Vec2, end: Vec2, center: Vec2, radius: number): number | null {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const x = start.x - center.x;
  const y = start.y - center.y;
  const c = x * x + y * y - radius * radius;
  if (c <= 0) return 0;
  const a = dx * dx + dy * dy;
  const b = x * dx + y * dy;
  if (a === 0 || b >= 0) return null;
  const discriminant = b * b - a * c;
  if (discriminant < 0) return null;
  const t = c / (-b + Math.sqrt(discriminant));
  return t <= 1 ? t : null;
}

/** The hazard is the whole square cell, including corners. Clip each axis
 * to obtain its entry fraction, using the same half-open edges as floor. */
export function fieldFraction(start: Vec2, end: Vec2, center: Vec2, width: number): number | null {
  let near = 0;
  let far = 1;
  for (const axis of ['x', 'y'] as const) {
    const delta = end[axis] - start[axis];
    const low = center[axis] - width / 2;
    const high = center[axis] + width / 2;
    if (delta === 0) {
      if (start[axis] < low || start[axis] >= high) return null;
      continue;
    }
    const a = (low - start[axis]) / delta;
    const b = (high - start[axis]) / delta;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
    if (far <= near) return null;
  }
  return near;
}

export function escapeRound(initiator: boolean, pursuerSpeed: number, ownSpeed: number): number {
  if (ownSpeed <= 0) return Infinity;
  if (initiator) return COMBAT.initiatorLock;
  return Math.min(COMBAT.escapeCap, Math.max(1, Math.ceil(COMBAT.escapeRatio * pursuerSpeed / ownSpeed)));
}

export interface Armament {
  air: number;
  ground: number;
  mitigation: number;
  rangePc: number;
  speed: number;
  externalObs: boolean;
  canFire: boolean;
}

export interface BattleFit {
  category: CombatHull;
  size: HullSize | null;
  crew: number;
  fuel: number;
  upgrades: InstalledUpgrades;
  anchored: boolean;
  externalObs: boolean;
  occupied?: boolean;
  flightSpeed?: number;
  cargoUsed?: number;
  cargoCapacity?: number;
  accessories?: readonly string[];
  /** Statistic of the best soldier aboard, 0.12 for +12 % (O2.40). */
  fireBonus?: number;
}

export function engagementRadius(upgrades: InstalledUpgrades): number {
  return COMBAT.baseRadiusPc * (UPGRADE_EFFECTS.obs.rangeMult[(upgrades.obs ?? 1) - 2] ?? 1);
}

export function combatStats(fit: BattleFit): Armament {
  const { category, size, upgrades } = fit;
  const hull = category !== 'probe' && category !== 'personal' && size
    ? HULLS[`${category}_${size}`]
    : undefined;
  const canFire = category === 'combat' && size !== null && fit.fuel > 0
    && fit.crew >= MIN_CREW[size] && !fit.anchored && !fit.occupied;
  const accuracy = UPGRADE_EFFECTS.obs.accuracyMult[(upgrades.obs ?? 1) - 2] ?? 1;
  const multiplier = canFire && hull
    ? hull.slots.weapon * accuracy * (size === 's' && !fit.externalObs ? COMBAT.unsupportedFighter : 1)
      * (1 + (fit.fireBonus ?? 0))
    : 0;
  const mark = (upgrades.weapon ?? 1) - 1;
  const load = loadFracPenalty(
    fit.cargoUsed ?? 0, fit.cargoCapacity ?? fittedContainers(hull, fit.accessories ?? [], upgrades),
    fit.accessories ?? [], upgrades.armor,
  );
  const cruise = category === 'probe' ? PROBE.speedPcPerDay
    : (hull?.speedPcPerDay ?? 0) * engineSpeedMult(upgrades) * load.speedMult;
  return {
    air: multiplier * (size ? COMBAT.batteries[size].air[mark]! : 0),
    ground: multiplier * (size ? COMBAT.batteries[size].ground[mark]! : 0),
    mitigation: COMBAT.armorMitigation * ((upgrades.armor ?? 1) - 1),
    rangePc: category === 'combat' ? engagementRadius(upgrades) : 0,
    speed: fit.flightSpeed ?? cruise,
    externalObs: fit.externalObs,
    canFire,
  };
}

export function canBoardTarget(fit: BattleFit): boolean {
  if (fit.category === 'personal' || fit.category === 'probe') return false;
  if (fit.fuel > 0 && fit.crew > 0) return false;
  return !combatStats(fit).canFire;
}

export function groundFire(
  key: UnitKey, level: number, target: AtmosphericTarget, distancePc: number,
): number {
  const definition = UNITS[key];
  if (target === 'space' || level < 1 || level > definition.levels) return 0;
  const power = definition.atkL1 * UNIT_LEVEL_MULT[level - 1]!;
  switch (key) {
    case 'turret_light':
    case 'turret_heavy':
      return target === 'hover' ? power : 0;
    case 'cannon':
      return target === 'hover' && distancePc <= COMBAT.bandPc ? power : 0;
    case 'tank_ground':
      return target !== 'hover' ? power * COMBAT.tankSpecialty : 0;
    case 'tank_antiair':
      return power * COMBAT.tankSpecialty;
    case 'tank_combined':
      return power;
  }
}

export interface Combatant {
  id: string;
  name: string;
  hp: number;
  mitigation: number;
  threat: number;
}

export interface FireOrder {
  source: Combatant;
  candidates: Array<{ target: Combatant; power: number }>;
  priority: CombatPriority;
  focusId?: string | null;
}

export interface CombatHit {
  /** Intact goods from this lost target alone, at the instant of the shot. */
  floating?: import('./resources.js').ResourceBundle;
  /** Own raid receipt only; never identifies a battery. */
  raidSite?: string;
  /** Signed local film positions, scoped to this report only. */
  marks?: [number,number]
  action?: {tactic:import('./fleetVolley.js').FleetTactic;cover:boolean;patch?:{source:import('./fleetVolley.js').PatchSource;hp:number}}
  /** What a garrison unit spent for this shot. Kept only in the receipts of the
   * owner of the world and of the owner of the unit (COMBAT §30). */
  ammo?: import('./combatTypes.js').ShotReceipt
  fault?: import('./fleetVolley.js').FleetEffect['kind']
  source: string;
  target: string;
  damage: number;
  replay?: {
    from: CombatSilhouette;
    to: CombatSilhouette;
    returnDamage: number;
    sourceLost: boolean;
    targetLost: boolean;
  };
}

/** A historical silhouette carries no coordinates, hidden fit or foreign
 * identifier. An owner's own ID links the live roster to a confirmed hit. */
export type CombatSilhouette =
  | { kind: 'ship'; category: CombatHull; size: HullSize | null; ownId?: string }
  | { kind: 'unit'; key: UnitKey; level: number; ownId?: string }
  | { kind: 'screen' | 'structure' };

/** Present only while resolving a round. Network readers receive the
 * projected hit above, never the ID pair. */
export interface HitPair { sourceId: string; targetId: string }

export interface CombatImpact {
  id: string;
  hp: number;
  damage: number;
}

function stableOrder(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Choose every shot from the same immutable snapshot. The application
 * phase receives one result per struck object, including both-zero kills. */
export function simultaneousVolley(orders: readonly FireOrder[]): {
  hits: CombatHit[];
  impacts: CombatImpact[];
  pairs: HitPair[];
} {
  const incoming = new Map<string, CombatImpact>();
  const hits: CombatHit[] = [];
  const pairs: HitPair[] = [];
  for (const order of [...orders].sort((a, b) => stableOrder(a.source.id, b.source.id))) {
    if (order.source.hp <= 0) continue;
    const selected = order.candidates
      .filter(({ target, power }) => target.hp > 0 && power > 0 && target.id !== order.source.id)
      .sort(({ target: a }, { target: b }) => {
        if (order.priority === 'focus') {
          const focus = Number(b.id === order.focusId) - Number(a.id === order.focusId);
          if (focus !== 0) return focus;
        }
        if (order.priority === 'strongest' && b.threat !== a.threat) return b.threat - a.threat;
        return a.hp - b.hp || stableOrder(a.id, b.id);
      })[0];
    if (!selected) continue;
    const { target, power } = selected;
    const damage = Math.max(0, power * (1 - target.mitigation));
    if (!damage) continue;
    const impact = incoming.get(target.id) ?? { id: target.id, hp: target.hp, damage: 0 };
    impact.damage += damage;
    impact.hp = Math.max(0, target.hp - impact.damage);
    if (impact.hp < 1e-8) impact.hp = 0;
    incoming.set(target.id, impact);
    hits.push({ source: order.source.name, target: target.name, damage });
    pairs.push({ sourceId: order.source.id, targetId: target.id });
  }
  return { hits, impacts: [...incoming.values()], pairs };
}

/** Discrete articles never split. Largest affordable first, with stable IDs
 * breaking equal values, so reordering a listing cannot change the result. */
export function plunderSelection(articles: readonly { id: string; value: number }[]): Set<string> {
  const sorted = [...articles].sort((a, b) => b.value - a.value || stableOrder(a.id, b.id));
  let budget = Math.floor(sorted.reduce((total, article) => total + article.value, 0) * COMBAT.plunderFraction);
  const selected = new Set<string>();
  for (const article of sorted) {
    if (article.value <= 0 || article.value > budget + 1e-9) continue;
    selected.add(article.id);
    budget -= article.value;
  }
  return selected;
}
