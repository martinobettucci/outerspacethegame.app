/** @spec docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/DAT.md §14.34 | docs/DESIGN_SYSTEM_APP.md §14.58 | docs/MANUAL_PLAN.md §10.35 */
/**
 * Hull cinders: what is left where a ship was, once the last simultaneous shot has landed.
 *
 * Local axes   Y is up and XZ is the battlefield. Z is the lost hull's long axis, X its beam; the
 *              origin is the ship's last position. The host may yaw `group` to the ship's heading.
 * Units        Lengths are authored in hull radii and scaled by `radius` (parent-local units).
 * Status       elapsed  seconds since the ship vanished. Negative or NaN hides the effect.
 *              radius   hull radius, clamped to 0.5..1.6 (1 when it is not a finite number).
 *              reduced  true shows one cold, motionless wreck, whatever the elapsed time.
 * Sequence     0 s     the hull parts along a hot fracture; molten alloy leaves as a flat ring
 *              0.24 s  one short detonation inside the hull kicks out chains of plates and girders
 *              2 s     only a few dark tumbling fragments remain, for as long as the host ticks
 * Ownership    The host owns the position, rotation, scale and attachment of `group`. This module
 *              owns `group.visible` and everything beneath its own child, and releases only that.
 *
 * Every pose is a closed-form function of `elapsed`: nothing is integrated between frames, so slow,
 * fast, skipped and rewound frames all agree. There are no lights (changing the light count would
 * recompile the host's materials) and no fireball: in vacuum, only matter glows.
 */
import {
  BufferGeometry,
  Color,
  DataTexture,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  MathUtils,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  Quaternion,
  Sphere,
  Vector3,
} from 'three';
import type { Material } from 'three';

export interface HullCinders {
  /** Attach once at the ship's last position. */
  readonly group: Group;
  tick(elapsed: number, radius: number, reduced: boolean): void;
  /** Safe to call repeatedly. Later ticks do nothing. */
  dispose(): void;
}

/** Seconds after the ship vanished; useful to line up sound or camera work with the effect. */
export const HULL_CINDER_TIMING = { detonation: 0.24, settled: 2 } as const;

const { detonation: DETONATION, settled: SETTLED } = HULL_CINDER_TIMING;
const TAU = Math.PI * 2;
const MIN_RADIUS = 0.5;
const MAX_RADIUS = 1.6;
/** Keeps an infinite clock finite; eleven days is longer than any battle stays on screen. */
const MAX_ELAPSED = 1e6;

const CHAINS = 5;
const PANEL_LINKS = 4;
const GIRDER_LINKS = 2;
const PANEL_MARKERS = 4;
const GIRDER_MARKERS = 2;
const FRACTURE_BLOCKS = 6;
const BITS = 96;
const STREAMS = 14;
const STREAM_BEADS = 5;
const NEEDLES = 24;

/** Conservative reach of any fragment, in hull radii: a fixed culling volume. */
const REACH = 3.6;
/** Seconds a fragment takes to dwindle; every transient is gone before SETTLED. */
const RETIRE_SPAN = 0.35;
/** Retired pieces stay invertible, so their normals never divide by zero. */
const VANISHED = 1e-4;
/** Share of the final spin a piece already has before its release. */
const IDLE_SPIN = 0.15;
/** Seconds over which marker fragments come to rest beside the wreck site. */
const SETTLE_TIME = 1.1;
/** Slow common drift about Y, in radians per second. */
const ORBIT_RATE = 0.045;
/** Residual glow that keeps the markers legible on navy without drawing the eye. */
const EMBER_HEAT = 0.035;
const STILL_TIME = 0.9;
const STILL_HEAT = 0.1;

/** Position plus heat, where heat 0..1 is how strongly the vertex glows. */
type Vertex = readonly [x: number, y: number, z: number, heat: number];
type OutlinePoint = readonly [x: number, z: number, heat: number];

interface Piece {
  readonly origin: Vector3;
  /** Velocity from the first instant, as the hull opens. */
  readonly drift: Vector3;
  /** Velocity added at `release`. */
  readonly kick: Vector3;
  readonly release: number;
  readonly base: Quaternion;
  readonly axis: Vector3;
  readonly spin: number;
  readonly size: Vector3;
  /** Infinity marks a persistent fragment. */
  readonly retire: number;
}

