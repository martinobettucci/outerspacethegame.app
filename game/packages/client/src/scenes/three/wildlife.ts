/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';

type Env = { height: (x: number, z: number) => number; margin: (x: number, z: number) => number };
type Track = { d: Float32Array; len: number }; // N rows: x, y, z, dy/dx, dy/dz, tangentX, tangentZ, curvature
type Curve = (a: number, p: [number, number]) => void;
const TAU = Math.PI * 2,
  N = 320,
  C = 8,
  REACH = 1.25,
  FOOT = 0.045,
  WATER = -0.25;
const DUTY = 0.3,
  SWEEP = 0.026,
  STRIDE = SWEEP / DUTY,
  BONE = 0.0145,
  RAMP = 0.14;
const LEG_PHASE = [0.5, 0.6, 0, 0.08]; // fore pair, hind pair: a rotary bound
const smooth = (v: number): number => {
  const k = Math.min(1, Math.max(0, v));
  return k * k * (3 - 2 * k);
};
const fract = (v: number): number => v - Math.floor(v);

/** Lofts closed skins along paths in YZ. Ring: [x, y, z, radiusX, radiusN, shade]. */
function sculpt() {
  const pos: number[] = [],
    col: number[] = [],
    idx: number[] = [];
  const loft = (
    rings: [number, number, number, number, number, number][],
    seg: number,
    marked = false,
    span = false,
  ): void => {
    const base = pos.length / 3;
    rings.forEach((r, i) => {
      const a = rings[Math.max(0, i - 1)]!,
        b = rings[Math.min(rings.length - 1, i + 1)]!;
      const l = Math.hypot(b[1] - a[1], b[2] - a[2]) || 1,
        ny = (b[2] - a[2]) / l,
        nz = (a[1] - b[1]) / l;
      for (let j = 0; j < seg; j++) {
        const c = Math.cos((j / seg) * TAU),
          s = Math.sin((j / seg) * TAU);
        const x = r[0] + r[3] * c,
          y = r[1] + ny * r[4] * s,
          z = r[2] + nz * r[4] * s;
        if (span) pos.push(z, y, -x);
        else pos.push(x, y, z);
        const v = !marked ? r[5] : s < -0.65 ? 1.45 : s < -0.1 ? 0.4 : r[5]; // pale belly, dark flank band
        col.push(v, v, v);
        if (i < rings.length - 1) {
          const p = base + i * seg + j,
            q = base + i * seg + ((j + 1) % seg);
          idx.push(p, q, p + seg, q, q + seg, p + seg);
        }
      }
    });
  };
  const build = (): T.BufferGeometry => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  return { loft, build };
}

