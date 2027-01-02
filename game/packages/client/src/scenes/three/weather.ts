/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';

type Climate = 'hot' | 'poison' | 'cold';
type Range = readonly [min: number, max: number];
type Form = { each: number; length: Range; radius: Range; alpha: number };
type Recipe = {
  id: number;
  period: Range;
  tintA: number;
  tintB: number;
  veil: number;
  /** Veils, streaks, motes, flecks: buffer order is also paint order. */
  forms: readonly [Form, Form, Form, Form];
};

/** Every motion closes over this many seconds, so the wrapped clock is seamless. */
const LOOP = 600;
const REACH = 3;
const MAX_PARTICLES = 960;
const PARTICLES_PER_AREA = 5;
/** Longest advance per tick; a suspended tab resumes instead of jumping. */
const MAX_STEP = 0.25;

const NONE: Form = { each: 0, length: [0, 0], radius: [0, 0], alpha: 0 };

const RECIPES: Readonly<Record<Climate, Recipe>> = {
  hot: {
    id: 0,
    period: [5, 9],
    tintA: 0xc9782e,
    tintB: 0xf2bd72,
    veil: 0xd8924a,
    forms: [
      { each: 1, length: [0.35, 0.65], radius: [0.09, 0.15], alpha: 0.32 },
      { each: 1, length: [0.14, 0.3], radius: [0.022, 0.04], alpha: 0.58 },
      { each: 14, length: [0, 0], radius: [0.004, 0.01], alpha: 0.75 },
      NONE,
    ],
  },
  poison: {
    id: 1,
    period: [12, 20],
    tintA: 0xc6ff62,
    tintB: 0x72ffb4,
    veil: 0x93b044,
    forms: [
      { each: 1, length: [0.3, 0.58], radius: [0.1, 0.19], alpha: 0.24 },
      NONE,
      { each: 13, length: [0, 0], radius: [0.003, 0.006], alpha: 0.95 },
      NONE,
    ],
  },
  cold: {
    id: 2,
    period: [9, 14],
    tintA: 0xcfe4fa,
    tintB: 0xffffff,
    veil: 0xffffff,
    forms: [
      NONE,
      NONE,
      { each: 19, length: [0, 0], radius: [0.006, 0.013], alpha: 0.8 },
      { each: 1, length: [0, 0], radius: [0.011, 0.017], alpha: 0.95 },
    ],
  },
};

