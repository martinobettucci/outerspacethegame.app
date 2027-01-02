/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** Test the cut with the meshes, instancing and projective camera used for the picture. */
import * as T from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { plantShift } from './fuelcellCrew';
import { bankAt, BANKS, BENCH, BENCH_DX, DECK, endOf, HOUSE, LANE, plantRoom, PRESS, SAW, tall, tipsAt, UNIT } from './fuelcellPlan';
import { roofOver } from './fuelcellShell';
import { bringMark, pickMark } from './stage';
import { peopled } from './standby';
import { rooms } from './rooms';
import { sampleFuelcell } from './sampleRoom';
import { SideView } from './view';

vi.mock('../decodedPicture', () => ({ loadPicture: () => new Promise(() => undefined), readyForCard: () => new Promise(() => undefined), closePicture: () => undefined }));
beforeAll(() => {
  const pen = new Proxy({}, { get: (_, name) => (name === 'measureText' ? (s: string) => ({ width: s.length * 40 }) : () => ({ addColorStop: () => undefined })), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => pen }), createElementNS: () => ({ addEventListener: () => undefined }) });
});
afterAll(() => { vi.unstubAllGlobals(); });

async function shapes(level: number, options: Parameters<typeof sampleFuelcell>[2] = {}) {
  const [{ Matter }, { whole }, { Wardrobe }] = await Promise.all([import('./matter'), import('./pace'), import('./people')]);
  const matter = new Matter(), root = new T.Group(), plan = sampleFuelcell(level, 1, { workforce: 0, ...options });
  const scene = whole(rooms.fuelcell_plant.build({ matter, library: { finish() {} } as never, wardrobe: new Wardrobe(matter), climate: plan.climate, evening: false }, plan, root));
  for (let i = 0; i < 90; i++) scene.tick(1 / 60, () => true);
  root.updateMatrixWorld(true);
  return { root, scene, plan };
}
const wide = [[1920, 860, 0], [1920, 520, 0], [2560, 860, 345], [1440, 780, 345], [915, 330, 314], [2400, 860, 0]] as const;

