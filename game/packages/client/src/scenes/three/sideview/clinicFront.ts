/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §§14.204, 14.235 | docs/DESIGN_SYSTEM_APP.md §§14.212, 14.237 */
/** What the rooms of the storeys and the lane hold, besides the beds. The rooms are drawn from the hub and from
 * the forecourt up, the lane in the room. */
import type { ResourceId } from '@atg/shared';
import { AIR, CONSULT, COUNTER, CUPBOARD, DECK, hubOf, LANE, LINEN, PACKING, PREPARE, QUIET, RECEPTION, RECORDS, SEAT, seatsAt, SHELF, stands, WATCH, type Frame } from './clinicPlan';
import { medallion, tone } from './clinicShell';
import { CHILD_STEP } from './homesPlan';
import { plant } from './homesRooms';
import type { Kit } from './kit';
import { lamp, screen, stand } from './machines';
import { levelOf } from './sidePlan';
import { STAND_TOP } from './storeCrew';

/** Draws `make` from the middle of a place, with its front along +z. */
export const inPlace = (k: Kit, { u, v, y, yaw }: Frame, make: (k: Kit) => void) => k.at([u, y - DECK, v], yaw, make);

/** A soft seat of pearl and cloth. Whoever sits looks along +z, the middle of the seat is the origin. */
function seat(k: Kit, { x, z, face }: { x: number; z: number; face: number }, cloth: number, step = false) {
  const h = SEAT.height, front = 0.19, back = -0.26, mid = (front + back) / 2;
  k.part('seat', () => k.at([x, 0.001, z], face, (a) => {
    a.box('cloth', cloth, [0, h - 0.05, mid], [0.5, 0.1, front - back], { bevel: 0.035 });
    a.box('panel', tone.pearl, [0, h - 0.13, mid - 0.02], [0.54, 0.06, 0.42], { bevel: 0.02 });
    a.rod('steel', tone.brass, [0, 0.03, mid - 0.04], [0, h - 0.16, mid - 0.04], 0.035, 0.05, 14); a.rod('steel', tone.carbon, [0, 0, mid - 0.04], [0, 0.03, mid - 0.04], 0.2, 0.18, 22);
    a.box('cloth', cloth, [0, 0.76, back - 0.1], [0.5, 0.5, 0.07], { rot: [-0.12, 0, 0], bevel: 0.03 }); a.box('panel', tone.pearl, [0, 0.72, back - 0.165], [0.54, 0.62, 0.05], { rot: [-0.12, 0, 0], bevel: 0.02 });
    // The feet of a child stand on a step.
    if (step) a.box('concrete', tone.warm, [0, CHILD_STEP / 2, front + 0.21], [0.36, CHILD_STEP, 0.3], { bevel: 0.012 });
  }));
}

