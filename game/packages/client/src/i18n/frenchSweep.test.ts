/** @verifies docs/BACKLOG.md#O6-71 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
import { describe, expect, it } from 'vitest';
import { leaks } from '../../../e2e/tests/frenchSweep';

/** The French sweep of the browser campaign, fed with the same text on both screens. */
const same = (text: string) => {
  const read = [{ kind: 'visible' as const, text }];
  return leaks('fleet 0', read, read, [], []).length;
};

describe('A hull code on a screen read in both languages', () => {
  it('leaves out the six signs of an identifier', () => {
    for (const text of ['00DABB', '#00DABB', '#00dabb', 'DABBAD', '00DABB · 3.2 pc', '#1e9bed · 1.00 u'])
      expect(same(text), text).toBe(0);
  });

  it('and nothing else', () => {
    for (const text of ['Waiting', '00DABB · Waiting', '#00dabb · Waiting', 'facade', '00DABBY', '00DAB'])
      expect(same(text), text).toBe(1);
  });
});
