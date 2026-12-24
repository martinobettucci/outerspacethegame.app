/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
/**
 * Bastion: a deployable field barricade.
 *
 * Seven flat storage crates plant their outriggers, kick out a sloped toe, raise
 * their armoured lids, close the seams between them, then lift a self-levelling
 * rangefinder and a telescopic mast carrying a rescue beacon.
 *
 * LOCAL AXES (units are those of the parent group)
 *   +Y  up; the ground is y = 0 and the origin sits on it, under the middle crate.
 *   Z   the line of cover, 2.1 long (-1.05 .. 1.05).
 *   X   its depth, 0.64 (-0.32 .. 0.32). +X faces the threat, -X shelters the crew.
 *   Heights: 0.08 stowed, 0.14 cover and 0.72 mast head once deployed.
 *
 * INTEGRATION
 *   const barricade = bastion(seed);
 *   parent.add(barricade.group);              // place, turn or scale the group freely
 *   barricade.tick(elapsed, progress, reduced); // once per rendered frame
 *   barricade.dispose(); parent.remove(barricade.group);
 *
 * STATUS INPUTS
 *   seconds   ABSOLUTE elapsed time, not a frame delta. The pose is a pure function of
 *             the inputs, so frame rate and dropped frames cannot make it drift.
 *   progress  deployment state, clamped to 0..1 and owned by the caller. The teal
 *             confirmation only lights over the last 2 %, and is complete at 1.
 *   reduced   reduced motion: no scan, no pulse, and deployment is shown as a cut from
 *             one completed stage to the next instead of continuous travel.
 *   A non-finite seconds or progress is ignored and the last valid value is kept.
 *
 * OWNERSHIP
 *   The module owns every geometry, material and instance buffer it creates, all of
 *   them at construction. It never touches the group's transform, its parent, the
 *   renderer, or children added by the caller. dispose() releases only its own
 *   resources, leaves the (now empty) group where it is, and may be called repeatedly.
 *
 * COST
 *   18 draws in the colour pass, opaque only, no texture and no light. Meshes receive
 *   shadows but do not cast them: each caster would add a draw to the shadow pass.
 */
import * as THREE from 'three';

export interface Bastion {
  /** Mount point. Its transform belongs to the caller. */
  readonly group: THREE.Group;
  /** Poses the barricade for an absolute time, a 0..1 deployment and a motion preference. */
  tick(seconds: number, progress: number, reduced: boolean): void;
  /** Releases owned resources. Safe to call more than once; later ticks do nothing. */
  dispose(): void;
}

// ---------------------------------------------------------------------------
// Dimensions
// ---------------------------------------------------------------------------

const CRATE_COUNT = 7;
const CRATE_LENGTH = 0.274;
const CRATE_PITCH = 0.304;
const CRATE_MIDDLE = (CRATE_COUNT - 1) / 2;
const JOINT_COUNT = CRATE_COUNT - 1;
const DECK_Y = 0.044;

const COVER_HEIGHT = 0.14;
const HINGE_X = 0.12;
const HINGE_Y = 0.058;
const PLATE_THICKNESS = 0.016;
const PLATE_CHAMFER = 0.003;
/** Plate angle about Z: a quarter turn lies flat on the deck, zero would be vertical. */
const PLATE_STOWED = Math.PI / 2;
const PLATE_RAISED = Math.PI / 18;
/** Derived so that the highest edge of the reclined plate lands exactly on the cover line. */
const PLATE_LENGTH =
  (COVER_HEIGHT - HINGE_Y - (PLATE_THICKNESS - PLATE_CHAMFER) * Math.sin(PLATE_RAISED)) /
  Math.cos(PLATE_RAISED);

const SHUTTER_TRAVEL = 0.044;

const TOE_X = 0.1335;
const TOE_Y = 0.002;
const TOE_LENGTH = 0.074;
const TOE_TILT = 0.81;

const FOOT_X = 0.172;
const FOOT_TRAVEL = 0.128;
const FOOT_LIFT = 0.008;
const ARM_OFFSET = 0.0075;

const STRUT_X = -0.04;
const STRUT_Y = 0.051;
const STRUT_SPACING = 0.07;
const STRUT_COUNT = CRATE_COUNT * 2;
const LUG_ALONG = 0.055;
const LUG_BEHIND = 0.007;
const BARREL_LENGTH = 0.085;
const ROD_LENGTH = 0.09;

/** The rear lane, behind the lids, where mast, rangefinder and kit are stowed. */
const LANE_X = -0.088;

const MAST_Y = 0.062;
const MAST_HEIGHT = 0.72;
/** Height of the beacon cap above the pivot while every stage is retracted. */
const MAST_RETRACTED = 0.304;
const MAST_STAGE_TRAVEL = (MAST_HEIGHT - MAST_Y - MAST_RETRACTED) / 2;

