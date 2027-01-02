/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
type Point = readonly [x: number, y: number];
type Polyline = readonly Point[];
type Stop = readonly [offset: number, color: string];
type Swatch = readonly [x: number, y: number, w: number, h: number, fill: string];
interface Vec {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

const W = 384,
  H = 256,
  CX = 192,
  CY = 128,
  TAU = Math.PI * 2,
  DEG = Math.PI / 180;
const BAND_TOP = 109,
  BAND_ROWS = 39; // pixel rows 109..147 inclusive
const RING = 108,
  BALL = 68,
  EYE = 3.2; // px, px, camera distance in sphere radii
const LEFT = 16,
  RIGHT = 312,
  UPPER = 44,
  LOWER = 156,
  PANEL = 56;
const PERIOD = 72,
  REST = -60 * DEG; // seconds per lap, bead angle at t = 0

/** Lat/long lines of a tilted sphere in true perspective: side 1 = near shell, -1 = far shell. */
function graticule(radius: number, side: 1 | -1): Polyline[] {
  const lines: Polyline[] = [],
    limb = 1 / EYE,
    focal = radius * Math.sqrt(EYE * EYE - 1);
  const st = Math.sin(24 * DEG),
    ct = Math.cos(24 * DEG);
  const vertex = (lat: number, lon: number): Vec => {
    const c = Math.cos(lat * DEG),
      y = Math.sin(lat * DEG);
    const x = c * Math.sin((lon + 6) * DEG),
      z = c * Math.cos((lon + 6) * DEG);
    return { x, y: y * ct - z * st, z: y * st + z * ct };
  };
  const screen = (v: Vec): Point => [CX + (focal * v.x) / (EYE - v.z), CY - (focal * v.y) / (EYE - v.z)];
  const visible = (v: Vec): boolean => side * (v.z - limb) >= 0;
  const add = (samples: readonly Vec[]): void => {
    let run: Point[] = [];
    let prev: Vec | undefined;
    for (const v of samples) {
      const seen = visible(v);
      if (prev && seen !== visible(prev)) {
        // cut exactly on the limb plane
        const u = (limb - prev.z) / (v.z - prev.z);
        run.push(screen({ x: prev.x + u * (v.x - prev.x), y: prev.y + u * (v.y - prev.y), z: limb }));
        if (!seen) {
          lines.push(run);
          run = [];
        }
      }
      if (seen) run.push(screen(v));
      prev = v;
    }
    if (run.length > 1) lines.push(run);
  };
  const sweep = (from: number, to: number, at: (a: number) => Vec): void =>
    add(Array.from({ length: (to - from) / 5 + 1 }, (_, i) => at(from + i * 5)));
  for (let lat = -75; lat <= 75; lat += 15) sweep(0, 360, (lon) => vertex(lat, lon));
  for (let lon = 0; lon < 360; lon += 15) sweep(-75, 75, (lat) => vertex(lat, lon));
  return lines;
}

/** Crossed 8-step grayscale (code 16..184, step 24) and constant-luma BT.601 chroma steps. */
function swatches(): Swatch[] {
  const out: Swatch[] = [];
  for (let row = 0; row < 8; row++) {
    const up = 16 + 24 * row,
      down = 184 - 24 * row;
    out.push([LEFT, UPPER + row * 7, 28, 7, `rgb(${up},${up},${up})`]);
    out.push([LEFT + 28, UPPER + row * 7, 28, 7, `rgb(${down},${down},${down})`]);
    for (let col = 0; col < 4; col++) {
      const amp = 10 * (col + 1),
        cb = amp * Math.cos(row * 45 * DEG),
        cr = amp * Math.sin(row * 45 * DEG);
      const rgb = [92 + 1.402 * cr, 92 - 0.344136 * cb - 0.714136 * cr, 92 + 1.772 * cb].map(Math.round);
      out.push([RIGHT + col * 14, LOWER + row * 7, 14, 7, `rgb(${rgb.join(',')})`]);
    }
  }
  return out;
}

function ramp(gradient: CanvasGradient, ...stops: readonly Stop[]): CanvasGradient {
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  return gradient;
}

export function testCard(ctx: CanvasRenderingContext2D): { tick(tSeconds: number, still: boolean): void } {
  const bowlLines = graticule(RING, -1),
    ballLines = graticule(BALL, 1),
    steps = swatches();
  const degrees = Array.from({ length: 72 }, (_, i): Polyline => {
    const c = Math.cos(i * 5 * DEG),
      s = Math.sin(i * 5 * DEG),
      r = RING + (i % 6 === 0 ? 7 : 5);
    return [
      [CX + (RING + 2) * c, CY + (RING + 2) * s],
      [CX + r * c, CY + r * s],
    ];
  });
  const field = ramp(
    ctx.createRadialGradient(CX, CY, 40, CX, CY, 230),
    [0, '#29373d'],
    [0.55, '#172126'],
    [1, '#080c0f'],
  );
  const bowl = ramp(
    ctx.createRadialGradient(CX + 34, CY + 40, 10, CX, CY, RING),
    [0, '#33424a'],
    [0.6, '#1b262c'],
    [1, '#090e11'],
  );
  const shade = ramp(
    ctx.createRadialGradient(CX + 12, CY + 14, 50, CX + 12, CY + 14, 88),
    [0, 'rgba(0,0,0,.8)'],
    [0.45, 'rgba(0,0,0,.6)'],
    [1, 'rgba(0,0,0,0)'],
  );
  const steel = ramp(
    ctx.createRadialGradient(CX - 26, CY - 38, 4, CX, CY, BALL),
    [0, '#a9b1ae'],
    [0.25, '#7b8584'],
    [0.55, '#475054'],
    [0.82, '#1c2327'],
    [0.94, '#11171a'],
    [1, '#3b474e'],
  );
  const room = ramp(
    ctx.createLinearGradient(0, CY - BALL, 0, CY + BALL),
    [0, 'rgba(146,172,184,.3)'],
    [0.2, 'rgba(146,172,184,.05)'],
    [0.36, 'rgba(4,8,10,.34)'],
    [0.5, 'rgba(0,0,0,.5)'],
    [0.68, 'rgba(10,9,8,.12)'],
    [0.82, 'rgba(158,124,80,.22)'],
    [1, 'rgba(10,8,6,.35)'],
  );
  const glint = ramp(
    ctx.createRadialGradient(CX - 32, CY - 46, 0, CX - 32, CY - 46, 18),
    [0, 'rgba(222,230,222,.72)'],
    [0.3, 'rgba(206,218,212,.3)'],
    [1, 'rgba(190,206,204,0)'],
  );
  const bounce = ramp(
    ctx.createRadialGradient(CX + 26, CY + 46, 0, CX + 26, CY + 46, 26),
    [0, 'rgba(180,142,92,.32)'],
    [1, 'rgba(180,142,92,0)'],
  );
  const rim = ramp(
    ctx.createLinearGradient(CX - 76, CY - 76, CX + 76, CY + 76),
    [0, '#93a09e'],
    [0.45, '#3d494d'],
    [0.75, '#1d2629'],
    [1, '#6d6554'],
  );

  const disc = (x: number, y: number, r: number, fill: string | CanvasGradient): void => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  const circle = (
    x: number,
    y: number,
    r: number,
    stroke: string | CanvasGradient,
    width: number,
  ): void => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  const etch = (lines: readonly Polyline[], stroke: string, width: number, shift = 0): void => {
    ctx.beginPath();
    for (const line of lines) {
      let first = true;
      for (const [x, y] of line) {
        if (first) ctx.moveTo(x + shift, y + shift);
        else ctx.lineTo(x + shift, y + shift);
        first = false;
      }
    }
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  };

  function drawField(): void {
    ctx.fillStyle = field;
    ctx.fillRect(0, 0, W, H);
    ctx.beginPath(); // 16 px crosshatch
    for (let x = 16; x < W; x += 16) ctx.rect(x, 0, 1, H);
    for (let y = 16; y < H; y += 16) ctx.rect(0, y, W, 1);
    ctx.fillStyle = 'rgba(126,152,152,.15)';
    ctx.fill();
    ctx.beginPath(); // edge castellations, then the two projection rulers
    for (let x = 0; x < W; x += 32) {
      ctx.rect(x, 0, 16, 3);
      ctx.rect(x + 16, H - 3, 16, 3);
    }
    for (let y = 0; y < H; y += 32) {
      ctx.rect(0, y, 3, 16);
      ctx.rect(W - 3, y + 16, 3, 16);
    }
    ctx.rect(CX - RING, 6, RING * 2 + 1, 1);
    ctx.rect(CX - RING, 249, RING * 2 + 1, 1);
    for (let i = 0; i <= 24; i++) {
      const x = CX - RING + i * 9,
        h = i % 6 === 0 ? 5 : 3;
      ctx.rect(x, 7, 1, h);
      ctx.rect(x, 249 - h, 1, h);
    }
    ctx.fillStyle = '#5a696b';
    ctx.fill();
  }

  function drawPanels(): void {
    for (const x of [LEFT, RIGHT])
      for (const y of [UPPER, LOWER]) {
        ctx.fillStyle = 'rgba(0,0,0,.5)';
        ctx.fillRect(x - 3, y - 3, PANEL + 8, PANEL + 8);
        ctx.fillStyle = '#566465';
        ctx.fillRect(x - 2, y - 2, PANEL + 4, PANEL + 4);
        ctx.fillStyle = '#070b0d';
        ctx.fillRect(x - 1, y - 1, PANEL + 2, PANEL + 2);
      }
    for (const [x, y, w, h, fill] of steps) {
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, w, h);
    }
    ctx.beginPath(); // checks at 14, 7, 4 and 2 px pitch, then opposed resolution wedges
    for (const [ox, oy, cell] of [
      [0, 0, 14],
      [28, 0, 7],
      [0, 28, 4],
      [28, 28, 2],
    ] as const)
      for (let j = 0; j < 28 / cell; j++)
        for (let i = j % 2; i < 28 / cell; i += 2)
          ctx.rect(LEFT + ox + i * cell, LOWER + oy + j * cell, cell, cell);
    for (const [x, top, foot] of [
      [RIGHT + 14, 24, 8],
      [RIGHT + 42, 8, 24],
    ] as const)
      for (let k = 0; k < 9; k += 2) {
        const a = k / 9 - 0.5,
          b = (k + 1) / 9 - 0.5;
        ctx.moveTo(x + a * top, UPPER + 2);
        ctx.lineTo(x + b * top, UPPER + 2);
        ctx.lineTo(x + b * foot, UPPER + PANEL - 2);
        ctx.lineTo(x + a * foot, UPPER + PANEL - 2);
        ctx.closePath();
      }
    ctx.fillStyle = '#8b9896';
    ctx.fill();
    for (const x of [24.5, W - 24.5])
      for (const y of [24.5, H - 24.5]) {
        // registration marks
        disc(x, y, 8, '#0a0f12');
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.arc(x, y, 5, 0, TAU / 4);
        ctx.closePath();
        ctx.moveTo(x, y);
        ctx.arc(x, y, 5, TAU / 2, TAU * 0.75);
        ctx.closePath();
        ctx.fillStyle = '#8b9896';
        ctx.fill();
        circle(x, y, 7.5, '#7b8987', 1);
        etch(
          [
            [
              [x - 11, y],
              [x + 11, y],
            ],
            [
              [x, y - 11],
              [x, y + 11],
            ],
          ],
          '#93a09d',
          1,
        );
      }
  }

