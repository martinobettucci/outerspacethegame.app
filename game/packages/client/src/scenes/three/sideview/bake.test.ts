/** @spec docs/BACKLOG.md#O1-58 | docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 */
/** @verifies docs/BACKLOG.md#O1-58 | docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { buildGear } from '../props';
import { bake } from './bake';
import { whole } from './pace';

const meshes = (root: T.Object3D) => {
  const all: T.Mesh[] = [];
  root.traverse((o) => { if (o instanceof T.Mesh) all.push(o); });
  return all;
};
const corners = (root: T.Object3D) => meshes(root).reduce((n, m) => n + (m.geometry.index ?? m.geometry.attributes.position!).count, 0);

describe('one mesh per finish', () => {
  it('keeps every triangle and the space of a shelf full of articles', () => {
    const root = new T.Group();
    root.position.set(3, 0, 1);
    ['hull_patch_kit', 'mooring_winch', 'junk_collector', 'hull_patch_kit'].forEach((key, i) => {
      const model = buildGear(key);
      model.position.x = i * 2;
      model.scale.setScalar(0.3 + i / 10);
      root.add(model);
    });
    root.updateWorldMatrix(true, true);
    const before = { parts: meshes(root).length, corners: corners(root), box: new T.Box3().setFromObject(root, true) };
    whole(bake(root));
    const box = new T.Box3().setFromObject(root, true);
    expect(corners(root)).toBe(before.corners);
    expect(meshes(root).length).toBeLessThan(before.parts / 2);
    for (const end of ['min', 'max'] as const)
      expect(box[end].distanceTo(before.box[end])).toBeLessThan(1e-3);
  });
  it('never joins two finishes, a mirrored part or a hidden part', () => {
    const root = new T.Group();
    const add = (m: T.Material, change?: (o: T.Mesh) => void) => {
      const o = new T.Mesh(new T.BoxGeometry(), m);
      change?.(o);
      root.add(o);
      return o;
    };
    add(new T.MeshStandardMaterial({ color: 1 }));
    add(new T.MeshStandardMaterial({ color: 2 }));
    add(new T.MeshStandardMaterial({ color: 1 }), (o) => o.scale.set(-1, 1, 1));
    add(new T.MeshStandardMaterial({ color: 1 }), (o) => { o.visible = false; });
    add(new T.MeshStandardMaterial({ color: 1 }), (o) => { o.userData.skin = 'glass'; });
    whole(bake(root));
    expect(meshes(root)).toHaveLength(5);
  });
});
