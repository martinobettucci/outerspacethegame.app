/** @spec docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import type { Material } from 'three';

/**
 * Docked maintenance sequence: two rail drones sweep an inspection light along
 * the ship's spine, then take hold of a dish antenna and re-aim it.
 *
 * Every pose is a pure function of (seed, seconds, condition, reduced), so the
 * host may pause, scrub or jump the clock freely.
 */
export interface RefitSwarm {
  /** Add to the ship's own group. The swarm owns `root.visible`. */
  readonly root: Group;
  /**
   * @param seconds   absolute simulation time, not a delta
   * @param condition current service activity, 0..1; 0 hides everything
   * @param reduced   true for a single motionless tableau
   */
  readonly tick: (seconds: number, condition: number, reduced: boolean) => void;
  /** Detaches the root and frees every GPU resource. Safe to call twice. */
  readonly dispose: () => void;
}

// --- Layout, in ship units (+X nose, Y up) ---------------------------------

const RAIL_HALF_LENGTH = 1.15;
const RAIL_TOP = 0.357;
const LANE_Z = 0.19;

/** Carriage travel. Drones and light stay inside x ±1.2 at both ends. */
const AFT_X = -0.9;
const FORE_X = 0.9;
/** Each drone stands this far from the light, on opposite sides of it. */
const STAGGER = 0.13;

const DISH_X = -0.62;
const DISH_Y = 0.66;
const DISH_RADIUS = 0.15;
const DISH_DEPTH = 0.045;
/** Nominal aim: open side towards the (4, 3.8, 7) camera. */
const DISH_YAW = 0.9704;
const DISH_ELEVATION = 0.698;
const DISH_YAW_SWING = 0.24;
const DISH_ELEVATION_SWING = 0.15;

/** Grab handles, in dish space. */
const HANDLE_X = 0.17;
const HANDLE_Y = 0.028;
const HANDLE_Z = -0.016;

/** Inspection light; the hull crown is at y .32 and the light floor at .38. */
const SCAN_FLOOR = 0.385;
const SCAN_HALF_WIDTH = 0.4;
const SCAN_OPACITY = 0.8;

// --- Manipulator, in drone space -------------------------------------------

const SHOULDER_X = -0.04;
const SHOULDER_Y = 0.112;
const SHOULDER_Z = 0.034;
const LINK = 0.11;
/** Wrist to the centre of the closed claw. */
const GRASP = 0.055;
const FINGERS = 3;
const FINGER_ROOT_X = 0.022;
const FINGER_ROOT_Y = 0.009;
const PHALANX = 0.021;

const FOLDED_REACH = 0.11;
const FOLDED_HEIGHT = 0.012;
/** The stowed hand lies back along the deck, beneath the bent elbow. */
const FOLDED_HAND = -Math.PI;
const GRASP_HAND = 1.2217;

/** Finger angles [proximal, distal] from the hand axis, in radians. */
const FINGERS_STOWED = [0.17, -0.52] as const;
const FINGERS_OPEN = [0.87, 0.09] as const;
const FINGERS_CLOSED = [0.49, -0.66] as const;

// --- Timeline, in seconds --------------------------------------------------

const CYCLE = 26;
const TO_AFT = [0, 2] as const;
const LIGHT_UP = [1.8, 3.2] as const;
const SWEEP = [2.6, 11.2] as const;
const LIGHT_DOWN = [10.8, 12.2] as const;
const TO_DISH = [12.2, 17] as const;
const REACH = [17, 19.6] as const;
const UNFURL = [17.2, 19.6] as const;
const GRIP = [19.6, 20.2] as const;
const SLEW = [20.4, 23] as const;
const RELEASE = [23.1, 23.7] as const;
const STOW = [23.7, 25.8] as const;
const FURL = [23.7, 25.64] as const;

/** Reduced motion holds this frame: light on, just forward of midships. */
const TABLEAU_PHASE = 7.7;

