/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/**
 * Retort bank: a miniature high-pressure refinery annex. A twin compressor feeds the tall
 * separator, vapour steps down through two smaller ones, crosses the finned condenser and
 * returns to suction through the receiver. Relief vents lift one after another in that order.
 *
 * Axes, local to `group`: +Z up, ground at z = 0, -Y front (compressor), +X condenser side.
 * Everything, vapour included, stays within x, y in [-0.5, 0.5] and z in [0, 1.05].
 * Place, turn and scale the group, never its children. Metals need an environment map.
 *
 * `tick` inputs:
 * - `seconds`: absolute time. At constant activity the pose depends on nothing else, so frame
 *   rate, dropped frames and seeking do not matter.
 * - `activity`: 0 parked, 1 full load; the caller owns any fade. At 0 the crank coasts to dead
 *   centre within 2.5 s while vents, vapour and glow stop at once.
 * - `reduced`: reduced motion. Nothing moves; activity stays legible as a steady glow.
 *
 * `dispose` frees the geometries, materials and textures created here and removes their meshes
 * from the group. Detaching the group itself, and anything added to it, is up to the caller.
 */
import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  Color,
  DataTexture,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  type Material,
  MathUtils,
  Matrix3,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  RepeatWrapping,
  Sphere,
  SRGBColorSpace,
  Vector3,
} from 'three';

