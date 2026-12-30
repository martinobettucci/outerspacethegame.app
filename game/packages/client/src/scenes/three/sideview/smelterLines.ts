/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import type { SmelterFacts } from '../../../interior/smelter';
import type { Chorus } from './chorus';
import type { Vehicle } from './crew';
import { colours } from './depotVessels';
import type { Plates } from './frame';
import { Kit } from './kit';
import { hue, lamp, shadeless, tug } from './machines';
import type { Matter } from './matter';
import { Lumps } from './mineLines';
import { lookOf } from './mineLooks';
import {
  bayAt, BELT, BUNDLER, CAST, CHARGE, FAN, FEEDS, FURNACE, heatAt, HOIST, HOOD, KNOCK, LADLE, ladleAt, LAUNDER, launderY, lineClock, linesAt, lipAt, MOULD, mouldsAt, pourWheel,
  RACK, racksAt, ROLLERS, RUN, SHED, skipAt, TUG, TUNDISH, WING,
} from './smelterPlan';
import { spindle } from './smelterFurnace';
import { coat } from './smelterShell';
import { glide } from './standby';
import { chance, Streaks } from './water';

/** The two steels: five slim bright bars, or two broad dark slabs. Their number and their size tell them apart before their colour. */
export const steels = {
  steel_l: { color: 0xd3dade, each: 5, size: [0.115, 0.075, 1.08], step: 0.16, pile: { across: 8, up: 5, size: [0.2, 0.15, 1.05], x: 0.255, y: 0.19 } },
  steel_h: { color: 0x68737d, each: 2, size: [0.34, 0.12, 1.08], step: 0.4, pile: { across: 3, up: 3, size: [0.6, 0.28, 1.05], x: 0.68, y: 0.33 } },
} as const;
export type Steel = keyof typeof steels;
export const steelOf = (job: SmelterFacts['job']): Steel | undefined => (job === 'burn' ? undefined : job);
/** Molten metal, seen white in the middle and orange at its edge. */
const HOT = 0xff8a30;
/** Top of the metal in a mould, just under its rim. */
const BED = MOULD.top - 0.005;

/** What stands still in one casting line, from its tundish to its knock-out box. */
export function castingLine(k: Kit, plates: Plates, x: number, n: number, casts: boolean, on: number) {
  const z = LADLE.z, body = 0x59656a;
  k.part('casting line', () => {
    // Rails of the ladle car on both sides of the moulds.
    for (const s of [-1, 1]) k.box('steel', 0x8d9296, [x + 0.95, 0.05, z + s * LADLE.side], [4.1, 0.1, 0.09]);
    // The closed box where moulds come up, and the tundish over it.
    const { from: a, to: b, half, rim } = TUNDISH, low = 0.8;
    for (const s of [-1, 1]) { k.box('machine', body, [x + (MOULD.skirt + a) / 2, low / 2, z + s * (half - 0.02)], [a - MOULD.skirt, low, 0.04]); k.box('machine', 0x6e4a38, [x + (a + b) / 2, rim / 2, z + s * (half - 0.02)], [b - a, rim, 0.05]); }
    k.box('machine', body, [x + (MOULD.skirt + a) / 2, low - 0.02, z], [a - MOULD.skirt, 0.04, 2 * half - 0.08]); k.box('machine', body, [x + MOULD.skirt + 0.02, low / 2, z], [0.04, low, 2 * half]);
    k.box('machine', 0x6e4a38, [x + a + 0.03, (rim + 0.62) / 2, z], [0.06, rim - 0.62, 2 * half]); k.box('machine', 0x6e4a38, [x + b - 0.03, (rim + 0.62) / 2, z], [0.06, rim - 0.62, 2 * half]);
    k.box('steel', coat.brass, [x + (a + b) / 2, rim + 0.005, z + half - 0.02], [b - a + 0.04, 0.03, 0.09]);
    k.box('lamp', new T.Color(HOT).multiplyScalar(casts ? 5 * on : 0), [x + (a + b) / 2, 0.72, z], [b - a - 0.14, 0.06, 2 * half - 0.12], { bevel: 0 });
    // The track of the moulds.
    for (const s of [-1, 1]) k.box('steel', 0x6d777b, [x + (MOULD.skirt + KNOCK.to) / 2, 0.11, z + s * 0.42], [KNOCK.to - MOULD.skirt - 0.2, 0.14, 0.08]);
    for (let p = b + 0.3; p < KNOCK.from; p += 0.9) k.box('steel', coat.iron, [x + p, 0.03, z], [0.12, 0.06, 1.1]);
    // The hood that draws the heat off, with its fan and its duct.
    const { from: h0, to: h1, half: hh, low: hl, high } = HOOD, hx = x + (h0 + h1) / 2;
    k.box('panel', coat.pearl, [hx, (hl + high) / 2, z], [h1 - h0, high - hl, 2 * hh], { bevel: 0.05 }); k.box('paint', coat.brass, [hx, hl + 0.05, z + hh + 0.006], [h1 - h0 - 0.1, 0.06, 0.012], { bevel: 0 });
    for (const q of [h0 + 0.08, h1 - 0.08]) for (const s of [-1, 1]) k.box('paint', coat.iron, [x + q, hl / 2, z + s * (hh - 0.05)], [0.1, hl, 0.09]);
    k.rod('panel', coat.pearl, [hx, high, z], [hx, high + 0.4, z], 0.6, 0.24, 26); k.rod('panel', coat.frost, [hx, high + 0.38, z], [hx, 11.15, z], 0.24, 0.24, 20);
    for (const y of [3.6, 6, 8.4]) k.rod('paint', coat.brass, [hx, y, z], [hx, y + 0.08, z], 0.29, 0.29, 20);
    k.box('shade', 0x14191c, [x + 4.75, 1.28, z + hh + 0.01], [0.34, 0.3, 0.02], { bevel: 0 }); lamp(k, hue.warm, 2.4 * on, [x + 4.75, 1.28, z + hh + 0.024], [0.26, 0.05, 0.006]);
    // The knock-out box: moulds go in on its left, steel leaves on its right, at the back.
    const { from: c, to: d, near, far, high: top } = KNOCK, w = d - c, kx = x + (c + d) / 2, back = ROLLERS.z + ROLLERS.half + 0.06, mz = (near + far) / 2, y0 = 0.55, y1 = 1.1;
    k.box('machine', 0x66553f, [kx, top / 2, near - 0.04], [w, top, 0.08], { bevel: 0.02 }); k.box('machine', 0x66553f, [kx, top - 0.04, mz], [w, 0.08, near - far], { bevel: 0.02 }); k.box('machine', 0x66553f, [kx, top / 2, far + 0.03], [w, top, 0.06]);
    for (const [px, mouth] of [[c + 0.03, true], [d - 0.03, false]] as const) {
      if (mouth) k.box('machine', 0x5a4b38, [x + px, (0.62 + top) / 2, (near + back) / 2], [0.06, top - 0.62, near - back]); else k.box('machine', 0x5a4b38, [x + px, top / 2, (near + back) / 2], [0.06, top, near - back]);
      if (mouth) k.box('machine', 0x5a4b38, [x + px, 0.31, (z - 0.66 + back) / 2], [0.06, 0.62, z - 0.66 - back]);
      k.box('machine', 0x5a4b38, [x + px, y0 / 2 - 0.02, ROLLERS.z], [0.06, y0 - 0.1, 2 * ROLLERS.half]); k.box('machine', 0x5a4b38, [x + px, (y1 + top) / 2, ROLLERS.z], [0.06, top - y1, 2 * ROLLERS.half]);
    }
    for (let i = 0; i < 5; i++) k.box('paint', i % 2 ? hue.dark : hue.hazard, [x + c + 0.14 + i * 0.28, 1.38, near + 0.006], [0.28, 0.1, 0.012], { bevel: 0 });
    lamp(k, hue.warm, 3 * on, [kx, 1.16, near + 0.008], [0.5, 0.08, 0.01]);
    plates.put(String(n), [kx, 0.72, near + 0.012], 0.6);
  });
  spindle(k, pourWheel(x), 0x8f3b22);
}

