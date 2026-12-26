/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';

const SEGS = 4,
  FINS = 13,
  R0 = 0.3,
  R1 = 0.86,
  TOP = -0.0605; // hull sits 0.5 mm-scale under the deck
const HINGE_Y = -0.088,
  HINGE_Z = 0.1,
  PIPE_Y = -0.0715,
  WRAP = Math.PI * 200;
const clamp01 = (v: number): number => (v > 0 ? Math.min(v, 1) : 0); // NaN -> 0
const smooth = (a: number, b: number, v: number): number => {
  const x = clamp01((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};
type Vert = readonly [x: number, y: number, z: number, edge: number];
interface Door {
  base: T.Matrix4;
  delay: number;
  open: number;
  phase: number;
  rate: number;
  plates: T.Matrix4[];
  fins: T.Matrix4[];
}

/** Knife-edged blade: root on y=0, edge toward -y, length along -z, all unit sized. aEdge marks hot rims. */
function finGeometry(): T.BufferGeometry {
  const pos: number[] = [],
    edge: number[] = [];
  const quad = (a: Vert, b: Vert, c: Vert, d: Vert): void => {
    for (const v of [a, b, c, a, c, d]) {
      pos.push(v[0], v[1], v[2]);
      edge.push(v[3]);
    }
  };
  const station = (s: number, depth: number, w: number, hot: number) => ({
    rp: [w, 0, -s, hot] as Vert,
    rn: [-w, 0, -s, hot] as Vert,
    ep: [w * 0.24, -depth, -s, 1] as Vert,
    en: [-w * 0.24, -depth, -s, 1] as Vert,
  });
  const first = station(0, 0.35, 0.5, 0);
  let a = first;
  for (const b of [
    station(0.1, 1, 0.5, 0),
    station(0.62, 1, 0.5, 0),
    station(0.9, 0.62, 0.4, 0.1),
    station(1, 0.2, 0.2, 0.85),
  ]) {
    quad(a.rp, a.ep, b.ep, b.rp);
    quad(a.rn, b.rn, b.en, a.en); // flanks
    quad(a.ep, a.en, b.en, b.ep);
    quad(a.rp, b.rp, b.rn, a.rn); // knife edge, root
    a = b;
  }
  quad(first.rp, first.rn, first.en, first.ep);
  quad(a.rp, a.ep, a.en, a.rn); // end caps
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('aEdge', new T.Float32BufferAttribute(edge, 1));
  g.computeVertexNormals();
  return g;
}

function patch(
  m: T.MeshStandardMaterial,
  key: string,
  attrs: string,
  shared: string,
  vert: string,
  frag: string,
  uniforms: Record<string, T.IUniform> = {},
): void {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${attrs}\n${shared}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vert}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${shared}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${frag}`);
  };
  m.customProgramCacheKey = () => key;
}

export function cityRadiator(seed: number): {
  root: T.Group;
  tick(t: number, load: number, still: boolean): void;
} {
  let s = seed | 0;
  const rnd = (): number => {
    // mulberry32, private to this instance
    s = (s + 0x6d2b79f5) | 0;
    let q = Math.imul(s ^ (s >>> 15), 1 | s);
    q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q;
    return ((q ^ (q >>> 14)) >>> 0) / 4294967296;
  };
  const up = new T.Vector3(0, 1, 0);
  const place = (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    yaw = 0,
  ): T.Matrix4 =>
    new T.Matrix4().compose(
      new T.Vector3(x, y, z),
      new T.Quaternion().setFromAxisAngle(up, yaw),
      new T.Vector3(sx, sy, sz),
    );
  const tube = (a: T.Vector3, b: T.Vector3, r: number): T.Matrix4 => {
    const d = b.clone().sub(a),
      len = d.length();
    return new T.Matrix4().compose(
      a.clone().add(b).multiplyScalar(0.5),
      new T.Quaternion().setFromUnitVectors(up, d.divideScalar(len)),
      new T.Vector3(r, len, r),
    );
  };
  const hull: T.Matrix4[] = [],
    pipes: T.Matrix4[] = [],
    collars: T.Matrix4[] = [],
    gains: number[] = [],
    doors: Door[] = [];
  const pitch = (R1 - R0) / SEGS,
    mid = (R0 + R1) / 2,
    span = R1 - R0;

  for (let arm = 0; arm < 3; arm++) {
    const frame = new T.Matrix4().makeRotationY((-arm * Math.PI * 2) / 3); // local +X -> (cos a, 0, sin a)
    const add = (list: T.Matrix4[], m: T.Matrix4): void => {
      list.push(m.premultiply(frame));
    };
    const along = (list: T.Matrix4[], x: number, len: number, y: number, z: number, r: number): void =>
      add(list, tube(new T.Vector3(x - len / 2, y, z), new T.Vector3(x + len / 2, y, z), r));
    add(hull, place(mid, TOP - 0.0015, 0, span, 0.003, 0.224)); // recess ceiling
    add(hull, place(mid, TOP - 0.01, 0, span, 0.02, 0.008)); // keel
    for (let i = 0; i <= SEGS; i++)
      add(
        hull,
        place(
          T.MathUtils.clamp(R0 + i * pitch, R0 + 0.003, R1 - 0.003),
          TOP - 0.01,
          0,
          0.005,
          0.02,
          0.212,
        ),
      );
    for (const side of [1, -1]) {
      // starboard, port
      add(hull, place(mid, TOP - 0.012, side * 0.109, span, 0.024, 0.008)); // side rail hides the plumbing edge-on
      for (const [z, r] of [
        [0.04, 0.0065],
        [0.072, 0.0045],
      ] as const) {
        // supply and return
        along(pipes, mid, span - 0.008, PIPE_Y, side * z, r);
        for (let i = 0; i <= SEGS; i++)
          along(
            collars,
            T.MathUtils.clamp(R0 + i * pitch, R0 + 0.007, R1 - 0.007),
            0.012,
            PIPE_Y,
            side * z,
            r * 1.3,
          );
      }
      for (let i = 0; i < SEGS; i++) {
        const rc = R0 + (i + 0.5) * pitch,
          feed = rc + (rnd() < 0.5 ? -0.045 : 0.045) + (rnd() - 0.5) * 0.012;
        add(hull, place(feed, PIPE_Y, side * 0.04, 0.016, 0.014, 0.015)); // valve block
        add(
          pipes,
          tube(
            new T.Vector3(feed, PIPE_Y, side * 0.04),
            new T.Vector3(feed, -0.084, side * HINGE_Z),
            0.003,
          ),
        );
        for (const k of [-0.045, 0.045]) along(collars, rc + k, 0.032, HINGE_Y, side * HINGE_Z, 0.005); // rotary unions
        const base = place(rc, HINGE_Y, side * HINGE_Z, 1, 1, 1, side > 0 ? 0 : Math.PI).premultiply(
          frame,
        );
        const plates = [
          place(0, 0, -0.0345, 0.128, 0.004, 0.063),
          place(0, 0.003, -0.024, 0.128, 0.004, 0.005),
          place(0, 0.003, -0.061, 0.128, 0.004, 0.005),
        ];
        const fins: T.Matrix4[] = [];
        for (let f = 0; f < FINS; f++) {
          fins.push(
            place(
              ((f + 0.5) / FINS - 0.5) * 0.122 + (rnd() - 0.5) * 0.0032,
              -0.0018,
              -0.01,
              0.0022,
              0.01 + rnd() * 0.003,
              0.066 + rnd() * 0.014,
              (rnd() - 0.5) * 0.036,
            ),
          );
          gains.push(0.7 + rnd() * 0.3);
        }
        doors.push({
          base,
          plates,
          fins,
          delay: (i / (SEGS - 1)) * 0.3 + rnd() * 0.15,
          open: 1.33 + rnd() * 0.1,
          phase: rnd() * 6.283,
          rate: 0.35 + rnd() * 0.4,
        });
      }
    }
  }

  const flow = { value: 0 };
  const steel = new T.MeshStandardMaterial({ color: 0x1b2026, metalness: 0.8, roughness: 0.48 });
  const plateMat = new T.MeshStandardMaterial({
    color: 0x15191e,
    metalness: 0.75,
    roughness: 0.42,
    emissive: 0x000000,
  });
  const finMat = new T.MeshStandardMaterial({
    color: 0x090a0d,
    metalness: 0.4,
    roughness: 0.36,
    emissive: 0x000000,
  });
  const fuelMat = new T.MeshStandardMaterial({
    color: 0xb8620c,
    metalness: 0.05,
    roughness: 0.18,
    emissive: 0xff7a12,
  });
  patch(
    finMat,
    'city-radiator-fin',
    'attribute float aEdge; attribute float aGain;',
    'varying float vEdge; varying float vGain; varying vec3 vGrain;',
    'vEdge = aEdge; vGain = aGain; vGrain = position * vec3(2.9, 17.0, 117.0);',
    `vec3 cell = floor(vGrain + vGain * 91.0);
    float fleck = step(0.93, fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453));
    fleck *= 1.0 - smoothstep(0.35, 1.0, length(fwidth(vGrain))); // vanish before they alias
    roughnessFactor = mix(roughnessFactor, 0.12, fleck);
    diffuseColor.rgb += fleck * 0.05;
    totalEmissiveRadiance *= vGain * mix(0.07, 1.0, smoothstep(0.55, 1.0, vEdge));`,
  );
  patch(
    fuelMat,
    'city-radiator-fuel',
    '',
    'varying float vAxial; uniform float uFlow;',
    'vAxial = position.y * length(instanceMatrix[1].xyz);',
    `float core = abs(dot(normal, normalize(vViewPosition))); // longer optical path through the middle
    float slug = sin(vAxial * 70.0 - uFlow) * sin(vAxial * 43.0 - uFlow * 0.61);
    totalEmissiveRadiance *= mix(0.25, 1.0, core * core) * (0.78 + 0.22 * slug);`,
    { uFlow: flow },
  );

  const root = new T.Group();
  root.name = 'cityRadiator';
  const mesh = (
    name: string,
    g: T.BufferGeometry,
    m: T.Material,
    list: readonly T.Matrix4[],
  ): T.InstancedMesh => {
    const out = new T.InstancedMesh(g, m, list.length);
    out.name = name;
    list.forEach((x, i) => out.setMatrixAt(i, x));
    out.boundingSphere = new T.Sphere(new T.Vector3(0, -0.12, 0), 0.9); // covers every pose, so culling never goes stale
    out.receiveShadow = true;
    root.add(out);
    return out;
  };
  const box = new T.BoxGeometry(1, 1, 1),
    cyl = new T.CylinderGeometry(1, 1, 1, 14),
    finGeo = finGeometry();
  finGeo.setAttribute('aGain', new T.InstancedBufferAttribute(new Float32Array(gains), 1));
  mesh('hull', box, steel, hull);
  mesh('collars', cyl, steel, collars);
  mesh('manifolds', cyl, fuelMat, pipes);
  const plateMesh = mesh(
    'plates',
    box,
    plateMat,
    doors.flatMap((d) => d.plates),
  );
  const finMesh = mesh(
    'fins',
    finGeo,
    finMat,
    doors.flatMap((d) => d.fins),
  );
  for (const m of [plateMesh, finMesh]) m.instanceMatrix.setUsage(T.DynamicDrawUsage);

  const swing = new T.Matrix4(),
    hinge = new T.Matrix4(),
    world = new T.Matrix4();
  let last: number | undefined,
    heat = 0,
    deploy = 0,
    posed = -1,
    swaying = false;
  const pose = (t: number, sway: number): void => {
    let p = 0,
      f = 0;
    for (const d of doors) {
      const e = smooth(0, 1, deploy * 1.45 - d.delay);
      const flex =
        Math.sin(t * d.rate + d.phase) * 0.6 + Math.sin(t * d.rate * 1.618 + d.phase * 2.3) * 0.4;
      hinge.multiplyMatrices(d.base, swing.makeRotationX(-e * (d.open + 0.01 * sway * flex)));
      for (const m of d.plates) plateMesh.setMatrixAt(p++, world.multiplyMatrices(hinge, m));
      for (const m of d.fins) finMesh.setMatrixAt(f++, world.multiplyMatrices(hinge, m));
    }
    plateMesh.instanceMatrix.needsUpdate = finMesh.instanceMatrix.needsUpdate = true;
  };
  /** still: no travel, sway or flow; doors take their commanded pose and heat keeps fading (first still tick is settled). */
  const tick = (t: number, load: number, still: boolean): void => {
    const now = Number.isFinite(t) ? t : (last ?? 0),
      dt = last === undefined ? 0 : Math.max(0, now - last),
      want = clamp01(load);
    heat =
      last === undefined && still ? want : want + (heat - want) * Math.exp(-dt / (want > heat ? 7 : 11));
    last = now;
    const goal = smooth(0.02, 0.4, Math.max(want, heat)); // stay open until cool
    deploy = still ? goal : deploy + T.MathUtils.clamp(goal - deploy, -dt / 9, dt / 6);
    const moving = !still && deploy > 0;
    if (moving || swaying || deploy !== posed) pose(now, still ? 0 : 1);
    posed = deploy;
    swaying = moving;
    if (!still) flow.value = (flow.value + dt * want * 4) % WRAP;
    for (const m of [finMat, plateMat]) m.emissive.setRGB(0.5 + 0.3 * heat, 0.015 + 0.045 * heat, 0.006);
    finMat.emissiveIntensity = 1.6 * heat ** 1.8;
    plateMat.emissiveIntensity = 0.35 * heat ** 2.4;
    fuelMat.emissiveIntensity = 0.1 + 0.4 * heat;
  };
  pose(0, 0);
  return { root, tick };
}
