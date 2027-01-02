/** @spec docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
/**
 * Film-école « ferme sous voûte » : coupe animée d'une serre hydroponique enterrée.
 * `farmPose` calcule la cinématique pure ; `farmFilm` la dessine dans un écran logique 280 x 127.
 * Tout dérive du temps écoulé : aucun état, aucun hasard, aucune lecture du canvas.
 */

/** Durée de la boucle, en secondes : chaque travée est récoltée une fois par boucle. */
export const FARM_FILM_LOOP = 18;

export interface FarmPose {
  /** Croissance 0..1 des six travées : étage haut (0-2) puis étage bas (3-5). */
  readonly crops: readonly number[];
  /** Tête de récolte ; `reach` : demi-ouverture du peigne, `cutting` : intensité 0..1 de la lame. */
  readonly head: Readonly<{ x: number; y: number; reach: number; cutting: number; carrying: boolean }>;
  /** Chute 0..1 de la récolte vers la caisse, ou `null` hors déversement. */
  readonly fall: number | null;
  /** Caisses, de la plus récente (sous le bras) à la plus ancienne (sortie du dépôt). */
  readonly crates: readonly Readonly<{ x: number; y: number; loaded: boolean }>[];
  /** Avance du convoyeur dans le service courant et ouverture de la trappe du dépôt, 0..1. */
  readonly travel: number;
  readonly hatch: number;
}

type Ctx = CanvasRenderingContext2D;
type Point = readonly [number, number];
type Paint = string | CanvasGradient;
/** Cadre visible en unités logiques ; il déborde de 280 x 127 selon le ratio. */
interface View {
  readonly l: number;
  readonly t: number;
  readonly r: number;
  readonly b: number;
}
interface Bay {
  readonly x: number;
  readonly base: number;
  readonly tall: number;
}

const W = 280,
  H = 127,
  TAU = Math.PI * 2;
const UPPER = 61,
  LOWER = 91,
  DECK = 99;
const BAYS: readonly Bay[] = [UPPER, LOWER].flatMap((base) =>
  [64, 104, 144].map((x) => ({ x, base, tall: base === UPPER ? 22 : 19 })),
);
/** Ordre de passage du bras : alterne les étages pour étaler les stades de croissance. */
const ORDER: readonly number[] = [0, 4, 2, 3, 1, 5];
const SERVICE = FARM_FILM_LOOP / ORDER.length;
const CUT = 0.42,
  RELEASE = 0.88,
  SETTLED = 0.93;
/** Image fixe : bras chargé, caisse engagée dans la trappe, six stades visibles. */
const STILL_TIME = (4 + 0.59) * SERVICE;
const DROP_X = 188,
  DROP_Y = 80,
  CLEAR_Y = 33;
/** Trajet des caisses : monte-charge, convoyeur, puis noria du dépôt. Un segment par service. */
const ROUTE: readonly Point[] = [
  [DROP_X, 108],
  [DROP_X, 92],
  [226, 92],
  [226, 76],
  [226, 60],
  [226, 44],
  [252, 44],
  [252, 60],
  [252, 76],
  [252, 92],
  [252, 108],
];

const C = {
  night: '#030a18',
  deep: '#06111f',
  steelLit: '#7fa9ae',
  steel: '#35586a',
  steelDark: '#152c3d',
  cyan: '#8ff3ea',
  teal: '#3fa9a6',
  dim: '#1d4a58',
  water: '#2f9fc0',
  waterDeep: '#0d4562',
  amber: '#ffc24d',
  amberLit: '#ffe9a8',
  amberDark: '#a8651c',
  leafLit: '#b9f0c4',
  leaf: '#1f6f66',
} as const;

const clamp = (v: number): number => (v > 0 ? Math.min(v, 1) : 0);
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const mod = (v: number, n: number): number => ((v % n) + n) % n;
/** Rampe lissée de 0 à 1 entre deux instants. */
const ramp = (v: number, from: number, to: number): number => {
  const k = clamp((v - from) / (to - from));
  return k * k * (3 - 2 * k);
};
/** Oscillation qui boucle exactement : `turns` doit être entier. */
const wave = (time: number, turns: number, shift = 0): number =>
  Math.sin((time / FARM_FILM_LOOP) * TAU * turns + shift);

