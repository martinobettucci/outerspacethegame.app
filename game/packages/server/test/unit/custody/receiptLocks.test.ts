/** @verifies docs/BACKLOG.md#O5-6b | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/4/7 | docs/SCHEMA.md §082 | docs/DAT.md §14.21 */
import type { PoolClient } from 'pg';
import { describe, expect, it } from 'vitest';

import {
  assertAssetsAvailable,
  BusyAsset,
  findAssetLocks,
  findDepotLocks,
  InvalidCustodyReference,
  type AssetSubject,
  type BlockingPhases,
  type CustodyKind,
} from '../../../src/custody/receiptLocks.js';

type StoredPhase = 'packing' | 'sealed' | 'released' | 'interrupted' | 'lost' | 'conquered';

interface StoredReceipt {
  readonly id: string;
  readonly kind: CustodyKind;
  readonly subjectId: string;
  readonly hostId: string;
  readonly phase: StoredPhase;
  readonly revision: number;
}

type StatementName = 'assets' | 'assets for update' | 'depot' | 'depot for update';

interface Call {
  readonly statement: StatementName;
  readonly values: readonly unknown[];
}

const COLUMNS =
  'SELECT r.id, r.kind, r.subject_id AS "subjectId", r.host_id AS "hostId", r.phase, r.revision';

const ASSETS =
  `${COLUMNS} FROM unnest($1::text[], $2::uuid[]) AS wanted(kind, subject_id)` +
  ' JOIN custody_receipts AS r ON r.kind = wanted.kind AND r.subject_id = wanted.subject_id' +
  " WHERE r.phase IN ('packing', 'sealed') ORDER BY r.id";

const DEPOT =
  `${COLUMNS} FROM custody_receipts AS r` +
  " WHERE r.host_id = $1::uuid AND r.phase IN ('packing', 'sealed') ORDER BY r.id";

/** The complete script: any other statement, BEGIN included, is refused. */
const SCRIPT: ReadonlyMap<string, StatementName> = new Map<string, StatementName>([
  [ASSETS, 'assets'],
  [`${ASSETS} FOR UPDATE OF r`, 'assets for update'],
  [DEPOT, 'depot'],
  [`${DEPOT} FOR UPDATE OF r`, 'depot for update'],
]);

/**
 * Accepts only the scripted statements and applies their documented meaning to
 * in-memory receipts. It does not prove PostgreSQL's locking behaviour.
 */
function scriptedClient(receipts: readonly StoredReceipt[] = []): {
  readonly client: PoolClient;
  readonly calls: readonly Call[];
} {
  const calls: Call[] = [];

  const query = async (text: string, values: readonly unknown[]) => {
    const statement = SCRIPT.get(text.replace(/\s+/g, ' ').trim());
    if (statement === undefined) throw new Error(`Unscripted statement: ${text}`);
    calls.push({ statement, values });

    let wanted: (receipt: StoredReceipt) => boolean;
    if (statement === 'depot' || statement === 'depot for update') {
      if (values.length !== 1) throw new Error('A depot lookup takes one parameter');
      wanted = (receipt) => receipt.hostId === values[0];
    } else {
      const [kinds, ids] = values;
      if (values.length !== 2 || !Array.isArray(kinds) || !Array.isArray(ids)) {
        throw new Error('An asset lookup takes two arrays');
      }
      if (kinds.length !== ids.length) throw new Error('The arrays must be parallel');
      wanted = (receipt) =>
        kinds.some((kind, index) => kind === receipt.kind && ids[index] === receipt.subjectId);
    }

    const rows = receipts
      .filter(({ phase }) => phase === 'packing' || phase === 'sealed')
      .filter(wanted)
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
      .map((receipt) => ({ ...receipt }));
    return { rows };
  };

  return { client: { query } as unknown as PoolClient, calls };
}

/** Replies the same way to everything; for driver failures and corrupt rows. */
function fixedClient(reply: () => Promise<{ rows: unknown[] }>): PoolClient {
  return { query: reply } as unknown as PoolClient;
}

