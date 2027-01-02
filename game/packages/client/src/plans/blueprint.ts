/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/**
 * Blueprint press: a desk-sized machine that files a planetary building
 * blueprint card. A tapered grabber feeds the card into a tray, a brass sleeve
 * slides over it, and an optical reader glides along its punch code.
 *
 * Frames of reference
 * - World: Y up, everything stays within 1.35 of the origin.
 * - Bed: child of the root, tilted towards the viewer. X runs along the card's
 *   travel (the tray is at -X), Y climbs the slope, Z leaves the work surface.
 *   The deck's top face is z = 0 and the seated card's underside is z = CARD_Z.
 *
 * `sample` is a pure function of its arguments: no state accumulates between
 * calls, so a host may scrub, skip or replay in any order.
 */
import * as THREE from 'three';

export type BlueprintPhase = 'available' | 'packing' | 'sealed' | 'released' | 'lost';

export interface BlueprintMiniature {
  readonly root: THREE.Group;
  sample(seconds: number, phase: BlueprintPhase, progress: number, reduced: boolean): void;
  dispose(): void;
}

/** Mechanical state of the machine, in bed units and 0..1 ratios. */
export interface BlueprintPose {
  readonly cardX: number;
  readonly cardLift: number;
  readonly cardYaw: number;
  readonly cardRoll: number;
  readonly gripX: number;
  /** 0 clamped, 1 open. */
  readonly jaw: number;
  readonly sleeveX: number;
  /** 0 retracted into the deck, 1 raised behind the sleeve. */
  readonly latch: number;
  /** Hologram height, 0 folded, 1 fully raised. */
  readonly holo: number;
  /** Electrical life of the card and screen, 0 dead. */
  readonly power: number;
  readonly readerX: number;
  readonly beam: number;
  /** Weights of the ready, busy, sealed and lost signals. They add up to 1. */
  readonly signal: readonly [number, number, number, number];
}

type Pair = readonly [number, number];
type Triple = readonly [number, number, number];

// ---------------------------------------------------------------------------
// Dimensions shared by several assemblies
// ---------------------------------------------------------------------------

const BED_TILT = -0.9;
const BED_HEIGHT = 0.08;

const CARD_Z = 0.06;
const CARD_WIDTH = 0.92;
const CARD_HEIGHT = 0.62;
const CARD_THICKNESS = 0.04;

const CARD_OUT = 0.32;
const CARD_SEATED = -0.36;
/** Distance from the card's centre to the point where the jaws pinch it. */
const GRIP_OFFSET = 0.43;
const GRIP_PARKED = 0.46;
const SLEEVE_OPEN = -0.605;
const SLEEVE_SHUT = -0.325;
const READER_PARKED = -0.88;
const SCAN_CENTRE = -0.322;
const SCAN_REACH = 0.275;
const SEALED_HOLO = 0.42;
const PRESENT_SWAY = 0.008;

const PUNCH_COLUMNS = 14;
const PUNCH_ROWS = 3;
const SOCKET_CENTRES = [-0.145, 0.145] as const;
const SOCKET_PINS = 8;
const SOCKET_PITCH = 0.022;

const UPPER_HINGE: Triple = [0.17, 0, 0.15];
const LOWER_HINGE: Triple = [0.17, 0, 0.035];
const UPPER_JAW_SWING = 0.42;
const LOWER_JAW_SWING = 0.09;

/** Still frames shown per phase when motion is reduced (quarters of progress). */
const REDUCED_STEPS = 4;

// ---------------------------------------------------------------------------
// Choreography
// ---------------------------------------------------------------------------

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
const mix = (from: number, to: number, ratio: number): number => from + (to - from) * ratio;

/** Smoothstep of `value` across [start, end]. */
function ramp(value: number, start: number, end: number): number {
  const ratio = clamp01((value - start) / (end - start));
  return ratio * ratio * (3 - 2 * ratio);
}

const presentSway = (time: number): number => PRESENT_SWAY * Math.sin(time * 0.8);
const readerGlide = (time: number): number => SCAN_CENTRE + SCAN_REACH * Math.sin(time * 0.9);

/** Presented card (0) to sealed tray (1). */
function insertion(time: number, p: number): BlueprintPose {
  const presented = CARD_OUT + presentSway(time) * (1 - ramp(p, 0, 0.1));
  const cardX = mix(presented, CARD_SEATED, ramp(p, 0.12, 0.46));
  const ready = 1 - ramp(p, 0, 0.05);
  const done = ramp(p, 0.95, 1);
  return {
    cardX,
    cardLift: 0,
    cardYaw: 0,
    cardRoll: 0,
    gripX: mix(cardX + GRIP_OFFSET, GRIP_PARKED, ramp(p, 0.56, 0.7)),
    jaw: ramp(p, 0.48, 0.56),
    sleeveX: mix(SLEEVE_OPEN, SLEEVE_SHUT, ramp(p, 0.66, 0.8)),
    latch: ramp(p, 0.8, 0.86),
    holo: p < 0.5 ? 1 - ramp(p, 0, 0.12) : SEALED_HOLO * ramp(p, 0.86, 1),
    power: 1,
    readerX: mix(READER_PARKED, readerGlide(time), ramp(p, 0.8, 0.92)),
    beam: ramp(p, 0.92, 1),
    signal: [ready, 1 - ready - done, done, 0],
  };
}

/** Sealed tray (0) to presented card (1). */
function extraction(time: number, p: number): BlueprintPose {
  const cardX = mix(CARD_SEATED, CARD_OUT, ramp(p, 0.54, 0.86)) + presentSway(time) * ramp(p, 0.88, 1);
  const sealed = 1 - ramp(p, 0, 0.05);
  const done = ramp(p, 0.95, 1);
  return {
    cardX,
    cardLift: 0,
    cardYaw: 0,
    cardRoll: 0,
    gripX: p < 0.5 ? mix(GRIP_PARKED, CARD_SEATED + GRIP_OFFSET, ramp(p, 0.3, 0.44)) : cardX + GRIP_OFFSET,
    jaw: 1 - ramp(p, 0.44, 0.52),
    sleeveX: mix(SLEEVE_SHUT, SLEEVE_OPEN, ramp(p, 0.18, 0.34)),
    latch: 1 - ramp(p, 0.12, 0.18),
    holo: p < 0.5 ? SEALED_HOLO * (1 - ramp(p, 0, 0.12)) : ramp(p, 0.86, 1),
    power: 1,
    readerX: mix(readerGlide(time), READER_PARKED, ramp(p, 0.04, 0.18)),
    beam: 1 - ramp(p, 0, 0.04),
    signal: [done, 1 - sealed - done, sealed, 0],
  };
}

/** Sealed tray (0) to a dead card slipping, askew, out of the open jaws (1). */
function forfeiture(time: number, p: number): BlueprintPose {
  const base = extraction(time, Math.min(p / 0.8, 1) * 0.86);
  const slip = ramp(p, 0.82, 1);
  const power = 1 - ramp(p, 0, 0.15);
  const alarm = ramp(p, 0, 0.1);
  return {
    ...base,
    cardX: base.cardX + 0.02 * slip,
    cardLift: 0.03 * slip,
    cardYaw: -0.14 * slip,
    cardRoll: 0.07 * slip,
    jaw: Math.max(base.jaw, slip),
    power,
    beam: base.beam * power,
    signal: [0, 0, 1 - alarm, alarm],
  };
}

