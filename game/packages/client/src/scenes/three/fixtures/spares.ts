/** @spec docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/DAT.md §14.34 | docs/DESIGN_SYSTEM_APP.md §14.58 | docs/MANUAL_PLAN.md §10.35 */
import { Atelier, paint as p, type XYZ } from '../atelier';

const sideways: XYZ = [0, 0, Math.PI / 2];

/** Five independent hardpoints around a ceramic ballistic computer.
 * The numbered detents and empty cable well remain distinct in silhouette. */
export function routerCradle(a: Atelier) {
  a.box(p.slate, [0, -0.224, 0], [1.49, 0.242, 0.99]);
  a.box(p.joint, [0, -0.084, 0], [1.35, 0.052, 0.946]);
  for (const sign of [-1, 1]) {
    a.box(p.carbon, [sign * 0.634, 0.035, 0], [0.165, 0.24, 0.89]);
    for (let n = 0; n < 9; n++) {
      const z = (n - 4) * 0.091;
      a.box(p.steel, [sign * 0.7, 0.041, z], [0.14, 0.3, 0.042]);
      a.box(p.ochre, [sign * 0.737, 0.185, z], [0.049, 0.022, 0.042]);
    }
  }
  for (const [y, r, d, c] of [
    [-0.01, 0.51, 0.15, p.steel],
    [0.065, 0.488, 0.07, p.joint],
    [0.111, 0.449, 0.039, p.brass],
    [0.148, 0.424, 0.06, p.carbon],
    [0.237, 0.246, 0.136, p.frost],
    [0.308, 0.213, 0.045, p.joint],
    [0.336, 0.178, 0.04, p.glass],
  ] as const) {
    a.drum(c, [0, y, 0], r, d, r, 32);
  }
  for (let i = 0; i < 5; i++) {
    const t = i * Math.PI * 0.4,
      ct = Math.cos(t),
      st = Math.sin(t);
    const pos = (r: number, y: number): XYZ => [ct * r, y, -st * r];
    const rot: XYZ = [0, t, 0];
    a.box(p.frost, pos(0.385, 0.197), [0.245, 0.121, 0.198], rot);
    a.box(p.slate, pos(0.4, 0.266), [0.194, 0.036, 0.13], rot);
    a.lamp(p.amber, pos(0.413, 0.288), [0.082, 0.011, 0.04], rot);
    a.drum(p.brass, pos(0.303, 0.278), 0.029, 0.026, 0.029, 8);
    a.beam(p.joint, pos(0.466, 0.164), pos(0.545, -0.093), 0.048);
    a.beam(p.ochre, pos(0.454, 0.169), pos(0.514, -0.04), 0.026);
    for (const s of [-1, 1]) {
      const x = ct * 0.335 + s * st * 0.077,
        z = -st * 0.335 + s * ct * 0.077;
      a.drum(p.steel, [x, 0.255, z], 0.016, 0.031, 0.016, 8);
    }
    for (let j = 0; j <= i; j++)
      a.lamp(
        p.blue,
        [ct * 0.48 + st * (j - i / 2) * 0.025, 0.262, -st * 0.48 + ct * (j - i / 2) * 0.025],
        [0.02, 0.022, 0.011],
        rot,
      );
  }
  a.ball(p.blue, [0, 0.33, 0], [0.11, 0.065, 0.11], true, true);
  for (const s of [-1, 1]) {
    a.box(p.terra, [0, -0.2, s * 0.498], [0.7, 0.11, 0.025]);
    for (let j = 0; j < 7; j++)
      a.box(p.carbon, [(j - 3) * 0.091, -0.185, s * 0.516], [0.045, 0.082, 0.021], [0, 0, 0.4]);
  }
}

/** Two pressurized resin cells and a stack of fold-out alloy plates.
 * This is carried as a fitting, separate from the bulk steel supply. */
export function repairCradle(a: Atelier) {
  a.box(p.carbon, [0, -0.183, 0], [1.36, 0.312, 1.02]);
  for (let i = 0; i < 4; i++) {
    const h = -0.196 + i * 0.079;
    a.box(i % 2 ? p.frost : p.steel, [0, h, 0.024], [1.408, 0.06, 1.014]);
    for (const s of [-1, 1]) a.box(p.slate, [0, h, s * 0.517 + 0.024], [0.71, 0.031, 0.026]);
  }
  for (const s of [-1, 1]) {
    const z = s * 0.248;
    for (const [x, r, d, c] of [
      [0, 0.199, 1.06, p.terra],
      [0.532, 0.176, 0.085, p.frost],
      [-0.532, 0.176, 0.085, p.frost],
      [0.606, 0.131, 0.086, p.joint],
      [-0.606, 0.115, 0.106, p.carbon],
      [0.679, 0.101, 0.076, p.brass],
      [0.705, 0.074, 0.042, p.slate],
    ] as const) {
      a.drum(c, [x, 0.291, z], r, d, r, 22, sideways);
    }
    for (const end of [-1, 1]) {
      a.drum(p.carbon, [end * 0.364, 0.291, z], 0.215, 0.1, 0.215, 24, sideways);
      a.drum(p.steel, [end * 0.364, 0.291, z], 0.224, 0.066, 0.224, 24, sideways);
      a.box(p.joint, [end * 0.365, 0.044, z], [0.1, 0.139, 0.435]);
      a.box(p.brass, [end * 0.365, 0.508, z], [0.096, 0.037, 0.089]);
    }
    for (let i = -1; i <= 1; i++)
      a.box(p.pearl, [i * 0.079, 0.491, z], [0.036, 0.016, 0.149], [0, 0.37, 0]);
    a.box(p.slate, [-0.638, 0.003, s * 0.42], [0.186, 0.398, 0.125]);
    a.box(p.ochre, [-0.638, 0.161, s * 0.42], [0.202, 0.078, 0.147]);
    a.lamp(p.lime, [0.728, 0.288, z], [0.01, 0.026, 0.102]);
  }
  a.box(p.joint, [0, 0.26, 0], [1.13, 0.14, 0.132]);
  for (let n = 0; n < 5; n++)
    a.lamp(n < 4 ? p.lime : p.red, [0.16 - n * 0.085, 0.335, 0], [0.052, 0.014, 0.056]);
  a.beam(p.steel, [-0.704, 0.23, -0.242], [-0.704, 0.23, 0.242], 0.042);
}
