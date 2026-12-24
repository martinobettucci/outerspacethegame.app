/** @verifies docs/BACKLOG.md#O6-25 | docs/BACKLOG.md §P1 | docs/OVERHAUL.md §O6.25 | docs/DAT.md §14/14.28 | docs/SCHEMA.md §061 | CLAUDE.md §20 */
import { describe, expect, it } from 'vitest';

import {
  DRAIN_OUTCOMES,
  ERROR_CATEGORIES,
  EVENT_TYPES,
  HEALTH_STATUSES,
  HTTP_METHODS,
  MAX_COUNT,
  MAX_ROUTE_TEMPLATE_LENGTH,
  MAX_ROUTE_TEMPLATES,
  OTHER_METHOD,
  RouteAllowlist,
  STOP_REASONS,
  UNKNOWN,
  UNMATCHED_ROUTE,
  sanitizeEvent,
  sanitizeHealth,
  sanitizeRequestComplete,
  sanitizeStop,
  sanitizeWorkerDrain,
  sanitizeWorkerFailure,
  type EventType,
  type SafeEvent,
} from '../../../src/operations/safeEvents.js';

type Fields = Record<string, unknown>;

/** Planted in every hostile value; must never appear in a serialised event. */
const MARKER = 'S3CR3T';
const ID_V4 = '3f2b8c1e-7a4d-4e6f-9b0a-1c2d3e4f5a6b';
const ID_V7 = '01940c3e-5b7a-7c1d-8e2f-9a0b1c2d3e4f';

const TEMPLATES = ['/', '/health', '/api/v1/sectors/:sectorId', '/api/v1/fleets/:fleetId/orders'];
const ROUTES = new RouteAllowlist(TEMPLATES);

const VALID: Record<EventType, Fields> = {
  health: {
    correlationId: ID_V4,
    status: 'healthy',
    durationMs: 3.7,
    workerCount: 4,
    connectionCount: 120,
    queueDepth: 0,
  },
  request_complete: {
    correlationId: ID_V4,
    method: 'POST',
    route: '/api/v1/fleets/:fleetId/orders',
    statusCode: 503,
    durationMs: 42,
    errorCategory: 'database',
  },
  worker_drain: {
    correlationId: ID_V4,
    outcome: 'completed',
    durationMs: 1_800,
    completedCount: 17,
    remainingCount: 0,
  },
  worker_failure: {
    correlationId: ID_V4,
    errorCategory: 'timeout',
    durationMs: 30_001,
    attemptCount: 3,
    willRetry: false,
  },
  stop: {
    correlationId: ID_V4,
    reason: 'fatal_error',
    graceful: false,
    durationMs: 900,
    inFlightCount: 2,
    errorCategory: 'internal',
  },
};

const EXPECTED_JSON: Record<EventType, string> = {
  health: `{"event":"health","severity":"info","correlationId":"${ID_V4}","status":"healthy","durationBucket":"le_5ms","workerCount":4,"connectionCount":120,"queueDepth":0}`,
  request_complete: `{"event":"request_complete","severity":"error","correlationId":"${ID_V4}","method":"POST","route":"/api/v1/fleets/:fleetId/orders","resultClass":"server_error","durationBucket":"le_50ms","errorCategory":"database"}`,
  worker_drain: `{"event":"worker_drain","severity":"info","correlationId":"${ID_V4}","outcome":"completed","durationBucket":"le_2500ms","completedCount":17,"remainingCount":0}`,
  worker_failure: `{"event":"worker_failure","severity":"error","correlationId":"${ID_V4}","errorCategory":"timeout","durationBucket":"le_60000ms","attemptCount":3,"willRetry":false}`,
  stop: `{"event":"stop","severity":"error","correlationId":"${ID_V4}","reason":"fatal_error","graceful":false,"durationBucket":"le_1000ms","inFlightCount":2,"errorCategory":"internal"}`,
};

