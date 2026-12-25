/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import { engravings } from '../i18n/engravings';
import type { Language } from '../i18n/terms';
export type Grade = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
type Ctx = CanvasRenderingContext2D;
type Pair = readonly [number, number];

const W = 246,
  H = 88,
  CX = 58,
  CY = 44,
  TAU = Math.PI * 2;
const START = Math.PI * 0.75,
  STEP = Math.PI / 4; // 270 degree gauge, six 45 degree sectors
const SILK = '#e8e1cf',
  AMBER = '#ffab1a',
  TURQUOISE = '#35f2e2',
  DIGIT = '#93fcf2';
const SANS = '"Helvetica Neue", Arial, sans-serif';
const SECTORS: readonly (readonly [Grade, string])[] = [
  ['F', '#8e3b2e'],
  ['E', '#a45a30'],
  ['D', '#a98436'],
  ['C', '#8b8f45'],
  ['B', '#5c8a54'],
  ['A', '#3f7f6a'],
];
const SCREWS: readonly Pair[] = [
  [9, 10],
  [107, 10],
  [9, 78],
  [107, 78],
  [238, 10],
  [238, 78],
];
const NEEDLE: readonly Pair[] = [
  [24.5, 0],
  [2, 1.7],
  [-9, 1.1],
  [-9, -1.1],
  [2, -1.7],
];
const FACET: readonly Pair[] = [
  [24.5, 0],
  [2, -1.7],
  [-9, -1.1],
  [-9, 0],
];
const MARKER: readonly Pair[] = [
  [33, 0],
  [38.5, 1.9],
  [38.5, -1.9],
];
// Seven-segment bars a..g as x, y, w, h; DIGITS holds one bit per bar.
const BARS: readonly (readonly [number, number, number, number])[] = [
  [2, 0, 5, 1.8],
  [7.2, 1.6, 1.8, 6.2],
  [7.2, 9.2, 1.8, 6.2],
  [2, 15.2, 5, 1.8],
  [0, 9.2, 1.8, 6.2],
  [0, 1.6, 1.8, 6.2],
  [2, 7.6, 5, 1.8],
];
const DIGITS: readonly number[] = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111];

const noise = (n: number): number => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};
const angleOf = (g: Grade): number => START + (SECTORS.findIndex(([name]) => name === g) + 0.5) * STEP;

