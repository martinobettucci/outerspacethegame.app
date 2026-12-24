/** @verifies docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { describe, expect, expectTypeOf, it } from 'vitest';

import {
  CopyDefinitionError,
  defineCopy,
  formatCoordinates,
  formatDateTime,
  formatTonnes,
  isLang,
  validateLabels,
  type Lang,
  type LabelRow,
  type PlaceholderNames,
} from './bridgeCopy.js';

/** Intl and the helpers use non-breaking spaces; compare them as plain ones. */
const plain = (text: string): string => text.replace(/[\u00A0\u202F]/gu, ' ');

const copy = defineCopy({
  'settlement.sealed': {
    en: 'Settlement under seal',
    fr: 'Colonie sous scellé',
  },
  'dock.nextInspection': {
    en: '{vessel}: next inspection at {time}',
    fr: 'Prochain contrôle à {time} pour {vessel}',
  },
  'cargo.load': {
    en: '{commander} loaded {amount} aboard.',
    fr: '{commander} a chargé {amount} à bord.',
  },
  'convoy.count': {
    en: 'Vessels in convoy: {count}',
    fr: 'Vaisseaux du convoi : {count}',
  },
  'hail.echo': {
    en: '{name}, this is the bridge. {name}, respond.',
    fr: 'Ici la passerelle. Répondez, {name}.',
  },
});

type Source = Record<string, { en: string; fr: string }>;

/** Stands in for data that has bypassed the compiler. */
const parseSource = (json: string): Source => JSON.parse(json) as Source;
const parseRows = (json: string): LabelRow[] => JSON.parse(json) as LabelRow[];

function definitionError(source: Source): CopyDefinitionError {
  try {
    defineCopy(source);
  } catch (error) {
    if (error instanceof CopyDefinitionError) return error;
    throw error;
  }
  throw new Error('Expected the catalogue to be rejected.');
}

describe('defineCopy: messages', () => {
  it('returns each language, with params optional when there are no placeholders', () => {
    expect(copy('en', 'settlement.sealed')).toBe('Settlement under seal');
    expect(copy('fr', 'settlement.sealed')).toBe('Colonie sous scellé');
    expect(copy('fr', 'settlement.sealed', {})).toBe('Colonie sous scellé');
  });

  it('lets each language order its placeholders', () => {
    const params = { vessel: 'Asterion', time: '18:05' };
    expect(copy('en', 'dock.nextInspection', params)).toBe('Asterion: next inspection at 18:05');
    expect(copy('fr', 'dock.nextInspection', params)).toBe('Prochain contrôle à 18:05 pour Asterion');
  });

  it('fills every occurrence of a repeated placeholder', () => {
    expect(copy('en', 'hail.echo', { name: 'Lyra' })).toBe('Lyra, this is the bridge. Lyra, respond.');
    expect(copy('fr', 'hail.echo', { name: 'Lyra' })).toBe('Ici la passerelle. Répondez, Lyra.');
  });

  it('handles adjacent placeholders and placeholders at both ends', () => {
    const code = defineCopy({ 'berth.code': { en: '{deck}{bay}', fr: '{deck}{bay}' } });
    expect(code('en', 'berth.code', { deck: 'C', bay: '07' })).toBe('C07');
  });

  it('accepts an empty string as a value', () => {
    expect(copy('en', 'cargo.load', { commander: '', amount: '2 t' })).toBe(' loaded 2 t aboard.');
  });

  it('writes numbers in the language of the message', () => {
    expect(plain(copy('en', 'convoy.count', { count: 1234.5 }))).toBe('Vessels in convoy: 1,234.5');
    expect(plain(copy('fr', 'convoy.count', { count: 1234.5 }))).toBe('Vaisseaux du convoi : 1 234,5');
    expect(copy('en', 'convoy.count', { count: '1200' })).toBe('Vessels in convoy: 1200');
    expect(copy('en', 'convoy.count', { count: -0 })).toBe('Vessels in convoy: 0');
  });
});

describe('defineCopy: values are inert', () => {
  it.each(['$&', '$1', '$$', '$`', "$'", '$<name>', '\\1'])('keeps %s as written', (commander) => {
    expect(copy('en', 'cargo.load', { commander, amount: '1 t' })).toBe(`${commander} loaded 1 t aboard.`);
  });

  it('does not expand placeholders found inside a value', () => {
    expect(copy('en', 'cargo.load', { commander: '{amount}', amount: '{commander}' })).toBe(
      '{amount} loaded {commander} aboard.',
    );
  });

  it('returns markup in a value as plain text, without altering it', () => {
    expect(copy('en', 'hail.echo', { name: '<b>Lyra</b>' })).toContain('<b>Lyra</b>');
  });

  it.each(['👩🏽‍🚀', '艦長', 'Zoe\u0308', '𝔸𝕝𝕥𝕒𝕚𝕣'])('preserves the Unicode name %s', (name) => {
    expect(copy('fr', 'hail.echo', { name })).toBe(`Ici la passerelle. Répondez, ${name}.`);
  });

  it('preserves Unicode around placeholders', () => {
    const signal = defineCopy({ 'signal.sent': { en: '🚀{name}🛰️', fr: '🚀{name}🛰️' } });
    expect(signal('fr', 'signal.sent', { name: 'É' })).toBe('🚀É🛰️');
  });
});

