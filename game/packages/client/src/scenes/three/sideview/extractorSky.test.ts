/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.207, 14.237 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.207, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 */
/** The extractor in its real shapes: its spires follow the deposit, and no line of sight of any screen ends in the void. */
import { CRYSTAL_RESOURCES } from '@atg/shared';
import * as T from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { cuts } from '../architecture/factoryCycles';
import { breakOf, crystalRoom, roofOver, spiresOf } from './crystalPlan';
import { rooms } from './rooms';
import { sampleExtractor } from './sampleRoom';
import { SideView } from './view';

vi.mock('../decodedPicture', () => ({ loadPicture: () => new Promise(() => undefined), readyForCard: () => new Promise(() => undefined), closePicture: () => undefined }));
beforeAll(() => {
  const pen = new Proxy({}, { get: (_, name) => (name === 'measureText' ? (s: string) => ({ width: s.length * 40 }) : () => ({ addColorStop: () => undefined })), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => pen }), createElementNS: () => ({ addEventListener: () => undefined }) });
});
afterAll(() => { vi.unstubAllGlobals(); });

async function shapes(level: number, options: Parameters<typeof sampleExtractor>[2] = {}) {
  const [{ Matter }, { whole }, { Wardrobe }] = await Promise.all([import('./matter'), import('./pace'), import('./people')]);
  const matter = new Matter(), root = new T.Group(), plan = sampleExtractor(level, 1, { workforce: 0, ...options });
  const scene = whole(rooms.crystal_extractor.build({ matter, library: { finish() {} } as never, wardrobe: new Wardrobe(matter), climate: plan.climate, evening: false }, plan, root));
  root.updateMatrixWorld(true);
  return { root, scene, plan };
}
describe('the spires in their real shapes', () => {
  it.each(CRYSTAL_RESOURCES)('%s: stand as high as the deposit is full, and leave only their stumps at its end', async (crystal) => {
    const { root, scene } = await shapes(3, { crystal, left: 1, workforce: 100 }), groups = root.children.filter((o) => o.name === 'Spires'), box = new T.Box3(), m = new T.Matrix4();
    const parts = groups.flatMap((g) => { const out: T.InstancedMesh[] = []; g.traverse((o) => { if (o instanceof T.InstancedMesh) out.push(o); }); return out; });
    const top = () => Math.max(...parts.flatMap((o) => { o.geometry.computeBoundingBox(); return Array.from({ length: o.count }, (_, i) => { o.getMatrixAt(i, m); return box.copy(o.geometry.boundingBox!).applyMatrix4(m).max.y; }); }));
    const { cap } = cuts[crystal], ends = (left: number) => Math.max(...spiresOf(3).map((s) => breakOf(s, left, cap)[1] + s.tall * cap));
    let last = Infinity;
    for (const left of [1, 0.6, 0.2, 0.02]) {
      if (left < 1) expect(scene.read!(sampleExtractor(3, 1, { crystal, left }))).toBe(true);
      expect(parts.every((o) => o.count === spiresOf(3).length)).toBe(true);
      expect(Math.abs(top() - ends(left))).toBeLessThan(0.12);
      expect(top()).toBeLessThan(last);
      last = top();
    }
    expect(scene.read!(sampleExtractor(3, 0, { crystal, left: 0 }))).toBe(true);
    expect(parts.every((o) => o.count === 0)).toBe(true);
    // A deposit read again, after a gap in the readings, stands up as it was.
    scene.read!(sampleExtractor(3, 1, { crystal, left: 0.6 }));
    expect(parts.every((o) => o.count === spiresOf(3).length)).toBe(true);
  });
});
const wide = [[1920, 860, 0], [1920, 520, 0], [2560, 860, 345], [1440, 780, 345], [915, 330, 314], [2400, 860, 0]] as const;

describe('sky, land and terrace', () => {
  it.each([[1, 100], [2, 100], [3, 100], [1, 0]])('level %i, crew %i: fill every screen from end to end, up and down, at the smallest zoom', async (level, workforce) => {
    const { root } = await shapes(level, { workforce }), { room, start, narrow } = rooms.crystal_extractor.place(level), view = new SideView(room, start, narrow);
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
    const { root } = await shapes(level, { workforce: 100 }), { room, start, narrow } = rooms.crystal_extractor.place(level), view = new SideView(room, start, narrow), ray = new T.Raycaster(), open: string[] = [];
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

  it.each([1, 3])('level %i: rain falls from over the highest view, and no drop is ever under a roof', async (level) => {
    const { root, scene: { tick } } = await shapes(level, {  outside: { daylight: 1, fall: { kind: 'rain', strength: 1 } } }), m = new T.Matrix4(), p = new T.Vector3(), room = crystalRoom(level);
    let highest = 0, seen = 0;
    for (let i = 0; i < 40; i++) {
      tick(0.13, () => true); root.updateMatrixWorld(true);
      root.traverseVisible((o) => {
        if (!(o instanceof T.InstancedMesh) || o.name !== 'Fall rain') return;
        for (let j = 0; j < o.count; j++) { o.getMatrixAt(j, m); if (!m.elements[0]) continue; p.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld); seen++; highest = Math.max(highest, p.y); expect(p.y).toBeGreaterThanOrEqual(roofOver(p.x, p.z, level) ?? 0); }
      });
    }
    expect(seen).toBeGreaterThan(20_000);
    expect(highest).toBeGreaterThan(room.height - 0.5);
  }, 60_000);
});
