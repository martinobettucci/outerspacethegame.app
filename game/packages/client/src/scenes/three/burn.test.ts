/** @verifies docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
import { describe, expect, it } from 'vitest';
import { sampleBurn, type Burn } from './burn';

const POSE = ['rise', 'roll', 'pitch', 'surge', 'yaw'] as const;
const ALL = ['heat', 'thrust', 'brake', ...POSE] as const;
const fly = (d: number, e: number, t = e): Burn => sampleBurn(t, 0.37, d, e, 'flight', false);
const land = (d: number, e: number): Burn => sampleBurn(d + e, 0.37, d, e, 'coast', false);
const parked = sampleBurn(0, 0.37, 1, 0, 'parked', false);

describe('sampleBurn', () => {
  it('stays finite and bounded, including for invalid input', () => {
    for (const status of ['parked', 'hover', 'flight', 'coast', 'guest'] as const)
      for (const d of [NaN, 0, 0.1, 3, 40, 259200, Infinity])
        for (const seed of [0, 0.37, 0.5, 1])
          for (const e of [NaN, -1, 0, 0.05, 1, 2.7, 6, d / 2, d - 1, d, Infinity]) {
            const b = sampleBurn(e * 1.3, seed, d, e, status, false);
            for (const k of ALL) expect(Number.isFinite(b[k])).toBe(true);
            for (const k of ['heat', 'thrust', 'brake'] as const) {
              expect(b[k]).toBeGreaterThanOrEqual(0);
              expect(b[k]).toBeLessThanOrEqual(1);
            }
            for (const k of ['roll', 'pitch', 'yaw'] as const) expect(Math.abs(b[k])).toBeLessThan(0.14);
            expect(b.rise).toBeGreaterThanOrEqual(0);
            expect(b.rise).toBeLessThanOrEqual(0.08);
            expect(Math.abs(b.surge)).toBeLessThanOrEqual(0.38);
          }
  });

  it('has continuous velocity from parked through flight, settle and rest', () => {
    const d = 30,
      dt = 0.002;
    const at = (t: number): Burn => (t < 0 ? parked : t <= d ? fly(d, t) : land(d, t - d));
    let a = at(-2 * dt),
      b = at(-dt),
      worst = 0;
    for (let i = 0; i * dt < d + 6; i++) {
      const c = at(i * dt);
      for (const k of ALL) worst = Math.max(worst, Math.abs(c[k] - 2 * b[k] + a[k]) / dt);
      a = b;
      b = c;
    }
    expect(worst).toBeLessThan(0.02);
  });

  it.each([0.1, 8, 86400])('joins flight to coast at rest velocity (%s s)', (d) => {
    const h = 1e-5,
      end = fly(d, d),
      start = land(d, 0);
    for (const k of ALL) {
      expect(start[k]).toBeCloseTo(end[k], 9);
      expect(Math.abs(end[k] - fly(d, d - h)[k]) / h).toBeLessThan(0.01);
      expect(Math.abs(land(d, h)[k] - start[k]) / h).toBeLessThan(0.01);
    }
  });

  it.each([0.1, 1, 8, 60])('limits visual speed and orders phases (%s s)', (d) => {
    const n = 4000,
      seen = new Set<string>();
    let prev = fly(d, 0),
      fastest = 0;
    for (let i = 0; i <= n; i++) {
      const b = fly(d, (d * i) / n);
      for (const k of POSE) fastest = Math.max(fastest, (Math.abs(b[k] - prev[k]) * n) / d);
      seen.add(b.phase);
      prev = b;
    }
    expect(fastest).toBeLessThan(1);
    expect([...seen]).toEqual(['preheat', 'launch', 'cruise', 'brake']);
  });

  it('keeps real-time stages on a three-day flight', () => {
    const d = 259200;
    expect(fly(d, 0.6)).toMatchObject({ phase: 'preheat', thrust: 0 });
    expect(fly(d, 1.19)).toMatchObject({ phase: 'preheat', thrust: 0 });
    expect(fly(d, 1.19).heat).toBeGreaterThan(0.99);
    expect(fly(d, 2.4).pitch).toBeGreaterThan(0.02);
    for (let t = 0; t < 30; t += 0.1) expect(Math.abs(fly(d, d / 2, t).thrust - 0.66)).toBeLessThan(0.031);
    expect(fly(d, d - 1.3)).toMatchObject({ phase: 'brake' });
    expect(fly(d, d - 1.3).brake).toBeGreaterThan(0.9);
  });

  it('cuts off hot, rebounds with decay, then rests exactly', () => {
    expect(land(60, 0)).toMatchObject({ thrust: 0, brake: 0, phase: 'settle' });
    expect(land(60, 0.3).heat).toBeGreaterThan(0.7);
    expect(land(60, 3).heat).toBeLessThan(0.15);
    expect(land(60, 0.654).rise).toBeLessThan(0.001);
    expect(land(60, 1.3).rise).toBeGreaterThan(0.005);
    expect(land(60, 2.62).rise).toBeLessThan(land(60, 1.3).rise);
    for (const e of [5, 50]) expect(land(60, e)).toEqual(parked);
    expect(sampleBurn(99, 0.8, 1, 7, 'guest', false)).toEqual(parked);
  });

  it('drifts slowly in hover and suppresses movement when reduced', () => {
    const rises: number[] = [];
    for (let t = 0; t < 120; t += 0.25) {
      const b = sampleBurn(t, 0.37, 1, 0, 'hover', false);
      for (const k of POSE) expect(Math.abs(b[k])).toBeLessThanOrEqual(0.0201);
      rises.push(b.rise);
      const r = sampleBurn(t, 0.37, 20, 10, 'flight', true);
      for (const k of POSE) expect(r[k]).toBe(0);
      expect(r.thrust).toBe(sampleBurn(0, 0.37, 20, 10, 'flight', true).thrust);
    }
    expect(Math.max(...rises) - Math.min(...rises)).toBeGreaterThan(0.004);
    expect(sampleBurn(9, 0.1, 1, 0, 'hover', false)).not.toEqual(sampleBurn(9, 0.9, 1, 0, 'hover', false));
  });
});
