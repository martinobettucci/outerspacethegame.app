#!/usr/bin/env node
/** @spec docs/ASSET_PIPELINE.md §3 | docs/ASSET_PIPELINE.md §10.3 | docs/ASSET_PIPELINE.md §10.15 | docs/BACKLOG.md#O1-76 */
/**
 * Makes a painted texture tile without a visible seam, then derives its normal
 * map (OpenGL, +Y up) and its height map from its colour. Node and ffmpeg only.
 *
 *   node tileMaps.mjs IN OUT_DIR NAME [--band 0.08] [--flatten 0.8]
 *        [--relief 1.2] [--detail 0.02] [--no-tile] [--preview]
 *
 * Writes OUT_DIR/NAME.webp, NAME-normal.webp, NAME-height.webp and prints the
 * seam ratio before and after (1 = the wrap edge is no rougher than the inside).
 * --band     width of the strip in which a seam is searched, share of the side
 * --flatten  0..1, how much uneven lighting is removed
 * --relief   strength of the normal map
 * --detail   largest relief feature kept, share of the side (broad stains and
 *            colour patches beyond it stay flat)
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const argv = process.argv.slice(2);
const [input, outDir, name] = argv;
if (!input || !outDir || !name || name.startsWith('--')) {
  console.error('usage: tileMaps.mjs IN OUT_DIR NAME [--band n] [--flatten n] [--relief n] [--detail n] [--no-tile] [--preview]');
  process.exit(2);
}
const num = (flag, fallback) => {
  const i = argv.indexOf(flag);
  if (i < 0) return fallback;
  const v = Number(argv[i + 1]);
  if (!Number.isFinite(v)) throw new Error(`${flag} needs a number`);
  return v;
};
const BAND = num('--band', 0.08), FLATTEN = num('--flatten', 0.8), RELIEF = num('--relief', 1.2), DETAIL = num('--detail', 0.02);

const [W, H] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', input])
  .toString().trim().split(',').map(Number);
const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', input, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 29 });
let rgb = Float32Array.from(raw);

const luma = (px) => {
  const l = new Float32Array(W * H);
  for (let i = 0; i < l.length; i++) l[i] = 0.2126 * px[3 * i] + 0.7152 * px[3 * i + 1] + 0.0722 * px[3 * i + 2];
  return l;
};

/** Mean step across the wrap edges over the mean step inside. */
function seam(px) {
  const l = luma(px);
  let edge = 0, inside = 0;
  for (let y = 0; y < H; y++) {
    edge += Math.abs(l[y * W] - l[y * W + W - 1]) / H;
    for (let x = 1; x < W; x++) inside += Math.abs(l[y * W + x] - l[y * W + x - 1]) / (H * (W - 1));
  }
  let edgeY = 0, insideY = 0;
  for (let x = 0; x < W; x++) {
    edgeY += Math.abs(l[x] - l[(H - 1) * W + x]) / W;
    for (let y = 1; y < H; y++) insideY += Math.abs(l[y * W + x] - l[(y - 1) * W + x]) / (W * (H - 1));
  }
  return [edge / (inside || 1), edgeY / (insideY || 1)];
}

/** Box blur that wraps around, three times: close to a Gaussian, stays periodic. */
function blur(src, w, h, r) {
  if (r < 1) return src.slice();
  let a = src.slice(), b = new Float32Array(src.length);
  const pass = (from, to, len, lines, step, stride) => {
    for (let j = 0; j < lines; j++) {
      const at = (i) => from[j * stride + (((i % len) + len) % len) * step];
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < len; i++) {
        to[j * stride + i * step] = sum / (2 * r + 1);
        sum += at(i + r + 1) - at(i - r);
      }
    }
  };
  for (let n = 0; n < 3; n++) {
    pass(a, b, w, h, 1, w);
    pass(b, a, h, w, w, 1);
  }
  return a;
}

if (FLATTEN > 0) {
  const low = blur(luma(rgb), W, H, Math.round(Math.min(W, H) / 8));
  let mean = 0;
  for (const v of low) mean += v / low.length;
  for (let i = 0; i < low.length; i++) {
    const gain = 1 + FLATTEN * (mean / Math.max(low[i], 1) - 1);
    for (let c = 0; c < 3; c++) rgb[3 * i + c] = Math.min(255, rgb[3 * i + c] * gain);
  }
}

