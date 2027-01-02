/** @spec docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
/**
 * briefing.ts: analog flight-academy film leader on a scuffed green/yellow CRT.
 *
 * Pure Canvas2D. Every frame is a function of its arguments: no timers, no
 * mutable module state, no assets, no fonts (numerals are stroked vectors).
 *
 * Design space is 280 x 127, uniformly fitted and centred in w x h.
 *   progress  0..1 through the chapter (clamped; non-finite reads as 0)
 *   t         seconds, drives ambient motion only (non-finite reads as 0)
 *   still     reduced motion: t is frozen at 0 and the pose snaps to the
 *             stable end of the current phase
 *
 * STABLE PHASES
 * Each chapter has four equal phases. Phase k covers progress [k/4, (k+1)/4).
 * The first 70% of a phase moves; the last 30% is a stable hold, during which
 * only the leader sweep and t-driven ambience change.
 *
 *   hold      .175-.25           .425-.50           .675-.75           .925-1
 *   leader    4                  3                  2                  1
 *   scope     slewed to 28 deg   six fields swept   target at 49 deg   exposure stacked
 *   probe     attitude locked    baseline logged    transit logged     model fitted
 *   mine      kerf cut, on line  hook latched       block hoisted      block on skid
 *   crew      skewed load on     four crates moved  seven moved, level bell curve fitted
 *   signal    dish aligned       2,3,5 sent         2,3,5,7 received   7 returned, link held
 */

type Pt = readonly [x: number, y: number];
type Quad = readonly [number, number, number, number];

interface Ink {
  readonly rgb: string;
  readonly a: number;
  readonly lw: number;
  readonly dash: readonly number[];
}

interface Stage {
  /** Phase index, 0..3. */
  readonly k: number;
  /** Position inside the whole phase, hold included. Drives the leader sweep. */
  readonly clock: number;
  /** Linear completion of each phase's moving part. */
  readonly raw: Quad;
  /** Smootherstep completion of each phase's moving part. */
  readonly eased: Quad;
}

const W = 280;
const H = 127;
const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
const MOVE = 0.7;

const GREEN = '123,247,218';
const YELLOW = '255,192,87';
const GLASS = '#04121a';

const mix = (rgb: string, a: number, lw: number, dash: readonly number[] = []): Ink => ({
  rgb,
  a,
  lw,
  dash,
});

const FAINT = mix(GREEN, 0.2, 0.45);
const DIM = mix(GREEN, 0.4, 0.5);
const LINE = mix(GREEN, 0.72, 0.7);
const BOLD = mix(GREEN, 0.85, 1);
const NUM = mix(GREEN, 0.62, 0.5);
const DASH = mix(GREEN, 0.34, 0.45, [2, 2]);
const WARM = mix(YELLOW, 0.45, 0.5);
const HOT = mix(YELLOW, 0.85, 0.8);
const RAY = mix(YELLOW, 0.6, 0.5, [3, 2]);

/* ------------------------------------------------------------------ math */

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const finite = (v: number): number => (Number.isFinite(v) ? v : 0);
const lerp = (a: number, b: number, f: number): number => a + (b - a) * f;
const smoother = (u: number): number => u * u * u * (u * (u * 6 - 15) + 10);
const fade = (ink: Ink, k: number): Ink => ({ ...ink, a: ink.a * clamp01(k) });

/** Second derivative of smootherstep, normalised to a peak of 1. Zero at both ends. */
const kick = (u: number): number => (60 * u * (1 - u) * (1 - 2 * u)) / (10 / Math.sqrt(3));

/** Deterministic hash in [0, 1). */
function hash(n: number): number {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function stageOf(progress: number, still: boolean): Stage {
  const p = clamp01(finite(progress)) * 4;
  const k = Math.min(3, Math.floor(p));
  const at = (i: number): number => (still ? (i <= k ? 1 : 0) : clamp01((p - i) / MOVE));
  const raw: Quad = [at(0), at(1), at(2), at(3)];
  return {
    k,
    clock: still ? 1 : Math.min(1, p - k),
    raw,
    eased: [smoother(raw[0]), smoother(raw[1]), smoother(raw[2]), smoother(raw[3])],
  };
}

/** The first fraction f of a polyline, measured by arc length. */
function traced(pts: readonly Pt[], f: number): readonly Pt[] {
  if (f >= 1) return pts;
  let total = 0;
  let prev: Pt | undefined;
  for (const q of pts) {
    if (prev) total += Math.hypot(q[0] - prev[0], q[1] - prev[1]);
    prev = q;
  }
  let left = total * clamp01(f);
  const out: Pt[] = [];
  prev = undefined;
  for (const q of pts) {
    if (prev) {
      const d = Math.hypot(q[0] - prev[0], q[1] - prev[1]);
      if (d >= left) {
        const m = d === 0 ? 0 : left / d;
        out.push([lerp(prev[0], q[0], m), lerp(prev[1], q[1], m)]);
        return out;
      }
      left -= d;
    }
    out.push(q);
    prev = q;
  }
  return out;
}

/** Middle joint of a limb with two equal bones of length len. */
function joint(ax: number, ay: number, bx: number, by: number, len: number, bend: number): Pt {
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.max(0.001, Math.hypot(dx, dy));
  const h = Math.sqrt(Math.max(0, len * len - (d * d) / 4));
  return [(ax + bx) / 2 - (dy / d) * h * bend, (ay + by) / 2 + (dx / d) * h * bend];
}

/* ------------------------------------------------------------------- pen */

/** Strokes the current path twice: a wide phosphor halo, then the core. */
function lay(ctx: CanvasRenderingContext2D, ink: Ink, shift = 0): void {
  if (ink.a <= 0.004) return;
  ctx.setLineDash([...ink.dash]);
  ctx.lineDashOffset = shift;
  ctx.strokeStyle = `rgba(${ink.rgb},${(ink.a * 0.21).toFixed(3)})`;
  ctx.lineWidth = ink.lw * 3.7;
  ctx.stroke();
  ctx.strokeStyle = `rgba(${ink.rgb},${ink.a.toFixed(3)})`;
  ctx.lineWidth = ink.lw * 1.32;
  ctx.stroke();
}

function trail(ctx: CanvasRenderingContext2D, pts: readonly Pt[], closed: boolean): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  if (closed) ctx.closePath();
}

function poly(ctx: CanvasRenderingContext2D, ink: Ink, pts: readonly Pt[], shift = 0): void {
  trail(ctx, pts, false);
  lay(ctx, ink, shift);
}

function seg(
  ctx: CanvasRenderingContext2D,
  ink: Ink,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  shift = 0,
): void {
  poly(
    ctx,
    ink,
    [
      [x1, y1],
      [x2, y2],
    ],
    shift,
  );
}

/** Closed outline filled with glass black, which gives hidden-line removal. */
function plate(ctx: CanvasRenderingContext2D, ink: Ink, pts: readonly Pt[]): void {
  trail(ctx, pts, true);
  ctx.fillStyle = GLASS;
  ctx.fill();
  lay(ctx, ink);
}

