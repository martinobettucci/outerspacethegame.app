/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import { paint, rad, TAU, type Atelier as Kit, type XYZ as V } from '../atelier';
import { foldNormals } from '../jointSkin';
import { WaterLine, up } from './waterDrive';
import { channel, channelZ, condenser, dial, mainZ, returnBend } from './waterParts';
import { drawOff, operator } from './waterShift';

export function build(level: number, a: Kit, recipe?: string | null) {
  const { pearl, frost, steel, slate, carbon, black, glass, terra, amber, ice, brass } = paint;
  const PI = Math.PI, lv = Math.max(1, Math.min(3, Math.floor(level)));
  const axis = channelZ, main = mainZ;
  const line = new WaterLine(a, lv);

  // Pipe U-bend or arched brace: two legs plus a semicircle in the vertical plane (dx, dz)
  const hoop = (
    c: number,
    x: number,
    z: number,
    dx: number,
    dz: number,
    R: number,
    y0: number,
    ys: number,
    rad: number,
    n: number,
  ): void => {
    const p = (t: number): V => [x + dx * R * Math.cos(t), ys + R * Math.sin(t), z + dz * R * Math.cos(t)];
    for (const s of [-1, 1])
      a.beam(c, [x + dx * R * s, y0, z + dz * R * s], [x + dx * R * s, ys, z + dz * R * s], rad);
    for (let i = 0; i < n; i++) a.beam(c, p((PI * i) / n), p((PI * (i + 1)) / n), rad);
  };
  const tank = (x: number, z: number, r: number, h: number): void => {
    a.drum(carbon, [x, 0.097, z], r + 0.012, 0.026, r + 0.012, 20);
    a.drum(glass, [x, 0.11 + h / 2, z], r, h, r, 20);
    for (const f of [0.05, 0.97]) a.drum(brass, [x, 0.11 + h * f, z], r + 0.005, 0.01, r + 0.005, 20);
    a.ball(glass, [x, 0.11 + h, z], [r * 0.96, 0.032, r * 0.96]);
    // A sight tube on the outside of an opaque jacket. Its wet length
    // follows the pressure stroke. There is no per-tank inventory reading.
    const bottom = .11 + h * .25, height = .61 * h, pane = z + r + .005;
    a.box(black, [x, bottom + height / 2, pane], [.024, height + .014, .01]);
    for (const y of [bottom - .004, bottom + height + .004])
      a.box(brass, [x, y, pane + .005], [.026, .007, .01]);
    const lag = z > 0 ? 2 : 0;
    line.move('sight-' + x, { kind: 'column', floor: bottom }, (joint, q) => {
      const intake = .5 - .5 * Math.cos(TAU * ((q.time - lag) / 6 + x));
      joint.stretch(1, bottom, q.pressure * (.25 + .75 * intake));
    }, () => a.as('detail', () => a.lamp(ice, [x, bottom + height / 2, pane + .008], [.013, height, .005])));
  };
  const bayTank = (x: number): void => {
    tank(x, axis, .092, .19);
    a.beam(steel, [x, .135, 0], [x, .125, main], .01);
    a.drum(terra, [x, .15, main], .012, .024);
    line.turn('tap-' + x, [x, .167, main], up, 0, PI / 3,
      q => q.pressure * PI / 3 * (.7 + .3 * Math.sin(TAU * (q.time / 6 + x))), () => {
        a.box(terra, [x, .166, main], [.049, .008, .01]);
        a.box(ice, [x + .017, .171, main], [.01, .003, .009]);
      });
  };
  const frontTank = (x: number, z: number, built: boolean): void => {
    if (!built) {
      // capped wellhead awaiting upgrade
      a.drum(carbon, [x, 0.092, z], 0.087, 0.016, 0.087, 20);
      a.drum(brass, [x, 0.103, z], 0.06, 0.008, 0.055, 20);
      return;
    }
    tank(x, z, 0.075, 0.11);
    hoop(pearl, x, z, Math.SQRT1_2, -Math.SQRT1_2, 0.1, 0.084, 0.19, 0.009, 6);
    a.drum(steel, [x, 0.265, z], 0.012, 0.05);
    a.beam(brass, [x, 0.125, main], [x, 0.125, z - 0.06], 0.01);
    line.flow('branch-' + x, [x, .139, main + .025], [x, .139, z - .084], .006);
  };
  const sail = (x: number): void => {
    const y0 = 0.34,
      y1 = 0.62,
      zAt = (y: number): number => -0.34 - (0.06 * (y - 0.08)) / 0.56;
    for (const s of [-0.1, 0.1]) {
      for (const z of [-.34, -.45]) a.box(steel, [x + s, .087, z], [.019, .006, .015]);
      a.beam(carbon, [x + s, 0.087, -0.34], [x + s, 0.64, -0.4], 0.008, 0.005);
      a.beam(frost, [x + s, 0.63, -0.399], [x + s, 0.087, -0.45], 0.0025);
    }
    for (const y of [y0, y1]) a.mark('sail-pin', () =>
      a.beam(brass, [x - .1, y, zAt(y)], [x + .1, y, zAt(y)], .006));
    const belly = (u: number): number => zAt(y0 + (y1 - y0) * u) + 0.045 * Math.sin(PI * u);
    let seams: Float32Array[] | undefined;
    // The top and bottom seam are pinned. The neighbouring strips use
    // the same deflection at each shared seam.
    line.move('sail-' + x, { kind: 'travel', low: [0, 0, -.004], high: [0, 0, .004], flex: true },
      (joint, q) => {
        const bow = .004 * q.wind * q.pressure * Math.sin(TAU * (q.time / 5 + x));
        seams ??= joint.ranges.map(({ rest }) => Float32Array.from(
          { length: rest.length / 3 }, (_, i) => {
            const seam = Math.round(4 * (rest[i * 3 + 1]! - y0) / (y1 - y0));
            return Math.sin(PI * seam / 4);
          }));
        for (let j = 0; j < joint.ranges.length; j++) {
          const { position, rest } = joint.ranges[j]!, seam = seams[j]!;
          for (let i = 0, k = 2; k < rest.length; i++, k += 3)
            position[k] = rest[k]! + bow * seam[i]!;
          foldNormals(joint.ranges[j]!);
        }
      }, () => {
        for (let i = 0; i < 4; i++) {
          const dy = (y1 - y0) / 4, z0 = belly(i / 4), z1 = belly((i + 1) / 4);
          a.box(pearl, [x, y0 + dy * (i + .5), (z0 + z1) / 2],
            [.178, Math.hypot(dy, z1 - z0), .004], [Math.atan2(z1 - z0, dy), 0, 0]);
        }
      });
    a.box(steel, [x, 0.33, zAt(y0) + 0.004], [0.2, 0.018, 0.03]);
    a.beam(brass, [x, .33, -.365], [x - .06, .24, -.13], .008);
    line.flow('drain-' + x, [x + .004, .3165, -.33], [x - .037, .255, -.17], .006, x);
  };

  // Aqueduct: paired piers, segmented ivory vaults, open water channel
  for (let i = 0; i < 4; i++) {
    const x = -0.42 + 0.28 * i;
    a.box(carbon, [x, 0.097, axis], [0.06, 0.026, 0.21]);
    for (const s of [-0.08, 0.08]) a.box(pearl, [x, 0.265, axis + s], [0.045, 0.34, 0.036]);
    a.box(brass, [x, 0.3, axis], [0.051, 0.012, 0.204]);
    a.box(frost, [x, 0.475, 0.04], [0.034, 0.09, 0.012]);
    a.box(steel, [-0.35 + 0.23 * i, 0.102, main], [0.02, 0.036, 0.036]);
  }
  for (let b = 0; b < 3; b++) {
    const x = -0.28 + 0.28 * b;
    for (let i = 0; i < 6; i++) {
      const t = ((i + 0.5) * PI) / 6;
      a.box(
        pearl,
        [x + 0.124 * Math.cos(t), 0.3 + 0.124 * Math.sin(t), axis],
        [0.074, 0.026, 0.188],
        [0, 0, t - PI / 2],
      );
    }
    a.box(brass, [x, 0.425, 0.035], [0.022, 0.036, 0.012]);
    a.lamp(amber, [x, 0.492, 0.041], [0.1, 0.014, 0.006]);
  }
  channel(line);
  for (const x of [.408, .432]) a.beam(steel, [x, .084, .05], [x, .55, .05], .004);
  for (let k = 0; k < 6; k++)
    a.beam(steel, [0.408, 0.14 + 0.07 * k, 0.05], [0.432, 0.14 + 0.07 * k, 0.05], 0.003);

  // Bronze manifold, riser to channel, expansion U-bends
  a.beam(brass, [-0.42, 0.125, main], [0.42, 0.125, main], 0.013);
  a.beam(brass, [-0.42, 0.125, main], [-0.42, 0.5, main], 0.013);
  a.beam(brass, [-0.42, 0.5, main], [-0.42, 0.5, 0.03], 0.013);
  for (const y of [0.125, 0.5]) a.ball(brass, [-0.42, y, main], [0.017, 0.017, 0.017]);
  for (const x of [-0.14, 0.14]) hoop(brass, x, main, 1, 0, 0.035, 0.125, 0.2, 0.009, 4);

  a.box(steel, [0, .136, .129], [.788, .004, .009]);
  line.flow('main', [.389, .141, .131], [-.389, .141, .131], .006);
  line.flow('riser', [-.42, .154, main + .017], [-.42, .475, main + .017]);
  if (recipe === 'heavy_water') returnBend(line);

  // Cisterns
  bayTank(0);
  bayTank(0.28);
  if (lv >= 2) bayTank(-0.28);
  frontTank(-0.33, 0.29, lv >= 2);
  frontTank(-0.1, 0.29, lv >= 3);

  condenser(line);

  // Control kiosk
  a.box(carbon, [0.07, 0.092, 0.27], [0.1, 0.016, 0.105]);
  a.box(pearl, [0.07, 0.15, 0.27], [0.085, 0.11, 0.09]);
  a.box(carbon, [0.07, 0.21, 0.27], [0.097, 0.014, 0.102]);
  a.lamp(amber, [.07, .194, .316], [.06, .009, .006]);
  dial(line, 'pressure', [.07, .15, .326], .031);
  a.lamp(amber, [0.1135, 0.17, 0.27], [0.006, 0.024, 0.06]);
  a.beam(steel, [0.045, 0.21, 0.24], [0.045, 0.29, 0.24], 0.003, 0.0015);
  a.beam(steel, [0.07, 0.115, main], [0.07, 0.115, 0.23], 0.007);

  drawOff(line);
  operator(line);
  sail(0.1);
  sail(0.34);

  // Extraction spire: one extra stage and sail tier per level
  const sx = -0.22,
    sz = -0.32,
    crown = 0.5 + 0.13 * lv;
  a.drum(carbon, [sx, 0.107, sz], 0.085, 0.046, 0.07, 16);
  a.drum(slate, [sx, (0.12 + crown) / 2, sz], 0.032, crown - 0.12, 0.018, 16);
  for (const qx of [-1, 1])
    for (const qz of [-1, 1]) {
      a.box(steel, [sx + .07 * qx, .087, sz + .07 * qz], [.018, .006, .018]);
      a.beam(
        carbon,
        [sx + 0.07 * qx, 0.087, sz + 0.07 * qz],
        [sx + 0.012 * qx, crown, sz + 0.012 * qz],
        0.006,
        0.004,
      );
    }
  for (let i = 0; i < lv + 2; i++) {
    const y = 0.24 + 0.13 * i,
      r = (0.07 - (0.058 * (y - 0.08)) / (crown - 0.08)) * Math.SQRT2 + 0.006;
    a.drum(i % 2 ? pearl : brass, [sx, y, sz], r, 0.012, r, 16);
  }
  for (let k = 0; k < lv; k++)
    for (let j = 0; j < 3; j++) {
      const pin = .61 + .13 * k, reach = .127 - .009 * k;
      const yaw = PI / 4 + j * TAU / 3, dx = Math.cos(yaw), dz = -Math.sin(yaw);
      // Start beyond the bracing circle. The rear shoe passes the outer tip.
      const inner = .067 - .01 * k, centre = (inner + reach) / 2;
      a.mark('spar', () =>
        a.beam(brass, [sx, pin, sz], [sx + dx * reach, pin, sz + dz * reach], .005, .004));
      line.turn('vane-' + k + '-' + j, [sx, pin, sz], [dx, 0, dz], -rad(3), rad(3),
        q => rad(3) * q.pressure * q.wind * Math.sin(TAU * (q.time / 6 + j / 3 + k / 8)),
        () => a.box(pearl, [sx + dx * centre, pin - .045, sz + dz * centre],
          [reach - inner, .08, .004], [0, yaw, 0]));
    }
  a.drum(brass, [sx, crown + 0.002, sz], 0.022, 0.012);
  a.lamp(amber, [sx, crown + 0.012, sz], [0.012, 0.012, 0.012]);
  a.beam(brass, [sx, 0.505, sz], [sx, 0.505, -0.12], 0.013);
  a.box(frost, [sx, .495, -.165], [.045, .05, .012]);
  line.flow('spire', [sx + .017, .505, -.238], [sx + .017, .505, -.175], .006);
  return line;
}
