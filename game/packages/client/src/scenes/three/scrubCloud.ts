/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import * as T from 'three';

const TAU = Math.PI * 2;
const RADIUS = 3.2; // centreline of the mist roll, world units
const HALF_WIDTH = 0.34;
const BASE_Y = 0.48;
const CAP_Y = 1.1;
const AROUND = 192;
const ACROSS = 14; // even, so one vertex row lands exactly on the cap
const FADE = 0.16; // share of progress spent fading at each end
const BREATH_RATE = 0.33; // rad/s, about 19 s per breath
const GUST = 0.05; // GUST * BREATH_RATE < slowest wind, so wind never reverses

const vertexShader = /* glsl */ `
  uniform vec2 uMistTurn;
  uniform float uMistBreath;
  varying vec3 vMistPoint;
  varying vec2 vMistArch;
  varying vec3 vMistEyeward;
  void main() {
    float ringSpan = length(position.xz);
    vec2 spoke = position.xz / ringSpan;
    float bearing = atan(spoke.y, spoke.x);
    vMistArch = vec2((ringSpan - MIST_RADIUS) / MIST_HALF, (position.y - MIST_BASE) / MIST_RISE);
    // Integer lobes stay seamless around the ring; the sum never exceeds 1.
    float swell = 0.85 + 0.03 * uMistBreath
      + 0.07 * sin(3.0 * (bearing - uMistTurn.x))
      + 0.05 * sin(5.0 * (bearing - uMistTurn.y));
    vec2 rolled = vMistArch * vec2(MIST_HALF, MIST_RISE) * swell;
    vec2 plan = spoke * (MIST_RADIUS + rolled.x);
    vMistPoint = vec3(plan.x, MIST_BASE + rolled.y, plan.y);
    // Third model-view row: direction toward an orthographic eye, in local space.
    vMistEyeward = (vec4(0.0, 0.0, 1.0, 0.0) * modelViewMatrix).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vMistPoint, 1.0);
  }`;

const fragmentShader = /* glsl */ `
  uniform float uMistFade;
  uniform float uMistBreath;
  uniform vec2 uMistTurn;
  uniform vec2 uMistFront;
  uniform vec3 uMistSeed;
  varying vec3 vMistPoint;
  varying vec2 vMistArch;
  varying vec3 vMistEyeward;

  float latticeHash(vec3 cell) {
    cell = fract(cell * 0.1031);
    cell += dot(cell, cell.zyx + 31.32);
    return fract((cell.x + cell.y) * cell.z);
  }
  float vaporNoise(vec3 spot) {
    vec3 cell = floor(spot);
    vec3 w = fract(spot);
    w = w * w * w * (w * (w * 6.0 - 15.0) + 10.0);
    vec2 o = vec2(0.0, 1.0);
    vec4 low = vec4(latticeHash(cell), latticeHash(cell + o.yxx),
      latticeHash(cell + o.xyx), latticeHash(cell + o.yyx));
    vec4 high = vec4(latticeHash(cell + o.xxy), latticeHash(cell + o.yxy),
      latticeHash(cell + o.xyy), latticeHash(cell + o.yyy));
    vec4 slab = mix(low, high, w.z);
    vec2 bar = mix(slab.xz, slab.yw, w.x);
    return mix(bar.x, bar.y, w.y);
  }
  vec3 windFrame(float turn) { // carries the pattern around +Y by "turn"
    float c = cos(turn);
    float s = sin(turn);
    vec2 plan = mat2(c, -s, s, c) * vMistPoint.xz;
    return vec3(plan.x, vMistPoint.y * 2.1, plan.y); // 2.1 stretches wisps along the arc
  }
  void main() {
    vec2 spoke = normalize(vMistPoint.xz);
    vec3 eyeward = normalize(vMistEyeward);
    vec2 slope = normalize(vMistArch / vec2(MIST_HALF, MIST_RISE));
    vec3 skin = vec3(spoke.x * slope.x, slope.y, spoke.y * slope.x);

    // Follow the view ray to the street (y = 0) and keep the inner colony clear.
    vec2 landing = vMistPoint.xz - eyeward.xz * (vMistPoint.y / max(eyeward.y, 0.05));
    float clearing = smoothstep(2.7, 3.15, length(landing));
    float softness = smoothstep(0.08, 0.72, abs(dot(skin, eyeward)));
    float hem = smoothstep(0.0, 0.55, vMistArch.y);

    vec3 windward = windFrame(uMistTurn.x);
    vec3 leeward = windFrame(uMistTurn.y);
    float broad = vaporNoise(windward * 1.6 + uMistSeed);
    float curl = vaporNoise(leeward * 3.9 + uMistSeed.yzx);
    // The finest octave dissolves to its mean before it can shimmer when zoomed out.
    float pixelSpan = length(fwidth(vMistPoint)) * 9.0;
    float thread = mix(vaporNoise(windward * 9.0 + uMistSeed.zxy), 0.5,
      smoothstep(0.15, 0.5, pixelSpan));
    float vapor = broad * 0.55 + curl * 0.3 + thread * 0.15;
    float cutoff = mix(0.42, 0.32, uMistBreath);
    float wisps = smoothstep(cutoff, cutoff + 0.32, vapor);

    float crest = 0.5 + 0.5 * dot(spoke, uMistFront);
    float presence = mix(0.62, 1.0, crest * crest);
    float density = mix(0.34, 1.0, wisps) * presence;
    float opacity = uMistFade * 0.36 * density * softness * hem * clearing;

    float sunlit = 0.5 + 0.5 * dot(skin, vec3(0.45, 0.8, 0.397));
    float warmth = clamp(sunlit * 0.75 + (broad - 0.5) * 0.6, 0.0, 1.0);
    vec3 tint = mix(vec3(0.56, 0.76, 0.66), vec3(1.08, 0.98, 0.78), warmth);
    tint *= 1.0 + 0.16 * wisps * crest * sunlit; // small HDR lift for light bloom
    gl_FragColor = vec4(tint * opacity, opacity); // linear, premultiplied
  }`;