export interface RetortBank {
  readonly group: Group;
  tick(seconds: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

type Random = () => number;
type Triple = readonly [x: number, y: number, z: number];
type Turn = readonly [radius: number, height: number];
type Block = readonly [
  x: number,
  y: number,
  z: number,
  width: number,
  depth: number,
  height: number,
  yaw?: number,
];

const TAU = Math.PI * 2;
const UP = new Vector3(0, 0, 1);
const NORTH = new Vector3(0, 1, 0);
const SOUTH = new Vector3(0, -1, 0);
const EAST = new Vector3(1, 0, 0);
const WEST = new Vector3(-1, 0, 0);
const ENVELOPE = new Box3(new Vector3(-0.5, -0.5, 0), new Vector3(0.5, 0.5, 1.05));

const OFF_WHITE = new Color(0xe2dfd6);
const STEEL = new Color(0xa3a19b);
const DARK_STEEL = new Color(0x66676a);
const GRAPHITE = new Color(0x2d2f33);
const AMBER = new Color(0xd98a14);

// Crank centre, crank throw, connecting rod length, cylinder offset from the flywheel plane.
const SHAFT = { x: 0.06, y: -0.3, z: 0.16 } as const;
const THROW = 0.035;
const CONROD = 0.15;
const BANK = 0.07;
const CROSSHEAD = 0.036;

const IDLE_RATE = 0.4; // Revolutions per second just above park; one at full load.
const CYCLE = TAU * 8; // Crank angle of a whole relief sequence, a quarter of it per vent.
const MAX_SECONDS = 1e9;
const VENT_LIFT = 0.018;
const PUFFS = 3;
const DOME = 0.5; // Head height over shell radius.

interface Separator {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly top: number;
  readonly sides: number;
  readonly rivets: number;
  readonly bands: readonly number[];
  readonly bearing: number;
  readonly glasses: readonly number[];
}
const TALL: Separator = {
  x: -0.31,
  y: 0.3,
  r: 0.135,
  top: 0.78,
  sides: 32,
  rivets: 22,
  bands: [0.16, 0.3, 0.43, 0.665],
  bearing: -Math.PI / 2,
  glasses: [0.49, 0.55, 0.61],
};
const HOT_TOWERS: readonly Separator[] = [
  TALL,
  {
    x: -0.03,
    y: 0.34,
    r: 0.105,
    top: 0.66,
    sides: 28,
    rivets: 18,
    bands: [0.14, 0.25, 0.6],
    bearing: -0.87,
    glasses: [0.4, 0.5],
  },
  {
    x: 0.235,
    y: 0.35,
    r: 0.09,
    top: 0.52,
    sides: 24,
    rivets: 16,
    bands: [0.14, 0.26, 0.485],
    bearing: -2.2,
    glasses: [0.33, 0.41],
  },
];
const KNOCKOUT_POT: Separator = {
  x: 0.42,
  y: 0.36,
  r: 0.05,
  top: 0.44,
  sides: 18,
  rivets: 8,
  bands: [0.22, 0.36],
  bearing: 0,
  glasses: [],
};
const VENTS: readonly Triple[] = [
  ...HOT_TOWERS.map((t): Triple => [t.x, t.y, t.top + t.r * DOME - 0.004]),
  [0.36, -0.185, 0.47],
];

function createRandom(seed: number): Random {
  let state = Number.isFinite(seed) ? Math.trunc(seed) >>> 0 : 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function assemble(position: number[], normal: number[], uv: number[], index: number[]): BufferGeometry {
  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(position, 3))
    .setAttribute('normal', new Float32BufferAttribute(normal, 3))
    .setAttribute('uv', new Float32BufferAttribute(uv, 2))
    .setIndex(index);
}

/** Circle in the plane (u, v); its normals combine the radial direction and the axis w. */
interface Ring {
  at: Vector3;
  u: Vector3;
  v: Vector3;
  w: Vector3;
  r: number;
  nr: number;
  nw: number;
}

/** Skins every `stride`-th gap between rings, dropping triangles that collapse on an axis. */
function loft(rings: readonly Ring[], sides: number, stride: 1 | 2): BufferGeometry {
  const position: number[] = [],
    normal: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  rings.forEach(({ at, u, v, w, r, nr, nw }, j) => {
    for (let s = 0; s <= sides; s++) {
      const angle = (s / sides) * TAU;
      const n = u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v, Math.sin(angle));
      position.push(at.x + n.x * r, at.y + n.y * r, at.z + n.z * r);
      n.multiplyScalar(nr).addScaledVector(w, nw);
      normal.push(n.x, n.y, n.z);
      uv.push((s / sides) * 3, (at.x + at.y + at.z + r) * 6);
    }
    const next = rings[j + 1];
    if (!next || j % stride !== 0) return;
    for (let s = 0; s < sides; s++) {
      const a = j * (sides + 1) + s,
        d = a + sides + 1;
      if (r > 0) index.push(a, a + 1, d + 1);
      if (next.r > 0) index.push(a, d + 1, d);
    }
  });
  return assemble(position, normal, uv, index);
}

/** Solid of revolution about +Z, facing outwards where the profile ascends. Sharp edges stay crisp. */
function turned(profile: readonly Turn[], sides: number): BufferGeometry {
  const facets = profile.slice(1).map((to, i) => {
    const from = profile[i] ?? to;
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    return { from, to, nr: (to[1] - from[1]) / length, nw: (from[0] - to[0]) / length };
  });
  return loft(
    facets.flatMap((facet, i) => {
      const end = ([r, z]: Turn, beside: { nr: number; nw: number } | undefined): Ring => {
        const soft =
          beside && facet.nr * beside.nr + facet.nw * beside.nw > 0.7 ? beside : { nr: 0, nw: 0 };
        const nr = facet.nr + soft.nr,
          nw = facet.nw + soft.nw,
          length = Math.hypot(nr, nw);
        return { at: new Vector3(0, 0, z), u: EAST, v: NORTH, w: UP, r, nr: nr / length, nw: nw / length };
      };
      return [end(facet.from, facets[i - 1]), end(facet.to, facets[i + 1])];
    }),
    sides,
    2,
  );
}

const rod = (radius: number, length: number, sides: number): BufferGeometry =>
  turned(
    [
      [0, 0],
      [radius, 0],
      [radius, length],
      [0, length],
    ],
    sides,
  );

/** Point of a path and its unit tangent. */
interface Station {
  readonly at: Vector3;
  readonly w: Vector3;
}

/** Round tube along a path; the frame is transported from ring to ring so bends never twist. */
function swept(path: readonly Station[], radius: number, sides: number): BufferGeometry {
  let u = new Vector3();
  return loft(
    path.map(({ at, w }, i) => {
      if (i === 0) u.crossVectors(Math.abs(w.z) < 0.9 ? UP : NORTH, w);
      u = u.clone().addScaledVector(w, -u.dot(w)).normalize();
      return { at, u, v: new Vector3().crossVectors(w, u), w, r: radius, nr: 1, nw: 0 };
    }),
    sides,
    1,
  );
}

/** Smooth path through evenly spaced points. */
const through = (points: readonly Vector3[]): Station[] =>
  points.map((at, i) => ({
    at,
    w: (points[i + 1] ?? at)
      .clone()
      .sub(points[i - 1] ?? at)
      .normalize(),
  }));

/** Path through corners rounded into elbows. Exact tangents keep even tight return bends from folding. */
function routed(corners: readonly Triple[], bend: number): Station[] {
  const nodes = corners.map(([x, y, z]) => new Vector3(x, y, z));
  return nodes.flatMap((node, i): Station[] => {
    const before = nodes[i - 1],
      after = nodes[i + 1];
    const inward = node.clone().sub(before ?? node),
      onward = (after ?? node).clone().sub(node);
    if (!before || !after) return [{ at: node, w: inward.add(onward).normalize() }];
    inward.setLength(bend);
    onward.setLength(bend);
    return [0, 1 / 3, 2 / 3, 1].map((t) => ({
      at: node
        .clone()
        .addScaledVector(inward, -((1 - t) ** 2))
        .addScaledVector(onward, t * t),
      w: inward
        .clone()
        .multiplyScalar(1 - t)
        .addScaledVector(onward, t)
        .normalize(),
    }));
  });
}

/** Arc in the XY plane, or in the XZ plane when `upright`. */
function arc(
  x: number,
  y: number,
  z: number,
  radius: number,
  sweep: number,
  steps: number,
  upright: boolean,
): Vector3[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const c = radius * Math.cos((i / steps) * sweep),
      s = radius * Math.sin((i / steps) * sweep);
    return upright ? new Vector3(x + c, y, z + s) : new Vector3(x + c, y + s, z);
  });
}

/** Frame at a point whose local +Z follows the unit vector `axis`. */
const pose = (x: number, y: number, z: number, axis: Vector3 = UP): Matrix4 =>
  new Matrix4()
    .makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(UP, axis))
    .setPosition(x, y, z);
const sized = (frame: Matrix4, width: number, length = width): Matrix4 =>
  frame.scale(new Vector3(width, width, length));
const HERE = pose(0, 0, 0);

interface Stock {
  add(part: BufferGeometry, at: Matrix4, tint: Color): void;
  blocks(tint: Color, rows: readonly Block[]): void;
  build(): BufferGeometry;
}

