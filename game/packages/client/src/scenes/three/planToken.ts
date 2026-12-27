/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/**
 * Punched building-plan cassette: a procedural catalogue miniature.
 *
 * Frame of reference (before the card is tilted): X right, Y up, Z towards the
 * viewer. The card is 0.87 x 0.63 and centred on the origin. Everything is
 * merged into one mesh per material, so a token costs nine draw calls.
 *
 * The plan number is decoded twice, on purpose:
 *  - relief: bits 2..5 choose one of nine building families, bits 0 and 1 each
 *    switch a large volume, giving 36 different elevations;
 *  - motif: `index % 6` sets the symmetry order, `floor(index / 6)` the style.
 */
import type { GeneratorKey } from '@atg/shared';
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  type Material,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Path,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from 'three';

export const PLAN_COUNT = 36;
export const MAX_TIER = 5;

export type PlanFamily =
  | 'habitat'
  | 'headframe'
  | 'foundry'
  | 'silos'
  | 'command'
  | 'antenna'
  | 'shipyard'
  | 'reactor'
  | 'greenhouse';

/** Plain, JSON-safe description, also stored in `root.userData.planToken`. */
export interface PlanCode {
  readonly index: number;
  /** Tier actually drawn: rounded, then clamped to 0..MAX_TIER. */
  readonly tier: number;
  /** Six bits of the plan number, least significant first. */
  readonly bits: readonly boolean[];
  /** Eight sites: six bits, even parity, then the always-punched clock hole. */
  readonly punches: readonly boolean[];
  readonly family: PlanFamily;
  /** Bits 0 and 1: the two silhouette switches of the family. */
  readonly options: readonly [boolean, boolean];
}

type Point = readonly [x: number, y: number];
type Outline = readonly Point[];

/** Centres of the eight punch sites, in card coordinates. */
export const PUNCH_SITES: Outline = Array.from(
  { length: 8 },
  (_, site): Point => [-0.333 + site * 0.054, -0.212],
);

/** Rectangle reserved for the architectural relief, in card coordinates. */
export const RELIEF_FIELD = { left: -0.04, bottom: -0.1, width: 0.35, height: 0.29 } as const;

const TILT_BACK = 0.22;
const ENAMEL_FACE = 0.01;
const SOCKET_X = 0.135;
const SOCKET_Y = 0.05;
const SOCKET_FLOOR = 0.014;

// ---------------------------------------------------------------------------
// Decoding
// ---------------------------------------------------------------------------

const FAMILIES: readonly PlanFamily[] = [
  'habitat',
  'headframe',
  'foundry',
  'silos',
  'command',
  'antenna',
  'shipyard',
  'reactor',
  'greenhouse',
];

const bitOf = (value: number, position: number): boolean => ((value >> position) & 1) === 1;

/**
 * Decodes a plan. A wrong plan number throws, because drawing another building
 * would be misleading; a tier beyond the drawable range is only clamped.
 */
export function decodePlan(index: number, tier: number): PlanCode {
  if (!Number.isInteger(index) || index < 0 || index >= PLAN_COUNT) {
    throw new RangeError(`Plan index must be an integer from 0 to ${PLAN_COUNT - 1}: ${index}`);
  }
  if (!Number.isFinite(tier)) {
    throw new RangeError(`Plan tier must be a finite number: ${tier}`);
  }
  const family = FAMILIES[index >> 2];
  if (family === undefined) {
    throw new RangeError(`No building family for plan ${index}`);
  }
  const bits = Array.from({ length: 6 }, (_, position) => bitOf(index, position));
  const parity = bits.filter(Boolean).length % 2 === 1;
  return {
    index,
    tier: Math.min(MAX_TIER, Math.max(0, Math.round(tier))),
    bits,
    punches: [...bits, parity, true],
    family,
    options: [bitOf(index, 0), bitOf(index, 1)],
  };
}

// ---------------------------------------------------------------------------
// Geometry batching
// ---------------------------------------------------------------------------

/** Accumulates already-placed geometries that share a material. */
class Batch {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];

  /** Give a tint to every part of a batch, or to none. */
  add(geometry: BufferGeometry, tint?: Color): void {
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    if (!(position instanceof BufferAttribute) || !(normal instanceof BufferAttribute)) {
      throw new TypeError('A plan token part needs plain position and normal attributes');
    }
    const base = this.positions.length / 3;
    for (let i = 0; i < position.count; i += 1) {
      this.positions.push(position.getX(i), position.getY(i), position.getZ(i));
      this.normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      if (tint) this.colors.push(tint.r, tint.g, tint.b);
    }
    const index = geometry.getIndex();
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i += 1) {
      this.indices.push(base + (index ? index.getX(i) : i));
    }
  }

  toMesh(name: string, material: Material): Mesh {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    if (this.colors.length > 0) {
      geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    }
    geometry.setIndex(this.indices);
    geometry.computeBoundingSphere();
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = !material.transparent;
    mesh.receiveShadow = !material.transparent;
    return mesh;
  }
}

// ---------------------------------------------------------------------------
// Outlines (all counter-clockwise, which ExtrudeGeometry needs for holes)
// ---------------------------------------------------------------------------

const rect = (x: number, y: number, w: number, h: number): Outline => [
  [x - w / 2, y - h / 2],
  [x + w / 2, y - h / 2],
  [x + w / 2, y + h / 2],
  [x - w / 2, y + h / 2],
];

