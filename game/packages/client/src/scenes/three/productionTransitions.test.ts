/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import { expect, it } from 'vitest';
import { Mesh, type Object3D } from 'three';
import { GENERIC_MINE, WORKS_SHARES } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail, WorkReading } from '../../api';
import { BuildingDrive } from './architecture/buildingDrive';
import { specimen } from '../../../studies/yard/specimen';
import { isStore, StoreStroke } from './architecture/stockReadings';
import { machineMotion } from './architecture/motionPlan';
import { disposeTree } from './atelier';
import { buildStructure, surveyed } from './colonyModels';
import { cropsOf } from './crops';
import { partsOf } from './jointSkin';
import { machine, placed, productionCases, titleOf } from './productionCases';
import { monitorMix } from './worksite/microphone';
import { dockMachine } from './worksite/mount';
import { equipped, progressOf, readWorksite, siteSignature } from './worksite/site';
import { WorkLens } from './worksite/workLens';

const planet = { id: 'W', population: 350, climate: 'temperate' } as PlanetDetail;
const date = (ms: number) => new Date(ms).toISOString();
const cases = productionCases(3);
const pit = cases.find(b => b.recipe === 'extract:ore')!;
const plants = [pit, cases.find(b => b.recipe === 'extract:hydrogen')!,
  cases.find(b => b.recipe === GENERIC_MINE.recipe)!, cases.at(-1)!];

const services = (level: number) => (['residential', 'depot', 'warehouse'] as const)
  .map(k => specimen(k, 'temperate', null, level, 1).building);

it.each([1, 3600])('keeps production separate from workers across the construction and demolition edges at ×%i', scale => {
  const start = 2_000_000_000_000, length = 86_400_000 / scale;
  const lens = new WorkLens(.92,.73);
  for (const active of [...plants, ...[1, 2, 3].flatMap(services)]) for (const status of ['constructing','demolishing'] as const) {
    const b = { ...active, status, startedAt: date(start), completesAt: date(start + length) };
    const site = readWorksite(planet, b, scale), motor = new BuildingDrive(1/12);
    if (isStore(active.key)) {
      motor.store = new StoreStroke();
      motor.store.read({ solid: .3, liquid: .15, gas: .1, items: .4 }, true,
        { kind: active.key === 'depot' ? 'solid' : 'items', sign: 1 });
    }
    for (const t of [0,1]) motor.sample(t,1,false,active);
    expect(motor.activity).toBe(1);
    expect(site.works).toBe(1);
    expect(site.load).toBe(0);
    for (const t of [1,2]) motor.sample(t,site.load,false,b);
    expect(motor.activity).toBe(0);
    const sources = monitorMix(site,lens,start,motor).points.filter(v => v.power > 0);
    expect(sources.map(v => v.clip)).toEqual(['building']);
    for (const edge of Object.values(WORKS_SHARES)) {
      const at = start + length * (status === 'constructing' ? edge : 1 - edge);
      expect(progressOf(site,at-1).stage).not.toBe(progressOf(site,at+1).stage);
      for (const t of [at-1,at+1]) {
        const { stage, goal } = progressOf(site,t);
        expect(equipped(site,t)).toBe(stage === 'semi');
        const plot = buildStructure(b.key,b.level,'hot',status,b.recipe,{ stage,goal },cropsOf(b));
        try { expect(machineMotion(plot)).toBeUndefined(); }
        finally { disposeTree(plot); }
      }
    }
  }
}, 15000);

it('leaves dry pipework on all plans and keeps the standing plant locked through a suspended upgrade', () => {
  for (const level of [1,2,3]) for (const b of [...productionCases(level), ...services(level)]) {
    const plan = surveyed(b.key,level,b.recipe,cropsOf(b));
    expect(plan.pieces.some(s => s.piece.lit || s.piece.named === 'detail'),titleOf(b)).toBe(false);
  }
  const start = 2_000_000_000_000;
  const works: WorkReading = {
    id: 'rise', kind: 'level', state: 'suspended', doneMs: 2000, totalMs: 10000, asOf: date(start),
    prepaid: false, price: {}, taken: {}, perDay: {}, returns: {}, stop: null, waitingFor: [], endsAt: null,
  };
  for (const active of [...plants, ...services(2)].filter(p => p.recipe !== GENERIC_MINE.recipe)) {
    const b: PlanetBuilding = { ...active, level: 2, lines: active.lines?.slice(0,2),
      status: 'constructing', upgradeTo: 3, works };
    const held = readWorksite(planet,b,1);
    expect(held.load).toBe(0);
    expect(held.works).toBe(0);
    expect(progressOf(held,start+8000).stage).toBe('grounds');
    expect(equipped(held,start)).toBe(true);
    const live = readWorksite(planet,{ ...b, works: { ...works, state: 'running' } },1);
    expect(live.works).toBe(1);
    expect(live.load).toBe(0);
    expect(siteSignature(live)).toBe(siteSignature(held));
    expect(progressOf(live,start+5000).stage).toBe('semi');
  }
}, 20000);

it('docks mid-lift at the same displacement on both cables and releases every mesh after a visit', async () => {
  const drive = new BuildingDrive(0), plot = placed(pit);
  const height = (model: Object3D) => {
    const rope = partsOf(model).find(p => p.name === 'winch/fall')!;
    const attr = rope.geometry.getAttribute('position');
    let y = Infinity;
    for (let j = rope.first; j < rope.first+rope.count; j++) y = Math.min(y,attr.getY(j));
    return y;
  };
  try {
    for (const t of [0,1,2,3]) drive.sample(t,1,false,pit);
    for (let i = 0; i < 6; i++) {
      const actor = await machine(pit,1000+i), berth = dockMachine(actor);
      const live = new Set<Mesh>();
      berth.traverse(o => {
        if (!(o instanceof Mesh)) return;
        live.add(o);
        o.geometry.addEventListener('dispose',() => live.delete(o));
      });
      try {
        expect(live.size).toBeGreaterThan(0);
        const t = 3 + .28*i;
        const frame = drive.sample(t,1,false,pit);
        machineMotion(plot)!(frame,0,false);
        actor.tick(0,1,false,undefined,drive.sample(t,1,false,pit));
        expect(height(plot)).toBeGreaterThan(.302);
        expect(height(plot)).toBeLessThan(.522);
        // The loading gallery in section is higher than the outside belt.
        expect(height(berth) - .446).toBeCloseTo(height(plot) - .302, 6);
      } finally { actor.dispose(); }
      expect(live.size).toBe(0);
    }
  } finally { disposeTree(plot); }
});

it('integrates equal running and braking travel for each food at different frame rates', () => {
  const b = plants.at(-1)!;
  const replacement = { ...b, lines: b.lines!.map((l,i) => ({...l, on: i !== 1})) };
  const cycles = (hz: number) => {
    const drive = new BuildingDrive(3/12);
    for (let i = 0; i <= 2*hz; i++) drive.sample(i/hz,.84,false,b);
    for (let i = 0; i <= 2*hz; i++) drive.sample(2+i/hz,.42,false,replacement);
    const before = b.lines!.map(l => drive.lines![l.recipe]!.seconds);
    drive.suspend();
    drive.sample(20_000,.42,false,replacement);
    expect(b.lines!.map(l => drive.lines![l.recipe]!.seconds)).toEqual(before);
    return before;
  };
  const reference = cycles(120);
  for (const hz of [7,24,35,60])
    cycles(hz).forEach((distance,i) => expect(distance).toBeCloseTo(reference[i]!,10));
});
