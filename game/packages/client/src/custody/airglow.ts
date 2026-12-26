/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import * as THREE from 'three';

/**
 * Atmospheric limb shell: one additive draw call around a planet of `radius`.
 *
 * Only the back faces of the shell are drawn, so everything in front of them,
 * planet and models alike, wins the depth test. The Fresnel term is read as a
 * ray impact parameter: for a sphere of radius A, a ray meeting the surface at
 * angle θ passes the centre at distance A·sin θ. That gives the real altitude
 * of the ray above the horizon, under orthographic and perspective cameras.
 */

export type AirglowClimate = 'temperate' | 'cold' | 'hot' | 'poison';

export interface Airglow {
  root: THREE.Group;
  /**
   * Sets the picture for an absolute time. The result depends on the arguments
   * alone, never on earlier calls.
   */
  tick: (seconds: number, climate: AirglowClimate, held: boolean, reduced: boolean) => void;
  dispose: () => void;
}

interface ClimateProfile {
  /** Relative scattering per channel. Earth's Rayleigh ratios for `temperate`. */
  readonly scatter: THREE.Vector3;
  /** Optical depth of a ray grazing the ground. */
  readonly density: number;
  /** Scale height, as a fraction of the shell thickness. */
  readonly scaleHeight: number;
  readonly sunrise: THREE.Vector3;
  readonly auroraLow: THREE.Vector3;
  readonly auroraHigh: THREE.Vector3;
  readonly auroraGain: number;
}

/** Outer shell radius over planet radius. */
const SHELL_RATIO = 1.06;

/**
 * Impact parameters, in planet radii, where the glow starts and reaches full
 * strength. Slightly under 1 so that a tessellated planet, whose silhouette
 * falls just inside its nominal radius, leaves no dark gap.
 */
const INNER_START = 0.975;
const INNER_FULL = 0.99;

/**
 * Aurora loop in seconds. The shader only uses whole multiples of the phase, so
 * the wrap is seamless and epoch-sized times keep their float precision.
 */
const LOOP_SECONDS = 240;
const REST_PHASE = 1.2;
const HELD_GAIN = 0.5;

const WIDTH_SEGMENTS = 96;
const HEIGHT_SEGMENTS = 48;

// All colours are linear, scene-referred values.
const PROFILES: Readonly<Record<AirglowClimate, ClimateProfile>> = {
  temperate: {
    scatter: new THREE.Vector3(0.175, 0.408, 1.0),
    density: 3.0,
    scaleHeight: 0.2,
    sunrise: new THREE.Vector3(1.0, 0.42, 0.14),
    auroraLow: new THREE.Vector3(0.1, 0.95, 0.42),
    auroraHigh: new THREE.Vector3(0.42, 0.2, 0.85),
    auroraGain: 0.35,
  },
  cold: {
    scatter: new THREE.Vector3(0.26, 0.55, 1.0),
    density: 2.2,
    scaleHeight: 0.16,
    sunrise: new THREE.Vector3(1.0, 0.55, 0.36),
    auroraLow: new THREE.Vector3(0.12, 0.85, 0.75),
    auroraHigh: new THREE.Vector3(0.3, 0.35, 1.0),
    auroraGain: 0.5,
  },
  hot: {
    scatter: new THREE.Vector3(0.85, 0.42, 0.2),
    density: 3.4,
    scaleHeight: 0.26,
    sunrise: new THREE.Vector3(1.0, 0.3, 0.08),
    auroraLow: new THREE.Vector3(0.95, 0.3, 0.22),
    auroraHigh: new THREE.Vector3(0.65, 0.12, 0.45),
    auroraGain: 0.18,
  },
  poison: {
    scatter: new THREE.Vector3(0.48, 1.0, 0.26),
    density: 3.8,
    scaleHeight: 0.24,
    sunrise: new THREE.Vector3(0.95, 0.72, 0.16),
    auroraLow: new THREE.Vector3(0.55, 0.95, 0.15),
    auroraHigh: new THREE.Vector3(0.4, 0.15, 0.7),
    auroraGain: 0.28,
  },
};

