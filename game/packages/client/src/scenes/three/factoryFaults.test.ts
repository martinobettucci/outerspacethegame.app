/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
import type { Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { Atelier, disposeTree, paint } from './atelier';
import { ProductionLine } from './architecture/stroke';
import type { Factory } from './colonyModels';
import { factoryFaults } from './factoryCheck';
import { factoryPlant, factoryRecipes } from './factoryCases';
import { partsOf } from './jointSkin';
import { machine, placed } from './productionCases';

/** Push one drawn part aside, at rest and on its drive alike. */
function misplace(model: Object3D, name: string, by: readonly [number, number, number]) {
  let found = 0;
  for (const part of partsOf(model)) if (part.name === name) {
    found++;
    const seat = part.rest && part.mobile ? part.rest
      : part.geometry.getAttribute('position').array.subarray(3 * part.first, 3 * (part.first + part.count));
    for (let i = 0; i < seat.length; i++) seat[i]! += by[i % 3]!;
  }
  if (!found) throw new Error('missing part ' + name);
}

const wrong: [Factory, string, readonly [number, number, number], string, readonly [number, number, number]][] = [
  ['smelter', 'skipway/tub', [0, .06, 0], 'ladle', [-.06, 0, 0]],
  ['refinery', 'crystalCup', [0, .06, 0], 'cup', [0, -.06, 0]],
  ['crystal_extractor', 'cutterOne', [0, 0, .06], 'arm-0', [-.12, 0, 0]],
  ['fuelcell_plant', 'contactPress/1', [0, -.03, 0], 'contact-1', [0, -.05, 0]],
  ['workshop', 'welderOne/torch', [0, -.04, 0], 'welder-0', [0, 0, -.06]],
];
describe.each(wrong)('a part of the %s in the wrong place', (key, front, aside, map, off) => {
  const plant = factoryPlant(key, factoryRecipes[key][0]!, 3);
  it('is found in the machinery', async () => {
    const actor = await machine(plant), base = actor.group.children[0]!;
    try {
      expect(factoryFaults(base)).toEqual([]);
      misplace(base, front, aside);
      const faults = factoryFaults(base);
      expect(faults.some(f => f.includes(front) && f.includes('depth')), faults.join('\n')).toBe(true);
    } finally { actor.dispose(); }
  }, 60_000);
  it('is found on the map', () => {
    const plot = placed(plant);
    try {
      misplace(plot, map, off);
      const faults = factoryFaults(plot, { inspect: false });
      expect(faults.some(f => f.includes(map) && f.includes('depth')), faults.join('\n')).toBe(true);
    } finally { disposeTree(plot); }
  }, 60_000);
});

/** A thin plate that shoots through a wall between two readings of the cycle. */
function shuttle(width: number, reach: number) {
  const a = new Atelier(12, 3.8), line = new ProductionLine(a, 1);
  a.box(paint.steel, [0, .3, 0], [.004, .1, .1]);
  line.move('shuttle', { kind: 'travel', low: [0, 0, 0], high: [reach, 0, 0] },
    (joint, q) => joint.shift(reach * (.5 - .5 * Math.cos(2 * Math.PI * q.time / .4)), 0, 0),
    () => a.box(paint.brass, [-.1, .3, 0], [width, .05, .05]));
  const model = a.finish('shuttle');
  line.attach(model);
  return model;
}
it('finds a passage much shorter than the interval between two readings', () => {
  const fast = shuttle(.004, .2), short = shuttle(.004, .09), out = shuttle(.004, .6);
  try {
    expect(factoryFaults(fast, { seconds: .4, rate: 5 }).join()).toContain('depth');
    expect(factoryFaults(short, { seconds: .4, rate: 5 })).toEqual([]);
    expect(factoryFaults(out, { seconds: .4, rate: 10 }).join()).toContain('outside');
  } finally { for (const m of [fast, short, out]) disposeTree(m); }
});