/**
 * Pose for one instant. Phases join without a jump: packing starts where
 * `available` stands and ends on `sealed`; `released` and `lost` start on
 * `sealed`. `progress` is ignored by the two resting phases.
 *
 * With `reduced`, the clock is ignored and progress snaps to still frames.
 */
export function blueprintPose(
  seconds: number,
  phase: BlueprintPhase,
  progress: number,
  reduced: boolean,
): BlueprintPose {
  const time = reduced || !Number.isFinite(seconds) ? 0 : seconds;
  const exact = Number.isNaN(progress) ? 0 : clamp01(progress);
  const p = reduced ? Math.round(exact * REDUCED_STEPS) / REDUCED_STEPS : exact;
  switch (phase) {
    case 'available':
      return insertion(time, 0);
    case 'packing':
      return insertion(time, p);
    case 'sealed':
      return insertion(time, 1);
    case 'released':
      return extraction(time, p);
    case 'lost':
      return forfeiture(time, p);
  }
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

/** Mulberry32: small, fast and identical on every platform. */
function randomFrom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Part {
  readonly geometry: THREE.BufferGeometry;
  readonly tint: THREE.ColorRepresentation;
}

const part = (geometry: THREE.BufferGeometry, tint: THREE.ColorRepresentation = 0xffffff): Part => ({
  geometry,
  tint,
});

/** Merges parts into one non-indexed geometry, baking each tint in vertex colours. */
function fuse(parts: readonly Part[]): THREE.BufferGeometry {
  const sources = parts.map(({ geometry, tint }) => ({
    geometry: geometry.index ? geometry.toNonIndexed() : geometry,
    color: new THREE.Color(tint),
  }));
  let total = 0;
  for (const { geometry } of sources) total += geometry.getAttribute('position').count;

  const positions = new Float32Array(total * 3);
  const normals = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);
  let offset = 0;
  for (const { geometry, color } of sources) {
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    for (let i = 0; i < position.count; i += 1) {
      positions[offset] = position.getX(i);
      positions[offset + 1] = position.getY(i);
      positions[offset + 2] = position.getZ(i);
      normals[offset] = normal.getX(i);
      normals[offset + 1] = normal.getY(i);
      normals[offset + 2] = normal.getZ(i);
      colors[offset] = color.r;
      colors[offset + 1] = color.g;
      colors[offset + 2] = color.b;
      offset += 3;
    }
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return merged;
}

/** Moves a geometry in place after rotating it about X, then Y, then Z. */
function place<T extends THREE.BufferGeometry>(
  geometry: T,
  [x, y, z]: Triple,
  [rx, ry, rz]: Triple = [0, 0, 0],
): T {
  geometry.rotateX(rx);
  geometry.rotateY(ry);
  geometry.rotateZ(rz);
  geometry.translate(x, y, z);
  return geometry;
}

function box(size: Triple, centre: Triple, rotation?: Triple): THREE.BufferGeometry {
  return place(new THREE.BoxGeometry(size[0], size[1], size[2]), centre, rotation);
}

/** Rectangle with its four corners cut, counter-clockwise. */
function clipped(width: number, height: number, cut: number): Pair[] {
  const x = width / 2;
  const y = height / 2;
  return [
    [-x + cut, -y],
    [x - cut, -y],
    [x, -y + cut],
    [x, y - cut],
    [x - cut, y],
    [-x + cut, y],
    [-x, y - cut],
    [-x, -y + cut],
  ];
}

const toVectors = (points: readonly Pair[]): THREE.Vector2[] =>
  points.map(([x, y]) => new THREE.Vector2(x, y));

/** Outline extruded from z = 0 to z = depth, with real through-holes. */
function plate(
  outline: readonly Pair[],
  depth: number,
  holes: readonly (readonly Pair[])[] = [],
): THREE.BufferGeometry {
  const shape = new THREE.Shape(toVectors(outline));
  for (const hole of holes) shape.holes.push(new THREE.Path(toVectors(hole)));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
}

/** Centred block with cut corners and a single-facet bevel that catches light. */
function slab(
  size: Triple,
  cut: number,
  bevel: number,
  centre: Triple,
  rotation?: Triple,
): THREE.BufferGeometry {
  const [width, height, thickness] = size;
  const depth = thickness - bevel * 2;
  const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(toVectors(clipped(width, height, cut))), {
    depth,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelThickness: bevel,
  });
  geometry.translate(0, 0, -depth / 2);
  return place(geometry, centre, rotation);
}

/** A (y, z) section extruded along X and centred on x = 0. */
function profileX(section: readonly Pair[], length: number): THREE.BufferGeometry {
  const geometry = plate(section, length);
  geometry.translate(0, 0, -length / 2);
  geometry.applyMatrix4(
    new THREE.Matrix4().makeBasis(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(1, 0, 0),
    ),
  );
  return geometry;
}

/** Rectangular bar joining two points. */
function strut(
  from: THREE.Vector3,
  to: THREE.Vector3,
  width: number,
  height: number,
): THREE.BufferGeometry {
  const direction = to.clone().sub(from);
  const length = direction.length();
  const geometry = new THREE.BoxGeometry(width, height, length);
  geometry.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction.normalize()),
  );
  const centre = from.clone().add(to).multiplyScalar(0.5);
  geometry.translate(centre.x, centre.y, centre.z);
  return geometry;
}

/** Cylinder or cone standing on Z, centred on `centre`. */
function post(
  topRadius: number,
  bottomRadius: number,
  height: number,
  sides: number,
  centre: Triple,
): THREE.BufferGeometry {
  return place(new THREE.CylinderGeometry(topRadius, bottomRadius, height, sides), centre, [
    Math.PI / 2,
    0,
    0,
  ]);
}

/** Displaces every vertex, then rebuilds the normals. */
function warp(
  geometry: THREE.BufferGeometry,
  move: (vertex: THREE.Vector3) => void,
): THREE.BufferGeometry {
  const position = geometry.getAttribute('position');
  const vertex = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    vertex.set(position.getX(i), position.getY(i), position.getZ(i));
    move(vertex);
    position.setXYZ(i, vertex.x, vertex.y, vertex.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Consecutive pairs of a list. */
function links<T>(points: readonly T[]): (readonly [T, T])[] {
  const pairs: (readonly [T, T])[] = [];
  points.forEach((to, index) => {
    const from = index > 0 ? points[index - 1] : undefined;
    if (from !== undefined) pairs.push([from, to]);
  });
  return pairs;
}

function transform(
  position: Triple,
  rotation: Triple = [0, 0, 0],
  scale: Triple = [1, 1, 1],
): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...position),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
    new THREE.Vector3(...scale),
  );
}

// ---------------------------------------------------------------------------
// Resource ownership
// ---------------------------------------------------------------------------

/** Creates every drawable and remembers what must be freed. */
class Kit {
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly swarms = new Set<THREE.InstancedMesh>();

  material<T extends THREE.Material>(material: T): T {
    this.materials.add(material);
    return material;
  }

