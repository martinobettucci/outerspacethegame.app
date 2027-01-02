/** @verifies docs/BACKLOG.md#O1-68 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.102 */
import { describe, expect, it } from 'vitest';
import { FACES_PER_LOOK, GENDERS, characterTerm, drawLook, isGender, term } from './index.js';

describe('the look of a character', () => {
  it('is the same for one seed and one key, and differs between keys', () => {
    expect(drawLook('u', 'pod:a:0')).toEqual(drawLook('u', 'pod:a:0'));
    const looks = new Set(Array.from({ length: 200 }, (_, i) => JSON.stringify(drawLook('u', `pod:a:${i}`))));
    expect(looks.size).toBe(GENDERS.length * FACES_PER_LOOK);
  });

  it('gives each gender and each face an equal chance', () => {
    const n = 9_000;
    const seen = new Map<string, number>();
    for (let i = 0; i < n; i++) {
      const { gender, face } = drawLook('fair', String(i));
      expect(GENDERS).toContain(gender);
      expect(Number.isInteger(face) && face >= 1 && face <= FACES_PER_LOOK).toBe(true);
      const key = gender + face;
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
    for (const count of seen.values()) expect(Math.abs(count / n - 1 / seen.size)).toBeLessThan(0.02);
  });

  it('knows its three genders and nothing else', () => {
    expect(GENDERS).toEqual(['she', 'he', 'androgynous']);
    expect(isGender('she')).toBe(true);
    for (const wrong of ['She', '', null, undefined, 1]) expect(isGender(wrong)).toBe(false);
  });
});

describe('words about one character', () => {
  const roles = ['pilot', 'engineer', 'merchant', 'diplomat', 'soldier', 'scientist'];
  const people = ['human', 'forged', 'vess'];
  const rarities = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
  const all = [...roles, ...people, ...rarities];
  const fr = (gender: (typeof GENDERS)[number], keys: string[]) => keys.map((key) => characterTerm('fr', gender, key));

  it('agrees in French with a woman', () => {
    expect(fr('she', roles)).toEqual(['pilote', 'ingénieure', 'marchande', 'diplomate', 'soldate', 'scientifique']);
    expect(fr('she', people)).toEqual(['Humaine', 'Forgée', 'Vess']);
    expect(fr('she', rarities)).toEqual(['ordinaire', 'peu commune', 'rare', 'épique', 'légendaire']);
  });

  it('keeps the ordinary words for a man', () => {
    expect(fr('he', all)).toEqual(all.map((key) => term('fr', key)));
  });

  it('describes an androgynous character without agreement', () => {
    const words = fr('androgynous', all);
    expect(words).toEqual(['pilote', 'spécialiste technique', 'spécialiste du commerce', 'diplomate', 'militaire', 'scientifique',
      'Peuple humain', 'Peuple forgé', 'Vess', 'ordinaire', 'peu ordinaire', 'rare', 'épique', 'légendaire']);
    // No word may be the form of a man or of a woman when the two differ.
    all.forEach((key, i) => {
      const he = characterTerm('fr', 'he', key), she = characterTerm('fr', 'she', key);
      if (he !== she) expect([he, she]).not.toContain(words[i]);
    });
    expect(words.join()).not.toMatch(/[·()]/);
  });

  it('uses the wording without agreement when no gender is known', () => {
    for (const key of all) expect(characterTerm('fr', undefined, key)).toBe(characterTerm('fr', 'androgynous', key));
  });

  it('has one form in English, and leaves an unknown key alone', () => {
    for (const gender of [...GENDERS, undefined])
      for (const key of all) expect(characterTerm('en', gender, key)).toBe(term('en', key));
    expect(characterTerm('fr', 'she', 'nobody')).toBe('nobody');
  });
});
