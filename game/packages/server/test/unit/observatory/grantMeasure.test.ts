/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { describe, expect, it } from 'vitest';
import {
  GRANT_ISSUE_CODES,
  QUANTITY_TOLERANCE,
  inspectGrants,
  safeGrantReport,
  type GrantCampaign,
  type GrantInspection,
  type GrantIssueCode,
  type GrantStatement,
  type GrantTitle,
  type JournalObservation,
} from '../../../src/observatory/grantMeasure.js';

type Draft<T> = { -readonly [K in keyof T]: T[K] };

interface DraftCampaign {
  statements: Draft<GrantStatement>[];
  titles: Draft<GrantTitle>[];
  journal: Draft<JournalObservation>[];
}

type IssueCounts = Partial<Record<GrantIssueCode, number>>;

const ALPHA = 'realm-alpha';
const BETA = 'realm-beta';
const GAMMA = 'realm-gamma';
const SINGLE_AT = 1_766_000_000_123;
const PACK_AT = 1_766_000_111_456;
const BETA_AT = 1_766_000_222_789;
const FREE_AT = 1_766_000_333_987;

function emptyCampaign(): DraftCampaign {
  return { statements: [], titles: [], journal: [] };
}

function masses(rank: number): Record<string, number> {
  return { ferrite: 1200.5 + rank, cryolite: 0.1 + rank * 0.2, noxgas: 3_000_000 + rank };
}

function award(
  campaign: DraftCampaign,
  grant: {
    realm: string;
    docket: string;
    owner: string;
    at: number;
    worldIds: readonly string[];
    quantities?: (rank: number) => Record<string, number>;
  },
): void {
  const { realm, docket, owner, at, worldIds, quantities = masses } = grant;
  campaign.statements.push({
    id: docket,
    owner,
    realm,
    at,
    state: 'awarded',
    count: worldIds.length === 5 ? 5 : 1,
    worldIds: [...worldIds],
  });
  worldIds.forEach((id, rank) => {
    campaign.titles.push({ id, at, realm, docket, initial: quantities(rank) });
    campaign.journal.push({ id, at, realm, deposits: quantities(rank) });
  });
}

/**
 * Two realms reusing the same local ids, a pack of five, two single grants, a
 * pending dossier and three ordinary worlds.
 */
function soundCampaign(): DraftCampaign {
  const campaign = emptyCampaign();
  award(campaign, {
    realm: ALPHA,
    docket: 'docket-single',
    owner: 'owner-ada',
    at: SINGLE_AT,
    worldIds: ['world-s1'],
  });
  award(campaign, {
    realm: ALPHA,
    docket: 'docket-pack',
    owner: 'owner-bo',
    at: PACK_AT,
    worldIds: ['world-p1', 'world-p2', 'world-p3', 'world-p4', 'world-p5'],
  });
  award(campaign, {
    realm: BETA,
    docket: 'docket-single',
    owner: 'owner-cy',
    at: BETA_AT,
    worldIds: ['world-s1'],
  });
  campaign.statements.push({
    id: 'docket-waiting',
    owner: 'owner-ada',
    realm: ALPHA,
    at: SINGLE_AT,
    state: 'pending',
    count: 5,
    worldIds: [],
  });
  campaign.journal.push(
    { id: 'world-free', at: FREE_AT, realm: ALPHA, deposits: { ferrite: 7 } },
    { id: 'world-free', at: FREE_AT, realm: BETA, deposits: {} },
    { id: 'world-p1', at: FREE_AT, realm: BETA, deposits: { ferrite: 9 } },
  );
  return campaign;
}

function pick<T extends { readonly id: string; readonly realm: string }>(
  records: readonly T[],
  id: string,
  realm = ALPHA,
): T {
  const found = records.find((record) => record.id === id && record.realm === realm);
  if (found === undefined) throw new Error(`Fixture has no ${id} in ${realm}`);
  return found;
}

function drop<T>(records: T[], record: T): void {
  records.splice(records.indexOf(record), 1);
}

