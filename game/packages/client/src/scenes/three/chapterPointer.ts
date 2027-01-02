/** @spec docs/BACKLOG.md#O1-36 | docs/OVERHAUL.md §O1.36 | docs/DESIGN_SYSTEM_APP.md §14.50 | docs/MANUAL_PLAN.md §1/6/10.28 */
/**
 * Miniature rotary chapter indicator: a skeleton brass needle sweeping over a
 * ring of smoked glass cells, behind a small inspection port.
 *
 * Conventions
 * - centred on the origin, outer radius 1, dial in the XY plane, viewer on +Z;
 * - the first chapter sits at twelve o'clock and chapters advance clockwise;
 * - the host owns lights, camera, renderer and the textual equivalent.
 *
 * The object costs ten draw calls whatever the number of chapters.
 */
import * as THREE from 'three';

export interface ChapterPointer {
  readonly group: THREE.Group;
  /**
   * Selects a zero-based chapter among `count`. Fractions are truncated and the
   * index is clamped; a non-finite argument or a count below one is ignored.
   */
  readonly setPage: (index: number, count: number) => void;
  /**
   * Advances to an absolute time in seconds. Returns true when the picture
   * changed and has to be drawn, false once the mechanism is at rest.
   */
  readonly update: (seconds: number, reduced: boolean) => boolean;
  /** Releases every GPU resource and detaches the group. Idempotent. */
  readonly dispose: () => void;
}

/** Above this many chapters, several of them share one glass cell. */
export const MAX_SEGMENTS = 24;

const TAU = Math.PI * 2;

/** Cells shown, all dim, until the first valid selection. */
const DORMANT_SEGMENTS = 12;
/** Half-way ticks would merge into a grey band at 80 px beyond this. */
const MAX_SEGMENTS_WITH_MINOR_TICKS = 12;

// Needle dynamics: a slightly underdamped spring, about 4 % of overshoot.
const NATURAL_FREQUENCY = 14;
const DAMPING_RATIO = 0.72;
const DECAY_RATE = NATURAL_FREQUENCY * DAMPING_RATIO;
const DAMPED_FREQUENCY = NATURAL_FREQUENCY * Math.sqrt(1 - DAMPING_RATIO * DAMPING_RATIO);
/** Below these, the remaining motion is a small fraction of a pixel. */
const REST_ANGLE = 0.0015;
const REST_VELOCITY = 0.02;
const ANGLE_TOLERANCE = 1e-9;

// Dimensions, in units of the outer radius. At 80 px, 0.025 is one pixel.
const RIM_SEGMENTS = 96;
const BACK_Z = -0.16;
const FLOOR_Z = -0.1;
const FACE_RADIUS = 0.975;
const WELL_RADIUS = 0.72;
const PORT_RADIUS = 0.7;
const COVER_EDGE_Z = 0.1;
const COVER_RISE = 0.025;
const SCREW_ORBIT = 0.885;
const SCREW_HOLE_RADIUS = 0.078;
const SCREW_HEAD_RADIUS = 0.064;
const SCREW_SLOT_HALF_WIDTH = 0.013;
/** Hand-tightened look: each slot stops at its own angle. */
const SCREW_SLOT_ANGLES = [0.35, 1.1, -0.4, 2.2] as const;
const GLASS_INNER = 0.35;
const GLASS_OUTER = 0.57;
const GLASS_GAP = 0.028;
const PHOSPHOR_INSET = 0.015;
const PHOSPHOR_Z = -0.084;
const TICK_OUTER = 0.685;
const TICK_THICKNESS = 0.014;

type ProfilePoint = readonly [radius: number, z: number];

interface Part {
  readonly geometry: THREE.BufferGeometry;
  /** Grey multiplier baked in vertex colours, used as cheap occlusion. */
  readonly tint: number;
}

