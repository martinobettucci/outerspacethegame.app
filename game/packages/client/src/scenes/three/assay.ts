/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
/**
 * Crystal assay: an illuminated analog instrument drawn on a 2D canvas.
 *
 * It shows a six-hour crystal extraction above a corrosive planet. Each frame is
 * a pure function of its arguments: no timers, no retained state, no randomness.
 * The host owns the frame loop and presents every numerical value in HTML.
 *
 * All drawing happens in a virtual space 100 units high, scaled to the canvas.
 */

export type Assay = {
  /** Absolute animation clock, in seconds. Drives motion only, never progress. */
  seconds: number;
  /** Extraction progress, 0 to 1. The needle and crystal bed show exactly this. */
  fraction: number;
  /** Quiet mode: the picture no longer depends on `seconds`. */
  reduced: boolean;
  /** Whether the machinery is working. */
  running: boolean;
  /** Whether the equipment is adapted to the planet; if not, the lamp is lit. */
  adapted: boolean;
  /** Amount already delivered, in the same unit as `target`. */
  delivered: number;
  /** Amount to deliver. */
  target: number;
};

export type AssayMotion = {
  /** Clock for ambient movement: vapour, glints and crystals. */
  ambient: number;
  /** Crank angle in radians. */
  crank: number;
  /** Valve openings, 0 (closed) to 1 (open). */
  upperValve: number;
  lowerValve: number;
  /** Whether crystals travel through the pipes. */
  flowing: boolean;
};

export type AssayLayout = {
  /** Host units per virtual unit. */
  scale: number;
  /** Virtual size of the whole instrument. */
  width: number;
  height: number;
  /** Vertical offset centring the 100-unit-high machinery. */
  offsetY: number;
  /** Interior of the glass reservoir. */
  tankLeft: number;
  tankRight: number;
  baffles: number;
  crystals: number;
  /** Shared axis of the lamp, pump and crank. */
  pumpX: number;
  dialX: number;
  dialY: number;
};

export type Point = { x: number; y: number };
export type DeliveryPips = { count: number; filled: number };

export const ASSAY_DURATION_SECONDS = 6 * 60 * 60;
export const CRANK_PERIOD_SECONDS = 2.4;
export const MAX_DELIVERY_PIPS = 12;
export const LAMP_LIT_COLOR = '#ffb02e';

const TAU = Math.PI * 2;
const NEEDLE_START = Math.PI * 0.75;
const NEEDLE_SWEEP = Math.PI * 1.5;
const NEEDLE_LENGTH = 25;
const QUARTER_HOURS = 24;

const DESIGN_HEIGHT = 100;
const MIN_DESIGN_WIDTH = 380;
const MAX_SIDE = 32768;

/** Pose shown in quiet mode: both valves half-way, glint resting on the glass. */
const QUIET_CLOCK = 6;
const PARKED_CRANK = Math.PI / 2;

const PORT = { left: 14, top: 14, width: 54, height: 72 } as const;
const PIPE_HALF = 6;
const VALVE_X = 95;
const UPPER_LANE = 32;
const LOWER_LANE = 58;
const TANK_TOP = 18;
const TANK_BOTTOM = 70;
const BAFFLE_LENGTH = 34;
const PIP_Y = 84;
const CRANK_Y = 82;
const CRANK_RADIUS = 5;
const ROD_LENGTH = 24;
const DIAL_RADIUS = 36;

type Stop = readonly [offset: number, color: string];

const BRASS: readonly Stop[] = [
  [0, '#fbe3a0'],
  [0.35, '#b98a3c'],
  [0.65, '#6d4a1b'],
  [1, '#d9ae5c'],
];
const STEEL: readonly Stop[] = [
  [0, '#4d6079'],
  [0.25, '#b3c4d6'],
  [0.55, '#62768f'],
  [1, '#243448'],
];

// --- Pure model -------------------------------------------------------------

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function smooth(value: number): number {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
}

/** Progress restricted to 0..1; a non-finite value reads as no progress. */
export function safeFraction(value: number): number {
  return clamp(finiteOr(value, 0), 0, 1);
}

/** Progress of a six-hour extraction from its elapsed time. */
export function assayFraction(elapsedSeconds: number): number {
  return safeFraction(elapsedSeconds / ASSAY_DURATION_SECONDS);
}