function box(
  ctx: CanvasRenderingContext2D,
  ink: Ink,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): void {
  plate(ctx, ink, [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ]);
}

function ring(
  ctx: CanvasRenderingContext2D,
  ink: Ink,
  x: number,
  y: number,
  r: number,
  a0 = 0,
  a1 = TAU,
): void {
  ctx.beginPath();
  ctx.arc(x, y, r, a0, a1);
  lay(ctx, ink);
}

function disc(ctx: CanvasRenderingContext2D, ink: Ink, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = GLASS;
  ctx.fill();
  lay(ctx, ink);
}

function spot(ctx: CanvasRenderingContext2D, ink: Ink, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = `rgba(${ink.rgb},${ink.a.toFixed(3)})`;
  ctx.fill();
}

/** Plotter numerals 0..9 on a 4 x 6 cell, as flat x,y polylines. */
const GLYPHS: readonly (readonly (readonly number[])[])[] = [
  [[0, 1, 1, 0, 3, 0, 4, 1, 4, 5, 3, 6, 1, 6, 0, 5, 0, 1]],
  [
    [1, 1, 2, 0, 2, 6],
    [1, 6, 3, 6],
  ],
  [[0, 1, 1, 0, 3, 0, 4, 1, 4, 2, 0, 6, 4, 6]],
  [[0, 0, 4, 0, 2, 2.4, 3, 2.4, 4, 3.4, 4, 5, 3, 6, 1, 6, 0, 5]],
  [[3, 6, 3, 0, 0, 4, 4, 4]],
  [[4, 0, 0, 0, 0, 2.6, 3, 2.6, 4, 3.6, 4, 5, 3, 6, 0, 6]],
  [[3.5, 0, 1.5, 0, 0, 2, 0, 5, 1, 6, 3, 6, 4, 5, 4, 3.6, 3, 2.7, 0, 2.7]],
  [[0, 0, 4, 0, 1.5, 6]],
  [
    [1, 0, 3, 0, 4, 1, 4, 2, 3, 2.8, 1, 2.8, 0, 2, 0, 1, 1, 0],
    [1, 2.8, 0, 3.8, 0, 5, 1, 6, 3, 6, 4, 5, 4, 3.8, 3, 2.8],
  ],
  [[4, 3.3, 1, 3.3, 0, 2.4, 0, 1, 1, 0, 3, 0, 4, 1, 4, 4, 2.5, 6, 0.5, 6]],
];

/** Non-negative integer centred on (cx, cy) with cap height h. */
function numeral(
  ctx: CanvasRenderingContext2D,
  ink: Ink,
  cx: number,
  cy: number,
  value: number,
  h = 4.5,
): void {
  const digits = String(Math.max(0, Math.round(value)));
  const s = h / 6;
  let x = cx - (digits.length * 5.6 - 1.6) * s * 0.5;
  ctx.beginPath();
  for (const d of digits) {
    for (const stroke of GLYPHS[Number(d)] ?? []) {
      for (let i = 0; i + 1 < stroke.length; i += 2) {
        const gx = x + (stroke[i] ?? 0) * s;
        const gy = cy - h / 2 + (stroke[i + 1] ?? 0) * s;
        if (i === 0) ctx.moveTo(gx, gy);
        else ctx.lineTo(gx, gy);
      }
    }
    x += 5.6 * s;
  }
  lay(ctx, ink);
}

/** Horizontal reticle scale with numbered major ticks. */
function ruler(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  majors: number,
  minors: number,
  first: number,
  step: number,
): void {
  const n = majors * minors;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  for (let i = 0; i <= n; i++) {
    const x = lerp(x0, x1, i / n);
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + (i % minors === 0 ? 2.6 : 1.3));
  }
  lay(ctx, DIM);
  for (let m = 0; m <= majors; m++) numeral(ctx, NUM, lerp(x0, x1, m / majors), y + 6, first + m * step);
}

function arcTicks(
  ctx: CanvasRenderingContext2D,
  ink: Ink,
  cx: number,
  cy: number,
  r0: number,
  r1: number,
  a0: number,
  a1: number,
  n: number,
): void {
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = lerp(a0, a1, i / n);
    ctx.moveTo(cx + r0 * Math.cos(a), cy + r0 * Math.sin(a));
    ctx.lineTo(cx + r1 * Math.cos(a), cy + r1 * Math.sin(a));
  }
  lay(ctx, ink);
}

function hatch(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number): void {
  seg(ctx, LINE, x0, y, x1, y);
  ctx.beginPath();
  for (let x = x0 + 3; x <= x1; x += 5) {
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y + 3);
  }
  lay(ctx, FAINT);
}

/* ----------------------------------------------------- 1. scope: search */