interface Disposable {
  dispose(): void;
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

function circlePoints(radius: number, segments: number, x = 0, y = 0): THREE.Vector2[] {
  return Array.from({ length: segments }, (_, i) => {
    const angle = (i / segments) * TAU;
    return new THREE.Vector2(x + radius * Math.cos(angle), y + radius * Math.sin(angle));
  });
}

/** Annular sector centred on +Y, listed counter-clockwise. */
function sectorPoints(inner: number, outer: number, halfAngle: number, steps: number): THREE.Vector2[] {
  const points: THREE.Vector2[] = [];
  const add = (radius: number, step: number): void => {
    const angle = Math.PI / 2 - halfAngle + (2 * halfAngle * step) / steps;
    points.push(new THREE.Vector2(radius * Math.cos(angle), radius * Math.sin(angle)));
  };
  for (let step = 0; step <= steps; step += 1) add(outer, step);
  for (let step = steps; step >= 0; step -= 1) add(inner, step);
  return points;
}

/**
 * Turns a (radius, z) profile around Z, keeping machined edges sharp.
 * A profile climbing in z faces outwards; one moving inwards faces the viewer.
 */
function revolve(profile: readonly ProfilePoint[], segments: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];

  for (let p = 1; p < profile.length; p += 1) {
    const from = profile[p - 1];
    const to = profile[p];
    if (!from || !to) continue;
    const [r0, z0] = from;
    const [r1, z1] = to;
    const length = Math.hypot(r1 - r0, z1 - z0);
    if (length === 0) continue;
    const normalRadial = (z1 - z0) / length;
    const normalZ = (r0 - r1) / length;

    const add = (radius: number, z: number, step: number): void => {
      const angle = (step / segments) * TAU;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      positions.push(radius * cos, radius * sin, z);
      normals.push(normalRadial * cos, normalRadial * sin, normalZ);
    };

    for (let s = 0; s < segments; s += 1) {
      // On the axis one of the two triangles collapses: leave it out.
      if (r0 > 0) {
        add(r0, z0, s);
        add(r0, z0, s + 1);
        add(r1, z1, s + 1);
      }
      if (r1 > 0) {
        add(r0, z0, s);
        add(r1, z1, s + 1);
        add(r1, z1, s);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}

function readAttribute(geometry: THREE.BufferGeometry, name: 'position' | 'normal'): THREE.BufferAttribute {
  const attribute = geometry.getAttribute(name);
  if (!(attribute instanceof THREE.BufferAttribute)) {
    throw new Error(`chapterPointer: missing "${name}" attribute`);
  }
  return attribute;
}

/** Joins parts sharing one material into a single draw call. Consumes them. */
function mergeParts(parts: readonly Part[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];

  for (const { geometry, tint } of parts) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const position = readAttribute(flat, 'position');
    const normal = readAttribute(flat, 'normal');
    for (let i = 0; i < position.count; i += 1) {
      positions.push(position.getX(i), position.getY(i), position.getZ(i));
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      colors.push(tint, tint, tint);
    }
    if (flat !== geometry) flat.dispose();
    geometry.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return merged;
}

// ---------------------------------------------------------------------------
// Parts
// ---------------------------------------------------------------------------

function screwPosition(index: number): THREE.Vector2 {
  const angle = Math.PI / 4 + (index * TAU) / SCREW_SLOT_ANGLES.length;
  return new THREE.Vector2(SCREW_ORBIT * Math.cos(angle), SCREW_ORBIT * Math.sin(angle));
}

/** Black-blue steel flange, drilled for the screws, and the floor of the dial. */
function createSteelGeometry(): THREE.BufferGeometry {
  const face = new THREE.Shape(circlePoints(FACE_RADIUS, RIM_SEGMENTS));
  face.holes.push(new THREE.Path(circlePoints(WELL_RADIUS, RIM_SEGMENTS)));
  SCREW_SLOT_ANGLES.forEach((_, i) => {
    const { x, y } = screwPosition(i);
    face.holes.push(new THREE.Path(circlePoints(SCREW_HOLE_RADIUS, 20, x, y)));
  });

  return mergeParts([
    { geometry: new THREE.ShapeGeometry(face), tint: 1 },
    {
      geometry: revolve(
        [
          [0, BACK_Z],
          [0.97, BACK_Z],
          [1, BACK_Z + 0.03],
          [1, -0.025],
          [FACE_RADIUS, 0],
        ],
        RIM_SEGMENTS,
      ),
      tint: 1,
    },
    {
      geometry: revolve(
        [
          [WELL_RADIUS, FLOOR_Z],
          [0, FLOOR_Z],
        ],
        RIM_SEGMENTS,
      ),
      tint: 0.5,
    },
  ]);
}

/** Graphite housing: stepped port bezel, deep inner wall and central boss. */
function createGraphiteGeometry(): THREE.BufferGeometry {
  return mergeParts([
    {
      geometry: revolve(
        [
          [0.8, 0],
          [0.8, 0.085],
          [0.785, 0.1],
          [0.765, 0.1],
          [0.765, 0.125],
          [0.75, 0.14],
          [0.725, 0.14],
          [PORT_RADIUS, 0.115],
        ],
        RIM_SEGMENTS,
      ),
      tint: 1,
    },
    {
      geometry: revolve(
        [
          [PORT_RADIUS, 0.115],
          [PORT_RADIUS, FLOOR_Z],
        ],
        RIM_SEGMENTS,
      ),
      tint: 0.45,
    },
    {
      geometry: revolve(
        [
          [0.3, FLOOR_Z],
          [0.3, -0.085],
          [0.285, -0.072],
          [0.245, -0.072],
          [0.23, FLOOR_Z],
        ],
        48,
      ),
      tint: 0.85,
    },
  ]);
}

/** Slotted flat-head screw seated in its countersink; flange surface at z = 0. */
function createScrewGeometry(): THREE.BufferGeometry {
  const slotAngle = Math.asin(SCREW_SLOT_HALF_WIDTH / SCREW_HEAD_RADIUS);
  const steps = 10;
  const halfHead = (turn: number): THREE.BufferGeometry => {
    const contour = Array.from({ length: steps + 1 }, (_, i) => {
      const angle = turn + slotAngle + ((Math.PI - 2 * slotAngle) * i) / steps;
      return new THREE.Vector2(SCREW_HEAD_RADIUS * Math.cos(angle), SCREW_HEAD_RADIUS * Math.sin(angle));
    });
    return new THREE.ExtrudeGeometry(new THREE.Shape(contour), {
      depth: 0.018,
      bevelEnabled: false,
    }).translate(0, 0, -0.032);
  };

  return mergeParts([
    { geometry: halfHead(0), tint: 1 },
    { geometry: halfHead(Math.PI), tint: 1 },
    {
      // Slot floor. It faces the viewer like the head, so only the tint tells them apart.
      geometry: revolve(
        [
          [SCREW_HEAD_RADIUS, -0.03],
          [0, -0.03],
        ],
        20,
      ),
      tint: 0.12,
    },
    {
      // Slightly wider than the drilled hole, so no crack shows at any slot angle.
      geometry: revolve(
        [
          [SCREW_HOLE_RADIUS + 0.003, 0],
          [0.06, -0.021],
        ],
        20,
      ),
      tint: 0.35,
    },
  ]);
}

/** Skeleton needle pointing to +Y: open blade, narrow neck and counterweight. */
function createNeedleShape(): THREE.Shape {
  const rightEdge: readonly (readonly [number, number])[] = [
    [0.042, -0.25],
    [0.058, -0.225],
    [0.058, -0.175],
    [0.03, -0.14],
    [0.03, -0.05],
    [0.07, 0.05],
    [0.08, 0.16],
    [0.036, 0.44],
    [0.03, 0.47],
    [0.03, 0.53],
  ];
  const right = rightEdge.map(([x, y]) => new THREE.Vector2(x, y));
  const left = rightEdge.map(([x, y]) => new THREE.Vector2(-x, y)).reverse();
  const shape = new THREE.Shape([...right, new THREE.Vector2(0, 0.585), ...left]);
  shape.holes.push(
    new THREE.Path([
      new THREE.Vector2(-0.044, 0.12),
      new THREE.Vector2(-0.05, 0.165),
      new THREE.Vector2(-0.021, 0.37),
      new THREE.Vector2(0.021, 0.37),
      new THREE.Vector2(0.05, 0.165),
      new THREE.Vector2(0.044, 0.12),
    ]),
  );
  return shape;
}

function createNeedleGeometry(shape: THREE.Shape): THREE.BufferGeometry {
  const chamfer = 0.007;
  const blade = new THREE.ExtrudeGeometry(shape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: chamfer,
    bevelSize: chamfer,
    bevelOffset: -chamfer,
    bevelSegments: 1,
  }).translate(0, 0, chamfer);

  return mergeParts([
    { geometry: blade, tint: 1 },
    {
      geometry: revolve(
        [
          [0.045, FLOOR_Z],
          [0.045, 0],
        ],
        24,
      ),
      tint: 0.4,
    },
    {
      geometry: revolve(
        [
          [0.095, -0.005],
          [0.095, 0.04],
          [0.08, 0.055],
          [0.05, 0.055],
        ],
        32,
      ),
      tint: 1,
    },
    {
      geometry: revolve(
        [
          [0.05, 0.055],
          [0.05, 0.066],
          [0.04, 0.075],
          [0, 0.075],
        ],
        32,
      ),
      tint: 0.75,
    },
  ]);
}

/** Luminous insert let into the tip of the needle. */
function createLumeGeometry(): THREE.BufferGeometry {
  return new THREE.ShapeGeometry(
    new THREE.Shape([
      new THREE.Vector2(-0.018, 0.45),
      new THREE.Vector2(0.018, 0.45),
      new THREE.Vector2(0.018, 0.53),
      new THREE.Vector2(0, 0.553),
      new THREE.Vector2(-0.018, 0.53),
    ]),
  ).translate(0, 0, 0.037);
}

/** Shallow domed port glass, with exact normals so highlights glide over it. */
function createCoverGeometry(): THREE.BufferGeometry {
  const steps = 8;
  const profile = Array.from({ length: steps + 1 }, (_, i): ProfilePoint => {
    const ratio = 1 - i / steps;
    return [PORT_RADIUS * ratio, COVER_EDGE_Z + COVER_RISE * (1 - ratio * ratio)];
  });
  const geometry = revolve(profile, 48);
  const position = readAttribute(geometry, 'position');
  const normal = readAttribute(geometry, 'normal');
  const slope = (2 * COVER_RISE) / (PORT_RADIUS * PORT_RADIUS);
  const direction = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    direction.set(slope * position.getX(i), slope * position.getY(i), 1).normalize();
    normal.setXYZ(i, direction.x, direction.y, direction.z);
  }
  return geometry;
}

function sectorHalfAngle(segments: number): number {
  return Math.PI / segments - GLASS_GAP / (GLASS_INNER + GLASS_OUTER);
}

function sectorSteps(segments: number): number {
  return Math.max(2, Math.ceil(RIM_SEGMENTS / segments));
}

function createGlassGeometry(segments: number): THREE.BufferGeometry {
  const contour = sectorPoints(GLASS_INNER, GLASS_OUTER, sectorHalfAngle(segments), sectorSteps(segments));
  const chamfer = 0.01;
  return new THREE.ExtrudeGeometry(new THREE.Shape(contour), {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: chamfer,
    bevelSize: chamfer,
    bevelOffset: -chamfer,
    bevelSegments: 1,
  }).translate(0, 0, -0.06);
}

function createPhosphorGeometry(segments: number): THREE.BufferGeometry {
  const contour = sectorPoints(
    GLASS_INNER + PHOSPHOR_INSET,
    GLASS_OUTER - PHOSPHOR_INSET,
    sectorHalfAngle(segments) - PHOSPHOR_INSET / GLASS_OUTER,
    sectorSteps(segments),
  );
  return new THREE.ShapeGeometry(new THREE.Shape(contour)).translate(0, 0, PHOSPHOR_Z);
}

// ---------------------------------------------------------------------------
// Motion
// ---------------------------------------------------------------------------

/**
 * Signed shortest rotation equivalent to `angle`, in [-PI, PI). An exact half
 * turn resolves clockwise, the reading direction, despite rounding noise.
 */
function shortestArc(angle: number): number {
  const positive = ((angle % TAU) + TAU) % TAU;
  return positive >= Math.PI - ANGLE_TOLERANCE ? positive - TAU : positive;
}

/** Closed-form damped spring: independent of the frame rate, hence repeatable. */
function sampleSpring(offset: number, velocity: number, elapsed: number): { offset: number; velocity: number } {
  const decay = Math.exp(-DECAY_RATE * elapsed);
  const cos = Math.cos(DAMPED_FREQUENCY * elapsed);
  const sin = Math.sin(DAMPED_FREQUENCY * elapsed);
  const quadrature = (velocity + DECAY_RATE * offset) / DAMPED_FREQUENCY;
  const nextOffset = decay * (offset * cos + quadrature * sin);
  const drift = decay * DAMPED_FREQUENCY * (quadrature * cos - offset * sin);
  return { offset: nextOffset, velocity: drift - DECAY_RATE * nextOffset };
}

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------

export function createChapterPointer(): ChapterPointer {
  const resources = new Set<Disposable>();
  const own = <T extends Disposable>(resource: T): T => {
    resources.add(resource);
    return resource;
  };

  const group = new THREE.Group();
  group.name = 'chapter-pointer';

  // Metalness stays below 1 so the parts keep a body colour without an environment map.
  const steelMaterial = own(
    new THREE.MeshStandardMaterial({ color: 0x1d2d42, metalness: 0.65, roughness: 0.42, vertexColors: true }),
  );
  const graphiteMaterial = own(
    new THREE.MeshStandardMaterial({ color: 0x43474d, metalness: 0.6, roughness: 0.5, vertexColors: true }),
  );
  const screwMaterial = own(
    new THREE.MeshStandardMaterial({ color: 0xa3abb3, metalness: 0.7, roughness: 0.34, vertexColors: true }),
  );
  const brassMaterial = own(
    new THREE.MeshStandardMaterial({ color: 0xd6a64c, metalness: 0.7, roughness: 0.28, vertexColors: true }),
  );
  const ivoryMaterial = own(
    new THREE.MeshStandardMaterial({
      color: 0xf0e7d0,
      metalness: 0,
      roughness: 0.7,
      emissive: 0xf0e7d0,
      emissiveIntensity: 0.16,
    }),
  );
  const phosphorMaterial = own(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
  const lumeMaterial = own(new THREE.MeshBasicMaterial({ color: 0xa6fff0, toneMapped: false }));
  const glassMaterial = own(
    new THREE.MeshStandardMaterial({
      color: 0x18211f,
      metalness: 0,
      roughness: 0.12,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    }),
  );
  const shadowMaterial = own(
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }),
  );
  const coverMaterial = own(
    new THREE.MeshStandardMaterial({
      color: 0x9fb8c0,
      metalness: 0,
      roughness: 0.08,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
    }),
  );

