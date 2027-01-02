/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';
type Vec = readonly [number, number, number];
type Profile = readonly (readonly [number, number])[];
type Box = readonly [
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  a0: number,
  a1: number,
  n: number,
  c: Vec,
  caps?: boolean,
];
type Strut = readonly [from: Vec, to: Vec, width: number, c: Vec];
export interface OrbitalRail {
  group: T.Group;
  tick(t: number, demand: number, still: boolean): void;
}
const R = 2.92,
  BAYS = 24,
  BAY = Math.PI / 12,
  QUARTER = Math.PI / 2,
  DOCK = Math.PI / 4;
const TRAINS = 4,
  CARS = 12,
  HALF = 0.034,
  PITCH = 0.076; // carriage half-length and spacing, radians
const LEG = 16,
  DWELL = 3,
  LAP = LEG * 4,
  PULSE = 4; // seconds; PULSE must divide LAP
const BLACK: Vec = [0.03, 0.033, 0.04],
  STEEL: Vec = [0.1, 0.105, 0.115],
  BRIGHT: Vec = [0.34, 0.35, 0.37]; // linear RGB
const RED: Vec = [0.2, 0.012, 0.01],
  PANEL: Vec = [0.5, 0.55, 0.6],
  GOLD: Vec = [0.55, 0.32, 0.09];
const WARM: Vec = [2.6, 1.5, 0.5],
  COLD: Vec = [1.5, 1.9, 2.5],
  ALARM: Vec = [3.6, 0.4, 0.08]; // HDR emission

/** Merges coloured parts in ring space: angle a maps to (r sin a, y, r cos a), so placement is a pure Y rotation. */
function kit() {
  const pos: number[] = [],
    nor: number[] = [],
    col: number[] = [];
  const vertex = (p: Vec, n: Vec, c: Vec): void => {
    pos.push(...p);
    nor.push(...n);
    col.push(...c);
  };
  // Profiles run counter-clockwise in (r, y) and must be convex when capped.
  const sweep = (p: Profile, a0: number, a1: number, n: number, c: Vec, caps = true): void =>
    p.forEach(([r0, y0], i) => {
      const [r1, y1] = p[(i + 1) % p.length] ?? ([r0, y0] as const),
        [rf, yf] = p[0] ?? ([r0, y0] as const);
      const len = Math.hypot(r1 - r0, y1 - y0),
        nr = (y1 - y0) / len,
        ny = (r0 - r1) / len;
      const at = (r: number, y: number, a: number, end = 0): void =>
        vertex(
          [r * Math.sin(a), y, r * Math.cos(a)],
          end ? [end * Math.cos(a), 0, -end * Math.sin(a)] : [nr * Math.sin(a), ny, nr * Math.cos(a)],
          c,
        );
      for (let k = 0; k < n; k++) {
        const u = a0 + ((a1 - a0) * k) / n,
          v = a0 + ((a1 - a0) * (k + 1)) / n;
        at(r0, y0, u);
        at(r0, y0, v);
        at(r1, y1, v);
        at(r0, y0, u);
        at(r1, y1, v);
        at(r1, y1, u);
      }
      if (!caps || i === 0 || i === p.length - 1) return;
      at(rf, yf, a0, -1);
      at(r0, y0, a0, -1);
      at(r1, y1, a0, -1);
      at(rf, yf, a1, 1);
      at(r1, y1, a1, 1);
      at(r0, y0, a1, 1);
    });
  const box = (...rows: Box[]): void =>
    rows.forEach(([x0, x1, y0, y1, a0, a1, n, c, caps = true]) => {
      const a = R + Math.min(x0, x1),
        b = R + Math.max(x0, x1);
      sweep(
        [
          [a, y0],
          [b, y0],
          [b, y1],
          [a, y1],
        ],
        a0,
        a1,
        n,
        c,
        caps,
      );
    });
  const solid = (g: T.BufferGeometry, p: Vec, s: Vec, c: Vec, q = new T.Quaternion()): void => {
    const flat = g
      .applyMatrix4(new T.Matrix4().compose(new T.Vector3(...p), q, new T.Vector3(...s)))
      .toNonIndexed();
    const v = flat.getAttribute('position'),
      m = flat.getAttribute('normal');
    for (let i = 0; i < v.count; i++)
      vertex([v.getX(i), v.getY(i), v.getZ(i)], [m.getX(i), m.getY(i), m.getZ(i)], c);
  };
  const strut = (...rows: Strut[]): void =>
    rows.forEach(([a, b, w, c]) => {
      const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
        len = d.length();
      const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), d.normalize());
      solid(
        new T.BoxGeometry(w, w, len),
        [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
        [1, 1, 1],
        c,
        q,
      );
    });
  const build = (): T.BufferGeometry =>
    new T.BufferGeometry()
      .setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      .setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
      .setAttribute('color', new T.Float32BufferAttribute(col, 3));
  return { sweep, box, solid, strut, build };
}
type Kit = ReturnType<typeof kit>;