describe('sky, land and terrace', () => {
  it('keeps the weather and sky of an empty plant alive as its world changes', async () => {
    const { root, scene, plan } = await shapes(3, { outside: { daylight: 1, fall: null } });
    const stars = root.getObjectByName('Stars')!, sky = root.getObjectByName('Sky') as T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
    expect(peopled(plan)).toBe(false);
    expect(stars.visible).toBe(false);
    expect(sky.material.uniforms.day!.value).toBe(1);
    const night = sampleFuelcell(3, 0, { workforce: 0, outside: { daylight: 0.1, fall: null } });
    expect(scene.read!(night)).toBe(true);
    expect(stars.visible).toBe(true);
    const storm = sampleFuelcell(3, 0, { workforce: 0, outside: { daylight: 0.1, fall: { kind: 'rain', strength: 1 } } });
    expect(peopled(storm)).toBe(true);
    expect(scene.read!(storm)).toBe(true);
    expect(stars.visible).toBe(false);
    expect(sky.material.uniforms.day!.value).toBeCloseTo(0.055);
    const rain = root.getObjectByName('Fall rain') as T.InstancedMesh;
    const drops = rain.instanceMatrix.array.slice();
    scene.tick(0.1, () => true);
    expect(rain.visible).toBe(true);
    expect(rain.instanceMatrix.array.some((v, i) => v !== drops[i])).toBe(true);
    expect(scene.read!(plan)).toBe(true);
    expect(rain.visible).toBe(false);
    expect(sky.material.uniforms.day!.value).toBe(1);
    expect(scene.heard!.voices).toEqual([]);
  });

  it.each([[1, 100, 'temperate'], [2, 100, 'hot'], [3, 100, 'cold'], [1, 0, 'poison']] as const)('level %i, crew %i, %s: fill every screen from end to end, up and down, at the smallest zoom', async (level, workforce, climate) => {
    const { root, plan } = await shapes(level, { workforce, planet: { climate } }), { room, start, narrow } = rooms.fuelcell_plant.place(level), view = new SideView(room, start, narrow);
    expect(plan.climate).toBe(climate);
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
    const { root } = await shapes(level, { workforce: 100 }), { room, start, narrow } = rooms.fuelcell_plant.place(level), view = new SideView(room, start, narrow), ray = new T.Raycaster(), open: string[] = [];
    const solid = root.children.filter((o) => !['Sky', 'Yard', 'Stars', 'Weather'].includes(o.name));
    for (const at of [-1e3, 0, 1e3]) {
      view.resize(1440, 780); view.home(); if (at) { view.x = at; view.settle(); }
      const s = view.shot(), from = new T.Vector3(s.x, s.eye, s.distance);
      for (let x = 0.5; x < room.length; x += 1.7) for (const y of [-0.45, -0.8, -1.2, -1.6, -1.95]) { ray.set(from, new T.Vector3(x, y, -0.4).sub(from).normalize()); if (!ray.intersectObjects(solid, true).length) open.push(`${x.toFixed(2)} ${y}`); }
    }
    expect(open.slice(0, 12)).toEqual([]);
  }, 60_000);

  it.each([1, 2, 3])('level %i: every option of the building stands on something that is really drawn there', async (level) => {
    const { root, scene: { marks }, plan } = await shapes(level, { workforce: 100 }), box = new T.Box3(), v = new T.Vector3(), corners = new Map<string, number>();
    root.traverse((o) => {
      if (!(o instanceof T.Mesh) || o instanceof T.SkinnedMesh || o instanceof T.InstancedMesh || ['Sky', 'Yard', 'Deck'].includes(o.parent?.name ?? '') || o.name === 'Sky') return;
      const g = o.geometry as T.BufferGeometry, at = g.getAttribute('position');
      if (!at) return;
      g.computeBoundingBox(); box.copy(g.boundingBox!).applyMatrix4(o.matrixWorld);
      for (const [id, mark] of marks) for (const b of mark.boxes) if (b.intersectsBox(box)) for (let i = 0; i < at.count; i += 3) if (b.containsPoint(v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld))) corners.set(id, (corners.get(id) ?? 0) + 1);
    });
    for (const { id } of plan.objects) expect(corners.get(id) ?? 0, id).toBeGreaterThan(40);
  }, 60_000);

  it.each([1, 2, 3].flatMap((level) => (['rain', 'snow'] as const).map((kind) => ({ level, kind }))))('level $level: $kind reaches over the highest view and stays clear of the cut', async ({ level, kind }) => {
    const { root, scene: { tick } } = await shapes(level, { outside: { daylight: 0.1, fall: { kind, strength: 1 } } }), m = new T.Matrix4(), p = new T.Vector3(), room = plantRoom(level);
    let highest = 0, seen = 0, dry = Infinity, atGround = 0;
    for (let i = 0; i < 40; i++) {
      tick(0.13, () => true); root.updateMatrixWorld(true);
      root.traverseVisible((o) => {
        if (!(o instanceof T.InstancedMesh) || o.name !== 'Fall ' + kind) return;
        for (let j = 0; j < o.count; j++) { o.getMatrixAt(j, m); if (!m.elements[0]) continue; p.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld); seen++; highest = Math.max(highest, p.y); dry = Math.min(dry, p.y - (kind === 'rain' ? 0.275 : 0.0275) - (roofOver(p.x, p.z, level) ?? 0)); if (p.y < 1) atGround++; }
      });
    }
    expect(dry).toBeGreaterThanOrEqual(-1e-5);
    expect(atGround).toBeGreaterThan(100);
    expect(seen).toBeGreaterThan(20_000);
    expect(highest).toBeGreaterThan(room.height - 0.5);
    if (level === 3) expect(highest).toBeGreaterThan(tipsAt[0]!.y);
  }, 60_000);
});

const screens = [[1440, 780, 345], [1095, 780, 0], [1152, 610, 314], [838, 610, 0], [915, 330, 314], [601, 330, 0], [740, 340, 314], [426, 340, 0]] as const;
const belowPlate = (w: number) => w <= 650 ? 136 : 92;

/** A mark must land in the part of the picture the visitor really sees.
 * Cast through its pin, against opaque solids in front of the marked object. */
