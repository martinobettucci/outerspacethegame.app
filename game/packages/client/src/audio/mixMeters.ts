/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
// mixMeters.ts: twin peak meter, 268 x 84 CSS px. Device scaling is the caller's transform.

import { engravings } from '../i18n/engravings';
import type { Language } from '../i18n/terms';
type Ctx = CanvasRenderingContext2D;
type Stop = readonly [offset: number, color: string];

export interface MixMeters {
  tick(tSeconds: number, leftDBFS: number, rightDBFS: number, powered: boolean, still: boolean): void;
}

interface Movement {
  readonly omega: number; // undamped natural frequency, rad/s
  readonly zeta: number; // damping ratio with the coil energised
  peakDb: number; // peak detector output
  pos: number; // needle deflection, 0..1 across the printed scale
  vel: number; // deflection per second
  hold: number; // seconds of lamp hold remaining
  lamp: number; // filament brightness, 0..1
}

interface Plate {
  readonly image: CanvasImageSource;
  readonly scale: number;
}

/* ---------- Geometry (each meter is drawn in its own local space) ---------- */

const WIDTH = 268;
const HEIGHT = 84;
const METER_W = 128;
const METER_H = 76;
const METER_Y = 4;
const LEFT_X = 4;
const RIGHT_X = 136;

const PIVOT_X = 64;
const PIVOT_Y = 88; // concealed behind the movement cover
const ARC_R = 66;
const LABEL_R = 75.5;
const TIP_R = 67.5;
const HALF_SWEEP = (42 * Math.PI) / 180;

const LAMP_X = 110;
const LAMP_Y = 50;
const LAMP_R = 3.4;

/* ---------- Scale and ballistics ---------- */

const MIN_DB = -70;
const MAX_DB = 0;
const RED_DB = -5;

/** Printed marks: [dBFS, deflection]. Ticks and needle share this one law. */
const SCALE: readonly (readonly [db: number, deflection: number])[] = [
  [-70, 0],
  [-60, 0.1],
  [-50, 0.2],
  [-40, 0.31],
  [-30, 0.44],
  [-20, 0.58],
  [-10, 0.76],
  [-5, 0.88],
  [0, 1],
];

const RELEASE_DB_PER_S = 20 / 1.7;
const UNPOWERED_ZETA = 0.5;
const STOP_LOW = -0.012;
const STOP_HIGH = 1.02;
const STOP_RESTITUTION = 0.22;

const OVER_DB = -0.5;
const LAMP_HOLD_S = 1.2;
const LAMP_ATTACK_S = 0.02;
const LAMP_DECAY_S = 0.35;
const LAMP_CUTOFF_S = 0.12;

const GLOW_ON_S = 0.14;
const GLOW_OFF_S = 0.24;

const STEP_RATE = 240;
const MAX_STEPS = 480;
const MAX_GAP_S = 60; // everything has settled well before this

const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';

/* ---------- Maths ---------- */

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

const cleanDb = (db: number): number => (Number.isNaN(db) ? MIN_DB : clamp(db, MIN_DB, MAX_DB));

function deflection(db: number): number {
  let d0 = MIN_DB;
  let f0 = 0;
  for (const [d1, f1] of SCALE) {
    if (db <= d1) {
      return d1 === d0 ? f1 : f0 + ((f1 - f0) * (db - d0)) / (d1 - d0);
    }
    d0 = d1;
    f0 = f1;
  }
  return 1;
}

const needleAngle = (fraction: number): number => (fraction - 0.5) * 2 * HALF_SWEEP;

function createMovement(omega: number, zeta: number): Movement {
  return { omega, zeta, peakDb: MIN_DB, pos: 0, vel: 0, hold: 0, lamp: 0 };
}

/** Exact solution of x'' + 2*zeta*omega*x' + omega^2*(x - target) = 0 over h. */
function swing(m: Movement, target: number, zeta: number, h: number): void {
  const a = zeta * m.omega;
  const wd = m.omega * Math.sqrt(1 - zeta * zeta);
  const e = Math.exp(-a * h);
  const c = Math.cos(wd * h);
  const s = Math.sin(wd * h);
  const y = m.pos - target;
  const v = m.vel;

  m.pos = target + e * (y * c + ((v + a * y) / wd) * s);
  m.vel = e * (v * c - ((a * v + m.omega * m.omega * y) / wd) * s);

  if (m.pos > STOP_HIGH) {
    m.pos = STOP_HIGH;
    if (m.vel > 0) m.vel *= -STOP_RESTITUTION;
  } else if (m.pos < STOP_LOW) {
    m.pos = STOP_LOW;
    if (m.vel < 0) m.vel *= -STOP_RESTITUTION;
  }
}