export function wildlife(
  seed: number,
  environment: Env,
  width: number,
  depth: number,
  ice: boolean,
): { root: T.Group; tick(seconds: number, still: boolean, roost?: number, heading?: number): void } {
  let state = Math.imul(Math.floor(seed) ^ 0x5bd1e995, 0x9e3779b1) >>> 0;
  const rnd = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let v = Math.imul(state ^ (state >>> 15), 1 | state);
    v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
  const sym = (): number => rnd() * 2 - 1;
  const hw = width / 2,
    hd = depth / 2;
  const ground = (x: number, z: number): number => {
    const h = environment.height(x, z);
    return h > WATER ? h : WATER;
  };
  const dry = (x: number, z: number): boolean =>
    Math.abs(x) <= hw + REACH &&
    Math.abs(z) <= hd + REACH &&
    environment.margin(x, z) > 0.22 &&
    environment.height(x, z) > -0.205;
  const safe = (x: number, z: number): boolean =>
    dry(x, z) && dry(x + FOOT, z) && dry(x - FOOT, z) && dry(x, z + FOOT) && dry(x, z - FOOT);

  /** Resamples a closed curve at equal arc length, storing ground height, gradient and curvature. */
  const bake = (curve: Curve, strict: boolean): Track | null => {
    const M = N * 4,
      raw = new Float64Array((M + 1) * 3),
      p: [number, number] = [0, 0],
      d = new Float32Array(N * C);
    for (let j = 0, len = 0; j <= M; j++) {
      curve((j / M) * TAU, p);
      if (j) len += Math.hypot(p[0] - raw[j * 3 - 3]!, p[1] - raw[j * 3 - 2]!);
      raw[j * 3] = p[0];
      raw[j * 3 + 1] = p[1];
      raw[j * 3 + 2] = len;
    }
    const len = raw[M * 3 + 2]!,
      lim = (v: number): number => Math.max(-0.8, Math.min(0.8, v));
    for (let i = 0, j = 0; i < N; i++) {
      const at = (len * i) / N;
      while (j < M - 1 && raw[j * 3 + 5]! < at) j++;
      const k = (at - raw[j * 3 + 2]!) / (raw[j * 3 + 5]! - raw[j * 3 + 2]! || 1);
      const x = raw[j * 3]! + (raw[j * 3 + 3]! - raw[j * 3]!) * k,
        z = raw[j * 3 + 1]! + (raw[j * 3 + 4]! - raw[j * 3 + 1]!) * k;
      if (strict && !safe(x, z)) return null;
      const h = ground(x, z),
        e = ground(x + FOOT, z),
        w = ground(x - FOOT, z),
        s = ground(x, z + FOOT),
        n = ground(x, z - FOOT);
      const gx = (e - w) / (2 * FOOT),
        gz = (s - n) / (2 * FOOT);
      if (
        strict &&
        (Math.max(Math.abs(gx), Math.abs(gz)) > 0.6 ||
          Math.max(Math.abs(e + w - 2 * h), Math.abs(s + n - 2 * h)) > 0.012)
      )
        return null;
      d.set([x, h, z, lim(gx), lim(gz)], i * C);
    }
    for (let i = 0; i < N; i++) {
      const a = ((i + N - 1) % N) * C,
        b = ((i + 1) % N) * C,
        tx = d[b]! - d[a]!,
        tz = d[b + 2]! - d[a + 2]!,
        l = Math.hypot(tx, tz) || 1;
      d[i * C + 5] = tx / l;
      d[i * C + 6] = tz / l;
    }
    for (let i = 0; i < N; i++) {
      const a = ((i + N - 3) % N) * C,
        b = ((i + 3) % N) * C;
      d[i * C + 7] =
        Math.atan2(
          d[b + 5]! * d[a + 6]! - d[b + 6]! * d[a + 5]!,
          d[b + 5]! * d[a + 5]! + d[b + 6]! * d[a + 6]!,
        ) /
        ((6 * len) / N);
    }
    return { d, len };
  };

  // Herd: search for a dry oval in the natural band, shrinking it as attempts fail.
  const want = 7 + Math.floor(rnd() * 3);
  const lanes = Array.from({ length: want }, (_, i) => (i % 2 ? 1 : -1) * (0.022 + rnd() * 0.028));
  let herd: Track[] = [];
  for (let k = 0; k < 240 && !herd.length; k++) {
    const b = 0.34 - (0.16 * k) / 240,
      a = Math.max(b, (b * b) / 0.15),
      side = Math.floor(rnd() * 4),
      dir = rnd() < 0.5 ? -1 : 1;
    const out = 0.73 + sym() * (0.385 - b),
      bend = sym() * 0.04,
      sg = side & 1 ? 1 : -1;
    const mid = sym() * Math.max(0, (side < 2 ? hw : hd) + REACH - a - 0.12);
    const oval =
      (lane: number): Curve =>
      (q, p) => {
        const c = Math.cos(q * dir),
          s = Math.sin(q * dir),
          du = -a * s,
          dv = b * c - 2 * bend * c * s,
          l = Math.hypot(du, dv) || 1;
        const u = mid + a * c + (lane * dv) / l,
          v = out + b * s + bend * (c * c - 0.5) - (lane * du) / l;
        p[0] = side < 2 ? u : sg * (hw + v);
        p[1] = side < 2 ? sg * (hd + v) : u;
      };
    const centre = oval(0),
      p: [number, number] = [0, 0];
    let open = true;
    for (let j = 0; j < 24 && open; j++) {
      centre((j / 24) * TAU, p);
      open = safe(p[0], p[1]);
    }
    for (let i = 0; i < want && open; i++) {
      const track = bake(oval(lanes[i]!), true);
      if (track) herd.push(track);
      else {
        open = false;
        herd = [];
      }
    }
  }
  const H = herd.length,
    lap = H ? herd[0]!.len : 1,
    gap = Math.min(0.075, lap * 0.07);
  const beasts = herd.map((track, i) => ({
    track,
    size: i === 0 ? 1.05 : i === H - 1 ? 0.72 : 0.88 + rnd() * 0.17,
    lag: i * gap + rnd() * 0.012,
    delay: i * 0.16 + rnd() * 0.12,
    gait: rnd(),
    turn: sym() * 0.6,
    look: sym() * 0.9,
    peek: 0.4 + rnd() * 0.25,
  }));
  const period = 14 + rnd() * 4,
    run = period * 0.52,
    hop = run * 0.2,
    start = rnd() * period;

  // Flyers: a broad figure eight, high over the map and low in the peripheral turns.
  const B = 4 + Math.floor(rnd() * 3),
    long = width >= depth,
    X = hw + 0.7,
    Z = hd + 0.7,
    skew = rnd() * TAU,
    launch = rnd();
  const flock = Array.from({ length: B }, (_, i) => {
    const lane = (i - (B - 1) / 2) * 0.13 + sym() * 0.04,
      drift = rnd() * TAU,
      A = long ? X : Z,
      S = (long ? Z : X) * 0.82;
    const track = bake((q, p) => {
      const u = A * Math.sin(q),
        v = S * (0.85 * Math.sin(2 * q) + 0.15 * Math.sin(q + skew));
      const du = A * Math.cos(q),
        dv = S * (1.7 * Math.cos(2 * q) + 0.15 * Math.cos(q + skew));
      const o = (lane * (1 + 0.3 * Math.sin(2 * q + drift))) / (Math.hypot(du, dv) || 1);
      p[long ? 0 : 1] = u + dv * o;
      p[long ? 1 : 0] = v - du * o;
    }, false) as Track;
    return {
      track,
      size: 0.9 + rnd() * 0.18,
      lag: i * 0.16 + rnd() * 0.07,
      rise: sym() * 0.05,
      beat: 2.1 + rnd() * 0.6,
      drift,
    };
  });
  let lift = 0;
  const altitude = (x: number, z: number): number => {
    const e = (x / X) ** 2 + (z / Z) ** 2;
    return 0.42 + 0.6 / (1 + 5 * e * e) + lift;
  };
  let need = 0;
  for (const {
    track: { d },
  } of flock)
    for (let i = 0; i < N * C; i += C) need = Math.max(need, d[i + 1]! + 0.3 - altitude(d[i]!, d[i + 2]!));
  lift = need;

  // Geometry: +Z forward, +Y up.
  const torso = sculpt(),
    neck = sculpt(),
    limb = sculpt(),
    wing = sculpt();
  torso.loft(
    [
      [0, 0.001, -0.0175, 0.0004, 0.0004, 0.8],
      [0, 0.001, -0.015, 0.004, 0.005, 0.9],
      [0, 0.0005, -0.009, 0.005, 0.0062, 1],
      [0, -0.0005, 0, 0.0048, 0.006, 0.95],
      [0, 0, 0.008, 0.005, 0.0068, 1],
      [0, 0.0015, 0.0135, 0.0036, 0.0052, 1],
      [0, 0.0025, 0.0168, 0.0004, 0.0004, 1],
    ],
    12,
    true,
  );
  neck.loft(
    [
      [0, -0.003, -0.002, 0.0032, 0.0046, 1],
      [0, 0.003, 0.0022, 0.0025, 0.0034, 1],
      [0, 0.009, 0.0068, 0.0018, 0.0023, 0.95],
      [0, 0.0138, 0.0098, 0.0017, 0.002, 0.9],
      [0, 0.0152, 0.0122, 0.0021, 0.0021, 0.85],
      [0, 0.0146, 0.017, 0.0016, 0.0017, 0.7],
      [0, 0.0137, 0.0225, 0.001, 0.001, 0.35],
      [0, 0.0135, 0.0236, 0.0002, 0.0002, 0.3],
    ],
    8,
  );
  for (const s of [-1, 1])
    neck.loft(
      [
        [s * 0.0012, 0.016, 0.0112, 0.0009, 0.0006, 0.5],
        [s * 0.003, 0.0192, 0.0095, 0.0013, 0.0005, 0.6],
        [s * 0.0046, 0.0218, 0.007, 0.0002, 0.0002, 0.25],
      ],
      6,
    );
  limb.loft(
    [
      [0, 0.05, 0, 0.05, 0.05, 1],
      [0, -0.05, 0, 1, 1, 1],
      [0, -0.5, 0, 0.8, 0.8, 0.9],
      [0, -0.97, 0, 0.6, 0.6, 0.6],
      [0, -1, 0, 0.02, 0.02, 0.5],
    ],
    6,
  );
  wing.loft(
    [
      [0, 0, -0.02, 0.0004, 0.0004, 0.8],
      [0, 0, -0.012, 0.0022, 0.0022, 1],
      [0, 0, 0, 0.0035, 0.0035, 1],
      [0, 0, 0.01, 0.0028, 0.0028, 1],
      [0, 0, 0.016, 0.0014, 0.0014, 0.9],
      [0, 0, 0.022, 0.0003, 0.0003, 0.6],
    ],
    8,
  );
  wing.loft(
    [
      [-0.003, 0, 0.001, 0.008, 0.0012, 1],
      [-0.005, 0, 0.012, 0.0072, 0.001, 1.1],
      [-0.003, 0, 0.024, 0.0052, 0.0007, 1],
      [0.004, 0, 0.033, 0.003, 0.0004, 0.8],
      [0.009, 0, 0.0375, 0.0004, 0.0002, 0.6],
    ],
    8,
    false,
    true,
  );
  const disc = new T.CircleGeometry(1, 16).rotateX(-Math.PI / 2),
    fade = new Float32Array(disc.getAttribute('position').count * 4);
  fade[3] = 1; // opaque centre, transparent rim
  disc.setAttribute('color', new T.BufferAttribute(fade, 4));

  const root = new T.Group(),
    hide = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
  const shade = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  root.name = 'wildlife';
  const add = (
    name: string,
    geometry: T.BufferGeometry,
    material: T.Material,
    count: number,
  ): T.InstancedMesh => {
    const mesh = new T.InstancedMesh(geometry, material, Math.max(1, count));
    mesh.name = name;
    mesh.count = count;
    mesh.visible = count > 0;
    mesh.frustumCulled = false;
    mesh.receiveShadow = material === hide;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    root.add(mesh);
    return mesh;
  };
  const torsos = add('herd-torso', torso.build(), hide, H),
    necks = add('herd-neck', neck.build(), hide, H);
  const limbs = add('herd-limbs', limb.build(), hide, H * 9),
    flyers = add('flyers', wing.build(), hide, B * 2);
  const shadows = add('shadows', disc, shade, H + B),
    meshes = [torsos, necks, limbs, flyers, shadows],
    tint = new T.Color();
  for (let i = 0; i < H; i++) {
    if (ice) tint.setHSL(0.56 + rnd() * 0.04, 0.16, 0.66 + rnd() * 0.12);
    else tint.setHSL(0.08 + rnd() * 0.025, 0.42, 0.46 + rnd() * 0.13);
    torsos.setColorAt(i, tint);
    necks.setColorAt(i, tint);
    for (let l = 0; l < 4; l++) limbs.setColorAt(i * 9 + l * 2, tint);
    tint.multiplyScalar(0.42);
    for (let l = 0; l < 4; l++) limbs.setColorAt(i * 9 + l * 2 + 1, tint);
    limbs.setColorAt(i * 9 + 8, tint);
  }
  for (let i = 0; i < B; i++) {
    tint.setHSL(ice ? 0.6 : 0.07, 0.16, 0.055 + rnd() * 0.05);
    flyers.setColorAt(i * 2, tint);
    flyers.setColorAt(i * 2 + 1, tint);
  }

  // Scratch owned by this instance; tick reuses it and allocates nothing.
  const m = new T.Matrix4(),
    v = new Float64Array(C);
  let ox = 0,
    oy = 0,
    oz = 0,
    sy = 0,
    cy = 1;
  const sample = (track: Track, lapFraction: number): void => {
    const g = fract(lapFraction) * N,
      i = Math.floor(g),
      a = (i % N) * C,
      b = ((i + 1) % N) * C,
      f = g - i;
    for (let c = 0; c < C; c++) v[c] = track.d[a + c]! + (track.d[b + c]! - track.d[a + c]!) * f;
  };
  const put = (
    mesh: T.InstancedMesh,
    i: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    roll: number,
    s: number,
  ): void => {
    const a = Math.sin(yaw),
      b = Math.cos(yaw),
      p = Math.sin(pitch),
      q = Math.cos(pitch),
      r = Math.sin(roll),
      c = Math.cos(roll);
    m.set(
      (b * c - p * a * r) * s,
      (-p * a * c - b * r) * s,
      a * q * s,
      x,
      q * r * s,
      q * c * s,
      p * s,
      y,
      (-a * c - p * b * r) * s,
      (a * r - p * b * c) * s,
      b * q * s,
      z,
      0,
      0,
      0,
      1,
    );
    mesh.setMatrixAt(i, m);
  };
  const bone = (
    i: number,
    as: number,
    ay: number,
    af: number,
    bs: number,
    by: number,
    bf: number,
    r: number,
  ): void => {
    const l = Math.sqrt((as - bs) ** 2 + (ay - by) ** 2 + (af - bf) ** 2) || 1e-6,
      ys = (as - bs) / l,
      yy = (ay - by) / l,
      yf = (af - bf) / l;
    const n = Math.sqrt(yy * yy + yf * yf) || 1e-6,
      zy = -yf / n,
      zf = yy / n,
      xs = yy * zf - yf * zy,
      xy = -ys * zf,
      xf = ys * zy;
    m.set(
      (cy * xs + sy * xf) * r,
      (cy * ys + sy * yf) * l,
      sy * zf * r,
      ox + cy * as + sy * af,
      xy * r,
      yy * l,
      zy * r,
      oy + ay,
      (cy * xf - sy * xs) * r,
      (cy * yf - sy * ys) * l,
      cy * zf * r,
      oz - sy * as + cy * af,
      0,
      0,
      0,
      1,
    );
    limbs.setMatrixAt(i, m);
  };
  const blot = (i: number, yaw: number, rx: number, rz: number): void => {
    // sheared onto the ground plane
    const a = Math.sin(yaw),
      b = Math.cos(yaw);
    m.set(
      b * rx,
      0,
      a * rz,
      v[0]!,
      (v[3]! * b - v[4]! * a) * rx,
      1,
      (v[3]! * a + v[4]! * b) * rz,
      v[1]! + 0.002,
      -a * rx,
      0,
      b * rz,
      v[2]!,
      0,
      0,
      0,
      1,
    );
    shadows.setMatrixAt(i, m);
  };

  const pose = (t: number, roost = 0, heading = 0): void => {
    for (let i = 0; i < H; i++) {
      const o = beasts[i]!,
        s = o.size,
        local = t + start - o.delay,
        cycle = Math.floor(local / period),
        tau = local - cycle * period;
      const q = Math.min(1, tau / run),
        w = smooth(Math.min(q, 1 - q) / RAMP),
        peak = 1 / (1 - RAMP);
      const go =
        q < RAMP
          ? (peak * q * q) / (2 * RAMP)
          : q > 1 - RAMP
            ? 1 - (peak * (1 - q) ** 2) / (2 * RAMP)
            : peak * (q - RAMP / 2);
      const way = ((cycle + go) * hop - o.lag) / lap,
        ph = fract((way * o.track.len) / (STRIDE * s) + o.gait);
      const r = Math.max(0, (tau - run) / (period - run)),
        rest = smooth(r / 0.2) * smooth((1 - r) / 0.16);
      const peek = smooth(1 - Math.abs(r - o.peek) / 0.13),
        graze = rest * (1 - 0.94 * peek),
        rock = w * Math.cos(TAU * (ph - 0.25));
      sample(o.track, way);
      const yaw = Math.atan2(v[5]!, v[6]!) + o.turn * rest;
      sy = Math.sin(yaw);
      cy = Math.cos(yaw);
      const pitch = Math.atan(v[3]! * sy + v[4]! * cy) + 0.1 * rock - 0.14 * graze,
        sp = Math.sin(pitch),
        cp = Math.cos(pitch);
      const high = s * (0.0285 - 0.002 * w - 0.003 * graze + 0.0032 * w * Math.cos(2 * TAU * (ph - 0.44)));
      ox = v[0]!;
      oy = v[1]! + high;
      oz = v[2]!;
      put(torsos, i, ox, oy, oz, yaw, pitch, 0, s);
      const nf = s * (0.0125 * cp - 0.004 * sp),
        ny = s * (0.0125 * sp + 0.004 * cp);
      put(
        necks,
        i,
        ox + sy * nf,
        oy + ny,
        oz + cy * nf,
        yaw + o.look * peek * rest,
        pitch + graze * (0.04 * Math.sin(t * 3.1 + i) - 1.68) - 0.1 * w - 0.06 * rock,
        0,
        s,
      );
      for (let l = 0; l < 4; l++) {
        const fore = l < 2,
          side = (l & 1 ? 1 : -1) * 0.0042 * s,
          f0 = (fore ? 0.0115 : -0.0125) * s,
          y0 = -0.002 * s;
        const hf = f0 * cp - y0 * sp,
          hy = f0 * sp + y0 * cp,
          p = fract(ph - LEG_PHASE[l]!),
          u = (p - DUTY) / (1 - DUTY);
        const ff = f0 + w * s * SWEEP * (p < DUTY ? 0.5 - p / DUTY : smooth(u) - 0.5);
        const up = p < DUTY ? 0 : w * s * 0.011 * Math.sin(Math.PI * u);
        const fy = v[3]! * (cy * side + sy * ff) + v[4]! * (cy * ff - sy * side) + 0.0009 * s + up - high;
        const dy = fy - hy,
          df = ff - hf,
          d = Math.sqrt(dy * dy + df * df) || 1e-6,
          e = Math.min(d, 0.0288 * s),
          uy = dy / d,
          uf = df / d;
        const k = Math.sqrt(Math.max(0, (BONE * s) ** 2 - (e * e) / 4)) * (fore ? 1 : -1);
        const ky = hy + (uy * e) / 2 + uf * k,
          kf = hf + (uf * e) / 2 - uy * k;
        bone(i * 9 + l * 2, side, hy, hf, side, ky, kf, 0.0025 * s);
        bone(i * 9 + l * 2 + 1, side, ky, kf, side, hy + uy * e, hf + uf * e, 0.0015 * s);
      }
      const tf = s * (-0.0165 * cp - 0.003 * sp),
        ty = s * (0.003 * cp - 0.0165 * sp);
      bone(
        i * 9 + 8,
        0,
        ty,
        tf,
        0.004 * s * Math.sin(t * 2.2 + i * 1.7),
        ty - s * (0.008 - 0.007 * w),
        tf - s * (0.006 + 0.003 * w),
        0.0012 * s,
      );
      blot(i, yaw, 0.012 * s, 0.026 * s);
    }
    // Depart in formation downwind. Clear the last wing and its shadow
    // together, after they have receded beyond the island.
    flyers.count = roost < 1 ? B * 2 : 0;
    shadows.count = H + flyers.count / 2;
    flyers.visible = flyers.count > 0;
    shadows.visible = shadows.count > 0;
    const flight = (Math.max(width, depth) + 2.8) * roost * roost;
    for (let i = 0; i < flyers.count / 2; i++) {
      const o = flock[i]!,
        s = o.size * (1 - smooth((roost - .67) / .33));
      sample(o.track, launch + (t * 0.42 - o.lag) / flock[0]!.track.len);
      const x = v[0]! + Math.cos(heading) * flight,
        z = v[2]! + Math.sin(heading) * flight,
        alt = altitude(x, z) + roost * 1.3,
        yaw = Math.atan2(v[5]! + roost * 4 * Math.cos(heading), v[6]! + roost * 4 * Math.sin(heading));
      if (roost > 0) {
        v[0] = x; v[2] = z;
        v[1] = ground(x, z);
        v[3] = (ground(x + .01, z) - v[1]!) * 100;
        v[4] = (ground(x, z + .01) - v[1]!) * 100;
      }
      const pitch = Math.atan((altitude(x + v[5]! * 0.05, z + v[6]! * 0.05) + roost * 1.3 - alt) / 0.05);
      const bank = Math.max(-0.75, Math.min(0.75, -0.55 * v[7]!)),
        power = smooth(0.5 + 0.9 * Math.sin(t * 0.37 + o.drift));
      const beat = Math.sin(TAU * o.beat * t + o.drift),
        flap = 0.12 + 0.62 * power * beat;
      const y = alt + o.rise + 0.03 * Math.sin(t * 0.4 + o.drift) - 0.004 * power * beat;
      put(flyers, i * 2, x, y, z, yaw, pitch, bank + flap, s);
      put(flyers, i * 2 + 1, x, y, z, yaw, pitch, bank + Math.PI - flap, s); // half turn mirrors the symmetric wing
      const low = Math.max(1e-4, smooth((0.95 - (y - v[1]!)) / 0.35)) * s;
      blot(H + i, yaw, 0.036 * low * Math.cos(flap), 0.014 * low);
    }
    for (let i = 0; i < meshes.length; i++) meshes[i]!.instanceMatrix.needsUpdate = true;
  };
  pose(0);
  let held = 0, last = 0, direction = 0;
  return {
    root,
    tick(seconds, still, roost = 0, heading = 0) {
      if (!still && Number.isFinite(seconds)) held = seconds;
      else if (roost === last && (!roost || heading === direction)) return;
      last = roost;
      direction = heading;
      pose(held, roost, heading);
    },
  };
}
