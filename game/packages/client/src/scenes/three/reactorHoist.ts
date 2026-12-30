/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';

import { CivicBatch as Batch } from './civicBatch';
type Pair = readonly [number, number];
/** Endpoints a→b, section w×d, paint, growth start on the arm clock (-1 = already standing). */
type Beam = readonly [
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  w: number,
  d: number,
  paint: number,
  birth: number,
];
interface NacelleSpec {
  readonly hull: number;
  readonly fin: readonly [axial: number, radius: number, height: number, length: number];
  readonly rings: readonly Pair[]; // [axial, radius]
  readonly profile: readonly Pair[]; // [radius, axial], tail to nose
}

const START = 2 / 3; // project progress at which the hoist phase opens
const STAGE_X = 0.38,
  SEAT_X = 0.8,
  SEAT_Y = 0.165,
  LIFT = 0.135,
  HOOK = 0.045,
  PICK = 0.045;
const RAIL_IN = 0.29,
  RAIL_OUT = 0.93,
  SHEAVE_Y = 0.432,
  SHEAVE_R = 0.009,
  WHEEL_R = 0.007;
const STEEL = 0x98a3ad,
  DARK = 0x56616c,
  OCHRE = 0xb06e1c,
  CYAN = 0x2f9fb0,
  AMBER = 0xff9a1f;
const SIGNS = [-1, 1] as const;
const CORNERS = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
] as const;
const ease = T.MathUtils.smootherstep;
const podX = (s: number): number => (s < 0 ? 0.285 : 0.945);

// All hulls share lifting collars (r .026 at ±.045), so one spreader and one saddle fit every type.
const NACELLES: readonly NacelleSpec[] = [
  {
    hull: 0xc9ced2,
    fin: [0.0295, 0.024, 0.008, 0.013],
    rings: [
      [0, 0.036],
      [-0.0605, 0.0125],
    ], // torch bell
    profile: [
      [0, -0.062],
      [0.008, -0.064],
      [0.022, -0.084],
      [0.024, -0.084],
      [0.012, -0.06],
      [0.018, -0.053],
      [0.018, -0.051],
      [0.026, -0.051],
      [0.026, -0.039],
      [0.021, -0.037],
      [0.021, -0.022],
      [0.033, -0.014],
      [0.036, -0.008],
      [0.036, 0.008],
      [0.033, 0.014],
      [0.021, 0.022],
      [0.021, 0.037],
      [0.026, 0.039],
      [0.026, 0.051],
      [0.018, 0.053],
      [0.012, 0.074],
      [0.006, 0.082],
      [0, 0.082],
    ],
  },
  {
    hull: 0x6f8494,
    fin: [0, 0.026, 0.003, 0.05],
    rings: [
      [-0.011, 0.0172],
      [0.011, 0.0172],
    ], // mirror coils
    profile: [
      [0, -0.085],
      [0.01, -0.083],
      [0.016, -0.076],
      [0.019, -0.066],
      [0.019, -0.053],
      [0.026, -0.051],
      [0.026, -0.039],
      [0.017, -0.037],
      [0.017, -0.026],
      [0.03, -0.025],
      [0.03, -0.019],
      [0.017, -0.018],
      [0.017, -0.004],
      [0.03, -0.003],
      [0.03, 0.003],
      [0.017, 0.004],
      [0.017, 0.018],
      [0.03, 0.019],
      [0.03, 0.025],
      [0.017, 0.026],
      [0.017, 0.037],
      [0.026, 0.039],
      [0.026, 0.051],
      [0.019, 0.053],
      [0.019, 0.066],
      [0.016, 0.076],
      [0.01, 0.083],
      [0, 0.085],
    ],
  },
  {
    hull: 0xa08c78,
    fin: [0.0585, 0.0175, 0.009, 0.01],
    rings: [
      [0, 0.035],
      [0.069, 0.022],
    ], // sphere and shield
    profile: [
      [0, -0.07],
      [0.03, -0.07],
      [0.034, -0.066],
      [0.022, -0.053],
      [0.026, -0.051],
      [0.026, -0.039],
      [0.0162, -0.031],
      [0.0245, -0.025],
      [0.0306, -0.017],
      [0.0341, -0.008],
      [0.035, 0],
      [0.0341, 0.008],
      [0.0306, 0.017],
      [0.0245, 0.025],
      [0.0162, 0.031],
      [0.026, 0.039],
      [0.026, 0.051],
      [0.014, 0.053],
      [0.014, 0.064],
      [0.022, 0.066],
      [0.022, 0.072],
      [0.008, 0.074],
      [0.008, 0.085],
      [0, 0.085],
    ],
  },
];

