/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/**
 * Precision service fixture for a stored ground vehicle.
 *
 * Every dimension below is expressed for a vehicle of length 1 and is scaled by
 * `span` once, on the inner group. The vehicle rests on y = 0, faces +X and is
 * 0.7 wide, so the volume |x| < 0.5, |z| < 0.35, y > 0 always stays empty.
 *
 * `animate` is a pure function of its arguments: nothing is accumulated between
 * calls, so any sampled instant can be replayed in any order.
 */
import {
  AdditiveBlending,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DataTexture,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  RGBAFormat,
  TubeGeometry,
  UnsignedByteType,
  Vector3,
} from 'three';
import type { Material } from 'three';

export type ServiceTrackState = 'available' | 'packing' | 'sealed' | 'lost';

export interface ServiceTrack {
  /** Left at identity: position, rotation and scale belong to the caller. */
  readonly root: Group;
  /** Poses the fixture for one instant. Does nothing after `dispose`. */
  animate(timeSeconds: number, progress: number, state: ServiceTrackState, reduced: boolean): void;
  /** Frees every GPU resource and empties `root`. Safe to call repeatedly. */
  dispose(): void;
}

type V2 = readonly [number, number];
type V3 = readonly [number, number, number];

const TAU = Math.PI * 2;
const QUARTER = Math.PI / 2;
const SIGNS = [-1, 1] as const;

const MIN_SPAN = 1e-3;
const MAX_SPAN = 1e5;

// --- Layout, in vehicle lengths -------------------------------------------

/** Top surface of the brushed deck. */
const DECK = -0.034;
const PANEL_THICKNESS = 0.014;
const TRAY_TOP = -0.158;

const ROLLER_RADIUS = 0.06;
const AXLE_Y = -ROLLER_RADIUS;
const AXLE_X = 0.255;
const ROLLER_BODY = 0.332;

const GEAR_MODULE = 0.0085;
const WHEEL_TEETH = 20;
const PINION_TEETH = 10;
const GEAR_PLANE = 0.392;
const GEAR_WIDTH = 0.03;

const HINGE_X = 0.54;
const HINGE_Y = DECK + 0.012;

/** Centre line of the inspection rail: a rounded rectangle. */
const RAIL_X = 0.665;
const RAIL_Z = 0.475;
const RAIL_CORNER = 0.12;
const RAIL_STRAIGHT_X = RAIL_X - RAIL_CORNER;
const RAIL_STRAIGHT_Z = RAIL_Z - RAIL_CORNER;
const RAIL_ARC = QUARTER * RAIL_CORNER;
const RAIL_LENGTH = 4 * (RAIL_STRAIGHT_X + RAIL_STRAIGHT_Z + RAIL_ARC);

/** Corner centres in travel order, each with the straight run that follows. */
const RAIL_CORNERS: readonly { x: number; z: number; run: number }[] = [
  { x: -RAIL_STRAIGHT_X, z: RAIL_STRAIGHT_Z, run: 2 * RAIL_STRAIGHT_X },
  { x: RAIL_STRAIGHT_X, z: RAIL_STRAIGHT_Z, run: 2 * RAIL_STRAIGHT_Z },
  { x: RAIL_STRAIGHT_X, z: -RAIL_STRAIGHT_Z, run: 2 * RAIL_STRAIGHT_X },
  { x: -RAIL_STRAIGHT_X, z: -RAIL_STRAIGHT_Z, run: RAIL_STRAIGHT_Z },
];

const HEAD_PARKED_Y = 0.031;
const HEAD_LIFT = 0.026;

/** All periodic effects divide this period, so wrapping time is seamless. */
const TIME_PERIOD = 8;

// --- Small numeric helpers -------------------------------------------------

function at<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new RangeError(`Index ${index} is out of range`);
  return item;
}

function clamp01(value: number): number {
  return Number.isNaN(value) ? 0 : Math.min(1, Math.max(0, value));
}