/** Lets a test hand over a value the types forbid. */
function forge<T>(value: unknown): T {
  return value as T;
}

function issueCounts(inspection: GrantInspection): IssueCounts {
  const counts: IssueCounts = {};
  for (const { code } of inspection.issues) counts[code] = (counts[code] ?? 0) + 1;
  return counts;
}

const packStatement = (campaign: DraftCampaign) => pick(campaign.statements, 'docket-pack');
const packTitle = (campaign: DraftCampaign) => pick(campaign.titles, 'world-p3');
const packEntry = (campaign: DraftCampaign) => pick(campaign.journal, 'world-p3');

describe('inspectGrants on a sound campaign', () => {
  it('reconciles every awarded dossier and counts ordinary worlds apart', () => {
    const inspection = inspectGrants(soundCampaign());

    expect(inspection.issues).toEqual([]);
    expect(inspection.verdict).toBe('reconciled');
    expect(inspection.dossiers).toEqual({ total: 4, reconciled: 3, inactive: 1, rejected: 0 });
    expect(inspection.worlds).toEqual({ promised: 7, reconciled: 7, rejected: 0 });
    expect(inspection.titles).toBe(7);
    expect(inspection.journal).toEqual({
      total: 10,
      granted: 7,
      free: 3,
      disputed: 0,
      invalid: 0,
    });
    expect(inspection.quantities.residual).toBe(0);
    expect(inspection.quantities.largestDrift).toBe(0);
  });

  it('accepts repeated observations of an ordinary world', () => {
    const campaign = soundCampaign();
    campaign.journal.push({ ...pick(campaign.journal, 'world-free') });

    const inspection = inspectGrants(campaign);

    expect(inspection.verdict).toBe('reconciled');
    expect(inspection.journal.free).toBe(4);
  });
});

describe('inspectGrants without any award', () => {
  it('does not present an empty campaign as a success', () => {
    const inspection = inspectGrants(emptyCampaign());

    expect(inspection).toEqual({
      verdict: 'nothing-awarded',
      dossiers: { total: 0, reconciled: 0, inactive: 0, rejected: 0 },
      worlds: { promised: 0, reconciled: 0, rejected: 0 },
      titles: 0,
      journal: { total: 0, granted: 0, free: 0, disputed: 0, invalid: 0 },
      quantities: { granted: 0, journaled: 0, residual: 0, largestDrift: 0 },
      issues: [],
    });
  });

  it('keeps the same verdict with only ordinary worlds and open dossiers', () => {
    const campaign = soundCampaign();
    campaign.statements = [pick(campaign.statements, 'docket-waiting')];
    campaign.titles = [];
    campaign.journal = [pick(campaign.journal, 'world-free')];

    const inspection = inspectGrants(campaign);

    expect(inspection.verdict).toBe('nothing-awarded');
    expect(inspection.dossiers.inactive).toBe(1);
    expect(inspection.journal.free).toBe(1);
  });
});

interface Mutation {
  readonly name: string;
  readonly mutate: (campaign: DraftCampaign) => void;
  readonly expected: IssueCounts;
}