/** What each type yields when no field can be read. */
const EMPTY_JSON: Record<EventType, string> = {
  health:
    '{"event":"health","severity":"warn","correlationId":null,"status":"unknown","durationBucket":"unknown","workerCount":null,"connectionCount":null,"queueDepth":null}',
  request_complete:
    '{"event":"request_complete","severity":"warn","correlationId":null,"method":"OTHER","route":"unmatched","resultClass":"unknown","durationBucket":"unknown","errorCategory":null}',
  worker_drain:
    '{"event":"worker_drain","severity":"warn","correlationId":null,"outcome":"unknown","durationBucket":"unknown","completedCount":null,"remainingCount":null}',
  worker_failure:
    '{"event":"worker_failure","severity":"error","correlationId":null,"errorCategory":"unknown","durationBucket":"unknown","attemptCount":null,"willRetry":null}',
  stop: '{"event":"stop","severity":"warn","correlationId":null,"reason":"unknown","graceful":null,"durationBucket":"unknown","inFlightCount":null,"errorCategory":null}',
};

const PERMITTED_STRINGS: ReadonlySet<string> = new Set<string>([
  ...EVENT_TYPES,
  ...HEALTH_STATUSES,
  ...HTTP_METHODS,
  ...DRAIN_OUTCOMES,
  ...STOP_REASONS,
  ...ERROR_CATEGORIES,
  ...TEMPLATES,
  OTHER_METHOD,
  UNKNOWN,
  UNMATCHED_ROUTE,
  'info',
  'warn',
  'error',
  'informational',
  'success',
  'redirect',
  'client_error',
  'server_error',
  ID_V4,
]);

/** C0 and C1 controls, plus the two Unicode line separators. */
const LINE_BREAKING = /[\p{Cc}\u2028\u2029]/u;

function emit(type: EventType, input: unknown, routes: RouteAllowlist = ROUTES): SafeEvent {
  const event = sanitizeEvent(type, input, routes);
  if (event === null) throw new Error('expected an event');
  return event;
}

function expectClosed(type: EventType, event: SafeEvent): void {
  const reference = JSON.parse(EMPTY_JSON[type]) as Fields;
  expect(Reflect.ownKeys(event)).toEqual(Object.keys(reference));
  expect(Object.getPrototypeOf(event)).toBe(Object.prototype);

  for (const [key, value] of Object.entries(event) as [string, unknown][]) {
    if (value === null || typeof value === 'boolean') continue;
    if (typeof value === 'number') {
      expect(Number.isInteger(value) && value >= 0 && value <= MAX_COUNT, key).toBe(true);
      continue;
    }
    expect(typeof value, key).toBe('string');
    const text = value as string;
    expect(PERMITTED_STRINGS.has(text) || /^(?:le|gt)_\d+ms$/.test(text), key).toBe(true);
  }

  const line = JSON.stringify(event);
  expect(line).not.toContain(MARKER);
  expect(line).not.toMatch(LINE_BREAKING);
}

function revokedProxy(): object {
  const { proxy, revoke } = Proxy.revocable({}, {});
  revoke();
  return proxy;
}

function throwingProxy(): object {
  const fail = (): never => {
    throw new Error(MARKER);
  };
  return new Proxy(
    {},
    {
      get: fail,
      has: fail,
      ownKeys: fail,
      getPrototypeOf: fail,
      getOwnPropertyDescriptor: fail,
    },
  );
}

function circular(): Fields {
  const node: Fields = { note: MARKER };
  node['self'] = node;
  return node;
}

// ---------------------------------------------------------------------------