interface Swarm {
  readonly mesh: InstancedMesh;
  readonly pieces: readonly Piece[];
}

interface Bead {
  readonly origin: Vector3;
  readonly velocity: Vector3;
  readonly heading: Quaternion;
  readonly birth: number;
  readonly cooling: number;
  readonly girth: number;
  readonly fadeFrom: number;
  readonly fadeSpan: number;
}

/** Mulberry32. The seed is read as an unsigned 32-bit integer; NaN and infinities become 0. */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Collects flat-shaded triangles, turning each one away from a point inside its solid. */
class Facets {
  private readonly positions: number[] = [];
  private readonly heats: number[] = [];

  triangle(a: Vertex, b: Vertex, c: Vertex, inside: Vector3): void {
    const normal = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(
      new Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]),
    );
    const outward = normal.dot(new Vector3(a[0], a[1], a[2]).sub(inside)) >= 0;
    for (const vertex of outward ? [a, b, c] : [a, c, b]) {
      this.positions.push(vertex[0], vertex[1], vertex[2]);
      // Texel centres of the two-texel heat ramp sit at u = 0.25 and u = 0.75.
      this.heats.push(0.25 + 0.5 * vertex[3], 0.5);
    }
  }

  quad(a: Vertex, b: Vertex, c: Vertex, d: Vertex, inside: Vector3): void {
    this.triangle(a, b, c, inside);
    this.triangle(a, c, d, inside);
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(this.heats, 2));
    geometry.computeVertexNormals();
    return geometry;
  }
}

/** A dished, bevelled plate. The outline must be star-shaped around the origin. */
function plateGeometry(outline: readonly OutlinePoint[]): BufferGeometry {
  const facets = new Facets();
  const inside = new Vector3();
  outline.forEach(([x0, z0, h0], index) => {
    const [x1, z1, h1] = outline[(index + 1) % outline.length] ?? [x0, z0, h0];
    const rim = 0.88;
    // Torn edges glow fully; the heat soaks a little way into both faces.
    facets.triangle(
      [0, 0.7, 0, 0],
      [x0 * rim, 1, z0 * rim, h0 * 0.55],
      [x1 * rim, 1, z1 * rim, h1 * 0.55],
      inside,
    );
    facets.triangle([0, -0.7, 0, 0], [x0, -1, z0, h0 * 0.55], [x1, -1, z1, h1 * 0.55], inside);
    facets.quad(
      [x0 * rim, 1, z0 * rim, h0],
      [x1 * rim, 1, z1 * rim, h1],
      [x1, -1, z1, h1],
      [x0, -1, z0, h0],
      inside,
    );
  });
  return facets.build();
}

/** A snapped lattice girder along Z: two uneven longerons, three braces and a bent stub. */
function girderGeometry(): BufferGeometry {
  const facets = new Facets();
  const beam = (y0: number, z0: number, y1: number, z1: number, h0: number, h1: number): void => {
    const length = Math.hypot(y1 - y0, z1 - z0);
    const across = 0.055;
    const ny = (-(z1 - z0) / length) * across;
    const nz = ((y1 - y0) / length) * across;
    const x = 0.075;
    const inside = new Vector3(0, (y0 + y1) / 2, (z0 + z1) / 2);
    const a: Vertex = [x, y0 + ny, z0 + nz, h0];
    const b: Vertex = [-x, y0 + ny, z0 + nz, h0];
    const c: Vertex = [-x, y0 - ny, z0 - nz, h0];
    const d: Vertex = [x, y0 - ny, z0 - nz, h0];
    const e: Vertex = [x, y1 + ny, z1 + nz, h1];
    const f: Vertex = [-x, y1 + ny, z1 + nz, h1];
    const g: Vertex = [-x, y1 - ny, z1 - nz, h1];
    const h: Vertex = [x, y1 - ny, z1 - nz, h1];
    facets.quad(a, b, c, d, inside);
    facets.quad(e, f, g, h, inside);
    facets.quad(a, b, f, e, inside);
    facets.quad(b, c, g, f, inside);
    facets.quad(c, d, h, g, inside);
    facets.quad(d, a, e, h, inside);
  };
  beam(0.26, -1, 0.26, 0.72, 1, 0.3);
  beam(-0.26, -0.78, -0.26, 1, 0.5, 1);
  beam(-0.26, -0.7, 0.26, -0.25, 0.4, 0);
  beam(0.26, -0.25, -0.26, 0.2, 0, 0);
  beam(-0.26, 0.2, 0.26, 0.65, 0, 0.3);
  beam(0.26, 0.72, 0.08, 1, 0.3, 1);
  return facets.build();
}

