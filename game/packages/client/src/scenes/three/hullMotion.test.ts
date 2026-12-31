/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @verifies docs/BACKLOG.md#O1-92 */
import { describe, expect, it } from 'vitest';
import { ALL_HULL_KEYS } from '@atg/shared';
import { Box3, Group, Mesh, Sprite } from 'three';
import { hull } from '../../testkit/fixtures';
import { buildVessel } from './vessels';
import { disposeTree } from './atelier';
import { partsOf } from './jointSkin';
import { HullDrive } from './hullDrive';
import { mountHull, hullBearings } from './hullMechanism';

const flight = {
  originX: 0, originY: 1, destX: 0, destY: 5, destBodyId: 'w',
  departedAt: new Date(0).toISOString(), arrivesAt: new Date(100_000).toISOString(),
};
function lampLight(g: Group) {
  let sum = 0;
  g.traverse(o => {
    if (!(o instanceof Mesh) || !o.visible || o.name !== 'lamps') return;
    const c = o.geometry.getAttribute('color');
    if (!c) sum += o.material.color.r;
    else for (const n of c.array) sum += n;
  });
  return sum;
}

describe('H01–H10 on their actual hardpoints', () => {
  for (const key of [...ALL_HULL_KEYS, 'personal']) it(key + ' moves the working skin and holds it on the next reading', () => {
    const [cat, size] = key.split('_');
    const s = hull({ id: key, hullCategory: cat, hullSize: size ?? null, status: 'transit', mission: flight });
    const m = buildVessel(s, true, true);
    try {
      const drive = new HullDrive(), paint = mountHull(m);
      const names = [...hullBearings(m).keys()];
      const count = (stem: string) => names.filter(k => k.startsWith(stem)).length;
      expect(count('shoe')).toBe(key === 'combat_l' ? 0 : 3);
      expect(count('hatch')).toBe(key === 'combat_l' ? 0 : 2);
      expect(count('lock')).toBe(['personal', 'combat_s', 'combat_l'].includes(key) ? 0 : 2);
      expect(count('fin')).toBeGreaterThanOrEqual(7);
      expect(count('gun')).toBe(key === 'combat_l' ? 19 : key === 'combat_m' ? 2 : 0);
      if (cat === 'civil' || key === 'combat_m' || key === 'combat_l') expect(count('mast')).toBeGreaterThan(0);
      if (key === 'cargo_l') expect(count('jib')).toBe(6);
      if (key === 'cargo_s') expect(count('door')).toBe(2);
      if (key === 'combat_l') expect(count('clamp')).toBe(18);
      const p = partsOf(m);
      expect(p.filter(part => part.name === 'window').length || key === 'personal').toBeTruthy();
      const f = p.find(part => part.name.startsWith('fin'))!;
      const xyz = f.geometry.getAttribute('position').array;
      const coords = () => xyz.slice(3 * f.first, 3 * (f.first + f.count));
      paint(drive.sample(s, 30_000, 1, false));
      const a = coords(), peak = lampLight(m);
      expect(peak).toBeGreaterThan(0);
      paint(drive.sample(s, 31_000, 2, false));
      const b = coords();
      expect(a).not.toEqual(b);
      paint(drive.sample(s, 32_000, 3, true));
      expect(coords()).toEqual(b);
      paint(drive.sample({ ...s, status: 'stranded' }, 33_000, 4, false));
      expect(lampLight(m)).toBe(0);
      paint(drive.sample({ ...s, status: 'derelict' }, 34_000, 5, false));
      expect(coords()).toEqual(b);
    } finally { disposeTree(m); }
  });

  it.each([...ALL_HULL_KEYS.filter(k => k !== 'combat_l'), 'personal'])('retracts %s to the sleeves and lands on three level feet', key => {
    const [hullCategory, hullSize] = key.split('_');
    const ship = hull({ hullCategory, hullSize: hullSize ?? null, upgrades: { cargo: 2 } });
    const m = buildVessel(ship);
    try {
      const paint = mountHull(m), pieces = partsOf(m);
      const frame = new HullDrive().sample(ship, 0, 0, false);
      const read = (name: string) => {
        const box = new Box3();
        for (const { name: k, geometry, first, count } of pieces) if (k === name)
          box.union(new Box3().setFromArray(geometry.getAttribute('position').array.subarray(3*first, 3*(first+count))));
        return box;
      };
      const names = [...hullBearings(m).keys()];
      const feet = names.filter(k => k.startsWith('shoe'));
      const rods = names.filter(k => k.startsWith('jack'));
      expect(feet).toHaveLength(3);
      const base = rods.map(k => read(k).max.y);
      for (let i = 0; i <= 8; i++) {
        paint({ ...frame, gear: i / 8 });
        for (const [j, k] of feet.entries()) {
          const shoe = read(k), ram = read(rods[j]!);
          expect(ram.max.y).toBeCloseTo(base[j]!, 5);
          expect(ram.min.y).toBeCloseTo(shoe.max.y, 5);
          if (i === 0) expect(ram.max.y - ram.min.y).toBeLessThan(.045);
          if (i === 8) expect(shoe.min.y).toBeCloseTo(new Box3().setFromObject(m, true).min.y, 5);
        }
      }
      if (hullCategory === 'civil' || hullCategory === 'personal')
        expect(Math.min(...base)).toBeGreaterThan(-.65);
    } finally { disposeTree(m); }
  });

  it('keeps OBS, guns, gyro and beacon at the fitted seats', () => {
    const s = hull({ hullCategory: 'combat', hullSize: 'm', accessories: ['gyro_stabilizers', 'beacon_transponder'],
      upgrades: { weapon: 3, obs: 3 } });
    const m = buildVessel(s, true, true);
    try {
      const parts = partsOf(m.getObjectByName('equipment')!);
      for (const name of ['bank', 'radar', 'gyro'])
        expect(parts.some(p => p.mobile && p.name.startsWith(name)), name).toBe(true);
      const lamp = parts.find(p => p.name === 'beacon')!;
      const light = () => lamp.geometry.getAttribute('color').getX(lamp.first);
      const run = mountHull(m), d = new HullDrive();
      run(d.sample(s, 0, 0, false));
      expect(light()).toBe(0);
      run(d.sample({ ...s, transponderOn: true }, 50, 0.05, false));
      expect(light()).toBeGreaterThan(0);
    } finally { disposeTree(m); }
  });
});

