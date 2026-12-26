/** @spec docs/BACKLOG.md#O1-76 | docs/ANIMATION.md §8 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import * as T from 'three';
import { Kit } from './kit';
import type { Matter } from './matter';

export const hue = {
  upright: 0x1f4c74, beam: 0xc9581c, hazard: 0xd0a01c, truck: 0xc98a1a, wall: 0x54626c, wallLow: 0x3c464d, steel: 0x7b838a, dark: 0x23282d,
  crate: { engine: 0x9c4a26, armor: 0x5d6a6c, fuel: 0xb98322, obs: 0x2f6f7a, weapon: 0x4d5a3a, cargo: 0x2c557c, accessory: 0xa49c8a } as Record<string, number>,
  warm: 0xffb765, cool: 0x9fd6ff, white: 0xfff0d6,
};
const lampOf = (c: number, k: number) => new T.Color(c).multiplyScalar(k);
/** Lamps above white: the print needs real highlights. */
export function lamp(k: Kit, color: number, power: number, at: readonly [number, number, number], size: readonly [number, number, number]) {
  const before = k.batches.get('lamp')?.col.length ?? 0;
  k.box('lamp', color, at, size, { bevel: 0 });
  const col = k.batches.get('lamp')!.col, c = lampOf(color, power);
  for (let i = before; i < col.length; i += 3) c.toArray(col, i);
}