type Span = readonly [start: number, end: number];

const DRONES = [
  { facing: 1, lane: LANE_Z },
  { facing: -1, lane: -LANE_Z },
] as const;

/** The inboard arm takes the upper end of the handle, the outboard the lower. */
const ARMS = [
  { side: -1, handle: 1 },
  { side: 1, handle: -1 },
] as const;

const ARM_COUNT = DRONES.length * ARMS.length;

const ORANGE = 0xff7a1a;
const CHARCOAL = 0x262b33;
const STEEL = 0x9aa5b1;
const BONE = 0xe9e4d8;

// --- Maths -----------------------------------------------------------------

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

const lerp = (from: number, to: number, amount: number): number =>
  from + (to - from) * amount;

const finite = (value: number): number => (Number.isFinite(value) ? value : 0);

const progress = (phase: number, [start, end]: Span): number =>
  clamp((phase - start) / (end - start), 0, 1);

/** Zero velocity and zero acceleration at both ends. */
const ease = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);

const eased = (phase: number, span: Span): number => ease(progress(phase, span));

/** Even pace with short ramps, so that the inspection reads as a measurement. */
function glide(t: number): number {
  const ramp = 0.15;
  const scale = 1 / (1 - ramp);
  if (t < ramp) return (scale * t * t) / (2 * ramp);
  if (t > 1 - ramp) return 1 - (scale * (1 - t) * (1 - t)) / (2 * ramp);
  return scale * (t - ramp / 2);
}

/** Keeps the fractional part, so that Math.random() is a usable seed. */
function seedKey(seed: number): number {
  const value = finite(seed);
  const whole = Math.floor(value);
  return whole ^ Math.floor((value - whole) * 2 ** 32);
}

/** Random-access noise in [0, 1): no generator state, hence seekable. */
function noise(key: number, lane: number): number {
  let hash = key ^ Math.imul(lane, 0x9e3779b1);
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32;
}

/** Aim error left by a given cycle; the side alternates so each slew is visible. */
const yawError = (key: number, cycle: number): number =>
  (cycle & 1 ? -1 : 1) * DISH_YAW_SWING * (0.45 + 0.55 * noise(key, cycle * 2 + 1));

const elevationError = (key: number, cycle: number): number =>
  DISH_ELEVATION_SWING * (noise(key, cycle * 2 + 2) * 2 - 1);

function carriageX(phase: number): number {
  if (phase < TO_AFT[1]) return lerp(DISH_X, AFT_X, eased(phase, TO_AFT));
  if (phase < TO_DISH[0]) return lerp(AFT_X, FORE_X, glide(progress(phase, SWEEP)));
  return lerp(FORE_X, DISH_X, eased(phase, TO_DISH));
}

function fingerAngle(joint: 0 | 1, reach: number, grip: number): number {
  const loose = lerp(FINGERS_STOWED[joint], FINGERS_OPEN[joint], reach);
  return lerp(loose, FINGERS_CLOSED[joint], grip);
}

// --- Geometry --------------------------------------------------------------

interface Part {
  readonly geometry: BufferGeometry;
  readonly color: number;
}

function part(geometry: BufferGeometry, color: number, x = 0, y = 0, z = 0): Part {
  return { geometry: geometry.translate(x, y, z), color };
}

const box = (x: number, y: number, z: number): BufferGeometry => new BoxGeometry(x, y, z);

/** Hinge drum: a cylinder whose axis is Z. */
const drum = (radius: number, width: number, segments = 12): BufferGeometry =>
  new CylinderGeometry(radius, radius, width, segments).rotateX(Math.PI / 2);

function strut(from: Vector3, to: Vector3, radius: number, color: number): Part {
  const direction = to.clone().sub(from);
  const length = direction.length();
  const turn = new Quaternion().setFromUnitVectors(
    new Vector3(0, 1, 0),
    direction.divideScalar(length),
  );
  const middle = from.clone().add(to).multiplyScalar(0.5);
  const geometry = new CylinderGeometry(radius, radius, length, 8).applyQuaternion(turn);
  return part(geometry, color, middle.x, middle.y, middle.z);
}

