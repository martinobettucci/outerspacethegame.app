/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import { describe, expect, it } from 'vitest';
import { Box3, Vector3, type Object3D } from 'three';
import { moorings, placeParcel } from './parcelLayout';
import { colonyGrid } from './planetRelief';
import { buildStructure } from './colonyModels';
import { disposeTree } from './atelier';
import { createWaterStation } from './machinery/waterStation';
import { deckY, dockMachine, houseX, rigX, yardWidth } from './worksite/mount';
import { partsOf } from './jointSkin';
import { waterDrive, waterSweeps, coupling, sampling } from './architecture/waterDrive';
import { interlocks, waterClearance, waterVolumes } from './waterCheck';

describe('The water line keeps every solid in its own space for the whole sweep', () => {
  it.each([1, 2, 3])('checks both working decks at level %i', level => {
    for (const recipe of ['heavy_water', 'water']) {
      const actuator = createWaterStation(0xffffffff, undefined, level, 'hot', recipe);
      const berth = dockMachine(actuator);
      try {
        expect.soft(waterClearance(berth.getObjectByName('water-cutaway')!, true)).toEqual([]);
      } finally { actuator.dispose(); }
      for (const climate of ['hot', 'cold', 'temperate', 'poison']) {
        const model = buildStructure('waterworks', level, climate, 'active', recipe);
        try {
          expect(waterClearance(model, false), recipe + ' / ' + climate).toEqual([]);
        } finally { disposeTree(model); }
      }
    }
  });
});

it('detects an elongated blade, an unsafe end stop, a late withdrawal and an early release', () => {
  const model = buildStructure('waterworks', 3);
  try {
    expect(waterClearance(model, false)).toEqual([]);
    const p = partsOf(model).find(part => part.name === 'fan-0')!.rest!;
    const v = p[0]!;
    p[0] = v + .048;
    expect(waterClearance(model, false).some(issue => issue.includes('blade beyond lip'))).toBe(true);
    p[0] = v;
    const bridge = waterSweeps(model)!.get('bridge')!;
    if (bridge.kind !== 'travel') throw new Error('bridge does not travel');
    bridge.high[0] = .46;
    const failures = waterClearance(model, false);
    expect(failures.some(f => f.includes('rim bridge'))).toBe(true);
    expect(failures.some(f => f.includes('unsupported shoe'))).toBe(true);
    expect(interlocks({ ...sampling, clear: sampling.traverse + 1e-7 })).toEqual(['probe still down at traverse']);
    expect(interlocks(sampling, { ...coupling, release: coupling.closed - 1e-7 })).toEqual(['open outlet without seal']);
  } finally { disposeTree(model); }
});

/** A second, independent check ties the mathematical sweeps to the live
 * buffers. It cannot replace computing the extrema between these instants. */
function verifyTrajectory(model: Object3D, phase: number) {
  const run = waterDrive(model)!;
  const volumes = waterVolumes(model);
  const mobile = [...volumes].filter(([p]) => p.mobile);
  expect(mobile.length).toBeGreaterThan(0);
  for (const [, boxes] of mobile) for (const box of boxes) box.expandByScalar(1e-6);
  const v = new Vector3();
  for (let k = 0; k <= 192; k++) {
    const seconds = k / 4, pressure = k % 9 ? 1 : .15;
    run({ seconds, pressure, phase, activity: pressure, engaged: k % 7 ? 1 : .4 }, 1, false);
    for (const [part, boxes] of mobile) {
      const attr = part.geometry.getAttribute('position');
      for (let j = part.first; j < part.first + part.count; j++) {
        v.fromBufferAttribute(attr, j);
        if (!boxes[0]!.containsPoint(v) && !boxes[1]?.containsPoint(v)) {
          throw new Error(part.name + ' at ' + seconds + ', phase ' + phase +
            ', corner ' + (j - part.first) + ' outside sweep ' + v.toArray().join(','));
        }
      }
    }
  }
}

function fitted(model: Object3D) {
  model.updateWorldMatrix(true, true);
  const box = new Box3(), moving = new Box3();
  for (const [part, boxes] of waterVolumes(model)) for (const volume of boxes) {
    const local = volume.clone().applyMatrix4(model.matrixWorld);
    box.union(local);
    if (part.mobile) moving.union(local);
  }
  expect(box.isEmpty()).toBe(false);
  return { box, moving };
}