  /** Lit surface whose colour comes from the vertex tints. */
  surface(roughness: number, metalness: number): THREE.MeshStandardMaterial {
    return this.material(
      new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness, metalness }),
    );
  }

  /** Self-lit, additive and never written to depth: light rather than matter. */
  light(color: THREE.ColorRepresentation, opacity: number): THREE.MeshBasicMaterial {
    return this.material(
      new THREE.MeshBasicMaterial({
        color,
        opacity,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
  }

  group(name: string, parent: THREE.Object3D): THREE.Group {
    const group = new THREE.Group();
    group.name = name;
    parent.add(group);
    return group;
  }

  mesh(
    name: string,
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
  ): THREE.Mesh {
    this.geometries.add(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    parent.add(mesh);
    return mesh;
  }

  lines(
    name: string,
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.LineBasicMaterial,
  ): THREE.LineSegments {
    this.geometries.add(geometry);
    const lines = new THREE.LineSegments(geometry, material);
    lines.name = name;
    parent.add(lines);
    return lines;
  }

  swarm(
    name: string,
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    matrices: readonly THREE.Matrix4[],
  ): THREE.InstancedMesh {
    this.geometries.add(geometry);
    const swarm = new THREE.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((matrix, index) => swarm.setMatrixAt(index, matrix));
    swarm.instanceMatrix.needsUpdate = true;
    swarm.name = name;
    this.swarms.add(swarm);
    parent.add(swarm);
    return swarm;
  }

  dispose(): void {
    for (const swarm of this.swarms) swarm.dispose();
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.swarms.clear();
    this.geometries.clear();
    this.materials.clear();
  }
}

/** Instances rewritten by `sample`; their cached bounds would go stale. */
function animated(swarm: THREE.InstancedMesh): THREE.InstancedMesh {
  swarm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  swarm.frustumCulled = false;
  return swarm;
}

interface Palette {
  readonly paint: THREE.MeshStandardMaterial;
  readonly brass: THREE.MeshStandardMaterial;
  readonly steel: THREE.MeshStandardMaterial;
  readonly gold: THREE.MeshStandardMaterial;
  readonly dull: THREE.MeshStandardMaterial;
}

// Metalness stays moderate so the metals still read without an environment map.
const createPalette = (kit: Kit): Palette => ({
  paint: kit.surface(0.52, 0.28),
  brass: kit.surface(0.34, 0.58),
  steel: kit.surface(0.3, 0.55),
  gold: kit.surface(0.24, 0.6),
  dull: kit.surface(0.86, 0.05),
});

const BRASS = 0xc9973f;
const BRASS_PALE = 0xe2bd6c;
const PATINA = 0x3a2813;
const HULL = 0x2c3a44;
const HULL_DARK = 0x17212a;
const GUNMETAL = 0x4b5661;
const STEEL = 0x9ca8b2;
const GOLD = 0xf0c65a;
const RUBBER = 0x14171a;
const IVORY = 0xe9dfc4;

// ---------------------------------------------------------------------------
// Console, instruments and CRT
// ---------------------------------------------------------------------------

const PANEL_POSITION: Triple = [0, -0.5, 0.485];
const PANEL_TILT: Triple = [-0.107, 0, 0];
const GAUGE_X = 0.5;
const LAMP_XS = [0.08, 0.17, 0.26] as const;
/** Needle angle for ready, busy, sealed and lost: readable without colour. */
const NEEDLE_ANGLES = [1.05, 0.35, -0.35, -1.05] as const;

interface ConsoleRig {
  readonly needle: THREE.Mesh;
  readonly lamps: THREE.InstancedMesh;
}

function buildConsole(kit: Kit, palette: Palette, root: THREE.Group): ConsoleRig {
  const panelMatrix = transform(PANEL_POSITION, PANEL_TILT);
  const onPanel = (geometry: THREE.BufferGeometry): THREE.BufferGeometry =>
    geometry.applyMatrix4(panelMatrix);

  const hull: Pair[] = [
    [-0.64, 0.5],
    [-0.36, 0.47],
    [-0.265, 0.339],
    [0.331, -0.413],
    [-0.64, -0.46],
  ];
  const cheek: Pair[] = [
    [-0.66, 0.53],
    [-0.35, 0.5],
    [-0.24, 0.36],
    [0.35, -0.41],
    [-0.66, -0.49],
  ];
  const body: Part[] = [
    part(profileX(hull, 1.82), HULL),
    part(onPanel(slab([1.56, 0.21, 0.02], 0.035, 0.005, [0, 0, 0.004])), HULL_DARK),
    part(onPanel(post(0.076, 0.076, 0.012, 24, [GAUGE_X, 0, 0.016])), 0x0b1014),
    part(
      strut(new THREE.Vector3(-0.46, 0.25, -0.42), new THREE.Vector3(-0.46, 0.53, -0.52), 0.14, 0.08),
      HULL_DARK,
    ),
  ];
  for (const side of [-1, 1]) {
    body.push(part(place(profileX(cheek, 0.05), [side * 0.925, 0, 0]), HULL_DARK));
    for (const z of [-0.36, 0.38]) {
      body.push(part(slab([0.16, 0.05, 0.12], 0.012, 0.006, [side * 0.78, -0.662, z]), RUBBER));
    }
  }
  kit.mesh('console-body', root, fuse(body), palette.paint);

  const trim: Part[] = [
    part(slab([1.78, 0.022, 0.024], 0.006, 0.004, [0, -0.362, 0.473]), BRASS),
    part(onPanel(place(new THREE.TorusGeometry(0.082, 0.009, 6, 24), [GAUGE_X, 0, 0.02])), BRASS_PALE),
  ];
  for (const x of LAMP_XS) {
    trim.push(part(onPanel(place(new THREE.TorusGeometry(0.034, 0.006, 5, 6), [x, 0, 0.017])), BRASS));
  }
  kit.mesh('console-trim', root, fuse(trim), palette.brass);

  const cable = (points: readonly Triple[]): Part =>
    part(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point))),
        36,
        0.014,
        7,
      ),
      RUBBER,
    );
  kit.mesh(
    'cables',
    root,
    fuse([
      cable([
        [0.93, -0.42, 0.18],
        [1.08, -0.3, 0.06],
        [1.09, 0.02, -0.14],
        [1.045, 0.3, -0.27],
        [0.96, 0.37, -0.315],
        [0.88, 0.42, -0.36],
      ]),
      cable([
        [-0.25, 0.6, -0.64],
        [-0.1, 0.4, -0.66],
        [0, 0.1, -0.56],
        [0, -0.1, -0.42],
      ]),
    ]),
    palette.dull,
  );

  const panel = kit.group('panel', root);
  panel.position.set(...PANEL_POSITION);
  panel.rotation.set(...PANEL_TILT);

  kit.swarm(
    'vent-fins',
    panel,
    fuse([part(slab([0.02, 0.13, 0.022], 0.005, 0.003, [0, 0, 0], [0, 0.5, 0]), GUNMETAL)]),
    palette.steel,
    Array.from({ length: 10 }, (_, i) => transform([-0.63 + i * 0.045, 0, 0.018])),
  );

  // Each mark has its own silhouette, ending with a diamond for "lost".
  const ticks = NEEDLE_ANGLES.map((angle, index) => {
    const size: Triple = index === 3 ? [0.016, 0.016, 0.004] : [0.004 + index * 0.003, 0.016, 0.004];
    const spin = index === 3 ? angle + Math.PI / 4 : angle;
    return part(
      box(size, [GAUGE_X - Math.sin(angle) * 0.06, Math.cos(angle) * 0.06, 0.024], [0, 0, spin]),
      IVORY,
    );
  });
  kit.mesh('gauge-marks', panel, fuse(ticks), palette.dull);

  const needle = kit.mesh(
    'gauge-needle',
    panel,
    fuse([
      part(
        plate(
          [
            [-0.006, -0.014],
            [0.006, -0.014],
            [0.0015, 0.052],
            [-0.0015, 0.052],
          ],
          0.005,
        ),
        0xe8734a,
      ),
      part(post(0.011, 0.013, 0.01, 6, [0, 0, 0.005]), BRASS_PALE),
    ]),
    palette.dull,
  );
  needle.position.set(GAUGE_X, 0, 0.027);

  const lamps = kit.swarm(
    'signal-lamps',
    panel,
    fuse([part(post(0.018, 0.028, 0.022, 6, [0, 0, 0]))]),
    kit.material(new THREE.MeshBasicMaterial({ color: 0xffffff })),
    LAMP_XS.map((x) => transform([x, 0, 0.025])),
  );
  return { needle, lamps };
}