/** Closed transport case, 1.7 m wide, on its pallet. White: tinted per copy. */
export function caseKit(kind: number) {
  const k = new Kit(), c = 0xffffff;
  if (kind === 3) pallet(k);
  if (kind === 3) return k;
  const y = 0.16;
  if (kind === 0) {
    k.box('paint', c, [0, y + 0.62, 0], [1.72, 1.2, 1.12], { bevel: 0.03 });
    for (const x of [-0.84, 0.84]) for (const z of [-0.54, 0.54]) k.box('steel', 0x6f757a, [x, y + 0.62, z], [0.1, 1.26, 0.1]);
    for (const h of [0.06, 1.2]) k.box('paint', 0xb4b4b4, [0, y + h, 0], [1.8, 0.09, 1.2]);
    for (const x of [-0.45, 0.45]) { k.box('steel', 0x9a9fa2, [x, y + 0.98, 0.58], [0.14, 0.2, 0.05]); k.box('rubber', 0x2a2a2a, [x, y + 0.62, 0.572], [0.05, 1.18, 0.02]); }
    k.box('cloth', 0xe8e2cf, [0, y + 0.55, 0.566], [0.42, 0.28, 0.012], { bevel: 0 });
  } else if (kind === 1) {
    k.ribs('paint', c, [0, y + 0.72, 0.54], 1.7, 1.36, 0.21, 0.05, 'z', 1);
    k.ribs('paint', c, [0.84, y + 0.72, 0], 1.1, 1.36, 0.21, 0.05, 'x', 1);
    k.ribs('paint', c, [-0.84, y + 0.72, 0], 1.1, 1.36, 0.21, 0.05, 'x', -1);
    k.box('paint', c, [0, y + 0.72, 0], [1.66, 1.34, 1.06], { bevel: 0 });
    for (const h of [0.04, 1.42]) k.box('steel', 0x8a8f92, [0, y + h, 0], [1.84, 0.1, 1.24]);
    for (const x of [-0.88, 0.88]) for (const z of [-0.58, 0.58]) k.box('steel', 0x8a8f92, [x, y + 0.72, z], [0.09, 1.4, 0.09]);
    k.box('cloth', 0xe8e2cf, [0.42, y + 0.95, 0.606], [0.36, 0.26, 0.012], { bevel: 0 });
  } else {
    // Two rows of drums under a strap net.
    for (const x of [-0.56, 0, 0.56]) for (const z of [-0.28, 0.28]) {
      k.rod('paint', c, [x, y, z], [x, y + 1.02, z], 0.265, 0.265, 18);
      for (const h of [0.02, 0.34, 0.68, 1.0]) k.rod('steel', 0x8d9296, [x, y + h - 0.018, z], [x, y + h + 0.018, z], 0.278, 0.278, 18);
      k.rod('steel', 0x55595c, [x + 0.1, y + 1.02, z], [x + 0.1, y + 1.06, z], 0.035, 0.035, 8);
    }
    for (const h of [0.5, 0.86]) for (const z of [-0.565, 0.565]) k.box('rubber', 0xc86a1e, [0, y + h, z], [1.68, 0.05, 0.02], { bevel: 0 });
    for (const x of [-0.28, 0.28]) k.box('rubber', 0xc86a1e, [x, y + 1.035, 0], [0.05, 0.02, 1.13], { bevel: 0 });
  }
  return k;
}
export function pallet(k: Kit, w = 1.9, d = 1.24) {
  const wood = 0x8a6a45;
  for (let i = 0; i < 5; i++) k.box('concrete', wood, [0, 0.135, (i / 4 - 0.5) * (d - 0.15)], [w, 0.03, 0.17], { bevel: 0.006 });
  for (const x of [-1, 0, 1]) k.box('concrete', 0x755638, [x * (w / 2 - 0.08), 0.06, 0], [0.13, 0.12, d], { bevel: 0.006 });
}
/** Freight container of 6.1 m, the load of the crane. */
export function containerKit(color: number) {
  const k = new Kit(), [l, h, w] = [6.06, 2.6, 2.44];
  k.box('paint', color, [0, h / 2, 0], [l - 0.14, h - 0.2, w - 0.16], { bevel: 0 });
  for (const s of [-1, 1]) {
    k.ribs('container', color, [0, h / 2, (s * (w - 0.14)) / 2], l - 0.3, h - 0.36, 0.28, 0.045, 'z', s);
    for (const y of [0.09, h - 0.09]) k.box('paint', color, [0, y, (s * (w - 0.1)) / 2], [l, 0.18, 0.13]);
    for (const y of [0.09, h - 0.09]) k.box('paint', color, [(s * (l - 0.1)) / 2, y, 0], [0.13, 0.18, w]);
    for (const z of [-1, 1]) {
      k.box('paint', color, [(s * (l - 0.14)) / 2, h / 2, (z * (w - 0.14)) / 2], [0.18, h, 0.18]);
      for (const y of [0.08, h - 0.08]) k.box('steel', 0x4b4f52, [(s * (l - 0.17)) / 2, y, (z * (w - 0.17)) / 2], [0.2, 0.17, 0.2]);
    }
  }
  k.ribs('container', color, [l / 2 - 0.06, h / 2, 0], w - 0.3, h - 0.36, 0.28, 0.03, 'x', 1);
  k.box('paint', 0xd8d2c0, [-1.9, 1.95, w / 2 + 0.002], [1.2, 0.34, 0.012], { bevel: 0 });
  return k;
}

const wheelKit = (r: number, w: number) => {
  const k = new Kit();
  k.rod('rubber', 0x1a1a1b, [-w / 2, 0, 0], [w / 2, 0, 0], r, r, 20);
  for (const s of [-1, 1]) {
    k.rod('paint', 0xb9b3a2, [(s * w) / 2, 0, 0], [s * (w / 2 + 0.012), 0, 0], r * 0.6, r * 0.52, 14);
    for (let i = 0; i < 5; i++) k.box('steel', 0x4a4d50, [s * (w / 2 + 0.016), Math.cos(i * 1.257) * r * 0.36, Math.sin(i * 1.257) * r * 0.36], [0.02, r * 0.14, r * 0.14], { bevel: 0 });
  }
  return k;
};
export interface Machine { root: T.Group; seat: T.Vector3; tick(gone: number, seconds: number): void }
export interface Forklift extends Machine { load: T.Group; fork(height: number): void }

