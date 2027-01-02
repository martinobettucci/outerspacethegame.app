/** @spec docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
/**
 * Instructional film: the first command settlement on the home world.
 * Every frame is a pure function of (w, h, progress, t, still): no clock, randomness or readback.
 * The scene is composed for 280x127; other ratios reveal more sky, ground and valley around it.
 */
type Ctx = CanvasRenderingContext2D;
type Pt = readonly [x: number, y: number];
type Paint = string | CanvasGradient;
type Tint = (alpha: number) => string;
interface View {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}
export type HomeFilmPose = Readonly<ReturnType<typeof homeFilmPose>>;

export const HOME_FILM_LOOP = 36;
/** Phase frozen by `still`: ship landed, gangway down, passengers on their way. */
export const HOME_FILM_STILL = 28;
const LEAD_IN = 1.3; // t = 0 opens just after the dark loop cut, so the first frame is never blank.
const CHAPTERS = [0, 11.5, 19.5, 21, 23.2] as const; // Glide, approach, touchdown, gangway, disembarkation.
const TOUCHDOWN = 19.5,
  FIRST_STEP = 23.2;
const WIDTH = 280,
  HEIGHT = 127,
  GROUND = 98,
  DECK = 94;
const PAD_X = 440,
  TOWER_X = 496,
  HABITAT_X = 546,
  PORT_CAMERA = 300;
const GEAR_REACH = 12,
  LINK = 7.2,
  TAU = Math.PI * 2;

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));
const tint =
  (rgb: string): Tint =>
  (alpha) =>
    `rgba(${rgb},${clamp01(alpha).toFixed(3)})`;
const teal = tint('94,196,196'),
  cyan = tint('184,246,238'),
  amber = tint('255,190,85'),
  night = tint('3,9,20');
const NIGHT = '#030914',
  RECESS = '#05111f',
  STEEL = '#12344a';
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
const mod = (n: number, size: number): number => ((n % size) + size) % size;
const range = (count: number): number[] => Array.from({ length: count }, (_, i) => i);
function ramp(t: number, from: number, to: number): number {
  const k = clamp01((t - from) / (to - from));
  return k * k * (3 - 2 * k);
}
function hash(n: number): number {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 2 ** 32;
}

/** Choreography, separated from drawing so that it can be checked on its own. */
export function homeFilmPose(t: number, still = false) {
  const phase = still ? HOME_FILM_STILL : mod((Number.isFinite(t) ? t : 0) + LEAD_IN, HOME_FILM_LOOP);
  const camera = PORT_CAMERA * ramp(phase, 0, 11) + 1.5 * Math.sin(phase * 0.4);
  const altitude = 44 * (1 - ramp(phase, 7, 16)) + 14 * (1 - ramp(phase, 15, TOUCHDOWN));
  const settled = Math.max(0, phase - TOUCHDOWN);
  const compression = 2 * (1 - Math.exp(-4 * settled) * Math.cos(6 * settled));
  return {
    phase, // Seconds inside the loop: the only time source of the drawing code.
    altitude, // Clearance between the deployed feet and the pad deck.
    camera,
    compression,
    lift: 9 * (1 - ramp(phase, 0, 10)), // Downward shift of the near ground while the camera is high.
    ship: {
      // Belly centre, in logical screen units.
      x: lerp(74, PAD_X - camera, ramp(phase, 6, 15.5)),
      y: DECK - GEAR_REACH + compression - altitude,
      scale: lerp(0.14, 1, ramp(phase, 6, 14)),
      tilt: -0.1 * (1 - ramp(phase, 13.5, 17)),
    },
    gear: ramp(phase, 12, 16.5),
    thrust: ramp(phase, 11, 13) * (1 - ramp(phase, TOUCHDOWN, 20.4)),
    gangway: ramp(phase, 21, FIRST_STEP),
    shade: Math.max(ramp(phase, 34.3, 35.8), 1 - ramp(phase, 0, 1.2)), // Hides the loop cut.
    chapter: CHAPTERS.filter((start) => start <= phase).length - 1,
  };
}

