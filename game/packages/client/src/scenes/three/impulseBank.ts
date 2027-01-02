/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
// impulseBank.ts (three r154+)
import * as T from 'three';

const TAU = Math.PI * 2;
const CLUSTERS = 8;
const JETS_PER_CLUSTER = 7;
const JETS = CLUSTERS * JETS_PER_CLUSTER;
const RING_RADIUS = 2.45;
const EXIT_Y = -0.75;
/** Jet spacing in a cluster. sqrt((PITCH + plume radius)^2 + MAX_LENGTH^2) < 1.25 keeps tips above y = -2. */
const PITCH = 0.2;
const MAX_LENGTH = 1.2;
/** Slopes (tangents), not radians. */
const SPLAY = 0.12;
const VECTORING = 0.22;
/** Seconds. Every animated phase completes whole cycles in this span, so wrapping is seamless. */
const LOOP = 32;
/** Shock cell centres as fractions of plume length. */
const CELLS: readonly number[] = [0.13, 0.29, 0.435, 0.565, 0.68];

type Profile = readonly (readonly [radius: number, y: number])[];

interface Jet {
  readonly ox: number;
  readonly oz: number;
  readonly delay: number;
  readonly threshold: number;
  readonly phase: number;
  readonly trim: number;
  readonly cycles: number;
}

interface Cluster {
  readonly cos: number;
  readonly sin: number;
  readonly jets: readonly Jet[];
}

const VERTEX = /* glsl */ `
attribute vec4 aFire; // power, strike flash, phase, plume length
uniform float uTime;
varying vec3 vP;
varying vec3 vN;
varying vec3 vV;
varying vec4 vFire;

void main() {
  vec3 p = position;
  vP = p;
  vFire = aFire;

#if LAYER == 4
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float unit = length(modelViewMatrix[0].xyz);
  mv.xy += p.xy * unit * (0.15 + 0.09 * aFire.x);
  mv.z += 0.08 * unit;
  vN = vec3(0.0, 0.0, 1.0);
  vV = vN;
#else
  #if LAYER != 0
    float k = clamp(-p.y, 0.0, 1.0);
    float swing = 6.2831853 * (uTime * 2.0 + aFire.z - k * 1.5);
    p.xz += 0.012 * k * k * vec2(sin(swing), cos(swing));
  #endif
  mat3 im = mat3(instanceMatrix);
  vec3 s2 = max(vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2])), vec3(1e-6));
  vN = normalMatrix * (im * (normal / s2));
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
  vV = -mv.xyz;
#endif

  gl_Position = projectionMatrix * mv;
}
`;

const FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uHeat;
varying vec3 vP;
varying vec3 vN;
varying vec3 vV;
varying vec4 vFire;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

// Value noise, periodic in both axes: no angular seam, no time-wrap seam.
float flow(vec2 p, float around) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 m = vec2(around, 16.0);
  float a = hash(mod(i, m));
  float b = hash(mod(i + vec2(1.0, 0.0), m));
  float c = hash(mod(i + vec2(0.0, 1.0), m));
  float d = hash(mod(i + vec2(1.0, 1.0), m));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

