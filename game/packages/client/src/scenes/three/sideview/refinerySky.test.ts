/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 */
/** The refinery in its real shapes: no line of sight of any screen ends in the void. */
import * as T from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { glassOf } from './refineryPlan';
import { rooms } from './rooms';
import { sampleRefinery } from './sampleRoom';
import { SideView } from './view';

vi.mock('../decodedPicture', () => ({ loadPicture: () => new Promise(() => undefined), readyForCard: () => new Promise(() => undefined), closePicture: () => undefined }));
beforeAll(() => {
  const pen = new Proxy({}, { get: (_, name) => (name === 'measureText' ? (s: string) => ({ width: s.length * 40 }) : () => ({ addColorStop: () => undefined })), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => pen }), createElementNS: () => ({ addEventListener: () => undefined }) });
});
afterAll(() => { vi.unstubAllGlobals(); });

async function shapes(level: number, workforce: number) {
  const [{ Matter }, { whole }, { Wardrobe }] = await Promise.all([import('./matter'), import('./pace'), import('./people')]);
  const matter = new Matter(), root = new T.Group(), plan = { ...sampleRefinery(level, 1, { workforce }), climate: 'temperate' as const };
  whole(rooms.refinery.build({ matter, library: { finish() {} } as never, wardrobe: new Wardrobe(matter), climate: plan.climate, evening: false }, plan, root));
  root.updateMatrixWorld(true);
  return root;
}

// A close, slanting view can find a slit narrower than a pixel of the whole room.
describe('the shut refinery', () => {
  it.each([1, 2, 3])('level %i: each pane meets the wall at both jambs and the lintel', async level => {
    const root = await shapes(level, 0), { room, start } = rooms.refinery.place(level), view = new SideView(room, start);
    const walls = root.children.filter(o => ['Walls', 'Gate and glass'].includes(o.name));
    const ray = new T.Raycaster(), target = new T.Vector3();
    view.resize(1440, 780);
    for (const g of glassOf(level)) for (const offset of [-12, 12]) {
      view.x = g.x + offset;
      view.settle();
      const s = view.shot(), from = new T.Vector3(s.x, s.eye, s.distance);
      const solid = (x: number, y: number) => {
        ray.set(from, target.set(x, y, -room.depth).sub(from).normalize());
        expect(ray.intersectObjects(walls).length, `from ${s.x} through ${x}, ${y}`).toBeGreaterThan(0);
      };
      for (let i = 1; i < 20; i++) for (const d of [-0.004, 0, 0.004]) {
        for (const side of [-1, 1]) solid(g.x + side * (g.width / 2 - d), g.height * i / 20);
        solid(g.x + (i / 20 - 0.5) * g.width, g.height + d);
      }
    }
  }, 60_000);
});
