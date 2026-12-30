/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 | docs/DESIGN_SYSTEM_APP.md §14.212 */
import * as T from 'three';
import type { ResourceId } from '@atg/shared';
import { CONSULT, COUNTER, PLANTER, SEAT, seatsAt, SHELF, stands } from './clinicPlan';
import { halo, medallion, shine, tone } from './clinicShell';
import { CHILD_STEP } from './homesPlan';
import { plant } from './homesRooms';
import type { Kit } from './kit';
import { lamp, screen, stand } from './machines';
import { STAND_TOP } from './storeCrew';

/** A soft seat of pearl and cloth. Whoever sits looks along +z, the middle of the seat is the origin. */
function seat(k: Kit, { x, z, face }: { x: number; z: number; face: number }, cloth: number, step = false) {
  const h = SEAT.height, front = 0.19, back = -0.26, mid = (front + back) / 2;
  k.part('seat', () => k.at([x, 0, z], face, (a) => {
    a.box('cloth', cloth, [0, h - 0.05, mid], [0.5, 0.1, front - back], { bevel: 0.035 });
    a.box('panel', tone.pearl, [0, h - 0.13, mid - 0.02], [0.54, 0.06, 0.42], { bevel: 0.02 });
    a.rod('steel', tone.brass, [0, 0.03, mid - 0.04], [0, h - 0.16, mid - 0.04], 0.035, 0.05, 14); a.rod('steel', tone.carbon, [0, 0, mid - 0.04], [0, 0.03, mid - 0.04], 0.2, 0.18, 22);
    a.box('cloth', cloth, [0, 0.76, back - 0.1], [0.5, 0.5, 0.07], { rot: [-0.12, 0, 0], bevel: 0.03 }); a.box('panel', tone.pearl, [0, 0.72, back - 0.165], [0.54, 0.62, 0.05], { rot: [-0.12, 0, 0], bevel: 0.02 });
    // The feet of a child stand on a step.
    if (step) a.box('concrete', tone.warm, [0, CHILD_STEP / 2, front + 0.21], [0.36, CHILD_STEP, 0.3], { bevel: 0.012 });
  }));
}

/** The counter under the sign of the clinic, and the seats that look at the hall. */
export function reception(k: Kit, on: number, children: ReadonlySet<number>) {
  const { x, z, width: w, depth: d, top, back } = COUNTER;
  k.part('counter', () => {
    k.box('panel', tone.pearl, [x, (top - 0.05) / 2, z], [w, top - 0.05, d], { bevel: 0.09 }); k.box('concrete', 0x9a7452, [x, top - 0.025, z], [w + 0.1, 0.05, d + 0.04]);
    k.box('steel', tone.brass, [x, 0.12, z + d / 2 + 0.006], [w - 0.2, 0.05, 0.012], { bevel: 0 }); lamp(k, tone.amber, 2.4 * on, [x, top - 0.12, z + d / 2 + 0.008], [w - 0.3, 0.03, 0.012]);
    for (let i = -3; i <= 3; i++) k.box('panel', tone.warm, [x + i * 0.27, 0.52, z + d / 2 + 0.008], [0.06, 0.6, 0.016], { bevel: 0.005 });
    // A bowl of mint on the hall side, out of the way of the hands.
    k.rod('panel', tone.terracotta, [x + 0.88, top, z + 0.12], [x + 0.88, top + 0.1, z + 0.12], 0.07, 0.12, 18);
    plant(k, x + 0.88, top + 0.1, z + 0.12, 0.24, 1, false);
  });
  k.part('sign wall', () => {
    k.box('machine', 0x39434a, [x, 1.65, back], [2.7, 3.3, 0.16], { bevel: 0.05 }); k.box('steel', tone.brass, [x, 3.34, back], [2.7, 0.06, 0.2], { bevel: 0.01 });
    medallion(k, x, 2.55, back + 0.08, 0.56); lamp(k, tone.amber, 2.2 * on, [x, 3.27, back + 0.12], [2.3, 0.03, 0.05]);
  });
  seatsAt.forEach((s, i) => seat(k, s, i % 2 ? 0x7fa79a : 0xb98468, children.has(i + 1)));
  const p = PLANTER, count = Math.round(p.width / 0.36);
  k.part('planter', () => { k.box('panel', tone.pearl, [p.x, p.top / 2, p.z], [p.width, p.top, p.depth], { bevel: 0.05 }); k.box('steel', tone.brass, [p.x, p.top - 0.08, p.z + p.depth / 2 + 0.004], [p.width - 0.1, 0.03, 0.008], { bevel: 0 }); k.box('concrete', 0x3a2a1e, [p.x, p.top + 0.004, p.z], [p.width - 0.08, 0.012, p.depth - 0.08], { bevel: 0 }); });
  k.part('plants', () => { for (let i = 0; i < count; i++) plant(k, p.x + (i - (count - 1) / 2) * 0.35, p.top, p.z, 0.5 + ((i * 5) % 4) * 0.07, i * 4 + 1, false); });
  for (const s of stands) k.part('case stand', () => k.at([s.x, 0, s.z], 0, (a) => stand(a, STAND_TOP)));
}