/** Position within a repeating cycle, always in [0, 1), for any clock value. */
export function cyclePhase(seconds: number, period: number, shift = 0): number {
  const turns = finiteOr(finiteOr(seconds, 0) / period + shift, 0);
  const phase = turns - Math.floor(turns);
  return phase < 1 ? phase : 0;
}

/** Needle angle in canvas radians: clockwise from lower left to lower right. */
export function needleAngle(fraction: number): number {
  return NEEDLE_START + NEEDLE_SWEEP * safeFraction(fraction);
}

/** Tip of the needle in the machinery's virtual space. */
export function needleTip(layout: AssayLayout, fraction: number): Point {
  const angle = needleAngle(fraction);
  return {
    x: layout.dialX + Math.cos(angle) * NEEDLE_LENGTH,
    y: layout.dialY + Math.sin(angle) * NEEDLE_LENGTH,
  };
}

export function assayMotion(
  state: Pick<Assay, 'seconds' | 'reduced' | 'running'>,
): AssayMotion {
  const ambient = state.reduced ? QUIET_CLOCK : finiteOr(state.seconds, 0);
  if (!state.running) {
    return { ambient, crank: PARKED_CRANK, upperValve: 0, lowerValve: 0, flowing: false };
  }
  const crank = TAU * cyclePhase(ambient, CRANK_PERIOD_SECONDS);
  const swing = 0.275 * Math.sin(crank);
  return {
    ambient,
    crank,
    upperValve: 0.725 + swing,
    lowerValve: 0.725 - swing,
    flowing: true,
  };
}

/**
 * One pip per unit for small whole targets, otherwise a proportional row.
 * `filled` may be fractional: the current pip is then only partly lit, so the
 * row looks complete only when the target has really been reached.
 */
export function deliveryPips(delivered: number, target: number): DeliveryPips {
  const goal = Math.max(0, finiteOr(target, 0));
  const done = Math.max(0, finiteOr(delivered, 0));
  if (goal === 0) return { count: 0, filled: 0 };
  const count = Math.min(MAX_DELIVERY_PIPS, Math.ceil(goal));
  const filled = count === goal ? Math.min(done, count) : count * Math.min(1, done / goal);
  return { count, filled };
}

/** Geometry for a canvas size, or null when nothing can be drawn. */
export function assayLayout(w: number, h: number): AssayLayout | null {
  if (!Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1) return null;
  const hostWidth = Math.min(w, MAX_SIDE);
  const hostHeight = Math.min(h, MAX_SIDE);
  const scale = Math.min(hostHeight / DESIGN_HEIGHT, hostWidth / MIN_DESIGN_WIDTH);
  const width = hostWidth / scale;
  const height = hostHeight / scale;
  const tankLeft = 127;
  const tankRight = width - 123;
  return {
    scale,
    width,
    height,
    offsetY: (height - DESIGN_HEIGHT) / 2,
    tankLeft,
    tankRight,
    baffles: clamp(Math.floor((tankRight - tankLeft) / 40), 3, 6),
    crystals: clamp(Math.round(width / 11), 24, 44),
    pumpX: width - 100,
    dialX: width - 52,
    dialY: 50,
  };
}

/** Stable pseudo-random value in [0, 1) for an item and a property. */
function seeded(index: number, salt: number): number {
  let n = Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
}

/** Height of the stream at `x`: planet, pipe, then weaving past the baffles. */
function streamHeight(layout: AssayLayout, lane: number, x: number): number {
  const portRight = PORT.left + PORT.width;
  if (x < portRight) return 78 + (lane - 78) * smooth((x - 22) / (portRight - 22));
  if (x <= layout.tankLeft) return lane;
  const spacing = (layout.tankRight - layout.tankLeft) / (layout.baffles + 1);
  const position = (x - layout.tankLeft) / spacing;
  const segment = Math.min(layout.baffles, Math.floor(position));
  const knot = (index: number): number => {
    if (index === 0) return lane;
    if (index > layout.baffles) return TANK_BOTTOM - 5;
    return index % 2 === 1 ? TANK_BOTTOM - 9 : TANK_TOP + 9;
  };
  const from = knot(segment);
  return from + (knot(segment + 1) - from) * smooth(position - segment);
}

