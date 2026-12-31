/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @verifies docs/BACKLOG.md#O1-92 */
import { expect, it } from 'vitest';
import { Box3, Group, Mesh, OrthographicCamera, type Object3D } from 'three';
import { ALL_HULL_KEYS } from '@atg/shared';
import { hangExtractor } from './ventral';
import type { ColonyCraft } from '../colonyCraft';
import { assignBerths, berthGuests, portBerths } from '../berthPlan';
import { colonyGrid } from './planetRelief';
import { groundCraft } from './groundCraft';
import { BERTH_DECK } from './berths';
import { hull } from '../../testkit/fixtures';
import { disposeTree } from './atelier';
import { navigationAids, shipMarker } from './chartTraffic';
import { PlanCamera } from './orbit';
import { partsOf } from './jointSkin';
import { buildVessel } from './vessels';
import { HullDrive } from './hullDrive';
import { mountHull, hullSpan } from './hullMechanism';

const journey = {
  originX: 0, originY: 1, destX: 0, destY: 5, destBodyId: 'w',
  departedAt: new Date(0).toISOString(), arrivesAt: new Date(100_000).toISOString(),
};

function lit(g: Object3D) {
  let yes = false;
  g.traverse(o => {
    if (!(o instanceof Mesh) || !o.visible || o.name !== 'lamps') return;
    const c = o.geometry.getAttribute('color');
    if (c ? c.array.some((n: number) => n > 0) : o.material.color.r) yes = true;
  });
  return yes;
}

it('extinguishes the live chart ship on loss and keeps its history across a change of detail', () => {
  const s = hull({ hullCategory: 'combat', hullSize: 'm', status: 'transit', mission: journey });
  const m = shipMarker(s, true);
  try {
    const flight = m.pose(s, undefined, 31_000, 1, false);
    expect(flight.thrust).toBeGreaterThan(0);
    expect(lit(m.root)).toBe(true);
    const vane = partsOf(m.root).find(p => p.name.startsWith('fin'))!;
    const position = () => vane.geometry.getAttribute('position').array.slice(vane.first*3, (vane.first+vane.count)*3);
    const first = position();
    m.pose(s, undefined, 32_000, 2, false);
    expect(position()).not.toEqual(first);
    const stopped = { ...s, status: 'stranded' };
    m.pose(stopped, undefined, 35_000, 3, true);
    expect(lit(m.root)).toBe(false);
    const small = shipMarker(s, false, m.engine);
    try {
      expect(small.pose(stopped, undefined, 36_000, 4, true)).toMatchObject({ power: 0, heat: 0 });
      expect(lit(small.root)).toBe(false);
    } finally { disposeTree(small.root); }
  } finally { disposeTree(m.root); }
});

it('includes the full descent of the shoes in the bounds of the working skin', () => {
  const s = hull({ status: 'docked', dockedBodyId: 'home' });
  const m = buildVessel(s);
  try {
    mountHull(m)(new HullDrive().sample(s, 0, 0, false));
    const box = new Box3().setFromObject(m), exact = new Box3().setFromObject(m, true);
    expect(box.min.y).toBeLessThanOrEqual(exact.min.y + 1e-6);
  } finally { disposeTree(m); }
});

function harbour(count: number, field = false) {
  const root = new Group(), lens = new OrthographicCamera(-4, 4, 4, -4, 0.1, 100);
  lens.position.set(0, 3, 5);
  lens.lookAt(0, 0, 0);
  lens.updateMatrixWorld();
  const ports = Array.from({ length: count }, (_, i) => ({ id: 'p' + i, level: 3, open: true, x: i, z: 0 }));
  const berth = groundCraft(root, colonyGrid(3), () => {});
  const docked = ports.flatMap(p => portBerths(p.level).map((size, i) =>
    hull({ id: p.id + '-' + i, hullSize: size, dockedBodyId: 'w', status: 'docked' })));
  const ground = field ? [hull({ id: 'scout', hullCategory: 'personal', hullSize: null, status: 'docked',
    dockedBodyId: 'w', crewCount: 0 })] : [];
  const plan = assignBerths(ports, berthGuests(docked, undefined));
  const read = () => berth.reconcile({ docked, plan, ground } as ColonyCraft, ports, [], []);
  read();
  const group = root.getObjectByName('Craft on the ground')!;
  return { group, docked, read, berth, hear: () => berth.listen(lens, 4, true) };
}

it('stands a full detailed port on its shoes and responds to a fresh hold without rebuilding it', () => {
  const { group, docked, read, berth, hear } = harbour(1);
  try {
    berth.light(1, () => 1, 0, false, 0);
    for (const body of group.children) {
      expect(new Box3().setFromObject(body, true).min.y).toBeCloseTo(BERTH_DECK, 5);
      expect(lit(body)).toBe(true);
    }
    const model = group.children[0]!, part = partsOf(model).find(p => p.name.startsWith('door'))!;
    const corners = () => part.geometry.getAttribute('position').array.slice(3*part.first, 3*(part.first+part.count));
    const a = corners();
    docked[0] = { ...docked[0]!, cargo: { ore: 7 } };
    expect(read()).toBe(false);
    berth.light(1, () => 1, .2, false, 200);
    berth.light(1, () => 1, .7, false, 700);
    expect(group.children[0]).toBe(model);
    expect(corners()).not.toEqual(a);
    expect(hear().some(p => p.clip === 'shutter')).toBe(true);
    const open = corners();
    berth.light(1, () => 1, 1.5, true, 1500);
    expect(corners()).toEqual(open);
    expect(hear().some(p => p.clip === 'shutter')).toBe(false);
    berth.light(1, () => 0, 2, false, 2000);
    expect(hear()).toEqual([]);
  } finally { berth.dispose(); }
});