describe('working at the foot of the banks', () => {
  it.each([1, 2, 3])('level %i: every slanted core can also be chosen with the pointer', async (level) => {
    const { scene: { marks } } = await shapes(level), { room, start, narrow } = rooms.fuelcell_plant.place(level);
    for (const [w, h, aside] of screens) for (const x of BANKS) for (const height of [0.114, 0.225, 0.3365]) {
      const p = bankAt(height * UNIT), eye = new SideView(room, start, narrow);
      eye.aside = aside; eye.resize(w, h);
      // At floor height a transformer can stand between us and the core.
      // Climb to the window, as for a real tap on the jacket.
      eye.bring(x + p.x, p.y);
      eye.x = x + p.x + (aside * eye.shot().tall) / (2 * h); eye.settle();
      const shot = eye.shot(), from = new T.Vector3(shot.x, shot.eye, shot.distance);
      const screenY = h / 2 - (shot.eye + (p.y - shot.eye) * shot.distance / (shot.distance - p.z) - shot.middle) * h / shot.tall;
      expect(screenY).toBeGreaterThan(belowPlate(w));
      expect(screenY).toBeLessThan(h);
      expect(pickMark(marks, new T.Ray(from, new T.Vector3(x + p.x, p.y, p.z).sub(from).normalize())), [level, w, x, height].join(' ')).toBe('desk-banks');
    }
  });

  it.each([1, 2, 3].flatMap((level) => [
    { level, state: 'running', patch: {} },
    { level, state: 'damage', patch: { condition: { hp: 50, maxHp: 100 } } },
    { level, state: 'repair', patch: { condition: { hp: 50, maxHp: 100, repairDueAt: 1 } } },
    { level, state: 'refit', patch: { status: 'retooling' } },
    { level, state: 'works', patch: { status: level === 3 ? 'demolishing' : 'constructing' } },
  ]))('level $level, $state: looks straight at each instrument without a wall, roof or stair in the way', async ({ level, patch, state }) => {
    const { root, scene: { marks } } = await shapes(level, { workforce: 100, patch });
    const { room, start, narrow } = rooms.fuelcell_plant.place(level), ray = new T.Raycaster(), blocked = new Set<string>();
    const structure = root.children.filter((o) => ['Deck', 'Turret and deck', 'Racks and house', 'Banks', 'Power wing', 'Work posts', 'Services', 'Saw and press', 'Vessels'].includes(o.name));
    for (const [w, h, aside] of screens) {
      const view = new SideView(room, start, narrow);
      view.aside = aside; view.resize(w, h);
      const sight = (pin: T.Vector3, key: string, box: T.Box3) => {
        const s = view.shot(), from = new T.Vector3(s.x, s.eye, s.distance);
        ray.set(from, pin.clone().sub(from).normalize());
        const hit = ray.intersectObjects(structure, true).find((h) => h.distance < from.distanceTo(pin) - 0.08);
        if (hit && !box.clone().expandByScalar(0.06).containsPoint(hit.point)) {
          blocked.add(w + ' ' + key + ' behind ' + hit.object.parent?.name + ' at ' + hit.point.toArray().map((n) => n.toFixed(1)).join(','));
        }
      };
      for (const [id, mark] of marks) mark.pins.forEach((pin, i) => {
        view.home(); bringMark(view, mark, pin, belowPlate(w));
        sight(pin, id + ' ' + i, mark.boxes[i]!);
      });
      view.home();
      if (state === 'running') for (const x of [PRESS.x, BANKS[0]!]) {
        const p = new T.Vector3(x, 1.18, LANE.z + 0.32);
        sight(p, 'first stack ' + x, new T.Box3().setFromCenterAndSize(p, new T.Vector3(1, 1, 0.6)));
      }
    }
    expect([...blocked]).toEqual([]);
  }, 90_000);
});

describe('access to the plant in height', () => {
  it.each([1, 2, 3])('level %i: can climb to each bracket and every glowing tip below the plate', (level) => {
    const { room, start, narrow } = rooms.fuelcell_plant.place(level), cap = bankAt(0.575 * UNIT, -0.45, 0.45);
    const points = BANKS.map((x) => ({ ...cap, x: x + cap.x }));
    if (level > 2) points.push(...tipsAt.map((p) => ({ ...p, y: tall(0.902) })));
    for (const [w, h, aside] of screens) for (const p of points) {
      const view = new SideView(room, start, narrow);
      view.aside = aside; view.resize(w, h);
      for (let i = 0; i < 4; i++) view.key('ArrowUp');
      view.x = p.x + (aside * view.shot().tall) / (2 * h); view.settle();
      const shot = view.shot(), k = shot.distance / (shot.distance - p.z);
      const x = w / 2 + ((p.x - shot.x) * k * h) / shot.tall, y = h / 2 - ((shot.eye + (p.y - shot.eye) * k - shot.middle) * h) / shot.tall;
      expect(x).toBeGreaterThan(16);
      expect(x).toBeLessThan(w - aside - 16);
      expect(y, w + ' by ' + h).toBeGreaterThan(belowPlate(w));
      expect(y).toBeLessThan(h - 12);
    }
  });

  it.each([1, 2, 3])('level %i: a roof over every working and waiting place, including the control house', (level) => {
    for (const making of [false, true]) for (const { stops, gather } of plantShift(level, 'a', making).shift.walkers) {
      for (const s of [...stops.filter((s) => !!s.rest), ...(gather ?? [])]) {
        expect(roofOver(s.x, s.z, level), JSON.stringify(s)).toBeGreaterThan((s.y ?? 0) + 1.9);
      }
    }
    for (const [x, z] of [[PRESS.x, LANE.z], [SAW.bed, LANE.z], [endOf(level) + BENCH_DX, BENCH.z]] as const) {
      for (const dx of [-1, 0, 1]) for (const dz of [-0.75, 0.75]) expect(roofOver(x + dx, z + dz, level)).toBeGreaterThanOrEqual(DECK.y);
    }
    for (const u of [-0.5, 0, 0.5]) for (const v of [-0.5, 0, 0.5]) {
      expect(roofOver(HOUSE.x + u * HOUSE.width, HOUSE.z + v * HOUSE.depth, level)).toBeGreaterThanOrEqual(HOUSE.top);
    }
  });
});