/** The channel of the molten metal, with one spout over each ladle. */
export function launder(k: Kit, level: number, casts: boolean, on: number) {
  const { bend, z, half, spout } = LAUNDER, at = linesAt(level), last = at.at(-1)!, metal = new T.Color(HOT).multiplyScalar(casts ? 6 * on : 0);
  /** A trough between two points of its floor, open on top, with what runs in it. */
  const trough = (a: readonly [number, number, number], b: readonly [number, number, number], wide: number) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], long = Math.hypot(dx, dy, dz), flat = Math.hypot(dx, dz), yaw = Math.atan2(-dz, dx), pitch = Math.atan2(dy, flat), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] as const, nx = -dz / flat, nz = dx / flat;
    const rot = new T.Euler().setFromQuaternion(new T.Quaternion().setFromEuler(new T.Euler(0, yaw, pitch, 'YZX'))), r = [rot.x, rot.y, rot.z] as const;
    k.box('concrete', 0x6e4a38, [mid[0], mid[1] - 0.06, mid[2]], [long, 0.1, wide * 2], { rot: r, bevel: 0.01 });
    for (const s of [-1, 1]) k.box('machine', coat.iron, [mid[0] + s * nx * wide, mid[1] + 0.02, mid[2] + s * nz * wide], [long, 0.26, 0.06], { rot: r, bevel: 0.01 });
    k.box('lamp', metal, [mid[0], mid[1] + 0.06, mid[2]], [long, 0.04, wide * 2 - 0.07], { rot: r, bevel: 0 });
  };
  k.part('casting line', () => {
    trough([19.25, LAUNDER.y, -10], [bend, LAUNDER.y - 0.08, z], half - 0.05);
    trough([bend - 0.12, launderY(bend, level), z], [last + 0.24, launderY(last, level), z], half);
    k.box('machine', coat.iron, [last + 0.26, launderY(last, level) + 0.02, z], [0.05, 0.28, half * 2]);
    for (const x of at) trough([x, launderY(x, level), z + half + 0.02], [x, spout.y, spout.z], 0.15);
    const legs = [21.4, ...at.flatMap((x) => [x + 3.4, x + 6.9])].filter((x) => x < last + 0.2);
    for (const x of [...legs, last - 0.5]) { k.rod('paint', coat.iron, [x, 0, z], [x, launderY(x, level) - 0.12, z], 0.05, 0.05, 9); k.box('steel', hue.dark, [x, 0.02, z], [0.22, 0.04, 0.22]); }
  });
}

