/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
import { BUILDING_LEVELS, WORKS_SHARES } from '@atg/shared';
import { Box3, Group, Mesh, MeshBasicMaterial, Sprite, type Object3D } from 'three';
import { expect, it } from 'vitest';
import { specimen } from '../../../studies/yard/specimen';
import type { PlanetBuilding, PlanetDetail, ShipView } from '../../api';
import { assignBerths, berthGuests, standingPorts } from '../berthPlan';
import type { ColonyCraft } from '../colonyCraft';
import { BuildingDrive } from './architecture/buildingDrive';
import { flightKeys, type FlightReading } from './architecture/flightService';
import { machineSweeps } from './architecture/motionPlan';
import { disposeTree } from './atelier';
import { BERTH_DECK, berthSpots } from './berths';
import { groundCraft, hullScale } from './groundCraft';
import { partsOf } from './jointSkin';
import { colonyGrid } from './planetRelief';
import { writes } from './plantCost';
import { machine, placed } from './productionCases';
import { siteLamps } from './sky/siteLamps';
import { utilitySignals } from './surfaceSignals';
import { dockVisit } from './worksite/dockVisit';
import { houseX } from './worksite/mount';
import { equipped, progressOf, readWorksite, siteSignature } from './worksite/site';

function bearings(model: Object3D) {
  const values = new Map<string, number>();
  for (const p of partsOf(model)) if (p.mobile) {
    const xyz = p.geometry.getAttribute('position').array;
    let value = values.get(p.name) ?? 0;
    for (let k = p.first * 3; k < (p.first + p.count) * 3; k++) value += (1 + k % 113) * xyz[k]!;
    values.set(p.name,value);
  }
  const rotor = model.getObjectByName('pivot');
  if (rotor) values.set('pivot',rotor.rotation.y);
  return values;
}

function lit(model: Object3D) {
  const bulbs: number[] = [];
  model.traverse(o => {
    if (o instanceof Mesh && o.material instanceof MeshBasicMaterial && o.name === 'lamps')
      bulbs.push(o.material.color.r);
    if (o instanceof Sprite) bulbs.push(Number(o.visible) * o.material.opacity);
  });
  return bulbs;
}

function reading(model: Object3D, pattern: RegExp) {
  let total = 0, count = 0;
  model.traverse(o => {
    if (!(o instanceof Mesh) || o.name !== 'lamps') return;
    const c = o.geometry.getAttribute('color');
    for (const p of partsOf(o)) if (pattern.test(p.name)) {
      count++;
      for (let i = p.first; i < p.first + p.count; i++) total += c.getX(i) + c.getY(i) + c.getZ(i);
    }
  });
  expect(count, String(pattern)).toBeGreaterThan(0);
  return total;
}

it.each(flightKeys)('drives every %s joint on both mounts and locks the same bearing on both', async key => {
  for (const level of BUILDING_LEVELS) {
    const b = specimen(key, 'temperate', null, level, 1).building, clock = new BuildingDrive(0);
    const plot = placed(b), front = await machine(b), base = front.group.children[0]!;
    const drive = utilitySignals(plot,b,true), lights = siteLamps(plot), mounts = [plot,base];
    const full = { load: 1, occupied: key === 'spaceport' ? (1 << (2*level))-1 : 0, grade: level };
    const step = (at: number, flight: FlightReading = full, held = false) => {
      clock.sample(at, flight.load, held, b, flight);
      const time = clock.seconds;
      drive(at,undefined,held,clock.activity,clock);
      lights(1,clock.activity);
      front.tick(at,clock.activity,held,undefined,clock.sample(at, flight.load, held, b, flight));
      expect(clock.seconds).toBe(time);
      return mounts.map(bearings);
    };
    try {
      const start = step(0), running = step(1.13);
      for (const [i, mount] of mounts.entries()) {
        expect(lit(mount).length).toBeGreaterThan(0);
        expect(lit(mount).every(n => n > 0)).toBe(true);
        expect(start[i]!.size).toBe(machineSweeps(mount)!.size + Number(!!mount.getObjectByName('pivot')));
        for (const [name,n] of running[i]!) if (!name.endsWith('/worker'))
          expect(n, key + ' L' + level + ' ' + name).not.toBeCloseTo(start[i]!.get(name)!,6);
        expect(reading(mount,/\/order-\d/)).toBe(0);
      }
      clock.still = true;
      expect(step(2,{ ...full, article: .48 })).toEqual(running);
      for (const m of mounts) {
        expect(reading(m,/\/order-1/)).toBeGreaterThan(0);
        expect(reading(m,/\/order-3/)).toBe(0);
      }
      const seals = [writes(plot), writes(front.group)];
      expect(step(3,{ ...full, article: .48 })).toEqual(running);
      expect([writes(plot), writes(front.group)]).toEqual(seals);
      clock.still = false;
      expect(step(4,full,true)).toEqual(running);
      const off = { ...full, load: 0, grade: 0, stop: 'crew' as const };
      const last = step(5,off,true);
      for (const [i, m] of mounts.entries()) {
        expect(lit(m).every(n => n === 0)).toBe(true);
        for (const [name,n] of last[i]!) {
          if (name.endsWith('/worker')) expect(n).not.toBe(running[i]!.get(name));
          else expect(n,name).toBe(running[i]!.get(name));
        }
      }
      const locked = [writes(plot), writes(front.group)];
      expect(step(6,off)).toEqual(last);
      expect([writes(plot),writes(front.group)]).toEqual(locked);
      expect(step(7)).toEqual(running);
      expect(step(7.21)).not.toEqual(running);
    } finally { disposeTree(plot); front.dispose(); }
  }
}, 30_000);

