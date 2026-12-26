/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
// tapeDrive.ts: cassette transport and flywheel, 172 x 66 logical px.
// The caller owns DPR scaling and the frame loop. The light is fixed at upper left.

export interface Point {
  readonly x: number;
  readonly y: number;
}
export interface Circle extends Point {
  readonly r: number;
}
export interface Tangent {
  readonly from: Point;
  readonly to: Point;
  readonly angle: number;
}
/** Unsigned rotations (rad) and tape travel (px). Reels, capstan and flywheel all turn counter-clockwise. */
export interface Pose {
  readonly supply: number;
  readonly takeup: number;
  readonly travel: number;
}
export interface TapeDrive {
  tick(tSeconds: number, progress: number, running: boolean, still: boolean): void;
}

const TAU = Math.PI * 2;
const W = 172;
const H = 66;
const RUN_Y = 51.6; // centreline of the straight tape run
const TAPE_W = 0.9;

export const GEOMETRY = {
  hubRadius: 7.5,
  fullRadius: 17.5,
  tapePitch: 0.35, // effective radial growth per turn
  tapeSpeed: 22, // px/s, constant at the capstan
  supply: { x: 36, y: 28 },
  takeup: { x: 88, y: 28 },
  guideLeft: { x: 17, y: RUN_Y - 2.6, r: 2.6 },
  guideRight: { x: 107, y: RUN_Y - 2.6, r: 2.6 },
  capstan: { x: 98, y: RUN_Y - TAPE_W / 2 - 1.6, r: 1.6 },
  pulley: { x: 98, y: RUN_Y - TAPE_W / 2 - 1.6, r: 5 },
  pinch: { x: 98, y: RUN_Y + TAPE_W / 2 + 3, r: 3 },
  flywheel: { x: 144, y: 29, r: 17.5 },
} as const;

const G = GEOMETRY;
const LIGHT: Point = { x: -0.552, y: -0.834 };
const LIGHT_ANGLE = Math.atan2(LIGHT.y, LIGHT.x);
const BELT_PER_TAPE = G.pulley.r / G.capstan.r;
const FLYWHEEL_PER_TAPE = BELT_PER_TAPE / G.flywheel.r;
const RIB_PITCH = 3;
const RIBS: number[] = [1, RIB_PITCH - 1];
const SOLID: number[] = [];

/** NaN maps to 0, so currentTime / 0 is harmless. */
const clamp01 = (v: number): number => (v > 0 ? Math.min(1, v) : 0);

/** Pack side area is proportional to wound length, so r squared is linear in progress. */
export function reelRadii(progress: number): { readonly supply: number; readonly takeup: number } {
  const p = clamp01(progress);
  const hub2 = G.hubRadius ** 2;
  const span = G.fullRadius ** 2 - hub2;
  return { supply: Math.sqrt(hub2 + (1 - p) * span), takeup: Math.sqrt(hub2 + p * span) };
}

/** External tangent of two circles. `side` selects which of the two lines. */
export function externalTangent(a: Circle, b: Circle, side: 1 | -1): Tangent {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const ux = dx / d;
  const uy = dy / d;
  const k = Math.max(-1, Math.min(1, (a.r - b.r) / d));
  const s = side * Math.sqrt(1 - k * k);
  const nx = ux * k - uy * s;
  const ny = uy * k + ux * s;
  return {
    from: { x: a.x + nx * a.r, y: a.y + ny * a.r },
    to: { x: b.x + nx * b.r, y: b.y + ny * b.r },
    angle: Math.atan2(ny, nx),
  };
}

/** Both free tape strands, each running from its pack to its guide roller. */
export function tapeTangents(progress: number): { readonly left: Tangent; readonly right: Tangent } {
  const r = reelRadii(progress);
  return {
    left: externalTangent({ ...G.supply, r: r.supply }, G.guideLeft, 1),
    right: externalTangent({ ...G.takeup, r: r.takeup }, G.guideRight, -1),
  };
}

/** Canonical pose for a tape position, independent of time. */
export function restPose(progress: number): Pose {
  const r = reelRadii(progress);
  return {
    supply: (TAU * (G.fullRadius - r.supply)) / G.tapePitch,
    takeup: (TAU * (r.takeup - G.hubRadius)) / G.tapePitch,
    travel: (Math.PI * (r.takeup ** 2 - G.hubRadius ** 2)) / G.tapePitch,
  };
}

