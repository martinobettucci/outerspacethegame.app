/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';

const SIZE = 160;
const PLANE_Y = -12;
const LOOP_SECONDS = 1200;
const STORM_COUNT = 6;
const TAU = Math.PI * 2;

const vertexShader = /* glsl */ `
out vec2 vP;
flat out vec3 vV;

void main() {
  // Root-space XZ of the plane; uv (0.5, 0.5) is directly below the platform.
  vP = (uv - 0.5) * vec2(${SIZE.toFixed(1)}, -${SIZE.toFixed(1)});

  // Orthographic view: one direction (towards the camera) for every fragment.
  vec3 toCamera = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  vec3 l = normalize(transpose(mat3(modelMatrix)) * toCamera);
  vV = vec3(l.x, l.z, -l.y);

  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const fragmentShader = /* glsl */ `
uniform float uPhase;
uniform uint uSeed;
uniform vec4 uShape;
uniform vec4 uStorms[${STORM_COUNT}];

in vec2 vP;
flat in vec3 vV;

const vec2 PLANET_XZ = vec2(2.0, -18.0);
const float PLANET_R = 12.5;
const float RING_IN = 1.42;
const float RING_OUT = 2.0;
const vec3 SUN = normalize(vec3(-0.715, -0.657, 0.233));
const vec3 AXIS = normalize(vec3(-0.432, 0.804, -0.408));
const vec3 EQ_A = normalize(cross(AXIS, vec3(0.0, 0.0, 1.0)));
const vec3 EQ_B = cross(EQ_A, AXIS);
const mat3 OCTAVE_TURN = mat3(
   0.00,  0.80,  0.60,
  -0.80,  0.36, -0.48,
  -0.60, -0.48,  0.64
);

float sq(float x) { return x * x; }

// ---------------------------------------------------------------- noise ----

uint hash(ivec3 p) {
  uvec3 q = uvec3(p);
  uint h = uSeed ^ (q.x * 1597334673u) ^ (q.y * 3812015801u) ^ (q.z * 2798796415u);
  h = (h ^ (h >> 16)) * 2246822519u;
  h = (h ^ (h >> 13)) * 3266489917u;
  return h ^ (h >> 16);
}

vec3 unpack(uint h) {
  return vec3(uvec3(h, h >> 10, h >> 20) & 1023u) / 1023.0;
}

float corner(ivec3 cell, vec3 f) {
  return dot(unpack(hash(cell)) * 2.0 - 1.0, f);
}

float gnoise(vec3 p) {
  vec3 base = floor(p);
  ivec3 i = ivec3(base);
  vec3 f = p - base;
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float x00 = mix(corner(i, f),
                  corner(i + ivec3(1, 0, 0), f - vec3(1.0, 0.0, 0.0)), u.x);
  float x10 = mix(corner(i + ivec3(0, 1, 0), f - vec3(0.0, 1.0, 0.0)),
                  corner(i + ivec3(1, 1, 0), f - vec3(1.0, 1.0, 0.0)), u.x);
  float x01 = mix(corner(i + ivec3(0, 0, 1), f - vec3(0.0, 0.0, 1.0)),
                  corner(i + ivec3(1, 0, 1), f - vec3(1.0, 0.0, 1.0)), u.x);
  float x11 = mix(corner(i + ivec3(0, 1, 1), f - vec3(0.0, 1.0, 1.0)),
                  corner(i + ivec3(1, 1, 1), f - vec3(1.0, 1.0, 1.0)), u.x);
  return mix(mix(x00, x10, u.y), mix(x01, x11, u.y), u.z);
}

// foot is the pixel footprint in noise units. Octaves the pixel grid cannot
// resolve fade out instead of turning into sparkle.
float fbm(vec3 p, int octaves, float foot) {
  float sum = 0.0;
  float amp = 1.0;
  for (int i = 0; i < octaves; i++) {
    float keep = 1.0 - smoothstep(0.25, 0.75, foot);
    if (keep <= 0.0) break;
    sum += amp * keep * gnoise(p);
    p = OCTAVE_TURN * p * 2.07 + 17.3;
    foot *= 2.07;
    amp *= 0.5;
  }
  return sum;
}

// ----------------------------------------------------------------- sky -----