/** The only place that touches the state stack: balanced even if a draw call throws. */
function scoped(c: Ctx, draw: () => void): void {
  c.save();
  try {
    draw();
  } finally {
    c.restore();
  }
}
function at(c: Ctx, x: number, y: number, draw: () => void): void {
  scoped(c, () => {
    c.translate(x, y);
    draw();
  });
}
function trace(c: Ctx, points: readonly Pt[], close = true): void {
  c.beginPath();
  points.forEach(([x, y], i) => {
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  });
  if (close) c.closePath();
}
function oval(c: Ctx, x: number, y: number, rx: number, ry = rx, from = 0, to = TAU): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, from, to);
}
function flood(c: Ctx, paint: Paint): void {
  c.fillStyle = paint;
  c.fill();
}
function disc(c: Ctx, x: number, y: number, r: number, paint: Paint): void {
  oval(c, x, y, r);
  flood(c, paint);
}
/** Strokes the current path as an oscilloscope beam: faint wide halo, then a fine core. */
function beam(c: Ctx, color: string, width = 0.45): void {
  const alpha = c.globalAlpha;
  c.strokeStyle = color;
  for (const [spread, strength] of [
    [4.5, 0.16],
    [1, 1],
  ] as const) {
    c.globalAlpha = alpha * strength;
    c.lineWidth = width * spread;
    c.stroke();
  }
}
function wire(c: Ctx, points: readonly Pt[], color: string, width = 0.45): void {
  trace(c, points, false);
  beam(c, color, width);
}
function solid(c: Ctx, points: readonly Pt[], fill: Paint, edge: string, width = 0.45): void {
  trace(c, points);
  flood(c, fill);
  beam(c, edge, width);
}
function box(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: Paint,
  edge: string,
  width = 0.4,
): void {
  solid(
    c,
    [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ],
    fill,
    edge,
    width,
  );
}
function patch(c: Ctx, x: number, y: number, w: number, h: number, fill: Paint): void {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
}
function shaded(
  gradient: CanvasGradient,
  ...stops: (readonly [offset: number, color: string])[]
): CanvasGradient {
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  return gradient;
}
function vertical(c: Ctx, y0: number, y1: number, top: string, bottom: string): CanvasGradient {
  return shaded(c.createLinearGradient(0, y0, 0, y1), [0, top], [1, bottom]);
}
/** Cylindrical plate, lit from the left like the crescent. */
function metal(c: Ctx, x0: number, x1: number): CanvasGradient {
  return shaded(
    c.createLinearGradient(x0, 0, x1, 0),
    [0, '#0d2c40'],
    [0.27, '#437f8b'],
    [0.5, '#1b4a5e'],
    [1, '#081a2b'],
  );
}
function glow(c: Ctx, x: number, y: number, r: number, color: Tint, strength: number): void {
  const halo = c.createRadialGradient(x, y, 0, x, y, r);
  disc(c, x, y, r, shaded(halo, [0, color(strength)], [0.4, color(strength * 0.35)], [1, color(0)]));
}

function drawSky(c: Ctx, v: View, p: HomeFilmPose): void {
  const width = v.x1 - v.x0,
    r = 19;
  patch(
    c,
    v.x0,
    v.y0,
    width,
    v.y1 - v.y0,
    shaded(c.createLinearGradient(0, v.y0, 0, GROUND), [0, NIGHT], [0.55, '#071a30'], [1, '#134354']),
  );
  for (const i of range(96)) {
    const x = v.x0 + mod(hash(i) * width - p.camera * 0.03, width),
      size = 0.35 + hash(i + 400) * 0.6;
    const twinkle = 0.75 + 0.25 * Math.sin(p.phase * (0.5 + hash(i + 600)) + i);
    patch(c, x, lerp(v.y0, 74, hash(i + 200)), size, size, cyan((0.25 + hash(i + 800) * 0.6) * twinkle));
  }
  at(c, 80 - p.camera * 0.06, 28, () => {
    c.rotate(0.42);
    glow(c, -4, 0, r * 1.9, teal, 0.24);
    disc(c, 0, 0, r, '#061424');
    oval(c, 0, 0, r, r, Math.PI / 2, Math.PI * 1.5); // Sunlit limb, closed by the terminator.
    c.ellipse(0, 0, r * 0.55, r, 0, Math.PI * 1.5, Math.PI / 2, true);
    flood(
      c,
      shaded(
        c.createLinearGradient(-r, 0, -r * 0.25, 0),
        [0, '#d8fbf2'],
        [0.35, '#5fb0b2'],
        [1, '#143c4e'],
      ),
    );
    oval(c, 0, 0, r * 1.6, r * 0.25, 0, Math.PI);
    beam(c, cyan(0.35), 0.35);
  });
}

