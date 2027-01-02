/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
// stationID.ts
export interface StationIdent {
  tick(t: number, still: boolean): void;
}
type Stop = readonly [offset: number, color: string];
type Triple = readonly [number, number, number];

const W = 384,
  H = 256,
  RUNTIME = 1.95,
  STILL_AT = 1.7,
  TAU = Math.PI * 2,
  DEG = Math.PI / 180;
const CX = 192,
  CY = 104,
  R = 64,
  SIZE = R * 2,
  CAMERA = 3.4,
  ROLL = -0.4,
  NOD = 0.24;
const MAP_W = 384,
  MAP_H = 192,
  ORBIT_X = 122,
  ORBIT_Y = 27,
  ORBIT_TILT = -0.3;
const PLATE_X = 72,
  PLATE_Y = 166,
  PLATE_W = 240,
  PLATE_H = 60;
// Continent cores: longitude, latitude, radius (degrees). Longitude 0 faces the camera at rest.
const CONTINENTS: readonly Triple[] = [
  [-28, 30, 30],
  [-8, 48, 22],
  [-12, -18, 24],
  [-4, -38, 14],
  [32, 18, 20],
  [48, -26, 13],
  [95, 40, 34],
  [120, 10, 22],
  [140, -28, 17],
  [190, 35, 20],
  [215, -12, 24],
  [222, -38, 12],
  [-100, 45, 28],
  [-80, 8, 12],
  [0, -90, 16],
  [0, 88, 10],
];
// Chrome bands: y, height, side they arrive from.
const BANDS: readonly Triple[] = [
  [148, 2, -1],
  [154, 4, 1],
  [163, 6, -1],
  [174, 9, 1],
  [189, 14, -1],
  [208, 9, 1],
  [222, 5, -1],
  [232, 2, 1],
];
// Index 0 is open ocean / clear sky; land colours are lit/shaded pairs by elevation, then ice.
const LAND_COLORS: readonly string[] = [
  '#000',
  '#11525c',
  '#8f8a5a',
  '#77754c',
  '#5f7a4c',
  '#4a6440',
  '#a58a52',
  '#80683c',
  '#cdb98a',
  '#9c8557',
  '#dbe8e6',
  '#b4cac9',
];
const CLOUD_COLORS: readonly string[] = [
  '#000',
  'rgba(226,240,238,.16)',
  'rgba(230,242,240,.32)',
  'rgba(238,246,243,.5)',
];

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const ramp = (t: number, from: number, to: number): number =>
  1 - (1 - clamp((t - from) / (to - from), 0, 1)) ** 3;
const unit = (lat: number, lon: number): Triple => [
  Math.cos(lat) * Math.sin(lon),
  Math.sin(lat),
  Math.cos(lat) * Math.cos(lon),
];