function drawScope(ctx: CanvasRenderingContext2D, st: Stage, t: number): void {
  const [s0, s1, s2, s3] = st.eased;
  const px = 70;
  const py = 88;
  // Step-and-settle raster: six 6-degree fields from 28 to 64 degrees.
  const fields = s1 * 6;
  const swept = Math.floor(fields) + smoother(fields % 1);
  const alt = 15 + 13 * s0 + 6 * swept - 15 * s2;
  const a = alt * RAD;
  const sky = (r: number, deg: number): Pt => [px + r * Math.cos(deg * RAD), py - r * Math.sin(deg * RAD)];

  for (let i = 0; i < 44; i++) {
    const x = 14 + 190 * hash(i);
    const y = 12 + 60 * hash(i + 90);
    if (Math.hypot(x - px, y - py) < 77) continue;
    const glow = 0.45 + 0.3 * hash(i + 200) + 0.15 * Math.sin(t * 0.9 + i * 2.1);
    spot(ctx, fade(LINE, glow), x, y, 0.45 + 0.35 * hash(i + 300));
  }

  // Altitude reticle and searched fields.
  ring(ctx, DIM, px, py, 62, -Math.PI / 2, 0);
  arcTicks(ctx, DIM, px, py, 62, 64, -Math.PI / 2, 0, 18);
  arcTicks(ctx, LINE, px, py, 62, 66, -Math.PI / 2, 0, 3);
  for (const deg of [0, 30, 60, 90]) {
    const [nx, ny] = sky(71, deg);
    numeral(ctx, NUM, nx, ny, deg);
  }
  for (let i = 0; i < 6; i++) {
    const lit = clamp01(swept - i);
    const lo = 28 + 6 * i;
    ring(ctx, fade(LINE, lit * 0.8), px, py, 58.5, -(lo + 5.4) * RAD, -(lo + 0.6) * RAD);
    if (i === 3) ring(ctx, fade(HOT, s2), px, py, 56.5, -(lo + 5.4) * RAD, -(lo + 0.6) * RAD);
  }

  // Field of view and target.
  for (const side of [-1, 1]) {
    const [x1, y1] = sky(49, alt + side * 3);
    const [x2, y2] = sky(92, alt + side * 3);
    seg(ctx, DASH, x1, y1, x2, y2);
  }
  const [sx, sy] = sky(90, 49);
  spot(ctx, HOT, sx, sy, 1);
  ring(ctx, fade(WARM, s2), sx, sy, 3.4);

  // Dome shell; the slit follows the tube.
  for (const r of [44, 47]) {
    ring(ctx, r === 47 ? LINE : DIM, px, py, r, Math.PI, TAU - (alt + 14) * RAD);
    ring(ctx, r === 47 ? LINE : DIM, px, py, r, TAU - Math.max(0, alt - 14) * RAD, TAU);
  }
  seg(ctx, LINE, 23, 88, 23, 108);
  seg(ctx, LINE, 117, 88, 117, 108);
  seg(ctx, DIM, 23, 88, 52, 88);
  seg(ctx, DIM, 88, 88, 117, 88);
  hatch(ctx, 12, 128, 108);

  // Cassegrain reflector, optical axis along +x.
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-a);
  box(ctx, LINE, -21, -3, -16, 3);
  box(ctx, LINE, -14, -8, -9, 8);
  poly(ctx, HOT, [
    [-8.4, -7],
    [-9.8, -3.5],
    [-10.2, 0],
    [-9.8, 3.5],
    [-8.4, 7],
  ]);
  poly(ctx, DIM, [
    [-9, -8],
    [-4, 0],
    [-9, 8],
  ]);
  poly(ctx, LINE, [
    [6, -8],
    [28, -8],
  ]);
  poly(ctx, LINE, [
    [6, 8],
    [28, 8],
  ]);
  poly(ctx, DIM, [
    [6, -8],
    [28, 0],
    [6, 8],
  ]);
  poly(ctx, DIM, [
    [6, 0],
    [28, -8],
  ]);
  poly(ctx, DIM, [
    [6, 0],
    [28, 8],
  ]);
  box(ctx, BOLD, -4, -8, 6, 8);
  box(ctx, LINE, 28, -8, 30.5, 8);
  seg(ctx, BOLD, 25.5, -2.5, 25.5, 2.5);
  for (const side of [-1, 1]) {
    const path: readonly Pt[] = [
      [56, 6 * side],
      [-9, 6 * side],
      [25, 2 * side],
      [-17, 0],
    ];
    poly(ctx, fade(RAY, s3 * 1.4), traced(path, s3), -t * 6);
  }
  ctx.restore();
  plate(ctx, LINE, [
    [63, 108],
    [67, 86],
    [73, 86],
    [77, 108],
  ]);
  disc(ctx, BOLD, px, py, 2.4);

  // Stacked point-spread profile: noise falls as 1/sqrt(n) over 25 exposures.
  const noise = 6 / Math.sqrt(1 + 24 * s3);
  const profile: Pt[] = [];
  for (let i = 0; i <= 56; i++) {
    const u = (i - 28) / 28;
    const g = Math.exp(-(u * u) / (2 * 0.17 * 0.17));
    profile.push([140 + i, 100 - 26 * s3 * g - (hash(i + 500) - 0.5) * noise]);
  }
  poly(ctx, s3 > 0 ? HOT : DIM, profile);
  ruler(ctx, 140, 196, 105, 4, 4, 0, 5);

  // Eyepiece reticle.
  const cx = 238;
  const cy = 82;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 26, 0, TAU);
  ctx.clip();
  for (let i = 0; i < 60; i++) {
    const y = cy + (alt - (6 + 68 * hash(i + 700))) * 3.4;
    if (Math.abs(y - cy) > 27) continue;
    spot(ctx, DIM, cx - 26 + 52 * hash(i + 800), y, 0.5 + 0.5 * hash(i + 900));
  }
  const tx = cx + 13 * (1 - s2);
  const ty = cy + (alt - 49) * 3.4;
  spot(ctx, HOT, tx, ty, 1.3 + 0.7 * s3);
  ring(ctx, fade(HOT, s3 * 0.7), tx, ty, 4.2);
  ring(ctx, fade(WARM, s3 * 0.7), tx, ty, 7);
  ctx.restore();
  ring(ctx, LINE, cx, cy, 26);
  for (const d of [-1, 1]) {
    seg(ctx, DIM, cx + 5 * d, cy, cx + 26 * d, cy);
    seg(ctx, DIM, cx, cy + 5 * d, cx, cy + 26 * d);
    for (const m of [1, 2]) {
      seg(ctx, DIM, cx + 9 * m * d, cy - 1.5, cx + 9 * m * d, cy + 1.5);
      numeral(ctx, fade(NUM, 0.8), cx + 9 * m * d, cy + 5.5, 5 * m, 3.6);
    }
  }
  ring(ctx, FAINT, cx, cy, 29);
  if (s3 > 0) ring(ctx, HOT, cx, cy, 29, -Math.PI / 2, -Math.PI / 2 + TAU * s3);
}

/* ---------------------------------------------------- 2. probe: transit */

/** Fraction of a uniform unit disc covered by a disc of radius k at distance d. */
function blocked(d: number, k: number): number {
  if (d >= 1 + k) return 0;
  if (d <= 1 - k) return k * k;
  const k0 = Math.acos(Math.min(1, Math.max(-1, (d * d + k * k - 1) / (2 * d * k))));
  const k1 = Math.acos(Math.min(1, Math.max(-1, (d * d + 1 - k * k) / (2 * d))));
  const q = 1 + d * d - k * k;
  return (k * k * k0 + k1 - Math.sqrt(Math.max(0, (4 * d * d - q * q) / 4))) / Math.PI;
}