const VERTEX = /* glsl */ `
#define TAU 6.28318530718

attribute vec4 aGroup; // hash id, cycles per loop, phase, kind
attribute vec4 aSelf;  // four independent randoms
attribute vec4 aSpan;  // half length, radius, alpha, envelope lag

uniform float uTime;
uniform vec2 uHalf;
uniform vec2 uWind;
uniform vec2 uPixel;   // viewport height, minimum radius (device pixels)
uniform vec3 uTintA;
uniform vec3 uTintB;
uniform vec3 uVeil;
uniform vec2 uSky;     // share of the particles in the air, light of the sky on them

varying vec2 vUv;
varying vec3 vLocal;
varying vec3 vTint;
varying vec4 vLook;    // alpha, additive share, detail, glint
varying vec3 vFlow;    // kind, age in seconds, pattern seed

vec4 hash42(vec2 p) {
  vec4 q = fract(p.xyxy * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  q += dot(q, q.wzxy + 33.33);
  return fract((q.xxyz + q.yzzw) * q.zywx);
}

// Arc-length walk around one quadrant of the colony outline, offset by r.
vec2 outskirts(float u, float r) {
  float arc = 0.25 * TAU * r;
  float s = u * (uHalf.x + arc + uHalf.y);
  if (s < uHalf.x) return vec2(s, uHalf.y + r);
  s -= uHalf.x;
  if (s < arc) return uHalf + r * vec2(sin(s / r), cos(s / r));
  return vec2(uHalf.x + r, uHalf.y - (s - arc));
}

vec3 toView(vec3 d) {
  return (modelViewMatrix * vec4(d, 0.0)).xyz;
}

vec3 toLocal(vec3 d) {
  return vec3(
    dot(d, modelViewMatrix[0].xyz),
    dot(d, modelViewMatrix[1].xyz),
    dot(d, modelViewMatrix[2].xyz)
  );
}

void main() {
  float kind = aGroup.w;
  bool veil = kind < 0.5;
  bool ribbon = kind < 1.5;

  // Integer cycles per loop: a and k both match on either side of the wrap.
  float cycles = aGroup.y;
  float turn = uTime / LOOP * cycles + aGroup.z;
  float k = floor(turn);
  float a = turn - k;
  k -= cycles * step(cycles - 0.5, k);
  float age = a * LOOP / cycles;

  // A new home each cycle, chosen while the envelope is at zero.
  vec4 h = hash42(vec2(aGroup.x, k * 1.37 + 3.1));
  vec4 g = hash42(vec2(aGroup.x + 17.3, k * 1.91 + 7.7));
  float reach = 0.12 + 2.3 * pow(h.x, 1.7) + (ribbon ? 0.3 : 0.0);
  vec2 quadrant = step(vec2(0.5), h.yz) * 2.0 - 1.0;
  vec3 p = vec3(0.0);
  p.xz = outskirts(h.w, reach) * quadrant;

  vec3 dir = vec3(1.0, 0.0, 0.0);
  float s = a - 0.5 + 0.045 * sin(TAU * (a + g.y));
  float strength = 1.0;
  float glow = 0.0;
  float glint = 0.0;

#if CLIMATE == 0
  vec2 across = vec2(-uWind.y, uWind.x);
  vec2 scatter = vec2(cos(TAU * aSelf.x), sin(TAU * aSelf.x)) * aSelf.y;
  if (veil) scatter = vec2(0.0);
  float travel = s * mix(1.1, 2.3, g.x) * (0.85 + 0.3 * aSelf.z);
  p.xz += uWind * (travel + scatter.x * 0.55);
  p.xz += across * (scatter.y * 0.2 + 0.035 * sin(age * 2.3 + TAU * aSelf.z));
  if (veil) {
    p.y = 0.08 + 0.06 * aSelf.w;
    dir = vec3(uWind.x, 0.03 * sin(age * 0.9 + TAU * aSelf.x), uWind.y);
  } else if (ribbon) {
    p.y = 0.07 + 0.12 * aSelf.w + 0.018 * sin(age * 3.7 + TAU * aSelf.y);
    dir = vec3(uWind.x, 0.16 * sin(age * 3.1 + TAU * aSelf.x), uWind.y);
    strength = 1.0 - smoothstep(0.32, 0.42, g.w);
  } else {
    // Saltation: grains skip along the ground in ballistic hops.
    float f = fract(age * mix(0.6, 1.3, aSelf.z) + aSelf.x);
    p.y = 0.015 + 4.0 * f * (1.0 - f) * mix(0.05, 0.27, aSelf.w * aSelf.w);
  }
#elif CLIMATE == 1
  if (veil) {
    float heading = TAU * g.x + 0.3 * sin(age * 0.31 + TAU * aSelf.x);
    dir = vec3(cos(heading), 0.14 * sin(age * 0.23 + TAU * aSelf.y), sin(heading));
    p.xz += uWind * s * 0.45;
    p.y = 0.14 + 0.32 * g.z + 0.05 * a;
    glow = 0.15;
  } else {
    vec3 phase = TAU * aSelf.xyz;
    float bearing = TAU * aSelf.x;
    float lift = aSelf.w * 2.0 - 1.0;
    p.xz += uWind * s * 0.4;
    p.xz += vec2(cos(bearing), sin(bearing)) * 0.24 * aSelf.y;
    p.y = 0.2 + 0.6 * g.z + 0.14 * lift + 0.12 * a;
    p += 0.05 * sin(age * vec3(0.71, 0.53, 0.83) + phase);
    p += 0.022 * sin(age * vec3(1.9, 1.3, 1.6) + phase.yzx);
    strength = 0.68 + 0.32 * sin(age * mix(0.8, 1.7, aSelf.z) + phase.y);
    glow = 0.8;
  }
#else
  float eddy = TAU * (aSelf.x + 0.3 * a * (g.y < 0.5 ? -1.0 : 1.0));
  float wide = 0.6 * aSelf.y * (0.8 + 0.3 * sin(0.5 * TAU * a));
  p.xz += uWind * s * mix(0.5, 1.2, g.x);
  p.xz += vec2(cos(eddy), sin(eddy)) * wide;
  p.xz += 0.045 * vec2(sin(age * 1.4 + TAU * aSelf.z), cos(age * 1.1 + TAU * aSelf.y));
  p.y = mix(0.45, 1.65, aSelf.w) * (1.0 - a);
#endif

  vec4 c = modelViewMatrix * vec4(p, 1.0);
  bool perspective = projectionMatrix[2][3] < -0.5;
  vec3 eye = perspective ? normalize(-c.xyz) : vec3(0.0, 0.0, 1.0);

#if CLIMATE == 2
  if (kind > 2.5) {
    // A tumbling facet flashes when it aligns with the sun/eye half vector.
    float yaw = age * (0.5 + 0.7 * aSelf.x) + TAU * aSelf.y;
    float tip = age * (0.3 + 0.4 * aSelf.z) + TAU * aSelf.w;
    vec3 facet = vec3(cos(yaw) * sin(tip), cos(tip), sin(yaw) * sin(tip));
    vec3 sun = normalize(toView(vec3(0.42, 0.8, 0.31)));
    vec3 bisector = normalize(sun + eye + vec3(1e-4, 0.0, 0.0));
    glint = pow(abs(dot(normalize(toView(facet)), bisector)), 28.0);
    strength = 0.22 + 0.78 * glint;
    glow = 0.6 * glint;
  }
#endif

  // Clip w is 1 for orthographic and view distance for perspective.
  float scale = length(modelViewMatrix[0].xyz);
  float w = projectionMatrix[2][3] * c.z + projectionMatrix[3][3];
  float px = 2.0 * abs(w) / (abs(projectionMatrix[1][1]) * uPixel.x);
  float minR = px * uPixel.y;
  float radius = aSpan.y * scale;
  float cover = clamp(radius / minR, 0.0, 1.0);
  float detail;
  vec3 off;

  if (ribbon) {
    vec3 axis = normalize(toView(dir));
    vec3 turned = cross(eye, axis);
    vec3 side = normalize(turned + vec3(1e-5, 0.0, 0.0));
    radius = max(radius, minR * 3.0);
    // Seen end-on, the ribbon closes into a small puff rather than vanishing.
    vec3 along = axis * aSpan.x * scale
      + cross(side, eye) * radius * (1.0 - min(length(turned), 1.0));
    off = along * position.x + side * radius * position.y;
    detail = smoothstep(10.0, 36.0, radius / px);
  } else {
    radius = clamp(radius, minR, minR * 7.0) * (1.0 + glint);
    off = vec3(position.xy * radius, 0.0);
    detail = smoothstep(1.0, 2.5, radius / minR);
    strength *= mix(0.45, 1.0, cover * cover);
  }

  float lag = aSpan.w;
  float envelope = smoothstep(lag, lag + 0.25, a)
    * (1.0 - smoothstep(0.6 + lag, 0.85 + lag, a));
  float swell = 0.82 + 0.18 * sin(TAU * 24.0 * uTime / LOOP - 0.8 * dot(p.xz, uWind));
  float turnout = fract(aGroup.x * 7.13);
  float shown = smoothstep(turnout - 0.04, turnout + 0.08, uSky.x * 1.12 - 0.04);
  float alpha = aSpan.z * strength * envelope * swell * smoothstep(0.2, 0.8, w) * shown;

  c.xyz += off;
  vUv = position.xy;
  vLocal = p + toLocal(off) / (scale * scale);
  vTint = veil ? uVeil : mix(uTintA, uTintB, aSelf.x) * (1.0 + 0.6 * glint);
  vTint *= mix(uSky.y, 1.0, glow);
  vLook = vec4(alpha, glow, detail, glint);
  vFlow = vec3(kind, age, aGroup.x * 0.37 + aSelf.w * 11.0);

  // Invisible particles collapse outside the clip volume and cost no fill.
  gl_Position = alpha < 0.002 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * c;
}
`;