function chamfered(x: number, y: number, w: number, h: number, cut: number): Outline {
  const r = x + w / 2;
  const l = x - w / 2;
  const t = y + h / 2;
  const b = y - h / 2;
  return [
    [l + cut, b],
    [r - cut, b],
    [r, b + cut],
    [r, t - cut],
    [r - cut, t],
    [l + cut, t],
    [l, t - cut],
    [l, b + cut],
  ];
}

const polar = (x: number, y: number, radius: number, angle: number): Point => [
  x + radius * Math.cos(angle),
  y + radius * Math.sin(angle),
];

const ngon = (x: number, y: number, radius: number, sides: number): Outline =>
  Array.from({ length: sides }, (_, i) => polar(x, y, radius, Math.PI / 2 + (i / sides) * Math.PI * 2));

const star = (x: number, y: number, radius: number, ratio: number, points: number): Outline =>
  Array.from({ length: points * 2 }, (_, i) =>
    polar(x, y, i % 2 === 0 ? radius : radius * ratio, Math.PI / 2 + (i / points) * Math.PI),
  );

function cog(x: number, y: number, tip: number, root: number, teeth: number): Outline {
  const pitch = (Math.PI * 2) / teeth;
  return Array.from({ length: teeth }, (_, i) => {
    const centre = Math.PI / 2 + i * pitch;
    return [
      polar(x, y, root, centre - pitch * 0.28),
      polar(x, y, tip, centre - pitch * 0.18),
      polar(x, y, tip, centre + pitch * 0.18),
      polar(x, y, root, centre + pitch * 0.28),
    ];
  }).flat();
}

/** Straight strip of a given thickness between two points. */
function strip(x1: number, y1: number, x2: number, y2: number, thickness: number): Outline {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const nx = (-(y2 - y1) / length) * (thickness / 2);
  const ny = ((x2 - x1) / length) * (thickness / 2);
  return [
    [x1 - nx, y1 - ny],
    [x2 - nx, y2 - ny],
    [x2 + nx, y2 + ny],
    [x1 + nx, y1 + ny],
  ];
}

const vectors = (outline: Outline): Vector2[] => outline.map(([x, y]) => new Vector2(x, y));

/**
 * Bevelled plate between two Z planes. The negative bevel offset keeps the
 * outline at its nominal size: chamfers are cut into the part, never added.
 */
function plate(
  outline: Outline,
  back: number,
  front: number,
  bevel = 0,
  holes: readonly Outline[] = [],
): BufferGeometry {
  const shape = new Shape(vectors(outline));
  for (const hole of holes) shape.holes.push(new Path(vectors(hole)));
  const geometry = new ExtrudeGeometry(shape, {
    depth: front - back - bevel * 2,
    steps: 1,
    curveSegments: 1,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 1,
  });
  geometry.translate(0, 0, back + bevel);
  return geometry;
}

// ---------------------------------------------------------------------------
// Architectural relief
// ---------------------------------------------------------------------------

/** Top of the plinth on which every building stands. */
const GROUND = 0.014;

/**
 * Small modelling vocabulary in relief coordinates: x in [-0.175, 0.175],
 * y in [0, 0.29], z in [0, 0.135] out of the socket floor. Round volumes are
 * front halves standing against the floor, so nothing shows behind the card.
 */
class ReliefKit {
  private readonly body = new Batch();
  private readonly accent = new Batch();

  meshes(bodyMaterial: Material, accentMaterial: Material): Mesh[] {
    return [this.body.toMesh('relief', bodyMaterial), this.accent.toMesh('relief-accent', accentMaterial)];
  }

  private place(target: Batch, geometry: BufferGeometry, x = 0, y = 0, z = 0): void {
    geometry.translate(
      RELIEF_FIELD.left + RELIEF_FIELD.width / 2 + x,
      RELIEF_FIELD.bottom + y,
      SOCKET_FLOOR - 0.001 + z,
    );
    target.add(geometry);
  }

  /** Elevation outline extruded towards the viewer. */
  profile(outline: Outline, depth: number, bevel = 0.003): void {
    this.place(this.body, plate(outline, 0, depth, bevel));
  }

  /** Box centred on x and standing on y. */
  block(x: number, y: number, w: number, h: number, depth: number): void {
    this.profile(rect(x, y + h / 2, w, h), depth);
  }

  bar(x1: number, y1: number, x2: number, y2: number, thickness: number, depth: number): void {
    this.profile(strip(x1, y1, x2, y2, thickness), depth, 0.0015);
  }

  private halfColumn(bottom: number, top: number, h: number): BufferGeometry {
    return new CylinderGeometry(top, bottom, h, 14, 1, false, -Math.PI / 2, Math.PI);
  }

  column(x: number, y: number, bottom: number, top: number, h: number): void {
    this.place(this.body, this.halfColumn(bottom, top, h), x, y + h / 2);
  }

  dome(x: number, y: number, radius: number): void {
    const shell = new SphereGeometry(radius, 16, 7, 0, Math.PI, 0, Math.PI / 2);
    this.place(this.body, shell, x, y);
  }

