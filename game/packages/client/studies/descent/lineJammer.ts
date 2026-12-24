/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
/**
 * Line jammer: a field communications-relay interference station, used as an
 * optional tactical objective.
 *
 * AXES AND ENVELOPE (units local to the parent of `group`)
 *   +Y up, ground plane at y = 0, no terrain included.
 *   +Z front: centre of the array's scan sector and boresight of the dish.
 *   -X operator side: control box centred at y = 0.12, facing -X.
 *   +X intake side.
 *   Height 1.27, footprint 0.82 x 0.82 centred on the origin. No moving part
 *   ever leaves that envelope.
 *
 * INTEGRATION
 *   const jammer = lineJammer(seed);
 *   parent.add(jammer.group);
 *   jammer.tick(deltaSeconds, progress, prefersReducedMotion); // every frame
 *   jammer.dispose();
 *   The host may freely transform `group`. It supplies lights and environment;
 *   this module adds no light and never touches the renderer.
 *
 * STATUS INPUTS OF tick()
 *   seconds   Time ELAPSED SINCE THE PREVIOUS TICK (a delta, not a clock).
 *             Negative or non-finite values count as 0; long stalls are capped.
 *   progress  0 = jamming, 1 = standby. Clamped to 0..1; a non-finite value
 *             keeps the last valid one. It may go back down (operator
 *             interrupted): the station then powers up again.
 *   reduced   true = no time-based motion. The pose is a pure function of
 *             progress and each subsystem switches once, without interpolation.
 *   The first tick adopts the settled state for its progress, so a station that
 *   was already neutralised does not replay its shutdown when a scene loads.
 *
 * SHUTDOWN SEQUENCE (progress windows, see STAGE)
 *   isolator lever, scan motor cut, flat telemetry, hazard banks from top to
 *   bottom, dish folding back, intake motor cut. The array and the intake then
 *   coast on friction alone. Nothing flashes, bursts, shakes or scales: a steady
 *   green control box remains lit to say "safe, on standby".
 *
 * OWNERSHIP
 *   The instance owns the geometries, materials and instance buffer it creates.
 *   dispose() releases exactly those, once, and detaches `group` from its
 *   parent. Anything the host attached to `group` is left alone.
 */
import * as THREE from 'three';

export interface LineJammer {
  readonly group: THREE.Group;
  tick(seconds: number, progress: number, reduced: boolean): void;
  dispose(): void;
}

/** Suggested stance for the 0.18-high operator; `heading` is a rotation.y for a +Z-facing figure. */
export const LINE_JAMMER_OPERATOR = Object.freeze({
  x: -0.47,
  y: 0,
  z: 0,
  heading: Math.PI / 2,
});

type Point = readonly [x: number, y: number, z: number];
type Random = () => number;

const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);

/** Longest simulated step; a backgrounded tab resumes instead of leaping ahead. */
const MAX_STEP = 0.5;

// ---------------------------------------------------------------------------
// Mechanism dimensions
// ---------------------------------------------------------------------------

/**
 * The scan is driven by a real crank-rocker linkage lying in the XZ plane: a
 * motor turns the crank, a connecting rod swings the arm of the array.
 * With ROD^2 = CRANK^2 + SPAN^2 - ARM^2 both strokes take the same time and the
 * half sweep is asin(CRANK / ARM), about 47 degrees.
 */
const CRANK = 0.055;
const ARM = 0.075;
const SPAN = 0.2;
const ROD = Math.sqrt(CRANK * CRANK + SPAN * SPAN - ARM * ARM);

/** Arm angle, measured at the mast from the crank side, for a crank angle. */
function rockerAngle(crank: number): number {
  const across = CRANK * Math.sin(crank);
  const along = SPAN - CRANK * Math.cos(crank);
  const reach = Math.hypot(across, along);
  const cosine = (ARM * ARM + reach * reach - ROD * ROD) / (2 * ARM * reach);
  return Math.atan2(-across, along) + Math.acos(THREE.MathUtils.clamp(cosine, -1, 1));
}

/** Rocker angle at mid-stroke: the array is built to face +Z there. */
const ROCKER_MID =
  (Math.acos((ARM * ARM - CRANK * CRANK - ROD * CRANK) / (ARM * SPAN)) +
    Math.acos((ARM * ARM - CRANK * CRANK + ROD * CRANK) / (ARM * SPAN))) /
  2;

