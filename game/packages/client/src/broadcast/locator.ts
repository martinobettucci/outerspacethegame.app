/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
// locator.ts: diegetic CRT channel ident, 168x126 logical px, transparent.
// Every frame is a pure function of (seed, tSeconds, still). Coasts and weather
// are seeded ornament; nothing here represents an observation.

type Vec3 = readonly [number, number, number];
type Mat3 = readonly [Vec3, Vec3, Vec3];
type Point = readonly [number, number];
type Segment = readonly [number, number, number, number];
type Mark = readonly [number, number, number];
type Wire = readonly Vec3[];

interface Ink {
  readonly rgb: string;
  /** Convergence error direction while the signal is unlocked. */
  readonly fringe: number;
}

interface Tangent {
  readonly at: Vec3;
  readonly east: Vec3;
  readonly north: Vec3;
}

interface Phase {
  readonly yaw: number;
  readonly pitch: number;
  readonly orbit: number;
  readonly swirl: number;
  /** 1 = no sync, 0 = fully resolved. */
  readonly lock: number;
  readonly field: number;
}

interface Star {
  readonly at: Vec3;
  readonly size: number;
}

interface SectionFill {
  readonly ink: Ink;
  readonly alpha: number;
  readonly outline: Wire;
}

interface Model {
  readonly seed: number;
  readonly grid: readonly Wire[];
  readonly bands: readonly Wire[];
  readonly coasts: readonly Wire[];
  readonly stars: readonly Star[];
  readonly event: Tangent;
  readonly fills: readonly SectionFill[];
  readonly rims: readonly Wire[];
  readonly strata: readonly Wire[];
  readonly core: readonly Wire[];
}

interface Pen {
  readonly ink: Ink;
  readonly width: number;
  readonly power: number;
  readonly bins: Segment[][];
}

type Layer =
  | {
      readonly kind: 'fill';
      readonly rgb: string;
      readonly alpha: number;
      readonly additive: boolean;
      readonly outline: readonly Point[];
    }
  | {
      readonly kind: 'wire';
      readonly rgb: string;
      readonly width: number;
      readonly power: number;
      readonly bins: readonly (readonly Segment[])[];
    }
  | {
      readonly kind: 'dots';
      readonly rgb: string;
      readonly alpha: number;
      readonly marks: readonly Mark[];
    };

const W = 168;
const H = 126;
const CX = 84;
const CY = 63;
const R = 47;
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const LEVELS = 6;

// Removed sector: northern hemisphere between these two body longitudes.
const CUT_WEST = -26 * DEG;
const CUT_EAST = 64 * DEG;
const CRUST = 0.92;
const MANTLE = 0.66;
const CORE = 0.3;

const ROLL = -0.24;
const ORBIT_RADIUS = 1.19;
const ORBIT_SLANT = -0.62;
const ORBIT_OPENING = 0.28;
const ORBIT_PERIOD = 14;
const SWATH = 0.2;
const RELOCK_PERIOD = 19;

const GLASS: Ink = { rgb: '5,20,26', fringe: 0 };
const DEEP: Ink = { rgb: '48,164,184', fringe: -1 };
const CYAN: Ink = { rgb: '104,232,236', fringe: -1 };
const CREAM: Ink = { rgb: '255,238,206', fringe: 0 };
const GOLD: Ink = { rgb: '255,190,84', fringe: 1 };

const REST: Phase = {
  yaw: 0.06,
  pitch: 0.4,
  orbit: 1.25,
  swirl: -0.6,
  lock: 0,
  field: 0,
};

// ---------------------------------------------------------------- math

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const combine = (a: Vec3, p: number, b: Vec3, q: number): Vec3 => [
  a[0] * p + b[0] * q,
  a[1] * p + b[1] * q,
  a[2] * p + b[2] * q,
];

const mix = (a: Vec3, b: Vec3, k: number): Vec3 => combine(a, 1 - k, b, k);

const unit = (v: Vec3): Vec3 => {
  const n = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / n, v[1] / n, v[2] / n];
};

const apply = (m: Mat3, v: Vec3): Vec3 => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];

/** Transpose product: view space back to body space, since m is a rotation. */
const unapply = (m: Mat3, v: Vec3): Vec3 => combine(combine(m[0], v[0], m[1], v[1]), 1, m[2], v[2]);

/** Body frame: +y north pole, +z longitude zero, +x east. */
const spherical = (lat: number, lon: number, radius = 1): Vec3 => [
  radius * Math.cos(lat) * Math.sin(lon),
  radius * Math.sin(lat),
  radius * Math.cos(lat) * Math.cos(lon),
];

