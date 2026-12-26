/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
/**
 * Cargo resupply confirmation glass.
 *
 * Two graduated tanks show the same reservoir before and after a transfer.
 * All drawing happens in a virtual space of at least 320 by 110 units that is
 * scaled uniformly to the requested size. Layout travels as plain numbers so a
 * frame creates no layout objects, gradients or closures.
 */

import { drawnFigure, engravings } from '../i18n/engravings';
import type { Language } from '../i18n/terms';
export type TransferState = 'ready' | 'idle' | 'over' | 'under' | 'invalid';

/** Colours used by the instrument, exported for legends and tests. */
export const TRANSFER_PALETTE = {
  panel: '#1d2b3d',
  panelEdge: '#4b6078',
  brushed: 'rgba(168, 190, 212, 0.07)',
  steel: '#5d7084',
  steelDark: '#0e1722',
  steelLight: '#93a6b8',
  brass: '#b8934a',
  brassLight: '#e6c983',
  brassDark: '#59431c',
  copper: '#a9683f',
  ivory: '#f1e8cf',
  ivoryDim: '#b9b39f',
  glassBack: 'rgba(148, 188, 214, 0.12)',
  glassEdge: 'rgba(196, 222, 238, 0.7)',
  glassShine: 'rgba(240, 250, 255, 0.16)',
  fuel: 'rgba(224, 158, 62, 0.62)',
  fuelSurface: '#ffd48a',
  thread: '#f08a3c',
  slug: '#f5b04f',
  ghost: 'rgba(134, 232, 194, 0.16)',
  ghostEdge: '#8df0c8',
  hatch: 'rgba(141, 240, 200, 0.8)',
  limitLine: '#ff9a3d',
  mint: '#86f2c4',
  mintHalo: 'rgba(134, 242, 196, 0.25)',
  mintOff: '#24463c',
  orange: '#ff9438',
  orangeHalo: 'rgba(255, 148, 56, 0.25)',
  orangeOff: '#4c3118',
  cross: '#ff3b30',
  crossShade: 'rgba(24, 4, 6, 0.75)',
} as const;

const BASE_WIDTH = 320;
const BASE_HEIGHT = 110;
/** Virtual growth allowed along one axis before the panel is centred. */
const MAX_STRETCH = 3;

const TAU = Math.PI * 2;

const GLASS_MARGIN_X = 46;
const GLASS_TOP = 20;
const GLASS_FOOT = 20;
/** Headspace above the capacity mark, where an overfill stays visible. */
const SCALE_HEAD = 7;
const SCALE_FOOT = 3;
const GLASS_INSET = 2;
const NUMERAL_CLEARANCE = 9;

const PUMP_RADIUS = 15;
const GEAR_TEETH = 8;
const GEAR_PITCH_RADIUS = 5.5;
const GEAR_TIP_RADIUS = 6.7;
const GEAR_ROOT_RADIUS = 4.3;

const SLUG_SPACING = 14;
const SLUG_LENGTH = 7;
/** Seconds for a slug to advance by one spacing and a gear by one tooth. */
const SLUG_PERIOD = 0.5;
const SLOSH_PERIOD = 1.5;
const LAMP_PERIOD = 2;

/** Relative tolerance that absorbs floating point sums at the limits. */
const LIMIT_TOLERANCE = 1e-9;

const NARROW_FAMILY = '"Arial Narrow", "Roboto Condensed", "Liberation Sans Narrow", sans-serif';
const NUMERAL_FONT = `600 9px ${NARROW_FAMILY}`;
const LABEL_FONT = `700 10px ${NARROW_FAMILY}`;
const READOUT_FONT = `700 11px ${NARROW_FAMILY}`;

const SOLID_LINE: number[] = [];

const STATE_SENTENCES: Readonly<Record<TransferState, string>> = {
  ready: 'Ready to confirm.',
  idle: 'No load selected.',
  over: 'Transfer exceeds capacity.',
  under: 'Transfer drops below zero.',
  invalid: 'Reading unavailable.',
};

function isCapacity(limit: number): boolean {
  return Number.isFinite(limit) && limit > 0;
}

/**
 * Classifies the raw request. Limit breaches are tested before the validity of
 * the other readings, so a missing reading never hides an overdraw.
 */
