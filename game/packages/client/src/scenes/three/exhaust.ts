/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM.md §§6,9 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
/** @spec docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
import type * as T from 'three';
import { type XYZ, seedOf } from './atelier';
import { sampleBurn, type Burn } from './burn';
import { nozzle, type Burn as JetControl } from './nozzle';
import type { ShipView } from '../../api';

export function exhaust(origin: XYZ, r: number, colour: number, phase: number, detailed: boolean) {
  const plume = nozzle(origin, r, colour, phase, detailed);
  plume.name = 'plume';
  return plume;
}

export function plumeClock(ship: T.Group) {
  const jets: JetControl[] = [];
  ship.traverse((part) => {
    if (typeof part.userData.burn === 'function') jets.push(part.userData.burn);
  });
  return (time: number, state: Burn | boolean) => {
    for (const jet of jets) {
      // Combat recordings only have transit or stopped. Don't invent an ETA.
      if (typeof state === 'boolean') jet(time, state ? 0.9 : 0, state ? 0.68 : 0, 0);
      else jet(time, state.heat, state.thrust, state.brake);
    }
  };
}

export type DriveRecord = Partial<Pick<ShipView, 'id' | 'status' | 'mission' | 'followShipId' | 'name'>>;
type Journey = NonNullable<DriveRecord['mission']>;

/** One instance per viewport contact. The last known ETA bridges the poll
 * that retires a mission. A stowed hull never borrows its carrier's heat. */
export class EngineLog {
  private id?: string;
  private seed = 0;
  private leg?: Journey;
  private end = 0;
  private duration = 0;
  sample(ship: DriveRecord, now: number, seconds: number, still: boolean, leader?: DriveRecord): Burn {
    const id = ship.id ?? ship.name ?? '';
    const stowed = ship.status === 'docked' && !!ship.followShipId;
    if (this.id !== id || stowed) {
      this.id = id;
      this.seed = seedOf(id) / 4294967296;
      this.leg = undefined;
      this.end = 0;
    }
    const course = leader ?? ship;
    const leg = !stowed && course.status === 'transit' ? course.mission : null;
    if (leg && leg !== this.leg) {
      this.leg = leg;
      this.end = Date.parse(leg.flightEndsAt ?? leg.arrivesAt);
      this.duration = (this.end - Date.parse(leg.departedAt)) * 0.001;
    }
    const since = (now - this.end) * 0.001;
    if (this.leg && this.duration > 0 && since < 5) {
      if (leg && since < 0)
        return sampleBurn(seconds, this.seed, this.duration, this.duration + since, 'flight', still);
      if (since >= 0) return sampleBurn(seconds, this.seed, this.duration, since, 'coast', still);
      // A terminated course must not heat the drive when its original ETA arrives.
      this.leg = undefined;
    }
    const free = ship.status === 'hovering' || ship.status === 'idle';
    return sampleBurn(seconds, this.seed, 0, 0, stowed ? 'guest' : free ? 'hover' : 'parked', still);
  }
}
