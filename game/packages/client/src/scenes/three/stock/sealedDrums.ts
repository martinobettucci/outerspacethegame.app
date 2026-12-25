/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/**
 * sealedDrums: hero props for restricted powders shipped in armored containment.
 *
 * AXES     Local units. Y up, ground at Y = 0, front faces +Z, centred on X/Z.
 *          Every pose stays inside X ±.58, Z ±.47, Y 0..1.29.
 * USAGE    const drums = sealedDrums(seed, 'uranium');
 *          scene.add(drums.group);
 *          drums.tick(elapsedSeconds, fill, activity, prefersReducedMotion);
 *          drums.dispose();
 *          Place, rotate or scale `group` freely: tick only moves its descendants.
 *          Metals need image based lighting (scene.environment) to read as steel.
 * STATUS   seconds   absolute time, any order; the pose is a pure function of it.
 *          fill      0..1, contents level (tally column, or powder in the window).
 *          activity  0..1, amplitude of the pressure test. 0 is fully at rest.
 *          reduced   true freezes the test at its hold point: time is ignored,
 *                    while the gauge still reads activity and the level reads fill.
 *          Non-finite numbers count as 0; fill and activity are clamped.
 * TEST     One 10 s cycle: valve opens, plunger drives down, needle climbs, the
 *          pressure holds with a slight leak, then all release in the same order.
 * OWNER    The instance owns every geometry, material and texture it creates and
 *          shares none. dispose() is idempotent, releases exactly those, detaches
 *          `group` from its parent, and turns later ticks into no-ops. Objects the
 *          host adds under `group` stay the host's responsibility.
 */
