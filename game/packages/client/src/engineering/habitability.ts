/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
// habitability.ts: 260x80 carrying-capacity comparison instrument.
// Draws in CSS pixels under the caller's transform (apply any DPR scale first).
// `t` is in milliseconds, e.g. a requestAnimationFrame timestamp.

import { peopleUnit } from '@atg/shared';
import { engravings } from '../i18n/engravings';
import type { Language } from '../i18n/terms';
type Point = readonly [x: number, y: number];
type Blade = { readonly outline: readonly Point[]; readonly facet: readonly Point[] };

const W = 260;
const H = 80;
const MAX_LIMIT = 999_999;

// Both scales share one off-dial pivot, so equal angle means equal population.
const CX = 104;
const CY = 160;
const SWEEP = 0.56; // half sweep, radians from vertical
const FULL = 0.92; // sweep fraction at the larger limit; the rest is overtravel
const R_NOW = 142;
const R_GOAL = 116;
const R_MARK = 129;
const TREMOR = 0.0024; // radians, about 0.31 px at the marker

const NOW_COLOR = '#7cc9bb';
const GOAL_COLOR = '#e4775a';
const MARK_COLOR = '#ffffff';
const NUMERAL_COLOR = '#efe8d6';
const SCALE_DIM = 'rgba(214,208,190,0.26)';
const SHADOW = 'rgba(0,0,0,0.45)';

const FACE = '"DIN Alternate", "Helvetica Neue", Arial, sans-serif';
const LABEL_FONT = `600 11px ${FACE}`;
const NUMERAL_FONT = `600 14px ${FACE}`;
const TEXT_RIGHT = 245;
const TEXT_WIDTH = 52;

/** Symmetric needle; each argument is [half width, radius from pivot]. */
function blade(base: Point, shoulder: Point, tip: Point): Blade {
  const [bw, br] = base;
  const [sw, sr] = shoulder;
  const [tw, tr] = tip;
  return {
    outline: [
      [bw, -br],
      [sw, -sr],
      [tw, -tr],
      [-tw, -tr],
      [-sw, -sr],
      [-bw, -br],
    ],
    facet: [
      [0, -br],
      [bw, -br],
      [sw, -sr],
      [tw, -tr],
      [0, -tr],
    ],
  };
}

// Long slim lance against short broad baton: distinct even when they coincide.
const NOW_BLADE = blade([1.0, 84], [0.8, 134], [0.3, 147]);
const GOAL_BLADE = blade([2.4, 84], [2.0, 112], [0.4, 121]);
const MARK_SHAPE: readonly Point[] = [
  [0, -R_MARK - 4.2],
  [1.9, -R_MARK],
  [0, -R_MARK + 4.2],
  [-1.9, -R_MARK],
];

function assertLimit(name: string, value: number): void {
  if (!Number.isInteger(value) || value < 1 || value > MAX_LIMIT) {
    throw new RangeError(`${name} must be an integer from 1 to ${MAX_LIMIT}, got ${value}`);
  }
}

/** Pivot angle of a population; `top` is the larger of the two limits. */
function angleOf(value: number, top: number): number {
  const fraction = Math.min(1, (FULL * Math.max(0, value)) / top);
  return -SWEEP + 2 * SWEEP * fraction;
}

/** 1-2-5 graduation, never finer than one inhabitant per major tick. */
function graduation(top: number): { major: number; parts: number } {
  const raw = top / 5;
  const decade = 10 ** Math.floor(Math.log10(raw));
  const m = raw / decade;
  const lead = m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10;
  const major = Math.max(1, lead * decade);
  return { major, parts: lead === 2 && major > 1 ? 4 : 5 };
}