function bayParts(): [Kit, Kit] {
  const k = kit(),
    g = kit(),
    mid = BAY / 2;
  const beam: Profile = [
    [-14, 86],
    [14, 86],
    [14, 94],
    [6, 98],
    [6, 118],
    [14, 122],
    [14, 130],
    [-14, 130],
    [-14, 122],
    [-6, 118],
    [-6, 98],
    [-14, 94],
  ].map(([x = 0, y = 0]) => [R + x / 1000, y / 1000] as const);
  k.sweep(beam, 0, BAY, 8, STEEL, false);
  k.box(
    [-0.008, 0.008, 0.13, 0.132, 0, BAY, 8, BRIGHT, false],
    [-0.0152, 0.0152, 0.085, 0.095, BAY * 0.35, BAY * 0.65, 3, RED],
  );
  for (const a of [BAY / 8, (BAY * 3) / 8, (BAY * 5) / 8, (BAY * 7) / 8])
    k.box([-0.012, 0.012, 0.094, 0.122, a - 0.0006, a + 0.0006, 1, BLACK]);
  k.box(
    [-0.16, -0.114, 0, 0.012, -0.0105, 0.0105, 1, BLACK],
    [-0.153, -0.143, 0.012, 0.0135, -0.0105, 0.0105, 1, RED],
  ); // deck shoe
  k.box(
    [-0.018, 0.018, 0.076, 0.087, -0.006, 0.006, 1, BLACK],
    [0.013, 0.052, 0.088, 0.092, mid - 0.0015, mid + 0.0015, 1, BLACK],
  );
  k.box([0.041, 0.055, 0.09, 0.096, mid - 0.0025, mid + 0.0025, 1, BLACK]);
  k.strut(
    [[-0.02, 0.078, 2.785], [0.02, 0.078, 2.785], 0.007, STEEL],
    [[-0.0148, 0.0376, 2.85], [0.0148, 0.0376, 2.85], 0.006, STEEL],
  );
  for (const s of [-1, 1]) {
    k.box([s * 0.016, s * 0.02, 0.108, 0.113, 0, BAY, 8, BRIGHT, false]);
    k.strut(
      [[s * 0.02, 0.01, 2.772], [s * 0.02, 0.078, 2.785], 0.009, BLACK],
      [[s * 0.02, 0.078, 2.785], [s * 0.007, 0.081, 2.93], 0.008, STEEL],
    );
    k.strut(
      [[s * 0.02, 0.012, 2.8], [s * 0.007, 0.076, 2.925], 0.008, STEEL],
      [[s * 0.02, 0.078, 2.785], [s * 0.0148, 0.0376, 2.85], 0.006, STEEL],
    );
    k.strut([[s * 0.0148, 0.0376, 2.85], [s * 0.0122, 0.0798, 2.872], 0.006, STEEL]);
  }
  g.box([0.042, 0.054, 0.096, 0.108, mid - 0.002, mid + 0.002, 1, ALARM]);
  return [k, g];
}
function stationParts(): [Kit, Kit] {
  const k = kit(),
    g = kit(),
    z = 3.095,
    disc = (): T.BufferGeometry => new T.CylinderGeometry(1, 1, 1, 24);
  k.box(
    [0.046, 0.12, 0.122, 0.136, -0.115, 0.115, 10, STEEL],
    [0.046, 0.054, 0.136, 0.1375, -0.115, 0.115, 10, RED],
  );
  k.solid(new T.SphereGeometry(1, 20, 10), [0, 0.15, z], [0.15, 0.075, 0.095], PANEL);
  k.solid(disc(), [0, 0.15, z], [0.152, 0.012, 0.097], GOLD);
  k.solid(new T.SphereGeometry(1, 12, 6), [0, 0.225, z], [0.06, 0.05, 0.045], BLACK);
  k.solid(new T.CylinderGeometry(0.08, 1, 1, 8), [0, 0.38, z], [0.014, 0.28, 0.014], BRIGHT);
  for (const [y, r] of [
    [0.31, 0.016],
    [0.37, 0.012],
  ] as const)
    k.solid(disc(), [0, y, z], [r, 0.008, r], RED);
  k.strut([[0, 0.08, 2.93], [0, 0.095, 3.06], 0.014, BLACK]);
  for (const s of [-1, 1]) k.strut([[s * 0.2, 0.084, 2.913], [s * 0.2, 0.12, 3], 0.01, BLACK]);
  g.solid(disc(), [0, 0.18, z], [0.1435, 0.014, 0.0915], WARM);
  g.solid(disc(), [0, 0.23, z], [0.0615, 0.008, 0.0465], COLD);
  g.solid(new T.SphereGeometry(1, 8, 6), [0, 0.524, z], [0.009, 0.009, 0.009], ALARM);
  for (let i = -4; i <= 4; i++)
    g.box([0.057, 0.063, 0.136, 0.139, i * 0.026 - 0.004, i * 0.026 + 0.004, 1, COLD]);
  return [k, g];
}
function carriageParts(): [Kit, Kit, Kit] {
  const k = kit(),
    g = kit(),
    bellows = kit(),
    H = HALF;
  const hull = (s: number): Profile =>
    [
      [-32, -32],
      [32, -32],
      [38, -20],
      [36, 15],
      [24, 33],
      [-24, 33],
      [-36, 15],
      [-38, -20],
    ].map(([x = 0, y = 0]) => [R + (x * s) / 1000, 0.17 + (y * s) / 1000] as const);
  k.sweep(hull(1), -H * 0.92, H * 0.92, 6, PANEL);
  k.sweep(hull(0.86), -H, H, 2, BLACK);
  g.box(
    [-0.005, 0.005, 0.202, 0.2045, -H * 0.7, H * 0.7, 4, COLD],
    [-0.019, 0.019, 0.168, 0.184, -H - 0.0006, H + 0.0006, 2, WARM],
  );
  for (const s of [-1, 1]) {
    k.box(
      [s * 0.024, s * 0.036, 0.108, 0.139, -H * 0.86, H * 0.86, 4, GOLD],
      [s * 0.03, s * 0.0386, 0.149, 0.156, -H * 0.92, H * 0.92, 6, RED],
    );
    k.box([s * 0.01, s * 0.019, 0.202, 0.207, -H * 0.5, -H * 0.1, 1, STEEL]);
    g.box(
      [s * 0.012, s * 0.022, 0.152, 0.16, H, H + 0.0012, 1, COLD],
      [s * 0.012, s * 0.022, 0.152, 0.16, -H - 0.0012, -H, 1, ALARM],
    );
    for (const a of [-0.025, -0.0125, 0, 0.0125, 0.025]) {
      k.box([s * 0.03, s * 0.0385, 0.1575, 0.183, a - 0.0053, a + 0.0053, 1, BLACK]); // window gasket
      g.box([s * 0.03, s * 0.0392, 0.16, 0.1805, a - 0.0043, a + 0.0043, 1, a === 0 ? COLD : WARM]);
    }
  }
  for (let i = 0; i < 5; i++)
    bellows.sweep(hull(i % 2 ? 0.72 : 0.8), -0.004 + i * 0.0016, -0.0024 + i * 0.0016, 1, BLACK);
  return [k, g, bellows];
}