export function forklift(m: Matter, color = hue.truck): Forklift {
  const root = new T.Group(), k = new Kit(), dk = 0x202428;
  root.name = 'Forklift';
  // Counterweight, bonnet, cab guard. The forks look along +z.
  k.box('paint', color, [0, 0.62, -0.72], [1.16, 0.78, 0.86], { bevel: 0.09 });
  k.box('paint', color, [0, 0.52, 0.02], [1.1, 0.42, 0.9], { bevel: 0.05 });
  k.box('paint', color, [0, 0.98, -0.62], [0.92, 0.2, 0.72], { bevel: 0.06 });
  k.box('shade', 0x3a4046, [0, 0.36, -0.2], [1.02, 0.3, 1.9]);
  k.box('steel', dk, [0, 0.77, 0.32], [0.9, 0.07, 0.5]);
  for (const s of [-1, 1]) {
    k.box('paint', color, [s * 0.5, 0.62, 0.6], [0.16, 0.5, 0.42], { bevel: 0.05 });
    k.rod('paint', dk, [s * 0.48, 1.0, -0.88], [s * 0.46, 2.12, -0.56], 0.036, 0.036, 8);
    k.rod('paint', dk, [s * 0.5, 0.82, 0.62], [s * 0.46, 2.12, 0.26], 0.036, 0.036, 8);
    k.rod('paint', dk, [s * 0.46, 2.12, -0.56], [s * 0.46, 2.12, 0.26], 0.036, 0.036, 8);
    lamp(k, 0xfff0cf, 9, [s * 0.4, 2.0, 0.36], [0.13, 0.09, 0.04]);
    k.box('shade', dk, [s * 0.4, 2.0, 0.32], [0.17, 0.13, 0.07]);
    lamp(k, 0xff3a20, 4, [s * 0.42, 0.86, -1.155], [0.12, 0.05, 0.02]);
    for (let i = 0; i < 3; i++) k.box('paint', i % 2 ? 0x1a1a1a : hue.hazard, [s * (0.12 + i * 0.16), 0.36, -1.12], [0.15, 0.14, 0.05], { bevel: 0 });
  }
  for (let i = 0; i < 6; i++) k.box('paint', dk, [0, 2.13, -0.5 + i * 0.15], [0.92, 0.03, 0.045], { bevel: 0.005 });
  k.box('cloth', 0x26221e, [0, 1.12, -0.28], [0.5, 0.12, 0.48], { bevel: 0.04 });
  k.box('cloth', 0x26221e, [0, 1.42, -0.54], [0.48, 0.56, 0.12], { bevel: 0.04, rot: [-0.14, 0, 0] });
  k.rod('steel', dk, [0, 0.8, 0.5], [0, 1.24, 0.3], 0.03, 0.03, 8);
  k.add('rubber', 0x17181a, new T.TorusGeometry(0.17, 0.018, 6, 18).rotateX(-1.15).translate(0, 1.26, 0.27));
  lamp(k, 0xff8a1c, 7, [0, 2.22, -0.45], [0.12, 0.1, 0.12]);
  for (const s of [-1, 1]) k.girder('steel', 0x4e5459, [s * 0.32, 0.12, 0.86], [s * 0.32, 2.3, 0.86], 0.12, 0.12);
  for (const y of [0.3, 1.2, 2.24]) k.box('steel', 0x4e5459, [0, y, 0.84], [0.68, 0.1, 0.07]);
  k.rod('steel', 0xa9adb0, [-0.12, 0.3, 0.84], [-0.12, 2.0, 0.84], 0.04, 0.04, 8);
  root.add(m.mesh(k, 'Forklift'));
  const inner = new Kit();
  for (const s of [-1, 1]) inner.box('steel', 0x5c6267, [s * 0.25, 1.2, 0.88], [0.07, 2.1, 0.1]);
  inner.box('steel', 0x5c6267, [0, 2.2, 0.88], [0.56, 0.09, 0.08]);
  const mast = m.mesh(inner, 'Mast');
  const forks = new Kit();
  for (const y of [0.14, 0.52]) forks.box('steel', 0x33383c, [0, y, 0.98], [0.96, 0.09, 0.05]);
  for (const s of [-1, 1]) { forks.box('steel', 0x6a7075, [s * 0.3, 0.3, 1.03], [0.13, 0.56, 0.05]); forks.box('steel', 0x6a7075, [s * 0.3, 0.045, 1.58], [0.13, 0.045, 1.12]); }
  for (let i = 0; i < 5; i++) forks.box('steel', 0x33383c, [(i - 2) * 0.21, 0.92, 0.98], [0.03, 0.8, 0.03]);
  forks.box('steel', 0x33383c, [0, 1.31, 0.98], [0.96, 0.04, 0.04]);
  const carriage = m.mesh(forks, 'Forks'), load = new T.Group();
  load.position.set(0, 0.07, 1.7);
  load.rotation.y = Math.PI;
  carriage.add(load);
  root.add(mast, carriage);
  const fw = m.copies(wheelKit(0.33, 0.24), 'Front wheels', [new T.Matrix4()]), wheels: T.Group[] = [];
  for (const [x, z, s] of [[-0.55, 0.55, 1], [0.55, 0.55, 1], [-0.5, -0.75, 0.8], [0.5, -0.75, 0.8]] as const) {
    const w = fw.clone();
    w.position.set(x, 0.33 * s, z);
    w.scale.setScalar(s);
    wheels.push(w);
    root.add(w);
  }
  return {
    root, load, seat: new T.Vector3(0, 0.28, -0.3),
    fork(h) { carriage.position.y = h; mast.position.y = Math.max(0, h * 0.55); },
    tick(gone) { for (const w of wheels) w.rotation.x = gone / (0.33 * w.scale.x); },
  };
}

