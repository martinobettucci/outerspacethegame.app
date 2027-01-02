/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/**
 * Ice-vault clamps: a kinetic miniature for a single-asset inspection dial.
 *
 * Three telescopic frosted jaws close on a warm cargo capsule while its
 * 48-hour wrapping runs. The model owns its geometry, materials and a small
 * computed studio environment; it creates no renderer, touches no DOM and
 * loads nothing.
 *
 * Conventions
 *  - Y is up, the vault axis is the Y axis, one azimuth `az` maps to
 *    (cos az, y, sin az).
 *  - Parts carried by a jaw are authored along local +X (outward), in the
 *    fully closed position.
 *  - The composition is tuned for a camera at (2.6, 1.8, 4.0), FOV 40.
 */
import * as THREE from 'three';

export type ClampPhase = 'available' | 'packing' | 'sealed' | 'released' | 'lost';

export interface Clamps {
  /** Add this to the scene. Everything stays within a radius of 1.3. */
  root: THREE.Group;
  /**
   * Poses the model.
   *  - `seconds`: any clock in seconds; it may jump either way.
   *  - `progress`: elapsed share of the 48-hour wrapping, 0..1. It is only
   *    read while `packing`; the other phases imply their own lock state.
   *  - `reduced`: when true the pose depends on phase and progress alone.
   */
  sample(seconds: number, phase: ClampPhase, progress: number, reduced: boolean): void;
  /** Frees every GPU resource and empties `root`. Safe to call repeatedly. */
  dispose(): void;
}

/** One gauge tick per hour of wrapping. */
export const WRAP_HOURS = 48;
/** Duration of the mechanical transition played when the phase changes. */
export const TRANSITION_SECONDS = 2.4;

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

/** Azimuth facing the fixed camera. */
const FRONT = Math.atan2(4.0, 2.6);
/** Brings the authored envelope (about 1.235) to the requested 1.3. */
const RIG_SCALE = 1.05;
/** Radial travel of a jaw between open and closed. */
const TRAVEL = 0.3;
/** Share of the lock spent moving the jaws; the rest twists the collars. */
const CONTACT = 0.85;
const TURN_SEGMENTS = 96;
const LAMP_COUNT = 12;
const PUFF_COUNT = 42;
const CRYSTAL_COUNT = 30;

/** Glass panels: radius, foot (resting on the skirt) and top edge. */
const GLASS_RADIUS = 0.58;
const GLASS_FOOT = -0.457;
const GLASS_TOP = 0.6;

/** `slack` is how far each jaw drops back once the cargo is lost. */
const JAWS = [
  { az: FRONT + 60 * DEG, slack: 0.15 },
  { az: FRONT + 180 * DEG, slack: 0.55 },
  { az: FRONT + 300 * DEG, slack: 1 },
] as const;

/** Azimuths between the jaws, where the glass panels stand. */
const SLOTS = [FRONT, FRONT + 120 * DEG, FRONT + 240 * DEG] as const;

// ---------------------------------------------------------------------------
// Scalars
// ---------------------------------------------------------------------------

const clamp01 = (value: number): number => (Number.isNaN(value) ? 0 : Math.min(1, Math.max(0, value)));

const smoothstep = (from: number, to: number, value: number): number => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** Fractional part, also correct for negative input. */
const fract = (value: number): number => value - Math.floor(value);

/** Phase angle of a loop; wrapping first keeps large clocks precise. */
const loop = (seconds: number, period: number): number => fract(seconds / period) * TAU;

/** Mulberry32: small, fast and stable across engines. */
function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Pose
// ---------------------------------------------------------------------------

/** Continuous state of the mechanism; every field can be interpolated. */
interface Pose {
  /** 0 open, CONTACT jaws touching, 1 collars twisted shut. */
  lock: number;
  /** Height of the capsule above its cup once released. */
  lift: number;
  frost: number;
  /** Alignment laser intensity. */
  grid: number;
  /** Release vapour intensity. */
  vent: number;
  /** Capsule warmth. */
  glow: number;
  /** Uneven jaw sag of an abandoned vault. */
  slack: number;
}

const POSE_KEYS = ['lock', 'lift', 'frost', 'grid', 'vent', 'glow', 'slack'] as const;

function poseFor(phase: ClampPhase, progress: number): Pose {
  switch (phase) {
    case 'available':
      return { lock: 0, lift: 0, frost: 0.12, grid: 0, vent: 0, glow: 0.8, slack: 0 };
    case 'packing':
      return {
        lock: progress,
        lift: 0,
        frost: 0.12 + 0.68 * progress,
        grid: 1,
        vent: 0,
        glow: 1 - 0.35 * progress,
        slack: 0,
      };
    case 'sealed':
      return { lock: 1, lift: 0, frost: 1, grid: 0, vent: 0, glow: 0.55, slack: 0 };
    case 'released':
      return { lock: 0, lift: 0.06, frost: 0.25, grid: 0, vent: 1, glow: 1, slack: 0 };
    case 'lost':
      return { lock: 0.5, lift: 0, frost: 0.5, grid: 0, vent: 0, glow: 0, slack: 1 };
  }
}

