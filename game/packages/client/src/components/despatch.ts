/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109, §14.106 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93, §10.90 | docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2, §8.8 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
/** despatch.ts: split-phase gas-turbine larder rack. Stateless; `t` is in seconds. */
import { drawnFigure, engravings } from '../i18n/engravings';
import type { Language } from '../i18n/terms';
type Ctx = CanvasRenderingContext2D;
type Tone = (alpha: number) => string;
interface Beat {
  readonly t: number;
  readonly a: number;
  readonly b: number;
}

const W = 250,
  H = 66,
  TAU = Math.PI * 2;
const UNIT = 40; // tube pixels per 1.0 of fill, so the nominal bracket sits at +40
const TUBE = 48; // full tube length; the last 8px (1.0 to 1.2) is the overflow zone
const CY = 34; // tube centreline
const BLINK = 1.6; // seconds per cycle (0.625 Hz)
const FACE = 'ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", monospace';

const green: Tone = (a) => `rgba(122,201,128,${a.toFixed(3)})`;
const amber: Tone = (a) => `rgba(214,154,72,${a.toFixed(3)})`;
/** NaN falls through to `lo`, so corrupt readings show as empty rather than healthy. */
const clamp = (v: number, lo: number, hi: number): number => (v > lo ? Math.min(v, hi) : lo);
const frac = (v: number): number => v - Math.floor(v);

/** Phases a and b are complementary (a + b = 1); still mode holds both fully lit. */
function beatAt(t: number, still: boolean): Beat {
  if (still || !Number.isFinite(t)) return { t: 0, a: 1, b: 1 };
  const p = 0.5 - 0.5 * Math.cos(TAU * frac(t / BLINK));
  const a = p * p * (3 - 2 * p);
  return { t, a, b: 1 - a };
}

/** Readouts round down so supplies are never overstated; 1e-9 absorbs float error. */
const percent = (v: number): string => (v >= 10 ? '>999' : String(Math.floor(v * 100 + 1e-9)));
const duration = (d: number, lang: Language): string =>
  (d < 10 ? drawnFigure((Math.floor(d * 10 + 1e-9) / 10).toFixed(1), lang) : Math.floor(d + 1e-9)) + engravings[lang].rations.day;

function text(
  ctx: Ctx,
  s: string,
  x: number,
  y: number,
  size: number,
  align: CanvasTextAlign,
  ink: string,
  max: number,
): void {
  ctx.font = `600 ${size}px ${FACE}`;
  ctx.textAlign = align;
  ctx.fillStyle = ink;
  ctx.fillText(s, x, y, max);
}