const GLASS_HALF_WIDTH = 0.2;
const GLASS_HALF_HEIGHT = 0.13;
const GLASS_Z = 0.088;
const CRT_BARS = 9;

/** Height of the convex CRT face above its rim. */
const glassBulge = (x: number, y: number): number =>
  0.02 * (1 - (x / GLASS_HALF_WIDTH) ** 2) * (1 - (y / GLASS_HALF_HEIGHT) ** 2);

interface CrtRig {
  readonly glass: THREE.MeshStandardMaterial;
  readonly phosphor: THREE.MeshBasicMaterial;
  readonly scan: THREE.MeshBasicMaterial;
  readonly bars: THREE.InstancedMesh;
  readonly barHeights: readonly number[];
}

function buildCrt(kit: Kit, palette: Palette, root: THREE.Group, random: () => number): CrtRig {
  const crt = kit.group('crt', root);
  crt.position.set(-0.46, 0.66, -0.52);
  crt.rotation.y = 0.35;

  kit.mesh(
    'crt-housing',
    crt,
    fuse([
      part(slab([0.48, 0.32, 0.21], 0.05, 0.012, [0, 0, -0.02]), HULL),
      part(
        place(plate(clipped(0.5, 0.34, 0.045), 0.05, [clipped(0.4, 0.26, 0.03)]), [0, 0, 0.08]),
        HULL_DARK,
      ),
      part(slab([0.3, 0.012, 0.05], 0.003, 0.002, [0, 0.166, -0.03]), GUNMETAL),
    ]),
    palette.paint,
  );

  const glass = kit.material(
    new THREE.MeshStandardMaterial({
      color: 0x0a2026,
      emissive: 0x0d5a68,
      emissiveIntensity: 0.7,
      roughness: 0.16,
      metalness: 0,
    }),
  );
  const face = warp(
    new THREE.PlaneGeometry(GLASS_HALF_WIDTH * 2, GLASS_HALF_HEIGHT * 2, 14, 10),
    (vertex) => {
      vertex.z = GLASS_Z + glassBulge(vertex.x, vertex.y);
    },
  );
  kit.mesh('crt-glass', crt, fuse([part(face)]), glass);

  const scan = kit.light(0x4fd8e8, 0.16);
  const rows = Array.from({ length: 15 }, (_, i) =>
    part(
      warp(place(new THREE.PlaneGeometry(0.38, 0.0035, 14, 1), [0, -0.112 + i * 0.016, 0]), (vertex) => {
        vertex.z = GLASS_Z + 0.0025 + glassBulge(vertex.x, vertex.y);
      }),
    ),
  );
  kit.mesh('crt-scanlines', crt, fuse(rows), scan);

  const phosphor = kit.light(0x7df0ff, 0.9);
  const skyline: Pair[] = [
    [-0.15, -0.005],
    [-0.11, -0.005],
    [-0.11, 0.08],
    [-0.08, 0.08],
    [-0.08, -0.005],
    [-0.03, -0.005],
    [-0.03, 0.05],
    [0.015, 0.05],
    [0.015, -0.005],
    [0.05, -0.005],
    [0.085, 0.035],
    [0.12, -0.005],
    [0.15, -0.005],
  ];
  const skylinePoints = skyline.map(
    ([x, y]) => new THREE.Vector3(x, y, GLASS_Z + 0.005 + glassBulge(x, y)),
  );
  kit.mesh(
    'crt-drawing',
    crt,
    fuse(links(skylinePoints).map(([from, to]) => part(strut(from, to, 0.004, 0.003)))),
    phosphor,
  );

  const barHeights = Array.from({ length: CRT_BARS }, () => 0.025 + random() * 0.04);
  // Unit height, standing on y = 0, so that scale.y is the bar's height.
  const bars = animated(
    kit.swarm(
      'crt-bars',
      crt,
      fuse([part(box([0.02, 1, 0.002], [0, 0.5, 0]))]),
      phosphor,
      barHeights.map((height, i) => barMatrix(i, height)),
    ),
  );
  return { glass, phosphor, scan, bars, barHeights };
}

function barMatrix(index: number, height: number): THREE.Matrix4 {
  const x = (index - (CRT_BARS - 1) / 2) * 0.034;
  const foot = -0.1;
  return transform([x, foot, GLASS_Z + 0.004 + glassBulge(x, foot + height)], [0, 0, 0], [1, height, 1]);
}

// ---------------------------------------------------------------------------
// Bed: deck, tray, rails and sliding sleeve
// ---------------------------------------------------------------------------

interface BedRig {
  readonly latch: THREE.Mesh;
  readonly sleeve: THREE.Group;
  readonly backlight: THREE.MeshBasicMaterial;
}

function pinRows(x: number, lowZ: number): THREE.Matrix4[] {
  const matrices: THREE.Matrix4[] = [];
  for (const centre of SOCKET_CENTRES) {
    for (let i = 0; i < SOCKET_PINS; i += 1) {
      const y = centre + (i - (SOCKET_PINS - 1) / 2) * SOCKET_PITCH;
      matrices.push(transform([x, y, lowZ]), transform([x, y, lowZ + 0.013]));
    }
  }
  return matrices;
}