/** The counter under the sign of the clinic, and the seats that look at the garden. */
export function reception(k: Kit, on: number, children: ReadonlySet<number>) {
  const { width: w, depth: d, top, back } = COUNTER;
  inPlace(k, COUNTER.at, (q) => {
    q.part('counter', () => {
      q.box('panel', tone.pearl, [0, (top - 0.05) / 2 + 0.001, 0], [w, top - 0.05, d], { bevel: 0.09 }); q.box('concrete', tone.wood, [0, top - 0.025, 0], [w + 0.1, 0.05, d + 0.04]);
      q.box('steel', tone.brass, [0, 0.12, d / 2 + 0.006], [w - 0.2, 0.05, 0.012], { bevel: 0 }); lamp(q, tone.amber, 2.4 * on, [0, top - 0.12, d / 2 + 0.008], [w - 0.3, 0.03, 0.012]);
      for (let i = -3; i <= 3; i++) q.box('panel', tone.warm, [i * 0.25, 0.52, d / 2 + 0.008], [0.06, 0.6, 0.016], { bevel: 0.005 });
      // A bowl of mint at the end, out of the way of the hands.
      q.rod('panel', tone.terracotta, [0.82, top, 0.1], [0.82, top + 0.1, 0.1], 0.07, 0.11, 18); plant(q, 0.82, top + 0.1, 0.1, 0.22, 1, false);
    });
    q.part('sign wall', () => {
      q.box('machine', 0x39434a, [0, 1.5, back], [2.5, 2.99, 0.12], { bevel: 0.04 }); q.box('steel', tone.brass, [0, 3.02, back], [2.5, 0.05, 0.16], { bevel: 0.01 });
      medallion(q, 0, 2.25, back + 0.06, 0.5); lamp(q, tone.amber, 2.2 * on, [0, 2.95, back + 0.1], [2.1, 0.03, 0.05]);
    });
  });
  inPlace(k, RECEPTION, (q) => {
    seatsAt.forEach((x, i) => seat(q, { x, z: 0, face: 0 }, i % 2 ? 0x7fa79a : 0xb98468, children.has(i + 1)));
    const wide = 3, z = -1.02, high = 0.62, count = 8;
    q.part('planter', () => { q.box('panel', tone.pearl, [0, high / 2 + 0.001, z], [wide, high, 0.4], { bevel: 0.05 }); q.box('steel', tone.brass, [0, high - 0.08, z + 0.204], [wide - 0.1, 0.03, 0.008], { bevel: 0 }); q.box('concrete', 0x3a2a1e, [0, high + 0.004, z], [wide - 0.08, 0.012, 0.32], { bevel: 0 }); });
    q.part('plants', () => { for (let i = 0; i < count; i++) plant(q, (i - (count - 1) / 2) * 0.35, high, z, 0.4 + ((i * 5) % 4) * 0.05, i * 4 + 1, false); });
  });
}

