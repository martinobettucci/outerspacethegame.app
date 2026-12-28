/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import { describe, expect, it } from 'vitest';
import { Box3, BufferAttribute, Raycaster, Vector2, Vector3 } from 'three';
import { walk } from './architecture/waterShift';
import { buildStructure } from './colonyModels';
import { disposeTree, TAU } from './atelier';
import { partsOf } from './jointSkin';
import { waterCycle, waterDrive } from './architecture/waterDrive';
import { siteLamps } from './sky/siteLamps';
import { utilitySignals } from './surfaceSignals';
import { equipment } from './worksite/equipment';
import { deckY, dockMachine, equipmentBounds, machineTop, rigX } from './worksite/mount';
import { WorkLens } from './worksite/workLens';
import { mechanismFor } from './worksite/site';
import { waterName, waterPartAt } from './worksite/waterPick';
import { waterParts } from '../../i18n/waterPlant';
import { accessible } from './pickFaces';

const sample = (seconds: number, pressure = 1, phase = 0) => ({ seconds, pressure, phase, activity: pressure, engaged: Number(pressure > 0) });
describe('Water on a complete cycle', () => {
  it.each([1, 2, 3])('stops level %i before sampling and opens only a seated outlet', level => {
    const stops = new Set<number>();
    for (let i = 0; i <= 2400; i++) {
      const t = i / 100;
      const { bridge, dip, nozzle, draw } = waterCycle(sample(t), level);
      if (dip > 0) {
        stops.add(bridge);
        expect(waterCycle(sample(t + .001), level).bridge).toBe(bridge);
      }
      if (draw > 0) expect(nozzle).toBe(1);
      expect(waterCycle(sample(t, 0), level)).toMatchObject({ dip: 0, draw: 0, nozzle: 0 });
    }
    expect([...stops].sort()).toEqual((level === 3 ? [-.25, 0, .25] : [-.25, .25]).sort());
  });
  it('moves both fans about the real bearings in opposite directions and leaves the lips on their seats', () => {
    const model = buildStructure('waterworks', 3);
    const drive = waterDrive(model)!;
    const all = partsOf(model);
    const point = (name: string) => {
      const part = all.find(p => p.name === name)!;
      return new Vector3().fromBufferAttribute(part.geometry.getAttribute('position'), part.first);
    };
    drive(sample(0), .8, false);
    const p0 = point('fan-0'), p1 = point('fan-1'), lip = point('lip-1');
    drive(sample(.25), .8, false);
    for (const [i, p] of [p0, p1].entries()) {
      const centre = new Vector3(i === 0 ? .225 : .355, .229, .26);
      const target = p.sub(centre).applyAxisAngle(new Vector3(0, 1, 0), TAU * .25 * (i ? -69 : 72) / 60).add(centre);
      expect(point('fan-' + i).distanceTo(target)).toBeLessThan(1e-6);
    }
    expect(point('lip-1')).toEqual(lip);
    const version = () => all.map(p => (p.geometry.getAttribute('position') as BufferAttribute).version);
    const settled = version();
    drive(sample(.25), .8, false);
    expect(version()).toEqual(settled);
    drive(sample(6), .8, true);
    expect(version()).toEqual(settled);
    drive(sample(6, 0), .8, false);
    const off = version();
    drive(sample(6, 0), .2, false);
    expect(version()).toEqual(off);
    disposeTree(model);
  });
  it('extinguishes the process and keeps live, steady lights on a held view', () => {
    const model = buildStructure('waterworks', 1);
    const act = utilitySignals(model, { id: 'W', status: 'active' }, true);
    const set = siteLamps(model);
    const lens = model.getObjectByName('lamps')!;
    const halos = model.children.filter(p => p.name === 'radiance');
    expect(halos).toHaveLength(2);
    for (const level of [0, .25, 1, 0]) {
      act(1, undefined, true, level, sample(1, level));
      set(.3, level);
      expect(halos.every(h => h.visible === (level > 0))).toBe(true);
      expect((lens as import('three').Mesh<import('three').BufferGeometry, import('three').MeshBasicMaterial>).material.color.r > 0).toBe(level > 0);
    }
    disposeTree(model);
  });
});