const tangentAt = (lat: number, lon: number): Tangent => ({
  at: spherical(lat, lon),
  east: [Math.cos(lon), 0, -Math.sin(lon)],
  north: [-Math.sin(lat) * Math.sin(lon), Math.cos(lat), -Math.sin(lat) * Math.cos(lon)],
});

/** Point at angular distance rho and bearing theta (CCW from east). */
const around = (f: Tangent, rho: number, theta: number): Vec3 =>
  combine(f.at, Math.cos(rho), combine(f.east, Math.cos(theta), f.north, Math.sin(theta)), Math.sin(rho));

/** Rz(ROLL) * Rx(pitch) * Ry(yaw). */
const orient = (yaw: number, pitch: number): Mat3 => {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cr = Math.cos(ROLL);
  const sr = Math.sin(ROLL);
  const across: Vec3 = [cy, 0, sy];
  const up: Vec3 = [sp * sy, cp, -sp * cy];
  return [combine(across, cr, up, -sr), combine(across, sr, up, cr), [-cp * sy, sp, cp * cy]];
};

const hash = (a: number, b: number, c: number): number => {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13) ^ b, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16) ^ c, 0x27d4eb2f);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
};

const sample = (steps: number, f: (k: number) => Vec3): Wire =>
  Array.from({ length: steps + 1 }, (_, i) => f(i / steps));

const inCut = (body: Vec3): boolean => {
  if (body[1] <= 1e-6) return false;
  const lon = Math.atan2(body[0], body[2]);
  return lon > CUT_WEST + 1e-6 && lon < CUT_EAST - 1e-6;
};

/** Bisects an edge that straddles the cut; returns the point on the kept side. */
const cutCrossing = (a: Vec3, b: Vec3): Vec3 => {
  const aInside = inCut(a);
  let near = a;
  let far = b;
  for (let i = 0; i < 14; i++) {
    const mid = unit(mix(near, far, 0.5));
    if (inCut(mid) === aInside) near = mid;
    else far = mid;
  }
  return aInside ? far : near;
};

/** Splits a surface wire into the runs that remain outside the cutaway. */
const clipToShell = (wire: Wire): readonly Wire[] => {
  const runs: Wire[] = [];
  let run: Vec3[] = [];
  let last: Vec3 | undefined;
  for (const next of wire) {
    const kept = !inCut(next);
    if (last !== undefined && kept === inCut(last)) {
      run.push(cutCrossing(last, next));
      if (!kept) {
        runs.push(run);
        run = [];
      }
    }
    if (kept) run.push(next);
    last = next;
  }
  if (run.length > 1) runs.push(run);
  return runs;
};

// ---------------------------------------------------------------- model

const buildGrid = (): readonly Wire[] => {
  const wires: Wire[] = [];
  for (const lat of [-40, -20, 0, 20, 40]) {
    wires.push(sample(90, (k) => spherical(lat * DEG, -Math.PI + k * TAU)));
  }
  for (let lon = 0; lon < 360; lon += 30) {
    wires.push(sample(37, (k) => spherical((-74 + 148 * k) * DEG, lon * DEG)));
  }
  // Equatorial ladder: minor rung every 5 degrees, major every 15.
  for (let lon = 0; lon < 360; lon += 5) {
    const half = (lon % 15 === 0 ? 2.8 : 1.4) * DEG;
    wires.push([spherical(-half, lon * DEG), spherical(half, lon * DEG)]);
  }
  return wires.flatMap(clipToShell);
};

const buildBands = (): readonly Wire[] => {
  const wires: Wire[] = [];
  for (const pole of [-1, 1]) {
    for (const lat of [64, 74, 84]) {
      wires.push(sample(72, (k) => spherical(pole * lat * DEG, -Math.PI + k * TAU)));
    }
    for (let lon = 0; lon < 360; lon += 10) {
      wires.push([spherical(pole * 64 * DEG, lon * DEG), spherical(pole * 74 * DEG, lon * DEG)]);
    }
  }
  return wires.flatMap(clipToShell);
};

