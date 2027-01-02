/** @spec docs/BACKLOG.md#O1-129 | docs/design/INTRO_STORYBOARD.md §3.2 */
// Measures the MOVEMENT of a film made of animated stills, and cuts out the pictures a critic must look at.
//   node film-review.mjs <film> <folder>
// Writes measures.json, measures.txt, and pictures: changes/, shots/, runs/, moments/.
// Measures point to moments, eyes decide: an alert is a place to look at, never a verdict.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

/** Every limit in one place. Lengths are in small pixels (the picture is measured 160 wide) unless said. */
export const LIMITS = {
  width: 160, cell: 10,
  textured: 2.5,            // spread of grey inside a cell below which nothing could be seen moving
  steppedShare: 0.75,       // part of the movement that falls on one picture in p: the region is redrawn every p pictures
  fluid: 20,                // drawings per second from which a region is called fluid
  stillSeconds: 2,          // a textured area motionless this long is reported
  stillCells: 0.03,         // ... when it covers this part of the picture
  frozenBehind: 0.5,        // part of the detailed picture that is motionless while something fluid passes over it
  jumpRatio: 2.6, jumpLevel: 1.1,
  shake: 0.12,
  cellJumpRatio: 4, cellJumpLevel: 5,
  swapCells: 0.03,
  ownLife: 0.1,             // part of the detail that must move otherwise than the camera
  idle: 0.2,                // part of the pictures of a steady movement that may stand still
  darkP95: 45,              // brightest twentieth of the picture under this grey (of 255): cannot be read
  peak: -1, loud: [-24, -14], silence: 2,
};
const PAR = Math.max(2, Math.min(8, os.availableParallelism() >> 1));

function run(cmd, args, { onData } = {}) {
  return new Promise((ok, ko) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    const out = []; let err = '';
    p.stdout.on('data', onData ?? (d => out.push(d)));
    p.stderr.on('data', d => { err += d; });
    p.on('error', ko);
    p.on('close', c => c ? ko(new Error(`${cmd} failed (${c}): ${err.slice(-800)}`)) : ok({ out: Buffer.concat(out), err }));
  });
}
async function pool(jobs, n = PAR) {
  const res = new Array(jobs.length); let k = 0;
  await Promise.all(Array.from({ length: Math.min(n, jobs.length) }, async () => { while (k < jobs.length) { const i = k++; res[i] = await jobs[i](); } }));
  return res;
}
const quant = (a, q) => { if (!a.length) return 0; const s = Float64Array.from(a).sort(); return s[Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1))))]; };
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const r2 = (x, d = 2) => Number.isFinite(x) ? Number(x.toFixed(d)) : null;

// ───────────────────────── reading
export async function probe(film) {
  const { out } = await run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', film]);
  const j = JSON.parse(out), v = j.streams.find(s => s.codec_type === 'video');
  if (!v) throw new Error('no picture stream in ' + film);
  const [a, b] = v.r_frame_rate.split('/').map(Number);
  return { w: v.width, h: v.height, fps: a / b, seconds: Number(v.duration ?? j.format.duration), sound: j.streams.some(s => s.codec_type === 'audio') };
}
async function readGrey(film, info) {
  const W = LIMITS.width, C = LIMITS.cell, H = Math.max(C * 3, Math.round(W * info.h / info.w / C) * C), N = W * H;
  const total = Math.round(info.seconds * info.fps), part = Math.max(Math.ceil(total / PAR), 24);
  const jobs = [];
  for (let f = 0; f < total; f += part) jobs.push(async () => {
    const n = Math.min(part, total - f), buf = Buffer.alloc(n * N); let at = 0;
    await run('ffmpeg', ['-v', 'error', '-nostdin', '-threads', '2', ...(f ? ['-ss', ((f - 0.25) / info.fps).toFixed(5)] : []), '-i', film, '-an',
      '-vf', `scale=${W}:${H}:flags=area,format=gray`, '-fps_mode', 'cfr', '-r', String(info.fps), '-frames:v', String(n), '-f', 'rawvideo', '-'],
      { onData: d => { d.copy(buf, at); at += d.length; } });
    return buf.subarray(0, Math.min(at, n * N));
  });
  const parts = await pool(jobs), size = parts.reduce((q, p) => q + p.length, 0), g = new Uint8Array(new SharedArrayBuffer(size)); // shared with the threads that judge the shots
  let put = 0; for (const p of parts) { g.set(p, put); put += p.length; }
  return { g, W, H, N, n: Math.floor(g.length / N) };
}

// ───────────────────────── change between two pictures
/** Movement inside one cell between pictures a and b.
 *  Grain is white once the picture is reduced: neighbouring differences do not resemble each other.
 *  A displaced drawing leaves differences that DO resemble each other, along both axes. Tube lines and
 *  scratches resemble each other along one axis only. So: covariance of the difference with its right
 *  neighbour and its lower neighbour, geometric mean. Level and contrast of the cell are matched first,
 *  so that the flicker of the tube is not taken for movement. Returns [signed movement energy, grain energy]. */
function cellChange(P, a, b, cx, cy, tmp) {
  const { g, W, N } = P, C = LIMITS.cell, A = a * N + cy * C * W + cx * C, B = b * N + cy * C * W + cx * C;
  let ma = 0, mb = 0;
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { ma += g[A + y * W + x]; mb += g[B + y * W + x]; }
  ma /= C * C; mb /= C * C;
  let aa = 0, ab = 0;
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const p = g[A + y * W + x] - ma; aa += p * p; ab += p * (g[B + y * W + x] - mb); }
  const k = aa > 1 ? Math.min(1.5, Math.max(0.67, ab / aa)) : 1;
  let e2 = 0, ch = 0, cv = 0;
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
    const e = (g[B + y * W + x] - mb) - k * (g[A + y * W + x] - ma); tmp[y * C + x] = e; e2 += e * e;
    if (x) ch += e * tmp[y * C + x - 1];
    if (y) cv += e * tmp[y * C + x - C];
  }
  const n = C * (C - 1); ch /= n; cv /= n; e2 /= C * C;
  const m = ch > 0 && cv > 0 ? Math.sqrt(ch * cv) : Math.min(ch, cv);
  return [m, Math.max(0, e2 - Math.max(0, m))];
}
const moved = (m, grain) => m > 0.12 + 0.30 * grain; // three spreads above what pure grain gives by chance

function series(P) {
  const { g, W, H, N, n } = P, C = LIMITS.cell, gw = W / C, gh = H / C, K = gw * gh, tmp = new Float32Array(C * C), shared = q => new Float32Array(new SharedArrayBuffer(q * 4));
  const d = shared(n), cd = shared(n * K), m1 = shared(n * K), gr = shared(n * K);
  const tex = shared(n * K), lum = shared(n), p95 = shared(n), vx = shared(n), vy = shared(n);
  const small = shared(n * (W / 4) * (H / 4));
  const sw = W / 4, sh = H / 4, hist = new Uint32Array(256);
  for (let t = 0; t < n; t++) {
    const o = t * N; let s = 0; hist.fill(0);
    for (let i = 0; i < N; i++) { const v = g[o + i]; s += v; hist[v]++; }
    lum[t] = s / N; let c = 0, q = 255; while (q > 0 && (c += hist[q]) < N * 0.05) q--; p95[t] = q;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) small[t * sw * sh + (y >> 2) * sw + (x >> 2)] += g[o + y * W + x] / 16;
    for (let cy = 0; cy < gh; cy++) for (let cx = 0; cx < gw; cx++) {
      let a = 0, b = 0, e = 0;
      for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const i = o + (cy * C + y) * W + cx * C + x, v = g[i]; a += v; b += v * v; if (t) e += Math.abs(v - g[i - N]); }
      a /= C * C; const k = t * K + cy * gw + cx;
      tex[k] = Math.sqrt(Math.max(0, b / (C * C) - a * a)); cd[k] = e / (C * C); d[t] += cd[k] / K;
      if (t) { const [m, r] = cellChange(P, t - 1, t, cx, cy, tmp); m1[k] = m; gr[k] = r; }
    }
    if (t) { // displacement of the whole picture, least squares on the gradients
      let xx = 0, yy = 0, xy = 0, xt = 0, yt = 0;
      const dl = lum[t] - lum[t - 1];
      for (let y = 2; y < H - 2; y += 1) for (let x = 2; x < W - 2; x += 1) {
        const i = o + y * W + x, j = i - N;
        const ix = (g[i + 1] - g[i - 1] + g[j + 1] - g[j - 1]) / 4, iy = (g[i + W] - g[i - W] + g[j + W] - g[j - W]) / 4, it = g[i] - g[j] - dl;
        xx += ix * ix; yy += iy * iy; xy += ix * iy; xt += ix * it; yt += iy * it;
      }
      const D = xx * yy - xy * xy; if (D > 1e3) { vx[t] = -(yy * xt - xy * yt) / D; vy[t] = -(xx * yt - xy * xt) / D; }
    }
  }
  return { d, cd, m1, gr, tex, lum, p95, vx, vy, small, sw, sh, gw, gh, K };
}