function advance(m: Movement, db: number, powered: boolean, dt: number): void {
  const over = powered && db >= OVER_DB;

  // Latch first, so a peak is never lost on a zero-length frame.
  m.peakDb = powered ? Math.max(m.peakDb, db) : MIN_DB;
  if (over) m.hold = LAMP_HOLD_S;
  if (!powered) m.hold = 0;
  if (dt <= 0) return;

  const steps = clamp(Math.ceil(dt * STEP_RATE - 1e-9), 1, MAX_STEPS);
  const h = dt / steps;
  const zeta = powered ? m.zeta : UNPOWERED_ZETA;
  const decay = powered ? LAMP_DECAY_S : LAMP_CUTOFF_S;

  for (let i = 0; i < steps; i++) {
    if (powered) m.peakDb = Math.max(db, m.peakDb - RELEASE_DB_PER_S * h);
    swing(m, powered ? deflection(m.peakDb) : 0, zeta, h);

    // Split the step where the hold expires, then heat and cool the filament.
    const lit = over ? h : Math.min(m.hold, h);
    if (!over) m.hold -= lit;
    m.lamp = 1 - (1 - m.lamp) * Math.exp(-lit / LAMP_ATTACK_S);
    m.lamp *= Math.exp(-(h - lit) / decay);
  }
  if (m.lamp < 0.002) m.lamp = 0;
}

function settle(m: Movement, db: number, powered: boolean): void {
  const over = powered && db >= OVER_DB;
  m.peakDb = powered ? db : MIN_DB;
  m.pos = powered ? deflection(db) : 0;
  m.vel = 0;
  m.hold = over ? LAMP_HOLD_S : 0;
  m.lamp = over ? 1 : 0;
}

/** Small deterministic generator, so grain is identical on every rebuild. */
function createNoise(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ---------- Paint helpers ---------- */

const rgba = (rgb: string, alpha: number): string => `rgba(${rgb},${alpha.toFixed(3)})`;

function applyStops(
  gradient: CanvasGradient | undefined,
  stops: readonly Stop[],
): string | CanvasGradient {
  // Minimal mocks may return nothing from gradient factories.
  if (!gradient) return stops[Math.floor(stops.length / 2)]?.[1] ?? '#000';
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  return gradient;
}

function linear(
  c: Ctx,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  stops: readonly Stop[],
): string | CanvasGradient {
  return applyStops(c.createLinearGradient(x0, y0, x1, y1), stops);
}

function radial(
  c: Ctx,
  x: number,
  y: number,
  r: number,
  stops: readonly Stop[],
  focusX = x,
  focusY = y,
): string | CanvasGradient {
  return applyStops(c.createRadialGradient(focusX, focusY, 0, x, y, r), stops);
}

function roundedPath(c: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.moveTo(x + r, y);
  c.lineTo(x + w - r, y);
  c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r);
  c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r);
  c.quadraticCurveTo(x, y, x + r, y);
  c.closePath();
}

function chamferPath(c: Ctx, x: number, y: number, w: number, h: number, k: number): void {
  c.beginPath();
  c.moveTo(x + k, y);
  c.lineTo(x + w - k, y);
  c.lineTo(x + w, y + k);
  c.lineTo(x + w, y + h - k);
  c.lineTo(x + w - k, y + h);
  c.lineTo(x + k, y + h);
  c.lineTo(x, y + h - k);
  c.lineTo(x, y + k);
  c.closePath();
}

const facePath = (c: Ctx): void => chamferPath(c, 5, 5, 118, 66, 8.6);

function disc(c: Ctx, x: number, y: number, r: number, fill: string | CanvasGradient): void {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}