const buildCoasts = (
  seed: number,
): { readonly coasts: readonly Wire[]; readonly stars: readonly Star[] } => {
  // Latitude, longitude (degrees) and mean angular radius (radians).
  const anchors: readonly Vec3[] = [
    [22, -62, 0.4],
    [-30, -34, 0.34],
    [-26, 30, 0.34],
    [-8, 78, 0.3],
    [-58, 8, 0.22],
    [32, 118, 0.38],
    [18, -160, 0.36],
  ];
  const coasts: Wire[] = [];
  const stars: Star[] = [];

  anchors.forEach(([lat, lon, radius], land) => {
    const rnd = (k: number): number => hash(seed, land + 1, k);
    const frame = tangentAt((lat + (rnd(1) - 0.5) * 7) * DEG, (lon + (rnd(2) - 0.5) * 7) * DEG);
    const count = 13 + Math.floor(rnd(3) * 5);
    const nodes = Array.from({ length: count }, (_, i): Vec3 => {
      const theta = ((i + rnd(20 + i) * 0.5) / count) * TAU;
      let swell = 1;
      for (let k = 2; k <= 5; k++) {
        swell += (0.3 / k) * Math.cos(k * theta + rnd(10 + k) * TAU);
      }
      return around(frame, radius * swell, theta);
    });

    nodes.forEach((node, i) => {
      const next = nodes[(i + 1) % count];
      if (next !== undefined) {
        coasts.push(...clipToShell(sample(3, (k) => unit(mix(node, next, k)))));
      }
      if (!inCut(node)) {
        stars.push({ at: node, size: 0.55 + rnd(50 + i) * 0.6 });
      }
    });
  });
  return { coasts, stars };
};

const buildModel = (seed: number): Model => {
  const faces: readonly ((radius: number, k: number) => Vec3)[] = [
    (radius, k) => spherical(k * 90 * DEG, CUT_WEST, radius),
    (radius, k) => spherical(k * 90 * DEG, CUT_EAST, radius),
    (radius, k) => spherical(0, CUT_WEST + (CUT_EAST - CUT_WEST) * k, radius),
  ];
  const arcs = (radius: number): readonly Wire[] =>
    faces.map((face) => sample(24, (k) => face(radius, k)));
  const sectors = (radius: number, ink: Ink, alpha: number): readonly SectionFill[] =>
    arcs(radius).map((arc) => ({ ink, alpha, outline: [[0, 0, 0], ...arc] }));

  const midLon = (CUT_WEST + CUT_EAST) / 2;
  const span = CUT_EAST - CUT_WEST;

  const coreSkin: Wire = [
    ...sample(12, (k) => spherical(0, CUT_WEST + span * k, CORE)),
    ...sample(12, (k) => spherical(k * 90 * DEG, CUT_EAST, CORE)),
    ...sample(12, (k) => spherical((1 - k) * 90 * DEG, CUT_WEST, CORE)),
  ];

  const crustRungs = faces.flatMap((face) =>
    Array.from({ length: 10 }, (_, i): Wire => [face(CRUST, i / 9), face(1, i / 9)]),
  );

  const spokes: readonly Wire[] = [
    spherical(90 * DEG, 0),
    spherical(0, CUT_WEST),
    spherical(0, CUT_EAST),
  ].map((axis) => sample(8, (k) => combine(axis, CORE + (1 - CORE) * k, axis, 0)));

  return {
    seed,
    grid: buildGrid(),
    bands: buildBands(),
    ...buildCoasts(seed),
    event: tangentAt((-17 - hash(seed, 90, 1) * 2) * DEG, (-16 + (hash(seed, 90, 2) - 0.5) * 6) * DEG),
    fills: [
      ...sectors(1, DEEP, 0.16),
      ...sectors(CRUST, CREAM, 0.07),
      ...sectors(MANTLE, GOLD, 0.1),
      { ink: GOLD, alpha: 0.34, outline: coreSkin },
    ],
    rims: arcs(1),
    strata: [...arcs(CRUST), ...arcs(MANTLE), ...crustRungs, ...spokes],
    core: [
      ...arcs(CORE),
      sample(12, (k) => spherical(k * 90 * DEG, midLon, CORE)),
      ...[30, 60].map((lat) => sample(12, (k) => spherical(lat * DEG, CUT_WEST + span * k, CORE))),
    ],
  };
};

// ---------------------------------------------------------------- frame