/** Bakes tinted parts into one vertex-coloured geometry and frees the parts. */
function fuse(parts: readonly Part[]): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const tint = new Color();

  for (const { geometry, color } of parts) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const position = flat.getAttribute('position');
    const normal = flat.getAttribute('normal');
    tint.set(color);
    for (let i = 0; i < position.count; i += 1) {
      positions.push(position.getX(i), position.getY(i), position.getZ(i));
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      colors.push(tint.r, tint.g, tint.b);
    }
    flat.dispose();
    geometry.dispose();
  }

  const fused = new BufferGeometry();
  fused.setAttribute('position', new Float32BufferAttribute(positions, 3));
  fused.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  fused.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return fused;
}

/** Twin service rails resting on the hull crown, plus the fixed dish mast. */
function trackGeometry(): BufferGeometry {
  const parts: Part[] = [
    strut(new Vector3(DISH_X, 0.3, 0), new Vector3(DISH_X, DISH_Y - 0.02, 0), 0.012, STEEL),
    part(new CylinderGeometry(0.026, 0.036, 0.05, 16), CHARCOAL, DISH_X, 0.335, 0),
  ];
  for (const { lane } of DRONES) {
    parts.push(part(box(RAIL_HALF_LENGTH * 2, 0.012, 0.026), STEEL, 0, RAIL_TOP - 0.006, lane));
    for (const end of [-1, 1]) {
      const x = end * (RAIL_HALF_LENGTH - 0.006);
      parts.push(part(box(0.012, 0.024, 0.034), ORANGE, x, RAIL_TOP + 0.006, lane));
    }
  }
  for (let tie = -5; tie <= 5; tie += 1) {
    parts.push(part(box(0.014, 0.008, LANE_Z * 2 + 0.03), CHARCOAL, tie * 0.23, 0.341, 0));
  }
  for (const x of [-0.69, -0.23, 0.23, 0.69]) {
    parts.push(part(box(0.034, 0.03, 0.06), CHARCOAL, x, 0.324, 0));
  }
  return fuse(parts);
}

/** Dish space: +Z is the aim, the origin is the pivot, handles sit on ±X. */
function dishGeometry(): BufferGeometry {
  const rings = 8;
  const back: Vector2[] = [];
  const front: Vector2[] = [];
  for (let ring = 0; ring <= rings; ring += 1) {
    const t = ring / rings;
    back.push(new Vector2(DISH_RADIUS * t, DISH_DEPTH * t * t - 0.005));
    front.unshift(new Vector2(DISH_RADIUS * t, DISH_DEPTH * t * t));
  }
  const focus = new Vector3(0, 0, 0.12);
  const parts: Part[] = [
    // A lathe faces outwards for a rising profile and inwards for a falling one.
    part(new LatheGeometry(back, 40).rotateX(Math.PI / 2), STEEL),
    part(new LatheGeometry(front, 40).rotateX(Math.PI / 2), BONE),
    part(new TorusGeometry(DISH_RADIUS, 0.005, 6, 40), ORANGE, 0, 0, DISH_DEPTH - 0.0025),
    part(new CylinderGeometry(0.007, 0.014, 0.024, 12).rotateX(Math.PI / 2), CHARCOAL, 0, 0, 0.12),
    part(new SphereGeometry(0.019, 14, 10), CHARCOAL, 0, 0, -0.026),
    part(box(HANDLE_X * 2, 0.012, 0.009), CHARCOAL, 0, 0, HANDLE_Z),
  ];
  for (let leg = 0; leg < 3; leg += 1) {
    const angle = Math.PI / 2 + (leg * Math.PI * 2) / 3;
    const foot = new Vector3(Math.cos(angle) * 0.12, Math.sin(angle) * 0.12, 0.029);
    parts.push(strut(foot, focus, 0.0028, STEEL));
  }
  for (const side of [-1, 1]) {
    const x = side * HANDLE_X;
    parts.push(
      strut(new Vector3(x, -0.045, HANDLE_Z), new Vector3(x, 0.045, HANDLE_Z), 0.005, ORANGE),
    );
  }
  return fuse(parts);
}

