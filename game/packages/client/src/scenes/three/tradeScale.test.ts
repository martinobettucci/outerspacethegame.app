/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import { MARKET_SLOTS_BY_LEVEL } from '@atg/shared';
import { Box3, Vector3, type Object3D } from 'three';
import { expect, it } from 'vitest';
import { tradeParts } from '../../i18n/tradeTools';
import { doseFittings, medicine } from '../../tradeSites';
import { disposeTree } from './atelier';
import { machineMotion } from './architecture/motionPlan';
import { partsOf } from './jointSkin';
import { machine, placed } from './productionCases';
import { tradeCases, tradePlant } from './tradeCases';

function boxes(model: Object3D, id: string) {
  return partsOf(model).filter(p => p.name === id).map(p => {
    const pos = p.geometry.getAttribute('position').array;
    return new Box3().setFromArray(pos.subarray(3 * p.first, 3 * (p.first + p.count)));
  });
}
function extent(model: Object3D, id: string) {
  return boxes(model, id).reduce((all, piece) => all.union(piece), new Box3());
}
const metres = (box: Box3) => box.getSize(new Vector3()).multiplyScalar(15);
function pose(model: Object3D, seconds: number, engaged = 1) {
  machineMotion(model)!({ seconds, phase: 0, activity: engaged, pressure: engaged, engaged }, 0, false);
}

it.each(tradeCases)('seats a clothed adult and the fitted apparatus of $key $recipe level $level at scale', async ({ key, level, recipe }) => {
  const actor = await machine(tradePlant(key, recipe, level)), root = actor.group.children[0]!;
  try {
    pose(root, 3);
    const worker = extent(root, 'stationDesk/worker');
    expect(worker.min.y).toBeCloseTo(extent(root, 'foundation').max.y, 6);
    expect(metres(worker).y).toBeCloseTo(1.74, 5);
    if (key === 'clinic') {
      for (const id of level === 1 ? ['examBed'] : ['examBed', 'recoveryBed/lift']) {
        const pads = boxes(root, id).map(metres).filter(size => size.x > 2.09 && size.x < 2.11);
        expect(pads.length).toBe(1);
        expect(pads[0]!.z).toBeGreaterThan(.8);
        expect(pads[0]!.z).toBeLessThan(1.05);
      }
    }
    if (key === 'lab' && medicine(recipe)) {
      const rack = doseFittings[recipe][1] + '/rack', packages = extent(root, rack);
      const tray = extent(root, 'doseTray/runner'), head = extent(root, 'dosingHead/jets');
      expect(packages.min.y).toBeCloseTo(.166, 6);
      expect(packages.max.y).toBeCloseTo(head.min.y, 6);
      expect(metres(packages).y).toBeCloseTo(({ med_1: .18, med_2: .435, med_3: .6 })[recipe], 5);
      expect(boxes(root, rack).every(item => metres(item).x < .42 && metres(item).z < .5)).toBe(true);
      pose(root, 10);
      const carried = extent(root, rack), outlet = extent(root, 'doseTray/runner');
      expect(carried.min.z - packages.min.z).toBeCloseTo(outlet.min.z - tray.min.z, 6);
      expect(carried.min.y).toBeCloseTo(packages.min.y, 6);
      if (level === 3) expect(carried.min.z).toBeGreaterThan(extent(root, 'cleanGate/leaf').max.z);
    }
    if (key === 'market') {
      const count = ['counterA', 'counterB', 'counterC'].filter(id => boxes(root, id).length);
      expect(count).toHaveLength(MARKET_SLOTS_BY_LEVEL[level as 1 | 2 | 3]);
    }
    pose(root, 3, 0);
    expect(metres(extent(root, 'stationDesk/worker')).length()).toBe(0);
  } finally { actor.dispose(); }
});
it.each(['lab', 'clinic'] as const)('seats each fan hub on its own spindle in both views of the %s', async key => {
  const site = tradePlant(key, key === 'lab' ? 'med_3' : null, 3);
  const model = placed(site), actor = await machine(site);
  const fans = key === 'lab' ? ['cleanHood/fan'] : ['wardAir/rotor', 'wardFilter/exhaust'];
  const roof = key === 'lab' ? ['extractor-0', 'extractor-1', 'extractor-2']
    : ['ward--1', 'ward-1', 'recovery--1', 'recovery-1', 'bayVent'];
  try {
    for (const [view, names] of [[model, roof], [actor.group.children[0]!, fans]] as const) {
      for (const name of names) {
        const seat = extent(view, name + '-spindle'), hub = boxes(view, name).find(box => {
          const c = box.getCenter(new Vector3());
          return Math.abs(c.x - seat.getCenter(new Vector3()).x) < .00001 && Math.abs(c.z - seat.getCenter(new Vector3()).z) < .00001;
        });
        expect(seat.isEmpty(), name).toBe(false);
        expect(hub!.min.y).toBeCloseTo(seat.max.y, 6);
      }
    }
  } finally { disposeTree(model); actor.dispose(); }
});
const size = (box: Box3) => box.getSize(new Vector3());
const centre = (box: Box3) => box.getCenter(new Vector3());
const near = (x: number, y: number) => Math.abs(x - y) < .000001;