// ───────────────────────── changes of shot
function likeness(S, a, b, mask) {
  const M = S.sw * S.sh, A = a * M, B = b * M; let ma = 0, mb = 0;
  for (let i = 0; i < M; i++) { ma += S.small[A + i]; mb += S.small[B + i]; } ma /= M; mb /= M;
  let aa = 0, bb = 0, ab = 0;
  for (let i = 0; i < M; i++) { const x = S.small[A + i] - ma, y = S.small[B + i] - mb; aa += x * x; bb += y * y; ab += x * y; }
  const flat = M * 0.6; // nearly uniform picture: no drawing to compare
  if (aa < flat && bb < flat) return 1; if (aa < flat || bb < flat) return 0;
  return ab / Math.sqrt(aa * bb);
}
/** Is each picture of [s,e] a mix of the last picture before (A) and the first after (B)? */
function mixFit(S, a, b, s, e) {
  const M = S.sw * S.sh, A = a * M, B = b * M, rows = [];
  for (let t = s; t <= e; t++) {
    // I = p*A + q*B + r, normal equations
    const T = t * M; let sa = 0, sb = 0, si = 0, aa = 0, bb = 0, ab = 0, ai = 0, bi = 0, ii = 0;
    for (let i = 0; i < M; i++) { const x = S.small[A + i], y = S.small[B + i], z = S.small[T + i]; sa += x; sb += y; si += z; aa += x * x; bb += y * y; ab += x * y; ai += x * z; bi += y * z; ii += z * z; }
    aa -= sa * sa / M; bb -= sb * sb / M; ab -= sa * sb / M; ai -= sa * si / M; bi -= sb * si / M; ii -= si * si / M;
    const D = aa * bb - ab * ab || 1, p = (bb * ai - ab * bi) / D, q = (aa * bi - ab * ai) / D;
    const left = Math.max(0, ii - p * ai - q * bi);
    rows.push({ t, p: r2(p), q: r2(q), over: Math.sqrt(left / M), spread: Math.sqrt(ii / M) });
  }
  return rows;
}
const spreadOf = (S, t) => { const M = S.sw * S.sh; let a = 0, b = 0; for (let i = t * M; i < t * M + M; i++) { a += S.small[i]; b += S.small[i] ** 2; } return Math.sqrt(Math.max(0, b / M - (a / M) ** 2)); };
function findChanges(S, n, fps) {
  const ks = [Math.round(fps * 0.33), Math.round(fps * 0.6)], low = new Float32Array(n).fill(1);
  for (let t = 1; t < n; t++) { let worst = -1; for (const k of ks) worst = Math.max(worst, likeness(S, Math.max(0, t - k), Math.min(n - 1, t - 1 + k))); low[t] = worst; }
  const side = (a, b) => { a = Math.max(1, a); b = Math.min(n - 1, b); const v = []; for (let t = a; t <= b; t++) v.push(Math.max(S.d[t], S.d[t - 1] ?? 0, S.d[t + 1] ?? 0)); return v.length ? quant(v, 0.4) : 0; };
  const out = [], passes = (a, b = a) => { for (let q = 6; q <= 2.5 * fps; q += 6) for (const p of [4, 13]) if (a - p >= 0 && b + q < n && S.p95[b + q] > 12 && likeness(S, a - p, b + q) > 0.85) return true; return false; };
  const seek = (t, e, depth) => { // strongest change of a valley, then what is left on either side of it
    if (e < t || depth > 6) return;
    let c = t; for (let i = t; i <= e; i++) if (S.d[i] > S.d[c]) c = i;
    if (S.d[c] < 0.5) return;
    const far = Math.round(fps), lim = 1.0 + 1.8 * Math.min(side(c - far, c - 8), side(c + 8, c + far));
    let a = c, b = c;
    for (let i = c - 1, miss = 0; i > 0 && miss < 3 && c - i < fps * 1.5; i--) { if (S.d[i] > lim) { a = i; miss = 0; } else miss++; }
    for (let i = c + 1, miss = 0; i < n && miss < 3 && i - c < fps * 1.5; i++) { if (S.d[i] > lim) { b = i; miss = 0; } else miss++; }
    if (b - a > 2) { // one side may itself be in full movement: the change ends where the first shot is gone, begins where the second is absent
      const rows = mixFit(S, Math.max(0, a - 1), b, a, b), strong = r => r.over < 2;
      const e1 = rows.find(r => r.t >= c && r.p < 0.04 && r.q > 0.6 && strong(r)); if (e1) b = e1.t;
      const e0 = rows.filter(r => r.t < c && r.q < 0.04 && r.p > 0.6 && strong(r)).at(-1); if (e0) a = e0.t + 1;
    }
    const A = Math.max(0, a - 1), B = Math.min(n - 1, b), same = likeness(S, A, B);
    // someone who walks past the camera and leaves is not a change of shot: the picture comes back
    const back = passes(a, b);
    if (same < 0.72 && !back && (S.d[c] > lim || S.d[c] > 3)) {
      const len = b - a + 1, rows = mixFit(S, A, B, a, Math.max(a, b - 1));
      // what lies over the pictures of the change, compared with what these pictures themselves show
      const h = Math.max(1, Math.round(len / 2)), drift = (p, q) => p < 0 || q >= n ? 0 : Math.sqrt(Math.max(0, 1 - likeness(S, p, q) ** 2)) * spreadOf(S, q);
      const own = Math.max(drift(A - h, A), drift(B, B + h)); // what ordinary movement leaves over in the same time
      const over = rows.filter(r => r.over > 1.2 + 1.6 * own * Math.min(1, Math.max(0, r.p) + Math.max(0, r.q)) && r.over > 0.25 * r.spread).length, unlike = rows.filter(r => r.over > 1.2 && r.over > 0.25 * r.spread).length, sum = Math.min(...rows.map(r => Math.max(0, r.p) + Math.max(0, r.q)));
      const kind = len <= 1 ? 'clean cut' : len > 1.25 * fps && unlike > len * 0.2 ? 'slow transformation' : over >= Math.max(2, len * 0.2) ? 'effect' : sum < 0.35 ? 'fade through a flat picture' : 'dissolve';
      out.push({ from: a, to: b, peak: c, length: len, kind, picturesNotAMix: over, worstLeftOver: r2(Math.max(...rows.map(r => r.over)), 1), likeness: r2(same) });
    }
    seek(t, a - 4, depth + 1); seek(b + 4, e, depth + 1);
  };
  for (let t = 1; t < n; t++) { if (low[t] >= 0.72) continue; let e = t; while (e + 1 < n && low[e + 1] < 0.72) e++; const had = out.length; seek(t, e, 0);
    // a soft change hidden in strong movement: nothing stands out from one picture to the next, yet one third of a second apart nothing is alike
    let m = t; for (let i = t; i <= e; i++) if (low[i] < low[m]) m = i;
    if (out.length === had && e - t < 1.5 * fps && low[m] < 0.45 && t > 1 && e < n - 2 && !passes(m)) out.push({ from: Math.max(1, m - 5), to: Math.min(n - 1, m + 5), peak: m, length: 11, kind: 'dissolve', hiddenInMovement: true, picturesNotAMix: 0, likeness: r2(low[m]) });
    t = e; }
  out.sort((x, y) => x.from - y.from);
  return out.filter((c, i) => !i || c.from > out[i - 1].to);
}

