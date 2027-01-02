/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.161 | docs/MANUAL_PLAN.md §10.138 */
/** @verifies docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.161 | docs/MANUAL_PLAN.md §10.138 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.138, 14.157 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/AUDIO_PLAN.md §14 | docs/MANUAL_PLAN.md §10.134 */
/** @verifies docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.138, 14.157 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/AUDIO_PLAN.md §14 */
/** @verifies docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/DAT.md §14.142 */
/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/** @verifies docs/BACKLOG.md#O1-43 | docs/OVERHAUL.md §O1.43 | docs/ASSET_PIPELINE.md §10.10 | docs/ANIMATION.md §9 | docs/DAT.md §14.44 | docs/MANUAL_PLAN.md §10.44 */
import { describe, it, expect, vi } from 'vitest';
import * as T from 'three';
import { BUILDINGS } from '@atg/shared';
import { specimen } from '../../../../studies/yard/specimen';
import { mechanismFor, mechanisms, equipped, productionMotion, houseSignature, siteSignature, type Mechanism } from './site';
import { equipment } from './equipment';
import { machineDrive, deckY, dockMachine, equipmentBounds, machineTop, rigX, yardWidth } from './mount';
import { serviceYard } from './serviceYard';
import { WorkLens } from './workLens';
import { disposeTree } from '../atelier';
import { siteStores } from '../works/stores';