function pick<T>(list: readonly T[], index: number): T {
  const value = list[index];
  if (value === undefined) throw new RangeError(`farmFilm: index ${index} hors limites`);
  return value;
}

/** État mécanique complet à l'instant `t` (secondes, négatif admis). */
export function farmPose(t: number): FarmPose {
  const time = mod(Number.isFinite(t) ? t : 0, FARM_FILM_LOOP);
  const slot = Math.min(ORDER.length - 1, Math.floor(time / SERVICE));
  const p = time / SERVICE - slot;
  const bay = pick(BAYS, pick(ORDER, slot));
  const dip = ramp(p, 0.22, 0.36) - ramp(p, 0.44, 0.56);
  const pour = ramp(p, 0.76, 0.87) - ramp(p, SETTLED, 1);
  const travel = ramp(p, 0.35, 0.75);
  return {
    crops: BAYS.map((_, index) => {
      const age = mod(time - (ORDER.indexOf(index) + CUT) * SERVICE, FARM_FILM_LOOP) / FARM_FILM_LOOP;
      return 1 - (1 - clamp(age / 0.92)) ** 1.6;
    }),
    head: {
      x: mix(DROP_X, bay.x, ramp(p, 0.02, 0.24) - ramp(p, 0.54, 0.78)),
      y: CLEAR_Y + (bay.base - 7 - CLEAR_Y) * dip + (DROP_Y - CLEAR_Y) * pour,
      reach: 5 + 9 * (ramp(p, 0.16, 0.28) - ramp(p, 0.46, 0.58)),
      cutting: ramp(p, 0.36, 0.4) - ramp(p, 0.44, 0.48),
      carrying: p >= CUT && p < RELEASE,
    },
    fall: p >= RELEASE && p < SETTLED ? (p - RELEASE) / (SETTLED - RELEASE) : null,
    crates: ROUTE.slice(0, -1).map(([x, y], index) => {
      const [nextX, nextY] = pick(ROUTE, index + 1);
      return { x: mix(x, nextX, travel), y: mix(y, nextY, travel), loaded: index > 0 || p >= SETTLED };
    }),
    travel,
    hatch: ramp(p, 0.33, 0.43) - ramp(p, 0.72, 0.82),
  };
}

function scoped(ctx: Ctx, draw: () => void): void {
  ctx.save();
  try {
    draw();
  } finally {
    ctx.restore();
  }
}

/** Dégradé linéaire à arrêts équidistants. */
function linear(
  ctx: Ctx,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  ...stops: readonly string[]
): CanvasGradient {
  const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((color, i) => gradient.addColorStop(i / Math.max(1, stops.length - 1), color));
  return gradient;
}

const fill = (ctx: Ctx, paint: Paint): void => {
  ctx.fillStyle = paint;
  ctx.fill();
};
const stroke = (ctx: Ctx, paint: Paint, width: number): void => {
  ctx.strokeStyle = paint;
  ctx.lineWidth = width;
  ctx.stroke();
};
const box = (ctx: Ctx, x: number, y: number, w: number, h: number, paint: Paint): void => {
  ctx.fillStyle = paint;
  ctx.fillRect(x, y, w, h);
};
/** Pièce métallique éclairée par le haut. */
const metal = (ctx: Ctx, x: number, y: number, w: number, h: number): void =>
  box(ctx, x, y, w, h, linear(ctx, x, y, x, y + h, C.steelLit, C.steel, C.steelDark));

function dot(ctx: Ctx, x: number, y: number, r: number, paint: Paint): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  fill(ctx, paint);
}

function polyline(ctx: Ctx, points: readonly Point[]): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => {
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
}

function polygon(ctx: Ctx, points: readonly Point[], paint: Paint): void {
  polyline(ctx, points);
  ctx.closePath();
  fill(ctx, paint);
}

