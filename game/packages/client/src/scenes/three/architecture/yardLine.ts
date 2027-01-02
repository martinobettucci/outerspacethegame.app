/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
import { DynamicDrawUsage, Mesh, type BufferAttribute, type Group } from 'three';
import { partsOf } from '../jointSkin';
import type { DriveFrame } from './buildingDrive';
import { paint as p, TAU, type XYZ } from '../atelier';
import { angleAt, cycleAt, rails, travelAt, type Rail } from './yardTravel';
import { mountPlans } from './motionPlan';
import { processPose, ProductionLine, type ProcessPose } from './stroke';

export const axial: XYZ = [Math.PI / 2, 0, 0];
export const lengthwise: XYZ = [0, 0, Math.PI / 2];
export const both = [-1, 1] as const;
export type Shaft = 'main' | 'bench' | 'medium' | 'large';
const clock = (pose: ProcessPose, shaft: Shaft) => cycleAt(pose.yard?.[shaft] ?? 0, pose.phase);

export class YardLine extends ProductionLine {
  private readonly secondary = new Set<string>();
  override attach(root: Group) {
    mountPlans(root, [this], processPose, undefined, this.circuits(root));
  }
  slide(name: Rail, draw: () => void, shaft: Shaft = 'main') {
    const { span, seconds, delay } = rails[name];
    const low: XYZ = [0, 0, 0], high: XYZ = [0, 0, 0];
    for (const k of [0, 1, 2] as const) {
      low[k] = Math.min(0, span[k]);
      high[k] = Math.max(0, span[k]);
    }
    this.move(name, { kind: 'travel', low, high, path: span }, (joint, pose) => {
      const t = travelAt(angleAt(clock(pose, shaft), seconds, delay));
      joint.shift(span[0] * t, span[1] * t, span[2] * t);
    }, draw);
  }
  spin(name: string, hub: XYZ, axis: XYZ, period: number, draw: () => void, shaft: Shaft = 'main') {
    this.turn(name, hub, axis, -Math.PI, Math.PI, pose =>
      TAU * (clock(pose, shaft) % period) / period, draw);
  }
  indicator(name: string, at: XYZ, size: XYZ, shaft: Shaft = 'main', colour: number = p.blue) {
    const id = name + '/light';
    if (shaft === 'bench') this.secondary.add(id);
    this.fixed(id, () => this.kit.lamp(colour, at, size));
  }

  /** One material still carries the common site illumination. Switch the
   * colours of the two circuits separately, even on a held photograph.
   * Work lights stay dark until the first reading from a crewed order. */
  private circuits(root: Group) {
    const lamps = root.getObjectByName('lamps');
    if (!(lamps instanceof Mesh)) return;
    const colour = lamps.geometry.getAttribute('color') as BufferAttribute;
    const original = colour.array.slice();
    const common = new Set(['foundation', 'climate', 'yardDesk', 'yardDeck']);
    const spans = partsOf(lamps).map(p => ({
      start: p.first * 3, end: (p.first + p.count) * 3,
      site: common.has(p.name), bench: this.secondary.has(p.name),
    }));
    colour.setUsage(DynamicDrawUsage);
    let primary = -1, secondary = -1;
    return (frame: DriveFrame) => {
      const main = frame.yard?.mainOn ?? 0, bench = frame.yard?.benchOn ?? 0;
      if (main === primary && bench === secondary) return;
      primary = main;
      secondary = bench;
      const power = Math.max(main,bench);
      for (const span of spans) {
        const rate = span.site ? power : span.bench ? bench : main;
        const level = power ? rate / power : 0;
        for (let i = span.start; i < span.end; i++) colour.array[i] = level * original[i]!;
      }
      colour.needsUpdate = true;
    };
  }
  seat(name: string, draw: () => void) {
    this.fixed(name, () => this.kit.as('detail', draw));
  }
}

/** A ribbed roller with an index mark across its front face. */
export function pulley(line: YardLine, name: string, at: XYZ, r: number, thick: number,
  period: number, shaft: Shaft = 'main') {
  const a = line.kit, [x, y, z] = at;
  line.spin(name, at, [0, 0, 1], period, () => {
    a.drum(p.carbon, at, r, thick, r, 16, axial);
    a.drum(p.brass, [x, y, z + thick / 2], .84*r, .005, .80*r, 16, axial);
    a.drum(p.slate, [x, y, z + thick / 2 + .004], .54*r, .004, .54*r, 12, axial);
    for (let i = 0; i < 6; i++) {
      const t = i * Math.PI / 3;
      a.box(i ? p.steel : p.pearl, [x + .63*r*Math.cos(t), y + .63*r*Math.sin(t), z + thick/2 + .006],
        [.58*r, .15*r, .006], [0, 0, t]);
    }
    a.drum(p.joint, [x, y, z + thick/2 + .007], .23*r, .01, .23*r, 6, axial);
  }, shaft);
}
