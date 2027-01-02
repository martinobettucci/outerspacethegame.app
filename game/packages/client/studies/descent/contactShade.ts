/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
/**
 * Contact shade: the soft ambient occlusion a craft throws on a hard deck while
 * it comes in to land, plus a restrained warm cast under its two drive pods.
 *
 * AXES (units local to the parent of `group`)
 *   origin  on the deck (Y = 0), directly below the carrier
 *   X       longitudinal, nose towards -X, hull spans ±1.175
 *   Y       up, away from the deck
 *   Z       lateral, twin nacelles reach ±0.78, main body is 0.88 wide
 *
 * INTEGRATION
 *   Parent `group` to the deck, not to the craft: copy the craft's deck-plane
 *   position and its yaw only. Its height goes through `altitude`; its bank and
 *   pitch must not tilt the group, or the shade would cut through the deck.
 *   Call `tick` once per rendered frame, before rendering.
 *
 * INPUTS OF `tick`
 *   seconds   absolute, monotonic scene time (not a delta)
 *   altitude  height above the resting pose; 0 = at rest on the deck. The
 *             penumbra is modelled over [0, 4] and fades out between 4 and 5
 *   strength  normalised presence of the whole effect, clamped to [0, 1]
 *   reduced   true when the user asked for reduced motion
 *   An unusable number (NaN) keeps the last usable value of that input.
 *
 * MODEL
 *   The occlusion at a deck point is the share of its cosine-weighted sky that
 *   is hidden by the craft's silhouette. Lambert's polygon formula gives it
 *   exactly for a flat outline, so widening, softening and fading with altitude
 *   all follow from geometry. It is baked once for a set of altitudes; a tick
 *   only interpolates. Direct sun shadows remain the engine's job.
 *
 * OWNERSHIP
 *   The instance owns two meshes, two geometries and two materials. `dispose`
 *   releases those and nothing else; the caller owns the group's attachment and
 *   anything it added to the group.
 */
import {
  AdditiveBlending,
  Box3,
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  FrontSide,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  NormalBlending,
  Sphere,
  Vector3,
} from 'three';
import type { Blending } from 'three';

export interface ContactShade {
  readonly group: Group;
  tick(seconds: number, altitude: number, strength: number, reduced: boolean): void;
  dispose(): void;
}

const TAU = Math.PI * 2;

/** Craft silhouette. */
const HALF_LENGTH = 1.175;
const HALF_SPAN = 0.78;
const HULL_HALF_WIDTH = 0.44;
const POD_HALF_WIDTH = 0.14;
const POD_Z = HALF_SPAN - POD_HALF_WIDTH;
const POD_FRONT_X = -0.1;
const POD_REAR_X = 1.05;
const POD_X = (POD_FRONT_X + POD_REAR_X) / 2;
/** Height of the belly above the deck when the craft is at rest. */
const BELLY_CLEARANCE = 0.16;

/** Altitude range of the penumbra, then the range over which it disappears. */
const MAX_ALTITUDE = 4;
const GONE_ALTITUDE = 5;

/**
 * Darkest attenuation allowed. Occlusion only removes ambient light, whereas
 * blending attenuates everything already on the deck, hence a ceiling below 1.
 */
const SHADE_CEILING = 0.72;

/** Occlusion surface: rings inside the silhouette, then rings of penumbra. */
const SEGMENTS = 56;
const INNER_RINGS = 7;
const OUTER_RINGS = 9;
const SHADE_RINGS = INNER_RINGS + OUTER_RINGS;
const SHADE_VERTICES = 1 + SHADE_RINGS * SEGMENTS;
const ENVELOPE_POWER = 3;
const MARGIN_AT_REST = 0.55;
const MARGIN_PER_ALTITUDE = 0.7;
const WINDOW_START = 0.35;
/** Baked altitudes, spaced quadratically because contact changes fastest. */
const LEVELS = 17;