describe('The selected site controls the inspection table', () => {
  it('covers every commissioned design and only the permitted gas wells', () => {
    expect(Object.keys(mechanisms).sort()).toEqual(Object.keys(BUILDINGS).sort());
    const found = new Set<Mechanism>(Object.values(mechanisms));
    for (const recipe of ['extract:oxygen', 'extract:hydrogen', 'extract:deuterium']) {
      const gas = mechanismFor({ key: 'mine', recipe });
      expect(gas).toBe('ionWell');
      found.add(gas);
    }
    for (const recipe of ['extract:ore', 'extract:hydrogen2', 'fabricate:hydrogen', null]) {
      expect(mechanismFor({ key: 'mine', recipe })).toBe('pitHoist');
    }
    const separator = mechanismFor({ key: 'mine', recipe: 'generic_mine' });
    expect(separator).toBe('traceSeparator');
    found.add(separator);
    expect(new Set(Object.keys(equipment))).toEqual(found);
  });
  it('keeps the active camera while throughput changes and stops a broken or dismantled line', () => {
    const site = specimen('mine', 'hot', 'extract:iron', 3, 1),
      b = site.building;
    const damage = {
      revision: 1,
      hp: 3,
      maxHp: 12,
      abandoned: false,
      repairDueAt: null,
      repairOre: 4,
      incidentAt: 0,
    };
    for (const n of [-1, 0, Infinity, NaN]) expect(productionMotion(b, n)).toBe(0);
    expect(productionMotion(b, 2)).toBe(1);
    expect(productionMotion({ ...b, condition: damage }, 0.55)).toBe(0.55);
    for (const patch of [{ abandoned: true }, { repairDueAt: 0 }, { hp: 0 }]) {
      expect(productionMotion({ ...b, condition: { ...damage, ...patch } }, 1)).toBe(0);
    }
    for (const status of ['constructing', 'demolishing', 'retooling'] as const)
      expect(productionMotion({ ...b, status }, 1)).toBe(0);
    // The camera, the yard and the machine stay through the whole life of a building.
    const now = Date.now(), works = { startedAt: new Date(now - 4e6).toISOString(), completesAt: new Date(now + 6e6).toISOString() };
    for (const patch of [
      { load: 0.05 }, { load: 0 },
      { building: { ...b, status: 'constructing' as const, upgradeTo: 2, ...works } },
      { building: { ...b, condition: damage } },
    ]) expect(siteSignature({ ...site, ...patch })).toEqual(siteSignature(site));
    for (const patch of [{ building: { ...b, level: 2 } }, { orbital: true }, { building: { ...b, recipe: 'extract:oxygen' } }])
      expect(siteSignature({ ...site, ...patch })).not.toEqual(siteSignature(site));
    // The building alone changes on its plot.
    expect(houseSignature({ ...site, load: 0.05 }, now)).toEqual(houseSignature(site, now));
    const seen = new Set([site, { ...site, load: 0 }, { ...site, building: { ...b, level: 2 } }, { ...site, building: { ...b, condition: damage } }].map((s) => houseSignature(s, now)));
    const open = { ...site, load: 0, building: { ...b, status: 'constructing' as const, upgradeTo: null, ...works } };
    for (const at of [now - 3.9e6, now, now + 4e6]) seen.add(houseSignature(open, at));
    expect(seen.size).toBe(6);
  });
  it('stores the materials on the yard until the machine arrives, and never on a yard that has it', () => {
    const site = specimen('waterworks', 'temperate', 'x', 1, 0), now = Date.now(), H = 36e5;
    const at = (share: number, patch: object) => equipped({ ...site, building: { ...site.building, startedAt: new Date(now - share * H).toISOString(), completesAt: new Date(now + (1 - share) * H).toISOString(), ...patch } }, now);
    const first = { status: 'constructing' as const, upgradeTo: null }, down = { status: 'demolishing' as const };
    expect([0.1, 0.4, 0.7].map((s) => at(s, first))).toEqual([false, false, true]);
    expect([0.1, 0.5, 0.9].map((s) => at(s, down))).toEqual([true, false, false]);
    for (const s of [0.1, 0.4, 0.7]) expect(at(s, { ...first, upgradeTo: 2 })).toBe(true);
    expect(equipped(site, now)).toBe(true);
    const stores = siteStores('temperate'), box = new T.Box3().setFromObject(stores, true);
    expect(stores.children.length).toBeLessThanOrEqual(7);
    expect(box.min.y).toBeGreaterThanOrEqual(-0.001);
    expect(box.max.z, 'the crew has the front').toBeLessThan(0.27);
    expect(Math.max(box.max.x, -box.min.x, -box.min.z)).toBeLessThan(0.44);
    disposeTree(stores);
  });
  it('frames the yard by its machine while that machine is still in its crates', async () => {
    const actor = (await equipment.airChamber())(3), berth = dockMachine(actor), top = machineTop(berth);
    berth.visible = false;
    expect(machineTop(berth)).toBe(top);
    expect(top).toBeGreaterThan(0.1);
    expect(berth.visible).toBe(false);
    actor.dispose();
  });
  it('keeps both lens presets on a bounded plane after moving or resizing', () => {
    const lens = new WorkLens(0.8, 0.68);
    for (const preset of ['establish', 'machine'] as const) {
      lens.select(preset);
      for (const [w, h] of [
        [1200, 680],
        [860, 442],
        [380, 490],
      ] as const) {
        lens.resize(w, h);
        const home = { ...lens.rig.view };
        for (let i = 0; i < 20; i++) {
          lens.key('ArrowUp');
          lens.key('ArrowLeft');
          lens.key('+');
        }
        expect(lens.rig.view.tilt).toBeLessThan(75);
        expect(lens.rig.view.zoom).toBeLessThanOrEqual(2.1);
        expect(lens.rig.camera.projectionMatrix.elements.every(Number.isFinite)).toBe(true);
        lens.key('Home');
        expect(lens.rig.view).toEqual(home);
        expect(home.x).toBe(preset === 'machine' ? rigX : 0);
      }
    }
  });
  it('bridges the two decks in fewer than a dozen material batches per climate', () => {
    for (const climate of ['hot', 'cold', 'temperate', 'poison'] as const) {
      const deck = serviceYard(climate);
      expect(deck.children.length).toBeLessThan(12);
      const area = new T.Box3().setFromObject(deck, true);
      expect(area.max.x).toBeGreaterThan(rigX + yardWidth * 0.5);
      expect(area.min.x).toBeLessThan(-0.95);
      disposeTree(deck);
    }
  });
});