function buildBed(kit: Kit, palette: Palette, bed: THREE.Group): BedRig {
  const deck: Part[] = [
    part(slab([2, 1.04, 0.1], 0.05, 0.01, [0, 0, -0.05]), GUNMETAL),
    // Mating block that carries the two pin combs.
    part(slab([0.085, 0.54, 0.14], 0.014, 0.008, [-0.8875, 0, 0.07]), HULL_DARK),
  ];
  const ledge: Pair[] = [
    [0.262, -0.01],
    [0.312, -0.01],
    [0.312, 0.059],
    [0.274, 0.059],
    [0.262, 0.047],
  ];
  const wall: Pair[] = [
    [0.314, -0.01],
    [0.328, -0.01],
    [0.328, 0.082],
    [0.32, 0.09],
    [0.314, 0.09],
  ];
  for (const turn of [0, Math.PI]) {
    deck.push(
      part(place(profileX(ledge, 1.55), [-0.055, 0, 0], [0, 0, turn]), 0x5d6974),
      part(place(profileX(wall, 0.63), [-0.515, 0, 0], [0, 0, turn]), 0x6d7983),
    );
  }
  for (const x of [0.16, 0.86]) {
    deck.push(part(slab([0.03, 0.09, 0.18], 0.01, 0.005, [x, 0.5, 0.062]), HULL_DARK));
  }
  kit.mesh('tray', bed, fuse(deck), palette.paint);

  const rails: Part[] = [
    part(slab([0.99, 0.036, 0.085], 0.008, 0.005, [-0.455, -0.485, 0.0425]), STEEL),
    part(slab([0.024, 0.09, 0.05], 0.01, 0.005, [1.1, 0.5, 0.165]), STEEL),
  ];
  for (const y of [0.475, 0.525]) {
    rails.push(
      part(
        place(new THREE.CylinderGeometry(0.012, 0.012, 0.96, 10), [0.62, y, 0.165], [0, 0, Math.PI / 2]),
        STEEL,
      ),
    );
  }
  kit.mesh('rails', bed, fuse(rails), palette.steel);

  const boltSpots: Pair[] = [
    [0.93, 0.38],
    [0.93, 0.2],
    [0.93, -0.2],
    [0.93, -0.38],
    [-0.93, 0.47],
    [-0.65, 0.47],
    [-0.35, 0.47],
    [-0.05, 0.47],
    [0.25, -0.47],
    [0.55, -0.47],
    [0.85, -0.47],
  ];
  kit.swarm(
    'deck-bolts',
    bed,
    fuse([part(post(0.012, 0.015, 0.012, 6, [0, 0, 0.005]), BRASS)]),
    palette.brass,
    boltSpots.map(([x, y], i) => transform([x, y, 0], [0, 0, i * 0.4])),
  );

  // Inlaid arrows pointing towards the tray.
  const chevron: Pair[] = [
    [0, 0],
    [0.04, -0.036],
    [0.06, -0.036],
    [0.02, 0],
    [0.06, 0.036],
    [0.04, 0.036],
  ];
  kit.mesh(
    'insertion-chevrons',
    bed,
    fuse([0.34, 0.47, 0.6].map((x) => part(place(plate(chevron, 0.003), [x, -0.4, 0]), IVORY))),
    palette.dull,
  );

  kit.swarm(
    'tray-pins',
    bed,
    fuse([part(box([0.105, 0.006, 0.006], [0, 0, 0]), GOLD)]),
    palette.gold,
    pinRows(-0.7925, 0.113),
  );

  const backlight = kit.material(new THREE.MeshBasicMaterial({ color: 0xffb45a }));
  kit.mesh(
    'punch-backlight',
    bed,
    fuse([part(box([0.61, 0.096, 0.03], [-0.335, -0.212, 0.012]))]),
    backlight,
  );

  const latch = kit.mesh(
    'sleeve-latch',
    bed,
    fuse(
      [-0.385, 0.385].map((y) => part(slab([0.045, 0.04, 0.08], 0.008, 0.005, [-0.7225, y, 0]), STEEL)),
    ),
    palette.steel,
  );

  return { latch, sleeve: buildSleeve(kit, palette, bed), backlight };
}

function buildSleeve(kit: Kit, palette: Palette, bed: THREE.Group): THREE.Group {
  const sleeve = kit.group('sleeve', bed);
  const channel: Pair[] = [
    [0.335, 0.004],
    [0.42, 0.004],
    [0.42, 0.135],
    [0.385, 0.172],
    [0.295, 0.172],
    [0.285, 0.147],
    [0.335, 0.147],
  ];
  const brass: Part[] = [];
  const etching: Part[] = [];
  // Half a turn about Z yields the opposite rail without mirroring triangles.
  for (const turn of [0, Math.PI]) {
    const spin = (geometry: THREE.BufferGeometry): THREE.BufferGeometry => geometry.rotateZ(turn);
    brass.push(
      part(spin(profileX(channel, 0.74)), BRASS),
      part(spin(slab([0.06, 0.62, 0.035], 0.012, 0.006, [0.34, 0, 0.1645])), BRASS_PALE),
    );
    // Gussets give the window its cut corners.
    const legs: Pair[] = [
      [0, 0],
      [-0.04, 0],
      [0, -0.04],
    ];
    const mirrored: Pair[] = [
      [0, 0],
      [0.04, 0],
      [0, -0.04],
    ];
    brass.push(
      part(spin(place(plate(legs, 0.022), [0.311, 0.286, 0.148])), BRASS),
      part(spin(place(plate(mirrored, 0.022), [-0.311, 0.286, 0.148])), BRASS),
    );

    for (let i = 0; i < 13; i += 1) {
      const x = -0.294 + i * 0.049;
      const lean = i % 2 === 0 ? 0.65 : -0.65;
      etching.push(
        part(spin(box([0.042, 0.0045, 0.002], [x, 0.34, 0.1725], [0, 0, lean])), PATINA),
        part(spin(box([0.056, 0.002, 0.005], [x, 0.4205, 0.07], [0, lean, 0])), PATINA),
      );
    }
    for (const y of [0.308, 0.374]) {
      etching.push(part(spin(box([0.68, 0.003, 0.002], [0, y, 0.1725])), PATINA));
    }
    for (const z of [0.036, 0.104]) {
      etching.push(part(spin(box([0.7, 0.002, 0.003], [0, 0.4205, z])), PATINA));
    }
    for (const x of [0.328, 0.352]) {
      etching.push(part(spin(box([0.003, 0.5, 0.002], [x, 0, 0.1825])), PATINA));
    }
  }
  kit.mesh('sleeve-brass', sleeve, fuse(brass), palette.brass);
  kit.mesh('sleeve-etching', sleeve, fuse(etching), palette.dull);
  return sleeve;
}

// ---------------------------------------------------------------------------
// Card
// ---------------------------------------------------------------------------

interface CardRig {
  readonly group: THREE.Group;
  readonly traces: THREE.MeshBasicMaterial;
  readonly hologram: HologramRig;
}

/** Every column carries one to three holes, so the strip never reads as blank. */
function punchHoles(random: () => number): Pair[][] {
  const holes: Pair[][] = [];
  for (let column = 0; column < PUNCH_COLUMNS; column += 1) {
    const mask = 1 + Math.floor(random() * (2 ** PUNCH_ROWS - 1));
    for (let row = 0; row < PUNCH_ROWS; row += 1) {
      if ((mask & (1 << row)) === 0) continue;
      const x = -0.235 + column * 0.042;
      const y = -0.18 - row * 0.032;
      holes.push([
        [x - 0.009, y - 0.01],
        [x + 0.009, y - 0.01],
        [x + 0.009, y + 0.01],
        [x - 0.009, y + 0.01],
      ]);
    }
  }
  return holes;
}

/** Wear hugs the four edges of the cover and thins out towards the middle. */
function scratchMatrices(random: () => number, count: number): THREE.Matrix4[] {
  const centreX = 0.0325;
  const centreY = 0.0725;
  const halfX = 0.3175;
  const halfY = 0.2075;
  return Array.from({ length: count }, (_, i) => {
    const horizontal = i % 2 === 0;
    const side = random() < 0.5 ? -1 : 1;
    const inset = 0.013 + random() ** 2 * 0.045;
    const along = random() * 2 - 1;
    const length = 0.012 + random() * 0.03;
    const lean = (random() - 0.5) * 0.9;
    const x = horizontal ? along * (halfX - 0.04) : side * (halfX - inset);
    const y = horizontal ? side * (halfY - inset) : along * (halfY - 0.04);
    return transform(
      [centreX + x, centreY + y, 0.0554],
      [0, 0, horizontal ? lean : lean + Math.PI / 2],
      [length, 0.0008 + random() * 0.0012, 1],
    );
  });
}