const phaseAt = (tSeconds: number, still: boolean): Phase => {
  if (still) return REST;
  const t = Number.isFinite(tSeconds) ? Math.max(0, tSeconds) : 0;
  const cycle = Math.floor(t / RELOCK_PERIOD);
  const age = t - cycle * RELOCK_PERIOD;
  // Full acquisition once, then a faint sync slip on each later cycle.
  const lock = (cycle === 0 ? 1 : 0.1) * Math.exp(-1.7 * age);
  return {
    yaw: 0.19 * Math.sin((TAU * t) / 26),
    pitch: 0.4 + 0.03 * Math.sin((TAU * t) / 34),
    orbit: 3.7 - (TAU * t) / ORBIT_PERIOD,
    swirl: -0.35 * t,
    lock: lock < 0.004 ? 0 : lock,
    field: Math.floor(t * 25),
  };
};

const compose = (model: Model, phase: Phase): readonly Layer[] => {
  const { lock, field } = phase;
  const m = orient(phase.yaw, phase.pitch);
  const gain = 1 - 0.65 * lock;
  const layers: Layer[] = [];

  // Horizontal sync error is a function of raster row, so shapes shear by line.
  const tear = (y: number): number =>
    lock === 0
      ? 0
      : lock *
        (7 * Math.sin(y * 0.09 + field * 0.5) +
          3.5 * Math.sin(y * 0.31 - field * 0.83) +
          6 * (hash(model.seed, Math.floor(y / 4), field) - 0.5));

  const place = (v: Vec3, ink: Ink): Point => {
    const y = CY - R * v[1];
    return [CX + R * v[0] + tear(y) + lock * 3 * ink.fringe, y];
  };

  const pen = (ink: Ink, width: number, power: number): Pen => ({
    ink,
    width,
    power,
    bins: Array.from({ length: LEVELS }, (): Segment[] => []),
  });

  const trace = (p: Pen, line: Wire, light: (mid: Vec3) => number): void => {
    let last: Vec3 | undefined;
    for (const next of line) {
      if (last !== undefined) {
        const level = clamp01(light(mix(last, next, 0.5)));
        if (level > 0.01) {
          const a = place(last, p.ink);
          const b = place(next, p.ink);
          const bin = Math.min(LEVELS - 1, Math.floor(level * LEVELS));
          p.bins[bin]?.push([a[0], a[1], b[0], b[1]]);
        }
      }
      last = next;
    }
  };

  const commit = (p: Pen): void => {
    layers.push({
      kind: 'wire',
      rgb: p.ink.rgb,
      width: p.width,
      power: p.power * gain,
      bins: p.bins,
    });
  };

  const fill = (ink: Ink, alpha: number, outline: Wire, additive: boolean): void => {
    layers.push({
      kind: 'fill',
      rgb: ink.rgb,
      alpha: alpha * gain,
      additive,
      outline: outline.map((v) => place(v, ink)),
    });
  };

  const dots = (ink: Ink, alpha: number, marks: readonly Mark[]): void => {
    layers.push({ kind: 'dots', rgb: ink.rgb, alpha: alpha * gain, marks });
  };

  const toView = (wire: Wire): Wire => wire.map((v) => apply(m, v));
  const constant = (level: number) => (): number => level;

  // Far-side wires show faintly through the glass, but never through the cut:
  // mirror the point to the near side of its sight line and test that.
  const shell =
    (back: number) =>
    (mid: Vec3): number => {
      if (mid[2] >= 0) return 0.38 + 0.62 * mid[2];
      return back > 0 && !inCut(unapply(m, [mid[0], mid[1], -mid[2]])) ? back : 0;
    };

  // Glass body and limb.
  const limb = sample(96, (k) => [Math.cos(k * TAU), Math.sin(k * TAU), 0]);
  fill(GLASS, 0.62, limb, false);

  // Cutaway section.
  for (const f of model.fills) fill(f.ink, f.alpha, toView(f.outline), true);
  const strata = pen(CREAM, 0.7, 0.6);
  for (const w of model.strata) trace(strata, toView(w), constant(0.8));
  commit(strata);
  const core = pen(GOLD, 0.8, 0.9);
  for (const w of model.core) trace(core, toView(w), constant(0.9));
  commit(core);

  // Shell graticule, polar ladders, coast constellations.
  const grid = pen(DEEP, 0.7, 0.8);
  for (const w of model.grid) trace(grid, toView(w), shell(0.13));
  commit(grid);
  const bands = pen(CYAN, 1.05, 0.95);
  for (const w of model.bands) trace(bands, toView(w), shell(0.13));
  trace(bands, limb, constant(0.75));
  commit(bands);
  const coast = pen(CYAN, 1.15, 1);
  for (const w of model.coasts) trace(coast, toView(w), shell(0));
  commit(coast);
  const rims = pen(CREAM, 1.2, 1);
  for (const w of model.rims) trace(rims, toView(w), constant(0.95));
  commit(rims);
  dots(
    CREAM,
    0.9,
    model.stars.flatMap((star): readonly Mark[] => {
      const v = apply(m, star.at);
      if (v[2] < 0.05) return [];
      const [x, y] = place(v, CREAM);
      return [[x, y, star.size * (0.6 + 0.4 * v[2])]];
    }),
  );

  // Satellite: an inclined circular orbit held in view space.
  const cs = Math.cos(ORBIT_SLANT);
  const ss = Math.sin(ORBIT_SLANT);
  const open = Math.sqrt(1 - ORBIT_OPENING * ORBIT_OPENING);
  const along: Vec3 = [cs, ss, 0];
  const toward: Vec3 = [ss * ORBIT_OPENING, -cs * ORBIT_OPENING, open];
  const normal: Vec3 = [ss * open, -cs * open, -ORBIT_OPENING];
  const nadir = (a: number): Vec3 => combine(along, Math.cos(a), toward, Math.sin(a));
  const orbitAt = (a: number): Vec3 => combine(nadir(a), ORBIT_RADIUS, normal, 0);
  const ground = (a: number, beta: number): Vec3 =>
    combine(nadir(a), Math.cos(beta), normal, Math.sin(beta));
  const occluded = (v: Vec3): boolean => v[2] < 0 && v[0] * v[0] + v[1] * v[1] < 1;

  const track = pen(GOLD, 0.7, 0.7);
  trace(
    track,
    sample(120, (k) => orbitAt(k * TAU)),
    (v) => (occluded(v) ? 0 : v[2] >= 0 ? 0.42 : 0.2),
  );
  commit(track);

  const trail = pen(GOLD, 1.5, 1);
  for (let i = 0; i < 40; i++) {
    const from = (i / 40) * 1.5;
    const to = ((i + 1) / 40) * 1.5;
    const fade = (1 - from / 1.5) ** 2;
    trace(trail, [orbitAt(phase.orbit + from), orbitAt(phase.orbit + to)], (v) =>
      occluded(v) ? 0 : fade,
    );
  }
  commit(trail);

  // Swath rungs sit on a fixed lattice and decay in place, like phosphor.
  const swath = pen(GOLD, 0.95, 0.85);
  const rung = (a: number, level: number): void =>
    trace(
      swath,
      sample(6, (k) => ground(a, (k * 2 - 1) * SWATH)),
      (v) => (v[2] > 0.02 && !inCut(unapply(m, v)) ? level : 0),
    );
  const pitchStep = 0.07;
  const firstRung = Math.ceil(phase.orbit / pitchStep) * pitchStep;
  for (let i = 0; i < 18; i++) {
    const a = firstRung + i * pitchStep;
    rung(a, 0.85 * Math.exp(-2.6 * (a - phase.orbit)));
  }
  rung(phase.orbit, 1);
  const craft = orbitAt(phase.orbit);
  const facing = clamp01(craft[2] * 3);
  for (const beta of [-SWATH, SWATH]) {
    const foot = ground(phase.orbit, beta);
    trace(
      swath,
      sample(4, (k) => mix(craft, foot, k)),
      constant(0.6 * facing),
    );
  }
  commit(swath);

  if (!occluded(craft)) {
    const body = pen(CREAM, 1.3, 1);
    trace(body, [combine(craft, 1, normal, -0.07), combine(craft, 1, normal, 0.07)], constant(0.95));
    commit(body);
    const [x, y] = place(craft, GOLD);
    dots(GOLD, 1, [[x, y, 1.7]]);
  }

  // Event: southern-hemisphere cyclone (clockwise) under a tangent reticle.
  const onShell = (p: Pen, wire: Wire): void => {
    for (const w of clipToShell(wire)) trace(p, toView(w), shell(0));
  };
  const storm = pen(CYAN, 1, 1);
  for (const arm of [0, Math.PI]) {
    onShell(
      storm,
      sample(18, (k) => {
        const rho = 0.035 * Math.pow(0.165 / 0.035, k);
        const theta = phase.swirl + arm + 1.9 * Math.log(rho / 0.035);
        return around(model.event, rho, theta);
      }),
    );
  }
  commit(storm);

  const reticle = pen(CREAM, 1.35, 1);
  const aperture = 0.22 * (1 + 1.4 * lock);
  for (let q = 0; q < 4; q++) {
    const heading = (q * TAU) / 4;
    onShell(
      reticle,
      sample(8, (k) => around(model.event, aperture, heading + (k - 0.5) * 1.1)),
    );
    onShell(
      reticle,
      sample(3, (k) => around(model.event, aperture * (0.84 + 0.42 * k), heading)),
    );
  }
  commit(reticle);
  const eye = apply(m, model.event.at);
  const [eyeX, eyeY] = place(eye, CREAM);
  dots(CREAM, 1, [[eyeX, eyeY, 1.1]]);

  // Limb-latitude ladders: rung height is the orthographic R*sin(latitude).
  const ladder = pen(CYAN, 0.9, 0.75);
  const caret = pen(CREAM, 1.2, 1);
  for (const side of [-1, 1]) {
    const railX = (side * 71) / R;
    const inward = -side / R;
    trace(
      ladder,
      sample(24, (k): Vec3 => [railX, k * 2 - 1, 0]),
      constant(0.55),
    );
    for (const lat of [-90, -70, -60, -50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50, 60, 70, 90]) {
      const major = lat % 30 === 0;
      const y = Math.sin(lat * DEG);
      trace(
        ladder,
        [
          [railX, y, 0],
          [railX + inward * (major ? 6 : 3.2), y, 0],
        ],
        constant(major ? 0.95 : 0.6),
      );
    }
    // The caret reports the reticle's own projected height, nothing else.
    const tip = railX - inward * 1.8;
    trace(
      caret,
      [
        [tip - inward * 4, eye[1] + 2.4 / R, 0],
        [tip, eye[1], 0],
        [tip - inward * 4, eye[1] - 2.4 / R, 0],
      ],
      constant(0.95),
    );
  }
  commit(ladder);
  commit(caret);

  return layers;
};

