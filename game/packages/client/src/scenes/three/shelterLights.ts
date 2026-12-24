/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/**
 * Emergency perimeter evacuation lights for an industrial rooftop.
 *
 * A low skid carries two folding amber-red beacons and, between them, a work-light nested in its
 * own guard inside a roll cage. On alert the masts stand up, lock, then light: each rotor sweeps a
 * beam aimed at the deck, so the rig lights the way out rather than the horizon.
 *
 * LOCAL AXES (units are those of the parent group)
 *   origin  centre of the footprint, on the roof surface; the rubber pads rest on y = 0
 *   +Y      up
 *   +X      long side, 0.35 wide; the beacons stand at x = -0.1 and x = +0.1
 *   +Z      front, 0.18 deep; the work-light faces it and the masts fold down towards it
 *   Everything, light included, stays inside 0.35 x 0.14 x 0.18 at all times.
 *
 * INTEGRATION
 *   const lights = shelterLights(colonySeed);
 *   roof.add(lights.group);                       // place, turn or scale the group freely
 *   lights.tick(deltaSeconds, alert, reduced);    // once per frame, before rendering
 *   lights.dispose();                             // when the roof goes away
 *
 * INPUTS OF tick
 *   seconds  time elapsed SINCE THE PREVIOUS TICK, not a running clock. Negative or non-finite
 *            values count as 0; anything above `maxStepSeconds` is shortened to it.
 *   alert    0 off, 1 full alert. Values are clamped; NaN and values below 0.01 mean off.
 *   reduced  true when the viewer prefers reduced motion. Poses then change at once and stay
 *            still, while light keeps fading: a host rendering on demand must go on ticking for
 *            `fullFadeSeconds` after a change of alert.
 *
 * SAFETY
 *   Light never steps: every level is slew-limited, a beam passes a given point at most once every
 *   four seconds, and a flickering `alert` can reverse the lights at most twice per second (one
 *   flash per second, under the three allowed by WCAG 2.3.1). State is never carried by hue alone:
 *   posture, brightness and rotation speed change with it.
 *
 * OWNERSHIP
 *   The rig owns every mesh, geometry, material and instance buffer it creates. The host owns the
 *   parent of `group`, its transform, and anything else it chooses to attach to it.
 */
import * as THREE from 'three';

export interface ShelterLights {
  /** Root to attach to the roof. Its transform belongs to the host. */
  readonly group: THREE.Group;
  /** Advances the rig by `seconds` (a frame delta), reusing the same objects and buffers. */
  tick(seconds: number, alert: number, reduced: boolean): void;
  /** Frees the owned GPU resources. Safe to call more than once; `tick` is inert afterwards. */
  dispose(): void;
}

/** Published limits of the rig, for hosts and tests. */
export const SHELTER_LIGHTS_SPEC = {
  width: 0.35,
  height: 0.14,
  depth: 0.18,
  /** Longest time a single tick may simulate. */
  maxStepSeconds: 1,
  /** Rotor speed at full alert. */
  maxTurnsPerSecond: 0.25,
  /** Time for a light to travel from dark to full, or back. */
  fullFadeSeconds: 1.2,
  /** Shortest time between two opposite changes of the alert command. */
  reversalHoldSeconds: 0.5,
  /** Range of the seeded unfolding time of a mast. */
  minUnfoldSeconds: 1.4,
  maxUnfoldSeconds: 1.7,
} as const;

/** Names of the drawables, one draw call each. */
export const SHELTER_LIGHTS_PARTS = {
  chassis: 'shelter-lights/chassis',
  masts: 'shelter-lights/masts',
  rotors: 'shelter-lights/rotors',
  lamps: 'shelter-lights/lamps',
  beaconLenses: 'shelter-lights/beacon-lenses',
  workLens: 'shelter-lights/work-lens',
  beams: 'shelter-lights/beams',
} as const;

const BEACON_COUNT = 2;
/** The work-light follows the two beacons in the lamp and beam pools. */
const WORK_SLOT = BEACON_COUNT;
const LIGHT_COUNT = BEACON_COUNT + 1;

const TAU = Math.PI * 2;
const QUARTER_TURN = Math.PI / 2;

const ALERT_FLOOR = 0.01;
const LEVEL_SLEW = 1 / SHELTER_LIGHTS_SPEC.fullFadeSeconds;
/** In turns per second squared; a full stop takes as long as a full fade. */
const SPIN_SLEW = SHELTER_LIGHTS_SPEC.maxTurnsPerSecond / SHELTER_LIGHTS_SPEC.fullFadeSeconds;
/** Lowest beacon level once armed, so a faint alert can still be read at thumbnail size. */
const BEACON_LEVEL_FLOOR = 0.35;
const WORK_LEVEL_FLOOR = 0.4;
/** Resting heading for reduced motion: each beam points forwards and away from the centre. */
const PARKED_TURN = 0.11;

const BEACON_X = 0.1;
const HINGE_Y = 0.03;
const HINGE_Z = -0.02;
const SKID_Z = 0.079;

/** Heights along the mast, measured from the hinge. */
const LENS_BASE = 0.057;
const LENS_TOP = 0.094;
const LENS_RADIUS = 0.0178;
const LAMP_CENTRE = 0.0755;

const WORK_Y = 0.078;
const WORK_Z = -0.018;
const WORK_TILT = 0.9;

/** Beam in its own frame: it leaves the lens towards +Z and lands on the roof. */
const BEAM = {
  apertureY: 0.106,
  apertureZ: 0.016,
  apertureRadius: 0.0095,
  poolY: 0.003,
  poolZ: 0.043,
  poolHalfLength: 0.024,
  poolHalfWidth: 0.025,
  sides: 24,
  coneSteps: 5,
  poolSteps: 3,
} as const;

