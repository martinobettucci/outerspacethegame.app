/** @spec docs/BACKLOG.md#O2-20 | docs/FLIGHT.md §18 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §5 | docs/DESIGN_SYSTEM_APP.md §14.35 | docs/DAT.md §14.17 | docs/MANUAL_PLAN.md §10.14 | docs/AUDIO_PLAN.md §10 */
/**
 * Solar collector scope: a smoked-glass phosphor instrument drawn on a 2D canvas.
 *
 * The caller owns the canvas: it scales for pixel density, clears, and calls `drawFlux` per frame.
 * Everything shown derives from `Flux`; the spectrum is a stylised signature of the tint whose
 * height follows the intake. Nothing here estimates the star's reserves or its future.
 */
export type Flux = {
  collecting: boolean;
  /** Reduced motion: the picture no longer depends on time. */
  still: boolean;
  flare: boolean;
  tint: 'cold' | 'hot' | 'gas';
  /** Intake, in any non-negative unit; it is compressed logarithmically. */
  rate: number;
  capacity: number;
  /** Same unit as `capacity`. */
  level: number;
  /** Normalised, 0 (cool) to 1 (limit). */
  heat: number;
};

export interface FluxState {
  /** Collecting with a real, positive intake. */
  readonly live: boolean;
  readonly sweeping: boolean;
  readonly flare: boolean;
  readonly tint: Flux['tint'];
  /** Compressed intake, 0..1. */
  readonly intake: number;
  /** Sweep passes per second. */
  readonly speed: number;
  /** Sweep position, 0..1. */
  readonly phase: number;
  /** Beam gain including flicker, 0..1. */
  readonly gain: number;
  /** False when level or capacity cannot be read: the indicator is then withheld. */
  readonly gauged: boolean;
  readonly fill: number;
  readonly heat: number;
}

type Ctx = CanvasRenderingContext2D;
type SpectralLine = { readonly at: number; readonly width: number; readonly power: number };

const line = (at: number, width: number, power: number): SpectralLine => ({ at, width, power });
const LINES: Readonly<Record<Flux['tint'], readonly SpectralLine[]>> = {
  cold: [
    line(0.12, 0.022, 0.4),
    line(0.29, 0.03, 0.75),
    line(0.47, 0.024, 0.5),
    line(0.66, 0.036, 1),
    line(0.86, 0.022, 0.35),
  ],
  hot: [
    line(0.1, 0.026, 0.55),
    line(0.24, 0.036, 1),
    line(0.42, 0.028, 0.7),
    line(0.61, 0.024, 0.45),
    line(0.82, 0.03, 0.6),
  ],
  gas: [
    line(0.16, 0.034, 0.6),
    line(0.35, 0.022, 0.4),
    line(0.51, 0.038, 1),
    line(0.7, 0.026, 0.65),
    line(0.88, 0.024, 0.3),
  ],
};

const SHADES = 32;
/** Alpha ramps are built once so that frames never format colour strings. */
const ramp = (rgb: string): readonly string[] =>
  Array.from({ length: SHADES + 1 }, (_, i) => `rgba(${rgb},${(i / SHADES).toFixed(3)})`);
const ICE = ramp('132,224,230');
const HONEY = ramp('240,194,108');
const INK: Readonly<Record<Flux['tint'], readonly string[]>> = {
  cold: ICE,
  hot: HONEY,
  gas: ramp('150,222,186'),
};
const YELLOW = '#f4d060';
const AMBER = '#f2943a';
const CREST = '#fff1cf';
const GLASS = '#071825';
const ETCH = '#020a11';

const SOLID: number[] = [];
const TAU = Math.PI * 2;
const SAMPLES = 120;
const INK_STOPS = 24;
const HEAT_MARKS = 6;
const HEAT_DANGER = 4;

const finite = (v: number): number => (Number.isFinite(v) ? v : 0);
const clamp01 = (v: number): number => (v > 0 ? Math.min(v, 1) : 0);
const wrap01 = (v: number): number => {
  const r = v - Math.floor(v);
  return r < 1 ? r : 0;
};
const snap = (v: number): number => Math.round(v) + 0.5;
const shade = (colours: readonly string[], alpha: number): string =>
  colours[Math.round(clamp01(alpha) * SHADES)] ?? 'transparent';

