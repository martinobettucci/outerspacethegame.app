/** @spec docs/BACKLOG.md#O6-72 | docs/DESIGN_SYSTEM_APP.md §14.109 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
// drawTelegraph.ts
import { percentSign } from '@atg/shared';
import { drawnFigure, engravings } from '../i18n/engravings';
import { localeFor } from '../i18n/catalogue';
import type { Language } from '../i18n/terms';
type Ctx = CanvasRenderingContext2D;
type Rect = readonly [x: number, y: number, w: number, h: number];

export interface FuelReading {
  readonly have: number; // whole tons, rounded down
  readonly need: number; // whole tons, rounded up
  readonly short: number;
  readonly ratio: number; // have / need, 0..1
}

const W = 360,
  H = 76;
const DIAL = { x: 64, y: 57, r: 50 } as const;
const BAR: Rect = [164, 57, 140, 9];
const INK = '#1a1006',
  PALE = '#d9e2d4',
  GLOW = '#74f7d2',
  DARK = '#04110e';
// Segment order a..g; each digit's bit n lights segment n.
const SEGMENTS: readonly Rect[] = [
  [2, 0, 5, 2],
  [7, 2, 2, 6],
  [7, 10, 2, 6],
  [2, 16, 5, 2],
  [0, 10, 2, 6],
  [0, 2, 2, 6],
  [2, 8, 5, 2],
];
const GLYPHS: Readonly<Record<string, number>> = {
  '0': 63,
  '1': 6,
  '2': 91,
  '3': 79,
  '4': 102,
  '5': 109,
  '6': 125,
  '7': 7,
  '8': 127,
  '9': 111,
  '-': 64,
};

const tons = (n: number, lang: Language = 'en'): string => `${n.toLocaleString(localeFor(lang), { maximumFractionDigits: 6 })} T`;

/** Null means the inputs are unusable, which must never be shown as sufficient. */
export function readFuel(available: number, required: number, precise = false): FuelReading | null {
  if (!Number.isFinite(available) || !Number.isFinite(required) || available < 0 || required < 0)
    return null;
  const have = precise ? available : Math.floor(available) + 0; // + 0 normalises -0
  const need = precise ? required : Math.ceil(required) + 0;
  return { have, need, short: Math.max(0, need - have), ratio: need === 0 ? 1 : Math.min(1, have / need) };
}

function fuelStatus(fuel: FuelReading | null, lang: Language = 'en'): string {
  const plates = engravings[lang].drive;
  if (!fuel) return plates.noData;
  return fuel.short > 0 ? `${plates.shortfall} ${tons(fuel.short, lang)}` : plates.enough;
}

function transitFraction(progress: number | null): number | null {
  return progress === null || Number.isNaN(progress) ? null : Math.min(1, Math.max(0, progress));
}

/** Truncates to 0.1 %, without float drift (0.57 -> 57.0) or an early 100.0. */
function transitText(progress: number | null, lang: Language): string {
  const p = transitFraction(progress);
  if (p === null) return engravings[lang].drive.standby;
  const nearest = Math.round(p * 1000);
  return `${drawnFigure(((nearest / 1000 > p ? nearest - 1 : nearest) / 10).toFixed(1), lang)}${percentSign(lang)}`;
}

export const formatTransit = (progress: number | null) => transitText(progress, 'en');

export function formatHours(seconds: number): string {
  const tenths = Math.floor(seconds / 360);
  if (!Number.isSafeInteger(tenths) || tenths < 0) return '-----.-';
  return `${String(Math.floor(tenths / 10)).padStart(5, '0')}.${tenths % 10}`;
}

/** Text equivalent of the gauge, suitable for the canvas aria-label. */
export function describeTelegraph(
  seconds: number,
  fuelAvailable: number,
  fuelRequired: number,
  progress: number | null,
): string {
  const fuel = readFuel(fuelAvailable, fuelRequired);
  const totals = fuel ? `ABOARD ${tons(fuel.have)} / REQUIRED ${tons(fuel.need)} / ` : '';
  return `CELL DRIVE / ${formatHours(seconds)} HRS / ${totals}${fuelStatus(fuel)} / TRANSIT ${formatTransit(progress)}`;
}

