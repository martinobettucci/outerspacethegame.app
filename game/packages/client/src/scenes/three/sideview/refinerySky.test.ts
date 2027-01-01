/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 */
/** The refinery in its real shapes: no line of sight of any screen ends in the void. */
import * as T from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { skies } from './port';
import { BULB, bulbsAt, CABIN, COLUMN_A, COLUMN_B, coversAt, FAN, inletAt, PUMP, refineryRoom, ROOF_FAN, roofOver } from './refineryPlan';
import { rooms } from './rooms';
import { sampleRefinery } from './sampleRoom';
import { screens } from './refineryCheck';
import { bringMark, pickMark } from './stage';
import { SideView } from './view';

vi.mock('../decodedPicture', () => ({ loadPicture: () => new Promise(() => undefined), readyForCard: () => new Promise(() => undefined), closePicture: () => undefined }));
beforeAll(() => {
  const pen = new Proxy({}, { get: (_, name) => (name === 'measureText' ? (s: string) => ({ width: s.length * 40 }) : () => ({ addColorStop: () => undefined })), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => pen }), createElementNS: () => ({ addEventListener: () => undefined }) });
});
afterAll(() => { vi.unstubAllGlobals(); });

async function shapes(level: number, options: Parameters<typeof sampleRefinery>[2] = {}) {
  const [{ Matter }, { whole }, { Wardrobe }] = await Promise.all([import('./matter'), import('./pace'), import('./people')]);
  const matter = new Matter(), root = new T.Group(), plan = sampleRefinery(level, 1, { workforce: 0, ...options });
  const asked = vi.spyOn(matter, 'map');
  const scene = whole(rooms.refinery.build({ matter, library: { finish() {} } as never, wardrobe: new Wardrobe(matter), climate: plan.climate, evening: false }, plan, root));
  root.updateMatrixWorld(true);
  const maps = asked.mock.calls.map(([name]) => name);
  asked.mockRestore();
  return { root, scene, plan, maps };
}
const fixedParts = (root: T.Group) => root.children.filter((o) => ['Cabin and covers', 'Decks', 'Mains and exchangers', 'Bath and belt', 'Filling line and racks', 'Work posts', 'Vessels', 'Columns and bulbs'].includes(o.name));

/** A box enclosing a complete turn of a wheel or fan, computed from the actual vertices. */
function sweep(motor: T.Object3D, axis: 'x' | 'y') {
  const centre = motor.getWorldPosition(new T.Vector3()), v = new T.Vector3();
  let radius = 0, low = Infinity, high = -Infinity;
  motor.traverse((part) => {
    if (!(part instanceof T.Mesh)) return;
    const pos = part.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(part.matrixWorld).sub(centre);
      radius = Math.max(radius, Math.hypot(v[axis === 'x' ? 'y' : 'x'], v.z));
      low = Math.min(low, v[axis]); high = Math.max(high, v[axis]);
    }
  });
  const box = new T.Box3().expandByPoint(centre).expandByScalar(radius);
  box.min[axis] = centre[axis] + low; box.max[axis] = centre[axis] + high;
  return box;
}

function intrusions(parts: T.Object3D[], box: T.Box3) {
  const hits = new Set<string>(), triangle = new T.Triangle();
  for (const part of parts) part.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const g = o.geometry as T.BufferGeometry, pos = g.getAttribute('position');
    g.computeBoundingBox();
    if (!box.intersectsBox(g.boundingBox!.clone().applyMatrix4(o.matrixWorld))) return;
    const read = (v: T.Vector3, i: number) => v.fromBufferAttribute(pos, g.index ? g.index.getX(i) : i).applyMatrix4(o.matrixWorld);
    for (let i = 0; i < (g.index?.count ?? pos.count); i += 3) {
      read(triangle.a, i); read(triangle.b, i + 1); read(triangle.c, i + 2);
      if (box.intersectsTriangle(triangle)) { hits.add(part.name); break; }
    }
  });
  return [...hits];
}

const wide = [[1920, 860, 0], [1920, 520, 0], [2560, 860, 345], [1440, 780, 345], [915, 330, 314], [2400, 860, 0]] as const;

