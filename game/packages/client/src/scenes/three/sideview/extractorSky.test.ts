/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 */
/** The extractor in its real shapes: no line of sight of any screen ends in the void, and the spires follow the deposit. */
import { CRYSTAL_RESOURCES } from '@atg/shared';
import * as T from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { cuts } from '../architecture/factoryCycles';
import { breakOf, SPIRES, spiresOf } from './crystalPlan';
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
  return { root, scene };
}
const wide = [[1920, 860, 0], [1920, 520, 0], [2560, 860, 345], [1440, 780, 345], [915, 330, 314]] as const;

describe('sky, ground and walls of the extractor', () => {
  // An open gate looks out on the sky and the ground of the colony.
  it.each([1, 2, 3])('level %i: fill every screen from end to end, up and down, at the smallest zoom', async (level) => {
    const { root } = await shapes(level, { workforce: 100 }), { room, start, narrow } = rooms.crystal_extractor.place(level), view = new SideView(room, start, narrow);
    const big = root.children.filter((o) => ['Walls', 'Floor', 'Section', 'Sky', 'Yard', 'Ceiling'].includes(o.name)), ray = new T.Raycaster(), holes: string[] = [];
    expect(big.length).toBeGreaterThan(4);
    let out = 0;
    for (const [w, h, aside] of wide) for (const end of [-1e3, 1e3]) for (const lift of [0, 0.5, 1]) {
      view.aside = aside; view.resize(w, h);
      view.zoom = view.min; view.x = end; view.lift = lift; view.settle();
      const s = view.shot(), from = new T.Vector3(s.x, s.eye, s.distance);
      for (let i = 0; i <= 20; i++) for (let j = 0; j <= 14; j++) {
        const at = new T.Vector3(s.x + (i / 10 - 1) * s.half, s.middle + (j / 14 - 0.5) * s.tall, 0);
        // Under the floor is the cut slab that every ordinary hall shares.
        if (at.y < -0.25) continue;
        // A ray may slip along the very edge that two parts share. A hole is one from a centimetre beside it too.
        const look = (dx: number, dy: number) => { ray.set(from, at.clone().add(new T.Vector3(dx, dy, 0)).sub(from).normalize()); const near = ray.intersectObjects(big, true); return (near.length ? near : ray.intersectObjects(root.children, true))[0]; };
        const hit = look(0, 0) ?? look(0.01, 0.01);
        if (!hit) holes.push(`${w} × ${h}, end ${end}, lift ${lift}: ${at.x.toFixed(1)} ${at.y.toFixed(1)}`);
        else if (hit.object.name === 'Sky' || hit.object.parent?.name === 'Yard') out++;
      }
    }
    expect(holes.slice(0, 12)).toEqual([]);
    expect(out).toBeGreaterThan(10);
  }, 60_000);
});

describe('the spires in their real shapes', () => {
  it.each(CRYSTAL_RESOURCES)('%s: stand as high as the deposit is full, and leave only their stumps at its end', async (crystal) => {
    const { root, scene } = await shapes(3, { crystal, left: 1, workforce: 100 }), groups = root.children.filter((o) => o.name === 'Spires'), box = new T.Box3(), m = new T.Matrix4();
    const parts = groups.flatMap((g) => { const out: T.InstancedMesh[] = []; g.traverse((o) => { if (o instanceof T.InstancedMesh) out.push(o); }); return out; });
    const top = () => Math.max(...parts.flatMap((o) => { o.geometry.computeBoundingBox(); return Array.from({ length: o.count }, (_, i) => { o.getMatrixAt(i, m); return box.copy(o.geometry.boundingBox!).applyMatrix4(m).max.y; }); }));
    const { cap } = cuts[crystal], tall = SPIRES[0]!.tall * cap;
    let last = Infinity;
    for (const left of [1, 0.6, 0.2, 0.02]) {
      if (left < 1) expect(scene.read!(sampleExtractor(3, 1, { crystal, left }))).toBe(true);
      expect(parts.every((o) => o.count === spiresOf(3).length)).toBe(true);
      expect(Math.abs(top() - (breakOf(SPIRES[0]!, left, cap)[1] + tall))).toBeLessThan(0.12);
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
