/**
 * @spec docs/BACKLOG.md#O1-129 | docs/design/INTRO_STORYBOARD.md §3.2
 * @verifies docs/BACKLOG.md#O1-129 | docs/design/INTRO_STORYBOARD.md §3.2
 */
// Small synthetic films, each with ONE known fault, and one clean film. Run: node --test tests/film-review/test-film-review.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { review } from '../../scripts/film-review.mjs';

const W = 480, H = 360, FPS = 24; let dir;
before(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'film-review-')); });
after(() => fs.rmSync(dir, { recursive: true, force: true }));

/** A painted-looking sheet: soft noise of several sizes, repeated at its edges. */
function sheet(seed, size = 512) {
  let s = seed; const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff), out = new Float32Array(size * size);
  for (const [cell, amp] of [[128, 60], [64, 45], [32, 35], [16, 18]]) {
    const n = size / cell, g = Float32Array.from({ length: n * n }, () => rnd() - 0.5);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x / cell, v = y / cell, i = u | 0, j = v | 0, f = (u - i) ** 2 * (3 - 2 * (u - i)), h = (v - j) ** 2 * (3 - 2 * (v - j)), q = (a, b) => g[(b % n) * n + (a % n)];
      out[y * size + x] += amp * ((q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - h) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * h);
    }
  }
  return { size, at(x, y) { const m = size - 1, i = Math.floor(x), j = Math.floor(y), f = x - i, h = y - j, p = (a, b) => out[(b & m) * size + (a & m)]; return (p(i, j) * (1 - f) + p(i + 1, j) * f) * (1 - h) + (p(i, j + 1) * (1 - f) + p(i + 1, j + 1) * f) * h; } };
}
const A = sheet(7), B = sheet(99), C = sheet(1234);
let g = 42; const grain = k => { g = (g * 1664525 + 1013904223) >>> 0; return ((g >>> 8) / 16777216 - 0.5) * k; };

/** One picture: a far sheet, and a nearer one below the horizon that moves faster; tube lines and grain over them, new at each picture. */
function picture(t, o = {}) {
  const buf = Buffer.alloc(W * H), far = o.far ?? A, near = o.near ?? B, tf = (o.farTime ?? (x => x))(t), tn = (o.nearTime ?? (x => x))(t), dx = o.shift?.(t) ?? 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ground = y > H * 0.55 + 14 * Math.sin((x + tn * 2.6) / 40);
    let v = ground ? (o.night ? 165 : 105) + near.at(x + tn * 2.6 + dx, y + tn * 0.5) : (o.night ? 60 : 135) + far.at(x + tf * 1.3 + dx, y + tf * 0.3);
    if (o.over) v = o.over(x, y, t, v);
    buf[y * W + x] = Math.max(0, Math.min(255, v * (y % 3 ? 1 : 0.94) + grain(o.grain ?? 14)));
  }
  return buf;
}
async function film(name, count, draw) {
  const file = path.join(dir, name + '.mp4');
  const p = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-', '-f', 'lavfi', '-i', `sine=frequency=220:sample_rate=48000:duration=${count / FPS}`, '-af', 'volume=6dB', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, ko) => p.on('close', c => c ? ko(new Error('ffmpeg ' + c)) : ok()));
  for (let t = 0; t < count; t++) if (!p.stdin.write(draw(t))) await new Promise(r => p.stdin.once('drain', r));
  p.stdin.end(); await done; return file;
}
const kinds = r => [...new Set(r.alerts.map(a => a.kind))].sort();
const look = async (name, n, draw) => review(await film(name, n, draw), path.join(dir, name), { pictures: false });
const has = (r, kind) => { const a = r.alerts.find(x => x.kind === kind); assert.ok(a, `${kind} not found, got: ${JSON.stringify(r.alerts)}`); return a; };

