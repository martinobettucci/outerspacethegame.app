/** @verifies docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
import { describe, expect, it } from 'vitest';
import {
  CLAIM_RADIUS_PC, JUNK_FIELD_EPSILON_T, JUNK_NO_DUMP_STARTER_PC,
  canHoldClaim, claimInReach, isLiveJunk, protectedFromDumping,
} from './junk.js';

describe('O2.27 · dumping and live fields', () => {
  it('protects only a sole founding planet, strictly inside the exclusion zone', () => {
    const radius = JUNK_NO_DUMP_STARTER_PC;
    expect(protectedFromDumping(true, 1, radius - 0.001)).toBe(true);
    expect(protectedFromDumping(true, 1, radius)).toBe(false);
    expect(protectedFromDumping(true, 1, radius + 1)).toBe(false);
    expect(protectedFromDumping(true, 2, 0)).toBe(false);
    expect(protectedFromDumping(true, 0, 0)).toBe(false);
    expect(protectedFromDumping(false, 1, 0)).toBe(false);
  });

  it('uses the unrounded mass for disappearance', () => {
    expect(isLiveJunk(JUNK_FIELD_EPSILON_T)).toBe(false);
    expect(isLiveJunk(JUNK_FIELD_EPSILON_T + 0.001)).toBe(true);
    expect(isLiveJunk(JUNK_FIELD_EPSILON_T - 0.001)).toBe(false);
  });
});

describe('O2.27 · holding a salvage claim', () => {
  it('requires an independent stationary hull, a fitted rig and usable fuel', () => {
    const hull = { status: 'idle', claimRig: true, followShipId: null, fuelUnits: 1 };
    expect(canHoldClaim(hull)).toBe(true);
    expect(canHoldClaim({ ...hull, status: 'hovering' })).toBe(true);
    for (const status of ['docked', 'transit', 'stranded', 'derelict', 'colonizing', 'warehoused']) {
      expect(canHoldClaim({ ...hull, status })).toBe(false);
    }
    expect(canHoldClaim({ ...hull, claimRig: false })).toBe(false);
    expect(canHoldClaim({ ...hull, followShipId: 'host' })).toBe(false);
    expect(canHoldClaim({ ...hull, fuelUnits: 0 })).toBe(false);
    expect(canHoldClaim({ ...hull, fuelUnits: Number.NaN })).toBe(false);
  });

  it('includes the exact rim but never a more distant contact', () => {
    const here = { x: 0, y: 0 };
    expect(claimInReach(here, { x: CLAIM_RADIUS_PC, y: 0 })).toBe(true);
    expect(claimInReach(here, { x: CLAIM_RADIUS_PC, y: 0.001 })).toBe(false);
  });
});