it('fits three cumulative working machines and two real bends in the inspection berth', async () => {
  const designs = new Set<number>();
  for (const recipe of ['water', 'heavy_water']) for (const level of [1, 2, 3]) {
    const key = mechanismFor({ key: 'waterworks', recipe });
    const actuator = (await equipment[key]())(123, undefined, level, 'temperate', recipe);
    const berth = dockMachine(actuator), parts = partsOf(berth);
    try {
      designs.add(parts.reduce((n, p) => n + p.count, 0));
      expect(parts.some(p => p.name === 'heavy-return')).toBe(recipe === 'heavy_water');
      const moving = new Set(parts.filter(p => p.mobile).map(p => p.name));
      expect(moving.has('pump-0')).toBe(true);
      expect(moving.has('pump-1')).toBe(level >= 2);
      expect(moving.has('meter')).toBe(level === 3);
      const read = () => parts.filter(p => p.name.startsWith('pump-') || p.name === 'meter')
        .map(p => new Vector3().fromBufferAttribute(p.geometry.getAttribute('position'), p.first).toArray());
      actuator.tick(0, 1, false, undefined, sample(0));
      const first = read();
      actuator.tick(6.6, 1, false, undefined, sample(6.6));
      const last = read();
      for (let i = 0; i < first.length; i++) expect(last[i]).not.toEqual(first[i]);
      actuator.tick(8, 1, true, undefined, sample(8));
      expect(read()).toEqual(last);
      const bounds = equipmentBounds(berth);
      expect(bounds.min.y).toBeGreaterThanOrEqual(deckY - 1e-6);
      expect(Math.max(-bounds.min.z, bounds.max.z, rigX - bounds.min.x, bounds.max.x - rigX)).toBeLessThan(.44);
    } finally { actuator.dispose(); }
  }
  expect(designs.size).toBe(6);
});

it('picks the real faces of the moving and fixed equipment after docking, without naming the slab', async () => {
  const actuator = (await equipment.waterStation())(1, undefined, 3, 'temperate', 'heavy_water');
  const berth = dockMachine(actuator);
  try {
    berth.updateMatrixWorld(true);
    for (const t of [0, 7.5, 15, 23.7]) {
      actuator.tick(t, 1, false, undefined, sample(t));
      const pick = (x: number, y: number) => waterPartAt(berth, new Raycaster(
        new Vector3(rigX + .88 * x, deckY + .88 * y, 1), new Vector3(0, 0, -1)));
      expect(pick(-.144, .37)).toBe('pump');
      expect(pick(-.349, .37)).toBe('second');
      expect(pick(.265, .616)).toBe('meter');
      expect(pick(-.083, .22)).toBe('pump'); // The piston hides the filter behind it.
      expect(pick(-.006, .379)).toBe('bend');
      expect(pick(.29, .147)).toBe('fans');
      expect(pick(-.16 + .64 * waterCycle(sample(t), 3).bridge, .667)).toBe('bridge');
      expect(pick(-.198, .435)).toBe('filter');
      expect(pick(.3, .04)).toBeUndefined();
    }
  } finally { actuator.dispose(); }
});

it('does not turn down the emergency lamps with the plant or remember another phase at the same time', () => {
  const plant = buildStructure('waterworks', 2);
  const crew = buildStructure('depot', 1);
  plant.add(crew);
  const lamp = (crew.getObjectByName('lamps') as import('three').Mesh<import('three').BufferGeometry, import('three').MeshBasicMaterial>).material;
  const before = lamp.color.r;
  siteLamps(plant)(1, 0);
  expect(lamp.color.r).toBe(before);
  const blade = partsOf(plant).find(part => part.name === 'fan-1')!;
  const point = () => new Vector3().fromBufferAttribute(blade.geometry.getAttribute('position'), blade.first);
  const run = waterDrive(plant)!;
  run(sample(1, 1, .2), 0, false);
  const a = point();
  run(sample(1, 1, .4), 0, false);
  expect(a.distanceTo(point())).toBeGreaterThan(.01);
  disposeTree(plant);
});

it('takes a full sample and delivers a smaller flow at every steady speed, even when damaged', () => {
  for (const speed of [1, .83, .4, .08, .01]) {
    expect(waterCycle(sample(1.5, speed), 3).dip).toBe(1);
    expect(waterCycle(sample(19.5, speed), 3)).toMatchObject({ bridge: 0, dip: 1 });
    expect(waterCycle(sample(7, speed), 3)).toMatchObject({ nozzle: 1, draw: 1 });
  }
});
it('shows the pressure pulse and the draw at constant production', () => {
  const plot = buildStructure('waterworks', 3);
  const indicator = partsOf(plot).find(p => p.name === 'pressure')!;
  const point = (t: number) => {
    waterDrive(plot)!(sample(t, .7), 0, false);
    return new Vector3().fromBufferAttribute(indicator.geometry.getAttribute('position'), indicator.first);
  };
  try {
    expect(point(1.25).distanceTo(point(1.875))).toBeGreaterThan(.001);
    expect(point(2.5).distanceTo(point(7.5))).toBeGreaterThan(.001);
  } finally { disposeTree(plot); }
});