  const addMesh = (
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    parent: THREE.Object3D = group,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(own(geometry), material);
    mesh.name = name;
    parent.add(mesh);
    return mesh;
  };
  const addInstances = (
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    capacity: number,
  ): THREE.InstancedMesh => {
    const mesh = own(new THREE.InstancedMesh(own(geometry), material, capacity));
    mesh.name = name;
    group.add(mesh);
    return mesh;
  };

  addMesh('steel', createSteelGeometry(), steelMaterial);
  addMesh('graphite', createGraphiteGeometry(), graphiteMaterial);

  const screws = addInstances('screws', createScrewGeometry(), screwMaterial, SCREW_SLOT_ANGLES.length);
  const phosphor = addInstances('phosphor', createPhosphorGeometry(DORMANT_SEGMENTS), phosphorMaterial, MAX_SEGMENTS);
  const glass = addInstances('glass', createGlassGeometry(DORMANT_SEGMENTS), glassMaterial, MAX_SEGMENTS);
  const ticks = addInstances(
    'ticks',
    new THREE.BoxGeometry(0.022, 1, TICK_THICKNESS),
    ivoryMaterial,
    Math.max(MAX_SEGMENTS, 2 * MAX_SEGMENTS_WITH_MINOR_TICKS),
  );

  const needleShape = createNeedleShape();
  const pivot = new THREE.Group();
  pivot.name = 'needle-pivot';
  group.add(pivot);
  addMesh('needle', createNeedleGeometry(needleShape), brassMaterial, pivot);
  addMesh('needle-lume', createLumeGeometry(), lumeMaterial, pivot);

