/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §§14.207, 14.237 | docs/ANIMATION.md §40 */
/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import type { CrystalResource } from '@atg/shared';
import * as T from 'three';
import { cuts } from '../architecture/factoryCycles';
import type { Chorus } from './chorus';
import { armOf, bedOf } from './crystalBed';
import { pieceGeometry, tint } from './crystalLooks';
import {
  ageOf, ARMS, armsOf, beamAt, BED, breakOf, CHUTE, COLUMN, COOLANT, DISH, EXIT, flockOf, LAP, lifeOf, pieceAt, ROLL, ROLLS, rollsAt, shiftOf, SIZES, smooth, SORTER, SPIRES, STOREYS, strokeAt, TOWERS, WASHER,
} from './crystalPlan';
import { Kit, type V3 } from './kit';
import { hue, lamp, shadeless } from './machines';
import type { Matter } from './matter';
import { levelOf } from './sidePlan';
import { glide } from './standby';
import { chance, Streaks } from './streaks';

const { x: BX, z: BZ } = BED;

/** Chute, rollers, washer and sorter: what stands still of the line. */
export function collector(k: Kit, on: number) {
  const { z, top, half } = ROLLS, { from, to } = CHUTE;
  k.part('chute', () => {
    // It runs along its own axis, from the rim of the bed to the left end of the rollers.
    const start = 0.27, drop = from[1] - to[1], flat = Math.hypot(to[0] - from[0], to[2] - from[2]) - start, tilt = -Math.atan2(drop, flat), a = { rot: [0, 0, tilt] as V3 }, long = Math.hypot(flat, drop), y = (from[1] + to[1]) / 2;
    k.at([from[0], 0, from[2]], -EXIT, (c) => {
      const mid = start + flat / 2, at = (u: number) => from[1] - drop * u;
      c.box('steel', 0xb4bcbe, [mid, y - 0.05, 0], [long, 0.06, CHUTE.half * 2], a);
      for (const s of [-1, 1]) {
        c.box('panel', tint.pearl, [mid, y + 0.12, s * (CHUTE.half + 0.05)], [long, 0.42, 0.09], a); c.box('paint', tint.brass, [mid, y + 0.35, s * (CHUTE.half + 0.05)], [long, 0.05, 0.1], a);
        for (const u of [0.24, 0.6]) c.box('paint', 0x39434a, [start + flat * u, at(u) / 2 - 0.12, s * (CHUTE.half - 0.1)], [0.14, at(u) - 0.24, 0.14]);
      }
      lamp(c, tint.blue, 2.4 * on, [mid, y + 0.12, -CHUTE.half - 0.1], [long * 0.7, 0.05, 0.012]);
    });
  });
  const w = WASHER, mid = (w.from + w.to) / 2, wide = w.to - w.from, zc = (w.near + w.far) / 2, feed = 8.75;
  k.part('roller frame', () => {
    for (const s of [-1, 1]) {
      k.box('paint', tint.slate, [(ROLLS.from + ROLLS.to) / 2 - 0.02, top - 0.03, z + s * (half + 0.055)], [ROLLS.to - ROLLS.from + 0.1, 0.16, 0.05]);
      for (let x = ROLLS.from + 0.25; x < ROLLS.to; x += 1.5) if (x < w.from - 0.1 || (x > w.to + 0.1 && x < SORTER.from - 0.1)) { k.box('steel', 0x68737a, [x, (top - 0.11) / 2, z + s * (half + 0.055)], [0.09, top - 0.11, 0.08]); k.box('steel', hue.dark, [x, 0.02, z + s * (half + 0.055)], [0.22, 0.04, 0.2]); }
    }
    lamp(k, tint.amber, 2.4 * on, [feed, top - 0.03, z + half + 0.084], [2.6, 0.03, 0.006]);
    // A dirty piece leaves its dust in a tray.
    k.box('steel', 0x545e64, [feed, 0.5, z], [2.5, 0.05, 0.7]); for (const s of [-1, 1]) k.box('steel', 0x545e64, [feed, 0.57, z + s * 0.34], [2.5, 0.12, 0.03]);
  });
  k.part('washer', () => {
    // An open basin of pearl plates: one sees the pieces go through the water.
    for (const [a, b] of [[w.near, 1], [w.far, -1]] as const) {
      k.box('panel', tint.pearl, [mid, w.rim / 2 + 0.02, a - b * 0.06], [wide, w.rim - 0.04, 0.12], { bevel: 0.03 }); k.box('paint', tint.brass, [mid, w.rim + 0.02, a - b * 0.06], [wide + 0.04, 0.05, 0.15]);
    }
    for (const x of [w.from + 0.05, w.to - 0.05]) k.box('panel', tint.pearl, [x, 0.33, zc], [0.1, 0.62, w.near - w.far - 0.26]);
    k.box('steel', 0x39464c, [mid, 0.24, zc], [wide - 0.24, 0.06, w.near - w.far - 0.26]);
    k.box('gauge', new T.Color(0x3f9fbe).multiplyScalar(0.25 + 0.35 * on), [mid, 0.6, zc], [wide - 0.24, 0.03, w.near - w.far - 0.26], { bevel: 0 });
    // Clean water runs back out of three spouts, each under its lamp, into a gutter.
    for (const s of [-0.95, 0, 0.95]) {
      lamp(k, hue.warm, 3.4 * on, [mid + s, 0.6, w.near + 0.016], [0.5, 0.05, 0.03]); k.box('paint', tint.slate, [mid + s, 0.47, w.near + 0.05], [0.34, 0.05, 0.1]);
      if (on) k.box('glass', 0x9fdcf2, [mid + s, 0.27, w.near + 0.085], [0.26, 0.36, 0.015], { bevel: 0 });
    }
    k.box('steel', 0x4a555b, [mid, 0.04, w.near + 0.13], [wide - 0.1, 0.08, 0.24]);
    // The slim arch of the jets.
    for (const x of [w.from + 0.22, w.to - 0.22]) for (const s of [-1, 1]) k.rod('steel', 0xaeb9b7, [x, w.rim, zc + s * 0.59], [x, 1.46, zc + s * 0.59], 0.03, 0.03, 10);
    for (const s of [-1, 1]) for (const x of [w.from + 0.22, w.to - 0.22]) k.rod('steel', 0xaeb9b7, [x, 1.46, zc + s * 0.59], [x, 1.46, zc + s * 0.24], 0.03, 0.03, 10);
    for (const s of [-1, 1]) k.rod('steel', 0xaeb9b7, [w.from + 0.22, 1.46, zc + s * 0.24], [w.to - 0.22, 1.46, zc + s * 0.24], 0.035, 0.035, 10);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.rod('paint', tint.brass, [w.from + 0.4 + i * 0.4, 1.43, zc + s * 0.24], [w.from + 0.4 + i * 0.4, 1.35, zc + s * 0.24], 0.03, 0.018, 8);
  });
  const { from: a, to: b, front } = SORTER;
  k.part('sorter', () => {
    k.box('panel', tint.pearl, [(a + b) / 2, 0.5, front - 0.09], [b - a, 0.82, 0.06]); k.box('steel', 0x6c777d, [(a + b) / 2, 0.09, z - 0.02], [b - a, 0.06, 1.66]);
    for (const x of [a + 0.03, 15.6, 16.7, b - 0.03]) k.box('steel', 0x7d888d, [x, 0.45, z - 0.02], [0.05, 0.66, 1.6]);
    k.box('panel', tint.pearl, [(a + b) / 2, 0.5, z - 0.85], [b - a, 0.82, 0.05]);
    k.box('tiles', 0xe2e6e2, [(a + b) / 2, SORTER.top - 0.03, front - 0.13], [b - a, 0.06, 0.26]);
    SIZES.forEach((s, i) => {
      const x = [14.75, 16.15, 17.38][i]!, far = z - 1.02;
      k.box('paint', tint.slate, [x, 0.5, front - 0.045], [0.94, 0.62, 0.03]); k.rod('steel', 0xc2c8c8, [x - 0.24, 0.7, front - 0.012], [x + 0.24, 0.7, front - 0.012], 0.016, 0.016, 8);
      // The size that falls here, drawn on the drawer.
      k.add('panel', 0xf0ecdc, new T.CylinderGeometry(0.05 + i * 0.045, 0.05 + i * 0.045, 0.012, 6).rotateX(Math.PI / 2).translate(x, 0.42, front - 0.024));
      // A lamp behind each gap shows which size it lets through.
      k.box('steel', 0x68737a, [s.gap, 1.16, far], [0.07, 1.4, 0.07]); lamp(k, 0x7affbb, 2.4 * on, [s.gap, 1.72, far + 0.05], [0.16 + i * 0.07, 0.16 + i * 0.07, 0.02]);
    });
  });
}
/** Rollers with a painted stripe: one sees them turn. */
function wheelsOf(m: Matter, root: T.Group) {
  const k = new Kit(), { r, half, z, top } = ROLLS, places = rollsAt();
  k.part('roller', () => { k.rod('steel', 0x8b959a, [0, 0, -half], [0, 0, half], r, r, 10); for (const s of [-1, 1]) k.box('paint', hue.hazard, [0, r * 0.62, s * (half - 0.09)], [0.026, r * 0.6, 0.1], { bevel: 0 }); });
  const at = new T.Matrix4(), turn = new T.Matrix4(), spin = (x: number, a: number) => at.makeTranslation(x, top - r, z).multiply(turn.makeRotationZ(-a)), group = shadeless(m.copies(k, 'Rollers', places.map((x) => spin(x, 0).clone())));
  root.add(group);
  return (a: number) => group.traverse((o) => { if (!(o instanceof T.InstancedMesh)) return; places.forEach((x, i) => o.setMatrixAt(i, spin(x, a))); o.instanceMatrix.needsUpdate = true; });
}

