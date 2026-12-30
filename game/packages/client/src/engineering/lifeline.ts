/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
// lifePanel.ts: `t` is in seconds. The caller owns the frame loop and DPR transform.
import { SUPPLY_FORECAST_DAYS } from '@atg/shared';
import { drawnFigure, engravings } from '../i18n/engravings';
import type { Language } from '../i18n/terms';
export type Days = number | null | 'covered';
type Level = 'ok' | 'low' | 'crit' | 'fault';
export interface Readout {
  readonly text: string;
  readonly days: number;
  readonly level: Level;
}
type Ctx = CanvasRenderingContext2D;
type Stops = readonly (readonly [number, string])[];

const TAU = Math.PI * 2,
  BASE_W = 312,
  BASE_H = 108,
  MAX_DIM = 4096;
const FULL_DAYS = SUPPLY_FORECAST_DAYS,
  SEGMENTS = 10,
  LOOP_S = 60;
const TOP = 22,
  BOT = 90,
  FILL_H = 60,
  R = 12;
const LAMP: Readonly<Record<Level, { readonly rgb: string }>> = {
  ok: { rgb: '64,224,208' },
  low: { rgb: '255,176,32' },
  crit: { rgb: '255,90,80' },
  fault: { rgb: '255,90,80' },
};

/** A covered supply holds to the end of the forecast. Null means no need. Any other non-finite value is a sensor fault, never infinity. Truncates, never rounds up. */
export function readout(d: Days): Readout {
  if (d === 'covered') return { text: '≥' + FULL_DAYS, days: FULL_DAYS, level: 'ok' };
  if (d === null) return { text: '∞', days: FULL_DAYS, level: 'ok' };
  if (!Number.isFinite(d)) return { text: '--', days: 0, level: 'fault' };
  const v = Math.max(0, d);
  const text =
    v === 0
      ? '0'
      : v < 0.1
        ? '<0.1'
        : v < 10
          ? (Math.floor(v * 10) / 10).toFixed(1)
          : v < 1000
            ? String(Math.floor(v))
            : '999+';
  return { text, days: Math.min(v, FULL_DAYS), level: v < 3 ? 'crit' : v < 10 ? 'low' : 'ok' };
}

const dim = (v: number, fallback: number): number =>
  Number.isFinite(v) ? Math.min(MAX_DIM, Math.max(1, v)) : fallback;

function paint(g: CanvasGradient, stops: Stops): CanvasGradient {
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}

function box(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient,
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

function text(ctx: Ctx, s: string, x: number, y: number, px: number, color: string, max: number): void {
  ctx.font = `bold ${px}px "Helvetica Neue", Arial, sans-serif`;
  ctx.fillStyle = color;
  ctx.fillText(s, x, y, max);
}

function icon(ctx: Ctx, kind: number, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#8ff5ea';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  if (kind === 0) {
    // crimped ration pouch with grain mark
    ctx.moveTo(-5, 6);
    for (let k = 0; k <= 5; k++) ctx.lineTo(-5 + k * 2, k % 2 ? -7 : -5.5);
    ctx.lineTo(5, 6);
    ctx.closePath();
    ctx.moveTo(-5, -3);
    ctx.lineTo(5, -3);
    ctx.moveTo(1.5, 1.5);
    ctx.ellipse(0, 1.5, 1.5, 2.5, 0, 0, TAU);
  } else if (kind === 1) {
    // droplet with inner glint
    ctx.moveTo(0, -7);
    ctx.bezierCurveTo(1.5, -3.5, 5, -0.5, 5, 2.5);
    ctx.arc(0, 2.5, 5, 0, Math.PI);
    ctx.bezierCurveTo(-5, -0.5, -1.5, -3.5, 0, -7);
    ctx.moveTo(0, 5);
    ctx.arc(0, 2.5, 2.5, Math.PI / 2, 0, true);
  } else {
    // three curling air streams
    ctx.moveTo(-7, -2);
    ctx.lineTo(2, -2);
    ctx.arc(2, -4.5, 2.5, Math.PI / 2, -Math.PI * 0.9, true);
    ctx.moveTo(-7, 1);
    ctx.lineTo(4, 1);
    ctx.arc(4, 3.5, 2.5, -Math.PI / 2, Math.PI * 0.8);
    ctx.moveTo(-5, 4);
    ctx.lineTo(-1, 4);
    ctx.arc(-1, 5.5, 1.5, -Math.PI / 2, Math.PI * 0.8);
  }
  ctx.stroke();
  ctx.restore();
}

