/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
/**
 * Rescue tower: a small radar watchtower with a twin rotating searchlight.
 *
 * Local axes (units are those of the parent group)
 *   +Y is up and the ground is the plane y = 0. The tower stands on the origin.
 *   Azimuths are measured from +Z towards +X, as in `CylinderGeometry`, so a
 *   part modelled facing +Z is put in place with `rotateY(azimuth)`.
 *   Solid parts stay inside a cylinder of radius 0.34 and height 1.56. The two
 *   light cones sweep up to 1.85 from the axis and stop just above the ground.
 *
 * Integration
 *   const tower = rescueTower(colonySeed);
 *   parent.add(tower.group);
 *   tower.tick(clockSeconds, alarm, prefersReducedMotion); // once per frame
 *   tower.dispose();                                       // on removal
 *
 * Status inputs
 *   seconds  Absolute clock in seconds, NOT a frame delta. The pose is a pure
 *            function of this clock, so it does not depend on the frame rate.
 *   alarm    0 = neutral amber, 1 = overdue red. Values outside are clamped.
 *   reduced  true = motionless pose and constant glow. Colour and brightness
 *            still follow `alarm`.
 *   A non-finite `seconds` or `alarm` is ignored and the last valid value is
 *   kept, so a corrupt status can never silently clear an alarm.
 *
 * Ownership
 *   The tower owns `group`, plus every geometry and material it creates. It
 *   never touches the renderer, lights, parent transform or foreign children.
 *   `dispose()` detaches the group and frees owned resources exactly once.
 *
 * Accessibility
 *   Colour is backed by brightness, but neither replaces text: the surrounding
 *   interface must also state the alarm in words. The glow breathes at 0.18 Hz,
 *   far below the three flashes per second threshold.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  FrontSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  type Material,
} from 'three';

export interface RescueTower {
  readonly group: Group;
  tick(seconds: number, alarm: number, reduced: boolean): void;
  dispose(): void;
}

/** Public envelope and cadence, for placement code and tests. */
export const RESCUE_TOWER = {
  height: 1.56,
  radius: 0.34,
  sweepRadius: 1.85,
  maxDraws: 18,
  /** Seconds for one full turn of the searchlight head. */
  turnSeconds: 16,
  /** Seconds for one full breath of the glow. */
  breathSeconds: 5.5,
} as const;

const TAU = Math.PI * 2;
const UP = new Vector3(0, 1, 0);

// Vertical layout.
const PLINTH_TOP = 0.05;
const DECK_BOTTOM = 0.76;
const DECK_TOP = 0.785;
const RAIL_TOP = 0.905;
const SILL_Y = 0.86;
const TRANSOM_Y = 0.945;
const EAVE_BOTTOM = 1.03;
const EAVE_TOP = 1.055;
const ROOF_TOP = 1.135;
const HEAD_BASE = 1.25;
const HEAD_Y = 1.33;

// Radii, all inside the 0.34 envelope.
const DECK_RADIUS = 0.325;
const DECK_NOTCH_RADIUS = 0.262;
const RAIL_RADIUS = 0.32;
const SILL_RADIUS = 0.222;
const TRANSOM_RADIUS = 0.245;
const HEADER_RADIUS = 0.268;
const EAVE_RADIUS = 0.28;
const AERIAL_RADIUS = 0.215;
const CABIN_SIDES = 10;

// Azimuths of the external equipment.
const LADDER_AZIMUTH = -0.6;
const KIT_AZIMUTH = 0.45;
const MEGAPHONE_AZIMUTH = 1.35;
const HATCH_AZIMUTH = 2.6;
/** Half angle of the opening left in the deck and the rails for the ladder. */
const LADDER_GAP = 0.25;
const LADDER_Z = 0.3;
const LADDER_HALF_WIDTH = 0.05;

// Searchlight optics. The pitch is the angle of the axis below the horizon. It
// is steep enough to land inside the sweep radius and shallow enough for the
// lowest ray to pass over the eaves.
const LENS_REACH = 0.125;
const LENS_RADIUS = 0.04;
const BEAM_PITCH = (43.5 * Math.PI) / 180;
const BEAM_SPREAD = (4.5 * Math.PI) / 180;
const BEAM_FLOOR_Y = 0.012;
const BEAM_SEGMENTS = 36;
const BEAM_RINGS = 10;
/** Nested shells soften the edge of each cone without a custom shader. */
const BEAM_SHELLS = [
  { scale: 1, weight: 0.22 },
  { scale: 0.66, weight: 0.33 },
  { scale: 0.33, weight: 0.45 },
] as const;