// ───────────────────────── inside a shot
/** Rhythm of a series of movement energies: which part of it falls on one picture in p? */
function rhythm(val, from, to) {
  let all = 0; for (let t = from; t <= to; t++) all += val(t);
  let best = { p: 1, share: 1, phase: 0, score: 0 };
  if (all <= 0) return { ...best, all };
  for (let p = 2; p <= 12 && (to - from) >= p * 4; p++) {
    const s = new Float64Array(p); for (let t = from; t <= to; t++) s[t % p] += val(t);
    let k = 0; for (let i = 1; i < p; i++) if (s[i] > s[k]) k = i;
    const share = s[k] / all, score = (share - 1 / p) / (1 - 1 / p); // 0: even, 1: everything on one phase
    if (score > best.score + 0.04) best = { p, share, phase: k, score };
  }
  return { ...best, all };
}
/** Connected groups of cells. */
function groups(set, gw, gh) {
  const seen = new Set(), out = [];
  for (const k0 of set) { if (seen.has(k0)) continue; const st = [k0], g = []; seen.add(k0);
    while (st.length) { const k = st.pop(); g.push(k); const x = k % gw, y = (k / gw) | 0;
      for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + u, Y = y + v, q = Y * gw + X; if (X >= 0 && Y >= 0 && X < gw && Y < gh && set.has(q) && !seen.has(q)) { seen.add(q); st.push(q); } } }
    out.push(g); }
  return out.sort((a, b) => b.length - a.length);
}
function zone(g, gw, gh) {
  const xs = g.map(k => k % gw), ys = g.map(k => (k / gw) | 0), a = Math.min(...xs), b = Math.max(...xs) + 1, c = Math.min(...ys), d = Math.max(...ys) + 1;
  const H = (a + b) / 2 / gw, V = (c + d) / 2 / gh, name = `${V < 0.36 ? 'top' : V > 0.64 ? 'bottom' : 'middle'} ${H < 0.36 ? 'left' : H > 0.64 ? 'right' : 'centre'}`;
  return { name: g.length > gw * gh * 0.6 ? 'nearly whole picture' : name, x: [r2(a / gw), r2(b / gw)], y: [r2(c / gh), r2(d / gh)], share: r2(g.length / (gw * gh)) };
}
/** Displacement of each cell over `lag` pictures, by search, then the one camera that explains most of them. */
function flow(P, S, a, b) {
  const { g, W, H, N } = P, C = LIMITS.cell, R = 7, M = 2, v = [];
  for (let cy = 0; cy < S.gh; cy++) for (let cx = 0; cx < S.gw; cx++) {
    const k = cy * S.gw + cx; if (S.tex[a * S.K + k] < LIMITS.textured * 1.6) continue;
    const x0 = Math.max(4, cx * C - M), x1 = Math.min(W - 4, cx * C + C + M), y0 = Math.max(4, cy * C - M), y1 = Math.min(H - 4, cy * C + C + M); // room for what enters and leaves at the edges
    let best = 1e9, bx = 0, by = 0, sum = 0, cnt = 0; const sad = new Map(), dl = (S.lum[b] - S.lum[a]);
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      if (x0 + dx < 0 || x1 + dx > W || y0 + dy < 0 || y1 + dy > H) continue;
      let s = 0; for (let y = y0; y < y1; y += 1) for (let x = x0 + (y & 1); x < x1; x += 2) s += Math.abs(g[b * N + (y + dy) * W + x + dx] - g[a * N + y * W + x] - dl);
      s /= (x1 - x0) * (y1 - y0) / 2; sad.set(dy * 64 + dx, s); sum += s; cnt++; if (s < best) { best = s; bx = dx; by = dy; }
    }
    if (best > 0.45 * sum / cnt) continue; // ambiguous
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([p, q]) => Math.abs(bx + p) <= R && Math.abs(by + q) <= R && !sad.has((by + q) * 64 + bx + p))) continue; // the drawing left the picture
    const sub = (l, c, r) => l === undefined || r === undefined || l + r - 2 * c <= 0 ? 0 : Math.max(-0.5, Math.min(0.5, (l - r) / (2 * (l + r - 2 * c))));
    v.push({ k, x: (x0 + x1) / 2 - W / 2, y: (y0 + y1) / 2 - H / 2, u: bx + sub(sad.get(by * 64 + bx - 1), best, sad.get(by * 64 + bx + 1)), v: by + sub(sad.get((by - 1) * 64 + bx), best, sad.get((by + 1) * 64 + bx)) });
  }
  if (v.length < 8) return null;
  let cam = [quant(v.map(o => o.u), 0.5), quant(v.map(o => o.v), 0.5), 0, 0];
  for (let it = 0; it < 8; it++) { // translation, zoom, turn; far-off cells lose their vote
    let sw = 0, sx = 0, sy = 0, su = 0, sv = 0; const w = v.map(o => { const e = Math.hypot(o.u - cam[0] - cam[2] * o.x + cam[3] * o.y, o.v - cam[1] - cam[2] * o.y - cam[3] * o.x); return 1 / (1 + (e / 0.35) ** 4); });
    v.forEach((o, i) => { sw += w[i]; sx += w[i] * o.x; sy += w[i] * o.y; su += w[i] * o.u; sv += w[i] * o.v; });
    sx /= sw; sy /= sw; su /= sw; sv /= sw; let z = 0, r = 0, q = 1e-6;
    v.forEach((o, i) => { const X = o.x - sx, Y = o.y - sy, U = o.u - su, V = o.v - sv; z += w[i] * (X * U + Y * V); r += w[i] * (X * V - Y * U); q += w[i] * (X * X + Y * Y); });
    z /= q; r /= q; cam = [su - z * sx + r * sy, sv - z * sy - r * sx, z, r];
  }
  for (const o of v) o.own = Math.hypot(o.u - cam[0] - cam[2] * o.x + cam[3] * o.y, o.v - cam[1] - cam[2] * o.y - cam[3] * o.x);
  return { cells: v, cam };
}