function drawRidge(
  c: Ctx,
  v: View,
  offset: number,
  base: number,
  amp: number,
  seed: number,
  fill: Paint,
  edge: string,
): void {
  const step = 5; // Samples are anchored to the terrain, so the crest never shimmers while panning.
  const crest: Pt[] = [];
  for (let i = Math.floor((v.x0 + offset) / step) - 1; (i - 1) * step < v.x1 + offset; i += 1) {
    const u = i * step;
    const swell =
      Math.sin(u * 0.027 + seed) +
      0.55 * Math.sin(u * 0.071 + seed * 2.3) +
      0.25 * Math.sin(u * 0.19 + seed * 3.1);
    crest.push([u - offset, base - amp * Math.min(0.85, Math.max(-0.6, swell))]);
  }
  trace(c, [[v.x0 - 12, v.y1], ...crest, [v.x1 + 12, v.y1]]);
  flood(c, fill);
  wire(c, crest, edge);
  wire(
    c,
    crest.map(([x, y]): Pt => [x, y + 3.5]),
    teal(0.13),
    0.3,
  );
}

function drawDistantWorks(c: Ctx, v: View, p: HomeFilmPose): void {
  const cell = 31,
    offset = p.camera * 0.5;
  for (let i = Math.floor((v.x0 + offset) / cell) - 1; i * cell < v.x1 + offset; i += 1) {
    const tall = 11 + hash(i + 300) * 15;
    at(c, i * cell - offset + hash(i + 900) * 8, GROUND - 2 + p.lift * 0.5, () => {
      const fill = vertical(c, -tall, 0, '#174354', '#0a2233');
      if (hash(i) < 0.5) {
        solid(
          c,
          [
            [0, 0],
            [1.2, -tall],
            [4.2, -tall],
            [5.4, 0],
          ],
          fill,
          teal(0.4),
          0.35,
        );
        wire(
          c,
          range(6).map(
            (n): Pt => [2.7 + n * 1.4 + Math.sin(p.phase * 0.8 - n * 0.9) * n * 0.3, -tall - 1 - n * 2],
          ),
          cyan(0.14),
          0.7,
        );
      } else {
        solid(
          c,
          [
            [0, 0],
            [0, -7],
            [5, -10],
            [18, -10],
            [18, 0],
          ],
          fill,
          teal(0.4),
          0.35,
        );
        for (const n of range(4)) patch(c, 3 + n * 3.6, -5, 1.6, 0.8, amber(0.4));
      }
    });
  }
}

// Valley modules are 84 units wide; origin at ground level, heights are negative.
function drawRefinery(c: Ctx, now: number): void {
  wire(
    c,
    [
      [12, -34],
      [12, -44],
      [26, -44],
      [26, -18],
      [40, -18],
      [40, -8],
      [62, -8],
    ],
    teal(0.6),
    0.8,
  );
  for (const [x, w, h] of [
    [8, 9, 40],
    [34, 10, 31],
    [21, 9, 52],
    [60, 22, 14],
  ] as const)
    box(c, x, -h, w, h, metal(c, x, x + w), teal(0.8));
  box(c, 22.8, -49, 5.4, 45, RECESS, cyan(0.6), 0.3);
  for (const n of range(8)) {
    // Distillation trays with rising fractions.
    patch(c, n % 2 === 0 ? 22.8 : 24.4, -8 - n * 5.2, 3.8, 0.5, cyan(0.65));
    patch(c, 23.4, -9.4 - n * 5.2, 4.2, 1.2, amber(0.22 + 0.18 * Math.sin(now * 1.5 - n * 0.8)));
  }
  wire(
    c,
    [
      [52, 0],
      [52, -44],
      [49, 0],
      [55, 0],
      [52, -30],
    ],
    teal(0.7),
  );
  glow(c, 52, -47, 9, amber, 0.4);
  solid(
    c,
    [
      [51, -44],
      [50.6, -47],
      [52 + Math.sin(now * 2.2) * 1.2, -52],
      [53.4, -47],
      [53, -44],
    ],
    amber(0.75),
    amber(0.9),
    0.3,
  );
}

function drawTankFarm(c: Ctx, now: number): void {
  for (const x of [4, 34]) {
    const level = -11 - 4 * Math.sin(now * 0.3 + x);
    box(c, x, -26, 26, 26, metal(c, x, x + 26), teal(0.8));
    box(c, x + 3, -23, 20, 21, RECESS, cyan(0.6), 0.35);
    patch(c, x + 3, level, 20, -2 - level, vertical(c, level, -2, teal(0.65), teal(0.15)));
    wire(
      c,
      range(5).map((n): Pt => [x + 3 + n * 5, level + Math.sin(now * 1.4 + n) * 0.35]),
      cyan(0.85),
      0.4,
    );
    patch(c, x + 11, level - 1.4, 4, 1.4, amber(0.9));
  }
  wire(
    c,
    [
      [64, 0],
      [67, -9],
      [73, -2],
      [79, -9],
      [82, 0],
    ],
    teal(0.7),
    0.6,
  );
  disc(
    c,
    73,
    -16,
    9.5,
    shaded(
      c.createRadialGradient(69, -20, 0, 73, -16, 10),
      [0, '#79b9ba'],
      [0.45, '#235468'],
      [1, '#0a2033'],
    ),
  );
  beam(c, cyan(0.65));
}