// Stars are points at plane-parallel depths, drawn round in screen space.
vec3 stars(vec2 g, vec3 V, float cell, int salt, float density,
           float radius, float gain, float px) {
  vec2 id = floor(g / cell);
  uint h = hash(ivec3(ivec2(id), salt));
  vec3 a = unpack(h);
  if (a.x > density) return vec3(0.0);
  vec3 b = unpack(hash(ivec3(ivec2(id), salt + 101)));

  vec2 d = g - (id + 0.5 + (b.xy - 0.5) * 0.6) * cell;
  float aperture = 1.0 - smoothstep(0.11, 0.20, length(d) / cell);
  if (aperture <= 0.0) return vec3(0.0);

  vec3 e = vec3(d.x, 0.0, d.y);
  e -= V * dot(e, V);
  float dist2 = dot(e, e);

  float mag = pow(a.y, 7.0);
  float wanted = radius * (0.65 + 0.75 * mag);
  float sigma = max(wanted, 0.75 * px);
  float energy = sq(wanted / sigma);
  float core = exp(-0.5 * dist2 / sq(sigma));
  float bloom = 0.10 * mag * exp(-sqrt(dist2) / (3.2 * sigma));

  // Integer harmonics of uPhase keep the loop seamless.
  float beat = float(170u + (h & 63u));
  float breathe = 1.0 + 0.06 * sin(uPhase * beat + b.z * 6.2831853);
  vec3 tint = mix(vec3(1.0, 0.79, 0.61), vec3(0.70, 0.83, 1.0),
                  smoothstep(0.08, 0.85, a.z));
  return tint * (gain * (0.07 + 1.7 * mag) * energy * (core + bloom)
                 * aperture * breathe);
}

vec3 sky(vec3 V, float px) {
  vec2 slope = V.xz / max(V.y, 0.2);

  vec2 g = vP - slope * 46.0;
  float cloud = fbm(vec3(g * 0.045, uShape.y), 3, 0.0);
  float dust = fbm(vec3(g * 0.11 + 9.0, uShape.z), 2, 0.0);
  float density = smoothstep(-0.25, 0.65, cloud)
                * (1.0 - 0.65 * smoothstep(-0.05, 0.45, dust));

  vec3 c = vec3(0.0022, 0.0032, 0.0058);
  c += density * mix(vec3(0.010, 0.013, 0.021), vec3(0.024, 0.018, 0.016),
                     smoothstep(0.10, 0.60, cloud));

  c += stars(vP - slope * 80.0, V, 0.46, 11, 0.62, 0.011, 0.55, px)
       * (0.35 + 1.25 * density);
  c += stars(vP - slope * 38.0, V, 0.80, 23, 0.55, 0.015, 0.85, px);
  c += stars(vP - slope * 14.0, V, 1.50, 37, 0.42, 0.021, 1.35, px);
  c += stars(vP - slope * 3.0, V, 3.10, 53, 0.34, 0.032, 2.20, px);
  return c;
}

// ---------------------------------------------------------------- rings ----

float ringDensity(float r, float w) {
  float x = (r - RING_IN) / (RING_OUT - RING_IN);
  if (x <= 0.0 || x >= 1.0) return 0.0;
  w = clamp(w, 0.0001, 0.25);
  float soft = 2.0 * max(w, 0.02);
  float edge = smoothstep(0.0, soft, x) * (1.0 - smoothstep(1.0 - soft, 1.0, x));

  float d = 0.50 + 0.20 * sin(x * 9.0 + uShape.x);
  d += 0.17 * cos(x * 74.0 + 2.5 * sin(x * 13.0 + uShape.y)) * exp(-sq(w * 50.0));
  d += 0.11 * cos(x * 173.0 + uShape.z) * exp(-sq(w * 87.0));

  float wideGap = max(0.018, w);
  float fineGap = max(0.007, w);
  d *= 1.0 - 0.92 * (0.018 / wideGap) * exp(-sq((x - 0.63) / wideGap));
  d *= 1.0 - 0.80 * (0.007 / fineGap) * exp(-sq((x - 0.85) / fineGap));
  return edge * clamp(d, 0.0, 1.0);
}

// --------------------------------------------------------------- planet ----

