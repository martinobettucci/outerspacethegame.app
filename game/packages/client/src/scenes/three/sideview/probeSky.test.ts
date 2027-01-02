/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.230, 14.237 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.230, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 */
/** The pad in its real shapes: no line of sight of any screen ends in the void, and every option stands on something. */
import * as T from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CONTROL, HOUSE, storeHouse } from './probePlan';
import { rooms } from './rooms';
import { sampleProbe } from './sampleRoom';
import { SideView } from './view';

vi.mock('../decodedPicture', () => ({ loadPicture: () => new Promise(() => undefined), readyForCard: () => new Promise(() => undefined), closePicture: () => undefined }));
beforeAll(() => {
  const pen = new Proxy({}, { get: (_, name) => (name === 'measureText' ? (s: string) => ({ width: s.length * 40 }) : () => ({ addColorStop: () => undefined })), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => pen }), createElementNS: () => ({ addEventListener: () => undefined }) });
});
afterAll(() => { vi.unstubAllGlobals(); });

async function shapes(level: number, workforce: number, climate: 'temperate' | 'cold' | 'hot' | 'poison' = 'temperate') {
  const [{ Matter }, { whole }, { Wardrobe }] = await Promise.all([import('./matter'), import('./pace'), import('./people')]);
  const matter = new Matter(), root = new T.Group(), plan = { ...sampleProbe(level, { workforce, ships: [3, 2, 1, 1], item: 'probe_cradle' }), climate };
  const { marks } = whole(rooms.probe_pad.build({ matter, library: { finish() {} } as never, wardrobe: new Wardrobe(matter), climate: plan.climate, evening: false }, plan, root));
  root.updateMatrixWorld(true);
  return { root, marks, plan };
}
const wide = [[1920, 860, 0], [1920, 520, 0], [2560, 860, 345], [1440, 780, 345], [915, 330, 314], [2400, 860, 0]] as const;

describe('sky, ground and houses', () => {
  it.each([[1, 100], [2, 100], [3, 100], [1, 0]])('level %i, crew %i: fill every screen from end to end, up and down, at the smallest zoom', async (level, workforce) => {
    const { root } = await shapes(level, workforce), { room, start, narrow } = rooms.probe_pad.place(level), view = new SideView(room, start, narrow);
    // What lies behind the building first: a ray that it stops needs no look at the many parts of the place.
    const big = root.children.filter((o) => ['Sky', 'Yard'].includes(o.name)), ray = new T.Raycaster(), holes: string[] = [];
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
        else if (hit.object.name === 'Sky') sky++;
        else if (y < -0.5) below++;
      }
    }
    expect(holes.slice(0, 12)).toEqual([]);
    expect(sky).toBeGreaterThan(100);
    expect(below).toBeGreaterThan(20);
  }, 60_000);

  it('stands on the land of its own world: green, frozen, burnt or poisoned', async () => {
    const lands = new Map<string, number[]>();
    for (const climate of ['temperate', 'cold', 'hot', 'poison'] as const) {
      const { root } = await shapes(1, 0, climate), yard = root.children.find((o) => o.name === 'Yard')!, ink = [0, 0, 0];
      let n = 0;
      // Not the far lamps, brighter than any land.
      yard.traverse((o) => { const c = o instanceof T.Mesh ? (o.geometry as T.BufferGeometry).getAttribute('color') : undefined; if (c) for (let i = 0; i < c.count; i++) { if (c.getX(i) > 1) continue; n++; for (const q of [0, 1, 2]) ink[q]! += c.getComponent(i, q); } });
      expect(n, climate).toBeGreaterThan(500);
      lands.set(climate, ink.map((v) => v / n));
    }
    const [green, ice, burnt] = ['temperate', 'cold', 'hot'].map((c) => lands.get(c)!) as [number[], number[], number[]];
    expect(green[1]).toBeGreaterThan(green[2]!); expect(ice[2]).toBeGreaterThan(ice[0]!); expect(burnt[0]).toBeGreaterThan(burnt[1]! * 1.3);
    expect(new Set([...lands.values()].map((v) => v.map((q) => q.toFixed(3)).join())).size).toBe(4);
  }, 60_000);

  it.each([1, 2, 3])('level %i: no line of light through a wall or a roof, nor under the floor, at either end', async (level) => {
    const { root } = await shapes(level, 100), { room, start, narrow } = rooms.probe_pad.place(level), view = new SideView(room, start, narrow), ray = new T.Raycaster(), open: string[] = [];
    const solid = root.children.filter((o) => !['Sky', 'Yard', 'Stars', 'Weather'].includes(o.name));
    for (const at of [-1e3, 0, 1e3]) {
      view.resize(1440, 780); view.home(); if (at) { view.x = at; view.settle(); }
      const s = view.shot(), from = new T.Vector3(s.x, s.eye, s.distance);
      for (let x = 0.5; x < room.length; x += 1.7) for (const y of [-0.45, -0.8, -1.2, -1.6, -1.95]) { ray.set(from, new T.Vector3(x, y, -0.4).sub(from).normalize()); if (!ray.intersectObjects(solid, true).length) open.push(`${x.toFixed(2)} ${y}`); }
      // Every point of a back wall, its windows and the joint under its roof.
      for (const h of [CONTROL, storeHouse(level)]) for (let x = h.from + 0.05; x < h.to; x += 0.83) for (const y of [0.05, 0.5, 1.73, 1.77, 2.4, 3.13, 3.17, 3.6, h.under - 0.01]) {
        const way = new T.Vector3(x, y, HOUSE.back).sub(from), far = way.length(); ray.set(from, way.normalize());
        if ((ray.intersectObjects(solid, true)[0]?.distance ?? Infinity) > far + 0.4) open.push(`wall ${x.toFixed(2)} ${y.toFixed(2)}`);
      }
    }
    expect(open.slice(0, 12)).toEqual([]);
  }, 60_000);

  it.each([1, 2, 3])('level %i: every option of the building stands on something that is really drawn there', async (level) => {
    const { root, marks, plan } = await shapes(level, 100), box = new T.Box3(), v = new T.Vector3(), corners = new Map<string, number>(), m = new T.Matrix4();
    root.traverse((o) => {
      if (!(o instanceof T.Mesh) || o instanceof T.SkinnedMesh || ['Sky', 'Yard', 'Deck', 'Houses'].includes(o.parent?.name ?? '') || ['Sky', 'Stars'].includes(o.name) || o.parent?.name === 'Weather') return;
      const g = o.geometry as T.BufferGeometry, at = g.getAttribute('position');
      if (!at) return;
      g.computeBoundingBox();
      const count = (place: T.Matrix4) => { box.copy(g.boundingBox!).applyMatrix4(place); for (const [id, mark] of marks) for (const b of mark.boxes) if (b.intersectsBox(box)) for (let i = 0; i < at.count; i += 3) if (b.containsPoint(v.fromBufferAttribute(at, i).applyMatrix4(place))) corners.set(id, (corners.get(id) ?? 0) + 1); };
      // The ramp lamps are pieces of one part.
      if (o instanceof T.InstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); count(m.premultiply(o.matrixWorld)); } else count(o.matrixWorld);
    });
    for (const { id } of plan.objects) expect(corners.get(id) ?? 0, id).toBeGreaterThan(40);
  }, 60_000);
});
