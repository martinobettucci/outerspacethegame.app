/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { coat, paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(variant: number, grade: number, enhanced: boolean, a: Kit): void {
  const C = paint;
  const g = Math.max(1, Math.min(3, Math.round(grade))),
    kind = Math.max(0, Math.min(5, Math.floor(variant))),
    sides = [-1, 1];
  const mix = (p: V, q: V, t: number): V => [
    p[0] + (q[0] - p[0]) * t,
    p[1] + (q[1] - p[1]) * t,
    p[2] + (q[2] - p[2]) * t,
  ];
  const orb = (c: number, p: V, r: number) => a.ball(c, p, [r, r, r]);
  const ram = (p: V, q: V, r: number) => {
    a.beam(C.carbon, p, mix(p, q, 0.58), r);
    a.beam(C.brass, mix(p, q, 0.54), mix(p, q, 0.61), r * 1.25);
    a.beam(C.frost, mix(p, q, 0.58), q, r * 0.5);
    orb(C.joint, p, r * 1.4);
    orb(C.joint, q, r * 1.1);
  };
  const pipe = (c: number, r: number, ...pts: V[]) => {
    let prev: V | undefined;
    for (const p of pts) {
      if (prev) a.beam(c, prev, p, r);
      orb(c, p, r * 1.15);
      prev = p;
    }
  };
  const foot = (x: number, z: number, top: V) => {
    a.box(C.slate, [x, -0.325, z], [0.2, 0.05, 0.16]);
    a.beam(C.steel, [x, -0.3, z], top, 0.035, 0.028);
    orb(C.joint, [x, -0.29, z], 0.045);
    for (const s of sides) a.drum(C.brass, [x + s * 0.07, -0.292, z], 0.018, 0.02, 0.018, 6);
  };
  if (kind === 0) {
    // quarter-shell glacis: shingled ceramic scales over stepped backing layers
    const rows = 4 + g,
      len = 2.4 / rows,
      ang = (f: number): number => Math.atan2(-1.02 * Math.cos(f), 1.25 * Math.sin(f));
    const at = (f: number, off: number, z: number, s = 0): V => {
      const q = ang(f);
      return [
        -0.5 + 1.25 * Math.cos(f) - Math.sin(q) * off + Math.cos(q) * s,
        -0.1 + 1.02 * Math.sin(f) + Math.cos(q) * off + Math.sin(q) * s,
        z,
      ];
    };
    for (let i = 0; i < rows; i++) {
      const step = 1.42 / (rows - 1),
        f = 0.08 + i * step,
        q = ang(f),
        tilt: V = [0, 0, q + 0.1];
      a.box(C.cobalt, at(f, -0.02, 0), [len, 0.035, 1.06], [0, 0, q]);
      a.box(C.brass, at(f, -0.055, 0), [len, 0.02, 1.1], [0, 0, q]);
      a.box(C.carbon, at(f, -0.095, 0), [len, 0.05, 1.14], [0, 0, q]);
      for (let k = -1; k < 2; k++) {
        if (k === 1 && i >= rows - 2) {
          a.box(C.glass, at(f, 0.01, 0.345), [len * 0.7, 0.025, 0.24], [0, 0, q]);
          continue;
        }
        const off = k === 0 ? 0.06 : 0.035;
        a.box(coat.armour(k === 0 && i % 2 === 1 ? C.frost : C.pearl), at(f, off, k * 0.345), [len, 0.05, 0.33], tilt);
        for (const s of sides)
          a.drum(
            C.brass,
            at(f, off + 0.028 + len * 0.03, k * 0.345 + s * 0.125, len * 0.3),
            0.016,
            0.02,
            0.016,
            6,
            tilt,
          );
      }
      if (enhanced) a.lamp(C.amber, at(f, 0.09 + len * 0.032, 0, len * 0.32), [0.022, 0.014, 0.17], tilt);
      if (i < rows - 1)
        for (const s of sides)
          a.beam(C.steel, at(f, -0.15, s * 0.42), at(f + step, -0.15, s * 0.42), 0.03);
    }
    for (const s of sides) {
      foot(0.55, s * 0.4, at(0.25, -0.15, s * 0.4));
      foot(-0.6, s * 0.4, at(1.45, -0.15, s * 0.4));
      a.box(C.slate, [0, -0.325, s * 0.4], [0.2, 0.05, 0.14]);
      ram([0, -0.28, s * 0.4], at(0.8, -0.15, s * 0.4), 0.05);
      if (g > 1) ram([-0.54, 0.1, s * 0.4], at(1.1, -0.15, s * 0.4), 0.035);
    }
    for (let i = 0; i < g + 1; i++)
      a.beam(C.frost, at(0.3 + i * 0.35, -0.15, -0.42), at(0.3 + i * 0.35, -0.15, 0.42), 0.022);
  } else if (kind === 1) {
    // monolithic 3-4-3 honeycomb with thick armored perimeter and dense cores
    const R = 0.235,
      ap = R * 0.866,
      cells: V[] = [];
    for (let r = -1; r < 2; r++)
      for (let i = 0, n = r === 0 ? 4 : 3; i < n; i++)
        cells.push([(i - (n - 1) / 2) * ap * 2, 0.39 + r * R * 1.5, r === 0 ? 0.52 : 0.42]);
    cells.forEach(([x, y, f], n) => {
      for (let k = 0; k < 6; k++) {
        const al = (k * Math.PI) / 3,
          dx = Math.cos(al),
          dy = Math.sin(al),
          d = 2 * ap;
        const outer = !cells.some((c) => Math.hypot(c[0] - x - dx * d, c[1] - y - dy * d) < 0.05),
          r = outer ? ap : ap - 0.018;
        a.box(
          outer ? (dy < -0.1 ? C.carbon : C.pearl) : k % 2 ? C.cobalt : C.slate,
          [x + dx * r, y + dy * r, 0],
          [R * (outer ? 1.02 : 0.92), outer ? 0.06 : 0.026, 2 * f - (outer ? 0 : 0.05)],
          [0, 0, al + Math.PI / 2],
        );
        if (g > 1 && k % 2 === 0) orb(C.frost, [x + dx * 0.125, y + dy * 0.125, f - 0.155], 0.014);
      }
      a.beam(C.black, [x, y, 0.05 - f], [x, y, f - 0.2], ap * 0.86);
      a.beam(n % 2 ? C.steel : C.brass, [x, y, f - 0.2], [x, y, f - 0.15], ap * 0.75, ap * 0.62);
      a.beam(n % 3 ? C.carbon : C.glass, [x, y, f - 0.15], [x, y, f - 0.11], ap * 0.42);
      if (enhanced) a.lamp(C.amber, [x, y, f - 0.1], [0.07, 0.07, 0.016]);
    });
    for (const x of [-2 * ap, 0, 2 * ap]) a.box(C.slate, [x, -0.27, 0], [0.24, 0.16, 0.78]);
    for (const s of sides) {
      for (const z of [-0.32, 0.32]) {
        foot(s * 0.7, z, [s * 0.61, 0.17, z]);
        orb(C.brass, [s * 0.843, 0.39 + z * 0.2, z], 0.025);
      }
      pipe(C.brass, 0.034, [s * ap, 0.91, -0.44], [s * ap, 0.91, 0.44]);
      if (g > 2) pipe(C.steel, 0.022, [s * ap, 0.91, 0.44], [s * 0.68, 0.67, 0.44], [s * 0.72, 0.62, 0.3]);
    }
  } else if (kind === 2) {
    // arched radiator stack beside a pagoda flare-damper tower
    const n = 8 + 2 * g,
      m = 3 + g;
    a.box(C.cobalt, [-0.36, -0.06, 0], [1, 0.2, 0.7]);
    for (let i = 0; i < n; i++) {
      const x = -0.82 + (i * 0.92) / (n - 1),
        h = 0.6 + 0.52 * Math.sin((Math.PI * (i + 0.5)) / n);
      a.box(coat.refractory(i % 2 ? C.slate : C.carbon), [x, h / 2 - 0.12, 0], [0.02, h, 0.96]);
      a.box(enhanced && i % 3 === 0 ? C.brass : C.frost, [x, h - 0.12, 0], [0.034, 0.03, 0.98]);
    }
    for (const s of sides) {
      for (let i = 0; i < g; i++)
        pipe(
          C.brass,
          0.028,
          [-0.84, 0.14 + i * 0.22, s * 0.3],
          [0.2, 0.14 + i * 0.22, s * 0.3],
          [0.5, 0.14 + i * 0.22, s * 0.06],
        );
      foot(-0.68, s * 0.3, [-0.68, -0.12, s * 0.3]);
      foot(-0.08, s * 0.3, [-0.08, -0.12, s * 0.3]);
      if (g > 1) ram([0.12, -0.02, s * 0.42], [0.5, -0.24, s * 0.2], 0.035);
    }
    a.drum(C.slate, [0.52, -0.3, 0], 0.26, 0.1, 0.22, 24);
    a.drum(C.steel, [0.52, 0.3, 0], 0.13, 1.1, 0.11, 20);
    for (let i = 0; i < m; i++) {
      const y = -0.08 + (i * 0.8) / (m - 1),
        r = 0.345 - i * 0.02;
      a.drum(i % 2 ? C.cobalt : C.pearl, [0.52, y, 0], r, 0.09, r * 0.58, 28);
      a.drum(C.brass, [0.52, y - 0.052, 0], r * 0.85, 0.02, r * 0.85, 28);
      if (enhanced || i % 2 === 0) {
        a.lamp(C.amber, [0.655, y + 0.075, 0], [0.018, 0.045, 0.09]);
        a.lamp(C.amber, [0.52, y + 0.075, 0.135], [0.09, 0.045, 0.018]);
      }
    }
    a.drum(C.pearl, [0.52, 0.92, 0], 0.14, 0.22, 0.3, 28);
    a.drum(C.black, [0.52, 1.033, 0], 0.26, 0.01, 0.26, 28);
    a.lamp(C.ochre, [0.52, 1.043, 0], [0.16, 0.01, 0.16]);
  } else if (kind === 3) {
    // pin-actuated nanotech field frozen while surging into a crystalline crest
    const rows = 4 + g;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < 8; i++) {
        const x = (i - 3.5) * 0.18 + (j % 2 ? 0.045 : -0.045),
          z = (j - (rows - 1) / 2) * 0.155;
        const h =
          -0.02 +
          0.93 * Math.exp(-((x + 0.28) ** 2 / 0.09 + (z + 0.1) ** 2 / 0.1)) +
          0.34 * Math.exp(-((x - 0.45) ** 2 / 0.04 + (z - 0.1) ** 2 / 0.06)) +
          0.035 * Math.sin(9 * x + 5 * z);
        const lo = Math.max(-0.24, h - 0.46),
          crest = h > 0.5,
          active = h > 0.12 && !crest;
        a.beam(C.steel, [x, -0.35, z], [x, lo + 0.02, z], 0.03);
        a.drum(
          crest ? C.frost : active ? C.cobalt : C.carbon,
          [x, (lo + h) / 2, z],
          0.09,
          h - lo,
          0.09,
          6,
        );
        a.drum(crest ? C.pearl : active ? C.glass : C.slate, [x, h + 0.035, z], 0.09, 0.07, 0.05, 6);
        if (active) a.lamp(C.blue, [x, h + 0.075, z], [0.045, 0.012, 0.045]);
        if (enhanced && crest) {
          a.drum(C.brass, [x, h - 0.06, z], 0.096, 0.025, 0.096, 6);
          a.lamp(C.amber, [x, h + 0.075, z], [0.045, 0.012, 0.045]);
        }
      }
    for (const s of sides) {
      a.beam(C.brass, [-0.74, -0.29, s * 0.53], [0.74, -0.29, s * 0.53], 0.022);
      a.beam(C.brass, [s * 0.74, -0.29, -0.53], [s * 0.74, -0.29, 0.53], 0.022);
      for (const t of sides) a.box(C.slate, [s * 0.74, -0.3, t * 0.53], [0.1, 0.1, 0.1]);
    }
  } else if (kind === 4) {
    // accordion photovoltaic sail on a truss boom and slewing drive
    const rows = 3 + g,
      pitch = 0.8 / rows;
    for (let i = 0; i < 6; i++) {
      const th = i % 2 ? -0.4 : 0.4,
        cs = Math.cos(th),
        sn = Math.sin(th),
        rot: V = [0, th, 0];
      const on = (u: number, v: number, w: number): V => [
        (i - 2.5) * 0.267 + u * cs + w * sn,
        0.58 + v,
        w * cs - u * sn,
      ];
      a.box(enhanced ? C.brass : C.frost, on(0, 0, 0), [0.28, 0.84, 0.018], rot);
      a.beam(C.brass, on(0, -0.4, 0.024), on(0, 0.4, 0.024), 0.006);
      for (let r = 0; r < rows; r++)
        for (const c of sides)
          a.box(
            (r + i + (c > 0 ? 1 : 0)) % 3 ? C.cobalt : C.glass,
            on(c * 0.067, (r - (rows - 1) / 2) * pitch, 0.014),
            [0.122, pitch - 0.014, 0.014],
            rot,
          );
    }
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 0.267,
        z = i % 2 ? -0.054 : 0.054;
      a.beam(C.joint, [x, 0.08, z], [x, 1.01, z], 0.014);
      orb(C.brass, [x, 1.01, z], 0.022);
      a.beam(C.steel, [x, 0.08, -0.1], [x, 0.08, 0.1], 0.016);
      if (i < 6)
        a.beam(C.frost, [x, 0.08, i % 2 ? 0.1 : -0.1], [x + 0.267, 0.08, i % 2 ? -0.1 : 0.1], 0.011);
      if (enhanced) a.lamp(C.amber, [x, 1.04, z], [0.026, 0.02, 0.026]);
    }
    a.drum(C.slate, [0, -0.26, 0], 0.24, 0.18, 0.2, 28);
    a.drum(C.brass, [0, -0.155, 0], 0.2, 0.03, 0.2, 28);
    a.drum(C.pearl, [0, -0.04, 0], 0.15, 0.24, 0.11, 24);
    for (const s of sides) {
      a.beam(C.steel, [-0.8, 0.08, s * 0.1], [0.8, 0.08, s * 0.1], 0.02);
      foot(s * 0.65, 0.35, [s * 0.45, 0.07, 0.1]);
      foot(s * 0.65, -0.35, [s * 0.45, 0.07, -0.1]);
      a.box(C.slate, [s * 0.4, -0.325, -0.42], [0.16, 0.05, 0.16]);
      ram([s * 0.4, -0.28, -0.42], [s * 0.534, 0.6, -0.07], 0.04);
      a.box(C.pearl, [s * 0.36, -0.27, 0.4], [0.24, 0.16, 0.26]);
      a.lamp(g > 1 ? C.blue : C.amber, [s * 0.36, -0.25, 0.534], [0.13, 0.025, 0.012]);
      if (g > 1)
        pipe(C.brass, 0.016, [s * 0.36, -0.18, 0.4], [s * 0.25, -0.1, 0.25], [s * 0.1, -0.06, 0.08]);
    }
  } else {
    // articulated welding arm arched over a breached hull section
    const S: V = [-0.42, 0.12, 0],
      E: V = [-0.28, 0.86, 0],
      W: V = [0.4, 0.72, 0],
      T: V = [0.54, 0.3, 0];
    const link = (p: V, q: V, w: number, h: number) => {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]),
        rot: V = [0, 0, Math.atan2(q[1] - p[1], q[0] - p[0])];
      a.beam(C.slate, p, q, h * 0.42);
      a.box(C.pearl, mix(p, q, 0.5), [L * 0.66, h, w], rot);
      a.box(C.cobalt, mix(p, q, 0.5), [L * 0.4, h * 0.4, w + 0.02], rot);
    };
    const hub = (p: V, r: number) => {
      a.beam(C.carbon, [p[0], p[1], -0.13], [p[0], p[1], 0.13], r);
      a.beam(C.brass, [p[0], p[1], 0.13], [p[0], p[1], 0.155], r * 0.7);
    };
    link(S, E, 0.15, 0.15);
    link(E, W, 0.13, 0.12);
    link(W, T, 0.1, 0.1);
    hub(S, 0.12);
    hub(E, 0.1);
    hub(W, 0.08);
    a.beam(C.brass, T, [0.565, 0.13, 0], 0.045, 0.018);
    a.lamp(C.ice, [0.57, 0.085, 0], [0.035, 0.06, 0.035]);
    orb(C.glass, [0.55, 0.42, 0.075], 0.042);
    a.drum(C.slate, [-0.42, -0.27, 0], 0.22, 0.16, 0.2, 24);
    a.drum(C.brass, [-0.42, -0.175, 0], 0.2, 0.03, 0.2, 24);
    a.drum(C.pearl, [-0.42, -0.04, 0], 0.17, 0.24, 0.12, 24);
    a.beam(C.brass, [-0.5, 0.72, -0.09], [-0.5, 0.72, 0.09], 0.1);
    a.beam(C.steel, [-0.5, 0.72, 0], E, 0.03);
    for (const s of sides) {
      a.beam(C.frost, [-0.5, 0.72, s * 0.09], [-0.5, 0.72, s * 0.11], 0.14);
      ram([-0.57, 0.02, s * 0.1], [-0.38, 0.5, s * 0.1], 0.032);
      if (g > 1) ram([-0.31, 0.6, s * 0.1], [0.12, 0.74, s * 0.1], 0.028);
      foot(0.24, s * 0.3, [0.24, -0.07, s * 0.3]);
      foot(0.66, s * 0.3, [0.66, -0.09, s * 0.3]);
      pipe(C.steel, 0.024, [0.14, -0.1, s * 0.3], [0.42, -0.045, s * 0.3], [0.7, -0.1, s * 0.3]);
      const x = -0.63 + s * 0.1;
      a.box(C.slate, [x, -0.325, -0.42], [0.18, 0.05, 0.18]);
      a.drum(s > 0 ? C.glass : C.terra, [x, -0.05, -0.42], 0.08, 0.5, 0.08, 20);
      a.ball(C.frost, [x, 0.2, -0.42], [0.08, 0.07, 0.08]);
      a.drum(C.brass, [x, 0.285, -0.42], 0.025, 0.05, 0.02, 8);
    }
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++)
        if (i !== 0 || j !== 0)
          a.box(
            (i + j) % 2 ? C.pearl : C.frost,
            [0.42 + i * 0.28, -0.05 * i * i, j * 0.3],
            [0.275, 0.05, 0.285],
            [0, 0, -0.3 * i],
          );
    a.box(C.black, [0.42, -0.03, 0], [0.28, 0.03, 0.3]);
    a.drum(C.brass, [0.42, 0.025, 0], 0.145, 0.03, 0.135, 8);
    for (let i = 0; i < 4 + 2 * g; i++) {
      const t = (i * Math.PI) / (2 + g);
      a.lamp(
        i < 2 ? C.amber : C.ochre,
        [0.42 + 0.145 * Math.cos(t), 0.036, 0.145 * Math.sin(t)],
        [0.026, 0.012, 0.026],
      );
    }
    a.box(C.carbon, [-0.53, -0.32, 0.42], [0.5, 0.06, 0.3]);
    for (let i = 0; i < 3 + g; i++)
      a.box(
        i % 2 ? C.frost : C.brass,
        [-0.74 + i * 0.085, -0.12, 0.42],
        [0.022, 0.34, 0.26],
        [0, 0, -0.15],
      );
    pipe(
      C.joint,
      0.016,
      [-0.53, 0.31, -0.42],
      [-0.5, 0.6, -0.24],
      [-0.28, 0.98, -0.1],
      [0.1, 0.93, -0.08],
      [0.4, 0.82, -0.05],
    );
    if (enhanced) {
      a.drum(C.brass, [-0.28, 0.97, 0], 0.06, 0.03, 0.05, 12);
      a.lamp(C.amber, [-0.28, 1.005, 0], [0.06, 0.04, 0.06]);
      a.lamp(C.amber, [0.06, 0.79, 0.078], [0.2, 0.02, 0.012], [0, 0, -0.203]);
    }
  }
}