/** Two seats face to face, a round table behind them, and a screen on the wall. */
export function consulting(k: Kit, on: number) {
  const { patient, doctor, back } = CONSULT;
  inPlace(k, CONSULT.at, (q) => {
    q.part('consulting room', () => {
      q.box('panel', tone.warm, [0, 1.25, back], [2.9, 2.49, 0.08]); q.box('steel', tone.brass, [0, 2.53, back], [2.9, 0.05, 0.12], { bevel: 0.01 });
      screen(q, tone.mint, 0.9 * on, [0, 1.72, back + 0.09], 1.1, 0.66, 3);
      for (const [dx, c] of [[-1.08, tone.terracotta], [1.08, tone.mint]] as const) { q.box('panel', c, [dx, 1.72, back + 0.055], [0.42, 0.56, 0.03], { bevel: 0.01 }); q.box('panel', tone.linen, [dx, 1.72, back + 0.075], [0.3, 0.42, 0.012], { bevel: 0 }); }
    });
    q.part('round table', () => {
      const z = -1.05;
      q.rod('concrete', tone.wood, [0, 0.68, z], [0, 0.72, z], 0.42, 0.42, 28); q.rod('steel', tone.brass, [0, 0.03, z], [0, 0.68, z], 0.035, 0.035, 12); q.rod('steel', tone.carbon, [0, 0.001, z], [0, 0.03, z], 0.24, 0.22, 24);
      q.rod('panel', tone.pearl, [-0.12, 0.72, z + 0.05], [-0.12, 0.82, z + 0.05], 0.03, 0.04, 14); q.rod('panel', tone.pearl, [0.14, 0.72, z - 0.05], [0.14, 0.95, z - 0.05], 0.07, 0.045, 16);
    });
    seat(q, { x: patient, z: 0, face: Math.PI / 2 }, 0xb98468); seat(q, { x: doctor, z: 0, face: -Math.PI / 2 }, 0x7fa79a);
  });
}
/** The other rooms of the storeys: where trays are prepared, where linen and records are kept, and the quiet room. */
export function upstairs(k: Kit, level: number, on: number) {
  inPlace(k, PREPARE.at, (q) => q.part('preparation bench', () => {
    const { width: w, depth: d, top } = PREPARE;
    q.box('panel', tone.pearl, [0, (top - 0.05) / 2 + 0.001, -0.02], [w - 0.1, top - 0.05, d - 0.1], { bevel: 0.04 }); q.box('concrete', tone.wood, [0, top - 0.025, 0], [w, 0.05, d]); q.box('steel', tone.brass, [0, 0.12, d / 2 - 0.05], [w - 0.4, 0.04, 0.02], { bevel: 0 });
    for (let i = 0; i < 5; i++) { const x = -1.05 + i * 0.27; q.rod('panel', tone.linen, [x, top, -0.16], [x, top + 0.17 + (i % 3) * 0.05, -0.16], 0.055, 0.05, 14); q.rod('paint', [tone.mint, tone.terracotta, tone.blue][i % 3]!, [x, top + 0.17 + (i % 3) * 0.05, -0.16], [x, top + 0.23 + (i % 3) * 0.05, -0.16], 0.035, 0.035, 10); }
    for (const x of [0.5, 0.95]) { q.box('panel', tone.pearl, [x, top + 0.02, -0.1], [0.38, 0.03, 0.28], { bevel: 0.012 }); q.rod('panel', tone.terracotta, [x, top + 0.035, -0.12], [x, top + 0.12, -0.12], 0.05, 0.06, 14); }
    screen(q, tone.mint, 0.8 * on, [0, 1.72, -0.42], 0.9, 0.42, 6);
  }));
  const wall = (f: Frame, w: number, name: string, fill: (q: Kit, x: number, y: number, i: number) => void) => inPlace(k, f, (q) => q.part(name, () => {
    for (const s of [-1, 1]) q.box('panel', tone.pearl, [s * (w / 2 - 0.03), 1.05, 0], [0.06, 2.1, 0.44]); q.box('panel', tone.pearl, [0, 2.13, 0], [w, 0.06, 0.44]); q.box('panel', tone.warm, [0, 1.05, -0.2], [w - 0.12, 2.08, 0.03], { bevel: 0 });
    for (const y of [0.14, 0.62, 1.1, 1.58]) { q.box('concrete', tone.wood, [0, y - 0.02, 0.01], [w - 0.13, 0.035, 0.38], { bevel: 0.008 }); for (let i = 0; i < 6; i++) fill(q, (i - 2.5) * ((w - 0.3) / 6), y, i); }
    lamp(q, tone.amber, 2 * on, [0, 2.09, 0.18], [w - 0.2, 0.02, 0.04]);
  }));
  wall(LINEN.at, LINEN.width, 'linen shelves', (q, x, y, i) => { q.box('cloth', i % 3 ? tone.linen : 0x8fb8a8, [x, y + 0.13, 0], [0.34, 0.24 + (i % 2) * 0.05, 0.3], { bevel: 0.05 }); });
  wall(RECORDS.at, RECORDS.width, 'record shelves', (q, x, y, i) => { for (let j = 0; j < 4; j++) q.box('panel', [tone.warm, tone.mint, tone.linen, tone.terracotta][(i + j) % 4]!, [x - 0.14 + j * 0.09, y + 0.15, 0], [0.075, 0.3 - ((i * j) % 3) * 0.03, 0.27], { bevel: 0.01 }); });
  if (levelOf(level) > 1) inPlace(k, QUIET, (q) => {
    seat(q, { x: -0.95, z: 0, face: 0.35 }, 0x7fa79a); seat(q, { x: 0.95, z: 0, face: -0.35 }, 0xb98468);
    q.part('quiet planter', () => { q.box('panel', tone.pearl, [0, 0.31, -0.62], [1.3, 0.62, 0.36], { bevel: 0.05 }); q.box('concrete', 0x3a2a1e, [0, 0.624, -0.62], [1.2, 0.012, 0.28], { bevel: 0 }); for (let i = 0; i < 3; i++) plant(q, (i - 1) * 0.38, 0.62, -0.62, 0.36, i * 4 + 1, false); });
  });
}
/** What stands in the lane: the desk that watches over the beds, the stands, the packing table, the air machine and a cupboard. */
export function laneRooms(k: Kit, level: number, on: number) {
  const hub = hubOf(level), n = levelOf(level);
  k.at([hub + WATCH.u, 0, WATCH.z], 0, (q) => q.part('watch desk', () => {
    const { width: w, depth: d, top } = WATCH;
    q.box('panel', tone.pearl, [0, (top - 0.05) / 2, -0.03], [w - 0.2, top - 0.05, d - 0.12], { bevel: 0.05 }); q.box('concrete', tone.wood, [0, top - 0.025, 0], [w, 0.05, d]); q.box('steel', tone.brass, [0, 0.12, d / 2 - 0.08], [w - 0.4, 0.04, 0.02], { bevel: 0 });
    for (const [i, x] of [-0.78, 0, 0.78].entries()) { q.rod('steel', tone.brass, [x, top, -0.14], [x, top + 0.22, -0.14], 0.02, 0.02, 8); screen(q, tone.mint, 1.1 * on, [x, top + 0.42, -0.14], 0.66, 0.4, i + 11); }
  }));
  for (const s of stands) k.part('case stand', () => k.at([hub + s.u, 0, s.z], 0, (a) => stand(a, STAND_TOP)));
  k.at([hub + PACKING.u, 0, PACKING.z], 0, (q) => q.part('packing table', () => {
    const { width: w, depth: d, top } = PACKING;
    for (const x of [-1, 1]) for (const z of [-1, 1]) q.box('steel', tone.slate, [x * (w / 2 - 0.08), (top - 0.05) / 2, z * (d / 2 - 0.08)], [0.07, top - 0.05, 0.07]); q.box('concrete', tone.wood, [0, top - 0.025, 0], [w, 0.05, d]); q.box('steel', 0x66706f, [0, 0.32, 0], [w - 0.2, 0.04, d - 0.14]);
    for (const [x, c] of [[-0.75, tone.mint], [0.8, tone.terracotta]] as const) { q.box('panel', tone.linen, [x, 0.51, 0], [0.5, 0.33, 0.4], { bevel: 0.03 }); q.box('paint', c, [x, 0.55, 0.202], [0.5, 0.07, 0.006], { bevel: 0 }); }
    for (const [x, c] of [[-0.95, tone.mint], [-0.72, tone.blue], [0.9, tone.terracotta]] as const) { q.rod('panel', tone.linen, [x, top, -0.14], [x, top + 0.2, -0.14], 0.06, 0.06, 14); q.rod('paint', c, [x, top + 0.2, -0.14], [x, top + 0.26, -0.14], 0.04, 0.04, 12); }
  }));
  if (n > 1) k.at([hub + AIR.u, 0, AIR.z], 0, (q) => q.part('air column', () => {
    const { radius: r, high: h } = AIR;
    q.rod('machine', tone.carbon, [0, 0, 0], [0, 0.26, 0], r + 0.1, r + 0.05, 32); q.rod('panel', tone.pearl, [0, 0.26, 0], [0, h, 0], r, r, 32); q.rod('panel', tone.warm, [0, h, 0], [0, h + 0.2, 0], r, 0.26, 32); q.rod('panel', tone.pearl, [0, h + 0.2, 0], [0, LANE.clear - 0.004, 0], 0.22, 0.22, 20);
    for (const y of [0.8, 1.9]) q.rod('steel', tone.brass, [0, y, 0], [0, y + 0.07, 0], r + 0.025, r + 0.025, 32);
    for (let i = 0; i < 4; i++) q.box('shade', 0x20282c, [0, 1 + i * 0.14, r - 0.02], [0.52, 0.05, 0.05], { bevel: 0 }); lamp(q, tone.mint, 1.8 * on, [0, 1.68, r + 0.004], [0.4, 0.1, 0.012]);
  }));
  if (n > 2) k.at([hub + CUPBOARD.u, 0, CUPBOARD.z], 0, (q) => q.part('cupboard', () => {
    const w = CUPBOARD.width; q.box('panel', tone.pearl, [0, 1.05, -0.02], [w, 2.1, 0.4], { bevel: 0.03 }); for (const s of [-1, 0, 1]) { q.box('panel', tone.warm, [(s * w) / 3.2, 1.08, 0.19], [w / 3.5, 1.8, 0.02], { bevel: 0.008 }); q.rod('steel', tone.brass, [(s * w) / 3.2 + 0.2, 0.95, 0.215], [(s * w) / 3.2 + 0.2, 1.25, 0.215], 0.012, 0.012, 7); } q.box('paint', tone.mint, [0, 2.06, 0.185], [w - 0.1, 0.05, 0.012], { bevel: 0 });
  }));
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