  // Baked contact shadow: it turns with the needle, but always falls to the lower right.
  const shadow = addMesh('needle-shadow', new THREE.ShapeGeometry(needleShape), shadowMaterial);
  shadow.position.set(0.02, -0.026, -0.024);
  const cover = addMesh('cover', createCoverGeometry(), coverMaterial);

  // Every layer shares one origin, so distance sorting cannot order the transparent ones.
  glass.renderOrder = 1;
  shadow.renderOrder = 2;
  cover.renderOrder = 3;

  // Scratch objects, so that selecting a chapter does not allocate per instance.
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const viewAxis = new THREE.Vector3(0, 0, 1);

  /** Places an instance at `radius` along the direction +Y turned by `angle`. */
  const placeInstance = (
    mesh: THREE.InstancedMesh,
    index: number,
    angle: number,
    radius: number,
    z: number,
    width: number,
    length: number,
  ): void => {
    position.set(-Math.sin(angle) * radius, Math.cos(angle) * radius, z);
    rotation.setFromAxisAngle(viewAxis, angle);
    scale.set(width, length, 1);
    mesh.setMatrixAt(index, matrix.compose(position, rotation, scale));
  };
  const commitInstances = (mesh: THREE.InstancedMesh, count: number): void => {
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
  };

  SCREW_SLOT_ANGLES.forEach((slotAngle, i) => {
    const { x, y } = screwPosition(i);
    position.set(x, y, 0);
    rotation.setFromAxisAngle(viewAxis, slotAngle);
    scale.set(1, 1, 1);
    screws.setMatrixAt(i, matrix.compose(position, rotation, scale));
  });
  commitInstances(screws, SCREW_SLOT_ANGLES.length);

