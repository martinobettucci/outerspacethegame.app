/** @verifies docs/BACKLOG.md#O5-6b | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/4/7 | docs/SCHEMA.md §082 | docs/DAT.md §14.21 */
import type { PoolClient } from 'pg';
import { describe, expect, it } from 'vitest';

import {
  InvalidImpactError,
  MAX_IDS_PER_IMPACT,
  MAX_IDS_PER_LIST,
  lockAffected,
  planImpact,
  type Impact,
  type ImpactPlan,
} from '../../../src/custody/impactReceipts.js';

/*
 * No database here: these tests cover validation, the pure planning rules, the
 * bound values, the shape of the statement and the mapping of its rows. What
 * PostgreSQL makes of the statement needs the scenarios listed in Hazards.md.
 */

const AT = 1_800_000_000_000;

const uuid = (n: number): string => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

const WORLD = uuid(1);
const SHIP = uuid(2);
const UNIT = uuid(3);
const NPC = uuid(4);
const ITEM = uuid(5);
const OTHER = uuid(6);
const RECEIPT_A = uuid(0xa);
const RECEIPT_B = uuid(0xb);
const RECEIPT_C = uuid(0xc);

const INTERRUPTED = 1;
const CONQUERED = 2;
const LOST = 3;

const hit = (over: Partial<Impact> = {}): Impact => ({
  atMs: AT,
  damage: 10,
  effect: 'impact',
  ...over,
});

const subjectsOf = (plan: ImpactPlan): string[] =>
  plan.subjectIds.map((id, i) => `${plan.subjectKinds[i]} ${id} ${plan.subjectSeverities[i]}`).sort();

const hostsOf = (plan: ImpactPlan): string[] =>
  plan.hostIds.map((id, i) => `${id} ${plan.hostSeverities[i]}`).sort();

interface Call {
  readonly text: string;
  readonly values: readonly unknown[];
}

/** Answers each query with the next scripted rows and rejects any extra query. */
function scriptedClient(...script: readonly (readonly unknown[])[]) {
  const calls: Call[] = [];
  const query = async (text: string, values: readonly unknown[]) => {
    const rows = script[calls.length];
    calls.push({ text: text.replace(/\s+/g, ' ').trim(), values });
    if (rows === undefined) throw new Error('Unscripted query');
    return { rows };
  };
  return { client: { query } as unknown as PoolClient, calls };
}

async function captureCall(impact: Impact): Promise<Call> {
  const { client, calls } = scriptedClient([]);
  await lockAffected(client, impact);
  const call = calls[0];
  if (call === undefined) throw new Error('Expected one query');
  expect(calls).toHaveLength(1);
  return call;
}

const occurrences = (text: string, part: string): number => text.split(part).length - 1;

describe('planImpact: ordinary impact', () => {
  it('claims each listed subject under its own kind', () => {
    const plan = planImpact(
      hit({
        worldIds: [WORLD],
        shipIds: [SHIP],
        unitIds: [UNIT],
        npcIds: [NPC],
        itemIds: [ITEM],
      }),
    );
    expect(subjectsOf(plan)).toEqual(
      [
        `world ${WORLD} ${INTERRUPTED}`,
        `ship ${SHIP} ${INTERRUPTED}`,
        `unit ${UNIT} ${INTERRUPTED}`,
        `npc ${NPC} ${INTERRUPTED}`,
        `article ${ITEM} ${INTERRUPTED}`,
        `card ${ITEM} ${INTERRUPTED}`,
      ].sort(),
    );
  });

  it('does not spread a mere hit to the contents of the subject', () => {
    expect(hostsOf(planImpact(hit({ worldIds: [WORLD], shipIds: [SHIP] })))).toEqual([]);
  });

  it('counts any positive damage, however small', () => {
    const plan = planImpact(hit({ shipIds: [SHIP], damage: Number.MIN_VALUE }));
    expect(subjectsOf(plan)).toEqual([`ship ${SHIP} ${INTERRUPTED}`]);
  });

  it.each([0, -0])('claims nothing for damage %s', (damage) => {
    const plan = planImpact(hit({ shipIds: [SHIP], itemIds: [ITEM], damage }));
    expect(subjectsOf(plan)).toEqual([]);
    expect(hostsOf(plan)).toEqual([]);
  });
});