const statementMutations: readonly Mutation[] = [
  ...(['pending', 'cancelled', 'expired'] as const).map(
    (state): Mutation => ({
      name: `state becomes ${state}`,
      mutate: (campaign) => {
        packStatement(campaign).state = state;
      },
      expected: { 'unawarded-worlds': 1, 'title-unawarded': 5 },
    }),
  ),
  {
    name: 'count is lower than the pack',
    mutate: (campaign) => {
      packStatement(campaign).count = 1;
    },
    expected: { 'pack-size': 1 },
  },
  {
    name: 'count is higher than the pack',
    mutate: (campaign) => {
      pick(campaign.statements, 'docket-single').count = 5;
    },
    expected: { 'pack-size': 1, 'partial-award': 1 },
  },
  {
    name: 'one world is no longer listed',
    mutate: (campaign) => {
      const statement = packStatement(campaign);
      statement.worldIds = statement.worldIds.slice(1);
    },
    expected: { 'pack-size': 1, 'title-unlisted': 1, 'partial-award': 1 },
  },
  {
    name: 'one world is listed twice',
    mutate: (campaign) => {
      packStatement(campaign).worldIds = ['world-p1', 'world-p1', 'world-p3', 'world-p4', 'world-p5'];
    },
    expected: { 'pack-repeat': 1, 'title-unlisted': 1, 'partial-award': 1 },
  },
  {
    name: 'one listed world is replaced',
    mutate: (campaign) => {
      const statement = packStatement(campaign);
      statement.worldIds = [...statement.worldIds.slice(0, 4), 'world-other'];
    },
    expected: {
      'title-missing': 1,
      'journal-missing': 1,
      'title-unlisted': 1,
      'partial-award': 1,
    },
  },
  {
    name: 'instant shifts',
    mutate: (campaign) => {
      packStatement(campaign).at += 1;
    },
    expected: { 'title-time-shift': 5, 'journal-time-shift': 5 },
  },
  {
    name: 'realm changes',
    mutate: (campaign) => {
      packStatement(campaign).realm = GAMMA;
    },
    expected: { 'title-wrong-realm': 5, 'journal-wrong-realm': 5, 'title-unknown-docket': 5 },
  },
  {
    name: 'id changes',
    mutate: (campaign) => {
      packStatement(campaign).id = 'docket-other';
    },
    expected: { 'title-wrong-docket': 5 },
  },
  {
    name: 'statement disappears',
    mutate: (campaign) => drop(campaign.statements, packStatement(campaign)),
    expected: { 'title-unknown-docket': 5 },
  },
  {
    name: 'statement is repeated',
    mutate: (campaign) => {
      campaign.statements.push({ ...packStatement(campaign) });
    },
    expected: { 'statement-duplicate': 1 },
  },
  {
    name: 'statement is repeated for another account',
    mutate: (campaign) => {
      campaign.statements.push({ ...packStatement(campaign), owner: 'owner-other' });
    },
    expected: { 'statement-duplicate': 1, 'account-conflict': 1 },
  },
  {
    name: 'another awarded dossier claims a world of the pack',
    mutate: (campaign) => {
      campaign.statements.push({
        ...packStatement(campaign),
        id: 'docket-rival',
        count: 1,
        worldIds: ['world-p3'],
      });
    },
    expected: { 'world-claimed-twice': 2, 'partial-award': 1 },
  },
  {
    name: 'owner is blank',
    mutate: (campaign) => {
      packStatement(campaign).owner = ' ';
    },
    expected: { 'account-invalid': 1 },
  },
  {
    name: 'count is outside 1 and 5',
    mutate: (campaign) => {
      packStatement(campaign).count = forge(3);
    },
    expected: { 'statement-invalid': 1 },
  },
  {
    name: 'state is unknown',
    mutate: (campaign) => {
      packStatement(campaign).state = forge('granted');
    },
    expected: { 'statement-invalid': 1 },
  },
  {
    name: 'instant is not finite',
    mutate: (campaign) => {
      packStatement(campaign).at = Number.NaN;
    },
    expected: { 'statement-invalid': 1 },
  },
  {
    name: 'a listed world is blank',
    mutate: (campaign) => {
      const statement = packStatement(campaign);
      statement.worldIds = [...statement.worldIds.slice(0, 4), ''];
    },
    expected: { 'statement-invalid': 1 },
  },
  {
    name: 'world list is absent',
    mutate: (campaign) => {
      packStatement(campaign).worldIds = forge(undefined);
    },
    expected: { 'statement-invalid': 1 },
  },
];