const PETAL_COUNT = 6;
const PETAL_RADIUS = 0.0105;
const PETAL_Y = 0.258;
const PETAL_OPEN = 1.15;

const LINK_COUNT = 2;
const LINK_LENGTH = 0.11;
const LINK_Y = 0.05;
const LINK_Z = -0.545;
const LINK_RAISED = (75 * Math.PI) / 180;

// ---------------------------------------------------------------------------
// Timing
// ---------------------------------------------------------------------------

/**
 * Progress values at which every mechanism is at rest. Reduced motion only ever
 * shows these: stowed, planted, toe down, plates up, seams locked, mast upright,
 * mast extended, beacon open, confirmed.
 */
const STAGES: readonly number[] = [0, 0.2, 0.34, 0.58, 0.66, 0.78, 0.92, 0.98, 1];

const SCAN_PERIOD = 14;
const SCAN_ANGLE = 0.9;
/** 0.42 Hz, smooth: far below the three flashes per second photosensitivity limit. */
const PULSE_PERIOD = 2.4;
const PULSE_FLOOR = 0.35;
const PULSE_STEADY = 0.7;
const LAMP_INTENSITY = 1.9;
const BEACON_INTENSITY = 2.6;

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Progress through a window, with zero speed and acceleration at both ends. */
function ease(progress: number, start: number, end: number): number {
  const t = clamp01((progress - start) / (end - start));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function completedStage(progress: number): number {
  let held = 0;
  for (let i = 0; i < STAGES.length; i += 1) {
    const stage = STAGES[i];
    if (stage !== undefined && stage <= progress) held = stage;
  }
  return held;
}

/** Position within a repeating period, 0..1, for any finite time including negatives. */
function cycle(seconds: number, period: number): number {
  return (((seconds % period) + period) % period) / period;
}

function crateZ(index: number): number {
  return (index - CRATE_MIDDLE) * CRATE_PITCH;
}

function jointZ(index: number): number {
  return (index - (JOINT_COUNT - 1) / 2) * CRATE_PITCH;
}

/** Deterministic 0..1 generator (mulberry32). Fractional seeds stay distinct. */
function createRandom(seed: number): () => number {
  const valid = Number.isFinite(seed) ? seed : 0;
  const whole = Math.trunc(valid);
  const fraction = Math.floor(Math.abs(valid - whole) * 0x100000000);
  let state = (whole ^ fraction) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 0x100000000;
  };
}

// ---------------------------------------------------------------------------
// Geometry (construction time only)
// ---------------------------------------------------------------------------

/** A centred box whose twelve edges are cut, so that machined edges catch the light. */
function bevelBox(width: number, height: number, depth: number, bevel: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const signs = [-1, 1] as const;

  /** Corner of the box as seen by one face: full extent on its axis, inset on the others. */
  const at = (face: 0 | 1 | 2, sx: number, sy: number, sz: number): THREE.Vector3 =>
    new THREE.Vector3(
      sx * (width / 2 - (face === 0 ? 0 : bevel)),
      sy * (height / 2 - (face === 1 ? 0 : bevel)),
      sz * (depth / 2 - (face === 2 ? 0 : bevel)),
    );

  const triangle = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): void => {
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    // The solid is convex around the origin, so an outward normal points away from it.
    const outward = normal.dot(a) >= 0;
    if (!outward) normal.negate();
    for (const point of outward ? [a, b, c] : [a, c, b]) {
      positions.push(point.x, point.y, point.z);
      normals.push(normal.x, normal.y, normal.z);
    }
  };
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3): void => {
    triangle(a, b, c);
    triangle(a, c, d);
  };

  for (const s of signs) {
    quad(at(0, s, -1, -1), at(0, s, 1, -1), at(0, s, 1, 1), at(0, s, -1, 1));
    quad(at(1, -1, s, -1), at(1, 1, s, -1), at(1, 1, s, 1), at(1, -1, s, 1));
    quad(at(2, -1, -1, s), at(2, 1, -1, s), at(2, 1, 1, s), at(2, -1, 1, s));
    for (const t of signs) {
      quad(at(0, s, t, -1), at(0, s, t, 1), at(1, s, t, 1), at(1, s, t, -1));
      quad(at(0, s, -1, t), at(0, s, 1, t), at(2, s, 1, t), at(2, s, -1, t));
      quad(at(1, -1, s, t), at(1, 1, s, t), at(2, 1, s, t), at(2, -1, s, t));
      for (const u of signs) triangle(at(0, s, t, u), at(1, s, t, u), at(2, s, t, u));
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}

/** A plate cut from a (z, y) outline, occupying x = 0 .. thickness with +X outward. */
function slab(
  outline: ReadonlyArray<readonly [number, number]>,
  thickness: number,
  chamfer: number,
): THREE.BufferGeometry {
  const shape = new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(z, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: thickness - chamfer * 2,
    steps: 1,
    bevelEnabled: chamfer > 0,
    bevelThickness: chamfer,
    bevelSize: chamfer,
    bevelOffset: -chamfer,
    bevelSegments: 1,
  });
  geometry.rotateY(-Math.PI / 2);
  geometry.translate(thickness - chamfer, 0, 0);
  return geometry;
}

