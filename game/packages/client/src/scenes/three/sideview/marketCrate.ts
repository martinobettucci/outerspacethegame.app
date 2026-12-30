/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/ANIMATION.md §18 */
import * as T from 'three';

/** Only tests load this file. The most room that a good of the stock window takes, in metres:
 * across, up and deep. `market.test.ts` measures every one of them against it. */
export const LARGEST = { x: 1.27, y: 1.33, z: 1.13 } as const;
/** A closed crate of that size, in place of the many thousand triangles of a good. */
export const crate = () => { const g = new T.Group(); g.add(new T.Mesh(new T.BoxGeometry(LARGEST.x, LARGEST.y, LARGEST.z), new T.MeshStandardMaterial())); return g; };
