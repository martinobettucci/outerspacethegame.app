/** @verifies docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/SCHEMA.md §123 | docs/DAT.md §14.103 */
/** @verifies docs/BACKLOG.md#O5-6b | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/4/7 | docs/SCHEMA.md §082 | docs/DAT.md §14.21 */
import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { expect, it } from 'vitest';
import { lockAffected } from '../../../src/custody/impactReceipts.js';
import { readOpenReceipts, readReceipts } from '../../../src/custody/receiptList.js';
import {
  assertAssetsAvailable,
  findAssetLocks,
  findDepotLocks,
} from '../../../src/custody/receiptLocks.js';
import { advanceReceipt, lockReceipt, newReceipt } from '../../../src/custody/receiptWrites.js';

export interface ReceiptPersistenceSpec {
  /** Runs `fn` in one READ COMMITTED transaction on its own client; rolls back if it rejects. */
  inTx: <T>(fn: (c: PoolClient) => Promise<T>) => Promise<T>;
  /** The identifiers may be getters: they are only read while a test is running. */
  universe: string;
  ownerId: string;
  otherId: string;
}

type NewReceipt = Parameters<typeof newReceipt>[1];
type Receipt = Awaited<ReturnType<typeof newReceipt>>['receipt'];
type Move = Parameters<typeof advanceReceipt>[2];
type ListOptions = Parameters<typeof readReceipts>[3];
type Work<T> = (c: PoolClient) => Promise<T>;

/** Deliberately not a whole second, so that truncation to seconds is caught. */
const T0 = Date.UTC(2026, 0, 15, 12, 0, 0, 123);
const PACK_WALL_MS = 48 * 60 * 60 * 1_000;
const PACK_X3600_MS = PACK_WALL_MS / 3_600;
/** Sixty real days exceed a signed 32-bit millisecond count. */
const HOLD_MS = 60 * 24 * 60 * 60 * 1_000;
const KINDS = ['world', 'ship', 'unit', 'npc', 'article', 'card'] as const;
const TERMINAL_PHASES = ['released', 'interrupted', 'lost', 'conquered'] as const;

const newIntent = () => ({
  requestId: randomUUID(),
  subjectId: randomUUID(),
  hostId: randomUUID(),
});
const idsOf = (rows: readonly { id: string }[]) => rows.map((row) => row.id).sort();
const refused = (work: Promise<unknown>) => expect(work).rejects.toThrow();

/** Fails on duplicates, which a plain object comparison would hide. */
function actionsOf(affected: readonly { id: string; action: string }[]): Record<string, string> {
  expect(new Set(idsOf(affected)).size).toBe(affected.length);
  return Object.fromEntries(affected.map(({ id, action }) => [id, action]));
}

