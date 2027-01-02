/** @verifies docs/BACKLOG.md#O6-90 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { describe, expect, it } from 'vitest';
import { recipeName } from './catalogue';

describe('engine words', () => {
  it('translates engine recipes into engine words in both languages', () => {
    expect(recipeName('en', 'engine_cold')).toBe('cold engine');
    expect(recipeName('en', 'engine_hot')).toBe('hot engine');
    expect(recipeName('en', 'engine_gas')).toBe('gas engine');
    expect(recipeName('fr', 'engine_cold')).toBe('moteur froid');
    expect(recipeName('fr', 'engine_hot')).toBe('moteur chaud');
    expect(recipeName('fr', 'engine_gas')).toBe('moteur à gaz');
  });

  it('keeps steel_l as light steel and extract:ore without extract', () => {
    expect(recipeName('en', 'steel_l')).toBe('light steel');
    expect(recipeName('en', 'extract:ore')).toBe('ore');
    expect(recipeName('fr', 'extract:ore')).toBe('minerai');
    expect(recipeName('en', 'extract:iron')).not.toContain('extract');
  });
});