function buildCard(kit: Kit, palette: Palette, bed: THREE.Group, random: () => number): CardRig {
  const card = kit.group('card', bed);

  // Smoked laminate: three bonded plies, visible as bands along the edge.
  const x = CARD_WIDTH / 2;
  const y = CARD_HEIGHT / 2;
  const outline: Pair[] = [
    [-x + 0.025, -y],
    [x - 0.025, -y],
    [x, -y + 0.025],
    [x, y - 0.025],
    [x - 0.025, y],
    [-x + 0.06, y],
    [-x, y - 0.06],
    [-x, -y + 0.025],
  ];
  const holes = punchHoles(random);
  const plies: readonly (readonly [number, number, number])[] = [
    [0, 0.013, 0x15181c],
    [0.013, 0.014, 0x4a3a2c],
    [0.027, CARD_THICKNESS - 0.027, 0x1b2026],
  ];
  kit.mesh(
    'card-laminate',
    card,
    fuse(plies.map(([z, depth, tint]) => part(place(plate(outline, depth, holes), [0, 0, z]), tint))),
    kit.surface(0.27, 0.16),
  );

  kit.mesh(
    'card-brass',
    card,
    fuse([
      part(slab([0.07, 0.24, 0.008], 0.012, 0.002, [0.42, 0, 0.044]), BRASS_PALE),
      part(slab([0.54, 0.012, 0.006], 0.003, 0.0015, [0.06, 0.298, 0.043]), BRASS),
      part(slab([0.54, 0.012, 0.006], 0.003, 0.0015, [0.06, -0.298, 0.043]), BRASS),
    ]),
    palette.brass,
  );

  // Two open-topped sockets, entered from -X by the tray pins.
  const sockets: Part[] = [];
  for (const centre of SOCKET_CENTRES) {
    sockets.push(
      part(box([0.155, 0.2, 0.005], [-0.3775, centre, 0.0425]), 0x0c0e10),
      part(box([0.012, 0.2, 0.035], [-0.306, centre, 0.0575]), 0x2a3036),
    );
    for (const side of [-1, 1]) {
      sockets.push(part(box([0.155, 0.012, 0.035], [-0.3775, centre + side * 0.094, 0.0575]), 0x2a3036));
    }
  }
  kit.mesh('card-sockets', card, fuse(sockets), palette.dull);
  kit.swarm(
    'card-contacts',
    card,
    fuse([part(box([0.07, 0.012, 0.009], [0, 0, 0]), GOLD)]),
    palette.gold,
    pinRows(-0.355, 0.113 - CARD_Z),
  );

  const traces = kit.material(new THREE.MeshBasicMaterial({ color: 0x3aa0ff }));
  kit.mesh('card-schematic', card, fuse(schematicParts()), traces);

  const cover = kit.mesh(
    'card-cover',
    card,
    fuse([part(slab([0.635, 0.415, 0.013], 0.03, 0.003, [0.0325, 0.0725, 0.0485]))]),
    kit.material(
      new THREE.MeshStandardMaterial({
        color: 0xcfe6f2,
        transparent: true,
        opacity: 0.15,
        roughness: 0.07,
        metalness: 0,
        depthWrite: false,
      }),
    ),
  );
  cover.renderOrder = 1;

  const scratches = kit.swarm(
    'cover-scratches',
    card,
    fuse([part(box([1, 1, 0.0006], [0, 0, 0]))]),
    kit.material(
      new THREE.MeshBasicMaterial({
        color: 0xe6f3fa,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      }),
    ),
    scratchMatrices(random, 64),
  );
  scratches.renderOrder = 2;

  return { group: card, traces, hologram: buildHologram(kit, card, random) };
}

/** Flat conduit schematic etched on the laminate, under the cover. */
function schematicParts(): Part[] {
  const runs: readonly (readonly Pair[])[] = [
    [
      [-0.27, 0.24],
      [-0.2, 0.24],
      [-0.17, 0.21],
      [-0.17, 0.09],
      [0.28, 0.09],
      [0.28, 0.01],
      [0.33, 0.01],
    ],
    [
      [-0.27, 0.12],
      [-0.23, 0.12],
      [-0.23, -0.06],
      [-0.2, -0.1],
      [0.06, -0.1],
      [0.06, 0.01],
    ],
    [
      [-0.08, 0.26],
      [-0.08, 0.17],
      [0.3, 0.17],
      [0.3, 0.25],
    ],
    [
      [-0.12, 0.09],
      [-0.12, 0.02],
      [-0.04, -0.06],
      [0.19, -0.06],
      [0.19, 0.01],
    ],
    [
      [0.06, 0.17],
      [0.06, 0.25],
      [0.18, 0.25],
      [0.18, 0.17],
    ],
    [
      [0.1, -0.1],
      [0.14, -0.12],
      [0.33, -0.12],
    ],
  ];
  const z = 0.0405;
  const parts: Part[] = [];
  for (const run of runs) {
    const points = run.map(([px, py]) => new THREE.Vector3(px, py, z));
    for (const [from, to] of links(points)) parts.push(part(strut(from, to, 0.004, 0.0016)));
    for (const end of [points[0], points.at(-1)]) {
      if (end) parts.push(part(box([0.012, 0.012, 0.002], [end.x, end.y, z], [0, 0, Math.PI / 4])));
    }
  }
  return parts;
}

// ---------------------------------------------------------------------------
// Hologram
// ---------------------------------------------------------------------------

const PULSES_PER_ROUTE = 5;

const CONDUIT_ROUTES: readonly (readonly THREE.Vector3[])[] = (
  [
    [
      [-0.17, 0.16, 0.05],
      [-0.17, 0.09, 0.05],
      [-0.17, 0.09, 0.1],
      [0.28, 0.09, 0.1],
      [0.28, 0.09, 0.03],
      [0.28, 0.01, 0.03],
      [0.19, 0.01, 0.03],
    ],
    [
      [-0.08, 0.17, 0.16],
      [0, 0.17, 0.16],
      [0, 0.17, 0.065],
      [0.3, 0.17, 0.065],
      [0.3, 0.19, 0.065],
    ],
    [
      [-0.2, -0.06, 0.03],
      [-0.2, -0.1, 0.03],
      [0.06, -0.1, 0.03],
      [0.06, 0.01, 0.03],
    ],
  ] satisfies Triple[][]
).map((route) => route.map((point) => new THREE.Vector3(...point)));

interface HologramRig {
  readonly group: THREE.Group;
  readonly fill: THREE.MeshBasicMaterial;
  readonly lines: THREE.LineBasicMaterial;
  readonly conduits: THREE.MeshBasicMaterial;
  readonly pulses: THREE.InstancedMesh;
}

function pointAlong(route: readonly THREE.Vector3[], fraction: number, out: THREE.Vector3): THREE.Vector3 {
  const spans = links(route);
  const total = spans.reduce((sum, [from, to]) => sum + from.distanceTo(to), 0);
  let remaining = fraction * total;
  for (const [from, to] of spans) {
    const span = from.distanceTo(to);
    if (remaining <= span) return out.lerpVectors(from, to, remaining / span);
    remaining -= span;
  }
  const last = route.at(-1);
  return last ? out.copy(last) : out.set(0, 0, 0);
}

