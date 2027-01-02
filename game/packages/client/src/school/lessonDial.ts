/** @spec docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
import * as THREE from 'three';

/**
 * First-watch channel selector: the hand dial of a 1990s space television.
 *
 * Frame: centred on the local origin, +Y up, +Z toward the viewer, everything
 * inside a sphere of radius 0.9. Channels run clockwise from lower left (0) over
 * the top (3) to lower right (6); the free arc at the bottom holds the cables.
 *
 * Reading the dial never depends on hue alone:
 *  - selected channel: the blade points at it and its lamp wears a glowing ring;
 *  - completed channel: its lamp is both brighter and larger;
 *  - channel identity: one to seven engraved strokes under each lamp.
 *
 * Metals need a scene environment map to look like metal. The scene owns every
 * geometry and material below `root` and is responsible for disposing of them.
 */
export interface LessonDial {
  readonly root: THREE.Group;
  /**
   * Pose the dial. The result depends only on the arguments, never on past calls.
   *
   * @param t seconds; only drives the pulse of the selected channel.
   * @param index channel 0..6, clamped. Fractions place the blade between two
   *   detents, so a caller can ease a turn; the nearest channel is selected.
   * @param progress bitmask of completed channels, bit n for channel n.
   * @param still reduced motion: steady ring, blade always on a detent.
   */
  tick(t: number, index: number, progress: number, still: boolean): void;
}

type ProfilePoint = readonly [radius: number, height: number];

const CHANNELS = 7;
const CHANNEL_MASK = (1 << CHANNELS) - 1;
const CHANNEL_STEP = THREE.MathUtils.degToRad(40);
const TAU = Math.PI * 2;

/** Slow enough to stay far below any flashing threshold (about 0.4 Hz). */
const PULSE_PERIOD = 2.4;
const PULSE_MEAN = 0.55;
const PULSE_SWING = 0.2;

const PLATE_FRONT = 0.02;
const PLATE_RADIUS = 0.86;
const LAMP_RADIUS = 0.7;
const LAMP_CORE_Z = 0.028;
const UNLIT_CORE_SCALE = 0.6;

const STROKE_RADIUS = 0.59;
const STROKE_SPACING = 0.055;
const STROKE_WIDTH = 0.012;
const STROKE_LENGTH = 0.04;

const SLOT_ANGLES: readonly number[] = [155, 180, 205].map(THREE.MathUtils.degToRad);
const SLOT_HALF_SPAN = 0.07;
const SLOT_END_RADIUS = 0.045;
const CABLES_PER_SLOT = 2;

const SCREW_POSES: readonly number[] = [-138, -20, 20, 138].map(THREE.MathUtils.degToRad);

const SLAT_COUNT = 9;
const SLAT_PITCH = 0.034;
const SLAT_FIRST_Z = 0.082;
const RIDGES_PER_SLAT = 120;

/** Where the blade folds over the crown, and where its foot ends. */
const BLADE_FOLD = { y: 0.39, z: 0.45 } as const;
const BLADE_FOOT = { y: 0.555, z: 0.07 } as const;

const LIT_COLOR = new THREE.Color().setRGB(0.42, 1, 0.58);
const UNLIT_COLOR = new THREE.Color().setRGB(0.015, 0.03, 0.02);
const ACTIVE_COLOR = new THREE.Color().setRGB(1, 0.56, 0.12);
const LIT_SPILL = 0.22;

/** Clockwise angle from +Y of a (possibly fractional) channel position. */
function channelAngle(channel: number): number {
  return (channel - (CHANNELS - 1) / 2) * CHANNEL_STEP;
}

/** Small seeded generator (mulberry32): same seed, same wear and lamp binning. */
function seededSequence(seed: number): () => number {
  let state = Number.isFinite(seed) ? Math.trunc(seed) >>> 0 : 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 0x1_0000_0000;
  };
}

/* ------------------------------------------------------------------ */
/* Geometry                                                           */
/* ------------------------------------------------------------------ */