export function classifyTransfer(from: number, to: number, limit: number, amount: number): TransferState {
  if (!isCapacity(limit)) return 'invalid';
  const slack = limit * LIMIT_TOLERANCE;
  const sum = from + amount;
  if (to > limit + slack || sum > limit + slack) return 'over';
  if (to < -slack || sum < -slack) return 'under';
  if (!Number.isFinite(from) || !Number.isFinite(to) || !Number.isFinite(amount) || from < -slack) {
    return 'invalid';
  }
  return amount === 0 ? 'idle' : 'ready';
}

/** Formats a reading in tonnes. Precision follows the tank capacity. */
export function formatTonnes(value: number, limit: number): string {
  if (!Number.isFinite(value)) return '--';
  const digits = !isCapacity(limit) ? 1 : limit < 1 ? 3 : limit < 10 ? 2 : 1;
  if (value === 0) return (0).toFixed(digits);
  if (Math.abs(value) >= 1e6) return value.toExponential(2);
  const text = value.toFixed(digits);
  // A small transfer keeps one significant digit and never reads as zero.
  return Number(text) === 0 ? value.toPrecision(1) : text;
}

function formatSigned(amount: number, limit: number): string {
  const text = formatTonnes(amount, limit);
  return amount > 0 && Number.isFinite(amount) ? `+${text}` : text;
}

function formatMark(value: number): string {
  if (value >= 1e6) return value.toExponential(1);
  if (value >= 1e4) return String(Math.round(value));
  return String(Number(value.toPrecision(4)));
}

function spokenTonnes(value: number, limit: number): string {
  return Number.isFinite(value) ? `${formatTonnes(value, limit)} tonnes` : 'unknown';
}

/**
 * Text equivalent of the instrument for an accessible name or live region.
 */
export function describeTransfer(from: number, to: number, limit: number, amount: number): string {
  const verb = amount < 0 ? 'Unload' : 'Load';
  const size = spokenTonnes(Math.abs(amount), limit);
  const capacity = isCapacity(limit) ? `${formatMark(limit)} tonnes` : 'unknown';
  const verdict = STATE_SENTENCES[classifyTransfer(from, to, limit, amount)];
  return (
    `Before ${spokenTonnes(from, limit)}. ` +
    `After ${spokenTonnes(to, limit)}. ` +
    `${verb} ${size}. Capacity ${capacity}. ${verdict}`
  );
}

/** Returns a 1, 2 or 5 decade step that yields at most five major divisions. */
export function graduationStep(limit: number): number {
  const raw = limit / 5;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const lead = raw / magnitude;
  const factor = lead <= 1.000001 ? 1 : lead <= 2.000001 ? 2 : lead <= 5.000001 ? 5 : 10;
  const step = factor * magnitude;
  return step > 0 && step <= limit ? step : limit;
}

function minorDivisions(step: number, majorHeight: number): number {
  const decade = 10 ** Math.floor(Math.log10(step) + 1e-9);
  const preferred = Math.round(step / decade) === 2 ? 4 : 5;
  return majorHeight / preferred >= 2.99 ? preferred : 2;
}

/** Position within a repeating cycle, from 0 up to 1. */
function cyclePhase(seconds: number, period: number): number {
  const phase = (seconds % period) / period;
  return phase < 0 ? phase + 1 : phase;
}

/** Maps tonnes to a vertical position held inside the glass. */
function levelY(value: number, limit: number, glassTop: number, glassBottom: number): number {
  const bottom = glassBottom - SCALE_FOOT;
  if (!isCapacity(limit) || Number.isNaN(value)) return bottom;
  const height = bottom - (glassTop + SCALE_HEAD);
  const y = bottom - (value / limit) * height;
  return Math.min(bottom, Math.max(glassTop + GLASS_INSET, y));
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  radius: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x0 + radius, y0);
  ctx.lineTo(x1 - radius, y0);
  ctx.quadraticCurveTo(x1, y0, x1, y0 + radius);
  ctx.lineTo(x1, y1 - radius);
  ctx.quadraticCurveTo(x1, y1, x1 - radius, y1);
  ctx.lineTo(x0 + radius, y1);
  ctx.quadraticCurveTo(x0, y1, x0, y1 - radius);
  ctx.lineTo(x0, y0 + radius);
  ctx.quadraticCurveTo(x0, y0, x0 + radius, y0);
  ctx.closePath();
}