/** Pure reading of the instrument at time `t` (seconds, any sign or magnitude). */
export function fluxState(t: number, input: Flux): FluxState {
  const seconds = finite(t);
  const rate = Math.max(0, finite(input.rate));
  const live = input.collecting && rate > 0;
  const sweeping = live && !input.still;
  const decades = Math.log1p(rate) / Math.LN10;
  const intake = live ? decades / (1 + decades) : 0;
  // Steps of 0.02 Hz: an insignificant change of rate must not make the sweep jump.
  const speed = sweeping ? Math.round((0.12 + 0.48 * intake) * 50) / 50 : 0;
  // At most 4 % deep and under 3 Hz; both tones close exactly over the 10 s wrap.
  const s = (seconds % 10) * TAU;
  const flicker = sweeping ? 1 - 0.02 * (1 + 0.6 * Math.sin(1.3 * s) + 0.4 * Math.sin(2.1 * s)) : 1;
  const gauged = Number.isFinite(input.level) && Number.isFinite(input.capacity) && input.capacity > 0;
  return {
    live,
    sweeping,
    flare: input.flare,
    tint: input.tint,
    intake,
    speed,
    phase: sweeping ? wrap01(seconds * speed) : 0,
    gain: live ? clamp01((0.42 + 0.38 * intake + (input.flare ? 0.2 : 0)) * flicker) : 0,
    gauged,
    fill: gauged ? clamp01(input.level / input.capacity) : 0,
    heat: clamp01(finite(input.heat)),
  };
}

/** Beam height at `x` (0..1 across the scope), always within 0..1 and flat when idle. */
export function sampleFlux(x: number, state: FluxState): number {
  if (!state.live) return 0;
  const u = clamp01(x);
  const spread = state.flare ? 1.35 : 1;
  let sum = 0.04;
  for (const l of LINES[state.tint]) {
    const d = (u - l.at) / (l.width * spread);
    sum += l.power * Math.exp(-d * d);
  }
  return clamp01(state.gain * (1 - Math.exp(-2 * sum)));
}

/** Phosphor brightness at `x`: 1 under the beam, decaying behind it; uniform without a sweep. */
export function phosphorGlow(x: number, state: FluxState): number {
  if (!state.live) return 0.25;
  if (!state.sweeping) return 0.8;
  return clamp01(0.12 + 0.88 * Math.exp(-3 * wrap01(state.phase - clamp01(x))));
}

export function drawFlux(ctx: Ctx, width: number, height: number, t: number, input: Flux): void {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 64 || height < 48) return;
  const state = fluxState(t, input);
  const strip = Math.round(height * 0.2);
  const x = 6;
  const y = 6;
  const w = width - 28;
  const h = height - 16 - strip;

  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.shadowColor = 'transparent';
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1;
  ctx.setLineDash(SOLID);
  panel(ctx, 0.5, 0.5, width - 1, height - 1, 7);
  ctx.clip();
  ctx.fillStyle = GLASS;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  panel(ctx, x, y, w, h, 4);
  ctx.clip();
  ctx.fillStyle = '#04111b';
  ctx.fillRect(x, y, w, h);
  drawGraticule(ctx, x, y, w, h);
  drawBeam(ctx, x, y, w, h, state);
  ctx.restore();

  drawHeat(ctx, x + w + 9, y, h, state.heat);
  drawEmitter(ctx, x + 8, y + h + 4 + strip / 2, strip * 0.21, state);
  drawHeadroom(ctx, x + 24, width - 14, y + h + 4, strip, state);

  // Smoked glass: one oblique reflection, then the bezels.
  ctx.fillStyle = 'rgba(196,236,240,0.028)';
  ctx.beginPath();
  ctx.moveTo(width * 0.08, 0);
  ctx.lineTo(width * 0.36, 0);
  ctx.lineTo(width * 0.2, height);
  ctx.lineTo(width * -0.08, height);
  ctx.fill();
  panel(ctx, x - 0.5, y - 0.5, w + 1, h + 1, 4);
  ctx.strokeStyle = shade(ICE, 0.22);
  ctx.stroke();
  panel(ctx, 0.5, 0.5, width - 1, height - 1, 7);
  ctx.strokeStyle = shade(ICE, 0.3);
  ctx.stroke();
  ctx.restore();
}

