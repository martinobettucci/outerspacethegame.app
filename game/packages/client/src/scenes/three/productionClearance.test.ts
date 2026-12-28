/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import { expect, it } from 'vitest';
import { disposeTree } from './atelier';
import { machine, placed, productionCases, titleOf } from './productionCases';
import { productionClearance } from './productionCheck';
import { machineSweeps } from './architecture/motionPlan';
import { dockMachine } from './worksite/mount';
import { partsOf } from './jointSkin';

for (const family of ['pit', 'well', 'farm', 'generic'] as const) {
  it('checks every ' + family + ' stroke against its moving and fixed neighbours', async () => {
    for (const level of [1, 2, 3]) for (const b of productionCases(level)) {
      const kind = b.lines ? 'farm' : b.recipe === 'generic_mine' ? 'generic'
        : /^extract:(oxygen|deuterium|hydrogen)$/.test(b.recipe!) ? 'well' : 'pit';
      if (kind !== family) continue;
      for (const climate of ['temperate', 'hot', 'cold', 'poison']) {
        const plot = placed(b, climate);
        try { expect(productionClearance(plot), titleOf(b) + '/' + climate).toEqual([]); }
        finally { disposeTree(plot); }
      }
      for (const seed of [0, 0xffffffff]) {
        const actor = await machine(b, seed), berth = dockMachine(actor);
        try {
          const front = berth.getObjectByName(family + '-cutaway') ?? actor.group;
          expect(productionClearance(front), titleOf(b) + '/front/' + seed).toEqual([]);
        } finally { actor.dispose(); }
      }
    }
  }, 40000);
}

it('rejects a longer fan blade, a late shutter and a truck driven off the end', () => {
  const cases = productionCases(3);
  const well = placed(cases[0]!), farm = placed(cases.at(-1)!), pit = placed(cases[1]!);
  try {
    const blade = partsOf(well).find(p => p.name === 'compressor/fan')!.rest!;
    blade[0] = blade[0]! + .1;
    expect(productionClearance(well).some(f => f.includes('compressor/fan'))).toBe(true);
    const door = machineSweeps(farm)!.get('food_1/shutter/door')!;
    door.track = structuredClone(door.track!);
    door.track.keys[2]![0] = 8;
    expect(productionClearance(farm).some(f => f.includes('shutter/door') && f.includes('shutter/tray'))).toBe(true);
    const route = machineSweeps(pit)!.get('truck/chassis')!.track!;
    route.keys[2]![1] = .8;
    expect(productionClearance(pit).some(f => f.includes('rim truck/chassis'))).toBe(true);
  } finally { disposeTree(well); disposeTree(farm); disposeTree(pit); }
});

it('also refuses near misses that leave a support or seal open', () => {
  const cases = productionCases(3);
  const well = placed(cases[0]!), farm = placed(cases.at(-1)!), pit = placed(cases[1]!);
  try {
    const nozzle = machineSweeps(well)!.get('coupler/nozzle')!;
    nozzle.track = structuredClone(nozzle.track!);
    for (const key of nozzle.track.keys) if (key[2]) key[2] += .001;
    expect(productionClearance(well)).toContain('bottle seal');
    const rope = partsOf(pit).find(p => p.name === 'winch/fall')!.rest!;
    for (let k = 1; k < rope.length; k += 3) if (rope[k]! < .31) rope[k] = .304;
    expect(productionClearance(pit)).toContain('slack cable');
    const bed = machineSweeps(farm)!.get('food_1/shutter/tray')!;
    bed.track = structuredClone(bed.track!);
    for (const key of bed.track.keys) key[2] += .002;
    expect(productionClearance(farm)).toContain('food_1 tray support');
  } finally { disposeTree(well); disposeTree(farm); disposeTree(pit); }
});

it('catches a registration error smaller than a picture interval', () => {
  const pit = placed(productionCases(3)[1]!);
  try {
    const track = machineSweeps(pit)!.get('truck/charge')!.track!;
    // This charge still fits in the box but lags at the start of the return.
    track.keys[5]![0] += .001;
    expect(productionClearance(pit)).toContain('truck load slip');
  } finally { disposeTree(pit); }
});

it('detects an inward bend between the tangents of the winding cable', () => {
  const pit = placed(productionCases(3)[1]!);
  try {
    expect(productionClearance(pit)).toEqual([]);
    const p = partsOf(pit).filter(v => v.name === 'winch/cable')[4]!;
    const xyz = p.geometry.getAttribute('position');
    for (let k = p.first; k < p.first + p.count; k++) xyz.setY(k, xyz.getY(k) - .002);
    expect(productionClearance(pit).some(f => f.includes('winch/sheave') && f.includes('winch/cable'))).toBe(true);
  } finally { disposeTree(pit); }
});
