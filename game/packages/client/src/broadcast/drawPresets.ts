/** @spec docs/BACKLOG.md#O1-55 | docs/BOURSE.md §9 | docs/BROADCAST.md §§7.2/7.4 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
// drawPresets.ts
type Point = readonly [x: number, y: number];
type Stop = readonly [offset: number, color: string];
type Digit = 1 | 2 | 3;
type Ctx = CanvasRenderingContext2D;

const DIGITS: readonly Digit[] = [1, 2, 3];
const CELL = 44;
export const PRESET_WIDTH = CELL * DIGITS.length;
const HEIGHT = 42;
const GOLD: readonly Stop[] = [
  [0, '#6e4a12'],
  [0.5, '#b98a35'],
  [1, '#f0cd7a'],
];
const GOLD_HOVER: readonly Stop[] = [
  [0, '#9a6d22'],
  [0.5, '#e0b050'],
  [1, '#ffe9ad'],
];
const GOLD_EDGE: readonly Stop[] = [
  [0, '#fff0bd'],
  [0.45, '#d5a548'],
  [1, '#76501a'],
];

function linear(ctx: Ctx, from: Point, to: Point, stops: readonly Stop[]): CanvasGradient {
  const gradient = ctx.createLinearGradient(from[0], from[1], to[0], to[1]);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  return gradient;
}

function roundedRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function facet(ctx: Ctx, color: string, points: readonly Point[]): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

/** Centerline numerals, 15 px tall, centered on the origin. */
function strokeDigit(ctx: Ctx, digit: Digit, offset: Point, width: number, color: string): void {
  ctx.save();
  ctx.translate(22 + offset[0], 20 + offset[1]);
  ctx.beginPath();
  if (digit === 1) {
    ctx.moveTo(-3.2, -4.6);
    ctx.lineTo(0.5, -7.5);
    ctx.lineTo(0.5, 7.5);
    ctx.moveTo(-3.2, 7.5);
    ctx.lineTo(4.2, 7.5);
  } else if (digit === 2) {
    // The end angle makes the diagonal exactly tangent to the bowl.
    ctx.arc(0, -3.3, 4.2, 1.05 * Math.PI, 3 * Math.PI - 2 * Math.atan(10.8 / 4.2));
    ctx.lineTo(-4.2, 7.5);
    ctx.lineTo(4.2, 7.5);
  } else {
    ctx.arc(0, -3.9, 3.6, 1.15 * Math.PI, 2.5 * Math.PI);
    ctx.arc(0, 3.6, 3.9, 1.5 * Math.PI, 2.85 * Math.PI);
  }
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.restore();
}

function drawKey(ctx: Ctx, digit: Digit, active: boolean, held: boolean, hover: boolean): void {
  const travel = held ? 3 : active ? 2 : 0;
  const pressed = travel > 0;

  roundedRect(ctx, 1, 1, 42, 40, 5);
  ctx.fillStyle = linear(ctx, [1, 1], [43, 41], hover ? GOLD_HOVER : GOLD);
  ctx.fill();
  roundedRect(ctx, 1.5, 1.5, 41, 39, 4.5);
  ctx.lineWidth = 1;
  ctx.strokeStyle = linear(ctx, [1, 1], [43, 41], GOLD_EDGE);
  ctx.stroke();

  // Fixed well, then the skirt that shortens as the cap sinks.
  roundedRect(ctx, 3, 3, 38, 36, 3);
  ctx.fillStyle = active ? '#743807' : '#050607';
  ctx.fill();
  roundedRect(ctx, 4, 4 + travel, 36, 35 - travel, 3);
  ctx.fillStyle = '#0b0c0e';
  ctx.fill();

  ctx.save();
  ctx.translate(0, travel);
  roundedRect(ctx, 4, 4, 36, 32, 3);
  ctx.clip();
  ctx.fillStyle = '#24272b';
  ctx.fillRect(4, 4, 36, 32);
  facet(ctx, pressed ? '#3a3e44' : '#858c95', [
    [4, 4],
    [40, 4],
    [36, 8],
    [8, 8],
  ]);
  facet(ctx, '#4b5057', [
    [4, 4],
    [8, 8],
    [8, 32],
    [4, 36],
  ]);
  facet(ctx, '#25282c', [
    [40, 4],
    [40, 36],
    [36, 32],
    [36, 8],
  ]);
  facet(ctx, pressed ? '#444950' : '#111316', [
    [4, 36],
    [8, 32],
    [36, 32],
    [40, 36],
  ]);
  ctx.fillStyle = linear(
    ctx,
    [8, 8],
    [36, 32],
    [
      [0, '#2e3237'],
      [0.5, '#22252a'],
      [1, '#17191c'],
    ],
  );
  ctx.fillRect(8, 8, 28, 24);

  ctx.beginPath();
  for (let y = 9.5; y < 32; y += 2) {
    ctx.moveTo(8, y);
    ctx.lineTo(36, y);
  }
  ctx.lineWidth = 0.5;
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.stroke();

  if (pressed) {
    ctx.fillStyle = linear(
      ctx,
      [0, 4],
      [0, 15],
      [
        [0, 'rgba(0,0,0,0.65)'],
        [1, 'rgba(0,0,0,0)'],
      ],
    );
    ctx.fillRect(4, 4, 36, 11);
  }
  if (hover) {
    ctx.fillStyle = 'rgba(255,226,170,0.1)';
    ctx.fillRect(4, 4, 36, 32);
  }
  if (active) {
    const bloom = ctx.createRadialGradient(22, 20, 1, 22, 20, 19);
    bloom.addColorStop(0, 'rgba(255,150,30,0.45)');
    bloom.addColorStop(1, 'rgba(255,110,0,0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(4, 4, 36, 32);
    strokeDigit(ctx, digit, [0, 0], 8, 'rgba(255,140,20,0.14)');
    strokeDigit(ctx, digit, [0, 0], 5.5, 'rgba(255,155,30,0.24)');
  }
  strokeDigit(ctx, digit, [0.7, 0.8], 3, 'rgba(0,0,0,0.85)');
  strokeDigit(ctx, digit, [-0.6, -0.7], 3, 'rgba(255,240,215,0.3)');
  strokeDigit(ctx, digit, [0, 0], 2.7, active ? '#ffb02e' : held ? '#d98a2b' : '#b47324');
  if (active) strokeDigit(ctx, digit, [0, 0], 1.1, '#fff2c4');
  ctx.restore();
}

/** Draws the full 132x42 bank. Key arguments are 1..3; 0 means none. */
export function drawPresets(
  ctx: CanvasRenderingContext2D,
  active: number,
  held: number,
  hover: number,
): void {
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.filter = 'none';
  ctx.shadowColor = 'transparent';
  ctx.setLineDash([]);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.fillStyle = '#08090b';
  ctx.fillRect(0, 0, PRESET_WIDTH, HEIGHT);
  for (const digit of DIGITS) {
    ctx.save();
    ctx.translate((digit - 1) * CELL, 0);
    drawKey(ctx, digit, active === digit, held === digit, hover === digit);
    ctx.restore();
  }
  ctx.restore();
}
