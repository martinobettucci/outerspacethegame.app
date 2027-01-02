/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { paintSurface } from './surfaces';
import type { Lane, Point, RoadMap } from './streetTypes';

// Assumptions, since RoadMap carries no site data:
//  - a cell counts as enclosed when all four of its edges are lanes; any other side is "outer" and gets supports
//  - service bays are chosen deterministically from the seed, always on an enclosed side
// Everything on the deck is flush (<= .0024 above y=.024) and inside the .110 footprint; only soft halos spill over.
type V = readonly [number, number, number];
type Frame = Point & { dx: number; dz: number };
type Hub = Point & { arms: number; outer: boolean };
type Light = Point & { size: number; offset: number; pulses: number; wave: number }; // pulses 0 = fixed warm lamp

const DECK = 0.024,
  BED = 0.018,
  INLAY = 0.0246,
  PAINT = 0.0252; // separate layers, so no coplanar overlaps
const HALF = 0.055,
  SLAB = 0.043,
  PLATE = 0.048,
  EDGE = 0.0515,
  GAP = 0.0015,
  PANEL = 0.2225;
const ASPHALT_REPEAT = 15.75; // repeats per world unit, about 3.5 per slab
const SPEED = 0.6,
  SPACING = 2.5,
  STUDS = 6; // world units/s, target units per pulse, studs per unit lane
const SIDES: readonly number[] = [-1, 1];
const ARMS: readonly V[] = [
  [1, 1, 0],
  [2, -1, 0],
  [4, 0, 1],
  [8, 0, -1],
]; // bit, dx, dz
const UP: V = [0, 1, 0];

const clamp01 = (v: number): number => (v > 0 ? Math.min(v, 1) : 0); // NaN -> 0
const key = (x: number, z: number): string => `${Math.round(x * 1000)},${Math.round(z * 1000)}`;
const degree = (arms: number): number => ARMS.filter(([bit]) => (arms & bit) !== 0).length;
const straight = (arms: number): boolean => arms === 3 || arms === 12;

/** Local s runs along travel, l to its right: right = d x up = (-dz, dx). */
const place = (f: Frame, s: number, l: number): Point => ({
  x: f.x + f.dx * s - f.dz * l,
  z: f.z + f.dz * s + f.dx * l,
});
const heading = (a: Point, b: Point): Frame => ({
  x: a.x,
  z: a.z,
  dx: Math.sign(Math.round(b.x - a.x)),
  dz: Math.sign(Math.round(b.z - a.z)),
});

function batch() {
  const pos: number[] = [],
    nor: number[] = [],
    col: number[] = [],
    idx: number[] = [];
  const quad = (a: V, b: V, c: V, d: V, n: V, tint: T.Color, shade: number): void => {
    const i = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d);
    for (let k = 0; k < 4; k++) {
      nor.push(...n);
      col.push(tint.r * shade, tint.g * shade, tint.b * shade);
    }
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  return {
    /** Axis-aligned block; the never-visible bottom face is omitted. */
    slab(
      f: Frame,
      s0: number,
      s1: number,
      l0: number,
      l1: number,
      y0: number,
      y1: number,
      tint: T.Color,
      shade = 1,
    ): void {
      const p = place(f, s0, l0),
        q = place(f, s1, l1);
      const x0 = Math.min(p.x, q.x),
        x1 = Math.max(p.x, q.x),
        z0 = Math.min(p.z, q.z),
        z1 = Math.max(p.z, q.z);
      quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], UP, tint, shade);
      quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], tint, shade);
      quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], tint, shade);
      quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], tint, shade);
      quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], tint, shade);
    },
    /** Flat parallelogram, s0<s1 and l0<l1; skew shifts the l1 edge along s. */
    decal(
      f: Frame,
      s0: number,
      s1: number,
      l0: number,
      l1: number,
      y: number,
      tint: T.Color,
      shade = 1,
      skew = 0,
    ): void {
      const a = place(f, s0, l0),
        b = place(f, s0 + skew, l1),
        c = place(f, s1 + skew, l1),
        d = place(f, s1, l0);
      quad([a.x, y, a.z], [b.x, y, b.z], [c.x, y, c.z], [d.x, y, d.z], UP, tint, shade);
    },
    build(tiled = false): T.BufferGeometry {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      if (tiled) {
        // Use the same coordinates on straight runs, side streets and hubs.
        // Project the vertical lips of slabs onto their own plane.
        const uv = new Float32Array((pos.length / 3) * 2);
        for (let i = 0, j = 0; i < pos.length; i += 3) {
          uv[j++] = (nor[i] ? pos[i + 2]! : pos[i]!) * ASPHALT_REPEAT;
          uv[j++] = (nor[i + 1] ? -pos[i + 2]! : pos[i + 1]!) * ASPHALT_REPEAT;
        }
        g.setAttribute('uv', new T.BufferAttribute(uv, 2));
      }
      g.setIndex(idx);
      return g;
    },
  };
}

