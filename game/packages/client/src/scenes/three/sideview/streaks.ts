/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 | docs/ANIMATION.md §36 */
import * as T from 'three';
import type { V3 } from './kit';

/** The same number each time for the same thing of a picture. */
export const chance = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

/** Short lines of light that run with the water. One draw for all of them: they
 * are the water itself, not a body, so nothing can touch them. */
export class Streaks {
  readonly mesh: T.InstancedMesh;
  private m = new T.Matrix4(); private q = new T.Quaternion(); private p = new T.Vector3(); private s = new T.Vector3();
  constructor(private count: number, color: number, size: V3) {
    const mat = new T.MeshBasicMaterial({ toneMapped: false, transparent: true, blending: T.AdditiveBlending, depthWrite: false });
    this.mesh = new T.InstancedMesh(new T.BoxGeometry(...size), mat, count);
    this.mesh.name = 'Water'; this.mesh.frustumCulled = false;
    const c = new T.Color(color);
    for (let i = 0; i < count; i++) this.mesh.setColorAt(i, c.clone().multiplyScalar(0.35 + 0.65 * chance(i, 5)));
  }
  /** `place` puts each one, or leaves it out. */
  set(place: (i: number, p: T.Vector3, q: T.Quaternion) => number) {
    for (let i = 0; i < this.count; i++) {
      const k = place(i, this.p, this.q);
      this.mesh.setMatrixAt(i, this.m.compose(this.p, this.q, this.s.setScalar(k)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