describe('JSON shape', () => {
  for (const type of EVENT_TYPES) {
    it(`${type}: serialises a complete input to the exact expected line`, () => {
      expect(JSON.stringify(emit(type, VALID[type]))).toBe(EXPECTED_JSON[type]);
    });

    it(`${type}: keeps every key when the input is empty`, () => {
      expect(JSON.stringify(emit(type, {}))).toBe(EMPTY_JSON[type]);
    });
  }

  it('gives the same result through the typed functions', () => {
    expect(
      sanitizeHealth({ correlationId: ID_V4, status: 'degraded', durationMs: 12, queueDepth: 9 }),
    ).toEqual({
      event: 'health',
      severity: 'warn',
      correlationId: ID_V4,
      status: 'degraded',
      durationBucket: 'le_25ms',
      workerCount: null,
      connectionCount: null,
      queueDepth: 9,
    });
    expect(
      sanitizeRequestComplete(
        { correlationId: ID_V7, method: 'GET', route: '/health', statusCode: 200, durationMs: 1 },
        ROUTES,
      ),
    ).toEqual({
      event: 'request_complete',
      severity: 'info',
      correlationId: ID_V7,
      method: 'GET',
      route: '/health',
      resultClass: 'success',
      durationBucket: 'le_1ms',
      errorCategory: null,
    });
    expect(sanitizeWorkerDrain({ outcome: 'timed_out', remainingCount: 5 })).toEqual({
      event: 'worker_drain',
      severity: 'warn',
      correlationId: null,
      outcome: 'timed_out',
      durationBucket: 'unknown',
      completedCount: null,
      remainingCount: 5,
    });
    expect(sanitizeWorkerFailure({ errorCategory: 'conflict', attemptCount: 1, willRetry: true })).toEqual(
      {
        event: 'worker_failure',
        severity: 'warn',
        correlationId: null,
        errorCategory: 'conflict',
        durationBucket: 'unknown',
        attemptCount: 1,
        willRetry: true,
      },
    );
    expect(sanitizeStop({ reason: 'signal', graceful: true, inFlightCount: 0 })).toEqual({
      event: 'stop',
      severity: 'info',
      correlationId: null,
      reason: 'signal',
      graceful: true,
      durationBucket: 'unknown',
      inFlightCount: 0,
      errorCategory: null,
    });
  });
});

describe('event types', () => {
  it('returns null for anything outside the vocabulary', () => {
    const rejected: unknown[] = [
      'login',
      'HEALTH',
      'health ',
      'health\n',
      '',
      '__proto__',
      'constructor',
      undefined,
      null,
      0,
      Symbol('health'),
      ['health'],
      new String('health'),
      { toString: () => 'health' },
    ];
    for (const type of rejected) {
      expect(sanitizeEvent(type, VALID.health, ROUTES) === null).toBe(true);
    }
  });
});

describe('severity', () => {
  it.each([
    ['healthy', 'info'],
    ['degraded', 'warn'],
    ['unhealthy', 'error'],
    ['other', 'warn'],
  ])('health status %s gives %s', (status, severity) => {
    expect(emit('health', { status }).severity).toBe(severity);
  });

  it.each([
    ['started', 'info'],
    ['completed', 'info'],
    ['timed_out', 'warn'],
    ['other', 'warn'],
  ])('drain outcome %s gives %s', (outcome, severity) => {
    expect(emit('worker_drain', { outcome }).severity).toBe(severity);
  });

  it.each([
    [true, 'warn'],
    [false, 'error'],
    [undefined, 'error'],
    ['true', 'error'],
  ])('worker failure with willRetry %s gives %s', (willRetry, severity) => {
    expect(emit('worker_failure', { willRetry }).severity).toBe(severity);
  });

  it.each([
    ['signal', true, 'info'],
    ['signal', false, 'warn'],
    ['deploy', undefined, 'warn'],
    ['fatal_error', true, 'error'],
    ['fatal_error', false, 'error'],
  ])('stop for %s with graceful %s gives %s', (reason, graceful, severity) => {
    expect(emit('stop', { reason, graceful }).severity).toBe(severity);
  });

  it('cannot be set by the caller', () => {
    const input = { ...VALID.health, severity: 'error', level: 'fatal', event: 'stop' };
    expect(JSON.stringify(emit('health', input))).toBe(EXPECTED_JSON.health);
  });
});

