/** @verifies docs/BACKLOG.md#O5-6b | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/4/7 | docs/SCHEMA.md §082 | docs/DAT.md §14.21 */
import { describe, expect, it } from 'vitest';
import type { ZodIssue, ZodTypeAny } from 'zod';
import {
  inspectSubjectQuery,
  noQuery,
  orderSubjectBody,
  readManifestQuery,
  releaseSubjectBody,
} from '../../../src/custody/receiptInput.js';

type Fields = Record<string, unknown>;

const REQUEST = '3f2b8c1e-6d4a-4e57-9b0f-a1c2d3e4f506';
const HOST = 'a7c9e0d2-14bf-4c36-8e5d-0f1e2d3c4b5a';
const SUBJECT = 'c4d5e6f7-0819-4a2b-b3c4-d5e6f708192a';
const RECEIPT = 'e1f20314-2536-4758-a96b-7c8d9eafb0c1';

const order: Fields = { requestId: REQUEST, hostId: HOST, kind: 'ship', subjectId: SUBJECT };
const release: Fields = { receiptId: RECEIPT, revision: 1 };

const issuesOf = (schema: ZodTypeAny, input: unknown): ZodIssue[] => {
  const result = schema.safeParse(input);
  return result.success ? [] : result.error.issues;
};

const refusedPaths = (schema: ZodTypeAny, input: unknown): string[] =>
  issuesOf(schema, input).map((issue) => issue.path.join('.'));

const without = (fields: Fields, omitted: string): Fields =>
  Object.fromEntries(Object.entries(fields).filter(([key]) => key !== omitted));

describe.each<[string, ZodTypeAny, Fields]>([
  ['readManifestQuery', readManifestQuery, {}],
  ['orderSubjectBody', orderSubjectBody, order],
  ['releaseSubjectBody', releaseSubjectBody, release],
  ['inspectSubjectQuery', inspectSubjectQuery, { hostId: HOST }],
  ['noQuery', noQuery, {}],
])('%s object shape', (_name, schema, valid) => {
  it('accepts its minimal valid input', () => {
    expect(issuesOf(schema, valid)).toEqual([]);
  });

  it.each(['ownerId', 'accountId', 'playerId', 'price', 'currency', 'extra', ''])(
    'refuses the unknown property "%s"',
    (key) => {
      expect(issuesOf(schema, { ...valid, [key]: '1' })).toEqual([
        expect.objectContaining({ code: 'unrecognized_keys', keys: [key] }),
      ]);
    },
  );

  it('refuses an own __proto__ property coming from JSON', () => {
    const json = JSON.stringify(valid).replace(/\}$/, '');
    const separator = json === '{' ? '' : ',';
    const input: unknown = JSON.parse(`${json}${separator}"__proto__":{"admin":true}}`);
    expect(issuesOf(schema, input)).toEqual([
      expect.objectContaining({ code: 'unrecognized_keys', keys: ['__proto__'] }),
    ]);
  });

  it.each<[string, unknown]>([
    ['undefined', undefined],
    ['null', null],
    ['a string', '{}'],
    ['a number', 0],
    ['an empty array', []],
    ['an array of inputs', [valid]],
  ])('refuses %s as the root value', (_label, input) => {
    expect(issuesOf(schema, input)).toEqual([expect.objectContaining({ code: 'invalid_type', path: [] })]);
  });
});