/** Quintic ease with exact 0 and 1 outside the interval. */
function ease(value: number, start: number, end: number): number {
  const t = clamp01((value - start) / (end - start));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function wrapTime(seconds: number): number {
  if (!Number.isFinite(seconds)) return 0;
  return ((seconds % TIME_PERIOD) + TIME_PERIOD) % TIME_PERIOD;
}

function breathe(time: number, period: number): number {
  return 0.5 - 0.5 * Math.cos((TAU * time) / period);
}

/** Seeded generator (mulberry32). Fractional seeds remain distinct. */
function makeRandom(seed: number): () => number {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, Number.isFinite(seed) ? seed : 0);
  let state = (view.getUint32(0) ^ Math.imul(view.getUint32(4) + 1, 0x9e3779b1)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

// --- Geometry assembly -----------------------------------------------------

function faceNormal(a: V3, b: V3, c: V3): V3 | null {
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const uz = b[2] - a[2];
  const vx = c[0] - a[0];
  const vy = c[1] - a[1];
  const vz = c[2] - a[2];
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  const length = Math.hypot(nx, ny, nz);
  return length < 1e-12 ? null : [nx / length, ny / length, nz / length];
}

function placed(x: number, y: number, z: number, rotation?: Matrix4): Matrix4 {
  const matrix = new Matrix4().makeTranslation(x, y, z);
  return rotation ? matrix.multiply(rotation) : matrix;
}

/** Rotations turning the +Z axis of a turned part towards another axis. */
const towardsY = (): Matrix4 => new Matrix4().makeRotationX(-QUARTER);
const towardsX = (sign: number): Matrix4 => new Matrix4().makeRotationY(sign * QUARTER);

/**
 * Accumulates the triangles of one draw call. Frames must be rigid motions so
 * that windings and normals survive them.
 */
class PartBuilder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly uvs: number[] = [];
  private readonly point = new Vector3();
  private readonly normal = new Vector3();
  private frame: Matrix4 | null = null;

  within(frame: Matrix4, draw: () => void): void {
    const previous = this.frame;
    this.frame = previous ? previous.clone().multiply(frame) : frame;
    draw();
    this.frame = previous;
  }

  shaded(a: V3, b: V3, c: V3, na: V3, nb: V3, nc: V3): void {
    if (!faceNormal(a, b, c)) return;
    this.vertex(a, na);
    this.vertex(b, nb);
    this.vertex(c, nc);
  }

  face(a: V3, b: V3, c: V3): void {
    const n = faceNormal(a, b, c);
    if (!n) return;
    this.vertex(a, n);
    this.vertex(b, n);
    this.vertex(c, n);
  }

  quad(a: V3, b: V3, c: V3, d: V3): void {
    this.face(a, b, c);
    this.face(a, c, d);
  }

  /** Quad wound so that it faces away from an interior point. */
  outwardQuad(inside: V3, a: V3, b: V3, c: V3, d: V3): void {
    if (this.facesAway(inside, a, b, c)) this.quad(a, b, c, d);
    else this.quad(d, c, b, a);
  }

  outwardFace(inside: V3, a: V3, b: V3, c: V3): void {
    if (this.facesAway(inside, a, b, c)) this.face(a, b, c);
    else this.face(c, b, a);
  }

  /** Box with every edge and corner chamfered. */
  box(centre: V3, size: V3, bevel: number): void {
    const hx = size[0] / 2;
    const hy = size[1] / 2;
    const hz = size[2] / 2;
    const cut = Math.min(bevel, 0.45 * Math.min(hx, hy, hz));
    const p = (axis: 0 | 1 | 2, sx: number, sy: number, sz: number): V3 => [
      centre[0] + sx * (axis === 0 ? hx : hx - cut),
      centre[1] + sy * (axis === 1 ? hy : hy - cut),
      centre[2] + sz * (axis === 2 ? hz : hz - cut),
    ];
    for (const s of SIGNS) {
      this.outwardQuad(centre, p(0, s, -1, -1), p(0, s, 1, -1), p(0, s, 1, 1), p(0, s, -1, 1));
      this.outwardQuad(centre, p(1, -1, s, -1), p(1, 1, s, -1), p(1, 1, s, 1), p(1, -1, s, 1));
      this.outwardQuad(centre, p(2, -1, -1, s), p(2, 1, -1, s), p(2, 1, 1, s), p(2, -1, 1, s));
      for (const t of SIGNS) {
        this.outwardQuad(centre, p(0, s, t, -1), p(0, s, t, 1), p(1, s, t, 1), p(1, s, t, -1));
        this.outwardQuad(centre, p(1, -1, s, t), p(1, 1, s, t), p(2, 1, s, t), p(2, -1, s, t));
        this.outwardQuad(centre, p(0, s, -1, t), p(0, s, 1, t), p(2, s, 1, t), p(2, s, -1, t));
        for (const u of SIGNS) {
          this.outwardFace(centre, p(0, s, t, u), p(1, s, t, u), p(2, s, t, u));
        }
      }
    }
  }

  /** Small upright block standing on `base`; its hidden underside is omitted. */
  slab(base: V3, size: V3): void {
    const hx = size[0] / 2;
    const hz = size[2] / 2;
    const [x, y, z] = base;
    const top = y + size[1];
    const inside: V3 = [x, y + size[1] / 2, z];
    const p = (sx: number, height: number, sz: number): V3 => [x + sx * hx, height, z + sz * hz];
    this.outwardQuad(inside, p(-1, top, -1), p(1, top, -1), p(1, top, 1), p(-1, top, 1));
    for (const s of SIGNS) {
      this.outwardQuad(inside, p(s, y, -1), p(s, top, -1), p(s, top, 1), p(s, y, 1));
      this.outwardQuad(inside, p(-1, y, s), p(-1, top, s), p(1, top, s), p(1, y, s));
    }
  }

  /**
   * Skins consecutive rings of equal size. Ring points run counter-clockwise
   * around +Z; the sequence goes out over the back, forward, then in over the
   * front so that faces point outwards.
   */
  loft(rings: readonly (readonly V3[])[]): void {
    for (let j = 1; j < rings.length; j += 1) {
      const near = at(rings, j - 1);
      const far = at(rings, j);
      for (let i = 0; i < near.length; i += 1) {
        const next = (i + 1) % near.length;
        this.quad(at(near, i), at(near, next), at(far, next), at(far, i));
      }
    }
  }

  /** Lathe-turned part around +Z, smooth around and crisp along its profile. */
  turned(profile: readonly V2[], segments: number): void {
    for (let j = 1; j < profile.length; j += 1) {
      const [r0, z0] = at(profile, j - 1);
      const [r1, z1] = at(profile, j);
      const length = Math.hypot(r1 - r0, z1 - z0);
      if (length === 0) continue;
      const radial = (z1 - z0) / length;
      const axial = (r0 - r1) / length;
      for (let i = 0; i < segments; i += 1) {
        const a0 = (TAU * i) / segments;
        const a1 = (TAU * ((i + 1) % segments)) / segments;
        const c0 = Math.cos(a0);
        const s0 = Math.sin(a0);
        const c1 = Math.cos(a1);
        const s1 = Math.sin(a1);
        const n0: V3 = [radial * c0, radial * s0, axial];
        const n1: V3 = [radial * c1, radial * s1, axial];
        const a: V3 = [r0 * c0, r0 * s0, z0];
        const b: V3 = [r0 * c1, r0 * s1, z0];
        const c: V3 = [r1 * c1, r1 * s1, z1];
        const d: V3 = [r1 * c0, r1 * s0, z1];
        this.shaded(a, b, c, n0, n1, n1);
        this.shaded(a, c, d, n0, n1, n0);
      }
    }
  }

  /** Extrudes a convex counter-clockwise profile along Z with softened ends. */
  prism(profile: readonly V2[], z0: number, z1: number, bevel: number): void {
    let cx = 0;
    let cy = 0;
    for (const [x, y] of profile) {
      cx += x / profile.length;
      cy += y / profile.length;
    }
    const full = (z: number): V3[] => profile.map(([x, y]) => [x, y, z] as const);
    const inset = (z: number): V3[] =>
      profile.map(([x, y]) => {
        const keep = 1 - Math.min(0.5, bevel / Math.hypot(x - cx, y - cy));
        return [cx + (x - cx) * keep, cy + (y - cy) * keep, z] as const;
      });
    const centre = (z: number): V3[] => profile.map(() => [cx, cy, z] as const);
    this.loft([
      centre(z0),
      inset(z0),
      full(z0 + bevel),
      full(z1 - bevel),
      inset(z1),
      centre(z1),
    ]);
  }

  /** Copies and releases a temporary three.js geometry. */
  absorb(source: BufferGeometry): void {
    const flat = source.index ? source.toNonIndexed() : source;
    const p = flat.getAttribute('position');
    const n = flat.getAttribute('normal');
    for (let i = 0; i < p.count; i += 1) {
      this.vertex([p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)]);
    }
    if (flat !== source) flat.dispose();
    source.dispose();
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }

  private facesAway(inside: V3, a: V3, b: V3, c: V3): boolean {
    const n = faceNormal(a, b, c);
    if (!n) return true;
    return (
      n[0] * (a[0] - inside[0]) + n[1] * (a[1] - inside[1]) + n[2] * (a[2] - inside[2]) >= 0
    );
  }

  private vertex(p: V3, n: V3): void {
    this.point.set(p[0], p[1], p[2]);
    this.normal.set(n[0], n[1], n[2]);
    if (this.frame) {
      this.point.applyMatrix4(this.frame);
      this.normal.transformDirection(this.frame);
    }
    const { x, y, z } = this.point;
    this.positions.push(x, y, z);
    this.normals.push(this.normal.x, this.normal.y, this.normal.z);

    // Planar mapping by dominant axis keeps the brushing along X on the deck.
    const ax = Math.abs(this.normal.x);
    const ay = Math.abs(this.normal.y);
    const az = Math.abs(this.normal.z);
    const density = 2.5;
    if (ay >= ax && ay >= az) this.uvs.push(x * density, z * density);
    else if (ax >= az) this.uvs.push(z * density, y * density);
    else this.uvs.push(x * density, y * density);
  }
}