function line(c: Ctx, x0: number, y0: number, x1: number, y1: number, width: number, color: string): void {
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

function text(c: Ctx, value: string, x: number, y: number, size: number, color: string): void {
  c.font = `700 ${size}px ${FONT}`;
  c.fillStyle = color;
  c.fillText(value, x, y);
}

/* ---------- Static artwork ---------- */

function drawScrew(c: Ctx, x: number, y: number, r: number, slotAngle: number): void {
  disc(c, x + 0.25, y + 0.4, r + 0.6, 'rgba(24,14,3,0.62)');
  disc(
    c,
    x,
    y,
    r,
    radial(
      c,
      x,
      y,
      r,
      [
        [0, '#73777a'],
        [0.35, '#33373a'],
        [0.8, '#131516'],
        [1, '#040505'],
      ],
      x - r * 0.35,
      y - r * 0.4,
    ),
  );
  const dx = Math.cos(slotAngle) * r * 0.82;
  const dy = Math.sin(slotAngle) * r * 0.82;
  line(c, x - dx, y - dy + 0.45, x + dx, y + dy + 0.45, 0.45, 'rgba(255,255,255,0.3)');
  line(c, x - dx, y - dy, x + dx, y + dy, 0.75, '#000');
  c.beginPath();
  c.arc(x, y, r - 0.25, Math.PI * 1.05, Math.PI * 1.6);
  c.lineWidth = 0.4;
  c.strokeStyle = 'rgba(255,255,255,0.42)';
  c.stroke();
}

function drawScale(c: Ctx): void {
  const arcAt = (db: number): number => needleAngle(deflection(db)) - Math.PI / 2;

  c.beginPath();
  c.arc(PIVOT_X, PIVOT_Y, ARC_R + 1.1, arcAt(RED_DB), arcAt(MAX_DB));
  c.lineWidth = 2.2;
  c.strokeStyle = '#b8211b';
  c.stroke();

  c.beginPath();
  c.arc(PIVOT_X, PIVOT_Y, ARC_R, arcAt(MIN_DB), arcAt(MAX_DB));
  c.lineWidth = 0.7;
  c.strokeStyle = '#1c1a16';
  c.stroke();

  for (let db = MIN_DB; db <= MAX_DB; db += db < -20 ? 5 : db < -10 ? 2 : 1) {
    const major = SCALE.some(([mark]) => mark === db);
    const angle = needleAngle(deflection(db));
    const sx = Math.sin(angle);
    const sy = -Math.cos(angle);
    const inner = major ? ARC_R - 2 : ARC_R;
    const outer = major ? ARC_R + 4.5 : ARC_R + 2.8;
    const ink = db >= RED_DB ? '#a81814' : '#1c1a16';

    line(
      c,
      PIVOT_X + sx * inner,
      PIVOT_Y + sy * inner,
      PIVOT_X + sx * outer,
      PIVOT_Y + sy * outer,
      major ? 0.95 : 0.5,
      ink,
    );
    if (major) {
      text(c, String(db), PIVOT_X + sx * LABEL_R, PIVOT_Y + sy * LABEL_R, 6.5, ink);
    }
  }
}

function drawCover(c: Ctx): void {
  // Soft shadow thrown up onto the dial, followed by the moulded cover.
  c.fillStyle = linear(c, 0, 56, 0, 64, [
    [0, 'rgba(45,30,8,0)'],
    [1, 'rgba(45,30,8,0.42)'],
  ]);
  c.fillRect(5, 56, 118, 8);

  c.beginPath();
  c.moveTo(5, 64);
  c.quadraticCurveTo(64, 59, 123, 64);
  c.lineTo(123, 71);
  c.lineTo(5, 71);
  c.closePath();
  c.fillStyle = linear(c, 0, 61, 0, 71, [
    [0, '#474c4f'],
    [0.22, '#24282a'],
    [1, '#090b0c'],
  ]);
  c.fill();

  c.beginPath();
  c.moveTo(5, 64.3);
  c.quadraticCurveTo(64, 59.3, 123, 64.3);
  c.lineWidth = 0.5;
  c.strokeStyle = 'rgba(255,255,255,0.34)';
  c.stroke();

  drawScrew(c, 64, 66.6, 2.3, 0.32); // mechanical zero adjuster
}

function drawStaticMeter(c: Ctx, originX: number, channel: 'L' | 'R', noise: () => number, lang: Language): void {
  c.save();
  c.translate(originX, METER_Y);

  for (let i = 3; i >= 1; i--) {
    const spread = i * 0.6;
    roundedPath(c, -spread, 1 - spread, METER_W + spread * 2, METER_H + spread * 2, 5 + spread);
    c.fillStyle = 'rgba(0,0,0,0.2)';
    c.fill();
  }

  // Brushed brass bezel.
  c.save();
  roundedPath(c, 0, 0, METER_W, METER_H, 5);
  c.fillStyle = linear(c, 0, 0, METER_W, METER_H, [
    [0, '#f8e7ab'],
    [0.16, '#cfa24d'],
    [0.36, '#8f6627'],
    [0.52, '#e8c878'],
    [0.74, '#a87c34'],
    [1, '#5c3f16'],
  ]);
  c.fill();
  c.clip();
  for (let y = 0.4; y < METER_H; y += 0.9) {
    const light = noise() > 0.5;
    c.fillStyle = rgba(light ? '255,244,200' : '60,36,6', 0.05 + noise() * 0.1);
    c.fillRect(0, y, METER_W, 0.45);
  }
  c.restore();

  roundedPath(c, 0.45, 0.45, METER_W - 0.9, METER_H - 0.9, 4.6);
  c.lineWidth = 0.8;
  c.strokeStyle = linear(c, 0, 0, 0, METER_H, [
    [0, 'rgba(255,249,216,0.95)'],
    [0.5, 'rgba(255,240,190,0.2)'],
    [1, 'rgba(38,22,3,0.8)'],
  ]);
  c.stroke();

  // Recess lip: dark above and lit below, which reads as depth.
  chamferPath(c, 4, 4, 120, 68, 9);
  c.fillStyle = linear(c, 0, 4, 0, 72, [
    [0, '#271806'],
    [0.6, '#7c5820'],
    [1, '#f4da94'],
  ]);
  c.fill();

  // Ivory dial, clipped to the chamfered opening.
  c.save();
  facePath(c);
  c.fillStyle = radial(c, 64, 34, 76, [
    [0, '#fffbea'],
    [0.45, '#f8efd3'],
    [0.8, '#e8d8ae'],
    [1, '#cfb983'],
  ]);
  c.fill();
  c.clip();

  for (let i = 0; i < 150; i++) {
    c.fillStyle = rgba('104,74,28', 0.025 + noise() * 0.055);
    c.fillRect(5 + noise() * 118, 5 + noise() * 58, 0.5, 0.5);
  }

  c.textAlign = 'center';
  c.textBaseline = 'middle';
  drawScale(c);
  text(c, 'dB', 64, 36, 8, '#1c1a16');
  text(c, engravings[lang].meter.peak, 64, 43.5, 4.8, '#4a4336');
  text(c, channel, 17, 52.5, 11, '#1c1a16');
  text(c, engravings[lang].meter.over, LAMP_X, 57.6, 4.8, '#8d1713');
  drawCover(c);

  c.fillStyle = linear(c, 0, 5, 0, 12, [
    [0, 'rgba(38,24,5,0.5)'],
    [0.4, 'rgba(38,24,5,0.16)'],
    [1, 'rgba(38,24,5,0)'],
  ]);
  c.fillRect(5, 5, 118, 7);
  c.fillStyle = linear(c, 5, 0, 10, 0, [
    [0, 'rgba(38,24,5,0.32)'],
    [1, 'rgba(38,24,5,0)'],
  ]);
  c.fillRect(5, 5, 5, 66);
  c.restore();

  // Lamp socket.
  disc(c, LAMP_X + 0.3, LAMP_Y + 0.6, LAMP_R + 1.5, 'rgba(50,32,8,0.35)');
  disc(
    c,
    LAMP_X,
    LAMP_Y,
    LAMP_R + 1.1,
    linear(c, LAMP_X - 4, LAMP_Y - 4, LAMP_X + 4, LAMP_Y + 4, [
      [0, '#f7e2a0'],
      [0.5, '#a0742d'],
      [1, '#4e3410'],
    ]),
  );
  disc(c, LAMP_X, LAMP_Y, LAMP_R + 0.25, '#160403');

  const inset = 5.2;
  drawScrew(c, inset, inset, 2.8, 0.55);
  drawScrew(c, METER_W - inset, inset, 2.8, -0.38);
  drawScrew(c, inset, METER_H - inset, 2.8, 1.92);
  drawScrew(c, METER_W - inset, METER_H - inset, 2.8, 1.12);
  c.restore();
}

function drawPlate(c: Ctx, lang: Language): void {
  const noise = createNoise(1993);
  c.save();
  roundedPath(c, 0, 0, WIDTH, HEIGHT, 3);
  c.fillStyle = linear(c, 0, 0, 0, HEIGHT, [
    [0, '#46535b'],
    [0.45, '#2e3940'],
    [1, '#1a2227'],
  ]);
  c.fill();
  c.clip();
  for (let i = 0; i < 240; i++) {
    c.fillStyle = noise() > 0.5 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.14)';
    c.fillRect(noise() * WIDTH, noise() * HEIGHT, 0.7, 0.7);
  }
  c.restore();

  c.save();
  roundedPath(c, 0.4, 0.4, WIDTH - 0.8, HEIGHT - 0.8, 2.8);
  c.lineWidth = 0.8;
  c.strokeStyle = linear(c, 0, 0, 0, HEIGHT, [
    [0, 'rgba(205,222,230,0.42)'],
    [0.5, 'rgba(205,222,230,0.06)'],
    [1, 'rgba(0,0,0,0.6)'],
  ]);
  c.stroke();
  c.restore();

  drawStaticMeter(c, LEFT_X, 'L', noise, lang);
  drawStaticMeter(c, RIGHT_X, 'R', noise, lang);
}

