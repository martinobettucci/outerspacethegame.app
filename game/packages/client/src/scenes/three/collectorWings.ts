/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';

/** World-space direction toward the fixed sun. Aim the scene's key light from here. */
export const SUN_DIRECTION = [0.56, 0.66, 0.5] as const;

export interface CollectorWings {
  root: T.Group;
  tick(seconds: number, illumination: number, still: boolean): void;
}
interface Wing {
  readonly tip: T.Vector3;
  readonly yaw: T.Quaternion;
  readonly flip: T.Quaternion;
  readonly cos: number;
  readonly sin: number;
  readonly side: number;
  readonly phase: number;
}

const TAU = Math.PI * 2,
  TIP_RADIUS = 0.75,
  STOW = -1.2,
  PANELS = 4;
const SILVER = 0xc9ced6,
  STEEL = 0x7d858f,
  GUNMETAL = 0x3a4048,
  GOLD = 0xd9a441,
  BRASS = 0xb58a3c,
  AMBER = 0xd98218;

const box = (x: number, y: number, z: number) => new T.BoxGeometry(x, y, z);
const rod = (r: number, length: number, sides = 12) =>
  new T.CylinderGeometry(r, r, length, sides).rotateX(Math.PI / 2);
const rivet = () => new T.CylinderGeometry(0.0028, 0.0028, 0.002, 6);
const quad = (x: number, z: number) => new T.PlaneGeometry(x, z).rotateX(-Math.PI / 2);
const panelZ = (index: number) => 0.185 + index * 0.182;

function random(seed: number): () => number {
  let state = Math.floor(seed) ^ ((seed % 1) * 4294967296);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bakes primitives into one vertex-coloured geometry; lean cants normals so cells glint separately. */
function sculpt() {
  const position: number[] = [],
    normal: number[] = [],
    color: number[] = [];
  const tint = new T.Color(),
    n = new T.Vector3();
  return {
    add(part: T.BufferGeometry, hex: number, x: number, y: number, z: number, leanX = 0, leanZ = 0): void {
      const flat = part.index ? part.toNonIndexed() : part;
      const p = flat.getAttribute('position'),
        q = flat.getAttribute('normal');
      tint.setHex(hex);
      for (let i = 0; i < p.count; i++) {
        position.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z);
        n.set(q.getX(i) + leanX, q.getY(i), q.getZ(i) + leanZ).normalize();
        normal.push(n.x, n.y, n.z);
        color.push(tint.r, tint.g, tint.b);
      }
    },
    build(): T.BufferGeometry {
      return new T.BufferGeometry()
        .setAttribute('position', new T.Float32BufferAttribute(position, 3))
        .setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
        .setAttribute('color', new T.Float32BufferAttribute(color, 3));
    },
  };
}

/** Wing frame: hinge along +Z through the arm tip, chord along X, collector face +Y. */
function wingMetal(): T.BufferGeometry {
  const s = sculpt();
  s.add(rod(0.008, 0.77), STEEL, 0, -0.011, 0.435);
  s.add(rod(0.022, 0.052, 16), GOLD, 0, 0, 0.06);
  s.add(box(0.1, 0.012, 0.018), GOLD, 0, -0.002, 0.092);
  for (let k = 0; k < PANELS; k++) {
    const z = panelZ(k);
    s.add(box(0.256, 0.006, 0.17), SILVER, 0, 0, z);
    for (let c = -2; c <= 2; c++)
      for (const b of [-0.011, 0.011]) s.add(box(0.002, 0.0012, 0.162), SILVER, c * 0.0496 + b, 0.0063, z);
    for (const e of [-1, 1]) {
      s.add(box(0.006, 0.012, 0.17), SILVER, e * 0.131, 0, z);
      s.add(box(0.25, 0.005, 0.006), STEEL, 0, -0.0055, z + e * 0.05);
      if (k > 0) s.add(box(0.022, 0.008, 0.018), GOLD, e * 0.075, -0.002, z - 0.091);
      for (const f of [-1, 1]) {
        s.add(rivet(), BRASS, e * 0.131, 0.007, z + f * 0.078);
        s.add(rivet(), BRASS, e * 0.09, -0.0085, z + f * 0.05);
      }
    }
  }
  return s.build();
}

function wingCells(rnd: () => number): T.BufferGeometry {
  const s = sculpt();
  for (let k = 0; k < PANELS; k++) {
    s.add(quad(0.25, 0.166), 0x03050c, 0, 0.004, panelZ(k));
    for (let c = -2; c <= 2; c++)
      for (let r = -1; r <= 1; r++)
        s.add(
          quad(0.046, 0.05),
          rnd() < 0.5 ? 0x0a1a46 : 0x0d2154,
          c * 0.0496,
          0.0055,
          panelZ(k) + r * 0.0545,
          (rnd() - 0.5) * 0.06,
          (rnd() - 0.5) * 0.06,
        );
  }
  return s.build();
}