it.each([1, 2, 3])('contains all poses at full wind and fits both inspection pads at L%i', level => {
  for (const recipe of ['water', 'heavy_water']) {
    const phase = recipe === 'water' ? 0 : 11 / 12;
    const plot = buildStructure('waterworks', level, 'cold', 'active', recipe);
    const actor = createWaterStation(0, undefined, level, 'cold', recipe);
    const berth = dockMachine(actor);
    try {
      const cutaway = berth.getObjectByName('water-cutaway')!;
      verifyTrajectory(plot, phase);
      verifyTrajectory(cutaway, phase);
      plot.position.set(houseX, .061, 0);
      const rear = fitted(plot).box, annex = fitted(cutaway).box;
      expect(rear.min.y).toBeCloseTo(.061, 6);
      expect(annex.min.y).toBeCloseTo(deckY, 6);
      expect(Math.max(-rear.min.z, rear.max.z, houseX - rear.min.x, rear.max.x - houseX)).toBeLessThan(.471);
      expect(Math.max(-annex.min.z, annex.max.z, rigX - annex.min.x, annex.max.x - rigX)).toBeLessThan(.47 * yardWidth);
      expect(annex.min.x - rear.max.x).toBeGreaterThan(.1);
    } finally { disposeTree(plot); actor.dispose(); }
  }
});

it.each([false, true])('keeps neighbouring sweeps apart at ground level and on mounts (orbital %s)', orbital => {
  const grid = colonyGrid(9), piers = moorings(grid, orbital, 6);
  const occupied: Box3[] = [];
  for (let i = 0; i < grid.sites.length + piers.length; i++) {
    const model = buildStructure('waterworks', 1 + i % 3, 'hot', 'active', 'heavy_water');
    try {
      placeParcel(model, grid, piers, i, orbital);
      const { box, moving } = fitted(model);
      if (i >= grid.sites.length) {
        const support = new Box3().setFromObject(model.children.at(-1)!, true);
        expect(box.min.y).toBeCloseTo(.22, 6);
        expect(support.max.y).toBeCloseTo(.22, 2);
        expect(moving.min.y - support.max.y).toBeGreaterThan(.06);
      } else expect(box.min.y).toBeCloseTo(0, 6);
      expect(occupied.some(other => other.intersectsBox(box)), 'neighbour of ' + i).toBe(false);
      occupied.push(box);
    } finally { disposeTree(model); }
  }
});

it('refuses a short final stroke even when the draw starts on time', () => {
  const model = buildStructure('waterworks', 3);
  try {
    const sweep = waterSweeps(model)!.get('nozzle')!;
    if (sweep.kind !== 'travel') throw new Error('no outlet stroke');
    expect(waterClearance(model, false)).toEqual([]);
    sweep.low[1] += .001;
    expect(waterClearance(model, false)).toContain('outlet seal');
  } finally { disposeTree(model); }
});

it('keeps the delivery tube inside the overhead sleeve and both boots over the walk', () => {
  const model = buildStructure('waterworks', 2);
  try {
    const parts = partsOf(model), sleeve = parts.filter(p => p.name === 'sleeve');
    expect(sleeve).toHaveLength(4);
    const rail = parts.find(p => {
      if (p.name !== 'walkway') return false;
      const points = p.geometry.getAttribute('position').array.subarray(3 * p.first, 3 * (p.first + p.count));
      return Math.abs(new Box3().setFromArray(points).max.y - .118) < 1e-6;
    })!;
    const steps = rail.geometry.getAttribute('position');
    for (let i = rail.first; i < rail.first + rail.count; i++) steps.setY(i, steps.getY(i) - .002);
    expect(waterClearance(model, false).some(issue => issue.includes('sole support'))).toBe(true);
  } finally { disposeTree(model); }
});

it('detects an inward bend of the new circular guard and a short filter rail', () => {
  const actor = createWaterStation(12, undefined, 3, 'hot', 'water');
  try {
    const model = actor.group.getObjectByName('water-cutaway')!;
    const parts = partsOf(model);
    expect(waterClearance(model, true)).toEqual([]);
    const guard = parts.filter(p => p.name === 'lip-0').sort((a, b) => b.count - a.count)[0]!;
    const points = guard.geometry.getAttribute('position');
    for (let i = guard.first; i < guard.first + guard.count; i++) points.setX(i, points.getX(i) - .012);
    expect(waterClearance(model, true).some(f => f.includes('fan-0') && f.includes('lip-0'))).toBe(true);
    const rail = parts.find(p => p.name === 'rail')!;
    const track = rail.geometry.getAttribute('position');
    for (let i = rail.first; i < rail.first + rail.count; i++) track.setX(i, track.getX(i) + .08);
    expect(waterClearance(model, true).some(f => f.includes('unsupported shoe'))).toBe(true);
  } finally { actor.dispose(); }
});