/**
 * Round the inner corners of a profile. LatheGeometry averages normals between
 * neighbouring segments weighted by length, so a tiny fillet also keeps the
 * large faces flat-shaded instead of smearing light across a hard edge.
 */
function filletProfile(profile: readonly ProfilePoint[], radius: number): THREE.Vector2[] {
  const steps = 4;
  const rounded: THREE.Vector2[] = [];
  profile.forEach((corner, i) => {
    const before = profile[i - 1];
    const after = profile[i + 1];
    if (before === undefined || after === undefined) {
      rounded.push(new THREE.Vector2(corner[0], corner[1]));
      return;
    }
    const toward = (other: ProfilePoint): THREE.Vector2 => {
      const dx = other[0] - corner[0];
      const dy = other[1] - corner[1];
      const length = Math.hypot(dx, dy);
      const share = Math.min(radius, length * 0.45) / length;
      return new THREE.Vector2(corner[0] + dx * share, corner[1] + dy * share);
    };
    const start = toward(before);
    const end = toward(after);
    for (let s = 0; s <= steps; s += 1) {
      const u = s / steps;
      const a = (1 - u) * (1 - u);
      const b = 2 * u * (1 - u);
      const c = u * u;
      rounded.push(
        new THREE.Vector2(
          a * start.x + b * corner[0] + c * end.x,
          a * start.y + b * corner[1] + c * end.y,
        ),
      );
    }
  });
  return rounded;
}

/** Turn a (radius, z) profile around +Z. List it from the back, outward, to the front. */
function turned(points: THREE.Vector2[], segments: number): THREE.BufferGeometry {
  const geometry = new THREE.LatheGeometry(points, segments);
  geometry.rotateX(Math.PI / 2);
  geometry.normalizeNormals();
  return geometry;
}

function circlePoints(x: number, y: number, radius: number, count: number): THREE.Vector2[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * TAU;
    return new THREE.Vector2(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  });
}

/** Rounded slot, long axis along X, counter-clockwise, without a repeated end point. */
function slotPoints(perEnd: number): THREE.Vector2[] {
  const points: THREE.Vector2[] = [];
  for (const side of [1, -1]) {
    for (let i = 0; i <= perEnd; i += 1) {
      const angle = -Math.PI / 2 + (i / perEnd) * Math.PI;
      points.push(
        new THREE.Vector2(
          side * (SLOT_HALF_SPAN + Math.cos(angle) * SLOT_END_RADIUS),
          side * Math.sin(angle) * SLOT_END_RADIUS,
        ),
      );
    }
  }
  return points;
}

/** Move points from a radial frame (+Y outward) to the dial frame. */
function toDial(points: readonly THREE.Vector2[], angle: number, radius: number): THREE.Vector2[] {
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  return points.map(
    ({ x, y }) => new THREE.Vector2(x * cos + (y + radius) * sin, -x * sin + (y + radius) * cos),
  );
}

/** Angles of the engraved strokes: channel n carries n + 1 of them. */
function strokeAngles(): number[] {
  const angles: number[] = [];
  for (let channel = 0; channel < CHANNELS; channel += 1) {
    for (let stroke = 0; stroke <= channel; stroke += 1) {
      angles.push(channelAngle(channel) + (stroke - channel / 2) * STROKE_SPACING);
    }
  }
  return angles;
}