function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let z = Math.imul(s ^ (s >>> 15), s | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}

/** Lathe laid along +X. Doubled profile points split the normals, keeping machined edges sharp. */
function turned(profile: readonly Pair[]): T.BufferGeometry {
  const points: T.Vector2[] = [];
  profile.forEach(([r, y], i) => {
    const here = new T.Vector2(r, y),
      before = profile[i - 1],
      after = profile[i + 1];
    points.push(here);
    if (!before || !after) return;
    const into = here.clone().sub(new T.Vector2(before[0], before[1]));
    if (into.angleTo(new T.Vector2(after[0] - r, after[1] - y)) > 0.45) points.push(here.clone());
  });
  return new T.LatheGeometry(points, 56).rotateZ(-Math.PI / 2);
}

function sheave(): T.BufferGeometry {
  const disc = new T.Shape().absarc(0, 0, 1, 0, Math.PI * 2, false);
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    disc.holes.push(
      new T.Path().absarc(Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0.2, 0, Math.PI * 2, true),
    );
  }
  return new T.ExtrudeGeometry(disc, { depth: 0.45, bevelEnabled: false, curveSegments: 28 }).translate(
    0,
    0,
    -0.225,
  );
}

function trussBeams(): Beam[] {
  const out: Beam[] = [];
  const frame = (x: number, t: number): void => {
    for (const s of SIGNS) out.push([x, 0.105, s * 0.045, x, 0.125, s * 0.045, 0.003, 0.003, DARK, t]);
    for (const y of [0.105, 0.125]) out.push([x, y, -0.045, x, y, 0.045, 0.003, 0.003, DARK, t]);
  };
  frame(0.27, -1);
  for (let i = 0; i < 8; i++) {
    const x = 0.27 + i * 0.085,
      n = x + 0.085,
      t = i < 3 ? -1 : (i - 3) * 0.065,
      f = i % 2 ? 1 : -1;
    for (const s of SIGNS) {
      for (const y of [0.105, 0.125]) out.push([x, y, s * 0.045, n, y, s * 0.045, 0.004, 0.004, STEEL, t]);
      out.push([x, 0.115 + f * 0.01, s * 0.045, n, 0.115 - f * 0.01, s * 0.045, 0.0022, 0.0022, DARK, t]);
    }
    out.push([x, 0.125, f * 0.045, n, 0.125, -f * 0.045, 0.002, 0.002, DARK, t]);
    frame(n, t + 0.05);
  }
  for (const [cx, t] of [
    [STAGE_X, -1],
    [SEAT_X, 0.4],
  ] as const)
    for (const s of SIGNS) {
      const x = cx + s * PICK;
      out.push([x, 0.1325, -0.045, x, 0.1325, 0.045, 0.008, 0.011, STEEL, t]);
      for (const z of SIGNS)
        out.push([x, 0.1391, z * 0.0126, x, 0.1481, z * 0.0234, 0.008, 0.004, DARK, t + 0.06]);
    }
  return out;
}

