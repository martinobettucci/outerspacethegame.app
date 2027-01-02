/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import * as T from 'three';

/** Every motion completes whole cycles in LOOP seconds, so wrapped time never jumps or loses precision. */
const LOOP = 320;
const TAU = Math.PI * 2;
const ORBITS = 8; // vane and vent revolutions per LOOP
const STILL_TIME = 88; // reduced-motion pose: vane broadside to +Z
const TRACK = 0.25; // radius of the vane's roof rail
const WAVES = 6;

const HEAD = /* glsl */ `
#define WT_TAU 6.28318530718
#define WT_LOOP ${LOOP.toFixed(1)}
#define WT_ORBITS ${ORBITS.toFixed(1)}
uniform float uTime, uGrow, uLevel;
uniform vec3 uShift;
// Lattice repeats every 32 cells: drift speeds in multiples of 0.1 cell/s close exactly over WT_LOOP.
float wtHash(vec3 c) {
  c = fract(mod(c, 32.0) * vec3(0.1031, 0.1030, 0.0973));
  c += dot(c, c.yzx + 33.33);
  return fract((c.x + c.y) * c.z);
}
float wtNoise(vec3 p) {
  vec3 c = floor(p), f = p - c;
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 o = vec2(0.0, 1.0);
  vec4 lo = vec4(wtHash(c), wtHash(c + o.yxx), wtHash(c + o.xyx), wtHash(c + o.yyx));
  vec4 hi = vec4(wtHash(c + o.xxy), wtHash(c + o.yxy), wtHash(c + o.xyy), wtHash(c + o.yyy));
  vec4 m = mix(lo, hi, f.z);
  return mix(mix(m.x, m.y, f.x), mix(m.z, m.w, f.x), f.y);
}
float wtFbm(vec3 p) {
  float sum = 0.5 * wtNoise(p);
  p = p * 2.0 + 5.37; sum += 0.25 * wtNoise(p);
  p = p * 2.0 + 9.71; sum += 0.125 * wtNoise(p);
  return sum / 0.875;
}
`;

const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

const POINT = /* glsl */ `
attribute vec4 aDice;
uniform float uPixels;
varying float vFog, vId;
// World diameter to pixels. Clip w is view depth in perspective and 1 in orthographic.
// Returns the coverage lost when a sub-pixel sprite is held at the minimum size.
float wtSize(float span, float w) {
  float px = span * length(modelViewMatrix[1].xyz) * abs(projectionMatrix[1][1]) * 0.5 * uPixels / max(w, 1e-4);
  gl_PointSize = max(px, 1.5);
  return min(1.0, px * px / 2.25);
}
`;

const DECK_VERT = /* glsl */ `
varying vec3 vPos;
varying float vBand;
void main() {
  vPos = position;
  vBand = uv.y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const DECK_FRAG = /* glsl */ `
