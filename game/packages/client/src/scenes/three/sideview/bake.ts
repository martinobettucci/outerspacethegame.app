/** @spec docs/BACKLOG.md#O1-58 | docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 */
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Plain = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial | T.MeshBasicMaterial>;
const untouched = T.Material.prototype;
/** What must be equal for two meshes to be drawn as one. Null: leave it alone. */
function finishOf(mesh: T.Mesh): string | null {
  const m = mesh.material;
  if (mesh.constructor !== T.Mesh || Array.isArray(m) || mesh.geometry.morphAttributes.position) return null;
  if (!(m instanceof T.MeshStandardMaterial || m instanceof T.MeshBasicMaterial)) return null;
  if (m.onBeforeCompile !== untouched.onBeforeCompile || mesh.matrixWorld.determinant() <= 0) return null;
  const surface = Object.entries(m).flatMap(([key, value]) =>
    key === 'uuid' || key.startsWith('_') ? []
    : value instanceof T.Texture ? [key, value.uuid]
    : value instanceof T.Color ? [key, value.r, value.g, value.b]
    : value instanceof T.Vector2 ? [key, value.x, value.y]
    : typeof value === 'object' ? [] : [key, value]);
  const { attributes, index } = mesh.geometry;
  return JSON.stringify([
    m.type, surface, mesh.userData, mesh.castShadow, mesh.receiveShadow, mesh.renderOrder, !!index,
    Object.keys(attributes).sort().map((name) => {
      const a = attributes[name]!;
      return [name, a.itemSize, a.normalized, a.array.constructor.name];
    }),
  ]);
}

/** Nothing in a room moves except the crew. All parts with the same finish
 * become one mesh, so that a full reserve costs about as much as an empty one. */
export function bake(root: T.Object3D) {
  root.updateWorldMatrix(true, true);
  const batches = new Map<string, Plain[]>();
  root.traverseVisible((o) => {
    if (!(o instanceof T.Mesh)) return;
    const key = finishOf(o);
    if (key) batches.set(key, [...(batches.get(key) ?? []), o as Plain]);
  });
  const home = root.matrixWorld.clone().invert();
  for (const parts of batches.values()) {
    if (parts.length < 2) continue;
    const placed = parts.map((p) => p.geometry.clone().applyMatrix4(home.clone().multiply(p.matrixWorld)));
    const merged = mergeGeometries(placed);
    placed.forEach((g) => g.dispose());
    if (!merged) continue;
    const first = parts[0]!, whole = new T.Mesh(merged, first.material);
    Object.assign(whole, { name: first.name, castShadow: first.castShadow, receiveShadow: first.receiveShadow, renderOrder: first.renderOrder });
    whole.userData = first.userData;
    for (const p of parts) {
      p.geometry.dispose();
      if (p.material !== first.material) p.material.dispose();
      p.removeFromParent();
    }
    root.add(whole);
  }
}