describe('result class', () => {
  it.each([
    [100, 'informational', 'info'],
    [101, 'informational', 'info'],
    [199, 'informational', 'info'],
    [200, 'success', 'info'],
    [299, 'success', 'info'],
    [304, 'redirect', 'info'],
    [400, 'client_error', 'info'],
    [499, 'client_error', 'info'],
    [500, 'server_error', 'error'],
    [599, 'server_error', 'error'],
    [99, 'unknown', 'warn'],
    [600, 'unknown', 'warn'],
    [200.5, 'unknown', 'warn'],
    [-200, 'unknown', 'warn'],
    [Number.NaN, 'unknown', 'warn'],
    ['200', 'unknown', 'warn'],
  ])('status %s gives %s at %s', (statusCode, resultClass, severity) => {
    expect(emit('request_complete', { statusCode })).toMatchObject({ resultClass, severity });
  });

  it('does not expose the exact status code', () => {
    expect(JSON.stringify(emit('request_complete', { statusCode: 418 }))).not.toContain('418');
  });

  it('keeps an error category for 5xx only', () => {
    const at = (statusCode: number, errorCategory?: string): SafeEvent =>
      emit('request_complete', { statusCode, errorCategory });
    expect(at(500, 'timeout')).toMatchObject({ errorCategory: 'timeout' });
    expect(at(500)).toMatchObject({ errorCategory: 'unknown' });
    expect(at(404, 'timeout')).toMatchObject({ errorCategory: null });
    expect(at(200, 'timeout')).toMatchObject({ errorCategory: null });
  });
});

describe('durations', () => {
  it.each([
    [0, 'le_1ms'],
    [-0, 'le_1ms'],
    [1, 'le_1ms'],
    [1.001, 'le_5ms'],
    [5, 'le_5ms'],
    [10, 'le_10ms'],
    [25, 'le_25ms'],
    [50, 'le_50ms'],
    [100, 'le_100ms'],
    [250, 'le_250ms'],
    [500, 'le_500ms'],
    [1_000, 'le_1000ms'],
    [2_500, 'le_2500ms'],
    [5_000, 'le_5000ms'],
    [10_000, 'le_10000ms'],
    [30_000, 'le_30000ms'],
    [60_000, 'le_60000ms'],
    [300_000, 'le_300000ms'],
    [300_000.1, 'gt_300000ms'],
    [Number.MAX_VALUE, 'gt_300000ms'],
    [-0.001, 'unknown'],
    [Number.NaN, 'unknown'],
    [Number.POSITIVE_INFINITY, 'unknown'],
    ['12', 'unknown'],
    [null, 'unknown'],
  ])('%s ms falls in %s', (durationMs, durationBucket) => {
    expect(emit('health', { durationMs })).toMatchObject({ durationBucket });
  });

  it('does not expose the measured value', () => {
    expect(JSON.stringify(emit('health', { durationMs: 73.918 }))).not.toContain('73');
  });
});

describe('counts', () => {
  it.each([
    [0, 0],
    [-0, 0],
    [1, 1],
    [MAX_COUNT, MAX_COUNT],
    [MAX_COUNT + 1, MAX_COUNT],
    [Number.MAX_SAFE_INTEGER, MAX_COUNT],
    [Number.MAX_VALUE, null],
    [Number.POSITIVE_INFINITY, null],
    [Number.NaN, null],
    [-1, null],
    [2.5, null],
    ['7', null],
    [true, null],
  ])('%s becomes %s', (queueDepth, expected) => {
    expect(emit('health', { queueDepth })).toMatchObject({ queueDepth: expected });
  });
});

