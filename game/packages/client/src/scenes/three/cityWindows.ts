/** @spec docs/BACKLOG.md#O1-34 | docs/ANIMATION.md §1–3/5.3 | docs/DESIGN_SYSTEM_APP.md §14.48 | docs/MANUAL_PLAN.md §10.26 */
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import type { Material } from 'three';

/** Centre of a one-unit plot, in the local space of the returned root. */
export interface CityPlot {
  readonly x: number;
  readonly z: number;
}

export interface CityWindows {
  readonly root: Group;
  /**
   * Applies one lighting state. The result depends only on the arguments, so
   * calls may be skipped, repeated or made out of order.
   *
   * @param seconds Scene time, used only by the shimmer.
   * @param loads Economic load of each plot, 0..1, in the order of `plots`.
   * @param night Solar night factor: 0 is full day, 1 is full night.
   * @param reduced True removes every time-dependent variation.
   */
  readonly tick: (
    seconds: number,
    loads: readonly number[],
    night: number,
    reduced: boolean,
  ) => void;
  readonly dispose: () => void;
}

export const MAX_CITY_PLOTS = 128;

// Plot layout, in plot units.
const HALF_PLOT = 0.5;
const HALF_BUILDING = 0.35;
const ZONES_PER_PLOT = 4;

// Lamps. The light axis hangs over the plot corner; the mast stands back from
// it, on the verge of the plot that owns the lamp.
const POST_INSET = 0.08;
const ARM_LENGTH = POST_INSET * Math.SQRT2;
const MAST_HEIGHT = 0.3;
const HOUSING_BOTTOM = 0.286;
const LENS_BOTTOM = 0.276;
const LENS_BOTTOM_RADIUS = 0.01;

// Light on the ground.
const GROUND_LIGHT_Y = 0.015;
const POOL_RADIUS = 0.2;
const MIN_POOL_RADIUS = 0.08;
const BUILDING_MARGIN = 0.01;
/** Closer corners share one lamp, which also keeps pools from overlapping. */
const SHARED_CORNER_DISTANCE = POOL_RADIUS * 2;
/** Beam foot relative to its pool: the pool's dim outer rim has no beam. */
const BEAM_FOOT = 0.8;

// Parking markers, centred in the verge between building and plot edge.
const MARKER_DISTANCE = 0.425;
const MARKER_DRIFT = 0.1;

type Tint = readonly [red: number, green: number, blue: number];

// Peak additive radiance in linear RGB. Kept low so that light tints surfaces
// instead of whitening them.
const LENS_TINT: Tint = [1, 0.56, 0.25];
const BEAM_TINT: Tint = [0.07, 0.039, 0.0175];
const POOL_TINT: Tint = [0.2, 0.112, 0.05];
const MARKER_TINT: Tint = [0.025, 0.15, 0.55];

// Shimmer: +/-2.5 % at 0.09 and 0.23 Hz, far below any flash threshold.
const SHIMMER_DEPTH = 0.025;
const TAU = Math.PI * 2;

interface ZoneSite {
  /** Signs of the plot corner lit by this zone. */
  readonly cornerX: number;
  readonly cornerZ: number;
  /** Outward normal of the plot side holding this zone's parking marker. */
  readonly sideX: number;
  readonly sideZ: number;
}

const ZONE_SITES: readonly ZoneSite[] = [
  { cornerX: 1, cornerZ: 1, sideX: 0, sideZ: 1 },
  { cornerX: -1, cornerZ: 1, sideX: -1, sideZ: 0 },
  { cornerX: -1, cornerZ: -1, sideX: 0, sideZ: -1 },
  { cornerX: 1, cornerZ: -1, sideX: 1, sideZ: 0 },
];

interface Lamp {
  readonly index: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly radius: number;
  readonly phase: number;
  /** Strongest demand among the zones sharing this lamp; reset every tick. */
  demand: number;
}

interface Zone {
  readonly index: number;
  readonly plot: number;
  /** Position in the plot's switch-on order, 0..3. */
  readonly rank: number;
  /** Null when no lamp fits at this corner without lighting a building. */
  readonly lamp: Lamp | null;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly phase: number;
}

