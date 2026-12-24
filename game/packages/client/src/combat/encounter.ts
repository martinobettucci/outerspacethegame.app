/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2/§3/§4/§7/§8 | docs/OVERHAUL.md §O1 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import {
  combatDistance, type CombatHit, type CombatReport, type CombatShip,
  type CombatSilhouette, type GroundVehicle, type ShipContact, type UnitKey, type UnitState,
} from '@atg/shared';
import type { HullAppearance } from '../scenes/three/vessels';
import { format as englishFormat } from './copy';

type Figure =
  | { kind: 'ship'; model: HullAppearance }
  | { kind: 'unit'; key: UnitKey; level: number; status: UnitState | 'preview'; powered: boolean }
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
  left: Actor;
  right?: Actor;
  flash?: Flash;
  distance?: number;
  historical?: boolean;
}

function vessel(ship: CombatShip | ShipContact): Actor {
  const hardware = 'stats' in ship ? ship : ship.manifest;
  return { name: ship.name, figure: { kind: 'ship', model: {
    hullCategory: ship.category, hullSize: ship.size, probeLevel: ship.probeLevel, status: ship.status,
    engineType: hardware?.engineType, accessories: hardware?.accessories, upgrades: hardware?.upgrades,
  } } };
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
  return JSON.stringify([scene.left.figure,scene.right?.figure]);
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
