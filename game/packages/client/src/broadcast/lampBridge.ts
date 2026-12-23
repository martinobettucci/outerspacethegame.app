/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
const SCALE = 2,
  WIDTH = 184,
  HEIGHT = 36;
const FLOOR = -48,
  STEP = 2,
  COUNT = 24; // 24 segments x 2 dB = -48..0 dBFS
const LEFT = 18,
  PITCH = 6.5,
  SEG_W = 5.5,
  SEG_H = 7;
const ROW_L = 6,
  ROW_R = 23;
const HOLD = 0.9; // seconds a peak stays pinned before falling
const DAMP = 2.4; // critically damped fall rate, 1/s
const MAX_GAP = 0.5; // a longer (or negative) step is a time jump
const MAJORS: readonly number[] = [-48, -36, -24, -18, -12, -6, 0];

interface Glass {
  readonly hot: string;
  readonly glow: string;
  readonly off: string;
}
interface Peak {
  db: number;
  at: number;
}
type Stop = readonly [offset: number, color: string];

const GREEN: Glass = { hot: '#dcffd2', glow: '#35d968', off: '#0c2313' };
const AQUA: Glass = { hot: '#dcfffa', glow: '#22cfc4', off: '#0a2424' };
const AMBER: Glass = { hot: '#fff0c4', glow: '#ff9f1f', off: '#2a1a08' };
const RED: Glass = { hot: '#ffd2c2', glow: '#ff3322', off: '#2b0c0a' };

const glassAt = (db: number): Glass => (db >= -6 ? RED : db >= -12 ? AMBER : db >= -24 ? AQUA : GREEN);
const xAt = (db: number): number => LEFT + ((db - FLOOR) / STEP) * PITCH;
const unit = (v: number): number => Math.min(1, Math.max(0, v));
// NaN, zero and negative levels read as the floor; anything above 1 reads as 0 dBFS.
const toDb = (level: number): number =>
  level > 0 ? Math.max(FLOOR, 20 * Math.log10(Math.min(1, level))) : FLOOR;

function trackPeak(peak: Peak, db: number, now: number, reset: boolean): number {
  const fall = Math.max(0, now - peak.at - HOLD) * DAMP;
  const held = FLOOR + (peak.db - FLOOR) * (1 + fall) * Math.exp(-fall);
  if (!reset && db < held) return held;
  peak.db = db;
  peak.at = now;
  return db;
}

