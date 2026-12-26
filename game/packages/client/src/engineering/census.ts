/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O6-14 | docs/POP_V2_PLAN.md §BD.1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 k | docs/BALANCE_LOG.md Round 14 | docs/DESIGN_SYSTEM_APP.md §14.26 | docs/MANUAL_PLAN.md §10.4 */
// census.ts
// Pure canvas painter: every frame depends only on its arguments.
// `t` is in seconds. Strata are ordered youngest to oldest.

import { peopleUnit } from '@atg/shared';
import { drawnFigure, engravings } from '../i18n/engravings';
import type { Language } from '../i18n/terms';
type Triple = readonly [number, number, number];
type Stop = readonly [offset: number, colour: string];

interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

const STRATA = [0, 1, 2] as const;

const MINT: Triple = [196, 244, 220];
const ORANGE: Triple = [255, 138, 46];
const RUST: Triple = [158, 58, 20];
const ICE: Triple = [190, 220, 236];
const CREAM: Triple = [246, 238, 220];
const WHITE: Triple = [255, 255, 255];
const BLACK: Triple = [0, 0, 0];

const FACE = 'Menlo, Consolas, "DejaVu Sans Mono", monospace';
const ADVANCE = 0.62; // conservative monospace advance, in em
const HALF_SPAN = Math.PI / 3; // needle travel either side of vertical
const MARGIN = 9;
const GAP = 6;
const MAX_VALUE = 999e12;

export function census(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  remaining: readonly [number, number, number],
  travelling: readonly [number, number, number],
  still: boolean,
  lang: Language = 'en',
): void {
  if (!(w > 0 && h > 0)) return;

  const width = clamp(w, 300, 560);
  const height = clamp(h, 100, 155);
  // Every oscillator is a function of this clock, so `still` is the t = 0 frame.
  const clock = still || !Number.isFinite(t) ? 0 : t;

  const plates = engravings[lang].census;
  const stay = cleanAll(remaining);
  const away = cleanAll(travelling);
  const stayTotal = sum(stay);
  const awayTotal = sum(away);
  const danger = stayTotal < 1;

  const gaugeW = clamp(width * 0.28, 84, 150);
  const bayW = (width - 2 * MARGIN - gaugeW - 2 * GAP) / 2;
  const bayH = height - 2 * MARGIN;
  const s = Math.min(bayH / 82, bayW / 93); // 1 at the smallest supported size

  const left: Box = { x: MARGIN, y: MARGIN, w: bayW, h: bayH };
  const middle: Box = { x: MARGIN + bayW + GAP, y: MARGIN, w: gaugeW, h: bayH };
  const right: Box = { x: width - MARGIN - bayW, y: MARGIN, w: bayW, h: bayH };

  ctx.save();
  try {
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    ctx.clip();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    ctx.setLineDash([]);
    ctx.textBaseline = 'middle';

    drawPanel(ctx, width, height);
    drawBay(ctx, left, plates.remaining, stay, stayTotal, danger ? ORANGE : MINT, s, clock, 0, lang);
    drawBay(ctx, right, plates.travelling, away, awayTotal, ICE, s, clock, 2.1, lang);
    drawGauge(ctx, middle, stayTotal, awayTotal, danger, s, clock, lang);
    drawReflections(ctx, width, height, clock);
  } finally {
    ctx.restore();
  }
}

// ---------------------------------------------------------------- numbers

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/** Removes binary noise, so 0.7 + 0.2 + 0.1 counts as exactly 1. */
function snap(v: number): number {
  return v < 1e6 ? Math.round(v * 1e9) / 1e9 : v;
}

function clean(v: number): number {
  return Number.isNaN(v) ? 0 : snap(clamp(v, 0, MAX_VALUE));
}

function cleanAll(v: Triple): Triple {
  return [clean(v[0]), clean(v[1]), clean(v[2])];
}

function sum(v: Triple): number {
  return Math.min(MAX_VALUE, snap(v[0] + v[1] + v[2]));
}

/** Maps [0, infinity) to [0, 1), with 1 at the exact midpoint. */
function saturate(v: number): number {
  return v / (1 + v);
}

/**
 * Whole numbers stay whole; fractions get three decimals. Truncating rather
 * than rounding keeps 0.9996 from reading as 1.000 while the alarm is lit.
 * Every figure here counts inhabitants and carries their unit.
 */