const titleMutations: readonly Mutation[] = [
  {
    name: 'title disappears',
    mutate: (campaign) => drop(campaign.titles, packTitle(campaign)),
    expected: { 'title-missing': 1, 'partial-award': 1 },
  },
  {
    name: 'title is repeated',
    mutate: (campaign) => {
      campaign.titles.push({ ...packTitle(campaign) });
    },
    expected: { 'title-duplicate': 1, 'partial-award': 1 },
  },
  {
    name: 'title names another dossier',
    mutate: (campaign) => {
      packTitle(campaign).docket = 'docket-single';
    },
    expected: { 'title-wrong-docket': 1, 'partial-award': 1 },
  },
  {
    name: 'title moves to another realm',
    mutate: (campaign) => {
      packTitle(campaign).realm = GAMMA;
    },
    expected: { 'title-wrong-realm': 1, 'title-unknown-docket': 1, 'partial-award': 1 },
  },
  {
    name: 'title names another world',
    mutate: (campaign) => {
      packTitle(campaign).id = 'world-other';
    },
    expected: { 'title-missing': 1, 'title-unlisted': 1, 'partial-award': 1 },
  },
  {
    name: 'title instant shifts',
    mutate: (campaign) => {
      packTitle(campaign).at -= 1;
    },
    expected: { 'title-time-shift': 1, 'partial-award': 1 },
  },
  {
    name: 'title mass changes',
    mutate: (campaign) => {
      const title = packTitle(campaign);
      title.initial = { ...title.initial, ferrite: 1 };
    },
    expected: { 'mass-mismatch': 1, 'partial-award': 1 },
  },
  {
    name: 'an extra world is titled on an awarded dossier',
    mutate: (campaign) => {
      campaign.titles.push({ ...packTitle(campaign), id: 'world-extra' });
    },
    expected: { 'title-unlisted': 1 },
  },
  {
    name: 'an extra world is titled on an open dossier',
    mutate: (campaign) => {
      campaign.titles.push({
        ...packTitle(campaign),
        id: 'world-extra',
        docket: 'docket-waiting',
      });
    },
    expected: { 'title-unawarded': 1 },
  },
  {
    name: 'an extra world is titled on an unknown dossier',
    mutate: (campaign) => {
      campaign.titles.push({ ...packTitle(campaign), id: 'world-extra', docket: 'docket-none' });
    },
    expected: { 'title-unknown-docket': 1 },
  },
  ...[
    { label: 'NaN mass', initial: { ferrite: Number.NaN } },
    { label: 'infinite mass', initial: { ferrite: Number.POSITIVE_INFINITY } },
    { label: 'negative mass', initial: { ferrite: -1 } },
    { label: 'textual mass', initial: { ferrite: '12' } },
    { label: 'blank resource', initial: { '': 12 } },
    { label: 'no mass at all', initial: { ferrite: 0 } },
    { label: 'no masses record', initial: null },
  ].map(
    ({ label, initial }): Mutation => ({
      name: `title carries ${label}`,
      mutate: (campaign) => {
        packTitle(campaign).initial = forge(initial);
      },
      expected: { 'title-invalid': 1, 'partial-award': 1 },
    }),
  ),
];

const journalMutations: readonly Mutation[] = [
  {
    name: 'observation disappears',
    mutate: (campaign) => drop(campaign.journal, packEntry(campaign)),
    expected: { 'journal-missing': 1, 'partial-award': 1 },
  },
  {
    name: 'observation is repeated',
    mutate: (campaign) => {
      campaign.journal.push({ ...packEntry(campaign) });
    },
    expected: { 'journal-duplicate': 1, 'partial-award': 1 },
  },
  {
    name: 'observation moves to another realm',
    mutate: (campaign) => {
      packEntry(campaign).realm = GAMMA;
    },
    expected: { 'journal-wrong-realm': 1, 'partial-award': 1 },
  },
  {
    name: 'observation names another world',
    mutate: (campaign) => {
      packEntry(campaign).id = 'world-other';
    },
    expected: { 'journal-missing': 1, 'partial-award': 1 },
  },
  {
    name: 'observation instant shifts',
    mutate: (campaign) => {
      packEntry(campaign).at += 1;
    },
    expected: { 'journal-time-shift': 1, 'partial-award': 1 },
  },
  {
    name: 'observation mass changes',
    mutate: (campaign) => {
      const entry = packEntry(campaign);
      entry.deposits = { ...entry.deposits, ferrite: 1 };
    },
    expected: { 'mass-mismatch': 1, 'partial-award': 1 },
  },
  {
    name: 'observation gains a resource',
    mutate: (campaign) => {
      const entry = packEntry(campaign);
      entry.deposits = { ...entry.deposits, gold: 1 };
    },
    expected: { 'mass-mismatch': 1, 'partial-award': 1 },
  },
  {
    name: 'observation loses a resource',
    mutate: (campaign) => {
      packEntry(campaign).deposits = { ferrite: 1202.5, noxgas: 3_000_002 };
    },
    expected: { 'mass-mismatch': 1, 'partial-award': 1 },
  },
  {
    name: 'observation mass is not a number',
    mutate: (campaign) => {
      packEntry(campaign).deposits = { ferrite: Number.NaN };
    },
    expected: { 'journal-invalid': 1, 'partial-award': 1 },
  },
  {
    name: 'observation instant is not finite',
    mutate: (campaign) => {
      packEntry(campaign).at = Number.POSITIVE_INFINITY;
    },
    expected: { 'journal-invalid': 1, 'partial-award': 1 },
  },
];

