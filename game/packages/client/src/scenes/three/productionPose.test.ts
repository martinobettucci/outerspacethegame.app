/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import { BASIC_RESOURCES, GENERIC_MINE } from '@atg/shared';
import { Box3, Vector3 } from 'three';
import { machineMotion } from './architecture/motionPlan';
import { placed, productionCases } from './productionCases';
import { partsOf } from './jointSkin';
import { disposeTree } from './atelier';
import { describe, expect, it } from 'vitest';
import { truckPath, coupling, gate, loadPath } from './architecture/handoff';
import { drillDepth, lift, rockPath } from './architecture/mine';
import { hatch, tray } from './architecture/farm';
import { processPose, stroke, type Track } from './architecture/stroke';

describe('Transfers stay sequenced, even when both motors brake on the same step', () => {
  it('charges the skip in the pit and leaves the block supported on the upper belt', () => {
    const load = rockPath();
    for (let k = 0; k < 1600; k++) {
      const t = k / 100, stone = stroke(load, t);
      if (stone.scale && stone.x < .04) expect(stone.y).toBeCloseTo(stroke(lift, t).y, 7);
      if (stone.scale && stone.x > .04) expect(stone.y).toBeCloseTo(.22, 7);
      if (t >= 2 && t <= 5) expect(drillDepth(t)).toBeGreaterThanOrEqual(0);
    }
    expect(stroke(lift, 5).y).toBeCloseTo(.22);
    expect(stroke(lift, 0).y).toBe(0);
    expect(stroke(load, 1).scale).toBe(0);
    expect(stroke(load, 6).scale).toBe(1);
    expect(stroke(load, 8).scale).toBe(0);
  });
  it('seats the bottle and waits for each open hopper over a stopped truck', () => {
    for (const twin of [false, true]) {
      const run = truckPath(twin);
      const load = loadPath(twin);
      for (let k = 0; k < 3200; k++) {
        const t = k / 100, truck = stroke(run, t), parcel = stroke(load, t);
        expect(parcel.x).toBeCloseTo(truck.x, 6);
        if (!twin && stroke(coupling, t).y < 0) expect(truck.x).toBeCloseTo(.39, 7);
        for (const i of twin ? [0, 1] : [0]) {
          const open = stroke(gate(i, twin), t).x;
          if (open !== 0) expect(truck.x).toBeCloseTo(i === 0 ? .39 : .57, 7);
        }
      }
      expect(stroke(load, 9).scale).toBe(0);
      expect(stroke(load, 11).scale).toBe(1);
      expect(stroke(load, 14).scale).toBe(1);
      expect(stroke(load, 0).scale).toBe(0);
    }
  });
  it('opens before dispatch and closes only after the loaded tray is back', () => {
    for (let i = 0; i <= 160; i++) {
      const time = i / 10;
      if (stroke(tray, time).z > 0) expect(stroke(hatch, time).y).toBeCloseTo(.092, 7);
    }
    expect(stroke(tray, 8).z).toBeGreaterThan(.13);
    for (const track of [hatch, tray, lift, rockPath(), truckPath(true), loadPath(true)] as Track[]) {
      const last = track.keys.at(-1)!;
      expect(last.slice(1)).toEqual(track.keys[0]!.slice(1));
      expect(track.keys.every(([t], i) => !i || t > track.keys[i-1]![0])).toBe(true);
    }
  });
});

it('cuts the falling stream at a stop and retains the load already on board', () => {
  const pit = placed(productionCases(3)[1]!);
  const height = (name: string) => {
    const p = partsOf(pit).find(p => p.name === name)!;
    const points = p.geometry.getAttribute('position').array.subarray(3*p.first,3*(p.first+p.count));
    return new Box3().setFromArray(points).getSize(new Vector3()).y;
  };
  try {
    const run = (activity: number) => machineMotion(pit)!({
      phase: 0, seconds: 10.4, activity, pressure: activity, engaged: activity,
    },0,false);
    run(1);
    const deposited = height('truck/charge');
    expect(deposited).toBeGreaterThan(0);
    expect(height('hopper/stream')).toBeGreaterThan(.03);
    run(0);
    expect(height('hopper/stream')).toBe(0);
    expect(height('truck/charge')).toBe(deposited);
  } finally { disposeTree(pit); }
});

it('keeps the secondary bearings of neighbouring seats out of step too', () => {
  const starts = Array.from({ length: 12 }, (_, i) =>
    processPose({ phase: i/12, seconds: 0, activity: 1, pressure: 1, engaged: 1 }).time);
  // Truck, vent, grain, compressor, cooling fan, bit and culture window.
  for (const period of [16, 8, 4, 2.5, 1/1.2, 1/.6, .032/.18]) {
    const phases = starts.map(t => t/period - Math.floor(t/period));
    const turns = phases.map(t => Math.round(t * 1e6) % 1e6);
    expect(new Set(turns).size, 'period ' + period).toBe(12);
  }
});

/** Observe the moving metal itself. A wrong angle or a dummy flow could
 * stay inside a valid sweep without ever doing the work of the tool. */