function gantryBeams(): Beam[] {
  const out: Beam[] = [];
  for (const s of SIGNS) {
    const z = s * 0.07;
    out.push([RAIL_IN, 0.44, z, RAIL_OUT, 0.44, z, 0.006, 0.007, STEEL, -1]);
    out.push([RAIL_IN, 0.4, z, RAIL_OUT, 0.4, z, 0.005, 0.007, STEEL, -1]);
    for (let i = 0; i <= 8; i++) {
      const x = RAIL_IN + i * 0.08,
        f = i % 2 ? 0.02 : -0.02;
      out.push([x, 0.4, z, x, 0.44, z, 0.003, 0.003, DARK, -1]);
      for (const y of [0.4035, 0.4365])
        out.push([x - 0.006, y, z, x + 0.006, y, z, 0.008, 0.0085, DARK, -1]);
      if (i === 8) continue;
      out.push([x, 0.42 + f, z, x + 0.08, 0.42 - f, z, 0.0024, 0.0024, STEEL, -1]);
      out.push([x, 0.42 - f, z, x + 0.08, 0.42 + f, z, 0.0012, 0.0012, DARK, -1]);
    }
  }
  for (const x of [RAIL_IN, RAIL_OUT]) {
    out.push(
      [x, 0.44, -0.07, x, 0.44, 0.07, 0.005, 0.005, STEEL, -1],
      [x, 0.4, -0.07, x, 0.4, 0.07, 0.005, 0.005, OCHRE, -1],
    );
    out.push([x, 0.4, -0.07, x, 0.44, 0.07, 0.002, 0.002, DARK, -1]);
  }
  for (const [s, side] of CORNERS) {
    const x = podX(s),
      z = side * 0.092;
    out.push([s < 0 ? RAIL_IN : RAIL_OUT, 0.42, side * 0.07, x, 0.42, z, 0.005, 0.005, DARK, -1]);
    out.push([x, 0.409, z, x, 0.431, z, 0.015, 0.015, STEEL, -1]);
  }
  return out;
}