function disc(ctx: Ctx, x: number, y: number, r: number, ink: string | CanvasGradient): void {
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function strokeWith(ctx: Ctx, ink: string, width: number): void {
  ctx.strokeStyle = ink;
  ctx.lineWidth = width;
  ctx.stroke();
}

/** Pocket milled into the plate: shaded upper-left lip, lit lower-right lip. */
function recess(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = '#8a6e36';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = '#1b1408';
  ctx.fillRect(x - 1, y - 1, w + 1, h + 1);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#040604');
  g.addColorStop(1, '#10170f');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

/** Glass outline: half-height 9 at the shoulders, bulging to 12 at mid-span. */
function tubePath(ctx: Ctx, x0: number, x1: number): void {
  const mid = (x0 + x1) / 2;
  ctx.beginPath();
  ctx.moveTo(x0 + 4, CY - 9);
  ctx.quadraticCurveTo(mid, CY - 15, x1 - 4, CY - 9);
  ctx.quadraticCurveTo(x1, CY - 9, x1, CY - 4);
  ctx.lineTo(x1, CY + 4);
  ctx.quadraticCurveTo(x1, CY + 9, x1 - 4, CY + 9);
  ctx.quadraticCurveTo(mid, CY + 15, x0 + 4, CY + 9);
  ctx.quadraticCurveTo(x0, CY + 9, x0, CY + 4);
  ctx.lineTo(x0, CY - 4);
  ctx.quadraticCurveTo(x0, CY - 9, x0 + 4, CY - 9);
  ctx.closePath();
}

/** Concave meniscus: ripple only pulls the surface back, never past the true level. */
function liquid(ctx: Ctx, from: number, to: number, ripple: number, tone: Tone, gain: number): void {
  const g = ctx.createLinearGradient(0, CY - 12, 0, CY + 12);
  g.addColorStop(0, tone(0.18 * gain));
  g.addColorStop(0.42, tone(0.62 * gain));
  g.addColorStop(1, tone(0.14 * gain));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(from, CY - 13);
  ctx.lineTo(to, CY - 13);
  ctx.quadraticCurveTo(to - 3 + ripple, CY, to, CY + 13);
  ctx.lineTo(from, CY + 13);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(to - 0.5, CY - 13);
  ctx.quadraticCurveTo(to - 3.5 + ripple, CY, to - 0.5, CY + 13);
  strokeWith(ctx, tone(0.9 * gain), 1);
}

function lamp(ctx: Ctx, x: number, y: number, level: number): void {
  disc(ctx, x, y, 3, '#5c4822');
  disc(ctx, x, y, 2.2, '#1c1408');
  if (level < 0.01) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, 5);
  g.addColorStop(0, amber(0.55 * level));
  g.addColorStop(1, amber(0));
  disc(ctx, x, y, 5, g);
  disc(ctx, x, y, 1.6, amber(level));
}

const isLow = (v: number | null, threshold: number): boolean => v !== null && (v <= 0 || v < threshold);

function tank(
  ctx: Ctx,
  x: number,
  seed: number,
  label: string,
  v: number | null,
  threshold: number,
  beat: Beat,
  lang: Language,
): void {
  const x0 = x + 5,
    nominal = x0 + UNIT,
    x1 = x0 + TUBE,
    mid = (x0 + x1) / 2;
  const low = isLow(v, threshold),
    over = v !== null && v > 1;
  recess(ctx, x, 4, 58, 58);
  text(ctx, label, x0, 14, 7, 'left', green(0.75), 20);
  const ink = v === null ? green(0.6) : low ? amber(0.6 + 0.4 * beat.a) : green(0.95);
  text(ctx, v === null ? engravings[lang].rations.unknown : percent(v), x1, 14, 9, 'right', ink, 26);

  ctx.save();
  tubePath(ctx, x0, x1);
  ctx.fillStyle = '#0a130b';
  ctx.fill();
  ctx.clip();
  if (v === null) {
    ctx.beginPath();
    for (let hx = x0 - 20; hx < x1; hx += 6) {
      ctx.moveTo(hx, CY + 13);
      ctx.lineTo(hx + 20, CY - 13);
    }
    strokeWith(ctx, green(0.16), 1);
  } else if (v > 0) {
    const span = Math.min(v * UNIT, TUBE),
      tone = low ? amber : green;
    const ripple = Math.sin(TAU * (frac(beat.t / 3.2) + seed / 3));
    liquid(ctx, x0, x0 + span, ripple, tone, low ? 0.55 + 0.45 * beat.a : 0.9);
    if (over) liquid(ctx, nominal, x0 + span, ripple, amber, 0.55 + 0.45 * beat.b);
    for (let i = 0; span > 8 && i < 3; i++) {
      const p = frac(beat.t / 4.8 + i / 3 + seed * 0.21);
      const y = CY + ((i * 7 + seed * 5) % 11) - 5;
      disc(ctx, x0 + p * (span - 4), y, 0.8, tone(0.5 * Math.sin(Math.PI * p)));
    }
  }
  ctx.beginPath(); // quarter marks bow away from mid-span, as if seen through the bulge
  for (const q of [0.25, 0.5, 0.75]) {
    const gx = x0 + UNIT * q;
    ctx.moveTo(gx, CY - 13);
    ctx.quadraticCurveTo(gx + (gx - mid) * 0.35, CY, gx, CY + 13);
  }
  strokeWith(ctx, green(0.16), 1);
  ctx.restore();

  tubePath(ctx, x0, x1);
  strokeWith(ctx, 'rgba(172,190,160,0.350)', 1);
  ctx.beginPath();
  ctx.moveTo(x0 + 5, CY - 6.5);
  ctx.quadraticCurveTo(mid, CY - 12, x1 - 5, CY - 6.5);
  strokeWith(ctx, 'rgba(232,240,216,0.240)', 1.2);

  ctx.beginPath(); // nominal brackets embrace 0 to 1.0
  for (const [bx, foot] of [
    [x0 - 1.5, 3],
    [nominal + 0.5, -3],
  ] as const) {
    ctx.moveTo(bx + foot, 20.5);
    ctx.lineTo(bx, 20.5);
    ctx.lineTo(bx, 47.5);
    ctx.lineTo(bx + foot, 47.5);
  }
  strokeWith(ctx, 'rgba(178,146,80,0.800)', 1);

  if (v !== null) {
    // threshold caret
    const tx = x0 + threshold * UNIT;
    ctx.fillStyle = amber(0.7);
    ctx.beginPath();
    ctx.moveTo(tx, 49);
    ctx.lineTo(tx + 2, 52);
    ctx.lineTo(tx - 2, 52);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#3d2f15';
  ctx.fillRect(x0 + 7, 56, 33, 2); // feed pipe between the lamps
  lamp(ctx, x0 + 3, 57, low ? beat.a : 0);
  lamp(ctx, nominal + 4, 57, over ? beat.b : 0);
}

function blades(
  ctx: Ctx,
  cx: number,
  cy: number,
  r0: number,
  r1: number,
  count: number,
  angle: number,
  sweep: number,
  ink: string,
): void {
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const q = angle + (i / count) * TAU,
      tip = q + sweep,
      r = (r0 + r1) / 2;
    ctx.moveTo(cx + r0 * Math.cos(q), cy + r0 * Math.sin(q));
    ctx.quadraticCurveTo(
      cx + r * Math.cos(q),
      cy + r * Math.sin(q),
      cx + r1 * Math.cos(tip),
      cy + r1 * Math.sin(tip),
    );
  }
  strokeWith(ctx, ink, 1);
}

/** Fixed rotor speed: input-dependent speed would make the angle jump without state. */
function turbine(ctx: Ctx, days: number, alarm: boolean, beat: Beat, lang: Language): void {
  const cx = 216.5,
    cy = 24,
    tone = alarm ? amber : green,
    gap = 0.2;
  const spin = days > 0 ? TAU * frac(beat.t / 8) : 0;
  recess(ctx, 187, 4, 59, 58);
  for (const [start, level] of [
    [-Math.PI / 2, beat.a],
    [Math.PI / 2, beat.b],
  ] as const) {
    ctx.beginPath();
    ctx.arc(cx, cy, 15.5, start + gap, start + Math.PI - gap);
    strokeWith(ctx, tone(0.25 + 0.5 * level), 1.5);
  }
  blades(ctx, cx, cy, 8, 13, 12, spin, 0.35, green(0.6));
  blades(ctx, cx, cy, 3, 7, 7, -spin, -0.5, green(0.42));
  disc(ctx, cx, cy, 2.2, '#8a6e36');
  recess(ctx, 190, 45, 53, 14);
  text(ctx, duration(days, lang), 216, 56, 10, 'center', alarm ? amber(0.6 + 0.4 * beat.a) : green(0.95), 49);
}

/** One tube of the rack. `null` marks a reserve that was never recorded. */
export interface Reserve {
  readonly label: string;
  readonly fill: number | null;
}
const RACK = 3;
/** The rack holds three tubes. A larger crew shows the lowest three. */
function rackOf(reserves: readonly Reserve[]): readonly Reserve[] {
  if (reserves.length <= RACK) return reserves;
  const low = [...reserves].sort((a, b) => (a.fill ?? Infinity) - (b.fill ?? Infinity)).slice(0, RACK);
  return reserves.filter((reserve) => low.includes(reserve));
}

export function despatch(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  reserves: readonly Reserve[],
  days: number,
  threshold: number,
  t: number,
  still: boolean,
  lang: Language = 'en',
): void {
  const s = Math.min(w / W, h / H);
  if (!(w > 0 && h > 0 && Number.isFinite(s))) return;
  const beat = beatAt(t, still),
    limit = clamp(threshold, 0, 1),
    left = clamp(days, 0, 1e5);
  const tubes = rackOf(reserves).map(({ label, fill }) => ({ label, fill: fill === null ? null : clamp(fill, 0, 10) }));
  const alarm = left <= 0 || tubes.some(({ fill }) => isLow(fill, limit));
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.translate(Math.floor((w - W * s) / 2), Math.floor((h - H * s) / 2));
  ctx.scale(s, s);
  ctx.setLineDash([]);
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'transparent';
  ctx.textBaseline = 'alphabetic';
  const plate = ctx.createLinearGradient(0, 0, 0, H);
  plate.addColorStop(0, '#54421f');
  plate.addColorStop(1, '#261c0b');
  ctx.fillStyle = plate;
  ctx.fillRect(0, 0, W, H);
  for (const rx of [2, 248]) for (const ry of [2, 64]) disc(ctx, rx, ry, 1.1, '#8a6e36');
  for (let i = 0; i < RACK; i++) {
    const tube = tubes[i];
    if (tube) tank(ctx, 4 + 61 * i, i, tube.label, tube.fill, limit, beat, lang);
    else recess(ctx, 4 + 61 * i, 4, 58, 58);
  }
  turbine(ctx, left, alarm, beat, lang);
  ctx.restore();
}