/** Beside the bed: the towers that cool it, their tanks, and over the tall one the mast of the last level. */
export function towers(k: Kit, level: number, on: number) {
  const n = levelOf(level), low = 1.2;
  TOWERS.slice(0, Math.min(2, n)).forEach(({ x, z, wide: w, top }, tower) => k.part('cooling tower', () => {
    const h = (top - low) / STOREYS, face = w * 0.475;
    k.box('paint', tint.carbon, [x, low / 2, z], [w, low, w]); k.box('shade', 0x1b2226, [x, (top + low) / 2, z], [w * 0.84, top - low, w * 0.84]);
    for (let i = 0; i < STOREYS; i++) {
      const y = low + h * (i + 0.5);
      k.box('panel', i % 2 ? tint.frost : tint.pearl, [x, y - 0.04 * h, z], [w * 0.95, h * 0.66, w * 0.95], { bevel: 0.07 }); k.box('paint', tint.brass, [x, y + h * 0.42, z], [w * 0.89, h * 0.07, w * 0.89]);
      // Windows of a floor on the front and towards the bed, in their frames.
      for (const d of [0, 1]) k.at([x, y - 0.04 * h, z], d ? (tower ? -Math.PI / 2 : Math.PI / 2) : 0, (a) => {
        a.box('paint', 0x20272b, [0, 0, face + 0.01], [w * 0.68, h * 0.3, 0.06]); lamp(a, tint.amber, 2.6 * on, [0, 0, face + 0.045], [w * 0.62, h * 0.21, 0.02]);
        for (const u of [-0.155, 0, 0.155]) a.box('paint', 0x20272b, [u * w, 0, face + 0.065], [0.06, h * 0.22, 0.03], { bevel: 0 });
      });
      // A narrow walk with its rail between two floors.
      if (i) { const r = y - h / 2 + 0.05; k.box('steel', 0x3a454b, [x, r, z + w / 2 + 0.16], [w + 0.5, 0.07, 0.5], { bevel: 0.01 }); for (const e of [0.4, 0.8]) k.rod('steel', 0x5c676b, [x - w / 2 - 0.2, r + e, z + w / 2 + 0.36], [x + w / 2 + 0.2, r + e, z + w / 2 + 0.36], 0.02, 0.02, 6); for (let j = 0; j <= 4; j++) k.rod('steel', 0x5c676b, [x + (j / 4 - 0.5) * (w + 0.4), r, z + w / 2 + 0.36], [x + (j / 4 - 0.5) * (w + 0.4), r + 0.8, z + w / 2 + 0.36], 0.02, 0.02, 6); }
    }
    k.box('paint', tint.slate, [x, top + 0.18, z], [w, 0.36, w]);
    const vx = x + w * 0.24, vz = z + w * 0.2, box = x - w * 0.24, deck = top + 0.36;
    k.rod('machine', tint.carbon, [vx, deck, vz], [vx, deck + 0.42, vz], w * 0.2, w * 0.18, 26); k.add('paint', tint.brass, new T.TorusGeometry(w * 0.19, 0.07, 8, 30).rotateX(Math.PI / 2).translate(vx, deck + 0.78, vz));
    for (let i = 0; i < 4; i++) { const a = i * (Math.PI / 2) + 0.4, r = w * 0.19; k.rod('steel', 0x9aa4a8, [vx + Math.cos(a) * r, deck, vz + Math.sin(a) * r], [vx + Math.cos(a) * r, deck + 0.76, vz + Math.sin(a) * r], 0.035, 0.035, 8); }
    k.box('panel', 0x3d7fa0, [box, deck + 0.55, z - w * 0.05], [w * 0.34, 1.1, w * 0.55], { bevel: 0.05 }); k.box('paint', tint.carbon, [box, deck + 1.14, z - w * 0.05], [w * 0.38, 0.1, w * 0.59]);
    // The pipes of the cooling run up one corner.
    for (const d of [0, 0.26]) k.rod('paint', d ? tint.brass : tint.frost, [x + (tower ? -1 : 1) * (w / 2 + 0.12), 0.1, z + w * 0.3 - d], [x + (tower ? -1 : 1) * (w / 2 + 0.12), top - 0.2, z + w * 0.3 - d], 0.08, 0.08, 10);
    const mx = x - w * 0.3, mz = z - w * 0.4;
    k.rod('paint', tint.frost, [mx, deck, mz], [mx, top + 3, mz], 0.09, 0.05, 8); k.rod('lamp', new T.Color(tint.red).multiplyScalar(4 * on), [mx, top + 3, mz], [mx, top + 3.3, mz], 0.13, 0.13, 12);
    if (!tower && n > 2) {
      const { plate, lamp: red, y } = DISH;
      // Its mast has room for the dish that turns round it.
      k.rod('paint', tint.carbon, [x, deck, z], [x, y - 1.75, z], 0.4, 0.3, 18); k.box('paint', tint.brass, [x, plate - 0.75, z], [2.4, 0.22, 2.4], { bevel: 0.04 });
      for (const s of [-1, 1]) for (const d of [-1, 1]) k.rod('steel', 0x5c676b, [x + s * 1.1, plate - 0.64, z + d * 1.1], [x + s * 1.1, plate + 0.2, z + d * 1.1], 0.03, 0.03, 6);
      for (const s of [-1, 1]) k.rod('paint', tint.carbon, [x + s * 1.1, plate - 0.7, z - 1.1], [x + s * 0.12, red - 0.5, z - 1.95], 0.07, 0.06, 10);
      k.box('paint', tint.carbon, [x, red - 0.45, z - 1.95], [0.5, 0.14, 0.4]); k.rod('lamp', new T.Color(tint.red).multiplyScalar(5 * on), [x, red - 0.38, z - 1.95], [x, red + 0.25, z - 1.95], 0.2, 0.18, 14);
    }
  }));
  COOLANT.slice(0, Math.min(2, n)).forEach(({ x, z }, i) => k.part('coolant tank', () => {
    const { r, low: foot, high } = COLUMN, shell = 0x1b3a52, face = z + r;
    k.rod('machine', tint.carbon, [x, 0.004, z], [x, foot, z], r + 0.12, r + 0.12, 32); k.rod('panel', shell, [x, foot, z], [x, high, z], r, r, 36);
    for (const y of [foot + 0.12, (foot + high) / 2 - 1.95, (foot + high) / 2 + 1.95, high - 0.08]) k.rod('paint', tint.brass, [x, y - 0.09, z], [x, y + 0.09, z], r + 0.05, r + 0.05, 36);
    k.add('panel', tint.pearl, new T.SphereGeometry(r, 30, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(x, high, z)); k.rod('paint', tint.brass, [x, high + r * 0.55, z], [x, high + r * 0.6 + 0.16, z], 0.24, 0.2, 16);
    // The glass of its level looks at the viewer.
    k.box('machine', 0x12181c, [x, GLASS.y + GLASS.long / 2, face], [0.62, GLASS.long + 0.3, 0.2], { bevel: 0.03 });
    // Its pipe runs on the ground to the bed.
    const y = 0.42, end = 6.49, ez = i ? z : z + 1.1;
    k.hose('paint', 0x8fc7b8, [[x + r - 0.05, y, z], [x + r + 0.8, y, z], [end - 1, y, ez], [end, y, ez]], 0.14, 24, 9); k.rod('paint', tint.brass, [x + r + 0.02, y, z], [x + r + 0.16, y, z], 0.22, 0.22, 16);
  }));
  if (n > 1) k.part('coolant pipe', () => { const t = TOWERS[1], y = 0.4; k.hose('paint', 0x8fc7b8, [[t.x - t.wide / 2 - 0.17, y, t.z - 0.2], [t.x - t.wide / 2 - 1.7, y, t.z + 2], [21.4, y, -20.8], [20.65, y, -18.85], [19.93, y, -18.58]], 0.15, 40, 9); });
}
/** The glass of a tank: where its coolant begins and how high it goes. */
const GLASS = { y: 1.65, long: 3.3 } as const;

/** What moves with the output, on one clock: the bed, the arms and their beams, the pieces, the rollers,
 * the washer, the towers and the dish. */
export function moving(m: Matter, root: T.Group, heard: Chorus, level: number, kind: CrystalResource, on: number) {
  const { cap } = cuts[kind], bed = bedOf(m, on), arms = armsOf(level).map((_, n) => armOf(m, root, n, on)), spin = wheelsOf(m, root), n = arms.length, flock = flockOf(level);
  root.add(bed);
  const geometry = pieceGeometry(kind), pieces = new T.InstancedMesh(geometry, m.of('tiles'), flock.length), dust = new T.Color(0x8d8375), clean = new T.Color(0xffffff), ink = new T.Color();
  pieces.name = 'Pieces'; pieces.frustumCulled = false; pieces.castShadow = false; pieces.receiveShadow = true;
  flock.forEach((_, i) => pieces.setColorAt(i, clean));
  root.add(pieces);
  const blade = new Kit();
  blade.part('fan blades', () => { blade.rod('machine', hue.dark, [0, -0.06, 0], [0, 0.08, 0], 0.15, 0.12, 14); for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5; blade.box('steel', 0xb9c6c8, [Math.cos(a) * 0.36, 0, -Math.sin(a) * 0.36], [0.46, 0.02, 0.19], { rot: [0.35, a, 0], bevel: 0 }); } });
  const fans = TOWERS.slice(0, Math.min(2, n)).map(({ x, z, wide, top }) => { const o = shadeless(m.mesh(blade, 'Fan')); o.position.set(x + wide * 0.24, top + 1, z + wide * 0.2); o.scale.setScalar(wide * 0.24); root.add(o); return o; });
  const fill = new Kit();
  fill.part('coolant', () => { fill.box('gauge', new T.Color(tint.blue).multiplyScalar(1.4), [0, 0.5, 0], [0.34, 1, 0.03], { bevel: 0 }); });
  const columns = COOLANT.slice(0, Math.min(2, n)).map(({ x, z }) => { const o = shadeless(m.mesh(fill, 'Coolant')); o.position.set(x, GLASS.y, z + COLUMN.r + 0.12); root.add(o); return o; });
  let dish: T.Group | undefined;
  if (n > 2) {
    const k = new Kit(), { r } = DISH;
    k.part('dish', () => {
      // A round shell that looks aside and up, on the hub at the head of the mast.
      const turn = new T.Matrix4().makeRotationX(Math.PI / 2 - 0.5), shell = (inner: boolean) => { const p = [[0, 0], [0.45, 0.04], [0.8, 0.16], [1, 0.34]].map(([a, b]) => new T.Vector2(a! * r, b! * r + (inner ? 0.05 : -0.05))); return new T.LatheGeometry(inner ? p : p.reverse(), 34).applyMatrix4(turn); };
      k.rod('machine', tint.carbon, [0, -1.7, 0], [0, -0.55, 0], 0.26, 0.2, 16); k.rod('paint', tint.brass, [0, -0.55, 0], [0, -0.42, 0], 0.3, 0.3, 18);
      k.at([0, 0, 0.2], 0, (a) => { a.add('panel', tint.pearl, shell(false)); a.add('panel', 0xeef0ec, shell(true)); });
      k.rod('machine', tint.slate, [0, -0.45, 0], [0, -0.02, 0.14], 0.2, 0.26, 16); k.rod('steel', 0xb9c1c4, [0, 0.03, 0.24], [0, 0.53, 1.16], 0.04, 0.03, 8); k.rod('lamp', new T.Color(tint.blue).multiplyScalar(4 * on), [0, 0.53, 1.16], [0, 0.6, 1.29], 0.1, 0.08, 14);
    });
    dish = m.mesh(k, 'Dish'); dish.position.set(DISH.x, DISH.y, DISH.z); root.add(dish);
  }
  const jets = new Streaks(110, 0x8fdcf5, [0.009, 0.15, 0.009]), chips = new Streaks(16 * n, cuts[kind].tip, [0.05, 0.05, 0.05]);
  root.add(jets.mesh, chips.mesh);

  const extra = flock.map(() => 0), was = flock.map(() => Infinity), before = flock.map(() => Infinity);
  const at = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), p = new T.Vector3(), s = new T.Vector3();
  let clock = 7, now = 0, rest = 0, first = true, left = 1;
  /** `dt` in seconds of the room, `pace` from 0 to 1. `direct`: that pace at once. */
  return function pose(dt: number, pace: number, deposit: number, direct = false) {
    const at0 = first || direct;
    now = at0 ? pace : glide(now, pace, dt);
    // A stop closes the beams first, then the arms stand aside. A start goes the other way.
    rest = at0 ? Number(!pace) : Math.min(1, Math.max(0, rest + (pace > 0 ? -dt : dt) / 5));
    left = at0 ? deposit : glide(left, deposit, dt);
    first = false;
    clock += dt * now;
    const aside = smooth((rest - 0.3) / 0.7), shut = 1 - smooth(rest / 0.24);
    bed.position.x = BX + BED.shake * Math.sin((clock * Math.PI * 2) / BED.beat) * Math.min(1, now * 3);
    if (now > 0.02) heard.voice({ id: 'bed', clip: 'shaker', at: [BX, 2, BZ], power: 0.44 * Math.sqrt(now), rate: 0.82 + 0.2 * now });
    const faces = arms.map((arm, i) => {
      const t = (((clock + shiftOf(i, n)) % LAP) + LAP) % LAP, turn = ARMS[i]!.aside * (1 - strokeAt(t) * (1 - aside)), open = beamAt(t) * shut, pose = arm(left, cap, turn, open);
      heard.motor('arm-' + i, 'slide', pose.elbow, heard.speed('arm-' + i, turn), 0.5, 0.42);
      if (open > 0.02 && dt > 0) heard.voice({ id: 'beam-' + i, clip: 'room/beam', at: pose.face, power: 0.4 * open });
      return { ...pose, open };
    });
    flock.forEach((f, i) => {
      const arm = ARMS[f.arm]!, raw = ageOf(clock, f, n), life = lifeOf(arm, f.size), from = breakOf(SPIRES[arm.spire]!, left, cap);
      if (raw < was[i]! - 1) {
        if (Number.isFinite(was[i]!) && faces[f.arm]!.open > 0) heard.strike('crack', from, 0.48);
        extra[i] = 0; before[i] = 0;
      }
      was[i] = raw;
      let one = pieceAt(arm, f.size, raw + extra[i]!, from);
      // What is in the air falls as fast as anything does, whatever the pace: nothing ever hangs there.
      if (one.shown && one.falls) { extra[i]! += at0 && !now ? arm.fall : dt * (1 - now); one = pieceAt(arm, f.size, raw + extra[i]!, from); }
      const age = raw + extra[i]!, { r, long } = SIZES[f.size]!;
      if (dt > 0) {
        if (before[i]! < arm.fall && age >= arm.fall) heard.strike('chips', [one.x, one.y, one.z], 0.34 + 0.1 * f.size);
        if (before[i]! < life && age >= life) heard.strike('pad', [SIZES[f.size]!.gap, 0.4, ROLLS.z], 0.26 + 0.1 * f.size);
      }
      before[i] = age;
      const grown = one.shown ? Math.min(1, 0.35 + age / 0.3) : 0;
      pieces.setMatrixAt(i, at.compose(p.set(one.x, one.y, one.z), q.setFromEuler(e.set(one.tilt, one.yaw, 0)), s.set(r * grown, r * grown, long * grown)));
      pieces.setColorAt(i, ink.copy(dust).lerp(clean, one.washed));
    });
    pieces.instanceMatrix.needsUpdate = true;
    if (pieces.instanceColor) pieces.instanceColor.needsUpdate = true;
    spin(clock * (ROLL / ROLLS.r));
    heard.motor('rollers', 'belt', [9, ROLLS.top, ROLLS.z], heard.speed('rollers', clock), 1, 0.36);
    fans.forEach((f, i) => { f.rotation.y = clock * (i ? -4.6 : 5); });
    columns.forEach((c, i) => { c.scale.y = GLASS.long * (0.62 + 0.24 * Math.cos((Math.PI * 2 * clock) / 16 + i * 2.1)); });
    if (dish) dish.rotation.y = 0.5 + 0.7 * Math.sin(clock * 0.13);
    if (now > 0.02) {
      heard.voice({ id: 'washer', clip: 'jet', at: [(WASHER.from + WASHER.to) / 2, 1.2, ROLLS.z], power: 0.36 * Math.sqrt(now) });
      heard.voice({ id: 'coolant', clip: 'pump', at: [COOLANT[0].x, 2, COOLANT[0].z], power: 0.26 * Math.sqrt(now) });
    }
    heard.motor('towers', 'fan', [TOWERS[0].x, TOWERS[0].top, TOWERS[0].z], heard.speed('towers', clock), 1, 0.3);
    jets.set((i, o, turn) => {
      turn.identity();
      const u = (chance(i, 1) + clock * 1.9) % 1, side = i % 2 ? 1 : -1;
      o.set(WASHER.from + 0.4 + (i % 6) * 0.4 + (chance(i, 2) - 0.5) * 0.2 * u, 1.3 - 0.34 * u, ROLLS.z + side * (0.24 - 0.16 * u));
      return now > 0.02 && chance(i, 4) < 0.3 + 0.7 * now ? 1 : 0;
    });
    chips.set((i, o, turn) => {
      turn.identity();
      const f = faces[Math.floor(i / 16)]!, u = (chance(i, 1) + clock * 1.3) % 1, a = chance(i, 2) * 6.28;
      o.set(f.face[0] + Math.cos(a) * 0.9 * u, f.face[1] + 0.5 * u - 1.6 * u * u, f.face[2] + Math.sin(a) * 0.9 * u);
      return f.open > 0.9 && now > 0 ? 1 - u : 0;
    });
  };
}