/** Drone space: the origin is on the rail, +X faces the light. */
function chassisGeometry(): BufferGeometry {
  const profile = new Shape([
    new Vector2(-0.084, 0.03),
    new Vector2(0.07, 0.03),
    new Vector2(0.092, 0.048),
    new Vector2(0.078, 0.076),
    new Vector2(0.02, 0.09),
    new Vector2(-0.07, 0.09),
    new Vector2(-0.092, 0.066),
  ]);
  const shell = new ExtrudeGeometry(profile, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  const parts: Part[] = [
    part(shell, ORANGE, 0, 0, -0.035),
    part(box(0.15, 0.014, 0.066), CHARCOAL, 0, 0.022, 0),
    part(box(0.018, 0.004, 0.078), BONE, 0.004, 0.0985, 0),
    part(box(0.012, 0.03, 0.05), CHARCOAL, -0.096, 0.062, 0),
    // Projector barrel; its lens is a separate unlit instance.
    part(
      new CylinderGeometry(0.0075, 0.012, 0.036, 12).rotateZ(-Math.PI / 2),
      CHARCOAL,
      0.108,
      0.056,
      0,
    ),
  ];
  for (const x of [-0.056, 0.056]) {
    parts.push(part(drum(0.017, 0.022, 16), CHARCOAL, x, 0.017, 0));
  }
  for (const side of [-1, 1]) {
    parts.push(
      part(box(0.12, 0.026, 0.005), STEEL, 0, 0.008, side * 0.0175),
      part(box(0.052, 0.016, 0.004), CHARCOAL, -0.028, 0.06, side * 0.0455),
      part(
        new CylinderGeometry(0.013, 0.017, 0.02, 14),
        CHARCOAL,
        SHOULDER_X,
        0.102,
        side * SHOULDER_Z,
      ),
    );
  }
  return fuse(parts);
}

/** Links and hand all run along +X from their own hinge at the origin. */
function upperArmGeometry(): BufferGeometry {
  return fuse([
    part(drum(0.013, 0.022), CHARCOAL),
    part(box(LINK - 0.018, 0.015, 0.01), ORANGE, LINK / 2, 0, 0),
    part(box(LINK - 0.05, 0.005, 0.013), CHARCOAL, LINK / 2, 0, 0),
  ]);
}

function forearmGeometry(): BufferGeometry {
  const parts: Part[] = [
    part(drum(0.0115, 0.026), CHARCOAL),
    part(drum(0.0035, LINK - 0.04, 8).rotateY(Math.PI / 2), STEEL, LINK / 2, 0, 0),
  ];
  for (const side of [-1, 1]) {
    parts.push(part(box(LINK - 0.012, 0.01, 0.0045), ORANGE, LINK / 2, 0, side * 0.0085));
  }
  return fuse(parts);
}

function handGeometry(): BufferGeometry {
  return fuse([
    part(drum(0.0095, 0.024), CHARCOAL),
    part(new CylinderGeometry(0.012, 0.009, 0.014, 12).rotateZ(-Math.PI / 2), STEEL, 0.015, 0, 0),
  ]);
}

function phalanxGeometry(): BufferGeometry {
  return fuse([
    part(drum(0.0042, 0.009, 8), STEEL),
    part(box(PHALANX, 0.0055, 0.007), CHARCOAL, PHALANX / 2, 0, 0),
  ]);
}

interface Station {
  readonly x: number;
  readonly y: number;
  readonly alpha: number;
  readonly color: number;
}

/**
 * Upright sheet at x = 0 and the soft wake it leaves behind on the way forward.
 * Falloff is carried by per-vertex alpha: no texture, no custom shader.
 */
function scanGeometry(): BufferGeometry {
  const ribbons: readonly (readonly Station[])[] = [
    [
      { x: 0, y: SCAN_FLOOR, alpha: 1, color: 0xb4e6ff },
      { x: 0, y: SCAN_FLOOR + 0.009, alpha: 0.62, color: 0x59bdff },
      { x: 0, y: SCAN_FLOOR + 0.05, alpha: 0.36, color: 0x2f95ff },
      { x: 0, y: SCAN_FLOOR + 0.23, alpha: 0.17, color: 0x2f86ff },
      { x: 0, y: SCAN_FLOOR + 0.31, alpha: 0, color: 0x2f86ff },
    ],
    [
      { x: 0, y: SCAN_FLOOR, alpha: 0.38, color: 0x4fb2ff },
      { x: -0.05, y: SCAN_FLOOR, alpha: 0.16, color: 0x2f95ff },
      { x: -0.2, y: SCAN_FLOOR, alpha: 0, color: 0x2f86ff },
    ],
  ];
  const columns = [
    { z: -SCAN_HALF_WIDTH, strength: 0 },
    { z: -SCAN_HALF_WIDTH * 0.84, strength: 1 },
    { z: SCAN_HALF_WIDTH * 0.84, strength: 1 },
    { z: SCAN_HALF_WIDTH, strength: 0 },
  ];

  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const tint = new Color();
  for (const ribbon of ribbons) {
    const first = positions.length / 3;
    for (const { x, y, alpha, color } of ribbon) {
      tint.set(color);
      for (const { z, strength } of columns) {
        positions.push(x, y, z);
        colors.push(tint.r, tint.g, tint.b, alpha * strength);
      }
    }
    for (let row = 0; row < ribbon.length - 1; row += 1) {
      for (let column = 0; column < columns.length - 1; column += 1) {
        const a = first + row * columns.length + column;
        const b = a + columns.length;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  return geometry;
}

// --- Assembly --------------------------------------------------------------

/** Decorative: never intercepts the viewer's picking rays. */
const ignoreRays = (): void => undefined;

function solid(name: string, geometry: BufferGeometry, material: Material): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.name = name;
  mesh.raycast = ignoreRays;
  return mesh;
}

function batch(
  name: string,
  geometry: BufferGeometry,
  material: Material,
  count: number,
): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, count);
  mesh.name = name;
  mesh.raycast = ignoreRays;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  // Three caches instanced bounds, which would go stale as the drones travel.
  mesh.frustumCulled = false;
  return mesh;
}

export function refitSwarm(seed: number): RefitSwarm {
  const key = seedKey(seed);
  const clockOffset = noise(key, 0) * CYCLE;

  // Separate materials for plain and instanced meshes: sharing one would make
  // the renderer swap shader programs back and forth on every frame.
  const fixtureMaterial = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.52,
    metalness: 0.12,
  });
  const droneMaterial = fixtureMaterial.clone();
  const lensMaterial = new MeshBasicMaterial({ toneMapped: false });
  const scanMaterial = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: DoubleSide,
    // Otherwise a transparent double-sided mesh costs two draw calls.
    forceSinglePass: true,
    toneMapped: false,
  });

  const track = solid('refit:track', trackGeometry(), fixtureMaterial);
  const dish = solid('refit:dish', dishGeometry(), fixtureMaterial);
  dish.position.set(DISH_X, DISH_Y, 0);
  const scan = solid('refit:scan', scanGeometry(), scanMaterial);

  const chassis = batch('refit:chassis', chassisGeometry(), droneMaterial, DRONES.length);
  const upperArms = batch('refit:upper-arms', upperArmGeometry(), droneMaterial, ARM_COUNT);
  const forearms = batch('refit:forearms', forearmGeometry(), droneMaterial, ARM_COUNT);
  const hands = batch('refit:hands', handGeometry(), droneMaterial, ARM_COUNT);
  const phalanges = batch(
    'refit:fingers',
    phalanxGeometry(),
    droneMaterial,
    ARM_COUNT * FINGERS * 2,
  );
  const lenses = batch(
    'refit:lenses',
    new SphereGeometry(0.0085, 12, 8).translate(STAGGER, 0.056, 0),
    lensMaterial,
    DRONES.length,
  );

  const batches = [chassis, upperArms, forearms, hands, phalanges, lenses];
  const meshes: readonly Mesh[] = [track, dish, scan, ...batches];

  const root = new Group();
  root.name = 'refit:swarm';
  root.visible = false;
  root.add(...meshes);

  // Scratch objects: tick() allocates nothing.
  const local = new Matrix4();
  const droneFrame = new Matrix4();
  const armFrame = new Matrix4();
  const handFrame = new Matrix4();
  const fingerFrame = new Matrix4();
  const link = new Matrix4();
  const handle = new Vector3();
  const lensIdle = new Color(0x17324d);
  const lensLit = new Color(0x9fdcff);

  /** Writes parent × translate(x, y) × rotateZ(angle) into an instance slot. */
  function hinge(
    mesh: InstancedMesh,
    index: number,
    parent: Matrix4,
    x: number,
    y: number,
    angle: number,
  ): void {
    local.makeRotationZ(angle).setPosition(x, y, 0);
    mesh.setMatrixAt(index, link.multiplyMatrices(parent, local));
  }

  function poseHand(arm: number, reach: number, grip: number): void {
    const proximal = fingerAngle(0, reach, grip);
    const distal = fingerAngle(1, reach, grip);
    const knuckleX = FINGER_ROOT_X + Math.cos(proximal) * PHALANX;
    const knuckleY = FINGER_ROOT_Y + Math.sin(proximal) * PHALANX;
    for (let finger = 0; finger < FINGERS; finger += 1) {
      local.makeRotationX((finger * Math.PI * 2) / FINGERS);
      fingerFrame.multiplyMatrices(handFrame, local);
      const slot = (arm * FINGERS + finger) * 2;
      hinge(phalanges, slot, fingerFrame, FINGER_ROOT_X, FINGER_ROOT_Y, proximal);
      hinge(phalanges, slot + 1, fingerFrame, knuckleX, knuckleY, distal);
    }
  }

  function poseSwarm(cycle: number, phase: number, severity: number): void {
    const slew = eased(phase, SLEW);
    const yaw = lerp(yawError(key, cycle - 1), yawError(key, cycle), slew);
    const elevation = lerp(elevationError(key, cycle - 1), elevationError(key, cycle), slew);
    dish.rotation.set(
      -(DISH_ELEVATION + elevation * severity),
      DISH_YAW + yaw * severity,
      0,
      'YXZ',
    );

    const x = carriageX(phase);
    scan.position.x = x;
    scan.scale.z = lerp(0.7, 1, severity);

    const reach = eased(phase, REACH) - eased(phase, STOW);
    const unfurl = eased(phase, UNFURL) - eased(phase, FURL);
    const grip = eased(phase, GRIP) - eased(phase, RELEASE);

    let arm = 0;
    for (const [index, { facing, lane }] of DRONES.entries()) {
      const droneX = x - facing * STAGGER;
      droneFrame.makeRotationY(facing === 1 ? 0 : Math.PI).setPosition(droneX, RAIL_TOP, lane);
      chassis.setMatrixAt(index, droneFrame);
      lenses.setMatrixAt(index, droneFrame);

      for (const { side, handle: end } of ARMS) {
        // The handle as seen from the shoulder, in drone space.
        handle
          .set(-facing * HANDLE_X, end * HANDLE_Y, HANDLE_Z)
          .applyQuaternion(dish.quaternion)
          .add(dish.position);
        const dx = facing * (handle.x - droneX) - SHOULDER_X;
        const dy = handle.y - RAIL_TOP - SHOULDER_Y;
        const dz = facing * (handle.z - lane) - side * SHOULDER_Z;

        // Blend turret bearing, reach and height rather than XYZ: the wrist
        // then swings around the shoulder and never cuts through it.
        const bearing = Math.atan2(-dz, dx) * reach;
        const graspReach = Math.hypot(dx, dz) - GRASP * Math.cos(GRASP_HAND);
        const graspHeight = dy - GRASP * Math.sin(GRASP_HAND);
        const wristReach = lerp(FOLDED_REACH, graspReach, reach);
        const wristHeight = lerp(FOLDED_HEIGHT, graspHeight, reach);

        // Two equal links form an isosceles triangle; the elbow bends upwards.
        const distance = clamp(Math.hypot(wristReach, wristHeight), 0.02, LINK * 2 - 0.002);
        const heading = Math.atan2(wristHeight, wristReach);
        const bend = Math.acos(distance / (LINK * 2));
        const upper = heading + bend;
        const fore = heading - bend;
        const elbowX = Math.cos(upper) * LINK;
        const elbowY = Math.sin(upper) * LINK;
        const wristX = elbowX + Math.cos(fore) * LINK;
        const wristY = elbowY + Math.sin(fore) * LINK;

        local.makeRotationY(bearing).setPosition(SHOULDER_X, SHOULDER_Y, side * SHOULDER_Z);
        armFrame.multiplyMatrices(droneFrame, local);
        hinge(upperArms, arm, armFrame, 0, 0, upper);
        hinge(forearms, arm, armFrame, elbowX, elbowY, fore);
        hinge(hands, arm, armFrame, wristX, wristY, lerp(FOLDED_HAND, GRASP_HAND, unfurl));
        hands.getMatrixAt(arm, handFrame);
        poseHand(arm, unfurl, grip);
        arm += 1;
      }
    }

    for (const mesh of batches) mesh.instanceMatrix.needsUpdate = true;
  }

  let disposed = false;
  let posedCycle = Number.NaN;
  let posedPhase = Number.NaN;
  let posedSeverity = Number.NaN;

  function tick(seconds: number, condition: number, reduced: boolean): void {
    if (disposed) return;
    const energy = clamp(finite(condition), 0, 1);
    root.visible = energy > 0;
    if (!root.visible) return;

    const time = finite(seconds) + clockOffset;
    const cycle = reduced ? 0 : Math.floor(time / CYCLE);
    const phase = reduced ? TABLEAU_PHASE : time - cycle * CYCLE;
    // In the tableau, progress is told by brightness alone: nothing shifts.
    const severity = reduced ? 1 : energy;

    // A paused clock or a tableau costs no matrix work and no GPU upload.
    if (cycle !== posedCycle || phase !== posedPhase || severity !== posedSeverity) {
      poseSwarm(cycle, phase, severity);
      posedCycle = cycle;
      posedPhase = phase;
      posedSeverity = severity;
    }

    const beam = eased(phase, LIGHT_UP) - eased(phase, LIGHT_DOWN);
    const level = beam * ease(clamp(energy / 0.12, 0, 1)) * lerp(0.5, 1, energy);
    scanMaterial.opacity = level * SCAN_OPACITY;
    scan.visible = level > 0.001;
    lensMaterial.color.lerpColors(lensIdle, lensLit, level);
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    root.visible = false;
    root.removeFromParent();
    root.clear();
    for (const mesh of batches) mesh.dispose();
    for (const mesh of meshes) mesh.geometry.dispose();
    for (const material of [fixtureMaterial, droneMaterial, lensMaterial, scanMaterial]) {
      material.dispose();
    }
  }

  return { root, tick, dispose };
}