/** Rollers at the back, the bundler, and the few rollers up to the bed of the tug. */
export function dispatch(k: Kit, level: number, on: number) {
  const B = bayAt(level), a = linesAt(level)[0]! + KNOCK.from + 0.25, { z, y, half } = ROLLERS, b = B + BUNDLER.from + 0.5, { from, to, near, far, high } = BUNDLER;
  k.part('casting line', () => {
    for (const s of [-1, 1]) k.box('steel', 0x6d777b, [(a + b) / 2, y - 0.12, z + s * (half - 0.03)], [b - a, 0.12, 0.05]);
    for (let x = a + 0.1; x < b; x += 0.42) k.rod('steel', 0x9aa3a6, [x, y - 0.05, z - half + 0.05], [x, y - 0.05, z + half - 0.05], 0.05, 0.05, 9);
    for (let x = a + 0.3; x < b; x += 2.3) for (const s of [-1, 1]) k.box('paint', coat.iron, [x, (y - 0.18) / 2, z + s * (half - 0.03)], [0.08, y - 0.18, 0.05]);
    const w = to - from, x = B + (from + to) / 2, m = (near + far) / 2;
    k.box('machine', 0x4d6069, [x, high / 2, near - 0.04], [w, high, 0.08]); k.box('machine', 0x4d6069, [x, high / 2, far + 0.03], [w, high, 0.06]); k.box('machine', 0x4d6069, [x, high - 0.05, m], [w, 0.1, near - far]);
    for (const s of [from + 0.03, to - 0.03]) { k.box('machine', 0x42545c, [B + s, (1.35 + high) / 2, m], [0.06, high - 1.35, near - far]); k.box('machine', 0x42545c, [B + s, high / 2, near - 0.17], [0.06, high, 0.3]); k.box('machine', 0x42545c, [B + s, 0.24, m], [0.06, 0.48, near - far]); }
    for (const s of [-0.6, 0.6]) { k.box('paint', hue.hazard, [x + s, high + 0.05, m], [0.14, 0.1, near - far]); k.box('paint', hue.hazard, [x + s, high / 2, near + 0.02], [0.14, high, 0.04]); }
    lamp(k, hue.warm, 4 * on, [x, high - 0.22, near + 0.01], [0.8, 0.06, 0.02]);
    for (let q = to + 0.1; q < 3.74; q += 0.3) k.rod('steel', 0x9aa3a6, [B + q, y - 0.05, z - 0.25], [B + q, y - 0.05, z + 0.85], 0.05, 0.05, 9);
    for (const s of [-0.27, 0.87]) { k.box('steel', 0x6d777b, [B + (to + 3.74) / 2, y - 0.12, z + s], [3.74 - to, 0.12, 0.04]); for (const q of [to + 0.15, 3.66]) k.box('paint', coat.iron, [B + q, (y - 0.18) / 2, z + s], [0.08, y - 0.18, 0.04]); }
  });
}

/** Racks of finished steel in the bay. They fill tier after tier with the stock of the colony. */
export function racks(m: Matter, root: T.Group, k: Kit, level: number, steel: Steel | undefined) {
  const all = racksAt(level), { half, deep, tier, z } = RACK;
  all.forEach(({ x, y }, i) => k.part('steel rack ' + (i + 1), () => {
    for (const s of [-1, 1]) for (const d of [-1, 1]) k.box('paint', hue.upright, [x + s * (half - 0.04), y + tier / 2 - (y ? 0 : 0.0), z + d * (deep - 0.05)], [0.08, tier - 0.01, 0.1]);
    for (const d of [-1, 1]) k.box('paint', hue.beam, [x, y + 0.13, z + d * (deep - 0.06)], [2 * half - 0.17, 0.12, 0.07]);
    for (let j = 0; j < 5; j++) k.box('steel', 0x7d878a, [x - 0.8 + j * 0.4, y + 0.215, z], [0.09, 0.04, 2 * deep - 0.04]);
  }));
  if (!steel) return () => false;
  const { across, up, size, x: dx, y: dy } = steels[steel].pile, piece = new Kit();
  piece.part('steel pile', () => {
    piece.box('steel', 0xffffff, [0, 0, 0], size, { bevel: steel === 'steel_l' ? 0.012 : 0.03 });
    // A slab carries a broad stamp on its end, a bar a small dot.
    if (steel === 'steel_h') { piece.box('paint', 0xd0a01c, [0, 0, size[2] / 2 + 0.003], [0.3, 0.09, 0.006], { bevel: 0 }); piece.box('paint', 0x15181a, [0, 0, size[2] / 2 + 0.007], [0.1, 0.09, 0.004], { bevel: 0 }); }
    else piece.box('paint', 0x3f7f98, [0, 0, size[2] / 2 + 0.003], [0.06, 0.06, 0.006], { bevel: 0 });
  });
  const places = all.flatMap(({ x, y }) => Array.from({ length: across * up }, (_, i) => new T.Matrix4().makeTranslation(x + ((i % across) - (across - 1) / 2) * dx, y + 0.24 + size[1] / 2 + Math.floor(i / across) * dy, z)));
  const pile = m.copies(piece, 'Steel pile', places, places.map((_, i) => new T.Color(steels[steel].color).multiplyScalar(0.8 + 0.2 * chance(i, 3)).getHex()));
  root.add(pile);
  let shown = -1;
  return (share: number) => {
    const count = Math.min(places.length, Math.ceil(share * places.length - 1e-9));
    if (count === shown) return false;
    shown = count;
    pile.traverse((o) => { if (o instanceof T.InstancedMesh) o.count = count; });
    return true;
  };
}