describe('correlation ids', () => {
  it.each([[ID_V4], [ID_V7]])('accepts %s', (correlationId) => {
    expect(emit('stop', { correlationId }).correlationId).toBe(correlationId);
  });

  it.each([
    ['uppercase', ID_V4.toUpperCase()],
    ['one uppercase digit', ID_V4.replace('f', 'F')],
    ['v1, which can carry a MAC address', '3f2b8c1e-7a4d-1e6f-9b0a-1c2d3e4f5a6b'],
    ['v5, which is derived from a name', '3f2b8c1e-7a4d-5e6f-9b0a-1c2d3e4f5a6b'],
    ['wrong variant', '3f2b8c1e-7a4d-4e6f-1b0a-1c2d3e4f5a6b'],
    ['nil', '00000000-0000-0000-0000-000000000000'],
    ['no dashes', ID_V4.replaceAll('-', '')],
    ['braces', `{${ID_V4}}`],
    ['leading space', ` ${ID_V4}`],
    ['trailing newline', `${ID_V4}\n`],
    ['appended text', `${ID_V4}${MARKER}`],
    ['two ids', `${ID_V4},${ID_V7}`],
    ['right length, wrong content', MARKER.padEnd(36, 'x')],
    ['non-ASCII digits', ID_V4.replace('3', '\uff13')],
    ['Fastify default id', 'req-1'],
    ['empty', ''],
  ])('rejects %s', (_name, correlationId) => {
    expect(emit('stop', { correlationId }).correlationId).toBeNull();
  });
});