function drawFoundry(c: Ctx, now: number): void {
  const roof = [2, 18, 34, 50].flatMap((x): Pt[] => [
    [x, -24],
    [x + 16, -32],
  ]);
  const trolley = 40 + 22 * Math.sin(now * 0.45);
  solid(c, [[2, 0], ...roof, [66, -24], [80, -24], [80, 0]], metal(c, 2, 80), teal(0.8));
  box(c, 5, -21, 72, 19, RECESS, cyan(0.6), 0.35);
  glow(c, 15, -5, 16, amber, 0.5);
  solid(
    c,
    [
      [9, -2],
      [10, -11],
      [20, -11],
      [21, -2],
    ],
    vertical(c, -11, -2, amber(0.95), STEEL),
    amber(0.8),
  );
  wire(
    c,
    [
      [6, -18],
      [76, -18],
    ],
    teal(0.8),
    0.7,
  );
  box(c, trolley - 3, -19.5, 6, 2.4, STEEL, amber(0.9), 0.35);
  wire(
    c,
    [
      [trolley, -17],
      [trolley, -11],
      [trolley - 2, -9],
      [trolley + 2, -9],
    ],
    amber(0.8),
    0.35,
  );
  for (const n of range(6)) patch(c, 24 + mod(n * 8 + now * 3, 48), -4.5, 3.4, 1.7, amber(0.7 - n * 0.06));
}

function drawGround(c: Ctx, v: View, p: HomeFilmPose): void {
  const a = v.x0 + p.camera,
    b = v.x1 + p.camera;
  patch(c, a, GROUND, b - a, v.y1 - GROUND, vertical(c, GROUND, v.y1, '#123a4a', NIGHT));
  c.beginPath();
  for (let x = Math.floor(a / 7) * 7; x < b; x += 7) {
    c.moveTo(x + 3, GROUND);
    c.lineTo(x, GROUND + 3);
  }
  beam(c, teal(0.28), 0.3);
  wire(
    c,
    [
      [a, GROUND],
      [b, GROUND],
    ],
    cyan(0.75),
    0.55,
  );
  box(c, a - 2, 103.5, b - a + 4, 3.5, RECESS, teal(0.45), 0.3);
  c.setLineDash([3, 6]);
  c.lineDashOffset = mod(a - p.phase * 5, 9); // Dashes belong to the pipe, not to the screen.
  wire(
    c,
    [
      [a, 105.25],
      [b, 105.25],
    ],
    amber(0.6),
    0.6,
  );
  c.setLineDash([]);
}

function drawPad(c: Ctx, p: HomeFilmPose): void {
  const tram = lerp(PAD_X, HABITAT_X, 0.5 - 0.5 * Math.cos(p.phase * 0.35));
  box(c, PAD_X - 16, 111, HABITAT_X - PAD_X + 30, 7, RECESS, teal(0.65));
  box(c, tram - 6, 112.5, 12, 4, metal(c, tram - 6, tram + 6), amber(0.9));
  for (const x of [PAD_X - 15, PAD_X + 15]) {
    // Shock columns loaded by the landing.
    box(c, x - 3, GROUND, 6, 12, STEEL, teal(0.6));
    patch(c, x - 1.2, GROUND + p.compression, 2.4, 9, amber(0.65));
  }
  solid(
    c,
    [
      [PAD_X - 38, GROUND],
      [PAD_X - 33, DECK],
      [PAD_X + 33, DECK],
      [PAD_X + 38, GROUND],
    ],
    metal(c, PAD_X - 38, PAD_X + 38),
    cyan(0.85),
  );
  for (const n of range(9)) {
    const pulse = 0.3 + 0.7 * Math.max(0, Math.cos(p.phase * 2 - Math.abs(n - 4) * 0.8));
    patch(
      c,
      PAD_X - 29.2 + n * 7,
      DECK + 1.2,
      2.4,
      0.9,
      amber(pulse * lerp(0.35, 1, ramp(p.phase, 9, 11))),
    );
  }
}

