/** @spec docs/BACKLOG.md#O1-54 | docs/DAT.md §14.68 */
/** @verifies docs/BACKLOG.md#O1-54 | docs/DAT.md §14.68 */
import { describe, expect, it } from 'vitest';
import { ReadingOrder } from './readingOrder';

describe('Order of repeated server readings', () => {
  it('shows each answer when every one is slower than the timer', () => {
    const order = new ReadingOrder();
    const first = order.begin();
    const second = order.begin();
    expect(order.settle(first)).toBe(true);
    const third = order.begin();
    expect(order.settle(second)).toBe(true);
    expect(order.settle(third)).toBe(true);
  });
  it('never goes back to an older answer, nor uses one twice', () => {
    const order = new ReadingOrder();
    const old = order.begin();
    const recent = order.begin();
    expect(order.settle(recent)).toBe(true);
    expect(order.settle(old)).toBe(false);
    expect(order.settle(recent)).toBe(false);
  });
  it('drops the reads that left before an order and keeps those that follow', () => {
    const order = new ReadingOrder();
    const before = order.begin();
    order.supersede();
    const after = order.begin();
    expect(order.settle(before)).toBe(false);
    expect(order.settle(after)).toBe(true);
  });
});