/** Cheapest closed path (the last row touches the first) through cost[row][col]. */
function closedPath(cost, rows, cols) {
  const run = (start) => {
    let prev = new Float64Array(cols).fill(Infinity);
    prev[start] = cost(0, start);
    const back = new Int16Array(rows * cols);
    for (let y = 1; y < rows; y++) {
      const next = new Float64Array(cols).fill(Infinity);
      for (let x = 0; x < cols; x++) {
        let best = x;
        if (x > 0 && prev[x - 1] < prev[best]) best = x - 1;
        if (x < cols - 1 && prev[x + 1] < prev[best]) best = x + 1;
        next[x] = prev[best] + cost(y, x);
        back[y * cols + x] = best;
      }
      prev = next;
    }
    let end = start;
    for (const e of [start - 1, start + 1]) if (e >= 0 && e < cols && prev[e] < prev[end]) end = e;
    return { total: prev[end], end, back };
  };
  let best = null;
  for (let s = 0; s < cols; s += 3) {
    const r = run(s);
    if (!best || r.total < best.total) best = r;
  }
  const path = new Int16Array(rows);
  for (let y = rows - 1, x = best.end; y >= 0; y--) {
    path[y] = x;
    x = y ? best.back[y * cols + x] : x;
  }
  return path;
}

/** One axis: near both edges, take the half-shifted copy (continuous across the
 * edge) up to the cheapest cut, the original beyond it. No ghosting. */
function wrapAxis(px, horizontal) {
  const along = horizontal ? H : W, across = horizontal ? W : H;
  const index = (a, d) => (horizontal ? a * W + d : d * W + a) * 3;
  const out = px.slice();
  const band = Math.max(8, Math.round(across * BAND)), feather = Math.max(3, Math.round(band / 5));
  const half = across >> 1;
  for (const far of [false, true]) {
    const pos = (d) => (far ? across - 1 - d : d);
    const diff = (a, col) => {
      let s = 0;
      for (let k = -2; k <= 2; k++) {
        const d = Math.min(across - 1, Math.max(0, col + feather + k));
        const o = index(a, pos(d)), r = index(a, (pos(d) + half) % across);
        for (let c = 0; c < 3; c++) s += (px[o + c] - px[r + c]) ** 2;
      }
      return s;
    };
    const table = [];
    for (let a = 0; a < along; a++) table.push(Float64Array.from({ length: band - feather }, (_, col) => diff(a, col)));
    const path = closedPath((a, col) => table[a][col], along, band - feather);
    for (let a = 0; a < along; a++) {
      const cut = path[a] + feather;
      for (let d = 0; d < cut + feather; d++) {
        const t = Math.min(1, Math.max(0, (cut + feather - d) / (2 * feather)));
        const o = index(a, pos(d)), r = index(a, (pos(d) + half) % across);
        for (let c = 0; c < 3; c++) out[o + c] = px[o + c] * (1 - t) + px[r + c] * t;
      }
    }
  }
  return out;
}

const before = seam(rgb);
if (!argv.includes('--no-tile')) rgb = wrapAxis(wrapAxis(rgb, true), false);
const after = seam(rgb);

// Height: a band of the colour, so that broad patches of paint or stain stay flat.
const l = luma(rgb);
const fine = blur(l, W, H, 1), broad = blur(l, W, H, Math.max(2, Math.round(Math.min(W, H) * DETAIL)));
const band = new Float32Array(W * H);
for (let i = 0; i < band.length; i++) band[i] = fine[i] - broad[i];
const sorted = Float32Array.from(band).sort();
const reach = Math.max(Math.abs(sorted[Math.floor(sorted.length * 0.01)]), Math.abs(sorted[Math.floor(sorted.length * 0.99)]), 6);
const height = new Float32Array(W * H);
for (let i = 0; i < height.length; i++) height[i] = Math.min(1, Math.max(0, 0.5 + 0.5 * (band[i] / reach)));

const normal = Buffer.alloc(W * H * 3), grey = Buffer.alloc(W * H * 3);
const at = (x, y) => height[((y + H) % H) * W + ((x + W) % W)];
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1)) / 8;
    const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1)) / 8;
    // Image rows run downwards; +Y of an OpenGL map runs upwards.
    const n = [-dx * RELIEF * 4, dy * RELIEF * 4, 1], len = Math.hypot(...n), i = (y * W + x) * 3;
    for (let c = 0; c < 3; c++) normal[i + c] = Math.round((n[c] / len) * 127.5 + 127.5);
    grey.fill(Math.round(at(x, y) * 255), i, i + 3);
  }
}

mkdirSync(outDir, { recursive: true });
const write = (data, file, options) =>
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-i', '-', ...options, join(outDir, file)], { input: data });
const colour = Buffer.from(Uint8Array.from(rgb, (v) => Math.round(v)));
write(colour, `${name}.webp`, ['-c:v', 'libwebp', '-quality', '91']);
write(normal, `${name}-normal.webp`, ['-c:v', 'libwebp', '-lossless', '1']);
write(grey, `${name}-height.webp`, ['-c:v', 'libwebp', '-lossless', '1']);
if (argv.includes('--preview')) write(colour, `${name}-2x2.jpg`, ['-vf', 'split=4[a][b][c][d];[a][b]hstack[t];[c][d]hstack[u];[t][u]vstack,scale=1024:-1', '-q:v', '3']);
const show = (s) => s.map((v) => v.toFixed(2)).join(' / ');
console.log(`${name} ${W}x${H} seam x/y before ${show(before)} after ${show(after)}`);
