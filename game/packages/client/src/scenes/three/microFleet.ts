/** @spec docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
// microFleet.ts
import * as T from 'three';
import type { Traveler, VehicleType } from './streetTypes';

type Vec = readonly [number, number, number];
type Role = 'fixed' | 'livery' | 'wheel' | 'head' | 'tail' | 'shade' | 'beam';
type Layer = { mesh: T.InstancedMesh; used: number };
type Part = { layer: Layer; role: Role; local: T.Matrix4; tint: T.Color };
type Slot = {
  live: boolean;
  type: VehicleType;
  x: number;
  z: number;
  yaw: number;
  odo: number;
  speed: number;
  brake: number;
  pitch: number;
  pitchV: number;
  roll: number;
  rollV: number;
};

const MAX = 56,
  ROAD_Y = 0.024,
  WHEEL_R = 0.0042,
  CRUISE = 0.12,
  JUMP_SQ = 0.15 * 0.15;
const DARK = 0x20262a,
  STEEL = 0x8d9696,
  CREAM = 0xd8cfb8,
  GLASS = 0x1b2c35,
  SCREEN = 0x7fa9b5;

/** Unit cube with rounded edges and analytic normals. */
function roundedBox(): T.BufferGeometry {
  const g = new T.BoxGeometry(1, 1, 1, 3, 3, 3);
  const pos = g.getAttribute('position'),
    nor = g.getAttribute('normal');
  const core = new T.Vector3(),
    n = new T.Vector3();
  const outer = (v: number): number => (Math.abs(v) > 0.3 ? Math.sign(v) : 0);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    core.set(Math.sign(x), Math.sign(y), Math.sign(z)).multiplyScalar(0.42);
    n.set(outer(x), outer(y), outer(z)).normalize();
    nor.setXYZ(i, n.x, n.y, n.z);
    core.addScaledVector(n, 0.08);
    pos.setXYZ(i, core.x, core.y, core.z);
  }
  return g;
}

/** Unit cylinder along Z: dark sides, low-contrast sectors on the caps so rolling is readable. */
function wheelGeometry(): T.BufferGeometry {
  const g = new T.CylinderGeometry(1, 1, 1, 12).rotateX(Math.PI / 2).toNonIndexed();
  const nor = g.getAttribute('normal'),
    rgb: number[] = [];
  for (let i = 0; i < nor.count; i++) {
    const v = Math.abs(nor.getZ(i)) < 0.5 ? 0.08 : Math.floor(i / 3) % 4 < 2 ? 0.34 : 0.16;
    rgb.push(v, v, v);
  }
  return g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
}

/** Upward-facing XZ grid, white with per-vertex alpha. */
function sheet(
  xs: readonly number[],
  half: readonly number[],
  vs: readonly number[],
  alpha: (row: number, col: number) => number,
): T.BufferGeometry {
  const pos: number[] = [],
    rgba: number[] = [],
    index: number[] = [],
    w = vs.length;
  xs.forEach((x, r) =>
    vs.forEach((v, c) => {
      pos.push(x, 0, v * (half[r] ?? 0.5));
      rgba.push(1, 1, 1, alpha(r, c));
      const d = r * w + c;
      if (r > 0 && c > 0) index.push(d - w - 1, d - w, d - 1, d - w, d, d - 1);
    }),
  );
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(rgba, 4));
  g.setIndex(index);
  return g;
}

