/** @verifies docs/BACKLOG.md#O6-25 | docs/BACKLOG.md §P1 | docs/OVERHAUL.md §O6.25 | docs/DAT.md §14/14.28 | docs/SCHEMA.md §061 | CLAUDE.md §20 */
import { describe, expect, it } from 'vitest';
import {
  isWorkId,
  noteQueued,
  openRequest,
  runRequest,
  runWork,
  type LinkSink,
  type WorkQueued,
} from '../../../src/operations/requestLink.js';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const MALFORMED: readonly unknown[] = [
  '',
  '0',
  '-1',
  '+1',
  '01',
  ' 1',
  '1 ',
  '1\n',
  '1\r\n2',
  '1\u0000',
  '1.0',
  '1e3',
  '0x10',
  '1_000',
  '9223372036854775808',
  '9999999999999999999',
  '10000000000000000000',
  '9'.repeat(100_000),
  '\uff11\uff12',
  '\u0663',
  '__proto__',
  "1'; DROP TABLE events; --",
  '{"eventId":"1"}',
  '\u001b[31m1',
  1,
  1n,
  Number.NaN,
  true,
  null,
  undefined,
  {},
  ['1'],
  new String('1'),
  { toString: () => '1' },
];

function recorder(): { links: WorkQueued[]; sink: LinkSink } {
  const links: WorkQueued[] = [];
  return {
    links,
    sink: (link) => {
      links.push(link);
    },
  };
}

function gate(): { opened: Promise<void>; open: () => void } {
  let open: () => void = () => undefined;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { opened, open };
}

function linkFor(links: readonly WorkQueued[], eventId: string): WorkQueued {
  const found = links.filter((link) => link.eventId === eventId);
  const [link] = found;
  if (link === undefined || found.length !== 1) {
    throw new Error(`expected exactly one linkage for test event ${eventId}`);
  }
  return link;
}

describe('isWorkId', () => {
  it('accepts canonical positive int64 strings up to the limit', () => {
    const valid = ['1', '10', '999999999999999999', '1000000000000000000', '9223372036854775807'];
    expect(valid.filter(isWorkId)).toEqual(valid);
  });

  it('refuses everything else without coercion', () => {
    expect(MALFORMED.filter((value) => isWorkId(value))).toEqual([]);
  });
});

describe('request context', () => {
  it('emits only the tag, a generated UUIDv4 and the event ID', () => {
    const { links, sink } = recorder();
    runRequest(sink, () => noteQueued('42'));

    expect(links).toHaveLength(1);
    const link = linkFor(links, '42');
    expect(link.tag).toBe('work.queued');
    expect(link.requestId).toMatch(UUID_V4);
    expect(Object.keys(link).sort()).toEqual(['eventId', 'requestId', 'tag']);
  });

  it('keeps interleaved requests separate', async () => {
    const { links, sink } = recorder();
    const first = gate();
    const second = gate();

    const a = runRequest(sink, async () => {
      noteQueued('1');
      await first.opened;
      noteQueued('2');
    });
    const b = runRequest(sink, async () => {
      noteQueued('3');
      await second.opened;
      noteQueued('4');
    });
    second.open();
    await b;
    first.open();
    await a;

    expect(links.map((link) => link.eventId)).toEqual(['1', '3', '4', '2']);
    expect(linkFor(links, '2').requestId).toBe(linkFor(links, '1').requestId);
    expect(linkFor(links, '4').requestId).toBe(linkFor(links, '3').requestId);
    expect(linkFor(links, '3').requestId).not.toBe(linkFor(links, '1').requestId);
  });

  it('gives a nested request its own ID, then restores the outer one', async () => {
    const { links, sink } = recorder();
    await runRequest(sink, async () => {
      noteQueued('1');
      await runRequest(sink, async () => {
        await Promise.resolve();
        noteQueued('2');
      });
      noteQueued('3');
    });

    expect(linkFor(links, '3').requestId).toBe(linkFor(links, '1').requestId);
    expect(linkFor(links, '2').requestId).not.toBe(linkFor(links, '1').requestId);
  });

  it('re-enters the same request from outside its async chain', () => {
    const { links, sink } = recorder();
    const run = openRequest(sink);
    run(() => noteQueued('1'));
    noteQueued('2');
    run(() => noteQueued('3'));

    expect(links.map((link) => link.eventId)).toEqual(['1', '3']);
    expect(linkFor(links, '3').requestId).toBe(linkFor(links, '1').requestId);
  });

  it('calls a done-style callback without arguments', () => {
    const received: unknown[][] = [];
    runRequest(recorder().sink, (...args: unknown[]) => {
      received.push(args);
    });
    expect(received).toEqual([[]]);
  });
});