describe.each([
  { source: 'statements', mutations: statementMutations },
  { source: 'titles', mutations: titleMutations },
  { source: 'journal', mutations: journalMutations },
])('inspectGrants with one fault in $source', ({ mutations }) => {
  it.each(mutations)('rejects when $name', ({ mutate, expected }) => {
    const campaign = soundCampaign();
    mutate(campaign);

    const inspection = inspectGrants(campaign);
    const { dossiers, worlds, journal } = inspection;

    expect(issueCounts(inspection)).toEqual(expected);
    expect(inspection.verdict).toBe('rejected');
    expect(dossiers.reconciled + dossiers.inactive + dossiers.rejected).toBe(dossiers.total);
    expect(worlds.reconciled + worlds.rejected).toBe(worlds.promised);
    expect(journal.granted + journal.free + journal.disputed + journal.invalid).toBe(journal.total);
  });
});

describe('inspectGrants attribution', () => {
  it('rejects all five worlds when a single one is missing', () => {
    const campaign = soundCampaign();
    drop(campaign.journal, packEntry(campaign));

    const inspection = inspectGrants(campaign);

    expect(inspection.dossiers).toEqual({ total: 4, reconciled: 2, inactive: 1, rejected: 1 });
    expect(inspection.worlds).toEqual({ promised: 7, reconciled: 2, rejected: 5 });
    expect(inspection.issues).toEqual([
      { code: 'partial-award', realm: ALPHA, docket: 'docket-pack', world: null },
      { code: 'journal-missing', realm: ALPHA, docket: 'docket-pack', world: 'world-p3' },
    ]);
  });

  it('counts an observation filed in the wrong realm as disputed, not free', () => {
    const campaign = soundCampaign();
    packEntry(campaign).realm = GAMMA;

    expect(inspectGrants(campaign).journal).toEqual({
      total: 10,
      granted: 6,
      free: 3,
      disputed: 1,
      invalid: 0,
    });
  });

  it('reports records without identity instead of throwing', () => {
    const campaign = soundCampaign();
    campaign.statements.push(forge(null));
    campaign.titles.push(forge('title'));
    campaign.journal.push(forge([]));

    const inspection = inspectGrants(campaign);

    expect(issueCounts(inspection)).toEqual({
      'statement-invalid': 1,
      'account-invalid': 1,
      'title-invalid': 1,
      'journal-invalid': 1,
    });
    expect(inspection.dossiers).toEqual({ total: 5, reconciled: 3, inactive: 1, rejected: 1 });
    expect(inspection.journal.invalid).toBe(1);
  });

  it('does not confuse ids whose concatenation is identical', () => {
    const campaign = emptyCampaign();
    award(campaign, { realm: 'r1', docket: 'd', owner: 'o', at: 1, worldIds: ['1w'] });
    award(campaign, { realm: 'r11', docket: 'd', owner: 'o', at: 1, worldIds: ['w'] });
    award(campaign, { realm: '1:r', docket: 'd', owner: 'o', at: 1, worldIds: ['1:r'] });

    expect(inspectGrants(campaign).verdict).toBe('reconciled');
  });
});

