/** @spec docs/BACKLOG.md#O1-72 | docs/DESIGN_SYSTEM_APP.md §14.99 | docs/DAT.md §14.82 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import type { PlanetDetail } from '../../api';

export type Climate = PlanetDetail['climate'];
export const geology = {
  temperate: {
    height: [0, 1],
    normal: [-1, 3],
    rg: [133, 136],
    sign: 1,
    ambient: 0x7dabb8,
    sea: 0x163446,
    sun: 0xffe7c1,
    haze: 0x506771,
  },
  cold: {
    height: [0, 0],
    normal: [0, 3],
    rg: [125, 138],
    sign: 1,
    ambient: 0x95affe,
    sea: 0x174569,
    sun: 0xffeed9,
    haze: 0x7b9cc0,
  },
  hot: {
    height: [0, 1],
    normal: [0, -1],
    rg: [131, 125],
    sign: -1,
    ambient: 0xcb969d,
    sea: 0x68270e,
    sun: 0xffd49d,
    haze: 0x815952,
  },
  poison: {
    height: [-1, 1],
    normal: [0, 3],
    rg: [131, 136],
    sign: 1,
    ambient: 0x9ca8d9,
    sea: 0x214233,
    sun: 0xffebb2,
    haze: 0x697260,
  },
} as const;
const N = 1024;
type GroundPattern = Climate | 'basalt';
type Pixels = Uint8ClampedArray;
const mod = (n: number, s: number) => ((n % s) + s) % s;

/** Registration is measured on the decoded scans, in source pixels.
 * Each texel contributes to the tangent field and the lower-frequency
 * height data used to displace the triangulated terrain. */
export function groundScans(
  climate: GroundPattern,
  albedo: Pixels,
  bump?: Pixels,
  tangent?: Pixels,
  n = N,
) {
  const size = n * n;
  const r =
    climate === 'basalt'
      ? ({ height: [0, 1], normal: [1, 0], rg: [138, 129], sign: 1 } as const)
      : geology[climate];
  const normal = new Uint8Array(size * 4),
    heights = new Float32Array(size);
  const iround = (value: number) => Math.round((value * n) / N);
  const dx = iround(r.height[0]),
    dy = iround(r.height[1]);
  const nx = iround(r.normal[0]),
    ny = iround(r.normal[1]);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x,
        k = i * 4;
      const luminance = (albedo[k]! + albedo[k + 1]! * 2 + albedo[k + 2]!) / 1020;
      const h = bump ? bump[4 * (mod(y + dy, n) * n + mod(x + dx, n)) + 1]! / 255 : luminance;
      heights[i] = 0.74 * h + 0.26 * luminance;
    }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x,
        k = i * 4;
      const u = heights[y * n + mod(x - 1, n)]! - heights[y * n + mod(x + 1, n)]!;
      const v = heights[mod(y + 1, n) * n + x]! - heights[mod(y - 1, n) * n + x]!;
      let sx = u * 2.15,
        sy = v * 2.15;
      if (tangent) {
        const t = 4 * (mod(y + ny, n) * n + mod(x + nx, n));
        const d = Math.max(50, tangent[t + 2]! - 127);
        const tx = ((tangent[t]! - r.rg[0]) * r.sign) / d;
        const ty = ((tangent[t + 1]! - r.rg[1]) * (climate === 'basalt' ? -1 : r.sign)) / d;
        const agreement = tx * sx + ty * sy;
        const weight =
          (climate === 'hot' ? 0.27 : 0.72) * (agreement < -0.02 ? 0.06 : agreement > 0.012 ? 1 : 0.4);
        sx += tx * weight;
        sy += ty * weight;
      }
      const length = 127 / Math.hypot(sx, sy, 1);
      normal[k] = Math.round(128 + sx * length);
      normal[k + 1] = Math.round(128 + sy * length);
      normal[k + 2] = Math.round(128 + length);
      normal[k + 3] = 255;
    }
  return { normal, heights };
}