  /** Revolved profile, listed from the bottom up along its outer face. */
  turned(outline: Outline, x: number, y: number, tilt = 0): void {
    const lathe = new LatheGeometry(vectors(outline), 16, -Math.PI / 2, Math.PI);
    lathe.rotateZ(tilt);
    this.place(this.body, lathe, x, y);
  }

  wheel(x: number, y: number, radius: number, tube: number, z: number): void {
    this.place(this.body, new TorusGeometry(radius, tube, 6, 20), x, y, z);
  }

  /** Accent collar around a column. */
  hoop(x: number, y: number, radius: number, h = 0.008): void {
    this.place(this.accent, this.halfColumn(radius, radius, h), x, y + h / 2);
  }

  /** Accent half-ring following a vault. */
  rib(x: number, y: number, radius: number, z: number): void {
    this.place(this.accent, new TorusGeometry(radius, 0.004, 4, 14, Math.PI), x, y, z);
  }

  knob(x: number, y: number, radius: number, depth: number): void {
    this.place(this.accent, plate(ngon(x, y, radius, 10), 0, depth, 0.002));
  }

  /** Row of lit openings proud of a façade located at depth z. */
  panes(count: number, x: number, y: number, w: number, h: number, pitch: number, z: number): void {
    for (let i = 0; i < count; i += 1) {
      const offset = (i - (count - 1) / 2) * pitch;
      this.place(this.accent, new BoxGeometry(w, h, 0.006), x + offset, y + h / 2, z);
    }
  }
}

type Sculptor = (kit: ReliefKit, first: boolean, second: boolean) => void;

/** Domed living quarters; options: side dome, roof lantern. */
const habitat: Sculptor = (kit, annex, lantern) => {
  const x = annex ? -0.055 : 0;
  kit.block(x, GROUND, 0.2, 0.045, 0.1);
  kit.panes(5, x, GROUND + 0.013, 0.02, 0.02, 0.036, 0.1);
  kit.dome(x, GROUND + 0.045, 0.09);
  kit.hoop(x, GROUND + 0.045, 0.093);
  if (annex) {
    kit.block(0.108, GROUND, 0.112, 0.025, 0.07);
    kit.dome(0.108, GROUND + 0.025, 0.05);
    kit.hoop(0.108, GROUND + 0.025, 0.053);
  }
  if (lantern) {
    kit.column(x, GROUND + 0.125, 0.026, 0.026, 0.055);
    kit.hoop(x, GROUND + 0.155, 0.028, 0.012);
    kit.column(x, GROUND + 0.18, 0.036, 0.002, 0.045);
  }
};

/** Mine shaft tower; options: ore hopper instead of spoil heaps, tall frame. */
const headframe: Sculptor = (kit, hopper, tall) => {
  const x = hopper ? -0.07 : 0;
  const top = tall ? 0.225 : 0.155;
  const halfAt = (s: number): number => 0.07 - 0.054 * s;
  const levelAt = (s: number): number => GROUND + (top - GROUND) * s;
  for (const side of [-1, 1]) {
    kit.bar(x + side * halfAt(0), GROUND, x + side * halfAt(1), top, 0.014, 0.07);
  }
  for (const s of [0.32, 0.64]) {
    kit.bar(x - halfAt(s), levelAt(s), x + halfAt(s), levelAt(s), 0.01, 0.06);
  }
  kit.bar(x - halfAt(0.32), levelAt(0.32), x + halfAt(0.64), levelAt(0.64), 0.008, 0.052);
  kit.block(x, top - 0.006, 0.06, 0.014, 0.085);
  const axle = top + 0.02;
  kit.wheel(x, axle, 0.034, 0.007, 0.05);
  kit.bar(x - 0.032, axle, x + 0.032, axle, 0.005, 0.052);
  kit.bar(x, axle - 0.032, x, axle + 0.032, 0.005, 0.05);
  kit.knob(x, axle, 0.01, 0.062);
  if (hopper) {
    kit.profile(
      [
        [0.03, GROUND],
        [0.165, GROUND],
        [0.165, 0.1],
        [0.0975, 0.145],
        [0.03, 0.1],
      ],
      0.1,
    );
    kit.panes(1, 0.0975, GROUND, 0.045, 0.045, 0, 0.1);
    kit.panes(3, 0.0975, 0.076, 0.022, 0.014, 0.036, 0.1);
    kit.bar(-0.05, 0.145, 0.06, 0.112, 0.018, 0.05);
  } else {
    kit.column(-0.125, GROUND, 0.045, 0.006, 0.06);
    kit.column(0.125, GROUND, 0.045, 0.006, 0.06);
  }
};

/** Saw-tooth hall; options: twin tall stacks, taller hall with four teeth. */
const foundry: Sculptor = (kit, stacks, large) => {
  const left = -0.165;
  const right = 0.075;
  const teeth = large ? 4 : 2;
  const wall = large ? 0.115 : 0.08;
  const pitch = (right - left) / teeth;
  const outline: Point[] = [
    [left, GROUND],
    [right, GROUND],
    [right, wall],
  ];
  for (let tooth = teeth - 1; tooth >= 0; tooth -= 1) {
    const x = left + tooth * pitch;
    outline.push([x, wall + 0.05]);
    if (tooth > 0) outline.push([x, wall]);
  }
  kit.profile(outline, 0.1);
  kit.panes(teeth, (left + right) / 2, wall - 0.032, pitch * 0.6, 0.018, pitch, 0.1);
  kit.panes(1, left + 0.05, GROUND, 0.045, 0.03, 0, 0.1);
  if (stacks) {
    kit.column(0.105, GROUND, 0.02, 0.014, 0.245);
    kit.hoop(0.105, 0.235, 0.018, 0.012);
    kit.column(0.152, GROUND, 0.018, 0.013, 0.19);
    kit.hoop(0.152, 0.18, 0.017, 0.012);
  } else {
    kit.column(0.123, GROUND, 0.045, 0.03, 0.12);
    kit.hoop(0.123, 0.115, 0.034, 0.012);
  }
};

