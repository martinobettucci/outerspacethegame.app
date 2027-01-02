/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';

export interface Keel {
  group: T.Group;
  tick(t: number, drive: number, still: boolean): void;
}
type Tri = readonly [number, number, number];
const TAU = Math.PI * 2,
  CANT = 0.5,
  CA = Math.cos(CANT),
  SA = Math.sin(CANT);
const GUN: Tri = [0.16, 0.175, 0.2],
  CARBON: Tri = [0.035, 0.038, 0.046],
  COPPER: Tri = [0.62, 0.27, 0.12];
const AMBER: Tri = [3.2, 1.25, 0.28],
  WARM: Tri = [2.3, 1.9, 1.3],
  DARK: Tri = [0.02, 0.018, 0.016],
  BAY: Tri = [1.5, 0.5, 0.1];
// Lathe outline [radius, y, 1 = gunmetal / 0 = carbon for the face ending here]; open at the top, under the raft.
const PROFILE: readonly Tri[] = [
  [1.02, -0.35, 0],
  [1.02, -1.6, 0],
  [1.9, -1.6, 0],
  [2.06, -1.52, 1],
  [2.06, -1.36, 0],
  [2.2, -1.36, 1],
  [2.2, -1.06, 0],
  [2.66, -1.06, 1],
  [2.66, -1.04, 1],
  [2.6, -1.04, 1],
  [2.6, -0.86, 1],
  [2.42, -0.86, 1],
  [2.42, -0.43, 0],
  [2.7, -0.43, 1],
  [2.7, -0.35, 1],
];

const METAL_V = `attribute float aHeat; varying float vKh; varying vec3 vKp, vKn;`;
const METAL_F = `uniform float uHeat, uBeam; varying float vKh; varying vec3 vKp, vKn;`;
// Filtered panel seams, per-panel tone, and baked contact shade below the raft and the service deck.
const METAL_COLOR = `float kr = length(vKp.xz), kt = atan(vKp.x, vKp.z);
vec2 kc = vec2(kt * 15.27887 + .37, vKp.y * 12.), kw = fwidth(kc) + 1e-4, kd = .5 - abs(fract(kc) - .5);
vec2 kl = clamp((.035 + .5 * kw - kd) / kw, 0., 1.) * min(vec2(1.), .07 / kw);
kl *= vec2(max(abs(vKn.y), abs(dot(vKn.xz, vKp.xz)) / kr), 1. - abs(vKn.y));
float seam = max(kl.x, kl.y), tone = fract(sin(dot(floor(kc), vec2(127.1, 311.7))) * 43758.5453);
float shade = mix(.35, 1., smoothstep(-.1, .3, -.35 - vKp.y - .58 * (2.8 - kr)));
if (vKp.y < -1.06) shade *= mix(.45, 1., smoothstep(-.12, .15, -1.06 - vKp.y - .58 * (2.66 - kr)));
diffuseColor.rgb *= shade * (.84 + .32 * tone) * (1. - .55 * seam);`;
// Analytic practicals: ion bounce from the brake ring, amber gallery wash, faint fill, thermal ember.
const METAL_GLOW = `vec2 kq = vec2(2.5 - kr, -1.25 - vKp.y);
vec3 kv = normalize(vec3(vKp.x * kq.x / kr, kq.y, vKp.z * kq.x / kr) + 1e-4);
float bounce = uBeam * max(dot(normalize(vKn), kv) * .7 + .3, 0.) / (1. + 22. * dot(kq, kq)) * (.65 + .35 * cos(kt * 24.));
float wash = exp(-abs(vKp.y + .74) * 9.) * (1. - smoothstep(2.42, 2.72, kr)), ember = vKh * uHeat;
totalEmissiveRadiance += diffuseColor.rgb * (vec3(.25, .6, 1.) * bounce * 5. + vec3(1., .42, .1) * wash * .7 + vec3(.05, .06, .08))
  + vec3(4., 1.1 * ember, .25 * ember * ember) * ember * ember;`;