export type Crystal = Point & { lane: number; size: number; angle: number };

/** Position of a travelling crystal at an absolute time. */
export function crystalAt(layout: AssayLayout, index: number, clock: number): Crystal {
  const lane = index % 2 === 0 ? UPPER_LANE : LOWER_LANE;
  const progress = cyclePhase(clock, 11 + 6 * seeded(index, 1), seeded(index, 2));
  const x = 22 + (layout.tankRight - 4 - 22) * progress;
  // Growing in and shrinking out hides the jump when the cycle restarts.
  const envelope = smooth(progress / 0.06) * smooth((1 - progress) / 0.06);
  return {
    lane,
    x,
    y: streamHeight(layout, lane, x) + (seeded(index, 3) - 0.5) * 6,
    size: (1.7 + 1.5 * seeded(index, 4)) * envelope,
    angle: TAU * (seeded(index, 5) + cyclePhase(clock, 9 + 5 * seeded(index, 6))),
  };
}

// --- Canvas helpers ---------------------------------------------------------

/** Runs `draw` between save and restore, even if it throws. */
function scoped(ctx: CanvasRenderingContext2D, draw: () => void): void {
  ctx.save();
  try {
    draw();
  } finally {
    ctx.restore();
  }
}

function withStops(gradient: CanvasGradient, stops: readonly Stop[]): CanvasGradient {
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  return gradient;
}

function vertical(
  ctx: CanvasRenderingContext2D,
  top: number,
  bottom: number,
  stops: readonly Stop[],
): CanvasGradient {
  return withStops(ctx.createLinearGradient(0, top, 0, bottom), stops);
}

function horizontal(
  ctx: CanvasRenderingContext2D,
  left: number,
  right: number,
  stops: readonly Stop[],
): CanvasGradient {
  return withStops(ctx.createLinearGradient(left, 0, right, 0), stops);
}

function radial(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  inner: number,
  outer: number,
  stops: readonly Stop[],
): CanvasGradient {
  return withStops(ctx.createRadialGradient(x, y, inner, x, y, outer), stops);
}

function addRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  ctx.beginPath();
  addRoundedRect(ctx, x, y, w, h, radius);
}

function addDisc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.moveTo(x + r, y);
  ctx.arc(x, y, r, 0, TAU);
}

function fillDisc(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  style: string | CanvasGradient,
): void {
  ctx.beginPath();
  addDisc(ctx, x, y, r);
  ctx.fillStyle = style;
  ctx.fill();
}

function strokeLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  width: number,
  style: string,
): void {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.stroke();
}

/** Adds an elongated four-sided crystal to the current path. */
function addShard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  breadth: number,
  angle: number,
): void {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  ctx.moveTo(x + cos * length, y + sin * length);
  ctx.lineTo(x - sin * breadth, y + cos * breadth);
  ctx.lineTo(x - cos * length, y - sin * length);
  ctx.lineTo(x + sin * breadth, y - cos * breadth);
  ctx.closePath();
}

// --- Instrument parts -------------------------------------------------------

function paintCase(ctx: CanvasRenderingContext2D, layout: AssayLayout): void {
  const { width, height } = layout;
  roundedRect(ctx, 1, 1, width - 2, height - 2, 9);
  ctx.fillStyle = vertical(ctx, 0, height, [
    [0, '#36568a'],
    [0.12, '#20385f'],
    [0.75, '#132441'],
    [1, '#0a1528'],
  ]);
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#5876a5';
  ctx.stroke();

  // Recess exposing the machinery, edged like a freshly cut metal wall.
  roundedRect(ctx, 9, 10.5, width - 18, height - 21, 6);
  ctx.fillStyle = vertical(ctx, 10, height - 10, [
    [0, '#050b16'],
    [0.3, '#0d1a2f'],
    [1, '#13243e'],
  ]);
  ctx.fill();
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = '#8b6b3d';
  ctx.stroke();

  const perRow = clamp(Math.floor((width - 24) / 30) + 1, 2, 28);
  const pitch = (width - 24) / (perRow - 1);
  const rivets = (dx: number, dy: number, r: number, style: string): void => {
    ctx.beginPath();
    for (let i = 0; i < perRow; i += 1) {
      addDisc(ctx, 12 + i * pitch + dx, 5.6 + dy, r);
      addDisc(ctx, 12 + i * pitch + dx, height - 5.6 + dy, r);
    }
    ctx.fillStyle = style;
    ctx.fill();
  };
  rivets(0.4, 0.6, 2.4, '#07101f');
  rivets(0, 0, 1.9, '#5f7da9');
  rivets(-0.5, -0.6, 0.7, '#cfdff2');
}

