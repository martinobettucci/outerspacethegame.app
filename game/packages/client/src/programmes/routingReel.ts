/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
/**
 * Miniature electromechanical tape transport shown beside a signed order.
 *
 * `reelState` is the playback model: pure, and the only place where timing is decided.
 * `drawReel` paints that state and decides nothing. Neither reads a clock, so the same
 * input always gives the same picture.
 */

export interface ReelInput {
  phase: 'waiting' | 'playing' | 'paused' | 'done';
  /** Game-time ticks. */
  now: number;
  started: number | null;
  due: number | null;
  /** One-based leg number; going past `total` means the programme has looped. */
  ordinal: number;
  total: number;
  /** Freezes all decorative movement. The needle still reports real progress. */
  reduced: boolean;
  /** Real seconds, used for decorative movement only. */
  elapsed: number;
}

/**
 * - `neutral`: no usable time range, nothing is claimed.
 * - `settling`: the schedule and the reported phase do not agree on completion yet.
 * - `complete`: reported done and the due tick has been reached.
 */
export type ReelFace = 'neutral' | 'waiting' | 'running' | 'settling' | 'held' | 'complete';
export type ReelLamp = 'off' | 'amber' | 'mint' | 'red';

export interface ReelCycle {
  /** Zero-based leg within the current lap. */
  readonly leg: number;
  /** Completed laps of the whole programme. */
  readonly lap: number;
  readonly total: number;
}

export interface ReelState {
  readonly face: ReelFace;
  /** 0 to 1, or null when the range is unusable. */
  readonly progress: number | null;
  /** Ticks left before the due tick, or null when the range is unusable. */
  readonly remaining: number | null;
  /** True only while the tape is physically travelling. */
  readonly moving: boolean;
  /** Pressure roller resting on the tape. */
  readonly engaged: boolean;
  readonly lamp: ReelLamp;
  readonly lampLevel: number;
  readonly backlight: number;
  /** Radians from vertical, clockwise. */
  readonly needle: number;
  /** Tape position in rows, within one pattern loop. */
  readonly travel: number;
  /** Pattern row under the reading hairline, and the fraction already passed. */
  readonly row: number;
  readonly rowOffset: number;
  /** Drive wheel angle in radians, geared to `travel` without slip. */
  readonly capstan: number;
  /** One four-bit code per row; all zero is unpunched leader tape. */
  readonly pattern: readonly number[];
  readonly cycle: ReelCycle | null;
}

export const REEL_LOOP_ROWS = 96;
export const REEL_NEEDLE = { park: -0.98, start: -0.8, end: 0.8 } as const;

const TAU = Math.PI * 2;
const ROWS_PER_TURN = 24;
const ROWS_PER_LEG = 240;
const ROWS_PER_SECOND = 3;
const LOOP_SECONDS = REEL_LOOP_ROWS / ROWS_PER_SECOND;

const LAMP_BY_FACE: Readonly<Record<ReelFace, readonly [ReelLamp, number]>> = {
  neutral: ['off', 0],
  waiting: ['amber', 0.4],
  running: ['amber', 0.92],
  settling: ['amber', 0.65],
  held: ['red', 0.85],
  complete: ['mint', 0.9],
};

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
const mod = (value: number, size: number): number => ((value % size) + size) % size;

/** Stable integer hash: punch codes and enamel wear never change between renders. */
function hash(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
}
const noise = (a: number, b: number): number => hash(a, b) / 0x100000000;

function readTiming(input: ReelInput): { progress: number; remaining: number } | null {
  const { phase, now, started, due } = input;
  if (started === null || due === null) return null;
  const span = due - started;
  if (![now, started, due, span].every(Number.isFinite) || span <= 0) return null;
  const position = phase === 'waiting' ? started : clamp(now, started, due);
  return { progress: (position - started) / span, remaining: due - position };
}

function readCycle(ordinal: number, total: number): ReelCycle | null {
  if (!Number.isSafeInteger(ordinal) || !Number.isSafeInteger(total)) return null;
  if (ordinal < 1 || total < 1) return null;
  return { leg: (ordinal - 1) % total, lap: Math.floor((ordinal - 1) / total), total };
}