/** Reduced-motion pose: beams along local X, glow held at a middle level. */
const REST_YAW = Math.PI / 2;
const REST_BREATH = 0.6;

const RUST = new Color('#6b3a22');

// ---------------------------------------------------------------------------
// Seeded values
// ---------------------------------------------------------------------------

/** Hashes every finite number, fractions included, to an unsigned integer. */
function normaliseSeed(seed: number): number {
  const view = new DataView(new ArrayBuffer(8));
  // Adding zero folds -0 into +0.
  view.setFloat64(0, Number.isFinite(seed) ? seed + 0 : 0);
  let hash = Math.imul(view.getUint32(0) ^ 0x9e3779b9, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash ^ view.getUint32(4), 0xc2b2ae35);
  return (hash ^ (hash >>> 16)) >>> 0;
}

function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function latticeValue(seed: number, x: number, y: number, z: number): number {
  let hash =
    seed ^
    Math.imul(x, 0x8da6b343) ^
    Math.imul(y, 0xd8163841) ^
    Math.imul(z, 0xcb1ab31f);
  hash = Math.imul(hash ^ (hash >>> 13), 0x5bd1e995);
  hash = Math.imul(hash ^ (hash >>> 15), 0x27d4eb2d);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

function mix(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}

function fade(value: number): number {
  return value * value * (3 - 2 * value);
}

/** Smooth 3D value noise in [0, 1). Being spatial, it leaves no UV seams. */
function valueNoise(seed: number, x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = fade(x - ix);
  const fy = fade(y - iy);
  const fz = fade(z - iz);
  const edge = (dy: number, dz: number): number =>
    mix(
      latticeValue(seed, ix, iy + dy, iz + dz),
      latticeValue(seed, ix + 1, iy + dy, iz + dz),
      fx,
    );
  return mix(mix(edge(0, 0), edge(1, 0), fy), mix(edge(0, 1), edge(1, 1), fy), fz);
}

// ---------------------------------------------------------------------------
// Geometry helpers. They run at construction time only.
// ---------------------------------------------------------------------------

interface Part {
  readonly geometry: BufferGeometry;
  readonly tint: Color;
  /** Strength of grime and streaks, 0..1. */
  readonly wear: number;
  /** Strength of rust in the darkest streaks, 0..1. */
  readonly rust: number;
}

function part(geometry: BufferGeometry, tint: Color, wear = 0.6, rust = 0.5): Part {
  return { geometry, tint, wear, rust };
}

/** Writes the weathered colour of one vertex into `out`. */
function weather(
  out: Color,
  source: Part,
  seed: number,
  x: number,
  y: number,
  z: number,
): void {
  // Low vertical frequency stretches the noise into rain streaks.
  const streak = valueNoise(seed, x * 15, y * 3, z * 15);
  const grain = valueNoise(seed ^ 0x51ab, x * 38, y * 38, z * 38);
  const splash = Math.max(0, 1 - y / 0.24);
  out
    .copy(source.tint)
    .multiplyScalar(1 - source.wear * (0.34 * streak + 0.14 * grain + 0.3 * splash))
    .lerp(RUST, source.rust * Math.max(0, streak - 0.6) * 1.5);
}

/**
 * Merges parts into one indexed geometry with baked weathering, then releases
 * the temporary part geometries. `originY` is the tower height of the local
 * origin, so parts of the rotating head are not stained like the ground floor.
 */
function bake(parts: readonly Part[], seed: number, originY = 0): BufferGeometry {
  let vertexCount = 0;
  let indexCount = 0;
  for (const { geometry } of parts) {
    const vertices = geometry.getAttribute('position').count;
    vertexCount += vertices;
    indexCount += geometry.getIndex()?.count ?? vertices;
  }

  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 3);
  const indices =
    vertexCount > 65535 ? new Uint32Array(indexCount) : new Uint16Array(indexCount);
  const color = new Color();
  let vertex = 0;
  let cursor = 0;

  for (const source of parts) {
    const position = source.geometry.getAttribute('position');
    const normal = source.geometry.getAttribute('normal');
    const index = source.geometry.getIndex();
    const firstVertex = vertex;

    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i);
      const y = position.getY(i);
      const z = position.getZ(i);
      const nx = normal.getX(i);
      const ny = normal.getY(i);
      const nz = normal.getZ(i);
      const scale = 1 / (Math.hypot(nx, ny, nz) || 1);
      const offset = vertex * 3;
      positions[offset] = x;
      positions[offset + 1] = y;
      positions[offset + 2] = z;
      normals[offset] = nx * scale;
      normals[offset + 1] = ny * scale;
      normals[offset + 2] = nz * scale;
      weather(color, source, seed, x, y + originY, z);
      colors[offset] = color.r;
      colors[offset + 1] = color.g;
      colors[offset + 2] = color.b;
      vertex += 1;
    }

    const count = index?.count ?? position.count;
    for (let i = 0; i < count; i += 1) {
      indices[cursor] = firstVertex + (index ? index.getX(i) : i);
      cursor += 1;
    }
    source.geometry.dispose();
  }

  const merged = new BufferGeometry();
  merged.setAttribute('position', new BufferAttribute(positions, 3));
  merged.setAttribute('normal', new BufferAttribute(normals, 3));
  merged.setAttribute('color', new BufferAttribute(colors, 3));
  merged.setIndex(new BufferAttribute(indices, 1));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/** Replaces smooth normals with flat ones, for polygonal cladding. */
