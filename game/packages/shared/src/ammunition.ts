/** @spec docs/BACKLOG.md#O4-25 | docs/DESIGN_GUIDE.md §10.1.1 | docs/COMBAT.md §30 | docs/DAT.md §14.151 */
/**
 * What a garrison unit spends to fire, and nothing else in the game repeats it.
 * A shot is whole: ore to fire at all, and the best of two other materials in
 * stock to fire harder. The unit never pays for both.
 */
import type { ResourceId } from './resources.js';
import { unitStats, type UnitKey } from './units.js';

export type AmmoMaterial = 'carbon' | 'steel_l' | 'steel_h' | 'silicon';
export type AmmoGood = 'ore' | AmmoMaterial;

export interface AmmunitionDef {
  /** Material that raises the fire to 75 %. */
  mid: AmmoMaterial;
  /** Material that gives full fire. */
  full: AmmoMaterial;
  /** Ore for one shot at level 1. [TUNE] */
  oreT: number;
  /** The other material for one shot at level 1. [TUNE] */
  otherT: number;
}

export const AMMUNITION: Record<UnitKey, AmmunitionDef> = {
  turret_light: { mid: 'carbon', full: 'steel_l', oreT: 0.4, otherT: 0.1 },
  turret_heavy: { mid: 'steel_l', full: 'steel_h', oreT: 1.6, otherT: 0.4 },
  cannon: { mid: 'steel_l', full: 'steel_h', oreT: 1.2, otherT: 0.3 },
  tank_ground: { mid: 'carbon', full: 'steel_h', oreT: 0.4, otherT: 0.1 },
  tank_antiair: { mid: 'silicon', full: 'steel_l', oreT: 0.6, otherT: 0.15 },
  tank_combined: { mid: 'silicon', full: 'steel_h', oreT: 0.7, otherT: 0.175 },
};

/** Every good a shot can take. The store is read and locked for these. */
export const AMMO_GOODS = ['ore', 'carbon', 'steel_l', 'steel_h', 'silicon'] as const satisfies readonly ResourceId[];

/** Share of the fire power: ore alone, then each of the two materials. [TUNE] */
export const AMMO_POWER = { base: 0.5, mid: 0.75, full: 1 } as const;
export type AmmoPower = 0 | typeof AMMO_POWER[keyof typeof AMMO_POWER];

export type AmmoStock = Partial<Record<ResourceId, number>>;
export type ShotBill = Partial<Record<AmmoGood, number>>;

export interface Ammunition {
  /** Share of the fire power. 0 means the unit does not fire. */
  power: AmmoPower;
  /** What the next shot takes. Empty when the unit does not fire. */
  spent: ShotBill;
  /** What the next step up asks, and the tonnes that the store lacks. */
  missing: { resource: AmmoGood; tons: number; power: Exclude<AmmoPower, 0> } | null;
  /** Whole shots left before the ore runs out. */
  shots: number;
  /** Of those, the shots at the present power. */
  atPower: number;
}

/** Stocks come from rates in binary fractions: a hair short is a whole shot. */
const EPSILON = 1e-9;
/** Kilograms to a tenth: the level scale leaves no other figure. */
const exact = (tons: number) => Math.round(tons * 10_000) / 10_000;

/** Tonnes of one shot at a level: ore, then the other material. */
export function shotCost(key: UnitKey, level: number): { ore: number; other: number } {
  const { scale } = unitStats(key, level);
  const def = AMMUNITION[key];
  return { ore: exact(def.oreT * scale), other: exact(def.otherT * scale) };
}

/** The power that a store gives a unit, what the shot takes, what is missing
 * for the next step and the shots left. The store is that of the world. */
export function ammunition(stock: AmmoStock, key: UnitKey, level: number): Ammunition {
  const { mid, full } = AMMUNITION[key];
  const cost = shotCost(key, level);
  const held = (good: AmmoGood) => Math.max(0, stock[good] ?? 0);
  const count = (good: AmmoGood, tons: number) => Math.floor((held(good) + EPSILON) / tons);
  const short = (good: AmmoGood, tons: number, power: Exclude<AmmoPower, 0>) =>
    ({ resource: good, tons: exact(tons - held(good)), power });
  const shots = count('ore', cost.ore);
  if (!shots) return { power: 0, spent: {}, missing: short('ore', cost.ore, AMMO_POWER.base), shots: 0, atPower: 0 };
  const best = count(full, cost.other);
  if (best) return { power: AMMO_POWER.full, spent: { ore: cost.ore, [full]: cost.other }, missing: null,
    shots, atPower: Math.min(shots, best) };
  const middle = count(mid, cost.other);
  if (middle) return { power: AMMO_POWER.mid, spent: { ore: cost.ore, [mid]: cost.other },
    missing: short(full, cost.other, AMMO_POWER.full), shots, atPower: Math.min(shots, middle) };
  return { power: AMMO_POWER.base, spent: { ore: cost.ore },
    missing: short(mid, cost.other, AMMO_POWER.mid), shots, atPower: shots };
}