/** Merges parts sharing a surface; `grime` bakes in soot near the ground and part-to-part tone. */
function createStock(random: Random, grime: number): Stock {
  const position: number[] = [],
    normal: number[] = [],
    uv: number[] = [],
    color: number[] = [],
    index: number[] = [];
  const point = new Vector3(),
    turn = new Matrix3();
  const add: Stock['add'] = (part, at, tint) => {
    const places = part.getAttribute('position'),
      facings = part.getAttribute('normal'),
      charts = part.getAttribute('uv');
    const links = part.getIndex(),
      base = position.length / 3,
      tone = 1 - grime * 0.22 * random();
    turn.getNormalMatrix(at);
    for (let i = 0; i < places.count; i++) {
      point.fromBufferAttribute(places, i).applyMatrix4(at);
      const shade = tone * (1 - grime * 0.45 * Math.exp(-Math.max(0, point.z) / 0.08));
      position.push(point.x, point.y, point.z);
      color.push(tint.r * shade, tint.g * shade, tint.b * shade);
      point.fromBufferAttribute(facings, i).applyMatrix3(turn).normalize();
      normal.push(point.x, point.y, point.z);
      uv.push(charts.getX(i), charts.getY(i));
    }
    if (links) for (let i = 0; i < links.count; i++) index.push(base + links.getX(i));
  };
  return {
    add,
    blocks: (tint, rows) => {
      for (const [x, y, z, width, depth, height, yaw = 0] of rows) {
        add(
          new BoxGeometry(width, depth, height),
          new Matrix4().makeRotationZ(yaw).setPosition(x, y, z),
          tint,
        );
      }
    },
    build: () =>
      assemble(position, normal, uv, index).setAttribute('color', new Float32BufferAttribute(color, 3)),
  };
}

interface Yard {
  readonly shell: Stock;
  readonly steel: Stock;
  readonly coated: Stock;
  readonly rivets: Matrix4[];
  readonly lenses: Matrix4[];
}

/** Ring of rivets facing outwards on a shell, or along the axis on a flange. */
function studs(
  yard: Yard,
  frame: Matrix4,
  count: number,
  radius: number,
  height: number,
  size: number,
  outward = false,
): void {
  for (let i = 0; i < count; i++) {
    const c = Math.cos((i / count) * TAU),
      s = Math.sin((i / count) * TAU);
    const seat = pose(radius * c, radius * s, height, outward ? new Vector3(c, s, 0) : UP);
    yard.rivets.push(sized(frame.clone().multiply(seat), size));
  }
}

function raiseSeparator(
  yard: Yard,
  { x, y, r, top, sides, rivets, bands, bearing, glasses }: Separator,
  random: Random,
): void {
  const axis = pose(x, y, 0);
  yard.coated.add(
    turned(
      [
        [r + 0.012, 0.04],
        [r + 0.012, 0.052],
        [r * 0.93, 0.052],
        [r * 0.93, 0.1],
      ],
      20,
    ),
    axis,
    GRAPHITE,
  );
  studs(yard, axis, 6, r + 0.006, 0.052, 0.0042);
  const profile: Turn[] = [
    [r * 0.9, 0.094],
    [r, 0.104],
  ];
  for (const z of bands) {
    profile.push([r, z - 0.008], [r + 0.004, z - 0.008], [r + 0.004, z + 0.008], [r, z + 0.008]);
    studs(yard, axis, rivets, r + 0.0034, z, 0.0042, true);
  }
  for (const a of [0, 1, 2, 3])
    profile.push([r * Math.cos((a * Math.PI) / 8), top + r * DOME * Math.sin((a * Math.PI) / 8)]);
  yard.shell.add(turned([...profile, [0, top + r * DOME]], sides), axis, OFF_WHITE);
  const facing = new Vector3(Math.cos(bearing), Math.sin(bearing), 0);
  for (const z of glasses) {
    const port = pose(x + r * facing.x, y + r * facing.y, z, facing);
    yard.steel.add(
      turned(
        [
          [0.029, -0.007],
          [0.029, 0.007],
          [0.022, 0.01],
          [0.018, 0.004],
        ],
        14,
      ),
      port,
      STEEL,
    );
    studs(yard, port, 4, 0.0255, 0.0075, 0.0026);
    // A seeded roll gives each glass its own smear from the one shared texture.
    const roll = new Matrix4().makeRotationZ(random() * TAU).setPosition(0, 0, 0.002);
    yard.lenses.push(sized(port.clone().multiply(roll), 0.02));
  }
}

/** Ladder, gallery and handrail of the tall separator. */
function fitAccess({ steel, coated }: Yard): void {
  const spot = (radius: number, a: number, aside = 0): readonly [number, number] => [
    TALL.x + radius * Math.cos(a) - aside * Math.sin(a),
    TALL.y + radius * Math.sin(a) + aside * Math.cos(a),
  ];
  coated.add(
    turned(
      [
        [0.137, 0],
        [0.185, 0],
        [0.185, 0.008],
        [0.137, 0.008],
      ],
      28,
    ),
    pose(TALL.x, TALL.y, 0.7),
    GRAPHITE,
  );
  coated.add(swept(through(arc(TALL.x, TALL.y, 0.756, 0.181, TAU, 24, false)), 0.0028, 4), HERE, AMBER);
  for (let a = 0; a < 8; a++)
    steel.blocks(STEEL, [[...spot(0.181, (a / 8) * TAU), 0.731, 0.004, 0.004, 0.05, (a / 8) * TAU]]);
  for (let a = 0; a < 6; a++)
    coated.blocks(GRAPHITE, [[...spot(0.158, (a / 6) * TAU), 0.692, 0.05, 0.006, 0.018, (a / 6) * TAU]]);
  for (const side of [-0.018, 0.018])
    steel.blocks(STEEL, [[...spot(0.158, -2.6, side), 0.37, 0.006, 0.004, 0.66, -2.6]]);
  for (let i = 0; i < 12; i++)
    steel.blocks(STEEL, [[...spot(0.158, -2.6), 0.08 + i * 0.053, 0.004, 0.036, 0.004, -2.6]]);
}

