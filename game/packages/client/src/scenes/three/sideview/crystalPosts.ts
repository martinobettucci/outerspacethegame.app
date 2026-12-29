/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 | docs/ANIMATION.md §18 */
import type { CrystalResource } from '@atg/shared';
import * as T from 'three';
import { cuts } from '../architecture/factoryCycles';
import { tint } from './crystalLines';
import { gem, lying } from './crystalLooks';
import { BENCH, CABIN, DESK, DUTY, dutyAt, HELD, laidIn, PLATE, RACK, ROSTER, STACK, STANDS, valvePost, WASHER, WRAP } from './crystalPlan';
import type { Plates } from './frame';
import { Kit } from './kit';
import { hue, lamp, screen, stand } from './machines';
import type { Matter } from './matter';
import { STAND_TOP } from './storeCrew';
import { WHEEL } from './tools';

/** The control cabin, open to the hall in front and glazed on the side of the bed, with its desk inside. */
export function cabin(k: Kit, on: number) {
  const { from, to, back, front, top } = CABIN, mid = (from + to) / 2, wide = to - from, deep = front - back, z = (front + back) / 2;
  k.part('cabin', () => {
    k.box('panel', tint.pearl, [mid, top / 2, back + 0.05], [wide, top, 0.1]); k.box('panel', tint.pearl, [from + 0.05, top / 2, z], [0.1, top, deep]);
    k.box('panel', tint.pearl, [to - 0.05, 0.45, z], [0.1, 0.9, deep]);
    for (const s of [back + 0.12, z, front - 0.06]) k.box('paint', tint.slate, [to - 0.05, 1.85, s], [0.09, 1.9, 0.1]);
    for (const s of [(back + 0.12 + z) / 2, (z + front - 0.06) / 2]) k.box('glass', 0xa9dcf0, [to - 0.05, 1.85, s], [0.03, 1.84, deep / 2 - 0.2], { bevel: 0 });
    k.box('paint', tint.slate, [from + 0.07, top / 2, front - 0.06], [0.14, top, 0.12]);
    k.box('panel', tint.pearl, [mid, top + 0.07, z + 0.05], [wide + 0.2, 0.16, deep + 0.3], { bevel: 0.04 }); k.box('paint', tint.brass, [mid, top + 0.07, front + 0.21], [wide + 0.2, 0.07, 0.03]);
    lamp(k, hue.white, 5 * on, [mid, top - 0.04, z + 0.5], [1.9, 0.03, 0.22]);
    // Three wide readings on the back wall.
    for (const s of [-1, 0, 1]) screen(k, s ? hue.cool : 0x7affbb, 1.1 * on, [mid + s * 0.98, 1.85, back + 0.15], 0.8, 0.62, s + 2);
  });
  k.part('desk', () => k.at([DESK.x, 0, DESK.z], 0, (a) => {
    a.box('machine', 0x46565a, [0, 0.46, -0.04], [2.2, 0.9, 0.52], { bevel: 0.05 }); a.box('paint', 0x24353a, [0, DESK.top - 0.035, 0.02], [2.3, 0.07, 0.8]);
    for (const s of [-0.62, 0.62]) { screen(a, s < 0 ? hue.cool : 0x7affbb, 1.4 * on, [s, 1.28, -0.24], 0.6, 0.36, s * 3); a.box('steel', 0x6d777b, [s, 1.03, -0.3], [0.07, 0.2, 0.05]); }
    for (let i = 0; i < 7; i++) a.box('paint', i % 3 ? 0x7b868a : tint.red, [-0.72 + i * 0.24, DESK.top + 0.012, 0.36], [0.06, 0.02, 0.05], { bevel: 0 });
  }));
  k.part('lamp column', () => {
    const { x, y, z: c, step } = STACK;
    k.rod('machine', hue.dark, [x, y - 0.02, c], [x, y + 4 * step, c], 0.03, 0.03, 8);
    for (let i = 0; i <= 4; i++) k.rod('machine', hue.dark, [x, y + i * step - 0.012, c], [x, y + i * step + 0.012, c], 0.085, 0.085, 16);
  });
}
/** Duty board and level plate. */
export function boards(k: Kit, plates: Plates, level: number, on: number, canUpgrade: boolean) {
  for (const [post, roster] of [[ROSTER, true], [PLATE, false]] as const) k.part(roster ? 'duty board' : 'level board', () => k.at([post.x, 0, post.z], 0, (a) => {
    a.box('steel', hue.dark, [0, 0.06, 0], [0.86, 0.12, 0.6]); a.girder('paint', tint.slate, [0, 0.12, 0], [0, 1.3, 0], 0.2, 0.2);
    a.box('paint', tint.frost, [0, 1.56, 0], [1.08, 1.14, 0.22]); a.box('shade', 0x15181a, [0, 1.56, 0.12], [0.93, 0.98, 0.04]); lamp(a, hue.warm, 3 * on, [0, 2.08, 0.15], [0.89, 0.032, 0.047]);
    if (roster) screen(a, 0x5cf1c2, 1.3 * on, [0, 1.54, 0.19], 0.76, 0.74);
    else {
      if (canUpgrade) for (const s of [-1, 1]) a.rod('paint', hue.hazard, [s * 0.31, 1.72, 0.17], [0, 1.95, 0.17], 0.04);
      plates.put(String(level), [post.x, canUpgrade ? 1.39 : 1.56, post.z + 0.15], 0.48);
    }
  }));
}
/** The pedestal under the wheel of the washer, and its pipe. */
export function jetPost(k: Kit) {
  const { x, z } = valvePost, c = z - WHEEL.ahead;
  k.part('jet pedestal', () => {
    k.rod('steel', hue.dark, [x, 0.004, c], [x, 0.07, c], 0.2, 0.2, 18); k.rod('paint', tint.slate, [x, 0.07, c], [x, WHEEL.height - 0.03, c], 0.07, 0.055, 14);
    k.hose('steel', 0xaeb9b7, [[x, 0.3, c - 0.05], [x, 0.3, c - 0.35], [x, 0.3, WASHER.near + 0.051]], 0.05, 10, 8);
  });
}

