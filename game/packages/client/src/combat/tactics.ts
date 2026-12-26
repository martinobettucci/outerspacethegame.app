/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O4-10 | docs/COMBAT.md §21 | docs/DAT.md §14.48 | docs/DESIGN_SYSTEM_APP.md §14.69 | docs/MANUAL_PLAN.md §10.48 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/DESIGN_GUIDE.md §6/§9.2/§10 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import {
  COMBAT, MIN_CREW, combatDistance, groundFire,
  type CombatShip, type GroundVehicle, type GroundWorld, type RaidWorld,
  type ShipContact, type Vec2,
} from '@atg/shared';
import { detailText } from '../i18n/problems';
import type { Language } from '../i18n/terms';
import { english } from './copy';

export function commandLock(ship: CombatShip, {copy,format}:Pick<typeof english,"copy"|"format">=english): string | null {
  if (ship.category !== 'combat') return copy.combatOnly;
  if (ship.engagement) return copy.alert;
  if (ship.anchored) return copy.anchored;
  if (ship.occupied) return copy.occupied;
  if (ship.status !== 'idle' && ship.status !== 'hovering') return copy.unready;
  if (ship.fuel <= 0) return copy.speedLow;
  if (ship.size && ship.crew < MIN_CREW[ship.size]) return format.resupply(MIN_CREW[ship.size] - ship.crew);
  return ship.stats.canFire ? null : copy.unready;
}

/** Never infer fuel or crew from foreign manifests. Boarding eligibility
 * is checked again by the server and never reveals precise reserves. */
export function contactLocks(ship: CombatShip, contact: ShipContact, {copy,format}:Pick<typeof english,"copy"|"format">=english) {
  const distance = combatDistance(ship, contact);
  const shared = contact.protected ? copy.protectedTarget : commandLock(ship,{copy,format});
  const fire = shared ?? (distance > ship.stats.rangePc + 1e-8 ? copy.outOfRange : null);
  const board = shared ?? (contact.category === 'probe' ? copy.boardImpossible
    : distance > COMBAT.boardingPc ? copy.boardRange
    : !['idle','hovering','stranded','docked'].includes(contact.status) ? copy.noBoard : null);
  return { distance, fire, board };
}

/** Why the server refuses a raid or an occupation of this world, in the active language. */
export function planetLocks(world: RaidWorld, lang: Language): { raid: string | null; occupy: string | null } {
  return {
    raid: detailText(world.raidDetail, lang) ?? world.raidLock,
    occupy: detailText(world.occupyDetail, lang) ?? world.occupyLock,
  };
}

export function strikeCandidates(
  ships: CombatShip[], lead: CombatShip, destination: RaidWorld | ShipContact,
): CombatShip[] {
  return ships.filter((s) => s.id !== lead.id && !commandLock(s)
    && combatDistance(s, destination) <= s.stats.rangePc + 1e-8
    && (!('raidLock' in destination) || (s.status === 'hovering' && s.bodyId === destination.id)));
}

export function firingBand(world: GroundWorld, unit: GroundVehicle): ShipContact[] {
  return world.visitors.filter((c) => groundFire(unit.key, unit.level,
    c.status === 'hovering' ? 'hover' : c.status === 'docked' ? 'landed' : 'space',
    combatDistance(world, c)) > 0);
}

export interface ScopeGroup extends Vec2 { contacts: ShipContact[] }

/** Normalized -1…1 in both axes. Group coincident traces before they
 * become overlapping controls. Every sighting remains in the list. */
export function scopeGroups(center: Vec2, contacts: ShipContact[], radius: number): ScopeGroup[] {
  const groups: ScopeGroup[] = [];
  if (radius <= 0) return groups;
  for (const contact of contacts) {
    if (combatDistance(center, contact) > radius + 1e-8) continue;
    const point = { x: (contact.x - center.x) / radius, y: (contact.y - center.y) / radius };
    const nearby = groups.find((g) => combatDistance(point, g) < 0.39);
    if (nearby) nearby.contacts.push(contact);
    else groups.push({ ...point, contacts: [contact] });
  }
  return groups;
}

export function cycleGroup(group: ScopeGroup, selectedId?: string): ShipContact {
  const current = group.contacts.findIndex((c) => c.id === selectedId);
  return group.contacts[(current + 1) % group.contacts.length]!;
}

/** Never lower a precision order to blind targeting on refresh. */
export function raidChoice(planet:RaidWorld,focus:string){
 const chosen=planet.buildings?.find(b=>b.id===focus)
 return {chosen,lost:!!focus&&!chosen}
}