/** Storage farm; options: four slim silos, cones under a conveyor gallery. */
const silos: Sculptor = (kit, slim, gallery) => {
  const radius = slim ? 0.036 : 0.066;
  const height = slim ? 0.17 : 0.14;
  const cone = slim ? 0.045 : 0.07;
  const shoulder = GROUND + height;
  for (const x of slim ? [-0.12, -0.04, 0.04, 0.12] : [-0.075, 0.075]) {
    kit.column(x, GROUND, radius, radius, height);
    kit.hoop(x, GROUND + height * 0.3, radius + 0.002);
    kit.hoop(x, GROUND + height * 0.72, radius + 0.002);
    if (gallery) kit.column(x, shoulder, radius, 0.008, cone);
    else kit.dome(x, shoulder, radius);
  }
  if (gallery) {
    const deck = shoulder + cone - 0.01;
    kit.block(0, deck, 0.33, 0.024, 0.05);
    kit.panes(8, 0, deck + 0.008, 0.02, 0.008, 0.038, 0.05);
  }
};

/** Administration tower; options: twin towers, observation saucer. */
const command: Sculptor = (kit, twin, saucer) => {
  let x = 0;
  let top = GROUND + 0.22;
  if (twin) {
    x = -0.075;
    top = GROUND + 0.21;
    kit.block(x, GROUND, 0.085, 0.21, 0.08);
    kit.block(0.08, GROUND, 0.09, 0.14, 0.1);
    kit.block(0, 0.08, 0.09, 0.022, 0.05);
    for (const y of [0.04, 0.08, 0.12, 0.16]) kit.panes(3, x, y, 0.016, 0.018, 0.024, 0.08);
    for (const y of [0.035, 0.075, 0.115]) kit.panes(3, 0.08, y, 0.016, 0.018, 0.026, 0.1);
  } else {
    kit.block(0, GROUND, 0.17, 0.07, 0.11);
    kit.block(0, GROUND + 0.07, 0.115, 0.08, 0.085);
    kit.block(0, GROUND + 0.15, 0.065, 0.07, 0.06);
    kit.panes(5, 0, 0.042, 0.018, 0.022, 0.031, 0.11);
    kit.panes(3, 0, 0.105, 0.018, 0.04, 0.032, 0.085);
    kit.panes(2, 0, 0.18, 0.014, 0.034, 0.028, 0.06);
  }
  if (saucer) {
    kit.column(x, top - 0.002, 0.03, 0.07, 0.022);
    kit.hoop(x, top + 0.018, 0.0715, 0.007);
    kit.column(x, top + 0.022, 0.07, 0.045, 0.02);
  } else {
    kit.block(x, top - 0.003, 0.012, 0.038, 0.025);
  }
};

function bowl(radius: number): Outline {
  const steps = 6;
  const arc = (rim: number, depth: number): Point[] =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const angle = (i / steps) * (Math.PI / 2);
      return [rim * Math.sin(angle), -depth * Math.cos(angle)];
    });
  return [...arc(radius, radius * 0.5), ...arc(radius * 0.9, radius * 0.32).reverse()];
}

/** Deep-space dishes; options: a mirrored pair, tall braced pedestals. */
const antenna: Sculptor = (kit, pair, tall) => {
  const pedestal = tall ? 0.15 : 0.06;
  const pivot = GROUND + pedestal;
  const radius = pair ? 0.06 : 0.095;
  const dishes: Outline = pair
    ? [
        [-0.09, 0.6],
        [0.09, -0.6],
      ]
    : [[0, -0.6]];
  for (const [x, tilt] of dishes) {
    kit.column(x, GROUND, 0.024, 0.015, pedestal);
    kit.hoop(x, pivot - 0.016, 0.019, 0.01);
    if (tall) {
      kit.bar(x - 0.045, GROUND, x, pivot - 0.03, 0.01, 0.035);
      kit.bar(x + 0.045, GROUND, x, pivot - 0.03, 0.01, 0.035);
    }
    const axisX = -Math.sin(tilt);
    const axisY = Math.cos(tilt);
    const rimX = x + axisX * radius * 0.46;
    const rimY = pivot + axisY * radius * 0.46;
    kit.turned(bowl(radius), rimX, rimY, tilt);
    const focusX = rimX + axisX * radius * 0.4;
    const focusY = rimY + axisY * radius * 0.4;
    kit.bar(rimX - axisX * radius * 0.35, rimY - axisY * radius * 0.35, focusX, focusY, 0.007, 0.03);
    kit.knob(focusX, focusY, 0.011, 0.036);
  }
  if (!tall && pair) {
    kit.block(0, GROUND, 0.08, 0.045, 0.08);
    kit.panes(2, 0, GROUND + 0.012, 0.022, 0.018, 0.034, 0.08);
  } else if (!tall) {
    kit.block(-0.11, GROUND, 0.11, 0.05, 0.08);
    kit.panes(3, -0.11, GROUND + 0.015, 0.02, 0.018, 0.032, 0.08);
    kit.block(0.12, GROUND, 0.07, 0.03, 0.06);
  }
};

