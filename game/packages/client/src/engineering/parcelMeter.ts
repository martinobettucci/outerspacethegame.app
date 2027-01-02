/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
// parcelMeter.ts: owns its canvas (548x44 backing store); display it at 274x22 CSS px.
type Ink = string | CanvasGradient;
type Stops = readonly (readonly [offset: number, color: string])[];

const W = 274,
  H = 22,
  DPR = 2;
const BARS = 52,
  STEP = 5,
  BAR_W = 2.4,
  BAR_H = 9,
  BAR_Y = 6.5;
const X0 = (W - ((BARS - 1) * STEP + BAR_W)) / 2; // 8.3: bank is centred
const UNDERLAP = 0.5 / BAR_W; // amber runs 1 device px under mint, hiding the AA seam
const HALO = 1.2;
const PERIOD = 4.2,
  SPEED = 110,
  SHEEN = 13; // s, px/s, half-width px

const legit = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);
const snap = (n: number): number => Math.round(n * 1e6) / 1e6;
const noise = (i: number): number => {
  const s = Math.sin(i * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};
/** Bar units -> x, skipping the gaps between bars. */
const xAt = (u: number): number => {
  const i = Math.floor(u);
  return X0 + i * STEP + (u - i) * BAR_W;
};

export function parcelMeter(ctx: CanvasRenderingContext2D): {
  tick(tSeconds: number, paid: number, offered: number, total: number, still: boolean): void;
} {
  if (ctx.canvas.width !== W * DPR) ctx.canvas.width = W * DPR;
  if (ctx.canvas.height !== H * DPR) ctx.canvas.height = H * DPR;

  const lin = (x0: number, y0: number, x1: number, y1: number, stops: Stops): CanvasGradient => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const [offset, color] of stops) g.addColorStop(offset, color);
    return g;
  };
  const down = (y0: number, y1: number, stops: Stops): CanvasGradient => lin(0, y0, 0, y1, stops);
  const barBottom = BAR_Y + BAR_H;

  const nickel = down(0.5, 21.5, [
    [0, '#f1eee6'],
    [0.08, '#b9b6ae'],
    [0.16, '#8b8881'],
    [0.84, '#6d6a65'],
    [0.93, '#a5a29a'],
    [1, '#4b4945'],
  ]);
  const anisotropy = lin(0, 0, W, 0, [
    [0, 'rgba(0,0,0,.28)'],
    [0.17, 'rgba(255,255,255,.3)'],
    [0.36, 'rgba(0,0,0,.1)'],
    [0.63, 'rgba(255,255,255,.18)'],
    [0.82, 'rgba(0,0,0,.14)'],
    [1, 'rgba(0,0,0,.34)'],
  ]);
  const graphite = down(3.5, 18.5, [
    [0, '#090706'],
    [0.3, '#191512'],
    [1, '#2b2520'],
  ]);
  const pit = down(BAR_Y, barBottom, [
    [0, '#040303'],
    [0.6, '#0d0b09'],
    [1, '#16120f'],
  ]);
  const mint = down(BAR_Y, barBottom, [
    [0, '#2fae88'],
    [0.45, '#b9ffe6'],
    [1, '#2a9c7b'],
  ]);
  const amber = down(BAR_Y, barBottom, [
    [0, '#c07a16'],
    [0.45, '#ffd27a'],
    [1, '#a9650f'],
  ]);
  const mintHalo = down(BAR_Y - HALO, barBottom + HALO, [
    [0, 'rgba(70,235,180,0)'],
    [0.5, 'rgba(70,235,180,.26)'],
    [1, 'rgba(70,235,180,0)'],
  ]);
  const amberHalo = down(BAR_Y - HALO, barBottom + HALO, [
    [0, 'rgba(255,165,40,0)'],
    [0.5, 'rgba(255,165,40,.24)'],
    [1, 'rgba(255,165,40,0)'],
  ]);
  const sheen = lin(-SHEEN, 0, SHEEN, 0, [
    [0, 'rgba(255,250,232,0)'],
    [0.5, 'rgba(255,250,232,.34)'],
    [1, 'rgba(255,250,232,0)'],
  ]);
  const glass = down(3.5, 18.5, [
    [0, 'rgba(255,255,255,.15)'],
    [0.38, 'rgba(255,255,255,.03)'],
    [0.75, 'rgba(255,255,255,0)'],
    [1, 'rgba(220,235,255,.07)'],
  ]);
  const reflection = lin(6, 0, 268, 0, [
    [0, 'rgba(255,255,255,0)'],
    [0.2, 'rgba(255,255,255,.17)'],
    [0.55, 'rgba(255,255,255,.04)'],
    [1, 'rgba(255,255,255,.08)'],
  ]);

  // Brush marks: deterministic hairlines confined to the top and bottom rails.
  const grain = Array.from({ length: 72 }, (_, i) => ({
    x: 4 + noise(i) * 200,
    y: (i % 8 < 4 ? 1.25 : 19.25) + (i % 4) * 0.4,
    w: 20 + noise(i + 101) * 46,
    light: i % 3 === 0,
  }));

  const home = (): void => ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const fill = (ink: Ink): void => {
    ctx.fillStyle = ink;
    ctx.fill();
  };
  const box = (x: number, y: number, w: number, h: number, ink: Ink): void => {
    ctx.fillStyle = ink;
    ctx.fillRect(x, y, w, h);
  };
  const panel = (x: number, y: number, w: number, h: number, r: number, ink: Ink): void => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    fill(ink);
  };
  /** Path the bar interval [from, to]; any growth scales with each bar's lit fraction. */
  const trace = (from: number, to: number, grow = 0, dy = 0): void => {
    ctx.beginPath();
    for (let i = Math.floor(from); i < to; i++) {
      const a = Math.max(0, from - i);
      const part = Math.min(1, to - i) - a;
      const g = grow * part;
      ctx.rect(X0 + i * STEP + a * BAR_W - g, BAR_Y - g + dy, part * BAR_W + 2 * g, BAR_H + 2 * g);
    }
  };

  const housing = (): void => {
    box(0, 0, W, H, '#000');
    panel(0.5, 0.5, 273, 21, 4.5, nickel);
    panel(0.5, 0.5, 273, 21, 4.5, anisotropy);
    for (const light of [true, false]) {
      ctx.beginPath();
      for (const g of grain) if (g.light === light) ctx.rect(g.x, g.y, g.w, 0.3);
      fill(light ? 'rgba(255,255,255,.3)' : 'rgba(20,18,16,.2)');
    }
    panel(3, 3.5, 268, 16, 3, 'rgba(255,248,236,.42)'); // lit lower lip
    panel(3, 3, 268, 16, 3, '#050403');
    panel(3.5, 3.5, 267, 15, 2.5, graphite);
    trace(0, BARS, 0, 0.5);
    fill('rgba(255,226,196,.13)'); // recess lower edges
    trace(0, BARS);
    fill(pit);
  };

  const cover = (): void => {
    panel(3.5, 3.5, 267, 15, 2.5, glass);
    ctx.beginPath();
    ctx.moveTo(6, 4.5);
    ctx.lineTo(268, 4.5);
    ctx.quadraticCurveTo(W / 2, 10, 6, 4.5);
    fill(reflection);
  };

  return {
    tick(tSeconds, paid, offered, total, still) {
      const p = legit(paid),
        o = legit(offered),
        t = legit(total);
      const paidPart = t > 0 ? Math.min(1, p / t) : 0;
      const u = snap(paidPart * BARS);
      const v = t > 0 ? snap(Math.min(1, paidPart + o / t) * BARS) : 0;
      const hasOffer = v > u;
      const complete = t > 0 && p >= t; // exact, never inferred from rounding

      ctx.save();
      home();
      ctx.globalCompositeOperation = 'source-over';
      housing();

      // End stops: ember on the left = empty; mint on the right plus rail = fully paid.
      box(5.2, 9.5, 1.2, 3, t > 0 && v === 0 ? '#d0603c' : '#070504');
      box(W - 6.4, 9.5, 1.2, 3, complete ? '#a6ffdf' : '#070504');
      if (complete) box(X0, 16.5, W - 2 * X0, 0.5, '#58d9ae');

      ctx.globalCompositeOperation = 'lighter';
      if (hasOffer) {
        trace(u, v, HALO);
        fill(amberHalo);
      }
      trace(0, u, HALO);
      fill(mintHalo);
      ctx.globalCompositeOperation = 'source-over';

      if (hasOffer) {
        trace(Math.max(Math.floor(u), u - UNDERLAP), v);
        fill(amber);
      }
      trace(0, u);
      fill(mint);

      if (hasOffer && !still && Number.isFinite(tSeconds)) {
        const phase = ((tSeconds % PERIOD) + PERIOD) % PERIOD;
        const cx = xAt(u) - SHEEN + SPEED * phase;
        if (cx < xAt(v) + SHEEN) {
          trace(u, v); // path is fixed here; the translate moves only the gradient
          ctx.translate(cx, 0);
          fill(sheen);
          home();
        }
      }

      cover();
      ctx.restore();
    },
  };
}