interface LightLayer {
  readonly mesh: InstancedMesh;
  readonly tint: Tint;
  readonly colors: InstancedBufferAttribute;
  /** Last level written per instance, so unchanged frames upload nothing. */
  readonly levels: Float32Array;
  changed: boolean;
  lit: boolean;
}

/** Clamps to 0..1; missing and non-finite values read as 0 (unlit). */
const unit = (value: number | undefined): number =>
  value !== undefined && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;

const smooth = (value: number): number => value * value * (3 - 2 * value);

const shimmer = (seconds: number, phase: number): number =>
  1 +
  SHIMMER_DEPTH *
    (0.6 * Math.sin(TAU * 0.09 * seconds + phase) +
      0.4 * Math.sin(TAU * 0.23 * seconds + phase * 1.7));

/** Mulberry32: small, deterministic, and identical on every platform. */
const createRandom = (seed: number): (() => number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
};

const assertPlots = (plots: readonly CityPlot[]): void => {
  if (plots.length > MAX_CITY_PLOTS) {
    throw new RangeError(
      `cityWindows supports at most ${MAX_CITY_PLOTS} plots, received ${plots.length}.`,
    );
  }
  plots.forEach((plot, index) => {
    if (!Number.isFinite(plot.x) || !Number.isFinite(plot.z)) {
      throw new RangeError(`cityWindows plot ${index} has a non-finite coordinate.`);
    }
  });
};

/** Ground distance from a point to the nearest building footprint. */
const buildingClearance = (x: number, z: number, plots: readonly CityPlot[]): number => {
  let nearest = Infinity;
  for (const plot of plots) {
    const outsideX = Math.max(0, Math.abs(x - plot.x) - HALF_BUILDING);
    const outsideZ = Math.max(0, Math.abs(z - plot.z) - HALF_BUILDING);
    nearest = Math.min(nearest, Math.hypot(outsideX, outsideZ));
  }
  return nearest;
};

const planCity = (
  seed: number,
  plots: readonly CityPlot[],
): { lamps: readonly Lamp[]; zones: readonly Zone[] } => {
  const random = createRandom(seed);
  const lamps: Lamp[] = [];
  const zones: Zone[] = [];

  const lampAtCorner = (plot: CityPlot, site: ZoneSite): Lamp | null => {
    const x = plot.x + site.cornerX * HALF_PLOT;
    const z = plot.z + site.cornerZ * HALF_PLOT;
    const shared = lamps.find(
      (lamp) => Math.hypot(lamp.x - x, lamp.z - z) < SHARED_CORNER_DISTANCE,
    );
    if (shared) return shared;

    const radius = Math.min(POOL_RADIUS, buildingClearance(x, z, plots) - BUILDING_MARGIN);
    if (radius < MIN_POOL_RADIUS) return null;

    const lamp: Lamp = {
      index: lamps.length,
      x,
      z,
      // Turns the arm's local +X from the light axis towards the owner's plot.
      yaw: Math.atan2(site.cornerZ, -site.cornerX),
      radius,
      phase: random() * TAU,
      demand: 0,
    };
    lamps.push(lamp);
    return lamp;
  };

  plots.forEach((plot, plotIndex) => {
    const ranks = Array.from({ length: ZONES_PER_PLOT }, (_, rank) => rank);
    for (const site of ZONE_SITES) {
      const [rank = 0] = ranks.splice(Math.floor(random() * ranks.length), 1);
      const drift = (random() * 2 - 1) * MARKER_DRIFT;
      zones.push({
        index: zones.length,
        plot: plotIndex,
        rank,
        lamp: lampAtCorner(plot, site),
        x: plot.x + site.sideX * MARKER_DISTANCE + Math.abs(site.sideZ) * drift,
        z: plot.z + site.sideZ * MARKER_DISTANCE + Math.abs(site.sideX) * drift,
        yaw: site.sideX === 0 ? 0 : Math.PI / 2,
        phase: random() * TAU,
      });
    }
  });

  return { lamps, zones };
};

