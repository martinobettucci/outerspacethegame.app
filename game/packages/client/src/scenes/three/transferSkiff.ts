/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';

type Part = readonly [T.BufferGeometry, number, number, number, number, number, number]; // geometry, xyz, linear rgb
interface Lane {
  side: number;
  arm: T.Matrix4;
  lead: number;
  period: number;
  phase: number;
  cycle: number;
  go: boolean;
}

const FLY = 9,
  DWELL = 5,
  LEG = FLY + DWELL,
  R0 = 3.1,
  SPAN = 0.8,
  BERTH_Z = 0.47,
  QUARTER = Math.PI / 2;
const clamp = (x: number): number => Math.min(1, Math.max(0, x));
const ease = (x: number): number => {
  const c = clamp(x);
  return c * c * (3 - 2 * c);
};
const swell = (x: number): number => {
  const c = clamp(x);
  return c * c * c * (1 - c / 2) + Math.max(0, x - 1);
}; // integral of ease
const travel = (u: number): number => (0.3 * swell(u / 0.3) - 0.48 * swell((u - 0.52) / 0.48)) / 0.61;
const speed = (u: number): number => ease(u / 0.3) * (1 - ease((u - 0.52) / 0.48));
const burn = (u: number): number => ease((u - 0.02) / 0.12) * (1 - ease((u - 0.34) / 0.14)); // dark by .48, braking starts at .52
const flash = (x: number): number => Math.exp(-x * x);