function hash(i: number, j: number, k: number): number {
  let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1103515245);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function noise(x: number, y: number, z: number): number {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z);
  const fade = (f: number): number => f * f * (3 - 2 * f),
    mix = (a: number, b: number, f: number): number => a + (b - a) * f;
  const u = fade(x - i),
    v = fade(y - j),
    w = fade(z - k);
  const edge = (b: number, c: number): number => mix(hash(i, j + b, k + c), hash(i + 1, j + b, k + c), u);
  return mix(mix(edge(0, 0), edge(1, 0), v), mix(edge(0, 1), edge(1, 1), v), w);
}
function fbm(x: number, y: number, z: number): number {
  let sum = 0;
  for (let f = 1, amp = 0.5; f <= 8; f *= 2, amp /= 2) sum += amp * noise(x * f, y * f, z * f);
  return sum / 0.9375;
}
function buildMaps(): { land: Float32Array; cloud: Float32Array } {
  const land = new Float32Array(MAP_W * MAP_H),
    cloud = new Float32Array(MAP_W * MAP_H);
  const cores = CONTINENTS.map(([lon, lat, r]) => [...unit(lat * DEG, lon * DEG), r * DEG] as const);
  for (let i = 0; i < land.length; i++) {
    const row = Math.floor(i / MAP_W);
    const [x, y, z] = unit((0.5 - (row + 0.5) / MAP_H) * Math.PI, ((i % MAP_W) / MAP_W) * TAU);
    let core = -1;
    for (const [a, b, c, r] of cores)
      core = Math.max(core, 1 - Math.acos(clamp(x * a + y * b + z * c, -1, 1)) / r);
    land[i] = core * 0.55 + (fbm(x * 2.4 + 7, y * 2.4 + 7, z * 2.4 + 7) - 0.5) * 1.2 - 0.04;
    cloud[i] = fbm(x * 2 + 31, y * 5 + 31, z * 2 + 31);
  }
  return { land, cloud };
}
// Perspective ray/sphere hit for every globe pixel, stored as map longitude and row; spin is then just an offset.
function buildLens(): { lon: Float32Array; row: Uint16Array } {
  const lon = new Float32Array(SIZE * SIZE).fill(-1),
    row = new Uint16Array(SIZE * SIZE);
  const q = CAMERA * CAMERA - 1,
    limb = 1 / Math.sqrt(q);
  const cr = Math.cos(ROLL),
    sr = Math.sin(ROLL),
    cn = Math.cos(NOD),
    sn = Math.sin(NOD);
  for (let i = 0; i < lon.length; i++) {
    const px = ((i % SIZE) - R + 0.5) / R,
      py = (R - Math.floor(i / SIZE) - 0.5) / R;
    if (px * px + py * py >= 1) continue;
    const u = px * limb,
      v = py * limb,
      a = u * u + v * v + 1;
    const k = (CAMERA - Math.sqrt(Math.max(0, CAMERA * CAMERA - a * q))) / a;
    const x = k * u,
      y = k * v,
      z = CAMERA - k;
    const x1 = x * cr + y * sr,
      y1 = y * cr - x * sr,
      y2 = y1 * cn + z * sn,
      z2 = z * cn - y1 * sn;
    lon[i] = ((Math.atan2(x1, z2) / TAU + 1) % 1) * MAP_W;
    row[i] = Math.min(MAP_H - 1, Math.floor((0.5 - Math.asin(clamp(y2, -1, 1)) / Math.PI) * MAP_H));
  }
  return { lon, row };
}
function orbit(a: number): readonly [number, number] {
  const x = ORBIT_X * Math.cos(a),
    y = ORBIT_Y * Math.sin(a),
    c = Math.cos(ORBIT_TILT),
    s = Math.sin(ORBIT_TILT);
  return [CX + x * c - y * s, CY + x * s + y * c];
}

