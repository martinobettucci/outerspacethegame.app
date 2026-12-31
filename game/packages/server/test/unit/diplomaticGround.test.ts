/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @verifies docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
import type pg from 'pg';
import { describe, expect, it } from 'vitest';
import { notices } from '../../src/messages/catalogue.js';
import { refreshAllyUnits } from '../../src/services/combatGround.js';
import { fireFromGround } from '../../src/services/combatOrders.js';
import { lockStrike } from '../../src/services/strikeGround.js';
import { lockOperation } from '../../src/services/combatOperations.js';
import { declareHostility } from '../../src/services/diplomacyAccess.js';

/** Record the real lock statements. The catalogue supplies the rows a read
 * would find, including a guest workshop whose quay has its own hull. */
function record(change = false) {
  const locks: [string, string[]][] = [];
  let reads = 0;
  const c = { async query(q: string | { name: string; values: string[][] }, values: string[][] = []) {
    if (typeof q !== 'string') {
      expect(q.name).toBe('lock_ground');
      const [hulls, worlds, , , , ports] = q.values;
      return { rows: [
        ...[...new Set([...worlds!, ...ports!])].map(id => ({ id, world: true })),
        ...[...hulls!, ...ports!.includes('workshop') ? ['visitor'] : []].map(id => ({ id, world: false })),
      ] };
    }
    if (q.includes('FROM players') && q.includes('FOR UPDATE')) {
      expect(q).toContain('ORDER BY id FOR UPDATE');
      if (!locks.length || locks[0]?.[0] !== 'captains') locks.push(['captains', values[0]!]);
    }
    if (q.includes('FOR UPDATE OF b,u')) {
      locks.push(['battery', []]);
      return { rows: [] };
    }
    if (q.includes('FROM ground_units')) {
      if (!q.includes('AS port')) return { rows: [{ id: 'foreign', body_id: 'late', owner_id: 'attacker' }] };
      expect(values[0]).toEqual(['attacker', 'defender']);
      reads++;
      return { rows: [{ id: 'garrison', port: false }, { id: 'workshop', port: true },
        ...change && reads > 1 ? [{ id: 'new', port: false }] : []] };
    }
    if (q.includes('SELECT owner_id FROM')) return { rows: [{ owner_id: 'defender' }] };
    if (q.includes('FOR UPDATE') && /FROM (ships|bodies)/.test(q)) {
      expect(q).toContain('ORDER BY id FOR UPDATE');
      locks.push([q.includes('bodies') ? 'worlds' : 'hulls', [...values[0]!].sort()]);
    }
    if (q.startsWith('ROLLBACK TO')) locks.push(['return', []]);
    if (q.includes('INSERT INTO hostilities')) locks.push(['war', []]);
    return { rows: [], rowCount: q.includes('FROM players') ? 2 : 0 };
  } } as unknown as pg.PoolClient;
  return { c, locks };
}

describe('diplomatic rights in the first lock of the order', () => {
  it('takes garrisons and workshops before boarding ships and port visitors', async () => {
    const { c, locks } = record();
    await lockOperation(c, 'attacker', { action: 'board', shipId: 'gun', targetId: 'prize' });
    expect(locks).toEqual([['captains', ['attacker', 'defender']], ['worlds', ['garrison', 'workshop']], ['hulls', ['gun', 'prize', 'visitor']]]);
  });

  it('returns the entire landing set when another garrison appears', async () => {
    const { c, locks } = record(true);
    await lockOperation(c, 'attacker', { action: 'occupy', shipId: 'gun', bodyId: 'site' }, 'civil');
    const hulls = ['civil', 'gun', 'visitor'];
    expect(locks).toEqual([
      ['captains', ['attacker', 'defender']],
      ['worlds', ['garrison', 'site', 'workshop']], ['hulls', hulls], ['return', []],
      ['worlds', ['garrison', 'new', 'site', 'workshop']], ['hulls', hulls],
    ]);
  });

  it('includes the colony itself and the other sites in a raid', async () => {
    const { c, locks } = record();
    const { ground } = await lockStrike(c, 'attacker', [], { bodyId: 'site' }, 0);
    expect(ground.players).toEqual(['attacker', 'defender']);
    expect(locks).toEqual([
      ['captains', ['attacker', 'defender']], ['worlds', ['garrison', 'site', 'workshop']], ['hulls', ['visitor']],
    ]);
  });

  it.each([false, true])('takes the visiting hull with the workshop before checking the battery, automatic=%s', async automatic => {
    const { c, locks } = record();
    await expect(fireFromGround(c, 'attacker', 'site', 'battery', 'target', 0, automatic))
      .rejects.toMatchObject({ refusal: notices.choosePoweredUnitCommandHere });
    expect(locks).toEqual([
      ['captains', ['attacker', 'defender']], ['worlds', ['garrison', 'site', 'workshop']],
      ['hulls', ['target', 'visitor']], ['battery', []],
    ]);
  });

  it('refuses a new site after the final read without trying a late world lock', async () => {
    const { c, locks } = record();
    await expect(refreshAllyUnits(c, ['attacker'], 0, ['garrison']))
      .rejects.toMatchObject({ refusal: notices.changeArrivedNothingRecorded });
    expect(locks).toEqual([]);
  });

  it('uses the same order for a direct declaration', async () => {
    const { c, locks } = record();
    await declareHostility(c, 'attacker', 'defender', 0);
    expect(locks).toEqual([['captains', ['attacker', 'defender']], ['worlds', ['garrison', 'workshop']], ['hulls', ['visitor']], ['war', []]]);
  });
});
