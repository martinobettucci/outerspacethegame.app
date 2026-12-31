/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import type { LabFacts } from '../../../interior/lab';
import { buildGear } from '../props';
import { bake } from './bake';
import type { Chorus } from './chorus';
import { Kit } from './kit';
import { shine, tone } from './labLooks';
import { BENCH, hoopAt, shownOf } from './labPlan';
import { hue, shadeless } from './machines';
import type { Stage } from './stage';

/** The article in its own shape and size, the hoop of light that goes along it, and the ten lamps of its progress. */
export function* workbench(stage: Stage, root: T.Group, heard: Chorus, bench: LabFacts['bench']) {
  const { matter: m, library } = stage, { x, z, top, rail, high } = BENCH, on = Number(!!bench?.making);
  if (bench) {
    // One unit of the model is one metre, as on the shelves of the warehouse.
    const g = buildGear(bench.item), box = new T.Box3().setFromObject(g), h = new T.Group();
    g.position.y = -box.min.y;
    h.add(g); h.name = 'Article'; h.position.set(x, top + 0.002, z);
    h.updateMatrixWorld(true);
    yield;
    yield* bake(h);
    root.add(h); library.finish(h);
  }
  const k = new Kit();
  k.part('hoop', () => {
    for (const s of [-1, 1]) {
      k.box('machine', tone.carbon, [0, 0.17, s * rail], [0.34, 0.12, 0.12]);
      for (const a of [-0.11, 0.11]) k.rod('steel', hue.dark, [a, 0.145, s * rail - 0.03], [a, 0.145, s * rail + 0.03], 0.04, 0.04, 12);
      k.box('panel', tone.pearl, [0, (high + 0.23) / 2, s * rail], [0.12, high - 0.23, 0.1], { bevel: 0.02 });
      // Its light has its own current: it burns while something is made, also when the lines stand.
      k.box(on ? 'beacon' : 'shade', shine(tone.ice, on ? 5 : 0.05), [0, (high + 0.3) / 2, s * (rail - 0.056)], [0.05, high - 0.5, 0.012], { bevel: 0 });
    }
    k.box('panel', tone.pearl, [0, high + 0.06, 0], [0.12, 0.12, 2 * rail + 0.1], { bevel: 0.02 }); k.box('paint', tone.cobalt, [0, high + 0.06, rail + 0.056], [0.13, 0.08, 0.012], { bevel: 0 });
    k.box(on ? 'beacon' : 'shade', shine(tone.ice, on ? 5 : 0.05), [0, high - 0.006, 0], [0.05, 0.012, 2 * rail - 0.2], { bevel: 0 });
  });
  const hoop = shadeless(m.mesh(k, 'Hoop'));
  hoop.position.set(x, 0, z);
  root.add(hoop);
  const mark = new Kit();
  mark.part('progress lamps', () => mark.box('beacon', shine(0x7affbb, 2.6), [0, 0, 0], [0.17, 0.14, 0.01], { bevel: 0 }));
  const marks = m.copies(mark, 'Progress lamps', Array.from({ length: BENCH.marks }, (_, i) => new T.Matrix4().makeTranslation(x + (i - (BENCH.marks - 1) / 2) * 0.235, 3, z - 1.37)));
  root.add(marks);
  yield;
  let clock = 4, shown = -1;
  return {
    /** An order that waits leaves the hoop where it stands. */
    pose(dt: number, making: boolean) {
      if (making) clock += dt;
      const at = x + hoopAt(clock);
      hoop.position.x = at;
      heard.motor('hoop', 'room/finish', [at, 1.4, z], heard.speed('hoop', at), 0.3, 0.3);
    },
    /** Lamps of the board that burn: none before the first step of the work, all ten at the end. */
    progress(facts: LabFacts['bench']) {
      const count = facts ? shownOf(facts.done, BENCH.marks) : 0;
      if (count === shown) return false;
      shown = count; marks.userData.shown = count;
      for (const o of marks.children) { (o as T.InstancedMesh).count = count; o.visible = count > 0; }
      return true;
    },
  };
}
