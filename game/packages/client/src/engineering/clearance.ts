/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
/** Orbital clearance scope, 256x136 px. Origin = mother world, +x right, +z down. Stateless: all motion derives from `seconds`. */
import { drawnFigure } from '../i18n/engravings';
import type { Language } from '../i18n/terms';

export interface Exclusion {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}
export interface Assessment {
  hazard: boolean;
  margin: number;
  toX: number;
  toZ: number;
}
type Ctx = CanvasRenderingContext2D;
type Ink = string | CanvasGradient;
type Seg = readonly [x0: number, y0: number, x1: number, y1: number];

export const W = 256,
  H = 136,
  CX = W / 2,
  CY = H / 2,
  R = 58;
const TAU = Math.PI * 2,
  PERIOD = 8,
  PX = 8,
  PW = 50,
  PH = 32;
const BRASS = '232,200,136',
  PHOS = '116,238,208',
  AMBER = '255,176,84',
  RED = '255,72,56';
const rgba = (rgb: string, a: number): string => `rgba(${rgb},${a.toFixed(3)})`;
const wrap = (a: number): number => ((a % TAU) + TAU) % TAU;

/** Pixels per world unit, or 0 when the range cannot define a scale. */
export function scaleFor(range: number): number {
  const s = R / range;
  return range > 0 && Number.isFinite(s) ? s : 0;
}
export function project(x: number, z: number, range: number): { x: number; y: number } {
  const s = scaleFor(range);
  return { x: CX + x * s, y: CY + z * s };
}
/** Signed margin to the tightest limit and its contact point. Exclusion edges are closed; unreadable data is hazardous. */
export function assess(
  x: number,
  z: number,
  range: number,
  exclusions: ReadonlyArray<Exclusion>,
): Assessment {
  const rho = Math.hypot(x, z),
    k = rho > 0 ? range / rho : 0;
  const out: Assessment = {
    hazard: !(scaleFor(range) > 0 && rho <= range),
    margin: range - rho,
    toX: rho > 0 ? x * k : range,
    toZ: z * k,
  };
  for (const e of exclusions) {
    const dx = x - e.x,
      dz = z - e.z,
      d = Math.hypot(dx, dz),
      m = d - e.radius;
    if (!(e.radius >= 0 && m > 0)) out.hazard = true;
    if (m < out.margin) {
      out.margin = m;
      out.toX = e.x + (d > 0 ? (dx / d) * e.radius : e.radius);
      out.toZ = e.z + (d > 0 ? (dz / d) * e.radius : 0);
    }
  }
  return out;
}
function lines(ctx: Ctx, segs: ReadonlyArray<Seg>, ink: Ink, width: number): void {
  ctx.beginPath();
  for (const [x0, y0, x1, y1] of segs) {
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
  }
  ctx.strokeStyle = ink;
  ctx.lineWidth = width;
  ctx.stroke();
}
function ring(ctx: Ctx, x: number, y: number, r: number, ink: Ink, width: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.strokeStyle = ink;
  ctx.lineWidth = width;
  ctx.stroke();
}
function disc(ctx: Ctx, x: number, y: number, r: number, ink: Ink): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = ink;
  ctx.fill();
}
function ramp(g: CanvasGradient, ...stops: ReadonlyArray<readonly [number, string]>): CanvasGradient {
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}
function smith(ctx: Ctx): void {
  for (const [dy, ink] of [
    [0.8, 'rgba(30,18,4,.7)'],
    [0, rgba(BRASS, 0.36)],
  ] as const) {
    for (const v of [0.2, 0.5, 1, 2, 5]) {
      ring(ctx, CX + (R * v) / (1 + v), CY + dy, R / (1 + v), ink, 0.7);
      for (const side of [-1, 1]) ring(ctx, CX + R, CY + dy + (side * R) / v, R / v, ink, 0.7);
    }
    lines(ctx, [[CX - R, CY + dy, CX + R, CY + dy]], ink, 0.7);
  }
  const ticks = [-0.75, -0.5, -0.25, 0.25, 0.5, 0.75].flatMap((k): Seg[] => [
    [CX + k * R, CY - 2, CX + k * R, CY + 2],
    [CX - 2, CY + k * R, CX + 2, CY + k * R],
  ]);
  lines(ctx, ticks, rgba(BRASS, 0.8), 0.8); // linear quarter-range marks
}
function zones(
  ctx: Ctx,
  x: number,
  z: number,
  range: number,
  exclusions: ReadonlyArray<Exclusion>,
  sweep: number | null,
): void {
  const s = scaleFor(range);
  for (const e of exclusions) {
    const r = e.radius * s,
      p = project(e.x, e.z, range);
    if (!(r >= 0 && Number.isFinite(r + p.x + p.y))) continue;
    const rgb = Math.hypot(x - e.x, z - e.z) <= e.radius ? RED : PHOS;
    const glow =
      sweep === null ? 0.7 : 0.45 + 0.55 * Math.exp((-3 * wrap(sweep - Math.atan2(e.z, e.x))) / TAU);
    for (const lag of [3, 2, 1]) {
      // phosphor smear trails the sweep about the world
      const c = Math.cos(-lag * 0.05),
        n = Math.sin(-lag * 0.05),
        qx = p.x - CX,
        qy = p.y - CY;
      ring(ctx, CX + qx * c - qy * n, CY + qx * n + qy * c, r, rgba(rgb, (0.2 * glow) / lag), 1.6);
    }
    ctx.save();
    disc(ctx, p.x, p.y, r, rgba(rgb, 0.1));
    ctx.clip();
    const hatch = Array.from(
      { length: 40 },
      (_, i): Seg => [CX - 3 * R + i * 6, CY + R, CX - R + i * 6, CY - R],
    );
    lines(ctx, hatch, rgba(rgb, 0.3 * glow), 0.7);
    ctx.restore();
    ring(ctx, p.x, p.y, r, rgba(rgb, 0.95 * glow), 1.1);
  }
}
/** Margin (±range full scale) all the way round the selected orbit; +x bearing sits mid-panel. */
function orbitTrace(
  ctx: Ctx,
  x: number,
  z: number,
  range: number,
  exclusions: ReadonlyArray<Exclusion>,
  ink: string,
  sweep: number | null,
): void {
  const rho = Math.hypot(x, z);
  const px = (b: number): number => PX + (wrap(b + Math.PI) / TAU) * PW;
  const py = (b: number): number => {
    const m = assess(rho * Math.cos(b), rho * Math.sin(b), range, exclusions).margin / range;
    return CY - Math.max(-1, Math.min(1, m)) * PH;
  };
  const grid = [-1, -0.5, 0.5, 1].map((k): Seg => [PX - 3, CY + k * PH, PX, CY + k * PH]);
  const stems = [0, 0.25, 0.5, 0.75, 1].map((k): Seg => [PX + k * PW, CY - 2, PX + k * PW, CY + 2]);
  lines(
    ctx,
    [...grid, ...stems, [PX, CY - PH, PX, CY + PH], [PX, CY, PX + PW, CY]],
    rgba(BRASS, 0.5),
    0.7,
  );
  const ys = Array.from({ length: PW + 1 }, (_, i) => py(-Math.PI + (i / PW) * TAU));
  for (const [dy, alpha, width] of [
    [3, 0.1, 2],
    [1.5, 0.2, 2],
    [0, 1, 1.1],
  ] as const) {
    ctx.beginPath();
    ys.forEach((y, i) => ctx.lineTo(PX + i, y + dy));
    ctx.strokeStyle = ramp(
      ctx.createLinearGradient(0, CY - PH, 0, CY + PH),
      [0, rgba(PHOS, alpha)],
      [0.5, rgba(PHOS, alpha)],
      [0.5, rgba(AMBER, alpha)],
      [1, rgba(AMBER, alpha)],
    );
    ctx.lineWidth = width;
    ctx.stroke();
  }
  if (sweep !== null) disc(ctx, px(sweep), py(sweep), 1.4, rgba(PHOS, 0.8));
  const b = Math.atan2(z, x);
  lines(ctx, [[px(b), CY - PH, px(b), CY + PH]], rgba(ink, 0.45), 0.7);
  disc(ctx, px(b), py(b), 2, rgba(ink, 1));
}
function readout(
  ctx: Ctx,
  values: readonly [number, number, number, number],
  range: number,
  ink: string,
  lang: Language,
): void {
  const places = Math.max(0, Math.min(6, 3 - Math.floor(Math.log10(range))));
  const text = (v: number): string =>
    !Number.isFinite(v) ? '---' : Math.abs(v) >= 1e6 ? v.toExponential(2) : v.toFixed(places);
  const [x, z, margin, limit] = values;
  lines(
    ctx,
    [
      [199, 40, 205, 40],
      [202, 51, 202, 57],
      [199, 69, 199, 75],
      [205, 69, 205, 75],
      [199, 72, 205, 72],
      [202, 92, 205, 92],
    ],
    rgba(BRASS, 0.85),
    0.9,
  ); // glyphs: across, down, gap, radius
  ring(ctx, 202, 92, 3, rgba(BRASS, 0.85), 0.9);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (const [v, y, size, rgb] of [
    [x, 40, 8, PHOS],
    [z, 54, 8, PHOS],
    [margin, 72, 11, ink],
    [limit, 92, 8, BRASS],
  ] as const) {
    ctx.font = `${size}px monospace`;
    ctx.fillStyle = rgba(rgb, 0.95);
    ctx.fillText(drawnFigure(text(v), lang), 251, y, 42);
  }
}
function reticle(ctx: Ctx, x: number, y: number, hazard: boolean, pulse: number): void {
  const rgb = hazard ? RED : '238,246,242',
    turn = hazard ? Math.PI / 4 : 0; // + turns to x: a cue beyond colour
  disc(
    ctx,
    x,
    y,
    16,
    ramp(ctx.createRadialGradient(x, y, 0, x, y, 16), [0, rgba(rgb, 0.42 * pulse)], [1, rgba(rgb, 0)]),
  );
  const lit = ramp(
    ctx.createLinearGradient(x - 8, y - 8, x + 8, y + 8),
    [0, '#ffffff'],
    [0.45, rgba(rgb, 1)],
    [1, hazard ? '#7a160e' : '#71858a'],
  );
  const passes = [
    [1.5, 2, 3, 'rgba(0,0,0,.65)'],
    [0.5, 0.6, 3, '#1b2528'],
    [0, 0, 2, lit],
    [-0.5, -0.6, 0.6, 'rgba(255,255,255,.9)'],
  ] as const;
  for (const [dx, dy, width, ink] of passes) {
    ring(ctx, x + dx, y + dy, 7, ink, width);
    lines(
      ctx,
      [0, 1, 2, 3].map((i): Seg => {
        const c = Math.cos(turn + (i * TAU) / 4),
          n = Math.sin(turn + (i * TAU) / 4);
        return [x + dx + c * 5, y + dy + n * 5, x + dx + c * 12, y + dy + n * 12];
      }),
      ink,
      width,
    );
  }
  disc(ctx, x, y, 1.3, rgba(rgb, 1));
}
export function clearance(
  ctx: CanvasRenderingContext2D,
  deltaX: number,
  deltaZ: number,
  range: number,
  exclusions: ReadonlyArray<{ x: number; z: number; radius: number }>,
  seconds: number,
  still: boolean,
  lang: Language = 'en',
): void {
  const valid = scaleFor(range) > 0 && Number.isFinite(deltaX) && Number.isFinite(deltaZ);
  const a = assess(deltaX, deltaZ, range, exclusions),
    p = project(deltaX, deltaZ, range),
    q = project(a.toX, a.toZ, range);
  const t = still || !Number.isFinite(seconds) ? 0 : seconds,
    sweep = still ? null : wrap((t / PERIOD) * TAU);
  const ink = a.hazard ? RED : PHOS,
    bearing = Math.atan2(deltaZ, deltaX),
    rho = Math.hypot(deltaX, deltaZ);
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.shadowColor = 'transparent';
  ctx.setLineDash([]);
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  ctx.fillStyle = '#020b0d';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = ramp(
    ctx.createRadialGradient(CX, CY, 10, CX, CY, 140),
    [0, '#0d4a4a'],
    [0.55, '#062a30'],
    [1, 'rgba(2,11,13,0)'],
  );
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  disc(
    ctx,
    CX,
    CY,
    R,
    ramp(ctx.createRadialGradient(CX - 16, CY - 22, 4, CX, CY, R), [0, '#125250'], [1, '#03191e']),
  );
  ctx.clip();
  if (sweep !== null)
    for (let i = 0; i < 24; i++) {
      ctx.beginPath();
      ctx.moveTo(CX, CY);
      ctx.arc(CX, CY, R, sweep - (i + 1) * 0.045, sweep - i * 0.045);
      ctx.closePath();
      ctx.fillStyle = rgba(PHOS, 0.2 * (1 - i / 24) ** 2);
      ctx.fill();
    }
  smith(ctx);
  zones(ctx, deltaX, deltaZ, range, exclusions, sweep);
  if (valid && rho <= range) {
    ctx.setLineDash([1, 3]);
    ring(ctx, CX, CY, rho * scaleFor(range), rgba(PHOS, 0.55), 0.8);
    ctx.setLineDash([]);
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(0,8,10,.2)';
  for (let y = 0; y < H; y += 2) ctx.fillRect(0, y, W, 1);
  ring(
    ctx,
    CX,
    CY,
    R + 4,
    ramp(ctx.createLinearGradient(CX - R, 0, CX + R, H), [0, '#a8803c'], [0.5, '#4a3414'], [1, '#80602c']),
    6,
  );
  lines(
    ctx,
    Array.from({ length: 36 }, (_, i): Seg => {
      const c = Math.cos((i * TAU) / 36),
        n = Math.sin((i * TAU) / 36),
        end = R + (i % 3 === 0 ? 7 : 4);
      return [CX + c * (R + 1), CY + n * (R + 1), CX + c * end, CY + n * end];
    }),
    rgba(BRASS, 0.95),
    0.9,
  );
  ring(ctx, CX, CY, R, a.hazard ? rgba(RED, 0.9) : rgba(BRASS, 0.6), 1);
  disc(
    ctx,
    CX,
    CY,
    5,
    ramp(
      ctx.createRadialGradient(CX - 2, CY - 2, 0, CX, CY, 5),
      [0, '#c4fff0'],
      [0.4, '#3f9d98'],
      [1, '#07303a'],
    ),
  );
  readout(ctx, [deltaX, deltaZ, a.margin, range], range, ink, lang);
  if (valid) {
    orbitTrace(ctx, deltaX, deltaZ, range, exclusions, ink, sweep);
    ctx.setLineDash([2, 2]);
    lines(ctx, [[CX, CY, p.x, p.y]], rgba(PHOS, 0.6), 0.8);
    ctx.setLineDash([]);
    lines(ctx, [[p.x, p.y, q.x, q.y]], rgba(a.hazard ? RED : AMBER, 0.9), 1);
    disc(ctx, q.x, q.y, 1.5, rgba(a.hazard ? RED : AMBER, 1));
    if (rho > range) {
      // outward rim pointer survives even when the true position is off-canvas
      ctx.save();
      ctx.translate(CX, CY);
      ctx.rotate(bearing);
      ctx.beginPath();
      ctx.moveTo(R - 2, 0);
      ctx.lineTo(R - 9, -4);
      ctx.lineTo(R - 9, 4);
      ctx.closePath();
      ctx.fillStyle = rgba(RED, 1);
      ctx.fill();
      ctx.restore();
    }
    if (p.x > -16 && p.x < W + 16 && p.y > -16 && p.y < H + 16)
      reticle(ctx, p.x, p.y, a.hazard, 0.85 + 0.15 * Math.sin(t * 2));
  }
  ctx.restore();
}
