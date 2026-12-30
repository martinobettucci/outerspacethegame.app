/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';
import { CivicBatch } from './civicBatch';

type Vec = readonly [number, number, number];
interface Part {
  p: T.Vector3;
  q: T.Quaternion;
  s: T.Vector3;
  slide: T.Vector3;
  birth: number;
  settle: number;
  tint: Vec;
  slot: number;
}
interface Arm {
  id: number;
  q: T.Quaternion;
  tip: T.Vector3;
  normal: T.Vector3;
  arc: number;
}
interface Flake {
  arm: Arm;
  dir: T.Vector3;
  rate: number;
  phase: number;
  slot: number;
}

const R0 = 0.18,
  SEG = 0.32,
  BAY = 0.08; // arm layout, world units
const START = 0.03,
  STEP = 0.088,
  WORK = 0.112; // segment schedule, progress units
const sat = (x: number): number => (x > 0 ? (x < 1 ? x : 1) : 0);
const ease = (x: number): number => {
  const k = sat(x);
  return k * k * (3 - 2 * k);
};

export function lattice(seed: number, packed = false): {
  root: T.Group;
  tick(seconds: number, progress: number, still: boolean): void;
} {
  let state = seed >>> 0;
  const rnd = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let h = Math.imul(state ^ (state >>> 15), state | 1);
    h ^= h + Math.imul(h ^ (h >>> 7), h | 61);
    return ((h ^ (h >>> 14)) >>> 0) / 4294967296;
  };
  const root = new T.Group(),
    dock = new T.Group();
  root.add(dock);
  const up = new T.Vector3(0, 1, 0),
    P = new T.Vector3(),
    S = new T.Vector3(),
    D = new T.Vector3();
  const Q = new T.Quaternion(),
    M = new T.Matrix4(),
    hub = new T.Quaternion();
  const phase = rnd() * Math.PI * 2,
    jobs: Array<() => void> = [];
  let p = 0,
    t = 0,
    last = -1,
    lift = 0,
    slot = 0;

  // Unit +Y geometry stretched from a to b in an arm's frame; the result is left in P, Q, S.
  const pose = (
    q: T.Quaternion,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    w: number,
    d = w,
  ): void => {
    D.set(bx - ax, by - ay, bz - az);
    S.set(w, Math.max(D.length(), 1e-5), d);
    Q.setFromUnitVectors(up, D.normalize()).premultiply(q);
    P.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2).applyQuaternion(q);
  };
  const add = (
    kit: Part[],
    q: T.Quaternion,
    a: Vec,
    b: Vec,
    w: number,
    birth: number,
    tint: Vec,
    slide = 0,
    settle = 0.02,
    d = w,
  ): void => {
    pose(q, ...a, ...b, w, d);
    kit.push({
      p: P.clone(),
      q: Q.clone(),
      s: S.clone(),
      slide: new T.Vector3(0, 0, slide).applyQuaternion(q),
      birth,
      settle,
      tint,
      slot: kit.length,
    });
  };
  const hue = (mesh: CivicBatch, i: number, r: number, g: number, b: number) => mesh.tint(i,r,g,b);
  const bake = (
    name: string,
    parent: T.Group,
    geo: T.BufferGeometry,
    mat: T.Material,
    kit: Part[],
    extra = 0,
  ): CivicBatch => {
    const mesh = new CivicBatch(name, geo, mat, kit.length + extra,
      new T.Sphere(new T.Vector3(), 1.35), packed && name !== 'truss');
    kit.forEach((k) => hue(mesh, k.slot, ...k.tint));
    const lay = (k: Part): void => {
      // The last frame already laid every settled beam. A seek can
      // run either way, including the first frame after a long hold.
      if (packed && last >= 0 && ((p <= k.birth && last <= k.birth) ||
          (p >= k.birth + k.settle && last >= k.birth + k.settle))) return;
      const e = ease((p - k.birth) / k.settle);
      P.copy(k.p).addScaledVector(k.slide, 1 - e);
      S.copy(k.s);
      if (e > 0) S.y *= e;
      else S.setScalar(0);
      mesh.move(k.slot, M.compose(P, k.q, S));
    };
    const job = (): void => {
      kit.forEach(lay);
      mesh.flush();
    };
    if (parent === root) jobs.push(job);
    else job();
    parent.add(mesh.mesh);
    return mesh;
  };

  const hull: Part[] = [],
    frame: Part[] = [],
    seam: Part[] = [],
    lamp: Part[] = [],
    girder: Part[] = [];
  const pale: Vec = [0.5, 0.53, 0.57],
    dark: Vec = [0.09, 0.105, 0.125],
    steel: Vec = [0.24, 0.265, 0.29],
    warm: Vec = [2.1, 1.3, 0.55];
  const arms = [0, 1, 2].map(
    (id): Arm => ({
      id,
      q: new T.Quaternion().setFromAxisAngle(up, (id * Math.PI * 2) / 3),
      tip: new T.Vector3(),
      normal: new T.Vector3(),
      arc: 0,
    }),
  );
  add(hull, hub, [0, -0.05, 0], [0, 0.05, 0], 0.26, 0, pale, 0, 0.01);
  add(hull, hub, [0, -0.082, 0], [0, 0.082, 0], 0.17, 0, dark, 0, 0.01);
  add(hull, hub, [0, 0.04, 0], [0, 0.066, 0], 0.21, 0, steel, 0, 0.01);
  add(hull, hub, [0, 0.06, 0], [0, 0.09, 0], 0.1, 0, pale, 0, 0.01);
  arms.forEach(({ q, id }) => {
    add(hull, q, [0.1, 0, 0], [R0, 0, 0], 0.1, 0, steel, 0, 0.01);
    add(hull, q, [0.15, 0, 0], [0.166, 0, 0], 0.124, 0, dark, 0, 0.01);
    for (let j = -1; j < 2; j++)
      add(frame, q, [0.09, 0.054, j * 0.035], [0.125, 0.054, j * 0.035], 0.01, 0, steel, 0, 0.01);
    for (let j = 0; j < 4; j++) {
      const f = 0.62 + j * 0.28;
      add(
        lamp,
        q,
        [Math.cos(f - 0.08) * 0.131, 0.02, Math.sin(f - 0.08) * 0.131],
        [Math.cos(f + 0.08) * 0.131, 0.02, Math.sin(f + 0.08) * 0.131],
        0.009,
        0,
        warm,
        0,
        0.01,
      );
    }
    for (let s = 0; s < 3; s++) {
      const x0 = R0 + s * SEG;
      for (let b = 0; b < 4; b++) {
        const x = x0 + b * BAY,
          x1 = x + BAY,
          a = x + 0.006,
          c = x1 - 0.006,
          alt = b % 2 ? 0.06 : -0.06;
        const birth = START + (s * 3 + id) * STEP + (WORK * b) / 4,
          v = 0.82 + rnd() * 0.36;
        add(hull, q, [x + 0.004, 0, 0], [x1 - 0.004, 0, 0], 0.1, birth, [0.5 * v, 0.53 * v, 0.57 * v]);
        add(hull, q, [x, 0, 0], [x + 0.012, 0, 0], 0.116, birth, dark);
        add(seam, q, [a - 0.06, 0, 0], [a + 0.06, 0, 0], 0.12, birth, [0, 0, 0], 0, 0.006);
        for (const z of [-1, 1]) {
          for (const y of [-0.06, 0.06])
            add(
              frame,
              q,
              [x + 0.003, y, z * 0.06],
              [x1 - 0.003, y, z * 0.06],
              0.009,
              birth + 0.003,
              steel,
              z * 0.025,
            );
          add(frame, q, [a, -0.06, z * -0.06], [a, 0.06, z * 0.06], 0.008, birth, dark);
          add(frame, q, [a, -alt, z * 0.06], [c, alt, z * 0.06], 0.006, birth + 0.006, steel, z * 0.02);
          add(
            lamp,
            q,
            [x + 0.026, 0.02, z * 0.048],
            [x + 0.06, 0.02, z * 0.048],
            0.008,
            birth + 0.05,
            warm,
          );
        }
        add(frame, q, [a, 0.06, -alt], [c, 0.06, alt], 0.006, birth + 0.006, steel);
        add(
          frame,
          q,
          [x + 0.022, 0.052, 0],
          [x + 0.045 + rnd() * 0.022, 0.052, 0],
          0.014,
          birth + 0.005,
          rnd() < 0.35 ? [0.38, 0.25, 0.1] : dark,
          0,
          0.02,
          0.03 + rnd() * 0.03,
        );
      }
      for (const z of [-1, 1]) // radiators run out once the gantry has cleared the segment
        add(
          frame,
          q,
          [x0 + 0.03, 0, z * 0.0885],
          [x0 + 0.29, 0, z * 0.0885],
          0.005,
          0.985 - 0.015 * s,
          [0.035, 0.055, 0.1],
          z * -0.04,
          0.013,
          0.046,
        );
    }
    add(hull, q, [1.124, 0, 0], [1.14, 0, 0], 0.116, START + (6 + id) * STEP + WORK * 0.75, dark);
  });
  for (let n = 0; n < 12; n++)
    arms.forEach(({ q }) => {
      // inboard to outboard, so mesh.count erects and strikes it
      const x = R0 + n * BAY,
        a = x + 0.006,
        c = x + BAY - 0.006,
        flip = n % 2 ? 1 : -1,
        grey: Vec = [0.13, 0.145, 0.16];
      for (const z of [-0.108, 0.108]) {
        for (const y of [-0.084, -0.045]) add(girder, q, [x, y, z], [x + BAY, y, z], 0.011, -1, grey);
        add(girder, q, [a, -0.0645 - flip * 0.0195, z], [c, -0.0645 + flip * 0.0195, z], 0.007, -1, steel);
        add(girder, q, [x + 0.004, -0.084, z], [x + 0.004, -0.045, z], 0.007, -1, steel);
      }
      add(girder, q, [a, -0.084, -0.108], [a, -0.084, 0.108], 0.008, -1, grey);
      add(girder, q, [a, -0.084, -0.1 * flip], [c, -0.084, 0.1 * flip], 0.006, -1, steel);
    });

  const metal = (roughness: number, metalness: number, color = 0xffffff): T.Material =>
    new T.MeshStandardMaterial({ roughness, metalness, color });
  const light = (): T.Material =>
    new T.MeshBasicMaterial({ blending: T.AdditiveBlending, transparent: true, depthWrite: false });
  bake('hull', root, new T.CylinderGeometry(0.5, 0.5, 1, 24), metal(0.42, 0.5), hull);
  bake('frame', root, new T.BoxGeometry(), metal(0.38, 0.55), frame);
  const seams = bake(
    'seam',
    root,
    new T.TorusGeometry(0.5, 0.035, 6, 28).rotateX(Math.PI / 2),
    light(),
    seam,
  );
  const spark = bake('spark', root, new T.OctahedronGeometry(0.5), light(), lamp, 3 + 3 * 18);
  const truss = bake('truss', dock, new T.BoxGeometry(), metal(0.6, 0.45), girder);
  const crane = bake(
    'crane',
    dock,
    new T.BoxGeometry(),
    metal(0.5, 0.4, new T.Color(0.42, 0.25, 0.07).getHex()),
    [],
    36,
  );
  const brass = bake('brass', dock, new T.CylinderGeometry(0.5, 0.5, 1, 12), metal(0.25, 0.65), [], 30);
  for (let i = 0; i < 30; i++)
    if (i % 2) hue(brass, i, 0.72, 0.74, 0.77);
    else hue(brass, i, 0.78, 0.45, 0.13);
  const flakes = arms.flatMap((arm) =>
    Array.from(
      { length: 18 },
      (_, i): Flake => ({
        arm,
        dir: new T.Vector3(rnd() * 1.4 - 0.7, rnd() - 0.5, rnd() - 0.5),
        rate: 0.5 + rnd() * 0.6,
        phase: rnd(),
        slot: lamp.length + 3 + arm.id * 18 + i,
      }),
    ),
  );

  const rise = (y: number): number => -0.045 + (y + 0.045) * lift; // gantry folds flat onto its rails
  const strut = (
    mesh: CivicBatch,
    q: T.Quaternion,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    w: number,
  ): void => {
    pose(q, ax, ay, az, bx, by, bz, w);
    mesh.move(slot++, M.compose(P, Q, S));
  };
  const ram = (
    q: T.Quaternion,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    w: number,
    k: number,
  ): void => {
    const x = ax + (bx - ax) * k,
      y = ay + (by - ay) * k,
      z = az + (bz - az) * k;
    strut(brass, q, ax, ay, az, x, y, z, w);
    strut(brass, q, x, y, z, bx, by, bz, w * 0.5);
  };
  const drive = (arm: Arm): void => {
    let along = 0,
      beat = 0; // each bay: dwell and weld for 45 %, then index to the next collar
    for (let s = 0; s < 3; s++) {
      const v = sat((p - START - (s * 3 + arm.id) * STEP) / WORK) * 4,
        i = Math.floor(v);
      along += (i + ease((v - i - 0.45) / 0.55)) * BAY;
      beat = Math.max(beat, v - i);
    }
    const q = arm.q,
      grip = ease(beat / 0.08) * (1 - ease((beat - 0.37) / 0.08));
    const rail = T.MathUtils.clamp(R0 + along - 0.03, 0.235, 1.085),
      cx = T.MathUtils.lerp(rail, 0.235, ease((p - 0.94) / 0.035));
    const swing = beat < 0.45 ? ease(beat / 0.45) : 1 - ease((beat - 0.45) / 0.55);
    const th = (swing * 2 - 1) * 1.63 + grip * 0.1 * Math.sin(t * 2.3 + phase + arm.id * 2.1),
      r = 0.074 - 0.01 * grip,
      tz = 0.08 * Math.sin(th);
    arm.normal.set(0, Math.cos(th), Math.sin(th));
    arm.tip.set(cx - rail + Math.min(R0 + along + 0.006, 1.134), rise(r * arm.normal.y), r * arm.normal.z);
    arm.arc = grip * (0.87 + 0.13 * Math.sin(t * 9 + phase + arm.id));
    slot = arm.id * 12;
    for (let k = -1; k < 2; k += 2) {
      const z = k * 0.1;
      strut(crane, q, cx - 0.047, -0.035, z, cx, rise(0.08), z, 0.012);
      strut(crane, q, cx + 0.047, -0.035, z, cx, rise(0.08), z, 0.012);
      strut(crane, q, cx - 0.028, rise(0.01), z, cx + 0.028, rise(0.01), z, 0.007);
      strut(crane, q, cx - 0.054, -0.034, z, cx + 0.054, -0.034, z, 0.014);
      strut(crane, q, cx, rise(0.045), z, cx, rise(0.08), z * 0.5, 0.007);
    }
    strut(crane, q, cx, rise(0.08), -0.1, cx, rise(0.08), 0.1, 0.014);
    strut(crane, q, cx - 0.012, rise(0.079), tz, cx + 0.012, rise(0.079), tz, 0.02);
    slot = arm.id * 10;
    for (let k = -1; k < 2; k += 2) {
      ram(q, cx, -0.035, k * 0.1, cx, rise(0.07), k * 0.1, 0.014, 0.5);
      ram(
        q,
        cx,
        rise(0.01),
        k * 0.1,
        cx,
        rise(0.01),
        k * (0.086 - 0.02 * grip),
        0.017,
        0.012 / (0.014 + 0.02 * grip),
      );
    }
    ram(q, cx, rise(0.079), tz, arm.tip.x, arm.tip.y, arm.tip.z, 0.013, 0.5);
    slot = lamp.length + arm.id;
    hue(spark, slot, 2.4 * arm.arc, 4.6 * arm.arc, 7 * arm.arc);
    strut(
      spark,
      q,
      arm.tip.x - 0.009,
      arm.tip.y,
      arm.tip.z,
      arm.tip.x + 0.009,
      arm.tip.y,
      arm.tip.z,
      0.018 * arm.arc,
    );
  };
  const fly = (f: Flake): void => {
    // zero gravity: straight, constant-speed paths
    const { q, tip, normal, arc } = f.arm,
      turn = t * f.rate + f.phase,
      age = turn - Math.floor(turn),
      h = (1 - age) * arc;
    const vx = f.dir.x,
      vy = f.dir.y + normal.y * 0.6,
      vz = f.dir.z + normal.z * 0.6,
      a = 0.01 + age * 0.11,
      b = a + 0.016 * (1 - age);
    slot = f.slot;
    hue(spark, slot, 5 * h, 3.4 * h * h, 3 * h ** 4);
    strut(
      spark,
      q,
      tip.x + vx * a,
      tip.y + vy * a,
      tip.z + vz * a,
      tip.x + vx * b,
      tip.y + vy * b,
      tip.z + vz * b,
      0.007 * h,
    );
  };
  const glow = (k: Part): void => {
    const h = p < k.birth ? 0 : Math.exp((k.birth - p) / 0.03),
      f = 1 + 0.08 * Math.sin(t * 7 + k.slot * 1.7 + phase);
    hue(seams, k.slot, 5 * h * f, 1.9 * h * h * f, 0.5 * h ** 4 * f);
  };
  const run = (job: () => void): void => job();
  const tick = (seconds: number, progress: number, still: boolean): void => {
    const next = sat(progress),
      rest = next === 0 || next === 1;
    if (rest && next === last) return; // empty or finished: no work, no uploads
    p = next;
    t = still || rest ? 0 : seconds;
    if (p !== last) jobs.forEach(run);
    last = p;
    dock.visible = !rest;
    truss.show(Math.round(girder.length * Math.min(ease(p / 0.01), 1 - sat((p - 0.955) / 0.045))));
    lift = ease(p / 0.01) * (1 - ease((p - 0.975) / 0.01));
    arms.forEach(drive);
    flakes.forEach(fly);
    seam.forEach(glow);
    crane.flush();
    brass.flush();
    spark.flush();
    seams.flush();
  };
  tick(0, 0, true);
  return { root, tick };
}