function fillDisc(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
}

function strokePath(ctx: CanvasRenderingContext2D, color: string, width: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  align: CanvasTextAlign,
  font: string,
  color: string,
  maxWidth: number,
): void {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y, maxWidth);
}

function drawFastener(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  slotX: number,
  slotY: number,
): void {
  fillDisc(ctx, x, y, 3.2, TRANSFER_PALETTE.steelDark);
  fillDisc(ctx, x, y, 2.6, TRANSFER_PALETTE.brass);
  fillDisc(ctx, x - 0.6, y - 0.7, 1.1, TRANSFER_PALETTE.brassLight);
  ctx.beginPath();
  ctx.moveTo(x - slotX, y - slotY);
  ctx.lineTo(x + slotX, y + slotY);
  strokePath(ctx, TRANSFER_PALETTE.brassDark, 0.8);
}

function drawPanel(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  traceRoundedRect(ctx, 0.75, 0.75, width - 0.75, height - 0.75, 5);
  ctx.fillStyle = TRANSFER_PALETTE.panel;
  ctx.fill();
  strokePath(ctx, TRANSFER_PALETTE.panelEdge, 1.5);

  // Uneven brushed strokes follow a fixed integer pattern.
  ctx.beginPath();
  for (let row = 0, y = 5; y < height - 3; row += 1, y += 4) {
    ctx.moveTo(4 + ((row * 37) % 11), y);
    ctx.lineTo(width - 4 - ((row * 53) % 17), y);
  }
  strokePath(ctx, TRANSFER_PALETTE.brushed, 1);

  drawFastener(ctx, 7, 7, 1.7, 0.8);
  drawFastener(ctx, width - 7, 7, 0.5, 1.8);
  drawFastener(ctx, 7, height - 7, 1.2, -1.4);
  drawFastener(ctx, width - 7, height - 7, 1.8, 0.3);
}

/** Adds the visible part of one axis aligned leg and returns its end length. */
function traceLeg(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  legStart: number,
  start: number,
  end: number,
): number {
  const length = Math.abs(x1 - x0) + Math.abs(y1 - y0);
  const a = Math.max(0, start - legStart);
  const b = Math.min(length, end - legStart);
  if (b > a) {
    ctx.moveTo(x0 + ((x1 - x0) * a) / length, y0 + ((y1 - y0) * a) / length);
    ctx.lineTo(x0 + ((x1 - x0) * b) / length, y0 + ((y1 - y0) * b) / length);
  }
  return legStart + length;
}

/** Adds the pipe section between two distances measured from the left tank. */
function tracePipe(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  yLow: number,
  yHigh: number,
  start: number,
  end: number,
): void {
  const knee = (x1 - x0) / 4;
  const kneeA = x0 + knee;
  const kneeB = x1 - knee;
  const yMid = (yLow + yHigh) / 2;
  let at = traceLeg(ctx, x0, yLow, kneeA, yLow, 0, start, end);
  at = traceLeg(ctx, kneeA, yLow, kneeA, yMid, at, start, end);
  at = traceLeg(ctx, kneeA, yMid, kneeB, yMid, at, start, end);
  at = traceLeg(ctx, kneeB, yMid, kneeB, yHigh, at, start, end);
  traceLeg(ctx, kneeB, yHigh, x1, yHigh, at, start, end);
}

function drawPipe(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  yLow: number,
  yHigh: number,
  flowing: boolean,
  travel: number,
): void {
  ctx.lineCap = 'round';
  ctx.beginPath();
  tracePipe(ctx, x0, x1, yLow, yHigh, 0, Infinity);
  strokePath(ctx, TRANSFER_PALETTE.steel, 8);
  strokePath(ctx, TRANSFER_PALETTE.steelDark, 5.4);

  if (flowing) {
    const total = x1 - x0 + (yLow - yHigh);
    ctx.beginPath();
    for (let s = (travel - 1) * SLUG_SPACING; s < total; s += SLUG_SPACING) {
      tracePipe(ctx, x0, x1, yLow, yHigh, s, s + SLUG_LENGTH);
    }
    strokePath(ctx, TRANSFER_PALETTE.slug, 3.2);
  }
  ctx.lineCap = 'butt';
}