export function stationID(ctx: CanvasRenderingContext2D): StationIdent {
  const { land, cloud } = buildMaps(),
    lens = buildLens(),
    [sunX, sunY] = orbit(0);
  const paint = (g: CanvasGradient, stops: readonly Stop[]): CanvasGradient => {
    for (const [offset, color] of stops) g.addColorStop(offset, color);
    return g;
  };
  const linear = (x0: number, y0: number, x1: number, y1: number, ...stops: Stop[]): CanvasGradient =>
    paint(ctx.createLinearGradient(x0, y0, x1, y1), stops);
  const radial = (x: number, y: number, r: number, ...stops: Stop[]): CanvasGradient =>
    paint(ctx.createRadialGradient(x, y, 0, x, y, r), stops);
  const sky = linear(0, 0, 0, H, [0, '#01070c'], [0.5, '#063039'], [0.75, '#03161d'], [1, '#010508']);
  const halo = radial(
    CX,
    CY,
    150,
    [0, 'rgba(46,140,150,.5)'],
    [0.43, 'rgba(30,110,122,.34)'],
    [1, 'rgba(4,30,38,0)'],
  );
  const ocean = radial(-22, -24, 100, [0, '#1a6672'], [0.5, '#0a3a48'], [1, '#031620']);
  const shade = radial(
    -22,
    -24,
    100,
    [0, 'rgba(0,8,14,0)'],
    [0.4, 'rgba(0,8,14,.08)'],
    [0.7, 'rgba(0,8,14,.55)'],
    [1, 'rgba(0,6,10,.95)'],
  );
  const gleam = radial(
    -26,
    -30,
    26,
    [0, 'rgba(226,250,246,.5)'],
    [0.35, 'rgba(170,225,225,.14)'],
    [1, 'rgba(170,225,225,0)'],
  );
  const bounce = radial(14, R + 8, 54, [0, 'rgba(232,168,84,.5)'], [1, 'rgba(232,168,84,0)']);
  const rim = linear(
    -R,
    0,
    R,
    -R * 0.6,
    [0, 'rgba(120,214,214,.55)'],
    [0.55, 'rgba(80,170,176,.3)'],
    [1, 'rgba(255,186,96,.95)'],
  );
  const corona = radial(
    0,
    0,
    46,
    [0, 'rgba(255,190,92,.95)'],
    [0.3, 'rgba(255,158,52,.6)'],
    [0.55, 'rgba(214,104,24,.18)'],
    [1, 'rgba(214,104,24,0)'],
  );
  const sun = radial(0, 0, 15, [0, '#fff0c4'], [0.7, '#ffc45e'], [1, '#f08a24']);
  const moon = radial(-3, -4, 20, [0, '#0a2a33'], [1, '#01070b']);
  const chrome = BANDS.map(([y, h]) =>
    linear(
      0,
      y,
      0,
      y + h,
      [0, '#d9ecea'],
      [0.3, '#5f8288'],
      [0.48, '#0f2a32'],
      [0.52, '#3a2a14'],
      [0.72, '#b98d46'],
      [0.9, '#f2d9a0'],
      [1, '#4a3313'],
    ),
  );
  const shadow = radial(CX + 10, CY + 14, 88, [0.7, 'rgba(0,5,9,.7)'], [1, 'rgba(0,5,9,0)']);
  const edges = linear(
    0,
    0,
    W,
    0,
    [0, 'rgba(0,6,10,.85)'],
    [0.22, 'rgba(0,6,10,0)'],
    [0.78, 'rgba(0,6,10,0)'],
    [1, 'rgba(0,6,10,.85)'],
  );
  const glint = linear(
    -70,
    0,
    70,
    0,
    [0, 'rgba(255,238,200,0)'],
    [0.5, 'rgba(255,240,206,.7)'],
    [1, 'rgba(255,238,200,0)'],
  );
  const plate = linear(
    0,
    PLATE_Y,
    0,
    PLATE_Y + PLATE_H,
    [0, '#f4fbf8'],
    [0.06, '#9fb8b8'],
    [0.42, '#dde8e4'],
    [0.5, '#93a09a'],
    [0.56, '#b08d52'],
    [0.8, '#e6cb8d'],
    [0.95, '#c09a56'],
    [1, '#5c4118'],
  );
  const recess = linear(0, -40, 0, 0, [0, '#00060a'], [0.7, '#06252e'], [1, '#14505a']);
  const engraving = [
    [1, 1.5, '#fff3cf'],
    [-0.6, -1, '#2a1f0c'],
    [0, 0, recess],
  ] as const;

  const sample = (field: Float32Array, cell: number, spin: number): number => {
    const l = (lens.lon[cell] ?? 0) - spin,
      whole = Math.floor(l),
      base = (lens.row[cell] ?? 0) * MAP_W;
    const col = ((whole % MAP_W) + MAP_W) % MAP_W,
      a = field[base + col] ?? 0;
    return a + ((field[base + ((col + 1) % MAP_W)] ?? 0) - a) * (l - whole);
  };
  const surface = (cell: number, spin: number): number => {
    const h = sample(land, cell, spin);
    if (h < 0) return h < -0.07 ? 0 : 1;
    const shaded = sample(land, cell, spin - 1) > h ? 0 : 1; // rising eastward = facing the key light
    const polar = Math.abs((lens.row[cell] ?? 0) / MAP_H - 0.5) * 2;
    return (polar + h * 0.2 > 0.84 ? 10 : h < 0.07 ? 2 : h < 0.24 ? 4 : h < 0.45 ? 6 : 8) + shaded;
  };
  const weather = (cell: number, spin: number): number => {
    const d = sample(cloud, cell, spin);
    return d < 0.58 ? 0 : d < 0.64 ? 1 : d < 0.7 ? 2 : 3;
  };
  const spans = (
    classify: (cell: number, spin: number) => number,
    colors: readonly string[],
    spin: number,
  ): void => {
    for (let j = 0; j < SIZE; j++)
      for (let i = 0, run = 0, start = 0; i <= SIZE; i++) {
        const cell = j * SIZE + i,
          next = i < SIZE && (lens.lon[cell] ?? -1) >= 0 ? classify(cell, spin) : 0;
        if (next === run) continue;
        if (run > 0) {
          ctx.fillStyle = colors[run] ?? '#000';
          ctx.fillRect(start - R, j - R, i - start, 1);
        }
        run = next;
        start = i;
      }
  };
  const disc = (x: number, y: number, r: number, fill: CanvasGradient): void => {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.restore();
  };
  const sweep = (x: number, y: number, h: number, alpha: number): void => {
    ctx.save();
    ctx.translate(x, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    ctx.fillStyle = glint;
    ctx.fillRect(-70, y, 140, h);
    ctx.restore();
  };
  const orbitArc = (from: number, to: number, style: string): void => {
    ctx.strokeStyle = style;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(CX, CY, ORBIT_X, ORBIT_Y, ORBIT_TILT, from, to);
    ctx.stroke();
  };
  const globe = (s: number): void => {
    const spin = MAP_W * (0.04 * (s - RUNTIME) - 0.62 * (1 - ramp(s, 0, 2.3)));
    ctx.save();
    ctx.translate(CX, CY);
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, TAU);
    ctx.clip();
    ctx.fillStyle = ocean;
    ctx.fillRect(-R, -R, SIZE, SIZE);
    spans(surface, LAND_COLORS, spin);
    spans(weather, CLOUD_COLORS, spin * 1.06);
    for (const layer of [shade, gleam, bounce]) {
      ctx.fillStyle = layer;
      ctx.fillRect(-R, -R, SIZE, SIZE);
    }
    ctx.restore();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, R - 0.4, 0, TAU);
    ctx.stroke();
    ctx.restore();
  };
  const title = (s: number): void => {
    const p = ramp(s, 0.4, 0.8);
    ctx.save();
    ctx.globalAlpha = p;
    ctx.translate(0, (1 - p) * 18);
    ctx.fillStyle = 'rgba(0,5,8,.6)';
    ctx.fillRect(PLATE_X - 3, PLATE_Y - 3, PLATE_W + 6, PLATE_H + 8);
    ctx.fillStyle = plate;
    ctx.fillRect(PLATE_X, PLATE_Y, PLATE_W, PLATE_H);
    ctx.strokeStyle = 'rgba(40,30,12,.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(PLATE_X + 4.5, PLATE_Y + 4.5, PLATE_W - 9, PLATE_H - 9);
    sweep(142 + 100 * ramp(s, 0.7, 1.8), PLATE_Y, PLATE_H, 0.6 * p);
    ctx.globalAlpha = ramp(s, 0.5, 0.9);
    ctx.translate(CX, 215);
    ctx.scale(1.5, 1);
    ctx.font = '900 54px "Arial Black", "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    for (const [dx, dy, style] of engraving) {
      ctx.fillStyle = style;
      ctx.fillText('RLY', dx, dy);
    }
    ctx.restore();
  };

  return {
    tick(t: number, still: boolean): void {
      const s = still ? STILL_AT : t > 0 ? Math.min(t, RUNTIME) : 0; // NaN and negatives land on 0
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.clip();
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.shadowColor = 'transparent';
      for (const layer of [sky, halo]) {
        ctx.fillStyle = layer;
        ctx.fillRect(0, 0, W, H);
      }
      orbitArc(Math.PI, TAU + 0.6, 'rgba(176,134,70,.45)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.6 + 0.4 * ramp(s, 0.8, 1.6);
      disc(sunX, sunY, 46, corona);
      ctx.restore();
      disc(sunX, sunY, 15, sun);
      const [moonX, moonY] = orbit(-0.06 - 0.95 * (1 - ramp(s, 0.2, 1.75)));
      disc(moonX, moonY, 14, moon);
      for (const [i, [y, h, side]] of BANDS.entries()) {
        const x = side * W * (1 - ramp(s, 0.08 + i * 0.04, 0.6 + i * 0.04)),
          travel = 244 * ramp(s, 0.3, 2.1 + i * 0.08);
        for (const layer of [chrome[i] ?? sky, shadow, edges]) {
          ctx.fillStyle = layer;
          ctx.fillRect(x, y, W, h);
        }
        sweep(x + (side < 0 ? 70 + travel : 314 - travel), y, h, 0.75);
      }
      globe(s);
      orbitArc(0.6, Math.PI, 'rgba(232,190,112,.7)');
      title(s);
      const shut = (1 - ramp(s, 0, 0.5)) * (H / 2);
      ctx.fillStyle = '#000304';
      ctx.fillRect(0, 0, W, shut);
      ctx.fillRect(0, H - shut, W, shut);
      ctx.globalAlpha = 1 - ramp(s, 0, 0.45);
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    },
  };
}