/** Crank angle for which the array looks exactly at +Z (bisection on one stroke). */
function findFrontCrank(): number {
  let low = 0;
  let high = Math.PI;
  for (let i = 0; i < 48; i += 1) {
    const middle = (low + high) / 2;
    if (rockerAngle(middle) > ROCKER_MID) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}
const FRONT_CRANK = findFrontCrank();

const ARRAY_Y = 0.79;
const CRANK_Y = 0.768;
const LINK_Y = 0.781;

const DISH_Y = 0.44;
const DISH_Z = 0.2;
const DISH_RADIUS = 0.16;
const DISH_DEPTH = 0.055;
const DISH_VERTEX = 0.03;
const DISH_SKIN = 0.005;
/** Elevation of the dish boresight above +Z, in radians. */
const DISH_DEPLOYED = THREE.MathUtils.degToRad(12);
const DISH_STOWED = THREE.MathUtils.degToRad(84);

/** Actuator foot on the mast and its lug on the back of the dish (dish space). */
const FOOT_Y = 0.31;
const FOOT_Z = 0.07;
const LUG_Y = -0.07;
const LUG_Z = 0.02;
/** Barrel and ram are each shorter than the closed length and overlap when open. */
const ACTUATOR_LENGTH = 0.135;

const LEVER_THROW = 2.6;

const TRACE_COUNT = 7;
const TRACE_PITCH = 0.0105;
const TRACE_IDLE = 0.003;
const TRACE_RANGE = 0.029;

const BANK_COUNT = 4;
const BANK_GLOW = 1.6;

// ---------------------------------------------------------------------------
// Behaviour
// ---------------------------------------------------------------------------

/** Progress windows in which each subsystem hands over from active to standby. */
const STAGE = {
  lever: [0, 0.2],
  scan: [0.1, 0.4],
  carrier: [0.15, 0.55],
  dish: [0.35, 0.95],
  intake: [0.55, 0.85],
  bankStart: 0.25,
  bankStride: 0.15,
  bankSpan: 0.18,
} as const;

interface Motor {
  /** Acceleration at full drive, rad/s^2. */
  readonly torque: number;
  /** Dry friction, rad/s^2: this is what makes the coast end in finite time. */
  readonly drag: number;
  /** Viscous time constant, s. */
  readonly tau: number;
}

/** Runs at 1.2 rad/s (5.2 s per scan) and coasts for about 2.2 s. */
const SCAN_MOTOR: Motor = { torque: 1, drag: 0.25, tau: 1.6 };
/** Runs at 9 rad/s, slow enough not to alias at 20 fps; coasts for about 2.3 s. */
const INTAKE_MOTOR: Motor = { torque: 9 / 1.1 + 1.2, drag: 1.2, tau: 1.1 };

const DISH_STIFFNESS = 2.4;
const LEVER_LAG = 0.08;
const CARRIER_LAG = 0.35;
/** 0.4 Hz shallow swell, far below any flash threshold. */
const SWELL_RATE = TAU * 0.4;
const SWELL_DEPTH = 0.1;
const TRACE_RATE = 1.1;

interface Spinner {
  angle: number;
  speed: number;
}

interface Follower {
  value: number;
  velocity: number;
}

interface HazardBank {
  readonly material: THREE.MeshStandardMaterial;
  readonly start: number;
  readonly lag: number;
  readonly swellOffset: number;
  level: number;
}

interface TraceBar {
  readonly z: number;
  /** Integer, so that wrapping the shared clock stays seamless. */
  readonly harmonic: number;
  readonly offset: number;
}

function terminalSpeed(motor: Motor, drive: number): number {
  return (drive * motor.torque - motor.drag) * motor.tau;
}

/**
 * Exact solution of  speed' = drive*torque - drag - speed/tau,  speed >= 0.
 * Being closed-form, the result does not depend on how time is cut into frames.
 */
function advanceSpinner(spinner: Spinner, motor: Motor, drive: number, step: number): void {
  if (step <= 0) return;
  const terminal = terminalSpeed(motor, drive);
  const excess = spinner.speed - terminal;
  let duration = step;
  let rests = false;
  if (terminal < 0) {
    const stop = motor.tau * Math.log(excess / -terminal);
    if (stop <= step) {
      duration = Math.max(0, stop);
      rests = true;
    }
  }
  const decay = Math.exp(-duration / motor.tau);
  spinner.angle =
    (spinner.angle + Math.max(0, terminal * duration + excess * motor.tau * (1 - decay))) % TAU;
  spinner.speed = rests ? 0 : Math.max(0, terminal + excess * decay);
}

/** Exact critically damped motion: eases in and out, never passes its end stops. */
function advanceFollower(follower: Follower, target: number, stiffness: number, step: number): void {
  const offset = follower.value - target;
  const slope = follower.velocity + stiffness * offset;
  const decay = Math.exp(-stiffness * step);
  follower.value = target + (offset + slope * step) * decay;
  follower.velocity = (follower.velocity - stiffness * slope * step) * decay;
  if (Math.abs(follower.value - target) < 1e-5 && Math.abs(follower.velocity) < 1e-5) {
    follower.value = target;
    follower.velocity = 0;
  }
}

/** Exact first-order lag, snapping once the difference is invisible. */
function approach(value: number, target: number, lag: number, step: number): number {
  const next = target + (value - target) * Math.exp(-step / lag);
  return Math.abs(next - target) < 1e-4 ? target : next;
}

function rising(progress: number, window: readonly [number, number]): number {
  return THREE.MathUtils.smoothstep(progress, window[0], window[1]);
}

function falling(progress: number, window: readonly [number, number]): number {
  return 1 - rising(progress, window);
}

function bankTarget(progress: number, start: number): number {
  return 1 - THREE.MathUtils.smoothstep(progress, start, start + STAGE.bankSpan);
}

function switched(level: number): number {
  return level >= 0.5 ? 1 : 0;
}

// ---------------------------------------------------------------------------
// Seeded variation
// ---------------------------------------------------------------------------

function normaliseSeed(seed: number): number {
  return Number.isFinite(seed) ? Math.trunc(seed) >>> 0 : 0;
}

/** mulberry32: small, fast and identical on every engine. */
function createRandom(seed: number): Random {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Position-keyed noise: vertices sharing a position share their weathering. */
function grain(x: number, y: number, z: number, seed: number): number {
  let hash = Math.imul(seed ^ Math.round(x * 2000), 0x9e3779b1);
  hash = Math.imul(hash ^ (hash >>> 15) ^ Math.round(y * 2000), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13) ^ Math.round(z * 2000), 0xc2b2ae35);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

// ---------------------------------------------------------------------------
// Geometry assembly
// ---------------------------------------------------------------------------

const INK = {
  iron: new THREE.Color(0x4a4845),
  black: new THREE.Color(0x191a1c),
  steel: new THREE.Color(0x8b8c88),
  ceramic: new THREE.Color(0xd8d1bf),
  rust: new THREE.Color(0x8a4520),
  amber: new THREE.Color(0xc98420),
  rubber: new THREE.Color(0x141516),
  magnesium: new THREE.Color(0xb4b7b0),
  oxide: new THREE.Color(0x5e2e15),
  soot: new THREE.Color(0x5d4c39),
  tarnish: new THREE.Color(0x6c6e69),
};

/** Merges coloured primitives into one indexed geometry, i.e. one draw call. */
interface Batch {
  /** Bakes `source` in and disposes it. `wear` is the strongest grime blend. */
  add(source: THREE.BufferGeometry, ink: THREE.Color, wear?: number): void;
  build(): THREE.BufferGeometry;
}

function requireAttribute(geometry: THREE.BufferGeometry, name: string): THREE.BufferAttribute {
  const attribute = geometry.getAttribute(name) as THREE.BufferAttribute | undefined;
  if (!attribute) throw new Error(`lineJammer: primitive without "${name}" attribute`);
  return attribute;
}

function createBatch(seed: number, random: Random, grime: THREE.Color): Batch {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  return {
    add(source, ink, wear = 0.35) {
      const position = requireAttribute(source, 'position');
      const normal = requireAttribute(source, 'normal');
      const base = positions.length / 3;
      const tone = 0.94 + random() * 0.12;
      for (let i = 0; i < position.count; i += 1) {
        const x = position.getX(i);
        const y = position.getY(i);
        const z = position.getZ(i);
        positions.push(x, y, z);

        const nx = normal.getX(i);
        const ny = normal.getY(i);
        const nz = normal.getZ(i);
        const length = Math.hypot(nx, ny, nz);
        if (length > 1e-8) normals.push(nx / length, ny / length, nz / length);
        else normals.push(0, 1, 0);

        const speck = grain(x, y, z, seed);
        const blend = wear * speck * speck;
        colors.push(
          THREE.MathUtils.lerp(ink.r * tone, grime.r, blend),
          THREE.MathUtils.lerp(ink.g * tone, grime.g, blend),
          THREE.MathUtils.lerp(ink.b * tone, grime.b, blend),
        );
      }
      const index = source.getIndex();
      const count = index ? index.count : position.count;
      for (let i = 0; i < count; i += 1) indices.push(base + (index ? index.getX(i) : i));
      source.dispose();
    },
    build() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geometry.setIndex(indices);
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
      return geometry;
    },
  };
}

function box(w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(w, h, d).translate(x, y, z);
}

/** Upright cylinder or cone frustum centred on (x, y, z). */
function drum(
  top: number,
  bottom: number,
  height: number,
  segments: number,
  x: number,
  y: number,
  z: number,
): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(top, bottom, height, segments).translate(x, y, z);
}

