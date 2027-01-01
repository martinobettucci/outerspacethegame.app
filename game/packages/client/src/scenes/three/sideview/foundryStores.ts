/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** Everything reached from the floor. Marks stay on a physical control,
 * separate from the thing moving under the crane. */
import * as T from 'three';
import type { FoundryFacts } from '../../../interior/foundry';
import type { RoomPlan } from '../../../interior/roomPlan';
import { paint as p } from '../atelier';
import {
  BADGE, BAYS, BENCH_X, CHECK, DECK, DESK, DUTY, GUARD, KEYS, KEY_Z, LAMPS,
  LEVEL, PLANS, SHELF, SOFFIT, WHEEL,
} from './foundryPlan';
import { Plates } from './frame';
import { Kit } from './kit';
import { hue, lamp, screen } from './machines';
import type { Matter } from './matter';
import type { Mark } from './stage';
import { WHEEL as VALVE } from './tools';
import { boards, pumpDesk } from './waterLine';
import { fuelCell, siliconBoard } from './workshopLooks';
import { BENCH } from './workshopPlan';
import { shownOf } from './yardPlan';
import { console as consoleDesk, heavySlab, lightPlates, yardBench } from './yardStores';

const TIERS = [0.18, 0.87, 1.56], amber = 0xffae47;
const SHELF_WIDTH = 1.86;
const PATTERN_Z = -4.92;
type At = { x: number; z: number };

export function marksOf(plan: RoomPlan) {
  const marks = new Map<string, Mark>();
  const mark = (id: string, { x, z }: At, width: number, height: number, depth: number) => {
    if (!plan.objects.some(o => o.id === id)) return;
    marks.set(id, { aimAtPin: true, boxes: [new T.Box3(
      new T.Vector3(x - width / 2, 0, z - depth / 2), new T.Vector3(x + width / 2, height, z + depth / 2),
    )], pins: [new T.Vector3(x, height, z + depth / 2)] });
  };
  mark('desk-shift', DUTY, 1.14, 2.16, 0.63);
  mark('desk-level', LEVEL, 1.14, 2.16, 0.63);
  mark('desk-works', DESK, 2.31, 1.87, 0.92);
  mark('desk-post', BADGE, 1.33, 1.61, 0.55);
  mark('desk-garrison', GUARD, 1.48, 1.44, 0.66);
  mark('desk-integrity', CHECK, 1.25, 1.84, 0.68);
  for (const [i, x] of PLANS.entries()) mark('pattern-weapon_l' + (i + 2), { x, z: PATTERN_Z }, 1.57, 1.82, 0.65);
  mark('pattern-salvo_router', { x: BENCH_X, z: BENCH.z }, BENCH.width, 1.45, BENCH.depth);
  plan.foundry!.feeds.forEach((f, i) => mark('bulk-' + f.resource, { x: BAYS[i]!, z: SHELF }, SHELF_WIDTH, 2.36, 0.96));
  return marks;
}

/** Patterns drawn flat on a blue panel. They cannot be taken for barrels
 * on order, even while the lights are out. */
function patterns(k: Kit, on: number) {
  for (const [i, x] of PLANS.entries()) k.part('template', () => k.at([x, 0, PATTERN_Z], 0, a => {
    a.box('machine', p.slate, [0, 0.48, 0], [1.32, 0.96, 0.54]);
    a.box('steel', p.brass, [0, 0.96, 0], [1.53, 0.07, 0.64]);
    a.box('panel', p.cobalt, [0, 1.36, -0.19], [1.44, 0.8, 0.19]);
    for (let j = -5; j <= 5; j++) a.box('paint', 0x5480a7, [j * 0.12, 1.36, -0.091], [0.011, 0.7, 0.006], { bevel: 0 });
    for (const h of [1.22, 1.46]) a.box('paint', p.pearl, [0, h, -0.08], [1.21, 0.022, 0.01], { bevel: 0 });
    for (let j = 0; j < i + 2; j++) a.box('paint', p.amber, [0.27 - j * 0.19, 1.34, -0.07], [0.07, 0.38, 0.01], { bevel: 0 });
    for (const s of [-1, 1]) a.box('paint', p.pearl, [s * 0.6, 1.34, -0.08], [0.025, 0.26, 0.01], { bevel: 0 });
    lamp(a, p.blue, 2.4 * on, [0, 1.7, -0.078], [1.26, 0.042, 0.03]);
    for (let j = 1; j <= 3; j++) {
      a.box('steel', p.carbon, [0, j * 0.24, 0.27], [1.23, 0.211, 0.03]);
      a.box('steel', p.frost, [0, j * 0.24, 0.31], [0.45, 0.035, 0.055]);
    }
  }));
}