function liquid(ctx: Ctx, cx: number, depth: number, phase: number, still: boolean, i: number): void {
  const L = cx - R,
    bob = still ? 0 : Math.min(0.6, depth * 0.1) * Math.sin(TAU * (15 * phase + i / 3));
  const y = BOT - depth + bob,
    ry = Math.min(2.6, depth / 2);
  ctx.beginPath();
  ctx.moveTo(L, y);
  ctx.ellipse(cx, y, R, ry, 0, Math.PI, 0, true);
  ctx.lineTo(cx + R, BOT);
  ctx.lineTo(L, BOT);
  ctx.closePath();
  ctx.fillStyle = paint(ctx.createLinearGradient(L, 0, cx + R, 0), [
    [0, '#04666b'],
    [0.28, '#25d3c8'],
    [0.5, '#40e0d0'],
    [0.8, '#0a8f90'],
    [1, '#034a52'],
  ]);
  ctx.fill();
  ctx.fillStyle = paint(ctx.createLinearGradient(0, y, 0, BOT), [
    [0, 'rgba(0,20,34,0)'],
    [1, 'rgba(0,20,34,.55)'],
  ]);
  ctx.fill();
  if (depth > 10)
    for (let j = 0; j < 6; j++) {
      const u = (phase * (9 + (j % 3) * 2) + j * 0.618 + i * 0.37) % 1; // whole cycles per loop: seamless
      const bx = cx + Math.sin(j * 2.4 + u * TAU) * 8,
        by = BOT - 3 - u * (depth - 6),
        br = 0.7 + (j % 3) * 0.45;
      ctx.globalAlpha = 0.85 * Math.sqrt(Math.sin(Math.PI * u));
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, TAU);
      ctx.fillStyle = 'rgba(220,255,250,.35)';
      ctx.fill();
      ctx.strokeStyle = '#e6fffb';
      ctx.lineWidth = 0.4;
      ctx.stroke();
    }
  ctx.globalAlpha = 1;
  // Meniscus: dark contact shadow, bowl darker in the middle, bright wetted rim.
  ctx.beginPath();
  ctx.ellipse(cx, y + ry * 0.5, R, ry, 0, Math.PI, 0, true);
  ctx.strokeStyle = 'rgba(0,45,55,.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, y, R, ry, 0, 0, TAU);
  ctx.fillStyle = paint(ctx.createRadialGradient(cx, y, 1, cx, y, R), [
    [0, '#0f8f90'],
    [0.7, '#2fd6ca'],
    [1, '#d2fff9'],
  ]);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, y, R, ry, 0, Math.PI, 0, true);
  ctx.strokeStyle = 'rgba(214,255,250,.9)';
  ctx.lineWidth = 0.7;
  ctx.stroke();
}

