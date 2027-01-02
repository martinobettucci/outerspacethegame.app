/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import { Box3, Vector3, type Object3D } from 'three';
import { it, expect } from 'vitest';
import { machineMotion } from './architecture/motionPlan';
import { disposeTree } from './atelier';
import { machine, placed, productionCases, titleOf } from './productionCases';
import { productionVolumes, type Volume } from './productionCheck';
import { deckY, dockMachine, houseX, rigX, yardWidth } from './worksite/mount';
import { colonyGrid } from './planetRelief';
import { moorings, placeParcel } from './parcelLayout';

function fitted(model: Object3D, volumes: Volume[]) {
  model.updateWorldMatrix(true, true);
  const all = new Box3(), moving = new Box3();
  for (const { part, box } of volumes) {
    const world = box.clone().applyMatrix4(model.matrixWorld);
    all.union(world);
    if (part.mobile) moving.union(world);
  }
  expect(moving.isEmpty()).toBe(false);
  return { all, moving };
}

/** The interval proof uses rest vertices. Cross-check it against the actual
 * buffer writes, including the rigid parent carrying the separator head.
 * The three crops deliberately have different starting angles and speeds. */
function verify(model: Object3D, title: string) {
  const run = machineMotion(model)!, volumes = productionVolumes(model);
  const frame = fitted(model, volumes);
  const axle = model.getObjectByName('pivot') ?? model.getObjectByName('distributor');
  const mobile = volumes.filter(v => v.part.mobile);
  const point = new Vector3();
  for (const v of mobile) v.box.expandByScalar(1e-6);
  const fixed = volumes.flatMap(({ part: p }) => {
    if (p.mobile) return [];
    const source = p.geometry.getAttribute('position').array.subarray(3*p.first,3*(p.first+p.count));
    return [{ name: p.name, source, copy: source.slice() }];
  });
  for (let k = 0; k <= 64; k++) {
    const seconds = k * .513, pressure = k % 9 ? 1 : .15;
    const shaft = (phase: number, rate: number) => ({
      phase, seconds: seconds * rate, pressure, activity: pressure, engaged: k % 7 ? 1 : .34,
    });
    run({ ...shaft(11/12, 1), lines: {
      food_1: shaft(0, 1), food_2: shaft(1/12, .68), food_3: shaft(.5, .47),
    } }, 0, false);
    for (const { part: p, box } of mobile) {
      const attr = p.geometry.getAttribute('position');
      const mounted = p.name === 'head' || p.name === 'outlet';
      for (let j = p.first; j < p.first + p.count; j++) {
        point.fromBufferAttribute(attr, j);
        if (mounted) point.applyQuaternion(axle!.quaternion);
        if (!box.containsPoint(point))
          throw new Error([title, p.name, seconds, j - p.first, point.toArray()].join(' / '));
      }
    }
    if (k % 16 === 0) for (const { source, copy, name } of fixed)
      for (let j = 0; j < source.length; j++)
        if (source[j] !== copy[j]) throw new Error('Moved ' + title + '/' + name);
  }
  return frame.all;
}

it.each([1, 2, 3])('contains the live trajectories of both mounted models at level %i', async level => {
  for (const b of productionCases(level)) {
    const plot = placed(b, 'cold'), actor = await machine(b, 23, 'cold');
    const berth = dockMachine(actor);
    try {
      plot.position.set(houseX, .061, 0);
      const front = berth.getObjectByName('pit-cutaway') ?? berth.getObjectByName('well-cutaway')
        ?? berth.getObjectByName('farm-cutaway') ?? actor.group;
      const rear = verify(plot, titleOf(b)), annex = verify(front, titleOf(b) + '/front');
      expect(rear.min.y).toBeCloseTo(.061, 6);
      expect(annex.min.y).toBeCloseTo(deckY, 6);
      expect(Math.max(-rear.min.z, rear.max.z, houseX - rear.min.x, rear.max.x - houseX)).toBeLessThan(.471);
      expect(Math.max(-annex.min.z, annex.max.z, rigX - annex.min.x, annex.max.x - rigX)).toBeLessThan(.47 * yardWidth);
      expect(annex.min.x - rear.max.x).toBeGreaterThan(.1);
    } finally { disposeTree(plot); actor.dispose(); }
  }
}, 40000);

it.each([false, true])('keeps neighbouring strokes clear of the piers (orbital %s)', orbital => {
  const grid = colonyGrid(9), piers = moorings(grid, orbital, 6);
  const cases = productionCases(3);
  const plants = [cases[0]!, cases[1]!, cases.at(-1)!, cases[12]!], occupied: Box3[] = [];
  for (let i = 0; i < grid.sites.length + piers.length; i++) {
    const plot = placed(plants[i % plants.length]!, 'hot');
    try {
      placeParcel(plot, grid, piers, i, orbital);
      const { all, moving } = fitted(plot, productionVolumes(plot));
      if (i >= grid.sites.length) {
        const support = new Box3().setFromObject(plot.children.at(-1)!, true);
        expect(all.min.y).toBeCloseTo(.22, 6);
        expect(support.max.y).toBeCloseTo(.22, 2);
        expect(moving.min.y - support.max.y).toBeGreaterThan(.06);
      } else expect(all.min.y).toBeCloseTo(0, 6);
      expect(occupied.some(other => other.intersectsBox(all)), 'neighbour of ' + i).toBe(false);
      occupied.push(all);
    } finally { disposeTree(plot); }
  }
});