function layPipework({ steel, coated }: Yard): void {
  const pipe = (corners: readonly Triple[], radius = 0.013, bend = 0.025, sides = 8): void =>
    steel.add(swept(routed(corners, bend), radius, sides), HERE, STEEL);
  // Compressor discharge, then the two let-down lines between separators.
  pipe([
    [-0.29, -0.3, 0.29],
    [-0.29, -0.3, 0.38],
    [-0.29, 0.18, 0.38],
  ]);
  pipe([
    [-0.24, 0.2, 0.56],
    [-0.24, 0.08, 0.56],
    [-0.03, 0.08, 0.56],
    [-0.03, 0.08, 0.3],
    [-0.03, 0.25, 0.3],
  ]);
  pipe([
    [0.03, 0.27, 0.19],
    [0.03, 0.1, 0.19],
    [0.235, 0.1, 0.19],
    [0.235, 0.1, 0.42],
    [0.235, 0.275, 0.42],
  ]);
  // One unbroken condenser coil from the last separator to the knock-out pot.
  pipe(
    [
      [0.3, 0.31, 0.425],
      [0.3, -0.41, 0.425],
      [0.3, -0.41, 0.388],
      [0.3, 0.045, 0.388],
      [0.3, 0.045, 0.351],
      [0.3, -0.41, 0.351],
      [0.3, -0.41, 0.314],
      [0.3, 0.1, 0.314],
      [0.42, 0.1, 0.314],
      [0.42, -0.41, 0.314],
      [0.42, -0.41, 0.351],
      [0.42, 0.045, 0.351],
      [0.42, 0.045, 0.388],
      [0.42, -0.41, 0.388],
      [0.42, -0.41, 0.425],
      [0.42, 0.33, 0.425],
    ],
    0.009,
    0.018,
    6,
  );
  // Condensate to the receiver, then suction back to the compressor.
  pipe([
    [0.42, 0.33, 0.15],
    [0.42, 0.12, 0.15],
    [0.36, 0.12, 0.15],
    [0.36, 0.04, 0.15],
  ]);
  pipe([
    [0.3, -0.125, 0.16],
    [-0.3, -0.125, 0.16],
    [-0.3, -0.19, 0.16],
  ]);
  coated.blocks(GRAPHITE, [
    [-0.12, -0.125, 0.095, 0.012, 0.012, 0.11],
    [0.16, -0.125, 0.095, 0.012, 0.012, 0.11],
  ]);
  const flanges: readonly Triple[] = [
    [-0.29, 0.156, 0.38],
    [-0.24, 0.174, 0.56],
    [-0.03, 0.225, 0.3],
    [0.03, 0.243, 0.19],
    [0.235, 0.25, 0.42],
    [0.3, 0.277, 0.425],
    [0.42, 0.3, 0.425],
    [0.42, 0.3, 0.15],
    [0.36, 0.046, 0.15],
    [-0.3, -0.18, 0.16],
  ];
  for (const [x, y, z] of flanges) steel.add(rod(0.022, 0.012, 12), pose(x, y, z, NORTH), DARK_STEEL);
  steel.add(rod(0.022, 0.012, 12), pose(0.27, -0.125, 0.16, EAST), DARK_STEEL);
  const valves: readonly Triple[] = [
    [-0.03, 0.08, 0.44],
    [0.235, 0.1, 0.3],
  ];
  for (const [x, y, z] of valves) {
    steel.add(rod(0.02, 0.034, 10), pose(x, y + 0.017, z, SOUTH), DARK_STEEL);
    steel.add(rod(0.005, 0.03, 6), pose(x, y - 0.015, z, SOUTH), STEEL);
    steel.blocks(STEEL, [[x, y - 0.043, z, 0.04, 0.003, 0.004]]);
    coated.add(swept(through(arc(x, y - 0.043, z, 0.02, TAU, 12, true)), 0.0025, 4), HERE, AMBER);
  }
  const nozzle: readonly Turn[] = [
    [0.024, 0],
    [0.024, 0.008],
    [0.013, 0.008],
    [0.013, 0.045],
    [0.019, 0.045],
    [0.019, 0.052],
    [0, 0.052],
  ];
  for (const [x, y, z] of VENTS) steel.add(turned(nozzle, 12), pose(x, y, z), STEEL);
}

