/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(variant: number, grade: number, enhanced: boolean, a: Kit): void {
  const c = paint;
  const g = Math.max(1, Math.min(3, Math.round(grade)));
  const kind = ((Math.floor(variant) % 5) + 5) % 5;
  const up: V = [0, 1, 0],
    zero: V = [0, 0, 0],
    TAU = Math.PI * 2;

  // --- vector helpers; rotations are intrinsic XYZ (R = Rx * Ry * Rz) ---
  const go = (o: V, u: V, s: number, v: V = zero, t = 0): V => [
    o[0] + u[0] * s + v[0] * t,
    o[1] + u[1] * s + v[1] * t,
    o[2] + u[2] * s + v[2] * t,
  ];
  const cross = (p: V, q: V): V => [
    p[1] * q[2] - p[2] * q[1],
    p[2] * q[0] - p[0] * q[2],
    p[0] * q[1] - p[1] * q[0],
  ];
  const size = (p: V): number => Math.hypot(p[0], p[1], p[2]);
  const unit = (p: V): V => go(zero, p, 1 / (size(p) || 1));
  const frame = (n: V): { u: V; v: V } => {
    const u: V = Math.abs(n[1]) > 0.999 ? [1, 0, 0] : unit(cross(up, n));
    return { u, v: cross(n, u) };
  };
  const slab = (color: number, at: V, dims: V, ax: V, ay: V, glow = false) => {
    const az = cross(ax, ay),
      flat = Math.abs(az[0]) > 0.9999;
    const rot: V = flat
      ? [Math.atan2(ay[2], ay[1]), (Math.sign(az[0]) * Math.PI) / 2, 0]
      : [Math.atan2(-az[1], az[2]), Math.asin(az[0]), Math.atan2(-ay[0], ax[0])];
    if (glow) a.lamp(color, at, dims, rot);
    else a.box(color, at, dims, rot);
  };

  // --- mechanical helpers ---
  const ring = (color: number, o: V, n: V, r: number, count: number, thick: number) => {
    const f = frame(n);
    const at = (i: number): V =>
      go(o, f.u, r * Math.cos((TAU * i) / count), f.v, r * Math.sin((TAU * i) / count));
    for (let i = 0; i < count; i++) a.beam(color, at(i - 0.5), at(i + 0.5), thick);
  };
  const ram = (from: V, to: V, r: number) => {
    const mid = go(from, go(to, from, -1), 0.55);
    a.beam(c.brass, from, mid, r);
    a.beam(c.frost, mid, to, r * 0.55);
  };
  const collar = (x: number, y: number, z: number, r: number) => {
    for (let i = 0; i < 8; i++) {
      const t = (TAU * i) / 8;
      a.lamp(c.amber, [x + r * Math.sin(t), y, z + r * Math.cos(t)], [0.07, 0.018, 0.01], [0, t, 0]);
    }
  };
  const dish = (
    o: V,
    n: V,
    r: number,
    depth: number,
    count: number,
    bands: number,
    ribs: number,
    legs: number,
  ) => {
    const f = frame(n),
      focus = (r * r) / (4 * depth);
    const lift = (q: number): number => depth * (q / r) * (q / r);
    const at = (t: number, q: number, h: number): V =>
      go(go(o, n, h), f.u, q * Math.cos(t), f.v, q * Math.sin(t));
    for (let j = 0; j < bands; j++) {
      const q0 = r * (0.12 + (0.88 * j) / bands),
        q1 = r * (0.12 + (0.88 * (j + 1)) / bands);
      for (let i = 0; i < count; i++) {
        const t = (TAU * i) / count,
          p0 = at(t, q0, lift(q0)),
          p1 = at(t, q1, lift(q1)),
          run = go(p1, p0, -1);
        const side = go(zero, f.u, -Math.sin(t), f.v, Math.cos(t));
        slab(
          j === 0 ? c.steel : (i + j) % 4 === 0 ? c.frost : c.pearl,
          go(p0, run, 0.5),
          [2 * q1 * Math.tan(Math.PI / count) * 0.97, size(run) * 1.02, 0.014],
          side,
          unit(run),
        );
      }
    }
    ring(c.brass, go(o, n, depth), n, r * 1.02, count, 0.006 + r * 0.014);
    for (let i = 0; i < ribs; i++)
      a.beam(
        c.slate,
        go(o, n, -0.2 * r),
        at((TAU * i) / ribs, r * 0.8, lift(r * 0.8) - 0.02),
        0.013,
        0.008,
      );
    for (let i = 0; i < legs; i++)
      a.beam(
        c.carbon,
        at((TAU * (i + 0.25)) / legs, r * 0.88, lift(r * 0.88)),
        go(o, n, focus),
        0.004 + r * 0.012,
      );
    a.beam(c.carbon, go(o, n, -0.28 * r), go(o, n, 0.01 * r), r * 0.16, r * 0.26);
    a.beam(c.brass, o, go(o, n, 0.22 * r), r * 0.13, r * 0.07);
    a.beam(c.carbon, go(o, n, focus - 0.12 * r), go(o, n, focus + 0.06 * r), r * 0.07, r * 0.1);
    a.ball(c.glass, go(o, n, focus - 0.14 * r), [r * 0.06, r * 0.06, r * 0.06]);
  };

  // --- shared open support frame, clamped directly to the sled at y = -0.35 ---
  for (const s of [-1, 1]) {
    a.beam(c.slate, [-0.74, -0.27, s * 0.38], [0.74, -0.27, s * 0.38], 0.032);
    a.beam(c.steel, [s * 0.62, -0.27, -0.38], [s * 0.62, -0.27, 0.38], 0.028);
    for (const t of [-1, 1]) {
      a.box(c.joint, [s * 0.62, -0.325, t * 0.38], [0.17, 0.05, 0.17]);
      a.drum(c.brass, [s * 0.62, -0.235, t * 0.38], 0.045, 0.03, 0.038, 12);
      if (enhanced) a.lamp(c.amber, [s * 0.712, -0.325, t * 0.38], [0.01, 0.02, 0.1]);
    }
    if (enhanced) a.beam(c.ochre, [-0.5, -0.225, s * 0.38], [0.5, -0.225, s * 0.38], 0.012);
  }
  a.box(c.pearl, [0.62, -0.18, 0], [0.2, 0.2, 0.34]);
  a.box(c.carbon, [0.62, -0.07, 0], [0.16, 0.03, 0.28]);
  for (let i = 0; i < 3; i++) a.lamp(c.amber, [0.724, -0.15, (i - 1) * 0.1], [0.012, 0.05, 0.07]);
  if (g >= 2) {
    a.beam(c.frost, [-0.62, -0.15, -0.2], [-0.62, -0.15, 0.2], 0.09);
    for (const s of [-1, 1]) {
      a.ball(c.frost, [-0.62, -0.15, s * 0.2], [0.09, 0.09, 0.05]);
      a.beam(c.brass, [-0.62, -0.15, s * 0.12 - 0.012], [-0.62, -0.15, s * 0.12 + 0.012], 0.097);
      a.beam(c.mint, [-0.62, -0.17, s * 0.06], [-0.18, -0.25, s * 0.06], 0.016);
    }
  }
  if (g >= 3) {
    for (let i = 0; i < 5; i++) a.box(c.carbon, [-0.24 + i * 0.12, -0.2, 0.44], [0.02, 0.14, 0.16]);
    a.beam(c.mint, [-0.3, -0.17, 0.48], [0.3, -0.17, 0.48], 0.014);
  }

  if (kind === 0) {
    // single giant reflector on an elevation yoke
    const o: V = [-0.12, 0.5, -0.08],
      n = unit([0.6, 0.693, 0.4]),
      f = frame(n),
      p = go(o, n, -0.12);
    const ahead = unit([n[0], 0, n[2]]);
    dish(o, n, 0.54, 0.15, 10 + g * 2, 3, 8, g === 1 ? 3 : 4);
    a.drum(c.slate, [p[0], -0.22, p[2]], 0.24, 0.26, 0.2, 24);
    a.drum(c.brass, [p[0], -0.08, p[2]], 0.25, 0.03, 0.25, 24);
    a.drum(c.carbon, [p[0], -0.04, p[2]], 0.27, 0.05, 0.26, 24);
    a.beam(c.brass, go(p, f.u, -0.27), go(p, f.u, 0.27), 0.06);
    for (const s of [-1, 1]) {
      const arm = go(p, f.u, s * 0.21);
      slab(c.pearl, [arm[0], 0.2, arm[2]], [0.07, 0.5, 0.16], f.u, up);
      ram(
        go([p[0], -0.02, p[2]], ahead, 0.2, f.u, s * 0.1),
        go(go(o, n, -0.03), f.u, s * 0.1, f.v, -0.1),
        0.026,
      );
    }
    if (g >= 2) {
      a.beam(c.steel, [0.62, -0.25, -0.38], [0.62, 0.76, -0.38], 0.024, 0.012);
      for (let i = 0; i < 3; i++)
        a.beam(
          c.brass,
          [0.54 + i * 0.02, 0.56 + i * 0.07, -0.38],
          [0.7 - i * 0.02, 0.56 + i * 0.07, -0.38],
          0.008,
        );
      a.lamp(c.red, [0.62, 0.772, -0.38], [0.025, 0.025, 0.025]);
    }
    if (g >= 3) dish([0.66, 0.42, -0.33], n, 0.15, 0.04, 8, 2, 0, 3);
    if (enhanced)
      for (let i = 0; i < 8; i++) {
        const t = (TAU * i) / 8;
        slab(
          c.amber,
          go(go(o, n, 0.17), f.u, 0.54 * Math.cos(t), f.v, 0.54 * Math.sin(t)),
          [0.035, 0.035, 0.012],
          f.u,
          f.v,
          true,
        );
      }
  } else if (kind === 1) {
    // three phased dishes on one long baseline truss
    const n = unit([0.5, 0.7, 0.51]),
      f = frame(n);
    a.beam(c.brass, [-0.78, 0, 0], [0.78, 0, 0], 0.022);
    for (const s of [-1, 1]) {
      a.beam(c.pearl, [-0.78, 0.2, s * 0.11], [0.78, 0.2, s * 0.11], 0.022);
      for (let i = 0; i < 5; i++) {
        const x = -0.78 + i * 0.312;
        a.beam(c.steel, [x, 0.2, s * 0.11], [x + 0.156, 0, 0], 0.011);
        a.beam(c.steel, [x + 0.156, 0, 0], [x + 0.312, 0.2, s * 0.11], 0.011);
      }
      for (const t of [-1, 1]) a.beam(c.slate, [s * 0.45, 0.01, 0], [s * 0.45, -0.27, t * 0.38], 0.026);
    }
    for (let i = 0; i < 6; i++)
      a.beam(c.steel, [-0.78 + i * 0.312, 0.2, -0.11], [-0.78 + i * 0.312, 0.2, 0.11], 0.012);
    a.drum(c.slate, [0, -0.23, 0], 0.17, 0.24, 0.12, 20);
    a.drum(c.brass, [0, -0.11, 0], 0.15, 0.03, 0.15, 20);
    a.box(c.pearl, [0, -0.01, 0], [0.26, 0.18, 0.28]);
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.56,
        o: V = [x, i === 1 ? 0.74 : 0.46, 0];
      a.drum(c.carbon, [x, 0.215, 0], 0.095, 0.05, 0.085, 16);
      a.beam(c.slate, [x, 0.18, 0], go(o, n, -0.06), 0.05, 0.034);
      ram([x + 0.06, 0.23, 0.06], go(go(o, n, 0.003), f.v, -0.12), 0.017);
      dish(o, n, 0.28, 0.07, 8 + g, 2, 0, 3);
    }
    if (g >= 2) {
      a.beam(c.glass, [-0.7, 0.06, 0.13], [0.7, 0.06, 0.13], 0.024);
      for (let i = 0; i < 4; i++)
        a.beam(c.brass, [-0.6 + i * 0.4, 0.05, 0.13], [-0.6 + i * 0.4, 0.2, 0.11], 0.014);
    }
    if (g >= 3) {
      for (const s of [-1, 1]) {
        a.box(c.pearl, [s * 0.79, 0.1, 0], [0.07, 0.25, 0.27]);
        a.lamp(c.blue, [s * 0.828, 0.12, 0], [0.01, 0.04, 0.16]);
      }
      a.box(c.carbon, [0, -0.01, 0.2], [0.3, 0.15, 0.12]);
      for (let i = 0; i < 3; i++) a.lamp(c.amber, [(i - 1) * 0.085, 0, 0.264], [0.06, 0.05, 0.01]);
    }
    if (enhanced)
      for (let i = 0; i < 6; i++) a.lamp(c.amber, [-0.65 + i * 0.26, 0.2, 0.136], [0.1, 0.018, 0.01]);
  } else if (kind === 2) {
    // clustered optical tubes in a fork mount
    const n = unit([0.8, 0.55, -0.24]),
      f = frame(n),
      hub: V = [0, 0.44, 0],
      ahead = unit([n[0], 0, n[2]]),
      count = 3 + g;
    const scope = (p: V, r: number, back: number, front: number, color: number) => {
      a.beam(color, go(p, n, back), go(p, n, front - 0.1), r);
      a.beam(c.carbon, go(p, n, front - 0.13), go(p, n, front), r * 1.08, r * 1.14);
      a.beam(c.brass, go(p, n, front - 0.012), go(p, n, front + 0.006), r * 1.2);
      a.beam(c.black, go(p, n, front), go(p, n, front + 0.01), r);
      a.ball(c.glass, go(p, n, front - r * 0.3), [r * 0.8, r * 0.8, r * 0.8]);
      a.beam(c.slate, go(p, n, back), go(p, n, back - 0.07), r * 0.85, r * 0.5);
      a.beam(c.brass, go(p, n, back + 0.05), go(p, n, back + 0.075), r * 1.06);
    };
    scope(hub, 0.12, -0.46, 0.55, c.pearl);
    for (let i = 0; i < count; i++) {
      const t = (TAU * i) / count + Math.PI / 2;
      scope(
        go(hub, f.u, 0.235 * Math.cos(t), f.v, 0.235 * Math.sin(t)),
        0.085,
        -0.46,
        0.44 + 0.07 * (i % 2),
        i % 2 ? c.frost : c.pearl,
      );
    }
    ring(c.steel, go(hub, n, -0.28), n, 0.325, 12, 0.016);
    ring(c.brass, go(hub, n, 0.24), n, 0.325, 12, 0.016);
    a.drum(c.slate, [0, -0.28, 0], 0.34, 0.14, 0.32, 28);
    a.drum(c.brass, [0, -0.195, 0], 0.36, 0.03, 0.36, 28);
    a.drum(c.carbon, [0, -0.16, 0], 0.42, 0.05, 0.41, 28);
    for (const s of [-1, 1]) {
      const arm = go(hub, f.u, s * 0.37),
        face = go(hub, f.u, s * 0.41);
      slab(c.pearl, [arm[0], 0.16, arm[2]], [0.07, 0.6, 0.2], f.u, up);
      a.beam(c.brass, go(hub, f.u, s * 0.2), go(hub, f.u, s * 0.43), 0.07);
      a.beam(c.carbon, go(hub, f.u, s * 0.4), go(hub, f.u, s * 0.45), 0.1, 0.085);
      if (g >= 2) slab(c.amber, [face[0], 0.12, face[2]], [0.012, 0.2, 0.045], f.u, up, true);
      ram(
        go([0, -0.14, 0], ahead, 0.3, f.u, s * 0.12),
        go(go(hub, n, 0.15), f.v, -0.325, f.u, s * 0.12),
        0.028,
      );
    }
    if (g >= 3) scope(go(hub, f.v, 0.385), 0.035, -0.12, 0.2, c.frost);
    if (enhanced) collar(0, -0.16, 0, 0.424);
  } else if (kind === 3) {
    // stepped folding phased-array wall on scissor arms
    const tilt = 0.5,
      fold = 0.24,
      ex: V = [1, 0, 0],
      hub: V = [0, 0.54, -0.02];
    const rise: V = [0, Math.cos(tilt), -Math.sin(tilt)],
      n: V = [0, Math.sin(tilt), Math.cos(tilt)];
    for (let i = -2; i <= 2; i++) {
      const m = Math.abs(i),
        s = Math.sign(i),
        bend = m === 0 ? 0 : m === 1 ? s * fold : -s * fold;
      const x = m === 0 ? 0 : s * (0.17 + 0.17 * (2 * m - 1) * Math.cos(fold)),
        tall = 1 - 0.19 * m,
        rows = 4 + g - m;
      const o = go(hub, ex, x, n, m === 0 ? 0 : 0.17 * Math.sin(fold));
      const ax = go(zero, ex, Math.cos(bend), n, Math.sin(bend)),
        out = cross(ax, rise),
        pitch = (tall - 0.09) / rows;
      slab(c.carbon, o, [0.33, tall, 0.03], ax, rise);
      for (const e of [-1, 1]) {
        slab(c.pearl, go(o, rise, e * (tall / 2 - 0.018)), [0.334, 0.036, 0.06], ax, rise);
        slab(c.pearl, go(o, ax, e * 0.156), [0.02, tall - 0.07, 0.054], ax, rise);
        for (let r = 0; r < rows; r++) {
          const tint =
            (r + m + (e > 0 ? 1 : 0)) % 3 === 0 ? c.glass : (r + m) % 2 === 0 ? c.cobalt : c.slate;
          slab(
            tint,
            go(go(o, out, 0.02), ax, e * 0.072, rise, (r - (rows - 1) / 2) * pitch),
            [0.13, pitch - 0.016, 0.016],
            ax,
            rise,
          );
        }
      }
      slab(c.blue, go(go(o, out, 0.033), rise, 0.018 - tall / 2), [0.1, 0.012, 0.008], ax, rise, true);
      if (enhanced)
        slab(c.amber, go(go(o, out, 0.033), rise, tall / 2 - 0.018), [0.24, 0.014, 0.008], ax, rise, true);
      if (m > 0) {
        const pin = go(
          hub,
          ex,
          s * (0.17 + (m - 1) * 0.34 * Math.cos(fold)),
          n,
          (m - 1) * 0.34 * Math.sin(fold),
        );
        a.beam(c.brass, go(pin, rise, -tall * 0.46), go(pin, rise, tall * 0.46), 0.017);
      }
    }
    a.drum(c.slate, [0, -0.25, -0.1], 0.26, 0.2, 0.22, 24);
    a.drum(c.brass, [0, -0.14, -0.1], 0.25, 0.03, 0.25, 24);
    a.drum(c.carbon, [0, -0.1, -0.1], 0.27, 0.05, 0.25, 24);
    a.beam(c.slate, [0, -0.1, -0.12], [0, 0.5, -0.12], 0.085, 0.06);
    a.beam(c.brass, [0, 0.49, -0.13], go(hub, n, -0.01), 0.07);
    a.box(c.pearl, [0, 0.13, -0.02], [0.24, 0.2, 0.2]);
    for (const s of [-1, 1]) {
      ram([s * 0.15, -0.08, 0.07], go(go(hub, rise, -0.3, n, -0.02), ex, s * 0.14), 0.028);
      for (let i = 0; i < 3; i++) {
        const x0 = s * (0.12 + i * 0.22),
          x1 = s * (0.34 + i * 0.22);
        a.beam(c.brass, [x0, 0.06, 0.05], [x1, 0.2, 0.05], 0.014);
        a.beam(c.steel, [x0, 0.2, 0.03], [x1, 0.06, 0.03], 0.014);
      }
      a.beam(c.slate, [s * 0.76, 0.19, 0.04], [s * 0.72, 0.32, 0.1], 0.016);
      a.beam(c.steel, [s * 0.05, 0.3, -0.12], [s * 0.34, 0.5, -0.02], 0.02);
      if (g >= 2) a.beam(c.steel, [s * 0.05, 0.44, -0.12], [s * 0.66, 0.54, -0.02], 0.018);
    }
    if (g >= 3) a.beam(c.pearl, go(hub, rise, 0.53, ex, -0.24), go(hub, rise, 0.53, ex, 0.24), 0.02);
  } else {
    // lattice beacon tower with gimbal rings and four relay horns
    const core: V = [0, 0.7, 0];
    const node = (k: number, h: number): V => {
      const t = Math.PI / 4 + (k * Math.PI) / 2,
        r = 0.2 - 0.11 * h;
      return [r * Math.cos(t), -0.1 + 0.7 * h, r * Math.sin(t)];
    };
    a.drum(c.slate, [0, -0.25, 0], 0.27, 0.2, 0.22, 24);
    a.drum(c.brass, [0, -0.14, 0], 0.24, 0.03, 0.24, 24);
    a.drum(c.carbon, [0, -0.105, 0], 0.26, 0.04, 0.24, 24);
    a.drum(c.cobalt, [0, 0.25, 0], 0.05, 0.7, 0.04, 14);
    for (let k = 0; k < 4; k++) {
      a.beam(c.pearl, node(k, 0), node(k, 1), 0.02, 0.015);
      for (let b = 0; b < 4; b++) {
        a.beam(c.steel, node(k, b / 4), node(k + 1, (b + 1) / 4), 0.009);
        if (b > 0) a.beam(c.steel, node(k, b / 4), node(k + 1, b / 4), 0.01);
      }
      const s = k < 2 ? -1 : 1,
        onX = k % 2 === 0,
        d: V = onX ? [s, 0, 0] : [0, 0, s],
        reach = onX ? 0.56 : 0.36;
      const mount = go([0, 0.3, 0], d, reach);
      a.beam(c.slate, [0, 0.3, 0], mount, 0.028);
      a.beam(c.brass, go([0, 0.08, 0], d, 0.1), go([0, 0.28, 0], d, reach - 0.05), 0.014);
      a.box(c.carbon, mount, [0.1, 0.1, 0.1]);
      a.beam(c.brass, go(mount, d, 0.04), go(mount, d, 0.2), 0.035, 0.12);
      a.beam(c.pearl, go(mount, d, 0.19), go(mount, d, 0.212), 0.132);
      a.beam(c.glass, go(mount, d, 0.21), go(mount, d, 0.22), 0.105);
      a.beam(
        c.slate,
        [k % 2 ? 0.62 : -0.62, -0.25, s * 0.38],
        [k % 2 ? 0.12 : -0.12, 0.08, s * 0.08],
        0.028,
        0.02,
      );
    }
    a.drum(c.carbon, [0, 0.6, 0], 0.12, 0.04, 0.155, 20);
    a.drum(c.glass, [0, 0.71, 0], 0.095, 0.18, 0.095, 20);
    a.drum(c.pearl, [0, 0.82, 0], 0.16, 0.05, 0.09, 20);
    for (let i = 0; i < 6; i++) {
      const t = (TAU * i) / 6,
        q = t + Math.PI / 6;
      a.lamp(c.ice, [0.1 * Math.sin(t), 0.71, 0.1 * Math.cos(t)], [0.03, 0.16, 0.012], [0, t, 0]);
      a.box(c.pearl, [0.125 * Math.sin(q), 0.71, 0.125 * Math.cos(q)], [0.018, 0.19, 0.05], [0, q, 0]);
    }
    a.beam(c.frost, [0, 0.84, 0], [0, 1.037, 0], 0.022, 0.007);
    a.lamp(c.red, [0, 1.045, 0], [0.022, 0.02, 0.022]);
    for (let i = 0; i < g; i++) {
      const y = 0.89 + i * 0.05,
        w = 0.12 - i * 0.03;
      a.beam(c.brass, [-w, y, 0], [w, y, 0], 0.007);
      a.beam(c.brass, [0, y, -w], [0, y, w], 0.007);
    }
    const tiltA = unit([0.35, 0.9, 0.25]),
      tiltB = unit([-0.35, 0.9, -0.25]),
      axle = frame(tiltA).u;
    ring(c.pearl, core, tiltA, 0.4, 18, 0.019);
    if (g >= 2) ring(c.brass, core, tiltB, 0.4, 18, 0.014);
    for (const s of [-1, 1]) {
      const pin = go(core, axle, s * 0.4);
      a.beam(c.slate, go([0, 0.6, 0], axle, s * 0.12), pin, 0.018, 0.012);
      a.ball(c.brass, pin, [0.036, 0.036, 0.036]);
      if (g >= 3) a.beam(c.mint, [s * 0.07, -0.09, 0], [s * 0.055, 0.58, 0], 0.012);
    }
    if (enhanced) collar(0, -0.105, 0, 0.262);
  }
}