/** Construction slip; options: upright rocket instead of a hull, jib crane. */
const shipyard: Sculptor = (kit, rocket, jib) => {
  const loadX = 0.035;
  if (jib) {
    kit.block(-0.14, GROUND, 0.03, 0.24, 0.05);
    kit.block(0, 0.22, 0.34, 0.018, 0.045);
    kit.block(-0.156, 0.184, 0.03, 0.038, 0.07);
    kit.block(-0.14, 0.25, 0.012, 0.036, 0.03);
    kit.bar(-0.14, 0.282, 0.12, 0.236, 0.006, 0.028);
    kit.block(loadX, 0.2, 0.032, 0.022, 0.06);
    kit.panes(1, -0.14, 0.16, 0.018, 0.018, 0, 0.05);
  } else {
    kit.block(-0.158, GROUND, 0.024, 0.195, 0.05);
    kit.block(0.158, GROUND, 0.024, 0.195, 0.05);
    kit.block(0, 0.205, 0.345, 0.028, 0.09);
    kit.block(loadX, 0.187, 0.04, 0.02, 0.1);
    kit.block(-0.06, 0.232, 0.055, 0.024, 0.06);
    kit.panes(7, 0, 0.214, 0.024, 0.009, 0.044, 0.09);
  }
  if (rocket) {
    kit.block(loadX, GROUND, 0.13, 0.014, 0.1);
    kit.column(loadX, 0.028, 0.032, 0.032, 0.095);
    kit.column(loadX, 0.123, 0.032, 0.003, 0.055);
    kit.hoop(loadX, 0.05, 0.034, 0.01);
    kit.hoop(loadX, 0.108, 0.034, 0.01);
    for (const side of [-1, 1]) {
      kit.profile(
        [
          [loadX, 0.028],
          [loadX + side * 0.062, 0.028],
          [loadX, 0.09],
        ],
        0.022,
      );
    }
  } else {
    kit.block(-0.055, GROUND, 0.03, 0.034, 0.09);
    kit.block(0.06, GROUND, 0.03, 0.034, 0.09);
    kit.profile(
      [
        [-0.095, 0.045],
        [0.09, 0.045],
        [0.135, 0.085],
        [0.12, 0.105],
        [-0.105, 0.105],
        [-0.115, 0.07],
      ],
      0.085,
    );
    kit.block(-0.06, 0.102, 0.06, 0.034, 0.07);
    kit.panes(5, -0.01, 0.07, 0.016, 0.014, 0.036, 0.085);
    kit.panes(2, -0.06, 0.114, 0.018, 0.012, 0.026, 0.07);
  }
};

/** Power station; options: twin cooling towers, domed containment vessel. */
const reactor: Sculptor = (kit, twin, containment) => {
  const radius = twin ? 0.057 : 0.085;
  const height = twin ? 0.175 : 0.215;
  for (const x of twin ? [-0.117, 0.001] : [-0.075]) {
    kit.turned(
      [
        [radius, 0],
        [radius * 0.8, height * 0.3],
        [radius * 0.66, height * 0.62],
        [radius * 0.7, height * 0.85],
        [radius * 0.76, height],
        [radius * 0.66, height],
        [radius * 0.6, height * 0.9],
        [0, height * 0.9],
      ],
      x,
      GROUND,
    );
    kit.hoop(x, GROUND + height * 0.62, radius * 0.7);
  }
  const x = twin ? 0.118 : 0.095;
  if (containment) {
    kit.column(x, GROUND, 0.048, 0.048, 0.085);
    kit.hoop(x, GROUND + 0.078, 0.05);
    kit.dome(x, GROUND + 0.085, 0.048);
  } else {
    const width = twin ? 0.1 : 0.13;
    kit.block(x, GROUND, width, 0.05, 0.085);
    kit.block(x, GROUND + 0.047, width * 0.45, 0.018, 0.06);
    kit.panes(3, x, GROUND + 0.014, width * 0.2, 0.02, width * 0.29, 0.085);
  }
};

function vault(kit: ReliefKit, x: number, radius: number, wall: number, depth: number): void {
  const spring = GROUND + wall;
  const outline: Point[] = [
    [x - radius, GROUND],
    [x + radius, GROUND],
  ];
  for (let i = 0; i <= 12; i += 1) {
    outline.push(polar(x, spring, radius, (i / 12) * Math.PI));
  }
  kit.profile(outline, depth);
  kit.rib(x, spring, radius, depth * 0.35);
  kit.rib(x, spring, radius, depth * 0.75);
  kit.panes(3, x, GROUND + 0.012, radius * 0.4, wall * 0.85, radius * 0.56, depth);
  kit.panes(1, x, spring + 0.01, radius * 0.9, radius * 0.4, 0, depth);
}

