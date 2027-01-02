/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.234 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.201, 14.237 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.234 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.201, 14.237 */
/** The farm in its real shapes: no line of sight ends in the void, nothing falls inside, every option stands on something and is seen. */
import type { FoodId } from '@atg/shared';
import * as T from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { archAt, BED, gateOf, HALL, roofOver, SIDE_HOUSE, TERRACE, worksHouse } from './farmPlan';
import { rooms } from './rooms';
import { sampleFarm } from './sampleRoom';
import { bringMark } from './stage';
import { SideView } from './view';

vi.mock('../decodedPicture', () => ({ loadPicture: () => new Promise(() => undefined), readyForCard: () => new Promise(() => undefined), closePicture: () => undefined }));
beforeAll(() => {
  const pen = new Proxy({}, { get: (_, name) => (name === 'measureText' ? (s: string) => ({ width: s.length * 40 }) : () => ({ addColorStop: () => undefined })), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => pen }), createElementNS: () => ({ addEventListener: () => undefined }) });
});
afterAll(() => { vi.unstubAllGlobals(); });

type Options = Parameters<typeof sampleFarm>[2];
async function shapes(level: number, options: Options = {}) {
  const [{ Matter }, { whole }, { Wardrobe }] = await Promise.all([import('./matter'), import('./pace'), import('./people')]);
  const matter = new Matter(), root = new T.Group(), plan = { ...sampleFarm(level, 1, options), climate: 'temperate' as const };
  const { marks, tick } = whole(rooms.farm.build({ matter, library: { finish() {} } as never, wardrobe: new Wardrobe(matter), climate: plan.climate, evening: false }, plan, root));
  root.updateMatrixWorld(true);
  return { root, marks, plan, tick };
}
const wide = [[1920, 860, 0], [1920, 520, 0], [2560, 860, 345], [1440, 780, 345], [915, 330, 314]] as const;