  const replaceGeometry = (mesh: THREE.InstancedMesh, geometry: THREE.BufferGeometry): void => {
    const previous = mesh.geometry;
    mesh.geometry = own(geometry);
    resources.delete(previous);
    previous.dispose();
  };

  let segments = DORMANT_SEGMENTS;

  const layoutInstances = (): void => {
    for (let i = 0; i < segments; i += 1) {
      const angle = (-i / segments) * TAU;
      placeInstance(phosphor, i, angle, 0, 0, 1, 1);
      placeInstance(glass, i, angle, 0, 0, 1, 1);
    }
    commitInstances(phosphor, segments);
    commitInstances(glass, segments);

    const perSegment = segments <= MAX_SEGMENTS_WITH_MINOR_TICKS ? 2 : 1;
    const tickCount = segments * perSegment;
    for (let i = 0; i < tickCount; i += 1) {
      const isMajor = i % perSegment === 0;
      const length = i === 0 ? 0.09 : isMajor ? 0.075 : 0.04;
      const width = i === 0 ? 1.8 : 1;
      const z = FLOOR_Z + TICK_THICKNESS / 2;
      placeInstance(ticks, i, (-i / tickCount) * TAU, TICK_OUTER - length / 2, z, width, length);
    }
    commitInstances(ticks, tickCount);
  };