export const repeatWidth = 3.92;
export type Bedrock = {
  color: T.Texture;
  normal: T.DataTexture;
  sample: (x: number, z: number) => number;
};
async function materialPlate(climate: GroundPattern): Promise<Bedrock> {
  const loader = new T.TextureLoader();
  const path = climate === 'basalt' ? 'cliff-basalt' : 'ground-' + climate;
  const read = (suffix: string) => loader.loadAsync('/generated/' + path + suffix + '.webp');
  const [base, height, bump] = await Promise.all([
    read(''),
    read('-height').catch(() => undefined),
    read('-normal').catch(() => undefined),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = N;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const pixels = (tex: T.Texture) => {
    ctx.drawImage(tex.image, 0, 0, N, N);
    return ctx.getImageData(0, 0, N, N).data;
  };
  const relief = groundScans(climate, pixels(base), height && pixels(height), bump && pixels(bump));
  height?.dispose();
  bump?.dispose();
  canvas.width = canvas.height = 1;
  base.colorSpace = T.SRGBColorSpace;
  const normal = new T.DataTexture(relief.normal, N, N);
  normal.flipY = true;
  for (const tex of [base, normal]) {
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = 4;
    tex.magFilter = T.LinearFilter;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
  }
  // Weighted nine samples through the full-height scan. Rigid sites
  // are excluded later. Image row numbers increase toward world +Z.
  function sample(x: number, z: number) {
    const ix = Math.floor((x / repeatWidth) * N),
      iz = Math.floor((z / repeatWidth) * N);
    const at = (u: number, v: number) => relief.heights[mod(iz + v, N) * N + mod(ix + u, N)]!;
    return (
      (at(0, 0) * 4 +
        at(0, 6) +
        at(-6, 0) +
        at(0, -6) +
        at(6, 0) +
        at(5, 5) +
        at(-5, 5) +
        at(5, -5) +
        at(-5, -5)) /
      12
    );
  }
  return { color: base, normal, sample };
}

export type Topography = { ground: Bedrock; rock?: Bedrock; foliage?: T.Texture };
export async function scanClimate(climate: Climate): Promise<Topography> {
  const [ground, rock, foliage] = await Promise.all([
    materialPlate(climate).catch(() => undefined),
    materialPlate('basalt').catch(() => undefined),
    climate === 'cold' || climate === 'temperate'
      ? new T.TextureLoader().loadAsync('/generated/cedar-bough.webp').catch(() => undefined)
      : undefined,
  ]);
  if (!ground) {
    rock?.color.dispose();
    rock?.normal.dispose();
    foliage?.dispose();
    throw new Error('Missing local terrain albedo');
  }
  if (foliage) {
    foliage.colorSpace = T.SRGBColorSpace;
    foliage.anisotropy = 4;
    foliage.needsUpdate = true;
  }
  return { ground, rock, foliage };
}
export function disposeClimate(scans?: Topography) {
  for (const s of [scans?.ground, scans?.rock]) {
    s?.color.dispose();
    s?.normal.dispose();
  }
  scans?.foliage?.dispose();
}

export function colonyGrid(count: number) {
  const cols = Math.ceil(Math.sqrt(count)),
    rows = Math.ceil(count / Math.max(1, cols));
  const sites = Array.from({ length: count }, (_, index) => ({
    x: (index % cols) - (cols - 1) / 2,
    z: Math.floor(index / cols) - (rows - 1) / 2,
  }));
  function site(x: number, z: number) {
    const col = Math.floor(x + cols / 2),
      row = Math.floor(z + rows / 2),
      i = row * cols + col;
    return col < 0 || row < 0 || col >= cols || i >= count ? -1 : i;
  }
  return { cols, rows, sites, site };
}
export type Field = ReturnType<typeof colonyGrid>;

/** Place each off-grid station on a drydock outside the cadastral lots.
 * Fill the near ends first, then extend the causeways into the bay. */
export function servicePier({ cols, rows }: Field, ordinal: number) {
  const turn = ordinal % 4;
  const depth = Math.floor(ordinal / 4);
  const a = turn < 2 ? cols : rows;
  const b = turn < 2 ? rows : cols;
  const inset = Math.min(a - 1, Math.max(0, Math.ceil((a + b - 8) / 2)));
  const near = (a - 1) * 0.5 - ((depth + inset) % a);
  const span = b * 0.5 + 0.83 + Math.floor(depth / a);
  const far = turn % 2 ? span : -span;
  return turn < 2 ? { x: near, z: far } : { x: far, z: near };
}

const smooth = T.MathUtils.smoothstep;
function grit(x: number, z: number) {
  const f = Math.sin(x * 271.38 + 377.43 * z) * 38791.775;
  return f - Math.floor(f);
}
export function ridge(x: number, z: number) {
  const a = Math.floor(x),
    b = Math.floor(z),
    s = smooth(x - a, 0, 1),
    t = smooth(z - b, 0, 1);
  return (
    ((1 - s) * grit(a, b) + s * grit(a + 1, b)) * (1 - t) +
    ((1 - s) * grit(a, b + 1) + s * grit(a + 1, b + 1)) * t
  );
}
/** `settlement` raises a headland under the dome: the same level ground as the
 * parcels, with its own shore. */
export function reliefField(
  grid: Field,
  seed: number,
  sample?: (x: number, z: number) => number,
  settlement?: { x: number; z: number; reach: number },
) {
  const w = grid.cols / 2,
    d = grid.rows / 2;
  const bias = seed % 8192;
  // A buildable plateau, an eroded rim and broken ridges across the water.
  // Lower edges never intersect a tile, even with partial last rows.
  function margin(x: number, z: number) {
    const a = Math.abs(x) - w + 0.37,
      b = Math.abs(z) - d + 0.37;
    const bank = Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - 0.37;
    if (!settlement) return bank;
    return Math.min(bank, Math.hypot(x - settlement.x, z - settlement.z) - settlement.reach + 0.12);
  }
  function height(x: number, z: number) {
    const m = margin(x, z),
      fine = (sample?.(x, z) ?? 0.42) - 0.42;
    if (m < 0.13) return -0.011 + fine * 0.017;
    const r = ridge(x * 1.6 + bias, z * 1.6),
      f = ridge(x * 4.2, z * 4.2 + bias);
    const p = ridge(x * 0.75, z * 0.75 + bias);
    const o = smooth(m, 0.13, 0.68);
    const shore = m - 0.44 - 0.7 * p - 0.21 * r - 0.087 * f;
    const hills = smooth(m, 1.3, 4) * (0.95 * ridge(x * 0.46 + bias, z * 0.46) + 0.41 * r + 0.17 * f) ** 2;
    const rim = (0.08 + 0.22 * r + 0.15 * f) * Math.max(0, 1 - 2.7 * Math.abs(shore));
    const drop = smooth(shore, -0.04, 0.49);
    return (
      -0.013 +
      o * (rim * 0.84 + 0.149 * (r - 0.5) + 0.081 * (f - 0.5) + 0.27 * fine - 1.09 * drop + hills * 0.94)
    );
  }
  return { height, margin };
}