/** Engine cast: one pool per pod, both in a single geometry. */
const PODS = 2;
const GLOW_SEGMENTS = 24;
const GLOW_RINGS = 6;
const GLOW_POD_VERTICES = 1 + GLOW_RINGS * GLOW_SEGMENTS;
const GLOW_VERTICES = PODS * GLOW_POD_VERTICES;
const GLOW_COLOR = 0xff9a4d;
const GLOW_EMISSIVE_INTENSITY = 0.8;
const GLOW_PEAK = 0.3;
/** Pool radius per unit of emitter height, and half length of the emitter. */
const GLOW_REACH = 2;
const GLOW_HALF_APERTURE = 0.3;
/** At or below this altitude the craft counts as resting: no light at all. */
const REST_ALTITUDE = 0.05;
const HOVER_ALTITUDE = 0.4;
const GLOW_FADE_START = 0.8;
const GLOW_FADE_END = 1.8;
/** Breathing depth around the mean; every rate stays well under 3 Hz. */
const BREATH_DEPTH = 0.05;
const BREATH_RATE_MIN = 0.6;
const BREATH_RATE_SPAN = 0.4;
const BREATH_OVERTONE = 1.618;

/**
 * Real clearance above the deck, completed by polygon offset. Neither surface
 * writes depth, so they cannot fight each other either.
 */
const SHADE_LIFT = 0.006;
const GLOW_LIFT = 0.009;
/** Below this opacity a surface is skipped instead of drawn. */
const MIN_OPACITY = 0.001;

