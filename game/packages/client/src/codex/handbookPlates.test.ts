/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 */
/** @verifies docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 */
/** @verifies docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
/** @verifies docs/BACKLOG.md#O1-36 | docs/OVERHAUL.md §O1.36 | docs/DESIGN_SYSTEM_APP.md §14.50 | docs/MANUAL_PLAN.md §1/6/10.28 */
import { describe, expect, it } from 'vitest';

import {
  HANDBOOK_LANGS,
  HANDBOOK_PLATE_IDS,
  HANDBOOK_PLATES,
  localizedPlate,
  type HandbookLang,
  type HandbookPlate,
  type HandbookPlateId,
} from './handbookPlates.js';

interface PlateCase {
  readonly id: HandbookPlateId;
  readonly lang: HandbookLang;
  readonly plate: HandbookPlate;
}

const CASES: readonly PlateCase[] = HANDBOOK_PLATE_IDS.flatMap((id) =>
  HANDBOOK_LANGS.map((lang) => ({ id, lang, plate: localizedPlate(id, lang) })),
);

/** Lowercases and strips accents, so that "Croisé" and "croise" compare equal. */
function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

function prose(plate: HandbookPlate): string {
  return `${plate.title}\n${plate.body}`;
}

function everything(plate: HandbookPlate): string {
  return [plate.title, plate.body, ...plate.terms].join('\n');
}

/** Returns the values that occur more than once, ignoring case and accents. */
function duplicates(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const repeated: string[] = [];
  for (const value of values) {
    const key = fold(value);
    if (seen.has(key)) repeated.push(value);
    seen.add(key);
  }
  return repeated;
}

describe('coverage', () => {
  it('lists exactly the expected topics', () => {
    expect([...HANDBOOK_PLATE_IDS]).toEqual([
      'deposits',
      'population',
      'efficiency',
      'buildings',
      'flight',
      'discovery',
      'governance',
      'cargo',
      'gear',
      'diplomacy',
      'exchange',
      'bourse',
      'combat',
      'audio',
      'crusader',
      'registry',
    ]);
    expect(Object.keys(HANDBOOK_PLATES).sort()).toEqual([...HANDBOOK_PLATE_IDS].sort());
  });

  it.each(HANDBOOK_PLATE_IDS)('%s exists in exactly the supported languages', (id) => {
    expect(Object.keys(HANDBOOK_PLATES[id]).sort()).toEqual([...HANDBOOK_LANGS].sort());
  });

  it.each(HANDBOOK_PLATE_IDS)('%s is translated rather than copied', (id) => {
    const en = localizedPlate(id, 'en');
    const fr = localizedPlate(id, 'fr');
    expect(fr.title).not.toBe(en.title);
    expect(fr.body).not.toBe(en.body);
    expect(fr.terms).not.toEqual(en.terms);
  });

  it.each(CASES)('localizedPlate returns the $id plate in $lang', ({ id, lang, plate }) => {
    expect(plate).toBe(HANDBOOK_PLATES[id][lang]);
  });
});

describe('text quality', () => {
  it.each(CASES)('$id/$lang has a concise title', ({ plate }) => {
    expect(plate.title).toBe(plate.title.trim());
    expect(plate.title).not.toMatch(/[\r\n]/);
    expect(plate.title).not.toMatch(/[.!?]$/);
    expect(plate.title.length).toBeGreaterThan(0);
    expect(plate.title.length).toBeLessThanOrEqual(28);
  });

  it.each(CASES)('$id/$lang has a one-sentence, one-line body', ({ plate }) => {
    expect(plate.body).toBe(plate.body.trim());
    expect(plate.body).not.toMatch(/[\r\n]/);
    expect(plate.body).toMatch(/^[^.!?]+\.$/);
    expect(plate.body.length).toBeGreaterThanOrEqual(40);
    expect(plate.body.length).toBeLessThanOrEqual(140);
  });

  it.each(CASES)('$id/$lang uses clean typography', ({ plate }) => {
    const text = everything(plate);
    expect(text).toBe(text.normalize('NFC'));
    expect(text).not.toContain("'");
    expect(text).not.toMatch(/ {2}/);
    expect(text).not.toMatch(/[<>{}]/);
  });

  it.each(HANDBOOK_LANGS)('titles and bodies are unique in %s', (lang) => {
    const plates = HANDBOOK_PLATE_IDS.map((id) => localizedPlate(id, lang));
    expect(duplicates(plates.map((plate) => plate.title))).toEqual([]);
    expect(duplicates(plates.map((plate) => plate.body))).toEqual([]);
  });
});