function drawGear(ctx: CanvasRenderingContext2D, x: number, y: number, rotation: number): void {
  const pitch = TAU / GEAR_TEETH;
  ctx.beginPath();
  for (let tooth = 0; tooth < GEAR_TEETH; tooth += 1) {
    const angle = rotation + tooth * pitch;
    const rootA = angle - pitch * 0.34;
    const tipA = angle - pitch * 0.17;
    const tipB = angle + pitch * 0.17;
    const rootB = angle + pitch * 0.34;
    const startX = x + Math.cos(rootA) * GEAR_ROOT_RADIUS;
    const startY = y + Math.sin(rootA) * GEAR_ROOT_RADIUS;
    if (tooth === 0) ctx.moveTo(startX, startY);
    else ctx.lineTo(startX, startY);
    ctx.lineTo(x + Math.cos(tipA) * GEAR_TIP_RADIUS, y + Math.sin(tipA) * GEAR_TIP_RADIUS);
    ctx.lineTo(x + Math.cos(tipB) * GEAR_TIP_RADIUS, y + Math.sin(tipB) * GEAR_TIP_RADIUS);
    ctx.lineTo(x + Math.cos(rootB) * GEAR_ROOT_RADIUS, y + Math.sin(rootB) * GEAR_ROOT_RADIUS);
  }
  ctx.closePath();
  ctx.fillStyle = TRANSFER_PALETTE.brass;
  ctx.fill();
  strokePath(ctx, TRANSFER_PALETTE.brassDark, 0.5);
  fillDisc(ctx, x, y, 1.5, TRANSFER_PALETTE.steelDark);
}

function drawPump(ctx: CanvasRenderingContext2D, x: number, y: number, travel: number): void {
  fillDisc(ctx, x, y, PUMP_RADIUS, TRANSFER_PALETTE.steel);
  fillDisc(ctx, x, y, PUMP_RADIUS - 1.6, TRANSFER_PALETTE.steelDark);
  ctx.beginPath();
  ctx.arc(x, y, PUMP_RADIUS - 0.8, Math.PI, Math.PI * 1.5);
  strokePath(ctx, TRANSFER_PALETTE.steelLight, 0.9);

  // Opposite rotation and a half tooth offset keep the pair in mesh.
  const pitch = TAU / GEAR_TEETH;
  const turn = travel * pitch;
  drawGear(ctx, x, y - GEAR_PITCH_RADIUS, turn);
  drawGear(ctx, x, y + GEAR_PITCH_RADIUS, pitch / 2 - turn);

  fillDisc(ctx, x - 9.4, y - 9.4, 1.2, TRANSFER_PALETTE.brassLight);
  fillDisc(ctx, x + 9.4, y - 9.4, 1.2, TRANSFER_PALETTE.brassLight);
  fillDisc(ctx, x - 9.4, y + 9.4, 1.2, TRANSFER_PALETTE.brassLight);
  fillDisc(ctx, x + 9.4, y + 9.4, 1.2, TRANSFER_PALETTE.brassLight);
}

/** Static arrow that keeps the flow direction legible without motion. */
function drawDirection(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  direction: number,
  color: string,
): void {
  const tip = x + direction * 10;
  ctx.beginPath();
  ctx.moveTo(x - direction * 10, y);
  ctx.lineTo(tip, y);
  ctx.moveTo(tip - direction * 4, y - 3);
  ctx.lineTo(tip, y);
  ctx.lineTo(tip - direction * 4, y + 3);
  strokePath(ctx, color, 1.4);
}