/** A rectangle from y = 0 with its two upper corners cut. */
function clippedOutline(length: number, height: number, clip: number): Array<readonly [number, number]> {
  const half = length / 2;
  return [
    [-half, 0],
    [half, 0],
    [half, height - clip],
    [half - clip, height],
    [-half + clip, height],
    [-half, height - clip],
  ];
}

/** An upright cylinder, or a frustum when the two radii differ. */
function tube(radius: number, length: number, sides: number, topRadius = radius): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(topRadius, radius, length, sides);
}

/** Merges painted solids into a single buffer, so that a whole assembly is one draw. */
class PartBuilder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];

  add(
    source: THREE.BufferGeometry,
    paint: THREE.Color,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ): this {
    const solid = source.index === null ? source : source.toNonIndexed();
    solid.applyMatrix4(
      new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z),
    );
    const position = solid.getAttribute('position');
    const normal = solid.getAttribute('normal');
    for (let i = 0; i < position.count; i += 1) {
      this.positions.push(position.getX(i), position.getY(i), position.getZ(i));
      this.normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      this.colors.push(paint.r, paint.g, paint.b);
    }
    return this;
  }

  /** `groundShade` below 1 darkens surfaces near y = 0, seating static parts on the ground. */
  build(groundShade = 1): THREE.BufferGeometry {
    const colors = this.colors.map((channel, i) => {
      const y = this.positions[i - (i % 3) + 1] ?? 0;
      return channel * (groundShade + (1 - groundShade) * clamp01(y / DECK_Y));
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeBoundingSphere();
    return geometry;
  }
}

interface Palette {
  readonly ceramic: THREE.Color;
  readonly ceramicLight: THREE.Color;
  readonly ceramicDeep: THREE.Color;
  readonly steel: THREE.Color;
  readonly steelDark: THREE.Color;
  readonly pale: THREE.Color;
  readonly amber: THREE.Color;
  readonly charcoal: THREE.Color;
}

function createPalette(): Palette {
  return {
    ceramic: new THREE.Color(0x1b4348),
    ceramicLight: new THREE.Color(0x2b5d61),
    ceramicDeep: new THREE.Color(0x102c30),
    steel: new THREE.Color(0x858f93),
    steelDark: new THREE.Color(0x454f53),
    pale: new THREE.Color(0xa9bcb9),
    amber: new THREE.Color(0xd9901f),
    charcoal: new THREE.Color(0x15191b),
  };
}

function shaded(color: THREE.Color, factor: number): THREE.Color {
  return color.clone().multiplyScalar(factor);
}

/** A hazard panel with real thickness: slanted amber bars standing on a charcoal plate. */
function addHazard(
  part: PartBuilder,
  paint: Palette,
  x: number,
  y: number,
  z: number,
  facing: 1 | -1,
): void {
  part.add(bevelBox(0.002, 0.016, 0.066, 0.0006), paint.charcoal, x + facing * 0.0002, y, z);
  for (const offset of [-0.028, -0.008, 0.012]) {
    const bar = slab([[0, 0], [0.01, 0], [0.018, 0.012], [0.008, 0.012]], 0.0022, 0);
    part.add(bar, paint.amber, x, y - 0.006, z + facing * offset, 0, facing > 0 ? 0 : Math.PI);
  }
}

/** Crate shells, raised lids, stowed kit. */
function buildCrateShells(
  paint: Palette,
  tints: readonly number[],
  random: () => number,
): THREE.BufferGeometry {
  const part = new PartBuilder();
  const hazardParity = random() < 0.5 ? 0 : 1;

  for (let i = 0; i < CRATE_COUNT; i += 1) {
    const z = crateZ(i);
    const tint = tints[i] ?? 1;
    const shell = shaded(paint.ceramic, tint);
    const lid = shaded(paint.ceramicLight, tint);
    part.add(bevelBox(0.26, DECK_Y, CRATE_LENGTH, 0.005), shell, 0, DECK_Y / 2, z);
    // Three lids, separated by the channels in which the struts lie.
    part.add(bevelBox(0.082, 0.03, 0.114, 0.004), lid, -0.007, 0.057, z);
    part.add(bevelBox(0.082, 0.03, 0.05, 0.004), shell, -0.007, 0.057, z - 0.108);
    part.add(bevelBox(0.082, 0.03, 0.05, 0.004), shell, -0.007, 0.057, z + 0.108);
    part.add(bevelBox(0.01, 0.012, 0.262, 0.002), shell, -0.124, 0.049, z);
    part.add(bevelBox(0.006, 0.022, 0.16, 0.002), paint.ceramicDeep, -0.131, 0.022, z);
    if (i % 2 === hazardParity) addHazard(part, paint, -0.134, 0.022, z, -1);
  }

  // Lanes left free by the mast (crates 3 and 4) and the rangefinder (crate 1).
  for (const crate of [0, 2, 5, 6]) {
    for (const side of [-1, 1]) {
      const width = 0.046 + random() * 0.01;
      const height = 0.02 + random() * 0.01;
      const length = 0.07 + random() * 0.04;
      const color = random() < 0.5 ? paint.ceramicDeep : paint.ceramicLight;
      part.add(
        bevelBox(width, height, length, 0.004),
        color,
        LANE_X,
        0.043 + height / 2,
        crateZ(crate) + side * 0.066,
      );
    }
  }
  part.add(bevelBox(0.05, 0.024, 0.07, 0.004), paint.ceramicDeep, LANE_X, 0.055, crateZ(4) + 0.085);

  return part.build(0.62);
}

/** Everything in steel that never moves: keel, hinge shaft, brackets, mast yoke. */
function buildCrateHardware(paint: Palette): THREE.BufferGeometry {
  const part = new PartBuilder();
  part.add(bevelBox(0.2, 0.012, 2.06, 0.003), paint.steelDark, 0, 0.008, 0);
  part.add(tube(0.005, 2.09, 10), paint.steel, HINGE_X, HINGE_Y, 0, Math.PI / 2);

  for (let j = 0; j < JOINT_COUNT; j += 1) {
    const z = jointZ(j);
    // Outrigger guide, and the hinge bracket that also closes the seam at deck level.
    part.add(bevelBox(0.21, 0.006, 0.034, 0.001), paint.steelDark, 0, 0.04, z);
    part.add(bevelBox(0.014, 0.026, 0.027, 0.002), paint.steel, 0.121, 0.052, z);
  }

  for (let i = 0; i < CRATE_COUNT; i += 1) {
    for (const side of [-1, 1]) {
      const z = crateZ(i);
      part.add(bevelBox(0.013, 0.012, 0.05, 0.002), paint.steel, 0.1235, 0.049, z + side * 0.08);
      part.add(bevelBox(0.014, 0.006, 0.018, 0.001), paint.steelDark, STRUT_X, 0.045, z + side * STRUT_SPACING);
      part.add(bevelBox(0.012, 0.03, 0.012, 0.002), paint.steel, -0.128, 0.022, z + side * 0.131);
      part.add(bevelBox(0.006, 0.012, 0.02, 0.001), paint.steel, -0.134, 0.036, z + side * 0.098);
    }
  }

  // Mast yoke, its pivot pin, and the cradle the stowed mast rests in.
  for (const side of [-1, 1]) {
    part.add(bevelBox(0.006, 0.031, 0.022, 0.0015), paint.steel, LANE_X + side * 0.0205, 0.0585, 0);
    part.add(bevelBox(0.0035, 0.023, 0.02, 0.001), paint.steelDark, LANE_X + side * 0.01925, 0.0545, 0.2);
  }
  part.add(tube(0.005, 0.05, 10), paint.steelDark, LANE_X, MAST_Y, 0, 0, 0, Math.PI / 2);
  part.add(bevelBox(0.042, 0.0035, 0.02, 0.001), paint.steelDark, LANE_X, 0.04475, 0.2);

  // Rangefinder lift base.
  part.add(bevelBox(0.034, 0.004, 0.044, 0.001), paint.steelDark, LANE_X, 0.045, LINK_Z);
  return part.build(0.62);
}

/** Armoured lid. Origin on the hinge, +Y along the plate, +X towards the threat. */
function buildArmourPlate(paint: Palette): THREE.BufferGeometry {
  const part = new PartBuilder();
  part.add(
    slab(clippedOutline(CRATE_LENGTH, PLATE_LENGTH, 0.007), PLATE_THICKNESS, PLATE_CHAMFER),
    paint.ceramic,
    0,
    0,
    0,
  );
  part.add(bevelBox(0.008, 0.05, 0.1, 0.003), paint.ceramicLight, 0.018, 0.036, 0);
  for (const side of [-1, 1]) {
    part.add(bevelBox(0.005, 0.018, 0.066, 0.002), paint.ceramicDeep, 0.0165, 0.016, side * 0.095);
    addHazard(part, paint, PLATE_THICKNESS, 0.044, side * 0.095, 1);
  }
  return part.build();
}

/** Crew side of the plate: stiffeners, strut lugs and the shutter keeper. */
function buildPlateBacking(paint: Palette): THREE.BufferGeometry {
  const part = new PartBuilder();
  part.add(bevelBox(0.006, 0.008, 0.195, 0.0015), paint.steel, -0.003, 0.018, -0.0175);
  part.add(bevelBox(0.0035, 0.008, 0.195, 0.001), paint.steel, -0.00175, 0.062, -0.0175);
  for (const strut of [-1, 1]) {
    for (const cheek of [-1, 1]) {
      part.add(
        bevelBox(0.011, 0.01, 0.004, 0.001),
        paint.steelDark,
        -0.0055,
        LUG_ALONG,
        strut * STRUT_SPACING + cheek * 0.0075,
      );
    }
  }
  part.add(bevelBox(0.003, 0.072, 0.006, 0.0008), paint.steelDark, -0.01, 0.04, 0.131);
  for (const y of [0.006, 0.074]) {
    part.add(bevelBox(0.0115, 0.004, 0.006, 0.0008), paint.steelDark, -0.00575, y, 0.131);
  }
  return part.build();
}

/** Sliding armour that closes the seam to the next crate. Shares the plate's frame. */
function buildShutter(paint: Palette): THREE.BufferGeometry {
  return new PartBuilder()
    .add(bevelBox(0.007, 0.0615, 0.05, 0.001), paint.steel, -0.0045, 0.04075, 0.109)
    .add(bevelBox(0.0074, 0.012, 0.008, 0.001), paint.amber, -0.0045, 0.04075, 0.129)
    .build();
}

/** Sloped lower armour. Origin on its lower inner edge, +Y along it, +X outward. */
function buildToePlate(paint: Palette): THREE.BufferGeometry {
  const part = new PartBuilder();
  part.add(slab(clippedOutline(CRATE_LENGTH, TOE_LENGTH, 0.006), 0.01, 0.002), paint.ceramic, 0, 0, 0);
  for (const z of [-0.09, 0, 0.09]) {
    part.add(bevelBox(0.005, 0.05, 0.018, 0.0015), paint.ceramicDeep, 0.0105, 0.036, z);
  }
  return part.build();
}

/** Outrigger beam in its stowed position, pointing to +X. */
function buildOutriggerArm(paint: Palette): THREE.BufferGeometry {
  return new PartBuilder()
    .add(bevelBox(0.265, 0.014, 0.012, 0.002), paint.steel, 0.0275, 0.029, 0)
    .add(bevelBox(0.03, 0.0146, 0.0126, 0.002), paint.amber, 0.14, 0.029, 0)
    .add(bevelBox(0.024, 0.019, 0.022, 0.003), paint.steelDark, FOOT_X, 0.0305, 0)
    .build();
}

/** Jack screw and sole, origin under the sole. */
function buildFoot(paint: Palette): THREE.BufferGeometry {
  return new PartBuilder()
    .add(bevelBox(0.04, 0.008, 0.042, 0.0025), paint.charcoal, 0, 0.004, 0)
    .add(bevelBox(0.026, 0.005, 0.028, 0.0015), paint.amber, 0, 0.0095, 0)
    .add(tube(0.005, 0.042, 10), paint.pale, 0, 0.027, 0)
    .add(tube(0.008, 0.007, 10), paint.amber, 0, 0.0495, 0)
    .build();
}

function buildStrutBarrel(paint: Palette): THREE.BufferGeometry {
  return new PartBuilder()
    .add(tube(0.0055, BARREL_LENGTH, 8), paint.steelDark, 0, BARREL_LENGTH / 2, 0)
    .add(tube(0.0065, 0.008, 8), paint.steel, 0, BARREL_LENGTH - 0.004, 0)
    .build();
}

/** Piston rod with its eye at the origin. Also serves, rescaled, as a rangefinder link. */
function buildRod(paint: Palette): THREE.BufferGeometry {
  return new PartBuilder()
    .add(tube(0.0032, ROD_LENGTH, 8), paint.pale, 0, ROD_LENGTH / 2, 0)
    .add(new THREE.SphereGeometry(0.0048, 8, 6), paint.steel, 0, 0, 0)
    .build();
}

function buildMastBase(paint: Palette): THREE.BufferGeometry {
  return new PartBuilder()
    .add(tube(0.015, 0.248, 12), paint.steelDark, 0, 0.116, 0)
    .add(tube(0.0155, 0.02, 12), paint.amber, 0, 0.165, 0)
    .add(tube(0.0165, 0.016, 12), paint.steel, 0, 0.232, 0)
    .build();
}

function buildMastMiddle(paint: Palette): THREE.BufferGeometry {
  return new PartBuilder()
    .add(tube(0.0105, 0.229, 12), paint.steel, 0, 0.1265, 0)
    .add(tube(0.0125, 0.008, 12), paint.steelDark, 0, 0.245, 0)
    .build();
}

/** Last stage, with the beacon's seat and cap. */
function buildMastTop(paint: Palette): THREE.BufferGeometry {
  return new PartBuilder()
    .add(tube(0.0068, 0.23, 10), paint.pale, 0, 0.135, 0)
    .add(tube(0.008, 0.008, 12, 0.012), paint.steelDark, 0, 0.254, 0)
    .add(tube(0.011, 0.008, 12, 0.007), paint.steelDark, 0, MAST_RETRACTED - 0.004, 0)
    .build();
}

/** Beacon reflector. Origin on its hinge, +Y along it, +X away from the lamp. */
function buildPetal(paint: Palette): THREE.BufferGeometry {
  return new PartBuilder()
    .add(bevelBox(0.003, 0.036, 0.0105, 0.0008), paint.ceramicLight, 0.0015, 0.018, 0)
    .add(bevelBox(0.001, 0.028, 0.007, 0.0003), paint.pale, 0, 0.02, 0)
    .add(bevelBox(0.0034, 0.006, 0.0108, 0.0008), paint.amber, 0.0015, 0.032, 0)
    .build();
}

/** Coincidence rangefinder: two objectives at the ends of a level tube, looking to +X. */
function buildRangefinder(paint: Palette): THREE.BufferGeometry {
  const part = new PartBuilder()
    .add(tube(0.0045, 0.012, 10), paint.steelDark, 0, 0.002, 0)
    .add(tube(0.014, 0.004, 14), paint.steelDark, 0, 0.0055, 0)
    .add(tube(0.0095, 0.11, 10), paint.ceramicLight, 0, 0.0165, 0, Math.PI / 2)
    .add(bevelBox(0.028, 0.019, 0.044, 0.003), paint.ceramic, 0, 0.017, 0)
    .add(bevelBox(0.029, 0.004, 0.006, 0.001), paint.amber, 0, 0.0255, 0)
    .add(bevelBox(0.01, 0.01, 0.016, 0.002), paint.charcoal, -0.017, 0.015, 0);
  for (const side of [-1, 1]) {
    part.add(bevelBox(0.026, 0.018, 0.02, 0.003), paint.ceramicDeep, 0.003, 0.0165, side * 0.05);
  }
  return part.build();
}

function buildLenses(paint: Palette): THREE.BufferGeometry {
  return new PartBuilder()
    .add(tube(0.0065, 0.003, 12), paint.pale, 0.0165, 0.0165, -0.05, 0, 0, -Math.PI / 2)
    .add(tube(0.0065, 0.003, 12), paint.pale, 0.0165, 0.0165, 0.05, 0, 0, -Math.PI / 2)
    .add(bevelBox(0.003, 0.006, 0.012, 0.0008), paint.pale, 0.014, 0.017, 0)
    .build();
}

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------

export function bastion(seed: number): Bastion {
  const random = createRandom(seed);
  const paint = createPalette();
  const tints = Array.from({ length: CRATE_COUNT }, () => 0.86 + random() * 0.26);
  const riseDelays = Array.from({ length: CRATE_COUNT }, () => random() * 0.01);
  const scanPhase = random();
  const pulsePhase = random();

  const group = new THREE.Group();
  group.name = 'bastion';
  // Everything owned hangs from this node, so teardown never sorts through caller children.
  const rig = new THREE.Group();
  rig.name = 'bastion-rig';
  group.add(rig);

  const owned: Array<{ dispose(): void }> = [];
  const own = <T extends { dispose(): void }>(resource: T): T => {
    owned.push(resource);
    return resource;
  };

  const ceramic = own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.08 }));
  const steel = own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.6 }));
  const glass = own(
    new THREE.MeshStandardMaterial({ color: 0x07181a, emissive: 0x1c9c90, roughness: 0.12, metalness: 0.2 }),
  );
  const lamp = own(new THREE.MeshStandardMaterial({ color: 0x0b2b2b, emissive: 0x2fe0c8, roughness: 0.35 }));
  const beacon = own(new THREE.MeshStandardMaterial({ color: 0x0b2b2b, emissive: 0x2fe0c8, roughness: 0.3 }));

  const addMesh = (
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    parent: THREE.Object3D,
    moves: boolean,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(own(geometry), material);
    mesh.name = name;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = moves;
    parent.add(mesh);
    return mesh;
  };

  /**
   * Instances move after creation, so bounds derived from their first pose would cull
   * them wrongly. The bounds are fixed to the volume they can ever reach instead.
   */
  const addInstances = (
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    count: number,
    parent: THREE.Object3D,
    reach: THREE.Box3,
  ): THREE.InstancedMesh => {
    const mesh = own(new THREE.InstancedMesh(own(geometry), material, count));
    mesh.name = name;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.boundingBox = reach.clone();
    mesh.boundingSphere = reach.getBoundingSphere(new THREE.Sphere());
    parent.add(mesh);
    return mesh;
  };

  const lineReach = new THREE.Box3(new THREE.Vector3(-0.32, 0, -1.05), new THREE.Vector3(0.32, 0.2, 1.05));

  addMesh('crate-shells', buildCrateShells(paint, tints, random), ceramic, rig, false);
  addMesh('crate-hardware', buildCrateHardware(paint), steel, rig, false);
  const plates = addInstances('armour-plates', buildArmourPlate(paint), ceramic, CRATE_COUNT, rig, lineReach);
  const backings = addInstances('plate-backings', buildPlateBacking(paint), steel, CRATE_COUNT, rig, lineReach);
  const toes = addInstances('toe-plates', buildToePlate(paint), ceramic, CRATE_COUNT, rig, lineReach);
  const shutters = addInstances('seam-shutters', buildShutter(paint), steel, JOINT_COUNT, rig, lineReach);
  const arms = addInstances('outrigger-arms', buildOutriggerArm(paint), steel, JOINT_COUNT * 2, rig, lineReach);
  const feet = addInstances('outrigger-feet', buildFoot(paint), ceramic, JOINT_COUNT * 2, rig, lineReach);
  const barrels = addInstances('strut-barrels', buildStrutBarrel(paint), steel, STRUT_COUNT, rig, lineReach);
  // The last two rods are the parallel links that lift the rangefinder.
  const rods = addInstances('strut-rods', buildRod(paint), steel, STRUT_COUNT + LINK_COUNT, rig, lineReach);
  const lamps = addInstances(
    'lock-lamps',
    new PartBuilder().add(bevelBox(0.004, 0.006, 0.07, 0.001), paint.pale, -0.002, 0.071, 0).build(),
    lamp,
    CRATE_COUNT,
    rig,
    lineReach,
  );

  const mast = new THREE.Group();
  mast.name = 'mast';
  mast.position.set(LANE_X, MAST_Y, 0);
  rig.add(mast);
  addMesh('mast-base', buildMastBase(paint), steel, mast, false);
  const mastMiddle = addMesh('mast-middle', buildMastMiddle(paint), steel, mast, true);
  const mastTop = addMesh('mast-top', buildMastTop(paint), steel, mast, true);
  addMesh(
    'beacon-core',
    new PartBuilder().add(tube(0.0075, 0.038, 12), paint.pale, 0, 0.277, 0).build(),
    beacon,
    mastTop,
    false,
  );
  const petals = addInstances(
    'beacon-petals',
    buildPetal(paint),
    ceramic,
    PETAL_COUNT,
    mastTop,
    new THREE.Box3(new THREE.Vector3(-0.05, 0.25, -0.05), new THREE.Vector3(0.05, 0.3, 0.05)),
  );

  const rangefinder = addMesh('rangefinder', buildRangefinder(paint), ceramic, rig, true);
  addMesh('rangefinder-lenses', buildLenses(paint), glass, rangefinder, false);

  const tintColor = new THREE.Color();
  for (let i = 0; i < CRATE_COUNT; i += 1) {
    tintColor.setScalar(tints[i] ?? 1);
    plates.setColorAt(i, tintColor);
    toes.setColorAt(i, tintColor);
  }

  // Scratch objects: posing allocates nothing.
  const frame = new THREE.Matrix4();
  const petalHinge = new THREE.Matrix4();
  const linkScale = new THREE.Vector3(1.3, LINK_LENGTH / ROD_LENGTH, 1.3);
  const moving = [plates, backings, toes, shutters, arms, feet, barrels, rods, lamps, petals];

  const poseOutriggers = (progress: number): void => {
    const slide = FOOT_TRAVEL * ease(progress, 0, 0.14);
    const lift = FOOT_LIFT * (1 - ease(progress, 0.12, 0.2));
    for (let j = 0; j < JOINT_COUNT; j += 1) {
      for (let side = -1; side <= 1; side += 2) {
        const index = j * 2 + (side > 0 ? 1 : 0);
        const z = jointZ(j) + side * ARM_OFFSET;
        frame.makeRotationY(side > 0 ? 0 : Math.PI).setPosition(side * slide, 0, z);
        arms.setMatrixAt(index, frame);
        frame.setPosition(side * (FOOT_X + slide), lift, z);
        feet.setMatrixAt(index, frame);
      }
    }
  };

  const poseArmour = (progress: number): void => {
    const shutterSlide = SHUTTER_TRAVEL * ease(progress, 0.58, 0.66);
    for (let i = 0; i < CRATE_COUNT; i += 1) {
      const z = crateZ(i);
      const rank = Math.abs(i - CRATE_MIDDLE);

      // The toe slips like a ladder: its head runs down the crate face as its foot kicks out.
      const tilt = TOE_TILT * ease(progress, 0.2 + rank * 0.012, 0.3 + rank * 0.012);
      frame.makeRotationZ(tilt).setPosition(TOE_X + TOE_LENGTH * Math.sin(tilt), TOE_Y, z);
      toes.setMatrixAt(i, frame);

      // Plates rise from the middle outwards.
      const start = 0.34 + rank * 0.02 + (riseDelays[i] ?? 0);
      const angle = PLATE_STOWED + (PLATE_RAISED - PLATE_STOWED) * ease(progress, start, start + 0.16);
      frame.makeRotationZ(angle).setPosition(HINGE_X, HINGE_Y, z);
      plates.setMatrixAt(i, frame);
      backings.setMatrixAt(i, frame);
      lamps.setMatrixAt(i, frame);
      if (i < JOINT_COUNT) {
        frame.setPosition(HINGE_X, HINGE_Y, z + shutterSlide);
        shutters.setMatrixAt(i, frame);
      }

      // Each strut is aimed from its deck anchor at the lug carried by the plate.
      const sin = Math.sin(angle);
      const cos = Math.cos(angle);
      const lugX = HINGE_X - LUG_ALONG * sin - LUG_BEHIND * cos;
      const lugY = HINGE_Y + LUG_ALONG * cos - LUG_BEHIND * sin;
      const aim = Math.atan2(STRUT_X - lugX, lugY - STRUT_Y);
      for (let side = -1; side <= 1; side += 2) {
        const index = i * 2 + (side > 0 ? 1 : 0);
        const strutZ = z + side * STRUT_SPACING;
        frame.makeRotationZ(aim).setPosition(STRUT_X, STRUT_Y, strutZ);
        barrels.setMatrixAt(index, frame);
        frame.makeRotationZ(aim + Math.PI).setPosition(lugX, lugY, strutZ);
        rods.setMatrixAt(index, frame);
      }
    }
  };

  const poseRangefinder = (progress: number): void => {
    // Two equal parallel links: the carriage translates along an arc and stays level.
    const angle = LINK_RAISED * ease(progress, 0.66, 0.76);
    for (let link = 0; link < LINK_COUNT; link += 1) {
      const side = link === 0 ? -1 : 1;
      frame
        .makeRotationX(angle - Math.PI / 2)
        .scale(linkScale)
        .setPosition(LANE_X + side * 0.009, LINK_Y, LINK_Z + side * 0.012);
      rods.setMatrixAt(STRUT_COUNT + link, frame);
    }
    rangefinder.position.set(
      LANE_X,
      LINK_Y + LINK_LENGTH * Math.sin(angle),
      LINK_Z - LINK_LENGTH * Math.cos(angle),
    );
  };

  const poseMast = (progress: number): void => {
    mast.rotation.x = (Math.PI / 2) * (1 - ease(progress, 0.66, 0.78));
    const middle = MAST_STAGE_TRAVEL * ease(progress, 0.78, 0.86);
    mastMiddle.position.y = middle;
    mastTop.position.y = middle + MAST_STAGE_TRAVEL * ease(progress, 0.84, 0.92);

    petalHinge
      .makeRotationZ(-PETAL_OPEN * ease(progress, 0.92, 0.98))
      .setPosition(PETAL_RADIUS, PETAL_Y, 0);
    for (let i = 0; i < PETAL_COUNT; i += 1) {
      frame.makeRotationY((i * 2 * Math.PI) / PETAL_COUNT).multiply(petalHinge);
      petals.setMatrixAt(i, frame);
    }
  };

  const pose = (progress: number): void => {
    poseOutriggers(progress);
    poseArmour(progress);
    poseRangefinder(progress);
    poseMast(progress);
    for (let i = 0; i < moving.length; i += 1) {
      const mesh = moving[i];
      if (mesh !== undefined) mesh.instanceMatrix.needsUpdate = true;
    }
  };

  /** Life signs that depend on time: the scan and the confirmation light. */
  const animate = (seconds: number, progress: number, still: boolean): void => {
    const awake = ease(progress, 0.76, 0.8);
    const sweep = still ? 0 : Math.sin((cycle(seconds, SCAN_PERIOD) + scanPhase) * 2 * Math.PI);
    rangefinder.rotation.y = SCAN_ANGLE * awake * sweep;
    glass.emissiveIntensity = 0.35 * awake;

    const wave = 0.5 - 0.5 * Math.cos((cycle(seconds, PULSE_PERIOD) + pulsePhase) * 2 * Math.PI);
    const level = still ? PULSE_STEADY : PULSE_FLOOR + (1 - PULSE_FLOOR) * wave;
    const confirmed = ease(progress, 0.98, 1) * level;
    lamp.emissiveIntensity = LAMP_INTENSITY * confirmed;
    beacon.emissiveIntensity = BEACON_INTENSITY * confirmed;
  };

  let disposed = false;
  let clock = 0;
  let requested = 0;
  let posed = -1;

  const tick = (seconds: number, progress: number, reduced: boolean): void => {
    if (disposed) return;
    if (Number.isFinite(seconds)) clock = seconds;
    if (Number.isFinite(progress)) requested = clamp01(progress);
    const still = reduced === true;
    const shown = still ? completedStage(requested) : requested;
    // A settled barricade uploads no instance data: only uniforms and one yaw change.
    if (shown !== posed) {
      pose(shown);
      posed = shown;
    }
    animate(clock, shown, still);
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    rig.removeFromParent();
    for (const resource of owned) resource.dispose();
    owned.length = 0;
  };

  tick(0, 0, false);
  return { group, tick, dispose };
}