function line(ctx: Ctx, points: readonly Point[], paint: Paint, width: number): void {
  polyline(ctx, points);
  stroke(ctx, paint, width);
}

/** Ligne en tirets mobiles : filets d'eau et tapis roulant. */
function dashed(ctx: Ctx, points: readonly Point[], paint: Paint, dash: number[], offset: number): void {
  ctx.setLineDash(dash);
  ctx.lineDashOffset = offset;
  line(ctx, points, paint, 0.9);
  ctx.setLineDash([]);
}

/** Trait d'oscilloscope du chemin courant : halo large puis cœur fin. Rend l'alpha à 1. */
function glow(ctx: Ctx, color: string, width = 0.6): void {
  ctx.globalAlpha = 0.2;
  stroke(ctx, color, width * 3.6);
  ctx.globalAlpha = 1;
  stroke(ctx, color, width);
}

function frame(ctx: Ctx, x: number, y: number, w: number, h: number, color: string, width?: number): void {
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  glow(ctx, color, width);
}

/** Graduations régulières, au plus 64 quel que soit le ratio de l'écran. */
function ruled(from: number, to: number, step: number, draw: (at: number) => void): void {
  const gap = Math.max(step, (to - from) / 64);
  for (let i = 1; i < Math.min(64, (to - from) / gap); i++) draw(from + i * gap);
}

function drawExterior(ctx: Ctx, v: View): void {
  ctx.beginPath();
  ruled(v.l, v.r, 20, (x) => {
    ctx.moveTo(x, v.t);
    ctx.lineTo(x, v.b);
  });
  ruled(v.t, v.b, 20, (y) => {
    ctx.moveTo(v.l, y);
    ctx.lineTo(v.r, y);
  });
  stroke(ctx, 'rgba(80,180,190,0.09)', 0.4);
  for (let i = 0; i < 28; i++) {
    const x = mix(v.l, v.r, mod(i * 0.618034, 1)),
      y = mix(v.t, 44, mod(i * 0.414214 + 0.13, 1));
    box(ctx, x, y, 0.7, 0.7, i % 3 === 0 ? C.cyan : C.teal);
  }
  dot(ctx, 240, 17, 9, linear(ctx, 233, 10, 247, 24, '#8fc9c8', '#28566a', C.deep));
  glow(ctx, C.teal, 0.4);
  const crest: readonly Point[] = [
    [v.l, 47],
    [5, 45],
    [18, 47.5],
    [140, 46],
    [268, 46.5],
    [275, 44.5],
    [v.r, 47],
  ];
  polygon(
    ctx,
    [...crest, [v.r, v.b], [v.l, v.b]],
    linear(ctx, 0, 44, 0, 130, '#15384a', '#0a1f30', '#050f1d'),
  );
  polyline(ctx, crest);
  glow(ctx, C.teal);
  for (const y of [62, 80, 101])
    line(
      ctx,
      [
        [v.l, y],
        [8, y + 2],
        [140, y - 1],
        [272, y + 2.5],
        [v.r, y],
      ],
      C.dim,
      0.4,
    );
}

function farmContour(ctx: Ctx, grow: number): void {
  const l = 22 - grow,
    r = 206 + grow,
    top = 13 - grow,
    b = 114 + grow;
  ctx.moveTo(l, b);
  ctx.lineTo(l, 40);
  ctx.quadraticCurveTo(l, top, 62, top);
  ctx.lineTo(166, top);
  ctx.quadraticCurveTo(r, top, r, 40);
  ctx.lineTo(r, b);
  ctx.closePath();
}

const storeContour = (ctx: Ctx, grow: number): void =>
  ctx.rect(212 - grow, 36 - grow, 52 + grow * 2, 78 + grow * 2);