describe('inspectGrants on masses', () => {
  function singleWorld(initial: unknown, deposits: unknown): GrantInspection {
    const campaign = emptyCampaign();
    award(campaign, { realm: 'r', docket: 'd', owner: 'o', at: 1, worldIds: ['w'] });
    pick(campaign.titles, 'w', 'r').initial = forge(initial);
    pick(campaign.journal, 'w', 'r').deposits = forge(deposits);
    return inspectGrants(campaign);
  }

  it('rejects what remains on a mined planet, whichever side carries it', () => {
    const initial = { ferrite: 3_000_000, cryolite: 40 };
    const remaining = { ferrite: 2_999_999.999_999, cryolite: 40 };

    expect(issueCounts(singleWorld(initial, remaining))).toEqual({ 'mass-mismatch': 1 });
    expect(issueCounts(singleWorld(remaining, initial))).toEqual({ 'mass-mismatch': 1 });
  });

  it('ignores a remaining field that would agree with the journal', () => {
    const campaign = emptyCampaign();
    award(campaign, { realm: 'r', docket: 'd', owner: 'o', at: 1, worldIds: ['w'] });
    const title = pick(campaign.titles, 'w', 'r');
    const remaining = { ferrite: 10 };
    campaign.titles = [forge({ ...title, remaining })];
    pick(campaign.journal, 'w', 'r').deposits = remaining;

    expect(issueCounts(inspectGrants(campaign))).toEqual({ 'mass-mismatch': 1 });
  });

  it('absorbs rounding within the bound and nothing beyond', () => {
    expect(QUANTITY_TOLERANCE).toBeLessThanOrEqual(1e-8);
    expect(singleWorld({ ferrite: 0.3 }, { ferrite: 0.1 + 0.2 }).verdict).toBe('reconciled');

    const within = singleWorld({ ferrite: 0.5 }, { ferrite: 0.5 + 5e-9 });
    expect(within.verdict).toBe('reconciled');
    expect(within.quantities.largestDrift).toBeCloseTo(5e-9, 15);
    expect(within.quantities.residual).toBeCloseTo(5e-9, 15);

    expect(singleWorld({ ferrite: 0.5 }, { ferrite: 0.5 + 2e-8 }).verdict).toBe('rejected');
  });

  it('does not widen the bound for large masses', () => {
    expect(singleWorld({ ferrite: 1e12 }, { ferrite: 1e12 }).verdict).toBe('reconciled');
    expect(singleWorld({ ferrite: 1e12 }, { ferrite: 1e12 - 0.001 }).verdict).toBe('rejected');
  });

  it('does not let opposite gaps cancel out', () => {
    const inspection = singleWorld({ ferrite: 10, cryolite: 20 }, { ferrite: 11, cryolite: 19 });
    expect(issueCounts(inspection)).toEqual({ 'mass-mismatch': 1 });
  });

  it('treats an absent resource as zero', () => {
    expect(singleWorld({ ferrite: 1, gold: 0 }, { ferrite: 1 }).verdict).toBe('reconciled');
    expect(singleWorld({ ferrite: 1 }, { ferrite: 1, gold: 0 }).verdict).toBe('reconciled');
  });

  it('never reads a resource from the object prototype', () => {
    expect(singleWorld({ ferrite: 1, toString: 4 }, { ferrite: 1 }).verdict).toBe('rejected');

    const hostile = (): unknown => JSON.parse('{"ferrite":1,"__proto__":4}');
    expect(singleWorld(hostile(), { ferrite: 1 }).verdict).toBe('rejected');
    expect(singleWorld(hostile(), hostile()).verdict).toBe('reconciled');
  });

  it('compensates sums that drift when added naively', () => {
    const campaign = emptyCampaign();
    for (const docket of ['d1', 'd2']) {
      award(campaign, {
        realm: 'r',
        docket,
        owner: 'o',
        at: 1,
        worldIds: [1, 2, 3, 4, 5].map((rank) => `${docket}-${rank}`),
        quantities: () => ({ ferrite: 0.1 }),
      });
    }
    let naive = 0;
    for (let index = 0; index < 10; index += 1) naive += 0.1;
    expect(naive).not.toBe(1);

    const { quantities } = inspectGrants(campaign);

    expect(quantities.granted).toBe(1);
    expect(quantities.journaled).toBe(1);
  });

  it('sums only the dossiers it accepts', () => {
    const campaign = emptyCampaign();
    const quantities = () => ({ ferrite: 8 });
    award(campaign, { realm: 'r', docket: 'd1', owner: 'o', at: 1, worldIds: ['a'], quantities });
    award(campaign, { realm: 'r', docket: 'd2', owner: 'o', at: 1, worldIds: ['b'], quantities });
    pick(campaign.journal, 'b', 'r').at = 2;

    const inspection = inspectGrants(campaign);

    expect(inspection.quantities.granted).toBe(8);
    expect(inspection.quantities.journaled).toBe(8);
  });
});

