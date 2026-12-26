/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–5 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { describe, expect, it } from 'vitest';
import {
  STARTER_INDUSTRY, STARTER_PRE_UNLOCKED, planetTechAvailability, TECH_NODES,
} from './techtree.js';

describe('Starter industrial floor', () => {
  it('keeps expeditions reachable without giving away technology or imposing a common ceiling', () => {
    const caps = new Set<number>();
    for (let i = 0; i < 2048; i++) {
      const own = planetTechAvailability(`simulation:starter:owner-${i}@atg.local:${i % 3}`);
      for (const key of STARTER_INDUSTRY) {
        if (!own.available.has(key) || !own.maxLevel.get(key)) throw Error(`Missing ${key} for ${i}`);
      }
      for (const key of own.available) {
        for (const required of TECH_NODES[key].prerequisites) {
          if (!own.available.has(required)) throw Error(`${key} lost ${required} for ${i}`);
        }
      }
      caps.add(own.maxLevel.get('shipyard')!);
    }
    expect(caps).toEqual(new Set([1, 2, 3]));
    expect(STARTER_INDUSTRY.filter(k => STARTER_PRE_UNLOCKED.includes(k))).toEqual([]);
  });

  it('keeps the normal masks for wild and bonus planets even with a deceptive suffix', () => {
    for (const kind of ['wild', 'bonus']) {
      const available = Array.from({ length: 128 }, (_, i) =>
        planetTechAvailability(`simulation:${kind}:pilot:starter:${i}@atg.local:1`).available);
      expect(available.some(keys => !keys.has('refinery'))).toBe(true);
      expect(available.some(keys => !keys.has('shipyard'))).toBe(true);
    }
  });
});