function paintPlanet(ctx: CanvasRenderingContext2D, ambient: number): void {
  const { left, top, width, height } = PORT;
  const bottom = top + height;
  scoped(ctx, () => {
    roundedRect(ctx, left, top, width, height, 8);
    ctx.clip();
    ctx.fillStyle = vertical(ctx, top, bottom, [
      [0, '#040a12'],
      [0.5, '#152a1f'],
      [1, '#5b6a1c'],
    ]);
    ctx.fillRect(left, top, width, height);

    // Corrosive atmosphere, then the body of the planet.
    fillDisc(ctx, 30, 128, 80, radial(ctx, 30, 128, 60, 80, [
      [0, 'rgba(214, 232, 74, 0.75)'],
      [0.35, 'rgba(158, 194, 48, 0.3)'],
      [1, 'rgba(110, 160, 40, 0)'],
    ]));
    fillDisc(ctx, 30, 128, 62, radial(ctx, 30, 128, 30, 62, [
      [0, '#39400f'],
      [0.7, '#79801c'],
      [1, '#d2d957'],
    ]));

    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(58, 66, 12, 0.6)';
    ctx.beginPath();
    for (let i = 0; i < 3; i += 1) {
      const y = 73 + i * 5;
      const drift = 3 * Math.sin(TAU * cyclePhase(ambient, 31 + i * 8));
      ctx.moveTo(left, y + 1);
      ctx.bezierCurveTo(left + 16 + drift, y - 3, left + 36 + drift, y + 3, left + width, y);
    }
    ctx.stroke();

    // Each wisp wraps around while it is entirely outside the port.
    ctx.fillStyle = 'rgba(196, 220, 92, 0.11)';
    for (let i = 0; i < 3; i += 1) {
      const x = left - 18 + (width + 36) * cyclePhase(ambient, 37 + i * 11, 0.3 + i * 0.31);
      ctx.beginPath();
      ctx.ellipse(x, 58 - i * 9, 16, 3.2, 0, 0, TAU);
      ctx.fill();
    }
  });
  roundedRect(ctx, left, top, width, height, 8);
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#6f86a5';
  ctx.stroke();
  ctx.lineWidth = 0.7;
  ctx.strokeStyle = '#d4e1ef';
  ctx.stroke();
}

function paintTank(
  ctx: CanvasRenderingContext2D,
  layout: AssayLayout,
  ambient: number,
  fraction: number,
): void {
  const { tankLeft, tankRight } = layout;
  const width = tankRight - tankLeft;
  const depth = TANK_BOTTOM - TANK_TOP;

  roundedRect(ctx, tankLeft - 7, 14, 9, 60, 2);
  addRoundedRect(ctx, tankRight - 2, 14, 9, 60, 2);
  ctx.fillStyle = vertical(ctx, 14, 74, STEEL);
  ctx.fill();

  ctx.fillStyle = vertical(ctx, TANK_TOP, TANK_BOTTOM, [
    [0, '#0b1830'],
    [0.6, '#151c42'],
    [1, '#231c52'],
  ]);
  ctx.fillRect(tankLeft, TANK_TOP, width, depth);
  if (fraction <= 0) return;

  const level = TANK_BOTTOM - depth * fraction;
  scoped(ctx, () => {
    ctx.beginPath();
    ctx.rect(tankLeft, level, width, TANK_BOTTOM - level);
    ctx.clip();
    ctx.fillStyle = vertical(ctx, TANK_TOP, TANK_BOTTOM, [
      [0, '#9a62ee'],
      [0.5, '#6d35c4'],
      [1, '#3a1784'],
    ]);
    ctx.fillRect(tankLeft, level, width, TANK_BOTTOM - level);

    // Crystals keep their place; the rising bed uncovers them.
    const shards = clamp(Math.round(width / 3.2), 30, 64);
    for (let tone = 0; tone < 3; tone += 1) {
      const shimmer = Math.sin(TAU * cyclePhase(ambient, 7 + tone * 2, tone / 3));
      ctx.beginPath();
      for (let i = tone; i < shards; i += 3) {
        addShard(
          ctx,
          tankLeft + width * seeded(i, 11),
          TANK_TOP + depth * seeded(i, 12),
          4 + 5 * seeded(i, 13),
          1.6 + 1.8 * seeded(i, 14),
          TAU * seeded(i, 15),
        );
      }
      ctx.fillStyle = `rgba(222, 188, 255, ${(0.3 + tone * 0.08 + 0.07 * shimmer).toFixed(3)})`;
      ctx.fill();
    }
  });
  strokeLine(ctx, tankLeft, level, tankRight, level, 1.1, '#ecd6ff');
}

