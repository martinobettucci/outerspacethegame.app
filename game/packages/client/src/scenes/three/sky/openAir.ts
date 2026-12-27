/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
import * as T from 'three';

/** What the sky tells to the small things that draw themselves: smoke and
 * flags. A view without a sky says nothing, and they keep their studio look. */
export type OpenAir = { wind: T.Vector3; light: number };
export const openAir = (scene: T.Object3D) => scene.userData.openAir as OpenAir | undefined;