/** Draws ticks and numerals. Side is -1 left of the glass and 1 right of it. */
function drawGraduations(
  ctx: CanvasRenderingContext2D,
  edgeX: number,
  side: number,
  top: number,
  bottom: number,
  limit: number,
  lang: Language,
): void {
  const height = bottom - top;
  const step = graduationStep(limit);
  const stepRatio = step / limit;
  const divisions = minorDivisions(step, stepRatio * height);
  const minorCount = Math.floor(divisions / stepRatio + 1e-6);
  const majorCount = Math.floor(1 / stepRatio + 1e-6);
  const align: CanvasTextAlign = side < 0 ? 'right' : 'left';
  const numeralX = edgeX + side * 10;

  ctx.beginPath();
  for (let i = 1; i <= minorCount; i += 1) {
    if (i % divisions === 0) continue;
    const y = bottom - (i / divisions) * stepRatio * height;
    ctx.moveTo(edgeX + side * 2, y);
    ctx.lineTo(edgeX + side * 5, y);
  }
  strokePath(ctx, TRANSFER_PALETTE.ivoryDim, 0.6);

  ctx.beginPath();
  for (let k = 0; k <= majorCount; k += 1) {
    const y = bottom - k * stepRatio * height;
    ctx.moveTo(edgeX + side * 2, y);
    ctx.lineTo(edgeX + side * 8, y);
  }
  strokePath(ctx, TRANSFER_PALETTE.ivory, 1);

  for (let k = 0; k <= majorCount; k += 1) {
    const y = bottom - k * stepRatio * height;
    // The capacity numeral owns the top of the scale.
    if (y - top < NUMERAL_CLEARANCE) break;
    drawText(ctx, drawnFigure(formatMark(k * step), lang), numeralX, y, align, NUMERAL_FONT, TRANSFER_PALETTE.ivory, 32);
  }
  drawText(ctx, drawnFigure(formatMark(limit), lang), numeralX, top, align, NUMERAL_FONT, TRANSFER_PALETTE.limitLine, 32);
}

function drawFuel(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  base: number,
  slosh: number,
): void {
  if (base - y < 0.05) return;
  const controlY = y + Math.min(1.2 + slosh, base - y);
  const middle = (x0 + x1) / 2;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.quadraticCurveTo(middle, controlY, x1, y);
  ctx.lineTo(x1, base);
  ctx.lineTo(x0, base);
  ctx.closePath();
  ctx.fillStyle = TRANSFER_PALETTE.fuel;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.quadraticCurveTo(middle, controlY, x1, y);
  strokePath(ctx, TRANSFER_PALETTE.fuelSurface, 1);
}

function drawGhost(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  top: number,
  bottom: number,
): void {
  const height = bottom - top;
  if (height < 0.01) return;
  traceRoundedRect(ctx, x0, top, x1, bottom, 0);
  ctx.fillStyle = TRANSFER_PALETTE.ghost;
  ctx.fill();
  strokePath(ctx, TRANSFER_PALETTE.ghostEdge, 0.9);

  // Each diagonal is trimmed by arithmetic, so no clip region is needed.
  ctx.beginPath();
  for (let origin = x0 - height + 2.5; origin < x1; origin += 5) {
    const startX = Math.max(origin, x0);
    const endX = Math.min(origin + height, x1);
    if (endX <= startX) continue;
    ctx.moveTo(startX, bottom - (startX - origin));
    ctx.lineTo(endX, bottom - (endX - origin));
  }
  strokePath(ctx, TRANSFER_PALETTE.hatch, 0.9);
}

function drawTank(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  top: number,
  bottom: number,
  solidY: number,
  ghostY: number,
  slosh: number,
  hasScale: boolean,
): void {
  const base = bottom - SCALE_FOOT;
  traceRoundedRect(ctx, x0, top, x1, bottom, 4);
  ctx.fillStyle = TRANSFER_PALETTE.steelDark;
  ctx.fill();
  ctx.fillStyle = TRANSFER_PALETTE.glassBack;
  ctx.fill();

  drawFuel(ctx, x0 + GLASS_INSET, x1 - GLASS_INSET, solidY, base, slosh);
  drawGhost(ctx, x0 + GLASS_INSET, x1 - GLASS_INSET, ghostY, solidY);

  if (hasScale) {
    ctx.beginPath();
    ctx.moveTo(x0 + 1, top + SCALE_HEAD);
    ctx.lineTo(x1 - 1, top + SCALE_HEAD);
    strokePath(ctx, TRANSFER_PALETTE.limitLine, 1);
  }

  ctx.beginPath();
  ctx.moveTo(x0 + 3, base + 1.3);
  ctx.lineTo(x1 - 3, base + 1.3);
  strokePath(ctx, TRANSFER_PALETTE.steel, 2.2);

  ctx.beginPath();
  ctx.moveTo(x0 + 7, top + 4);
  ctx.lineTo(x0 + 7, base - 3);
  strokePath(ctx, TRANSFER_PALETTE.glassShine, 4);
  ctx.beginPath();
  ctx.moveTo(x1 - 5, top + 5);
  ctx.lineTo(x1 - 5, base - 6);
  strokePath(ctx, TRANSFER_PALETTE.glassShine, 1.2);

  traceRoundedRect(ctx, x0, top, x1, bottom, 4);
  strokePath(ctx, TRANSFER_PALETTE.glassEdge, 1.2);
}

