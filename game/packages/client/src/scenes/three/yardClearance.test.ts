/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
import { expect, it } from 'vitest';
import { yardOrders } from './architecture/yardOrders';
import { machineSweeps } from './architecture/motionPlan';
import { disposeTree } from './atelier';
import { Box3, type Object3D } from 'three';
import { swept } from './waterCheck';
import { seatFaults, yardFaults } from './yardEnvelope';
import { partsOf } from './jointSkin';
import { articles, loaded, productionOrders, yardCases, yardPlant, yardWorld } from './yardCases';
import { plotOf, sectionOf } from './yardModels';
import { yardParts } from '../../i18n/yardTools';

it.each(yardCases)('gives every solid a seat and a name inside $key $recipe L$level', async ({key, level, recipe}) => {
  const b = yardPlant(key, level, recipe), world = yardWorld(b);
  const model = plotOf(b, world), actor = await sectionOf(b, world), floor = actor.group.children[0]!;
  try {
    expect(machineSweeps(model)!.size).toBeGreaterThan(1);
    expect(machineSweeps(floor)!.size).toBeGreaterThan(1);
    const parts = partsOf(floor).map(p => p.name.endsWith('/part') ? 'yardWork' :
      p.name.endsWith('/article') ? 'benchWork' : p.name.split('/')[0]);
    expect(new Set(parts)).toEqual(new Set(yardParts(key, level, recipe, yardOrders(b, world).fit)));
    for (const root of [floor, model]) {
      const named = partsOf(root).map(p => p.name);
      expect(named.some(n => n.endsWith('/part'))).toBe(true);
      expect(named.some(n => n.endsWith('/article'))).toBe(key !== 'weapon_foundry');
    }
  } finally { disposeTree(model); actor.dispose(); }
});

it.each(yardCases)('protects the full working envelope in the $key $recipe L$level cutaway', async ({key, level, recipe}) => {
  const b = yardPlant(key, level, recipe);
  const actor = await sectionOf(b);
  try { expect(yardFaults(actor.group.children[0]!)).toEqual([]); }
  finally { actor.dispose(); }
});

it.each(yardCases)('protects the full working envelope of $key $recipe L$level on its plot', ({ key, level, recipe }) => {
  const b = yardPlant(key,level,recipe);
  for (const climate of ['temperate','cold','hot','poison']) {
    const model = plotOf(b, yardWorld(b), climate);
    try { expect(yardFaults(model, climate === 'temperate'), climate).toEqual([]); }
    finally { disposeTree(model); }
  }
}, 30_000);

it.each(yardCases)('seats and clears all delivery shapes on $key $recipe L$level', async ({key, level, recipe}) => {
  const b = yardPlant(key,level,recipe);
  const fixtures = productionOrders(b).map(job => [job]);
  // The clocks are independent. Compare every article with the main
  // load as well as each main seat with the unloaded bench.
  if (key !== 'weapon_foundry') for (const job of articles(b)) fixtures.push([loaded(b)[0]!,job]);
  // A single separating plane between the unions proves clearance for
  // every simultaneous pair, without choosing one representative hull.
  const spaces = [0,1].map(() => ({ main: new Box3(), bench: new Box3() }));
  for (const orders of [[], ...fixtures]) {
    const world = yardWorld(b,orders), model = plotOf(b,world), actor = await sectionOf(b,world);
    try {
      for (const [i,root] of [model,actor.group.children[0]!].entries()) {
        for (const part of partsOf(root)) {
          if (part.name.endsWith('/part')) spaces[i]!.main.union(swept(part)[0]!.box);
          if (part.name.endsWith('/article')) spaces[i]!.bench.union(swept(part)[0]!.box);
        }
        const description = root.name + ' ' + JSON.stringify(orders.map(o => o.subject));
        expect(yardFaults(root,false),description).toEqual([]);
        expect(seatFaults(root),description).toEqual([]);
        expect(partsOf(root).some(p => p.name.endsWith('/part'))).toBe(orders.length > 0);
      }
    } finally { disposeTree(model); actor.dispose(); }
  }
  for (const { main, bench } of spaces) {
    expect(main.isEmpty()).toBe(false);
    expect(bench.isEmpty()).toBe(key === 'weapon_foundry');
    expect(main.intersectsBox(bench)).toBe(false);
  }
}, 30_000);

function shift(root: Object3D, name: string, delta: number[]) {
  const pieces = partsOf(root).filter(p => p.name === name);
  expect(pieces.length, name).toBeGreaterThan(0);
  for (const p of pieces) {
    const live = p.geometry.getAttribute('position').array.subarray(3*p.first,3*(p.first+p.count));
    for (const v of p.mobile ? [p.rest!, live] : [live])
      for (let i = 0; i < v.length; i++) v[i]! += delta[i%3]!;
  }
}

const faults = [
  ['shipyard','keelReader/slide','bridge','stocks/part'],
  ['stargate_yard','sectorHead/ram','crownFeed','sectorBed/part'],
  ['weapon_foundry','boreGauge/reader','caliper','weaponSeat/part'],
  ['military_district','pitProbe/slide','inspection/slide','unitBed/part'],
] as const;
it.each(faults)('rejects a lowered tool, a floating delivery and a false travel limit on %s', async (key, tool, street, load) => {
  const b = yardPlant(key), model = plotOf(b), actor = await sectionOf(b), base = actor.group.children[0]!;
  try {
    for (const [view, joint] of [[model,street],[base,tool]] as const) {
      const bound = machineSweeps(view)!.get(joint)!;
      if (bound.kind !== 'travel') throw Error(joint);
      const old = { low: bound.low, high: bound.high };
      bound.low = bound.high = [0,0,0];
      expect(yardFaults(view).join()).toContain(joint + ' exceeds declared travel');
      Object.assign(bound, old);
      shift(view, joint,[0,joint === 'sectorHead/ram' ? -.049 : -.021,0]);
      expect(yardFaults(view,false).join()).toContain(joint + ' hits');
    }
    const trim = partsOf(base).filter(p => p.name === load).at(-1)!;
    const pos = trim.geometry.getAttribute('position');
    for (let i = trim.first; i < trim.first + trim.count; i++) pos.setY(i, pos.getY(i) + .4);
    expect(seatFaults(base).join()).toContain('detached ' + load);
    for (let i = trim.first; i < trim.first + trim.count; i++) pos.setY(i, pos.getY(i) - .4);
    shift(base,load,[0,.02,0]);
    expect(seatFaults(base)).toContain('unsupported ' + load);
    shift(base,load,[0,-.03,0]);
    expect(seatFaults(base).join()).toContain(load + ' hits');
  } finally { disposeTree(model); actor.dispose(); }
});
