/** @spec docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/DAT.md §14.34 | docs/DESIGN_SYSTEM_APP.md §14.58 | docs/MANUAL_PLAN.md §10.35 */
/**
 * Rift field: a decorative band of broken industrial asteroids around and beneath a tactical board.
 *
 * Axes (local to `group`): +Y up, board on XZ, +X east, +Z south towards the camera (about 0, 11, 8).
 * Integration: add `group` to the scene, call `tick` once per frame, `dispose` on unmount. Materials are
 * PBR and the field owns no light: the host scene supplies the sun, ideally at RIFT_SUN_POSITION.
 * Inputs: `seconds` is ABSOLUTE elapsed time, not a frame delta; `reduced` is the reduced-motion choice.
 * Ownership: only the meshes, geometries and materials created here are ever modified or released.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  MathUtils,
  Matrix4,
  MeshStandardMaterial,
  OctahedronGeometry,
  Quaternion,
  TetrahedronGeometry,
  Vector3,
} from 'three';

export interface RiftField {
  readonly group: Group;
  /** Poses the field at an absolute time. Non-finite times hold the current pose; negative ones mean 0. */
  tick(seconds: number, reduced: boolean): void;
  /** Idempotent. Empties `group` of its own meshes and leaves its parent and any foreign child alone. */
  dispose(): void;
}

/** North-west of the board, seven units up. */
export const RIFT_SUN_POSITION: readonly [number, number, number] = [-6, 7, -6];
/** Inside |x| < halfWidth and |z| < halfDepth, nothing ever rises above `floor`. */
export const RIFT_CLEARANCE = { halfWidth: 7.8, halfDepth: 4.2, floor: -3 } as const;
/** Highest point any peripheral body may reach, so that none hides the board from the camera. */
export const RIFT_CEILING = 1.2;
/** Every body shares one orbit, hence one epicyclic period, in seconds. */
export const RIFT_ORBIT_PERIOD = 72;

type Random = () => number;
type Range = readonly [number, number];
type Slot = readonly [x: number, y: number, z: number, radius: number];
type NonEmpty<T> = readonly [T, ...T[]];

interface Body {
  readonly anchor: Vector3;
  /** Bounding radius: geometries fit the unit sphere and no scale component exceeds it. */
  readonly radius: number;
  readonly scale: Vector3;
  /** Radial semi-axis of the drift ellipse; the along-track one is twice as long. */
  readonly reach: number;
  readonly lift: number;
  readonly phase: number;
  readonly liftPhase: number;
  readonly rest: Quaternion;
  /** Spin axis in the body's own frame. */
  readonly axis: Vector3;
  readonly spin: number;
}

/** A metallic inclusion embedded in the surface of a host rock. */
interface Rider {
  readonly host: Body;
  readonly offset: Vector3;
  readonly turn: Quaternion;
  readonly scale: Vector3;
}

interface Scatter {
  readonly count: number;
  readonly spread: number;
  readonly radius: Range;
  readonly reach: Range;
  readonly spin: Range;
  readonly squash: number;
}

interface Band {
  readonly from: Range;
  readonly to: Range;
  /** Populated stretches; the gaps between them make the diagonal intermittent. */
  readonly clumps: NonEmpty<Range>;
}

const TAU = Math.PI * 2;
const MEAN_MOTION = TAU / RIFT_ORBIT_PERIOD;
const MAX_SECONDS = 1e9;
const STILL_SECONDS = 0;
const MARGIN = 0.05;
const TRAIL_GRAINS = 20;