export function boulevards(
  roads: RoadMap,
  seed: number,
): { root: T.Group; tick(seconds: number, activity: number, fog?: number): void } {
  const root = new T.Group();
  root.name = 'boulevards';
  if (roads.lanes.length === 0) return { root, tick: () => undefined };

  const bed = new T.Color('#11151a'),
    asphalt = new T.Color('#3a4048'),
    plate = new T.Color('#535b64');
  const burnish = new T.Color('#343b41'),
    steel = new T.Color('#2a3037'),
    ochre = new T.Color('#a87434');
  const pale = new T.Color('#c9d3d6'),
    warm = new T.Color('#ffb45e'),
    ice = new T.Color('#a9dcff');
  const solid = batch(),
    paving = batch(),
    paint = batch(),
    lights: Light[] = [];

  // Position-based hash: a street keeps its wear when the city around it grows or lanes are reordered.
  const hash = (x: number, z: number, k: number): number => {
    let n =
      Math.imul(Math.round(x * 2), 374761393) ^
      Math.imul(Math.round(z * 2), 668265263) ^
      Math.imul(k + 1, 1274126177) ^
      Math.imul(seed, 1597334677);
    n = Math.imul(n ^ (n >>> 13), 1103515245);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const lamp = (f: Frame, s: number, l: number, size: number): void => {
    lights.push({ ...place(f, s, l), size, offset: hash(f.x, f.z, 40) * Math.PI * 2, pulses: 0, wave: 1 });
  };

  const lanes = new Map<string, Lane>(),
    hubs = new Map<string, Hub>();
  const hub = (p: Point): Hub => {
    const id = key(p.x, p.z),
      found = hubs.get(id);
    if (found) return found;
    const made: Hub = { x: p.x, z: p.z, arms: 0, outer: false };
    hubs.set(id, made);
    return made;
  };
  const join = (a: Point, b: Point): void => {
    const f = heading(a, b);
    for (const [bit, dx, dz] of ARMS) if (dx === f.dx && dz === f.dz) hub(a).arms |= bit;
  };
  for (const lane of roads.lanes) {
    lanes.set(key((lane.from.x + lane.to.x) / 2, (lane.from.z + lane.to.z) / 2), lane);
    join(lane.from, lane.to);
    join(lane.to, lane.from);
  }
  const enclosed = (c: Point): boolean =>
    ARMS.every(([, dx, dz]) => lanes.has(key(c.x + dx / 2, c.z + dz / 2)));

  for (const { from, to } of lanes.values()) {
    const flip = from.x + from.z > to.x + to.z,
      a = flip ? to : from,
      b = flip ? from : to;
    const f = heading(a, b),
      mid = place(f, 0.5, 0),
      ha = hub(a),
      hb = hub(b);
    const rnd = (k: number): number => hash(mid.x, mid.z, k);
    const rightOuter = !enclosed(place(f, 0.5, 0.5));
    const bay = rnd(9) < 0.24 ? (rightOuter ? -1 : 1) : 0;

    solid.slab(f, 0.053, 0.947, -0.053, 0.053, 0, BED, bed); // dark bed shows through as drains and section breaks
    for (let p = 0; p < 4; p++) {
      const s0 = HALF + p * PANEL + GAP,
        s1 = HALF + (p + 1) * PANEL - GAP;
      paving.slab(f, s0, s1, -SLAB, SLAB, BED, DECK, asphalt, 0.9 + rnd(p) * 0.16);
      for (const side of SIDES) {
        const n = 10 + p * 2 + (side > 0 ? 1 : 0),
          c = side * 0.0275,
          scuff = s0 + 0.02 + rnd(n) * 0.09;
        // Tyre tracks darken the same grain. Paint and safety symbols stay separate.
        paving.decal(f, s0 + 0.014, s1 - 0.014, c - 0.008, c + 0.008, INLAY, burnish, 0.93 + rnd(n) * 0.17);
        if (rnd(n + 10) < 0.35)
          paint.decal(
            f,
            scuff,
            scuff + 0.06,
            side * 0.04 - 0.0012,
            side * 0.04 + 0.0012,
            INLAY,
            plate,
            1.1,
          );
        for (let h = 0; h < 2; h++) {
          const q = p * 2 + h,
            e0 = HALF + (q * PANEL) / 2 + GAP,
            e1 = HALF + ((q + 1) * PANEL) / 2 - GAP;
          const service = side === bay && (q === 3 || q === 4);
          solid.slab(
            f,
            e0,
            e1,
            side * PLATE,
            side * HALF,
            BED,
            DECK,
            service ? ochre : plate,
            0.86 + rnd(n + 20 + h * 8) * 0.2,
          );
        }
      }
    }
    if (bay !== 0) for (const e of SIDES) lamp(f, 0.5 + e * 0.028, bay * EDGE, 0.006);

    // The 1/9 pitch clears every section break and stays continuous through straight hubs.
    for (let k = 1; k <= 8; k++) {
      if ((k === 1 && degree(ha.arms) > 2) || (k === 8 && degree(hb.arms) > 2)) continue;
      paint.decal(f, k / 9 - 0.025, k / 9 + 0.025, -0.0024, 0.0024, PAINT, pale, 0.74 + rnd(60 + k) * 0.2);
    }
    for (const [g, end] of [
      [f, hb],
      [heading(b, a), ha],
    ] satisfies [Frame, Hub][]) {
      // each travel direction
      if (!straight(end.arms))
        for (const s of [0.763, 0.785]) {
          paint.decal(g, s, s + 0.007, 0.0165, 0.0275, PAINT, pale, 0.62, 0.012);
          paint.decal(g, s + 0.012, s + 0.019, 0.0275, 0.0385, PAINT, pale, 0.62, -0.012);
        }
      if (degree(end.arms) > 2) {
        paint.decal(g, 0.861, 0.867, 0.006, 0.04, PAINT, pale, 0.7);
        for (let j = -2; j <= 2; j++)
          paint.decal(g, 0.885, 0.925, j * 0.017 - 0.0045, j * 0.017 + 0.0045, PAINT, pale, 0.8);
      }
    }
    for (const side of SIDES)
      if (!enclosed(place(f, 0.5, side * 0.5))) {
        ha.outer = hb.outer = true;
        solid.slab(f, 0.04, 0.96, side * 0.034, side * 0.05, -0.028, 0.003, steel);
        for (const s of [0.28, 0.72])
          solid.slab(f, s - 0.018, s + 0.018, side * 0.038, side * 0.0475, -0.06, 0.003, steel, 0.8);
      }
  }

  for (const h of hubs.values()) {
    const f: Frame = { x: h.x, z: h.z, dx: 1, dz: 0 },
      shade = 0.96 + hash(h.x, h.z, 1) * 0.14;
    solid.slab(f, -0.053, 0.053, -0.053, 0.053, 0, BED, bed);
    paving.slab(f, -SLAB, SLAB, -SLAB, SLAB, BED, DECK, asphalt, shade);
    if (h.outer) solid.slab(f, -0.045, 0.045, -0.045, 0.045, -0.1, 0.003, steel, 0.9);
    for (const [bit, dx, dz] of ARMS) {
      const g: Frame = { x: h.x, z: h.z, dx, dz };
      if (h.arms & bit) paving.slab(g, SLAB, HALF - GAP, -SLAB, SLAB, BED, DECK, asphalt, shade);
      else solid.slab(g, PLATE, HALF, -PLATE + GAP, PLATE - GAP, BED, DECK, plate, 0.95);
    }
    for (const sx of SIDES)
      for (const sz of SIDES) {
        solid.slab(f, sx * PLATE, sx * HALF, sz * PLATE, sz * HALF, BED, DECK, plate, 0.8);
        if (degree(h.arms) > 2) lamp(f, sx * EDGE, sz * EDGE, 0.007);
      }
    if (straight(h.arms)) paint.decal(f, -0.025, 0.025, -0.0024, 0.0024, PAINT, pale, 0.8, 0);
    else if (degree(h.arms) <= 2) {
      // the outside of a turn is traced by three lamps
      const sx = h.arms & 1 ? -1 : 1,
        sz = h.arms & 4 ? -1 : 1;
      lamp(f, sx * EDGE, sz * EDGE, 0.007);
      lamp(f, sx * EDGE, 0, 0.006);
      lamp(f, 0, sz * EDGE, 0.006);
    }
  }

  // Fixed studs on the right shoulder of each loop; a whole number of pulses makes the chase seamless.
  const seen = new Set<string>();
  for (const loop of roads.loops) {
    const legs = loop.map((p, i) => ({ p, q: loop[(i + 1) % loop.length] ?? p }));
    const span = (p: Point, q: Point): number => Math.round(Math.abs(q.x - p.x) + Math.abs(q.z - p.z));
    const length = legs.reduce((sum, { p, q }) => sum + span(p, q), 0);
    const pulses = Math.max(1, Math.round(length / SPACING)),
      wave = length / pulses;
    let run = 0;
    for (const { p, q } of legs) {
      const f = heading(p, q),
        units = span(p, q);
      for (let j = 0; j < units; j++) {
        const m = place(f, j + 0.5, 0),
          id = key(m.x, m.z),
          directed = `${id}:${f.dx},${f.dz}`;
        if (!lanes.has(id) || seen.has(directed)) continue;
        seen.add(directed);
        for (let k = 0; k < STUDS; k++) {
          const s = j + (k + 0.5) / STUDS;
          lights.push({ ...place(f, s, EDGE), size: 0.005, offset: (run + s) / wave, pulses, wave });
        }
      }
      run += units;
    }
  }

  const deck = new T.Mesh(
    solid.build(),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0.42 }),
  );
  const surface = new T.Mesh(paving.build(true), new T.MeshStandardMaterial({ vertexColors: true }));
  paintSurface(surface, 'road-asphalt');
  surface.receiveShadow = true;
  const marks = new T.Mesh(
    paint.build(),
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.76,
      metalness: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  deck.receiveShadow = marks.receiveShadow = true;

  const disc = new T.CircleGeometry(0.5, 8).rotateX(-Math.PI / 2).translate(0, 0.0018, 0);
  const glow = new T.CircleGeometry(4, 20).rotateX(-Math.PI / 2).translate(0, 0.0024, 0);
  const fade = new T.Float32BufferAttribute(new Float32Array(glow.getAttribute('position').count * 3), 3);
  glow.setAttribute('color', fade.setXYZ(0, 0.38, 0.38, 0.38)); // bright centre, black rim: additive radial falloff
  const lens = new T.InstancedMesh(disc, new T.MeshBasicMaterial({ toneMapped: false }), lights.length);
  const halo = new T.InstancedMesh(
    glow,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    }),
    lights.length,
  );
  const matrix = new T.Matrix4();
  lights.forEach((l, i) =>
    lens.setMatrixAt(i, matrix.makeScale(l.size, 1, l.size).setPosition(l.x, DECK, l.z)),
  );
  const color = new T.InstancedBufferAttribute(new Float32Array(lights.length * 3), 3).setUsage(
    T.DynamicDrawUsage,
  );
  halo.instanceMatrix = lens.instanceMatrix; // lens and halo share both instance buffers: one write, one upload
  lens.instanceColor = halo.instanceColor = color;
  lens.frustumCulled = halo.frustumCulled = false;
  root.add(deck, surface, marks, lens, halo);

  const shift = hash(0, 0, 77);
  // The number of lit pulses follows activity; each pulse fades in at its own evenly spread threshold.
  const gain = (k: number, n: number, act: number): number =>
    clamp01((act * 1.2 - (((((k % n) + n) % n) * 0.618034 + shift) % 1)) / 0.2);
  /** Pure function of its arguments: safe to pause, scrub or skip frames. */
  const tick = (seconds: number, activity: number, fog = 0): void => {
    const t = Number.isFinite(seconds) ? seconds : 0,
      act = clamp01(activity);
    for (let i = 0; i < lights.length; i++) {
      const l = lights[i];
      if (!l) continue;
      let level = 0.62 + (0.2 + 0.62 * clamp01(fog)) * act + 0.1 * Math.sin(t * 1.05 + l.offset),
        tint = warm;
      if (l.pulses > 0) {
        // pulse heads sit at integer u and move forward along the loop
        const u = l.offset - (t * SPEED) / l.wave,
          k = Math.floor(u),
          ahead = (u - k) * l.wave;
        const lead = gain(k, l.pulses, act) * Math.max(0, 1 - ahead / 0.17);
        const tail = gain(k + 1, l.pulses, act) * Math.exp((ahead - l.wave) / 0.3);
        level = 0.07 + 0.06 * act + 0.85 * Math.max(lead, tail);
        tint = ice;
      }
      color.setXYZ(i, tint.r * level, tint.g * level, tint.b * level);
    }
    color.needsUpdate = true;
  };
  tick(0, 0);
  return { root, tick };
}