test('a clean film passes: all moves at 24, near faster than far, clean cut, grain and lines over it', async () => {
  const r = await look('clean', 144, t => t < 72 ? picture(t) : picture(t, { far: C, near: A }));
  assert.deepEqual(r.alerts, [], JSON.stringify(r.alerts, null, 1));
  assert.deepEqual(r.changes.map(c => [c.from, c.kind]), [[72, 'clean cut']]);
  assert.equal(r.shots.length, 2); for (const s of r.shots) { assert.equal(s.cadence.wholePicture, 24); assert.ok(s.still.share < 0.05); }
});
test('slow but fluid movement is not taken for a held one, nor for a still one', async () => {
  const r = await look('slow', 96, t => picture(t, { farTime: x => x / 4, nearTime: x => x / 4 }));
  assert.deepEqual(r.alerts, [], JSON.stringify(r.alerts, null, 1));
});
test('a whole film drawn 8 times a second under fresh grain', async () => {
  const held = t => Math.floor(t / 3) * 3, r = await look('held', 96, t => picture(t, { farTime: held, nearTime: held }));
  assert.equal(has(r, 'held-pictures').value, 8); assert.deepEqual(kinds(r), ['held-pictures']);
});
test('a region drawn 8 times a second behind another at 24', async () => {
  const r = await look('region', 96, t => picture(t, { farTime: x => Math.floor(x / 3) * 3 })), a = has(r, 'region-cadence');
  assert.equal(a.value, 8); assert.ok(a.zone.y[0] < 0.2 && a.zone.y[1] < 0.75, JSON.stringify(a.zone));
  assert.equal(r.shots[0].cadence.grid[1][8], 8); assert.equal(r.shots[0].cadence.grid.at(-1)[8], 24);
});
test('a movement that goes by fits and starts, without a regular rhythm', async () => {
  const still = [0, 1, 1, 3, 4, 4, 6, 7, 7, 7, 10], step = x => Math.floor(x / 11) * 11 + still[x % 11], r = await look('jerky', 96, t => picture(t, { farTime: step, nearTime: step }));
  has(r, 'uneven-steps');
});
test('a single board that slides: no depth, no life of its own', async () => {
  const r = await look('board', 96, t => picture(0, { over: (x, y) => 120 + A.at(x + t * 1.5, y + t * 0.4) }));
  has(r, 'one-board');
});
test('a jump of the whole picture, at the exact picture', async () => {
  const r = await look('jump', 96, t => picture(t, { shift: x => x >= 50 ? 16 : 0 }));
  assert.equal(has(r, 'jump').from, 50); assert.deepEqual(kinds(r), ['jump']);
});
test('a shake: the whole picture goes and comes back', async () => {
  const r = await look('shake', 96, t => picture(t, { farTime: x => x / 4, nearTime: x => x / 4, shift: x => x >= 40 && x < 46 && x % 2 ? 7 : 0 }));
  const a = has(r, 'shake'); assert.ok(a.from >= 39 && a.to <= 47, JSON.stringify(a));
});
test('a frozen area in a moving picture, under grain', async () => {
  const r = await look('frozen', 96, t => picture(t, { over: (x, y, u, v) => x > 300 && y < 150 ? 135 + C.at(x, y) : v })), a = has(r, 'frozen-area');
  assert.ok(a.value > 3.5 && a.zone.x[0] > 0.5 && a.zone.y[1] < 0.6, JSON.stringify(a)); assert.deepEqual(kinds(r), ['frozen-area']);
});
test('a fluid object over a frozen picture', async () => {
  const r = await look('pasted', 96, t => picture(t, { farTime: () => 0, nearTime: () => 0, over: (x, y, u, v) => { const X = x - 60 - u * 3.2, Y = y - 130; return Math.abs(X) < 45 && Math.abs(Y) < 30 ? 90 + 2 * C.at(X + 200, Y + 200) : v; } }));
  has(r, 'fluid-on-frozen'); has(r, 'frozen-area');
});
test('a torn change of shot, and a plain dissolve told from it', async () => {
  const one = t => picture(t), other = t => picture(t, { far: C, near: A, night: true }), at = 48, len = 10;
  const mix = f => t => t < at ? one(t) : t >= at + len ? other(t) : f(one(t), other(t), (t - at + 1) / (len + 1), t);
  const torn = await look('torn', 110, mix((a, b, k, t) => { const o = Buffer.alloc(W * H); for (let y = 0; y < H; y++) { const sl = ((y >> 4) * 73 + t * 31) % 97, d = (sl - 48) * 2; for (let x = 0; x < W; x++) o[y * W + x] = sl % 7 === 0 ? 245 : (sl / 97 < k ? b : a)[y * W + ((x + d + W) % W)]; } return o; }));
  const c = has(torn, 'torn-change'); assert.ok(Math.abs(c.from - at) <= 2, JSON.stringify(c)); assert.equal(torn.shots.length, 2);
  const soft = await look('soft', 110, mix((a, b, k) => Buffer.from(a.map((v, i) => v * (1 - k) + b[i] * k))));
  assert.deepEqual(soft.changes.map(x => x.kind), ['dissolve']); assert.deepEqual(soft.alerts, []);
});
test('the command writes measures and pictures to look at', async () => {
  const f = await film('cli', 60, t => t < 30 ? picture(t) : picture(t, { far: C, near: A })), out = path.join(dir, 'cli');
  execFileSync(process.execPath, [fileURLToPath(new URL('../../scripts/film-review.mjs', import.meta.url)), f, out]);
  const r = JSON.parse(fs.readFileSync(path.join(out, 'measures.json'))); assert.equal(r.changes.length, 1);
  assert.match(fs.readFileSync(path.join(out, 'measures.txt'), 'utf8'), /CHANGES OF SHOT[\s\S]*SHOTS[\s\S]*ALERTS[\s\S]*SOUND/);
  assert.ok(fs.readdirSync(path.join(out, 'changes')).some(x => /^change01.*\.jpg$/.test(x)));
  assert.equal(fs.readdirSync(path.join(out, 'runs', 'shot01-a-start')).length, 8); assert.ok(fs.existsSync(path.join(out, 'shots', 'shot02-time.jpg')));
});
test('a jump inside a held film is cut out to be looked at, not hidden behind the held pictures', async () => {
  const held = t => Math.floor(t / 3) * 3 / 4, f = await film('heldjump', 96, t => picture(t, { farTime: held, nearTime: held, shift: x => x >= 51 ? 16 : 0 })), out = path.join(dir, 'heldjump');
  const r = await review(f, out), a = has(r, 'jump');
  assert.equal(a.from, 51); assert.match(a.pictures, /^moments\//); assert.ok(fs.existsSync(path.join(out, `${a.pictures}.jpg`)));
});