function buildCondenser(yard: Yard): void {
  const { shell, steel, coated } = yard;
  const receiver = pose(0.36, -0.425, 0.15, NORTH);
  shell.add(
    turned(
      [
        [0, 0],
        [0.045, 0.006],
        [0.07, 0.024],
        [0.078, 0.045],
        [0.078, 0.06],
        [0.09, 0.06],
        [0.09, 0.078],
        [0.078, 0.078],
        [0.078, 0.397],
        [0.09, 0.397],
        [0.09, 0.415],
        [0.078, 0.415],
        [0.078, 0.43],
        [0.07, 0.451],
        [0.045, 0.469],
        [0, 0.475],
      ],
      24,
    ),
    receiver,
    OFF_WHITE,
  );
  for (const z of [0.078, 0.415]) studs(yard, receiver, 10, 0.084, z, 0.0035);
  coated.blocks(GRAPHITE, [
    [0.36, -0.28, 0.065, 0.19, 0.02, 0.05],
    [0.36, -0.06, 0.065, 0.19, 0.02, 0.05],
    [0.262, -0.435, 0.25, 0.014, 0.014, 0.42],
    [0.262, 0.065, 0.25, 0.014, 0.014, 0.42],
    [0.458, -0.435, 0.25, 0.014, 0.014, 0.42],
    [0.458, 0.065, 0.25, 0.014, 0.014, 0.42],
  ]);
  for (let i = 0; i < 14; i++) steel.blocks(STEEL, [[0.36, -0.375 + i * 0.029, 0.37, 0.172, 0.003, 0.15]]);
  shell.blocks(OFF_WHITE, [[0.36, -0.185, 0.466, 0.21, 0.515, 0.012]]);
  coated.blocks(AMBER, [
    [0.36, -0.444, 0.466, 0.21, 0.003, 0.005],
    [0.254, -0.185, 0.466, 0.003, 0.515, 0.005],
  ]);
  for (const y of [-0.32, -0.05]) {
    const deck = pose(0.36, y, 0.472);
    shell.add(
      turned(
        [
          [0.076, 0],
          [0.07, 0.03],
          [0.07, 0.034],
          [0.064, 0.034],
          [0.064, 0.002],
        ],
        20,
      ),
      deck,
      OFF_WHITE,
    );
    coated.add(
      turned(
        [
          [0.066, 0.004],
          [0, 0.004],
        ],
        20,
      ),
      deck,
      GRAPHITE,
    );
    steel.add(rod(0.014, 0.01, 8), pose(0.36, y, 0.5), DARK_STEEL);
    for (const yaw of [0, TAU / 6, TAU / 3])
      steel.blocks(STEEL, [[0.36, y, 0.506, 0.138, 0.004, 0.003, yaw]]);
  }
}

function buildCompressor(yard: Yard): void {
  const { shell, steel, coated } = yard;
  const { x, y, z } = SHAFT;
  const barrel: Turn[] = [[0.042, 0.02]];
  for (const at of [0.034, 0.068, 0.102, 0.136, 0.17])
    barrel.push([0.042, at], [0.058, at], [0.058, at + 0.008], [0.042, at + 0.008]);
  barrel.push([0.042, 0.2]);
  for (const side of [-1, 1]) {
    const row = y + side * BANK,
      bearing = y + side * 0.033,
      guard = y + side * 0.02;
    const bore = pose(-0.16, row, z, WEST);
    steel.add(
      turned(
        [
          [0, 0],
          [0.03, 0],
          [0.03, 0.012],
          [0.05, 0.012],
          [0.05, 0.022],
          [0, 0.022],
        ],
        16,
      ),
      bore,
      STEEL,
    );
    coated.add(turned(barrel, 16), bore, GRAPHITE);
    shell.add(
      turned(
        [
          [0, 0.198],
          [0.056, 0.198],
          [0.056, 0.214],
          [0.044, 0.226],
          [0.022, 0.234],
          [0, 0.236],
        ],
        16,
      ),
      bore,
      OFF_WHITE,
    );
    studs(yard, bore, 6, 0.05, 0.2185, 0.0036);
    steel.blocks(STEEL, [
      [-0.0925, row, z - 0.03, 0.135, 0.016, 0.007],
      [-0.0925, row, z + 0.03, 0.135, 0.016, 0.007],
    ]);
    steel.add(rod(0.012, 0.05, 10), pose(-0.29, row, 0.195), STEEL);
    steel.add(rod(0.022, 0.016, 12), pose(x, bearing - 0.008, z, NORTH), DARK_STEEL);
    coated.blocks(GRAPHITE, [
      [-0.215, row, 0.0775, 0.022, 0.07, 0.075],
      [-0.345, row, 0.0775, 0.022, 0.07, 0.075],
      [x, bearing, 0.1, 0.044, 0.016, 0.12],
    ]);
    // Thin amber hoops guard the flywheel without hiding it.
    const hoop = [
      new Vector3(x + 0.127, guard, 0.04),
      ...arc(x, guard, z, 0.127, Math.PI, 10, true),
      new Vector3(x - 0.127, guard, 0.04),
    ];
    coated.add(swept(through(hoop), 0.003, 4), HERE, AMBER);
  }
  shell.add(
    turned(
      [
        [0, 0],
        [0.022, 0.004],
        [0.036, 0.02],
        [0.036, 0.22],
        [0.022, 0.236],
        [0, 0.24],
      ],
      16,
    ),
    pose(-0.29, -0.42, 0.265, NORTH),
    OFF_WHITE,
  );
  // Bed plate and open skid rails: the host building stays visible between the machines.
  coated.blocks(GRAPHITE, [
    [-0.25, y, 0.0525, 0.37, 0.2, 0.025],
    [x, y, 0.02, 0.28, 0.09, 0.04],
    [0, -0.44, 0.02, 0.95, 0.03, 0.04],
    [0, -0.125, 0.02, 0.95, 0.03, 0.04],
    [0, 0.2, 0.02, 0.95, 0.03, 0.04],
    [0, 0.42, 0.02, 0.95, 0.03, 0.04],
    [-0.45, -0.01, 0.019, 0.028, 0.88, 0.038],
    [0.262, -0.01, 0.019, 0.028, 0.88, 0.038],
    [0.458, -0.01, 0.019, 0.028, 0.88, 0.038],
  ]);
  coated.blocks(AMBER, [[-0.1, -0.4555, 0.022, 0.5, 0.003, 0.006]]);
}

