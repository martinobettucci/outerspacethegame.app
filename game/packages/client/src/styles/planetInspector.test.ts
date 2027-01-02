/** @verifies docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const DIR = new URL('.', import.meta.url);

describe('full names', () => {
  it('the two lists of the hospitality panel each take the full width', () => {
    const css = readFileSync(new URL('./planet-inspector.css', DIR), 'utf-8');
    const rule = css.match(/\.insp-pair\s*\{[^}]*\}/)?.[0];
    expect(rule).toContain('grid-template-columns: minmax(0, 1fr);');
  });
});
