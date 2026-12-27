/** @spec docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DAT.md §§14.133, 14.134 | docs/SCHEMA.md §142 */
/** @verifies docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DAT.md §§14.133, 14.134 | docs/SCHEMA.md §142 */
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @verifies docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** Reads every row lock that a server path takes on worlds, stars and hulls,
 * and fails the test when a path leaves the one order: worlds and stars by
 * identifier, then hulls by identifier.
 *
 * It sees the client of PostgreSQL, so no path has to be named here. A lock
 * taken by the test itself is ignored: only a call that comes from `src/` counts. */
import { appendFileSync } from 'node:fs';
import { sep } from 'node:path';
import pg from 'pg';
import { afterEach, expect } from 'vitest';
import { LockBook, readStatement, type Fault } from './lockBook.js';

type Reply = pg.QueryResult<Record<string, unknown>>;
type Query = (this: pg.Client, ...input: unknown[]) => unknown;

const books = new WeakMap<pg.Client, LockBook>();
const faults: Fault[] = [];
const query = pg.Client.prototype.query as unknown as Query;
const journal = process.env.LOCK_ORDER_LOG;
const root = `${sep}server${sep}src${sep}`;

function callers(): string[] {
  const limit = Error.stackTraceLimit;
  Error.stackTraceLimit = 60;
  const lines = (new Error().stack ?? '').split('\n');
  Error.stackTraceLimit = limit;
  return lines.filter((line) => line.includes(root)).map((line) =>
    line.trim().replace(/^at (async )?/, '').replace(/\(?[^( ]*\/server\/src\//, '').replace(/\)$/, ''));
}

async function watched(client: pg.Client, input: [string, unknown[] | undefined], from: string[]): Promise<Reply> {
  const [text, values] = input;
  const read = readStatement(text);
  let book = books.get(client);
  if (!book) books.set(client, book = new LockBook());
  // Rows written by an UPDATE or a DELETE are locked too: ask which ones.
  const reply = await query.call(client, read.written ?? text, values) as Reply;
  if (read.mark) book.mark(read.mark);
  if (!book.open || !read.targets.length) {
    if (read.written) unmark(reply, read.returning);
    return reply;
  }
  const report = (found: ReturnType<LockBook['take']>) => {
    for (const each of found) {
      if (!from.length) continue;
      const seen = { ...each, statement: text.replace(/\s+/g, ' ').trim().slice(0, 160), from };
      if (journal) appendFileSync(journal, `${JSON.stringify({ ...seen, test: expect.getState().currentTestName })}\n`);
      else faults.push(seen);
    }
  };
  if (read.written) {
    const target = read.targets[0]!;
    const rows = reply.rows.map((row) => ({ kind: target.kind, id: String(row.locked_row) }));
    const links = [...new Set(reply.rows.flatMap((row) => (row.locked_links as string[] | undefined ?? []).filter(Boolean)))];
    unmark(reply, read.returning);
    if (read.created) book.create(rows);
    else {
      report(book.take(rows, false));
      // Foreign keys are read, not judged: DAT §14.134 says what is left of them.
      if (journal) report(book.linked(links));
    }
  } else if (reply.rows?.length) {
    for (const target of read.targets) {
      if (!read.waits) {
        // Only the reply says which rows were free.
        book.hold(reply.rows.filter((row) => row.id).map((row) => ({ kind: target.kind, id: String(row.id) })));
        continue;
      }
      const { rows } = await query.call(client, target.probe, values) as Reply;
      const ids = rows.map((row) => String(row.locked_row));
      report(book.take(ids.map((id) => ({ kind: target.kind, id })),
        read.ordered && ids.every((id, i) => !i || ids[i - 1]! <= id)));
    }
  }
  return reply;
}

function unmark(reply: Reply, returning: boolean) {
  for (const row of reply.rows) { delete row.locked_row; delete row.locked_links; }
  reply.fields = reply.fields.filter((field) => !['locked_row', 'locked_links'].includes(field.name));
  if (!returning) reply.rows = [];
}

if (/[\\/]test[\\/]integration[\\/]/.test(expect.getState().testPath ?? '')) {
  pg.Client.prototype.query = function (this: pg.Client, ...input: unknown[]) {
    const [first] = input;
    // A prepared statement is an object, a cursor too: only the first has a text.
    const named = typeof first === 'object' ? first as { text?: unknown; values?: unknown[] } | null : null;
    const text = named ? named.text : first;
    // A callback form comes from a pool: one statement, its own transaction.
    if (typeof text !== 'string' || typeof input.at(-1) === 'function') return query.apply(this, input);
    const { mark, targets } = readStatement(text);
    if (named && !mark && !targets.length) return query.apply(this, input);
    return watched(this, [text, named ? named.values : input[1] as unknown[] | undefined], callers());
  } as unknown as typeof pg.Client.prototype.query;

  afterEach(() => {
    const seen = faults.splice(0);
    if (seen.length) throw new Error(`Locks taken out of order:\n${seen.map((f) =>
      `${f.rule} — ${f.statement}\n    ${f.from.slice(0, 8).join('\n    ')}`).join('\n')}`);
  });
}