const HUE = {
  iron: 0x34474b,
  ironDark: 0x222c30,
  accent: 0xc8641c,
  steel: 0x8b9496,
  mirror: 0xf2ede2,
  rubber: 0x14181a,
  rust: 0x5a2c17,
  amberGlass: 0xffa040,
  redGlass: 0xe0301a,
  clearGlass: 0xe8f0ee,
  amberLight: 0xff8a1e,
  redLight: 0xff2a12,
  workLight: 0xffe2b8,
  lampOff: 0x2a120c,
} as const;

type Point = readonly [x: number, y: number, z: number];

interface Weathering {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rust: number;
}

interface Beacon {
  readonly slot: number;
  /** -1 on the left, +1 on the right; also the direction of rotation. */
  readonly side: number;
  readonly unfoldSeconds: number;
  readonly mast: THREE.Matrix4;
  /** 0 folded, 1 upright and locked. */
  deploy: number;
  level: number;
  /** Rotor speed in turns per second. */
  spin: number;
  /** Rotor heading in turns, within [0, 1). */
  turn: number;
  drawnDeploy: number;
  drawnTurn: number;
  drawnLevel: number;
}

// ---------------------------------------------------------------------------------------------
// Seeded randomness

function hashSeed(seed: number): number {
  const view = new DataView(new ArrayBuffer(8));
  // Adding 0 turns -0 into 0, so both seeds give the same rig.
  view.setFloat64(0, Number.isFinite(seed) ? seed + 0 : 0);
  return (view.getUint32(0) ^ Math.imul(view.getUint32(4), 0x9e3779b1)) >>> 0;
}