describe('sky, ground and houses', () => {
  it.each([[1, 100], [2, 100], [3, 100], [1, 0]])('level %i, crew %i: fill every screen from end to end, up and down, at the smallest zoom', async (level, workforce) => {
    const { root } = await shapes(level, { workforce }), { room, start, narrow } = rooms.farm.place(level), view = new SideView(room, start, narrow);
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

  it.each([1, 2, 3])('level %i: no line of light through a wall or a roof, nor under the floor', async (level) => {
    const { root } = await shapes(level), { room, start, narrow } = rooms.farm.place(level), view = new SideView(room, start, narrow), ray = new T.Raycaster(), open: string[] = [];
    const reach = (x: number, y: number, z: number, what: string, stop: readonly T.Object3D[]) => {
      for (const at of [0, 1e3]) {
        view.resize(1440, 780); view.home(); if (at) { view.x = at; view.settle(); }
        const s = view.shot(), from = new T.Vector3(s.x, s.eye, s.distance), way = new T.Vector3(x, y, z).sub(from), far = way.length();
        ray.set(from, way.normalize());
        if ((ray.intersectObjects([...stop], true)[0]?.distance ?? Infinity) > far + 0.4) open.push(`${what} ${x.toFixed(3)} ${y.toFixed(3)}`);
      }
    };
    const solid = root.children.filter((o) => !['Sky', 'Yard', 'Stars', 'Weather'].includes(o.name));
    // Every point of a back wall, its windows and the joint under its roof. The gate is open on the land.
    const gate = gateOf(level), land = [...solid, ...root.children.filter((o) => o.name === 'Yard')];
    for (const h of [SIDE_HOUSE, worksHouse(level)]) for (let x = h.from + 0.05; x < h.to; x += 0.83) if (Math.abs(x - gate.x) > gate.width / 2 + 0.1) for (const y of [0.05, 0.5, 1.68, 2.4, 3.6, h.under - 0.01]) reach(x, y, h.back, 'wall', land);
    for (let x = HALL.from + 0.3; x < HALL.to; x += 0.77) for (const y of [0.05, 1.4, 3, HALL.stem - 0.05, HALL.stem + 0.8, HALL.spring + 0.02]) reach(x, y, HALL.z - HALL.radius, 'glass wall', solid);
    for (let x = 0.5; x < room.length; x += 1.7) for (const y of [-0.45, -0.8, -1.2, -1.6, -1.95]) reach(x, y, -0.4, 'floor', solid);
    expect(open.slice(0, 12)).toEqual([]);
  }, 60_000);

  it.each([1, 2, 3])('level %i: every option of the building stands on something that is really drawn there', async (level) => {
    const { root, marks, plan } = await shapes(level), box = new T.Box3(), v = new T.Vector3(), corners = new Map<string, number>();
    root.traverse((o) => {
      if (!(o instanceof T.Mesh) || o instanceof T.SkinnedMesh || o instanceof T.InstancedMesh || ['Sky', 'Yard', 'Deck', 'Vaults'].includes(o.parent?.name ?? '') || o.name === 'Sky') return;
      const g = o.geometry as T.BufferGeometry, at = g.getAttribute('position');
      if (!at) return;
      g.computeBoundingBox(); box.copy(g.boundingBox!).applyMatrix4(o.matrixWorld);
      for (const [id, mark] of marks) for (const b of mark.boxes) if (b.intersectsBox(box)) for (let i = 0; i < at.count; i += 3) if (b.containsPoint(v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld))) corners.set(id, (corners.get(id) ?? 0) + 1);
    });
    for (const { id } of plan.objects) expect(corners.get(id) ?? 0, id).toBeGreaterThan(40);
  }, 60_000);

  it.each([1, 2, 3])('level %i: the gate stands open on the way to the colony, and its shutter is down when nobody serves', async (level) => {
    const gate = gateOf(level), ray = new T.Raycaster();
    for (const workforce of [100, 0]) {
      const { root } = await shapes(level, { workforce }), solid = root.children.filter((o) => !['Sky', 'Yard', 'Stars', 'Weather'].includes(o.name));
      for (const dx of [-0.4, 0, 0.4]) for (const y of [3.6, 4.6, gate.height - 0.5]) {
        ray.set(new T.Vector3(gate.x + dx * gate.width, y, -11), new T.Vector3(0, 0, -1));
        expect(ray.intersectObjects(solid, true).length > 0, `crew ${workforce}, ${dx} ${y}`).toBe(!workforce);
      }
    }
  });

  // The list of the hall that this place replaces, written out: nothing may leave it.
  const desks = ['desk-shift', 'desk-control', 'desk-level'], goods = ['bulk-water', 'bulk-carbon'];
  it.each([
    ['one food', 1, ['food_1'], [...desks, ...goods, 'line-food_1', 'bulk-phosphor', 'bulk-food_1']],
    ['one food and a free place', 2, ['food_2'], [...desks, ...goods, 'line-food_2', 'bulk-sulfur', 'bulk-food_2', 'free-2']],
    ['two foods', 2, ['food_1', 'food_2'], [...desks, ...goods, 'line-food_1', 'bulk-phosphor', 'bulk-food_1', 'line-food_2', 'bulk-sulfur', 'bulk-food_2']],
    ['three foods, no level over it', 3, ['food_1', 'food_2', 'food_3'], [...desks.slice(0, 2), ...goods, 'line-food_1', 'bulk-phosphor', 'bulk-food_1', 'line-food_2', 'bulk-sulfur', 'bulk-food_2', 'line-food_3', 'bulk-silicon', 'bulk-food_3']],
  ] as [string, number, FoodId[], string[]][])('keeps every option of the farm with %s, near the ground and apart from the others', async (_, level, foods, ids) => {
    const { marks } = await shapes(level, { foods });
    expect([...marks.keys()].sort()).toEqual([...ids].sort());
    const signs = [...marks].flatMap(([id, mark]) => mark.pins.map((pin) => ({ id, pin })));
    // The desk, the valves, each row, the drum and each wall of shelves: all of them lead to the control desk.
    expect(marks.get('desk-control')!.boxes).toHaveLength(7 + level - 1);
    for (const id of ids) expect(Math.min(...signs.filter((s) => s.id === id).map((s) => s.pin.y)), id).toBeLessThan(4.5);
    for (const a of signs) for (const b of signs) if (a.id < b.id) expect(Math.hypot(a.pin.x - b.pin.x, a.pin.y - b.pin.y), `${a.id} and ${b.id}`).toBeGreaterThan(0.9);
  });

  it.each([1, 2, 3])('level %i: every sign that the camera brings is in sight, with nothing solid before it', async (level) => {
    const { root, marks } = await shapes(level), { room, start, narrow } = rooms.farm.place(level), ray = new T.Raycaster(), hidden: string[] = [];
    const clear = (o: T.Object3D) => o instanceof T.Mesh && [o.material].flat().some((m: T.Material) => m.transparent || m.name === 'glass');
    for (const [w, h, aside] of [[1440, 780, 345], [390, 700, 0]] as const) for (const [id, mark] of marks) for (const pin of mark.pins) {
      const view = new SideView(room, start, narrow); view.aside = aside; view.resize(w, h);
      bringMark(view, mark, pin, 92);
      const s = view.shot(), from = new T.Vector3(s.x, s.eye, s.distance), way = pin.clone().sub(from), far = way.length();
      ray.set(from, way.normalize());
      const hit = ray.intersectObjects(root.children, true).find((q) => !clear(q.object) && !(q.object instanceof T.SkinnedMesh) && q.object.parent?.name !== 'Person');
      if (hit && hit.distance < far - 0.75) hidden.push(`${id} at ${pin.toArray().map((v) => v.toFixed(1)).join(' ')} on ${w}: ${hit.object.name || hit.object.parent?.name} ${(far - hit.distance).toFixed(1)} m before it`);
    }
    expect(hidden).toEqual([]);
  }, 60_000);
});

describe('what falls on the glass', () => {
  it.each([1, 2, 3].flatMap((level) => (['rain', 'snow', 'dust'] as const).map((kind) => ({ level, kind }))))('level $level: $kind stays outside, and reaches the bed of the roof on the first level only', async ({ level, kind }) => {
    const { root, tick } = await shapes(level, { workforce: 0, outside: { daylight: 0.6, fall: { kind, strength: 1 } } }), drops = root.getObjectByName('Fall ' + kind) as T.InstancedMesh, m = new T.Matrix4();
    let open = 0, onGlass = 0, onBed = 0;
    for (let i = 0; i < 40; i++) {
      tick(0.25, () => true);
      for (let j = 0; j < drops.count; j++) {
        drops.getMatrixAt(j, m);
        if (m.getMaxScaleOnAxis() < 0.01) continue;
        const [x, y, z] = [m.elements[12]!, m.elements[13]!, m.elements[14]!], roof = roofOver(level, x, z);
        // Under the arch, over the rows and in the low rooms there is never a drop.
        if (x > HALL.from && x < HALL.to && z > HALL.z - HALL.radius && z < HALL.z + HALL.radius) { expect(y).toBeGreaterThan(archAt(Math.acos((z - HALL.z) / HALL.radius))[0] - 0.01); onGlass++; }
        if (x > TERRACE.from && x < TERRACE.to && z < HALL.z + HALL.radius && z > HALL.z - HALL.radius) expect(y).toBeGreaterThan(HALL.spring);
        if (x > SIDE_HOUSE.from && x < worksHouse(level).to && z > HALL.z - HALL.radius) expect(y).toBeGreaterThan(SIDE_HOUSE.over);
        if (x > BED.from && x < BED.to && z < BED.near && z > BED.far && y < SIDE_HOUSE.over + 3) onBed++;
        if (roof === null) open++;
      }
    }
    expect(open).toBeGreaterThan(1000); expect(onGlass).toBeGreaterThan(100);
    if (level === 1) expect(onBed).toBeGreaterThan(5); else expect(onBed).toBe(0);
  });
});