/** Coque coupée : épaisseur métallique hachurée, puis volumes intérieurs opaques. */
function drawShell(ctx: Ctx): void {
  scoped(ctx, () => {
    ctx.beginPath();
    farmContour(ctx, 4);
    storeContour(ctx, 4);
    fill(ctx, linear(ctx, 0, 9, 0, 118, '#6b9aa2', '#34586a', '#1a3547'));
    glow(ctx, C.cyan, 0.7);
    ctx.clip();
    ctx.beginPath();
    for (let x = -96; x < 272; x += 5) {
      ctx.moveTo(x, 120);
      ctx.lineTo(x + 114, 6);
    }
    stroke(ctx, 'rgba(3,12,24,0.6)', 0.7);
  });
  ctx.beginPath();
  farmContour(ctx, 0);
  fill(ctx, linear(ctx, 0, 13, 0, 114, '#1f3644', '#10263a', '#081423'));
  glow(ctx, C.teal, 0.5);
  ctx.beginPath();
  storeContour(ctx, 0);
  fill(ctx, linear(ctx, 212, 36, 264, 114, '#17405a', '#0b2338', '#071322'));
  glow(ctx, C.teal, 0.5);
}

/** Filets d'eau : 8 unités/s sur un motif de 6 bouclent exactement en 18 s. */
const flow = (ctx: Ctx, points: readonly Point[], time: number): void =>
  dashed(ctx, points, C.cyan, [3, 3], -time * 8);

function pipe(ctx: Ctx, points: readonly Point[], time: number): void {
  line(ctx, points, C.steelLit, 3.8);
  line(ctx, points, C.waterDeep, 2.6);
  flow(ctx, points, time);
}

function drawHydraulics(ctx: Ctx, time: number): void {
  const surface = Array.from(
    { length: 21 },
    (_, i): Point => [50 + i * 4.1, 105 + 0.55 * wave(time, -9, i * 1.4)],
  );
  box(ctx, 50, 102.5, 82, 10.5, C.deep);
  polygon(ctx, [...surface, [132, 113], [50, 113]], linear(ctx, 0, 104, 0, 113, C.water, C.waterDeep));
  polyline(ctx, surface);
  glow(ctx, C.cyan, 0.5);
  frame(ctx, 50, 102.5, 82, 10.5, C.teal, 0.5);
  pipe(
    ctx,
    [
      [50, 108],
      [36, 108],
    ],
    time,
  );
  pipe(
    ctx,
    [
      [36, 94],
      [44, 94],
    ],
    time,
  );
  pipe(
    ctx,
    [
      [36, 104],
      [36, 64],
      [44, 64],
    ],
    time,
  );
  pipe(
    ctx,
    [
      [164, 94],
      [172, 94],
    ],
    time,
  );
  pipe(
    ctx,
    [
      [164, 64],
      [172, 64],
      [172, 108],
      [132, 108],
    ],
    time,
  );
  dot(ctx, 36, 107.5, 5, linear(ctx, 32, 103, 40, 112, C.steelLit, C.steel, C.steelDark));
  glow(ctx, C.amber);
  for (let i = 0; i < 3; i++) {
    const a = (time / FARM_FILM_LOOP) * TAU * 14 + (i * TAU) / 3;
    line(
      ctx,
      [
        [36, 107.5],
        [36 + Math.cos(a) * 3.6, 107.5 + Math.sin(a) * 3.6],
      ],
      C.amberLit,
      1,
    );
  }
}

function drawRack(ctx: Ctx, time: number): void {
  for (const x of [44, 84, 124, 164]) box(ctx, x - 1.1, 33, 2.2, DECK - 33, C.steel);
  for (const { x, base } of BAYS) {
    const y = base === UPPER ? 18 : 67;
    if (base === UPPER)
      line(
        ctx,
        [
          [x, 13],
          [x, y],
        ],
        C.steelLit,
        1,
      );
    scoped(ctx, () => {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.88 + 0.1 * wave(time, 3, x);
      const light = linear(
        ctx,
        0,
        y + 3,
        0,
        base,
        'rgba(255,196,96,0.5)',
        'rgba(255,168,64,0.2)',
        'rgba(255,150,48,0.1)',
      );
      polygon(
        ctx,
        [
          [x - 7, y + 3],
          [x + 7, y + 3],
          [x + 18, base],
          [x - 18, base],
        ],
        light,
      );
    });
    metal(ctx, x - 9, y, 18, 2.4);
    polyline(ctx, [
      [x - 7, y + 2.9],
      [x + 7, y + 2.9],
    ]);
    glow(ctx, C.amberLit, 1);
  }
  for (const base of [UPPER, LOWER]) {
    metal(ctx, 43, base, 122, 5.4);
    box(ctx, 45, base + 1.3, 118, 3.1, linear(ctx, 0, base + 1.3, 0, base + 4.4, C.water, C.waterDeep));
    flow(
      ctx,
      [
        [46, base + 3],
        [162, base + 3],
      ],
      time,
    );
    frame(ctx, 43, base, 122, 5.4, C.cyan, 0.45);
  }
}

