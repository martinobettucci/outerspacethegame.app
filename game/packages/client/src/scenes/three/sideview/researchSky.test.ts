/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 */
/** The research center in its real shapes: no line of sight of any screen ends in the void. */
import * as T from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { WALL, windowsAt } from './researchPlan';
import { rooms } from './rooms';
import { sampleResearch } from './sampleRoom';
import { SideView } from './view';

vi.mock('../decodedPicture', () => ({ loadPicture: () => new Promise(() => undefined), readyForCard: () => new Promise(() => undefined), closePicture: () => undefined }));
beforeAll(() => {
  const pen = new Proxy({}, { get: (_, name) => (name === 'measureText' ? (s: string) => ({ width: s.length * 40 }) : () => ({ addColorStop: () => undefined })), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => pen }), createElementNS: () => ({ addEventListener: () => undefined }) });
});
afterAll(() => { vi.unstubAllGlobals(); });

async function shapes(level: number, workforce: number) {
  const [{ Matter }, { whole }, { Wardrobe }] = await Promise.all([import('./matter'), import('./pace'), import('./people')]);
  const matter = new Matter(), root = new T.Group(), plan = { ...sampleResearch(level, { workforce }), climate: 'temperate' as const };
  whole(rooms.research_center.build({ matter, library: { finish() {} } as never, wardrobe: new Wardrobe(matter), climate: plan.climate, evening: false }, plan, root));
  root.updateMatrixWorld(true);
  return root;
}
const wide = [[1920, 860, 0], [1920, 520, 0], [2560, 860, 345], [1440, 780, 345], [915, 330, 314], [2400, 860, 0]] as const;

describe('sky, ground and walls', () => {
  it.each([[1, 100], [2, 100], [3, 100], [1, 0]])('level %i, crew %i: fill every screen from end to end, up and down, at the smallest zoom', async (level, workforce) => {
    const root = await shapes(level, workforce), { room, start, narrow } = rooms.research_center.place(level), view = new SideView(room, start, narrow);
    // What lies behind the building first: a ray that it stops needs no look at the many parts of the hall.
    const big = root.children.filter((o) => ['Sky', 'Yard'].includes(o.name)), ray = new T.Raycaster(), holes: string[] = [];
    // The windows look at the world: it stays, whoever serves.
    expect(big).toHaveLength(2);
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
        else if (hit.object.name === 'Sky') { if (y < -0.5) holes.push(`sky under the floor, ${w} × ${h}, end ${end}: ${x.toFixed(1)} ${y.toFixed(1)}`); else sky++; }
        else if (y < -0.5) below++;
      }
    }
    expect(holes.slice(0, 12)).toEqual([]);
    expect(sky).toBeGreaterThan(100);
    expect(below).toBeGreaterThan(20);
  }, 60_000);

  it.each([1, 2, 3])('level %i: no line of light at the edge of a window, nor under the floor', async (level) => {
    const root = await shapes(level, 100), { room, start, narrow } = rooms.research_center.place(level), view = new SideView(room, start, narrow), ray = new T.Raycaster(), open: string[] = [];
    const solid = root.children.filter((o) => !['Sky', 'Yard'].includes(o.name)), house = root.children.filter((o) => o.name === 'House');
    expect(house).toHaveLength(1);
    const reach = (x: number, y: number, z: number, what: string, stop: readonly T.Object3D[]) => {
      for (const at of [-1e3, 0, 1e3]) {
        view.resize(1440, 780); view.home(); if (at) { view.x = at; view.settle(); }
        const s = view.shot(), from = new T.Vector3(s.x, s.eye, s.distance);
        ray.set(from, new T.Vector3(x, y, z).sub(from).normalize());
        if (!ray.intersectObjects([...stop], true).length) open.push(`${what} ${x.toFixed(3)} ${y.toFixed(3)}`);
      }
    };
    // Each ray crosses the wall at a millimetre of the edge of a window.
    windowsAt(level).forEach(({ x, width: w, height: h }, n) => {
      for (const d of [-0.004, 0, 0.004, 0.012]) for (let i = 1; i < 12; i++) {
        for (const s of [-1, 1]) reach(x + s * (w / 2 - d), WALL.sill + (i / 12) * (h - WALL.sill), -room.depth, 'window ' + n, house);
        for (const y of [h - d, WALL.sill + d]) reach(x + (i / 12 - 0.5) * (w - 0.1), y, -room.depth, 'window ' + n, house);
      }
    });
    for (let x = 0.5; x < room.length; x += 1.7) for (const y of [-0.45, -0.8, -1.2, -1.6, -1.95]) reach(x, y, -0.4, 'floor', solid);
    expect(open.slice(0, 12)).toEqual([]);
  }, 60_000);
  it('shows the world through each window of the first level', async () => {
    const root = await shapes(1, 100), { room, start, narrow } = rooms.research_center.place(1), view = new SideView(room, start, narrow), ray = new T.Raycaster();
    const wall = root.children.filter((o) => ['House', 'Walls', 'Sky', 'Yard'].includes(o.name)); view.resize(1920, 860);
    for (const { x, width, height } of windowsAt(1)) {
      let clear = 0;
      for (const u of [-0.3, 0.3]) for (let i = 1; i < 8; i++) {
        const s = view.shot(), from = new T.Vector3(s.x, s.eye, s.distance); ray.set(from, new T.Vector3(x + u * width, WALL.sill + (i / 8) * (height - WALL.sill), -room.depth).sub(from).normalize());
        // Glass is seen through; the first thing behind it counts.
        const hit = ray.intersectObjects(wall, true).find((h) => !((h.object as T.Mesh).material as T.Material).transparent); if (hit && ['Sky', 'Yard'].some((n) => { let o: T.Object3D | null = hit.object; while (o && o.name !== n) o = o.parent; return !!o; })) clear++;
      }
      expect(clear, 'window at ' + x).toBeGreaterThan(6);
    }
  }, 60_000);
});