/** Finned capillary column that repeats the level of its tank. */
function drawHeatPipe(
  ctx: CanvasRenderingContext2D,
  x: number,
  top: number,
  bottom: number,
  threadY: number,
): void {
  const base = bottom - SCALE_FOOT;
  ctx.beginPath();
  for (let y = top + 4; y < bottom - 1; y += 5) {
    ctx.moveTo(x - 3.4, y);
    ctx.lineTo(x + 3.4, y);
  }
  strokePath(ctx, TRANSFER_PALETTE.copper, 1);

  ctx.beginPath();
  ctx.moveTo(x, top + 1);
  ctx.lineTo(x, bottom - 1);
  strokePath(ctx, TRANSFER_PALETTE.copper, 4);
  strokePath(ctx, TRANSFER_PALETTE.steelDark, 2.6);

  if (base - threadY >= 0.05) {
    ctx.beginPath();
    ctx.moveTo(x, threadY);
    ctx.lineTo(x, base);
    strokePath(ctx, TRANSFER_PALETTE.thread, 1.8);
  }
}

function drawLamp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  halo: string,
  haloRadius: number,
): void {
  if (haloRadius > 0) fillDisc(ctx, x, y, haloRadius, halo);
  fillDisc(ctx, x, y, 3.9, TRANSFER_PALETTE.brass);
  fillDisc(ctx, x, y, 2.9, color);
  fillDisc(ctx, x - 0.8, y - 0.9, 0.8, TRANSFER_PALETTE.glassEdge);
}

function drawCross(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number): void {
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.moveTo(x1, y0);
  ctx.lineTo(x0, y1);
  strokePath(ctx, TRANSFER_PALETTE.crossShade, 7.5);
  strokePath(ctx, TRANSFER_PALETTE.cross, 4.2);
  ctx.lineCap = 'butt';
}

/**
 * Draws the transfer confirmation instrument at the current origin.
 *
 * @param ctx Target context. Its state is restored before returning.
 * @param w Width in canvas units, designed for 320 to 580.
 * @param h Height in canvas units, designed for 110 to 180.
 * @param from Tonnes in the receiving tank before the transfer.
 * @param to Projected tonnes in the same tank after the transfer.
 * @param limit Tank capacity in tonnes, greater than zero.
 * @param amount Requested transfer in tonnes. Negative values unload.
 * @param t Animation time in seconds.
 * @param still True freezes every moving part and ignores time.
 */