function faceted(geometry: BufferGeometry): BufferGeometry {
  const flat = geometry.toNonIndexed();
  geometry.dispose();
  flat.computeVertexNormals();
  return flat;
}

/** Vertical cylinder or truncated cone between two heights. */
function drum(
  bottomRadius: number,
  topRadius: number,
  bottom: number,
  top: number,
  sides = 28,
  rows = 1,
  openEnded = false,
): BufferGeometry {
  return new CylinderGeometry(
    topRadius,
    bottomRadius,
    top - bottom,
    sides,
    rows,
    openEnded,
  ).translate(0, (bottom + top) / 2, 0);
}

/** Round bar between two points, optionally tapered. */
function strut(
  from: Vector3,
  to: Vector3,
  startRadius: number,
  endRadius = startRadius,
  sides = 6,
): BufferGeometry {
  const axis = new Vector3().subVectors(to, from);
  const length = axis.length();
  return new CylinderGeometry(endRadius, startRadius, length, sides)
    .applyQuaternion(new Quaternion().setFromUnitVectors(UP, axis.normalize()))
    .translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
}

function box(
  width: number,
  height: number,
  depth: number,
  x: number,
  y: number,
  z: number,
): BufferGeometry {
  return new BoxGeometry(width, height, depth).translate(x, y, z);
}

function polar(radius: number, y: number, azimuth: number): Vector3 {
  return new Vector3(radius * Math.sin(azimuth), y, radius * Math.cos(azimuth));
}

/** Horizontal rail following the deck, open in front of the ladder. */
function deckRail(y: number, tube: number): BufferGeometry {
  return new TorusGeometry(RAIL_RADIUS, tube, 6, 48, TAU - LADDER_GAP * 2)
    .rotateX(-Math.PI / 2)
    .rotateY(LADDER_AZIMUTH + LADDER_GAP - Math.PI / 2)
    .translate(0, y, 0);
}

/** Outer radius of the tapered shaft at a given height. */
function shaftRadius(y: number): number {
  return mix(0.185, 0.15, (y - PLINTH_TOP) / (DECK_BOTTOM - PLINTH_TOP));
}

/** Gallery floor with a notch through which the ladder arrives. */
function deckPlate(): BufferGeometry {
  const start = LADDER_AZIMUTH + LADDER_GAP;
  const sweep = TAU - LADDER_GAP * 2;
  const outline: Vector2[] = [];
  const trace = (radius: number, azimuth: number): void => {
    // Laying the shape flat maps its +Y to -Z.
    outline.push(new Vector2(radius * Math.sin(azimuth), -radius * Math.cos(azimuth)));
  };
  const outerSteps = 36;
  for (let i = 0; i <= outerSteps; i += 1) {
    trace(DECK_RADIUS, start + (sweep * i) / outerSteps);
  }
  const notchSteps = 4;
  for (let i = 0; i <= notchSteps; i += 1) {
    trace(DECK_NOTCH_RADIUS, start + sweep + (LADDER_GAP * 2 * i) / notchSteps);
  }
  return new ExtrudeGeometry(new Shape(outline), {
    depth: DECK_TOP - DECK_BOTTOM,
    bevelEnabled: false,
    steps: 1,
  })
    .rotateX(-Math.PI / 2)
    .translate(0, DECK_BOTTOM, 0);
}

// ---------------------------------------------------------------------------
// Tower parts
// ---------------------------------------------------------------------------

/** Six bays between the ladder, the kit, the megaphone and the hatch. */
function bayAzimuths(): number[] {
  return Array.from({ length: 6 }, (_, i) => LADDER_AZIMUTH + ((i + 0.5) * TAU) / 6);
}

