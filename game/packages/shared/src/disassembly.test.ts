/** @spec docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 */
/** @verifies docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 | docs/GEAR_CATALOG.md §§1–6 */
import { describe, expect, it } from 'vitest';
import { ALL_GEAR_KEYS, disassemblyRefund, DISASSEMBLE_REFUND_FRACTION, GEAR } from './items.js';

describe('what recycling an accessory gives back', () => {
  it('is that share of its fabrication cost, good by good, for every article', () => {
    for (const key of ALL_GEAR_KEYS) {
      const cost = GEAR[key]!.fabricationCost as Record<string, number>;
      expect(disassemblyRefund(GEAR[key]!), key).toEqual(Object.fromEntries(
        Object.entries(cost).map(([good, tons]) => [good, tons * DISASSEMBLE_REFUND_FRACTION])));
    }
  });
});
