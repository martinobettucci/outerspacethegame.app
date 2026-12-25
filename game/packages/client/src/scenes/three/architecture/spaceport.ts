/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O1-57 | docs/GAME_BOOK.md §§9, 14, 17 | docs/DESIGN_SYSTEM_APP.md §14.92 */
import { coat, paint, type Atelier as Kit, type XYZ as V } from '../atelier';
import { BERTH_DECK, berthSpots } from '../berths';

export function build(level: number, a: Kit): void {
  const M = paint;
  const Q = Math.PI / 4;
  // Local frame: r = right, h = up, f = forward, yawed about Y and uniformly scaled by k.
  const frame = (x: number, y: number, z: number, yaw: number, k = 1) => {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    const p = (r: number, h: number, f: number): V => [
      x + (r * c + f * s) * k,
      y + h * k,
      z + (f * c - r * s) * k,
    ];
    const e = (t = 0, roll = 0): V => [
      Math.atan2(Math.sin(t), c * Math.cos(t)),
      Math.asin(s * Math.cos(t)),
      Math.atan2(-s * Math.sin(t), c) + roll,
    ];
    return {
      p,
      e,
      box: (
        m: number,
        r: number,
        h: number,
        f: number,
        sx: number,
        sy: number,
        sz: number,
        t = 0,
        roll = 0,
      ) => a.box(m, p(r, h, f), [sx * k, sy * k, sz * k], e(t, roll)),
      lamp: (
        m: number,
        r: number,
        h: number,
        f: number,
        sx: number,
        sy: number,
        sz: number,
        t = 0,
        roll = 0,
      ) => a.lamp(m, p(r, h, f), [sx * k, sy * k, sz * k], e(t, roll)),
      rod: (m: number, from: V, to: V, r0: number, r1 = r0) =>
        a.beam(m, p(...from), p(...to), r0 * k, r1 * k),
      ball: (m: number, r: number, h: number, f: number, q: number) =>
        a.ball(m, p(r, h, f), [q * k, q * k, q * k]),
    };
  };
  const T = frame(0, 0, 0, Q); // terminal axes: r along the hypotenuse, f toward the camera

  const jet = (u: number, end: number): void => {
    // enclosed passenger jetway
    const len = end + 0.02,
      mid = (end - 0.02) / 2;
    T.box(M.pearl, u, 0.178, mid, 0.036, 0.032, len);
    T.box(M.steel, u, 0.197, mid, 0.028, 0.006, len);
    for (const d of [-1, 1]) T.lamp(M.amber, u + d * 0.0185, 0.181, mid, 0.003, 0.012, len - 0.04);
    T.box(M.joint, u, 0.178, end, 0.044, 0.04, 0.016);
    for (const f of [0.01, end - 0.03]) T.rod(M.steel, [u, 0.08, f], [u, 0.165, f], 0.008);
  };
  const skybridge = (d: number): void => {
    a.drum(M.slate, T.p(d * 0.25, 0.36, -0.27), 0.026, 0.18, 0.02);
    a.ball(M.pearl, T.p(d * 0.25, 0.45, -0.27), [0.03, 0.022, 0.03]);
    T.rod(M.glass, [0, 0.43, -0.36], [d * 0.25, 0.43, -0.27], 0.013);
    T.rod(M.brass, [0, 0.38, -0.36], [d * 0.25, 0.415, -0.27], 0.005);
  };
  // Stepped triangular terminal
  for (let i = 0; i < 5; i++) {
    const w = -0.08 - 0.1 * i,
      len = 0.94 - 0.2 * i,
      top = 0.17 + 0.05 * i;
    T.box(i % 2 ? M.slate : M.carbon, 0, (top + 0.08) / 2, w, len, top - 0.08, 0.1);
    T.box(M.pearl, 0, top + 0.007, w + 0.004, len + 0.01, 0.014, 0.108);
    T.lamp(M.amber, 0, top - 0.016, w + 0.051, len - 0.04, 0.016, 0.006);
    T.rod(M.brass, [-len / 2, top + 0.007, w + 0.06], [len / 2, top + 0.007, w + 0.06], 0.004);
    if (i < 3)
      for (let j = i - 3; j <= 3 - i; j++)
        T.box(M.joint, (j * len) / (8 - 2 * i), top - 0.016, w + 0.052, 0.008, 0.024, 0.012);
  }
  a.box(M.slate, [-0.045, 0.15, -0.415], [0.77, 0.14, 0.03]);
  a.box(M.brass, [-0.045, 0.224, -0.415], [0.77, 0.008, 0.036]);
  a.box(M.slate, [-0.415, 0.15, -0.045], [0.03, 0.14, 0.77]);
  a.box(M.brass, [-0.415, 0.224, -0.045], [0.036, 0.008, 0.77]);
  for (const d of [-1, 1]) {
    // wingtip rotundas and canopy struts
    a.drum(M.pearl, T.p(d * 0.47, 0.1275, -0.06), 0.06, 0.095, 0.056, 24);
    a.drum(M.glass, T.p(d * 0.47, 0.195, -0.06), 0.052, 0.04, 0.052, 24);
    a.drum(M.brass, T.p(d * 0.47, 0.217, -0.06), 0.062, 0.006, 0.062, 24);
    a.ball(M.pearl, T.p(d * 0.47, 0.219, -0.06), [0.056, 0.035, 0.056]);
    T.rod(M.brass, [d * 0.47, 0.25, -0.06], [d * 0.47, 0.3, -0.06], 0.004, 0.0015);
    T.rod(M.brass, [d * 0.17, 0.08, 0.03], [d * 0.15, 0.215, 0.02], 0.007, 0.005);
  }
  for (let j = -3; j <= 3; j++) {
    // sweeping vaulted canopy
    const q = j * 0.22,
      u = 0.28 * Math.sin(q),
      y = 0.262 - 0.28 * (1 - Math.cos(q));
    T.box(M.pearl, u, y, -0.01, 0.064, 0.012, 0.12, 0, -q);
    T.box(M.brass, u, y, 0.052, 0.064, 0.014, 0.006, 0, -q);
    if (Math.abs(j) < 3) T.box(M.glass, u, (y + 0.184) / 2, -0.045, 0.06, y - 0.184, 0.006);
  }

  // Control tower and radar superstructure
  const [tx, , tz] = T.p(0, 0, -0.36),
    K = frame(tx, 0, tz, Q);
  a.drum(M.carbon, [tx, 0.46, tz], 0.06, 0.32, 0.042, 24);
  for (const q of [-1.25, 1.25, Math.PI])
    frame(tx, 0, tz, Q + q).rod(M.pearl, [0, 0.33, 0.085], [0, 0.625, 0.058], 0.014, 0.008);
  for (const y of [0.42, 0.49, 0.56]) {
    const r = 0.06 - (0.018 * (y - 0.3)) / 0.32;
    a.drum(M.pearl, [tx, y + 0.022, tz], r + 0.006, 0.006, r + 0.004, 24);
    for (let j = -1; j <= 1; j++)
      frame(tx, 0, tz, Q + j * 0.62).lamp(M.amber, 0, y, r + 0.001, 0.022, 0.026, 0.008, -0.056, 0.25);
  }
  a.drum(M.pearl, [tx, 0.635, tz], 0.05, 0.03, 0.095, 24);
  a.drum(M.glass, [tx, 0.68, tz], 0.085, 0.06, 0.1, 24);
  for (let j = 0; j < 10; j++)
    frame(tx, 0, tz, Q + (j * Math.PI) / 5).lamp(M.amber, 0, 0.68, 0.094, 0.04, 0.04, 0.006, 0.245);
  a.drum(M.brass, [tx, 0.71, tz], 0.11, 0.006, 0.11, 24);
  a.drum(M.pearl, [tx, 0.722, tz], 0.108, 0.02, 0.085, 24);
  a.drum(M.carbon, [tx, 0.743, tz], 0.04, 0.026, 0.03);
  K.rod(M.steel, [0, 0.75, 0], [0, 0.882, 0], 0.008, 0.004);
  frame(tx, 0, tz, Q + 0.3).box(M.frost, 0, 0.815, 0.008, 0.14, 0.024, 0.012, -0.2);
  a.lamp(M.red, [tx, 0.886, tz], [0.012, 0.012, 0.012]);
  for (const d of [-1, 1])
    K.rod(M.brass, [d * 0.03, 0.725, -0.05], [d * 0.036, 0.845, -0.055], 0.003, 0.001);
  const dish = (u: number): void => {
    a.drum(M.pearl, K.p(u, 0.775, 0.03), 0.008, 0.02, 0.035, 20, K.e(1));
    K.rod(M.brass, [u, 0.73, 0.005], [u, 0.794, 0.06], 0.003);
  };
  dish(-0.055);

  // One marked pad per real berth. Every hull on them belongs to someone.
  for (const { x, z, r: u, f, radius, size } of berthSpots(level)) {
    const top = BERTH_DECK;
    a.drum(M.carbon, [x, top - 0.026, z], radius + 0.006, 0.03, radius + 0.004, 40);
    a.drum(M.ochre, [x, top - 0.008, z], radius, 0.006, radius, 40);
    a.drum(coat.concrete(M.frost), [x, top - 0.006, z], radius * 0.88, 0.006, radius * 0.88, 40);
    a.drum(M.ochre, [x, top - 0.005, z], radius * 0.4, 0.006, radius * 0.4, 32);
    a.drum(coat.concrete(M.frost), [x, top - 0.004, z], radius * 0.32, 0.006, radius * 0.32, 32);
    for (let j = 0; j < 8; j++)
      frame(x, 0, z, (j * Math.PI) / 4).lamp(
        size === 's' ? M.amber : size === 'm' ? M.blue : M.ice,
        0,
        top - 0.003,
        radius * 0.95,
        0.01,
        0.007,
        0.008,
      );
    // Medium and large berths have a jetway. Small ones share a taxi line.
    if (size !== 's') jet(u, f - radius + 0.012);
  }
  T.box(M.ochre, 0, 0.0965, 0.21, 0.01, 0.004, 0.42);
  for (const d of [-1, 1]) T.box(M.ochre, d * 0.022, 0.0965, 0.42, 0.044, 0.004, 0.01);

  // Fuelling arm beside the small berths
  T.rod(M.steel, [0.222, 0.09, 0.36], [0.222, 0.235, 0.36], 0.007);
  T.rod(M.slate, [0.222, 0.235, 0.36], [0.16, 0.235, 0.4], 0.006);
  T.box(M.ochre, 0.222, 0.238, 0.36, 0.024, 0.018, 0.024);
  T.rod(M.joint, [0.16, 0.235, 0.4], [0.155, 0.185, 0.405], 0.0035);
  T.lamp(M.ice, 0.19, 0.243, 0.381, 0.01, 0.005, 0.01);
  skybridge(-1);

  if (level >= 2) skybridge(1);
  if (level >= 3) dish(0.055);
}