function panel(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawGraticule(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  ctx.beginPath();
  for (let i = 1; i < 10; i++) {
    const gx = snap(x + (w * i) / 10);
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
  }
  for (let i = 1; i < 4; i++) {
    const gy = snap(y + (h * i) / 4);
    ctx.moveTo(x, gy);
    ctx.lineTo(x + w, gy);
  }
  ctx.strokeStyle = shade(ICE, 0.07);
  ctx.stroke();

  // Each tick is cut twice, shadow then lit edge, to read as engraved.
  for (let cut = 1; cut >= 0; cut--) {
    ctx.beginPath();
    for (let i = 1; i < 40; i++) {
      const tx = snap(x + (w * i) / 40) + cut;
      const len = i % 20 === 0 ? 7 : i % 4 === 0 ? 4.5 : 2;
      ctx.moveTo(tx, y + h);
      ctx.lineTo(tx, y + h - len);
      ctx.moveTo(tx, y);
      ctx.lineTo(tx, y + len * 0.6);
    }
    for (let i = 1; i < 8; i++) {
      const ty = snap(y + (h * i) / 8) + cut;
      const len = i % 2 === 0 ? 5 : 2.5;
      ctx.moveTo(x, ty);
      ctx.lineTo(x + len, ty);
      ctx.moveTo(x + w, ty);
      ctx.lineTo(x + w - len, ty);
    }
    ctx.strokeStyle = cut ? ETCH : shade(ICE, 0.38);
    ctx.stroke();
  }

  // Aiming notches on the optical axis.
  const cx = snap(x + w / 2);
  ctx.beginPath();
  ctx.moveTo(cx - 3.5, y);
  ctx.lineTo(cx + 3.5, y);
  ctx.lineTo(cx, y + 5);
  ctx.closePath();
  ctx.moveTo(cx - 3.5, y + h);
  ctx.lineTo(cx + 3.5, y + h);
  ctx.lineTo(cx, y + h - 5);
  ctx.closePath();
  ctx.fillStyle = shade(HONEY, 0.6);
  ctx.fill();
}

function drawBeam(ctx: Ctx, x: number, y: number, w: number, h: number, state: FluxState): void {
  const base = y + h - 6;
  const span = h - 12;
  const colours = INK[state.tint];
  const solid = shade(colours, 1);
  ctx.globalCompositeOperation = 'lighter';

  if (state.live) {
    const bloom = ctx.createRadialGradient(x + w / 2, base, 0, x + w / 2, base, w * 0.6);
    bloom.addColorStop(0, shade(colours, 0.24 * state.gain));
    bloom.addColorStop(1, shade(colours, 0));
    ctx.fillStyle = bloom;
    ctx.fillRect(x, y, w, h);

    for (const l of LINES[state.tint]) {
      const cx = x + l.at * w;
      const thick = Math.max(2, l.width * w * 0.6);
      const tall = span * sampleFlux(l.at, state);
      const glow = phosphorGlow(l.at, state) * (0.4 + 0.6 * state.gain);
      ctx.fillStyle = solid;
      ctx.globalAlpha = 0.07 * glow;
      ctx.fillRect(cx - thick * 1.8, base - tall, thick * 3.6, tall);
      ctx.globalAlpha = 0.15 * glow;
      ctx.fillRect(cx - thick, base - tall, thick * 2, tall);
      ctx.globalAlpha = 0.4 * glow;
      ctx.fillRect(cx - thick / 2, base - tall, thick, tall);
      if (state.flare) {
        ctx.fillStyle = CREST;
        ctx.globalAlpha = 0.75 * glow;
        ctx.fillRect(cx - thick / 2, base - tall - 1, thick, 1.5);
      }
    }
  }

  // One gradient carries the whole decay, so the trace needs a single path.
  const ink = ctx.createLinearGradient(x, 0, x + w, 0);
  for (let i = 0; i <= INK_STOPS; i++) {
    ink.addColorStop(i / INK_STOPS, shade(colours, phosphorGlow(i / INK_STOPS, state)));
  }
  if (state.sweeping) {
    ink.addColorStop(state.phase, solid);
    ink.addColorStop(Math.min(1, state.phase + 0.003), shade(colours, 0.16));
  }
  ctx.beginPath();
  ctx.moveTo(x, base - span * sampleFlux(0, state));
  for (let i = 1; i <= SAMPLES; i++) {
    const u = i / SAMPLES;
    ctx.lineTo(x + u * w, base - span * sampleFlux(u, state));
  }
  ctx.strokeStyle = ink;
  ctx.lineWidth = 7;
  ctx.globalAlpha = 0.08;
  ctx.stroke();
  ctx.lineWidth = 3.4;
  ctx.globalAlpha = 0.2;
  ctx.stroke();
  ctx.lineWidth = 1.3;
  ctx.globalAlpha = 0.95;
  ctx.stroke();
  ctx.lineWidth = 1;

  if (state.sweeping) {
    const sx = x + state.phase * w;
    const tail = w * 0.14;
    const veil = ctx.createLinearGradient(sx - tail, 0, sx, 0);
    veil.addColorStop(0, shade(colours, 0));
    veil.addColorStop(1, shade(colours, 0.2));
    ctx.globalAlpha = 1;
    ctx.fillStyle = veil;
    ctx.fillRect(sx - tail, y, tail, h);
    ctx.fillStyle = solid;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(sx - 0.5, y, 1, h);
    const sy = base - span * sampleFlux(state.phase, state);
    ctx.globalAlpha = 0.22;
    disc(ctx, sx, sy, 4.5);
    ctx.fillStyle = CREST;
    ctx.globalAlpha = 0.95;
    disc(ctx, sx, sy, 1.6);
  }

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.beginPath();
  for (let row = y + 1; row < y + h; row += 3) ctx.rect(x, row, w, 1);
  ctx.fillStyle = 'rgba(2,9,15,0.24)';
  ctx.fill();
}

function disc(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/** Rising marks: yellow bars, then amber triangles, so shape and count carry the warning too. */
function drawHeat(ctx: Ctx, cx: number, y: number, h: number, heat: number): void {
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) {
    const wx = cx + i * 3;
    ctx.moveTo(wx, y + 7);
    ctx.bezierCurveTo(wx - 2.2, y + 5, wx + 2.2, y + 3, wx, y + 1);
  }
  ctx.strokeStyle = heat > 0 ? YELLOW : shade(ICE, 1);
  ctx.globalAlpha = 0.4 + 0.5 * heat;
  ctx.stroke();

  const step = (h - 10) / HEAT_MARKS;
  for (let i = 0; i < HEAT_MARKS; i++) {
    const my = y + h - step * (i + 0.5);
    const danger = i >= HEAT_DANGER;
    ctx.beginPath();
    if (danger) {
      ctx.moveTo(cx - 4, my + 2);
      ctx.lineTo(cx + 4, my + 2);
      ctx.lineTo(cx, my - 2.4);
      ctx.closePath();
    } else {
      ctx.rect(cx - 4, my - 1, 8, 2);
    }
    ctx.fillStyle = shade(ICE, 1);
    ctx.globalAlpha = 0.17;
    ctx.fill();
    const lit = clamp01(heat * HEAT_MARKS - i);
    if (lit > 0) {
      ctx.fillStyle = danger ? AMBER : YELLOW;
      ctx.globalAlpha = 0.25 + 0.7 * lit;
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

/** Star pictogram: radiant when collecting, hollow with pause bars when stopped, arced on a flare. */
function drawEmitter(ctx: Ctx, cx: number, cy: number, r: number, state: FluxState): void {
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = state.live ? shade(HONEY, 0.95) : shade(ICE, 0.6);
  ctx.fillStyle = ctx.strokeStyle;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  if (state.live) {
    for (let i = 0; i < 8; i++) {
      const c = Math.cos((i * TAU) / 8);
      const s = Math.sin((i * TAU) / 8);
      ctx.moveTo(cx + c * r * 1.4, cy + s * r * 1.4);
      ctx.lineTo(cx + c * r * 1.9, cy + s * r * 1.9);
    }
  }
  ctx.stroke();
  if (state.live) {
    disc(ctx, cx, cy, r * 0.55);
  } else {
    ctx.fillRect(cx - r * 0.45, cy - r * 0.5, r * 0.3, r);
    ctx.fillRect(cx + r * 0.15, cy - r * 0.5, r * 0.3, r);
  }
  if (state.flare) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * 2.3, -1.3, -0.25);
    ctx.strokeStyle = AMBER;
    ctx.stroke();
  }
  ctx.lineWidth = 1;
}

/** Stored length to the left of the roller, headroom to its right. */
function drawHeadroom(
  ctx: Ctx,
  left: number,
  right: number,
  y: number,
  h: number,
  state: FluxState,
): void {
  const track = right - left;
  const axis = Math.round(y + h - 4);
  for (let cut = 1; cut >= 0; cut--) {
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const tx = snap(left + (track * i) / 20) + cut;
      ctx.moveTo(tx, axis - 1);
      ctx.lineTo(tx, axis - 1 - (i % 10 === 0 ? 7 : i % 5 === 0 ? 5 : 2.5));
    }
    ctx.strokeStyle = cut ? ETCH : shade(ICE, 0.5);
    ctx.stroke();
  }
  ctx.fillStyle = shade(ICE, 0.28);
  ctx.fillRect(left, axis, track, 1);
  if (!state.gauged) return;

  const px = left + track * state.fill;
  ctx.fillStyle = shade(HONEY, 0.85);
  ctx.fillRect(left, axis - 0.5, px - left, 2);
  panel(ctx, px - 5, y + 1, 10, h - 2, 2);
  ctx.fillStyle = '#12313f';
  ctx.fill();
  ctx.strokeStyle = shade(ICE, 0.75);
  ctx.stroke();

  // Knurling foreshortened as on a drum: it turns only when the level moves.
  const turn = (track * state.fill) / 14;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const kx = px - 4 * Math.cos(Math.PI * wrap01(i / 5 + turn));
    ctx.moveTo(kx, y + 3);
    ctx.lineTo(kx, y + h - 3);
  }
  ctx.strokeStyle = shade(ICE, 0.28);
  ctx.stroke();
  ctx.fillStyle = shade(HONEY, 1);
  ctx.fillRect(px - 0.6, y + 1, 1.2, h - 2);
}