/** Vaulted greenhouses; options: a row of small vaults, a water tower. */
const greenhouse: Sculptor = (kit, row, waterTower) => {
  if (row) {
    for (const x of waterTower ? [-0.115, -0.003] : [-0.112, 0, 0.112]) {
      vault(kit, x, 0.052, 0.05, 0.1);
    }
  } else {
    const x = waterTower ? -0.055 : 0;
    const width = waterTower ? 0.23 : 0.32;
    kit.block(x, GROUND, width, 0.055, 0.075);
    vault(kit, x, 0.07, 0.085, 0.11);
  }
  if (waterTower) {
    const x = 0.122;
    kit.bar(x - 0.034, GROUND, x - 0.012, 0.17, 0.01, 0.04);
    kit.bar(x + 0.034, GROUND, x + 0.012, 0.17, 0.01, 0.04);
    kit.bar(x - 0.024, 0.09, x + 0.024, 0.09, 0.008, 0.035);
    kit.column(x, 0.165, 0.044, 0.044, 0.05);
    kit.hoop(x, 0.184, 0.046, 0.01);
    kit.column(x, 0.215, 0.046, 0.004, 0.03);
  }
};

// The punch and registration marks keep the series number. The drawing
// above them identifies the tracker or the turbine even at card size.
const generators: Record<GeneratorKey, (kit: ReliefKit) => void> = {
  solar_field(kit) {
    kit.column(0, GROUND, .037, .019, .155);
    kit.hoop(0, .057, .034, .016);
    kit.block(0, .16, .296, .022, .051);
    for (const x of [-.087, .087]) {
      kit.bar(.2 * x, .054, x, .15, .012, .032);
      kit.block(x, .103, .134, .143, .075);
      for (let row = 0; row < 3; row++)
        kit.panes(3, x, .115 + row * .042, .03, .033, .04, .077);
    }
    kit.knob(0, .174, .017, .085);
  },
  wind_turbine(kit) {
    kit.column(0, GROUND, .026, .012, .15);
    kit.hoop(0, .055, .026, .013);
    for (let k = 0; k < 3; k++) {
      const angle = k * 2 * Math.PI / 3 + .28;
      const at = (out: number, across: number): Point => [
        out * Math.cos(angle) - across * Math.sin(angle),
        .158 + out * Math.sin(angle) + across * Math.cos(angle),
      ];
      kit.profile([at(0, -.009), at(.06, -.021), at(.134, -.017), at(.134, -.006),
        at(.047, .019), at(0, .007)], .068, .002);
    }
    kit.wheel(0, .158, .031, .006, .071);
    kit.knob(0, .158, .026, .09);
  },
};

const SCULPTORS: Readonly<Record<PlanFamily, Sculptor>> = {
  habitat,
  headframe,
  foundry,
  silos,
  command,
  antenna,
  shipyard,
  reactor,
  greenhouse,
};

// ---------------------------------------------------------------------------
// Card details
// ---------------------------------------------------------------------------

const MOTIF_X = -0.24;
const MOTIF_Y = 0.135;

/** Brass emblem: six styles times six symmetry orders. */
function addMotif(brass: Batch, index: number): void {
  const order = 3 + (index % 6);
  const radius = 0.068;
  const emboss = (outline: Outline, holes: readonly Outline[] = [], front = 0.024): void => {
    brass.add(plate(outline, 0.006, front, 0.003, holes));
  };
  emboss(ngon(MOTIF_X, MOTIF_Y, 0.092, 28), [ngon(MOTIF_X, MOTIF_Y, 0.08, 28)], 0.021);
  const spoke = (i: number): number => Math.PI / 2 + (i / order) * Math.PI * 2;
  switch (Math.floor(index / 6)) {
    case 0:
      emboss(star(MOTIF_X, MOTIF_Y, radius, 0.42, order));
      break;
    case 1:
      emboss(star(MOTIF_X, MOTIF_Y, radius, 0.55, order), [
        star(MOTIF_X, MOTIF_Y, radius * 0.5, 0.55, order),
      ]);
      break;
    case 2:
      emboss(ngon(MOTIF_X, MOTIF_Y, radius, order), [ngon(MOTIF_X, MOTIF_Y, radius * 0.62, order)]);
      emboss(ngon(MOTIF_X, MOTIF_Y, 0.014, 12));
      break;
    case 3:
      for (let i = 0; i < order; i += 1) {
        const [x1, y1] = polar(MOTIF_X, MOTIF_Y, 0.012, spoke(i));
        const [x2, y2] = polar(MOTIF_X, MOTIF_Y, radius, spoke(i));
        emboss(strip(x1, y1, x2, y2, 0.013), [], 0.021);
      }
      emboss(ngon(MOTIF_X, MOTIF_Y, 0.024, 14));
      break;
    case 4:
      emboss(cog(MOTIF_X, MOTIF_Y, radius, 0.046, order), [ngon(MOTIF_X, MOTIF_Y, 0.025, 14)]);
      break;
    default:
      for (let i = 0; i < order; i += 1) {
        const [x, y] = polar(MOTIF_X, MOTIF_Y, 0.052, spoke(i));
        emboss(ngon(x, y, 0.015, 10));
      }
      emboss(ngon(MOTIF_X, MOTIF_Y, 0.022, 14));
  }
}