/** Low electric tug with a flat bed: serves a hull, or brings stores. */
export function tug(m: Matter, color = 0xb4b0a0): Machine & { bed: T.Group } {
  const root = new T.Group(), k = new Kit(), dk = 0x202428;
  root.name = 'Cart';
  k.box('paint', color, [0, 0.62, 0.95], [1.4, 0.56, 1.1], { bevel: 0.1 });
  k.box('paint', color, [0, 0.5, -0.4], [1.44, 0.26, 2.2], { bevel: 0.05 });
  k.box('shade', 0x3a4046, [0, 0.32, 0], [1.3, 0.24, 3.0]);
  k.box('paint', 0x2a3037, [0, 0.95, 0.72], [1.2, 0.2, 0.42], { bevel: 0.05 });
  k.box('cloth', 0x26221e, [0, 0.78, 0.0], [1.2, 0.18, 0.5], { bevel: 0.05 });
  k.box('cloth', 0x26221e, [0, 1.06, -0.27], [1.2, 0.5, 0.12], { bevel: 0.05 });
  k.rod('steel', dk, [-0.32, 0.9, 0.7], [-0.32, 1.12, 0.45], 0.025, 0.025, 6);
  k.add('rubber', 0x17181a, new T.TorusGeometry(0.17, 0.017, 6, 16).rotateX(-1).translate(-0.32, 1.14, 0.42));
  for (const s of [-1, 1]) {
    lamp(k, 0xfff0cf, 9, [s * 0.5, 0.66, 1.505], [0.2, 0.1, 0.02]);
    lamp(k, 0xff3a20, 4, [s * 0.58, 0.52, -1.51], [0.12, 0.08, 0.02]);
    k.rod('paint', dk, [s * 0.64, 0.7, -0.4], [s * 0.64, 1.95, -0.4], 0.03, 0.03, 7);
    k.box('paint', hue.hazard, [s * 0.725, 0.5, -0.4], [0.015, 0.1, 2.0], { bevel: 0 });
  }
  k.box('paint', dk, [0, 1.96, -0.4], [1.34, 0.05, 0.08]);
  lamp(k, 0xff8a1c, 7, [0.45, 2.04, -0.4], [0.12, 0.1, 0.12]);
  root.add(m.mesh(k, 'Tug'));
  const bed = new T.Group();
  bed.position.set(0, 0.63, -0.98);
  root.add(bed);
  const proto = m.copies(wheelKit(0.27, 0.22), 'Wheels', [new T.Matrix4()]), wheels: T.Group[] = [];
  for (const x of [-0.62, 0.62]) for (const z of [-0.95, 1.0]) { const w = proto.clone(); w.position.set(x, 0.27, z); wheels.push(w); root.add(w); }
  return { root, bed, seat: new T.Vector3(-0.32, -0.06, 0.02), tick(gone) { for (const w of wheels) w.rotation.x = gone / 0.27; } };
}