describe.each<[string, ZodTypeAny, Fields, string]>([
  ['orderSubjectBody.requestId', orderSubjectBody, order, 'requestId'],
  ['orderSubjectBody.hostId', orderSubjectBody, order, 'hostId'],
  ['orderSubjectBody.subjectId', orderSubjectBody, order, 'subjectId'],
  ['releaseSubjectBody.receiptId', releaseSubjectBody, release, 'receiptId'],
  ['releaseSubjectBody.recipientId', releaseSubjectBody, release, 'recipientId'],
  ['inspectSubjectQuery.hostId', inspectSubjectQuery, {}, 'hostId'],
])('%s UUID grammar', (_name, schema, base, field) => {
  it.each<[string, unknown]>([
    ['empty', ''],
    ['nil', '00000000-0000-0000-0000-000000000000'],
    ['uppercase', REQUEST.toUpperCase()],
    ['mixed case', REQUEST.replace('f', 'F')],
    ['unhyphenated', REQUEST.replaceAll('-', '')],
    ['braced', `{${REQUEST}}`],
    ['URN', `urn:uuid:${REQUEST}`],
    ['misplaced hyphen', '3f2b8c1-e6d4a-4e57-9b0f-a1c2d3e4f506'],
    ['non-hexadecimal', REQUEST.replace('3', 'g')],
    ['full-width digit', REQUEST.replace('3', '\uff13')],
    ['truncated', REQUEST.slice(0, -1)],
    ['one character too long', `${REQUEST}0`],
    ['leading space', ` ${REQUEST}`],
    ['trailing newline', `${REQUEST}\n`],
    ['oversized', 'a'.repeat(100_000)],
    ['null', null],
    ['number', 1],
    ['array', [REQUEST]],
    ['object', { id: REQUEST }],
  ])('refuses %s', (_label, value) => {
    expect(refusedPaths(schema, { ...base, [field]: value })).toContain(field);
  });
});

describe('readManifestQuery', () => {
  it.each<[string, Fields, Fields]>([
    ['defaults', {}, { page: 0, limit: 24 }],
    ['undefined paging', { page: undefined, limit: undefined }, { page: 0, limit: 24 }],
    ['page alone', { page: '7' }, { page: 7, limit: 24 }],
    ['limit alone', { limit: '10' }, { page: 0, limit: 10 }],
    ['lower bounds', { page: '0', limit: '1' }, { page: 0, limit: 1 }],
    ['upper bounds', { page: '100000', limit: '64' }, { page: 100_000, limit: 64 }],
    ['active', { active: 'true' }, { page: 0, limit: 24, active: true }],
    ['inactive', { active: 'false' }, { page: 0, limit: 24, active: false }],
  ])('parses %s', (_label, input, expected) => {
    expect(readManifestQuery.parse(input)).toStrictEqual(expected);
  });

  it('accepts the null-prototype objects built by query parsers', () => {
    const query: unknown = Object.assign(Object.create(null), { page: '2' });
    expect(readManifestQuery.parse(query)).toStrictEqual({ page: 2, limit: 24 });
  });

  describe.each(['page', 'limit'])('%s', (field) => {
    it.each<[string, unknown]>([
      ['empty', ''],
      ['blank', ' '],
      ['negative', '-1'],
      ['negative zero', '-0'],
      ['signed', '+1'],
      ['double zero', '00'],
      ['leading zero', '01'],
      ['decimal', '1.0'],
      ['exponent', '1e1'],
      ['hexadecimal', '0x1'],
      ['numeric separator', '1_0'],
      ['Arabic-Indic digit', '\u0661'],
      ['full-width digit', '\uff11'],
      ['leading space', ' 1'],
      ['trailing newline', '1\n'],
      ['NaN', 'NaN'],
      ['Infinity', 'Infinity'],
      ['above every bound', '100001'],
      ['oversized', '9'.repeat(100_000)],
      ['raw number', 1],
      ['null', null],
      ['boolean', true],
      ['single-item array', ['1']],
      ['repeated parameter', ['1', '2']],
      ['object', { gte: '1' }],
    ])('refuses %s', (_label, value) => {
      expect(refusedPaths(readManifestQuery, { [field]: value })).toContain(field);
    });
  });

  it.each(['0', '65', '100'])('refuses the out-of-range limit %s', (limit) => {
    expect(refusedPaths(readManifestQuery, { limit })).toEqual(['limit']);
  });

  it.each<[string, unknown]>([
    ['empty', ''],
    ['one', '1'],
    ['zero', '0'],
    ['uppercase', 'TRUE'],
    ['padded', ' true'],
    ['yes', 'yes'],
    ['raw boolean', true],
    ['null', null],
    ['repeated parameter', ['true', 'false']],
  ])('refuses %s as active', (_label, active) => {
    expect(refusedPaths(readManifestQuery, { active })).toEqual(['active']);
  });
});

