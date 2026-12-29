/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 */
/** The smelter in its real shapes: no line of sight of any screen ends in the void. */
import * as T from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { rooms } from './rooms';
import { sampleSmelter } from './sampleRoom';
import { gateOf, GLAZED } from './smelterPlan';
import { SideView } from './view';

vi.mock('../decodedPicture', () => ({ loadPicture: () => new Promise(() => undefined), readyForCard: () => new Promise(() => undefined), closePicture: () => undefined }));
beforeAll(() => {
  const pen = new Proxy({}, { get: (_, name) => (name === 'measureText' ? (s: string) => ({ width: s.length * 40 }) : () => ({ addColorStop: () => undefined })), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => pen }), createElementNS: () => ({ addEventListener: () => undefined }) });
});
afterAll(() => { vi.unstubAllGlobals(); });

/** The hall at work without its people, or dark behind its shut gate. */
async function shapes(level: number, lit: boolean) {
  const [{ Matter }, { whole }, { Wardrobe }] = await Promise.all([import('./matter'), import('./pace'), import('./people')]);
  const matter = new Matter(), root = new T.Group(), plan = { ...sampleSmelter(level, 1, { workforce: lit ? 100 : 0 }), crew: 0, climate: 'temperate' as const };
  whole(rooms.smelter.build({ matter, library: { finish() {} } as never, wardrobe: new Wardrobe(matter), climate: plan.climate, evening: false }, plan, root));
  root.updateMatrixWorld(true);
  return root;
}
const wide = [[1920, 860, 0], [1920, 520, 0], [2560, 860, 345], [1440, 780, 345], [915, 330, 314]] as const;

describe('sky and ground', () => {
  it.each([[1, true], [2, true], [3, true], [1, false]] as const)('level %i, at work %s: fill every screen from end to end at the smallest zoom', async (level, lit) => {
    const root = await shapes(level, lit), { room, start, narrow, deep } = rooms.smelter.place(level), view = new SideView(room, start, narrow, deep);
    // The large ones first: a ray that they stop needs no look at the thousand small parts.
    const big = root.children.filter((o) => ['Sky', 'Yard', 'Floor', 'Walls', 'Roof', 'Section', 'Cut frame'].includes(o.name)), ray = new T.Raycaster(), holes: string[] = [];
    // Glass stops no look: what stands behind a pane is what is seen.
    const clear = root.children.filter((o) => !lit || o.name !== 'Gate and glass');
    let sky = 0;
    for (const [w, h, aside] of wide) for (const end of [-1e3, GLAZED.x, gateOf(level).x, 1e3]) {
      view.aside = aside; view.resize(w, h);
      view.zoom = view.min; view.x = end; view.settle();
      const s = view.shot(), from = new T.Vector3(s.x, s.eye, s.distance);
      for (let i = 0; i <= 24; i++) for (let j = 0; j <= 16; j++) {
        const at = new T.Vector3(s.x + (i / 12 - 1) * s.half, s.middle + (j / 16 - 0.5) * s.tall, 0);
        ray.set(from, at.clone().sub(from).normalize());
        const first = ray.intersectObjects(big, true), [hit] = first.length ? first : ray.intersectObjects(clear, true);
        if (!hit) holes.push(`${w} × ${h}, view ${end}: ${at.x.toFixed(1)} ${at.y.toFixed(1)}`);
        else if (hit.object.name === 'Sky') sky++;
      }
    }
    expect(holes.slice(0, 12)).toEqual([]);
    if (lit) expect(sky).toBeGreaterThan(50); else expect(sky).toBe(0);
  }, 60_000);
});
