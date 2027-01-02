/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
import * as T from 'three';
import { coastGust } from './wind';

/** What the sky tells to the small things that draw themselves: smoke and
 * flags. A view without a sky says nothing, and they keep their studio look. */
export type OpenAir = { wind: T.Vector3; light: number; seconds: number; frame: T.Matrix4 };
export const openAir = (scene: T.Object3D) => scene.userData.openAir as OpenAir | undefined;

/** One emitter follows the gust in the island frame, even when the field is
 * scaled into an orbital view and the service side points away from the road.
 * Only hot sites sample this. Their jets and smoke share the same local wind. */
export function localBreeze(emitter: T.Object3D) {
  const basis = new T.Matrix4(), local = new T.Vector3();
  return () => {
    let source: T.Object3D | null = emitter;
    while (source && !openAir(source)) source = source.parent;
    if (!source) return undefined;
    const { frame, wind, seconds } = openAir(source)!;
    emitter.updateWorldMatrix(true, false);
    basis.multiplyMatrices(frame, emitter.matrixWorld);
    const m = basis.elements;
    const pulse = coastGust(m[12], m[14], Math.atan2(wind.z, wind.x), seconds);
    return local.set(wind.x * m[0] + wind.z * m[2], 0, wind.x * m[8] + wind.z * m[10])
      .setLength(wind.length() * (.62 + .38 * pulse));
  };
}