function reviewShot(P, S, info, shot) {
  const { from, to } = shot, { K, gw, gh } = S, fps = info.fps, len = to - from + 1, px = info.w / P.W, tmp = new Float32Array(100), fl = [], val0 = (t, k) => S.m1[t * K + k];
  const cells = [];
  for (let k = 0; k < K; k++) {
    let tx = 0; for (let t = from; t <= to; t += 4) tx += S.tex[t * K + k]; tx /= Math.ceil(len / 4);
    // longest time the cell keeps the drawing it had: compared with the picture where the stillness began, so slow drifts count
    let anchor = from, longest = 0, at = from, stillT = 0; const cx = k % gw, cy = (k / gw) | 0;
    for (let t = from + 2; t <= to; t += 2) {
      const [m, r] = cellChange(P, anchor, t, cx, cy, tmp);
      if (moved(m, r)) { const L = t - 2 - anchor; if (L >= fps * 0.5) stillT += L; if (L > longest) { longest = L; at = anchor; } anchor = t; }
    }
    const L = to - anchor; if (L >= fps * 0.5) stillT += L; if (L > longest) { longest = L; at = anchor; }
    const c = { k, tex: tx, textured: tx >= LIMITS.textured, still: Math.min(1, stillT / Math.max(1, len - 1)), longest: longest / fps, at };
    const val = t => S.m1[t * K + k], cap = Float32Array.from({ length: len - 1 }, (_, i) => val(from + 1 + i)).sort()[Math.max(0, len - 1 - Math.ceil(len / 16))], rh = rhythm(t => Math.min(val(t), cap), from + 1, to); // one event alone makes no rhythm
    const g = mean(Array.from({ length: Math.ceil(len / 3) }, (_, i) => S.gr[Math.min(to, from + 1 + i * 3) * K + k]));
    let raw = 0; for (let t = from + 1; t <= to; t++) raw += Math.min(60, val(t));
    c.energy = Math.sqrt(Math.max(0, raw / (len - 1)));
    // chance alone: a sum of (len) grain covariances spreads as grain*sqrt(len)/13
    c.sure = raw > 4 * g * Math.sqrt(len) / 13 + 0.02 * len;
    let events = 0; for (let t = from + 1; t <= to; t++) if (moved(val(t), S.gr[t * K + k])) events++;
    const fourth = Float32Array.from({ length: len - 1 }, (_, i) => val(from + 1 + i)).sort()[Math.max(0, len - 5)], plain = rhythm(t => Math.min(val(t), fourth, 60), from + 1, to), best = events >= 4 && plain.share > rh.share ? plain : rh;
    c.draw = !c.sure ? 0 : best.share >= LIMITS.steppedShare ? fps / best.p : fps; c.p = best.p; c.share = best.share;
    let chain = 0; c.chain = 0; for (let t = from + 1; t <= to; t++) { chain = moved(val(t), S.gr[t * K + k]) ? chain + 1 : 0; if (chain > c.chain) c.chain = chain; }
    cells.push(c);
  }
  const tex = cells.filter(c => c.textured), part = (f) => tex.length ? tex.filter(f).length / tex.length : 0;
  shot.detailed = r2(tex.length / K);
  // rhythm of drawings of the whole shot
  let tot = new Float64Array(len); for (let t = from + 1; t <= to; t++) { let s = 0, c = 0; for (const q of tex) { s += Math.max(-5, Math.min(30, S.m1[t * K + q.k])); c++; } tot[t - from] = s / Math.max(1, c); }
  const whole = rhythm(t => tot[t - from], from + 1, to);
  // when the whole picture is repeated, no region can be quicker than the whole
  let held = 0; for (let t = from + 1; t <= to; t++) if (S.d[t] < 0.25 * quant(Array.from({ length: 13 }, (_, i) => S.d[Math.max(from + 1, Math.min(to, t - 6 + i))]), 0.95) + 0.02) held++;
  if (whole.share > 0.88 && held / len > 0.85 * (1 - 1 / whole.p)) for (const c of tex) if (c.draw > fps / whole.p) c.draw = fps / whole.p;
  const moving = tex.filter(c => c.draw > 0), by = {}; for (const c of moving) by[r2(c.draw, 1)] = (by[r2(c.draw, 1)] ?? 0) + 1;
  shot.cadence = { wholePicture: whole.share >= LIMITS.steppedShare ? r2(fps / whole.p, 1) : fps, onOnePhase: r2(Math.min(1, whole.share)), phaseOf: whole.p, repeatedPictures: r2(held / Math.max(1, len - 1)),
    regions: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, r2(v / Math.max(1, tex.length))])), motionless: r2(part(c => c.draw === 0)) };
  const stepped = moving.filter(c => c.draw < LIMITS.fluid), fluid = moving.filter(c => c.draw >= LIMITS.fluid), enough = len >= fps;
  const rates = Object.entries(by).filter(([k, v], _, all) => k < LIMITS.fluid && v >= 0.1 * Math.max(...all.filter(q => q[0] < LIMITS.fluid).map(q => q[1]))).sort((p, q) => q[1] - p[1]).map(q => q[0]);
  if (enough && moving.length && stepped.length > 0.6 * moving.length && stepped.length > 0.1 * tex.length) fl.push({ kind: 'held-pictures', from, to, value: Number(rates[0]), limit: fps, force: 3,
    say: `${Math.round(100 * stepped.length / tex.length)} % of the detailed picture is redrawn only ${rates.slice(0, 3).join(' or ')} times a second` });
  if (enough) for (const g of groups(new Set(stepped.map(c => c.k)), gw, gh)) { if (g.length < Math.max(2, K * 0.02) || !fluid.length) break;
    const around = groups(new Set(fluid.map(c => c.k)), gw, gh)[0]; if (around.length < 2) break;
    const rate = quant(g.map(k => cells[k].draw), 0.5);
    fl.push({ kind: 'region-cadence', from, to, value: r2(rate, 1), limit: fps, force: 3, zone: zone(g, gw, gh), say: `a region is redrawn ${r2(rate, 1)} times a second while another (${zone(around, gw, gh).name}) moves at ${r2(fps, 1)}` }); break; }
  // still areas
  const still = new Set(tex.filter(c => c.longest >= LIMITS.stillSeconds).map(c => c.k)), sg = groups(still, gw, gh);
  shot.still = { share: r2(part(c => c.longest >= LIMITS.stillSeconds)), timeStill: r2(mean(tex.map(c => c.still))), longest: r2(Math.max(0, ...tex.map(c => c.longest)), 1), grid: [], longestGrid: [] };
  for (let y = 0; y < gh; y++) { shot.still.grid.push(cells.slice(y * gw, y * gw + gw).map(c => c.textured ? Math.round(c.still * 100) : null)); shot.still.longestGrid.push(cells.slice(y * gw, y * gw + gw).map(c => c.textured ? r2(c.longest, 1) : null)); }
  shot.cadence.grid = []; for (let y = 0; y < gh; y++) shot.cadence.grid.push(cells.slice(y * gw, y * gw + gw).map(c => c.textured ? r2(c.draw, 0) : null));
  if (sg.length && sg[0].length >= K * LIMITS.stillCells) { const L = quant(sg[0].map(k => cells[k].longest), 0.9), at = quant(sg[0].map(k => cells[k].at), 0.5);
    fl.push({ kind: 'frozen-area', from: at, to: Math.min(to, Math.round(at + L * fps)), value: r2(L, 1), limit: LIMITS.stillSeconds, force: 1 + Math.min(2, still.size / K * 3), zone: zone(sg[0], gw, gh), say: `a detailed area does not move for up to ${r2(L, 1)} s (${Math.round(100 * still.size / Math.max(1, tex.length))} % of the detail of the shot stays still 2 s or more)` }); }
  // unevenness
  const strong = tex.filter(c => c.chain >= 8), long = tex.filter(c => c.longest >= Math.min(LIMITS.stillSeconds, len / fps * 0.8));
  const sp = tex.map(c => c.energy); shot.uneven = { frozenPart: r2(tex.length ? long.length / tex.length : 0), fluidPart: r2(tex.length ? strong.length / tex.length : 0), spread: r2(quant(sp, 0.95) / Math.max(0.1, quant(sp, 0.25)), 1) };
  if (enough && strong.length >= Math.max(2, K * 0.01) && long.length / tex.length >= LIMITS.frozenBehind) fl.push({ kind: 'fluid-on-frozen', from, to, value: shot.uneven.frozenPart, limit: LIMITS.frozenBehind, force: 3, zone: zone(groups(new Set(strong.map(c => c.k)), gw, gh)[0], gw, gh),
    say: `something moves fluidly over a picture of which ${Math.round(100 * shot.uneven.frozenPart)} % is motionless` });
  // camera and movement that the camera does not explain
  const lag = Math.max(2, Math.round(fps / 4)), cams = [], own = new Float32Array(K), seen = new Float32Array(K);
  for (let t = from; t + lag <= to; t += lag) { const f = flow(P, S, t, t + lag); if (!f) { cams.push(null); continue; } cams.push(f.cam); for (const c of f.cells) { seen[c.k]++; if (c.own > 0.45) own[c.k]++; } }
  const ok = cams.filter(Boolean), sec = fps / lag, speed = c => Math.hypot(c[0], c[1]) + Math.abs(c[2]) * P.W / 4, sm = (i) => { const w = cams.slice(Math.max(0, i - 1), i + 2).filter(Boolean).map(speed); return w.length ? quant(w, 0.5) * px * sec : null; };
  const live = []; for (let k = 0; k < K; k++) if (seen[k] >= 2 && own[k] / seen[k] > 0.4) live.push(k);
  shot.camera = ok.length ? { panX: r2(quant(ok.map(c => c[0]), 0.5) * px * sec, 1), panY: r2(quant(ok.map(c => c[1]), 0.5) * px * sec, 1), zoomPercent: r2(quant(ok.map(c => c[2]), 0.5) * sec * 100, 2), turnDegrees: r2(quant(ok.map(c => c[3]), 0.5) * sec * 57.3, 2),
    speedStart: r2(sm(0), 1), speedMiddle: r2(sm(cams.length >> 1), 1), speedEnd: r2(sm(cams.length - 1), 1), explainsAllBut: r2(live.length / Math.max(1, seen.filter(x => x >= 2).length)) } : null;
  if (ok.length && len >= 3 * fps && shot.camera.explainsAllBut < LIMITS.ownLife && tex.length > K * 0.2) fl.push({ kind: 'one-board', from, to, value: shot.camera.explainsAllBut, limit: LIMITS.ownLife, force: 2.5,
    say: `${Math.round(100 - 100 * shot.camera.explainsAllBut)} % of the detail follows one single camera movement (${r2(sm(cams.length >> 1), 1)} px/s at mid-shot): a flat board that slides, neither depth nor life of its own` });
  // steady movement drawn in irregular steps: some pictures move, some do not, without a regular rhythm
  if (enough) {
    const jerky = new Map();
    for (const c of tex) { if (c.draw < LIMITS.fluid) continue; let idle = 0, all = 0;
      for (let t = from + 7; t <= to - 6; t++) { const w = []; for (let q = -6; q <= 6; q++) w.push(val0(t + q, c.k)); const top = quant(w, 0.75); if (top < 0.25 + 0.5 * S.gr[t * K + c.k]) continue; all++; if (val0(t, c.k) < 0.2 * top) idle++; }
      if (all > fps && idle / all > LIMITS.idle) jerky.set(c.k, idle / all); }
    const g = groups(new Set(jerky.keys()), gw, gh)[0] ?? []; shot.uneven.jerkyPart = r2(jerky.size / Math.max(1, tex.length));
    if (g.length >= Math.max(3, K * 0.02)) { const v = r2(quant(g.map(k => jerky.get(k)), 0.5)); fl.push({ kind: 'uneven-steps', from, to, value: v, limit: LIMITS.idle, force: 2.2, zone: zone(g, gw, gh), say: `a movement goes by fits and starts: ${Math.round(100 * v)} % of its pictures do not move while their neighbours do, without a regular rhythm` }); }
  }
  // jumps
  const near = (arr, t) => { const v = []; for (let i = Math.max(from + 1, t - 12); i <= Math.min(to, t + 12); i++) if (Math.abs(i - t) > 1) v.push(arr(i)); return v; };
  const jumps = [];
  for (let t = from + 2; t <= to - 1; t++) { const v = near(i => S.d[i], t), q = quant(v, 0.92); if (S.d[t] > LIMITS.jumpLevel + q * LIMITS.jumpRatio && S.d[t] >= S.d[t - 1] && S.d[t] >= S.d[t + 1]) jumps.push({ t, v: S.d[t], q }); }
  for (const j of jumps) fl.push({ kind: 'jump', from: j.t, to: j.t, value: r2(j.v / Math.max(0.1, j.q), 1), limit: LIMITS.jumpRatio, force: 2 + Math.min(1, j.v / 10), say: `the whole picture changes ${r2(j.v / Math.max(0.1, j.q), 1)} times more than in the pictures around it` });
  // shakes: displacement that goes one way then back at once
  const hits = []; let last = 0, lt = -99;
  for (let t = from + 1; t <= to; t++) { const s = Math.hypot(S.vx[t], S.vy[t]); if (s < LIMITS.shake) continue; if (t - lt <= 4 && last && (S.vx[t] * S.vx[last] + S.vy[t] * S.vy[last]) < -0.5 * s * Math.hypot(S.vx[last], S.vy[last])) hits.push(t); last = t; lt = t; }
  shot.shakes = hits.length;
  shot.shakesBeforeCheck = hits.length;
  // light that pulses also pulls on the gradients: a shake is kept when most cells really go together
  for (let i = hits.length - 1; i >= 0; i--) { const f = flow(P, S, hits[i] - 1, hits[i]), m = f && Math.hypot(f.cam[0], f.cam[1]), ok = f && m > LIMITS.shake && f.cells.filter(c => Math.hypot(c.u - f.cam[0], c.v - f.cam[1]) < 0.5 * m).length > 0.5 * f.cells.length; if (!ok) hits.splice(i, 1); }
  shot.shakes = hits.length;
  if (hits.length) { let worst = hits[0]; for (const t of hits) if (Math.hypot(S.vx[t], S.vy[t]) > Math.hypot(S.vx[worst], S.vy[worst])) worst = t;
    const a = Math.hypot(S.vx[worst], S.vy[worst]); if (hits.length >= 3 || a > 0.4) fl.push({ kind: 'shake', from: hits[0], to: hits.at(-1), at: worst, value: r2(a * px, 1), limit: r2(LIMITS.shake * px, 1), force: 1 + Math.min(1.5, a), say: `the whole picture goes one way then back ${hits.length} time(s), up to ${r2(a * px, 1)} px in one picture` }); }
  // a part of the picture that jumps alone
  const local = new Map();
  for (const c of cells) for (let t = from + 2; t <= to - 1; t++) { const v = S.cd[t * K + c.k]; if (v < LIMITS.cellJumpLevel) continue; const q = quant(near(i => S.cd[i * K + c.k], t), 0.95); if (v > LIMITS.cellJumpRatio * (q + 0.5)) { if (!local.has(t)) local.set(t, new Set()); local.get(t).add(c.k); } }
  const loc = [...local].map(([t, s]) => ({ t, g: groups(s, gw, gh)[0] })).filter(o => o.g.length >= 3 && !jumps.some(j => Math.abs(j.t - o.t) <= 1)).sort((a, b) => b.g.length - a.g.length);
  shot.localJumps = loc.length;
  for (const o of loc.slice(0, 3)) fl.push({ kind: 'local-jump', from: o.t, to: o.t, value: o.g.length, limit: 3, force: 1 + Math.min(1.5, o.g.length / K * 8), zone: zone(o.g, gw, gh), say: 'a part of the picture changes in a single picture while the rest goes on' });
  // a drawing replaced by another inside the shot: unlike before, stable on both sides
  const half = Math.round(fps / 2), sw = []; const cors = (a, b, k) => { const C = 10, x0 = (k % gw) * C, y0 = ((k / gw) | 0) * C; let sa = 0, sb = 0, aa = 0, bb = 0, ab = 0; for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const i = (y0 + y) * P.W + x0 + x, p = P.g[a * P.N + i], q = P.g[b * P.N + i]; sa += p; sb += q; aa += p * p; bb += q * q; ab += p * q; } aa -= sa * sa / 100; bb -= sb * sb / 100; ab -= sa * sb / 100; return aa < 300 && bb < 300 ? 1 : ab / Math.sqrt((aa + 50) * (bb + 50)); };
  for (let t = from + 2 * half; t <= to - 2 * half; t += 3) { const s = new Set(); for (const c of cells) if (cors(t - half, t + half, c.k) < 0.35 && cors(t - 2 * half, t - half, c.k) > 0.85 && cors(t + half, t + 2 * half, c.k) > 0.85) s.add(c.k); const g = s.size ? groups(s, gw, gh)[0] : []; if (g.length >= K * LIMITS.swapCells) sw.push({ t, g }); }
  const swaps = []; for (const s of sw) { const l = swaps.at(-1); if (l && s.t - l.last <= 6) { l.last = s.t; if (s.g.length > l.g.length) { l.g = s.g; l.t = s.t; } } else swaps.push({ ...s, last: s.t }); }
  for (const s of swaps) fl.push({ kind: 'drawing-swapped', from: s.t - half, to: s.t + half, at: s.t, value: r2(s.g.length / K), limit: LIMITS.swapCells, force: 2, zone: zone(s.g, gw, gh), say: 'inside the shot a drawing is replaced by another within a second' });
  // the picture sinks into black and comes back
  for (let t = from + half; t <= to - half; t++) { const a = quant(Array.from(S.lum.subarray(Math.max(from, t - 2 * half), t)), 0.9), b = quant(Array.from(S.lum.subarray(t + 1, Math.min(to, t + 2 * half) + 1)), 0.9); if (S.lum[t] < 0.55 * Math.min(a, b) && Math.min(a, b) > 8 && S.lum[t] <= S.lum[t - 1] && S.lum[t] <= S.lum[t + 1]) { fl.push({ kind: 'dip', from: t - half, to: t + half, at: t, value: r2(S.lum[t] / Math.min(a, b)), limit: 0.55, force: 2, say: 'the whole picture sinks into the dark and comes back inside the shot' }); t += half; } }
  // light
  const L = Array.from(S.lum.subarray(from, to + 1)), b95 = Array.from(S.p95.subarray(from, to + 1)); shot.light = { mean: r2(mean(L), 1), bright: r2(quant(b95, 0.5), 0), lowest: r2(Math.min(...L), 1), highest: r2(Math.max(...L), 1) };
  let run0 = 0, bestRun = [0, 0]; for (let i = 0; i <= b95.length; i++) { if (i < b95.length && b95[i] < LIMITS.darkP95) continue; if (i - run0 > bestRun[1] - bestRun[0]) bestRun = [run0, i]; run0 = i + 1; }
  if (bestRun[1] - bestRun[0] > 1.5 * fps) fl.push({ kind: 'too-dark', from: from + bestRun[0], to: from + bestRun[1] - 1, value: r2(quant(b95.slice(...bestRun), 0.5), 0), limit: LIMITS.darkP95, force: 2, say: `for ${r2((bestRun[1] - bestRun[0]) / fps, 1)} s the brightest twentieth of the picture stays under ${LIMITS.darkP95} of 255` });
  return fl;
}