function build(draw: (part: PartBuilder) => void): BufferGeometry {
  const part = new PartBuilder();
  draw(part);
  return part.build();
}

// --- Rotating parts --------------------------------------------------------

function gearGeometry(teeth: number, rim: number, hub: number, bore: number): BufferGeometry {
  const pitchRadius = (GEAR_MODULE * teeth) / 2;
  const tip = pitchRadius + 0.9 * GEAR_MODULE;
  const root = pitchRadius - 1.15 * GEAR_MODULE;
  const pitch = TAU / teeth;
  const chamfer = 0.0022;
  // Half a tooth flank, as [fraction of the pitch, radius].
  const flank: readonly V2[] = [
    [0.32, root],
    [0.235, pitchRadius],
    [0.13, tip],
  ];
  const outline: readonly V2[] = [
    ...flank.map(([f, r]) => [-f, r] as const),
    ...[...flank].reverse(),
  ];

  const toothed = (z: number, inset: number): V3[] => {
    const ring: V3[] = [];
    for (let tooth = 0; tooth < teeth; tooth += 1) {
      for (const [fraction, r] of outline) {
        const radius = r === pitchRadius ? r : r - inset;
        const angle = (tooth + fraction) * pitch - (Math.sign(fraction) * inset) / r;
        ring.push([radius * Math.cos(angle), radius * Math.sin(angle), z]);
      }
    }
    return ring;
  };
  const round = (radius: number, z: number): V3[] => {
    const ring: V3[] = [];
    for (let tooth = 0; tooth < teeth; tooth += 1) {
      for (const [fraction] of outline) {
        const angle = (tooth + fraction) * pitch;
        ring.push([radius * Math.cos(angle), radius * Math.sin(angle), z]);
      }
    }
    return ring;
  };

  const half = GEAR_WIDTH / 2;
  const web = half - 0.01;
  const boss = half + 0.004;
  return build((part) => {
    part.within(placed(0, 0, GEAR_PLANE), () => {
      part.loft([
        round(bore, -half),
        toothed(-half, chamfer),
        toothed(-half + chamfer, 0),
        toothed(half - chamfer, 0),
        toothed(half, chamfer),
        round(rim, half),
        round(rim, web),
        round(hub, web),
        round(hub, boss),
        round(bore, boss),
      ]);
      if (teeth !== WHEEL_TEETH) return;
      // Raised spokes make the rotation legible even at thumbnail size.
      for (let spoke = 0; spoke < 5; spoke += 1) {
        part.within(new Matrix4().makeRotationZ((TAU * spoke) / 5), () => {
          part.box([(rim + hub) / 2, 0, web + 0.003], [rim - hub + 0.006, 0.01, 0.008], 0.002);
        });
      }
    });
  });
}