function structureParts(): Part[] {
  const cladding = new Color('#96a09b');
  const trim = new Color('#5d696c');
  const base = new Color('#6c7270');
  const ochre = new Color('#b5852f');
  const parts: Part[] = [
    part(faceted(drum(RESCUE_TOWER.radius, 0.325, 0, PLINTH_TOP, 16)), base, 0.7),
    part(
      drum(
        shaftRadius(PLINTH_TOP),
        shaftRadius(DECK_BOTTOM),
        PLINTH_TOP,
        DECK_BOTTOM,
        28,
        12,
      ),
      cladding,
      0.8,
      0.8,
    ),
    part(drum(0.21, 0.205, PLINTH_TOP, 0.075), trim),
    part(drum(shaftRadius(0.42) + 0.012, shaftRadius(0.435) + 0.012, 0.42, 0.435), trim),
    part(
      drum(shaftRadius(0.52) + 0.003, shaftRadius(0.58) + 0.003, 0.52, 0.58),
      ochre,
      0.8,
      0.6,
    ),
    part(drum(0.165, 0.178, 0.735, DECK_BOTTOM), trim),
    part(deckPlate(), trim, 0.7),
    part(
      faceted(drum(0.226, SILL_RADIUS + 0.003, DECK_TOP, SILL_Y, CABIN_SIDES)),
      cladding,
      0.7,
    ),
    part(faceted(drum(EAVE_RADIUS, EAVE_RADIUS, EAVE_BOTTOM, EAVE_TOP, CABIN_SIDES)), trim),
    part(faceted(drum(0.272, 0.09, EAVE_TOP, ROOF_TOP, CABIN_SIDES)), cladding, 0.7),
    // Roof vent, kept low enough to stay out of the beams.
    part(drum(0.018, 0.018, 0, 0.045, 12).translate(0, 1.085, 0.17).rotateY(3.6), trim),
    // Service hatch at the back of the shaft.
    part(box(0.11, 0.17, 0.022, 0, 0.2, 0.172).rotateY(HATCH_AZIMUTH), trim, 0.6, 0.7),
  ];
  for (const azimuth of bayAzimuths()) {
    parts.push(
      part(
        strut(
          new Vector3(0, 0.075, shaftRadius(0.075)),
          new Vector3(0, 0.735, shaftRadius(0.735)),
          0.006,
        ).rotateY(azimuth),
        trim,
      ),
    );
  }
  return parts;
}