/** Flywheel, shaft, webs and two opposed crank pins, turning about local Y. */
function buildRotor(random: Random): BufferGeometry {
  const stock = createStock(random, 0);
  const lathe = (part: BufferGeometry, x: number, y: number, tint: Color): void =>
    stock.add(part, pose(x, y, 0, NORTH), tint);
  lathe(
    turned(
      [
        [0.09, -0.014],
        [0.112, -0.014],
        [0.115, -0.011],
        [0.115, 0.011],
        [0.112, 0.014],
        [0.09, 0.014],
        [0.09, -0.014],
      ],
      32,
    ),
    0,
    0,
    DARK_STEEL,
  );
  for (let i = 0; i < 5; i++) {
    stock.add(
      new BoxGeometry(0.074, 0.01, 0.014),
      new Matrix4().makeRotationY((i / 5) * TAU).multiply(pose(0.055, 0, 0)),
      STEEL,
    );
  }
  lathe(rod(0.022, 0.036, 12), 0, -0.018, STEEL);
  lathe(rod(0.01, 0.104, 10), 0, -0.052, STEEL);
  for (const y of [-0.058, 0.046]) lathe(rod(0.05, 0.012, 18), 0, y, DARK_STEEL);
  lathe(rod(0.009, 0.028, 8), THROW, -0.084, STEEL);
  lathe(rod(0.009, 0.028, 8), -THROW, 0.056, STEEL);
  return stock.build();
}

/** Connecting rod: crosshead eye at the origin, crank eye at +X. */
function buildConrod(random: Random): BufferGeometry {
  const stock = createStock(random, 0);
  stock.blocks(STEEL, [[CONROD / 2, 0, 0, 0.124, 0.007, 0.012]]);
  stock.add(rod(0.012, 0.013, 12), pose(0, -0.0065, 0, NORTH), STEEL);
  stock.add(rod(0.017, 0.013, 12), pose(CONROD, -0.0065, 0, NORTH), STEEL);
  return stock.build();
}

/** Domed lens with a flat chart, so that the smear texture covers it exactly once. */
function buildLens(): BufferGeometry {
  const lens = turned(
    [
      [1, 0],
      [0.6, 0.32],
      [0, 0.44],
    ],
    12,
  );
  const places = lens.getAttribute('position'),
    charts = lens.getAttribute('uv');
  for (let i = 0; i < places.count; i++)
    charts.setXY(i, places.getX(i) / 2 + 0.5, places.getY(i) / 2 + 0.5);
  return lens;
}

/** Seeded value noise in [0, 1] repeating seamlessly over the unit square. */
function tileNoise(random: Random, cells: number): (u: number, v: number) => number {
  const lattice = Array.from({ length: cells * cells }, () => random());
  const at = (x: number, y: number): number => lattice[(y % cells) * cells + (x % cells)] ?? 0;
  return (u, v) => {
    const i = Math.floor(u * cells),
      j = Math.floor(v * cells);
    const fx = MathUtils.smoothstep(u * cells - i, 0, 1),
      fy = MathUtils.smoothstep(v * cells - j, 0, 1);
    return MathUtils.lerp(
      MathUtils.lerp(at(i, j), at(i + 1, j), fx),
      MathUtils.lerp(at(i, j + 1), at(i + 1, j + 1), fx),
      fy,
    );
  };
}