/** `seconds` is an absolute realtime clock. Keep trip order stable: livery and suspension follow the index. */
export function microFleet(): { root: T.Group; tick(trips: readonly Traveler[], seconds: number): void } {
  const root = new T.Group();
  root.name = 'micro-fleet';
  const white = new T.Color(1, 1, 1);
  const layers: Layer[] = [];
  const layer = (
    name: string,
    g: T.BufferGeometry,
    m: T.Material,
    perVehicle: number,
    order: number,
  ): Layer => {
    const mesh = new T.InstancedMesh(g, m, perVehicle * MAX);
    mesh.name = name;
    mesh.count = 0;
    mesh.renderOrder = order;
    mesh.frustumCulled = false; // instances roam; a cached bounding sphere would go stale
    mesh.receiveShadow = order === 0; // no castShadow: a shadow pass would add draw calls
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.setColorAt(0, white); // allocates instanceColor now, not during tick
    mesh.instanceColor?.setUsage(T.DynamicDrawUsage);
    root.add(mesh);
    const made: Layer = { mesh, used: 0 };
    layers.push(made);
    return made;
  };
  const decal = {
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  };
  const box = roundedBox();
  const body = layer('body', box, new T.MeshStandardMaterial({ roughness: 0.36, metalness: 0.12 }), 13, 0);
  const round = layer(
    'wheel',
    wheelGeometry(),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
    8,
    0,
  );
  const lamp = layer('lamp', box, new T.MeshBasicMaterial({ toneMapped: false }), 5, 0);
  const shade = layer(
    'shade',
    sheet([-0.5, -0.4, 0.4, 0.5], [], [-1, -0.7, 0.7, 1], (r, c) => (r % 3 && c % 3 ? 1 : 0)),
    new T.MeshBasicMaterial({ ...decal, opacity: 0.42 }),
    1,
    1,
  );
  const beam = layer(
    'beam',
    sheet([0, 0.3, 1], [0.2, 0.3, 0.5], [-1, 0, 1], (r, c) => (c === 1 ? ([1, 0.5, 0][r] ?? 0) : 0)),
    new T.MeshBasicMaterial({ ...decal, opacity: 0.8, blending: T.AdditiveBlending, toneMapped: false }),
    2,
    2,
  );

  const part = (
    on: Layer,
    role: Role,
    at: Vec,
    size: Vec,
    tint: T.ColorRepresentation,
    turn: Vec = [0, 0, 0],
  ): Part => ({
    layer: on,
    role,
    tint: new T.Color(tint),
    local: new T.Matrix4().compose(
      new T.Vector3(...at),
      new T.Quaternion().setFromEuler(new T.Euler(...turn)),
      new T.Vector3(...size),
    ),
  });
  const pair = (
    on: Layer,
    role: Role,
    [x, y, z]: Vec,
    size: Vec,
    tint: T.ColorRepresentation,
    turn?: Vec,
  ): Part[] => [part(on, role, [x, y, z], size, tint, turn), part(on, role, [x, y, -z], size, tint, turn)];
  const solid = (at: Vec, size: Vec, tint: number, tilt = 0): Part =>
    part(body, 'fixed', at, size, tint, [0, 0, tilt]);
  const enamel = (at: Vec, size: Vec): Part => part(body, 'livery', at, size, white);
  const pipe = new T.Color(2.4, 2.4, 2.4); // lifts the dark cylinder sides to dull steel
  const tailpipe = (): Part =>
    part(round, 'fixed', [-0.0272, 0.0036, 0.0055], [0.001, 0.001, 0.0026], pipe, [0, Math.PI / 2, 0]);
  const running = (axles: readonly number[]): Part[] => [
    part(shade, 'shade', [0, 0.0005, 0], [0.068, 1, 0.034], 0x05080a),
    ...axles.flatMap((x) => pair(round, 'wheel', [x, WHEEL_R, 0.0094], [WHEEL_R, WHEEL_R, 0.0026], white)),
    solid([0.0277, 0.0056, 0], [0.0016, 0.0022, 0.019], STEEL),
    solid([-0.0277, 0.0056, 0], [0.0016, 0.0022, 0.019], STEEL),
    ...pair(lamp, 'head', [0.0279, 0.0084, 0.0067], [0.0012, 0.0028, 0.0044], 0xfff6e2),
    ...pair(lamp, 'tail', [-0.0279, 0.0084, 0.0069], [0.0012, 0.0028, 0.0042], 0xff2418),
    ...pair(beam, 'beam', [0.0285, 0.0012, 0.0062], [0.042, 1, 0.02], 0xfff0d0),
  ];
  const models: Record<VehicleType, readonly Part[]> = {
    cab: [
      ...running([0.0175, -0.0175]),
      tailpipe(),
      solid([0, 0.0042, 0], [0.056, 0.0026, 0.018], DARK),
      enamel([0, 0.0078, 0], [0.056, 0.0062, 0.0196]),
      solid([-0.0035, 0.013, 0], [0.03, 0.0058, 0.017], GLASS),
      solid([0.0125, 0.0122, 0], [0.0095, 0.0024, 0.016], SCREEN, -0.65),
      enamel([-0.0045, 0.0166, 0], [0.024, 0.0026, 0.0164]),
      solid([-0.002, 0.0084, 0], [0.03, 0.002, 0.0202], CREAM),
      ...pair(body, 'livery', [-0.0215, 0.0118, 0.0086], [0.012, 0.003, 0.0016], white),
    ],
    truck: [
      ...running([0.0185, -0.011, -0.0205]),
      solid([0, 0.0046, 0], [0.056, 0.003, 0.015], DARK),
      enamel([0.0185, 0.0074, 0], [0.019, 0.0062, 0.0196]),
      solid([0.017, 0.0122, 0], [0.015, 0.0056, 0.018], GLASS),
      solid([0.0246, 0.0124, 0], [0.008, 0.0018, 0.0168], SCREEN, -0.95),
      enamel([0.016, 0.0158, 0], [0.015, 0.0024, 0.0186]),
      solid([0.0165, 0.0076, 0], [0.011, 0.0018, 0.0202], CREAM),
      solid([-0.0105, 0.0118, 0], [0.035, 0.0118, 0.0196], 0xa9aca2),
      enamel([-0.0105, 0.012, 0], [0.0352, 0.0022, 0.0202]),
      solid([-0.0105, 0.0179, 0], [0.026, 0.001, 0.01], STEEL),
      ...pair(round, 'fixed', [0.0082, 0.012, 0.0088], [0.0011, 0.0011, 0.012], pipe, [Math.PI / 2, 0, 0]),
      part(lamp, 'fixed', [0.015, 0.0177, 0], [0.0034, 0.0016, 0.006], 0xffa21f),
    ],
    bus: [
      ...running([0.0175, -0.0175]),
      tailpipe(),
      solid([0, 0.0042, 0], [0.056, 0.0026, 0.018], DARK),
      enamel([0, 0.0076, 0], [0.056, 0.0064, 0.0196]),
      solid([-0.0005, 0.0128, 0], [0.0545, 0.0056, 0.0188], GLASS),
      solid([0.0262, 0.0126, 0], [0.003, 0.0054, 0.0172], SCREEN),
      solid([-0.0008, 0.0166, 0], [0.0535, 0.003, 0.0194], CREAM),
      solid([-0.012, 0.0181, 0], [0.015, 0.0008, 0.009], STEEL),
      ...[-0.015, 0, 0.012].map((x) => enamel([x, 0.0128, 0], [0.0016, 0.005, 0.0192])),
      solid([-0.006, 0.0082, 0], [0.04, 0.0018, 0.0202], CREAM),
      solid([0.0185, 0.0095, 0.0096], [0.005, 0.009, 0.0012], SCREEN),
    ], // kerbside door: +Z is right
  };
  const colors = (...hex: number[]): T.Color[] => hex.map((h) => new T.Color(h));
  const liveries: Record<VehicleType, readonly T.Color[]> = {
    cab: colors(0xb3893a, 0x3f7071, 0x914b39, 0x66757d),
    truck: colors(0x9a5234, 0x49665a, 0x4d647a),
    bus: colors(0x3b6a78, 0x8c3f38, 0x5f7350),
  };
  const slots = Array.from(
    { length: MAX },
    (): Slot => ({
      live: false,
      type: 'cab',
      x: 0,
      z: 0,
      yaw: 0,
      odo: 0,
      speed: 0,
      brake: 0,
      pitch: 0,
      pitchV: 0,
      roll: 0,
      rollV: 0,
    }),
  );
  const chassis = new T.Matrix4(),
    sprung = new T.Matrix4(),
    spin = new T.Matrix4(),
    world = new T.Matrix4();
  const euler = new T.Euler(),
    ink = new T.Color(),
    clamp = T.MathUtils.clamp;
  let clock = Number.NaN;

  const tick = (trips: readonly Traveler[], seconds: number): void => {
    const raw = seconds - clock,
      rewound = !(raw >= 0); // also true on the first tick
    const dt = rewound ? 0 : Math.min(raw, 0.05),
      blend = 1 - Math.exp(-12 * dt);
    clock = seconds;
    for (let k = 0; k < layers.length; k++) {
      const l = layers[k];
      if (l) l.used = 0;
    }
    for (let i = 0; i < MAX; i++) {
      const s = slots[i],
        t = trips[i];
      if (!s) continue;
      if (!t || !Number.isFinite(t.x + t.z + t.yaw)) {
        s.live = false;
        continue;
      }
      const lights = clamp(t.lights, 0, 1),
        stop = clamp(t.stop, 0, 1);
      const brake = stop > 0 ? 0.45 + 0.55 * stop : 0;
      let dx = t.x - s.x,
        dz = t.z - s.z;
      if (rewound || !s.live || s.type !== t.type || dx * dx + dz * dz > JUMP_SQ) {
        s.live = true;
        s.type = t.type;
        s.yaw = t.yaw;
        s.brake = brake;
        s.odo = s.speed = s.pitch = s.pitchV = s.roll = s.rollV = dx = dz = 0;
      }
      const run = dx * Math.cos(t.yaw) - dz * Math.sin(t.yaw),
        dYaw = t.yaw - s.yaw;
      const turnRate = raw > 0 ? Math.atan2(Math.sin(dYaw), Math.cos(dYaw)) / raw : 0;
      if (raw > 0) s.speed += (run / raw - s.speed) * blend;
      s.x = t.x;
      s.z = t.z;
      s.yaw = t.yaw;
      s.odo += run;
      s.brake += (brake - s.brake) * blend;
      // Damped springs: nose dives only while braking in motion; body leans out of the turn.
      const pace = Math.min(Math.abs(s.speed) / CRUISE, 1);
      s.pitchV += ((-0.022 * stop * pace - s.pitch) * 196 - s.pitchV * 17) * dt;
      s.pitch += s.pitchV * dt;
      s.rollV += ((clamp(turnRate * 0.01, -0.035, 0.035) - s.roll) * 196 - s.rollV * 17) * dt;
      s.roll += s.rollV * dt;
      chassis.makeRotationY(t.yaw).setPosition(t.x, ROAD_Y, t.z);
      sprung
        .makeRotationFromEuler(euler.set(s.roll, 0, s.pitch))
        .setPosition(0, Math.sin(s.odo * 38 + i * 1.7) * 0.00025 * pace, 0)
        .premultiply(chassis);
      spin.makeRotationZ(-s.odo / WHEEL_R);
      const parts = models[t.type],
        palette = liveries[t.type],
        paint = palette[i % palette.length] ?? white;
      for (let k = 0; k < parts.length; k++) {
        const p = parts[k];
        if (!p || (p.role === 'beam' && lights <= 0.01)) continue;
        const grounded = p.role === 'wheel' || p.role === 'shade' || p.role === 'beam';
        world.multiplyMatrices(grounded ? chassis : sprung, p.local);
        if (p.role === 'wheel') world.multiply(spin);
        ink.copy(p.role === 'livery' ? paint : p.tint);
        if (p.role === 'head') ink.multiplyScalar(0.25 + 0.75 * lights);
        else if (p.role === 'tail') ink.multiplyScalar(Math.max(0.18 + 0.17 * lights, s.brake));
        else if (p.role === 'beam') ink.multiplyScalar(lights);
        p.layer.mesh.setMatrixAt(p.layer.used, world);
        p.layer.mesh.setColorAt(p.layer.used++, ink);
      }
    }
    for (let k = 0; k < layers.length; k++) {
      const l = layers[k];
      if (!l) continue;
      l.mesh.count = l.used;
      l.mesh.instanceMatrix.needsUpdate = true;
      if (l.mesh.instanceColor) l.mesh.instanceColor.needsUpdate = true;
    }
  };
  return { root, tick };
}
