/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';

export interface LiftRings {
  root: T.Group;
  tick(seconds: number, heat: number, thrust: number, still: boolean): void;
}
interface Part {
  geo: T.BufferGeometry;
  x: number;
  z: number;
  cell: number;
  tone: number;
  glow: (y: number) => number;
}

const TAU = Math.PI * 2;
const RADIUS = 0.21;
const unit = (v: number): number => (v > 0 ? Math.min(v, 1) : 0); // NaN -> 0
const wrap = (v: number, m: number): number => ((v % m) + m) % m;
const dark = (): number => 0;
const scatter = (seed: number, n: number): number => {
  let h = Math.imul((((seed * 4096) ^ 0x9e3779b9) + Math.imul(n, 0x85ebca6b)) | 0, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x27d4eb2f);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};
// Counter-clockwise (radius, y) loops give outward-facing lathe walls.
const lathe = (segments: number, ...loop: [number, number][]): T.BufferGeometry =>
  new T.LatheGeometry(
    loop.map(([r, y]) => new T.Vector2(r, y)),
    segments,
  );

// Bakes parts into one faceted buffer; seat = (centre x, centre z, cell, incandescence mask).
function pack(seed: number, parts: Part[]): T.BufferGeometry {
  const position: number[] = [],
    color: number[] = [],
    seat: number[] = [];
  for (const { geo, x, z, cell, tone, glow } of parts) {
    const loose = geo.toNonIndexed(),
      p = loose.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i),
        shade = tone * (0.86 + 0.28 * scatter(seed, Math.floor(position.length / 18)));
      position.push(p.getX(i) + x, y, p.getZ(i) + z);
      color.push(shade * 0.94, shade, shade * 1.1);
      seat.push(x, z, cell, glow(y));
    }
    loose.dispose();
    geo.dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  out.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  out.setAttribute('seat', new T.Float32BufferAttribute(seat, 4));
  out.computeVertexNormals();
  out.computeBoundingSphere();
  return out;
}

const SHARED = `uniform float uTurn, uFlow, uCore, uDrive, uReach, uHeat;
varying vec3 vSpot; varying vec3 vRay; varying vec3 vSpill; varying float vCell; varying float vMask;
const vec3 COPPER = vec3(1., .40, .15);
vec3 whiteHot() { return mix(vec3(.78, .90, 1.), vec3(1., .96, .91), uHeat); }`;
const FINISH = `if (max(glow.r, max(glow.g, glow.b)) < .0008) discard;
  gl_FragColor = vec4(glow, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const VERTEX = `attribute vec4 seat;
