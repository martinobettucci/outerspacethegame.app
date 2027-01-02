/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @verifies docs/BACKLOG.md#O1-85 | docs/MANUAL_PLAN.md §10.122 */
/** The manual says where each thing is explained, in both languages. */
import { expect, it } from 'vitest';
import { codexEn } from './strings';
import { codexFr } from './stringsFr';
import sections from './sections.tsx?raw';
import exchange from './exchange.tsx?raw';
import combat from './combat.tsx?raw';

it('says in both languages that a thing is explained before it is paid', () => {
  expect(codexEn.purpose).toContain('“What it changes”');
  expect(codexFr.purpose).toContain('« Ce que ça change »');
});

// @verifies docs/BACKLOG.md#O1-106 | docs/MANUAL_PLAN.md §10.122
it('says in both languages that a building lists its figures level by level', () => {
  expect(codexEn.purpose).toContain('in a small table, level by level');
  expect(codexFr.purpose).toContain('dans un petit tableau, niveau par niveau');
});

it('says it in every chapter of a screen that sells, makes or studies', () => {
  expect(sections.match(/<p>\{c\.purpose\}<\/p>/g)).toHaveLength(3);
  expect(exchange).toContain('<p>{c.purpose}</p>');
  expect(combat).toContain('<p>{purpose}</p>');
});