function riggingParts(): Part[] {
  const steel = new Color('#7f898c');
  const dark = new Color('#444d51');
  const safety = new Color('#c08f33');
  const parts: Part[] = [
    part(deckRail(RAIL_TOP, 0.006), safety, 0.5),
    part(deckRail(0.845, 0.0045), safety, 0.5),
    // Searchlight pedestal and bearing.
    part(drum(0.055, 0.042, 1.125, HEAD_BASE - 0.012, 16), dark),
    part(drum(0.062, 0.062, HEAD_BASE - 0.015, HEAD_BASE, 20), steel),
    // Hatch wheel.
    part(
      new TorusGeometry(0.02, 0.004, 6, 16).translate(0, 0.2, 0.19).rotateY(HATCH_AZIMUTH),
      dark,
    ),
  ];

  const posts = 12;
  for (let i = 0; i <= posts; i += 1) {
    const azimuth =
      LADDER_AZIMUTH + LADDER_GAP + ((TAU - LADDER_GAP * 2) * i) / posts;
    parts.push(
      part(
        strut(
          polar(RAIL_RADIUS, DECK_TOP - 0.005, azimuth),
          polar(RAIL_RADIUS, RAIL_TOP, azimuth),
          0.005,
        ),
        safety,
        0.5,
      ),
    );
  }

  for (const azimuth of bayAzimuths()) {
    // Brackets carrying the gallery, and anchor bolts on the plinth.
    parts.push(
      part(
        strut(
          new Vector3(0, 0.66, shaftRadius(0.66) - 0.005),
          new Vector3(0, DECK_BOTTOM + 0.002, 0.295),
          0.008,
        ).rotateY(azimuth),
        dark,
      ),
      part(
        drum(0.012, 0.012, 0, 0.018, 6)
          .translate(0, PLINTH_TOP - 0.002, 0.255)
          .rotateY(azimuth),
        steel,
        0.8,
        0.8,
      ),
    );
  }

  // Ladder, with stiles rising to rail height as grab bars.
  for (const side of [-1, 1]) {
    const x = side * LADDER_HALF_WIDTH;
    parts.push(
      part(
        strut(
          new Vector3(x, PLINTH_TOP - 0.005, LADDER_Z),
          new Vector3(x, RAIL_TOP, LADDER_Z),
          0.007,
        ).rotateY(LADDER_AZIMUTH),
        safety,
        0.6,
      ),
      part(
        strut(
          new Vector3(x, RAIL_TOP, LADDER_Z),
          polar(RAIL_RADIUS, RAIL_TOP, side * LADDER_GAP),
          0.006,
        ).rotateY(LADDER_AZIMUTH),
        safety,
        0.5,
      ),
    );
    for (const y of [0.16, 0.46, 0.7]) {
      const wall = Math.sqrt(shaftRadius(y) ** 2 - LADDER_HALF_WIDTH ** 2) - 0.005;
      parts.push(
        part(
          strut(new Vector3(x, y, wall), new Vector3(x, y, LADDER_Z), 0.005).rotateY(
            LADDER_AZIMUTH,
          ),
          dark,
        ),
      );
    }
  }
  const rungs = 13;
  for (let i = 0; i < rungs; i += 1) {
    const y = 0.1 + i * 0.054;
    parts.push(
      part(
        strut(
          new Vector3(-LADDER_HALF_WIDTH, y, LADDER_Z),
          new Vector3(LADDER_HALF_WIDTH, y, LADDER_Z),
          0.005,
        ).rotateY(LADDER_AZIMUTH),
        steel,
        0.6,
      ),
    );
  }

  // Cabin mullions and transoms, on the corners of the ten-sided glazing.
  for (let i = 0; i < CABIN_SIDES; i += 1) {
    const azimuth = (i * TAU) / CABIN_SIDES;
    const next = ((i + 1) * TAU) / CABIN_SIDES;
    parts.push(
      part(
        strut(
          polar(SILL_RADIUS, SILL_Y, azimuth),
          polar(HEADER_RADIUS, EAVE_BOTTOM, azimuth),
          0.008,
        ),
        dark,
        0.4,
        0.2,
      ),
      part(
        strut(
          polar(TRANSOM_RADIUS, TRANSOM_Y, azimuth),
          polar(TRANSOM_RADIUS, TRANSOM_Y, next),
          0.005,
        ),
        dark,
        0.4,
        0.2,
      ),
    );
  }
  return parts;
}

/** Outward-leaning panes: dark spandrels below, slightly clearer band above. */
function glazingParts(): Part[] {
  return [
    part(
      faceted(drum(SILL_RADIUS, TRANSOM_RADIUS, SILL_Y, TRANSOM_Y, CABIN_SIDES, 1, true)),
      new Color('#0c373d'),
      0.35,
      0,
    ),
    part(
      faceted(
        drum(TRANSOM_RADIUS, HEADER_RADIUS, TRANSOM_Y, EAVE_BOTTOM, CABIN_SIDES, 1, true),
      ),
      new Color('#145058'),
      0.35,
      0,
    ),
  ];
}

/**
 * Red emergency kit. The raised ring reads as a lifebuoy; protected medical
 * emblems such as the red cross are deliberately not used.
 */
function hazardKitParts(): Part[] {
  const red = new Color('#b5171c');
  const ivory = new Color('#ddd6c2');
  const dark = new Color('#33393c');
  const y = 0.31;
  const pieces: Part[] = [
    part(box(0.13, 0.16, 0.08, 0, y, 0.195), red, 0.4, 0.15),
    part(box(0.134, 0.016, 0.084, 0, y + 0.055, 0.195), ivory, 0.4, 0.1),
    part(box(0.134, 0.016, 0.084, 0, y - 0.055, 0.195), ivory, 0.4, 0.1),
    part(new TorusGeometry(0.028, 0.006, 8, 24).translate(0, y, 0.235), ivory, 0.3, 0),
    part(
      new TorusGeometry(0.025, 0.005, 6, 12, Math.PI).translate(0, y + 0.08, 0.2),
      dark,
      0.4,
      0.1,
    ),
    part(box(0.014, 0.022, 0.01, -0.05, y + 0.025, 0.236), dark, 0.4, 0.1),
    part(box(0.014, 0.022, 0.01, 0.05, y + 0.025, 0.236), dark, 0.4, 0.1),
    part(box(0.11, 0.012, 0.07, 0, y - 0.086, 0.19), dark, 0.5, 0.4),
  ];
  for (const piece of pieces) piece.geometry.rotateY(KIT_AZIMUTH);
  return pieces;
}