/** Signal colour per phase. Lamp patterns differ too, so hue is redundant. */
const SIGNALS: Record<ClampPhase, THREE.Color> = {
  available: new THREE.Color(0x58e6a4),
  packing: new THREE.Color(0xffb13d),
  sealed: new THREE.Color(0x8fdcff),
  released: new THREE.Color(0xe9ff9a),
  lost: new THREE.Color(0xff4b3a),
};
const UNLIT = new THREE.Color(0x14181c);

/**
 * Brightness of lamp `index`. Each phase has its own spatial pattern, and all
 * pulses are smooth and slower than 0.4 Hz, far from photosensitive ranges.
 */
function lampLevel(phase: ClampPhase, index: number, time: number): number {
  switch (phase) {
    case 'available':
      return index % 2 === 0 ? 0.85 : 0.05;
    case 'packing': {
      const wave = Math.max(0, Math.cos(loop(time, 3.6) - (index / LAMP_COUNT) * TAU));
      return 0.12 + 0.88 * wave * wave * wave;
    }
    case 'sealed':
      return 1;
    case 'released':
      return index % 3 === 0 ? 0.6 + 0.35 * Math.cos(loop(time, 4)) : 0.05;
    case 'lost':
      return index % 4 === 0 ? 0.6 + 0.35 * Math.cos(loop(time, 3)) : 0;
  }
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

type Paint = (position: THREE.Vector3, out: THREE.Color) => void;

const polar = (az: number, r: number, y: number): THREE.Vector3 =>
  new THREE.Vector3(r * Math.cos(az), y, r * Math.sin(az));

/** Frame at (az, r, y) whose local +X points away from the vault axis. */
const radial = (az: number, r = 0, y = 0): THREE.Matrix4 =>
  new THREE.Matrix4().makeRotationY(-az).setPosition(r * Math.cos(az), y, r * Math.sin(az));

const at = (position: THREE.Vector3): THREE.Matrix4 =>
  new THREE.Matrix4().makeTranslation(position.x, position.y, position.z);

/** Merges painted geometries into one indexed buffer, hence one draw call. */
class Batch {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];

  /** Consumes `geometry`: it is copied, then disposed. */
  add(geometry: THREE.BufferGeometry, paint: Paint, matrix = new THREE.Matrix4()): this {
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const index = geometry.getIndex();
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrix);
    const base = this.positions.length / 3;
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();
    const color = new THREE.Color();

    for (let i = 0; i < position.count; i += 1) {
      p.fromBufferAttribute(position, i).applyMatrix4(matrix);
      n.fromBufferAttribute(normal, i).applyNormalMatrix(normalMatrix);
      paint(p, color);
      this.positions.push(p.x, p.y, p.z);
      this.normals.push(n.x, n.y, n.z);
      this.colors.push(color.r, color.g, color.b);
    }
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i += 1) {
      this.indices.push(base + (index ? index.getX(i) : i));
    }
    geometry.dispose();
    return this;
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/** Flat-shaded quads; corners run counter-clockwise seen from outside. */
class Facets {
  private readonly positions: number[] = [];

  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3): void {
    for (const v of [a, b, c, a, c, d]) this.positions.push(v.x, v.y, v.z);
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.computeVertexNormals();
    return geometry;
  }
}

/** Solid sector of a tube, centred on +X and on y = 0. */
function arcBlock(
  inner: number,
  outer: number,
  halfAngle: number,
  height: number,
  segments: number,
): THREE.BufferGeometry {
  const facets = new Facets();
  const low = -height / 2;
  const high = height / 2;
  for (let i = 0; i < segments; i += 1) {
    const a = -halfAngle + (2 * halfAngle * i) / segments;
    const b = -halfAngle + (2 * halfAngle * (i + 1)) / segments;
    facets.quad(polar(a, inner, low), polar(b, inner, low), polar(b, inner, high), polar(a, inner, high));
    facets.quad(polar(b, outer, low), polar(a, outer, low), polar(a, outer, high), polar(b, outer, high));
    facets.quad(
      polar(a, inner, high),
      polar(b, inner, high),
      polar(b, outer, high),
      polar(a, outer, high),
    );
    facets.quad(polar(a, inner, low), polar(a, outer, low), polar(b, outer, low), polar(b, inner, low));
  }
  const s = -halfAngle;
  const e = halfAngle;
  facets.quad(polar(s, outer, low), polar(s, inner, low), polar(s, inner, high), polar(s, outer, high));
  facets.quad(polar(e, inner, low), polar(e, outer, low), polar(e, outer, high), polar(e, inner, high));
  return facets.build();
}

/**
 * One colour of the conical hazard skirt. Its edges reuse the vertices of the
 * deck and the seat collar, so nothing is coplanar and nothing can z-fight.
 */
function hazardStripes(parity: 0 | 1): THREE.BufferGeometry {
  const facets = new Facets();
  const step = TAU / TURN_SEGMENTS;
  const skew = 2 * step;
  for (let i = 0; i < TURN_SEGMENTS; i += 1) {
    if (Math.floor(i / 2) % 2 !== parity) continue;
    const a = i * step;
    const b = a + step;
    facets.quad(
      polar(b, 0.74, -0.575),
      polar(a, 0.74, -0.575),
      polar(a + skew, 0.565, -0.445),
      polar(b + skew, 0.565, -0.445),
    );
  }
  return facets.build();
}

type Profile = readonly (readonly [radius: number, y: number])[];

const toPoints = (profile: Profile): THREE.Vector2[] => profile.map(([r, y]) => new THREE.Vector2(r, y));

