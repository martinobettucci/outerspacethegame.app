/** @verifies docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
import { describe, expect, it } from 'vitest';
import { FREE_GROUND_BUFFER, WAREHOUSE_L1_CAPACITY } from './units.js';
import { automaticStorage } from './privateStorage.js';

const display = { id: 'display', level: 3, public: true, guestParking: true };
const room = { id: 'store', level: 1, public: false };
const other = { id: 'other', level: 2, public: false, guestParking: true };
const occupied = (...pairs: [string | null, number][]) => new Map(pairs);

describe('Automatic storage', () => {
  for (const kind of ['s', 'm', 'l', 'items'] as const) {
    const cap = WAREHOUSE_L1_CAPACITY[kind];
    const buffer = FREE_GROUND_BUFFER[kind];
    it(`fills a private room before the buffer and never a public room for ${kind}`, () => {
      const stores = [display, room, other];
      expect(automaticStorage(kind, stores, new Map())).toEqual({
        available: 3 * cap + buffer, place: { id: room.id },
      });
      const used = occupied([room.id, cap], [display.id, cap], [other.id, 2 * cap - 1]);
      expect(automaticStorage(kind, stores, used).place?.id).toBe(other.id);
      used.set(other.id, 2 * cap);
      expect(automaticStorage(kind, stores, used).place).toEqual(buffer ? { id: null } : undefined);
      used.set(null, buffer);
      expect(automaticStorage(kind, stores, used).available).toBe(0);
      expect(automaticStorage(kind, [display], occupied([null, buffer])).place).toBeUndefined();
    });
  }

  it('respects named rooms, parking consent and the owner-only buffer', () => {
    const rooms = [display, room, other];
    const visitor = { guestParking: true, allowBuffer: false };
    expect(automaticStorage('s', rooms, new Map(), visitor).place?.id).toBe(other.id);
    expect(automaticStorage('s', [display, room], new Map(), visitor).place).toBeUndefined();
    expect(automaticStorage('s', rooms, new Map(), { requestedId: display.id }).place).toBeUndefined();
    expect(automaticStorage('s', rooms, new Map(), { requestedId: other.id }).place?.id).toBe(other.id);
  });

  it('keeps pending and displaced inventory against the private limit without counting display stock twice', () => {
    const used = occupied([null, FREE_GROUND_BUFFER.items], [room.id, WAREHOUSE_L1_CAPACITY.items - 3],
      ['inactive', 1], [display.id, 12]);
    expect(automaticStorage('items', [display, room], used, { reserved: 1 }).available).toBe(1);
    expect(automaticStorage('items', [display, room], used, { reserved: 2 }).place).toBeUndefined();
    used.set(null, FREE_GROUND_BUFFER.items + 2);
    expect(automaticStorage('items', [display, room], used).available).toBe(0);
  });
});