function drawTower(c: Ctx, now: number): void {
  solid(
    c,
    [
      [-7, 0],
      [-4.5, -10],
      [-4.5, -52],
      [4.5, -52],
      [4.5, -10],
      [7, 0],
    ],
    metal(c, -7, 7),
    cyan(0.8),
  );
  box(c, -2.5, -50, 5, 63, RECESS, teal(0.6), 0.3);
  for (const n of range(10)) patch(c, -2.5, -45 + n * 6, 1.3, 0.4, cyan(0.6));
  box(c, -1.6, -17 + 28 * Math.cos(now * 0.5), 3.2, 4.4, amber(0.55), amber(0.95), 0.3); // Lift car.
  patch(c, -6.4, -6, 1.8, 6, amber(0.85));
  solid(
    c,
    [
      [-8, -52],
      [-12, -58],
      [-10, -64],
      [10, -64],
      [12, -58],
      [8, -52],
    ],
    metal(c, -12, 12),
    cyan(0.9),
  );
  solid(
    c,
    [
      [-10.6, -58],
      [-9.2, -62.4],
      [9.2, -62.4],
      [10.6, -58],
    ],
    vertical(c, -62.4, -58, amber(0.9), amber(0.3)),
    amber(0.8),
    0.3,
  );
  for (const x of [-5, 1, 6]) patch(c, x - 0.7, -60.8, 1.4, 2.8, NIGHT); // Controllers against the lit cab.
  wire(
    c,
    [
      [0, -64],
      [0, -76],
      [-2.5, -64],
      [2.5, -64],
      [0, -71],
    ],
    teal(0.85),
    0.4,
  );
  oval(c, 0, -69, Math.max(0.6, 7 * Math.abs(Math.cos(now * 0.7))), 1.5);
  beam(c, cyan(0.8));
  glow(c, 0, -76, 4, amber, 0.55 + 0.35 * Math.sin(now * 1.8));
}

function drawHabitat(c: Ctx, now: number): void {
  box(c, -37, -7, 12, 7, metal(c, -37, -25), teal(0.8));
  patch(c, -36, -5.5, 1.6, 5.5, amber(0.7));
  for (const [r, fill, edge] of [
    [29, metal(c, -29, 29), cyan(0.9)],
    [27, RECESS, teal(0.6)],
  ] as const) {
    oval(c, 0, 0, r, r, Math.PI, TAU);
    c.closePath();
    flood(c, fill);
    beam(c, edge);
  }
  for (const [deck, half, rooms] of [
    [0, 25.5, 7],
    [1, 21.7, 6],
    [2, 13, 4],
  ] as const) {
    const floor = -deck * 8,
      size = (half * 2) / rooms;
    for (const n of range(rooms)) {
      const x = -half + n * size,
        lit = hash(deck * 31 + n + 40) > 0.4;
      patch(
        c,
        x + 0.4,
        floor - 6.4,
        size - 0.8,
        5.8,
        vertical(c, floor - 6.4, floor, lit ? amber(0.6) : teal(0.35), teal(0.08)),
      );
      if (deck === 2)
        wire(
          c,
          [
            [x + 1.4, floor - 3],
            [x + 2.4, floor - 0.8],
            [x + 3.4, floor - 3.6],
          ],
          cyan(0.7),
          0.35,
        ); // Greenhouse.
      else patch(c, x + size / 2 + Math.sin(now * 0.5 + n * 2) * 1.6, floor - 3.2, 0.8, 2.6, NIGHT);
    }
    wire(
      c,
      [
        [-half, floor - 0.3],
        [half, floor - 0.3],
      ],
      cyan(0.7),
      0.4,
    );
  }
  box(c, -1.8, -26, 3.6, 39, STEEL, teal(0.8), 0.35);
  patch(c, -1, lerp(-24, 9, 0.5 + 0.5 * Math.sin(now * 0.6)), 2, 3, amber(0.9));
}

function drawNearWorld(c: Ctx, v: View, p: HomeFilmPose): void {
  const pitch = 92,
    modules = [drawRefinery, drawTankFarm, drawFoundry] as const;
  drawGround(c, v, p);
  for (let k = Math.floor((v.x0 + p.camera) / pitch) - 1; k * pitch < v.x1 + p.camera; k += 1) {
    const reserved = k * pitch + 84 > PAD_X - 76 && k * pitch < HABITAT_X + 44;
    if (!reserved) at(c, k * pitch, GROUND, () => modules[mod(k, modules.length)]?.(c, p.phase));
  }
  drawPad(c, p);
  at(c, TOWER_X, GROUND, () => drawTower(c, p.phase));
  at(c, HABITAT_X, GROUND, () => drawHabitat(c, p.phase));
  const dust = 0.4 * ramp(p.phase, 17.4, 18.8) * (1 - ramp(p.phase, 19.8, 23));
  if (dust > 0)
    for (const n of range(5)) {
      oval(c, PAD_X, DECK, 9 + n * 6 + (p.phase - 17.4) * 3.5, 1 + n * 0.7, Math.PI, TAU);
      beam(c, cyan(dust * (1 - n * 0.16)));
    }
}

