/** @spec docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 */
/** @verifies docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

/** The comment above TIME_SCALE is what an operator reads before a deployment. */
it('announces the production clock the owner decided, not the test default', () => {
  const source = readFileSync(new URL('../../src/config.ts', import.meta.url), 'utf8');
  const [, comment = ''] = /\/\*\*((?:(?!\*\/)[\s\S])*)\*\/\s*TIME_SCALE:/.exec(source) ?? [];
  const words = comment.replace(/\s*\*\s*/g, ' ');
  expect(words).toContain('4 en production');
  expect(words).not.toMatch(/\b1 en production/);
});
