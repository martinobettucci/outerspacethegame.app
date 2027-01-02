/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
// stationPlan.ts: brass navigation periscope siting a Y-shaped habitat. Units: CSS px and seconds.
export type Vec3 = readonly [number, number, number];
export interface Pt {
  readonly x: number;
  readonly y: number;
}
export interface Projected extends Pt {
  readonly depth: number;
}
export interface View {
  readonly yaw: number;
  readonly dx: number;
  readonly dy: number;
}
type Plan = readonly [number, number];
type Seg = readonly [Pt, Pt];
type Kind = 'hull' | 'deck' | 'panel';
interface Edge {
  readonly a: number;
  readonly b: number;
  readonly f: number;
  readonly g: number;
}
export interface Solid {
  readonly verts: readonly Vec3[];
  readonly faces: readonly (readonly number[])[];
  readonly normals: readonly Vec3[];
  readonly edges: readonly Edge[];
  readonly mid: Vec3;
  readonly y0: number;
  readonly at: number;
  readonly kind: Kind;
}
export interface Strut {
  readonly a: Vec3;
  readonly b: Vec3;
  readonly kind: 'brass' | 'amber';
  readonly at: number;
}
export interface Station {
  readonly solids: readonly Solid[];
  readonly struts: readonly Strut[];
  readonly beacons: readonly { readonly pos: Vec3; readonly rgb: Vec3 }[];
}

const W = 304,
  H = 174,
  DPR = 2,
  TAU = Math.PI * 2,
  C: Pt = { x: 152, y: 87 };
export const LENS = { f: 140, dist: 150, height: 75, cx: 160, cy: 78, near: 8 } as const;
export const YAW = 0.42,
  BUILD = 0.14;
const KEY: Vec3 = [-0.66, 0.7, -0.25],
  RIM: Vec3 = [0.3, 0.6, 0.74]; // warm key front-left, white rim from behind
const BRASS: Vec3 = [214, 164, 84],
  AMBER: Vec3 = [255, 168, 48],
  PHOSPHOR: Vec3 = [176, 220, 255];
const ALLOY: Vec3 = [206, 212, 220],
  GRAPHITE: Vec3 = [52, 58, 68],
  WHITE: Vec3 = [255, 255, 255],
  BLACK: Vec3 = [0, 0, 0];
const TONE: Record<Kind, Vec3> = { hull: [168, 178, 192], deck: [204, 206, 208], panel: [52, 84, 142] };
const BEAMS: readonly (readonly [number, number, number, number, number])[] = [
  // u0, y0, u1, y1, width; mirrored about C
  [104, 42, 140, 87, 2],
  [140, 87, 104, 132, 2],
  [104, 87, 140, 48, 1.6],
  [104, 87, 140, 126, 1.6],
  [80, 60, 104, 87, 1.6],
  [80, 114, 104, 87, 1.6],
  [104, 42, 104, 132, 2.6],
  [84, 87, 140, 87, 3.4],
  [66, 36, 140, 48, 4],
  [66, 138, 140, 126, 4],
  [140, 48, 140, 126, 4.5],
];
const NODES: readonly Plan[] = [
  [104, 42],
  [104, 132],
  [140, 48],
  [140, 126],
  [140, 87],
  [104, 87],
];