/** Two rigid links solved between hip and ankle; the knee folds up into the hull when stowed. */
function drawLeg(c: Ctx, hipX: number, dir: 1 | -1, p: HomeFilmPose): void {
  const dx = dir * lerp(4, 2, p.gear),
    dy = lerp(0.2, GEAR_REACH - p.compression, p.gear),
    footX = hipX + dx;
  const reach = Math.min(LINK * 2, Math.hypot(dx, dy));
  const bow = (dir * Math.sqrt(Math.max(0, LINK ** 2 - reach ** 2 / 4))) / reach;
  const hip: Pt = [hipX, -1],
    ankle: Pt = [footX, dy - 1],
    knee: Pt = [hipX + dx / 2 + dy * bow, dy / 2 - 1 - dx * bow];
  wire(
    c,
    [
      [hipX - dir * 4.5, -1.5],
      [lerp(hipX, knee[0], 0.7), lerp(-1, knee[1], 0.7)],
    ],
    cyan(0.8),
    0.6,
  );
  wire(c, [hip, knee, ankle], STEEL, 2);
  wire(c, [hip, knee, ankle], amber(0.95), 0.75);
  for (const [x, y] of [hip, knee, ankle]) {
    disc(c, x, y, 1, NIGHT);
    beam(c, amber(1), 0.4);
  }
  solid(
    c,
    [
      [footX - 3.2, dy],
      [footX - 2.2, dy - 1.2],
      [footX + 2.2, dy - 1.2],
      [footX + 3.2, dy],
    ],
    STEEL,
    amber(0.95),
  );
}

function drawPlumes(c: Ctx, p: HomeFilmPose): void {
  const cruise = 1 - ramp(p.phase, 12, 15.5);
  trace(c, [
    [-27, -6.5],
    [-50 - Math.sin(p.phase * 3) * 2, -4.5],
    [-27, -2.5],
  ]);
  flood(c, shaded(c.createLinearGradient(-27, 0, -50, 0), [0, cyan(0.8 * cruise)], [1, cyan(0)]));
  if (p.thrust <= 0) return;
  const length = Math.min(17, p.altitude + GEAR_REACH - p.compression);
  for (const x of [-7, 0]) {
    trace(c, [
      [x - 1.4, 1.4],
      [x + 1.4, 1.4],
      [x + 3, length],
      [x - 3, length],
    ]);
    flood(c, vertical(c, 1.4, length, amber(0.85 * p.thrust), amber(0)));
    for (const n of range(3)) {
      const k = mod(n / 3 + p.phase * 0.7, 1);
      oval(c, x, lerp(1.4, length, k), 1.4 + k * 1.4, 0.5);
      beam(c, amber(p.thrust * (1 - k) * 0.8), 0.3);
    }
  }
}

