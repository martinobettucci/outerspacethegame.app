/** @verifies docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/EXCHANGE.md §13.3 | docs/BALANCE_LOG.md Round 92 */
import { describe, expect, it } from 'vitest';
import { COMBAT } from '../combat.js';
import { battleCargoRound, pairedLosses, PRIZE_STUDY } from './battleCargoRound.js';

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
const rows = battleCargoRound();
const { near, far } = PRIZE_STUDY;
describe('Round 92, first to the surviving cargo', () => {
  it('tempts a single gun only on a short run with a full precious prize', () => {
    expect(rows).toHaveLength(360);
    const wins = rows.filter(r => r.gain > 0);
    expect(wins).toHaveLength(5);
    for (const r of wins) {
      expect(r).toMatchObject({ pc: near, raiders: 1, hauler: 'l', gun: 'l', good: 'gold', saved: false });
      expect(r.taken).toBeCloseTo(3.6);
      expect(r.gain).toBeCloseTo(3.8);
    }
    const test = (pc: number, share: number) => battleCargoRound(share).find(r =>
      r.pc === pc && r.guard === 'alone' && r.hauler === 'l' && r.gun === 'l' && r.raiders === 1 && r.good === 'gold')!;
    expect(test(far, COMBAT.cargoSurvival).gain).toBeCloseTo(-71.2);
    expect([0.05, 0.10, 0.125, 0.15, 0.20].map(share => +test(near, share).gain.toFixed(2)))
      .toEqual([-12.9, -4.55, 0.25, 3.8, 7]);
    expect(rows.filter(r => r.gun === 'm').every(r => r.taken === 0)).toBe(true);
  });

  it.each([[near, -82.34, -57.16, 39.89], [far, -165.30, -136.49, -18.66]])(
    'loses to hauling at %s pc even with a free collector', (pc, gain, ceiling, haul) => {
      const cases = rows.filter(r => r.pc === pc);
      expect(cases).toHaveLength(180);
      expect(mean(cases.map(r => r.gain))).toBeCloseTo(gain);
      expect(mean(cases.map(r => r.ceiling))).toBeCloseTo(ceiling);
      expect(mean(cases.map(r => r.haul))).toBeCloseTo(haul);
      for (const sample of [cases.filter(r => r.guard === 'alone'),
        ...(['s', 'm', 'l'] as const).map(h => cases.filter(r => r.hauler === h))]) {
        expect(mean(sample.map(r => r.ceiling))).toBeLessThan(mean(sample.map(r => r.haul)));
      }
    });

  it('loses even with every fragment against a pilot covering with a matching gun', () => {
    const cover = battleCargoRound(COMBAT.cargoSurvival, true);
    expect(cover).toHaveLength(72);
    expect(cover.every(r => r.saved && r.raidersLost === 1 && r.escortsLost === 1 && !r.taken)).toBe(true);
    expect(Math.max(...cover.map(r => r.ceiling))).toBeCloseTo(-129.25);
  });

  it('keeps the short and long runs unprofitable for up to three small raiders', () => {
    const light = battleCargoRound(COMBAT.cargoSurvival, false, ['s']);
    expect(light).toHaveLength(180);
    expect(light.every(r => r.saved && !r.taken && r.gain < 0)).toBe(true);
    expect(Math.max(...light.map(r => r.gain))).toBeCloseTo(-4);
    const cover = battleCargoRound(COMBAT.cargoSurvival, true, ['s']);
    expect(cover).toHaveLength(36);
    expect(cover.every(r => r.saved && r.raidersLost === 1 && r.escortsLost === 1 && !r.taken)).toBe(true);
    expect(Math.max(...cover.map(r => r.ceiling))).toBeCloseTo(-35.4);
  });

  it('loses on self-destruction and on the two legs of a transfer between two accounts', () => {
    const pairs = pairedLosses();
    expect(pairs).toHaveLength(6);
    expect(Math.max(...pairs.map(r => r.first))).toBeCloseTo(-48.214625);
    expect(pairs.map(r => r.relay)).toEqual(['civil_s', 'civil_s', 'civil_s', 'civil_s', 'cargo_m', 'cargo_m']);
    expect(Math.max(...pairs.map(r => r.both))).toBeCloseTo(-89.92056875, 6);
    expect(Math.max(...pairs.map(r => r.returned))).toBeCloseTo(0.54);
    expect(pairs.every(r => r.both < r.first && r.returned < r.received)).toBe(true);
  });
});