/** Two rows of tall/short bars: the plan number, then a bijective scramble. */
function addCodeBars(brass: Batch, index: number): void {
  const scrambled = (index * 29 + 11) % 64;
  for (let i = 0; i < 6; i += 1) {
    const x = MOTIF_X + (i - 2.5) * 0.032;
    const upper = bitOf(index, i) ? 0.066 : 0.026;
    const lower = bitOf(scrambled, i) ? 0.05 : 0.02;
    brass.add(plate(rect(x, -0.055 + upper / 2, 0.016, upper), 0.006, 0.021, 0.003));
    brass.add(plate(rect(x, -0.125 + lower / 2, 0.016, lower), 0.006, 0.021, 0.003));
  }
}

/** Slanted registration marks: one full stripe per tier, short ticks beyond. */
function addStripes(brass: Batch, code: PlanCode): void {
  const lean = code.bits[5] === true ? 0.012 : -0.012;
  const shift = (code.index % 3) * 0.008;
  for (let slot = 0; slot < MAX_TIER; slot += 1) {
    const full = slot < code.tier;
    const x = 0.107 + shift + slot * 0.046;
    const reach = full ? 1 : 0.35;
    brass.add(
      plate(
        strip(
          x - lean * reach,
          -0.212 - 0.022 * reach,
          x + lean * reach,
          -0.212 + 0.022 * reach,
          full ? 0.02 : 0.01,
        ),
        0.006,
        full ? 0.02 : 0.015,
        0.002,
      ),
    );
  }
}

interface PinStyle {
  readonly sides: number;
  readonly radius: number;
  readonly color: number;
}

/** Shape and colour vary together, so pins never rely on hue alone. */
const PIN_STYLES: readonly PinStyle[] = [
  { sides: 14, radius: 0.019, color: 0xf0ead8 },
  { sides: 3, radius: 0.025, color: 0xf2a33a },
  { sides: 4, radius: 0.022, color: 0xe2574c },
  { sides: 6, radius: 0.021, color: 0x58b9e8 },
];

function addPunchRow(brass: Batch, pins: Batch, traces: Batch, code: PlanCode): void {
  const route = (x1: number, y1: number, x2: number, y2: number): void => {
    const width = 0.007;
    const bar = new BoxGeometry(Math.abs(x2 - x1) + width, Math.abs(y2 - y1) + width, 0.006);
    bar.translate((x1 + x2) / 2, (y1 + y2) / 2, ENAMEL_FACE + 0.001);
    traces.add(bar);
  };
  const upperBus = -0.171;
  const lowerBus = -0.249;
  let firstHole = SOCKET_X;
  let firstPin = 0.082;

  PUNCH_SITES.forEach(([x, y], site) => {
    if (code.punches[site] === true) {
      // Plated through-hole: the sleeve lines a real opening in the card.
      brass.add(plate(ngon(x, y, 0.022, 14), -0.0355, 0.017, 0.0025, [ngon(x, y, 0.0145, 14)]));
      route(x, y + 0.022, x, upperBus);
      firstHole = Math.min(firstHole, x);
      return;
    }
    const selector =
      Number(bitOf(code.index, (site + 1) % 6)) + 2 * Number(bitOf(code.index, (site + 2) % 6));
    const style = PIN_STYLES[selector];
    if (style === undefined) return;
    const tint = new Color(style.color);
    pins.add(plate(ngon(x, y, style.radius, style.sides), 0.006, 0.024, 0.003), tint);
    pins.add(plate(ngon(x, y, style.radius * 0.55, style.sides), 0.022, 0.033, 0.002), tint);
    route(x, y - 0.018, x, lowerBus);
    firstPin = Math.min(firstPin, x);
  });

  // Holes feed the socket; pins feed the registration block.
  route(firstHole, upperBus, SOCKET_X, upperBus);
  route(SOCKET_X, upperBus, SOCKET_X, -0.15);
  route(firstPin, lowerBus, 0.082, lowerBus);
  route(0.082, lowerBus, 0.082, -0.2);
  route(0.165, -0.18, 0.335, -0.18);
  route(0.3, -0.18, 0.3, -0.15);
}

/** Metal shell, back tray, enamel plaque, fasteners and grip ribs. */
function addShell(steel: Batch, dark: Batch, enamel: Batch, code: PlanCode): void {
  const outer: Outline = [
    [-0.4, -0.315],
    // Keying notch in the lower edge.
    [0.17, -0.315],
    [0.18, -0.301],
    [0.24, -0.301],
    [0.25, -0.315],
    [0.4, -0.315],
    [0.435, -0.28],
    [0.435, 0.28],
    [0.4, 0.315],
    [-0.4, 0.315],
    [-0.435, 0.28],
    [-0.435, -0.28],
  ];
  steel.add(plate(outer, -0.036, 0.034, 0.01, [chamfered(0, 0, 0.77, 0.53, 0.05)]));

  const punched = PUNCH_SITES.filter((_, site) => code.punches[site] === true).map(([x, y]) =>
    ngon(x, y, 0.019, 14),
  );
  dark.add(plate(chamfered(0, 0, 0.8, 0.56, 0.05), -0.034, -0.012, 0, punched));
  enamel.add(plate(chamfered(0, 0, 0.79, 0.55, 0.05), -0.014, ENAMEL_FACE, 0, punched));

  for (const x of [-0.395, 0.395]) {
    for (const y of [-0.275, 0.275]) {
      dark.add(plate(ngon(x, y, 0.019, 16), 0.03, 0.044, 0.003, [ngon(x, y, 0.009, 6)]));
    }
  }
  for (let i = -3; i <= 3; i += 1) {
    dark.add(plate(rect(i * 0.018, 0.291, 0.008, 0.026), 0.03, 0.04, 0.002));
  }
}