/** Mulberry32: small, fast, and identical on every platform. */
function createRandom(seed: number): () => number {
  let state = hashSeed(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------------------------
// Construction helpers: they run once, when the rig is created

function at(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Matrix4 {
  return new THREE.Matrix4()
    .makeRotationFromEuler(new THREE.Euler(rx, ry, rz))
    .setPosition(x, y, z);
}

/** Box with 45 degree edges, which catch a highlight where a sharp box would look flat. */
function chamferBox(
  width: number,
  height: number,
  depth: number,
  chamfer: number,
): THREE.BufferGeometry {
  const x = width / 2 - chamfer;
  const y = height / 2 - chamfer;
  const core = depth - chamfer * 2;
  const outline = new THREE.Shape();
  outline.moveTo(-x, -y);
  outline.lineTo(x, -y);
  outline.lineTo(x, y);
  outline.lineTo(-x, y);
  const geometry = new THREE.ExtrudeGeometry(outline, {
    depth: core,
    steps: 1,
    curveSegments: 1,
    bevelEnabled: true,
    bevelThickness: chamfer,
    bevelSize: chamfer,
    bevelSegments: 1,
  });
  geometry.translate(0, 0, -core / 2);
  return geometry;
}

/** Merges placed primitives into one tinted geometry, consuming the primitives. */
function createAssembler(weathering: Weathering) {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const point = new THREE.Vector3();
  const facing = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  const shade = new THREE.Color();
  const rust = new THREE.Color(HUE.rust);

  /** `wear` ranges from 0 (clean) to 1 (fully exposed to the weather). */
  function add(
    source: THREE.BufferGeometry,
    place: THREE.Matrix4,
    tint: THREE.Color,
    wear = 0,
  ): void {
    const position = source.getAttribute('position');
    const normal = source.getAttribute('normal');
    const index = source.getIndex();
    const base = positions.length / 3;
    normalMatrix.getNormalMatrix(place);

    for (let i = 0; i < position.count; i += 1) {
      point.set(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(place);
      facing
        .set(normal.getX(i), normal.getY(i), normal.getZ(i))
        .applyMatrix3(normalMatrix)
        .normalize();
      positions.push(point.x, point.y, point.z);
      normals.push(facing.x, facing.y, facing.z);

      // Stains depend on position, not on the vertex, so faces sharing an edge still agree.
      const stain =
        Math.sin(point.x * 71 + weathering.x) *
        Math.sin(point.y * 93 + weathering.y) *
        Math.sin(point.z * 83 + weathering.z);
      const rusted = THREE.MathUtils.smoothstep(stain, 0.2, 0.9) * weathering.rust * wear;
      const sheltered = 1 - 0.14 * wear * (0.5 - 0.5 * stain);
      shade.copy(tint).lerp(rust, rusted).multiplyScalar(sheltered);
      colors.push(shade.r, shade.g, shade.b);
    }

    if (index) {
      for (let i = 0; i < index.count; i += 1) indices.push(base + index.getX(i));
    } else {
      for (let i = 0; i < position.count; i += 1) indices.push(base + i);
    }
    source.dispose();
  }

  function rod(
    from: Point,
    to: Point,
    radius: number,
    tint: THREE.Color,
    wear = 0,
    frame?: THREE.Matrix4,
  ): void {
    const start = new THREE.Vector3(...from);
    const end = new THREE.Vector3(...to);
    const along = end.clone().sub(start);
    const length = along.length();
    const place = new THREE.Matrix4().compose(
      start.add(end).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        along.divideScalar(length),
      ),
      new THREE.Vector3(1, 1, 1),
    );
    if (frame) place.premultiply(frame);
    add(new THREE.CylinderGeometry(radius, radius, length, 8), place, tint, wear);
  }

  function build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    return geometry;
  }

  return { add, rod, build };
}

// ---------------------------------------------------------------------------------------------
// Geometry

/** Everything that never moves: skid, hinge brackets, battery box, work-light body and cages. */
function buildChassis(weathering: Weathering, workFrame: THREE.Matrix4): THREE.BufferGeometry {
  const kit = createAssembler(weathering);
  const iron = new THREE.Color(HUE.iron);
  const ironDark = new THREE.Color(HUE.ironDark);
  const accent = new THREE.Color(HUE.accent);
  const steel = new THREE.Color(HUE.steel);
  const rubber = new THREE.Color(HUE.rubber);
  const inWorkFrame = (local: THREE.Matrix4) => local.premultiply(workFrame);

  // Skid
  for (const z of [-SKID_Z, SKID_Z]) {
    kit.add(chamferBox(0.342, 0.006, 0.014, 0.0012), at(0, 0.005, z), iron, 1);
    for (const x of [-0.15, 0, 0.15]) {
      kit.add(chamferBox(0.03, 0.002, 0.014, 0.0005), at(x, 0.001, z), rubber);
    }
    for (const x of [-0.164, 0.164]) {
      kit.add(new THREE.CylinderGeometry(0.0035, 0.0035, 0.003, 6), at(x, 0.0095, z), steel, 0.6);
    }
  }
  for (const x of [-0.164, -0.036, 0.036, 0.164]) {
    kit.add(chamferBox(0.014, 0.006, 0.144, 0.0012), at(x, 0.005, 0), iron, 1);
  }

  // Slanted marks on the front skid lean outwards on each side, towards the exits.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i += 1) {
      kit.add(
        chamferBox(0.012, 0.0014, 0.0125, 0.0003),
        at(side * (0.03 + i * 0.022), 0.0085, SKID_Z, 0, side * 0.5, 0),
        accent,
        0.7,
      );
    }
  }

  // Beacon mounts: pedestal, hinge cheeks and pin, and the cradle that receives the folded mast
  for (const x of [-BEACON_X, BEACON_X]) {
    kit.add(chamferBox(0.026, 0.006, 0.144, 0.0012), at(x, 0.005, 0), iron, 1);
    kit.add(chamferBox(0.036, 0.012, 0.034, 0.0018), at(x, 0.0135, HINGE_Z), ironDark, 1);
    for (const offset of [-0.0135, 0.0135]) {
      kit.add(chamferBox(0.005, 0.026, 0.022, 0.0012), at(x + offset, 0.0265, HINGE_Z), accent, 1);
    }
    kit.add(
      new THREE.CylinderGeometry(0.0036, 0.0036, 0.036, 10),
      at(x, HINGE_Y, HINGE_Z, 0, 0, QUARTER_TURN),
      steel,
      0.4,
    );
    kit.add(chamferBox(0.022, 0.017, 0.006, 0.001), at(x, 0.0155, 0.012), ironDark, 1);
    for (const offset of [-0.0088, 0.0088]) {
      kit.add(chamferBox(0.004, 0.011, 0.006, 0.0008), at(x + offset, 0.0285, 0.012), rubber);
    }
  }

  // Battery box, which doubles as ballast, and its conduits
  kit.add(chamferBox(0.086, 0.03, 0.056, 0.003), at(0, 0.023, -0.029), iron, 1);
  kit.add(chamferBox(0.0876, 0.006, 0.0576, 0.001), at(0, 0.03, -0.029), accent, 0.8);
  for (const y of [0.013, 0.018, 0.023]) {
    kit.add(chamferBox(0.056, 0.0022, 0.003, 0.0006), at(0, y, -0.0005), ironDark, 0.5);
  }
  for (const side of [-1, 1]) {
    kit.rod([side * 0.041, 0.015, -0.028], [side * 0.084, 0.015, -0.028], 0.003, rubber);
  }

  // Work-light body, seen along the local +Z axis of its own frame
  kit.add(
    new THREE.CylinderGeometry(0.02, 0.013, 0.021, 24),
    inWorkFrame(at(0, 0, -0.0035, QUARTER_TURN)),
    ironDark,
    0.5,
  );
  for (const z of [-0.0168, -0.0202]) {
    kit.add(
      new THREE.CylinderGeometry(0.0148, 0.0148, 0.0016, 20),
      inWorkFrame(at(0, 0, z, QUARTER_TURN)),
      steel,
      0.5,
    );
  }
  kit.add(
    new THREE.CylinderGeometry(0.009, 0.009, 0.008, 12),
    inWorkFrame(at(0, 0, -0.0175, QUARTER_TURN)),
    ironDark,
  );
  kit.add(new THREE.TorusGeometry(0.021, 0.0022, 6, 28), inWorkFrame(at(0, 0, 0.01)), accent, 0.6);

  // Yoke
  for (const side of [-1, 1]) {
    kit.add(chamferBox(0.005, 0.047, 0.01, 0.001), at(side * 0.0265, 0.0605, WORK_Z), iron, 1);
    kit.add(
      new THREE.CylinderGeometry(0.0048, 0.0048, 0.0085, 6),
      at(side * 0.0265, WORK_Y, WORK_Z, 0, 0, QUARTER_TURN),
      steel,
      0.4,
    );
  }

  // Inner guard, bolted to the lamp
  kit.add(new THREE.TorusGeometry(0.013, 0.0012, 6, 20), inWorkFrame(at(0, 0, 0.019)), steel, 0.3);
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * TAU;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    kit.rod(
      [cos * 0.0215, sin * 0.0215, 0.01],
      [cos * 0.013, sin * 0.013, 0.019],
      0.0011,
      steel,
      0.3,
      workFrame,
    );
  }

  // Outer roll cage, left open at the front so nothing crosses the beam
  const cageX = 0.036;
  const cageBack = -0.052;
  const cageFront = -0.006;
  const cageTop = 0.112;
  const cageMiddle = 0.076;
  for (const x of [-cageX, cageX]) {
    for (const z of [cageBack, cageFront]) {
      kit.rod([x, 0.036, z], [x, cageTop, z], 0.0026, accent, 0.8);
      kit.add(new THREE.SphereGeometry(0.003, 8, 6), at(x, cageTop, z), accent, 0.8);
    }
    kit.rod([x, cageTop, cageBack], [x, cageTop, cageFront], 0.0026, accent, 0.8);
    kit.rod([x, cageMiddle, cageBack], [x, cageMiddle, cageFront], 0.002, ironDark, 0.8);
  }
  for (const z of [cageBack, cageFront]) {
    kit.rod([-cageX, cageTop, z], [cageX, cageTop, z], 0.0026, accent, 0.8);
  }
  kit.rod([-cageX, cageMiddle, cageBack], [cageX, cageMiddle, cageBack], 0.002, ironDark, 0.8);

  return kit.build();
}