/* ---------- Moving parts and light ---------- */

function needlePath(c: Ctx, grow: number): void {
  c.beginPath();
  c.moveTo(-0.95 - grow, -20);
  c.lineTo(-0.26 - grow, -TIP_R);
  c.lineTo(0.26 + grow, -TIP_R);
  c.lineTo(0.95 + grow, -20);
  c.closePath();
}

function drawNeedle(c: Ctx, angle: number): void {
  c.save();
  // Everything below the cover's curved edge stays hidden.
  c.beginPath();
  c.moveTo(5, 5);
  c.lineTo(123, 5);
  c.lineTo(123, 64);
  c.quadraticCurveTo(64, 59, 5, 64);
  c.closePath();
  c.clip();

  const shadows = [
    [2.2, 2.6, 0.85, 0.1],
    [1.4, 1.7, 0.3, 0.2],
  ] as const;
  for (const [dx, dy, grow, alpha] of shadows) {
    c.save();
    c.translate(PIVOT_X + dx, PIVOT_Y + dy);
    c.rotate(angle);
    needlePath(c, grow);
    c.fillStyle = rgba('48,26,8', alpha);
    c.fill();
    c.restore();
  }

  c.save();
  c.translate(PIVOT_X, PIVOT_Y);
  c.rotate(angle);
  needlePath(c, 0);
  c.fillStyle = '#980d12';
  c.fill();
  // The lit facet makes the pointer read as folded metal.
  c.beginPath();
  c.moveTo(-0.95, -20);
  c.lineTo(-0.26, -TIP_R);
  c.lineTo(0.04, -TIP_R);
  c.lineTo(0.08, -20);
  c.closePath();
  c.fillStyle = '#e72a2c';
  c.fill();
  c.restore();
  c.restore();
}