/** Varied faults, including duplicates whose copies differ. */
function troubledCampaign(): DraftCampaign {
  const campaign = soundCampaign();
  const title = packTitle(campaign);
  campaign.titles.push({ ...title, at: title.at + 5, docket: 'docket-single' });
  campaign.journal.push({ ...packEntry(campaign), deposits: { ferrite: 3 } });
  campaign.statements.push({
    ...pick(campaign.statements, 'docket-single', BETA),
    owner: 'owner-other',
    state: 'expired',
    at: 12,
  });
  campaign.titles.push({ ...title, id: 'world-extra', docket: 'docket-none' });
  campaign.journal.push(forge(null));
  award(campaign, {
    realm: GAMMA,
    docket: 'docket-small',
    owner: 'owner-di',
    at: 5,
    worldIds: ['g1', 'g2', 'g3', 'g4', 'g5'],
    quantities: (rank) => ({ ferrite: 0.1 * (rank + 1), cryolite: 1e9 / (rank + 3) }),
  });
  return campaign;
}

function rotate<T>(records: readonly T[], offset: number): T[] {
  return [...records.slice(offset), ...records.slice(0, offset)];
}

describe('determinism and purity', () => {
  it('returns the same result whatever the order of the lists', () => {
    const campaign = troubledCampaign();
    const reference = JSON.stringify(inspectGrants(campaign));

    const reversed: GrantCampaign = {
      statements: [...campaign.statements].reverse(),
      titles: [...campaign.titles].reverse(),
      journal: [...campaign.journal].reverse(),
    };
    expect(JSON.stringify(inspectGrants(reversed))).toBe(reference);

    for (let offset = 1; offset < campaign.journal.length; offset += 1) {
      const rotated: GrantCampaign = {
        statements: rotate(campaign.statements, offset % campaign.statements.length),
        titles: rotate(campaign.titles, offset % campaign.titles.length),
        journal: rotate(campaign.journal, offset),
      };
      expect(JSON.stringify(inspectGrants(rotated))).toBe(reference);
    }
  });

  it('leaves its input untouched', () => {
    const campaign = troubledCampaign();
    const before = structuredClone(campaign);

    safeGrantReport(inspectGrants(campaign));

    expect(campaign).toEqual(before);
  });
});