/** Folding hardware. The origin is the hinge and +Y runs up the mast. */
function buildMast(weathering: Weathering): THREE.BufferGeometry {
  const kit = createAssembler(weathering);
  const iron = new THREE.Color(HUE.iron);
  const accent = new THREE.Color(HUE.accent);
  const steel = new THREE.Color(HUE.steel);

  kit.add(
    new THREE.CylinderGeometry(0.008, 0.008, 0.02, 14),
    at(0, 0, 0, 0, 0, QUARTER_TURN),
    iron,
    0.6,
  );
  kit.add(new THREE.CylinderGeometry(0.0055, 0.0055, 0.043, 12), at(0, 0.0255, 0), steel, 0.6);
  kit.add(new THREE.CylinderGeometry(0.0075, 0.0075, 0.006, 12), at(0, 0.018, 0), accent, 0.6);
  kit.add(new THREE.CylinderGeometry(0.0185, 0.009, 0.009, 24), at(0, 0.0495, 0), iron, 1);
  kit.add(new THREE.CylinderGeometry(0.0195, 0.0195, 0.003, 24), at(0, 0.0555, 0), accent, 0.7);
  kit.add(new THREE.CylinderGeometry(0.011, 0.019, 0.007, 24), at(0, 0.0975, 0), iron, 1);
  kit.add(new THREE.CylinderGeometry(0.005, 0.005, 0.004, 6), at(0, 0.103, 0), steel, 0.4);
  for (let i = 0; i < 4; i += 1) {
    const angle = ((i + 0.5) / 4) * TAU;
    const x = Math.cos(angle) * 0.0191;
    const z = Math.sin(angle) * 0.0191;
    kit.rod([x, 0.0555, z], [x, 0.0955, z], 0.0011, steel, 0.3);
  }
  return kit.build();
}

/** Turntable and curved reflector, open towards +Z, revolving about the mast axis. */
function buildRotor(weathering: Weathering): THREE.BufferGeometry {
  const kit = createAssembler(weathering);
  const steel = new THREE.Color(HUE.steel);
  const mirror = new THREE.Color(HUE.mirror);
  const profile = [
    new THREE.Vector2(0.0105, 0.0602),
    new THREE.Vector2(0.0125, 0.0675),
    new THREE.Vector2(0.0132, LAMP_CENTRE),
    new THREE.Vector2(0.0125, 0.0835),
    new THREE.Vector2(0.0105, 0.0908),
  ];
  kit.add(new THREE.CylinderGeometry(0.0135, 0.0135, 0.002, 20), at(0, 0.0592, 0), steel);
  kit.add(
    new THREE.LatheGeometry(profile, 16, Math.PI * 0.55, Math.PI * 0.9),
    new THREE.Matrix4(),
    mirror,
  );
  kit.add(chamferBox(0.008, 0.012, 0.0016, 0.0004), at(0, LAMP_CENTRE, -0.014), steel);
  return kit.build();
}

/** Ribbed lamp sleeve centred on the origin. The work-light reuses it, flattened into a disc. */
function buildLamp(): THREE.BufferGeometry {
  const profile = [
    new THREE.Vector2(0, -0.0135),
    new THREE.Vector2(0.005, -0.0135),
    new THREE.Vector2(0.0072, -0.0105),
    new THREE.Vector2(0.0062, -0.007),
    new THREE.Vector2(0.0072, -0.0035),
    new THREE.Vector2(0.0062, 0),
    new THREE.Vector2(0.0072, 0.0035),
    new THREE.Vector2(0.0062, 0.007),
    new THREE.Vector2(0.0072, 0.0105),
    new THREE.Vector2(0.005, 0.0135),
    new THREE.Vector2(0, 0.0135),
  ];
  const geometry = new THREE.LatheGeometry(profile, 14);
  // LatheGeometry leaves the normals of its last row at an arbitrary length.
  geometry.normalizeNormals();
  return geometry;
}