/** An irregular eight-sided splinter. */
function bitGeometry(): BufferGeometry {
  const facets = new Facets();
  const inside = new Vector3();
  const sides: readonly Vertex[] = [
    [1, 0, 0.1, 1],
    [0, 0.1, 1.1, 0.3],
    [-0.8, 0.1, 0, 0.8],
    [-0.1, 0, -0.9, 0.2],
  ];
  sides.forEach((side, index) => {
    const next = sides[(index + 1) % sides.length] ?? side;
    facets.triangle([0, 0.7, 0.1, 0.5], side, next, inside);
    facets.triangle([0.1, -0.6, 0, 0.6], side, next, inside);
  });
  return facets.build();
}

const PANEL_OUTLINE: readonly OutlinePoint[] = [
  [1, -0.25, 1],
  [0.72, 0.55, 0.5],
  [0.28, 0.5, 1],
  [0.1, 1, 0.6],
  [-0.7, 0.82, 0.35],
  [-1, 0.05, 1],
  [-0.5, -0.3, 0.9],
  [-0.55, -0.95, 0.6],
  [0.45, -0.85, 0.4],
];

/** The torn face looks towards -Z. */
const FRACTURE_OUTLINE: readonly OutlinePoint[] = [
  [-0.95, -0.55, 1],
  [-0.6, -0.95, 1],
  [-0.25, -0.6, 1],
  [0.1, -1.05, 1],
  [0.45, -0.65, 1],
  [0.9, -0.85, 1],
  [0.8, 0.35, 0.2],
  [0.3, 0.95, 0],
  [-0.45, 0.8, 0],
  [-0.9, 0.3, 0.2],
];

/** Heat 1 is white, 0.5 orange, 0.2 dull red, 0 black. The peak stays moderate without bloom. */
function ignite(color: Color, heat: number): void {
  color.setRGB(2.2 * heat, 2 * heat ** 1.9, 1.75 * heat ** 3.2);
}

/** One rise and one decay: a single flash, never a strobe. */
function detonationPulse(time: number): number {
  const age = time - DETONATION;
  return age <= 0 ? 0 : MathUtils.smoothstep(age, 0, 0.04) * Math.exp(-age / 0.13);
}

/** Transients coast at constant speed, as they should in vacuum; markers ease to a standstill. */
function coast(seconds: number, persistent: boolean): number {
  return persistent ? SETTLE_TIME * (1 - Math.exp(-seconds / SETTLE_TIME)) : seconds;
}

function remaining(time: number, from: number, span: number): number {
  return Math.max(VANISHED, 1 - MathUtils.smoothstep(time, from, from + span));
}

function safeRadius(radius: number): number {
  return Number.isFinite(radius) ? MathUtils.clamp(radius, MIN_RADIUS, MAX_RADIUS) : 1;
}

/** Decorative debris must never intercept the host's picking. */
function ignoreRaycast(): void {}