function rollerGeometry(): BufferGeometry {
  const flutes = 14;
  const fractions = [0, 0.26, 0.52, 0.78, 0.89];
  const landCells = 3;
  const cells = flutes * fractions.length;
  const stations = 8;
  const pitch = TAU / flutes;

  // Herringbone: the twist mirrors around the middle so side thrust cancels.
  const angleAt = (cell: number, z: number): number =>
    (Math.floor(cell / fractions.length) + at(fractions, cell % fractions.length)) * pitch +
    (pitch * Math.abs(z)) / ROLLER_BODY;
  const ring = (z: number, plain?: number): V3[] => {
    const points: V3[] = [];
    for (let cell = 0; cell < cells; cell += 1) {
      const groove = cell % fractions.length === fractions.length - 1;
      const radius = plain ?? (groove ? ROLLER_RADIUS - 0.005 : ROLLER_RADIUS);
      const angle = angleAt(cell, z);
      points.push([radius * Math.cos(angle), radius * Math.sin(angle), z]);
    }
    return points;
  };
  const radial = (p: V3): V3 => {
    const length = Math.hypot(p[0], p[1]);
    return [p[0] / length, p[1] / length, 0];
  };

  return build((part) => {
    for (let station = 0; station < stations; station += 1) {
      const near = ring(-ROLLER_BODY + (2 * ROLLER_BODY * station) / stations);
      const far = ring(-ROLLER_BODY + (2 * ROLLER_BODY * (station + 1)) / stations);
      for (let cell = 0; cell < cells; cell += 1) {
        const next = (cell + 1) % cells;
        const a = at(near, cell);
        const b = at(near, next);
        const c = at(far, next);
        const d = at(far, cell);
        if (cell % fractions.length < landCells) {
          part.shaded(a, b, c, radial(a), radial(b), radial(c));
          part.shaded(a, c, d, radial(a), radial(c), radial(d));
        } else {
          part.quad(a, b, c, d);
        }
      }
    }
    const core = ROLLER_RADIUS * 0.9;
    part.loft([ring(-ROLLER_BODY, core), ring(-ROLLER_BODY)]);
    part.loft([ring(ROLLER_BODY), ring(ROLLER_BODY, core)]);

    const collar = ROLLER_RADIUS * 0.97;
    const shoulder = ROLLER_RADIUS - 0.006;
    part.turned(
      [
        [0, -0.38],
        [0.018, -0.38],
        [0.018, -0.35],
        [shoulder, -0.35],
        [collar, -0.344],
        [collar, -0.328],
      ],
      24,
    );
    part.turned(
      [
        [collar, 0.328],
        [collar, 0.344],
        [shoulder, 0.35],
        [0.018, 0.35],
        [0.018, 0.42],
        [0.015, 0.423],
        [0, 0.423],
      ],
      24,
    );
  });
}

// --- Inspection rail -------------------------------------------------------

interface RailPose {
  readonly x: number;
  readonly z: number;
  /** Local +X follows the travel, local -Z looks at the vehicle. */
  readonly yaw: number;
}

/** Pose after a fraction of the loop; 0 is the dock, behind the vehicle. */
function railPose(fraction: number): RailPose {
  let remaining = fraction * RAIL_LENGTH;
  if (remaining <= RAIL_STRAIGHT_Z) return { x: -RAIL_X, z: remaining, yaw: -QUARTER };
  remaining -= RAIL_STRAIGHT_Z;

  let heading = -QUARTER;
  let pose: RailPose = { x: -RAIL_X, z: 0, yaw: -QUARTER };
  for (const corner of RAIL_CORNERS) {
    const turning = Math.min(remaining, RAIL_ARC);
    const yaw = heading + turning / RAIL_CORNER;
    remaining -= turning;
    const run = Math.min(remaining, corner.run);
    remaining -= run;
    pose = {
      x: corner.x + RAIL_CORNER * Math.sin(yaw) + run * Math.cos(yaw),
      z: corner.z + RAIL_CORNER * Math.cos(yaw) - run * Math.sin(yaw),
      yaw,
    };
    if (remaining <= 0) break;
    heading += QUARTER;
  }
  return pose;
}

function drawRail(part: PartBuilder): void {
  const steps = 8;
  const profile: readonly V2[] = [
    [-0.007, 0],
    [-0.007, 0.008],
    [-0.004, 0.012],
    [0.004, 0.012],
    [0.007, 0.008],
    [0.007, 0],
  ];
  const sections: { ring: V3[]; centre: V3 }[] = [];
  RAIL_CORNERS.forEach((corner, index) => {
    for (let step = 0; step <= steps; step += 1) {
      const yaw = -QUARTER + (index + step / steps) * QUARTER;
      const point = (offset: number, height: number): V3 => [
        corner.x + (RAIL_CORNER + offset) * Math.sin(yaw),
        DECK + height,
        corner.z + (RAIL_CORNER + offset) * Math.cos(yaw),
      ];
      sections.push({
        ring: profile.map(([offset, height]) => point(offset, height)),
        centre: point(0, 0.005),
      });
    }
  });
  sections.forEach((section, index) => {
    const next = at(sections, (index + 1) % sections.length);
    const inside: V3 = [
      (section.centre[0] + next.centre[0]) / 2,
      section.centre[1],
      (section.centre[2] + next.centre[2]) / 2,
    ];
    for (let k = 1; k < profile.length; k += 1) {
      part.outwardQuad(
        inside,
        at(section.ring, k - 1),
        at(section.ring, k),
        at(next.ring, k),
        at(next.ring, k - 1),
      );
    }
  });
}

// --- Static parts ----------------------------------------------------------

function panelGeometry(): BufferGeometry {
  return build((part) => {
    const panel = (x0: number, x1: number, z0: number, z1: number): void => {
      part.box(
        [(x0 + x1) / 2, DECK - PANEL_THICKNESS / 2, (z0 + z1) / 2],
        [Math.abs(x1 - x0), PANEL_THICKNESS, z1 - z0],
        0.003,
      );
    };
    panel(-0.183, 0.183, -0.38, 0.354);
    for (const s of SIGNS) {
      panel(s * 0.327, s * 0.56, -0.38, 0.354);
      panel(s * 0.371, s * 0.56, 0.358, 0.425);
      panel(s * 0.564, s * 0.716, -0.526, -0.16);
      panel(s * 0.564, s * 0.716, 0.16, 0.526);
      // Lips on either side of the vernier recess.
      panel(s * 0.564, s * 0.572, -0.156, 0.156);
      panel(s * 0.632, s * 0.716, -0.156, 0.156);
    }
    for (const [x0, x1] of [
      [-0.56, -0.189],
      [-0.185, 0.185],
      [0.189, 0.56],
    ] as const) {
      panel(x0, x1, -0.526, -0.384);
      panel(x0, x1, 0.429, 0.526);
    }
  });
}

