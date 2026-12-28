/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
// animateCanopy.ts
import * as T from 'three';
import { GUST_RATE, windPulse } from './sky/wind';

const TAU = Math.PI * 2;
const OMEGA = [GUST_RATE, 2 * GUST_RATE, 4 * GUST_RATE] as const; // gust drive, rad/s
const FLUTTER = [12 * GUST_RATE, 19 * GUST_RATE] as const; // branch and tip shimmer, rad/s
type WindUniforms = {
  cwPhase: T.IUniform<T.Vector3>;
  cwOrigin: T.IUniform<T.Vector2>;
  cwFlutter: T.IUniform<T.Vector2>;
  cwWind: T.IUniform<T.Vector3>; // world direction x, z; strength
};
const active = new WeakSet<T.InstancedMesh>();

const windGLSL = (leaf: boolean): string => /* glsl */ `
uniform vec3 cwPhase, cwWind;
uniform vec2 cwFlutter, cwOrigin;
${windPulse}
const vec3 CW_OMEGA = vec3(${OMEGA.join(', ')});
const vec3 CW_ALONG = vec3(1.04719755, 2.1, 4.2), CW_ACROSS = vec3(0.0, -0.7, 1.1);
const vec3 CW_AMP = vec3(0.14, 0.08, 0.04);
const float CW_MEAN = 0.32, CW_LEAF = ${leaf ? '1.0' : '0.0'};
// Steady-state damped spring: multiply each phasor by 1 / (1 - r^2 + 2i*zeta*r).
void cwSpring(inout vec3 re, inout vec3 im, float natural, float zeta) {
  vec3 r = CW_OMEGA / natural, a = 1.0 - r * r, b = 2.0 * zeta * r;
  vec3 d = a * a + b * b, x = (re * a + im * b) / d;
  im = (im * a - re * b) / d;
  re = x;
}
vec3 cwTurn(vec3 v, vec3 k, float a) {
  float c = cos(a);
  return v * c + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - c);
}
float cwSoft(float x, float limit) { return limit * tanh(x / limit); }
void cwWarp(inout vec3 p, inout vec3 n) {
  // The buried part and the approach to the soil are motionless.
  float h = max(0., p.y - .12);
  if (h <= 0.0 || cwWind.z <= 0.0) return;
  mat4 world = modelMatrix;
  #ifdef USE_INSTANCING
    world = modelMatrix * instanceMatrix;
  #endif
  mat3 basis = mat3(world);
  if (abs(determinant(basis)) < 1e-12) return; // zero-scaled (hidden) instance
  mat3 toLocal = inverse(basis);
  // The parent in battle scales the whole island. Keep the plot coordinates.
  vec2 root = world[3].xz;
  #ifdef USE_INSTANCING
    root = instanceMatrix[3].xz + cwOrigin;
  #endif
  float size = length(basis[1]);
  // Smooth variation: a fract() hash could separate crown, trunk and shadow by rounding.
  float id = 0.5 + 0.5 * sin(dot(root, vec2(5.3, 7.1)));
  float plotHeight = size / max(.0001,length(modelMatrix[1].xyz));
  float pace = mix(1.2, 0.85, smoothstep(0.06, 0.45, plotHeight)) * mix(0.9, 1.1, id);
  vec3 phase = cwPhase - CW_ALONG * dot(root, cwWind.xy)
    - CW_ACROSS * dot(root, vec2(-cwWind.y, cwWind.x));
  vec3 re = cos(phase), im = sin(phase);
  float front = windPulse(root, cwWind.xy, cwPhase.x);
  float load = CW_MEAN + .55 * front;
  float gust = load + dot(CW_AMP, re);
  cwSpring(re, im, 2.6 * pace, 0.55); // heavy trunk follows the gust
  float theta = cwSoft(0.98 * cwWind.z * (load + dot(CW_AMP, re)), 1.36);
  cwSpring(re, im, 4.6 * pace, 0.24); // springy canopy follows the trunk
  float flex = cwSoft(0.068 * cwWind.z * (load + dot(CW_AMP, re)), 0.14);

  vec3 up = basis[1] / size, wind = vec3(cwWind.x, 0.0, cwWind.y);
  vec3 lee = wind - up * dot(wind, up);
  lee /= max(length(lee), 1e-3);
  vec3 hinge = cross(up, lee), offset = basis[0] * p.x + basis[2] * p.z;
  // Constant-curvature arc: chord = h * sinc(angle / 2), so the trunk keeps its length.
  float angle = theta * h, mid = 0.5 * angle;
  vec3 chord = (1.0 - mid * mid / 6.0) * (up * cos(mid) + lee * sin(mid));
  vec3 delta = size * h * (chord - up) + cwTurn(offset, hinge, angle) - offset;
  // Zero on the trunk axis, so foliage stays attached; grows toward branch tips and leader.
  float radial = min(length(p.xz) / 0.25, 1.0), leader = clamp((p.y - 0.87) / 0.13, 0.0, 1.0);
  float loose = smoothstep(0.0, 0.2, h) * (radial * radial + 0.4 * leader * leader);
  float push = loose * flex;
  delta += size * (lee * push - up * 2.0 * push * push);
  float quiver = CW_LEAF * size * loose * gust * 0.007 * min(cwWind.z, 2.0);
  float branchWave = sin(cwFlutter.x + dot(p, vec3(11.0, 7.0, -9.0)) + id * 6.283);
  float tipWave = sin(cwFlutter.y + dot(p, vec3(-37.0, 29.0, 41.0)) + id * 11.0);
  delta += quiver * (up * branchWave + hinge * 0.6 * tipWave);
  n = transpose(basis) * cwTurn(transpose(toLocal) * n, hinge, angle);
  p += toLocal * delta;
}`;