${SHARED}
void main() {
  vSpot = position - vec3(seat.x, 0., seat.y); vCell = seat.z; vMask = seat.w;
  vec3 axis = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  vec3 world = (modelMatrix * vec4(position, 1.)).xyz;
  vRay = inverse(mat3(modelMatrix)) * (isOrthographic ? -axis : world - cameraPosition);
  float fall = 0.; // plume light bouncing off neighbouring armor
  for (int i = 0; i < 3; i++) {
    float b = float(i) * 2.0943951;
    vec3 toward = vec3(.21 * cos(b), -.34, .21 * sin(b)) - position;
    float d2 = dot(toward, toward);
    fall += max(dot(normal, toward), 0.) / (sqrt(d2) * (d2 + .012));
  }
  vSpill = fall * (whiteHot() * uCore * .008 + vec3(.45, .72, 1.) * uDrive * .014);
  vec4 eye = modelViewMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * eye;
}`;
const SKIN = `${SHARED}
void main() {
  float pulse = .86 + .14 * cos(atan(vSpot.z, vSpot.x) * 3. + uTurn);
  vec3 hue = mix(COPPER, whiteHot(), clamp(vMask + uHeat * uHeat, 0., 1.));
  vec3 glow = hue * vMask * uCore * 4. * pulse + vSpill;
  ${FINISH}`;
const PLUME = `${SHARED}
const vec3 LO = vec3(-.105, -.84, -.105); const vec3 HI = vec3(.105, -.24, .105);
float knot(vec3 c) {
  c.y = mod(c.y, 64.); c = fract(c * vec3(.1031, .1030, .0973));
  c += dot(c, c.yxz + 33.33); return fract((c.x + c.y) * c.z);
}
float layer(vec3 c, vec2 f) {
  return mix(mix(knot(c), knot(c + vec3(1., 0., 0.)), f.x),
    mix(knot(c + vec3(0., 1., 0.)), knot(c + vec3(1., 1., 0.)), f.x), f.y);
}
float grain(vec3 q) {
  vec3 c = floor(q), f = q - c; f = f * f * (3. - 2. * f);
  return mix(layer(c, f.xy), layer(c + vec3(0., 0., 1.), f.xy), f.z);
}
void main() {
  vec3 ray = normalize(vRay), back = -ray + step(abs(ray), vec3(1e-5)) * 2e-5;
  vec3 wall = max((LO - vSpot) / back, (HI - vSpot) / back);
  float pace = max(min(wall.x, min(wall.y, wall.z)), 0.) / 32.;
  vec3 glow = vec3(0.), white = whiteHot();
  for (int i = 0; i < 32; i++) { // march from the far wall toward the eye
    vec3 p = vSpot - ray * pace * (float(i) + .5);
    float r = length(p.xz), rise = p.y + .285;
    if (r > .104) continue;
    float rim = 1. - smoothstep(.07, .104, r);
    glow += white * uCore * 70. * rim * exp(-r * r / .0025 - rise * rise / .0016);
    float a = clamp((-.25 - p.y) / (.58 * uReach), 0., 1.);
    float power = uDrive * rim * (1. - smoothstep(.4, 1., a));
    if (power <= 0.) continue;
    float shock = cos(a * 24.) * (1. - a);
    float w = (mix(.052, .024, smoothstep(0., .3, a)) + .026 * a) * (1. - .15 * shock);
    float phi = p.y * 32. + uTurn + vCell * 2.0943951;
    vec2 arm = (w * 1.3 + .006) * vec2(cos(phi), sin(phi)), da = p.xz - arm, db = p.xz + arm;
    float coil = (exp(-dot(da, da) / 8e-5) + exp(-dot(db, db) / 8e-5)) * (1. - .6 * a);
    float beam = exp(-r * r / (w * w * .3)) * (1. + .5 * shock);
    float fine = grain(vec3(p.x * 60. + vCell * 19., p.y * 11. + uFlow, p.z * 60.));
    float gust = grain(vec3(p.x * 26. + vCell * 31., p.y * 16. + uFlow, p.z * 26. + 7.));
    float wisps = exp(-r * r / (w * w * 1.7)) * smoothstep(.35, .8, fine);
    float k = (r - w - .02) / .012, flare = exp(-k * k) * smoothstep(.6, .85, gust);
    glow += power * (.65 + .7 * gust) * (vec3(.62, .84, 1.) * 75. * beam + vec3(.36, .68, 1.) * 130. * coil
      + vec3(.40, .66, 1.) * 30. * wisps + COPPER * 26. * flare * (.35 + .65 * uHeat));
  }
  glow *= pace;
  ${FINISH}`;

export function liftRings(seed: number): LiftRings {
  const armor: Part[] = [],
    volume: Part[] = [];
  armor.push({
    x: 0,
    z: 0,
    cell: 0,
    tone: 0.13,
    glow: dark,
    geo: lathe(
      48,
      [0.3, -0.146],
      [0.318, -0.134],
      [0.318, -0.12],
      [0.104, -0.12],
      [0.104, -0.136],
      [0.116, -0.146],
      [0.3, -0.146],
    ),
  });
  for (let cell = 0; cell < 3; cell++) {
    const angle = (cell * TAU) / 3,
      mid = angle + TAU / 6;
    const at = { x: RADIUS * Math.cos(angle), z: RADIUS * Math.sin(angle), cell };
    armor.push({
      ...at,
      tone: 0.2,
      glow: (y) => Math.max(0, (-0.2 - y) * 5),
      geo: lathe(
        24,
        [0.08, -0.262],
        [0.09, -0.252],
        [0.088, -0.236],
        [0.068, -0.196],
        [0.07, -0.178],
        [0.094, -0.166],
        [0.098, -0.15],
        [0.098, -0.138],
        [0.03, -0.138],
        [0.03, -0.196],
        [0.072, -0.255],
        [0.08, -0.262],
      ),
    });
    armor.push({
      ...at,
      tone: 0.05,
      glow: () => 1,
      geo: new T.TorusGeometry(0.078, 0.009, 6, 24).rotateX(Math.PI / 2).translate(0, -0.187, 0),
    });
    armor.push({
      x: RADIUS * Math.cos(mid),
      z: RADIUS * Math.sin(mid),
      cell,
      tone: 0.16,
      glow: dark,
      geo: new T.BoxGeometry(0.09, 0.03, 0.1).rotateY(-mid).translate(0, -0.156, 0),
    });
    volume.push({
      ...at,
      tone: 1,
      glow: dark,
      geo: new T.BoxGeometry(0.21, 0.6, 0.21).translate(0, -0.54, 0),
    });
  }
  const uniforms = {
    uTurn: { value: 0 },
    uFlow: { value: 0 },
    uCore: { value: 0 },
    uDrive: { value: 0 },
    uReach: { value: 1 },
    uHeat: { value: 0 },
  };
  const light = {
    uniforms,
    vertexShader: VERTEX,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  };
  const hull = pack(seed, armor);
  const shell = new T.Mesh(
    hull,
    new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.46 }),
  );
  const skin = new T.Mesh(
    hull,
    new T.ShaderMaterial({
      ...light,
      fragmentShader: SKIN,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const plume = new T.Mesh(
    pack(seed, volume),
    new T.ShaderMaterial({ ...light, fragmentShader: PLUME, side: T.BackSide }),
  );
  shell.name = 'lift-armor';
  skin.name = 'lift-skin';
  plume.name = 'lift-plume';
  const root = new T.Group().add(shell, skin, plume);
  const phase = scatter(seed, 9973);
  const tick = (seconds: number, heat: number, thrust: number, still: boolean): void => {
    const h = unit(heat),
      t = unit(thrust),
      clock = still || !Number.isFinite(seconds) ? 0 : seconds;
    uniforms.uTurn.value = TAU * wrap(clock * 1.25 + phase, 1);
    uniforms.uFlow.value = wrap(clock * 8 + phase * 64, 64);
    uniforms.uCore.value = h * (0.7 + 0.3 * h) + 0.15 * t;
    uniforms.uDrive.value = t * (0.6 + 0.4 * t);
    uniforms.uReach.value = 0.25 + 0.75 * t;
    uniforms.uHeat.value = h;
    skin.visible = plume.visible = h + t > 0;
  };
  tick(0, 0, 0, true);
  return { root, tick };
}
