/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O4-14 | docs/COMBAT.md §25 | docs/ANIMATION.md §12 | docs/DESIGN_SYSTEM_APP.md §14.74 | docs/MANUAL_PLAN.md §10.53 | docs/DAT.md §14.54 */
/** @spec docs/BACKLOG.md#O4-11 | docs/COMBAT.md §22 | docs/ANIMATION.md §10 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.71 | docs/DAT.md §14.50 | docs/MANUAL_PLAN.md §10.50 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2/§3/§4/§7/§8 | docs/OVERHAUL.md §O1 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import {
  combatDistance, type OrbitalSite,type RaidWorld,type CombatHit, type CombatReport, type CombatShip,
  type CombatSilhouette, type GroundVehicle, type ShipContact, type UnitKey, type UnitState,
} from '@atg/shared';
import type { HullReading } from '../scenes/three/hullDrive';
import type { HullAppearance } from '../scenes/three/vessels';
import { format as englishFormat } from './copy';

export type ContactModel = HullAppearance & HullReading;
type Figure =
  | { kind: 'ship'; model: ContactModel }
  | { kind: 'unit'; key: UnitKey; level: number; status: UnitState | 'preview'; powered: boolean }
  | { kind: 'planet'; site: OrbitalSite; rate?: number }
  | { kind: 'screen' | 'structure' };

export interface Actor { name: string; figure: Figure }

export interface Flash {
  stamp: string;
  round: number;
  damage: number;
  counter: number;
  leftLost: boolean;
  rightLost: boolean;
}

export interface Encounter {
  terrain?: import('./battleField').BattleField;
  left: Actor;
  right?: Actor;
  flash?: Flash;
  distance?: number;
  historical?: boolean;
}

/** Limit the scene to public visual traits. A named raid target can
 * also carry an owner, locks and building intel, none of which belong here. */
export function surfaceFigure(world?:RaidWorld, rate?: number):Figure{
 if(!world?.appearance)return {kind:'screen'}
 const {id,x,y}=world,{climate,size,artificial}=world.appearance
 return {kind:'planet',site:{id,x,y,climate,size,artificial},rate}
}

export function orbitalEncounter(ship:CombatShip,world?:RaidWorld,rate?:number):Encounter{
 const left=vessel(ship)
 if(!world||ship.status!=='hovering'||ship.bodyId!==world.id)return {left}
 return {left,right:{name:world.name,figure:surfaceFigure(world,rate)}}
}

/** Only the supplied appearance and service indicators cross into the
 * sight. No identity, cargo, itinerary or private numbers on the figure. */
export function contactModel(ship: CombatShip | ShipContact): ContactModel {
  const hardware = 'stats' in ship ? ship : ship.manifest;
  const condition = hardware && hardware.maxHp > 0
    ? Math.max(0, Math.min(1, hardware.hp / hardware.maxHp)) : undefined;
  const sighting = 'stats' in ship
    ? { condition, watch: ship.crew > 0, empty: ship.fuel <= 0 }
    : { condition };
  return {
    sighting,
    hullCategory: ship.category, hullSize: ship.size, probeLevel: ship.probeLevel, status: ship.status,
    engineType: hardware?.engineType, accessories: hardware?.accessories, upgrades: hardware?.upgrades,
  };
}

function vessel(ship: CombatShip | ShipContact): Actor {
  return { name: ship.name, figure: { kind: 'ship', model: contactModel(ship) } };
}

function silhouette(shape: CombatSilhouette): Figure {
  if (shape.kind === 'ship') return { kind: 'ship', model: { hullCategory: shape.category, hullSize: shape.size } };
  if (shape.kind === 'unit') return { kind:'unit', key:shape.key, level:shape.level, status:'installed', powered:true };
  return { kind:shape.kind };
}