// ───────────────────────── tube and sound
/** Strength of horizontal lines (periods 2 to 6 rows), grain between rows, per shot, on full-size pictures. */
async function tubeLook(film, info, shots) {
  await pool(shots.map(s => async () => {
    const t = Math.round((s.from + s.to) / 2), w = info.w & ~1, h = info.h & ~1;
    const { out } = await run('ffmpeg', ['-v', 'error', '-nostdin', '-ss', (Math.max(0, t - 0.25) / info.fps).toFixed(5), '-i', film, '-an', '-frames:v', '1', '-vf', 'format=gray', '-f', 'rawvideo', '-']);
    if (out.length < w * h) return; const rows = new Float64Array(h); let all = 0;
    for (let y = 0; y < h; y++) { let q = 0; for (let x = w >> 2; x < w * 3 >> 2; x++) q += out[y * info.w + x]; rows[y] = q / (w / 2); all += rows[y]; }
    all /= h; let best = { period: 0, depth: 0 };
    for (let p = 2; p <= 6; p += 0.05) { let c = 0, q = 0, n = 0; for (let y = 2; y < h - 2; y++) { const e = rows[y] - (rows[y - 2] + rows[y - 1] + rows[y] + rows[y + 1] + rows[y + 2]) / 5; c += e * Math.cos(2 * Math.PI * y / p); q += e * Math.sin(2 * Math.PI * y / p); n++; } const a = 2 * Math.hypot(c, q) / n / Math.max(4, all); if (a > best.depth) best = { period: r2(p), depth: a }; }
    const mid = (x0, x1, y0, y1) => { let q = 0, n = 0; for (let y = Math.round(h * y0); y < h * y1; y += 2) for (let x = Math.round(w * x0); x < w * x1; x += 2) { q += out[y * info.w + x]; n++; } return q / n; };
    s.tube = { linePeriod: best.period, lineDepthPercent: r2(best.depth * 100, 2), corners: r2(mean([mid(0, 0.06, 0, 0.06), mid(0.94, 1, 0, 0.06), mid(0, 0.06, 0.94, 1), mid(0.94, 1, 0.94, 1)]) / Math.max(1, mid(0.3, 0.7, 0.3, 0.7))) };
  }));
}
async function readSound(film, info) {
  if (!info.sound) return { none: true };
  const R = 8000, [{ err }, { out }] = await Promise.all([
    run('ffmpeg', ['-nostdin', '-hide_banner', '-i', film, '-vn', '-af', 'ebur128=peak=true:framelog=verbose,silencedetect=n=-50dB:d=0.7', '-f', 'null', '-']),
    run('ffmpeg', ['-v', 'error', '-nostdin', '-i', film, '-vn', '-ac', '1', '-ar', String(R), '-f', 's16le', '-'])]);
  const num = (re) => { const m = [...err.matchAll(re)].at(-1); return m ? Number(m[1]) : null; };
  const silences = []; for (const m of err.matchAll(/silence_start: ([-\d.]+)[\s\S]*?(?:silence_end: ([\d.]+)|$)/g)) silences.push({ from: Math.max(0, Number(m[1])), to: m[2] ? Number(m[2]) : r2(info.seconds) });
  const step = R / 50, n = Math.floor(out.length / 2 / step), db = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < step; k++) { const v = out.readInt16LE((i * step + k) * 2) / 32768; s += v * v; } db[i] = 10 * Math.log10(s / step + 1e-9); }
  const onsets = []; for (let i = 5; i < n - 5; i++) { const before = mean(Array.from(db.subarray(i - 5, i))), after = mean(Array.from(db.subarray(i, i + 4))); if (after - before > 8 && after > -45 && (!onsets.length || i / 50 - onsets.at(-1).at > 0.25)) onsets.push({ at: i / 50, rise: r2(after - before, 1) }); }
  const perSecond = []; for (let s = 0; s * 50 < n; s++) perSecond.push(r2(10 * Math.log10(mean(Array.from(db.subarray(s * 50, s * 50 + 50), x => 10 ** (x / 10)))), 1));
  return { loudness: num(/I:\s+(-?[\d.]+) LUFS/g), range: num(/LRA:\s+(-?[\d.]+) LU/g), truePeak: num(/Peak:\s+(-?[\d.]+) dBFS/g), silences, onsets, perSecond };
}