void main() {
  const vec3 white = vec3(0.90, 0.97, 1.0);
  const vec3 ice = vec3(0.34, 0.78, 1.0);
  const vec3 deep = vec3(0.08, 0.28, 1.0);
  const vec3 violet = vec3(0.25, 0.15, 0.95);

  float power = vFire.x;
  float strike = vFire.y;
  vec3 col = vec3(0.0);

#if LAYER == 4
  // Compact ionisation halo at the nozzle lip.
  float g = pow(max(0.0, 1.0 - length(vP.xy)), 3.0);
  col = mix(deep, ice, g) * g * (0.5 * power + 1.1 * strike);
#elif LAYER == 0
  // Bell liner, brightest at the throat.
  float h = clamp(vP.y / 0.145, 0.0, 1.0);
  col = mix(deep, white, h * h) * (0.3 + 1.5 * h) * (power + strike);
#else
  float k = clamp(-vP.y, 0.0, 1.0);
  float d = k * vFire.w;
  float facing = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);
  float ang = atan(vP.z, vP.x + 1e-5) / 6.2831853;
  vec2 q = vec2(ang * 6.0 + d * 2.0, d * 7.0 - uTime * 13.0 + vFire.z * 16.0);
  float n = flow(q, 6.0);

  #if LAYER == 1
    // Schlieren: shade the density gradient, not the density, like a knife edge.
    float grad = flow(q + vec2(0.30, 0.45), 6.0) - n;
    float knife = smoothstep(-0.35, 0.45, grad);
    float rim = pow(1.0 - facing, 1.4) * smoothstep(0.0, 0.3, facing);
    float front = pow(0.5 + 0.5 * cos(6.2831853 * (d * 6.3 + grad * 0.35)), 8.0);
    float a = rim * (0.25 + 1.7 * knife) + front * facing * knife * 0.32;
    a *= pow(1.0 - k, 1.2);
    col = mix(ice, violet, smoothstep(0.05, 0.8, k)) * a * 1.15 * power;
  #elif LAYER == 2
    // White-hot directional core.
    float hot = pow(facing, 1.6) * pow(1.0 - k, 1.1);
    col = mix(ice * 0.8, white, smoothstep(0.15, 0.7, hot));
    col *= hot * (0.8 + 0.4 * n) * (1.9 * power + 1.4 * strike);
  #else
    // Standing shock lobes, which only form at useful chamber pressure.
    col = mix(ice, white, facing) * pow(facing, 1.3) * (1.0 - 0.75 * k);
    col *= (0.85 + 0.3 * n) * 1.5 * power * smoothstep(0.25, 0.7, power);
  #endif