describe('work context', () => {
  it('replaces the outer request with the parent ID, then restores it', async () => {
    const { links, sink } = recorder();
    await runRequest(sink, async () => {
      noteQueued('1');
      await runWork('7', sink, async () => {
        await Promise.resolve();
        noteQueued('2');
      });
      noteQueued('3');
    });

    expect(linkFor(links, '2')).toEqual({ tag: 'work.queued', parentId: '7', eventId: '2' });
    expect(Object.keys(linkFor(links, '2'))).not.toContain('requestId');
    expect(linkFor(links, '3').requestId).toBe(linkFor(links, '1').requestId);
  });

  it('keeps interleaved work items and their sinks separate', async () => {
    const left = recorder();
    const right = recorder();
    const first = gate();
    const second = gate();

    const a = runWork('10', left.sink, async () => {
      await first.opened;
      noteQueued('11');
    });
    const b = runWork('20', right.sink, async () => {
      await second.opened;
      noteQueued('21');
    });
    second.open();
    await b;
    first.open();
    await a;

    expect(left.links).toEqual([{ tag: 'work.queued', parentId: '10', eventId: '11' }]);
    expect(right.links).toEqual([{ tag: 'work.queued', parentId: '20', eventId: '21' }]);
  });

  it('still processes work with a malformed parent, without borrowing the outer request', () => {
    const { links, sink } = recorder();
    let processed = 0;
    runRequest(sink, () => {
      for (const parentId of MALFORMED) {
        const result = runWork(parentId, sink, () => {
          processed += 1;
          noteQueued('5');
          return 'done';
        });
        expect(result).toBe('done');
      }
    });

    expect(processed).toBe(MALFORMED.length);
    expect(links).toEqual([]);
  });
});

describe('noteQueued', () => {
  it('is silent outside any context, including after one has ended', async () => {
    const { links, sink } = recorder();
    expect(() => noteQueued('1')).not.toThrow();
    await runRequest(sink, async () => {
      await Promise.resolve();
    });
    noteQueued('2');
    expect(links).toEqual([]);
  });

  it('drops malformed event IDs without throwing', () => {
    const { links, sink } = recorder();
    runRequest(sink, () => {
      for (const eventId of MALFORMED) noteQueued(eventId);
    });
    expect(links).toEqual([]);
  });

  it('survives a sink that throws', () => {
    let calls = 0;
    const result = runRequest(
      () => {
        calls += 1;
        throw new Error('sink down');
      },
      () => {
        noteQueued('1');
        noteQueued('2');
        return 'played';
      },
    );
    expect(result).toBe('played');
    expect(calls).toBe(2);
  });

  it('contains the rejection of an async sink', async () => {
    const unhandled: unknown[] = [];
    const listener = (reason: unknown): void => {
      unhandled.push(reason);
    };
    process.on('unhandledRejection', listener);
    try {
      runRequest(
        async () => {
          await Promise.resolve();
          throw new Error('sink down later');
        },
        () => noteQueued('1'),
      );
      // Node reports unhandled rejections once microtasks drain, before the next immediate.
      await new Promise<void>((resolve) => {
        setImmediate(resolve);
      });
      expect(unhandled).toEqual([]);
    } finally {
      process.off('unhandledRejection', listener);
    }
  });

  it('does not recurse when the sink itself schedules work', async () => {
    const links: WorkQueued[] = [];
    let settled: Promise<void> = Promise.resolve();
    runRequest(
      (link) => {
        links.push(link);
        noteQueued('2');
        settled = Promise.resolve().then(() => noteQueued('3'));
      },
      () => noteQueued('1'),
    );
    await settled;
    expect(links.map((link) => link.eventId)).toEqual(['1']);
  });
});

describe('errors from the wrapped callback', () => {
  it('passes synchronous errors through and leaves the context', () => {
    const { links, sink } = recorder();
    const failure = new Error('game rule');
    const fail = (): never => {
      throw failure;
    };

    expect(() => runRequest(sink, fail)).toThrow(failure);
    expect(() => runWork('1', sink, fail)).toThrow(failure);
    noteQueued('2');
    expect(links).toEqual([]);
  });

  it('passes rejections through and keeps the outer context usable', async () => {
    const { links, sink } = recorder();
    const failure = new Error('game rule');

    await runRequest(sink, async () => {
      const work = runWork('1', sink, async () => {
        await Promise.resolve();
        throw failure;
      });
      await expect(work).rejects.toBe(failure);
      noteQueued('2');
    });

    expect(links).toHaveLength(1);
    expect(linkFor(links, '2').requestId).toMatch(UUID_V4);
  });
});
