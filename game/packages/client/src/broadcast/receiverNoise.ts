/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§6 | docs/DESIGN_SYSTEM_APP.md §14.15 | docs/MANUAL_PLAN.md §5/§10 | docs/OVERHAUL.md §O6.9 */
// receiverNoise.ts: deterministic CRT signal-lock overlay. All gradients live in unit space, so they survive resizing.
const PALETTE = [
  '164,156,120',
  '104,150,152',
  '108,146,108',
  '150,108,146',
  '156,98,92',
  '88,98,146',
] as const;
const STRIPS = 7,
  GRAINS = 28,
  ROLL_SECONDS = 0.5,
  SLOT_SECONDS = 9,
  RUN_SECONDS = 0.7;

interface Strip {
  paint: CanvasGradient;
  x: number;
  y: number;
  h: number;
  a: number;
}
interface Grain {
  x: number;
  y: number;
  len: number;
  v: number;
  a: number;
}
type Stops = readonly (readonly [offset: number, alpha: number])[];

/** Stateless integer hash mapped to [0, 1). */
function hash(seed: number, n: number): number {
  let x = Math.imul(seed ^ Math.imul(n + 1, 0x9e3779b1), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d);
  x = Math.imul(x ^ (x >>> 13), 0x297a2d39);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function smooth(x: number): number {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
}

function tint(g: CanvasGradient, rgb: string, stops: Stops): CanvasGradient {
  for (const [offset, alpha] of stops) g.addColorStop(offset, `rgba(${rgb},${alpha})`);
  return g;
}

/** `seed` should be an integer. `tick` is a pure function of time, so pausing and seeking are safe. */
export function receiverNoise(
  ctx: CanvasRenderingContext2D,
  seed: number,
): { tick(secondsFromTune: number, still: boolean): void } {
  const shade = tint(ctx.createRadialGradient(0, 0, 0.66, 0, 0, 1.42), '4,7,10', [
    [0, 0],
    [0.45, 0.14],
    [0.75, 0.36],
    [1, 0.66],
  ]);
  const glow = tint(ctx.createRadialGradient(0, 0, 0, 0, 0, 1.2), '150,205,210', [
    [0, 0],
    [0.38, 0],
    [0.68, 0.05],
    [1, 0],
  ]);
  const lip = tint(ctx.createLinearGradient(0, 0, 0, 1), '3,5,8', [
    [0, 0.3],
    [0.09, 0],
    [0.93, 0],
    [1, 0.18],
  ]);
  const purity = tint(
    ctx.createRadialGradient(0, 0, 0, 0, 0, 1),
    hash(seed, 1) < 0.5 ? '170,96,150' : '104,164,112',
    [
      [0, 0.06],
      [1, 0],
    ],
  );
  const streak = tint(ctx.createLinearGradient(0, 0, 1, 0), '214,222,216', [
    [0, 0],
    [0.5, 0.16],
    [1, 0],
  ]);
  const purityX = hash(seed, 2) < 0.5 ? 0.06 : 0.94;
  const purityY = 0.12 + hash(seed, 3) * 0.76;
  const firstColor = Math.floor(hash(seed, 4) * PALETTE.length);
  const dash: [number, number] = [1, 2];

  const strips = Array.from(
    { length: STRIPS },
    (_, i): Strip => ({
      paint: tint(
        ctx.createLinearGradient(0, 0, 1, 0),
        PALETTE[(i + firstColor) % PALETTE.length] ?? PALETTE[0],
        [
          [0, 0.26],
          [0.28, 0.104],
          [0.5, 0.031],
          [0.72, 0.104],
          [1, 0.26],
        ],
      ),
      x: (hash(seed, 20 + i) - 0.5) * 0.08,
      y: i / STRIPS,
      h: (0.6 + hash(seed, 40 + i) * 0.35) / STRIPS,
      a: Math.sin((Math.PI * (i + 0.5)) / STRIPS),
    }),
  );
  const grains = Array.from(
    { length: GRAINS },
    (_, i): Grain => ({
      x: hash(seed, 100 + i),
      y: hash(seed, 200 + i) * 1.4 - 0.2,
      len: 0.1 + hash(seed, 300 + i) * 0.22,
      v: (hash(seed, 400 + i) < 0.5 ? -1 : 1) * (0.35 + hash(seed, 500 + i) * 0.7),
      a: 0.5 + hash(seed, 600 + i) * 0.5,
    }),
  );

  function band(
    top: number,
    height: number,
    gain: number,
    count: number,
    t: number,
    w: number,
    px: number,
  ): void {
    for (let i = 0; i < STRIPS; i++) {
      const s = strips[i];
      if (!s) continue;
      ctx.setTransform(w, 0, 0, s.h * height, s.x * w, top + s.y * height);
      ctx.globalAlpha = gain * s.a;
      ctx.fillStyle = s.paint;
      ctx.fillRect(-0.1, 0, 1.2, 1); // Overscan hides the horizontal tear offset.
    }
    ctx.fillStyle = streak;
    for (let i = 0; i < count; i++) {
      const g = grains[i];
      if (!g) continue;
      const phase = g.x + g.v * t;
      const left = (phase - Math.floor(phase)) * (1 + g.len) - g.len; // Wraps fully off-screen.
      const fromCenter = Math.abs(2 * left + g.len - 1);
      ctx.setTransform(g.len * w, 0, 0, px, left * w, top + g.y * height);
      ctx.globalAlpha = Math.min(1, gain * g.a * (0.25 + 0.75 * fromCenter));
      ctx.fillRect(0, 0, 1, 1);
    }
  }

  function interference(t: number, w: number, h: number, px: number): void {
    if (t < ROLL_SECONDS) {
      const p = t / ROLL_SECONDS,
        height = h * 0.34;
      const top = (h + height) * (1 - (1 - p) * (1 - p)) - height;
      band(top, height, smooth(p / 0.12) * (1 - smooth((p - 0.6) / 0.4)), GRAINS, t, w, px);
      return;
    }
    const slot = Math.floor(t / SLOT_SECONDS);
    const q = (t - slot * SLOT_SECONDS - 3 - hash(seed, 1000 + slot * 2) * 4) / RUN_SECONDS;
    if (q <= 0 || q >= 1) return;
    const swell = Math.sin(Math.PI * q);
    const top = h * (0.58 + hash(seed, 1001 + slot * 2) * 0.27 - 0.06 * q);
    band(top, h * 0.07, 0.4 * swell * swell, 10, t, w, px);
  }

  return {
    tick(secondsFromTune: number, still: boolean): void {
      const w = ctx.canvas.width,
        h = ctx.canvas.height;
      if (w <= 0 || h <= 0) return;
      const scale = Math.min(w / 384, h / 280);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.shadowColor = 'transparent';
      ctx.clearRect(0, 0, w, h);
      if (!still && secondsFromTune > 0 && Number.isFinite(secondsFromTune)) {
        interference(secondsFromTune, w, h, Math.max(1, scale));
      }
      ctx.globalAlpha = 1;
      ctx.setTransform(w * 0.3, 0, 0, h * 0.34, w * purityX, h * purityY);
      ctx.fillStyle = purity;
      ctx.fillRect(-1, -1, 2, 2);
      // One very wide dashed vertical stroke draws every scan line at once.
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      dash[0] = Math.max(1, Math.round(scale));
      dash[1] = Math.max(1, Math.round(scale * 3) - dash[0]);
      ctx.setLineDash(dash);
      ctx.lineDashOffset = 0;
      ctx.lineCap = 'butt';
      ctx.lineWidth = w;
      ctx.strokeStyle = 'rgba(6,10,12,0.09)';
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.stroke();
      ctx.setTransform(w / 2, 0, 0, h / 2, w / 2, h / 2);
      ctx.fillStyle = glow;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.fillStyle = shade;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.setTransform(w, 0, 0, h, 0, 0);
      ctx.fillStyle = lip;
      ctx.fillRect(0, 0, 1, 1);
      ctx.restore();
    },
  };
}
