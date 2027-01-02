// @verifies docs/BACKLOG.md#O1-122 | docs/DESIGN_GUIDE.md §11.2 | docs/DESIGN_SYSTEM_APP.md §14.190
import { describe, it, expect } from 'vitest';
import { t } from './en';
import { fr } from './fr';

describe('market words triadNudge', () => {
  it('has no slash, plus, parenthesis, or long dash, and has exactly two sentences in both languages', () => {
    const enText = t.planet.triadNudge;
    const frText = fr.planet.triadNudge;

    for (const text of [enText, frText]) {
      expect(text).not.toContain('/');
      expect(text).not.toContain('+');
      expect(text).not.toContain('(');
      expect(text).not.toContain(')');
      expect(text).not.toContain('—');

      const sentences = text.trim().split('.').filter(Boolean);
      expect(sentences.length).toBe(2);
    }
  });
});