it('keeps an independent watch on each hull of a joined dock and keeps the apron independent of the dock', () => {
  const { group, docked, read, berth, hear } = harbour(2, true);
  try {
    const lamps = group.children.filter(p => p.name === 'lamps');
    expect(lamps).toHaveLength(2);
    berth.light(1, () => 1, 0, false, 0);
    expect(hear().filter(p => p.power > 0)).toHaveLength(13);
    const before = (lamps[0] as Mesh).geometry.getAttribute('color').array.slice();
    docked[0] = { ...docked[0]!, crewCount: 0 };
    expect(read()).toBe(false);
    berth.light(1, () => 1, .2, false, 200);
    const after = (lamps[0] as Mesh).geometry.getAttribute('color').array;
    expect(after).not.toEqual(before);
    expect(after.some((v: number) => v > 0)).toBe(true);
    expect(hear().some(p => p.id === docked[0]!.id)).toBe(false);
    berth.light(1, () => 0, .3, true, 300);
    expect(hear().map(p => p.id)).toEqual(['scout']);
  } finally { berth.dispose(); }
});

it('hangs the whole Nox reel below the fitted keel only during the served order', () => {
  const order = { id: 'winch', world: 'w', started: 100, due: 600, target: 2, delivered: 1 };
  for (const key of ALL_HULL_KEYS) for (const fine of [true, false]) {
    const [hullCategory, hullSize] = key.split('_');
    const m = buildVessel(hull({ hullCategory, hullSize, upgrades: { cargo: 2 }, accessories: ['harvest_rig'] }), fine);
    try {
      mountHull(m);
      const base = new Box3();
      if (fine) {
        for (const p of partsOf(m)) if (p.name.startsWith('hatch')) base.union(hullSpan(p));
      } else base.setFromObject(m, true);
      const tick = hangExtractor(m, order)!;
      const tool = m.getObjectByName('nox-extractor')!;
      tick(99, 0, false, order);
      expect(tool.visible).toBe(false);
      for (const t of [100, 200, 400, 590]) {
        tick(t, t / 100, false, order);
        expect(tool.visible).toBe(true);
        m.updateMatrixWorld(true);
        const top = new Box3().setFromObject(tool.getObjectByName('mount-metal')!, true).max.y;
        expect(top, key).toBeLessThanOrEqual(base.min.y + 1e-5);
        expect(top, key).toBeGreaterThan(base.min.y - .04);
      }
      tick(600, 6, true, order);
      expect(tool.visible).toBe(false);
    } finally { disposeTree(m); }
  }
}, 30_000);

it('keeps the selection while cutting both the wake and mast on a dead course', () => {
  const s = hull({ status: 'transit', mission: journey });
  const rig = new PlanCamera(), m = shipMarker(s, false);
  rig.resize(390, 844, 5);
  try {
    const active = (ship: typeof s, at: number) => {
      m.tick(rig, at, ship, 0, [], ship.id);
      m.pose(ship, undefined, at, at / 1000, false);
      return ['wake', 'anchor-light'].map(name => m.root.getObjectByName(name)!.visible);
    };
    expect(active(s, 1000)).toEqual([true, false]);
    const dark = { ...s, hull: { ...s.hull, hp: 0 } };
    expect(active(dark, 2000)).toEqual([false, false]);
    expect(active({ ...s, status: 'idle', mission: null }, 3000)).toEqual([false, true]);
    expect(active({ ...dark, status: 'stranded', mission: null }, 4000)).toEqual([false, false]);
    expect(m.root.getObjectByName('reticle')!.visible).toBe(true);
  } finally { disposeTree(m.root); }
});

it('releases the redraw after a passenger stroke held open, without replay or sound', () => {
  const { docked, read, berth, hear } = harbour(1);
  try {
    berth.light(1, () => 1, 0, false, 0);
    docked[0] = { ...docked[0]!, crewCount: docked[0]!.crewCount + 1 };
    read();
    berth.light(1, () => 1, .2, false, 200);
    berth.light(1, () => 1, .7, false, 700);
    expect(berth.changing).toBe(true);
    expect(hear().some(s => s.clip === 'shutter')).toBe(true);
    for (let i = 1; i < 6; i++) berth.light(1, () => 1, i, true, i * 1000);
    expect(hear().some(s => s.clip === 'shutter')).toBe(false);
    expect(berth.changing).toBe(false);
  } finally { berth.dispose(); }
});

it('holds the actual roll of a wreck, leaving the external rescue sign independent', () => {
  const aid = navigationAids([], [], [{ id: 'help', name: 'd', x: 5, y: 1, hullCategory: 'cargo', hullSize: 's' }], []);
  try {
    const dead = aid.getObjectByName('wreck-help')!;
    const start = dead.quaternion.clone();
    aid.animate(37, false);
    const here = dead.quaternion.clone();
    expect(start.equals(here)).toBe(false);
    aid.animate(0, true);
    expect(dead.quaternion.equals(here)).toBe(true);
    expect(dead.getObjectByName('lamps')!.visible).toBe(false);
    expect(aid.getObjectByName('receiver-help')?.visible).toBe(true);
  } finally { disposeTree(aid); }
});
