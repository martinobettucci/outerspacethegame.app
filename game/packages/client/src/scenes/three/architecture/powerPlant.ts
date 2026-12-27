/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/DESIGN_SYSTEM_APP.md §§14.138, 14.143–14.145 | docs/MOVEMENTS.md §§30–31 | docs/VARIANTS.md */
import { Atelier, coat, paint as p, TAU, type XYZ } from '../atelier';

/** Sealed converter drawers under the moving equipment. The open comb is on
 * the positive Z face. Only the two insulated leads meet the tower base. */
export function converters(level: number, a: Atelier, colour: number) {
  a.as('footing', () => {
    a.box(coat.concrete(0x818b95), [0, .096, 0], [.51, .025, .613]);
    a.drum(p.slate, [0, .117, 0], .16, .038, .151, 12);
    a.drum(p.steel, [0, .14, 0], .127, .016, .127, 12);
  });
  for (let i = 0; i < 8; i++) {
    const t = TAU * i / 8;
    a.drum(p.brass, [.111 * Math.cos(t), .151, .111 * Math.sin(t)], .011, .01, .011, 6);
  }
  for (const sign of [-1, 1]) {
    const x = .076 * sign;
    a.beam(sign < 0 ? colour : p.carbon, [x, .124, .112], [x, .124, .228], .012);
    a.drum(p.steel, [x, .124, .164], .016, .019, .016, 10, [Math.PI / 2, 0, 0]);
  }
  a.box(p.joint, [0, .126, .26], [.162 * level, .038, .105]);
  for (let i = 0; i < level; i++) {
    const x = .16 * (i - (level - 1) / 2);
    a.as('plant', () => {
      a.box(coat.cladding(p.pearl), [x, .174, .259], [.15, .076, .112]);
      a.box(colour, [x - .052, .178, .317], [.029, .061, .007]);
      a.box(p.carbon, [x + .017, .174, .316], [.089, .054, .006]);
      for (let k = -1; k <= 1; k++)
        a.box(p.frost, [x + .017, .174 + k * .013, .32], [.075, .004, .004]);
    });
    a.lamp(p.mint, [x - .052, .197, .322], [.016, .009, .004]);
  }
  for (const x of [-.178, .178]) {
    a.drum(p.carbon, [x, .132, -.206], .044, .049, .043, 10);
    a.drum(colour, [x, .173, -.206], .041, .036, .037, 10);
    a.drum(p.steel, [x, .197, -.206], .034, .012, .034, 10);
  }
  a.beam(p.brass, [-.178, .14, -.206], [.178, .14, -.206], .016);
  a.beam(p.steel, [0, .14, -.206], [0, .14, -.098], .021);
}

/** Bearings stay on the axis. Collars also give the player a scale on the mast. */
export function post(a: Atelier, top: number, accent: number) {
  const lower = .15, height = top - lower;
  a.as('member', () => {
    a.drum(p.slate, [0, .175, 0], .091, .059, .069, 12);
    a.drum(p.frost, [0, (top + lower) / 2, 0], .046, height, .028, 12);
    for (const [phase, radius] of [[.16, .049], [.5, .042], [.86, .034]] as const) {
      const centre: XYZ = [0, lower + phase * height, 0];
      a.drum(accent, centre, radius, .022, radius, 12);
    }
  });
}