  function drawInstrument(): void {
    disc(CX, CY, RING, bowl);
    etch(bowlLines, 'rgba(130,160,164,.4)', 0.75);
    disc(CX + 12, CY + 14, 88, shade);
    circle(CX, CY, RING, '#05080a', 4);
    circle(CX, CY, RING, rim, 2);
    etch(degrees, '#75847f', 0.8);
    disc(CX, CY, BALL, steel);
    disc(CX, CY, BALL, room);
    etch(ballLines, 'rgba(204,218,212,.2)', 0.6, 0.7); // lit groove lip under a dark cut
    etch(ballLines, 'rgba(5,9,11,.58)', 0.9);
    disc(CX, CY, BALL, bounce);
    disc(CX, CY, BALL, glint);
    circle(CX, CY, BALL - 0.5, rim, 0.8);
  }

  function drawSync(angle: number): void {
    const x = CX + RING * Math.cos(angle),
      y = CY + RING * Math.sin(angle);
    disc(x, y, 4.6, '#07090a');
    disc(x, y, 3.2, '#a87f45');
    disc(x - 0.9, y - 0.9, 1.1, '#d9bd8a');
    ctx.beginPath(); // ruler cursor: the bead's horizontal projection
    ctx.moveTo(x, 249);
    ctx.lineTo(x - 3.5, 243);
    ctx.lineTo(x + 3.5, 243);
    ctx.closePath();
    ctx.strokeStyle = '#07090a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#b98d4f';
    ctx.fill();
  }

  return {
    tick(tSeconds, still) {
      const t = still || !Number.isFinite(tSeconds) ? 0 : ((tSeconds % PERIOD) + PERIOD) % PERIOD;
      ctx.save();
      try {
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.shadowColor = 'transparent';
        ctx.setLineDash([]);
        ctx.lineCap = 'butt';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.rect(0, 0, W, H);
        ctx.clip();
        drawField();
        drawPanels();
        drawInstrument();
        drawSync(REST + (TAU * t) / PERIOD);
        ctx.fillStyle = '#4b5859';
        ctx.fillRect(0, BAND_TOP - 1, W, 1);
        ctx.fillRect(0, BAND_TOP + BAND_ROWS, W, 1);
        ctx.fillStyle = '#000';
        ctx.fillRect(0, BAND_TOP, W, BAND_ROWS);
      } finally {
        ctx.restore();
        ctx.beginPath(); // the current path is not covered by save/restore
      }
    },
  };
}
