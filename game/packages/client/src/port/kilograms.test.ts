/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.162 | docs/MANUAL_PLAN.md §10.139 */
/** @verifies docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.162 | docs/MANUAL_PLAN.md §10.139 */
import { describe, expect, it } from 'vitest';
import { EXCHANGE_MAX_T, PORT_SERVICES, isPortProvision } from '@atg/shared';
import { kgText, storedKg, wholeGramRoom } from './kilograms';

describe.each(['en', 'fr'] as const)('port fields in %s', lang => {
  it('round trips every service to a gram, including at the upper limit', () => {
    for (const service of PORT_SERVICES) {
      const basis = isPortProvision(service) ? 100 : 1000;
      for (const grams of [1, 2, 7, 101, 1000, 1001, 12345, 99_999, 1_000_001, EXCHANGE_MAX_T * basis * 1000 - 1]) {
        const input = (grams / 1000).toString();
        const raw = storedKg(input, service);
        expect(raw).toBe(grams / (1000 * basis));
        const text = kgText(raw, lang, service);
        expect(text).toBe(lang === 'fr' ? input.replace('.', ',') : input);
        expect(storedKg(text, service)).toBe(raw);
      }
    }
    expect(storedKg('2,501', 'water')).toBe(0.02501);
    expect(storedKg('2.501', 'repair')).toBe(0.002501);
    expect(storedKg('2,501')).toBe(0.002501);
    expect(storedKg(',001')).toBe(1e-6);
  });

  it('keeps a legacy price below a gram per 100 kg and an untouched private floor', () => {
    for (const prior of [1e-6, 0.00012345678912345678, 12345.678912345679]) {
      expect(storedKg(kgText(prior, lang, 'water'), 'water', prior)).toBe(prior);
      expect(storedKg(kgText(prior, lang), undefined, prior)).toBe(prior);
    }
    expect(kgText(1e-6, lang, 'water')).toBe(lang === 'en' ? '0.0001' : '0,0001');
    expect(storedKg('0.0002', 'water', 1e-6)).toBeNaN();
  });
});

it('refuses ambiguous signs and fractional grams, and never rounds the maximum over the shelf', () => {
  for (const text of ['', ' ', '-', ',', '.', '+3', '-1', '1,2.3', '1 234', '1e-3', '.0001', '1,0001', 'Infinity']) {
    expect(storedKg(text), text).toBeNaN();
  }
  expect(wholeGramRoom(0.15 - 0.14)).toBe(0.01);
  expect(wholeGramRoom(0.0020009)).toBe(0.002);
  expect(wholeGramRoom(0.00000099)).toBe(0);
  for (const n of [1, 17, 249, 1001, 4200, 12999, 50221]) expect(wholeGramRoom(n / 1e6)).toBe(n / 1e6);
});