/** Public-address horn with a real wall thickness. It has no emissive part. */
function megaphoneParts(): Part[] {
  const horn = new Color('#cbc5b3');
  const dark = new Color('#3d4549');
  const y = 0.64;
  const z = 0.2;
  const droop = 0.15;
  // The skins are separate lathes: a single profile would average the normals
  // across the sharp rim and shade it inside out. Each profile runs in the
  // direction that makes `LatheGeometry` face the visible side.
  const outerSkin = [
    new Vector2(0.014, 0),
    new Vector2(0.016, 0.03),
    new Vector2(0.024, 0.065),
    new Vector2(0.036, 0.095),
    new Vector2(0.05, 0.115),
  ];
  const rim = [new Vector2(0.05, 0.115), new Vector2(0.046, 0.115)];
  const innerSkin = [
    new Vector2(0.046, 0.115),
    new Vector2(0.033, 0.092),
    new Vector2(0.02, 0.062),
    new Vector2(0.011, 0.03),
    new Vector2(0, 0.028),
  ];
  const pieces: Part[] = [outerSkin, rim, innerSkin].map((profile) =>
    part(
      new LatheGeometry(profile, 24).rotateX(Math.PI / 2 + droop).translate(0, y, z),
      horn,
      0.5,
      0.2,
    ),
  );
  pieces.push(
    part(
      strut(new Vector3(0, 0, -0.035), new Vector3(0, 0, 0.006), 0.022, 0.02, 14)
        .rotateX(droop)
        .translate(0, y, z),
      dark,
      0.4,
      0.2,
    ),
    part(strut(new Vector3(0, y, 0.14), new Vector3(0, y, 0.178), 0.011, 0.011, 8), dark),
  );
  for (const piece of pieces) piece.geometry.rotateY(MEGAPHONE_AZIMUTH);
  return pieces;
}

function aerialParts(random: () => number): Part[] {
  const whip = new Color('#6d767a');
  const insulator = new Color('#2d3336');
  // The first aerial defines the overall height; the others vary by seed.
  const aerials: { azimuth: number; top: number }[] = [
    { azimuth: 0.9, top: RESCUE_TOWER.height },
    { azimuth: 2.7, top: 1.4 + random() * 0.08 },
    { azimuth: 4.6, top: 1.46 + random() * 0.06 },
  ];
  return aerials.flatMap(({ azimuth, top }) => {
    const foot = 1.105;
    const coil = mix(foot, top, 0.35);
    const at = (y: number): Vector3 => polar(AERIAL_RADIUS, y, azimuth);
    return [
      part(strut(at(1.07), at(foot + 0.005), 0.012, 0.009, 10), insulator, 0.3, 0),
      part(strut(at(foot), at(top), 0.006, 0.003), whip, 0.3, 0.2),
      part(strut(at(coil), at(coil + 0.03), 0.009, 0.009, 8), insulator, 0.3, 0),
    ];
  });
}

/** Point on the optical axis of the light facing +Z, in head space. */
function opticalPoint(distance: number): Vector3 {
  return new Vector3(
    0,
    -Math.sin(BEAM_PITCH) * distance,
    LENS_REACH + Math.cos(BEAM_PITCH) * distance,
  );
}

/** Twin lamp barrels and the radar bar, in head space (origin at HEAD_Y). */
function housingParts(): Part[] {
  const shell = new Color('#6b777b');
  const dark = new Color('#3c4548');
  const pale = new Color('#c6cac2');
  const parts: Part[] = [
    part(drum(0.06, 0.06, HEAD_BASE - HEAD_Y, 0.075, 20), shell),
    part(drum(0.062, 0.045, 0.075, 0.092, 20), dark),
    part(drum(0.012, 0.012, 0.09, 0.132, 10), dark),
    part(box(0.27, 0.032, 0.026, 0, 0.145, 0), pale, 0.4, 0.2),
    part(box(0.245, 0.016, 0.032, 0, 0.145, 0), dark, 0.3, 0),
  ];
  for (const turn of [0, Math.PI]) {
    parts.push(
      part(
        strut(opticalPoint(-0.1), opticalPoint(0), 0.036, 0.047, 20).rotateY(turn),
        shell,
      ),
      part(
        new TorusGeometry(0.045, 0.007, 8, 24)
          .rotateX(BEAM_PITCH)
          .translate(0, 0, LENS_REACH)
          .rotateY(turn),
        dark,
        0.4,
        0.3,
      ),
    );
    // Cooling fins.
    for (const distance of [-0.075, -0.056, -0.037]) {
      parts.push(
        part(
          strut(
            opticalPoint(distance - 0.003),
            opticalPoint(distance + 0.003),
            0.05,
            0.05,
            20,
          ).rotateY(turn),
          dark,
          0.4,
          0.3,
        ),
      );
    }
  }
  return parts;
}