describe('defineCopy: own properties only', () => {
  it('ignores inherited params', () => {
    const inherited = Object.create({ name: 'Ghost' }) as { name: string };
    expect(() => copy('en', 'hail.echo', inherited)).toThrow(TypeError);
  });

  it('does not take a placeholder named "constructor" from Object.prototype', () => {
    const shipyard = defineCopy({
      'yard.builder': { en: 'Built by {constructor}', fr: 'Construit par {constructor}' },
    });
    const untyped = {} as { constructor: string };
    expect(() => shipyard('en', 'yard.builder', untyped)).toThrow(TypeError);
    expect(shipyard('en', 'yard.builder', { constructor: 'Meridian' })).toBe('Built by Meridian');
  });

  it('does not resolve inherited names as keys', () => {
    const dynamic = defineCopy(parseSource('{"nav.home":{"en":"Home","fr":"Accueil"}}'));
    expect(dynamic('fr', 'nav.home', {})).toBe('Accueil');
    expect(() => dynamic('en', 'toString', {})).toThrow(RangeError);
    expect(() => dynamic('en', '__proto__', {})).toThrow(RangeError);
  });

  it('treats an own "__proto__" key as ordinary data', () => {
    const dynamic = defineCopy(parseSource('{"__proto__":{"en":"Origin","fr":"Origine"}}'));
    expect(dynamic('fr', '__proto__', {})).toBe('Origine');
  });

  it('is unaffected by later changes to the source', () => {
    const source = { 'nav.home': { en: 'Home', fr: 'Accueil' } };
    const navigation = defineCopy(source);
    source['nav.home'].en = 'Changed {name}';
    expect(navigation('en', 'nav.home', {})).toBe('Home');
  });
});

describe('defineCopy: typed calls with runtime checks behind them', () => {
  it('infers placeholder names', () => {
    expectTypeOf<PlaceholderNames<'{vessel} at {time}, {vessel}'>>().toEqualTypeOf<'vessel' | 'time'>();
    expectTypeOf<PlaceholderNames<'All clear'>>().toEqualTypeOf<never>();
    expectTypeOf<PlaceholderNames<string>>().toEqualTypeOf<string>();
  });

  it('requires all params of a message', () => {
    // @ts-expect-error params are required when the message has placeholders
    expect(() => copy('en', 'hail.echo')).toThrow(TypeError);
    // @ts-expect-error {time} is missing
    expect(() => copy('en', 'dock.nextInspection', { vessel: 'Asterion' })).toThrow(/\{time\}/u);
  });

  it('rejects surplus params at compile time and ignores them at runtime', () => {
    // @ts-expect-error {rank} is not in the message
    expect(copy('fr', 'hail.echo', { name: 'Lyra', rank: 'Captain' })).toContain('Lyra');
    // @ts-expect-error the message has no placeholders
    expect(copy('en', 'settlement.sealed', { name: 'Lyra' })).toBe('Settlement under seal');
  });

  it('supports a key that is a union of messages', () => {
    const show = (key: 'hail.echo' | 'settlement.sealed'): string => copy('fr', key, { name: 'Lyra' });
    expect(show('hail.echo')).toBe('Ici la passerelle. Répondez, Lyra.');
    expect(show('settlement.sealed')).toBe('Colonie sous scellé');
  });

  it('rejects unknown keys, languages and value types', () => {
    // @ts-expect-error unknown key
    expect(() => copy('en', 'hail.unknown')).toThrow(RangeError);
    // @ts-expect-error unsupported language
    expect(() => copy('de', 'settlement.sealed')).toThrow(RangeError);
    // @ts-expect-error null is not a displayable value
    expect(() => copy('en', 'hail.echo', { name: null })).toThrow(TypeError);
    expect(() => copy('en', 'convoy.count', { count: Number.NaN })).toThrow(RangeError);
  });
});