function figure(value: number): string {
  if (value > 0 && value < 0.001) return peopleUnit('<.001');
  const [scaled, suffix]: readonly [number, string] =
    value >= 1e12
      ? [value / 1e12, 'T']
      : value >= 1e9
        ? [value / 1e9, 'G']
        : value >= 1e6
          ? [value / 1e6, 'M']
          : value >= 1e5 && !Number.isInteger(value)
            ? [value / 1e3, 'K']
            : [value, ''];
  if (Number.isInteger(scaled)) return peopleUnit(`${scaled}${suffix}`);
  const thousandths = Math.floor(scaled * 1000 + 1e-7);
  return peopleUnit(`${(thousandths / 1000).toFixed(3)}${suffix}`);
}

// ---------------------------------------------------------------- primitives

function rgba(c: Triple, alpha: number): string {
  return `rgba(${c[0]},${c[1]},${c[2]},${clamp(alpha, 0, 1).toFixed(3)})`;
}

function ramp(gradient: CanvasGradient, stops: readonly Stop[]): CanvasGradient {
  for (const [offset, colour] of stops) gradient.addColorStop(offset, colour);
  return gradient;
}

function roundedPath(ctx: CanvasRenderingContext2D, b: Box, radius: number): void {
  const r = Math.max(0, Math.min(radius, b.w / 2, b.h / 2));
  const x1 = b.x + b.w;
  const y1 = b.y + b.h;
  ctx.beginPath();
  ctx.moveTo(b.x + r, b.y);
  ctx.arcTo(x1, b.y, x1, y1, r);
  ctx.arcTo(x1, y1, b.x, y1, r);
  ctx.arcTo(b.x, y1, b.x, b.y, r);
  ctx.arcTo(b.x, b.y, x1, b.y, r);
  ctx.closePath();
}

function line(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  colour: string,
  thickness: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.strokeStyle = colour;
  ctx.lineWidth = thickness;
  ctx.stroke();
}

function fit(text: string, size: number, width: number): number {
  return Math.min(size, width / (ADVANCE * text.length));
}

function label(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  align: CanvasTextAlign,
  colour: string,
): void {
  ctx.font = `600 ${size.toFixed(2)}px ${FACE}`;
  ctx.textAlign = align;
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
}

// ---------------------------------------------------------------- housing

function drawPanel(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#0b0d0d';
  ctx.fillRect(0, 0, w, h);

  const plate: Box = { x: 1, y: 1, w: w - 2, h: h - 2 };
  roundedPath(ctx, plate, 7);
  ctx.fillStyle = ramp(ctx.createLinearGradient(0, 0, 0, h), [
    [0, '#6a6f6b'],
    [0.08, '#4b504d'],
    [0.55, '#383d3b'],
    [1, '#222625'],
  ]);
  ctx.fill();

  // Brushed grain, batched into a single stroke.
  ctx.beginPath();
  for (let y = 3.5; y < h - 3; y += 2) {
    ctx.moveTo(4, y);
    ctx.lineTo(w - 4, y);
  }
  ctx.strokeStyle = rgba(WHITE, 0.025);
  ctx.lineWidth = 0.6;
  ctx.stroke();

  roundedPath(ctx, { x: 1.5, y: 1.5, w: w - 3, h: h - 3 }, 6.5);
  ctx.strokeStyle = rgba(WHITE, 0.16);
  ctx.lineWidth = 1;
  ctx.stroke();

  for (const x of [5.5, w - 5.5]) {
    for (const y of [5.5, h - 5.5]) drawScrew(ctx, x, y);
  }
}

function drawScrew(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.beginPath();
  ctx.arc(x, y, 2.3, 0, Math.PI * 2);
  ctx.fillStyle = ramp(ctx.createLinearGradient(x - 2, y - 2, x + 2, y + 2), [
    [0, '#a4a9a4'],
    [1, '#3a3f3d'],
  ]);
  ctx.fill();
  line(ctx, x - 1.4, y + 0.8, x + 1.4, y - 0.8, rgba(BLACK, 0.7), 0.8);
}