/** Two convex lenses, seated in the barrel bezels. */
function lensParts(): Part[] {
  const curvature = 0.06;
  const rim = 0.042;
  const angle = Math.asin(rim / curvature);
  const white = new Color(1, 1, 1);
  return [0, Math.PI].map((turn) =>
    part(
      new SphereGeometry(curvature, 20, 6, 0, TAU, 0, angle)
        .translate(0, -curvature * Math.cos(angle), 0)
        .rotateX(Math.PI / 2 + BEAM_PITCH)
        .translate(0, 0, LENS_REACH)
        .rotateY(turn),
      white,
      0,
      0,
    ),
  );
}

/**
 * One light cone facing +Z, in head space. Each generatrix is cut where it
 * meets the ground plane, so turning the head about Y can never push light
 * below the ground. Vertex alpha falls to zero at that cut.
 */
function beamGeometry(): BufferGeometry {
  const columns = BEAM_SEGMENTS + 1;
  const rows = BEAM_RINGS + 1;
  const count = BEAM_SHELLS.length * rows * columns;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 4);
  const indices = new Uint16Array(BEAM_SHELLS.length * BEAM_RINGS * BEAM_SEGMENTS * 6);
  const sinPitch = Math.sin(BEAM_PITCH);
  const cosPitch = Math.cos(BEAM_PITCH);
  const floor = BEAM_FLOOR_Y - HEAD_Y;
  let vertex = 0;
  let cursor = 0;

  for (const shell of BEAM_SHELLS) {
    const firstVertex = vertex;
    const radius = LENS_RADIUS * shell.scale;
    const sinSpread = Math.sin(BEAM_SPREAD * shell.scale);
    const cosSpread = Math.cos(BEAM_SPREAD * shell.scale);

    for (let row = 0; row < rows; row += 1) {
      const progress = row / BEAM_RINGS;
      const alpha = shell.weight * (1 - progress) ** 1.5;
      for (let column = 0; column < columns; column += 1) {
        const angle = (column / BEAM_SEGMENTS) * TAU;
        const across = -Math.sin(angle);
        const upward = Math.cos(angle);
        const startY = radius * upward * cosPitch;
        const startZ = LENS_REACH + radius * upward * sinPitch;
        const slopeX = sinSpread * across;
        const slopeY = sinSpread * upward * cosPitch - cosSpread * sinPitch;
        const slopeZ = sinSpread * upward * sinPitch + cosSpread * cosPitch;
        // slopeY is always negative because the pitch exceeds the spread.
        const travel = ((floor - startY) / slopeY) * progress;
        positions[vertex * 3] = radius * across + slopeX * travel;
        positions[vertex * 3 + 1] = startY + slopeY * travel;
        positions[vertex * 3 + 2] = startZ + slopeZ * travel;
        colors[vertex * 4] = 1;
        colors[vertex * 4 + 1] = 1;
        colors[vertex * 4 + 2] = 1;
        colors[vertex * 4 + 3] = alpha;
        vertex += 1;
      }
    }

    for (let row = 0; row < BEAM_RINGS; row += 1) {
      for (let column = 0; column < BEAM_SEGMENTS; column += 1) {
        const near = firstVertex + row * columns + column;
        const far = near + columns;
        indices[cursor] = near;
        indices[cursor + 1] = near + 1;
        indices[cursor + 2] = far;
        indices[cursor + 3] = near + 1;
        indices[cursor + 4] = far + 1;
        indices[cursor + 5] = far;
        cursor += 6;
      }
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 4));
  geometry.setIndex(new BufferAttribute(indices, 1));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

// ---------------------------------------------------------------------------
// Animation curves
// ---------------------------------------------------------------------------

/** Position in a cycle, 0..1. Reducing first keeps large clocks precise. */
function cycle(seconds: number, period: number, phase: number): number {
  const turns = (seconds % period) / period + phase;
  return turns - Math.floor(turns);
}

/** Relaxed breath: a shorter rise and a longer fall, at rest at both ends. */
function breathe(phase: number): number {
  const rise = 0.4;
  return phase < rise
    ? 0.5 - 0.5 * Math.cos((phase / rise) * Math.PI)
    : 0.5 + 0.5 * Math.cos(((phase - rise) / (1 - rise)) * Math.PI);
}