it.each(['spaceport','probe_pad'] as const)('locks each unused head of the %s with its own indicator', async key => {
  const b = specimen(key,'temperate',null,3,1).building, clock = new BuildingDrive(0);
  const plot = placed(b), front = await machine(b), drive = utilitySignals(plot,b,true);
  const frontGroup = front.group.children[0]!;
  const step = (at: number, ready: boolean) => {
    clock.sample(at,1,false,b,{ grade: ready ? 3 : 1, occupied: ready ? 63 : 1, load: 1 });
    drive(at,undefined,false,1,clock);
    front.tick(at,1,false,undefined,clock);
  };
  const names = key === 'spaceport'
    ? [['bridge-2','bridge-5','smallArm-1'],['mediumGates/head-2','largeGates/head-5','smallGates/head-1']]
    : [['probeOptics','anchor-1'],['lensRail/lens','tankLock/jaw-1']];
  try {
    step(0,true);
    step(1,true);
    for (const [i,m] of [plot,frontGroup].entries()) {
      if (i) { step(4,true); step(5,true); }
      const before = bearings(m), lock = names[i]!;
      const bulb = (n: string) => reading(m, new RegExp('^' + (n === 'anchor-1' ? 'anchorPost' : n) + '$'));
      for (const n of lock) expect(bulb(n)).toBeGreaterThan(0);
      step(i ? 6 : 2,false);
      step(i ? 6.75 : 3,false);
      for (const n of lock) {
        expect(bearings(m).get(n),n).toBe(before.get(n));
        expect(bulb(n),n).toBe(0);
      }
      const live = key === 'spaceport' ? (i ? 'smallGates/head-0' : 'smallArm-0') : (i ? 'hinges/panel-1' : 'wing-0');
      expect(bearings(m).get(live)).not.toBe(before.get(live));
      expect(bulb(live)).toBeGreaterThan(0);
    }
  } finally { disposeTree(plot); front.dispose(); }
});

it.each(flightKeys)('fits the %s at the real stage and retains its last level while a refit waits', key => {
  const b = specimen(key,'temperate',null,1,1).building;
  const world = { tiles: 4, population: 30, popCap: 50, buildings: [b] } as PlanetDetail;
  const site = (share: number, goal?: number) => readWorksite(world, { ...b, status: 'constructing', upgradeTo: goal,
    works: { id: 'W', kind: goal ? 'level' : 'build', asOf: new Date(0).toISOString(), state: 'waiting',
      doneMs: share * 1e4, totalMs: 1e4, prepaid: false, price: {}, taken: {}, perDay: {},
      waitingFor: ['ore'], stop: null, endsAt: null, returns: {} },
  }, 3600);
  expect(equipped(site(WORKS_SHARES.structure),0)).toBe(false);
  expect(equipped(site(WORKS_SHARES.semi),0)).toBe(true);
  for (const stage of [0,.45,.75]) {
    const reading = site(stage,2);
    expect(progressOf(reading,1e9)).toMatchObject({ share: stage, goal: 2, turnsAt: null });
    expect(equipped(reading,1e9)).toBe(true);
    expect(reading.load).toBe(0);
    expect(reading.works).toBe(0);
    expect(reading.building.level).toBe(1);
    expect(siteSignature(reading)).not.toEqual(siteSignature(readWorksite(world,{...b,level:2},1)));
  }
});