describe('search terms', () => {
  it.each(CASES)('$id/$lang offers a useful set of clean aliases', ({ plate }) => {
    expect(plate.terms.length).toBeGreaterThanOrEqual(5);
    expect(plate.terms.length).toBeLessThanOrEqual(10);
    for (const term of plate.terms) {
      expect(term).toBe(term.trim());
      expect(term).toMatch(/^[\p{L}\p{N}]+(?:[ -][\p{L}\p{N}]+)*$/u);
    }
  });

  it.each(HANDBOOK_LANGS)('each alias leads to a single topic in %s', (lang) => {
    const terms = HANDBOOK_PLATE_IDS.flatMap((id) => localizedPlate(id, lang).terms);
    expect(duplicates(terms)).toEqual([]);
  });

  const EXPECTED_ALIASES: readonly (readonly [HandbookPlateId, HandbookLang, string])[] = [
    ['deposits', 'en', 'ore'],
    ['deposits', 'fr', 'minerai'],
    ['flight', 'en', 'crew'],
    ['population', 'en', 'census'],
    ['population', 'en', 'oxygen'],
    ['population', 'en', 'O2'],
    ['flight', 'fr', 'équipage'],
    ['population', 'fr', 'recensement'],
    ['population', 'fr', 'oxygène'],
    ['population', 'fr', 'O2'],
    ['flight', 'en', 'shuttle'],
    ['flight', 'fr', 'navette'],
    ['flight', 'fr', 'phares'],
    ['flight', 'fr', 'carlingue'],
    ['discovery', 'en', 'telescope'],
    ['discovery', 'en', 'radar'],
    ['discovery', 'fr', 'télescope'],
    ['discovery', 'fr', 'sonde'],
    ['governance', 'en', 'governor'],
    ['governance', 'en', 'sovereign'],
    ['governance', 'fr', 'gouverneur'],
    ['governance', 'fr', 'souverain'],
    ['cargo', 'en', 'payload'],
    ['cargo', 'fr', 'charge utile'],
    ['cargo', 'fr', 'soutes'],
    ['cargo', 'fr', 'ravitaillement'],
    ['gear', 'en', 'consumables'],
    ['gear', 'fr', 'consommables'],
    ['diplomacy', 'en', 'treaties'],
    ['diplomacy', 'fr', 'traités'],
    ['exchange', 'en', 'commerce'],
    ['exchange', 'fr', 'commerce'],
    ['combat', 'en', 'protection'],
    ['combat', 'fr', 'protection'],
    ['combat', 'fr', 'garnison'],
    ['audio', 'en', 'stereo'],
    ['audio', 'fr', 'stéréo'],
    ['audio', 'fr', 'spatialisation'],
    ['crusader', 'en', 'carrier'],
    ['crusader', 'fr', 'porte-vaisseaux'],
    ['registry', 'en', 'charters'],
    ['registry', 'fr', 'chartes'],
  ];

  it.each(EXPECTED_ALIASES)('%s/%s can be found with "%s"', (id, lang, term) => {
    expect(localizedPlate(id, lang).terms).toContain(term);
  });
});

describe('restricted content', () => {
  // Patterns run on folded text and cover both languages, so a word that slips
  // into the wrong translation is caught too.
  const SPOILERS: readonly { readonly owner: HandbookPlateId; readonly pattern: RegExp }[] = [
    {
      owner: 'crusader',
      pattern:
        /\b(?:crusad|croise|croisade|carriers?\b|mother ?ship|capital ship|porte[- ](?:vaisseaux|nefs|avions)|vaisseaux? (?:mere|capital))/,
    },
    { owner: 'registry', pattern: /\b(?:charte|regist)/ },
  ];

  for (const { owner, pattern } of SPOILERS) {
    it.each(CASES.filter(({ id }) => id !== owner))(
      `$id/$lang does not reveal the ${owner} topic`,
      ({ plate }) => {
        expect(fold(everything(plate))).not.toMatch(pattern);
      },
    );

    it.each(HANDBOOK_LANGS)(`the ${owner} pattern recognizes its own plate in %s`, (lang) => {
      const plate = localizedPlate(owner, lang);
      expect(fold(prose(plate))).toMatch(pattern);
      expect(plate.terms.some((term) => pattern.test(fold(term)))).toBe(true);
    });
  }

  it.each(CASES)('$id/$lang states no keys, costs or figures', ({ plate }) => {
    const text = fold(prose(plate));
    expect(text).not.toMatch(/[\d%€$]/);
    expect(text).not.toMatch(
      /\b(?:press|click|key|keys|keyboard|mouse|ctrl|shift|appuyez|cliquez|touches?|clavier|souris)\b/,
    );
    expect(text).not.toMatch(/\b(?:costs?|credits?|prices?|couts?|coute|coutent|prix)\b/);
  });

  it.each(CASES)('$id/$lang does not point to another plate', ({ id, lang, plate }) => {
    const text = fold(prose(plate));
    expect(text).not.toMatch(/\b(?:see also|refer to|voir aussi|se reporter|cf)\b/);
    for (const otherId of HANDBOOK_PLATE_IDS) {
      if (otherId === id) continue;
      expect(text).not.toContain(fold(localizedPlate(otherId, lang).title));
    }
  });
});
