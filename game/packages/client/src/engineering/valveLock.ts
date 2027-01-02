/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
type RGB = readonly [number, number, number];
type Stop = readonly [offset: number, color: string];
type Line = readonly [x0: number, y0: number, x1: number, y1: number, color: string];
type Tween = { from: number; to: number; at: number };

const W = 56,
  H = 50,
  CX = 26,
  CY = 27,
  LAMP_X = 48.5,
  LAMP_Y = 7.5,
  TAU = Math.PI * 2;
const ARMED_ANGLE = (62 * Math.PI) / 180,
  ARM_S = 0.16,
  PRESS_S = 0.07;
const LIGHT_X = -0.6,
  LIGHT_Y = -0.8; // unit vector towards the light, upper left
const WELL_R = 15.4,
  TRIM_R = 18,
  COLLAR_R = 8.2;
const CHROME: readonly Stop[] = [
  [0, '#fafdff'],
  [0.26, '#b3bcc5'],
  [0.46, '#525b64'],
  [0.53, '#20262c'],
  [0.62, '#bec7cf'],
  [0.8, '#eef3f7'],
  [1, '#6b747d'],
];

const mix = ([r, g, b]: RGB, [r2, g2, b2]: RGB, p: number, alpha = 1): string =>
  `rgba(${Math.round(r + (r2 - r) * p)},${Math.round(g + (g2 - g) * p)},${Math.round(b + (b2 - b) * p)},${alpha})`;
const black = (alpha: number): string => `rgba(0,0,0,${alpha.toFixed(3)})`;
const white = (alpha: number): string => `rgba(255,255,255,${alpha.toFixed(3)})`;

const sample = (w: Tween, now: number, dur: number): number => {
  const k = Math.min(1, Math.max(0, (now - w.at) / dur));
  return k > 1 - 1e-6 ? w.to : w.from + (w.to - w.from) * k * k * (3 - 2 * k);
};
const aim = (w: Tween, to: number, now: number, dur: number, snap: boolean): number => {
  if (snap) w.from = w.to = to;
  else if (to !== w.to) {
    w.from = sample(w, now, dur); // retarget from the current pose, so reversals never jump
    w.to = to;
    w.at = now;
  }
  return sample(w, now, dur);
};