/** Local origin at the belly centre, nose to the right. */
function drawShip(c: Ctx, p: HomeFilmPose): void {
  c.globalAlpha = ramp(p.phase, 4.8, 6.5);
  glow(c, 0, -2, 9, cyan, 0.8 * (1 - p.ship.scale)); // Distant spark before the hull is readable.
  c.scale(p.ship.scale, p.ship.scale);
  c.rotate(p.ship.tilt);
  drawPlumes(c, p);
  solid(
    c,
    [
      [-24, -7.5],
      [-28, -8.5],
      [-28, -1.5],
      [-24, -2.5],
    ],
    STEEL,
    teal(0.85),
  );
  for (const x of [-7, 0])
    solid(
      c,
      [
        [x - 1.2, -0.5],
        [x + 1.2, -0.5],
        [x + 1.9, 1.6],
        [x - 1.9, 1.6],
      ],
      STEEL,
      amber(0.4 + 0.5 * p.thrust),
      0.35,
    );
  const hull: readonly Pt[] = [
    [-24, -7],
    [-20, -12.5],
    [-6, -15],
    [8, -15],
    [17, -11.5],
    [25, -5],
    [22, -1.5],
    [14, 0],
    [-19, 0],
    [-24, -2],
  ];
  solid(c, hull, vertical(c, -15, 0, '#5d9ea4', '#0d2a3e'), cyan(0.95), 0.6);
  // Longitudinal cutaway: propellant sphere, passenger deck, airlock, flight deck.
  solid(
    c,
    [
      [-21, -7],
      [-18.5, -11],
      [-6, -13.2],
      [7.4, -13.2],
      [13, -11],
      [13, -2.4],
      [-20, -2.4],
    ],
    RECESS,
    teal(0.7),
    0.35,
  );
  disc(c, -14, -6.8, 3.9, STEEL);
  beam(c, cyan(0.75), 0.35);
  oval(c, -14, -6.8, 3.2, 3.2, 0.1, Math.PI - 0.1);
  flood(c, amber(0.65));
  wire(
    c,
    [
      [-8.6, -12.6],
      [-8.6, -2.4],
      [-8.6, -7.6],
      [6, -7.6],
    ],
    cyan(0.75),
  );
  for (const x of [-6.6, -3.2, 0.2, 3.6])
    wire(
      c,
      [
        [x, -11],
        [x + 0.4, -8.8],
        [x + 1.9, -8.8],
      ],
      amber(0.85),
    ); // Seats.
  box(c, 9.6, -7.4, 3.6, 6.6, amber(0.15 + 0.4 * p.gangway), amber(0.8), 0.35);
  solid(
    c,
    [
      [14.6, -10.6],
      [16.6, -10],
      [22.2, -5.6],
      [14.6, -5.6],
    ],
    vertical(c, -10.6, -5.6, cyan(0.75), teal(0.2)),
    cyan(0.9),
    0.35,
  );
  drawLeg(c, -14, -1, p);
  drawLeg(c, 5, 1, p);
  if (p.gangway <= 0) return;
  const foot: Pt = [lerp(13, 27, p.gangway), lerp(-1, GEAR_REACH - p.compression, p.gangway)];
  wire(
    c,
    [
      [13, -1],
      [lerp(13, foot[0], 0.55), lerp(-1, foot[1], 0.55)],
    ],
    STEEL,
    2,
  );
  wire(c, [[13, -1], foot], amber(0.95), 0.8);
  wire(c, [[13, -4], [foot[0], foot[1] - 3], foot], amber(0.6), 0.3);
}

/** Point at a given arc length of a polyline; undefined outside it. */
function along(route: readonly Pt[], distance: number): Pt | undefined {
  let left = distance;
  for (const [i, to] of route.entries()) {
    const from = route[i - 1];
    if (!from || left < 0) continue;
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (left < length) return [lerp(from[0], to[0], left / length), lerp(from[1], to[1], left / length)];
    left -= length;
  }
  return undefined;
}

function drawPassengers(c: Ctx, p: HomeFilmPose): void {
  const route: readonly Pt[] = [
    [13, p.ship.y - 1],
    [27, DECK],
    [33, DECK],
    [38, GROUND],
    [51, GROUND],
  ];
  for (const i of range(8)) {
    const walked = (p.phase - FIRST_STEP - i * 0.85) * 8,
      stride = Math.sin(walked * 1.5) * 0.9;
    const place = along(route, walked);
    if (place)
      at(c, PAD_X - p.camera + place[0], place[1], () => {
        wire(
          c,
          [
            [-stride, 0],
            [0, -1.9],
            [stride, 0],
          ],
          cyan(0.95),
        );
        patch(c, -1.2, -3.7, 0.9, 1.7, teal(0.95));
        patch(c, -0.5, -3.8, 1.1, 2.1, cyan(1));
        disc(c, 0.1, -4.6, 0.8, cyan(1));
        patch(c, 0.2, -4.9, 0.7, 0.5, amber(1));
      });
  }
}

function drawGuidance(c: Ctx, p: HomeFilmPose): void {
  const { x, y, scale } = p.ship;
  c.globalAlpha = ramp(p.phase, 9, 11) * (1 - ramp(p.phase, 19.6, 21));
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const cx = x + sx * (30 * scale + 3),
        cy = y - 2 * scale + sy * (16 * scale + 3);
      wire(
        c,
        [
          [cx - sx * 4, cy],
          [cx, cy],
          [cx, cy - sy * 3],
        ],
        amber(0.7),
        0.4,
      );
    }
  c.setLineDash([1.5, 2.5]);
  wire(
    c,
    [
      [x, y + 14 * scale],
      [PAD_X - p.camera, DECK],
    ],
    amber(0.45),
    0.35,
  );
}

