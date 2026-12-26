/** @spec docs/BACKLOG.md#O2-20 | docs/FLIGHT.md §18 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §5 | docs/DESIGN_SYSTEM_APP.md §14.35 | docs/DAT.md §14.17 | docs/MANUAL_PLAN.md §10.14 | docs/AUDIO_PLAN.md §10 */
/**
 * Starfall: a star implodes, surges once, and leaves an expanding supernova remnant.
 *
 * Every visible quantity is a pure function of the absolute time given to `tick`, so the
 * effect can be paused, scrubbed or rewound. Distances are in radii of the vanished star.
 *
 * Six draw calls, all premultiplied-alpha, all centred on the root. Three.js therefore gives
 * them equal depth and falls back to creation order, which is the compositing order wanted
 * here: core, volume, inner veil, outer veil, ejecta, glow.
 */
import * as T from 'three';

export type StarfallTint = 'hot' | 'gas' | 'cold';

export interface Starfall {
  readonly root: T.Group;
  /** Poses the effect at `elapsed` seconds. True while alive, false from 4.8 s onwards. */
  readonly tick: (elapsed: number) => boolean;
  /** Releases every GPU resource. Safe to call more than once. */
  readonly dispose: () => void;
}

export const STARFALL_SECONDS = 4.8;

const LAUNCH = 1.1; // the shock leaves the collapsed core
const REACH = 3; // radius of the sphere that contains every layer at all times
const SHOCK_START = 0.52;
const SHOCK_END = 2.36; // mean front; the corrugated crests reach about 2.6
const EJECTA = 1300;
const NOISE_SIZE = 32;

type Rgb = readonly [number, number, number];
interface Palette {
  readonly ember: Rgb;
  readonly rose: Rgb;
  readonly wisp: Rgb;
  readonly dust: Rgb;
  readonly flash: Rgb;
}

/** Linear-light colours. Every tint cools from amber to blue; only the balance changes. */
const PALETTES: Readonly<Record<StarfallTint, Palette>> = {
  hot: {
    ember: [1.0, 0.36, 0.07],
    rose: [0.8, 0.27, 0.24],
    wisp: [0.16, 0.42, 1.0],
    dust: [0.42, 0.17, 0.07],
    flash: [1.0, 0.86, 0.66],
  },
  gas: {
    ember: [1.0, 0.42, 0.12],
    rose: [0.85, 0.2, 0.34],
    wisp: [0.1, 0.62, 0.82],
    dust: [0.36, 0.17, 0.1],
    flash: [1.0, 0.9, 0.78],
  },
  cold: {
    ember: [0.92, 0.44, 0.18],
    rose: [0.46, 0.34, 0.62],
    wisp: [0.22, 0.5, 1.0],
    dust: [0.28, 0.17, 0.13],
    flash: [0.86, 0.92, 1.0],
  },
};

const COMMON = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uNoise;
uniform vec3 uSeed, uEmber, uRose, uWisp, uDust, uFlash;
uniform float uTime, uCore, uShell, uHeat, uSurge, uShock, uGrow, uGlow, uCool, uFade;
const mat3 ROT = mat3(0.0, 0.8, 0.6, -0.8, 0.36, -0.48, -0.6, -0.48, 0.64);

// Four independent channels of value noise, C2-continuous, for one filtered fetch.
vec4 cloud(vec3 p) {
  vec3 i = floor(p);
  vec3 f = p - i;
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return textureLod(uNoise, (i + f + 0.5) / ${NOISE_SIZE.toFixed(1)}, 0.0);
}

// Rounded domes separated by soft creases: the cauliflower profile.
float puff(float n) {
  float x = 2.0 * n - 1.0;
  return sqrt(x * x + 0.008);
}