uniform vec4 uWave[${WAVES}];
varying vec3 vPos;
varying float vBand;
void main() {
  // Light through a rippled layer: J = I + M, irradiance = 1 / |det J|.
  float a = 0.0, b = 0.0, d = 0.0;
  for (int i = 0; i < ${WAVES}; i++) {
    vec4 w = uWave[i];
    vec2 e = normalize(w.xy);
    float q = 0.3 * sin(dot(w.xy, vPos.xz) + w.w - w.z * uTime);
    a += q * e.x * e.x; b += q * e.x * e.y; d += q * e.y * e.y;
  }
  vec3 c = vec3(0.96, 1.0, 1.05); // focal power per RGB band, dispersion slightly exaggerated
  vec3 det = 1.0 + c * (a + d) + c * c * (a * d - b * b);
  vec3 light = clamp(1.0 / sqrt(det * det + 0.02) - 0.7, 0.0, 2.6);
  float phaseStep = length(fwidth(vPos.xz)) * 157.0;
  light = mix(light, vec3(0.35), smoothstep(1.0, 2.5, phaseStep));
  float haze = smoothstep(0.25, 0.7, wtFbm(vPos * 6.0 + uShift + vec3(uTime * 0.1, 0.0, 0.0)));
  float edge = smoothstep(0.0, 0.12, vBand) * (1.0 - smoothstep(0.5, 1.0, vBand));
  gl_FragColor = vec4(light * vec3(0.62, 0.86, 1.0), edge * mix(0.3, 1.0, haze) * uLevel * 0.32);
  ${OUT}
}`;

const VANE_VERT = /* glsl */ `
varying vec3 vNor, vEye;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vNor = normalMatrix * normal;
  vEye = isOrthographic ? vec3(0.0, 0.0, 1.0) : -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const VANE_FRAG = /* glsl */ `
varying vec3 vNor, vEye;
void main() {
  vec3 n = normalize(vNor), e = normalize(vEye);
  vec3 sun = normalize((viewMatrix * vec4(0.5, 0.75, 0.43, 0.0)).xyz);
  vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  vec3 r = reflect(-e, n);
  float sky = mix(0.10, 0.62, smoothstep(0.25, 0.85, 0.5 + 0.5 * dot(r, up)));
  float glint = 1.6 * pow(max(dot(r, sun), 0.0), 48.0);
  float rim = pow(1.0 - max(dot(n, e), 0.0), 5.0);
  gl_FragColor = vec4(mix(vec3(1.0, 0.71, 0.29), vec3(1.0), rim) * (sky + glint), uLevel);
  ${OUT}
}`;

const RIM_VERT = /* glsl */ `
varying vec3 vPos;
varying float vBand;
void main() {
  vPos = position;
  vBand = uv.y;
  vec3 p = position;
  float billow = wtNoise(position * 9.0 + uShift + vec3(0.0, uTime * 0.3, 0.0));
  p.xz *= 1.0 + 0.035 * billow * smoothstep(0.3, 1.0, uv.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const RIM_FRAG = /* glsl */ `