export function fittings(k: Kit, plates: Plates, plan: RoomPlan) {
  const on = Number(plan.active);
  boards(k, plates, plan.level, LEVEL, on, plan.objects.some(o => o.id === 'desk-level'), DUTY);
  pumpDesk(k, on, DESK, 'order desk');
  patterns(k, on); yardBench(k, BENCH_X, on);
  k.part('badge board', () => {
    k.box('machine', p.slate, [BADGE.x, 0.48, BADGE.z], [1.04, 0.96, 0.45]);
    k.box('paint', p.ochre, [BADGE.x, 1.24, BADGE.z], [1.32, 0.72, 0.17]);
    for (let j = -1; j <= 1; j++) {
      k.box('panel', p.pearl, [BADGE.x + j * 0.38, 1.2, BADGE.z + 0.1], [0.26, 0.36, 0.06]);
      k.box('steel', p.carbon, [BADGE.x + j * 0.38, 1.4, BADGE.z + 0.14], [0.11, 0.12, 0.04]);
    }
  });
  k.part('guard desk', () => {
    k.box('machine', p.cobalt, [GUARD.x, 0.49, GUARD.z], [1.28, 0.98, 0.56]);
    k.box('panel', p.frost, [GUARD.x, 0.97, GUARD.z], [1.48, 0.08, 0.65]);
    screen(k, p.mint, 2.2 * on, [GUARD.x, 1.24, GUARD.z - 0.16], 0.86, 0.38);
    for (const d of [-1, 1]) k.rod('paint', p.pearl, [GUARD.x, 0.35, GUARD.z + 0.31], [GUARD.x + 0.27 * d, 0.65, GUARD.z + 0.31], 0.036);
  });
  k.part('test box', () => {
    k.box('paint', p.terra, [CHECK.x, 0.88, CHECK.z], [1.12, 1.76, 0.62], { bevel: 0.077 });
    for (let j = 1; j <= 4; j++) k.box('steel', p.joint, [CHECK.x, j * 0.19, CHECK.z + 0.32], [0.91, 0.046, 0.04]);
    for (const d of [-1, 1]) k.rod('paint', p.pearl, [CHECK.x - d * 0.29, 1.03, CHECK.z + 0.32], [CHECK.x + d * 0.29, 1.61, CHECK.z + 0.32], 0.045);
  });
  for (const x of BAYS) k.part('store rack', () => {
    for (const s of [-1, 1]) for (const d of [-1, 1]) k.box('paint', p.slate, [x + 0.89 * s, 1.19, SHELF + 0.42 * d], [0.081, 2.38, 0.09]);
    for (const h of [...TIERS, 2.33]) {
      k.box('steel', p.steel, [x, h - 0.05, SHELF], [SHELF_WIDTH, 0.1, 0.89]);
      k.box('paint', p.ochre, [x, h - 0.05, SHELF + 0.46], [SHELF_WIDTH, 0.087, 0.036]);
    }
    lamp(k, hue.warm, 3 * on, [x, 2.24, SHELF + 0.38], [1.41, 0.04, 0.06]);
  });
  k.at([0, DECK, 0], 0, q => {
    for (const x of KEYS) consoleDesk(q, { x, z: KEY_Z }, on);
    const x = WHEEL.x, z = WHEEL.z - VALVE.ahead;
    q.part('tap stand', () => {
      q.box('machine', p.slate, [x, 0.08, z], [0.65, 0.16, 0.51]);
      q.rod('steel', p.brass, [x, 0.16, z], [x, VALVE.height - 0.024, z], 0.075, 0.065);
      q.rod('steel', p.brass, [x, 0.5, z], [x, 0.5, -5.14], 0.078);
    });
    q.part('pour guard', () => {
      for (let j = 0; j <= 4; j++) {
        const u = 23.79 + j * 1.6;
        q.rod('steel', p.brass, [u, 0, -5.25], [u, 1.11, -5.25], 0.047);
        q.box('paint', p.joint, [u, 0.22, -5.25], [0.11, 0.18, 0.11]);
      }
      for (const y of [0.57, 1.1]) q.rod('paint', p.ochre, [23.79, y, -5.25], [30.19, y, -5.25], 0.035);
    });
  });
  for (const x of LAMPS) k.part('task lamps', () => {
    const z = -3.58;
    k.box('steel', p.carbon, [x, SOFFIT - 0.09, z], [1.49, 0.18, 0.41]);
    lamp(k, hue.warm, 5 * on, [x, SOFFIT - 0.2, z], [1.24, 0.04, 0.3]);
    lamp(k, p.amber, 10, [x, SOFFIT - 0.08, -1.32], [0.84, 0.105, 0.25], 'standby');
  });
}

/** Batches can shrink to nothing. The rack itself remains available for
 * inspection. Upper boards are stacked silicon wafers from the workshop. */
export function stores(m: Matter, root: T.Group, on: number) {
  const draws = [lightPlates, heavySlab, (k: Kit) => fuelCell(k, on), (k: Kit) => {
    for (let i = 0; i < 6; i++) k.at([0, i * 0.086, 0], 0, siliconBoard, 2.82);
  }];
  const racks = BAYS.map((x, i) => {
    const k = new Kit(), n = i === 2 ? 4 : 2;
    k.part('stock', draws[i]!);
    const places = TIERS.flatMap(y => Array.from({ length: n }, (_, j) =>
      new T.Matrix4().makeTranslation(x + ((j + 0.5) / n - 0.5) * 1.53, y + 0.002, SHELF)));
    const g = m.copies(k, 'Supplies', places);
    root.add(g);
    const warn = new Kit();
    warn.part('notice', () => lamp(warn, amber, 3.2 * on, [x, 2.38, SHELF + 0.49], [1.41, 0.09, 0.056], 'beacon'));
    const flag = m.mesh(warn, 'Short shelf');
    root.add(flag);
    return ({ share, short }: FoundryFacts['feeds'][number]) => {
      const count = shownOf(share, places.length);
      if (count === g.userData.shown && flag.visible === short) return false;
      flag.visible = short; g.userData.shown = count;
      for (const child of g.children) { (child as T.InstancedMesh).count = count; child.visible = count > 0; }
      return true;
    };
  });
  return (facts: FoundryFacts) => {
    let changed = false;
    racks.forEach((set, i) => { changed = set(facts.feeds[i]!) || changed; });
    return changed;
  };
}