function portFixture() {
  const b = specimen('spaceport','temperate',null,3,1).building, other = { ...b,id:'other' };
  const buildings = [b,other], ports = standingPorts(buildings);
  const docked = Array.from({length: 7}, (_,i) => ({ id: 'my-' + i, hullCategory: 'cargo', hullSize: 's' })) as ShipView[];
  const guests = berthGuests(docked, { visitors: 1, occupied: { s: 7, m: 0, l: 1 } } as PlanetDetail['docks']);
  const plan = assignBerths(ports,guests,assignBerths([{ id: b.id, level: b.level, open: true }],guests));
  const world = { tiles: 4, buildings, population: 30, popCap: 50 } as PlanetDetail;
  const craft = { ports, plan, docked, ground: [{ ...docked[0], id:'ground' }] } as ColonyCraft;
  return { b, other, site: readWorksite(world,b,1,undefined,craft), craft };
}

it('opens only the selected six berths, keeps covers anonymous and returns every hull on departure', () => {
  const { b, site, craft } = portFixture(), root = new Group();
  const visit = dockVisit(root,() => {});
  try {
    expect(visit.read(site)).toBe(true);
    expect(visit.read(site)).toBe(false);
    expect(site.flight?.occupied).toBe(63);
    const group = root.getObjectByName('Craft on the ground')!;
    expect(group.children).toHaveLength(6);
    expect(group.parent!.position.toArray()).toEqual([houseX,.061,0]);
    expect(group.children.filter(s => s.name === 'Visiting hull')).toHaveLength(1);
    expect(group.getObjectByName('Aprons')).toBeUndefined();
    root.updateMatrixWorld(true);
    const spots = berthSpots(b.level);
    for (const [i, hull] of group.children.entries()) {
      const guest = craft.plan.berths.filter(s => s.portId === b.id)[i]!.guest!;
      expect(hull.position.x).toBe(spots[i]!.x);
      expect(hull.position.z).toBe(spots[i]!.z);
      expect(hull.scale.x).toBe(hullScale(spots.find(s => s.size === guest.size)!.radius));
      const bounds = new Box3().setFromObject(hull);
      expect(bounds.min.y).toBeCloseTo(BERTH_DECK + .061,4);
      expect(hull.name === 'Visiting hull').toBe(guest.visitor);
    }
    visit.light(1,1);
    expect(lit(group).some(n => n > 0)).toBe(true);
    visit.light(1,0);
    expect(lit(group).every(n => n === 0)).toBe(true);
    expect(visit.read({ ...site,craft: undefined })).toBe(true);
    expect(group.parent).toBeNull();
    expect(root.getObjectByName('Craft on the ground')).toBeUndefined();
  } finally { disposeTree(root); }
});

it('also switches off the low-detail hulls of a busy colony at the correct port', () => {
  const { b, other, craft } = portFixture(), root = new Group(), ships = groundCraft(root,colonyGrid(4),() => {});
  try {
    ships.reconcile({ ...craft, ground: [] },[b,other].map((p,i) => ({ id:p.id, x:3*i, z:0, level:p.level })),[],[]);
    const bodies = root.getObjectByName('Craft on the ground')!;
    const lamps = bodies.children.filter(o => o.name === 'lamps');
    expect(ships.moored()).toHaveLength(7);
    expect(lamps).toHaveLength(2);
    for (const port of [b,other]) {
      ships.light(1,id => id === port.id ? 0 : 1);
      for (const m of lamps) {
        const bounds = new Box3().setFromObject(m);
        const here = bounds.max.x < 1;
        expect(here || bounds.min.x > 2).toBe(true);
        expect(lit(m)[0]! > 0).toBe(here ? port.id !== b.id : port.id === b.id);
      }
    }
  } finally { ships.dispose(); disposeTree(root); }
});