it('plants one boot throughout each stride and keeps the jacket rigid while the arms swing', () => {
  const plot = buildStructure('waterworks', 2);
  const crew = partsOf(plot).filter(p => p.name === 'operator');
  const box = (p: typeof crew[number]) => new Box3().setFromArray(
    p.geometry.getAttribute('position').array.subarray(p.first * 3, 3 * (p.first + p.count)));
  const boots = crew.filter(p => new Box3().setFromArray(p.rest!).min.y < walk.deck + .001);
  const jacket = crew.find(p => Math.abs(new Box3().setFromArray(p.rest!).getSize(new Vector3()).y - .02) < 1e-6)!;
  const run = waterDrive(plot)!;
  try {
    expect(boots).toHaveLength(2);
    let slide = 0, stretch = 0, gap = 0;
    for (const [from, to, strides] of [[2, 11, 19], [12, 20, 17], [28, 36, 17], [37, 46, 19]] as const) {
      let last: Vector3[] = [];
      // End each comparison at the footfall before the supporting foot changes.
      for (let k = 0; k <= strides * 16; k++) {
        run(sample(from + (to - from) * k / (strides * 16)), .88, false);
        const soles = boots.map(p => box(p).min);
        gap = Math.max(gap, Math.abs(Math.min(...soles.map(s => s.y)) - walk.deck));
        if (last.length) slide = Math.max(slide, Math.min(...soles.map((s, i) => s.distanceTo(last[i]!))));
        last = soles;
        const size = box(jacket).getSize(new Vector3());
        stretch = Math.max(stretch, Math.abs(size.length() - Math.hypot(.011, .02, .016)));
      }
    }
    expect(gap).toBeLessThan(1e-6);
    expect(slide).toBeLessThan(1e-6);
    expect(stretch).toBeLessThan(1e-6);
    run(sample(22, 0), 0, false);
    expect(crew.every(p => box(p).getSize(new Vector3()).length() === 0)).toBe(true);
  } finally { disposeTree(plot); }
});

it('reaches every listed water part on a phone and a wide screen for both feeds', async () => {
  for (const recipe of ['water', 'heavy_water']) for (const level of [1, 2, 3]) {
    const actor = (await equipment.waterStation())(1, undefined, level, 'temperate', recipe);
    const berth = dockMachine(actor);
    try {
      const expected = waterParts(level, recipe).sort();
      const tags = new Map<string, string>();
      for (const { name } of partsOf(berth)) {
        const part = waterName(name);
        if (part) tags.set(name, part);
      }
      expect([...new Set(tags.values())].sort()).toEqual(expected);
      for (const t of [0, 7.5, 19.5]) {
        actor.tick(t, 1, false, undefined, sample(t));
        berth.updateMatrixWorld(true);
        expect(accessible(berth, tags, expected.length)).toEqual(expected);
        expect(accessible(berth, tags, expected.length, 1218, 644)).toEqual(expected);
      }
    } finally { actor.dispose(); }
  }
}, 30_000);

it('offers the right cooling head under a fingertip in the opening machinery view', async () => {
  for (const level of [1, 2, 3]) for (const recipe of ['water', 'heavy_water']) {
    const actor = (await equipment.waterStation())(1, undefined, level, 'temperate', recipe);
    const berth = dockMachine(actor);
    try {
      const lens = new WorkLens(.92, machineTop(berth));
      lens.select('machine');
      const ray = new Raycaster();
      for (const [width, height] of [[1218, 644], [1104, 516], [866, 204], [756, 152]] as const) {
        lens.resize(width, height);
        // Same touch in the landscape journey. Allow a small aiming error
        // in either direction across the head, not just its dead centre.
        for (const t of [0, 3.75, 12, 19.7]) {
          actor.tick(t, 1, false, undefined, sample(t));
          for (const d of [-.025, 0, .025]) {
            ray.setFromCamera(new Vector2(2 * (.208 + d) * height / width, -2 * .185), lens.rig.camera);
            expect(waterPartAt(berth, ray)).toBe('fans');
          }
        }
      }
    } finally { actor.dispose(); }
  }
});

it('keeps the light normal to cloth and sleeves at both wind extremes and the seams on their supports', () => {
  const plot = buildStructure('waterworks', 3);
  const corners = partsOf(plot).filter(p => p.name === 'sail-0.1');
  const uniform = partsOf(plot).filter(p => p.name === 'operator' && p.count === 36);
  try {
    expect(corners).toHaveLength(4);
    expect(uniform.length).toBeGreaterThan(6);
    for (const time of [.75, 3.25]) {
      waterDrive(plot)!(sample(time), 1, false);
      for (const part of [...corners, ...uniform]) {
        const { geometry, first, count } = part;
        const vertex = (i: number) => new Vector3().fromBufferAttribute(geometry.getAttribute('position'), i);
        for (let i = first; i < first + count; i += 3) {
          const a = vertex(i), b = vertex(i+1), c = vertex(i+2);
          const n = new Vector3().fromBufferAttribute(geometry.getAttribute('normal'), i);
          expect(b.sub(a).cross(c.sub(a)).normalize().dot(n)).toBeCloseTo(1, 5);
          if (part.name !== 'operator' && (a.y > .615 || a.y < .345)) expect(a.z).toBe(part.rest![(i-first)*3+2]);
        }
      }
    }
  } finally { disposeTree(plot); }
});
