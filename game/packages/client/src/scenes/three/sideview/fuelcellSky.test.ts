/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 */
/** The fuel cell plant in its real shapes: no line of sight of any screen ends in the void. */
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
const wide = [[1920, 860, 0], [1920, 520, 0], [2560, 860, 345], [1440, 780, 345], [915, 330, 314]] as const;

describe('sky, ground and walls', () => {
  it.each([[1, 100], [2, 100], [3, 100], [1, 0]])('level %i, crew %i: fill every screen from end to end, up and down, at the smallest zoom', async (level, workforce) => {
    const root = await shapes(level, workforce), { room, start, narrow } = rooms.fuelcell_plant.place(level), view = new SideView(room, start, narrow);
    // What lies behind the building first: a ray that it stops needs no look at the thousand parts of the hall.
    const big = root.children.filter((o) => ['Sky', 'Yard'].includes(o.name)), ray = new T.Raycaster(), holes: string[] = [];
    // Behind a closed plant there is no yard: its walls and its frame are what stops every ray.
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
