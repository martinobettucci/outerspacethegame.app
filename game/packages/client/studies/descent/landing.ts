/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import { COMBAT, groundFire, UNITS, type UnitKey, type AtmosphericTarget } from '@atg/shared';
import type { ApproachPhase as Phase } from './ApproachSelector';
import type { SquadObjective } from './SquadDirective';

export interface Order {
  trial: boolean;
  prepare: boolean;
  shield: boolean;
  objective: SquadObjective;
  veteran: boolean;
}
export const station: Record<Phase, AtmosphericTarget> = {
  orbit: 'space',
  hover: 'hover',
  descent: 'landing',
  surface: 'landed',
};
export const carrierHP = 340;
const strike = 210;
export type Contact = 'fighter' | 'turret_light' | 'cannon' | 'tank_ground';
export type Targets = Record<Contact, number>;
export const deployment: Targets = {
  fighter: 165,
  turret_light: UNITS.turret_light.hpL1,
  cannon: UNITS.cannon.hpL1,
  tank_ground: UNITS.tank_ground.hpL1,
};
export const opening: Order = {
  trial: false,
  prepare: false,
  shield: false,
  objective: 'secure',
  veteran: false,
};
export const exposure: Record<SquadObjective, number> = { secure: 2, jam: 3, evacuate: 4 };
export const reach = (key: UnitKey, phase: Phase, trial: boolean, distance: number = COMBAT.bandPc) =>
  groundFire(key, 1, trial && key === 'cannon' && phase === 'orbit' ? 'hover' : station[phase], distance);

export type EventKind =
  | 'contact'
  | 'volley'
  | 'blocked'
  | 'loss'
  | 'touch'
  | 'depart'
  | 'task'
  | 'success';
export interface Moment {
  phase: Phase;
  kind: EventKind;
  hull: number;
  targets: Targets;
  /** Elapsed sequence seconds at cue, relative to each destructive shot. */
  sinceShot: Partial<Record<Contact, number>>;
  /** Both orders are locked before a single hit is applied. */
  exchange?: { attacker: Contact; defender: Contact; out: number; incoming: number; saved: number };
  task: number;
  step: number;
  duration: number;
}
/** A closed exercise. No captain, local save, order endpoint or game time. */
export function sortie(order: Order) {
  const frames: Moment[] = [];
  let hull = carrierHP;
  const targets = { ...deployment };
  const sinceShot: Partial<Record<Contact, number>> = {};
  const add = (
    phase: Phase,
    kind: EventKind,
    duration: number,
    exchange?: Moment['exchange'],
    task = 0,
    step = 0,
  ) => {
    if (exchange && !targets[exchange.attacker]) sinceShot[exchange.attacker] = 0;
    frames.push({
      phase,
      kind,
      duration,
      hull,
      targets: { ...targets },
      sinceShot: { ...sinceShot },
      exchange,
      task,
      step,
    });
    for (const id of Object.keys(sinceShot) as Contact[]) sinceShot[id] = sinceShot[id]! + duration / 1000;
  };
  function shot(phase: Phase, attacker: Contact, defender: Contact) {
    const power = defender === 'fighter' ? 55 : reach(defender, phase, order.trial);
    if (!power || !targets[attacker] || !targets[defender] || !hull)
      throw Error('Invalid exercise exchange');
    const saved = order.shield ? Math.floor(power / 4) : 0;
    const incoming = Math.min(hull, power - saved);
    const out = Math.min(targets[attacker], strike);
    targets[attacker] -= out;
    hull -= incoming;
    add(phase, 'volley', 2350, { attacker, defender, out, incoming, saved });
    if (hull === 0) add(phase, 'loss', 2000);
    return hull > 0;
  }
  add('orbit', 'contact', 2350);
  // One high interceptor. A prepared trial uses the first lock against the
  // longer-range gun. The surviving ship or emplacement fires next.
  if (order.trial) {
    const first = order.prepare ? 'cannon' : 'fighter';
    const second = order.prepare ? 'fighter' : 'cannon';
    if (!shot('orbit', first, 'cannon') || !shot('orbit', second, second)) return frames;
  } else if (!shot('orbit', 'fighter', 'fighter')) return frames;
  add('hover', 'contact', 2850);
  if (!order.trial && !shot('hover', 'cannon', 'cannon')) return frames;
  if (!shot('hover', 'turret_light', 'turret_light')) return frames;
  if (!order.trial) {
    add('descent', 'blocked', 2400);
    return frames;
  }
  add('descent', 'contact', 3000);
  while (targets.tank_ground > 0) {
    if (!shot('descent', 'tank_ground', 'tank_ground')) return frames;
  }
  add('descent', 'touch', 2700);
  add('surface', 'depart', 4180);
  const steps = exposure[order.objective] - Number(order.veteran);
  for (let i = 1; i <= steps; i++) add('surface', 'task', 2300, undefined, i / steps, i);
  add('surface', 'success', 2400, undefined, 1, steps);
  return frames;
}

/** End-of-film preview of an inaccessible station has no new events. */
export function stopAt(frames: Moment[], phase: Phase) {
  const i = frames.findIndex((f) => f.phase === phase);
  return i >= 0 ? i : frames.length - 1;
}
/** A selected shot is cued in flight. A selected landing is already on the ground.
 * Playback resumes exactly there, without reversing the ramp or the crew. */
export function seekOffset(frame: Moment, playing: boolean) {
  if (playing || (frame.phase === 'orbit' && frame.kind === 'contact')) return 0;
  return frame.duration * (frame.exchange ? 0.34 : 1);
}

export function approachBalance() {
  const outcomes: Record<'loss' | 'blocked' | 'success', number> = { loss: 0, blocked: 0, success: 0 };
  const all = [];
  for (const trial of [true, false])
    for (const shield of [true, false])
      for (const prepare of [true, false])
        for (const objective of Object.keys(exposure) as SquadObjective[])
          for (const veteran of [false, true]) {
            const order = { trial, shield, prepare, objective, veteran };
            const frames = sortie(order),
              last = frames[frames.length - 1]!;
            if (last.kind !== 'loss' && last.kind !== 'blocked' && last.kind !== 'success')
              throw Error('Missing outcome');
            outcomes[last.kind]++;
            all.push({ order, frames, last });
          }
  return { outcomes, all };
}