describe('route allow-list', () => {
  const routeOf = (route: unknown, routes: RouteAllowlist = ROUTES): unknown =>
    sanitizeRequestComplete({ method: 'GET', route: route as string, statusCode: 200 }, routes).route;

  it('returns registered templates unchanged', () => {
    for (const template of TEMPLATES) expect(routeOf(template)).toBe(template);
  });

  it.each([
    ['a concrete numeric id', '/api/v1/sectors/4821'],
    ['a concrete UUID', `/api/v1/sectors/${ID_V4}`],
    ['a query string', `/health?token=${MARKER}`],
    ['a query string on a template', `/api/v1/sectors/:sectorId?token=${MARKER}`],
    ['a fragment', `/health#${MARKER}`],
    ['an absolute URL', `https://user:${MARKER}@example.test/health`],
    ['a protocol-relative URL', '//example.test/health'],
    ['a trailing slash', '/health/'],
    ['another case', '/HEALTH'],
    ['a different parameter name', '/api/v1/sectors/:id'],
    ['traversal', '/health/../admin'],
    ['percent-encoded traversal', '/%2e%2e/health'],
    ['percent-encoded CRLF', '/health%0d%0aevent:stop'],
    ['a raw newline', '/health\n{"event":"stop"}'],
    ['a trailing newline', '/health\n'],
    ['a NUL', '/health\u0000'],
    ['an ANSI escape', '/health\u001b[31m'],
    ['a line separator', '/health\u2028'],
    ['a bidi override', '/health\u202e'],
    ['a prototype key', '__proto__'],
    ['an empty string', ''],
  ])('hides %s', (_name, route) => {
    expect(routeOf(route)).toBe(UNMATCHED_ROUTE);
  });

  it('hides values that are not primitive strings', () => {
    const values: unknown[] = [
      undefined,
      null,
      1,
      new String('/health'),
      ['/health'],
      { toString: () => '/health' },
    ];
    for (const value of values) expect(routeOf(value)).toBe(UNMATCHED_ROUTE);
  });

  it('matches nothing when empty', () => {
    expect(routeOf('/health', new RouteAllowlist([]))).toBe(UNMATCHED_ROUTE);
  });

  it('ignores changes made to the source array after construction', () => {
    const source = ['/health'];
    const routes = new RouteAllowlist(source);
    source.push('/added');
    source[0] = '/replaced';
    expect(routeOf('/health', routes)).toBe('/health');
    expect(routeOf('/added', routes)).toBe(UNMATCHED_ROUTE);
    expect(routeOf('/replaced', routes)).toBe(UNMATCHED_ROUTE);
  });

  it('refuses look-alike and proxied allow-lists', () => {
    const permissive = { has: () => true, match: () => MARKER };
    // `emitWith` skips the default parameter, so that undefined is really tested.
    const emitWith = (routes: unknown): SafeEvent | null =>
      sanitizeEvent('request_complete', { route: '/health' }, routes as RouteAllowlist);
    const forged: unknown[] = [
      undefined,
      null,
      '/health',
      TEMPLATES,
      new Set(['/health']),
      permissive,
      Object.create(RouteAllowlist.prototype),
      new Proxy(ROUTES, {}),
      throwingProxy(),
      revokedProxy(),
    ];
    for (const routes of forged) {
      expect(emitWith(routes)).toMatchObject({ route: UNMATCHED_ROUTE });
    }
    expect(emitWith(ROUTES)).toMatchObject({ route: '/health' });
  });

  it('does not reveal its templates when serialised', () => {
    expect(JSON.stringify(ROUTES)).toBe('{}');
  });

  it.each([
    ['/'],
    ['/api/'],
    ['/.well-known/security.txt'],
    ['/api/v1/fleets/:fleetId/orders/:order_id'],
    ['/assets/app-shell_2.js'],
    ['/face'],
  ])('accepts the template %s', (template) => {
    expect(routeOf(template, new RouteAllowlist([template]))).toBe(template);
  });

  it.each([
    ['empty string', ''],
    ['no leading slash', 'health'],
    ['absolute URL', 'https://example.test/health'],
    ['double slash', '/api//health'],
    ['dot segment', '/api/../health'],
    ['single dot segment', '/api/./health'],
    ['wildcard', '/files/*'],
    ['regular-expression parameter', '/ships/:id(^\\d+$)'],
    ['optional parameter', '/ships/:id?'],
    ['two parameters in one segment', '/at/:lat-:lng'],
    ['query string', '/health?full=1'],
    ['fragment', '/health#top'],
    ['percent-encoding', '/a%20b'],
    ['space', '/a b'],
    ['newline', '/health\n'],
    ['numeric id', '/players/4821'],
    ['numeric id followed by a segment', '/players/4821/ships'],
    ['UUID', `/players/${ID_V4}`],
    ['uppercase UUID', `/players/${ID_V4.toUpperCase()}`],
    ['long hexadecimal token', '/reset/0123456789abcdef0123'],
    ['non-ASCII text', '/plan\u00e8tes'],
    ['excessive length', `/${'a'.repeat(MAX_ROUTE_TEMPLATE_LENGTH)}`],
  ])('refuses at construction: %s', (_name, template) => {
    expect(() => new RouteAllowlist([template])).toThrow(TypeError);
  });

  it('refuses entries that are not strings', () => {
    for (const entry of [undefined, null, 7, {}, new String('/health')]) {
      expect(() => new RouteAllowlist([entry as unknown as string])).toThrow(TypeError);
    }
  });

  it('reports the index but not the refused value', () => {
    let message = '';
    try {
      new RouteAllowlist(['/health', `/reset?token=${MARKER}`]);
    } catch (error) {
      message = error instanceof Error ? error.message : '';
    }
    expect(message).toContain('index 1');
    expect(message).not.toContain(MARKER);
  });

  it('limits the number of templates', () => {
    const templates = Array.from({ length: MAX_ROUTE_TEMPLATES + 1 }, (_, index) => `/r${index}`);
    expect(() => new RouteAllowlist(templates)).toThrow(RangeError);
    expect(() => new RouteAllowlist(templates.slice(1))).not.toThrow();
  });
});

describe('closed vocabularies', () => {
  it('accepts each documented value', () => {
    for (const status of HEALTH_STATUSES) {
      expect(emit('health', { status })).toMatchObject({ status });
    }
    for (const method of HTTP_METHODS) {
      expect(emit('request_complete', { method })).toMatchObject({ method });
    }
    for (const outcome of DRAIN_OUTCOMES) {
      expect(emit('worker_drain', { outcome })).toMatchObject({ outcome });
    }
    for (const reason of STOP_REASONS) {
      expect(emit('stop', { reason })).toMatchObject({ reason });
    }
    for (const errorCategory of ERROR_CATEGORIES) {
      expect(emit('worker_failure', { errorCategory })).toMatchObject({ errorCategory });
    }
  });

  it('replaces unlisted methods', () => {
    for (const method of ['get', 'TRACE', 'GET ', 'GET\r\nX: 1', MARKER, '']) {
      expect(emit('request_complete', { method })).toMatchObject({ method: OTHER_METHOD });
    }
  });

  it('cannot be extended at runtime', () => {
    const lists = [
      EVENT_TYPES,
      HEALTH_STATUSES,
      HTTP_METHODS,
      DRAIN_OUTCOMES,
      STOP_REASONS,
      ERROR_CATEGORIES,
    ];
    for (const list of lists) expect(Object.isFrozen(list)).toBe(true);
  });
});