function drawLamp(c: Ctx, level: number): void {
  if (level > 0) {
    disc(
      c,
      LAMP_X,
      LAMP_Y,
      13,
      radial(c, LAMP_X, LAMP_Y, 13, [
        [0, rgba('255,64,32', 0.6 * level)],
        [0.4, rgba('255,64,32', 0.24 * level)],
        [1, rgba('255,64,32', 0)],
      ]),
    );
  }
  disc(
    c,
    LAMP_X,
    LAMP_Y,
    LAMP_R,
    radial(
      c,
      LAMP_X,
      LAMP_Y,
      LAMP_R,
      [
        [0, '#8a2a24'],
        [0.55, '#541110'],
        [1, '#250505'],
      ],
      LAMP_X - 0.8,
      LAMP_Y - 1,
    ),
  );
  if (level > 0) {
    disc(
      c,
      LAMP_X,
      LAMP_Y,
      LAMP_R,
      radial(c, LAMP_X, LAMP_Y, LAMP_R, [
        [0, rgba('255,244,218', level)],
        [0.35, rgba('255,128,84', level)],
        [1, rgba('218,22,14', level)],
      ]),
    );
  }
  disc(c, LAMP_X - 1.1, LAMP_Y - 1.3, 0.65, 'rgba(255,255,255,0.62)');
}

function drawGlass(c: Ctx): void {
  c.save();
  facePath(c);
  c.clip();
  c.beginPath();
  c.moveTo(5, 5);
  c.lineTo(58, 5);
  c.lineTo(28, 71);
  c.lineTo(5, 71);
  c.closePath();
  c.fillStyle = linear(c, 5, 5, 48, 60, [
    [0, 'rgba(255,255,255,0.2)'],
    [0.55, 'rgba(255,255,255,0.07)'],
    [1, 'rgba(255,255,255,0.02)'],
  ]);
  c.fill();
  c.beginPath();
  c.moveTo(92, 5);
  c.lineTo(99, 5);
  c.lineTo(69, 71);
  c.lineTo(62, 71);
  c.closePath();
  c.fillStyle = 'rgba(255,255,255,0.045)';
  c.fill();
  c.restore();

  facePath(c);
  c.lineWidth = 0.6;
  c.strokeStyle = 'rgba(22,13,2,0.66)';
  c.stroke();
}

