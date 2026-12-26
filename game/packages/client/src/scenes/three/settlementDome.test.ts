/** @verifies docs/BACKLOG.md#O1-72 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.99 | docs/DAT.md §14.82 | docs/ASSET_PIPELINE.md §10 | docs/ANIMATION.md §§1–3 */
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { disposeTree } from './atelier';
import { buildSettlement, geodesic, settlementDome } from './settlementDome';

const meshes = (root: T.Object3D, visible = false) => {
  const all: T.Mesh[] = [];
  root[visible ? 'traverseVisible' : 'traverse']((o) => {
    if (o instanceof T.Mesh) all.push(o);
  });
  return all;
};
const triangles = (root: T.Object3D) =>
  meshes(root, true).reduce((n, m) => n + (m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3, 0);
const climates = ['temperate', 'cold', 'hot', 'poison'] as const;

describe('settlement dome model', () => {
  it('closes a geodesic half sphere on a flat ring', () => {
    const { panes, struts, nodes } = geodesic();
    expect([panes.length, nodes.length, struts.length]).toEqual([64, 41, 104]);
    expect(Math.min(...nodes.map((v) => v.y))).toBeCloseTo(0);
    for (const [a, b, c] of panes) {
      const out = b.clone().sub(a).cross(c.clone().sub(a));
      expect(out.dot(a.clone().add(b).add(c))).toBeGreaterThan(0);
    }
  });
  it.each(climates)('keeps two levels of detail within budget and within its plot (%s)', (climate) => {
    for (const look of ['living', 'derelict'] as const) {
      const dome = buildSettlement(look, climate, 77);
      dome.detail(true);
      const near = triangles(dome.root), nearDraws = meshes(dome.root, true).length;
      dome.detail(false);
      const far = triangles(dome.root);
      expect(near).toBeLessThan(26_000);
      expect(far).toBeLessThan(near * 0.62);
      expect(nearDraws).toBeLessThanOrEqual(24);
      const box = new T.Box3().setFromObject(dome.root);
      expect(box.min.y).toBeGreaterThan(-0.12);
      expect(Math.max(box.max.x, box.max.z, -box.min.x, -box.min.z)).toBeLessThan(1.4);
      for (const m of meshes(dome.root)) for (const n of m.geometry.getAttribute('position').array) expect(Number.isFinite(n)).toBe(true);
      disposeTree(dome.root);
    }
  });
  it('lights the living dome and leaves no light, no motion and fewer panes in the derelict one', () => {
    const living = buildSettlement('living', 'temperate', 5), derelict = buildSettlement('derelict', 'temperate', 5);
    const lit = (root: T.Object3D) => meshes(root).filter((m) => m.material instanceof T.MeshBasicMaterial).length;
    expect(lit(living.root)).toBeGreaterThan(2);
    expect(lit(derelict.root)).toBe(0);
    const area = (root: T.Object3D) => {
      const p = (root.getObjectByName('Settlement glass') as T.Mesh).geometry.getAttribute('position');
      const [a, b, c] = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
      let sum = 0;
      for (let i = 0; i < p.count; i += 3)
        sum += new T.Triangle(a.fromBufferAttribute(p, i), b.fromBufferAttribute(p, i + 1), c.fromBufferAttribute(p, i + 2)).getArea();
      return sum;
    };
    expect(area(derelict.root)).toBeLessThan(area(living.root) * 0.6);
    expect(area(derelict.root)).toBeGreaterThan(area(living.root) * 0.1);
  });
  it('gives the glass its own colour and relief, and one material per finish to both levels', () => {
    for (const look of ['living', 'derelict'] as const) {
      const { root } = buildSettlement(look, 'hot', 9);
      const glass = (root.getObjectByName('Settlement glass') as T.Mesh).material as T.MeshStandardMaterial;
      expect(glass.map && glass.normalMap).toBeTruthy();
      const bySkin = new Map<string, Set<unknown>>();
      for (const m of meshes(root))
        if (m.userData.skin) bySkin.set(m.userData.skin, (bySkin.get(m.userData.skin) ?? new Set()).add(m.material));
      expect(bySkin.size).toBeGreaterThan(2);
      for (const set of bySkin.values()) expect(set.size).toBe(1);
    }
  });
  it('moves a little, and holds one picture under reduced motion', () => {
    const { root, tick } = buildSettlement('living', 'cold', 12);
    const pose = () => { root.updateMatrixWorld(true); return meshes(root).map((m) => m.matrixWorld.toArray().join()).join('|'); };
    tick(1, false); const one = pose();
    tick(4, false); expect(pose()).not.toBe(one);
    tick(1, true); const still = pose();
    tick(9, true); expect(pose()).toBe(still);
  });
  it('changes once per look and releases every resource', () => {
    const scene = new T.Scene(), finish = vi.fn();
    const dome = settlementDome(scene, { x: 2, z: 2, radius: 0.36, reach: 0.45 }, 'temperate', 3, finish);
    expect(dome.reconcile(null)).toBe(false);
    expect(dome.reconcile('derelict')).toBe(true);
    expect(dome.reconcile('derelict')).toBe(false);
    const old = meshes(dome.root!), freed = vi.fn();
    for (const g of new Set(old.map((m) => m.geometry))) g.addEventListener('dispose', freed);
    const glass = (dome.root!.getObjectByName('Settlement glass') as T.Mesh).material as T.MeshStandardMaterial, map = vi.fn();
    glass.map!.addEventListener('dispose', map);
    glass.normalMap!.addEventListener('dispose', map);
    expect(dome.reconcile('living')).toBe(true);
    expect(freed).toHaveBeenCalledTimes(new Set(old.map((m) => m.geometry)).size);
    expect(map).toHaveBeenCalledTimes(2);
    expect(scene.children).toHaveLength(1);
    dome.dispose();
    expect(scene.children).toHaveLength(0);
    expect(finish).toHaveBeenCalledTimes(2);
  });
});
