/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
// search.ts: analog rescue direction finder, authored on a 260 x 88 grid.
import { drawnFigure } from '../i18n/engravings';
import type { Language } from '../i18n/terms';
const W = 260,
  H = 88,
  CX = 130,
  CY = 44;
const TAU = Math.PI * 2,
  DEG = Math.PI / 180;
const MAX_PC = 5000;
const SWEEP = 1.6; // seconds per phosphor sweep
const SAMPLES = 160;
const GLASS = { x: 11, y: 20, w: 66, h: 48, base: 60, amp: 34 } as const;
const PING = 0.1,
  ZERO = 0.24,
  SPAN = 0.62; // scope positions, 0..1 across the glass
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const UNITS = ['T', 'kT', 'MT', 'GT'] as const;

type Ctx = CanvasRenderingContext2D;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const mod = (v: number, n: number): number => ((v % n) + n) % n;
const bell = (u: number, at: number, width: number): number => Math.exp(-0.5 * ((u - at) / width) ** 2);

/** Instrument light: amber at cyan = 0, blending to cyan at 1. */
const ink = (alpha: number, cyan = 0): string =>
  `rgba(${Math.round(255 - 143 * cyan)},${Math.round(176 + 38 * cyan)},${Math.round(64 + 160 * cyan)},${alpha.toFixed(3)})`;

function massText(tonnes: number): readonly [string, string] {
  if (!Number.isFinite(tonnes)) return ['---', 'T'];
  let value = Math.max(0, tonnes);
  if (value > 0 && value < 1) return [(value * 1000).toFixed(0), 'kg'];
  let unit = 0;
  while (value >= 999.5 && unit < UNITS.length - 1) {
    value /= 1000;
    unit++;
  }
  const text = value >= 999.5 ? '999+' : value.toFixed(unit === 0 || value >= 99.95 ? 0 : 1);
  return [text, UNITS[unit] ?? 'GT'];
}

function panel(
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
  ctx.strokeStyle = '#3b4045';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawFascia(ctx: Ctx): void {
  const metal = ctx.createLinearGradient(0, 0, 0, H);
  metal.addColorStop(0, '#24272a');
  metal.addColorStop(0.5, '#17191b');
  metal.addColorStop(1, '#0d0e10');
  panel(ctx, 0.5, 0.5, W - 1, H - 1, 7, metal);
  for (const x of [9, W - 9]) {
    for (const y of [8.5, H - 8.5]) {
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, TAU);
      ctx.fillStyle = '#4a5055';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - 1.6, y - 1);
      ctx.lineTo(x + 1.6, y + 1);
      ctx.strokeStyle = '#0b0c0d';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
  }
}

function drawScope(ctx: Ctx, pc: number, tonnes: number, time: number, still: boolean): void {
  const { x, y, w, h, base, amp } = GLASS;
  const range = Number.isFinite(pc) ? clamp(pc, 0, MAX_PC) / MAX_PC : 0;
  const mass = Number.isFinite(tonnes) ? clamp(Math.log10(1 + Math.max(0, tonnes)) / 9, 0, 1) : 0;
  const echoAt = ZERO + SPAN * range;
  const echoWidth = 0.018 + 0.022 * mass;
  const echoGain = Number.isFinite(pc) ? (0.35 + 0.55 * mass) * (1 - 0.35 * range) : 0;
  const head = mod(time / SWEEP, 1);
  const ageAt = (u: number): number => (still ? 0 : mod(head - u, 1) * SWEEP);
  // Ripple uses the moment the beam wrote each point, so older trace holds its shape.
  const traceY = (u: number, written: number): number => {
    const ripple = 0.012 * Math.sin(u * 97 + written * 5.3) + 0.008 * Math.sin(u * 211 - written * 3.1);
    return base - amp * (0.95 * bell(u, PING, 0.018) + echoGain * bell(u, echoAt, echoWidth) + ripple);
  };
  const glow = (u: number, age: number): string =>
    ink(0.22 + 0.78 * Math.exp(-1.7 * age), echoGain > 0 ? 0.75 * bell(u, echoAt, 0.06) : 0);

  panel(ctx, 7, 16, 74, 56, 5, '#2a2e31');
  panel(ctx, x, y, w, h, 3, '#070b0b');
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // Baseline plus one graduation per 1000 pc, on the same scale as the echo.
  ctx.beginPath();
  ctx.moveTo(x, base + 2);
  ctx.lineTo(x + w, base + 2);
  for (let k = 0; k <= 5; k++) {
    const tick = x + w * (ZERO + (SPAN * k) / 5);
    ctx.moveTo(tick, base + 2);
    ctx.lineTo(tick, base + 5);
  }
  ctx.strokeStyle = ink(0.38, 1);
  ctx.lineWidth = 0.7;
  ctx.stroke();

  const phosphor = ctx.createLinearGradient(x, 0, x + w, 0);
  for (let i = 0; i <= 32; i++) phosphor.addColorStop(i / 32, glow(i / 32, ageAt(i / 32)));
  if (!still) {
    phosphor.addColorStop(head, glow(head, 0));
    phosphor.addColorStop(Math.min(1, head + 0.001), glow(head, SWEEP));
  }
  ctx.beginPath();
  for (let i = 0; i <= SAMPLES; i++) {
    const u = i / SAMPLES;
    const py = traceY(u, time - ageAt(u));
    if (i === 0) ctx.moveTo(x, py);
    else ctx.lineTo(x + w * u, py);
  }
  const alpha = ctx.globalAlpha;
  ctx.strokeStyle = phosphor;
  ctx.globalAlpha = alpha * 0.22;
  ctx.lineWidth = 4.5;
  ctx.stroke();
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  if (!still) {
    ctx.beginPath();
    ctx.arc(x + w * head, traceY(head, time), 1.6, 0, TAU);
    ctx.fillStyle = ink(1);
    ctx.fill();
  }
  ctx.restore();
}