function paintPipes(ctx: CanvasRenderingContext2D, tankLeft: number, flowing: boolean): void {
  const left = PORT.left + PORT.width - 2;
  for (const lane of [UPPER_LANE, LOWER_LANE]) {
    ctx.fillStyle = vertical(ctx, lane - 8, lane + 8, STEEL);
    ctx.fillRect(left, lane - 8, tankLeft - left, 16);
    ctx.fillStyle = flowing ? '#1d1542' : '#0a1222';
    ctx.fillRect(left, lane - PIPE_HALF, tankLeft - left, PIPE_HALF * 2);
  }
}

function paintCrystals(
  ctx: CanvasRenderingContext2D,
  layout: AssayLayout,
  clock: number,
  fraction: number,
): void {
  const level = TANK_BOTTOM - (TANK_BOTTOM - TANK_TOP) * fraction;
  const visible: Crystal[] = [];
  for (let i = 0; i < layout.crystals; i += 1) {
    const crystal = crystalAt(layout, i, clock);
    if (crystal.x > layout.tankLeft) {
      // A submerged inlet feeds the bed directly; otherwise crystals skim it.
      if (crystal.lane + 3 >= level) continue;
      crystal.y = Math.min(crystal.y, level - 2);
    }
    visible.push(crystal);
  }
  scoped(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    ctx.beginPath();
    for (const { x, y, size } of visible) addDisc(ctx, x, y, size * 2.1);
    ctx.fillStyle = 'rgba(146, 72, 255, 0.34)';
    ctx.fill();
    ctx.beginPath();
    for (const { x, y, size, angle } of visible) {
      addShard(ctx, x, y, size * 1.25, size * 0.7, angle);
    }
    ctx.fillStyle = '#dcb4ff';
    ctx.fill();
  });
}

function paintBaffles(ctx: CanvasRenderingContext2D, layout: AssayLayout): void {
  const { tankLeft, tankRight, baffles } = layout;
  const spacing = (tankRight - tankLeft) / (baffles + 1);
  const plates = (dx: number, width: number, style: string): void => {
    ctx.beginPath();
    for (let i = 1; i <= baffles; i += 1) {
      const top = i % 2 === 1 ? TANK_TOP : TANK_BOTTOM - BAFFLE_LENGTH;
      ctx.rect(tankLeft + i * spacing + dx, top, width, BAFFLE_LENGTH);
    }
    ctx.fillStyle = style;
    ctx.fill();
  };
  plates(-1.5, 3, '#50657f');
  plates(-1.5, 0.9, '#c3d4e6');
}

/** `side` is -1 for an actuator above the pipe, 1 for one below. */
function paintValve(
  ctx: CanvasRenderingContext2D,
  lane: number,
  side: -1 | 1,
  opening: number,
): void {
  const gate = PIPE_HALF * 2 * (1 - opening);
  ctx.fillStyle = '#d0a657';
  ctx.fillRect(
    VALVE_X - 2.5,
    side < 0 ? lane - PIPE_HALF : lane + PIPE_HALF - gate,
    5,
    gate,
  );

  ctx.beginPath();
  ctx.rect(VALVE_X - 12, lane - 9.5, 3.5, 19);
  ctx.rect(VALVE_X + 8.5, lane - 9.5, 3.5, 19);
  ctx.fillStyle = vertical(ctx, lane - 10, lane + 10, STEEL);
  ctx.fill();

  const cap = lane + side * (15 + opening * 4);
  strokeLine(ctx, VALVE_X, lane + side * 10, VALVE_X, cap, 2.2, '#c9d6e4');
  const bonnet = side < 0 ? lane - 13 : lane + 6;
  ctx.fillStyle = horizontal(ctx, VALVE_X - 7, VALVE_X + 7, BRASS);
  ctx.fillRect(VALVE_X - 6, bonnet, 12, 7);
  roundedRect(ctx, VALVE_X - 7, cap - 1.6, 14, 3.2, 1.4);
  ctx.fill();
}