/** Draws in 56 x 50 logical units at the context origin; the host owns DPR scaling. `t` is in seconds. */
export function valveLock(ctx: CanvasRenderingContext2D): {
  tick(t: number, pressed: boolean, armed: boolean, still: boolean): void;
} {
  const fillStops = (g: CanvasGradient, stops: readonly Stop[]): CanvasGradient => {
    for (const [o, c] of stops) g.addColorStop(o, c);
    return g;
  };
  const linear = (x0: number, y0: number, x1: number, y1: number, stops: readonly Stop[]) =>
    fillStops(ctx.createLinearGradient(x0, y0, x1, y1), stops);
  const radial = (x: number, y: number, r: number, dx: number, dy: number, stops: readonly Stop[]) =>
    fillStops(ctx.createRadialGradient(x + dx, y + dy, 0, x, y, r), stops);
  const lit = (x: number, y: number, r: number, stops: readonly Stop[], lx = LIGHT_X, ly = LIGHT_Y) =>
    linear(x + lx * r, y + ly * r, x - lx * r, y - ly * r, stops);
  const disc = (x: number, y: number, r: number, style: string | CanvasGradient): void => {
    ctx.fillStyle = style;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  };
  const arc = (r: number, a0: number, a1: number, width: number, color: string): void => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(CX, CY, r, a0, a1);
    ctx.stroke();
  };
  const line = ([x0, y0, x1, y1, color]: Line, width: number): void => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  };
  const capsule = (y0: number, y1: number, r: number, style: string | CanvasGradient): void => {
    ctx.fillStyle = style;
    ctx.beginPath();
    ctx.arc(0, y0 + r, r, Math.PI, 0);
    ctx.arc(0, y1 - r, r, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
  };

  // Wear is generated once from a fixed seed: every instance and every frame matches.
  let seed = 0x51f15e;
  const rnd = (): number => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const panelWear = Array.from({ length: 52 }, (): Line => {
    const x = rnd() * W - 6,
      y = rnd() * H,
      len = 5 + rnd() * 20,
      a = 0.03 + rnd() * 0.07;
    return [x, y, x + len, y + (rnd() - 0.5) * 0.5, rnd() < 0.5 ? white(a) : black(a * 1.8)];
  });
  const collarWear = Array.from({ length: 13 }, (): Line => {
    const y = (rnd() * 2 - 1) * COLLAR_R * 0.9,
      half = Math.sqrt(COLLAR_R ** 2 - y * y) * 0.94;
    const x0 = -half + rnd() * half * 0.6,
      a = 0.08 + rnd() * 0.14;
    return [x0, y, half - rnd() * half * 0.6, y, rnd() < 0.5 ? white(a) : black(a)];
  });

  // Static materials, built once.
  const panelPaint = linear(0, 0, W * 0.45, H, [
    [0, '#5a6067'],
    [0.35, '#42474d'],
    [0.55, '#4c5157'],
    [1, '#2a2e33'],
  ]);
  const sheen = linear(0, 6, W, 34, [
    [0, white(0)],
    [0.36, white(0.03)],
    [0.5, white(0.11)],
    [0.64, white(0.02)],
    [1, white(0)],
  ]);
  const trimPaint = lit(CX, CY, TRIM_R, [
    [0, '#2a0508'],
    [0.4, '#5c0d12'],
    [0.75, '#7c161b'],
    [1, '#a32b2c'],
  ]);
  const wellPaint = radial(CX, CY, WELL_R, 3, 4, [
    [0, '#30353a'],
    [0.65, '#1b1f23'],
    [1, '#090b0d'],
  ]);
  const collarPaint = lit(CX, CY, COLLAR_R, CHROME);
  const bezelPaint = lit(LAMP_X, LAMP_Y, 4.2, CHROME);
  const screws = (
    [
      [5, 5, 0.5],
      [5, 45, 2.2],
      [51, 45, 1.1],
    ] as const
  ).map(([x, y, a]) => ({
    x,
    y,
    paint: lit(x, y, 2.1, CHROME),
    slot: [
      x - Math.cos(a) * 1.5,
      y - Math.sin(a) * 1.5,
      x + Math.cos(a) * 1.5,
      y + Math.sin(a) * 1.5,
      '#15191d',
    ] as Line,
  }));

  const ticks = (offset: number, color: string): void => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let i = 0; i < 36; i++) {
      const a = (i * TAU) / 36,
        s = Math.sin(a),
        c = -Math.cos(a),
        inner = i % 3 === 0 ? 18.8 : 20;
      ctx.moveTo(CX + s * inner + LIGHT_X * offset, CY + c * inner + LIGHT_Y * offset);
      ctx.lineTo(CX + s * 21.3 + LIGHT_X * offset, CY + c * 21.3 + LIGHT_Y * offset);
    }
    ctx.stroke();
  };

  const drawPanel = (): void => {
    ctx.fillStyle = panelPaint;
    ctx.fillRect(0, 0, W, H);
    for (const w of panelWear) line(w, 0.35);
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, W, H);
    line([0, 0.4, W, 0.4, white(0.3)], 0.8);
    line([0.4, 0, 0.4, H, white(0.16)], 0.8);
    line([0, H - 0.4, W, H - 0.4, black(0.5)], 0.8);
    line([W - 0.4, 0, W - 0.4, H, black(0.4)], 0.8);
    for (const s of screws) {
      disc(s.x + 0.4, s.y + 0.5, 2.5, black(0.45));
      disc(s.x, s.y, 2.1, s.paint);
      line(s.slot, 0.7);
    }
    ticks(0.5, black(0.75)); // shaded groove wall on the light side
    ticks(0, '#d3dae0');
    disc(CX, CY, TRIM_R, trimPaint);
    arc(TRIM_R, 0, TAU, 0.5, black(0.6));
    arc(TRIM_R - 0.6, 0.15, 1.7, 0.5, 'rgba(255,150,140,0.4)');
    disc(CX, CY, WELL_R, wellPaint);
    arc(WELL_R, 0.1, 1.75, 0.5, white(0.32));
  };

  const drawLamp = (p: number): void => {
    disc(
      LAMP_X,
      LAMP_Y,
      14,
      radial(LAMP_X, LAMP_Y, 14, 0, 0, [
        [0, mix([120, 10, 12], [255, 164, 34], p, 0.16 + 0.4 * p)],
        [0.4, mix([120, 10, 12], [255, 140, 20], p, 0.05 + 0.13 * p)],
        [1, mix([120, 10, 12], [255, 140, 20], p, 0)],
      ]),
    );
    disc(LAMP_X, LAMP_Y, 4.2, bezelPaint);
    disc(LAMP_X, LAMP_Y, 3.3, '#0b0c0e');
    disc(
      LAMP_X,
      LAMP_Y,
      2.9,
      radial(LAMP_X, LAMP_Y, 2.9, -0.5, -0.6, [
        [0, mix([150, 22, 20], [255, 238, 176], p)],
        [0.5, mix([92, 8, 10], [255, 150, 16], p)],
        [1, mix([38, 3, 5], [150, 66, 4], p)],
      ]),
    );
    disc(LAMP_X - 1, LAMP_Y - 1.2, 0.65, white(0.5));
  };

  const pose = (dx: number, dy: number, angle: number, scale: number): void => {
    ctx.save();
    ctx.translate(CX + dx, CY + dy);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
  };

  const drawKey = (angle: number, dip: number): void => {
    const scale = 1 - 0.07 * dip,
      lift = 1 - 0.85 * dip;
    for (let i = 3; i > 0; i--) {
      const grow = i * 0.55 * lift;
      pose(-LIGHT_X * 2.5 * lift, -LIGHT_Y * 2.5 * lift, angle, scale);
      capsule(-14.2 - grow, 13.2 + grow, 2.7 + grow, black(0.16));
      capsule(-10.4 - grow, 11.4 + grow, 4.6 + grow, black(0.16));
      ctx.restore();
    }
    disc(CX, CY, COLLAR_R * scale, collarPaint); // round, so its reflection stays put
    // Light in key space (inverse rotation): highlights slide as the key turns.
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const lx = LIGHT_X * c + LIGHT_Y * s,
      ly = LIGHT_Y * c - LIGHT_X * s,
      h = 0.5 + 0.35 * lx;
    pose(0, 0, angle, scale);
    for (const w of collarWear) line(w, 0.3);
    capsule(
      -14.2,
      13.2,
      2.7,
      linear(-2.7, 0, 2.7, 0, [
        [0, '#59626b'],
        [h - 0.1, '#cdd5dc'],
        [h, '#ffffff'],
        [h + 0.12, '#b4bdc6'],
        [h + 0.24, '#2a3138'],
        [1, '#98a1a9'],
      ]),
    );
    capsule(
      -10.4,
      11.4,
      4.6,
      linear(-4.6, 0, 4.6, 0, [
        [0, '#0a0807'],
        [h - 0.1, '#2c2624'],
        [h, '#6b625d'],
        [h + 0.1, '#2a2422'],
        [0.7, '#0d0b0a'],
        [1, '#1d1816'],
      ]),
    );
    ctx.lineCap = 'round';
    line([lx * 2.5, -6.6, lx * 2.5, 7.4, white(0.13)], 1.3);
    line([0, -8.9, 0, -5, '#dfe6ec'], 1.1);
    for (const y of [5, 6.8, 8.6]) {
      line([-2.9, y, 2.9, y, black(0.8)], 0.7);
      line([-2.9, y + 0.55, 2.9, y + 0.55, white(0.14)], 0.35);
    }
    disc(0, 0, 2.7, black(0.6));
    disc(0, 0, 2.2, lit(0, 0, 2.2, CHROME, lx, ly));
    line([0, -1.3, 0, 1.3, '#1a1f24'], 0.7);
    capsule(-10.4, 11.4, 4.6, black(0.24 * dip));
    ctx.restore();
    const mid = Math.atan2(LIGHT_Y, LIGHT_X);
    arc(WELL_R - 1.4, mid - 1.4, mid + 1.4, 2.8, black(0.5 * dip)); // well lip shades the sunken key
  };

  const arm: Tween = { from: 0, to: 0, at: 0 },
    press: Tween = { from: 0, to: 0, at: 0 };
  let clock = 0,
    last = Number.NaN,
    fresh = true;

  return {
    tick(t, pressed, armed, still) {
      const dt = t - last;
      if (dt > 0 && Number.isFinite(dt)) clock += dt; // tolerates NaN and host clock resets
      if (Number.isFinite(t)) last = t;
      const snap = still || fresh;
      fresh = false;
      const p = aim(arm, armed ? 1 : 0, clock, ARM_S, snap);
      const dip = aim(press, pressed ? 1 : 0, clock, PRESS_S, snap);

      ctx.save();
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.shadowColor = 'transparent';
      ctx.lineCap = 'butt';
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.clip();
      drawPanel();
      drawLamp(p);
      drawKey(ARMED_ANGLE * p, dip);
      ctx.restore();
    },
  };
}