it('keeps the fork of each hanging pan against both faces of its own beam pin', async () => {
  const actor = await machine(tradePlant('market', null, 3)), model = actor.group.children[0]!;
  try {
    for (let k = 0; k <= 64; k++) {
      pose(model, k / 4);
      const pins = boxes(model, 'priceBeam/arm').filter(b => near(size(b).z, .032)).sort((a, b) => a.min.x - b.min.x);
      expect(pins.length).toBe(2);
      for (const [i, side] of [-1, 1].entries()) {
        const pin = pins[i]!, pan = boxes(model, 'priceBeam/pan' + side);
        const forks = pan.filter(b => near(size(b).z, .006) && size(b).x > .01).sort((a, b) => a.min.z - b.min.z);
        expect(forks.length).toBe(2);
        expect(forks[0]!.max.z).toBeCloseTo(pin.min.z, 6);
        expect(forks[1]!.min.z).toBeCloseTo(pin.max.z, 6);
        for (const fork of forks) {
          expect(centre(fork).x).toBeCloseTo(centre(pin).x, 6);
          expect(centre(fork).y).toBeCloseTo(centre(pin).y, 6);
        }
        const plate = pan.find(b => near(size(b).y, .004))!;
        expect(centre(plate).x).toBeCloseTo(centre(pin).x, 6);
        expect(centre(plate).y - centre(pin).y).toBeCloseTo(-.163, 6);
      }
    }
  } finally { actor.dispose(); }
});

it('keeps each car on the guideway and both feet of the arch on their own rails', async () => {
  const train = placed(tradePlant('commerce_district', null, 3));
  const actor = await machine(tradePlant('clinic', null, 3)), ward = actor.group.children[0]!;
  try {
    const rail = boxes(train, 'fixed').find(b => near(size(b).x, .91) && near(size(b).y, .016))!;
    const guides = boxes(ward, 'examArch').filter(b => near(size(b).x, .348));
    expect(guides.length).toBe(2);
    for (let k = 0; k <= 64; k++) {
      pose(train, k / 4);
      const cars = boxes(train, 'train').filter(b => near(size(b).y, .019));
      expect(cars.length).toBe(3);
      pose(ward, k / 4);
      const feet = boxes(ward, 'examArch/bridge').filter(b => near(size(b).x, .093));
      expect(feet.length).toBe(2);
      for (const foot of [...cars, ...feet]) {
        const track = cars.includes(foot) ? rail : guides.find(g => near(centre(g).z, centre(foot).z))!;
        expect(foot.min.y).toBeCloseTo(track.max.y, 6);
        expect(centre(foot).z).toBeCloseTo(centre(track).z, 6);
        expect(foot.min.x).toBeGreaterThan(track.min.x);
        expect(foot.max.x).toBeLessThan(track.max.x);
      }
    }
  } finally { disposeTree(train); actor.dispose(); }
});

