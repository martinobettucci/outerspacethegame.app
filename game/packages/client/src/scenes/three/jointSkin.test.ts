/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import { Box3, BufferAttribute, Mesh, type BufferGeometry } from 'three';
import { expect, it } from 'vitest';
import { Atelier, disposeTree } from './atelier';
import { build as water } from './architecture/waterworks';
import { build as farm } from './architecture/farm';
import { build as pit } from './architecture/mine';
import { build as well } from './architecture/gasworks';
import { machineMotion } from './architecture/motionPlan';
import { jointSkin, packPlot, partsOf } from './jointSkin';
import { transfers } from './plantCost';

const crops = [{ food: 'food_1', works: true }, { food: 'food_2', works: true },
  { food: 'food_3', works: true }] as const;

// Reconstruct every triangle in draw order. A changed decal, hard edge,
// flexing seam or vertex tint fails at the exact same corner as a wrong pose.
function sameTriangles(a: BufferGeometry, b: BufferGeometry) {
  const count = a.getAttribute('position').count;
  expect(b.index?.count ?? b.getAttribute('position').count).toBe(count);
  expect(Object.keys(b.attributes)).toEqual(Object.keys(a.attributes));
  for (const [field, expected] of Object.entries(a.attributes)) {
    const actual = b.getAttribute(field) as BufferAttribute;
    const n = expected.itemSize;
    for (let i = 0; i < count; i++) {
      const index = b.index?.array[i] ?? i;
      for (let k = 0; k < n; k++) if (expected.array[n*i+k] !== actual.array[n*index+k])
        throw new Error(field + ' differs at corner ' + i);
    }
  }
}

it.each(['water', 'pit', 'well', 'farm'])('keeps the complete %s skin with fewer writes', family => {
  function make(packed: boolean) {
    const a = new Atelier(16, 3.55, 'hot');
    const line = family === 'water' ? water(3, a, 'heavy_water') : family === 'farm' ? farm(3, a, crops)
      : family === 'pit' ? pit(3, a, 'silicon') : well(3, a, 'oxygen');
    const model = a.finish(family);
    if (packed) packPlot(model);
    line.attach(model, family === 'farm' ? crops : undefined);
    return model;
  }
  const loose = make(false), packed = make(true);
  try {
    expect(partsOf(packed).map(p => p.name)).toEqual(partsOf(loose).map(p => p.name));
    for (const seconds of [0, 1.5, 6, 9.91, 13, 14.8, 24]) {
      const reading = { phase: .17, seconds, activity: 1, pressure: .81, engaged: 1 };
      for (const m of [loose, packed]) machineMotion(m)!(reading, .4, false);
      loose.children.forEach((mesh, i) => {
        sameTriangles((mesh as Mesh).geometry, (packed.children[i] as Mesh).geometry);
      });
    }
    expect(transfers(packed).bytes).toBeLessThan(.81 * transfers(loose).bytes);
  } finally { disposeTree(loose); disposeTree(packed); }
});

it('steps neighbouring castings in a single span while keeping each solid for clearance', () => {
  const kit = new Atelier();
  kit.mark('axle', () => {
    kit.drum(0xefb050, [0,.45,0],.1,.2);
    kit.drum(0xefb050, [0,.54,0],.11,.03);
  }, 'turn');
  const model = kit.finish('test-rotor');
  try {
    packPlot(model);
    const skin = jointSkin(model, new Box3());
    expect(skin.joints.get('axle')!.ranges).toHaveLength(1);
    expect(partsOf(model)).toHaveLength(2);
    const [barrel, flange] = partsOf(model);
    expect(barrel!.rest!.buffer).toBe(flange!.rest!.buffer);
    expect(flange!.rest!.byteOffset).toBe(barrel!.rest!.byteOffset + barrel!.rest!.byteLength);
  } finally { disposeTree(model); }
});

it('binds only the live corners of each bearing, including a lamp in a second batch', () => {
  const kit = new Atelier();
  kit.mark('foot', () => kit.box(0x445566,[0,.1,0],[.4,.2,.4]));
  for (const x of [-.12,.12]) kit.mark('spoke'+x, () => {
    kit.box(0x445566,[x,.4,0],[.035,.16,.03]);
    kit.lamp(0xff9900,[x,.49,0],[.025,.01,.004]);
  }, 'turn');
  const root = kit.finish('test-rotor');
  try {
    packPlot(root);
    const skin = jointSkin(root,new Box3());
    for (const name of ['spoke-0.12','spoke0.12']) {
      const ranges = skin.joints.get(name)!.ranges;
      expect(ranges).toHaveLength(2);
      for (const range of ranges) {
        expect(range.position.length).toBe(range.rest.length);
        expect(range.normal.length).toBe(range.direction.length);
        const part = partsOf(root).find(p => p.name === name &&
          p.geometry.getAttribute('position').array.buffer === range.position.buffer)!;
        expect(range.position.byteOffset).toBe(3*part.first*Float32Array.BYTES_PER_ELEMENT);
      }
    }
    skin.commit();
    const first = transfers(root);
    skin.commit();
    expect(transfers(root)).toEqual(first);
  } finally { disposeTree(root); }
});