describe('planImpact: physical removal', () => {
  it.each<[string, Partial<Impact>, number]>([
    ['destroy', { effect: 'destroy' }, LOST],
    ['capture', { effect: 'capture' }, CONQUERED],
  ])('%s reaches listed subjects and what they host, without damage', (_name, over, severity) => {
    const plan = planImpact(hit({ shipIds: [SHIP], damage: 0, ...over }));
    expect(subjectsOf(plan)).toEqual([`ship ${SHIP} ${severity}`]);
    expect(hostsOf(plan)).toEqual([`${SHIP} ${severity}`]);
  });

  it.each<[string, Partial<Impact>, number]>([
    ['destroyedHosts', { destroyedHosts: [WORLD] }, LOST],
    ['conqueredHosts', { conqueredHosts: [WORLD] }, CONQUERED],
  ])('%s reaches the contents and the receipt of the host itself', (_name, over, severity) => {
    const plan = planImpact(hit({ damage: 0, ...over }));
    expect(hostsOf(plan)).toEqual([`${WORLD} ${severity}`]);
    expect(subjectsOf(plan)).toEqual([`ship ${WORLD} ${severity}`, `world ${WORLD} ${severity}`]);
  });
});

describe('planImpact: precedence', () => {
  it('prefers destruction to capture for the same host', () => {
    const plan = planImpact(hit({ destroyedHosts: [WORLD], conqueredHosts: [WORLD] }));
    expect(hostsOf(plan)).toEqual([`${WORLD} ${LOST}`]);
    expect(subjectsOf(plan)).toEqual([`ship ${WORLD} ${LOST}`, `world ${WORLD} ${LOST}`]);
  });

  it('prefers the destruction of a host to a hit on it', () => {
    const plan = planImpact(hit({ shipIds: [SHIP], destroyedHosts: [SHIP] }));
    expect(subjectsOf(plan)).toEqual([`ship ${SHIP} ${LOST}`, `world ${SHIP} ${LOST}`]);
  });

  it('does not let a conquered host soften a listed destruction', () => {
    const plan = planImpact(hit({ shipIds: [SHIP], conqueredHosts: [SHIP], effect: 'destroy' }));
    expect(hostsOf(plan)).toEqual([`${SHIP} ${LOST}`]);
    expect(subjectsOf(plan)).toContain(`ship ${SHIP} ${LOST}`);
  });

  it('keeps separate outcomes for separate assets', () => {
    const plan = planImpact(hit({ unitIds: [UNIT], destroyedHosts: [SHIP], conqueredHosts: [WORLD] }));
    expect(hostsOf(plan)).toEqual([`${WORLD} ${CONQUERED}`, `${SHIP} ${LOST}`]);
    expect(subjectsOf(plan)).toContain(`unit ${UNIT} ${INTERRUPTED}`);
  });
});

describe('planImpact: copies', () => {
  it('merges repeated ids, ignoring letter case', () => {
    const id = 'abcdefab-0000-4000-8000-00000000000f';
    const plan = planImpact(hit({ shipIds: [id, id.toUpperCase(), id], effect: 'destroy' }));
    expect(subjectsOf(plan)).toEqual([`ship ${id} ${LOST}`]);
    expect(hostsOf(plan)).toEqual([`${id} ${LOST}`]);
  });

  it('keeps one id listed under two kinds as two subjects', () => {
    const plan = planImpact(hit({ unitIds: [OTHER], npcIds: [OTHER] }));
    expect(subjectsOf(plan)).toEqual([`npc ${OTHER} ${INTERRUPTED}`, `unit ${OTHER} ${INTERRUPTED}`]);
  });

  it('neither changes nor retains the input', () => {
    const shipIds = [SHIP];
    const impact = Object.freeze(hit({ shipIds }));
    const plan = planImpact(impact);
    shipIds.push(OTHER);
    expect(plan.subjectIds).toEqual([SHIP]);
    expect(impact.shipIds).toEqual([SHIP, OTHER]);
  });
});