/** Pieces that all move, in one draw for each matter. They begin and end inside something closed. */
class Pieces {
  readonly meshes: T.InstancedMesh[];
  private readonly m = new T.Matrix4(); private readonly q = new T.Quaternion(); private readonly p = new T.Vector3(); private readonly s = new T.Vector3();
  constructor(readonly count: number, meshes: (count: number) => T.InstancedMesh[]) { this.meshes = meshes(count); for (const o of this.meshes) { o.frustumCulled = false; o.castShadow = false; } }
  /** `place` puts each one and gives its size: 0 leaves it out. */
  set(place: (i: number, p: T.Vector3, q: T.Quaternion) => number) {
    for (let i = 0; i < this.count; i++) { const k = place(i, this.p, this.q.identity()); this.m.compose(this.p, this.q, this.s.setScalar(k)); for (const o of this.meshes) o.setMatrixAt(i, this.m); }
    for (const o of this.meshes) o.instanceMatrix.needsUpdate = true;
  }
  tint(i: number, c: T.Color) { for (const o of this.meshes) o.setColorAt(i, c); }
  painted() { for (const o of this.meshes) if (o.instanceColor) o.instanceColor.needsUpdate = true; }
}
const drawn = (m: Matter, name: string, draw: (k: Kit) => void) => (count: number) => { const k = new Kit(); draw(k); return k.geometries().map(([stuff, g], i) => { const o = new T.InstancedMesh(g, m.of(stuff), count); o.name = name; o.receiveShadow = true; if (!i && Kit.witness) o.userData.each = k.volumes; return o; }); };
/** Light added over a piece that is hot. Cold, it adds nothing. */
const shine = (shape: T.BufferGeometry) => (count: number) => {
  const o = new T.InstancedMesh(shape, new T.MeshBasicMaterial({ toneMapped: false, transparent: true, blending: T.AdditiveBlending, depthWrite: false }), count);
  o.name = 'Heat';
  o.setColorAt(0, new T.Color(0));
  return [o];
};
const heatInk = (heat: number, out: T.Color) => out.setRGB(5.4 * heat, 2.5 * heat ** 1.7, 0.9 * heat ** 3);

/** Everything that follows the output: bell, bucket, belts, ladles, moulds, streams and fans on one clock.
 * While a stock burns only the belt and the flames move. */
