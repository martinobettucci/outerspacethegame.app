/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 */
/** Close views along the rims of the gate and the glazing. Full-screen coverage is in roomSky.test.ts. */
import * as T from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Gap } from './frame';
import { rooms } from './rooms';
import { sampleWorkshop } from './sampleRoom';
import { SideView } from './view';
import { gateOf, glassOf, workshopRoom } from './workshopPlan';

vi.mock('../decodedPicture', () => ({ loadPicture: () => new Promise(() => undefined), readyForCard: () => new Promise(() => undefined), closePicture: () => undefined }));
beforeAll(() => {
  const pen = new Proxy({}, { get: (_, name) => (name === 'measureText' ? (s: string) => ({ width: s.length * 40 }) : () => ({ addColorStop: () => undefined })), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => pen }), createElementNS: () => ({ addEventListener: () => undefined }) });
});
afterAll(() => { vi.unstubAllGlobals(); });

async function shapes(level: number, workforce: number) {
  const [{ Matter }, { whole }, { Wardrobe }] = await Promise.all([import('./matter'), import('./pace'), import('./people')]);
  const matter = new Matter(), root = new T.Group(), plan = { ...sampleWorkshop(level, 1, { workforce }), climate: 'temperate' as const };
  whole(rooms.workshop.build({ matter, library: { finish() {} } as never, wardrobe: new Wardrobe(matter), climate: plan.climate, evening: false }, plan, root));
  root.updateMatrixWorld(true);
  return root;
}
describe('Close views along the rims of the gate and the glazing.', () => {
  it.each([1, 2, 3])('level %i: no line of light at the edge of an opening, nor under the floor', async (level) => {
    const root = await shapes(level, 100), D = workshopRoom(level).depth, { room, start, narrow } = rooms.workshop.place(level), view = new SideView(room, start, narrow);
    const walls = root.children.filter((o) => ['Walls', 'Gate and glass'].includes(o.name)), ray = new T.Raycaster(), open: string[] = [];
    expect(walls).toHaveLength(2);
    // Each ray leaves the eye of the player and crosses the wall at a millimetre of the edge.
    const reach = (x: number, y: number, z: number, what: string, stop: readonly T.Object3D[]) => {
      for (const at of [0, 1e3]) {
        view.resize(1440, 780); view.home(); if (at) { view.x = at; view.settle(); }
        const s = view.shot(), from = new T.Vector3(s.x, s.eye, s.distance);
        ray.set(from, new T.Vector3(x, y, z).sub(from).normalize());
        if (!ray.intersectObjects([...stop], true).length) open.push(`${what} ${x.toFixed(3)} ${y.toFixed(3)}`);
      }
    };
    const rim = ({ x, width: w, height: h }: Gap, name: string) => { for (const d of [-0.004, 0, 0.004, 0.012]) { for (let i = 1; i < 12; i++) { for (const s of [-1, 1]) reach(x + s * (w / 2 - d), (i / 12) * h, -D, name, walls); reach(x + (i / 12 - 0.5) * (w - 0.1), h - d, -D, name, walls); } } };
    rim(gateOf(level), 'gate'); rim(glassOf(level), 'glass');
    for (let x = 0.5; x < room.length; x += 1.7) for (const y of [-0.45, -0.8, -1.2, -1.6, -1.95]) reach(x, y, -0.4, 'floor', root.children.filter((o) => !['Sky', 'Yard'].includes(o.name)));
    expect(open.slice(0, 12)).toEqual([]);
  }, 60_000);
});