/** Face plate with real openings: lamp sockets, cable slots and engraved strokes. */
function plateGeometry(strokes: readonly number[]): THREE.BufferGeometry {
  const plate = new THREE.Shape(circlePoints(0, 0, PLATE_RADIUS, 144));
  for (let channel = 0; channel < CHANNELS; channel += 1) {
    const socket = toDial(circlePoints(0, 0, 0.055, 32), channelAngle(channel), LAMP_RADIUS);
    plate.holes.push(new THREE.Path(socket));
  }
  for (const angle of SLOT_ANGLES) {
    plate.holes.push(new THREE.Path(toDial(slotPoints(12), angle, LAMP_RADIUS)));
  }
  const w = STROKE_WIDTH / 2;
  const h = STROKE_LENGTH / 2;
  const stroke = [
    new THREE.Vector2(-w, -h),
    new THREE.Vector2(w, -h),
    new THREE.Vector2(w, h),
    new THREE.Vector2(-w, h),
  ];
  for (const angle of strokes) {
    plate.holes.push(new THREE.Path(toDial(stroke, angle, STROKE_RADIUS)));
  }
  const geometry = new THREE.ExtrudeGeometry(plate, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelOffset: -0.004,
    bevelSegments: 2,
  });
  geometry.translate(0, 0, PLATE_FRONT - 0.036);
  return geometry;
}

function screwGeometry(): THREE.BufferGeometry {
  const radius = 0.027;
  const edge = Math.asin(0.004 / radius);
  const half = (from: number): THREE.Shape =>
    new THREE.Shape(
      Array.from({ length: 17 }, (_, i) => {
        const angle = from + edge + (i / 16) * (Math.PI - 2 * edge);
        return new THREE.Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius);
      }),
    );
  const geometry = new THREE.ExtrudeGeometry([half(0), half(Math.PI)], {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelOffset: -0.002,
    bevelSegments: 2,
  });
  geometry.translate(0, 0, PLATE_FRONT);
  return geometry;
}

function lensGeometry(): THREE.BufferGeometry {
  const steps = 12;
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (i / steps) * (Math.PI / 2);
    const radius = i === steps ? 0 : Math.cos(angle) * 0.047;
    return new THREE.Vector2(radius, 0.022 + Math.sin(angle) * 0.036);
  });
  return turned(points, 32);
}

/** Ring of light on the enamel, fading outward through vertex colours. */
function haloGeometry(): THREE.BufferGeometry {
  const inner = 0.07;
  const outer = 0.13;
  const geometry = new THREE.RingGeometry(inner, outer, 48, 8);
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) {
    const radius = Math.hypot(position.getX(i), position.getY(i));
    const fade = THREE.MathUtils.clamp((outer - radius) / (outer - inner), 0, 1);
    colors.fill(fade * fade, i * 3, i * 3 + 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** Tapered, slightly bowed stroke of unit length and width, facing +Z. */
function smearGeometry(): THREE.BufferGeometry {
  const segments = 14;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segments; i += 1) {
    const u = i / segments;
    const x = u - 0.5;
    const half = 0.5 * Math.pow(Math.max(0, Math.sin(Math.PI * u)), 0.7);
    const bow = 0.6 * (1 - 4 * x * x);
    positions.push(x, bow - half, 0, x, bow + half, 0);
    normals.push(0, 0, 1, 0, 0, 1);
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 2, a + 3, a, a + 3, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  return geometry;
}

function grommetGeometry(): THREE.BufferGeometry {
  const path = new THREE.CatmullRomCurve3(
    slotPoints(10).map(({ x, y }) => new THREE.Vector3(x, y, PLATE_FRONT)),
    true,
  );
  return new THREE.TubeGeometry(path, 72, 0.012, 8, true);
}

/** Cable rising out of its slot, bending over the grommet and into the collar. */
function cableGeometry(): THREE.BufferGeometry {
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.012, -0.07),
    new THREE.Vector3(0, 0.012, -0.02),
    new THREE.Vector3(0, -0.006, 0.03),
    new THREE.Vector3(0, -0.05, 0.06),
    new THREE.Vector3(0, -0.12, 0.055),
    new THREE.Vector3(0, -0.18, 0.035),
  ]);
  return new THREE.TubeGeometry(path, 32, 0.018, 10, false);
}

/** Unit-radius slat; instances scale it in XY only. */
function slatGeometry(halfThickness: number): THREE.BufferGeometry {
  return turned(
    filletProfile(
      [
        [0.6, -halfThickness],
        [1, -halfThickness],
        [1, halfThickness],
        [0.6, halfThickness],
      ],
      0.006,
    ),
    128,
  );
}