describe('defineCopy: catalogue checks on load', () => {
  it('compares placeholder names, not how many there are', () => {
    const error = definitionError({
      'dock.arrival': { en: '{vessel} at {time}', fr: '{vessel} à {heure}' },
    });
    expect(error.issues).toEqual([
      {
        code: 'placeholder-mismatch',
        index: 0,
        key: 'dock.arrival',
        lang: null,
        detail: 'Only in en: {time}. Only in fr: {heure}.',
      },
    ]);
    expect(error.message).toContain('dock.arrival');
  });

  it.each([
    'Hail {name',
    'Hail name}',
    'Hail {}',
    'Hail { name }',
    'Hail {{name}}',
    'Hail {nom-court}',
    'Hail {0}',
    'Hail {__proto__}',
    '{count, plural, one {ship} other {ships}}',
  ])('rejects the malformed placeholder in "%s"', (text) => {
    const codes = definitionError({ hail: { en: text, fr: text } }).issues.map(({ code }) => code);
    expect(codes).toEqual(['invalid-placeholder', 'invalid-placeholder']);
  });

  it.each(['<b>Alert</b>', 'Line<br/>break', '<!-- note -->', 'Fuel&nbsp;low', '&#160;', '&#xA0;'])(
    'rejects the markup in "%s"',
    (text) => {
      const { issues } = definitionError({ alert: { en: 'Alert', fr: text } });
      expect(issues).toMatchObject([{ code: 'markup', lang: 'fr' }]);
    },
  );

  it('allows ordinary comparison signs and ampersands', () => {
    const status = defineCopy({
      'fuel.low': { en: 'Fuel < 20% & falling', fr: 'Carburant < 20 % & en baisse' },
    });
    expect(status('en', 'fuel.low')).toBe('Fuel < 20% & falling');
  });

  it('reports every faulty message at once', () => {
    const { issues } = definitionError({
      'a.blank': { en: 'Ready', fr: '   ' },
      'b.valid': { en: 'Ready', fr: 'Prêt' },
      'c.mismatch': { en: 'Ready', fr: 'Prêt, {name}' },
    });
    expect(issues.map(({ key, code }) => [key, code])).toEqual([
      ['a.blank', 'missing-text'],
      ['c.mismatch', 'placeholder-mismatch'],
    ]);
  });

  it('rejects a missing translation or entry in untyped data', () => {
    expect(definitionError(parseSource('{"nav.home":{"en":"Home"}}')).issues).toMatchObject([
      { code: 'missing-text', lang: 'fr' },
    ]);
    expect(definitionError(parseSource('{"nav.home":null}')).issues).toHaveLength(2);
  });
});

describe('validateLabels', () => {
  it('accepts valid readonly rows, including reordered and repeated placeholders', () => {
    const rows = [
      { key: 'settlement.sealed', en: 'Under seal', fr: 'Sous scellé' },
      { key: 'hail.echo', en: '{name}! {name} from {ship}', fr: '{ship} appelle {name}' },
    ] as const;
    expect(validateLabels(rows)).toEqual([]);
    expect(validateLabels([])).toEqual([]);
  });

  it('detects different names when the counts are equal', () => {
    expect(validateLabels([{ key: 'hail', en: '{a} {a} {b}', fr: '{a} {b} {c}' }])).toMatchObject([
      { code: 'placeholder-mismatch', detail: 'Only in en: none. Only in fr: {c}.' },
    ]);
  });

  it('reports each repeated key and where it first appeared', () => {
    const row = { key: 'nav.home', en: 'Home', fr: 'Accueil' };
    const other = { key: 'nav.map', en: 'Map', fr: 'Carte' };
    const issues = validateLabels([other, row, row, other, row]);
    expect(issues.map(({ code, index, detail }) => [code, index, detail])).toEqual([
      ['duplicate-key', 2, 'Key is already defined at index 1.'],
      ['duplicate-key', 3, 'Key is already defined at index 0.'],
      ['duplicate-key', 4, 'Key is already defined at index 1.'],
    ]);
  });

  it('does not mistake inherited names for duplicates', () => {
    expect(
      validateLabels([
        { key: 'constructor', en: 'Builder', fr: 'Constructeur' },
        { key: 'toString', en: 'Text', fr: 'Texte' },
      ]),
    ).toEqual([]);
  });

  it('rejects blank or padded keys', () => {
    const issues = validateLabels([
      { key: '', en: 'Home', fr: 'Accueil' },
      { key: ' nav.home', en: 'Home', fr: 'Accueil' },
    ]);
    expect(issues.map(({ code }) => code)).toEqual(['invalid-key', 'invalid-key']);
  });

  it('reports malformed JSON rows without throwing', () => {
    const issues = validateLabels(parseRows('[null, {"key":"nav.home","en":7,"fr":"Accueil"}]'));
    expect(issues.map(({ index, code, lang }) => [index, code, lang])).toEqual([
      [0, 'invalid-key', null],
      [0, 'missing-text', 'en'],
      [0, 'missing-text', 'fr'],
      [1, 'missing-text', 'en'],
    ]);
  });

  it('returns issues that survive JSON serialization', () => {
    const issues = validateLabels([{ key: 'hail', en: '{name}', fr: '<i>Bonjour</i>' }]);
    expect(issues).toHaveLength(2);
    expect(JSON.parse(JSON.stringify(issues))).toEqual(issues);
  });
});

