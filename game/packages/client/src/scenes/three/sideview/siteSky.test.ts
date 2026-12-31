/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.238 */
/** @verifies docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.238 */
/** The sites in their real shapes: no line of sight of any screen ends in the void, and a full site stays in the budget. */
import * as T from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ALL_SITES, sampleSite } from './sampleRoom';
import { Matter } from './matter';
import { whole } from './pace';
import { Wardrobe } from './people';
import { budget, roomOf } from './rooms';
import { PIT } from './sitePlan';
import { SideView } from './view';

const asked = vi.hoisted(() => new Set<string>());
vi.mock('../decodedPicture', () => ({ loadPicture: (address: string) => { asked.add(address); return new Promise(() => undefined); }, readyForCard: () => new Promise(() => undefined), closePicture: () => undefined }));
beforeAll(() => {
  const pen = new Proxy({}, { get: (_, name) => (name === 'measureText' ? (s: string) => ({ width: s.length * 40 }) : () => ({ addColorStop: () => undefined })), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => pen }), createElementNS: () => ({ addEventListener: () => undefined }) });
});
afterAll(() => { vi.unstubAllGlobals(); });

const stages = ['grounds', 'structure', 'semi'] as const, done = { grounds: 2.45, structure: 5.95, semi: 9.95 };
function shapes(...[name, key, recipe, stage]: readonly [string, (typeof ALL_SITES)[number][1], string | null, (typeof stages)[number]]) {
  const matter = new Matter(), root = new T.Group(), plan = { ...sampleSite(key, stage, { id: name, recipe, done: done[stage], outside: { daylight: 0, fall: { kind: 'rain', strength: 1 } } }), folk: [3, 3, 2] as [number, number, number] }, kind = roomOf(plan);
  whole(kind.build({ matter, library: { finish() {} } as never, wardrobe: new Wardrobe(matter), climate: plan.climate, evening: false }, plan, root));
  root.updateMatrixWorld(true);
  return { root, plan, place: kind.place };
}
const wide = [[1920, 860, 0], [2560, 860, 345], [1440, 780, 345], [915, 330, 314], [390, 700, 0]] as const;

describe('sky, ground and pits', () => {
  it.each(ALL_SITES.flatMap(([name, key, recipe]) => stages.map((stage) => [name, key, recipe, stage] as const)))('%s (%s, %s), %s: fills every screen from end to end, and stays in the budget', (name, key, recipe, stage) => {
    const { root, place: { room, start, narrow } } = shapes(name, key, recipe, stage), view = new SideView(room, start, narrow);
    const big = root.children.filter((o) => ['Sky', 'Yard', 'Soil'].includes(o.name)), ray = new T.Raycaster(), holes: string[] = [];
    expect(big).toHaveLength(3);
    for (const [w, h, aside] of wide) for (const end of [-1e3, 1e3]) {
      view.aside = aside; view.resize(w, h);
      view.zoom = view.min; view.x = end; view.settle();
      const s = view.shot(), from = new T.Vector3(s.x, s.eye, s.distance);
      for (let i = 0; i <= 12; i++) for (let j = 0; j <= 9; j++) {
        const x = s.x + (i / 6 - 1) * s.half, y = s.middle + (j / 9 - 0.5) * s.tall;
        ray.set(from, new T.Vector3(x, y, 0).sub(from).normalize());
        if (!ray.intersectObjects(big, true).length && !ray.intersectObjects(root.children, true).length) holes.push(`${w} × ${h}, end ${end}: ${x.toFixed(1)} ${y.toFixed(1)}`);
      }
    }
    expect(holes.slice(0, 12)).toEqual([]);
    // The first view shows the feet of whoever works in a pit.
    view.aside = 345; view.resize(1440, 780); view.home();
    const s = view.shot(); expect(s.middle - s.tall / 2).toBeLessThan(-PIT.deep - 0.2);

    let parts = 0, triangles = 0;
    const buffers = new Set<T.BufferAttribute>();
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      const g = o.geometry as T.BufferGeometry;
      for (const a of [...Object.values(g.attributes), g.index]) if (a) buffers.add(a as T.BufferAttribute);
      parts++; triangles += (g.index ?? g.getAttribute('position')).count / 3 * (o instanceof T.InstancedMesh ? o.count : 1);
    });
    expect(parts).toBeLessThanOrEqual(budget.parts); expect(triangles).toBeLessThanOrEqual(budget.triangles);
    expect([...buffers].reduce((n, a) => n + a.array.byteLength, 0)).toBeLessThanOrEqual(budget.shapes);
    expect([...asked].filter((f) => f.includes('/interiors/')).length).toBeLessThanOrEqual(budget.own);
    expect(asked.size).toBeLessThanOrEqual(budget.pictures);
  }, 60_000);
});