const FRAGMENT = /* glsl */ `
uniform vec2 uHalf;

varying vec2 vUv;
varying vec3 vLocal;
varying vec3 vTint;
varying vec4 vLook;
varying vec3 vFlow;

float hash21(vec2 p) {
  vec3 q = fract(p.xyx * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float grain(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float drift(vec2 p) {
  return 0.65 * grain(p) + 0.35 * grain(p * 2.1 + 19.7);
}

void main() {
  vec2 q = vUv;
  vec2 inset = max(1.0 - abs(q), 0.0);
  vec2 soft = max(1.0 - q * q, 0.0);
  soft *= soft;
  float kind = vFlow.x;
  float age = vFlow.y;
  float seed = vFlow.z;
  float shape;

  if (kind < 0.5) {
#if CLIMATE == 0
    float n = drift(vec2(q.x * 2.2 - age * 0.35, q.y * 3.2) + seed);
    float grit = grain(q * vec2(46.0, 24.0) + seed);
    shape = soft.x * soft.y * smoothstep(0.28, 0.72, n);
    shape *= mix(1.0, 0.6 + 0.6 * grit, vLook.z);
#else
    float bend = grain(q * 1.7 + seed + age * 0.07);
    float n = drift(vec2(q.x * 1.6 + bend * 1.1 - age * 0.05, q.y * 2.2 + bend * 1.6) + seed);
    shape = soft.x * soft.y * smoothstep(0.45, 0.95, 1.0 - abs(2.0 * n - 1.0));
#endif
  } else if (kind < 1.5) {
    float whip = 0.5 * (0.7 - 0.3 * q.x) * sin(q.x * 3.4 - age * 4.2 + seed);
    float core = max(1.0 - abs(q.y - whip) / 0.36, 0.0);
    float grit = smoothstep(0.2, 0.65, grain(vec2(q.x * 9.0 - age * 2.0, seed)));
    shape = core * soft.x * mix(0.8, 0.25 + 0.75 * grit, vLook.z);
  } else {
    // At minimum size a tent keeps total light constant between pixels.
    float disc = 1.0 - smoothstep(0.15, 1.0, length(q));
    shape = mix(inset.x * inset.y, disc, vLook.z);
    float star = inset.x * inset.y * (exp(-9.0 * abs(q.x)) + exp(-9.0 * abs(q.y)));
    shape = min(shape + star * vLook.w, 1.0);
  }

  vec2 e = abs(vLocal.xz) - uHalf;
  float outside = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0);
  float inner = kind < 1.5
    ? smoothstep(0.0, 0.3, outside)
    : smoothstep(-0.35, 0.1, outside);
  float ground = smoothstep(0.0, kind < 1.5 ? 0.07 : 0.03, vLocal.y);
  float alpha = shape * vLook.x * inner * ground;
  alpha *= 1.0 - smoothstep(REACH * 0.5, REACH, outside);
  if (alpha < 0.002) discard;

  gl_FragColor = vec4(vTint, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // Premultiplied output lets haze and light share one draw call.
  gl_FragColor = vec4(gl_FragColor.rgb * alpha, alpha * (1.0 - vLook.y));
}
`;

