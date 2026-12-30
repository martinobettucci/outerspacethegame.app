/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 */
/** Close views of the shut plant. Full-screen coverage is in roomSky.test.ts. */
import * as T from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { gateOf, glassOf } from './fuelcellPlan';
import { rooms } from './rooms';
import { sampleFuelcell } from './sampleRoom';
import { SideView } from './view';

vi.mock('../decodedPicture', () => ({ loadPicture: () => new Promise(() => undefined), readyForCard: () => new Promise(() => undefined), closePicture: () => undefined }));
beforeAll(() => {
  const pen = new Proxy({}, { get: (_, name) => (name === 'measureText' ? (s: string) => ({ width: s.length * 40 }) : () => ({ addColorStop: () => undefined })), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => pen }), createElementNS: () => ({ addEventListener: () => undefined }) });
});
afterAll(() => { vi.unstubAllGlobals(); });

async function shapes(level: number, workforce: number) {
  const [{ Matter }, { whole }, { Wardrobe }] = await Promise.all([import('./matter'), import('./pace'), import('./people')]);
  const matter = new Matter(), root = new T.Group(), plan = { ...sampleFuelcell(level, 1, { workforce }), climate: 'temperate' as const };
  whole(rooms.fuelcell_plant.build({ matter, library: { finish() {} } as never, wardrobe: new Wardrobe(matter), climate: plan.climate, evening: false }, plan, root));
  root.updateMatrixWorld(true);
  return root;
}
describe('Close views of the shut plant.', () => {
  // The hall is closed and dark: a ray that meets nothing at the edge of an opening is a line of daylight.
  it.each([1, 2, 3])('level %i: lets no daylight in between the wall and the frame of an opening', async (level) => {
    const root = await shapes(level, 0), { room, start, narrow } = rooms.fuelcell_plant.place(level), view = new SideView(room, start, narrow), ray = new T.Raycaster(), slits: string[] = [];
    view.aside = 0; view.resize(1440, 780); view.home();
    for (const from of [-12, -4, 4, 12]) for (const g of [...glassOf(level), gateOf(level)]) for (const side of [-1, 1]) {
      view.x = g.x + from; view.settle();
      const s = view.shot(), eye = new T.Vector3(s.x, s.eye, s.distance), edge = g.x + (side * g.width) / 2;
      const meet = (x: number, y: number) => { ray.set(eye, new T.Vector3(x, y, -room.depth).sub(eye).normalize()); return ray.intersectObjects(root.children, true).length > 0; };
      for (let i = -20; i <= 20; i++) for (const y of [0.6, 1.7, 2.9, g.height - 0.5]) if (!meet(edge + i * 0.01, y)) slits.push(`${edge.toFixed(2)} ${i} cm, ${y} m, seen from ${from}`);
      for (let i = -20; i <= 20; i++) if (!meet(g.x + side * 0.7, g.height + i * 0.01)) slits.push(`over ${g.x}, ${i} cm, seen from ${from}`);
    }
    expect(slits.slice(0, 12)).toEqual([]);
  }, 60_000);
});