function cylinder(ctx: Ctx, cx: number, r: Readout, phase: number, still: boolean, i: number): void {
  const L = cx - R,
    rgb = LAMP[r.level].rgb;
  if (r.level !== 'ok') {
    // backlight, 0.5 Hz breathing: far below flash-hazard rates
    const a = still ? 0.9 : 0.75 + 0.15 * Math.sin(TAU * 30 * phase);
    ctx.save();
    ctx.translate(cx, 56);
    ctx.scale(0.5, 1);
    ctx.fillStyle = paint(ctx.createRadialGradient(0, 0, 2, 0, 0, 40), [
      [0, `rgba(${rgb},${a})`],
      [0.6, `rgba(${rgb},${a * 0.6})`],
      [1, `rgba(${rgb},0)`],
    ]);
    ctx.fillRect(-40, -40, 80, 80);
    ctx.restore();
  }
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(L, TOP, R * 2, BOT - TOP, 3);
  ctx.clip();
  ctx.fillStyle = paint(ctx.createLinearGradient(L, 0, cx + R, 0), [
    [0, 'rgba(120,240,230,.38)'],
    [0.35, 'rgba(120,240,230,.08)'],
    [1, 'rgba(60,180,180,.32)'],
  ]);
  ctx.fillRect(L, TOP, R * 2, BOT - TOP);
  if (r.days > 0) liquid(ctx, cx, (FILL_H * r.days) / FULL_DAYS, phase, still, i);
  ctx.restore();
  box(ctx, L + 3, TOP + 3, 2.2, 61, 1, 'rgba(255,255,255,.42)');
  box(ctx, cx + R - 3, TOP + 3, 1, 61, 0.5, 'rgba(255,255,255,.2)');
  ctx.beginPath();
  ctx.roundRect(L, TOP, R * 2, BOT - TOP, 3);
  ctx.strokeStyle = 'rgba(170,250,242,.65)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  const metal = paint(ctx.createLinearGradient(L - 2, 0, cx + R + 2, 0), [
    [0, '#26323f'],
    [0.3, '#aebdc9'],
    [0.55, '#647585'],
    [1, '#1a242f'],
  ]);
  box(ctx, cx - 3, 6, 6, 5, 1, metal); // fill valve
  box(ctx, L - 2, 10, 28, 13, 2, metal); // ribbed cap
  for (let k = 0; k < 8; k++) {
    ctx.fillStyle = 'rgba(5,10,18,.7)';
    ctx.fillRect(L + k * 3.3, 12, 1.2, 8);
    ctx.fillStyle = 'rgba(255,255,255,.25)';
    ctx.fillRect(L + 1.2 + k * 3.3, 12, 0.5, 8);
  }
  box(ctx, L - 2, 88, 28, 9, 2, metal); // lower collar
  box(ctx, L + 1, 91, 3, 3, 1.5, '#0b131d');
  box(ctx, cx + R - 4, 91, 3, 3, 1.5, '#0b131d');
}

function strip(ctx: Ctx, x: number, r: Readout): void {
  for (let k = 0; k < SEGMENTS; k++) {
    const y = BOT - 6 * (k + 1) + 1,
      lit = Math.min(1, Math.max(0, (r.days / FULL_DAYS) * SEGMENTS - k));
    ctx.fillStyle = '#16293d';
    ctx.fillRect(x, y, 6, 5);
    if (lit > 0) {
      ctx.fillStyle = `rgb(${LAMP[r.level].rgb})`;
      ctx.fillRect(x, y + 5 * (1 - lit), 6, 5 * lit);
    }
  }
}

export function lifePanel(
  ctx: Ctx,
  w: number,
  h: number,
  t: number,
  foodDays: Days,
  waterDays: Days,
  oxygenDays: Days,
  reduced: boolean,
  lang: Language = 'en',
): void {
  const W = dim(w, BASE_W),
    H = dim(h, BASE_H),
    s = Math.min(W / BASE_W, H / BASE_H);
  const phase = reduced || !Number.isFinite(t) ? 0 : (((t % LOOP_S) + LOOP_S) % LOOP_S) / LOOP_S;
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.shadowColor = 'transparent';
  ctx.setLineDash([]);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#060b16';
  ctx.fillRect(0, 0, W, H);
  ctx.translate((W - BASE_W * s) / 2, (H - BASE_H * s) / 2);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.roundRect(1.5, 1.5, 309, 105, 4);
  ctx.strokeStyle = '#22344a';
  ctx.lineWidth = 1;
  ctx.stroke();
  const plates = engravings[lang].life;
  const rows = [
    [plates.food, foodDays],
    [plates.water, waterDays],
    [plates.air, oxygenDays],
  ] as const;
  rows.forEach(([label, days], i) => {
    const x = 6 + i * 100,
      tx = x + 50,
      r = readout(days),
      lamp = LAMP[r.level],
      tag = r.level === 'ok' ? '' : plates[r.level];
    cylinder(ctx, x + 20, r, phase, reduced, i);
    strip(ctx, x + 38, r);
    icon(ctx, i, tx + 7, 19);
    ctx.textAlign = 'left';
    text(ctx, label, tx, 41, 11, '#d9fbf7', 48);
    text(ctx, drawnFigure(r.text, lang), tx, 63, 22, '#ffffff', 48);
    text(ctx, plates.days, tx, 75, 9, '#c3dbe6', 48);
    box(ctx, tx, 80, 40, 13, 2, tag ? `rgb(${lamp.rgb})` : '#101c2c');
    ctx.textAlign = 'center';
    if (tag) text(ctx, tag, tx + 20, 90, 9, '#0a0608', 36);
  });
  ctx.restore();
}