const GLOW_V = `attribute vec3 color; varying vec2 vUv; varying vec3 vN; varying float vD;
void main() { vUv = uv; vN = normalMatrix * normal; vD = color.r; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const glowF = (
  body: string,
): string => `uniform float uBeam, uPhase; varying vec2 vUv; varying vec3 vN; varying float vD;
void main() { vec3 col = vec3(0.); float breathe = 1. + .06 * sin(uPhase * 2. + vD * 6.28318);
${body}
gl_FragColor = vec4(col * breathe, 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
const GRID_F = glowF(`float q = length(vUv - .5) * 2., fade = clamp(1. - fwidth(q * 7.) * 1.5, 0., 1.);
col = vec3(.25, .6, 1.) * (.55 + .45 * cos(q * 43.98) * fade) * (.05 + 3.4 * uBeam) + vec3(.9, .95, 1.) * uBeam * uBeam * 2.5 * exp(-q * q * 7.);`);
const PLUME_F =
  glowF(`float a = pow(abs(normalize(vN).z), 1.5) * exp(-vUv.y * mix(6., 1.8, uBeam)) * (1. - vUv.y) * uBeam;
col = mix(vec3(.25, .6, 1.), vec3(.55, .45, 1.), vUv.y) * a * 1.5;`);

/** Bakes many transformed parts into one indexed geometry, giving one draw call per bin. */
function bin() {
  const pos: number[] = [],
    nor: number[] = [],
    col: number[] = [],
    uvs: number[] = [],
    hot: number[] = [],
    idx: number[] = [];
  const v = new T.Vector3(),
    nm = new T.Matrix3();
  const add = (g: T.BufferGeometry, m: T.Matrix4, c: Tri, heat = 0): void => {
    const P = g.getAttribute('position'),
      N = g.getAttribute('normal'),
      U = g.getAttribute('uv'),
      I = g.index,
      base = pos.length / 3;
    nm.getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m);
      pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      nor.push(v.x, v.y, v.z);
      col.push(c[0], c[1], c[2]);
      uvs.push(U.getX(i), U.getY(i));
      hot.push(heat * U.getY(i));
    }
    if (I) for (let i = 0; i < I.count; i++) idx.push(base + I.getX(i));
  };
  const mesh = (name: string, mat: T.Material, parent: T.Object3D, solid = false): T.Mesh => {
    const g = new T.BufferGeometry(),
      set = (k: string, a: number[], n: number) => g.setAttribute(k, new T.Float32BufferAttribute(a, n));
    set('position', pos, 3);
    set('normal', nor, 3);
    set('color', col, 3);
    set('uv', uvs, 2);
    set('aHeat', hot, 1);
    g.setIndex(idx);
    const m = new T.Mesh(g, mat);
    m.name = name;
    m.castShadow = m.receiveShadow = solid;
    parent.add(m);
    return m;
  };
  return { add, mesh };
}
type Bin = ReturnType<typeof bin>;