export function moving(m: Matter, root: T.Group, heard: Chorus, level: number, { job, feeds }: Pick<SmelterFacts, 'job' | 'feeds'>) {
  const at = linesAt(level), steel = steelOf(job), make = (name: string, part: string, draw: (k: Kit) => void) => { const k = new Kit(); k.part(part, () => draw(k)); const o = shadeless(m.mesh(k, name)); root.add(o); return o; };
  const { side: B, z: HZ } = HOIST, h = B / 2;
  const bucket = make('Bucket', 'bucket', (k) => {
    k.box('machine', 0x7d5a34, [0, -h + 0.03, 0], [B, 0.06, B]);
    for (const s of [-1, 1]) { k.box('machine', 0x7d5a34, [s * (h - 0.03), 0, 0], [0.06, B, B]); k.box('machine', 0x86633c, [0, 0, s * (h - 0.03)], [B - 0.12, B, 0.06]); k.box('paint', hue.hazard, [0, h - 0.06, s * (h + 0.004)], [B - 0.06, 0.08, 0.012], { bevel: 0 }); k.rod('steel', hue.steel, [0, 0, s * (h - 0.01)], [0, 0, s * 0.6], 0.034, 0.034, 10); }
  });
  const ropes = [-1, 1].map((s) => { const o = make('Rope', 'rope', (k) => k.rod('steel', 0x26292b, [0, 0, 0], [0, 1, 0], 0.012, 0.012, 6)); o.rotation.z = -Math.atan2(HOIST.high.x - HOIST.low.x, HOIST.high.y - HOIST.low.y); o.position.z = HZ + s * 0.62; return o; });
  const bell = make('Bell', 'bell', (k) => { k.rod('steel', 0x8a7a62, [0, 0, 0], [0, 0.34, 0], 1.12, 0.12, 34); k.rod('steel', 0xaab2b4, [0, 0.34, 0], [0, 2.75, 0], 0.045, 0.045, 12); });
  bell.position.set(FURNACE.x, FURNACE.hopper.y - 0.02, FURNACE.z);
  const wheel = make('Fan', 'fan blades', (k) => { k.rod('machine', hue.dark, [0, 0, -0.1], [0, 0, 0.14], 0.17, 0.13, 18); for (let i = 0; i < 7; i++) { const a = (i * Math.PI * 2) / 7; k.box('steel', 0xb9c1c3, [Math.cos(a) * 0.47, Math.sin(a) * 0.47, 0], [0.64, 0.2, 0.03], { rot: [0.45, 0, a], bevel: 0 }); } });
  wheel.position.set(FAN.x, FAN.y, FAN.z);
  const cars = at.map((x) => {
    const car = make('Ladle car', 'ladle car', (k) => {
      const { side, beam } = LADLE, y = LADLE.y;
      for (const s of [-1, 1]) {
        for (const w of [-0.32, 0.32]) k.rod('steel', hue.dark, [w, 0.2, s * side - 0.03], [w, 0.2, s * side + 0.03], 0.09, 0.09, 16);
        k.box('paint', coat.brass, [0, 0.36, s * side], [0.92, 0.16, 0.08]); k.box('paint', coat.brass, [0, (0.44 + y + 0.12) / 2, s * side], [0.2, y + 0.12 - 0.44, 0.08]); k.box('machine', hue.dark, [0, y, s * side], [0.26, 0.26, 0.1]);
        k.box('paint', coat.brass, [beam / 2 - 0.04, 1.07, s * side], [-beam - 0.12, 0.1, 0.07]);
      }
      k.box('paint', coat.brass, [beam, 1.07, 0], [0.09, 0.1, 2 * side + 0.07]); k.box('machine', 0x59656a, [beam, 1.2, side - 0.12], [0.16, 0.15, 0.2]);
    });
    const pot = make('Ladle', 'ladle', (k) => {
      const { r, low, rim } = LADLE;
      k.rod('machine', 0x4d4a47, [0, low, 0], [0, rim - 0.12, 0], r - 0.09, r - 0.01, 28); k.add('machine', 0x5b5650, new T.CylinderGeometry(r, r - 0.01, 0.14, 28, 1, true).translate(0, rim - 0.07, 0)); k.add('machine', 0x2b2927, new T.CylinderGeometry(r - 0.03, r - 0.03, 0.14, 28, 1, true).scale(-1, 1, 1).translate(0, rim - 0.07, 0));
      for (const y of [low + 0.12, 0.02, rim - 0.15]) k.rod('steel', coat.brass, [0, y - 0.03, 0], [0, y + 0.03, 0], r + 0.01, r + 0.01, 28);
      for (const s of [-1, 1]) k.rod('steel', hue.steel, [0, 0, s * (r - 0.02)], [0, 0, s * (LADLE.side - 0.056)], 0.07, 0.07, 14);
    });
    return { x, car, pot };
  });
  // The surface of the metal in each ladle, then what runs and falls.
  const bath = new Pieces(at.length, shine(new T.CylinderGeometry(LADLE.r - 0.04, LADLE.r - 0.04, 0.02, 24)));
  const streams = new Streaks(at.length * 60, HOT, [0.045, 0.16, 0.045]), run = new Streaks(40 + 50 * level, 0xffc27a, [0.22, 0.015, 0.05]), puff = new Streaks(26, 0xff9a3c, [0.07, 0.2, 0.07]);
  const spec = steel && steels[steel], SHOWN = MOULD.shown + 1, moulds = new Pieces(at.length * SHOWN, drawn(m, 'Moulds', (k) => {
    // The cast lies on the floor of its groove, whatever its thickness.
    const floor = BED - (spec ? spec.size[1] : 0.075) - 0.004, wall = MOULD.top - floor;
    k.box('machine', 0x4b4642, [0, (0.19 + floor) / 2, 0], [0.8, floor - 0.19, 1.2], { bevel: 0.02 });
    for (const s of [-1, 1]) { k.box('machine', 0x57514c, [0, floor + wall / 2, s * 0.572], [0.8, wall, 0.056], { bevel: 0.01 }); k.rod('steel', 0x8d9296, [0.25 * s, 0.24, -0.5], [0.25 * s, 0.24, 0.5], 0.05, 0.05, 8); }
    const n = spec ? spec.each : 5, step = spec ? spec.step : 0.16;
    for (let i = 0; i <= n; i++) k.box('machine', 0x57514c, [(i - n / 2) * step, floor + wall / 2, 0], [0.03, wall, 1.088], { bevel: 0 });
  }));
  // A cast rides from its knock-out box to the bundler behind every other line, one after the other.
  // Twice that way is the step between two lines: each cast comes out in a gap between those of the others.
  const WAY = WING / 2, end = bayAt(level) + BUNDLER.from + 0.5, trips = at.map((x) => Math.ceil((end - x - KNOCK.from - 0.75) / WAY) + 1), sets = trips.flatMap((n, i) => Array.from({ length: n }, (_, j) => ({ i, j })));
  const bars = spec && new Pieces((at.length * SHOWN + sets.length) * spec.each, drawn(m, 'Cast steel', (k) => k.box('steel', 0xffffff, [0, 0, 0], spec.size, { bevel: 0.015 }))), heat = spec && new Pieces(at.length * SHOWN * spec.each, shine(new T.BoxGeometry(...spec.size.map((v) => v + 0.012)))), ink = new T.Color();
  if (bars) for (let i = 0; i < bars.count; i++) bars.tint(i, ink.set(spec.color).multiplyScalar(0.8 + 0.2 * chance(i, 2)));
  for (const p of [bath, moulds, bars, heat]) if (p) root.add(...p.meshes);
  root.add(streams.mesh, run.mesh, puff.mesh);

  // The charge on the belt, in the air and in the bucket. While a stock burns, its drums ride there.
  const kinds = steel ? feeds.flatMap(({ resource }, i) => (resource === 'uranium' ? [] : [{ from: FEEDS[i]!.x, look: lookOf(resource) }])) : [], EACH = 26, far = BELT.to + 0.5;
  const lumps = kinds.length ? new Lumps(m, kinds.length * EACH + 34, (i) => { const { look } = kinds[i < kinds.length * EACH ? Math.floor(i / EACH) : i % kinds.length]!; return i % 3 ? look.stone : look.vein; }, 0.085) : undefined;
  const good = !steel && feeds[0] ? feeds[0].resource : undefined, DRUM = 1.05, drums = good ? new Pieces(Math.ceil((far - FEEDS[0].x) / DRUM) + 1, drawn(m, 'Drums', (k) => { const [shell] = colours(good); k.rod('paint', shell, [0, 0, 0], [0, 0.42, 0], 0.2, 0.2, 20); for (const y of [0.02, 0.2, 0.4]) k.rod('steel', 0x8d9296, [0, y - 0.012, 0], [0, y + 0.012, 0], 0.212, 0.212, 20); })) : undefined;
  if (lumps) root.add(lumps.mesh);
  if (drums) root.add(...drums.meshes);

  let clock = 2, spin = 0, now = 0, hot = 0, first = true;
  /** `dt` in seconds of the room, `pace` from 0 to 1. `direct`: that pace at once. */
  return function pose(dt: number, pace: number, direct = false) {
    now = first || direct ? pace : glide(now, pace, dt);
    hot = first || direct ? Number(pace > 0) : glide(hot, Number(pace > 0), dt);
    first = false;
    clock += dt * now;
    // Nothing of the furnace turns while a stock burns in its place.
    const smelts = steel ? clock : 0, skip = skipAt(steel ? clock : HOIST.fill * 0.5), run0 = heard.speed('belt', clock);
    bucket.position.set(skip.x, skip.y, HZ); bucket.rotation.z = -skip.tip * HOIST.tip;
    const { low, high } = HOIST, long = Math.hypot(high.x - low.x, high.y - low.y), left = long + 0.27 - skip.rolled;
    ropes.forEach((o) => { o.position.x = skip.x; o.position.y = skip.y; o.scale.y = left; });
    bell.position.y = FURNACE.hopper.y - 0.02 - 0.36 * (steel ? skip.bell : 0);
    heard.motor('belt', 'belt', [6.5, BELT.top, BELT.z], run0, 1, 0.3);
    if (steel) {
      spin += dt * now * 5;
      wheel.rotation.z = -spin;
      heard.motor('hoist', 'room/rail', [skip.x, skip.y, HZ], heard.speed('hoist', skip.rolled), 1, 0.42);
      if (heard.passes('tip', skip.tip, 0.6)) heard.strike('tip', [high.x, high.y, HZ], 0.8);
      if (heard.passes('bell', skip.bell, 0.9)) heard.strike('release', [FURNACE.x, FURNACE.hopper.y, HZ], 0.5);
      if (level > 2 && skip.bell > 0.2 && now > 0) heard.voice({ id: 'relief', clip: 'relief', at: [18.6, 9.2, -10.7], power: 0.3 * skip.bell });
      heard.motor('blast', 'fan', [FAN.x, FAN.y, FAN.z], heard.speed('blast', spin), 5, 0.34);
      if (now > 0) heard.voice({ id: 'furnace', clip: 'furnace', at: [FURNACE.x, 2.4, FURNACE.z + 2], power: 0.3 + 0.3 * now });
    }
    const flows = steel && now > 0.02;
    cars.forEach(({ x, car, pot }, i) => {
      const t = lineClock(smelts, i, at.length), l = ladleAt(t), id = 'line-' + (i + 1);
      car.position.set(x + l.x, 0, LADLE.z); pot.position.set(x + l.x, LADLE.y, LADLE.z); pot.rotation.z = -l.tilt * LADLE.tilt;
      if (!steel) return;
      heard.motor(id + '-car', 'room/rail', [x + l.x, 0.6, LADLE.z], heard.speed(id + '-car', l.x), 0.9, 0.3);
      heard.motor(id + '-moulds', 'rolling', [x + 5.5, 0.4, LADLE.z], heard.speed(id + '-moulds', mouldsAt(t)), 0.35, 0.3);
      const index = mouldsAt(t) % 1;
      if (heard.passes(id + '-cast', index, MOULD.last % 1))
        heard.strike(steel === 'steel_l' ? 'bar' : 'slab', [x + KNOCK.from + 0.75, ROLLERS.y, ROLLERS.z], 0.6);
      if (flows && l.pours) heard.voice({ id: id + '-steam', clip: 'room/steam', at: [x + MOULD.first, MOULD.top, LADLE.z], power: 0.34 * Math.sqrt(now) });
      if (flows && (l.fills || l.pours)) heard.voice({ id: id + '-pour', clip: 'pour', at: [x + l.x + (l.pours ? 0.5 : 0), 1.6, LADLE.z], power: 0.42 });
    });
    if (steel) heard.motor('rollers', 'room/rollers', [bayAt(level) - 0.2, ROLLERS.y, ROLLERS.z], heard.speed('rollers', clock), 1, 0.2);
    const here = (i: number) => { const x = at[i]!, t = lineClock(smelts, i, at.length); return { x, t, l: ladleAt(t), steps: mouldsAt(t) }; }, lines = at.map((_, i) => here(i));
    // A bath seen over the rim: it sinks as the ladle empties.
    bath.set((i, p, q) => { const { x, l } = lines[i]!; p.set(x + l.x, LADLE.y + LADLE.rim - 0.13 - 0.02, LADLE.z); if (l.tilt > 0.02) p.set(x + l.x + Math.sin(l.tilt * LADLE.tilt) * (LADLE.rim - 0.13), LADLE.y + Math.cos(l.tilt * LADLE.tilt) * (LADLE.rim - 0.13), LADLE.z); q.setFromAxisAngle(FORWARD, -l.tilt * LADLE.tilt); return steel ? 1 : 0; });
    lines.forEach(({ l }, i) => bath.tint(i, heatInk(steel ? hot * (0.25 + 0.75 * l.level) : 0, ink)));
    bath.painted();
    streams.set((i, p) => {
      const n = Math.floor(i / 60), { x, l } = lines[n]!, u = (chance(i, 1) + clock * 2.1) % 1, j = (chance(i, 2) - 0.5) * 0.09, g = (chance(i, 3) - 0.5) * 0.14;
      if (!flows || !(l.fills || l.pours)) return 0;
      if (l.fills) { p.set(x + j, LAUNDER.spout.y + 0.05 - u * (0.24 + 0.5 * (1 - l.level)), LAUNDER.spout.z + g + 0.02 + 0.06 * u); return 1; }
      const lip = lipAt(l); p.set(x + lip.x + 0.03 + j * 0.6 + 0.05 * u, lip.y - u * (lip.y - TUNDISH.rim + 0.12), LADLE.z + g); return 1;
    });
    const reach = at.at(-1)! - LAUNDER.bend;
    run.set((i, p) => { const u = (chance(i, 1) + (clock * 0.7) / reach) % 1, x = LAUNDER.bend + u * reach; p.set(x, launderY(x, level) + 0.1, LAUNDER.z + (chance(i, 2) - 0.5) * 0.34); return flows ? 0.6 + 0.4 * chance(i, 4) : 0; });
    puff.set((i, p) => { const u = (chance(i, 1) + clock * 1.3) % 1, a = chance(i, 2) * 6.28, r = 0.5 * chance(i, 3); p.set(FURNACE.x + Math.cos(a) * r, FURNACE.hopper.rim - 0.1 + u * 0.9, FURNACE.z + Math.sin(a) * r); return flows && skip.bell > 0.15 ? skip.bell * (1 - u) : 0; });
    /** Where a mould is: hidden and low at -1, under the tundish at 0, then one place further with each cast. */
    const mould = (n: number, p: T.Vector3) => { const { x, steps } = lines[Math.floor(n / SHOWN)]!, place = (n % SHOWN) - 1 + (steps - Math.floor(steps)); p.set(x + MOULD.first + MOULD.pitch * place, 0, LADLE.z); return place; };
    moulds.set((i, p) => (mould(i, p) > MOULD.last ? 0 : 1));
    if (bars && heat && spec) {
      const inMould = at.length * SHOWN * spec.each, spot = (i: number, p: T.Vector3) => { const n = Math.floor(i / spec.each), place = mould(n, p), { l, t } = lines[Math.floor(n / SHOWN)]!; p.x += ((i % spec.each) - (spec.each - 1) / 2) * spec.step; p.y = BED - spec.size[1] / 2; return place > MOULD.last ? -1 : place > 0.001 || (place > -0.5 && ((t % CAST) + CAST) % CAST > 11.5 && l.level < 0.9) ? place : -1; };
      bars.set((i, p) => {
        if (i < inMould) return spot(i, p) < 0 ? 0 : 1;
        const { i: n, j } = sets[Math.floor((i - inMould) / spec.each)]!, { x } = lines[n]!, trip = lineClock(smelts, n, at.length) / CAST, u = ((trip + j) % trips[n]!) * WAY, px = x + KNOCK.from + 0.75 + u;
        p.set(px + ((i % spec.each) - (spec.each - 1) / 2) * spec.step, ROLLERS.y + spec.size[1] / 2 + 0.004, ROLLERS.z);
        return px > end ? 0 : 1;
      });
      heat.set((i, p) => (spot(i, p) < 0 ? 0 : 1));
      const q = new T.Vector3();
      for (let i = 0; i < inMould; i++) heat.tint(i, heatInk(hot * heatAt(Math.max(0, spot(i, q))), ink));
      heat.painted();
    }
    const base = kinds.length * EACH;
    lumps?.set((i, p) => {
      if (i < base) {
        const { from } = kinds[Math.floor(i / EACH)]!, way = far - from, s = (((i % EACH) / EACH + chance(i, 1) * 0.03 + (clock * RUN) / way) % 1) * way, fall = Math.min(1, s / 0.4);
        p.set(from + s, BELT.top + 0.05 + 0.2 * (1 - fall * fall), BELT.z + (chance(i, 2) - 0.5) * 0.32);
        return p.x > CHARGE.from + 0.1 ? 0 : 1;
      }
      const j = i - base, a = chance(i, 3) - 0.5, b = chance(i, 4) - 0.5;
      // Ten fly from the box into the bucket. The others are its load, and pour out of it at the top.
      if (j < 10) { const u = (chance(i, 5) + clock * 1.6) % 1; p.set(CHARGE.to - 0.05 + u * 0.52, 1.7 + 0.1 * u - 0.72 * u * u, HZ + a * 0.5); return skip.fills && now > 0 ? 1 : 0; }
      const u = (j - 10) / 24, v = Math.min(1, Math.max(0, (1 - skip.load) * 1.6 - u * 0.6));
      if (skip.falls && v > 0) { const edge = high.x + h * Math.sin(HOIST.tip) + h * Math.cos(HOIST.tip); p.set(edge + 0.06 + 0.5 * v + a * 0.16, high.y - 0.45 - (high.y - 0.45 - FURNACE.hopper.rim + 0.25) * v * v, HZ + b * 0.6); return v < 1 ? 1 : 0; }
      const heap = -h + 0.12 + skip.load * 0.62 + 0.08 * chance(i, 6), across = a * 0.66, ang = -skip.tip * HOIST.tip;
      p.set(skip.x + across * Math.cos(ang) - heap * Math.sin(ang), skip.y + across * Math.sin(ang) + heap * Math.cos(ang), HZ + b * 0.62);
      return skip.load > u ? 1 : 0;
    });
    if (drums) {
      heard.motor('drums', 'room/drums', [(FEEDS[0].x + far) / 2, BELT.top, BELT.z], run0, 1, 0.4);
      drums.set((i, p) => {
        const way = drums.count * DRUM, s = (i * DRUM + clock * RUN) % way;
        p.set(FEEDS[0].x + s, BELT.top + 0.002, BELT.z);
        if (heard.passes('feed-' + i, p.x, far)) heard.strike('flap', [far, BELT.top, BELT.z], 0.42);
        return p.x > far ? 0 : 1;
      });
    }
  };
}
const FORWARD = new T.Vector3(0, 0, 1);