function drawProbe(ctx: CanvasRenderingContext2D, st: Stage, t: number): void {
  const [s0, s1, s2, s3] = st.eased;
  const R = 26;
  const K = 0.2;
  const B = 0.3;
  const sx = 150;
  const sy = 46;
  // Sky-plane offset of the planet in stellar radii.
  const z = -2.2 + 0.85 * s1 + 2.7 * s2 + 0.85 * s3;
  const plotX = (v: number): number => lerp(20, 200, (v + 2.2) / 4.4);
  const plotY = (v: number): number => 90 + (16 * blocked(Math.hypot(v, B), K)) / (K * K);

  // Incoming light: dashes run from star to probe.
  seg(ctx, fade(RAY, s0), 60, 45, sx, sy - R, t * 5);
  seg(ctx, fade(RAY, s0), 60, 47, sx, sy + R, t * 5);

  // Star with limb-darkening contours and a breathing corona.
  disc(ctx, HOT, sx, sy, R);
  for (const mu of [0.9, 0.7, 0.5])
    ring(ctx, fade(WARM, 0.35 + 0.5 * mu), sx, sy, R * Math.sqrt(1 - mu * mu));
  ctx.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    const r = R + 4.4 + 1.2 * Math.sin(t * 0.8 + i * 2.4);
    ctx.moveTo(sx + (R + 2) * Math.cos(a), sy + (R + 2) * Math.sin(a));
    ctx.lineTo(sx + r * Math.cos(a), sy + r * Math.sin(a));
  }
  lay(ctx, WARM);

  // Transit chord and planet.
  const chord = sy + B * R;
  seg(ctx, DASH, sx - 2.2 * R, chord, sx + 2.2 * R, chord);
  const planetX = sx + z * R;
  disc(ctx, BOLD, planetX, chord, K * R);
  ring(ctx, DIM, planetX, chord, K * R * 0.55, Math.PI * 0.6, Math.PI * 1.4);

  // Spacecraft, boresight along +x.
  ctx.save();
  ctx.translate(40, sy);
  ctx.rotate(-0.7 * (1 - s0));
  const reach = 7 + 15 * s0;
  for (const side of [-1, 1]) {
    seg(ctx, LINE, 0, 6 * side, 0, 8 * side);
    box(ctx, LINE, -4, 8 * side, 4, (8 + reach) * side);
    for (let c = 1; c < 4; c++)
      seg(ctx, DIM, -4, (8 + (reach * c) / 4) * side, 4, (8 + (reach * c) / 4) * side);
    seg(ctx, DIM, 0, 8 * side, 0, (8 + reach) * side);
  }
  // Attitude thruster: exhaust down to spin up clockwise, up to arrest the spin.
  const burn = kick(st.raw[0]);
  const dir = burn >= 0 ? 1 : -1;
  for (const spread of [-1.6, 0, 1.6]) {
    seg(ctx, fade(HOT, Math.abs(burn)), -6, 6.5 * dir, -6 + spread, (6.5 + 7 * Math.abs(burn)) * dir);
  }
  poly(ctx, LINE, [
    [-14, -7],
    [-11, -4],
    [-10, 0],
    [-11, 4],
    [-14, 7],
  ]);
  poly(ctx, DIM, [
    [-14, -7],
    [-17, 0],
    [-14, 7],
  ]);
  seg(ctx, LINE, -10, 0, -7, 0);
  box(ctx, BOLD, -7, -6, 7, 6);
  poly(ctx, DIM, [
    [-7, -6],
    [0, 0],
    [-7, 6],
  ]);
  ring(ctx, DIM, 2.5, 0, 2.6);
  plate(ctx, LINE, [
    [7, -4],
    [17, -4],
    [20, -5.5],
    [18, 4],
    [7, 4],
  ]);
  seg(ctx, DIM, 11, -4, 11, 4);
  ctx.restore();

  // Measured light curve, then the fitted model.
  for (let i = 0; i <= 72; i++) {
    const v = lerp(-2.2, 2.2, i / 72);
    if (v > z) break;
    spot(ctx, LINE, plotX(v), plotY(v) + (hash(i + 40) - 0.5) * 3, 0.6);
  }
  const contacts = [1 + K, 1 - K].map((d) => Math.sqrt(d * d - B * B));
  for (const c of contacts) {
    for (const side of [-1, 1]) seg(ctx, fade(DASH, s3), plotX(c * side), 85, plotX(c * side), 109);
  }
  const model: Pt[] = [];
  for (let i = 0; i <= 110; i++) {
    const v = lerp(-2.2, 2.2, i / 110);
    model.push([plotX(v), plotY(v)]);
  }
  if (s3 > 0) poly(ctx, HOT, traced(model, s3));
  seg(ctx, DIM, plotX(z), 84, plotX(z), 110);
  ruler(ctx, 20, 200, 111, 8, 5, 0, 1);

  // Orbit seen from above, to scale: orbit radius is four stellar radii.
  const cx = 238;
  const cy = 82;
  const theta = Math.asin(z / 4);
  ring(ctx, DIM, cx, cy, 26);
  arcTicks(ctx, DIM, cx, cy, 24.5, 26, 0, TAU, 36);
  [0, 90, 180, 270].forEach((deg) => {
    const a = (deg - 90) * RAD;
    numeral(ctx, NUM, cx + 31 * Math.cos(a), cy + 31 * Math.sin(a), deg, 4);
  });
  ring(ctx, FAINT, cx, cy, 22);
  seg(ctx, DASH, cx, cy - 5.5, cx - 25, cy - 5.5);
  seg(ctx, DASH, cx, cy + 5.5, cx - 25, cy + 5.5);
  disc(ctx, HOT, cx, cy, 5.5);
  ring(ctx, LINE, cx, cy, 22, Math.PI - theta, Math.PI + Math.asin(0.55));
  disc(ctx, BOLD, cx - 22 * Math.cos(theta), cy + 22 * Math.sin(theta), 1.8);
}

/* -------------------------------------------------------- 3. mine: hoist */