/** Ventral keel, r 1..2.74 and y -1.6..-.35. Integer seed; t in seconds; `still` freezes motion at the last pose. */
export function keel(seed: number): Keel {
  let s = (Math.imul(seed | 0, 0x9e3779b1) ^ 0x5bd1e995) >>> 0;
  const rnd = (): number => {
    s = (s + 0x6d2b79f5) >>> 0;
    let z = Math.imul(s ^ (s >>> 15), 1 | s);
    z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z;
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
  const orbit0 = rnd() * TAU,
    pulse0 = rnd() * TAU,
    UP = new T.Vector3(0, 1, 0);
  const steel = bin(),
    carbon = bin(),
    copper = bin(),
    glass = bin(),
    grid = bin(),
    plume = bin(),
    rig = bin(),
    beacon = bin();
  const vary = (c: Tri): Tri => {
    const k = 0.82 + 0.36 * rnd();
    return [c[0] * k, c[1] * k, c[2] * k];
  };
  const polar = (a: number, r: number, y: number): T.Vector3 =>
    new T.Vector3(r * Math.sin(a), y, r * Math.cos(a));
  // Local frame: X tangent, Y up, Z radial; positive pitch tips Z downward.
  const place = (a: number, r: number, y: number, pitch = 0, w = 1, h = 1, d = 1): T.Matrix4 =>
    new T.Matrix4().compose(
      polar(a, r, y),
      new T.Quaternion().setFromEuler(new T.Euler(pitch, a, 0, 'YXZ')),
      new T.Vector3(w, h, d),
    );
  const BOX = new T.BoxGeometry(1, 1, 1),
    COIL = new T.TorusGeometry(0.07, 0.008, 5, 16),
    DISC = new T.CircleGeometry(0.077, 24);
  const BELL = new T.LatheGeometry(
    [
      [0.045, 0],
      [0.05, 0.03],
      [0.066, 0.07],
      [0.084, 0.12],
      [0.095, 0.17],
      [0.084, 0.17],
      [0.06, 0.07],
    ].map(([r = 0, y = 0]) => new T.Vector2(r, y)),
    24,
  ).rotateX(Math.PI / 2);
  const JET = new T.CylinderGeometry(0.1, 0.07, 0.28, 20, 1, true).rotateX(Math.PI / 2);
  const box = (
    b: Bin,
    c: Tri,
    a: number,
    r: number,
    y: number,
    w: number,
    h: number,
    d: number,
    heat = 0,
    pitch = 0,
  ): void => b.add(BOX, place(a, r, y, pitch, w, h, d), vary(c), heat);
  const strut = (b: Bin, c: Tri, p: T.Vector3, q: T.Vector3, w: number): void => {
    const dir = q.clone().sub(p),
      len = dir.length();
    b.add(
      BOX,
      new T.Matrix4().compose(
        p.clone().add(q).multiplyScalar(0.5),
        new T.Quaternion().setFromUnitVectors(UP, dir.divideScalar(len)),
        new T.Vector3(w, len, w),
      ),
      vary(c),
    );
  };
  const lamp = (a: number, r: number, y: number, w: number, h: number): void => {
    const k = rnd();
    box(glass, k < 0.15 ? DARK : k > 0.9 ? WARM : AMBER, a, r, y, w, h, 0.013);
  };

  PROFILE.forEach((q, i) => {
    const o = PROFILE[i - 1];
    if (o)
      (q[2] ? steel : carbon).add(
        new T.LatheGeometry([new T.Vector2(o[0], o[1]), new T.Vector2(q[0], q[1])], 144),
        new T.Matrix4(),
        q[2] ? GUN : CARBON,
      );
  });
  const pipes: readonly Tri[] = [
    [2.6, -0.445, 0.014],
    [2.45, -0.835, 0.016],
    [2.605, -0.885, 0.012],
    [2.2, -1.34, 0.022],
  ];
  for (const [r, y, w] of pipes)
    copper.add(
      new T.TorusGeometry(r, w, 6, 144),
      new T.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, y, 0),
      COPPER,
    );
  for (let i = 0; i < 48; i++) {
    // suspension pylons alternate with bays/galleries and radiators/cabins
    const a = (i * TAU) / 48,
      p = a + TAU / 96;
    const node = (k: number, f: number) =>
      polar(p + k * 0.02, k ? 2.65 - 0.09 * f : 2.51 - 0.04 * f, -0.43 - 0.43 * f);
    box(steel, GUN, a, 2.71, -0.39, 0.3, 0.055, 0.02);
    box(copper, COPPER, p, 2.55, -0.845, 0.13, 0.03, 0.13);
    for (const k of [-1, 0, 1]) strut(steel, GUN, node(k, 0), node(k, 1), 0.022);
    for (let j = 0; j < 3; j++) {
      const f = j / 3,
        g = (j + 1) / 3,
        z = j % 2 ? 1 : -1;
      strut(steel, GUN, node(z, f), node(-z, g), 0.015);
      strut(steel, GUN, node(-1, g), node(1, g), 0.015);
      for (const k of [-1, 1]) strut(carbon, CARBON, node(k, f), node(0, g), 0.014);
    }
    if (i % 2) {
      for (let j = -2; j <= 2; j++)
        box(copper, COPPER, a + j * 0.016, 2.5, -0.655, 0.016, 0.34, 0.12, 0.35);
      for (let j = 0; j < 12; j++)
        lamp(a + ((j % 6) - 2.5) * 0.0162, 2.602, j < 6 ? -0.925 : -0.98, 0.026, 0.03);
    } else {
      box(steel, GUN, a, 2.425, -0.7, 0.2, 0.25, 0.02);
      box(glass, BAY, a, 2.602, -0.955, 0.21, 0.115, 0.012);
      for (let j = 0; j < 8; j++)
        lamp(a + ((j % 4) - 1.5) * 0.0181, 2.432, j < 4 ? -0.645 : -0.755, 0.028, 0.055);
      for (const k of [-1, 1]) {
        box(steel, GUN, a, 2.625, -0.955 + k * 0.066, 0.25, 0.018, 0.06);
        box(steel, GUN, a + k * 0.0438, 2.625, -0.955, 0.02, 0.13, 0.06);
      }
      const h = 0.02 + 0.07 * rnd();
      box(carbon, CARBON, a, 2.625, -0.8975 - h / 2, 0.21, h, 0.012);
      box(steel, GUN, a + (rnd() - 0.5) * 0.05, 2.622, -0.99, 0.05, 0.05, 0.02);
    }
  }
  for (let i = 0; i < 192; i++)
    box(
      i % 4 ? copper : steel,
      i % 4 ? COPPER : GUN,
      (i * TAU) / 192,
      2.16,
      -1.455,
      0.014,
      0.165,
      0.24,
      0.3,
    );
  for (let i = 0; i < 96; i++) {
    const h = 0.02 + 0.05 * rnd(),
      w = 0.03 + 0.06 * rnd(); // deck machinery, lower-wall junction boxes
    box(steel, GUN, ((i + rnd()) * TAU) / 96, 2.49, -0.86 + h / 2, w, h, 0.05);
    box(carbon, GUN, ((i + rnd()) * TAU) / 96, 2.2, -1.12 - 0.18 * rnd(), w, h, 0.05);
  }
  for (let i = 0; i < 24; i++) {
    // retrograde ion brakes; n = distance along the canted thrust axis from the mouth
    const a = (i * TAU) / 24,
      at = (n: number, k = 1) => place(a, 2.42 + n * CA, -1.27 - n * SA, CANT, k, k, k),
      id: Tri = [rnd(), 0, 0];
    box(steel, GUN, a, 2.42 - 0.22 * CA, -1.27 + 0.22 * SA, 0.13, 0.13, 0.12, 0, CANT);
    copper.add(BELL, at(-0.17), vary(COPPER), 1);
    for (let j = 0; j < 3; j++) copper.add(COIL, at(-0.13 + j * 0.028, 0.85 + 0.15 * j), vary(COPPER));
    grid.add(DISC, at(-0.025), id);
    plume.add(JET, at(0.14), id);
    for (const k of [-1, 1])
      strut(steel, GUN, polar(a + k * 0.06, 2.6, -1.07), polar(a + k * 0.12, 2.2, -1.35), 0.024);
  }
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3; // rail-riding inspection crawlers
    box(rig, GUN, a, 2.695, -1, 0.2, 0.05, 0.045);
    box(rig, COPPER, a - 0.012, 2.695, -0.955, 0.07, 0.06, 0.045);
    box(rig, GUN, a + 0.028, 2.695, -0.93, 0.014, 0.13, 0.02);
    for (const k of [-1, 1]) box(rig, CARBON, a + k * 0.03, 2.685, -1.04, 0.03, 0.035, 0.04);
    box(beacon, AMBER, a + 0.028, 2.695, -0.862, 0.022, 0.022, 0.022);
    box(beacon, WARM, a + 0.03, 2.712, -1, 0.02, 0.02, 0.015);
  }

  const u = { uBeam: { value: 0 }, uHeat: { value: 0 }, uPhase: { value: pulse0 } };
  const metal = (metalness: number, roughness: number): T.MeshStandardMaterial => {
    const m = new T.MeshStandardMaterial({ vertexColors: true, metalness, roughness });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      const after = (src: string, chunk: string, code: string) =>
        src.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`);
      sh.vertexShader = after(
        after(sh.vertexShader, 'common', METAL_V),
        'begin_vertex',
        'vKh = aHeat; vKp = position; vKn = normal;',
      );
      sh.fragmentShader = after(
        after(
          after(after(sh.fragmentShader, 'common', METAL_F), 'color_fragment', METAL_COLOR),
          'roughnessmap_fragment',
          'roughnessFactor = clamp(roughnessFactor + (tone - .5) * .16 + seam * .2, .2, 1.);',
        ),
        'emissivemap_fragment',
        METAL_GLOW,
      );
    };
    return m;
  };
  const group = new T.Group(),
    crawl = new T.Group(),
    gun = metal(0.65, 0.42),
    lampMat = new T.MeshBasicMaterial({ vertexColors: true });
  group.name = 'keel';
  crawl.name = 'crawl';
  group.add(crawl);
  steel.mesh('steel', gun, group, true);
  carbon.mesh('carbon', metal(0.2, 0.55), group, true);
  copper.mesh('copper', metal(0.75, 0.36), group, true);
  glass.mesh('glass', new T.MeshBasicMaterial({ vertexColors: true }), group);
  rig.mesh('rig', gun, crawl, true);
  beacon.mesh('beacon', lampMat, crawl);
  grid.mesh(
    'grid',
    new T.ShaderMaterial({ uniforms: u, vertexShader: GLOW_V, fragmentShader: GRID_F }),
    group,
  );
  const jets = plume.mesh(
    'plume',
    new T.ShaderMaterial({
      uniforms: u,
      vertexShader: GLOW_V,
      fragmentShader: PLUME_F,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    group,
  );

  let last = NaN,
    clock = 0;
  const ease = (now: number, goal: number, dt: number, tau: number): number =>
    dt >= 0 ? goal + (now - goal) * Math.exp(-dt / tau) : goal;
  const tick = (t: number, drive: number, still: boolean): void => {
    if (!Number.isFinite(t)) return;
    const goal = drive > 0 ? Math.min(drive, 1) : 0,
      dt = t - last; // first tick (NaN) or rewind: snap to equilibrium
    u.uBeam.value = ease(u.uBeam.value, goal, dt, 1.2);
    u.uHeat.value = ease(u.uHeat.value, goal, dt, 6);
    if (!still || Number.isNaN(last)) clock = t;
    last = t;
    u.uPhase.value = (pulse0 + clock * 0.6) % TAU;
    crawl.rotation.y = (orbit0 + clock * 0.018) % TAU;
    lampMat.color.setScalar(0.7 + 0.3 * Math.sin(u.uPhase.value));
    jets.visible = u.uBeam.value > 0.002;
  };
  return { group, tick };
}
