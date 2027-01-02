/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/ANIMATION.md §19 | docs/DAT.md §14.142 */
import * as T from 'three';

/** `step` bounds what one frame adds to the age: the frame that builds the next
 * stage is long, and the cloud must still be there after it. */
export const DUST = { rise: 0.45, life: 2.2, step: 0.06 } as const;
const PUFFS = 44;

/** One soft cloud over a plot, as tall as what changes. It covers the instant when
 * the next stage takes the place of the last one. One draw, gone after its life. */
export function dustBurst(seed: number, height = 0.6, age = 0) {
  const side = 32, texels = new Uint8Array(side * side * 4);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const r = Math.hypot(x - 15.5, y - 15.5) / 15.5, a = Math.max(0, 1 - r) ** 1.35;
    texels.set([255, 255, 255, Math.round(255 * a)], 4 * (y * side + x));
  }
  const map = new T.DataTexture(texels, side, side);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  const material = new T.MeshBasicMaterial({ map, color: 0xffffff, transparent: true, depthWrite: false, opacity: 0 });
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1), material, PUFFS);
  mesh.name = 'site-dust';
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  mesh.renderOrder = 4;
  const hash = (i: number, k: number) => { const v = Math.sin(seed * 0.013 + i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  const m = new T.Matrix4(), q = new T.Quaternion(), pos = new T.Vector3(), size = new T.Vector3();
  const toward = new T.Vector3();
  mesh.onBeforeRender = (_r, _s, camera) => {
    q.copy(camera.quaternion);
    // The veil hangs between the eye and the plot, not inside the walls.
    mesh.matrixWorld.copy(mesh.matrix).setPosition(toward.set(0, 0, 0.42).applyQuaternion(q).add(mesh.position));
  };
  for (let i = 0; i < PUFFS; i++) {
    const up = ((i * 7) % PUFFS) / (PUFFS - 1);
    mesh.setColorAt(i, new T.Color(0xb09a7e).multiplyScalar(0.62 + 0.3 * up + 0.24 * hash(i, 5)));
  }
  function pose() {
    const rise = Math.min(1, age / DUST.rise), after = Math.min(1, Math.max(0, (age - DUST.rise) / (DUST.life - DUST.rise)));
    for (let i = 0; i < PUFFS; i++) {
      // Wide on the ground, thinner towards the roofs, lighter where it rises.
      const up = ((i * 7) % PUFFS) / (PUFFS - 1), a = 6.283 * (i / PUFFS + 0.2 * hash(i, 1));
      const d = 0.46 * Math.sqrt(hash(i, 2)) * (1 - 0.45 * up) * (0.75 + 0.25 * rise + 0.3 * after);
      const s = (0.3 + 0.24 * hash(i, 3)) * (0.5 + 0.6 * rise + 0.6 * after) * (1.1 - 0.35 * up);
      m.compose(pos.set(Math.cos(a) * d, 0.05 + height * up * (0.12 + 0.75 * rise + 0.25 * after), Math.sin(a) * d), q, size.set(s, s * 0.82, s));
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
    material.opacity = 0.95 * rise * (1 - after) ** 1.4;
  }
  pose();
  return {
    mesh,
    /** False once the cloud is gone. */
    tick(dt: number) { age += Math.min(dt, DUST.step); pose(); return age < DUST.life; },
    dispose() { mesh.removeFromParent(); mesh.geometry.dispose(); material.dispose(); map.dispose(); mesh.dispose(); },
  };
}
