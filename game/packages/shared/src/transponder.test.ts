/** @verifies docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DIPLOMACY.md §4 | docs/DAT.md §14.135 */
import { describe, expect, it } from 'vitest';
import { GEAR } from './items.js';
import { ACCESSORY_NODES } from './techtree.js';
import { carriesTransponder, transponderAudience, type TransponderRelation, type TransponderShip } from './transponder.js';

const stranger: TransponderRelation = { captain: false, friend: false, faction: false, blocked: false };
const friend = { ...stranger, friend: true };
const peer = { ...stranger, faction: true };
const ship = (over: Partial<TransponderShip> = {}): TransponderShip => ({
  on: true, accessories: ['beacon_transponder'], status: 'hovering', followShipId: null, ...over,
});
const enhanced = ship({ accessories: ['beacon_transponder_enhanced'] });

describe('beacon transponder, the item', () => {
  it('has both grades in the observation slot, made at the observation station', () => {
    for (const key of ['beacon_transponder', 'beacon_transponder_enhanced']) {
      expect(GEAR[key]).toMatchObject({ kind: 'accessory', slot: 'obs', fabricator: 'obs_station' });
    }
    expect(GEAR.beacon_transponder).toMatchObject({
      fabricationCost: { silicon: 20, gold: 5 }, fabricationHours: 24,
      installCost: { steel_l: 10 }, installHours: 12,
    });
    expect(GEAR.beacon_transponder_enhanced).toMatchObject({
      fabricationCost: { silicon: 40, gold: 10 }, fabricationHours: 48, fabricatorMinLevel: 3,
    });
    expect(ACCESSORY_NODES).toContain('gear_beacon_transponder');
  });
});

describe('beacon transponder, who sees what', () => {
  it('shows a friend the ship, with either grade', () => {
    expect(transponderAudience(ship(), friend)).toBe('friend');
    expect(transponderAudience(enhanced, friend)).toBe('friend');
  });
  it('shows the faction only with the enhanced grade', () => {
    expect(transponderAudience(ship(), peer)).toBeNull();
    expect(transponderAudience(enhanced, peer)).toBe('faction');
    expect(transponderAudience(enhanced, { ...peer, friend: true })).toBe('friend');
  });
  it('hides from a stranger, a blocked captain and its own captain', () => {
    expect(transponderAudience(enhanced, stranger)).toBeNull();
    expect(transponderAudience(enhanced, { ...friend, faction: true, blocked: true })).toBeNull();
    expect(transponderAudience(enhanced, { ...friend, captain: true })).toBeNull();
  });
  it('hides when off, without the part, or when the hull is put away', () => {
    expect(transponderAudience(ship({ on: false }), friend)).toBeNull();
    expect(transponderAudience(ship({ accessories: ['signal_mirror'] }), friend)).toBeNull();
    for (const status of ['warehoused', 'derelict']) {
      expect(transponderAudience(ship({ status }), friend)).toBeNull();
    }
    expect(transponderAudience(ship({ status: 'docked', followShipId: 'carrier' }), friend)).toBeNull();
    expect(transponderAudience(ship({ status: 'hovering', followShipId: 'leader' }), friend)).toBe('friend');
    for (const status of ['idle', 'docked', 'transit', 'stranded']) {
      expect(transponderAudience(ship({ status }), friend)).toBe('friend');
    }
  });
  it('reads the part off the accessory list', () => {
    expect(carriesTransponder([])).toBe(false);
    expect(carriesTransponder(['beacon_transponder_enhanced'])).toBe(true);
  });
});
