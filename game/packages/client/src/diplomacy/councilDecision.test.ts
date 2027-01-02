/** @verifies docs/BACKLOG.md#O1-49 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
import { describe, expect, it } from 'vitest';
import { askCouncil, councilQuestions, wordCouncil, type CouncilQuestion } from './councilDecision';

const price = { tons: 1234.5, resource: 'steel_h' } as const;
const scan = '2026-02-03T14:05:00Z';
const questions: CouncilQuestion[] = [
  askCouncil('blacklist', 'Kestrel', 'Ryne'),
  askCouncil('revokeRights', 'Kestrel', 'Ryne'),
  askCouncil('offerPeace', 'Kestrel'),
  askCouncil('makePeace', 'Kestrel'),
  askCouncil('declareWar', 'Kestrel'),
  askCouncil('suspendGarrison'),
  askCouncil('closeRoute', 3),
  askCouncil('openRoute'),
  askCouncil('ratify', 'Ryne', 4),
  askCouncil('cancelDraft'),
  askCouncil('joinFaction', 'IRON'),
  askCouncil('signCharter', 'IRON'),
  askCouncil('leaveFaction'),
  askCouncil('withdrawSignature'),
  askCouncil('removeFounder', 'Kestrel'),
  askCouncil('promote', 'Kestrel'),
  askCouncil('demote', 'Kestrel'),
  askCouncil('ban', 'Kestrel'),
  askCouncil('dismissHail', 'Kestrel'),
  askCouncil('revokeGrant', 'Ryne'),
  askCouncil('endGrant', 'Ryne'),
  askCouncil('offerReport', 'Kestrel', 'Ryne', price, 'Aube'),
  askCouncil('deliverReport', 'Kestrel', 'Ryne'),
  askCouncil('share', 'planet', 'Kestrel', 'Ryne'),
  askCouncil('share', 'telescope', 'Kestrel', 'Ryne'),
  askCouncil('withdrawOffer', 'Kestrel'),
  askCouncil('buyReport', [price], 'Heron', 'Aube', scan),
  askCouncil('declineReport'),
  askCouncil('uninvite', 'Kestrel'),
  askCouncil('removeGuest', 'Kestrel'),
  askCouncil('closeTable'),
  askCouncil('leaveTable'),
];
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ');

describe('diplomatic questions', () => {
  it('covers every question of the desk', () => {
    expect(new Set(questions.map((q) => q.key))).toEqual(new Set(Object.keys(councilQuestions.en)));
  });

  it.each(questions)('$key: gives title, consequence and button in both languages', (question) => {
    const [en, fr] = [wordCouncil('en', question), wordCouncil('fr', question)];
    for (const part of ['title', 'detail', 'accept'] as const) {
      expect(en[part].trim()).not.toBe('');
      expect(fr[part]).not.toBe(en[part]);
      expect(en[part] + fr[part]).not.toMatch(/undefined|null|NaN|\[object/);
    }
    // Names written by a player are the same in both languages.
    for (const name of question.args.filter((a) => typeof a === 'string' && !['planet', 'telescope', scan].includes(a)))
      for (const said of [en, fr]) expect(said.title + said.detail).toContain(name);
    expect(fr.title + fr.detail + fr.accept).not.toMatch(/\b(the|your|will|with|worlds|faction rights)\b/i);
  });

  it('formats the price and the date of a report for the reader', () => {
    const bought = askCouncil('buyReport', [price], 'Heron', 'Aube', scan);
    expect(plain(wordCouncil('en', bought).detail)).toContain('Move 1,234.5 T Heavy steel from Heron into Aube stock.');
    expect(plain(wordCouncil('fr', bought).detail)).toContain('1 234,5 T (Acier lourd) de Heron');
    expect(plain(wordCouncil('en', bought).detail)).toMatch(/taken Feb 3, 14:05 UTC\.$/);
    expect(plain(wordCouncil('fr', bought).detail)).toMatch(/3 févr\., 14:05 UTC\.$/);
  });
});