function readFace(input: ReelInput, progress: number): ReelFace {
  switch (input.phase) {
    case 'waiting':
      return 'waiting';
    case 'paused':
      return 'held';
    case 'done':
      return progress >= 1 ? 'complete' : 'settling';
    case 'playing':
      if (input.started !== null && input.now < input.started) return 'waiting';
      return progress >= 1 ? 'settling' : 'running';
  }
}

export function reelState(input: ReelInput): ReelState {
  const timing = readTiming(input);
  const face = timing ? readFace(input, timing.progress) : 'neutral';
  const progress = timing?.progress ?? null;
  const cycle = readCycle(input.ordinal, input.total);
  const moving = face === 'running' && !input.reduced;

  // Wrapped to one loop so that long sessions keep their sub-row precision.
  const seconds = moving && Number.isFinite(input.elapsed) ? Math.max(0, input.elapsed) % LOOP_SECONDS : 0;
  const legRows = input.reduced ? 0 : (progress ?? 0) * ROWS_PER_LEG;
  // A stopped transport rests in a detent, with a row exactly under the hairline.
  const travel = mod(moving ? legRows + seconds * ROWS_PER_SECOND : Math.floor(legRows), REEL_LOOP_ROWS);
  const row = Math.floor(travel);
  const [lamp, level] = LAMP_BY_FACE[face];
  const punched = face !== 'neutral' && cycle !== null;

  return {
    face,
    progress,
    remaining: timing?.remaining ?? null,
    moving,
    engaged: face === 'running',
    lamp,
    lampLevel: moving ? level + 0.05 * Math.sin((seconds * TAU) / 4) : level,
    backlight: face === 'neutral' ? 0.12 : 1,
    needle:
      progress === null
        ? REEL_NEEDLE.park
        : REEL_NEEDLE.start + progress * (REEL_NEEDLE.end - REEL_NEEDLE.start),
    travel,
    row,
    rowOffset: travel - row,
    capstan: ((travel % ROWS_PER_TURN) / ROWS_PER_TURN) * TAU,
    pattern: Array.from({ length: REEL_LOOP_ROWS }, (_, index) =>
      punched ? 1 + (hash(cycle.leg * 131 + cycle.total, index) % 15) : 0,
    ),
    cycle,
  };
}

// ---------------------------------------------------------------------------
// Drawing. Design units: the mechanism is 84 high and at least 292 wide.
// The light comes from the upper left; shadows are hard offset shapes.
// ---------------------------------------------------------------------------

type Ctx = CanvasRenderingContext2D;
type Point = readonly [x: number, y: number];
type Paint = string | CanvasGradient;

const DESIGN_W = 292;
const DESIGN_H = 84;
const WHEEL_R = 24;
const WHEEL_Y = 34;
/** The wheel's pitch circle touches the feed holes, so the teeth really mesh. */
const FEED_Y = WHEEL_Y + WHEEL_R;
const PITCH = (TAU * WHEEL_R) / ROWS_PER_TURN;
const TRACKS = [-7.6, -3.8, 3.8, 7.6] as const;
const DIAL_Y = 60;
const MAX_PIPS = 12;
const SHADOW = 'rgba(4,5,14,0.55)';

interface LampPaint {
  readonly glow: string;
  readonly hot: string;
  readonly body: string;
  readonly deep: string;
}
const LAMPS: Readonly<Record<ReelLamp, LampPaint>> = {
  off: { glow: '120,116,104', hot: '#8d8a80', body: '#5a584f', deep: '#24241f' },
  amber: { glow: '255,170,62', hot: '#ffe3a6', body: '#e08a1e', deep: '#5a2c06' },
  mint: { glow: '140,240,190', hot: '#dcffe9', body: '#58c795', deep: '#0f4632' },
  red: { glow: '255,84,58', hot: '#ffc9b4', body: '#d2341f', deep: '#4d0b07' },
};

function ramp(gradient: CanvasGradient, ...stops: [number, string][]): CanvasGradient {
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  return gradient;
}

function box(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: Paint): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