function drawMine(ctx: CanvasRenderingContext2D, st: Stage, t: number): void {
  const [s0, s1, s2] = st.eased;
  const travel = clamp01(st.raw[3] / 0.6);
  const lower = smoother(clamp01((st.raw[3] - 0.6) / 0.4));
  const trolley = 64 + 72 * s0 + 48 * smoother(travel);
  const hookY = 34 + 40 * s1 - 36 * s2 + 6 * lower;
  // The load trails trolley acceleration; the angle is zero at every hold.
  const hookX = trolley - (hookY - 24) * 0.2 * (kick(st.raw[0]) + kick(travel));

  // Benched ground, strata, depth scale.
  poly(ctx, LINE, [
    [10, 76],
    [112, 76],
    [116, 82],
    [126, 82],
  ]);
  poly(ctx, LINE, [
    [146, 82],
    [158, 82],
    [162, 76],
    [204, 76],
  ]);
  for (const [row, depth] of [88, 99].entries()) {
    const left: Pt[] = [];
    const right: Pt[] = [];
    for (let i = 0; i <= 10; i++) {
      left.push([74 + i * 4.6, depth + 2.4 * hash(i + row * 31)]);
      right.push([152 + i * 5, depth + 2.4 * hash(i + row * 31 + 12)]);
    }
    poly(ctx, FAINT, left);
    poly(ctx, FAINT, right);
  }
  ctx.beginPath();
  ctx.moveTo(66, 76);
  ctx.lineTo(66, 106);
  for (let i = 0; i <= 10; i++) {
    ctx.moveTo(66, 76 + i * 3);
    ctx.lineTo(i % 5 === 0 ? 62.5 : 64.5, 76 + i * 3);
  }
  lay(ctx, DIM);
  [0, 1, 2].forEach((m) => numeral(ctx, NUM, 58, 77.5 + m * 14.2, m));

  // Tower, jib, counterweight, pendant ties.
  const brace: Pt[] = [];
  for (let i = 0; i <= 10; i++) brace.push([i % 2 === 0 ? 36 : 44, 76 - i * 5.5]);
  poly(ctx, DIM, brace);
  seg(ctx, LINE, 36, 76, 36, 16);
  seg(ctx, LINE, 44, 76, 44, 16);
  const web: Pt[] = [];
  for (let i = 0; i <= 52; i++) web.push([44 + i * 3, i % 2 === 0 ? 21 : 16]);
  poly(ctx, DIM, web);
  seg(ctx, LINE, 14, 16, 200, 16);
  seg(ctx, LINE, 14, 21, 200, 21);
  poly(ctx, LINE, [
    [36, 16],
    [40, 8.5],
    [44, 16],
  ]);
  seg(ctx, DIM, 40, 8.5, 130, 16);
  seg(ctx, DIM, 40, 8.5, 17, 16);
  box(ctx, BOLD, 14, 21, 23, 31);
  box(ctx, LINE, 45, 21, 52, 28);
  box(ctx, LINE, 31, 74, 49, 78);

  // Diamond-wire kerf: down, under, up.
  const kerf: readonly Pt[] = [
    [126, 82],
    [126, 102],
    [146, 102],
    [146, 82],
  ];
  const cut = traced(kerf, s0);
  poly(ctx, s0 < 1 ? HOT : LINE, cut);
  const tip = cut[cut.length - 1];
  if (tip && s0 > 0 && s0 < 1) spot(ctx, fade(HOT, 0.8 + 0.2 * Math.sin(t * 5)), tip[0], tip[1], 1.4);

  // Receiving skid.
  box(ctx, LINE, 168, 72, 202, 74);
  for (const x of [173, 185, 197]) seg(ctx, LINE, x, 74, x, 76);

  // The block, oblique projection, 20 x 20 face.
  const attached = st.raw[2] > 0;
  const bx = attached ? hookX : 136;
  const top = attached ? hookY + 8 : 82;
  const edge = fade(HOT, lerp(0.3, 1, s0));
  plate(ctx, edge, [
    [bx - 10, top],
    [bx - 4, top - 5],
    [bx + 16, top - 5],
    [bx + 10, top],
  ]);
  plate(ctx, edge, [
    [bx + 10, top],
    [bx + 16, top - 5],
    [bx + 16, top + 15],
    [bx + 10, top + 20],
  ]);
  box(ctx, edge, bx - 10, top, bx + 10, top + 20);
  for (const c of [-5, 0, 5]) seg(ctx, fade(WARM, s0), bx + c, top + 3, bx + c, top + 17);

  // Fines falling from the lifted block.
  const shed = Math.sin(Math.PI * st.raw[2]);
  for (let i = 0; i < 9; i++) {
    const drop = (st.raw[2] * 2 + hash(i + 60)) % 1;
    spot(ctx, fade(WARM, shed * (1 - drop)), bx - 9 + 18 * hash(i + 20), lerp(top + 20, 102, drop), 0.5);
  }

  // Trolley, falls, hook block, slings.
  seg(ctx, LINE, trolley - 1.6, 24, hookX - 1.2, hookY);
  seg(ctx, LINE, trolley + 1.6, 24, hookX + 1.2, hookY);
  box(ctx, BOLD, trolley - 5, 21, trolley + 5, 24);
  const spread = lerp(2.5, 8, smoother(clamp01((s1 - 0.8) / 0.2)));
  poly(ctx, LINE, [
    [hookX - spread, hookY + 8],
    [hookX, hookY + 3],
    [hookX + spread, hookY + 8],
  ]);
  box(ctx, BOLD, hookX - 2.6, hookY, hookX + 2.6, hookY + 3);

  // Working-radius scale with trolley index.
  ruler(ctx, 40, 200, 111, 8, 4, 0, 1);
  poly(ctx, HOT, [
    [trolley - 2, 107],
    [trolley, 110],
    [trolley + 2, 107],
  ]);

  // Load chart: hook load against the rated load-moment envelope.
  const x0 = 214;
  const y0 = 107;
  const rated = (r: number): number => Math.min(0.95, 0.42 / r);
  const radius = (trolley - 40) / 160;
  const carried = clamp01(st.raw[2] / 0.1) * (1 - clamp01((st.raw[3] - 0.94) / 0.06));
  const breakout = 0.1 * Math.sin(Math.PI * clamp01(st.raw[2] / 0.2));
  const load = 0.08 + 0.28 * carried + breakout;
  const envelope: Pt[] = [];
  for (let i = 0; i <= 40; i++) {
    const r = lerp(0.1, 1, i / 40);
    envelope.push([x0 + 50 * r, y0 - 50 * rated(r)]);
  }
  for (const g of [0.25, 0.5, 0.75]) seg(ctx, FAINT, x0, y0 - 50 * g, x0 + 50, y0 - 50 * g);
  seg(ctx, DIM, x0, y0, x0, y0 - 50);
  poly(ctx, HOT, envelope);
  const lx = x0 + 50 * radius;
  seg(ctx, DASH, lx, y0 - 50 * load, lx, y0 - 50 * rated(radius));
  seg(ctx, DIM, x0, y0 - 50 * load, lx, y0 - 50 * load);
  disc(ctx, BOLD, lx, y0 - 50 * load, 1.8);
  ruler(ctx, x0, x0 + 50, y0, 2, 4, 0, 4);
}

/* ------------------------------------------------------ 4. crew: balance */

const SKEWED: readonly number[] = [3, 5, 6, 5, 4, 3, 2, 1, 1];
const CRATES = 30;
const SKEW_TORQUE = 30;
/** Together these turn SKEWED into the symmetric 1,2,4,5,6,5,4,2,1. */
const FIRST_MOVES: readonly Pt[] = [
  [0, 4],
  [0, 5],
  [1, 4],
  [1, 5],
];
const LAST_MOVES: readonly Pt[] = [
  [1, 6],
  [2, 6],
  [2, 7],
];
const HOME_LEFT = -2;
const HOME_RIGHT = 10;

interface Haul {
  /** Worker position in bin units. */
  readonly x: number;
  readonly dir: number;
  /** Lift-pole target: bin and crate row. */
  readonly tip: Pt;
  /** Pole extension, 0 stowed to 1 touching the target. */
  readonly ext: number;
  readonly loaded: boolean;
}

/** Applies completed moves to the stacks and poses the one in progress. */
function haul(stacks: number[], moves: readonly Pt[], raw: number, home: number): Haul {
  const f = raw * moves.length;
  let prev = home;
  let last: Pt = [home, 0];
  for (const [j, [from, to]] of moves.entries()) {
    const v = clamp01(f - j);
    const source = (stacks[from] ?? 0) - 1;
    const landing = stacks[to] ?? 0;
    if (v >= 1) {
      stacks[from] = source;
      stacks[to] = landing + 1;
      prev = to;
      last = [to, landing];
      continue;
    }
    if (v <= 0.35) {
      const walk = v / 0.35;
      const retracting = walk < 0.5;
      return {
        x: lerp(prev, from, smoother(walk)),
        dir: from >= prev ? 1 : -1,
        tip: retracting ? last : [from, source],
        ext: retracting ? (j === 0 ? 0 : 1 - smoother(walk * 2)) : smoother(walk * 2 - 1),
        loaded: false,
      };
    }
    const c = smoother((v - 0.35) / 0.65);
    stacks[from] = source;
    return {
      x: lerp(from, to, c),
      dir: 1,
      tip: [lerp(from, to, c), lerp(source, landing, c) + 4.8 * (1 - Math.pow(2 * c - 1, 4))],
      ext: 1,
      loaded: true,
    };
  }
  return { x: prev, dir: 1, tip: last, ext: 1, loaded: false };
}