function chassisGeometry(): BufferGeometry {
  return build((part) => {
    part.box([0, TRAY_TOP - 0.0085, 0], [1.42, 0.017, 1.04], 0.004);
    for (const s of SIGNS) {
      part.box([s * 0.708, -0.1115, 0], [0.022, 0.125, 1.058], 0.004);
      part.box([0, -0.1115, s * 0.518], [1.394, 0.125, 0.022], 0.004);
      part.box([s * 0.34, -0.1, 0], [0.014, 0.104, 0.69], 0.002);
      part.box([s * 0.187, -0.1, 0], [0.014, 0.104, 0.69], 0.002);
      // Lamp bezels.
      part.box([0, -0.105, s * 0.53], [0.66, 0.038, 0.008], 0.002);
      part.box([s * 0.72, -0.105, 0], [0.008, 0.038, 0.34], 0.002);
      // Floor of the vernier recess.
      part.box([s * 0.602, DECK - 0.013, 0], [0.062, 0.01, 0.314], 0.001);
    }
    for (const x of [-0.62, 0, 0.62]) {
      for (const s of SIGNS) {
        part.within(placed(x, 0, s * 0.44, towardsY()), () => {
          part.turned(
            [
              [0, -0.19],
              [0.03, -0.19],
              [0.03, -0.181],
              [0.018, -0.174],
            ],
            12,
          );
        });
      }
    }
  });
}

function steelGeometry(hose: readonly Vector3[]): BufferGeometry {
  return build((part) => {
    drawRail(part);

    // Bearings of the two rollers, then the posts and pins of the idlers.
    for (const s of SIGNS) {
      part.box([s * AXLE_X, -0.093, 0.363], [0.07, 0.13, 0.012], 0.003);
      part.box([s * AXLE_X, -0.093, -0.365], [0.07, 0.13, 0.012], 0.003);
    }
    for (const [x, radius] of [
      [-AXLE_X / 2, 0.01],
      [0, 0.018],
      [AXLE_X / 2, 0.01],
    ] as const) {
      part.box([x, -0.1005, 0.363], [0.04, 0.115, 0.012], 0.003);
      part.within(placed(x, AXLE_Y, 0), () => {
        part.turned(
          [
            [radius, 0.357],
            [radius, 0.414],
            [0, 0.414],
          ],
          16,
        );
      });
    }

    // Pillow blocks carrying the chock shafts.
    for (const s of SIGNS) {
      for (const z of [-0.312, -0.145, 0.145, 0.312]) {
        part.box([s * HINGE_X, DECK + 0.011, z], [0.024, 0.022, 0.012], 0.003);
      }
    }

    const screw = (x: number, z: number): void => {
      part.within(placed(x, DECK, z, towardsY()), () => {
        part.turned(
          [
            [0.0065, 0],
            [0.006, 0.0025],
            [0, 0.0025],
          ],
          8,
        );
      });
    };
    for (const s of SIGNS) {
      for (const t of SIGNS) {
        for (const x of [0.17, 0.205, 0.54]) screw(s * x, t * 0.514);
        for (const z of [0.17, 0.4]) screw(s * 0.706, t * z);
      }
      for (const z of [-0.368, 0.342]) {
        for (const x of [0.172, 0.338, 0.5]) screw(s * x, z);
      }
      // Bulkhead receiving each hose union.
      part.box([s * 0.538, DECK + 0.016, -0.414], [0.014, 0.032, 0.034], 0.003);
    }
    for (const fraction of [0.25, 0.5, 0.75]) {
      const point = at(hose, Math.round(fraction * (hose.length - 1)));
      part.box([point.x, DECK + 0.014, point.z], [0.014, 0.028, 0.024], 0.003);
    }
    // Docking contact beside the parked inspection slide.
    part.box([-0.706, DECK + 0.015, 0], [0.013, 0.03, 0.06], 0.003);
  });
}

function hosePoints(random: () => number): Vector3[] {
  const count = 36;
  const phase = random() * TAU;
  const points: Vector3[] = [];
  for (let i = 0; i <= count; i += 1) {
    const t = i / count;
    // The swing fades out near both unions, where the hose must enter straight.
    const swing = 0.016 * Math.min(1, 8 * Math.min(t, 1 - t));
    points.push(
      new Vector3(
        -0.505 + 1.01 * t,
        DECK + 0.0155,
        -0.414 - swing * Math.sin(TAU * 4.5 * t + phase),
      ),
    );
  }
  return points;
}

function brassGeometry(cursorOffset: number): BufferGeometry {
  return build((part) => {
    for (const s of SIGNS) {
      part.within(placed(s * 0.505, DECK + 0.0155, -0.414, towardsX(s)), () => {
        part.turned(
          [
            [0, -0.016],
            [0.013, -0.016],
            [0.013, -0.004],
            [0.0105, -0.002],
            [0.0105, 0.012],
            [0.015, 0.014],
            [0.015, 0.026],
            [0, 0.026],
          ],
          12,
        );
      });
      part.box([s * 0.589, DECK - 0.005, s * cursorOffset], [0.022, 0.006, 0.165], 0.0015);
    }
  });
}

/** Dark elastomer: hose, foot pads and the graduations of the brass cursors. */
function rubberGeometry(hose: readonly Vector3[], cursorOffset: number): BufferGeometry {
  return build((part) => {
    part.absorb(new TubeGeometry(new CatmullRomCurve3([...hose]), 96, 0.009, 8, false));
    for (const s of SIGNS) {
      for (const t of SIGNS) {
        part.box([s * 0.095, -0.022, t * 0.2], [0.165, 0.024, 0.115], 0.004);
      }
      // Ten vernier divisions span nine divisions of the main scale.
      for (let tick = -5; tick <= 5; tick += 1) {
        const length = tick === 0 ? 0.018 : 0.012;
        part.slab(
          [s * (0.599 - length / 2), DECK - 0.002, s * cursorOffset + tick * 0.0144],
          [length, 0.001, 0.0036],
        );
      }
    }
  });
}