describe('hostile field values', () => {
  // Plain loops rather than it.each: the runner would try to format these values.
  const hostile: readonly (readonly [string, unknown])[] = [
    ['plain secret', MARKER],
    ['forged JSON line', `healthy\n{"event":"stop","note":"${MARKER}"}`],
    ['JSON break-out', `healthy","note":"${MARKER}`],
    ['CRLF', `GET\r\nAuthorization: Bearer ${MARKER}`],
    ['ANSI escape', `\u001b[2J${MARKER}`],
    ['line separators', `\u2028${MARKER}\u2029`],
    ['bidi override', `\u202e${MARKER}`],
    ['lone surrogate', `\ud800${MARKER}`],
    ['URL with credentials', `https://u:${MARKER}@example.test/?token=${MARKER}`],
    ['very long text', MARKER.repeat(20_000)],
    ['Error', new Error(MARKER, { cause: new Error(MARKER) })],
    ['AggregateError', new AggregateError([new Error(MARKER)], MARKER)],
    ['array', [MARKER]],
    ['nested object', { value: { token: MARKER } }],
    ['circular object', circular()],
    ['string wrapper', new String(MARKER)],
    ['Map', new Map([[MARKER, MARKER]])],
    ['Date', new Date(0)],
    ['bytes', new Uint8Array([83, 51, 67, 82, 51, 84])],
    ['symbol', Symbol(MARKER)],
    ['bigint', 10n],
    ['function', () => MARKER],
    ['coercible object', { toString: () => MARKER, valueOf: () => 1, toJSON: () => MARKER }],
    ['throwing proxy', throwingProxy()],
    ['revoked proxy', revokedProxy()],
    ['NaN', Number.NaN],
    ['negative number', -1],
  ];

  for (const type of EVENT_TYPES) {
    for (const [name, value] of hostile) {
      it(`${type}: ${name} in any single field gives a closed event`, () => {
        for (const field of Object.keys(VALID[type])) {
          expectClosed(type, emit(type, { ...VALID[type], [field]: value }));
        }
      });

      it(`${type}: ${name} in every field gives the empty event`, () => {
        const input: Fields = {};
        for (const field of Object.keys(VALID[type])) input[field] = value;
        expect(JSON.stringify(emit(type, input))).toBe(EMPTY_JSON[type]);
      });
    }
  }
});

describe('data leakage', () => {
  // No `Fields` annotation: a symbol key is not allowed in Record<string, unknown>.
  const extras = {
    err: new Error(MARKER),
    error: MARKER,
    message: MARKER,
    msg: MARKER,
    stack: MARKER,
    cause: MARKER,
    url: `/health?token=${MARKER}`,
    originalUrl: `/health?token=${MARKER}`,
    query: { token: MARKER },
    params: { sectorId: MARKER },
    headers: { authorization: MARKER, cookie: MARKER },
    body: { password: MARKER },
    payload: MARKER,
    ip: MARKER,
    playerId: MARKER,
    [MARKER]: true,
    toJSON: () => MARKER,
    [Symbol.toPrimitive]: () => MARKER,
  };

  for (const type of EVENT_TYPES) {
    it(`${type}: extra fields change nothing`, () => {
      const input = { ...extras, ...VALID[type], nested: extras };
      expect(JSON.stringify(emit(type, input))).toBe(EXPECTED_JSON[type]);
    });

    it(`${type}: circular input is handled`, () => {
      const input: Fields = { ...VALID[type] };
      input['self'] = input;
      expect(JSON.stringify(emit(type, input))).toBe(EXPECTED_JSON[type]);
    });

    it(`${type}: "__proto__" from parsed JSON is ignored`, () => {
      const input = JSON.parse(`{"__proto__":{"status":"${MARKER}","queueDepth":1}}`) as unknown;
      expect(JSON.stringify(emit(type, input))).toBe(EMPTY_JSON[type]);
    });
  }
});