function uuid(n: number): string {
  return `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
}

const A = uuid(0xa1);
const B = uuid(0xb2);
const C = uuid(0xc3);
const DEPOT_1 = uuid(0xd1);
const DEPOT_2 = uuid(0xd2);

function receipt(n: number, overrides: Partial<Omit<StoredReceipt, 'id'>> = {}): StoredReceipt {
  return {
    id: uuid(n),
    kind: 'ship',
    subjectId: A,
    hostId: DEPOT_1,
    phase: 'sealed',
    revision: 1,
    ...overrides,
  };
}

const ENDED_PHASES = ['released', 'interrupted', 'lost', 'conquered'] as const;

const INVALID_UUIDS: readonly (readonly [string, unknown])[] = [
  ['undefined', undefined],
  ['null', null],
  ['a number', 42],
  ['an empty string', ''],
  ['free text', 'not-a-uuid'],
  ['a truncated UUID', A.slice(0, -1)],
  ['a UUID without hyphens', A.replaceAll('-', '')],
  ['a UUID with a non-hexadecimal digit', `g${A.slice(1)}`],
  ['a UUID in braces', `{${A}}`],
  ['a UUID with a trailing newline', `${A}\n`],
  ['a UUID followed by SQL', `${A}' OR '1'='1`],
];

describe('findAssetLocks', () => {
  it('returns the public shape of an active receipt', async () => {
    const { client, calls } = scriptedClient([receipt(1, { phase: 'packing', revision: 3 })]);

    await expect(findAssetLocks(client, [{ kind: 'ship', subjectId: A }])).resolves.toEqual([
      { id: uuid(1), kind: 'ship', subjectId: A, hostId: DEPOT_1, phase: 'packing', revision: 3 },
    ]);
    expect(calls).toEqual([{ statement: 'assets', values: [['ship'], [A]] }]);
  });

  it('does not match the kind of one subject with the id of another', async () => {
    const { client, calls } = scriptedClient([
      receipt(1, { kind: 'ship', subjectId: B }),
      receipt(2, { kind: 'unit', subjectId: A }),
    ]);

    const locks = await findAssetLocks(client, [
      { kind: 'ship', subjectId: A },
      { kind: 'unit', subjectId: B },
    ]);

    expect(locks).toEqual([]);
    expect(calls).toEqual([
      {
        statement: 'assets',
        values: [
          ['ship', 'unit'],
          [A, B],
        ],
      },
    ]);
  });

  it('sends each distinct pair once, whatever the UUID casing', async () => {
    const { client, calls } = scriptedClient([receipt(1)]);

    const locks = await findAssetLocks(client, [
      { kind: 'ship', subjectId: A },
      { kind: 'ship', subjectId: A.toUpperCase() },
      { kind: 'ship', subjectId: A },
    ]);

    expect(locks).toHaveLength(1);
    expect(calls).toEqual([{ statement: 'assets', values: [['ship'], [A]] }]);
  });

  it('keeps subjects that share only an id or only a kind', async () => {
    const { client, calls } = scriptedClient();

    await findAssetLocks(client, [
      { kind: 'ship', subjectId: A },
      { kind: 'card', subjectId: A },
      { kind: 'ship', subjectId: B },
    ]);

    expect(calls).toEqual([
      {
        statement: 'assets',
        values: [
          ['ship', 'card', 'ship'],
          [A, A, B],
        ],
      },
    ]);
  });

  it.each([false, true])('issues no query for an empty list (lock: %s)', async (lock) => {
    const { client, calls } = scriptedClient([receipt(1)]);

    await expect(findAssetLocks(client, [], lock)).resolves.toEqual([]);
    expect(calls).toEqual([]);
  });

  it.each(ENDED_PHASES)('ignores a receipt in phase %s', async (phase) => {
    const { client } = scriptedClient([receipt(1, { phase })]);

    await expect(findAssetLocks(client, [{ kind: 'ship', subjectId: A }])).resolves.toEqual([]);
  });

  it('finds the active receipt of an asset that also has ended ones', async () => {
    const { client } = scriptedClient([
      receipt(1, { phase: 'released' }),
      receipt(2, { phase: 'sealed' }),
      receipt(3, { phase: 'interrupted' }),
    ]);

    const locks = await findAssetLocks(client, [{ kind: 'ship', subjectId: A }]);

    expect(locks.map(({ id }) => id)).toEqual([uuid(2)]);
  });

  it('locks rows in receipt id order, not in subject order', async () => {
    const { client, calls } = scriptedClient([
      receipt(9, { subjectId: A }),
      receipt(4, { subjectId: B }),
      receipt(6, { subjectId: C }),
    ]);

    const locks = await findAssetLocks(
      client,
      [
        { kind: 'ship', subjectId: A },
        { kind: 'ship', subjectId: B },
        { kind: 'ship', subjectId: C },
      ],
      true,
    );

    expect(locks.map(({ id }) => id)).toEqual([uuid(4), uuid(6), uuid(9)]);
    expect(calls.map(({ statement }) => statement)).toEqual(['assets for update']);
  });

  it.each(INVALID_UUIDS)('rejects %s before querying', async (_label, subjectId) => {
    const { client, calls } = scriptedClient([receipt(1)]);
    const subjects = [
      { kind: 'ship', subjectId: A },
      { kind: 'ship', subjectId },
    ] as unknown as readonly AssetSubject[];

    await expect(findAssetLocks(client, subjects)).rejects.toBeInstanceOf(InvalidCustodyReference);
    expect(calls).toEqual([]);
  });

  it.each([
    ['a missing list', undefined],
    ['a missing subject', [undefined]],
    ['a null subject', [null]],
    ['a subject without an id', [{ kind: 'ship' }]],
    ['a subject without a kind', [{ subjectId: A }]],
    ['an unknown kind', [{ kind: 'planet', subjectId: A }]],
  ])('rejects %s before querying', async (_label, subjects) => {
    const { client, calls } = scriptedClient([receipt(1)]);

    await expect(
      findAssetLocks(client, subjects as unknown as readonly AssetSubject[]),
    ).rejects.toMatchObject({ code: 'invalid_custody_reference' });
    expect(calls).toEqual([]);
  });

  it.each([
    ['an ended phase', { phase: 'released' }],
    ['an unknown kind', { kind: 'planet' }],
    ['a non-numeric revision', { revision: '1' }],
    ['a missing host', { hostId: null }],
  ])('fails instead of dropping a row with %s', async (_label, corruption) => {
    const client = fixedClient(async () => ({ rows: [{ ...receipt(1), ...corruption }] }));

    await expect(findAssetLocks(client, [{ kind: 'ship', subjectId: A }])).rejects.toThrow(
      'Unexpected custody_receipts row',
    );
  });
});

describe('findDepotLocks', () => {
  it('returns every active receipt of that depot only, ordered by id', async () => {
    const { client, calls } = scriptedClient([
      receipt(5, { kind: 'card', subjectId: C, phase: 'packing' }),
      receipt(2, { kind: 'ship', subjectId: A }),
      receipt(3, { kind: 'ship', subjectId: B, hostId: DEPOT_2 }),
      receipt(4, { kind: 'unit', subjectId: B, phase: 'released' }),
    ]);

    const locks = await findDepotLocks(client, DEPOT_1);

    expect(locks.map(({ id, kind, phase }) => ({ id, kind, phase }))).toEqual([
      { id: uuid(2), kind: 'ship', phase: 'sealed' },
      { id: uuid(5), kind: 'card', phase: 'packing' },
    ]);
    expect(calls).toEqual([{ statement: 'depot', values: [DEPOT_1] }]);
  });

  it('locks the rows on request and normalizes the host id', async () => {
    const { client, calls } = scriptedClient([receipt(1)]);

    await expect(findDepotLocks(client, DEPOT_1.toUpperCase(), true)).resolves.toHaveLength(1);
    expect(calls).toEqual([{ statement: 'depot for update', values: [DEPOT_1] }]);
  });

  it.each(INVALID_UUIDS)('rejects %s before querying', async (_label, hostId) => {
    const { client, calls } = scriptedClient([receipt(1)]);

    await expect(findDepotLocks(client, hostId as string)).rejects.toBeInstanceOf(InvalidCustodyReference);
    expect(calls).toEqual([]);
  });
});

describe('assertAssetsAvailable', () => {
  const ship: AssetSubject = { kind: 'ship', subjectId: A };

  it('accepts assets without an active receipt, using a locking lookup', async () => {
    const { client, calls } = scriptedClient([
      receipt(1, { phase: 'released' }),
      receipt(2, { kind: 'unit' }),
    ]);

    await expect(assertAssetsAvailable(client, [ship])).resolves.toBeUndefined();
    expect(calls).toEqual([{ statement: 'assets for update', values: [['ship'], [A]] }]);
  });

  it.each(['packing', 'sealed'] as const)('refuses a %s asset by default', async (phase) => {
    const { client } = scriptedClient([receipt(1, { phase })]);

    await expect(assertAssetsAvailable(client, [ship])).rejects.toBeInstanceOf(BusyAsset);
  });

  it('tolerates packing in sealed mode, yet still locks the receipt', async () => {
    const { client, calls } = scriptedClient([receipt(1, { phase: 'packing' })]);

    await expect(assertAssetsAvailable(client, [ship], 'sealed')).resolves.toBeUndefined();
    expect(calls.map(({ statement }) => statement)).toEqual(['assets for update']);
  });

  it('refuses in sealed mode when any one of the assets is sealed', async () => {
    const { client } = scriptedClient([
      receipt(1, { phase: 'packing' }),
      receipt(2, { subjectId: B, phase: 'sealed' }),
    ]);

    await expect(
      assertAssetsAvailable(client, [ship, { kind: 'ship', subjectId: B }], 'sealed'),
    ).rejects.toBeInstanceOf(BusyAsset);
  });

  it('applies the strict rule to an unknown blocking mode', async () => {
    const { client } = scriptedClient([receipt(1, { phase: 'packing' })]);

    await expect(
      assertAssetsAvailable(client, [ship], 'none' as unknown as BlockingPhases),
    ).rejects.toBeInstanceOf(BusyAsset);
  });

  it('exposes a public code and nothing about the receipt', async () => {
    const { client } = scriptedClient([receipt(1)]);

    const error: unknown = await assertAssetsAvailable(client, [ship]).catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(BusyAsset);
    if (!(error instanceof BusyAsset)) return;
    expect(error.name).toBe('BusyAsset');
    expect(error.message).toBe('asset_busy');
    expect(JSON.parse(JSON.stringify(error))).toEqual({ code: 'asset_busy' });
  });

  it('accepts an empty list without querying', async () => {
    const { client, calls } = scriptedClient([receipt(1)]);

    await expect(assertAssetsAvailable(client, [])).resolves.toBeUndefined();
    expect(calls).toEqual([]);
  });

  it('rejects a malformed subject before querying', async () => {
    const { client, calls } = scriptedClient();

    await expect(
      assertAssetsAvailable(client, [{ kind: 'ship', subjectId: 'nope' }]),
    ).rejects.toBeInstanceOf(InvalidCustodyReference);
    expect(calls).toEqual([]);
  });

  it('propagates a driver failure untouched', async () => {
    const failure = Object.assign(new Error('lock timeout'), { code: '55P03' });
    const client = fixedClient(async () => {
      throw failure;
    });

    await expect(assertAssetsAvailable(client, [ship])).rejects.toBe(failure);
  });
});
