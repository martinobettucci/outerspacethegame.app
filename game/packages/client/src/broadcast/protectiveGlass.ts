/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
// protectiveGlass.ts
export interface ProtectiveGlass {
  tick(tSeconds: number, powered: boolean, still: boolean, crt: boolean): void;
}
type Point = readonly [x: number, y: number];
type Stop = readonly [offset: number, rgb: string, alpha: number];
type Paint = string | CanvasGradient;
interface Line {
  path: Path2D;
  width: number;
  alpha: number;
  paint: Paint;
}
interface Streak {
  offset: number;
  half: number;
  length: number;
  tilt: number;
  phase: number;
}

const W = 384,
  H = 256,
  CX = 192,
  CY = 129,
  RX = 172,
  RY = 109; // aperture centre and radii
const TAU = Math.PI * 2,
  TILT = -0.98,
  NX = -Math.sin(TILT),
  NY = Math.cos(TILT);
const DECAY = 0.2,
  BLACK = 'rgb(3,4,6)',
  AMBER = '255,170,78',
  WARM = '255,232,200';
const FEATHER = [
  [1.9, 0.06],
  [1.2, 0.07],
  [0.55, 0.08],
] as const; // [width scale, alpha]
// Front surface, then the weaker, offset reflection from the rear surface of the thick glass.
const SURFACES = [
  [1, 1, 0, 0],
  [0.72, 0.35, 2.6, 1.8],
] as const; // [parallax, gain, dx, dy]

function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let z = Math.imul(s ^ (s >>> 15), s | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}
function polygon(path: Path2D, points: readonly Point[]): void {
  points.forEach(([x, y], i) => (i === 0 ? path.moveTo(x, y) : path.lineTo(x, y)));
  path.closePath();
}
/** A superellipse gives bowed sides and continuous corners, like a real tube face. */
function face(path: Path2D, grow: number, n: number): Path2D {
  const axis = (v: number): number => Math.sign(v) * Math.abs(v) ** (2 / n);
  polygon(
    path,
    Array.from({ length: 128 }, (_, i): Point => {
      const a = (i / 128) * TAU;
      return [CX + axis(Math.cos(a)) * (RX + grow), CY + axis(Math.sin(a)) * (RY + grow)];
    }),
  );
  return path;
}
/** Convex-mirror compression: straight cockpit lines bow outward around the centre. */
function warp(x: number, y: number, k: number): Point {
  const f = 1 / (1 + k * ((x / RX) ** 2 + (y / RY) ** 2));
  return [CX + x * f, CY + y * f];
}
function ribbon(path: Path2D, s: Streak, scale: number, k: number): void {
  const dx = Math.cos(s.tilt),
    dy = Math.sin(s.tilt),
    left: Point[] = [],
    right: Point[] = [];
  for (let i = 0; i <= 20; i++) {
    const u = i / 10 - 1,
      o = s.offset + 1.8 * Math.sin(2.3 * u + s.phase);
    const ripple = 1 + 0.25 * Math.sin(3.1 * u + s.phase) + 0.12 * Math.sin(7.3 * u + 2 * s.phase);
    const h = s.half * scale * (1 - u * u) ** 0.6 * ripple;
    const x = dx * u * s.length - dy * o,
      y = dy * u * s.length + dx * o;
    left.push(warp(x - dy * h, y + dx * h, k));
    right.push(warp(x + dy * h, y - dx * h, k));
  }
  polygon(path, [...left, ...right.reverse()]);
}
function pane(path: Path2D, corners: readonly Point[], k: number): void {
  polygon(
    path,
    corners.flatMap(([x, y], i) => {
      const [nx, ny] = corners[(i + 1) % corners.length] ?? [x, y];
      return Array.from({ length: 8 }, (_, j) => warp(x + ((nx - x) * j) / 8, y + ((ny - y) * j) / 8, k));
    }),
  );
}