it('indexes a different reference at each stop and holds it under the lens on its bearing', async () => {
  const actor = await machine(tradePlant('research_center', null, 3)), model = actor.group.children[0]!;
  try {
    const ring = boxes(model, 'referenceBed').find(b => near(size(b).x, .348))!;
    const seen = new Set<number>();
    for (let step = 0; step < 4; step++) {
      for (const t of [1.8, 2.45, 3.15, 3.85]) {
        pose(model, step * 4 + t);
        const wheel = boxes(model, 'specimenWheel/table'), lens = extent(model, 'studyLens/reader');
        const table = wheel.find(b => near(size(b).y, .024) && size(b).x > .4)!;
        expect(table.min.y).toBeCloseTo(ring.max.y, 6);
        const index = wheel.findIndex(b => near(centre(b).y, .264) &&
          near(centre(b).x, centre(lens).x) && near(centre(b).z, centre(lens).z));
        expect(index).toBeGreaterThan(-1);
        expect(wheel[index]!.max.y).toBeLessThan(lens.min.y);
        seen.add(index);
        expect(seen.size).toBe(step + 1);
      }
    }
  } finally { actor.dispose(); }
});
it.each([1, 2, 3])('keeps an unconfigured lab empty and the corresponding fittings out of the key at L%i', async level => {
  const site = tradePlant('lab', null, level), model = placed(site), actor = await machine(site);
  try {
    const root = actor.group.children[0]!, parts = tradeParts('lab', level, null)!;
    for (const [feed, carrier] of Object.values(doseFittings)) {
      expect(parts).not.toContain(feed);
      expect(parts).not.toContain(carrier);
      expect(boxes(root, feed)).toEqual([]);
      expect(boxes(root, carrier + '/rack')).toEqual([]);
    }
    const before = extent(model, 'plunger-0');
    pose(model, 3);
    expect(extent(model, 'plunger-0')).toEqual(before);
  } finally { disposeTree(model); actor.dispose(); }
});

it.each(['med_1', 'med_2', 'med_3'] as const)('seats each outlet on one %s package and moves the full rack with the tray', async recipe => {
  const site = tradePlant('lab', recipe, 3), model = placed(site), actor = await machine(site);
  try {
    const root = actor.group.children[0]!, name = doseFittings[recipe][1] + '/rack';
    pose(root, 3);
    pose(model, 3);
    const tips = boxes(root, 'dosingHead/jets').filter(b => near(size(b).y, .013));
    const caps = boxes(root, name).filter(b => near(b.max.y, tips[0]!.min.y));
    expect(tips.length).toBeGreaterThan(1);
    expect(caps).toHaveLength(tips.length);
    for (const tip of tips) expect(caps.filter(cap => near(centre(cap).x, centre(tip).x) &&
      near(centre(cap).z, centre(tip).z))).toHaveLength(1);
    for (let i = 0; i < 3; i++) {
      const shoe = extent(model, 'plunger-' + i);
      const seat = boxes(model, 'fixed').filter(item => near(item.max.y, shoe.min.y) &&
        Math.abs(centre(item).x - centre(shoe).x) < .02 && Math.abs(centre(item).z - centre(shoe).z) < .02);
      expect(seat.length).toBe(recipe === 'med_2' ? 2 : 1);
    }
    const guides = boxes(root, 'doseTray').filter(b => near(size(b).y, .002));
    expect(guides.length).toBe(2);
    const ready = extent(root, name), plate = extent(root, 'doseTray/runner');
    for (let k = 0; k <= 64; k++) {
      pose(root, k / 4);
      const rack = extent(root, name), tray = extent(root, 'doseTray/runner');
      expect(rack.min.z - ready.min.z).toBeCloseTo(tray.min.z - plate.min.z, 6);
      for (const bar of guides) {
        expect(bar.max.y).toBeCloseTo(tray.min.y, 6);
        expect(bar.min.z).toBeLessThan(tray.min.z);
        expect(bar.max.z).toBeGreaterThan(tray.max.z);
      }
    }
  } finally { actor.dispose(); disposeTree(model); }
});
