/** @verifies docs/BACKLOG.md#O5-28 | docs/BACKLOG.md#O5-25 | docs/SCHEMA.md §140 */
import { expect, it } from 'vitest';
import { combatText } from './copy';

it.each([['en', 'Colony'], ['fr', 'Colonie']] as const)('names a report about a world without a fight, in %s', (lang, label) => {
  const { reportKinds } = combatText(lang).copy;
  expect(reportKinds.world).toBe(label);
  expect(reportKinds.ground).not.toBe(label);
});
