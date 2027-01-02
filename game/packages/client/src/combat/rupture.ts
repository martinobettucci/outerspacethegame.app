/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2/§3/§4/§7/§8 | docs/OVERHAUL.md §O1 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import * as T from 'three';

// Expand in view space at the depth of the impact. Foreground armour
// still occludes the cloud when the operator rotates behind the target.
const vertexShader = `
varying vec2 vUv;
uniform float span;
void main(){
  vUv=uv;
  vec4 centre=modelViewMatrix*vec4(0.,0.,0.,1.);
  centre.xy+=position.xy*span;
  gl_Position=projectionMatrix*centre;
}`;

// A replay must reproduce the same hot veins, expanding envelope,
// embers and cooling curve on every seek. No frame-to-frame history.
const fragmentShader = `
precision highp float;
varying vec2 vUv;
uniform float t;
uniform float seed;

const mat3 ROT = mat3(0.0, 0.8, 0.6, -0.8, 0.36, -0.48, -0.6, -0.48, 0.64);

vec4 hash4(vec4 n) {
  n = fract(n * 0.1031);
  n *= n + 33.33;
  n *= n + n;
  return fract(n);
}
float vfield(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  vec4 n = vec4(0.0, 1.0, 157.0, 158.0) + dot(i, vec3(1.0, 157.0, 113.0));
  vec4 m = mix(hash4(n), hash4(n + 113.0), f.z);
  vec2 e = mix(m.xz, m.yw, f.x);
  return mix(e.x, e.y, f.y);
}
float billow(vec3 x) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++) {
    s += a * abs(2.0 * vfield(x) - 1.0);
    x = ROT * x * 2.03 + 1.7;
    a *= 0.5;
  }
  return s;
}
vec3 fire(float T) {
  vec3 c = mix(vec3(0.0), vec3(0.55, 0.10, 0.022), smoothstep(0.03, 0.38, T));
  c = mix(c, vec3(2.1, 0.72, 0.16), smoothstep(0.30, 0.68, T));
  return mix(c, vec3(5.5, 3.6, 1.9), smoothstep(0.65, 1.0, T));
}
void main() {
  vec2 p = vUv - 0.5;
  float r = length(p);
  if (r >= 0.45 || t < 0.0 || t >= 1.15) { gl_FragColor = vec4(0.0); return; }

  float ang = 6.2831853 * fract(seed * 0.7548 + 0.13);
  vec2 ax = vec2(cos(ang), sin(ang));
  vec3 so = 9.0 * fract(seed * vec3(0.731, 0.417, 0.913) + vec3(0.37, 0.61, 0.19));
  float grow = 1.0 - exp(-5.5 * t);
  float cool = exp(-2.4 * t);
  float R = mix(0.03, 0.28, grow) + 0.026 * t;
  vec2 q = (p - ax * 0.02 * grow) / R;
  float len = length(q);
  float d = len - 0.2 * dot(q, ax);

  vec3 s = vec3(q, sqrt(max(0.0, 1.9 - d * d)) - 0.7 * t) + so;
  vec2 w = vec2(vfield(s * 1.7), vfield(s * 1.7 + 5.3)) - 0.5;
  s += 0.55 * vec3(w, w.x - w.y);
  float b = billow(s * 2.2);
  float n1 = vfield(s * 4.0);
  float n2 = vfield(s * 4.0 + vec3(-q, 0.5) * 0.4);
  float lit = clamp(0.85 + 1.5 * (n1 - n2), 0.3, 1.7);
  float body = 1.0 - d + 0.7 * (b - 0.35) + 0.35 * w.x - 0.75 * smoothstep(0.35, 1.15, t);
  float dens = smoothstep(0.0, 0.22, body);
  float temp = cool * (1.15 - 0.55 * d) + 0.8 * (0.36 - b) * (0.35 + 0.65 * cool);
  vec3 col = fire(temp) * dens * lit;

  vec2 dir = q / max(len, 0.001) + 0.22 * w;
  float ridge = 1.0 - abs(2.0 * vfield(vec3(dir * 6.0, d * 0.9 - 0.4 * t) + so) - 1.0);
  float fine = vfield(vec3(dir * 17.0, d * 2.5 - t) + so);
  float reach = 0.9 + 0.45 * vfield(vec3(dir * 2.3, 4.0) + so);
  float tend = pow(max(0.0, ridge), 7.0) * (0.35 + 0.9 * fine) * smoothstep(0.35, 0.8, d);
  tend *= (1.0 - smoothstep(0.7, reach, d)) * smoothstep(0.02, 0.12, t);
  col += 1.2 * tend * fire(cool * 0.95 + 0.14 - 0.25 * (d - 0.8));

  vec2 c = p - ax * 0.012;
  c = vec2(dot(c, ax) * 0.75, dot(c, vec2(-ax.y, ax.x)) * 1.25);
  float cd = length(c) / mix(0.025, 0.10, 1.0 - exp(-9.0 * t));
  cd = max(0.0, cd + 1.1 * (b - 0.35) + 0.8 * w.y);
  float core = exp(-1.6 * cd * cd);
  float vein = 1.0 - smoothstep(0.0, 0.14, abs(2.0 * n1 - 1.0));
  col += mix(vec3(8.0, 4.6, 2.0), vec3(10.0, 9.0, 7.8), core) * core * exp(-5.5 * t);
  col += vec3(5.0, 2.6, 0.9) * vein * exp(-0.6 * cd * cd) * exp(-4.5 * t);

  col += vec3(7.0, 5.9, 4.6) * exp(-260.0 * r * r) * exp(-16.0 * t);
  float sx = 1.0 - smoothstep(0.0, 0.08 + 0.34 * smoothstep(0.0, 0.06, t), abs(p.x + 0.015 * ax.x));
  float sy = exp(-abs(p.y) * 420.0) + 0.16 * exp(-abs(p.y) * 90.0);
  col += vec3(4.6, 3.5, 2.5) * sx * sx * sy * (1.0 - smoothstep(0.08, 0.24, t));

  float Re = 0.03 + 0.41 * (1.0 - exp(-3.2 * t));
  for (int i = 0; i < 3; i++) {
    float fi = float(i), N = 8.0 + 5.0 * fi;
    vec2 g = p / (Re * (1.0 - 0.13 * fi)) * N + so.xy;
    vec2 id = floor(g);
    vec4 h = hash4(vec4(0.0, 211.0, 431.0, 677.0) + dot(id, vec2(1.0, 157.0)) + 97.0 * fi);
    vec2 pos = id + 0.3 + 0.4 * h.xy;
    vec2 v = (pos - so.xy) / N;
    float vl = length(v);
    vec2 u = v / max(vl, 0.001), k = g - pos;
    vec2 l = vec2(dot(k, u) / 0.28, dot(k, vec2(-u.y, u.x)) / (0.06 + 0.05 * h.w));
    float em = max(0.0, 1.0 - dot(l, l));
    em *= em * step(0.62, h.z) * (1.0 - smoothstep(0.72, 1.0, vl)) * smoothstep(0.06, 0.22, t);
    float flick = 0.8 + 0.2 * sin(t * (17.0 + 20.0 * h.x) + 6.2831853 * h.y);
    col += 1.8 * em * flick * fire(0.92 * exp(-(0.55 + 0.9 * h.w) * t));
  }

  float fade = (1.0 - smoothstep(0.70, 1.15, t)) * (1.0 - smoothstep(0.37, 0.45, r));
  vec3 radiance = max(col, vec3(0.0)) * fade * 0.78;
  float opacity=1.0-exp(-max(radiance.x,max(radiance.y,radiance.z)));
  gl_FragColor=vec4(radiance,opacity);
}
`;
export function rupture(hit: T.Vector3, seed: number) {
  const uniforms = { t: { value: 0 }, seed: { value: seed }, span: { value: 1 } };
  const model = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      transparent: true,
      premultipliedAlpha: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  model.name = 'Plasma envelope';
  model.frustumCulled = false;
  model.position.copy(hit);
  model.visible = false;
  return {
    model,
    draw(age: number, lost: boolean) {
      model.visible = age >= 0 && age < 1.15;
      uniforms.t.value = age;
      uniforms.span.value = lost ? 4.8 : 2.86;
    },
  };
}
