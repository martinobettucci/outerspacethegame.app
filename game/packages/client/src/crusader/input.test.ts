/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @verifies docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import { expect, it, vi } from 'vitest';
import { PlanCamera } from '../scenes/three/orbit';
import { readDeck } from './manifest';
import { fullFleet, order } from '../testkit/crusader';
import { sampleBurn } from '../scenes/three/burn';
import { emissions } from './sound';

it('turns a second finger into zoom, keeps the midpoint and never mistakes the release for selection', () => {
  const events = new EventTarget();
  const fake = Object.assign(events, {
    focus() {}, setPointerCapture() {}, hasPointerCapture: () => false,
    getBoundingClientRect: () => ({ left: 30, top: 10 }),
  });
  const rig = new PlanCamera();
  rig.resize(600, 300, 3);
  const select = vi.fn();
  const detach = rig.attach(fake as unknown as HTMLElement, () => {}, { pinch: true, select });
  const touch = (type: string, id: number, x: number) => events.dispatchEvent(Object.assign(new Event(type), {
    pointerId: id, pointerType: 'touch', isPrimary: id === 1, button: 0, clientX: x + 30, clientY: 110,
  }));
  const start = rig.ground(150, 100);
  touch('pointerdown', 1, 100);
  touch('pointerdown', 2, 200);
  touch('pointermove', 2, 300);
  expect(rig.view.zoom).toBeCloseTo(2);
  expect(rig.project(start.x, start.z).x).toBeCloseTo(200);
  touch('pointerup', 2, 300);
  touch('pointerup', 1, 100);
  expect(select).not.toHaveBeenCalled();
  touch('pointerdown', 1, 101);
  touch('pointerup', 1, 101);
  expect(select).toHaveBeenCalledWith(101, 100);
  detach();
});

it('hears the actual order and engine from their own bearing, with no machine for a waiting bill', () => {
  const rig = new PlanCamera({ yaw: 0, tilt: 50 });
  rig.resize(800, 390, 2);
  const fleet = fullFleet(), thrust = sampleBurn(130, 0.1, 400, 130, 'flight', false);
  const hear = () => emissions(readDeck('Sillage', fleet)!, rig, thrust, 'hulls');
  expect(hear().map((e) => e.clip)).toEqual(['combat_l', 'hot', 'shipyard']);
  expect(hear()[2]!.selected).toBe(true);
  expect(hear()[0]!.x).toBeLessThan(0);
  rig.turn(180);
  expect(hear()[0]!.x).toBeGreaterThan(0);
  fleet[0]!.crusader!.orders = [order('unit', 'running')];
  expect(hear()[2]!.clip).toBe('military_district');
  expect(hear()[2]!.selected).toBe(false);
  fleet[0]!.crusader!.orders = [order('item', 'starved')];
  expect(hear().map((e) => e.clip)).toEqual(['combat_l', 'hot']);
});
