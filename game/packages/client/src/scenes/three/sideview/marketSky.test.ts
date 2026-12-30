/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 */
/** The market in its real shapes: no line of sight of any screen ends in the void. */
import * as T from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { marketRoom, gapsOf } from './marketPlan';
import type { Gap } from './frame';
import { rooms } from './rooms';
import { busySlots, sampleMarket } from './sampleRoom';
import { SideView } from './view';

vi.mock('../decodedPicture', () => ({ loadPicture: () => new Promise(() => undefined), readyForCard: () => new Promise(() => undefined), closePicture: () => undefined }));
// The goods stand on the pans, never at an edge: a crate of their size is enough here.
vi.mock('../stock/specimen', async () => { const { crate } = await import('./marketCrate'); return { specimen: () => ({ group: crate() }) }; });
beforeAll(() => {
  const pen = new Proxy({}, { get: (_, name) => (name === 'measureText' ? (s: string) => ({ width: s.length * 40 }) : () => ({ addColorStop: () => undefined })), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => pen }), createElementNS: () => ({ addEventListener: () => undefined }) });
});
afterAll(() => { vi.unstubAllGlobals(); });

async function shapes(level: number, workforce: number) {
  const [{ Matter }, { whole }, { Wardrobe }] = await Promise.all([import('./matter'), import('./pace'), import('./people')]);
  const matter = new Matter(), root = new T.Group(), plan = { ...sampleMarket(level, busySlots(level), { workforce }), climate: 'temperate' as const };
  whole(rooms.market.build({ matter, library: { finish() {} } as never, wardrobe: new Wardrobe(matter), climate: plan.climate, evening: false }, plan, root));
  root.updateMatrixWorld(true);
  return root;
}
const wide = [[1920, 860, 0], [1920, 520, 0], [2560, 860, 345], [1440, 780, 345], [915, 330, 314]] as const;

describe('sky, ground and walls', () => {
  it.each([[1, 100], [2, 100], [3, 100], [1, 0]])('level %i, crew %i: fill every screen from end to end, up and down, at the smallest zoom', async (level, workforce) => {
    const root = await shapes(level, workforce), { room, start, narrow } = rooms.market.place(level), view = new SideView(room, start, narrow);
    // What lies behind the building first: a ray that it stops needs no look at the many parts of the hall.
    const big = root.children.filter((o) => ['Sky', 'Yard'].includes(o.name)), ray = new T.Raycaster(), holes: string[] = [];
    expect(big).toHaveLength(workforce ? 2 : 0);
    let sky = 0, below = 0;
    for (const [w, h, aside] of wide) for (const end of [-1e3, 1e3]) {
      view.aside = aside; view.resize(w, h);
      view.zoom = view.min; view.x = end; view.settle();
      const s = view.shot(), from = new T.Vector3(s.x, s.eye, s.distance), pixel = s.tall / h;
      const look = (x: number, y: number) => { ray.set(from, new T.Vector3(x, y, 0).sub(from).normalize()); return ray.intersectObjects(big, true)[0] ?? ray.intersectObjects(root.children, true)[0]; };
      for (let i = 0; i <= 20; i++) for (let j = 0; j <= 14; j++) {
        const x = s.x + (i / 10 - 1) * s.half, y = s.middle + (j / 14 - 0.5) * s.tall, hit = look(x, y);
        // The common frame has joints up to three pixels high: a hole is wider than that, in every direction.
        if (!hit) { if (![[2, 0], [-2, 0], [0, 2], [0, -2]].some(([dx, dy]) => look(x + dx! * pixel, y + dy! * pixel))) holes.push(`${w} × ${h}, end ${end}: ${x.toFixed(1)} ${y.toFixed(1)}`); }
        else if (hit.object.name === 'Sky') sky++;
        else if (y < -0.5) below++;
      }
    }
    expect(holes.slice(0, 12)).toEqual([]);
    if (workforce) expect(sky).toBeGreaterThan(100);
    expect(below).toBeGreaterThan(20);
  }, 60_000);

  it.each([1, 2, 3])('level %i: no line of light at the edge of an opening, nor under the floor', async (level) => {
    const root = await shapes(level, 100), D = marketRoom(level).depth, { room, start, narrow } = rooms.market.place(level), view = new SideView(room, start, narrow);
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
    gapsOf(level).forEach((g, i) => rim(g, 'opening ' + i));
    for (let x = 0.5; x < room.length; x += 1.7) for (const y of [-0.45, -0.8, -1.2, -1.6, -1.95]) reach(x, y, -0.4, 'floor', root.children.filter((o) => !['Sky', 'Yard'].includes(o.name)));
    expect(open.slice(0, 12)).toEqual([]);
  }, 60_000);
});