  // The three states also differ in luminance, not only in hue.
  const aheadColor = new THREE.Color(0x0f5a55);
  const passedColor = new THREE.Color(0x27b8a8);
  const currentColor = new THREE.Color(0xffb52e);

  const paintSegments = (active: number): void => {
    for (let i = 0; i < segments; i += 1) {
      phosphor.setColorAt(i, i === active ? currentColor : i < active ? passedColor : aheadColor);
    }
    if (phosphor.instanceColor) phosphor.instanceColor.needsUpdate = true;
  };

  layoutInstances();
  paintSegments(-1);

  let disposed = false;
  let dirty = true;
  /** Last accepted selection; a count of zero means none yet. */
  let pageIndex = 0;
  let pageCount = 0;

  // Current needle state, then the launch conditions of the running motion.
  let angle = 0;
  let velocity = 0;
  let home = 0;
  let target = 0;
  let moving = false;
  let startOffset = 0;
  let startVelocity = 0;
  let startedAt: number | null = null;
  let lastSeconds: number | null = null;

  const applyAngle = (): void => {
    pivot.rotation.z = angle;
    shadow.rotation.z = angle;
  };
  /** Restarts the spring from wherever the needle is, preserving its momentum. */
  const launch = (): void => {
    startOffset = angle - target;
    startVelocity = velocity;
  };
  /** Rests exactly on the selection, which also keeps the angle bounded. */
  const settle = (): void => {
    angle = home;
    target = home;
    velocity = 0;
    moving = false;
    startedAt = null;
    applyAngle();
  };

