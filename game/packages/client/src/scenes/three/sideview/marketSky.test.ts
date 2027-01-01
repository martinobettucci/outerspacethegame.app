/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.236 | docs/DESIGN_SYSTEM_APP.md §§14.222, 14.237 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.236 | docs/DESIGN_SYSTEM_APP.md §§14.222, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 */
/** The market in its real shapes: no line of sight of any screen ends in the void. */
import * as T from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { rooms } from './rooms';
import { busySlots, sampleMarket } from './sampleRoom';
import { bringMark } from './stage';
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
  const { marks } = whole(rooms.market.build({ matter, library: { finish() {} } as never, wardrobe: new Wardrobe(matter), climate: plan.climate, evening: false }, plan, root));
  root.updateMatrixWorld(true);
  return { root, marks, plan };
}
const wide = [[1920, 860, 0], [1920, 520, 0], [2560, 860, 345], [1440, 780, 345], [915, 330, 314], [2400, 860, 0]] as const;

describe('sky, land and square', () => {
  it.each([[1, 100], [2, 100], [3, 100], [1, 0]])('level %i, crew %i: fill every screen from end to end, up and down, at the smallest zoom', async (level, workforce) => {
    const { root } = await shapes(level, workforce), { room, start, narrow, deep } = rooms.market.place(level), view = new SideView(room, start, narrow, deep);
    // What lies behind the building first: a ray that it stops needs no look at the many parts of the place.
    const big = root.children.filter((o) => ['Sky', 'Yard'].includes(o.name)), ray = new T.Raycaster(), holes: string[] = [];
    // The sky and the land are no lamps of the building: they stay when nobody serves.
    expect(big).toHaveLength(2);
    let sky = 0, below = 0;
    for (const [w, h, aside] of wide) for (const end of [-1e3, room.length / 2, 1e3]) {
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
    expect(sky).toBeGreaterThan(100);
    expect(below).toBeGreaterThan(20);
  }, 120_000);

  it.each([1, 2, 3])('level %i: no line of light under the floor, at either end', async (level) => {
    const { root } = await shapes(level, 100), { room, start, narrow, deep } = rooms.market.place(level), view = new SideView(room, start, narrow, deep), ray = new T.Raycaster(), open: string[] = [];
    const solid = root.children.filter((o) => !['Sky', 'Yard', 'Stars', 'Weather'].includes(o.name));
    for (const at of [-1e3, 0, 1e3]) {
      view.resize(1440, 780); view.home(); if (at) { view.x = at; view.settle(); }
      const s = view.shot(), from = new T.Vector3(s.x, s.eye, s.distance);
      for (let x = 0.5; x < room.length; x += 1.7) for (const y of [-0.45, -0.8, -1.2, -1.6, -1.95]) { ray.set(from, new T.Vector3(x, y, -0.4).sub(from).normalize()); if (!ray.intersectObjects(solid, true).length) open.push(`${x.toFixed(2)} ${y}`); }
    }
    expect(open.slice(0, 12)).toEqual([]);
  }, 60_000);

  it.each([1, 2, 3])('level %i: every option of the building stands on something that is really drawn there', async (level) => {
    const { root, marks, plan } = await shapes(level, 100), box = new T.Box3(), v = new T.Vector3(), corners = new Map<string, number>();
    root.traverse((o) => {
      if (!(o instanceof T.Mesh) || o instanceof T.SkinnedMesh || o instanceof T.InstancedMesh || ['Sky', 'Yard', 'Deck'].includes(o.parent?.name ?? '') || o.name === 'Sky') return;
      const g = o.geometry as T.BufferGeometry, at = g.getAttribute('position');
      if (!at) return;
      g.computeBoundingBox(); box.copy(g.boundingBox!).applyMatrix4(o.matrixWorld);
      for (const [id, mark] of marks) for (const b of mark.boxes) if (b.intersectsBox(box)) for (let i = 0; i < at.count; i += 3) if (b.containsPoint(v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld))) corners.set(id, (corners.get(id) ?? 0) + 1);
    });
    for (const { id } of plan.objects) expect(corners.get(id) ?? 0, id).toBeGreaterThan(40);
  }, 60_000);

  it.each([1, 2, 3])('level %i: no option is hidden when the camera comes to it', async (level) => {
    const { root, marks } = await shapes(level, 100), { room, start, narrow, deep } = rooms.market.place(level), view = new SideView(room, start, narrow, deep), ray = new T.Raycaster(), hidden: string[] = [];
    const solid = root.children.filter((o) => !['Sky', 'Yard', 'Stars', 'Weather', 'Foreground', 'Person'].includes(o.name));
    for (const [w, h] of [[1440, 780], [740, 340]] as const) for (const [id, mark] of marks) {
      view.resize(w, h); view.home(); bringMark(view, mark, mark.pins[0]!);
      const s = view.shot(), from = new T.Vector3(s.x, s.eye, s.distance), box = mark.boxes[0]!, size = box.getSize(new T.Vector3());
      // Nine points on the front of the object: most of them are free of posts, canopies and neighbours.
      let free = 0;
      for (const u of [0.2, 0.5, 0.8]) for (const v of [0.3, 0.55, 0.8]) {
        const p = new T.Vector3(box.min.x + u * size.x, v * size.y, box.max.z);
        ray.set(from, p.clone().sub(from).normalize()); ray.far = from.distanceTo(p) - 0.05;
        if (!ray.intersectObjects(solid, true).some((q) => !((q.object as T.Mesh).material as T.Material).transparent)) free++;
      }
      if (free < 6) hidden.push(`${id} at ${w}: ${free} of 9`);
    }
    expect(hidden).toEqual([]);
  }, 60_000);
});