/** Three stepped layers, side latches and contact fingers. */
function addSocket(steel: Batch, dark: Batch, brass: Batch): void {
  dark.add(
    plate(chamfered(SOCKET_X, SOCKET_Y, 0.47, 0.4, 0.04), 0.004, 0.03, 0.006, [
      chamfered(SOCKET_X, SOCKET_Y, 0.41, 0.34, 0.02),
    ]),
  );
  steel.add(
    plate(chamfered(SOCKET_X, SOCKET_Y, 0.435, 0.365, 0.03), 0.02, 0.04, 0.005, [
      chamfered(SOCKET_X, SOCKET_Y, 0.39, 0.32, 0.012),
    ]),
  );
  dark.add(plate(rect(SOCKET_X, SOCKET_Y, 0.42, 0.35), 0.005, SOCKET_FLOOR));
  for (const side of [-1, 1]) {
    steel.add(plate(rect(SOCKET_X + side * 0.224, SOCKET_Y, 0.018, 0.07), 0.024, 0.046, 0.003));
  }
  for (let i = -3; i <= 3; i += 1) {
    brass.add(plate(rect(SOCKET_X + i * 0.036, -0.121, 0.014, 0.017), 0.036, 0.0435, 0.002));
  }
}

function addWindow(steel: Batch, glass: Batch): void {
  steel.add(
    plate(chamfered(MOTIF_X, SOCKET_Y, 0.25, 0.39, 0.03), 0.006, 0.035, 0.005, [
      chamfered(MOTIF_X, SOCKET_Y, 0.226, 0.366, 0.022),
    ]),
  );
  glass.add(plate(chamfered(MOTIF_X, SOCKET_Y, 0.234, 0.374, 0.022), 0.026, 0.029));
}

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------

/**
 * Metalness stays moderate: the scene may have direct lights and no environment
 * map, in which case fully metallic surfaces would render almost black.
 */
function createMaterials() {
  return {
    steel: new MeshStandardMaterial({ color: 0xa3afbb, metalness: 0.6, roughness: 0.38 }),
    dark: new MeshStandardMaterial({ color: 0x3a444f, metalness: 0.5, roughness: 0.5 }),
    enamel: new MeshPhysicalMaterial({
      color: 0x10265c,
      metalness: 0,
      roughness: 0.34,
      clearcoat: 0.8,
      clearcoatRoughness: 0.2,
    }),
    brass: new MeshStandardMaterial({ color: 0xdba94a, metalness: 0.55, roughness: 0.32 }),
    traces: new MeshStandardMaterial({
      color: 0x1f8f8a,
      emissive: 0x0d5552,
      emissiveIntensity: 0.55,
      roughness: 0.6,
    }),
    relief: new MeshStandardMaterial({ color: 0xe4dfd0, metalness: 0.08, roughness: 0.55 }),
    accent: new MeshStandardMaterial({
      color: 0xb8642a,
      emissive: 0x7a3510,
      emissiveIntensity: 0.4,
      roughness: 0.45,
    }),
    pins: new MeshStandardMaterial({ vertexColors: true, metalness: 0.1, roughness: 0.4 }),
    glass: new MeshPhysicalMaterial({
      color: 0x6fb9cc,
      metalness: 0,
      roughness: 0.08,
      clearcoat: 1,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    }),
  };
}

/**
 * Builds one cassette. Each call returns a new group that exclusively owns its
 * geometries and materials, so the caller can dispose of them by traversal.
 *
 * @param index plan number, integer from 0 to 35 (RangeError otherwise)
 * @param tier  finite number, rounded and clamped to 0..5 registration stripes
 */
export function makePlanToken(index: number, tier: number, generator?: GeneratorKey): Group {
  const code = decodePlan(index, tier);

  const steel = new Batch();
  const dark = new Batch();
  const enamel = new Batch();
  const brass = new Batch();
  const traces = new Batch();
  const pins = new Batch();
  const glass = new Batch();
  const relief = new ReliefKit();

  addShell(steel, dark, enamel, code);
  addSocket(steel, dark, brass);
  addWindow(steel, glass);
  addMotif(brass, code.index);
  addCodeBars(brass, code.index);
  addStripes(brass, code);
  addPunchRow(brass, pins, traces, code);

  relief.block(0, 0, 0.35, GROUND, 0.13);
  if (generator) generators[generator](relief);
  else SCULPTORS[code.family](relief, ...code.options);

  const materials = createMaterials();
  const card = new Group();
  card.name = 'plan-token-card';
  card.rotation.x = -TILT_BACK;
  card.add(
    steel.toMesh('housing', materials.steel),
    dark.toMesh('socket', materials.dark),
    enamel.toMesh('enamel', materials.enamel),
    brass.toMesh('brass', materials.brass),
    traces.toMesh('traces', materials.traces),
    ...relief.meshes(materials.relief, materials.accent),
    pins.toMesh('pins', materials.pins),
    glass.toMesh('glass', materials.glass),
  );

  const root = new Group();
  root.name = 'plan-token';
  root.userData['planToken'] = code;
  root.add(card);
  return root;
}