// Large rocks are composed by hand, in the four corners where the diagonals leave the board. Spacing
// allows for the jitter and drift applied in makeGiant, so these bodies can never touch each other.
const QUARRY_SLOTS: readonly Slot[] = [
  [-10.6, -1.2, -6.6, 1.6],
  [9.9, -3.2, 5.2, 1.5],
  [10.9, -2.2, -6.9, 1.45],
  [-9.8, -3.4, 4.9, 1.3],
  [5.6, -2.8, -8.6, 1.25],
];
const BOULDER_SLOTS: readonly Slot[] = [
  [-8.6, -3.6, -9.4, 0.9],
  [-7.2, -2.4, -6.4, 0.8],
  [12.4, -4.8, 2.4, 0.95],
  [7, -5.2, 6.6, 0.7],
  [10.9, -2.6, -3.4, 0.85],
  [8.2, -5, -10.2, 0.9],
  [-11.6, -4.6, 1.6, 0.9],
  [-6.4, -5.4, 6.7, 0.75],
];
const BANDS: NonEmpty<Band> = [
  {
    from: [-11.5, -8],
    to: [11.5, 6.8],
    clumps: [
      [0, 0.2],
      [0.31, 0.42],
      [0.6, 0.69],
      [0.82, 1],
    ],
  },
  {
    from: [11.5, -8.5],
    to: [-11.5, 6.5],
    clumps: [
      [0, 0.22],
      [0.36, 0.44],
      [0.57, 0.7],
      [0.8, 1],
    ],
  },
];

const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);
// Scratch objects: every use is synchronous, so fields can share them and ticking allocates nothing.
const position = new Vector3();
const rotation = new Quaternion();
const spinTurn = new Quaternion();
const matrix = new Matrix4();

