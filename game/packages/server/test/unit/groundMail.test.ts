/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/MANUAL_PLAN.md §10.146 */
import { expect, it } from 'vitest';
import { frenchReport } from '../../src/messages/combatMail.js';
import { groundMessage, groundMail } from '../../src/messages/groundMail.js';

it('reads every ground alert in both languages and keeps concealed sites unnamed', () => {
  for (const action of Object.keys(groundMail) as (keyof typeof groundMail)[]) {
    for (const key of [undefined, 'mine'] as const) {
      const row = groundMessage(action,'Aube · XI',key);
      const fr = frenchReport(row);
      expect(fr?.title).toContain('Aube · XI');
      expect(fr!.title).not.toBe(row.title);
      expect(fr!.detail).not.toBe(row.detail);
      if (!key) expect(JSON.stringify([row,fr])).not.toMatch(/mine|uuid|[0-9]+\s*\/\s*[0-9]+/ui);
    }
  }
});