function refineryVolumes(random: () => number): THREE.BufferGeometry[] {
  const stature = (): number => 0.86 + random() * 0.22;
  const volumes: THREE.BufferGeometry[] = [];

  // Distillation columns, each with a collar and a narrower head.
  const columns: readonly (readonly [number, number, number, number])[] = [
    [-0.17, 0.16, 0.034, 0.23],
    [-0.08, 0.17, 0.026, 0.19],
    [-0.12, 0.05, 0.022, 0.14],
  ];
  for (const [x, y, radius, nominal] of columns) {
    const height = nominal * stature();
    volumes.push(
      post(radius, radius, height, 10, [x, y, height / 2]),
      post(radius * 1.25, radius * 1.25, 0.008, 10, [x, y, height * 0.62]),
      post(radius * 0.45, radius, 0.024, 10, [x, y, height + 0.012]),
    );
  }

  // Spherical gas tanks on short plinths, then flat-roofed storage tanks.
  for (const x of [0.06, 0.18]) {
    volumes.push(
      place(new THREE.IcosahedronGeometry(0.044, 1), [x, 0.17, 0.066]),
      post(0.02, 0.03, 0.026, 6, [x, 0.17, 0.013]),
    );
  }
  for (const x of [0.06, 0.19]) {
    const height = 0.065 * stature();
    volumes.push(
      post(0.047, 0.047, height, 12, [x, 0.01, height / 2]),
      post(0.012, 0.047, 0.014, 12, [x, 0.01, height + 0.007]),
    );
  }

  // Control building with a stepped roof, pipe-rack trestles and flare stack.
  volumes.push(
    box([0.09, 0.07, 0.05], [-0.2, -0.055, 0.025]),
    box([0.05, 0.045, 0.024], [-0.21, -0.055, 0.062]),
  );
  for (const x of [-0.05, 0.12, 0.25]) volumes.push(box([0.008, 0.034, 0.096], [x, 0.09, 0.048]));
  volumes.push(
    post(0.006, 0.01, 0.23, 6, [0.3, 0.2, 0.115]),
    post(0.001, 0.012, 0.034, 6, [0.3, 0.2, 0.247]),
  );
  return volumes;
}

/** Edges of every volume plus the survey grid they stand on. */
function draughtLines(volumes: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const coordinates: number[] = [];
  for (const volume of volumes) {
    const position = new THREE.EdgesGeometry(volume, 12).getAttribute('position');
    for (let i = 0; i < position.count; i += 1) {
      coordinates.push(position.getX(i), position.getY(i), position.getZ(i));
    }
  }
  const [left, right, front, back] = [-0.25, 0.33, -0.12, 0.26];
  for (let i = 0; i <= 12; i += 1) {
    const x = mix(left, right, i / 12);
    coordinates.push(x, front, 0, x, back, 0);
  }
  for (let i = 0; i <= 8; i += 1) {
    const y = mix(front, back, i / 8);
    coordinates.push(left, y, 0, right, y, 0);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(coordinates), 3));
  return geometry;
}