function randomFrom(seed: number): () => number {
  let state = (Math.trunc(seed) ^ 0x9e3779b9) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = Math.imul(state ^ (state >>> 15), state | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const within = ([min, max]: Range, t: number): number => min + (max - min) * t;

const extent = (value: number): number => (Number.isFinite(value) ? Math.max(0, value) : 0);

type Drifting = {
  root: T.Group;
  /** A shared phase when observing a world, elapsed time in a standalone study. */
  tick(seconds: number, still: boolean, phase?: number): void;
  /** Share of the particles in the air, the wind that carries them and the light on them. */
  set(amount: number, heading: number, light: number, gale?: number): void;
};

/**
 * Ambient weather around a width x depth colony centred on the origin, y up.
 * `tick` takes absolute elapsed seconds. While `still` is true the clock holds,
 * and it later resumes from the same frame.
 */
export function weather(
  width: number,
  depth: number,
  seed: number,
  climate: Climate,
): Drifting {
  const recipe = RECIPES[climate];
  const random = randomFrom(seed);
  const halfX = extent(width) / 2;
  const halfZ = extent(depth) / 2;

  const groupSize = recipe.forms.reduce((sum, form) => sum + form.each, 0);
  const area = 4 * REACH * (halfX + halfZ) + Math.PI * REACH * REACH;
  const groupCount = Math.min(
    Math.floor(MAX_PARTICLES / groupSize),
    Math.max(4, Math.round((area * PARTICLES_PER_AREA) / groupSize)),
  );

  const heading = random() * Math.PI * 2;
  const groups = Array.from({ length: groupCount }, () => ({
    id: random() * 997,
    cycles: Math.round(LOOP / within(recipe.period, random())),
    phase: random(),
  }));

  const groupData: number[] = [];
  const selfData: number[] = [];
  const spanData: number[] = [];
  recipe.forms.forEach((form, kind) => {
    for (const group of groups) {
      for (let i = 0; i < form.each; i++) {
        const small = random();
        groupData.push(group.id, group.cycles, group.phase, kind);
        selfData.push(random(), random(), random(), random());
        spanData.push(
          within(form.length, random()),
          within(form.radius, small * small),
          form.alpha * (0.75 + 0.25 * random()),
          0.15 * random(),
        );
      }
    }
  });

  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute(
    'position',
    new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const attach = (name: string, data: number[]): void => {
    geometry.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(data), 4));
  };
  attach('aGroup', groupData);
  attach('aSelf', selfData);
  attach('aSpan', spanData);
  geometry.instanceCount = groupCount * groupSize;

  // Real bounds, since the base quad says nothing about where instances go.
  const bounds = new T.Box3(
    new T.Vector3(-halfX - REACH, 0, -halfZ - REACH),
    new T.Vector3(halfX + REACH, 1.8, halfZ + REACH),
  );
  geometry.boundingBox = bounds;
  geometry.boundingSphere = bounds.getBoundingSphere(new T.Sphere());

  const time = { value: 0 };
  const pixel = { value: new T.Vector2(1080, 1) };
  const wind = new T.Vector2(Math.cos(heading), Math.sin(heading));
  const sky = new T.Vector2(1, 1);
  const material = new T.ShaderMaterial({
    name: `weather-${climate}`,
    defines: {
      CLIMATE: recipe.id,
      LOOP: LOOP.toFixed(1),
      REACH: REACH.toFixed(1),
    },
    uniforms: {
      uTime: time,
      uPixel: pixel,
      uHalf: { value: new T.Vector2(halfX, halfZ) },
      uWind: { value: wind },
      uSky: { value: sky },
      uTintA: { value: new T.Color(recipe.tintA) },
      uTintB: { value: new T.Color(recipe.tintB) },
      uVeil: { value: new T.Color(recipe.veil) },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.CustomBlending,
    blendEquation: T.AddEquation,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
  });

  const mesh = new T.Mesh(geometry, material);
  mesh.name = `weather-${climate}-particles`;
  mesh.raycast = () => undefined; // Never intercept picking.

  const viewport = new T.Vector4();
  mesh.onBeforeRender = (renderer) => {
    renderer.getCurrentViewport(viewport);
    pixel.value.set(Math.max(1, viewport.w), Math.max(1, Math.round(renderer.getPixelRatio())));
    material.uniformsNeedUpdate = true;
  };

  const root = new T.Group();
  root.name = `weather-${climate}`;
  root.add(mesh);

  let previous = 0;
  return {
    root,
    tick(seconds, still, phase) {
      if (!Number.isFinite(seconds)) return;
      const step = Math.min(MAX_STEP, Math.max(0, seconds - previous));
      previous = seconds;
      if (!still) time.value = (phase ?? time.value + step) % LOOP;
    },
    set(amount, bearing, light) {
      sky.set(amount, light);
      wind.set(Math.cos(bearing), Math.sin(bearing));
      mesh.visible = amount > 0.01;
    },
  };
}

type Fall = { drops: number; height: number; speed: number; drift: number; length: number; width: number; tint: number; alpha: number; splash: number };
/** [TUNE] Rain, snow, sand and acid. `speed` and `drift` are in plots a second. */
const FALLS: Readonly<Record<Climate | 'temperate', Fall>> = {
  temperate: { drops: 2100, height: 3, speed: 5.2, drift: 2.4, length: 0.23, width: 0.0042, tint: 0xc3daea, alpha: 0.62, splash: 0.34 },
  poison: { drops: 1800, height: 2.8, speed: 4.1, drift: 2, length: 0.19, width: 0.0047, tint: 0xcfe08a, alpha: 0.6, splash: 0.34 },
  cold: { drops: 2400, height: 2.4, speed: 0.62, drift: 3.4, length: 0.015, width: 0.0125, tint: 0xf4f9ff, alpha: 0.94, splash: 0 },
  hot: { drops: 1600, height: 1.1, speed: 0.34, drift: 5, length: 0.17, width: 0.006, tint: 0xf6c88a, alpha: 0.6, splash: 0 },
};
const FALL_VERTEX = /* glsl */ `
attribute vec4 aDrop;  // place x, place z, phase, own pace
uniform vec4 uFall;    // seconds, fall speed, sideways speed, height
uniform vec3 uForm;    // length, width, share of splashes
uniform vec4 uField;   // half width, half depth, margin
uniform vec2 uWind, uPixel;
varying vec3 vMark;    // across, along, kind
varying float vAlpha;
void main(){
  float splash=step(aDrop.w,uForm.z);
  float own=.82+.36*fract(aDrop.w*17.3);
  // A whole number of falls in the loop, so the wrapped clock is seamless.
  float falls=max(1.,floor(uFall.y*own/uFall.w*LOOP));
  float turn=uFall.x/LOOP*falls+aDrop.z, k=floor(turn), a=turn-k;
  k-=falls*step(falls-.5,k);
  vec2 home=fract(aDrop.xy+vec2(.6180339,.7548776)*k)*2.-1.;
  float y=uFall.w*(1.-a);
  vec3 p=vec3(home.x*(uField.x+uField.z),y,home.y*(uField.y+uField.z));
  vec3 way=normalize(vec3(uWind.x*uFall.z,-uFall.y*own,uWind.y*uFall.z));
  p.xz-=uWind*uFall.z/(uFall.y*own)*y;
  p.xz+=SWAY*vec2(sin(uFall.x*1.09955743+aDrop.x*40.),cos(uFall.x*.90058989+aDrop.y*40.));
  vec4 c; float fade;
  float scale=length(modelViewMatrix[0].xyz);
  float px=2./(abs(projectionMatrix[1][1])*uPixel.x);
  if(splash>.5){
    // The mark of a drop on the ground: a ring that opens and goes.
    float r=.012+.042*a;
    c=modelViewMatrix*vec4(home.x*(uField.x+uField.z*.4)+position.x*r,.017,home.y*(uField.y+uField.z*.4)+position.y*r,1.);
    fade=(1.-a)*(1.-a)*.7;
  }else{
    c=modelViewMatrix*vec4(p,1.);
    vec3 axis=(modelViewMatrix*vec4(way,0.)).xyz/scale;
    float shown=length(axis.xy);
    vec2 along=shown>1e-3?axis.xy/shown:vec2(0.,1.), side=vec2(-along.y,along.x);
    float width=max(uForm.y*scale,.75*px);
    c.xy+=side*position.x*width+along*position.y*max(uForm.x*scale*shown*.5,width);
    fade=smoothstep(0.,.1,a)*(1.-smoothstep(.93,1.,a))*min(1.,uForm.y*scale/width*1.6);
  }
  vec2 rim=abs(home)*(uField.xy+uField.z)-uField.xy;
  fade*=1.-smoothstep(.45*uField.z,uField.z,max(rim.x,rim.y));
  vMark=vec3(position.xy,splash);
  vAlpha=fade;
  gl_Position=projectionMatrix*c;
}`;
const FALL_FRAGMENT = /* glsl */ `
uniform vec3 uTint;
uniform float uAlpha;
varying vec3 vMark;
varying float vAlpha;
void main(){
  float d=length(vMark.xy);
  float shape=vMark.z>.5?smoothstep(.52,.8,d)*(1.-smoothstep(.8,1.,d)):(1.-abs(vMark.x))*(1.-vMark.y*vMark.y);
  float alpha=shape*vAlpha*uAlpha;
  if(alpha<.004)discard;
  gl_FragColor=vec4(uTint*alpha,alpha);
}`;

/** What falls from the sky or crosses it, over the whole colony: one draw call.
 * The marks stay thin, so plots and buildings are read through the heaviest. */
export function downpour(width: number, depth: number, seed: number, climate: Climate | 'temperate'): Drifting {
  const form = FALLS[climate], margin = 2.6, random = randomFrom(seed + 71);
  const halfX = extent(width) / 2, halfZ = extent(depth) / 2;
  const count = Math.min(2 * form.drops, Math.round((form.drops * (halfX + margin) * (halfZ + margin)) / 21));
  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('aDrop', new T.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, random), 4));
  geometry.instanceCount = 0;
  geometry.boundingSphere = new T.Sphere(new T.Vector3(0, form.height / 2, 0), Math.hypot(halfX, halfZ) + margin + form.height * 2);
  const fall = new T.Vector4(0, form.speed, 0, form.height), wind = new T.Vector2(1, 0), pixel = new T.Vector2(900, 1);
  const shape = new T.Vector3(form.length, form.width, form.splash);
  const tint = new T.Color(), base = new T.Color(form.tint), alpha = { value: form.alpha };
  const material = new T.ShaderMaterial({
    name: 'downpour-' + climate,
    defines: { LOOP: LOOP.toFixed(1), SWAY: climate === 'cold' ? '.05' : '0.' },
    uniforms: {
      uFall: { value: fall }, uForm: { value: shape },
      uField: { value: new T.Vector3(halfX, halfZ, margin) }, uWind: { value: wind }, uPixel: { value: pixel },
      uTint: { value: tint }, uAlpha: alpha,
    },
    vertexShader: FALL_VERTEX,
    fragmentShader: FALL_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = material.name;
  mesh.raycast = () => undefined;
  mesh.visible = false;
  const viewport = new T.Vector4();
  mesh.onBeforeRender = (renderer) => {
    renderer.getCurrentViewport(viewport);
    pixel.x = Math.max(1, viewport.w);
    material.uniformsNeedUpdate = true;
  };
  const root = new T.Group();
  root.name = 'downpour';
  root.add(mesh);
  let previous = 0;
  return {
    root,
    tick(seconds, still, phase) {
      if (!Number.isFinite(seconds)) return;
      const step = Math.min(MAX_STEP, Math.max(0, seconds - previous));
      previous = seconds;
      if (!still) fall.x = (phase ?? fall.x + step) % LOOP;
    },
    set(amount, bearing, light, gale = 0) {
      geometry.instanceCount = Math.ceil(count * Math.min(1, Math.max(0, amount)));
      mesh.visible = amount > 0.01;
      wind.set(Math.cos(bearing), Math.sin(bearing));
      fall.z = form.drift * (0.12 + 0.88 * gale);
      // Snow driven by a gale leaves a short trail.
      if (climate === 'cold') shape.x = form.length * (1 + 5 * gale * gale);
      tint.copy(base).multiplyScalar(0.42 + 0.58 * light);
    },
  };
}