describe('hostile containers', () => {
  for (const type of EVENT_TYPES) {
    it(`${type}: inputs without the expected fields give the empty event`, () => {
      const inputs: unknown[] = [
        undefined,
        null,
        MARKER,
        1,
        true,
        1n,
        Symbol(MARKER),
        () => MARKER,
        [MARKER],
        new Error(MARKER),
        new Map([['status', MARKER]]),
      ];
      for (const input of inputs) {
        expect(JSON.stringify(emit(type, input))).toBe(EMPTY_JSON[type]);
      }
    });

    it(`${type}: throwing and revoked proxies give the empty event`, () => {
      expect(JSON.stringify(emit(type, throwingProxy()))).toBe(EMPTY_JSON[type]);
      expect(JSON.stringify(emit(type, revokedProxy()))).toBe(EMPTY_JSON[type]);
    });

    it(`${type}: a proxy that invents secrets for every key leaks nothing`, () => {
      const input = new Proxy(
        {},
        {
          get: () => MARKER,
          getOwnPropertyDescriptor: () => ({
            value: MARKER,
            configurable: true,
            enumerable: true,
            writable: true,
          }),
        },
      );
      expect(JSON.stringify(emit(type, input))).toBe(EMPTY_JSON[type]);
    });

    it(`${type}: each field is read at most once, so it cannot change after validation`, () => {
      const reads = new Map<string, number>();
      const input = new Proxy(
        { ...VALID[type] },
        {
          getOwnPropertyDescriptor(target, key) {
            const name = String(key);
            const count = (reads.get(name) ?? 0) + 1;
            reads.set(name, count);
            const descriptor = Reflect.getOwnPropertyDescriptor(target, key);
            return descriptor && count > 1 ? { ...descriptor, value: MARKER } : descriptor;
          },
        },
      );
      expect(JSON.stringify(emit(type, input))).toBe(EXPECTED_JSON[type]);
      expect([...reads.keys()].sort()).toEqual(Object.keys(VALID[type]).sort());
      expect([...reads.values()].every((count) => count === 1)).toBe(true);
    });

    it(`${type}: getters are not run`, () => {
      let calls = 0;
      const input = {};
      for (const [field, value] of Object.entries(VALID[type])) {
        Object.defineProperty(input, field, {
          enumerable: true,
          get() {
            calls += 1;
            return value;
          },
        });
      }
      expect(JSON.stringify(emit(type, input))).toBe(EMPTY_JSON[type]);
      expect(calls).toBe(0);
    });

    it(`${type}: inherited values are ignored`, () => {
      expect(JSON.stringify(emit(type, Object.create(VALID[type])))).toBe(EMPTY_JSON[type]);
    });

    it(`${type}: null-prototype objects and class instances with own fields work`, () => {
      class Snapshot {
        constructor(fields: Fields) {
          Object.assign(this, fields);
        }
      }
      const bare: unknown = Object.assign(Object.create(null), VALID[type]);
      expect(JSON.stringify(emit(type, bare))).toBe(EXPECTED_JSON[type]);
      expect(JSON.stringify(emit(type, new Snapshot(VALID[type])))).toBe(EXPECTED_JSON[type]);
    });
  }
});

describe('purity', () => {
  for (const type of EVENT_TYPES) {
    it(`${type}: repeated calls agree, return new objects and leave the input alone`, () => {
      const input = Object.freeze({ ...VALID[type] });
      const first = emit(type, input);
      const second = emit(type, input);
      expect(first).toEqual(second);
      expect(first).not.toBe(second);
      expect(first).not.toBe(input);
      expect(input).toEqual(VALID[type]);
    });
  }
});