function buildHologram(kit: Kit, card: THREE.Group, random: () => number): HologramRig {
  const group = kit.group('hologram', card);
  group.position.z = 0.058;
  const volumes = refineryVolumes(random);

  const fill = kit.light(0x1f7dff, 0.15);
  const fillMesh = kit.mesh('hologram-fill', group, fuse(volumes.map((volume) => part(volume))), fill);
  fillMesh.renderOrder = 3;

  const conduits = kit.light(0x49c4ff, 0.6);
  const conduitParts = CONDUIT_ROUTES.flatMap((route) => [
    ...links(route).map(([from, to]) => part(strut(from, to, 0.007, 0.007))),
    ...route.map((elbow) => part(box([0.011, 0.011, 0.011], [elbow.x, elbow.y, elbow.z]))),
  ]);
  const conduitMesh = kit.mesh('hologram-conduits', group, fuse(conduitParts), conduits);
  conduitMesh.renderOrder = 4;

  const lines = kit.material(
    new THREE.LineBasicMaterial({
      color: 0x8fdcff,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  kit.lines('hologram-lines', group, draughtLines(volumes), lines).renderOrder = 5;

  const pulses = animated(
    kit.swarm(
      'hologram-pulses',
      group,
      fuse([part(new THREE.OctahedronGeometry(0.009))]),
      conduits,
      Array.from({ length: CONDUIT_ROUTES.length * PULSES_PER_ROUTE }, () => new THREE.Matrix4()),
    ),
  );
  pulses.renderOrder = 6;
  return { group, fill, lines, conduits, pulses };
}

// ---------------------------------------------------------------------------
// Grabber and optical reader
// ---------------------------------------------------------------------------

interface GripperRig {
  readonly group: THREE.Group;
  readonly upper: THREE.Mesh;
  readonly lower: THREE.Mesh;
}

/** The group's origin is the pinch point: x = 0 sits over the card's grip strip. */
function buildGripper(kit: Kit, palette: Palette, bed: THREE.Group): GripperRig {
  const group = kit.group('gripper', bed);
  const across: Triple = [0, 0, 0];
  const arm: Part[] = [
    part(slab([0.15, 0.22, 0.2], 0.03, 0.012, [0.235, 0, 0.115]), 0xb9c2c6),
    part(slab([0.09, 0.12, 0.012], 0.02, 0.003, [0.235, 0, 0.22]), BRASS),
    part(place(new THREE.CylinderGeometry(0.028, 0.028, 0.24, 10), [0.17, 0, 0.15], across), GUNMETAL),
    part(place(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 10), [0.17, 0, 0.04], across), GUNMETAL),
    part(
      strut(new THREE.Vector3(0.235, 0.05, 0.225), new THREE.Vector3(0.235, 0.47, 0.235), 0.08, 0.05),
      0xb9c2c6,
    ),
    part(
      strut(new THREE.Vector3(0.195, 0.1, 0.262), new THREE.Vector3(0.195, 0.44, 0.27), 0.014, 0.014),
      STEEL,
    ),
    part(
      strut(new THREE.Vector3(0.275, 0.1, 0.262), new THREE.Vector3(0.275, 0.44, 0.27), 0.014, 0.014),
      STEEL,
    ),
    part(slab([0.16, 0.11, 0.115], 0.02, 0.01, [0.235, 0.5, 0.2125]), HULL),
  ];
  kit.mesh('gripper-arm', group, fuse(arm), palette.paint);

  // Fingers taper in plan and in thickness, from the knuckle to the tip.
  const plan: Pair[] = [
    [-0.04, -0.028],
    [0, -0.04],
    [0.19, -0.095],
    [0.19, 0.095],
    [0, 0.04],
    [-0.04, 0.028],
  ];
  const reach = (x: number): number => (x + 0.04) / 0.23;
  const upperFinger = warp(plate(plan, 1), (vertex) => {
    vertex.z = mix(0.118, mix(0.148, 0.2, reach(vertex.x)), vertex.z);
  });
  const lowerFinger = warp(plate(plan, 1), (vertex) => {
    vertex.z = mix(mix(0.028, 0.014, reach(vertex.x)), 0.05, vertex.z);
  });
  const pad = (z: number): Part => part(slab([0.055, 0.05, 0.01], 0.008, 0.002, [-0.008, 0, z]), RUBBER);

  const finger = (name: string, parts: readonly Part[], hinge: Triple): THREE.Mesh => {
    const geometry = fuse(parts);
    geometry.translate(-hinge[0], -hinge[1], -hinge[2]);
    const mesh = kit.mesh(name, group, geometry, palette.steel);
    mesh.position.set(...hinge);
    return mesh;
  };
  return {
    group,
    upper: finger('gripper-upper-jaw', [part(upperFinger, STEEL), pad(0.113)], UPPER_HINGE),
    lower: finger('gripper-lower-jaw', [part(lowerFinger, STEEL), pad(0.055)], LOWER_HINGE),
  };
}

interface ReaderRig {
  readonly group: THREE.Group;
  readonly lens: THREE.MeshBasicMaterial;
  readonly beam: THREE.Mesh;
  readonly beamLight: THREE.MeshBasicMaterial;
}

function buildReader(kit: Kit, palette: Palette, bed: THREE.Group): ReaderRig {
  const group = kit.group('reader', bed);
  const headY = -0.215;
  kit.mesh(
    'reader-body',
    group,
    fuse([
      part(slab([0.1, 0.084, 0.1], 0.016, 0.008, [0, -0.485, 0.136]), HULL),
      part(
        strut(new THREE.Vector3(0, -0.485, 0.206), new THREE.Vector3(0, headY, 0.225), 0.05, 0.028),
        0xb9c2c6,
      ),
      part(post(0.034, 0.045, 0.1, 6, [0, headY, 0.248]), HULL_DARK),
      part(post(0.04, 0.04, 0.012, 6, [0, headY, 0.292]), BRASS),
    ]),
    palette.paint,
  );

  const lens = kit.material(new THREE.MeshBasicMaterial({ color: 0xffb45a }));
  const dome = place(
    new THREE.SphereGeometry(0.026, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2),
    [0, headY, 0.297],
    [Math.PI / 2, 0, 0],
  );
  kit.mesh('reader-lens', group, fuse([part(dome)]), lens);

  const beamLight = kit.light(0xffc26e, 0.55);
  const beam = kit.mesh(
    'reader-beam',
    group,
    fuse([part(box([0.007, 0.1, 0.098], [0, headY, 0.151]))]),
    beamLight,
  );
  beam.renderOrder = 7;
  return { group, lens, beam, beamLight };
}

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------

const LIGHT = {
  ready: new THREE.Color(0x4fc3ff),
  busy: new THREE.Color(0xffb02e),
  sealed: new THREE.Color(0x5be38a),
  lost: new THREE.Color(0xff4338),
  unlit: new THREE.Color(0x10161a),
  amber: new THREE.Color(0xffb45a),
  trace: new THREE.Color(0x3aa0ff),
} as const;

function addScaled(target: THREE.Color, source: THREE.Color, amount: number): THREE.Color {
  target.r += source.r * amount;
  target.g += source.g * amount;
  target.b += source.b * amount;
  return target;
}

/**
 * Builds the machine. The same seed always gives the same punch code, refinery
 * proportions, screen histogram and scratches.
 */
export function makeBlueprint(seed: number): BlueprintMiniature {
  const random = randomFrom(seed);
  const kit = new Kit();
  const palette = createPalette(kit);

  const root = new THREE.Group();
  root.name = 'blueprint-machine';
  const console_ = buildConsole(kit, palette, root);
  const crt = buildCrt(kit, palette, root, random);

  const bed = kit.group('bed', root);
  bed.position.y = BED_HEIGHT;
  bed.rotation.x = BED_TILT;
  const tray = buildBed(kit, palette, bed);
  const card = buildCard(kit, palette, bed, random);
  const gripper = buildGripper(kit, palette, bed);
  const reader = buildReader(kit, palette, bed);
  const { hologram } = card;

  const color = new THREE.Color();
  const point = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  let disposed = false;

  const applySignals = (pose: BlueprintPose): void => {
    const [ready, busy, sealed, lost] = pose.signal;
    const [a, b, c, d] = NEEDLE_ANGLES;
    console_.needle.rotation.z = a * ready + b * busy + c * sealed + d * lost;

    // One lamp per state; "lost" lights the outer two together.
    addScaled(addScaled(color.copy(LIGHT.unlit), LIGHT.ready, ready), LIGHT.lost, lost);
    console_.lamps.setColorAt(0, color);
    addScaled(color.copy(LIGHT.unlit), LIGHT.busy, busy);
    console_.lamps.setColorAt(1, color);
    addScaled(addScaled(color.copy(LIGHT.unlit), LIGHT.sealed, sealed), LIGHT.lost, lost);
    console_.lamps.setColorAt(2, color);
    if (console_.lamps.instanceColor) console_.lamps.instanceColor.needsUpdate = true;
  };

  const applyScreen = (time: number, power: number): void => {
    crt.glass.emissiveIntensity = mix(0.06, 0.7, power);
    crt.phosphor.opacity = 0.9 * power;
    crt.scan.opacity = 0.16 * power;
    crt.barHeights.forEach((height, index) => {
      const level = 0.72 + 0.28 * Math.sin(time * 1.3 + index * 1.7);
      crt.bars.setMatrixAt(index, barMatrix(index, Math.max(0.002, height * level * power)));
    });
    crt.bars.instanceMatrix.needsUpdate = true;
  };

  const applyHologram = (time: number, pose: BlueprintPose): void => {
    const breath = 0.94 + 0.06 * Math.sin(time * 1.1);
    const strength = pose.power * Math.min(1, pose.holo * 2.4) * breath;
    hologram.group.visible = strength > 0.01;
    hologram.group.scale.z = Math.max(0.02, pose.holo);
    hologram.fill.opacity = 0.15 * strength;
    hologram.lines.opacity = 0.85 * strength;
    hologram.conduits.opacity = 0.6 * strength;
    CONDUIT_ROUTES.forEach((route, routeIndex) => {
      for (let i = 0; i < PULSES_PER_ROUTE; i += 1) {
        const travel = i / PULSES_PER_ROUTE + time * 0.07;
        pointAlong(route, travel - Math.floor(travel), point);
        matrix.makeTranslation(point.x, point.y, point.z);
        hologram.pulses.setMatrixAt(routeIndex * PULSES_PER_ROUTE + i, matrix);
      }
    });
    hologram.pulses.instanceMatrix.needsUpdate = true;
  };

  const sample = (seconds: number, phase: BlueprintPhase, progress: number, reduced: boolean): void => {
    if (disposed) return;
    const time = reduced || !Number.isFinite(seconds) ? 0 : seconds;
    const pose = blueprintPose(time, phase, progress, reduced);

    card.group.position.set(pose.cardX, 0, CARD_Z + pose.cardLift);
    card.group.rotation.set(pose.cardRoll, 0, pose.cardYaw);
    gripper.group.position.x = pose.gripX;
    gripper.upper.rotation.y = UPPER_JAW_SWING * pose.jaw;
    gripper.lower.rotation.y = -LOWER_JAW_SWING * pose.jaw;
    tray.sleeve.position.x = pose.sleeveX;
    tray.latch.position.z = mix(-0.05, 0.04, pose.latch);

    reader.group.position.x = pose.readerX;
    reader.beam.visible = pose.beam > 0.01;
    reader.beamLight.opacity = 0.55 * pose.beam;
    reader.lens.color.copy(LIGHT.amber).multiplyScalar(pose.power * mix(0.25, 1, pose.beam));
    tray.backlight.color.copy(LIGHT.amber).multiplyScalar(pose.power * mix(0.15, 0.9, pose.beam));
    card.traces.color.copy(LIGHT.trace).multiplyScalar(mix(0.1, 0.85, pose.power));

    applyHologram(time, pose);
    applyScreen(time, pose.power);
    applySignals(pose);
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    root.removeFromParent();
    root.clear();
    kit.dispose();
  };

  sample(0, 'available', 0, true);
  return { root, sample, dispose };
}
