/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @spec docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 */
/** @verifies docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { describe, expect, it } from 'vitest';
import { depotRoom } from './depotPlan';
import { mineRoom, surfaceOf } from './minePlan';
import { PERSON } from './people';
import { portRoom, storeRoom } from './sidePlan';
import { FOV, SideView } from './view';

const rooms = [1, 2, 3].flatMap((n) => [portRoom(n), storeRoom(n), depotRoom(n)]);
const screens = [[1440, 900], [1152, 720], [700, 720], [390, 844], [844, 390]] as const;
const open = (room: (typeof rooms)[number], [w, h]: readonly [number, number]) => { const v = new SideView(room, 20); v.resize(w, h); return v; };
/** Height in pixels of somebody at the back of the work lane. */
const person = (v: SideView) => (PERSON * v.h) / (2 * Math.tan((FOV * Math.PI) / 360) * (v.shot().distance + 6.2));

describe('camera of a room seen from the side', () => {
  it.each(screens)('shows a person of at least 60 px at %i×%i, in every room', (w, h) => {
    for (const room of rooms) expect(person(open(room, [w, h])), JSON.stringify(room)).toBeGreaterThanOrEqual(60);
  });
  it.each(screens)('keeps the floor in the first picture and the whole height at the end of the zoom, at %i×%i', (w, h) => {
    for (const room of rooms) {
      const v = open(room, [w, h]), s = v.shot();
      expect(s.middle - s.tall / 2).toBeLessThan(-0.2);
      v.near(0);
      const all = v.shot();
      expect(all.middle - all.tall / 2).toBeLessThan(0);
      expect(all.middle + all.tall / 2).toBeGreaterThan(room.height);
    }
  });
  it('slides along the room and stops at its ends', () => {
    const v = open(storeRoom(1), [1152, 720]);
    v.key('End');
    expect(v.share).toBe(1);
    for (let i = 0; i < 40; i++) v.key('ArrowLeft');
    expect(v.share).toBe(0);
    v.key('Home');
    expect(v.x).toBe(20);
    expect(v.key('q')).toBe(false);
  });
  it('rises only when it is close, and never leaves the roof or the floor', () => {
    const v = open(portRoom(3), [1152, 720]);
    v.near(1);
    v.key('ArrowUp');
    expect(v.lift).toBe(0);
    v.near(2.6);
    for (let i = 0; i < 9; i++) v.key('ArrowUp');
    const s = v.shot();
    expect(s.middle + s.tall / 2).toBeCloseTo(portRoom(3).height + 0.55);
  });
  it('brings an object into the picture when the keyboard reaches it', () => {
    const v = open(storeRoom(3), [1152, 720]);
    v.bring(150, 9);
    const s = v.shot();
    expect(Math.abs(s.x - 150)).toBeLessThan(s.half);
    expect(9).toBeLessThan(s.middle + s.tall / 2);
  });
  it('keeps the same place and closeness when the window changes', () => {
    const v = open(portRoom(3), [1152, 720]);
    v.near(v.first * 1.4);
    v.x = 60;
    v.resize(900, 720);
    expect(v.x).toBe(60);
    expect(v.zoom / v.first).toBeCloseTo(1.4);
  });
});

describe('a room that goes down under the ground', () => {
  const deep = (level: number, [w, h]: readonly [number, number]) => { const v = new SideView(mineRoom(level), 12, 7.6, surfaceOf(level)); v.resize(w, h); return v; };
  it.each([...screens, [915, 330], [1920, 1080]] as const)('opens on its ground, with the hall over it and rock under it, and people of 60 px, at %i×%i', (w, h) => {
    for (const level of [1, 2, 3]) {
      const v = deep(level, [w, h]), s = v.shot(), ground = surfaceOf(level);
      expect(person(v)).toBeGreaterThanOrEqual(60);
      expect(ground).toBeGreaterThan(s.middle - s.tall / 2 + s.tall * 0.2);
      expect(ground).toBeLessThan(s.middle + s.tall / 2 - 2);
      // It shows more depth than a room of one floor would on the same screen.
      const flat = new SideView(mineRoom(level), 12, 7.6);
      flat.resize(w, h);
      expect(s.tall).toBeGreaterThanOrEqual(flat.shot().tall - 1e-9);
    }
  });
  it('goes down to its last gallery and up to its headframe with the keys, and Home brings the ground back', () => {
    const v = deep(3, [1152, 720]), first = v.shot().middle;
    for (let i = 0; i < 9; i++) v.key('ArrowDown');
    expect(v.shot().middle - v.shot().tall / 2).toBeLessThan(0);
    for (let i = 0; i < 9; i++) v.key('ArrowUp');
    expect(v.shot().middle + v.shot().tall / 2).toBeGreaterThan(mineRoom(3).height);
    v.key('Home');
    expect(v.shot().middle).toBeCloseTo(first);
  });
  it('looks at each floor from its own height: a floor never hides its people', () => {
    const v = deep(3, [1152, 720]);
    for (const lift of [0, 0.5, 1]) { v.lift = lift; v.settle(); expect(v.shot().eye).toBeCloseTo(v.shot().middle); }
  });
});