describe('Visible machines keep the authored motion, lamps and masks', () => {
  for (const id of Object.keys(equipment) as Mechanism[])
    it(id, async () => {
      const create = await equipment[id](),
        actor = create(946);
      const old = new Map<T.BufferGeometry, T.BufferAttribute | T.InterleavedBufferAttribute>();
      actor.group.traverse((o) => {
        if (o instanceof T.Mesh && o.geometry.getAttribute('uv'))
          old.set(o.geometry, o.geometry.getAttribute('uv'));
      });
      const base = dockMachine(actor);
      let batches = 0,
        triangles = 0,
        skins = 0;
      const materials = new Set<T.Material>();
      base.traverse((o) => {
        if (!(o instanceof T.Mesh)) return;
        const g = o.geometry as T.BufferGeometry;
        const p = g.getAttribute('position');
        const m = o.material as T.Material;
        materials.add(m);
        batches++;
        triangles += ((g.index?.count ?? p.count) * (o instanceof T.InstancedMesh ? o.count : 1)) / 3;
        if (!o.userData.machined) return;
        skins++;
        expect(m).toBeInstanceOf(T.MeshStandardMaterial);
        const uv = g.getAttribute('uv');
        expect(uv.count).toBe(p.count);
        expect(uv.array.every(Number.isFinite)).toBe(true);
        const steel = m as T.MeshStandardMaterial;
        for (const map of [steel.map, steel.emissiveMap, steel.roughnessMap, steel.metalnessMap]) {
          if (!map) continue;
          expect(map.channel).toBe(1);
          expect(g.getAttribute('uv1')).toBe(old.get(g));
          expect(uv).not.toBe(old.get(g));
        }
      });
      expect(batches).toBeLessThanOrEqual(10);
      expect(triangles).toBeLessThanOrEqual(20000);
      expect(skins).toBeGreaterThan(0);
      for (const moment of [0, 0.5, 2.1, 5.4, 8.2, 12.41]) {
        actor.tick(moment, 0.81, false);
        const bounds = equipmentBounds(base);
        expect(bounds.min.toArray().every(Number.isFinite)).toBe(true);
        expect(bounds.max.toArray().every(Number.isFinite)).toBe(true);
        expect(bounds.min.y).toBeGreaterThanOrEqual(deckY - 0.012);
        expect(
          Math.max(
            Math.abs(bounds.max.x - rigX),
            Math.abs(bounds.min.x - rigX),
            Math.abs(bounds.max.z),
            Math.abs(bounds.min.z),
          ),
        ).toBeLessThan(0.476);
      }
      const freed = new Set<T.Material>();
      for (const m of materials) m.addEventListener('dispose', () => freed.add(m));
      actor.dispose();
      expect(freed.size).toBe(materials.size);
    });
});

it.each(['retooling', 'suspended'] as const)('cuts even the idle beacon while %s and restores it on restart', async mode => {
  const { building } = specimen('clinic', 'hot', null, 1, 1);
  const stopped = mode === 'retooling' ? { ...building, status: mode } : {
    ...building, status: 'constructing' as const,
    works: { kind: 'level' as const, id: 'later', state: mode, totalMs: 2000, doneMs: 500,
      asOf: new Date(500).toISOString(), prepaid: false, price: {}, taken: {}, perDay: {},
      waitingFor: [], endsAt: null, stop: null, returns: {} },
  };
  const actor = (await import('../machinery/medTransfer')).createMedTransfer(12);
  const yard = serviceYard('hot');
  const drive = machineDrive(actor, yard);
  const beacon = actor.group.getObjectByName('beacon') as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
  const lamp = yard.getObjectByName('lamps') as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  try {
    drive(0, 1, false, building);
    const tick = vi.spyOn(actor, 'tick');
    drive(1, 0, false, stopped);
    drive(3, 0, false, stopped);
    expect(tick).toHaveBeenCalledTimes(1);
    expect(beacon.material.emissiveIntensity).toBe(0);
    expect(lamp.material.visible).toBe(false);
    drive(4, 1, false, building);
    expect(beacon.material.emissiveIntensity).toBeGreaterThan(0);
    expect(lamp.material.visible).toBe(true);
  } finally { actor.dispose(); disposeTree(yard); }
});
