/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/DESIGN_SYSTEM_APP.md §§14.138, 14.143–14.145 | docs/MOVEMENTS.md §§30–31 | docs/VARIANTS.md */
import { Atelier, paint as p } from '../atelier';
import { converters, post } from './powerPlant';

export const solarPivot = (level: number) => [.564, .666, .714][level - 1]!;

/** Centres and spans in the swivel frame. Used by the portrait, the colony
 * and the view from the foot of the same mast. */
export function solarLeaves(level: number) {
  const leaves: { x: number; z: number; width: number; depth: number }[] = [];
  for (const side of [-1, 1]) {
    if (level === 1) leaves.push({ x: side * .14, z: 0, width: .204, depth: .283 });
    else {
      for (const row of [-1, 1]) leaves.push({
        x: side * (level === 2 ? .191 : .222), z: row * .087, width: level === 2 ? .286 : .238, depth: .164,
      });
      if (level === 3) leaves.push({ x: 0, z: side * .249, width: .18, depth: .234 });
    }
  }
  return leaves;
}

export function build(level: number, a: Atelier) {
  converters(level, a, p.cobalt);
  const y = solarPivot(level);
  post(a, y - .025, p.ochre);
  if (level > 1) a.as('member', () => {
    for (const s of [-1, 1]) {
      a.beam(p.steel, [s * .157, .109, 0], [s * .036, .29, 0], .016, .009);
      a.box(p.ochre, [s * .157, .124, 0], [.054, .034, .068]);
      if (level === 3) a.beam(p.carbon, [s * .157, .14, 0], [-s * .03, .239, -.034], .009);
    }
  });
  a.ball(p.steel, [0, y, 0], [.044, .044, .044]);
  a.hoop(p.brass, [0, y - .019, 0], .04, .006);
}

/** A toothed metal frame, a separate glazed face and a copper collector.
 * The grid is physical, so the rims read even at a grazing angle. */
function leaf(a: Atelier, x: number, y: number, z: number, w: number, d: number) {
  a.as('sheet', () => {
    a.box(p.frost, [x, y, z], [w, .019, d]);
    a.box(p.joint, [x, y + .011, z], [w - .011, .006, d - .011]);
  });
  const nx = Math.round(w / .045), nz = Math.round(d / .045);
  const dx = (w - .016) / nx, dz = (d - .016) / nz;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const px = x + (i - (nx - 1) / 2) * dx, pz = z + (j - (nz - 1) / 2) * dz;
    const tint = [0x275895, 0x3066aa, 0x243f83, 0x356aa4][(i * 3 + j * 7) % 4]!;
    a.box(tint, [px, y + .015, pz], [dx - .0028, .004, dz - .0028]);
  }
  for (const side of [-1, 1]) {
    a.box(p.brass, [x + side * w * .252, y + .0177, z], [.0024, .0016, d - .014]);
    a.box(p.carbon, [x + side * w * .33, y - .014, z], [.012, .01, d - .009]);
  }
}

/** Draw the parked table on the works plan or in its own joint coordinates. */
function table(level: number, a: Atelier, pivot: number) {
  const y = pivot + .087;
  a.as('member', () => {
    a.drum(p.ochre, [0, pivot + .048, 0], .023, .06, .021, 12);
    a.drum(p.carbon, [0, y, 0], .036, .026, .036, 12);
    a.drum(p.brass, [0, y + .016, 0], .032, .012, .029, 12);
    a.box(p.steel, [0, y - .02, 0], [level === 1 ? .455 : .63, .024, .031]);
    if (level === 3) a.box(p.ochre, [0, y - .02, 0], [.032, .022, .687]);
  });
  for (const { x, z, width, depth } of solarLeaves(level)) leaf(a, x, y, z, width, depth);
}

export function parked(level: number, a: Atelier) {
  table(level, a, solarPivot(level));
}
export function assembly(level: number, kit: Atelier, front = false) {
  // The collector is kept clear. Climate deposits stay on the fixed mast
  // and footing, never on a face that moves from the sky to the horizon.
  const a = new Atelier(kit.sides, kit.density);
  table(level, a, 0);
  const g = a.finish('sun-table', front);
  g.position.y = solarPivot(level);
  // A low eastern sun for the still portrait. The world supplies the live normal.
  g.rotation.set(.28, 0, -.24);
  return g;
}
