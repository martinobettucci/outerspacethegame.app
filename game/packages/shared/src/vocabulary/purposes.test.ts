/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/GEAR_CATALOG.md §§1–6 */
/** @verifies docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/GEAR_CATALOG.md §§1–6 */
import { describe, expect, it } from 'vitest';
import { ALL_BUILDING_KEYS } from '../buildings.js';
import { ALL_GEAR_KEYS, GEAR } from '../items.js';
import { ALL_HULL_KEYS } from '../ships.js';
import { ALL_UNIT_KEYS } from '../units.js';
import { purposeOf, type PurposeKind } from './purposes.js';

const catalogues: [PurposeKind, readonly string[]][] = [
  ['building', ALL_BUILDING_KEYS],
  ['gear', ALL_GEAR_KEYS],
  ['unit', ALL_UNIT_KEYS],
  // The probe is a craft the pad builds, outside the hulls of the yard.
  ['hull', [...ALL_HULL_KEYS, 'probe']],
];
/** An enhanced grade says what its base says, and every printed plan says one thing. */
const baseOf = (kind: PurposeKind, key: string) => {
  if (kind !== 'gear') return key;
  if (GEAR[key]?.design) return 'plan';
  return key.replace(/_enhanced$/, '');
};

describe('the sentence of every thing (§14.139)', () => {
  for (const [kind, keys] of catalogues) {
    it(`has one short plain sentence for every ${kind}, in both languages`, () => {
      for (const key of keys) {
        const en = purposeOf(kind, key, 'en');
        const fr = purposeOf(kind, key, 'fr');
        for (const text of [en, fr]) {
          expect(text, `${kind} ${key}`).not.toBe('');
          expect(text.length, `${kind} ${key}: ${text}`).toBeLessThanOrEqual(120);
          expect(text, `${kind} ${key}`).not.toMatch(/\d|_|;|—|–| - /);
          expect(text, `${kind} ${key}`).toMatch(/^\p{Lu}.*\.$/u);
          expect(text, `${kind} ${key}`).not.toContain("'");
        }
        expect(fr, `${kind} ${key}`).not.toBe(en);
      }
    });
  }

  it('gives no two different things the same sentence', () => {
    for (const lang of ['en', 'fr'] as const) {
      const seen = new Map<string, string>();
      for (const [kind, keys] of catalogues) {
        for (const key of keys) {
          const thing = `${kind}:${baseOf(kind, key)}`;
          const text = purposeOf(kind, key, lang);
          expect(seen.get(text) ?? thing, text).toBe(thing);
          seen.set(text, thing);
        }
      }
    }
  });

  it('keeps the sentence of the base for an enhanced grade and one for every plan', () => {
    expect(purposeOf('gear', 'bilge_purifier_enhanced', 'fr')).toBe(purposeOf('gear', 'bilge_purifier', 'fr'));
    expect(purposeOf('gear', 'plan_mine', 'en')).toBe(purposeOf('gear', 'plan_farm', 'en'));
  });

  it('says nothing of a thing it does not know', () => {
    expect(purposeOf('gear', 'nothing', 'en')).toBe('');
    expect(purposeOf('hull', 'nothing', 'fr')).toBe('');
  });
});
