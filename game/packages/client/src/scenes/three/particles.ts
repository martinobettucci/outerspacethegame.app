/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';

const MOTES = 600,
  PINS = 240; // 840 points, two draw calls
const HALF = 13,
  SPAN = HALF * 2; // wrap length along X, world units
const REACH_Y = 4.5,
  REACH_Z = 10; // half extents of the dust volume
const LANE_Y = 0.8,
  LANE_Z = 1.4; // hull half extents (0.6, 1.2) plus margin
const CRUISE = 1.2; // units per second at full thrust
const SPOOL = 1.4,
  COAST = 2.0; // velocity time constants, seconds
const MAX_STEP = 0.05; // longest clock step ever shown
const MIN_PX = '2.4'; // smallest sprite that moves without shimmer

const COMMON = /* glsl */ `
attribute vec4 aData;
uniform vec4 uView;
varying vec3 vLight;
// Fade before the GPU rejects a point whose centre leaves the frame.
float frameFade(vec4 clip) {
  vec2 p = abs(clip.xy) / max(clip.w, 0.001);
  return 1.0 - smoothstep(0.96, 1.0, max(p.x, p.y));
}
// Clamp tiny sprites, returning the factor that conserves their total light.
float fitPoint(float raw) {
  gl_PointSize = max(raw, ${MIN_PX});
  float k = raw / gl_PointSize;
  return k * k;
}`;

// aData: diameter, glint rate, glint phase, gain
const DUST_VERTEX = /* glsl */ `${COMMON}
uniform float uTravel;
void main() {
  float x = mod(position.x - uTravel, ${SPAN.toFixed(1)}) - ${HALF.toFixed(1)};
  vec4 eye = modelViewMatrix * vec4(x, position.yz, 1.0);
  gl_Position = projectionMatrix * eye;
  float depth = max(-eye.z, 0.01);
  float light = fitPoint(aData.x * projectionMatrix[1][1] * uView.w * 0.5 / depth);
  light *= smoothstep(0.0, 3.0, ${HALF.toFixed(1)} - abs(x));
  light *= smoothstep(2.0, 3.4, depth) * (1.0 - smoothstep(15.0, 24.0, depth));
  float glint = pow(max(0.0, 0.5 + 0.5 * sin(x * aData.y + aData.z)), 14.0);
  light *= aData.w * (0.4 + 2.4 * glint) * frameFade(gl_Position);
  vLight = vec3(0.94, 0.975, 1.0) * light;
}`;

// position: unit direction; aData: linear RGB radiance, diameter in px at 520 px height
const PIN_VERTEX = /* glsl */ `${COMMON}
void main() {
  vec4 clip = projectionMatrix * (modelViewMatrix * vec4(position, 0.0));
  gl_Position = vec4(clip.xy, clip.w * 0.99999, clip.w);
  vLight = aData.rgb * fitPoint(aData.w * uView.w / 520.0) * frameFade(clip);
}`;

// Premultiplied linear HDR. Alpha is coverage, so a transparent canvas composites correctly.
const FRAGMENT = /* glsl */ `
varying vec3 vLight;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float k = max(0.0, 1.0 - dot(q, q));
  k *= k;
  vec3 c = vLight * k * k;
  gl_FragColor = vec4(c, min(1.0, max(c.r, max(c.g, c.b))));
}`;

function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function particles(seed: number): {
  root: T.Group;
  tick(seconds: number, drive: number, still: boolean): void;
} {
  const random = mulberry32(seed);
  const between = (a: number, b: number): number => a + (b - a) * random();
  const root = new T.Group();
  const uView = { value: new T.Vector4(0, 0, 858, 520) };
  const uTravel = { value: 0 };

  const addLayer = (
    name: string,
    vertexShader: string,
    uniforms: Record<string, T.IUniform>,
    position: Float32Array,
    data: Float32Array,
    order: number,
  ): void => {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.BufferAttribute(position, 3));
    geometry.setAttribute('aData', new T.BufferAttribute(data, 4));
    const points = new T.Points(
      geometry,
      new T.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader: FRAGMENT,
        blending: T.AdditiveBlending,
        premultipliedAlpha: true,
        transparent: true,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    points.name = name;
    points.renderOrder = order;
    points.frustumCulled = false; // positions are resolved on the GPU
    points.onBeforeRender = (renderer) => {
      renderer.getCurrentViewport(uView.value);
    };
    root.add(points);
  };

  const pinPosition = new Float32Array(PINS * 3),
    pinData = new Float32Array(PINS * 4);
  for (let i = 0; i < PINS; i++) {
    const angle = ((i + random()) / PINS) * Math.PI * 2;
    const y = between(-0.6, 0.6),
      ring = Math.sqrt(1 - y * y);
    pinPosition.set([Math.cos(angle) * ring, y, Math.sin(angle) * ring], i * 3);
    const warm = random() < 0.42,
      pale = between(0.15, 0.75);
    const gain = 0.3 + 1.3 * random() ** 4; // many faint lights, very few bright ones
    const r = warm ? 1 : 0.5,
      g = warm ? 0.68 : 0.75,
      b = warm ? 0.36 : 1;
    pinData.set(
      [
        (r + (1 - r) * pale) * gain,
        (g + (1 - g) * pale) * gain,
        (b + (1 - b) * pale) * gain,
        between(2.6, 4.6),
      ],
      i * 4,
    );
  }
  addLayer('pin-lights', PIN_VERTEX, { uView }, pinPosition, pinData, 0);

  const position = new Float32Array(MOTES * 3),
    data = new Float32Array(MOTES * 4);
  for (let i = 0; i < MOTES; i++) {
    let y = 0,
      z = 0;
    do {
      // keep the whole flight lane clear of the hull
      y = between(-REACH_Y, REACH_Y);
      z = between(-REACH_Z, REACH_Z);
    } while (Math.abs(y) < LANE_Y && Math.abs(z) < LANE_Z);
    position.set([((i + random()) / MOTES) * SPAN, y, z], i * 3);
    data.set(
      [0.016 + 0.026 * random() ** 2, between(0.8, 2.4), between(0, Math.PI * 2), between(0.6, 1)],
      i * 4,
    );
  }
  addLayer('ice-motes', DUST_VERTEX, { uView, uTravel }, position, data, 1);

  let last = Infinity,
    speed = 0,
    travel = 0; // Infinity makes the first step zero
  return {
    root,
    tick(seconds, drive, still) {
      if (!Number.isFinite(seconds)) return;
      const dt = Math.min(Math.max(seconds - last, 0), MAX_STEP);
      last = seconds;
      if (still || dt === 0) return;
      const target = CRUISE * (Math.min(Math.max(drive, 0), 1) || 0);
      const tau = target > speed ? SPOOL : COAST;
      const decay = Math.exp(-dt / tau);
      travel = (travel + target * dt + (speed - target) * tau * (1 - decay)) % SPAN;
      speed = target + (speed - target) * decay;
      if (target === 0 && speed < 1e-4) speed = 0;
      uTravel.value = travel;
    },
  };
}
