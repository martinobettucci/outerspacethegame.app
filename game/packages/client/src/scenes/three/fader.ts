/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/** Sliding hi-fi cap. Only the handle is in 3D. A calibrated stationary
 * slot in the panel can fit either the landscape or the portrait layout. */
export function fader() {
  const base = new T.Group();
  const moving = new T.Group();
  const rubber = new T.MeshStandardMaterial({ color: 0x202530, roughness: 0.58, metalness: 0.16 });
  const graphite = new T.MeshStandardMaterial({ color: 0x526070, roughness: 0.48, metalness: 0.41 });
  const metal = new T.MeshStandardMaterial({ color: 0xa7babd, roughness: 0.26, metalness: 0.58 });
  const strip = new T.MeshStandardMaterial({
    color: 0xffe6a3,
    emissive: 0xff9827,
    emissiveIntensity: 0.8,
  });
  const block = (
    material: T.Material,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    bevel = 0.04,
  ) => {
    const mesh = new T.Mesh(new RoundedBoxGeometry(w, h, d, 2, bevel), material);
    mesh.position.set(x, y, z);
    moving.add(mesh);
    return mesh;
  };
  block(rubber, 1.48, 1.25, 0.16, 0, -0.02, 0.04, 0.08);
  block(metal, 1.72, 1.17, 0.22, 0, 0, 0.1, 0.055);
  block(rubber, 1.6, 1.08, 0.27, 0, 0, 0.22);
  for (const sign of [-1, 1]) {
    const wedge = block(graphite, 1.52, 0.48, 0.17, 0, sign * 0.285, 0.36);
    wedge.rotation.x = sign * 0.24;
    for (let k = 0; k < 4; k++) {
      const row = 0.14 + k * 0.1;
      block(rubber, 1.46, 0.06, 0.045, 0, sign * row, 0.4 + row * 0.226, 0.021).rotation.x = sign * 0.24;
    }
  }
  block(strip, 1.65, 0.083, 0.045, 0, 0, 0.389, 0.012);
  return { base, moving };
}