/** Call inside a `describe` whose hooks empty both custody tables between tests. */
export function registerReceiptPersistence(spec: ReceiptPersistenceSpec): void {
  const order = (c: PoolClient, over: Partial<NewReceipt> = {}) =>
    newReceipt(c, {
      ...newIntent(),
      universe: spec.universe,
      ownerId: spec.ownerId,
      kind: 'ship',
      label: 'Survey vessel',
      orderedMs: T0,
      dueMs: T0 + PACK_WALL_MS,
      maker: { state: 'unrecorded', makerId: null, shareBp: 0 },
      ...over,
      ...(over.kind === 'world'
        ? ((id: string) => ({ hostId: id, subjectId: id }))(over.hostId ?? over.subjectId ?? randomUUID())
        : {}),
    });
  const packing = async (over?: Partial<NewReceipt>): Promise<Receipt> =>
    (await spec.inTx((c) => order(c, over))).receipt;
  const move = (receipt: Receipt, step: Move): Promise<Receipt> =>
    spec.inTx((c) => advanceReceipt(c, receipt, step));

  /** Sealed exactly at T0, so it can coexist with receipts still packing after T0. */
  const sealed = async (over?: Partial<NewReceipt>): Promise<Receipt> => {
    const receipt = await packing({ orderedMs: T0 - PACK_WALL_MS, dueMs: T0, ...over });
    return move(receipt, { phase: 'sealed', atMs: T0, unlockMs: T0 + HOLD_MS });
  };
  const current = (id: string) => spec.inTx((c) => lockReceipt(c, id));
  const list = (options?: ListOptions) =>
    spec.inTx((c) => readReceipts(c, spec.ownerId, spec.universe, options));
  const timeline = async (id: string) => {
    const entry = (await list({ limit: 20 })).entries.find((candidate) => candidate.id === id);
    return entry?.events.map(({ revision, phase, atMs }) => [revision, phase, atMs]);
  };

  /** Probes from a second connection without waiting, so missing or excess locks are visible. */
  const isRowLocked = async (id: string): Promise<boolean> => {
    const sql = 'SELECT id FROM custody_receipts WHERE id = $1 FOR UPDATE SKIP LOCKED';
    const { rows } = await spec.inTx((c) => c.query<{ id: string }>(sql, [id]));
    return rows.length === 0;
  };

  /** Both transactions are open on distinct backends before either piece of work starts. */
  const race = async <T>(first: Work<T>, second: Work<T>) => {
    const backends = new Set<number | undefined>();
    let arrived = 0;
    let open: () => void = () => undefined;
    const bothReady = new Promise<void>((resolve) => {
      open = resolve;
    });
    const run = (work: Work<T>) =>
      spec.inTx(async (c) => {
        const { rows } = await c.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
        backends.add(rows[0]?.pid);
        arrived += 1;
        if (arrived === 2) open();
        await bothReady;
        return work(c);
      });
    const outcomes = await Promise.allSettled([run(first), run(second)]);
    expect(backends.size).toBe(2);
    return outcomes;
  };
  const expectOneWinner = (outcomes: readonly PromiseSettledResult<unknown>[]) =>
    expect(outcomes.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);

  it('opens a packing receipt with exact numeric times and a first event', async () => {
    const { universe, ownerId } = spec;
    const times = { orderedMs: T0, dueMs: T0 + PACK_WALL_MS };
    const maker = { state: 'account', makerId: ownerId, shareBp: 500 };
    const input = { ...newIntent(), ...times, universe, ownerId, kind: 'npc', label: 'Pilot', maker } as const;
    const { receipt, created } = await spec.inTx((c) => newReceipt(c, input));
    expect(created).toBe(true);
    expect(receipt).toMatchObject({ ...input, phase: 'packing', revision: 0 });
    expect(await current(receipt.id)).toEqual(receipt);
    expect(await timeline(receipt.id)).toEqual([[0, 'packing', T0]]);
  });

  it.each([
    { cadence: '48 wall-clock hours', packMs: PACK_WALL_MS },
    { cadence: '48 seconds at x3600', packMs: PACK_X3600_MS },
  ])('honours both clock boundaries to the millisecond after $cadence', async ({ packMs }) => {
    const dueMs = T0 + packMs;
    const unlockMs = dueMs + HOLD_MS;
    const release = { phase: 'released', recipientId: spec.otherId } as const;
    const opened = await packing({ dueMs });

    await refused(move(opened, { ...release, atMs: unlockMs }));
    await refused(move(opened, { phase: 'sealed', atMs: dueMs - 1, unlockMs }));
    const stored = await move(opened, { phase: 'sealed', atMs: dueMs, unlockMs });
    expect(stored).toMatchObject({ phase: 'sealed', revision: 1, sealedMs: dueMs, unlockMs });

    await refused(move(stored, { ...release, atMs: unlockMs - 1 }));
    expect(await current(opened.id)).toEqual(stored);
    const released = await move(stored, { ...release, atMs: unlockMs });
    expect(released).toMatchObject({ ...stored, ...release, revision: 2, endedMs: unlockMs });
    expect(await current(opened.id)).toEqual(released);
    expect(await timeline(opened.id)).toEqual([
      [0, 'packing', T0],
      [1, 'sealed', dueMs],
      [2, 'released', unlockMs],
    ]);
  });

  it('leaves commit and rollback to the caller', async () => {
    const failure = new Error('caller changed its mind');
    const subjectId = randomUUID();
    const abandoned = spec.inTx(async (c) => {
      await order(c, { subjectId });
      throw failure;
    });
    await expect(abandoned).rejects.toBe(failure);
    expect((await list()).total).toBe(0);
    expect((await packing({ subjectId })).phase).toBe('packing');
  });

  it('answers a later retry with the original receipt, even once it has ended', async () => {
    const intent = newIntent();
    const opened = await packing(intent);
    const retry = { ...intent, orderedMs: T0 + 900, dueMs: T0 + 900 + PACK_WALL_MS };
    expect(await spec.inTx((c) => order(c, retry))).toEqual({ receipt: opened, created: false });
    const ended = await move(opened, { phase: 'interrupted', atMs: T0 + 1_000, reason: 'recall' });
    expect(await spec.inTx((c) => order(c, retry))).toEqual({ receipt: ended, created: false });
    expect(await timeline(opened.id)).toHaveLength(2);
  });

  it('refuses to reuse a request for another intent, but scopes requests by owner', async () => {
    const intent = newIntent();
    const opened = await packing(intent);
    await refused(packing({ ...intent, subjectId: randomUUID() }));
    await refused(packing({ ...intent, hostId: randomUUID() }));
    await refused(packing({ ...intent, kind: 'unit' }));
    expect(await current(opened.id)).toEqual(opened);
    const foreign = await packing({ requestId: intent.requestId, ownerId: spec.otherId });
    expect(foreign.id).not.toBe(opened.id);
  });

  it('creates one receipt when two connections repeat a request simultaneously', async () => {
    const rounds = 5;
    for (let round = 0; round < rounds; round += 1) {
      const intent = newIntent();
      const attempt = (c: PoolClient) => order(c, intent);
      const results = (await race(attempt, attempt)).map((outcome) => {
        if (outcome.status === 'rejected') throw outcome.reason;
        return outcome.value;
      });
      expect(results.filter(({ created }) => created)).toHaveLength(1);
      expect(new Set(results.map(({ receipt }) => receipt.id)).size).toBe(1);
    }
    const { entries, total } = await list({ limit: 20 });
    expect(total).toBe(rounds);
    for (const entry of entries) expect(entry.events).toHaveLength(1);
  });

  it('lets a single request win when two owners compete for the same asset', async () => {
    const subjectId = randomUUID();
    const outcomes = await race(
      (c) => order(c, { subjectId }),
      (c) => order(c, { subjectId, ownerId: spec.otherId }),
    );
    expectOneWinner(outcomes);
    const locks = await spec.inTx((c) => findAssetLocks(c, [{ kind: 'ship', subjectId }]));
    expect(locks).toHaveLength(1);
  });

  it('rejects stale revisions, sequentially and under contention', async () => {
    const stale = await packing();
    const atMs = stale.dueMs;
    const seal: Move = { phase: 'sealed', atMs, unlockMs: atMs + HOLD_MS };
    const lose: Move = { phase: 'lost', atMs, reason: 'fire' };
    const stored = await move(stale, seal);
    await refused(move(stale, lose));
    expect(await current(stale.id)).toEqual(stored);

    const contested = await packing();
    const outcomes = await race(
      (c) => advanceReceipt(c, contested, seal),
      (c) => advanceReceipt(c, contested, lose),
    );
    expectOneWinner(outcomes);
    const winner = await current(contested.id);
    expect(winner?.revision).toBe(1);
    expect(await timeline(contested.id)).toEqual([
      [0, 'packing', T0],
      [1, winner?.phase, atMs],
    ]);
  });

  it.each(TERMINAL_PHASES)('makes "%s" final and frees the asset', async (phase) => {
    const early = phase === 'interrupted';
    const before = early ? await packing() : await sealed();
    const endedMs = early ? T0 + 1 : T0 + HOLD_MS;
    const closing: Move =
      phase === 'released'
        ? { phase, atMs: endedMs, recipientId: spec.otherId }
        : { phase, atMs: endedMs, reason: 'proof' };
    const ended = await move(before, closing);
    expect(ended).toMatchObject({ phase, endedMs, revision: before.revision + 1 });
    if (phase !== 'released') expect(ended.reason).toBe('proof');

    // The receipt passed here is fresh: only its terminal phase can justify the refusals.
    const atMs = T0 + 2 * HOLD_MS;
    await refused(move(ended, { phase: 'sealed', atMs, unlockMs: atMs + HOLD_MS }));
    await refused(move(ended, { phase: 'released', atMs, recipientId: spec.ownerId }));
    for (const next of ['interrupted', 'lost', 'conquered'] as const) {
      await refused(move(ended, { phase: next, atMs, reason: 'too late' }));
    }
    expect(await current(ended.id)).toEqual(ended);
    expect(await timeline(ended.id)).toHaveLength(ended.revision + 1);
    const again = await packing({ subjectId: before.subjectId, ownerId: spec.otherId });
    expect(again.id).not.toBe(ended.id);
  });

  it('pages without gaps or duplicates and keeps timelines complete', async () => {
    // Identical order times force a deterministic tie-break between pages.
    const created = [await sealed({ orderedMs: T0 - 1 })];
    while (created.length < 5) created.push(await packing({ orderedMs: T0 - 1 }));

    const first = await list({ limit: 2 });
    const pages = [first];
    for (const step of [1, 2, 3]) pages.push(await list({ limit: 2, page: first.page + step }));
    expect(pages.map(({ entries }) => entries.length)).toEqual([2, 2, 1, 0]);
    expect(pages.map(({ total }) => total)).toEqual([5, 5, 5, 5]);
    expect(pages.map(({ page }) => page - first.page)).toEqual([0, 1, 2, 3]);

    const whole = await list({ limit: 5 });
    const paged = pages.flatMap(({ entries }) => entries);
    expect(paged).toEqual(whole.entries);
    expect(idsOf(paged)).toEqual(idsOf(created));
    for (const entry of paged) {
      const phases = entry.phase === 'sealed' ? ['packing', 'sealed'] : ['packing'];
      expect(entry.events.map(({ phase }) => phase)).toEqual(phases);
    }
    expect((await list({ limit: 5, page: whole.page + 1 })).entries).toEqual([]);
  });

  it('scopes lists by owner and universe and separates open receipts from history', async () => {
    const open = [await packing(), await sealed()];
    const closing = await packing();
    await move(closing, { phase: 'interrupted', atMs: T0 + 5, reason: 'recall' });
    const foreign = await packing({ ownerId: spec.otherId });

    expect(idsOf((await list()).entries)).toEqual(idsOf([...open, closing]));
    const active = await list({ active: true });
    expect(active.total).toBe(2);
    expect(idsOf(active.entries)).toEqual(idsOf(open));
    await spec.inTx(async (c) => {
      expect(idsOf(await readOpenReceipts(c, spec.ownerId, spec.universe))).toEqual(idsOf(open));
      expect(idsOf(await readOpenReceipts(c, spec.otherId, spec.universe))).toEqual([foreign.id]);
      const elsewhere = randomUUID();
      expect(await readOpenReceipts(c, spec.ownerId, elsewhere)).toEqual([]);
      const none = await readReceipts(c, spec.ownerId, elsewhere);
      expect(none).toMatchObject({ entries: [], total: 0 });
    });
  });

  it('finds open locks by exact asset and depot, and locks rows only on demand', async () => {
    const [shared, hostId] = [randomUUID(), randomUUID()];
    const ship = await packing({ kind: 'ship', subjectId: shared, hostId });
    const card = await sealed({ kind: 'card', subjectId: shared, hostId });
    const ended = await packing({ hostId });
    await move(ended, { phase: 'interrupted', atMs: T0 + 1, reason: 'recall' });

    await spec.inTx(async (c) => {
      const subject = { kind: 'ship', subjectId: shared } as const;
      expect(await findAssetLocks(c, [])).toEqual([]);
      expect(idsOf(await findAssetLocks(c, [subject]))).toEqual([ship.id]);
      expect(idsOf(await findDepotLocks(c, hostId))).toEqual(idsOf([ship, card]));
      expect(await isRowLocked(ship.id)).toBe(false);
      await findAssetLocks(c, [subject], true);
      expect(await isRowLocked(ship.id)).toBe(true);
      expect(await isRowLocked(card.id)).toBe(false);
      await findDepotLocks(c, hostId, true);
      expect(await isRowLocked(card.id)).toBe(true);
    });
    await spec.inTx(async (c) => {
      expect(await lockReceipt(c, randomUUID())).toBeNull();
      expect(await lockReceipt(c, ship.id)).toEqual(ship);
      expect(await isRowLocked(ship.id)).toBe(true);
    });
  });

  it('distinguishes assets being packed from sealed ones when checking availability', async () => {
    const free = { kind: 'ship', subjectId: randomUUID() } as const;
    const { subjectId: packedId } = await packing();
    const { subjectId: sealedId } = await sealed();
    const check = (subjectId: string, mode: 'all' | 'sealed') =>
      spec.inTx(async (c) => {
        await assertAssetsAvailable(c, [free, { kind: 'ship', subjectId }], mode);
      });
    await check(randomUUID(), 'all');
    await check(packedId, 'sealed');
    await refused(check(packedId, 'all'));
    await refused(check(sealedId, 'sealed'));
    await refused(check(sealedId, 'all'));
  });

  it('selects nested impact damage by asset, phase and destroyed depot', async () => {
    const [ruined, shared] = [randomUUID(), randomUUID()];
    const world = await packing({ kind: 'world', subjectId: shared });
    const namesake = await packing({ kind: 'article', subjectId: shared });
    const ship = await packing();
    const shelteredUnit = await sealed({ kind: 'unit' });
    const nestedCard = await packing({ kind: 'card', hostId: ruined });
    const nestedArticle = await sealed({ kind: 'article', hostId: ruined });
    const hitTwice = await packing({ hostId: ruined });
    const shipIds = [ship.subjectId, hitTwice.subjectId];
    const strike = {
      atMs: T0 + 1_000,
      worldIds: [shared],
      shipIds,
      unitIds: [shelteredUnit.subjectId],
      effect: 'impact',
    } as const;

    await spec.inTx(async (c) => {
      const hit = { ...strike, worldIds: [shared] };
      expect(await lockAffected(c, { ...hit, damage: 0 })).toEqual([]);
      const affected = await lockAffected(c, { ...hit, damage: 40, destroyedHosts: [ruined] });
      expect(actionsOf(affected)).toEqual({
        [world.id]: 'interrupted',
        [ship.id]: 'interrupted',
        [nestedCard.id]: 'lost',
        [nestedArticle.id]: 'lost',
        [hitTwice.id]: 'lost',
      });
      expect(await isRowLocked(nestedCard.id)).toBe(true);
      expect(await isRowLocked(namesake.id)).toBe(false);
    });
    // Selecting is not settling: the caller still decides when to advance.
    for (const receipt of [world, nestedCard, nestedArticle]) {
      expect(await current(receipt.id)).toEqual(receipt);
    }
  });

  it('covers every kind in lost and captured depots with applicable actions', async () => {
    const [destroyed, conquered] = [randomUUID(), randomUUID()];
    const expected: Record<string, string> = {};
    for (const kind of KINDS) {
      expected[(await packing({ kind, hostId: destroyed })).id] = 'lost';
      expected[(await sealed({ kind, hostId: conquered })).id] = 'conquered';
    }
    const seized = await sealed({ kind: 'world' });
    expected[seized.id] = 'conquered';
    const bystander = await packing();
    const atMs = T0 + 1_000;
    const hosts = { destroyedHosts: [destroyed], conqueredHosts: [conquered] };
    const capture = { ...hosts, atMs, worldIds: [seized.subjectId], damage: 0 };

    await spec.inTx(async (c) => {
      const affected = await lockAffected(c, { ...capture, effect: 'capture' });
      expect(actionsOf(affected)).toEqual(expected);
      for (const { id, action } of affected) {
        const receipt = await lockReceipt(c, id);
        if (receipt) await advanceReceipt(c, receipt, { phase: action, atMs, reason: 'assault' });
      }
      const open = await readOpenReceipts(c, spec.ownerId, spec.universe);
      expect(idsOf(open)).toEqual([bystander.id]);
    });
  });

  it('loses directly destroyed worlds and items, whether packing or sealed', async () => {
    const [world, ship] = [await sealed({ kind: 'world' }), await packing()];
    const targets = { worldIds: [world.subjectId], shipIds: [ship.subjectId] };
    const affected = await spec.inTx((c) =>
      lockAffected(c, { ...targets, atMs: T0 + 1_000, damage: 100, effect: 'destroy' }),
    );
    expect(actionsOf(affected)).toEqual({ [world.id]: 'lost', [ship.id]: 'lost' });
  });
}