vec3 planet(vec3 n, float mu, float px) {
  float foot = px / max(mu, 0.08);

  // Solid rotation plus bounded shear, so clouds never wind up over time.
  vec3 l = vec3(dot(n, EQ_A), dot(n, AXIS), dot(n, EQ_B));
  float spin = uPhase + 0.07 * sin(l.y * 11.0 + uShape.x) * sin(uPhase * 6.0);
  float cs = cos(spin);
  float sn = sin(spin);
  vec3 p = vec3(cs * l.x + sn * l.z, l.y, cs * l.z - sn * l.x);

  float eye = 0.0;
  float collar = 0.0;
  for (int i = 0; i < ${STORM_COUNT}; i++) {
    vec4 storm = uStorms[i];
    vec3 d = p - storm.xyz;
    d.y *= 1.7;
    float f = sq(max(0.0, 1.0 - dot(d, d) / sq(storm.w)));
    if (f > 0.0) {
      float turn = sign(storm.y) * f
                 * (2.6 + 0.3 * sin(uPhase * 9.0 + float(i)));
      float ct = cos(turn);
      p = p * ct + cross(storm.xyz, p) * sin(turn)
        + storm.xyz * dot(storm.xyz, p) * (1.0 - ct);
      eye = max(eye, smoothstep(0.50, 0.95, f));
      collar = max(collar, 4.0 * f * (1.0 - f));
    }
  }

  // 2 + 3 octaves: five in total for a planet fragment.
  vec3 drift = 0.25 * vec3(sin(uPhase * 8.0), 0.0, cos(uPhase * 8.0));
  float warp = fbm(p * vec3(2.4, 5.5, 2.4) + uShape.y, 2, foot * 5.5);
  float y = p.y + 0.05 * warp;
  float detail = fbm(vec3(p.x * 3.6, y * 14.0, p.z * 3.6)
                     + warp * 0.7 + uShape.z + drift, 3, foot * 14.0);
  float zones = sin(y * 15.0 + uShape.w + 1.6 * sin(y * 5.3 + uShape.x));
  float tone = 0.5 + 0.30 * zones + 0.55 * detail + 0.12 * warp;

  vec3 albedo = mix(vec3(0.075, 0.165, 0.235), vec3(0.34, 0.52, 0.62),
                    smoothstep(0.05, 0.62, tone));
  albedo = mix(albedo, vec3(0.74, 0.80, 0.80), smoothstep(0.55, 1.05, tone));
  float sand = smoothstep(0.35, 0.95, sin(y * 8.0 + uShape.y) + 0.5 * detail);
  albedo = mix(albedo, vec3(0.53, 0.46, 0.39), 0.30 * sand);
  albedo *= 1.0 - 0.28 * collar * (1.0 - eye);
  albedo = mix(albedo, vec3(0.80, 0.83, 0.80), 0.55 * eye);

  // Cloud height nudges the terminator so high tops catch the last light.
  float ndl = dot(n, SUN) + 0.07 * (tone - 0.5);
  float day = smoothstep(-0.10, 0.30, ndl) * (0.30 + 0.70 * clamp(ndl, 0.0, 1.0));

  // March towards the sun onto the ring plane for the ring shadow.
  float sunTilt = dot(SUN, AXIS);
  float k = -dot(n, AXIS) / sunTilt;
  if (k > 0.0) {
    float w = foot / (abs(sunTilt) * (RING_OUT - RING_IN));
    day *= 1.0 - 0.62 * ringDensity(length(n + SUN * k), max(w, 0.012));
  }

  vec3 light = 1.65 * mix(vec3(1.05, 0.48, 0.24), vec3(1.0, 0.97, 0.92),
                          smoothstep(-0.06, 0.34, ndl));
  return albedo * (light * day * mix(0.62, 1.0, sqrt(mu))
                   + vec3(0.006, 0.010, 0.017));
}

// Continuous across the limb, so the edge has no seam.
vec3 atmosphere(float x, float facing, float px) {
  float amber = x > 0.0 ? exp(-x / 0.012) : exp(x / 0.045);
  float peach = x > 0.0 ? exp(-x / 0.034) : exp(x / 0.020);
  float cool = exp(-abs(x) / 0.085);
  float width = max(0.0035, px);
  float haze = (0.0035 / width) * exp(-sq((x - 0.021) / width));
  vec3 c = vec3(1.00, 0.55, 0.29) * amber * 0.85
         + vec3(0.72, 0.45, 0.40) * peach * 0.22
         + vec3(0.22, 0.42, 0.56) * cool * 0.10
         + vec3(0.80, 0.66, 0.50) * haze * 0.22;
  return c * (0.035 + smoothstep(-0.55, 0.75, facing));
}

// Extended Reinhard with a soft white point.
vec3 toneMap(vec3 c) {
  return clamp(c * (1.0 + c / 16.0) / (1.0 + c), 0.0, 1.0);
}