function bladeGeometry(): THREE.BufferGeometry {
  // Drawn as a side view (y, z), then extruded across X.
  const side = new THREE.Shape([
    new THREE.Vector2(-0.33, 0.39),
    new THREE.Vector2(-0.3, BLADE_FOLD.z),
    new THREE.Vector2(BLADE_FOLD.y, BLADE_FOLD.z),
    new THREE.Vector2(BLADE_FOOT.y, BLADE_FOOT.z),
    new THREE.Vector2(0.46, BLADE_FOOT.z),
    new THREE.Vector2(0.34, 0.38),
  ]);
  const geometry = new THREE.ExtrudeGeometry(side, {
    depth: 0.044,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelOffset: -0.006,
    bevelSegments: 3,
  });
  geometry.translate(0, 0, -0.022);
  geometry.applyMatrix4(
    new THREE.Matrix4().makeBasis(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(1, 0, 0),
    ),
  );
  return geometry;
}

/** Arrowhead seen from the front, sheared to lie along the folded blade. */
function wedgeGeometry(): THREE.BufferGeometry {
  const arrow = new THREE.Shape([
    new THREE.Vector2(-0.055, 0.4),
    new THREE.Vector2(0.055, 0.4),
    new THREE.Vector2(0, 0.562),
  ]);
  const geometry = new THREE.ExtrudeGeometry(arrow, {
    depth: 0.034,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.004,
    bevelOffset: -0.004,
    bevelSegments: 2,
  });
  const slope = (BLADE_FOOT.z - BLADE_FOLD.z) / (BLADE_FOOT.y - BLADE_FOLD.y);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i += 1) {
    const along = BLADE_FOLD.z + (position.getY(i) - BLADE_FOLD.y) * slope;
    position.setZ(i, position.getZ(i) + along - 0.007);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/* ------------------------------------------------------------------ */
/* Assembly                                                           */
/* ------------------------------------------------------------------ */

const pose = new THREE.Object3D();

/** Write one instance in a radial frame: local +Y points away from the axis. */
function placeRadially(
  mesh: THREE.InstancedMesh,
  instance: number,
  angle: number,
  radius: number,
  z: number,
  scaleX = 1,
  scaleY = 1,
  scaleZ = 1,
  twist = 0,
): void {
  pose.position.set(Math.sin(angle) * radius, Math.cos(angle) * radius, z);
  pose.rotation.set(0, 0, twist - angle);
  pose.scale.set(scaleX, scaleY, scaleZ);
  pose.updateMatrix();
  mesh.setMatrixAt(instance, pose.matrix);
}

function addMesh(
  parent: THREE.Object3D,
  name: string,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
): void {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  parent.add(mesh);
}

function addInstances(
  parent: THREE.Object3D,
  name: string,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  count: number,
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}

function chromeMaterial(): THREE.Material {
  return new THREE.MeshStandardMaterial({ color: 0xc9ced4, metalness: 1, roughness: 0.18 });
}

function anodizedMaterial(): THREE.Material {
  return new THREE.MeshStandardMaterial({ color: 0x747a83, metalness: 1, roughness: 0.42 });
}

function enamelMaterial(): THREE.Material {
  return new THREE.MeshPhysicalMaterial({
    color: 0x0c0d0f,
    metalness: 0,
    roughness: 0.38,
    clearcoat: 0.85,
    clearcoatRoughness: 0.16,
  });
}

/** Everything bolted to the set. Returns the two meshes that `tick` rewrites. */
function buildHousing(
  root: THREE.Group,
  next: () => number,
): { cores: THREE.InstancedMesh; halos: THREE.InstancedMesh } {
  const strokes = strokeAngles();
  const tint = new THREE.Color();
  // Kept apart from the single-mesh materials: sharing one material between
  // instanced and plain meshes makes the renderer switch programs every frame.
  const chromeParts = chromeMaterial();

  addMesh(
    root,
    'pan',
    turned(
      filletProfile(
        [
          [0, -0.12],
          [0.8, -0.12],
          [0.855, -0.09],
          [0.855, -0.03],
          [0.83, -0.03],
          [0.83, -0.075],
          [0, -0.075],
        ],
        0.006,
      ),
      96,
    ),
    new THREE.MeshStandardMaterial({ color: 0x08090b, metalness: 0.1, roughness: 0.85 }),
  );
  addMesh(root, 'plate', plateGeometry(strokes), enamelMaterial());
  addMesh(
    root,
    'trim',
    turned(
      filletProfile(
        [
          [0.856, -0.045],
          [0.885, -0.045],
          [0.898, -0.025],
          [0.898, 0.012],
          [0.877, 0.042],
          [0.857, 0.042],
          [0.842, 0.024],
          [0.842, 0.01],
        ],
        0.006,
      ),
      160,
    ),
    chromeMaterial(),
  );
  addMesh(
    root,
    'collar',
    turned(
      filletProfile(
        [
          [0.5, 0.016],
          [0.545, 0.016],
          [0.545, 0.036],
          [0.525, 0.05],
          [0.508, 0.05],
          [0.504, 0.044],
          [0.498, 0.044],
          [0.494, 0.05],
          [0.3, 0.05],
        ],
        0.004,
      ),
      128,
    ),
    anodizedMaterial(),
  );

  const screws = addInstances(root, 'screws', screwGeometry(), chromeParts, SCREW_POSES.length);
  SCREW_POSES.forEach((angle, i) => {
    placeRadially(screws, i, angle, 0.8, 0, 1, 1, 1, next() * Math.PI);
  });

  const inlays = addInstances(
    root,
    'stroke-inlays',
    new THREE.BoxGeometry(STROKE_WIDTH + 0.002, STROKE_LENGTH + 0.002, 0.008),
    new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0, roughness: 0.62 }),
    strokes.length,
  );
  strokes.forEach((angle, i) => {
    placeRadially(inlays, i, angle, STROKE_RADIUS, PLATE_FRONT - 0.012);
    inlays.setColorAt(i, tint.set(0xeadfc2).multiplyScalar(0.78 + next() * 0.22));
  });

  const grommets = addInstances(
    root,
    'grommets',
    grommetGeometry(),
    new THREE.MeshStandardMaterial({ color: 0x141416, metalness: 0, roughness: 0.92 }),
    SLOT_ANGLES.length,
  );
  const cables = addInstances(
    root,
    'cables',
    cableGeometry(),
    new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0, roughness: 0.58 }),
    SLOT_ANGLES.length * CABLES_PER_SLOT,
  );
  const sheaths = [0x7d2a1e, 0xb9ae93, 0x34506b, 0x8a6a22, 0x3c4a3a, 0x55585e] as const;
  SLOT_ANGLES.forEach((angle, slot) => {
    placeRadially(grommets, slot, angle, LAMP_RADIUS, 0);
    for (let lane = 0; lane < CABLES_PER_SLOT; lane += 1) {
      const instance = slot * CABLES_PER_SLOT + lane;
      const sideways = (lane === 0 ? -1 : 1) * (0.028 + next() * 0.006);
      placeRadially(
        cables,
        instance,
        angle + Math.atan2(sideways, LAMP_RADIUS),
        Math.hypot(sideways, LAMP_RADIUS),
        0,
      );
      cables.setColorAt(instance, tint.set(sheaths[instance % sheaths.length] ?? 0x55585e));
    }
  });

  const bezels = addInstances(
    root,
    'lamp-bezels',
    turned(
      filletProfile(
        [
          [0.056, 0.015],
          [0.076, 0.015],
          [0.076, 0.028],
          [0.066, 0.038],
          [0.054, 0.038],
          [0.048, 0.028],
          [0.048, 0.012],
          [0, 0.012],
        ],
        0.003,
      ),
      40,
    ),
    chromeParts,
    CHANNELS,
  );
  // Unlit material: a lamp core emits, and per-instance colour cannot drive the
  // emissive term of the lit materials.
  const cores = addInstances(
    root,
    'lamp-cores',
    new THREE.SphereGeometry(0.03, 20, 12).scale(1, 1, 0.5),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    CHANNELS,
  );

  // The transparent layers share one origin, so the renderer falls back to
  // creation order: wear, then light spill, then glass.
  const smearsPerGap = 5;
  const smears = addInstances(
    root,
    'smears',
    smearGeometry(),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0,
      roughness: 0.7,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    }),
    (CHANNELS - 1) * smearsPerGap,
  );
  for (let i = 0; i < smears.count; i += 1) {
    // Rubbed paint gathers between the lamps, clear of every opening.
    const gap = Math.floor(i / smearsPerGap) + 0.5;
    const angle = channelAngle(gap) + (next() - 0.5) * 0.17;
    const radius = 0.65 + next() * 0.085;
    const length = 0.05 + next() * 0.075;
    const width = 0.003 + next() * 0.006;
    const twist = (next() - 0.5) * 0.9;
    placeRadially(smears, i, angle, radius, PLATE_FRONT + 0.0008, length, width, 1, twist);
    smears.setColorAt(i, tint.set(0xd8cba8).multiplyScalar(0.35 + next() * 0.65));
  }

  const halos = addInstances(
    root,
    'lamp-halos',
    haloGeometry(),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
    CHANNELS,
  );
  const lenses = addInstances(
    root,
    'lamp-lenses',
    lensGeometry(),
    new THREE.MeshPhysicalMaterial({
      color: 0xdfe9e2,
      metalness: 0,
      roughness: 0.08,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    }),
    CHANNELS,
  );
  for (let channel = 0; channel < CHANNELS; channel += 1) {
    const angle = channelAngle(channel);
    placeRadially(bezels, channel, angle, LAMP_RADIUS, 0);
    placeRadially(lenses, channel, angle, LAMP_RADIUS, 0);
    placeRadially(halos, channel, angle, LAMP_RADIUS, PLATE_FRONT + 0.0022);
  }
  return { cores, halos };
}