export function habitability(ctx: CanvasRenderingContext2D, lang: Language = 'en'): {
  tick(t: number, inhabitants: number, presentLimit: number, futureLimit: number, still: boolean): void;
} {
  const ramp = (gradient: CanvasGradient, stops: readonly (readonly [number, string])[]) => {
    for (const [offset, color] of stops) gradient.addColorStop(offset, color);
    return gradient;
  };

  // Materials never change, so they are built once per instrument.
  const rimMetal = ramp(ctx.createLinearGradient(0, 1, 0, 79), [
    [0, '#efede6'],
    [0.1, '#bdbeb9'],
    [0.48, '#7f8280'],
    [0.86, '#aaaca8'],
    [1, '#575a5b'],
  ]);
  const dialPaint = ramp(ctx.createLinearGradient(0, 8, 0, 72), [
    [0, '#121819'],
    [0.35, '#1d2525'],
    [1, '#0e1314'],
  ]);
  const scaleInk = ramp(ctx.createLinearGradient(27, 0, 112, 0), [
    [0, '#f0bd6c'],
    [0.45, '#dcc596'],
    [1, '#d3ccb8'],
  ]);
  const lampGlow = ramp(ctx.createRadialGradient(17, 40, 2, 17, 40, 46), [
    [0, 'rgba(240,184,98,0.52)'],
    [0.3, 'rgba(226,160,74,0.20)'],
    [1, 'rgba(214,146,62,0)'],
  ]);
  const lampTube = ramp(ctx.createLinearGradient(13.6, 0, 20.4, 0), [
    [0, '#7d5426'],
    [0.25, '#dda452'],
    [0.48, '#f8d99c'],
    [0.72, '#e2ab5a'],
    [1, '#7d5426'],
  ]);
  const markGlow = ramp(ctx.createRadialGradient(0, -R_MARK, 0.5, 0, -R_MARK, 8), [
    [0, 'rgba(255,255,255,0.42)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  const sheen = ramp(ctx.createLinearGradient(0, 8, 0, 34), [
    [0, 'rgba(236,248,250,0.19)'],
    [1, 'rgba(236,248,250,0.025)'],
  ]);

  const roundedRect = (x: number, y: number, w: number, h: number, r: number): void => {
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  const outerEdge = (): void => roundedRect(1, 1, W - 2, H - 2, 15);
  const glassEdge = (): void => roundedRect(8, 8, W - 16, H - 16, 9);

  const polygon = (points: readonly Point[]): void => {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y); // first lineTo acts as moveTo
    ctx.closePath();
  };

  const drawRim = (): void => {
    ctx.save();
    ctx.beginPath();
    outerEdge();
    glassEdge();
    ctx.fillStyle = rimMetal;
    ctx.fill('evenodd');
    ctx.clip('evenodd');
    ctx.lineWidth = 0.5;
    for (const tone of [0, 1]) {
      ctx.strokeStyle = tone === 0 ? 'rgba(255,255,255,0.30)' : 'rgba(28,32,34,0.24)';
      ctx.beginPath();
      for (let row = 0; row < H - 2; row++) {
        const grain = (row * 73 + 41) % 17;
        if (grain % 2 !== tone) continue;
        ctx.moveTo(1 + grain * 0.4, row + 1.5);
        ctx.lineTo(W - 1 - ((grain * 7) % 17) * 0.4, row + 1.5);
      }
      ctx.stroke();
    }
    ctx.restore();

    ctx.lineWidth = 0.8;
    ctx.strokeStyle = 'rgba(30,33,35,0.75)';
    ctx.beginPath();
    outerEdge();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.beginPath();
    roundedRect(6.9, 6.9, W - 13.8, H - 13.8, 10);
    ctx.stroke();
  };

  const drawLamp = (level: number): void => {
    ctx.globalAlpha = level;
    ctx.fillStyle = lampGlow;
    ctx.fillRect(8, 8, 56, 64);
    ctx.globalAlpha = 1;
    ctx.fillStyle = lampTube;
    ctx.beginPath();
    roundedRect(13.6, 24, 6.8, 32, 3.2);
    ctx.fill();
    ctx.globalAlpha = level;
    ctx.strokeStyle = '#ffebc4';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(16.8, 28);
    ctx.lineTo(16.8, 52);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#8f928f';
    ctx.fillRect(13, 22.5, 8, 3);
    ctx.fillRect(13, 54.5, 8, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(13, 22.5, 8, 0.7);
    ctx.fillRect(13, 54.5, 8, 0.7);
  };

  /** `inward` is -1 for ticks toward the pivot, +1 for ticks away from it. */
  const drawScale = (radius: number, inward: -1 | 1, limit: number, top: number): void => {
    const start = -Math.PI / 2 - SWEEP;
    ctx.strokeStyle = SCALE_DIM;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(CX, CY, radius, start, start + 2 * SWEEP);
    ctx.stroke();
    ctx.strokeStyle = scaleInk;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(CX, CY, radius, start, angleOf(limit, top) - Math.PI / 2);
    ctx.stroke();

    const { major, parts } = graduation(top);
    const count = Math.floor((top / FULL) * (parts / major) + 1e-9);
    for (const lit of [false, true]) {
      ctx.strokeStyle = lit ? scaleInk : SCALE_DIM;
      for (const isMajor of [false, true]) {
        const end = radius + inward * (isMajor ? 6 : 3.4);
        ctx.lineWidth = isMajor ? 1.1 : 0.65;
        ctx.beginPath();
        for (let i = 0; i <= count; i++) {
          const value = (i * major) / parts;
          if ((i % parts === 0) !== isMajor || value <= limit !== lit) continue;
          const a = angleOf(value, top);
          const sin = Math.sin(a);
          const cos = Math.cos(a);
          ctx.moveTo(CX + radius * sin, CY - radius * cos);
          ctx.lineTo(CX + end * sin, CY - end * cos);
        }
        ctx.stroke();
      }
    }
  };

  const drawHand = (shape: Blade, color: string, angle: number): void => {
    ctx.save();
    ctx.translate(CX + 0.8, CY + 1.2);
    ctx.rotate(angle);
    ctx.fillStyle = SHADOW;
    polygon(shape.outline);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    polygon(shape.outline);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    polygon(shape.facet);
    ctx.fill();
    ctx.restore();
  };

  const drawMarker = (angle: number, glow: number): void => {
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(angle);
    ctx.globalAlpha = glow;
    ctx.fillStyle = markGlow;
    ctx.fillRect(-8, -R_MARK - 8, 16, 16);
    ctx.globalAlpha = 1;
    polygon(MARK_SHAPE);
    ctx.strokeStyle = 'rgba(8,11,12,0.85)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = MARK_COLOR;
    ctx.fill();
    ctx.restore();
  };

  const engrave = (text: string, y: number, font: string, color: string): void => {
    ctx.font = font;
    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    ctx.fillText(text, TEXT_RIGHT, y - 0.7, TEXT_WIDTH);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillText(text, TEXT_RIGHT, y + 0.7, TEXT_WIDTH);
    ctx.fillStyle = color;
    ctx.fillText(text, TEXT_RIGHT, y, TEXT_WIDTH);
  };

  const drawLegend = (presentLimit: number, futureLimit: number): void => {
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.beginPath();
    ctx.moveTo(189.6, 15);
    ctx.lineTo(189.6, 65);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.13)';
    ctx.beginPath();
    ctx.moveTo(190.4, 15);
    ctx.lineTo(190.4, 65);
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    engrave(engravings[lang].room.now, 17.5, LABEL_FONT, NOW_COLOR);
    engrave(peopleUnit(String(presentLimit)), 31, NUMERAL_FONT, NUMERAL_COLOR);
    engrave(engravings[lang].room.goal, 49, LABEL_FONT, GOAL_COLOR);
    engrave(peopleUnit(String(futureLimit)), 62.5, NUMERAL_FONT, NUMERAL_COLOR);
  };

  const drawGlass = (): void => {
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.moveTo(8, 8);
    ctx.lineTo(252, 8);
    ctx.lineTo(252, 21);
    ctx.quadraticCurveTo(130, 35, 8, 27);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(226,246,250,0.035)';
    polygon([
      [138, 8],
      [160, 8],
      [134, 72],
      [112, 72],
    ]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    glassEdge();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(160,216,220,0.30)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    roundedRect(10, 10, W - 20, H - 20, 7.5);
    ctx.stroke();
  };

  return {
    tick(t, inhabitants, presentLimit, futureLimit, still) {
      assertLimit('presentLimit', presentLimit);
      assertLimit('futureLimit', futureLimit);

      // Pose is a pure function of the arguments; still is exactly the t = 0 pose.
      const seconds = still || !Number.isFinite(t) ? 0 : t / 1000;
      const population = inhabitants > 0 ? inhabitants : 0; // NaN also becomes 0
      const top = Math.max(presentLimit, futureLimit);
      const lampLevel = 0.94 + 0.04 * Math.sin(seconds * 1.7) + 0.02 * Math.sin(seconds * 4.3);
      const markLevel = 0.8 + 0.2 * Math.sin(seconds * 2.6);
      const tremor =
        population > 0 ? TREMOR * (0.65 * Math.sin(seconds * 3.1) + 0.35 * Math.sin(seconds * 7.9)) : 0;

      ctx.save();
      try {
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.setLineDash([]);
        ctx.lineCap = 'butt';
        ctx.lineJoin = 'round';
        ctx.clearRect(0, 0, W, H);

        drawRim();

        ctx.save();
        ctx.beginPath();
        glassEdge();
        ctx.clip();
        ctx.fillStyle = dialPaint;
        ctx.fillRect(8, 8, W - 16, H - 16);
        drawLamp(lampLevel);
        drawScale(R_NOW, -1, presentLimit, top);
        drawScale(R_GOAL, 1, futureLimit, top);
        drawLegend(presentLimit, futureLimit);
        drawHand(GOAL_BLADE, GOAL_COLOR, angleOf(futureLimit, top));
        drawHand(NOW_BLADE, NOW_COLOR, angleOf(presentLimit, top));
        drawMarker(angleOf(population, top) + tremor, markLevel);
        drawGlass();
        ctx.restore();
      } finally {
        ctx.restore();
      }
    },
  };
}
