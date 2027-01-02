/** @spec docs/BACKLOG.md#O1-78 | docs/AUDIO_PLAN.md §13 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import type { MachineSound, RoomHit } from '@atg/shared';

type Place = readonly [number, number, number];
/** Something that sounds as long as it does what makes the sound. */
export interface Voice { id: string; clip: MachineSound; at: Place; /** From 0 to 1, one metre away from it. */ power: number; rate?: number; /** It goes on while the picture stands still. */ steady?: boolean }
/** Something that happens once. */
export interface Strike { hit: RoomHit; at: Place; power: number }
export interface Heard { voices: readonly Voice[]; strikes: readonly Strike[] }

/** Speed under which nothing is heard to move. */
const REST = 0.02;
const clamp = (x: number) => Math.min(1, Math.max(0, x));

/** What sounds in a room, and where. Every sound comes from the state that also
 * draws the picture: what does not move is silent, and what is not there has no voice. */
export class Chorus implements Heard {
  readonly voices: Voice[] = [];
  readonly strikes: Strike[] = [];
  private last = new Map<string, number>();
  private dt = 0;
  constructor(private readonly still: readonly Voice[] = []) { this.voices.push(...still); }

  /** Opens one step of the clock. `dt` is zero for a still picture. */
  begin(dt: number) {
    this.dt = dt;
    this.strikes.length = 0;
    this.voices.length = 0;
    this.voices.push(...this.still);
  }
  /** How fast a measure changes, in its own unit a second. The first reading is at rest. */
  speed(id: string, value: number) {
    const was = this.last.get(id);
    this.last.set(id, value);
    return was === undefined || this.dt <= 0 ? 0 : (value - was) / this.dt;
  }
  /** The measure passes this value upwards during this step. */
  passes(id: string, value: number, mark: number) {
    const was = this.last.get(id);
    this.last.set(id, value);
    return was !== undefined && this.dt > 0 && was < mark && value >= mark;
  }
  strike(hit: RoomHit, at: Place, power = 1) { if (this.dt > 0) this.strikes.push({ hit, at, power: clamp(power) }); }
  /** A motor: louder and higher with its speed, silent at rest. `full` is its usual speed. */
  motor(id: string, clip: MachineSound, at: Place, speed: number, full: number, power: number) {
    const v = Math.abs(speed);
    if (this.dt <= 0 || v < REST * full) return;
    const k = clamp(v / full);
    this.voices.push({ id, clip, at, power: power * Math.sqrt(k), rate: 0.82 + 0.2 * k });
  }
  voice(v: Voice) { if (this.dt > 0) this.voices.push(v); }
}