/** The turning part: a tapered stack of slats under a crown and locator blade. */
function buildKnob(): THREE.Group {
  const knob = new THREE.Group();
  knob.name = 'knob';

  addMesh(
    knob,
    'knob-core',
    turned(
      filletProfile(
        [
          [0.34, 0.044],
          [0.34, 0.37],
          [0, 0.37],
        ],
        0.004,
      ),
      64,
    ),
    new THREE.MeshStandardMaterial({ color: 0x1b1d21, metalness: 0.8, roughness: 0.55 }),
  );

  const enamelCount = Math.ceil(SLAT_COUNT / 2);
  const enamelSlats = addInstances(
    knob,
    'enamel-slats',
    slatGeometry(0.014),
    enamelMaterial(),
    enamelCount,
  );
  const chromeSlats = addInstances(
    knob,
    'chrome-slats',
    slatGeometry(0.009),
    chromeMaterial(),
    SLAT_COUNT - enamelCount,
  );
  const ridges = addInstances(
    knob,
    'knurl',
    new THREE.CylinderGeometry(0.0045, 0.006, 0.022, 6, 1).rotateX(Math.PI / 2),
    anodizedMaterial(),
    enamelCount * RIDGES_PER_SLAT,
  );
  for (let slat = 0; slat < SLAT_COUNT; slat += 1) {
    const z = SLAT_FIRST_Z + slat * SLAT_PITCH;
    const radius = 0.48 - slat * 0.0125;
    const layer = Math.floor(slat / 2);
    if (slat % 2 === 1) {
      placeRadially(chromeSlats, layer, 0, 0, z, radius - 0.022, radius - 0.022);
      continue;
    }
    placeRadially(enamelSlats, layer, 0, 0, z, radius, radius);
    for (let ridge = 0; ridge < RIDGES_PER_SLAT; ridge += 1) {
      // Alternate layers are offset by half a pitch, like a cut diamond knurl.
      const angle = ((ridge + (layer % 2) * 0.5) / RIDGES_PER_SLAT) * TAU;
      placeRadially(ridges, layer * RIDGES_PER_SLAT + ridge, angle, radius, z);
    }
  }

  addMesh(
    knob,
    'crown',
    turned(
      filletProfile(
        [
          [0.3, 0.366],
          [0.365, 0.366],
          [0.365, 0.388],
          [0.345, 0.406],
          [0.305, 0.406],
          [0.299, 0.398],
          [0.289, 0.398],
          [0.283, 0.406],
          [0.265, 0.406],
          [0.259, 0.398],
          [0.249, 0.398],
          [0.243, 0.404],
          [0.12, 0.397],
          [0, 0.395],
        ],
        0.003,
      ),
      128,
    ),
    anodizedMaterial(),
  );
  addMesh(
    knob,
    'blade',
    bladeGeometry(),
    new THREE.MeshPhysicalMaterial({
      color: 0xeadfc2,
      metalness: 0,
      roughness: 0.46,
      clearcoat: 0.25,
      clearcoatRoughness: 0.4,
    }),
  );
  addMesh(
    knob,
    'wedge',
    wedgeGeometry(),
    new THREE.MeshPhysicalMaterial({
      color: 0xffa21f,
      emissive: 0x7a3500,
      emissiveIntensity: 0.6,
      metalness: 0,
      roughness: 0.26,
      clearcoat: 0.6,
      clearcoatRoughness: 0.12,
    }),
  );
  return knob;
}