describe('planImpact: validation', () => {
  it.each<[string, unknown, string]>([
    ['null', null, 'impact'],
    ['an array', [], 'impact'],
    ['a missing instant', { damage: 1, effect: 'impact' }, 'atMs'],
    ['a fractional instant', hit({ atMs: 1.5 }), 'atMs'],
    ['a negative instant', hit({ atMs: -1 }), 'atMs'],
    ['an unsafe instant', hit({ atMs: Number.MAX_SAFE_INTEGER + 1 }), 'atMs'],
    ['a textual instant', { ...hit(), atMs: String(AT) }, 'atMs'],
    ['negative damage', hit({ damage: -1 }), 'damage'],
    ['NaN damage', hit({ damage: Number.NaN }), 'damage'],
    ['infinite damage', hit({ damage: Number.POSITIVE_INFINITY }), 'damage'],
    ['missing damage', { atMs: AT, effect: 'destroy' }, 'damage'],
    ['an unknown effect', { ...hit(), effect: 'steal' }, 'effect'],
    ['an inherited property name as effect', { ...hit(), effect: 'toString' }, 'effect'],
    ['a misspelt list', { ...hit(), shipId: [SHIP] }, 'shipId'],
    ['a null list', { ...hit(), shipIds: null }, 'shipIds'],
    ['a string instead of a list', { ...hit(), shipIds: SHIP }, 'shipIds'],
    ['a malformed id', hit({ shipIds: [SHIP, 'nope'] }), 'shipIds[1]'],
    ['an id with a trailing line', hit({ shipIds: [`${SHIP}\n`] }), 'shipIds[0]'],
    ['a sparse list', { ...hit(), shipIds: new Array(1) }, 'shipIds[0]'],
    ['a malformed id on a miss', hit({ shipIds: ['nope'], damage: 0 }), 'shipIds[0]'],
  ])('rejects %s', (_name, input, field) => {
    let caught: unknown;
    try {
      planImpact(input as Impact);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(InvalidImpactError);
    expect(caught).toMatchObject({ field });
  });

  it('accepts explicitly undefined lists', () => {
    expect(planImpact(hit({ shipIds: undefined })).subjectIds).toEqual([]);
  });

  it('bounds the length of one list', () => {
    const full = Array.from({ length: MAX_IDS_PER_LIST }, (_, i) => uuid(i));
    expect(planImpact(hit({ shipIds: full })).subjectIds).toHaveLength(MAX_IDS_PER_LIST);
    expect(() => planImpact(hit({ shipIds: [...full, OTHER] }))).toThrow(InvalidImpactError);
  });

  it('bounds the total number of ids', () => {
    const full = Array.from({ length: MAX_IDS_PER_LIST }, (_, i) => uuid(i));
    expect(MAX_IDS_PER_IMPACT).toBe(2 * MAX_IDS_PER_LIST);
    expect(() => planImpact(hit({ shipIds: full, unitIds: full }))).not.toThrow();
    expect(() => planImpact(hit({ shipIds: full, unitIds: full, npcIds: [NPC] }))).toThrow(
      InvalidImpactError,
    );
  });
});

describe('lockAffected: bound values', () => {
  it('binds the instant, the subjects and the hosts in placeholder order', async () => {
    const { values } = await captureCall(hit({ shipIds: [SHIP], conqueredHosts: [WORLD], damage: 3 }));
    expect(values).toEqual([
      AT,
      ['ship', 'world', 'ship'],
      [SHIP, WORLD, WORLD],
      [INTERRUPTED, CONQUERED, CONQUERED],
      [WORLD],
      [CONQUERED],
    ]);
  });

  it('uses the same static statement whatever the impact', async () => {
    const first = await captureCall(hit({ shipIds: [SHIP] }));
    const second = await captureCall(hit({ atMs: AT + 1, destroyedHosts: [WORLD], effect: 'destroy' }));
    expect(second.text).toBe(first.text);
    expect(first.text).not.toContain(SHIP);
    expect(first.text).not.toContain(String(AT));
  });

  it.each<[string, Impact]>([
    ['a miss', hit({ shipIds: [SHIP], damage: 0 })],
    ['an impact without any target', hit()],
    ['a destruction without any target', hit({ effect: 'destroy', shipIds: [] })],
  ])('issues no query for %s', async (_name, impact) => {
    const { client, calls } = scriptedClient();
    await expect(lockAffected(client, impact)).resolves.toEqual([]);
    expect(calls).toEqual([]);
  });

  it('still queries a destroyed host when the hit dealt no damage', async () => {
    const { values } = await captureCall(hit({ destroyedHosts: [WORLD], damage: 0 }));
    expect(values[4]).toEqual([WORLD]);
    expect(values[5]).toEqual([LOST]);
  });

  it('rejects malformed input before reaching the database', async () => {
    const { client, calls } = scriptedClient();
    await expect(lockAffected(client, hit({ shipIds: ['nope'] }))).rejects.toBeInstanceOf(
      InvalidImpactError,
    );
    expect(calls).toEqual([]);
  });
});

describe('lockAffected: statement', () => {
  it('restricts every read of the table to active receipts ordered by the instant', async () => {
    const { text } = await captureCall(hit({ shipIds: [SHIP] }));
    const reads = occurrences(text, 'custody_receipts r');
    expect(reads).toBe(4);
    expect(occurrences(text, "r.phase in ('packing', 'sealed')")).toBe(reads);
    expect(occurrences(text, 'r.ordered_ms <= $1::bigint')).toBe(reads);
  });

  it('limits interruptions to packing still under way, again after the lock', async () => {
    const { text } = await captureCall(hit({ shipIds: [SHIP] }));
    const guard = "severity > 1 or (r.phase = 'packing' and r.due_ms > $1::bigint)";
    expect(occurrences(text, `(s.${guard})`)).toBe(1);
    expect(occurrences(text, `(v.${guard})`)).toBe(1);
  });

  it('follows nested hosts for removals only, and keeps the worst outcome', async () => {
    const { text } = await captureCall(hit({ destroyedHosts: [WORLD] }));
    expect(text).toContain('with recursive hit');
    expect(text).toContain('r.host_id = parent.subject_id where parent.severity > 1');
    expect(text).not.toContain('union all');
    expect(text).toContain('max(severity) from hit group by id');
  });

  it('locks in id order, selects two columns and leaves the transaction alone', async () => {
    const { text } = await captureCall(hit({ shipIds: [SHIP] }));
    expect(text).toMatch(/ order by r\.id for update of r$/);
    expect(text).toContain('select r.id, v.severity from custody_receipts r join verdict v');
    expect(text).not.toMatch(/\b(begin|commit|rollback|savepoint|insert|delete|set)\b/i);
    expect(text).not.toContain(';');
  });
});

describe('lockAffected: result', () => {
  it('maps severities to actions, in the order given by the database', async () => {
    const { client } = scriptedClient([
      { id: RECEIPT_A, severity: LOST },
      { id: RECEIPT_B, severity: INTERRUPTED },
      { id: RECEIPT_C, severity: CONQUERED },
    ]);
    await expect(
      lockAffected(client, hit({ unitIds: [UNIT], destroyedHosts: [SHIP], conqueredHosts: [WORLD] })),
    ).resolves.toEqual([
      { id: RECEIPT_A, action: 'lost' },
      { id: RECEIPT_B, action: 'interrupted' },
      { id: RECEIPT_C, action: 'conquered' },
    ]);
  });

  it('exposes nothing but id and action', async () => {
    const { client } = scriptedClient([
      { id: RECEIPT_A, severity: LOST, owner_id: OTHER, label: 'secret' },
    ]);
    const result = await lockAffected(client, hit({ destroyedHosts: [WORLD] }));
    expect(result).toStrictEqual([{ id: RECEIPT_A, action: 'lost' }]);
  });

  it('refuses an unknown severity rather than guessing an outcome', async () => {
    const { client } = scriptedClient([{ id: RECEIPT_A, severity: 9 }]);
    await expect(lockAffected(client, hit({ shipIds: [SHIP] }))).rejects.toThrow('Unexpected severity');
  });

  it('lets database errors reach the owner of the transaction', async () => {
    const { client } = scriptedClient();
    await expect(lockAffected(client, hit({ shipIds: [SHIP] }))).rejects.toThrow('Unscripted query');
  });
});