function drawWorker(
  ctx: CanvasRenderingContext2D,
  x: number,
  ground: number,
  dir: number,
  gait: number,
  hand: Pt,
): void {
  const hip = ground - 10;
  const neck = ground - 18;
  const phase = x * 0.42;
  for (const side of [1, -1]) {
    const foot = x + side * lerp(2.6, 3.6 * Math.sin(phase), gait);
    const lift = 2 * gait * Math.max(0, side * dir * Math.cos(phase));
    const knee = joint(x, hip, foot, ground - lift, 5.4, -dir);
    poly(ctx, LINE, [[x, hip], knee, [foot, ground - lift], [foot + 1.6 * dir, ground - lift]]);
  }
  plate(ctx, LINE, [
    [x - 2, neck],
    [x + 2, neck],
    [x + 1.5, hip],
    [x - 1.5, hip],
  ]);
  for (const grip of [0, 2.6]) {
    const elbow = joint(x, neck + 1, hand[0], hand[1] + grip, 3.6, dir);
    poly(ctx, LINE, [[x, neck + 1], elbow, [hand[0], hand[1] + grip]]);
  }
  disc(ctx, LINE, x, ground - 21, 2.1);
  ring(ctx, HOT, x, ground - 21.6, 2.7, Math.PI, TAU);
  seg(ctx, HOT, x - 2.7, ground - 21.6, x + 2.7 + dir, ground - 21.6);
}

function drawCrew(ctx: CanvasRenderingContext2D, st: Stage, t: number): void {
  const [s0, , s2, s3] = st.eased;
  const px = 108;
  const py = 88;
  const ground = 110;
  const pitch = 14;
  const row = 7;

  const stacks = [...SKEWED];
  const a = haul(stacks, FIRST_MOVES, st.raw[1], HOME_LEFT);
  const b = haul(stacks, LAST_MOVES, st.raw[2], HOME_RIGHT);
  let torque = stacks.reduce((sum, n, i) => sum + n * (i - 4), 0);
  for (const h of [a, b]) if (h.loaded) torque += h.tip[0] - 4;
  const tilt = 0.14 * (torque / SKEW_TORQUE) * s0;
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  const world = (x: number, y: number): Pt => [px + x * cos - y * sin, py + x * sin + y * cos];

  ruler(ctx, px - 4 * pitch, px + 4 * pitch, ground, 8, 2, 1, 1);
  seg(ctx, LINE, 12, ground, 204, ground);
  plate(ctx, BOLD, [
    [px, 91],
    [px - 10, ground],
    [px + 10, ground],
  ]);
  seg(ctx, DIM, px - 5, 100.5, px + 5, 100.5);

  // Beam, crates and curve share the tilting frame.
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(tilt);
  box(ctx, BOLD, -68, -3, 68, 3);
  const lattice: Pt[] = [];
  for (let i = 0; i <= 34; i++) lattice.push([-68 + i * 4, i % 2 === 0 ? 3 : -3]);
  poly(ctx, FAINT, lattice);
  const crate = (at: number, level: number, ink: Ink): void => {
    const x = (at - 4) * pitch;
    const y = -3 - level * row;
    box(ctx, ink, x - 6, y - row + 0.6, x + 6, y);
    seg(ctx, fade(ink, 0.4), x - 6, y, x + 6, y - row + 0.6);
  };
  let order = 0;
  stacks.forEach((count, i) => {
    for (let level = 0; level < count; level++) {
      const q = clamp01(s0 * 1.4 - (0.4 * order) / CRATES);
      order++;
      if (q > 0) crate(i, level + (1 - q) * 3, fade(LINE, q));
    }
  });
  for (const h of [a, b]) if (h.loaded) crate(h.tip[0], h.tip[1], HOT);
  const mean = (torque / CRATES) * pitch;
  seg(ctx, fade(RAY, s0), mean, -3, mean, -56);

  // Normal curve with the area and variance of the levelled stacks.
  if (s3 > 0) {
    const sigma = Math.sqrt(110 / CRATES);
    const peak = CRATES / (sigma * Math.sqrt(TAU));
    const bell: Pt[] = [];
    for (let i = 0; i <= 80; i++) {
      const u = lerp(-4.7, 4.7, i / 80);
      bell.push([u * pitch, -3 - row * peak * Math.exp(-(u * u) / (2 * sigma * sigma))]);
    }
    poly(ctx, HOT, traced(bell, s3));
  }
  ctx.restore();

  // Crew with telescoping lift poles; tag lines to the beam ends when home.
  const busy = (raw: number): number => clamp01(3 * Math.sin(Math.PI * raw));
  const crew = [
    {
      h: a,
      home: HOME_LEFT,
      back: s2,
      gait: Math.max(busy(st.raw[1]), busy(st.raw[2])),
      end: -68,
      away: st.raw[2],
    },
    {
      h: b,
      home: HOME_RIGHT,
      back: s3,
      gait: Math.max(busy(st.raw[2]), busy(st.raw[3])),
      end: 68,
      away: st.raw[3],
    },
  ];
  for (const { h, home, back, gait, end, away } of crew) {
    const at = lerp(h.x, home, back);
    const x = px + (at - 4) * pitch;
    const inward = end < 0 ? 1 : -1;
    const idle = Math.abs(at - home) < 0.001;
    const dir = idle ? inward : away > 0 && back > 0 ? -inward : h.dir;
    const hand: Pt = [x + 3 * dir, ground - 17];
    const goal = world((h.tip[0] - 4) * pitch, -3 - h.tip[1] * row);
    const ext = h.ext * (1 - back);
    const tip: Pt = [lerp(x + 3 * dir, goal[0], ext), lerp(ground - 30, goal[1], ext)];
    const anchor = world(end, 0);
    seg(ctx, fade(DIM, 1 - Math.abs(at - home)), hand[0], hand[1], anchor[0], anchor[1]);
    poly(ctx, LINE, [[x + 3 * dir, ground - 6], hand, tip]);
    seg(ctx, BOLD, tip[0] - 3, tip[1], tip[0] + 3, tip[1]);
    drawWorker(ctx, x, ground, dir, gait, hand);
  }

  // Efficiency gauge and spirit level.
  const cx = 238;
  const cy = 88;
  const efficiency = s0 * (1 - Math.abs(torque) / SKEW_TORQUE);
  ring(ctx, LINE, cx, cy, 23, Math.PI, TAU);
  arcTicks(ctx, DIM, cx, cy, 20.5, 23, Math.PI, TAU, 20);
  arcTicks(ctx, LINE, cx, cy, 18.5, 23, Math.PI, TAU, 4);
  numeral(ctx, NUM, cx - 22, cy + 5, 0);
  numeral(ctx, NUM, cx, cy - 27.5, 50);
  numeral(ctx, NUM, cx + 22, cy + 5, 100);
  const needle = Math.PI * (1 + efficiency);
  seg(ctx, HOT, cx, cy, cx + 19 * Math.cos(needle), cy + 19 * Math.sin(needle));
  disc(ctx, LINE, cx, cy, 2);
  box(ctx, LINE, cx - 20, 101, cx + 20, 108);
  for (const m of [-4, 4]) seg(ctx, DIM, cx + m, 101, cx + m, 108);
  // The bubble rises to the high side, opposite the tilt.
  ring(ctx, HOT, cx - (tilt / 0.14) * 15 + 0.3 * Math.sin(t * 1.3), 104.5, 2.4);
}

