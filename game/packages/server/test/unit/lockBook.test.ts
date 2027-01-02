/** @spec docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DAT.md §§14.133, 14.134 | docs/SCHEMA.md §142 */
/** @verifies docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DAT.md §§14.133, 14.134 | docs/SCHEMA.md §142 */
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @verifies docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
import { describe, expect, it } from 'vitest';
import { LockBook, readStatement, type Lock } from '../setup/lockBook.js';

const world = (id: string): Lock => ({ kind: 'body', id });
const hull = (id: string): Lock => ({ kind: 'hull', id });

function book() {
  const opened = new LockBook();
  opened.mark({ kind: 'begin' });
  return opened;
}
const rules = (faults: { rule: string }[]) => faults.map((fault) => fault.rule);

describe('the order of the locks (DAT §14.134)', () => {
  it('accepts worlds and stars by identifier, then hulls by identifier', () => {
    const held = book();
    expect(held.take([world('a'), world('c')], true)).toEqual([]);
    expect(held.take([hull('b'), hull('d')], true)).toEqual([]);
  });

  it('names a second group, even when its identifiers come later', () => {
    const held = book();
    held.take([world('a')], true);
    expect(rules(held.take([world('b')], true))).toEqual(['world-order']);
    held.take([hull('d')], true);
    expect(rules(held.take([hull('e')], true))).toEqual(['hull-order']);
  });

  it('accepts a row already held, whatever is held after it', () => {
    const held = book();
    held.take([world('a')], true);
    held.take([hull('b'), hull('c')], true);
    expect(held.take([world('a')], true)).toEqual([]);
    expect(held.take([hull('c'), hull('b')], false)).toEqual([]);
  });

  it('names a world after a hull, a lower world, a lower hull and a group without order', () => {
    const late = book();
    late.take([hull('b')], true);
    expect(rules(late.take([world('a')], true))).toEqual(['hull-before-world']);
    const worlds = book();
    worlds.take([world('b')], true);
    expect(rules(worlds.take([world('a')], true))).toEqual(['world-order']);
    const hulls = book();
    hulls.take([hull('b')], true);
    expect(rules(hulls.take([hull('a')], true))).toEqual(['hull-order']);
    expect(rules(book().take([hull('a'), hull('b')], false))).toEqual(['unsorted']);
  });

  it('forgets what a savepoint gives back, and everything at the end or at the next event', () => {
    const held = book();
    held.mark({ kind: 'save', name: 'tried' });
    held.take([hull('b')], true);
    held.mark({ kind: 'back', name: 'tried' });
    expect(held.take([world('a')], true)).toEqual([]);
    held.take([hull('b')], true);
    held.mark({ kind: 'event' });
    expect(held.take([world('c')], true)).toEqual([]);
    held.mark({ kind: 'end' });
    expect(held.open).toBe(false);
  });

  it('does not judge a row created here, nor one taken without waiting', () => {
    const held = book();
    held.take([hull('b')], true);
    held.create([hull('a')]);
    expect(held.take([hull('a')], true)).toEqual([]);
    held.hold([hull('0')]);
    expect(held.take([hull('0')], true)).toEqual([]);
  });
});

describe('what a statement locks', () => {
  const kinds = (sql: string) => readStatement(sql).targets.map((target) => target.kind);

  it('reads the locked tables of a selection', () => {
    expect(kinds('SELECT * FROM ships WHERE id=$1 FOR UPDATE')).toEqual(['hull']);
    expect(kinds('SELECT b.id FROM bodies b JOIN ships s ON s.hover_body_id=b.id WHERE s.id=$1 FOR UPDATE OF b')).toEqual(['body']);
    expect(kinds('SELECT id FROM bodies WHERE owner_id IN (SELECT owner_id FROM ships) FOR SHARE')).toEqual(['body']);
    expect(kinds('SELECT * FROM ships WHERE id=$1')).toEqual([]);
    expect(kinds('UPDATE ships SET x=1; SELECT 1 FROM bodies FOR UPDATE')).toEqual([]);
    expect(kinds('SELECT * FROM planet_stock WHERE body_id=$1 FOR UPDATE')).toEqual([]);
  });

  it('reads the order and the waiting', () => {
    expect(readStatement('SELECT id FROM ships WHERE id=ANY($1) FOR UPDATE').ordered).toBe(false);
    expect(readStatement('SELECT id FROM ships WHERE id=ANY($1) ORDER BY id FOR UPDATE').ordered).toBe(true);
    expect(readStatement('SELECT id FROM ships ORDER BY id FOR UPDATE').waits).toBe(true);
    expect(readStatement('SELECT s.* FROM ships s ORDER BY s.id FOR UPDATE OF s SKIP LOCKED').waits).toBe(false);
    expect(kinds('SELECT s.* FROM ships s ORDER BY s.id FOR UPDATE OF s SKIP LOCKED')).toEqual(['hull']);
  });

  it('asks a write which rows it took', () => {
    expect(readStatement('UPDATE ships SET x=$2 WHERE id=$1').written)
      .toBe('UPDATE ships SET x=$2 WHERE id=$1 RETURNING ships.id AS locked_row');
    expect(readStatement('DELETE FROM ships WHERE id=$1').written)
      .toBe('DELETE FROM ships WHERE id=$1 RETURNING ships.id AS locked_row');
    expect(readStatement('INSERT INTO ships (id) VALUES ($1)').created).toBe(true);
    expect(readStatement('UPDATE events SET processed_at=now() WHERE id=$1').mark).toEqual({ kind: 'event' });
  });
});

it('requires the paying and sold hull together, whichever identifier comes first', () => {
  for (const [paying, sold] of [['a', 'b'], ['b', 'a']] as const) {
    const held = book();
    held.take([world('port')], true);
    held.take([hull(paying)], true);
    expect(rules(held.take([hull(sold)], true))).toEqual(['hull-order']);
  }
});