function seedUnit(seed: number, lane: number): number {
  let h = Math.imul((seed >>> 0) ^ Math.imul(lane, 0x9e3779b9), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function mistRoll(): T.BufferGeometry {
  const points: number[] = [];
  const faces: number[] = [];
  const row = ACROSS + 1;
  for (let i = 0; i < AROUND; i++) {
    const bearing = (i / AROUND) * TAU;
    const next = (i + 1) % AROUND;
    for (let j = 0; j <= ACROSS; j++) {
      const arch = (j / ACROSS) * Math.PI;
      const r = RADIUS - Math.cos(arch) * HALF_WIDTH;
      points.push(
        Math.cos(bearing) * r,
        BASE_Y + Math.sin(arch) * (CAP_Y - BASE_Y),
        Math.sin(bearing) * r,
      );
      if (j === ACROSS) continue;
      const a = i * row + j;
      const b = next * row + j;
      faces.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setIndex(faces);
  geometry.computeBoundingSphere();
  return geometry;
}

/** Perimeter mist. `still` holds a fixed seeded pose (reduced motion); fades still follow progress. */
export function scrubCloud(seed: number): {
  root: T.Group;
  tick(seconds: number, progress: number, still: boolean): void;
} {
  const windA = seedUnit(seed, 1) * TAU;
  const windB = seedUnit(seed, 2) * TAU;
  const breathAt = seedUnit(seed, 3) * TAU;
  const frontAt = seedUnit(seed, 4) * TAU;
  const turn = new T.Vector2();
  const front = new T.Vector2(1, 0);
  const offset = new T.Vector3(seedUnit(seed, 5), seedUnit(seed, 6), seedUnit(seed, 7)).multiplyScalar(64);
  const uniforms = {
    uMistFade: { value: 0 },
    uMistBreath: { value: 0.5 },
    uMistTurn: { value: turn },
    uMistFront: { value: front },
    uMistSeed: { value: offset },
  };
  const material = new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    defines: {
      MIST_RADIUS: RADIUS.toFixed(3),
      MIST_HALF: HALF_WIDTH.toFixed(3),
      MIST_BASE: BASE_Y.toFixed(3),
      MIST_RISE: (CAP_Y - BASE_Y).toFixed(3),
    },
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
  });
  const mesh = new T.Mesh(mistRoll(), material);
  mesh.raycast = () => {}; // never intercepts colony picking
  const root = new T.Group();
  root.add(mesh);

  const tick = (seconds: number, progress: number, still: boolean): void => {
    const live = progress > 0 && progress < 1; // also rejects NaN
    const fade = live
      ? T.MathUtils.smoothstep(progress, 0, FADE) * (1 - T.MathUtils.smoothstep(progress, 1 - FADE, 1))
      : 0;
    uniforms.uMistFade.value = fade;
    mesh.visible = fade > 0;
    const t = still || !Number.isFinite(seconds) ? 0 : seconds;
    const breath = Math.sin(t * BREATH_RATE + breathAt);
    uniforms.uMistBreath.value = 0.5 + 0.5 * breath;
    turn.set((windA + t * 0.022 + GUST * breath) % TAU, (windB + t * 0.034 + GUST * breath) % TAU);
    const heading = frontAt + 1.3 * (still || !live ? 0.5 : progress);
    front.set(Math.cos(heading), Math.sin(heading));
  };
  tick(0, 0, true);
  return { root, tick };
}