function stops(g: CanvasGradient, list: readonly (readonly [number, string])[]): CanvasGradient {
  for (const [at, color] of list) g.addColorStop(at, color);
  return g;
}
function disc(ctx: Ctx, x: number, y: number, r: number, fill: string | CanvasGradient): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}
function print(ctx: Ctx, text: string, x: number, y: number, font: string, fill: string): void {
  ctx.font = `${font} ${SANS}`;
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}
/** Fills a polygon given in (radius, sideways) coordinates around the dial pivot. */
function radial(
  ctx: Ctx,
  angle: number,
  points: readonly Pair[],
  dx: number,
  dy: number,
  fill: string,
): void {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  ctx.beginPath();
  points.forEach(([r, side], i) => {
    const x = CX + c * r - s * side + dx,
      y = CY + s * r + c * side + dy;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}
/** Fills the current path with a diagonal glass reflection centred on x. */
function glare(ctx: Ctx, x: number, y: number, reach: number, alpha: number): void {
  ctx.fillStyle = stops(ctx.createLinearGradient(x - reach, y, x + reach, y + reach * 0.7), [
    [0, 'rgba(255,248,235,0)'],
    [0.36, 'rgba(255,248,235,0)'],
    [0.44, `rgba(255,248,235,${alpha})`],
    [0.54, `rgba(255,248,235,${alpha * 0.45})`],
    [0.6, 'rgba(255,248,235,0)'],
    [1, 'rgba(255,248,235,0)'],
  ]);
  ctx.fill();
}
function drawBody(ctx: Ctx, sway: number): void {
  const shift = sway * 0.05;
  ctx.fillStyle = stops(ctx.createLinearGradient(0, 0, W, H), [
    [0, '#f5eee2'],
    [0.28 + shift, '#c6bcae'],
    [0.45 + shift, '#f0e8db'],
    [0.72, '#9b9185'],
    [1, '#d6cdbf'],
  ]);
  ctx.fillRect(0, 0, W, H);
  ctx.lineWidth = 0.35;
  ['rgba(255,252,244,.5)', 'rgba(62,52,42,.3)'].forEach((color, pass) => {
    ctx.beginPath();
    for (let i = 0; i < 44; i++) {
      const seed = i * 3 + pass * 200 + 1,
        x = noise(seed) * 150 - 20,
        y = i * 2 + pass + noise(seed + 1);
      ctx.moveTo(x, y);
      ctx.lineTo(x + 60 + noise(seed + 2) * 150, y);
    }
    ctx.strokeStyle = color;
    ctx.stroke();
  });
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(40,33,27,.65)';
  ctx.beginPath();
  ctx.roundRect(0.4, 0.4, W - 0.8, H - 0.8, 8.6);
  ctx.stroke();
  SCREWS.forEach(([x, y], i) => {
    disc(ctx, x, y + 0.4, 3.9, 'rgba(35,28,22,.6)');
    const gx = x - 1 + sway * 0.7;
    disc(
      ctx,
      x,
      y,
      3.2,
      stops(ctx.createRadialGradient(gx, y - 1.2, 0.2, x, y, 3.4), [
        [0, '#fffaf0'],
        [0.5, '#bbb1a3'],
        [1, '#6d645a'],
      ]),
    );
    const a = noise(i + 40) * Math.PI,
      c = Math.cos(a) * 2.5,
      s = Math.sin(a) * 2.5;
    ctx.beginPath();
    ctx.moveTo(x - c, y - s);
    ctx.lineTo(x + c, y + s);
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = '#2b2520';
    ctx.stroke();
  });
}
function drawDial(ctx: Ctx, grade: Grade, next: Grade | null, sway: number, lang: Language): void {
  disc(
    ctx,
    CX,
    CY,
    43,
    stops(ctx.createLinearGradient(20, 2, 96, 86), [
      [0, '#fffaf0'],
      [0.5, '#a0968a'],
      [1, '#544c44'],
    ]),
  );
  disc(
    ctx,
    CX,
    CY,
    41,
    stops(ctx.createLinearGradient(20, 2, 96, 86), [
      [0, '#4a433c'],
      [0.6, '#a79d90'],
      [1, '#f3ebde'],
    ]),
  );
  disc(
    ctx,
    CX,
    CY,
    39,
    stops(ctx.createRadialGradient(CX, CY - 8, 4, CX, CY, 39), [
      [0, '#25282d'],
      [0.75, '#121418'],
      [1, '#050608'],
    ]),
  );
  SECTORS.forEach(([name, enamel], i) => {
    const from = START + i * STEP + 0.025,
      to = from + STEP - 0.05,
      mid = angleOf(name);
    ctx.beginPath();
    ctx.arc(CX, CY, 34, from, to);
    ctx.arc(CX, CY, 19, to, from, true);
    ctx.closePath();
    ctx.fillStyle = name === grade ? '#3b2d15' : '#15181c';
    ctx.fill();
    ctx.lineWidth = 0.45;
    ctx.strokeStyle = 'rgba(232,225,207,.6)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CX, CY, 35.6, from, to);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = enamel;
    ctx.stroke();
    print(ctx, name, CX + Math.cos(mid) * 29, CY + Math.sin(mid) * 29, 'bold 8px', SILK);
  });
  print(ctx, engravings[lang].climate.climate, CX, 67, 'bold 5px', SILK);
  print(ctx, engravings[lang].climate.index, CX, 73, 'bold 5px', SILK);
  ctx.beginPath(); // fixed flecks: worn silk-screen ink
  for (let i = 0; i < 34; i++) {
    const a = noise(i + 70) * TAU,
      r = 19 + noise(i + 120) * 15;
    ctx.rect(CX + Math.cos(a) * r, CY + Math.sin(a) * r, 0.55, 0.4);
  }
  ctx.fillStyle = '#14171b';
  ctx.fill();
  const dx = 1 - sway * 0.6,
    shade = 'rgba(0,0,0,.55)';
  if (next !== null) {
    radial(ctx, angleOf(next), MARKER, dx * 0.5, 0.7, shade);
    radial(ctx, angleOf(next), MARKER, 0, 0, '#ffffff');
  }
  radial(ctx, angleOf(grade), NEEDLE, dx, 1.6, shade);
  radial(ctx, angleOf(grade), NEEDLE, 0, 0, AMBER);
  radial(ctx, angleOf(grade), FACET, 0, 0, 'rgba(255,226,150,.45)');
  disc(
    ctx,
    CX,
    CY,
    5.2,
    stops(ctx.createRadialGradient(CX - 1.5 + sway, CY - 2, 0.3, CX, CY, 5.4), [
      [0, '#fffaf0'],
      [0.45, '#b9afa1'],
      [1, '#4b443d'],
    ]),
  );
  disc(ctx, CX, CY, 2, '#0c0d10');
  ctx.beginPath();
  ctx.arc(CX, CY, 39, 0, TAU);
  glare(ctx, CX - 6 + sway * 8, 18, 52, 0.17);
}
function drawWindow(ctx: Ctx, grade: Grade, p: number, readout: string, sway: number, lang: Language): void {
  ctx.beginPath();
  ctx.roundRect(118, 10, 112, 68, 5);
  ctx.fillStyle = stops(ctx.createLinearGradient(0, 10, 0, 78), [
    [0, '#000000'],
    [0.6, '#07090b'],
    [1, '#0e1114'],
  ]);
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = stops(ctx.createLinearGradient(0, 9, 0, 79), [
    [0, '#2c2621'],
    [1, '#fbf4e8'],
  ]);
  ctx.stroke();
  print(ctx, engravings[lang].climate.grade, 144, 18, 'bold 5px', SILK);
  print(ctx, engravings[lang].climate.progress, 196, 18, 'bold 5px', SILK);
  disc(
    ctx,
    144,
    40,
    25,
    stops(ctx.createRadialGradient(144, 40, 2, 144, 40, 25), [
      [0, 'rgba(255,232,182,.3)'],
      [1, 'rgba(255,232,182,0)'],
    ]),
  );
  ctx.font = `bold 40px ${SANS}`;
  ctx.strokeStyle = 'rgba(255,238,200,.13)';
  for (const width of [5, 2.5]) {
    ctx.lineWidth = width;
    ctx.strokeText(grade, 144, 40);
  }
  print(ctx, grade, 144, 40, 'bold 40px', '#fffdf5');
  [...readout].forEach((ch, slot) => {
    const mask = ch === ' ' ? 0 : ch === '-' ? 64 : (DIGITS[Number(ch)] ?? 0);
    BARS.forEach(([x, y, w, h], bit) => {
      ctx.fillStyle = (mask >> bit) & 1 ? DIGIT : 'rgba(110,190,184,.08)';
      ctx.fillRect(171 + slot * 13 + x, 31 + y, w, h);
    });
  });
  print(ctx, '%', 215, 43, 'bold 10px', DIGIT);
  ctx.fillStyle = 'rgba(53,242,226,.15)';
  if (p > 0) ctx.fillRect(125, 60, 96 * p + 1, 8);
  for (let i = 0; i < 24; i++) {
    const x = 126 + i * 4,
      part = Math.min(1, p * 24 - i);
    ctx.fillStyle = 'rgba(70,140,136,.25)';
    ctx.fillRect(x, 62, 3, 4);
    ctx.fillStyle = TURQUOISE;
    if (part > 1e-6) ctx.fillRect(x, 62, 3 * part, 4);
  }
  ctx.beginPath();
  ctx.roundRect(118.7, 10.7, 110.6, 66.6, 4.5);
  glare(ctx, 180 + sway * 14, 10, 80, 0.09);
}
/** Draws one complete frame in a 246x88 box at the origin of the caller's transform. */
export function climateIndex(
  ctx: CanvasRenderingContext2D,
  grade: Grade,
  next: Grade | null,
  progress: number,
  seconds: number,
  still: boolean,
  lang: Language = 'en',
): void {
  const t = still || !Number.isFinite(seconds) ? 0 : seconds;
  const sway = Math.sin(t * 0.6) * 0.75 + Math.sin(t * 0.23) * 0.25;
  const known = Number.isFinite(progress),
    p = known ? Math.min(1, Math.max(0, progress)) : 0;
  const readout = known ? String(Math.floor(p * 100 + 1e-6)).padStart(3) : ' --';
  ctx.save();
  try {
    Object.assign(ctx, {
      globalCompositeOperation: 'source-over',
      shadowColor: 'transparent',
      filter: 'none',
      lineCap: 'round',
      lineJoin: 'round',
      textAlign: 'center',
      textBaseline: 'middle',
    });
    ctx.setLineDash([]);
    ctx.clearRect(0, 0, W, H);
    ctx.beginPath();
    ctx.roundRect(0, 0, W, H, 9);
    ctx.clip();
    drawBody(ctx, sway);
    drawDial(ctx, grade, next, sway, lang);
    drawWindow(ctx, grade, p, readout, sway, lang);
  } finally {
    ctx.restore();
    ctx.beginPath(); // the path is not part of saved state, so do not leak ours
  }
}