/** Lathe-turned part with crisp edges: every band keeps its own normals. */
function addTurned(batch: Batch, profile: Profile, paint: Paint, segments = TURN_SEGMENTS): void {
  const points = toPoints(profile);
  points.forEach((point, i) => {
    const next = points[i + 1];
    if (next) batch.add(new THREE.LatheGeometry([point, next], segments), paint);
  });
}

/** Cylinder lying along +X between two radii. */
const barrel = (from: number, to: number, radius: number, segments = 28): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(radius, radius, to - from, segments)
    .rotateZ(-Math.PI / 2)
    .translate((from + to) / 2, 0, 0);

/** Smooth pressure-vessel outline, subdivided so patina has vertices to use. */
function vesselProfile(radius: number, halfBody: number): THREE.Vector2[] {
  const points: THREE.Vector2[] = [];
  const caps = 7;
  const body = 10;
  for (let i = 0; i <= caps; i += 1) {
    const a = (i / caps) * (Math.PI / 2);
    points.push(new THREE.Vector2(radius * Math.sin(a), -halfBody - radius * Math.cos(a)));
  }
  for (let i = 1; i < body; i += 1) {
    points.push(new THREE.Vector2(radius, -halfBody + (2 * halfBody * i) / body));
  }
  for (let i = 0; i <= caps; i += 1) {
    const a = (i / caps) * (Math.PI / 2);
    points.push(new THREE.Vector2(Math.max(0, radius * Math.cos(a)), halfBody + radius * Math.sin(a)));
  }
  return points;
}

const pipe = (points: THREE.Vector3[], radius: number): THREE.BufferGeometry =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 32, radius, 8, false);

// ---------------------------------------------------------------------------
// Studio environment
// ---------------------------------------------------------------------------

interface Softbox {
  az: number;
  elevation: number;
  width: number;
  level: number;
  tint: readonly [number, number, number];
}

const SOFTBOXES: readonly Softbox[] = [
  { az: FRONT - 42 * DEG, elevation: 46 * DEG, width: 24 * DEG, level: 9, tint: [1, 0.96, 0.9] },
  { az: FRONT + 62 * DEG, elevation: 18 * DEG, width: 17 * DEG, level: 4.5, tint: [0.7, 0.88, 1] },
  { az: FRONT + 176 * DEG, elevation: 34 * DEG, width: 20 * DEG, level: 6, tint: [1, 0.74, 0.48] },
];

/**
 * Polished metal is black without something to reflect, so the model computes
 * a tiny equirectangular studio. Three prefilters it on first render and
 * releases that copy when the texture is disposed.
 */