/** Bed of the tug, and the bundle that goes from the closed bundler to the closed shed. */
export function steelTug(m: Matter, root: T.Group, level: number, steel: Steel, heard: Chorus): Vehicle {
  const machine = tug(m, 0xa89a78), B = bayAt(level), k = new Kit(), { each, size, step, color } = steels[steel];
  k.part('bed rollers', () => { for (let i = 0; i < 4; i++) k.rod('steel', 0x9aa3a6, [-0.62, 0.065, -0.45 + i * 0.3], [0.62, 0.065, -0.45 + i * 0.3], 0.05, 0.05, 9); });
  machine.bed.add(shadeless(m.mesh(k, 'Bed rollers')));
  const rows = steel === 'steel_l' ? 3 : 2, bundle = new Pieces(each * rows, drawn(m, 'Bundle', (d) => { d.box('steel', new T.Color(color), [0, 0, 0], size, { bevel: 0.015 }); d.box('paint', hue.hazard, [0, 0, 0.3], [size[0] + 0.012, size[1] + 0.012, 0.05], { bevel: 0 }); d.box('paint', hue.hazard, [0, 0, -0.3], [size[0] + 0.012, size[1] + 0.012, 0.05], { bevel: 0 }); }));
  root.add(...bundle.meshes);
  return {
    machine, motor: 'room/cart',
    tick({ x, z, tag, since, back }) {
      const slide = (a: number, b: number) => T.MathUtils.smootherstep(since, a, b), here = bundleAt({ x, z, tag, back }, B, slide);
      if (heard.passes('strap', tag === 'load' ? since : 0, 4))
        heard.strike('strap', [here.x, ROLLERS.y, here.z], 0.56);
      bundle.set((i, p) => { p.set(here.x + ((i % each) - (each - 1) / 2) * step, ROLLERS.y + size[1] / 2 + 0.006 + Math.floor(i / each) * (size[1] + 0.008), here.z); return here.shown ? 1 : 0; });
    },
  };
}
/** Where the bundle is at one moment of the round of the tug. It is out of sight only inside the bundler or the shed. */
export function bundleAt({ x, z, tag, back }: { x: number; z: number; tag: string; back: boolean }, B: number, slide: (a: number, b: number) => number) {
  const bed = z + 0.18, inside = B + BUNDLER.to - 0.46, shed = B + (SHED.from + SHED.to) / 2;
  if (tag === 'load') return { x: T.MathUtils.lerp(inside, x, slide(4, 10)), z: bed, shown: true };
  if (tag === 'unload') return { x: T.MathUtils.lerp(x, shed, slide(2.5, 8.5)), z: bed, shown: true };
  return { x, z: bed, shown: !back };
}
/** With nobody at its wheel the tug stands at its loading place. */
export function parkedTug(m: Matter, root: T.Group, level: number) {
  const { root: o } = tug(m, 0xa89a78);
  o.rotation.y = Math.PI; o.position.set(bayAt(level) + TUG.x, 0, TUG.z - 0.95);
  root.add(o);
}