/** Merges indexed primitives (position and normal only) and frees them. */
const mergeParts = (parts: readonly BufferGeometry[]): BufferGeometry => {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (const part of parts) {
    const offset = positions.length / 3;
    const position = part.getAttribute('position');
    const normal = part.getAttribute('normal');
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      positions.push(position.getX(vertex), position.getY(vertex), position.getZ(vertex));
      normals.push(normal.getX(vertex), normal.getY(vertex), normal.getZ(vertex));
    }
    const index = part.getIndex();
    const count = index ? index.count : position.count;
    for (let corner = 0; corner < count; corner += 1) {
      indices.push(offset + (index ? index.getX(corner) : corner));
    }
    part.dispose();
  }
  const merged = new BufferGeometry();
  merged.setAttribute('position', new Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  merged.setIndex(indices);
  return merged;
};

/** Origin on the ground below the light; the mast stands at local +X. */
const createLampGeometry = (): BufferGeometry =>
  mergeParts([
    new CylinderGeometry(0.012, 0.016, 0.02, 8).translate(ARM_LENGTH, 0.01, 0),
    new CylinderGeometry(0.005, 0.008, MAST_HEIGHT, 8).translate(
      ARM_LENGTH,
      MAST_HEIGHT / 2,
      0,
    ),
    new CylinderGeometry(0.004, 0.004, ARM_LENGTH, 6)
      .rotateZ(Math.PI / 2)
      .translate(ARM_LENGTH / 2, MAST_HEIGHT - 0.004, 0),
    new CylinderGeometry(0.01, 0.02, 0.014, 10).translate(0, HOUSING_BOTTOM + 0.007, 0),
  ]);

const createLensGeometry = (): BufferGeometry => {
  const height = HOUSING_BOTTOM - LENS_BOTTOM;
  return new CylinderGeometry(0.016, LENS_BOTTOM_RADIUS, height, 10).translate(
    0,
    LENS_BOTTOM + height / 2,
    0,
  );
};

/** Open cone of unit pool radius; instances scale X and Z to the real one. */
const createBeamGeometry = (): BufferGeometry => {
  const height = LENS_BOTTOM - GROUND_LIGHT_Y;
  return new CylinderGeometry(
    LENS_BOTTOM_RADIUS / POOL_RADIUS,
    BEAM_FOOT,
    height,
    24,
    1,
    true,
  ).translate(0, GROUND_LIGHT_Y + height / 2, 0);
};

interface GlowRing {
  readonly radiusX: number;
  readonly radiusZ: number;
  readonly level: number;
}