export function protectiveGlass(ctx: CanvasRenderingContext2D, seed: number): ProtectiveGlass {
  const rnd = random(seed),
    span = (lo: number, hi: number): number => lo + (hi - lo) * rnd();
  const paint = (g: CanvasGradient, stops: readonly Stop[]): CanvasGradient => {
    for (const [offset, rgb, alpha] of stops) g.addColorStop(offset, `rgba(${rgb},${alpha})`);
    return g;
  };
  const linear = (a: Point, b: Point, stops: readonly Stop[]): CanvasGradient =>
    paint(ctx.createLinearGradient(a[0], a[1], b[0], b[1]), stops);
  const radial = (stops: readonly Stop[]): CanvasGradient =>
    paint(ctx.createRadialGradient(0, 0, 0, 0, 0, 1.42), stops); // unit space; corner = sqrt(2)

  const amber = linear(
    [CX - NY * 165, CY + NX * 165],
    [CX + NY * 165, CY - NX * 165],
    [
      [0, AMBER, 0],
      [0.2, AMBER, 0.6],
      [0.45, AMBER, 0.2],
      [0.62, AMBER, 0.35],
      [0.82, AMBER, 1],
      [1, AMBER, 0],
    ],
  );
  const sheen = linear(
    [CX - NX * 75, CY - NY * 75],
    [CX + NX * 75, CY + NY * 75],
    [
      [0, WARM, 0],
      [0.3, WARM, 0.25],
      [0.55, WARM, 1],
      [0.72, WARM, 0.3],
      [1, WARM, 0],
    ],
  );
  const canopy = linear(
    [42, 34],
    [132, 104],
    [
      [0, WARM, 1],
      [0.45, WARM, 0.45],
      [1, WARM, 0.05],
    ],
  );
  const corner = linear(
    [20, 20],
    [364, 238],
    [
      [0, WARM, 1],
      [0.24, WARM, 0.2],
      [0.5, WARM, 0.03],
      [0.78, AMBER, 0.15],
      [1, AMBER, 0.85],
    ],
  );
  const lip = linear(
    [0, 0],
    [0, H],
    [
      [0, WARM, 1],
      [0.2, WARM, 0.35],
      [0.5, WARM, 0.08],
      [0.85, WARM, 0.03],
      [1, WARM, 0.3],
    ],
  );
  const shell = linear(
    [0, 0],
    [0, H],
    [
      [0, '46,44,41', 1],
      [0.09, '27,26,25', 1],
      [0.9, '17,17,17', 1],
      [1, '8,8,9', 1],
    ],
  );
  // Erases reflections where viewing is face-on, leaving them at grazing edges (Fresnel).
  const fresnel = radial([
    [0, '0,0,0', 0.95],
    [0.35, '0,0,0', 0.9],
    [0.6, '0,0,0', 0.35],
    [0.78, '0,0,0', 0],
    [1, '0,0,0', 0],
  ]);

  const streaks = Array.from(
    { length: 8 },
    (_, i): Streak => ({
      offset: -168 + i * 48 + span(-17, 17),
      half: i % 3 === 1 ? span(3.2, 5.5) : span(0.7, 2.2),
      length: span(105, 165),
      tilt: TILT + span(-0.06, 0.06),
      phase: span(0, TAU),
    }),
  );
  const dust = new Path2D(),
    phase = span(0, TAU);
  for (let i = 0; i < 80; i++) {
    const size = span(0.35, 1.05);
    dust.rect(CX + span(-RX, RX), CY + span(-RY, RY), size, size);
  }

  const build = (crt: boolean) => {
    const n = crt ? 8 : 20,
      k = crt ? 0.1 : 0.012,
      depth = crt ? 1 : 0.5;
    const line = (grow: number, width: number, alpha: number, ink: Paint): Line => ({
      path: face(new Path2D(), grow, n),
      width,
      alpha,
      paint: ink,
    });
    const ring = new Path2D(),
      panes = new Path2D();
    ring.rect(0, 0, W, H);
    face(ring, 0, n);
    pane(
      panes,
      [
        [-146, -88],
        [-92, -93],
        [-104, -34],
        [-150, -24],
      ],
      k,
    );
    pane(
      panes,
      [
        [-84, -94],
        [-50, -95],
        [-70, -44],
        [-96, -36],
      ],
      k,
    ); // gap = canopy strut
    return {
      ring,
      panes,
      clip: face(new Path2D(), 1.5, n),
      amber: FEATHER.map(([scale, alpha]) => {
        const path = new Path2D();
        for (const s of streaks) ribbon(path, s, scale, k);
        return { path, alpha };
      }),
      vignette: radial([
        [0, '3,4,6', 0.008],
        [0.35, '3,4,6', 0.012],
        [0.55, '3,4,6', 0.1 * depth],
        [0.7, '3,4,6', 0.3 * depth],
        [1, '3,4,6', 0.72 * depth],
      ]),
      contact: [
        line(0, 30, 0.1, BLACK),
        line(0, 20, 0.14, BLACK),
        line(0, 11, 0.2, BLACK),
        line(0, 5, 0.3, BLACK),
      ],
      lens: [
        line(-3, 1.2, 0.34 * depth, corner),
        line(-7, 3, 0.22 * depth, BLACK),
        line(-12, 1, 0.13 * depth, corner),
      ],
      bezel: [
        line(2.5, 5, 0.9, BLACK),
        line(6, 2, 0.5, lip),
        line(8.5, 3, 0.25, lip),
        line(12, 4, 0.12, lip),
      ],
      spill: line(4.5, 1, 0.1, `rgb(${AMBER})`),
    };
  };
  const tube = build(true),
    flat = build(false);

  const fill = (path: Path2D, ink: Paint, alpha: number, rule: CanvasFillRule = 'nonzero'): void => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = ink;
    ctx.fill(path, rule);
  };
  const stroke = (l: Line, gain = 1): void => {
    ctx.globalAlpha = l.alpha * gain;
    ctx.strokeStyle = l.paint;
    ctx.lineWidth = l.width;
    ctx.stroke(l.path);
  };
  const shifted = (x: number, y: number, draw: () => void): void => {
    ctx.save();
    ctx.translate(x, y);
    draw();
    ctx.restore();
  };
  const lensFill = (ink: Paint, alpha: number): void =>
    shifted(CX, CY, () => {
      ctx.scale(RX, RY);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = ink;
      ctx.fillRect(-1.2, -1.2, 2.4, 2.4);
    });
  let last: number | undefined,
    clock = 0,
    off = 0,
    wasPowered = false;

  return {
    tick(tSeconds, powered, still, crt) {
      const now = Number.isFinite(tSeconds) ? tSeconds : (last ?? 0),
        dt = Math.max(0, now - (last ?? now));
      if (powered) off = 0;
      else if (still || last === undefined) off = 1;
      else if (!wasPowered) off = Math.min(1, off + dt / DECAY);
      if (powered && !still) clock += Math.min(dt, 0.1); // resumes without jumping
      last = now;
      wasPowered = powered;
      const dark = 1 - (1 - off) ** 3,
        o = crt ? tube : flat;
      const drift = 7 * Math.sin(clock * 0.23 + phase) + 3 * Math.sin(clock * 0.091 + 2.1 * phase);
      const sweep = 120 * Math.sin(clock * 0.15 + phase);

      ctx.save();
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineJoin = 'round';
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      ctx.clip(o.clip);
      shifted(NX * sweep, NY * sweep, () => {
        ctx.globalAlpha = 0.06;
        ctx.fillStyle = sheen;
        ctx.fillRect(-W, -H, 3 * W, 3 * H);
      });
      for (const [parallax, gain, x, y] of SURFACES)
        shifted(NX * drift * parallax + x, NY * drift * parallax + y, () => {
          for (const a of o.amber) fill(a.path, amber, a.alpha * gain);
        });
      shifted(drift * 0.4, drift * 0.15, () => fill(o.panes, canopy, 0.09));
      fill(dust, 'rgb(255,238,214)', 0.12);
      ctx.globalCompositeOperation = 'destination-out';
      lensFill(fresnel, 1 - 0.55 * dark); // an unlit tube shows more ambient reflection
      ctx.globalCompositeOperation = 'destination-over';
      lensFill(o.vignette, 1);
      if (dark > 0) lensFill(BLACK, dark);
      ctx.globalCompositeOperation = 'source-over';
      shifted(0, 4, () => {
        for (const l of o.contact) stroke(l);
      }); // upper lip casts deepest
      for (const l of o.lens) stroke(l);
      ctx.restore();
      fill(o.ring, shell, 1, 'evenodd');
      for (const l of o.bezel) stroke(l);
      if (dark < 1) stroke(o.spill, 1 - dark);
      ctx.restore();
    },
  };
}
