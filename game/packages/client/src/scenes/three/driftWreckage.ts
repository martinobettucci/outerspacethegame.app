/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/DESIGN_SYSTEM_APP.md §14.28 | docs/ANIMATION.md §2/§3 | docs/MANUAL_PLAN.md §10.6 | docs/OVERHAUL.md §O6.15 */
import * as T from 'three';

type V3 = readonly [number, number, number];
type Outline = readonly (readonly [number, number])[];
type Finish = { readonly hex: number; readonly metal: number; readonly rough: number };
type Kit = ReturnType<typeof forge>;
interface Piece {
  mesh: T.InstancedMesh;
  slot: number;
  size: number;
  home: T.Vector3;
  scale: T.Vector3;
  axis: T.Vector3;
  sway: number;
  phase: number;
  drift: number;
  turn: number;
  precess: number;
  roll: number;
  spin: number;
}
const REACH = 5.96,
  CAP = 60,
  TAU = Math.PI * 2,
  QUARTER = Math.PI / 2;
const ORBIT_RATE = 0.03,
  ORBIT_TILT = 0.14,
  FLATTEN = 0.78;
const O: V3 = [0, 0, 0],
  SIDES = [-1, 1] as const,
  ALONG_X: V3 = [0, 0, QUARTER],
  FACE_X: V3 = [0, QUARTER, 0];
const STEEL: Finish = { hex: 0xb8bec4, metal: 1, rough: 0.33 };
const TITAN: Finish = { hex: 0x82878d, metal: 1, rough: 0.46 };
const SOOT: Finish = { hex: 0x24272b, metal: 0.6, rough: 0.74 };
const GOLD: Finish = { hex: 0xdb9b38, metal: 1, rough: 0.27 };
const HAZARD: Finish = { hex: 0xffc400, metal: 0, rough: 0.42 };

const rect = (w: number, h: number): Outline => [
  [-w / 2, -h / 2],
  [w / 2, -h / 2],
  [w / 2, h / 2],
  [-w / 2, h / 2],
];
const octagon = (h: number, c: number): Outline => [
  [c - h, -h],
  [h - c, -h],
  [h, c - h],
  [h, h - c],
  [h - c, h],
  [c - h, h],
  [-h, h - c],
  [-h, c - h],
];