// ---------------------------------------------------------------- paint

const paint = (ctx: CanvasRenderingContext2D, layers: readonly Layer[]): void => {
  ctx.save();
  try {
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.filter = 'none';
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    ctx.setLineDash([]);
    ctx.clearRect(0, 0, W, H);
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.clip();

    for (const layer of layers) {
      const colour = `rgb(${layer.rgb})`;
      ctx.globalCompositeOperation = layer.kind === 'fill' && !layer.additive ? 'source-over' : 'lighter';

      if (layer.kind === 'fill') {
        ctx.fillStyle = colour;
        ctx.globalAlpha = clamp01(layer.alpha);
        ctx.beginPath();
        layer.outline.forEach(([x, y], i) => {
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.fill();
      } else if (layer.kind === 'dots') {
        ctx.fillStyle = colour;
        for (const [spread, strength] of [
          [2.4, 0.18],
          [1, 1],
        ] as const) {
          ctx.globalAlpha = clamp01(layer.alpha * strength);
          ctx.beginPath();
          for (const [x, y, radius] of layer.marks) {
            ctx.moveTo(x + radius * spread, y);
            ctx.arc(x, y, radius * spread, 0, TAU);
          }
          ctx.fill();
        }
      } else {
        ctx.strokeStyle = colour;
        layer.bins.forEach((bin, i) => {
          if (bin.length === 0) return;
          const alpha = layer.power * ((i + 0.5) / LEVELS);
          ctx.beginPath();
          for (const [ax, ay, bx, by] of bin) {
            ctx.moveTo(ax, ay);
            ctx.lineTo(bx, by);
          }
          // Phosphor bloom, then beam core, from the same path.
          ctx.lineWidth = layer.width * 3.2;
          ctx.globalAlpha = clamp01(alpha * 0.16);
          ctx.stroke();
          ctx.lineWidth = layer.width;
          ctx.globalAlpha = clamp01(alpha);
          ctx.stroke();
        });
      }
    }

    // Raster gaps thin existing light only; empty pixels stay transparent.
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = 'rgb(0,0,0)';
    ctx.beginPath();
    for (let y = 2; y < H; y += 3) ctx.rect(0, y, W, 1);
    ctx.fill();
  } finally {
    ctx.restore();
  }
};

/**
 * Creates the ident. The caller owns scheduling and any device-pixel scaling;
 * drawing honours the context's current transform. With `still` set, every
 * call paints the same resolved frame regardless of time.
 */
export function locator(
  ctx: CanvasRenderingContext2D,
  seed: number,
): { tick(tSeconds: number, still: boolean): void } {
  const model = buildModel(seed | 0);
  return {
    tick(tSeconds: number, still: boolean): void {
      paint(ctx, compose(model, phaseAt(tSeconds, still)));
    },
  };
}