it('winds the drop and rolls the truck without slip on both calls', () => {
  const pit = placed(productionCases(3)[1]!);
  const parts = partsOf(pit);
  const fall = parts.find(p => p.name === 'winch/fall')!;
  const drum = parts.find(p => p.name === 'winch/drum')!;
  const tyre = parts.find(p => p.name === 'truck/axle0.04' &&
    new Box3().setFromArray(p.rest!).getSize(new Vector3()).x > .039)!;
  const observed = (p: typeof tyre, offset: number) =>
    new Vector3().fromBufferAttribute(p.geometry.getAttribute('position'), p.first + offset);
  const east = new Vector3(1,0,0), south = new Vector3(0,0,1);
  const drumPivot = new Box3().setFromArray(drum.rest!).getCenter(new Vector3());
  const hub = new Box3().setFromArray(tyre.rest!).getCenter(new Vector3());
  const run = machineMotion(pit)!, track = truckPath(true);
  try {
    for (const seconds of [0, 3.4, 4.1, 5.2, 6, 8.6, 9.4, 13, 16, 21, 25.5, 28.5, 31.7]) {
      run({ phase: 0, seconds, activity: 1, pressure: 1, engaged: 1 },0,false);
      const rise = stroke(lift,seconds).y, distance = stroke(track,seconds).x;
      const rope = fall.geometry.getAttribute('position').array.subarray(3*fall.first,3*(fall.first+fall.count));
      const box = new Box3().setFromArray(rope);
      expect(box.min.y).toBeCloseTo(.302+rise,6);
      expect(box.max.y).toBeCloseTo(drumPivot.y,6);
      for (const [part, axis, pivot, angle, dx] of [[drum,east,drumPivot,-rise/.05,0],
        [tyre,south,hub,-distance/.02,distance]] as const) {
        let error = 0;
        for (let k = 0; k < part.count; k++) {
          const want = new Vector3().fromArray(part.rest!,3*k).sub(pivot).applyAxisAngle(axis,angle).add(pivot);
          want.x += dx;
          error = Math.max(error,want.distanceTo(observed(part,k)));
        }
        expect(error).toBeLessThan(1e-6);
      }
    }
  } finally { disposeTree(pit); }
});

it('gives every bin a pulse under the downpipe and shuts off in the gaps', () => {
  const separator = placed(productionCases(3).find(b => b.recipe === GENERIC_MINE.recipe)!);
  const mouths = partsOf(separator).filter(p => p.name.startsWith('bins/stream'));
  const axis = separator.getObjectByName('pivot')!;
  try {
    expect(mouths).toHaveLength(BASIC_RESOURCES.length);
    for (let i = 0; i < mouths.length; i++) for (const offset of [0,.5]) {
      const turn = (i+offset)/mouths.length;
      machineMotion(separator)!({ phase: 0, seconds: turn*7.5, activity: 1, pressure: 1, engaged: 1 },0,false);
      expect(axis.rotation.y).toBeCloseTo(turn*Math.PI*2,8);
      for (const p of mouths) {
        const points = p.geometry.getAttribute('position').array.subarray(3*p.first,3*(p.first+p.count));
        const height = new Box3().setFromArray(points).getSize(new Vector3()).y;
        expect(height).toBeCloseTo(!offset && p.name === 'bins/stream'+i ? .0365 : 0,6);
      }
    }
  } finally { disposeTree(separator); }
});

it('raises dust only at the cutting face and flashes the transfer window only while sealed', () => {
  const pit = placed(productionCases(3)[1]!), well = placed(productionCases(3)[0]!);
  function probe(model: typeof pit, prefix: string) {
    const run = machineMotion(model)!;
    const set = partsOf(model).filter(p => p.name.startsWith(prefix));
    expect(set.length).toBeGreaterThan(0);
    return (seconds: number, engaged = 1) => {
      run({ phase: 0, seconds, activity: engaged, pressure: engaged, engaged },0,false);
      return set.some(p => {
        const points = p.geometry.getAttribute('position').array.subarray(3*p.first,3*(p.first+p.count));
        return new Box3().setFromArray(points).getSize(new Vector3()).length() > 1e-6;
      });
    };
  }
  try {
    const cutting = probe(pit, 'drill/dust'), transfer = probe(well, 'flow-coupler');
    const flare = probe(well, 'relief/flare0');
    let fog = 0, flow = 0, pulses = 0;
    for (let k = 0; k < 320; k++) {
      const t = k/20;
      if (cutting(t)) {
        fog++;
        expect(drillDepth(t)).toBeCloseTo(.036,6);
      }
      if (transfer(t)) {
        flow++;
        expect(stroke(coupling,t).y).toBeCloseTo(-.032,6);
      }
      if (flare(t)) {
        pulses++;
        expect(t % 2.5).toBeLessThan(2.5*.31);
      }
    }
    expect(Math.min(fog,flow,pulses)).toBeGreaterThan(8);
    expect(cutting(1.45,0)).toBe(false);
    expect(flare(.28,0)).toBe(false);
    expect(transfer(10,0)).toBe(false);
  } finally { disposeTree(pit); disposeTree(well); }
});