/** Hinge pin: cylinder whose axis is X. */
function pin(radius: number, length: number, x: number, y: number, z: number): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(radius, radius, length, 12)
    .rotateZ(Math.PI / 2)
    .translate(x, y, z);
}

/** Origin-centred slab with clipped corners and bevelled edges, so rims catch light. */
function slab(w: number, h: number, d: number, bevel: number): THREE.BufferGeometry {
  const x = w / 2 - bevel;
  const y = h / 2 - bevel;
  const cut = bevel;
  const depth = d - 2 * bevel;
  const outline = new THREE.Shape([
    new THREE.Vector2(-x + cut, -y),
    new THREE.Vector2(x - cut, -y),
    new THREE.Vector2(x, -y + cut),
    new THREE.Vector2(x, y - cut),
    new THREE.Vector2(x - cut, y),
    new THREE.Vector2(-x + cut, y),
    new THREE.Vector2(-x, y - cut),
    new THREE.Vector2(-x, -y + cut),
  ]);
  return new THREE.ExtrudeGeometry(outline, {
    depth,
    steps: 1,
    curveSegments: 1,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
  }).translate(0, 0, -depth / 2);
}

/** Re-orients a +Y primitive of length |b - a| so that it spans a to b. */
function span(geometry: THREE.BufferGeometry, a: Point, b: Point): THREE.BufferGeometry {
  const direction = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  return geometry
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, direction))
    .translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

function distance(a: Point, b: Point): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
}