/* ----------------------------------------------------- 5. signal: contact */

interface Pulse {
  readonly slot: number;
  readonly group: number;
}

/** 2, 3, 5, 7 pulses with two-slot gaps: 23 slots, 17 pulses. */
const PULSES: readonly Pulse[] = [2, 3, 5, 7].flatMap((count, group, all) => {
  const start = all.slice(0, group).reduce((sum, n) => sum + n + 2, 0);
  return Array.from({ length: count }, (_, i) => ({ slot: start + i, group }));
});

function drawSignal(ctx: CanvasRenderingContext2D, st: Stage, t: number): void {
  const [s0, s1, s2] = st.eased;
  const ax = 40;
  const ay = 58;
  const bx = 176;
  const by = 36;
  const heading = Math.atan2(by - ay, bx - ax);
  const span = Math.hypot(bx - ax, by - ay);
  const unfold = smoother(clamp01(st.raw[2] / 0.2));
  const link = smoother(clamp01((st.raw[3] - 0.6) / 0.4));

  for (let i = 0; i < 26; i++)
    spot(ctx, DIM, 14 + 188 * hash(i + 11), 11 + 60 * hash(i + 77), 0.35 + 0.3 * hash(i + 5));

  // Link geometry with range graduations.
  const along = (r: number, off: number): Pt => [
    ax + r * Math.cos(heading) - off * Math.sin(heading),
    ay + r * Math.sin(heading) + off * Math.cos(heading),
  ];
  for (const side of [-1, 1]) {
    const [x1, y1] = along(12, 7 * side);
    const [x2, y2] = along(span - 16, 13 * side);
    seg(ctx, fade(DASH, s0), x1, y1, x2, y2);
  }
  for (let i = 1; i <= 5; i++) {
    const [x1, y1] = along(i * 20, 15);
    const [x2, y2] = along(i * 20, 17.5);
    seg(ctx, fade(DIM, s0), x1, y1, x2, y2);
    const [nx, ny] = along(i * 20, 21.5);
    numeral(ctx, fade(NUM, s0), nx, ny, i, 4);
  }

  // Wavefronts travel at constant speed, so they use linear time.
  const front = (fromEarth: boolean, f: number): void => {
    if (f <= 0 || f >= 1) return;
    const strength = Math.min(1, 6 * f, 6 * (1 - f));
    if (fromEarth)
      ring(ctx, fade(LINE, strength), ax, ay, lerp(10, span - 15, f), heading - 0.09, heading + 0.09);
    else
      ring(
        ctx,
        fade(HOT, strength),
        bx,
        by,
        lerp(15, span - 10, f),
        heading + Math.PI - 0.09,
        heading + Math.PI + 0.09,
      );
  };
  const sentAt = (p: Pulse): number =>
    p.group < 3 ? st.raw[1] - (p.slot / 14) * 0.6 : st.raw[3] - ((p.slot - 16) / 7) * 0.3;
  const replyAt = (p: Pulse): number => st.raw[2] - 0.2 - (p.slot / 23) * 0.45;
  for (const p of PULSES) {
    front(true, sentAt(p) / 0.4);
    front(false, replyAt(p) / 0.35);
  }

  // Sustained two-way carrier.
  if (link > 0) {
    for (const way of [-1, 1]) {
      const wave: Pt[] = [];
      for (let i = 0; i <= 90; i++) {
        const f = i / 90;
        const swing = 2.6 * link * Math.sin(Math.PI * f) * Math.sin(f * 52 + way * t * 3);
        wave.push(along(lerp(12, span - 17, f), way * 4 + swing));
      }
      poly(ctx, fade(way < 0 ? LINE : HOT, link), wave);
    }
  }

  // Ground station: parabola x = y^2 / 4f - 6 with f = 9, focus at x = 3.
  hatch(ctx, 12, 92, 80);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(lerp(-1.1, heading, s0));
  const bowl: Pt[] = [];
  for (let y = -17; y <= 17; y += 2) bowl.push([(y * y) / 36 - 6, y]);
  poly(ctx, DIM, [
    [2, -17],
    [-12, -4],
    [-12, 4],
    [2, 17],
  ]);
  poly(ctx, DIM, [
    [-3.8, -9],
    [-12, 0],
    [-3.8, 9],
  ]);
  box(ctx, LINE, -14, -4, -9, 4);
  plate(ctx, BOLD, bowl);
  poly(ctx, DIM, [
    [-1.3, -13],
    [3, 0],
    [-1.3, 13],
  ]);
  box(ctx, HOT, 2, -1.4, 5, 1.4);
  ctx.restore();
  plate(ctx, LINE, [
    [32, 80],
    [37, 62],
    [43, 62],
    [48, 80],
  ]);
  poly(ctx, DIM, [
    [34, 74],
    [46, 74],
    [36, 67],
    [44, 67],
  ]);
  disc(ctx, BOLD, ax, 61, 2.4);

  // The other party: a folded lattice that opens before it answers.
  const presence = lerp(0.4, 1, unfold);
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(t * 0.15 + unfold * (Math.PI / 8));
  const petals: Pt[] = [];
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? 7 + 7 * unfold : 5;
    petals.push([r * Math.cos((i / 16) * TAU), r * Math.sin((i / 16) * TAU)]);
  }
  plate(ctx, fade(HOT, presence), petals);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a1 = (i / 8) * TAU;
    const a2 = ((i + 3) / 8) * TAU;
    ctx.moveTo(4.6 * Math.cos(a1), 4.6 * Math.sin(a1));
    ctx.lineTo(4.6 * Math.cos(a2), 4.6 * Math.sin(a2));
  }
  lay(ctx, fade(WARM, presence));
  ring(ctx, fade(WARM, unfold), 0, 0, 10.5);
  ctx.restore();

  // Strip recorder: transmitted lane above, received lane below.
  const lane = (y: number, ink: Ink, shown: (p: Pulse) => boolean): void => {
    seg(ctx, FAINT, 16, y, 200, y);
    for (const p of PULSES) {
      const x = 16 + p.slot * 8;
      if (shown(p))
        poly(ctx, ink, [
          [x + 1, y],
          [x + 1, y - 7],
          [x + 6, y - 7],
          [x + 6, y],
        ]);
      else seg(ctx, DIM, x + 3.5, y - 1, x + 3.5, y);
    }
  };
  lane(96, LINE, (p) => sentAt(p) > 0);
  lane(108, HOT, (p) => replyAt(p) >= 0.35 - 1e-9);
  ruler(ctx, 16, 176, 111, 4, 5, 0, 5);

  // Receiver spectrum around the hydrogen line, reply Doppler-shifted.
  const outgoing = 0.3 * s0 + 0.7 * s1;
  const line = (f: number, centre: number): number => 1 / (1 + Math.pow((f - centre) / 0.045, 2));
  const sweep = Math.floor(t * 6);
  const trace: Pt[] = [];
  for (let i = 0; i <= 104; i++) {
    const f = 1419 + i / 52;
    const floor = 2 + 3 * hash(i + sweep * 107);
    trace.push([212 + i / 2, 106 - floor - 28 * outgoing * line(f, 1420) - 24 * s2 * line(f, 1420.46)]);
  }
  poly(ctx, LINE, trace);
  for (let r = 0; r < 6; r++) {
    const y = 54 + r * 2.6;
    seg(ctx, FAINT, 212, y, 264, y);
    seg(ctx, fade(LINE, outgoing), 236.5, y, 239.5, y);
    seg(ctx, fade(HOT, s2), 247.5 + r * 0.5, y, 250.5 + r * 0.5, y);
  }
  ruler(ctx, 212, 264, 106, 2, 5, 1419, 1);
}