// Relative radius of the blast front along d. The volume and the veils share it.
float crust(vec3 d, float shift) {
  vec4 a = cloud(d * 2.1 + uSeed + shift);
  vec4 b = cloud(ROT * d * 4.7 + uSeed.yzx + shift);
  return 1.0 + uGrow * (0.2 * puff(a.r) + 0.09 * puff(b.g) + 0.1 * (a.b - 0.5) - 0.13);
}
`;

const OUTPUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

const EYE = /* glsl */ `
vec3 toEye(vec4 mv) {
  return isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(-mv.xyz);
}
`;

const CORE_VERTEX = /* glsl */ `
${COMMON}${EYE}
varying vec3 vN, vV, vD;
void main() {
  vec3 d = normalize(position);
  float buckle = uHeat * 0.09 * (cloud(d * 3.0 + uSeed).g - 0.5);
  vec4 mv = modelViewMatrix * vec4(d * uCore * (1.0 + buckle), 1.0);
  vD = d;
  vN = normalMatrix * d;
  vV = toEye(mv);
  gl_Position = projectionMatrix * mv;
}
`;

const CORE_FRAGMENT = /* glsl */ `
${COMMON}
varying vec3 vN, vV, vD;
void main() {
  float mu = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);
  vec4 a = cloud(vD * 7.0 + uSeed + vec3(0.0, uTime * 0.25, 0.0));
  vec4 b = cloud(ROT * vD * 17.0 + (a.xyz - 0.5) * 1.8);
  vec4 m = cloud(vD * 2.2 + uSeed.zyx);
  float granule = mix(0.66, 1.28, smoothstep(0.2, 0.8, 0.62 * a.r + 0.38 * b.r));
  float spots = 1.0 - 0.55 * smoothstep(0.68, 0.86, m.r * 0.8 + a.g * 0.2);
  float limb = 0.36 + 0.64 * pow(mu, 0.55);
  vec3 orange = mix(vec3(0.92, 0.15, 0.018), vec3(1.0, 0.38, 0.075), clamp(mu * granule, 0.0, 1.0));
  vec3 color = mix(orange * granule * spots * 1.6, uFlash * mix(1.0, granule, 0.35) * 4.2, uHeat);
  // The photosphere turns transparent in patches rather than fading as one disc.
  float opacity = smoothstep(0.0, 0.5, uShell * 1.5 - (m.g * 0.6 + a.b * 0.4));
  opacity *= smoothstep(0.0, 0.1, mu);
  gl_FragColor = vec4(color * limb * opacity, opacity);
  ${OUTPUT}
}
`;

const VOLUME_VERTEX = /* glsl */ `
${COMMON}
varying vec3 vFrom, vRay;
void main() {
  mat4 inv = inverse(modelViewMatrix);
  vFrom = position * 1.19; // slightly outside the marched sphere, in units of the shock radius
  vRay = isOrthographic ? -inv[2].xyz : vFrom - inv[3].xyz / uShock;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vFrom * uShock, 1.0);
}
`;

const VOLUME_FRAGMENT = /* glsl */ `
${COMMON}
#define STEPS 36
const float OUTER = 1.16;
const float INNER = 0.34;
varying vec3 vFrom, vRay;
void main() {
  vec3 rd = normalize(vRay);
  float b = dot(vFrom, rd);
  float base = b * b - dot(vFrom, vFrom);
  float outer = base + OUTER * OUTER;
  if (outer <= 0.0) discard;
  // The evacuated cavity holds nothing: jump over it and spend every step inside the shell.
  float inner = base + INNER * INNER;
  float gap = inner > 0.0 ? 2.0 * sqrt(inner) : 0.0;
  float gate = -b - 0.5 * gap;
  float start = -b - sqrt(outer);
  float dt = (2.0 * sqrt(outer) - gap) / float(STEPS);
  // Fixed screen-space dither: hides banding and never flickers.
  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 light = vec3(0.0);
  vec3 clear = vec3(1.0);

  for (int i = 0; i < STEPS; i++) {
    float t = start + (float(i) + dither) * dt;
    if (gap > 0.0 && t > gate) t += gap;
    vec3 q = vFrom + rd * t;
    float r = max(length(q), 1e-3);
    vec3 d = q / r;
    float x = r / crust(d, 0.0);
    float shell = smoothstep(0.36, 0.8, x) * (1.0 - smoothstep(0.92, 1.0, x));
    if (shell < 0.004) continue;

    // Transverse frequency exceeds the radial one: fingers stretch outwards.
    vec4 w = cloud(ROT * q * 3.1 + uSeed.zxy);
    vec3 k = d * (3.2 + 3.6 * r) + (w.xyz - 0.5) * 2.6 + uSeed;
    vec4 f = cloud(k);
    vec4 g = cloud(ROT * k * 2.3);
    float ridge = pow(1.0 - abs(2.0 * f.r - 1.0), 4.0);
    float fine = 1.0 - abs(2.0 * g.r - 1.0);
    float gas = shell * (0.05 + 1.5 * ridge * (0.3 + 0.7 * fine * fine) + 0.22 * g.b * g.b * w.r);
    float clump = smoothstep(0.3, 0.7, w.a);
    float dust = shell * clump * smoothstep(0.54, 0.86, f.g * 0.66 + g.g * 0.34);

    // Knots nearer the centre cast radial shadows on the matter behind them.
    float blocker = smoothstep(0.52, 0.84, cloud(k - d * 0.6).g) * clump;
    float lit = exp(-2.6 * blocker) / (0.25 + r * r);

    float cool = clamp(smoothstep(0.6, 1.0, x + (w.b - 0.5) * 0.4) * 0.75 + uCool * 0.35, 0.0, 1.0);
    vec3 hue = mix(mix(uEmber, uRose, smoothstep(0.05, 0.5, cool)), uWisp, smoothstep(0.45, 0.95, cool));
    vec3 emission = hue * gas * uGlow * (0.55 + 0.45 * lit)
      + uDust * dust * lit * (0.5 * uGlow + 2.5 * uSurge);
    light += clear * emission * dt;
    // Dust removes blue first, so the far side reddens through it.
    clear *= exp(-(gas * 0.5 + dust * vec3(5.0, 7.5, 11.0)) * dt);
    if (clear.r < 0.03) break;
  }
  // Light and opacity share one envelope to ease in the illuminated dust.
  float presence = smoothstep(0.0, 1.6, uGlow) * uFade;
  gl_FragColor = vec4(light, 1.0 - clear.g) * presence;
  ${OUTPUT}
}
`;

const VEIL_VERTEX = /* glsl */ `
${COMMON}${EYE}
uniform float uLayer, uFold, uShift;
varying vec3 vN, vV, vD;
vec3 surface(vec3 d) {
  return d * uLayer * (1.0 + (crust(d, uShift) - 1.0) * uFold);
}
void main() {
  vec3 d = normalize(position);
  vec3 u = normalize(cross(d, abs(d.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 v = cross(d, u);
  vec3 p = surface(d);
  vec3 n = cross(surface(normalize(d + u * 0.035)) - p, surface(normalize(d + v * 0.035)) - p);
  vec4 mv = modelViewMatrix * vec4(p * uShock, 1.0);
  vD = d;
  vN = normalMatrix * normalize(n);
  vV = toEye(mv);
  gl_Position = projectionMatrix * mv;
}
`;

const VEIL_FRAGMENT = /* glsl */ `
${COMMON}
uniform float uShift, uGain, uTone;
varying vec3 vN, vV, vD;
void main() {
  // A thin sheet brightens as 1/cos: each fold seen edge-on becomes a filament. The feather
  // removes the hard mesh outline that would otherwise read as a drawn ring.
  float facing = abs(dot(normalize(vN), normalize(vV)));
  float path = smoothstep(0.0, 0.2, facing) / (facing + 0.1);
  float column = 0.3 * path * path;
  vec4 broad = cloud(vD * 1.5 + uSeed.yxz + uShift);
  vec4 w = cloud(ROT * vD * 3.4 + uSeed + uShift);
  vec3 k = vD * 8.5 + (w.xyz - 0.5) * 3.2 + uShift;
  vec4 f = cloud(k);
  vec4 g = cloud(ROT * k * 2.4);
  float thread = pow(1.0 - abs(2.0 * f.r - 1.0), 5.0) * (0.3 + 0.7 * g.g);
  float sheet = mix(0.04, 1.0, smoothstep(0.34, 0.72, broad.r * 0.7 + w.a * 0.3));
  float glow = column * sheet * (0.12 + 1.1 * thread + 0.25 * g.b * g.b);
  float cool = clamp(uTone + (broad.g - 0.5) * 0.9 + (w.g - 0.5) * 0.4 + uCool * 0.3, 0.0, 1.0);
  vec3 hue = mix(mix(uEmber, uRose, smoothstep(0.0, 0.5, cool)), uWisp, smoothstep(0.4, 0.9, cool));
  gl_FragColor = vec4(hue * glow * uGlow * uGain * uFade, 0.0);
  ${OUTPUT}
}
`;

const EJECTA_VERTEX = /* glsl */ `
${COMMON}
attribute vec3 aOrigin, aVelocity, aKnot; // aKnot: size, heat, launch delay
varying vec2 vP;
varying vec3 vColor;
// Ballistic flight: launch velocity, then only the weak pull of the remaining mass.
vec3 flight(float s) {
  return aOrigin + aVelocity * s - normalize(aOrigin) * 0.008 * s * s;
}
void main() {
  float s = max(uTime - ${LAUNCH.toFixed(3)} - aKnot.z, 0.0);
  vec4 head = modelViewMatrix * vec4(flight(s), 1.0);
  vec4 tail = modelViewMatrix * vec4(flight(max(s - 0.12 - 0.2 * aKnot.y, 0.0)), 1.0);
  vec2 along = head.xy - tail.xy;
  float reach = length(along);
  along = reach > 1e-5 ? along / reach : vec2(1.0, 0.0);
  float size = aKnot.x * length(modelViewMatrix[0].xyz);
  vec4 mv = mix(tail, head, position.x * 0.5 + 0.5);
  mv.xy += (along * position.x + vec2(-along.y, along.x) * position.y) * size;
  vP = position.xy;
  vec3 warm = mix(uFlash * 2.4, uEmber * 1.5, smoothstep(0.0, 1.3, s));
  float blue = smoothstep(0.5, 1.0, aKnot.y) * smoothstep(0.8, 3.0, s);
  vColor = mix(warm, uWisp * 1.2, blue) * smoothstep(0.0, 0.45, s) * (0.4 + 0.6 * aKnot.y) * uFade;
  gl_Position = projectionMatrix * mv;
}
`;

const EJECTA_FRAGMENT = /* glsl */ `
varying vec2 vP;
varying vec3 vColor;
void main() {
  float a = vP.x * 0.5 + 0.5;
  float y = vP.y / mix(0.3, 1.0, a);
  float shape = exp(-4.0 * y * y) * (1.0 - vP.y * vP.y) * a * a * (1.0 - smoothstep(0.6, 1.0, vP.x));
  gl_FragColor = vec4(vColor * shape * 1.6, 0.0);
  ${OUTPUT}
}
`;

const GLOW_VERTEX = /* glsl */ `
varying vec2 vP;
void main() {
  vP = position.xy * ${REACH.toFixed(1)};
  vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  mv.xy += vP * length(modelViewMatrix[0].xyz);
  gl_Position = projectionMatrix * mv;
}
`;

const GLOW_FRAGMENT = /* glsl */ `
${COMMON}
varying vec2 vP;
void main() {
  float r = length(vP);
  float edge = max(0.0, 1.0 - r * r / ${(REACH * REACH).toFixed(1)});
  vec4 n = cloud(vec3(vP / max(r, 1e-4) * 1.9, r * 0.6) + uSeed);
  float ray = mix(1.0, 0.7 + 0.6 * n.r, smoothstep(0.0, 0.8, r));
  float outside = smoothstep(uCore * 0.72, uCore * 1.05, r);
  float corona = 0.42 * uShell * outside * ray * exp(-max(r - uCore, 0.0) * 3.4);
  float surge = uSurge * (1.5 * exp(-r * r * 1.7) + 0.42 * ray * exp(-r * 1.35));
  // What is left of the core: a hot point inside a faint nebula.
  float ember = uCool * (1.4 * exp(-r * r * 700.0) + 0.1 * exp(-r * r * 9.0));
  vec3 color = vec3(1.0, 0.34, 0.07) * corona
    + mix(uFlash, uEmber, smoothstep(0.3, 2.2, r)) * surge
    + mix(uFlash, uWisp, 0.35) * ember;
  gl_FragColor = vec4(color * edge * edge * uFade, 0.0);
  ${OUTPUT}
}
`;

/** Mulberry32. The fractional part is mixed in so that 0.1 and 0.2 are distinct seeds. */
function randomSource(seed: number): () => number {
  let state = (Math.floor(seed) ^ Math.floor((seed % 1) * 0x100000000)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let n = Math.imul(state ^ (state >>> 15), state | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 0x100000000;
  };
}

function randomDirection(out: T.Vector3, random: () => number): T.Vector3 {
  const y = random() * 2 - 1;
  const angle = random() * Math.PI * 2;
  const ring = Math.sqrt(1 - y * y);
  return out.set(ring * Math.cos(angle), y, ring * Math.sin(angle));
}

/** A tiling random lattice; the GPU's trilinear filter turns it into value noise. */
function noiseTexture(random: () => number): T.Data3DTexture {
  const data = new Uint8Array(NOISE_SIZE ** 3 * 4);
  for (let i = 0; i < data.length; i++) data[i] = Math.floor(random() * 256);
  const texture = new T.Data3DTexture(data, NOISE_SIZE, NOISE_SIZE, NOISE_SIZE);
  texture.format = T.RGBAFormat;
  texture.type = T.UnsignedByteType;
  texture.minFilter = T.LinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.wrapS = T.RepeatWrapping;
  texture.wrapT = T.RepeatWrapping;
  texture.wrapR = T.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

/** Instanced streaks, grouped around a few directions because real explosions are lopsided. */
function ejectaGeometry(random: () => number): T.InstancedBufferGeometry {
  const origins = new Float32Array(EJECTA * 3);
  const velocities = new Float32Array(EJECTA * 3);
  const knots = new Float32Array(EJECTA * 3);
  const clumps = Array.from({ length: 12 }, () => randomDirection(new T.Vector3(), random));
  const direction = new T.Vector3();
  const velocity = new T.Vector3();
  const drift = new T.Vector3();
  for (let i = 0; i < EJECTA; i++) {
    randomDirection(direction, random);
    const clump = clumps[Math.floor(random() * clumps.length)];
    if (clump && random() < 0.62) {
      direction
        .multiplyScalar(0.16 + 0.3 * random())
        .add(clump)
        .normalize();
    }
    const speed = 0.16 + 0.44 * random() ** 1.7;
    velocity.copy(direction).multiplyScalar(speed);
    velocity.addScaledVector(randomDirection(drift, random), 0.03);
    velocity.toArray(velocities, i * 3);
    direction.multiplyScalar(0.3 + 0.2 * random()).toArray(origins, i * 3);
    knots[i * 3] = 0.017 + 0.028 * random() ** 5;
    knots[i * 3 + 1] = random();
    knots[i * 3 + 2] = 0.3 * random();
  }
  const geometry = new T.InstancedBufferGeometry();
  const corners = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]);
  geometry.setAttribute('position', new T.BufferAttribute(corners, 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('aOrigin', new T.InstancedBufferAttribute(origins, 3));
  geometry.setAttribute('aVelocity', new T.InstancedBufferAttribute(velocities, 3));
  geometry.setAttribute('aKnot', new T.InstancedBufferAttribute(knots, 3));
  geometry.instanceCount = EJECTA;
  return geometry;
}

const ignoreRaycast = (): void => undefined;
const ramp = T.MathUtils.smoothstep;

/** Decelerating blast wave, Sedov-like but with a finite launch speed. `s` runs from 0 to 1. */
function shockRadius(s: number): number {
  const progress = ((s + 0.06) ** 0.6 - 0.06 ** 0.6) / (1.06 ** 0.6 - 0.06 ** 0.6);
  return SHOCK_START + (SHOCK_END - SHOCK_START) * progress;
}

export function starfall(seed: number, tint: StarfallTint): Starfall {
  const random = randomSource(seed);
  const palette = PALETTES[tint];
  const noise = noiseTexture(random);
  const root = new T.Group();
  root.name = 'starfall';

  // Materials reference these same holders, so one write per tick updates every layer.
  const shared = {
    uNoise: { value: noise },
    uSeed: { value: new T.Vector3(random(), random(), random()).multiplyScalar(NOISE_SIZE) },
    uEmber: { value: new T.Color(...palette.ember) },
    uRose: { value: new T.Color(...palette.rose) },
    uWisp: { value: new T.Color(...palette.wisp) },
    uDust: { value: new T.Color(...palette.dust) },
    uFlash: { value: new T.Color(...palette.flash) },
    uTime: { value: 0 },
    uCore: { value: 1 },
    uShell: { value: 1 },
    uHeat: { value: 0 },
    uSurge: { value: 0 },
    uShock: { value: SHOCK_START },
    uGrow: { value: 0 },
    uGlow: { value: 0 },
    uCool: { value: 0 },
    uFade: { value: 1 },
  };

  const geometries = new Set<T.BufferGeometry>();
  const materials: T.ShaderMaterial[] = [];
  const addLayer = (
    name: string,
    geometry: T.BufferGeometry,
    vertexShader: string,
    fragmentShader: string,
    side: T.Side = T.FrontSide,
    own: Record<string, T.IUniform<number>> = {},
  ): T.Mesh => {
    // The shaders move the vertices, so the culling bounds must be stated explicitly.
    geometry.boundingSphere = new T.Sphere(new T.Vector3(), REACH);
    const material = new T.ShaderMaterial({
      name: `starfall-${name}`,
      uniforms: { ...shared, ...own },
      vertexShader,
      fragmentShader,
      side,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
    });
    const mesh = new T.Mesh(geometry, material);
    mesh.name = name;
    mesh.matrixAutoUpdate = false;
    mesh.raycast = ignoreRaycast; // decoration must never intercept a selection
    geometries.add(geometry);
    materials.push(material);
    root.add(mesh);
    return mesh;
  };

  const veilGeometry = new T.SphereGeometry(1, 96, 56);
  const core = addLayer('core', new T.SphereGeometry(1, 64, 40), CORE_VERTEX, CORE_FRAGMENT);
  const remnant = [
    addLayer('volume', new T.IcosahedronGeometry(1, 5), VOLUME_VERTEX, VOLUME_FRAGMENT),
    addLayer('inner-veil', veilGeometry, VEIL_VERTEX, VEIL_FRAGMENT, T.DoubleSide, {
      uLayer: { value: 0.8 },
      uFold: { value: 1.5 },
      uShift: { value: 11.3 },
      uGain: { value: 0.34 },
      uTone: { value: 0.12 },
    }),
    addLayer('outer-veil', veilGeometry, VEIL_VERTEX, VEIL_FRAGMENT, T.DoubleSide, {
      uLayer: { value: 1 },
      uFold: { value: 1 },
      uShift: { value: 0 },
      uGain: { value: 0.44 },
      uTone: { value: 0.62 },
    }),
    addLayer('ejecta', ejectaGeometry(random), EJECTA_VERTEX, EJECTA_FRAGMENT, T.DoubleSide),
  ];
  addLayer('glow', new T.PlaneGeometry(2, 2), GLOW_VERTEX, GLOW_FRAGMENT);

  let disposed = false;

  const tick = (elapsed: number): boolean => {
    const t = elapsed > 0 ? elapsed : 0; // negative times and NaN hold the first frame
    const alive = !disposed && t < STARFALL_SECONDS;
    root.visible = alive;
    if (!alive) return false;

    const s = Math.max(0, t - LAUNCH);
    shared.uTime.value = t;
    shared.uCore.value = 1 - 0.42 * ramp(t, 0.05, LAUNCH) + 0.75 * ramp(t, LAUNCH, 2.3);
    shared.uShell.value = 1 - ramp(t, 1.3, 2.3);
    shared.uHeat.value = ramp(t, 0.35, 1.5);
    // One hump, a full second to rise and longer to fall: a swell of light, never a strobe.
    shared.uSurge.value = ramp(t, 0.55, 1.55) * (1 - ramp(t, 1.55, 3.1));
    shared.uShock.value = shockRadius(s / (STARFALL_SECONDS - LAUNCH));
    shared.uGrow.value = 0.35 + 0.65 * ramp(s, 0, 2.2);
    shared.uGlow.value = ramp(s, 0, 0.9) * (1.5 + 4.2 * Math.exp(-1.1 * s));
    shared.uCool.value = ramp(s, 0.6, 3.4);
    shared.uFade.value = 1 - ramp(t, 3.3, STARFALL_SECONDS);

    core.visible = shared.uShell.value > 0;
    for (let i = 0; i < remnant.length; i++) {
      const mesh = remnant[i];
      if (mesh) mesh.visible = s > 0;
    }
    return true;
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    root.visible = false;
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    noise.dispose();
  };

  tick(0);
  return { root, tick, dispose };
}