/** Pale inlays: the main scales and the sole pattern of the foot pads. */
function markingGeometry(): BufferGeometry {
  // Heel to toe, as [position along the foot, half width].
  const sole: readonly V2[] = [
    [-0.058, 0.026],
    [-0.038, 0.03],
    [-0.01, 0.02],
    [0.014, 0.034],
    [0.036, 0.038],
    [0.057, 0.029],
  ];
  return build((part) => {
    for (const s of SIGNS) {
      for (let tick = -9; tick <= 9; tick += 1) {
        const length = tick % 5 === 0 ? 0.026 : 0.016;
        part.slab([s * (0.603 + length / 2), DECK - 0.008, tick * 0.016], [length, 0.0015, 0.004]);
      }
      for (const t of SIGNS) {
        for (const [along, halfWidth] of sole) {
          for (const side of SIGNS) {
            const frame = placed(
              s * 0.095 + along,
              0,
              t * 0.2 + (side * halfWidth) / 2,
              new Matrix4().makeRotationY(side * 0.32),
            );
            part.within(frame, () => {
              part.slab([0, -0.01, 0], [0.011, 0.0085, halfWidth * 0.92]);
            });
          }
        }
      }
    }
  });
}

// --- Moving accessories ----------------------------------------------------

/** Chock pair in its raised pose, hinge at the origin, vehicle towards -X. */
function chockGeometry(): BufferGeometry {
  const profile: readonly V2[] = [
    [-0.03, -0.006],
    [0.009, -0.006],
    [0.009, 0.06],
    [0, 0.082],
    [-0.014, 0.082],
    [-0.03, 0.045],
  ];
  return build((part) => {
    part.prism(profile, -0.3, -0.16, 0.004);
    part.prism(profile, 0.16, 0.3, 0.004);
    part.turned(
      [
        [0, -0.325],
        [0.007, -0.325],
        [0.007, 0.325],
        [0, 0.325],
      ],
      12,
    );
  });
}

function chockPadGeometry(): BufferGeometry {
  return build((part) => {
    for (const s of SIGNS) part.box([-0.031, 0.021, s * 0.23], [0.006, 0.04, 0.12], 0.0015);
  });
}

function carriageGeometry(): BufferGeometry {
  return build((part) => {
    part.box([0, -0.002, 0], [0.07, 0.036, 0.056], 0.005);
    for (const s of SIGNS) {
      for (const t of SIGNS) {
        // Guide wheels pinching the rail from both sides.
        part.within(placed(s * 0.018, 0, t * 0.0145, towardsY()), () => {
          part.turned(
            [
              [0, DECK + 0.003],
              [0.006, DECK + 0.003],
              [0.006, -0.018],
            ],
            10,
          );
        });
      }
    }
  });
}

function headGeometry(): BufferGeometry {
  return build((part) => {
    part.box([0, 0, 0], [0.052, 0.028, 0.036], 0.004);
    for (const s of SIGNS) {
      // Guide rods sliding inside the carriage.
      part.within(placed(s * 0.017, 0, 0, towardsY()), () => {
        part.turned(
          [
            [0, -0.046],
            [0.004, -0.046],
            [0.004, -0.012],
          ],
          8,
        );
      });
    }
    part.within(placed(0, 0, -0.018, new Matrix4().makeRotationY(Math.PI)), () => {
      part.turned(
        [
          [0.0135, 0],
          [0.0135, 0.006],
          [0.0105, 0.006],
          [0.0105, 0],
        ],
        16,
      );
    });
  });
}

function lensGeometry(): BufferGeometry {
  return build((part) => {
    part.within(placed(0, 0, -0.018, new Matrix4().makeRotationY(Math.PI)), () => {
      part.turned(
        [
          [0.0105, 0],
          [0.009, 0.0035],
          [0.005, 0.005],
          [0, 0.0055],
        ],
        16,
      );
    });
    // Status bar readable from above.
    part.box([0, 0.0148, 0], [0.036, 0.0044, 0.012], 0.001);
  });
}

function beamGeometry(): BufferGeometry {
  const apex: V3 = [0, HEAD_PARKED_Y + HEAD_LIFT, -0.0235];
  const floor = DECK + 0.003;
  const corners: readonly V3[] = [
    [-0.016, floor, -0.04],
    [0.016, floor, -0.04],
    [0.016, floor, -0.105],
    [-0.016, floor, -0.105],
  ];
  const inside: V3 = [0, 0, -0.06];
  return build((part) => {
    corners.forEach((corner, index) => {
      part.outwardFace(inside, apex, corner, at(corners, (index + 1) % corners.length));
    });
  });
}

function lampGeometry(): BufferGeometry {
  return build((part) => {
    part.turned(
      [
        [0.0105, 0],
        [0.009, 0.005],
        [0.0055, 0.008],
        [0, 0.0095],
      ],
      8,
    );
  });
}

// --- Lamps -----------------------------------------------------------------

interface Lamp {
  /** Rank from the left, as seen by a visitor facing that side. */
  readonly rank: number;
  readonly count: number;
  readonly matrix: Matrix4;
}

function lampLayout(): Lamp[] {
  const sides = [
    { yaw: 0, count: 8, distance: 0.534 },
    { yaw: Math.PI, count: 8, distance: 0.534 },
    { yaw: QUARTER, count: 4, distance: 0.724 },
    { yaw: -QUARTER, count: 4, distance: 0.724 },
  ] as const;
  const lamps: Lamp[] = [];
  for (const { yaw, count, distance } of sides) {
    const turn = new Matrix4().makeRotationY(yaw);
    for (let rank = 0; rank < count; rank += 1) {
      const offset = (rank - (count - 1) / 2) * 0.08;
      const matrix = turn.clone().multiply(placed(offset, -0.105, distance));
      lamps.push({ rank, count, matrix });
    }
  }
  return lamps;
}

const LAMP_COLOURS: Readonly<Record<ServiceTrackState, number>> = {
  available: 0x4fe0a0,
  packing: 0xffb347,
  sealed: 0x9fd0ff,
  lost: 0xff5a45,
};
const LAMP_OFF = 0x14181a;