describe('orderSubjectBody', () => {
  it('accepts a world hosted by itself', () => {
    const body = { ...order, kind: 'world', subjectId: HOST };
    expect(orderSubjectBody.parse(body)).toStrictEqual(body);
  });

  it('refuses a world hosted elsewhere', () => {
    expect(refusedPaths(orderSubjectBody, { ...order, kind: 'world' })).toEqual(['subjectId']);
  });

  describe.each(['ship', 'unit', 'npc', 'article', 'card'])('%s', (kind) => {
    it('accepts a subject distinct from its host', () => {
      const body = { ...order, kind };
      expect(orderSubjectBody.parse(body)).toStrictEqual(body);
    });

    it('refuses a subject equal to its host', () => {
      expect(refusedPaths(orderSubjectBody, { ...order, kind, subjectId: HOST })).toEqual(['subjectId']);
    });
  });

  it.each<[string, unknown]>([
    ['empty', ''],
    ['unknown', 'planet'],
    ['uppercase', 'SHIP'],
    ['padded', 'ship '],
    ['inherited name', 'constructor'],
    ['null', null],
    ['array', ['ship']],
  ])('refuses %s as kind', (_label, kind) => {
    expect(refusedPaths(orderSubjectBody, { ...order, kind })).toEqual(['kind']);
  });

  it.each(['requestId', 'hostId', 'kind', 'subjectId'])('requires %s', (field) => {
    expect(refusedPaths(orderSubjectBody, without(order, field))).toEqual([field]);
  });
});

describe('releaseSubjectBody', () => {
  it.each<[string, Fields]>([
    ['the first revision', release],
    ['the last revision', { ...release, revision: 2_147_483_646 }],
    ['a recipient', { ...release, recipientId: SUBJECT }],
  ])('accepts %s', (_label, body) => {
    expect(releaseSubjectBody.parse(body)).toStrictEqual(body);
  });

  it.each<[string, unknown]>([
    ['zero', 0],
    ['negative', -1],
    ['fractional', 1.5],
    ['NaN', Number.NaN],
    ['infinite', Number.POSITIVE_INFINITY],
    ['int4 maximum', 2_147_483_647],
    ['unsafe integer', Number.MAX_SAFE_INTEGER + 1],
    ['numeric string', '1'],
    ['empty string', ''],
    ['bigint', 1n],
    ['boolean', true],
    ['null', null],
    ['array', [1]],
  ])('refuses a revision that is %s', (_label, revision) => {
    expect(refusedPaths(releaseSubjectBody, { ...release, revision })).toContain('revision');
  });

  it.each(['receiptId', 'revision'])('requires %s', (field) => {
    expect(refusedPaths(releaseSubjectBody, without(release, field))).toEqual([field]);
  });

  it('refuses a requestId, since replays rely on receiptId and revision', () => {
    expect(issuesOf(releaseSubjectBody, { ...release, requestId: REQUEST })).toEqual([
      expect.objectContaining({ code: 'unrecognized_keys', keys: ['requestId'] }),
    ]);
  });
});

describe('inspectSubjectQuery', () => {
  it('returns the host unchanged', () => {
    expect(inspectSubjectQuery.parse({ hostId: HOST })).toStrictEqual({ hostId: HOST });
  });

  it('requires hostId', () => {
    expect(refusedPaths(inspectSubjectQuery, {})).toEqual(['hostId']);
  });
});

describe('noQuery', () => {
  it('returns an empty object', () => {
    expect(noQuery.parse({})).toStrictEqual({});
  });
});