void main() {
  vec3 V = vV;

  // Offset from the planet centre, perpendicular to the view, in radii.
  vec3 q = vec3(vP.x - PLANET_XZ.x, 0.0, vP.y - PLANET_XZ.y) / PLANET_R;
  vec3 o = q - V * dot(q, V);
  float rho = length(o);
  float px = max(max(length(dFdx(o)), length(dFdy(o))), 0.000001);

  // Ring-plane hit; derivatives are taken outside all branches.
  float open = dot(AXIS, V);
  float safeOpen = abs(open) < 0.01 ? (open < 0.0 ? -0.01 : 0.01) : open;
  float s = -dot(AXIS, o) / safeOpen;
  vec3 hit = o + V * s;
  float ringR = length(hit);
  float ringW = fwidth(ringR) / (RING_OUT - RING_IN);

  float cover = clamp(0.5 - (rho - 1.0) / px, 0.0, 1.0);
  vec3 color = vec3(0.0);
  if (cover < 1.0) color = sky(V, px * PLANET_R) * (1.0 - cover);
  if (cover > 0.0) {
    float mu = sqrt(max(1.0 - rho * rho, 0.0));
    color += planet(normalize(o + V * mu), mu, px) * cover;
  }
  color += atmosphere(rho - 1.0, dot(o / max(rho, 0.0001), SUN), px);

  if (ringR > RING_IN && ringR < RING_OUT) {
    float density = ringDensity(ringR, ringW) * smoothstep(0.01, 0.05, abs(open));
    density *= s > 0.0 ? 1.0 : 1.0 - cover;

    float along = dot(hit, SUN);
    float away = length(hit - SUN * along);
    float shade = along < 0.0 ? smoothstep(0.97, 1.05, away) : 1.0;
    float sameSide = smoothstep(-0.06, 0.06, open * dot(SUN, AXIS));
    float brightness = mix(0.62, 1.0, sameSide) * mix(0.025, 1.0, shade);
    vec3 tint = mix(vec3(0.64, 0.56, 0.47), vec3(0.50, 0.59, 0.64),
                    smoothstep(RING_IN, RING_OUT, ringR));

    color *= 1.0 - 0.72 * density;
    color += tint * density * (1.0 - 0.45 * density) * brightness;
  }

  gl_FragColor = vec4(toneMap(color), 1.0);
  #include <colorspace_fragment>

  // Static triangular dither, one 8-bit step wide, in output space.
  ivec2 pixel = ivec2(gl_FragCoord.xy);
  vec3 r = unpack(hash(ivec3(pixel, 7001)));
  gl_FragColor.rgb += (r.x - r.y) / 255.0;
}
`;

function hashSeed(seed: number): number {
  const finite = Number.isFinite(seed) ? seed + 0 : 0;
  const words = new Uint32Array(new Float64Array([finite]).buffer);
  return ((words[0] ?? 0) ^ Math.imul(words[1] ?? 0, 0x9e3779b1)) >>> 0;
}

function createRandom(state: number): () => number {
  let a = state;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createStorms(random: () => number): T.Vector4[] {
  return Array.from({ length: STORM_COUNT }, (_, i) => {
    const hemisphere = i % 2 === 0 ? 1 : -1;
    const y = hemisphere * (0.18 + 0.42 * random());
    const longitude = ((i + 0.7 * random()) / STORM_COUNT) * TAU;
    const radius = 0.16 + 0.16 * random();
    const flat = Math.sqrt(1 - y * y);
    return new T.Vector4(flat * Math.cos(longitude), y, flat * Math.sin(longitude), radius);
  });
}

/**
 * `seconds` is absolute elapsed time, not a delta. `still` pins the
 * composition to its opening frame. The caller owns disposal.
 */
export function terminator(seed: number): {
  root: T.Group;
  tick(seconds: number, still: boolean): void;
} {
  const random = createRandom(hashSeed(seed));
  const phase = { value: 0 };

  const material = new T.ShaderMaterial({
    name: 'Terminator',
    vertexShader,
    fragmentShader,
    toneMapped: false,
    uniforms: {
      uPhase: phase,
      uSeed: { value: Math.floor(random() * 4294967296) },
      uShape: {
        value: new T.Vector4(random() * TAU, random() * TAU, random() * TAU, random() * TAU),
      },
      uStorms: { value: createStorms(random) },
    },
  });

  const plane = new T.Mesh(new T.PlaneGeometry(SIZE, SIZE), material);
  plane.name = 'terminator-view';
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = PLANE_Y;

  const root = new T.Group();
  root.name = 'terminator';
  root.add(plane);

  return {
    root,
    tick(seconds: number, still: boolean): void {
      const time = still || !Number.isFinite(seconds) ? 0 : seconds;
      const wrapped = ((time % LOOP_SECONDS) + LOOP_SECONDS) % LOOP_SECONDS;
      phase.value = (wrapped / LOOP_SECONDS) * TAU;
    },
  };
}