/**
 * Lamp brightness. States differ by pattern as well as colour, and the fastest
 * pulse is 0.5 Hz, far below any photosensitivity threshold.
 */
function lampLevel(
  lamp: Lamp,
  time: number,
  progress: number,
  state: ServiceTrackState,
  reduced: boolean,
): number {
  const { rank, count } = lamp;
  switch (state) {
    case 'available':
      if (rank % 2 === 1) return 0;
      return reduced ? 0.9 : 0.8 + 0.2 * breathe(time, 4);
    case 'packing': {
      if (progress >= (rank + 0.5) / count) return 1;
      const leading = rank === 0 || progress >= (rank - 0.5) / count;
      if (!leading) return 0;
      return reduced ? 0.12 : 0.12 + 0.68 * breathe(time, 2);
    }
    case 'sealed':
      return 1;
    case 'lost':
      return rank === 0 || rank === count - 1 ? 1 : 0;
  }
}

// --- Choreography ----------------------------------------------------------

interface Pose {
  /** 0 folded flat on the deck, 1 raised against the vehicle. */
  readonly chock: number;
  /** Fraction of the rail loop, always in [0, 1). */
  readonly travel: number;
  /** 0 head docked, 1 head raised for the scan. */
  readonly lift: number;
}

const OPEN_POSE: Pose = { chock: 0, travel: 0, lift: 0 };
const CLOSED_POSE: Pose = { chock: 1, travel: 0, lift: 0 };

/**
 * Packing order: raise the head, scan while the rollers index one full turn,
 * dock, and only then raise the chocks against the stationary vehicle.
 */
function poseFor(state: ServiceTrackState, progress: number, reduced: boolean): Pose {
  if (state === 'sealed') return CLOSED_POSE;
  if (state !== 'packing') return OPEN_POSE;
  if (reduced) return progress >= 0.97 ? CLOSED_POSE : OPEN_POSE;
  const travel = ease(progress, 0.12, 0.72);
  return {
    chock: ease(progress, 0.8, 0.97),
    // A completed loop is the dock itself, so it returns to exactly zero.
    travel: travel >= 1 ? 0 : travel,
    lift: ease(progress, 0.02, 0.12) * (1 - ease(progress, 0.72, 0.8)),
  };
}

// --- Materials -------------------------------------------------------------

