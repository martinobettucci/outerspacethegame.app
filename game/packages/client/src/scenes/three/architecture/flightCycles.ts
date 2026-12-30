/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
import type { Group } from 'three';
import { TAU, type XYZ } from '../atelier';
import { mountPlans } from './motionPlan';
import { flightIndicators } from './flightPanel';
import { processPose, type ProcessPose, ProductionLine } from './stroke';

/** Visible seconds at full duty. The same shaft turns the radar and its
 * drive wheel, or the dome and the rule underneath it. No clock here. */
const stroke = (seconds: number, period: number) => .5 - .5 * Math.cos(TAU * seconds / period);
export const flightCycles = {
  watch: (q: ProcessPose) => TAU * q.time / 12,
  gate: (q: ProcessPose, index: number) => stroke(q.flight?.berths[index] ?? 0, 6),
  wing: (q: ProcessPose) => stroke(q.time, 5),
  crane: (q: ProcessPose) => stroke(q.time, 8),
  lens: (q: ProcessPose) => stroke(q.flight?.optics ?? q.seconds, 6),
  jaws: (q: ProcessPose) => stroke(q.flight?.coupling ?? q.seconds, 4),
  sky: (q: ProcessPose) => .17 * q.time,
  elevation: (q: ProcessPose) => .065 * Math.sin(TAU * q.time / 20),
  tilt: (q: ProcessPose) => .05 * Math.sin(TAU * q.time / 16),
  focus: (q: ProcessPose) => stroke(q.time, 6),
  weather: (q: ProcessPose) => TAU * q.time / 14,
  scan: (q: ProcessPose) => stroke(q.time, 12),
  sight: (q: ProcessPose) => .55 * Math.sin(TAU * q.time / 12),
  baseline: (q: ProcessPose) => stroke(q.time, 10),
  relay: (q: ProcessPose) => TAU * q.time / 8,
  relayLift: (q: ProcessPose) => stroke(q.time, 8),
};

/** The two rail stops bound the entire stroke, including a reading
 * frozen halfway through a check or while another bench is moving. */
export function rail(line: ProductionLine, name: string, path: XYZ,
    fraction: (q: ProcessPose) => number, draw: () => void) {
  const low = path.map(v => Math.min(v, 0)) as XYZ, high = path.map(v => Math.max(v, 0)) as XYZ;
  line.move(name, { kind: 'travel', low, high, path }, (joint, q) => {
    const t = fraction(q);
    joint.shift(t * path[0], t * path[1], t * path[2]);
  }, draw);
}

export class FlightLine extends ProductionLine {
  override attach(model: Group) {
    mountPlans(model, [this], processPose, undefined, flightIndicators(model));
  }
}

/** The turntable carries the entire fork. Elevation is measured in the
 * local frame of that fork. One matrix turns the whole head in azimuth. */
export class PointingMount extends ProductionLine {
  readonly head: ProductionLine;
  constructor(level: number, base: ProductionLine['kit'], rotor: ProductionLine['kit'],
      private azimuth: (q: ProcessPose) => number) {
    super(base, level);
    this.head = new ProductionLine(rotor, level);
  }
  override attach(model: Group) {
    const fork = model.getObjectByName('pivot')!;
    fork.userData.poweredPlant = true;
    this.carriers.push(q => { fork.rotation.y = this.azimuth(q); });
    mountPlans(model, [this, this.head], processPose, undefined, flightIndicators(model));
  }
}