function paintGlass(ctx: CanvasRenderingContext2D, layout: AssayLayout, ambient: number): void {
  const { tankLeft, tankRight } = layout;
  const width = tankRight - tankLeft;
  const depth = TANK_BOTTOM - TANK_TOP;
  scoped(ctx, () => {
    ctx.beginPath();
    ctx.rect(tankLeft, TANK_TOP, width, depth);
    ctx.clip();
    ctx.fillStyle = vertical(ctx, TANK_TOP, TANK_BOTTOM, [
      [0, 'rgba(214, 236, 255, 0.3)'],
      [0.16, 'rgba(214, 236, 255, 0.06)'],
      [0.85, 'rgba(214, 236, 255, 0)'],
      [1, 'rgba(214, 236, 255, 0.16)'],
    ]);
    ctx.fillRect(tankLeft, TANK_TOP, width, depth);

    // One slow, faint reflection crosses the glass and wraps out of sight.
    const x = tankLeft - 34 + (width + 68) * cyclePhase(ambient, 14);
    ctx.fillStyle = horizontal(ctx, x - 16, x + 16, [
      [0, 'rgba(236, 246, 255, 0)'],
      [0.5, 'rgba(236, 246, 255, 0.17)'],
      [1, 'rgba(236, 246, 255, 0)'],
    ]);
    ctx.beginPath();
    ctx.moveTo(x - 4, TANK_TOP);
    ctx.lineTo(x + 16, TANK_TOP);
    ctx.lineTo(x + 4, TANK_BOTTOM);
    ctx.lineTo(x - 16, TANK_BOTTOM);
    ctx.closePath();
    ctx.fill();
  });
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = '#9fc0dd';
  ctx.strokeRect(tankLeft, TANK_TOP, width, depth);
  strokeLine(ctx, tankLeft + 5, TANK_TOP + 3.5, tankRight - 5, TANK_TOP + 3.5, 0.9, 'rgba(255, 255, 255, 0.5)');
}

function paintPump(ctx: CanvasRenderingContext2D, layout: AssayLayout, crank: number): void {
  const { pumpX: x } = layout;
  // Slider-crank linkage: the rod keeps its length as the pin turns.
  const pinX = x + CRANK_RADIUS * Math.cos(crank);
  const pinY = CRANK_Y + CRANK_RADIUS * Math.sin(crank);
  const pistonY = pinY - Math.sqrt(ROD_LENGTH ** 2 - (pinX - x) ** 2);

  strokeLine(ctx, layout.tankRight + 6, 47, layout.dialX - 32, 47, 5, '#8a6530');
  strokeLine(ctx, layout.tankRight + 6, 45.8, layout.dialX - 32, 45.8, 1.1, '#f0cf87');

  ctx.fillStyle = horizontal(ctx, x - 9, x + 9, STEEL);
  ctx.fillRect(x - 9, 42, 18, 28);
  ctx.fillStyle = '#0a1324';
  ctx.fillRect(x - 6.8, 44, 13.6, 26);

  fillDisc(ctx, x, CRANK_Y, 8, vertical(ctx, CRANK_Y - 8, CRANK_Y + 8, BRASS));
  fillDisc(ctx, x, CRANK_Y, 5.8, '#2a2016');
  strokeLine(ctx, x, CRANK_Y, pinX, pinY, 3, '#b98a3c');
  strokeLine(ctx, x, pistonY, pinX, pinY, 2.4, '#c5d3e2');
  ctx.fillStyle = horizontal(ctx, x - 6.4, x + 6.4, STEEL);
  ctx.fillRect(x - 6.4, pistonY - 4, 12.8, 8);
  strokeLine(ctx, x - 6.4, pistonY - 1.6, x + 6.4, pistonY - 1.6, 0.9, '#142238');
  fillDisc(ctx, pinX, pinY, 1.7, '#fff0c4');
}

