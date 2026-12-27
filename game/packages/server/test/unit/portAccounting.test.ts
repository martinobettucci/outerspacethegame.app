/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @verifies docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
import { describe, expect, it } from 'vitest';
import type { PortLine, ResourceBundle } from '@atg/shared';
import { allocation, balanceAt, combine, fraction, less, type Advance } from '../../src/services/portAccounting.js';

const line: PortLine = { service: 'repair', quantity: 10, price: { resource: 'ore', unitT: 1, heavyT: 2 } };
const paid = { ore: 6, fuel_hot: 7 };
const start = Date.UTC(2026, 11, 27);
const order: Advance = { line, paid, materials: { steel_l: 0.3, steel_h: 0.1 },
  served: 0, rate: 10, at: start, started: start };

function conserved(before: ResourceBundle, ...parts: ResourceBundle[]) {
  const full = combine(...parts);
  for (const [resource, tonnes] of Object.entries(before)) {
    expect(full[resource as keyof ResourceBundle]).toBeCloseTo(tonnes, 12);
  }
  expect(Object.values(full).every(t => Number.isFinite(t) && t >= 0)).toBe(true);
}

describe.each([1, 3600])('workshop and berth at ×%i', (speed) => {
  const day = 86_400_000 / speed;
  it('keeps the floor in each steel, light before heavy, and stops short without inventing supplies', () => {
    const steel = allocation(10, { steel_l: 2, steel_h: 2 }, { steel_l: 1.7, steel_h: 1.9 });
    expect(steel.steel_l).toBeCloseTo(0.3);
    expect(steel.steel_h).toBeCloseTo(0.1);
    expect(allocation(2, { steel_l: 2, steel_h: 2 }, {})).toEqual({ steel_l: 0.2 });
    expect(allocation(10, {}, { steel_l: 4 })).toEqual({});
    const end = balanceAt(order, start + 40 * day, day);
    expect(end.delivered).toBeCloseTo(5);
    expect(end.done).toBe(true);
    expect(end.end).toBe(start + day / 2);
    expect(end.earned.ore).toBeCloseTo(6 * 7 / 20);
    conserved(paid, end.earned, end.unearned);
    conserved(order.materials, end.used, end.unused);
  });

  it('gives back a proportional part of each payment and both unused steels on early departure', () => {
    const now = balanceAt(order, start + day / 10, day);
    expect(now.delivered).toBeCloseTo(1);
    expect(now.done).toBe(false);
    expect(now.unearned.fuel_hot).toBeCloseTo(7 * 19 / 20);
    expect(now.unused.steel_l).toBeCloseTo(0.2);
    expect(now.unused.steel_h).toBeCloseTo(0.1);
    conserved(paid, now.earned, now.unearned);
    conserved(order.materials, now.used, now.unused);
  });

  it('does not make a phantom return for exactly three points paid and fitted', () => {
    const full = { ...order, materials: { steel_l: 0.3 }, paid: { ore: 3 },
      line: { ...line, quantity: 3, price: { resource: 'ore' as const, unitT: 1 } } };
    const done = balanceAt(full, start + day, day);
    expect(done.delivered).toBe(3);
    expect(done.earned).toEqual({ ore: 3 });
    expect(done.unearned).toEqual({});
    expect(done.unused).toEqual({});
    const short = balanceAt({ ...full, materials: { steel_l: 0.3 - 1e-10 } }, start + day, day);
    expect(short.unearned.ore).toBeGreaterThan(0);
    conserved(full.paid, short.unearned, short.earned);
  });

  it('settles the old speed before restarting at the new speed', () => {
    const at = start + day / 5;
    const first = balanceAt(order, at, day);
    const next = balanceAt({ ...order, served: first.delivered, at, rate: 20 }, at + day / 10, day);
    expect(next.delivered).toBeCloseTo(4);
    expect(next.earned.fuel_hot).toBeCloseTo(7 * 5 / 20);
    expect(next.end).toBeCloseTo(at + day * 0.15);
    conserved(paid, first.earned, less(next.earned, first.earned), next.unearned);
  });

  it('books a day begun but never the next day after an early departure', () => {
    const visit: Advance = { ...order, materials: {}, line: { ...line, service: 'berth', quantity: 3 } };
    expect(balanceAt(visit, start, day).earned).toEqual(fraction(paid, 1 / 3));
    const b = balanceAt(visit, start + day, day);
    expect(b.delivered).toBe(2);
    expect(b.done).toBe(false);
    expect(b.next).toBe(start + 2 * day);
    conserved(paid, b.earned, b.unearned);
    expect(balanceAt(visit, start + 3 * day, day).done).toBe(true);
  });

  it('conserves a mixed payment through many materialisations including the last fraction', () => {
    for (let i = 0; i <= 144; i++) {
      const now = balanceAt(order, start + day * i / 144, day);
      conserved(order.materials, now.used, now.unused);
      conserved(paid, now.earned, now.unearned);
    }
  });
});
