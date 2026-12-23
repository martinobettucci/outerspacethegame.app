/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import { test, expect } from 'vitest';
import { EngineLog, plumeClock } from './exhaust';
import { buildVessel } from './vessels';
import { disposeTree } from './atelier';

const leg = {
  id: 'alpha',
  status: 'transit',
  mission: {
    originX: 0,
    originY: 1,
    destX: 5,
    destY: 7,
    destBodyId: null,
    departedAt: '2059-02-01T04:00:00Z',
    arrivesAt: '2059-02-01T04:00:20Z',
  },
};
const at = Date.parse(leg.mission.departedAt);
const idle = { ...leg, status: 'idle', mission: null };
test('bell preheat, flame, braking, loss of a course on polling and cooldown on the same timeline', () => {
  const jet = new EngineLog();
  const ship = buildVessel({ hullCategory: 'cargo', hullSize: 's' }, true, true);
  const control = plumeClock(ship);
  const plume = ship.getObjectByName('jet')!;
  const sample = (dt: number) => {
    const state = jet.sample(dt < 20 ? leg : idle, at + dt * 1000, dt, false);
    control(dt, state);
    return state;
  };
  expect(sample(1).heat).toBeGreaterThan(0.9);
  expect(plume.visible).toBe(false);
  expect(sample(6).thrust).toBeGreaterThan(0);
  expect(plume.visible).toBe(true);
  expect(sample(19).brake).toBeGreaterThan(0);
  expect(plume.visible).toBe(false);
  expect(sample(20).heat).toBeGreaterThan(0.5);
  expect(sample(21).phase).toBe('settle');
  expect(sample(25).phase).toBe('hover');
  expect(sample(26).heat).toBe(0);
  disposeTree(ship);
});
test('joining an escort in flight picks up the phase, boarding or changing ship never inherits thrust', () => {
  const jet = new EngineLog();
  const escort = { id: 's', followShipId: leg.id, status: 'hovering' };
  const result = jet.sample(escort, at + 9100, 15, true, leg);
  expect(result.phase).toBe('cruise');
  expect(result.rise).toBe(0);
  expect(jet.sample({ ...escort, status: 'docked' }, at + 9300, 15, false, leg).heat).toBe(0);
  expect(jet.sample(idle, at + 20100, 15, false).heat).toBe(0);
});
test('aborted flight cannot rekindle a drive after a future ETA', () => {
  const motion = new EngineLog();
  motion.sample(leg, at + 4000, 4, false);
  expect(motion.sample(idle, at + 6100, 6, false).phase).toBe('hover');
  expect(motion.sample(idle, at + 20100, 20, false).heat).toBe(0);
});