/** Deliberately takes no clock: the lamp is steady and cannot flash. */
function paintLamp(ctx: CanvasRenderingContext2D, x: number, lit: boolean): void {
  const y = 26;
  if (lit) {
    fillDisc(ctx, x, y, 15, radial(ctx, x, y, 5, 15, [
      [0, 'rgba(255, 170, 40, 0.6)'],
      [1, 'rgba(255, 150, 20, 0)'],
    ]));
  }
  fillDisc(ctx, x, y, 8.4, vertical(ctx, y - 9, y + 9, BRASS));
  fillDisc(ctx, x, y, 6.4, radial(ctx, x, y, 0, 6.4, lit
    ? [[0, '#fff6d2'], [0.45, LAMP_LIT_COLOR], [1, '#c96a08']]
    : [[0, '#3c2c1c'], [1, '#17110c']]));
  ctx.beginPath();
  ctx.arc(x, y, 4.5, Math.PI * 1.1, Math.PI * 1.55);
  ctx.lineWidth = 1;
  ctx.strokeStyle = lit ? '#ffffff' : 'rgba(226, 210, 184, 0.45)';
  ctx.stroke();
}

function paintDial(ctx: CanvasRenderingContext2D, layout: AssayLayout, fraction: number): void {
  const { dialX: x, dialY: y } = layout;
  fillDisc(ctx, x + 0.8, y + 1.4, DIAL_RADIUS + 0.8, 'rgba(0, 0, 0, 0.5)');
  fillDisc(ctx, x, y, DIAL_RADIUS, vertical(ctx, y - DIAL_RADIUS, y + DIAL_RADIUS, BRASS));
  fillDisc(ctx, x, y, 32.6, '#4b3212');
  fillDisc(ctx, x, y, 31.6, radial(ctx, x, y, 2, 31.6, [
    [0, '#33405a'],
    [0.6, '#172339'],
    [1, '#080f1c'],
  ]));

  // Six major divisions for six hours, each split into quarter-hours.
  const engrave = (major: boolean, offset: number, style: string): void => {
    ctx.beginPath();
    for (let i = 0; i <= QUARTER_HOURS; i += 1) {
      if ((i % 4 === 0) !== major) continue;
      const angle = needleAngle(i / QUARTER_HOURS);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const inner = major ? 21 : 24;
      ctx.moveTo(x + cos * inner + offset, y + sin * inner + offset);
      ctx.lineTo(x + cos * 27 + offset, y + sin * 27 + offset);
    }
    ctx.lineWidth = major ? 1.9 : 0.9;
    ctx.strokeStyle = style;
    ctx.stroke();
  };
  for (const major of [false, true]) {
    engrave(major, 0.6, '#02050b');
    engrave(major, 0, major ? '#ffd982' : '#cba254');
  }

  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(x, y, 29.4, needleAngle(0), needleAngle(1));
  ctx.strokeStyle = '#2b2450';
  ctx.stroke();
  if (fraction > 0) {
    ctx.beginPath();
    ctx.arc(x, y, 29.4, needleAngle(0), needleAngle(fraction));
    ctx.strokeStyle = '#b87bff';
    ctx.stroke();
  }

  const angle = needleAngle(fraction);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const tip = needleTip(layout, fraction);
  const needle = (offset: number, style: string): void => {
    ctx.beginPath();
    ctx.moveTo(tip.x + offset, tip.y + offset);
    ctx.lineTo(x - sin * 1.9 + offset, y + cos * 1.9 + offset);
    ctx.lineTo(x - cos * 8 + offset, y - sin * 8 + offset);
    ctx.lineTo(x + sin * 1.9 + offset, y - cos * 1.9 + offset);
    ctx.closePath();
    ctx.fillStyle = style;
    ctx.fill();
  };
  needle(1, 'rgba(0, 0, 0, 0.55)');
  needle(0, '#fff3d6');
  fillDisc(ctx, x, y, 4.2, vertical(ctx, y - 4.2, y + 4.2, BRASS));
  fillDisc(ctx, x, y, 1.3, '#38260e');

  ctx.beginPath();
  ctx.arc(x, y, 34.2, Math.PI * 1.12, Math.PI * 1.42);
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = 'rgba(255, 252, 235, 0.8)';
  ctx.stroke();
}

