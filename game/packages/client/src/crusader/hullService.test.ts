/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @verifies docs/BACKLOG.md#O1-92 */
import { expect, it } from 'vitest';
import { Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { hull, flagship, order } from '../testkit/crusader';
import { hullBearings, hullSpan } from '../scenes/three/hullMechanism';
import { hullFaults } from '../scenes/three/hullSweep';
import { partsOf } from '../scenes/three/jointSkin';
import { PlanCamera } from '../scenes/three/orbit';
import { readDeck } from './manifest';
import { UpperWorks } from './model';
import { emissions } from './sound';
import { inPicture, register } from './layout';

const mission = {
  originX: 1, originY: 1, destX: 2, destY: 2, destBodyId: 'w',
  departedAt: new Date(0).toISOString(), arrivesAt: new Date(100000).toISOString(),
};

it('loses the working lamps, hoist and machine sound with the host service', () => {
  const carrier = flagship({ orders: [order('ship', 'running')] }, { crewCount: 6 });
  const rig = new PlanCamera({ yaw: 0, tilt: 50 });
  rig.resize(800, 390, 2);
  const read = () => readDeck(carrier.id, [carrier])!;
  const v = new UpperWorks();
  try {
    for (const _ of v.build(read())) { /* load all parts */ }
    const lit = () => {
      let on = false;
      v.root.traverseVisible(p => {
        if (p instanceof Mesh && p.material instanceof MeshBasicMaterial && p.material.name === 'lamp')
          on ||= p.material.color.r > 0;
      });
      return on;
    };
    v.tick(1000, .1, false);
    expect(lit()).toBe(true);
    carrier.status = 'stranded';
    v.reconcile(read());
    const head = v.root.getObjectByName('hoist-ship')!;
    const start = head.position.x;
    const pause = v.clock;
    const frame = v.tick(2000, .1, false);
    expect(v.clock).toBe(pause);
    expect(lit()).toBe(false);
    expect(emissions(read(), rig, frame, 'drive').some(p => p.power > 0)).toBe(false);
    expect(head.position.x).toBe(start);
  } finally { v.dispose(); }
});

it('flies only the escort and slides only the changed carrier clamp', () => {
  const carrier = flagship({}, { status: 'transit', mission, crewCount: 2 });
  const escort = hull('wing', { hull: { hp: 350, maxHp: 700, wearPerDay: 0 }, crewCount: 2, status: 'hovering', followShipId: carrier.id });
  const guest = hull('guest', { crewCount: 2, status: 'docked', followShipId: carrier.id });
  const read = () => readDeck(carrier.id, [carrier, escort, guest])!;
  const v = new UpperWorks();
  try {
    for (const _ of v.build(read())) { /* load all parts */ }
    v.tick(11000, .1, false);
    const count = () => {
      let jets = 0;
      v.root.getObjectByName('loads')!.traverseVisible(part => { if (part.name === 'lod') jets++; });
      return jets;
    };
    expect(count()).toBeGreaterThan(0);
    const wing = v.companions.find(c => c.place.kind === 'escort')!;
    const flame = v.root.getObjectByName('loads')!.getObjectByName('lod') as Mesh;
    expect(flame.material).toMatchObject({ uniforms: { uS: { value: {
      y: wing.frame!.heat / 2, z: wing.frame!.thrust / 2,
    } } } });
    const before = count();
    carrier.crusader!.docks.s = 1;
    v.reconcile(read());
    const half = v.tick(11100, .1, false);
    expect(half.clampMoving).toBe(true);
    expect(half.clamps[0]).toBeCloseTo(.2);
    expect(half.clamps[1]).toBe(0);
    expect(count()).toBe(before);
    for (let i = 0; i < 6; i++) v.tick(11200 + i * 100, .1, false);
    expect(v.tick(11900, .1, false).clampMoving).toBe(false);
    v.tick(105100, .1, false);
    expect(count()).toBe(0);
  } finally { v.dispose(); }
});


it('turns the upper search head and both banks over free pins, with a working stop', () => {
  const carrier = flagship({}, { crewCount: 6 });
  const v = new UpperWorks();
  try {
    for (const _ of v.build(readDeck(carrier.id, [carrier])!)) { /* load all parts */ }
    const drives = hullBearings(v.root);
    expect([...drives.keys()].filter(k => k.startsWith('fin'))).toHaveLength(28);
    expect([...drives.keys()].filter(k => k.startsWith('mast'))).toHaveLength(1);
    const parts = partsOf(v.root);
    const supports = parts.filter(p => !p.mobile).map(p => hullSpan(p).expandByScalar(1e-5));
    for (const [name, s] of drives) {
      if (s.kind !== 'turn') continue;
      const [x, y, z] = s.pivot;
      const bearing = parts.filter(p => p.name === name).map(p => hullSpan(p)).sort((a, b) => a.min.y - b.min.y)[0]!;
      const tips = name.startsWith('fin')
        ? [new Vector3(bearing.min.x, y, z), new Vector3(bearing.max.x, y, z)]
        : [new Vector3(x, bearing.min.y, z)];
      for (const point of tips) expect(supports.some(b => b.containsPoint(point)), name).toBe(true);
    }
    expect(hullFaults(v.root)).toEqual([]);
    const p = partsOf(v.root).find(x => x.name === 'fin-0')!;
    const corners = () => p.geometry.getAttribute('position').array.slice(3*p.first, 3*(p.first+p.count));
    v.tick(1000, .1, false);
    const start = corners();
    v.tick(1100, .1, false);
    expect(corners()).not.toEqual(start);
    const hold = corners();
    v.tick(1200, .1, true);
    expect(corners()).toEqual(hold);
    const first = drives.get('fin-0')!;
    if (first.kind !== 'turn') throw Error('A vane has a pin');
    first.high = 1.5;
    expect(hullFaults(v.root).length).toBeGreaterThan(0);
  } finally { v.dispose(); }
});

it('keeps every jaw on its plinth and the cap on the jaw through a hold and a reversal', () => {
  const carrier = flagship({}, { crewCount: 6 });
  const read = () => readDeck(carrier.id, [carrier])!;
  const v = new UpperWorks();
  try {
    for (const _ of v.build(read())) { /* load all parts */ }
    const bays = register(read()).filter(inPicture).filter(p => p.kind === 'lock');
    const seen = (expected: readonly number[]) => {
      const row = read().locks;
      for (const { i, box } of bays) {
        const bay = row[i]!;
        const rise = expected[bay.number - 1] ?? 0;
        const top = 1.14 + 1.86 * rise;
        const caps = new Set<number>();
        v.root.getObjectByName('signals')!.traverse(m => {
          if (!(m instanceof Mesh) || !['paint', 'lamp'].includes(m.material.name)) return;
          const lamp = m.material.name === 'lamp';
          let min = Infinity, max = -Infinity;
          const pos = m.geometry.getAttribute('position');
          for (let k = 0; k < pos.count; k++) {
            const x = pos.getX(k) - box.x, z = pos.getZ(k) - box.z, y = pos.getY(k) - box.y;
            if (Math.abs(x) > box.w / 2 || Math.abs(z) > box.d / 2 || y < .84) continue;
            // Each guest is at most 6.14 m wide, centred between the rails.
            if (Math.abs(x) <= 3.07) throw Error('Jaw inside the guest');
            if (lamp) caps.add(Math.sign(x) * 2 + Math.sign(z));
            min = Math.min(min, y);
            max = Math.max(max, y);
          }
          expect(min).toBeCloseTo(lamp ? top : .96, 4);
          expect(max).toBeCloseTo(lamp ? top + .15 : top, 4);
        });
        expect(caps.size).toBe(4);
      }
    };
    v.tick(1000, .1, false);
    seen([]);
    carrier.crusader!.docks = { s: 2, m: 2, l: 2 };
    v.reconcile(read());
    v.tick(1100, .1, false);
    seen([.2]);
    v.tick(1200, .1, true);
    seen([.2]);
    v.tick(1900, .7, false);
    seen([1, .8]);
    carrier.crusader!.docks = { s: 0, m: 0, l: 0 };
    v.reconcile(read());
    v.tick(2100, .2, false);
    seen([1, .4]);
    v.tick(2900, .8, false);
    seen([]);
  } finally { v.dispose(); }
});