/** Un plant : racines dans le film d'eau, tige, quatre étages de feuilles, fruits ambrés. */
function drawPlant(
  ctx: Ctx,
  x: number,
  base: number,
  tall: number,
  g: number,
  sway: number,
  foliage: Paint,
): void {
  const lift = 1.5 + tall * g;
  for (const d of [-1.4, 0.2, 1.5]) {
    line(
      ctx,
      [
        [x, base + 0.8],
        [x + d, base + 1.6],
        [x + d * 1.6, base + 1.6 + g * 2.6],
      ],
      C.leafLit,
      0.35,
    );
  }
  box(ctx, x - 1.8, base - 0.6, 3.6, 1.5, C.steelLit);
  line(
    ctx,
    [
      [x, base],
      [x + sway * 0.25, base - lift * 0.5],
      [x + sway, base - lift],
    ],
    C.teal,
    0.9,
  );
  ctx.beginPath();
  for (let level = 1; level <= 4; level++) {
    const f = level / 4.5;
    const span = clamp((g - f * 0.55) / 0.4) * (base === UPPER ? 5.2 : 6.4) * (1.15 - f * 0.6);
    const lx = x + sway * f * f,
      ly = base - lift * f;
    for (const side of span > 0 ? [-span, span] : []) {
      ctx.moveTo(lx, ly);
      ctx.quadraticCurveTo(lx + side * 0.45, ly - span * 0.75, lx + side, ly - span * 0.3);
      ctx.quadraticCurveTo(lx + side * 0.55, ly + span * 0.2, lx, ly);
    }
  }
  fill(ctx, foliage);
  stroke(ctx, C.leafLit, 0.3);
  const ripe = clamp((g - 0.55) / 0.4);
  if (ripe <= 0) return;
  for (const [side, f] of [
    [-2.2, 0.36],
    [2.4, 0.54],
    [-1.8, 0.72],
  ] as const) {
    dot(ctx, x + side + sway * f * f, base - lift * f, 0.4 + ripe * 1.1, C.amber);
  }
}

function drawCrops(ctx: Ctx, pose: FarmPose, time: number): void {
  BAYS.forEach(({ x, base, tall }, index) => {
    const g = pick(pose.crops, index);
    const foliage = linear(ctx, 0, base - tall, 0, base, C.leafLit, '#4fae93', C.leaf);
    for (const [dx, vigour] of [
      [-11, 0.92],
      [0, 1],
      [11, 0.87],
    ] as const) {
      drawPlant(ctx, x + dx, base, tall * vigour, g, wave(time, 3, x + dx) * g * 1.3, foliage);
    }
  });
}

function drawProduce(ctx: Ctx, x: number, y: number, spread: number): void {
  for (const cx of [x - spread, x, x + spread]) {
    line(
      ctx,
      [
        [cx - 1.4, y - 1.8],
        [cx + 1.2, y - 2.2],
      ],
      C.leafLit,
      0.7,
    );
    dot(ctx, cx, y, 1.8, C.amber);
    dot(ctx, cx - 0.5, y - 0.6, 0.55, C.amberLit);
  }
}