/** Travelling crane over the work lane. The bridge spans the depth, the trolley runs on it. */
export function crane(m: Matter, height: number, near: number, far: number) {
  const root = new T.Group(), k = new Kit(), mid = (near + far) / 2, span = near - far;
  for (const s of [-1, 1]) {
    k.box('paint', hue.hazard, [s * 0.75, height, mid], [0.36, 0.85, span], { bevel: 0.03 });
    for (let i = 0; i < 4; i++) k.box('paint', 0x1b1b1b, [s * 0.75, height, near + 0.012], [0.4, 0.12, 0.02], { bevel: 0 });
    for (const z of [near - 0.2, far + 0.2]) k.box('steel', hue.dark, [0, height - 0.12, z], [2.6, 0.42, 0.36]);
  }
  k.box('machine', 0x6d7479, [0, height + 0.62, far + 0.9], [1.3, 0.5, 0.9]);
  root.add(m.mesh(k, 'Crane bridge'));
  const t = new Kit();
  t.box('machine', 0x767d82, [0, height + 0.6, 0], [2.0, 0.5, 1.3]);
  t.rod('steel', 0x3b4045, [-0.62, height + 0.62, 0], [0.62, height + 0.62, 0], 0.32, 0.32, 16);
  t.box('paint', hue.hazard, [0, height + 0.3, 0], [2.1, 0.14, 1.4]);
  for (const s of [-1, 1]) lamp(t, 0xfff0cf, 7, [s * 0.5, height - 0.02 + 0.2, 0.5], [0.24, 0.06, 0.24]);
  const trolley = m.mesh(t, 'Trolley');
  const h = new Kit();
  // Spreader for containers: it locks on the four corners.
  h.box('paint', hue.hazard, [0, 0.34, 0], [4.4, 0.2, 0.5]);
  for (const s of [-1, 1]) { h.box('paint', hue.hazard, [s * 2.55, 0.28, 0], [0.24, 0.24, 2.4]); for (const z of [-1, 1]) h.box('steel', hue.dark, [s * 2.7, 0.1, z * 1.1], [0.2, 0.3, 0.2]); }
  h.box('machine', 0x5a6166, [0, 0.62, 0], [1.1, 0.42, 0.7]);
  h.rod('steel', 0x9a9fa3, [-0.35, 0.95, 0], [0.35, 0.95, 0], 0.22, 0.22, 14);
  const hook = m.mesh(h, 'Spreader');
  const rope = new Kit();
  for (const x of [-0.3, 0.3]) for (const z of [-0.12, 0.12]) rope.rod('steel', 0x2c3033, [x, 0, z], [x, 1, z], 0.018, 0.018, 5, false);
  const ropes = m.mesh(rope, 'Ropes');
  const load = new T.Group();
  hook.add(load);
  load.position.y = -2.62;
  root.add(trolley, hook, ropes);
  return {
    root, load,
    /** x of the bridge, z of the trolley, height of the underside of the spreader. */
    pose(x: number, z: number, y: number, swing = 0) {
      root.position.x = x;
      trolley.position.z = z;
      hook.position.set(swing, y, z);
      hook.rotation.z = swing * 0.08;
      ropes.position.set(swing * 0.5, y + 1, z);
      ropes.scale.y = Math.max(0.1, height + 0.3 - y - 1);
    },
  };
}