/** Barrel lens made of stacked prismatic rings, red at the foot and amber at the top. */
function buildBeaconLens(): THREE.BufferGeometry {
  const rings = 7;
  const pitch = (LENS_TOP - LENS_BASE) / rings;
  const profile = [new THREE.Vector2(LENS_RADIUS - 0.0014, LENS_BASE)];
  for (let i = 0; i < rings; i += 1) {
    const foot = LENS_BASE + pitch * i;
    profile.push(
      new THREE.Vector2(LENS_RADIUS, foot + pitch * 0.35),
      new THREE.Vector2(LENS_RADIUS - 0.0014, foot + pitch),
    );
  }
  const geometry = new THREE.LatheGeometry(profile, 28);
  geometry.normalizeNormals();

  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const amber = new THREE.Color(HUE.amberGlass);
  const red = new THREE.Color(HUE.redGlass);
  const shade = new THREE.Color();
  for (let i = 0; i < position.count; i += 1) {
    const height = (position.getY(i) - LENS_BASE) / (LENS_TOP - LENS_BASE);
    shade.copy(red).lerp(amber, THREE.MathUtils.smoothstep(height, 0.1, 0.75));
    shade.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** Shallow dome engraved with concentric prisms, already placed in front of the work lamp. */
function buildWorkLens(workFrame: THREE.Matrix4): THREE.BufferGeometry {
  const radius = 0.0185;
  const rings = 5;
  const dome = (r: number) => 0.003 * (1 - (r / radius) ** 2);
  // Running from the rim to the centre makes the outer face look along +Y.
  const profile = [new THREE.Vector2(radius, 0)];
  for (let i = 0; i < rings; i += 1) {
    const crest = radius * (1 - (i + 0.35) / rings);
    const valley = radius * (1 - (i + 1) / rings);
    profile.push(
      new THREE.Vector2(crest, dome(crest) + 0.0014),
      new THREE.Vector2(Math.max(0, valley), dome(valley)),
    );
  }
  const geometry = new THREE.LatheGeometry(profile, 28);
  geometry.applyMatrix4(at(0, 0, 0.0115, QUARTER_TURN).premultiply(workFrame));
  geometry.normalizeNormals();
  return geometry;
}

/**
 * One beam: the side of an oblique cone from the lens to the roof, plus the patch it lights there.
 * Both share the same outline, so the patch always sits exactly where the cone lands.
 * `aBeam` holds (progress, kind): distance along the cone with kind 0, radius in the patch with 1.
 */
function buildBeam(): THREE.BufferGeometry {
  const positions: number[] = [];
  const profile: number[] = [];
  const indices: number[] = [];
  const { sides, coneSteps, poolSteps } = BEAM;

  const axisY = BEAM.poolY - BEAM.apertureY;
  const axisZ = BEAM.poolZ - BEAM.apertureZ;
  const length = Math.hypot(axisY, axisZ);
  const liftY = (axisZ / length) * BEAM.apertureRadius;
  const liftZ = (-axisY / length) * BEAM.apertureRadius;

  for (let step = 0; step <= coneSteps; step += 1) {
    const progress = step / coneSteps;
    for (let i = 0; i < sides; i += 1) {
      const cos = Math.cos((i / sides) * TAU);
      const sin = Math.sin((i / sides) * TAU);
      positions.push(
        THREE.MathUtils.lerp(BEAM.apertureRadius, BEAM.poolHalfWidth, progress) * cos,
        THREE.MathUtils.lerp(BEAM.apertureY + liftY * sin, BEAM.poolY, progress),
        THREE.MathUtils.lerp(
          BEAM.apertureZ + liftZ * sin,
          BEAM.poolZ + BEAM.poolHalfLength * sin,
          progress,
        ),
      );
      profile.push(progress, 0);
    }
  }
  for (let step = 0; step < coneSteps; step += 1) {
    for (let i = 0; i < sides; i += 1) {
      const next = (i + 1) % sides;
      const near = step * sides;
      const far = near + sides;
      indices.push(near + i, near + next, far + i, near + next, far + next, far + i);
    }
  }

  const centre = positions.length / 3;
  positions.push(0, BEAM.poolY, BEAM.poolZ);
  profile.push(0, 1);
  for (let step = 1; step <= poolSteps; step += 1) {
    const radius = step / poolSteps;
    for (let i = 0; i < sides; i += 1) {
      const angle = (i / sides) * TAU;
      positions.push(
        Math.cos(angle) * BEAM.poolHalfWidth * radius,
        BEAM.poolY,
        BEAM.poolZ + Math.sin(angle) * BEAM.poolHalfLength * radius,
      );
      profile.push(radius, 1);
    }
  }
  for (let i = 0; i < sides; i += 1) {
    const next = (i + 1) % sides;
    indices.push(centre, centre + 1 + next, centre + 1 + i);
    for (let step = 1; step < poolSteps; step += 1) {
      const inner = centre + 1 + (step - 1) * sides;
      const outer = inner + sides;
      indices.push(inner + i, inner + next, outer + next, inner + i, outer + next, outer + i);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aBeam', new THREE.Float32BufferAttribute(profile, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// ---------------------------------------------------------------------------------------------
// Materials

/** Painted iron under a film of water: a rough coat of paint below a smooth clear one. */
function createIron(name: string): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    name,
    vertexColors: true,
    metalness: 0.35,
    roughness: 0.48,
    clearcoat: 0.55,
    clearcoatRoughness: 0.18,
  });
}

function createGlass(
  name: string,
  color: number,
  emissive: number,
  opacity: number,
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    name,
    color,
    emissive,
    emissiveIntensity: 0,
    metalness: 0,
    roughness: 0.14,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity,
    depthWrite: false,
  });
}

const BEAM_VERTEX = /* glsl */ `
attribute vec2 aBeam;
varying vec2 vBeam;
varying vec3 vTint;
varying vec3 vViewNormal;
varying vec3 vViewPoint;
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>

void main() {
  vec4 placed = vec4(position, 1.0);
  vec3 turned = normal;
  vTint = vec3(1.0);
  #ifdef USE_INSTANCING
    mat3 basis = mat3(instanceMatrix);
    turned /= vec3(dot(basis[0], basis[0]), dot(basis[1], basis[1]), dot(basis[2], basis[2]));
    turned = basis * turned;
    placed = instanceMatrix * placed;
  #endif
  #ifdef USE_INSTANCING_COLOR
    vTint = instanceColor;
  #endif
  vec4 mvPosition = modelViewMatrix * placed;
  gl_Position = projectionMatrix * mvPosition;
  vBeam = aBeam;
  vViewNormal = normalMatrix * turned;
  vViewPoint = mvPosition.xyz;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}
`;