export function lessonDial(seed: number): LessonDial {
  const next = seededSequence(seed);
  const root = new THREE.Group();
  root.name = 'lesson-dial';
  const { cores, halos } = buildHousing(root, next);
  const knob = buildKnob();
  root.add(knob);

  // No two lamps of a batch are equally bright.
  const lampBins = Array.from({ length: CHANNELS }, () => 0.9 + next() * 0.1);
  const color = new THREE.Color();
  const glow = new THREE.Color();

  const tick = (t: number, index: number, progress: number, still: boolean): void => {
    const position = Number.isNaN(index) ? 0 : THREE.MathUtils.clamp(index, 0, CHANNELS - 1);
    const active = Math.round(position);
    const completed = progress & CHANNEL_MASK;
    const phase = Number.isFinite(t) ? (t % PULSE_PERIOD) / PULSE_PERIOD : 0;
    const ring = still ? PULSE_MEAN : PULSE_MEAN + PULSE_SWING * Math.sin(phase * TAU);

    knob.rotation.z = -channelAngle(still ? active : position);

    for (let channel = 0; channel < CHANNELS; channel += 1) {
      const lit = (completed & (1 << channel)) !== 0;
      const scale = lit ? 1 : UNLIT_CORE_SCALE;
      placeRadially(cores, channel, channelAngle(channel), LAMP_RADIUS, LAMP_CORE_Z, scale, scale, scale);

      // The core reports completion only; selection lives in the ring around it.
      color.copy(lit ? LIT_COLOR : UNLIT_COLOR).multiplyScalar(lampBins[channel] ?? 1);
      cores.setColorAt(channel, color);

      glow.setRGB(0, 0, 0);
      if (lit) glow.add(color.multiplyScalar(LIT_SPILL));
      if (channel === active) glow.add(color.copy(ACTIVE_COLOR).multiplyScalar(ring));
      halos.setColorAt(channel, glow);
    }
    cores.instanceMatrix.needsUpdate = true;
    if (cores.instanceColor !== null) cores.instanceColor.needsUpdate = true;
    if (halos.instanceColor !== null) halos.instanceColor.needsUpdate = true;
  };

  // Presentable before the first frame, and the colour buffers exist before the
  // renderer compiles the materials.
  tick(0, 0, 0, true);
  cores.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  cores.instanceColor?.setUsage(THREE.DynamicDrawUsage);
  halos.instanceColor?.setUsage(THREE.DynamicDrawUsage);

  return { root, tick };
}