/* ------------------------------------------------------- leader and tube */

function drawLeader(ctx: CanvasRenderingContext2D, st: Stage): void {
  const cx = 252;
  const cy = 26;
  const top = -Math.PI / 2;
  const hand = top + TAU * st.clock;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, 15, top, hand);
  ctx.closePath();
  ctx.fillStyle = `rgba(${GREEN},0.09)`;
  ctx.fill();
  seg(ctx, FAINT, cx - 18, cy, cx + 18, cy);
  seg(ctx, FAINT, cx, cy - 18, cx, cy + 18);
  ring(ctx, LINE, cx, cy, 15);
  ring(ctx, DIM, cx, cy, 12.5);
  arcTicks(ctx, DIM, cx, cy, 15, 16.8, 0, TAU, 24);
  seg(ctx, WARM, cx, cy, cx + 15 * Math.cos(hand), cy + 15 * Math.sin(hand));
  numeral(ctx, HOT, cx, cy, 4 - st.k, 12);
  for (let i = 0; i < 4; i++) {
    const x = cx - 9 + i * 6;
    if (i <= st.k) spot(ctx, WARM, x, 47, 1.1);
    else ring(ctx, DIM, x, 47, 1.1);
  }
  for (const [x, y, dx, dy] of [
    [10, 10, 1, 1],
    [270, 10, -1, 1],
    [10, 118, 1, -1],
    [270, 118, -1, -1],
  ] as const) {
    poly(ctx, FAINT, [
      [x + 5 * dx, y],
      [x, y],
      [x, y + 5 * dy],
    ]);
  }
}

function glassPath(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.moveTo(14, 4);
  ctx.quadraticCurveTo(140, 1, 266, 4);
  ctx.quadraticCurveTo(276, 4, 276.5, 14);
  ctx.quadraticCurveTo(279, 63.5, 276.5, 113);
  ctx.quadraticCurveTo(276, 123, 266, 123);
  ctx.quadraticCurveTo(140, 126, 14, 123);
  ctx.quadraticCurveTo(4, 123, 3.5, 113);
  ctx.quadraticCurveTo(1, 63.5, 3.5, 14);
  ctx.quadraticCurveTo(4, 4, 14, 4);
  ctx.closePath();
}

function drawTubeBase(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = GLASS;
  ctx.fillRect(0, 0, W, H);
  const bloom = ctx.createRadialGradient(130, 60, 8, 140, 63, 165);
  bloom.addColorStop(0, 'rgba(31,81,91,0.42)');
  bloom.addColorStop(1, 'rgba(8,14,8,0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, W, H);
}

function drawTubeWear(ctx: CanvasRenderingContext2D, t: number): void {
  // Scan structure.
  ctx.setLineDash([]);
  ctx.beginPath();
  for (let y = 1; y < H; y += 2) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.24)';
  ctx.lineWidth = 0.7;
  ctx.stroke();

  // Slow hum bar and a faint travelling film scratch.
  const hum = (((t * 9) % 150) + 150) % 150;
  ctx.fillStyle = `rgba(${GREEN},0.022)`;
  ctx.fillRect(0, hum - 18, W, 16);
  const scratch = 16 + 248 * hash(Math.floor(t * 4) + 1000);
  ctx.beginPath();
  ctx.moveTo(scratch, 0);
  ctx.lineTo(scratch + 0.6, H);
  ctx.strokeStyle = `rgba(${GREEN},0.05)`;
  ctx.lineWidth = 0.4;
  ctx.stroke();

  // Permanent scuffs and pits in the glass.
  ctx.lineWidth = 0.35;
  for (let i = 0; i < 26; i++) {
    const x = W * hash(i + 1200);
    const y = H * hash(i + 1300);
    const a = -0.5 + 0.9 * hash(i + 1400);
    const len = 3 + 15 * hash(i + 1500);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len * 0.5, y + len * a * 0.3, x + len, y + len * a);
    ctx.strokeStyle = `rgba(168,176,148,${(0.03 + 0.06 * hash(i + 1600)).toFixed(3)})`;
    ctx.stroke();
  }
  for (let i = 0; i < 20; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(168,176,148,0.09)' : 'rgba(0,0,0,0.5)';
    ctx.fillRect(W * hash(i + 1700), H * hash(i + 1800), 0.8, 0.6);
  }

  // Vignette, window sheen, gentle sub-2 Hz flicker.
  const edge = ctx.createRadialGradient(140, 63, 62, 140, 63, 158);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, W, H);
  const sheen = ctx.createLinearGradient(20, 0, 90, 70);
  sheen.addColorStop(0, 'rgba(190,200,170,0.05)');
  sheen.addColorStop(1, 'rgba(190,200,170,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);
  const flicker = 0.035 + 0.015 * Math.sin(t * 10) + 0.01 * Math.sin(t * 3.7);
  ctx.fillStyle = `rgba(0,0,0,${flicker.toFixed(3)})`;
  ctx.fillRect(0, 0, W, H);
}

export function briefing(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  chapter: 'scope' | 'probe' | 'mine' | 'crew' | 'signal',
  progress: number,
  t: number,
  still: boolean,
): void {
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return;
  const time = still ? 0 : finite(t);
  const st = stageOf(progress, still);
  const scale = Math.min(w / W, h / H);

  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.shadowBlur = 0;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.fillStyle = '#020302';
  ctx.fillRect(0, 0, w, h);
  ctx.translate((w - W * scale) / 2, (h - H * scale) / 2);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#092128';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  glassPath(ctx);
  ctx.clip();
  drawTubeBase(ctx);

  // Film gate weave, under a quarter unit.
  ctx.save();
  ctx.translate(0.2 * Math.sin(time * 1.9), 0.15 * Math.sin(time * 2.7));
  switch (chapter) {
    case 'scope':
      drawScope(ctx, st, time);
      break;
    case 'probe':
      drawProbe(ctx, st, time);
      break;
    case 'mine':
      drawMine(ctx, st, time);
      break;
    case 'crew':
      drawCrew(ctx, st, time);
      break;
    case 'signal':
      drawSignal(ctx, st, time);
      break;
  }
  drawLeader(ctx, st);
  ctx.restore();

  drawTubeWear(ctx, time);
  ctx.restore();

  glassPath(ctx);
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(74,86,58,0.55)';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.restore();
}