function drawLogistics(ctx: Ctx, pose: FarmPose): void {
  metal(ctx, 22, DECK, 184, 2.6);
  metal(ctx, 212, DECK, 52, 2.6);
  for (const x of [181, 245]) box(ctx, x, DECK, 14, 2.6, C.deep);
  box(ctx, 206, 86, 6, 11, C.deep);
  for (const x of [218, 234, 244, 260])
    line(
      ctx,
      [
        [x, 38],
        [x, DECK],
      ],
      C.steel,
      0.9,
    );
  for (const y of [48.6, 64.6, 80.6])
    line(
      ctx,
      [
        [218, y],
        [260, y],
      ],
      C.dim,
      0.8,
    );
  for (let x = 197; x <= 221; x += 4) dot(ctx, x, 98, 0.9, C.steelLit);
  dashed(
    ctx,
    [
      [196, 96.7],
      [221, 96.7],
    ],
    C.amber,
    [2, 1.8],
    -38 * pose.travel,
  );
  scoped(ctx, () => {
    ctx.beginPath();
    ctx.rect(170, 30, 100, DECK - 30); // Les caisses émergent du pont et y redescendent.
    ctx.clip();
    pose.crates.forEach(({ x, y, loaded }, index) => {
      if (loaded) drawProduce(ctx, x, y - 4, 3.6);
      box(
        ctx,
        x - 6,
        y - 4,
        12,
        8,
        linear(ctx, x - 6, y - 4, x + 6, y + 4, C.steelLit, C.steel, C.steelDark),
      );
      line(
        ctx,
        [
          [x - 4, y],
          [x + 4, y],
        ],
        C.deep,
        0.9,
      );
      frame(ctx, x - 6, y - 4, 12, 8, index < 2 ? C.amber : C.cyan, 0.5);
    });
  });
  const door = linear(ctx, 207.6, 0, 210.4, 0, C.amberLit, C.amber, C.amberDark);
  box(ctx, 207.6, 86 - pose.hatch * 10, 2.8, 10.6, door);
}

function drawHarvester(ctx: Ctx, pose: FarmPose): void {
  const { x, y, reach, cutting, carrying } = pose.head;
  const joint = mix(29, y, 0.5);
  metal(ctx, 40, 27, 160, 2);
  frame(ctx, 40, 27, 160, 2, C.cyan, 0.35);
  box(
    ctx,
    x - 1.7,
    29,
    3.4,
    joint - 29,
    linear(ctx, x - 1.7, 0, x + 1.7, 0, C.steelDark, C.steelLit, C.steel),
  );
  box(ctx, x - 0.9, joint, 1.8, y - joint, C.amber);
  box(ctx, x - 7, 24.4, 14, 5.4, linear(ctx, 0, 24.4, 0, 29.8, C.amberLit, C.amber, C.amberDark));
  frame(ctx, x - 7, 24.4, 14, 5.4, C.amberLit, 0.4);
  if (carrying) drawProduce(ctx, x, y + 3.2, reach * 0.76);
  if (pose.fall !== null) drawProduce(ctx, x, mix(DROP_Y + 3.2, 88, pose.fall ** 2), 3.7);
  polyline(ctx, [
    [x - reach, y + 5],
    [x - reach, y],
    [x + reach, y],
    [x + reach, y + 5],
  ]);
  glow(ctx, C.amber, 0.9);
  const blade = `rgba(255,233,168,${cutting.toFixed(3)})`;
  if (cutting > 0)
    line(
      ctx,
      [
        [x - reach, y + 5.4],
        [x + reach, y + 5.4],
      ],
      blade,
      0.8,
    );
}