/** Recessed screen: lit lower lip, dark interior, shadow cast by the top edge. */
function drawWell(ctx: CanvasRenderingContext2D, b: Box, radius: number): void {
  roundedPath(ctx, { x: b.x, y: b.y + 1, w: b.w, h: b.h }, radius);
  ctx.strokeStyle = rgba(WHITE, 0.18);
  ctx.lineWidth = 1;
  ctx.stroke();

  roundedPath(ctx, b, radius);
  ctx.fillStyle = ramp(ctx.createLinearGradient(0, b.y, 0, b.y + b.h), [
    [0, '#040606'],
    [0.12, '#0d1212'],
    [1, '#171d1c'],
  ]);
  ctx.fill();
  ctx.strokeStyle = rgba(BLACK, 0.8);
  ctx.stroke();

  // Passive-matrix row structure, kept beneath the lettering.
  ctx.beginPath();
  for (let y = b.y + 3; y < b.y + b.h - 2; y += 3) {
    ctx.moveTo(b.x + 2, y);
    ctx.lineTo(b.x + b.w - 2, y);
  }
  ctx.strokeStyle = rgba(MINT, 0.022);
  ctx.lineWidth = 1;
  ctx.stroke();
}

// ---------------------------------------------------------------- side bays

function drawBay(
  ctx: CanvasRenderingContext2D,
  b: Box,
  title: string,
  values: Triple,
  total: number,
  tint: Triple,
  s: number,
  clock: number,
  phase: number,
  lang: Language,
): void {
  drawWell(ctx, b, 4);
  label(
    ctx,
    title,
    b.x + b.w / 2,
    b.y + b.h * 0.085,
    fit(title, 9 * s, b.w - 10),
    'center',
    rgba(CREAM, 0.88),
  );
  drawDrums(ctx, drawnFigure(figure(total), lang), { x: b.x + 5, y: b.y + b.h * 0.16, w: b.w - 10, h: b.h * 0.29 }, tint);

  const nameSize = 8.5 * s;
  const figureW = b.w - 20 * s - 5 * ADVANCE * nameSize;

  for (const i of STRATA) {
    const name = engravings[lang].census.ages[i]!;
    const value = values[i];
    const top = b.y + b.h * (0.48 + i / 6);
    const y = top + b.h / 12;

    line(ctx, b.x + 5, top, b.x + b.w - 5, top, rgba(BLACK, 0.8), 1);
    line(ctx, b.x + 5, top + 1, b.x + b.w - 5, top + 1, rgba(WHITE, 0.07), 1);

    const shimmer = 0.94 + 0.06 * Math.sin(clock * 1.3 + phase + i * 0.9);
    const level = value > 0 ? (0.6 + 0.4 * saturate(value)) * shimmer : 0;
    drawBulb(ctx, b.x + 8 * s, y, 3.3 * s, tint, level);

    const text = drawnFigure(figure(value), lang);
    label(ctx, name, b.x + 14 * s, y, nameSize, 'left', rgba(CREAM, 0.82));
    label(
      ctx,
      text,
      b.x + b.w - 5 * s,
      y,
      fit(text, 11 * s, figureW),
      'right',
      rgba(CREAM, value > 0 ? 1 : 0.62),
    );
  }
}

/** One cylinder per glyph; the decimal point rides on a half-width drum. */
function drawDrums(ctx: CanvasRenderingContext2D, text: string, b: Box, tint: Triple): void {
  const glyphs = [...text.padStart(4, ' ')];
  const units = glyphs.reduce((n, g) => n + (g === '.' || g === ',' ? 0.5 : 1), 0);
  const pitch = Math.min(b.w / units, b.h * 0.66);
  const size = Math.min(b.h * 0.8, (pitch - 1.5) / ADVANCE);

  roundedPath(ctx, b, 2);
  ctx.fillStyle = '#020303';
  ctx.fill();

  const cylinder = ramp(ctx.createLinearGradient(0, b.y, 0, b.y + b.h), [
    [0, '#040505'],
    [0.28, '#232928'],
    [0.46, '#303736'],
    [0.75, '#1c2120'],
    [1, '#030404'],
  ]);

  let x = b.x + (b.w - pitch * units) / 2;
  for (const glyph of glyphs) {
    const advance = glyph === '.' || glyph === ',' ? pitch / 2 : pitch;
    ctx.fillStyle = cylinder;
    ctx.fillRect(x + 0.5, b.y + 1, advance - 1, b.h - 2);
    line(ctx, x + 1, b.y + 2, x + 1, b.y + b.h - 2, rgba(WHITE, 0.09), 0.7);
    if (glyph !== ' ') {
      label(ctx, glyph, x + advance / 2, b.y + b.h * 0.52, size, 'center', rgba(tint, 1));
    }
    x += advance;
  }

  roundedPath(ctx, b, 2);
  ctx.strokeStyle = rgba(WHITE, 0.13);
  ctx.lineWidth = 0.8;
  ctx.stroke();
}