/** Two seats face to face between two glass screens, a round table behind them, a ring of light above. */
export function consulting(k: Kit, on: number, ceiling: number) {
  const { left, right, front, back, z, patient, doctor } = CONSULT, deep = front - back, mid = (front + back) / 2, x = (left + right) / 2;
  k.part('consulting room', () => {
    for (const at of [left, right]) {
      k.box('glass', 0xcfe6e0, [at, 1.3, mid], [0.03, 2.1, deep - 0.1], { bevel: 0 }); k.box('panel', tone.mint, [at, 0.12, mid], [0.07, 0.24, deep]); k.box('steel', tone.brass, [at, 2.38, mid], [0.07, 0.06, deep], { bevel: 0.01 });
      for (const s of [front, back]) k.rod('steel', tone.brass, [at, 0, s], [at, 2.46, s], 0.03, 0.03, 12);
    }
    k.box('panel', tone.warm, [x, 1.25, back], [right - left - 0.1, 2.5, 0.1]); k.box('steel', tone.brass, [x, 2.53, back], [right - left - 0.1, 0.05, 0.14], { bevel: 0.01 });
    screen(k, tone.mint, 0.9 * on, [x, 1.72, back + 0.12], 1.1, 0.66, 3);
    for (const [dx, c] of [[-1.35, tone.terracotta], [1.35, tone.mint]] as const) { k.box('panel', c, [x + dx, 1.72, back + 0.07], [0.42, 0.56, 0.03], { bevel: 0.01 }); k.box('panel', tone.linen, [x + dx, 1.72, back + 0.09], [0.3, 0.42, 0.012], { bevel: 0 }); }
  });
  k.part('round table', () => {
    k.rod('concrete', 0x9a7452, [x, 0.68, z - 1.05], [x, 0.72, z - 1.05], 0.42, 0.42, 28); k.rod('steel', tone.brass, [x, 0.03, z - 1.05], [x, 0.68, z - 1.05], 0.035, 0.035, 12); k.rod('steel', tone.carbon, [x, 0, z - 1.05], [x, 0.03, z - 1.05], 0.24, 0.22, 24);
    k.rod('panel', tone.pearl, [x - 0.12, 0.72, z - 1], [x - 0.12, 0.82, z - 1], 0.03, 0.04, 14); k.rod('panel', tone.pearl, [x + 0.14, 0.72, z - 1.1], [x + 0.14, 0.95, z - 1.1], 0.07, 0.045, 16);
  });
  seat(k, { x: patient, z, face: Math.PI / 2 }, 0xb98468); seat(k, { x: doctor, z, face: -Math.PI / 2 }, 0x7fa79a);
  k.part('halo', () => halo(k, x, 3.5, z, ceiling, 0.75, 6 * on));
}

/** Colours of the packs of each medicine: how one set of shelves is told from the next. */
const BAND = [tone.mint, tone.terracotta, tone.blue] as const;
export function shelf(k: Kit, x: number, i: number, on: number) {
  const { z, width: w, depth: d, top, tiers } = SHELF;
  k.part('medicine shelf ' + (i + 1), () => {
    for (const s of [-1, 1]) k.box('panel', tone.pearl, [x + s * (w / 2 - 0.03), top / 2, z], [0.06, top, d]);
    k.box('panel', tone.warm, [x, top / 2, z - d / 2 + 0.02], [w - 0.12, top - 0.02, 0.03], { bevel: 0 }); k.box('panel', tone.pearl, [x, top + 0.03, z], [w, 0.06, d]);
    for (const y of [0.1, ...tiers.slice(0)]) k.box('concrete', 0x9a7452, [x, y - 0.02, z + 0.02], [w - 0.13, 0.035, d - 0.07], { bevel: 0.008 });
    k.box('paint', BAND[i]!, [x, top + 0.03, z + d / 2 + 0.006], [w - 0.1, 0.045, 0.012], { bevel: 0 }); lamp(k, tone.amber, 2 * on, [x, top - 0.03, z + d / 2 - 0.08], [w - 0.2, 0.02, 0.04]);
  });
}
/** A pack of medicine: small bottles, sachets, or a cold box. */
export function pack(k: Kit, i: number) {
  const c = BAND[i]!;
  if (i === 0) for (const s of [-0.065, 0.065]) { k.rod('panel', tone.linen, [s, 0, 0], [s, 0.24, 0], 0.055, 0.055, 14); k.rod('paint', c, [s, 0.24, 0], [s, 0.31, 0], 0.035, 0.035, 12); k.rod('paint', c, [s, 0.07, 0], [s, 0.13, 0], 0.057, 0.057, 14); }
  else if (i === 1) { k.box('panel', tone.linen, [0, 0.13, 0], [0.24, 0.26, 0.26], { bevel: 0.015 }); k.box('paint', c, [0, 0.13, 0.131], [0.24, 0.07, 0.004], { bevel: 0 }); }
  else { k.box('panel', 0xcfdde2, [0, 0.15, 0], [0.25, 0.3, 0.28], { bevel: 0.035 }); k.box('paint', c, [0, 0.24, 0], [0.256, 0.03, 0.286], { bevel: 0 }); k.rod('steel', tone.brass, [-0.06, 0.32, 0], [0.06, 0.32, 0], 0.012, 0.012, 8); }
}
export const packName = (resource: ResourceId) => 'Packs ' + resource;
/** Light that shows the medicines in a hall that is warm all over. */
export const shelfLight = (x: number) => ({ at: new T.Vector3(x, 2.7, SHELF.z + 1.5), color: shine(0xfff0d8, 1).getHex() });
