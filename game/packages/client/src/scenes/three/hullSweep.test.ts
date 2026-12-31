/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @verifies docs/BACKLOG.md#O1-92 */
import { expect, it } from 'vitest';
import { ALL_GEAR_KEYS, ALL_HULL_KEYS, GEAR, HULLS, isCrusader, occupiesDock } from '@atg/shared';
import { Atelier, disposeTree, paint } from './atelier';
import { buildVessel, type HullAppearance } from './vessels';
import { addCollars } from './collars';
import { hullBearings, hullSpan, mountHull } from './hullMechanism';
import { hullFaults } from './hullSweep';
import { partsOf, type Part } from './jointSkin';
import { Triangle, Vector3 } from 'three';

// A blade or door has two bearings. Other rotating parts sit on one
// thrust face. A point on the axis is invariant over the entire turn.
function checkPins(hull: ReturnType<typeof buildVessel>) {
  const parts = partsOf(hull);
  const fixed = parts.filter(p => !p.mobile).map(p => ({ p, b: hullSpan(p).expandByScalar(1e-6) }));
  const face = new Triangle(), v = new Vector3();
  const touches = (p: Part, pin: Vector3) => {
    const pos = p.geometry.getAttribute('position');
    for (let j = p.first; j < p.first + p.count; j += 3) {
      face.a.fromBufferAttribute(pos, j);
      face.b.fromBufferAttribute(pos, j + 1);
      face.c.fromBufferAttribute(pos, j + 2);
      if (face.closestPointToPoint(pin, v).distanceToSquared(pin) < 1e-12) return true;
    }
    return false;
  };
  for (const [label, arc] of hullBearings(hull)) {
    if (arc.kind !== 'turn') continue;
    const bodies = parts.filter(p => p.name === label);
    const pivot = new Vector3(...arc.pivot), axis = new Vector3(...arc.axis);
    let low = Infinity, high = -Infinity;
    for (const p of bodies) {
      const pos = p.geometry.getAttribute('position');
      for (let j = p.first; j < p.first + p.count; j++) {
        const d = v.fromBufferAttribute(pos, j).sub(pivot).dot(axis);
        low = Math.min(low, d);
        high = Math.max(high, d);
      }
    }
    for (const d of /^(fin|door)-/.test(label) ? [low, high] : [low]) {
      const pin = pivot.clone().addScaledVector(axis, d);
      if (!bodies.some(p => touches(p, pin))) throw Error('Axis misses ' + label);
      if (!fixed.some(({ p, b }) => b.containsPoint(pin) && touches(p, pin))) throw Error('Unsupported ' + label);
    }
  }
}

const models = [...ALL_HULL_KEYS, 'personal'];
function check(key: string, extra: Partial<HullAppearance> = {}) {
  const [hullCategory, hullSize] = key.split('_');
  const g = buildVessel({ hullCategory: hullCategory!, hullSize: hullSize ?? null, ...extra });
  try {
    checkPins(g);
    mountHull(g);
    expect(hullFaults(g), key).toEqual([]);
  } finally { disposeTree(g); }
}

it.each(models)('checks the complete swept solids of %s against its own shell', key => check(key), 30_000);

it('checks raised holds and all existing types of fitted bearing', () => {
  check('cargo_s', { upgrades: { cargo: 2, armor: 3, fuel: 3 } });
  check('cargo_m', { upgrades: { cargo: 2, armor: 2, engine: 2 }, accessories: ['cargo_netting', 'ore_hopper'] });
  check('cargo_l', { upgrades: { cargo: 2, engine: 3, fuel: 3 }, accessories: ['cargo_netting_enhanced'] });
  for (const key of ['combat_m', 'combat_l', 'civil_l']) check(key, {
    upgrades: { obs: 3, armor: 3, weapon: 3, engine: 3, fuel: 3 },
    accessories: ['gyro_stabilizers', 'beacon_transponder', 'haggler_matrix', 'solar_sails'],
  });
}, 60_000);

// The same seat is used with or without neighbours. Superpose even
// mutually exclusive fittings so no legal neighbour escapes the sweep.
it.each(ALL_HULL_KEYS)('sweeps %s against every fitting its sockets take', key => {
  const { slots } = HULLS[key];
  const accessories = ALL_GEAR_KEYS.filter(k => {
    const item = GEAR[k]!;
    return item.kind === 'accessory' && !item.freightOnly && slots[item.slot] > 0;
  });
  const upgrades = Object.fromEntries(Object.entries(slots).filter(([, n]) => n)
    .map(([family]) => [family, family === 'cargo' ? 2 : 3]));
  check(key, { upgrades, accessories });
}, 90_000);