function between(a: Point, b: Point, t: number): Point {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function rod(a: Point, b: Point, radius: number, segments = 6): THREE.BufferGeometry {
  return span(new THREE.CylinderGeometry(radius, radius, distance(a, b), segments), a, b);
}

function duct(a: Point, b: Point, section: number): THREE.BufferGeometry {
  return span(new THREE.BoxGeometry(section, distance(a, b), section), a, b);
}

function cable(points: readonly Point[], radius: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  return new THREE.TubeGeometry(curve, 20, radius, 6, false);
}

/** Rigid rectangular waveguide: straight runs, elbow blocks and bolted flanges. */
function addWaveguide(batch: Batch, points: readonly Point[]): void {
  const section = 0.02;
  let previous: Point | undefined;
  for (const point of points) {
    batch.add(box(0.026, 0.026, 0.026, point[0], point[1], point[2]), INK.iron);
    if (previous) {
      batch.add(duct(previous, point, section), INK.rust, 0.5);
      const length = distance(previous, point);
      const joints = Math.floor(length / 0.11);
      for (let i = 1; i <= joints; i += 1) {
        const t = i / (joints + 1);
        const half = 0.004 / length;
        batch.add(
          duct(between(previous, point, t - half), between(previous, point, t + half), 0.03),
          INK.steel,
        );
      }
    }
    previous = point;
  }
}

const SIDES = [-1, 1] as const;

function buildStructure(iron: Batch): void {
  // Undercarriage: plinth, diagonal outriggers, levelling jacks and pads.
  iron.add(slab(0.44, 0.05, 0.38, 0.008).translate(0, 0.065, 0), INK.black);
  for (const sx of SIDES) {
    for (const sz of SIDES) {
      iron.add(drum(0.032, 0.04, 0.018, 16, sx * 0.37, 0.009, sz * 0.37), INK.black);
      iron.add(drum(0.011, 0.011, 0.07, 8, sx * 0.37, 0.05, sz * 0.37), INK.steel);
      iron.add(drum(0.019, 0.019, 0.026, 8, sx * 0.37, 0.052, sz * 0.37), INK.iron);
      iron.add(duct([sx * 0.17, 0.062, sz * 0.15], [sx * 0.37, 0.05, sz * 0.37], 0.026), INK.iron);

      // Guy cables hang from the spreader ends, clear of the dish at any angle.
      const top: Point = [sx * 0.15, 0.7, 0];
      const anchor: Point = [sx * 0.37, 0.075, sz * 0.37];
      iron.add(rod(top, anchor, 0.0035, 5), INK.steel, 0.6);
      iron.add(rod(between(top, anchor, 0.8), between(top, anchor, 0.88), 0.008), INK.rust);
    }
  }
  // Perimeter rails on three sides: the -X side stays open for the operator.
  iron.add(duct([-0.37, 0.042, 0.37], [0.37, 0.042, 0.37], 0.018), INK.iron);
  iron.add(duct([-0.37, 0.042, -0.37], [0.37, 0.042, -0.37], 0.018), INK.iron);
  iron.add(duct([0.37, 0.042, -0.37], [0.37, 0.042, 0.37], 0.018), INK.iron);

  // Transmitter housing.
  iron.add(slab(0.4, 0.19, 0.34, 0.014).translate(0, 0.175, 0), INK.iron, 0.5);
  for (const sx of SIDES) {
    iron.add(drum(0.006, 0.006, 0.03, 8, sx * 0.183, 0.235, 0.177), INK.steel);
    iron.add(drum(0.006, 0.006, 0.03, 8, sx * 0.183, 0.175, 0.177), INK.steel);
  }

  // Mast, bolted foot and collars.
  iron.add(drum(0.034, 0.038, 0.53, 14, 0, 0.525, 0), INK.iron, 0.5);
  iron.add(drum(0.066, 0.076, 0.02, 16, 0, 0.279, 0), INK.black);
  for (let i = 0; i < 8; i += 1) {
    const angle = ((i + 0.5) / 8) * TAU;
    iron.add(
      drum(0.005, 0.005, 0.008, 6, Math.sin(angle) * 0.056, 0.292, Math.cos(angle) * 0.056),
      INK.steel,
    );
  }
  iron.add(drum(0.046, 0.046, 0.05, 14, 0, DISH_Y, 0), INK.black);
  iron.add(drum(0.048, 0.048, 0.044, 14, 0, 0.7, 0), INK.black);

  // Spreader and its knees.
  iron.add(duct([-0.15, 0.7, 0], [0.15, 0.7, 0], 0.022), INK.iron);
  for (const sx of SIDES) {
    iron.add(rod([sx * 0.03, 0.62, 0], [sx * 0.12, 0.693, 0], 0.006), INK.iron);
    iron.add(drum(0.019, 0.019, 0.026, 10, sx * 0.15, 0.7, 0), INK.black);
  }

  // Scan gear motor on its rear bracket.
  iron.add(duct([0, 0.7, -0.03], [0, 0.7, -0.165], 0.034), INK.iron);
  iron.add(slab(0.085, 0.075, 0.085, 0.008).translate(0, 0.7165, -SPAN), INK.iron);
  iron.add(drum(0.03, 0.027, 0.07, 14, 0, 0.645, -SPAN), INK.black);
  iron.add(drum(0.012, 0.012, 0.012, 10, 0, 0.758, -SPAN), INK.steel);

  // Dish yoke: cross plate, two arms, trunnion bearings, actuator foot.
  iron.add(box(0.15, 0.05, 0.02, 0, DISH_Y, 0.045), INK.black);
  for (const sx of SIDES) {
    iron.add(duct([sx * 0.065, DISH_Y, 0.04], [sx * 0.065, DISH_Y, 0.21], 0.016), INK.iron);
    iron.add(pin(0.018, 0.018, sx * 0.065, DISH_Y, DISH_Z), INK.black);
    iron.add(box(0.006, 0.026, 0.055, sx * 0.0145, FOOT_Y, 0.055), INK.iron);
  }
  iron.add(pin(0.006, 0.042, 0, FOOT_Y, FOOT_Z), INK.steel);

  // Waveguides: twin risers to the array, one branch to the dish trunnion.
  for (const sx of SIDES) {
    addWaveguide(iron, [
      [sx * 0.045, 0.27, -0.03],
      [sx * 0.045, 0.738, -0.03],
      [sx * 0.018, 0.738, -0.018],
    ]);
  }
  addWaveguide(iron, [
    [0.12, 0.27, 0.02],
    [0.12, DISH_Y, 0.02],
    [0.12, DISH_Y, DISH_Z],
    [0.08, DISH_Y, DISH_Z],
  ]);

  // Intake shroud and guard on +X; the rotor is a separate moving part.
  iron.add(
    new THREE.TorusGeometry(0.078, 0.01, 8, 28).rotateY(Math.PI / 2).translate(0.215, 0.175, 0),
    INK.iron,
  );
  iron.add(pin(0.074, 0.004, 0.203, 0.175, 0), INK.black, 0);
  iron.add(box(0.005, 0.15, 0.006, 0.229, 0.175, 0), INK.steel);
  iron.add(box(0.005, 0.006, 0.15, 0.229, 0.175, 0), INK.steel);

  // Control pedestal and tread plate.
  iron.add(box(0.17, 0.018, 0.16, -0.295, 0.009, 0), INK.black);
  iron.add(box(0.05, 0.065, 0.08, -0.345, 0.047, 0), INK.iron);
}

function buildCladding(shell: Batch, random: Random): void {
  // Ceramic access panels; the front pair leaves a slot for recessed telemetry.
  for (const sx of SIDES) {
    shell.add(slab(0.172, 0.1, 0.012, 0.003).translate(sx * 0.095, 0.205, 0.171), INK.ceramic);
    shell.add(slab(0.172, 0.1, 0.012, 0.003).translate(sx * 0.095, 0.205, -0.171), INK.ceramic);
  }
  shell.add(
    slab(0.26, 0.1, 0.012, 0.003).rotateY(Math.PI / 2).translate(-0.201, 0.205, 0),
    INK.ceramic,
  );
  shell.add(box(0.2, 0.006, 0.05, 0, 0.271, 0.125), INK.rust, 0.7);

  // Solid amber and black blocks on the plinth edge.
  for (let i = 0; i < 10; i += 1) {
    const x = (i - 4.5) * 0.04;
    shell.add(box(0.039, 0.024, 0.006, x, 0.065, 0.191), i % 2 === 0 ? INK.amber : INK.rubber, 0.6);
  }

  // Rusted exhaust with a rain cowl, ceramic insulator stack opposite.
  shell.add(drum(0.026, 0.03, 0.17, 12, 0.13, 0.345, -0.11), INK.rust, 0.8);
  shell.add(drum(0.012, 0.036, 0.022, 12, 0.13, 0.45, -0.11), INK.rubber);
  shell.add(drum(0.011, 0.011, 0.16, 10, -0.11, 0.345, -0.11), INK.rubber);
  for (let i = 0; i < 5; i += 1) {
    shell.add(drum(0.018, 0.034, 0.016, 14, -0.11, 0.288 + i * 0.028, -0.11), INK.ceramic, 0.5);
  }
  shell.add(
    cable(
      [
        [-0.11, 0.42, -0.11],
        [-0.088, 0.445, -0.08],
        [-0.045, 0.47, -0.03],
      ],
      0.005,
    ),
    INK.rubber,
  );

  // Control box: ceramic body, deep black bezel, amber hood.
  shell.add(
    slab(0.16, 0.09, 0.07, 0.008).rotateY(Math.PI / 2).translate(-0.345, 0.12, 0),
    INK.ceramic,
  );
  shell.add(box(0.014, 0.007, 0.094, -0.385, 0.1485, -0.025), INK.rubber);
  shell.add(box(0.014, 0.007, 0.094, -0.385, 0.1015, -0.025), INK.rubber);
  shell.add(box(0.014, 0.054, 0.007, -0.385, 0.125, -0.0685), INK.rubber);
  shell.add(box(0.014, 0.054, 0.007, -0.385, 0.125, 0.0185), INK.rubber);
  shell.add(box(0.05, 0.006, 0.164, -0.377, 0.168, 0), INK.amber);

  // Slack support cables; only their droop depends on the seed.
  for (const sz of SIDES) {
    const low = 0.045 + random() * 0.022;
    shell.add(
      cable(
        [
          [-0.312, 0.1, sz * 0.05],
          [-0.285, low + 0.012, sz * 0.054],
          [-0.255, low, sz * 0.06],
          [-0.225, low + 0.018, sz * 0.066],
          [-0.196, 0.115, sz * 0.07],
        ],
        0.007,
      ),
      INK.rubber,
    );
  }
  const slack = 0.018 + random() * 0.02;
  shell.add(
    cable(
      [
        [-0.11, 0.692, -0.014],
        [-0.122 - slack * 0.6, 0.57, -0.024],
        [-0.135 - slack, 0.42, -0.036],
        [-0.142 - slack * 0.5, 0.32, -0.045],
        [-0.15, 0.264, -0.05],
      ],
      0.006,
    ),
    INK.rubber,
  );
}

/** Array space: origin on the mast axis at the slew ring, +Z is the look direction. */
function buildArray(iron: Batch, shell: Batch): void {
  iron.add(drum(0.054, 0.058, 0.06, 20, 0, 0.03, 0), INK.black);
  iron.add(box(0.06, 0.27, 0.05, 0, 0.185, -0.003), INK.iron);

  // Rocker arm and the pin that receives the connecting rod.
  const heading = Math.PI + ROCKER_MID;
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  iron.add(duct([sin * 0.04, 0.006, cos * 0.04], [sin * ARM, 0.006, cos * ARM], 0.012), INK.rust);
  iron.add(drum(0.012, 0.012, 0.012, 12, sin * ARM, 0.006, cos * ARM), INK.rust);
  iron.add(drum(0.006, 0.006, 0.026, 8, sin * ARM, -0.003, cos * ARM), INK.steel);

  // Back frame, feed manifolds, counterweight.
  iron.add(box(0.54, 0.27, 0.018, 0, 0.235, 0.045), INK.black);
  iron.add(duct([-0.26, 0.15, 0.062], [0.26, 0.15, 0.062], 0.018), INK.rust);
  iron.add(duct([-0.26, 0.32, 0.062], [0.26, 0.32, 0.062], 0.018), INK.rust);
  for (const sx of SIDES) {
    iron.add(rod([sx * 0.02, 0.09, -0.018], [sx * 0.24, 0.32, 0.034], 0.008), INK.iron);
    iron.add(rod([sx * 0.02, 0.3, -0.018], [sx * 0.24, 0.15, 0.034], 0.008), INK.iron);
  }
  iron.add(box(0.04, 0.03, 0.08, 0, 0.12, -0.055), INK.iron);
  iron.add(slab(0.17, 0.08, 0.06, 0.01).translate(0, 0.12, -0.11), INK.rust, 0.7);

  // Mast head: its tip sets the overall height of 1.27.
  iron.add(drum(0.0035, 0.007, 0.15, 8, 0, 0.385, 0), INK.steel);
  iron.add(drum(0.008, 0.008, 0.03, 8, 0, 0.465, 0), INK.black);
  iron.add(rod([-0.035, 0.43, 0], [0.035, 0.43, 0], 0.004), INK.steel);

  // Nine slotted radiators whose lengths step down towards the edges.
  for (let i = 0; i < 9; i += 1) {
    const x = (i - 4) * 0.062;
    const height = 0.27 - 0.014 * Math.abs(i - 4);
    shell.add(slab(0.044, height, 0.026, 0.005).translate(x, 0.235, 0.082), INK.ceramic, 0.45);
    for (let j = 0; j < 5; j += 1) {
      const shift = (i + j) % 2 === 0 ? 0.006 : -0.006;
      const y = 0.235 + (j - 2) * height * 0.18;
      shell.add(box(0.02, 0.009, 0.004, x + shift, y, 0.0945), INK.rubber, 0);
    }
  }
}

function dishSurface(radius: number): number {
  const ratio = radius / DISH_RADIUS;
  return DISH_VERTEX + DISH_DEPTH * ratio * ratio;
}

/** Dish space: origin on the trunnion axis (X), +Z is the boresight. */
function buildDish(batch: Batch): void {
  // Closed shell: back skin outwards, then reflector inwards.
  const profile: THREE.Vector2[] = [];
  const rings = 10;
  for (let i = 0; i <= rings; i += 1) {
    const radius = (DISH_RADIUS * i) / rings;
    profile.push(new THREE.Vector2(radius, dishSurface(radius) - DISH_SKIN));
  }
  for (let i = rings; i >= 0; i -= 1) {
    const radius = (DISH_RADIUS * i) / rings;
    profile.push(new THREE.Vector2(radius, dishSurface(radius)));
  }
  batch.add(new THREE.LatheGeometry(profile, 40).rotateX(Math.PI / 2), INK.magnesium);
  batch.add(
    new THREE.TorusGeometry(DISH_RADIUS, 0.005, 6, 40).translate(0, 0, dishSurface(DISH_RADIUS)),
    INK.tarnish,
  );

  // Two-piece ribs follow the convex back of the reflector.
  for (let i = 0; i < 8; i += 1) {
    const angle = ((i + 0.5) / 8) * TAU;
    const at = (radius: number): Point => [
      Math.cos(angle) * radius,
      Math.sin(angle) * radius,
      dishSurface(radius) - DISH_SKIN - 0.004,
    ];
    batch.add(rod(at(0.025), at(0.09), 0.004, 5), INK.tarnish);
    batch.add(rod(at(0.09), at(0.152), 0.004, 5), INK.tarnish);
  }

  // Hub, trunnion and actuator lug.
  batch.add(
    new THREE.CylinderGeometry(0.026, 0.032, 0.03, 14).rotateX(Math.PI / 2).translate(0, 0, 0.014),
    INK.iron,
  );
  batch.add(pin(0.012, 0.112, 0, 0, 0), INK.steel);
  for (const sx of SIDES) {
    batch.add(box(0.006, 0.024, 0.024, sx * 0.0135, LUG_Y, 0.024), INK.iron);
  }
  batch.add(pin(0.005, 0.036, 0, LUG_Y, LUG_Z), INK.steel);

  // Feed horn on a tripod.
  for (let i = 0; i < 3; i += 1) {
    const angle = Math.PI / 2 + (i / 3) * TAU;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    batch.add(
      rod([cos * 0.15, sin * 0.15, dishSurface(0.15)], [cos * 0.012, sin * 0.012, 0.138], 0.004),
      INK.iron,
    );
  }
  batch.add(
    new THREE.CylinderGeometry(0.012, 0.021, 0.032, 12).rotateX(Math.PI / 2).translate(0, 0, 0.141),
    INK.black,
  );
}

function buildCrank(batch: Batch): void {
  batch.add(drum(0.07, 0.07, 0.012, 24, 0, 0, 0), INK.iron);
  // Low enough for the connecting rod to pass over it.
  batch.add(box(0.06, 0.003, 0.022, 0, 0.0065, -0.045), INK.rust);
  batch.add(drum(0.007, 0.007, 0.02, 10, 0, 0.012, CRANK), INK.steel);
}

function buildLink(batch: Batch): void {
  batch.add(box(0.013, 0.008, ROD, 0, 0, ROD / 2), INK.steel);
  batch.add(drum(0.0125, 0.0125, 0.008, 12, 0, 0, 0), INK.iron);
  batch.add(drum(0.0125, 0.0125, 0.008, 12, 0, 0, ROD), INK.iron);
}

function buildActuator(batch: Batch): void {
  batch.add(drum(0.0105, 0.0105, ACTUATOR_LENGTH, 12, 0, ACTUATOR_LENGTH / 2, 0), INK.black);
  batch.add(drum(0.013, 0.013, 0.012, 12, 0, ACTUATOR_LENGTH - 0.006, 0), INK.rust);
  batch.add(pin(0.012, 0.02, 0, 0, 0), INK.iron);
}

function buildRam(batch: Batch): void {
  batch.add(drum(0.006, 0.006, ACTUATOR_LENGTH, 10, 0, -ACTUATOR_LENGTH / 2, 0), INK.magnesium, 0.1);
  batch.add(pin(0.0095, 0.018, 0, 0, 0), INK.tarnish);
}

function buildIntake(batch: Batch): void {
  batch.add(pin(0.016, 0.02, 0, 0, 0), INK.steel);
  for (let i = 0; i < 5; i += 1) {
    batch.add(
      new THREE.BoxGeometry(0.003, 0.05, 0.028)
        .rotateY(0.6)
        .translate(0, 0.04, 0)
        .rotateX((i / 5) * TAU),
      // A single rusted blade makes running and stopped easy to tell apart.
      i === 0 ? INK.rust : INK.steel,
    );
  }
}

function buildLever(batch: Batch): void {
  batch.add(pin(0.011, 0.012, 0, 0, 0), INK.rubber);
  batch.add(box(0.006, 0.024, 0.009, 0, 0.012, 0), INK.rubber);
  batch.add(box(0.012, 0.012, 0.014, 0, 0.024, 0), INK.amber);
}

/** Lens geometry per hazard bank, ordered from the array down to the plinth. */
function buildHazards(batches: readonly Batch[]): void {
  const [top, spreader, roof, skirt] = batches;
  if (!top || !spreader || !roof || !skirt) throw new Error('lineJammer: missing hazard bank');
  for (const sx of SIDES) {
    top.add(slab(0.075, 0.024, 0.028, 0.004).translate(sx * 0.15, 0.381, 0.045), INK.ceramic, 0);
    spreader.add(drum(0.012, 0.017, 0.032, 12, sx * 0.15, 0.728, 0), INK.ceramic, 0);
    roof.add(slab(0.09, 0.024, 0.028, 0.004).translate(sx * 0.13, 0.281, 0.14), INK.ceramic, 0);
    for (const sz of SIDES) {
      skirt.add(slab(0.1, 0.026, 0.02, 0.004).translate(sx * 0.11, 0.115, sz * 0.172), INK.ceramic, 0);
    }
  }
}

function buildTelemetry(batch: Batch): void {
  // Control screen at the bottom of its bezel, and a strip under the hood.
  batch.add(box(0.003, 0.04, 0.08, -0.381, 0.125, -0.025), INK.ceramic, 0);
  batch.add(box(0.004, 0.004, 0.14, -0.382, 0.16, 0), INK.ceramic, 0);
  // Status slot sunk between the front panels.
  batch.add(box(0.012, 0.08, 0.004, 0, 0.205, 0.171), INK.ceramic, 0);
}

// ---------------------------------------------------------------------------
// Station
// ---------------------------------------------------------------------------

export function lineJammer(seed: number): LineJammer {
  const key = normaliseSeed(seed);
  const random = createRandom(key);

  const group = new THREE.Group();
  group.name = 'line-jammer';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const material = (parameters: THREE.MeshStandardMaterialParameters) => {
    const created = new THREE.MeshStandardMaterial(parameters);
    materials.push(created);
    return created;
  };
  const batch = (grime: THREE.Color = INK.oxide) => createBatch(key, random, grime);
  const mesh = (
    name: string,
    source: Batch,
    surface: THREE.MeshStandardMaterial,
    parent: THREE.Object3D,
    castShadow = false,
  ) => {
    const geometry = source.build();
    geometries.push(geometry);
    const created = new THREE.Mesh(geometry, surface);
    created.name = `line-jammer:${name}`;
    created.castShadow = castShadow;
    created.receiveShadow = true;
    parent.add(created);
    return created;
  };
  const freeze = (object: THREE.Object3D) => {
    object.updateMatrix();
    object.matrixAutoUpdate = false;
  };

  const iron = material({ vertexColors: true, metalness: 0.72, roughness: 0.56 });
  const shell = material({ vertexColors: true, metalness: 0.03, roughness: 0.66 });
  const magnesium = material({ vertexColors: true, metalness: 0.85, roughness: 0.38 });
  const telemetryGlass = material({
    color: 0x0a2a18,
    emissive: 0x2bd07a,
    emissiveIntensity: 1,
    metalness: 0,
    roughness: 0.4,
  });
  const traceGlass = material({
    color: 0x1a4a30,
    emissive: 0x8dffc0,
    emissiveIntensity: 1.2,
    metalness: 0,
    roughness: 0.4,
  });

  // Fixed parts.
  const structure = batch();
  buildStructure(structure);
  freeze(mesh('structure', structure, iron, group, true));
  const cladding = batch(INK.soot);
  buildCladding(cladding, random);
  freeze(mesh('cladding', cladding, shell, group, true));
  const telemetry = batch();
  buildTelemetry(telemetry);
  freeze(mesh('telemetry', telemetry, telemetryGlass, group));

  // Scanning array and its linkage.
  const array = new THREE.Group();
  array.name = 'line-jammer:array';
  array.position.set(0, ARRAY_Y, 0);
  group.add(array);
  const arrayFrame = batch();
  const arrayFace = batch(INK.soot);
  buildArray(arrayFrame, arrayFace);
  freeze(mesh('array-frame', arrayFrame, iron, array, true));
  freeze(mesh('array-face', arrayFace, shell, array, true));

  const crankBatch = batch();
  buildCrank(crankBatch);
  const crank = mesh('crank', crankBatch, iron, group);
  crank.position.set(0, CRANK_Y, -SPAN);
  const linkBatch = batch();
  buildLink(linkBatch);
  const link = mesh('link', linkBatch, iron, group);

  // Folding dish and its telescopic actuator.
  const dishBatch = batch(INK.tarnish);
  buildDish(dishBatch);
  const dish = mesh('dish', dishBatch, magnesium, group, true);
  dish.position.set(0, DISH_Y, DISH_Z);
  const actuatorBatch = batch();
  buildActuator(actuatorBatch);
  const actuator = mesh('actuator', actuatorBatch, iron, group);
  actuator.position.set(0, FOOT_Y, FOOT_Z);
  const ramBatch = batch(INK.tarnish);
  buildRam(ramBatch);
  const ram = mesh('ram', ramBatch, magnesium, group);

  // Intake rotor and isolator lever.
  const intakeBatch = batch();
  buildIntake(intakeBatch);
  const intake = mesh('intake', intakeBatch, iron, group);
  intake.position.set(0.215, 0.175, 0);
  const leverBatch = batch(INK.soot);
  buildLever(leverBatch);
  const lever = mesh('lever', leverBatch, shell, group);
  lever.position.set(-0.386, 0.118, 0.048);

  // Hazard banks: one material each, because each dims on its own.
  const hazardBatches: Batch[] = [];
  for (let i = 0; i < BANK_COUNT; i += 1) hazardBatches.push(batch());
  buildHazards(hazardBatches);
  const swellPhase = random() * TAU;
  const banks = hazardBatches.map((source, i): HazardBank => {
    const lens = material({
      color: 0x6e3508,
      emissive: 0xff8a1e,
      emissiveIntensity: BANK_GLOW,
      metalness: 0,
      roughness: 0.34,
    });
    freeze(mesh(`hazard-${i}`, source, lens, i === 0 ? array : group));
    return {
      material: lens,
      start: STAGE.bankStart + i * STAGE.bankStride,
      // Growing lags keep the stagger readable even if progress jumps to 1.
      lag: 0.2 + i * 0.22,
      swellOffset: swellPhase + i * 0.9,
      level: 1,
    };
  });

  // Telemetry trace: a moving profile while jamming, a flat line on standby.
  const traceGeometry = new THREE.BoxGeometry(0.002, 1, 0.007).translate(0, 0.5, 0);
  geometries.push(traceGeometry);
  const trace = new THREE.InstancedMesh(traceGeometry, traceGlass, TRACE_COUNT);
  trace.name = 'line-jammer:trace';
  trace.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // Bars change height, so cached instance bounds must not drive culling.
  trace.frustumCulled = false;
  freeze(trace);
  group.add(trace);
  const bars: TraceBar[] = [];
  for (let i = 0; i < TRACE_COUNT; i += 1) {
    bars.push({
      z: -0.025 + (i - (TRACE_COUNT - 1) / 2) * TRACE_PITCH,
      harmonic: 1 + Math.floor(random() * 3),
      offset: random() * TAU,
    });
  }

  // Mutable state, allocated once.
  const barMatrix = new THREE.Matrix4();
  const scan: Spinner = { angle: random() * TAU, speed: 0 };
  const fan: Spinner = { angle: 0, speed: 0 };
  const fold: Follower = { value: 0, velocity: 0 };
  let leverThrow = 0;
  let carrier = 1;
  let swellClock = 0;
  let traceClock = 0;
  let heldProgress = 0;
  let primed = false;
  let disposed = false;
  let drawnCarrier = Number.NaN;
  let drawnClock = Number.NaN;

  /** Jumps to the long-run state for a progress value, motors at running speed. */
  function settle(progress: number): void {
    scan.speed = Math.max(0, terminalSpeed(SCAN_MOTOR, falling(progress, STAGE.scan)));
    fan.speed = Math.max(0, terminalSpeed(INTAKE_MOTOR, falling(progress, STAGE.intake)));
    fold.value = rising(progress, STAGE.dish);
    fold.velocity = 0;
    leverThrow = rising(progress, STAGE.lever);
    carrier = falling(progress, STAGE.carrier);
    for (let i = 0; i < banks.length; i += 1) {
      const bank = banks[i];
      if (bank) bank.level = bankTarget(progress, bank.start);
    }
  }

  /** Motionless pose: array facing front, every subsystem either on or off. */
  function settleReduced(progress: number): void {
    scan.angle = FRONT_CRANK;
    scan.speed = 0;
    fan.angle = 0;
    fan.speed = 0;
    fold.value = switched(rising(progress, STAGE.dish));
    fold.velocity = 0;
    leverThrow = switched(rising(progress, STAGE.lever));
    carrier = switched(falling(progress, STAGE.carrier));
    swellClock = 0;
    traceClock = 0;
    for (let i = 0; i < banks.length; i += 1) {
      const bank = banks[i];
      if (bank) bank.level = switched(bankTarget(progress, bank.start));
    }
  }

  function advance(step: number, progress: number): void {
    if (step <= 0) return;
    advanceSpinner(scan, SCAN_MOTOR, falling(progress, STAGE.scan), step);
    advanceSpinner(fan, INTAKE_MOTOR, falling(progress, STAGE.intake), step);
    advanceFollower(fold, rising(progress, STAGE.dish), DISH_STIFFNESS, step);
    leverThrow = approach(leverThrow, rising(progress, STAGE.lever), LEVER_LAG, step);
    carrier = approach(carrier, falling(progress, STAGE.carrier), CARRIER_LAG, step);
    swellClock = (swellClock + step * SWELL_RATE) % TAU;
    traceClock = (traceClock + step * TRACE_RATE) % TAU;
    for (let i = 0; i < banks.length; i += 1) {
      const bank = banks[i];
      if (bank) bank.level = approach(bank.level, bankTarget(progress, bank.start), bank.lag, step);
    }
  }

  function poseLinkage(): void {
    const rocker = rockerAngle(scan.angle);
    crank.rotation.y = scan.angle;
    array.rotation.y = rocker - ROCKER_MID;

    const pinX = CRANK * Math.sin(scan.angle);
    const pinZ = CRANK * Math.cos(scan.angle) - SPAN;
    const armX = -ARM * Math.sin(rocker);
    const armZ = -ARM * Math.cos(rocker);
    link.position.set(pinX, LINK_Y, pinZ);
    link.rotation.y = Math.atan2(armX - pinX, armZ - pinZ);
  }

  function poseDish(): void {
    const amount = THREE.MathUtils.clamp(fold.value, 0, 1);
    const elevation = THREE.MathUtils.lerp(DISH_DEPLOYED, DISH_STOWED, amount);
    const sin = Math.sin(elevation);
    const cos = Math.cos(elevation);
    dish.rotation.x = -elevation;

    const lugY = DISH_Y + LUG_Y * cos + LUG_Z * sin;
    const lugZ = DISH_Z - LUG_Y * sin + LUG_Z * cos;
    const lean = Math.atan2(lugZ - FOOT_Z, lugY - FOOT_Y);
    actuator.rotation.x = lean;
    ram.position.set(0, lugY, lugZ);
    ram.rotation.x = lean;
  }

  function poseTrace(): void {
    // A flat line looks the same at any time: no buffer upload while on standby.
    const clock = carrier === 0 ? 0 : traceClock;
    if (carrier === drawnCarrier && clock === drawnClock) return;
    drawnCarrier = carrier;
    drawnClock = clock;
    for (let i = 0; i < bars.length; i += 1) {
      const bar = bars[i];
      if (!bar) continue;
      const wave = 0.5 + 0.5 * Math.sin(clock * bar.harmonic + bar.offset);
      const height = TRACE_IDLE + TRACE_RANGE * carrier * (0.3 + 0.7 * wave);
      barMatrix.makeScale(1, height, 1).setPosition(-0.3835, 0.108, bar.z);
      trace.setMatrixAt(i, barMatrix);
    }
    trace.instanceMatrix.needsUpdate = true;
  }

  function pose(): void {
    poseLinkage();
    poseDish();
    poseTrace();
    intake.rotation.x = fan.angle;
    lever.rotation.x = leverThrow * LEVER_THROW;
    // The control box never goes dark: standby is a dimmer, steady green.
    telemetryGlass.emissiveIntensity = 0.6 + 0.4 * carrier;
    for (let i = 0; i < banks.length; i += 1) {
      const bank = banks[i];
      if (!bank) continue;
      const swell = 1 - SWELL_DEPTH * (0.5 + 0.5 * Math.sin(swellClock + bank.swellOffset));
      bank.material.emissiveIntensity = BANK_GLOW * bank.level * swell;
    }
  }

  settle(0);
  pose();

  return {
    group,
    tick(seconds, progress, reduced) {
      if (disposed) return;
      const step = Number.isFinite(seconds) ? THREE.MathUtils.clamp(seconds, 0, MAX_STEP) : 0;
      if (Number.isFinite(progress)) heldProgress = THREE.MathUtils.clamp(progress, 0, 1);
      if (reduced) {
        settleReduced(heldProgress);
      } else {
        if (!primed) settle(heldProgress);
        advance(step, heldProgress);
      }
      primed = true;
      pose();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      trace.dispose();
      for (const geometry of geometries) geometry.dispose();
      for (const owned of materials) owned.dispose();
    },
  };
}
