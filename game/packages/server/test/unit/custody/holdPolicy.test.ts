/** @verifies docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { describe, expect, it } from 'vitest';
import { deniedDuring, serviceRefusal } from '../../../src/custody/holdPolicy.js';
import type { Access, SuspensionMode } from '../../../src/custody/holdPolicy.js';

type Denials = Readonly<Record<SuspensionMode, boolean>>;

const row = (active: boolean, packing: boolean, sealed: boolean): Denials => ({
  active,
  packing,
  sealed,
});

// Written out by hand from the specification, never derived from the module.
// true = denied. Columns: active, packing, sealed.
const EXPECTED: Readonly<Record<Access, Denials>> = {
  production: row(false, false, true),
  newMarket: row(false, true, true),
  newCustody: row(false, true, true),
  outbound: row(false, false, false),
  guestPickup: row(false, false, false),
  hostSupply: row(false, false, true),
  civilLanding: row(false, false, true),
  externalFlight: row(false, false, false),
  observation: row(false, false, false),
  crossingPaid: row(false, false, true),
  crossingFree: row(false, false, false),
  combat: row(false, false, false),
  foreclose: row(false, false, false),
  garrison: row(false, false, true),
  staff: row(false, false, true),
  departure: row(false, false, false),
  install: row(false, false, true),
  credits: row(false, false, true),
  exodus: row(false, true, true),
};

const MODES: readonly SuspensionMode[] = ['active', 'packing', 'sealed'];
const LANGS = ['fr', 'en'] as const;
const ACTIONS = Object.keys(EXPECTED) as Access[];

const GENERIC = {
  fr: 'Ce service n’est pas disponible ici.',
  en: 'This service is not available here.',
} as const;

/** Passes a value the type system would reject, as untrusted callers may. */
const forged = (value: unknown): never => value as never;

const MALFORMED: readonly unknown[] = [
  '',
  'ACTIVE',
  ' active',
  'unknown',
  'constructor',
  'toString',
  '__proto__',
  'hasOwnProperty',
  0,
  null,
  undefined,
  {},
  ['active'],
  ['outbound'],
];

describe('deniedDuring', () => {
  it('covers all 19 actions', () => {
    expect(ACTIONS).toHaveLength(19);
  });

  for (const mode of MODES) {
    for (const action of ACTIONS) {
      const denied = EXPECTED[action][mode];
      it(`${denied ? 'denies' : 'allows'} ${action} while ${mode}`, () => {
        expect(deniedDuring(mode, action)).toBe(denied);
      });
    }
  }

  it('denies every action for a malformed mode', () => {
    for (const mode of MALFORMED) {
      for (const action of ACTIONS) {
        expect(deniedDuring(forged(mode), action)).toBe(true);
      }
    }
  });

  it('denies a malformed action in every mode, including active', () => {
    for (const mode of MODES) {
      for (const action of MALFORMED) {
        expect(deniedDuring(mode, forged(action))).toBe(true);
      }
    }
  });

  it('denies when both arguments are malformed', () => {
    for (const value of MALFORMED) {
      expect(deniedDuring(forged(value), forged(value))).toBe(true);
    }
  });
});

const serviceNotice = (mode: SuspensionMode, action: Access, lang: 'fr' | 'en') =>
  serviceRefusal(mode, action)?.[lang] ?? null;

describe('serviceRefusal', () => {
  it('returns a sentence exactly when the service is denied', () => {
    for (const mode of MODES) {
      for (const action of ACTIONS) {
        for (const lang of LANGS) {
          const notice = serviceNotice(mode, action, lang);
          if (EXPECTED[action][mode]) {
            expect(notice).toMatch(/^\p{Lu}.+\.$/u);
          } else {
            expect(notice).toBeNull();
          }
        }
      }
    }
  });

  it('keeps representative wording stable', () => {
    expect(serviceNotice('packing', 'newMarket', 'fr')).toBe(
      'Aucune nouvelle offre de marché ne peut être ouverte ici.',
    );
    expect(serviceNotice('packing', 'newMarket', 'en')).toBe('New market offers cannot be opened here.');
    expect(serviceNotice('sealed', 'civilLanding', 'fr')).toBe(
      'Les vaisseaux civils ne peuvent pas atterrir ici.',
    );
    expect(serviceNotice('sealed', 'civilLanding', 'en')).toBe('Civil ships cannot land here.');
  });

  it('does not reveal which mode caused the denial', () => {
    for (const action of ACTIONS) {
      for (const lang of LANGS) {
        const notices = new Set(
          [...MODES, forged('unknown')]
            .map((mode) => serviceNotice(mode, action, lang))
            .filter((notice) => notice !== null),
        );
        expect(notices.size).toBe(1);
      }
    }
  });

  it('mentions no suspension state, number or timing', () => {
    const privateDetail =
      /\d|pack|seal|scell|suspen|emball|until|jusqu|soon|bientôt|hour|heure|\bdays?\b|\bjours?\b/i;
    for (const action of ACTIONS) {
      for (const lang of LANGS) {
        // An unknown mode denies everything, so this reaches every sentence.
        expect(serviceNotice(forged('unknown'), action, lang)).not.toMatch(privateDetail);
      }
    }
  });

  it('gives every action its own sentence in each language', () => {
    const sentences = ACTIONS.flatMap((action) =>
      LANGS.map((lang) => serviceNotice(forged('unknown'), action, lang)),
    );
    expect(new Set(sentences).size).toBe(ACTIONS.length * LANGS.length);
  });

  it('uses a generic sentence for malformed actions without echoing them', () => {
    for (const mode of MODES) {
      for (const action of MALFORMED) {
        for (const lang of LANGS) {
          expect(serviceNotice(mode, forged(action), lang)).toBe(GENERIC[lang]);
        }
      }
    }
  });
});