const finite = (v: number): number => (Number.isFinite(v) ? v : 0);
const hash = (n: number): number => {
  const x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b),
    y = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((y ^ (y >>> 16)) >>> 0) / 4294967296;
};
/** Trapezoidal speed profile: 20% acceleration, cruise, 20% braking. */
const glide = (x: number): number =>
  x < 0.2 ? (x * x) / 0.32 : x > 0.8 ? 1 - ((1 - x) * (1 - x)) / 0.32 : (x - 0.1) / 0.8;
const spin = (mesh: T.InstancedMesh, i: number, a: number): void => {
  const m = mesh.instanceMatrix.array,
    o = i * 16,
    c = Math.cos(a),
    s = Math.sin(a);
  m[o] = c;
  m[o + 2] = -s;
  m[o + 5] = 1;
  m[o + 8] = s;
  m[o + 10] = c;
  m[o + 15] = 1;
  mesh.instanceMatrix.needsUpdate = true;
};
const tint = (m: T.InstancedMesh, i: number, v: number): void => {
  if (m.instanceColor) m.instanceColor.setXYZ(i, v, v, v).needsUpdate = true;
};
export function orbitalRail(seed: number): OrbitalRail {
  const group = new T.Group(),
    phase = hash(finite(seed)) * LAP;
  const metal = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.42 });
  const light = new T.MeshBasicMaterial({ vertexColors: true });
  const add = (name: string, parts: Kit, material: T.Material, count: number): T.InstancedMesh => {
    const mesh = new T.InstancedMesh(parts.build(), material, count);
    mesh.name = name;
    mesh.frustumCulled = mesh.matrixAutoUpdate = false;
    mesh.castShadow = mesh.receiveShadow = material === metal;
    if (material === light)
      mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
    group.add(mesh);
    return mesh;
  };
  const [bayKit, lampKit] = bayParts(),
    [stationKit, stationLight] = stationParts(),
    [carKit, carLight, bellowsKit] = carriageParts();
  const bays = add('bays', bayKit, metal, BAYS),
    lamps = add('lamps', lampKit, light, BAYS);
  const stations = add('stations', stationKit, metal, 4),
    halls = add('halls', stationLight, light, 4);
  const cars = add('cars', carKit, metal, CARS),
    cabins = add('cabins', carLight, light, CARS);
  const bellows = add('bellows', bellowsKit, metal, CARS - TRAINS);
  cabins.instanceMatrix = cars.instanceMatrix.setUsage(T.DynamicDrawUsage); // one shared upload
  for (let i = 0; i < BAYS; i++) {
    spin(bays, i, i * BAY);
    spin(lamps, i, i * BAY);
  }
  for (let i = 0; i < 4; i++) {
    spin(stations, i, DOCK + i * QUARTER);
    spin(halls, i, DOCK + i * QUARTER);
  }
  const tick = (t: number, demand: number, still: boolean): void => {
    const d = Math.min(1, Math.max(0, finite(demand))),
      load = d * CARS,
      n = Math.ceil(load);
    const clock = T.MathUtils.euclideanModulo((still ? 0 : finite(t) % LAP) + phase, LAP),
      leg = Math.floor(clock / LEG);
    const run = still ? 0 : Math.max(0, (clock - leg * LEG - DWELL) / (LEG - DWELL)),
      lead = DOCK + QUARTER * (leg + glide(run));
    cars.count = cabins.count = n;
    bellows.count = Math.max(0, n - TRAINS);
    cars.visible = cabins.visible = n > 0;
    bellows.visible = n > TRAINS;
    for (let i = 0; i < n; i++) {
      const train = ((i & 1) << 1) | ((i >> 1) & 1),
        slot = i < TRAINS ? 0 : i < TRAINS * 2 ? -PITCH : PITCH;
      const w = Math.min(1, load - i),
        a = lead + train * QUARTER;
      spin(cars, i, a + slot);
      tint(cabins, i, 0.08 + 0.92 * w * w * (3 - 2 * w));
      if (i >= TRAINS) spin(bellows, i - TRAINS, a + slot / 2);
    }
    for (let i = 0; i < BAYS; i++)
      tint(
        lamps,
        i,
        still
          ? 0.6
          : 0.3 + 0.9 * (0.5 + 0.5 * Math.cos(2 * Math.PI * (clock / PULSE - (2 * i) / BAYS))) ** 4,
      );
    for (let i = 0; i < 4; i++) tint(halls, i, 0.5 + 0.5 * d);
  };
  tick(0, 0, false);
  return { group, tick };
}
