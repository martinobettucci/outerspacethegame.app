/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @spec docs/BACKLOG.md#O1-59 | docs/INTERIORS.md */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-82 | docs/BACKLOG.md#O1-84 | docs/INTERIORS.md */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ALL_BUILDING_KEYS } from './buildings.js';
import { ALL_HULL_KEYS } from './ships.js';
import { ALL_UNIT_KEYS } from './units.js';

interface InteriorRow {
  number: number;
  key: string;
  unit: string;
  state: string;
}

/** | 1 | `waterworks` | Water plant | O1.59 | next | */
const ROW = /^\| (\d+) \| `([^`]+)` \|.*\| (O1\.\d+) \| ([^|]+) \|$/;

function parseInteriors(path: string): InteriorRow[] {
  return readFileSync(path, 'utf-8').split('\n').flatMap((line) => {
    const [, number, key, unit, state] = ROW.exec(line.trim()) ?? [];
    return number && key && unit && state ? [{ number: Number(number), key, unit, state }] : [];
  });
}

const INTERIORS_PATH = (() => {
  const root = fileURLToPath(new URL('../../../..', import.meta.url));
  const candidate = `${root}docs/INTERIORS.md`;
  if (!existsSync(candidate)) {
    throw new Error(
      `Cannot find docs/INTERIORS.md at ${candidate}. \`import.meta.url\` resolves to ${import.meta.url}`,
    );
  }
  return candidate;
})();

describe('docs/INTERIORS.md rows match code keys', () => {
  const parsed = parseInteriors(INTERIORS_PATH);

  it('serves the weapon foundry in row 22', () => {
    expect(parsed.find(r => r.number === 22)).toMatchObject({
      key: 'weapon_foundry', unit: 'O1.59', state: expect.stringMatching(/^served\b/),
    });
  });

  /* — O1.59: Buildings — */
  it('serves the solar field at row 30', () => {
    expect(parsed[29]).toMatchObject({ number: 30, key: 'solar_field', unit: 'O1.59', state: expect.stringMatching(/^served\b/) });
  });

  for (const key of ALL_BUILDING_KEYS) {
    it(`ALL_BUILDING_KEYS includes ${key} with unit O1.59`, () => {
      const matches = parsed.filter((r) => r.key === key && r.unit === 'O1.59');
      expect(matches.length, `missing O1.59 row for ${key}`).toBe(1);
    });
  }

  it('no O1.59 row for a key not in ALL_BUILDING_KEYS', () => {
    const allKeys = new Set<string>(ALL_BUILDING_KEYS);
    const o159Keys = parsed
      .filter((r) => r.unit === 'O1.59')
      .map((r) => r.key);
    const extra = o159Keys.filter((k) => !allKeys.has(k));
    expect(extra, `extra O1.59 keys: ${extra.join(', ')}`).toHaveLength(0);
  });

  /* — O1.82: Hulls (all hulls + 'personal' + 'probe') — */
  const expectedHullKeys = [...ALL_HULL_KEYS, 'personal', 'probe'];
  for (const key of expectedHullKeys) {
    it(`hull ${key} has unit O1.82`, () => {
      const matches = parsed.filter((r) => r.key === key && r.unit === 'O1.82');
      expect(matches.length, `missing O1.82 row for ${key}`).toBe(1);
    });
  }

  it('no O1.82 row for a key not in expected', () => {
    const expectedSet = new Set<string>(expectedHullKeys);
    const o182Keys = parsed
      .filter((r) => r.unit === 'O1.82')
      .map((r) => r.key);
    const extra = o182Keys.filter((k) => !expectedSet.has(k));
    expect(extra, `extra O1.82 keys: ${extra.join(', ')}`).toHaveLength(0);
  });

  /* — O1.84: Garrison units — */
  for (const key of ALL_UNIT_KEYS) {
    it(`ALL_UNIT_KEYS includes ${key} with unit O1.84`, () => {
      const matches = parsed.filter((r) => r.key === key && r.unit === 'O1.84');
      expect(matches.length, `missing O1.84 row for ${key}`).toBe(1);
    });
  }

  /* — Row numbers (1 … N without gaps) — */
  it('row numbers go from 1 to N without gap', () => {
    const nums = parsed.map((r) => r.number);
    for (let n = 0; n < nums.length; n++) {
      expect(nums[n], `gap in row numbers at position ${n}`).toBe(n + 1);
    }
  });

  /* — "N interiors: S served, T to do" under ## Count — */
  it('sentence "N interiors: S served, T to do" is consistent', () => {
    const content = readFileSync(INTERIORS_PATH, 'utf-8');
    const match = content.match(/(\d+) interiors:\s*(\d+)\s*served,\s*(\d+)\s*to do/);
    const served = parsed.filter((r) => /^(served|finished)/.test(r.state)).length;
    expect(match?.slice(1).map(Number), 'the sentence under "## Count"')
      .toEqual([parsed.length, served, parsed.length - served]);
  });
});