it('keeps every moving jaw on its steel guide for the entire stroke', () => {
  const bank = addCollars();
  try {
    const parts = partsOf(bank), fixed = parts.filter(p => !p.mobile).map(p => hullSpan(p));
    const arcs = hullBearings(bank);
    const unsupported = () => [...arcs].filter(([key, sweep]) => {
      // The ochre jaw is the rearmost of the two rigid pieces. A single
      // flat guide must carry its whole height at both ends of travel.
      const jaw = parts.filter(p => p.name === key).map(p => hullSpan(p, sweep))
        .sort((a, b) => a.min.z - b.min.z)[0]!;
      const middle = (jaw.min.x + jaw.max.x) / 2;
      return !fixed.some(g => g.min.x < middle && g.max.x > middle &&
        Math.abs(g.max.z - jaw.min.z) < 1e-6 && g.min.y <= jaw.min.y && g.max.y >= jaw.max.y);
    });
    expect(arcs.size).toBeGreaterThan(0);
    expect(unsupported()).toEqual([]);
    for (const sweep of arcs.values()) if (sweep.kind === 'travel' && sweep.path) sweep.path[1] *= 2;
    expect(unsupported()).toHaveLength(arcs.size);
  } finally { disposeTree(bank); }
});

it('holds both mooring locks under their slide on every hull that takes a berth', () => {
  for (const key of ALL_HULL_KEYS) {
    const [category, size] = key.split('_');
    const atPort = !isCrusader(category, size) && occupiesDock(category!, size!);
    const hull = buildVessel({ hullCategory: category!, hullSize: size! });
    try {
      const parts = partsOf(hull), fixed = parts.filter(p => !p.mobile).map(p => hullSpan(p));
      const locks = [...hullBearings(hull)].filter(([name]) => name.startsWith('lock-'));
      expect(locks, key).toHaveLength(atPort ? 2 : 0);
      for (const [name, sweep] of locks) {
        const top = parts.filter(p => p.name === name).map(p => hullSpan(p, sweep))
          .sort((a, b) => b.max.y - a.max.y)[0]!;
        const centre = (top.min.z + top.max.z) / 2;
        expect(fixed.some(g => g.min.z < centre && g.max.z > centre &&
          Math.abs(g.min.y - top.max.y) < 1e-6 && g.min.x <= top.min.x && g.max.x >= top.max.x), key).toBe(true);
      }
    } finally { disposeTree(hull); }
  }
}, 30_000);

it('includes a fixed-only cargo attachment and catches a shoe with a short stroke', () => {
  const m = buildVessel({ hullCategory: 'cargo', hullSize: 's', accessories: ['ore_hopper'] });
  try {
    mountHull(m);
    expect(partsOf(m.getObjectByName('equipment')!).length).toBeGreaterThan(0);
    for (const [k, arc] of hullBearings(m)) {
      if (k.startsWith('shoe') && arc.kind === 'travel' && arc.path) arc.path[1] += .005;
    }
    expect(hullFaults(m).join()).toContain('shoe');
  } finally { disposeTree(m); }
}, 30_000);

it('detects an overlong rail, a fin blocked in mid-turn and a gun stop', () => {
  const m = buildVessel({ hullCategory: 'combat', hullSize: 'm' });
  try {
    const pin = [...hullBearings(m)].find(([k]) => k.startsWith('fin-'))![1];
    if (pin.kind === 'turn') {
      pin.pivot[1] += .036;
      expect(() => checkPins(m)).toThrow(/fin-/);
      pin.pivot[1] -= .036;
    }
    mountHull(m);
    const sweeps = hullBearings(m);
    const block = new Atelier(8);
    for (const [k, s] of sweeps) {
      if (k.startsWith('hatch') && s.kind === 'travel' && s.path) s.path[2] *= 3;
      if (k.startsWith('fin') && s.kind === 'turn')
        block.mark('bent-pin', () => block.box(paint.terra, s.pivot, [0.006, 0.006, 0.006]));
      if (k.startsWith('gun') && s.kind === 'turn') {
        const [x, y, z] = s.pivot;
        block.mark('gun-stop', () => block.box(paint.terra, [x + 0.29, y + 0.1, z], [0.014, 0.03, 0.014]));
      }
    }
    m.add(block.finish('faults'));
    const issues = hullFaults(m).join(' ');
    for (const fault of ['hatch', 'bent-pin', 'gun-stop']) expect(issues).toContain(fault);
  } finally { disposeTree(m); }
}, 30_000);