#endif

  col *= uHeat;
  float alpha = min(1.0, max(col.r, max(col.g, col.b)));
  if (alpha < 0.002) discard;
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function createRandom(seed: number): () => number {
  // Hash the full float so fractional seeds stay distinct.
  const bits = new Uint32Array(new Float64Array([Number.isFinite(seed) ? seed + 0 : 0]).buffer);
  let s = (Math.imul(bits[0] ?? 0, 0x9e3779b1) ^ (bits[1] ?? 0)) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Outward-facing walls ascend in y. `hard` splits vertices to give crisp machined edges. */
function revolve(profile: Profile, segments: number, hard: boolean): T.LatheGeometry {
  const last = profile.length - 1;
  const points = profile.flatMap(([r, y], i) => {
    const p = new T.Vector2(r, y);
    return hard && i > 0 && i < last ? [p, p.clone()] : [p];
  });
  return new T.LatheGeometry(points, segments);
}

/** Samples a unit plume from tip (y = -1) to exit (y = 0). */
function plumeProfile(steps: number, radius: (k: number) => number): Profile {
  return Array.from({ length: steps + 1 }, (_, i): readonly [number, number] => {
    const k = 1 - i / steps;
    return [Math.max(0, radius(k)), -k];
  });
}

function cellSwell(k: number): number {
  return CELLS.reduce((sum, c) => sum + Math.exp(-(((k - c) / 0.05) ** 2)), 0) * (1 - k);
}

function lobeProfile(): Profile {
  return [...CELLS].reverse().flatMap((c): Profile => {
    const half = 0.055;
    return [
      [0, -(c + half)],
      [0.036 * (1 - 0.55 * c), -(c - half * 0.2)],
      [0, -(c - half)],
    ];
  });
}

/**
 * Emergency manoeuvring bank for the underside of an orbital city.
 *
 * t: seconds. throttle: 0..1. bearing: radians, +X toward +Z, the direction the city is pushed.
 * still: reduced motion; the pose depends only on seed, throttle and bearing.
 *
 * Throttle and bearing apply immediately, so ease them in the caller. Zero is a hard cut to dark.
 * The collars are lit by the host scene; the plasma is self-luminous.
 */
export function impulseBank(seed: number): {
  root: T.Group;
  tick(t: number, throttle: number, bearing: number, still: boolean): void;
} {
  const random = createRandom(seed);

  const clusters: readonly Cluster[] = Array.from({ length: CLUSTERS }, (_, c) => {
    const angle = (c / CLUSTERS) * TAU;
    const clusterDelay = random() * 0.5;
    const jets = Array.from({ length: JETS_PER_CLUSTER }, (_unused, j): Jet => {
      const pilot = j === 0;
      const a = angle + ((j - 1) / (JETS_PER_CLUSTER - 1)) * TAU;
      return {
        ox: pilot ? 0 : Math.cos(a) * PITCH,
        oz: pilot ? 0 : Math.sin(a) * PITCH,
        delay: clusterDelay + (pilot ? 0 : 0.12 + random() * 0.5),
        threshold: pilot ? 0 : random() * 0.3,
        phase: random(),
        trim: 0.88 + random() * 0.12,
        cycles: 90 + Math.floor(random() * 70),
      };
    });
    return { cos: Math.cos(angle), sin: Math.sin(angle), jets };
  });

  const root = new T.Group();
  root.name = 'impulse-bank';
  const exhaust = new T.Group();
  exhaust.name = 'exhaust';
  exhaust.visible = false;

  // Hardware -----------------------------------------------------------------
  const steel = new T.MeshStandardMaterial({
    name: 'graphite-steel',
    color: 0x2b3036,
    metalness: 0.7,
    roughness: 0.38,
  });

  const rail = new T.Mesh(
    revolve(
      [
        [2.2, -0.2],
        [2.7, -0.2],
        [2.76, -0.15],
        [2.76, -0.1],
        [2.66, -0.05],
        [2.24, -0.05],
        [2.14, -0.1],
        [2.14, -0.15],
        [2.2, -0.2],
      ],
      96,
      true,
    ),
    steel,
  );
  rail.name = 'bus-rail';

  const pods = new T.InstancedMesh(
    revolve(
      [
        [0, 0.3],
        [0.3, 0.3],
        [0.335, 0.33],
        [0.335, 0.39],
        [0.2, 0.45],
        [0.11, 0.47],
        [0.11, 0.62],
        [0, 0.62],
      ],
      40,
      true,
    ),
    steel,
    CLUSTERS,
  );
  pods.name = 'gimbal-pods';

  // Bore, lip, three coil ribs, then the feed neck: one closed profile.
  const collars = new T.InstancedMesh(
    revolve(
      [
        [0, 0.15],
        [0.03, 0.15],
        [0.066, 0],
        [0.076, 0],
        [0.09, 0.012],
        [0.09, 0.05],
        [0.08, 0.058],
        [0.08, 0.085],
        [0.09, 0.093],
        [0.09, 0.125],
        [0.078, 0.135],
        [0.078, 0.165],
        [0.088, 0.173],
        [0.088, 0.2],
        [0.066, 0.23],
        [0.05, 0.34],
        [0, 0.34],
      ],
      24,
      true,
    ),
    steel,
    JETS,
  );
  collars.name = 'collars';

  // Plasma -------------------------------------------------------------------
  const uniforms = { uTime: { value: 0 }, uHeat: { value: 0 } };
  const fire = new T.InstancedBufferAttribute(new Float32Array(JETS * 4), 4);
  fire.setUsage(T.DynamicDrawUsage);

  const plasma = (name: string, layer: 0 | 1 | 2 | 3 | 4, geometry: T.BufferGeometry): T.InstancedMesh => {
    geometry.setAttribute('aFire', fire);
    const material = new T.ShaderMaterial({
      name: `plasma-${name}`,
      defines: { LAYER: layer },
      uniforms, // shared by reference across all layers
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      blending: T.AdditiveBlending,
      premultipliedAlpha: true,
      transparent: true,
      depthWrite: false,
    });
    const mesh = new T.InstancedMesh(geometry, material, JETS);
    mesh.name = name;
    mesh.frustumCulled = false;
    exhaust.add(mesh);
    return mesh;
  };

  const liner = plasma(
    'liner',
    0,
    revolve(
      [
        [0, 0.145],
        [0.028, 0.145],
        [0.063, 0.002],
      ],
      20,
      false,
    ),
  );
  const sheath = plasma(
    'sheath',
    1,
    revolve(
      plumeProfile(
        28,
        (k) => T.MathUtils.lerp(0.066, 0.02, k ** 0.8) * Math.sqrt(1 - k ** 6) * (1 + 0.2 * cellSwell(k)),
      ),
      14,
      false,
    ),
  );
  const core = plasma(
    'core',
    2,
    revolve(
      plumeProfile(24, (k) => 0.046 * (1 - k) ** 0.75 * (1 - 0.2 * cellSwell(k))),
      12,
      false,
    ),
  );
  const lobes = plasma('shock-lobes', 3, revolve(lobeProfile(), 12, false));
  const halo = plasma('halo', 4, new T.PlaneGeometry(2, 2));

  // One hardware pose buffer and one plume pose buffer feed every layer.
  liner.instanceMatrix = collars.instanceMatrix;
  core.instanceMatrix = sheath.instanceMatrix;
  lobes.instanceMatrix = sheath.instanceMatrix;
  halo.instanceMatrix = sheath.instanceMatrix;
  for (const mesh of [pods, collars, sheath]) {
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
  }
  root.add(rail, pods, collars, exhaust);

  // Per-tick scratch ---------------------------------------------------------
  const DOWN = new T.Vector3(0, -1, 0);
  const anchor = new T.Vector3();
  const direction = new T.Vector3();
  const position = new T.Vector3();
  const scale = new T.Vector3();
  const rotation = new T.Quaternion();
  const matrix = new T.Matrix4();

  // NaN: cold, awaiting a start. -Infinity: fully established.
  // Starting at 0 lets a fresh bank ignite from t = 0 without needing a cold tick.
  let litSince = 0;
  let lastTime = 0;

  const tick = (t: number, throttle: number, bearing: number, still: boolean): void => {
    const demand = Number.isFinite(throttle) ? T.MathUtils.clamp(throttle, 0, 1) : 0;
    const heading = Number.isFinite(bearing) ? bearing : 0;
    const hot = demand > 0;
    let clock = 0;
    let age = Infinity;

    if (!hot) {
      litSince = Number.NaN;
    } else if (still) {
      litSince = -Infinity;
    } else {
      const now = Number.isFinite(t) ? t : lastTime;
      lastTime = now;
      if (Number.isNaN(litSince)) litSince = now;
      else if (now < litSince) litSince = -Infinity; // rewound clock: stay lit
      age = now - litSince;
      clock = ((now % LOOP) + LOOP) % LOOP;
    }

    const dx = Math.cos(heading);
    const dz = Math.sin(heading);
    let index = 0;

    clusters.forEach((cluster, c) => {
      // 1 directly behind the direction of travel, 0 directly ahead.
      const rear = 0.5 - 0.5 * (cluster.cos * dx + cluster.sin * dz);
      const gain = 0.3 + 0.7 * rear;
      const vector = VECTORING * rear * demand;

      // Exhaust leans away from travel, so its reaction pushes the city along it.
      direction.set(cluster.cos * SPLAY - dx * vector, -1, cluster.sin * SPLAY - dz * vector).normalize();
      rotation.setFromUnitVectors(DOWN, direction);
      anchor.set(cluster.cos * RING_RADIUS, EXIT_Y, cluster.sin * RING_RADIUS);
      pods.setMatrixAt(c, matrix.compose(anchor, rotation, scale.set(1, 1, 1)));

      for (const jet of cluster.jets) {
        const since = age - jet.delay;
        const gate = T.MathUtils.smoothstep(demand, jet.threshold, jet.threshold + 0.18);
        const rise = T.MathUtils.smoothstep(since, 0, 0.35);
        const power = gate * rise * gain * (0.35 + 0.65 * demand);
        const strike =
          since > 0 ? gate * Math.exp(-since * 9) * T.MathUtils.smoothstep(since, 0, 0.03) : 0;
        const flutter = 1 - 0.0225 * (1 + Math.sin(TAU * ((clock * jet.cycles) / LOOP + jet.phase)));
        const length =
          MAX_LENGTH * (0.22 + 0.78 * power) * T.MathUtils.smoothstep(power, 0, 0.06) * jet.trim * flutter;

        position.set(jet.ox, 0, jet.oz).applyQuaternion(rotation).add(anchor);
        collars.setMatrixAt(index, matrix.compose(position, rotation, scale.set(1, 1, 1)));
        sheath.setMatrixAt(index, matrix.compose(position, rotation, scale.set(1, length, 1)));
        fire.setXYZW(index, power, strike, jet.phase, length);
        index += 1;
      }
    });

    uniforms.uTime.value = clock;
    uniforms.uHeat.value = T.MathUtils.smoothstep(demand, 0, 0.04);
    exhaust.visible = hot;
    pods.instanceMatrix.needsUpdate = true;
    collars.instanceMatrix.needsUpdate = true;
    sheath.instanceMatrix.needsUpdate = true;
    fire.needsUpdate = true;
  };

  tick(0, 0, 0, true);
  litSince = 0; // the construction pose is not an observed shutdown
  return { root, tick };
}