// ---------------------------------------------------------------------------
// Public factory
// ---------------------------------------------------------------------------

/**
 * Builds a rescue tower. Equal seeds give identical towers; the seed changes
 * weathering, secondary aerial heights and the phase of the motion, never the
 * envelope. A non-finite seed is treated as 0.
 */
export function rescueTower(seed: number): RescueTower {
  const towerSeed = normaliseSeed(seed);
  const random = createRandom(towerSeed);
  const turnPhase = random();
  const breathPhase = random();

  const geometries: BufferGeometry[] = [];
  const materials: Material[] = [];
  const ownGeometry = (geometry: BufferGeometry): BufferGeometry => {
    geometries.push(geometry);
    return geometry;
  };
  const ownMaterial = <T extends Material>(material: T): T => {
    materials.push(material);
    return material;
  };

  const cladding = ownMaterial(
    new MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.7 }),
  );
  const steel = ownMaterial(
    new MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.45 }),
  );
  const paint = ownMaterial(
    new MeshStandardMaterial({ vertexColors: true, metalness: 0.05, roughness: 0.5 }),
  );
  // Spandrel glass is opaque by nature, so it needs no transparent pass.
  const glass = ownMaterial(
    new MeshStandardMaterial({ vertexColors: true, metalness: 0.1, roughness: 0.14 }),
  );
  const lens = ownMaterial(
    new MeshStandardMaterial({ color: '#2a2420', metalness: 0, roughness: 0.2 }),
  );
  const beam = ownMaterial(
    new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      side: FrontSide,
    }),
  );

  const group = new Group();
  group.name = 'rescue-tower';
  const head = new Group();
  head.name = 'searchlight-head';
  head.position.y = HEAD_Y;
  group.add(head);

  const addSolid = (
    parent: Group,
    name: string,
    parts: readonly Part[],
    material: Material,
    castShadow: boolean,
    originY = 0,
  ): void => {
    const mesh = new Mesh(ownGeometry(bake(parts, towerSeed, originY)), material);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
  };

  // Only the large silhouettes cast shadows, to keep the shadow pass short.
  addSolid(group, 'structure', structureParts(), cladding, true);
  addSolid(group, 'rigging', riggingParts(), steel, true);
  addSolid(group, 'glazing', glazingParts(), glass, true);
  addSolid(group, 'hazard-kit', hazardKitParts(), paint, false);
  addSolid(group, 'megaphone', megaphoneParts(), paint, false);
  addSolid(group, 'whip-aerials', aerialParts(random), steel, false);
  addSolid(head, 'searchlight-housing', housingParts(), cladding, true, HEAD_Y);
  addSolid(head, 'searchlight-lenses', lensParts(), lens, false, HEAD_Y);

  const cone = ownGeometry(beamGeometry());
  const forwardBeam = new Mesh(cone, beam);
  forwardBeam.name = 'beam-forward';
  const rearBeam = new Mesh(cone, beam);
  rearBeam.name = 'beam-rear';
  rearBeam.rotation.y = Math.PI;
  head.add(forwardBeam, rearBeam);

  const amber = new Color('#ffb347');
  const red = new Color('#ff2a1c');
  let clock = 0;
  let level = 0;
  let disposed = false;

  const tick = (seconds: number, alarm: number, reduced: boolean): void => {
    if (disposed) return;
    if (Number.isFinite(seconds)) clock = seconds;
    if (Number.isFinite(alarm)) level = Math.min(1, Math.max(0, alarm));

    head.rotation.y = reduced
      ? REST_YAW
      : cycle(clock, RESCUE_TOWER.turnSeconds, turnPhase) * TAU;
    const breath = reduced
      ? REST_BREATH
      : breathe(cycle(clock, RESCUE_TOWER.breathSeconds, breathPhase));

    // Peak brightness outgrows breath depth, so at any instant a higher alarm
    // is always the brighter one.
    const glow = 1 - (0.35 + 0.15 * level) * (1 - breath);
    beam.color.lerpColors(amber, red, level);
    beam.opacity = (0.26 + 0.14 * level) * glow;
    lens.emissive.copy(beam.color);
    lens.emissiveIntensity = (1 + 0.8 * level) * glow;
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    // Detaching first prevents a later frame from re-uploading freed buffers.
    group.removeFromParent();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  };

  // Until the first tick the tower shows its motionless, neutral state.
  tick(0, 0, true);

  return { group, tick, dispose };
}