describe('formatTonnes', () => {
  it('formats fractional tonnes to the nearest kilogram', () => {
    expect(plain(formatTonnes('en', 1234.5678))).toBe('1,234.568 t');
    expect(plain(formatTonnes('fr', 1234.5678))).toBe('1 234,568 t');
    expect(plain(formatTonnes('en', 12))).toBe('12 t');
  });

  it('keeps the unit attached to the amount', () => {
    expect(formatTonnes('en', 2)).toBe('2\u00A0t');
  });

  it.each<[Lang, number, string]>([
    ['en', 0, '0 tonnes'],
    ['en', 1, '1 tonne'],
    ['en', 1.0001, '1 tonne'],
    ['en', 1.5, '1.5 tonnes'],
    ['fr', 0, '0 tonne'],
    ['fr', 1.5, '1,5 tonne'],
    ['fr', 2, '2 tonnes'],
    ['fr', 1_000_000, '1 000 000 tonnes'],
  ])('names the unit in full: %s %d', (lang, tonnes, expected) => {
    expect(plain(formatTonnes(lang, tonnes, 'long'))).toBe(expected);
  });

  it('never shows a negative zero, and keeps real negative changes', () => {
    expect(plain(formatTonnes('en', -0.0001))).toBe('0 t');
    expect(plain(formatTonnes('en', -2.5))).toBe('-2.5 t');
  });

  it.each([Number.NaN, Infinity, -Infinity])('rejects %d', (tonnes) => {
    expect(() => formatTonnes('en', tonnes)).toThrow(RangeError);
  });
});

describe('formatCoordinates', () => {
  it('keeps the axes distinct from the decimal mark', () => {
    const position = { x: 12.5, y: -8.25 };
    expect(plain(formatCoordinates('en', position))).toBe('12.50, -8.25');
    expect(plain(formatCoordinates('fr', position))).toBe('12,50 ; -8,25');
  });

  it('omits grouping and negative zero', () => {
    expect(plain(formatCoordinates('en', { x: 12000, y: -0.001 }))).toBe('12000.00, 0.00');
  });

  it('rejects an unusable axis', () => {
    expect(() => formatCoordinates('fr', { x: 0, y: Number.NaN })).toThrow(RangeError);
  });
});

describe('formatDateTime', () => {
  const instant = Date.UTC(2026, 11, 24, 18, 5);

  // Punctuation varies between ICU releases, so only stable parts are checked.
  it('formats in each language and names the zone', () => {
    const en = plain(formatDateTime('en', instant, 'UTC'));
    const fr = plain(formatDateTime('fr', instant, 'UTC'));
    for (const part of ['24 Dec 2026', '18:05', 'UTC']) expect(en).toContain(part);
    for (const part of ['24 déc. 2026', '18:05', 'UTC']) expect(fr).toContain(part);
  });

  it('uses the zone supplied by the caller', () => {
    expect(formatDateTime('en', instant, 'Europe/Paris')).toContain('19:05');
    const auckland = plain(formatDateTime('en', instant, 'Pacific/Auckland'));
    expect(auckland).toContain('25 Dec 2026');
    expect(auckland).toContain('07:05');
  });

  it('accepts a Date and writes midnight as 00', () => {
    const midnight = new Date(Date.UTC(2026, 0, 1, 0, 5));
    expect(formatDateTime('en', midnight, 'UTC')).toContain('00:05');
  });

  it('rejects invalid instants and missing or unknown zones', () => {
    expect(() => formatDateTime('en', Number.NaN, 'UTC')).toThrow(RangeError);
    expect(() => formatDateTime('en', instant, '')).toThrow(RangeError);
    expect(() => formatDateTime('en', instant, 'Orion/Outpost')).toThrow(RangeError);
    // @ts-expect-error the time zone is mandatory
    expect(() => formatDateTime('en', instant)).toThrow(RangeError);
  });
});

describe('isLang', () => {
  it('accepts only the supported languages', () => {
    expect(isLang('en')).toBe(true);
    expect(isLang('fr')).toBe(true);
    for (const value of ['EN', 'fr-FR', 'toString', '', null, undefined]) {
      expect(isLang(value)).toBe(false);
    }
  });
});