/** Flat upward-facing patch whose brightness is baked in vertex colours. */
const createGlowPatch = (
  rings: readonly GlowRing[],
  segments: number,
  startAngle: number,
): BufferGeometry => {
  const positions = [0, 0, 0];
  const colors = [1, 1, 1];
  const indices: number[] = [];
  rings.forEach((ring, ringIndex) => {
    const outer = 1 + ringIndex * segments;
    const inner = outer - segments;
    for (let segment = 0; segment < segments; segment += 1) {
      const angle = startAngle + (segment / segments) * TAU;
      positions.push(Math.cos(angle) * ring.radiusX, 0, Math.sin(angle) * ring.radiusZ);
      colors.push(ring.level, ring.level, ring.level);
      const next = (segment + 1) % segments;
      if (ringIndex === 0) {
        indices.push(0, outer + next, outer + segment);
      } else {
        indices.push(inner + segment, outer + next, outer + segment);
        indices.push(inner + segment, inner + next, outer + next);
      }
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
};

/**
 * Horizontal illuminance below a small source at height h falls as cos^3 of
 * the emission angle. The window brings the reflector's cut-off to exactly 0.
 */
const createPoolGeometry = (): BufferGeometry => {
  const ringCount = 6;
  const rings = Array.from({ length: ringCount }, (_, index): GlowRing => {
    const radius = (index + 1) / ringCount;
    const slope = (radius * POOL_RADIUS) / LENS_BOTTOM;
    const window = (1 - radius * radius) ** 2;
    return {
      radiusX: radius,
      radiusZ: radius,
      level: (1 + slope * slope) ** -1.5 * window,
    };
  });
  return createGlowPatch(rings, 24, 0);
};

/** Bright strip with a narrow feather, drawn as nested rectangles. */
const createMarkerGeometry = (): BufferGeometry => {
  const rectangle = (halfX: number, halfZ: number, level: number): GlowRing => ({
    radiusX: halfX * Math.SQRT2,
    radiusZ: halfZ * Math.SQRT2,
    level,
  });
  return createGlowPatch(
    [rectangle(0.046, 0.005, 1), rectangle(0.056, 0.012, 0.2), rectangle(0.07, 0.025, 0)],
    4,
    Math.PI / 4,
  );
};

const BEAM_VERTEX_SHADER = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>

varying vec3 vTint;
varying vec3 vSurfaceNormal;
varying vec3 vToCamera;
varying float vHeight;

void main() {
  vTint = instanceColor;
  vHeight = uv.y;

  // Instances scale X and Z only, so normals need the inverse scale.
  mat3 basis = mat3(instanceMatrix);
  vec3 scaleSquared = vec3(
    dot(basis[0], basis[0]),
    dot(basis[1], basis[1]),
    dot(basis[2], basis[2])
  );
  vSurfaceNormal = normalMatrix * (basis * (normal / scaleSquared));

  vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  vToCamera = isOrthographic ? vec3(0.0, 0.0, 1.0) : -mvPosition.xyz;
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
}
`;

const BEAM_FRAGMENT_SHADER = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>

varying vec3 vTint;
varying vec3 vSurfaceNormal;
varying vec3 vToCamera;
varying float vHeight;

void main() {
  #include <logdepthbuf_fragment>

  // Rays grazing the cone cross little lit air: fade out the silhouette.
  float facing = abs(dot(normalize(vSurfaceNormal), normalize(vToCamera)));
  float body = smoothstep(0.0, 0.9, facing);

  // Scattered light thins as the beam widens, then dissolves into the pool.
  float spread = 0.16 / (0.16 + (1.0 - vHeight));
  float foot = smoothstep(0.0, 0.35, vHeight);

  gl_FragColor = vec4(vTint * body * spread * foot, 1.0);
  #include <colorspace_fragment>
}
`;

// Fog would add its own colour through additive blending, so it stays off.
const createGlowMaterial = (vertexColors: boolean): MeshBasicMaterial =>
  new MeshBasicMaterial({
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    transparent: true,
    vertexColors,
  });

const createBeamMaterial = (): ShaderMaterial =>
  new ShaderMaterial({
    blending: AdditiveBlending,
    depthWrite: false,
    fragmentShader: BEAM_FRAGMENT_SHADER,
    toneMapped: false,
    transparent: true,
    vertexShader: BEAM_VERTEX_SHADER,
  });

/** Scenery must never intercept picking meant for plots and buildings. */
const ignoreRaycast = (): void => undefined;

const createMesh = (
  name: string,
  geometry: BufferGeometry,
  material: Material,
  count: number,
): InstancedMesh => {
  const mesh = new InstancedMesh(geometry, material, count);
  mesh.name = name;
  mesh.raycast = ignoreRaycast;
  return mesh;
};

const createLightLayer = (
  name: string,
  geometry: BufferGeometry,
  material: Material,
  count: number,
  tint: Tint,
): LightLayer => {
  const mesh = createMesh(name, geometry, material, count);
  const colors = new InstancedBufferAttribute(new Float32Array(count * 3), 3);
  colors.setUsage(DynamicDrawUsage);
  mesh.instanceColor = colors;
  mesh.visible = false;
  return { mesh, tint, colors, levels: new Float32Array(count), changed: false, lit: false };
};

const setLevel = (layer: LightLayer, index: number, level: number): void => {
  const stored = Math.fround(level);
  if (stored > 0) layer.lit = true;
  if (layer.levels[index] === stored) return;
  layer.levels[index] = stored;
  const [red, green, blue] = layer.tint;
  layer.colors.setXYZ(index, red * stored, green * stored, blue * stored);
  layer.changed = true;
};

/** Uploads changed levels and skips the draw call of a fully dark layer. */
const commitLayer = (layer: LightLayer): void => {
  if (layer.changed) layer.colors.needsUpdate = true;
  layer.mesh.visible = layer.lit;
  layer.changed = false;
  layer.lit = false;
};

/**
 * Night lighting for up to 128 colony plots: street lamps with beams and
 * ground pools, plus blue parking markers, in at most six draw calls.
 *
 * @param seed Unsigned 32-bit integer; the same inputs give the same city.
 * @param plots Non-overlapping plot centres, copied at construction.
 * @throws RangeError beyond 128 plots or for a non-finite coordinate.
 */
export const cityWindows = (seed: number, plots: readonly CityPlot[]): CityWindows => {
  assertPlots(plots);
  const { lamps, zones } = planCity(seed, plots);

  const lampHardware = createMesh(
    'city-lamp-hardware',
    createLampGeometry(),
    new MeshStandardMaterial({ color: 0x68727c, metalness: 0.65, roughness: 0.42 }),
    lamps.length,
  );
  const markerHardware = createMesh(
    'city-parking-hardware',
    new BoxGeometry(0.1, 0.01, 0.012).translate(0, 0.005, 0),
    new MeshStandardMaterial({ color: 0x4a5560, metalness: 0.5, roughness: 0.55 }),
    zones.length,
  );
  const lenses = createLightLayer(
    'city-lamp-lens',
    createLensGeometry(),
    createGlowMaterial(false),
    lamps.length,
    LENS_TINT,
  );
  const beams = createLightLayer(
    'city-lamp-beam',
    createBeamGeometry(),
    createBeamMaterial(),
    lamps.length,
    BEAM_TINT,
  );
  const pools = createLightLayer(
    'city-lamp-pool',
    createPoolGeometry(),
    createGlowMaterial(true),
    lamps.length,
    POOL_TINT,
  );
  const markers = createLightLayer(
    'city-parking-light',
    createMarkerGeometry(),
    createGlowMaterial(true),
    zones.length,
    MARKER_TINT,
  );

  const matrix = new Matrix4();
  const position = new Vector3();
  const rotation = new Quaternion();
  const scale = new Vector3();
  const up = new Vector3(0, 1, 0);
  const place = (
    mesh: InstancedMesh,
    site: Lamp | Zone,
    y: number,
    radius: number,
  ): void => {
    position.set(site.x, y, site.z);
    rotation.setFromAxisAngle(up, site.yaw);
    scale.set(radius, 1, radius);
    mesh.setMatrixAt(site.index, matrix.compose(position, rotation, scale));
  };

  for (const lamp of lamps) {
    place(lampHardware, lamp, 0, 1);
    place(lenses.mesh, lamp, 0, 1);
    place(beams.mesh, lamp, 0, lamp.radius);
    place(pools.mesh, lamp, GROUND_LIGHT_Y, lamp.radius);
  }
  for (const zone of zones) {
    place(markerHardware, zone, 0, 1);
    place(markers.mesh, zone, GROUND_LIGHT_Y, 1);
  }

  const lightLayers = [lenses, beams, pools, markers];
  const meshes = [lampHardware, markerHardware, ...lightLayers.map((layer) => layer.mesh)];

  const root = new Group();
  root.name = 'city-windows';
  for (const mesh of meshes) {
    if (mesh.count > 0) root.add(mesh);
  }

  let disposed = false;

  const tick: CityWindows['tick'] = (seconds, loads, night, reduced) => {
    if (disposed) return;
    const darkness = smooth(unit(night));
    const time = Number.isFinite(seconds) ? seconds : 0;
    const life = (phase: number): number => (reduced ? 1 : shimmer(time, phase));

    for (const lamp of lamps) lamp.demand = 0;
    for (const zone of zones) {
      // Zones fill one after another, so their sum is exactly 4 x load.
      const share = unit(unit(loads[zone.plot]) * ZONES_PER_PLOT - zone.rank);
      if (zone.lamp) zone.lamp.demand = Math.max(zone.lamp.demand, share);
      setLevel(markers, zone.index, share * darkness * life(zone.phase));
    }
    for (const lamp of lamps) {
      const level = lamp.demand * darkness * life(lamp.phase);
      setLevel(lenses, lamp.index, level);
      setLevel(beams, lamp.index, level);
      setLevel(pools, lamp.index, level);
    }
    for (const layer of lightLayers) commitLayer(layer);
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    root.clear();
    for (const mesh of meshes) {
      mesh.geometry.dispose();
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of materials) material.dispose();
      mesh.dispose();
    }
  };

  return { root, tick, dispose };
};
