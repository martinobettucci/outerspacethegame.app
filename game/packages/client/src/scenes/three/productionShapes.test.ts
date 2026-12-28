/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import { expect, it } from 'vitest';
import { Box3, Mesh, Vector3, type Object3D } from 'three';
import { disposeTree } from './atelier';
import { machine, placed, productionCases, titleOf } from './productionCases';
import { dockMachine } from './worksite/mount';
import { partsOf } from './jointSkin';

// Quantise positions, then discard normals, colours, seams, repeated corners,
// triangle order, object names and all differences below a tenth of a millimetre
// per model metre. A split into two draws cannot make a new variant.
function shape(root: Object3D) {
  root.updateMatrixWorld(true);
  const corners = new Set<number>(), point = new Vector3();
  const pack = (x: number) => 20000 + Math.round(10000 * x);
  root.traverse(o => {
    if (!(o instanceof Mesh)) return;
    const attr = o.geometry.getAttribute('position');
    for (let i = 0; i < attr.count; i++) {
      point.fromBufferAttribute(attr, i).applyMatrix4(o.matrixWorld);
      corners.add((pack(point.x) * 50000 + pack(point.y)) * 50000 + pack(point.z));
    }
  });
  return Array.from(corners).sort((a, b) => a - b).join('/');
}

it('gives each permitted ordered recipe and level its own geometry on both pads', async () => {
  const plots = new Map<string, string>(), tools = new Map<string, string>();
  for (const level of [1, 2, 3]) for (const b of productionCases(level)) {
    const title = titleOf(b);
    const rear = placed(b), actor = await machine(b), front = dockMachine(actor);
    try {
      const plot = shape(rear), tool = shape(front);
      expect(plots.get(plot), 'plot ' + title).toBeUndefined();
      expect(tools.get(tool), 'machine ' + title).toBeUndefined();
      plots.set(plot, title);
      tools.set(tool, title);
    } finally { disposeTree(rear); actor.dispose(); }
  }
  expect(plots.size).toBe(64);
  expect(tools.size).toBe(plots.size);
}, 30000);

it('keeps names on every actual solid on the bench, even under the landing finish', async () => {
  for (const b of productionCases(3)) {
    const actor = await machine(b, 0xffffffff, 'cold'), front = dockMachine(actor);
    try {
      const all = partsOf(front);
      let count = 0, triangles = 0;
      front.traverse(o => {
        if (o instanceof Mesh) {
          count++;
          triangles += o.geometry.getAttribute('position').count / 3;
        }
      });
      expect(count).toBeLessThanOrEqual(10);
      expect(triangles).toBeLessThanOrEqual(20000);
      expect(all.reduce((sum, p) => sum + p.count, 0), titleOf(b)).toBe(triangles * 3);
      expect(all.some(p => p.name === 'fixed')).toBe(false);
      expect(new Box3().setFromObject(front, true).max.y).toBeGreaterThan(.4);
    } finally { actor.dispose(); }
  }
}, 20000);