export function createHullCinders(seed: number): HullCinders {
  const random = seededRandom(seed);
  const between = (low: number, high: number): number => low + (high - low) * random();
  const anyAxis = (): Vector3 => new Vector3(between(-1, 1), between(-1, 1), between(-1, 1)).normalize();
  const anySpin = (low: number, high: number): number => between(low, high) * (random() < 0.5 ? -1 : 1);
  const outward = (azimuth: number, lift: number, speed: number): Vector3 =>
    new Vector3(Math.cos(azimuth), lift, Math.sin(azimuth)).multiplyScalar(speed);

  const UP = new Vector3(0, 1, 0);
  const FORWARD = new Vector3(0, 0, 1);
  const turnOffset = between(0, TAU);
  const chainHeadings = Array.from(
    { length: CHAINS },
    (_, chain) => turnOffset + ((chain + between(-0.2, 0.2)) / CHAINS) * TAU,
  );

  // Low indices are the slow tail of each chain, so lowering `count` leaves exactly the markers.
  const panels = Array.from({ length: CHAINS * PANEL_LINKS }, (_, index): Piece => {
    const marker = index < PANEL_MARKERS;
    const link = PANEL_LINKS - 1 - Math.floor(index / CHAINS);
    const heading = chainHeadings[index % CHAINS] ?? 0;
    const shell = heading + (link - 1.5) * 0.3 + between(-0.08, 0.08);
    const face = index % 2 === 0 ? 1 : -1;
    const origin = new Vector3(Math.cos(shell) * 0.44, face * between(0.05, 0.16), Math.sin(shell) * 0.84);
    const normal = new Vector3(Math.cos(shell) * 0.6, face, Math.sin(shell) * 0.35).normalize();
    return {
      origin,
      drift: origin.clone().multiplyScalar(0.18),
      kick: outward(heading + between(-0.07, 0.07), between(-0.22, 0.22), 1.1 - link * 0.17),
      release: DETONATION + link * 0.07 + between(0, 0.03),
      base: new Quaternion()
        .setFromUnitVectors(UP, normal)
        .multiply(new Quaternion().setFromAxisAngle(UP, between(0, TAU))),
      axis: anyAxis(),
      spin: marker ? anySpin(0.35, 0.7) : anySpin(2.2, 5.5),
      size: new Vector3(between(0.16, 0.26), between(0.018, 0.03), between(0.13, 0.21)),
      retire: marker ? Infinity : between(1.2, 1.6),
    };
  });

  const girders = Array.from({ length: CHAINS * GIRDER_LINKS }, (_, index): Piece => {
    const marker = index < GIRDER_MARKERS;
    const link = GIRDER_LINKS - 1 - Math.floor(index / CHAINS);
    const heading = chainHeadings[index % CHAINS] ?? 0;
    const origin = new Vector3(Math.cos(heading) * 0.2, between(-0.08, 0.08), Math.sin(heading) * 0.45);
    return {
      origin,
      drift: origin.clone().multiplyScalar(0.18),
      kick: outward(heading + between(-0.1, 0.1), between(-0.18, 0.18), 0.98 - link * 0.3),
      release: DETONATION + 0.035 + link * 0.1 + between(0, 0.03),
      // Rolled towards its side, so the lattice faces a camera looking down on the battlefield.
      base: new Quaternion()
        .setFromAxisAngle(UP, between(-0.35, 0.35))
        .multiply(new Quaternion().setFromAxisAngle(FORWARD, between(0.9, 2.2))),
      axis: anyAxis(),
      spin: marker ? anySpin(0.3, 0.6) : anySpin(1.4, 3.6),
      size: new Vector3().setScalar(between(0.25, 0.36)),
      retire: marker ? Infinity : between(1.2, 1.6),
    };
  });

  const fractureBlocks = Array.from({ length: FRACTURE_BLOCKS }, (_, index): Piece => {
    const side = index % 2 === 0 ? 1 : -1;
    const x = (Math.floor(index / 2) - 1) * 0.2 + between(-0.03, 0.03);
    return {
      origin: new Vector3(x, between(-0.05, 0.05), side * 0.17),
      drift: new Vector3(x * 0.2, 0, side * 0.2),
      kick: new Vector3(x * 0.9, between(-0.12, 0.12), side * between(0.22, 0.4)),
      release: DETONATION,
      base: new Quaternion().setFromAxisAngle(UP, side > 0 ? 0 : Math.PI),
      axis: anyAxis(),
      spin: anySpin(0.6, 1.6),
      size: new Vector3(between(0.11, 0.15), between(0.06, 0.1), between(0.16, 0.22)),
      retire: between(1.2, 1.5),
    };
  });

  const bits = Array.from({ length: BITS }, (_, index): Piece => {
    const azimuth = between(0, TAU);
    const origin = new Vector3(Math.cos(azimuth) * 0.3, between(-0.08, 0.08), Math.sin(azimuth) * 0.55);
    return {
      origin,
      drift: origin.clone().multiplyScalar(0.1),
      kick: outward(azimuth + between(-0.3, 0.3), between(-0.32, 0.32), between(0.35, 1.2)),
      // Every third splinter leaves with the first fracture, the others with the detonation.
      release: index % 3 === 0 ? between(0, 0.05) : DETONATION + between(0, 0.08),
      base: new Quaternion(),
      axis: anyAxis(),
      spin: anySpin(4, 10),
      size: new Vector3(between(0.02, 0.045), between(0.015, 0.03), between(0.02, 0.05)),
      retire: between(0.9, 1.6),
    };
  });

  const beads: Bead[] = [];
  const addBead = (
    origin: Vector3,
    velocity: Vector3,
    rest: Omit<Bead, 'origin' | 'velocity' | 'heading'>,
  ): void => {
    const heading = new Quaternion().setFromUnitVectors(FORWARD, velocity.clone().normalize());
    beads.push({ origin, velocity, heading, ...rest });
  };
  for (let stream = 0; stream < STREAMS; stream += 1) {
    const azimuth = turnOffset + ((stream + between(-0.25, 0.25)) / STREAMS) * TAU;
    const lift = between(-0.07, 0.07);
    const gain = between(0.92, 1.08);
    const curl = between(-0.04, 0.04);
    for (let bead = 0; bead < STREAM_BEADS; bead += 1) {
      const velocity = outward(azimuth + bead * curl, lift, (1.15 - bead * 0.11) * gain);
      addBead(outward(azimuth + bead * curl, 0, 0.24), velocity, {
        birth: bead * 0.03,
        cooling: between(0.78, 0.95) - bead * 0.03,
        girth: between(0.036, 0.055),
        fadeFrom: between(1.3, 1.55),
        fadeSpan: 0.4,
      });
    }
  }
  for (let needle = 0; needle < NEEDLES; needle += 1) {
    const velocity = outward(between(0, TAU), between(-0.75, 0.75), between(1.1, 1.7));
    const birth = DETONATION + between(0, 0.03);
    addBead(velocity.clone().multiplyScalar(0.04), velocity, {
      birth,
      cooling: 0.22,
      girth: between(0.02, 0.03),
      fadeFrom: birth + 0.12,
      fadeSpan: 0.2,
    });
  }

  // Two texels, black to white: lets a plain PBR material glow only along its torn edges.
  const heatRamp = new DataTexture(new Uint8Array([0, 0, 0, 255, 255, 255, 255, 255]), 2, 1);
  heatRamp.magFilter = LinearFilter;
  heatRamp.minFilter = LinearFilter;
  heatRamp.needsUpdate = true;

  // Partly metallic only: a full metal would turn black in a host scene without an environment map.
  const charred = (color: number): MeshStandardMaterial =>
    new MeshStandardMaterial({ color, metalness: 0.5, roughness: 0.62, emissiveMap: heatRamp });
  const armour = charred(0x46505c);
  const seam = charred(0x3a4049);
  const grit = charred(0x4c5460);
  const alloy = new MeshBasicMaterial();

  const group = new Group();
  group.name = 'hull-cinders';
  group.visible = false;
  const body = new Group();
  body.name = 'hull-cinders-body';
  group.add(body);

  const addMesh = (
    name: string,
    geometry: BufferGeometry,
    material: Material,
    capacity: number,
  ): InstancedMesh => {
    const mesh = new InstancedMesh(geometry, material, capacity);
    mesh.name = name;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(capacity * 3).fill(1), 3);
    mesh.boundingSphere = new Sphere(new Vector3(), REACH);
    mesh.raycast = ignoreRaycast;
    body.add(mesh);
    return mesh;
  };
  const tint = new Color();
  const addSwarm = (
    name: string,
    geometry: BufferGeometry,
    material: Material,
    pieces: readonly Piece[],
  ): Swarm => {
    const mesh = addMesh(name, geometry, material, pieces.length);
    pieces.forEach((_, index) => mesh.setColorAt(index, tint.setScalar(between(0.55, 1.05))));
    return { mesh, pieces };
  };
  const panelSwarm = addSwarm('cinder-panels', plateGeometry(PANEL_OUTLINE), armour, panels);
  const girderSwarm = addSwarm('cinder-girders', girderGeometry(), armour, girders);
  const fractureSwarm = addSwarm('cinder-fracture', plateGeometry(FRACTURE_OUTLINE), seam, fractureBlocks);
  const bitSwarm = addSwarm('cinder-bits', bitGeometry(), grit, bits);
  const molten = addMesh('cinder-molten', new OctahedronGeometry(1, 1), alloy, beads.length);
  molten.instanceColor?.setUsage(DynamicDrawUsage);
  const meshes = [panelSwarm.mesh, girderSwarm.mesh, fractureSwarm.mesh, bitSwarm.mesh, molten];

  // Scratch values, reused by every tick.
  const position = new Vector3();
  const scale = new Vector3();
  const turn = new Quaternion();
  const matrix = new Matrix4();
  const glow = new Color();

  const poseSwarm = (swarm: Swarm, time: number, count: number): void => {
    const { mesh, pieces } = swarm;
    mesh.count = count;
    mesh.visible = count > 0;
    if (count === 0) return;
    for (let index = 0; index < count; index += 1) {
      const piece = pieces[index];
      if (!piece) continue;
      const persistent = piece.retire === Infinity;
      const flight = Math.max(0, time - piece.release);
      position
        .copy(piece.origin)
        .addScaledVector(piece.drift, coast(time, persistent))
        .addScaledVector(piece.kick, coast(flight, persistent));
      turn
        .setFromAxisAngle(piece.axis, piece.spin * (flight + IDLE_SPIN * Math.min(time, piece.release)))
        .multiply(piece.base);
      scale.copy(piece.size).multiplyScalar(remaining(time, piece.retire, RETIRE_SPAN));
      mesh.setMatrixAt(index, matrix.compose(position, turn, scale));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  const poseMolten = (time: number, shown: boolean): void => {
    molten.visible = shown;
    if (!shown) return;
    for (let index = 0; index < beads.length; index += 1) {
      const bead = beads[index];
      if (!bead) continue;
      const age = Math.max(0, time - bead.birth);
      const share = time < bead.birth ? VANISHED : remaining(time, bead.fadeFrom, bead.fadeSpan);
      // A ligament contracts into a droplet; its girth grows so that the volume is conserved.
      const length = 0.055 + 0.12 * Math.exp(-age / 0.35);
      const girth = bead.girth * Math.sqrt(0.055 / length);
      position.copy(bead.origin).addScaledVector(bead.velocity, age);
      scale.set(girth, girth, length).multiplyScalar(share);
      molten.setMatrixAt(index, matrix.compose(position, bead.heading, scale));
      // Solidifying metal holds its temperature for a moment, then drops quickly.
      ignite(glow, Math.exp(-((age / bead.cooling) ** 2)));
      molten.setColorAt(index, glow);
    }
    molten.instanceMatrix.needsUpdate = true;
    if (molten.instanceColor) molten.instanceColor.needsUpdate = true;
  };

  let disposed = false;
  let posedTime = -1;
  let posedStill = false;

  return {
    group,

    tick(elapsed, radius, reduced) {
      if (disposed) return;
      // Written this way round so that NaN hides the effect too.
      if (!(elapsed >= 0)) {
        group.visible = false;
        return;
      }
      group.visible = true;
      body.scale.setScalar(safeRadius(radius));

      const time = reduced ? STILL_TIME : Math.min(elapsed, MAX_ELAPSED);
      if (time === posedTime && reduced === posedStill) return;
      posedTime = time;
      posedStill = reduced;

      const pulse = reduced ? 0 : detonationPulse(time);
      const settled = time >= SETTLED;
      body.rotation.y = ORBIT_RATE * time;
      ignite(
        armour.emissive,
        reduced ? STILL_HEAT : Math.min(1, EMBER_HEAT + 0.72 * Math.exp(-time / 0.7) + 0.35 * pulse),
      );
      ignite(seam.emissive, reduced ? STILL_HEAT : Math.min(1, Math.exp(-time / 0.6) + 0.6 * pulse));
      ignite(grit.emissive, Math.exp(-time / 0.45));
      poseSwarm(panelSwarm, time, settled ? PANEL_MARKERS : panels.length);
      poseSwarm(girderSwarm, time, settled ? GIRDER_MARKERS : girders.length);
      poseSwarm(fractureSwarm, time, settled ? 0 : fractureBlocks.length);
      poseSwarm(bitSwarm, time, settled || reduced ? 0 : bits.length);
      poseMolten(time, !settled && !reduced);
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      group.visible = false;
      // Only our own child goes: the host may have attached others, and decides where `group` lives.
      group.remove(body);
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
      for (const material of [armour, seam, grit, alloy]) material.dispose();
      heatRamp.dispose();
    },
  };
}