/** Closed-form integral of v / r(t) while r squared varies linearly between two samples. */
export function advancePose(pose: Pose, dt: number, fromProgress: number, toProgress: number): Pose {
  const a = reelRadii(fromProgress);
  const b = reelRadii(toProgress);
  const ds = G.tapeSpeed * dt;
  return {
    supply: pose.supply + (2 * ds) / (a.supply + b.supply),
    takeup: pose.takeup + (2 * ds) / (a.takeup + b.takeup),
    travel: pose.travel + ds,
  };
}

/** Integer hash to [0, 1), used only for fixed material grain. */
function grain(i: number): number {
  let h = Math.imul(i + 1, 0x9e3779b1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

type Stop = readonly [offset: number, color: string];

function withStops(g: CanvasGradient, stops: readonly Stop[]): CanvasGradient {
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  return g;
}

function createPaints(ctx: CanvasRenderingContext2D) {
  const linear = (x0: number, y0: number, x1: number, y1: number, stops: readonly Stop[]) =>
    withStops(ctx.createLinearGradient(x0, y0, x1, y1), stops);
  const radial = (c: Point, r0: number, r1: number, stops: readonly Stop[]) =>
    withStops(ctx.createRadialGradient(c.x, c.y, r0, c.x, c.y, r1), stops);
  const dome = (c: Point, r: number, hi: string, mid: string, lo: string) =>
    withStops(ctx.createRadialGradient(c.x + LIGHT.x * r * 0.5, c.y + LIGHT.y * r * 0.5, 0, c.x, c.y, r), [
      [0, hi],
      [0.5, mid],
      [1, lo],
    ]);
  // Concentric grooves reflect as two opposed streaks that stay fixed to the light.
  const sheen = (c: Point, rgb: string, peak: number) =>
    withStops(ctx.createConicGradient(LIGHT_ANGLE, c.x, c.y), [
      [0, `rgba(${rgb},${peak})`],
      [0.05, `rgba(${rgb},${peak * 0.55})`],
      [0.15, `rgba(${rgb},0)`],
      [0.37, `rgba(${rgb},0)`],
      [0.5, `rgba(${rgb},${peak * 0.6})`],
      [0.63, `rgba(${rgb},0)`],
      [0.85, `rgba(${rgb},0)`],
      [0.95, `rgba(${rgb},${peak * 0.55})`],
      [1, `rgba(${rgb},${peak})`],
    ]);
  const grainStops = (count: number, seed: number, color: (n: number, u: number) => string): Stop[] =>
    Array.from({ length: count + 1 }, (_, i): Stop => [i / count, color(grain(seed + i), i / count)]);

  const reel = (c: Point, seed: number) => ({
    pack: radial(
      c,
      G.hubRadius,
      G.fullRadius,
      grainStops(44, seed, (n) => {
        const l = Math.round(20 + n * 11);
        return `rgb(${l + 9},${l + 2},${l - 3})`;
      }),
    ),
    sheen: sheen(c, '196,164,142', 0.34),
    flange: dome(c, G.hubRadius, '#a69d8b', '#827a6b', '#49443c'),
    star: linear(c.x - 5, c.y - 6, c.x + 5, c.y + 6, [
      [0, '#efe6d2'],
      [0.45, '#d3c8b1'],
      [1, '#968c79'],
    ]),
    spindle: dome(c, 1.7, '#d5d9dc', '#777d84', '#24272b'),
  });

  return {
    panel: linear(
      0,
      0,
      0,
      H,
      grainStops(132, 11, (n, u) => {
        const l = Math.round(68 - u * 20 + n * 15);
        return `rgb(${l},${l + 2},${l + 5})`;
      }),
    ),
    panelSheen: linear(0, 0, W, 0, [
      [0, 'rgba(0,0,0,0.3)'],
      [0.28, 'rgba(225,235,245,0.13)'],
      [0.55, 'rgba(0,0,0,0.08)'],
      [0.8, 'rgba(225,235,245,0.09)'],
      [1, 'rgba(0,0,0,0.34)'],
    ]),
    trim: linear(2, 2, 170, 64, [
      [0, '#d0d5d9'],
      [0.22, '#7d838a'],
      [0.5, '#aeb4ba'],
      [0.75, '#50555b'],
      [1, '#9ba1a7'],
    ]),
    floor: linear(0, 6, 0, 60, [
      [0, '#08090b'],
      [0.3, '#121417'],
      [1, '#1c1f23'],
    ]),
    lip: linear(0, 6, 0, 12, [
      [0, 'rgba(0,0,0,0.72)'],
      [1, 'rgba(0,0,0,0)'],
    ]),
    shell: linear(9, 7, 30, 58, [
      [0, '#363b42'],
      [0.35, '#22262b'],
      [1, '#14171a'],
    ]),
    well: linear(0, 8, 0, 47, [
      [0, '#070a0e'],
      [1, '#101820'],
    ]),
    lens: linear(12, 8, 104, 48, [
      [0, 'rgba(172,208,232,0.22)'],
      [0.4, 'rgba(120,160,190,0.10)'],
      [1, 'rgba(148,190,218,0.15)'],
    ]),
    lensEdge: linear(12, 8, 30, 48, [
      [0, 'rgba(218,238,250,0.72)'],
      [0.5, 'rgba(130,165,190,0.22)'],
      [1, 'rgba(180,215,235,0.36)'],
    ]),
    glint: linear(0, 8, 0, 47, [
      [0, 'rgba(218,238,252,0.23)'],
      [0.5, 'rgba(205,230,248,0.07)'],
      [1, 'rgba(205,230,248,0)'],
    ]),
    supply: reel(G.supply, 200),
    takeup: reel(G.takeup, 300),
    guideLeft: dome(G.guideLeft, 2.2, '#d9d6cd', '#8e8b84', '#35342f'),
    guideRight: dome(G.guideRight, 2.2, '#d9d6cd', '#8e8b84', '#35342f'),
    capstan: dome(G.capstan, G.capstan.r, '#f0f3f5', '#8d949b', '#282c31'),
    pinch: dome(G.pinch, G.pinch.r, '#454549', '#202024', '#08080a'),
    pinchCore: dome(G.pinch, 1.1, '#d0d4d8', '#767c83', '#2b2e33'),
    head: linear(57.5, 0, 66.5, 0, [
      [0, '#43484e'],
      [0.3, '#c2c7cc'],
      [0.5, '#82888f'],
      [0.72, '#aab0b6'],
      [1, '#2e3237'],
    ]),
    wheelShadow: radial({ x: G.flywheel.x + 1.6, y: G.flywheel.y + 2.6 }, 14, 21, [
      [0, 'rgba(0,0,0,0.75)'],
      [1, 'rgba(0,0,0,0)'],
    ]),
    wheel: radial(
      G.flywheel,
      0,
      16.5,
      grainStops(56, 400, (n, u) => {
        const l = Math.round(94 - u * 26 + n * 16);
        return `rgb(${l},${l + 2},${l + 5})`;
      }),
    ),
    wheelSheen: sheen(G.flywheel, '232,240,247', 0.6),
    boss: dome(G.flywheel, 4.2, '#c9ced3', '#747a81', '#2b2f34'),
    axle: dome(G.flywheel, 1.6, '#eceff1', '#8a9097', '#2a2d31'),
    amber: linear(0, 53.6, 0, 58, [
      [0, '#ffc766'],
      [0.5, '#f29a2e'],
      [1, '#ad5c10'],
    ]),
    ledOff: dome({ x: 161.5, y: 55.75 }, 1.5, '#6b2a25', '#35100e', '#140504'),
    ledOn: dome({ x: 161.5, y: 55.75 }, 1.5, '#ffc2ac', '#e8452e', '#83170f'),
    ledHalo: radial({ x: 161.5, y: 55.75 }, 1, 5, [
      [0, 'rgba(255,80,50,0.32)'],
      [1, 'rgba(255,60,40,0)'],
    ]),
  };
}

type Paints = ReturnType<typeof createPaints>;
type ReelPaints = Paints['supply'];
type Paint = string | CanvasGradient;

export function tapeDrive(ctx: CanvasRenderingContext2D): TapeDrive {
  const paint = createPaints(ctx);
  const beltTop = externalTangent(G.pulley, G.flywheel, -1);
  const beltBottom = externalTangent(G.pulley, G.flywheel, 1);

  let pose: Pose | null = null;
  let lastT = 0;
  let lastProgress = 0;
  let wasMoving = false;

  const disc = (x: number, y: number, r: number, fill: Paint): void => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  const ring = (x: number, y: number, r: number, width: number, stroke: Paint): void => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  };
  const line = (x0: number, y0: number, x1: number, y1: number, width: number, stroke: Paint): void => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  };
  const boxPath = (x: number, y: number, w: number, h: number, r: number): void => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  const plate = (x: number, y: number, w: number, h: number, r: number, fill: Paint): void => {
    boxPath(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
  };

  const drawHousing = (): void => {
    ctx.fillStyle = paint.panel;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = paint.panelSheen;
    ctx.fillRect(0, 0, W, H);
    plate(2.4, 2.4, 167.2, 61.2, 4.6, paint.trim);
    plate(3.2, 3.2, 165.6, 59.6, 4, '#050607');
    boxPath(4.3, 4.3, 163.4, 57.4, 3.3);
    ctx.lineWidth = 0.35;
    ctx.strokeStyle = 'rgba(125,135,148,0.4)';
    ctx.stroke();
    plate(6, 6, 160, 54, 2.2, paint.floor);
  };

  const beltPath = (): void => {
    ctx.beginPath();
    // Starts under the cassette, which also hides the rib-pattern seam.
    ctx.arc(G.pulley.x, G.pulley.y, G.pulley.r, beltTop.angle, beltBottom.angle, true);
    ctx.arc(G.flywheel.x, G.flywheel.y, G.flywheel.r, beltBottom.angle, beltTop.angle, true);
    ctx.closePath();
  };

  const drawFlywheel = (travel: number): void => {
    const { x, y, r } = G.flywheel;
    const angle = -travel * FLYWHEEL_PER_TAPE;

    disc(x + 1.6, y + 2.6, 21, paint.wheelShadow);
    ctx.save();
    ctx.translate(0.7, 1.3);
    beltPath();
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.stroke();
    ctx.restore();

    disc(x, y, r, '#0b0c0e');
    disc(x, y, 16.5, paint.wheel);
    disc(x, y, 16.5, paint.wheelSheen);
    ring(x, y, 16.2, 0.4, 'rgba(228,236,243,0.42)');
    ring(x, y, 12.9, 0.55, 'rgba(0,0,0,0.55)');
    ring(x, y, 12.45, 0.3, 'rgba(228,236,243,0.32)');

    for (let i = 0; i < 5; i++) {
      const a = angle + (i * TAU) / 5;
      const hx = x + Math.cos(a) * 9.4;
      const hy = y + Math.sin(a) * 9.4;
      disc(hx, hy, 2.3, '#08090b');
      // The wall facing the lamp is the one on the far side of each bore.
      ctx.beginPath();
      ctx.arc(hx, hy, 2.2, LIGHT_ANGLE + Math.PI - 1.1, LIGHT_ANGLE + Math.PI + 1.1);
      ctx.lineWidth = 0.45;
      ctx.strokeStyle = 'rgba(224,232,240,0.62)';
      ctx.stroke();
    }

    const markAngle = angle + TAU / 10;
    disc(x + Math.cos(markAngle) * 14.6, y + Math.sin(markAngle) * 14.6, 0.7, '#c98633');

    disc(x + 0.6, y + 0.9, 4.5, 'rgba(0,0,0,0.45)');
    disc(x, y, 4.2, paint.boss);
    ring(x, y, 3.1, 0.3, 'rgba(0,0,0,0.45)');
    disc(x, y, 1.6, paint.axle);
    const sx = Math.cos(angle) * 1.25;
    const sy = Math.sin(angle) * 1.25;
    line(x - sx, y - sy, x + sx, y + sy, 0.45, 'rgba(12,14,16,0.85)');

    beltPath();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#0d0d0f';
    ctx.stroke();
    ctx.setLineDash(RIBS);
    ctx.lineDashOffset = -((travel * BELT_PER_TAPE) % RIB_PITCH);
    ctx.lineWidth = 0.5;
    ctx.strokeStyle = 'rgba(142,148,158,0.34)';
    ctx.stroke();
    ctx.setLineDash(SOLID);
    ctx.lineDashOffset = 0;
  };

  const starRadius = (i: number): number => (i % 2 === 0 ? 6.5 : 3.8);
  const starPath = (cx: number, cy: number, angle: number): void => {
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = angle + (i * TAU) / 12;
      const r = starRadius(i);
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.closePath();
  };

  const drawReel = (c: Point, radius: number, rotation: number, p: ReelPaints): void => {
    const { x, y } = c;
    const angle = -rotation;

    disc(x + 0.9, y + 1.4, radius + 0.6, 'rgba(0,0,0,0.5)');
    disc(x, y, radius, p.pack);
    disc(x, y, radius, p.sheen);
    ring(x, y, radius - 0.2, 0.4, 'rgba(172,130,102,0.5)');

    disc(x, y, G.hubRadius, p.flange);
    ring(x, y, G.hubRadius - 0.15, 0.35, 'rgba(20,16,12,0.7)');

    starPath(x + 0.5, y + 0.8, angle);
    ctx.fillStyle = 'rgba(18,13,8,0.5)';
    ctx.fill();
    starPath(x, y, angle);
    ctx.fillStyle = p.star;
    ctx.fill();

    // Each moulded edge is lit by its own orientation, so glints travel as the hub turns.
    for (let i = 0; i < 12; i++) {
      const a0 = angle + (i * TAU) / 12;
      const a1 = angle + ((i + 1) * TAU) / 12;
      const x0 = Math.cos(a0) * starRadius(i);
      const y0 = Math.sin(a0) * starRadius(i);
      const x1 = Math.cos(a1) * starRadius(i + 1);
      const y1 = Math.sin(a1) * starRadius(i + 1);
      const lit = ((y1 - y0) * LIGHT.x - (x1 - x0) * LIGHT.y) / Math.hypot(x1 - x0, y1 - y0);
      ctx.globalAlpha = Math.min(1, Math.abs(lit)) * 0.7;
      line(x + x0, y + y0, x + x1, y + y1, 0.4, lit > 0 ? '#fff8e8' : '#3b3226');
    }
    ctx.globalAlpha = 1;

    disc(x + Math.cos(angle) * 4.9, y + Math.sin(angle) * 4.9, 0.55, '#74512c');
    disc(x, y, 2.5, '#0b0a09');
    for (let i = 0; i < 3; i++) {
      const a = angle + (i * TAU) / 3;
      line(x, y, x + Math.cos(a) * 2.3, y + Math.sin(a) * 2.3, 0.8, '#6d737a');
    }
    disc(x, y, 1.5, p.spindle);
  };

  const drawScrew = (x: number, y: number, slot: number): void => {
    disc(x, y, 1.2, '#0a0b0d');
    disc(x, y, 0.95, '#80868d');
    const dx = Math.cos(slot) * 0.8;
    const dy = Math.sin(slot) * 0.8;
    line(x - dx, y - dy, x + dx, y + dy, 0.35, '#17191c');
  };

  const drawCassette = (progress: number, p: Pose): void => {
    const radii = reelRadii(progress);
    const { left, right } = tapeTangents(progress);

    plate(10.2, 9, 106.6, 48.4, 3, 'rgba(0,0,0,0.5)');
    plate(9, 7, 106, 48, 2.6, paint.shell);
    boxPath(9.2, 7.2, 105.6, 47.6, 2.4);
    ctx.lineWidth = 0.4;
    ctx.strokeStyle = 'rgba(152,166,180,0.42)';
    ctx.stroke();
    plate(11.5, 8.5, 101, 38.5, 2, paint.well);
    plate(13.2, 46.2, 97.6, 7.2, 1.6, '#090b0d');

    drawReel(G.supply, radii.supply, p.supply, paint.supply);
    drawReel(G.takeup, radii.takeup, p.takeup, paint.takeup);

    disc(G.guideLeft.x, G.guideLeft.y, 2.15, paint.guideLeft);
    disc(G.guideLeft.x, G.guideLeft.y, 0.6, '#15171a');
    disc(G.guideRight.x, G.guideRight.y, 2.15, paint.guideRight);
    disc(G.guideRight.x, G.guideRight.y, 0.6, '#15171a');

    // Felt pressure pad on its leaf spring.
    line(54.5, 49.4, 69.5, 49.4, 0.45, '#8b724a');
    ctx.fillStyle = '#574231';
    ctx.fillRect(59.5, 49.5, 5, RUN_Y - TAPE_W / 2 - 49.5);

    // One continuous ribbon: supply, left guide, head, capstan, right guide, take-up.
    ctx.beginPath();
    ctx.moveTo(left.from.x, left.from.y);
    ctx.lineTo(left.to.x, left.to.y);
    ctx.arc(G.guideLeft.x, G.guideLeft.y, G.guideLeft.r, left.angle, Math.PI / 2, true);
    ctx.arc(G.guideRight.x, G.guideRight.y, G.guideRight.r, Math.PI / 2, right.angle, true);
    ctx.lineTo(right.from.x, right.from.y);
    ctx.lineWidth = TAPE_W;
    ctx.strokeStyle = '#38241a';
    ctx.stroke();
    ctx.lineWidth = 0.28;
    ctx.strokeStyle = 'rgba(190,140,106,0.6)';
    ctx.stroke();

    disc(G.capstan.x, G.capstan.y, G.capstan.r, paint.capstan);

    // Smoked acrylic window above the reels.
    plate(11.5, 8.5, 101, 38.5, 2, paint.lens);
    ctx.save();
    boxPath(11.5, 8.5, 101, 38.5, 2);
    ctx.clip();
    ctx.fillStyle = paint.glint;
    ctx.beginPath();
    ctx.moveTo(27, 8);
    ctx.lineTo(49, 8);
    ctx.lineTo(27, 48);
    ctx.lineTo(5, 48);
    ctx.closePath();
    ctx.moveTo(53, 8);
    ctx.lineTo(57, 8);
    ctx.lineTo(35, 48);
    ctx.lineTo(31, 48);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    boxPath(11.8, 8.8, 100.4, 37.9, 1.8);
    ctx.lineWidth = 0.5;
    ctx.strokeStyle = paint.lensEdge;
    ctx.stroke();

    drawScrew(11.5, 52.5, 0.6);
    drawScrew(112.5, 52.5, 2.1);

    // Head and pinch roller enter from below and press on the tape's outer face.
    plate(57.5, RUN_Y + TAPE_W / 2, 9, 5.6, 0.8, paint.head);
    line(62, RUN_Y + TAPE_W / 2, 62, 55.4, 0.35, '#121417');
    const { x, y, r } = G.pinch;
    disc(x + 0.5, y + 0.8, r, 'rgba(0,0,0,0.5)');
    disc(x, y, r, paint.pinch);
    const a = p.travel / r;
    disc(x + Math.cos(a) * 2.1, y + Math.sin(a) * 2.1, 0.35, '#65656b');
    disc(x, y, 1.1, paint.pinchCore);
  };

  const drawIndicators = (progress: number, running: boolean): void => {
    plate(119.6, 52.7, 37.8, 6.1, 1.2, '#4b5056');
    plate(120, 53, 37, 5.5, 1, '#070605');
    ctx.fillStyle = paint.amber;
    for (let i = 0; i <= 10; i++) {
      const lit = clamp01(progress * 10 - i + 1); // continuous, so no mark pops on
      const h = i % 5 === 0 ? 3.9 : 2.7;
      const x = 122.5 + i * 3.2;
      const y = 55.75 - h / 2;
      ctx.globalAlpha = 0.05 + 0.11 * lit;
      ctx.fillRect(x - 1.2, y - 0.5, 2.4, h + 1);
      ctx.globalAlpha = 0.26 + 0.52 * lit;
      ctx.fillRect(x - 0.5, y, 1, h);
    }
    ctx.globalAlpha = 1;

    disc(161.5, 55.75, 2.4, '#050506');
    ring(161.5, 55.75, 2.2, 0.4, '#777d84');
    disc(161.5, 55.75, 1.5, running ? paint.ledOn : paint.ledOff);
    if (running) disc(161.5, 55.75, 5, paint.ledHalo);
    disc(161, 55.1, 0.3, 'rgba(255,240,232,0.6)');
  };

  const draw = (progress: number, p: Pose, running: boolean): void => {
    ctx.save();
    try {
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.filter = 'none';
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'round';
      ctx.setLineDash(SOLID);
      ctx.lineDashOffset = 0;
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.clip();

      drawHousing();
      drawFlywheel(p.travel);
      drawCassette(progress, p);
      drawIndicators(progress, running);
      ctx.fillStyle = paint.lip;
      ctx.fillRect(6, 6, 160, 6);
    } finally {
      ctx.restore();
    }
  };

  return {
    tick(tSeconds, progress, running, still) {
      const p = clamp01(progress);
      if (still) {
        wasMoving = false;
        draw(p, restPose(p), running);
        return;
      }
      let current = pose ?? restPose(p);
      const moving = running && Number.isFinite(tSeconds);
      // Only intervals bounded by two running ticks count, so a pause never causes a jump.
      if (moving && wasMoving) current = advancePose(current, tSeconds - lastT, lastProgress, p);
      pose = current;
      wasMoving = moving;
      if (moving) lastT = tSeconds;
      lastProgress = p;
      draw(p, current, running);
    },
  };
}