// ───────────────────────── pictures to look at
const two = (t, fps) => { const s = t / fps; return `${String(Math.floor(s / 60)).padStart(2, '0')}m${(s % 60).toFixed(2).padStart(5, '0')}`; };
let writable = null;
async function label(first, fps, step = 1) {
  if (writable === null) writable = (await run('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=s=64x64:d=0.04', '-vf', "drawtext=text='0'", '-f', 'null', '-']).then(() => true, () => false));
  return writable ? `,drawtext=text='%{eif\\:n*${step}+${first}\\:d}':x=8:y=8:fontsize=26:fontcolor=white:box=1:boxcolor=black@0.7:boxborderw=5` : '';
}
/** `count` neighbouring pictures: a sheet (pictures above, what changed from the picture before, six times stronger, below) and each picture at full size. */
async function neighbours(film, info, n, first, count, dir, name, full) {
  first = Math.max(0, Math.min(first, n - count)); const pre = first > 0 ? 1 : 0, cols = count > 8 ? 4 : 4, rows = Math.ceil(count / cols), w = 480;
  const lab = await label(first, info.fps), chain = [`[0:v]fps=${info.fps},trim=end_frame=${count + pre},setpts=N/${info.fps}/TB,split=${full ? 3 : 2}[a][b]${full ? '[c]' : ''}`,
    `[a]trim=start_frame=${pre},setpts=N/${info.fps}/TB,scale=${w}:-2${lab},tile=${cols}x${rows}:padding=4[up]`,
    `[b]scale=${w}:-2,format=gray,tblend=all_mode=difference${pre ? '' : ',tpad=start=1'},lutyuv=y=val*6,trim=end_frame=${count},setpts=N/${info.fps}/TB,tile=${cols}x${rows}:padding=4,format=yuvj420p[dn]`, count > 8 ? '[up]format=yuvj420p[o]' : '[up]format=yuvj420p[u2];[u2][dn]vstack[o]'];
  fs.mkdirSync(path.join(dir, name), { recursive: true });
  if (full) chain.push(`[c]trim=start_frame=${pre},setpts=N/${info.fps}/TB[f]`);
  await run('ffmpeg', ['-v', 'error', '-nostdin', '-y', '-threads', '2', ...(first - pre > 0 ? ['-ss', ((first - pre - 0.25) / info.fps).toFixed(5)] : []), '-i', film, '-an', '-filter_complex', chain.join(';'),
    '-map', '[o]', '-frames:v', '1', '-q:v', '3', path.join(dir, name + '.jpg'), ...(count > 8 ? ['-map', '[dn]', '-frames:v', '1', '-q:v', '3', path.join(dir, name + '-difference.jpg')] : []),
    ...(full ? ['-map', '[f]', '-start_number', String(first), '-q:v', '3', path.join(dir, name, '%05d.jpg')] : [])]);
  if (!full) fs.rmdirSync(path.join(dir, name));
}
/** One row and one column of the picture through time: a fluid movement draws a slope, a held one draws stairs, a frozen one draws straight lines. */
async function slits(P, s, file) {
  const { g, W, H, N } = P, len = s.to - s.from + 1, rows = [0.2, 0.4, 0.6, 0.8].map(f => Math.round(H * f)), cols = [0.25, 0.5, 0.75].map(f => Math.round(W * f));
  const width = Math.min(len, 400), hgt = rows.length * W + cols.length * H + 6 * 3, im = Buffer.alloc(width * hgt, 128); let y0 = 0;
  for (const r of rows) { for (let t = 0; t < width; t++) for (let x = 0; x < W; x++) im[(y0 + x) * width + t] = g[(s.from + t) * N + r * W + x]; y0 += W + 3; }
  for (const c of cols) { for (let t = 0; t < width; t++) for (let y = 0; y < H; y++) im[(y0 + y) * width + t] = g[(s.from + t) * N + y * W + c]; y0 += H + 3; }
  const pgm = file + '.pgm'; fs.writeFileSync(pgm, Buffer.concat([Buffer.from(`P5 ${width} ${hgt} 255\n`), im]));
  await run('ffmpeg', ['-v', 'error', '-nostdin', '-y', '-i', pgm, '-vf', `scale=iw*4:ih*2:flags=neighbor`, '-q:v', '3', file]); fs.unlinkSync(pgm);
}

