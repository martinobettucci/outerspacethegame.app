/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import { Box3, BufferAttribute, Mesh, Vector3, type BufferGeometry } from 'three';
import { expect, it } from 'vitest';
import { Atelier, disposeTree } from './atelier';
import { build as water } from './architecture/waterworks';
import { build as home } from './architecture/residential';
import { build as depot } from './architecture/depot';
import { build as warehouse } from './architecture/warehouse';
import type { DriveFrame } from './architecture/buildingDrive';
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

// Compare the attributes that would reach the renderer across two
// successive updates without a draw, including all pending normals.
function pending(meshes: Mesh[]) {
  const copies = meshes.flatMap(m => ['position', 'normal'].map(name => {
    const field = m.geometry.getAttribute(name) as BufferAttribute;
    const before = field.array.slice();
    field.clearUpdateRanges();
    return { field, before, name, version: field.version };
  }));
  return () => {
    for (const { field, before, name, version } of copies) {
      expect(field.updateRanges.length).toBeLessThanOrEqual(2);
      for (let i = 0; i < before.length; i++) {
        if (field.array[i] === before[i]) continue;
        if (field.version === version || !field.updateRanges.some(r => r.start <= i && r.start + r.count > i))
          throw new Error(name + ' omitted at ' + i);
      }
    }
  };
}

it.each(['water', 'pit', 'well', 'farm', 'residential', 'depot', 'warehouse'])('keeps the complete %s skin with fewer writes', family => {
  function make(packed: boolean) {
    const skin = family === 'residential' ? 'habitat-ceramic' : family === 'warehouse' ? 'freight-steel' : undefined;
    const a = new Atelier(16, 3.55, 'hot', skin);
    const line = family === 'water' ? water(3, a, 'heavy_water') : family === 'farm' ? farm(3, a, crops)
      : family === 'pit' ? pit(3, a, 'silicon') : family === 'well' ? well(3, a, 'oxygen')
      : family === 'residential' ? home(3, a) : family === 'depot' ? depot(3, a) : warehouse(3, a);
    const model = a.finish(family);
    if (packed) packPlot(model);
    line.attach(model, family === 'farm' ? crops : undefined);
    return model;
  }
  const loose = make(false), packed = make(true);
  try {
    expect(partsOf(packed).map(p => p.name)).toEqual(partsOf(loose).map(p => p.name));
    for (const seconds of [0, 1.5, 3.8, 6, 9.91, 13, 14.8, 24]) {
      const check = pending(packed.children as Mesh[]);
      for (const t of [seconds, seconds + .06]) {
        const reading: DriveFrame = { phase: .17, seconds: t, activity: 1, pressure: .81, engaged: 1,
          store: { elapsed: t % 10, revision: t, carrying: true,
            call: { kind: family === 'depot' ? 'solid' : 'items', sign: t > 10 ? -1 : 1 },
            levels: { solid: t / 50, liquid: .1, gas: .15, items: t / 25 } } };
        for (const m of [loose, packed]) machineMotion(m)!(reading, .4, false);
      }
      check();
      loose.children.forEach((mesh, i) => {
        sameTriangles((mesh as Mesh).geometry, (packed.children[i] as Mesh).geometry);
      });
    }
    const bytes = (m: typeof packed) => transfers(m, () => {
      machineMotion(m)!({ phase: .3, seconds: 4, activity: 1, pressure: 1, engaged: 1 }, .4, false);
    }).bytes;
    expect(bytes(packed)).toBeLessThan(.81 * bytes(loose));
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

it('retains a pending range across two cameras but leaves stationary solids out of the next upload', () => {
  const kit = new Atelier();
  for (let i = 0; i < 4; i++) kit.mark('slide' + i,
    () => kit.drum(0xefb050, [-.32 + .2 * i, .45, 0], .06, .2, .06, 48), 'slide');
  const model = kit.finish('test-rail');
  try {
    packPlot(model);
    const skin = jointSkin(model, new Box3());
    const pieces = partsOf(model);
    const position = pieces[0]!.geometry.getAttribute('position') as BufferAttribute;
    const available = (i: number) => position.updateRanges.some(r => r.start <= 3 * pieces[i]!.first &&
      r.start + r.count >= 3 * (pieces[i]!.first + pieces[i]!.count));
    skin.commit();
    position.clearUpdateRanges();
    skin.joints.get('slide0')!.shift(0, .03, 0);
    skin.commit();
    expect(available(0)).toBe(true);
    expect(available(3)).toBe(false);
    skin.joints.get('slide3')!.shift(0, .01, 0);
    skin.commit();
    expect(available(0) && available(3)).toBe(true);
    position.clearUpdateRanges();
    skin.joints.get('slide3')!.shift(0, .01, 0);
    skin.commit();
    expect(position.updateRanges).toHaveLength(0);
    // An idle middle run must not travel just because both ends move.
    skin.joints.get('slide0')!.shift(0, .04, 0);
    skin.joints.get('slide3')!.shift(0, .02, 0);
    skin.commit();
    expect(available(0) && available(3)).toBe(true);
    expect(available(1) || available(2)).toBe(false);
    skin.joints.get('slide2')!.shift(.015, 0, 0);
    skin.commit();
    expect(available(0) && available(2) && available(3)).toBe(true);
  } finally { disposeTree(model); }
});

it('carries a turning tool on its slide and follows a trolley with a cable fixed at the drum', () => {
  const a = new Atelier(12, 3.8);
  a.mark('tool', () => a.box(0xffffff, [.1, .4, 0], [.06, .02, .02]), 'turn');
  a.mark('rope', () => a.box(0xffffff, [0, .5, 0], [.004, .2, .004]), 'slide');
  const model = a.finish('hoist'), skin = jointSkin(model, new Box3());
  const read = (name: string) => {
    const box = new Box3(), normals = new Set<string>();
    for (const p of partsOf(model)) if (p.name === name) for (let i = p.first; i < p.first + p.count; i++) {
      const at = p.geometry.getAttribute('position'), n = p.geometry.getAttribute('normal');
      box.expandByPoint(new Vector3().fromBufferAttribute(at, i));
      normals.add([n.getX(i), n.getY(i), n.getZ(i)].map(v => Math.round(v)).join());
    }
    return { box, normals };
  };
  try {
    const tool = skin.joints.get('tool')!, rope = skin.joints.get('rope')!;
    const flat = read('tool').normals;
    for (let pass = 0; pass < 2; pass++) {
      tool.carry([.1, .4, 0], [0, 0, 1], Math.PI / 2, .02, -.1, .05);
      rope.cable(.03, .6, .5);
      skin.commit();
      const { box, normals } = read('tool');
      expect(box.min.toArray().map(v => +v.toFixed(5))).toEqual([.11, .27, .04]);
      expect(box.max.toArray().map(v => +v.toFixed(5))).toEqual([.13, .33, .06]);
      expect(normals).toEqual(flat);
      const line = read('rope').box;
      expect([line.min.x, line.min.y, line.max.y].map(v => +v.toFixed(5))).toEqual([.028, .5, .6]);
      // Another pose in between leaves no trace on the first one.
      tool.carry([.1, .4, 0], [0, 0, 1], .3, 0, 0, 0);
      rope.cable(0, .6, 1);
    }
  } finally { disposeTree(model); }
});