describe('safeGrantReport', () => {
  function leaves(value: unknown): unknown[] {
    return typeof value === 'object' && value !== null
      ? Object.values(value).flatMap((child) => leaves(child))
      : [value];
  }

  it('contains nothing but a verdict and numbers', () => {
    const report = safeGrantReport(inspectGrants(troubledCampaign()));

    const { verdict, ...rest } = report;
    expect(verdict).toBe('rejected');
    expect(leaves(rest).every((leaf) => typeof leaf === 'number' && Number.isFinite(leaf))).toBe(true);
  });

  it('discloses no realm, dossier, owner, world, resource or instant', () => {
    const text = JSON.stringify(safeGrantReport(inspectGrants(troubledCampaign())));

    // Worlds are spelled out because the code `world-claimed-twice` is public.
    const secrets = [
      'realm-',
      'docket-',
      'owner-',
      'world-s1',
      'world-p',
      'world-free',
      'world-extra',
      'ferrite',
      'cryolite',
      'noxgas',
      String(SINGLE_AT),
      String(PACK_AT),
      String(BETA_AT),
      String(FREE_AT),
    ];
    for (const secret of secrets) expect(text).not.toContain(secret);
  });

  it('drops fields it does not know', () => {
    const inspection = inspectGrants(soundCampaign());
    const extended = {
      ...inspection,
      owner: 'owner-ada',
      journal: { ...inspection.journal, lastWorld: 'world-s1' },
    };

    expect(safeGrantReport(extended)).toEqual(safeGrantReport(inspection));
  });

  it('lists every issue code, with totals that match the inspection', () => {
    const inspection = inspectGrants(troubledCampaign());
    const report = safeGrantReport(inspection);

    expect(Object.keys(report.issues)).toEqual([...GRANT_ISSUE_CODES]);
    expect(Object.values(report.issues).reduce((sum, count) => sum + count, 0)).toBe(
      inspection.issues.length,
    );
    expect(report.quantities.tolerance).toBe(QUANTITY_TOLERANCE);
  });

  it('reports an empty campaign as nothing awarded', () => {
    const report = safeGrantReport(inspectGrants(emptyCampaign()));

    expect(report.verdict).toBe('nothing-awarded');
    expect(Object.values(report.issues).every((count) => count === 0)).toBe(true);
  });
});

describe('scale', () => {
  // Generous on purpose: it catches quadratic behaviour, not a slow machine.
  const BUDGET_MS = 10_000;
  const TEST_TIMEOUT_MS = 60_000;

  function timed(campaign: GrantCampaign): { inspection: GrantInspection; elapsed: number } {
    const start = performance.now();
    const inspection = inspectGrants(campaign);
    return { inspection, elapsed: performance.now() - start };
  }

  it(
    'reconciles 100 000 observations',
    () => {
      const campaign = emptyCampaign();
      for (let index = 0; index < 10_000; index += 1) {
        const base = { realm: `r${index % 7}`, owner: `o${index}`, at: index };
        award(campaign, { ...base, docket: `s${index}`, worldIds: [`s${index}`] });
        award(campaign, {
          ...base,
          docket: `p${index}`,
          worldIds: [0, 1, 2, 3, 4].map((rank) => `p${index}-${rank}`),
        });
      }
      for (let index = 0; index < 40_000; index += 1) {
        campaign.journal.push({ id: `f${index}`, at: index, realm: 'r0', deposits: masses(1) });
      }

      const { inspection, elapsed } = timed(campaign);

      expect(inspection.verdict).toBe('reconciled');
      expect(inspection.worlds.reconciled).toBe(60_000);
      expect(inspection.journal).toEqual({
        total: 100_000,
        granted: 60_000,
        free: 40_000,
        disputed: 0,
        invalid: 0,
      });
      expect(elapsed).toBeLessThan(BUDGET_MS);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'stays linear when every observation collides',
    () => {
      const campaign = emptyCampaign();
      for (let index = 0; index < 50_000; index += 1) {
        campaign.statements.push({
          id: 'd',
          owner: 'o',
          realm: `r${index}`,
          at: 1,
          state: 'awarded',
          count: 1,
          worldIds: ['w'],
        });
        campaign.journal.push(
          { id: 'w', at: 1, realm: 'elsewhere', deposits: { ferrite: 1 } },
          { id: 'w', at: 1, realm: `x${index}`, deposits: { ferrite: 1 } },
        );
      }

      const { inspection, elapsed } = timed(campaign);

      expect(issueCounts(inspection)).toEqual({
        'title-missing': 50_000,
        'journal-wrong-realm': 50_000,
      });
      expect(inspection.journal.disputed).toBe(100_000);
      expect(elapsed).toBeLessThan(BUDGET_MS);
    },
    TEST_TIMEOUT_MS,
  );
});
