/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/ANIMATION.md §19 */
/** @spec docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
// workYards.ts
import * as T from 'three';
import type { Site } from './streetTypes';

type Batch = { mesh: T.InstancedMesh; n: number; base: number };
type Yard = {
  x: number;
  z: number;
  dir: number;
  rate: number;
  offset: number;
  warm: boolean;
};
type Step = {
  from: number;
  to: number;
  next: number;
  rest: number;
  second: boolean;
  haul: number;
  back: number;
  len: number;
};
type Cue = {
  s: number;
  h: number;
  grip: number;
  sway: number;
  load: number;
  loadH: number;
  loadSway: number;
  rest: number;
  carried: number;
};

// Phase durations in seconds at full activity. Loaded moves are slower than empty ones.
const LOWER = 0.9,
  GRIP = 0.5,
  HOIST = 1.4,
  SET = 1.3,
  FREE = 0.4,
  RISE = 0.8,
  HAUL = 1.5,
  BACK = 0.95;
const step = (from: number, to: number, next: number, rest: number, second: boolean): Step => {
  const haul = Math.abs(to - from) * HAUL,
    back = Math.abs(next - to) * BACK;
  return {
    from,
    to,
    next,
    rest,
    second,
    haul,
    back,
    len: LOWER + GRIP + HOIST + haul + SET + FREE + RISE + back,
  };
};
// Two loads shuffle over three stations (-1, 0, 1), so nothing ever spawns or vanishes.
// After three steps the occupancy repeats with the loads swapped; after six it is identical.
const S0 = step(0, 1, -1, -1, true),
  S1 = step(-1, 0, 1, 1, false),
  S2 = step(1, -1, 0, 0, true);
const LOOP = S0.len + S1.len + S2.len;

const ease = (v: number): number => {
  const u = v <= 0 ? 0 : v >= 1 ? 1 : v;
  return u * u * u * (u * (u * 6 - 15) + 10);
};
const surge = (v: number): number => (v <= 0 || v >= 1 ? 0 : 60 * v * (1 - 3 * v + 2 * v * v)); // ease''
const noise = (seed: number, id: number, salt: number): number => {
  let h = Math.imul(seed ^ Math.imul(id + 1, 0x9e3779b1), 0x85ebca6b) ^ Math.imul(salt, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};

function choreograph(time: number, c: Cue): void {
  let t = time % (LOOP * 2);
  const swapped = t >= LOOP;
  if (swapped) t -= LOOP;
  let p = S0;
  if (t >= p.len) {
    t -= p.len;
    p = S1;
    if (t >= p.len) {
      t -= p.len;
      p = S2;
    }
  }
  const up = LOWER + GRIP,
    go = up + HOIST,
    set = go + p.haul,
    free = set + SET,
    rise = free + FREE,
    back = rise + RISE;
  const a = (t - go) / p.haul,
    b = (t - back) / p.back;
  const held = t >= LOWER && t <= rise; // lift is exactly 0 at both ends of this window
  c.load = p.from + (p.to - p.from) * ease(a);
  c.s = c.load + (p.next - p.to) * ease(b);
  c.h = 1 - ease(t / LOWER) + ease((t - up) / HOIST) - ease((t - set) / SET) + ease((t - rise) / RISE);
  c.grip = ease((t - LOWER) / GRIP) - ease((t - free) / FREE);
  c.sway = -(
    ((p.to - p.from) * surge(a)) / (p.haul * p.haul) +
    ((p.next - p.to) * surge(b)) / (p.back * p.back)
  );
  c.loadH = held ? c.h : 0;
  c.loadSway = held ? c.sway : 0;
  c.rest = p.rest;
  c.carried = swapped === p.second ? 0 : 1;
}

export function workYards(
  sites: readonly Site[],
  seed: number,
): { root: T.Group; tick(seconds: number, still: boolean): void } {
  const root = new T.Group();
  root.name = 'work-yards';
  const yards: Yard[] = [];
  for (const { id, x, z, use, load, drawOff } of sites) {
    // A building under works has its own crane and digger: works/machinery.ts.
    if (drawOff || use !== 'industry' || !(load > 0)) continue;
    yards.push({
      x,
      z,
      dir: noise(seed, id, 1) < 0.5 ? -1 : 1,
      warm: noise(seed, id, 2) < 0.5,
      rate: (0.4 + 0.6 * Math.min(1, load)) * (0.94 + 0.12 * noise(seed, id, 3)),
      offset: noise(seed, id, 4) * LOOP * 2,
    });
  }
  if (yards.length === 0) return { root, tick() {} };

  const batch = (geo: T.BufferGeometry, mat: T.Material, perYard: number, shadow: boolean): Batch => {
    const mesh = new T.InstancedMesh(geo, mat, yards.length * perYard);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false; // instances move, so a cached bounding sphere would go stale
    mesh.castShadow = mesh.receiveShadow = shadow;
    root.add(mesh);
    return { mesh, n: 0, base: 0 };
  };
  const boxes = batch(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshStandardMaterial({ roughness: 0.52, metalness: 0.25 }),
    24,
    true,
  );
  const beams = batch(
    new T.CylinderGeometry(0.5, 0.5, 1, 10),
    new T.MeshStandardMaterial({ roughness: 0.34, metalness: 0.55 }),
    18,
    true,
  );
  const lamps = batch(
    new T.SphereGeometry(0.5, 12, 8),
    new T.MeshStandardMaterial({ roughness: 0.4, emissive: '#ff9a2e', emissiveIntensity: 1.1 }),
    3,
    false,
  );
  const ochre = new T.Color('#d2902c'),
    graphite = new T.Color('#353b41'),
    steel = new T.Color('#a3abb0');
  const concrete = new T.Color('#8b8983'),
    amber = new T.Color('#ffb04a'),
    teal = new T.Color('#2f6f73');
  const oxide = new T.Color('#9a4633'),
    slate = new T.Color('#4d6783'),
    cream = new T.Color('#c9c0a9');

  const m = new T.Matrix4();
  let painting = true;
  const emit = (b: Batch, color: T.Color): void => {
    b.mesh.setMatrixAt(b.n, m);
    if (painting) b.mesh.setColorAt(b.n, color);
    b.n++;
  };
  const box = (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    color: T.Color,
    yaw = 0,
  ): void => {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    m.set(c * sx, 0, s * sz, x, 0, sy, 0, y, -s * sx, 0, c * sz, z, 0, 0, 0, 1);
    emit(boxes, color);
  };
  const lamp = (x: number, y: number, z: number, d: number): void => {
    m.set(d, 0, 0, x, 0, d, 0, y, 0, 0, d, z, 0, 0, 0, 1);
    emit(lamps, amber);
  };
  // Local Y runs a -> b, local Z stays horizontal; w is thickness in the vertical plane, d is lateral.
  const span = (
    b: Batch,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    w: number,
    d: number,
    color: T.Color,
  ): void => {
    const dx = bx - ax,
      dy = by - ay,
      dz = bz - az;
    const len = Math.max(1e-6, Math.sqrt(dx * dx + dy * dy + dz * dz)),
      flat = Math.sqrt(dx * dx + dz * dz);
    const sx = flat > 1e-6 ? -dz / flat : 0,
      sz = flat > 1e-6 ? dx / flat : 1,
      k = w / len;
    m.set(
      dy * sz * k,
      dx,
      sx * d,
      (ax + bx) / 2,
      (dz * sx - dx * sz) * k,
      dy,
      0,
      (ay + by) / 2,
      -dy * sx * k,
      dz,
      sz * d,
      (az + bz) / 2,
      0,
      0,
      0,
      1,
    );
    emit(b, color);
  };

  const buildGantry = (y: Yard): void => {
    box(y.x, 0.04225, y.z + 0.43225, 0.6, 0.0805, 0.0245, concrete); // ledge, z .420 to .4445
    for (let i = -1; i <= 1; i++) box(y.x + i * 0.2, 0.08325, y.z + 0.425, 0.07, 0.0065, 0.021, graphite);
    for (let r = -1; r <= 1; r += 2) {
      const z = y.z + 0.425 + r * 0.0155;
      box(y.x, 0.203, z, 0.536, 0.01, 0.007, ochre);
      for (let e = -1; e <= 1; e += 2) {
        box(y.x + e * 0.262, 0.139, z, 0.012, 0.118, 0.007, ochre);
        span(beams, y.x + e * 0.258, 0.15, z, y.x + e * 0.215, 0.199, z, 0.005, 0.005, steel);
      }
      box(y.x + r * 0.262, 0.203, y.z + 0.425, 0.01, 0.008, 0.026, graphite);
      lamp(y.x + r * 0.262, 0.2125, y.z + 0.438, 0.009);
    }
  };
  const q: Cue = { s: 0, h: 0, grip: 0, sway: 0, load: 0, loadH: 0, loadSway: 0, rest: 0, carried: 0 };
  const poseGantry = (y: Yard): void => {
    const x = y.x + q.s * y.dir * 0.2,
      hx = x + q.sway * y.dir * 0.001,
      z = y.z + 0.425;
    const top = 0.1125 + 0.05 * q.h,
      press = 1 - ease(q.h / 0.15);
    const spring = 0.013 - 0.006 * press + 0.003 * q.grip * (1 - press),
      head = top + 0.01 + spring;
    box(x, 0.217, z, 0.05, 0.016, 0.034, ochre);
    box(x + 0.015 * y.dir, 0.23, z, 0.014, 0.01, 0.02, graphite);
    span(beams, x, 0.229, z - 0.012, x, 0.229, z + 0.012, 0.012, 0.012, steel);
    lamp(x - 0.017 * y.dir, 0.2295, z + 0.008, 0.01);
    box(hx, head, z, 0.026, 0.008, 0.02, graphite);
    box(hx, top + 0.003, z, 0.076, 0.006, 0.018, ochre);
    for (let e = -1; e <= 1; e += 2) {
      span(beams, x + e * 0.009, 0.21, z, hx + e * 0.009, head + 0.003, z, 0.003, 0.003, steel);
      box(hx + e * (0.0355 + 0.004 * (1 - q.grip)), top - 0.005, z, 0.005, 0.014, 0.018, graphite);
    }
    for (let i = 0; i < 3; i++) {
      // spring coils close up on contact and stretch under load
      const cy = top + 0.006 + (spring * (i + 0.5)) / 3;
      span(beams, hx, cy - 0.00125, z, hx, cy + 0.00125, z, 0.012, 0.012, steel);
    }
    for (let id = 0; id < 2; id++) {
      const live = id === q.carried,
        cy = 0.0995 + (live ? 0.05 * q.loadH : 0);
      const cx = y.x + (live ? q.load * 0.2 + q.loadSway * 0.001 : q.rest * 0.2) * y.dir;
      box(cx, cy, z, 0.062, 0.026, 0.021, id === 0 ? (y.warm ? oxide : teal) : y.warm ? cream : slate);
      for (let e = -1; e <= 1; e += 2) box(cx + e * 0.03, cy, z, 0.005, 0.0268, 0.0222, graphite);
    }
  };

  const batches: readonly Batch[] = [boxes, beams, lamps];
  let clock = 0,
    last = 0;
  const pose = (): void => {
    boxes.n = boxes.base;
    beams.n = beams.base;
    lamps.n = lamps.base;
    for (let i = 0; i < yards.length; i++) {
      const y = yards[i];
      if (!y) continue;
      choreograph(clock * y.rate + y.offset, q);
      poseGantry(y);
    }
    boxes.mesh.instanceMatrix.needsUpdate =
      beams.mesh.instanceMatrix.needsUpdate =
      lamps.mesh.instanceMatrix.needsUpdate =
        true;
  };
  for (const y of yards) buildGantry(y);
  for (const b of batches) b.base = b.n; // static instances come first and are never rewritten
  pose();
  for (const b of batches) b.mesh.count = b.n;
  painting = false;

  return {
    root,
    tick(seconds, still) {
      if (!Number.isFinite(seconds)) return;
      const dt = Math.max(0, seconds - last);
      last = seconds;
      if (still || dt === 0) return; // held time is discarded, so motion resumes from the same pose
      clock += dt;
      pose();
    },
  };
}