function drawGlass(c: Ctx, v: View, p: HomeFilmPose, progress: number): void {
  const width = v.x1 - v.x0,
    height = v.y1 - v.y0,
    cx = (v.x0 + v.x1) / 2,
    cy = (v.y0 + v.y1) / 2;
  const sweep = v.y0 + mod(p.phase / 6, 1) * (height + 30) - 30;
  patch(c, v.x0, v.y0, width, height, night(p.shade));
  patch(c, v.x0, sweep, width, 30, vertical(c, sweep, sweep + 30, teal(0), teal(0.055)));
  c.beginPath();
  for (let y = v.y0; y < v.y1; y += 2) c.rect(v.x0, y, width, 0.7);
  flood(c, night(0.2));
  const falloff = c.createRadialGradient(
    cx,
    cy,
    Math.min(width, height) * 0.35,
    cx,
    cy,
    Math.hypot(width, height) / 2,
  );
  patch(c, v.x0, v.y0, width, height, shaded(falloff, [0, night(0)], [1, night(0.72)]));
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const x = cx + sx * (width / 2 - 3),
        y = cy + sy * (height / 2 - 3);
      wire(
        c,
        [
          [x - sx * 7, y],
          [x, y],
          [x, y - sy * 7],
        ],
        teal(0.55),
      );
    }
  CHAPTERS.forEach((start, i) => {
    // Inset reel position: one mark per chapter, the running one fills in amber.
    const x = v.x1 - 50 + i * 8,
      color = i === p.chapter ? amber : teal;
    const filled = clamp01((p.phase - start) / ((CHAPTERS[i + 1] ?? HOME_FILM_LOOP) - start));
    box(c, x, v.y0 + 7, 6, 1.8, night(0.6), color(0.6), 0.3);
    patch(c, x, v.y0 + 7, 6 * filled, 1.8, color(0.8));
  });
  patch(c, v.x0 + 14, v.y1 - 3.2, width - 28, 0.4, teal(0.2));
  patch(c, v.x0 + 14, v.y1 - 3.2, (width - 28) * progress, 0.4, cyan(0.7));
}

/**
 * Draws one complete opaque frame into the rectangle (0, 0, w, h) of the caller's current transform.
 * `progress` (0..1) only drives the lower trim; `still` freezes a rich frame for reduced motion.
 */
export function homeFilm(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  t: number,
  still: boolean,
): void {
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return;
  const p = homeFilmPose(t, still),
    unit = Math.min(w / WIDTH, h / HEIGHT);
  // The extra field is bounded: extreme ratios stay cheap and fall back to plain midnight glass.
  const sideways = Math.min((w / unit - WIDTH) / 2, WIDTH),
    upright = Math.min(h / unit - HEIGHT, 300);
  const v: View = {
    x0: -sideways,
    x1: WIDTH + sideways,
    y0: -upright * 0.65,
    y1: HEIGHT + upright * 0.35,
  };
  scoped(ctx, () => {
    Object.assign(ctx, {
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      shadowColor: 'transparent',
      shadowBlur: 0,
      filter: 'none',
    });
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.setLineDash([]);
    patch(ctx, 0, 0, w, h, NIGHT);
    ctx.translate(w / 2 - (WIDTH / 2) * unit, (h - (v.y0 + v.y1) * unit) / 2);
    ctx.scale(unit, unit);
    trace(ctx, [
      [v.x0, v.y0],
      [v.x1, v.y0],
      [v.x1, v.y1],
      [v.x0, v.y1],
    ]);
    ctx.clip();
    drawSky(ctx, v, p);
    drawRidge(
      ctx,
      v,
      p.camera * 0.12,
      74,
      11,
      0.8,
      vertical(ctx, 62, GROUND, '#123c50', '#0b2a3c'),
      teal(0.45),
    );
    drawRidge(
      ctx,
      v,
      p.camera * 0.28,
      84 + p.lift * 0.25,
      8,
      3.7,
      vertical(ctx, 74, GROUND, '#0f3345', '#0a2234'),
      teal(0.6),
    );
    drawDistantWorks(ctx, v, p);
    at(ctx, -p.camera, p.lift, () => drawNearWorld(ctx, v, p));
    scoped(ctx, () => drawGuidance(ctx, p));
    at(ctx, p.ship.x, p.ship.y, () => drawShip(ctx, p));
    drawPassengers(ctx, p);
    drawGlass(ctx, v, p, Number.isFinite(progress) ? clamp01(progress) : 0);
  });
}