import {
  BoxGeometry,
  BufferAttribute,
  CatmullRomCurve3,
  Curve,
  CylinderGeometry,
  DataTexture,
  Euler,
  Group,
  LatheGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import type { BufferGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type DrumVariant = 'uranium' | 'sulfur' | 'phosphor';

export interface SealedDrums {
  readonly group: Group;
  tick(seconds: number, fill: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

type Finish = 'paint' | 'accent' | 'steel' | 'dark' | 'enamel' | 'signal' | 'bulk' | 'glass';
type Profile = readonly (readonly [radius: number, y: number])[];
/** Variant-specific pose; the gauge and plunger are common and driven by tick. */
type Pose = (level: number, turn: number, press: number, stir: number) => void;

interface Plunger {
  readonly rod: Mesh;
  readonly spring: Mesh;
  readonly restY: number;
}

interface Tally {
  readonly column: Mesh;
  readonly follower: Mesh;
  readonly baseY: number;
  readonly height: number;
}

interface Rig {
  readonly needle: Mesh;
  readonly plunger: Plunger;
  readonly pose: Pose;
}

const TAU = Math.PI * 2;
const QUARTER = Math.PI / 2;
const DEGREE = Math.PI / 180;

/** Seconds per pressure test. An integer keeps the modulo exact for whole seconds. */
const CYCLE = 10;
/** Phase at which every envelope is fully engaged; used as the reduced-motion pose. */
const HOLD_PHASE = 0.58;
const NEEDLE_SWEEP = 135 * DEGREE;
const NEEDLE_REST = 0.05;
const NEEDLE_RANGE = 0.83;
const SPRING_LENGTH = 0.08;
const PLUNGER_TRAVEL = 0.036;
const WHEEL_TURN = 220 * DEGREE;
const LOCK_TURN = 9 * DEGREE;
const AGITATOR_TURN = 1.5 * TAU;
const LATCH_PROUD = 0.24;
const LATCH_TIGHT = 0.02;
/** Keeps normal matrices invertible when a level reaches zero. */
const MIN_SCALE = 0.001;

const COLORS: Record<DrumVariant, { paint: number; accent: number; bulk: number }> = {
  uranium: { paint: 0x5d6638, accent: 0xa3c432, bulk: 0xb4cf3c },
  sulfur: { paint: 0xd9ae1e, accent: 0xa56a26, bulk: 0xdcc63a },
  phosphor: { paint: 0xc73a20, accent: 0x4b5458, bulk: 0xe6dcb6 },
};

// ---------------------------------------------------------------- numeric helpers

function unit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function phaseOf(seconds: number): number {
  if (!Number.isFinite(seconds)) return 0;
  return (((seconds % CYCLE) + CYCLE) % CYCLE) / CYCLE;
}

function ease(from: number, to: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/** 0 before a, 1 between b and c, 0 after d, with continuous speed throughout. */
function envelope(phase: number, a: number, b: number, c: number, d: number): number {
  return ease(a, b, phase) * (1 - ease(c, d, phase));
}

function seededRandom(seed: number): () => number {
  let state = Number.isFinite(seed) ? Math.trunc(seed) >>> 0 : 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --------------------------------------------------- geometry helpers (build only)

const EULER = new Euler();
const MATRIX = new Matrix4();

/** Rolls about Z, pitches about X, then turns to azimuth ry; finally translates. */
function place(
  geometry: BufferGeometry,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
): BufferGeometry {
  MATRIX.makeRotationFromEuler(EULER.set(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
  return geometry.applyMatrix4(MATRIX);
}

/** Places a part on a circle about Y; azimuth 0 is the +Z front. */
function around(
  geometry: BufferGeometry,
  radius: number,
  y: number,
  azimuth: number,
  rx = 0,
): BufferGeometry {
  return place(geometry, Math.sin(azimuth) * radius, y, Math.cos(azimuth) * radius, rx, azimuth);
}

/** Surface of revolution about Y. List points bottom to top so normals face out. */
function lathe(profile: Profile, segments = 64): BufferGeometry {
  const geometry = new LatheGeometry(
    profile.map(([radius, y]) => new Vector2(radius, y)),
    segments,
  );
  geometry.normalizeNormals();
  return geometry;
}

/** Bevelled solid cylinder standing on Y = 0. */
function turned(radius: number, height: number, bevel = 0.004, segments = 32): BufferGeometry {
  return lathe(
    [
      [0, 0],
      [radius - bevel, 0],
      [radius, bevel],
      [radius, height - bevel],
      [radius - bevel, height],
      [0, height],
    ],
    segments,
  );
}

function block(w: number, h: number, d: number, radius = 0.004, segments = 1): BufferGeometry {
  return new RoundedBoxGeometry(w, h, d, segments, Math.min(radius, Math.min(w, h, d) * 0.45));
}

/** Flat-shaded hexagonal solid standing on Y = 0: bolt heads and the mark plate. */
function hexagon(radius: number, height: number, spin = 0): BufferGeometry {
  const geometry = new CylinderGeometry(radius * 0.93, radius, height, 6).toNonIndexed();
  geometry.computeVertexNormals();
  return geometry.translate(0, height / 2, 0).rotateY(spin);
}

class Helix extends Curve<Vector3> {
  readonly radius: number;
  readonly rise: number;
  readonly turns: number;

  constructor(radius: number, rise: number, turns: number) {
    super();
    this.radius = radius;
    this.rise = rise;
    this.turns = turns;
  }

  override getPoint(t: number, target: Vector3 = new Vector3()): Vector3 {
    const angle = t * this.turns * TAU;
    return target.set(Math.cos(angle) * this.radius, t * this.rise, Math.sin(angle) * this.radius);
  }
}

function coil(radius: number, rise: number, turns: number, wire: number): BufferGeometry {
  return new TubeGeometry(new Helix(radius, rise, turns), turns * 24, wire, 8, false);
}

/** Spoked wheel turning about Z. The knob breaks symmetry so rotation is visible. */
function handwheel(radius: number, bore: number): BufferGeometry[] {
  const hub = bore + 0.02;
  const parts: BufferGeometry[] = [
    new TorusGeometry(radius, 0.012, 10, 48),
    place(lathe([[bore, -0.014], [hub, -0.014], [hub, 0.014], [bore, 0.014]], 32), 0, 0, 0, QUARTER),
    place(turned(0.014, 0.035, 0.004, 16), radius, 0, 0, QUARTER),
  ];
  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * TAU;
    const middle = (radius + hub) / 2;
    const spoke = block(radius - hub + 0.008, 0.016, 0.01, 0.003);
    parts.push(place(spoke, Math.cos(angle) * middle, Math.sin(angle) * middle, 0, 0, 0, angle));
  }
  return parts;
}

/** Heap with a seeded uneven top that never rises above the nominal height. */
function powderHeap(w: number, h: number, d: number, random: () => number): BufferGeometry {
  const geometry = new BoxGeometry(w, h, d, 28, 1, 5).translate(0, h / 2, 0);
  const position = geometry.getAttribute('position');
  const a = random() * TAU;
  const b = random() * TAU;
  const c = random() * TAU;
  for (let i = 0; i < position.count; i += 1) {
    if (position.getY(i) < h - 1e-6) continue;
    const x = position.getX(i);
    const z = position.getZ(i);
    const swell = Math.sin(x * 14 + a) * 0.6 + Math.sin(x * 37 + z * 45 + b) * 0.25;
    const dip = 0.5 + 0.5 * (swell + Math.sin(z * 60 + c) * 0.15);
    position.setY(i, h * (1 - 0.1 * dip));
  }
  geometry.computeVertexNormals();
  return geometry;
}

// ------------------------------------------------------------------ assembly shop

/** Collects parts, welds one mesh per finish, and owns every GPU-backed resource. */
class Workshop {
  readonly group = new Group();
  readonly random: () => number;
  private readonly finishes: Record<Finish, MeshStandardMaterial>;
  private readonly grain: DataTexture;
  private readonly geometries: BufferGeometry[] = [];
  private readonly batches = new Map<Finish, BufferGeometry[]>();
  private readonly cloudA: number;
  private readonly cloudB: number;
  private readonly cloudC: number;

  constructor(seed: number, variant: DrumVariant) {
    this.random = seededRandom(seed);
    this.cloudA = this.random() * TAU;
    this.cloudB = this.random() * TAU;
    this.cloudC = this.random() * TAU;
    this.grain = this.makeGrain();
    this.group.name = `sealed-drums:${variant}`;
    const { paint, accent, bulk } = COLORS[variant];
    this.finishes = {
      paint: this.finish(paint, 0.62),
      accent: this.finish(accent, 0.58),
      steel: this.finish(0xb8babb, 0.42, 0.95),
      dark: this.finish(0x282b2e, 0.8),
      enamel: this.finish(0xe5dfcc, 0.46),
      signal: this.finish(0xc9441a, 0.5),
      bulk: this.finish(bulk, 1),
      glass: new MeshStandardMaterial({
        color: 0xcfe0dc,
        roughness: 0.08,
        metalness: 0,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      }),
    };
  }

  /** Adds a part, already placed in group space, to the static batch of a finish. */
  fix(finish: Finish, geometry: BufferGeometry, tint = 1): void {
    const batch = this.batches.get(finish) ?? [];
    batch.push(this.dress(geometry, tint, true));
    this.batches.set(finish, batch);
  }

  /** Creates one moving mesh; parts are expressed around its pivot. */
  moving(
    name: string,
    finish: Finish,
    parts: readonly BufferGeometry[],
    x: number,
    y: number,
    z: number,
  ): Mesh {
    const dressed = parts.map((part) => this.dress(part, 1, false));
    const mesh = this.mesh(name, finish, dressed);
    mesh.position.set(x, y, z);
    return mesh;
  }

  /** Welds the static batches. Call once, after every fixed part was added. */
  seal(): void {
    for (const [finish, parts] of this.batches) {
      const mesh = this.mesh(`fixed-${finish}`, finish, parts);
      mesh.matrixAutoUpdate = false;
    }
    this.batches.clear();
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of Object.values(this.finishes)) material.dispose();
    this.grain.dispose();
    this.group.removeFromParent();
  }

  private finish(color: number, roughness: number, metalness = 0): MeshStandardMaterial {
    return new MeshStandardMaterial({
      color,
      roughness,
      metalness,
      roughnessMap: this.grain,
      vertexColors: true,
    });
  }

  private mesh(name: string, finish: Finish, parts: BufferGeometry[]): Mesh {
    const geometry = mergeGeometries(parts, false);
    if (!geometry) throw new Error(`sealedDrums: could not weld ${name}`);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    this.geometries.push(geometry);
    const mesh = new Mesh(geometry, this.finishes[finish]);
    mesh.name = name;
    mesh.castShadow = finish !== 'glass';
    mesh.receiveShadow = finish !== 'glass';
    if (finish === 'glass') mesh.renderOrder = 1;
    this.group.add(mesh);
    return mesh;
  }

  /**
   * Unifies attributes for welding and bakes handling wear into vertex colors.
   * Wear depends only on position, so split vertices never show a seam.
   */
  private dress(geometry: BufferGeometry, tint: number, grounded: boolean): BufferGeometry {
    const position = geometry.getAttribute('position');
    const colors = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i);
      const y = position.getY(i);
      const z = position.getZ(i);
      const cloud =
        Math.sin(x * 9 + this.cloudA) * Math.sin(y * 7 + this.cloudB) +
        Math.sin(z * 11 + this.cloudC) * Math.sin(x * 5 + y * 6 + this.cloudA);
      const shade = tint * (0.94 + 0.03 * cloud);
      const dust = grounded ? 0.18 * Math.exp(-Math.max(0, y) * 9) : 0;
      colors[i * 3] = shade * (1 - dust * 0.7);
      colors[i * 3 + 1] = shade * (1 - dust);
      colors[i * 3 + 2] = shade * (1 - dust * 1.3);
    }
    if (!geometry.index) {
      geometry.setIndex(Array.from({ length: position.count }, (_, i) => i));
    }
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    return geometry;
  }

  /** Small tileable roughness variation, generated in memory (green channel). */
  private makeGrain(): DataTexture {
    const size = 64;
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const u = (x / size) * TAU;
        const v = (y / size) * TAU;
        const scuff =
          Math.sin(u * 2 + Math.sin(v * 3 + this.cloudA) * 1.4 + this.cloudB) * 0.5 +
          Math.sin(v * 5 + Math.sin(u * 4 + this.cloudC)) * 0.3;
        const at = (y * size + x) * 4;
        data[at] = 255;
        data[at + 1] = Math.round(222 + scuff * 22 + (this.random() - 0.5) * 26);
        data[at + 2] = 255;
        data[at + 3] = 255;
      }
    }
    const texture = new DataTexture(data, size, size);
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.repeat.set(2, 2);
    texture.magFilter = LinearFilter;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
  }
}

// ------------------------------------------------------------- shared instruments

/** Bolt head standing on +Y before placement, with a seeded spin. */
function bolt(shop: Workshop, radius: number, height: number): BufferGeometry {
  return hexagon(radius, height, shop.random() * TAU);
}

/** Pressure dial lying on the plane z and facing +Z. Depth .038. */
function addGauge(shop: Workshop, x: number, y: number, z: number, r: number): Mesh {
  const housing: Profile = [
    [0, 0],
    [r, 0],
    [r, 0.03],
    [r * 0.95, 0.038],
    [r * 0.86, 0.038],
    [r * 0.84, 0.014],
    [0, 0.014],
  ];
  shop.fix('steel', place(lathe(housing, 48), x, y, z, QUARTER));
  shop.fix('enamel', place(turned(r * 0.83, 0.005, 0.001, 48), x, y, z + 0.013, QUARTER));
  for (let i = 0; i <= 6; i += 1) {
    const angle = NEEDLE_SWEEP * (1 - i / 3);
    const tick = new BoxGeometry(r * 0.06, i % 3 === 0 ? r * 0.24 : r * 0.14, 0.003);
    const tickX = x - Math.sin(angle) * r * 0.68;
    const tickY = y + Math.cos(angle) * r * 0.68;
    shop.fix('dark', place(tick, tickX, tickY, z + 0.0185, 0, 0, angle));
  }
  const lens: Profile = [[r * 0.85, 0.032], [r * 0.5, 0.0355], [0, 0.037]];
  shop.fix('glass', place(lathe(lens, 48), x, y, z, QUARTER));
  const blade = place(block(r * 0.09, r * 0.8, 0.004, 0.001), 0, r * 0.22, 0.003);
  const hub = place(turned(r * 0.15, 0.008, 0.002, 24), 0, 0, 0, QUARTER);
  return shop.moving('needle', 'signal', [blade, hub], x, y, z + 0.022);
}

/** Vertical proof plunger with an exposed return spring. Total height .194. */
function addPlunger(shop: Workshop, x: number, y: number, z: number): Plunger {
  shop.fix('steel', place(turned(0.048, 0.07, 0.006), x, y, z));
  shop.fix('dark', place(turned(0.036, 0.02, 0.003), x, y + 0.07, z));
  const seat = y + 0.09;
  const restY = seat + SPRING_LENGTH;
  const spring = shop.moving('spring', 'steel', [coil(0.026, SPRING_LENGTH, 4, 0.0035)], x, seat, z);
  const stem = turned(0.011, 0.125, 0.002, 16).translate(0, -0.125, 0);
  const rod = shop.moving('plunger', 'signal', [stem, turned(0.042, 0.024, 0.005)], x, restY, z);
  return { rod, spring, restY };
}

/** Guarded level tally: a column and its follower rise with fill. Depth .036. */
function addTally(shop: Workshop, x: number, y: number, z: number, height: number): Tally {
  const middle = y + height / 2;
  shop.fix('dark', place(block(0.062, height + 0.03, 0.014), x, middle, z + 0.007), 0.7);
  for (const side of [-1, 1]) {
    const rail = block(0.008, height + 0.03, 0.022, 0.002);
    shop.fix('steel', place(rail, x + side * 0.027, middle, z + 0.011));
  }
  for (let i = 0; i <= 4; i += 1) {
    const mark = new BoxGeometry(i % 2 === 0 ? 0.016 : 0.01, 0.005, 0.004);
    shop.fix('enamel', place(mark, x + 0.042, y + (height * i) / 4, z + 0.001));
  }
  const bar = new BoxGeometry(0.038, height, 0.01).translate(0, height / 2, 0);
  const column = shop.moving('tally-column', 'bulk', [bar], x, y, z + 0.019);
  const slider = block(0.066, 0.014, 0.014);
  const follower = shop.moving('tally-follower', 'signal', [slider], x, y, z + 0.029);
  return { column, follower, baseY: y, height };
}

function setLevel(mesh: Mesh, level: number): void {
  mesh.scale.y = Math.max(MIN_SCALE, level);
  mesh.visible = level > 0;
}

function setTally(tally: Tally, level: number): void {
  setLevel(tally.column, level);
  tally.follower.position.y = tally.baseY + tally.height * level;
}

/**
 * Original warning mark: a lozenge held between two chevrons in a hexagon,
 * "contents under restraint". Raised solids, no lettering. Depth .016.
 */
function addMark(shop: Workshop, x: number, y: number, z: number, r: number): void {
  const raised = z + 0.0135;
  shop.fix('dark', place(hexagon(r, 0.012), x, y, z, QUARTER));
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * TAU;
    const edge = new BoxGeometry(r * 0.06, r * 0.86, 0.005);
    const edgeX = x + Math.cos(angle) * r * 0.76;
    const edgeY = y + Math.sin(angle) * r * 0.76;
    shop.fix('enamel', place(edge, edgeX, edgeY, raised, 0, 0, angle));
  }
  shop.fix('enamel', place(block(r * 0.32, r * 0.32, 0.005, 0.001), x, y, raised, 0, 0, Math.PI / 4));
  for (const side of [-1, 1]) {
    for (const lift of [-1, 1]) {
      const bar = block(r * 0.38, r * 0.1, 0.005, 0.001);
      const angle = Math.atan2(lift, -side);
      shop.fix('enamel', place(bar, x + side * r * 0.43, y + lift * r * 0.125, raised, 0, 0, angle));
    }
  }
}

// ----------------------------------------------------------------------- variants

/** Squat olive cask: three convex shield belts, armored collar, lime rail cage. */
function buildUranium(shop: Workshop): Rig {
  shop.fix('dark', lathe([[0, 0], [0.385, 0], [0.4, 0.015], [0.4, 0.04], [0.37, 0.055], [0, 0.055]], 72));

  const shell: [number, number][] = [[0, 0.05], [0.35, 0.05]];
  for (let belt = 0; belt < 3; belt += 1) {
    const base = 0.06 + belt * 0.175;
    for (let k = 0; k <= 10; k += 1) {
      shell.push([0.36 + 0.045 * Math.sin((Math.PI * k) / 10), base + 0.016 * k]);
    }
    shell.push([0.345, base + 0.1625], [0.345, base + 0.1725]);
  }
  shell.push([0, 0.59]);
  shop.fix('paint', lathe(shell, 72));

  const collar: Profile = [
    [0.3, 0.575], [0.395, 0.575], [0.425, 0.605], [0.425, 0.675], [0.395, 0.72], [0.27, 0.72],
  ];
  shop.fix('paint', lathe(collar, 72), 0.62);
  for (let i = 0; i < 12; i += 1) {
    const azimuth = ((i + 0.5) / 12) * TAU;
    shop.fix('steel', around(bolt(shop, 0.019, 0.016), 0.423, 0.64, azimuth, QUARTER));
  }
  const lid: Profile = [
    [0.27, 0.71], [0.3, 0.72], [0.3, 0.755], [0.285, 0.772], [0.2, 0.79], [0.09, 0.8], [0, 0.8],
  ];
  shop.fix('paint', lathe(lid, 72));

  for (const y of [0.05, 0.575]) {
    shop.fix('accent', place(new TorusGeometry(0.43, 0.014, 10, 72), 0, y, 0, QUARTER));
  }
  for (const degrees of [38, 68, 112, 142, -38, -68, -112, -142]) {
    const azimuth = degrees * DEGREE;
    shop.fix('accent', around(turned(0.014, 0.525, 0.002, 14), 0.43, 0.05, azimuth));
    for (const y of [0.2275, 0.4025]) {
      shop.fix('accent', around(new BoxGeometry(0.02, 0.018, 0.09), 0.385, y, azimuth));
    }
  }
  for (const side of [-1, 1]) {
    const roll = -side * QUARTER;
    shop.fix('accent', place(turned(0.08, 0.05, 0.006, 40), side * 0.385, 0.315, 0, 0, 0, roll));
    shop.fix('steel', place(turned(0.055, 0.2, 0.005, 40), side * 0.34, 0.315, 0, 0, 0, roll));
    shop.fix('steel', place(turned(0.085, 0.028, 0.007, 40), side * 0.535, 0.315, 0, 0, 0, roll));
    shop.fix('accent', place(new TorusGeometry(0.045, 0.01, 10, 24, Math.PI), side * 0.225, 0.775, 0));
  }

  shop.fix('dark', place(block(0.36, 0.45, 0.09, 0.015, 2), 0, 0.325, 0.375));
  for (const x of [-0.16, 0.16]) {
    for (const y of [0.117, 0.533]) {
      shop.fix('steel', place(bolt(shop, 0.009, 0.008), x, y, 0.419, QUARTER));
    }
  }
  addMark(shop, -0.055, 0.215, 0.419, 0.082);
  const needle = addGauge(shop, -0.055, 0.43, 0.419, 0.09);
  const tally = addTally(shop, 0.125, 0.14, 0.419, 0.37);

  const lugs: BufferGeometry[] = [
    lathe([[0.3, 0], [0.375, 0], [0.382, 0.007], [0.382, 0.025], [0.375, 0.032], [0.3, 0.032]], 72),
  ];
  for (let i = 0; i < 8; i += 1) {
    lugs.push(around(block(0.055, 0.04, 0.05, 0.006), 0.362, 0.022, (i / 8) * TAU));
  }
  const ring = shop.moving('lock-ring', 'steel', lugs, 0, 0.72, 0);
  const flatWheel = handwheel(0.15, 0.048).map((part) => part.rotateX(-QUARTER));
  const wheel = shop.moving('valve-wheel', 'steel', flatWheel, 0, 0.835, 0);
  const plunger = addPlunger(shop, 0, 0.785, 0);

  return {
    needle,
    plunger,
    pose: (level, turn) => {
      wheel.rotation.y = WHEEL_TURN * turn;
      ring.rotation.y = LOCK_TURN * turn;
      setTally(tally, level);
    },
  };
}

/** Yellow bolted vessel lying along X with a long window, on a lidded ochre box. */
function buildSulfur(shop: Workshop): Rig {
  for (const x of [-0.36, 0.36]) {
    shop.fix('dark', place(block(0.16, 0.07, 0.78, 0.01), x, 0.035, 0));
  }
  shop.fix('accent', place(block(1.1, 0.39, 0.8, 0.02, 2), 0, 0.255, 0));
  shop.fix('dark', place(block(1.112, 0.014, 0.812), 0, 0.444, 0));
  shop.fix('accent', place(block(1.15, 0.08, 0.85, 0.022, 2), 0, 0.49, 0));
  for (const x of [-0.47, -0.155, 0.155, 0.47]) {
    for (const z of [-0.4, 0.4]) {
      shop.fix('accent', place(block(0.03, 0.35, 0.036, 0.006), x, 0.255, z), 0.86);
    }
  }
  for (const side of [-1, 1]) {
    shop.fix('steel', place(block(0.05, 0.1, 0.024, 0.006), side * 0.155, 0.45, 0.43));
    shop.fix('accent', place(block(0.09, 0.17, 0.44, 0.012), side * 0.31, 0.6, 0));
  }

  const axis = 0.85;
  const half: [number, number][] = [
    [0.27, 0.4], [0.27, 0.443], [0.31, 0.445], [0.31, 0.49],
    [0.25, 0.492], [0.22, 0.515], [0.12, 0.545], [0, 0.555],
  ];
  const mirrored = half.map(([r, y]): [number, number] => [r, -y]).reverse();
  shop.fix('paint', place(lathe([...mirrored, ...half], 72), 0, axis, 0, 0, 0, -QUARTER));
  for (const side of [-1, 1]) {
    const gasket = turned(0.314, 0.012, 0.002, 72);
    shop.fix('dark', place(gasket, side * 0.4675 - 0.006, axis, 0, 0, 0, -QUARTER));
    for (let i = 0; i < 12; i += 1) {
      const angle = (i / 12) * TAU;
      const y = axis + Math.cos(angle) * 0.284;
      const z = Math.sin(angle) * 0.284;
      shop.fix('steel', place(bolt(shop, 0.016, 0.02), side * 0.489, y, z, 0, 0, -side * QUARTER));
    }
  }

  // Window interior: X ±.33, Y .75 to .95, Z .295 to .406, framed proud of the shell.
  shop.fix('dark', place(block(0.68, 0.22, 0.02), 0, axis, 0.285), 0.6);
  for (const side of [-1, 1]) {
    shop.fix('paint', place(block(0.78, 0.05, 0.24, 0.01, 2), 0, axis + side * 0.125, 0.3));
    shop.fix('paint', place(block(0.06, 0.21, 0.24, 0.01, 2), side * 0.36, axis, 0.3));
    const bearing = turned(0.02, 0.012, 0.003, 24);
    shop.fix('steel', place(bearing, side * 0.33, axis, 0.35, 0, 0, side * QUARTER));
    for (let i = 0; i < 7; i += 1) {
      const x = -0.36 + i * 0.12;
      shop.fix('steel', place(bolt(shop, 0.013, 0.012), x, axis + side * 0.125, 0.419, QUARTER));
    }
  }
  for (let i = 0; i <= 4; i += 1) {
    const mark = new BoxGeometry(0.024, 0.006, 0.004);
    shop.fix('dark', place(mark, -0.352, 0.752 + i * 0.0475, 0.421));
  }
  shop.fix('glass', place(new BoxGeometry(0.66, 0.2, 0.006), 0, axis, 0.409));

  const helix = place(coil(0.041, 0.62, 6, 0.007), -0.31, 0, 0, 0, 0, -QUARTER);
  const shaft = place(turned(0.01, 0.65, 0.002, 16), -0.325, 0, 0, 0, 0, -QUARTER);
  const agitator = shop.moving('agitator', 'steel', [helix, shaft], 0, axis, 0.35);
  const heap = powderHeap(0.656, 0.19, 0.106, shop.random);
  const powder = shop.moving('powder', 'bulk', [heap], 0, 0.751, 0.35);

  const needle = addGauge(shop, -0.312, 0.25, 0.399, 0.115);
  addMark(shop, 0.312, 0.25, 0.399, 0.115);
  shop.fix('steel', place(turned(0.02, 0.048, 0.004, 24), 0, 0.25, 0.398, QUARTER));
  const wheel = shop.moving('valve-wheel', 'steel', handwheel(0.1, 0.02), 0, 0.25, 0.43);
  const plunger = addPlunger(shop, 0, 1.085, 0);

  return {
    needle,
    plunger,
    pose: (level, turn, _press, stir) => {
      wheel.rotation.z = -WHEEL_TURN * turn;
      agitator.rotation.x = AGITATOR_TURN * stir;
      setLevel(powder, level);
    },
  };
}

/** Two slim vermilion hermetic drums with over-centre latches on a common spine. */
function buildPhosphor(shop: Workshop): Rig {
  const latches: Mesh[] = [];
  shop.fix('accent', place(block(1.1, 0.05, 0.56, 0.014, 2), 0, 0.05, 0));
  shop.fix('accent', place(block(0.2, 0.8, 0.22, 0.016, 2), 0, 0.47, 0.04));
  for (const y of [0.25, 0.7]) {
    shop.fix('steel', place(block(0.28, 0.035, 0.06, 0.006), 0, y, 0));
  }

  const body: Profile = [
    [0, 0.072], [0.185, 0.072], [0.2, 0.087],
    [0.2, 0.3], [0.208, 0.312], [0.208, 0.334], [0.2, 0.346],
    [0.2, 0.6], [0.208, 0.612], [0.208, 0.634], [0.2, 0.646],
    [0.2, 0.9], [0, 0.9],
  ];
  const lid: Profile = [
    [0, 0.95], [0.205, 0.95], [0.205, 0.985], [0.19, 1.01], [0.13, 1.055], [0.06, 1.08], [0, 1.085],
  ];
  const clamp: Profile = [
    [0.19, 0.9], [0.21, 0.9], [0.218, 0.91], [0.218, 0.945], [0.21, 0.955], [0.19, 0.955],
  ];

  for (const side of [-1, 1]) {
    const cx = side * 0.325;
    shop.fix('dark', place(block(0.12, 0.03, 0.54, 0.006), side * 0.4, 0.015, 0));
    shop.fix('dark', place(turned(0.214, 0.03, 0.006, 56), cx, 0.07, 0));
    shop.fix('paint', place(lathe(body, 56), cx, 0, 0));
    shop.fix('paint', place(lathe(lid, 56), cx, 0, 0), 0.9);
    shop.fix('steel', place(lathe(clamp, 56), cx, 0, 0));
    for (const y of [0.893, 0.962]) {
      shop.fix('dark', place(new TorusGeometry(0.204, 0.007, 8, 56), cx, y, 0, QUARTER));
    }
    shop.fix('steel', place(turned(0.045, 0.05, 0.006), cx, 1.07, 0));

    for (const degrees of [75, 150]) {
      const azimuth = side * degrees * DEGREE;
      const lever = around(block(0.044, 0.15, 0.022, 0.004), 0.226, 0.87, azimuth);
      const keeper = around(block(0.06, 0.03, 0.03, 0.004), 0.21, 0.79, azimuth);
      shop.fix('steel', lever.translate(cx, 0, 0));
      shop.fix('steel', keeper.translate(cx, 0, 0));
    }
    shop.fix('steel', place(block(0.07, 0.05, 0.034, 0.006), cx, 0.925, 0.222));
    shop.fix('steel', place(block(0.05, 0.03, 0.036, 0.005), cx, 0.775, 0.208));
    const pin = place(turned(0.011, 0.084, 0.002, 16), 0.042, 0, 0, 0, 0, QUARTER);
    const arm = place(block(0.04, 0.16, 0.012, 0.003), 0, -0.08, 0.006);
    const grip = place(block(0.062, 0.032, 0.018, 0.005), 0, -0.158, 0.009);
    const name = side < 0 ? 'latch-left' : 'latch-right';
    latches.push(shop.moving(name, 'steel', [pin, arm, grip], cx, 0.925, 0.247));

    shop.fix('dark', place(block(0.13, 0.13, 0.03), cx, 0.475, 0.19));
    addMark(shop, cx, 0.475, 0.203, 0.095);

    const route = new CatmullRomCurve3([
      new Vector3(cx, 1.11, 0),
      new Vector3(cx, 1.17, 0),
      new Vector3(side * 0.27, 1.2, 0),
      new Vector3(side * 0.17, 1.15, 0),
      new Vector3(side * 0.095, 1.02, 0),
      new Vector3(side * 0.04, 0.905, 0),
    ]);
    shop.fix('steel', new TubeGeometry(route, 32, 0.012, 10, false));
  }

  const needle = addGauge(shop, 0, 0.765, 0.149, 0.09);
  const tally = addTally(shop, 0, 0.16, 0.149, 0.44);
  const plunger = addPlunger(shop, 0, 0.86, 0);

  return {
    needle,
    plunger,
    pose: (level, _turn, press) => {
      const angle = -(LATCH_TIGHT + (LATCH_PROUD - LATCH_TIGHT) * (1 - press));
      for (let i = 0; i < latches.length; i += 1) {
        const latch = latches[i];
        if (latch) latch.rotation.x = angle;
      }
      setTally(tally, level);
    },
  };
}

const BUILDERS: Record<DrumVariant, (shop: Workshop) => Rig> = {
  uranium: buildUranium,
  sulfur: buildSulfur,
  phosphor: buildPhosphor,
};

// --------------------------------------------------------------------- public API

/**
 * Builds one prop. The seed (any number; truncated to 32 bits, non-finite = 0)
 * varies wear, surface grain, bolt angles and the powder heap, never dimensions.
 * An unknown variant throws a RangeError before anything is created, because
 * silently showing another hazardous material would misinform the player.
 */
export function sealedDrums(seed: number, variant: DrumVariant): SealedDrums {
  if (!Object.hasOwn(BUILDERS, variant)) {
    throw new RangeError(`sealedDrums: unknown variant "${String(variant)}"`);
  }
  const shop = new Workshop(seed, variant);
  const { needle, plunger, pose } = BUILDERS[variant](shop);
  shop.seal();
  let disposed = false;

  function tick(seconds: number, fill: number, activity: number, reduced: boolean): void {
    if (disposed) return;
    const level = unit(fill);
    const drive = unit(activity);
    const phase = reduced ? HOLD_PHASE : phaseOf(seconds);

    const turn = drive * envelope(phase, 0.02, 0.2, 0.7, 0.84);
    const press = drive * envelope(phase, 0.1, 0.32, 0.74, 0.86);
    const stir = drive * envelope(phase, 0.24, 0.54, 0.62, 0.94);
    const leak = 1 - 0.05 * ease(0.42, 0.78, phase);
    const flutter = reduced ? 1 : 1 + 0.008 * Math.sin(phase * TAU * 43);
    const pressure = drive * envelope(phase, 0.16, 0.42, 0.78, 0.96) * leak * flutter;

    needle.rotation.z = NEEDLE_SWEEP * (1 - 2 * (NEEDLE_REST + NEEDLE_RANGE * pressure));
    const travel = PLUNGER_TRAVEL * press;
    plunger.rod.position.y = plunger.restY - travel;
    plunger.spring.scale.y = (SPRING_LENGTH - travel) / SPRING_LENGTH;
    pose(level, turn, press, stir);
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    shop.dispose();
  }

  tick(0, 0, 0, true);
  return { group: shop.group, tick, dispose };
}