describe('sky, land and apron', () => {
  it.each(['cold', 'temperate', 'hot', 'poison'] as const)('shows the %s sky even when nobody serves', async (climate) => {
    const { maps, plan, root } = await shapes(1, { planet: { climate }, outside: { daylight: 0.6, fall: null } });
    expect(plan.crew).toBe(0);
    expect(maps).toContain(skies(climate, false));
    const sky = root.getObjectByName('Sky') as T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
    expect(sky.material.uniforms.day!.value).toBeCloseTo(0.6);
  }, 30_000);

  it.each([[1, 100], [2, 100], [3, 100], [1, 0]])('level %i, crew %i: fill every screen from end to end, up and down, at the smallest zoom', async (level, workforce) => {
    const { root } = await shapes(level, { workforce }), { room, start, narrow } = rooms.refinery.place(level), view = new SideView(room, start, narrow);
    // What lies behind the building first: a ray that it stops needs no look at the many parts of the place.
    const big = root.children.filter((o) => ['Sky', 'Yard'].includes(o.name)), ray = new T.Raycaster(), holes: string[] = [];
    // The sky and the land are no lamps of the building: they stay when nobody serves.
    expect(big).toHaveLength(2);
    // One sky between the ends. Mirroring the picture here splits a moon over the taller mast.
    const skyPlane = root.getObjectByName('Sky') as T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
    const uv = skyPlane.geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i) * skyPlane.material.uniforms.wide!.value + 0.1;
      expect(u).toBeGreaterThanOrEqual(0);
      expect(u).toBeLessThanOrEqual(1);
    }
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
    const { root } = await shapes(level, { workforce: 100 }), { room, start, narrow } = rooms.refinery.place(level), view = new SideView(room, start, narrow), ray = new T.Raycaster(), open: string[] = [];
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

  it.each([1, 2, 3])('level %i: the whole turn clears the roofs, pipes, tanks and posts', async (level) => {
    const { root } = await shapes(level), fixed = fixedParts(root);
    expect(fixed).toHaveLength(8);
    const valves = bulbsAt(level).map((x, i) => ['Inlet ' + i, 'y', inletAt(x)] as const);
    for (const [name, axis, centre] of [['Roof fan', 'y', ROOF_FAN], ['Cooler fan', 'y', FAN], ['Return pump', 'x', PUMP], ...valves] as const) {
      const motor = root.getObjectByName(name);
      if (name === 'Cooler fan' && level === 1) { expect(motor).toBeUndefined(); continue; }
      expect(motor?.position.toArray(), name).toEqual([centre.x, centre.y, centre.z]);
      const box = sweep(motor!, axis);
      const diameter = box.max.z - box.min.z;
      expect(diameter, name).toBeGreaterThan(1.95 * centre.radius);
      expect(diameter, name).toBeLessThan(2.01 * centre.radius);
      expect(intrusions(fixed, box), name).toEqual([]);
    }
  }, 60_000);

  it.each([1, 2, 3])('level %i: every target is in front of the panel and on exposed metal or glass', async (level) => {
    const { root, scene: { marks } } = await shapes(level, { workforce: 100, stock: { crystal_cold: 0, silicon: 0, fuel_cells: 0 } });
    const { room, start, narrow } = rooms.refinery.place(level), view = new SideView(room, start, narrow);
    const fixed = fixedParts(root);
    for (const [w, h, aside] of screens) {
      view.aside = aside; view.resize(w, h);
      for (const [id, mark] of marks) for (const [i, pin] of mark.pins.entries()) {
        view.home(); bringMark(view, mark, pin, w === 601 ? 136 : 92);
        const shot = view.shot(), from = new T.Vector3(shot.x, shot.eye, shot.distance);
        const ray = new T.Raycaster(from, pin.clone().sub(from).normalize()), hit = ray.intersectObjects(fixed, true)[0];
        const at = w + ' × ' + h + ', ' + id + ' ' + i;
        const x = w / 2 + (pin.x - shot.x) * shot.distance / (shot.distance - pin.z) * h / shot.tall;
        expect(x, at).toBeGreaterThan(12);
        expect(x, at).toBeLessThan(w - aside - 12);
        expect(pickMark(marks, ray.ray), at).toBe(id);
        // The first solid reached by this shot is the target itself, even with empty shelves.
        expect(hit && mark.boxes[i]!.clone().expandByScalar(0.04).containsPoint(hit.point), at).toBe(true);
      }
    }
  }, 60_000);

  it.each([1, 2, 3].flatMap(level => (['rain', 'snow', 'dust'] as const).map(kind => ({ level, kind }))))('level $level: $kind falls from above the highest view and stops at the roof', async ({ level, kind }) => {
    const { root, scene: { tick } } = await shapes(level, { outside: { daylight: 1, fall: { kind, strength: 1 } } }), m = new T.Matrix4(), p = new T.Vector3(), room = refineryRoom(level);
    // Measure real drop corners against the roof plates, independently of the weather mask.
    const roofs = [{ from: CABIN.from - 0.18, to: CABIN.to + 0.18, back: CABIN.back - 0.15, front: CABIN.front + 0.15, over: CABIN.over }, ...coversAt(level)];
    const tanks = bulbsAt(level).map(x => new T.Sphere(new T.Vector3(x, BULB.y, BULB.z), BULB.radius - 1e-5));
    const drums = [COLUMN_A, COLUMN_B], axis = new T.Vector3(), drop = new T.Box3(), half = new T.Vector3();
    let highest = 0, seen = 0, below = 0, clipped = 0, inside = 0;
    for (let i = 0; i < 40; i++) {
      tick(0.13, () => true); root.updateMatrixWorld(true);
      root.traverseVisible((o) => {
        if (!(o instanceof T.InstancedMesh) || o.name !== 'Fall ' + kind) return;
        o.geometry.computeBoundingBox();
        o.geometry.boundingBox!.getSize(half).multiplyScalar(0.5);
        for (let j = 0; j < o.count; j++) {
          o.getMatrixAt(j, m);
          if (!m.elements[0]) continue;
          p.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld);
          seen++; highest = Math.max(highest, p.y);
          // Independent of the mask, the whole drop also clears the round shells.
          drop.min.copy(p).sub(half); drop.max.copy(p).add(half);
          if (tanks.some(tank => drop.intersectsSphere(tank))
            || drums.some(c => drop.min.y < c.top && drop.distanceToPoint(axis.set(c.x, p.y, c.z)) < c.radius - 1e-5)) inside++;
          if (p.y - half.y < (roofOver(p.x, p.z, level) ?? 0) - 1e-5) below++;
          if (roofs.some(c => p.x + half.x > c.from && p.x - half.x < c.to && p.z + half.z > c.back
            && p.z - half.z < c.front && p.y - half.y < c.over - 1e-5)) clipped++;
        }
      });
    }
    expect(seen).toBeGreaterThan(20_000);
    expect(below).toBe(0);
    expect(clipped).toBe(0);
    expect(inside).toBe(0);
    expect(highest).toBeGreaterThan(room.height - 0.5);
  }, 60_000);
});