export function drawTransfer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  from: number,
  to: number,
  limit: number,
  amount: number,
  t: number,
  still: boolean,
  lang: Language = 'en',
): void {
  if (!Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1) return;

  const unit = Math.min(w / BASE_WIDTH, h / BASE_HEIGHT);
  const width = Math.min(w / unit, BASE_WIDTH * MAX_STRETCH);
  const height = Math.min(h / unit, BASE_HEIGHT * MAX_STRETCH);

  const plates = engravings[lang].transfer;
  const state = classifyTransfer(from, to, limit, amount);
  const flowing = state === 'ready';
  const hasScale = isCapacity(limit);
  const breached = state === 'over' || state === 'under';
  const direction = amount < 0 ? -1 : 1;

  const clock = flowing && !still && Number.isFinite(t) ? t : 0;
  const phase = cyclePhase(clock, SLUG_PERIOD);
  const travel = direction < 0 ? 1 - phase : phase;
  const slosh = 0.6 * Math.sin(TAU * cyclePhase(clock, SLOSH_PERIOD));
  const pulse = 5 + 0.8 * Math.sin(TAU * cyclePhase(clock, LAMP_PERIOD));

  const centerX = width / 2;
  const tankWidth = 50 + (width - BASE_WIDTH) * 0.15;
  const leftA = GLASS_MARGIN_X;
  const leftB = leftA + tankWidth;
  const rightB = width - GLASS_MARGIN_X;
  const rightA = rightB - tankWidth;
  const top = GLASS_TOP;
  const bottom = height - GLASS_FOOT;
  const headerY = 12;
  const footerY = height - 10;

  // Without a previous reading the projection stands alone as solid fuel.
  const hasBefore = !Number.isNaN(from);
  const kept = hasBefore ? Math.min(from, to) : to;
  const reach = hasBefore ? Math.max(from, to) : to;
  const beforeY = levelY(from, limit, top, bottom);
  const afterY = levelY(to, limit, top, bottom);
  const keptY = levelY(kept, limit, top, bottom);
  const reachY = levelY(reach, limit, top, bottom);

  ctx.save();
  try {
    ctx.translate((w - width * unit) / 2, (h - height * unit) / 2);
    ctx.scale(unit, unit);
    ctx.setLineDash(SOLID_LINE);
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    ctx.textBaseline = 'middle';

    drawPanel(ctx, width, height);
    drawPipe(ctx, leftB, rightA, bottom - 10, top + 10, flowing, travel);
    drawPump(ctx, centerX, (top + bottom) / 2, travel);
    drawDirection(
      ctx,
      centerX,
      top + 9,
      direction,
      flowing ? TRANSFER_PALETTE.mint : TRANSFER_PALETTE.steel,
    );

    drawTank(ctx, leftA, leftB, top, bottom, beforeY, beforeY, slosh, hasScale);
    drawTank(ctx, rightA, rightB, top, bottom, keptY, reachY, slosh, hasScale);
    drawHeatPipe(ctx, leftB + 6, top, bottom, beforeY);
    drawHeatPipe(ctx, rightA - 6, top, bottom, afterY);

    if (hasScale) {
      const scaleTop = top + SCALE_HEAD;
      const scaleBottom = bottom - SCALE_FOOT;
      drawGraduations(ctx, leftA, -1, scaleTop, scaleBottom, limit, lang);
      drawGraduations(ctx, rightB, 1, scaleTop, scaleBottom, limit, lang);
    }

    if (breached) {
      drawCross(ctx, rightA + 7, top + 8, rightB - 7, bottom - 8);
    }

    const ivory = TRANSFER_PALETTE.ivory;
    const leftMiddle = (leftA + leftB) / 2;
    const rightMiddle = (rightA + rightB) / 2;
    drawText(ctx, plates.before, leftMiddle, headerY, 'center', LABEL_FONT, ivory, 50);
    drawText(ctx, plates.after, rightMiddle, headerY, 'center', LABEL_FONT, ivory, 50);
    drawText(
      ctx,
      `${direction < 0 ? plates.unload : plates.load} ${drawnFigure(formatSigned(amount, limit), lang)} T`,
      centerX,
      headerY,
      'center',
      READOUT_FONT,
      breached ? TRANSFER_PALETTE.orange : TRANSFER_PALETTE.mint,
      112,
    );
    drawText(
      ctx,
      `${drawnFigure(formatTonnes(from, limit), lang)} T`,
      leftMiddle,
      footerY,
      'center',
      READOUT_FONT,
      ivory,
      70,
    );
    drawText(ctx, `${drawnFigure(formatTonnes(to, limit), lang)} T`, rightMiddle, footerY, 'center', READOUT_FONT, ivory, 70);

    const alert = breached || state === 'invalid';
    drawLamp(
      ctx,
      centerX - 46,
      footerY,
      flowing ? TRANSFER_PALETTE.mint : TRANSFER_PALETTE.mintOff,
      TRANSFER_PALETTE.mintHalo,
      flowing ? pulse : 0,
    );
    drawLamp(
      ctx,
      centerX + 46,
      footerY,
      alert ? TRANSFER_PALETTE.orange : TRANSFER_PALETTE.orangeOff,
      TRANSFER_PALETTE.orangeHalo,
      alert ? 5 : 0,
    );
    drawText(
      ctx,
      plates.states[state],
      centerX,
      footerY,
      'center',
      LABEL_FONT,
      alert ? TRANSFER_PALETTE.orange : ivory,
      78,
    );
  } finally {
    ctx.restore();
  }
}
