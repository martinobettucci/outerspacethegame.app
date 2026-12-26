/** @verifies docs/BACKLOG.md#O2-44 | docs/GEAR_TABLE.md | docs/GEAR_CATALOG.md §§1–4 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GEAR } from '../items.js';
import { gearTable } from './gearTable.js';

const path = join(import.meta.dirname, '../../../../../docs/GEAR_TABLE.md');

describe('Table of every accessory and upgrade', () => {
  it('lists each article once, building plans aside', () => {
    const table = gearTable();
    for (const def of Object.values(GEAR))
      expect(table.split('`' + def.key + '`').length - 1, def.key).toBe(def.design ? 0 : 1);
  });

  it('gives the figures the game applies', () => {
    const row = (key: string) => gearTable().split('\n').find((line) => line.includes('`' + key + '`'))!;
    expect(row('heat_recycler')).toContain('hover fuel −15 %');
    expect(row('heat_recycler_enhanced')).toContain('hover fuel −25 %');
    expect(row('hydroponic_run')).toMatch(/10 T oxygen → 22 T .* in 12 h/);
    expect(row('electrolyzer_enhanced')).toContain('30 T water');
    expect(row('jump_primer_enhanced')).toContain('speed ×1.5 for 4.5 times as long');
    expect(row('fuel_l3')).toContain('tank +100 %');
    expect(row('cargo_l2')).toContain('containers ×3');
  });

  it('is the one in the documents', () => {
    if (process.env.UPDATE_GEAR_TABLE) writeFileSync(path, gearTable());
    expect(readFileSync(path, 'utf8')).toBe(gearTable());
  });
});