function drawBulb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  tint: Triple,
  level: number,
): void {
  if (level > 0) {
    const reach = r * 2.6;
    ctx.beginPath();
    ctx.arc(x, y, reach, 0, Math.PI * 2);
    ctx.fillStyle = ramp(ctx.createRadialGradient(x, y, r * 0.6, x, y, reach), [
      [0, rgba(tint, 0.42 * level)],
      [1, rgba(tint, 0)],
    ]);
    ctx.fill();
  }

  // Machined socket.
  ctx.beginPath();
  ctx.arc(x, y, r + 1, 0, Math.PI * 2);
  ctx.fillStyle = ramp(ctx.createLinearGradient(x, y - r, x, y + r), [
    [0, '#1a1e1d'],
    [1, '#7d837f'],
  ]);
  ctx.fill();

  // Glass envelope: opaque dark base with the filament light on top.
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#1b2120';
  ctx.fill();
  if (level > 0) {
    ctx.fillStyle = ramp(ctx.createRadialGradient(x, y, 0, x, y, r), [
      [0, rgba(WHITE, level)],
      [0.4, rgba(tint, level)],
      [1, rgba(tint, 0.5 * level)],
    ]);
    ctx.fill();
  }

  ctx.beginPath();
  ctx.arc(x - r * 0.35, y - r * 0.4, r * 0.24, 0, Math.PI * 2);
  ctx.fillStyle = rgba(WHITE, 0.5);
  ctx.fill();
}

// ---------------------------------------------------------------- threshold gauge

function drawGauge(
  ctx: CanvasRenderingContext2D,
  b: Box,
  total: number,
  traffic: number,
  danger: boolean,
  s: number,
  clock: number,
  lang: Language,
): void {
  drawWell(ctx, b, 4);

  const cx = b.x + b.w / 2;
  const statusH = 13 * s;
  const statusY = b.y + b.h - statusH - 3 * s;
  const top = b.y + b.h * 0.16 + 9 * s;
  const bottom = statusY - 5 * s;
  const r = Math.min((b.w / 2 - 5) / Math.sin(HALF_SPAN), bottom - top);
  const cy = (top + bottom + r) / 2;
  const band = r * 0.2;

  label(
    ctx,
    'THRESHOLD',
    cx,
    b.y + b.h * 0.085,
    fit('THRESHOLD', 9 * s, b.w - 10),
    'center',
    rgba(CREAM, 0.88),
  );

  drawScale(ctx, cx, cy, r, band, danger, 0.88 + 0.12 * Math.sin(clock * 2));

  const endX = (r - band / 2) * Math.sin(HALF_SPAN);
  const endY = cy - (r - band / 2) * Math.cos(HALF_SPAN) + 9 * s;
  label(ctx, '0', cx - endX, endY, 8 * s, 'center', rgba(CREAM, 0.85));
  label(ctx, '1', cx, cy - r - 5 * s, 8 * s, 'center', rgba(CREAM, 1));
  label(ctx, '\u221e', cx + endX, endY, 9 * s, 'center', rgba(CREAM, 0.85));

  const angle = (needlePosition(total, traffic, clock) - 0.5) * 2 * HALF_SPAN;
  drawNeedle(ctx, cx, cy, r - band * 0.35, angle, s);

  drawStatus(ctx, { x: b.x + 5, y: statusY, w: b.w - 10, h: statusH }, danger, s, lang);
}

/**
 * Swing amplitude never exceeds half the distance to the threshold, so
 * vibration cannot carry the needle to the wrong side of it.
 */
function needlePosition(total: number, traffic: number, clock: number): number {
  const rest = saturate(total);
  const restless = 0.012 + 0.02 * saturate(traffic);
  const amplitude = Math.min(restless, Math.abs(rest - 0.5) / 2);
  const wave = 0.7 * Math.sin(clock * 1.9) + 0.3 * Math.sin(clock * 4.7);
  return clamp(rest + amplitude * wave, 0, 1);
}

function sectorPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  band: number,
  a0: number,
  a1: number,
): void {
  ctx.beginPath();
  ctx.arc(cx, cy, r, a0, a1);
  ctx.arc(cx, cy, r - band, a1, a0, true);
  ctx.closePath();
}

function drawScale(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  band: number,
  danger: boolean,
  glow: number,
): void {
  const up = -Math.PI / 2;
  const start = up - HALF_SPAN;
  const end = up + HALF_SPAN;

  // Light spilling from whichever half is active.
  for (const [spread, alpha] of [
    [2.2, 0.08],
    [1.5, 0.14],
  ] as const) {
    ctx.beginPath();
    ctx.arc(cx, cy, r - band / 2, danger ? start : up, danger ? up : end);
    ctx.strokeStyle = rgba(danger ? ORANGE : MINT, alpha * glow);
    ctx.lineWidth = band * spread;
    ctx.stroke();
  }

  // Empty side: skewed rust stripes over orange enamel.
  ctx.save();
  sectorPath(ctx, cx, cy, r, band, start, up);
  ctx.clip();
  sectorPath(ctx, cx, cy, r, band, start, up);
  ctx.fillStyle = '#120d0a';
  ctx.fill();
  ctx.fillStyle = rgba(ORANGE, danger ? 1 : 0.24);
  ctx.fill();
  const step = HALF_SPAN / 6;
  const skew = step * 0.6;
  const outer = r + 1;
  const inner = r - band - 1;
  ctx.beginPath();
  for (let i = 0; i <= 7; i += 1) {
    const a = start + i * step;
    const b = a + step / 2;
    ctx.moveTo(cx + outer * Math.cos(a), cy + outer * Math.sin(a));
    ctx.lineTo(cx + outer * Math.cos(b), cy + outer * Math.sin(b));
    ctx.lineTo(cx + inner * Math.cos(b - skew), cy + inner * Math.sin(b - skew));
    ctx.lineTo(cx + inner * Math.cos(a - skew), cy + inner * Math.sin(a - skew));
    ctx.closePath();
  }
  ctx.fillStyle = rgba(RUST, danger ? 1 : 0.4);
  ctx.fill();
  ctx.restore();

  // Occupied side: plain pale mint.
  sectorPath(ctx, cx, cy, r, band, up, end);
  ctx.fillStyle = '#0c1210';
  ctx.fill();
  ctx.fillStyle = rgba(MINT, danger ? 0.2 : 0.95);
  ctx.fill();

  // Engraved graduations: dark cut with a light lower edge.
  for (const value of [0.25, 0.5, 2, 4]) {
    const a = up + (saturate(value) - 0.5) * 2 * HALF_SPAN;
    const c = Math.cos(a);
    const n = Math.sin(a);
    const from = r - band;
    const to = r - band * 0.4;
    line(ctx, cx + from * c, cy + from * n, cx + to * c, cy + to * n, rgba(BLACK, 0.8), 1.2);
    line(
      ctx,
      cx + from * c + 0.8,
      cy + from * n + 0.4,
      cx + to * c + 0.8,
      cy + to * n + 0.4,
      rgba(WHITE, 0.3),
      0.5,
    );
  }
  line(ctx, cx, cy - r + band + 1, cx, cy - r - 1, rgba(BLACK, 1), 3);
  line(ctx, cx, cy - r + band + 1, cx, cy - r - 1, rgba(CREAM, 1), 1.4);
}

function needlePath(ctx: CanvasRenderingContext2D, length: number, s: number): void {
  ctx.beginPath();
  ctx.moveTo(-2.2 * s, 3 * s);
  ctx.lineTo(-1.1 * s, -length + 6 * s);
  ctx.lineTo(0, -length);
  ctx.lineTo(1.1 * s, -length + 6 * s);
  ctx.lineTo(2.2 * s, 3 * s);
  ctx.closePath();
}

