/** @verifies docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { describe, expect, it } from 'vitest';

import { itemsInWarehouse, oldestAccessibleId, projectMagazine, selectWithdrawal } from './magazine.js';
import type { HoldPhase, MagazineItem, MagazineLock, MagazineProjection } from './magazine.js';

const HOME = 'warehouse-home';
const KEYS = ['ore', 'alloy', 'module', 'blueprint'] as const;

/** Valid UUID with letters, so that case differences are exercised. */
const uuid = (n: number): string => `abcdef00-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

const item = (n: number, overrides: Partial<MagazineItem> = {}): MagazineItem => ({
  id: uuid(n),
  key: 'ore',
  createdMs: n,
  warehouseId: HOME,
  ...overrides,
});

const lock = (n: number, phase: HoldPhase = 'packing'): MagazineLock => ({
  subjectId: uuid(n),
  phase,
});

const sum = (values: Iterable<number>): number => [...values].reduce((a, b) => a + b, 0);

/** Comparable form that also exposes the iteration order of the maps. */
const ordered = (projection: MagazineProjection) => ({
  ...projection,
  accessible: [...projection.accessible],
  queues: [...projection.queues].map(([key, ids]) => [key, [...ids]]),
});

/** Seeded generator (mulberry32): failures are reproducible from the seed. */
function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(values: readonly T[], random: () => number): T[] {
  return values
    .map((value) => ({ value, rank: random() }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ value }) => value);
}

describe('projectMagazine: slots', () => {
  it('projects an empty warehouse', () => {
    expect(projectMagazine([], [], 10, 0)).toEqual({
      accessible: new Map(),
      queues: new Map(),
      held: { packing: 0, sealed: 0 },
      quarantined: 0,
      anomalies: [],
      total: 0,
      used: 0,
      free: 10,
      full: false,
      overflow: false,
    });
  });

  it.each([
    { capacity: 4, pending: 1, used: 3, free: 1, full: false, overflow: false },
    { capacity: 3, pending: 1, used: 3, free: 0, full: true, overflow: false },
    { capacity: 2, pending: 1, used: 3, free: 0, full: true, overflow: true },
    { capacity: 0, pending: 0, used: 2, free: 0, full: true, overflow: true },
  ])('capacity $capacity with 2 articles and $pending pending', (row) => {
    const projection = projectMagazine([item(1), item(2)], [], row.capacity, row.pending);
    const { used, free, full, overflow } = row;
    expect(projection).toMatchObject({ total: 2, used, free, full, overflow });
  });

  it('considers a warehouse without capacity full but not overflowing', () => {
    expect(projectMagazine([], [], 0, 0)).toMatchObject({ full: true, overflow: false });
  });

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])('rejects %s as a slot count', (bad) => {
    expect(() => projectMagazine([], [], bad, 0)).toThrow(RangeError);
    expect(() => projectMagazine([], [], 1, bad)).toThrow(RangeError);
  });
});

describe('projectMagazine: holds', () => {
  it('separates accessible articles from each held phase', () => {
    const items = [item(1), item(2), item(3, { key: 'alloy' }), item(4)];
    const projection = projectMagazine(items, [lock(1), lock(3, 'sealed')], 10, 2);

    expect(projection.accessible).toEqual(new Map([['ore', 2]]));
    expect(projection.held).toEqual({ packing: 1, sealed: 1 });
    expect(projection.total).toBe(4);
    expect(projection.used).toBe(6);
  });

  it('counts an article with several holds once, sealed taking precedence', () => {
    const locks = [lock(1), lock(1, 'sealed'), lock(1), lock(2), lock(2)];
    for (const order of [locks, [...locks].reverse()]) {
      const projection = projectMagazine([item(1), item(2), item(3)], order, 10, 0);
      expect(projection.held).toEqual({ packing: 1, sealed: 1 });
      expect(projection.accessible.get('ore')).toBe(1);
    }
  });

  it('ignores locks on articles that are not in this warehouse', () => {
    const withForeign = projectMagazine([item(1)], [lock(99), lock(98, 'sealed')], 5, 0);
    expect(withForeign).toEqual(projectMagazine([item(1)], [], 5, 0));
  });

  it('matches locks whatever the case of the UUID', () => {
    const locks: MagazineLock[] = [{ subjectId: uuid(1).toUpperCase(), phase: 'packing' }];
    const projection = projectMagazine([item(1)], locks, 5, 0);
    expect(projection.held.packing).toBe(1);
    expect(projection.accessible.size).toBe(0);
  });
});

describe('projectMagazine: identities', () => {
  it('quarantines and reports duplicates, including those differing by case', () => {
    const items = [item(1), item(1, { id: uuid(1).toUpperCase(), key: 'alloy' }), item(2)];
    const projection = projectMagazine(items, [], 10, 0);

    expect(projection.anomalies).toEqual([{ kind: 'duplicate-id', id: uuid(1), rows: 2 }]);
    expect(projection.quarantined).toBe(2);
    expect(projection.total).toBe(3);
    expect(projection.queues).toEqual(new Map([['ore', [uuid(2)]]]));
  });

  it.each(['', 'ore-1', ` ${uuid(1)}`, `${uuid(1)}\n`, uuid(1).slice(1), uuid(1).replace('a', 'g')])(
    'quarantines the invalid identity %j',
    (id) => {
      const projection = projectMagazine([item(1, { id }), item(2)], [], 10, 0);
      expect(projection.anomalies).toEqual([{ kind: 'invalid-id', id, rows: 1 }]);
      expect(projection.total).toBe(2);
      expect(projection.accessible.get('ore')).toBe(1);
      expect(selectWithdrawal(projection, [{ id }]).ok).toBe(false);
    },
  );

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'quarantines an article dated %s, which has no place in the queue',
    (createdMs) => {
      const projection = projectMagazine([item(1, { createdMs }), item(2)], [], 10, 0);
      expect(projection.anomalies).toEqual([{ kind: 'invalid-date', id: uuid(1), rows: 1 }]);
      expect(oldestAccessibleId(projection, 'ore')).toBe(uuid(2));
    },
  );

  it('treats keys as opaque text', () => {
    const projection = projectMagazine([item(1, { key: '__proto__' })], [], 5, 0);
    expect(projection.accessible.get('__proto__')).toBe(1);
    expect(projection.accessible.get('constructor')).toBeUndefined();
  });
});

describe('projectMagazine: location', () => {
  const mixed = [item(1), item(2, { warehouseId: 'warehouse-other' }), item(3, { warehouseId: null })];

  it('refuses to count several warehouses against one capacity', () => {
    expect(() => projectMagazine(mixed, [], 10, 0)).toThrow(RangeError);
  });

  it('projects one location once scoped, null being a location of its own', () => {
    const home = projectMagazine(itemsInWarehouse(mixed, HOME), [], 10, 0);
    const unassigned = projectMagazine(itemsInWarehouse(mixed, null), [], 10, 0);
    expect(home.queues).toEqual(new Map([['ore', [uuid(1)]]]));
    expect(unassigned.queues).toEqual(new Map([['ore', [uuid(3)]]]));
  });
});

describe('oldestAccessibleId', () => {
  it('orders by date, then by canonical id', () => {
    const items = [
      item(3, { createdMs: 5 }),
      item(2, { createdMs: 5, id: uuid(2).toUpperCase() }),
      item(1, { createdMs: 9 }),
    ];
    const projection = projectMagazine(items, [], 10, 0);
    // The caller's own spelling is returned, so that its lookups keep working.
    expect(projection.queues.get('ore')).toEqual([uuid(2).toUpperCase(), uuid(3), uuid(1)]);
    expect(oldestAccessibleId(projection, 'ore')).toBe(uuid(2).toUpperCase());
  });

  it('skips held articles and answers undefined when none is left', () => {
    const items = [item(1), item(2)];
    expect(oldestAccessibleId(projectMagazine(items, [lock(1)], 5, 0), 'ore')).toBe(uuid(2));
    const allHeld = projectMagazine(items, [lock(1), lock(2, 'sealed')], 5, 0);
    expect(oldestAccessibleId(allHeld, 'ore')).toBeUndefined();
    expect(oldestAccessibleId(allHeld, 'unknown')).toBeUndefined();
  });
});

describe('selectWithdrawal', () => {
  const stock = projectMagazine(
    [item(1), item(2), item(3), item(4, { key: 'blueprint' }), item(5, { key: 'blueprint' })],
    [lock(1)],
    10,
    0,
  );

  it('takes the oldest accessible articles of each key', () => {
    const requests = [
      { key: 'ore', quantity: 1 },
      { key: 'blueprint', quantity: 2 },
    ];
    expect(selectWithdrawal(stock, requests)).toEqual({
      ok: true,
      ids: [uuid(2), uuid(4), uuid(5)],
    });
  });

  it('takes a precise article ahead of older ones', () => {
    expect(selectWithdrawal(stock, [{ id: uuid(5).toUpperCase() }])).toEqual({
      ok: true,
      ids: [uuid(5)],
    });
  });

  it('never shares a precise article with a quantity, in either order', () => {
    const precise = { id: uuid(2) };
    const byKey = { key: 'ore', quantity: 1 };
    const expected = { ok: true, ids: [uuid(2), uuid(3)] };
    expect(selectWithdrawal(stock, [precise, byKey])).toEqual(expected);
    expect(selectWithdrawal(stock, [byKey, precise])).toEqual(expected);
  });

  it('adds up repeated requests for a key', () => {
    const twice = [
      { key: 'ore', quantity: 1 },
      { key: 'ore', quantity: 1 },
    ];
    expect(selectWithdrawal(stock, twice)).toEqual({ ok: true, ids: [uuid(2), uuid(3)] });
    expect(selectWithdrawal(stock, [...twice, { key: 'ore', quantity: 1 }])).toEqual({
      ok: false,
      shortages: [{ kind: 'quantity', key: 'ore', requested: 3, accessible: 2 }],
    });
  });

  it('selects nothing and lists every shortage when one request fails', () => {
    const result = selectWithdrawal(stock, [
      { key: 'blueprint', quantity: 1 },
      { id: uuid(1) },
      { key: 'alloy', quantity: 1 },
    ]);
    expect(result).toEqual({
      ok: false,
      shortages: [
        { kind: 'item', id: uuid(1) },
        { kind: 'quantity', key: 'alloy', requested: 1, accessible: 0 },
      ],
    });
  });

  it('refuses the same precise article twice', () => {
    expect(selectWithdrawal(stock, [{ id: uuid(2) }, { id: uuid(2) }])).toEqual({
      ok: false,
      shortages: [{ kind: 'item', id: uuid(2) }],
    });
  });

  it('rejects an empty selection and invalid quantities', () => {
    expect(() => selectWithdrawal(stock, [])).toThrow(RangeError);
    for (const quantity of [0, -1, 0.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => selectWithdrawal(stock, [{ key: 'ore', quantity }])).toThrow(RangeError);
    }
  });
});

describe('purity', () => {
  it('accepts frozen inputs and leaves the projection unchanged by a selection', () => {
    const items = Object.freeze([item(3), item(1), item(2)].map((entry) => Object.freeze(entry)));
    const locks = Object.freeze([Object.freeze(lock(1))]);
    const projection = projectMagazine(items, locks, 5, 0);
    const before = ordered(projection);

    const first = selectWithdrawal(projection, [{ key: 'ore', quantity: 2 }]);
    const second = selectWithdrawal(projection, [{ key: 'ore', quantity: 2 }]);

    expect(second).toEqual(first);
    expect(ordered(projection)).toEqual(before);
    expect(items.map(({ id }) => id)).toEqual([uuid(3), uuid(1), uuid(2)]);
  });
});

describe('a stock of 1000 articles', () => {
  const items = Array.from({ length: 1000 }, (_, n) =>
    item(n, { key: KEYS[n % KEYS.length] ?? 'ore', createdMs: (n * 37) % 100 }),
  );

  it('accounts for every article', () => {
    const locks = items.flatMap((_, n) => [
      ...(n % 10 === 0 ? [lock(n)] : []),
      ...(n % 10 === 1 || n % 20 === 0 ? [lock(n, 'sealed')] : []),
    ]);
    const projection = projectMagazine(items, locks, 1000, 0);

    // 100 articles have a packing lock, 50 of which are sealed as well.
    expect(projection.held).toEqual({ packing: 50, sealed: 150 });
    for (const key of KEYS) expect(projection.accessible.get(key)).toBe(200);
    expect(projection).toMatchObject({ total: 1000, full: true, overflow: false, quarantined: 0 });
    expect(projectMagazine(items, locks, 1000, 1).overflow).toBe(true);
  });

  it('never commits an article twice while being drained', () => {
    const locks: MagazineLock[] = [];
    const committed: string[] = [];
    const request = KEYS.map((key) => ({ key, quantity: 10 }));

    for (let batch = 0; batch < 25; batch += 1) {
      const result = selectWithdrawal(projectMagazine(items, locks, 1000, 0), request);
      if (!result.ok) throw new Error(`batch ${batch} should have been satisfied`);
      expect(result.ids).toHaveLength(40);
      committed.push(...result.ids);
      locks.push(...result.ids.map((subjectId) => ({ subjectId, phase: 'packing' as const })));
    }

    expect(new Set(committed).size).toBe(1000);
    const drained = projectMagazine(items, locks, 1000, 0);
    expect(drained.accessible.size).toBe(0);
    expect(drained.held.packing).toBe(1000);
    expect(selectWithdrawal(drained, [{ key: 'ore', quantity: 1 }]).ok).toBe(false);
  });
});

/** Deliberately naive and quadratic: shares no code with the implementation. */
function reference(items: readonly MagazineItem[], locks: readonly MagazineLock[]) {
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  const sound = items.filter(
    (candidate) =>
      !candidate.id.startsWith('bad') &&
      Number.isFinite(candidate.createdMs) &&
      items.filter((other) => same(other.id, candidate.id)).length === 1,
  );
  const phasesOf = ({ id }: MagazineItem) =>
    locks.filter(({ subjectId }) => same(subjectId, id)).map(({ phase }) => phase);

  const sealed = sound.filter((entry) => phasesOf(entry).includes('sealed')).length;
  const locked = sound.filter((entry) => phasesOf(entry).length > 0).length;

  const queues = new Map<string, string[]>();
  let remaining = sound.filter((entry) => phasesOf(entry).length === 0);
  while (remaining.length > 0) {
    const oldest = remaining.reduce((best, entry) => {
      if (entry.createdMs !== best.createdMs) return entry.createdMs < best.createdMs ? entry : best;
      return entry.id.toLowerCase() < best.id.toLowerCase() ? entry : best;
    });
    queues.set(oldest.key, [...(queues.get(oldest.key) ?? []), oldest.id]);
    remaining = remaining.filter((entry) => entry !== oldest);
  }
  return { queues, held: { packing: locked - sealed, sealed }, quarantined: items.length - sound.length };
}

function generate(random: () => number) {
  const below = (limit: number) => Math.floor(random() * limit);
  const spell = (id: string) => (random() < 0.2 ? id.toUpperCase() : id);

  const items = Array.from({ length: below(45) }, (_, index) =>
    item(0, {
      id: random() < 0.05 ? `bad-${index}` : spell(uuid(below(120))),
      key: KEYS[below(KEYS.length)] ?? 'ore',
      createdMs: random() < 0.04 ? Number.NaN : below(6),
    }),
  );
  // Ids beyond 120 never exist here: they stand for receipts of other warehouses.
  const locks = Array.from(
    { length: below(50) },
    (): MagazineLock => ({
      subjectId: spell(uuid(below(160))),
      phase: random() < 0.5 ? 'packing' : 'sealed',
    }),
  );
  return { items, locks, capacity: below(60), pending: below(10), quantity: 1 + below(5) };
}

describe('generated comparison with a naive reference', () => {
  it.each(Array.from({ length: 150 }, (_, seed) => seed))('seed %i', (seed) => {
    const random = createRandom(seed);
    const { items, locks, capacity, pending, quantity } = generate(random);
    const expected = reference(items, locks);
    const projection = projectMagazine(items, locks, capacity, pending);

    expect([...projection.queues]).toEqual([...expected.queues]);
    expect(projection.held).toEqual(expected.held);
    expect(projection.quarantined).toBe(expected.quarantined);
    expect(sum(projection.anomalies.map(({ rows }) => rows))).toBe(expected.quarantined);

    const { packing, sealed } = projection.held;
    const accounted = sum(projection.accessible.values()) + packing + sealed;
    expect(accounted + projection.quarantined).toBe(items.length);
    expect(projection.used).toBe(items.length + pending);
    expect(projection.full).toBe(items.length + pending >= capacity);
    expect(projection.overflow).toBe(items.length + pending > capacity);

    for (const key of KEYS) {
      const queue = expected.queues.get(key) ?? [];
      const result = selectWithdrawal(projection, [{ key, quantity }]);
      expect(result).toEqual(
        queue.length >= quantity
          ? { ok: true, ids: queue.slice(0, quantity) }
          : {
              ok: false,
              shortages: [{ kind: 'quantity', key, requested: quantity, accessible: queue.length }],
            },
      );
    }

    for (let round = 0; round < 4; round += 1) {
      const reordered = projectMagazine(shuffle(items, random), shuffle(locks, random), capacity, pending);
      expect(ordered(reordered)).toEqual(ordered(projection));
    }
  });
});