function drawLiveMeter(c: Ctx, originX: number, movement: Movement, glow: number): void {
  c.save();
  c.translate(originX, METER_Y);
  if (glow > 0) {
    facePath(c);
    c.fillStyle = radial(c, 64, 58, 72, [
      [0, rgba('255,210,120', 0.3 * glow)],
      [0.6, rgba('255,218,142', 0.12 * glow)],
      [1, rgba('255,218,142', 0)],
    ]);
    c.fill();
  }
  drawNeedle(c, needleAngle(movement.pos));
  if (glow < 1) {
    facePath(c);
    c.fillStyle = rgba('12,17,24', 0.44 * (1 - glow));
    c.fill();
  }
  drawLamp(c, movement.lamp);
  drawGlass(c);
  c.restore();
}

/* ---------- Static cache ---------- */

function deviceScale(ctx: Ctx): number {
  if (typeof ctx.getTransform !== 'function') return 1;
  const m = ctx.getTransform() as DOMMatrix | undefined;
  if (!m) return 1;
  const s = Math.max(Math.hypot(m.a, m.b), Math.hypot(m.c, m.d));
  return Number.isFinite(s) ? clamp(Math.ceil(s * 4 - 1e-6) / 4, 1, 4) : 1;
}

function createPlate(ctx: Ctx, scale: number, lang: Language): Plate | undefined {
  const w = Math.ceil(WIDTH * scale);
  const h = Math.ceil(HEIGHT * scale);

  const render = (image: CanvasImageSource, c: Ctx): Plate => {
    c.scale(w / WIDTH, h / HEIGHT);
    drawPlate(c, lang);
    return { image, scale };
  };

  if (typeof OffscreenCanvas !== 'undefined') {
    try {
      const canvas = new OffscreenCanvas(w, h);
      // Both 2D contexts share every drawing member used in this module.
      const c = canvas.getContext('2d') as unknown as Ctx | null;
      if (c) return render(canvas, c);
    } catch {
      // Fall through to a document canvas.
    }
  }

  const host = ctx.canvas as HTMLCanvasElement | undefined;
  const doc = host?.ownerDocument ?? (typeof document === 'undefined' ? undefined : document);
  if (!doc) return undefined;
  try {
    const canvas = doc.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d');
    return c ? render(canvas, c) : undefined;
  } catch {
    return undefined;
  }
}

/* ---------- Public component ---------- */

export function mixMeters(ctx: CanvasRenderingContext2D, lang: Language = 'en'): MixMeters {
  // Slightly unequal movements: no two real coils are perfectly matched.
  const left = createMovement(30, 0.72);
  const right = createMovement(29.2, 0.74);
  let glow = 0;
  let lastT: number | undefined;
  let plate: Plate | undefined;
  let cacheable = true;

  function elapsed(t: number): number {
    if (!Number.isFinite(t)) return 0;
    const dt = lastT === undefined ? 0 : clamp(t - lastT, 0, MAX_GAP_S);
    lastT = t;
    return dt;
  }

  function paintPlate(): void {
    if (cacheable) {
      const scale = deviceScale(ctx);
      if (plate?.scale !== scale) {
        plate = createPlate(ctx, scale, lang);
        cacheable = plate !== undefined;
      }
    }
    if (plate) ctx.drawImage(plate.image, 0, 0, WIDTH, HEIGHT);
    else drawPlate(ctx, lang);
  }

  return {
    tick(tSeconds, leftDBFS, rightDBFS, powered, still) {
      const l = cleanDb(leftDBFS);
      const r = cleanDb(rightDBFS);
      const dt = elapsed(tSeconds);

      if (still) {
        settle(left, l, powered);
        settle(right, r, powered);
        glow = powered ? 1 : 0;
      } else {
        advance(left, l, powered, dt);
        advance(right, r, powered, dt);
        const target = powered ? 1 : 0;
        const tau = powered ? GLOW_ON_S : GLOW_OFF_S;
        glow = target + (glow - target) * Math.exp(-dt / tau);
      }

      ctx.save();
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      paintPlate();
      drawLiveMeter(ctx, LEFT_X, left, glow);
      drawLiveMeter(ctx, RIGHT_X, right, glow);
      ctx.restore();
    },
  };
}
