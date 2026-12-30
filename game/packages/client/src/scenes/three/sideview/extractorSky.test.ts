/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 */
/** The spires follow the deposit. Full-screen coverage is in roomSky.test.ts. */
import { CRYSTAL_RESOURCES } from '@atg/shared';
import * as T from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { cuts } from '../architecture/factoryCycles';
import { breakOf, SPIRES, spiresOf } from './crystalPlan';
import { rooms } from './rooms';
import { sampleExtractor } from './sampleRoom';

vi.mock('../decodedPicture', () => ({ loadPicture: () => new Promise(() => undefined), readyForCard: () => new Promise(() => undefined), closePicture: () => undefined }));
beforeAll(() => {
  const pen = new Proxy({}, { get: (_, name) => (name === 'measureText' ? (s: string) => ({ width: s.length * 40 }) : () => ({ addColorStop: () => undefined })), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => pen }), createElementNS: () => ({ addEventListener: () => undefined }) });
});
afterAll(() => { vi.unstubAllGlobals(); });

async function shapes(level: number, options: Parameters<typeof sampleExtractor>[2] = {}) {
  const [{ Matter }, { whole }, { Wardrobe }] = await Promise.all([import('./matter'), import('./pace'), import('./people')]);
  const matter = new Matter(), root = new T.Group(), plan = sampleExtractor(level, 1, { workforce: 0, ...options });
  const scene = whole(rooms.crystal_extractor.build({ matter, library: { finish() {} } as never, wardrobe: new Wardrobe(matter), climate: plan.climate, evening: false }, plan, root));
  root.updateMatrixWorld(true);
  return { root, scene };
}
describe('the spires in their real shapes', () => {
  it.each(CRYSTAL_RESOURCES)('%s: stand as high as the deposit is full, and leave only their stumps at its end', async (crystal) => {
    const { root, scene } = await shapes(3, { crystal, left: 1, workforce: 100 }), groups = root.children.filter((o) => o.name === 'Spires'), box = new T.Box3(), m = new T.Matrix4();
    const parts = groups.flatMap((g) => { const out: T.InstancedMesh[] = []; g.traverse((o) => { if (o instanceof T.InstancedMesh) out.push(o); }); return out; });
    const top = () => Math.max(...parts.flatMap((o) => { o.geometry.computeBoundingBox(); return Array.from({ length: o.count }, (_, i) => { o.getMatrixAt(i, m); return box.copy(o.geometry.boundingBox!).applyMatrix4(m).max.y; }); }));
    const { cap } = cuts[crystal], tall = SPIRES[0]!.tall * cap;
    let last = Infinity;
    for (const left of [1, 0.6, 0.2, 0.02]) {
      if (left < 1) expect(scene.read!(sampleExtractor(3, 1, { crystal, left }))).toBe(true);
      expect(parts.every((o) => o.count === spiresOf(3).length)).toBe(true);
      expect(Math.abs(top() - (breakOf(SPIRES[0]!, left, cap)[1] + tall))).toBeLessThan(0.12);
      expect(top()).toBeLessThan(last);
      last = top();
    }
    expect(scene.read!(sampleExtractor(3, 0, { crystal, left: 0 }))).toBe(true);
    expect(parts.every((o) => o.count === 0)).toBe(true);
    // A deposit read again, after a gap in the readings, stands up as it was.
    scene.read!(sampleExtractor(3, 1, { crystal, left: 0.6 }));
    expect(parts.every((o) => o.count === spiresOf(3).length)).toBe(true);
  });
});