function drawNeedle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  length: number,
  angle: number,
  s: number,
): void {
  // Cast shadow: offset in panel space, before rotation.
  ctx.save();
  ctx.translate(cx + 1.4 * s, cy + 2 * s);
  ctx.rotate(angle);
  needlePath(ctx, length, s);
  ctx.fillStyle = rgba(BLACK, 0.45);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  needlePath(ctx, length, s);
  ctx.fillStyle = ramp(ctx.createLinearGradient(-2.2 * s, 0, 2.2 * s, 0), [
    [0, '#fffaf0'],
    [0.5, '#e4dccb'],
    [1, '#8f897c'],
  ]);
  ctx.fill();
  ctx.strokeStyle = rgba(BLACK, 0.55);
  ctx.lineWidth = 0.5;
  ctx.stroke();
  // Engraved centre groove.
  line(ctx, 0, -5 * s, 0, -length + 8 * s, rgba(BLACK, 0.65), 0.8 * s);
  line(ctx, 0.6 * s, -5 * s, 0.6 * s, -length + 8 * s, rgba(WHITE, 0.6), 0.35 * s);
  ctx.restore();

  // Hub cap, lit from the upper left.
  const hub = 4 * s;
  ctx.beginPath();
  ctx.arc(cx, cy, hub, 0, Math.PI * 2);
  ctx.fillStyle = ramp(ctx.createRadialGradient(cx - hub * 0.35, cy - hub * 0.4, 0, cx, cy, hub), [
    [0, '#d9ddd8'],
    [0.5, '#6d736f'],
    [1, '#232827'],
  ]);
  ctx.fill();
}

function drawStatus(ctx: CanvasRenderingContext2D, b: Box, danger: boolean, s: number, lang: Language): void {
  const text = danger ? engravings[lang].census.empty : engravings[lang].census.occupied;
  const size = fit(text, 9.5 * s, b.w - 12 * s);
  const x = b.x + b.w / 2;
  const y = b.y + b.h * 0.53;

  ctx.save();
  roundedPath(ctx, b, 2);
  ctx.clip();
  if (danger) {
    ctx.fillStyle = rgba(ORANGE, 1);
    ctx.fillRect(b.x, b.y, b.w, b.h);
    const step = 8 * s;
    ctx.beginPath();
    for (let sx = b.x - b.h; sx < b.x + b.w; sx += step) {
      ctx.moveTo(sx, b.y + b.h);
      ctx.lineTo(sx + b.h, b.y);
      ctx.lineTo(sx + b.h + step / 2, b.y);
      ctx.lineTo(sx + step / 2, b.y + b.h);
      ctx.closePath();
    }
    ctx.fillStyle = rgba(RUST, 1);
    ctx.fill();
    const plateW = text.length * ADVANCE * size + 8 * s;
    ctx.fillStyle = '#140b07';
    ctx.fillRect(x - plateW / 2, b.y, plateW, b.h);
  } else {
    ctx.fillStyle = ramp(ctx.createLinearGradient(0, b.y, 0, b.y + b.h), [
      [0, '#dcfbea'],
      [1, '#9fd6bb'],
    ]);
    ctx.fillRect(b.x, b.y, b.w, b.h);
  }
  ctx.restore();

  label(ctx, text, x, y, size, 'center', danger ? '#ffc08a' : '#0d2219');
  roundedPath(ctx, b, 2);
  ctx.strokeStyle = rgba(BLACK, 0.7);
  ctx.lineWidth = 1;
  ctx.stroke();
}

// ---------------------------------------------------------------- glass

function drawReflections(ctx: CanvasRenderingContext2D, w: number, h: number, clock: number): void {
  const drift = 3 * Math.sin(clock * 0.25);

  ctx.save();
  roundedPath(ctx, { x: 3, y: 3, w: w - 6, h: h - 6 }, 5);
  ctx.clip();

  // Overhead light caught by the slightly convex glass.
  ctx.fillStyle = ramp(ctx.createLinearGradient(0, 0, 0, h * 0.4), [
    [0, rgba(WHITE, 0.07)],
    [1, rgba(WHITE, 0)],
  ]);
  ctx.fillRect(0, 0, w, h * 0.4);

  // Two slanted window reflections, faint enough to read through.
  for (const [at, breadth, alpha] of [
    [0.16, 0.1, 0.05],
    [0.29, 0.03, 0.035],
  ] as const) {
    const x = w * at + drift;
    const span = w * breadth;
    const lean = h * 0.45;
    ctx.beginPath();
    ctx.moveTo(x + lean, 0);
    ctx.lineTo(x + lean + span, 0);
    ctx.lineTo(x + span, h);
    ctx.lineTo(x, h);
    ctx.closePath();
    ctx.fillStyle = ramp(ctx.createLinearGradient(0, 0, 0, h), [
      [0, rgba(WHITE, alpha)],
      [1, rgba(WHITE, alpha * 0.2)],
    ]);
    ctx.fill();
  }
  ctx.restore();
}