export function collectorWings(seed: number): CollectorWings {
  const rnd = random(seed),
    root = new T.Group(),
    mount = sculpt(),
    webbing = sculpt(),
    lamp = sculpt();
  root.name = 'collector-wings';
  mount.add(box(0.1, 0.028, 0.036), GUNMETAL, -0.088, 0, 0);
  mount.add(rod(0.024, 0.05), STEEL, -0.1, 0, 0);
  mount.add(box(0.08, 0.05, 0.07), GUNMETAL, 0, 0, 0);
  mount.add(new T.CylinderGeometry(0.004, 0.006, 0.08, 8), STEEL, 0, 0.065, 0);
  for (const e of [-1, 1]) {
    mount.add(new T.TorusGeometry(0.034, 0.007, 6, 20), GOLD, 0, 0, e * 0.042);
    for (const f of [-1, 1]) mount.add(rivet(), BRASS, e * 0.032, 0.026, f * 0.027);
    webbing.add(box(0.012, 0.032, 0.04), AMBER, -0.058 + e * 0.008, 0, 0);
  }
  webbing.add(
    new T.TorusGeometry(0.028, 0.0035, 5, 14, Math.PI).rotateY(Math.PI / 2),
    AMBER,
    0.0415,
    0,
    0,
  );
  lamp.add(new T.SphereGeometry(0.013, 12, 8), 0xffffff, 0, 0.113, 0);

  // Moderate metalness keeps the metals readable in scenes without an environment map.
  const alloy = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.36 });
  const nylon = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.82 });
  const glass = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.5,
    roughness: 0.3,
    emissive: 0x0a1c4a,
  });
  const install = (
    name: string,
    geometry: T.BufferGeometry,
    material: T.Material,
    count: number,
    shadow: boolean,
  ) => {
    const mesh = new T.InstancedMesh(geometry, material, count);
    mesh.name = name;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    // Fixed pose-independent bounds: cached instance bounds would go stale as the wings feather.
    mesh.boundingBox = new T.Box3(new T.Vector3(-1.24, -0.23, -1.24), new T.Vector3(1.24, 0.23, 1.24));
    mesh.boundingSphere = new T.Sphere(new T.Vector3(), 1.27);
    geometry.addEventListener('dispose', () => mesh.dispose()); // Also frees the instance buffers.
    root.add(mesh);
    return mesh;
  };
  const metal = install('wing-metal', wingMetal(), alloy, 6, true);
  const cells = install('wing-cells', wingCells(rnd), glass, 6, false);
  const mounts = install('mounts', mount.build(), alloy, 3, true);
  const straps = install('nylon', webbing.build(), nylon, 3, false);
  const beacons = install('beacons', lamp.build(), new T.MeshBasicMaterial(), 3, false);

  const up = new T.Vector3(0, 1, 0),
    hinge = new T.Vector3(0, 0, 1),
    one = new T.Vector3(1, 1, 1);
  const sun = new T.Vector3(),
    spin = new T.Quaternion(),
    matrix = new T.Matrix4(),
    inverse = new T.Matrix4();
  const glowColor = new T.Color(),
    wings: Wing[] = [];
  for (let i = 0; i < 3; i++) {
    const angle = (i * TAU) / 3,
      phase = rnd() * TAU,
      yaw = new T.Quaternion().setFromAxisAngle(up, angle);
    const tip = new T.Vector3(TIP_RADIUS, 0, 0).applyQuaternion(yaw);
    matrix.compose(tip, yaw, one);
    for (const mesh of [mounts, straps, beacons]) mesh.setMatrixAt(i, matrix);
    for (const side of [1, -1]) {
      const flip = new T.Quaternion().setFromAxisAngle(up, side > 0 ? 0 : Math.PI);
      wings.push({ tip, yaw, flip, cos: Math.cos(angle), sin: Math.sin(angle), side, phase });
    }
  }

  /** Pose depends only on the arguments and parent transform. Update the parent yaw before calling. */
  const tick = (seconds: number, illumination: number, still: boolean): void => {
    const lit = illumination > 0 ? Math.min(illumination, 1) : 0,
      track = lit * lit * (3 - 2 * lit);
    const moving = !still && Number.isFinite(seconds),
      time = moving ? seconds : 0;
    root.updateWorldMatrix(true, false);
    inverse.copy(root.matrixWorld).invert();
    sun.set(SUN_DIRECTION[0], SUN_DIRECTION[1], SUN_DIRECTION[2]).transformDirection(inverse);
    for (let i = 0; i < wings.length; i++) {
      const w = wings[i];
      if (!w) continue;
      const aim = Math.atan2(sun.z * w.sin - sun.x * w.cos, sun.y);
      const hunt = moving
        ? 0.04 * Math.sin(time * 0.42 + w.phase) + w.side * 0.02 * Math.sin(time * 0.27 + w.phase * 2)
        : 0;
      const feather = STOW + (aim + hunt * (6 - 5 * track) - STOW) * track;
      spin.setFromAxisAngle(hinge, feather).premultiply(w.yaw).multiply(w.flip);
      matrix.compose(w.tip, spin, one);
      metal.setMatrixAt(i, matrix);
      cells.setMatrixAt(i, matrix);
      if (w.side < 0) continue;
      const glow = lit * (moving ? 0.4 + 6 * Math.max(0, Math.sin(time * 1.26 + w.phase)) ** 24 : 1.6);
      beacons.setColorAt(i >> 1, glowColor.setRGB(glow, glow * 0.42, glow * 0.04));
    }
    glass.emissiveIntensity = 0.35 * lit;
    metal.instanceMatrix.needsUpdate = cells.instanceMatrix.needsUpdate = true;
    if (beacons.instanceColor) beacons.instanceColor.needsUpdate = true;
  };
  tick(0, 0, true);
  return { root, tick };
}