/** Lignes de balayage, lente nappe de phosphore et assombrissement des bords du verre. */
function drawGlass(ctx: Ctx, v: View, time: number): void {
  ctx.beginPath();
  ruled(v.t, v.b, 3, (y) => {
    ctx.moveTo(v.l, y);
    ctx.lineTo(v.r, y);
  });
  stroke(ctx, 'rgba(2,8,20,0.2)', 0.8);
  const y = mix(v.t - 18, v.b, mod((time / FARM_FILM_LOOP) * 3, 1));
  const sweep = linear(
    ctx,
    0,
    y,
    0,
    y + 18,
    'rgba(143,243,234,0)',
    'rgba(143,243,234,0.06)',
    'rgba(143,243,234,0)',
  );
  box(ctx, v.l, y, v.r - v.l, 18, sweep);
  const cx = (v.l + v.r) / 2,
    cy = (v.t + v.b) / 2,
    outer = Math.hypot(v.r - v.l, v.b - v.t) / 2;
  const vignette = ctx.createRadialGradient(cx, cy, outer * 0.6, cx, cy, outer);
  vignette.addColorStop(0, 'rgba(2,6,16,0)');
  vignette.addColorStop(1, 'rgba(2,6,16,0.6)');
  box(ctx, v.l, v.t, v.r - v.l, v.b - v.t, vignette);
}

/** Repères de cadre, cadran de bobine (un cran par service) et liseré de progression. */
function drawMarks(ctx: Ctx, v: View, time: number, progress: number): void {
  for (const [x, sx] of [
    [v.l + 4, 1],
    [v.r - 4, -1],
  ] as const) {
    for (const [y, sy] of [
      [v.t + 4, 1],
      [v.b - 4, -1],
    ] as const) {
      line(
        ctx,
        [
          [x + sx * 6, y],
          [x, y],
          [x, y + sy * 6],
        ],
        C.teal,
        0.6,
      );
    }
    line(
      ctx,
      [
        [x, (v.t + v.b) / 2],
        [x + sx * 3, (v.t + v.b) / 2],
      ],
      C.teal,
      0.6,
    );
  }
  const radial = (a: number, r: number): Point => [
    v.l + 13 + Math.sin(a * TAU) * r,
    v.t + 13 - Math.cos(a * TAU) * r,
  ];
  ORDER.forEach((_, i) => {
    const color = i === Math.floor(time / SERVICE) ? C.amber : C.teal;
    line(ctx, [radial(i / ORDER.length, 3), radial(i / ORDER.length, 4.6)], color, 0.7);
  });
  dot(ctx, ...radial(time / FARM_FILM_LOOP, 6), 0.9, C.amber);
  const length = v.r - v.l - 48;
  box(ctx, v.l + 24, v.b - 4, length, 0.5, C.dim);
  box(ctx, v.l + 24, v.b - 4.2, length * progress, 0.9, C.amberDark);
}

/**
 * Dessine une image du film dans le rectangle (0, 0, w, h) du repère courant.
 * @param progress avancement 0..1, visible uniquement sur le liseré du bord inférieur
 * @param t        temps écoulé en secondes ; seule source du mouvement
 * @param still    image fixe composée, indépendante de `t` (mouvement réduit)
 */
export function farmFilm(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  t: number,
  still: boolean,
): void {
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return;
  const time = mod(still ? STILL_TIME : Number.isFinite(t) ? t : 0, FARM_FILM_LOOP);
  const pose = farmPose(time);
  const scale = Math.min(w / W, h / H);
  const padX = (w / scale - W) / 2,
    padY = (h / scale - H) / 2;
  const view: View = { l: -padX, t: -padY, r: W + padX, b: H + padY };
  scoped(ctx, () => {
    // L'appelant peut laisser un état quelconque : on repart d'une base opaque connue.
    Object.assign(ctx, {
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      filter: 'none',
      shadowBlur: 0,
      shadowColor: 'transparent',
      lineCap: 'butt',
      lineJoin: 'round',
    });
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
    box(ctx, 0, 0, w, h, C.night);
    box(ctx, 0, 0, w, h, linear(ctx, 0, 0, 0, h, '#050d20', '#0a1d33', '#040b19'));
    ctx.scale(scale, scale);
    ctx.translate(padX, padY);
    drawExterior(ctx, view);
    drawShell(ctx);
    drawHydraulics(ctx, time);
    drawRack(ctx, time);
    drawCrops(ctx, pose, time);
    drawLogistics(ctx, pose);
    drawHarvester(ctx, pose);
    drawGlass(ctx, view, time);
    drawMarks(ctx, view, time, clamp(progress));
  });
}