function createStudio(): THREE.DataTexture {
  const width = 128;
  const height = 64;
  const data = new Uint16Array(width * height * 4);
  const boxes = SOFTBOXES.map((box) => ({
    ...box,
    direction: new THREE.Vector3(
      Math.cos(box.elevation) * Math.cos(box.az),
      Math.sin(box.elevation),
      Math.cos(box.elevation) * Math.sin(box.az),
    ),
  }));
  const direction = new THREE.Vector3();
  let offset = 0;
  for (let row = 0; row < height; row += 1) {
    const elevation = ((row + 0.5) / height - 0.5) * Math.PI;
    for (let column = 0; column < width; column += 1) {
      const az = ((column + 0.5) / width - 0.5) * TAU;
      direction.set(
        Math.cos(elevation) * Math.cos(az),
        Math.sin(elevation),
        Math.cos(elevation) * Math.sin(az),
      );
      const sky = smoothstep(-0.25, 0.9, direction.y);
      let r = 0.1 + 0.42 * sky;
      let g = 0.11 + 0.48 * sky;
      let b = 0.13 + 0.58 * sky;
      for (const box of boxes) {
        const light =
          box.level *
          smoothstep(Math.cos(box.width * 1.3), Math.cos(box.width * 0.75), direction.dot(box.direction));
        r += light * box.tint[0];
        g += light * box.tint[1];
        b += light * box.tint[2];
      }
      data[offset] = THREE.DataUtils.toHalfFloat(r);
      data[offset + 1] = THREE.DataUtils.toHalfFloat(g);
      data[offset + 2] = THREE.DataUtils.toHalfFloat(b);
      data[offset + 3] = THREE.DataUtils.toHalfFloat(1);
      offset += 4;
    }
  }
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.name = 'clamps:studio';
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

// ---------------------------------------------------------------------------
// Vapour shader: spheres that fade towards their silhouette
// ---------------------------------------------------------------------------

const VAPOUR_VERTEX = /* glsl */ `
attribute float aFade;
varying float vFade;
varying vec3 vNormalView;
varying vec3 vToEye;
void main() {
  vec4 placed = vec4(position, 1.0);
  vec3 turned = normal;
  #ifdef USE_INSTANCING
    placed = instanceMatrix * placed;
    turned = mat3(instanceMatrix) * turned;
  #endif
  vec4 viewPosition = modelViewMatrix * placed;
  vFade = aFade;
  vNormalView = normalMatrix * turned;
  vToEye = -viewPosition.xyz;
  gl_Position = projectionMatrix * viewPosition;
}
`;

const VAPOUR_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vFade;
varying vec3 vNormalView;
varying vec3 vToEye;
void main() {
  float facing = max(dot(normalize(vNormalView), normalize(vToEye)), 0.0);
  gl_FragColor = vec4(uColor, uOpacity * vFade * facing * facing);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// ---------------------------------------------------------------------------
// Model
// ---------------------------------------------------------------------------

export function createClamps(seed: number): Clamps {
  const random = createRandom(seed);
  const resources = new Set<{ dispose(): void }>();
  const own = <T extends { dispose(): void }>(resource: T): T => {
    resources.add(resource);
    return resource;
  };

  const root = new THREE.Group();
  root.name = 'clamps';
  const rig = new THREE.Group();
  rig.name = 'clamps:rig';
  rig.scale.setScalar(RIG_SCALE);
  root.add(rig);

  // --- Patina -------------------------------------------------------------

  const shift = [random() * TAU, random() * TAU, random() * TAU] as const;
  /** Smooth seeded wear in 0..1. */
  const wear = (p: THREE.Vector3): number => {
    const broad =
      Math.sin(p.x * 7.1 + shift[0]) * Math.sin(p.y * 9.3 + shift[1]) * Math.sin(p.z * 6.7 + shift[2]);
    const fine = Math.sin(p.x * 23 + p.y * 31 + shift[1]) * Math.sin(p.z * 27 - p.y * 19 + shift[0]);
    return clamp01(0.5 + 0.38 * broad + 0.2 * fine);
  };
  const aged = (base: number, tarnish: number, amount: number): Paint => {
    const clean = new THREE.Color(base);
    const old = new THREE.Color(tarnish);
    return (p, out) => {
      const w = wear(p);
      out.copy(clean).lerp(old, amount * w * w);
    };
  };
  const smokedPaint = aged(0x737c87, 0x4b4038, 0.75);
  const brassPaint = aged(0xdcaa52, 0x70502a, 0.8);
  const polishedPaint = aged(0xb4bec8, 0x76808a, 0.6);
  const yellowPaint = aged(0xf2b61c, 0x7d5a1c, 0.7);
  const blackPaint = aged(0x17191c, 0x3a3630, 0.7);
  const shellPaint = aged(0xe0702f, 0x8a3d1c, 0.7);
  const icePaint = aged(0xe4f6ff, 0x9fd0e6, 0.8);
  const copperBase = aged(0xd9804f, 0x7a3a20, 0.75);
  const verdigris = new THREE.Color(0x5fa08c);
  /** Copper greens where condensation runs down and collects. */
  const copperPaint: Paint = (p, out) => {
    copperBase(p, out);
    out.lerp(verdigris, 0.6 * smoothstep(-0.2, -0.55, p.y) * smoothstep(0.3, 0.8, wear(p)));
  };

  // --- Materials ----------------------------------------------------------

  const studio = own(createStudio());
  const metal = (metalness: number, roughness: number): THREE.MeshStandardMaterial =>
    own(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        metalness,
        roughness,
        envMap: studio,
        envMapIntensity: 1.1,
      }),
    );
  // Instanced parts get their own materials: sharing one between instanced
  // and plain meshes makes three swap programs twice per frame.
  const smokedMaterial = metal(0.88, 0.27);
  const brassMaterial = metal(0.92, 0.24);
  const copperMaterial = metal(0.9, 0.3);
  const enamelMaterial = metal(0.05, 0.58);
  const sleeveMaterial = metal(0.92, 0.2);
  const rodMaterial = metal(0.9, 0.16);
  const collarMaterial = metal(0.92, 0.26);
  const shellMaterial = metal(0.25, 0.4);
  shellMaterial.emissive.set(0x3a1404);

  const iceMaterial = own(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0,
      roughness: 0.52,
      envMap: studio,
      transparent: true,
      opacity: 0.74,
      // Ice hides what lies behind its nearest face from later passes.
      depthWrite: true,
    }),
  );
  const glass = (side: THREE.Side): THREE.MeshStandardMaterial =>
    own(
      new THREE.MeshStandardMaterial({
        color: 0xcdeaf6,
        vertexColors: true,
        metalness: 0,
        roughness: 0.2,
        envMap: studio,
        transparent: true,
        depthWrite: false,
        side,
      }),
    );
  const farGlassMaterial = glass(THREE.BackSide);
  const nearGlassMaterial = glass(THREE.FrontSide);
  const signalMaterial = (): THREE.MeshBasicMaterial =>
    own(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
  const lampMaterial = signalMaterial();
  const tickMaterial = signalMaterial();
  const windowMaterial = signalMaterial();
  const gridMaterial = own(
    new THREE.MeshBasicMaterial({
      color: 0x3dffd2,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  const vapourOpacity = { value: 0 };
  const vapourMaterial = own(
    new THREE.ShaderMaterial({
      vertexShader: VAPOUR_VERTEX,
      fragmentShader: VAPOUR_FRAGMENT,
      uniforms: { uColor: { value: new THREE.Color(0xdff3fb) }, uOpacity: vapourOpacity },
      transparent: true,
      depthWrite: false,
    }),
  );

  // --- Mesh factories -----------------------------------------------------

  const mesh = (
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    parent: THREE.Object3D = rig,
  ): THREE.Mesh => {
    const result = new THREE.Mesh(own(geometry), material);
    result.name = `clamps:${name}`;
    parent.add(result);
    return result;
  };
  const instanced = (
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    count: number,
  ): THREE.InstancedMesh => {
    const result = own(new THREE.InstancedMesh(own(geometry), material, count));
    result.name = `clamps:${name}`;
    // The whole model fits the dial; culling moving instances buys nothing.
    result.frustumCulled = false;
    rig.add(result);
    return result;
  };

  // --- Fixed structure ----------------------------------------------------

  const smoked = new Batch();
  const brass = new Batch();
  const copper = new Batch();
  const enamel = new Batch();

  // Plinth and deck; the last point is the outer edge of the hazard skirt.
  addTurned(
    smoked,
    [
      [0, -0.8],
      [0.9, -0.8],
      [0.96, -0.775],
      [0.975, -0.755],
      [0.975, -0.635],
      [0.955, -0.615],
      [0.9, -0.6],
      [0.74, -0.575],
    ],
    smokedPaint,
  );
  enamel.add(hazardStripes(0), yellowPaint);
  enamel.add(hazardStripes(1), blackPaint);
  // Seat collar and well; the first point is the inner edge of the skirt.
  addTurned(
    smoked,
    [
      [0.565, -0.445],
      [0.55, -0.43],
      [0.49, -0.43],
      [0.465, -0.445],
      [0.44, -0.5],
      [0, -0.51],
    ],
    smokedPaint,
  );
  // Brass cup that actually carries the capsule.
  addTurned(
    brass,
    [
      [0.23, -0.505],
      [0.215, -0.37],
      [0.21, -0.335],
      [0.198, -0.335],
      [0.19, -0.36],
      [0, -0.4],
    ],
    brassPaint,
    48,
  );
  // Crown ring.
  addTurned(
    smoked,
    [
      [0.72, 0.8],
      [0.84, 0.8],
      [0.86, 0.815],
      [0.86, 0.855],
      [0.84, 0.87],
      [0.72, 0.87],
      [0.7, 0.855],
      [0.7, 0.815],
      [0.72, 0.8],
    ],
    smokedPaint,
  );

  for (const { az } of JAWS) {
    const frame = radial(az);
    smoked.add(new THREE.BoxGeometry(0.1, 1.4, 0.14), smokedPaint, radial(az, 0.8, 0.1));
    // The nose sticks out of the pylon so the lock collar can turn freely.
    smoked.add(barrel(0.69, 1.16, 0.135, 36), smokedPaint, frame);
    brass.add(barrel(0.9, 0.93, 0.145, 36), brassPaint, frame);
    brass.add(barrel(1.04, 1.07, 0.145, 36), brassPaint, frame);
    brass.add(barrel(1.16, 1.2, 0.09), brassPaint, frame);
    for (const y of [-0.36, 0.46]) {
      brass.add(new THREE.BoxGeometry(0.012, 0.28, 0.085), brassPaint, radial(az, 0.855, y));
    }
  }

  // Glass frames: rails at both edges of each panel and a cap along the top.
  const panelHalf = 36 * DEG;
  const panelHeight = GLASS_TOP - GLASS_FOOT;
  for (const slot of SLOTS) {
    for (const edge of [slot - panelHalf, slot + panelHalf]) {
      brass.add(
        new THREE.BoxGeometry(0.014, panelHeight, 0.014),
        brassPaint,
        radial(edge, GLASS_RADIUS, GLASS_FOOT + panelHeight / 2),
      );
    }
    brass.add(
      arcBlock(GLASS_RADIUS - 0.009, GLASS_RADIUS + 0.009, panelHalf, 0.02, 24),
      brassPaint,
      radial(slot, 0, GLASS_TOP + 0.008),
    );
  }

  for (let i = 0; i < 24; i += 1) {
    const az = FRONT + ((i + 0.5) / 24) * TAU;
    brass.add(new THREE.CylinderGeometry(0.014, 0.016, 0.022, 6), brassPaint, at(polar(az, 0.91, -0.598)));
    if (i % 2 === 0) {
      brass.add(
        new THREE.CylinderGeometry(0.013, 0.015, 0.016, 6),
        brassPaint,
        at(polar(az, 0.78, 0.875)),
      );
    }
  }
  for (let i = 0; i < LAMP_COUNT; i += 1) {
    const frame = radial(FRONT + (i / LAMP_COUNT) * TAU, 0, 0.835);
    brass.add(barrel(0.85, 0.868, 0.034, 16), brassPaint, frame);
  }

  // Pressure bottles flank the rear; each feeds its nearest jaw.
  const feeds = [
    { bottle: 96, jaw: 60 },
    { bottle: 144, jaw: 180 },
    { bottle: 216, jaw: 180 },
    { bottle: 264, jaw: 300 },
  ] as const;
  for (const feed of feeds) {
    const az = FRONT + feed.bottle * DEG;
    const inlet = FRONT + (feed.jaw + 4 * Math.sign(feed.bottle - feed.jaw)) * DEG;
    copper.add(
      new THREE.LatheGeometry(vesselProfile(0.085, 0.33), 24),
      copperPaint,
      at(polar(az, 0.83, -0.15)),
    );
    smoked.add(new THREE.CylinderGeometry(0.06, 0.075, 0.1, 20), smokedPaint, at(polar(az, 0.83, -0.55)));
    brass.add(new THREE.CylinderGeometry(0.026, 0.034, 0.07, 12), brassPaint, at(polar(az, 0.83, 0.285)));
    for (const y of [-0.36, 0.06]) {
      brass.add(
        new THREE.TorusGeometry(0.087, 0.008, 8, 28).rotateX(Math.PI / 2),
        brassPaint,
        at(polar(az, 0.83, y)),
      );
    }
    copper.add(
      pipe(
        [
          polar(az, 0.83, 0.29),
          polar(az, 0.83, 0.4),
          polar((az + inlet) / 2, 0.93, 0.47),
          polar(inlet, 1, 0.34),
          polar(inlet, 1, 0.1),
        ],
        0.017,
      ),
      copperPaint,
    );
  }
  // Return lines rise from the front deck, below the capsule sightline.
  for (const side of [-1, 1]) {
    copper.add(
      pipe(
        [
          polar(FRONT + side * 20 * DEG, 0.86, -0.61),
          polar(FRONT + side * 21 * DEG, 0.87, -0.5),
          polar(FRONT + side * 38 * DEG, 0.95, -0.42),
          polar(FRONT + side * 54 * DEG, 1, -0.3),
          polar(FRONT + side * 56 * DEG, 1, -0.1),
        ],
        0.017,
      ),
      copperPaint,
    );
  }

  mesh('frame', smoked.build(), smokedMaterial);
  mesh('brass', brass.build(), brassMaterial);
  mesh('copper', copper.build(), copperMaterial);
  mesh('hazard', enamel.build(), enamelMaterial);

  // --- Jaws ---------------------------------------------------------------

  const jawFrames = JAWS.map(({ az, slack }) => ({ frame: radial(az), slack }));

  const sleeveBatch = new Batch()
    .add(barrel(0.55, 0.89, 0.095), brassPaint)
    .add(barrel(0.545, 0.57, 0.104), brassPaint);
  const sleeves = instanced('sleeves', sleeveBatch.build(), sleeveMaterial, JAWS.length);

  const rodBatch = new Batch()
    .add(barrel(0.34, 0.705, 0.065), polishedPaint)
    .add(arcBlock(0.305, 0.35, 0.5, 0.25, 10), polishedPaint);
  const rods = instanced('rods', rodBatch.build(), rodMaterial, JAWS.length);

  const padBatch = new Batch();
  for (const y of [-0.09, 0, 0.09]) {
    padBatch.add(
      arcBlock(0.256, 0.37, 0.55, 0.075, 12),
      icePaint,
      new THREE.Matrix4().makeTranslation(0, y, 0),
    );
  }
  const pads = instanced('pads', padBatch.build(), iceMaterial, JAWS.length);
  pads.renderOrder = 2;

  // Sits between an open pad (outer edge 0.67) and the pylon (inner face 0.75).
  const collarBatch = new Batch().add(barrel(0.68, 0.742, 0.165, 6), brassPaint);
  for (let i = 0; i < 3; i += 1) {
    collarBatch.add(
      new THREE.BoxGeometry(0.046, 0.05, 0.04).translate(0.711, 0.165, 0),
      brassPaint,
      new THREE.Matrix4().makeRotationX((i / 3) * TAU),
    );
  }
  const collars = instanced('collars', collarBatch.build(), collarMaterial, JAWS.length);

  // --- Capsule ------------------------------------------------------------

  const capsule = new THREE.Group();
  capsule.name = 'clamps:capsule';
  rig.add(capsule);

  const shell = new Batch().add(
    new THREE.LatheGeometry(
      toPoints([
        [0, -0.38],
        [0.12, -0.375],
        [0.19, -0.345],
        [0.235, -0.29],
        [0.25, -0.22],
        [0.25, -0.11],
        [0.25, 0],
        [0.25, 0.11],
        [0.25, 0.22],
        [0.235, 0.29],
        [0.19, 0.345],
        [0.12, 0.375],
        [0, 0.385],
      ]),
      48,
    ),
    shellPaint,
  );
  for (const y of [-0.2, 0.155, 0.245]) {
    addTurned(
      shell,
      [
        [0.24, y - 0.008],
        [0.258, y - 0.006],
        [0.258, y + 0.006],
        [0.24, y + 0.008],
      ],
      brassPaint,
      48,
    );
  }
  shell.add(new THREE.TorusGeometry(0.045, 0.009, 8, 24), brassPaint, radial(FRONT + 90 * DEG, 0, 0.385));
  mesh('shell', shell.build(), shellMaterial, capsule);

  const windows = new Batch();
  const plain: Paint = (_p, out) => {
    out.setRGB(1, 1, 1);
  };
  for (let i = 0; i < 8; i += 1) {
    windows.add(arcBlock(0.24, 0.255, 0.24, 0.05, 4), plain, radial(FRONT + (i / 8) * TAU, 0, 0.2));
  }
  mesh('windows', windows.build(), windowMaterial, capsule);

  // Lives outside the capsule group: hiding a light would recompile shaders.
  const ember = own(new THREE.PointLight(0xffa45c, 0, 1.2, 2));
  ember.name = 'clamps:ember';
  rig.add(ember);

  // --- Signals ------------------------------------------------------------

  const lamps = instanced('lamps', new THREE.SphereGeometry(0.03, 14, 10), lampMaterial, LAMP_COUNT);
  for (let i = 0; i < LAMP_COUNT; i += 1) {
    lamps.setMatrixAt(i, radial(FRONT + (i / LAMP_COUNT) * TAU, 0.868, 0.835));
  }

  // The gauge spans the visible arc and fills from screen left to right.
  const ticks = instanced('ticks', new THREE.BoxGeometry(0.014, 1, 0.026), tickMaterial, WRAP_HOURS);
  for (let i = 0; i < WRAP_HOURS; i += 1) {
    const az = FRONT + (72 - (144 * i) / (WRAP_HOURS - 1)) * DEG;
    const height = (i + 1) % 12 === 0 ? 0.1 : 0.06;
    ticks.setMatrixAt(i, radial(az, 0.977, -0.695).multiply(new THREE.Matrix4().makeScale(1, height, 1)));
  }

  // --- Ice, laser and vapour ----------------------------------------------

  const crystals = instanced(
    'crystals',
    new Batch().add(new THREE.IcosahedronGeometry(1, 0), icePaint).build(),
    iceMaterial,
    CRYSTAL_COUNT,
  );
  crystals.renderOrder = 2;
  const crystalSeeds = Array.from({ length: CRYSTAL_COUNT }, (_, i) => ({
    position: polar(((i + random() * 0.8) / CRYSTAL_COUNT) * TAU, 0.5 + 0.04 * random(), -0.428),
    rotation: new THREE.Quaternion().setFromEuler(
      new THREE.Euler(random() * 0.7 - 0.35, random() * TAU, random() * 0.7 - 0.35),
    ),
    width: 0.012 + 0.012 * random(),
    height: 0.03 + 0.04 * random(),
  }));

  const panels = new Batch();
  const panelPoints = Array.from(
    { length: 12 },
    (_, i) => new THREE.Vector2(GLASS_RADIUS, GLASS_FOOT + (panelHeight * i) / 11),
  );
  for (const slot of SLOTS) {
    // LatheGeometry measures its angle from +Z towards +X.
    const start = Math.PI / 2 - slot - panelHalf;
    panels.add(new THREE.LatheGeometry(panelPoints, 24, start, panelHalf * 2), plain);
  }
  const panelGeometry = panels.build();
  // Per-vertex alpha: frost is thickest near the cold seat.
  const panelPosition = panelGeometry.getAttribute('position');
  const rime: number[] = [];
  const probe = new THREE.Vector3();
  for (let i = 0; i < panelPosition.count; i += 1) {
    probe.fromBufferAttribute(panelPosition, i);
    const low = 1 - smoothstep(GLASS_FOOT, 0.35, probe.y);
    rime.push(1, 1, 1, clamp01(0.34 + 0.5 * low + 0.16 * wear(probe)));
  }
  panelGeometry.setAttribute('color', new THREE.Float32BufferAttribute(rime, 4));
  // Far panels show their inner side and are drawn before the contents; near
  // panels show their outer side and are drawn last.
  mesh('glass-far', panelGeometry, farGlassMaterial).renderOrder = 1;
  mesh('glass-near', panelGeometry, nearGlassMaterial).renderOrder = 5;

  const gridBatch = new Batch();
  for (let i = -4; i <= 4; i += 1) {
    const offset = i * 0.11;
    const length = 2 * Math.sqrt(0.25 - offset * offset);
    gridBatch.add(new THREE.BoxGeometry(length, 0.005, 0.006).translate(0, 0, offset), plain);
    gridBatch.add(new THREE.BoxGeometry(0.006, 0.005, length).translate(offset, 0, 0), plain);
  }
  const grid = mesh('laser-grid', gridBatch.build(), gridMaterial);
  grid.renderOrder = 3;

  const puffGeometry = new THREE.IcosahedronGeometry(1, 2);
  const puffFade = new THREE.InstancedBufferAttribute(new Float32Array(PUFF_COUNT), 1);
  puffFade.setUsage(THREE.DynamicDrawUsage);
  puffGeometry.setAttribute('aFade', puffFade);
  const puffs = instanced('vapour', puffGeometry, vapourMaterial, PUFF_COUNT);
  puffs.renderOrder = 4;
  const puffSeeds = Array.from({ length: PUFF_COUNT }, (_, i) => ({
    az: random() * TAU,
    // Three loose clusters, so the vent breathes instead of streaming.
    offset: (i % 3) / 3 + 0.16 * random(),
    spread: 0.55 + 0.45 * random(),
    rise: 0.45 + 0.55 * random(),
    size: 0.6 + 0.4 * random(),
  }));

  const moving = [sleeves, rods, pads, collars, crystals, puffs];
  for (const part of moving) part.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  // --- Posing -------------------------------------------------------------

  const matrix = new THREE.Matrix4();
  const local = new THREE.Matrix4();
  const point = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const upright = new THREE.Quaternion();
  const color = new THREE.Color();
  const amber = new THREE.Color(0xffb45a);

  const committed = (part: THREE.InstancedMesh): void => {
    part.instanceMatrix.needsUpdate = true;
    // Three caches these; clearing them makes raycasts and bounds recompute.
    part.boundingBox = null;
    part.boundingSphere = null;
  };

  function apply(pose: Pose, phase: ClampPhase, time: number, burst: number): void {
    const closure = smoothstep(0, CONTACT, pose.lock);
    const twist = smoothstep(CONTACT, 1, pose.lock);

    jawFrames.forEach(({ frame, slack }, i) => {
      const slide = TRAVEL * (1 - closure * (1 - pose.slack * slack));
      // The sleeve covers half the distance, as in a real two-stage ram.
      sleeves.setMatrixAt(i, matrix.copy(frame).multiply(local.makeTranslation(slide / 2, 0, 0)));
      matrix.copy(frame).multiply(local.makeTranslation(slide, 0, 0));
      rods.setMatrixAt(i, matrix);
      pads.setMatrixAt(i, matrix);
      collars.setMatrixAt(i, matrix.copy(frame).multiply(local.makeRotationX((twist * Math.PI) / 3)));
    });
    committed(sleeves);
    committed(rods);
    committed(pads);
    committed(collars);

    capsule.visible = phase !== 'lost';
    // Tied to closure so the capsule never slides against gripping jaws.
    capsule.position.y = pose.lift * (1 - closure) * (1 + 0.2 * Math.sin(loop(time, 5)));
    const warmth = pose.glow * (0.92 + 0.08 * Math.sin(loop(time, 6)));
    windowMaterial.color.copy(amber).multiplyScalar(0.2 + 0.8 * warmth);
    ember.position.y = capsule.position.y + 0.12;
    ember.intensity = 0.18 * warmth;

    const signal = SIGNALS[phase];
    for (let i = 0; i < LAMP_COUNT; i += 1) {
      lamps.setColorAt(i, color.copy(UNLIT).lerp(signal, clamp01(lampLevel(phase, i, time))));
    }
    if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;

    const hours = pose.lock * (1 - pose.slack) * WRAP_HOURS;
    for (let i = 0; i < WRAP_HOURS; i += 1) {
      ticks.setColorAt(i, color.copy(UNLIT).lerp(signal, clamp01(hours - i)));
    }
    if (ticks.instanceColor) ticks.instanceColor.needsUpdate = true;

    farGlassMaterial.opacity = 0.2 + 0.4 * pose.frost;
    nearGlassMaterial.opacity = 0.14 + 0.32 * pose.frost;
    crystalSeeds.forEach((crystal, i) => {
      const growth = 0.05 + 0.95 * pose.frost;
      scale.set(crystal.width * growth, crystal.height * growth, crystal.width * growth);
      crystals.setMatrixAt(i, matrix.compose(crystal.position, crystal.rotation, scale));
    });
    committed(crystals);

    grid.visible = pose.grid > 0.001;
    if (grid.visible) {
      gridMaterial.opacity = 0.6 * pose.grid;
      grid.position.y = 0.3 * Math.sin(loop(time, 7) + 0.7);
      grid.rotation.set(0.1 * Math.sin(loop(time, 11)), loop(time, 26), 0);
    }

    puffs.visible = pose.vent > 0.001;
    if (puffs.visible) {
      vapourOpacity.value = 0.3 * pose.vent * (1 + 0.8 * burst);
      puffSeeds.forEach((puff, i) => {
        const age = fract(time / 4.2 + puff.offset);
        const r = 0.48 + 0.34 * puff.spread * age;
        point.set(r * Math.cos(puff.az), -0.4 + 0.52 * puff.rise * age, r * Math.sin(puff.az));
        scale.setScalar(puff.size * (0.05 + 0.11 * age) * (1 + 0.35 * burst));
        puffs.setMatrixAt(i, matrix.compose(point, upright, scale));
        // Zero at both ends of life: recycling a puff is never visible.
        puffFade.setX(i, Math.max(0, Math.sin(age * Math.PI)));
      });
      puffFade.needsUpdate = true;
      committed(puffs);
    }
  }

  // --- Clock --------------------------------------------------------------

  const shown: Pose = poseFor('available', 0);
  const origin: Pose = { ...shown };
  let previousPhase: ClampPhase | null = null;
  let previousTime = 0;
  /** Start of the running transition, or null once the pose is settled. */
  let transitionStart: number | null = null;
  let disposed = false;

  apply(shown, 'available', 0, 0);

  return {
    root,

    sample(seconds, phase, progress, reduced) {
      if (disposed) return;
      const now = Number.isFinite(seconds) ? seconds : 0;
      const target = poseFor(phase, clamp01(progress));

      // Transitions are a closed form of elapsed time, never an integration,
      // so a jump forward lands on the settled pose and a jump back snaps.
      if (reduced || previousPhase === null) {
        transitionStart = null;
      } else if (phase !== previousPhase) {
        transitionStart = now >= previousTime ? now : null;
        Object.assign(origin, shown);
      } else if (
        transitionStart !== null &&
        (now < transitionStart || now - transitionStart >= TRANSITION_SECONDS)
      ) {
        transitionStart = null;
      }

      const elapsed = transitionStart === null ? 1 : (now - transitionStart) / TRANSITION_SECONDS;
      const blend = smoothstep(0, 1, elapsed);
      for (const key of POSE_KEYS) {
        shown[key] =
          transitionStart === null ? target[key] : origin[key] + (target[key] - origin[key]) * blend;
      }
      const burst =
        transitionStart !== null && phase === 'released' ? Math.sin(clamp01(elapsed) * Math.PI) : 0;

      apply(shown, phase, reduced ? 0 : now, burst);
      previousPhase = phase;
      previousTime = now;
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      // Emptied first: a later render cannot upload the buffers again.
      root.clear();
      for (const resource of resources) resource.dispose();
      resources.clear();
    },
  };
}
