/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { stationFan } from './stationFan';
import { up } from './motionPlan';
import { ProductionLine } from './stroke';
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(level: number, a: Kit) {
  const line = new ProductionLine(a, level);
  const { pearl, frost, steel, slate, carbon, glass, ochre, terra, mint, amber, blue, red, ice, brass } =
    paint;
  const PI = Math.PI,
    hub = -0.02,
    back = PI * 1.25,
    front = PI / 4;
  // Polar placement: radius r at angle t, with tangential offset s; yaw aligns local X to the radius.
  const at = (cx: number, cz: number, r: number, t: number, y: number, s = 0): V => [
    cx + r * Math.cos(t) - s * Math.sin(t),
    y,
    cz + r * Math.sin(t) + s * Math.cos(t),
  ];
  const yaw = (t: number, tilt = 0): V => [0, -t, tilt];

  // Concave crescent storey facing the camera, spanning back +/- half.
  const crescent = (
    cx: number,
    cz: number,
    r0: number,
    r1: number,
    y: number,
    h: number,
    n: number,
    half: number,
    ground: boolean,
    door: boolean,
  ): void => {
    const step = (2 * half) / n,
      k = 2 * Math.tan(step / 2),
      mid = (r0 + r1) / 2;
    for (let i = 0; i < n; i++) {
      const t = back - half + (i + 0.5) * step,
        rot = yaw(t);
      a.box(
        carbon,
        at(cx, cz, mid + 0.004, t, y + h / 2 - 0.003),
        [r1 - r0 - 0.02, h - 0.006, k * (r1 - 0.006)],
        rot,
      );
      a.box(pearl, at(cx, cz, mid - 0.004, t, y + h - 0.012), [r1 - r0 + 0.008, 0.024, k * r1], rot);
      if (door && i === (n - 1) / 2) continue;
      if (ground)
        a.box(pearl, at(cx, cz, r0 + 0.014, t, y + h * 0.16), [0.026, h * 0.32, k * (r0 + 0.027)], rot);
      const pane: V = [0.01, h * 0.36, k * r0 * 0.78],
        spot = at(cx, cz, r0 + 0.012, t, y + h * 0.56);
      if (i % 3 === 1) a.box(glass, spot, pane, rot);
      else a.lamp(amber, spot, pane, rot);
    }
    for (let i = 0; i <= n; i++) {
      const t = back - half + i * step;
      a.box(brass, at(cx, cz, r0 + 0.008, t, y + (h - 0.03) / 2), [0.022, h - 0.03, 0.006], yaw(t));
    }
  };

  // Main facade, lower two tiers, with rooftop air handlers
  crescent(hub, hub, 0.2, 0.33, 0.08, 0.13, 9, PI / 1.8, true, true);
  crescent(hub, hub, 0.232, 0.325, 0.21, 0.12, 7, PI / 2.4, false, false);
  for (const s of [-1, 1]) {
    const t = back + s * 1.1;
    a.box(steel, at(hub, hub, .285, t, .343), [.057, .028, .062], yaw(t));
    stationFan(line, 'ward-' + s, at(hub, hub, .285, t, .367), .026, 2, .357, 4);
  }

  // Sterile entrance
  a.box(glass, at(hub, hub, 0.19, back, 0.122), [0.012, 0.08, 0.052], yaw(back));
  a.box(pearl, at(hub, hub, 0.178, back, 0.174), [0.07, 0.012, 0.1], yaw(back));
  a.box(brass, at(hub, hub, 0.142, back, 0.174), [0.005, 0.007, 0.1], yaw(back));
  a.lamp(ice, at(hub, hub, 0.182, back, 0.158), [0.006, 0.008, 0.048], yaw(back));
  for (const s of [-0.036, 0.036]) {
    a.box(pearl, at(hub, hub, 0.196, back, 0.124, s), [0.04, 0.088, 0.014], yaw(back));
    a.lamp(blue, at(hub, hub, 0.175, back, 0.122, s), [0.006, 0.07, 0.006], yaw(back));
  }

  // Medical capsule insignia on a bronze-rimmed medallion
  a.drum(brass, at(hub, hub, 0.217, back, 0.252), 0.042, 0.006, 0.042, 28, yaw(back, PI / 2));
  a.drum(carbon, at(hub, hub, 0.214, back, 0.252), 0.038, 0.008, 0.038, 28, yaw(back, PI / 2));
  for (const s of [-1, 1]) {
    const tip = at(hub, hub, 0.2, back, 0.252 + s * 0.011, s * 0.017),
      tone = s > 0 ? terra : pearl;
    a.beam(tone, at(hub, hub, 0.2, back, 0.252), tip, 0.012);
    a.ball(tone, tip, [0.012, 0.012, 0.012]);
  }

  // Arrivals garden, step lights and approach
  a.drum(slate, [hub, 0.087, hub], 0.17, 0.014, 0.17, 40);
  a.drum(pearl, [hub, 0.1, hub], 0.142, 0.012, 0.142, 40);
  a.drum(brass, [hub, 0.112, hub], 0.085, 0.012, 0.085, 32);
  a.drum(mint, [hub, 0.117, hub], 0.077, 0.01, 0.074, 32);
  a.lamp(amber, [hub, 0.145, hub], [0.012, 0.05, 0.012], yaw(front));
  for (let i = 0; i < 10; i++) {
    const t = front + (i * PI) / 5;
    a.lamp(amber, at(hub, hub, 0.152, t, 0.096), [0.006, 0.006, 0.036], yaw(t));
  }
  for (let i = 0; i < 3; i++) {
    const t = front + (i * 2 * PI) / 3;
    a.beam(brass, at(hub, hub, 0.045, t, 0.12), at(hub, hub, 0.047, t, 0.167), 0.004, 0.003);
    a.ball(mint, at(hub, hub, 0.047, t, 0.178), [0.024, 0.02, 0.024]);
  }
  a.box(slate, at(hub, hub, 0.25, front, 0.085), [0.16, 0.01, 0.1], yaw(front));
  for (const s of [-0.046, 0.046])
    for (const r of [0.205, 0.29])
      a.lamp(amber, at(hub, hub, r, front, 0.092, s), [0.03, 0.006, 0.006], yaw(front));

  // Oxygen canisters and manifold
  for (let i = 0; i < 3; i++) {
    const r = 0.2 + i * 0.035;
    a.drum(pearl, at(hub, hub, r, -0.385, 0.135), 0.013, 0.11, 0.013, 16);
    a.ball(frost, at(hub, hub, r, -0.385, 0.19), [0.013, 0.013, 0.013]);
    a.drum(mint, at(hub, hub, r, -0.385, 0.165), 0.0145, 0.014, 0.0145, 16);
  }
  a.beam(brass, at(hub, hub, 0.2, -0.385, 0.206), at(hub, hub, 0.27, -0.385, 0.206), 0.004);

  // VTOL rescue pad, linked to the first terrace
  const px = 0.32,
    pz = -0.32;
  a.drum(carbon, [px, 0.13, pz], 0.045, 0.1, 0.035, 20);
  a.drum(slate, [px, 0.19, pz], 0.095, 0.024, 0.115, 32);
  a.drum(pearl, [px, 0.205, pz], 0.112, 0.008, 0.112, 32);
  a.drum(carbon, [px, 0.209, pz], 0.1, 0.006, 0.1, 32);
  a.box(frost, at(hub, hub, 0.34, -0.723, 0.2135), [0.06, 0.006, 0.05], yaw(-0.723));
  for (let i = 0; i < 3; i++) {
    const t = front + (i * 2 * PI) / 3;
    a.beam(brass, at(px, pz, 0.09, t, 0.089), at(px, pz, 0.078, t, 0.184), 0.008, 0.006);
  }
  for (let i = 0; i < 4; i++)
    a.lamp(amber, at(px, pz, 0.106, front + (i * PI) / 2, 0.212), [0.01, 0.008, 0.01]);

  // Rescue craft, nose toward +Z
  a.ball(pearl, [px, 0.241, pz], [0.023, 0.02, 0.05]);
  a.ball(glass, [px, 0.247, pz + 0.028], [0.017, 0.016, 0.027]);
  a.box(pearl, [px, 0.25, pz - 0.01], [0.12, 0.008, 0.026]);
  a.beam(frost, [px, 0.245, pz - 0.04], [px, 0.255, pz - 0.09], 0.01, 0.005);
  a.box(terra, [px, 0.268, pz - 0.087], [0.005, 0.032, 0.022]);
  for (const s of [-1, 1]) {
    a.box(ochre, [px + s * 0.05, 0.213, pz], [0.01, 0.003, 0.1]);
    a.drum(carbon, [px + s * 0.066, 0.25, pz - 0.01], 0.019, 0.02, 0.016, 18);
    a.beam(steel, [px + s * 0.018, 0.218, pz - 0.035], [px + s * 0.018, 0.218, pz + 0.035], 0.0035);
  }

  if (level >= 2) {
    // Third tier and linked ward crescent with a recovery dome
    crescent(hub, hub, 0.262, 0.32, 0.33, 0.11, 5, PI / 3.6, false, false);
    for (const s of [-1, 1]) {
      const t = back + .4 * s;
      a.box(steel, at(hub, hub, .29, t, .452), [.046, .024, .055], yaw(t));
      stationFan(line, 'recovery-' + s, at(hub, hub, .29, t, .474), .021, 2, .464, 4);
    }
    a.beam(frost, at(hub, hub, 0.29, back, 0.44), at(hub, hub, 0.29, back, 0.54), 0.005, 0.002);
    const wx = -0.22,
      wz = 0.3;
    crescent(wx, wz, 0.07, 0.15, 0.08, 0.15, 4, PI / 2.25, true, false);
    a.drum(brass, [wx, 0.087, wz], 0.052, 0.014, 0.05, 28);
    a.ball(glass, [wx, 0.094, wz], [0.044, 0.045, 0.044]);
    a.lamp(ice, at(wx, wz, 0.053, front, 0.089), [0.005, 0.006, 0.036], yaw(front));
  }

  if (level >= 3) {
    // Orbital biomed tower
    const q = -0.31;
    a.drum(carbon, [q, 0.33, q], 0.1, 0.5, 0.085, 28);
    a.drum(pearl, [q, 0.6, q], 0.1, 0.04, 0.135, 36);
    a.drum(brass, [q, 0.624, q], 0.137, 0.008, 0.137, 36);
    a.drum(glass, [q, 0.663, q], 0.1, 0.07, 0.1, 32);
    a.drum(pearl, [q, 0.71, q], 0.122, 0.03, 0.075, 36);
    a.drum(brass, [q, 0.73, q], 0.064, 0.01, 0.064, 28);
    a.ball(glass, [q, 0.73, q], [0.058, 0.048, 0.058]);
    a.beam(steel, [q, .77, q], [q, .802, q], .008, .006);
    line.turn('watch', [q, .802, q], up, 0, 2 * PI, pose => pose.time * PI / 8, () => {
      a.beam(steel, [q, .802, q], [q, .886, q], .006, .003);
      a.drum(brass, [q, .83, q], .035, .004, .035, 28, [.35, 0, .2]);
      a.lamp(red, [q, .89, q], [.01, .012, .01]);
    });
    for (let i = 0; i < 4; i++) {
      const t = front + ((i - 1.5) * PI) / 4;
      a.beam(pearl, at(q, q, 0.1, t, 0.3), at(q, q, 0.122, t, 0.602), 0.007);
      a.lamp(amber, at(q, q, 0.1, t, 0.663), [0.008, 0.04, 0.03], yaw(t));
    }
    // Ambulance bay
    const bx = 0.35;
    a.box(carbon, [bx, 0.1425, 0.02], [0.15, 0.125, 0.15]);
    a.box(pearl, [bx, 0.212, 0.03], [0.17, 0.02, 0.19]);
    a.box(terra, [bx, 0.212, 0.126], [0.166, 0.006, 0.005]);
    a.box(glass, [bx, 0.124, 0.097], [0.11, 0.085, 0.006]);
    a.lamp(blue, [bx, 0.179, 0.099], [0.11, 0.008, 0.008]);
    a.lamp(amber, [bx + 0.077, 0.15, 0.02], [0.006, 0.03, 0.1]);
    a.box(steel, [bx, 0.231, 0], [0.06, 0.018, 0.05]);
    for (const s of [-0.07, 0.07]) a.box(pearl, [bx + s, 0.141, 0.108], [0.014, 0.122, 0.022]);
    stationFan(line, 'bayVent', [bx, .25, 0], .022, 1, .24, 4);
    // Ambulance rover
    a.box(pearl, [bx, 0.126, 0.21], [0.058, 0.042, 0.1]);
    a.box(glass, [bx, 0.136, 0.264], [0.05, 0.022, 0.03]);
    a.box(terra, [bx, 0.122, 0.21], [0.061, 0.008, 0.08]);
    a.lamp(red, [bx, 0.15, 0.225], [0.04, 0.006, 0.01]);
    a.lamp(ice, [bx, 0.112, 0.262], [0.046, 0.005, 0.004]);
    for (const s of [-0.03, 0.03])
      for (const z of [0.18, 0.242])
        a.drum(carbon, [bx + s, 0.096, z], 0.014, 0.012, 0.014, 16, [0, 0, PI / 2]);
  }
  return line;
}