/** One independent mulberry32 stream per piece, so changing the count never reshuffles earlier pieces. */
function stream(seed: number, index: number): () => number {
  let a = (seed ^ ((seed % 1) * 0x100000000) ^ Math.imul(index + 1, 0x9e3779b1)) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Merges parts into one geometry. surf = metalness, roughness, breakable part id (0 = never lost). */
function forge() {
  const pos: number[] = [],
    nor: number[] = [],
    col: number[] = [],
    surf: number[] = [];
  const frame = new T.Matrix4(),
    local = new T.Matrix4(),
    unit = new T.Vector3(1, 1, 1),
    tint = new T.Color();
  const put = (src: T.BufferGeometry, f: Finish, at: V3, turn: V3 = O, part = 0): void => {
    const g = src.index ? src.toNonIndexed() : src;
    const q = new T.Quaternion().setFromEuler(new T.Euler(turn[0], turn[1], turn[2]));
    g.applyMatrix4(local.compose(new T.Vector3(at[0], at[1], at[2]), q, unit).premultiply(frame));
    const p = g.getAttribute('position'),
      n = g.getAttribute('normal');
    tint.set(f.hex);
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      col.push(tint.r, tint.g, tint.b);
      surf.push(f.metal, f.rough, part);
    }
  };
  const box = (w: number, h: number, d: number, f: Finish, at: V3, turn: V3 = O, part = 0): void =>
    put(new T.BoxGeometry(w, h, d), f, at, turn, part);
  const rod = (r0: number, r1: number, len: number, f: Finish, at: V3, part = 0): void =>
    put(new T.CylinderGeometry(r0, r1, len, 10), f, at, ALONG_X, part);
  const slab = (
    o: Outline,
    depth: number,
    bevel: number,
    f: Finish,
    at: V3,
    turn: V3 = O,
    part = 0,
    hole?: Outline,
  ): void => {
    const shape = new T.Shape(o.map(([x, y]) => new T.Vector2(x, y)));
    if (hole) shape.holes.push(new T.Path(hole.map(([x, y]) => new T.Vector2(x, y))));
    const cut = {
      depth,
      steps: 1,
      bevelEnabled: true,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 1,
    };
    put(new T.ExtrudeGeometry(shape, cut).translate(0, 0, -depth / 2), f, at, turn, part);
  };
  const finish = (): T.BufferGeometry => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setAttribute('surf', new T.Float32BufferAttribute(surf, 3));
    g.center().computeBoundingSphere();
    return g;
  };
  return { frame, put, box, rod, slab, finish };
}
function hullPanel(k: Kit): void {
  k.slab(
    [
      [-0.52, -0.36],
      [0.2, -0.36],
      [0.31, -0.2],
      [0.24, -0.07],
      [0.46, 0.04],
      [0.38, 0.2],
      [0.5, 0.33],
      [0.1, 0.36],
      [-0.04, 0.27],
      [-0.2, 0.37],
      [-0.52, 0.33],
    ],
    0.035,
    0.012,
    STEEL,
    O,
    O,
    0,
    [
      [-0.36, 0.02],
      [-0.2, -0.03],
      [-0.14, 0.1],
      [-0.25, 0.2],
      [-0.38, 0.15],
    ],
  );
  for (const [y, len] of [
    [-0.24, 0.64],
    [0, 0.76],
    [0.2, 0.8],
  ] as const)
    k.box(len, 0.05, 0.08, TITAN, [len / 2 - 0.48, y, -0.06]);
  k.box(0.06, 0.6, 0.06, SOOT, [-0.44, -0.02, -0.055]);
  for (let i = 0; i < 3; i++)
    k.box(0.05, 0.2, 0.02, HAZARD, [i * 0.11 - 0.12, -0.23, 0.034], [0, 0, -0.5], i === 2 ? 4 : 0);
  k.slab(
    [
      [0, -0.1],
      [0.16, -0.07],
      [0.11, 0.02],
      [0.2, 0.09],
      [0, 0.11],
    ],
    0.025,
    0.01,
    STEEL,
    [0.4, 0.14, 0],
    [0.1, -0.7, 0.15],
    1,
  );
  k.slab(rect(0.2, 0.16), 0.02, 0.01, TITAN, [0.1, 0.12, 0.045], O, 2);
  k.box(0.07, 0.07, 0.04, STEEL, [-0.44, 0.26, 0.04], O, 3);
  k.rod(0.025, 0.025, 0.5, SOOT, [-0.1, -0.12, -0.05], 5);
}
function trussSpar(k: Kit): void {
  const h = 0.14;
  for (const [y, z, len] of [
    [1, 1, 1.5],
    [1, -1, 1.22],
    [-1, 1, 1.36],
    [-1, -1, 0.98],
  ] as const)
    k.box(len, 0.055, 0.055, STEEL, [len / 2 - 0.75, y * h, z * h]);
  for (const s of SIDES) {
    for (const x of [-0.42, 0, 0.4]) {
      k.box(0.045, 0.28, 0.045, TITAN, [x, 0, s * h]);
      k.box(0.045, 0.045, 0.28, TITAN, [x, s * h, 0]);
    }
    for (const bay of [0, 1])
      k.box(
        0.5,
        0.035,
        0.035,
        TITAN,
        [bay * 0.41 - 0.21, 0, s * h],
        [0, 0, s * 0.588],
        bay * 2 + (s > 0 ? 2 : 1),
      );
    k.box(0.12, 0.075, 0.075, HAZARD, [-0.6, s * h, s * h]);
  }
  k.slab(octagon(0.2, 0.05), 0.05, 0.015, STEEL, [-0.77, 0, 0], FACE_X);
  k.box(0.24, 0.05, 0.05, STEEL, [0.85, 0.195, h], [0, 0, 0.5], 5);
  k.slab(
    [
      [-0.16, -0.17],
      [0.1, -0.17],
      [0.04, -0.02],
      [0.15, 0.06],
      [0.02, 0.17],
      [-0.16, 0.17],
    ],
    0.02,
    0.008,
    TITAN,
    [-0.2, 0, 0.185],
    O,
    6,
  );
}
function canister(k: Kit): void {
  k.slab(octagon(0.2, 0.05), 0.8, 0.025, STEEL, O, FACE_X);
  for (const x of [-0.3, 0]) k.slab(octagon(0.24, 0.05), 0.03, 0.01, SOOT, [x, 0, 0], FACE_X);
  k.slab(octagon(0.232, 0.05), 0.1, 0.01, HAZARD, [0.24, 0, 0], FACE_X);
  for (const x of SIDES)
    for (const y of SIDES)
      for (const z of SIDES) k.box(0.1, 0.1, 0.1, TITAN, [x * 0.39, y * 0.2, z * 0.2]);
  k.box(0.02, 0.3, 0.3, SOOT, [0.427, 0, 0]);
  k.frame.makeRotationZ(0.8).setPosition(0.45, 0.17, 0); // sprung lid, hinged on its top edge
  k.slab(octagon(0.17, 0.04), 0.025, 0.01, STEEL, [0, -0.17, 0], FACE_X, 1);
  k.frame.identity();
  k.rod(0.06, 0.08, 0.1, STEEL, [-0.46, 0, 0], 2);
  k.rod(0.028, 0.028, 0.62, TITAN, [-0.02, 0.265, 0.1], 3);
  k.slab(
    [
      [-0.12, -0.07],
      [0.02, -0.1],
      [0.1, -0.01],
      [0.04, 0.09],
      [-0.05, 0.04],
      [-0.13, 0.08],
    ],
    0.01,
    0.005,
    SOOT,
    [-0.15, 0, 0.226],
    O,
    4,
  );
}
function solarArray(k: Kit): void {
  k.rod(0.04, 0.04, 0.44, STEEL, [-0.66, 0, 0]);
  k.box(0.09, 0.11, 0.11, HAZARD, [-0.6, 0, 0]);
  k.slab(rect(0.08, 0.32), 0.07, 0.01, TITAN, [-0.44, 0, 0]);
  k.slab(rect(0.66, 0.52), 0.012, 0.006, SOOT, [-0.08, 0, 0]);
  k.box(0.7, 0.03, 0.05, TITAN, [-0.07, 0, 0]);
  for (const s of SIDES) {
    k.box(0.7, 0.045, 0.06, STEEL, [-0.07, s * 0.28, 0]);
    for (let c = 0; c < 3; c++)
      k.box(0.19, 0.22, 0.04, GOLD, [c * 0.21 - 0.29, s * 0.135, 0], O, c ? c * 2 - (s > 0 ? 1 : 0) : 0);
  }
  k.frame.makeRotationFromEuler(new T.Euler(0.12, -0.6, 0.08)).setPosition(0.28, 0, 0); // buckled outer wing
  k.slab(
    [
      [0, -0.27],
      [0.3, -0.27],
      [0.36, -0.12],
      [0.28, -0.02],
      [0.44, 0.1],
      [0.37, 0.27],
      [0, 0.27],
    ],
    0.012,
    0.006,
    SOOT,
    O,
  );
  for (const s of SIDES) k.box(0.19, 0.22, 0.04, GOLD, [0.11, s * 0.135, 0], O, s > 0 ? 0 : 5);
  k.box(0.15, 0.17, 0.04, GOLD, [0.3, 0.15, 0], O, 6);
  k.box(0.42, 0.045, 0.06, STEEL, [0.2, 0.28, 0]);
  k.box(0.24, 0.045, 0.06, STEEL, [0.12, -0.28, 0], O, 7);
}
export function driftWreckage(
  seed: number,
  tonnes: number,
): { root: T.Group; tick(seconds: number, still: boolean): void } {
  const total = tonnes > 0 ? Math.min(CAP, Math.round(0.877 + 2.9078 * Math.sqrt(tonnes))) : 0;
  const root = new T.Group(),
    orbit = new T.Group(),
    pieces: Piece[] = [];
  const material = new T.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.4 });
  material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        'attribute vec3 surf; attribute float loss; varying vec2 vSurf;\n#include <common>',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvSurf = surf.xy; transformed *= 1.0 - mod(floor(loss / exp2(surf.z) + 0.001), 2.0);',
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', 'varying vec2 vSurf;\n#include <common>')
      .replace(
        '#include <metalnessmap_fragment>',
        '#include <metalnessmap_fragment>\nmetalnessFactor = vSurf.x; roughnessFactor = vSurf.y;',
      );
  };
  const meshes = [hullPanel, trussSpar, canister, solarArray].map((build, kind) => {
    const kit = forge(),
      count = Math.floor((total - kind + 3) / 4);
    build(kit);
    const geometry = kit
      .finish()
      .setAttribute('loss', new T.InstancedBufferAttribute(new Float32Array(count), 1));
    const mesh = new T.InstancedMesh(geometry, material, count);
    mesh.name = build.name;
    mesh.visible = count > 0;
    mesh.boundingSphere = new T.Sphere(new T.Vector3(), REACH); // fixed bound: culling never goes stale
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    geometry.addEventListener('dispose', () => mesh.dispose()); // also frees the per-instance buffers
    orbit.add(mesh);
    return mesh;
  });
  const at = new T.Vector3(),
    q = new T.Quaternion(),
    r = new T.Quaternion(),
    m = new T.Matrix4(),
    tint = new T.Color();
  const xAxis = new T.Vector3(1, 0, 0),
    orbitPhase = stream(seed, -1)() * TAU;
  for (let i = 0; i < total; i++) {
    const mesh = meshes[i % 4],
      slot = Math.floor(i / 4),
      rnd = stream(seed, i);
    if (!mesh) continue;
    const s = 0.6 + 0.5 * rnd(),
      sway = 0.05 + 0.07 * rnd(),
      home = new T.Vector3();
    const size = (mesh.geometry.boundingSphere?.radius ?? 1) * s + sway,
      rate = (lo: number, hi: number) => (rnd() < 0.5 ? -1 : 1) * (lo + (hi - lo) * rnd());
    const scale = new T.Vector3(1 - 0.15 * rnd(), 1 - 0.2 * rnd(), 1 - 0.15 * rnd()).multiplyScalar(s);
    const axis = new T.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).addScalar(1e-4).normalize();
    const motion = {
      phase: rnd() * TAU,
      drift: 0.08 + 0.07 * rnd(),
      turn: rnd() * TAU,
      precess: rate(0.05, 0.15),
      roll: rnd() * TAU,
      spin: rate(0.04, 0.18),
    };
    const wear = 0.74 + 0.26 * rnd(),
      warm = (rnd() - 0.5) * 0.08;
    mesh.setColorAt(slot, tint.setRGB(wear + warm, wear, wear - warm));
    let loss = 0;
    for (let bit = 1; bit < 8; bit++) if (rnd() < 0.35) loss += 1 << bit;
    mesh.geometry.getAttribute('loss').setX(slot, loss);
    for (let n = 0, best = -Infinity; n < 400 && best < 0; n++) {
      // first free berth, otherwise the widest gap found
      const y = i ? rnd() * 2 - 1 : 0,
        a = rnd() * TAU,
        d = (REACH - size) * (i ? Math.cbrt(rnd()) : 1),
        ring = Math.sqrt(1 - y * y) * d;
      at.set(Math.cos(a) * ring, y * d * FLATTEN, Math.sin(a) * ring);
      let gap = Infinity;
      for (const o of pieces) gap = Math.min(gap, at.distanceTo(o.home) - o.size - size);
      if (gap > best) {
        best = gap;
        home.copy(at);
      }
    }
    pieces.push({ mesh, slot, size, home, scale, axis, sway, ...motion });
  }
  const pose = (t: number): void => {
    orbit.rotation.y = (orbitPhase + ORBIT_RATE * t) % TAU;
    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i];
      if (!p) continue;
      const a = p.phase + p.drift * t;
      at.set(p.home.x + Math.cos(a) * p.sway, p.home.y, p.home.z - Math.sin(a) * p.sway);
      q.setFromAxisAngle(p.axis, p.turn + p.precess * t).multiply(
        r.setFromAxisAngle(xAxis, p.roll + p.spin * t),
      );
      p.mesh.setMatrixAt(p.slot, m.compose(at, q, p.scale));
    }
    for (let i = 0; i < meshes.length; i++) {
      const mesh = meshes[i];
      if (mesh) mesh.instanceMatrix.needsUpdate = true;
    }
  };
  let clock = 0,
    held = 0,
    started = false;
  orbit.rotation.x = ORBIT_TILT;
  root.name = 'driftWreckage';
  root.add(orbit);
  pose(0);
  return {
    root,
    tick(seconds, still) {
      if (!Number.isFinite(seconds)) return;
      if (still && started) {
        held = seconds - clock;
        return;
      } // absorb paused time so resuming never jumps
      clock = seconds - held;
      started = true;
      pose(clock);
    },
  };
}