const BEAM_FRAGMENT = /* glsl */ `
varying vec2 vBeam;
varying vec3 vTint;
varying vec3 vViewNormal;
varying vec3 vViewPoint;
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>

void main() {
  #include <logdepthbuf_fragment>
  float strength;
  if (vBeam.y < 0.5) {
    // The cone fades towards its outline, so it reads as lit haze and not as a solid.
    vec3 toEye = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(-vViewPoint);
    float facing = abs(dot(normalize(vViewNormal), toEye));
    float along = mix(1.0, 0.1, smoothstep(0.0, 1.0, vBeam.x)) * smoothstep(0.0, 0.08, vBeam.x);
    strength = 0.55 * along * facing * facing;
  } else {
    // Faint rings: the print left on the roof by the concentric lens.
    float rings = 0.88 + 0.12 * cos(vBeam.x * 22.0);
    strength = 0.6 * (1.0 - smoothstep(0.2, 1.0, vBeam.x)) * rings;
  }
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      float haze = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      float haze = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
    strength *= 1.0 - haze;
  #endif
  gl_FragColor = vec4(vTint, strength);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function createBeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name: 'shelter-lights/beam',
    uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    vertexShader: BEAM_VERTEX,
    fragmentShader: BEAM_FRAGMENT,
    fog: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    // Only the near half of a cone is drawn, which halves its overdraw.
    side: THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
}

// ---------------------------------------------------------------------------------------------
// Motion: every step is solved exactly, so the result does not depend on the frame rate

/** Moves the level towards `target` and returns the time left once it is reached. */
function advanceLevel(beacon: Beacon, target: number, seconds: number): number {
  const gap = target - beacon.level;
  const reach = Math.abs(gap) / LEVEL_SLEW;
  if (reach > seconds) {
    beacon.level += Math.sign(gap) * LEVEL_SLEW * seconds;
    return 0;
  }
  beacon.level = target;
  return seconds - reach;
}

/** Same for the rotor speed, integrating the angle travelled along the way. */
function advanceSpin(beacon: Beacon, target: number, seconds: number): number {
  const start = beacon.spin;
  const gap = target - start;
  const reach = Math.abs(gap) / SPIN_SLEW;
  const ramp = Math.min(reach, seconds);
  const end = reach > seconds ? start + Math.sign(gap) * SPIN_SLEW * seconds : target;
  const turn = beacon.turn + (start + end) * 0.5 * ramp + end * (seconds - ramp);
  beacon.turn = turn - Math.floor(turn);
  beacon.spin = end;
  return seconds - ramp;
}

function beaconLevelFor(alert: number): number {
  return alert > 0 ? BEACON_LEVEL_FLOOR + (1 - BEACON_LEVEL_FLOOR) * alert : 0;
}

function workLevelFor(alert: number): number {
  return alert > 0 ? WORK_LEVEL_FLOOR + (1 - WORK_LEVEL_FLOOR) * alert : 0;
}

/** Raise, lock, then light; darken, stop, then fold. A mast never moves while lit. */
function advanceBeacon(beacon: Beacon, seconds: number, alert: number): void {
  if (alert > 0) {
    let left = seconds;
    if (beacon.deploy < 1) {
      const needed = (1 - beacon.deploy) * beacon.unfoldSeconds;
      if (needed > left) {
        beacon.deploy += left / beacon.unfoldSeconds;
        return;
      }
      beacon.deploy = 1;
      left -= needed;
    }
    advanceLevel(beacon, beaconLevelFor(alert), left);
    advanceSpin(beacon, SHELTER_LIGHTS_SPEC.maxTurnsPerSecond * (0.5 + 0.5 * alert), left);
    return;
  }
  const dark = advanceLevel(beacon, 0, seconds);
  const stopped = advanceSpin(beacon, 0, seconds);
  beacon.deploy = Math.max(0, beacon.deploy - Math.min(dark, stopped) / beacon.unfoldSeconds);
}

/** Reduced motion: poses change at once and never drift; only the light still fades. */
function settleBeacon(beacon: Beacon, seconds: number, alert: number): void {
  beacon.turn = PARKED_TURN;
  beacon.spin = 0;
  if (alert > 0) beacon.deploy = 1;
  advanceLevel(beacon, beaconLevelFor(alert), seconds);
  if (alert === 0 && beacon.level === 0) beacon.deploy = 0;
}

/** Perceived response of a lamp: quicker at the bottom, flat at the top. */
function glow(level: number): number {
  return level * (2 - level);
}

// ---------------------------------------------------------------------------------------------

/**
 * Builds the rig, folded and dark. The same seed always gives the same paint wear, unfolding times
 * and first rotor headings; a non-finite seed behaves like 0.
 */
export function shelterLights(seed: number): ShelterLights {
  const random = createRandom(seed);
  const weathering: Weathering = {
    x: random() * TAU,
    y: random() * TAU,
    z: random() * TAU,
    rust: 0.35 + random() * 0.4,
  };

  const group = new THREE.Group();
  group.name = 'shelter-lights';
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const pools: THREE.InstancedMesh[] = [];
  const parts: THREE.Object3D[] = [];

  const { width, height, depth, minUnfoldSeconds, maxUnfoldSeconds } = SHELTER_LIGHTS_SPEC;
  const envelope = new THREE.Box3(
    new THREE.Vector3(-width / 2, 0, -depth / 2),
    new THREE.Vector3(width / 2, height, depth / 2),
  );

  function adopt(
    mesh: THREE.Mesh,
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
  ): void {
    mesh.name = name;
    mesh.matrixAutoUpdate = false;
    geometries.push(geometry);
    materials.push(material);
    parts.push(mesh);
    group.add(mesh);
  }

  function createPool<M extends THREE.Material>(
    name: string,
    geometry: THREE.BufferGeometry,
    material: M,
    count: number,
  ): THREE.InstancedMesh<THREE.BufferGeometry, M> {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Instances move, so culling relies on the envelope they can never leave.
    mesh.boundingBox = envelope.clone();
    mesh.boundingSphere = envelope.getBoundingSphere(new THREE.Sphere());
    adopt(mesh, name, geometry, material);
    pools.push(mesh);
    return mesh;
  }

  function createTints(count: number): THREE.InstancedBufferAttribute {
    const tints = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
    tints.setUsage(THREE.DynamicDrawUsage);
    return tints;
  }

  const workFrame = at(0, WORK_Y, WORK_Z, WORK_TILT);

  // The two irons are separate materials because one is drawn instanced and the other is not:
  // sharing a single one would make the renderer re-check its program on every frame.
  const chassisGeometry = buildChassis(weathering, workFrame);
  const chassisMaterial = createIron('shelter-lights/iron-fixed');
  const chassis = new THREE.Mesh(chassisGeometry, chassisMaterial);
  adopt(chassis, SHELTER_LIGHTS_PARTS.chassis, chassisGeometry, chassisMaterial);
  chassis.castShadow = true;
  chassis.receiveShadow = true;

  const masts = createPool(
    SHELTER_LIGHTS_PARTS.masts,
    buildMast(weathering),
    createIron('shelter-lights/iron-folding'),
    BEACON_COUNT,
  );
  masts.castShadow = true;
  masts.receiveShadow = true;

  const rotors = createPool(
    SHELTER_LIGHTS_PARTS.rotors,
    buildRotor(weathering),
    new THREE.MeshStandardMaterial({
      name: 'shelter-lights/reflector',
      vertexColors: true,
      metalness: 0.75,
      roughness: 0.24,
      side: THREE.DoubleSide,
    }),
    BEACON_COUNT,
  );

  // Lamps are light sources, so they are drawn unlit; their tint is their brightness.
  const lamps = createPool(
    SHELTER_LIGHTS_PARTS.lamps,
    buildLamp(),
    new THREE.MeshBasicMaterial({ name: 'shelter-lights/lamp' }),
    LIGHT_COUNT,
  );
  lamps.instanceColor = createTints(LIGHT_COUNT);

  // Transparent parts share the group's origin, hence the same sorting depth: the renderer then
  // falls back on creation order, which puts the glass before the beams.
  const lensMaterial = createGlass('shelter-lights/beacon-glass', 0xffffff, HUE.amberLight, 0.46);
  lensMaterial.vertexColors = true;
  const lenses = createPool(
    SHELTER_LIGHTS_PARTS.beaconLenses,
    buildBeaconLens(),
    lensMaterial,
    BEACON_COUNT,
  );

  const workLensGeometry = buildWorkLens(workFrame);
  const workLensMaterial = createGlass(
    'shelter-lights/work-glass',
    HUE.clearGlass,
    HUE.workLight,
    0.38,
  );
  adopt(
    new THREE.Mesh(workLensGeometry, workLensMaterial),
    SHELTER_LIGHTS_PARTS.workLens,
    workLensGeometry,
    workLensMaterial,
  );

  const beams = createPool(
    SHELTER_LIGHTS_PARTS.beams,
    buildBeam(),
    createBeamMaterial(),
    LIGHT_COUNT,
  );
  beams.instanceColor = createTints(LIGHT_COUNT);
  // Light must not intercept a click meant for the building.
  beams.raycast = () => {};

  const beacons: Beacon[] = [];
  for (let slot = 0; slot < BEACON_COUNT; slot += 1) {
    beacons.push({
      slot,
      side: slot === 0 ? -1 : 1,
      unfoldSeconds: minUnfoldSeconds + random() * (maxUnfoldSeconds - minUnfoldSeconds),
      mast: new THREE.Matrix4(),
      deploy: 0,
      level: 0,
      spin: 0,
      turn: random(),
      // NaN differs from everything, which forces the first drawing.
      drawnDeploy: Number.NaN,
      drawnTurn: Number.NaN,
      drawnLevel: Number.NaN,
    });
  }

  // Scratch values reused by every tick
  const matrix = new THREE.Matrix4();
  const tint = new THREE.Color();
  const amberLight = new THREE.Color(HUE.amberLight);
  const redLight = new THREE.Color(HUE.redLight);
  const workLight = new THREE.Color(HUE.workLight);
  const lampOff = new THREE.Color(HUE.lampOff);

  // The work-light never moves: its lamp and beam are placed once.
  lamps.setMatrixAt(
    WORK_SLOT,
    at(0, 0, 0.0085, QUARTER_TURN)
      .premultiply(workFrame)
      .scale(new THREE.Vector3(1.9, 0.12, 1.9)),
  );
  beams.setMatrixAt(
    WORK_SLOT,
    new THREE.Matrix4().makeScale(1.8, 0.647, 1.9).setPosition(0, 0, -0.0409),
  );

  let workLevel = 0;
  let drawnWorkLevel = Number.NaN;
  let command = 0;
  let commandDirection = 0;
  let sinceReversal = Number.POSITIVE_INFINITY;
  let started = false;
  let disposed = false;

  /** Follows `alert`, but refuses to change direction again too soon after a reversal. */
  function updateCommand(seconds: number, alert: number): void {
    sinceReversal += seconds;
    const direction = Math.sign(alert - command);
    if (direction === 0) return;
    if (direction !== commandDirection) {
      if (sinceReversal < SHELTER_LIGHTS_SPEC.reversalHoldSeconds) return;
      commandDirection = direction;
      sinceReversal = 0;
    }
    command = alert;
  }

  /** Amber when the alert is low, red when it is high. */
  function beaconTint(level: number): THREE.Color {
    const heat = THREE.MathUtils.clamp((level - BEACON_LEVEL_FLOOR) / (1 - BEACON_LEVEL_FLOOR), 0, 1);
    return tint.copy(amberLight).lerp(redLight, heat);
  }

  /** Lights one slot with the hue currently held by `tint`. */
  function drawLight(slot: number, brightness: number, lampGain: number, beamGain: number): void {
    matchLamp(slot, brightness * lampGain);
    beams.setColorAt(slot, tint.multiplyScalar(brightness * beamGain));
  }

  /** A lamp never goes fully black: its unlit sleeve remains visible behind the glass. */
  const lampTint = new THREE.Color();
  function matchLamp(slot: number, brightness: number): void {
    lampTint.copy(tint).multiplyScalar(brightness).add(lampOff);
    lamps.setColorAt(slot, lampTint);
  }

  /** Copies the state into the buffers. A settled rig writes and uploads nothing. */
  function draw(): void {
    let mastsMoved = false;
    let rotorsMoved = false;
    let lightsChanged = false;

    for (const beacon of beacons) {
      const { slot, side, mast } = beacon;
      const x = side * BEACON_X;
      const mastMoved = beacon.deploy !== beacon.drawnDeploy;
      const rotorMoved = mastMoved || beacon.turn !== beacon.drawnTurn;

      if (mastMoved) {
        const fold = (1 - THREE.MathUtils.smootherstep(beacon.deploy, 0, 1)) * QUARTER_TURN;
        mast.makeRotationX(fold).setPosition(x, HINGE_Y, HINGE_Z);
        masts.setMatrixAt(slot, mast);
        lenses.setMatrixAt(slot, mast);
        matrix
          .copy(mast)
          .setPosition(
            x,
            HINGE_Y + Math.cos(fold) * LAMP_CENTRE,
            HINGE_Z + Math.sin(fold) * LAMP_CENTRE,
          );
        lamps.setMatrixAt(slot, matrix);
        beacon.drawnDeploy = beacon.deploy;
        mastsMoved = true;
      }
      if (rotorMoved) {
        const yaw = side * beacon.turn * TAU;
        matrix.makeRotationY(yaw).premultiply(mast);
        rotors.setMatrixAt(slot, matrix);
        // The beam lives in the roof's frame: it is only lit while the mast is upright.
        matrix.makeRotationY(yaw).setPosition(x, 0, HINGE_Z);
        beams.setMatrixAt(slot, matrix);
        beacon.drawnTurn = beacon.turn;
        rotorsMoved = true;
      }
      if (beacon.level !== beacon.drawnLevel) {
        beaconTint(beacon.level);
        drawLight(slot, glow(beacon.level), 1.5, 1);
        beacon.drawnLevel = beacon.level;
        lightsChanged = true;
      }
    }

    if (workLevel !== drawnWorkLevel) {
      tint.copy(workLight);
      drawLight(WORK_SLOT, glow(workLevel), 1.2, 0.5);
      workLensMaterial.emissiveIntensity = glow(workLevel) * 0.7;
      drawnWorkLevel = workLevel;
      lightsChanged = true;
    }

    if (mastsMoved) {
      masts.instanceMatrix.needsUpdate = true;
      lenses.instanceMatrix.needsUpdate = true;
      lamps.instanceMatrix.needsUpdate = true;
    }
    if (rotorsMoved) {
      rotors.instanceMatrix.needsUpdate = true;
      beams.instanceMatrix.needsUpdate = true;
    }
    if (lightsChanged) {
      if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
      if (beams.instanceColor) beams.instanceColor.needsUpdate = true;
      // Both lenses share a material: the dimmer beacon decides, so an unlit one never glows.
      let shared = 1;
      let lit = workLevel > 0;
      for (const beacon of beacons) {
        shared = Math.min(shared, beacon.level);
        lit = lit || beacon.level > 0;
      }
      lensMaterial.emissive.copy(beaconTint(shared));
      lensMaterial.emissiveIntensity = glow(shared) * 0.55;
      beams.visible = lit;
    }
  }

  function tick(seconds: number, alert: number, reduced: boolean): void {
    if (disposed) return;
    // Written so that NaN fails the comparison and falls back to 0.
    const step =
      seconds > 0 && seconds < Number.POSITIVE_INFINITY
        ? Math.min(seconds, SHELTER_LIGHTS_SPEC.maxStepSeconds)
        : 0;
    updateCommand(step, alert >= ALERT_FLOOR ? Math.min(alert, 1) : 0);

    // A rig that first appears in reduced motion shows its final state straight away: nothing was
    // visible before, so there is no transition to soften.
    const fade = reduced && !started ? Number.POSITIVE_INFINITY : step;
    started = true;

    for (const beacon of beacons) {
      if (reduced) settleBeacon(beacon, fade, command);
      else advanceBeacon(beacon, step, command);
    }

    const workTarget = workLevelFor(command);
    const workGap = workTarget - workLevel;
    const workReach = LEVEL_SLEW * fade;
    if (Math.abs(workGap) <= workReach) workLevel = workTarget;
    else workLevel += Math.sign(workGap) * workReach;

    draw();
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    for (const part of parts) group.remove(part);
    for (const pool of pools) pool.dispose();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  }

  draw();
  return { group, tick, dispose };
}