/** Tiny generated map of streaks along U; it carries both albedo and roughness. */
function brushedTexture(random: () => number): DataTexture {
  const width = 64;
  const height = 256;
  const data = new Uint8Array(width * height * 4);
  let band = random();
  for (let y = 0; y < height; y += 1) {
    if (y % 8 === 0) band = random();
    const line = random();
    const phase = random() * TAU;
    for (let x = 0; x < width; x += 1) {
      const drift = 0.5 + 0.5 * Math.sin((TAU * x) / width + phase);
      const value = Math.round(255 * (0.76 + 0.1 * band + 0.09 * line + 0.05 * drift));
      const offset = (y * width + x) * 4;
      data[offset] = value;
      data[offset + 1] = value;
      data[offset + 2] = value;
      data[offset + 3] = 255;
    }
  }
  const texture = new DataTexture(data, width, height, RGBAFormat, UnsignedByteType);
  texture.name = 'service-track-brushing';
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

// --- Public factory --------------------------------------------------------

/**
 * @param span Vehicle length in scene units, from 0.001 to 100000.
 * @param seed Varies brushing, hose and vernier reading only, never mechanics.
 * @throws RangeError when `span` is not a usable length.
 */
export function makeServiceTrack(span: number, seed: number): ServiceTrack {
  if (!(span >= MIN_SPAN && span <= MAX_SPAN)) {
    throw new RangeError(`span must be between ${MIN_SPAN} and ${MAX_SPAN}, received ${span}`);
  }
  const random = makeRandom(seed);
  const resources = new Set<{ dispose(): void }>();
  const own = <T extends { dispose(): void }>(resource: T): T => {
    resources.add(resource);
    return resource;
  };

  const brushing = own(brushedTexture(random));
  const hose = hosePoints(random);
  const cursorOffset = (random() - 0.5) * 0.08;

  // Metalness stays below 1 so the parts remain legible without an env map.
  const panelMaterial = own(
    new MeshStandardMaterial({
      color: 0xaeb4b8,
      metalness: 0.72,
      roughness: 0.46,
      map: brushing,
      roughnessMap: brushing,
    }),
  );
  const chassisMaterial = own(
    new MeshStandardMaterial({ color: 0x22272c, metalness: 0.5, roughness: 0.55 }),
  );
  const steelMaterial = own(
    new MeshStandardMaterial({ color: 0xc9cdd0, metalness: 0.8, roughness: 0.28 }),
  );
  const brassMaterial = own(
    new MeshStandardMaterial({ color: 0xc29a55, metalness: 0.78, roughness: 0.3 }),
  );
  const rubberMaterial = own(
    new MeshStandardMaterial({ color: 0x18191b, metalness: 0, roughness: 0.82 }),
  );
  const markingMaterial = own(
    new MeshStandardMaterial({ color: 0xd9d3c4, metalness: 0, roughness: 0.6 }),
  );
  const oilMaterial = own(
    new MeshPhysicalMaterial({
      color: 0x1b1714,
      metalness: 0.5,
      roughness: 0.38,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
      iridescence: 0.3,
      iridescenceIOR: 1.4,
    }),
  );
  const lensMaterial = own(
    new MeshStandardMaterial({
      color: 0x6a3408,
      emissive: 0xff9a2e,
      emissiveIntensity: 0,
      metalness: 0,
      roughness: 0.18,
    }),
  );
  const beamMaterial = own(
    new MeshBasicMaterial({
      color: 0xffa23c,
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  );
  const lampMaterial = own(new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));

  const root = new Group();
  root.name = 'service-track';
  const bed = new Group();
  bed.name = 'service-track-bed';
  bed.scale.setScalar(span);
  root.add(bed);

  const solid = (
    parent: Group,
    name: string,
    geometry: BufferGeometry,
    material: Material,
  ): Mesh => {
    const mesh = new Mesh(own(geometry), material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const group = (parent: Group, name: string, x: number, y: number, z: number): Group => {
    const node = new Group();
    node.name = name;
    node.position.set(x, y, z);
    parent.add(node);
    return node;
  };

  solid(bed, 'chassis', chassisGeometry(), chassisMaterial);
  solid(bed, 'panels', panelGeometry(), panelMaterial);
  solid(bed, 'steelwork', steelGeometry(hose), steelMaterial);
  solid(bed, 'brasswork', brassGeometry(cursorOffset), brassMaterial);
  solid(bed, 'rubber', rubberGeometry(hose, cursorOffset), rubberMaterial);
  solid(bed, 'markings', markingGeometry(), markingMaterial);

  // Five meshed gears on one line. The pinions reverse the motion twice, so
  // both rollers and the centre wheel turn together, pinions twice as fast.
  const wheelGeometry = gearGeometry(WHEEL_TEETH, 0.066, 0.03, 0.018);
  const pinionGeometry = gearGeometry(PINION_TEETH, 0.027, 0.018, 0.01);
  const fluted = rollerGeometry();
  const pinionRatio = -WHEEL_TEETH / PINION_TEETH;
  const halfTooth = Math.PI / PINION_TEETH;
  const axles = (
    [
      ['axle-roller-rear', -AXLE_X, 'roller'],
      ['axle-idler-rear', -AXLE_X / 2, 'pinion'],
      ['axle-centre', 0, 'wheel'],
      ['axle-idler-front', AXLE_X / 2, 'pinion'],
      ['axle-roller-front', AXLE_X, 'roller'],
    ] as const
  ).map(([name, x, kind]) => {
    const node = group(bed, name, x, AXLE_Y, 0);
    if (kind === 'pinion') {
      solid(node, `${name}-gear`, pinionGeometry, steelMaterial);
      return { node, phase: halfTooth, ratio: pinionRatio };
    }
    solid(node, `${name}-gear`, wheelGeometry, brassMaterial);
    if (kind === 'roller') solid(node, `${name}-roller`, fluted, oilMaterial);
    return { node, phase: 0, ratio: 1 };
  });

  const chockSteel = chockGeometry();
  const chockPad = chockPadGeometry();
  const chocks = (
    [
      ['front', 1],
      ['rear', -1],
    ] as const
  ).map(([end, sign]) => {
    const frame = group(bed, `chock-frame-${end}`, sign * HINGE_X, HINGE_Y, 0);
    if (sign < 0) frame.rotation.y = Math.PI;
    const pivot = group(frame, `chock-pivot-${end}`, 0, 0, 0);
    solid(pivot, `chock-${end}`, chockSteel, steelMaterial);
    solid(pivot, `chock-pad-${end}`, chockPad, rubberMaterial);
    return pivot;
  });

  const slide = group(bed, 'inspection-slide', -RAIL_X, 0, 0);
  solid(slide, 'inspection-carriage', carriageGeometry(), chassisMaterial);
  const head = group(slide, 'inspection-head', 0, HEAD_PARKED_Y, 0);
  solid(head, 'inspection-housing', headGeometry(), steelMaterial);
  const lens = solid(head, 'inspection-lens', lensGeometry(), lensMaterial);
  lens.castShadow = false;
  const beam = solid(slide, 'inspection-beam', beamGeometry(), beamMaterial);
  beam.castShadow = false;
  beam.receiveShadow = false;

  const lampPositions = lampLayout();
  const lamps = own(
    new InstancedMesh(own(lampGeometry()), lampMaterial, lampPositions.length),
  );
  lamps.name = 'test-lamps';
  lampPositions.forEach((lamp, index) => lamps.setMatrixAt(index, lamp.matrix));
  lamps.instanceMatrix.needsUpdate = true;
  bed.add(lamps);

  const lampOff = new Color(LAMP_OFF);
  const lampOn = new Color();
  const lampMix = new Color();
  let disposed = false;

  const animate = (
    timeSeconds: number,
    progress: number,
    state: ServiceTrackState,
    reduced: boolean,
  ): void => {
    if (disposed) return;
    const time = reduced ? 0 : wrapTime(timeSeconds);
    const advance = clamp01(progress);
    const pose = poseFor(state, advance, reduced);

    const turn = pose.travel * TAU;
    for (const { node, phase, ratio } of axles) node.rotation.z = phase + ratio * turn;
    for (const pivot of chocks) pivot.rotation.z = -QUARTER * (1 - pose.chock);

    const rail = railPose(pose.travel);
    slide.position.set(rail.x, 0, rail.z);
    slide.rotation.y = rail.yaw;
    head.position.y = HEAD_PARKED_Y + HEAD_LIFT * pose.lift;

    const shimmer = reduced ? 1 : 0.9 + 0.1 * breathe(time, 4);
    const standby = state === 'lost' ? 0 : 0.35;
    lensMaterial.emissiveIntensity = standby + 2.1 * pose.lift * shimmer;
    // The light cone appears only once the head has almost reached its height.
    const beamLevel = ease(pose.lift, 0.8, 1);
    beamMaterial.opacity = 0.26 * beamLevel * shimmer;
    beam.visible = beamLevel > 0;

    lampOn.setHex(LAMP_COLOURS[state]);
    lampPositions.forEach((lamp, index) => {
      const level = lampLevel(lamp, time, advance, state, reduced);
      lamps.setColorAt(index, lampMix.lerpColors(lampOff, lampOn, level));
    });
    if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    // Detach first: a later render must not upload the freed buffers again.
    root.clear();
    for (const resource of resources) resource.dispose();
    resources.clear();
  };

  animate(0, 0, 'available', true);
  return { root, animate, dispose };
}