function hash(seed: number, a: number, b: number): number {
  let h =
    Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^
    Math.imul(a + 1, 0xc2b2ae35) ^
    Math.imul(b + 17, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

function fuse(parts: readonly Part[]): T.BufferGeometry {
  const pos: number[] = [],
    nor: number[] = [],
    col: number[] = [];
  for (const [src, x, y, z, r, g, b] of parts) {
    const geo = src.index ? src.toNonIndexed() : src;
    geo.translate(x, y, z);
    const p = geo.getAttribute('position'),
      n = geo.getAttribute('normal');
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      col.push(r, g, b);
    }
  }
  return new T.BufferGeometry()
    .setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    .setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
    .setAttribute('color', new T.Float32BufferAttribute(col, 3));
}
const pair = (
  make: () => T.BufferGeometry,
  x: number,
  y: number,
  z: number,
  r: number,
  g: number,
  b: number,
): Part[] => [
  [make(), x, y, z, r, g, b],
  [make(), x, y, -z, r, g, b],
];
const tube = (aft: number, fore: number, len: number, open = false): T.BufferGeometry =>
  new T.CylinderGeometry(aft, fore, len, 18, 1, open).rotateZ(QUARTER);
const pill = (r: number, len: number): T.BufferGeometry =>
  new T.CapsuleGeometry(r, len, 6, 18).rotateZ(QUARTER);
const ring = (r: number, w: number): T.BufferGeometry => new T.TorusGeometry(r, w, 8, 20).rotateY(QUARTER);
const box = (x: number, y: number, z: number): T.BufferGeometry => new T.BoxGeometry(x, y, z);

const BEAM_VERT = `varying vec3 vTint; varying vec3 vNor; varying float vLen;
void main() {
  vTint = instanceColor; vLen = -position.x;
  vNor = mat3(modelViewMatrix) * mat3(instanceMatrix) * vec3(0., normalize(position.yz));
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
}`;
const BEAM_FRAG = `varying vec3 vTint; varying vec3 vNor; varying float vLen;
void main() {
  float body = pow(clamp(1. - vLen, 0., 1.), 2.2) * pow(abs(normalize(vNor).z), 1.6);
  gl_FragColor = vec4(vTint * body, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Six hand-flown shuttles, one per private lane on either side of the three nacelle arms. Nose is local +X. */
export function transferSkiff(seed: number): {
  group: T.Group;
  tick(t: number, busy: number, still: boolean): void;
} {
  const group = new T.Group();
  group.name = 'transferSkiff';
  const add = (
    name: string,
    geo: T.BufferGeometry,
    mat: T.Material,
    count: number,
    tinted: boolean,
    shadow: boolean,
  ): T.InstancedMesh => {
    const m = new T.InstancedMesh(geo, mat, count);
    m.name = name;
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = shadow;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if (tinted)
      m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(
        T.DynamicDrawUsage,
      );
    geo.addEventListener('dispose', () => m.dispose()); // geometry disposal also frees the instance buffers
    group.add(m);
    return m;
  };
  const metal = (metalness: number, roughness: number): T.Material =>
    new T.MeshStandardMaterial({ vertexColors: true, metalness, roughness, side: T.DoubleSide });
  const ports = [-0.018, -0.006, 0.006, 0.018].flatMap((x) =>
    pair(() => box(0.0075, 0.006, 0.003), x, 0.011, 0.0235, 3.2, 2.1, 1.05),
  );
  const hull = add(
    'hull',
    fuse([
      [pill(0.026, 0.07), 0, 0, 0, 0.78, 0.8, 0.82],
      [tube(0.021, 0.0265, 0.028), -0.052, 0, 0, 0.42, 0.44, 0.47],
      [tube(0.0266, 0.0266, 0.007, true), 0.026, 0, 0, 0.75, 0.2, 0.03],
      [box(0.05, 0.008, 0.012), -0.012, 0.027, 0, 0.5, 0.52, 0.55],
      ...pair(() => pill(0.008, 0.046), -0.008, -0.008, 0.032, 0.62, 0.64, 0.67),
    ]),
    metal(0.3, 0.38),
    6,
    false,
    true,
  );
  const trim = add(
    'trim',
    fuse([
      [ring(0.0262, 0.0014), -0.028, 0, 0, 0.1, 0.11, 0.13],
      [ring(0.0262, 0.0014), 0.034, 0, 0, 0.1, 0.11, 0.13],
      [ring(0.011, 0.0028), 0.0605, 0, 0, 0.3, 0.31, 0.33],
      [new T.CylinderGeometry(0.0007, 0.0007, 0.022, 5), 0.012, 0.036, 0, 0.3, 0.3, 0.3],
      ...pair(() => tube(0.0105, 0.006, 0.02, true), -0.075, 0, 0.0125, 0.16, 0.15, 0.15),
      ...pair(() => box(0.044, 0.002, 0.022), -0.02, 0.002, 0.034, 0.06, 0.08, 0.13),
    ]),
    metal(0.55, 0.42),
    6,
    false,
    true,
  );
  const glass = add(
    'glass',
    fuse([
      ...ports,
      [new T.SphereGeometry(0.0268, 14, 6, Math.PI - 0.8, 1.6, 0.75, 0.5), 0.035, 0, 0, 1.1, 1.9, 2.6],
    ]),
    new T.MeshBasicMaterial({ vertexColors: true }),
    6,
    false,
    false,
  );
  const reactor = add(
    'reactor',
    fuse([
      [ring(0.0225, 0.0028), -0.062, 0, 0, 1, 1, 1],
      ...pair(() => new T.CircleGeometry(0.0075, 14).rotateY(-QUARTER), -0.078, 0, 0.0125, 1, 1, 1),
    ]),
    new T.MeshBasicMaterial(),
    6,
    true,
    false,
  );
  const nav = add('nav', new T.SphereGeometry(0.0055, 10, 8), new T.MeshBasicMaterial(), 18, true, false);
  const beam = add(
    'beam',
    new T.CylinderGeometry(1.7, 0.8, 1, 18, 5, true).translate(0, 0.5, 0).rotateZ(QUARTER),
    new T.ShaderMaterial({
      vertexShader: BEAM_VERT,
      fragmentShader: BEAM_FRAG,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    12,
    true,
    false,
  );
  const berth = add(
    'berth',
    fuse([
      [box(0.15, 0.008, 0.19), 0, -0.052, -0.02, 0.2, 0.21, 0.23],
      [box(0.03, 0.03, 0.02), 0, -0.04, -0.105, 0.34, 0.35, 0.37],
      ...pair(() => box(0.15, 0.006, 0.006), 0, -0.045, 0.03, 0.5, 0.3, 0.06),
    ]),
    metal(0.45, 0.5),
    12,
    false,
    true,
  );
  const guide = add(
    'guide',
    fuse([
      [box(0.02, 0.005, 0.005), -0.05, -0.0455, 0.07, 1, 1, 1],
      [box(0.02, 0.005, 0.005), 0.05, -0.0455, 0.07, 1, 1, 1],
    ]),
    new T.MeshBasicMaterial(),
    12,
    true,
    false,
  );
  const moving = [hull, trim, glass, reactor, nav, beam, guide];

  const M = new T.Matrix4(),
    P = new T.Matrix4(),
    V = new T.Vector3(),
    ONE = new T.Vector3(1, 1, 1);
  const Q = new T.Quaternion(),
    E = new T.Euler(),
    C = new T.Color();
  const lanes = Array.from({ length: 6 }, (_, i): Lane => {
    const side = i % 2 ? -1 : 1,
      lead = 2 + 6 * hash(seed, i + 6, 0),
      period = 2 * LEG + lead;
    const arm = new T.Matrix4().makeRotationY((Math.floor(i / 2) * Math.PI * 2) / 3);
    for (let end = 0; end < 2; end++) {
      const r = R0 + SPAN * end;
      M.makeRotationY(side > 0 ? 0 : Math.PI)
        .setPosition(Math.sqrt(r * r - BERTH_Z * BERTH_Z), 0.3 + 0.08 * end, side * BERTH_Z)
        .premultiply(arm);
      berth.setMatrixAt(i * 2 + end, M);
      guide.setMatrixAt(i * 2 + end, M);
    }
    return { side, arm, lead, period, phase: hash(seed, i + 12, 0) * period, cycle: NaN, go: false };
  });
  const lamp = (n: number, x: number, y: number, z: number, r: number, g: number, b: number): void => {
    nav.setMatrixAt(n, P.makeTranslation(x, y, z).premultiply(M));
    nav.setColorAt(n, C.setRGB(r, g, b));
  };

  function tick(t: number, busy: number, still: boolean): void {
    for (let i = 0; i < lanes.length; i++) {
      const l = lanes[i];
      if (!l) continue;
      const clock = t + l.phase,
        n = Math.floor(clock / l.period),
        side = l.side;
      if (n !== l.cycle) {
        l.cycle = n;
        l.go = hash(seed, i, n) < clamp(busy);
      } // demand latches only while docked at the habitat
      const q = still || !l.go ? -1 : clock - n * l.period - l.lead,
        back = q >= LEG,
        leg = back ? q - LEG : q;
      const u = leg > 0 && leg < FLY ? leg / FLY : 0,
        dir = back ? -1 : 1;
      const done = leg >= FLY ? 1 : travel(u),
        s = back ? 1 - done : done;
      const turn = Math.PI * ((back ? 1 : 0) + ease((leg - FLY - 0.8) / (DWELL - 1.6)));

      const k = Math.sin(Math.PI * s) ** 2,
        dk = Math.PI * Math.sin(2 * Math.PI * s),
        hand = 0.006 * k,
        r = R0 + SPAN * s;
      const z = BERTH_Z + 0.11 * k + hand * Math.sin(q * 1.7 + i),
        x = Math.sqrt(r * r - z * z);
      const dz = 0.11 * dk,
        dx = (r * SPAN - z * dz) / x,
        dy = 0.48 * s * (1 - s) + 0.12 * dk,
        v = speed(u);
      V.set(x, 0.3 + 0.08 * ease(s) + 0.12 * k + hand * Math.sin(q * 2.3 + i * 2), side * z);
      E.set(
        dir * side * 0.22 * Math.cos(2 * Math.PI * s) * v * v,
        Math.atan2(-side * dz, dx) + side * turn,
        dir * 0.6 * Math.atan2(dy, Math.sqrt(dx * dx + dz * dz)),
        'YZX',
      );
      M.compose(V, Q.setFromEuler(E), ONE).premultiply(l.arm);
      hull.setMatrixAt(i, M);
      trim.setMatrixAt(i, M);
      glass.setMatrixAt(i, M);
      reactor.setMatrixAt(i, M);

      const power = burn(u),
        heat = 0.6 + 1.6 * power + (still ? 0 : 0.1 * Math.sin(clock * 2.1));
      reactor.setColorAt(i, C.setRGB(6 * heat, 1.9 * heat, 0.45 * heat));
      const f = clock / 1.7 - Math.floor(clock / 1.7);
      const glow = still ? 0.7 : 0.25 + 0.75 * ease(0.5 + 0.5 * Math.sin(clock * 2.6));
      const strobe = still ? 1.5 : 0.15 + 9 * (flash((f - 0.12) / 0.03) + flash((f - 0.26) / 0.03));
      lamp(i * 3, 0, 0.002, -0.045, 7 * glow, 0.25 * glow, 0.12 * glow);
      lamp(i * 3 + 1, 0, 0.002, 0.045, 0.15 * glow, 5.5 * glow, 0.9 * glow);
      lamp(i * 3 + 2, -0.034, 0.034, 0, strobe, strobe, strobe * 1.08);
      const reach = (0.05 + 0.16 * power) * (1 + 0.05 * Math.sin(q * 31));
      for (let j = 0; j < 2; j++) {
        beam.setMatrixAt(
          i * 2 + j,
          P.makeScale(reach, 0.009, 0.009)
            .setPosition(-0.085, 0, j ? -0.0125 : 0.0125)
            .premultiply(M),
        );
        beam.setColorAt(i * 2 + j, C.setRGB(7 * power, 7.6 * power, 8.6 * power));
        const near = ease(j ? 4 * s - 3 : 1 - 4 * s);
        guide.setColorAt(i * 2 + j, C.setRGB(2.4 - 2.1 * near, 0.9 + 1.3 * near, 0.12 + 1.4 * near));
      }
    }
    for (let j = 0; j < moving.length; j++) {
      const m = moving[j];
      if (!m) continue;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
  tick(0, 0, true);
  return { group, tick };
}
