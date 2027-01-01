/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { settleSigns } from '../../../interior/signs';
import { roomOf } from './rooms';
import { DECK, FURNACE, MAST, SKID, TAP, WHEEL } from './foundryPlan';
import { marksOf } from './foundryStores';
import { sampleFoundry } from './sampleRoom';
import { bringMark, pickMark } from './stage';
import { SideView } from './view';

// Both sides of the fold, including the space occupied by the camera.
const screens = [[1440, 780, 345], [1095, 780, 0], [1152, 610, 314], [838, 610, 0], [1280, 480, 314],
  [915, 330, 314], [601, 330, 0], [740, 340, 314], [1920, 860, 345], [780, 300, 314]] as const;
function project(view: SideView, { x, y, z }: { x: number; y: number; z: number }) {
  const s = view.shot(), k = s.distance / (s.distance - z);
  return { x: view.w / 2 + (x - s.x) * k * view.h / s.tall,
    y: view.h / 2 - (s.eye + (y - s.eye) * k - s.middle) * view.h / s.tall };
}

describe.each([1, 2, 3])('the two decks of the foundry at level %i', level => {
  const plan = sampleFoundry(level), marks = marksOf(plan);
  const { room, start, narrow, deep } = roomOf(plan).place;
  const board = roomOf(sampleFoundry(level, { item: 'salvo_router' })).place;
  it.each(screens)('%i × %i with %i px for the camera', (w, h, aside) => {
    const view = new SideView(room, start, narrow, deep);
    view.aside = aside;
    view.resize(w, h);
    const top = w === 601 ? 136 : 92, corner = aside ? { x: w - aside, y: h - 150 } : undefined;
    const signs = () => settleSigns([...marks].flatMap(([id, mark]) => {
      const { x, y } = project(view, mark.pins[0]!);
      return !id.startsWith('bulk-') && x > 0 && x < w && y > 0 && y < h ? [{ id, x, y: y - 20, width: 30 }] : [];
    }), 24, top, w, corner);
    // The opening shows the metal, the piece and the person at the tap,
    // with daylight above. The upper limit brings the cap into view.
    for (const point of [{ x: TAP.x, y: TAP.lip - 1, z: TAP.z }, { ...SKID, y: SKID.top + 2.43 },
      { ...WHEEL, y: DECK + 1.6 }]) {
      const { x, y } = project(view, point);
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(w);
      expect(y).toBeGreaterThan(80);
      expect(y).toBeLessThan(h);
      expect(corner && x >= corner.x && y >= corner.y).toBeFalsy();
    }
    const bench = new SideView(board.room, board.start, board.narrow, board.deep);
    bench.aside = aside;
    bench.resize(w, h);
    const router = project(bench, marks.get('pattern-salvo_router')!.pins[0]!);
    expect(router.x).toBeGreaterThan(30);
    expect(router.x).toBeLessThan(w - aside - 24);
    expect(router.y).toBeGreaterThan(top);
    expect(router.y).toBeLessThan(h);
    for (let i = 0; i < 6; i++) view.key('ArrowUp');
    const cap = project(view, level === 3 ? { ...MAST, y: MAST.top } : { ...FURNACE, y: FURNACE.stack });
    expect(cap.x).toBeGreaterThan(0);
    expect(cap.x).toBeLessThan(w);
    expect(cap.y).toBeGreaterThan(80);
    expect(cap.y).toBeLessThan(h);

    // At the widest cut the signs are closest together. Check the
    // actual rectangles, including the ones pushed below the plate.
    view.zoom = view.min;
    view.settle();
    const row = [...signs().values()];
    for (const [i, p] of row.entries()) for (const q of row.slice(0, i))
      expect(Math.abs(p.x - q.x) < 30 && Math.abs(p.y - q.y) < 24).toBe(false);

    expect(new Set(marks.keys())).toEqual(new Set(plan.objects.map(o => o.id)));
    for (const [id, mark] of marks) {
      const pin = mark.pins[0]!, stock = id.startsWith('bulk-');
      expect(mark.boxes[0]!.containsPoint(pin), id).toBe(true);
      view.home();
      bringMark(view, mark, pin, top);
      const { x, y } = project(view, pin), s = view.shot(), origin = new T.Vector3(s.x, s.eye, s.distance);
      expect(x, id).toBeGreaterThan(0);
      expect(x, id).toBeLessThan(w - aside);
      expect(y, id).toBeGreaterThanOrEqual(top - 1e-6);
      expect(y, id).toBeLessThan(h);
      expect(signs().has(id), id).toBe(!stock);
      // The stock inspection starts on the shelf itself, under the pin.
      const ray = new T.Ray(origin, new T.Vector3((x - w / 2) * s.tall / h,
        (h / 2 - y - (stock ? 6 : 1)) * s.tall / h, -s.distance).normalize());
      expect(pickMark(marks, ray), id).toBe(id);
      if (stock) for (const key of signs().values())
        expect(Math.abs(key.x - x) < 20 && Math.abs(key.y - y - 6) < 23, id).toBe(false);
    }
  });
});
