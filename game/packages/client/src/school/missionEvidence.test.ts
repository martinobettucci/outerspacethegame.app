/** @verifies docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
import { describe, expect, it } from 'vitest';

import { deriveEvidence } from './missionEvidence.js';
import type {
  AssignmentObservation,
  ContactObservation,
  ContactSource,
  Evidence,
  Observations,
  ProbeObservation,
  ProbeStatus,
  SiteObservation,
  SiteState,
  WorkStatus,
} from './missionEvidence.js';

const NOTHING: Evidence = {
  home: false,
  crew: false,
  scope: 'absent',
  mine: 'absent',
  farm: 'absent',
  probe: 'absent',
  signal: false,
  readyToSurvey: false,
};

function observe(over: Partial<Observations> = {}): Observations {
  return {
    owner: 'player-1',
    home: null,
    pilot: null,
    sites: [],
    probes: [],
    contacts: [],
    assignments: [],
    ...over,
  };
}

function site(over: Partial<SiteObservation> = {}): SiteObservation {
  return {
    id: 'site-1',
    planet: 'planet-1',
    kind: 'mine',
    state: 'active',
    flow: 5,
    workers: 10,
    ...over,
  };
}

function probe(over: Partial<ProbeObservation> = {}): ProbeObservation {
  return { id: 'probe-1', level: 1, state: 'ready', confirmedReturn: false, ...over };
}

function contact(over: Partial<ContactObservation> = {}): ContactObservation {
  return { id: 'contact-1', source: 'telescope', isForeign: true, visible: true, ...over };
}

function assignment(over: Partial<AssignmentObservation> = {}): AssignmentObservation {
  return { site: 'site-1', before: 0, confirmed: 10, ...over };
}

const SETTLED = {
  home: 'planet-1',
  pilot: { bound: true, living: true },
} satisfies Partial<Observations>;

function permutations<T>(items: readonly T[]): T[][] {
  if (items.length === 0) return [[]];
  return items.flatMap((item, index) =>
    permutations([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [item, ...rest]),
  );
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

describe('deriveEvidence', () => {
  it('claims nothing when nothing has been observed', () => {
    expect(deriveEvidence(observe())).toEqual(NOTHING);
  });

  describe('home', () => {
    it('is true for a named home with a bound, living pilot', () => {
      expect(deriveEvidence(observe(SETTLED)).home).toBe(true);
    });

    it.each<[string, Partial<Observations>]>([
      ['no home', { home: null }],
      ['a blank home', { home: ' ' }],
      ['no pilot', { pilot: null }],
      ['an unbound pilot', { pilot: { bound: false, living: true } }],
      ['a dead pilot', { pilot: { bound: true, living: false } }],
      ['an unidentified owner', { owner: '' }],
    ])('is false with %s', (_label, over) => {
      expect(deriveEvidence(observe({ ...SETTLED, ...over })).home).toBe(false);
    });
  });

  describe('sites', () => {
    it.each<[SiteState, number | null, WorkStatus]>([
      ['building', null, 'building'],
      ['building', 5, 'building'],
      ['active', 5, 'working'],
      ['active', 0, 'idle'],
      ['active', -5, 'idle'],
      ['active', null, 'idle'],
      ['active', Number.NaN, 'idle'],
      ['active', Number.POSITIVE_INFINITY, 'idle'],
      ['idle', 5, 'idle'],
      ['damaged', 5, 'idle'],
      ['abandoned', 5, 'absent'],
    ])('reads a %s mine or farm with flow %s as %s', (state, flow, expected) => {
      expect(deriveEvidence(observe({ sites: [site({ state, flow })] }))).toEqual({
        ...NOTHING,
        mine: expected,
      });
      expect(deriveEvidence(observe({ sites: [site({ kind: 'farm', state, flow })] }))).toEqual({
        ...NOTHING,
        farm: expected,
      });
    });

    it.each<[SiteState, WorkStatus]>([
      ['building', 'building'],
      ['active', 'working'],
      ['idle', 'idle'],
      ['damaged', 'idle'],
      ['abandoned', 'absent'],
    ])('reads a %s telescope as %s without needing output', (state, expected) => {
      const sites = [site({ kind: 'scope', state, flow: null })];
      expect(deriveEvidence(observe({ sites })).scope).toBe(expected);
    });

    it('does not report a site of another kind as any lesson', () => {
      expect(deriveEvidence(observe({ sites: [site({ kind: 'other' })] }))).toEqual(NOTHING);
    });

    it('keeps the furthest status among several sites, whatever their order', () => {
      const building = site({ id: 'a', state: 'building' });
      const idle = site({ id: 'b', state: 'idle' });
      const working = site({ id: 'c' });
      const abandoned = site({ id: 'd', state: 'abandoned' });

      for (const sites of permutations([building, idle, working, abandoned])) {
        expect(deriveEvidence(observe({ sites })).mine).toBe('working');
      }
      for (const sites of permutations([building, idle, abandoned])) {
        expect(deriveEvidence(observe({ sites })).mine).toBe('idle');
      }
    });

    it('lets a working sighting win over a weaker sighting of the same site', () => {
      for (const sites of permutations([site({ state: 'idle', flow: 0 }), site()])) {
        expect(deriveEvidence(observe({ sites })).mine).toBe('working');
      }
    });

    it('never combines two sightings into work that neither one shows', () => {
      const sites = [site({ state: 'active', flow: null }), site({ state: 'idle', flow: 5 })];
      expect(deriveEvidence(observe({ sites })).mine).toBe('idle');
    });

    it('discards only the id shared by two different sites', () => {
      const clash = [
        site({ id: 'x', kind: 'mine' }),
        site({ id: 'x', kind: 'farm' }),
        site({ id: 'x', kind: 'mine' }),
        site({ id: 'y', kind: 'farm', state: 'building' }),
      ];
      for (const sites of permutations(clash)) {
        expect(deriveEvidence(observe({ sites }))).toEqual({ ...NOTHING, farm: 'building' });
      }
    });

    it('treats one id on two planets as a collision', () => {
      const sites = [site({ planet: 'planet-1' }), site({ planet: 'planet-2' })];
      expect(deriveEvidence(observe({ sites })).mine).toBe('absent');
    });

    it('accepts ids that are also object property names', () => {
      const sites = [site({ id: '__proto__' }), site({ id: 'constructor', kind: 'farm' })];
      expect(deriveEvidence(observe({ sites }))).toEqual({
        ...NOTHING,
        mine: 'working',
        farm: 'working',
      });
    });
  });

  describe('crew', () => {
    it.each<[string, Partial<AssignmentObservation>]>([
      ['an increase', { before: 0, confirmed: 10 }],
      ['a decrease', { before: 10, confirmed: 4 }],
    ])('accepts %s confirmed on an active site', (_label, over) => {
      const input = observe({ sites: [site()], assignments: [assignment(over)] });
      expect(deriveEvidence(input).crew).toBe(true);
    });

    it('accepts any kind of active site, with or without output', () => {
      const sites = [site({ kind: 'other', flow: null })];
      expect(deriveEvidence(observe({ sites, assignments: [assignment()] })).crew).toBe(true);
    });

    it.each<[string, Partial<AssignmentObservation>]>([
      ['is unconfirmed', { confirmed: null }],
      ['changes nothing', { before: 10, confirmed: 10 }],
      ['names an unknown site', { site: 'elsewhere' }],
      ['has a malformed confirmation', { confirmed: Number.NaN }],
      ['has a negative confirmation', { confirmed: -1 }],
      ['has a malformed starting count', { before: Number.NaN }],
    ])('rejects an assignment that %s', (_label, over) => {
      const input = observe({ sites: [site()], assignments: [assignment(over)] });
      expect(deriveEvidence(input).crew).toBe(false);
    });

    it.each<SiteState>(['building', 'idle', 'damaged', 'abandoned'])(
      'rejects an assignment on a site that is %s',
      (state) => {
        const input = observe({ sites: [site({ state })], assignments: [assignment()] });
        expect(deriveEvidence(input).crew).toBe(false);
      },
    );

    it('does not infer an assignment from workers already present', () => {
      expect(deriveEvidence(observe({ sites: [site({ workers: 50 })] })).crew).toBe(false);
    });

    it('rejects an assignment to an ambiguous site id', () => {
      const sites = [site(), site({ kind: 'farm' })];
      expect(deriveEvidence(observe({ sites, assignments: [assignment()] })).crew).toBe(false);
    });

    it('rejects an assignment without an identified owner', () => {
      const input = observe({ owner: '', sites: [site()], assignments: [assignment()] });
      expect(deriveEvidence(input).crew).toBe(false);
    });

    it('finds the one valid assignment in any order', () => {
      const rows = [assignment({ confirmed: null }), assignment(), assignment({ site: 'gone' })];
      for (const assignments of permutations(rows)) {
        expect(deriveEvidence(observe({ sites: [site()], assignments })).crew).toBe(true);
      }
    });
  });

  describe('probe', () => {
    it.each<[ProbeObservation['state'], boolean, ProbeStatus]>([
      ['building', false, 'building'],
      ['building', true, 'building'],
      ['ready', false, 'ready'],
      ['ready', true, 'ready'],
      ['inflight', false, 'flying'],
      ['inflight', true, 'flying'],
      ['surveyed', false, 'flying'],
      ['surveyed', true, 'surveyed'],
    ])('reads %s with confirmedReturn=%s as %s', (state, confirmedReturn, expected) => {
      const probes = [probe({ state, confirmedReturn })];
      expect(deriveEvidence(observe({ probes })).probe).toBe(expected);
    });

    it('keeps the furthest status among several probes, whatever their order', () => {
      const rows = [
        probe({ id: 'a', state: 'building' }),
        probe({ id: 'b', state: 'surveyed', confirmedReturn: true }),
        probe({ id: 'c', state: 'inflight' }),
        probe({ id: 'd', state: 'ready' }),
      ];
      for (const probes of permutations(rows)) {
        expect(deriveEvidence(observe({ probes })).probe).toBe('surveyed');
      }
    });
  });

  describe('signal', () => {
    it.each<[ContactSource, boolean]>([
      ['local', true],
      ['probe', true],
      ['telescope', true],
      ['public', false],
      ['allied', false],
    ])('from a visible %s contact is %s', (source, expected) => {
      expect(deriveEvidence(observe({ contacts: [contact({ source })] })).signal).toBe(expected);
    });

    it('counts a contact that is seen but not yet classified', () => {
      expect(deriveEvidence(observe({ contacts: [contact({ isForeign: null })] })).signal).toBe(true);
    });

    it("does not count the player's own objects", () => {
      expect(deriveEvidence(observe({ contacts: [contact({ isForeign: false })] })).signal).toBe(false);
    });

    it('does not count an id that a direct sighting identifies as own', () => {
      const rows = [contact({ isForeign: null }), contact({ source: 'local', isForeign: false })];
      for (const contacts of permutations(rows)) {
        expect(deriveEvidence(observe({ contacts })).signal).toBe(false);
      }
    });

    it('counts a direct sighting of something also known publicly', () => {
      const rows = [contact({ source: 'public' }), contact({ source: 'local' })];
      for (const contacts of permutations(rows)) {
        expect(deriveEvidence(observe({ contacts })).signal).toBe(true);
      }
    });

    it('is unaffected by hidden records, even ones sharing a visible id', () => {
      const hidden = [
        contact({ visible: false, isForeign: false }),
        contact({ id: 'secret', visible: false }),
      ];
      expect(deriveEvidence(observe({ contacts: hidden }))).toEqual(NOTHING);
      for (const contacts of permutations([...hidden, contact()])) {
        expect(deriveEvidence(observe({ contacts })).signal).toBe(true);
      }
    });
  });

  describe('readyToSurvey', () => {
    const prepared = observe({ ...SETTLED, probes: [probe()], contacts: [contact()] });

    it('holds with a true home, a ready probe and a direct signal', () => {
      expect(deriveEvidence(prepared).readyToSurvey).toBe(true);
    });

    it.each<[string, Partial<Observations>]>([
      ['a true home', { pilot: { bound: true, living: false } }],
      ['any probe', { probes: [] }],
      ['a finished probe', { probes: [probe({ state: 'building' })] }],
      ['a probe still on the pad', { probes: [probe({ state: 'inflight' })] }],
      ['a direct signal', { contacts: [contact({ source: 'allied' })] }],
    ])('fails without %s', (_label, over) => {
      expect(deriveEvidence({ ...prepared, ...over }).readyToSurvey).toBe(false);
    });

    it('still sees a ready probe after another has completed a survey', () => {
      const probes = [probe({ id: 'done', state: 'surveyed', confirmedReturn: true }), probe()];
      expect(deriveEvidence({ ...prepared, probes })).toMatchObject({
        probe: 'surveyed',
        readyToSurvey: true,
      });
    });

    it('does not trust a probe reported both ready and in flight', () => {
      for (const probes of permutations([probe(), probe({ state: 'inflight' })])) {
        expect(deriveEvidence({ ...prepared, probes })).toMatchObject({
          probe: 'flying',
          readyToSurvey: false,
        });
      }
    });
  });

  describe('as a whole', () => {
    const full = observe({
      ...SETTLED,
      sites: [
        site({ id: 'mine-secret' }),
        site({ id: 'farm-secret', kind: 'farm', flow: 0 }),
        site({ id: 'scope-secret', kind: 'scope', flow: null }),
      ],
      probes: [probe({ id: 'p1' }), probe({ id: 'p2', state: 'inflight' })],
      contacts: [contact({ id: 'c1' }), contact({ id: 'c2', visible: false })],
      assignments: [assignment({ site: 'mine-secret' }), assignment({ site: 'farm-secret' })],
    });

    const expected: Evidence = {
      home: true,
      crew: true,
      scope: 'working',
      mine: 'working',
      farm: 'idle',
      probe: 'flying',
      signal: true,
      readyToSurvey: true,
    };

    it('returns exactly the evidence fields and nothing from the records', () => {
      // toStrictEqual rejects any extra key, so no source field can slip through.
      expect(deriveEvidence(full)).toStrictEqual(expected);
    });

    it('gives the same answer for every ordering of every list', () => {
      for (const sites of permutations(full.sites)) {
        for (const probes of permutations(full.probes)) {
          for (const contacts of permutations(full.contacts)) {
            for (const assignments of permutations(full.assignments)) {
              expect(deriveEvidence({ ...full, sites, probes, contacts, assignments })).toStrictEqual(
                expected,
              );
            }
          }
        }
      }
    });

    it('is repeatable and leaves frozen input untouched', () => {
      const frozen = deepFreeze(structuredClone(full));
      expect(deriveEvidence(frozen)).toStrictEqual(expected);
      expect(deriveEvidence(frozen)).toStrictEqual(expected);
      expect(frozen).toStrictEqual(full);
    });
  });
});
