/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
import { BASIC_RESOURCES, GENERIC_MINE } from '@atg/shared';
import { Box3, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { machineMotion, machineSweeps } from './architecture/motionPlan';
import { releaseAngle } from './architecture/genericMine';
import { disposeTree, TAU } from './atelier';
import { partsOf } from './jointSkin';
import { machine, placed, productionCases, separatorTurn } from './productionCases';
import { productionClearance, productionVolumes } from './productionCheck';

const sites = productionCases(3);
const pit = sites.find(b => b.recipe === 'extract:ore')!;
const well = sites.find(b => b.recipe === 'extract:deuterium')!;
const separator = sites.find(b => b.recipe === GENERIC_MINE.recipe)!;
const farm = sites.find(b => b.lines?.map(l => l.recipe).join('/') === 'food_1/food_2/food_3')!;

for (const [site, name, defect] of [
  [pit, 'winch/fall', 'slack cable'], [pit, 'jaw/mate', 'unsupported mate'],
  [well, 'cooler/fan', 'beyond guard'], [well, 'coupler/nozzle', 'bottle seal'],
  [farm, 'food_2/shutter/door', 'hatch timing'], [farm, 'food_3/shutter/tray', 'tray support'],
  [separator, 'bins/stream11', 'drum outlet 11'], [separator, 'head/rotor', 'drum slot 0'],
] as const) {
  it('rejects a fault in the front ' + name, async () => {
    const actor = await machine(site);
    const base = site === separator ? actor.group : actor.group.children[0]!;
    try {
      expect(productionClearance(base)).toEqual([]);
      const path = machineSweeps(base)!.get(name)!;
      const group = productionVolumes(base).filter(v => v.part.name === name);
      if (name === 'coupler/nozzle' || name.includes('shutter')) {
        // Do not change the path shared by the exterior or other lines.
        path.track = structuredClone(path.track!);
        if (name === 'coupler/nozzle') {
          for (const k of path.track.keys) if (k[2]) k[2] += .001;
        } else if (name.endsWith('door')) path.track.keys[2]![0] = 8;
        else for (const k of path.track.keys) k[2] += .001;
      } else {
        const part = name === 'head/rotor'
          ? group.find(v => v.rest.max.x < -.33 && v.rest.max.x - v.rest.min.x < .04)!
          : name === 'jaw/mate' ? group.find(v => v.rest.min.z < 0 && v.rest.max.z > .06)!
            : group[0]!;
        const xyz = part.part.rest!;
        if (name === 'cooler/fan') xyz[0] = xyz[0]! + .12;
        else for (let k = 0; k < xyz.length; k += 3) {
          if (name === 'winch/fall') xyz[k] = xyz[k]! + .001;
          else if (name === 'jaw/mate') xyz[k + 2] = xyz[k + 2]! + .001;
          else if (name === 'head/rotor') xyz[k + 2] = xyz[k + 2]! + .006;
          else xyz[k] = xyz[k]! + .003;
        }
      }
      const caught = productionClearance(base);
      expect(caught.some(s => s.includes(defect)), caught.join(', ')).toBe(true);
    } finally { actor.dispose(); }
  });
}

it('opens the actual helical port only when the outside arm reaches that receiver', async () => {
  const actor = await machine(separator), base = actor.group;
  const plot = placed(separator), arm = plot.getObjectByName('pivot')!;
  const step = machineMotion(base)!, revolve = machineMotion(plot)!;
  const windows = (group: typeof base) => partsOf(group).filter(p => p.name.startsWith('bins/stream'));
  const streams = windows(base), mouths = windows(plot);
  const box = new Box3(), size = new Vector3();
  try {
    expect(streams).toHaveLength(BASIC_RESOURCES.length);
    expect(mouths).toHaveLength(streams.length);
    for (let i = 0; i < streams.length; i++) for (const offset of [-1.01, -.5, 0, .5, 1.01]) {
      const expected = TAU * (1 + i / streams.length) + offset * releaseAngle;
      const phase = .25, seconds = 7.5 * (expected / TAU - phase);
      for (const engaged of [1, 0]) {
        const frame = { phase, seconds, activity: engaged, pressure: engaged, engaged };
        step(frame, 0, false);
        revolve(frame, 0, false);
        expect(arm.rotation.y).toBeCloseTo(expected, 8);
        const delta = separatorTurn(base) - arm.rotation.y;
        expect(Math.cos(delta)).toBeCloseTo(1, 8);
        for (const [parts, height] of [[streams, .083], [mouths, .0365]] as const) {
          for (const p of parts) {
            const points = p.geometry.getAttribute('position').array.subarray(3 * p.first, 3 * (p.first + p.count));
            const span = box.setFromArray(points).getSize(size).y;
            const amount = engaged && p.name === 'bins/stream' + i ? Math.max(0, 1 - Math.abs(offset)) : 0;
            expect(span).toBeCloseTo(height * amount, 6);
          }
        }
      }
    }
  } finally { actor.dispose(); disposeTree(plot); }
});