export function reactorHoist(seed: number, packed = false): {
  root: T.Group;
  tick(seconds: number, progress: number, still: boolean): void;
} {
  const root = new T.Group();
  root.name = 'reactor-hoist';
  root.visible = false;
  const rand = random(seed),
    first = Math.floor(rand() * 3),
    step = rand() < 0.5 ? 1 : 2;
  const UP = new T.Vector3(0, 1, 0),
    ONE = new T.Vector3(1, 1, 1),
    IDENTITY = new T.Matrix4();
  const pos = new T.Vector3(),
    size = new T.Vector3(),
    axis = new T.Vector3(),
    low = new T.Vector3(),
    high = new T.Vector3();
  const quat = new T.Quaternion(),
    euler = new T.Euler(),
    tint = new T.Color();
  const local = new T.Matrix4(),
    offset = new T.Matrix4(),
    load = new T.Matrix4(),
    spreader = new T.Matrix4();
  const trolley = new T.Matrix4(),
    deck = new T.Matrix4();

  const batch = (
    name: string,
    geometry: T.BufferGeometry,
    material: T.Material,
    count: number,
    paint = STEEL,
  ): Batch => {
    const mesh = new Batch(name,geometry,material,count,new T.Sphere(new T.Vector3(0, .29, 0),1.03),
      packed && name !== 'sheaves' && name !== 'line-eyes');
    for (let i = 0; i < count; i++) mesh.setColorAt(i, tint.setHex(paint));
    root.add(mesh.mesh);
    return mesh;
  };
  const put = (
    mesh: Batch,
    i: number,
    frame: T.Matrix4,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    sx: number,
    sy = sx,
    sz = sx,
  ): void => {
    quat.setFromEuler(euler.set(rx, ry, rz));
    mesh.move(i, local.compose(pos.set(x, y, z), quat, size.set(sx, sy, sz)).premultiply(frame));
  };
  /** Stretches a unit-height part from a towards b; returns the full span. */
  const link = (
    mesh: Batch,
    i: number,
    frame: T.Matrix4,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    w: number,
    d = w,
    grow = 1,
  ): number => {
    const span = axis.set(bx - ax, by - ay, bz - az).length(),
      run = Math.max(span * grow, 1e-5);
    const girth = Math.max(Math.min(1, grow * 4), 1e-4);
    quat.setFromUnitVectors(UP, axis.divideScalar(span));
    pos.set(ax, ay, az).addScaledVector(axis, run / 2);
    mesh.move(i, local.compose(pos, quat, size.set(w * girth, run, d * girth)).premultiply(frame));
    return span;
  };

  const metal = new T.MeshStandardMaterial({ metalness: 0.45, roughness: 0.42 });
  const bell = new T.MeshStandardMaterial({ metalness: 0.5, roughness: 0.35, side: T.DoubleSide });
  const glow = new T.MeshBasicMaterial();
  const gas = new T.MeshBasicMaterial({
    color: CYAN,
    transparent: true,
    opacity: 0.2,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const box = new T.BoxGeometry(),
    bead = new T.IcosahedronGeometry(1, 2);
  const trussList = trussBeams(),
    gantryList = gantryBeams();
  const truss = batch('city-truss', box, metal, trussList.length * 3);
  const gantry = batch('gantry', box, metal, gantryList.length * 3);
  const movers = batch('trolley-spreader', box, metal, 60);
  const lines = batch('hoist-lines', new T.CylinderGeometry(0.5, 0.5, 1, 8), metal, 12, 0xc4ccd2);
  const eyes = batch('line-eyes', bead, metal, 24); // 0-11 on spreaders, 12-23 on trolleys
  const sheaves = batch('sheaves', sheave(), metal, 24);
  const fins = batch('nacelle-fins', box, metal, 36, DARK);
  const nozzles = batch(
    'nozzles',
    new T.CylinderGeometry(0.5, 1, 1, 20, 1, true).translate(0, 0.5, 0),
    bell,
    18,
    DARK,
  );
  const plumes = batch(
    'plumes',
    new T.ConeGeometry(1, 1, 16, 1, true).rotateX(Math.PI).translate(0, -0.5, 0),
    gas,
    18,
    0xffffff,
  );
  const rings = batch('reactor-glow', new T.TorusGeometry(1, 0.035, 8, 56), glow, 6, CYAN);
  const lamps = batch('warning-lamps', bead, glow, 21, AMBER);
  const moving = [gantry, movers, lines, eyes, sheaves, fins, nozzles, plumes, rings, lamps];

  const arms = NACELLES.map((spec, k) => {
    const frame = new T.Matrix4().makeRotationY((-k * Math.PI * 2) / 3); // +X → (cos a, 0, sin a)
    const hull = new T.Mesh(
      turned(spec.profile),
      new T.MeshStandardMaterial({ color: spec.hull, metalness: 0.35, roughness: 0.38 }),
    );
    hull.name = `nacelle-${k}`;
    hull.matrixAutoUpdate = false;
    root.add(hull);
    trussList.forEach((b, i) => truss.setColorAt(k * trussList.length + i, tint.setHex(b[8])));
    gantryList.forEach(([ax, ay, az, bx, by, bz, w, d, paint], i) => {
      link(gantry, k * gantryList.length + i, frame, ax, ay, az, bx, by, bz, w, d);
      gantry.setColorAt(k * gantryList.length + i, tint.setHex(paint));
    });
    for (let j = 12; j < 16; j++) movers.setColorAt(k * 20 + j, tint.setHex(OCHRE)); // gripper jaws
    return { k, spec, frame, hull, order: (first + step * k) % 3, phase: rand() * Math.PI * 2 };
  });
  const restY = Float32Array.from(
    { length: gantry.count },
    (_, i) => gantry.height(i),
  );
  let built = -1; // progress for which truss matrices are current

  function tick(seconds: number, progress: number, still: boolean): void {
    const p = Number.isFinite(progress) ? progress : 0;
    root.visible = p >= START && p < 1;
    if (!root.visible) return;
    const u = (p - START) / (1 - START),
      t = still || !Number.isFinite(seconds) ? 0 : seconds,
      fade = 1 - ease(u, 0.97, 1);
    for (const { k, spec, frame, hull, order, phase } of arms) {
      const q = T.MathUtils.clamp((u - 0.04 - 0.21 * order) / 0.5, 0, 1);
      const air = ease(q, 0.14, 0.34) - ease(q, 0.6, 0.8); // 0 on saddles, 1 at travel height
      const v = T.MathUtils.clamp((q - 0.3) / 0.32, 0, 1),
        x = STAGE_X + (SEAT_X - STAGE_X) * ease(v, 0, 1);
      const latch = ease(q, 0.8, 0.86),
        jaw = 0.6 * (1 - ease(q, 0.1, 0.14) + ease(q, 0.86, 0.91));
      const rise = 0.12 * (1 - ease(q, 0, 0.1) + ease(q, 0.91, 1)),
        bob = 0.0018 * Math.sin(t * 0.43 + phase);
      // Load lags trolley acceleration: smootherstep'' = 60v(1-v)(1-2v).
      const dx = air * (-0.072 * v * (1 - v) * (1 - 2 * v) + 0.0011 * Math.sin(t * 0.9 + phase));
      const dz = air * 0.001 * Math.sin(t * 0.71 + phase * 1.7);
      quat.setFromEuler(euler.set(dz * 2, air * 0.01 * Math.sin(t * 0.37 + phase), dx * 0.8));
      load.compose(pos.set(x + dx, SEAT_Y + LIFT * air, dz), quat, ONE).premultiply(frame);
      spreader.copy(load).multiply(offset.makeTranslation(0, HOOK + rise, 0));
      trolley.copy(frame).multiply(offset.makeTranslation(x, bob, 0));
      deck.copy(frame).multiply(offset.makeTranslation(0, bob, 0));
      hull.matrix.copy(load);
      hull.matrixWorldNeedsUpdate = true;

      if (u !== built)
        trussList.forEach(([ax, ay, az, bx, by, bz, w, d, , birth], i) => {
          if (packed && built >= 0) {
            const last = T.MathUtils.clamp((built - .04 - .21 * order) / .5,0,1);
            if ((last >= birth + .08 && q >= birth + .08) || (last <= birth && q <= birth)) return;
          }
          link(
            truss,
            k * trussList.length + i,
            frame,
            ax,
            ay,
            az,
            bx,
            by,
            bz,
            w,
            d,
            ease(q, birth, birth + 0.08),
          );
        });
      for (let i = k * gantryList.length; i < (k + 1) * gantryList.length; i++) {
        gantry.raise(i, (restY[i] ?? 0) + bob);
      }
      const seatGrow = ease(q, 0.46, 0.54),
        alarm = ease(q, 0, 0.03) * (1 - ease(q, 0.97, 1));
      let m = k * 20;
      for (const s of SIGNS)
        link(movers, m++, trolley, -0.052, 0.45, s * 0.0635, 0.052, 0.45, s * 0.0635, 0.01, 0.006);
      for (const s of SIGNS)
        link(movers, m++, trolley, s * 0.028, 0.451, -0.0635, s * 0.028, 0.451, 0.0635, 0.008, 0.006);
      link(movers, m++, trolley, 0, 0.449, 0, 0, 0.463, 0, 0.05, 0.04);
      for (const [s, z] of CORNERS)
        link(
          movers,
          m++,
          trolley,
          s * 0.033,
          0.428,
          z * 0.0262,
          s * 0.033,
          0.454,
          z * 0.0262,
          0.012,
          0.004,
        );
      link(movers, m++, spreader, -0.066, 0, 0, 0.066, 0, 0, 0.006, 0.008);
      for (const s of SIGNS)
        link(movers, m++, spreader, s * PICK, 0.001, -0.032, s * PICK, 0.001, 0.032, 0.007, 0.005);
      for (const [s, z] of CORNERS)
        link(
          movers,
          m++,
          spreader,
          s * 0.048,
          -0.001,
          z * 0.0275,
          s * 0.048,
          -0.001 - 0.046 * Math.cos(jaw),
          z * (0.0275 + 0.046 * Math.sin(jaw)),
          0.005,
          0.003,
        );
      for (const [s, z] of CORNERS)
        link(
          movers,
          m++,
          frame,
          SEAT_X + s * 0.042,
          0.132,
          z * 0.0275,
          SEAT_X + s * 0.042,
          0.132 + 0.036 * Math.cos(1 - latch),
          z * (0.0275 + 0.036 * Math.sin(1 - latch)),
          0.005,
          0.003,
          seatGrow,
        );

      const beat = (shift: number): number =>
        still ? 0.6 : (0.5 + 0.5 * Math.sin(t * 3.4 + phase + shift)) ** 3;
      const lamp = (i: number, shift: number): void => {
        lamps.setColorAt(
          k * 7 + i,
          tint.setHex(AMBER).multiplyScalar(fade * (0.12 + alarm * (0.2 + 0.68 * beat(shift)))),
        );
      };
      CORNERS.forEach(([s, z], j) => {
        low.set(s * PICK, 0.006, z * 0.03).applyMatrix4(spreader);
        high.set(s * PICK, SHEAVE_Y, z * 0.03).applyMatrix4(trolley);
        const paid = link(lines, k * 4 + j, IDENTITY, low.x, low.y, low.z, high.x, high.y, high.z, 0.0014);
        put(eyes, k * 4 + j, IDENTITY, low.x, low.y, low.z, 0, 0, 0, 0.0026);
        put(eyes, 12 + k * 4 + j, IDENTITY, high.x, high.y, high.z, 0, 0, 0, 0.0018);
        put(
          sheaves,
          k * 8 + j,
          trolley,
          s * (PICK - SHEAVE_R),
          SHEAVE_Y,
          z * 0.03,
          0,
          0,
          (-s * paid) / SHEAVE_R,
          SHEAVE_R,
        );
        put(sheaves, k * 8 + 4 + j, trolley, s * 0.045, 0.45, z * 0.07, 0, 0, -x / WHEEL_R, WHEEL_R);
        const thrust = Math.max(
          1e-4,
          fade * (0.012 + 0.012 * air + 0.0012 * Math.sin(t * 9 + j * 2.1 + phase)),
        );
        put(nozzles, k * 6 + j, deck, podX(s), 0.397, z * 0.092, 0, 0, 0, 0.006, 0.012, 0.006);
        put(plumes, k * 6 + j, deck, podX(s), 0.397, z * 0.092, 0, 0, 0, 0.0045, thrust, 0.0045);
        put(lamps, k * 7 + 1 + j, deck, podX(s), 0.433, z * 0.092, 0, 0, 0, 0.0024);
        lamp(1 + j, s * 0.8);
      });
      SIGNS.forEach((s, j) => {
        // spreader jets fire away from the city to hold the lines taut
        const jet = Math.max(
          1e-4,
          fade * (0.006 + 0.008 * air + 0.0008 * Math.sin(t * 11 + j * 3 + phase)),
        );
        put(
          nozzles,
          k * 6 + 4 + j,
          spreader,
          s * 0.068,
          0.016,
          0,
          0,
          0,
          Math.PI - s * 0.3,
          0.004,
          0.012,
          0.004,
        );
        put(
          plumes,
          k * 6 + 4 + j,
          spreader,
          s * 0.068,
          0.016,
          0,
          0,
          0,
          Math.PI - s * 0.3,
          0.003,
          jet,
          0.003,
        );
        put(
          lamps,
          k * 7 + 5 + j,
          frame,
          SEAT_X,
          0.129,
          s * 0.047,
          0,
          0,
          0,
          Math.max(1e-5, 0.002 * seatGrow),
        );
        lamp(5 + j, Math.PI);
      });
      put(lamps, k * 7, trolley, 0, 0.4655, 0, 0, 0, 0, 0.0028);
      lamp(0, 0);
      const [axial, radius, height, length] = spec.fin;
      for (let j = 0; j < 12; j++) {
        const a = ((j + 0.5) * Math.PI) / 6;
        put(
          fins,
          k * 12 + j,
          load,
          axial,
          radius * Math.cos(a),
          radius * Math.sin(a),
          a,
          0,
          0,
          length,
          height,
          0.0014,
        );
      }
      spec.rings.forEach(([along, r], j) => {
        // pilot glow, brightening once latched
        put(rings, k * 2 + j, load, along, 0, 0, 0, Math.PI / 2, 0, r);
        rings.setColorAt(
          k * 2 + j,
          tint
            .setHex(CYAN)
            .multiplyScalar((0.25 + 0.6 * latch) * (1 + 0.06 * Math.sin(t * 1.3 + phase + j))),
        );
      });
    }
    if (u !== built) truss.flush();
    built = u;
    for (const mesh of moving) mesh.flush();
  }
  return { root, tick };
}