/** One bay from its left end: the lamp of the check, the padded rack, both stands. `wraps`: its table for the cases. */
export function bay(k: Kit, x0: number, i: number, kind: CrystalResource, wraps: boolean, on: number) {
  k.part('check bench', () => k.at([x0 + BENCH.x, 0, BENCH.z], 0, (a) => {
    for (const s of [-0.86, 0.86]) for (const d of [-0.28, 0.28]) a.box('steel', 0x7d878a, [s, (BENCH.top - 0.05) / 2, d], [0.06, BENCH.top - 0.05, 0.06]);
    a.box('tiles', 0xe2e6e2, [0, BENCH.top - 0.03, 0.02], [1.94, 0.06, 0.8]); a.box('paint', tint.slate, [0, 0.36, 0], [1.7, 0.04, 0.6]);
    // The piece under the lamp, on its black plate.
    a.box('shade', 0x14191c, [0, BENCH.top + 0.02, -0.12], [0.7, 0.04, 0.4]); gem(a, kind, lying('x', 0, BENCH.top + 0.135, -0.13, 0.46), 0.09, 0.46);
    a.rod('steel', 0x8a949a, [0.8, BENCH.top, -0.3], [0.8, 1.86, -0.3], 0.025, 0.025, 8); a.rod('steel', 0x8a949a, [0.8, 1.84, -0.3], [0.1, 1.9, -0.16], 0.022, 0.022, 8);
    a.rod('paint', tint.brass, [0, 1.74, -0.13], [0, 1.95, -0.13], 0.25, 0.09, 22, false); lamp(a, hue.white, 9 * on, [0, 1.76, -0.13], [0.28, 0.02, 0.28]);
    screen(a, 0x7affbb, 1.2 * on, [-0.66, 1.26, -0.26], 0.42, 0.3, i + 4); a.box('steel', 0x6d777b, [-0.66, 1.03, -0.3], [0.06, 0.14, 0.05]);
  }));
  k.part('padded rack', () => k.at([x0 + RACK.x, 0, RACK.z], 0, (a) => {
    const { wide: w, deep: d, shelves, across } = RACK, high = shelves.at(-1)! + 0.74;
    for (const s of [-1, 1]) for (const e of [-1, 1]) a.box('paint', tint.slate, [s * (w / 2 - 0.035), high / 2, e * (d / 2 - 0.035)], [0.07, high, 0.07]);
    a.box('panel', tint.pearl, [0, high / 2 + 0.1, -d / 2 + 0.02], [w - 0.14, high - 0.3, 0.03]); a.box('paint', tint.brass, [0, high, 0], [w, 0.06, d]);
    for (const y of shelves) {
      a.box('steel', 0x7b868a, [0, y - 0.05, 0], [w - 0.02, 0.05, d - 0.02]); a.box('cloth', 0x8d9aa0, [0, y + 0.01, 0.01], [w - 0.16, 0.08, d - 0.1], { bevel: 0.03 });
      for (let j = 0; j < across; j++) for (const s of [-1, 1]) a.box('cloth', 0x6e7c84, [padAt(j) + s * 0.17, y + 0.09, 0.01], [0.07, 0.1, d - 0.14], { bevel: 0.03 });
    }
    lamp(a, hue.white, 4 * on, [0, high - 0.05, d / 2 - 0.02], [w - 0.3, 0.03, 0.04]);
  }));
  STANDS.forEach((s, n) => k.part('case stand ' + n, () => k.at([x0 + s.x, 0, s.z], 0, (a) => stand(a, STAND_TOP))));
  if (wraps) k.part('wrapping table', () => k.at([x0 + WRAP.x, 0, WRAP.z], 0, (a) => {
    for (const s of [-0.82, 0.82]) for (const d of [-0.26, 0.26]) a.box('steel', 0x7d878a, [s, (WRAP.top - 0.05) / 2, d], [0.06, WRAP.top - 0.05, 0.06]);
    a.box('concrete', 0x9a7a4c, [0, WRAP.top - 0.03, 0.01], [1.86, 0.06, 0.78]);
    // A roll of padding at the end, an open case and its lid.
    a.rod('cloth', 0xb9c6c8, [-0.76, WRAP.top + 0.17, -0.3], [-0.76, WRAP.top + 0.17, 0.3], 0.16, 0.16, 20); a.box('cloth', 0xb9c6c8, [-0.42, WRAP.top + 0.008, 0], [0.5, 0.014, 0.56], { bevel: 0 });
    for (const s of [-1, 1]) { a.box('panel', tint.frost, [0.58, WRAP.top + 0.1, -0.12 + s * 0.17], [0.52, 0.2, 0.03]); a.box('panel', tint.frost, [0.58 + s * 0.245, WRAP.top + 0.1, -0.12], [0.03, 0.2, 0.31]); }
    a.box('cloth', 0x8d9aa0, [0.58, WRAP.top + 0.04, -0.12], [0.45, 0.07, 0.3], { bevel: 0.02 });
  }));
}
const padAt = (j: number) => (j - (RACK.across - 1) / 2) * 0.53;
/** The pieces that lie in the racks: as many as the store holds. The ones in front of the eyes go first. */
export function racked(m: Matter, root: T.Group, x0s: readonly number[], kind: CrystalResource, share: number) {
  const k = new Kit(), r = 0.15, long = 0.64;
  k.part('laid crystal', () => gem(k, kind, lying('z', 0, 0, 0, long), r, long));
  const places = Array.from({ length: HELD }, (_, i) => [1, 2, 0][Math.floor(i / RACK.across)]!).flatMap((s, i) => x0s.map((x0) => new T.Matrix4().makeTranslation(x0 + RACK.x + padAt(i % RACK.across), RACK.shelves[s]! + 0.055 + r * cuts[kind].slim, RACK.z + 0.02)));
  const group = m.copies(k, 'Laid crystals', places);
  root.add(group);
  let last = -1;
  const read = (next: number) => {
    const count = laidIn(next) * x0s.length;
    if (count === last) return false;
    last = group.userData.shown = count;
    group.traverse((o) => { if (o instanceof T.InstancedMesh) o.count = count; });
    return true;
  };
  read(share);
  return read;
}

/** The lamps under which the crew waits, hung from the roof. */
export function dutyLamps(k: Kit, level: number, H: number) {
  const { y, z } = DUTY;
  for (const x of dutyAt(level)) k.part('service lamp', () => {
    k.rod('paint', tint.slate, [x, y + 0.42, z], [x, H - 0.23, z], 0.018, 0.018, 8); k.rod('machine', hue.dark, [x, y + 0.1, z], [x, y + 0.42, z], 0.11, 0.05, 14);
    k.rod('paint', tint.brass, [x, y - 0.08, z], [x, y + 0.16, z], 0.36, 0.14, 20, false); k.rod('standby', new T.Color(hue.warm).multiplyScalar(11), [x, y - 0.06, z], [x, y - 0.03, z], 0.31, 0.31, 20);
  });
}
