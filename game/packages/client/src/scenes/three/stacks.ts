/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { GUST_RATE, windPulse } from './sky/wind';
import { openAir } from './sky/openAir';

type Site = { x: number; y: number; z: number; load: number; hot: boolean };

/** Every rate is a whole number of cycles per LOOP seconds, so wrapping the clock is seamless. */
const LOOP = 3600;
const STEAM = 0,
  SMOKE = 1,
  EMBER = 2,
  THROAT = 3;

const COMMON = /* glsl */ `
#define TAU 6.2831853
uniform vec3 uWind;    // direction on the ground, longer in a gale
uniform float uLight;  // light of the sky on the smoke
const vec3 SUN = vec3(.48, .8, .36);
uniform float uTime;   // fraction of LOOP, 0..1
varying vec2 vQ;       // quad coordinate, -1..1
varying vec4 vH;       // random values, new for each puff life
varying vec4 vS;       // age, opacity, heat, radius in pixels
varying vec3 vK;       // kind, height above vent, radius
`;

const VERT = /* glsl */ `${COMMON}
${windPulse}
uniform vec4 uView;
uniform mat4 uFrame;
uniform float uGust;
attribute vec4 aSite;  // xyz, load
attribute vec4 aPuff;  // phase, cycles per LOOP, id, kind
vec4 hash(vec2 p) {
  vec4 q = fract(p.xyxy * vec4(.1031, .1030, .0973, .1099));
  q += dot(q, q.wzxy + 33.33);
  return fract((q.xxyz + q.yzzw) * q.zywx);
}
void main() {
  float load = aSite.w, kind = aPuff.w;
  float u = uTime * aPuff.y + aPuff.x, k = floor(u), a = u - k;
  k -= aPuff.y * step(aPuff.y - .5, k);          // last life joins the first
  vec4 h = hash(vec2(aPuff.z * 917., k));
  float scale = length(modelMatrix[1].xyz);
  float px = 2. / (projectionMatrix[1][1] * uView.w * scale);
  float on = smoothstep(0., .08, load), power = on * mix(.55, 1., load);
  float flick = .86 + .09 * sin(TAU * uTime * 4703. + aSite.x * 9.)
                    + .05 * sin(TAU * uTime * 7919. + aSite.z * 11.);
  // Bent-over plume: fast buoyant exit, then the shared wind takes over.
  float rise = .18 + .28 * clamp(load + (h.x - .5) * .24, 0., 1.);
  mat4 island=uFrame*modelMatrix;
  vec2 root=(island*vec4(aSite.xyz,1.)).xz;
  float speed=length(uWind.xz);
  vec2 lee=uWind.xz/max(speed,.001);
  float gust=windPulse(root,lee,uGust);
  vec3 breeze=vec3(dot(lee,normalize(island[0].xz)),0.,dot(lee,normalize(island[2].xz)))
    * speed*(.62+.38*gust);
  float veer = sin(TAU * uTime * 197. + dot(aSite.zx, uWind.xz) * 1.3);
  float ang = TAU * h.y + a * (kind > 1.5 ? 5. : 1.2);
  vec3 off = vec3(0., rise * a * (1.55 - .55 * a), 0.);
  off.y *= 1.-.81*length(breeze)*smoothstep(.0,.63,a);
  off += breeze * rise * (.19 * a + 1.12 * a * a);
  off += vec3(-breeze.z, 0., breeze.x) * rise * .1 * veer * a * a;
  off += vec3(cos(ang), 0., sin(ang)) * sqrt(h.z) * (.005 + .05 * a);

  float r, opacity, heat = 0.;
  if (kind < 1.5) {
    float grow = mix(.85, kind < .5 ? 3.1 : 2.2, pow(a, .75));
    r = max(.027 * grow * mix(.78, 1., load) * (.88 + .24 * h.w), 1.2 * px);
    opacity = (kind < .5 ? .62 : .5) * power * smoothstep(0., .07, a) * (1. - a) * (1. - .3 * a);
    if (kind > .5) heat = exp(-6.5 * a) * power * flick;
  } else if (kind < 2.5) {
    r = max(.007, 1.5 * px);                     // sparks never fall below a pixel
    opacity = on * step(h.w, .1 + .22 * load) * smoothstep(0., .05, a) * (1. - a)
            * (.75 + .25 * sin(a * 38. + h.y * 40.)) * sqrt(.007 / r);
    if (opacity <= 0.) r = 0.;                   // idle spark: degenerate quad
    heat = 1. - a;
  } else {
    r = .0245; opacity = 1.; heat = power * flick;
    off = vec3(position.x * r, .002, position.y * r);  // flat disc in the vent mouth
  }
  vec4 mv = viewMatrix * modelMatrix * vec4(aSite.xyz + off, 1.);
  if (kind < 2.5) mv.xyz += vec3(position.xy, .6) * r * scale; // ortho: z bias has no parallax
  vQ = position.xy; vH = h; vK = vec3(kind, off.y, r);
  vS = vec4(a, opacity, heat, r / px);
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `${COMMON}
const vec2 E = vec2(1., 0.);
float H(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) {
  vec3 i = floor(p), f = p - i; f = f * f * (3. - 2. * f);
  return mix(
    mix(mix(H(i), H(i + E.xyy), f.x), mix(H(i + E.yxy), H(i + E.xxy), f.x), f.y),
    mix(mix(H(i + E.yyx), H(i + E.xyx), f.x), mix(H(i + E.yxx), H(i + E.xxx), f.x), f.y), f.z);
}
// Output is linear HDR with premultiplied alpha; alpha 0 means purely additive light.
void main() {
  float d2 = dot(vQ, vQ), a = vS.x;
  if (d2 >= 1.) discard;
  if (vK.x > 2.5) {
    vec2 o = 1.6 * vec2(cos(TAU * uTime * 401.), sin(TAU * uTime * 277.));
    float m = noise(vec3(vQ * 1.8 + o + vH.xy * 30., vH.z * 30.)) + .25 * (1. - d2);
    float e = (1. - smoothstep(.45, 1., d2)) * vS.z;
    gl_FragColor = vec4(mix(vec3(.9, .11, .012), vec3(3.6, 1.3, .24), smoothstep(.25, .8, m)) * e, .7 * e);
    return;
  }
  if (vK.x > 1.5) {
    vec3 core = mix(vec3(5., .7, .06), vec3(9., 4.2, 1.1), vS.z) * exp(-22. * d2);
    vec3 halo = vec3(.56, .08, .007) * (exp(-5. * d2) - exp(-5.));
    gl_FragColor = vec4((core + halo) * vS.y, 0.);
    return;
  }
  // Treat the quad as a sphere in world axes, so orbiting reveals new sides of each puff.
  vec3 n = vec3(vQ, sqrt(1. - d2)), w = (vec4(n, 0.) * viewMatrix).xyz;
  vec3 q = (w - uWind * dot(w, uWind) * .55 * a) * 1.55 + vH.xyz * 37. - vec3(0., 1.4 * a, 0.);
  float f1 = noise(q);
  float f2 = mix(.5, noise(q * 2.3 + f1 * 1.4), smoothstep(1., 3., vS.w * .28));
  float f3 = mix(.5, 1. - abs(2. * noise(q * 5.3 + f2 * 2.) - 1.), smoothstep(1., 3., vS.w * .12));
  float f = f1 * .48 + f2 * .34 + f3 * .18;
  float dens = smoothstep(0., .62, n.z + (f - .5) * 1.9 - mix(.12, .55, a)) * smoothstep(0., .5, 1. - d2);
  float alpha = dens * vS.y * smoothstep(-.014, .01, vK.y + w.y * vK.z); // soft lip at the vent
  float lit = clamp(.5 + .5 * dot(w, SUN) + (f - .5) * 1.1, 0., 1.);
  lit = smoothstep(.12, .95, lit) * mix(.72, 1., smoothstep(0., .25, a));
  vec3 col = vK.x < .5 ? mix(vec3(.36, .43, .54), vec3(.98, .94, .87), lit) + .06 * (1. - dens)
                       : mix(vec3(.055, .05, .05), vec3(.36, .31, .27), lit);
  col *= uLight;
  col += vec3(3.2, .72, .1) * vS.z * smoothstep(.3, .75, f1);
  gl_FragColor = vec4(col * alpha, alpha);
}`;

const random = (s: number) => (): number => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const milli = (v: number): number => Math.round(v * 1000);

export function stacks(
  sites: readonly Site[],
  seed: number,
): { root: T.Group; tick(seconds: number, still: boolean): void } {
  const root = new T.Group();
  const throats: number[] = [],
    puffs: number[] = [],
    embers: number[] = [];
  const box = new T.Box3(),
    point = new T.Vector3();
  for (const s of sites) {
    if (!(s.load > 0) || !Number.isFinite(s.x + s.y + s.z)) continue;
    box.expandByPoint(point.set(s.x, s.y, s.z));
    // Keyed by position: rebuilding with other vents or loads never reshuffles this one.
    const rnd = random(
      Math.imul(milli(s.x), 73856093) ^
        Math.imul(milli(s.y), 83492791) ^
        Math.imul(milli(s.z), 19349663) ^
        Math.imul(milli(seed), 0x9e3779b1),
    );
    const add = (to: number[], phase: number, cycles: number, kind: number): void => {
      to.push(s.x, s.y, s.z, Math.min(s.load, 1), phase, cycles, rnd(), kind);
    };
    const count = s.hot ? 16 : 18;
    const cycles = Math.round(LOOP / (s.hot ? 4.5 + 1.5 * rnd() : 6.5 + 2.5 * rnd()));
    for (let i = 0; i < count; i++) add(puffs, (i + 0.6 * rnd()) / count, cycles, s.hot ? SMOKE : STEAM);
    if (!s.hot) continue;
    add(throats, 0, 1, THROAT);
    for (let i = 0; i < 4; i++) add(embers, 0.999 * rnd(), Math.round(LOOP / (1.7 + 0.9 * rnd())), EMBER);
  }
  if (puffs.length === 0) return { root, tick: () => undefined };

  const rows = new T.InstancedInterleavedBuffer(new Float32Array([...throats, ...puffs, ...embers]), 8);
  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute(
    'position',
    new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  geometry.setAttribute('aSite', new T.InterleavedBufferAttribute(rows, 4, 0));
  geometry.setAttribute('aPuff', new T.InterleavedBufferAttribute(rows, 4, 4));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.instanceCount = rows.count;
  geometry.boundingSphere = box.getBoundingSphere(new T.Sphere());
  geometry.boundingSphere.radius += 0.8; // tallest, most wind-bent plume

  const uTime = { value: 0 },
    uView = { value: new T.Vector4(0, 0, 1920, 1080) },
    uWind = { value: new T.Vector3(0.8, 0, -0.6) },
    uFrame = { value: new T.Matrix4() },
    uGust = { value: 0 },
    uLight = { value: 1 };
  const material = new T.ShaderMaterial({
    uniforms: { uTime, uView, uWind, uLight, uFrame, uGust },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = 'stacks';
  mesh.raycast = () => undefined; // smoke never steals a pick
  mesh.onBeforeRender = (renderer, scene) => {
    renderer.getCurrentViewport(uView.value);
    const open = openAir(scene);
    if (open) {
      uWind.value.copy(open.wind);
      uFrame.value.copy(open.frame);
      uGust.value = open.seconds * GUST_RATE;
      uLight.value = open.light;
      material.uniformsNeedUpdate = true;
    }
  };
  root.add(mesh);
  return {
    root,
    tick(seconds, still) {
      if (still || !Number.isFinite(seconds)) return;
      uTime.value = (((seconds % LOOP) + LOOP) % LOOP) / LOOP;
    },
  };
}