/** Stereo dBFS meter for a 368x72 canvas. `seconds` is an absolute, increasing clock. */
export function lampBridge(ctx: CanvasRenderingContext2D): {
  tick(seconds: number, left: number, right: number, muted: boolean, still: boolean): void;
} {
  const paint = (gradient: CanvasGradient, ...stops: readonly Stop[]): CanvasGradient => {
    for (const [offset, color] of stops) gradient.addColorStop(offset, color);
    return gradient;
  };
  const bezel = paint(
    ctx.createLinearGradient(0, 0, 0, HEIGHT),
    [0, '#343835'],
    [0.12, '#1b1e1d'],
    [1, '#090b0b'],
  );
  const well = paint(ctx.createLinearGradient(0, 2, 0, 34), [0, '#020303'], [1, '#0b1211']);
  const lamp = paint(
    ctx.createRadialGradient(96, 18, 4, 96, 18, 92),
    [0, 'rgba(96,170,142,0.2)'],
    [1, 'rgba(40,80,70,0)'],
  );
  const smoke = paint(
    ctx.createLinearGradient(0, 2, 0, 34),
    [0, 'rgba(0,0,0,0.7)'],
    [0.14, 'rgba(0,0,0,0.05)'],
    [0.8, 'rgba(8,10,9,0.05)'],
    [1, 'rgba(0,0,0,0.35)'],
  );
  const glint = paint(
    ctx.createLinearGradient(34, 2, 74, 34),
    [0, 'rgba(210,235,228,0)'],
    [0.45, 'rgba(210,235,228,0.08)'],
    [0.55, 'rgba(210,235,228,0.03)'],
    [1, 'rgba(210,235,228,0)'],
  );
  const segments = Array.from({ length: COUNT }, (_, index) => {
    const low = FLOOR + index * STEP;
    const glass = glassAt(low);
    const inset = glass === RED ? 1 : 0; // peak segments are physically shorter
    const lit = paint(
      ctx.createLinearGradient(0, 0, 0, SEG_H),
      [0, glass.glow],
      [0.45, glass.hot],
      [1, glass.glow],
    );
    return { index, low, glass, lit, x: xAt(low) + 0.5, y: inset, h: SEG_H - inset * 2 };
  });
  const peakL: Peak = { db: FLOOR, at: 0 };
  const peakR: Peak = { db: FLOOR, at: 0 };
  let last = Number.NaN;

  const fillPane = (style: CanvasGradient): void => {
    ctx.fillStyle = style;
    ctx.beginPath();
    ctx.roundRect(2, 2, 180, 32, 2.5);
    ctx.fill();
  };
  const drawScale = (muted: boolean): void => {
    ctx.fillStyle = '#b9d8c8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = muted ? 0.3 : 0.9;
    ctx.font = '700 7px ui-monospace, monospace';
    ctx.fillText('L', 9, ROW_L + SEG_H / 2);
    ctx.fillText('R', 9, ROW_R + SEG_H / 2);
    ctx.font = '5px ui-monospace, monospace';
    ctx.fillText('dB', 8.5, 18);
    for (const db of MAJORS) ctx.fillText(String(db), xAt(db), 18);
    for (let i = 0; i <= COUNT; i++) {
      const db = FLOOR + i * STEP;
      const size = MAJORS.includes(db) ? 1.5 : 0.5;
      ctx.fillRect(xAt(db) - 0.5, 13.5, 1, size);
      ctx.fillRect(xAt(db) - 0.5, 22.5 - size, 1, size);
    }
    ctx.globalAlpha = 1;
  };
  const drawStrip = (row: number, db: number, peak: number): void => {
    const marker = Math.min(COUNT, Math.ceil((peak - FLOOR) / STEP)) - 1;
    ctx.save();
    ctx.translate(0, row);
    for (const s of segments) {
      ctx.fillStyle = s.glass.off;
      ctx.fillRect(s.x, s.y, SEG_W, s.h);
      ctx.fillStyle = 'rgba(220,240,230,0.07)';
      ctx.fillRect(s.x, s.y, SEG_W, 0.5);
    }
    for (const s of segments) {
      const bar = unit((db - s.low) / STEP);
      const gain = bar > 0 ? bar : s.index === marker ? unit((peak - FLOOR) / STEP) : 0;
      if (gain === 0) continue;
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = gain;
      ctx.fillStyle = s.lit;
      ctx.fillRect(s.x, s.y, SEG_W, s.h);
      ctx.globalCompositeOperation = 'lighter'; // light spilling into the glass
      ctx.fillStyle = s.glass.glow;
      ctx.globalAlpha = gain * 0.16;
      ctx.fillRect(s.x - 1, s.y - 1, SEG_W + 2, s.h + 2);
      ctx.globalAlpha = gain * 0.06;
      ctx.fillRect(s.x - 2.5, s.y - 2.5, SEG_W + 5, s.h + 5);
    }
    ctx.restore();
  };

  return {
    tick(seconds, left, right, muted, still) {
      const dt = seconds - last;
      const reset = muted || still || !(dt >= 0 && dt <= MAX_GAP); // NaN also resets
      last = seconds;
      const dbL = muted ? FLOOR : toDb(left);
      const dbR = muted ? FLOOR : toDb(right);
      ctx.save();
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = bezel;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      fillPane(well);
      if (!muted) fillPane(lamp);
      drawScale(muted);
      drawStrip(ROW_L, dbL, trackPeak(peakL, dbL, seconds, reset));
      drawStrip(ROW_R, dbR, trackPeak(peakR, dbR, seconds, reset));
      fillPane(smoke);
      fillPane(glint);
      ctx.restore();
    },
  };
}
