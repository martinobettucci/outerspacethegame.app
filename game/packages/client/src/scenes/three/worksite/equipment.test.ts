/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/** @verifies docs/BACKLOG.md#O1-43 | docs/OVERHAUL.md §O1.43 | docs/ASSET_PIPELINE.md §10.10 | docs/ANIMATION.md §9 | docs/DAT.md §14.44 | docs/MANUAL_PLAN.md §10.44 */
import { describe, it, expect } from 'vitest';
import * as T from 'three';
import { BUILDINGS } from '@atg/shared';
import { specimen } from '../../../../studies/yard/specimen';
import { mechanismFor, mechanisms, productionMotion, siteSignature, type Mechanism } from './site';
import { equipment } from './equipment';
import { deckY, dockMachine, equipmentBounds, rigX, yardWidth } from './mount';
import { serviceYard } from './serviceYard';
import { WorkLens } from './workLens';
import { disposeTree } from '../atelier';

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
      expect(mechanismFor({ key: 'mine', recipe })).toBe('oreConveyor');
    }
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
    expect(siteSignature(site)).toEqual(siteSignature({ ...site, load: 0.05 }));
    for (const patch of [
      { orbital: true },
      { load: 0 },
      { building: { ...b, level: 2 } },
      { building: { ...b, condition: damage } },
      { building: { ...b, recipe: 'extract:oxygen' } },
    ]) {
      expect(siteSignature(site)).not.toEqual(siteSignature({ ...site, ...patch }));
    }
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