const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
const smooth = (a: number, b: number, v: number): number => {
  const k = clamp((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mix = (a: Vec3, b: Vec3, k: number): Vec3 => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];
const mixPt = (a: Pt, b: Pt, k: number): Pt => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
const shift = (p: Pt, x: number, y: number): Pt => ({ x: p.x + x, y: p.y + y });
const ink = (c: Vec3, alpha: number, k = 1): string =>
  `rgba(${c.map((v) => Math.round(clamp(v * k, 0, 255))).join(',')},${clamp(alpha).toFixed(3)})`;
function get<T>(xs: readonly T[], i: number): T {
  const v = xs[i];
  if (v === undefined) throw new RangeError(`index ${i} outside ${xs.length}`);
  return v;
}
const ngon = (x: number, y: number, r: number, n: number, turn = 0): Pt[] =>
  Array.from({ length: n }, (_, i) => ({
    x: x + r * Math.cos(turn + (i * TAU) / n),
    y: y + r * Math.sin(turn + (i * TAU) / n),
  }));
const chamfer = (x: number, y: number, w: number, h: number, c: number): Pt[] => {
  const a = w / 2,
    b = h / 2;
  return (
    [
      [c - a, -b],
      [a - c, -b],
      [a, c - b],
      [a, b - c],
      [a - c, b],
      [c - a, b],
      [-a, b - c],
      [-a, c - b],
    ] as const
  ).map(([u, v]) => ({ x: x + u, y: y + v }));
};

/** Yaw-only shifted lens: verticals stay parallel, so exactly two vanishing points exist. */
export function project([x, y, z]: Vec3, v: View): Projected {
  const c = Math.cos(v.yaw),
    s = Math.sin(v.yaw);
  const depth = Math.max(LENS.near, LENS.dist + x * s + z * c),
    k = LENS.f / depth;
  const lift = (LENS.height * LENS.f) / LENS.dist;
  return {
    x: LENS.cx + v.dx + (x * c - z * s) * k,
    y: LENS.cy + v.dy + (LENS.height - y) * k - lift,
    depth,
  };
}
/** Screen limits of the world +X and +Z directions (0 < yaw < PI / 2). */
export function vanishing(v: View): readonly [Pt, Pt] {
  const y = LENS.cy + v.dy - (LENS.height * LENS.f) / LENS.dist,
    k = Math.tan(v.yaw);
  return [
    { x: LENS.cx + v.dx + LENS.f / k, y },
    { x: LENS.cx + v.dx - LENS.f * k, y },
  ];
}
/** Outward faces wind to negative shoelace area on a y-down screen. */
const facing = (p: readonly Pt[]): boolean =>
  p.reduce((sum, a, i) => {
    const b = get(p, (i + 1) % p.length);
    return sum + a.x * b.y - b.x * a.y;
  }, 0) < 0;
function normal(a: Vec3, b: Vec3, c: Vec3): Vec3 {
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    [vx, vy, vz] = [c[0] - b[0], c[1] - b[1], c[2] - b[2]];
  const n: Vec3 = [vy * uz - vz * uy, vz * ux - vx * uz, vx * uy - vy * ux],
    l = Math.hypot(...n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
}
/** Convex prism; base winds from +X toward +Z, top may taper about the centroid. */
export function prism(
  base: readonly Plan[],
  y0: number,
  y1: number,
  taper: number,
  at: number,
  kind: Kind,
): Solid {
  const n = base.length,
    ids = base.map((_, i) => i);
  const mx = base.reduce((s, q) => s + q[0], 0) / n,
    mz = base.reduce((s, q) => s + q[1], 0) / n;
  const verts: Vec3[] = [
    ...base.map(([x, z]): Vec3 => [x, y0, z]),
    ...base.map(([x, z]): Vec3 => [mx + (x - mx) * taper, y1, mz + (z - mz) * taper]),
  ];
  const faces = [
    ...ids.map((i) => [i, (i + 1) % n, ((i + 1) % n) + n, i + n]),
    [...ids].reverse(),
    ids.map((i) => i + n),
  ];
  const normals = faces.map((f) =>
    normal(get(verts, get(f, 0)), get(verts, get(f, 1)), get(verts, get(f, 2))),
  );
  const edges = ids.flatMap((i): Edge[] => {
    const j = (i + 1) % n;
    return [
      { a: i, b: j, f: i, g: n },
      { a: i + n, b: j + n, f: i, g: n + 1 },
      { a: i, b: i + n, f: i, g: (i + n - 1) % n },
    ];
  });
  return { verts, faces, normals, edges, mid: [mx, (y0 + y1) / 2, mz], y0, at, kind };
}
export function buildStation(): Station {
  const ring = (n: number, r: number, x = 0, z = 0): Plan[] =>
    ngon(x, z, r, n).map((q): Plan => [q.x, q.y]);
  const solids: Solid[] = [
    prism(ring(6, 7), -12, -6, 1.5, 0.05, 'hull'),
    prism(ring(6, 12), -6, 6, 1, 0.02, 'hull'),
    prism(ring(6, 9.5), 6, 12, 0.85, 0.5, 'deck'),
    prism(ring(6, 6), 12, 21, 0.7, 0.66, 'deck'),
    prism(ring(6, 1.6), 21, 33, 0.4, 0.82, 'hull'),
  ];
  const struts: Strut[] = [],
    beacons: { pos: Vec3; rgb: Vec3 }[] = [{ pos: [0, 34, 0], rgb: WHITE }];
  for (let k = 0; k < 3; k++) {
    const c = Math.cos((k * TAU) / 3 - TAU / 4),
      s = Math.sin((k * TAU) / 3 - TAU / 4),
      lag = k * 0.02;
    const loc = (r: number, w: number): Plan => [c * r - s * w, s * r + c * w];
    const p3 = (r: number, w: number, y: number): Vec3 => {
      const [x, z] = loc(r, w);
      return [x, y, z];
    };
    const slab = (r0: number, r1: number, w0: number, w1: number): Plan[] => [
      loc(r0, w0),
      loc(r1, w0),
      loc(r1, w1),
      loc(r0, w1),
    ];
    const corners: readonly Plan[] = [
      [-5, -4],
      [5, -4],
      [5, 4],
      [-5, 4],
    ]; // truss section: lateral, height
    for (let i = 0; i <= 5; i++) {
      const r = 11 + 8 * i,
        at = 0.04 + 0.07 * i + lag;
      corners.forEach(([w, y], q) => {
        const [w2, y2] = get(corners, (q + 1) % 4);
        struts.push({ a: p3(r, w, y), b: p3(r, w2, y2), kind: 'brass', at });
        if (i < 5) struts.push({ a: p3(r, w, y), b: p3(r + 8, w, y), kind: 'brass', at });
      });
      if (i === 5) continue;
      for (const w of [-5, 5])
        for (const y of [-4, 4])
          struts.push({ a: p3(r, w, y), b: p3(r + 8, w, -y), kind: 'amber', at: at + 0.04 });
      solids.push(
        prism(slab(r + 0.6, r + 7.4, -3.6, 3.6), -3, 3, 1, 0.12 + 0.08 * i + lag, 'hull'),
        prism(
          slab(r + 1.2, r + 6.8, 0.4 * i - 4.6, 4.6 - 0.4 * i),
          4.4,
          12.6 - 1.3 * i,
          0.8,
          0.34 + 0.08 * i + lag,
          'deck',
        ),
      );
    }
    const [tx, tz] = loc(57.5, 0);
    solids.push(
      prism(ring(8, 6.5, tx, tz), -5, 5, 1, 0.72 + lag, 'hull'),
      prism(ring(8, 4.6, tx, tz), 5, 9, 0.6, 0.8 + lag, 'deck'),
      prism(slab(35, 46, 6, 15), -0.4, 0.4, 1, 0.62 + lag, 'panel'),
      prism(slab(35, 46, -15, -6), -0.4, 0.4, 1, 0.62 + lag, 'panel'),
    );
    beacons.push(
      { pos: [tx, 10.5, tz], rgb: WHITE },
      { pos: p3(46, 15, 1), rgb: [90, 255, 190] },
      { pos: p3(46, -15, 1), rgb: [255, 84, 70] },
    );
  }
  return { solids, struts, beacons };
}

export function stationPlan(ctx: CanvasRenderingContext2D): {
  tick(t: number, progress: number, still: boolean): void;
} {
  const { canvas } = ctx,
    station = buildStation();
  canvas.width = W * DPR;
  canvas.height = H * DPR;
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  let seed = 918273;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const stars = Array.from({ length: 110 }, () => {
    const a = rnd() * TAU,
      r = 78 * Math.sqrt(rnd());
    return {
      x: C.x + r * Math.cos(a),
      y: C.y + r * Math.sin(a),
      layer: 1 + Math.floor(rnd() * 3),
      phase: rnd() * TAU,
    };
  });
  const trace = (pts: readonly Pt[]): void => {
    ctx.beginPath();
    pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
    ctx.closePath();
  };
  const poly = (pts: readonly Pt[], fill: string | CanvasGradient): void => {
    trace(pts);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  const lines = (segs: readonly Seg[], style: string, width: number): void => {
    ctx.beginPath();
    for (const [a, b] of segs) {
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  const beam = (a: Pt, b: Pt, w: number, fill: string): void => {
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1,
      x = (((a.y - b.y) / l) * w) / 2,
      y = (((b.x - a.x) / l) * w) / 2;
    poly([shift(a, x, y), shift(b, x, y), shift(b, -x, -y), shift(a, -x, -y)], fill);
  };
  const bevel = (outer: readonly Pt[], c: Pt, inset: number, rgb: Vec3, light = 1, cap = false): void => {
    const inner = outer.map((q) => mixPt(c, q, inset));
    outer.forEach((q, i) => {
      const j = (i + 1) % outer.length,
        r = get(outer, j),
        x = (q.x + r.x) / 2 - c.x,
        y = (q.y + r.y) / 2 - c.y;
      poly(
        [q, r, get(inner, j), get(inner, i)],
        ink(rgb, 1, 0.62 - (light * 0.55 * (x * 0.6 + y * 0.8)) / (Math.hypot(x, y) || 1)),
      );
    });
    if (cap) poly(inner, ink(rgb, 1, 0.72));
  };
  const housing = (p: number): void => {
    const smoke = ctx.createLinearGradient(20, 20, 284, 154);
    smoke.addColorStop(0, 'rgba(66,76,90,.58)');
    smoke.addColorStop(0.45, 'rgba(20,26,35,.66)');
    smoke.addColorStop(1, 'rgba(5,8,13,.8)');
    poly(chamfer(C.x, C.y, 292, 130, 12), smoke);
    lines(
      [
        [
          { x: 18, y: 22.4 },
          { x: 286, y: 22.4 },
        ],
      ],
      ink(WHITE, 0.3),
      0.5,
    );
    for (const s of [-1, 1]) {
      for (const [u0, y0, u1, y1, w] of BEAMS) {
        const a: Pt = { x: C.x + s * u0, y: y0 },
          b: Pt = { x: C.x + s * u1, y: y1 },
          fall = 1.12 - ((a.x + b.x) / W) * 0.28;
        const o = -w * 0.15;
        beam(shift(a, 1.2, 1.8), shift(b, 1.2, 1.8), w, ink(BLACK, 0.4));
        beam(a, b, w, ink(BRASS, 1, 0.4 * fall));
        beam(shift(a, o, o), shift(b, o, o), w * 0.5, ink(BRASS, 1, 0.92 * fall));
        beam(shift(a, 2 * o, 2 * o), shift(b, 2 * o, 2 * o), 0.35, ink([255, 236, 190], 0.75 * fall));
      }
      for (const [u, y] of NODES) {
        const q = { x: C.x + s * u, y };
        bevel(ngon(q.x, y, 2.7, 6), q, 0.55, BRASS, 1, true);
      }
      for (const y of [28.5, 145.5]) {
        const q = { x: C.x + s * 122, y };
        poly(chamfer(q.x + 1.4, y + 2, 28, 11, 3), ink(BLACK, 0.5));
        bevel(chamfer(q.x, y, 28, 11, 3), q, 0.76, ALLOY, 1, true);
        bevel(ngon(q.x, y, 2.2, 6), q, 0.6, GRAPHITE, -1, true);
      }
      for (let i = 0; i < 5; i++) {
        const q = { x: C.x + s * (110 + i * 6), y: C.y },
          lit = clamp(p * 10 - (s < 0 ? 4 - i : 5 + i));
        if (lit > 0) poly(ngon(q.x, q.y, 3.6, 8), ink(AMBER, 0.22 * lit));
        bevel(ngon(q.x, q.y, 1.9, 6), q, 0.7, GRAPHITE, -1);
        poly(ngon(q.x, q.y, 1.3, 6), ink(AMBER, 1, 0.2 + 0.8 * lit));
      }
    }
  };
  const iris = (p: number): void => {
    bevel(ngon(C.x, C.y, 85.5, 60), C, 0.94, BRASS);
    bevel(ngon(C.x, C.y, 80.4, 60), C, 0.98, BRASS, -1);
    bevel(ngon(C.x, C.y, 78.8, 60), C, 70 / 78.8, GRAPHITE, -0.7);
    const rays = (r0: number, r1: number, keep: (i: number) => boolean): Seg[] =>
      Array.from({ length: 180 }, (_, i) => i)
        .filter(keep)
        .map((i): Seg => {
          const c = Math.cos((i * TAU) / 180),
            s = Math.sin((i * TAU) / 180);
          return [
            { x: C.x + r0 * c, y: C.y + r0 * s },
            { x: C.x + r1 * c, y: C.y + r1 * s },
          ];
        });
    lines(
      rays(75.4, 78, (i) => i % 5 !== 0),
      ink(ALLOY, 0.5),
      0.25,
    );
    lines(
      rays(73.6, 78, (i) => i % 5 === 0 && i % 15 !== 0),
      ink(ALLOY, 0.8),
      0.4,
    );
    lines(
      rays(71.6, 78, (i) => i % 15 === 0),
      ink(WHITE, 0.95),
      0.6,
    );
    for (const r of [70.4, 72.4, 74.4]) {
      trace(ngon(C.x, C.y, r, 96));
      ctx.strokeStyle = ink(PHOSPHOR, 0.3);
      ctx.lineWidth = 0.25;
      ctx.stroke();
    }
    const a = p * TAU - TAU / 4;
    poly(ngon(C.x + 73 * Math.cos(a), C.y + 73 * Math.sin(a), 2.4, 3, a + Math.PI), ink(AMBER, 1));
  };
  const solid = (s: Solid, b: number, view: View, done: number): void => {
    const pts = s.verts.map(([x, y, z]) => project([x, s.y0 + (y - s.y0) * b, z], view)),
      tone = TONE[s.kind];
    const front = s.faces.map((f) => facing(f.map((i) => get(pts, i))));
    s.faces.forEach((f, i) => {
      if (!front[i]) return;
      const n = get(s.normals, i),
        k = Math.max(0, dot(n, KEY)),
        r = Math.max(0, dot(n, RIM)),
        q = f.map((j) => get(pts, j));
      poly(
        q,
        ink(
          [
            tone[0] * (0.13 + 0.98 * k + 0.12 * r),
            tone[1] * (0.16 + 0.86 * k + 0.17 * r),
            tone[2] * (0.23 + 0.7 * k + 0.28 * r),
          ],
          0.35 + 0.65 * b,
        ),
      );
      if (s.kind !== 'deck' || i >= s.faces.length - 2 || done <= 0) return;
      const spot = (u: number, v: number): Pt =>
        mixPt(mixPt(get(q, 0), get(q, 1), u), mixPt(get(q, 3), get(q, 2), u), v);
      for (const u of [0.16, 0.42, 0.68])
        poly(
          [spot(u, 0.4), spot(u + 0.16, 0.4), spot(u + 0.16, 0.68), spot(u, 0.68)],
          ink([255, 214, 140], 0.9 * done),
        );
    });
    for (const e of s.edges) {
      if (front[e.f] === front[e.g]) continue; // silhouette only; its hidden face decides whether the rim catches it
      const glow = dot(get(s.normals, front[e.f] ? e.g : e.f), RIM);
      if (glow > 0)
        lines(
          [[get(pts, e.a), get(pts, e.b)]],
          ink(WHITE, glow * b * (0.35 + 0.65 * done)),
          0.45 + 0.35 * done,
        );
    }
  };
  const strut = (s: Strut, b: number, view: View, done: number): void => {
    const a = project(s.a, view),
      e = project(mix(s.a, s.b, b), view),
      w = (0.85 * LENS.f) / e.depth,
      hot = 1 - 0.85 * done;
    if (s.kind === 'brass') {
      beam(a, e, w, ink(BRASS, 1, 0.5));
      beam(shift(a, -0.12, -0.15), shift(e, -0.12, -0.15), w * 0.4, ink(BRASS, 1, 1.12));
      return;
    }
    beam(a, e, w * 3.2, ink(AMBER, 0.16 * hot));
    beam(a, e, w * 0.7, ink(AMBER, 0.95 * hot));
    if (b < 1) {
      poly(ngon(e.x, e.y, 2.6, 8), ink(AMBER, 0.3));
      poly(ngon(e.x, e.y, 0.9, 4), ink([255, 246, 220], 1));
    }
  };
  const scene = (time: number, p: number, still: boolean): void => {
    const done = smooth(0.9, 1, p),
      reveal = smooth(0.5, 1, p),
      plan = 1 - 0.9 * done;
    const view: View = {
      yaw: YAW + 0.035 * Math.sin(time * 0.37) * done,
      dx: 1.8 * Math.sin(time * 0.29) * done,
      dy: 1.1 * Math.sin(time * 0.43) * done,
    };
    const pr = (q: Vec3): Projected => project(q, view);
    ctx.save();
    trace(ngon(C.x, C.y, 70.2, 96));
    ctx.clip();
    const glass = ctx.createRadialGradient(126, 50, 4, C.x, C.y, 74);
    glass.addColorStop(0, 'rgba(84,98,116,.5)');
    glass.addColorStop(0.5, 'rgba(16,25,38,.74)');
    glass.addColorStop(1, 'rgba(2,4,9,.9)');
    poly(ngon(C.x, C.y, 71, 96), glass);
    poly(ngon(C.x, C.y, 71, 96), ink([1, 3, 10], 0.55 * reveal));
    for (const s of stars) {
      const r = 0.2 + s.layer * 0.16,
        twinkle = still ? 0.8 : 0.75 + 0.25 * Math.sin(time * 1.3 + s.phase);
      poly(
        ngon(s.x - view.dx * s.layer * 0.45, s.y - view.dy * s.layer * 0.45, r, 4),
        ink([226, 236, 255], reveal * twinkle * (0.35 + 0.2 * s.layer)),
      );
    }
    const shaft = ctx.createLinearGradient(96, 28, 176, 122);
    shaft.addColorStop(0, 'rgba(255,214,150,.2)');
    shaft.addColorStop(1, 'rgba(255,190,110,0)');
    poly(
      [
        { x: 88, y: 40 },
        { x: 112, y: 16 },
        { x: 214, y: 112 },
        { x: 146, y: 150 },
      ],
      shaft,
    );
    const grid: Seg[] = [];
    for (let g = -70; g <= 70; g += 14)
      grid.push([pr([g, -14, -70]), pr([g, -14, 70])], [pr([-70, -14, g]), pr([70, -14, g])]);
    lines(grid, ink(PHOSPHOR, 0.17 * plan), 0.35);
    for (const v of vanishing(view))
      lines(
        station.beacons.map((b): Seg => [v, pr(b.pos)]),
        ink(PHOSPHOR, 0.13 * plan),
        0.25,
      );
    const queue: { key: number; draw: () => void }[] = []; // painter order: far first, then low first
    for (const s of station.solids) {
      const b = smooth(s.at, s.at + BUILD, p);
      if (b > 0)
        queue.push({ key: pr(s.mid).depth - s.mid[1] * 0.05, draw: () => solid(s, b, view, done) });
    }
    for (const s of station.struts) {
      const b = smooth(s.at, s.at + BUILD, p),
        m = mix(s.a, s.b, 0.5);
      if (b > 0) queue.push({ key: pr(m).depth - m[1] * 0.05 - 0.5, draw: () => strut(s, b, view, done) });
    }
    queue.sort((m, n) => n.key - m.key).forEach((q) => q.draw());
    ctx.globalCompositeOperation = 'lighter';
    for (const s of station.solids) {
      const b = smooth(s.at, s.at + BUILD, p),
        a = smooth(s.at - 0.3, s.at, p) * plan * (0.42 + 1.6 * b * (1 - b));
      if (a <= 0) continue;
      const pts = s.verts.map(pr),
        front = s.faces.map((f) => facing(f.map((i) => get(pts, i))));
      const pick = (seen: boolean): Seg[] =>
        s.edges
          .filter((e) => Boolean(front[e.f] || front[e.g]) === seen)
          .map((e): Seg => [get(pts, e.a), get(pts, e.b)]);
      ctx.setLineDash([1.2, 1.4]);
      lines(pick(false), ink(PHOSPHOR, a * 0.4), 0.3);
      ctx.setLineDash([]);
      const near = pick(true);
      lines(near, ink(PHOSPHOR, a * 0.16), 1.6);
      lines(near, ink(PHOSPHOR, a), 0.4);
    }
    station.beacons.forEach((b, i) => {
      const q = pr(b.pos),
        on =
          smooth(0.8, 1, p) *
          (still ? 0.75 : 0.3 + 0.7 * Math.max(0, Math.sin(time * 2.1 - i * 0.7)) ** 6);
      poly(ngon(q.x, q.y, 4.2, 12), ink(b.rgb, 0.12 * on));
      poly(ngon(q.x, q.y, 2, 10), ink(b.rgb, 0.3 * on));
      poly(ngon(q.x, q.y, 0.75, 6), ink(b.rgb, on));
    });
    poly(
      [
        { x: 92, y: 74 },
        { x: 142, y: 14 },
        { x: 156, y: 14 },
        { x: 88, y: 96 },
      ],
      ink(WHITE, 0.045),
    );
    poly(
      [
        { x: 86, y: 104 },
        { x: 162, y: 14 },
        { x: 166, y: 14 },
        { x: 88, y: 108 },
      ],
      ink(WHITE, 0.035),
    );
    ctx.restore();
  };
  return {
    tick(t, progress, still) {
      const p = Number.isFinite(progress) ? clamp(progress) : 0,
        time = still || !Number.isFinite(t) ? 0 : t;
      ctx.save();
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);
      housing(p);
      scene(time, p, still);
      iris(p);
      ctx.restore();
    },
  };
}
