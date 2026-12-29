/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** The mine in its real shapes: no line of sight of any screen ends in the void. */
import * as T from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { SHAFT, surfaceOf } from './minePlan';
import { rooms } from './rooms';
import { sampleMine } from './sampleRoom';
import { SideView } from './view';

vi.mock('../decodedPicture', () => ({ loadPicture: () => new Promise(() => undefined), readyForCard: () => new Promise(() => undefined), closePicture: () => undefined }));
beforeAll(() => {
  const pen = new Proxy({}, { get: (_, name) => (name === 'measureText' ? (s: string) => ({ width: s.length * 40 }) : () => ({ addColorStop: () => undefined })), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => pen }), createElementNS: () => ({ addEventListener: () => undefined }) });
});
afterAll(() => { vi.unstubAllGlobals(); });

async function shapes(level: number) {
  const [{ Matter }, { whole }, { Wardrobe }] = await Promise.all([import('./matter'), import('./pace'), import('./people')]);
  const matter = new Matter(), root = new T.Group(), plan = { ...sampleMine(level, 1, { workforce: 0 }), climate: 'temperate' as const };
  whole(rooms.mine.build({ matter, library: { finish() {} } as never, wardrobe: new Wardrobe(matter), climate: plan.climate, evening: false }, plan, root));
  root.updateMatrixWorld(true);
  return root;
}
const wide = [[1920, 860, 0], [1920, 520, 0], [2560, 860, 345], [1440, 780, 345], [915, 330, 314]] as const;

describe('sky, ground and rock', () => {
  it.each([1, 2, 3])('level %i: fill every screen from end to end, up and down, at the smallest zoom', async (level) => {
    const root = await shapes(level), { room, start, narrow, deep } = rooms.mine.place(level), view = new SideView(room, start, narrow, deep);
    // The large ones first: a ray that they stop needs no look at the thousand small parts.
    const big = root.children.filter((o) => ['Rock', 'Galleries', 'Sky', 'Yard', 'Hall floor', 'Roof', 'Hall'].includes(o.name)), ray = new T.Raycaster(), holes: string[] = [];
    expect(big).toHaveLength(7);
    let sky = 0, below = 0;
    for (const [w, h, aside] of wide) for (const end of [-1e3, 1e3]) for (const lift of [0, 0.5, 1]) {
      view.aside = aside; view.resize(w, h);
      view.zoom = view.min; view.x = end; view.lift = lift; view.settle();
      const s = view.shot(), from = new T.Vector3(s.x, s.eye, s.distance);
      for (let i = 0; i <= 20; i++) for (let j = 0; j <= 14; j++) {
        const at = new T.Vector3(s.x + (i / 10 - 1) * s.half, s.middle + (j / 14 - 0.5) * s.tall, 0);
        ray.set(from, at.clone().sub(from).normalize());
        const [hit] = ray.intersectObjects(big, true).length ? ray.intersectObjects(big, true) : ray.intersectObjects(root.children, true);
        if (!hit) holes.push(`${w} × ${h}, end ${end}, lift ${lift}: ${at.x.toFixed(1)} ${at.y.toFixed(1)}`);
        else if (hit.object.name === 'Sky') { sky++; expect(at.y).toBeGreaterThan(surfaceOf(level) - 0.2); }
        else if (at.y < -0.5) below++;
      }
    }
    expect(holes.slice(0, 12)).toEqual([]);
    expect(sky).toBeGreaterThan(100);
    expect(below).toBeGreaterThan(20);
  }, 60_000);
  it.each([1, 2, 3])('level %i: leave no slit between two walls of rock, from any side', async (level) => {
    const root = await shapes(level), { room, start, narrow, deep } = rooms.mine.place(level), view = new SideView(room, start, narrow, deep), S = surfaceOf(level), ray = new T.Raycaster(), slits: string[] = [];
    const rockOnly = root.children.filter((o) => ['Rock', 'Galleries'].includes(o.name));
    view.resize(1440, 780);
    // A slit is a centimetre or two wide: the sweep goes by one and a half, along the joints of the walls.
    for (const x of [2, start, 30]) for (const joint of [SHAFT.from, SHAFT.to, room.length]) for (let y = 0.8; y < S - 0.6; y += 2.2) {
      view.x = x; view.lift = 0.5; view.settle();
      const s = view.shot(), from = new T.Vector3(s.x, s.eye, s.distance);
      for (let at = joint - 0.45; at < joint + 0.45; at += 0.015) {
        ray.set(from, new T.Vector3(at, y, SHAFT.back).sub(from).normalize());
        if (!ray.intersectObjects(rockOnly, true).length) slits.push(`from ${s.x.toFixed(0)}: ${at.toFixed(2)} ${y.toFixed(1)}`);
      }
    }
    expect(slits.slice(0, 12)).toEqual([]);
  }, 60_000);
});