varying vec3 vPos;
varying float vBand;
void main() {
  // Cold, dense air spills over the parapet, so the pattern travels down the wall.
  float n = wtFbm(vPos * vec3(16.0, 9.0, 16.0) + uShift + vec3(0.0, uTime * 0.3, 0.0));
  float film = smoothstep(0.0, 0.35, vBand) * (1.0 - smoothstep(0.5, 1.0, vBand + 0.45 * (n - 0.5)));
  film *= 1.0 - smoothstep(0.85, 1.0, vBand);
  float wet = smoothstep(0.5 - 0.2 * uGrow, 0.72, n);
  vec3 cell = vPos * 110.0;
  float bead = smoothstep(0.8, 0.9, wtNoise(cell)) * (1.0 - smoothstep(0.25, 0.8, length(fwidth(cell))));
  float alpha = film * (0.42 * wet + 0.35 * bead * uGrow) * uLevel;
  gl_FragColor = vec4(mix(vec3(0.42, 0.68, 0.90), vec3(0.92, 0.97, 1.0), max(wet, bead)), alpha);
  ${OUT}
}`;

const MIST_VERT = /* glsl */ `
varying float vLit;
void main() {
  // position = (life phase, vent angle, unused). Uniform updraft; radius widens by entrainment.
  float s = fract(position.x + uTime * 22.0 / WT_LOOP);
  float z = 1.15 * s, r = 0.15 + 0.14 * z;
  // Emission angle of the turning vent, plus swirl with conserved r*r*omega.
  float ang = position.y + WT_TAU * WT_ORBITS * (uTime / WT_LOOP - s / 22.0) + 0.64 * z / (0.15 * r);
  vec2 dir = vec2(cos(ang), sin(ang));
  float spread = 0.012 + 0.03 * s;
  float rr = r + aDice.x * spread;
  vec3 p = vec3(dir.x * rr, 0.65 + z + aDice.y * spread, dir.y * rr);
  vec3 q = p * 5.0 + uShift - vec3(0.0, uTime * 0.4, 0.0); // eddies ride the updraft
  p += (vec3(wtNoise(q), wtNoise(q + 11.3), wtNoise(q + 23.7)) - 0.5) * 0.11 * s;
  float front = 1.2 * uGrow;
  vFog = smoothstep(0.0, 0.06, s) * (1.0 - smoothstep(0.62, 1.0, s));
  vFog *= 1.0 - smoothstep(front - 0.14, front, s);
  vFog *= mix(0.35, 1.0, smoothstep(0.25, 0.7, wtFbm(q * 2.0)));
  vLit = 0.5 + 0.5 * dot(dir, vec2(0.758, 0.652));
  vId = aDice.w * 32.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  vFog *= wtSize((0.03 + 0.055 * s) * (0.75 + 0.5 * aDice.z), gl_Position.w);
}`;

const MIST_FRAG = /* glsl */ `
varying float vFog, vId, vLit;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float core = 1.0 - dot(c, c);
  if (core <= 0.0) discard;
  float n = wtNoise(vec3(c * 1.7 + vId, uTime * 0.2) + uShift);
  float alpha = core * core * smoothstep(0.15, 0.75, n + 0.25 * core) * vFog * uLevel * 0.2;
  gl_FragColor = vec4(mix(vec3(0.36, 0.58, 0.80), vec3(0.90, 0.96, 1.0), vLit), alpha);
  ${OUT}
}`;

const WISP_VERT = /* glsl */ `
varying vec3 vAxis;
void main() {
  // position = (life phase, departure angle, height offset). Outflow with weak residual swirl.
  float s = fract(position.x + uTime * 9.0 / WT_LOOP);
  float r = 0.28 + 0.62 * s;
  float ang = position.y + 0.42 * (1.0 / 0.28 - 1.0 / r);
  vec3 radial = vec3(cos(ang), 0.0, sin(ang));
  vec3 p = radial * r + vec3(0.0, 1.66 + position.z + 0.10 * s, 0.0);
  // Analytic dp/dr stretches each wisp along its streamline, foreshortened by the view.
  vec3 along = radial + vec3(-radial.z, 0.0, radial.x) * 0.42 / r + vec3(0.0, 0.16, 0.0);
  vec3 tv = (modelViewMatrix * vec4(along, 0.0)).xyz;
  float flatLen = length(tv.xy);
  vAxis = vec3(flatLen > 1e-4 ? tv.xy / flatLen : vec2(1.0, 0.0), flatLen / max(length(tv), 1e-4));
  vFog = smoothstep(0.0, 0.18, s) * (1.0 - smoothstep(0.45, 1.0, s));
  vId = aDice.w * 32.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  vFog *= wtSize((0.24 + 0.16 * s) * (0.8 + 0.4 * aDice.z), gl_Position.w);
}`;

const WISP_FRAG = /* glsl */ `
varying vec3 vAxis;
varying float vFog, vId;
void main() {
  vec2 c = vec2(gl_PointCoord.x * 2.0 - 1.0, 1.0 - gl_PointCoord.y * 2.0);
  float u = dot(c, vAxis.xy), v = dot(c, vec2(-vAxis.y, vAxis.x));
  v += 0.18 * (wtNoise(vec3(u * 2.0, vId, uTime * 0.1) + uShift) - 0.5);
  float len = mix(0.3, 0.95, vAxis.z);
  float body = max(0.0, 1.0 - u * u / (len * len) - v * v / 0.09);
  float strands = smoothstep(0.3, 0.72, wtFbm(vec3(u * 1.6 - uTime * 0.1, v * 7.0, vId) + uShift));
  gl_FragColor = vec4(0.80, 0.91, 1.0, body * body * strands * vFog * uLevel * 0.34);
  ${OUT}
}`;

function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let h = Math.imul(s ^ (s >>> 15), s | 1);
    h ^= h + Math.imul(h ^ (h >>> 7), h | 61);
    return ((h ^ (h >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sweeps a [half-width, height] profile around a square footprint; uv.y runs along the profile. */
function squareRing(profile: readonly (readonly [number, number])[]): T.BufferGeometry {
  const segments = 128; // a multiple of 8 places vertices exactly on the corners
  const rows = profile.length;
  const pos: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const c = Math.cos((TAU * i) / segments),
      s = Math.sin((TAU * i) / segments);
    const k = 1 / Math.max(Math.abs(c), Math.abs(s));
    profile.forEach(([half, y], j) => {
      pos.push(c * k * half, y, s * k * half);
      uv.push(i / segments, j / (rows - 1));
      if (i === segments || j === rows - 1) return;
      const a = i * rows + j,
        b = a + rows;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    });
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

/** Rail, carriage, post, boom, fin and nose in one buffer. The rail is a full ring, so its spin is unseen. */
function vaneGeometry(): T.BufferGeometry {
  const parts: T.BufferGeometry[] = [
    new T.TorusGeometry(TRACK, 0.0035, 6, 96).rotateX(Math.PI / 2).translate(0, 0.632, 0),
    new T.BoxGeometry(0.018, 0.012, 0.03).translate(TRACK, 0.638, 0),
    new T.CylinderGeometry(0.004, 0.004, 0.14, 8).translate(TRACK, 0.702, 0),
    new T.CylinderGeometry(0.0025, 0.0025, 0.2, 6).rotateX(Math.PI / 2).translate(TRACK, 0.765, 0),
    new T.BoxGeometry(0.0025, 0.055, 0.09).translate(TRACK, 0.765, 0.065),
    new T.ConeGeometry(0.007, 0.03, 8).rotateX(-Math.PI / 2).translate(TRACK, 0.765, -0.11),
  ];
  const pos: number[] = [],
    nor: number[] = [];
  for (const part of parts) {
    const flat = part.toNonIndexed();
    const p = flat.getAttribute('position'),
      n = flat.getAttribute('normal');
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  return geometry;
}

/** Points whose `position` holds flow parameters, so the true bounds are supplied explicitly. */
function motes(
  count: number,
  rand: () => number,
  angle: (i: number) => number,
  lift: number,
  bounds: T.Sphere,
): T.BufferGeometry {
  const pos: number[] = [],
    dice: number[] = [];
  for (let i = 0; i < count; i++) {
    pos.push((i + rand()) / count, angle(i), (rand() - 0.5) * lift);
    const mag = Math.min(2.5, Math.sqrt(-2 * Math.log(1 - rand()))),
      turn = TAU * rand();
    dice.push(mag * Math.cos(turn), mag * Math.sin(turn), rand(), rand());
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('aDice', new T.Float32BufferAttribute(dice, 4));
  geometry.boundingSphere = bounds;
  return geometry;
}

const uniform = <V>(value: V): T.IUniform<V> => ({ value });

export function weatherTower(seed: number): {
  root: T.Group;
  tick(seconds: number, progress: number, still: boolean): void;
} {
  const rand = mulberry32(seed);
  const uTime = uniform(0),
    uGrow = uniform(0),
    uPixels = uniform(1080);
  const uShift = uniform(new T.Vector3(rand() * 32, rand() * 32, rand() * 32));
  const deckLevel = uniform(0),
    vaneLevel = uniform(0),
    rimLevel = uniform(0);
  const mistLevel = uniform(0),
    wispLevel = uniform(0);

  const waves = Array.from({ length: WAVES }, (_, i) => {
    const k = TAU / (0.04 + 0.05 * rand());
    const heading = (TAU * (i + 0.8 * rand())) / WAVES;
    const cycles = Math.round((0.16 * Math.sqrt(k) * LOOP) / TAU); // gravity waves: omega ~ sqrt(k)
    return new T.Vector4(
      k * Math.cos(heading),
      k * Math.sin(heading),
      (TAU * cycles) / LOOP,
      TAU * rand(),
    );
  });

  const material = (
    uLevel: T.IUniform<number>,
    vert: string,
    frag: string,
    extra: T.ShaderMaterialParameters = {},
    own: Record<string, T.IUniform> = {},
  ): T.ShaderMaterial =>
    new T.ShaderMaterial({
      uniforms: { uTime, uGrow, uShift, uLevel, ...own },
      vertexShader: HEAD + vert,
      fragmentShader: HEAD + frag,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true, // double-sided sheets stay at one draw call each
      ...extra,
    });

  const root = new T.Group();
  root.name = 'weather-tower-effects';
  const add = <O extends T.Object3D>(name: string, object: O): O => {
    object.name = name;
    object.raycast = () => undefined; // effects never intercept picking
    root.add(object);
    return object;
  };

  // All share one origin, so transparent sorting falls back to creation order: solids first, vapour last.
  const sheet: T.ShaderMaterialParameters = {
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  };
  add(
    'deck-caustics',
    new T.Mesh(
      squareRing([
        [0.382, 0.012],
        [0.5, 0.012],
      ]),
      material(
        deckLevel,
        DECK_VERT,
        DECK_FRAG,
        { ...sheet, blending: T.AdditiveBlending },
        { uWave: uniform(waves) },
      ),
    ),
  );
  const vane = add(
    'gold-vane',
    new T.Mesh(vaneGeometry(), material(vaneLevel, VANE_VERT, VANE_FRAG, { depthWrite: true })),
  );
  const rim = add(
    'rim-condensation',
    new T.Mesh(
      squareRing([
        [0.33, 0.634],
        [0.36, 0.637],
        [0.386, 0.632],
        [0.389, 0.6],
        [0.392, 0.52],
      ]),
      material(rimLevel, RIM_VERT, RIM_FRAG, sheet),
    ),
  );
  rim.geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 0.58, 0), 0.62); // includes billow
  const mist = add(
    'mist-spiral',
    new T.Points(
      motes(1400, rand, (i) => ((i % 3) * TAU) / 3, 0, new T.Sphere(new T.Vector3(0, 1.22, 0), 0.85)),
      material(mistLevel, POINT + MIST_VERT, MIST_FRAG, {}, { uPixels }),
    ),
  );
  const wisps = add(
    'altitude-wisps',
    new T.Points(
      motes(
        54,
        rand,
        (i) => i * 2.39996 + 0.5 * rand(),
        0.2,
        new T.Sphere(new T.Vector3(0, 1.75, 0), 1.25),
      ),
      material(wispLevel, POINT + WISP_VERT, WISP_FRAG, {}, { uPixels }),
    ),
  );

  // Physical viewport height, correct for pixel ratio, split views and render targets.
  const viewport = new T.Vector4();
  const measure = (renderer: T.WebGLRenderer): void => {
    uPixels.value = renderer.getCurrentViewport(viewport).w;
  };
  mist.onBeforeRender = measure;
  wisps.onBeforeRender = measure;

  const tick = (seconds: number, progress: number, still: boolean): void => {
    const p = Number.isFinite(progress) ? T.MathUtils.clamp(progress, 0, 1) : 1;
    const t = still
      ? STILL_TIME
      : T.MathUtils.euclideanModulo(Number.isFinite(seconds) ? seconds : 0, LOOP);
    const fade = 1 - T.MathUtils.smoothstep(p, 0.84, 1);
    const level = (0.2 + 0.8 * T.MathUtils.smoothstep(p, 0, 0.12)) * fade;
    root.visible = p < 1;
    uTime.value = t;
    uGrow.value = still ? 1 : T.MathUtils.smoothstep(p, 0, 0.55); // still mode only cross-fades
    deckLevel.value = vaneLevel.value = rimLevel.value = mistLevel.value = level;
    wispLevel.value = still ? level : T.MathUtils.smoothstep(p, 0.35, 0.6) * fade;
    vane.rotation.y = -(TAU * ORBITS * t) / LOOP - 0.05 * Math.sin((TAU * 37 * t) / LOOP);
  };
  tick(0, 0, false);
  return { root, tick };
}