/** Sparks of a torch: instanced streaks, thrown and falling, cold after a second. */
export function sparks(count = 90) {
  const mat = new T.MeshBasicMaterial({ toneMapped: false, transparent: true, blending: T.AdditiveBlending, depthWrite: false });
  const mesh = new T.InstancedMesh(new T.BoxGeometry(0.012, 0.012, 0.09), mat, count);
  mesh.frustumCulled = false;
  const light = new T.Color(), m = new T.Matrix4(), q = new T.Quaternion(), z = new T.Vector3(0, 0, 1), v = new T.Vector3(), p = new T.Vector3(), one = new T.Vector3();
  const rnd = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  return {
    mesh,
    /** `on` from 0 to 1. The arc breaks and starts again like a real one. */
    tick(t: number, on: number) {
      for (let i = 0; i < count; i++) {
        const life = 0.45 + rnd(i, 1) * 0.5, n = Math.floor(t / life + rnd(i, 2)), a = (t / life + rnd(i, 2) - n) * life;
        const q0 = rnd(i, n) * 6.28, s = 1 + rnd(i, n + 9) * 2.4;
        v.set(Math.cos(q0) * s, 0.6 + rnd(i, n + 3) * 2.2 - 9.8 * a, Math.sin(q0) * s * 0.6 + 0.8);
        p.set(Math.cos(q0) * s * a, (0.6 + rnd(i, n + 3) * 2.2) * a - 4.9 * a * a, (Math.sin(q0) * s * 0.6 + 0.8) * a);
        const heat = on * Math.max(0, 1 - a / life);
        m.compose(p, q.setFromUnitVectors(z, v.normalize()), one.setScalar(heat > 0.02 ? 1 : 0));
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, light.setRGB(9 * heat, 4.4 * heat * heat, 1.4 * heat ** 3));
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
  };
}

/** A working screen: a dark pane with its header, a curve and lines of figures. */
export function screen(k: Kit, color: number, on: number, [x, y, z]: [number, number, number], w: number, h: number, seed = 0) {
  const r = (i: number) => { const q = Math.sin(i * 12.7 + seed * 7.3) * 4375.5; return q - Math.floor(q); };
  k.box('shade', 0x161b20, [x, y, z - 0.02], [w + 0.08, h + 0.08, 0.05], { bevel: 0.012 });
  lamp(k, color, 0.16 * on, [x, y, z + 0.008], [w, h, 0.006]);
  lamp(k, color, 1.5 * on, [x - w * 0.16, y + h * 0.4, z + 0.013], [w * 0.56, h * 0.07, 0.004]);
  lamp(k, hue.warm, 2 * on, [x + w * 0.38, y + h * 0.4, z + 0.013], [w * 0.12, h * 0.07, 0.004]);
  for (let i = 0; i < 9; i++) { const t = h * (0.1 + 0.42 * r(i)); lamp(k, color, (i % 4 === 1 ? 2.2 : 1.1) * on, [x - w * 0.42 + i * w * 0.064, y - h * 0.4 + t / 2, z + 0.013], [w * 0.04, t, 0.004]); }
  for (let i = 0; i < 6; i++) lamp(k, i === 2 ? hue.warm : color, 0.9 * on, [x + w * 0.31 - w * 0.13 * (1 - r(i + 20)), y + h * (0.24 - i * 0.12), z + 0.013], [w * 0.28 * r(i + 20) + 0.02, h * 0.035, 0.004]);
}
