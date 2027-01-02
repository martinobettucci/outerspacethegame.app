/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §5.1/14.6 | docs/MANUAL_PLAN.md §5 | docs/ASSET_PIPELINE.md §10 */
import { Atelier, paint as p } from '../atelier';

/** Stacked corrugated modules under a lifting frame. Each tier is a detachable
 * rack with its own roller doors, locking bars and diagonal tie straps. */
export function holdExtension(a: Atelier, grade: number) {
  const sides = [-1, 1];
  const step = 0.48;
  const foot = -0.34;
  const top = foot + step * grade;
  const trim = grade === 1 ? p.ochre : p.mint;
  a.box(p.carbon, [0, foot, 0], [1.58, 0.11, 1.08]);
  for (let row = 0; row < grade; row++) {
    const y = foot + step * (row + 0.5);
    const paint = row === 0 ? p.ochre : p.mint;
    a.box(p.joint, [0, y, 0], [1.42, 0.45, 0.92]);
    for (const s of sides) {
      // The broad face has a ribbed skin and reinforced corners.
      const z = s * 0.48;
      a.box(paint, [0, y, z], [1.35, 0.39, 0.075]);
      for (let k = -6; k <= 6; k++) {
        a.box(paint, [k * 0.096, y, z + s * 0.036], [0.048, 0.34, 0.036]);
      }
      a.box(p.frost, [-0.36, y + 0.055, s * 0.54], [0.27, 0.135, 0.013]);
      for (let k = 0; k < 5; k++) {
        a.box(p.joint, [-0.46 + k * 0.048, y + 0.05, s * 0.551], [0.01 + (k % 3) * 0.01, 0.09, 0.01]);
      }
      a.box(p.steel, [0, y + step / 2, z], [1.48, 0.05, 0.1]);
      // Twin doors face both ends of the cradle.
      for (const d of sides) {
        const x = s * 0.724;
        const door = d * 0.213;
        a.box(paint, [x, y, door], [0.05, 0.38, 0.396]);
        for (const offset of sides) {
          const bar = door + 0.108 * offset;
          a.box(p.steel, [x + 0.04 * s, y, bar], [0.038, 0.376, 0.025]);
          a.box(p.frost, [x + 0.068 * s, y - 0.055, bar], [0.026, 0.05, 0.067]);
        }
        a.lamp(p.amber, [x + 0.061 * s, y + 0.125, door], [0.015, 0.027, 0.077]);
      }
    }
  }
  for (const s of sides) {
    for (const d of sides) {
      const x = d * 0.735;
      a.box(p.slate, [x, (top + foot) / 2, s * 0.505], [0.12, top - foot + 0.11, 0.136]);
      a.box(trim, [x, top, s * 0.505], [0.16, 0.142, 0.16]);
      a.lamp(p.ice, [x, top, s * 0.59], [0.078, 0.033, 0.015]);
      a.beam(p.joint, [d * 0.07, foot, s * 0.56], [d * 0.64, top, s * 0.56], 0.023, 0.023, false, 8);
    }
    a.box(p.steel, [0, top, s * 0.482], [1.5, 0.12, 0.1]);
    a.box(p.slate, [s * 0.46, top, 0], [0.16, 0.113, 1.03]);
    a.box(p.brass, [s * 0.46, top + 0.085, 0], [0.095, 0.066, 0.37]);
    a.box(p.carbon, [s * 0.46, top + 0.085, 0], [0.1, 0.028, 0.25]);
  }
  a.box(trim, [0, top + 0.021, 0], [1.03, 0.065, 0.71]);
  for (let i = 0; i < grade; i++) {
    const x = (i - (grade - 1) / 2) * 0.192;
    a.box(p.joint, [x, top + 0.063, 0], [0.145, 0.023, 0.54]);
    a.box(p.frost, [x, top + 0.08, 0], [0.081, 0.013, 0.49]);
  }
}