/** Bounds-safe read; every index used in this file is in range. */
function at(values: ArrayLike<number>, index: number): number {
  return values[index] ?? 0;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function smoothstep(from: number, to: number, value: number): number {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

/** Infinities are usable because they clamp; NaN and non-numbers are not. */
function isUsable(value: number): boolean {
  return Number.isFinite(value) || value === Infinity || value === -Infinity;
}

/** mulberry32, seeded from the integer and fractional parts of any number. */
function createRandom(seed: number): () => number {
  const source = Number.isFinite(seed) ? seed : 0;
  const whole = Math.floor(source);
  let state = (whole ^ Math.floor((source - whole) * 4294967296)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Closed convex outline as x,z pairs, with elliptical nose and tail caps. */
function roundedOutline(
  frontX: number,
  rearX: number,
  centreZ: number,
  halfWidth: number,
  noseLength: number,
  tailLength: number,
  arcSteps: number,
): Float64Array {
  const outline = new Float64Array((arcSteps + 1) * 4);
  let cursor = 0;
  for (let step = 0; step <= arcSteps; step += 1) {
    const angle = Math.PI / 2 + (Math.PI * step) / arcSteps;
    outline[cursor++] = frontX + noseLength + Math.cos(angle) * noseLength;
    outline[cursor++] = centreZ + Math.sin(angle) * halfWidth;
  }
  for (let step = 0; step <= arcSteps; step += 1) {
    const angle = -Math.PI / 2 + (Math.PI * step) / arcSteps;
    outline[cursor++] = rearX - tailLength + Math.cos(angle) * tailLength;
    outline[cursor++] = centreZ + Math.sin(angle) * halfWidth;
  }
  return outline;
}

/**
 * Lambert's formula: cosine-weighted share of the hemisphere above the deck
 * point (x, z) covered by a horizontal polygon at `height` (> 0).
 */
function polygonFormFactor(outline: Float64Array, x: number, z: number, height: number): number {
  const heightSquared = height * height;
  let ax = at(outline, outline.length - 2) - x;
  let az = at(outline, outline.length - 1) - z;
  let sum = 0;
  for (let i = 0; i < outline.length; i += 2) {
    const bx = at(outline, i) - x;
    const bz = at(outline, i + 1) - z;
    const ex = bx - ax;
    const ez = bz - az;
    const vertical = az * bx - ax * bz;
    const cross = Math.sqrt(vertical * vertical + heightSquared * (ex * ex + ez * ez));
    if (cross > 1e-12) {
      sum += (vertical / cross) * Math.atan2(cross, ax * bx + az * bz + heightSquared);
    }
    ax = bx;
    az = bz;
  }
  return Math.abs(sum) / TAU;
}

function levelAltitude(level: number): number {
  const t = level / (LEVELS - 1);
  return MAX_ALTITUDE * t * t;
}

function penumbraMargin(altitude: number): number {
  return MARGIN_AT_REST + MARGIN_PER_ALTITUDE * altitude;
}

/** Deck surface sampled in rings: position = base + reach * margin(altitude). */
interface ShadeField {
  readonly baseX: Float32Array;
  readonly baseZ: Float32Array;
  readonly reachX: Float32Array;
  readonly reachZ: Float32Array;
  /** LEVELS consecutive blocks of SHADE_VERTICES occlusion values. */
  readonly occlusion: Float32Array;
}

function bakeShadeField(): ShadeField {
  const baseX = new Float32Array(SHADE_VERTICES);
  const baseZ = new Float32Array(SHADE_VERTICES);
  const reachX = new Float32Array(SHADE_VERTICES);
  const reachZ = new Float32Array(SHADE_VERTICES);
  const edgeWindow = new Float32Array(SHADE_VERTICES).fill(1);

  for (let segment = 0; segment < SEGMENTS; segment += 1) {
    const angle = (TAU * segment) / SEGMENTS;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const radius =
      (Math.abs(cos) ** ENVELOPE_POWER + Math.abs(sin) ** ENVELOPE_POWER) ** (-1 / ENVELOPE_POWER);
    const unitX = cos * radius;
    const unitZ = sin * radius;
    // Offsetting a convex envelope along its normals can never fold the mesh.
    const gradientX = (Math.sign(unitX) * Math.abs(unitX) ** (ENVELOPE_POWER - 1)) / HALF_LENGTH;
    const gradientZ = (Math.sign(unitZ) * Math.abs(unitZ) ** (ENVELOPE_POWER - 1)) / HALF_SPAN;
    const gradient = Math.hypot(gradientX, gradientZ);

    for (let ring = 0; ring < SHADE_RINGS; ring += 1) {
      const vertex = 1 + ring * SEGMENTS + segment;
      const inside = Math.min(1, (ring + 1) / INNER_RINGS);
      const outside = Math.max(0, (ring + 1 - INNER_RINGS) / OUTER_RINGS) ** 1.5;
      baseX[vertex] = unitX * HALF_LENGTH * inside;
      baseZ[vertex] = unitZ * HALF_SPAN * inside;
      reachX[vertex] = (gradientX / gradient) * outside;
      reachZ[vertex] = (gradientZ / gradient) * outside;
      // Physical occlusion never quite reaches zero; end it without an edge.
      edgeWindow[vertex] = 1 - smoothstep(WINDOW_START, 1, outside);
    }
  }

  // Coplanar and disjoint silhouettes: their form factors simply add up.
  const hull = roundedOutline(-HALF_LENGTH, HALF_LENGTH, 0, HULL_HALF_WIDTH, 0.72, 0.22, 12);
  const portPod = roundedOutline(POD_FRONT_X, POD_REAR_X, -POD_Z, POD_HALF_WIDTH, 0.2, 0.15, 6);
  const starboardPod = roundedOutline(POD_FRONT_X, POD_REAR_X, POD_Z, POD_HALF_WIDTH, 0.2, 0.15, 6);

  const occlusion = new Float32Array(LEVELS * SHADE_VERTICES);
  for (let level = 0; level < LEVELS; level += 1) {
    const altitude = levelAltitude(level);
    const margin = penumbraMargin(altitude);
    const height = BELLY_CLEARANCE + altitude;
    const block = level * SHADE_VERTICES;
    for (let vertex = 0; vertex < SHADE_VERTICES; vertex += 1) {
      const segment = vertex === 0 ? 0 : (vertex - 1) % SEGMENTS;
      if (segment > SEGMENTS / 2) {
        // The craft is symmetric: reuse the mirrored vertex of the same ring.
        occlusion[block + vertex] = at(occlusion, block + vertex + SEGMENTS - 2 * segment);
        continue;
      }
      const x = at(baseX, vertex) + at(reachX, vertex) * margin;
      const z = at(baseZ, vertex) + at(reachZ, vertex) * margin;
      const covered =
        polygonFormFactor(hull, x, z, height) +
        polygonFormFactor(portPod, x, z, height) +
        polygonFormFactor(starboardPod, x, z, height);
      occlusion[block + vertex] = clamp01(covered) * at(edgeWindow, vertex);
    }
  }
  return { baseX, baseZ, reachX, reachZ, occlusion };
}

/** Upward-facing triangles for a centre vertex followed by complete rings. */
function appendDisc(indices: number[], first: number, rings: number, segments: number): void {
  for (let segment = 0; segment < segments; segment += 1) {
    const next = (segment + 1) % segments;
    indices.push(first, first + 1 + next, first + 1 + segment);
    for (let ring = 0; ring < rings - 1; ring += 1) {
      const inner = first + 1 + ring * segments;
      const outer = inner + segments;
      indices.push(inner + segment, outer + next, outer + segment);
      indices.push(inner + segment, inner + next, outer + next);
    }
  }
}

interface DeckSurface {
  readonly geometry: BufferGeometry;
  readonly positions: Float32Array;
  readonly colors: Float32Array;
  readonly positionAttribute: BufferAttribute;
  readonly colorAttribute: BufferAttribute;
}

/** Pooled buffers for a surface lying on the deck; alpha lives in color.w. */
function createDeckSurface(
  vertexCount: number,
  indices: readonly number[],
  lift: number,
  maxRadius: number,
): DeckSurface {
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 4).fill(1);
  for (let vertex = 0; vertex < vertexCount; vertex += 1) {
    positions[vertex * 3 + 1] = lift;
    normals[vertex * 3 + 1] = 1;
    colors[vertex * 4 + 3] = 0;
  }
  const positionAttribute = new BufferAttribute(positions, 3);
  const colorAttribute = new BufferAttribute(colors, 4);
  positionAttribute.setUsage(DynamicDrawUsage);
  colorAttribute.setUsage(DynamicDrawUsage);

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', positionAttribute);
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.setAttribute('color', colorAttribute);
  geometry.setIndex(new BufferAttribute(new Uint16Array(indices), 1));
  // Vertices move, so bounds cover the widest state once and for all.
  geometry.boundingSphere = new Sphere(new Vector3(0, lift, 0), maxRadius);
  geometry.boundingBox = new Box3(
    new Vector3(-maxRadius, lift, -maxRadius),
    new Vector3(maxRadius, lift, maxRadius),
  );
  return { geometry, positions, colors, positionAttribute, colorAttribute };
}

/**
 * PBR surface without any reflection of its own: black base, no specular lobe.
 * Blended normally it only attenuates the deck; with an emissive colour and
 * additive blending it only adds light.
 */
function createDeckMaterial(
  name: string,
  blending: Blending,
  emissive: number,
  offset: number,
  fog: boolean,
): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({
    name,
    color: 0x000000,
    emissive,
    emissiveIntensity: GLOW_EMISSIVE_INTENSITY,
    roughness: 1,
    metalness: 0,
    specularIntensity: 0,
    envMapIntensity: 0,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending,
    side: FrontSide,
    depthTest: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: offset,
    polygonOffsetUnits: offset,
    fog,
  });
}

/** Decorative surfaces must never intercept a pick meant for the deck. */
function ignoreRaycast(): void {}

function createDeckMesh(
  name: string,
  surface: DeckSurface,
  material: MeshPhysicalMaterial,
  renderOrder: number,
): Mesh<BufferGeometry, MeshPhysicalMaterial> {
  const mesh = new Mesh(surface.geometry, material);
  mesh.name = name;
  mesh.visible = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  // Negative: drawn right after opaque objects, before other transparencies.
  mesh.renderOrder = renderOrder;
  mesh.raycast = ignoreRaycast;
  mesh.updateMatrix();
  mesh.matrixAutoUpdate = false;
  return mesh;
}

/** Zero at rest, strongest around a low hover, zero again once clear of it. */
function hoverLight(altitude: number): number {
  if (altitude <= REST_ALTITUDE || altitude >= GLOW_FADE_END) return 0;
  const ignition = smoothstep(REST_ALTITUDE, HOVER_ALTITUDE, altitude);
  const departure = 1 - smoothstep(GLOW_FADE_START, GLOW_FADE_END, altitude);
  const spread = (BELLY_CLEARANCE + HOVER_ALTITUDE) / (BELLY_CLEARANCE + altitude);
  return ignition * departure * Math.min(1, spread * spread);
}

function glowRadius(altitude: number): number {
  return GLOW_REACH * (BELLY_CLEARANCE + altitude);
}

/**
 * Builds one contact shade. `seed` only varies the breathing of the engine
 * cast; the occlusion is physical and identical for every seed. Nothing is
 * drawn until the first `tick`.
 */
export function contactShade(seed: number): ContactShade {
  const random = createRandom(seed);

  const field = bakeShadeField();
  const shadeIndices: number[] = [];
  appendDisc(shadeIndices, 0, SHADE_RINGS, SEGMENTS);
  const shadeSurface = createDeckSurface(
    SHADE_VERTICES,
    shadeIndices,
    SHADE_LIFT,
    Math.hypot(HALF_LENGTH, HALF_SPAN) + penumbraMargin(MAX_ALTITUDE),
  );
  // Fog on black blended over a fogged deck is exact, so it stays enabled.
  const shadeMaterial = createDeckMaterial('contact-shade:occlusion', NormalBlending, 0x000000, -1, true);
  const shade = createDeckMesh('contact-shade:occlusion', shadeSurface, shadeMaterial, -2);

  const glowIndices: number[] = [];
  const glowUnitX = new Float32Array(GLOW_POD_VERTICES);
  const glowUnitZ = new Float32Array(GLOW_POD_VERTICES);
  const glowProfile = new Float32Array(GLOW_POD_VERTICES).fill(1);
  for (let ring = 0; ring < GLOW_RINGS; ring += 1) {
    const t = (ring + 1) / GLOW_RINGS;
    // Irradiance below a small downward emitter; self-similar with height.
    const falloff = 1 / (1 + (GLOW_REACH * t) ** 2);
    for (let segment = 0; segment < GLOW_SEGMENTS; segment += 1) {
      const vertex = 1 + ring * GLOW_SEGMENTS + segment;
      const angle = (TAU * segment) / GLOW_SEGMENTS;
      glowUnitX[vertex] = Math.cos(angle) * t;
      glowUnitZ[vertex] = Math.sin(angle) * t;
      glowProfile[vertex] = falloff * falloff * (1 - smoothstep(0.5, 1, t));
    }
  }
  const breathRate = new Float64Array(PODS);
  const breathPhase = new Float64Array(PODS);
  const overtonePhase = new Float64Array(PODS);
  for (let pod = 0; pod < PODS; pod += 1) {
    appendDisc(glowIndices, pod * GLOW_POD_VERTICES, GLOW_RINGS, GLOW_SEGMENTS);
    breathRate[pod] = TAU * (BREATH_RATE_MIN + BREATH_RATE_SPAN * random());
    breathPhase[pod] = TAU * random();
    overtonePhase[pod] = TAU * random();
  }
  const glowSurface = createDeckSurface(
    GLOW_VERTICES,
    glowIndices,
    GLOW_LIFT,
    Math.hypot(POD_X, POD_Z) + glowRadius(GLOW_FADE_END) + GLOW_HALF_APERTURE,
  );
  // Additive fog would tint the deck with fog colour, so it is disabled here.
  const glowMaterial = createDeckMaterial('contact-shade:engine-cast', AdditiveBlending, GLOW_COLOR, -2, false);
  const glow = createDeckMesh('contact-shade:engine-cast', glowSurface, glowMaterial, -1);

  const group = new Group();
  group.name = 'contact-shade';
  group.add(shade, glow);

  // Last usable inputs, and what the buffers currently hold.
  let currentSeconds = 0;
  let currentAltitude = GONE_ALTITUDE;
  let currentStrength = 0;
  let writtenShadeAltitude = -1;
  let writtenGlowAltitude = -1;
  const writtenPodLevel = new Float64Array(PODS).fill(-1);
  let disposed = false;

  function writeShade(altitude: number): void {
    if (altitude === writtenShadeAltitude) return;
    writtenShadeAltitude = altitude;
    const position = Math.sqrt(altitude / MAX_ALTITUDE) * (LEVELS - 1);
    const level = Math.min(LEVELS - 2, Math.floor(position));
    const from = levelAltitude(level);
    const blend = clamp01((altitude - from) / (levelAltitude(level + 1) - from));
    const lower = level * SHADE_VERTICES;
    const upper = lower + SHADE_VERTICES;
    const margin = penumbraMargin(altitude);
    const { positions, colors } = shadeSurface;
    for (let vertex = 0; vertex < SHADE_VERTICES; vertex += 1) {
      positions[vertex * 3] = at(field.baseX, vertex) + at(field.reachX, vertex) * margin;
      positions[vertex * 3 + 2] = at(field.baseZ, vertex) + at(field.reachZ, vertex) * margin;
      const near = at(field.occlusion, lower + vertex);
      const far = at(field.occlusion, upper + vertex);
      colors[vertex * 4 + 3] = near + (far - near) * blend;
    }
    shadeSurface.positionAttribute.needsUpdate = true;
    shadeSurface.colorAttribute.needsUpdate = true;
  }

  function writeGlowShape(altitude: number): void {
    if (altitude === writtenGlowAltitude) return;
    writtenGlowAltitude = altitude;
    const radius = glowRadius(altitude);
    const { positions } = glowSurface;
    for (let pod = 0; pod < PODS; pod += 1) {
      const centreZ = pod === 0 ? -POD_Z : POD_Z;
      const first = pod * GLOW_POD_VERTICES;
      for (let vertex = 0; vertex < GLOW_POD_VERTICES; vertex += 1) {
        const offset = (first + vertex) * 3;
        positions[offset] = POD_X + at(glowUnitX, vertex) * (radius + GLOW_HALF_APERTURE);
        positions[offset + 2] = centreZ + at(glowUnitZ, vertex) * radius;
      }
    }
    glowSurface.positionAttribute.needsUpdate = true;
  }

  function writeGlowLevels(seconds: number, reduced: boolean): void {
    const { colors } = glowSurface;
    let changed = false;
    for (let pod = 0; pod < PODS; pod += 1) {
      // A function of absolute time: frame rate and history cannot affect it.
      const angle = seconds * at(breathRate, pod);
      const wave = reduced
        ? 0
        : 0.6 * Math.sin(angle + at(breathPhase, pod)) +
          0.4 * Math.sin(angle * BREATH_OVERTONE + at(overtonePhase, pod));
      const level = 1 - BREATH_DEPTH + BREATH_DEPTH * wave;
      if (level === at(writtenPodLevel, pod)) continue;
      writtenPodLevel[pod] = level;
      changed = true;
      const first = pod * GLOW_POD_VERTICES;
      for (let vertex = 0; vertex < GLOW_POD_VERTICES; vertex += 1) {
        colors[(first + vertex) * 4 + 3] = at(glowProfile, vertex) * level;
      }
    }
    if (changed) glowSurface.colorAttribute.needsUpdate = true;
  }

  function tick(seconds: number, altitude: number, strength: number, reduced: boolean): void {
    if (disposed) return;
    if (Number.isFinite(seconds)) currentSeconds = seconds;
    if (isUsable(altitude)) currentAltitude = Math.max(0, altitude);
    if (isUsable(strength)) currentStrength = clamp01(strength);

    const presence = 1 - smoothstep(MAX_ALTITUDE, GONE_ALTITUDE, currentAltitude);
    const shadeOpacity = SHADE_CEILING * currentStrength * presence;
    shadeMaterial.opacity = shadeOpacity;
    shade.visible = shadeOpacity > MIN_OPACITY;
    if (shade.visible) writeShade(Math.min(MAX_ALTITUDE, currentAltitude));

    const glowOpacity = GLOW_PEAK * currentStrength * hoverLight(currentAltitude);
    glowMaterial.opacity = glowOpacity;
    glow.visible = glowOpacity > MIN_OPACITY;
    if (glow.visible) {
      writeGlowShape(currentAltitude);
      writeGlowLevels(currentSeconds, reduced);
    }
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    group.remove(shade, glow);
    shadeSurface.geometry.dispose();
    glowSurface.geometry.dispose();
    shadeMaterial.dispose();
    glowMaterial.dispose();
  }

  return { group, tick, dispose };
}