// `isOrthographic`, `viewMatrix` and the matrices come from Three's own
// ShaderMaterial prefix. Declaring them again would be a compile error.
const VERTEX_SHADER = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>

uniform vec3 uSunWorld;

varying vec3 vNormalView;
varying vec3 vPositionView;
varying vec3 vSunView;
varying mat3 vObjectToView;

void main() {
  vec4 positionView = modelViewMatrix * vec4(position, 1.0);
  vPositionView = positionView.xyz;
  vNormalView = normalize(normalMatrix * normal);
  vSunView = (viewMatrix * vec4(uSunWorld, 0.0)).xyz;
  vObjectToView = normalMatrix;
  gl_Position = projectionMatrix * positionView;
  #include <logdepthbuf_vertex>
}
`;

const FRAGMENT_SHADER = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>

uniform float uShellRatio;
uniform float uInnerStart;
uniform float uInnerFull;
uniform vec3 uScatter;
uniform float uDensity;
uniform float uScaleHeight;
uniform vec3 uSunrise;
uniform vec3 uAuroraLow;
uniform vec3 uAuroraHigh;
uniform float uAuroraGain;
uniform float uPhase;
uniform float uGain;

varying vec3 vNormalView;
varying vec3 vPositionView;
varying vec3 vSunView;
varying mat3 vObjectToView;

void main() {
  #include <logdepthbuf_fragment>

  // Fresnel geometry, read as the distance between the ray and the centre.
  vec3 normalView = normalize(vNormalView);
  vec3 toCamera = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(-vPositionView);
  vec3 limb = normalView - toCamera * dot(normalView, toCamera);
  float fresnel = length(limb);
  float impact = uShellRatio * fresnel;
  if (impact <= uInnerStart) discard;

  // Outward normal where the ray passes closest to the ground. Light is
  // evaluated there, not on the back face, which leans away from the camera.
  vec3 limbNormal = limb / fresnel;
  float altitude = clamp((impact - 1.0) / (uShellRatio - 1.0), 0.0, 1.0);
  float edge = smoothstep(uInnerStart, uInnerFull, impact) * (1.0 - smoothstep(0.55, 1.0, altitude));

  vec3 sunView = normalize(vSunView);
  float elevation = dot(limbNormal, sunView);
  float sunFacing = dot(toCamera, sunView);

  // Rayleigh: saturates to a pale band at the horizon, pure tint above it.
  float air = uDensity * exp(-altitude / uScaleHeight);
  float reddening = 1.6 * (1.0 - smoothstep(-0.05, 0.35, elevation));
  float lit = smoothstep(-0.10, 0.25, elevation);
  float rayleighPhase = 0.75 * (1.0 + sunFacing * sunFacing);
  vec3 day = (1.0 - exp(-uScatter * air)) * exp(-uScatter * reddening) * (1.4 * lit * rayleighPhase);

  // Sunrise: thin, low, and stronger when the sun is behind the planet.
  float dawn = (elevation + 0.02) / 0.085;
  float forward = max(0.0, -sunFacing);
  vec3 sunrise = uSunrise * (exp(-dawn * dawn) * exp(-altitude / 0.14) * (0.55 + 1.9 * forward * forward));

  // Aurora: ovals around the object's Y axis, exactly zero on the day side.
  vec3 objectDir = normalize(limbNormal * vObjectToView);
  float polar = abs(objectDir.y);
  float oval = smoothstep(0.50, 0.78, polar) * (1.0 - smoothstep(0.94, 1.0, polar));
  float night = 1.0 - smoothstep(-0.32, -0.08, elevation);
  float fold = sin(objectDir.x * 5.0 + objectDir.z * 3.0 + uPhase * 3.0);
  float ripple = sin(objectDir.x * 11.0 - objectDir.z * 7.0 - uPhase * 5.0);
  float curtain = (altitude - (0.36 + 0.08 * fold)) / 0.20;
  float ribbon = exp(-curtain * curtain) * (0.72 + 0.28 * ripple);
  vec3 auroraTint = mix(uAuroraLow, uAuroraHigh, smoothstep(0.20, 0.65, altitude));
  vec3 aurora = auroraTint * (ribbon * oval * night * uAuroraGain);

  // Unclamped linear light. The chunks below do nothing in an HDR target.
  gl_FragColor = vec4((day + sunrise + aurora) * (edge * uGain), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const sunByRoot = new WeakMap<THREE.Group, THREE.Vector3>();

function createUniforms() {
  const initial = PROFILES.temperate;
  return {
    uSunWorld: { value: new THREE.Vector3(-0.6, 0.35, 0.72).normalize() },
    uShellRatio: { value: SHELL_RATIO },
    uInnerStart: { value: INNER_START },
    uInnerFull: { value: INNER_FULL },
    uScatter: { value: initial.scatter.clone() },
    uDensity: { value: initial.density },
    uScaleHeight: { value: initial.scaleHeight },
    uSunrise: { value: initial.sunrise.clone() },
    uAuroraLow: { value: initial.auroraLow.clone() },
    uAuroraHigh: { value: initial.auroraHigh.clone() },
    uAuroraGain: { value: initial.auroraGain },
    uPhase: { value: REST_PHASE },
    uGain: { value: 1 },
  };
}

function loopPhase(seconds: number): number {
  if (!Number.isFinite(seconds)) return REST_PHASE;
  const remainder = seconds % LOOP_SECONDS;
  const wrapped = remainder < 0 ? remainder + LOOP_SECONDS : remainder;
  return (wrapped / LOOP_SECONDS) * Math.PI * 2;
}

function ignoreRaycast(): void {
  // The shell is light, not a surface: it must never take a pointer hit.
}

/**
 * Creates the shell for a planet centred on `root`'s origin.
 *
 * @throws RangeError when `radius` is not a positive finite number.
 */
export function airglow(radius: number): Airglow {
  if (!Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`airglow: radius must be positive and finite, received ${radius}`);
  }

  const uniforms = createUniforms();
  const geometry = new THREE.SphereGeometry(radius * SHELL_RATIO, WIDTH_SEGMENTS, HEIGHT_SEGMENTS);
  const material = new THREE.ShaderMaterial({
    name: 'airglow',
    uniforms,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    side: THREE.BackSide,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    // Pure emission. Destination alpha is kept, so a transparent canvas does
    // not turn opaque around the planet.
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });

  const shell = new THREE.Mesh(geometry, material);
  shell.name = 'airglow-shell';
  shell.raycast = ignoreRaycast;

  const root = new THREE.Group();
  root.name = 'airglow';
  root.add(shell);
  sunByRoot.set(root, uniforms.uSunWorld.value);

  let disposed = false;

  return {
    root,
    tick(seconds, climate, held, reduced) {
      if (disposed) return;
      const profile = PROFILES[climate];
      uniforms.uScatter.value.copy(profile.scatter);
      uniforms.uDensity.value = profile.density;
      uniforms.uScaleHeight.value = profile.scaleHeight;
      uniforms.uSunrise.value.copy(profile.sunrise);
      uniforms.uAuroraLow.value.copy(profile.auroraLow);
      uniforms.uAuroraHigh.value.copy(profile.auroraHigh);
      uniforms.uAuroraGain.value = profile.auroraGain;
      uniforms.uPhase.value = held || reduced ? REST_PHASE : loopPhase(seconds);
      uniforms.uGain.value = held ? HELD_GAIN : 1;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      // Three uploads a disposed geometry again if it is still rendered, so
      // the shell has to leave the scene as well.
      root.removeFromParent();
      geometry.dispose();
      material.dispose();
      sunByRoot.delete(root);
    },
  };
}

/**
 * Points the shell at the sun. `direction` goes from the planet to the sun, in
 * world space, and is copied. Does nothing once the shell is disposed.
 *
 * @throws RangeError when `direction` has no usable length.
 */
export function setAirglowSun(root: THREE.Group, direction: THREE.Vector3): void {
  const length = direction.length();
  if (!Number.isFinite(length) || length === 0) {
    throw new RangeError('setAirglowSun: direction must be finite and non-zero');
  }
  sunByRoot.get(root)?.copy(direction).divideScalar(length);
}