it('reserves the full thermal clearance at the berth while the bell is dark', () => {
  const s = hull({ hullCategory: 'cargo', hullSize: 's', status: 'transit', mission: flight, crewCount: 1 });
  const v = buildVessel(s);
  try {
    const lights = v.children.filter((o): o is Sprite => o instanceof Sprite && o.name === 'radiance');
    expect(lights).toHaveLength(3);
    const stern = () => new Box3().setFromObject(v, true).min.x;
    const edge = stern();
    expect(lights.every(o => !o.visible)).toBe(true);
    for (const o of lights) expect(o.position.x - o.scale.x / 2).toBeGreaterThanOrEqual(edge - 1e-5);
    const d = new HullDrive(), paint = mountHull(v);
    paint(d.sample(s, 30_000, 0, false));
    expect(lights.every(o => o.visible && o.material.opacity > 0)).toBe(true);
    paint(d.sample({ ...s, status: 'docked', mission: null }, 100_100, .1, false));
    expect(lights.every(o => o.visible)).toBe(true);
    paint(d.sample({ ...s, status: 'docked', mission: null }, 105_000, 5, false));
    expect(lights.every(o => !o.visible && !o.material.opacity)).toBe(true);
    expect(stern()).toBeCloseTo(edge, 5);
  } finally { disposeTree(v); }
});

describe('H11–H13 in flight and storage', () => {
  for (const level of [1, 2, 3]) it('gates the wings and actual bell at level ' + level, () => {
    const ship = hull({ hullCategory: 'probe', hullSize: null, probeLevel: level, crewCount: 0 });
    for (const fine of [true, false]) {
      const v = buildVessel(ship, fine, true);
      try {
        const d = new HullDrive(), run = mountHull(v), bell = v.getObjectByName('plume')!;
        expect(bell).toBeDefined();
        run(d.sample({ ...ship, status: 'transit', mission: flight }, 30_000, 0, false));
        expect(bell.children.some(c => c.visible && c.parent?.visible)).toBe(true);
        run(d.sample(ship, 75_000, 1, false));
        const wing = v.getObjectByName('sun-drive'), arm = v.getObjectByName('boom-shoulder');
        const angle = wing?.rotation.z;
        if (fine && level === 3) expect(arm!.rotation.z).toBe(0);
        run(d.sample(ship, 76_000, 2, false));
        if (fine) expect(wing!.rotation.z).not.toBe(angle);
        const pose = wing?.rotation.z;
        run(d.sample({ ...ship, status: 'stranded' }, 77_000, 3, false));
        expect(wing?.rotation.z).toBe(pose);
        expect(lampLight(v)).toBe(0);
        expect(bell.children.some(c => c.visible && c.parent?.visible)).toBe(false);
      } finally { disposeTree(v); }
    }
  });
});

it('keeps the grips and upgrades on a small picture without running the fine bearings', () => {
  for (const key of ALL_HULL_KEYS) {
    const [hullCategory, hullSize] = key.split('_');
    const m = buildVessel(hull({ hullCategory, hullSize, upgrades: { weapon: 3, obs: 2 },
      accessories: ['gyro_stabilizers'] }), false, true);
    try {
      expect(m.getObjectByName('equipment')).toBeDefined();
      expect(hullBearings(m).size, key).toBe(0);
    } finally { disposeTree(m); }
  }
});

it('runs two independent drums, holds on Reduce, keeps the attained angles at either stop', () => {
  const s = hull({ hullSize: 'l', status: 'idle', harvestRig: true, claimRig: true,
    accessories: ['harvest_rig', 'claim_rig'] });
  const m = buildVessel(s);
  try {
    const drive = new HullDrive(), paint = mountHull(m);
    const drums = (key: string) => partsOf(m).filter(p => p.name.startsWith(key + '-'));
    const read = (key: string) => drums(key).map(({ geometry, first, count }) =>
      geometry.getAttribute('position').array.slice(3*first, 3*(first+count)));
    expect(drums('collector').length).toBeGreaterThan(0);
    expect(drums('claim').length).toBeGreaterThan(0);
    paint(drive.sample(s, 0, 0, false));
    const a = read('collector'), b = read('claim');
    paint(drive.sample(s, 500, .5, false));
    expect(read('collector')).toEqual(a);
    expect(read('claim')).toEqual(b);
    const star = { ...s, harvestingStarId: 'sun' };
    paint(drive.sample(star, 1000, 1, false));
    const c = read('collector');
    expect(c).not.toEqual(a);
    expect(read('claim')).toEqual(b);
    const wreck = { ...s, claimingTargetId: 'mark', claimsAt: new Date(2500).toISOString() };
    paint(drive.sample(wreck, 1500, 1.5, false));
    const d = read('claim');
    expect(d).not.toEqual(b);
    expect(read('collector')).toEqual(c);
    paint(drive.sample(wreck, 2000, 2, true));
    expect(read('claim')).toEqual(d);
    paint(drive.sample(wreck, 2500, 2.5, false));
    expect(read('claim')).toEqual(d);
    expect(read('collector')).toEqual(c);
  } finally { disposeTree(m); }
});