function paint(size: number, shade: (u: number, v: number) => Triple): DataTexture {
  const data = new Uint8Array(size * size * 4).fill(255);
  for (let i = 0; i < size * size; i++) {
    const texel = shade((i % size) / size, Math.floor(i / size) / size);
    data.set(
      texel.map((c) => Math.round(MathUtils.clamp(c, 0, 1) * 255)),
      i * 4,
    );
  }
  const texture = new DataTexture(data, size, size);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function createRetortBank(seed: number): RetortBank {
  const random = createRandom(seed);
  const yard: Yard = {
    shell: createStock(random, 0.6),
    steel: createStock(random, 1),
    coated: createStock(random, 0.7),
    rivets: [],
    lenses: [],
  };
  for (const tower of [...HOT_TOWERS, KNOCKOUT_POT]) raiseSeparator(yard, tower, random);
  fitAccess(yard);
  layPipework(yard);
  buildCondenser(yard);
  buildCompressor(yard);

  const broad = tileNoise(random, 5),
    fine = tileNoise(random, 24);
  // Three reads roughness from green and metalness from blue.
  const wear = paint(64, (u, v) => [
    1,
    0.6 + 0.25 * broad(u, v) + 0.15 * fine(u, v),
    1 - 0.3 * broad(v, u),
  ]);
  const smear = paint(32, (u, v) => {
    const rim = Math.hypot(u - 0.5, v - 0.5) * 2;
    const heat = MathUtils.clamp(1.15 - 0.8 * broad(u, v) - 0.2 * fine(u, v) - 0.45 * rim * rim, 0.04, 1);
    return [heat, heat * (0.5 + 0.4 * heat), heat * heat * 0.45];
  });
  smear.colorSpace = SRGBColorSpace;
  const worn = { metalnessMap: wear, roughnessMap: wear };
  const shellMaterial = new MeshStandardMaterial({
    ...worn,
    vertexColors: true,
    metalness: 0.55,
    roughness: 0.55,
  });
  const steelMaterial = new MeshStandardMaterial({
    ...worn,
    vertexColors: true,
    metalness: 0.95,
    roughness: 0.5,
  });
  const coatedMaterial = new MeshStandardMaterial({
    ...worn,
    vertexColors: true,
    metalness: 0.25,
    roughness: 0.8,
  });
  // Instanced parts have their own steel: one material across both kinds makes three swap programs.
  const fittingMaterial = new MeshStandardMaterial({
    ...worn,
    color: STEEL,
    metalness: 0.95,
    roughness: 0.42,
  });
  const glassMaterial = new MeshStandardMaterial({
    color: 0x17110e,
    roughness: 0.35,
    roughnessMap: wear,
    emissive: 0xff6a1c,
    emissiveMap: smear,
  });
  const vapourMaterial = new MeshStandardMaterial({
    color: 0xb9bdba,
    roughness: 1,
    transparent: true,
    opacity: 0.17,
    depthWrite: false,
  });
  const shimmerMaterial = new MeshBasicMaterial({
    color: 0xc9b9a4,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  const group = new Group();
  group.name = 'retort-bank';
  const meshes: Mesh[] = [];
  const mount = <T extends Mesh>(name: string, mesh: T, solid: boolean): T => {
    mesh.name = `retort-${name}`;
    mesh.castShadow = solid && !(mesh instanceof InstancedMesh); // Small fittings would cost a draw for no visible shadow.
    mesh.receiveShadow = solid;
    meshes.push(mesh);
    group.add(mesh);
    return mesh;
  };
  const mountMany = (
    name: string,
    geometry: BufferGeometry,
    material: Material,
    poses: readonly Matrix4[],
    solid = true,
  ): InstancedMesh => {
    const mesh = new InstancedMesh(geometry, material, poses.length);
    poses.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    // Fixed bounds: three would cache those of the first frame and later cull moving parts.
    mesh.boundingBox = ENVELOPE.clone();
    mesh.boundingSphere = ENVELOPE.getBoundingSphere(new Sphere());
    return mount(name, mesh, solid);
  };
  mount('shell', new Mesh(yard.shell.build(), shellMaterial), true);
  mount('steel', new Mesh(yard.steel.build(), steelMaterial), true);
  mount('coated', new Mesh(yard.coated.build(), coatedMaterial), true);
  const rotor = mount('rotor', new Mesh(buildRotor(random), steelMaterial), true);
  rotor.position.set(SHAFT.x, SHAFT.y, SHAFT.z);
  mountMany(
    'rivets',
    turned(
      [
        [1, 0],
        [0.72, 0.5],
        [0, 0.75],
      ],
      5,
    ),
    fittingMaterial,
    yard.rivets,
  );
  mountMany('glasses', buildLens(), glassMaterial, yard.lenses);
  const rows = [SHAFT.y - BANK, SHAFT.y + BANK];
  const conrods = mountMany(
    'conrods',
    buildConrod(random),
    fittingMaterial,
    rows.map((y) => pose(0, y, SHAFT.z)),
  );
  // One chamfered cylinder serves, in order: 2 piston rods, 2 crossheads, 4 vent caps, 4 vent stems.
  const movers = mountMany(
    'movers',
    turned(
      [
        [0, 0],
        [0.86, 0],
        [1, 0.12],
        [1, 0.88],
        [0.86, 1],
        [0, 1],
      ],
      10,
    ),
    fittingMaterial,
    [
      ...rows.map((y) => sized(pose(0, y, SHAFT.z, WEST), 0.008, 0.12)),
      ...rows.map((y) => sized(pose(0, y, SHAFT.z, WEST), 0.024, CROSSHEAD)),
      ...VENTS.map(([x, y, z]) => sized(pose(x, y, z), 0.022, 0.01)),
      ...VENTS.map(([x, y, z]) => sized(pose(x, y, z), 0.004, 0.03)),
    ],
  );
  const puffs = mountMany(
    'vapour',
    new IcosahedronGeometry(1, 1),
    vapourMaterial,
    Array.from({ length: PUFFS }, () => pose(0, 0, 0.5)),
    false,
  );
  // Hairline helices above the hot heads: turning one about its axis reads as a rising ripple.
  const strand = Array.from(
    { length: 9 },
    (_, i) => new Vector3(0.0009 * i * Math.cos(i), 0.0009 * i * Math.sin(i), 0.01875 * i),
  );
  const shimmer = mountMany(
    'shimmer',
    swept(through(strand), 0.0009, 3),
    shimmerMaterial,
    HOT_TOWERS.flatMap(({ x, y, r, top }) =>
      [0.4, 2.5, 4.6].map((a) =>
        pose(x + r * 0.7 * Math.cos(a), y + r * 0.7 * Math.sin(a), top + r * 0.36 + 0.01),
      ),
    ),
    false,
  );
  for (const mesh of [conrods, movers, puffs, shimmer]) mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  const drift = VENTS.map(() => random() * TAU);
  const ripple = Array.from({ length: shimmer.count }, () => random() * TAU);

  const conrodPose = conrods.instanceMatrix.array,
    moverPose = movers.instanceMatrix.array;
  const puffPose = puffs.instanceMatrix.array,
    shimmerPose = shimmer.instanceMatrix.array;
  let clock = 0,
    phase = 0,
    load = 0,
    alive = 0;
  let shownPhase = Number.NaN,
    shownGlow = Number.NaN;
  let disposed = false;

  // Stable callbacks and pooled matrices: the frame loop allocates nothing.
  const poseRow = (_: number, i: number): void => {
    const angle = phase + i * Math.PI,
      o = i * 16;
    const tilt = (THROW * Math.sin(angle)) / CONROD;
    const reach = Math.sqrt(1 - tilt * tilt);
    const x = SHAFT.x + THROW * Math.cos(angle) - CONROD * reach;
    moverPose[o + 12] = x;
    moverPose[o + 44] = x + CROSSHEAD / 2; // Crossheads sit two instances after the rods.
    conrodPose[o] = reach;
    conrodPose[o + 2] = tilt;
    conrodPose[o + 8] = -tilt;
    conrodPose[o + 10] = reach;
    conrodPose[o + 12] = x;
  };
  const poseVent = ([x, y, z]: Triple, v: number): void => {
    // Runs over [0, 1] during this vent's own turn and up to 4 while the others act.
    const turn = MathUtils.euclideanModulo(phase / CYCLE - v / VENTS.length, 1) * VENTS.length;
    const lift =
      VENT_LIFT * load * MathUtils.smoothstep(turn, 0, 0.1) * (1 - MathUtils.smoothstep(turn, 0.5, 0.66));
    moverPose[(4 + v) * 16 + 14] = z + 0.052 + lift;
    moverPose[(4 + VENTS.length + v) * 16 + 14] = z + 0.026 + lift;
    for (let p = 0; p < PUFFS && load > 0; p++) {
      const age = (turn - 0.06 - p * 0.12) / 0.68; // The last puff is gone at 0.98, before the next vent opens.
      if (age <= 0 || age >= 1 || alive >= PUFFS) continue;
      const size = 0.019 * (0.55 + 0.45 * load) * Math.sin(Math.PI * Math.pow(age, 0.6)) + 1e-5;
      const bearing = (drift[v] ?? 0) + p * 0.5,
        o = alive * 16;
      puffPose[o] = size;
      puffPose[o + 5] = size;
      puffPose[o + 10] = size * 0.85;
      puffPose[o + 12] = x + 0.022 * age * Math.cos(bearing);
      puffPose[o + 13] = y + 0.022 * age * Math.sin(bearing);
      puffPose[o + 14] = z + 0.075 + 0.085 * age * (2 - age);
      alive++;
    }
  };
  const poseStrand = (offset: number, i: number): void => {
    const angle = offset - clock * 2.2,
      o = i * 16;
    shimmerPose[o] = Math.cos(angle);
    shimmerPose[o + 1] = Math.sin(angle);
    shimmerPose[o + 4] = -Math.sin(angle);
    shimmerPose[o + 5] = Math.cos(angle);
  };
  /** Rolls on to the next dead centre, then rests there with the relief sequence rewound. */
  const coast = (step: number): number => {
    const lap = phase % TAU,
      travel = TAU * IDLE_RATE * Math.abs(step);
    return lap < 1e-6 || travel >= TAU - lap - 1e-6 ? 0 : phase + travel;
  };

  const tick = (seconds: number, activity: number, reduced: boolean): void => {
    if (disposed) return;
    const now = Number.isFinite(seconds) ? MathUtils.clamp(seconds, -MAX_SECONDS, MAX_SECONDS) : clock;
    const level = Number.isFinite(activity) ? MathUtils.clamp(activity, 0, 1) : 0;
    const step = now - clock;
    clock = now;
    load = reduced ? 0 : level;
    if (reduced) phase = 0;
    else if (level === 0) phase = coast(step);
    else
      phase = MathUtils.euclideanModulo(phase + TAU * (IDLE_RATE + (1 - IDLE_RATE) * level) * step, CYCLE);
    const glow = 1.4 * Math.pow(level, 0.7) * (load > 0 ? 1 + 0.07 * Math.sin(phase) : 1);
    // A bank at rest is identical from frame to frame, so it uploads nothing either.
    if (load === 0 && !shimmer.visible && phase === shownPhase && glow === shownGlow) return;
    shownPhase = phase;
    shownGlow = glow;
    glassMaterial.emissiveIntensity = glow;
    rotor.rotation.y = -phase;
    rows.forEach(poseRow);
    alive = 0;
    VENTS.forEach(poseVent);
    ripple.forEach(poseStrand);
    puffs.count = alive;
    puffs.visible = alive > 0;
    shimmer.visible = load > 0;
    shimmerMaterial.opacity = 0.16 * load;
    conrods.instanceMatrix.needsUpdate = true;
    movers.instanceMatrix.needsUpdate = true;
    if (puffs.visible) puffs.instanceMatrix.needsUpdate = true;
    if (shimmer.visible) shimmer.instanceMatrix.needsUpdate = true;
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    for (const mesh of meshes) {
      group.remove(mesh);
      mesh.geometry.dispose();
      if (mesh instanceof InstancedMesh) mesh.dispose();
    }
    for (const owned of [
      shellMaterial,
      steelMaterial,
      coatedMaterial,
      fittingMaterial,
      glassMaterial,
      vapourMaterial,
      shimmerMaterial,
      wear,
      smear,
    ])
      owned.dispose();
  };

  tick(0, 0, false);
  return { group, tick, dispose };
}