  const setPage = (index: number, count: number): void => {
    if (disposed || !Number.isFinite(index) || !Number.isFinite(count)) return;
    const nextCount = Math.trunc(count);
    if (nextCount < 1) return;
    const nextIndex = Math.min(Math.max(Math.trunc(index), 0), nextCount - 1);
    if (nextIndex === pageIndex && nextCount === pageCount) return;

    const isFirstSelection = pageCount === 0;
    pageIndex = nextIndex;
    pageCount = nextCount;
    dirty = true;

    const nextSegments = Math.min(nextCount, MAX_SEGMENTS);
    if (nextSegments !== segments) {
      segments = nextSegments;
      replaceGeometry(phosphor, createPhosphorGeometry(segments));
      replaceGeometry(glass, createGlassGeometry(segments));
      layoutInstances();
    }
    // Nearest cell to the needle; the identity as long as every chapter has its own.
    paintSegments(Math.round((nextIndex / nextCount) * segments) % segments);

    home = nextIndex === 0 ? 0 : (-nextIndex / nextCount) * TAU;
    if (isFirstSelection) {
      // Initial placement is not a change of chapter: no sweep on mount.
      settle();
      return;
    }

    const arc = shortestArc(home - angle);
    if (!moving && Math.abs(arc) < ANGLE_TOLERANCE) {
      settle();
      return;
    }
    target = angle + arc;
    launch();
    // In flight, resume from the last frame so that rapid changes never freeze the
    // needle. At rest, that frame may be long gone: the next update starts the clock.
    if (startedAt !== null) startedAt = lastSeconds;
    moving = true;
  };

  const update = (seconds: number, reduced: boolean): boolean => {
    if (disposed) return false;

    if (reduced) {
      const changed = dirty || moving;
      if (moving) settle();
      if (Number.isFinite(seconds)) lastSeconds = seconds;
      dirty = false;
      return changed;
    }

    if (!Number.isFinite(seconds)) return false;
    const previousSeconds = lastSeconds;
    lastSeconds = seconds;

    if (!moving) {
      const changed = dirty;
      dirty = false;
      return changed;
    }

    if (startedAt === null || (previousSeconds !== null && seconds < previousSeconds)) {
      // First frame of the motion, or a host clock that went backwards.
      launch();
      startedAt = seconds;
    }
    const next = sampleSpring(startOffset, startVelocity, seconds - startedAt);
    if (Math.abs(next.offset) < REST_ANGLE && Math.abs(next.velocity) < REST_VELOCITY) {
      settle();
    } else {
      angle = target + next.offset;
      velocity = next.velocity;
      applyAngle();
    }
    dirty = false;
    return true;
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    for (const resource of resources) resource.dispose();
    resources.clear();
  };

  return { group, setPage, update, dispose };
}