function flash(report: CombatReport, hit: CombatHit, index: number, reverse = false): Flash {
  const visual = hit.replay!;
  return {
    stamp: report.id + '/' + index, round: report.round ?? 0,
    damage: reverse ? visual.returnDamage : hit.damage,
    counter: reverse ? hit.damage : visual.returnDamage,
    leftLost: reverse ? visual.targetLost : visual.sourceLost,
    rightLost: reverse ? visual.sourceLost : visual.targetLost,
  };
}

export function replayEncounter(report: CombatReport, index: number): Encounter | null {
  const hit = report.hits[index];
  if (!hit?.replay) return null;
  return {
    left: { name:hit.source, figure:silhouette(hit.replay.from) },
    right: { name:hit.target, figure:silhouette(hit.replay.to) },
    flash: flash(report,hit,index), historical:true,
  };
}

function ours(shape: CombatSilhouette, id: string) {
  return 'ownId' in shape && shape.ownId === id;
}

/** Never animate a nearby bystander because another player happened to
 * reuse the same hull name. If the sighting is ambiguous, keep the exact
 * exchange in its incident report instead. */
export function liveEncounter(
  ship: CombatShip, contact?: ShipContact, report?: CombatReport, all: ShipContact[] = [],
): Encounter {
  const shot: Encounter = { left:vessel(ship) };
  if (!contact) return shot;
  shot.right = vessel(contact);
  shot.distance = combatDistance(ship,contact);
  if (!report || all.filter((s) => s.name === contact.name && s.size === contact.size &&
      s.category === contact.category).length > 1) return shot;
  const matches = (shape: CombatSilhouette, name: string) => name === contact.name
    && shape.kind === 'ship' && shape.category === contact.category && shape.size === contact.size;
  for (const [index,hit] of report.hits.entries()) {
    if (!hit.replay) continue;
    const { from, to } = hit.replay;
    const outgoing = ours(from,ship.id) && matches(to,hit.target);
    if (outgoing || (ours(to,ship.id) && matches(from,hit.source))) {
      shot.flash = flash(report,hit,index,!outgoing);
      break;
    }
  }
  return shot;
}

export function inspectUnit(key: UnitKey, level: number, unit?: GroundVehicle, recent?: CombatReport, format=englishFormat): Encounter {
  const shot: Encounter = {
    left:{ name:format.selectedUnit(key,level), figure:{
      kind:'unit', key, level, status:unit?.status ?? 'preview', powered:unit?.powered ?? false,
    } },
  };
  if (!unit || !recent) return shot;
  for (const [index,hit] of recent.hits.entries()) {
    if (!hit.replay) continue;
    const { from, to } = hit.replay;
    const outgoing = ours(from,unit.id);
    if (!outgoing && !ours(to,unit.id)) continue;
    shot.right = { name: outgoing ? hit.target : hit.source, figure:silhouette(outgoing ? to : from) };
    shot.flash = flash(recent,hit,index,!outgoing);
    break;
  }
  return shot;
}

/** Scene rebuilds are tied to visual changes. A new position, hull
 * reading, report or label update keeps the same scene and camera. */
export function appearanceKey(scene: Encounter): string {
  return JSON.stringify([scene.left.figure,scene.right?.figure,scene.terrain]);
}

export const IMPACT_AT = .64;
export const BURST_END = 2.25;
export function exchangeFrame(seconds: number) {
  const progress = Math.max(0,Math.min(1,(seconds - .19)/(IMPACT_AT - .19)));
  const after = seconds - IMPACT_AT;
  const muzzle = Math.max(0,1-Math.abs(seconds-.21)/.15);
  const blast = after >= 0 ? Math.max(0,1-after/.49) : 0;
  const recoil = seconds < .16 ? 0 : Math.max(0,Math.sin((seconds-.16)*8.5)) * Math.exp(-7*(seconds-.16));
  return { progress, after, muzzle, blast, recoil,
    flight:progress > 0 && progress < 1, ended:seconds >= BURST_END };
}