function drawScale(ctx: Ctx): void {
  const face = ctx.createRadialGradient(CX - 10, CY - 14, 4, CX, CY, 40);
  face.addColorStop(0, '#454b50');
  face.addColorStop(1, '#212528');
  ctx.beginPath();
  ctx.arc(CX, CY, 39.5, 0, TAU);
  ctx.fillStyle = face;
  ctx.fill();
  ctx.strokeStyle = '#0a0b0c';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Each graduation is a dark cut offset beneath its paint fill.
  for (const major of [false, true]) {
    for (const cut of [true, false]) {
      const o = cut ? 0.5 : 0;
      ctx.beginPath();
      for (let deg = 0; deg < 360; deg += major ? 30 : 5) {
        if (!major && deg % 30 === 0) continue;
        const inner = 37 - (major ? 7 : deg % 10 === 0 ? 4.5 : 2.5);
        const sx = Math.sin(deg * DEG),
          sy = -Math.cos(deg * DEG);
        ctx.moveTo(CX + sx * 37 + o, CY + sy * 37 + o);
        ctx.lineTo(CX + sx * inner + o, CY + sy * inner + o);
      }
      ctx.strokeStyle = cut ? '#050607' : '#c3c8c6';
      ctx.lineWidth = major ? 1.3 : 0.8;
      ctx.stroke();
    }
  }
  ctx.beginPath();
  ctx.moveTo(CX, CY - 37);
  ctx.lineTo(CX, CY - 29);
  ctx.strokeStyle = ink(1);
  ctx.lineWidth = 1.8;
  ctx.stroke();
}

/** Fills a polygon in dial-local space, where up is the given bearing. */
function pointer(
  ctx: Ctx,
  angle: number,
  shapes: readonly (readonly [string, readonly (readonly [number, number])[]])[],
): void {
  ctx.save();
  ctx.translate(CX, CY);
  ctx.rotate(angle);
  for (const [fill, points] of shapes) {
    ctx.beginPath();
    for (const [px, py] of points) ctx.lineTo(px, py);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.restore();
}

function drawReticle(ctx: Ctx): void {
  ctx.beginPath();
  ctx.arc(CX, CY, 5, 0, TAU);
  ctx.fillStyle = '#0b0c0d';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(CX, CY, 9, 0, TAU);
  for (const [dx, dy] of [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ] as const) {
    ctx.moveTo(CX + dx * 6.5, CY + dy * 6.5);
    ctx.lineTo(CX + dx * 12.5, CY + dy * 12.5);
  }
  ctx.strokeStyle = ink(0.95);
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CX, CY, 1.4, 0, TAU);
  ctx.fillStyle = ink(1);
  ctx.fill();
}

function drawReadout(ctx: Ctx, y: number, value: string, unit: string): void {
  panel(ctx, 179, y, 74, 26, 3, '#090a0b');
  ctx.fillStyle = ink(1);
  ctx.font = `600 18px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(value, 229, y + 13.5, 46);
  ctx.fillStyle = ink(0.72);
  ctx.font = `500 10px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText(unit, 233, y + 15, 16);
}

/** Draws one frame. `t` is in seconds; `still` freezes all motion. The caller clears the canvas. */
export function search(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  bearing: number,
  distance: number,
  tonnes: number,
  t: number,
  still: boolean,
  lang: Language = 'en',
): void {
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return;
  const scale = Math.min(w / W, h / H);
  const time = still || !Number.isFinite(t) ? 0 : t;
  const known = Number.isFinite(distance);
  const pc = known ? clamp(distance, 0, MAX_PC) : 0;

  ctx.save();
  ctx.translate((w - W * scale) / 2, (h - H * scale) / 2);
  ctx.scale(scale, scale);
  ctx.setLineDash([]);
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  ctx.textBaseline = 'middle';

  drawFascia(ctx);
  drawScope(ctx, distance, tonnes, time, still);
  drawScale(ctx);
  if (Number.isFinite(bearing)) {
    const heading = mod(bearing, 360);
    // Weak, distant signals make the needle hunt more, never beyond 2 degrees.
    const swing = still
      ? 0
      : (0.4 + (1.6 * pc) / MAX_PC) * (0.6 * Math.sin(time * 1.9) + 0.4 * Math.sin(time * 4.3 + 1.1));
    pointer(ctx, heading * DEG, [
      [
        ink(0.85, 1),
        [
          [0, -36.5],
          [2.6, -41.5],
          [-2.6, -41.5],
        ],
      ],
    ]);
    pointer(ctx, (heading + swing) * DEG, [
      [
        '#8b9297',
        [
          [0, -35],
          [3.3, -8],
          [2.9, 15.7],
          [-2.9, 15.7],
          [-3.3, -8],
        ],
      ],
      [
        '#1c1f21',
        [
          [0, -34],
          [0, 15],
          [-2.2, 15],
          [-2.6, -8],
        ],
      ],
      [
        '#050607',
        [
          [0, -34],
          [2.6, -8],
          [2.2, 15],
          [0, 15],
        ],
      ],
      [
        ink(1),
        [
          [0, -34],
          [1.2, -22],
          [-1.2, -22],
        ],
      ],
    ]);
  }
  drawReticle(ctx);
  drawReadout(ctx, 16, known ? drawnFigure(pc.toFixed(0), lang) : '---', 'pc');
  const [mass, unit] = massText(tonnes);
  drawReadout(ctx, 46, drawnFigure(mass, lang), unit);
  ctx.restore();
}
