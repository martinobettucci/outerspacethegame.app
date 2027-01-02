/** @verifies docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import { describe, expect, it } from 'vitest';

import { untranslatedPairs } from './captionPairs.js';
import type { Caption, FindingReason } from './captionPairs.js';

const NBSP = '\u00A0';
const NARROW_NBSP = '\u202F';

const caption = (text: string, overrides: Partial<Caption> = {}): Caption => ({
  key: 'panel/label',
  kind: 'visible',
  text,
  ...overrides,
});

const reasonFor = (
  english: string,
  french: string,
  allow: readonly string[] = [],
): FindingReason | undefined =>
  untranslatedPairs([caption(english)], [caption(french)], { allow })[0]?.reason;

describe('unchanged captions', () => {
  it.each(['Bid', 'Claims', 'Home', 'Trade', 'Market', 'Cancel', 'Fleet', 'build', 'shield'])(
    'reports the English-only label "%s", whatever its capitals',
    (label) => {
      expect(reasonFor(label, label)).toBe('unchanged');
      expect(reasonFor(label, label.toUpperCase())).toBe('unchanged');
    },
  );

  it.each([
    ['Bid', 'Offre'],
    ['Claims', 'Réclamations'],
    ['Launch window', 'Fenêtre de lancement'],
    ['Submit the permit request', 'Déposer la demande de permis'],
  ])('accepts the translation of "%s"', (english, french) => {
    expect(reasonFor(english, french)).toBeUndefined();
  });

  it.each([
    'Navigation',
    'NAVIGATION',
    'Station',
    'Stations',
    'Administration',
    'Volume',
    'Galaxies',
    'Navigation · Station 4',
  ])('accepts "%s", written the same way in both languages', (label) => {
    expect(reasonFor(label, label)).toBeUndefined();
  });

  it('is sensitive to accents', () => {
    expect(reasonFor('Expedition', 'Expédition')).toBeUndefined();
    expect(reasonFor('Expedition', 'Expedition')).toBe('unchanged');
    expect(reasonFor('Credits', 'Credits')).toBe('unchanged');
  });

  it('treats composed and decomposed accents, and invisible characters, alike', () => {
    expect(reasonFor('Café market', 'Cafe\u0301 market')).toBe('unchanged');
    expect(reasonFor('Shipyard', 'Ship\u00ADyard')).toBe('unchanged');
  });

  it('reports a shared word accompanied by an English one', () => {
    expect(reasonFor('Station market', 'Station market')).toBe('unchanged');
  });

  it('accepts empty and purely typographic captions', () => {
    expect(reasonFor('', '')).toBeUndefined();
    expect(reasonFor('→ …', '→ …')).toBeUndefined();
  });
});

describe('punctuation spacing', () => {
  it('sees through French spaces before double punctuation', () => {
    expect(reasonFor('Cancel order: confirm?', `Cancel order${NBSP}: confirm${NARROW_NBSP}?`)).toBe(
      'unchanged',
    );
  });

  it('sees through French quotation marks', () => {
    expect(reasonFor('Fleet “Nova” ready!', `Fleet «${NBSP}Nova${NBSP}» ready${NARROW_NBSP}!`)).toBe(
      'unchanged',
    );
  });

  it('accepts a translation that follows French typography', () => {
    expect(reasonFor('Cancel the order?', `Annuler l’ordre${NARROW_NBSP}?`)).toBeUndefined();
  });
});

describe('numbers, durations and dates', () => {
  it.each([
    ['Market depth 12', 'Market depth 15'],
    ['Launch window 1,234.5 km', `Launch window 1${NARROW_NBSP}234,5 km`],
    ['Arrival in 02:14:09', 'Arrival in 02:13:57'],
    ['Arrival in 5 days', 'Arrival in 5 jours'],
    ['Arrival in 2d 04h', 'Arrival in 2 j 03 h'],
    ['Market closes May 5', 'Market closes 5 mai'],
    ['Fleet II', 'Fleet III'],
    ['5 days', '3 days'],
  ])('reports "%s" against "%s"', (english, french) => {
    expect(reasonFor(english, french)).toBe('only-values-differ');
  });

  it.each([
    ['1,234.50 €', `1${NARROW_NBSP}234,50${NBSP}€`],
    ['T-00:10:00', 'T-00:09:58'],
    ['2d 04h 10m', '2 j 04 h 09 min'],
    ['5 days', '5 jours'],
    ['24 hours', '24 heures'],
    ['3rd', '3e'],
    ['December 24, 2026', '24 décembre 2026'],
    ['24 Dec. 2026', '24 déc. 2026'],
    ['Monday, January 5, 2026 at 3:30 PM', 'lundi 5 janvier 2026 à 15:30'],
    ['2026-12-24T14:30:00Z', '2026-12-24T14:30:00Z'],
    ['Mars 3', 'Mars 7'],
    ['Arrival in 5 days', 'Arrivée dans 5 jours'],
  ])('accepts "%s" against "%s"', (english, french) => {
    expect(reasonFor(english, french)).toBeUndefined();
  });

  it('reports English units of time left in French', () => {
    expect(reasonFor('5 days', '5 days')).toBe('unchanged');
    expect(reasonFor('Days', 'Days')).toBe('unchanged');
  });
});

describe('plurals', () => {
  it.each([
    ['3 ships docked', '1 ship docked'],
    ['2 companies listed', '1 company listed'],
  ])('reports "%s" against "%s" when the count changed', (english, french) => {
    expect(reasonFor(english, french)).toBe('only-values-differ');
  });

  it('accepts translated and shared plurals', () => {
    expect(reasonFor('3 ships docked', '1 vaisseau amarré')).toBeUndefined();
    expect(reasonFor('3 missions', '1 mission')).toBeUndefined();
  });

  it('does not equate singular and plural when no count explains the difference', () => {
    expect(reasonFor('Ships', 'Ship')).toBeUndefined();
  });
});

describe('symbols and technical text', () => {
  it.each([
    ['CO₂', 'CO₂'],
    ['H2O', 'H2O'],
    ['kWh', 'kWh'],
    ['km/s', 'km/s'],
    ['Δv', 'Δv'],
    ['12 MW', '12 MW'],
    ['5 AU', '5 UA'],
    ['USD 45.20', '45,20 USD'],
    ['/home/pilot/market.json', '/home/pilot/market.json'],
    ['src/fleet/build.ts', 'src/fleet/build.ts'],
    ['https://example.test/market', 'https://example.test/market'],
    ['@fleetmaster', '@fleetmaster'],
  ])('accepts "%s"', (english, french) => {
    expect(reasonFor(english, french)).toBeUndefined();
  });

  it('still reports English words around a path or joined by a slash', () => {
    expect(reasonFor('Open /home/pilot/market.json', 'Open /home/pilot/market.json')).toBe('unchanged');
    expect(reasonFor('Bid/Ask', 'Bid/Ask')).toBe('unchanged');
  });
});

describe('allowed names', () => {
  it('exempts names only when they are passed explicitly', () => {
    expect(reasonFor('Nova Starling', 'Nova Starling')).toBe('unchanged');
    expect(reasonFor('Nova Starling', 'Nova Starling', ['Nova Starling'])).toBeUndefined();
    expect(reasonFor('Kepler-22b', 'Kepler-22b')).toBe('unchanged');
    expect(reasonFor('Kepler-22b', 'Kepler-22b', ['Kepler-22b'])).toBeUndefined();
  });

  it('still reports the English words next to a name', () => {
    expect(reasonFor('Port Liberty Market', 'Port Liberty Market', ['Port Liberty'])).toBe('unchanged');
  });

  it('matches whole words, in the given case or in capitals', () => {
    expect(reasonFor('HAVEN', 'HAVEN', ['Haven'])).toBeUndefined();
    expect(reasonFor('haven', 'haven', ['Haven'])).toBe('unchanged');
    expect(reasonFor('Trader', 'Trader', ['Trade'])).toBe('unchanged');
  });

  it('disregards empty entries', () => {
    expect(reasonFor('Fleet', 'Fleet', ['', ' ', '…'])).toBe('unchanged');
  });
});

describe('partly translated paragraphs', () => {
  it.each([
    [
      'Your fleet is ready. Choose a destination before the launch window closes.',
      'Votre flotte est prête. Choose a destination before the launch window closes.',
    ],
    [
      'The covered call expires on Friday. Shares are delivered at the strike price.',
      'L’option couverte expire vendredi. Shares are delivered at the strike price.',
    ],
    [
      'Warning: your 3 ships will leave the station in 5 days.',
      `Attention${NBSP}: your 4 ships will leave the station in 6 days.`,
    ],
    [
      'Permit granted.\n\nYou must renew it before the next audit.',
      'You must renew it before the next audit.\n\nPermis accordé.',
    ],
  ])('reports the English sentence kept in "%s"', (english, french) => {
    expect(reasonFor(english, french)).toBe('shared-english-sentence');
  });

  it('reports a short sentence only when it is complete', () => {
    expect(
      reasonFor(
        'Your fleet is ready. Choose a destination.',
        'Your fleet is ready. Choisissez une destination.',
      ),
    ).toBe('shared-english-sentence');
    expect(
      reasonFor(
        'Your fleet is ready for departure.',
        'Votre message « your fleet is ready » a été transmis.',
      ),
    ).toBeUndefined();
  });

  it('accepts a translation that keeps names or a short borrowed term', () => {
    expect(
      reasonFor(
        'Dock at Port Liberty with the Nova Starling crew.',
        'Amarrez-vous à Port Liberty avec l’équipage Nova Starling.',
      ),
    ).toBeUndefined();
    expect(
      reasonFor(
        'Open the trade desk to review your orders.',
        'Ouvrez le trade desk pour examiner vos ordres.',
      ),
    ).toBeUndefined();
  });

  it('lets an English title through once it is allowed', () => {
    const english = 'The broadcast “Songs of the Outer Belt” begins tonight.';
    const french = `L’émission «${NBSP}Songs of the Outer Belt${NBSP}» commence ce soir.`;
    expect(reasonFor(english, french)).toBe('shared-english-sentence');
    expect(reasonFor(english, french, ['Songs of the Outer Belt'])).toBeUndefined();
  });
});

describe('pairing', () => {
  it('returns the original and translated texts verbatim', () => {
    expect(
      untranslatedPairs(
        [caption(' Search orders: 12 ', { key: 'exchange/search', kind: 'placeholder' })],
        [caption('Search orders : 14', { key: 'exchange/search', kind: 'placeholder' })],
      ),
    ).toEqual([
      {
        key: 'exchange/search',
        kind: 'placeholder',
        original: ' Search orders: 12 ',
        translated: 'Search orders : 14',
        reason: 'only-values-differ',
      },
    ]);
  });

  it('ignores position and follows the English order', () => {
    const english = [
      caption('Bid', { key: 'exchange/bid' }),
      caption('Fleet', { key: 'nav/fleet' }),
      caption('Claims', { key: 'admin/claims' }),
    ];
    const french = [
      caption('Claims', { key: 'admin/claims' }),
      caption('Flotte', { key: 'nav/fleet' }),
      caption('Bid', { key: 'exchange/bid' }),
    ];
    expect(untranslatedPairs(english, french).map((finding) => finding.key)).toEqual([
      'exchange/bid',
      'admin/claims',
    ]);
  });

  it('skips captions missing from either side', () => {
    expect(untranslatedPairs([caption('Bid', { key: 'a' })], [caption('Bid', { key: 'b' })])).toEqual([]);
    expect(untranslatedPairs([caption('Bid')], [])).toEqual([]);
    expect(untranslatedPairs([], [caption('Bid')])).toEqual([]);
  });

  it('keeps the attributes of one control apart', () => {
    const key = 'orders/cancel';
    const english = [
      caption('Cancel', { key }),
      caption('Cancel the order', { key, kind: 'title' }),
      caption('Cancel', { key, kind: 'aria-label' }),
      caption('Order chart', { key, kind: 'alt' }),
    ];
    const french = [
      caption('Annuler', { key }),
      caption('Cancel the order', { key, kind: 'title' }),
      caption('Annuler', { key, kind: 'aria-label' }),
      caption('Order chart', { key, kind: 'placeholder' }),
    ];
    expect(untranslatedPairs(english, french)).toEqual([
      {
        key,
        kind: 'title',
        original: 'Cancel the order',
        translated: 'Cancel the order',
        reason: 'unchanged',
      },
    ]);
  });

  it('accepts keys that look like object members', () => {
    for (const key of ['__proto__', 'constructor', '']) {
      expect(untranslatedPairs([caption('Home', { key })], [caption('Accueil', { key })])).toEqual([]);
      expect(untranslatedPairs([caption('Home', { key })], [caption('Home', { key })])).toHaveLength(1);
    }
  });

  it('skips a user name marked on either side', () => {
    const plain = caption('TradeKing');
    const ignored = caption('TradeKing', { ignore: true });
    expect(untranslatedPairs([plain], [plain])).toHaveLength(1);
    expect(untranslatedPairs([ignored], [plain])).toEqual([]);
    expect(untranslatedPairs([plain], [ignored])).toEqual([]);
    expect(untranslatedPairs([ignored], [ignored])).toEqual([]);
  });

  it('reports a repeated caption once', () => {
    const repeated = [caption('Fleet'), caption('Fleet')];
    expect(untranslatedPairs(repeated, repeated)).toHaveLength(1);
  });

  it('leaves its inputs untouched', () => {
    const english = Object.freeze([Object.freeze(caption('Port Liberty'))]);
    const french = Object.freeze([Object.freeze(caption('Port Liberty'))]);
    const allow = Object.freeze(['Port Liberty', 'Port']);
    expect(untranslatedPairs(english, french, { allow })).toEqual([]);
    expect(allow).toEqual(['Port Liberty', 'Port']);
  });
});

describe('very long captions', () => {
  // The runner's own timeout is the bound: a super-linear scan would exceed it.
  it.each([
    ['one endless word', 'z'.repeat(50_000)],
    ['endless opening punctuation', `${'('.repeat(50_000)}fleet`],
    ['endless numbers', `fleet ${'1 '.repeat(50_000)}`],
    ['endless separators', `fleet ${'1,'.repeat(50_000)}`],
  ])('handles %s', (_description, text) => {
    expect(reasonFor(text, text)).toBe('unchanged');
  });

  it('handles long, different paragraphs', () => {
    const english = 'the fleet will leave this station '.repeat(5_000);
    const french = 'la flotte va quitter cette station '.repeat(5_000);
    expect(reasonFor(english, french)).toBeUndefined();
  });
});