// ───────────────────────── all together
export async function review(film, dir, { pictures = true } = {}) {
  const t0 = Date.now(), clock = k => { if (process.env.FILM_REVIEW_CLOCK) console.error(k, Date.now() - t0); };
  const info = await probe(film), P = await readGrey(film, info); clock('read'); const { n } = P, fps = info.fps;
  const soundP = readSound(film, info), S = series(P); clock('series'); const changes = findChanges(S, n, fps), shots = []; clock('changes'); let a = 0;
  for (const c of [...changes.filter(c => c.kind !== 'slow transformation'), { from: n, to: n }]) { const from = a, to = c.from - 1; if (to - from >= 3) shots.push({ id: shots.length + 1, from, to, start: r2(from / fps), end: r2((to + 1) / fps) }); a = c.to; }
  const alerts = [];
  for (const c of changes) { c.at = r2(c.from / fps); if (c.kind === 'effect') alerts.push({ kind: 'torn-change', from: c.from, to: c.to, value: c.picturesNotAMix, limit: 2, force: 3, say: `${c.picturesNotAMix} of the ${c.length} pictures between two shots are neither one shot, nor the other, nor a mix of both` }); }
  // long shots first, each thread takes the next one left
  const left = [...shots].sort((x, y) => (y.to - y.from) - (x.to - x.from));
  await Promise.all(Array.from({ length: Math.min(PAR, 6, shots.length) }, () => new Promise((ok, ko) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { filmReview: true, P, S, info } }), next = () => { const q = left.shift(); if (q) w.postMessage(q); else w.terminate().then(ok, ko); };
    w.on('message', ({ shot, found }) => { Object.assign(shots[shot.id - 1], shot); for (const x of found) alerts.push({ ...x, shot: shot.id }); next(); });
    w.on('error', ko); next();
  })));
  clock('shots'); const [sound] = await Promise.all([soundP, tubeLook(film, info, shots)]); clock('sound and tube');
  if (sound.none) alerts.push({ kind: 'no-sound', from: 0, to: n - 1, force: 3, say: 'the film has no sound' });
  else {
    if (sound.truePeak > LIMITS.peak) alerts.push({ kind: 'sound-peak', from: 0, to: n - 1, value: sound.truePeak, limit: LIMITS.peak, force: 2, say: 'true peak over the limit' });
    if (sound.loudness < LIMITS.loud[0] || sound.loudness > LIMITS.loud[1]) alerts.push({ kind: 'sound-level', from: 0, to: n - 1, value: sound.loudness, limit: LIMITS.loud, force: 1, say: 'loudness out of range' });
    for (const q of sound.silences) if (q.to - q.from >= LIMITS.silence) alerts.push({ kind: 'silence', from: Math.round(q.from * fps), to: Math.min(n - 1, Math.round(q.to * fps)), value: r2(q.to - q.from, 1), limit: LIMITS.silence, force: 1, say: 'the sound stops' });
    const nearest = t => sound.onsets.reduce((b, o) => Math.abs(o.at - t) < Math.abs(b) ? o.at - t : b, 99);
    for (const c of changes) { const d = nearest(c.peak / fps); c.nearestSound = Math.abs(d) < 1 ? r2(d) : null; }
    for (const x of alerts) if (['jump', 'local-jump', 'dip', 'drawing-swapped'].includes(x.kind)) { const d = nearest((x.at ?? x.from) / fps); x.nearestSound = Math.abs(d) < 1 ? r2(d) : null; }
  }
  for (const x of alerts) { x.time = r2((x.at ?? x.from) / fps); x.seconds = [r2(x.from / fps), r2((x.to + 1) / fps)]; }
  alerts.sort((x, y) => x.from - y.from || y.force - x.force);
  const tubes = shots.map(s => s.tube?.lineDepthPercent).filter(x => x != null);
  const result = { film: path.basename(film), picture: { width: info.w, height: info.h, fps: r2(fps, 3), count: n, seconds: r2(n / fps) }, limits: LIMITS, changes, shots, alerts, sound, tube: { lineDepthRange: tubes.length ? [Math.min(...tubes), Math.max(...tubes)] : null } };
  fs.mkdirSync(dir, { recursive: true });
  if (pictures) {
    const sub = {}; for (const k of ['changes', 'shots', 'runs', 'moments']) { sub[k] = path.join(dir, k); fs.rmSync(sub[k], { recursive: true, force: true }); fs.mkdirSync(sub[k], { recursive: true }); }
    await label(0, fps); const jobs = [], id = s => 'shot' + String(s.id).padStart(2, '0');
    for (const [i, c] of changes.entries()) jobs.push(() => neighbours(film, info, n, Math.round((c.from + c.to) / 2) - 8, 16, sub.changes, `change${String(i + 1).padStart(2, '0')}-${two(c.from, fps)}`, false));
    for (const s of shots) {
      const L = s.to - s.from + 1, step = Math.max(1, Math.floor(L / 12));
      jobs.push(async () => run('ffmpeg', ['-v', 'error', '-nostdin', '-y', '-threads', '2', ...(s.from ? ['-ss', ((s.from - 0.25) / fps).toFixed(5)] : []), '-i', film, '-an', '-vf', `fps=${fps},trim=end_frame=${L},select='not(mod(n\\,${step}))',setpts=N/${fps}/TB,scale=480:-2${await label(s.from, fps, step)},tile=4x3:padding=4`, '-frames:v', '1', '-q:v', '3', path.join(sub.shots, `${id(s)}-overview.jpg`)]));
      jobs.push(() => slits(P, s, path.join(sub.shots, `${id(s)}-time.jpg`)));
      const at = L < 30 ? [['all', s.from]] : [['a-start', s.from], ['b-middle', s.from + (L >> 1) - 4], ['c-end', s.to - 7]];
      for (const [k, f] of at) jobs.push(() => neighbours(film, info, n, f, 8, sub.runs, `${id(s)}-${k}`, true));
    }
    // worst moments: what happens at one picture comes first, since the runs already show what lasts a whole shot; strongest first, not twice the same place
    const brief = x => /^(jump|local-jump|shake|drawing-swapped|dip)$/.test(x.kind) ? 1 : 0;
    const worst = []; for (const x of [...alerts].sort((p, q) => brief(q) - brief(p) || q.force - p.force)) {
      if (/sound|silence|torn-change/.test(x.kind)) continue;
      const c = x.at ?? (x.to - x.from > 24 ? Math.round((x.from + x.to) / 2) : x.from);
      if (worst.length < 24 && !worst.some(w => Math.abs(w.c - c) < 4)) worst.push({ c, x }); else if (x.shot) x.pictures = `runs/shot${String(x.shot).padStart(2, '0')}-*`;
    }
    for (const { c, x } of worst) { x.pictures = `moments/${two(c, fps)}-${x.kind}`; jobs.push(() => neighbours(film, info, n, c - 4, 8, sub.moments, `${two(c, fps)}-${x.kind}`, true)); }
    await pool(jobs);
  }
  result.tookSeconds = r2((Date.now() - t0) / 1000, 1);
  fs.writeFileSync(path.join(dir, 'measures.json'), JSON.stringify(result, null, 1).replace(/\[\s+((?:[-\d.]+|null)(?:,\s+(?:[-\d.]+|null))*)\s+\]/g, (_, x) => `[${x.replace(/\s+/g, ' ')}]`));
  fs.writeFileSync(path.join(dir, 'measures.txt'), readable(result));
  return result;
}
export function readable(r) {
  const o = [], p = (...x) => o.push(x.join('')), z = a => a.zone ? ` [${a.zone.name}, x ${a.zone.x.join('–')}, y ${a.zone.y.join('–')}]` : '';
  p(`${r.film}: ${r.picture.width}x${r.picture.height}, ${r.picture.fps} pictures/s, ${r.picture.count} pictures, ${r.picture.seconds} s. Measured in ${r.tookSeconds} s.`, '\nMeasures point to moments; eyes decide.\n');
  p('CHANGES OF SHOT'); for (const [i, c] of r.changes.entries()) p(`  ${i + 1}. ${c.at} s, pictures ${c.from}–${c.to} (${c.length}): ${c.kind}; pictures that are not a mix of both shots ${c.picturesNotAMix}; nearest sound ${c.nearestSound ?? 'none'}`);
  p('\nSHOTS');
  for (const s of r.shots) { const c = s.camera;
    p(`  Shot ${s.id}  ${s.start}–${s.end} s, pictures ${s.from}–${s.to}`);
    p(`    drawings: whole picture ${s.cadence.wholePicture}/s (${Math.round(s.cadence.onOnePhase * 100)} % of movement on one picture in ${s.cadence.phaseOf}); repeated pictures ${Math.round(s.cadence.repeatedPictures * 100)} %; regions ${Object.entries(s.cadence.regions).map(([k, v]) => `${Math.round(v * 100)} % at ${k}/s`).join(', ') || 'none moves'}; ${Math.round(s.cadence.motionless * 100)} % without any movement`);
    p(`    still: ${Math.round(s.still.share * 100)} % of the detail stays still 2 s or more, longest ${s.still.longest} s; detail covers ${Math.round(s.detailed * 100)} % of the picture`);
    p(`    unevenness: frozen ${s.uneven.frozenPart}, fluid ${s.uneven.fluidPart}, fastest/slowest ${s.uneven.spread}`);
    if (c) p(`    camera: pan ${c.panX}, ${c.panY} px/s, zoom ${c.zoomPercent} %/s, turn ${c.turnDegrees}°/s; speed start ${c.speedStart}, middle ${c.speedMiddle}, end ${c.speedEnd} px/s; ${Math.round(c.explainsAllBut * 100)} % of the detail moves otherwise than this one camera`);
    p(`    light: mean ${s.light.mean} (${s.light.lowest}–${s.light.highest}), bright parts ${s.light.bright}; tube lines every ${s.tube?.linePeriod} rows, depth ${s.tube?.lineDepthPercent} %, corners ${s.tube?.corners}`);
    p(`    seconds without movement, by cell (. = no detail):`); for (const l of s.still.longestGrid) p('      ', l.map(v => (v === null ? '.' : v.toFixed(1)).padStart(5)).join(''));
    p(`    drawings per second, by cell:`); for (const l of s.cadence.grid) p('      ', l.map(v => (v === null ? '.' : String(v)).padStart(4)).join('')); }
  p('\nALERTS, in order of time'); for (const a of r.alerts) p(`  ${String(a.time).padStart(7)} s  ${a.shot ? 'shot ' + a.shot : '      '}  ${a.kind} (${a.value} / limit ${a.limit}), pictures ${a.from}–${a.to}${z(a)}: ${a.say}${a.nearestSound !== undefined ? `; nearest sound ${a.nearestSound ?? 'none'}` : ''}${a.pictures ? ` → ${a.pictures}` : ''}`);
  const s = r.sound; p('\nSOUND'); if (s.none) p('  none'); else { p(`  loudness ${s.loudness} LUFS, range ${s.range} LU, true peak ${s.truePeak} dBTP`); p(`  silences: ${s.silences.map(q => `${r2(q.from)}–${r2(q.to)} s`).join(', ') || 'none'}`); p(`  sudden sounds (s): ${s.onsets.map(x => x.at).join(', ')}`); p(`  level each second (dB): ${s.perSecond.join(' ')}`); }
  return o.join('\n') + '\n';
}
if (!isMainThread && workerData?.filmReview) {
  const { P, S, info } = workerData;
  parentPort.on('message', shot => { const found = reviewShot(P, S, info, shot); parentPort.postMessage({ shot, found }); });
} else if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [film, dir] = process.argv.slice(2);
  if (!film || !dir) { console.error('node film-review.mjs <film> <folder>'); process.exit(2); }
  review(film, dir).then(r => console.log(`${r.shots.length} shots, ${r.alerts.length} alerts, ${r.tookSeconds} s → ${path.join(dir, 'measures.txt')}`), e => { console.error(e.message); process.exit(1); });
}
