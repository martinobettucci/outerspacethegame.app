/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
import * as T from 'three';

const VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vP;
void main() {
  vP = position.xy;
  // View-space origin plus an unrotated offset: always faces the camera, keeps world scale.
  vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  mv.xy += position.xy * vec2(length(modelViewMatrix[0].xyz), length(modelViewMatrix[1].xyz));
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;

const FRAG = /* glsl */ `
#include <logdepthbuf_pars_fragment>
uniform vec4 uSweep; // x0, gain0, x1, gain1
uniform vec3 uSeed;  // grain offset xy, ghost jitter
varying vec2 vP;

float hash12(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x),
             mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y);
}
// Signed grain octave, faded out before its cells fall below the pixel grid.
float octave(vec2 p, float freq, float px) {
  float seen = 1.0 - smoothstep(0.35, 0.9, freq * px);
  return seen * (2.0 * vnoise(p * freq + uSeed.xy) - 1.0);
}
// Soft lens ghost: red disperses outward and blue inward from the core.
vec3 ghost(vec2 p, float cx, float w, vec2 px) {
  vec2 s = sqrt(vec2(w * w, 0.81 * w * w) + 0.36 * px * px);
  vec3 dx = (vec3(p.x - cx) - sign(cx) * vec3(0.03, 0.0, -0.03)) / s.x;
  float dy = p.y / s.y;
  return exp(-0.5 * (dx * dx + dy * dy));
}
float sweepAt(float x, vec2 lane) {
  float d = (x - lane.x) / 0.13;
  return lane.y * exp(-0.5 * d * d);
}
void main() {
  #include <logdepthbuf_fragment>
  vec2 px = fwidth(vP);
  float ax = abs(vP.x);

  // Sweeps lift only the wings, so the core never pulses.
  float lift = (sweepAt(vP.x, uSweep.xy) + sweepAt(vP.x, uSweep.zw)) * smoothstep(0.04, 0.22, ax);
  float grain = 0.6 * octave(vP, 14.0, px.x) + 0.4 * octave(vP, 56.0, px.x);

  // Filament: width is convolved with the pixel footprint so it cannot shimmer.
  float w = 0.010 + 0.012 * exp(-9.0 * ax);
  float fil = exp(-0.5 * vP.y * vP.y / (w * w + 0.30 * px.y * px.y));
  float fall = 0.55 * exp(-2.6 * ax) + 0.45 / (1.0 + 90.0 * ax * ax);
  float streak = 0.7 * fall * fil * (1.0 + 0.22 * grain) * (1.0 + 0.7 * lift);

  vec2 cs = sqrt(vec2(0.0020, 0.0009) + 0.36 * px * px);
  vec2 cd = vP / cs;
  float core = 0.95 * exp(-0.5 * dot(cd, cd));
  float halo = 0.06 * exp(-11.0 * length(vP * vec2(1.0, 1.6)));

  vec3 ghosts = 0.110 * ghost(vP, -0.34 + uSeed.z, 0.045, px)
              + 0.085 * ghost(vP, 0.46 + uSeed.z, 0.060, px)
              + 0.060 * ghost(vP, -0.66 + uSeed.z, 0.050, px);
  ghosts *= vec3(1.0, 0.70, 0.62) * (1.0 + 0.7 * grain) * (1.0 + 0.9 * lift);

  vec3 amber = vec3(1.0, 0.52, 0.14);
  vec3 warm = vec3(1.0, 0.90, 0.74);
  vec3 col = mix(amber, warm, 0.6 * exp(-9.0 * ax)) * streak + amber * halo + ghosts + warm * core;
  col = 1.0 - exp(-1.35 * col); // photographic shoulder, never exceeds 1

  // Exactly zero on every quad edge.
  col *= (1.0 - smoothstep(0.55, 1.0, ax)) * (1.0 - smoothstep(0.12, 0.24, abs(vP.y)));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  // Move energy into alpha: identical additive RGB, clean on transparent canvases.
  float peak = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b));
  gl_FragColor = vec4(gl_FragColor.rgb / max(peak, 1e-5), peak);
}`;

const wrap = (x: number): number => x - Math.floor(x);

function seeded(seed: number): () => number {
  let h = (seed | 0) ^ Math.imul(((seed % 1) * 0x7fffffff) | 0, 0x9e3779b1);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let x = Math.imul(h ^ (h >>> 15), 1 | h);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function rescuePulse(seed: number): { root: T.Group; tick(t: number, still: boolean): void } {
  const rnd = seeded(seed);
  const grainSeed = new T.Vector3(rnd() * 97, rnd() * 97, (rnd() - 0.5) * 0.08);
  const phaseA = rnd();
  const phaseB = rnd();
  const sweep = new T.Vector4(0, 0, 0, 0);

  const material = new T.ShaderMaterial({
    uniforms: { uSweep: { value: sweep }, uSeed: { value: grainSeed } },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    blending: T.AdditiveBlending,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
    side: T.DoubleSide,
    forceSinglePass: true,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 0.48), material);
  mesh.raycast = () => undefined; // decorative: never intercepts chart picking
  const root = new T.Group();
  root.name = 'rescuePulse';
  root.add(mesh);

  return {
    root,
    tick(t, still) {
      if (still || !Number.isFinite(t)) {
        sweep.set(0, 0, 0, 0);
        return;
      }
      // Opposed lanes; each gain reaches zero where its position wraps.
      const a = wrap(t / 7.5 + phaseA);
      const b = wrap(t / 11 + phaseB);
      sweep.set(2 * a - 1, Math.sin(Math.PI * a), 1 - 2 * b, Math.sin(Math.PI * b));
    },
  };
}
