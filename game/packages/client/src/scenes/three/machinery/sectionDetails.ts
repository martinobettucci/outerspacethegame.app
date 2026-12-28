/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
import { paint as p, TAU, type Atelier, type XYZ } from '../atelier';
import type { MotionPlan } from '../architecture/motionPlan';
import { person } from './serviceStation';

export const across: XYZ = [0, 0, Math.PI / 2], towards: XYZ = [Math.PI / 2, 0, 0];

/** The cut edge of a round jacket. Each folded plate has thickness.
 * Leave the front open to show the internals, including from above. */
export function jacket(a: Atelier, [x, y, z]: XYZ, r: number, height: number, metal: number = p.pearl) {
  const pitch = TAU / 20;
  for (let i = -6; i <= 6; i++) {
    const t = i * pitch;
    a.box(Math.abs(i) === 6 ? p.ochre : metal,
      [x + r * Math.sin(t), y, z - r * Math.cos(t)],
      [2 * r * Math.tan(pitch / 2), height, .008], [0, -t, 0]);
  }
}

/** Fixed console and a 1.74 m operator. The suit folds to a point on
 * the deck when unstaffed. It has no moving shift of its own. */
export function desk<P extends { time: number; engaged: number }>(
  line: MotionPlan<P>, name: string, foot: XYZ,
) {
  const a = line.kit, [x, y, z] = foot;
  line.fixed(name, () => {
    a.box(p.slate, [x, y + .035, z - .051], [.073, .07, .032]);
    a.box(p.steel, [x, y + .072, z - .051], [.078, .004, .046]);
    a.box(p.carbon, [x, y + .085, z - .068], [.075, .023, .009]);
    for (let i = -1; i <= 1; i++) {
      a.lamp(i ? p.amber : p.blue, [x + .022 * i, y + .086, z - .063], [.016, .009, .002]);
      a.box(i ? p.terra : p.frost, [x + .019 * i, y + .076, z - .037], [.009, .004, .009]);
    }
  });
  line.move(name + '/worker', { kind: 'travel', low: [0, 0, 0], high: [0, 0, 0] }, (joint, q) => {
    const off = Number(!q.engaged);
    joint.transform(x * off, y * off, z * off, 1 - off);
  }, () => person(a, foot, true));
}

/** A single fuel cell uses the same ochre case, tie rods, contact
 * and green collar as the goods carried in a shipment. */
export function cell(a: Atelier, [x, y, z]: XYZ) {
  a.drum(p.steel, [x, y + .004, z], .029, .008, .029, 12);
  a.drum(p.ochre, [x, y + .055, z], .027, .094, .027, 12);
  for (const s of [-1, 1]) for (const t of [-1, 1])
    a.box(p.carbon, [x + s * .019, y + .055, z + t * .019], [.005, .094, .005]);
  a.drum(p.steel, [x, y + .106, z], .029, .008, .021, 12);
  a.drum(p.lime, [x, y + .113, z], .018, .006, .018, 12, undefined, true);
  a.drum(p.brass, [x, y + .119, z], .011, .006, .009, 8);
}
