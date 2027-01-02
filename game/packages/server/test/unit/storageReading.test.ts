/** @verifies docs/BACKLOG.md#O6-27 | docs/BACKLOG.md §P2 “Fungible storage” and “Efficiency engine” | docs/DESIGN_GUIDE.md §3.3b/§3.4 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §5/§8/§14.3 | docs/MANUAL_PLAN.md §5/§6 */
import { GAME_DAY_SECONDS, STORAGE_EDGE_FRACTIONS, storageBrake } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import { computeRates, storageReading } from '../../src/sim/production.js';

const now = Date.UTC(2026, 11, 24);
const cap = 1_000;

function read(ready: number, pooledT: number, net: number, scale = 1) {
  const stocks = { ore: ready };
  const rates = computeRates({
    stocks, pooledT, storageCapT: cap,
    planetMultiplier: 1, population: 0, deposits: {}, industries: [],
  });
  // Two opposing flows exercise the aggregate before per-resource display rounding.
  rates.stockRates = { ore: 8 + net, water: -8 };
  return storageReading({ stocks, pooledT, storageCapT: cap, rates }, now, scale);
}

describe('storage on the owner ledger and simulation clock', () => {
  it.each([1, 3600, 7200])('counts the pool once and scales the next crossing once at ×%i', (scale) => {
    const reading = read(595, 100, 10, scale);
    expect(reading).toEqual({
      storageUsedT: 695, storagePooledT: 100, storageCapT: cap, storageU: 0.695,
      storageNext: { u: 0.7, atMs: now + GAME_DAY_SECONDS * 1000 / (2 * scale) },
    });
  });

  it('moves to the next rising edge exactly on a boundary', () => {
    expect(STORAGE_EDGE_FRACTIONS).toEqual([0.7, 0.85, 1]);
    expect(read(600, 100, 1).storageNext?.u).toBe(0.85);
    expect(read(750, 100, 1).storageNext?.u).toBe(1);
    expect(read(900, 100, 1).storageNext).toBeNull();
    expect(read(1000, 100, -1)).toMatchObject({ storageU: 1.1, storageNext: null });
  });

  it.each([0, -2, 1e-10])('gives a threshold without a date at net %f', (net) => {
    expect(read(720, 20, net).storageNext).toEqual({ u: 0.85, atMs: null });
  });

  it('keeps the production factor above zero until the actual cap and rounds the instant up', () => {
    const reading = read(899.9999, 100, 10, 7200);
    expect(reading.storageU).toBeCloseTo(0.9999999, 10);
    expect(storageBrake(reading.storageU)).toBeGreaterThan(0);
    expect(reading.storageNext).toEqual({ u: 1, atMs: now + 1 });
  });

  it('does not round away a slow net flow or a small gap in the stock', () => {
    const next = read(599.999, 100, 0.002, 3600).storageNext;
    expect(next?.u).toBe(0.7);
    expect(next?.atMs).toBeCloseTo(now + 12_000, -1);
  });

  it('does not publish a non-representable date', () => {
    expect(read(0, 0, 2e-9).storageNext).toEqual({ u: 0.7, atMs: null });
  });
});