function after(source: string, chunk: string, code: string): string {
  const anchor = `#include <${chunk}>`;
  if (!source.includes(anchor)) throw new Error(`animateCanopy: missing ${anchor}`);
  return source.replace(anchor, () => `${anchor}\n${code}`);
}

function bind(target: T.Material, uniforms: WindUniforms, leaf: boolean, source?: T.Material): void {
  const key = `canopy-wind-1:${leaf ? 'leaf' : 'wood'}:${source ? `lit:${source.customProgramCacheKey()}` : 'depth'}`;
  target.customProgramCacheKey = () => key;
  target.onBeforeCompile = (shader, renderer) => {
    source?.onBeforeCompile.call(target, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    let code = after(shader.vertexShader, 'common', windGLSL(leaf));
    if (source)
      code = after(code, 'beginnormal_vertex', 'vec3 cwP = position; cwWarp(cwP, objectNormal);');
    const setup = source ? '' : 'vec3 cwP = position, cwN = vec3(0.0, 1.0, 0.0); cwWarp(cwP, cwN);';
    shader.vertexShader = after(code, 'begin_vertex', `${setup} transformed += cwP - position;`);
  };
}

function install(mesh: T.InstancedMesh, uniforms: WindUniforms, leaf: boolean): () => void {
  const { material, customDepthMaterial, frustumCulled } = mesh;
  const adapt = (source: T.Material): T.Material => {
    const copy = source.clone();
    if (source.defines) copy.defines = { ...source.defines }; // Standard.copy() resets these
    bind(copy, uniforms, leaf, source);
    return copy;
  };
  const lit = Array.isArray(material) ? material.map(adapt) : adapt(material);
  const first = Array.isArray(material) ? material[0] : material;
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  if (first instanceof T.MeshStandardMaterial) {
    depth.map = first.map;
    depth.alphaMap = first.alphaMap;
    depth.alphaTest = first.alphaTest;
  }
  bind(depth, uniforms, leaf);
  mesh.material = lit;
  mesh.customDepthMaterial = depth;
  mesh.frustumCulled = false; // CPU bounds do not include GPU sway
  active.add(mesh);
  return () => {
    if (mesh.material === lit) mesh.material = material;
    if (mesh.customDepthMaterial === depth) mesh.customDepthMaterial = customDepthMaterial;
    mesh.frustumCulled = frustumCulled;
    for (const owned of [lit, depth].flat()) owned.dispose();
    active.delete(mesh);
  };
}

function randomFrom(seed: number): () => number {
  let a = Math.trunc(seed * 4096) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function animateCanopy(
  crowns: T.InstancedMesh,
  trunks: T.InstancedMesh | undefined,
  seed: number,
  strength: number,
): { tick(seconds: number, still: boolean): void; blow(heading: number, gale: number, origin?: { x: number; z: number }): void; dispose(): void } {
  if (active.has(crowns) || (trunks && active.has(trunks)))
    throw new Error('animateCanopy: mesh already animated');
  const random = randomFrom(seed);
  const heading = random() * TAU;
  const start = [0, random() * TAU, random() * TAU, random() * TAU, random() * TAU] as const;
  const power = T.MathUtils.clamp(Number.isFinite(strength) ? strength : 0, 0, 4);
  const phase = new T.Vector3(start[0], start[1], start[2]);
  const flutter = new T.Vector2(start[3], start[4]);
  const wind = new T.Vector3(Math.cos(heading), Math.sin(heading), power);
  const uniforms: WindUniforms = {
    cwPhase: { value: phase },
    cwOrigin: { value: new T.Vector2() },
    cwFlutter: { value: flutter },
    cwWind: { value: wind },
  };
  const restore = [install(crowns, uniforms, true)];
  if (trunks) restore.push(install(trunks, uniforms, false));
  let clock = 0,
    offset = 0,
    frozen = false,
    disposed = false;
  const at = (rate: number, initial: number): number => (rate * clock + initial) % TAU;
  return {
    tick(seconds, still) {
      if (disposed || !Number.isFinite(seconds)) return;
      if (still) {
        frozen = true;
        return;
      }
      if (frozen) {
        offset = seconds - clock;
        frozen = false;
      } // resume from the held pose
      clock = seconds - offset;
      phase.set(at(OMEGA[0], start[0]), at(OMEGA[1], start[1]), at(OMEGA[2], start[2]));
      flutter.set(at(FLUTTER[0], start[3]), at(FLUTTER[1], start[4]));
    },
    /** The wind of the world, 0 to 1. A calm leaves a slow breath, a gale bends the trunks. */
    blow(heading, gale, origin) {
      uniforms.cwOrigin.value.set(origin?.x ?? 0, origin?.z ?? 0);
      wind.set(Math.cos(heading), Math.sin(heading), power * T.MathUtils.clamp(gale, 0, 1));
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const undo of restore) undo();
    },
  };
}