function paintPips(ctx: CanvasRenderingContext2D, layout: AssayLayout, pips: DeliveryPips): void {
  const left = layout.tankLeft - 5;
  const width = layout.tankRight + 5 - left;
  roundedRect(ctx, left, PIP_Y - 5, width, 10, 3);
  ctx.fillStyle = '#081120';
  ctx.fill();
  ctx.lineWidth = 0.7;
  ctx.strokeStyle = '#3f5676';
  ctx.stroke();
  if (pips.count === 0) return;

  const pitch = Math.min(18, (width - 5) / pips.count);
  const pipWidth = pitch - 3;
  const start = left + 4;
  ctx.beginPath();
  for (let i = 0; i < pips.count; i += 1) {
    addRoundedRect(ctx, start + i * pitch, PIP_Y - 2.8, pipWidth, 5.6, 1.6);
  }
  ctx.fillStyle = '#17213a';
  ctx.fill();
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = '#a98548';
  ctx.stroke();

  const bars = (inset: number, height: number, style: string, completeOnly: boolean): void => {
    ctx.beginPath();
    for (let i = 0; i < pips.count; i += 1) {
      const lit = clamp(pips.filled - i, 0, 1);
      if (lit === 0 || (completeOnly && lit < 1)) continue;
      ctx.rect(start + i * pitch + inset, PIP_Y - height / 2, (pipWidth - inset * 2) * lit, height);
    }
    ctx.fillStyle = style;
    ctx.fill();
  };
  bars(0.8, 4, '#a765ff', false);
  // A bright core separates complete pips from partial ones without using hue.
  bars(1.8, 1.4, '#f8ebff', true);
}

function paintScanlines(ctx: CanvasRenderingContext2D, layout: AssayLayout): void {
  const top = 11;
  const span = layout.height - top * 2;
  const rows = clamp(Math.floor(span / 4), 1, 48);
  const pitch = span / rows;
  ctx.beginPath();
  for (let i = 0; i < rows; i += 1) {
    ctx.rect(10, top + i * pitch, layout.width - 20, pitch * 0.3);
  }
  ctx.fillStyle = 'rgba(3, 8, 18, 0.15)';
  ctx.fill();
}

/**
 * Paints one complete frame into the rectangle (0, 0, w, h).
 *
 * The rectangle is cleared first and nothing is drawn outside it. `w` and `h`
 * are in the context's current units, so a device-pixel-ratio transform set by
 * the host is honoured. Context state is restored, except for the current path,
 * which canvas save and restore never cover. Unusable sizes draw nothing.
 */
export function paintAssay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: Assay,
): void {
  const layout = assayLayout(w, h);
  if (layout === null) return;
  const motion = assayMotion(state);
  const fraction = safeFraction(state.fraction);

  scoped(ctx, () => {
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
    ctx.clearRect(0, 0, w, h);
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = 'source-over';
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    ctx.setLineDash([]);
    ctx.scale(layout.scale, layout.scale);

    paintCase(ctx, layout);
    scoped(ctx, () => {
      ctx.translate(0, layout.offsetY);
      paintPlanet(ctx, motion.ambient);
      paintTank(ctx, layout, motion.ambient, fraction);
      paintPipes(ctx, layout.tankLeft, motion.flowing);
      if (motion.flowing) paintCrystals(ctx, layout, motion.ambient, fraction);
      paintBaffles(ctx, layout);
      paintValve(ctx, UPPER_LANE, -1, motion.upperValve);
      paintValve(ctx, LOWER_LANE, 1, motion.lowerValve);
      paintGlass(ctx, layout, motion.ambient);
      paintPump(ctx, layout, motion.crank);
      paintLamp(ctx, layout.pumpX, !state.adapted);
      paintDial(ctx, layout, fraction);
      paintPips(ctx, layout, deliveryPips(state.delivered, state.target));
    });
    paintScanlines(ctx, layout);
  });
}
