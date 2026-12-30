/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 | docs/MANUAL_PLAN.md §10.177 */
/**
 * The conditions of the order keys, read by the key itself and by the list of
 * the places where a stock can be spent. One rule, two readers.
 */
import {
  accessoryNode, BUILDINGS, COLONIZER_ITEM_KEY, recycleForecast, recycleLimit, type Archetype, type BuildingKey, type GearDef, type TechNodeKey,
} from '@atg/shared';
import type { PlanetBuilding, PlanetDetail, ShipView, StargateView } from '../api';

export const levelCapOf = (world: PlanetDetail, key: BuildingKey) => Math.min(3, world.tech.maxLevel?.[key] ?? 3);

export const canLevelUp = (building: PlanetBuilding, cap: number) =>
  building.status === 'active' && !building.condition?.repairDueAt && building.level < cap;

/** The government that the next level asks for and this world does not have. */
export function governmentRefuses(key: BuildingKey, to: number, governors: readonly Archetype[]): Archetype | null {
  const rule = BUILDINGS[key].politicsFromLevel;
  return rule && to >= rule.level && !(governors.length && governors.every((a) => a === rule.archetype))
    ? rule.archetype : null;
}

export const canRetool = (building: PlanetBuilding) =>
  building.status === 'active' && !building.condition?.repairDueAt;

export const canRepair = (building: PlanetBuilding, blocked: boolean) =>
  !!building.condition && building.condition.repairOre > 0 && building.condition.repairDueAt === null &&
  !blocked && building.status === 'active';

/** The study this world still owes for an item, or its absence from the DNA.
 * An item without a study, or a panel without a world, is ready to order. */
export function studyOf(world: PlanetDetail | undefined, itemKey: string): { node: TechNodeKey; learnable: boolean } | null {
  const node = accessoryNode(itemKey);
  if (!node || !world || world.tech.unlocked.includes(node)) return null;
  return { node, learnable: world.tech.available.includes(node) };
}

export type GearLimit = 'noDna' | 'level' | 'colony' | null;

/** What closes the order of an article whose study is done. */
export function gearLimit(def: GearDef, level: number, study: ReturnType<typeof studyOf>, colonyResearched: boolean): GearLimit {
  if (study) return study.learnable ? null : 'noDna';
  if (level < (def.fabricatorMinLevel ?? 1)) return 'level';
  return def.key === 'colonizer' && !colonyResearched ? 'colony' : null;
}

/** The first free trading slot of a market, or null. */
export function freeMarketSlot(building: PlanetBuilding): number | null {
  for (let i = 0; i < Math.min(3, building.level); i++) if (!building.marketSlots?.[i]) return i;
  return null;
}

/** The gates that a yard can still order from this world. */
export function gateChoices<P extends { id: string }, Q extends { id: string }>(
  level: number, at: string, gates: readonly Pick<StargateView, 'status' | 'aBodyId' | 'bBodyId'>[],
  own: readonly P[], foreign: readonly Q[],
) {
  const free = level - gates.filter((g) => g.status === 'building').length;
  const links = new Set(gates.flatMap((g) => [g.aBodyId, g.bBodyId]));
  return {
    free,
    own: own.filter((p) => p.id !== at && !links.has(p.id)),
    guests: foreign.filter((p) => !links.has(p.id)),
  };
}

/** A craft that stays with a carrier can be served only while the carrier rests. */
export const serviceable = (ship: ShipView, ships: readonly ShipView[]) => !ship.followShipId ||
  ships.some((host) => host.id === ship.followShipId && host.crusader && ['hovering', 'idle'].includes(host.status));

const BERTHED = ['docked', 'hovering', 'stranded'];
export const stoppedAt = (ship: ShipView) => ship.dockedBodyId ?? ship.hoverBodyId;

export const canRefuel = (ship: ShipView, ships: readonly ShipView[], own: (bodyId: string) => boolean) =>
  serviceable(ship, ships) && ship.tankU > 0 && ship.hullCategory !== 'probe' && BERTHED.includes(ship.status) &&
  !!stoppedAt(ship) && own(stoppedAt(ship)!);

export function canProvision(ship: ShipView, ships: readonly ShipView[], own: (bodyId: string) => boolean) {
  if (!(ship.crewCount > 0) || ['personal', 'probe'].includes(ship.hullCategory) || !BERTHED.includes(ship.status)) return false;
  const site = stoppedAt(ship);
  if (site && own(site)) return true;
  const host = ships.find((s) => s.id === ship.followShipId);
  return !!host && ['idle', 'hovering'].includes(host.status);
}

/** A hull at rest in a warehouse, free to be handled. */
export const storedHull = (ship: ShipView) => ship.status === 'warehoused' && !ship.custody && !ship.retrievesAt;

/** A stored hull that waits for an accessory. */
export const canFitStored = (ship: ShipView) => storedHull(ship) && !ship.installingItem;

/** Only the owner of the dock gets the hold-to-world controls. */
export const canUnload = (ship: ShipView, own: (id: string) => boolean): ship is ShipView & { dockedBodyId: string } =>
  ship.containers > 0 && ship.status === 'docked' && !!ship.dockedBodyId && own(ship.dockedBodyId);

export const canDisassemble = (piece: GearDef) => !piece.design && piece.key !== COLONIZER_ITEM_KEY;

/** The workshop opens with this many Forged in its order field. */
export const RECYCLE_DEFAULT = 10;
export const canRecycle = (capacity: number, forged: Parameters<typeof recycleLimit>[0], population: number) =>
  capacity > 0 && recycleLimit(forged, population) > 0;

/** Stock inspection and the order review count the same days of wear. */
export function recyclingPlan(planet: PlanetDetail, count: number, forged: Parameters<typeof recycleLimit>[0]) {
  const { workshop, forged: state } = planet.peoples;
  return recycleForecast({ count, forged, population: planet.population, capacity: workshop.capacity,
    awake: state.awakeShare ?? 1, maintained: state.maintained });
}

export const hasMerchants = (powers: readonly Archetype[]) =>
  powers.length > 0 && powers.every((a) => a === 'mercantile');

export const canScoopHere = (ship: ShipView) =>
  ship.junkCollector && !ship.followShipId && ['hovering', 'idle'].includes(ship.status);
