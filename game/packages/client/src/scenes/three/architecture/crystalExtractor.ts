/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM_APP.md §14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, TAU, type Atelier as Kit, type XYZ as V } from '../atelier';
import { shard as piece } from '../machinery/crystalShape';
import { beat, biting, crystalOf, cuts, dig, grow, passage, slide, vane, wound } from './factoryCycles';
import { face, up } from './motionPlan';
import { ProductionLine } from './stroke';

export function build(level: number, a: Kit, recipe?: string | null) {
  const line = new ProductionLine(a, level), kind = crystalOf(recipe), { body: stone, tip: point, sides: facets } = cuts[kind];
  const P = paint;
  const CX = -0.04,
    CZ = -0.04;
  const polar = (t: number, r: number, y: number): V => [CX + Math.cos(t) * r, y, CZ + Math.sin(t) * r];
  const mix = (p: V, q: V, k: number): V => [
    p[0] + (q[0] - p[0]) * k,
    p[1] + (q[1] - p[1]) * k,
    p[2] + (q[2] - p[2]) * k,
  ];
  const dist = (p: V, q: V): number => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
  // Euler XYZ rotation carrying local +Y onto the direction p -> q.
  const aim = (p: V, q: V): V => [
    Math.atan2(q[2] - p[2], q[1] - p[1]),
    0,
    -Math.asin((q[0] - p[0]) / dist(p, q)),
  ];

  // Fractured spire: faceted body, glowing break, slipped pointed cap.
  const shard = (
    lv: number,
    bx: number,
    bz: number,
    tx: number,
    ty: number,
    tz: number,
    r: number,
  ): void => {
    if (level < lv) return;
    const p: V = [CX + bx, 0.2, CZ + bz],
      q: V = [CX + tx, ty, CZ + tz],
      e = aim(p, q),
      len = dist(p, q),
      c = mix(p, q, 0.8);
    // @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 — the crystal stands before the plant around it.
    a.as('member', () => a.drum(stone, mix(p, q, 0.29), r * 0.78, len * 0.58, r, facets, e));
    a.lamp(point, mix(p, q, 0.59), [r * 1.1, len * 0.02, r * 1.1], e);
    a.as('member', () => a.drum(point, [c[0] + r * 0.1, c[1], c[2]], r * 0.92, len * 0.4, r * 0.05, facets, e));
  };
  // An arm stands aside, comes to its line, then its beam opens. It leaves with the beam closed.
  const strokes = [dig.one, dig.two, dig.three];
  let arms = 0;
  const arm = (x: number, z: number, h: number, hit: V, aside: number): void => {
    const n = arms++, stroke = strokes[n]!;
    const d = Math.hypot(x - hit[0], z - hit[2]),
      ux = (x - hit[0]) / d,
      uz = (z - hit[2]) / d;
    const shoulder: V = [x, 0.2, z],
      elbow: V = [x + ux * 0.04, h, z + uz * 0.04];
    const wrist: V = [x - ux * 0.07, h + 0.02, z - uz * 0.07],
      muzzle = mix(wrist, hit, 0.4);
    a.drum(P.carbon, [x, 0.1, z], 0.05, 0.04, 0.046, 12);
    a.drum(P.pearl, [x, 0.145, z], 0.036, 0.05, 0.03, 12);
    line.turn('arm-' + n, [x, 0.2, z], up, Math.min(0, aside), Math.max(0, aside), (q) => aside * (1 - stroke(beat(q))), () => {
    a.ball(P.joint, shoulder, [0.026, 0.026, 0.026]);
    a.beam(P.pearl, shoulder, elbow, 0.018, 0.014);
    a.beam(P.brass, [x - ux * 0.028, 0.18, z - uz * 0.028], mix(shoulder, elbow, 0.7), 0.007);
    a.ball(P.brass, elbow, [0.022, 0.022, 0.022]);
    a.beam(P.slate, elbow, wrist, 0.014, 0.011);
    a.ball(P.joint, wrist, [0.017, 0.017, 0.017]);
    a.beam(P.frost, wrist, muzzle, 0.013, 0.008);
    });
    const far = mix(muzzle, hit, 0.88), near = mix(muzzle, hit, 0.02);
    grow(line, 'beam-' + n, near, (q) => q.engaged * biting(stroke(beat(q))), () =>
      a.lamp(P.red, mix(near, far, 0.5), [0.005, dist(near, far), 0.005], aim(near, far)));
  };
  const tower = (x: number, z: number, w: number, top: number, n: number): void => {
    const h = (top - 0.12) / n,
      o = w * 0.478,
      mast: V = [x - w * 0.3, top + 0.1, z - w * 0.3];
    a.box(P.carbon, [x, 0.1, z], [w, 0.04, w]);
    a.box(P.black, [x, (top + 0.12) / 2, z], [w * 0.84, top - 0.12, w * 0.84]);
    for (let i = 0; i < n; i++) {
      const y = 0.12 + h * (i + 0.5);
      a.box(i % 2 ? P.frost : P.pearl, [x, y, z], [w * 0.95, h * 0.66, w * 0.95]);
      a.box(P.brass, [x, y + h * 0.44, z], [w * 0.89, h * 0.07, w * 0.89]);
      a.lamp(P.amber, [x + o, y, z], [0.005, h * 0.2, w * 0.6]);
      a.lamp(P.amber, [x, y, z + o], [w * 0.6, h * 0.2, 0.005]);
    }
    a.box(P.slate, [x, top + 0.01, z], [w, 0.02, w]);
    a.drum(P.joint, [x + w * 0.24, top + 0.028, z + w * 0.2], w * 0.2, 0.016, w * 0.17, 12);
    a.box(P.glass, [x - w * 0.2, top + 0.04, z], [w * 0.4, 0.04, w * 0.6]);
    const hub: V = [x + w * 0.24, top + 0.042, z + w * 0.2];
    vane(line, 'vane' + x, hub, 0.024, 1.4, 4);
    a.beam(P.steel, [x + w * 0.46, 0.1, z + w * 0.46], [x + w * 0.46, top, z + w * 0.46], 0.006);
    a.beam(P.frost, [mast[0], top, mast[2]], mast, 0.005, 0.002);
    a.lamp(P.red, mast, [0.01, 0.01, 0.01]);
  };
  const tank = (z: number): void => {
    a.drum(P.carbon, [-0.39, 0.09, z], 0.046, 0.02, 0.046, 16);
    a.drum(P.glass, [-0.39, 0.185, z], 0.042, 0.17, 0.042, 16);
    a.drum(P.brass, [-0.39, 0.185, z], 0.045, 0.014, 0.045, 16);
    a.box(P.black, [-0.348, 0.185, z], [0.006, 0.13, 0.016]);
    line.move('coolant' + z, { kind: 'column', floor: 0.137 }, (joint, q) =>
      joint.stretch(1, 0.137, q.engaged * (0.5 + 0.4 * Math.cos((TAU * q.time) / 16 + 9 * z))), () =>
      a.lamp(P.blue, [-0.3435, 0.191, z], [0.002, 0.108, 0.01]));
    a.ball(P.pearl, [-0.39, 0.27, z], [0.042, 0.025, 0.042]);
  };
  const pipe = (color: number, r: number, pts: V[]): void => {
    let prev: V | undefined;
    for (const p of pts) {
      if (prev) a.beam(color, prev, p, r);
      a.ball(P.brass, p, [r * 1.45, r * 1.45, r * 1.45]);
      prev = p;
    }
  };

  // Six-sided vibrating base: isolators, armor skirts, crystal clamps, resonance emitters.
  a.drum(P.carbon, [CX, 0.1, CZ], 0.25, 0.04, 0.24, 6);
  // The bed, its clamps and the crystals shake together on the six isolators.
  for (let k = 0; k < 6; k++) {
    const v = (k * Math.PI) / 3 + Math.PI / 6;
    a.drum(P.steel, polar(v, 0.205, 0.137), 0.012, 0.033, 0.012, 10);
    a.drum(P.brass, polar(v, 0.205, 0.138), 0.02, 0.014, 0.02, 10);
  }
  slide(line, 'bed', [-0.002, 0, 0], [0.002, 0, 0], (q) => [0.002 * dig.shake(beat(q)) * Math.sin((TAU * q.time) / 0.4), 0, 0], () => {
  a.drum(P.slate, [CX, 0.175, CZ], 0.235, 0.04, 0.225, 6);
  a.drum(P.brass, [CX, 0.199, CZ], 0.215, 0.008, 0.21, 6);
  a.drum(P.joint, [CX, 0.207, CZ], 0.19, 0.012, 0.18, 6);
  for (let k = 0; k < 6; k++) {
    const t = (k * Math.PI) / 3,
      v = t + Math.PI / 6,
      yaw: V = [0, -t, 0];
    a.box(P.pearl, polar(t, 0.207, 0.175), [0.014, 0.032, 0.15], yaw);
    a.lamp(P.blue, polar(t, 0.2155, 0.175), [0.005, 0.008, 0.07], yaw);
    a.box(P.steel, polar(t, 0.165, 0.225), [0.05, 0.026, 0.05], yaw);
    a.beam(P.pearl, polar(t, 0.175, 0.235), polar(t, 0.125, 0.315), 0.013, 0.009);
    a.box(P.brass, polar(t, 0.118, 0.315), [0.024, 0.03, 0.042], yaw);
    if (level >= 3 && k !== 1) {
      // k=1 is the discharge chute corner
      a.beam(P.carbon, polar(v, 0.205, 0.2), polar(v, 0.22, 0.37), 0.013, 0.008);
      a.drum(P.brass, polar(v, 0.207, 0.225), 0.018, 0.014, 0.016, 10);
      a.lamp(P.plasma, polar(v, 0.221, 0.385), [0.016, 0.03, 0.016], [0, -v, 0]);
    }
  }
  for (let j = 0; j < 4; j++)
    a.drum(stone, polar(j * 1.57 + 0.5, 0.14, 0.224), 0.018, 0.04, 0.004, 4, [0.4, j, 0.3]);

  shard(1, 0, 0, 0.015, 0.6, -0.01, 0.055);
  shard(1, -0.06, 0.03, -0.12, 0.5, 0.05, 0.04);
  shard(1, 0.05, -0.05, 0.11, 0.47, -0.09, 0.04);
  shard(1, 0.055, 0.04, 0.1, 0.38, 0.08, 0.03);
  shard(1, -0.02, 0.075, -0.03, 0.36, 0.13, 0.028);
  shard(2, -0.045, -0.055, -0.08, 0.72, -0.09, 0.05);
  shard(2, 0.02, 0.06, 0.05, 0.46, 0.1, 0.03);
  shard(2, 0.08, -0.005, 0.14, 0.42, -0.01, 0.026);
  shard(2, -0.09, -0.02, -0.15, 0.4, -0.04, 0.03);
  shard(3, -0.01, -0.04, -0.015, 0.9, -0.05, 0.062);
  shard(3, 0.035, -0.02, 0.06, 0.74, -0.04, 0.04);
  shard(3, -0.04, 0.03, -0.06, 0.66, 0.04, 0.038);
  a.box(P.slate, [CX, 0.19, 0.22], [0.11, 0.012, 0.11], [0.32, 0, 0]);
  for (const s of [-1, 1]) a.box(P.pearl, [CX + s * 0.058, 0.2005, 0.22], [0.01, 0.035, 0.11], [0.32, 0, 0]);
  });

  // Collector bed. Each cut sends one piece down the chute and along the rollers.
  const BX = -0.11,
    BZ = 0.35;
  a.box(P.carbon, [BX, 0.105, BZ], [0.56, 0.05, 0.17]);
  a.box(P.black, [BX, 0.135, BZ], [0.53, 0.014, 0.145]);
  a.lamp(P.amber, [BX, 0.148, BZ + 0.0905], [0.5, 0.006, 0.004]);
  for (const s of [-1, 1]) {
    a.box(P.pearl, [BX, 0.145, BZ + s * 0.081], [0.56, 0.04, 0.016]);
    a.box(P.brass, [BX + s * 0.275, 0.145, BZ], [0.018, 0.044, 0.17]);
  }
  const rolling = (t: number) => passage(t, 5.9, 9.6) + (level > 1 ? passage(t, 9.6, 12.2) : 0) + (level > 2 ? passage(t, 12.2, 15.2) : 0);
  for (let i = 0; i < 5; i++) {
    const x = BX - 0.14 + i * 0.08, axle: V = [x, 0.153, BZ];
    line.turn('roller-' + i, axle, face, -Math.PI, Math.PI, (q) => 24 * wound(q, rolling), () => {
      a.drum(P.steel, axle, 0.0095, 0.14, 0.0095, 8, [Math.PI / 2, 0, 0]);
      a.box(P.brass, [x, 0.153 + 0.0085, BZ], [0.005, 0.0025, 0.13]);
    });
    a.box(P.slate, [x, 0.112, BZ + 0.0885], [0.022, 0.056, 0.006]);
  }
  for (const [x, z] of [[0.1, -0.03], [0.135, 0.025]] as const) a.as('detail', () => piece(a, kind, [x, 0.182, BZ + z], 0.034, 0.4));
  for (const s of [-1, 1]) a.box(P.pearl, [-0.285, 0.18, BZ + s * 0.062], [0.05, 0.05, 0.006]);
  a.box(P.terra, [-0.285, 0.207, BZ], [0.056, 0.006, 0.134]);
  for (let i = 0; i < level; i++) {
    const cut = 5.3 + 2.8 * i, foot: V = [CX, 0.1835, BZ];
    grow(line, 'piece-' + i, foot, (q) => passage(beat(q), cut, cut + 0.35) - passage(beat(q), cut + 4.1, cut + 4.5), () => a.as('detail', () => piece(a, kind, foot, 0.036)),
      { low: [-0.245, 0, -0.15], high: [0, 0.05, 0], at: (q) => {
        const t = beat(q), fall = passage(t, cut + 0.35, cut + 1.3);
        return [-0.245 * passage(t, cut + 1.4, cut + 4.1), 0.049 * (1 - fall), -0.146 * (1 - fall)];
      } });
  }

  // Control cabin.
  a.box(P.carbon, [0.34, 0.1, 0.28], [0.19, 0.04, 0.21]);
  a.box(P.pearl, [0.34, 0.165, 0.28], [0.16, 0.09, 0.18]);
  a.box(P.brass, [0.34, 0.128, 0.28], [0.166, 0.01, 0.186]);
  a.box(P.slate, [0.34, 0.218, 0.28], [0.172, 0.016, 0.192]);
  a.box(P.glass, [0.32, 0.236, 0.26], [0.08, 0.02, 0.1]);
  a.drum(P.joint, [0.39, 0.232, 0.33], 0.022, 0.014, 0.019, 12);
  a.lamp(P.amber, [0.421, 0.178, 0.28], [0.005, 0.03, 0.13]);
  a.lamp(P.amber, [0.34, 0.178, 0.371], [0.11, 0.03, 0.005]);
  a.box(P.ochre, [0.34, 0.104, 0.387], [0.12, 0.01, 0.006]);

  // Service equipment, cumulative by level.
  tower(-0.37, -0.37, 0.14, 0.56, 3);
  tank(-0.17);
  pipe(P.mint, 0.01, [
    [-0.36, 0.12, -0.17],
    [-0.29, 0.12, -0.17],
    [-0.235, 0.128, -0.13],
  ]);
  arm(0.31, -0.03, 0.47, [0.02, 0.42, -0.04], -0.55);
  if (level >= 2) {
    tower(0.36, -0.36, 0.12, 0.42, 3);
    tank(-0.05);
    pipe(P.mint, 0.01, [
      [-0.36, 0.12, -0.05],
      [-0.3, 0.12, -0.05],
      [-0.25, 0.128, -0.05],
    ]);
    pipe(P.glass, 0.011, [
      [0.34, 0.12, -0.3],
      [0.23, 0.12, -0.22],
      [0.23, 0.12, -0.06],
      [0.165, 0.128, -0.06],
    ]);
    arm(-0.36, 0.12, 0.5, [-0.172, 0.4, 0.02], -0.6);
  }
  if (level >= 3) {
    arm(0.04, -0.38, 0.62, [-0.045, 0.58, -0.145], -0.6);
    a.beam(P.carbon, [-0.37, 0.58, -0.37], [-0.37, 0.84, -0.37], 0.014, 0.006);
    a.box(P.brass, [-0.37, 0.68, -0.37], [0.08, 0.01, 0.08]);
    line.turn('dish', [-0.37, 0.76, -0.37], up, -0.9, 0.9, (q) => 0.9 * Math.sin((TAU * q.time) / 16), () =>
      a.drum(P.pearl, [-0.35, 0.76, -0.35], 0.012, 0.02, 0.05, 16, aim([0, 0, 0], [1, 0.6, 1])));
    a.lamp(P.red, [-0.37, 0.85, -0.37], [0.012, 0.02, 0.012]);
  }
  return line;
}
