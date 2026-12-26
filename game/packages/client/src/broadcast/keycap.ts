/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
type Light = 'green' | 'amber' | 'white';
type Pen = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type RGB = readonly [number, number, number];
type Stops = readonly (readonly [number, string])[];

const TAU = Math.PI * 2;
const KEY = TAU * 0.625; // key-light azimuth: upper left (canvas y points down)
const TINT: Readonly<Record<Light, RGB>> = {
  green: [64, 240, 176],
  amber: [255, 170, 40],
  white: [236, 244, 255],
};
// Studio reflected in chrome: warm fresnel key, cool kicker opposite, navy console between.
const CHROME: Stops = [
  [0, '#3a4763'],
  [0.07, '#8fa3c4'],
  [0.125, '#dfe9fa'],
  [0.18, '#6d7b96'],
  [0.3, '#1a2438'],
  [0.42, '#4a5672'],
  [0.54, '#a9b0bb'],
  [0.6, '#fff3dc'],
  [0.625, '#ffffff'],
  [0.66, '#ffeccb'],
  [0.74, '#8a909c'],
  [0.86, '#273249'],
  [1, '#3a4763'],
];

function rgba([r, g, b]: RGB, alpha: number, whiten = 0): string {
  const mix = (v: number): number => Math.round(v + (255 - v) * whiten);
  return `rgba(${mix(r)},${mix(g)},${mix(b)},${alpha})`;
}
function withStops(gradient: CanvasGradient, stops: Stops): CanvasGradient {
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  return gradient;
}
function radial(p: Pen, x: number, y: number, r0: number, r1: number, stops: Stops): CanvasGradient {
  return withStops(p.createRadialGradient(x, y, r0, x, y, r1), stops);
}
function chrome(p: Pen, turn: number): CanvasGradient {
  return withStops(p.createConicGradient(turn, 0, 0), CHROME);
}
function disc(p: Pen, r: number, fill: string | CanvasGradient): void {
  p.fillStyle = fill;
  p.beginPath();
  p.arc(0, 0, r, 0, TAU);
  p.fill();
}
function annulus(p: Pen, inner: number, outer: number): void {
  p.beginPath();
  p.arc(0, 0, outer, 0, TAU);
  p.arc(0, 0, inner, 0, TAU, true);
}
function ring(p: Pen, inner: number, outer: number, fill: string | CanvasGradient): void {
  p.fillStyle = fill;
  annulus(p, inner, outer);
  p.fill();
}
function sheen(p: Pen, r: number, spread: number, width: number, style: string): void {
  p.strokeStyle = style;
  p.lineWidth = width;
  p.beginPath();
  p.arc(0, 0, r, KEY - spread, KEY + spread);
  p.stroke();
}
function glint(normal: number, floor: number, gain: number, power: number): string {
  const alpha = floor + gain * Math.max(0, Math.cos(normal - KEY)) ** power;
  return `rgba(255,246,228,${alpha.toFixed(3)})`;
}
function knurl(p: Pen, px: number): void {
  const teeth = Math.max(16, Math.min(96, Math.floor((TAU * 0.8 * px) / 6))); // pitch >= 3 px
  const pitch = TAU / teeth;
  p.lineCap = 'butt';
  p.lineWidth = 0.8 * pitch * 0.3;
  const spoke = (t: number, style: string): void => {
    p.strokeStyle = style;
    p.beginPath();
    p.moveTo(Math.cos(t) * 0.76, Math.sin(t) * 0.76);
    p.lineTo(Math.cos(t) * 0.85, Math.sin(t) * 0.85);
    p.stroke();
  };
  for (let i = 0; i < teeth; i++) {
    const t = i * pitch;
    spoke(t, 'rgba(3,7,16,0.8)');
    spoke(t + pitch * 0.33, glint(t - 0.9, 0.08, 0.87, 8)); // the two flanks of each tooth
    spoke(t + pitch * 0.67, glint(t + 0.9, 0.08, 0.87, 8));
  }
}
function scratches(p: Pen, px: number): void {
  let seed = 0x5eed; // local and constant: every redraw shows the same wear
  const rnd = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647;
  p.save();
  annulus(p, 0.65, 0.735);
  p.clip();
  p.lineWidth = Math.max(0.003, 1 / px);
  for (let i = 0; i < Math.min(90, px >> 1); i++) {
    const t = rnd() * TAU,
      r = 0.655 + 0.075 * rnd(),
      length = 0.08 + 0.5 * rnd() ** 2;
    const x = Math.cos(t) * r,
      y = Math.sin(t) * r,
      dir = rnd() * TAU,
      stray = i % 5 === 0;
    const facing = Math.abs(stray ? Math.sin(dir - KEY) : Math.cos(t - KEY)); // groove normal vs key
    const lit = `rgba(255,248,235,${(0.08 + 0.6 * facing ** 6).toFixed(3)})`;
    for (const [offset, style] of [
      [0.005, 'rgba(4,8,18,0.35)'],
      [0, lit],
    ] as const) {
      p.strokeStyle = style;
      p.beginPath();
      if (stray) {
        p.moveTo(x + offset, y + offset);
        p.lineTo(x + offset + Math.cos(dir) * 0.07, y + offset + Math.sin(dir) * 0.07);
      } else p.arc(offset, offset, r, t - length / 2, t + length / 2);
      p.stroke();
    }
  }
  p.restore();
}
function symbol(p: Pen, x: number, y: number, width: number, style: string): void {
  p.strokeStyle = style;
  p.lineWidth = width;
  p.lineCap = 'round';
  p.beginPath();
  p.arc(x, y, 0.36, 0.7 - TAU / 4, TAU * 0.75 - 0.7);
  p.moveTo(x, y - 0.46);
  p.lineTo(x, y - 0.06);
  p.stroke();
}
function paint(p: Pen, size: number, px: number, on: boolean, held: boolean, light: Light): void {
  const tint = TINT[light],
    travel = held ? 0.965 : 1,
    lift = held ? 0.015 : 0.045;
  const w = px < 48 ? 0.13 : 0.1,
    clear = 'rgba(0,0,0,0)';
  p.save();
  p.scale(size / 2, size / 2); // unit space: button radius = 1
  p.translate(1, 1);
  disc(
    p,
    0.99,
    withStops(p.createLinearGradient(-0.7, -0.7, 0.7, 0.7), [
      [0, '#060d1d'],
      [0.5, '#16294d'],
      [1, '#5b7db8'],
    ]),
  ); // countersunk navy console seat
  disc(
    p,
    0.95,
    radial(p, 0, 0, 0.84, 0.95, [
      [0, '#050607'],
      [0.55, '#2b2f35'],
      [1, '#08090b'],
    ]),
  );
  sheen(p, 0.905, 0.6, 0.025, 'rgba(255,244,225,0.16)'); // matte rubber gasket
  disc(
    p,
    0.95,
    radial(p, lift, lift, 0.86 * travel - 0.06, 0.86 * travel + lift * 1.6, [
      [0, 'rgba(0,0,0,0.9)'],
      [1, clear],
    ]),
  ); // cap shadow: tighter as the cap sinks
  p.scale(travel, travel);
  disc(p, 0.86, chrome(p, 0));
  knurl(p, px);
  ring(p, 0.735, 0.755, 'rgba(4,8,18,0.75)');
  ring(p, 0.65, 0.735, chrome(p, 0.35));
  scratches(p, px);
  ring(p, 0.62, 0.65, chrome(p, Math.PI)); // inward chamfer reflects the opposite side
  if (held)
    disc(
      p,
      0.86,
      radial(p, 0.12, 0.12, 0.62, 1.03, [
        [0, clear],
        [1, 'rgba(0,0,0,0.8)'],
      ]),
    );
  disc(
    p,
    0.62,
    radial(p, -0.12, -0.16, 0, 0.8, [
      [0, '#1b2430'],
      [1, '#0b0f16'],
    ]),
  ); // enamel
  disc(
    p,
    0.62,
    radial(p, 0.07, 0.07, 0.4, 0.72, [
      [0, clear],
      [1, 'rgba(0,0,0,0.85)'],
    ]),
  );
  sheen(p, 0.55, 0.5, 0.035, 'rgba(255,246,230,0.3)');
  if (on) {
    disc(
      p,
      0.62,
      radial(p, 0, 0, 0, 0.62, [
        [0, rgba(tint, 0.22)],
        [1, rgba(tint, 0)],
      ]),
    );
    ring(p, 0.62, 0.65, rgba(tint, 0.4));
    symbol(p, 0, 0, w + 0.16, rgba(tint, 0.1));
    symbol(p, 0, 0, w + 0.07, rgba(tint, 0.16));
  }
  symbol(p, 0.016, 0.02, w, 'rgba(214,228,255,0.25)'); // engraving: lit far lip, shaded near lip
  symbol(p, -0.016, -0.02, w, 'rgba(0,0,0,0.75)');
  symbol(p, 0, 0, w, on ? rgba(tint, 1, 0.2) : 'rgb(142,152,159)');
  symbol(p, 0, 0, w * 0.42, on ? rgba(tint, 0.75, 0.85) : 'rgba(190,200,206,0.35)');
  p.restore();
}
function layer(size: number): OffscreenCanvasRenderingContext2D | null {
  return typeof OffscreenCanvas === 'undefined' ? null : new OffscreenCanvas(size, size).getContext('2d');
}
/** Draws the button in the box (0,0)-(diameter,diameter); pixels outside the circle are untouched. */
export function keycap(
  ctx: CanvasRenderingContext2D,
  diameter: number,
  on: boolean,
  held: boolean,
  light: 'green' | 'amber' | 'white',
): void {
  if (!Number.isFinite(diameter) || diameter <= 0) return;
  const m = ctx.getTransform();
  const px = Math.max(1, Math.round(diameter * Math.hypot(m.a, m.b))); // real device pixels
  const factor = px <= 128 ? 4 : 2;
  const big = px <= 1024 ? layer(px * factor) : null;
  ctx.save();
  if (big) {
    paint(big, px * factor, px, on, held, light);
    const half = factor === 4 ? layer(px * 2) : null; // exact halvings avoid bilinear aliasing
    half?.drawImage(big.canvas, 0, 0, px * 2, px * 2);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage((half ?? big).canvas, 0, 0, diameter, diameter);
  } else paint(ctx, diameter, px, on, held, light);
  ctx.restore();
}