function box(ctx: Ctx, [x, y, w, h]: Rect, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function label(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'left',
  maxWidth = 120,
): void {
  ctx.font = `bold ${size}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y, maxWidth);
}

function drawDial(ctx: Ctx, fuel: FuelReading | null, phase: number, lang: Language): void {
  const { x, y, r } = DIAL;
  const angle = (ratio: number): number => Math.PI * (1 + ratio);
  const spoke = (ratio: number, from: number, to: number, width: number): void => {
    const cos = Math.cos(angle(ratio)),
      sin = Math.sin(angle(ratio));
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x + cos * from, y + sin * from);
    ctx.lineTo(x + cos * to, y + sin * to);
    ctx.stroke();
  };
  const band = (from: number, to: number, color: string): void => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r - 3, angle(from), angle(to));
    ctx.stroke();
  };
  const lamp = ctx.createRadialGradient(x, y, 4, x, y, r);
  lamp.addColorStop(0, '#ffdc94');
  lamp.addColorStop(1, '#d68c30');
  ctx.globalAlpha = 0.9 + 0.08 * Math.sin(phase * 2.2);
  ctx.fillStyle = lamp;
  ctx.beginPath();
  ctx.arc(x, y, r, Math.PI, 2 * Math.PI);
  ctx.lineTo(x + r, y + 9);
  ctx.lineTo(x - r, y + 9);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  if (fuel) {
    band(0, fuel.ratio, '#0d5c3a');
    if (fuel.short > 0) band(fuel.ratio, 1, '#a80000');
  }
  ctx.strokeStyle = INK;
  for (let mark = 0; mark <= 100; mark += 5) {
    const major = mark % 25 === 0;
    spoke(mark / 100, 44, major ? 37 : 41, major ? 1.5 : 0.75);
    if (!major) continue;
    const a = angle(mark / 100),
      drop = mark % 100 === 0 ? 5 : 0; // end numerals sit below the needle
    label(ctx, String(mark), x + Math.cos(a) * 31, y + Math.sin(a) * 31 + drop, 7, INK, 'center');
  }
  if (fuel) spoke(fuel.ratio, 0, 42, 1.75);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, 2 * Math.PI);
  ctx.fill();
  label(ctx, engravings[lang].drive.dial, x, 70, 6, PALE, 'center', 100);
}

function drawHours(ctx: Ctx, seconds: number, scale: number, lang: Language): void {
  box(ctx, [126, 24, 100, 27], DARK);
  const digits = formatHours(seconds).replace('.', '');
  const k = Math.min(1, 6 / digits.length); // long missions condense instead of truncating
  const cell = (i: number, [x, y, w, h]: Rect, color: string): void =>
    box(ctx, [131 + (i * 12 + x) * k, 28.5 + y, w * k, h], color);
  ctx.shadowColor = GLOW;
  [...digits].forEach((digit, i) =>
    SEGMENTS.forEach((segment, bit) => {
      const lit = ((GLYPHS[digit] ?? 0) & (1 << bit)) !== 0;
      ctx.shadowBlur = lit ? 3 * scale : 0;
      cell(i, segment, lit ? GLOW : '#0d2a24');
    }),
  );
  cell(digits.length - 2, [9.5, 16, 2, 2], GLOW);
  ctx.shadowBlur = 0;
  label(ctx, engravings[lang].drive.hours, 214, 43, 7, GLOW, 'center');
}

function drawTransit(ctx: Ctx, progress: number | null, phase: number, lang: Language): void {
  const [x, y, width, height] = BAR;
  const filled = width * (transitFraction(progress) ?? 0);
  label(ctx, engravings[lang].drive.transit, 126, 62, 7, PALE);
  box(ctx, BAR, DARK);
  if (filled > 0) box(ctx, [x, y, filled, height], '#38c9a4');
  const sweep = x - 12 + ((phase * 24) % (filled + 12));
  const from = Math.max(x, sweep),
    to = Math.min(x + filled, sweep + 12);
  if (to > from) box(ctx, [from, y, to - from, height], '#a5ffe6');
  for (let i = 0; i <= 10; i++) box(ctx, [x + (i * width) / 10 - 0.5, 67, 1, i % 5 === 0 ? 4 : 2], PALE);
  label(ctx, transitText(progress, lang), 350, 62, 10, GLOW, 'right', 42);
}

/** `seconds` is elapsed mission time; `progress` is a 0..1 fraction, or null when not in transit. */
export function drawTelegraph(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seconds: number,
  fuelAvailable: number,
  fuelRequired: number,
  progress: number | null,
  reduced: boolean,
  precise = false,
  lang: Language = 'en',
): void {
  const plates = engravings[lang].drive;
  if (!(w > 0 && h > 0)) return;
  const scale = Math.min(w / W, h / H);
  const phase = reduced || !Number.isFinite(seconds) ? 0 : seconds;
  const fuel = readFuel(fuelAvailable, fuelRequired, precise);
  const short = fuel !== null && fuel.short > 0;
  ctx.save();
  box(ctx, [0, 0, w, h], '#0a0c0b');
  ctx.translate((w - W * scale) / 2, (h - H * scale) / 2);
  ctx.scale(scale, scale);
  ctx.textBaseline = 'middle';
  box(ctx, [2, 2, 356, 72], '#232825');
  drawDial(ctx, fuel, phase, lang);
  label(ctx, plates.title, 126, 14, 11, PALE);
  ctx.globalAlpha = short ? 0.8 + 0.2 * Math.cos(phase * 2 * Math.PI) : 1;
  box(ctx, [214, 7, 136, 14], short ? '#b3160f' : fuel ? '#0f3d2c' : '#6b4500');
  ctx.globalAlpha = 1; // the message itself never dims
  label(ctx, fuelStatus(fuel, lang), 282, 14, 9, '#ffffff', 'center', 130);
  drawHours(ctx, seconds, scale, lang);
  label(ctx, plates.aboard, 232, 31, 7, PALE);
  label(ctx, fuel ? tons(fuel.have, lang) : '---', 350, 31, 10, PALE, 'right', 80);
  label(ctx, plates.required, 232, 44, 7, PALE);
  label(ctx, fuel ? tons(fuel.need, lang) : '---', 350, 44, 10, PALE, 'right', 80);
  drawTransit(ctx, progress, phase, lang);
  ctx.restore();
}