function discs(ctx: Ctx, points: readonly Point[], r: number, fill: Paint, shift = 0): void {
  ctx.beginPath();
  for (const [x, y] of points) {
    ctx.moveTo(x + shift + r, y + shift);
    ctx.arc(x + shift, y + shift, r, 0, TAU);
  }
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Strokes a batch of radial marks around one centre. */
function spokes(
  ctx: Ctx,
  x: number,
  y: number,
  inner: number,
  outer: number,
  angles: readonly number[],
  width: number,
  color: string,
): void {
  ctx.beginPath();
  for (const a of angles) {
    ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
    ctx.lineTo(x + Math.cos(a) * outer, y + Math.sin(a) * outer);
  }
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

const around = (count: number, turn: number): number[] =>
  Array.from({ length: count }, (_, i) => turn + (i / count) * TAU);

/** Turned aluminium: its highlights belong to the light, so they never rotate. */
function anodized(ctx: Ctx, x: number, y: number): CanvasGradient {
  return ramp(
    ctx.createConicGradient(-0.6, x, y),
    [0, '#5c6067'],
    [0.12, '#4a4d53'],
    [0.22, '#8f939a'],
    [0.32, '#54575d'],
    [0.5, '#3c3f44'],
    [0.62, '#70747b'],
    [0.72, '#c3c7cc'],
    [0.82, '#777b82'],
    [1, '#5c6067'],
  );
}

function torx(ctx: Ctx, x: number, y: number, r: number, turn: number, fill: string): void {
  ctx.beginPath();
  for (let i = 0; i < 36; i += 1) {
    const a = (i / 36) * TAU;
    const reach = r * (0.8 + 0.2 * Math.cos(a * 6));
    ctx.lineTo(x + Math.cos(a + turn) * reach, y + Math.sin(a + turn) * reach);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawScrew(ctx: Ctx, x: number, y: number, r: number, turn: number): void {
  discs(ctx, [[x + 0.8, y + 1.2]], r, SHADOW);
  const edge = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  discs(ctx, [[x, y]], r, ramp(edge, [0, '#eef0f2'], [0.45, '#9a9ea5'], [1, '#3b3d43']));
  const crown = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  discs(ctx, [[x, y]], r * 0.8, ramp(crown, [0, '#b9bdc3'], [1, '#777b82']));
  torx(ctx, x + 0.3, y + 0.35, r * 0.56, turn, '#dfe2e6');
  torx(ctx, x, y, r * 0.56, turn, '#17181c');
}

function drawPanel(ctx: Ctx, w: number, h: number): void {
  const steel = ctx.createLinearGradient(0, 0, 0, h);
  box(ctx, 0, 0, w, h, 5, ramp(steel, [0, '#858a93'], [0.08, '#4b4e56'], [1, '#17181d']));
  const enamel = ctx.createLinearGradient(0, 0, w * 0.35, h);
  box(ctx, 2.5, 2.5, w - 5, h - 5, 3.5, ramp(enamel, [0, '#48518f'], [0.4, '#333b73'], [1, '#1d2349']));

  // Handling scratches, then paint chipped down to the primer along the edges.
  ctx.lineWidth = 0.4;
  for (let i = 0; i < 18; i += 1) {
    const x = 8 + noise(21, i) * (w - 24);
    const y = 6 + noise(22, i) * (h - 12);
    const length = 4 + noise(23, i) * 11;
    ctx.strokeStyle = `rgba(200,208,245,${0.07 + noise(24, i) * 0.14})`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + length, y - length * (0.15 + noise(25, i) * 0.4));
    ctx.stroke();
  }
  for (let i = 0; i < 34; i += 1) {
    const flat = i % 3 !== 0;
    const far = noise(31, i) > 0.5;
    const along = 0.04 + noise(32, i) * 0.92;
    const x = flat ? along * w : far ? w - 3.4 : 3.4;
    const y = flat ? (far ? h - 3.4 : 3.4) : along * h;
    const size = 0.7 + noise(33, i) * 2.1;
    for (const [shift, color] of [
      [0.35, '#12162f'],
      [0, '#969aa8'],
    ] as const) {
      ctx.beginPath();
      ctx.ellipse(x + shift, y + shift, size, size * 0.42, flat ? 0 : Math.PI / 2, 0, TAU);
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
  [
    [9, 9],
    [w - 9, 9],
    [9, h - 8.5],
    [w - 9, h - 8.5],
  ].forEach(([x = 0, y = 0], i) => {
    drawScrew(ctx, x, y, 3.9, noise(41, i) * TAU);
  });
}

function drawTape(
  ctx: Ctx,
  s: ReelState,
  cx: number,
  x0: number,
  x1: number,
  light: LampPaint | null,
): void {
  const top = FEED_Y - 11;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, top - 2, x1 - x0, 26);
  ctx.clip();
  const paper = ramp(
    ctx.createLinearGradient(0, top, 0, top + 22),
    [0, '#8f8156'],
    [0.14, '#dccd9d'],
    [0.6, '#c6b584'],
    [1, '#7f714a'],
  );
  box(ctx, x0, top, x1 - x0, 22, 0, paper);

  const feed: Point[] = [];
  const data: Point[] = [];
  const first = Math.floor((x0 - cx) / PITCH + s.rowOffset);
  const last = Math.ceil((x1 - cx) / PITCH + s.rowOffset);
  for (let k = first; k <= last; k += 1) {
    const x = cx + (k - s.rowOffset) * PITCH;
    const code = s.pattern[mod(s.row + k, REEL_LOOP_ROWS)] ?? 0;
    feed.push([x, FEED_Y]);
    TRACKS.forEach((dy, bit) => {
      if (code & (1 << bit)) data.push([x, FEED_Y + dy]);
    });
  }
  for (const [points, r] of [
    [feed, 1.05],
    [data, 1.55],
  ] as const) {
    discs(ctx, points, r, '#f6ebc4', 0.4);
    discs(ctx, points, r, '#14120f');
    if (!light) continue;
    const beam = ctx.createRadialGradient(cx, FEED_Y, 2, cx, FEED_Y, 36);
    ctx.globalAlpha = s.lampLevel;
    discs(ctx, points, r, ramp(beam, [0, light.hot], [0.45, light.body], [1, light.deep]));
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawChannel(ctx: Ctx, s: ReelState, w: number, cx: number): void {
  box(ctx, 2.5, FEED_Y - 13, w - 5, 26, 0, '#0a0b11');
  drawTape(ctx, s, cx, 2.5, w - 2.5, null);
  box(ctx, 2.5, FEED_Y - 13, w - 5, 4.2, 0, 'rgba(4,5,14,0.5)');
  box(ctx, 2.5, FEED_Y + 12.6, w - 5, 0.7, 0, 'rgba(168,178,232,0.45)');
}

function drawBearing(ctx: Ctx, x: number, y: number, r: number, cage: number): void {
  const race = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  discs(ctx, [[x, y]], r, ramp(race, [0, '#2c2e33'], [0.5, '#8b8f96'], [1, '#e4e7ea']));
  discs(ctx, [[x, y]], r * 0.88, '#111216');
  const balls = around(8, cage).map(
    (a): Point => [x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.68],
  );
  discs(ctx, balls, r * 0.165, '#7d8189');
  discs(ctx, balls, r * 0.065, '#f4f6f8', -r * 0.05);
  discs(ctx, [[x, y]], r * 0.47, anodized(ctx, x, y));
}

function gear(ctx: Ctx, x: number, y: number, turn: number, fill: Paint): void {
  const step = TAU / ROWS_PER_TURN;
  const profile = [
    [-0.36, 22.6],
    [-0.15, 25.5],
    [0.15, 25.5],
    [0.36, 22.6],
  ] as const;
  ctx.beginPath();
  for (const a of around(ROWS_PER_TURN, turn)) {
    for (const [offset, r] of profile) {
      ctx.lineTo(x + Math.cos(a + offset * step) * r, y + Math.sin(a + offset * step) * r);
    }
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawCapstan(ctx: Ctx, s: ReelState, x: number, cx: number): void {
  const y = WHEEL_Y;
  // Phase each wheel so that its lowest tooth lands in a feed hole.
  const turn = s.capstan + Math.PI / 2 - (cx - x) / WHEEL_R;
  gear(ctx, x + 1.8, y + 2.6, turn, SHADOW);
  gear(ctx, x, y, turn, anodized(ctx, x, y));
  discs(ctx, [[x, y]], 21.4, '#202227');
  discs(ctx, [[x, y]], 20.6, anodized(ctx, x, y));
  // Knurled grip: each cut has a dark flank and a lit one.
  spokes(ctx, x, y, 14.8, 19.6, around(40, turn), 1.15, 'rgba(18,19,24,0.72)');
  spokes(ctx, x, y, 14.8, 19.6, around(40, turn + 0.055), 0.5, 'rgba(236,240,245,0.5)');
  spokes(ctx, x, y, 14.4, 20, [turn], 1.9, '#f1e3b4');
  discs(ctx, [[x + 0.5, y + 0.7]], 13.4, 'rgba(6,7,12,0.6)');
  discs(ctx, [[x, y]], 12.8, anodized(ctx, x, y));
  drawBearing(ctx, x, y, 10.4, (s.travel / ROWS_PER_TURN) * Math.PI);
  drawScrew(ctx, x, y, 3.5, 0.3);
}

/** The sprung roller drops onto the tape edge only while the order is running. */
function drawRoller(ctx: Ctx, s: ReelState, x: number): void {
  const y = s.engaged ? FEED_Y - 23 : FEED_Y - 28;
  const pivot: Point = [x + 11, 11];
  ctx.lineCap = 'round';
  for (const [shift, width, color] of [
    [1.6, 6, SHADOW],
    [0, 6, '#3a3d43'],
    [-0.5, 4, '#8d9198'],
    [-1.3, 0.8, '#d9dce0'],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(pivot[0] + shift, pivot[1] + shift);
    ctx.lineTo(x + shift, y + shift);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  discs(ctx, [[x + 1.5, y + 2]], 12, SHADOW);
  const rubber = ctx.createLinearGradient(x - 9, y - 9, x + 9, y + 9);
  discs(ctx, [[x, y]], 12, ramp(rubber, [0, '#55565c'], [0.4, '#26272b'], [1, '#0e0f12']));
  // Half the wheel's radius, hence twice its angle.
  spokes(ctx, x, y, 9.4, 11.4, around(3, s.capstan * 2), 1.1, '#8a8b90');
  drawBearing(ctx, x, y, 8.6, s.capstan);
  drawScrew(ctx, x, y, 2.8, 0.9);
  drawScrew(ctx, pivot[0], pivot[1], 2.9, 0.2);
}

function drawBezel(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  box(ctx, x + 1.4, y + 1.9, w, h, 3.5, SHADOW);
  const rim = ctx.createLinearGradient(x, y, x + h * 0.4, y + h);
  box(ctx, x, y, w, h, 3.5, ramp(rim, [0, '#d3d6da'], [0.3, '#7c8087'], [1, '#33353b']));
  box(ctx, x + 1.4, y + 1.4, w - 2.8, h - 2.8, 2.4, '#0c0d12');
}

/** Wired safety glass: faint mesh, hard-edged reflections and a shaded upper lip. */
function drawGlass(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 2);
  ctx.clip();
  ctx.beginPath();
  for (let i = -h; i < w + h; i += 8) {
    ctx.moveTo(x + i, y);
    ctx.lineTo(x + i + h, y + h);
    ctx.moveTo(x + i, y);
    ctx.lineTo(x + i - h, y + h);
  }
  ctx.lineWidth = 0.35;
  ctx.strokeStyle = 'rgba(16,18,28,0.16)';
  ctx.stroke();
  for (const [from, to, alpha] of [
    [0.14, 0.3, 0.13],
    [0.33, 0.36, 0.1],
    [0.9, 1, 0.07],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(x + w * from, y);
    ctx.lineTo(x + w * to, y);
    ctx.lineTo(x + w * to - h * 0.55, y + h);
    ctx.lineTo(x + w * from - h * 0.55, y + h);
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.fill();
  }
  const lip = ctx.createLinearGradient(0, y, 0, y + 5);
  box(ctx, x, y, w, 5, 0, ramp(lip, [0, 'rgba(0,0,0,0.5)'], [1, 'rgba(0,0,0,0)']));
  box(ctx, x, y + h - 0.6, w, 0.6, 0, 'rgba(255,255,255,0.35)');
  ctx.restore();
}

function drawLamp(ctx: Ctx, s: ReelState, x: number): void {
  const paint = LAMPS[s.lamp];
  const y = 25;
  const spill = ctx.createRadialGradient(x, y, 8, x, y, 42);
  ramp(spill, [0, `rgba(${paint.glow},${0.3 * s.lampLevel})`], [1, `rgba(${paint.glow},0)`]);
  discs(ctx, [[x, y]], 42, spill);
  drawBezel(ctx, x - 14, y - 14, 28, 28);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x - 12, y - 12, 24, 24, 2);
  ctx.clip();
  box(ctx, x - 12, y - 12, 24, 24, 0, paint.deep);
  const bulb = ctx.createRadialGradient(x, y + 1, 1, x, y, 17);
  ctx.globalAlpha = Math.max(0.18, s.lampLevel);
  box(ctx, x - 12, y - 12, 24, 24, 0, ramp(bulb, [0, paint.hot], [0.42, paint.body], [1, paint.deep]));
  ctx.globalAlpha = 1;
  for (let i = 0; i < 8; i += 1) {
    const left = x - 12 + i * 3;
    const rib = ctx.createLinearGradient(left, 0, left + 3, 0);
    box(
      ctx,
      left,
      y - 12,
      3,
      24,
      0,
      ramp(rib, [0, 'rgba(255,255,255,0.34)'], [0.35, 'rgba(255,255,255,0.03)'], [1, 'rgba(0,0,0,0.46)']),
    );
  }
  box(ctx, x - 12, y - 12, 24, 3, 0, 'rgba(0,0,0,0.38)');
  box(ctx, x - 9.5, y - 7.5, 12, 1.3, 0.6, 'rgba(255,255,255,0.42)');
  ctx.restore();
}

function drawNeedle(ctx: Ctx, x: number, y: number, angle: number, fill: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(-1.3, -14);
  ctx.lineTo(-0.4, -46.5);
  ctx.lineTo(0.4, -46.5);
  ctx.lineTo(1.3, -14);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

function drawDial(ctx: Ctx, s: ReelState, cx: number): void {
  const up = -Math.PI / 2;
  drawBezel(ctx, cx - 46, 6, 92, 35);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx - 44, 8, 88, 31, 2);
  ctx.clip();
  box(ctx, cx - 44, 8, 88, 31, 0, '#77694a');
  const tungsten = ctx.createRadialGradient(cx, 42, 4, cx, 42, 56);
  ctx.globalAlpha = s.backlight;
  box(
    ctx,
    cx - 44,
    8,
    88,
    31,
    0,
    ramp(tungsten, [0, '#fff2c4'], [0.35, '#f5c566'], [0.75, '#cf8c2c'], [1, '#7a4814']),
  );
  ctx.globalAlpha = 1;

  const ticks = Array.from(
    { length: 21 },
    (_, i) => up + REEL_NEEDLE.start + (i / 20) * (REEL_NEEDLE.end - REEL_NEEDLE.start),
  );
  const majors = ticks.filter((_, i) => i % 5 === 0);
  // A light lower edge under each dark cut makes the scale look engraved.
  for (const [shift, color] of [
    [0.5, 'rgba(255,246,214,0.6)'],
    [0, '#2a1a0a'],
  ] as const) {
    spokes(ctx, cx + shift, DIAL_Y + shift, 45.6, 49, ticks, 0.6, color);
    spokes(ctx, cx + shift, DIAL_Y + shift, 42, 49, majors, 1.2, color);
  }
  ctx.beginPath();
  ctx.arc(cx, DIAL_Y, 49, up + REEL_NEEDLE.start, up + REEL_NEEDLE.end);
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Open ring for the leg being left, solid diamond for the next one.
  const reach = Math.sin(REEL_NEEDLE.end) * 37;
  const drop = DIAL_Y - Math.cos(REEL_NEEDLE.end) * 37;
  ctx.beginPath();
  ctx.arc(cx - reach, drop, 1.8, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + reach, drop - 2.9);
  ctx.lineTo(cx + reach + 2.6, drop);
  ctx.lineTo(cx + reach, drop + 2.9);
  ctx.lineTo(cx + reach - 2.6, drop);
  ctx.closePath();
  ctx.fillStyle = '#2a1a0a';
  ctx.fill();

  drawNeedle(ctx, cx + 1.4, DIAL_Y + 1.6, s.needle, 'rgba(50,24,4,0.42)');
  drawNeedle(ctx, cx, DIAL_Y, s.needle, '#15110e');
  discs(ctx, [[cx, 43]], 9, '#4d5057');
  discs(ctx, [[cx, 43.6]], 8.7, '#191a1e');
  ctx.restore();
  drawGlass(ctx, cx - 44, 8, 88, 31);
}

function drawLens(ctx: Ctx, s: ReelState, cx: number): void {
  const zoom = 1.3;
  drawBezel(ctx, cx - 46, FEED_Y - 14.5, 92, 29);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx - 44, FEED_Y - 12.5, 88, 25, 2);
  ctx.clip();
  ctx.save();
  ctx.translate(cx, FEED_Y);
  ctx.scale(zoom, zoom);
  ctx.translate(-cx, -FEED_Y);
  drawTape(ctx, s, cx, cx - 44 / zoom, cx + 44 / zoom, LAMPS[s.lamp]);
  ctx.restore();
  // The cylindrical magnifier darkens towards its ends.
  const barrel = ctx.createLinearGradient(cx - 44, 0, cx + 44, 0);
  box(
    ctx,
    cx - 44,
    FEED_Y - 12.5,
    88,
    25,
    0,
    ramp(
      barrel,
      [0, 'rgba(10,8,4,0.7)'],
      [0.2, 'rgba(10,8,4,0.08)'],
      [0.5, 'rgba(255,250,225,0.12)'],
      [0.8, 'rgba(10,8,4,0.08)'],
      [1, 'rgba(10,8,4,0.7)'],
    ),
  );
  // Reading gate: two notches frame the current row without covering its holes.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx - 3, FEED_Y + side * 12.5);
    ctx.lineTo(cx, FEED_Y + side * 9.6);
    ctx.lineTo(cx + 3, FEED_Y + side * 12.5);
    ctx.closePath();
    ctx.fillStyle = '#8e2015';
    ctx.fill();
  }
  ctx.restore();
  drawGlass(ctx, cx - 44, FEED_Y - 12.5, 88, 25);
}

/** Leg studs: brass behind, lamp-coloured now, dark ahead. Long programmes are scaled down. */
function drawPips(ctx: Ctx, s: ReelState, cx: number): void {
  if (!s.cycle || s.face === 'neutral') return;
  const { leg, total } = s.cycle;
  const count = Math.min(total, MAX_PIPS);
  const current = Math.floor((leg / total) * count + 1e-9);
  for (let i = 0; i < count; i += 1) {
    const at: Point = [cx + (i - (count - 1) / 2) * 7, 77.4];
    discs(ctx, [at], 2.1, '#0d0f1e');
    discs(
      ctx,
      [at],
      i === current ? 1.8 : 1.3,
      i === current ? LAMPS[s.lamp].body : i < current ? '#b39a5c' : '#3b4168',
    );
    discs(ctx, [at], 0.45, 'rgba(255,255,255,0.6)', -0.5);
  }
}

/**
 * Paints the transport over the rectangle (0, 0, w, h), which it clears first.
 * `w` and `h` are CSS pixels; the caller applies any device pixel ratio beforehand.
 */
export function drawReel(ctx: CanvasRenderingContext2D, w: number, h: number, input: ReelInput): void {
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return;
  const s = reelState(input);
  const scale = Math.min(w / DESIGN_W, h / DESIGN_H);
  const width = w / scale;
  const height = h / scale;
  const cx = width / 2;

  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.filter = 'none';
  ctx.shadowColor = 'transparent';
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  ctx.setLineDash([]);
  ctx.clearRect(0, 0, w, h);
  ctx.scale(scale, scale);
  drawPanel(ctx, width, height);

  ctx.translate(0, (height - DESIGN_H) / 2);
  // The lamp and the roller sit midway between a drive wheel and the dial.
  const side = (cx - 46 + 63) / 2;
  drawChannel(ctx, s, width, cx);
  drawLamp(ctx, s, side);
  drawRoller(ctx, s, width - side);
  drawCapstan(ctx, s, 37, cx);
  drawCapstan(ctx, s, width - 37, cx);
  drawDial(ctx, s, cx);
  drawLens(ctx, s, cx);
  drawPips(ctx, s, cx);
  ctx.restore();
}
