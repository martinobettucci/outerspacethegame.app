/** @verifies docs/BACKLOG.md#O1-55 | docs/BOURSE.md §9 | docs/BROADCAST.md §§7.2/7.4 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §10.32 */
/** @verifies docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { describe, expect, it } from 'vitest';
import { bridgeKey, keyCap, routes } from './bridgeKeys.js';
import type { Availability, BridgeKeyContext, BridgeKeyEvent, Route } from './bridgeKeys.js';

const CAPS: readonly (readonly [Route, string])[] = [
  ['galaxy', 'G'],
  ['directory', 'W'],
  ['planet', 'P'],
  ['fleet', 'F'],
  ['market', 'M'],
  ['bourse', 'X'],
  ['comms', 'C'],
  ['factions', 'B'],
  ['defense', 'D'],
  ['registry', 'R'],
  ['watch', 'H'],
  ['codex', '?'],
  ['access', 'I'],
];

const EVERYTHING: Availability = { hasWorld: true, localRegistry: true, hotkeys: true };

function press(key: string, overrides: Partial<BridgeKeyEvent> = {}): BridgeKeyEvent {
  return {
    key,
    shiftKey: false,
    metaKey: false,
    altKey: false,
    ctrlKey: false,
    repeat: false,
    isComposing: false,
    defaultPrevented: false,
    ...overrides,
  };
}

function on(overrides: Partial<BridgeKeyContext> = {}): BridgeKeyContext {
  return { ...EVERYTHING, typing: false, modal: false, ...overrides };
}

describe('keyCap', () => {
  it.each(CAPS)('shows %s as %s', (route, cap) => {
    expect(keyCap(route)).toBe(cap);
  });

  it('gives every route its own key', () => {
    expect(new Set(CAPS.map(([route]) => keyCap(route))).size).toBe(CAPS.length);
  });
});

describe('bridgeKey', () => {
  describe('matching', () => {
    it.each(CAPS)('opens %s with %s, in either case, with or without Shift', (route, cap) => {
      for (const key of [cap, cap.toLowerCase()]) {
        expect(bridgeKey(press(key), on())).toBe(route);
        expect(bridgeKey(press(key, { shiftKey: true }), on())).toBe(route);
      }
    });

    it.each([
      '',
      ' ',
      'a',
      '1',
      '/',
      ',',
      'Enter',
      'Escape',
      'Tab',
      'Shift',
      'F1',
      'Dead',
      'Process',
      'GG',
    ])('ignores the unassigned key %j', (key) => {
      expect(bridgeKey(press(key), on())).toBeNull();
    });

    it.each([
      ['dotless i', '\u0131'],
      ['dotted capital I', '\u0130'],
      ['Cyrillic Es', '\u0421'],
      ['full-width G', '\uFF27'],
    ])('does not mistake %s for an assigned letter', (_name, key) => {
      expect(bridgeKey(press(key), on())).toBeNull();
    });

    it.each(['constructor', 'toString', '__proto__'])('ignores the object member name %s', (key) => {
      expect(bridgeKey(press(key), on())).toBeNull();
    });
  });

  describe('event guards', () => {
    it.each(['metaKey', 'altKey', 'ctrlKey', 'repeat', 'isComposing', 'defaultPrevented'] as const)(
      'rejects every key when %s is set, even with Shift',
      (flag) => {
        for (const [, cap] of CAPS) {
          expect(bridgeKey(press(cap, { [flag]: true }), on())).toBeNull();
          expect(bridgeKey(press(cap, { [flag]: true, shiftKey: true }), on())).toBeNull();
        }
      },
    );

    it('rejects AltGr reported as Ctrl+Alt', () => {
      expect(bridgeKey(press('?', { ctrlKey: true, altKey: true }), on())).toBeNull();
    });
  });

  describe('context guards', () => {
    it.each([
      ['shortcuts are off', { hotkeys: false }],
      ['the player is typing', { typing: true }],
      ['a modal is open', { modal: true }],
    ])('rejects every key, palette included, when %s', (_name, overrides) => {
      for (const [, cap] of CAPS) {
        expect(bridgeKey(press(cap), on(overrides))).toBeNull();
      }
    });

    it('closes only the planet route without a world', () => {
      for (const [route, cap] of CAPS) {
        expect(bridgeKey(press(cap), on({ hasWorld: false }))).toBe(route === 'planet' ? null : route);
      }
    });

    it('closes only the registry route without a local registry', () => {
      for (const [route, cap] of CAPS) {
        expect(bridgeKey(press(cap), on({ localRegistry: false }))).toBe(
          route === 'registry' ? null : route,
        );
      }
    });
  });

  it('leaves its inputs untouched', () => {
    const event = Object.freeze(press('g'));
    const context = Object.freeze(on());
    expect(bridgeKey(event, context)).toBe('galaxy');
  });
});

describe('routes', () => {
  const ALL_IDS = CAPS.map(([route]) => route).filter((route) => route !== 'access');

  it.each([
    [
      'en',
      [
        'Galaxy',
        'World index',
        'Planets',
        'Fleet',
        'Market',
        'Exchange',
        'Comms',
        'Factions',
        'Defense',
        'Registry',
        'First watch',
        'Codex',
      ],
    ],
    [
      'fr',
      [
        'Galaxie',
        'Mondes',
        'Planètes',
        'Flotte',
        'Marché',
        'Bourse',
        'Communications',
        'Factions',
        'Défense',
        'Registre',
        'Formation',
        'Codex',
      ],
    ],
  ] as const)('lists the exact %s titles in order', (lang, titles) => {
    expect(routes(EVERYTHING, lang).map(({ title }) => title)).toEqual(titles);
  });

  describe.each(['en', 'fr'] as const)('in %s', (lang) => {
    it('lists every route except the palette itself', () => {
      expect(routes(EVERYTHING, lang).map(({ id }) => id)).toEqual(ALL_IDS);
    });

    it('omits the planet without a world, even when a name is supplied', () => {
      const ids = routes({ ...EVERYTHING, hasWorld: false }, lang, 'Vesper').map(({ id }) => id);
      expect(ids).toEqual(ALL_IDS.filter((id) => id !== 'planet'));
    });

    it('omits the registry without a local registry', () => {
      const ids = routes({ ...EVERYTHING, localRegistry: false }, lang).map(({ id }) => id);
      expect(ids).toEqual(ALL_IDS.filter((id) => id !== 'registry'));
    });

    it('shows the key cap of each route', () => {
      for (const { id, key } of routes(EVERYTHING, lang)) {
        expect(key).toBe(keyCap(id));
      }
    });

    it('keeps the routes but blanks their keys when shortcuts are off', () => {
      const listed = routes({ ...EVERYTHING, hotkeys: false }, lang);
      expect(listed).toEqual(routes(EVERYTHING, lang).map((route) => ({ ...route, key: '' })));
    });

    it('names only the planet entry after the first world', () => {
      const expected = routes(EVERYTHING, lang).map((route) =>
        route.id === 'planet' ? { ...route, title: 'Vesper' } : route,
      );
      expect(routes(EVERYTHING, lang, 'Vesper')).toEqual(expected);
      expect(routes(EVERYTHING, lang, '  Vesper ')).toEqual(expected);
    });

    it.each(['', '   '])('keeps the generic planet title for the blank name %j', (name) => {
      expect(routes(EVERYTHING, lang, name)).toEqual(routes(EVERYTHING, lang));
    });

    it('gives each route a distinct, trimmed, single-line hint', () => {
      const hints = routes(EVERYTHING, lang).map(({ hint }) => hint);
      expect(new Set(hints).size).toBe(ALL_IDS.length);
      for (const hint of hints) {
        expect(hint).not.toBe('');
        expect(hint).toBe(hint.trim());
        expect(hint).not.toMatch(/[\r\n]/);
      }
    });
  });

  it('translates every hint', () => {
    const french = new Map(routes(EVERYTHING, 'fr').map(({ id, hint }) => [id, hint]));
    for (const { id, hint } of routes(EVERYTHING, 'en')) {
      expect(french.get(id)).toBeDefined();
      expect(french.get(id)).not.toBe(hint);
    }
  });

  it('returns independent entries on each call', () => {
    const first = routes(EVERYTHING, 'en');
    const second = routes(EVERYTHING, 'en');
    expect(second).not.toBe(first);
    expect(second[0]).not.toBe(first[0]);
    expect(second).toEqual(first);
  });

  it.each([
    { hasWorld: true, localRegistry: true },
    { hasWorld: true, localRegistry: false },
    { hasWorld: false, localRegistry: true },
    { hasWorld: false, localRegistry: false },
  ])('agrees with bridgeKey on what is reachable for %j', (access) => {
    const listed = new Set<Route>(routes({ ...access, hotkeys: true }, 'en').map(({ id }) => id));
    for (const route of ALL_IDS) {
      expect(bridgeKey(press(keyCap(route)), on(access))).toBe(listed.has(route) ? route : null);
    }
  });
});