/** Mulberry32 over the seed's full bit pattern, so fractional seeds differ too. Non-finite seeds mean 0. */
function makeRandom(seed: number, stream: number): Random {
  const words = new Uint32Array(new Float64Array([Number.isFinite(seed) ? seed + 0 : 0]).buffer);
  let state =
    Math.imul((words[0] ?? 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((words[1] ?? 0) ^ stream, 0xc2b2ae35);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const between = (random: Random, [low, high]: Range): number => low + (high - low) * random();
const pick = <T>(random: Random, items: NonEmpty<T>): T =>
  items[Math.floor(random() * items.length)] ?? items[0];

function randomUnit(random: Random): Vector3 {
  const y = random() * 2 - 1;
  const angle = random() * TAU;
  const ring = Math.sqrt(1 - y * y);
  return new Vector3(ring * Math.cos(angle), y, ring * Math.sin(angle));
}

const randomTurn = (random: Random): Quaternion =>
  new Quaternion().setFromAxisAngle(randomUnit(random), random() * TAU);

/** Unindexed triangles, so computed normals are per facet and fractures stay sharp. */
function facetedGeometry(positions: Float32Array, colors: Float32Array): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Continuous stair profile over 0..1: benches of an open pit without cracks between facets. */
function terrace(depth: number): number {
  const level = depth * 3;
  const bench = Math.floor(level);
  return (bench + MathUtils.smoothstep(level - bench, 0.45, 1)) / 3;
}

/**
 * Breaks a unit polyhedron with fracture planes, a concave bite and surface relief. Displacement is
 * radial, positive and at most 1: the solid stays closed, outward-facing and inside the unit sphere.
 * A quarried rock also gets a narrow terraced seam around its local +Y pole.
 */
function carveRock(base: BufferGeometry, random: Random, cuts: number, quarried = false): BufferGeometry {
  const planes = Array.from({ length: cuts }, () => ({
    normal: randomUnit(random),
    depth: between(random, [0.6, 0.86]),
  }));
  const bite = randomUnit(random);
  bite.y = -Math.abs(bite.y);
  const [p0, p1, p2] = [random() * TAU, random() * TAU, random() * TAU];
  const source = base.getAttribute('position');
  const positions = new Float32Array(source.count * 3);
  const colors = new Float32Array(source.count * 3);
  const direction = new Vector3();
  let facet = 1;
  for (let i = 0; i < source.count; i += 1) {
    if (i % 3 === 0) facet = between(random, [0.75, 1.25]);
    const { x, y, z } = direction.fromBufferAttribute(source, i).normalize();
    let radius = 1;
    for (const plane of planes) {
      const facing = direction.dot(plane.normal);
      if (facing > plane.depth) radius = Math.min(radius, plane.depth / facing);
    }
    const relief =
      0.5 + 0.5 * Math.sin(5.1 * x + p0 + 2 * Math.sin(3.7 * z + p1)) * Math.cos(4.3 * y + p2);
    radius *= 1 - 0.16 * relief;
    radius *= 1 - 0.3 * MathUtils.smoothstep(direction.dot(bite), 0.6, 1);
    const seam = quarried && y > 0 ? Math.max(0, 1 - Math.hypot(x / 0.5, z / 0.3)) : 0;
    radius *= 1 - 0.36 * terrace(seam);
    const ore = Math.min(1, seam * 3);
    positions.set([x * radius, y * radius, z * radius], i * 3);
    colors.set(
      [
        facet * MathUtils.lerp(0.115, 0.3, ore),
        facet * MathUtils.lerp(0.105, 0.15, ore),
        facet * MathUtils.lerp(0.1, 0.07, ore),
      ],
      i * 3,
    );
  }
  base.dispose();
  return facetedGeometry(positions, colors);
}

/** A buckled, ribbed hull panel with real thickness, a ragged rim and a punched slot. */
function buildPlate(random: Random): BufferGeometry {
  const cols = 9;
  const rows = 6;
  const top: Vector3[] = [];
  const bottom: Vector3[] = [];
  for (let j = 0; j <= rows; j += 1) {
    for (let i = 0; i <= cols; i += 1) {
      const x = (i / cols - 0.5) * 1.44 + between(random, [-0.045, 0.045]);
      const z = (j / rows - 0.5) * 0.92 + between(random, [-0.045, 0.045]);
      const y = 0.3 * x * x + 0.16 * x * z + (i % 3 === 1 ? 0.045 : 0) + between(random, [-0.025, 0.025]);
      top.push(new Vector3(x, y + 0.02, z));
      bottom.push(new Vector3(x, y - 0.02, z));
    }
  }
  // Only rim cells and an inner slot can go missing, so what remains is always a single piece.
  const slotColumn = 3 + Math.floor(random() * 3);
  const slotRow = 2 + Math.floor(random() * 2);
  const kept = Array.from({ length: cols * rows }, (_, cell) => {
    const i = cell % cols;
    const j = Math.floor(cell / cols);
    const sideRim = i === 0 || i === cols - 1;
    const endRim = j === 0 || j === rows - 1;
    if (sideRim && endRim) return false;
    if (sideRim || endRim) return random() > 0.45;
    return j !== slotRow || Math.abs(i - slotColumn) > 1;
  });
  const solid = (i: number, j: number): boolean =>
    i >= 0 && i < cols && j >= 0 && j < rows && kept[j * cols + i] === true;
  const corner = (layer: readonly Vector3[], i: number, j: number): Vector3 => {
    const point = layer[j * (cols + 1) + i];
    if (!point) throw new RangeError('Plate corner outside the grid');
    return point;
  };
  const positions: number[] = [];
  const colors: number[] = [];
  const quad = (p: Vector3, q: Vector3, r: Vector3, s: Vector3, torn: boolean): void => {
    const rust = torn ? 0.15 : random() * random();
    const shade = torn ? 1.5 : between(random, [0.8, 1.15]);
    for (const { x, y, z } of [p, q, r, p, r, s]) {
      positions.push(x, y, z);
      colors.push(
        0.2 * shade,
        MathUtils.lerp(0.21, 0.09, rust) * shade,
        MathUtils.lerp(0.22, 0.04, rust) * shade,
      );
    }
  };
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      if (!solid(i, j)) continue;
      const [a, b] = [corner(top, i, j), corner(top, i + 1, j)];
      const [c, d] = [corner(top, i + 1, j + 1), corner(top, i, j + 1)];
      const [e, f] = [corner(bottom, i, j), corner(bottom, i + 1, j)];
      const [g, h] = [corner(bottom, i + 1, j + 1), corner(bottom, i, j + 1)];
      quad(a, d, c, b, false);
      quad(e, f, g, h, false);
      if (!solid(i, j - 1)) quad(a, b, f, e, true);
      if (!solid(i + 1, j)) quad(b, c, g, f, true);
      if (!solid(i, j + 1)) quad(c, d, h, g, true);
      if (!solid(i - 1, j)) quad(d, a, e, h, true);
    }
  }
  return facetedGeometry(new Float32Array(positions), new Float32Array(colors));
}

/** Lowers a body until its whole drift envelope respects the ceiling or, over the board, the floor. */
function settle(body: Body): Body {
  const { anchor, radius, reach, lift } = body;
  const beside =
    Math.abs(anchor.x) - 2 * reach - radius >= RIFT_CLEARANCE.halfWidth + MARGIN ||
    Math.abs(anchor.z) - reach - radius >= RIFT_CLEARANCE.halfDepth + MARGIN;
  const limit = beside ? RIFT_CEILING : RIFT_CLEARANCE.floor;
  anchor.y = Math.min(anchor.y, limit - lift - radius - MARGIN);
  return body;
}

function makeGiant(random: Random, [x, y, z, size]: Slot, quarried: boolean): Body {
  const jitter: Range = [-0.15, 0.15];
  const radius = size * between(random, [0.9, 1]);
  // Quarried rocks lean towards the camera and turn about their seam, which therefore stays in view.
  const lean = new Vector3(1, 0, between(random, [-0.4, 0.4])).normalize();
  return settle({
    anchor: new Vector3(
      x + between(random, jitter),
      y + between(random, jitter),
      z + between(random, jitter),
    ),
    radius,
    scale: new Vector3(radius, radius * between(random, [0.72, 0.9]), radius * between(random, [0.75, 1])),
    reach: between(random, [0.07, 0.12]),
    lift: between(random, [0.05, 0.12]),
    phase: random() * TAU,
    liftPhase: random() * TAU,
    rest: quarried
      ? new Quaternion().setFromAxisAngle(lean, between(random, [0.15, 0.5]))
      : randomTurn(random),
    axis: quarried ? Y_AXIS : randomUnit(random),
    spin: between(random, [0.012, 0.03]) * (random() < 0.5 ? -1 : 1),
  });
}

/** Pushes a freshly placed body off the large rocks. One bounded pass, before clearance is enforced. */
function pushOff(body: Body, giants: readonly Body[]): Body {
  for (const giant of giants) {
    const gap = body.radius + giant.radius + 2 * (body.reach + giant.reach) + body.lift + giant.lift;
    const away = body.anchor.clone().sub(giant.anchor);
    if (away.length() >= gap) continue;
    if (away.lengthSq() < 1e-6) away.set(0, -1, 0);
    body.anchor.copy(giant.anchor).add(away.setLength(gap));
  }
  return body;
}

function scatter(random: Random, spec: Scatter, giants: readonly Body[]): Body[] {
  return Array.from({ length: spec.count }, () => {
    const { from, to, clumps } = pick(random, BANDS);
    const along = between(random, pick(random, clumps));
    const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
    const across = ((random() + random() - 1) * spec.spread) / Math.hypot(dx, dz);
    // Both diagonals dive beneath the board and surface again at its corners.
    const depth = -1.2 - 5.2 * Math.sin(Math.PI * along) + between(random, [-1.2, 1.2]);
    const radius = between(random, spec.radius);
    const reach = between(random, spec.reach);
    return settle(
      pushOff(
        {
          anchor: new Vector3(
            from[0] + dx * along - dz * across,
            depth,
            from[1] + dz * along + dx * across,
          ),
          radius,
          scale: new Vector3(
            radius,
            radius * (1 - spec.squash * random()),
            radius * (1 - spec.squash * random()),
          ),
          reach,
          lift: reach * 0.6,
          phase: random() * TAU,
          liftPhase: random() * TAU,
          rest: randomTurn(random),
          axis: randomUnit(random),
          spin: between(random, spec.spin) * (random() < 0.5 ? -1 : 1),
        },
        giants,
      ),
    );
  });
}

/** Thin wake of slivers shed by a rock towards the heart of the band, following its drift with a lag. */
function makeTrail(random: Random, leader: Body): Body[] {
  const heading = new Vector3(0, -7, 0).sub(leader.anchor).normalize();
  const side = new Vector3(-heading.z, 0, heading.x).normalize();
  const length = between(random, [3.2, 4.8]);
  const bow = between(random, [-0.7, 0.7]);
  return Array.from({ length: TRAIL_GRAINS }, (_, grain) => {
    const along = (grain + random() * 0.6) / TRAIL_GRAINS;
    const radius = (0.13 - 0.07 * along) * between(random, [0.7, 1]);
    const anchor = leader.anchor
      .clone()
      .addScaledVector(heading, leader.radius * 1.05 + along * length)
      .addScaledVector(side, bow * along * along)
      .addScaledVector(randomUnit(random), 0.04 + 0.1 * along);
    return settle({
      anchor,
      radius,
      scale: new Vector3(radius, radius * 0.26, radius * 0.26),
      reach: leader.reach * (1 + along),
      lift: leader.lift,
      phase: leader.phase - 0.9 * along,
      liftPhase: leader.liftPhase - 0.9 * along,
      rest: new Quaternion().setFromUnitVectors(X_AXIS, heading),
      axis: X_AXIS,
      spin: between(random, [0.2, 0.6]),
    });
  });
}

function embed(random: Random, hosts: readonly Body[], rock: BufferGeometry, perHost: number): Rider[] {
  const surface = rock.getAttribute('position');
  return hosts.flatMap((host) =>
    Array.from({ length: perHost }, () => {
      const size = host.radius * between(random, [0.06, 0.12]);
      const vertex = Math.floor(random() * surface.count);
      return {
        host,
        offset: new Vector3()
          .fromBufferAttribute(surface, vertex)
          .multiply(host.scale)
          .multiplyScalar(0.96),
        turn: randomTurn(random),
        scale: new Vector3(size, size * between(random, [0.5, 1]), size * between(random, [0.6, 1])),
      };
    }),
  );
}

/**
 * Writes a body's pose into `position` and `rotation`. Neighbours on one circular orbit see each other
 * trace closed 2:1 ellipses (Hill's equations), while torque-free fragments spin at a constant rate.
 */
function poseBody(body: Body, seconds: number): void {
  const orbit = MEAN_MOTION * seconds;
  position.set(
    body.anchor.x + 2 * body.reach * Math.sin(orbit + body.phase),
    body.anchor.y + body.lift * Math.sin(orbit + body.liftPhase),
    body.anchor.z + body.reach * Math.cos(orbit + body.phase),
  );
  rotation.copy(body.rest).multiply(spinTurn.setFromAxisAngle(body.axis, (body.spin * seconds) % TAU));
}

export function createRiftField(seed: number): RiftField {
  const stream = (id: number): Random => makeRandom(seed, id);
  const group = new Group();
  group.name = 'rift-field';

  const rock = new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.14 });
  const metal = new MeshStandardMaterial({ color: 0x9c9488, roughness: 0.38, metalness: 0.7 });
  const hull = new MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0.6 });
  const grit = new MeshStandardMaterial({ color: 0x5d5750, roughness: 0.95, metalness: 0.1 });
  const quarryRock = carveRock(new IcosahedronGeometry(1, 7), stream(1), 11, true);
  const boulderRock = carveRock(new IcosahedronGeometry(1, 3), stream(2), 10);

  const giantRandom = stream(3);
  const quarries = QUARRY_SLOTS.map((slot) => makeGiant(giantRandom, slot, true));
  const boulders = BOULDER_SLOTS.map((slot) => makeGiant(giantRandom, slot, false));
  const giants = [...quarries, ...boulders];
  const chunks = scatter(
    stream(4),
    {
      count: 26,
      spread: 2.6,
      radius: [0.22, 0.5],
      reach: [0.15, 0.35],
      spin: [0.03, 0.12],
      squash: 0.4,
    },
    giants,
  );
  const shards = scatter(
    stream(5),
    {
      count: 90,
      spread: 3,
      radius: [0.07, 0.2],
      reach: [0.2, 0.5],
      spin: [0.1, 0.4],
      squash: 0.6,
    },
    giants,
  );
  const plates = scatter(
    stream(6),
    {
      count: 6,
      spread: 2,
      radius: [0.55, 0.85],
      reach: [0.12, 0.3],
      spin: [0.04, 0.12],
      squash: 0,
    },
    giants,
  );
  const dust = scatter(
    stream(7),
    {
      count: 240,
      spread: 4.5,
      radius: [0.02, 0.05],
      reach: [0.2, 0.6],
      spin: [0.2, 0.8],
      squash: 0.5,
    },
    [],
  );
  const trailRandom = stream(8);
  const trails = [...quarries, ...boulders.filter((_, i) => i === 1 || i === 4 || i === 6)].flatMap(
    (leader) => makeTrail(trailRandom, leader),
  );
  const riderRandom = stream(9);
  const riders = [
    ...embed(riderRandom, quarries, quarryRock, 5),
    ...embed(riderRandom, boulders, boulderRock, 2),
  ];

  const tintRandom = stream(10);
  const tint = new Color();
  const meshes: InstancedMesh[] = [];
  const addMesh = (
    name: string,
    geometry: BufferGeometry,
    material: MeshStandardMaterial,
    count: number,
  ) => {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.name = `rift-${name}`;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.matrixAutoUpdate = false;
    // Instances move, so a cached bounding sphere would go stale and cull visible rocks.
    mesh.frustumCulled = false;
    // Scenery must never intercept the pointer picks meant for the board.
    mesh.raycast = () => undefined;
    for (let i = 0; i < count; i += 1) {
      const value = between(tintRandom, [0.7, 1]);
      mesh.setColorAt(
        i,
        tint.setRGB(value, value * between(tintRandom, [0.94, 1]), value * between(tintRandom, [0.88, 1])),
      );
    }
    meshes.push(mesh);
    group.add(mesh);
    return mesh;
  };
  const chip = (base: BufferGeometry, id: number, cuts: number) => carveRock(base, stream(id), cuts);
  const layers = [
    { bodies: quarries, mesh: addMesh('quarry', quarryRock, rock, quarries.length) },
    { bodies: boulders, mesh: addMesh('boulder', boulderRock, rock, boulders.length) },
    {
      bodies: chunks,
      mesh: addMesh('chunk', chip(new IcosahedronGeometry(1, 1), 11, 8), rock, chunks.length),
    },
    {
      bodies: shards,
      mesh: addMesh('shard', chip(new IcosahedronGeometry(1, 0), 12, 5), rock, shards.length),
    },
    { bodies: plates, mesh: addMesh('plate', buildPlate(stream(13)), hull, plates.length) },
    {
      bodies: trails,
      mesh: addMesh('trail', chip(new OctahedronGeometry(1, 0), 14, 0), grit, trails.length),
    },
    { bodies: dust, mesh: addMesh('dust', chip(new TetrahedronGeometry(1, 0), 15, 0), grit, dust.length) },
  ];
  const inclusions = addMesh(
    'inclusion',
    chip(new IcosahedronGeometry(1, 0), 16, 4),
    metal,
    riders.length,
  );

  let posedAt = Number.NaN;
  let disposed = false;
  const pose = (seconds: number): void => {
    if (seconds === posedAt) return;
    posedAt = seconds;
    for (let l = 0; l < layers.length; l += 1) {
      const layer = layers[l];
      if (!layer) continue;
      for (let i = 0; i < layer.bodies.length; i += 1) {
        const body = layer.bodies[i];
        if (!body) continue;
        poseBody(body, seconds);
        layer.mesh.setMatrixAt(i, matrix.compose(position, rotation, body.scale));
      }
      layer.mesh.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < riders.length; i += 1) {
      const rider = riders[i];
      if (!rider) continue;
      poseBody(rider.host, seconds);
      // `matrix` briefly carries the host's rigid frame; keeping its scale out avoids shearing normals.
      matrix.makeRotationFromQuaternion(rotation).setPosition(position);
      position.copy(rider.offset).applyMatrix4(matrix);
      inclusions.setMatrixAt(i, matrix.compose(position, rotation.multiply(rider.turn), rider.scale));
    }
    inclusions.instanceMatrix.needsUpdate = true;
  };
  pose(STILL_SECONDS);

  return {
    group,
    tick(seconds, reduced) {
      if (disposed) return;
      if (reduced) pose(STILL_SECONDS);
      else if (Number.isFinite(seconds)) pose(MathUtils.clamp(seconds, 0, MAX_SECONDS));
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const mesh of meshes) {
        group.remove(mesh);
        mesh.geometry.dispose();
        mesh.dispose();
      }
      for (const material of [rock, metal, hull, grit]) material.dispose();
    },
  };
}
